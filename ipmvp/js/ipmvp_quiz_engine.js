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
      '.ipmvp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; padding: 0.5rem 0.9rem; font-size: 0.9rem; font-weight: 600; border-radius: 0.5rem; border: 1px solid #cbd5e1; background: #ffffff; color: #1e293b; cursor: pointer; transition: all 0.15s ease; min-height: 2.35rem; }',
      '.ipmvp-btn:hover { background: #f1f5f9; border-color: #94a3b8; }',
      '.ipmvp-btn:disabled { opacity: 0.45; cursor: not-allowed; }',
      '.ipmvp-btn-primary { background: #1e3a8a; color: #ffffff; border-color: #1e3a8a; }',
      '.ipmvp-btn-primary:hover { background: #1d4ed8; border-color: #1d4ed8; }',
      '.ipmvp-btn-success { background: #14532d; color: #ffffff; border-color: #14532d; }',
      '.ipmvp-btn-success:hover { background: #166534; border-color: #166534; }',
      '.ipmvp-btn-active { background: #0f766e; color: #ffffff; border-color: #0f766e; }',
      '.ipmvp-dots { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1rem; padding: 0.65rem; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 0.75rem; }',
      '.ipmvp-dot { min-width: 2rem; white-space: nowrap; height: 2rem; padding: 0 0.45rem; border-radius: 9999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 0.82rem; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.15s ease; }',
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
      '.ipmvp-opt-btn { width: 100%; text-align: left; display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.78rem 0.95rem; border: 1.5px solid #cbd5e1; border-radius: 0.65rem; background: #ffffff; color: #1e293b; font-size: 0.96rem; line-height: 1.5; cursor: pointer; transition: all 0.15s ease; word-break: break-word; }',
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
      '.ipmvp-exp-box { margin-top: 0.6rem; padding: 0.75rem 0.9rem; background: #f8fafc; border-radius: 0.5rem; border: 1px solid #e2e8f0; font-size: 0.92rem; line-height: 1.65; color: #334155; }',
      '.ipmvp-mock-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.85rem; margin-bottom: 1.15rem; }',
      '.ipmvp-mock-card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 0.875rem; padding: 1rem; display: flex; flex-direction: column; justify-content: space-between; gap: 0.75rem; }',
      '.ipmvp-bar-list { display: flex; flex-direction: column; gap: 0.65rem; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 0.875rem; padding: 1rem; }',
      '.ipmvp-bar-row { display: flex; flex-direction: column; gap: 0.25rem; }',
      '.ipmvp-bar-head { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.35rem; font-size: 0.88rem; font-weight: 600; }',
      '.ipmvp-bar-track { width: 100%; height: 0.65rem; background: #e2e8f0; border-radius: 9999px; overflow: hidden; }',
      '.ipmvp-bar-fill { height: 100%; border-radius: 9999px; transition: width 0.3s ease; }',
      '.ipmvp-notice { padding: 0.75rem 1rem; border-radius: 0.65rem; background: #fefce8; border: 1px solid #fde047; color: #854d0e; font-size: 0.9rem; margin-bottom: 0.85rem; }'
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
          renderQuizUI(container, state);
        } else if (action === 'goto') {
          var idx = parseInt(btn.getAttribute('data-idx'), 10);
          if (!isNaN(idx) && idx >= 0 && idx < state.questions.length) {
            state.currentIndex = idx;
            renderQuizUI(container, state);
          }
        } else if (action === 'prev') {
          if (state.currentIndex > 0) {
            state.currentIndex -= 1;
            renderQuizUI(container, state);
          }
        } else if (action === 'next') {
          if (state.currentIndex < state.questions.length - 1) {
            state.currentIndex += 1;
            renderQuizUI(container, state);
          }
        } else if (action === 'submit') {
          if (!state.submitted) {
            state.submitted = true;
            state.statsSnapshot = recordGradingStats(state.questions, state.answers);
            renderQuizUI(container, state);
          }
        } else if (action === 'toggle-topic-mode') {
          var pool = cache.byTopic[state.topicId] || [];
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
          renderQuizUI(container, state);
        } else if (action === 'reshuffle') {
          if (state.kind === 'topic') {
            var topicPool = cache.byTopic[state.topicId] || [];
            var limit = state.topicMode === 'all' ? topicPool.length : Math.min(10, topicPool.length);
            state.questions = shuffleArray(topicPool).slice(0, limit);
          } else if (state.kind === 'mock20') {
            state.questions = buildWeaknessMockQuestions(20);
          } else if (state.kind === 'mock50') {
            state.questions = buildBalancedMockQuestions(50);
          }
          state.currentIndex = 0;
          state.answers = {};
          state.submitted = false;
          renderQuizUI(container, state);
        } else if (action === 'start-mock20') {
          startMockQuiz(container, 20);
        } else if (action === 'start-mock50') {
          startMockQuiz(container, 50);
        } else if (action === 'back-mock-home') {
          renderMockExamHome(container);
        } else if (action === 'reset-wrong-stats') {
          var fresh = { byId: {}, byTopic: {} };
          for (var i = 0; i < TOPIC_IDS.length; i++) {
            fresh.byTopic[TOPIC_IDS[i]] = { attempts: 0, wrong: 0 };
          }
          writeWrongStats(fresh);
          renderMockExamHome(container);
        }
      } catch (err) {
        // 避免未捕獲例外中斷使用者介面
      }
    });
  }

  function renderQuizUI(container, state) {
    if (!container || !state) return;
    injectStyles();
    bindContainerEvents(container);
    setContainerState(container, state);

    var qs = state.questions || [];
    if (qs.length === 0) {
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">目前沒有符合條件的題目可供練習，請切換其他主題或關鍵字。</div></div>';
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
      var fullCount = (cache.byTopic[state.topicId] || []).length;
      if (state.topicMode === 'random10') {
        html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="toggle-topic-mode">切換：本主題全題庫練習（共 ' + fullCount + ' 題）</button>');
        html.push('<button type="button" class="ipmvp-btn" data-ipmvp-action="reshuffle">重新抽 10 題</button>');
      } else {
        html.push('<button type="button" class="ipmvp-btn ipmvp-btn-active" data-ipmvp-action="toggle-topic-mode">返回：隨機 10 題專注模式</button>');
      }
    } else if (state.kind === 'mock20' || state.kind === 'mock50') {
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
    html.push('</div>');

    html.push('<div class="ipmvp-toolbar-group">');
    if (!state.submitted) {
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-success" data-ipmvp-action="submit">交卷批改</button>');
    } else {
      html.push('<button type="button" class="ipmvp-btn ipmvp-btn-primary" data-ipmvp-action="reshuffle">再測一回合</button>');
    }
    html.push('</div>');
    html.push('</div>');
    html.push('</div>'); // .ipmvp-card

    // Post-submit Grading Banner & Auto-expanded Wrong Answer List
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
        html.push('<div>共有 <strong>' + wrongItems.length + ' 題</strong>答錯，已自動為您展開完整錯題解析並寫入弱點紀錄：</div>');
      }
      html.push('</div>');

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
          html.push('<div class="ipmvp-exp-box">');
          html.push('<div><strong>白話步驟解析：</strong>' + escapeHtml(wq.exp || '暫無解析') + '</div>');
          if (wq.law) {
            html.push('<div style="margin-top:0.35rem;color:#475569;font-size:0.85rem;"><strong>法規與標準依據：</strong>' + escapeHtml(wq.law) + '</div>');
          }
          html.push('</div>');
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

    var renderNow = function () {
      var pool = cache.byTopic[tid] || [];
      var picked = shuffleArray(pool).slice(0, Math.min(10, pool.length));
      renderQuizUI(container, {
        kind: 'topic',
        topicId: tid,
        topicMode: 'random10',
        bannerTitle: TOPIC_META[tid].title,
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
    var qs = count === 20 ? buildWeaknessMockQuestions(20) : buildBalancedMockQuestions(50);
    renderQuizUI(container, {
      kind: count === 20 ? 'mock20' : 'mock50',
      bannerTitle: count === 20 ? '20 題錯題弱點優先特訓' : '50 題全真模擬考（100 分制）',
      questions: qs,
      currentIndex: 0,
      answers: {},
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
    if (!cache.initialized) {
      container.innerHTML = '<div class="ipmvp-quiz-wrap"><div class="ipmvp-notice">正在載入題庫資料，請稍候…</div></div>';
      init().then(function () {
        renderMockExamHome(container);
      });
      return;
    }
    renderMockExamHome(container);
  }

  var api = {
    init: init,
    getSummary: getSummary,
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
