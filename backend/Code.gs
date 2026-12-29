/**
 * 淨零碳規劃管理進階培訓互動學習網 - GAS 後端橋接程式 v6（階段 B：多人併發防護、分單元快取與逾時優化）
 * 綁定試算表：綠色行動試題庫 (1EUeiiccXBjxQnsG4Qo4h2cD7o0sNqJHVbh_bVFL6ISc)
 *
 * 核心防護：
 * 1. CacheService 6 小時（21,600 秒）分層快取（manifest + M01–M12 分單元，自動偵測 UTF-8 100 KB 上限切段 _p1/_p2 或降級讀表）
 * 2. action=manifest / action=questions(module, version, limit<=100, offset) / action=clearBankCache
 * 3. 100% 批次 getValues() / setValues()，禁止迴圈逐格讀寫
 * 4. LockService.getScriptLock().tryLock(10000) 搶鎖失敗回傳 { ok:false, busy:true } 觸發前端 ipas_outbox_v1 抖動重試
 * 5. submissionId 寫入前冪等去重 + 公式注入消毒 + 零同步寄信（停用 MailApp）
 */
const DEFAULT_SPREADSHEET_ID = '1EUeiiccXBjxQnsG4Qo4h2cD7o0sNqJHVbh_bVFL6ISc';
const HISTORY_SHEET_NAME = '歷次成績與錯題紀錄';
const HISTORY_HEADERS = [
  '紀錄時間', '日期', '考試系統', '來源', 'submissionId',
  '作答題數', '答對題數', '分數', '結果判定', '備註', '弱點單元', '錯題題號'
];

const MODULE_IDS = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12'];
const CACHE_TTL_SEC = 21600;             // 6 小時
const CACHE_CHUNK_MAX_BYTES = 90000;     // 安全低於 GAS CacheService 100 KB (102,400 bytes) 上限
const MAX_CACHE_CHUNKS = 12;             // 單單元最多切 12 段（~1.08 MB），超過則降級讀表不拋例外
const DEFAULT_PAGE_LIMIT = 100;          // 未帶 module 強制分頁上限
const MAX_PAGE_LIMIT = 100;
const LOCK_WAIT_MS = 10000;
const MAX_IDEMPOTENCY_SCAN_ROWS = 5000;
const BANK_VERSION_PROP_KEY = 'IPAS_BANK_VERSION';
const BANK_UPDATED_PROP_KEY = 'IPAS_BANK_UPDATED_AT';

const ERROR_CELL_RE = /#(NUM|REF|VALUE|NAME|N\/A|ERROR|DIV\/0)!/i;
const FORMULA_PREFIX_RE = /^[\u0000-\u0020]*[=+\-@\uFF1D\uFF0B\uFF0D\t\r]/;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

const MODULE_RULES = [
  { id: 'M03', words: ['IPMVP', '選項 A', '選項 B', '選項 C', '選項 D', 'Option A', 'Option B', 'Option C', 'Option D', '量測與驗證', 'M&V', 'ESCO', '回收期', 'NPV', '淨現值', 'IRR', '內部報酬率', '校正模擬', '隔離法', '交互影響', '靜態因子', '非常規調整', '不確定度'] },
  { id: 'M12', words: ['CBAM', '碳邊境', '供應鏈', '供應商', '議合', '豁免門檻', '50 公噸', '預設值'] },
  { id: 'M11', words: ['範疇三', 'Scope 3', '類別 3', '類別 4', '類別 5', '類別 6', '上下游', '支出法', '平均數據法', '供應商特定', '14067', '產品碳足跡', '碳足跡', '生命週期', 'LCA', '搖籃'] },
  { id: 'M10', words: ['碳交易', '碳交所', 'TCX', '總量管制', 'ETS', '碳稅', '內部碳定價', '影子碳價', '內部碳費', 'Shadow'] },
  { id: 'M09', words: ['自願減量', '碳抵換', '抵換', '碳權', '額外性', '外加性', '14068', '碳中和', 'PAS 2060', '碳移除', 'DAC', '自然碳匯', '碳匯', '藍碳', 'VCS', '黃金標準'] },
  { id: 'M08', words: ['SBTi', '科學基礎', '1.5°C', 'TCFD', '實體風險', '轉型風險', 'TNFD', 'LEAP', '自然相關', '生物多樣性', 'GRI', 'SASB'] },
  { id: 'M07', words: ['氣候變遷因應法', '碳費', '自主減量計畫', '優惠費率', '高碳洩漏', '環境部', '金管會', '反漂綠', 'IFRS S1', 'IFRS S2', '起徵', '2030', '2035', '2050'] },
  { id: 'M06', words: ['T-REC', '再生能源憑證', '綠電憑證', 'CPPA', '購電合約', '轉供', '直供', '電證合一', '電證分離', 'RE100', '市場基礎法', '位置基礎法', '雙重報導', '綠電採購', '範疇二'] },
  { id: 'M05', words: ['太陽光電', '太陽能', '離岸風電', '風電', '風力', '小水力', '生質能', '容量因數', 'Capacity Factor', '裝置容量', '再生能源類型'] },
  { id: 'M04', words: ['50001', '50006', '50015', 'EnPI', 'EnB', '能源基線', '能源績效指標', 'SEU', '顯著能源', '綠氫', '氫能', '儲能', 'CCUS', '碳捕集', '地熱', '深度節能'] },
  { id: 'M02', words: ['冰水主機', 'COP', 'EER', '冷凍噸', '冷卻水塔', '逼近溫度', '空壓機', '鍋爐', '燃燒效率', '親和定律', '泵浦', '水泵', '風機', '變頻', '照明', 'LED', '公用設施', '馬達', '餘熱'] },
  { id: 'M01', words: ['排放熱區', '熱區', '減碳目標', '減量目標', '基準年', '重算', '營運控制權', '股權比例', '組織邊界', '14064-1', '能源盤查', '碳盤查', 'GWP', '排放係數'] }
];

// ==================== 基礎防呆與消毒工具 ====================

function getSpreadsheetId_() {
  try {
    var propId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (propId && String(propId).trim()) return String(propId).trim();
  } catch (e) {}
  return DEFAULT_SPREADSHEET_ID;
}

function trim_(val) {
  if (val == null) return '';
  return String(val).replace(/\r\n?/g, '\n').replace(CONTROL_CHARS_RE, '').trim();
}

function sanitizeFormulaCell_(val, maxLen) {
  var s = trim_(val);
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  if (!s) return '';
  if (s.charAt(0) === "'") return s;
  if (FORMULA_PREFIX_RE.test(s)) return "'" + s;
  return s;
}

function toFiniteInt_(val, fallback, minVal, maxVal) {
  if (val === '' || val === null || val === undefined || typeof val === 'boolean') {
    val = fallback;
  }
  var n = Number(val);
  if (!isFinite(n)) n = fallback;
  n = Math.floor(n);
  if (typeof minVal === 'number' && n < minVal) n = minVal;
  if (typeof maxVal === 'number' && n > maxVal) n = maxVal;
  return n;
}

function normalizeModuleId_(raw) {
  var s = trim_(raw).toUpperCase();
  return /^M(0[1-9]|1[0-2])$/.test(s) ? s : '';
}

function normalizeDifficulty_(raw) {
  var s = trim_(raw).toLowerCase();
  if (!s) return 'medium';
  if (/易|簡|初|easy|basic|^1$/.test(s)) return 'easy';
  if (/難|進|高|hard|adv|^3$/.test(s)) return 'hard';
  return 'medium';
}

function classifyModule_(question, unit, law, explanation) {
  var haystack = [question, unit, law, explanation].join(' ');
  var explicit = haystack.match(/MODULE\s*(0[1-9]|1[0-2])/i) || haystack.match(/\bM(0[1-9]|1[0-2])\b/i);
  if (explicit) return 'M' + explicit[1];

  var bestId = '';
  var bestScore = 0;
  for (var i = 0; i < MODULE_RULES.length; i++) {
    var rule = MODULE_RULES[i];
    var score = 0;
    for (var j = 0; j < rule.words.length; j++) {
      if (haystack.indexOf(rule.words[j]) >= 0) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = rule.id;
    }
  }
  if (bestId) return bestId;
  return (unit && unit.indexOf('考科一') >= 0) ? 'M01' : 'M07';
}

// ==================== 版本管理與 100 KB 切段 CacheService ====================

function getBankVersion_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var ver = props.getProperty(BANK_VERSION_PROP_KEY);
    if (ver && String(ver).trim()) return String(ver).trim();
    props.setProperty(BANK_VERSION_PROP_KEY, 'v1');
    return 'v1';
  } catch (e) {
    return 'v1';
  }
}

function bumpBankVersion_(customVersion) {
  var prev = getBankVersion_();
  var next = trim_(customVersion);
  if (!next) {
    var m = prev.match(/^v(\d+)$/i);
    next = m ? ('v' + (Number(m[1]) + 1)) : ('v' + Date.now().toString(36));
  }
  var nowIso = new Date().toISOString();
  try {
    var props = PropertiesService.getScriptProperties();
    props.setProperties({
      IPAS_BANK_VERSION: next,
      IPAS_BANK_UPDATED_AT: nowIso
    });
  } catch (e) {}
  return { previousVersion: prev, bankVersion: next, updatedAt: nowIso };
}

function utf8ByteLength_(str) {
  var s = String(str || '');
  try {
    return Utilities.newBlob(s).getBytes().length;
  } catch (e) {
    return s.length * 3;
  }
}

function splitUtf8Chunks_(str, maxBytes) {
  var chunks = [];
  var s = String(str || '');
  var start = 0;
  var limit = Math.max(4096, maxBytes || CACHE_CHUNK_MAX_BYTES);
  while (start < s.length) {
    // 預估最大字元步長（最壞 3 bytes/char），再向後擴展逼近 limit
    var estEnd = Math.min(s.length, start + Math.floor(limit / 3));
    if (estEnd <= start) estEnd = Math.min(s.length, start + 1);
    while (estEnd < s.length) {
      var probe = Math.min(s.length, estEnd + 2000);
      // 避免切斷 UTF-16 surrogate pair
      if (probe < s.length) {
        var code = s.charCodeAt(probe - 1);
        if (code >= 0xD800 && code <= 0xDBFF) probe -= 1;
      }
      if (utf8ByteLength_(s.slice(start, probe)) <= limit) {
        estEnd = probe;
      } else {
        break;
      }
    }
    while (estEnd > start + 1 && utf8ByteLength_(s.slice(start, estEnd)) > limit) {
      estEnd -= Math.max(1, Math.floor((estEnd - start) / 4));
    }
    if (estEnd < s.length) {
      var tailCode = s.charCodeAt(estEnd - 1);
      if (tailCode >= 0xD800 && tailCode <= 0xDBFF && estEnd > start + 1) {
        estEnd -= 1;
      }
    }
    chunks.push(s.slice(start, estEnd));
    start = estEnd;
    if (chunks.length > MAX_CACHE_CHUNKS) {
      return null; // 超過安全段數上限，改走降級讀表
    }
  }
  return chunks;
}

function cacheKeyManifest_(ver) {
  return 'ipas_' + ver + '_manifest';
}

function cacheKeyModule_(ver, modId) {
  return 'ipas_' + ver + '_mod_' + modId;
}

function putChunkedCache_(baseKey, dataObj, ttlSec) {
  var ttl = ttlSec || CACHE_TTL_SEC;
  try {
    var cache = CacheService.getScriptCache();
    var jsonStr = JSON.stringify(dataObj);
    var byteLen = utf8ByteLength_(jsonStr);
    if (byteLen <= CACHE_CHUNK_MAX_BYTES) {
      cache.put(baseKey, jsonStr, ttl);
      return { ok: true, chunked: false, parts: 1, bytes: byteLen };
    }
    var chunks = splitUtf8Chunks_(jsonStr, CACHE_CHUNK_MAX_BYTES);
    if (!chunks || chunks.length === 0) {
      return { ok: false, degraded: true, bytes: byteLen };
    }
    var batch = {};
    batch[baseKey] = JSON.stringify({ __chunked: true, parts: chunks.length, bytes: byteLen });
    for (var i = 0; i < chunks.length; i++) {
      batch[baseKey + '_p' + (i + 1)] = chunks[i];
    }
    cache.putAll(batch, ttl);
    return { ok: true, chunked: true, parts: chunks.length, bytes: byteLen };
  } catch (e) {
    // 快取空間或單鍵超限時靜默降級，絕不拋例外中斷 API
    return { ok: false, degraded: true, error: e.message };
  }
}

function getChunkedCache_(baseKey) {
  try {
    var cache = CacheService.getScriptCache();
    var raw = cache.get(baseKey);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.__chunked !== true) return parsed;

    var parts = toFiniteInt_(parsed.parts, 0, 1, MAX_CACHE_CHUNKS);
    var partKeys = [];
    for (var i = 1; i <= parts; i++) {
      partKeys.push(baseKey + '_p' + i);
    }
    var fetched = cache.getAll(partKeys);
    var joined = [];
    for (var j = 0; j < partKeys.length; j++) {
      var piece = fetched[partKeys[j]];
      if (typeof piece !== 'string') return null; // 任一段遺失即視為未命中並重建
      joined.push(piece);
    }
    return JSON.parse(joined.join(''));
  } catch (e) {
    return null;
  }
}

function clearBankCacheInternal_(customVersion) {
  var prevVer = getBankVersion_();
  var keys = [cacheKeyManifest_(prevVer)];
  for (var i = 0; i < MODULE_IDS.length; i++) {
    var base = cacheKeyModule_(prevVer, MODULE_IDS[i]);
    keys.push(base);
    for (var p = 1; p <= MAX_CACHE_CHUNKS; p++) {
      keys.push(base + '_p' + p);
    }
  }
  try {
    CacheService.getScriptCache().removeAll(keys);
  } catch (e) {}
  var bumped = bumpBankVersion_(customVersion);
  return {
    ok: true,
    clearedKeys: keys.length,
    previousVersion: bumped.previousVersion,
    bankVersion: bumped.bankVersion,
    version: bumped.bankVersion,
    updatedAt: bumped.updatedAt
  };
}

// 供 GAS 編輯器手動執行之快速清快取函式
function clearBankCache() {
  return clearBankCacheInternal_('');
}

// ==================== 批次讀表與分單元快取建置 ====================

function parseAnswerList_(rawInput) {
  if (rawInput === null || rawInput === undefined) return [];
  var halfWidthUpper = String(rawInput)
    .replace(/[\uFF01-\uFF5E]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    })
    .replace(/\u3000/g, ' ')
    .trim()
    .toUpperCase();
  if (!halfWidthUpper) return [];
  var segments = halfWidthUpper.split(/[^A-D]+/).filter(function (x) { return x; });
  var seen = {};
  var result = [];
  for (var i = 0; i < segments.length; i++) {
    var seg = segments[i];
    for (var j = 0; j < seg.length; j++) {
      var letter = seg.charAt(j);
      if ((letter === 'A' || letter === 'B' || letter === 'C' || letter === 'D') && !seen[letter]) {
        seen[letter] = true;
        result.push(letter);
      }
    }
  }
  return result.sort();
}

function readSheetQuestions_(ss, sheetName, defaultTrack) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var colCount = Math.min(Math.max(sheet.getLastColumn(), 13), 18);
  // 單次批次讀取，嚴禁迴圈逐格呼叫 getValue()
  var rows = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
  var seenIds = {};
  var out = [];

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var id = trim_(r[0]);
    var qText = trim_(r[3]);
    var optA = trim_(r[4]);
    var optB = trim_(r[5]);
    var optC = trim_(r[6]);
    var optD = trim_(r[7]);
    var ansRaw = trim_(r[8]);
    var expText = trim_(r[9]);
    var lawText = trim_(r[11]);
    var col13 = trim_(r[12]);
    var col15 = colCount >= 15 ? trim_(r[14]) : '';

    if (!id || !qText || !optA || !optB || !optC || !optD || !ansRaw) continue;
    if (/^(停用|作廢|無效|刪除)$/.test(col13) || /^(停用|作廢|無效|刪除)$/.test(col15)) continue;
    if (ERROR_CELL_RE.test([id, qText, optA, optB, optC, optD, expText, lawText].join(' '))) continue;
    if (seenIds[id]) continue;
    seenIds[id] = true;

    var unitStr = trim_(r[1]) || defaultTrack;
    var diff = normalizeDifficulty_(r[2]);
    var modId = classifyModule_(qText, unitStr, lawText, expText);
    var answers = parseAnswerList_(ansRaw);
    if (answers.length === 0) continue;

    var isMulti = answers.length > 1 || /複選|multi/i.test(col13) || qText.indexOf('複選') >= 0;
    out.push({
      id: id,
      track: defaultTrack,
      moduleId: modId,
      difficulty: diff,
      subject: unitStr.indexOf('考科一') >= 0 ? '考科一' : '考科二',
      unit: unitStr,
      questionType: isMulti ? 'multi' : 'single',
      question: qText,
      options: { A: optA, B: optB, C: optC, D: optD },
      answer: answers.join(','),
      answers: answers,
      explanation: expText
    });
  }
  return out;
}

function rebuildAndCacheBank_(ver) {
  var ss = SpreadsheetApp.openById(getSpreadsheetId_());
  var ipas = readSheetQuestions_(ss, 'IPAS中級', 'IPAS中級');
  var ipmvp = readSheetQuestions_(ss, 'IPMVP', 'IPMVP');
  var all = ipas.concat(ipmvp);

  var byModule = {};
  var byModuleCounts = {};
  var modulesMeta = {};
  var i;
  for (i = 0; i < MODULE_IDS.length; i++) {
    var key = MODULE_IDS[i];
    byModule[key] = [];
    byModuleCounts[key] = 0;
    modulesMeta[key] = {
      id: key,
      count: 0,
      byType: { single: 0, multi: 0 },
      byDifficulty: { easy: 0, medium: 0, hard: 0 }
    };
  }

  for (i = 0; i < all.length; i++) {
    var q = all[i];
    var mId = normalizeModuleId_(q.moduleId) || 'M01';
    byModule[mId].push(q);
    byModuleCounts[mId] += 1;
    modulesMeta[mId].count += 1;
    if (q.questionType === 'multi') modulesMeta[mId].byType.multi += 1;
    else modulesMeta[mId].byType.single += 1;
    if (q.difficulty === 'easy') modulesMeta[mId].byDifficulty.easy += 1;
    else if (q.difficulty === 'hard') modulesMeta[mId].byDifficulty.hard += 1;
    else modulesMeta[mId].byDifficulty.medium += 1;
  }

  var updatedAt = new Date().toISOString();
  try {
    var savedTs = PropertiesService.getScriptProperties().getProperty(BANK_UPDATED_PROP_KEY);
    if (savedTs) updatedAt = savedTs;
  } catch (e) {}

  var manifest = {
    bankVersion: ver,
    version: ver,
    updatedAt: updatedAt,
    totalQuestions: all.length,
    counts: { ipas: ipas.length, ipmvp: ipmvp.length, total: all.length },
    byModuleCounts: byModuleCounts,
    modules: modulesMeta
  };

  // 寫入 6 小時分層快取（manifest + 12 單元自動切段快取）
  putChunkedCache_(cacheKeyManifest_(ver), manifest, CACHE_TTL_SEC);
  for (i = 0; i < MODULE_IDS.length; i++) {
    var mid = MODULE_IDS[i];
    putChunkedCache_(cacheKeyModule_(ver, mid), byModule[mid], CACHE_TTL_SEC);
  }

  return {
    manifest: manifest,
    byModule: byModule,
    all: all,
    ipas: ipas,
    ipmvp: ipmvp
  };
}

function getManifestCached_() {
  var ver = getBankVersion_();
  var cached = getChunkedCache_(cacheKeyManifest_(ver));
  if (cached && cached.modules) {
    return { manifest: cached, fromCache: true };
  }
  var built = rebuildAndCacheBank_(ver);
  return { manifest: built.manifest, fromCache: false };
}

function getModuleQuestionsCached_(modId, ver) {
  var version = ver || getBankVersion_();
  var cached = getChunkedCache_(cacheKeyModule_(version, modId));
  if (Array.isArray(cached)) {
    return { questions: cached, fromCache: true };
  }
  var built = rebuildAndCacheBank_(version);
  return { questions: built.byModule[modId] || [], fromCache: false };
}

function getAllQuestionsFromCacheOrSheet_(ver) {
  var version = ver || getBankVersion_();
  var manifestHit = getChunkedCache_(cacheKeyManifest_(version));
  if (manifestHit && manifestHit.modules) {
    var combined = [];
    var allHit = true;
    for (var i = 0; i < MODULE_IDS.length; i++) {
      var list = getChunkedCache_(cacheKeyModule_(version, MODULE_IDS[i]));
      if (!Array.isArray(list)) {
        allHit = false;
        break;
      }
      combined = combined.concat(list);
    }
    if (allHit) {
      return { manifest: manifestHit, all: combined, fromCache: true };
    }
  }
  var built = rebuildAndCacheBank_(version);
  return { manifest: built.manifest, all: built.all, fromCache: false };
}

function filterByTrack_(list, track) {
  var trk = trim_(track || 'all').toLowerCase();
  if (trk === 'ipas') {
    return list.filter(function (q) { return q.track !== 'IPMVP'; });
  }
  if (trk === 'ipmvp') {
    return list.filter(function (q) { return q.track === 'IPMVP'; });
  }
  return list;
}

// ==================== 查詢端點實作 ====================

function handleQuestionsQuery_(params) {
  var p = params || {};
  var ver = getBankVersion_();
  var reqVer = trim_(p.version);
  if (reqVer && reqVer === ver) {
    return {
      ok: true,
      notModified: true,
      version: ver,
      bankVersion: ver
    };
  }

  var modId = normalizeModuleId_(p.module);
  var track = trim_(p.track || 'all').toLowerCase();

  if (modId) {
    var modRes = getModuleQuestionsCached_(modId, ver);
    var filtered = filterByTrack_(modRes.questions, track);
    var offsetMod = toFiniteInt_(p.offset, 0, 0, Math.max(0, filtered.length));
    var limitMod = p.limit != null && trim_(p.limit) !== ''
      ? toFiniteInt_(p.limit, 200, 1, 500)
      : filtered.length;
    var sliceMod = filtered.slice(offsetMod, offsetMod + limitMod);
    var nextMod = offsetMod + sliceMod.length;
    return {
      ok: true,
      version: ver,
      bankVersion: ver,
      moduleId: modId,
      totalInModule: filtered.length,
      count: sliceMod.length,
      offset: offsetMod,
      limit: limitMod,
      hasMore: nextMod < filtered.length,
      nextOffset: nextMod < filtered.length ? nextMod : null,
      fromCache: modRes.fromCache,
      questions: sliceMod
    };
  }

  // 未帶 module：強制套用分頁上限 (limit <= 100, offset >= 0) 防止大封包逾時與前端 OOM
  var limit = toFiniteInt_(p.limit, DEFAULT_PAGE_LIMIT, 1, MAX_PAGE_LIMIT);
  var offset = toFiniteInt_(p.offset, 0, 0, 100000);
  var full = getAllQuestionsFromCacheOrSheet_(ver);
  var pool = filterByTrack_(full.all, track);
  var pageSlice = pool.slice(offset, offset + limit);
  var nextOffset = offset + pageSlice.length;

  return {
    ok: true,
    version: ver,
    bankVersion: ver,
    total: pool.length,
    count: pageSlice.length,
    offset: offset,
    limit: limit,
    hasMore: nextOffset < pool.length,
    nextOffset: nextOffset < pool.length ? nextOffset : null,
    counts: full.manifest.counts,
    byModuleCounts: full.manifest.byModuleCounts,
    fromCache: full.fromCache,
    questions: pageSlice
  };
}

// ==================== 併發交卷寫入防護（tryLock + submissionId 冪等 + 零同步寄信） ====================

function getOrCreateHistorySheet_(ss) {
  var sheet = ss.getSheetByName(HISTORY_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(HISTORY_SHEET_NAME);
    sheet.getRange(1, 1, 1, HISTORY_HEADERS.length).setValues([HISTORY_HEADERS]);
    SpreadsheetApp.flush();
    return sheet;
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HISTORY_HEADERS.length).setValues([HISTORY_HEADERS]);
    SpreadsheetApp.flush();
  }
  return sheet;
}

function findDuplicateSubmissionRow_(sheet, submissionId) {
  if (!submissionId) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  var scanCount = Math.min(lastRow - 1, MAX_IDEMPOTENCY_SCAN_ROWS);
  var startRow = lastRow - scanCount + 1;
  // 單次批次讀取第 5 欄 (submissionId)，禁止逐列讀取
  var colVals = sheet.getRange(startRow, 5, scanCount, 1).getValues();
  for (var i = colVals.length - 1; i >= 0; i--) {
    if (trim_(colVals[i][0]) === submissionId) {
      return startRow + i;
    }
  }
  return 0;
}

function handleSubmitExam_(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Missing exam payload' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT_MS)) {
    return {
      ok: false,
      busy: true,
      message: '系統忙碌中，請稍後重試'
    };
  }

  try {
    var ss = SpreadsheetApp.openById(getSpreadsheetId_());
    var historySheet = getOrCreateHistorySheet_(ss);
    var subId = trim_(payload.submissionId || payload.request_id);

    // 寫入前以 submissionId 執行冪等去重，防止重試產生重複列
    if (subId) {
      var dupRow = findDuplicateSubmissionRow_(historySheet, subId);
      if (dupRow > 0) {
        return {
          ok: true,
          duplicate: true,
          submissionId: subId,
          row: dupRow,
          message: '此交卷紀錄已寫入（冪等略過重複）'
        };
      }
    }

    var nowStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
    var dateStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
    var totalQ = toFiniteInt_(payload.totalQuestions != null ? payload.totalQuestions : payload.answeredCount, 0, 0, 5000);
    var correctQ = toFiniteInt_(payload.correctCount, 0, 0, Math.max(totalQ, 5000));
    var score = toFiniteInt_(payload.score, 0, 0, 100);
    var passed = score >= 80 ? '合格(練習高標)' : (score >= 70 ? '達官方70分門檻' : '待加強');
    var wrongIds = Array.isArray(payload.wrongQuestionIds) && payload.wrongQuestionIds.length
      ? payload.wrongQuestionIds.slice(0, 500).map(function (x) { return trim_(x); }).filter(Boolean).join(',')
      : 'NONE';
    var weakCats = Array.isArray(payload.weakCategories) && payload.weakCategories.length
      ? payload.weakCategories.slice(0, 24).map(function (x) { return trim_(x); }).filter(Boolean).join('、')
      : '無';

    var rowValues = [
      nowStr,
      dateStr,
      sanitizeFormulaCell_(payload.examSystem || 'iPAS 中級', 40),
      '外部互動學習網',
      sanitizeFormulaCell_(subId || '-', 64),
      String(totalQ),
      String(correctQ),
      String(score),
      passed,
      '單複選即時批改與弱點分析',
      sanitizeFormulaCell_(weakCats, 300),
      sanitizeFormulaCell_(wrongIds, 1000)
    ];

    var targetRow = Math.max(2, historySheet.getLastRow() + 1);
    var range = historySheet.getRange(targetRow, 1, 1, rowValues.length);
    range.setNumberFormat('@');
    range.setValues([rowValues]);
    SpreadsheetApp.flush();

    // 嚴禁於交卷寫入主流程執行同步寄信，確保高併發低延遲
    return {
      ok: true,
      duplicate: false,
      submissionId: subId || '',
      row: targetRow,
      message: '成績與弱點分析已寫入歷次成績與錯題紀錄'
    };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    lock.releaseLock();
  }
}

// ==================== HTTP 進入點 (doGet / doPost) ====================

function checkAdminToken_(tokenParam) {
  try {
    var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_API_TOKEN');
    if (!expected || !String(expected).trim()) return true; // 未設定管理金鑰時放行
    return trim_(tokenParam) === String(expected).trim();
  } catch (e) {
    return true;
  }
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var action = trim_(params.action);

  if (!action) {
    return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('淨零碳規劃管理進階培訓｜115 年 iPAS 互動學習網')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  try {
    if (action === 'manifest') {
      var mRes = getManifestCached_();
      return jsonResponse_({
        ok: true,
        bankVersion: mRes.manifest.bankVersion,
        version: mRes.manifest.bankVersion,
        updatedAt: mRes.manifest.updatedAt,
        totalQuestions: mRes.manifest.totalQuestions,
        counts: mRes.manifest.counts,
        byModuleCounts: mRes.manifest.byModuleCounts,
        modules: mRes.manifest.modules,
        fromCache: mRes.fromCache
      });
    }

    if (action === 'ping') {
      var pingRes = getManifestCached_();
      return jsonResponse_({
        ok: true,
        status: 'connected',
        bankVersion: pingRes.manifest.bankVersion,
        version: pingRes.manifest.bankVersion,
        counts: pingRes.manifest.counts,
        byModuleCounts: pingRes.manifest.byModuleCounts,
        fromCache: pingRes.fromCache
      });
    }

    if (action === 'questions') {
      return jsonResponse_(handleQuestionsQuery_(params));
    }

    if (action === 'getModuleQuestions') {
      return jsonResponse_(handleQuestionsQuery_({
        module: params.module || 'M01',
        limit: params.limit || 200,
        offset: params.offset || 0,
        version: params.version || '',
        track: params.track || 'all'
      }));
    }

    if (action === 'getQuestions' || action === 'getAllQuestions') {
      // 向下相容舊前端：優先讀快取分片，若指定 offset/limit<=100 可走分頁
      var ver = getBankVersion_();
      var reqVer = trim_(params.version);
      if (reqVer && reqVer === ver) {
        return jsonResponse_({ ok: true, notModified: true, version: ver, bankVersion: ver });
      }
      var full = getAllQuestionsFromCacheOrSheet_(ver);
      var pool = filterByTrack_(full.all, params.track || 'all');
      var offset = toFiniteInt_(params.offset, 0, 0, 100000);
      var lim = toFiniteInt_(params.limit, 3000, 1, 3000);
      var sliced = pool.slice(offset, offset + lim);
      var nextOff = offset + sliced.length;
      return jsonResponse_({
        ok: true,
        version: ver,
        bankVersion: ver,
        count: sliced.length,
        total: pool.length,
        offset: offset,
        limit: lim,
        hasMore: nextOff < pool.length,
        nextOffset: nextOff < pool.length ? nextOff : null,
        counts: full.manifest.counts,
        byModuleCounts: full.manifest.byModuleCounts,
        fromCache: full.fromCache,
        questions: sliced
      });
    }

    if (action === 'clearBankCache') {
      if (!checkAdminToken_(params.token)) {
        return jsonResponse_({ ok: false, error: 'Unauthorized token' });
      }
      return jsonResponse_(clearBankCacheInternal_(params.version || ''));
    }

    return jsonResponse_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
  var payload = {};
  try {
    payload = JSON.parse(raw);
  } catch (parseErr) {
    return jsonResponse_({ ok: false, error: 'Invalid JSON payload: ' + parseErr.message });
  }

  var action = trim_(payload.action);

  if ((action === 'createBackup' || action === 'importBatch25' || action === 'auditCounts') && typeof gcHandleBatchPost === 'function') {
    try {
      var gcRes = gcHandleBatchPost(payload);
      if (action === 'importBatch25' && gcRes && gcRes.ok === true) {
        clearBankCacheInternal_('');
      }
      return jsonResponse_(gcRes);
    } catch (gcErr) {
      return jsonResponse_({ ok: false, error: gcErr.message });
    }
  }

  if (action === 'clearBankCache') {
    if (!checkAdminToken_(payload.token)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized token' });
    }
    return jsonResponse_(clearBankCacheInternal_(payload.version || ''));
  }

  if (action === 'submitExam') {
    return jsonResponse_(handleSubmitExam_(payload));
  }

  return jsonResponse_({ ok: false, error: 'Unknown POST action: ' + action });
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==================== HtmlService (google.script.run) 直連介面 ====================

function getManifestApi() {
  var res = getManifestCached_();
  return {
    ok: true,
    bankVersion: res.manifest.bankVersion,
    version: res.manifest.bankVersion,
    updatedAt: res.manifest.updatedAt,
    totalQuestions: res.manifest.totalQuestions,
    counts: res.manifest.counts,
    byModuleCounts: res.manifest.byModuleCounts,
    modules: res.manifest.modules,
    fromCache: res.fromCache
  };
}

function getQuestionsApi(track, limit, offset) {
  var ver = getBankVersion_();
  var full = getAllQuestionsFromCacheOrSheet_(ver);
  var pool = filterByTrack_(full.all, track || 'all');
  var off = toFiniteInt_(offset, 0, 0, 100000);
  var lim = toFiniteInt_(limit, 3000, 1, 3000);
  var sliced = pool.slice(off, off + lim);
  var nextOff = off + sliced.length;
  return {
    ok: true,
    version: ver,
    bankVersion: ver,
    count: sliced.length,
    total: pool.length,
    offset: off,
    limit: lim,
    hasMore: nextOff < pool.length,
    nextOffset: nextOff < pool.length ? nextOff : null,
    counts: full.manifest.counts,
    byModuleCounts: full.manifest.byModuleCounts,
    fromCache: full.fromCache,
    questions: sliced
  };
}

function getModuleQuestionsApi(modId, limit, offset, version) {
  return handleQuestionsQuery_({
    module: modId || 'M01',
    limit: limit || 200,
    offset: offset || 0,
    version: version || ''
  });
}

function submitExamApi(payload) {
  return handleSubmitExam_(payload);
}
