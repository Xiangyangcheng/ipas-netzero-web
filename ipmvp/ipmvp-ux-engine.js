/**
 * IPMVP 國際量測與驗證實戰平台 — Stage 2B v1.0 UX & Learning Engine (Zero-Build Vanilla JS)
 * 嚴格遵守 netzero-ui-ux-optimizer 規範：
 * - 無外部 CDN、純零建置瀏覽器原生執行、零寫死 API Key
 * - Global Error Boundary (error / unhandledrejection / safeRender / safeGet) + 三層防呆降級
 * - 1. IndexedDB 0ms -> 2. Background GAS sync (3s AbortController, HTTP 500 safe) -> 3. Static repo JSON/CSV fallback
 * - requestIdleCallback 背景預載下一單元與計算機模組
 * - 長文壓縮引擎：頂部 30 秒口訣膠囊 + 全卡「💡 一句話」(<=25字) + 測驗選項嚴控 <=25 中文字
 * - Options A/B/C/D 三支柱條件矩陣 + 高雄石化／鋼鐵廠冰水主機與空壓機群組 Option B/C + OAT 例行調整
 * - 純本機零 API Key 百科秒搜 (40px 搜尋列、250ms 防抖、預索引小寫陣列、display:none 零重建、隱藏定義抽考)
 * - M&V 節能減碳防呆計算機 (padding-top:24px 防裁切、千分位、🔒 0.494 解鎖/還原、考官陷阱提示、一鍵複製 MD)
 * - 純淨 TTS 播放（無多餘前綴）+ 錯題自動語音介入
 * - UMD 匯出 window.IPMVPUX / window.IPMVP_UX / module.exports 供 verify_web.py 壓力測試
 */
(function (root) {
  'use strict';

  var ENGINE_VERSION = 'ipmvp-ux-2026.12.v1.0';
  var IDB_NAME = 'IPMVPOfflineDB';
  var IDB_VERSION = 1;
  var IDB_STORE = 'kv';
  var API_KEY_STORAGE = 'gemini_api_key';
  var API_KEY_IDLE_MS = 15 * 60 * 1000; // 15 minutes idle auto-lock
  var FETCH_TIMEOUT_MS = 3000;          // 3-second AbortController timeout
  var OFFICIAL_EF_DEFAULT = 0.494;      // 官方電力排碳係數鎖定值 (kgCO2e/kWh)
  var SR_INTERVALS_DAYS = [1, 3, 7, 21];

  var DEFAULT_EXAM_FALLBACK = {
    updated_at: '2026-12-31T08:00:00+08:00',
    offline_fallback: true,
    exam_schedule: [
      { name: '115年 iPAS 淨零碳規劃管理師（初／中級）第1梯次', exam_date: '2026-05-16', reg_deadline: '2026-04-10', source: '經濟部產發署 iPAS' },
      { name: '115年 IPMVP CMVP 國際量測驗證師認證梯次', exam_date: '2026-08-22', reg_deadline: '2026-07-20', source: 'EVO / 台灣綠基會' },
      { name: '115年 iPAS 淨零碳規劃管理師（中級）第2梯次', exam_date: '2026-11-14', reg_deadline: '2026-10-09', source: '經濟部產發署 iPAS' },
      { name: '116年 IPMVP 與深度節能驗證衝刺梯次', exam_date: '2027-05-15', reg_deadline: '2027-04-09', source: '經濟部能源署 / iPAS' }
    ],
    notices: [],
    flagged_question_tags: ['114年電力排碳係數', '114-117深度節能', '契約容量800kW']
  };

  var TRAP_TAGS = [
    '【法規張冠李戴】',
    '【單位與係數換算陷阱】',
    '【門檻邊界誤判】',
    '【否定詞與例外漏看】',
    '【基線調整條件誤用】'
  ];

  var ERROR_REASON_TAGS = ['看漏否定詞', '單位換算錯', '門檻混淆', '觀念陌生'];

  var SUB_TOPIC_ORDER = ['L1_Core', 'L1_Term', 'L2_Case', 'L2_Sys', 'L2_Sprint', 'L3_Math', 'L3_Base'];

  var MV_OPTION_TRAPS = {
    'Option A': '【法規張冠李戴】Option A 僅可約定非關鍵參數（如固定排程時數）；若裝設人感或調光，時數變關鍵參數，必須改採 Option B！',
    'Option B': '【基線調整條件誤用】Option B 隔離邊界須含附屬泵塔與乾燥機，且須隨外氣溫度（OAT）或用氣量執行例行調整（±RA）；嚴禁低溫差 ΔT < 2°C 忽略 RSS 誤差！',
    'Option C': '【門檻邊界誤判】Option C 全廠總表要求預期節電率 ≥ 10%，且月迴歸須同時通過 CV(RMSE) ≤ 15%、NMBE ≤ ±5% 與 R² ≥ 0.75！',
    'Option D': '【否定詞與例外漏看】Option D 模擬模型絕不可直接套設計參數交差，必以至少 12 個月實測帳單校準至月度 CV(RMSE) ≤ 15%、NMBE ≤ ±5%！'
  };

  // ==================== 1. Pure Testable Helpers (Node + Browser Safe) ====================

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeJsonParse(str, fallback) {
    if (str === null || str === undefined || str === '') return fallback;
    if (typeof str === 'object') return str;
    try {
      var parsed = JSON.parse(String(str));
      return (parsed === null || parsed === undefined) ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }

  /**
   * Safe Optional-Chaining Getter: never throws on null/undefined/primitive
   */
  function safeGet(obj, path, fallback) {
    var fb = (fallback === undefined) ? '尚無資料' : fallback;
    if (obj === null || obj === undefined) return fb;
    if (path === null || path === undefined || path === '') return fb;
    var parts = Array.isArray(path)
      ? path
      : String(path).replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined || (typeof cur !== 'object' && typeof cur !== 'function')) {
        return fb;
      }
      cur = cur[parts[i]];
    }
    if (cur === null || cur === undefined || cur === '') return fb;
    return cur;
  }

  /**
   * Compress text into <= maxCjk CJK-char plain one-liner (strips raw HTML tags safely)
   */
  function compressOneLiner(text, maxCjk) {
    var limit = Math.max(8, Number(maxCjk) || 25);
    var raw = String(text === null || text === undefined ? '' : text)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!raw) return '掌握邊界、參數與紅線門檻';
    var first = raw.split(/[。！？\n；]/)[0].trim() || raw;
    var cjkCount = 0;
    var out = '';
    for (var i = 0; i < first.length; i++) {
      var ch = first[i];
      if (/[\u4E00-\u9FFF]/.test(ch)) {
        if (cjkCount >= limit) break;
        cjkCount++;
      }
      if (out.length >= limit + 16) break;
      out += ch;
    }
    return out.replace(/[，、：:；\s]+$/, '') || '掌握邊界、參數與紅線門檻';
  }

  /**
   * Format numbers with thousands commas (e.g. 500000 -> "500,000", 1250000 -> "1,250,000.000")
   */
  function formatThousands(val, decimals) {
    if (val === null || val === undefined || val === '') return '0';
    var cleaned = String(val).replace(/,/g, '').trim();
    var num = Number(cleaned);
    if (!isFinite(num)) return '0';
    var sign = num < 0 ? '-' : '';
    var abs = Math.abs(num);
    var fixed;
    if (typeof decimals === 'number' && decimals >= 0 && decimals <= 6) {
      fixed = abs.toFixed(decimals);
    } else {
      fixed = String(abs);
    }
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + (parts.length > 1 ? parts[0] + '.' + parts[1] : parts[0]);
  }

  function parseFormattedNumber(val, fallback) {
    var fb = (typeof fallback === 'number' && isFinite(fallback)) ? fallback : 0;
    if (val === null || val === undefined || val === '') return fb;
    var n = Number(String(val).replace(/,/g, '').trim());
    return isFinite(n) ? n : fb;
  }

  /**
   * Pure 20-Item Pagination Helper (Stress-1: 1,000 items -> 50 pages in <1ms)
   */
  function paginateItems(items, page, pageSize) {
    var list = Array.isArray(items) ? items : [];
    var size = Math.max(1, Number(pageSize) || 20);
    var totalItems = list.length;
    var totalPages = Math.max(1, Math.ceil(totalItems / size));
    var reqPage = Number(page);
    var safePage = (isFinite(reqPage) && reqPage >= 1) ? Math.min(totalPages, Math.floor(reqPage)) : 1;
    var startIndex = (safePage - 1) * size;
    var endIndex = Math.min(totalItems, startIndex + size);
    return {
      items: list.slice(startIndex, endIndex),
      page: safePage,
      pageSize: size,
      totalItems: totalItems,
      totalPages: totalPages,
      startIndex: startIndex,
      endIndex: endIndex
    };
  }

  /**
   * Pre-Indexed Lowercase Memory Array Builder for Zero-API-Key Instant Glossary Search
   */
  function buildGlossarySearchIndex(terms) {
    var list = Array.isArray(terms) ? terms : [];
    var out = new Array(list.length);
    for (var i = 0; i < list.length; i++) {
      var t = list[i] || {};
      var zh = String(t.term_zh || t.title || t.term || '');
      var en = String(t.term_en || '');
      var cat = String(t.category || 'IPMVP 核心');
      var def = String(t.analogy_definition || t.definition || t.desc || '');
      var formula = String(t.formula_and_unit || t.formula || '');
      var trap = String(t.exam_trap_and_stars || t.trap || '');
      var oneLiner = t.one_liner ? compressOneLiner(t.one_liner, 25) : compressOneLiner(def || zh, 25);
      out[i] = {
        id: String(t.id || ('T_' + (i + 1))),
        term_zh: zh,
        term_en: en,
        category: cat,
        oneLiner: oneLiner,
        definition: def,
        formula: formula,
        trap: trap,
        quizKeyword: String(t.quiz_keyword || zh),
        labId: String(t.lab_id || ''),
        searchText: (String(t.id || '') + ' ' + zh + ' ' + en + ' ' + cat + ' ' + def + ' ' + formula + ' ' + trap).toLowerCase(),
        raw: t
      };
    }
    return out;
  }

  /**
   * Pure Instant Search on Pre-Indexed Lowercase Memory Array (Stress-1: 1,000 items < 5ms)
   */
  function searchTermsInstant(index, query, category) {
    var list = Array.isArray(index) ? index : [];
    var q = String(query === null || query === undefined ? '' : query).trim().toLowerCase();
    var cat = String(category === null || category === undefined ? 'ALL' : category).trim();
    var hasCat = (cat !== '' && cat !== 'ALL' && cat !== '全部領域');
    var results = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      if (hasCat && String(item.category || '') !== cat) continue;
      if (q) {
        var hay = (typeof item.searchText === 'string')
          ? item.searchText
          : (String(item.id || '') + ' ' + String(item.term_zh || item.title || item.q || '') + ' ' + String(item.term_en || '') + ' ' + String(item.analogy_definition || item.definition || item.exp || '')).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      results.push(item);
    }
    return results;
  }

  /**
   * Triple-Layer Crash-Proof Loader (Stress-3):
   * 1. IndexedDB local cache (0ms) -> 2. Background GAS sync (3s AbortController, HTTP 500 safe) -> 3. Static repo JSON/CSV fallback
   * Guarantees zero unhandled rejections even on HTTP 500, timeout >3s, network error, or malformed JSON.
   */
  function loadWithTripleFallback(opts) {
    var cfg = opts || {};
    var timeoutMs = (typeof cfg.timeoutMs === 'number' && cfg.timeoutMs > 0) ? cfg.timeoutMs : FETCH_TIMEOUT_MS;
    var readCache = typeof cfg.readCache === 'function' ? cfg.readCache : function () { return null; };
    var fetchGas = typeof cfg.fetchGas === 'function' ? cfg.fetchGas : function () { return Promise.reject(new Error('NO_GAS_FETCHER')); };
    var readStatic = typeof cfg.readStatic === 'function' ? cfg.readStatic : function () { return null; };

    var errors = [];
    var cacheData = null;

    function isValidPayload(val) {
      if (val === null || val === undefined || val === '') return false;
      if (typeof val === 'string') {
        var parsed = safeJsonParse(val, null);
        return isValidPayload(parsed);
      }
      if (Array.isArray(val)) return val.length > 0;
      if (typeof val === 'object') return Object.keys(val).length > 0;
      return true;
    }

    function normalizePayload(val) {
      if (typeof val === 'string') return safeJsonParse(val, null);
      return val;
    }

    // Step 1: Layer 1 - Local Cache (0ms)
    return Promise.resolve()
      .then(function () { return readCache(); })
      .then(function (cVal) {
        var norm = normalizePayload(cVal);
        if (isValidPayload(norm)) cacheData = norm;
      })
      .catch(function (err) {
        errors.push('CACHE_ERR:' + String((err && err.message) || err));
      })
      .then(function () {
        // Step 2: Layer 2 - GAS Sync with AbortController timeout (default 3000ms)
        return new Promise(function (resolve) {
          var settled = false;
          var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
          var timer = setTimeout(function () {
            if (!settled) {
              settled = true;
              if (ctrl) { try { ctrl.abort(); } catch (e) {} }
              errors.push('GAS_TIMEOUT_' + timeoutMs + 'MS');
              resolve({ gasOk: false, gasData: null });
            }
          }, timeoutMs);

          function finish(resObj) {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(resObj);
            }
          }

          Promise.resolve()
            .then(function () { return fetchGas(ctrl ? ctrl.signal : undefined); })
            .then(function (res) {
              // Handle Fetch Response-like object (including HTTP 500)
              if (res && typeof res === 'object' && ('ok' in res || 'status' in res)) {
                var status = Number(res.status || 200);
                if (res.ok === false || status >= 400) {
                  errors.push('GAS_HTTP_' + status);
                  finish({ gasOk: false, gasData: null });
                  return;
                }
                if (typeof res.json === 'function') {
                  return Promise.resolve(res.json()).then(function (j) {
                    var normJ = normalizePayload(j);
                    if (isValidPayload(normJ)) finish({ gasOk: true, gasData: normJ });
                    else { errors.push('GAS_EMPTY_JSON'); finish({ gasOk: false, gasData: null }); }
                  }).catch(function (je) {
                    errors.push('GAS_JSON_ERR:' + String((je && je.message) || je));
                    finish({ gasOk: false, gasData: null });
                  });
                }
                if (typeof res.text === 'function') {
                  return Promise.resolve(res.text()).then(function (txt) {
                    var normT = normalizePayload(txt);
                    if (isValidPayload(normT)) finish({ gasOk: true, gasData: normT });
                    else { errors.push('GAS_EMPTY_TEXT'); finish({ gasOk: false, gasData: null }); }
                  }).catch(function (te) {
                    errors.push('GAS_TEXT_ERR:' + String((te && te.message) || te));
                    finish({ gasOk: false, gasData: null });
                  });
                }
              }
              var normRes = normalizePayload(res);
              if (isValidPayload(normRes)) {
                finish({ gasOk: true, gasData: normRes });
              } else {
                errors.push('GAS_EMPTY_PAYLOAD');
                finish({ gasOk: false, gasData: null });
              }
            })
            .catch(function (err) {
              errors.push('GAS_ERR:' + String((err && err.message) || err));
              finish({ gasOk: false, gasData: null });
            });
        });
      })
      .then(function (gasResult) {
        if (gasResult.gasOk && gasResult.gasData) {
          var finalGas = gasResult.gasData;
          // Union-accumulate + LWW merge when both cache & GAS carry progress shape
          if (cacheData && typeof cacheData === 'object' && typeof finalGas === 'object' &&
              (Array.isArray(cacheData.readUnits) || Array.isArray(finalGas.readUnits) || cacheData.srPool || finalGas.srPool)) {
            finalGas = mergeGasSyncProgress(cacheData, finalGas);
          }
          return {
            ok: true,
            source: 'gas',
            data: finalGas,
            cached: cacheData,
            degraded: false,
            errors: errors
          };
        }
        // Layer 1 cache hit while GAS failed/timed out
        if (cacheData) {
          return {
            ok: true,
            source: 'cache',
            data: cacheData,
            degraded: true,
            errors: errors
          };
        }
        // Step 3: Layer 3 - Static repo JSON/CSV fallback
        return Promise.resolve()
          .then(function () { return readStatic(); })
          .then(function (sVal) {
            var normS = normalizePayload(sVal);
            if (isValidPayload(normS)) {
              return {
                ok: true,
                source: 'static',
                data: normS,
                degraded: true,
                errors: errors
              };
            }
            errors.push('STATIC_EMPTY');
            return {
              ok: true,
              source: 'fallback',
              data: DEFAULT_EXAM_FALLBACK,
              degraded: true,
              errors: errors
            };
          })
          .catch(function (err) {
            errors.push('STATIC_ERR:' + String((err && err.message) || err));
            return {
              ok: true,
              source: 'fallback',
              data: DEFAULT_EXAM_FALLBACK,
              degraded: true,
              errors: errors
            };
          });
      });
  }

  /**
   * Boundary Audit 1: Safe parser for ../data/official_notices.json
   * Handles null, undefined, "", {}, [], invalid JSON, missing fields without crashing.
   */
  function parseOfficialNotices(raw, nowDate) {
    var now = nowDate instanceof Date ? nowDate : new Date();
    var data = safeJsonParse(raw, null);
    var schedule = [];
    var notices = [];
    var flaggedTags = DEFAULT_EXAM_FALLBACK.flagged_question_tags.slice();
    var updatedAt = DEFAULT_EXAM_FALLBACK.updated_at;
    var isFallback = false;

    if (data && typeof data === 'object' && !Array.isArray(data)) {
      if (Array.isArray(data.exam_schedule) && data.exam_schedule.length > 0) {
        schedule = data.exam_schedule.filter(function (x) { return x && typeof x.exam_date === 'string'; });
      }
      if (Array.isArray(data.notices)) {
        notices = data.notices.filter(function (n) { return n && typeof n === 'object'; });
      }
      if (Array.isArray(data.flagged_question_tags) && data.flagged_question_tags.length > 0) {
        flaggedTags = data.flagged_question_tags.map(String);
      }
      if (typeof data.updated_at === 'string' && data.updated_at.trim()) {
        updatedAt = data.updated_at.trim();
      }
    } else if (Array.isArray(data)) {
      notices = data.filter(function (n) { return n && typeof n === 'object'; });
    }

    if (schedule.length === 0) {
      schedule = DEFAULT_EXAM_FALLBACK.exam_schedule.slice();
      isFallback = true;
    }

    var nextExam = null;
    var minDiffDays = Infinity;
    var nowMid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    for (var i = 0; i < schedule.length; i++) {
      var item = schedule[i];
      var d = Date.parse(item.exam_date);
      if (!isFinite(d)) continue;
      var diffDays = Math.ceil((d - nowMid) / 86400000);
      if (diffDays >= 0 && diffDays < minDiffDays) {
        minDiffDays = diffDays;
        nextExam = {
          name: safeGet(item, 'name', 'IPMVP / iPAS 檢定考期'),
          exam_date: item.exam_date,
          days_left: diffDays,
          source: safeGet(item, 'source', '官方公告')
        };
      }
    }
    if (!nextExam) {
      var last = schedule[schedule.length - 1];
      nextExam = {
        name: safeGet(last, 'name', '116年 IPMVP 與 iPAS 檢定考期'),
        exam_date: safeGet(last, 'exam_date', '2027-05-15'),
        days_left: 135,
        source: safeGet(last, 'source', '預設參考考期')
      };
      isFallback = true;
    }

    return {
      updated_at: updatedAt,
      is_fallback: isFallback,
      next_exam: nextExam,
      notices: notices,
      flagged_question_tags: flaggedTags
    };
  }

  /**
   * Pure 5-Step Calculation Engine State Machine (supports number OR step array)
   */
  function createCalcStepStateMachine(stepsOrTotal, initialMode) {
    var stepsArr = Array.isArray(stepsOrTotal) ? stepsOrTotal.slice() : null;
    var total = stepsArr ? Math.max(1, stepsArr.length) : Math.max(1, Number(stepsOrTotal) || 5);
    var mode = (initialMode === 'wrong') ? 'wrong' : 'practice';
    var state = {
      totalSteps: total,
      steps: stepsArr || [],
      mode: mode,
      unlockedStep: mode === 'wrong' ? total : 1
    };
    state.next = function () {
      if (state.unlockedStep < state.totalSteps) state.unlockedStep += 1;
      return state;
    };
    state.expandAll = function () {
      state.unlockedStep = state.totalSteps;
      return state;
    };
    state.reset = function () {
      state.mode = 'practice';
      state.unlockedStep = 1;
      return state;
    };
    state.setMode = function (m) {
      if (m === 'wrong') {
        state.mode = 'wrong';
        state.unlockedStep = state.totalSteps;
      } else {
        state.mode = 'practice';
        state.unlockedStep = 1;
      }
      return state;
    };
    state.dots = function () {
      return formatStepDots(state.unlockedStep, state.totalSteps);
    };
    return state;
  }

  function createCalcStateMachine(steps, initialMode) {
    return createCalcStepStateMachine(steps, initialMode);
  }

  function calcStepNext(state) {
    var s = createCalcStepStateMachine(state && state.steps && state.steps.length ? state.steps : (state && state.totalSteps) || 5, state && state.mode);
    s.unlockedStep = Math.min(s.totalSteps, ((state && state.unlockedStep) || 1) + 1);
    return s;
  }

  function calcStepExpandAll(state) {
    var s = createCalcStepStateMachine(state && state.steps && state.steps.length ? state.steps : (state && state.totalSteps) || 5, state && state.mode);
    s.unlockedStep = s.totalSteps;
    return s;
  }

  function calcStepReset(state) {
    return createCalcStepStateMachine(state && state.steps && state.steps.length ? state.steps : (state && state.totalSteps) || 5, 'practice');
  }

  function calcStepSetMode(state, mode) {
    return createCalcStepStateMachine(state && state.steps && state.steps.length ? state.steps : (state && state.totalSteps) || 5, mode);
  }

  function formatStepDots(unlockedStep, totalSteps) {
    var total = Math.max(1, Number(totalSteps) || 5);
    var cur = Math.min(total, Math.max(0, Number(unlockedStep) || 0));
    var out = '';
    for (var i = 0; i < total; i++) {
      out += (i < cur) ? '●' : '○';
    }
    return out;
  }

  /**
   * Pure M&V Savings & Carbon Calculator Computation + Markdown Export
   */
  function computeMvCalc(input) {
    var st = input || {};
    var option = MV_OPTION_TRAPS[st.option] ? st.option : 'Option B';
    var baseKwh = parseFormattedNumber(st.baseKwh, 1250000);
    var raKwh = parseFormattedNumber(st.raKwh, 50000);
    var nraKwh = parseFormattedNumber(st.nraKwh, -20000);
    var repKwh = parseFormattedNumber(st.repKwh, 780000);
    var efLocked = (st.efLocked !== false);
    var ef = efLocked ? OFFICIAL_EF_DEFAULT : Math.max(0, parseFormattedNumber(st.ef, OFFICIAL_EF_DEFAULT));
    var adjBaseKwh = baseKwh + raKwh + nraKwh;
    var savedKwh = adjBaseKwh - repKwh;
    var savingPct = adjBaseKwh > 0 ? Number(((savedKwh / adjBaseKwh) * 100).toFixed(2)) : 0;
    var co2Ton = Number(((savedKwh * ef) / 1000).toFixed(3));
    return {
      option: option,
      baseKwh: baseKwh,
      raKwh: raKwh,
      nraKwh: nraKwh,
      repKwh: repKwh,
      ef: ef,
      efLocked: efLocked,
      adjBaseKwh: adjBaseKwh,
      savedKwh: savedKwh,
      savingPct: savingPct,
      co2Ton: co2Ton,
      trapTip: MV_OPTION_TRAPS[option]
    };
  }

  function copyCalcMarkdown(state) {
    var c = computeMvCalc(state);
    var efTag = c.efLocked ? ('🔒 官方鎖定 ' + c.ef.toFixed(3)) : ('🔓 自訂係數 ' + c.ef.toFixed(3));
    var raSign = c.raKwh >= 0 ? ('+' + formatThousands(c.raKwh)) : formatThousands(c.raKwh);
    var nraSign = c.nraKwh >= 0 ? ('+' + formatThousands(c.nraKwh)) : formatThousands(c.nraKwh);
    return [
      '## IPMVP 避免能耗與減碳計算過程（' + c.option + '）',
      '',
      '1. **已知參數**：',
      '   - 基準期能耗 `E_base` = `' + formatThousands(c.baseKwh) + ' kWh`',
      '   - 例行調整 `±RA`（外氣 OAT／產能）= `' + raSign + ' kWh`',
      '   - 非例行調整 `±NRA`（擴建／空置）= `' + nraSign + ' kWh`',
      '   - 報告期實測能耗 `E_rep` = `' + formatThousands(c.repKwh) + ' kWh`',
      '   - 電力排碳係數 `EF` = `' + efTag + ' kgCO₂e/kWh`',
      '2. **公式代入**：',
      '   - `E_adj = E_base ± RA ± NRA`',
      '   - `E_save = E_adj − E_rep`',
      '   - `CO₂e = E_save × EF ÷ 1,000`',
      '3. **逐步核算結果**：',
      '   - 調整後基準線 `E_adj` = `' + formatThousands(c.adjBaseKwh) + ' kWh`',
      '   - 核定避免能耗 `E_save` = `' + formatThousands(c.savedKwh) + ' kWh`（節電率 `' + c.savingPct + '%`）',
      '   - 年度實質減碳量 = `' + formatThousands(c.co2Ton, 3) + ' tCO₂e`',
      '4. **本題型考官陷阱提示**：',
      '   - ' + c.trapTip,
      ''
    ].join('\n');
  }

  /**
   * Local Rule-Based What-If Number Variant Generator (ZERO API Calls)
   * All cloneQuiz options strictly <= 25 CJK characters!
   */
  function generateWhatIfVariant(systemKey, seed) {
    var s = (typeof seed === 'number' && isFinite(seed)) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 10000);
    function pick(arr, offset) {
      return arr[(s + (offset || 0)) % arr.length];
    }

    if (systemKey === 'chiller') {
      var rt = pick([600, 800, 1000, 1200], 1);
      var oldKwRt = pick([0.85, 0.90, 0.95, 1.02], 2);
      var newKwRt = pick([0.58, 0.62, 0.65, 0.68], 3);
      var hrs = pick([3600, 4200, 5000, 6000], 4);
      var ef = OFFICIAL_EF_DEFAULT;
      var deltaKw = Number(((oldKwRt - newKwRt) * rt).toFixed(2));
      var savedKwh = Math.round(deltaKw * hrs);
      var savedCo2 = Number(((savedKwh * ef) / 1000).toFixed(3));
      var newCop = Number((3.517 / newKwRt).toFixed(2));
      return {
        title: '高雄石化／鋼鐵廠冰水主機群組改造（Option B 全系統＋OAT 調整）',
        oneLiner: '全系統邊界實測功率降幅，乘年時數算節電減碳',
        prompt: '高雄某石化廠大型冰水主機群組平均負載 ' + formatThousands(rt) + ' RT，經外氣溫度（OAT）例行調整後，全系統效率由 ' + oldKwRt + ' 降至 ' + newKwRt + ' kW/RT（年運轉 ' + formatThousands(hrs) + ' 小時，官方電力係數 0.494 kgCO₂e/度）。求年節電量、年減碳量與新 COP？',
        answerSummary: '年節電 ' + formatThousands(savedKwh) + ' 度｜年減碳 ' + formatThousands(savedCo2, 3) + ' tCO₂e｜新 COP＝' + newCop,
        steps: [
          { label: 'Step 1: 已知參數', text: '負載 L＝' + formatThousands(rt) + ' RT；E₁＝' + oldKwRt + ' kW/RT；E₂＝' + newKwRt + ' kW/RT；年時數 H＝' + formatThousands(hrs) + ' h；EF＝0.494 kgCO₂e/kWh。' },
          { label: 'Step 2: 公式代入', eq: 'ΔP = (E₁ − E₂) × RT；E_save = ΔP × H；COP = 3.517 / E₂；CO₂ = E_save × 0.494 / 1000', text: '先計算全系統平均功率降幅 ΔP，乘年運轉時數 H，再換算公噸 CO₂e 與 COP。' },
          { label: 'Step 3: 逐步拆解', eq: 'ΔP = ' + deltaKw + ' kW；E_save = ' + formatThousands(savedKwh) + ' kWh/yr；CO₂ = ' + formatThousands(savedCo2, 3) + ' tCO₂e', text: '新系統 COP＝3.517 ÷ ' + newKwRt + '＝' + newCop + '，全系統年節電 ' + formatThousands(savedKwh) + ' 度。' },
          { label: 'Step 4: 單位檢核', text: '(kW/RT) × RT＝kW；kW × h＝kWh；kWh × 0.494 ÷ 1,000＝tCO₂e；1 RT＝3.517 kW_th。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【基線調整條件誤用】嚴禁只量主機單機！Option B 必含主機＋雙泵＋水塔，且低溫差 ΔT 不得小於 2°C。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】' + formatThousands(rt) + ' RT 冰水群組效率由 ' + oldKwRt + ' 降至 ' + newKwRt + ' kW/RT（年 ' + formatThousands(hrs) + ' h），年節電量最接近？',
          opts: [
            formatThousands(savedKwh) + ' kWh（全系統邊界）',
            formatThousands(Math.round(savedKwh * 1.15)) + ' kWh（漏扣水泵增耗）',
            formatThousands(Math.round(savedKwh * 0.5)) + ' kWh（誤乘熱能上限）',
            formatThousands(Math.round(deltaKw * 8760)) + ' kWh（誤套滿載時數）'
          ],
          ans: 'A',
          oneLiner: 'kW/RT 降幅乘 RT 再乘實際運轉時數',
          radar: 'kW/RT 差值 × RT × 實際運轉時數；邊界必含雙泵與水塔',
          basis: '全系統邊界 ΔkW＝' + deltaKw + ' kW，乘 ' + formatThousands(hrs) + ' h 得 ' + formatThousands(savedKwh) + ' kWh。'
        }
      };
    }

    if (systemKey === 'air') {
      var kw = pick([150, 220, 300, 450], 1);
      var pDrop = pick([1.0, 1.5, 2.0], 2);
      var pctPerBar = 7;
      var hrsAir = pick([5000, 6000, 7200, 8000], 3);
      var cmm = pick([24, 36, 48, 72], 4);
      var oldSp = Number((kw / cmm).toFixed(2));
      var savPct = Number((pDrop * pctPerBar).toFixed(1));
      var newKw = Number((kw * (1 - savPct / 100)).toFixed(2));
      var newSp = Number((newKw / cmm).toFixed(2));
      var savedKwhAir = Math.round((kw - newKw) * hrsAir);
      return {
        title: '高雄鋼鐵／石化廠空壓機群組降壓比功率驗證（Option B＋OAT/用氣量）',
        oneLiner: '每降壓 1 kg/cm² 約省電 7%，邊界含乾燥機',
        prompt: '高雄某鋼鐵廠空壓機群組平均功率 ' + formatThousands(kw) + ' kW、產氣量 ' + cmm + ' CMM，年運轉 ' + formatThousands(hrsAir) + ' 小時。抓漏後吐氣降壓 ' + pDrop + ' kg/cm²（每降 1 kg/cm² 省 7%）。求比功率與年節電量？',
        answerSummary: '比功率由 ' + oldSp + ' 降至 ' + newSp + ' kW/CMM｜年節電 ' + formatThousands(savedKwhAir) + ' 度',
        steps: [
          { label: 'Step 1: 已知參數', text: '原功率 P₁＝' + formatThousands(kw) + ' kW；產氣量 Q＝' + cmm + ' CMM；降壓 ΔP＝' + pDrop + ' kg/cm²；年時數 H＝' + formatThousands(hrsAir) + ' h。' },
          { label: 'Step 2: 公式代入', eq: 'SP₁ = P₁ / Q；節電率 = ΔP × 7%；P₂ = P₁ × (1 − 節電率)；E_save = (P₁ − P₂) × H', text: '以比功率 kW/CMM 建立 EnPI，並以用氣量 Nm³ 與吸氣 OAT 執行例行調整。' },
          { label: 'Step 3: 逐步拆解', eq: 'SP₁ = ' + oldSp + ' kW/CMM；省電率 = ' + savPct + '%；P₂ = ' + newKw + ' kW；E_save = ' + formatThousands(savedKwhAir) + ' kWh/yr', text: '改善後比功率 SP₂＝' + newSp + ' kW/CMM，年節電 ' + formatThousands(savedKwhAir) + ' 度。' },
          { label: 'Step 4: 單位檢核', text: 'kW/CMM 換算 kWh/Nm³ 須除以 60；流量必經溫壓補償為標準狀態 Nm³/min。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【門檻邊界誤判】空壓機邊界不得漏測乾燥機與後冷卻器！卸載空轉仍耗滿載 20%～35% 電力。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】' + formatThousands(kw) + ' kW 空壓群組降壓 ' + pDrop + ' kg/cm²（年 ' + formatThousands(hrsAir) + ' h），年節電量最接近？',
          opts: [
            formatThousands(savedKwhAir) + ' kWh（每 bar 省 7%）',
            formatThousands(Math.round(savedKwhAir / 2)) + ' kWh（誤算為 3.5%）',
            formatThousands(Math.round(kw * hrsAir * 0.35)) + ' kWh（誤套空載比）',
            formatThousands(Math.round(savedKwhAir * 1.6)) + ' kWh（未依用氣調整）'
          ],
          ans: 'A',
          oneLiner: '降壓 1 kg/cm² 省 7%，乘功率與時數',
          radar: '降壓 1 kg/cm² ≈ 省電 7% × 原功率 × 運轉時數',
          basis: '降壓 ' + pDrop + ' kg/cm² 省 ' + savPct + '%，新功率 ' + newKw + ' kW，年省 ' + formatThousands(savedKwhAir) + ' kWh。'
        }
      };
    }

    if (systemKey === 'boiler') {
      var fuelYr = pick([180000, 240000, 300000, 420000], 1);
      var dropTemp = pick([40, 60, 80, 100], 2);
      var effGainPct = Number((dropTemp / 20).toFixed(1));
      var baseEff = pick([82, 84, 85], 3);
      var newEff = Number((baseEff + effGainPct).toFixed(1));
      var fuelSavePct = Number(((1 - baseEff / newEff) * 100).toFixed(2));
      var savedFuel = Math.round(fuelYr * (1 - baseEff / newEff));
      var savedCo2Ng = Number(((savedFuel * 1.879) / 1000).toFixed(3));
      return {
        title: '高雄石化蒸汽鍋爐省煤器與熱平衡驗證（Option B）',
        oneLiner: '燃料節約率是 1 減原效率除以新效率',
        prompt: '蒸汽鍋爐原效率 ' + baseEff + '%、年耗天然氣 ' + formatThousands(fuelYr) + ' m³。省煤器降排煙 ' + dropTemp + '°C（每降 20°C 提效 1%）。求新效率、年省氣量與減碳量？',
        answerSummary: '新效率 ' + newEff + '%｜年省 ' + formatThousands(savedFuel) + ' m³（' + fuelSavePct + '%）｜減碳 ' + formatThousands(savedCo2Ng, 3) + ' tCO₂e',
        steps: [
          { label: 'Step 1: 已知參數', text: '原效率 η₁＝' + baseEff + '%；排煙降溫 ΔT＝' + dropTemp + '°C；原用氣 F₁＝' + formatThousands(fuelYr) + ' m³；天然氣係數 1.879。' },
          { label: 'Step 2: 公式代入', eq: 'Δη = ΔT / 20；η₂ = η₁ + Δη；節約率 = 1 − (η₁ / η₂)；ΔF = F₁ × 節約率', text: '固定產汽熱負載時，燃料節約率必以新效率 η₂ 為分母，絕非直接相減！' },
          { label: 'Step 3: 逐步拆解', eq: 'η₂ = ' + newEff + '%；節約率 = ' + fuelSavePct + '%；ΔF = ' + formatThousands(savedFuel) + ' m³；CO₂ = ' + formatThousands(savedCo2Ng, 3) + ' tCO₂e', text: '年節省天然氣 ' + formatThousands(savedFuel) + ' m³，減碳 ' + formatThousands(savedCo2Ng, 3) + ' tCO₂e。' },
          { label: 'Step 4: 單位檢核', text: 'm³ × 1.879 ÷ 1,000＝tCO₂e；熱能折算法定節電率上限為目標之 50%。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【單位與係數換算陷阱】分母為 η₂；必裝蒸汽溫壓補償與凝結水溫度計，排煙不可低於酸露點。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】鍋爐效率由 ' + baseEff + '% 升至 ' + newEff + '%（年耗 ' + formatThousands(fuelYr) + ' m³），真實燃料節約率為？',
          opts: [
            fuelSavePct + '%（1 − η₁/η₂）',
            effGainPct + '%（誤直接相減）',
            (effGainPct * 2).toFixed(1) + '%（高估兩倍）',
            '鍋爐不得採 Option B'
          ],
          ans: 'A',
          oneLiner: '燃料節約率為 1 − (η₁ ÷ η₂)',
          radar: '鍋爐省燃料率 ＝ 1 − (η₁ ÷ η₂)，非單純相減',
          basis: '1 − ' + baseEff + '/' + newEff + '＝' + fuelSavePct + '%，年省 ' + formatThousands(savedFuel) + ' m³。'
        }
      };
    }

    if (systemKey === 'pump') {
      var p1 = pick([40, 50, 75, 100], 1);
      var f2 = pick([42, 45, 48, 50], 2);
      var vfdEff = pick([96, 97, 98], 3);
      var hrsPump = pick([3000, 4000, 5000], 4);
      var ratio = f2 / 60;
      var idealP2 = p1 * Math.pow(ratio, 3);
      var actualP2 = Number((idealP2 / (vfdEff / 100)).toFixed(2));
      var deltaP = Number((p1 - actualP2).toFixed(2));
      var savedKwhPump = Math.round(deltaP * hrsPump);
      var savPctPump = Number(((deltaP / p1) * 100).toFixed(1));
      return {
        title: '變頻泵浦／風機三次方相似定律驗證（Option B 輸入側實測）',
        oneLiner: '頻率比三次方除以變頻效率，電表夾輸入側',
        prompt: '閉迴路循環泵原 60 Hz 耗電 ' + p1 + ' kW，加裝變頻器（效率 ' + vfdEff + '%）全開節流閥降頻至 ' + f2 + ' Hz（年 ' + formatThousands(hrsPump) + ' h）。求輸入側功率與年節電量？',
        answerSummary: '新功率 ' + actualP2 + ' kW｜省電率 ' + savPctPump + '%｜年節電 ' + formatThousands(savedKwhPump) + ' 度',
        steps: [
          { label: 'Step 1: 已知參數', text: 'P₁＝' + p1 + ' kW；f₁＝60 Hz；f₂＝' + f2 + ' Hz；η_VFD＝' + vfdEff + '%；H＝' + formatThousands(hrsPump) + ' h。' },
          { label: 'Step 2: 公式代入', eq: 'P₂_in = P₁ × (f₂ / 60)³ ÷ η_VFD；E_save = (P₁ − P₂_in) × H', text: '功率與轉速三次方成正比，並除以變頻器效率計入轉換損耗。' },
          { label: 'Step 3: 逐步拆解', eq: '(f₂/60)³ = ' + Math.pow(ratio, 3).toFixed(4) + '；P₂_in = ' + actualP2 + ' kW；E_save = ' + formatThousands(savedKwhPump) + ' kWh/yr', text: '省電率 ' + savPctPump + '%，年節電 ' + formatThousands(savedKwhPump) + ' 度。' },
          { label: 'Step 4: 單位檢核', text: '頻率比無因次；True RMS 電表必裝於變頻器電源輸入端（Line Side）。' },
          { label: 'Step 5: 易錯陷阱提醒', text: '【否定詞與例外漏看】高靜壓頭系統不得純套三次方；嚴禁於 PWM 輸出端夾一般鉤表。' }
        ],
        cloneQuiz: {
          q: '【變形驗算】' + p1 + ' kW 閉迴路泵降頻至 ' + f2 + ' Hz（VFD 效率 ' + vfdEff + '%），輸入側功率最接近？',
          opts: [
            actualP2 + ' kW（三次方除效率）',
            (p1 * ratio).toFixed(2) + ' kW（誤用一次方）',
            (p1 * ratio * ratio).toFixed(2) + ' kW（誤用二次方）',
            (idealP2 * (vfdEff / 100)).toFixed(2) + ' kW（誤乘效率）'
          ],
          ans: 'A',
          oneLiner: '功率三次方除以變頻效率，量測在輸入側',
          radar: '功率三次方 (f₂/60)³ ÷ η_VFD，電表裝於輸入側',
          basis: 'P₂_in＝' + p1 + ' × (' + f2 + '/60)³ ÷ ' + (vfdEff / 100).toFixed(2) + '＝' + actualP2 + ' kW。'
        }
      };
    }

    // lighting & HVAC interactive
    var fixtures = pick([200, 300, 400, 500], 1);
    var oldW = pick([40, 44, 48], 2);
    var newW = pick([16, 18, 20], 3);
    var hrsL = pick([2500, 3000, 3500], 4);
    var copHvac = pick([3.5, 4.0, 4.5], 2);
    var directKw = Number(((fixtures * (oldW - newW)) / 1000).toFixed(2));
    var directKwh = Math.round(directKw * hrsL);
    var coolBonusKwh = Math.round(directKwh / copHvac);
    var totalKwhL = directKwh + coolBonusKwh;
    return {
      title: '照明 LED 汰換與空調冷房互動效應（Option A 抽樣）',
      oneLiner: '照明省電加冷房互動加分（直接節電除 COP）',
      prompt: '空調區 ' + fixtures + ' 盞燈具（含安定器 ' + oldW + ' W 改 ' + newW + ' W），約定年 ' + formatThousands(hrsL) + ' h，空調 COP＝' + copHvac + '。求計入冷房互動後總節電量？',
      answerSummary: '直接節電 ' + formatThousands(directKwh) + ' 度｜互動加分 ' + formatThousands(coolBonusKwh) + ' 度｜合計 ' + formatThousands(totalKwhL) + ' 度',
      steps: [
        { label: 'Step 1: 已知參數', text: 'N＝' + fixtures + ' 盞；ΔW＝' + (oldW - newW) + ' W；H＝' + formatThousands(hrsL) + ' h；空調 COP＝' + copHvac + '。' },
        { label: 'Step 2: 公式代入', eq: 'E_light = (N × ΔW / 1000) × H；E_HVAC = E_light / COP；E_total = E_light + E_HVAC', text: '照明發熱減少同步減輕空調冷房負載，正向互動＝照明節電 ÷ COP。' },
        { label: 'Step 3: 逐步拆解', eq: 'E_light = ' + formatThousands(directKwh) + ' kWh；E_HVAC = ' + formatThousands(coolBonusKwh) + ' kWh；E_total = ' + formatThousands(totalKwhL) + ' kWh', text: '合計總節電量 ' + formatThousands(totalKwhL) + ' kWh/yr。' },
        { label: 'Step 4: 單位檢核', text: 'W ÷ 1000＝kW；抽樣採 90/10（n₀＝68＋FPC 無條件進位）。' },
        { label: 'Step 5: 易錯陷阱提醒', text: '【法規張冠李戴】改裝前後必測照度 Lux；若加裝人感／晝光調光，須改採 Option B 實測時數！' }
      ],
      cloneQuiz: {
        q: '【變形驗算】' + fixtures + ' 盞燈各省 ' + (oldW - newW) + ' W（年 ' + formatThousands(hrsL) + ' h，COP＝' + copHvac + '），含冷房互動總節電為？',
        opts: [
          formatThousands(totalKwhL) + ' kWh（直接＋互動）',
          formatThousands(directKwh) + ' kWh（漏算互動）',
          formatThousands(Math.round(directKwh - coolBonusKwh)) + ' kWh（正負號相反）',
          formatThousands(Math.round(directKwh * copHvac)) + ' kWh（誤乘 COP）'
        ],
        ans: 'A',
        oneLiner: '總節電＝照明直接節電＋(直接節電 ÷ COP)',
        radar: '冷房互動效應 ＝ 照明節電量 ÷ 空調 COP（正向加分）',
        basis: '照明省 ' + formatThousands(directKwh) + ' kWh，冷房少搬熱再省 ' + formatThousands(coolBonusKwh) + ' kWh，共 ' + formatThousands(totalKwhL) + ' kWh。'
      }
    };
  }

  /**
   * Spaced Repetition Scheduler (1d -> 3d -> 7d -> 21d; 2 consecutive correct answers to clear red alert)
   */
  function scheduleSpacedRepetition(record, isCorrect, nowMs) {
    var now = (typeof nowMs === 'number' && isFinite(nowMs)) ? nowMs : Date.now();
    var rec = Object.assign({
      stage: 0,
      wrongCount: 0,
      consecutiveCorrect: 0,
      cleared: false,
      reasonTag: '',
      lastReviewedAt: now,
      nextReviewAt: now
    }, record || {});

    rec.lastReviewedAt = now;
    if (!isCorrect) {
      rec.wrongCount += 1;
      rec.consecutiveCorrect = 0;
      rec.cleared = false;
      rec.stage = 0;
      rec.nextReviewAt = now + SR_INTERVALS_DAYS[0] * 86400000;
    } else {
      rec.consecutiveCorrect += 1;
      rec.cleared = rec.consecutiveCorrect >= 2;
      rec.stage = Math.min(SR_INTERVALS_DAYS.length - 1, rec.stage + 1);
      rec.nextReviewAt = now + SR_INTERVALS_DAYS[rec.stage] * 86400000;
    }
    return rec;
  }

  function classifyDistractorTrap(text) {
    var t = String(text || '');
    if (/否定|不得|不含|禁止|例外|並非|不計入|不可/.test(t)) return TRAP_TAGS[3];
    if (/基線|例行|非例行|NRA|RA|OAT|擴建|空置|調整|靜態因子|互動/.test(t)) return TRAP_TAGS[4];
    if (/15%|5%|10%|50%|0\.75|800|門檻|紅線|抽樣|68|2\.0/.test(t)) return TRAP_TAGS[2];
    if (/單位|係數|0\.494|0\.466|0\.495|kW\/RT|COP|三次方|CMM|熱焓|換算|÷|×/.test(t)) return TRAP_TAGS[1];
    return TRAP_TAGS[0];
  }

  function formatObsidianMarkdown(payload) {
    var p = payload || {};
    var nowIso = new Date().toISOString().slice(0, 10);
    var theme = safeGet(p, 'theme', '04_IPMVP量測驗證與深度節能');
    var level = safeGet(p, 'level', 'L3_實戰診斷卡');
    var title = safeGet(p, 'title', 'IPMVP 錯題與考點診斷筆記');
    var unit = safeGet(p, 'unit', 'IPMVP');
    var trap = safeGet(p, 'trap', '【基線調整條件誤用】');
    var radar = safeGet(p, 'radar', '先鎖定邊界與獨立變數，再檢核門檻數值');
    var wrongSide = safeGet(p, 'wrongSide', '易混淆誤判或漏看否定詞');
    var rightSide = safeGet(p, 'rightSide', '依 IPMVP Core Concepts 與 ASHRAE 14 門檻執行');
    var statute = safeGet(p, 'statute', 'IPMVP Core Concepts / ASHRAE Guideline 14 / 能源管理法');
    return [
      '---',
      'title: "' + String(title).replace(/"/g, '\\"') + '"',
      'vault_theme: "' + theme + '"',
      'knowledge_level: "' + level + '"',
      'unit: "' + unit + '"',
      'trap_tag: "' + trap + '"',
      'statute_ref: "' + statute + '"',
      'updated_at: "' + nowIso + '"',
      'spaced_repetition: "1d -> 3d -> 7d -> 21d (2 consecutive correct to clear)"',
      'tags: [IPMVP, 深度節能, 錯題診斷, ' + unit + ']',
      '---',
      '',
      '# ' + title,
      '',
      '> [!tip] 3 秒破題關鍵雷達',
      '> ' + radar,
      '',
      '## 紅綠對比診斷',
      '- ❌ **考官陷阱（' + trap + '）**：' + wrongSide,
      '- ✅ **正確依據（' + statute + '）**：' + rightSide,
      '',
      '## 延伸檢核',
      p.extra || '- 檢查量測邊界是否含附屬設備互動效應、是否符合 114–117 深度節能及 ASHRAE 14 門檻。',
      ''
    ].join('\n');
  }

  /**
   * GAS Sync Merger: Union-Accumulate + Last-Write-Wins (LWW)
   */
  function mergeGasSyncProgress(localState, remoteState) {
    var l = localState || {};
    var r = remoteState || {};
    var readSet = {};
    (l.readUnits || []).concat(r.readUnits || []).forEach(function (u) { if (u) readSet[u] = true; });
    var srMerged = {};
    var allSrKeys = Object.keys(l.srPool || {}).concat(Object.keys(r.srPool || {}));
    allSrKeys.forEach(function (k) {
      var a = (l.srPool || {})[k];
      var b = (r.srPool || {})[k];
      if (!a) srMerged[k] = b;
      else if (!b) srMerged[k] = a;
      else srMerged[k] = ((a.lastReviewedAt || 0) >= (b.lastReviewedAt || 0)) ? a : b;
    });
    var statsMerged = {};
    var allStatKeys = Object.keys(l.wrongStats || {}).concat(Object.keys(r.wrongStats || {}));
    allStatKeys.forEach(function (k) {
      var a = (l.wrongStats || {})[k];
      var b = (r.wrongStats || {})[k];
      if (!a) statsMerged[k] = b;
      else if (!b) statsMerged[k] = a;
      else {
        statsMerged[k] = {
          unit: a.unit || b.unit,
          attempts: Math.max(a.attempts || 0, b.attempts || 0),
          wrongs: Math.max(a.wrongs || 0, b.wrongs || 0)
        };
      }
    });
    return {
      updatedAt: Math.max(l.updatedAt || 0, r.updatedAt || 0, Date.now()),
      readUnits: Object.keys(readSet),
      srPool: srMerged,
      wrongStats: statsMerged
    };
  }

  // ==================== 2. Static Structured Content Data (v1.0 Compressed & Kaohsiung Cases) ====================

  var CONDITION_MATRIX_DATA = [
    {
      id: 'opt-a',
      badge: 'Option A',
      color: '#1D4ED8',
      oneLiner: '實測關鍵參數、約定固定時數，調光改選 B',
      title: '隔離改造：關鍵參數量測（Retrofit Isolation: Key Parameter）',
      boundary: '鎖定「單一改裝設備或迴路」隔離邊界（如照明分電盤、定速馬達）；若具跨系統顯熱互動（如空調區 LED），須在計畫書明確計入互動係數。',
      params: '【實測】關鍵參數（如照明實功 kW，採 90/10 抽樣 n₀=68＋FPC，功率表 ±1%）；【推估／約定】非關鍵參數（如固定排程時數 Hr），嚴禁隨意估算關鍵參數。',
      redline: '例行調整：較少；非例行調整(NRA)：空間用途或照度標準異動。紅線：改裝前後必測照度(Lux)防偷工減料；加裝人感／晝光調光時，不得採 Option A！',
      statuteId: 'stat-ipmvp-opt',
      calcTarget: 'lighting',
      fullText: '依據 IPMVP Core Concepts 第 4 章：Option A 適用於負載與排程高度穩定之單一 ECM。約定值須具備工程依據（設計規範、歷史紀錄或短期量測），且誤差對總節能量不確定度影響須受控。'
    },
    {
      id: 'opt-b',
      badge: 'Option B',
      color: '#047857',
      oneLiner: '五大公用系統黃金標準：全參數連續實測',
      title: '隔離改造：全參數量測（Retrofit Isolation: All Parameter）',
      boundary: '鎖定「完整公用設備子系統」隔離邊界（冰水主機＋雙泵＋水塔；空壓機＋乾燥機；變頻泵浦輸入側），禁止拆散附屬設備製造假節能。',
      params: '【全參數實測】連續量測所有關鍵與次要變數（True RMS 電表 ±0.5%、流量計 ±1–2%、配對 RTD ±0.1°C、外氣 OAT／露點），零隨意約定值。',
      redline: '例行調整(±RA)：依冷房負載 RT、外氣溫度 OAT、用氣量 CMM 迴歸校正；非例行調整(±NRA)：擴建或管網改道。紅線：ΔT < 2°C 易致 RSS 飆升；VFD 電表必夾輸入側。',
      statuteId: 'stat-ashrae14',
      calcTarget: 'chiller',
      fullText: 'Option B 為工廠五大公用系統（冰水、空壓、鍋爐、泵浦、變頻風機）之黃金標準。當設備負載隨製程或外氣劇烈變動，或佔全廠用電 < 10% 時，必須採用 Option B。'
    },
    {
      id: 'opt-c',
      badge: 'Option C',
      color: '#7C3AED',
      oneLiner: '全廠總表抓互動，節電率未達 10% 禁用',
      title: '全設施量測（Whole Facility Utility Meter）',
      boundary: '鎖定「整棟建築或全廠區主電表／總燃氣表」邊界，自動捕捉多項 ECM 並存時的跨系統互動效應（空調＋照明＋圍殼同時改造）。',
      params: '【實測】至少 12 個月台電／燃氣總表帳單（或 15 分鐘 AMI 智慧電表）＋ 連續獨立變數（外氣 OAT／CDD／HDD、全廠產量公噸、進駐率）。',
      redline: '硬門檻：預期全廠節電率須 ≥ 10%（低於 10% 禁止硬套 Option C！）；月度迴歸須過 ASHRAE 14：CV(RMSE) ≤ 15%、NMBE ≤ ±5%、R² ≥ 0.75、|t| ≥ 2.0、FSU < 50%。',
      statuteId: 'stat-ashrae14',
      calcTarget: 'chiller',
      fullText: 'Option C 須持續追蹤全廠靜態因子清冊（樓地板面積、班次、新設產線、機房擴建）。任何靜態因子異動皆須立即觸發非例行調整（NRA），否則總表差額將嚴重失真。'
    },
    {
      id: 'opt-d',
      badge: 'Option D',
      color: '#B45309',
      oneLiner: '新建無基線用物理模擬，必以實測帳單校準',
      title: '校準模擬（Calibrated Simulation）',
      boundary: '適用於「新建建築／廠房無歷史基準線」或「深度全棟改建無法分項實測」情境，以 EnergyPlus／eQUEST 建立全設施物理熱能模擬模型。',
      params: '【實測校準】模型絕不可直接套用設計參數交差，必須以至少 12 個月實測帳單或逐時監測數據反覆校準（Calibration）至符合誤差紅線。',
      redline: '月度校準紅線：CV(RMSE) ≤ 15%、NMBE ≤ ±5%；逐時校準紅線：CV(RMSE) ≤ 30%、NMBE ≤ ±10%。未經實測校準之模擬報告屬於無效 M&V，不得認列補助！',
      statuteId: 'stat-iso50015',
      calcTarget: 'boiler',
      fullText: 'Option D 建置與校準成本最高，須由具物理建模經驗之 M&V 專業人員操作，並於計畫書完整揭露氣象檔（TMY3）、排程假設與校準殘差表。'
    },
    {
      id: 'adj-ra-nra',
      badge: '雙重調整 ±RA / ±NRA',
      color: '#DC2626',
      oneLiner: 'RA 調天氣產能，NRA 調靜態因子突變',
      title: '例行調整（±RA）vs. 非例行調整（±NRA）觸發紅線矩陣',
      boundary: '公式鎖定：避免能耗 ＝ 基準期能耗 ± 例行調整(RA) ± 非例行調整(NRA) − 報告期實測能耗。兩者職責嚴格分離，禁止混算！',
      params: '【例行調整 ±RA】天天變動之獨立變數（外氣 OAT、CDD/HDD、產量公噸），由迴歸模型自動運算；【非例行調整 ±NRA】原固定靜態因子突變（擴建、空置、班次、新產線）。',
      redline: '正負號紅線：報告期「新增負載（擴建／新機台）」→ 加回基準線（加回節電）；報告期「空置／停產」→ 自節電量扣減，不得把停產少用的電當作節能！',
      statuteId: 'stat-deep-energy',
      calcTarget: 'pump',
      fullText: '依據 IPMVP Core Concepts 與能源管理法深度節能查核原則：所有 NRA 計算皆須留存獨立工程佐證（設備銘牌、運轉紀錄、分測數據與簽核紀錄），納入報告備查 6 年。'
    }
  ];

  var STATUTORY_FOUR_PART_CARDS = [
    {
      id: 'stat-deep-energy',
      oneLiner: '800kW 大用戶年省 1%，萬瓩 1.5%，禁虛報節電',
      source: '能源管理法 ＆ 114–117 年深度節能推動計畫',
      target: '契約容量逾 800 kW 能源大用戶；合併契約容量逾 10,000 kW 適用年均節電率 1.5% 目標（一般大用戶 1%）；官方標準計算係數鎖定 0.494（114 年公告 0.466）。',
      duty: '每年 1 月底前完成年度節電計畫與執行成效申報；熱能節省折算節電量上限不得逾法定目標之 50%；原始量測與憑證保存 6 年。',
      penalty: '以「削峰填谷／拔燈管降照度／停產空置」虛報物理節電量者，除撤銷補助外，依能源管理法處新台幣 2 萬～10 萬元罰鍰並按次連續處罰！',
      calcTarget: 'chiller',
      fullText: '114–117 年深度節能規範強調「實質物理節電」，單純移轉尖離峰用電不得計入法定節電率。ESCO 申請補助與綠色融資時，施工前須簽署 IPMVP 14 項要素 M&V 計畫書。'
    },
    {
      id: 'stat-ashrae14',
      oneLiner: '月度 CV(RMSE)≤15%、NMBE≤±5%、R²≥0.75',
      source: 'ASHRAE Guideline 14 ＆ IPMVP 不確定度規範',
      target: 'Option C/D 迴歸與校準：月資料 CV(RMSE) ≤ 15%、NMBE ≤ ±5%、R² ≥ 0.75；逐時資料 CV(RMSE) ≤ 30%、NMBE ≤ ±10%；|t| ≥ 2.0；FSU < 50%。',
      duty: '基準期須涵蓋完整運轉週期（12 個月）；報告期自變數不得超出基準期極值 90%–110%；90/10 抽樣基準 n₀＝68 搭配 FPC 無條件進位。',
      penalty: '任一指標超標（例如 NMBE 接近 0% 但 CV(RMSE) > 15%），基準線模型即遭第三方查驗開立 CAR 退件，不得認列節能量！',
      calcTarget: 'pump',
      fullText: 'ASHRAE 14 提醒不可單憑 R² ≥ 0.75 或 NMBE ≈ 0% 就判定合格，須同步檢核 CV(RMSE) 與殘差序列自相關（Autocorrelation），必要時以有效樣本數修正不確定度。'
    },
    {
      id: 'stat-iso50015',
      oneLiner: '施工前定案計畫書、儀表溯源校準、禁挑數據',
      source: 'ISO 50015:2014 ＆ ISO 50001:2018 能源績效量測與驗證',
      target: '適用導入 EnMS 之製造業與建築設施；強制識別佔全廠能耗 ≥ 80% 之重大能源使用設備（SEU），對接 IPMVP 六大原則（準、完、保、一、相、透）。',
      duty: '施工前定案 M&V 計畫書（含 13/14 項強制要件與 ISO/IEC 17025 儀表校正追溯），建立 EnB 能源基線與正規化 EnPI。',
      penalty: '嚴禁事後挑選有利區間（Cherry-picking）或未校正儀表即出具報告；通過 ISO 50001 不得豁免《能源管理法》法定申報義務！',
      calcTarget: 'boiler',
      fullText: 'ISO 50015 提供憲法級 M&V 原則框架，IPMVP 提供 A/B/C/D 四大實作手冊，兩者結合可將節電量轉化為具銀行可融資性（Bankable）的 ESG 減碳資產。'
    }
  ];

  // Five Utilities with Kaohsiung Petrochemical & Steel Factory Cases, 3-line key strip + toggle, ALL opts <= 25 CJK chars
  var FIVE_UTILITIES_DATA = {
    chiller: {
      key: 'chiller',
      name: '① 高雄石化／鋼鐵冰水主機群組（Chiller Plant）',
      acronyms: ['[IPMVP]', '[Option B/C]', '[OAT]', '[RA]', '[NRA]', '[kW/RT]', '[RTD]'],
      oneLiner: '全系統含雙泵水塔，依外氣溫度 OAT 例行調整',
      conceptSummary: '高雄石化／鋼鐵廠大型冰水主機群組常佔公用電力 30%–50%。M&V 關鍵在鎖定「主機＋冰水泵＋冷卻水泵＋水塔」全系統邊界，並以冷房負載 RT 與外氣溫度（OAT／濕球）建立例行調整（RA）基準線。',
      contrastWrong: '❌ 僅在主機盤夾電流估算功率、忽略雙泵與水塔增耗；或放任低溫差 ΔT < 2°C 仍宣稱熱量計精準。',
      contrastRight: '✅ 採 Option B 全系統邊界 True RMS 實功＋配對 RTD（±0.1°C）＋超音波流量計（10D/5D）＋外氣 OAT 迴歸校正，並監控室內 IEQ。',
      statute: {
        oneLiner: '冰水邊界必含雙泵水塔，熱量合成誤差須 < 5%',
        source: 'IPMVP Core Concepts（Option B/C）＆ 能源管理法空調規範',
        target: '高雄石化／鋼鐵冰水主機群組屬廠內核心 SEU，磁浮變頻改造目標 ≤ 0.65 kW/RT；熱量合成不確定度 u_rel(Q) 建議 < 5%，配對 RTD ≤ ±0.1°C。',
        duty: '量測邊界含主機、冰水泵、冷卻水泵與水塔；外氣溫度（OAT）與冷房負載納為 RA 獨立變數；流量計上游 10D、下游 5D 滿管直管段。',
        penalty: '執行冰水出水重設卻漏扣冰水泵暴耗，或全廠占比 < 10% 硬套 Option C 總表，第三方查驗將直接退件！'
      },
      scenario: {
        stripLines: [
          '🏭 場域：高雄林園石化／鋼鐵廠 2×600 RT 冰水主機群組（原 0.92 ➔ 0.62 kW/RT），佔全廠用電 8.2%',
          '🌡️ 調整：外氣溫度（OAT）年均上升 1.8°C（例行調整 RA）；報告期新增 25 RT 化驗室負載（非例行 NRA）',
          '🎯 檢核：Option B/C 邊界鎖定 ➔ OAT 與擴建調整 ➔ 夜間低溫差 ΔT＝1.2°C RSS 誤差檢定'
        ],
        story: '【高雄石化／鋼鐵廠大型冰水主機群組（Chiller Plant）實戰情境】高雄臨海工業區某大型石化與鋼鐵複合廠區，24 小時運轉 2 台 600 RT 離心式冰水主機群組（原全系統效率 0.92 kW/RT），本次汰換為變頻磁浮機組並導入「冰水出水溫度重設（7°C ➔ 9°C）」。該冰水主機群組僅佔全廠主變電站總電表用電 8.2%，報告期恰逢高雄夏季酷熱使外氣溫度（OAT）高於基準期 1.8°C，且廠區新增一座 25 RT 恆溫化驗室。',
        questions: [
          {
            stage: '子題 1｜Option B/C 邊界鎖定',
            q: '本高雄石化廠冰水主機群組佔全廠總用電僅 8.2% 且含出水重設，最合規的 Option 與量測邊界為？',
            opts: [
              'Option B，涵蓋主機、雙泵與水塔全系統實測',
              'Option C，以全廠主變電站總表迴歸估算',
              'Option A，僅點測主機電流並約定滿載時數',
              'Option B，僅量測冰水主機單機耗電'
            ],
            ans: 'A',
            oneLiner: '占比低於 10% 禁選 C，出水重設必測全系統',
            radar: '佔全廠 8.2% < 10% 禁選 C；出水重設必採 Option B 全系統邊界',
            wrongBasis: '全廠占比低於 10% 若用 Option C 會被煉鋼／石化製程雜訊淹沒；僅量主機則漏算冰水泵三次方增耗。',
            rightBasis: 'IPMVP Option B 隔離改造全參數量測，鎖定主機＋冰水泵＋冷卻水泵＋水塔完整邊界並監測 IEQ。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜外氣溫度（OAT）RA 與擴建 NRA 判斷',
            q: '報告期高雄夏季外氣溫度（OAT）升 1.8°C 與新增 25 RT 化驗室，在 IPMVP 中應如何分別調整？',
            opts: [
              'OAT 採例行調整 RA；新增化驗室採 +NRA 加回',
              'OAT 與新增化驗室皆採例行調整 RA 合併算',
              '新增化驗室採 -NRA，自節電量直接扣減',
              '皆免調整，直接用去年減今年電表度數'
            ],
            ans: 'A',
            oneLiner: '天氣 OAT 走 RA 迴歸，擴建負載走 +NRA',
            radar: '外氣 OAT＝獨立變數（RA）；新增化驗室＝靜態因子突變（+NRA 加回）',
            wrongBasis: '混淆 RA 與 NRA 職責，或把新增負載的正負號搞反（停產空置才扣減，新增擴建要加回基準線）。',
            rightBasis: 'OAT 透過迴歸模型執行例行調整（RA）；新增 25 RT 固定負載則以 +NRA 加回調整後基準線還原真實節電。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜低溫差 RSS 不確定度與查驗門檻',
            q: '夜間低載冰水溫差 ΔT 降至 1.2°C，配對 RTD 誤差 ±0.10°C、流量計 ±1.5%，熱量合成誤差判定為？',
            opts: [
              '±8.47% 超標（>5%），須檢修旁通並揭露誤差',
              '±1.60% 合格，因流量計精度已達 ±1.5%',
              '溫差與流量誤差可抵銷，合成誤差為 0%',
              '月度 NMBE ≤ ±5% 即可忽略儀表誤差'
            ],
            ans: 'A',
            oneLiner: '低溫差放大分母誤差，RSS 達 8.47% 觸紅線',
            radar: 'RSS 誤差傳播：√(1.5² + (0.10/1.2×100)²) ＝ 8.47% 遠超 5%',
            wrongBasis: '誤把絕對溫差誤差 0.10°C 當作 0.10% 相對誤差，忽略低 ΔT 分母效應。',
            rightBasis: '溫差相對誤差 0.10/1.2 ＝ 8.33%，與流量 1.5% 方和根合成 ±8.47%，觸發低溫差警訊！',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    },
    air: {
      key: 'air',
      name: '② 高雄石化／鋼鐵空壓機群組（Air Compressor Bank）',
      acronyms: ['[IPMVP]', '[Option B/C]', '[OAT]', '[kW/CMM]', '[RA]', '[NMBE]', '[VFD]'],
      oneLiner: '邊界含乾燥機，以用氣量與外氣 OAT 建 RA',
      conceptSummary: '高雄石化／鋼鐵廠大型空壓機群組（Air Compressor Bank）常年 24 小時供氣，核心 EnPI 為比功率（kW/CMM 或 kWh/Nm³）。須鎖定空壓機＋乾燥機邊界，以產線用氣量（Nm³）與吸氣外氣溫度（OAT）執行例行調整（RA）。',
      contrastWrong: '❌ 只看銘牌馬力估算節電、漏測吸附式乾燥機再生耗電，或未做停機壓力降洩漏測試。',
      contrastRight: '✅ 採 Option B 連續實測空壓機群組＋乾燥機實功 kW（取樣 ≤ 1 分鐘）、標準流量 Nm³/min、吸氣 OAT 與壓力露點。',
      statute: {
        oneLiner: '高頻取樣抓卸載空轉，邊界必整合乾燥機',
        source: 'IPMVP Option B/C ＆ 114–117 深度節能空壓診斷準則',
        target: '取樣 ≤ 1 分鐘捕捉定頻卸載空轉（仍耗滿載 20%–35%）；流量計 ±1.5%–2% 換算標準 Nm³/min；壓力露點 ±2°C；進氣 OAT 納為 RA 變數。',
        duty: '量測邊界整合空壓機群組、後冷卻器與冷凍／吸附式乾燥機；以用氣量與 OAT 建立比功率迴歸基準線。',
        penalty: '降乾燥機能耗卻未監控壓力露點損壞管線，或未依用氣量正規化即宣稱節電，將遭查驗退件！'
      },
      scenario: {
        stripLines: [
          '🏭 場域：高雄小港鋼鐵／石化廠 3×150 kW 空壓機群組，改永磁變頻＋抓漏降壓（8.0 ➔ 6.5 kg/cm²）',
          '🌡️ 調整：產線急單用氣量增 22%＋夏季吸氣外氣溫度（OAT）高 3°C（例行調整 RA）；乾燥機改露點控制',
          '🎯 檢核：Option B/C 邊界鎖定 ➔ 用氣量/OAT 例行調整 ➔ 月度 CV(RMSE)＝18.4% 紅線判定'
        ],
        story: '【高雄石化／鋼鐵廠大型空壓機群組（Air Compressor Bank）實戰情境】高雄小港某鋼鐵與石化製程廠區，原設 3 台 150 kW 定頻螺旋空壓機長期於 8.0 kg/cm² 運轉且管網洩漏率高達 18%。改造導入永磁變頻主機群控、修復 24 處洩漏點並降壓至 6.5 kg/cm²，同時乾燥機切換為露點再生控制。報告期因急單使全廠用氣量上升 22%，且高雄夏季吸氣外氣溫度（OAT）上升 3°C，導致電表總度數反較基準期高 5%。',
        questions: [
          {
            stage: '子題 1｜Option B/C 邊界與必測參數鎖定',
            q: '本高雄鋼鐵廠空壓機群組含變頻群控、抓漏降壓與乾燥機露點控制，最佳 Option 與邊界為？',
            opts: [
              'Option B，全測空壓群組＋乾燥機＋流量露點',
              'Option A，點測滿載電流並約定運轉時數',
              'Option C，以全廠總電表扣除煉鋼爐估算',
              'Option B，僅量主馬達電流免測用氣流量'
            ],
            ans: 'A',
            oneLiner: '動態加卸載必用 Option B，含乾燥機與流量',
            radar: '動態加卸載＋用氣量與 OAT 波動＝Option B 全測 kW＋Nm³＋露點',
            wrongBasis: '空壓負載劇烈變動不得採 Option A；全廠有高耗能製程雜訊不宜硬套 Option C；漏測乾燥機違反邊界完整原則。',
            rightBasis: 'Option B 全參數連續量測完整涵蓋空壓機群組與乾燥機，以 Nm³ 與 OAT 建立比能耗（kWh/Nm³）基準線。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜用氣量與外氣 OAT 例行調整（RA）',
            q: '報告期用氣量增 22% 且吸氣 OAT 升 3°C，致實測總電量反增 5%，依 IPMVP 應如何判定？',
            opts: [
              '代入用氣量與 OAT 做 +RA，核定真實正節電',
              '今年度數高於去年，直接判定改造失敗',
              '列為非例行調整 NRA，人工扣除 22% 電費',
              '剔除急單高峰月份，只挑淡季算節電率'
            ],
            ans: 'A',
            oneLiner: '用氣量與 OAT 屬 RA，增產仍可證實節電',
            radar: '用氣量與吸氣 OAT＝例行調整 RA；嚴禁事後挑數據',
            wrongBasis: '直接相減未調整前後電表違背反事實原則；事後剔除高峰月份屬 Cherry-picking 嚴重違規。',
            rightBasis: '將高用氣量與高 OAT 代入基準線模型執行 +RA，調整後基準線顯著高於實測電量，公正呈現真實節電。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜ASHRAE 14 月度迴歸紅線判定',
            q: '審查空壓群組月度迴歸模型得 R²＝0.88、NMBE＝+1.2%、CV(RMSE)＝18.4%，判定為何？',
            opts: [
              '不合格！CV(RMSE) 逾 15% 紅線須重建模',
              '合格，因 R² 與 NMBE 兩項已過關',
              '合格，空壓系統可放寬套用 30% 門檻',
              '合格，將 18.4% 四捨五入計為 15%'
            ],
            ans: 'A',
            oneLiner: '月度 CV(RMSE)≤15% 為硬紅線，逾限即退件',
            radar: '月度 CV(RMSE) ≤ 15% 為硬紅線，不得因 R²/NMBE 過關放水',
            wrongBasis: '門檻邊界誤判！ASHRAE 14 月度模型必須同時通過 CV(RMSE) ≤ 15% 與 NMBE ≤ ±5%。',
            rightBasis: '月資料 CV(RMSE) 18.4% > 15% 離散度過高，須檢查洩漏異常或補強 OAT／班次變數後重行檢定。',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    },
    boiler: {
      key: 'boiler',
      name: '③ 鍋爐與蒸氣系統（Boiler & Steam）',
      acronyms: ['[IPMVP]', '[ECM]', '[ISO 50015]', '[RA]', '[NRA]', '[LHV]', '[CO₂e]'],
      oneLiner: '省燃料率看 1−η₁/η₂，熱能折算上限 50%',
      conceptSummary: '鍋爐節能橫跨燃料低位熱值（LHV）、燃燒含氧 O₂（天然氣 2%–3%）、省煤器降排煙溫度（每降 20°C 提效 1%，須高於酸露點）及凝結水回收熱焓邊界。',
      contrastWrong: '❌ 僅測蒸汽流量未加溫壓補償、誤把效率升 4% 當省燃料 4%，或熱能折算逾能管法 50% 上限。',
      contrastRight: '✅ 採 Option B 能量平衡（燃料表＋溫壓補償蒸汽表＋凝結水溫度＋煙氣 O₂），熱值具 ISO/IEC 17025 佐證。',
      statute: {
        oneLiner: '熱能折算法定節電上限 50%，憑證留存 6 年',
        source: '能源管理法熱能認列規範 ＆ ISO/IEC 17025 熱值查驗',
        target: '熱能節約折算申報法定節電率上限為目標之 50%；蒸汽渦流流量計含溫壓補償（±1.5%）；燃料熱值具 ISO/IEC 17025 報告。',
        duty: '熱平衡邊界必納入補給水與凝結水回收溫度；重油轉天然氣依環境部公告係數核算減碳量。',
        penalty: '無溫壓補償或漏計凝結水熱焓將遭開立 CAR；熱能折算逾 50% 部分不予採計！'
      },
      scenario: {
        stripLines: [
          '🏭 場域：高雄食品／石化鍋爐重油轉天然氣＋省煤器，排煙降 80°C、熱效率 82% ➔ 86%',
          '💧 邊界：凝結水回收進水溫度 30°C ➔ 85°C；契約容量 1,200 kW 能源大用戶',
          '🎯 檢核：熱平衡儀表配置 ➔ 燃料節約率公式 ➔ 熱能折算 50% 法定上限'
        ],
        story: '【高雄工業區鍋爐燃燒優化與燃料轉換情境】某契約容量 1,200 kW 工廠將重油鍋爐（熱效率 82%）改造為天然氣低氮燃燒機，加裝省煤器與凝結水回收系統，實測排煙降 80°C、熱效率升至 86%，凝結水溫度由 30°C 升至 85°C，擬申報計入年度法定節電目標並對接 ESG 範疇一減碳。',
        questions: [
          {
            stage: '子題 1｜熱平衡邊界與關鍵儀表配置',
            q: '本鍋爐改造與凝結水回收案，能量平衡量測邊界與儀表配置何者正確？',
            opts: [
              'Option B，燃料＋溫壓補償蒸汽＋進水溫＋煙氣',
              'Option A，直接套型錄效率差 4% 推估',
              'Option B，僅量蒸汽壓力免裝溫壓補償',
              'Option C，以全廠台電總電表推算省氣量'
            ],
            ans: 'A',
            oneLiner: '蒸汽流量必溫壓補償，並量凝結水進水熱焓',
            radar: '鍋爐 Option B 必備：溫壓補償蒸汽表＋凝結水溫度＋燃料表＋煙氣分析',
            wrongBasis: '蒸汽密度隨溫壓劇變，無溫壓補償嚴重失真；燃氣節省也不會反映在台電總電表。',
            rightBasis: '完整熱平衡涵蓋輸入燃料熱值、進水熱焓與輸出蒸汽熱焓，使直接法與間接法相互勾稽。',
            statuteId: 'stat-iso50015'
          },
          {
            stage: '子題 2｜燃料節約率公式計算',
            q: '鍋爐熱效率由 82% 提升至 86%（相同產汽熱負載），其正確燃料節約率為？',
            opts: [
              '1 − (82% ÷ 86%) ＝ 4.65%',
              '86% − 82% ＝ 4.00%',
              '(86% − 82%) ÷ 82% ＝ 4.88%',
              '80°C ÷ 10 ＝ 8.00%'
            ],
            ans: 'A',
            oneLiner: '分母必為改善後新效率 η₂，得 4.65%',
            radar: '燃料節約率公式＝ 1 − (η₁ / η₂) ＝ 4.65%',
            wrongBasis: '單位與係數換算陷阱！固定產汽量下 F₂/F₁ ＝ η₁/η₂，絕非兩效率直接相減。',
            rightBasis: '由能量守恆 Q＝F₁η₁＝F₂η₂ 推得 (F₁−F₂)/F₁ ＝ 1 − 82/86 ＝ 4.65%。',
            statuteId: 'stat-iso50015'
          },
          {
            stage: '子題 3｜能管法熱能折算 50% 上限判定',
            q: '契約容量 1,200 kW 大用戶擬將鍋爐熱能節省抵充「100% 年度法定節電目標」，是否合規？',
            opts: [
              '不合規！熱能折算法定節電率上限為 50%',
              '合規，熱值換算達 1% 即可全額抵充',
              '不合規，熱能節約完全不得折算申報',
              '通過 ISO 50001 即可豁免 50% 上限'
            ],
            ans: 'A',
            oneLiner: '熱能折算最多 50%，ISO 50001 不得豁免',
            radar: '能管法紅線：熱能折算上限 50%；ISO 50001 不可豁免法規',
            wrongBasis: '門檻邊界誤判與法規張冠李戴！誤以為可 100% 抵充或以驗證標準豁免法遵。',
            rightBasis: '能源署規範熱能折算上限為目標之 50%，其餘須為實質節電，且熱值與憑證須存 6 年。',
            statuteId: 'stat-deep-energy'
          }
        ]
      }
    },
    lighting: {
      key: 'lighting',
      name: '④ 照明與空調互動系統（Lighting & HVAC）',
      acronyms: ['[IPMVP]', '[Option A]', '[Option B]', '[IEQ]', '[FPC]', '[90/10]', '[COP]'],
      oneLiner: '固定排程選 A、調光選 B，含空調互動與照度',
      conceptSummary: '照明汰換為 Option A 經典應用：90/10 抽測實功（含安定器）並約定固定時數；空調區納入冷房正向互動（ΔE_light ÷ COP），且必測工作面照度 Lux。',
      contrastWrong: '❌ 只看燈管標示瓦數、忽略照度下降，或在加裝人感／晝光調光後仍硬用 Option A 約定時數。',
      contrastRight: '✅ 90/10（n₀=68＋FPC 進位）抽測實功、測照度驗證 IEQ、計入冷房互動；含調光控制則升級 Option B。',
      statute: {
        oneLiner: '抽樣 90/10 採無條件進位，嚴防降照度假節能',
        source: 'IPMVP Option A 抽樣準則 ＆ CNS 室內照度 IEQ 規範',
        target: '90/10 基準樣本數 n₀＝68；小母體套 FPC：n＝ceil(68N / (68＋N))；照度計精度 ±4%。',
        duty: '改裝前後同位置量測工作面照度（Lux）；含人感／晝光調光須加裝點燈記錄器實測時數。',
        penalty: '以拔燈管、降亮度低於 CNS 照度標準換取省電，屬犧牲服務品質假節能，不予認列！'
      },
      scenario: {
        stripLines: [
          '🏢 場域：空調辦公棟 N＝200 盞 T8（44W ➔ 18W LED），空調冷房平均 COP＝4.0',
          '🎛️ 分區：A 區固定上班排程（年 3,000 h）；B 區加裝人感偵測＋晝光自動調光器',
          '🎯 檢核：A/B 區 Option 選型 ➔ 含冷房互動總節電 ➔ N＝200 盞 90/10 FPC 抽樣數'
        ],
        story: '【辦公大樓照明汰換與晝光調光情境】空調辦公大樓共 N＝200 盞傳統 T8 燈具（含安定器實測 44 W），全面改為 LED 燈具（實測 18 W）。A 區維持固定上班排程（約定年 3,000 小時），B 區額外加裝人感偵測與晝光自動調光器；全棟空調平均 COP＝4.0。',
        questions: [
          {
            stage: '子題 1｜A/B 區 Option 選型組合',
            q: '針對固定排程 A 區與加裝人感／晝光調光 B 區，最適當的 IPMVP 選項組合為？',
            opts: [
              'A 區採 Option A；B 區調光須採 Option B',
              'A、B 兩區皆採 Option A 並估算調光 30%',
              'A、B 兩區皆須採 Option D 電腦模擬',
              '僅 B 區須測照度，A 區免測照度'
            ],
            ans: 'A',
            oneLiner: '人感調光讓時數變關鍵參數，必改 Option B',
            radar: '固定排程選 Option A；人感／晝光調光使時數變關鍵參數 ➔ 必選 Option B',
            wrongBasis: '法規與選項張冠李戴！人感調光下運轉時數波動大，絕不可任意約定。',
            rightBasis: '關鍵參數必實測：固定排程照明功率為關鍵（Option A），調光照明則功率與時數皆須實測（Option B）。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜照明直接＋冷房正向互動計算',
            q: '200 盞燈各省 26 W（年 3,000 h，空調 COP＝4.0），計入冷房正向互動後總年節電量為？',
            opts: [
              '19,500 kWh（直接 15,600 ＋互動 3,900）',
              '15,600 kWh（互動效應必為零）',
              '11,700 kWh（照明省電反增冷氣耗電）',
              '62,400 kWh（誤乘 COP 4.0）'
            ],
            ans: 'A',
            oneLiner: '直接節電 15,600 加互動 3,900 共 19,500 度',
            radar: '直接 200×0.026×3000=15,600；冷房加分 15,600÷4.0=3,900；總 19,500',
            wrongBasis: '單位與係數換算陷阱！誤乘 COP 或漏算照明減熱對冷房的正向省電貢獻。',
            rightBasis: '每減少 1 kWh 室內照明發熱，COP=4.0 空調少耗 0.25 kWh，總節電 19,500 kWh。',
            statuteId: 'stat-deep-energy'
          },
          {
            stage: '子題 3｜90/10 抽樣 FPC 無條件進位',
            q: '對 N＝200 盞同型燈具採 90/10 抽樣（n₀＝68），套用 FPC 後最少須抽測幾盞？',
            opts: [
              '51 盞（50.75 無條件進位）',
              '50 盞（四捨五入或無條件捨去）',
              '68 盞（不可使用 FPC 修正）',
              '20 盞（固定抽 10% 即可）'
            ],
            ans: 'A',
            oneLiner: 'FPC 算得 50.75，保守無條件進位為 51 盞',
            radar: 'FPC ＝ 68×200/(68+200) ＝ 50.75 ➔ 保守無條件進位＝51 盞',
            wrongBasis: '門檻邊界誤判！樣本數必須無條件進位（ceil）才能確保達 90/10 精度。',
            rightBasis: 'n ＝ ceil(68×200 / (68+200)) ＝ ceil(50.746) ＝ 51 盞。',
            statuteId: 'stat-ashrae14'
          }
        ]
      }
    },
    pump: {
      key: 'pump',
      name: '⑤ 泵浦與風機系統（Pump & Fan VFD）',
      acronyms: ['[IPMVP]', '[VFD]', '[BEP]', '[True RMS]', '[RA]', '[NRA]', '[Option B]'],
      oneLiner: 'VFD 輸入側 True RMS 實測，靜壓頭禁純套三次方',
      conceptSummary: '離心泵與風機在純摩擦閉迴路遵守三次方相似定律；實務必全開原節流閥、評估固定靜壓頭占比，並於變頻器電源輸入側以 True RMS 實測。',
      contrastWrong: '❌ 拿三次方公式硬套高靜壓頭揚水系統，或將一般鉤表夾在變頻器輸出側（PWM 波形）量測。',
      contrastRight: '✅ 採 Option B 於 VFD 電源輸入側（Line Side）True RMS 實測實功（自然納入 VFD 2%–4% 損耗），並現場查驗閥門全開。',
      statute: {
        oneLiner: '電表夾輸入側避 PWM 失真，現場查驗防切旁通',
        source: 'IPMVP Option B（流體變頻）＆ 電力計量準則',
        target: 'VFD 輸入側三相 True RMS 功率表（±0.5%）；超音波流量計 10D/5D 直管段；含靜壓頭系統嚴禁純套三次方推估。',
        duty: '現場運轉驗證（OV）確認原節流閥全開、未被切回工頻旁通（Bypass），並核對儀表校準效期。',
        penalty: '僅憑三次方公式估算高靜壓頭系統，或於 PWM 輸出端量測致高估節電，查驗不予認列！'
      },
      scenario: {
        stripLines: [
          '🏭 場域：高雄石化冷卻水泵 50 kW（60 ➔ 48 Hz，VFD 效率 97%），原閥門關小 65% 改全開',
          '📐 水力：開式冷卻水塔系統具 35% 固定靜壓頭（Static Head）',
          '🎯 檢核：True RMS 電表安裝點 ➔ 靜壓頭對省電率影響 ➔ 現場運轉驗證（OV）'
        ],
        story: '【高雄石化冷卻水泵變頻改造情境】高雄某石化廠製程冷卻水泵（50 kW、60 Hz）原採出口閥門關小至 65% 節流控制。改裝變頻器（效率 97%）並全開閥門，降頻至 48 Hz 運轉；該迴路屬開式冷卻水塔系統，含佔總揚程 35% 之固定靜壓頭（Static Head）。',
        questions: [
          {
            stage: '子題 1｜量測邊界與電表位置',
            q: '本變頻泵浦 M&V 電力表應裝設於何處，且應選用哪一 IPMVP 選項？',
            opts: [
              'Option B，True RMS 裝於 VFD 電源輸入側',
              'Option B，一般鉤表夾於 VFD 馬達輸出側',
              'Option A，讀面板頻率套三次方換算',
              'Option C，以廠區總變電站電表扣減'
            ],
            ans: 'A',
            oneLiner: 'True RMS 必裝 VFD 輸入側，含損耗避 PWM 失真',
            radar: 'VFD 輸入側 True RMS 實測（含損耗＋避開 PWM 失真）＋Option B',
            wrongBasis: '變頻器輸出側為高頻 PWM 調變波，一般鉤表嚴重失真且漏算 VFD 轉換損耗。',
            rightBasis: '裝於輸入側之 True RMS 電表精準量得總輸入實功並符合保守原則。',
            statuteId: 'stat-ipmvp-opt'
          },
          {
            stage: '子題 2｜固定靜壓頭對省電率影響',
            q: '本迴路含 35% 固定靜壓頭，降頻至 48 Hz 時實際省電率與純摩擦三次方（47.2%）相比如何？',
            opts: [
              '明顯低於 47.2%，必以輸入側實測為準',
              '明顯高於 47.2%，因靜壓頭助推水流',
              '兩者完全相同，靜壓頭不影響三次方',
              '降頻至 48 Hz 時泵浦必定完全無水流'
            ],
            ans: 'A',
            oneLiner: '高靜壓頭壓縮三次方省電空間，必以實測為準',
            radar: '高靜壓頭使實際節電低於三次方理論值，禁止公式取代實測',
            wrongBasis: '觀念陌生！靜壓頭會墊高揚程需求並壓縮省電空間，純套三次方會嚴重高估。',
            rightBasis: 'IPMVP 保守原則要求含靜壓頭系統必以電表實測對照流量基準線核定節電。',
            statuteId: 'stat-ashrae14'
          },
          {
            stage: '子題 3｜現場運轉驗證（OV）查核',
            q: '即使報表數據完美，IPMVP 仍要求於現場執行哪項關鍵運轉驗證（OV）？',
            opts: [
              '查驗閥門全開、未切工頻旁通及校準效期',
              '線上檢查 R² ≥ 0.75 即可免現場查驗',
              '只需核對馬達銘牌出廠年份即可',
              '業主已簽約即可免除現場運轉驗證'
            ],
            ans: 'A',
            oneLiner: 'OV 必親赴現場，防切工頻旁通與重關節流閥',
            radar: '運轉驗證（OV）必親赴現場：防變頻切旁通、防節流閥未全開',
            wrongBasis: '否定詞與例外漏看！IPMVP 規定無論報表多完整都必須執行現場運轉驗證。',
            rightBasis: '防範現場人員誤切回工頻旁通或重關閥門導致節電歸零，屬品質保證核心。',
            statuteId: 'stat-iso50015'
          }
        ]
      }
    }
  };

  var STATUTE_MAP = {};
  STATUTORY_FOUR_PART_CARDS.forEach(function (c) { STATUTE_MAP[c.id] = c; });
  STATUTE_MAP['stat-ipmvp-opt'] = {
    id: 'stat-ipmvp-opt',
    oneLiner: 'A 關鍵點測、B 全測、C 全廠 ≥10%、D 校準模擬',
    source: 'IPMVP Core Concepts（Options A / B / C / D 選型準則）',
    target: 'A（定載定時點測關鍵）｜B（變頻動態隔離全測）｜C（多措施全廠總表且節電率 ≥ 10%）｜D（新建無基線模擬且必以 12 個月實測校準）。',
    duty: '施工前鎖定選項、邊界、靜態因子清冊與儀表精度，互動效應納入邊界或明確定量估算。',
    penalty: '全廠節電 < 10% 硬套 Option C、動態調光硬套 Option A、或 Option D 未校準者，查驗直接不予採計！'
  };

  var FALLBACK_GLOSSARY_CORE = [
    { id: 'G01', term_zh: 'IPMVP Option A（關鍵參數量測）', term_en: 'Retrofit Isolation: Key Parameter Measurement', category: 'IPMVP 基礎與四大選項', analogy_definition: '量測影響最大的關鍵參數（如燈具實功），其餘固定參數依工程依據約定。', formula_and_unit: 'E_save = ΔkW_measured × Hr_stipulated', exam_trap_and_stars: '★★★★★ 加裝人感／晝光調光不得續用 Option A！' },
    { id: 'G02', term_zh: 'IPMVP Option B（全參數量測）', term_en: 'Retrofit Isolation: All Parameter Measurement', category: 'IPMVP 基礎與四大選項', analogy_definition: '對冰水、空壓、鍋爐、泵浦等完整子系統連續實測所有關鍵與次要變數。', formula_and_unit: 'E_save = (E_base ± RA ± NRA) − E_rep', exam_trap_and_stars: '★★★★★ 邊界必含雙泵水塔或乾燥機，禁拆散附屬設備！' },
    { id: 'G03', term_zh: 'IPMVP Option C（全設施量測）', term_en: 'Whole Facility Utility Meter', category: 'IPMVP 基礎與四大選項', analogy_definition: '以全廠台電總表或燃氣總表做多元迴歸，自動捕捉跨系統互動效應。', formula_and_unit: '預期節電率 ≥ 10%；月 CV(RMSE) ≤ 15%', exam_trap_and_stars: '★★★★★ 全廠節電低於 10% 禁止硬套 Option C！' },
    { id: 'G04', term_zh: '例行調整（±RA）與外氣溫度（OAT）', term_en: 'Routine Adjustment & Outside Air Temperature', category: '統計模型與調整機制', analogy_definition: '以迴歸模型自動校正天天波動的獨立變數（如高雄外氣 OAT、CDD、產量）。', formula_and_unit: 'E_adj = E_base ± RA(OAT, Prod) ± NRA', exam_trap_and_stars: '★★★★★ 報告期自變數不得超出基準期極值 90%–110%！' },
    { id: 'G05', term_zh: '非例行調整（±NRA）', term_en: 'Non-Routine Adjustment (Static Factor)', category: '統計模型與調整機制', analogy_definition: '針對原本假設固定卻突變的靜態因子（擴建、空置、新產線）獨立修補。', formula_and_unit: '新增負載 +NRA；停產空置 −NRA', exam_trap_and_stars: '★★★★★ 嚴禁把停產或空置少用的電當成節能功勞！' },
    { id: 'G06', term_zh: 'CV(RMSE) 與 NMBE', term_en: 'ASHRAE Guideline 14 Uncertainty Metrics', category: '統計模型與調整機制', analogy_definition: '衡量迴歸模型離散度與系統偏誤的雙重門檻，月資料須同時過關。', formula_and_unit: '月度 CV(RMSE) ≤ 15%、NMBE ≤ ±5%、R² ≥ 0.75', exam_trap_and_stars: '★★★★★ 不可只看 NMBE ≈ 0% 就放水，必檢核 CV(RMSE)！' }
  ];

  // ==================== 3. UMD Export (Node vm + Browser Safe) ====================

  var api = {
    ENGINE_VERSION: ENGINE_VERSION,
    OFFICIAL_EF_DEFAULT: OFFICIAL_EF_DEFAULT,
    TRAP_TAGS: TRAP_TAGS,
    SR_INTERVALS_DAYS: SR_INTERVALS_DAYS,
    CONDITION_MATRIX_DATA: CONDITION_MATRIX_DATA,
    STATUTORY_FOUR_PART_CARDS: STATUTORY_FOUR_PART_CARDS,
    FIVE_UTILITIES_DATA: FIVE_UTILITIES_DATA,
    esc: esc,
    escapeHtml: esc,
    safeGet: safeGet,
    safeJsonParse: safeJsonParse,
    compressOneLiner: compressOneLiner,
    formatThousands: formatThousands,
    parseFormattedNumber: parseFormattedNumber,
    paginateItems: paginateItems,
    buildGlossarySearchIndex: buildGlossarySearchIndex,
    searchTermsInstant: searchTermsInstant,
    loadWithTripleFallback: loadWithTripleFallback,
    parseOfficialNotices: parseOfficialNotices,
    createCalcStateMachine: createCalcStateMachine,
    createCalcStepStateMachine: createCalcStepStateMachine,
    calcStepNext: calcStepNext,
    calcStepExpandAll: calcStepExpandAll,
    calcStepReset: calcStepReset,
    calcStepSetMode: calcStepSetMode,
    formatStepDots: formatStepDots,
    computeMvCalc: computeMvCalc,
    copyCalcMarkdown: copyCalcMarkdown,
    generateWhatIfVariant: generateWhatIfVariant,
    scheduleSpacedRepetition: scheduleSpacedRepetition,
    classifyDistractorTrap: classifyDistractorTrap,
    formatObsidianMarkdown: formatObsidianMarkdown,
    mergeGasSyncProgress: mergeGasSyncProgress
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  window.IPMVPUX = api;
  window.IPMVP_UX = api;

  // ==================== 4. Global Error Boundary & Safe Render ====================

  function showErrorBoundaryBanner(contextLabel, err) {
    var slot = document.getElementById('ux-global-error-slot');
    if (!slot) return;
    var msg = safeGet(err, 'message', String(err || '模組載入發生暫時性異常'));
    slot.innerHTML =
      '<div class="ux-error-boundary-banner" role="alert">' +
        '🛡️ <strong>防白屏保護已啟動（' + esc(contextLabel || '系統保護') + '）</strong>：已安全降級顯示本機資料，不影響作答。（' + esc(String(msg).slice(0, 90)) + '）' +
        ' <button type="button" class="ux-mini-btn" style="margin-left:8px;" data-ux-act="dismiss-error-banner">關閉提示</button>' +
      '</div>';
  }

  function safeRender(fn, container, label) {
    try {
      return fn();
    } catch (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[IPMVP-UX safeRender]', label || 'render', err);
      }
      if (container && container.nodeType === 1) {
        container.innerHTML =
          '<div class="ux-error-boundary-banner">' +
            '🛡️ <strong>' + esc(label || '區塊') + '安全降級</strong>：尚無資料或暫時無法渲染，請點擊重新載入或切換分頁。' +
          '</div>';
      } else {
        showErrorBoundaryBanner(label || '頁面渲染', err);
      }
      return null;
    }
  }

  function installGlobalErrorBoundary() {
    if (window._ipmvpErrorBoundaryInstalled) return;
    window._ipmvpErrorBoundaryInstalled = true;
    window.addEventListener('error', function (ev) {
      showErrorBoundaryBanner('執行期保護', (ev && (ev.error || ev.message)) || '未知錯誤');
    });
    window.addEventListener('unhandledrejection', function (ev) {
      showErrorBoundaryBanner('非同步同步降級', (ev && ev.reason) || '離線降級中');
      if (ev && typeof ev.preventDefault === 'function') {
        ev.preventDefault();
      }
    });
  }

  api.safeRender = safeRender;

  // ==================== 5. IndexedDB Offline Cache + 3s AbortController Fetch ====================

  function openIdb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      var req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IDB open failed')); };
    });
  }

  function idbGet(key) {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function idbSet(key, val) {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function idbClearAll() {
    return openIdb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  // ==================== 6. XSS-Safe TextNode + DocumentFragment Semantic Highlighter ====================

  var HL_NEG_RE = /(不包含|不得|不允許|不逾|不予採計|嚴禁|禁止|不可|並非|不計入|切忌)/g;
  var HL_ACR_RE = /\b(IPMVP|ECM|CV\(RMSE\)|NMBE|ASHRAE\s*14|ISO\s*50001|ISO\s*50015|ISO\/IEC\s*17025|COP|kW\/RT|kWh\/Nm³|kW\/CMM|EnPI|EnB|SEU|FSU|VFD|RTD|BAS|IEQ|SRSS|FPC|CUSUM|T-REC|ESCO|NRA|RA|OAT|BEP|M&V|LHV|CAR)\b/g;
  var HL_NUM_RE = /(±?\d+(?:,\d{3})*(?:\.\d+)?(?:\s*%|\s*kW\/RT|\s*kW|\s*RT|\s*°C|\s*Hz|\s*kg\/cm²|\s*m³|\s*小時|\s*年|\s*盞)|\b(?:0\.494|0\.466|0\.495|0\.509|0\.601|0\.75|90\/10|n₀\s*[=＝]\s*68|800\s*kW|10,000\s*kW|114–117)\b)/g;

  function buildCombinedHighlightRegex() {
    return new RegExp(
      '(?<neg>' + HL_NEG_RE.source + ')' +
      '|(?<acr>' + HL_ACR_RE.source + ')' +
      '|(?<num>' + HL_NUM_RE.source + ')',
      'g'
    );
  }

  function applySemanticHighlight(rootEl) {
    if (!rootEl || typeof document === 'undefined' || !document.createTreeWalker) return;
    var skipTags = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, SVG: 1, BUTTON: 1 };
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = node.parentElement;
        while (p && p !== rootEl) {
          if (skipTags[p.tagName] || p.classList.contains('hl-neg') || p.classList.contains('hl-num') || p.classList.contains('hl-acronym') || p.classList.contains('ux-no-hl') || p.classList.contains('ipmvp-tabular-num')) {
            return NodeFilter.FILTER_REJECT;
          }
          p = p.parentElement;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    var nodes = [];
    var cur;
    while ((cur = walker.nextNode())) nodes.push(cur);

    var re = buildCombinedHighlightRegex();
    nodes.forEach(function (textNode) {
      var text = textNode.nodeValue;
      re.lastIndex = 0;
      if (!re.test(text)) return;
      re.lastIndex = 0;

      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        }
        var span = document.createElement('span');
        if (m.groups && m.groups.neg) {
          span.className = 'hl-neg';
        } else if (m.groups && m.groups.acr) {
          span.className = 'hl-acronym';
        } else {
          span.className = 'hl-num';
        }
        span.textContent = m[0];
        frag.appendChild(span);
        lastIdx = m.index + m[0].length;
        if (m.index === re.lastIndex) re.lastIndex++;
      }
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });
  }

  // ==================== 7. Pure TTS (No Extra Prefix) + Wrong-Answer Audio ====================

  function isAudioModeEnabled() {
    try { return localStorage.getItem('ipmvp_ux_audio_mode') !== '0'; } catch (e) { return true; }
  }

  function setAudioModeEnabled(on) {
    try { localStorage.setItem('ipmvp_ux_audio_mode', on ? '1' : '0'); } catch (e) {}
    var chk = document.getElementById('ux-audio-toggle');
    if (chk) chk.checked = !!on;
  }

  function speakPure(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      var clean = String(text).replace(/[#*_`]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      var u = new SpeechSynthesisUtterance(clean);
      u.lang = 'zh-TW';
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch (e) { /* ignore speech synthesis errors */ }
  }

  function speakWrongAnswerCue(correctLabel, radarText, greenBasis) {
    if (!isAudioModeEnabled()) return;
    var parts = [correctLabel, radarText, greenBasis].filter(Boolean);
    speakPure(parts.join('。'));
  }

  // ==================== 8. Persistent State, API Key Idle Auto-Lock & Triple-Layer Sync ====================

  var STATE = {
    readingMode: 'compact',
    fontLarge: false,
    offlineMode: false,
    noticesInfo: parseOfficialNotices(null),
    readUnits: ['L1_Core'],
    srPool: {},
    unitErrorStreak: {},
    activeUtility: 'chiller',
    calcMachines: {},
    calcVariants: {},
    scenarioAnswers: {},
    scenarioExpanded: {},
    glossarySearchIndex: [],
    glossaryCategory: 'ALL',
    glossaryQuery: '',
    glossaryMaskMode: false,
    glossaryRendered: false,
    mvCalc: {
      option: 'Option B',
      baseKwh: 1250000,
      raKwh: 50000,
      nraKwh: -20000,
      repKwh: 780000,
      ef: OFFICIAL_EF_DEFAULT,
      efLocked: true
    },
    drawer: { open: false, title: '', items: [], idx: 0, answers: {}, isSprint: false },
    gearSearch: { query: '', page: 1, pageSize: 20 },
    apiKeyLocked: false,
    apiKeyLastActive: Date.now(),
    apiKeyTimerId: null
  };

  function loadLocalUxState() {
    try {
      var rm = localStorage.getItem('ipmvp_ux_reading_mode');
      if (rm === 'full' || rm === 'compact') STATE.readingMode = rm;
      STATE.fontLarge = localStorage.getItem('ipmvp_ux_font_large') === '1';
      var ru = safeJsonParse(localStorage.getItem('ipmvp_ux_read_units'), ['L1_Core']);
      if (Array.isArray(ru) && ru.length) STATE.readUnits = ru;
      var sr = safeJsonParse(localStorage.getItem('ipmvp_ux_sr_pool'), {});
      if (sr && typeof sr === 'object') STATE.srPool = sr;
    } catch (e) {}
  }

  function saveLocalUxState() {
    try {
      localStorage.setItem('ipmvp_ux_reading_mode', STATE.readingMode);
      localStorage.setItem('ipmvp_ux_font_large', STATE.fontLarge ? '1' : '0');
      localStorage.setItem('ipmvp_ux_read_units', JSON.stringify(STATE.readUnits));
      localStorage.setItem('ipmvp_ux_sr_pool', JSON.stringify(STATE.srPool));
    } catch (e) {}
    idbSet('ux_progress', {
      version: ENGINE_VERSION,
      updatedAt: Date.now(),
      readUnits: STATE.readUnits,
      srPool: STATE.srPool
    });
  }

  function markUnitRead(subId) {
    if (!subId || SUB_TOPIC_ORDER.indexOf(subId) === -1) return;
    if (STATE.readUnits.indexOf(subId) === -1) {
      STATE.readUnits.push(subId);
      saveLocalUxState();
    }
    updateMicroDashboard();
  }

  function getWrongStatsLocal() {
    try { return safeJsonParse(localStorage.getItem('ipmvp_wrong_stats_v2'), {}); } catch (e) { return {}; }
  }

  function recordGlobalStat(qid, unit, isCorrect, meta) {
    var st = getWrongStatsLocal();
    if (!st[qid]) st[qid] = { unit: unit || 'L1_Core', attempts: 0, wrongs: 0 };
    st[qid].attempts += 1;
    if (!isCorrect) st[qid].wrongs += 1;
    try { localStorage.setItem('ipmvp_wrong_stats_v2', JSON.stringify(st)); } catch (e) {}

    if (!isCorrect || STATE.srPool[qid]) {
      STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], isCorrect, Date.now());
      if (meta && meta.q) STATE.srPool[qid].q = meta.q;
      if (meta && meta.unit) STATE.srPool[qid].unit = meta.unit;
      saveLocalUxState();
    }

    var uKey = unit || 'L1_Core';
    if (!isCorrect) {
      STATE.unitErrorStreak[uKey] = (STATE.unitErrorStreak[uKey] || 0) + 1;
      if (STATE.unitErrorStreak[uKey] >= 3) {
        STATE.unitErrorStreak[uKey] = 0;
        showThreeStrikeBrake(uKey);
      }
    } else {
      STATE.unitErrorStreak[uKey] = 0;
    }

    updateMicroDashboard();
  }

  function showThreeStrikeBrake(unitKey) {
    var el = document.getElementById('ux-brake-toast');
    if (!el) return;
    var left = 30;
    el.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">' +
        '<div><strong>🧘 溫和 30 秒煞車提示（' + esc(unitKey) + ' 連續錯 3 題）</strong><div style="font-size:0.84rem; margin-top:2px;">先深呼吸 30 秒，複習「量測邊界 → 獨立變數 → 門檻紅線」三口訣再繼續刷題！</div></div>' +
        '<div style="display:flex; align-items:center; gap:8px;">' +
          '<span id="ux-brake-sec" style="background:#991B1B; color:#FFF; padding:4px 10px; border-radius:999px; font-weight:900;">30s</span>' +
          '<button type="button" class="ux-mini-btn" data-ux-act="close-brake">我已靜心，繼續</button>' +
        '</div>' +
      '</div>';
    el.classList.add('open');
    if (el._timer) clearInterval(el._timer);
    el._timer = setInterval(function () {
      left -= 1;
      var secEl = document.getElementById('ux-brake-sec');
      if (secEl) secEl.textContent = left + 's';
      if (left <= 0) {
        clearInterval(el._timer);
        el.classList.remove('open');
      }
    }, 1000);
  }

  // Gemini API Key 15-min idle auto-lock + One-Click Burn
  function touchApiKeyActivity() {
    STATE.apiKeyLastActive = Date.now();
    if (STATE.apiKeyLocked) {
      updateApiKeyStatusUi();
    }
  }

  function checkApiKeyIdleLock() {
    var hasKey = false;
    try { hasKey = !!localStorage.getItem(API_KEY_STORAGE); } catch (e) {}
    if (!hasKey) {
      STATE.apiKeyLocked = false;
      updateApiKeyStatusUi();
      return;
    }
    if (Date.now() - STATE.apiKeyLastActive >= API_KEY_IDLE_MS) {
      STATE.apiKeyLocked = true;
      var inp = document.getElementById('ux-gemini-key-input');
      if (inp) inp.value = '';
      updateApiKeyStatusUi();
    }
  }

  function updateApiKeyStatusUi() {
    var badge = document.getElementById('ux-key-status-badge');
    if (!badge) return;
    var saved = '';
    try { saved = localStorage.getItem(API_KEY_STORAGE) || ''; } catch (e) {}
    if (!saved) {
      badge.textContent = '未設定金鑰（離線規則引擎運作中）';
      badge.style.background = '#E2E8F0';
      badge.style.color = '#334155';
    } else if (STATE.apiKeyLocked) {
      badge.textContent = '🔒 閒置 15 分鐘已自動上鎖（需重新解鎖或銷毀）';
      badge.style.background = '#FEF3C7';
      badge.style.color = '#92400E';
    } else {
      badge.textContent = '✅ 已本機儲存（15 分鐘無操作自動鎖定）';
      badge.style.background = '#DCFCE7';
      badge.style.color = '#14532D';
    }
  }

  function burnGeminiApiKey() {
    try { localStorage.removeItem('gemini_api_key'); } catch (e) {}
    STATE.apiKeyLocked = false;
    var inp = document.getElementById('ux-gemini-key-input');
    if (inp) inp.value = '';
    updateApiKeyStatusUi();
    showToast('🔥 已徹底銷毀 localStorage 中的 Gemini API Key！');
  }

  function syncWithGas() {
    var gasUrl = '';
    try { gasUrl = (localStorage.getItem('ipmvp_gas_sync_url') || '').trim(); } catch (e) {}
    var statusEl = document.getElementById('ux-gas-status');
    if (!gasUrl || !/^https:\/\/script\.google(?:usercontent)?\.com\//.test(gasUrl)) {
      if (statusEl) statusEl.textContent = '⚠️ 請先輸入合法的 https://script.google.com/... 網址（僅允許白名單網域）。';
      return;
    }
    var payload = {
      updatedAt: Date.now(),
      readUnits: STATE.readUnits,
      srPool: STATE.srPool,
      wrongStats: getWrongStatsLocal()
    };
    if (statusEl) statusEl.textContent = '同步中（3 秒逾時或 HTTP 500 自動降級純離線）...';

    loadWithTripleFallback({
      timeoutMs: FETCH_TIMEOUT_MS,
      readCache: function () { return idbGet('ux_progress').then(function (c) { return mergeGasSyncProgress(payload, c || {}); }); },
      fetchGas: function (signal) {
        return fetch(gasUrl, { signal: signal, cache: 'no-store' });
      },
      readStatic: function () { return payload; }
    }).then(function (res) {
      var merged = mergeGasSyncProgress(payload, res && res.data ? res.data : {});
      STATE.readUnits = merged.readUnits;
      STATE.srPool = merged.srPool;
      try { localStorage.setItem('ipmvp_wrong_stats_v2', JSON.stringify(merged.wrongStats)); } catch (e) {}
      saveLocalUxState();
      if (res && res.source === 'gas') {
        STATE.offlineMode = false;
        if (statusEl) statusEl.textContent = '✅ 已完成聯集累積＋Last-Write-Wins 雙向合併！';
      } else {
        STATE.offlineMode = true;
        if (statusEl) statusEl.textContent = '📡 GAS 逾時或離線（已安全降級）：進度安全留存於 IndexedDB。';
      }
      updateMicroDashboard();
    });
  }

  function initOfflineAndNotices() {
    idbGet('cache_version').then(function (ver) {
      if (ver && ver !== ENGINE_VERSION) {
        return idbClearAll().then(function () { return idbSet('cache_version', ENGINE_VERSION); });
      }
      if (!ver) return idbSet('cache_version', ENGINE_VERSION);
    });

    // Triple-Layer Loading: 1. IndexedDB (0ms) -> 2. Network/GAS (3s AbortController) -> 3. Static repo JSON fallback
    loadWithTripleFallback({
      timeoutMs: FETCH_TIMEOUT_MS,
      readCache: function () { return idbGet('official_notices_raw'); },
      fetchGas: function (signal) {
        if (location.protocol === 'file:') return Promise.reject(new Error('FILE_PROTOCOL'));
        return fetch('../data/official_notices.json?v=' + encodeURIComponent(ENGINE_VERSION), { signal: signal, cache: 'no-store' });
      },
      readStatic: function () { return DEFAULT_EXAM_FALLBACK; }
    }).then(function (res) {
      STATE.offlineMode = !!(res && res.degraded);
      var rawData = res && res.data ? res.data : null;
      if (res && res.source === 'gas' && rawData) {
        idbSet('official_notices_raw', rawData);
      }
      STATE.noticesInfo = parseOfficialNotices(rawData);
      updateMicroDashboard();
    });
  }

  // ==================== 9. Idle Prefetch (requestIdleCallback + setTimeout fallback) ====================

  function scheduleIdlePrefetch() {
    var ric = (typeof window.requestIdleCallback === 'function')
      ? window.requestIdleCallback
      : function (cb) { return setTimeout(cb, 650); };
    ric(function () {
      try {
        // Pre-warm glossary search index & next utility What-If + calc machine
        ensureGlossaryIndex();
        var keys = Object.keys(FIVE_UTILITIES_DATA);
        var nextIdx = (keys.indexOf(STATE.activeUtility) + 1) % keys.length;
        ensureUtilityState(keys[nextIdx]);
        // Pre-warm M&V calculator state
        computeMvCalc(STATE.mvCalc);
      } catch (e) { /* non-blocking idle prefetch */ }
    });
  }

  // ==================== 10. Toast & Clipboard Helpers ====================

  function showToast(msg) {
    var t = document.getElementById('ux-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('open');
    clearTimeout(t._tid);
    t._tid = setTimeout(function () { t.classList.remove('open'); }, 2600);
  }

  function copyToClipboard(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || '已複製到剪貼簿！');
      }).catch(function () { fallbackCopy(text, okMsg); });
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '已複製到剪貼簿！'); } catch (e) { showToast('複製失敗，請手動選取'); }
    document.body.removeChild(ta);
  }

  // ==================== 11. Top Micro-Dashboard & Reading Mode ====================

  function getActiveSpacedRepetitionDueCount() {
    var now = Date.now();
    var due = 0;
    Object.keys(STATE.srPool).forEach(function (k) {
      var r = STATE.srPool[k];
      if (r && !r.cleared && (r.nextReviewAt || 0) <= now + 86400000) due++;
    });
    return due;
  }

  function updateMicroDashboard() {
    var readEl = document.getElementById('ux-dash-read');
    var mastEl = document.getElementById('ux-dash-mastery');
    var examEl = document.getElementById('ux-dash-exam');
    var srBtn = document.getElementById('ux-dash-sr-btn');
    var offEl = document.getElementById('ux-dash-offline');

    var readCount = Math.min(SUB_TOPIC_ORDER.length, STATE.readUnits.length);
    if (readEl) readEl.textContent = '📖 已讀單元 ' + readCount + '/' + SUB_TOPIC_ORDER.length;

    var st = getWrongStatsLocal();
    var totAtt = 0, totWrg = 0;
    Object.keys(st).forEach(function (k) {
      totAtt += (st[k].attempts || 0);
      totWrg += (st[k].wrongs || 0);
    });
    var masteryPct = totAtt > 0 ? Math.max(0, Math.round(((totAtt - totWrg) / totAtt) * 100)) : 0;
    if (mastEl) mastEl.textContent = '🎯 測驗精熟度 ' + masteryPct + '%';

    var info = STATE.noticesInfo || parseOfficialNotices(null);
    if (examEl && info.next_exam) {
      examEl.textContent = '⏳ 考期倒數 ' + safeGet(info, 'next_exam.days_left', 0) + ' 天（' + safeGet(info, 'next_exam.exam_date', '尚無資料') + '）';
      examEl.title = safeGet(info, 'next_exam.name', '') + '｜資料更新：' + safeGet(info, 'updated_at', '');
    }

    var dueCnt = getActiveSpacedRepetitionDueCount();
    if (srBtn) srBtn.textContent = '🔁 間隔複習 (' + dueCnt + ')';

    if (offEl) {
      offEl.textContent = STATE.offlineMode ? '📡 純離線模式' : '🟢 線上同步就緒';
      offEl.className = 'ux-dash-chip ' + (STATE.offlineMode ? 'is-offline' : 'is-online');
    }
  }

  function applyReadingMode() {
    document.body.classList.toggle('ux-mode-compact', STATE.readingMode === 'compact');
    document.body.classList.toggle('ux-mode-full', STATE.readingMode === 'full');
    var btnC = document.getElementById('ux-rm-compact');
    var btnF = document.getElementById('ux-rm-full');
    if (btnC) btnC.classList.toggle('active', STATE.readingMode === 'compact');
    if (btnF) btnF.classList.toggle('active', STATE.readingMode === 'full');
  }

  function applyFontScale() {
    document.body.classList.toggle('ux-font-large', STATE.fontLarge);
    var btn = document.getElementById('ux-mob-font-btn');
    if (btn) btn.textContent = STATE.fontLarge ? 'A 19px' : 'A 16px';
  }

  // ==================== 12. Render Options A/B/C/D Condition Matrix & 4-Part Statutory Cards ====================

  function renderConditionMatrixSection() {
    var rootEl = document.getElementById('ipmvp-condition-matrix-root');
    if (!rootEl) return;

    safeRender(function () {
      var matrixHtml = CONDITION_MATRIX_DATA.map(function (c) {
        return '<article class="ux-cond-card" style="--accent:' + c.color + ';">' +
          '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(c, 'oneLiner', '鎖定邊界、參數與紅線')) + '</div>' +
          '<div class="ux-cond-head">' +
            '<span class="ux-cond-badge" style="background:' + c.color + ';">' + esc(c.badge) + '</span>' +
            '<h4>' + esc(c.title) + '</h4>' +
          '</div>' +
          '<div class="ux-pillar-grid">' +
            '<div class="ux-pillar"><strong>① 量測邊界鎖定</strong><p>' + esc(c.boundary) + '</p></div>' +
            '<div class="ux-pillar"><strong>② 實測／推估參數對照</strong><p>' + esc(c.params) + '</p></div>' +
            '<div class="ux-pillar is-redline"><strong>③ 例行／非例行基線調整觸發紅線</strong><p>' + esc(c.redline) + '</p></div>' +
          '</div>' +
          '<div class="ux-fulltext-detail"><strong>📖 完整條文與技術推導：</strong>' + esc(c.fullText) + '</div>' +
          '<div class="ux-card-footer">' +
            '<button type="button" class="ux-xref-pill calc" data-ux-act="jump-calc" data-sys="' + esc(c.calcTarget) + '">[相關計算] 5步實戰拆解 ➔</button>' +
            '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(c.statuteId) + '">[相關法條] 四格規範卡</button>' +
            '<button type="button" class="ux-xref-pill quiz" data-ux-act="open-drawer-unit" data-unit="L1_Core">🎯 滑出 3 題小測</button>' +
            '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(c.title) + '" data-unit="L1_Core" data-basis="' + esc(c.redline) + '">📋 Obsidian</button>' +
          '</div>' +
        '</article>';
      }).join('');

      var statHtml = STATUTORY_FOUR_PART_CARDS.map(function (st) {
        return '<article class="reg-4part-card" data-statute-id="' + esc(st.id) + '">' +
          '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(st, 'oneLiner', '遵守法定節電與查驗紅線')) + '</div>' +
          '<div class="reg-b1-source">📜 ' + esc(st.source) + '</div>' +
          '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(st.target) + '</div>' +
          '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(st.duty) + '</div>' +
          '<div class="reg-b4-penalty"><strong>🚨 罰則／驗證退件紅線：</strong>' + esc(st.penalty) + '</div>' +
          '<div class="ux-fulltext-detail"><strong>📖 完整法規補充說明：</strong>' + esc(st.fullText) + '</div>' +
          '<div class="ux-card-footer">' +
            '<button type="button" class="ux-xref-pill calc" data-ux-act="jump-calc" data-sys="' + esc(st.calcTarget) + '">[相關計算] 範例驗算 ➔</button>' +
            '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(st.id) + '">[相關法條] 獨立聚焦檢視</button>' +
            '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(st.source) + '" data-unit="L1_Core" data-basis="' + esc(st.target + ' ' + st.penalty) + '">📋 Obsidian</button>' +
          '</div>' +
        '</article>';
      }).join('');

      rootEl.innerHTML =
        '<div class="ux-section-shell">' +
          '<div class="ux-section-hdr">' +
            '<div>' +
              '<span class="ux-kicker">條件矩陣引擎・三支柱拆解</span>' +
              '<h3>Options A / B / C / D 與雙重基線調整（±RA / ±NRA）條件矩陣卡</h3>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
              '<button type="button" class="ux-mini-btn" data-ux-act="open-drawer-unit" data-unit="L1_Core">🎯 本區 3 題微測驗</button>' +
              '<button type="button" class="ux-mini-btn" data-ux-act="start-sprint30">⚡ 考前 10 分鐘 30 題</button>' +
            '</div>' +
          '</div>' +
          '<div class="eq-scroll-wrap ux-formula-ribbon"><strong>核心公式速查：</strong><code>E_save = (E_base ± RA ± NRA) − E_rep</code> ｜ <code>COP = 3.517 / (kW/RT)</code> ｜ <code>CV(RMSE) ≤ 15%</code> ｜ <code>NMBE ≤ ±5%</code> ｜ <code>官方 EF = 0.494 kgCO₂e/度</code></div>' +
          '<div class="ux-cond-grid">' + matrixHtml + '</div>' +
          '<div class="ux-section-hdr" style="margin-top:20px;">' +
            '<div>' +
              '<span class="ux-kicker" style="background:#14532D;">法規四格拆解卡・114–117 深度節能規範</span>' +
              '<h3>深度節能、ASHRAE 14 統計紅線與 ISO 50015 四格法規要點卡</h3>' +
            '</div>' +
          '</div>' +
          '<div class="ux-reg-grid">' + statHtml + '</div>' +
        '</div>';

      applySemanticHighlight(rootEl);
    }, rootEl, '條件矩陣與法規四格卡');
  }

  // ==================== 13. Render Five Utility System Cases (Kaohsiung Petrochemical & Steel) ====================

  function ensureUtilityState(sysKey) {
    if (!STATE.calcMachines[sysKey]) {
      STATE.calcMachines[sysKey] = createCalcStepStateMachine(5, 'practice');
    }
    if (!STATE.calcVariants[sysKey]) {
      STATE.calcVariants[sysKey] = generateWhatIfVariant(sysKey, 0);
    }
  }

  function renderFiveUtilitiesPanel(sysKey) {
    var rootEl = document.getElementById('ipmvp-five-utilities-root');
    if (!rootEl) return;

    safeRender(function () {
      var key = FIVE_UTILITIES_DATA[sysKey] ? sysKey : 'chiller';
      STATE.activeUtility = key;
      ensureUtilityState(key);

      var u = FIVE_UTILITIES_DATA[key];
      var mach = STATE.calcMachines[key];
      var calc = STATE.calcVariants[key];
      var storyOpen = !!STATE.scenarioExpanded[key];

      var pillsHtml = Object.keys(FIVE_UTILITIES_DATA).map(function (k) {
        var item = FIVE_UTILITIES_DATA[k];
        return '<button type="button" class="ux-util-tab' + (k === key ? ' active' : '') + '" data-ux-act="select-utility" data-sys="' + k + '">' + esc(item.name) + '</button>';
      }).join('');

      var acroHtml = u.acronyms.map(function (a) {
        return '<span class="hl-acronym">' + esc(a) + '</span>';
      }).join(' ');

      var stepColors = ['step-c1', 'step-c2', 'step-c3', 'step-c4', 'step-c5'];
      var stepsHtml = calc.steps.map(function (st, idx) {
        var isShown = (mach.mode === 'wrong') || (idx < mach.unlockedStep);
        var eqHtml = st.eq ? '<div class="eq-scroll-wrap ux-step-eq"><code>' + esc(st.eq) + '</code></div>' : '';
        return '<div class="ux-calc-step ' + stepColors[idx % 5] + (isShown ? ' unlocked' : ' locked') + (mach.mode === 'wrong' ? ' wrong-mode' : '') + '">' +
          '<div class="ux-step-hdr">' +
            '<span class="ux-step-tag">' + esc(st.label) + '</span>' +
            (isShown ? '<span class="ux-step-st">已展開</span>' : '<span class="ux-step-st">🔒 待解鎖</span>') +
          '</div>' +
          (isShown ? (eqHtml + '<p class="ux-step-body">' + esc(st.text) + '</p>') : '<p class="ux-step-locked-hint">點擊「解鎖下一步」或按鍵盤 Space 鍵逐步推導…</p>') +
        '</div>';
      }).join('');

      var stripLines = Array.isArray(u.scenario.stripLines) ? u.scenario.stripLines : [u.scenario.story];
      var stripHtml = stripLines.map(function (line) {
        return '<div class="ux-scen-strip-line">' + esc(line) + '</div>';
      }).join('');

      var letters = ['A', 'B', 'C', 'D'];
      var scenHtml = u.scenario.questions.map(function (sq, qi) {
        var qKey = key + '_q' + qi;
        var chosen = STATE.scenarioAnswers[qKey];
        var isCorrect = chosen === sq.ans;
        var optsHtml = sq.opts.map(function (optText, oi) {
          var L = letters[oi];
          var cls = 'ux-q-opt';
          var trapTagHtml = '';
          if (chosen) {
            if (L === sq.ans) cls += ' correct';
            else if (L === chosen && L !== sq.ans) cls += ' wrong';
            if (L !== sq.ans) {
              trapTagHtml = ' <span class="ux-trap-pill">' + esc(classifyDistractorTrap(optText)) + '</span>';
            }
          }
          return '<button type="button" class="' + cls + '" data-ux-act="answer-scen" data-sys="' + key + '" data-qi="' + qi + '" data-ans="' + L + '">(' + L + ') ' + esc(optText) + trapTagHtml + '</button>';
        }).join('');

        var diagHtml = '';
        if (chosen) {
          var errTagsHtml = ERROR_REASON_TAGS.map(function (rt) {
            var activeTag = (STATE.srPool[qKey] && STATE.srPool[qKey].reasonTag === rt) ? ' active' : '';
            return '<button type="button" class="ux-err-tag' + activeTag + '" data-ux-act="tag-reason" data-qid="' + qKey + '" data-reason="' + esc(rt) + '">' + esc(rt) + '</button>';
          }).join('');

          diagHtml =
            '<div class="ux-diag-panel">' +
              '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(sq, 'oneLiner', compressOneLiner(sq.radar, 25))) + '</div>' +
              '<div class="ux-radar-banner">⚡ <strong>3 秒破題關鍵雷達：</strong>' + esc(sq.radar) + '</div>' +
              '<div class="ux-contrast-grid">' +
                '<div class="ux-contrast-red"><strong>❌ 考官陷阱與誤算（' + esc(classifyDistractorTrap(sq.wrongBasis)) + '）</strong><p>' + esc(sq.wrongBasis) + '</p></div>' +
                '<div class="ux-contrast-green"><strong>✅ 正確答案 (' + sq.ans + ') 與法規／工程依據</strong><p>' + esc(sq.rightBasis) + '</p></div>' +
              '</div>' +
              (!isCorrect
                ? '<div class="ux-err-row"><span>🏷️ 錯因自標（已排入 1d➔3d➔7d➔21d 間隔複習，連對 2 次消警）：</span>' + errTagsHtml + '</div>'
                : '<div style="font-size:0.84rem; font-weight:800; color:#15803D; margin-top:6px;">✅ 本子題答對！已更新精熟度統計。</div>') +
              '<div class="ux-card-footer">' +
                '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(sq.statuteId) + '">📜 原地查看法條卡</button>' +
                '<button type="button" class="ux-xref-pill calc" data-ux-act="open-clone" data-sys="' + key + '">🎲 立即練 1 題變形題</button>' +
                '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(u.name + ' - ' + sq.stage) + '" data-unit="L2_Sys" data-radar="' + esc(sq.radar) + '" data-wrong="' + esc(sq.wrongBasis) + '" data-basis="' + esc(sq.rightBasis) + '">📋 匯出 Obsidian MD</button>' +
                '<button type="button" class="ux-xref-pill tts" data-ux-act="speak-clean" data-text="' + esc('正確答案 ' + sq.ans + '。' + sq.radar + '。' + sq.rightBasis) + '">🔊 朗讀依據</button>' +
              '</div>' +
            '</div>';
        }

        return '<div class="ux-scen-q">' +
          '<div class="ux-scen-q-hdr"><span class="ux-scen-badge">' + esc(sq.stage) + '</span></div>' +
          '<p class="ux-scen-stem">' + esc(sq.q) + '</p>' +
          '<div class="ux-q-opts">' + optsHtml + '</div>' +
          diagHtml +
        '</div>';
      }).join('');

      rootEl.innerHTML =
        '<div class="ux-section-shell" id="ux-five-util-shell">' +
          '<div class="ux-section-hdr">' +
            '<div>' +
              '<span class="ux-kicker" style="background:#0F766E;">高雄石化／鋼鐵工廠實戰・五大公用系統四核心模組</span>' +
              '<h3>' + esc(u.name) + '（觀念 × 四格法規 × 5 步計算 × 3 行參數情境）</h3>' +
            '</div>' +
            '<button type="button" class="ux-mini-btn" data-ux-act="open-drawer-unit" data-unit="L2_Sys">🎯 滑出 L2_Sys 3 題小測</button>' +
          '</div>' +
          '<div class="ux-util-tabs">' + pillsHtml + '</div>' +

          '<div class="ux-module-box">' +
            '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(u, 'oneLiner', compressOneLiner(u.conceptSummary, 25))) + '</div>' +
            '<h4 class="ux-mod-title">模組 1｜主題觀念與關鍵縮寫</h4>' +
            '<div class="ux-acro-row">' + acroHtml + '</div>' +
            '<p style="margin:8px 0 12px;">' + esc(u.conceptSummary) + '</p>' +
            '<div class="ux-contrast-grid">' +
              '<div class="ux-contrast-red"><strong>常見現場／考場誤區</strong><p>' + esc(u.contrastWrong) + '</p></div>' +
              '<div class="ux-contrast-green"><strong>IPMVP 標準正確作法</strong><p>' + esc(u.contrastRight) + '</p></div>' +
            '</div>' +
          '</div>' +

          '<div class="ux-module-box">' +
            '<h4 class="ux-mod-title">模組 2｜法規／規範要點（四格拆解卡）</h4>' +
            '<article class="reg-4part-card">' +
              '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(u, 'statute.oneLiner', '鎖定公用系統邊界與儀表紅線')) + '</div>' +
              '<div class="reg-b1-source">📜 ' + esc(u.statute.source) + '</div>' +
              '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(u.statute.target) + '</div>' +
              '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(u.statute.duty) + '</div>' +
              '<div class="reg-b4-penalty"><strong>🚨 罰則／M&amp;V 退件紅線：</strong>' + esc(u.statute.penalty) + '</div>' +
            '</article>' +
            '<div class="ux-card-footer">' +
              '<button type="button" class="ux-xref-pill calc" data-ux-act="scroll-to-calc">[相關計算] 立即演練 5 步拆解 ↓</button>' +
              '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="stat-deep-energy">[相關法條] 114–117 深度節能規範</button>' +
            '</div>' +
          '</div>' +

          '<div class="ux-module-box" id="ux-calc-engine-box">' +
            '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(calc, 'oneLiner', '五步逐步推導與單位檢核')) + '</div>' +
            '<div class="ux-calc-topbar">' +
              '<h4 class="ux-mod-title" style="margin:0;">模組 3｜計算題 One by One（5 步拆解引擎）</h4>' +
              '<div class="ux-calc-mode-pills">' +
                '<button type="button" class="ux-mini-btn' + (mach.mode === 'practice' ? ' active' : '') + '" data-ux-act="calc-mode" data-sys="' + key + '" data-mode="practice">🎯 練習模式（逐步解鎖）</button>' +
                '<button type="button" class="ux-mini-btn' + (mach.mode === 'wrong' ? ' active' : '') + '" data-ux-act="calc-mode" data-sys="' + key + '" data-mode="wrong">🚨 錯題檢討模式（全展五色塊）</button>' +
                '<button type="button" class="ux-mini-btn is-whatif" data-ux-act="calc-whatif" data-sys="' + key + '">🎲 What-If 變形題（零 API）</button>' +
              '</div>' +
            '</div>' +
            '<div class="ux-calc-prompt">' +
              '<strong>' + esc(calc.title) + '</strong>' +
              '<p style="margin:6px 0 0;">' + esc(calc.prompt) + '</p>' +
            '</div>' +
            '<div class="ux-calc-ctrl-row">' +
              '<span class="ux-dots-badge" id="ux-calc-dots">進度：' + formatStepDots(mach.unlockedStep, 5) + ' (' + mach.unlockedStep + '/5)</span>' +
              '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="ux-btn-unlock" data-ux-act="calc-next" data-sys="' + key + '"' + (mach.unlockedStep >= 5 ? ' disabled' : '') + '>🔓 解鎖下一步（Space）</button>' +
                '<button type="button" class="ux-mini-btn" data-ux-act="calc-expand" data-sys="' + key + '">全部展開</button>' +
                '<button type="button" class="ux-mini-btn" data-ux-act="calc-reset" data-sys="' + key + '">重設</button>' +
              '</div>' +
            '</div>' +
            '<div class="ux-calc-steps">' + stepsHtml + '</div>' +
            (mach.unlockedStep >= 5 ? '<div class="ux-calc-final-ans">✅ <strong>最終核定解答：</strong><span class="ipmvp-tabular-num">' + esc(calc.answerSummary) + '</span></div>' : '') +
          '</div>' +

          '<div class="ux-module-box">' +
            '<h4 class="ux-mod-title">模組 4｜情境分析應用：高雄工廠案例（預設 3 行關鍵參數 ＋ 3 連貫子題）</h4>' +
            '<div class="ux-scen-strip">' +
              '<div class="ux-scen-strip-lines">' + stripHtml + '</div>' +
              '<button type="button" class="ux-mini-btn" data-ux-act="toggle-scen-story" data-sys="' + key + '">' + (storyOpen ? '▲ 收合完整情境' : '▼ 展開完整情境') + '</button>' +
              '<div class="ux-scen-story-full' + (storyOpen ? ' is-open' : '') + '">' + esc(u.scenario.story) + '</div>' +
            '</div>' +
            '<div class="ux-scen-list">' + scenHtml + '</div>' +
          '</div>' +
        '</div>';

      applySemanticHighlight(rootEl);
    }, rootEl, '五大公用系統實戰模組');
  }

  // ==================== 14. Pure Local Zero-API-Key Instant Glossary Search (40px + display:none) ====================

  function ensureGlossaryIndex() {
    var raw = (Array.isArray(window.IPMVP_GLOSSARY) && window.IPMVP_GLOSSARY.length)
      ? window.IPMVP_GLOSSARY
      : FALLBACK_GLOSSARY_CORE;
    if (!STATE.glossarySearchIndex.length || STATE.glossarySearchIndex.length !== raw.length) {
      STATE.glossarySearchIndex = buildGlossarySearchIndex(raw);
      STATE.glossaryRendered = false;
    }
    return STATE.glossarySearchIndex;
  }

  function renderInstantGlossaryOnce() {
    var rootEl = document.getElementById('ipmvp-instant-glossary-root');
    if (!rootEl) return;

    safeRender(function () {
      var idxList = ensureGlossaryIndex();
      if (STATE.glossaryRendered && document.getElementById('ux-gloss-grid')) {
        applyInstantGlossaryFilter();
        return;
      }

      // Collect unique categories
      var cats = ['ALL'];
      var seen = { ALL: 1 };
      for (var i = 0; i < idxList.length; i++) {
        var c = idxList[i].category;
        if (c && !seen[c]) { seen[c] = 1; cats.push(c); }
      }

      var pillsHtml = cats.map(function (cat) {
        var label = (cat === 'ALL') ? ('全部領域（' + idxList.length + '）') : cat;
        var active = (STATE.glossaryCategory === cat) ? ' active' : '';
        return '<button type="button" class="ux-gloss-pill' + active + '" data-ux-act="gloss-cat" data-cat="' + esc(cat) + '">' + esc(label) + '</button>';
      }).join('');

      var cardsHtml = idxList.map(function (item) {
        return '<article class="ux-gloss-card" data-gid="' + esc(item.id) + '">' +
          '<div class="ux-oneliner-banner">💡 一句話：' + esc(item.oneLiner) + '</div>' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">' +
            '<div style="min-width:0;">' +
              '<span class="tag-blue" style="font-size:0.74rem; padding:2px 8px;">' + esc(item.category) + '</span>' +
              '<h4 style="margin:4px 0 2px; font-size:1.02rem; color:#0F172A;">' + esc(item.term_zh) + '</h4>' +
              '<div style="font-size:0.8rem; color:#475569; font-weight:700;">' + esc(item.term_en) + '</div>' +
            '</div>' +
            '<button type="button" class="ux-mini-btn" data-ux-act="speak-clean" data-text="' + esc(item.term_zh + '。' + item.definition) + '">🔊 朗讀</button>' +
          '</div>' +
          '<p class="ux-gloss-def' + (STATE.glossaryMaskMode ? ' is-masked' : '') + '" data-ux-act="reveal-gloss-def">' + esc(item.definition || '尚無資料') + '</p>' +
          (item.formula ? '<div class="formula-box" style="margin-top:2px; font-size:0.85rem;"><strong>公式與單位：</strong>' + esc(item.formula) + '</div>' : '') +
          (item.trap ? '<div class="key-kpi-highlight" style="margin-top:2px; font-size:0.84rem;">🚨 ' + esc(item.trap) + '</div>' : '') +
        '</article>';
      }).join('');

      rootEl.innerHTML =
        '<div class="ux-gloss-shell">' +
          '<div class="ux-gloss-bar-row">' +
            '<input type="search" id="ux-gloss-search-input" class="ux-gloss-search-input" value="' + esc(STATE.glossaryQuery) + '" placeholder="⚡ 純本機零 API Key 百科秒搜（250ms 防抖・例如：Option B、OAT、CV(RMSE)、COP、比功率）..." aria-label="純本機百科秒搜" />' +
            '<button type="button" id="ux-gloss-mask-btn" class="ux-gloss-mask-btn' + (STATE.glossaryMaskMode ? ' active' : '') + '" data-ux-act="toggle-gloss-mask">' + (STATE.glossaryMaskMode ? '👁️ 抽考遮罩：開啟中' : '🙈 隱藏定義抽考') + '</button>' +
            '<span id="ux-gloss-count" style="font-size:0.84rem; font-weight:900; color:#0369A1; white-space:nowrap;">顯示 ' + idxList.length + ' / ' + idxList.length + ' 筆</span>' +
          '</div>' +
          '<div class="ux-gloss-pills" id="ux-gloss-pills">' + pillsHtml + '</div>' +
          '<div class="ux-gloss-grid" id="ux-gloss-grid">' + cardsHtml + '</div>' +
          '<div id="ux-gloss-empty" style="display:none; padding:18px; text-align:center; color:#64748B; font-weight:800;">查無符合關鍵字的詞條，請嘗試其他關鍵字或切換全部領域。</div>' +
        '</div>';

      STATE.glossaryRendered = true;
      // Hide legacy duplicate glossary toolbar/list inside #tab-glossary cleanly
      var tabG = document.getElementById('tab-glossary');
      if (tabG) {
        var oldTb = tabG.querySelector('.glossary-toolbar');
        var oldMt = document.getElementById('glossary-mount');
        var oldUni = document.getElementById('term-uni-shell');
        if (oldTb) oldTb.style.display = 'none';
        if (oldMt) oldMt.style.display = 'none';
        if (oldUni) oldUni.style.display = 'none';
      }
      applySemanticHighlight(rootEl);
      applyInstantGlossaryFilter();
    }, rootEl, '純本機百科秒搜');
  }

  /**
   * Zero DOM-Thrashing Visibility Toggle using display: none on pre-rendered cards
   */
  function applyInstantGlossaryFilter() {
    var grid = document.getElementById('ux-gloss-grid');
    if (!grid) return;
    var idxList = ensureGlossaryIndex();
    var matched = searchTermsInstant(idxList, STATE.glossaryQuery, STATE.glossaryCategory);
    var matchSet = {};
    for (var i = 0; i < matched.length; i++) {
      matchSet[matched[i].id] = true;
    }

    var cards = grid.children;
    for (var j = 0; j < cards.length; j++) {
      var card = cards[j];
      var gid = card.getAttribute('data-gid');
      card.style.display = matchSet[gid] ? '' : 'none';
    }

    var cntEl = document.getElementById('ux-gloss-count');
    if (cntEl) cntEl.textContent = '顯示 ' + matched.length + ' / ' + idxList.length + ' 筆';
    var emptyEl = document.getElementById('ux-gloss-empty');
    if (emptyEl) emptyEl.style.display = matched.length === 0 ? 'block' : 'none';
  }

  function applyGlossaryMaskState() {
    var grid = document.getElementById('ux-gloss-grid');
    var btn = document.getElementById('ux-gloss-mask-btn');
    if (btn) {
      btn.classList.toggle('active', STATE.glossaryMaskMode);
      btn.textContent = STATE.glossaryMaskMode ? '👁️ 抽考遮罩：開啟中' : '🙈 隱藏定義抽考';
    }
    if (!grid) return;
    var defs = grid.querySelectorAll('.ux-gloss-def');
    for (var i = 0; i < defs.length; i++) {
      defs[i].classList.toggle('is-masked', STATE.glossaryMaskMode);
      defs[i].classList.remove('is-revealed');
    }
  }

  // ==================== 15. M&V Savings & Carbon Calculator Safeguard Widget ====================

  function renderMvCalculatorWidget() {
    var rootEl = document.getElementById('ipmvp-mv-calculator-root');
    if (!rootEl) return;

    safeRender(function () {
      var c = computeMvCalc(STATE.mvCalc);
      var optBtns = ['Option A', 'Option B', 'Option C', 'Option D'].map(function (opt) {
        return '<button type="button" class="ux-mini-btn' + (c.option === opt ? ' active' : '') + '" data-ux-act="mvcalc-opt" data-opt="' + opt + '">' + opt + '</button>';
      }).join('');

      rootEl.innerHTML =
        '<div class="ux-mvcalc-shell">' +
          '<div class="ux-oneliner-banner">💡 一句話：避免能耗等於調整後基線減實測，係數鎖定 0.494</div>' +
          '<div class="ux-section-hdr">' +
            '<div>' +
              '<span class="ux-kicker" style="background:#0F766E;">計算機防呆・M&amp;V 避免能耗與減碳核算器</span>' +
              '<h3>IPMVP 節能量與碳排防呆計算機（千分位格式化 × 官方係數鎖定）</h3>' +
            '</div>' +
            '<div style="display:flex; gap:6px; flex-wrap:wrap;">' + optBtns + '</div>' +
          '</div>' +

          '<div class="ux-mvcalc-grid">' +
            '<div class="ux-mvcalc-field">' +
              '<label for="ux-mvcalc-base">① 基準期能耗 E_base（kWh，自動千分位）</label>' +
              '<input type="text" inputmode="decimal" id="ux-mvcalc-base" class="ux-mvcalc-input" value="' + esc(formatThousands(c.baseKwh)) + '" />' +
            '</div>' +
            '<div class="ux-mvcalc-field">' +
              '<label for="ux-mvcalc-ra">② 例行調整 ±RA（kWh，外氣 OAT／產能）</label>' +
              '<input type="text" inputmode="decimal" id="ux-mvcalc-ra" class="ux-mvcalc-input" value="' + esc(formatThousands(c.raKwh)) + '" />' +
            '</div>' +
            '<div class="ux-mvcalc-field">' +
              '<label for="ux-mvcalc-nra">③ 非例行調整 ±NRA（kWh，新增負載＋／空置−）</label>' +
              '<input type="text" inputmode="decimal" id="ux-mvcalc-nra" class="ux-mvcalc-input" value="' + esc(formatThousands(c.nraKwh)) + '" />' +
            '</div>' +
            '<div class="ux-mvcalc-field">' +
              '<label for="ux-mvcalc-rep">④ 報告期實測能耗 E_rep（kWh）</label>' +
              '<input type="text" inputmode="decimal" id="ux-mvcalc-rep" class="ux-mvcalc-input" value="' + esc(formatThousands(c.repKwh)) + '" />' +
            '</div>' +
          '</div>' +

          '<div class="ux-mvcalc-field" style="margin-top:12px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">' +
              '<label for="ux-mvcalc-ef" style="margin:0;">⑤ 官方電力排碳係數 EF（kgCO₂e/kWh）：<strong id="ux-mvcalc-ef-badge">' + (c.efLocked ? '🔒 0.494（官方鎖定）' : '🔓 自訂係數中') + '</strong></label>' +
              '<div style="display:flex; gap:6px; flex-wrap:wrap;">' +
                '<button type="button" class="ux-mini-btn" id="ux-mvcalc-unlock-btn" data-ux-act="mvcalc-toggle-ef">' + (c.efLocked ? '🔓 解鎖自訂' : '🔒 重新鎖定') + '</button>' +
                '<button type="button" class="ux-mini-btn" data-ux-act="mvcalc-reset-ef">↺ 還原官方係數</button>' +
              '</div>' +
            '</div>' +
            '<input type="number" step="0.001" min="0" max="2" id="ux-mvcalc-ef" class="ux-mvcalc-input" value="' + c.ef.toFixed(3) + '"' + (c.efLocked ? ' readonly' : '') + ' />' +
          '</div>' +

          '<div class="ux-mvcalc-result-grid">' +
            '<div class="ux-mvcalc-kpi">' +
              '<div class="ux-mvcalc-kpi-lbl">調整後基準線 E_adj</div>' +
              '<div class="ux-mvcalc-kpi-val ipmvp-tabular-num" id="ux-mvcalc-out-adj">' + esc(formatThousands(c.adjBaseKwh)) + ' kWh</div>' +
            '</div>' +
            '<div class="ux-mvcalc-kpi">' +
              '<div class="ux-mvcalc-kpi-lbl">避免能耗 E_save</div>' +
              '<div class="ux-mvcalc-kpi-val ipmvp-tabular-num" id="ux-mvcalc-out-save">' + esc(formatThousands(c.savedKwh)) + ' kWh</div>' +
            '</div>' +
            '<div class="ux-mvcalc-kpi">' +
              '<div class="ux-mvcalc-kpi-lbl">實質節電率</div>' +
              '<div class="ux-mvcalc-kpi-val ipmvp-tabular-num" id="ux-mvcalc-out-pct">' + c.savingPct + '%</div>' +
            '</div>' +
            '<div class="ux-mvcalc-kpi">' +
              '<div class="ux-mvcalc-kpi-lbl">年度實質減碳量</div>' +
              '<div class="ux-mvcalc-kpi-val ipmvp-tabular-num" id="ux-mvcalc-out-co2">' + esc(formatThousands(c.co2Ton, 3)) + ' tCO₂e</div>' +
            '</div>' +
          '</div>' +

          '<div class="ux-mvcalc-trap-box" id="ux-mvcalc-trap">' +
            '<strong>🚨 本題型考官陷阱提示（' + esc(c.option) + '）：</strong>' + esc(c.trapTip) +
          '</div>' +

          '<div class="ux-card-footer" style="margin-top:12px;">' +
            '<button type="button" class="ux-mini-btn active" data-ux-act="mvcalc-copy-md">📋 一鍵複製計算過程 Markdown</button>' +
            '<button type="button" class="ux-mini-btn" data-ux-act="mvcalc-demo-500k">⚡ 帶入範例（500,000 kWh 節電）</button>' +
          '</div>' +
        '</div>';
    }, rootEl, 'M&V 節能減碳防呆計算機');
  }

  function refreshMvCalcOutputsOnly() {
    var c = computeMvCalc(STATE.mvCalc);
    var adjEl = document.getElementById('ux-mvcalc-out-adj');
    var savEl = document.getElementById('ux-mvcalc-out-save');
    var pctEl = document.getElementById('ux-mvcalc-out-pct');
    var co2El = document.getElementById('ux-mvcalc-out-co2');
    var trapEl = document.getElementById('ux-mvcalc-trap');
    if (adjEl) adjEl.textContent = formatThousands(c.adjBaseKwh) + ' kWh';
    if (savEl) savEl.textContent = formatThousands(c.savedKwh) + ' kWh';
    if (pctEl) pctEl.textContent = c.savingPct + '%';
    if (co2El) co2El.textContent = formatThousands(c.co2Ton, 3) + ' tCO₂e';
    if (trapEl) trapEl.innerHTML = '<strong>🚨 本題型考官陷阱提示（' + esc(c.option) + '）：</strong>' + esc(c.trapTip);
  }

  // ==================== 16. Slide-Over Quiz Drawer, 10-Min Sprint & Clone Quiz ====================

  function getQuestionPoolAll() {
    if (window.IPMVP_CACHE && Array.isArray(window.IPMVP_CACHE.ALL) && window.IPMVP_CACHE.ALL.length) {
      return window.IPMVP_CACHE.ALL;
    }
    if (Array.isArray(window.IPMVP_QUESTIONS) && window.IPMVP_QUESTIONS.length) {
      return window.IPMVP_QUESTIONS;
    }
    var fallback = [];
    Object.keys(FIVE_UTILITIES_DATA).forEach(function (k) {
      var u = FIVE_UTILITIES_DATA[k];
      u.scenario.questions.forEach(function (sq, idx) {
        fallback.push({
          id: 'UTIL_' + k.toUpperCase() + '_' + (idx + 1),
          unit: 'L2_Sys',
          q: sq.q,
          opts: sq.opts,
          ans: sq.ans,
          exp: sq.rightBasis + '\n考官陷阱：' + sq.wrongBasis,
          oneLiner: sq.oneLiner,
          radar: sq.radar,
          statuteId: sq.statuteId
        });
      });
    });
    return fallback;
  }

  function shuffleArr(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function extractRadarFromExp(qObj) {
    if (qObj && qObj.radar) return qObj.radar;
    var exp = String(safeGet(qObj, 'exp', safeGet(qObj, 'explanation', '')));
    var first = exp.split(/[。\n]/)[0] || '';
    return first.slice(0, 48) || '鎖定量測邊界、獨立變數與 ASHRAE 14 / 深度節能門檻';
  }

  function normalizeQuestionItem(raw) {
    var r = raw || {};
    var opts = Array.isArray(r.opts) ? r.opts : [r.optionA, r.optionB, r.optionC, r.optionD].filter(Boolean);
    var ans = r.ans || r.answer || 'A';
    var exp = r.exp || r.explanation || '';
    var flagged = false;
    var tags = (STATE.noticesInfo && STATE.noticesInfo.flagged_question_tags) || [];
    var blob = String((r.q || r.question || '') + ' ' + exp);
    for (var i = 0; i < tags.length; i++) {
      if (tags[i] && blob.indexOf(tags[i]) !== -1) { flagged = true; break; }
    }
    var radar = extractRadarFromExp(r);
    return {
      id: r.id || ('Q_' + Math.random().toString(36).slice(2, 7)),
      unit: r.unit || 'L1_Core',
      q: r.q || r.question || '尚無資料',
      opts: opts,
      ans: ans,
      exp: exp,
      oneLiner: r.oneLiner ? compressOneLiner(r.oneLiner, 25) : compressOneLiner(radar, 25),
      radar: radar,
      statuteId: r.statuteId || 'stat-ashrae14',
      lawUpdated: flagged
    };
  }

  function openSlideOverQuiz(title, rawItems, isSprint) {
    var items = (rawItems || []).map(normalizeQuestionItem);
    if (!items.length) {
      showToast('目前無符合條件之題目');
      return;
    }
    STATE.drawer = {
      open: true,
      title: title,
      items: items,
      idx: 0,
      answers: {},
      isSprint: !!isSprint
    };
    renderSlideOverDrawer();
    var bd = document.getElementById('ux-drawer-backdrop');
    var dr = document.getElementById('ux-quiz-drawer');
    if (bd) bd.classList.add('open');
    if (dr) {
      dr.classList.add('open');
      dr.setAttribute('aria-hidden', 'false');
    }
  }

  function closeSlideOverQuiz() {
    STATE.drawer.open = false;
    var bd = document.getElementById('ux-drawer-backdrop');
    var dr = document.getElementById('ux-quiz-drawer');
    if (bd) bd.classList.remove('open');
    if (dr) {
      dr.classList.remove('open');
      dr.setAttribute('aria-hidden', 'true');
    }
  }

  function openUnitMicroQuiz(unitId) {
    var all = getQuestionPoolAll();
    var unitItems = all.filter(function (q) { return q.unit === unitId; });
    var pool = unitItems.length >= 3 ? unitItems : all;
    openSlideOverQuiz('🎯 滑出微測驗（' + (unitId || '綜合') + '・3 題不中斷閱讀）', shuffleArr(pool).slice(0, 3), false);
  }

  function startPreExamSprint30() {
    var all = getQuestionPoolAll();
    var st = getWrongStatsLocal();
    var unitRates = {};
    all.forEach(function (q) {
      var u = q.unit || 'L1_Core';
      if (!unitRates[u]) unitRates[u] = { att: 0, wrg: 0 };
      if (st[q.id]) {
        unitRates[u].att += (st[q.id].attempts || 0);
        unitRates[u].wrg += (st[q.id].wrongs || 0);
      }
    });
    var sortedUnits = Object.keys(unitRates).sort(function (a, b) {
      var ra = unitRates[a].att ? unitRates[a].wrg / unitRates[a].att : 0;
      var rb = unitRates[b].att ? unitRates[b].wrg / unitRates[b].att : 0;
      return rb - ra;
    });
    var weakUnitCount = Math.max(1, Math.ceil(sortedUnits.length * 0.2));
    var weakUnits = sortedUnits.slice(0, weakUnitCount);

    var tags = (STATE.noticesInfo && STATE.noticesInfo.flagged_question_tags) || [];
    var prio = [];
    var rest = [];
    all.forEach(function (q) {
      var blob = String((q.q || '') + ' ' + (q.exp || ''));
      var isUpdated = tags.some(function (tg) { return tg && blob.indexOf(tg) !== -1; });
      var isWeak = weakUnits.indexOf(q.unit) !== -1 || (st[q.id] && st[q.id].wrongs > 0);
      if (isUpdated || isWeak) prio.push(q);
      else rest.push(q);
    });
    var selected = shuffleArr(prio).concat(shuffleArr(rest)).slice(0, 30);
    openSlideOverQuiz('⚡ 考前 10 分鐘衝刺（30 題：前 20% 弱點＋⚠️ 法規已更新）', selected, true);
  }

  function openSpacedRepetitionReview() {
    var all = getQuestionPoolAll();
    var now = Date.now();
    var dueIds = Object.keys(STATE.srPool).filter(function (k) {
      var r = STATE.srPool[k];
      return r && !r.cleared && (r.nextReviewAt || 0) <= now + 86400000;
    });
    var items = [];
    dueIds.forEach(function (id) {
      var found = all.find(function (q) { return q.id === id; });
      if (found) items.push(found);
    });
    if (!items.length) {
      showToast('🎉 目前間隔複習池無到期錯題！已自動開啟 3 題精選保溫測驗');
      openUnitMicroQuiz(STATE.readUnits[STATE.readUnits.length - 1] || 'L1_Core');
      return;
    }
    openSlideOverQuiz('🔁 間隔複習池（1d➔3d➔7d➔21d｜連對 2 次消除紅警）', items.slice(0, 15), false);
  }

  function openCloneQuestionForUtility(sysKey) {
    var v = generateWhatIfVariant(sysKey, Date.now());
    openSlideOverQuiz('🎲 本地規則 1 題即時變形驗算（零 API）', [v.cloneQuiz], false);
  }

  function renderSlideOverDrawer() {
    var titleEl = document.getElementById('ux-drawer-title');
    var bodyEl = document.getElementById('ux-drawer-body');
    var footEl = document.getElementById('ux-drawer-foot');
    if (!bodyEl) return;

    safeRender(function () {
      var d = STATE.drawer;
      var item = d.items[d.idx];
      if (!item) return;
      if (titleEl) titleEl.textContent = d.title + '（' + (d.idx + 1) + '/' + d.items.length + '）';

      var chosen = d.answers[item.id];
      var isCorrect = chosen === item.ans;
      var letters = ['A', 'B', 'C', 'D'];
      var optsHtml = item.opts.map(function (txt, oi) {
        var L = letters[oi];
        var cls = 'ux-q-opt';
        var trapHtml = '';
        if (chosen) {
          if (L === item.ans) cls += ' correct';
          else if (L === chosen && L !== item.ans) cls += ' wrong';
          if (L !== item.ans) {
            trapHtml = ' <span class="ux-trap-pill">' + esc(classifyDistractorTrap(txt)) + '</span>';
          }
        }
        return '<button type="button" class="' + cls + '" data-ux-act="drawer-pick" data-ans="' + L + '">(' + L + ') ' + esc(txt) + trapHtml + '</button>';
      }).join('');

      var diagHtml = '';
      if (chosen) {
        var trapTag = classifyDistractorTrap(item.exp || item.q);
        var errBtns = ERROR_REASON_TAGS.map(function (rt) {
          var active = (STATE.srPool[item.id] && STATE.srPool[item.id].reasonTag === rt) ? ' active' : '';
          return '<button type="button" class="ux-err-tag' + active + '" data-ux-act="tag-reason" data-qid="' + esc(item.id) + '" data-reason="' + esc(rt) + '">' + esc(rt) + '</button>';
        }).join('');
        var srInfo = STATE.srPool[item.id];
        var srBadge = srInfo
          ? (srInfo.cleared ? '🟢 已連對 2 次，紅警解除' : '🔴 間隔複習中（連對 ' + srInfo.consecutiveCorrect + '/2 次消警）')
          : '';

        diagHtml =
          '<div class="ux-diag-panel">' +
            '<div class="ux-oneliner-banner">💡 一句話：' + esc(item.oneLiner) + '</div>' +
            '<div class="ux-radar-banner">⚡ <strong>3 秒破題關鍵雷達：</strong>' + esc(item.radar) + '</div>' +
            '<div class="ux-contrast-grid">' +
              '<div class="ux-contrast-red"><strong>❌ 考官干擾陷阱（' + esc(trapTag) + '）</strong><p>' + (isCorrect ? '您已成功避開考官常見干擾項！' : '您選擇了 (' + esc(chosen) + ')，請留意題幹否定詞、單位換算或邊界條件。') + '</p></div>' +
              '<div class="ux-contrast-green"><strong>✅ 正確答案 (' + esc(item.ans) + ') 與法規依據</strong><p>' + esc(item.exp || item.radar) + '</p></div>' +
            '</div>' +
            (srBadge ? '<div style="font-size:0.82rem; font-weight:800; margin-top:6px; color:#0F172A;">' + srBadge + '</div>' : '') +
            (!isCorrect ? '<div class="ux-err-row"><span>🏷️ 錯因速標：</span>' + errBtns + '</div>' : '') +
            '<div class="ux-card-footer">' +
              '<button type="button" class="ux-xref-pill law" data-ux-act="open-statute" data-statute="' + esc(item.statuteId) + '">📜 原地查看法條卡</button>' +
              '<button type="button" class="ux-xref-pill calc" data-ux-act="open-clone" data-sys="' + esc(STATE.activeUtility) + '">🎲 練 1 題變形題</button>' +
              '<button type="button" class="ux-xref-pill md" data-ux-act="export-md-card" data-title="' + esc(item.id + ' 錯題診斷') + '" data-unit="' + esc(item.unit) + '" data-radar="' + esc(item.radar) + '" data-basis="' + esc(item.exp) + '">📋 Obsidian</button>' +
              '<button type="button" class="ux-xref-pill tts" data-ux-act="speak-clean" data-text="' + esc('正確答案 ' + item.ans + '。' + item.radar + '。' + (item.exp || '').slice(0, 140)) + '">🔊 朗讀</button>' +
            '</div>' +
          '</div>';
      }

      bodyEl.innerHTML =
        '<div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px; margin-bottom:8px;">' +
          '<span class="ux-scen-badge">' + esc(item.id) + '｜' + esc(item.unit) + '</span>' +
          (item.lawUpdated ? '<span class="ux-law-warn-pill">⚠️ 法規已更新，待重審</span>' : '') +
        '</div>' +
        '<p class="ux-scen-stem">' + esc(item.q) + '</p>' +
        '<div class="ux-q-opts">' + optsHtml + '</div>' +
        diagHtml;

      if (footEl) {
        footEl.innerHTML =
          '<button type="button" class="ux-mini-btn" data-ux-act="drawer-prev"' + (d.idx <= 0 ? ' disabled' : '') + '>◀ 上一題</button>' +
          '<span style="font-size:0.84rem; font-weight:800; color:#334155;">按鍵盤 1–4 快速選答</span>' +
          '<button type="button" class="ux-mini-btn active" data-ux-act="drawer-next"' + (d.idx >= d.items.length - 1 ? ' disabled' : '') + '>下一題 ▶</button>';
      }

      applySemanticHighlight(bodyEl);
    }, bodyEl, '滑出微測驗');
  }

  // ==================== 17. Gear Modal (API Key Auto-Lock/Burn + 250ms Debounced 20-Item Search) ====================

  function openGearModal() {
    var m = document.getElementById('ux-gear-modal');
    if (!m) return;
    touchApiKeyActivity();
    updateApiKeyStatusUi();
    var gasInp = document.getElementById('ux-gas-url-input');
    if (gasInp) {
      try { gasInp.value = localStorage.getItem('ipmvp_gas_sync_url') || ''; } catch (e) {}
    }
    var audioChk = document.getElementById('ux-audio-toggle');
    if (audioChk) audioChk.checked = isAudioModeEnabled();
    renderGearSearchResults();
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
  }

  function closeGearModal() {
    var m = document.getElementById('ux-gear-modal');
    if (!m) return;
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
  }

  function renderGearSearchResults() {
    var listEl = document.getElementById('ux-gear-search-results');
    var pagerEl = document.getElementById('ux-gear-search-pager');
    var cntEl = document.getElementById('ux-gear-search-count');
    if (!listEl) return;

    var q = (STATE.gearSearch.query || '').trim().toLowerCase();
    var allQ = getQuestionPoolAll();
    var allG = ensureGlossaryIndex();
    var combined = [];

    allQ.forEach(function (item) {
      var text = String((item.id || '') + ' ' + (item.unit || '') + ' ' + (item.q || '') + ' ' + (item.exp || '')).toLowerCase();
      if (!q || text.indexOf(q) !== -1) {
        combined.push({ kind: '題庫', id: item.id, unit: item.unit, title: item.q || '', raw: item });
      }
    });
    allG.forEach(function (g) {
      if (!q || g.searchText.indexOf(q) !== -1) {
        combined.push({ kind: '詞條', id: g.id, unit: g.category, title: g.term_zh + ' — ' + g.oneLiner });
      }
    });

    var pg = paginateItems(combined, STATE.gearSearch.page, 20);
    STATE.gearSearch.page = pg.page;

    if (cntEl) cntEl.textContent = '共 ' + pg.totalItems + ' 筆（每頁 20 筆）';
    if (!pg.items.length) {
      listEl.innerHTML = '<div style="padding:12px; text-align:center; color:#64748B;">查無符合關鍵字項目</div>';
    } else {
      listEl.innerHTML = pg.items.map(function (row) {
        return '<div class="ux-search-row">' +
          '<span class="ux-search-kind">' + esc(row.kind) + '</span>' +
          '<div class="ux-search-text"><strong>' + esc(row.id) + '</strong> ' + esc(row.title.slice(0, 90)) + '</div>' +
          (row.kind === '題庫'
            ? '<button type="button" class="ux-mini-btn" data-ux-act="open-single-q" data-qid="' + esc(row.id) + '">練習</button>'
            : '') +
        '</div>';
      }).join('');
    }
    if (pagerEl) {
      pagerEl.innerHTML =
        '<button type="button" class="ux-mini-btn" data-ux-act="gear-pg" data-pg="' + (pg.page - 1) + '"' + (pg.page <= 1 ? ' disabled' : '') + '>上一頁</button>' +
        '<span style="font-size:0.82rem; font-weight:800;">第 ' + pg.page + ' / ' + pg.totalPages + ' 頁</span>' +
        '<button type="button" class="ux-mini-btn" data-ux-act="gear-pg" data-pg="' + (pg.page + 1) + '"' + (pg.page >= pg.totalPages ? ' disabled' : '') + '>下一頁</button>';
    }
  }

  // ==================== 18. In-Place Statute Popover ====================

  function openStatutePopover(statuteId) {
    var st = STATUTE_MAP[statuteId] || STATUTORY_FOUR_PART_CARDS[0];
    var pop = document.getElementById('ux-statute-popover');
    if (!pop) return;
    var body = document.getElementById('ux-statute-popover-body');
    if (body) {
      body.innerHTML =
        '<article class="reg-4part-card" style="margin:0;">' +
          '<div class="ux-oneliner-banner">💡 一句話：' + esc(safeGet(st, 'oneLiner', '鎖定邊界、門檻與退件紅線')) + '</div>' +
          '<div class="reg-b1-source">📜 ' + esc(st.source) + '</div>' +
          '<div class="reg-b2-target"><strong>🎯 適用對象與門檻：</strong>' + esc(st.target) + '</div>' +
          '<div class="reg-b3-duty"><strong>📋 法定義務與時限：</strong>' + esc(st.duty) + '</div>' +
          '<div class="reg-b4-penalty"><strong>🚨 罰則／驗證退件紅線：</strong>' + esc(st.penalty) + '</div>' +
        '</article>';
      applySemanticHighlight(body);
    }
    pop.classList.add('open');
    pop.setAttribute('aria-hidden', 'false');
  }

  function closeStatutePopover() {
    var pop = document.getElementById('ux-statute-popover');
    if (!pop) return;
    pop.classList.remove('open');
    pop.setAttribute('aria-hidden', 'true');
  }

  // ==================== 19. Hook Existing Navigation & Quiz Safely (Non-Destructive) ====================

  function hookExistingFunctionsSafely() {
    if (typeof window.selectSubTopic === 'function' && !window.selectSubTopic._uxWrapped) {
      var origSelectSub = window.selectSubTopic;
      var wrappedSub = function (subId) {
        var ret = origSelectSub.apply(this, arguments);
        try {
          markUnitRead(subId);
          if (subId === 'L1_Term') renderInstantGlossaryOnce();
          if (subId === 'L3_Math') renderMvCalculatorWidget();
        } catch (e) {}
        return ret;
      };
      wrappedSub._uxWrapped = true;
      window.selectSubTopic = wrappedSub;
    }

    if (typeof window.renderSysDiagram === 'function' && !window.renderSysDiagram._uxWrapped) {
      var origSys = window.renderSysDiagram;
      var wrappedSys = function (sysKey) {
        var ret = origSys.apply(this, arguments);
        try { renderFiveUtilitiesPanel(sysKey); } catch (e) {}
        return ret;
      };
      wrappedSys._uxWrapped = true;
      window.renderSysDiagram = wrappedSys;
    }

    var vp = document.getElementById('active-viewport');
    if (vp && !vp._uxAudioHooked) {
      vp._uxAudioHooked = true;
      vp.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-act="pick-ans"]') : null;
        if (!btn) return;
        var qid = btn.getAttribute('data-qid');
        var letter = btn.getAttribute('data-ans');
        var qObj = getQuestionPoolAll().find(function (x) { return x.id === qid; });
        if (!qObj) return;
        var ok = letter === (qObj.ans || qObj.answer);
        if (!ok) {
          STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], false, Date.now());
          saveLocalUxState();
          speakWrongAnswerCue('正確答案 ' + (qObj.ans || qObj.answer), extractRadarFromExp(qObj), String(qObj.exp || '').slice(0, 120));
        } else if (STATE.srPool[qid]) {
          STATE.srPool[qid] = scheduleSpacedRepetition(STATE.srPool[qid], true, Date.now());
          saveLocalUxState();
        }
        updateMicroDashboard();
      });
    }
  }

  function navigateAdjacentSubTopic(delta) {
    var cur = STATE.readUnits[STATE.readUnits.length - 1] || 'L1_Core';
    var activeBtn = document.querySelector('#tree-l2-row .tree-l2-btn.active');
    if (activeBtn && activeBtn.getAttribute('data-sub')) {
      cur = activeBtn.getAttribute('data-sub');
    }
    var idx = SUB_TOPIC_ORDER.indexOf(cur);
    if (idx === -1) idx = 0;
    var nextIdx = (idx + delta + SUB_TOPIC_ORDER.length) % SUB_TOPIC_ORDER.length;
    if (typeof window.selectSubTopic === 'function') {
      window.selectSubTopic(SUB_TOPIC_ORDER[nextIdx]);
    }
  }

  // ==================== 20. Single Parent Event Delegation + Keyboard Shortcuts ====================

  function bindGlobalEvents() {
    var gearSearchTimer = null;
    var glossSearchTimer = null;

    document.addEventListener('click', function (ev) {
      touchApiKeyActivity();
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-ux-act]') : null;
      if (!btn) return;
      var act = btn.getAttribute('data-ux-act');

      if (act === 'open-gear') {
        openGearModal();
      } else if (act === 'close-gear') {
        closeGearModal();
      } else if (act === 'dismiss-error-banner') {
        var slot = document.getElementById('ux-global-error-slot');
        if (slot) slot.innerHTML = '';
      } else if (act === 'set-reading-mode') {
        STATE.readingMode = btn.getAttribute('data-mode') === 'full' ? 'full' : 'compact';
        applyReadingMode();
        saveLocalUxState();
      } else if (act === 'save-api-key') {
        var inp = document.getElementById('ux-gemini-key-input');
        var val = inp ? inp.value.trim() : '';
        if (val) {
          try { localStorage.setItem(API_KEY_STORAGE, val); } catch (e) {}
          STATE.apiKeyLocked = false;
          STATE.apiKeyLastActive = Date.now();
          inp.value = '';
          updateApiKeyStatusUi();
          showToast('🔐 金鑰已安全存於本機，15 分鐘無操作自動上鎖');
        }
      } else if (act === 'burn-api-key') {
        burnGeminiApiKey();
      } else if (act === 'save-gas-sync') {
        var gInp = document.getElementById('ux-gas-url-input');
        if (gInp) {
          try { localStorage.setItem('ipmvp_gas_sync_url', gInp.value.trim()); } catch (e) {}
        }
        syncWithGas();
      } else if (act === 'clear-idb') {
        idbClearAll().then(function () {
          showToast('🧹 已清除 IndexedDB 離線快取並重置版本戳');
        });
      } else if (act === 'select-utility') {
        var sKey = btn.getAttribute('data-sys') || 'chiller';
        if (typeof window.renderSysDiagram === 'function') window.renderSysDiagram(sKey);
        else renderFiveUtilitiesPanel(sKey);
      } else if (act === 'toggle-scen-story') {
        var tsKey = btn.getAttribute('data-sys') || STATE.activeUtility;
        STATE.scenarioExpanded[tsKey] = !STATE.scenarioExpanded[tsKey];
        renderFiveUtilitiesPanel(tsKey);
      } else if (act === 'jump-calc') {
        var targetSys = btn.getAttribute('data-sys') || 'chiller';
        if (typeof window.selectSubTopic === 'function') window.selectSubTopic('L2_Sys');
        if (typeof window.renderSysDiagram === 'function') window.renderSysDiagram(targetSys);
        else renderFiveUtilitiesPanel(targetSys);
        setTimeout(function () {
          var box = document.getElementById('ux-calc-engine-box');
          if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      } else if (act === 'scroll-to-calc') {
        var cBox = document.getElementById('ux-calc-engine-box');
        if (cBox && cBox.scrollIntoView) cBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (act === 'calc-mode') {
        var cs = btn.getAttribute('data-sys') || STATE.activeUtility;
        var cm = btn.getAttribute('data-mode') || 'practice';
        ensureUtilityState(cs);
        STATE.calcMachines[cs] = calcStepSetMode(STATE.calcMachines[cs], cm);
        renderFiveUtilitiesPanel(cs);
      } else if (act === 'calc-next') {
        var cn = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(cn);
        STATE.calcMachines[cn] = calcStepNext(STATE.calcMachines[cn]);
        renderFiveUtilitiesPanel(cn);
      } else if (act === 'calc-expand') {
        var ce = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(ce);
        STATE.calcMachines[ce] = calcStepExpandAll(STATE.calcMachines[ce]);
        renderFiveUtilitiesPanel(ce);
      } else if (act === 'calc-reset') {
        var cr = btn.getAttribute('data-sys') || STATE.activeUtility;
        ensureUtilityState(cr);
        STATE.calcMachines[cr] = calcStepReset(STATE.calcMachines[cr]);
        renderFiveUtilitiesPanel(cr);
      } else if (act === 'calc-whatif') {
        var cw = btn.getAttribute('data-sys') || STATE.activeUtility;
        STATE.calcVariants[cw] = generateWhatIfVariant(cw, Date.now());
        STATE.calcMachines[cw] = createCalcStepStateMachine(5, 'practice');
        renderFiveUtilitiesPanel(cw);
        showToast('🎲 已重新產生本地規則 What-If 變形題（零 API 呼叫）！');
      } else if (act === 'answer-scen') {
        var aSys = btn.getAttribute('data-sys') || STATE.activeUtility;
        var qi = Number(btn.getAttribute('data-qi') || 0);
        var ansL = btn.getAttribute('data-ans') || 'A';
        var sq = FIVE_UTILITIES_DATA[aSys].scenario.questions[qi];
        if (!sq) return;
        var qKey = aSys + '_q' + qi;
        STATE.scenarioAnswers[qKey] = ansL;
        var isOk = ansL === sq.ans;
        recordGlobalStat(qKey, 'L2_Sys', isOk, { q: sq.q, unit: 'L2_Sys' });
        if (!isOk) {
          STATE.calcMachines[aSys] = calcStepSetMode(STATE.calcMachines[aSys] || createCalcStepStateMachine(5), 'wrong');
          speakWrongAnswerCue('正確答案 ' + sq.ans, sq.radar, sq.rightBasis);
        }
        renderFiveUtilitiesPanel(aSys);
      } else if (act === 'gloss-cat') {
        STATE.glossaryCategory = btn.getAttribute('data-cat') || 'ALL';
        var pills = document.querySelectorAll('#ux-gloss-pills .ux-gloss-pill');
        for (var pi = 0; pi < pills.length; pi++) {
          pills[pi].classList.toggle('active', pills[pi].getAttribute('data-cat') === STATE.glossaryCategory);
        }
        applyInstantGlossaryFilter();
      } else if (act === 'toggle-gloss-mask') {
        STATE.glossaryMaskMode = !STATE.glossaryMaskMode;
        applyGlossaryMaskState();
      } else if (act === 'reveal-gloss-def') {
        if (btn.classList.contains('is-masked')) {
          btn.classList.toggle('is-revealed');
        }
      } else if (act === 'mvcalc-opt') {
        STATE.mvCalc.option = btn.getAttribute('data-opt') || 'Option B';
        renderMvCalculatorWidget();
      } else if (act === 'mvcalc-toggle-ef') {
        STATE.mvCalc.efLocked = !STATE.mvCalc.efLocked;
        renderMvCalculatorWidget();
      } else if (act === 'mvcalc-reset-ef') {
        STATE.mvCalc.ef = OFFICIAL_EF_DEFAULT;
        STATE.mvCalc.efLocked = true;
        renderMvCalculatorWidget();
        showToast('↺ 已還原官方電力排碳係數 🔒 0.494 kgCO₂e/kWh');
      } else if (act === 'mvcalc-demo-500k') {
        STATE.mvCalc.baseKwh = 1250000;
        STATE.mvCalc.raKwh = 50000;
        STATE.mvCalc.nraKwh = -20000;
        STATE.mvCalc.repKwh = 780000;
        renderMvCalculatorWidget();
      } else if (act === 'mvcalc-copy-md') {
        var mdCalc = copyCalcMarkdown(STATE.mvCalc);
        copyToClipboard(mdCalc, '📋 已複製 M&V 計算過程 Markdown！');
      } else if (act === 'open-statute') {
        openStatutePopover(btn.getAttribute('data-statute'));
      } else if (act === 'close-statute') {
        closeStatutePopover();
      } else if (act === 'open-clone') {
        openCloneQuestionForUtility(btn.getAttribute('data-sys') || STATE.activeUtility);
      } else if (act === 'open-drawer-unit') {
        openUnitMicroQuiz(btn.getAttribute('data-unit') || 'L1_Core');
      } else if (act === 'close-drawer') {
        closeSlideOverQuiz();
      } else if (act === 'drawer-pick') {
        var dItem = STATE.drawer.items[STATE.drawer.idx];
        if (!dItem) return;
        var chosenL = btn.getAttribute('data-ans');
        STATE.drawer.answers[dItem.id] = chosenL;
        var okD = chosenL === dItem.ans;
        recordGlobalStat(dItem.id, dItem.unit, okD, { q: dItem.q, unit: dItem.unit });
        if (!okD) {
          speakWrongAnswerCue('正確答案 ' + dItem.ans, dItem.radar, String(dItem.exp || '').slice(0, 140));
        }
        renderSlideOverDrawer();
      } else if (act === 'drawer-prev') {
        if (STATE.drawer.idx > 0) { STATE.drawer.idx -= 1; renderSlideOverDrawer(); }
      } else if (act === 'drawer-next') {
        if (STATE.drawer.idx < STATE.drawer.items.length - 1) { STATE.drawer.idx += 1; renderSlideOverDrawer(); }
      } else if (act === 'start-sprint30') {
        startPreExamSprint30();
      } else if (act === 'open-sr-pool') {
        openSpacedRepetitionReview();
      } else if (act === 'tag-reason') {
        var rQid = btn.getAttribute('data-qid');
        var reason = btn.getAttribute('data-reason');
        if (rQid) {
          if (!STATE.srPool[rQid]) STATE.srPool[rQid] = scheduleSpacedRepetition(null, false, Date.now());
          STATE.srPool[rQid].reasonTag = reason;
          saveLocalUxState();
          if (STATE.drawer.open) renderSlideOverDrawer();
          else renderFiveUtilitiesPanel(STATE.activeUtility);
          showToast('🏷️ 已標記錯因：' + reason);
        }
      } else if (act === 'export-md-card') {
        var md = formatObsidianMarkdown({
          title: btn.getAttribute('data-title') || 'IPMVP 考點筆記',
          unit: btn.getAttribute('data-unit') || 'IPMVP',
          radar: btn.getAttribute('data-radar') || '',
          wrongSide: btn.getAttribute('data-wrong') || '',
          rightSide: btn.getAttribute('data-basis') || ''
        });
        copyToClipboard(md, '📋 已複製 Obsidian 7-主題/5-層級 YAML Markdown！');
      } else if (act === 'speak-clean') {
        speakPure(btn.getAttribute('data-text') || '');
      } else if (act === 'close-brake') {
        var br = document.getElementById('ux-brake-toast');
        if (br) { clearInterval(br._timer); br.classList.remove('open'); }
      } else if (act === 'gear-pg') {
        var np = Number(btn.getAttribute('data-pg') || 1);
        STATE.gearSearch.page = Math.max(1, np);
        renderGearSearchResults();
      } else if (act === 'open-single-q') {
        var targetId = btn.getAttribute('data-qid');
        var foundQ = getQuestionPoolAll().find(function (x) { return x.id === targetId; });
        closeGearModal();
        if (foundQ) openSlideOverQuiz('🔎 搜尋直達練習', [foundQ], false);
      } else if (act === 'mob-prev') {
        navigateAdjacentSubTopic(-1);
      } else if (act === 'mob-next') {
        navigateAdjacentSubTopic(1);
      } else if (act === 'mob-unlock') {
        ensureUtilityState(STATE.activeUtility);
        STATE.calcMachines[STATE.activeUtility] = calcStepNext(STATE.calcMachines[STATE.activeUtility]);
        renderFiveUtilitiesPanel(STATE.activeUtility);
        var cbox = document.getElementById('ux-calc-engine-box');
        if (cbox && cbox.offsetParent !== null) {
          cbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          showToast('🔓 已解鎖下一步（切至 L2_Sys 五大系統可檢視 5 步計算）');
        }
      } else if (act === 'mob-font') {
        STATE.fontLarge = !STATE.fontLarge;
        applyFontScale();
        saveLocalUxState();
      } else if (act === 'mob-quiz') {
        var actBtn = document.querySelector('#tree-l2-row .tree-l2-btn.active');
        var curSub = (actBtn && actBtn.getAttribute('data-sub')) || 'L1_Core';
        openUnitMicroQuiz(curSub);
      } else if (act === 'mob-copy-md') {
        var bc = document.getElementById('tree-breadcrumb');
        var curTitle = bc ? bc.textContent.trim() : 'IPMVP 實戰學習筆記';
        var uInfo = FIVE_UTILITIES_DATA[STATE.activeUtility];
        var mdQuick = formatObsidianMarkdown({
          title: curTitle,
          unit: STATE.activeUtility,
          radar: uInfo ? uInfo.conceptSummary : '',
          rightSide: uInfo ? uInfo.contrastRight : ''
        });
        copyToClipboard(mdQuick, '📋 已複製目前單元 Obsidian Markdown！');
      }
    });

    // 250ms debounced search (Gear Modal + Pure Local Instant Glossary Search) & live M&V calculator inputs
    document.addEventListener('input', function (ev) {
      touchApiKeyActivity();
      var t = ev.target;
      if (!t) return;
      if (t.id === 'ux-gear-search-input') {
        clearTimeout(gearSearchTimer);
        var valG = t.value;
        gearSearchTimer = setTimeout(function () {
          STATE.gearSearch.query = valG;
          STATE.gearSearch.page = 1;
          renderGearSearchResults();
        }, 250);
      } else if (t.id === 'ux-gloss-search-input') {
        clearTimeout(glossSearchTimer);
        var valGl = t.value;
        glossSearchTimer = setTimeout(function () {
          STATE.glossaryQuery = valGl;
          applyInstantGlossaryFilter();
        }, 250);
      } else if (t.id === 'ux-mvcalc-base') {
        STATE.mvCalc.baseKwh = parseFormattedNumber(t.value, 0);
        refreshMvCalcOutputsOnly();
      } else if (t.id === 'ux-mvcalc-ra') {
        STATE.mvCalc.raKwh = parseFormattedNumber(t.value, 0);
        refreshMvCalcOutputsOnly();
      } else if (t.id === 'ux-mvcalc-nra') {
        STATE.mvCalc.nraKwh = parseFormattedNumber(t.value, 0);
        refreshMvCalcOutputsOnly();
      } else if (t.id === 'ux-mvcalc-rep') {
        STATE.mvCalc.repKwh = parseFormattedNumber(t.value, 0);
        refreshMvCalcOutputsOnly();
      } else if (t.id === 'ux-mvcalc-ef' && !STATE.mvCalc.efLocked) {
        STATE.mvCalc.ef = Math.max(0, parseFormattedNumber(t.value, OFFICIAL_EF_DEFAULT));
        refreshMvCalcOutputsOnly();
      }
    });

    // Auto-format thousands commas on calculator blur
    document.addEventListener('focusout', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.id === 'ux-mvcalc-base' || t.id === 'ux-mvcalc-ra' || t.id === 'ux-mvcalc-nra' || t.id === 'ux-mvcalc-rep') {
        t.value = formatThousands(parseFormattedNumber(t.value, 0));
      }
    });

    document.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'ux-audio-toggle') {
        setAudioModeEnabled(ev.target.checked);
        showToast(ev.target.checked ? '🔊 錯題自動語音提示：已開啟' : '🔇 錯題自動語音提示：已關閉');
      }
    });

    // Laptop keyboard shortcuts: ArrowLeft/Right, Space (unlock step), 1-4 (quiz option)
    document.addEventListener('keydown', function (ev) {
      touchApiKeyActivity();
      var tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (ev.key === 'Escape') {
        closeGearModal();
        closeSlideOverQuiz();
        closeStatutePopover();
        return;
      }

      if (STATE.drawer.open && ['1', '2', '3', '4'].indexOf(ev.key) !== -1) {
        var L = ['A', 'B', 'C', 'D'][Number(ev.key) - 1];
        var pickBtn = document.querySelector('#ux-drawer-body [data-ux-act="drawer-pick"][data-ans="' + L + '"]');
        if (pickBtn) { ev.preventDefault(); pickBtn.click(); }
        return;
      }

      if (!STATE.drawer.open && ev.key === 'ArrowLeft') {
        ev.preventDefault();
        navigateAdjacentSubTopic(-1);
      } else if (!STATE.drawer.open && ev.key === 'ArrowRight') {
        ev.preventDefault();
        navigateAdjacentSubTopic(1);
      } else if (!STATE.drawer.open && ev.code === 'Space') {
        var calcBox = document.getElementById('ux-calc-engine-box');
        if (calcBox && calcBox.offsetParent !== null && tag !== 'BUTTON') {
          ev.preventDefault();
          ensureUtilityState(STATE.activeUtility);
          STATE.calcMachines[STATE.activeUtility] = calcStepNext(STATE.calcMachines[STATE.activeUtility]);
          renderFiveUtilitiesPanel(STATE.activeUtility);
        }
      }
    });
  }

  // ==================== 21. Bootstrap ====================

  function boot() {
    installGlobalErrorBoundary();
    loadLocalUxState();
    applyReadingMode();
    applyFontScale();
    hookExistingFunctionsSafely();
    renderConditionMatrixSection();
    renderFiveUtilitiesPanel('chiller');
    renderMvCalculatorWidget();
    renderInstantGlossaryOnce();
    updateMicroDashboard();
    updateApiKeyStatusUi();
    bindGlobalEvents();
    initOfflineAndNotices();
    scheduleIdlePrefetch();

    // Check API key idle auto-lock every 30s
    STATE.apiKeyTimerId = setInterval(checkApiKeyIdleLock, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
