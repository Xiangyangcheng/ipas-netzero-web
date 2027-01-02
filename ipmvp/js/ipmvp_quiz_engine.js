(function (global) {
  'use strict';

  var STORAGE_KEY = 'ipmvp_wrong_stats_v3';
  var CSV_URL = 'ipmvp_bank_20col.csv';

  var TOPIC_META = {
    T1: { id: 'T1', title: 'T1｜IPMVP 與 M&V 基礎架構', short: '基礎架構' },
    T2: { id: 'T2', title: 'T2｜四大量測驗證選項 Options A–D', short: 'Options A–D' },
    T3: { id: 'T3', title: 'T3｜M&V 計畫書擬定實務', short: '計畫書與儀表' },
    T4: { id: 'T4', title: 'T4｜M&V 統計學與數學計算', short: '統計與計算' },
    T5: { id: 'T5', title: 'T5｜關鍵議題與例外狀況處理', short: 'NRA 與法規' },
    T6: { id: 'T6', title: 'T6｜案例演練與四大系統與實務', short: '公用系統案例' }
  };

  var TOPIC_IDS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

  var cache = {
    initialized: false,
    initPromise: null,
    source: '',
    all: [],
    byTopic: { T1: [], T2: [], T3: [], T4: [], T5: [], T6: [] },
    byId: Object.create(null)
  };

  var containerStates = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  var globalSearchKeyword = '';
  var lastRenderCtx = null;

  function playSfx(type) {
    try {
      if (global && global.IPMVP_SFX && typeof global.IPMVP_SFX.play === 'function') {
        global.IPMVP_SFX.play(type);
      }
    } catch (e) {
      // ignore sfx errors
    }
  }

  function getGeminiApiKey() {
    try {
      if (typeof localStorage === 'undefined') return '';
      return String(localStorage.getItem('gemini_api_key') || '').trim();
    } catch (e) {
      return '';
    }
  }

  function getContainerState(container) {
    if (!container) return null;
    if (containerStates) return containerStates.get(container) || null;
    return container._ipmvpEngineState || null;
  }

  function setContainerState(container, state) {
    if (!container) return;
    if (containerStates) {
      containerStates.set(container, state);
    } else {
      container._ipmvpEngineState = state;
    }
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripBom(text) {
    if (!text) return '';
    return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
  }

  /**
   * 完整 RFC 4180 CSV 狀態機解析器（支援多行引號內解析與 "" 雙引號跳脫）
   */
  function parseRFC4180CSV(rawText) {
    var text = stripBom(String(rawText || ''));
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var i = 0;
    var len = text.length;

    while (i < len) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (i + 1 < len && text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
            continue;
          } else {
            inQuotes = false;
            i += 1;
            continue;
          }
        } else {
          field += ch;
          i += 1;
          continue;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
          i += 1;
          continue;
        } else if (ch === ',') {
          row.push(field);
          field = '';
          i += 1;
          continue;
        } else if (ch === '\r') {
          if (i + 1 < len && text.charAt(i + 1) === '\n') {
            i += 1;
          }
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i += 1;
          continue;
        } else if (ch === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i += 1;
          continue;
        } else {
          field += ch;
          i += 1;
          continue;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function normalizeAnswer(ans) {
    var letters = String(ans || '').toUpperCase().match(/[A-D]/g);
    if (!letters || !letters.length) return '';
    var seen = Object.create(null);
    var unique = [];
    for (var i = 0; i < letters.length; i++) {
      if (!seen[letters[i]]) {
        seen[letters[i]] = true;
        unique.push(letters[i]);
      }
    }
    unique.sort();
    return unique.join('');
  }

  /**
   * iPAS 無關題過濾規則：
   * 僅針對 IPAS116-* 或單元含 L21/L22 題目，僅過濾純碳費徵收、CBAM 與純產品碳足跡題目；
   * 務必完整保留《能源管理法》、ISO 50001 / 50006 / 50015、能源查核、能說書、
   * 能源管理人員職責、用電大戶義務、再生能源匹配/T-REC、公用設備節能與 M&V 跨界實務考題。
   */
  var IPAS_KEEP_RE = /(能源管理法|ISO\s*50001|ISO\s*50006|ISO\s*50015|能源查核|能源使用說明書|能說書|能源管理人員|能管員|用電大戶|再生能源發展條例|再生能源匹配|轉供綠電|再生能源憑證|T-REC|綠電憑證|太陽光電|風力發電|微電網|儲能|BESS|能源基線|EnB|EnPI|IPMVP|M&V|量測與驗證|冰水主機|空調|空壓機|泵浦|風機|鍋爐|蒸汽|祛水器|疏水閥|照明|馬達|電動機|電力系統|功率因數|需量|變頻|節能)/i;
  var IPAS_DROP_RE = /(ISO\s*14067|產品碳足跡|碳足跡標籤|減量標籤|減碳標籤|產品類別規則|CFP-PCR|功能單位|宣告單位|CBAM|歐盟碳邊境調整機制|碳邊境調整機制|碳費收費辦法|碳費徵收|自主減量計畫|高碳洩漏風險|碳費費率|碳費)/i;

  function isIrrelevantIPAS(q) {
    var id = String(q.id || '');
    var unit = String(q.unit || '');
    if (id.indexOf('IPAS116') !== 0 && !/L21|L22/i.test(unit)) {
      return false;
    }
    var coreTxt = [unit, q.q, q.law, q.note].join(' ');
    return IPAS_DROP_RE.test(coreTxt) && !IPAS_KEEP_RE.test(coreTxt);
  }

  function isExpiredQuestion(validUntil) {
    var s = String(validUntil || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    try {
      var now = new Date();
      var y = now.getFullYear();
      var m = String(now.getMonth() + 1).padStart(2, '0');
      var d = String(now.getDate()).padStart(2, '0');
      return s < (y + '-' + m + '-' + d);
    } catch (e) {
      return false;
    }
  }

  /**
   * 依題目、原單元與法規依據關鍵字自動映射至 T1..T6
   */
  function classifyTopic(q) {
    var txt = [q.unit, q.q, q.law, q.note, q.origUnit, q.qtype].join(' ');

    if (/(NRA|非例行調整|靜態因子|static\s*factor|規避能源|avoided\s*energy|標準化節能|normalized\s*saving|能源管理法|800\s*kW|800\s*千瓦|能源查核|能源使用說明書|能說書|能源管理人員|能管員|ISO\s*50001|ISO\s*50015|ISO\s*50006|EnB|EnPI|漂綠|例外狀況|基準線調整|互動效應.*調整)/i.test(txt)) {
      return 'T5';
    }
    if (/(Option\s*[A-D]|選項\s*[A-D]|抽樣|FPC|有限母體|校準模擬|calibrated\s*simulation|全館|全廠量測|部分隔離|關鍵參數|量測邊界|互動效應|interactive\s*effect)/i.test(txt)) {
      return 'T2';
    }
    if (/(計畫書|M&V\s*Plan|13\s*項|14\s*項|校準|校正|NIST|TAF|直管段|RTD|PT100|熱電偶|ESCO|ESPC|BAS|歸檔|量測儀表|誤差傳播|SRSS|精度|準確度|取樣頻率)/i.test(txt)) {
      return 'T3';
    }
    if (/(迴歸|regression|R²|R\^2|判定係數|CV\s*\(RMSE\)|CVRMSE|NMBE|MBE|t\s*值|t-stat|FSU|不確定度|DW|Durbin|自相關|3P|5P|變點|change-point|NPV|IRR|回收期|0\.466|排碳係數|標準誤|變異數|自由度|ASHRAE\s*Guideline\s*14)/i.test(txt)) {
      return 'T4';
    }
    if (/(冰水主機|冷卻水塔|冷凍噸|空調|HVAC|空壓機|壓縮空氣|泵浦|水泵|風機|風車|鍋爐|蒸汽|祛水器|疏水閥|照明|LED|馬達|電動機|IE3|IE4|變頻器|VFD|相似定律|功率因數|需量|契約容量|儲能|BESS|熱泵|公用系統|用電大戶|再生能源|T-REC|綠電憑證|轉供綠電|太陽光電|風力發電|微電網)/i.test(txt)) {
      return 'T6';
    }
    if (/(IPMVP|EVO|M&V|反事實|counterfactual|基準線|baseline|報告期|reporting\s*period|核心原則|準確|完整|保守|一致|相關|透明|能源節省|量測與驗證)/i.test(txt)) {
      return 'T1';
    }

    if (q.unit === 'L3_Math') return 'T4';
    if (q.unit === 'L3_Base') return 'T5';
    if (q.unit === 'L2_Sys' || q.unit === 'L2_Case') return 'T6';
    return 'T1';
  }

  function buildQuestionFromCSVRow(row) {
    if (!row || row.length < 15) return null;
    var id = String(row[0] || '').trim();
    var qText = String(row[3] || '').trim();
    var ans = normalizeAnswer(row[8]);
    if (!id || !qText || !ans) return null;

    var validUntil = String(row[15] || '').trim();
    if (isExpiredQuestion(validUntil)) return null;

    var qtype = String(row[14] || '').trim();
    var isMulti = ans.length > 1 || /複選/.test(qtype) || /【複選題】/.test(qText);

    return {
      id: id,
      unit: String(row[1] || '').trim(),
      diff: String(row[2] || '').trim() || '基礎',
      q: qText,
      opts: [
        String(row[4] || '').trim(),
        String(row[5] || '').trim(),
        String(row[6] || '').trim(),
        String(row[7] || '').trim()
      ],
      ans: ans,
      exp: String(row[9] || '').trim(),
      createdAt: String(row[10] || '').trim(),
      law: String(row[11] || '').trim(),
      status: String(row[12] || '').trim(),
      note: String(row[13] || '').trim(),
      qtype: qtype || (isMulti ? '複選題' : '單選題'),
      isMulti: isMulti,
      validUntil: validUntil,
      sourceParaId: String(row[16] || '').trim()
    };
  }

  function buildQuestionFromBundle(item) {
    if (!item || !item.id || !item.q) return null;
    var ans = normalizeAnswer(item.ans);
    if (!ans) return null;
    var qtype = String(item.qtype || '').trim();
    var isMulti = ans.length > 1 || /複選/.test(qtype) || /【複選題】/.test(item.q);
    var opts = Array.isArray(item.opts) ? item.opts.slice(0, 4) : ['', '', '', ''];
    while (opts.length < 4) opts.push('');
    return {
      id: String(item.id).trim(),
      unit: String(item.unit || '').trim(),
      origUnit: String(item.origUnit || '').trim(),
      diff: String(item.diff || '基礎').trim(),
      q: String(item.q).trim(),
      opts: opts,
      ans: ans,
      exp: String(item.exp || '').trim(),
      createdAt: '',
      law: String(item.law || '').trim(),
      status: '',
      note: String(item.origUnit || item.note || '').trim(),
      qtype: qtype || (isMulti ? '複選題' : '單選題'),
      isMulti: isMulti,
      validUntil: '',
      sourceParaId: ''
    };
  }

  function populateCache(questions, sourceName) {
    cache.all = [];
    cache.byTopic = { T1: [], T2: [], T3: [], T4: [], T5: [], T6: [] };
    cache.byId = Object.create(null);

    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      if (!q || isIrrelevantIPAS(q)) continue;
      var topicId = classifyTopic(q);
      q.topicId = topicId;
      cache.all.push(q);
      cache.byTopic[topicId].push(q);
      cache.byId[q.id] = q;
    }

    cache.source = sourceName;
    cache.initialized = true;
  }

  /**
   * 非同步初始化：先嘗試 fetch CSV（移除 BOM + RFC 4180 解析），失敗則降級至 window.IPMVP_QUESTIONS
   */
  function init() {
    if (cache.initialized) {
      return Promise.resolve(getSummary());
    }
    if (cache.initPromise) {
      return cache.initPromise;
    }

    cache.initPromise = (async function () {
      var loaded = [];
      var sourceName = '';

      if (typeof fetch === 'function') {
        try {
          var res = await fetch(CSV_URL, { cache: 'no-cache' });
          if (res && res.ok) {
            var csvText = await res.text();
            var rows = parseRFC4180CSV(csvText);
            for (var i = 1; i < rows.length; i++) {
              var q = buildQuestionFromCSVRow(rows[i]);
              if (q) loaded.push(q);
            }
            if (loaded.length > 0) {
              sourceName = 'csv';
            }
          }
        } catch (err) {
          // 自動降級至 window.IPMVP_QUESTIONS
        }
      }

      if (loaded.length === 0 && global && Array.isArray(global.IPMVP_QUESTIONS)) {
        for (var j = 0; j < global.IPMVP_QUESTIONS.length; j++) {
          var bq = buildQuestionFromBundle(global.IPMVP_QUESTIONS[j]);
          if (bq) loaded.push(bq);
        }
        if (loaded.length > 0) {
          sourceName = 'bundle';
        }
      }

      populateCache(loaded, sourceName || 'empty');
      return getSummary();
    })();

    return cache.initPromise;
  }

  function getSummary() {
    var counts = {};
    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var tid = TOPIC_IDS[i];
      counts[tid] = cache.byTopic[tid] ? cache.byTopic[tid].length : 0;
    }
    return {
      initialized: cache.initialized,
      source: cache.source,
      total: cache.all.length,
      byTopic: counts
    };
  }

  function readWrongStats() {
    var empty = { byId: {}, byTopic: {} };
    for (var i = 0; i < TOPIC_IDS.length; i++) {
      empty.byTopic[TOPIC_IDS[i]] = { attempts: 0, wrong: 0 };
    }
    try {
      if (typeof localStorage === 'undefined') return empty;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return empty;
      if (!parsed.byId) parsed.byId = {};
      if (!parsed.byTopic) parsed.byTopic = {};
      for (var j = 0; j < TOPIC_IDS.length; j++) {
        var tid = TOPIC_IDS[j];
        if (!parsed.byTopic[tid]) parsed.byTopic[tid] = { attempts: 0, wrong: 0 };
      }
      return parsed;
    } catch (e) {
      return empty;
    }
  }

  function writeWrongStats(stats) {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (e) {
      // ignore storage quota / privacy mode errors
    }
  }

  function recordGradingStats(questions, answersMap) {
    var stats = readWrongStats();
    var now = new Date().toISOString();

    for (var i = 0; i < questions.length; i++) {
      var q = questions[i];
      var userAns = normalizeAnswer(answersMap[q.id] || '');
      var isCorrect = userAns === q.ans;
      var tid = q.topicId || 'T1';

      if (!stats.byId[q.id]) {
        stats.byId[q.id] = { attempts: 0, wrong: 0 };
      }
      stats.byId[q.id].attempts += 1;
      if (!isCorrect) {
        stats.byId[q.id].wrong += 1;
        stats.byId[q.id].lastWrongAt = now;
      } else {
        stats.byId[q.id].lastCorrectAt = now;
      }

      if (!stats.byTopic[tid]) {
        stats.byTopic[tid] = { attempts: 0, wrong: 0 };
      }
      stats.byTopic[tid].attempts += 1;
      if (!isCorrect) {
        stats.byTopic[tid].wrong += 1;
      }
    }

    writeWrongStats(stats);
    return stats;
  }

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function injectStyles() {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('ipmvp-engine-styles')) return;

    var css = [
      '.ipmvp-quiz-wrap { font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; color: #0f172a; max-width: 100%; box-sizing: border-box; }',
      '.ipmvp-quiz-wrap * { box-sizing: border-box; }',
      '.ipmvp-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.625rem; margin-bottom: 0.875rem; padding: 0.75rem 1rem; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 0.75rem; }',
      '.ipmvp-toolbar-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }',
      '.ipmvp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; padding: 0.5rem 0.9rem; font-size: 0.9rem; font-weight: 600; border-radius: 0.5rem; border: 1px solid #cbd5e1; background: #ffffff; color: #1e293b; cursor: pointer; transition: all 0.2s ease; min-height: 2.35rem; }',
      '.ipmvp-btn:hover { background: #f1f5f9; border-color: #94a3b8; }',
      '.ipmvp-btn:disabled { opacity: 0.45; cursor: not-allowed; }',
      '.ipmvp-btn-primary { background: #1e3a8a; color: #ffffff; border-color: #1e3a8a; }',
      '.ipmvp-btn-primary:hover { background: #1d4ed8; border-color: #1d4ed8; }',
      '.ipmvp-btn-success { background: #14532d; color: #ffffff; border-color: #14532d; }',
      '.ipmvp-btn-success:hover { background: #166534; border-color: #166534; }',
      '.ipmvp-btn-active { background: #0f766e; color: #ffffff; border-color: #0f766e; }',
      '.ipmvp-btn-sim { background: #eff6ff; color: #1e40af; border-color: #93c5fd; font-size: 0.84rem; padding: 0.4rem 0.78rem; min-height: 2rem; }',
      '.ipmvp-btn-sim:hover { background: #dbeafe; border-color: #60a5fa; }',
      '.ipmvp-btn-gemini { background: linear-gradient(135deg, #4338ca, #2563eb); color: #ffffff; border-color: #4338ca; }',
      '.ipmvp-btn-gemini:hover { filter: brightness(1.08); }',
      '.ipmvp-dots { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1rem; padding: 0.65rem; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.75rem; }',
      '.ipmvp-dot { min-width: 2rem; white-space: nowrap; height: 2rem; padding: 0 0.45rem; border-radius: 9999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 0.82rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.2s ease; }',
      '.ipmvp-dot.is-answered { background: #dbeafe; border-color: #60a5fa; color: #1e3a8a; }',
      '.ipmvp-dot.is-current { outline: 2px solid #1e3a8a; outline-offset: 1px; background: #1e3a8a; color: #ffffff; border-color: #1e3a8a; }',
      '.ipmvp-dot.is-correct { background: #dcfce7; border-color: #16a34a; color: #14532d; }',
      '.ipmvp-dot.is-wrong { background: #fee2e2; border-color: #dc2626; color: #991b1b; }',
      '.ipmvp-card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 0.875rem; padding: 1.15rem; box-shadow: 0 1px 3px rgba(15,23,42,0.06); }',
      '.ipmvp-q-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; margin-bottom: 0.75rem; font-size: 0.8rem; }',
      '.ipmvp-badge { display: inline-flex; align-items: center; padding: 0.18rem 0.55rem; border-radius: 9999px; font-weight: 600; background: #e2e8f0; color: #1e293b; }',
      '.ipmvp-badge-multi { background: #fef3c7; color: #92400e; }',
      '.ipmvp-badge-topic { background: #dbeafe; color: #1e40af; }',
      '.ipmvp-q-stem { font-size: 1.04rem; line-height: 1.65; font-weight: 600; color: #0f172a; margin: 0 0 1rem 0; word-break: break-word; }',
      '.ipmvp-opts { display: flex; flex-direction: column; gap: 0.6rem; }',
      '.ipmvp-opt-btn { width: 100%; text-align: left; display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.78rem 0.95rem; border: 1.5px solid #cbd5e1; border-radius: 0.65rem; background: #ffffff; color: #1e293b; font-size: 0.96rem; line-height: 1.5; cursor: pointer; transition: all 0.2s ease; word-break: break-word; }',
      '.ipmvp-opt-btn:hover { border-color: #3b82f6; background: #f8fafc; }',
      '.ipmvp-opt-btn.is-selected { border-color: #1e3a8a; background: #eff6ff; color: #1e3a8a; font-weight: 600; }',
      '.ipmvp-opt-btn.is-right-ans { border-color: #16a34a; background: #f0fdf4; color: #14532d; }',
      '.ipmvp-opt-btn.is-wrong-ans { border-color: #dc2626; background: #fef2f2; color: #991b1b; }',
      '.ipmvp-opt-key { flex-shrink: 0; width: 1.6rem; height: 1.6rem; border-radius: 0.375rem; background: #f1f5f9; border: 1px solid #cbd5e1; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.85rem; }',
      '.ipmvp-opt-btn.is-selected .ipmvp-opt-key { background: #1e3a8a; color: #ffffff; border-color: #1e3a8a; }',
      '.ipmvp-nav-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.65rem; margin-top: 1.15rem; padding-top: 0.9rem; border-top: 1px solid #e2e8f0; }',
      '.ipmvp-result-banner { margin-top: 1.1rem; padding: 1.1rem; border-radius: 0.875rem; border: 1.5px solid #1e3a8a; background: #eff6ff; }',
      '.ipmvp-result-score { font-size: 1.35rem; font-weight: 800; color: #1e3a8a; margin-bottom: 0.35rem; }',
      '.ipmvp-wrong-list { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.85rem; }',
      '.ipmvp-wrong-item { background: #ffffff; border: 1.5px solid #fca5a5; border-left: 5px solid #dc2626; border-radius: 0.75rem; padding: 1rem; }',
      '.ipmvp-wrong-ans-row { display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 0.5rem 0; font-size: 0.9rem; }',
      '.ipmvp-exp-box { margin-top: 0.6rem; padding: 0.75rem 0.9rem; background: #f8fafc; border-radius: 0.5rem; border: 1px solid #e2e8f0; font-size: 0.92rem; line-height: 1.65; color: #334155; word-break: break-word; }',
      '.ipmvp-mock-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.85rem; margin-bottom: 1.15rem; }',
      '.ipmvp-mock-card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 0.875rem; padding: 1rem; display: flex; flex-direction: column; justify-content: space-between; gap: 0.75rem; }',
      '.ipmvp-bar-list { display: flex; flex-direction: column; gap: 0.65rem; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 0.875rem; padding: 1rem; }',
      '.ipmvp-bar-row { display: flex; flex-direction: column; gap: 0.25rem; }',
      '.ipmvp-bar-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.35rem; font-size: 0.88rem; font-weight: 600; }',
      '.ipmvp-bar-track { width: 100%; height: 0.65rem; background: #e2e8f0; border-radius: 9999px; overflow: hidden; }',
      '.ipmvp-bar-fill { height: 100%; border-radius: 9999px; transition: width 0.3s ease; }',
      '.ipmvp-notice { padding: 0.75rem 1rem; border-radius: 0.65rem; background: #fefce8; border: 1px solid #fde047; color: #854d0e; font-size: 0.9rem; margin-bottom: 0.85rem; }',
      '.ipmvp-tutor-box { margin-top: 0.85rem; border: 1.5px solid #93c5fd; border-radius: 0.85rem; background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%); padding: 0.95rem 1rem; }',
      '.ipmvp-tutor-head { display: flex; align-items: center; gap: 0.65rem; margin-bottom: 0.65rem; flex-wrap: wrap; }',
      '.ipmvp-tutor-avatar { width: 2.35rem; height: 2.35rem; border-radius: 9999px; background: #1e3a8a; color: #ffffff; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; box-shadow: 0 2px 6px rgba(30,58,138,0.25); }',
      '.ipmvp-tutor-name { font-weight: 800; font-size: 0.95rem; color: #1e3a8a; }',
      '.ipmvp-tutor-role { font-size: 0.78rem; font-weight: 700; color: #0f766e; background: #ccfbf1; padding: 0.12rem 0.5rem; border-radius: 9999px; }',
      '.ipmvp-tutor-grid { display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.9rem; line-height: 1.65; color: #1e293b; word-break: break-word; }',
      '.ipmvp-tutor-block { background: rgba(255,255,255,0.88); border: 1px solid #dbeafe; border-radius: 0.6rem; padding: 0.6rem 0.8rem; }',
      '.ipmvp-tutor-actions { margin-top: 0.65rem; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }',
      '.ipmvp-diag-panel { margin-top: 1.1rem; border: 1.5px solid #cbd5e1; border-radius: 0.95rem; background: #ffffff; padding: 1.1rem; box-shadow: 0 2px 10px rgba(15,23,42,0.05); display: flex; flex-direction: column; gap: 0.95rem; }',
      '.ipmvp-diag-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.6rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.7rem; }',
      '.ipmvp-diag-chips { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 0.6rem; }',
      '.ipmvp-diag-chip { border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 0.7rem; padding: 0.65rem 0.8rem; }',
      '.ipmvp-gemini-box { border: 1.5px dashed #6366f1; border-radius: 0.75rem; background: #eef2ff; padding: 0.85rem 1rem; font-size: 0.9rem; line-height: 1.7; color: #1e1b4b; word-break: break-word; }',
      '.ipmvp-gemini-result { margin-top: 0.65rem; background: #ffffff; border: 1px solid #c7d2fe; border-radius: 0.6rem; padding: 0.75rem 0.9rem; white-space: pre-line; line-height: 1.7; color: #0f172a; }'
    ].join('\n');

    var styleEl = document.createElement('style');
    styleEl.id = 'ipmvp-engine-styles';
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  function formatOptionDisplay(q, lettersStr) {
    if (!lettersStr) return '未作答';
    var parts = [];
    var idxMap = { A: 0, B: 1, C: 2, D: 3 };
    for (var i = 0; i < lettersStr.length; i++) {
      var ch = lettersStr.charAt(i);
      var idx = idxMap[ch];
      var text = (idx !== undefined && q.opts && q.opts[idx]) ? q.opts[idx] : '';
      parts.push(text ? (ch + '. ' + text) : ch);
    }
    return parts.join(' ／ ');
  }

  function detectErrorCategory(q) {
    var txt = [q.q, q.exp, q.law, (q.opts || []).join(' ')].join(' ');
    if (/(800\s*kW|800\s*千瓦|能管員|能源管理法|查核|能說書|CV\s*\(RMSE\)|NMBE|15%|±5%|5%|14\s*項|13\s*項|ISO\s*50001|ISO\s*50015|90\/10|信心水準|精準度)/i.test(txt)) {
      return '法規門檻混淆';
    }
    if (/(規避能源|標準化節能|省錢|節費|需量|契約容量|NPV|IRR|回收期|靜態因子|NRA|非例行調整|基準線|反事實)/i.test(txt)) {
      return '省錢與省電陷阱';
    }
    if (/(kWh|kW|RT|冷凍噸|℃|°C|溫差|三次方|相似定律|VFD|變頻|0\.466|排碳係數|RSS|SRSS|不確定度|誤差放大|公升|m³|立方)/i.test(txt)) {
      return '單位換算失誤';
    }
    return '核心觀念待釐清';
  }

  function resolveSimulationTarget(q) {
    var txt = [q.q, q.exp, q.law, q.unit].join(' ');
    if (/(CV\s*\(RMSE\)|NMBE|迴歸|R²|90\/10|抽樣|統計檢定|變點|3P|5P)/i.test(txt)) {
      return { topicId: 'T4', label: '📐 一鍵跳轉：T4 統計檢定動態模擬' };
    }
    if (/(泵浦|風機|變頻|三次方|相似定律|冰水|低溫差|RSS|公用系統)/i.test(txt)) {
      return { topicId: 'T6', label: '📐 一鍵跳轉：T6 變頻與冰水動態模擬' };
    }
    if (/(Option\s*[A-D]|選項\s*[A-D]|量測邊界|互動效應)/i.test(txt)) {
      return { topicId: 'T2', label: '📐 一鍵跳轉：T2 四大選項動態模擬' };
    }
    if (/(基準線|規避能源|反事實|平行宇宙|報告期|NRA|靜態因子)/i.test(txt) || q.topicId === 'T1' || q.topicId === 'T5') {
      return { topicId: 'T1', label: '📐 一鍵跳轉：T1 基準線動態模擬' };
    }
    if (q.topicId === 'T4') {
      return { topicId: 'T4', label: '📐 一鍵跳轉：T4 統計檢定動態模擬' };
    }
    if (q.topicId === 'T2' || q.topicId === 'T6') {
      return { topicId: q.topicId, label: '📐 一鍵跳轉：' + q.topicId + ' 物理動態模擬' };
    }
    return null;
  }

  function buildAiTutorMeta(q, userAns) {
    var txt = [q.q, q.exp, q.law, (q.opts || []).join(' ')].join(' ');
    var metaphor = '';
    if (/(NRA|非例行調整|靜態因子)/i.test(txt)) {
      metaphor = '想像你搬進新家或家裡多裝了一台大冷氣，電費變高不能怪原本換的省電燈泡沒效！IPMVP 的「非例行調整（NRA）」就是先把這種「非節能專案造成的設備增減」扣掉，才算得準真正省了多少電。';
    } else if (/(CV\s*\(RMSE\)|NMBE|迴歸|R²)/i.test(txt)) {
      metaphor = '把建模型想像成「射箭打靶」：NMBE 看的是箭群有沒有整體偏左或偏右（系統偏差要壓在 ±5% 內）；CV(RMSE) 看的是箭散得開不開（離散度要壓在 15% 內），兩關都過模型才算準！';
    } else if (/(Option\s*[A-D]|選項\s*[A-D])/i.test(txt)) {
      metaphor = '四大選項就像四種記帳方式：Option A 只量關鍵參數（像只量燈泡瓦數、時數用估的）；Option B 裝表全程緊盯單一設備；Option C 直接看整棟大樓總電表；Option D 用電腦蓋虛擬雙胞胎大樓模擬。';
    } else if (/(冰水|溫差|低溫差|RSS)/i.test(txt)) {
      metaphor = '拿只有 1 元誤差的秤去秤 100 元西瓜沒問題，但拿去秤 2 元的糖果誤差就瞬間放大 50 倍！冰水溫差只有 1.5°C 時，溫度計一點點誤差就會讓算出的冷凍噸大走鐘。';
    } else if (/(泵浦|風機|變頻|三次方|相似定律)/i.test(txt)) {
      metaphor = '騎腳踏車風阻隨速度飆升：把水泵或風機轉速降到 80%，耗電不是變 80%，而是 0.8 × 0.8 × 0.8 ＝ 51.2%，一口氣省下將近一半（48.8%）的電費！';
    } else if (/(800\s*kW|能管員|能源管理法|查核)/i.test(txt)) {
      metaphor = '契約容量超過 800 kW 就像社區裡的大型用電戶，政府規定一定要請專任「能源管理人員（能管員）」坐鎮，並且每年定期繳交能源健檢報告。';
    } else if (q.topicId === 'T3') {
      metaphor = '寫 M&V 計畫書就像出門前先拍「事前約定契約」，把儀表怎麼校正、放哪裡、何時量先白紙黑字寫清楚，才不會事後業主跟 ESCO 廠商各說各話。';
    } else if (q.topicId === 'T4') {
      metaphor = '統計學檢定就像幫基準線模型做「體檢」，用數字客觀證明這條數學線不是亂畫的，而是真的能代表設備過去的用電脾氣。';
    } else {
      metaphor = '把「基準線」想成沒做節能改造的平行宇宙用電量，把「報告期」想成改造後的實際用電量，兩者相減就是真正靠實力省下來的「規避能源」！';
    }

    var errCat = detectErrorCategory(q);
    var trap = '';
    if (!userAns) {
      trap = '你這題先留白了，常見卡關點是「' + errCat + '」。考試時先把題幹裡的數字門檻與關鍵限定詞圈起來，排除絕對字眼選項，正確率就會立刻拉高！';
    } else {
      trap = '誘答陷阱類型屬於【' + errCat + '】。你選了「' + formatOptionDisplay(q, userAns) + '」，最容易混淆的是題目把條件或單位微調了，而正解「' + q.ans + '」才精準符合標準定義。';
    }

    var expClean = String(q.exp || '').replace(/\$/g, '').trim();
    var steps = '';
    if (expClean) {
      steps = expClean;
    } else {
      steps = 'Step 1 ➔ 鎖定主題核心：確認本題屬於「' + ((TOPIC_META[q.topicId] && TOPIC_META[q.topicId].title) || q.topicId) + '」。\n' +
        'Step 2 ➔ 套用標準條件：比對題幹關鍵數據與選項文字，排除「' + errCat + '」干擾項。\n' +
        'Step 3 ➔ 驗證正解：確認選項 ' + q.ans + ' 完全符合 IPMVP 與實務規範。';
    }

    return {
      metaphor: metaphor,
      trap: trap,
      steps: steps,
      simTarget: resolveSimulationTarget(q)
    };
  }

  function detectTrapTags(q) {
    var txt = [q.q || '', q.exp || ''].join(' ');
    var tags = [];
    if (/除以\s*1,?000|公噸|公斤|萬元|單位/.test(txt)) tags.push('① 單位／數量級陷阱');
    if (/三次方|平方|損耗|泵浦|邊界|RSS|溫差/.test(txt)) tags.push('② 公式次方／邊界漏項');
    if (/800\s*kW|5,?000\s*kW|10%|免徵額|25,?000|門檻|法規/.test(txt)) tags.push('③ 法規門檻混淆');
    if (/基準年|NRA|非例行|外包|有機|加回|扣減/.test(txt)) tags.push('④ 基準年／NRA 正負號反轉');
    if (/削峰填谷|電費|約定值|絕對|僅/.test(txt)) tags.push('⑤ 絕對字眼／偷換概念');
    if (tags.length === 0) tags.push('② 核心觀念邊界辨析');
    return tags;
  }

  function extractCalcHints(q) {
    var txt = String(q.exp || '').replace(/\s+/g, ' ').trim();
    var isCalc = /計算/.test(q.qType || '') || /步驟一|Step 1|乘以|除以/.test(txt);
    if (!isCalc || !txt) return [];
    var s1 = 'Step 1｜先抓出題幹已知數值與單位（確認是否須除以 1,000 換公噸或乘以運轉時數）。';
    var s2 = 'Step 2｜套用對應物理或財務公式（注意三次方相似律、10% 損耗或 25,000 噸免徵額）。';
    var s3 = 'Step 3｜核對「省電度數 vs. 省電費」與最終單位後，再對照四個選項數值。';
    return [s1, s2, s3];
  }

  function renderAiTutorBox(q, userAns) {
    var meta = buildAiTutorMeta(q, userAns);
    var traps = detectTrapTags(q);
    var html = [];
    html.push('<div class="ipmvp-tutor-box">');
    html.push('<div class="ipmvp-tutor-head">');
    html.push('<span class="ipmvp-tutor-avatar" aria-hidden="true">');
    html.push('<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a4 4 0 0 1 4 4v2h1a3 3 0 0 1 3 3v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-5a3 3 0 0 1 3-3h1V6a4 4 0 0 1 4-4z"/><circle cx="9.5" cy="13" r="1"/><circle cx="14.5" cy="13" r="1"/><path d="M9 17h6"/></svg>');
    html.push('</span>');
    html.push('<div><div class="ipmvp-tutor-name">AI 學習教練｜小碳學長</div><span class="ipmvp-tutor-role">高中生白話陪練＋3秒雷達模式</span></div>');
    html.push('</div>');

    html.push('<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;">');
    for (var ti = 0; ti < traps.length; ti++) {
      html.push('<span style="font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;background:#fef2f2;border:1px solid #fca5a5;color:#b91c1c;">' + escapeHtml(traps[ti]) + '</span>');
    }
    html.push('</div>');

    html.push('<div class="ipmvp-tutor-grid">');
    html.push('<div class="ipmvp-tutor-block"><strong>⚡ 3 秒關鍵詞雷達：</strong>' + escapeHtml(q.law || q.origUnit || TOPIC_META[q.topicId].title) + '</div>');
    html.push('<div class="ipmvp-tutor-block"><strong>💡 白話生活比喻：</strong>' + escapeHtml(meta.metaphor) + '</div>');
    html.push('<div class="ipmvp-tutor-block"><strong>🎯 盲點拆解：</strong>' + escapeHtml(meta.trap) + '</div>');
    html.push('<div class="ipmvp-tutor-block"><strong>🧮 逐步算式／邏輯驗證：</strong><span style="white-space:pre-line;">' + escapeHtml(meta.steps) + '</span></div>');
    html.push('</div>');

    if (meta.simTarget) {
      html.push('<div class="ipmvp-tutor-actions">');
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-sim" data-ipmvp-action="jump-to-sim" data-sim-topic="' + escapeHtml(meta.simTarget.topicId) + '">' + escapeHtml(meta.simTarget.label) + '</button>');
      html.push('</div>');
    }

    html.push('</div>');
    return html.join('');
  }

  function buildDiagnosisSummary(questions, answers) {
    var total = questions.length;
    var correct = 0;
    var byTopic = {};
    var errCats = {
      '法規門檻混淆': 0,
      '省錢與省電陷阱': 0,
      '單位換算失誤': 0,
      '核心觀念待釐清': 0
    };
    var wrongList = [];

    for (var i = 0; i < TOPIC_IDS.length; i++) {
      byTopic[TOPIC_IDS[i]] = { total: 0, correct: 0 };
    }

    for (var k = 0; k < questions.length; k++) {
      var q = questions[k];
      var tid = q.topicId || 'T1';
      if (!byTopic[tid]) byTopic[tid] = { total: 0, correct: 0 };
      byTopic[tid].total += 1;

      var ua = normalizeAnswer(answers[q.id] || '');
      if (ua === q.ans) {
        correct += 1;
        byTopic[tid].correct += 1;
      } else {
        var cat = detectErrorCategory(q);
        errCats[cat] = (errCats[cat] || 0) + 1;
        wrongList.push({ index: k + 1, q: q, userAns: ua, errCat: cat });
      }
    }

    var rate = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      total: total,
      correct: correct,
      rate: rate,
      byTopic: byTopic,
      errCats: errCats,
      wrongList: wrongList
    };
  }

  function buildDiagnosisTextPack(diag, bannerTitle) {
    var lines = [];
    lines.push('=== IPMVP 學習診斷包 ===');
    lines.push('測驗單元：' + (bannerTitle || 'IPMVP 實戰測驗'));
    lines.push('本次成績：' + diag.rate + '%（答對 ' + diag.correct + ' / ' + diag.total + ' 題）');
    lines.push('');
    lines.push('【T1–T6 各主題答對率】');
    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var tid = TOPIC_IDS[i];
      var st = diag.byTopic[tid];
      if (st && st.total > 0) {
        var pct = Math.round((st.correct / st.total) * 100);
        lines.push('- ' + TOPIC_META[tid].title + '：' + pct + '%（' + st.correct + '/' + st.total + '）');
      }
    }
    lines.push('');
    lines.push('【常見錯誤類型歸納】');
    var catKeys = Object.keys(diag.errCats);
    for (var c = 0; c < catKeys.length; c++) {
      if (diag.errCats[catKeys[c]] > 0) {
        lines.push('- ' + catKeys[c] + '：' + diag.errCats[catKeys[c]] + ' 題');
      }
    }
    if (diag.wrongList.length > 0) {
      lines.push('');
      lines.push('【錯題明細（共 ' + diag.wrongList.length + ' 題）】');
      for (var w = 0; w < diag.wrongList.length; w++) {
        var item = diag.wrongList[w];
        lines.push((w + 1) + '. [' + item.q.id + ' / ' + item.errCat + '] ' + item.q.q);
        lines.push('   我的答案：' + formatOptionDisplay(item.q, item.userAns) + '｜正解：' + formatOptionDisplay(item.q, item.q.ans));
        if (item.q.exp) lines.push('   解析：' + item.q.exp);
      }
    }
    return lines.join('\n');
  }

  function renderDiagnosisReportHtml(state) {
    var diag = buildDiagnosisSummary(state.questions, state.answers);
    var apiKey = getGeminiApiKey();
    var html = [];

    html.push('<div class="ipmvp-diag-panel">');
    html.push('<div class="ipmvp-diag-head">');
    html.push('<div><strong style="font-size:1.05rem;color:#0f172a;">🩺 AI 導師學習診斷報告（雙模式）</strong><div style="font-size:0.84rem;color:#475569;">預設零額度智慧診斷，亦可選填個人 Gemini API Key 生成深度處方</div></div>');
    html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="copy-diag-pack">' + (state.diagCopied ? '✅ 已複製完整錯題診斷包' : '📋 一鍵複製完整錯題診斷包') + '</button>');
    html.push('</div>');

    // 模式一：零額度智慧診斷
    html.push('<div class="ipmvp-diag-chips">');
    html.push('<div class="ipmvp-diag-chip"><div style="font-size:0.78rem;color:#64748b;">本次答對率</div><div style="font-size:1.35rem;font-weight:800;color:' + (diag.rate >= 70 ? '#15803d' : '#b45309') + ';">' + diag.rate + '%</div><div style="font-size:0.8rem;color:#475569;">答對 ' + diag.correct + ' / ' + diag.total + ' 題</div></div>');

    var catKeys = ['法規門檻混淆', '省錢與省電陷阱', '單位換算失誤'];
    for (var c = 0; c < catKeys.length; c++) {
      var ck = catKeys[c];
      var cnt = diag.errCats[ck] || 0;
      html.push('<div class="ipmvp-diag-chip"><div style="font-size:0.78rem;color:#64748b;">錯誤歸納｜' + ck + '</div><div style="font-size:1.25rem;font-weight:800;color:' + (cnt > 0 ? '#dc2626' : '#0f766e') + ';">' + cnt + ' 題</div><div style="font-size:0.78rem;color:#475569;">' + (cnt > 0 ? '建議優先複習此類陷阱' : '本回合零失誤') + '</div></div>');
    }
    html.push('</div>');

    // T1-T6 本次答對率長條圖
    html.push('<div class="ipmvp-bar-list" style="padding:0.85rem;">');
    html.push('<strong style="font-size:0.92rem;">T1–T6 本次測驗各主題答對率長條圖</strong>');
    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var tid = TOPIC_IDS[i];
      var st = diag.byTopic[tid];
      if (!st || st.total === 0) continue;
      var pct = Math.round((st.correct / st.total) * 100);
      var barColor = pct >= 70 ? '#16a34a' : (pct >= 40 ? '#d97706' : '#dc2626');
      html.push('<div class="ipmvp-bar-row">');
      html.push('<div class="ipmvp-bar-head"><span>' + escapeHtml(TOPIC_META[tid].title) + '</span><span>答對率 ' + pct + '%（' + st.correct + ' / ' + st.total + ' 題）</span></div>');
      html.push('<div class="ipmvp-bar-track"><div class="ipmvp-bar-fill" style="width:' + pct + '%;background:' + barColor + ';"></div></div>');
      html.push('</div>');
    }
    html.push('</div>');

    // 模式二：選填 Gemini API Key 直連模式
    html.push('<div class="ipmvp-gemini-box">');
    if (apiKey) {
      html.push('<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.6rem;">');
      html.push('<div><strong>✨ Gemini API Key 直連模式已就緒</strong><div style="font-size:0.82rem;color:#3730a3;">將使用您的本地 API Key 直接呼叫 gemini-2.5-flash 產出個人化補強處方</div></div>');
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-gemini" data-ipmvp-action="call-gemini-rx"' + (state.geminiLoading ? ' disabled' : '') + '>' + (state.geminiLoading ? '⏳ AI 導師生成處方中…' : '✨ 呼叫 Gemini AI 導師生成個人化補強處方') + '</button>');
      html.push('</div>');
      if (state.geminiError) {
        html.push('<div class="ipmvp-gemini-result" style="border-color:#fca5a5;color:#991b1b;">⚠️ 呼叫 Gemini 失敗：' + escapeHtml(state.geminiError) + '</div>');
      }
      if (state.geminiPrescription) {
        html.push('<div class="ipmvp-gemini-result">' + escapeHtml(state.geminiPrescription) + '</div>');
      }
    } else {
      html.push('<div><strong>🔑 選填：Gemini API Key 直連模式（目前未設定）</strong><div style="font-size:0.84rem;color:#3730a3;margin-top:0.2rem;">您可免費使用上方「零額度智慧診斷」與「📋 一鍵複製完整錯題診斷包」；若需網頁內即時生成個人化補強處方，請點擊頂部導覽列「🔑 Gemini API Key 設定」填入個人 Key。</div></div>');
    }
    html.push('</div>');

    html.push('</div>');
    return html.join('');
  }

  function jumpToSimulation(topicId) {
    try {
      if (global && typeof global.IPMVP_JUMP_TO_SIM === 'function') {
        global.IPMVP_JUMP_TO_SIM(topicId);
        return;
      }
      if (typeof document === 'undefined') return;
      var tabBtn = document.querySelector('.topic-tab[data-topic-id="' + topicId + '"]');
      if (tabBtn) {
        tabBtn.click();
      }
      setTimeout(function () {
        var tier2 = document.getElementById('tier2Container');
        if (tier2) {
          var firstCard = tier2.querySelector('.accordion-card');
          if (firstCard && !firstCard.classList.contains('is-open')) {
            var trig = firstCard.querySelector('.accordion-trigger');
            if (trig) trig.click();
          }
          tier2.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 80);
    } catch (e) {
      // ignore navigation errors
    }
  }

  function copyTextToClipboard(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  async function callGeminiTutorDiagnosis(container, state) {
    var apiKey = getGeminiApiKey();
    if (!apiKey) return;

    state.geminiLoading = true;
    state.geminiError = '';
    renderQuizUI(container, state);

    try {
      var diag = buildDiagnosisSummary(state.questions, state.answers);
      var diagText = buildDiagnosisTextPack(diag, state.bannerTitle);
      var promptText = [
        '你是一位親切的高中生節能與 IPMVP 量測驗證陪練教練「小碳學長」。',
        '請根據以下學員的測驗診斷紀錄，用台灣繁體中文（zh-TW）產出個人化補強處方：',
        '1. 【總評與鼓勵】（2 句話肯定表現並點出最急需補強的主題）',
        '2. 【三大盲點破解】（針對錯題歸納與生活比喻，嚴禁使用 LaTeX 語法，數學請用 × ÷ ＋ － ＝）',
        '3. 【下一步複習處方】（明確指出該回去看哪個主題與模擬圖）',
        '',
        diagText.slice(0, 3500)
      ].join('\n');

      var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
      var res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }]
        })
      });

      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      var data = await res.json();
      var text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
        data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
        data.candidates[0].content.parts[0].text;
      if (!text) {
        throw new Error('Gemini 回傳內容為空');
      }
      state.geminiPrescription = String(text).replace(/\$/g, '').trim();
    } catch (err) {
      state.geminiError = err && err.message ? err.message : '連線失敗，請檢查 API Key 或網路狀態';
    } finally {
      state.geminiLoading = false;
      renderQuizUI(container, state);
    }
  }

  function bindContainerEvents(container) {
    if (!container || container.dataset.engineBound === '1') return;
    container.dataset.engineBound = '1';

    container.addEventListener('click', function (ev) {
      try {
        var target = ev.target;
        if (!target || !target.closest) return;
        var btn = target.closest('[data-ipmvp-action]');
        if (!btn || !container.contains(btn)) return;

        var state = getContainerState(container);
        if (!state) return;

        var action = btn.getAttribute('data-ipmvp-action');
        if (action === 'select-opt') {
          if (state.submitted) return;
          var qid = btn.getAttribute('data-qid');
          var letter = btn.getAttribute('data-letter');
          var q = cache.byId[qid];
          if (!q || !letter) return;

          if (q.isMulti) {
            var cur = state.answers[qid] || '';
            if (cur.indexOf(letter) >= 0) {
              cur = cur.replace(letter, '');
            } else {
              cur = normalizeAnswer(cur + letter);
            }
            state.answers[qid] = cur;
          } else {
            state.answers[qid] = letter;
          }
          playSfx('click');
          renderQuizUI(container, state);
        } else if (action === 'goto') {
          var idx = parseInt(btn.getAttribute('data-idx'), 10);
          if (!isNaN(idx) && idx >= 0 && idx < state.questions.length) {
            state.currentIndex = idx;
            playSfx('click');
            renderQuizUI(container, state);
          }
        } else if (action === 'prev') {
          if (state.currentIndex > 0) {
            state.currentIndex -= 1;
            playSfx('click');
            renderQuizUI(container, state);
          }
        } else if (action === 'next') {
          if (state.currentIndex < state.questions.length - 1) {
            state.currentIndex += 1;
            playSfx('click');
            renderQuizUI(container, state);
          }
        } else if (action === 'submit') {
          if (!state.submitted) {
            state.submitted = true;
            state.statsSnapshot = recordGradingStats(state.questions, state.answers);
            var diag = buildDiagnosisSummary(state.questions, state.answers);
            playSfx(diag.rate >= 70 ? 'correct' : 'submit');
            renderQuizUI(container, state);
          }
        } else if (action === 'toggle-topic-mode') {
          var pool = getFilteredTopicPool(state.topicId);
          if (state.topicMode === 'random10') {
            state.topicMode = 'all';
            state.questions = pool.slice();
          } else {
            state.topicMode = 'random10';
            state.questions = shuffleArray(pool).slice(0, Math.min(10, pool.length));
          }
          state.currentIndex = 0;
          state.answers = {};
          state.submitted = false;
          state.diagCopied = false;
          state.geminiPrescription = '';
          state.geminiError = '';
          renderQuizUI(container, state);
        } else if (action === 'reshuffle') {
          if (state.kind === 'topic') {
            var topicPool = getFilteredTopicPool(state.topicId);
            var limit = state.topicMode === 'all' ? topicPool.length : Math.min(10, topicPool.length);
            state.questions = shuffleArray(topicPool).slice(0, limit);
          } else if (state.kind === 'mock10') {
            state.questions = buildWeaknessMockQuestions(10);
          } else if (state.kind === 'mock20') {
            state.questions = buildWeaknessMockQuestions(20);
          } else if (state.kind === 'mock50') {
            state.questions = buildBalancedMockQuestions(50);
          }
          state.currentIndex = 0;
          state.answers = {};
          state.unlockedSteps = {};
          state.submitted = false;
          state.diagCopied = false;
          state.geminiPrescription = '';
          state.geminiError = '';
          renderQuizUI(container, state);
        } else if (action === 'start-sprint10') {
          startMockQuiz(container, 10);
        } else if (action === 'start-mock20') {
          startMockQuiz(container, 20);
        } else if (action === 'start-mock50') {
          startMockQuiz(container, 50);
        } else if (action === 'unlock-step') {
          var uqid = btn.getAttribute('data-qid');
          if (uqid) {
            if (!state.unlockedSteps) state.unlockedSteps = {};
            state.unlockedSteps[uqid] = Math.min(3, (state.unlockedSteps[uqid] || 0) + 1);
            playSfx('click');
            renderQuizUI(container, state);
          }
        } else if (action === 'back-mock-home') {
          renderMockExamHome(container);
        } else if (action === 'reset-wrong-stats') {
          var fresh = { byId: {}, byTopic: {} };
          for (var i = 0; i < TOPIC_IDS.length; i++) {
            fresh.byTopic[TOPIC_IDS[i]] = { attempts: 0, wrong: 0 };
          }
          writeWrongStats(fresh);
          renderMockExamHome(container);
        } else if (action === 'copy-diag-pack') {
          var diagSummary = buildDiagnosisSummary(state.questions, state.answers);
          var textPack = buildDiagnosisTextPack(diagSummary, state.bannerTitle);
          copyTextToClipboard(textPack).then(function () {
            state.diagCopied = true;
            playSfx('correct');
            renderQuizUI(container, state);
          }).catch(function () {});
        } else if (action === 'call-gemini-rx') {
          callGeminiTutorDiagnosis(container, state);
        } else if (action === 'jump-to-sim') {
          var simTopic = btn.getAttribute('data-sim-topic') || 'T1';
          playSfx('click');
          jumpToSimulation(simTopic);
        } else if (action === 'toggle-inline-tutor') {
          state.showInlineTutor = !state.showInlineTutor;
          renderQuizUI(container, state);
        }
      } catch (err) {
        // 避免未捕獲例外中斷使用者介面
      }
    });
  }

  function getFilteredTopicPool(topicId) {
    var pool = cache.byTopic[topicId] || [];
    var kw = String(globalSearchKeyword || '').trim().toLowerCase();
    if (!kw) return pool;
    var filtered = [];
    for (var i = 0; i < pool.length; i++) {
      var q = pool[i];
      var hay = [q.id, q.q, q.exp, q.law, q.note, (q.opts || []).join(' ')].join(' ').toLowerCase();
      if (hay.indexOf(kw) >= 0) filtered.push(q);
    }
    return filtered;
  }

  function renderQuizUI(container, state) {
    if (!container || !state) return;
    injectStyles();
    bindContainerEvents(container);
    setContainerState(container, state);

    var qs = state.questions || [];
    if (qs.length === 0) {
      var emptyMsg = state.globalSearchActive
        ? '全局搜尋「' + escapeHtml(globalSearchKeyword) + '」在本主題目前無直接命中題目，請嘗試其他關鍵字或清除搜尋。'
        : '目前沒有符合條件的題目可供練習，請切換其他主題或關鍵字。';
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">' + emptyMsg + '</div></div>';
      return;
    }

    if (state.currentIndex >= qs.length) state.currentIndex = 0;
    var q = qs[state.currentIndex];
    var userAns = normalizeAnswer(state.answers[q.id] || '');
    var answeredCount = 0;
    for (var i = 0; i < qs.length; i++) {
      if (normalizeAnswer(state.answers[qs[i].id] || '')) answeredCount++;
    }

    var html = [];
    html.push('<div class="ipmvp-quiz-wrap">');

    // Toolbar
    html.push('<div class="ipmvp-toolbar">');
    html.push('<div class="ipmvp-toolbar-group">');
    if (state.bannerTitle) {
      html.push('<strong>' + escapeHtml(state.bannerTitle) + '</strong>');
    }
    html.push('<span class="ipmvp-badge">第 ' + (state.currentIndex + 1) + ' / ' + qs.length + ' 題</span>');
    html.push('<span class="ipmvp-badge">已作答 ' + answeredCount + ' / ' + qs.length + ' 題</span>');
    html.push('</div>');

    html.push('<div class="ipmvp-toolbar-group">');
    if (state.kind === 'topic') {
      var fullCount = getFilteredTopicPool(state.topicId).length;
      if (state.topicMode === 'random10') {
        html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="toggle-topic-mode">切換：本主題全題庫練習（共 ' + fullCount + ' 題）</button>');
        html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="reshuffle">重新抽 10 題</button>');
      } else {
        html.push('<button type="button" class="ipmvp-btn ipmvp-btn-active" data-ipmvp-action="toggle-topic-mode">返回：隨機 10 題專注模式</button>');
      }
    } else if (state.kind === 'mock10' || state.kind === 'mock20' || state.kind === 'mock50') {
      html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="back-mock-home">返回弱點總覽</button>');
    }
    html.push('</div>');
    html.push('</div>');

    if (state.notice) {
      html.push('<div class="ipmvp-notice">' + escapeHtml(state.notice) + '</div>');
    }

    // Question Number Dot Navigation
    html.push('<div class="ipmvp-dots" role="navigation" aria-label="題號導覽">');
    for (var d = 0; d < qs.length; d++) {
      var dq = qs[d];
      var dAns = normalizeAnswer(state.answers[dq.id] || '');
      var dotCls = 'ipmvp-dot';
      if (d === state.currentIndex) dotCls += ' is-current';
      if (state.submitted) {
        dotCls += (dAns === dq.ans) ? ' is-correct' : ' is-wrong';
      } else if (dAns) {
        dotCls += ' is-answered';
      }
      html.push('<button type="button" class="' + dotCls + '" data-ipmvp-action="goto" data-idx="' + d + '">' + (d + 1) + '</button>');
    }
    html.push('</div>');

    // Current Question Card
    var topicLabel = (TOPIC_META[q.topicId] && TOPIC_META[q.topicId].short) || q.topicId;
    html.push('<div class="ipmvp-card">');
    html.push('<div class="ipmvp-q-meta">');
    html.push('<span class="ipmvp-badge ipmvp-badge-topic">' + escapeHtml(topicLabel) + '</span>');
    html.push('<span class="ipmvp-badge">' + escapeHtml(q.id) + '</span>');
    html.push('<span class="ipmvp-badge">' + escapeHtml(q.diff || '基礎') + '</span>');
    html.push('<span class="ipmvp-badge' + (q.isMulti ? ' ipmvp-badge-multi' : '') + '">' + (q.isMulti ? '複選題（可複選）' : '單選題') + '</span>');
    html.push('</div>');

    html.push('<p class="ipmvp-q-stem">' + escapeHtml((state.currentIndex + 1) + '. ' + q.q) + '</p>');

    var calcHints = extractCalcHints(q);
    if (calcHints.length > 0 && !state.submitted) {
      var unlockedCnt = (state.unlockedSteps && state.unlockedSteps[q.id]) || 0;
      html.push('<div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:10px 12px;margin-bottom:12px;">');
      html.push('<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">');
      html.push('<strong style="font-size:0.86rem;color:#1e40af;">🧮 計算題逐步解鎖提示（已解鎖 ' + unlockedCnt + ' / ' + calcHints.length + ' 步）</strong>');
      if (unlockedCnt < calcHints.length) {
        html.push('<button type="button" class="ipmvp-btn" style="min-height:1.9rem;padding:0.25rem 0.65rem;font-size:0.82rem;" data-ipmvp-action="unlock-step" data-qid="' + escapeHtml(q.id) + '">解鎖 Step ' + (unlockedCnt + 1) + '</button>');
      }
      html.push('</div>');
      for (var hi = 0; hi < unlockedCnt; hi++) {
        var hbg = hi === 0 ? '#dbeafe' : (hi === 1 ? '#fef3c7' : '#dcfce7');
        var hfg = hi === 0 ? '#1e40af' : (hi === 1 ? '#92400e' : '#166534');
        html.push('<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:' + hbg + ';color:' + hfg + ';font-size:0.84rem;font-weight:700;">' + escapeHtml(calcHints[hi]) + '</div>');
      }
      html.push('</div>');
    }

    var letters = ['A', 'B', 'C', 'D'];
    html.push('<div class="ipmvp-opts">');
    for (var o = 0; o < 4; o++) {
      var optText = q.opts[o];
      if (!optText) continue;
      var letter = letters[o];
      var isSelected = userAns.indexOf(letter) >= 0;
      var optCls = 'ipmvp-opt-btn';
      if (isSelected) optCls += ' is-selected';
      if (state.submitted) {
        if (q.ans.indexOf(letter) >= 0) optCls += ' is-right-ans';
        else if (isSelected) optCls += ' is-wrong-ans';
      }
      html.push('<button type="button" class="' + optCls + '" data-ipmvp-action="select-opt" data-qid="' + escapeHtml(q.id) + '" data-letter="' + letter + '">');
      html.push('<span class="ipmvp-opt-key">' + letter + '</span>');
      html.push('<span>' + escapeHtml(optText) + '</span>');
      html.push('</button>');
    }
    html.push('</div>');

    // Bottom Navigation & Unified Submit
    html.push('<div class="ipmvp-nav-row">');
    html.push('<div class="ipmvp-toolbar-group">');
    html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="prev"' + (state.currentIndex === 0 ? ' disabled' : '') + '>上一題</button>');
    html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="next"' + (state.currentIndex >= qs.length - 1 ? ' disabled' : '') + '>下一題</button>');
    if (state.submitted) {
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-sim" data-ipmvp-action="toggle-inline-tutor">' + (state.showInlineTutor ? '收合小碳學長解析' : '🤖 小碳學長解析本題') + '</button>');
    }
    html.push('</div>');

    html.push('<div class="ipmvp-toolbar-group">');
    if (!state.submitted) {
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-success" data-ipmvp-action="submit">交卷批改</button>');
    } else {
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-primary" data-ipmvp-action="reshuffle">再測一回合</button>');
    }
    html.push('</div>');
    html.push('</div>');

    if (state.submitted && (state.showInlineTutor || userAns !== q.ans)) {
      html.push(renderAiTutorBox(q, userAns));
    }

    html.push('</div>'); // .ipmvp-card

    // Post-submit Grading Banner, Dual-mode Diagnosis Report & Auto-expanded Wrong Answer List
    if (state.submitted) {
      var correctCount = 0;
      var wrongItems = [];
      for (var k = 0; k < qs.length; k++) {
        var item = qs[k];
        var ua = normalizeAnswer(state.answers[item.id] || '');
        if (ua === item.ans) {
          correctCount++;
        } else {
          wrongItems.push({ index: k + 1, q: item, userAns: ua });
        }
      }
      var score = Math.round((correctCount / qs.length) * 100);

      html.push('<div class="ipmvp-result-banner">');
      html.push('<div class="ipmvp-result-score">測驗成績：' + score + ' 分（答對 ' + correctCount + ' / ' + qs.length + ' 題）</div>');
      if (wrongItems.length === 0) {
        html.push('<div>太棒了！本回合全部答對，已同步更新您的學習紀錄。</div>');
      } else {
        html.push('<div>共有 <strong>' + wrongItems.length + ' 題</strong>答錯，AI 導師「小碳學長」已為您展開逐題白話拆解並產出學習診斷報告：</div>');
      }
      html.push('</div>');

      html.push(renderDiagnosisReportHtml(state));

      if (wrongItems.length > 0) {
        html.push('<div class="ipmvp-wrong-list">');
        for (var w = 0; w < wrongItems.length; w++) {
          var wi = wrongItems[w];
          var wq = wi.q;
          html.push('<div class="ipmvp-wrong-item">');
          html.push('<div class="ipmvp-q-meta">');
          html.push('<span class="ipmvp-badge">第 ' + wi.index + ' 題</span>');
          html.push('<span class="ipmvp-badge">' + escapeHtml(wq.id) + '</span>');
          html.push('<span class="ipmvp-badge ipmvp-badge-topic">' + escapeHtml((TOPIC_META[wq.topicId] && TOPIC_META[wq.topicId].short) || wq.topicId) + '</span>');
          html.push('</div>');
          html.push('<p class="ipmvp-q-stem">' + escapeHtml(wq.q) + '</p>');
          html.push('<div class="ipmvp-wrong-ans-row">');
          html.push('<span style="color:#991b1b;"><strong>您的誤選：</strong>' + escapeHtml(formatOptionDisplay(wq, wi.userAns)) + '</span>');
          html.push('<span style="color:#14532d;"><strong>正確答案：</strong>' + escapeHtml(formatOptionDisplay(wq, wq.ans)) + '</span>');
          html.push('</div>');
          if (wq.law) {
            html.push('<div class="ipmvp-exp-box"><strong>法規與標準依據：</strong>' + escapeHtml(wq.law) + '</div>');
          }
          html.push(renderAiTutorBox(wq, wi.userAns));
          html.push('</div>');
        }
        html.push('</div>');
      }
    }

    html.push('</div>'); // .ipmvp-quiz-wrap
    container.innerHTML = html.join('');
  }

  function renderTopicQuiz(container, topicId) {
    if (!container) return;
    var tid = TOPIC_META[topicId] ? topicId : 'T1';
    lastRenderCtx = { kind: 'topic', container: container, topicId: tid };

    var renderNow = function () {
      var pool = getFilteredTopicPool(tid);
      var picked = shuffleArray(pool).slice(0, Math.min(10, pool.length));
      var notice = globalSearchKeyword
        ? '全局搜尋「' + globalSearchKeyword + '」：本主題共篩選出 ' + pool.length + ' 題相關考題。'
        : '';
      renderQuizUI(container, {
        kind: 'topic',
        topicId: tid,
        topicMode: 'random10',
        bannerTitle: TOPIC_META[tid].title,
        notice: notice,
        globalSearchActive: Boolean(globalSearchKeyword),
        questions: picked,
        currentIndex: 0,
        answers: {},
        submitted: false
      });
    };

    if (!cache.initialized) {
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">正在載入題庫資料，請稍候…</div></div>';
      init().then(renderNow);
      return;
    }
    renderNow();
  }

  function findKeywordQuestions(keyword) {
    var kw = String(keyword || '').trim();
    if (!kw) return { questions: shuffleArray(cache.all).slice(0, 10), fuzzy: true, keyword: kw };

    var kwLower = kw.toLowerCase();
    var exact = [];
    for (var i = 0; i < cache.all.length; i++) {
      var q = cache.all[i];
      var hay = [q.q, q.exp, q.law, q.note, q.origUnit, (q.opts || []).join(' ')].join(' ').toLowerCase();
      if (hay.indexOf(kwLower) >= 0) {
        exact.push(q);
      }
    }
    if (exact.length > 0) {
      return { questions: shuffleArray(exact).slice(0, 10), fuzzy: false, keyword: kw };
    }

    // 模糊比對：拆解詞彙與雙字元詞根計分
    var tokens = kw.split(/[\s\/／()（）\[\]【】、,，.。:：;；\-—與及和]+/).filter(function (t) {
      return t && t.length >= 2;
    });
    if (tokens.length === 0 && kw.length >= 2) {
      for (var c = 0; c < kw.length - 1; c++) {
        tokens.push(kw.slice(c, c + 2));
      }
    }

    var scored = [];
    for (var j = 0; j < cache.all.length; j++) {
      var item = cache.all[j];
      var text = [item.q, item.exp, item.law, item.note, item.origUnit].join(' ').toLowerCase();
      var score = 0;
      for (var t = 0; t < tokens.length; t++) {
        var tk = tokens[t].toLowerCase();
        if (text.indexOf(tk) >= 0) score += tk.length;
      }
      if (score > 0) scored.push({ q: item, score: score });
    }
    scored.sort(function (a, b) { return b.score - a.score; });

    if (scored.length > 0) {
      var top = scored.slice(0, 10).map(function (s) { return s.q; });
      return { questions: top, fuzzy: true, keyword: kw };
    }

    return { questions: [], fuzzy: true, keyword: kw };
  }

  function renderKeywordQuiz(container, keyword) {
    if (!container) return;

    var renderNow = function () {
      var res = findKeywordQuestions(keyword);
      var notice = '';
      if (res.questions.length === 0) {
        notice = '目前題庫尚無「' + res.keyword + '」直接對應考題，建議前往主題 1–6 或主題 8 模擬考練習。';
      } else if (res.fuzzy) {
        notice = '「' + res.keyword + '」精準比對無題，已為您自動模糊推薦最相關的 ' + res.questions.length + ' 題實務考題。';
      }
      renderQuizUI(container, {
        kind: 'keyword',
        keyword: res.keyword,
        bannerTitle: '關鍵字實戰演練：' + (res.keyword || '綜合'),
        notice: notice,
        questions: res.questions,
        currentIndex: 0,
        answers: {},
        submitted: false
      });
    };

    if (!cache.initialized) {
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">正在載入題庫資料，請稍候…</div></div>';
      init().then(renderNow);
      return;
    }
    renderNow();
  }

  function buildWeaknessMockQuestions(count) {
    var stats = readWrongStats();
    var scored = cache.all.map(function (q) {
      var qStat = stats.byId[q.id] || { attempts: 0, wrong: 0 };
      var tStat = stats.byTopic[q.topicId] || { attempts: 0, wrong: 0 };
      var tRate = tStat.attempts > 0 ? (tStat.wrong / tStat.attempts) : 0;
      var priority = (qStat.wrong * 10) + (tRate * 3) + Math.random() * 0.5;
      return { q: q, priority: priority };
    });
    scored.sort(function (a, b) { return b.priority - a.priority; });
    return scored.slice(0, Math.min(count, scored.length)).map(function (s) { return s.q; });
  }

  function buildBalancedMockQuestions(count) {
    var picked = [];
    var used = Object.create(null);
    var perTopic = Math.max(1, Math.floor(count / TOPIC_IDS.length));

    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var pool = shuffleArray(cache.byTopic[TOPIC_IDS[i]] || []);
      for (var j = 0; j < Math.min(perTopic, pool.length); j++) {
        picked.push(pool[j]);
        used[pool[j].id] = true;
      }
    }

    if (picked.length < count) {
      var rest = shuffleArray(cache.all);
      for (var k = 0; k < rest.length && picked.length < count; k++) {
        if (!used[rest[k].id]) {
          picked.push(rest[k]);
          used[rest[k].id] = true;
        }
      }
    }

    return shuffleArray(picked).slice(0, Math.min(count, picked.length));
  }

  function startMockQuiz(container, count) {
    var qs = count === 50 ? buildBalancedMockQuestions(50) : buildWeaknessMockQuestions(count);
    var kind = count === 10 ? 'mock10' : (count === 20 ? 'mock20' : 'mock50');
    var title = count === 10
      ? '⚡ 10 分鐘高頻弱點衝刺（前 10 題）'
      : (count === 20 ? '20 題錯題弱點優先特訓' : '50 題全真模擬考（100 分制）');
    renderQuizUI(container, {
      kind: kind,
      bannerTitle: title,
      questions: qs,
      currentIndex: 0,
      answers: {},
      unlockedSteps: {},
      submitted: false
    });
  }

  function renderMockExamHome(container) {
    if (!container) return;
    injectStyles();
    bindContainerEvents(container);
    setContainerState(container, { kind: 'mock-home' });

    var stats = readWrongStats();
    var html = [];
    html.push('<div class="ipmvp-quiz-wrap">');

    html.push('<div class="ipmvp-mock-grid">');
    html.push('<div class="ipmvp-mock-card" style="border-color:#f59e0b;background:#fffbeb;">');
    html.push('<div><h3 style="margin:0 0 0.4rem 0;font-size:1.05rem;color:#b45309;">⚡ 10 分鐘高頻弱點衝刺（10 題）</h3><p style="margin:0;color:#475569;font-size:0.9rem;line-height:1.5;">自動篩選錯題率最高的前 10 題，附計算題逐步解鎖與 3 秒關鍵詞雷達。</p></div>');
    html.push('<button type="button" class="ipmvp-btn" style="background:#f59e0b;color:#0f172a;border-color:#f59e0b;" data-ipmvp-action="start-sprint10">一鍵啟動 10 題弱點衝刺</button>');
    html.push('</div>');

    html.push('<div class="ipmvp-mock-card">');
    html.push('<div><h3 style="margin:0 0 0.4rem 0;font-size:1.05rem;">20 題錯題弱點優先</h3><p style="margin:0;color:#475569;font-size:0.9rem;line-height:1.5;">優先挑選您歷史答錯次數較多與高錯題率主題之考題，精準補強弱項（共 ' + cache.all.length + ' 題庫存）。</p></div>');
    html.push('<button type="button" class="ipmvp-btn ipmvp-btn-primary" data-ipmvp-action="start-mock20">開始 20 題弱點特訓</button>');
    html.push('</div>');

    html.push('<div class="ipmvp-mock-card">');
    html.push('<div><h3 style="margin:0 0 0.4rem 0;font-size:1.05rem;">50 題全真模擬考（100 分制）</h3><p style="margin:0;color:#475569;font-size:0.9rem;line-height:1.5;">均衡涵蓋 T1–T6 六大主題，模擬正式檢定配題比例，交卷後立即產生完整錯題解析。</p></div>');
    html.push('<button type="button" class="ipmvp-btn ipmvp-btn-success" data-ipmvp-action="start-mock50">開始 50 題全真模擬考</button>');
    html.push('</div>');
    html.push('</div>');

    html.push('<div class="ipmvp-bar-list">');
    html.push('<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.35rem;">');
    html.push('<strong style="font-size:0.98rem;">各主題（T1–T6）即時作答與錯題率弱點分析</strong>');
    html.push('<button type="button" class="ipmvp-btn" style="font-size:0.8rem;min-height:1.9rem;padding:0.25rem 0.65rem;" data-ipmvp-action="reset-wrong-stats">重設統計</button>');
    html.push('</div>');

    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var tid = TOPIC_IDS[i];
      var ts = stats.byTopic[tid] || { attempts: 0, wrong: 0 };
      var rate = ts.attempts > 0 ? Math.round((ts.wrong / ts.attempts) * 100) : 0;
      var barColor = rate >= 40 ? '#dc2626' : (rate >= 20 ? '#d97706' : '#16a34a');
      var topicCount = (cache.byTopic[tid] || []).length;

      html.push('<div class="ipmvp-bar-row">');
      html.push('<div class="ipmvp-bar-head">');
      html.push('<span>' + escapeHtml(TOPIC_META[tid].title) + '（題庫 ' + topicCount + ' 題）</span>');
      html.push('<span>作答 ' + ts.attempts + ' 題｜錯題 ' + ts.wrong + ' 題｜錯題率 ' + rate + '%</span>');
      html.push('</div>');
      html.push('<div class="ipmvp-bar-track"><div class="ipmvp-bar-fill" style="width:' + rate + '%;background:' + barColor + ';"></div></div>');
      html.push('</div>');
    }

    html.push('</div>');
    html.push('</div>');

    container.innerHTML = html.join('');
  }

  function renderMockExam(container) {
    if (!container) return;
    lastRenderCtx = { kind: 'mock', container: container };
    if (!cache.initialized) {
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">正在載入題庫資料，請稍候…</div></div>';
      init().then(function () {
        renderMockExamHome(container);
      });
      return;
    }
    renderMockExamHome(container);
  }

  function setGlobalSearch(kw) {
    globalSearchKeyword = String(kw || '').trim();
    var kwLower = globalSearchKeyword.toLowerCase();
    var totalMatches = 0;
    var byTopic = {};
    for (var i = 0; i < TOPIC_IDS.length; i++) {
      var tid = TOPIC_IDS[i];
      var pool = getFilteredTopicPool(tid);
      byTopic[tid] = pool.length;
      totalMatches += pool.length;
    }
    if (lastRenderCtx && lastRenderCtx.kind === 'topic' && lastRenderCtx.container) {
      renderTopicQuiz(lastRenderCtx.container, lastRenderCtx.topicId);
    }
    return {
      keyword: globalSearchKeyword,
      totalMatches: kwLower ? totalMatches : cache.all.length,
      byTopic: byTopic
    };
  }

  var api = {
    init: init,
    getSummary: getSummary,
    setGlobalSearch: setGlobalSearch,
    getTopicQuestions: function (topicId) {
      return (cache.byTopic[topicId] || []).slice();
    },
    getAllQuestions: function () {
      return cache.all.slice();
    },
    renderTopicQuiz: renderTopicQuiz,
    renderKeywordQuiz: renderKeywordQuiz,
    renderMockExam: renderMockExam,
    // 供單元測試與工具驗證
    _parseRFC4180CSV: parseRFC4180CSV,
    _isIrrelevantIPAS: isIrrelevantIPAS,
    _classifyTopic: classifyTopic,
    _TOPIC_META: TOPIC_META
  };

  if (global) {
    global.IPMVP_ENGINE = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
