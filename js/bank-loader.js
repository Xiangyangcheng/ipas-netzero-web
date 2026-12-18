/* ============================================================================
 * bank-loader.js
 * ipas-netzero-web 大型題庫按需分片載入器 + LRU 記憶體快取（上限 = 2 個單元）
 * - 使用動態 <script> 載入 data/m01.js ~ data/m12.js（支援 GitHub Pages 與 file:// 離線沙盒）
 * - 單例 Promise 去重：連點同一單元只發一次分片載入
 * - LRU 記憶體上限 = 2：載入第 3 個單元時自動釋放最久未使用單元陣列，避免 4GB RAM 裝置 OOM
 * - 失敗優雅降級回既有離線題庫，不白屏、不拋未捕獲例外
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.IpasBankLoader = factory(root);
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function (rootObj) {
  'use strict';

  var ALL_MODULE_IDS = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12'];
  var MAX_LRU_MODULES = 2;
  var DEFAULT_SHARD_TIMEOUT_MS = 8000;

  var cacheMap = Object.create(null);     // { M01: [questions...] }
  var lruOrder = [];                      // oldest -> newest, length <= MAX_LRU_MODULES
  var inFlightPromises = Object.create(null); // { M01: Promise }
  var pendingResolvers = Object.create(null); // { M01: fn(questions, version) }
  var fallbackProvider = null;
  var evictListener = null;
  var customScriptLoader = null;
  var stats = {
    loads: 0,
    cacheHits: 0,
    dedupHits: 0,
    evictions: 0,
    fallbackLoads: 0
  };

  function normalizeModuleId(modId) {
    var s = String(modId || '').trim().toUpperCase();
    return /^M(0[1-9]|1[0-2])$/.test(s) ? s : '';
  }

  function getManifest() {
    var m = rootObj && rootObj.IPAS_MANIFEST;
    if (m && typeof m === 'object' && m.modules && typeof m.modules === 'object') {
      return m;
    }
    return {
      bankVersion: 'offline-fallback',
      updatedAt: '',
      totalQuestions: 0,
      modules: {}
    };
  }

  function getBankVersion() {
    var m = getManifest();
    return String(m.bankVersion || 'offline-fallback');
  }

  function getModuleMeta(modId) {
    var id = normalizeModuleId(modId);
    if (!id) return null;
    var m = getManifest();
    var meta = m.modules && m.modules[id];
    if (meta && typeof meta === 'object') return meta;
    return {
      id: id,
      file: 'data/' + id.toLowerCase() + '.js',
      count: 0,
      byType: { single: 0, multi: 0 },
      byDifficulty: { easy: 0, medium: 0, hard: 0 }
    };
  }

  function getByModuleCounts() {
    var m = getManifest();
    var out = {};
    for (var i = 0; i < ALL_MODULE_IDS.length; i++) {
      var id = ALL_MODULE_IDS[i];
      var meta = m.modules && m.modules[id];
      out[id] = (meta && typeof meta.count === 'number' && isFinite(meta.count)) ? meta.count : 0;
    }
    return out;
  }

  function getTotalQuestionCount() {
    var m = getManifest();
    if (typeof m.totalQuestions === 'number' && isFinite(m.totalQuestions) && m.totalQuestions > 0) {
      return m.totalQuestions;
    }
    var counts = getByModuleCounts();
    var sum = 0;
    for (var i = 0; i < ALL_MODULE_IDS.length; i++) {
      sum += counts[ALL_MODULE_IDS[i]] || 0;
    }
    return sum;
  }

  function touchLru(modId) {
    var idx = lruOrder.indexOf(modId);
    if (idx >= 0) {
      lruOrder.splice(idx, 1);
    }
    lruOrder.push(modId);
  }

  function putInLru(modId, questions) {
    var evictedIds = [];
    var isNew = !Object.prototype.hasOwnProperty.call(cacheMap, modId);
    cacheMap[modId] = Array.isArray(questions) ? questions : [];
    touchLru(modId);
    if (isNew) {
      while (lruOrder.length > MAX_LRU_MODULES) {
        var oldest = lruOrder.shift();
        if (oldest && oldest !== modId) {
          delete cacheMap[oldest];
          stats.evictions += 1;
          evictedIds.push(oldest);
          if (typeof evictListener === 'function') {
            try { evictListener(oldest); } catch (e) {}
          }
        }
      }
    }
    return evictedIds;
  }

  function getCachedModule(modId) {
    var id = normalizeModuleId(modId);
    if (!id || !Object.prototype.hasOwnProperty.call(cacheMap, id)) return null;
    touchLru(id);
    return cacheMap[id];
  }

  function getCachedModuleIds() {
    return lruOrder.slice();
  }

  function clearCache() {
    var existing = lruOrder.slice();
    cacheMap = Object.create(null);
    lruOrder = [];
    for (var i = 0; i < existing.length; i++) {
      if (typeof evictListener === 'function') {
        try { evictListener(existing[i]); } catch (e) {}
      }
    }
  }

  // 供 data/m01.js ~ data/m12.js 動態 <script> 呼叫的分片註冊回呼
  function registerShard(modId, questions, bankVersion) {
    var id = normalizeModuleId(modId);
    if (!id) return;
    var list = Array.isArray(questions) ? questions : [];
    if (typeof pendingResolvers[id] === 'function') {
      var resolveFn = pendingResolvers[id];
      delete pendingResolvers[id];
      resolveFn(list, bankVersion);
    } else {
      putInLru(id, list);
    }
  }

  if (rootObj) {
    rootObj.__IPAS_REGISTER_SHARD__ = registerShard;
  }

  function buildShardSrc(filePath) {
    var cleanPath = String(filePath || '').trim();
    if (!cleanPath) return '';
    var ver = getBankVersion();
    var sep = cleanPath.indexOf('?') === -1 ? '?' : '&';
    return './' + cleanPath.replace(/^\.\//, '') + sep + 'v=' + encodeURIComponent(ver);
  }

  function loadShardViaScript(modId, filePath, timeoutMs) {
    var ms = Math.max(1000, Math.floor(Number(timeoutMs) || DEFAULT_SHARD_TIMEOUT_MS));
    if (typeof customScriptLoader === 'function') {
      return Promise.resolve().then(function () {
        return customScriptLoader(modId, filePath);
      });
    }
    if (typeof document === 'undefined' || !document.head) {
      return Promise.reject(new Error('DOM_UNAVAILABLE'));
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      var scriptEl = document.createElement('script');
      var timerId = null;

      function cleanup() {
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        delete pendingResolvers[modId];
        scriptEl.onload = null;
        scriptEl.onerror = null;
        if (scriptEl.parentNode) {
          try { scriptEl.parentNode.removeChild(scriptEl); } catch (e) {}
        }
      }

      function doneOk(questions) {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(Array.isArray(questions) ? questions : []);
      }

      function doneErr(err) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err instanceof Error ? err : new Error(String(err || 'SHARD_LOAD_ERROR')));
      }

      pendingResolvers[modId] = function (questions) {
        doneOk(questions);
      };

      timerId = setTimeout(function () {
        doneErr(new Error('SHARD_TIMEOUT_' + modId));
      }, ms);

      scriptEl.async = true;
      scriptEl.src = buildShardSrc(filePath);
      scriptEl.onload = function () {
        // 若腳本執行完畢卻未呼叫 __IPAS_REGISTER_SHARD__，視為空或未建置分片
        if (!settled) {
          doneErr(new Error('SHARD_NO_REGISTER_' + modId));
        }
      };
      scriptEl.onerror = function () {
        doneErr(new Error('SHARD_SCRIPT_ERROR_' + modId));
      };
      document.head.appendChild(scriptEl);
    });
  }

  function resolveFallbackQuestions(modId) {
    if (typeof fallbackProvider !== 'function') return [];
    try {
      var list = fallbackProvider(modId);
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function loadModule(modId, options) {
    var id = normalizeModuleId(modId);
    var opts = (options && typeof options === 'object') ? options : {};
    if (!id) {
      return Promise.resolve({
        ok: false,
        moduleId: '',
        questions: [],
        fromCache: false,
        fromFallback: true,
        evictedIds: [],
        warning: '無效的單元代碼'
      });
    }

    // 1. LRU 快取命中：直接回傳並更新 MRU 順序
    if (!opts.forceReload && Object.prototype.hasOwnProperty.call(cacheMap, id)) {
      touchLru(id);
      stats.cacheHits += 1;
      return Promise.resolve({
        ok: true,
        moduleId: id,
        questions: cacheMap[id],
        fromCache: true,
        fromFallback: false,
        evictedIds: [],
        warning: ''
      });
    }

    // 2. 單例 Promise 去重：同單元正在載入時共用同一 Promise
    if (inFlightPromises[id]) {
      stats.dedupHits += 1;
      return inFlightPromises[id];
    }

    var meta = getModuleMeta(id);
    var filePath = (meta && meta.file) ? meta.file : ('data/' + id.toLowerCase() + '.js');
    stats.loads += 1;

    var p = loadShardViaScript(id, filePath, opts.timeoutMs)
      .then(function (questions) {
        if (!Array.isArray(questions) || questions.length === 0) {
          throw new Error('SHARD_EMPTY_' + id);
        }
        var evictedIds = putInLru(id, questions);
        return {
          ok: true,
          moduleId: id,
          questions: cacheMap[id],
          fromCache: false,
          fromFallback: false,
          evictedIds: evictedIds,
          warning: ''
        };
      })
      .catch(function (err) {
        // 優雅降級回既有離線題庫，不拋錯、不白屏（僅在有備援題目時寫入 LRU，避免快取空陣列）
        var fbList = resolveFallbackQuestions(id);
        stats.fallbackLoads += 1;
        var evictedIds = fbList.length > 0 ? putInLru(id, fbList) : [];
        return {
          ok: fbList.length > 0,
          moduleId: id,
          questions: fbList.length > 0 ? cacheMap[id] : [],
          fromCache: false,
          fromFallback: true,
          evictedIds: evictedIds,
          warning: '分片 ' + id + ' 載入失敗（' + (err && err.message ? err.message : '未知錯誤') + '），已自動降級為內建離線題庫'
        };
      })
      .then(function (result) {
        delete inFlightPromises[id];
        return result;
      }, function (err) {
        delete inFlightPromises[id];
        throw err;
      });

    inFlightPromises[id] = p;
    return p;
  }

  function setFallbackProvider(fn) {
    fallbackProvider = typeof fn === 'function' ? fn : null;
  }

  function setEvictListener(fn) {
    evictListener = typeof fn === 'function' ? fn : null;
  }

  function setScriptLoader(fn) {
    customScriptLoader = typeof fn === 'function' ? fn : null;
  }

  function setMaxCacheModules(n) {
    var num = Math.max(1, Math.min(12, Math.floor(Number(n) || 2)));
    MAX_LRU_MODULES = num;
    while (lruOrder.length > MAX_LRU_MODULES) {
      var oldest = lruOrder.shift();
      if (oldest) {
        delete cacheMap[oldest];
        stats.evictions += 1;
        if (typeof evictListener === 'function') {
          try { evictListener(oldest); } catch (e) {}
        }
      }
    }
  }

  function getStats() {
    return {
      maxModules: MAX_LRU_MODULES,
      cachedIds: lruOrder.slice(),
      cacheSize: lruOrder.length,
      loads: stats.loads,
      cacheHits: stats.cacheHits,
      dedupHits: stats.dedupHits,
      evictions: stats.evictions,
      fallbackLoads: stats.fallbackLoads
    };
  }

  return {
    ALL_MODULE_IDS: ALL_MODULE_IDS,
    MAX_LRU_MODULES: MAX_LRU_MODULES,
    DEFAULT_SHARD_TIMEOUT_MS: DEFAULT_SHARD_TIMEOUT_MS,
    normalizeModuleId: normalizeModuleId,
    getManifest: getManifest,
    getBankVersion: getBankVersion,
    getModuleMeta: getModuleMeta,
    getByModuleCounts: getByModuleCounts,
    getTotalQuestionCount: getTotalQuestionCount,
    loadModule: loadModule,
    getCachedModule: getCachedModule,
    getCachedModuleIds: getCachedModuleIds,
    clearCache: clearCache,
    registerShard: registerShard,
    setFallbackProvider: setFallbackProvider,
    setEvictListener: setEvictListener,
    setScriptLoader: setScriptLoader,
    setMaxCacheModules: setMaxCacheModules,
    getStats: getStats
  };
});
