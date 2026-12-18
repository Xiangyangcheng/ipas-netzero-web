/* ============================================================================
 * sync-guard.js
 * ipas-netzero-web 同步守衛、離線佇列 (ipas_outbox_v1)、逾時與嚴格 JSON 驗證、
 * 穩定作答編碼、GAS /exec 白名單與全域 XSS / 公式注入防護模組
 * - 對標 jh-cap-exam/js/exam-sync-guard.js 高穩定架構
 * - 零外部依賴，支援瀏覽器全域 window.IpasSyncGuard 與 Node.js CommonJS 驗證
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IpasSyncGuard = factory();
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var OUTBOX_KEY = 'ipas_outbox_v1';
  var MAX_OUTBOX_ITEMS = 50;
  var MAX_DIAG_LOGS = 20;
  var DEFAULT_GET_TIMEOUT_MS = 10000;
  var DEFAULT_POST_TIMEOUT_MS = 15000;
  var DEFAULT_JITTER_MIN_MS = 0;
  var DEFAULT_JITTER_MAX_MS = 5000;
  var MAX_BUSY_AUTO_RETRIES = 4;
  var ORIG_KEY_PREFIX = '__ORIG_KEY__:';

  var FORMULA_PREFIX_RE = /^[\u0000-\u0020]*[=+\-@\uFF1D\uFF0B\uFF0D\t\r]/;
  var CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
  var GAS_EXEC_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/;

  // ---------- 1. 全域 XSS 跳脫、控制字元與公式注入防護 ----------

  function stripControlChars(val) {
    if (val == null) return '';
    return String(val).replace(/\r\n?/g, '\n').replace(CONTROL_CHARS_RE, '');
  }

  function trimText(val) {
    return stripControlChars(val).trim();
  }

  function escapeHtmlSafe(val) {
    return stripControlChars(val).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function escapeJsArg(val) {
    return escapeHtmlSafe(
      stripControlChars(val)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
    );
  }

  function safeSlice(str, maxLen) {
    var s = stripControlChars(str);
    var limit = Math.max(0, Math.floor(Number(maxLen) || 0));
    if (!limit || s.length <= limit) return s;
    var cut = s.slice(0, limit);
    var lastCode = cut.charCodeAt(cut.length - 1);
    if (lastCode >= 0xD800 && lastCode <= 0xDBFF) {
      cut = cut.slice(0, -1);
    }
    return cut;
  }

  function normalizeQuestionId(raw, fallback) {
    if (raw === 0) return '0';
    if (raw != null) {
      var s = trimText(raw);
      if (s !== '') return s;
    }
    if (fallback === 0) return '0';
    return fallback != null ? trimText(fallback) : '';
  }

  function hasFormulaPrefix(val) {
    if (val == null || typeof val === 'number' || typeof val === 'boolean') return false;
    var s = stripControlChars(val);
    if (!s) return false;
    return FORMULA_PREFIX_RE.test(s);
  }

  function escapeFormulaText(val) {
    if (val == null) return '';
    var s = stripControlChars(val);
    if (!s) return '';
    if (s.charAt(0) === "'") return s;
    if (FORMULA_PREFIX_RE.test(s)) {
      return "'" + s;
    }
    return s;
  }

  // ---------- 2. 數學分母與有限數防護 ----------

  function toFiniteNumber(val, fallback) {
    var fb = (typeof fallback === 'number' && isFinite(fallback)) ? fallback : 0;
    if (val === '' || val === null || val === undefined || typeof val === 'boolean') return fb;
    var n = Number(val);
    return (typeof n === 'number' && isFinite(n)) ? n : fb;
  }

  function clampNumber(val, minVal, maxVal, fallback) {
    var n = toFiniteNumber(val, fallback);
    if (typeof minVal === 'number' && n < minVal) n = minVal;
    if (typeof maxVal === 'number' && n > maxVal) n = maxVal;
    return n;
  }

  function safePct(part, attempts) {
    var p = toFiniteNumber(part, 0);
    var a = toFiniteNumber(attempts, 0);
    if (a <= 0) return 0;
    return clampNumber(Math.round((p / a) * 100), 0, 100, 0);
  }

  // ---------- 3. GAS /exec URL 正則驗證與安全參數拼接 ----------

  function appendQueryParams(baseUrl, params) {
    var rawUrl = trimText(baseUrl);
    if (!rawUrl || !params || typeof params !== 'object') return rawUrl;
    var hashIdx = rawUrl.indexOf('#');
    var hashPart = '';
    var mainPart = rawUrl;
    if (hashIdx >= 0) {
      hashPart = rawUrl.slice(hashIdx);
      mainPart = rawUrl.slice(0, hashIdx);
    }
    var pairs = [];
    var keys = Object.keys(params);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!Object.prototype.hasOwnProperty.call(params, k)) continue;
      var v = params[k];
      if (v === undefined || v === null) continue;
      var strVal = String(v).trim();
      if (strVal === '') continue;
      pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(strVal));
    }
    if (!pairs.length) return rawUrl;
    var sep;
    if (mainPart.indexOf('?') === -1) {
      sep = '?';
    } else if (mainPart.charAt(mainPart.length - 1) === '?' || mainPart.charAt(mainPart.length - 1) === '&') {
      sep = '';
    } else {
      sep = '&';
    }
    return mainPart + sep + pairs.join('&') + hashPart;
  }

  function validateGasExecUrl(url) {
    var u = trimText(url);
    if (!u) return { ok: false, reason: 'EMPTY_URL', url: '' };
    if (u.indexOf('YOUR_SCRIPT_ID') >= 0 || u.indexOf('請填入') >= 0) {
      return { ok: false, reason: 'PLACEHOLDER_URL', url: '' };
    }
    if (/\/dev(?:\?|$)/i.test(u)) {
      return { ok: false, reason: 'DEV_ENDPOINT_FORBIDDEN', url: '' };
    }
    if (!GAS_EXEC_URL_RE.test(u)) {
      return { ok: false, reason: 'INVALID_GAS_EXEC_URL', url: '' };
    }
    return { ok: true, reason: 'OK', url: u };
  }

  // ---------- 4. 診斷緩衝區（零個資、零金鑰） ----------

  var diagLogs = [];

  function sanitizeDiagError(errText) {
    var s = safeSlice(trimText(errText), 140);
    s = s.replace(/(token|key|secret|auth)\s*[:=]\s*[^\s,&;]+/gi, '$1=[REDACTED]');
    s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL_REDACTED]');
    return s;
  }

  function logSyncEvent(event) {
    var ev = (event && typeof event === 'object') ? event : {};
    var entry = {
      ts: new Date().toISOString(),
      kind: trimText(ev.kind || 'INFO'),
      submissionId: safeSlice(trimText(ev.submissionId || ''), 48),
      httpStatus: ev.httpStatus != null ? toFiniteNumber(ev.httpStatus, 0) : null,
      ok: typeof ev.ok === 'boolean' ? ev.ok : null,
      queued: !!ev.queued,
      errorReason: sanitizeDiagError(ev.errorReason || ''),
      pendingCount: Math.max(0, Math.floor(toFiniteNumber(ev.pendingCount, 0))),
      storageMode: trimText(ev.storageMode || ResilientStorage.getStatus().mode)
    };
    diagLogs.push(entry);
    if (diagLogs.length > MAX_DIAG_LOGS) {
      diagLogs = diagLogs.slice(-MAX_DIAG_LOGS);
    }
    return entry;
  }

  function getDiagLogs() {
    return diagLogs.slice();
  }

  function clearDiagLogs() {
    diagLogs = [];
  }

  // ---------- 5. ResilientStorage（QuotaExceededError / 無痕模式自動退避） ----------

  var ResilientStorage = (function () {
    var memoryStore = {};
    var dirtyMemoryKeys = {};
    var customAdapter = null;
    var mode = 'localStorage';
    var lastError = '';
    var fallbackCount = 0;

    function getNativeStorage() {
      if (customAdapter) return customAdapter;
      try {
        if (typeof localStorage !== 'undefined' && localStorage) return localStorage;
      } catch (e) {
        mode = 'memoryStore';
        lastError = (e && e.name) ? String(e.name) : 'StorageUnavailable';
      }
      return null;
    }

    function markFallback(err) {
      mode = 'memoryStore';
      fallbackCount += 1;
      lastError = (err && err.name) ? String(err.name) : (err && err.message ? String(err.message) : 'StorageError');
    }

    function getItem(key) {
      var k = String(key || '');
      if (!k) return null;
      if (dirtyMemoryKeys[k]) {
        return Object.prototype.hasOwnProperty.call(memoryStore, k) ? memoryStore[k] : null;
      }
      var st = getNativeStorage();
      if (st) {
        try {
          var v = st.getItem(k);
          if (v !== null && v !== undefined) {
            memoryStore[k] = String(v);
            return String(v);
          }
          if (Object.prototype.hasOwnProperty.call(memoryStore, k)) {
            return memoryStore[k];
          }
          return null;
        } catch (e) {
          markFallback(e);
        }
      }
      return Object.prototype.hasOwnProperty.call(memoryStore, k) ? memoryStore[k] : null;
    }

    function setItem(key, value) {
      var k = String(key || '');
      if (!k) return { ok: false, backend: 'none', error: 'EMPTY_KEY' };
      var strVal = String(value == null ? '' : value);
      memoryStore[k] = strVal;
      var st = getNativeStorage();
      if (st) {
        try {
          st.setItem(k, strVal);
          dirtyMemoryKeys[k] = false;
          if (!customAdapter && mode === 'memoryStore') {
            mode = 'localStorage';
          }
          return { ok: true, backend: 'localStorage', error: '' };
        } catch (e) {
          dirtyMemoryKeys[k] = true;
          markFallback(e);
          return { ok: true, backend: 'memoryStore', error: lastError };
        }
      }
      dirtyMemoryKeys[k] = true;
      mode = 'memoryStore';
      return { ok: true, backend: 'memoryStore', error: lastError || 'NO_LOCAL_STORAGE' };
    }

    function removeItem(key) {
      var k = String(key || '');
      if (!k) return;
      delete memoryStore[k];
      delete dirtyMemoryKeys[k];
      var st = getNativeStorage();
      if (st) {
        try { st.removeItem(k); } catch (e) { markFallback(e); }
      }
    }

    function getJson(key, fallback) {
      var raw = getItem(key);
      if (raw == null || raw === '') return fallback;
      try {
        var parsed = JSON.parse(raw);
        return (parsed === null || parsed === undefined) ? fallback : parsed;
      } catch (e) {
        return fallback;
      }
    }

    function setJson(key, obj) {
      try {
        return setItem(key, JSON.stringify(obj));
      } catch (e) {
        markFallback(e);
        return { ok: false, backend: 'memoryStore', error: lastError };
      }
    }

    function setStorageAdapter(adapter) {
      customAdapter = adapter || null;
      if (!customAdapter) {
        mode = 'localStorage';
        lastError = '';
      }
    }

    function clearMemoryStore() {
      memoryStore = {};
      dirtyMemoryKeys = {};
      fallbackCount = 0;
      lastError = '';
      mode = customAdapter ? mode : 'localStorage';
    }

    function getStatus() {
      return {
        mode: mode,
        lastError: lastError,
        fallbackCount: fallbackCount,
        memoryKeyCount: Object.keys(memoryStore).length
      };
    }

    return {
      getItem: getItem,
      setItem: setItem,
      removeItem: removeItem,
      getJson: getJson,
      setJson: setJson,
      setStorageAdapter: setStorageAdapter,
      clearMemoryStore: clearMemoryStore,
      getStatus: getStatus
    };
  })();

  // ---------- 6. submissionId、逾時控制與嚴格 {ok:true} JSON 驗證 ----------

  function generateSubmissionId(prefix) {
    var pfx = trimText(prefix || 'ipas').replace(/[^A-Za-z0-9_-]/g, '') || 'ipas';
    var now = new Date();
    var y = String(now.getFullYear());
    var m = String(now.getMonth() + 1);
    if (m.length < 2) m = '0' + m;
    var d = String(now.getDate());
    if (d.length < 2) d = '0' + d;
    var ts = now.getTime().toString(36);
    var rand = '';
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        rand = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
      }
    } catch (e) {}
    if (!rand) {
      rand = Math.random().toString(36).slice(2, 10);
    }
    return pfx + '-' + y + m + d + '-' + ts + '-' + rand;
  }

  function makeSyncError(code, message, extra) {
    var err = new Error(message || code);
    err.code = code || 'SYNC_ERROR';
    if (extra && typeof extra === 'object') {
      if (extra.httpStatus != null) err.httpStatus = extra.httpStatus;
      if (extra.data !== undefined) err.data = extra.data;
      if (extra.busy === true) err.busy = true;
    }
    return err;
  }

  function isQuotaError(errOrRes) {
    if (!errOrRes) return false;
    var text = '';
    if (typeof errOrRes === 'string') {
      text = errOrRes;
    } else if (typeof errOrRes === 'object') {
      text = String(errOrRes.name || '') + ' ' + String(errOrRes.error || '') + ' ' + String(errOrRes.message || '');
    }
    return /QuotaExceededError|NS_ERROR_DOM_QUOTA_REACHED|QUOTA/i.test(text);
  }

  function isBusySignal(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (obj.busy === true || obj.code === 'SERVER_BUSY') return true;
    if (obj.data && typeof obj.data === 'object' && obj.data.busy === true) return true;
    return false;
  }

  function computeRetryJitterMs(minMs, maxMs) {
    var lo = Math.max(0, Math.floor(toFiniteNumber(minMs, DEFAULT_JITTER_MIN_MS)));
    var hi = Math.max(lo, Math.floor(toFiniteNumber(maxMs, DEFAULT_JITTER_MAX_MS)));
    if (hi <= lo) return lo;
    return lo + Math.floor(Math.random() * (hi - lo + 1));
  }

  function delayMs(ms, customDelayFn) {
    var wait = Math.max(0, Math.floor(toFiniteNumber(ms, 0)));
    if (wait <= 0) return Promise.resolve();
    if (typeof customDelayFn === 'function') {
      return Promise.resolve(customDelayFn(wait));
    }
    return new Promise(function (resolve) {
      setTimeout(resolve, wait);
    });
  }

  function fetchJsonWithTimeout(url, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var method = String(opts.method || 'GET').toUpperCase();
    var defaultTimeout = method === 'POST' ? DEFAULT_POST_TIMEOUT_MS : DEFAULT_GET_TIMEOUT_MS;
    var timeoutMs = Math.max(1000, Math.floor(toFiniteNumber(opts.timeoutMs, defaultTimeout)));
    var requireOkTrue = opts.requireOkTrue !== false;
    var externalSignal = opts.signal || null;

    var hasAbort = typeof AbortController !== 'undefined';
    var controller = hasAbort ? new AbortController() : null;
    var timedOut = false;
    var timerId = null;

    function onExternalAbort() {
      if (controller) {
        try { controller.abort(); } catch (e) {}
      }
    }

    if (externalSignal) {
      if (externalSignal.aborted) {
        return Promise.reject(makeSyncError('ABORTED', '請求已被新操作取消'));
      }
      if (typeof externalSignal.addEventListener === 'function') {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    var fetchOpts = {
      method: method
    };
    if (opts.headers) fetchOpts.headers = opts.headers;
    if (opts.body !== undefined) fetchOpts.body = opts.body;
    if (controller) fetchOpts.signal = controller.signal;

    var fetchPromise = new Promise(function (resolve, reject) {
      timerId = setTimeout(function () {
        timedOut = true;
        if (controller) {
          try { controller.abort(); } catch (e) {}
        }
        reject(makeSyncError('TIMEOUT', '連線逾時（超過 ' + Math.round(timeoutMs / 1000) + ' 秒）'));
      }, timeoutMs);

      Promise.resolve().then(function () {
        if (typeof fetch !== 'function') {
          throw makeSyncError('FETCH_UNAVAILABLE', '目前環境不支援 fetch');
        }
        return fetch(url, fetchOpts);
      }).then(function (res) {
        var httpStatus = res && typeof res.status === 'number' ? res.status : 0;
        var contentType = (res && res.headers && typeof res.headers.get === 'function')
          ? String(res.headers.get('content-type') || '').toLowerCase()
          : '';
        return res.text().then(function (text) {
          var bodyText = String(text == null ? '' : text);
          if (!res.ok) {
            throw makeSyncError('HTTP_' + httpStatus, '伺服器回應錯誤（HTTP ' + httpStatus + '）', { httpStatus: httpStatus });
          }
          var trimmed = bodyText.trim();
          if (!trimmed || trimmed.charAt(0) === '<' || contentType.indexOf('text/html') >= 0) {
            throw makeSyncError(
              'NON_JSON_HTML_RESPONSE',
              'GAS 回傳 HTML 頁面而非 JSON（請確認 Web App 存取權限為「所有人」且網址結尾為 /exec）',
              { httpStatus: httpStatus }
            );
          }
          var parsed;
          try {
            parsed = JSON.parse(trimmed);
          } catch (parseErr) {
            throw makeSyncError('INVALID_JSON_RESPONSE', '伺服器回傳非有效 JSON 格式', { httpStatus: httpStatus });
          }
          if (!parsed || typeof parsed !== 'object') {
            throw makeSyncError('INVALID_JSON_SHAPE', '伺服器回傳格式異常', { httpStatus: httpStatus, data: parsed });
          }
          if (parsed.busy === true) {
            var busyMsg = trimText(parsed.error || parsed.message || '後端忙碌中（已排入佇列重試）');
            throw makeSyncError('SERVER_BUSY', busyMsg, { httpStatus: httpStatus, data: parsed, busy: true });
          }
          if (requireOkTrue && parsed.ok !== true) {
            var srvErr = trimText(parsed.error || parsed.message || '伺服器未回傳 ok:true');
            throw makeSyncError('SERVER_NOT_OK', srvErr, { httpStatus: httpStatus, data: parsed });
          }
          resolve({ ok: true, data: parsed, httpStatus: httpStatus });
        });
      }).catch(function (err) {
        if (timedOut) return;
        if (err && err.name === 'AbortError') {
          reject(makeSyncError('ABORTED', '請求已被新操作取消'));
          return;
        }
        reject(err);
      });
    });

    return fetchPromise.then(function (val) {
      if (timerId !== null) clearTimeout(timerId);
      if (externalSignal && typeof externalSignal.removeEventListener === 'function') {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
      return val;
    }, function (err) {
      if (timerId !== null) clearTimeout(timerId);
      if (externalSignal && typeof externalSignal.removeEventListener === 'function') {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
      throw err;
    });
  }

  function runGasScriptWithTimeout(invokeFn, timeoutMs, requireOkTrue) {
    var ms = Math.max(1000, Math.floor(toFiniteNumber(timeoutMs, DEFAULT_POST_TIMEOUT_MS)));
    var needOk = requireOkTrue !== false;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timerId = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(makeSyncError('TIMEOUT', 'GAS 內部呼叫逾時（超過 ' + Math.round(ms / 1000) + ' 秒）'));
      }, ms);

      function finishOk(res) {
        if (settled) return;
        settled = true;
        clearTimeout(timerId);
        if (!res || typeof res !== 'object') {
          reject(makeSyncError('INVALID_GAS_RESPONSE', 'GAS 回傳格式異常'));
          return;
        }
        if (res.busy === true) {
          reject(makeSyncError('SERVER_BUSY', trimText(res.error || res.message || 'GAS 忙碌中（已排入佇列重試）'), { data: res, busy: true }));
          return;
        }
        if (needOk && res.ok !== true) {
          reject(makeSyncError('SERVER_NOT_OK', trimText(res.error || res.message || 'GAS 未確認成功'), { data: res }));
          return;
        }
        resolve(res);
      }

      function finishErr(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timerId);
        var msg = (err && err.message) ? String(err.message) : String(err || 'GAS 呼叫失敗');
        reject(makeSyncError('GAS_RUN_ERROR', msg));
      }

      try {
        invokeFn(finishOk, finishErr);
      } catch (syncErr) {
        finishErr(syncErr);
      }
    });
  }

  // ---------- 7. 離線佇列 ipas_outbox_v1（整批確認才清除 + 0-5s 隨機抖動 + busy:true 排程重試） ----------

  var isFlushingOutbox = false;
  var scheduledRetryTimer = null;
  var busyAutoRetryRounds = 0;

  function loadOutbox() {
    var list = ResilientStorage.getJson(OUTBOX_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (item) {
      return item && typeof item === 'object' && item.payload && typeof item.payload === 'object';
    });
  }

  function saveOutboxList(list) {
    if (!Array.isArray(list) || list.length === 0) {
      ResilientStorage.removeItem(OUTBOX_KEY);
      return { ok: true, pendingCount: 0 };
    }
    var trimmed = list.slice(-MAX_OUTBOX_ITEMS);
    var res = ResilientStorage.setJson(OUTBOX_KEY, trimmed);
    return { ok: res.ok, pendingCount: trimmed.length, backend: res.backend };
  }

  function sanitizeExamPayload(raw) {
    var p = (raw && typeof raw === 'object') ? raw : {};
    var subId = normalizeQuestionId(p.submissionId != null ? p.submissionId : p.request_id, '') || generateSubmissionId('ipas');
    var weakList = Array.isArray(p.weakCategories)
      ? p.weakCategories.slice(0, 24).map(function (w) { return escapeFormulaText(safeSlice(w, 60)); })
      : [];
    var wrongIds = Array.isArray(p.wrongQuestionIds)
      ? p.wrongQuestionIds.slice(0, 500).map(function (id) { return escapeFormulaText(normalizeQuestionId(id, '')); }).filter(Boolean)
      : [];
    return {
      action: 'submitExam',
      submissionId: escapeFormulaText(subId),
      request_id: escapeFormulaText(subId),
      examSystem: escapeFormulaText(safeSlice(p.examSystem || 'iPAS 中級', 40)),
      totalQuestions: Math.max(0, Math.floor(toFiniteNumber(p.totalQuestions, 0))),
      answeredCount: Math.max(0, Math.floor(toFiniteNumber(p.answeredCount != null ? p.answeredCount : p.totalQuestions, 0))),
      correctCount: Math.max(0, Math.floor(toFiniteNumber(p.correctCount, 0))),
      score: clampNumber(toFiniteNumber(p.score, 0), 0, 100, 0),
      elapsedSec: Math.max(0, Math.floor(toFiniteNumber(p.elapsedSec, 0))),
      weakCategories: weakList,
      wrongQuestionIds: wrongIds,
      timestamp: trimText(p.timestamp || new Date().toISOString())
    };
  }

  function enqueueOutbox(payload) {
    var cleanPayload = sanitizeExamPayload(payload);
    var list = loadOutbox();
    var exists = list.some(function (it) {
      return it && it.submissionId === cleanPayload.submissionId;
    });
    var entry = {
      submissionId: cleanPayload.submissionId,
      queuedAt: new Date().toISOString(),
      attempts: 0,
      payload: cleanPayload
    };
    if (!exists) {
      list.push(entry);
    }
    var saveRes = saveOutboxList(list);
    logSyncEvent({
      kind: 'OUTBOX_ENQUEUE',
      submissionId: cleanPayload.submissionId,
      queued: true,
      pendingCount: saveRes.pendingCount
    });
    return { ok: saveRes.ok, submissionId: cleanPayload.submissionId, pendingCount: saveRes.pendingCount };
  }

  function cancelScheduledOutboxFlush() {
    if (scheduledRetryTimer !== null) {
      clearTimeout(scheduledRetryTimer);
      scheduledRetryTimer = null;
    }
  }

  function scheduleOutboxFlush(senderFn, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    if (loadOutbox().length === 0) {
      cancelScheduledOutboxFlush();
      return { scheduled: false, delayMs: 0 };
    }
    var waitMs = computeRetryJitterMs(
      opts.minJitterMs != null ? opts.minJitterMs : DEFAULT_JITTER_MIN_MS,
      opts.maxJitterMs != null ? opts.maxJitterMs : DEFAULT_JITTER_MAX_MS
    );
    if (scheduledRetryTimer !== null) {
      return { scheduled: true, coalesced: true, delayMs: waitMs };
    }
    logSyncEvent({
      kind: 'OUTBOX_RETRY_SCHEDULED',
      queued: true,
      pendingCount: loadOutbox().length,
      errorReason: 'jitter=' + waitMs + 'ms'
    });
    scheduledRetryTimer = setTimeout(function () {
      scheduledRetryTimer = null;
      flushOutbox(senderFn, {
        minJitterMs: opts.minJitterMs,
        maxJitterMs: opts.maxJitterMs,
        jitterBeforeFirst: false,
        delayFn: opts.delayFn,
        autoRetryOnBusy: opts.autoRetryOnBusy,
        onFlushDone: opts.onFlushDone
      }).then(function (res) {
        if (typeof opts.onFlushDone === 'function') {
          try { opts.onFlushDone(res); } catch (e) {}
        }
      }).catch(function () {});
    }, waitMs);
    return { scheduled: true, coalesced: false, delayMs: waitMs };
  }

  function flushOutbox(senderFn, options) {
    var opts = (options && typeof options === 'object') ? options : {};
    if (isFlushingOutbox) {
      return Promise.resolve({
        ok: false,
        busy: true,
        serverBusy: false,
        flushed: 0,
        failed: 0,
        busyCount: 0,
        pendingCount: loadOutbox().length
      });
    }
    var snapshot = loadOutbox();
    if (!snapshot.length) {
      busyAutoRetryRounds = 0;
      cancelScheduledOutboxFlush();
      return Promise.resolve({ ok: true, busy: false, serverBusy: false, flushed: 0, failed: 0, busyCount: 0, pendingCount: 0 });
    }
    if (typeof senderFn !== 'function') {
      return Promise.resolve({ ok: false, busy: false, serverBusy: false, flushed: 0, failed: snapshot.length, busyCount: 0, pendingCount: snapshot.length });
    }

    isFlushingOutbox = true;
    var succeededIds = {};
    var failedMetaById = {};
    var flushedCount = 0;
    var failedCount = 0;
    var busyCount = 0;
    var jitterMin = opts.minJitterMs != null ? opts.minJitterMs : DEFAULT_JITTER_MIN_MS;
    var jitterMax = opts.maxJitterMs != null ? opts.maxJitterMs : DEFAULT_JITTER_MAX_MS;
    var jitterBeforeFirst = opts.jitterBeforeFirst === true;
    var customDelayFn = opts.delayFn;

    function processIndex(idx) {
      if (idx >= snapshot.length) {
        return Promise.resolve();
      }
      var item = snapshot[idx];
      var shouldJitter = (idx > 0) || jitterBeforeFirst;
      var waitBeforeSend = shouldJitter ? computeRetryJitterMs(jitterMin, jitterMax) : 0;
      return delayMs(waitBeforeSend, customDelayFn)
        .then(function () {
          return senderFn(item.payload, item);
        })
        .then(function (res) {
          if (isBusySignal(res)) {
            throw makeSyncError('SERVER_BUSY', '後端併發忙碌中（busy:true），保留佇列稍後重試', { busy: true, data: res });
          }
          var verified = !!(res && (res.data && typeof res.data === 'object' ? res.data.ok === true : res.ok === true));
          if (!verified) {
            throw makeSyncError('UNVERIFIED_OUTBOX_SEND', '伺服器未回傳 ok:true');
          }
          succeededIds[item.submissionId] = true;
          flushedCount += 1;
          logSyncEvent({
            kind: 'OUTBOX_FLUSH_OK',
            submissionId: item.submissionId,
            ok: true,
            pendingCount: Math.max(0, snapshot.length - flushedCount)
          });
        })
        .catch(function (err) {
          failedCount += 1;
          var isSrvBusy = isBusySignal(err);
          if (isSrvBusy) busyCount += 1;
          var nextAttempts = toFiniteNumber(item.attempts, 0) + 1;
          var errNote = sanitizeDiagError(err && err.message ? err.message : String(err || 'SEND_FAILED'));
          failedMetaById[item.submissionId] = { attempts: nextAttempts, lastError: errNote, busy: isSrvBusy };
          logSyncEvent({
            kind: isSrvBusy ? 'OUTBOX_FLUSH_BUSY' : 'OUTBOX_FLUSH_FAIL',
            submissionId: item.submissionId,
            ok: false,
            queued: true,
            errorReason: errNote,
            pendingCount: snapshot.length - flushedCount
          });
        })
        .then(function () {
          return processIndex(idx + 1);
        });
    }

    return processIndex(0).then(function () {
      // 整批執行完畢後，僅移除已獲得 {ok:true} 確認的項目；保留期間新加入與未確認（含 busy:true）項目並回寫重試紀錄
      var latest = loadOutbox();
      var remaining = latest.filter(function (it) {
        return !(it && succeededIds[it.submissionId]);
      }).map(function (it) {
        var meta = failedMetaById[it.submissionId];
        if (!meta) return it;
        return {
          submissionId: it.submissionId,
          queuedAt: it.queuedAt,
          attempts: meta.attempts,
          lastError: meta.lastError,
          payload: it.payload
        };
      });
      var saveRes = saveOutboxList(remaining);
      var serverBusy = busyCount > 0;
      if (saveRes.pendingCount === 0) {
        busyAutoRetryRounds = 0;
      }
      return {
        ok: failedCount === 0 && saveRes.pendingCount === 0,
        busy: false,
        serverBusy: serverBusy,
        flushed: flushedCount,
        failed: failedCount,
        busyCount: busyCount,
        pendingCount: saveRes.pendingCount
      };
    }).then(function (result) {
      isFlushingOutbox = false;
      if (result.serverBusy && result.pendingCount > 0 && opts.autoRetryOnBusy !== false && busyAutoRetryRounds < MAX_BUSY_AUTO_RETRIES) {
        busyAutoRetryRounds += 1;
        var sched = scheduleOutboxFlush(senderFn, {
          minJitterMs: jitterMin,
          maxJitterMs: jitterMax,
          delayFn: customDelayFn,
          autoRetryOnBusy: true,
          onFlushDone: opts.onFlushDone
        });
        result.retryScheduled = sched.scheduled;
        result.retryDelayMs = sched.delayMs;
      }
      return result;
    }, function (err) {
      isFlushingOutbox = false;
      throw err;
    });
  }

  function isOutboxBusy() {
    return isFlushingOutbox;
  }

  // ---------- 8. 穩定作答編碼（以原始選項內容儲存，防洗牌錯位） ----------

  function encodeOptionToken(optionText, origKey) {
    var clean = trimText(optionText);
    if (clean !== '') return clean;
    return ORIG_KEY_PREFIX + String(origKey || '').trim().toUpperCase();
  }

  function getOptionTokenForKey(q, displayedKey) {
    if (!q || typeof q !== 'object') return '';
    var k = String(displayedKey || '').trim().toUpperCase();
    var optText = (q.options && q.options[k] != null) ? q.options[k] : '';
    var origKey = (q.optionMeta && q.optionMeta[k] && q.optionMeta[k].origKey) ? q.optionMeta[k].origKey : k;
    return encodeOptionToken(optText, origKey);
  }

  function resolveStoredTokensToKeys(q, storedVal) {
    if (!q || typeof q !== 'object' || !storedVal) return [];
    var tokens = Array.isArray(storedVal) ? storedVal : [storedVal];
    var keys = ['A', 'B', 'C', 'D'];
    var matched = [];
    for (var i = 0; i < tokens.length; i++) {
      var tok = trimText(tokens[i]);
      if (!tok) continue;
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        var candTok = getOptionTokenForKey(q, k);
        var origKey = (q.optionMeta && q.optionMeta[k] && q.optionMeta[k].origKey) ? q.optionMeta[k].origKey : k;
        var matchedByText = (candTok === tok);
        var matchedByOrigKey = (tok === ORIG_KEY_PREFIX + origKey);
        if ((matchedByText || matchedByOrigKey) && matched.indexOf(k) < 0) {
          matched.push(k);
          break;
        }
      }
    }
    return matched.sort();
  }

  return {
    OUTBOX_KEY: OUTBOX_KEY,
    MAX_OUTBOX_ITEMS: MAX_OUTBOX_ITEMS,
    DEFAULT_GET_TIMEOUT_MS: DEFAULT_GET_TIMEOUT_MS,
    DEFAULT_POST_TIMEOUT_MS: DEFAULT_POST_TIMEOUT_MS,
    DEFAULT_JITTER_MIN_MS: DEFAULT_JITTER_MIN_MS,
    DEFAULT_JITTER_MAX_MS: DEFAULT_JITTER_MAX_MS,
    GAS_EXEC_URL_RE: GAS_EXEC_URL_RE,
    stripControlChars: stripControlChars,
    trimText: trimText,
    escapeHtmlSafe: escapeHtmlSafe,
    escapeJsArg: escapeJsArg,
    safeSlice: safeSlice,
    normalizeQuestionId: normalizeQuestionId,
    hasFormulaPrefix: hasFormulaPrefix,
    escapeFormulaText: escapeFormulaText,
    toFiniteNumber: toFiniteNumber,
    clampNumber: clampNumber,
    safePct: safePct,
    appendQueryParams: appendQueryParams,
    validateGasExecUrl: validateGasExecUrl,
    logSyncEvent: logSyncEvent,
    getDiagLogs: getDiagLogs,
    clearDiagLogs: clearDiagLogs,
    ResilientStorage: ResilientStorage,
    isQuotaError: isQuotaError,
    isBusySignal: isBusySignal,
    computeRetryJitterMs: computeRetryJitterMs,
    generateSubmissionId: generateSubmissionId,
    fetchJsonWithTimeout: fetchJsonWithTimeout,
    runGasScriptWithTimeout: runGasScriptWithTimeout,
    loadOutbox: loadOutbox,
    enqueueOutbox: enqueueOutbox,
    flushOutbox: flushOutbox,
    scheduleOutboxFlush: scheduleOutboxFlush,
    cancelScheduledOutboxFlush: cancelScheduledOutboxFlush,
    isOutboxBusy: isOutboxBusy,
    sanitizeExamPayload: sanitizeExamPayload,
    encodeOptionToken: encodeOptionToken,
    getOptionTokenForKey: getOptionTokenForKey,
    resolveStoredTokensToKeys: resolveStoredTokensToKeys
  };
});
