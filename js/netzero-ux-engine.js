/* ============================================================================
 * netzero-ux-engine.js
 * iPAS 淨零碳規劃管理師中級平台 — UX 強化引擎（Zero-Build Vanilla ES6 / UMD）
 * - 單一真相源進度同步（左側章節抽屜進度條 + 頂部微儀表板 + localStorage + IndexedDB）
 * - 四大核心學習模組（主題觀念 / 法規四格卡 / 5步計算引擎+What-If本地出題 / 工廠情境3連題）
 * - XSS-Safe TreeWalker + DocumentFragment 語意標註與雙向跨卡錨點
 * - 考官視角（3秒破題雷達、五大誘答陷阱標籤、紅綠對比卡、原地法條 Popover、30秒連錯煞車）
 * - 艾賓浩斯重測池（1/3/7/21天，連對2次解除紅燈）、考前10分鐘30題衝刺、Obsidian MD 複製
 * - API Key 15分鐘閒置自動鎖定與一鍵銷毀、3秒逾時純離線降級、GAS 聯集累加+LWW合併
 * ============================================================================ */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.NetZeroUXEngine = api;
    root.NetZeroUX = api;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function (rootObj) {
  'use strict';

  // ==================== 1. CONSTANTS & FALLBACK OFFICIAL DATES ====================
  const DB_NAME = 'NetZeroOfflineDB';
  const DB_VERSION = 1;
  const API_KEY_STORAGE = 'gemini_api_key';
  const READING_MODE_STORAGE = 'nz_reading_mode';
  const FONT_SIZE_STORAGE = 'nz_font_size';
  const UX_META_STORAGE = 'nz_ux_meta_v1';
  const IDLE_LOCK_MS = 15 * 60 * 1000; // 15 minutes
  const OFFLINE_TIMEOUT_MS = 3000;     // 3 seconds auto-fallback to Pure Offline Mode
  const EBBINGHAUS_DAYS = [1, 3, 7, 21];

  const DEFAULT_EXAM_SCHEDULE = {
    year_roc: 115,
    sessions: [
      {
        name: '115 年第 1 次 iPAS 淨零碳規劃管理師（中級）能力鑑定',
        registration_deadline: '2026-04-15',
        exam_date: '2026-05-16',
        source: '經濟部產業發展署 iPAS 官方預排考期（內建離線備援）'
      },
      {
        name: '115 年第 2 次 iPAS 淨零碳規劃管理師（中級）能力鑑定',
        registration_deadline: '2026-10-08',
        exam_date: '2026-11-14',
        source: '經濟部產業發展署 iPAS 官方預排考期（內建離線備援）'
      },
      {
        name: '116 年第 1 次 iPAS 淨零碳規劃管理師（中級）能力鑑定（預估）',
        registration_deadline: '2027-04-15',
        exam_date: '2027-05-15',
        source: '經濟部產業發展署 iPAS 年度預估考期（內建離線備援）'
      }
    ]
  };

  const TRAP_TAGS = {
    STATUTE_MIX: '【法規張冠李戴】',
    UNIT_FACTOR: '【單位與係數換算陷阱】',
    THRESHOLD: '【門檻邊界誤判】',
    NEGATION: '【否定詞與例外漏看】',
    BASELINE: '【基線調整條件誤用】'
  };

  const QUICK_ERROR_TAGS = ['看漏否定詞', '單位換算錯', '門檻混淆', '觀念陌生'];

  const STEP_META = [
    { idx: 1, key: 'step1', title: 'Step 1：已知參數', cls: 'nz-step-1' },
    { idx: 2, key: 'step2', title: 'Step 2：公式代入', cls: 'nz-step-2' },
    { idx: 3, key: 'step3', title: 'Step 3：逐步拆解', cls: 'nz-step-3' },
    { idx: 4, key: 'step4', title: 'Step 4：單位檢核', cls: 'nz-step-4' },
    { idx: 5, key: 'step5', title: 'Step 5：易錯陷阱提醒', cls: 'nz-step-5' }
  ];

  // ==================== 2. SAFE HTML, CRASH-PROOF & PURE v1.0 UTILITIES ====================
  function escHtml(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function safeGet(obj, path, fallback) {
    const fb = arguments.length >= 3 ? fallback : '尚無資料';
    if (obj === null || obj === undefined) return fb;
    if (path === null || path === undefined || path === '') return fb;
    const keys = Array.isArray(path)
      ? path
      : String(path).replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean);
    let cur = obj;
    for (let i = 0; i < keys.length; i++) {
      if (cur === null || cur === undefined || typeof cur !== 'object') return fb;
      cur = cur[keys[i]];
    }
    if (cur === undefined || cur === null || cur === '') return fb;
    return cur;
  }

  function parseNumericInput(val, fallback) {
    const fb = typeof fallback === 'number' && isFinite(fallback) ? fallback : 0;
    if (val === null || val === undefined || val === '') return fb;
    const cleaned = String(val).replace(/,/g, '').trim();
    if (!cleaned) return fb;
    const n = Number(cleaned);
    return isFinite(n) ? n : fb;
  }

  function formatThousands(val) {
    if (val === null || val === undefined || val === '') return '';
    const raw = String(val).replace(/,/g, '').trim();
    if (!raw) return '';
    if (!/^-?\d*(?:\.\d*)?$/.test(raw) || raw === '-' || raw === '.') {
      const n = Number(raw);
      if (!isFinite(n)) return '';
      return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
    }
    const neg = raw.startsWith('-');
    const unsigned = neg ? raw.slice(1) : raw;
    const parts = unsigned.split('.');
    const intPart = parts[0] ? parts[0].replace(/^0+(?=\d)/, '') : '0';
    const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const decPart = parts.length > 1 ? '.' + parts[1] : '';
    return (neg ? '-' : '') + withCommas + decPart;
  }

  function paginateItems(items, page, pageSize) {
    const arr = Array.isArray(items) ? items : [];
    const ps = Math.max(1, Math.floor(Number(pageSize) || 20));
    const totalItems = arr.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / ps));
    const safePage = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
    const start = (safePage - 1) * ps;
    const slice = arr.slice(start, start + ps);
    return {
      items: slice,
      page: safePage,
      pageSize: ps,
      totalItems: totalItems,
      totalPages: totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages
    };
  }

  function copyCalcMarkdown(calcState) {
    const st = (calcState && typeof calcState === 'object') ? calcState : {};
    const title = safeGet(st, 'title', '淨零實務計算過程');
    const formula = safeGet(st, 'formula', '排放量 = 活動數據 × 排放係數 ÷ 1,000');
    const trapTip = safeGet(st, 'trapTip', '請確認單位換算（kg → t 須除以 1,000）與官方最新公告係數。');
    const lines = [
      `### 📊 ${title}`,
      ''
    ];
    if (st.inputs && typeof st.inputs === 'object') {
      lines.push('#### 1. 輸入參數');
      Object.keys(st.inputs).forEach(function (k) {
        lines.push(`- **${k}**：\`${st.inputs[k]}\``);
      });
      lines.push('');
    }
    lines.push('#### 2. 計算公式');
    lines.push(`- \`${formula}\``);
    lines.push('');
    if (Array.isArray(st.steps) && st.steps.length > 0) {
      lines.push('#### 3. 計算步驟');
      st.steps.forEach(function (s, idx) {
        lines.push(`${idx + 1}. ${String(s)}`);
      });
      lines.push('');
    }
    lines.push('#### 4. 計算結果');
    if (st.results && typeof st.results === 'object') {
      Object.keys(st.results).forEach(function (rk) {
        lines.push(`- **${rk}**：**${st.results[rk]}**`);
      });
    } else {
      lines.push(`- **結果**：**${safeGet(st, 'result', '尚無資料')}**`);
    }
    lines.push('');
    lines.push(`> ⚠️ **本題型考官陷阱提示**：${trapTip}`);
    return lines.join('\n');
  }

  function copyCalcMarkdownToClipboard(calcState) {
    const md = copyCalcMarkdown(calcState);
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(md).then(function () {
        callAppToast('已複製計算過程 Markdown（含公式與考官陷阱提示）！');
      }).catch(function () {
        fallbackCopyText(md, '計算過程');
      });
    } else if (typeof document !== 'undefined') {
      fallbackCopyText(md, '計算過程');
    }
    return md;
  }

  let globalErrorBoundaryInstalled = false;
  function showGlobalErrorNotice(message, detail) {
    if (typeof document === 'undefined') return;
    const banner = document.getElementById('nzGlobalErrorBanner');
    if (!banner) return;
    const safeMsg = escHtml(message || '偵測到資料或網路異常，已自動切換為安全離線降級模式。');
    const safeDet = detail ? `<div class="nz-err-detail">${escHtml(String(detail).slice(0, 180))}</div>` : '';
    banner.innerHTML = `
      <div class="nz-err-inner" role="alert">
        <div class="nz-err-body">
          <strong>🛡️ 安全防護提示：</strong>${safeMsg}${safeDet}
        </div>
        <div class="nz-err-actions">
          <button type="button" data-nz-action="retry-render" class="nz-mini-btn nz-mini-btn-teal">🔄 重新載入畫面</button>
          <button type="button" data-nz-action="dismiss-error-banner" class="nz-mini-btn nz-mini-btn-slate">關閉</button>
        </div>
      </div>
    `;
    banner.classList.remove('hidden');
  }

  function safeRender(fn, container, fallbackLabel) {
    try {
      return fn();
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err || '未知渲染異常');
      if (typeof console !== 'undefined' && console.error) {
        console.error('[NetZeroUX safeRender]', fallbackLabel || '', err);
      }
      if (container && typeof container === 'object' && 'innerHTML' in container) {
        container.innerHTML = `
          <div class="nz-err-inline" role="alert">
            <div class="nz-err-title">⚠️ ${escHtml(fallbackLabel || '區塊渲染異常')}（已啟動錯誤隔離保護）</div>
            <p class="nz-err-msg">系統偵測到不完整資料或離線異常：${escHtml(msg)}。其餘學習功能不受影響。</p>
            <button type="button" data-nz-action="retry-render" class="nz-mini-btn nz-mini-btn-teal">🔄 嘗試恢復區塊</button>
          </div>
        `;
      } else {
        showGlobalErrorNotice('區塊載入遇到異常，已隔離錯誤以防白屏。', msg);
      }
      return null;
    }
  }

  function installGlobalErrorBoundary() {
    if (globalErrorBoundaryInstalled || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return false;
    }
    globalErrorBoundaryInstalled = true;
    window.addEventListener('error', function (ev) {
      const msg = (ev && ev.message) || (ev && ev.error && ev.error.message) || '腳本執行異常';
      showGlobalErrorNotice('系統已攔截異常並維持離線可用狀態（零白屏保護）。', msg);
    });
    window.addEventListener('unhandledrejection', function (ev) {
      const reason = ev && ev.reason;
      const msg = (reason && reason.message) ? reason.message : String(reason || '非同步連線逾時或 HTTP 錯誤');
      if (ev && typeof ev.preventDefault === 'function') {
        try { ev.preventDefault(); } catch (e) {}
      }
      showGlobalErrorNotice('雲端背景同步失敗或逾時，已自動降級為本機離線資料。', msg);
    });
    return true;
  }

  // ==================== 2B. TRIPLE-LAYER CRASH-PROOF LOADING ====================
  // Order: 1. IndexedDB local cache (0ms) -> 2. Background GAS sync (3s AbortController timeout) -> 3. Static repo JSON/CSV fallback
  function isValidLoadedPayload(val) {
    if (val === null || val === undefined) return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return Object.keys(val).length > 0;
    return Boolean(val);
  }

  async function loadWithTripleFallback(options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const readCache = typeof opts.readCache === 'function' ? opts.readCache : null;
    const fetchGas = typeof opts.fetchGas === 'function' ? opts.fetchGas : null;
    const readStatic = typeof opts.readStatic === 'function' ? opts.readStatic : null;
    const onCacheHit = typeof opts.onCacheHit === 'function' ? opts.onCacheHit : null;
    const timeoutMs = Math.max(10, Number(opts.timeoutMs) || OFFLINE_TIMEOUT_MS);

    const errors = [];
    let cacheData = null;

    // Layer 1: IndexedDB local cache (0ms instant read)
    if (readCache) {
      try {
        const cached = await readCache();
        if (isValidLoadedPayload(cached)) {
          cacheData = cached;
          if (onCacheHit) {
            try { onCacheHit(cacheData); } catch (cbErr) {}
          }
        }
      } catch (e1) {
        errors.push({ layer: 'cache', message: (e1 && e1.message) || String(e1) });
      }
    }

    // Layer 2: Background GAS sync (3s AbortController timeout, handles HTTP 500 & network errors safely)
    if (fetchGas) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timerId = null;
      let timedOut = false;
      try {
        const gasPromise = Promise.resolve().then(function () {
          return fetchGas(controller ? controller.signal : undefined);
        }).then(async function (res) {
          if (res && typeof res === 'object' && typeof res.ok === 'boolean') {
            if (!res.ok) {
              throw new Error('HTTP ' + (res.status || 500));
            }
            if (typeof res.json === 'function') {
              return await res.json();
            }
          }
          return res;
        });

        const timeoutPromise = new Promise(function (_, reject) {
          timerId = setTimeout(function () {
            timedOut = true;
            if (controller) {
              try { controller.abort(); } catch (ae) {}
            }
            reject(new Error('GAS_TIMEOUT_' + timeoutMs + 'MS'));
          }, timeoutMs);
        });

        const gasData = await Promise.race([gasPromise, timeoutPromise]);
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        if (isValidLoadedPayload(gasData)) {
          let finalData = gasData;
          if (
            cacheData && typeof cacheData === 'object' && !Array.isArray(cacheData) &&
            typeof gasData === 'object' && !Array.isArray(gasData) &&
            (Array.isArray(cacheData.completedModules) || cacheData.srsMap || Array.isArray(gasData.completedModules) || gasData.srsMap)
          ) {
            finalData = mergeGasProgress(cacheData, gasData);
          }
          return {
            ok: true,
            source: 'gas',
            data: finalData,
            cachedData: cacheData,
            fallbackUsed: false,
            timedOut: false,
            errors: errors
          };
        }
        errors.push({ layer: 'gas', message: 'EMPTY_GAS_PAYLOAD' });
      } catch (e2) {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        errors.push({ layer: 'gas', message: (e2 && e2.message) || String(e2), timedOut: timedOut });
      }
    }

    // If GAS failed/timed out, prefer Layer 1 cache if valid
    if (isValidLoadedPayload(cacheData)) {
      return {
        ok: true,
        source: 'cache',
        data: cacheData,
        cachedData: cacheData,
        fallbackUsed: true,
        errors: errors
      };
    }

    // Layer 3: Static repo JSON/CSV fallback
    if (readStatic) {
      try {
        const staticData = await readStatic();
        if (isValidLoadedPayload(staticData)) {
          return {
            ok: true,
            source: 'static',
            data: staticData,
            cachedData: null,
            fallbackUsed: true,
            errors: errors
          };
        }
        errors.push({ layer: 'static', message: 'EMPTY_STATIC_PAYLOAD' });
      } catch (e3) {
        errors.push({ layer: 'static', message: (e3 && e3.message) || String(e3) });
      }
    }

    return {
      ok: false,
      source: 'none',
      data: null,
      cachedData: null,
      fallbackUsed: true,
      errors: errors
    };
  }

  function parseDateSafe(str) {
    if (!str || typeof str !== 'string') return null;
    const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) {
      const d = new Date(str);
      return isNaN(d.getTime()) ? null : d;
    }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9, 0, 0);
  }

  function daysBetween(nowDate, targetDate) {
    if (!targetDate) return null;
    const start = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
    const end = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
    return Math.ceil((end - start) / 86400000);
  }

  // ==================== 3. OFFICIAL NOTICES PARSER (BOUNDARY AUDIT 1) ====================
  function parseOfficialNotices(raw, nowInput) {
    const now = nowInput instanceof Date && !isNaN(nowInput.getTime()) ? nowInput : new Date();
    const isObj = raw && typeof raw === 'object' && !Array.isArray(raw);
    const noticesArr = isObj && Array.isArray(raw.notices)
      ? raw.notices
      : (Array.isArray(raw) ? raw : []);

    let candidateSessions = [];
    if (isObj && raw.exam_schedule) {
      if (raw.exam_schedule.ipas_intermediate && Array.isArray(raw.exam_schedule.ipas_intermediate.sessions)) {
        candidateSessions = raw.exam_schedule.ipas_intermediate.sessions;
      } else if (raw.exam_schedule.ipas_intermediate && raw.exam_schedule.ipas_intermediate.exam_date) {
        candidateSessions = [raw.exam_schedule.ipas_intermediate];
      } else if (Array.isArray(raw.exam_schedule.sessions)) {
        candidateSessions = raw.exam_schedule.sessions;
      } else if (Array.isArray(raw.exam_schedule)) {
        candidateSessions = raw.exam_schedule;
      } else if (raw.exam_schedule.ipas && Array.isArray(raw.exam_schedule.ipas.sessions)) {
        candidateSessions = raw.exam_schedule.ipas.sessions;
      } else if (raw.exam_schedule.exam_date || raw.exam_schedule.next_exam_date) {
        candidateSessions = [{
          name: raw.exam_schedule.name || '115 年 iPAS 淨零碳規劃管理師（中級）',
          exam_date: raw.exam_schedule.exam_date || raw.exam_schedule.next_exam_date,
          registration_deadline: raw.exam_schedule.registration_deadline || raw.exam_schedule.reg_deadline || ''
        }];
      }
    }

    const validSessions = candidateSessions.filter(function (s) {
      return s && typeof s === 'object' && parseDateSafe(s.exam_date || s.examDate);
    });

    const usedFallback = validSessions.length === 0;
    const sessions = usedFallback ? DEFAULT_EXAM_SCHEDULE.sessions : validSessions;

    // Find next upcoming session relative to now; if all past, use last session
    let selected = sessions[sessions.length - 1];
    let bestDays = null;
    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      const ed = parseDateSafe(s.exam_date || s.examDate);
      const diff = daysBetween(now, ed);
      if (diff !== null && diff >= 0) {
        selected = s;
        bestDays = diff;
        break;
      }
    }
    if (bestDays === null && selected) {
      bestDays = daysBetween(now, parseDateSafe(selected.exam_date || selected.examDate));
    }

    const regDate = selected ? parseDateSafe(selected.registration_deadline || selected.reg_deadline || selected.registrationDeadline) : null;
    const daysToReg = regDate ? daysBetween(now, regDate) : null;

    // Extract flagged modules/tags for "⚠️ 法規已更新"
    const flaggedSet = new Set();
    if (isObj && Array.isArray(raw.flagged_question_tags)) {
      raw.flagged_question_tags.forEach(function (t) {
        if (t) flaggedSet.add(String(t).trim());
      });
    }
    noticesArr.forEach(function (n) {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n.affected_modules)) {
        n.affected_modules.forEach(function (m) { flaggedSet.add(String(m).toUpperCase()); });
      }
      if (Array.isArray(n.tags)) {
        n.tags.forEach(function (t) { flaggedSet.add(String(t)); });
      }
    });

    return {
      usedFallback: usedFallback,
      updatedAt: (isObj && raw.updated_at) ? String(raw.updated_at) : '',
      sessionName: selected ? String(selected.name || 'iPAS 淨零中級能力鑑定') : 'iPAS 淨零中級能力鑑定',
      examDate: selected ? String(selected.exam_date || selected.examDate || '') : '',
      regDeadline: selected ? String(selected.registration_deadline || selected.reg_deadline || selected.registrationDeadline || '') : '',
      daysToExam: bestDays,
      daysToReg: daysToReg,
      examWarn30: bestDays !== null && bestDays >= 0 && bestDays <= 30,
      regWarn30: daysToReg !== null && daysToReg >= 0 && daysToReg <= 30,
      regWarn7: daysToReg !== null && daysToReg >= 0 && daysToReg <= 7,
      flaggedTags: Array.from(flaggedSet),
      notices: noticesArr.slice(0, 20)
    };
  }

  // ==================== 4. 5-STEP CALCULATION STATE MACHINE (BOUNDARY AUDIT 4) ====================
  function createCalcState(mode) {
    const m = mode === 'review' ? 'review' : 'practice';
    return {
      mode: m,
      unlockedStep: m === 'review' ? 5 : 1,
      totalSteps: 5
    };
  }

  function unlockNextStep(calcState) {
    if (!calcState || typeof calcState !== 'object') return createCalcState('practice');
    const next = Math.min(calcState.totalSteps || 5, (Number(calcState.unlockedStep) || 1) + 1);
    return {
      mode: calcState.mode || 'practice',
      unlockedStep: next,
      totalSteps: calcState.totalSteps || 5
    };
  }

  function expandAllSteps(calcState) {
    return {
      mode: (calcState && calcState.mode) || 'practice',
      unlockedStep: (calcState && calcState.totalSteps) || 5,
      totalSteps: (calcState && calcState.totalSteps) || 5
    };
  }

  function resetSteps(calcState) {
    const m = (calcState && calcState.mode) || 'practice';
    return {
      mode: m,
      unlockedStep: m === 'review' ? 5 : 1,
      totalSteps: (calcState && calcState.totalSteps) || 5
    };
  }

  function setCalcMode(calcState, mode) {
    const nextMode = mode === 'review' ? 'review' : 'practice';
    return {
      mode: nextMode,
      unlockedStep: nextMode === 'review' ? 5 : 1,
      totalSteps: (calcState && calcState.totalSteps) || 5
    };
  }

  function formatProgressDots(unlockedStep, totalSteps) {
    const total = totalSteps || 5;
    const u = Math.max(0, Math.min(total, Number(unlockedStep) || 0));
    return '●'.repeat(u) + '○'.repeat(total - u);
  }

  function createCalcStateMachine(steps) {
    const stepList = Array.isArray(steps) && steps.length > 0
      ? steps.slice()
      : STEP_META.map(function (s) { return s.title; });
    const total = typeof steps === 'number' && steps > 0 ? Math.floor(steps) : stepList.length;
    let mode = 'practice';
    let unlockedStep = 1;

    function snapshot() {
      const visibleCount = mode === 'review' ? total : unlockedStep;
      return {
        mode: mode,
        unlockedStep: visibleCount,
        totalSteps: total,
        dots: formatProgressDots(visibleCount, total),
        visibleSteps: stepList.slice(0, visibleCount),
        isComplete: visibleCount >= total
      };
    }

    return {
      totalSteps: total,
      getState: snapshot,
      next: function () {
        unlockedStep = Math.min(total, unlockedStep + 1);
        return snapshot();
      },
      unlockNext: function () {
        unlockedStep = Math.min(total, unlockedStep + 1);
        return snapshot();
      },
      expandAll: function () {
        unlockedStep = total;
        return snapshot();
      },
      reset: function () {
        unlockedStep = mode === 'review' ? total : 1;
        return snapshot();
      },
      setMode: function (nextMode) {
        mode = nextMode === 'review' ? 'review' : 'practice';
        unlockedStep = mode === 'review' ? total : 1;
        return snapshot();
      },
      getVisibleSteps: function () {
        return snapshot().visibleSteps;
      },
      getDots: function () {
        return snapshot().dots;
      }
    };
  }

  // ==================== 5. LOCAL RULE-BASED WHAT-IF GENERATOR (ZERO API) ====================
  function pickItem(arr, seed) {
    if (typeof seed === 'number' && isFinite(seed)) {
      return arr[Math.abs(Math.floor(seed)) % arr.length];
    }
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function generateWhatIfProblem(unitId, seed) {
    const id = String(unitId || 'M01').toUpperCase();
    const s = typeof seed === 'number' ? seed : Math.floor(Math.random() * 10000);

    if (id === 'M01' || id === 'M06') {
      const kwh = pickItem([120000, 250000, 480000, 620000, 850000], s);
      const ef = pickItem([0.474, 0.494, 0.509], s + 1);
      const kg = kwh * ef;
      const tons = kg / 1000;
      return {
        template: 'electricity_scope2',
        title: `What-If 電力排碳量換算（係數 ${ef} kgCO₂e/度）`,
        prompt: `某製造工廠年度外購電力實測為 ${kwh.toLocaleString('zh-TW')} kWh，依能源署公告電力排碳係數 ${ef} kgCO₂e/度 計算，其範疇二位置基礎法年排放量為多少 tCO₂e？`,
        answerText: `${tons.toFixed(2)} tCO₂e`,
        steps: {
          step1: `活動數據（用電量）= ${kwh.toLocaleString('zh-TW')} kWh；電力排碳係數 EF = ${ef} kgCO₂e/度（1 度 = 1 kWh）。`,
          step2: `排放量 (tCO₂e) = 用電度數 (kWh) × EF (kgCO₂e/kWh) ÷ 1,000 = ${kwh.toLocaleString('zh-TW')} × ${ef} ÷ 1,000`,
          step3: `先算公斤當量：${kwh.toLocaleString('zh-TW')} × ${ef} = ${kg.toLocaleString('zh-TW', { maximumFractionDigits: 1 })} kgCO₂e；再除以 1,000 換算為公噸 = ${tons.toFixed(2)} tCO₂e。`,
          step4: `檢核單位：[kWh] × [kgCO₂e/kWh] = [kgCO₂e]，再 ÷ 1,000 [kg/t] ➔ 結果單位為 tCO₂e，數量級正確。`,
          step5: `【單位與係數換算陷阱】考官常將「忘記除以 1,000（誤選 ${kg.toFixed(0)} tCO₂e）」或誤用舊年度係數（0.509 vs 0.494 vs 0.474）設為誘答選項！`
        },
        cloneQuiz: {
          question: `【同考點本地加練】某廠年度用電量為 ${kwh.toLocaleString('zh-TW')} kWh，採用電力排碳係數 ${ef} kgCO₂e/kWh，其範疇二排放量約為多少 tCO₂e？`,
          options: {
            A: `${tons.toFixed(2)} tCO₂e`,
            B: `${(tons * 10).toFixed(1)} tCO₂e`,
            C: `${(kwh * (ef === 0.474 ? 0.509 : 0.474) / 1000).toFixed(2)} tCO₂e`,
            D: `${kg.toFixed(0)} tCO₂e`
          },
          answer: 'A',
          radar: ['外購電力', `EF=${ef}`, '÷1,000轉公噸'],
          traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
          explanation: `計算式：${kwh.toLocaleString('zh-TW')} × ${ef} ÷ 1,000 = ${tons.toFixed(2)} tCO₂e。`
        }
      };
    }

    if (id === 'M02') {
      const f1 = 60;
      const f2 = pickItem([42, 45, 48, 50, 54], s);
      const p1 = pickItem([25, 30, 40, 50, 75], s + 2);
      const ratio = f2 / f1;
      const p2 = p1 * Math.pow(ratio, 3);
      const savedKw = p1 - p2;
      const savePct = (savedKw / p1) * 100;
      const wrongLinear = p1 * ratio;
      const wrongSquare = p1 * Math.pow(ratio, 2);
      return {
        template: 'affinity_law',
        title: `What-If 泵浦變頻親和定律（${f1}Hz ➔ ${f2}Hz）`,
        prompt: `某廠離心式冰水泵原於 ${f1} Hz 滿載運轉，軸功率 P₁ = ${p1} kW。加裝變頻器將頻率調降至 ${f2} Hz，依親和定律其理論軸功率 P₂ 與節能率分別為何？`,
        answerText: `${p2.toFixed(2)} kW（節能 ${savePct.toFixed(1)}%）`,
        steps: {
          step1: `原頻率 f₁ = ${f1} Hz，降頻後 f₂ = ${f2} Hz，原軸功率 P₁ = ${p1} kW；轉速比 N₂/N₁ = f₂/f₁ = ${ratio.toFixed(3)}。`,
          step2: `親和定律功率公式：P₂ = P₁ × (f₂ / f₁)³ = ${p1} × (${f2} / ${f1})³`,
          step3: `計算三次方：(${ratio.toFixed(3)})³ = ${Math.pow(ratio, 3).toFixed(4)}；P₂ = ${p1} × ${Math.pow(ratio, 3).toFixed(4)} = ${p2.toFixed(2)} kW；節省功率 = ${savedKw.toFixed(2)} kW（節能 ${savePct.toFixed(1)}%）。`,
          step4: `檢核單位：頻率比 (Hz/Hz) 為無因次量，乘上 P₁ (kW) ➔ 輸出仍為 kW，且 P₂ < P₁ 合理。`,
          step5: `【單位與係數換算陷阱】考官必放「一次方流量誤算（${wrongLinear.toFixed(2)} kW）」與「二次方揚程誤算（${wrongSquare.toFixed(2)} kW）」作為誘答！`
        },
        cloneQuiz: {
          question: `【同考點本地加練】某離心水泵原以 ${f1} Hz 運轉耗電 ${p1} kW，變頻降至 ${f2} Hz 後，依親和定律理論功率約為多少 kW？`,
          options: {
            A: `${wrongLinear.toFixed(2)} kW`,
            B: `${p2.toFixed(2)} kW`,
            C: `${wrongSquare.toFixed(2)} kW`,
            D: `${savedKw.toFixed(2)} kW`
          },
          answer: 'B',
          radar: ['離心水泵變頻', '軸功率三次方', '(f₂/f₁)³'],
          traps: { A: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.NEGATION },
          explanation: `軸功率與轉速（頻率）三次方成正比：P₂ = ${p1} × (${f2}/${f1})³ = ${p2.toFixed(2)} kW。`
        }
      };
    }

    if (id === 'M03' || id === 'M10') {
      const inv = pickItem([100, 120, 150, 180, 240], s);
      const elecSave = pickItem([25, 30, 35, 45], s + 1);
      const co2 = pickItem([30, 40, 60, 80], s + 2);
      const cp = pickItem([1000, 1500, 2000], s + 3);
      const carbonWan = (co2 * cp) / 10000;
      const totalCf = elecSave + carbonWan;
      const ppBefore = inv / elecSave;
      const ppAfter = inv / totalCf;
      return {
        template: 'shadow_carbon_pp',
        title: `What-If 影子碳價與簡單回收期（碳價 ${cp} 元/噸）`,
        prompt: `某節能投資案期初投資 ${inv} 萬元，每年省電費 ${elecSave} 萬元並減碳 ${co2} tCO₂e。若企業內部導入每公噸 ${cp.toLocaleString('zh-TW')} 元之影子碳價，其納入碳價前後之簡單回收期分別為何？`,
        answerText: `原 ${ppBefore.toFixed(2)} 年 ➔ 含碳價 ${ppAfter.toFixed(2)} 年`,
        steps: {
          step1: `期初投資 I₀ = ${inv} 萬元；年省電費 = ${elecSave} 萬元/年；年減碳量 = ${co2} tCO₂e/年；影子碳價 = ${cp} 元/tCO₂e。`,
          step2: `年碳效益 (萬元) = 年減碳量 × 影子碳價 ÷ 10,000；簡單回收期 PP = I₀ ÷ 年總現金效益`,
          step3: `年碳效益 = ${co2} × ${cp} ÷ 10,000 = ${carbonWan.toFixed(2)} 萬元；含碳價總年效益 = ${elecSave} + ${carbonWan.toFixed(2)} = ${totalCf.toFixed(2)} 萬元；PP(前) = ${inv}/${elecSave} = ${ppBefore.toFixed(2)} 年；PP(後) = ${inv}/${totalCf.toFixed(2)} = ${ppAfter.toFixed(2)} 年。`,
          step4: `檢核單位：元轉換為「萬元」必須 ÷ 10,000；[萬元] ÷ [萬元/年] = [年]。`,
          step5: `【單位與係數換算陷阱】最常忘記把「元」換算成「萬元」，或誤把影子碳價當作成本扣除（正確應計為減碳效益以縮短回收期）。`
        },
        cloneQuiz: {
          question: `【同考點本地加練】期初投資 ${inv} 萬元、年省電費 ${elecSave} 萬元、年減碳 ${co2} tCO₂e，若內部影子碳價為 ${cp} 元/tCO₂e，含碳價效益之簡單回收期約為幾年？`,
          options: {
            A: `${ppBefore.toFixed(2)} 年`,
            B: `${ppAfter.toFixed(2)} 年`,
            C: `${(inv / Math.max(1, elecSave - carbonWan)).toFixed(2)} 年`,
            D: `${(totalCf / inv).toFixed(2)} 年`
          },
          answer: 'B',
          radar: ['影子碳價內部化', '元轉萬元÷10,000', 'PP=I₀÷年效益'],
          traps: { A: TRAP_TAGS.NEGATION, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
          explanation: `碳價年效益 = ${carbonWan.toFixed(2)} 萬元，總年效益 = ${totalCf.toFixed(2)} 萬元，PP = ${inv} ÷ ${totalCf.toFixed(2)} = ${ppAfter.toFixed(2)} 年。`
        }
      };
    }

    if (id === 'M04') {
      const baseFixed = pickItem([100000, 120000, 150000], s);
      const slope = pickItem([400, 450, 500], s + 1);
      const cdd = pickItem([240, 280, 300, 320], s + 2);
      const adjBase = baseFixed + slope * cdd;
      const actual = adjBase - pickItem([25000, 35000, 40000, 48000], s + 3);
      const savings = adjBase - actual;
      return {
        template: 'iso50001_enb',
        title: `What-If ISO 50001 迴歸基線調整（CDD=${cdd}）`,
        prompt: `某廠依 ISO 50001 與 IPMVP 選項 C 建立月用電基線迴歸式：E基準 = ${baseFixed.toLocaleString('zh-TW')} + ${slope} × CDD (kWh)。當月 CDD = ${cdd}，電表實測 ${actual.toLocaleString('zh-TW')} kWh，求調整後基線與節電量？`,
        answerText: `調整後基線 ${adjBase.toLocaleString('zh-TW')} kWh；節電 ${savings.toLocaleString('zh-TW')} kWh`,
        steps: {
          step1: `截距 a = ${baseFixed.toLocaleString('zh-TW')} kWh；斜率 b = ${slope} kWh/CDD；報告期冷房度日 CDD = ${cdd}；實測用電 E實測 = ${actual.toLocaleString('zh-TW')} kWh。`,
          step2: `調整後基線 E調整 = a + b × CDD；節電量 = E調整 - E實測`,
          step3: `E調整 = ${baseFixed.toLocaleString('zh-TW')} + (${slope} × ${cdd}) = ${adjBase.toLocaleString('zh-TW')} kWh；節電量 = ${adjBase.toLocaleString('zh-TW')} - ${actual.toLocaleString('zh-TW')} = ${savings.toLocaleString('zh-TW')} kWh。`,
          step4: `檢核單位：kWh + (kWh/CDD × CDD) = kWh；正值代表實際用電低於調整後基線（有節電）。`,
          step5: `【基線調整條件誤用】切勿拿未調整的截距 ${baseFixed.toLocaleString('zh-TW')} kWh 直接相減；外氣溫度屬於常規調整變數，不可與靜態因子混淆。`
        },
        cloneQuiz: {
          question: `【同考點本地加練】能源基線迴歸式為 E = ${baseFixed.toLocaleString('zh-TW')} + ${slope} × CDD，若報告期 CDD = ${cdd}、實測用電 ${actual.toLocaleString('zh-TW')} kWh，則節電量為何？`,
          options: {
            A: `${savings.toLocaleString('zh-TW')} kWh`,
            B: `${Math.abs(baseFixed - actual).toLocaleString('zh-TW')} kWh`,
            C: `${(slope * cdd).toLocaleString('zh-TW')} kWh`,
            D: `${adjBase.toLocaleString('zh-TW')} kWh`
          },
          answer: 'A',
          radar: ['常規調整 CDD', '調整後基線 - 實測', 'IPMVP 選項 C'],
          traps: { B: TRAP_TAGS.BASELINE, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.NEGATION },
          explanation: `調整後基線 = ${adjBase.toLocaleString('zh-TW')} kWh，節電量 = ${adjBase.toLocaleString('zh-TW')} - ${actual.toLocaleString('zh-TW')} = ${savings.toLocaleString('zh-TW')} kWh。`
        }
      };
    }

    if (id === 'M05') {
      const kw = pickItem([300, 500, 800, 1000], s);
      const cf = pickItem([13.5, 14.0, 14.5, 15.0], s + 1);
      const ef = pickItem([0.474, 0.494, 0.509], s + 2);
      const gen = kw * 8760 * (cf / 100);
      const trec = Math.floor(gen / 1000);
      const co2 = (gen * ef) / 1000;
      return {
        template: 'pv_capacity_factor',
        title: `What-If 太陽光電容量因數與 T-REC（${kw} kW / CF ${cf}%）`,
        prompt: `某廠屋頂建置 ${kw} kW 太陽光電，年平均容量因數 CF = ${cf}%，替代電力排碳係數為 ${ef} kgCO₂e/kWh。求全年預估發電量、可核發 T-REC 張數與年減碳量？`,
        answerText: `${Math.round(gen).toLocaleString('zh-TW')} kWh / ${trec} 張 T-REC / ${co2.toFixed(2)} tCO₂e`,
        steps: {
          step1: `裝置容量 = ${kw} kW；全年時數 = 8,760 h；容量因數 CF = ${cf}%（0.${String(cf).replace('.', '')}）；EF = ${ef} kgCO₂e/kWh。`,
          step2: `年發電量 = kW × 8,760 × (CF ÷ 100)；T-REC 張數 = ⌊年發電量 ÷ 1,000⌋；年減碳量 = 年發電量 × EF ÷ 1,000`,
          step3: `年發電量 = ${kw} × 8,760 × ${(cf / 100).toFixed(4)} = ${Math.round(gen).toLocaleString('zh-TW')} kWh；T-REC = ${trec} 張；減碳量 = ${Math.round(gen).toLocaleString('zh-TW')} × ${ef} ÷ 1,000 = ${co2.toFixed(2)} tCO₂e。`,
          step4: `檢核單位：kW × h = kWh；每 1,000 kWh (1 MWh) 核發 1 張 T-REC；kgCO₂e ÷ 1,000 = tCO₂e。`,
          step5: `【單位與係數換算陷阱】容量因數務必先除以 100（不可直乘 ${cf}），且 T-REC 係採無條件捨去滿 1,000 kWh 始核發 1 張。`
        },
        cloneQuiz: {
          question: `【同考點本地加練】屋頂建置 ${kw} kW 太陽光電，容量因數 ${cf}%（全年 8,760 小時），可核發之 T-REC 憑證約為多少張？`,
          options: {
            A: `${trec} 張`,
            B: `${Math.round(gen)} 張`,
            C: `${Math.floor(kw * 365 * (cf / 100))} 張`,
            D: `${trec * 10} 張`
          },
          answer: 'A',
          radar: ['容量因數 8,760h', '1張 T-REC = 1,000 kWh', '除以100與1,000'],
          traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
          explanation: `年發電量 = ${Math.round(gen).toLocaleString('zh-TW')} kWh，每 1,000 kWh 核發 1 張，共 ${trec} 張 T-REC。`
        }
      };
    }

    if (id === 'M07' || id === 'M08' || id === 'M12') {
      const emit = pickItem([55000, 65000, 85000, 125000], s);
      const exempt = 25000;
      const leak = pickItem([1.0, 0.2], s + 1);
      const rate = pickItem([300, 100, 50], s + 2);
      const rateLabel = rate === 300 ? '一般費率 300 元' : (rate === 100 ? '優惠費率 B 100 元' : '優惠費率 A 50 元');
      const taxable = (emit - exempt) * leak;
      const feeWan = (taxable * rate) / 10000;
      const wrongNoExempt = (emit * leak * rate) / 10000;
      return {
        template: 'taiwan_carbon_fee',
        title: `What-If 台灣碳費試算（${rateLabel} / 洩漏係數 ${leak}）`,
        prompt: `某應盤查登錄工廠年排放量為 ${emit.toLocaleString('zh-TW')} tCO₂e，扣除起徵免徵額 25,000 tCO₂e，高碳洩漏係數為 ${leak}，適用${rateLabel}/tCO₂e，請問應繳納碳費為何？`,
        answerText: `${feeWan.toLocaleString('zh-TW')} 萬元`,
        steps: {
          step1: `年排放量 E = ${emit.toLocaleString('zh-TW')} tCO₂e；免徵額 K = 25,000 tCO₂e；高碳洩漏係數 = ${leak}；適用費率 = ${rate} 元/tCO₂e。`,
          step2: `收費排放量 = (E - 25,000) × 高碳洩漏係數；應繳碳費 = 收費排放量 × 適用費率`,
          step3: `收費排放量 = (${emit.toLocaleString('zh-TW')} - 25,000) × ${leak} = ${taxable.toLocaleString('zh-TW')} tCO₂e；應繳碳費 = ${taxable.toLocaleString('zh-TW')} × ${rate} = ${(taxable * rate).toLocaleString('zh-TW')} 元 = ${feeWan.toLocaleString('zh-TW')} 萬元。`,
          step4: `檢核單位：[tCO₂e] × [元/tCO₂e] = [元]，÷ 10,000 = [萬元]。`,
          step5: `【門檻邊界誤判】未扣除 2.5 萬公噸免徵額會誤算出 ${wrongNoExempt.toLocaleString('zh-TW')} 萬元！注意：高碳洩漏事業（係數 0.2）不得再重複享 2.5 萬噸扣除之特別規定在實務上須以公告當期公式審題。`
        },
        cloneQuiz: {
          question: `【同考點本地加練】某廠年排放 ${emit.toLocaleString('zh-TW')} tCO₂e，扣除 25,000 tCO₂e 起徵門檻並乘上係數 ${leak}，依${rateLabel}計算，應繳碳費為多少萬元？`,
          options: {
            A: `${wrongNoExempt.toLocaleString('zh-TW')} 萬元`,
            B: `${feeWan.toLocaleString('zh-TW')} 萬元`,
            C: `${(feeWan * 3).toLocaleString('zh-TW')} 萬元`,
            D: `${((emit - exempt) * 300 / 10000).toLocaleString('zh-TW')} 萬元`
          },
          answer: 'B',
          radar: ['扣除 25,000 tCO₂e', `係數 ${leak}`, `${rateLabel}`],
          traps: { A: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
          explanation: `收費排放量 = (${emit.toLocaleString('zh-TW')} - 25,000) × ${leak} = ${taxable.toLocaleString('zh-TW')} tCO₂e，乘上 ${rate} 元 = ${feeWan.toLocaleString('zh-TW')} 萬元。`
        }
      };
    }

    // M09, M11: GWP / Refrigerant or Scope 3 spend-based
    const leakKg = pickItem([15, 25, 40, 60], s);
    const gwpObj = pickItem([
      { name: 'R-410A', gwp: 2088 },
      { name: 'R-134a', gwp: 1430 },
      { name: 'R-32', gwp: 675 },
      { name: 'SF₆', gwp: 23500 }
    ], s + 1);
    const kgCo2e = leakKg * gwpObj.gwp;
    const tCo2e = kgCo2e / 1000;
    return {
      template: 'gwp_fugitive',
      title: `What-If 逸散排放與 GWP 換算（${gwpObj.name} / GWP=${gwpObj.gwp}）`,
      prompt: `某廠空調系統年度補充冷媒 ${gwpObj.name} 共 ${leakKg} kg（視同逸散量），已知其 GWP 值為 ${gwpObj.gwp.toLocaleString('zh-TW')}，請問該項範疇一逸散排放量為多少 tCO₂e？`,
      answerText: `${tCo2e.toFixed(2)} tCO₂e`,
      steps: {
        step1: `活動數據（冷媒補充逸散量）= ${leakKg} kg；氣體種類 = ${gwpObj.name}；暖化潛勢 GWP = ${gwpObj.gwp.toLocaleString('zh-TW')} kgCO₂e/kg。`,
        step2: `排放量 (tCO₂e) = 逸散量 (kg) × GWP ÷ 1,000`,
        step3: `kgCO₂e = ${leakKg} × ${gwpObj.gwp.toLocaleString('zh-TW')} = ${kgCo2e.toLocaleString('zh-TW')} kgCO₂e；換算公噸 = ${kgCo2e.toLocaleString('zh-TW')} ÷ 1,000 = ${tCo2e.toFixed(2)} tCO₂e。`,
        step4: `檢核單位：[kg氣體] × [kgCO₂e/kg氣體] ÷ 1,000 [kg/t] = [tCO₂e]。`,
        step5: `【單位與係數換算陷阱】冷媒填充量常以 kg 給定，最後須 ÷ 1,000 轉為 tCO₂e；且冷媒逸散屬於「範疇一（類別 1）直接排放」，不可誤列為範疇二。`
      },
      cloneQuiz: {
        question: `【同考點本地加練】某廠年度補充 ${gwpObj.name} 冷媒 ${leakKg} kg（GWP = ${gwpObj.gwp.toLocaleString('zh-TW')}），此項範疇一逸散排放量約為多少 tCO₂e？`,
        options: {
          A: `${tCo2e.toFixed(2)} tCO₂e`,
          B: `${kgCo2e.toLocaleString('zh-TW')} tCO₂e`,
          C: `${(tCo2e / 10).toFixed(2)} tCO₂e`,
          D: `${(leakKg * 1000 / gwpObj.gwp).toFixed(2)} tCO₂e`
        },
        answer: 'A',
        radar: ['冷媒逸散=範疇一', `GWP=${gwpObj.gwp}`, '÷1,000轉tCO₂e'],
        traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
        explanation: `${leakKg} kg × ${gwpObj.gwp} ÷ 1,000 = ${tCo2e.toFixed(2)} tCO₂e。`
      }
    };
  }

  function generateWhatIfVariant(seedOrUnit, maybeSeed) {
    if (typeof seedOrUnit === 'string' && /^M\d{2}$/i.test(seedOrUnit.trim())) {
      return generateWhatIfProblem(seedOrUnit.trim().toUpperCase(), maybeSeed);
    }
    const numericSeed = typeof seedOrUnit === 'number' && isFinite(seedOrUnit)
      ? Math.abs(Math.floor(seedOrUnit))
      : Math.floor(Math.random() * 10000);
    const units = ['M01', 'M02', 'M03', 'M04', 'M05', 'M07', 'M09'];
    const pickedUnit = units[numericSeed % units.length];
    return generateWhatIfProblem(pickedUnit, numericSeed);
  }

  // ==================== 5B. TERMS INSTANT SEARCH GLOSSARY (ZERO API KEY, PRE-INDEXED) ====================
  const TERMS_GLOSSARY = [
    { id: 'T01', code: 'ISO 14064-1', term: '組織溫室氣體盤查', category: '盤查與邊界', oneLiner: '組織層級分六大類盤查碳排的國際標準', definition: 'ISO 14064-1:2018 將組織溫室氣體排放分為類別 1（直接）至類別 6（間接），台灣環境部預設採營運控制權法。', tags: '組織邊界 營運控制權 類別1-6' },
    { id: 'T02', code: 'ISO 14064-3', term: '溫室氣體查證與實質性', category: '盤查與邊界', oneLiner: '第三方查驗依據，實質性門檻多為5%', definition: '規範查證程序、合理保證與有限保證等級；環境部盤查查驗之實質性門檻為 5%，單一排放源低於 0.5% 可簡化。', tags: '查證 5% 實質性 合理保證' },
    { id: 'T03', code: '基準年重算', term: '基準年重算門檻 (3%)', category: '盤查與邊界', oneLiner: '結構或方法變動逾3%須重算，產能成長不算', definition: '因併購、剝離、燃料或方法學重大變更致排放變動達顯著門檻（實務常設 3%–5%）須重算基準年；純自然產能成長不得重算。', tags: '3% 重算 併購 燃料轉換' },
    { id: 'T04', code: 'GWP', term: '全球暖化潛勢', category: '盤查與邊界', oneLiner: '將各溫室氣體換算為CO₂當量的倍數', definition: '以 CO₂ 為 1，衡量特定期間（常用 100 年）各溫室氣體暖化效應倍數，例如冷媒 R-410A 約 2,088、SF₆ 約 23,500。', tags: '當量 冷媒 逸散 IPCC AR6' },
    { id: 'T05', code: '雙重報導', term: '範疇二位置法 vs 市場法', category: '盤查與邊界', oneLiner: '位置法用電網係數，市場法才扣綠電憑證', definition: 'GHG Protocol 要求外購電力須同時揭露位置基礎法（採國家電網平均係數如 0.494/0.474）與市場基礎法（認列 CPPA/T-REC）。', tags: 'Scope 2 Location Market T-REC' },
    { id: 'T06', code: '碳費2.5萬噸', term: '台灣碳費起徵門檻與費率', category: '碳費與法規', oneLiner: '年排2.5萬噸起徵，一般300、優惠B100/A50', definition: '依《氣候變遷因應法》第 28–29 條，年排達 2.5 萬 tCO₂e 之電力、燃氣與製造業須於 5 月底前申報繳費，提自主減量可享優惠費率。', tags: '25000 300元 100元 50元 自主減量' },
    { id: 'T07', code: '高碳洩漏0.2', term: '高碳洩漏排放調整係數', category: '碳費與法規', oneLiner: '經認定高碳洩漏首期享0.2係數但不扣2.5萬', definition: '面對國際貿易競爭之高碳洩漏風險事業（如鋼鐵、石化）提出自主減量核准後，首期排放調整係數為 0.2，但不得重複扣除 2.5 萬噸免徵額。', tags: '鋼鐵 石化 0.2 碳費' },
    { id: 'T08', code: '能源大用戶', term: '800 kW 節電與 5,000 kW 綠電義務', category: '碳費與法規', oneLiner: '逾800kW年節電1%；達5000kW設10%綠電', definition: '《能源管理法》規定契約容量逾 800 kW 須設能管員並年節電 ≥1%；《再生能源發展條例》規定達 5,000 kW 須設 10% 再生能源。', tags: '800kW 5000kW 能管員 用電大戶' },
    { id: 'T09', code: 'IFRS S1/S2', term: '永續與氣候相關財務揭露', category: '碳費與法規', oneLiner: '整合TCFD四大支柱，2026百億上市櫃首波適用', definition: '金管會藍圖規定資本額百億以上上市櫃 2026 年起首波適用 IFRS S1/S2，於年報揭露氣候實體與轉型財務衝擊。', tags: 'TCFD 金管會 2026 年報' },
    { id: 'T10', code: 'CBAM', term: '歐盟碳邊境調整機制', category: 'CBAM與供應鏈', oneLiner: '2026正式期管六大類，50噸豁免、預設加成', definition: '管制鋼鐵（含扣件）、鋁、水泥、化肥、電力、氫氣；單一進口商年進口逾 50 公噸納管，不交實測數據 2026–28 預設值加成 10%/20%/30%。', tags: '歐盟 50公噸 扣件 憑證' },
    { id: 'T11', code: 'SEEg', term: 'CBAM 單位產品內含排放強度', category: 'CBAM與供應鏈', oneLiner: '複雜貨物須加上前驅物內含排放算出SEEg', definition: 'CBAM 區分簡單貨物（僅製程直接/間接排放）與複雜貨物（如螺絲扣件，須將上游盤元鋼材前驅物內含排放一併計入 SEEg）。', tags: '簡單貨物 複雜貨物 前驅物 鋼鐵' },
    { id: 'T12', code: 'ISO 14067', term: '產品碳足跡 (PCF / CFP)', category: 'CBAM與供應鏈', oneLiner: '全生命週期量化產品碳排，嚴禁碳抵換歸零', definition: '依 LCA 量化產品搖籃到大門（B2B 宣告單位）或搖籃到墳墓（B2C 功能單位）碳排；明文禁止以碳抵換扣減 PCF 數值。', tags: 'LCA 搖籃到大門 宣告單位' },
    { id: 'T13', code: 'Scope 3', term: '範疇三 15 類價值鏈盤查', category: 'CBAM與供應鏈', oneLiner: '精度排序：供應商特定法 > 平均法 > 支出法', definition: '涵蓋上下游 15 類別（對應 ISO 14064-1 類別 3–6），優先盤查類別 1 購買商品，並由支出法逐步升級至供應商實測一級數據。', tags: '價值鏈 供應商 支出法 類別4' },
    { id: 'T14', code: 'IPMVP', term: '國際節能績效量測與驗證協定', category: '節能與IPMVP', oneLiner: 'A估計、B全測、C全廠逾10%、D校正模擬', definition: '節能量 = 基線能耗 − 報告期能耗 ± 常規調整（氣溫/產量）± 非常規調整（擴廠/改線等靜態因子變更）。', tags: '選項A 選項B 選項C 選項D ESCO' },
    { id: 'T15', code: 'ISO 50001', term: '能源管理系統 (SEU / EnB / EnPI)', category: '節能與IPMVP', oneLiner: '抓顯著耗能SEU、建迴歸基線EnB持續改善', definition: '以 PDCA 管理顯著能源使用（SEU），建立經相關變數（如 CDD、產量）正規化之能源基線 EnB 與績效指標 EnPI（R² 宜 ≥ 0.75）。', tags: 'SEU EnB EnPI CDD PDCA' },
    { id: 'T16', code: '親和定律', term: '泵浦風機變頻三次方節能定律', category: '節能與IPMVP', oneLiner: '軸功率與頻率三次方成正比，降頻20%省近半電', definition: '離心式泵浦與風機流量 Q ∝ N、揚程 H ∝ N²、軸功率 P ∝ N³（N ∝ f）；60 Hz 降至 48 Hz 理論功率僅原 51.2%。', tags: '變頻 三次方 泵浦 風機' },
    { id: 'T17', code: 'COP / EER', term: '冰水主機效率與每冷凍噸耗電', category: '節能與IPMVP', oneLiner: 'COP越高越省、kWh/RT越低越省，EER=0.86COP', definition: 'COP = 製冷量(kW) ÷ 耗電量(kW)；EER = COP × 0.86；kWh/RT = 3.517 ÷ COP（1 RT ≈ 3.517 kW）。', tags: '冰水主機 冷凍噸 3.517 0.86' },
    { id: 'T18', code: '影子碳價', term: '內部碳定價 (Shadow Price / ICP)', category: '節能與IPMVP', oneLiner: '不扣實際現金，納入NPV評估縮短節能回收期', definition: '企業於資本預算模型中設定虛擬碳價（如 1,500 元/噸），將減碳效益貨幣化以提升低碳專案 NPV 與投資排序。', tags: 'ICP NPV PP IRR 回收期' },
    { id: 'T19', code: 'T-REC', term: '台灣再生能源憑證', category: '再生能源與碳權', oneLiner: '每千度綠電發1張，讓與限一次不可重複算', definition: '由國家再生能源憑證中心核發，1 張 = 1,000 kWh；自願性憑證讓與以一次為限，須註銷方可用於範疇二市場基礎法。', tags: '1000kWh 綠電憑證 CPPA FIT' },
    { id: 'T20', code: '容量因數 CF', term: '再生能源年發電量估算關鍵', category: '再生能源與碳權', oneLiner: '年發電量 = 裝置容量kW × 8,760 × CF%', definition: '台灣太陽光電平均容量因數約 13%–15%，離岸風電約 35%–45%；全年標準時數固定以 8,760 小時計算。', tags: '太陽光電 離岸風電 8760' },
    { id: 'T21', code: 'ISO 14068-1', term: '碳中和國際標準（取代 PAS 2060）', category: '再生能源與碳權', oneLiner: '嚴守先盤查、再自身減量、最後才抵換原則', definition: '明定組織宣告碳中和不得直接靠買碳權歸零，須先建立減量路徑並實質減碳，僅針對殘餘排放使用高品質碳權抵換。', tags: '碳中和 先減量後抵換 PAS2060' },
    { id: 'T22', code: '自願減量額度', term: '國內碳權五大原則與碳費抵扣上限', category: '再生能源與碳權', oneLiner: '須具額外性，國內抵碳費上限10%、國外5%', definition: '專案須符合額外性、保守性及 MRV，執行前先註冊；國內自願減量額度抵扣台灣碳費上限為收費排放量 10%。', tags: '額外性 10% 5% TCX 碳交所' },
    { id: 'T23', code: 'SBTi', term: '科學基礎減碳目標倡議', category: '再生能源與碳權', oneLiner: '1.5°C年減4.2%禁抵換，範疇三≥40%必設', definition: '企業淨零標準要求近期目標不可用碳抵換替代，範疇三佔比達 40% 以上須設目標，長期須實質減量 ≥90% 後以永久移除中和。', tags: '4.2% 40% 1.5度 永久移除' },
    { id: 'T24', code: 'TNFD LEAP', term: '自然相關財務揭露方法學', category: '碳費與法規', oneLiner: '以定位、評價、評估、準備管理自然生態風險', definition: 'TNFD 採 LEAP（Locate 定位、Evaluate 評價、Assess 評估、Prepare 準備）四階段揭露企業對生物多樣性與水資源之依賴衝擊。', tags: '生物多樣性 自然資本 LEAP' }
  ];

  function buildTermSearchIndex(terms) {
    const arr = Array.isArray(terms) ? terms : TERMS_GLOSSARY;
    return arr.map(function (item) {
      const safeItem = (item && typeof item === 'object') ? item : {};
      const blob = [
        safeItem.id || '',
        safeItem.code || '',
        safeItem.term || '',
        safeItem.category || '',
        safeItem.oneLiner || '',
        safeItem.definition || '',
        safeItem.tags || ''
      ].join(' ').toLowerCase();
      return Object.assign({}, safeItem, { _searchText: blob });
    });
  }

  function searchTermsInstant(index, query, category) {
    const list = Array.isArray(index) ? index : [];
    const cat = category ? String(category).trim() : 'all';
    const q = String(query || '').trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    return list.filter(function (item) {
      if (!item || typeof item !== 'object') return false;
      if (cat && cat !== 'all' && String(item.category || '') !== cat) return false;
      if (tokens.length === 0) return true;
      const hay = typeof item._searchText === 'string'
        ? item._searchText
        : [item.id, item.code, item.term, item.category, item.oneLiner, item.definition, item.tags].join(' ').toLowerCase();
      for (let i = 0; i < tokens.length; i++) {
        if (hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
  }

  const KAOHSIUNG_CLUSTERS = [
    { id: 'kaohsiung-petrochem', unitId: 'M01', badge: '高雄石化｜3% 重算', title: '高雄石化廠汽電共生與重油改天然氣' },
    { id: 'kaohsiung-carbon-fee', unitId: 'M07', badge: '高雄大廠｜2.5 萬噸碳費', title: '高雄大廠年排 2.5 萬公噸碳費與自主減量優惠' },
    { id: 'kaohsiung-steel-cbam', unitId: 'M12', badge: '高雄鋼鐵｜CBAM SEEg', title: '高雄鋼鐵／扣件廠歐盟 CBAM 簡單與複雜貨物' }
  ];

  // ==================== 6. 12-UNIT FOUR-MODULE CURRICULUM DATA ====================
  const UNIT_STUDY_DATA = {
    M01: {
      theme: '組織碳盤查與減碳熱區',
      level: 'L2-核心觀念',
      mnemonic: '【口訣】查證不過看 5%，重算基準看 3%，單一排除 0.5%',
      concept: {
        plainDef: '先劃清楚「哪些排放算我的（組織邊界）」再找「排最多的是誰（排放熱區）」。營運控制權法看誰有權管政策與操作；股權比例法按持股比例認列。',
        acronyms: [
          { code: 'GHG', name: '溫室氣體（七大類含 CO₂/CH₄/N₂O/HFCs/PFCs/SF₆/NF₃）' },
          { code: 'ISO 14064-1', name: '組織層級溫室氣體盤查國際標準（2018 版分 6 類別）' },
          { code: 'GWP', name: '全球暖化潛勢（換算為 CO₂e 當量倍數）' },
          { code: 'CBDR', name: '共同但有區別的責任原則' }
        ],
        contrast: [
          { title: '營運控制權法（台灣環境部預設）', points: ['對設施擁有營運政策主導權即 100% 認列', '即使持股未過半，有控制權仍須全額計入'] },
          { title: '股權比例法', points: ['依財務持股百分比認列排放量', '常用於跨國集團合併財務報表對齊'] }
        ],
        fullDetail: '完整條文推導：依 ISO 14064-1:2018 第 5.1 條，組織應選定控制權法（財務或營運）或股權比例法建立組織邊界。當發生併購、剝離或量化方法學重大變更導致排放變動達顯著門檻（實務多設 3%–5%）時，應重算基準年排放量，但純粹「自然產能成長或訂單增減」不得重算基準年。'
      },
      regulation: {
        oneLiner: '年排2.5萬噸須4/30登錄、10/31查驗，實質性5%',
        source: '氣候變遷因應法 第 21 條 & 溫室氣體排放量盤查登錄及查驗管理辦法',
        target: '年排放量達 2.5 萬公噸 CO₂e 之製造業、發電業及指定排放源（單一排放源小於 0.5% 且總和不逾 5% 可採簡化估計，實質性門檻 5%）',
        duty: '每年 4 月 30 日前完成前一年度盤查登錄；每年 10 月 31 日前完成第三方查驗機構查驗並上傳查驗聲明書。',
        penalty: '逾期未登錄或未查驗，經通知限期補正屆期未完成者，處新臺幣 10 萬元以上 100 萬元以下罰鍰，並按次處罰。',
        fullText: '《氣候變遷因應法》第 21 條規定，事業具有經中央主管機關公告之排放源，應進行排放量盤查，並於規定期限前登錄於中央主管機關指定資訊平台；其經中央主管機關公告應查驗者，盤查相關資料並應經查驗機構查驗。盤查不得漏報固定燃燒、製程、移動燃燒及逸散排放。'
      },
      calcSeed: 0,
      caseCluster: {
        isKaohsiung: true,
        clusterId: 'kaohsiung-petrochem',
        title: '高雄石化廠汽電共生與重油改天然氣',
        paramsStrip: [
          '📍 場域：高雄林園石化廠（汽電共生鍋爐＋重油改燃天然氣）',
          '📊 關鍵參數：基準年 120,000 tCO₂e｜年用重油 10,000 kL 改等熱值天然氣（減排 8,200 tCO₂e）',
          '🎯 法規門檻：重算門檻 3%｜查驗實質性 5%｜單一排除 0.5%'
        ],
        scenario: '高雄林園某石化大廠設有自用汽電共生機組（具完全營運控制權），基準年全廠盤查排放為 120,000 tCO₂e，並訂定基準年顯著變動重算門檻為 3%。今年度將原年耗 10,000 kL 燃料重油（排放係數 3.111 tCO₂e/kL，原排 31,110 tCO₂e）之鍋爐改燒等熱值天然氣（排 22,910 tCO₂e，實質減碳 8,200 tCO₂e）；同時廠內併購鄰近一座年排 4,800 tCO₂e（佔基準年 4.0%）之儲槽區。',
        questions: [
          {
            id: 'CASE-M01-1', stepLabel: '子題 1｜3% 基準年重算門檻判斷',
            question: '關於「鍋爐重油改天然氣（-8,200 t）」與「併購儲槽區（+4,800 t，佔 4.0%）」，何者應觸發基準年重算？',
            options: {
              A: '併購儲槽佔4.0%逾3%應重算；燃料減碳不得重算',
              B: '燃料轉換減碳逾3%，應重算基準年',
              C: '兩者皆不須重算基準年',
              D: '兩者皆須重算基準年'
            },
            answer: 'A',
            radar: ['併購4.0%>3%須重算', '燃料改氣屬實質減碳', '減碳不重算基準年'],
            traps: { B: TRAP_TAGS.BASELINE, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.BASELINE },
            explanation: '併購屬組織邊界結構變動且達 4.0% > 3% 門檻，須重算基準年；重油改天然氣屬自身減碳行動，不可重算基準年以免抹殺減碳績效。'
          },
          {
            id: 'CASE-M01-2', stepLabel: '子題 2｜燃料轉換減碳量計算',
            question: '該汽電共生鍋爐由年耗 10,000 kL 重油（3.111 tCO₂e/kL）改燒等熱值天然氣（22,910 tCO₂e），年減碳量與減排率約為何？',
            options: {
              A: '年減 8,200 tCO₂e（減排 26.4%）',
              B: '年減 31,110 tCO₂e（減排 100%）',
              C: '年減 820 tCO₂e（減排 2.6%）',
              D: '年減 5,400 tCO₂e（減排 17.4%）'
            },
            answer: 'A',
            radar: ['重油=31,110 tCO₂e', '減氣=22,910 tCO₂e', '差額=8,200 t (26.4%)'],
            traps: { B: TRAP_TAGS.NEGATION, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '重油原排放 = 10,000 × 3.111 = 31,110 tCO₂e；改燃天然氣 22,910 tCO₂e，年減碳 8,200 tCO₂e，減排率 8,200 ÷ 31,110 ≈ 26.4%。'
          },
          {
            id: 'CASE-M01-3', stepLabel: '子題 3｜盤查報告書揭露與查驗',
            question: '該石化廠年排逾 2.5 萬噸，依環境部辦法完成盤查登錄、第三方查驗期限與實質性門檻為何？',
            options: {
              A: '4/30登錄、10/31查驗、實質性5%',
              B: '5/31登錄、12/31查驗、實質性10%',
              C: '3/31登錄、6/30查驗、實質性3%',
              D: '免第三方查驗，僅須自主申報'
            },
            answer: 'A',
            radar: ['4/30 盤查登錄', '10/31 第三方查驗', '實質性門檻 5%'],
            traps: { B: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.NEGATION },
            explanation: '應盤查登錄及查驗對象須於每年 4/30 完成登錄、10/31 完成第三方查驗，查驗實質性門檻為 5%，單一排放源低於 0.5% 可簡化估計。'
          }
        ]
      }
    },
    M02: {
      theme: '公用設施深度節能與親和定律',
      level: 'L3-工程實務',
      mnemonic: '【口訣】轉速降兩成省半電（三次方），空壓降 1 bar 省 7%，kWh/RT 越低越省',
      concept: {
        plainDef: '工廠耗電最大宗在「冰水主機、空壓機、泵浦風機、鍋爐」。變頻節能靠「親和定律三次方」：轉速降 20%，耗電理論省下近 48.8%！',
        acronyms: [
          { code: 'COP', name: '性能係數（製冷量 kW ÷ 耗電量 kW，越高越省電）' },
          { code: 'EER', name: '能源效率比（kcal/(h·W) = COP × 0.86）' },
          { code: 'kWh/RT', name: '每冷凍噸耗電量（= 3.517 ÷ COP，越低越省電）' }
        ],
        contrast: [
          { title: 'COP / EER（越大越好）', points: ['COP = 製冷量(kW) ÷ 輸入功率(kW)', 'EER = COP × 0.86'] },
          { title: 'kWh/RT（越小越好）', points: ['1 RT ≈ 3.517 kW 冷凍能力', 'kWh/RT = 3.517 ÷ COP（例如 COP=5 ➔ 0.703 kWh/RT）'] }
        ],
        fullDetail: '完整工程推導：離心式泵浦與風機在幾何相似且無靜壓頭阻礙時，流量 Q ∝ N、揚程 H ∝ N²、軸功率 P ∝ N³。空壓機出口壓力每降低 1 kg/cm²（約 1 bar），耗電約可節省 6%–8%；冰水出水溫度每調高 1°C，主機耗電約節省 2%–3%。'
      },
      regulation: {
        oneLiner: '契約容量逾800kW須設能管員，年節電率達1%以上',
        source: '能源管理法 第 9 條 & 能源用戶訂定節約能源目標及執行計畫規定',
        target: '契約用電容量超過 800 kW 之能源大用戶；強制平均年節電率需達 1% 以上（2025 起大用戶分級加嚴至 1.5%）',
        duty: '建立能源查核制度、設置專職能源管理人員，每年 1 月底前申報前一年度能源查核與節電目標達成情形。',
        penalty: '未依法申報能源使用資料或未依規定執行節能目標且屆期未改善者，處新臺幣 2 萬元以上 10 萬元以下罰鍰，並得按次處罰。',
        fullText: '《能源管理法》第 9 條及第 12 條明定，中央主管機關指定之能源用戶應建立能源查核制度，訂定節約能源目標及執行計畫並報請備查。公用設施汰換為 IE4 超高效率馬達與一級能效變頻主機為最主要達標手段。'
      },
      calcSeed: 2,
      caseCluster: {
        title: '電子廠冰水系統與空壓機聯合節能改造',
        paramsStrip: [
          '📍 場域：契約容量 1,200 kW 電子廠（冰水泵＋空壓系統）',
          '📊 關鍵參數：30 kW 泵浦 60Hz ➔ 48Hz（年運轉 4,000h｜EF 0.474）',
          '🎯 法規門檻：800 kW 能源大用戶｜空壓降 1 bar 省 6–8%'
        ],
        scenario: '某契約容量 1,200 kW 電子廠，2 台離心式冰水泵原以 60 Hz 運轉（單台 30 kW），導入變頻降為 48 Hz（年運轉 4,000 小時）；同時排查空壓機管路洩漏並將壓力自 7.5 bar 降至 6.5 bar。',
        questions: [
          {
            id: 'CASE-M02-1', stepLabel: '子題 1｜公用設施效率判別',
            question: '關於該廠空壓機降壓與冰水主機效率指標，下列工程判斷何者正確？',
            options: {
              A: '空壓降1bar省6–8%，kWh/RT越低越省',
              B: '冰水主機kWh/RT數值越高效率越佳',
              C: '變頻泵浦降頻至80%，耗電僅降20%',
              D: '冷卻水塔逼近溫度越大散熱越佳'
            },
            answer: 'A',
            radar: ['空壓降1bar省6~8%', 'kWh/RT越低越好', '逼近溫度越小越好'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.NEGATION },
            explanation: 'kWh/RT 為單位冷凍噸耗電量，數值越低效率越高；冷卻水塔逼近溫度（出水溫－濕球溫）越小代表散熱越佳。'
          },
          {
            id: 'CASE-M02-2', stepLabel: '子題 2｜節電與減碳量計算',
            question: '單台 30 kW 冰水泵由 60 Hz 變頻降至 48 Hz（年運轉 4,000 小時，EF = 0.474 kgCO₂e/kWh），單台年節電量與年減碳量約為何？',
            options: {
              A: '節電 58,560 kWh；減碳 27.76 t',
              B: '節電 24,000 kWh；減碳 11.38 t',
              C: '節電 61,440 kWh；減碳 29.12 t',
              D: '節電 43,200 kWh；減碳 20.48 t'
            },
            answer: 'A',
            radar: ['P₂=30×(48/60)³=15.36', 'ΔP=14.64 kW', '×4,000h×0.474÷1,000'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: 'P₂ = 30 × 0.8³ = 15.36 kW；節省功率 = 30 - 15.36 = 14.64 kW；年節電 = 14.64 × 4,000 = 58,560 kWh；年減碳 = 58,560 × 0.474 ÷ 1,000 = 27.76 tCO₂e。'
          },
          {
            id: 'CASE-M02-3', stepLabel: '子題 3｜法規申報門檻判斷',
            question: '該廠契約容量為 1,200 kW，依《能源管理法》規定須履行何種義務？',
            options: {
              A: '未達5,000 kW免申報節能目標',
              B: '逾800 kW須設能管員並年節電≥1%',
              C: '僅須每5年申報能源查核報告',
              D: '可買國外碳權抵扣法定節電率'
            },
            answer: 'B',
            radar: ['1,200 > 800 kW', '能源大用戶', '年節電率≥1%'],
            traps: { A: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '契約容量超過 800 kW 即屬法定能源大用戶，須設置專職能管員並逐年申報達成強制節電率目標。'
          }
        ]
      }
    },
    M03: {
      theme: '節能財務評估與 IPMVP 量測驗證',
      level: 'L3-實務應用',
      mnemonic: '【口訣】A 估計 B 全測 C 全廠逾 10% D 模擬；常規調天氣產量，非常規調擴廠',
      concept: {
        plainDef: 'ESCO 節能績效保證的核心是「客觀證明真的省了多少電」：用 IPMVP 選項 A/B/C/D 劃定驗證邊界，並用 PP / NPV / IRR 決定投資優先序。',
        acronyms: [
          { code: 'IPMVP', name: '國際節能績效量測與驗證協定（選項 A/B/C/D）' },
          { code: 'ESCO', name: '能源技術服務業（績效保證合約）' },
          { code: 'MRV', name: '量測、報告與驗證' }
        ],
        contrast: [
          { title: '選項 A / B（部分設備隔離）', points: ['A：量測關鍵參數＋其餘估計（如定頻 LED 照明）', 'B：量測全部參數（如變頻冰水主機）'] },
          { title: '選項 C / D（全廠與模擬）', points: ['C：全廠電表迴歸（節能佔比宜 > 10%）', 'D：校正模擬法（無改善前歷史基線，如新建建築）'] }
        ],
        fullDetail: '完整公式推導：IPMVP 基本節能量方程式為「節能量 = 基線期能耗 − 報告期能耗 ± 調整量（常規調整＋非常規調整）」。簡單回收期 PP 未考量貨幣時間價值與回收後現金流；淨現值 NPV > 0 且 IRR > 資金成本時投資可行。'
      },
      regulation: {
        oneLiner: '節能佔全廠低於10%不宜採選項C，擴廠須非常規調整',
        source: '經濟部深度節能推動計畫 ESCO 補助規範 & ISO 50015 / EVO IPMVP',
        target: '節能績效保證專案（ESCO）申請政府補助或銀行綠色融資時，須依 IPMVP 撰寫 M&V 計畫書，節電佔全廠比低於 10% 不宜採選項 C',
        duty: '改善前完成基線期量測與靜態因子登錄，改善後依核定 M&V 邊界提出驗證報告，遇產線擴建須執行非常規調整。',
        penalty: '若未依規定建立基線或量測邊界錯誤致節能量無法驗證，將不予核撥補助款或引發 ESCO 績效保證違約扣款。',
        fullText: '依 EVO IPMVP Core Concepts，選項 C 全廠設施法適用於多項節能措施整合且預估節能量大於全廠總能耗 10% 之專案；若單一設備變動負載且須排除其他干擾，必須採用選項 B 全參數隔離量測。'
      },
      calcSeed: 1,
      caseCluster: {
        title: '半導體封測廠 ESCO 變頻冰機驗證案',
        paramsStrip: [
          '📍 場域：封測廠 ESCO 變頻冰水主機（佔全廠用電僅 4%）',
          '📊 關鍵參數：投資 150 萬｜年省電費 45 萬｜年減碳 60 t｜影子碳價 1,500 元',
          '🎯 驗證重點：選項 B 隔離量測｜常規（氣溫）vs 非常規（擴建）'
        ],
        scenario: '某廠與 ESCO 簽約改造 1 台變頻冰水主機（投資 150 萬元，預估年省電費 45 萬元、年減碳 60 tCO₂e，內部影子碳價 1,500 元/tCO₂e），該主機僅佔全廠總用電 4%，且半年後另一棟廠房將擴建。',
        questions: [
          {
            id: 'CASE-M03-1', stepLabel: '子題 1｜IPMVP 選項邊界判別',
            question: '考量主機負載隨季節大幅變動、佔全廠用電僅 4% 且未來他棟將擴建，應選用哪一 IPMVP 選項？',
            options: {
              A: '選項 C：直接比對全廠台電總電表',
              B: '選項 B：全參數部分量測隔離法',
              C: '選項 A：單次量測並假設全年滿載',
              D: '選項 D：不裝電表改用軟體推估'
            },
            answer: 'B',
            radar: ['佔全廠4%<10%', '負載變動+防擴建干擾', '選項B全參數隔離'],
            traps: { A: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.BASELINE, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '節能佔比小於 10% 且他棟擴建會污染總電表，故不得採選項 C；變頻主機負載變動大，應採選項 B 全參數隔離量測。'
          },
          {
            id: 'CASE-M03-2', stepLabel: '子題 2｜含影子碳價回收期計算',
            question: '承上題，納入每公噸 1,500 元影子碳價後，該專案之年總效益與簡單回收期分別為何？',
            options: {
              A: '總效益 54 萬元；回收期 2.78 年',
              B: '總效益 45 萬元；回收期 3.33 年',
              C: '總效益 135 萬元；回收期 1.11 年',
              D: '總效益 36 萬元；回收期 4.17 年'
            },
            answer: 'A',
            radar: ['60×1,500÷10,000=9萬', '45+9=54萬', '150÷54=2.78年'],
            traps: { B: TRAP_TAGS.NEGATION, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '年碳效益 = 60 × 1,500 ÷ 10,000 = 9 萬元；總效益 = 45 + 9 = 54 萬元；回收期 PP = 150 ÷ 54 = 2.78 年。'
          },
          {
            id: 'CASE-M03-3', stepLabel: '子題 3｜基線調整判斷',
            question: '若該專案驗證期間因夏季熱浪氣溫較基線年升高 2°C，且同時該冰機管路改接至另一條新製程線，應分別執行何種調整？',
            options: {
              A: '兩者皆免予調整',
              B: '氣溫屬常規調整；改接製程屬非常規',
              C: '氣溫屬非常規；改接製程屬常規',
              D: '兩者皆不得進行調整'
            },
            answer: 'B',
            radar: ['氣溫/產量=常規調整', '設備/製程變更=非常規調整'],
            traps: { A: TRAP_TAGS.BASELINE, C: TRAP_TAGS.BASELINE, D: TRAP_TAGS.NEGATION },
            explanation: '可預期的週期性變數（氣溫 CDD、產量）屬常規調整；靜態因子變更（製程改接、廠房擴建）須做非常規調整。'
          }
        ]
      }
    },
    M04: {
      theme: 'ISO 50001 能源管理與前瞻能源',
      level: 'L3-系統管理',
      mnemonic: '【口訣】EnB 基線看 R²≥0.75，拆線必重設；綠氫靠綠電，藍氫加 CCUS',
      concept: {
        plainDef: 'ISO 50001 用數據管能源：找出「顯著能源使用 (SEU)」、建立「能源基線 (EnB)」與「績效指標 (EnPI)」，並搭配綠氫與儲能打造深度減碳能力。',
        acronyms: [
          { code: 'ISO 50001', name: '能源管理系統國際標準（PDCA 持續改善）' },
          { code: 'SEU', name: '顯著能源使用（佔耗能高或改善潛力大之設備）' },
          { code: 'EnPI', name: '能源績效指標（須隨相關變數正規化）' },
          { code: 'EnB', name: '能源基線（比較績效之量化基準）' }
        ],
        contrast: [
          { title: '綠氫（Green Hydrogen）', points: ['100% 再生能源電解水製氫', '過程近乎零碳排，為鋼鐵化工終極解方'] },
          { title: '藍氫 vs 灰氫', points: ['灰氫：天然氣重組直接排碳', '藍氫：天然氣重組＋CCUS 碳捕集封存'] }
        ],
        fullDetail: '完整規範解析：ISO 50001:2018 強調能源績效指標 (EnPI) 必須與影響能耗之相關變數（如產量、冷房度日 CDD）進行迴歸正規化，當靜態因子發生重大變動或 EnPI 不再反映組織能源使用時，必須調整能源基線 (EnB)。'
      },
      regulation: {
        oneLiner: 'SEU須涵蓋70%以上耗能，靜態因子變更須重設EnB',
        source: 'ISO 50001:2018 第 6.3–6.5 條 & 台灣 2050 淨零前瞻能源路徑',
        target: '導入能源管理系統之製造業與用電大戶（SEU 涵蓋率實務建議達全廠能耗 70%–80% 以上）',
        duty: '定期執行能源審查、量化相關變數並建立迴歸模型（判定係數 R² 宜 ≥ 0.75），保留文件化資訊供內部稽核與驗證。',
        penalty: '若能源基線未隨靜態因子變更調整，將導致 ISO 50001 外部驗證開立主要不符合事項（Major CAR），喪失證書或補助資格。',
        fullText: 'ISO 50001:2018 第 6.5 條要求組織使用能源審查資訊建立能源基線；若相關變數顯著影響能源績效，組織應對 EnPI 與對應 EnB 值進行正規化（Normalization），方能公平比較不同年度之能源績效改善。'
      },
      calcSeed: 3,
      caseCluster: {
        title: '化工廠 ISO 50001 能源基線與綠氫評估',
        paramsStrip: [
          '📍 場域：化工廠 ISO 50001 EnB 迴歸與電解製氫評估',
          '📊 關鍵參數：E = 120,000 + 450×CDD｜CDD=300｜實測 215,000 kWh',
          '🎯 核心重點：正規化基線調整｜拆產線須重設 EnB'
        ],
        scenario: '某化工廠建立 EnB 迴歸式：E = 120,000 + 450 × CDD (kWh/月)，7 月 CDD = 300，實測用電 215,000 kWh；同時評估以再生能源電解水取代現有天然氣重組灰氫。',
        questions: [
          {
            id: 'CASE-M04-1', stepLabel: '子題 1｜前瞻能源分類判別',
            question: '該廠若以離岸風電 100% 供電進行電解水製氫，此氫氣屬於哪一類？',
            options: { A: '灰氫', B: '藍氫', C: '綠氫（Green Hydrogen）', D: '褐氫' },
            answer: 'C',
            radar: ['100%再生能源', '電解水', '綠氫'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, B: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '100% 使用再生能源電解水產製之氫氣為綠氫；天然氣重組不捕碳為灰氫，搭配 CCUS 為藍氫。'
          },
          {
            id: 'CASE-M04-2', stepLabel: '子題 2｜調整後基線與節電量計算',
            question: '7 月份 CDD = 300，實測總電表 215,000 kWh，依 E = 120,000 + 450 × CDD 計算，當月調整後基線與節電量為何？',
            options: {
              A: '基線 255,000；節電 40,000 kWh',
              B: '基線 120,000；節電 95,000 kWh',
              C: '基線 255,000；節電 95,000 kWh',
              D: '基線 135,000；節電 80,000 kWh'
            },
            answer: 'A',
            radar: ['120,000+450×300', '255,000-215,000', '正規化基線'],
            traps: { B: TRAP_TAGS.BASELINE, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '調整後基線 = 120,000 + 135,000 = 255,000 kWh；節電量 = 255,000 - 215,000 = 40,000 kWh。'
          },
          {
            id: 'CASE-M04-3', stepLabel: '子題 3｜基線重設條件判斷',
            question: '隔年該廠拆除一條舊產線並更換全廠反應槽，依 ISO 50001:2018 規定應如何處理能源基線 (EnB)？',
            options: {
              A: '不得更動基線以維持歷史一致',
              B: '靜態因子重大變更，應重設EnB並留紀錄',
              C: '僅需調整電價係數即可',
              D: '直接將舊產線停機計為節電績效'
            },
            answer: 'B',
            radar: ['拆除產線=靜態因子變更', '須重設EnB', '不可冒充節電'],
            traps: { A: TRAP_TAGS.BASELINE, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.BASELINE },
            explanation: '拆除產線屬靜態因子重大變動，必須重設 EnB，否則會把停產誤算為節能績效。'
          }
        ]
      }
    },
    M05: {
      theme: '再生能源類型、容量因數與效益精算',
      level: 'L2-技術實務',
      mnemonic: '【口訣】容量因數乘 8,760，滿千度發 1 張 T-REC；5,000 kW 大戶設 10%',
      concept: {
        plainDef: '再生能源不是看「裝多大 (kW)」，而是看「一年實際能發多少度電 (kWh)」——關鍵就在容量因數 (Capacity Factor, CF)！',
        acronyms: [
          { code: 'CF', name: '容量因數（實際發電量 ÷ [裝置容量 × 8,760h]）' },
          { code: 'T-REC', name: '台灣再生能源憑證（每 1,000 kWh 核發 1 張）' }
        ],
        contrast: [
          { title: '太陽光電（台灣平均 CF 約 13%–15%）', points: ['日間尖峰發電、建置彈性高', '每 kW 年發電約 1,150–1,350 kWh'] },
          { title: '離岸風電 / 地熱（CF 約 35%–45% / 70%+）', points: ['冬季風力強、地熱屬基載電力', '離岸風電單位容量發電量約光電 3 倍'] }
        ],
        fullDetail: '完整計算基礎：全年標準小時數為 365 × 24 = 8,760 小時。企業屋頂自發自用太陽光電可直接降低外購電量，減少範疇二位置基礎法與市場基礎法排放；若售予台電（躉購 FIT）則綠電環境效益歸屬全體電網，企業不得重複宣稱零碳排。'
      },
      regulation: {
        oneLiner: '契約容量5,000kW用電大戶須設10%再生能源',
        source: '再生能源發展條例 第 12 條（用電大戶條款）',
        target: '契約容量達 5,000 kW 以上之用電大戶，須於 5 年內設置契約容量 10% 之再生能源（例：5,000 kW ➔ 500 kW）',
        duty: '可採「自設再生能源發電設備、購買再生能源電力及憑證、設置儲能設備、繳納代金」四選一或混合履行義務。',
        penalty: '未於規定期限內履行再生能源義務者，主管機關得依未履行比例命繳納代金或依法裁罰，且無法享有早鳥優惠折扣。',
        fullText: '《一定契約容量以上之電力用戶應設置再生能源發電設備管理辦法》規定，契約容量 5,000 kW 以上用戶應設置 10% 再生能源；若採購買憑證方式，每 kW 義務量對應年購買度數依能源別折算（太陽光電 1,250 度/kW）。'
      },
      calcSeed: 4,
      caseCluster: {
        title: '食品大廠屋頂光電與用電大戶義務試算',
        paramsStrip: [
          '📍 場域：契約容量 5,000 kW 食品廠屋頂光電專案',
          '📊 關鍵參數：自建 500 kW｜CF = 14.5%｜年 8,760h｜EF = 0.474',
          '🎯 法規門檻：5,000 kW 設 10%｜售台電 FIT 不可重複宣稱'
        ],
        scenario: '某食品廠契約容量 5,000 kW，規劃於廠房屋頂自建 500 kW 太陽光電並全數自發自用（當地容量因數 14.5%，EF = 0.474 kgCO₂e/kWh）。',
        questions: [
          {
            id: 'CASE-M05-1', stepLabel: '子題 1｜環境效益歸屬判別',
            question: '若該廠改將此 500 kW 光電全數以躉購費率（FIT）賣給台電，能否同時將其發電量用來宣告自家範疇二零碳排？',
            options: {
              A: '可以，因設備位於自家屋頂',
              B: '不可以，FIT環境屬性歸全體電網',
              C: '可折算50%計入範疇二減量',
              D: '可計入範疇一直接減碳'
            },
            answer: 'B',
            radar: ['FIT售予台電', '不可重複宣告', '自發自用/憑證才可認列'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '參與台電躉購（FIT）已由電費分攤環境成本，不得核發 T-REC 亦不得由屋主重複主張零碳排。'
          },
          {
            id: 'CASE-M05-2', stepLabel: '子題 2｜發電量與 T-REC 計算',
            question: '該 500 kW 屋頂光電於 CF = 14.5%（年 8,760 小時）條件下，全年發電量與可核發 T-REC 張數分別為何？',
            options: {
              A: '635,100 kWh；635 張',
              B: '63,510 kWh；63 張',
              C: '725,000 kWh；725 張',
              D: '635,100 kWh；6,351 張'
            },
            answer: 'A',
            radar: ['500×8,760×0.145', '=635,100 kWh', '÷1,000=635張'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '500 × 8,760 × 0.145 = 635,100 kWh；每 1,000 kWh 核發 1 張 T-REC，故為 635 張。'
          },
          {
            id: 'CASE-M05-3', stepLabel: '子題 3｜用電大戶門檻判斷',
            question: '該廠契約容量 5,000 kW，建置 500 kW 自設光電是否符合《再生能源發展條例》用電大戶義務比例？',
            options: {
              A: '未達標，須設置20%（1,000 kW）',
              B: '符合，500 kW達契約容量10%義務',
              C: '未達10,000 kW非屬用電大戶',
              D: '自設光電不得折抵用電大戶義務'
            },
            answer: 'B',
            radar: ['5,000 kW 門檻', '10% = 500 kW', '自設符合義務'],
            traps: { A: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.NEGATION },
            explanation: '契約容量 5,000 kW 以上即為用電大戶，須設置契約容量 10%（即 500 kW）再生能源。'
          }
        ]
      }
    },
    M06: {
      theme: '綠電採購、CPPA 與範疇二雙重報導',
      level: 'L3-制度實務',
      mnemonic: '【口訣】位置法採電網均係數不扣憑證，市場法認 T-REC；憑證讓與限一次',
      concept: {
        plainDef: '企業買綠電有「電證合一（CPPA 直供/轉供）」與「電證分離（單買 T-REC）」。盤查範疇二時，必須同時揭露位置基礎法與市場基礎法！',
        acronyms: [
          { code: 'CPPA', name: '企業購電合約（直供或台電代輸轉供，電證合一）' },
          { code: 'T-REC', name: '台灣再生能源憑證（1 張 = 1,000 kWh）' },
          { code: 'GHG', name: 'GHG Protocol 範疇二雙重報導指引' }
        ],
        contrast: [
          { title: '位置基礎法（Location-based）', points: ['一律使用國家電網平均排碳係數（如 0.474）', '不扣除 T-REC 或 CPPA 憑證'] },
          { title: '市場基礎法（Market-based）', points: ['依契約工具（CPPA/T-REC）將綠電對應度數計為 0 排放', '未涵蓋度數採剩餘組合或電網平均係數'] }
        ],
        fullDetail: '完整規範解析：依 GHG Protocol Scope 2 Guidance，外購電力排放必須雙重報導（Dual Reporting）。此外，台灣 T-REC 轉讓後須於憑證中心完成「宣告註銷（Retirement）」方可用於當年度盤查聲明，避免重複使用。'
      },
      regulation: {
        oneLiner: '範疇二必做雙重報導，T-REC讓與以一次為限',
        source: '經濟部標準檢驗局《自願性再生能源憑證實施辦法》& GHG Protocol Scope 2',
        target: '申請或購買 T-REC 用於範疇二減量、RE100 或供應鏈查驗之企業（1 張 = 1,000 kWh，且不可重複轉讓）',
        duty: '須於盤查年度相符之憑證有效期間內完成移轉與宣告使用，並在報告書中同時揭露位置基礎法與市場基礎法數據。',
        penalty: '若未宣告註銷即重複宣稱減碳，或於位置基礎法誤扣憑證，將被查驗機構退件並構成漂綠（Greenwashing）合規風險。',
        fullText: '標準檢驗局規範 T-REC 憑證讓與以一次為限（電證分離憑證不得無限次轉售炒作）；用於環境部溫室氣體盤查時，須檢附國家再生能源憑證中心核發之宣告證明文件。'
      },
      calcSeed: 5,
      caseCluster: {
        title: 'PCB 廠 CPPA 轉供與範疇二雙重報導',
        paramsStrip: [
          '📍 場域：PCB 廠年用電 1,000,000 kWh（EF = 0.474）',
          '📊 關鍵參數：CPPA 轉供綠電 300,000 kWh（300 張 T-REC 註銷）',
          '🎯 法規重點：雙重報導（位置不扣／市場扣）｜讓與限一次'
        ],
        scenario: '某 PCB 廠全年總用電 1,000,000 kWh（電網係數 0.474 kgCO₂e/kWh），其中透過 CPPA 轉供取得 300,000 kWh 綠電並獲 300 張 T-REC 完成註銷。',
        questions: [
          {
            id: 'CASE-M06-1', stepLabel: '子題 1｜雙重報導方法判別',
            question: '上述 300 張 T-REC 在該廠溫室氣體盤查報告書中應如何認列？',
            options: {
              A: '位置法與市場法同時扣除',
              B: '僅市場法認零排，位置法採全量均係數',
              C: '僅於位置基礎法認列',
              D: '列為範疇一直接減碳'
            },
            answer: 'B',
            radar: ['雙重報導', '位置法不扣憑證', '市場法認列T-REC'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '位置基礎法反映實體電網排放強度，不得扣除憑證；契約與 T-REC 僅體現於市場基礎法。'
          },
          {
            id: 'CASE-M06-2', stepLabel: '子題 2｜雙重報導排放量計算',
            question: '承上題，該廠位置基礎法與市場基礎法（剩餘度數採 0.474）之範疇二排放量分別為何？',
            options: {
              A: '位置 474.00 t；市場 331.80 t',
              B: '位置 331.80 t；市場 331.80 t',
              C: '位置 474.00 t；市場 142.20 t',
              D: '位置 474,000 t；市場 331,800 t'
            },
            answer: 'A',
            radar: ['位置=100萬×0.474÷1000', '市場=70萬×0.474÷1000'],
            traps: { B: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '位置法 = 1,000,000 × 0.474 ÷ 1,000 = 474.00 tCO₂e；市場法 = (1,000,000 - 300,000) × 0.474 ÷ 1,000 = 331.80 tCO₂e。'
          },
          {
            id: 'CASE-M06-3', stepLabel: '子題 3｜憑證合規與轉售限制',
            question: '若該廠年底發現有 20 張電證分離 T-REC 未用完，能否再轉賣給下游客戶使用？',
            options: {
              A: '可不限次數自由轉售',
              B: '憑證讓與限一次，不得二次轉售',
              C: '可永久留存10年跨年度抵扣',
              D: '可自動轉換為台灣碳費抵換額度'
            },
            answer: 'B',
            radar: ['憑證讓與限一次', '禁止二次轉售', 'T-REC≠碳權'],
            traps: { A: TRAP_TAGS.NEGATION, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '台灣 T-REC 規定讓與以一次為限（受讓後不得再轉售），且 T-REC 屬綠電屬性憑證而非碳費抵換碳權。'
          }
        ]
      }
    },
    M07: {
      theme: '氣候變遷因應法、台灣碳費與 IFRS S1/S2',
      level: 'L3-法規核心',
      mnemonic: '【口訣】年排 2.5 萬噸起徵：一般 300、優惠 B 100、優惠 A 50，5 月底申報',
      concept: {
        plainDef: '台灣 2050 淨零入法，2026 年正式開徵碳費！年排 2.5 萬噸以上大戶，提自主減量計畫就能把每噸 300 元一般費率大幅降到 100 元（B）或 50 元（A）。',
        acronyms: [
          { code: 'IFRS S2', name: '國際永續準則氣候相關揭露（取代整合 TCFD）' },
          { code: 'MRV', name: '盤查登錄查驗機制' }
        ],
        contrast: [
          { title: '一般費率 300 元 vs 優惠費率 B 100 元', points: ['未提自主減量計畫：300 元/tCO₂e', '達技術標竿指定目標：100 元/tCO₂e'] },
          { title: '優惠費率 A 50 元（最嚴格）', points: ['達行業別指定削減率（接軌 SBTi 4.2%/年）', '可大幅降低 83% 碳費支出'] }
        ],
        fullDetail: '完整法條重點：環境部與金管會推動盤查調和，允許上市櫃公司直接引用環境部範疇一、二查驗結果，免重複盤查；範疇三現階段免強制第三方確信。此外，高碳洩漏風險事業提出自主減量計畫經核准者，第一期享有 0.2 排放量調整係數（惟不重複扣除 2.5 萬噸免徵額）。'
      },
      regulation: {
        oneLiner: '年排2.5萬噸起徵碳費，自主減量享100/50元優惠',
        source: '氣候變遷因應法 第 28 條、第 29 條 & 碳費收費辦法',
        target: '年排放量達 2.5 萬公噸 CO₂e 之電力業、燃氣供應業及製造業（一般費率 300 元；優惠 B 100 元；優惠 A 50 元）',
        duty: '每年 5 月底前依前一年度排放量完成碳費申報及繳納；欲享優惠費率須提出自主減量計畫經中央主管機關審查核定。',
        penalty: '未依期限繳納碳費者，每逾 1 日按滯納金額加徵 0.5% 滯納金（最高 15%），逾期 30 日仍未繳納將移送強制執行並處罰鍰；自主減量未達標須追繳一般費率差額。',
        fullText: '《氣候變遷因應法》第 28 條規定中央主管機關得分階段對排放源徵收碳費；第 29 條規定事業因轉換低碳燃料、採行負排放技術、提升能源效率、使用再生能源或製程改善等溫室氣體減量措施，能有效減少排放量並達指定目標者，得提出自主減量計畫申請核定優惠費率。'
      },
      calcSeed: 0,
      caseCluster: {
        isKaohsiung: true,
        clusterId: 'kaohsiung-carbon-fee',
        title: '高雄大廠年排 2.5 萬公噸碳費與自主減量計畫優惠費率',
        paramsStrip: [
          '📍 場域：高雄小港臨海工業區製造大廠（年排放 85,000 tCO₂e）',
          '📊 關鍵參數：非高碳洩漏｜免徵額 25,000 tCO₂e｜收費排放量 60,000 tCO₂e',
          '🎯 費率對照：一般 300 元｜優惠 B 100 元（技術標竿）｜優惠 A 50 元（行業削減）'
        ],
        scenario: '高雄小港某大型製造廠年度範疇一加範疇二盤查排放量達 85,000 tCO₂e（尚未申請高碳洩漏係數，依規扣除 25,000 tCO₂e 免徵額後收費排放量為 60,000 tCO₂e）。廠務與財務團隊正評估於法定時限前提出自主減量計畫，比較一般費率 300 元、技術標竿優惠費率 B（100 元）與行業別指定削減率優惠費率 A（50 元）之財務衝擊與年度查核風險。',
        questions: [
          {
            id: 'CASE-M07-1', stepLabel: '子題 1｜徵收對象與起徵門檻判別',
            question: '依《碳費收費辦法》，該廠欲取得每公噸 50 元之「優惠費率 A」，須符合哪項法定條件？',
            options: {
              A: '完成ISO 14064-1盤查即自動適用',
              B: '提自主減量計畫且達行業別指定削減率',
              C: '僅須達成技術標竿指定目標即可',
              D: '全額購買國外碳權抵換即可適用'
            },
            answer: 'B',
            radar: ['優惠費率A=50元', '行業別指定削減率', '須提自主減量計畫'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.NEGATION },
            explanation: '年排達 2.5 萬噸之電力/燃氣/製造業為起徵對象；技術標竿對應優惠費率 B（100 元），最嚴格之行業別指定削減率始適用優惠費率 A（50 元）。'
          },
          {
            id: 'CASE-M07-2', stepLabel: '子題 2｜一般費率 vs 優惠費率 A/B 計算',
            question: '該廠年排 85,000 tCO₂e（扣 25,000 t 免徵額），由一般費率 300 元改適用優惠 B（100 元）與優惠 A（50 元），年繳碳費分別為何？',
            options: {
              A: '優惠 B 600 萬；優惠 A 300 萬',
              B: '優惠 B 850 萬；優惠 A 425 萬',
              C: '優惠 B 1,200 萬；優惠 A 600 萬',
              D: '優惠 B 1,800 萬；優惠 A 900 萬'
            },
            answer: 'A',
            radar: ['收費排放量=60,000', 'B=6萬×100=600萬', 'A=6萬×50=300萬'],
            traps: { B: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '收費排放量 = 85,000 - 25,000 = 60,000 tCO₂e；一般費率 1,800 萬、優惠 B 600 萬（省 1,200 萬）、優惠 A 300 萬（省 1,500 萬）。'
          },
          {
            id: 'CASE-M07-3', stepLabel: '子題 3｜自主減量指定目標達成查核',
            question: '若該廠核准優惠費率 B 後，年度查核未達指定目標進度且無不可抗力事由，法律後果為何？',
            options: {
              A: '免予追繳，僅書面口頭警告',
              B: '改按一般費率300元核算並追繳差額',
              C: '自動降級為優惠費率A',
              D: '可延後5年補齊減量額度'
            },
            answer: 'B',
            radar: ['自主減量未達標', '改按一般費率', '追繳差額'],
            traps: { A: TRAP_TAGS.NEGATION, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.THRESHOLD },
            explanation: '自主減量計畫經年度查核未達進度或指定目標者，環境部將改按一般費率 300 元核算並追繳已享有之費率差額。'
          }
        ]
      }
    },
    M08: {
      theme: 'SBTi 1.5°C 路徑、TCFD 與 TNFD 實作',
      level: 'L3-治理揭露',
      mnemonic: '【口訣】SBTi 1.5°C 年減 4.2% 禁抵換；範疇三 ≥40% 必設；百億股本 2026 揭 IFRS',
      concept: {
        plainDef: 'SBTi 要求用科學算減碳（近期目標禁止用碳權抵換！）；TCFD 管「氣候財務風險（實體＋轉型）」；TNFD 用 LEAP 管「自然與生物多樣性風險」。',
        acronyms: [
          { code: 'SBTi', name: '科學基礎減碳目標倡議（1.5°C 年均減量 ≥ 4.2%）' },
          { code: 'TCFD', name: '氣候相關財務揭露（治理/策略/風險管理/指標目標）' },
          { code: 'TNFD', name: '自然相關財務揭露（LEAP：定位/評價/評估/準備）' }
        ],
        contrast: [
          { title: '實體風險（Physical Risk）', points: ['急性：颱風、極端豪雨、工廠淹水', '慢性：海平面上升、長期高溫乾旱缺水'] },
          { title: '轉型風險（Transition Risk）', points: ['政策法規：開徵碳費、歐盟 CBAM', '市場/技術/聲譽：客戶轉單、低碳設備投資'] }
        ],
        fullDetail: '完整框架解析：SBTi Net-Zero Standard 規定，若範疇三排放佔總排放量達 40% 以上，企業必須同步設定範疇三減碳目標；長期淨零目標須達成至少 90% 實質減量，僅最後 ≤ 10% 殘餘排放得以永久性碳移除中和。'
      },
      regulation: {
        oneLiner: '百億上市櫃2026揭IFRS S1/S2，SBTi禁抵換',
        source: 'SBTi Corporate Net-Zero Standard & 金管會接軌 IFRS S1/S2 藍圖',
        target: '實收資本額 100 億元以上上市櫃公司 2026 年起首波適用 IFRS S1/S2；SBTi 範疇三佔比 ≥ 40% 須設目標',
        duty: '依四大支柱揭露氣候轉型計畫、情境分析（如 1.5°C / >2°C）及對財務報表之實質衝擊；SBTi 近期目標不得以碳抵換取代。',
        penalty: '若對外宣稱符合 SBTi 卻以購買碳權充當近期減量，將遭 SBTi 撤銷認可並引發主管機關不實揭露裁罰與反漂綠訴訟。',
        fullText: '金管會推動上市櫃公司分三階段接軌 IFRS S1/S2：2026 年資本額百億以上、2027 年 50–100 億、2028 年全體上市櫃，並要求於年報專章與財務報告同步揭露氣候相關風險與機會。'
      },
      calcSeed: 1,
      caseCluster: {
        title: '科技業 SBTi 目標檢核與 TCFD 風險鑑別',
        paramsStrip: [
          '📍 場域：資本額 120 億元上市電子廠（SBTi＋IFRS S2 規劃）',
          '📊 關鍵參數：範疇一 1 萬＋範疇二 4 萬＋範疇三 15 萬＝20 萬噸',
          '🎯 法規門檻：範疇三 ≥ 40% 必設目標｜資本額百億 2026 適用'
        ],
        scenario: '某資本額 120 億上市電子廠基準年排放：範疇一 1 萬噸、範疇二 4 萬噸、範疇三 15 萬噸（合計 20 萬噸），董事會擬承諾 SBTi 1.5°C 路徑。',
        questions: [
          {
            id: 'CASE-M08-1', stepLabel: '子題 1｜風險分類與框架判別',
            question: '該廠將「環境部 2026 開徵碳費與歐盟 CBAM 衝擊」納入 TCFD 評估，應歸屬於何種風險？',
            options: {
              A: '急性實體風險',
              B: '慢性實體風險',
              C: '政策與法規轉型風險',
              D: 'TNFD 生態系服務依賴'
            },
            answer: 'C',
            radar: ['碳費+CBAM', '政策與法規', '轉型風險'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, B: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '碳定價、碳費與邊境關稅皆屬 TCFD 轉型風險中之「政策與法規風險」。'
          },
          {
            id: 'CASE-M08-2', stepLabel: '子題 2｜範疇三佔比與門檻計算',
            question: '該廠範疇三排放 15 萬噸佔總排放 20 萬噸之比例為何？依 SBTi 規定是否必須設定範疇三減碳目標？',
            options: {
              A: '佔75%（≥40%），必須設範疇三目標',
              B: '佔25%（<40%），免設範疇三目標',
              C: '佔75%，可用買碳權完全取代減量',
              D: '佔30%，僅須設定範疇一目標'
            },
            answer: 'A',
            radar: ['15÷20=75%', '≥40%必設範疇三', '禁止碳抵換取代'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.THRESHOLD },
            explanation: '範疇三佔比 = 15 ÷ 20 = 75% ≥ 40%，依 SBTi 規範必須納入範疇三目標，且不得以碳抵換取代近期目標。'
          },
          {
            id: 'CASE-M08-3', stepLabel: '子題 3｜IFRS S2 適用時程判斷',
            question: '該上市企業實收資本額為 120 億元，依金管會藍圖最遲應於哪一會計年度開始適用 IFRS S1/S2？',
            options: {
              A: '2026年（資本額百億元以上首波）',
              B: '2028年',
              C: '2030年',
              D: '僅中小企業適用'
            },
            answer: 'A',
            radar: ['資本額120億≥100億', '2026首波適用IFRS S1/S2'],
            traps: { B: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '金管會藍圖明定實收資本額達 100 億元以上之上市櫃公司自 2026 會計年度起首波適用 IFRS S1/S2。'
          }
        ]
      }
    },
    M09: {
      theme: '自願減量專案、碳中和與碳移除',
      level: 'L3-專案減量',
      mnemonic: '【口訣】14068 先減量後抵換；自願減量看額外性，國內抵碳費上限 10%',
      concept: {
        plainDef: '不是所有節能都能申請碳權！環境部自願減量專案嚴守「五大原則（額外性、保守性、可量測、可報告、可查驗）」；ISO 14068-1 規定必須先減量、最後才抵換。',
        acronyms: [
          { code: 'ISO 14068-1', name: '碳中和國際標準（取代 PAS 2060，先減量後抵換）' },
          { code: 'ISO 14064-2', name: '專案層級減量與移除量化標準' },
          { code: 'MRV', name: '可量測、可報告、可查驗' }
        ],
        contrast: [
          { title: '避免／減少排放型碳權', points: ['如鍋爐燃料轉換、高效率冰機汰換', '減量額度 = 基線排放 − 專案排放 − 洩漏'] },
          { title: '碳移除型（Removals）', points: ['自然碳匯（造林、藍碳）與技術移除（DAC/BECCS）', 'SBTi 淨零最終殘餘排放僅能使用永久性移除'] }
        ],
        fullDetail: '完整原則解析：額外性（Additionality）包含法規外加性（非法令強制要求）、財務外加性或技術障礙分析。若屬於已動工或法規已強制要求之項目（如大用戶法定必達之低標項目），不具額外性，不得核發減量額度。'
      },
      regulation: {
        oneLiner: '自願減量須具額外性，國內抵碳費上限10%',
        source: '溫室氣體自願減量專案管理辦法 & ISO 14068-1:2023',
        target: '欲向環境部申請減量額度（國內碳權）之專案執行者，須符合五大原則且不得違反法規外加性；抵扣碳費上限依規定設限（如國內額度上限 10% / 國外上限 5%）',
        duty: '專案執行前須先提出計畫書經查驗機構確證並獲環境部註冊，監測期滿經查驗後方核發減量額度。',
        penalty: '已完工始補提申請或違反法規外加性者，環境部不予註冊核發；虛偽宣告碳中和將觸犯公平交易法不實廣告裁罰。',
        fullText: '《溫室氣體自願減量專案管理辦法》規定，減量額度之計入期原則最長為 10 年（造林等移除型最長 20 年或展延），且同一減量措施不得同時申請再生能源憑證（T-REC）與自願減量額度，杜絕重複計算。'
      },
      calcSeed: 0,
      caseCluster: {
        title: '染整廠重油鍋爐改天然氣自願減量專案',
        paramsStrip: [
          '📍 場域：染整廠鍋爐重油改天然氣（申請環境部自願減量專案）',
          '📊 關鍵參數：基線 4,200｜專案 3,050｜洩漏 50 tCO₂e/年',
          '🎯 法規重點：執行前先註冊｜國內碳權抵碳費上限 10%'
        ],
        scenario: '某染整廠擬將舊式重油鍋爐改為天然氣鍋爐並申請環境部自願減量專案，預估基線排放 4,200 tCO₂e/年、專案排放 3,050 tCO₂e/年、洩漏排放 50 tCO₂e/年，同時對外規劃符合 ISO 14068-1 之碳中和路徑。',
        questions: [
          {
            id: 'CASE-M09-1', stepLabel: '子題 1｜額外性與碳中和優先序',
            question: '依據 ISO 14068-1 與自願減量辦法，下列作法何者正確？',
            options: {
              A: '完工運轉2年後再補件申請減量專案',
              B: '先減量後抵換，且專案執行前須先註冊',
              C: '不改鍋爐直買碳權即可宣告14068-1',
              D: '同度綠電並領T-REC與自願減量額度'
            },
            answer: 'B',
            radar: ['先減量後抵換', '執行前註冊=額外性', '禁重複計算'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.NEGATION },
            explanation: 'ISO 14068-1 要求「盤查➔實質減量➔剩餘抵換」，自願減量專案須符合額外性且禁止重複請領 T-REC。'
          },
          {
            id: 'CASE-M09-2', stepLabel: '子題 2｜專案減量額度計算',
            question: '承上題，基線排放 4,200 tCO₂e、專案排放 3,050 tCO₂e、洩漏排放 50 tCO₂e，該專案年度可核發減量額度為何？',
            options: {
              A: '1,100 tCO₂e',
              B: '1,150 tCO₂e',
              C: '1,200 tCO₂e',
              D: '3,050 tCO₂e'
            },
            answer: 'A',
            radar: ['基線 - 專案 - 洩漏', '4,200 - 3,050 - 50', '= 1,100 tCO₂e'],
            traps: { B: TRAP_TAGS.NEGATION, C: TRAP_TAGS.UNIT_FACTOR, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '減量額度 = 4,200 - 3,050 - 50 = 1,100 tCO₂e（切記須扣除洩漏排放）。'
          },
          {
            id: 'CASE-M09-3', stepLabel: '子題 3｜碳費抵換上限判斷',
            question: '若另一家碳費繳納大戶向該廠購買上述國內自願減量額度用於扣抵台灣碳費，依《碳費收費辦法》規定，其扣抵上限原則為何？',
            options: {
              A: '可100%全額扣抵碳費',
              B: '國內額度上限10%（國外額度上限5%）',
              C: '不得用於扣抵任何碳費',
              D: '可抵扣50%碳費'
            },
            answer: 'B',
            radar: ['國內抵換上限 10%', '國外額度上限 5%'],
            traps: { A: TRAP_TAGS.THRESHOLD, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.THRESHOLD },
            explanation: '為防止企業只買碳權不自身減碳，環境部訂有明確抵扣比率上限（國內額度原則不逾收費排放量 10%）。'
          }
        ]
      }
    },
    M10: {
      theme: '碳交易機制（ETS / TCX）與內部碳定價',
      level: 'L3-經濟工具',
      mnemonic: '【口訣】ETS 定總量價浮動，碳費定價格量浮動；影子碳價算 NPV 不扣現金',
      concept: {
        plainDef: '「碳稅／碳費」固定價格但排放量浮動；「總量管制交易 (ETS)」固定總量上限但碳價由市場決定。企業內部則用「影子碳價」提前把碳成本納入資本預算。',
        acronyms: [
          { code: 'ETS', name: '總量管制排放交易制度（Cap-and-Trade，如 EU ETS）' },
          { code: 'TCX', name: '台灣碳權交易所（負責國內外碳權交易平台）' }
        ],
        contrast: [
          { title: '碳費／碳稅（價格確定）', points: ['政府訂定費率（如台灣 300/100/50 元）', '總減量成效隨企業反應浮動'] },
          { title: 'ETS 排放交易（總量確定）', points: ['政府設定排放上限並核發配額', '碳價隨市場供需波動'] }
        ],
        fullDetail: '完整財務意涵：內部碳定價（ICP）分為「影子碳價（Shadow Price，不實際扣款，用於 NPV/IRR 投資評估排序）」與「內部碳費（Internal Carbon Fee，實際向各事業部收取並挹注企業減碳基金）」。台灣未來將由碳費銜接總量管制排放交易（雙軌並行）。'
      },
      regulation: {
        oneLiner: 'TCX限法人開戶交易，減量額度註銷禁炒作',
        source: '氣候變遷因應法 第 34–36 條 & 台灣碳權交易所交易規則',
        target: '於 TCX 交易平台購買或出售減量額度之法人機構（一般個人目前不得直接開戶交易）',
        duty: '交易後之減量額度須於環境部指定資訊平台辦理移轉或註銷，並揭露於永續報告書中。',
        penalty: '於碳交易平台從事操縱價格、虛偽交易或未依規定將已註銷額度重複出售者，依法撤銷資格並追究民刑事責任。',
        fullText: '《氣候變遷因應法》第 36 條授權中央主管機關得委託金融監督管理委員會指定之機構（台灣碳權交易所）辦理減量額度交易事宜，且規範交易所得額度禁止作為投機炒作商品。'
      },
      calcSeed: 2,
      caseCluster: {
        title: '機械集團內部碳定價與碳交易評估',
        paramsStrip: [
          '📍 場域：機械集團熱泵餘熱回收投資與內部碳定價（ICP）',
          '📊 關鍵參數：投資 120 萬｜省電 35 萬/年｜減碳 40 t｜影子碳價 1,500 元',
          '🎯 核心重點：ETS 定總量 vs 碳費定價｜影子碳價無現金流出'
        ],
        scenario: '某機械集團同時評估 A 案（熱泵餘熱回收，投資 120 萬、年省電費 35 萬、年減碳 40 tCO₂e）與建立內部碳定價機制，財務部訂定內部影子碳價為 1,500 元/tCO₂e。',
        questions: [
          {
            id: 'CASE-M10-1', stepLabel: '子題 1｜制度差異判別',
            question: '關於 EU ETS 總量管制排放交易與台灣現行碳費制度之核心差異，下列何者正確？',
            options: {
              A: 'ETS定碳價；碳費定減量總量',
              B: 'ETS鎖定總量由市場定價；碳費由政府定價',
              C: '兩者皆不允許任何碳權交易',
              D: '台灣碳權交易所僅限自然人買賣'
            },
            answer: 'B',
            radar: ['ETS=定總量/價浮動', '碳費=定價格/量浮動'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '總量管制交易（ETS）鎖定總量、價格由市場決定；碳費／碳稅則鎖定單位價格。'
          },
          {
            id: 'CASE-M10-2', stepLabel: '子題 2｜影子碳價財務試算',
            question: '承上題，A 案納入每公噸 1,500 元影子碳價後，年碳效益與含碳價簡單回收期分別為何？',
            options: {
              A: '碳效益 6 萬元；回收期 2.93 年',
              B: '碳效益 60 萬元；回收期 1.26 年',
              C: '碳效益 6 萬元；回收期 3.43 年',
              D: '碳效益 4 萬元；回收期 3.08 年'
            },
            answer: 'A',
            radar: ['40×1,500÷10,000=6萬', '35+6=41萬', '120÷41=2.93年'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '年碳效益 = 40 × 1,500 ÷ 10,000 = 6 萬元；總效益 = 35 + 6 = 41 萬元；回收期 = 120 ÷ 41 ≈ 2.93 年。'
          },
          {
            id: 'CASE-M10-3', stepLabel: '子題 3｜管理用途與會計邊界判斷',
            question: '該集團採用「影子碳價（Shadow Price）」評估投資案時，是否會於當年度損益表產生實際現金支出？',
            options: {
              A: '會，須直接繳交給國稅局',
              B: '不會，僅作資本預算排序無現金流出',
              C: '會，強制轉列員工福利金',
              D: '可直接抵扣歐盟 CBAM 憑證'
            },
            answer: 'B',
            radar: ['影子碳價', '無實際現金流出', '投資排序工具'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.STATUTE_MIX },
            explanation: '影子碳價是虛擬評估價格，不產生實際現金流；若要實際向部門扣款成立減碳基金則稱為「內部碳費」。'
          }
        ]
      }
    },
    M11: {
      theme: '範疇三（15 類）盤查與產品碳足跡 PCF',
      level: 'L3-價值鏈盤查',
      mnemonic: '【口訣】數據精度：供應商實測 > 平均 > 支出法；14067 嚴禁碳抵換歸零',
      concept: {
        plainDef: '製造業 70% 以上碳排往往藏在上下游價值鏈（範疇三／ISO 14064-1 類別 3–6）！計算方法優先序：供應商特定法（最準）> 平均數據法 > 支出法（最粗）。',
        acronyms: [
          { code: 'ISO 14067', name: '產品碳足跡量化標準（LCA 生命週期評估）' },
          { code: 'PCF', name: '產品碳足跡（搖籃到大門 B2B / 搖籃到墳墓 B2C）' },
          { code: 'LCA', name: '生命週期評估（原料➔製造➔運輸➔使用➔廢棄）' }
        ],
        contrast: [
          { title: '供應商特定數據法（Primary Data）', points: ['向供應商取得實測碳足跡或排放數據', '精確度最高，能反映供應商減碳成效'] },
          { title: '支出法（Spend-based Method）', points: ['採購金額 × 投入產出排放因子', '快速熱點篩選，但無法反映供應商實質減碳'] }
        ],
        fullDetail: '完整對照解析：ISO 14064-1:2018 類別 3（運輸）、類別 4（組織使用之產品，含範疇三類別 1 購買商品）、類別 5（與組織產品使用相關）、類別 6（其他間接）。產品碳足跡 ISO 14067 嚴格要求明定「功能單位（Functional Unit）」或「宣告單位（Declared Unit，用於搖籃到大門）」。'
      },
      regulation: {
        oneLiner: '範疇三優先取供應商實測數據，14067禁碳抵換',
        source: 'ISO 14067:2018 & GHG Protocol Corporate Value Chain (Scope 3)',
        target: '出口品牌供應鏈與製造業大廠（範疇三 15 項類別須先做重大性鑑別，優先盤查佔比高之類別 1 採購與類別 4/9 運輸）',
        duty: '依數據品質階層逐步由支出法升級為供應商特定數據法；B2B 半成品採「搖籃到大門（Cradle-to-Gate）」並使用宣告單位。',
        penalty: '若僅長期使用粗略支出法而未建立供應商一級數據，將無法回應國際品牌查核與歐盟數位產品護照（DPP）要求，面臨掉單風險。',
        fullText: 'ISO 14067:2018 規定產品碳足跡不得以碳抵換（Carbon Offsetting）扣減產品本身之碳足跡數值；若單一單元過程貢獻度低於截斷準則（Cut-off Criteria，常為 1% 且總和不逾 5%），須說明理由並記錄於報告。'
      },
      calcSeed: 3,
      caseCluster: {
        title: '電子零組件廠範疇三類別 1 與產品碳足跡盤查',
        paramsStrip: [
          '📍 場域：零組件廠外購鋁材 100 公噸（範疇三類別 1 / ISO 類別 4）',
          '📊 關鍵參數：供應商實測 8.5 vs 產業平均 11.0 tCO₂e/t',
          '🎯 法規重點：供應商特定法最準｜ISO 14067 禁碳抵換扣減'
        ],
        scenario: '某零組件廠採購鋁材 100 公噸（供應商提供實測碳足跡 8.5 tCO₂e/t 鋁，而產業平均係數為 11.0 tCO₂e/t），同時評估 B2B 產品碳足跡系統邊界。',
        questions: [
          {
            id: 'CASE-M11-1', stepLabel: '子題 1｜類別與數據品質判別',
            question: '上述採購鋁材之排放歸屬與最優先計算方法，下列何者正確？',
            options: {
              A: '範疇三類1（ISO類4），採供應商特定法',
              B: '屬範疇二，應優先採支出法',
              C: '屬範疇一，應採產業平均係數',
              D: 'B2B半成品不得採搖籃到大門邊界'
            },
            answer: 'A',
            radar: ['購買原物料=範疇三類1', 'ISO類4', '供應商特定法最準'],
            traps: { B: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.NEGATION },
            explanation: '外購原物料屬 GHG Protocol 範疇三類別 1（對應 ISO 14064-1 類別 4），數據精確度以供應商特定法最高。'
          },
          {
            id: 'CASE-M11-2', stepLabel: '子題 2｜採購排放量差異計算',
            question: '承上題，採用供應商實測數據（8.5 tCO₂e/t）相較於產業平均係數（11.0 tCO₂e/t），可如實反映多少範疇三減量效益？',
            options: {
              A: '250 tCO₂e（850 vs 1,100）',
              B: '25 tCO₂e',
              C: '850 tCO₂e',
              D: '2,500 tCO₂e'
            },
            answer: 'A',
            radar: ['100×(11.0-8.5)', '= 250 tCO₂e'],
            traps: { B: TRAP_TAGS.UNIT_FACTOR, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '平均係數估算 = 1,100 tCO₂e；供應商實測 = 850 tCO₂e；兩者差異 = 250 tCO₂e。'
          },
          {
            id: 'CASE-M11-3', stepLabel: '子題 3｜ISO 14067 抵換禁令判斷',
            question: '該廠擬購買 850 噸國外碳權，直接將鋁材產品碳足跡報告數值修改為「0 kgCO₂e」，是否符合 ISO 14067:2018 規定？',
            options: {
              A: '符合，黃金標準碳權即可歸零',
              B: '不符合！14067禁止碳抵換扣減PCF',
              C: '僅允許以碳權扣減50%',
              D: '只要客戶書面同意即可歸零'
            },
            answer: 'B',
            radar: ['ISO 14067', '禁止碳抵換扣減PCF'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.THRESHOLD, D: TRAP_TAGS.NEGATION },
            explanation: 'ISO 14067 嚴格禁止以碳抵換扣減產品生命週期碳足跡數值，抵換資訊須分開揭露。'
          }
        ]
      }
    },
    M12: {
      theme: '歐盟 CBAM 正式期規則與供應鏈減碳',
      level: 'L4-跨境合規',
      mnemonic: '【口訣】CBAM 50 噸門檻，2026–28 預設加成 10/20/30%，台碳費可抵、碳權禁抵',
      concept: {
        plainDef: '2026 年歐盟 CBAM 進入正式期！鎖定鋼鐵、鋁、水泥、化肥、電力、氫氣六大類（含螺絲扣件）；提供實測數據免受預設值加成懲罰，台灣已繳碳費可檢據抵扣！',
        acronyms: [
          { code: 'CBAM', name: '歐盟碳邊境調整機制（2026 正式期開徵憑證）' },
          { code: 'SEEg', name: '單位產品內含排放強度（複雜貨物須含前驅物排放）' },
          { code: 'PCF', name: '產品碳足跡與隱含排放（Embedded Emissions）' }
        ],
        contrast: [
          { title: '簡單貨物 vs 複雜貨物（SEEg）', points: ['簡單貨物：僅計入製程自身直接／間接排放', '複雜貨物（如鋼鐵扣件）：須加計前驅物（盤元鋼材）內含排放'] },
          { title: '實測數據 vs 歐盟預設值', points: ['實測查驗：無懲罰加成，可扣減台灣已實繳碳費', '預設值：2026 加成 10%、2027 加成 20%、2028 加成 30%'] }
        ],
        fullDetail: '完整規則解析：歐盟 2025/2026 簡化方案確立「單一進口商年進口淨重 50 公噸以下」豁免 CBAM 義務（涵蓋約 90% 小型進口商但仍管制 99% 排放量）。CBAM 應購憑證數量隨 EU ETS 免費配額於 2026–2034 年逐步退場而逐年攀升。'
      },
      regulation: {
        oneLiner: 'CBAM 50噸豁免，預設加成10–30%，台碳費可抵',
        source: '歐盟 CBAM 規則 (EU) 2023/956 & 2026 正式期簡化修正案',
        target: '進口鋼鐵/螺絲扣件、鋁、水泥、化肥、電力、氫氣至歐盟，且年進口淨重超過 50 公噸之授權申報人（預設值 2026–2028 懲罰加成 10%/20%/30%）',
        duty: '出口製造商須建立製程級隱含排放盤查（依歐盟方法學區分簡單/複雜貨品並計算 SEEg），由認可查驗機構查證並提供原產國已付碳價憑證。',
        penalty: '歐盟進口商未依規定繳交足夠 CBAM 憑證者，每缺少 1 公噸憑證將處比照 EU ETS 之高額罰款（逾 100 歐元/噸）且仍須補買憑證。',
        fullText: 'CBAM 正式期計算邏輯為：複雜貨物 SEEg = 製程歸屬排放強度 + Σ(前驅物耗用量 × 前驅物 SEEg)；應購憑證數 = [SEEg − 對應 EU ETS 免費配額調整量] × 進口噸數，並扣除原產國實際已支付之有效碳價。'
      },
      calcSeed: 4,
      caseCluster: {
        isKaohsiung: true,
        clusterId: 'kaohsiung-steel-cbam',
        title: '高雄鋼鐵／扣件廠歐盟 CBAM 簡單與複雜貨物 (SEEg)',
        paramsStrip: [
          '📍 場域：高雄岡山鋼鐵／扣件廠（出口歐盟 CN 7318 螺絲 400 公噸）',
          '📊 關鍵參數：前驅物盤元 1.75＋廠內製程 0.45＝SEEg 2.20 tCO₂e/t',
          '🎯 法規門檻：豁免 50 噸｜免費基準 1.20｜EU 碳價 €80/t｜台碳費可抵'
        ],
        scenario: '高雄岡山某螺絲扣件出口大廠全年外銷歐盟單一授權申報人 CN 7318 鋼鐵螺絲 400 公噸。每生產 1 公噸成品螺絲須耗用上游盤元鋼材前驅物（內含排放 1.75 tCO₂e/t 成品）並產生廠內成型與熱處理製程歸屬排放 0.45 tCO₂e/t。當年歐盟免費配額基準抵減為 1.20 tCO₂e/t，EU ETS 碳價假設 €80/tCO₂e，該廠同時檢討台灣已繳碳費抵減與自願碳權法規限制。',
        questions: [
          {
            id: 'CASE-M12-1', stepLabel: '子題 1｜簡單 vs 複雜貨物邊界判別',
            question: '依歐盟 CBAM 方法學，高雄扣件廠使用外購盤元鋼材加工製成 CN 7318 螺絲扣件，其貨品分類與邊界為何？',
            options: {
              A: '屬簡單貨物，免計入上游盤元排放',
              B: '屬複雜貨物，須計入盤元前驅物排放',
              C: '螺絲扣件非屬CBAM鋼鐵納管品項',
              D: '未達500公噸門檻可免予申報'
            },
            answer: 'B',
            radar: ['使用盤元前驅物=複雜貨物', 'CN 7318納管', '豁免門檻50公噸'],
            traps: { A: TRAP_TAGS.STATUTE_MIX, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.THRESHOLD },
            explanation: '扣件製程投入已納管之前驅物（盤元鋼材），屬 CBAM「複雜貨物（Complex Goods）」，須加計前驅物內含排放；且 400 噸 > 50 噸豁免門檻。'
          },
          {
            id: 'CASE-M12-2', stepLabel: '子題 2｜內含排放強度 SEEg 與憑證計算',
            question: '承上題，盤元前驅物 1.75＋廠內製程 0.45＝SEEg 2.20 tCO₂e/t，扣免費基準 1.20 後出口 400 噸（€80/t），SEEg 與憑證費為何？',
            options: {
              A: 'SEEg 2.20；400張憑證（€32,000）',
              B: 'SEEg 0.45；180張憑證（€14,400）',
              C: 'SEEg 2.20；880張憑證（€70,400）',
              D: 'SEEg 1.75；220張憑證（€17,600）'
            },
            answer: 'A',
            radar: ['SEEg=1.75+0.45=2.20', '(2.20-1.20)×400=400張', '400×€80=€32,000'],
            traps: { B: TRAP_TAGS.BASELINE, C: TRAP_TAGS.NEGATION, D: TRAP_TAGS.UNIT_FACTOR },
            explanation: '複雜貨物 SEEg = 1.75 + 0.45 = 2.20 tCO₂e/t；應購憑證 = (2.20 - 1.20) × 400 = 400 張；費用 = 400 × €80 = €32,000。'
          },
          {
            id: 'CASE-M12-3', stepLabel: '子題 3｜CBAM 憑證與碳費抵減門檻',
            question: '該扣件廠為降低 CBAM 衝擊，關於台灣碳費抵減、預設值懲罰與自願碳權使用，何者正確？',
            options: {
              A: '台實繳碳費可抵；自願碳權禁抵CBAM',
              B: '台實繳碳費不得於CBAM中抵減',
              C: '採歐盟預設值免加成懲罰最划算',
              D: '買國外自願碳權可全額抵扣CBAM'
            },
            answer: 'A',
            radar: ['台灣實繳碳費可抵減', '自願碳權禁抵CBAM', '預設值加成10/20/30%'],
            traps: { B: TRAP_TAGS.NEGATION, C: TRAP_TAGS.STATUTE_MIX, D: TRAP_TAGS.NEGATION },
            explanation: '出口國實際已支付且未退稅之有效碳價（如台灣碳費）可檢據抵減 CBAM 憑證；自願性碳權嚴禁抵扣，採預設值 2026–28 將加成 10%/20%/30%。'
          }
        ]
      }
    }
  };

  // ==================== 7. XSS-SAFE SEMANTIC HIGHLIGHTER (TreeWalker + DocumentFragment) ====================
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'BUTTON', 'A', 'SVG', 'NOSCRIPT']);

  const SEMANTIC_REGEX = new RegExp(
    '(' +
      // Group 1: Red Bold Negations
      '(?:不包含|不得|不允許|不逾|不予採計|非屬|免予|禁止|不可重複|不予核發|未達)' +
    ')|(' +
      // Group 2: Green Pill Acronyms & Standards
      '(?:ISO\\s*14064-[123](?::201[89])?|ISO\\s*14067(?::2018)?|ISO\\s*14068-1(?::2023)?|ISO\\s*50001(?::2018)?|ISO\\s*50015|IFRS\\s*S[12]|T-REC|CBDR|CBAM|GHG|GWP|LCA|PCF|CFP|SBTi|IPMVP|MRV|CPPA|TCFD|TNFD|ESCO|EnPI|EnB|SEU|COP|EER)' +
    ')|(' +
      // Group 3: Blue Bold Thresholds, Percentages, Coefficients
      '(?:2\\.5\\s*萬公噸|2\\.5\\s*萬|25,000|5,000\\s*kW|800\\s*kW|50\\s*公噸|0\\.601|0\\.509|0\\.494|0\\.474|3\\.517|0\\.86|4\\.2%|0\\.5%|3%|5%|10%|20%|30%|40%|300\\s*元|100\\s*元|50\\s*元)' +
    ')',
    'g'
  );

  function shouldSkipNode(node) {
    let p = node.parentNode;
    while (p && p.nodeType === 1) {
      if (SKIP_TAGS.has(p.tagName)) return true;
      if (p.classList && (
        p.classList.contains('nz-no-hl') ||
        p.classList.contains('nz-hl-neg') ||
        p.classList.contains('nz-hl-num') ||
        p.classList.contains('nz-hl-term')
      )) {
        return true;
      }
      p = p.parentNode;
    }
    return false;
  }

  function applySemanticHighlight(rootEl) {
    if (!rootEl || typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') return 0;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (shouldSkipNode(node)) return NodeFilter.FILTER_REJECT;
        SEMANTIC_REGEX.lastIndex = 0;
        return SEMANTIC_REGEX.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });

    const targets = [];
    let cur;
    while ((cur = walker.nextNode())) {
      targets.push(cur);
    }

    let replacedCount = 0;
    targets.forEach(function (textNode) {
      const txt = textNode.nodeValue;
      SEMANTIC_REGEX.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let match;
      while ((match = SEMANTIC_REGEX.exec(txt)) !== null) {
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(txt.slice(lastIdx, match.index)));
        }
        const span = document.createElement('span');
        if (match[1]) {
          span.className = 'nz-hl-neg';
          span.textContent = match[1];
        } else if (match[2]) {
          span.className = 'nz-hl-term';
          span.textContent = match[2];
        } else if (match[3]) {
          span.className = 'nz-hl-num';
          span.textContent = match[3];
        }
        frag.appendChild(span);
        lastIdx = SEMANTIC_REGEX.lastIndex;
        replacedCount++;
      }
      if (lastIdx < txt.length) {
        frag.appendChild(document.createTextNode(txt.slice(lastIdx)));
      }
      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });
    return replacedCount;
  }

  // ==================== 8. EXAMINER PERSPECTIVE: RADAR & 5 TRAP TAGS ====================
  function extractRadarKeywords(q) {
    if (!q || typeof q !== 'object') return ['審題關鍵字', '法條門檻', '單位檢核'];
    if (Array.isArray(q.radar) && q.radar.length) return q.radar.slice(0, 3);
    const corpus = String(q.question || '') + ' ' + String(q.explanation || '');
    const hits = [];
    const patterns = [
      { re: /不包含|不得|不允許|非屬|免予|禁止|錯誤|何者為非/, label: '⚠️ 否定詞審題' },
      { re: /2\.5\s*萬|25,000|50\s*公噸|800\s*kW|5,000\s*kW|40%|10%|5%/, label: '法定門檻數值' },
      { re: /0\.474|0\.494|0\.509|kWh|tCO₂e|kgCO₂e|kcal|COP|EER|三次方|親和定律/, label: '單位與係數換算' },
      { re: /非常規調整|常規調整|靜態因子|基線|EnB|IPMVP|選項\s*[ABCD]/, label: 'IPMVP 基線與選項' },
      { re: /範疇一|範疇二|範疇三|類別\s*[1-6]|位置基礎|市場基礎|雙重報導/, label: '盤查邊界與範疇' },
      { re: /碳費|優惠費率|CBAM|SBTi|TCFD|TNFD|1406[478]|50001|T-REC|CPPA/, label: '法規與國際標準' }
    ];
    for (let i = 0; i < patterns.length; i++) {
      if (patterns[i].re.test(corpus)) hits.push(patterns[i].label);
      if (hits.length >= 3) break;
    }
    if (hits.length === 0) hits.push('核心定義判讀', '制度邊界比對');
    return hits.slice(0, 3);
  }

  function classifyTrapTag(q, optKey) {
    if (q && q.traps && q.traps[optKey]) return q.traps[optKey];
    const optText = (q && q.options && q.options[optKey]) ? String(q.options[optKey]) : '';
    const stem = String((q && q.question) || '') + ' ' + optText;
    if (/不包含|不得|不允許|免予|禁止|非屬|完全|一律|皆/.test(optText)) return TRAP_TAGS.NEGATION;
    if (/基線|調整|靜態因子|常規|非常規|EnB|選項\s*[ABCD]/.test(stem)) return TRAP_TAGS.BASELINE;
    if (/\d+(?:[.,]\d+)?\s*(?:kWh|kW|tCO|kgCO|萬元|%|Hz|m³|張|年|歐元|kcal)/.test(optText)) return TRAP_TAGS.UNIT_FACTOR;
    if (/門檻|萬公噸|25,000|50\s*公噸|800|5,000|10%|5%|40%|上限/.test(stem)) return TRAP_TAGS.THRESHOLD;
    return TRAP_TAGS.STATUTE_MIX;
  }

  // ==================== 9. EBBINGHAUS SPACED REPETITION (1/3/7/21d, 2 CONSECUTIVE CORRECT) ====================
  function updateSrsEbbinghaus(srsMap, qId, isCorrect, isGuess, nowMs) {
    const map = (srsMap && typeof srsMap === 'object') ? srsMap : {};
    const id = String(qId || '').trim();
    if (!id) return map;
    const now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    const dayMs = 86400000;
    const prev = map[id] || { streak: 0, stage: 0, consecutiveCorrect: 0, redAlert: false, nextReviewAt: 0, updatedAt: 0 };

    if (!isCorrect || isGuess) {
      map[id] = {
        streak: 0,
        stage: 0,
        consecutiveCorrect: 0,
        redAlert: true,
        intervalDays: EBBINGHAUS_DAYS[0],
        nextReviewAt: now + EBBINGHAUS_DAYS[0] * dayMs,
        updatedAt: now
      };
    } else {
      const nextConsec = (Number(prev.consecutiveCorrect) || 0) + 1;
      const wasRed = Boolean(prev.redAlert);
      // Require 2 consecutive correct answers to clear red alert
      const stillRed = wasRed ? (nextConsec < 2) : false;
      const nextStage = Math.min(EBBINGHAUS_DAYS.length - 1, (Number(prev.stage) || 0) + (stillRed ? 0 : 1));
      const days = stillRed ? EBBINGHAUS_DAYS[0] : EBBINGHAUS_DAYS[nextStage];
      map[id] = {
        streak: (Number(prev.streak) || 0) + 1,
        stage: nextStage,
        consecutiveCorrect: nextConsec,
        redAlert: stillRed,
        intervalDays: days,
        nextReviewAt: now + days * dayMs,
        updatedAt: now
      };
    }
    return map;
  }

  // ==================== 10. GAS UNION-ACCUMULATE + LAST-WRITE-WINS MERGE ====================
  function mergeGasProgress(localState, remoteState) {
    const loc = (localState && typeof localState === 'object') ? localState : {};
    const rem = (remoteState && typeof remoteState === 'object') ? remoteState : {};

    // Union-Accumulate for completedModules
    const modSet = new Set([
      ...(Array.isArray(loc.completedModules) ? loc.completedModules : []),
      ...(Array.isArray(rem.completedModules) ? rem.completedModules : [])
    ]);

    // Last-Write-Wins per key for srsMap
    const mergedSrs = {};
    const allSrsKeys = new Set([
      ...Object.keys(loc.srsMap || {}),
      ...Object.keys(rem.srsMap || {})
    ]);
    allSrsKeys.forEach(function (k) {
      const a = loc.srsMap && loc.srsMap[k];
      const b = rem.srsMap && rem.srsMap[k];
      if (!a) { mergedSrs[k] = b; return; }
      if (!b) { mergedSrs[k] = a; return; }
      const ta = Number(a.updatedAt || a.nextReviewAt || 0);
      const tb = Number(b.updatedAt || b.nextReviewAt || 0);
      mergedSrs[k] = tb >= ta ? b : a;
    });

    // Union-Accumulate for wrongQuestionIds unless cleared (redAlert === false) in LWW srsMap
    const wrongSet = new Set([
      ...(Array.isArray(loc.wrongQuestionIds) ? loc.wrongQuestionIds : []),
      ...(Array.isArray(rem.wrongQuestionIds) ? rem.wrongQuestionIds : [])
    ]);
    Object.keys(mergedSrs).forEach(function (k) {
      if (mergedSrs[k] && mergedSrs[k].redAlert === false && mergedSrs[k].consecutiveCorrect >= 2) {
        wrongSet.delete(k);
      }
    });

    const locTs = Number(loc.updatedAt || 0);
    const remTs = Number(rem.updatedAt || 0);
    const mergedReasons = Object.assign({}, remTs > locTs ? (loc.errorReasons || {}) : (rem.errorReasons || {}), remTs > locTs ? (rem.errorReasons || {}) : (loc.errorReasons || {}));

    return {
      completedModules: Array.from(modSet).sort(),
      wrongQuestionIds: Array.from(wrongSet).slice(0, 500),
      srsMap: mergedSrs,
      errorReasons: mergedReasons,
      updatedAt: Math.max(locTs, remTs, Date.now())
    };
  }

  // ==================== 11. INDEXEDDB OFFLINE CACHE (NetZeroOfflineDB) ====================
  const OfflineDB = (function () {
    let dbPromise = null;

    function open() {
      if (typeof indexedDB === 'undefined') return Promise.resolve(null);
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function (resolve) {
        try {
          const req = indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = function (ev) {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
            if (!db.objectStoreNames.contains('bank')) db.createObjectStore('bank');
          };
          req.onsuccess = function (ev) { resolve(ev.target.result); };
          req.onerror = function () { resolve(null); };
        } catch (e) {
          resolve(null);
        }
      });
      return dbPromise;
    }

    function get(store, key) {
      return open().then(function (db) {
        if (!db) return null;
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction(store, 'readonly');
            const req = tx.objectStore(store).get(key);
            req.onsuccess = function () { resolve(req.result !== undefined ? req.result : null); };
            req.onerror = function () { resolve(null); };
          } catch (e) { resolve(null); }
        });
      });
    }

    function put(store, key, val) {
      return open().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).put(val, key);
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
          } catch (e) { resolve(false); }
        });
      });
    }

    function clearStore(store) {
      return open().then(function (db) {
        if (!db) return false;
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).clear();
            tx.oncomplete = function () { resolve(true); };
            tx.onerror = function () { resolve(false); };
          } catch (e) { resolve(false); }
        });
      });
    }

    function checkVersionAndBust(currentBankVersion) {
      const ver = String(currentBankVersion || 'offline-fallback');
      return get('kv', 'bankVersion').then(function (storedVer) {
        if (storedVer && storedVer !== ver) {
          return clearStore('bank').then(function () {
            return put('kv', 'bankVersion', ver).then(function () { return { busted: true, version: ver }; });
          });
        }
        return put('kv', 'bankVersion', ver).then(function () { return { busted: false, version: ver }; });
      });
    }

    return { open: open, get: get, put: put, clearStore: clearStore, checkVersionAndBust: checkVersionAndBust };
  })();

  // ==================== 12. API KEY VAULT (15-MIN IDLE AUTO-LOCK + ONE-CLICK BURN) ====================
  const ApiKeyVault = (function () {
    let locked = false;
    let lastActivityAt = Date.now();
    let timerId = null;
    let statusCb = null;

    function getRaw() {
      try {
        return (typeof localStorage !== 'undefined' && localStorage.getItem(API_KEY_STORAGE)) || '';
      } catch (e) {
        return '';
      }
    }

    function hasKey() {
      return Boolean(getRaw());
    }

    function getActiveKey() {
      if (locked) return '';
      if (Date.now() - lastActivityAt >= IDLE_LOCK_MS) {
        lock('閒置超過 15 分鐘已自動鎖定');
        return '';
      }
      touch();
      return getRaw();
    }

    function saveKey(val) {
      const clean = String(val || '').trim();
      if (!clean) return false;
      try {
        localStorage.setItem(API_KEY_STORAGE, clean);
        locked = false;
        lastActivityAt = Date.now();
        notify();
        return true;
      } catch (e) {
        return false;
      }
    }

    function lock(reason) {
      if (!hasKey()) return;
      locked = true;
      notify(reason || '已手動鎖定金鑰');
    }

    function unlock() {
      if (!hasKey()) return false;
      locked = false;
      lastActivityAt = Date.now();
      notify('已解鎖金鑰（15 分鐘閒置自動鎖定）');
      return true;
    }

    function burnKey() {
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem('gemini_api_key');
      } catch (e) {}
      locked = false;
      lastActivityAt = Date.now();
      notify('已一鍵銷毀本機金鑰');
      return true;
    }

    function touch() {
      lastActivityAt = Date.now();
    }

    function getStatus() {
      const present = hasKey();
      const remainingMs = present && !locked ? Math.max(0, IDLE_LOCK_MS - (Date.now() - lastActivityAt)) : 0;
      return {
        hasKey: present,
        locked: present ? locked : false,
        remainingMin: Math.ceil(remainingMs / 60000)
      };
    }

    function notify(msg) {
      if (typeof statusCb === 'function') {
        try { statusCb(getStatus(), msg); } catch (e) {}
      }
    }

    function startIdleMonitor(cb) {
      statusCb = cb || statusCb;
      if (typeof window !== 'undefined' && !timerId) {
        ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (evName) {
          window.addEventListener(evName, touch, { passive: true });
        });
        timerId = setInterval(function () {
          if (hasKey() && !locked && (Date.now() - lastActivityAt >= IDLE_LOCK_MS)) {
            lock('閒置 15 分鐘已自動鎖定金鑰');
          } else {
            notify();
          }
        }, 30000);
      }
      notify();
    }

    return {
      hasKey: hasKey,
      getActiveKey: getActiveKey,
      saveKey: saveKey,
      lock: lock,
      unlock: unlock,
      burnKey: burnKey,
      touch: touch,
      getStatus: getStatus,
      startIdleMonitor: startIdleMonitor
    };
  })();

  // ==================== 13. OBSIDIAN VAULT 7-THEME / 5-LEVEL MARKDOWN GENERATOR ====================
  function buildObsidianMarkdown(unitId, appState) {
    const id = String(unitId || 'M01').toUpperCase();
    const u = UNIT_STUDY_DATA[id] || UNIT_STUDY_DATA.M01;
    const st = appState || {};
    const done = Array.isArray(st.completedModules) ? st.completedModules : [];
    const wrongIds = Array.isArray(st.wrongQuestionIds) ? st.wrongQuestionIds : [];
    const today = new Date().toISOString().slice(0, 10);

    const lines = [
      '---',
      `title: "iPAS 淨零中級 ${id}｜${u.theme}"`,
      'vault_theme: "04-淨零碳規劃與永續治理"',
      `taxonomy_level: "${u.level}"`,
      'ipas_level: "中級"',
      `unit: "${id}"`,
      `completed_progress: "${done.length}/12"`,
      `tags: [iPAS淨零中級, ${id}, 淨零碳規劃管理, 考官陷阱整理]`,
      `updated: ${today}`,
      '---',
      '',
      `# ${id}｜${u.theme}`,
      '',
      '## 1. 主題觀念',
      `- **白話定義**：${u.concept.plainDef}`,
      ...u.concept.acronyms.map(function (a) { return `- **[${a.code}]**：${a.name}`; }),
      '',
      '## 2. 法規四格拆解',
      `- **法源**：${u.regulation.source}`,
      `- **適用對象與門檻**：${u.regulation.target}`,
      `- **義務與時限**：${u.regulation.duty}`,
      `- **罰則警示**：${u.regulation.penalty}`,
      '',
      '## 3. 五步計算與易錯陷阱',
      `- 檢核步驟：\`已知參數 ➔ 公式代入 ➔ 逐步拆解 ➔ 單位檢核 ➔ 易錯陷阱提醒\``,
      `- 常見五大考官陷阱：${Object.values(TRAP_TAGS).join('、')}`,
      '',
      '## 4. 錯題與待複習紅燈清單（艾賓浩斯 1/3/7/21d）',
      ...(wrongIds.length ? wrongIds.slice(0, 20).map(function (wid) {
        const reason = (st.errorReasons && st.errorReasons[wid]) ? `｜錯因：${st.errorReasons[wid]}` : '';
        return `- [ ] \`${wid}\`${reason}`;
      }) : ['- [x] 目前無未清除紅燈錯題'])
    ];
    return lines.join('\n');
  }

  // ==================== 14. RUNTIME DOM CONTROLLER ====================
  let currentUnitId = 'M01';
  let currentCalcState = createCalcState('practice');
  let currentCalcProblem = generateWhatIfProblem('M01', 0);
  let caseAnswers = {}; // { caseQId: { picked, isCorrect, reasonTag, cloneObj, clonePicked } }
  let unitErrorStreak = {}; // { M01: 0..3 }
  let brakeTimerId = null;
  let noticeSummary = parseOfficialNotices(null);
  let pureOfflineMode = false;
  let drawerQuizItems = [];
  let drawerAnswers = {}; // { qId: { picked, isCorrect, reasonTag, cloneObj, clonePicked } }
  let drawerOpen = false;
  let sidebarOpen = false;
  let activePopoverTimer = null;

  function getAppBridge() {
    return rootObj.__IPAS_APP_BRIDGE__ || null;
  }

  function getSafeAppState() {
    const bridge = getAppBridge();
    if (bridge && typeof bridge.getState === 'function') return bridge.getState();
    return { completedModules: [], questions: [], wrongQuestionIds: [], srsMap: {}, errorReasons: {} };
  }

  function callAppToast(msg) {
    if (typeof rootObj.showToast === 'function') {
      rootObj.showToast(msg);
    }
  }

  function debounce(fn, waitMs) {
    let tid = null;
    return function () {
      const ctx = this;
      const args = arguments;
      clearTimeout(tid);
      tid = setTimeout(function () { fn.apply(ctx, args); }, waitMs);
    };
  }

  // --- Progress Sync (Single Source of Truth) ---
  function syncProgressUI() {
    const st = getSafeAppState();
    const doneArr = Array.isArray(st.completedModules) ? Array.from(new Set(st.completedModules)) : [];
    const doneCount = doneArr.length;
    const totalUnits = 12;
    const pct = Math.round((doneCount / totalUnits) * 100);

    // 1. Left sidebar progress bar & read chapters count
    const barEl = document.getElementById('nzSidebarProgressBar');
    if (barEl) barEl.style.width = pct + '%';
    const sideText = document.getElementById('nzSidebarProgressText');
    if (sideText) sideText.textContent = `已讀章節數：${doneCount} / ${totalUnits}（${pct}%）`;

    // 2. Top Micro-Dashboard Bar
    const microRead = document.getElementById('nzMicroReadText');
    if (microRead) microRead.textContent = `已讀 ${doneCount}/${totalUnits}`;

    // Mastery calculation
    const srsKeys = Object.keys(st.srsMap || {});
    let mastered = 0;
    let redCount = 0;
    srsKeys.forEach(function (k) {
      const item = st.srsMap[k];
      if (!item) return;
      if (item.redAlert) redCount++;
      else if ((item.streak || 0) >= 1) mastered++;
    });
    const answeredCount = Object.keys(st.examAnswers || {}).length;
    let masteryPct = 0;
    if (srsKeys.length > 0) {
      masteryPct = Math.round((mastered / srsKeys.length) * 100);
    } else if (answeredCount > 0 && Array.isArray(st.questions) && st.questions.length > 0) {
      masteryPct = Math.min(100, Math.round((doneCount / totalUnits) * 100));
    } else {
      masteryPct = pct;
    }

    const microMastery = document.getElementById('nzMicroMasteryText');
    if (microMastery) {
      microMastery.textContent = redCount > 0
        ? `精熟度 ${masteryPct}%（紅燈 ${redCount}）`
        : `精熟度 ${masteryPct}%`;
    }

    // 3. Countdown & warnings in Micro-Dashboard
    renderNoticeCountdown();

    // 4. Sync existing KPI cards
    const kpiMod = document.getElementById('kpiModuleProgress');
    if (kpiMod) kpiMod.textContent = `${doneCount} / ${totalUnits}`;
    const kpiRate = document.getElementById('kpiModuleRate');
    if (kpiRate) kpiRate.textContent = `完成率 ${pct}%`;

    // 5. Render chapter list inside left drawer
    renderSidebarChapters(doneArr);

    // 6. Mirror progress to IndexedDB asynchronously
    OfflineDB.put('kv', 'progressSnapshot', {
      completedModules: doneArr,
      wrongQuestionIds: st.wrongQuestionIds || [],
      srsMap: st.srsMap || {},
      errorReasons: st.errorReasons || {},
      updatedAt: Date.now()
    });
  }

  function renderNoticeCountdown() {
    const el = document.getElementById('nzMicroCountdown');
    if (!el) return;
    const ns = noticeSummary || parseOfficialNotices(null);
    const parts = [];
    if (ns.daysToExam !== null && ns.daysToExam >= 0) {
      const cls = ns.examWarn30 ? 'nz-badge-urgent' : 'nz-badge-info';
      parts.push(`<span class="${cls}">考期倒數 ${ns.daysToExam} 天（${escHtml(ns.examDate)}）</span>`);
    } else if (ns.examDate) {
      parts.push(`<span class="nz-badge-info">參考考期 ${escHtml(ns.examDate)}</span>`);
    }
    if (ns.daysToReg !== null && ns.daysToReg >= 0) {
      if (ns.regWarn7) {
        parts.push(`<span class="nz-badge-danger">🚨 報名最後 ${ns.daysToReg} 天！</span>`);
      } else if (ns.regWarn30) {
        parts.push(`<span class="nz-badge-warn">⚠️ 報名倒數 ${ns.daysToReg} 天</span>`);
      }
    }
    if (pureOfflineMode) {
      parts.push('<span class="nz-badge-offline">純離線模式</span>');
    }
    if (ns.flaggedTags && ns.flaggedTags.length > 0) {
      parts.push(`<span class="nz-badge-warn">⚠️ 法規已更新 (${ns.flaggedTags.length})</span>`);
    }
    el.innerHTML = parts.join(' ');
  }

  function renderSidebarChapters(doneArr) {
    const listEl = document.getElementById('nzSidebarChapterList');
    if (!listEl) return;
    const doneSet = new Set(doneArr || []);
    const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
    listEl.innerHTML = ids.map(function (id) {
      const u = UNIT_STUDY_DATA[id];
      const isDone = doneSet.has(id);
      const isCur = id === currentUnitId;
      return `
        <div class="nz-side-item ${isCur ? 'is-active' : ''} ${isDone ? 'is-done' : ''}">
          <button type="button" data-nz-action="select-unit" data-unit="${id}" class="nz-side-select">
            <span class="nz-side-code">${id}</span>
            <span class="nz-side-name">${escHtml(u.theme)}</span>
          </button>
          <button type="button" data-nz-action="toggle-unit-done" data-unit="${id}" aria-label="切換 ${id} 已讀狀態" class="nz-side-check ${isDone ? 'checked' : ''}">
            ${isDone ? '✓' : '○'}
          </button>
        </div>
      `;
    }).join('');
  }

  // --- Fetch official_notices.json with Triple-Layer Fallback (IndexedDB -> 3s Fetch/GAS -> Static) ---
  function loadOfficialNoticesWithTimeout() {
    return loadWithTripleFallback({
      timeoutMs: OFFLINE_TIMEOUT_MS,
      readCache: function () {
        return OfflineDB.get('kv', 'official_notices');
      },
      onCacheHit: function (cached) {
        noticeSummary = parseOfficialNotices(cached);
        renderNoticeCountdown();
      },
      fetchGas: function (signal) {
        if (typeof fetch !== 'function') return Promise.resolve(null);
        return fetch('./data/official_notices.json', {
          cache: 'no-cache',
          signal: signal
        });
      },
      readStatic: function () {
        return Promise.resolve({ exam_schedule: DEFAULT_EXAM_SCHEDULE, notices: [] });
      }
    }).then(function (result) {
      if (result && result.source === 'gas' && result.data) {
        pureOfflineMode = false;
        OfflineDB.put('kv', 'official_notices', result.data);
      } else {
        pureOfflineMode = true;
      }
      noticeSummary = parseOfficialNotices(result && result.data ? result.data : null);
      renderNoticeCountdown();
      return noticeSummary;
    });
  }

  // --- Reading Mode & Font Size Switchers ---
  function applyReadingMode(mode, persist) {
    const m = mode === 'full' ? 'full' : 'compact';
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('nz-mode-full', m === 'full');
      document.body.classList.toggle('nz-mode-compact', m === 'compact');
    }
    const btn = document.getElementById('nzReadingModeBtn');
    if (btn) {
      btn.textContent = m === 'full' ? '📖 完整條文模式' : '⚡ 精簡條件模式';
      btn.setAttribute('aria-pressed', m === 'full' ? 'true' : 'false');
    }
    if (persist) {
      try { localStorage.setItem(READING_MODE_STORAGE, m); } catch (e) {}
    }
  }

  function toggleReadingMode() {
    const isFull = document.body && document.body.classList.contains('nz-mode-full');
    applyReadingMode(isFull ? 'compact' : 'full', true);
    callAppToast(isFull ? '已切換：精簡條件模式（法規四格卡與條件矩陣）' : '已切換：完整條文模式（展開完整法條與推導）');
  }

  function applyFontSize(large, persist) {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('nz-font-lg', Boolean(large));
    }
    const btn = document.getElementById('nzBottomFontBtn');
    if (btn) btn.textContent = large ? '字體 19px' : '字體 16px';
    if (persist) {
      try { localStorage.setItem(FONT_SIZE_STORAGE, large ? '19' : '16'); } catch (e) {}
    }
  }

  function toggleFontSize() {
    const isLg = document.body && document.body.classList.contains('nz-font-lg');
    applyFontSize(!isLg, true);
    callAppToast(!isLg ? '字體已放大至 19px（護眼模式）' : '字體已恢復 16px（標準模式）');
  }

  function buildShortOneLiner(text, fallback) {
    const raw = String(text || fallback || '緊扣法條門檻與單位換算，避開考官誘答').replace(/\s+/g, '');
    return raw.length > 25 ? raw.slice(0, 24) + '…' : raw;
  }

  // --- Wrong-Answer Contrast Card HTML ---
  function buildWrongContrastHtml(q, pickedKey, modId, contextPrefix) {
    const radar = extractRadarKeywords(q);
    const trap = classifyTrapTag(q, pickedKey);
    const ansKey = String(q?.answer || 'A').split(',')[0].trim();
    const pickedText = safeGet(q, ['options', pickedKey], '尚無資料');
    const ansText = safeGet(q, ['options', ansKey], '尚無資料');
    const qId = String(q?.id || '');
    const st = getSafeAppState();
    const curReason = safeGet(st, ['errorReasons', qId], '');
    const oneLiner = buildShortOneLiner(q?.oneLiner || (`正解${ansKey}：` + ansText), '抓緊關鍵門檻與否定詞，秒避考官陷阱');

    return `
      <div class="nz-remediation-box">
        <div class="nz-oneliner-banner">💡 一句話：${escHtml(oneLiner)}</div>
        <div class="nz-radar-bar">
          <span class="nz-radar-title">🎯 3 秒破題關鍵字雷達：</span>
          ${radar.map(function (kw) { return `<span class="nz-radar-chip">${escHtml(kw)}</span>`; }).join('')}
        </div>
        <div class="nz-contrast-grid">
          <div class="nz-contrast-red">
            <div class="nz-contrast-hd">❌ 考官陷阱與誤算（你選 ${escHtml(pickedKey)}）</div>
            <div class="nz-trap-pill">${escHtml(trap)}</div>
            <p class="nz-contrast-body">${escHtml(pickedText)}</p>
          </div>
          <div class="nz-contrast-green">
            <div class="nz-contrast-hd">✅ 法條依據與正確邏輯（正解 ${escHtml(q?.answer || '尚無資料')}）</div>
            <p class="nz-contrast-body"><strong>${escHtml(ansText)}</strong><br/>${escHtml(q?.explanation || '請對照本單元法規四格卡與核心公式。')}</p>
          </div>
        </div>
        <div class="nz-remedy-actions">
          <button type="button" data-nz-action="open-statute-popover" data-unit="${escHtml(modId)}" class="nz-mini-btn nz-mini-btn-teal">📜 原地法條預覽（${escHtml(modId)}）</button>
          <button type="button" data-nz-action="spawn-clone" data-unit="${escHtml(modId)}" data-qid="${escHtml(qId)}" data-ctx="${escHtml(contextPrefix)}" class="nz-mini-btn nz-mini-btn-amber">🎲 同考點即時加練 1 題</button>
          <button type="button" data-nz-action="copy-obsidian" data-unit="${escHtml(modId)}" class="nz-mini-btn nz-mini-btn-slate">📋 複製 Obsidian 錯題筆記</button>
        </div>
        <div class="nz-reason-row">
          <span class="nz-reason-label">錯因快標：</span>
          ${QUICK_ERROR_TAGS.map(function (tag) {
            const active = curReason === tag ? 'is-active' : '';
            return `<button type="button" data-nz-action="tag-error-reason" data-qid="${escHtml(qId)}" data-reason="${escHtml(tag)}" class="nz-reason-chip ${active}">${escHtml(tag)}</button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  // --- 3-Strike Gentle 30-Second Brake ---
  function recordUnitAnswerResult(unitId, isCorrect) {
    const id = String(unitId || currentUnitId || 'M01').toUpperCase();
    if (isCorrect) {
      unitErrorStreak[id] = 0;
      return;
    }
    unitErrorStreak[id] = (unitErrorStreak[id] || 0) + 1;
    if (unitErrorStreak[id] >= 3) {
      unitErrorStreak[id] = 0;
      showThreeStrikeBrake(id);
    }
  }

  function showThreeStrikeBrake(unitId) {
    const el = document.getElementById('nzBrakeBanner');
    if (!el) return;
    const u = UNIT_STUDY_DATA[unitId] || UNIT_STUDY_DATA.M01;
    let secLeft = 30;
    clearInterval(brakeTimerId);
    el.innerHTML = `
      <div class="nz-brake-card">
        <div class="nz-brake-head">
          <span>🛑 ${escHtml(unitId)} 連續答錯 3 題 — 啟動 30 秒重點複習煞車</span>
          <span id="nzBrakeCountdown" class="nz-brake-timer">30s</span>
        </div>
        <div class="nz-oneliner-banner">💡 一句話：${escHtml(u?.regulation?.oneLiner || '穩住審題節奏，先看門檻與否定詞')}</div>
        <p class="nz-brake-body"><strong>核心觀念速讀：</strong>${escHtml(u?.concept?.plainDef || '尚無資料')}</p>
        <p class="nz-brake-body"><strong>法規門檻：</strong>${escHtml(u?.regulation?.target || '尚無資料')}</p>
        <div class="nz-brake-foot">
          <button type="button" data-nz-action="close-brake" class="nz-mini-btn nz-mini-btn-teal">我已穩住節奏，繼續作答</button>
        </div>
      </div>
    `;
    el.classList.remove('hidden');
    brakeTimerId = setInterval(function () {
      secLeft--;
      const tEl = document.getElementById('nzBrakeCountdown');
      if (tEl) tEl.textContent = secLeft + 's';
      if (secLeft <= 0) {
        clearInterval(brakeTimerId);
        brakeTimerId = null;
        if (tEl) tEl.textContent = '完成複習 ✓';
      }
    }, 1000);
  }

  // --- In-Place Statute Popover ---
  function showStatutePopover(unitId) {
    const pop = document.getElementById('nzStatutePopover');
    if (!pop) return;
    const id = String(unitId || currentUnitId || 'M01').toUpperCase();
    const u = UNIT_STUDY_DATA[id] || UNIT_STUDY_DATA.M01;
    const r = u?.regulation || {};
    pop.innerHTML = `
      <div class="nz-popover-card" role="dialog" aria-label="法規四格原地預覽">
        <div class="nz-popover-hd">
          <span>📜 ${escHtml(id)} 原地法條速覽</span>
          <button type="button" data-nz-action="close-popover" aria-label="關閉法條預覽" class="nz-pop-close">✕</button>
        </div>
        <div class="nz-reg-card">
          <div class="nz-oneliner-banner">💡 一句話：${escHtml(r?.oneLiner || '尚無資料')}</div>
          <div class="nz-reg-b1">${escHtml(r?.source || '尚無資料')}</div>
          <div class="nz-reg-b2"><strong>適用對象與門檻：</strong>${escHtml(r?.target || '尚無資料')}</div>
          <div class="nz-reg-b3"><strong>法定義務與時限：</strong>${escHtml(r?.duty || '尚無資料')}</div>
          <div class="nz-reg-b4"><strong>⚠️ 罰則警示：</strong>${escHtml(r?.penalty || '尚無資料')}</div>
        </div>
      </div>
    `;
    pop.classList.remove('hidden');
    applySemanticHighlight(pop);
  }

  let caseScenarioExpanded = {};
  const prefetchedWhatIf = {};

  function scheduleIdlePrefetch(unitId) {
    const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
    const idx = ids.indexOf(String(unitId || currentUnitId).toUpperCase());
    const nextId = ids[(idx + 1 + ids.length) % ids.length];
    const runTask = function () {
      try {
        if (!prefetchedWhatIf[nextId] && UNIT_STUDY_DATA[nextId]) {
          prefetchedWhatIf[nextId] = generateWhatIfProblem(nextId, UNIT_STUDY_DATA[nextId].calcSeed);
        }
        getTermSearchIndex();
        if (rootObj && rootObj.IpasBankLoader && typeof rootObj.IpasBankLoader.getByModuleCounts === 'function') {
          rootObj.IpasBankLoader.getByModuleCounts();
        }
      } catch (e) {}
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(runTask, { timeout: 2000 });
    } else if (typeof setTimeout === 'function') {
      setTimeout(runTask, 600);
    }
    return nextId;
  }

  // --- Render Main 4-Core-Module Unit Studio ---
  function renderUnitStudio(unitId) {
    if (unitId && UNIT_STUDY_DATA[unitId]) {
      if (currentUnitId !== unitId) {
        currentUnitId = unitId;
        currentCalcProblem = prefetchedWhatIf[unitId] || generateWhatIfProblem(unitId, UNIT_STUDY_DATA[unitId].calcSeed);
        currentCalcState = resetSteps(currentCalcState);
      }
    }
    const container = document.getElementById('nzUnitStudioSection');
    if (!container) return;

    safeRender(function () {
      const u = UNIT_STUDY_DATA[currentUnitId] || UNIT_STUDY_DATA.M01;
      const st = getSafeAppState();
      const isDone = Array.isArray(st?.completedModules) && st.completedModules.includes(currentUnitId);
      const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
      const curIdx = ids.indexOf(currentUnitId);
      const prevId = ids[(curIdx - 1 + ids.length) % ids.length];
      const nextId = ids[(curIdx + 1) % ids.length];

      const isFlagged = (noticeSummary?.flaggedTags || []).some(function (t) {
        return String(t).toUpperCase().includes(currentUnitId);
      });

      const mnemonicText = u?.mnemonic || '【口訣】查證不過看 5%，重算基準看 3%，單一排除 0.5%';
      const isScenarioOpen = Boolean(caseScenarioExpanded[currentUnitId]);
      const paramsList = Array.isArray(u?.caseCluster?.paramsStrip) && u.caseCluster.paramsStrip.length
        ? u.caseCluster.paramsStrip.slice(0, 3)
        : [
            `📍 場域：${u?.caseCluster?.title || '尚無資料'}`,
            '📊 關鍵參數：請點擊展開完整情境檢視詳細數據',
            '🎯 作答順序：邊界判別 ➔ 數據計算 ➔ 合規查驗'
          ];

      // Build 5 steps HTML
      const dots = formatProgressDots(currentCalcState.unlockedStep, 5);
      const isReviewMode = currentCalcState.mode === 'review';
      const stepsHtml = STEP_META.map(function (sm) {
        const visible = isReviewMode || sm.idx <= currentCalcState.unlockedStep;
        const bodyText = currentCalcProblem?.steps?.[sm.key] || '尚無資料';
        const wrappedFormula = (sm.idx === 2 || sm.idx === 3)
          ? `<div class="eq-scroll-wrap"><code>${escHtml(bodyText)}</code></div>`
          : `<p class="nz-step-text">${escHtml(bodyText)}</p>`;
        return `
          <div class="nz-calc-step ${sm.cls} ${isReviewMode ? 'is-review-color' : ''} ${visible ? '' : 'is-locked'}">
            <div class="nz-step-head">
              <span class="nz-step-badge">${escHtml(sm.title)}</span>
              <span class="nz-step-state">${visible ? '已解鎖' : '🔒 待解鎖'}</span>
            </div>
            ${visible ? wrappedFormula : '<p class="nz-step-locked-hint">點擊下方「解鎖下一步」或按空白鍵 Space 漸進推導</p>'}
          </div>
        `;
      }).join('');

      // Build Factory Case Cluster (1 Scenario + 3 Linked Sub-Questions)
      const caseQsHtml = (u?.caseCluster?.questions || []).map(function (cq) {
        const ansState = caseAnswers[cq.id] || null;
        const optsHtml = ['A', 'B', 'C', 'D'].map(function (k) {
          const txt = cq?.options?.[k] || '尚無資料';
          let cls = 'nz-opt-btn';
          if (ansState) {
            if (k === cq.answer) cls += ' is-correct';
            else if (k === ansState.picked) cls += ' is-wrong';
            else cls += ' is-muted';
          }
          const trapTag = (ansState && k !== cq.answer) ? `<span class="nz-opt-trap">${escHtml(classifyTrapTag(cq, k))}</span>` : '';
          return `
            <button type="button" data-nz-action="answer-case" data-cqid="${escHtml(cq.id)}" data-opt="${k}" class="${cls}">
              <span class="nz-opt-key">${k}.</span>
              <span class="nz-opt-body">${escHtml(txt)} ${trapTag}</span>
            </button>
          `;
        }).join('');

        let feedbackHtml = '';
        if (ansState) {
          if (ansState.isCorrect) {
            const radar = extractRadarKeywords(cq);
            feedbackHtml = `
              <div class="nz-correct-box">
                <div class="nz-radar-bar">
                  <span class="nz-radar-title">🎯 3 秒破題關鍵字雷達：</span>
                  ${radar.map(function (kw) { return `<span class="nz-radar-chip">${escHtml(kw)}</span>`; }).join('')}
                </div>
                <p class="nz-contrast-body"><strong>✓ 答對！</strong>${escHtml(cq?.explanation || '尚無資料')}</p>
              </div>
            `;
          } else {
            feedbackHtml = buildWrongContrastHtml(cq, ansState.picked, currentUnitId, 'case');
          }
          if (ansState.cloneObj) {
            const cl = ansState.cloneObj;
            const clPicked = ansState.clonePicked || '';
            feedbackHtml += `
              <div class="nz-clone-box">
                <div class="nz-clone-hd">🎲 同考點本地即時加練（零 API）</div>
                <p class="nz-clone-q">${escHtml(cl?.question || '尚無資料')}</p>
                <div class="nz-opt-grid">
                  ${['A','B','C','D'].map(function (ck) {
                    let ccls = 'nz-opt-btn';
                    if (clPicked) {
                      if (ck === cl.answer) ccls += ' is-correct';
                      else if (ck === clPicked) ccls += ' is-wrong';
                    }
                    return `<button type="button" data-nz-action="answer-clone" data-ctx="case" data-qid="${escHtml(cq.id)}" data-opt="${ck}" class="${ccls}"><span class="nz-opt-key">${ck}.</span><span class="nz-opt-body">${escHtml(cl?.options?.[ck] || '尚無資料')}</span></button>`;
                  }).join('')}
                </div>
                ${clPicked ? `<p class="nz-clone-exp">${clPicked === cl.answer ? '✓ 加練答對！' : '✗ 正解為 ' + escHtml(cl.answer) + '：'}${escHtml(cl?.explanation || '')}</p>` : ''}
              </div>
            `;
          }
        }

        return `
          <div class="nz-case-qcard">
            <div class="nz-case-qhead">
              <span class="nz-case-step-tag">${escHtml(cq?.stepLabel || '子題')}</span>
              <span class="nz-case-qid">${escHtml(cq?.id || '')}</span>
            </div>
            <p class="nz-case-qstem">${escHtml(cq?.question || '尚無資料')}</p>
            <div class="nz-opt-grid">${optsHtml}</div>
            ${feedbackHtml}
          </div>
        `;
      }).join('');

      const khPillsHtml = KAOHSIUNG_CLUSTERS.map(function (kc) {
        const isAct = kc.unitId === currentUnitId ? 'is-active' : '';
        return `<button type="button" data-nz-action="jump-kaohsiung-cluster" data-unit="${escHtml(kc.unitId)}" class="nz-kh-pill ${isAct}">🏭 ${escHtml(kc.badge)}</button>`;
      }).join('');

      container.innerHTML = `
        <div class="nz-mnemonic-pill" role="note" aria-label="30秒記憶口訣">${escHtml(mnemonicText)}</div>

        <div class="nz-studio-header">
          <div>
            <div class="nz-studio-eyebrow">
              <span class="nz-unit-pill">${escHtml(currentUnitId)}</span>
              <span>四大核心學習模組（單頁零截斷）</span>
              ${isFlagged ? '<span class="nz-badge-warn">⚠️ 法規已更新，待重審</span>' : ''}
            </div>
            <h2 class="nz-studio-title">${escHtml(currentUnitId)}｜${escHtml(u?.theme || '尚無資料')}</h2>
          </div>
          <div class="nz-studio-controls">
            <button type="button" data-nz-action="select-unit" data-unit="${prevId}" class="nz-ctrl-btn">← ${prevId}</button>
            <button type="button" data-nz-action="toggle-unit-done" data-unit="${currentUnitId}" class="nz-ctrl-btn ${isDone ? 'is-done' : ''}">${isDone ? '✓ 已讀完成' : '○ 標記已讀'}</button>
            <button type="button" data-nz-action="open-quiz-drawer" data-unit="${currentUnitId}" class="nz-ctrl-btn nz-ctrl-accent">📝 3題抽屜微測</button>
            <button type="button" data-nz-action="copy-obsidian" data-unit="${currentUnitId}" class="nz-ctrl-btn">📋 複製 Obsidian</button>
            <button type="button" data-nz-action="select-unit" data-unit="${nextId}" class="nz-ctrl-btn">${nextId} →</button>
          </div>
        </div>

        <div class="nz-unit-pills-row" role="tablist" aria-label="切換學習單元 M01 至 M12">
          ${ids.map(function (id) {
            const active = id === currentUnitId ? 'is-active' : '';
            const d = Array.isArray(st?.completedModules) && st.completedModules.includes(id) ? 'is-done' : '';
            return `<button type="button" role="tab" aria-selected="${id === currentUnitId ? 'true' : 'false'}" data-nz-action="select-unit" data-unit="${id}" class="nz-tab-pill ${active} ${d}">${id}</button>`;
          }).join('')}
        </div>

        <!-- 模組 1：主題觀念 -->
        <article id="nz-mod-concept" class="nz-module-card">
          <div class="nz-mod-hd">
            <span class="nz-mod-num">01</span>
            <h3>主題觀念（白話定義與視覺對照）</h3>
          </div>
          <p class="nz-plain-def">${escHtml(u?.concept?.plainDef || '尚無資料')}</p>
          <div class="nz-acronym-list">
            ${(u?.concept?.acronyms || []).map(function (a) {
              return `<span class="nz-acronym-chip"><strong>[${escHtml(a?.code || '')}]</strong> ${escHtml(a?.name || '')}</span>`;
            }).join('')}
          </div>
          <div class="nz-visual-contrast">
            ${(u?.concept?.contrast || []).map(function (c) {
              return `
                <div class="nz-vc-col">
                  <div class="nz-vc-title">${escHtml(c?.title || '尚無資料')}</div>
                  <ul>${(c?.points || []).map(function (pt) { return `<li>${escHtml(pt)}</li>`; }).join('')}</ul>
                </div>
              `;
            }).join('')}
          </div>
          <div class="nz-full-only nz-full-block">
            <strong>📖 完整條文與推導脈絡：</strong>${escHtml(u?.concept?.fullDetail || '尚無資料')}
          </div>
        </article>

        <!-- 模組 2：法規要點（法規四格拆解卡） -->
        <article id="nz-mod-reg" class="nz-module-card">
          <div class="nz-mod-hd">
            <span class="nz-mod-num">02</span>
            <h3>法規要點（法規四格拆解卡）</h3>
          </div>
          <div class="nz-reg-card">
            <div class="nz-oneliner-banner">💡 一句話：${escHtml(u?.regulation?.oneLiner || '尚無資料')}</div>
            <div class="nz-reg-b1">📌 法源依據：${escHtml(u?.regulation?.source || '尚無資料')}</div>
            <div class="nz-reg-b2"><strong>適用對象與門檻：</strong>${escHtml(u?.regulation?.target || '尚無資料')}</div>
            <div class="nz-reg-b3"><strong>義務與時限：</strong>${escHtml(u?.regulation?.duty || '尚無資料')}</div>
            <div class="nz-reg-b4"><strong>⚠️ 罰則與合規警示：</strong>${escHtml(u?.regulation?.penalty || '尚無資料')}</div>
          </div>
          <div class="nz-full-only nz-full-block">
            <strong>📜 完整條文摘錄：</strong>${escHtml(u?.regulation?.fullText || '尚無資料')}
          </div>
          <div class="nz-card-footer">
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-calc" class="nz-xlink-pill">[相關計算 ➔]</button>
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-case" class="nz-xlink-pill">[工廠實務情境 ➔]</button>
          </div>
        </article>

        <!-- 模組 3：計算題 One by One（5 步拆解引擎） -->
        <article id="nz-mod-calc" class="nz-module-card">
          <div class="nz-mod-hd nz-mod-hd-wrap">
            <div class="nz-mod-hd-left">
              <span class="nz-mod-num">03</span>
              <h3>計算題 One by One（5 步拆解引擎）</h3>
            </div>
            <div class="nz-calc-mode-bar">
              <button type="button" data-nz-action="calc-mode" data-mode="practice" class="nz-mini-btn ${!isReviewMode ? 'nz-mini-btn-teal' : 'nz-mini-btn-slate'}">練習模式（逐步解鎖）</button>
              <button type="button" data-nz-action="calc-mode" data-mode="review" class="nz-mini-btn ${isReviewMode ? 'nz-mini-btn-rose' : 'nz-mini-btn-slate'}">錯題檢討模式（5色全展開）</button>
            </div>
          </div>

          <div class="nz-calc-problem-box">
            <div class="nz-calc-ptitle">${escHtml(currentCalcProblem?.title || '尚無資料')}</div>
            <p class="nz-calc-prompt">${escHtml(currentCalcProblem?.prompt || '尚無資料')}</p>
            <div class="nz-calc-toolbar">
              <span class="nz-step-dots" aria-label="解鎖進度 ${currentCalcState.unlockedStep} / 5">${dots} <small>(${currentCalcState.unlockedStep}/5)</small></span>
              <div class="nz-calc-btns">
                <button type="button" data-nz-action="calc-next" class="nz-mini-btn nz-mini-btn-teal" ${currentCalcState.unlockedStep >= 5 ? 'disabled' : ''}>解鎖下一步 (Space)</button>
                <button type="button" data-nz-action="calc-expand" class="nz-mini-btn nz-mini-btn-slate">全部展開</button>
                <button type="button" data-nz-action="calc-reset" class="nz-mini-btn nz-mini-btn-slate">重設</button>
                <button type="button" data-nz-action="calc-whatif" class="nz-mini-btn nz-mini-btn-amber">🎲 What-If 變形出題（零 API）</button>
              </div>
            </div>
          </div>

          <div class="nz-calc-steps-list">${stepsHtml}</div>

          <div class="nz-card-footer">
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-reg" class="nz-xlink-pill">[相關法條 ➔]</button>
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-case" class="nz-xlink-pill">[進入工廠實務 ➔]</button>
          </div>
        </article>

        <!-- 模組 4：情境分析應用（高雄石化／鋼鐵實務題組 ＋ 3 連貫子題） -->
        <article id="nz-mod-case" class="nz-module-card">
          <div class="nz-mod-hd nz-mod-hd-wrap">
            <div class="nz-mod-hd-left">
              <span class="nz-mod-num">04</span>
              <h3>情境分析應用（1 工廠情境 ＋ 3 連貫子題）</h3>
            </div>
            <div class="nz-kaohsiung-pills" aria-label="快速切換高雄石化／鋼鐵實務題組">
              ${khPillsHtml}
            </div>
          </div>
          <div class="nz-factory-scenario">
            <div class="nz-scenario-head">
              <div class="nz-scenario-badge">${u?.caseCluster?.isKaohsiung ? '🏭 高雄工業實務題組' : '🏭 工廠實務情境'}｜${escHtml(u?.caseCluster?.title || '尚無資料')}</div>
              <button type="button" data-nz-action="toggle-case-scenario" data-unit="${escHtml(currentUnitId)}" aria-expanded="${isScenarioOpen ? 'true' : 'false'}" class="nz-mini-btn nz-mini-btn-slate">${isScenarioOpen ? '收合情境 ▲' : '展開完整情境 ▼'}</button>
            </div>
            <div class="nz-params-strip">
              ${paramsList.map(function (line) { return `<div class="nz-param-line">${escHtml(line)}</div>`; }).join('')}
            </div>
            <div class="nz-scenario-full ${isScenarioOpen ? '' : 'hidden'}">
              <p>${escHtml(u?.caseCluster?.scenario || '尚無資料')}</p>
            </div>
          </div>
          <div class="nz-case-qlist">${caseQsHtml}</div>
          <div class="nz-card-footer">
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-reg" class="nz-xlink-pill">[回看相關法條 ➔]</button>
            <button type="button" data-nz-action="jump-card" data-target="nz-mod-calc" class="nz-xlink-pill">[回看 5 步計算 ➔]</button>
          </div>
        </article>
      `;

      // Apply XSS-Safe Semantic Highlighting via TreeWalker + DocumentFragment
      applySemanticHighlight(container);
      // Idle prefetch next unit & calculator modules
      scheduleIdlePrefetch(currentUnitId);
    }, container, '四大核心學習模組');
  }

  // --- Slide-Over Quiz Drawer (3-Question Micro-Quiz or 30-Question Pre-Exam Sprint) ---
  function buildMicroQuizItems(unitId, isSprint30) {
    const st = getSafeAppState();
    const pool = [];
    const seen = new Set();

    function pushUnique(q, modId) {
      if (!q || !q.id) return;
      const id = String(q.id);
      if (seen.has(id)) return;
      seen.add(id);
      pool.push(Object.assign({}, q, { moduleId: q.moduleId || modId || unitId || 'M01' }));
    }

    if (isSprint30) {
      // 1. Flagged law-updated units first
      const flagged = noticeSummary.flaggedTags || [];
      const srs = st.srsMap || {};
      const wrongSet = new Set(st.wrongQuestionIds || []);
      const allLoaded = Array.isArray(st.questions) ? st.questions : [];

      // Prioritize red-alert SRS + wrong questions + flagged units
      allLoaded.forEach(function (q) {
        const qId = String(q.id || '');
        const mId = String(q.moduleId || 'M01').toUpperCase();
        const isFlag = flagged.some(function (t) { return String(t).toUpperCase().includes(mId); });
        if (isFlag) q = Object.assign({}, q, { lawUpdated: true });
        if (wrongSet.has(qId) || (srs[qId] && srs[qId].redAlert) || isFlag) {
          pushUnique(q, mId);
        }
      });

      // Pull from all 12 unit factory case clusters (36 high-value questions!)
      Object.keys(UNIT_STUDY_DATA).forEach(function (mId) {
        const isFlag = flagged.some(function (t) { return String(t).toUpperCase().includes(mId); });
        UNIT_STUDY_DATA[mId].caseCluster.questions.forEach(function (cq) {
          pushUnique(Object.assign({}, cq, { lawUpdated: isFlag }), mId);
        });
      });

      // Fill remaining from loaded bank
      allLoaded.forEach(function (q) { pushUnique(q, q.moduleId); });
      return pool.slice(0, 30);
    }

    // 3-question micro-quiz for current unit
    const u = UNIT_STUDY_DATA[unitId] || UNIT_STUDY_DATA.M01;
    const modQs = (st.moduleBank && st.moduleBank[unitId]) ? st.moduleBank[unitId] : [];
    modQs.slice(0, 2).forEach(function (q) { pushUnique(q, unitId); });
    u.caseCluster.questions.forEach(function (cq) { pushUnique(cq, unitId); });
    return pool.slice(0, 3);
  }

  function openQuizDrawer(unitId, isSprint30) {
    const targetUnit = unitId || currentUnitId || 'M01';
    drawerQuizItems = buildMicroQuizItems(targetUnit, Boolean(isSprint30));
    drawerAnswers = {};
    drawerOpen = true;
    const backdrop = document.getElementById('nzDrawerBackdrop');
    const drawer = document.getElementById('nzQuizDrawer');
    if (backdrop) backdrop.classList.remove('hidden');
    if (drawer) {
      drawer.classList.remove('hidden');
      drawer.setAttribute('data-mode', isSprint30 ? 'sprint30' : 'micro3');
      drawer.setAttribute('data-unit', targetUnit);
    }
    renderQuizDrawer();
  }

  function closeQuizDrawer() {
    drawerOpen = false;
    const backdrop = document.getElementById('nzDrawerBackdrop');
    const drawer = document.getElementById('nzQuizDrawer');
    if (backdrop) backdrop.classList.add('hidden');
    if (drawer) drawer.classList.add('hidden');
  }

  function renderQuizDrawer() {
    const drawer = document.getElementById('nzQuizDrawer');
    if (!drawer) return;
    const isSprint = drawer.getAttribute('data-mode') === 'sprint30';
    const unitId = drawer.getAttribute('data-unit') || currentUnitId;
    const answeredCount = Object.keys(drawerAnswers).length;
    const correctCount = Object.values(drawerAnswers).filter(function (a) { return a.isCorrect; }).length;

    const listHtml = drawerQuizItems.map(function (q, idx) {
      const qId = String(q.id || ('DQ-' + idx));
      const ans = drawerAnswers[qId] || null;
      const modId = q.moduleId || unitId;
      const optsHtml = ['A', 'B', 'C', 'D'].map(function (k, kIdx) {
        const txt = (q.options && q.options[k]) || '';
        let cls = 'nz-opt-btn';
        if (ans) {
          if (String(q.answer).includes(k)) cls += ' is-correct';
          else if (ans.picked === k) cls += ' is-wrong';
          else cls += ' is-muted';
        }
        const trapTag = (ans && !String(q.answer).includes(k))
          ? `<span class="nz-opt-trap">${escHtml(classifyTrapTag(q, k))}</span>` : '';
        return `
          <button type="button" data-nz-action="answer-drawer" data-qid="${escHtml(qId)}" data-opt="${k}" data-idx="${idx}" class="${cls}">
            <span class="nz-opt-key">${k}. <small class="nz-kbd-hint">[${kIdx + 1}]</small></span>
            <span class="nz-opt-body">${escHtml(txt)} ${trapTag}</span>
          </button>
        `;
      }).join('');

      let fbHtml = '';
      if (ans) {
        if (ans.isCorrect) {
          const radar = extractRadarKeywords(q);
          fbHtml = `
            <div class="nz-correct-box">
              <div class="nz-radar-bar">
                <span class="nz-radar-title">🎯 3 秒破題雷達：</span>
                ${radar.map(function (kw) { return `<span class="nz-radar-chip">${escHtml(kw)}</span>`; }).join('')}
              </div>
              <p class="nz-contrast-body"><strong>✓ 正確！</strong>${escHtml(q.explanation || '')}</p>
            </div>
          `;
        } else {
          fbHtml = buildWrongContrastHtml(q, ans.picked, modId, 'drawer');
        }
        if (ans.cloneObj) {
          const cl = ans.cloneObj;
          const clPicked = ans.clonePicked || '';
          fbHtml += `
            <div class="nz-clone-box">
              <div class="nz-clone-hd">🎲 同考點即時加練 1 題</div>
              <p class="nz-clone-q">${escHtml(cl.question)}</p>
              <div class="nz-opt-grid">
                ${['A','B','C','D'].map(function (ck) {
                  let ccls = 'nz-opt-btn';
                  if (clPicked) {
                    if (ck === cl.answer) ccls += ' is-correct';
                    else if (ck === clPicked) ccls += ' is-wrong';
                  }
                  return `<button type="button" data-nz-action="answer-clone" data-ctx="drawer" data-qid="${escHtml(qId)}" data-opt="${ck}" class="${ccls}"><span class="nz-opt-key">${ck}.</span><span class="nz-opt-body">${escHtml(cl.options[ck] || '')}</span></button>`;
                }).join('')}
              </div>
              ${clPicked ? `<p class="nz-clone-exp">${clPicked === cl.answer ? '✓ 加練答對！' : '✗ 正解 ' + escHtml(cl.answer) + '：'}${escHtml(cl.explanation)}</p>` : ''}
            </div>
          `;
        }
      }

      return `
        <div class="nz-drawer-qcard" data-drawer-qidx="${idx}">
          <div class="nz-case-qhead">
            <span class="nz-case-step-tag">${escHtml(modId)}｜第 ${idx + 1} 題</span>
            ${q.lawUpdated ? '<span class="nz-badge-warn">⚠️ 法規已更新</span>' : ''}
            <span class="nz-case-qid">${escHtml(qId)}</span>
          </div>
          <p class="nz-case-qstem">${escHtml(q.question)}</p>
          <div class="nz-opt-grid">${optsHtml}</div>
          ${fbHtml}
        </div>
      `;
    }).join('');

    drawer.innerHTML = `
      <div class="nz-drawer-head">
        <div>
          <div class="nz-drawer-title">${isSprint ? '⚡ 考前 10 分鐘高頻弱點衝刺（30 題）' : `📝 ${escHtml(unitId)} 隨堂 3 題微測驗`}</div>
          <div class="nz-drawer-sub">不遺失主畫面捲動位置｜鍵盤 1–4 快速作答｜已答 ${answeredCount}/${drawerQuizItems.length}（對 ${correctCount}）</div>
        </div>
        <button type="button" data-nz-action="close-quiz-drawer" aria-label="關閉測驗抽屜" class="nz-pop-close">✕</button>
      </div>
      <div class="nz-drawer-body">
        ${listHtml || '<p class="nz-plain-def">目前無可抽取題目。</p>'}
      </div>
    `;
    applySemanticHighlight(drawer);
  }

  // --- Left Chapter Sidebar Drawer ---
  function toggleSidebarDrawer(force) {
    sidebarOpen = typeof force === 'boolean' ? force : !sidebarOpen;
    const el = document.getElementById('nzChapterDrawer');
    if (el) el.classList.toggle('hidden', !sidebarOpen);
  }

  // --- API Key Modal ---
  function openApiKeyModal() {
    const modal = document.getElementById('nzApiKeyModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    updateApiKeyModalUI(ApiKeyVault.getStatus());
  }

  function closeApiKeyModal() {
    const modal = document.getElementById('nzApiKeyModal');
    if (modal) modal.classList.add('hidden');
  }

  function updateApiKeyModalUI(st, msg) {
    const badge = document.getElementById('nzApiKeyStatus');
    const dot = document.getElementById('nzApiKeyDot');
    if (badge) {
      if (!st.hasKey) badge.textContent = '未設定（純本地零 API 模式運行中）';
      else if (st.locked) badge.textContent = '🔒 已鎖定（閒置逾時或手動上鎖，點擊解鎖後方可使用）';
      else badge.textContent = `🔓 已就緒（閒置 ${st.remainingMin} 分鐘後自動鎖定）`;
    }
    if (dot) {
      dot.style.backgroundColor = !st.hasKey ? '#94A3B8' : (st.locked ? '#F59E0B' : '#10B981');
    }
    if (msg) callAppToast(msg);
  }

  // --- Copy Obsidian Markdown ---
  function copyObsidianToClipboard(unitId) {
    const md = buildObsidianMarkdown(unitId || currentUnitId, getSafeAppState());
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(md).then(function () {
        callAppToast(`已複製 ${unitId || currentUnitId} Obsidian Vault Markdown（含 YAML Frontmatter）！`);
      }).catch(function () {
        fallbackCopyText(md, unitId || currentUnitId);
      });
    } else {
      fallbackCopyText(md, unitId || currentUnitId);
    }
  }

  function fallbackCopyText(text, label) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      callAppToast(`已複製 ${label} Obsidian Markdown！`);
    } catch (e) {
      callAppToast('無法存取剪貼簿，請改用頂部「匯出筆記」下載 .md 檔');
    }
  }

  // --- Smooth Cross-Link Jump ---
  function jumpToCard(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('nz-pulse-target');
    void el.offsetWidth;
    el.classList.add('nz-pulse-target');
    setTimeout(function () { el.classList.remove('nz-pulse-target'); }, 1800);
  }

  // --- Single Parent Event Delegation ---
  function handleDelegatedClick(ev) {
    const btn = ev.target && ev.target.closest ? ev.target.closest('[data-nz-action]') : null;
    if (!btn) return;
    const action = btn.getAttribute('data-nz-action');
    const unit = btn.getAttribute('data-unit') || currentUnitId;
    const bridge = getAppBridge();

    if (action === 'select-unit') {
      renderUnitStudio(unit);
      syncProgressUI();
      if (sidebarOpen) toggleSidebarDrawer(false);
      return;
    }
    if (action === 'toggle-unit-done') {
      if (bridge && typeof bridge.toggleModuleDone === 'function') {
        bridge.toggleModuleDone(unit);
      }
      renderUnitStudio(currentUnitId);
      syncProgressUI();
      return;
    }
    if (action === 'jump-card') {
      jumpToCard(btn.getAttribute('data-target'));
      return;
    }
    if (action === 'calc-mode') {
      currentCalcState = setCalcMode(currentCalcState, btn.getAttribute('data-mode'));
      renderUnitStudio(currentUnitId);
      return;
    }
    if (action === 'calc-next') {
      currentCalcState = unlockNextStep(currentCalcState);
      renderUnitStudio(currentUnitId);
      return;
    }
    if (action === 'calc-expand') {
      currentCalcState = expandAllSteps(currentCalcState);
      renderUnitStudio(currentUnitId);
      return;
    }
    if (action === 'calc-reset') {
      currentCalcState = resetSteps(currentCalcState);
      renderUnitStudio(currentUnitId);
      return;
    }
    if (action === 'calc-whatif') {
      currentCalcProblem = generateWhatIfProblem(currentUnitId);
      currentCalcState = resetSteps(currentCalcState);
      renderUnitStudio(currentUnitId);
      callAppToast('已透過本地規則引擎產生全新 What-If 變形題（零 API 消耗）！');
      return;
    }
    if (action === 'answer-case') {
      const cqId = btn.getAttribute('data-cqid');
      const opt = btn.getAttribute('data-opt');
      const u = UNIT_STUDY_DATA[currentUnitId];
      const cq = u && u.caseCluster.questions.find(function (x) { return x.id === cqId; });
      if (!cq) return;
      const ok = opt === cq.answer;
      caseAnswers[cqId] = Object.assign({}, caseAnswers[cqId] || {}, { picked: opt, isCorrect: ok });
      if (bridge && typeof bridge.recordSrsAnswer === 'function') {
        bridge.recordSrsAnswer(cqId, ok, false);
      }
      recordUnitAnswerResult(currentUnitId, ok);
      renderUnitStudio(currentUnitId);
      syncProgressUI();
      return;
    }
    if (action === 'answer-drawer') {
      const qId = btn.getAttribute('data-qid');
      const opt = btn.getAttribute('data-opt');
      const q = drawerQuizItems.find(function (x) { return String(x.id) === qId; });
      if (!q) return;
      const ok = String(q.answer).split(',').map(function (s) { return s.trim(); }).includes(opt);
      drawerAnswers[qId] = Object.assign({}, drawerAnswers[qId] || {}, { picked: opt, isCorrect: ok });
      if (bridge && typeof bridge.recordSrsAnswer === 'function') {
        bridge.recordSrsAnswer(qId, ok, false);
      }
      recordUnitAnswerResult(q.moduleId || currentUnitId, ok);
      renderQuizDrawer();
      syncProgressUI();
      return;
    }
    if (action === 'spawn-clone') {
      const qId = btn.getAttribute('data-qid');
      const ctx = btn.getAttribute('data-ctx');
      const gen = generateWhatIfProblem(unit);
      if (ctx === 'drawer' && drawerAnswers[qId]) {
        drawerAnswers[qId].cloneObj = gen.cloneQuiz;
        drawerAnswers[qId].clonePicked = '';
        renderQuizDrawer();
      } else if (caseAnswers[qId]) {
        caseAnswers[qId].cloneObj = gen.cloneQuiz;
        caseAnswers[qId].clonePicked = '';
        renderUnitStudio(currentUnitId);
      }
      callAppToast('已生成 1 題同考點本地即時變形加練題！');
      return;
    }
    if (action === 'answer-clone') {
      const qId = btn.getAttribute('data-qid');
      const ctx = btn.getAttribute('data-ctx');
      const opt = btn.getAttribute('data-opt');
      if (ctx === 'drawer' && drawerAnswers[qId]) {
        drawerAnswers[qId].clonePicked = opt;
        renderQuizDrawer();
      } else if (caseAnswers[qId]) {
        caseAnswers[qId].clonePicked = opt;
        renderUnitStudio(currentUnitId);
      }
      return;
    }
    if (action === 'tag-error-reason') {
      const qId = btn.getAttribute('data-qid');
      const reason = btn.getAttribute('data-reason');
      if (bridge && typeof bridge.setErrorReason === 'function') {
        bridge.setErrorReason(qId, reason);
      }
      if (drawerOpen) renderQuizDrawer();
      renderUnitStudio(currentUnitId);
      callAppToast(`已標記錯因：${reason}`);
      return;
    }
    if (action === 'open-statute-popover') {
      showStatutePopover(unit);
      return;
    }
    if (action === 'close-popover') {
      const pop = document.getElementById('nzStatutePopover');
      if (pop) pop.classList.add('hidden');
      return;
    }
    if (action === 'close-brake') {
      clearInterval(brakeTimerId);
      const el = document.getElementById('nzBrakeBanner');
      if (el) el.classList.add('hidden');
      return;
    }
    if (action === 'open-quiz-drawer') {
      openQuizDrawer(unit, false);
      return;
    }
    if (action === 'open-sprint-30') {
      openQuizDrawer(unit, true);
      return;
    }
    if (action === 'close-quiz-drawer') {
      closeQuizDrawer();
      return;
    }
    if (action === 'copy-obsidian') {
      copyObsidianToClipboard(unit);
      return;
    }
    if (action === 'toggle-sidebar') {
      toggleSidebarDrawer();
      return;
    }
    if (action === 'toggle-reading-mode') {
      toggleReadingMode();
      return;
    }
    if (action === 'toggle-font-size') {
      toggleFontSize();
      return;
    }
    if (action === 'open-apikey-modal') {
      openApiKeyModal();
      return;
    }
    if (action === 'close-apikey-modal') {
      closeApiKeyModal();
      return;
    }
    if (action === 'save-apikey') {
      const inp = document.getElementById('nzApiKeyInput');
      if (inp && ApiKeyVault.saveKey(inp.value)) {
        inp.value = '';
        updateApiKeyModalUI(ApiKeyVault.getStatus(), '已安全儲存金鑰（僅存於本機，15 分鐘無操作自動鎖定）');
      } else {
        callAppToast('請輸入有效金鑰字串');
      }
      return;
    }
    if (action === 'lock-apikey') {
      ApiKeyVault.lock('已手動鎖定本機金鑰');
      return;
    }
    if (action === 'unlock-apikey') {
      ApiKeyVault.unlock();
      return;
    }
    if (action === 'burn-apikey') {
      const inp = document.getElementById('nzApiKeyInput');
      if (inp) inp.value = '';
      ApiKeyVault.burnKey();
      return;
    }
    if (action === 'prev-unit') {
      const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
      const prev = ids[(ids.indexOf(currentUnitId) - 1 + ids.length) % ids.length];
      renderUnitStudio(prev);
      syncProgressUI();
      return;
    }
    if (action === 'next-unit') {
      const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
      const next = ids[(ids.indexOf(currentUnitId) + 1) % ids.length];
      renderUnitStudio(next);
      syncProgressUI();
      return;
    }
    if (action === 'toggle-case-scenario') {
      caseScenarioExpanded[unit] = !caseScenarioExpanded[unit];
      renderUnitStudio(currentUnitId);
      return;
    }
    if (action === 'jump-kaohsiung-cluster') {
      renderUnitStudio(unit);
      syncProgressUI();
      setTimeout(function () { jumpToCard('nz-mod-case'); }, 40);
      return;
    }
    if (action === 'retry-render') {
      const banner = document.getElementById('nzGlobalErrorBanner');
      if (banner) banner.classList.add('hidden');
      renderUnitStudio(currentUnitId);
      renderTermsToolbox();
      syncProgressUI();
      callAppToast('已重新載入畫面與本機離線快取');
      return;
    }
    if (action === 'dismiss-error-banner') {
      const banner = document.getElementById('nzGlobalErrorBanner');
      if (banner) banner.classList.add('hidden');
      return;
    }
    if (action === 'term-cat') {
      termFilterCategory = btn.getAttribute('data-cat') || 'all';
      filterTermsDom();
      return;
    }
    if (action === 'toggle-term-mask') {
      toggleTermDefinitionMask();
      return;
    }
    if (action === 'reveal-term-def') {
      const defEl = btn.querySelector('.nz-term-def') || btn;
      if (defEl && defEl.classList) {
        defEl.classList.toggle('is-revealed');
      }
      return;
    }
  }

  // ==================== 14B. TERMS INSTANT SEARCH TOOLBOX (ZERO API, display:none TOGGLING) ====================
  let termSearchIndex = null;
  let termFilterCategory = 'all';
  let termMaskEnabled = false;
  let termsDomMounted = false;

  function getTermSearchIndex() {
    if (!termSearchIndex) {
      termSearchIndex = buildTermSearchIndex(TERMS_GLOSSARY);
    }
    return termSearchIndex;
  }

  function renderTermsToolbox() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('nzTermsToolbox');
    if (!host) return;
    safeRender(function () {
      const idx = getTermSearchIndex();
      const cats = ['all', '盤查與邊界', '碳費與法規', 'CBAM與供應鏈', '節能與IPMVP', '再生能源與碳權'];
      const catPillsHtml = cats.map(function (c) {
        const label = c === 'all' ? '全部名詞' : c;
        const active = c === termFilterCategory ? 'is-active' : '';
        return `<button type="button" data-nz-action="term-cat" data-cat="${escHtml(c)}" class="nz-term-cat-pill ${active}">${escHtml(label)}</button>`;
      }).join('');

      const cardsHtml = idx.map(function (item) {
        return `
          <article class="nz-term-card" data-term-id="${escHtml(item.id)}" data-term-cat="${escHtml(item.category)}">
            <div class="nz-oneliner-banner">💡 一句話：${escHtml(item.oneLiner || '尚無資料')}</div>
            <div class="nz-term-head">
              <span class="nz-term-code">${escHtml(item.code || item.id)}</span>
              <span class="nz-term-cat-tag">${escHtml(item.category || '核心概念')}</span>
            </div>
            <h4 class="nz-term-title">${escHtml(item.term || '尚無資料')}</h4>
            <div class="nz-term-def-wrap" data-nz-action="reveal-term-def" role="button" tabindex="0" aria-label="點擊顯示或隱藏詳細定義">
              <p class="nz-term-def ${termMaskEnabled ? 'is-masked' : ''}">${escHtml(item.definition || '尚無資料')}</p>
            </div>
          </article>
        `;
      }).join('');

      host.innerHTML = `
        <div class="nz-terms-header">
          <div>
            <h3 class="nz-terms-title">🔎 名詞速查表（純本機零 API Key 秒搜）</h3>
            <p class="nz-terms-sub">預先建置小寫記憶體索引｜250ms 防抖｜純 CSS <code>display: none</code> 零重繪切換｜<span id="nzTermMatchCount" class="tabular-nums">共 ${idx.length} 筆</span></p>
          </div>
          <button type="button" id="nzTermMaskBtn" data-nz-action="toggle-term-mask" aria-pressed="${termMaskEnabled ? 'true' : 'false'}" class="nz-mini-btn ${termMaskEnabled ? 'nz-mini-btn-amber' : 'nz-mini-btn-teal'}">
            ${termMaskEnabled ? '👁️ 顯示全部定義' : '🙈 隱藏定義抽考'}
          </button>
        </div>
        <div class="nz-terms-search-row">
          <input id="nzTermSearchInput" type="text" autocomplete="off" aria-label="即時搜尋淨零專有名詞" placeholder="🔍 秒搜關鍵字（如 CBAM、SEEg、0.494、3%、IPMVP、2.5萬、T-REC...）" class="nz-term-search-input" />
        </div>
        <div id="nzTermCatRow" class="nz-term-cats" role="tablist" aria-label="名詞分類篩選">
          ${catPillsHtml}
        </div>
        <div id="nzTermsGrid" class="nz-term-grid">
          ${cardsHtml}
        </div>
        <div id="nzTermsEmpty" class="nz-terms-empty hidden">找不到符合條件的名詞，請清除關鍵字或切換「全部名詞」。</div>
      `;

      termsDomMounted = true;
      const inputEl = document.getElementById('nzTermSearchInput');
      if (inputEl) {
        inputEl.addEventListener('input', debounce(function () {
          filterTermsDom();
        }, 250));
      }
      applySemanticHighlight(host);
    }, host, '名詞速查表');
  }

  function filterTermsDom() {
    if (typeof document === 'undefined') return 0;
    if (!termsDomMounted) renderTermsToolbox();
    const inputEl = document.getElementById('nzTermSearchInput');
    const query = inputEl ? inputEl.value : '';
    const idx = getTermSearchIndex();
    const matched = searchTermsInstant(idx, query, termFilterCategory);
    const matchedIds = new Set(matched.map(function (m) { return String(m.id); }));

    // Update category pill active state
    document.querySelectorAll('#nzTermCatRow .nz-term-cat-pill').forEach(function (pill) {
      pill.classList.toggle('is-active', pill.getAttribute('data-cat') === termFilterCategory);
    });

    // Pure display: none toggling — zero DOM thrashing!
    const grid = document.getElementById('nzTermsGrid');
    if (grid) {
      const cards = grid.querySelectorAll('.nz-term-card');
      cards.forEach(function (card) {
        const id = card.getAttribute('data-term-id');
        card.style.display = matchedIds.has(id) ? '' : 'none';
      });
    }

    const cntEl = document.getElementById('nzTermMatchCount');
    if (cntEl) cntEl.textContent = `顯示 ${matched.length} / ${idx.length} 筆`;
    const emptyEl = document.getElementById('nzTermsEmpty');
    if (emptyEl) emptyEl.classList.toggle('hidden', matched.length > 0);
    return matched.length;
  }

  function toggleTermDefinitionMask(force) {
    termMaskEnabled = typeof force === 'boolean' ? force : !termMaskEnabled;
    if (typeof document !== 'undefined') {
      const btn = document.getElementById('nzTermMaskBtn');
      if (btn) {
        btn.textContent = termMaskEnabled ? '👁️ 顯示全部定義' : '🙈 隱藏定義抽考';
        btn.setAttribute('aria-pressed', termMaskEnabled ? 'true' : 'false');
        btn.className = 'nz-mini-btn ' + (termMaskEnabled ? 'nz-mini-btn-amber' : 'nz-mini-btn-teal');
      }
      document.querySelectorAll('#nzTermsGrid .nz-term-def').forEach(function (el) {
        el.classList.toggle('is-masked', termMaskEnabled);
        el.classList.remove('is-revealed');
      });
    }
    callAppToast(termMaskEnabled ? '已開啟「隱藏定義抽考」模式（點擊任一卡片可偷看解答）' : '已恢復顯示全部名詞定義');
    return termMaskEnabled;
  }

  // --- Laptop Keyboard Shortcuts ---
  function handleKeyboardShortcuts(ev) {
    const tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) {
      return;
    }
    if (ev.key === 'Escape') {
      if (drawerOpen) closeQuizDrawer();
      if (sidebarOpen) toggleSidebarDrawer(false);
      const pop = document.getElementById('nzStatutePopover');
      if (pop && !pop.classList.contains('hidden')) pop.classList.add('hidden');
      closeApiKeyModal();
      return;
    }
    if (drawerOpen && ['1', '2', '3', '4'].includes(ev.key)) {
      // Find first unanswered question in drawer and answer it
      const optKey = ['A', 'B', 'C', 'D'][Number(ev.key) - 1];
      for (let i = 0; i < drawerQuizItems.length; i++) {
        const qId = String(drawerQuizItems[i].id || ('DQ-' + i));
        if (!drawerAnswers[qId]) {
          const btn = document.querySelector(`#nzQuizDrawer [data-nz-action="answer-drawer"][data-qid="${qId}"][data-opt="${optKey}"]`);
          if (btn) {
            ev.preventDefault();
            btn.click();
          }
          break;
        }
      }
      return;
    }
    if (ev.key === 'ArrowLeft' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
      const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
      const prev = ids[(ids.indexOf(currentUnitId) - 1 + ids.length) % ids.length];
      renderUnitStudio(prev);
      syncProgressUI();
      return;
    }
    if (ev.key === 'ArrowRight' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
      const ids = ['M01','M02','M03','M04','M05','M06','M07','M08','M09','M10','M11','M12'];
      const next = ids[(ids.indexOf(currentUnitId) + 1) % ids.length];
      renderUnitStudio(next);
      syncProgressUI();
      return;
    }
    if (ev.code === 'Space' && tag !== 'BUTTON' && tag !== 'A' && !drawerOpen) {
      const homeView = document.getElementById('view-home');
      if (homeView && !homeView.classList.contains('hidden')) {
        ev.preventDefault();
        currentCalcState = unlockNextStep(currentCalcState);
        renderUnitStudio(currentUnitId);
      }
    }
  }

  // --- Bootstrap ---
  function initUXEngine() {
    if (typeof document === 'undefined') return;

    // 0. Install Global Error Boundary immediately
    installGlobalErrorBoundary();

    // 1. Restore reading mode (default compact) and font size (default 16px)
    let savedMode = 'compact';
    let savedFont = '16';
    try {
      savedMode = localStorage.getItem(READING_MODE_STORAGE) || 'compact';
      savedFont = localStorage.getItem(FONT_SIZE_STORAGE) || '16';
    } catch (e) {}
    applyReadingMode(savedMode, false);
    applyFontSize(savedFont === '19', false);

    // 2. Single parent event delegation on document.body
    document.body.addEventListener('click', handleDelegatedClick);
    document.addEventListener('keydown', handleKeyboardShortcuts);

    // 3. IndexedDB version-check cache busting
    const bankVer = (rootObj.IPAS_MANIFEST && rootObj.IPAS_MANIFEST.bankVersion) || 'offline-fallback';
    OfflineDB.checkVersionAndBust(bankVer);

    // 4. API Key 15-min idle monitor
    ApiKeyVault.startIdleMonitor(updateApiKeyModalUI);

    // 5. Render initial 4-core-module unit studio, terms instant search toolbox & progress sync
    renderUnitStudio(currentUnitId);
    renderTermsToolbox();
    syncProgressUI();

    // 6. Load official_notices.json via Triple-Layer Fallback (IndexedDB -> 3s Fetch -> Static)
    loadOfficialNoticesWithTimeout();

    // 7. Wire 250ms debounced search for Exam & Refs
    const examSearch = document.getElementById('examSearchInput');
    if (examSearch) {
      const onExamSearch = debounce(function () {
        const bridge = getAppBridge();
        if (bridge && typeof bridge.setExamSearch === 'function') {
          bridge.setExamSearch(examSearch.value || '');
        }
      }, 250);
      examSearch.addEventListener('input', onExamSearch);
    }

    const refSearch = document.getElementById('refSearchInput');
    if (refSearch && typeof rootObj.renderRefs === 'function') {
      refSearch.removeAttribute('oninput');
      refSearch.addEventListener('input', debounce(function () {
        rootObj.renderRefs();
        const refsList = document.getElementById('refsList');
        if (refsList) applySemanticHighlight(refsList);
      }, 250));
    }

    // Apply semantic highlighting to initial visible refs/cards
    const refsList = document.getElementById('refsList');
    if (refsList) applySemanticHighlight(refsList);

    // 8. Schedule idle prefetch for next chapter & calculator modules
    scheduleIdlePrefetch(currentUnitId);
  }

  // Install Global Error Boundary immediately at module load to catch early boot errors
  installGlobalErrorBoundary();

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initUXEngine);
    } else {
      setTimeout(initUXEngine, 0);
    }
  }

  return {
    DB_NAME: DB_NAME,
    IDLE_LOCK_MS: IDLE_LOCK_MS,
    OFFLINE_TIMEOUT_MS: OFFLINE_TIMEOUT_MS,
    EBBINGHAUS_DAYS: EBBINGHAUS_DAYS,
    TRAP_TAGS: TRAP_TAGS,
    QUICK_ERROR_TAGS: QUICK_ERROR_TAGS,
    DEFAULT_EXAM_SCHEDULE: DEFAULT_EXAM_SCHEDULE,
    UNIT_STUDY_DATA: UNIT_STUDY_DATA,
    TERMS_GLOSSARY: TERMS_GLOSSARY,
    KAOHSIUNG_CLUSTERS: KAOHSIUNG_CLUSTERS,
    // v1.0 Testable UMD Exports
    paginateItems: paginateItems,
    searchTermsInstant: searchTermsInstant,
    buildTermSearchIndex: buildTermSearchIndex,
    loadWithTripleFallback: loadWithTripleFallback,
    createCalcStateMachine: createCalcStateMachine,
    generateWhatIfVariant: generateWhatIfVariant,
    formatThousands: formatThousands,
    parseNumericInput: parseNumericInput,
    copyCalcMarkdown: copyCalcMarkdown,
    copyCalcMarkdownToClipboard: copyCalcMarkdownToClipboard,
    safeGet: safeGet,
    safeRender: safeRender,
    installGlobalErrorBoundary: installGlobalErrorBoundary,
    scheduleIdlePrefetch: scheduleIdlePrefetch,
    renderTermsToolbox: renderTermsToolbox,
    filterTermsDom: filterTermsDom,
    toggleTermDefinitionMask: toggleTermDefinitionMask,
    // Core & Legacy Exports
    parseOfficialNotices: parseOfficialNotices,
    createCalcState: createCalcState,
    unlockNextStep: unlockNextStep,
    expandAllSteps: expandAllSteps,
    resetSteps: resetSteps,
    setCalcMode: setCalcMode,
    formatProgressDots: formatProgressDots,
    generateWhatIfProblem: generateWhatIfProblem,
    applySemanticHighlight: applySemanticHighlight,
    extractRadarKeywords: extractRadarKeywords,
    classifyTrapTag: classifyTrapTag,
    buildWrongContrastHtml: buildWrongContrastHtml,
    updateSrsEbbinghaus: updateSrsEbbinghaus,
    mergeGasProgress: mergeGasProgress,
    OfflineDB: OfflineDB,
    ApiKeyVault: ApiKeyVault,
    buildObsidianMarkdown: buildObsidianMarkdown,
    syncProgressUI: syncProgressUI,
    renderUnitStudio: renderUnitStudio,
    openQuizDrawer: openQuizDrawer,
    closeQuizDrawer: closeQuizDrawer,
    toggleSidebarDrawer: toggleSidebarDrawer,
    toggleReadingMode: toggleReadingMode,
    toggleFontSize: toggleFontSize,
    openApiKeyModal: openApiKeyModal,
    closeApiKeyModal: closeApiKeyModal,
    showStatutePopover: showStatutePopover,
    copyObsidianToClipboard: copyObsidianToClipboard,
    initUXEngine: initUXEngine
  };
});
