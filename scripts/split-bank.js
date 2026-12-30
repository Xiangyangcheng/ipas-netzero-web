#!/usr/bin/env node
'use strict';
/* ============================================================================
 * scripts/split-bank.js
 * 將 GAS 匯出的 CSV / JSON 題庫一鍵切分成 data/m01.js ~ data/m12.js 並自動更新 data/manifest.js
 * - 零外部 npm 依賴（純 Node.js fs / path）
 * - 用法：
 *   node scripts/split-bank.js <input1.json|csv> [input2.csv ...] [--out data] [--version 2026.12.18-v2] [--dry-run]
 * ============================================================================ */

var fs = require('fs');
var path = require('path');

var MODULE_IDS = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'M09', 'M10', 'M11', 'M12'];
var ERROR_CELL_RE = /#(NUM|REF|VALUE|NAME|N\/A|ERROR|DIV\/0)!/i;

function parseCsv(text) {
  var rows = [];
  var row = [];
  var field = '';
  var inQuotes = false;
  var s = String(text || '').replace(/^\uFEFF/, '');
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (s[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function trimCell(val) {
  return val == null ? '' : String(val).replace(/\r\n?/g, '\n').trim();
}

function normalizeDifficulty(raw) {
  var s = trimCell(raw).toLowerCase();
  if (!s) return 'medium';
  if (/易|簡|初|easy|basic|1/.test(s)) return 'easy';
  if (/難|進|高|hard|adv|3/.test(s)) return 'hard';
  return 'medium';
}

function inferModuleId(q) {
  if (q.moduleId && /^M(0[1-9]|1[0-2])$/.test(String(q.moduleId).toUpperCase())) {
    return String(q.moduleId).toUpperCase();
  }
  var u = (q.unit || '') + ' ' + (q.question || '') + ' ' + (q.explanation || '');
  var m = u.match(/MODULE\s*(0[1-9]|1[0-2])/i) || u.match(/\bM(0[1-9]|1[0-2])\b/i);
  if (m) return 'M' + m[1];
  if (/IPMVP|選項\s*[ABCD]|量測與驗證|ESCO|回收期|NPV|IRR|校正模擬|靜態因子|非常規調整/i.test(u)) return 'M03';
  if (/CBAM|碳邊境|供應鏈|供應商|豁免門檻|50 公噸/i.test(u)) return 'M12';
  if (/範疇三|Scope 3|支出法|平均數據法|供應商特定|14067|碳足跡/i.test(u)) return 'M11';
  if (/碳交易|碳交所|TCX|影子碳價|內部碳定價|ETS/i.test(u)) return 'M10';
  if (/自願減量|碳抵換|碳權|14068|碳中和|碳移除|碳匯/i.test(u)) return 'M09';
  if (/SBTi|TCFD|TNFD|LEAP|實體風險|轉型風險/i.test(u)) return 'M08';
  if (/氣候變遷因應法|碳費|優惠費率|環境部|金管會|反漂綠|IFRS/i.test(u)) return 'M07';
  if (/T-REC|CPPA|憑證|雙重報導|市場基礎法|位置基礎法|範疇二/i.test(u)) return 'M06';
  if (/太陽光電|離岸風電|容量因數|再生能源類型/i.test(u)) return 'M05';
  if (/50001|EnPI|EnB|綠氫|儲能|前瞻能源/i.test(u)) return 'M04';
  if (/冰水主機|COP|EER|親和定律|泵浦|鍋爐|公用設施|照明|LED/i.test(u)) return 'M02';
  return String(q.subject || '').indexOf('考科二') >= 0 ? 'M07' : 'M01';
}

function parseAnswerTokens(rawInput) {
  if (rawInput === null || rawInput === undefined) return [];
  var halfWidthUpper = String(rawInput)
    .replace(/[\uFF01-\uFF5E]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    })
    .replace(/\u3000/g, ' ')
    .trim()
    .toUpperCase();
  if (!halfWidthUpper) return [];
  var segments = halfWidthUpper.split(/[^A-D]+/).filter(Boolean);
  var seen = Object.create(null);
  var out = [];
  for (var i = 0; i < segments.length; i++) {
    var seg = segments[i];
    for (var j = 0; j < seg.length; j++) {
      var letter = seg.charAt(j);
      if ((letter === 'A' || letter === 'B' || letter === 'C' || letter === 'D') && !seen[letter]) {
        seen[letter] = true;
        out.push(letter);
      }
    }
  }
  return out.sort();
}

function normalizeQuestion(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  var status = trimCell(raw.status || raw['狀態'] || raw['題型_停用']);
  if (/停用|作廢|無效|刪除|disabled|inactive/i.test(status)) return null;

  var id = trimCell(raw.id != null ? raw.id : (raw.ID != null ? raw.ID : (raw['題號'] || raw['題目ID'] || ('Q-' + (idx + 1)))));
  var question = trimCell(raw.question || raw['題目'] || raw['題幹']);
  var opts = (raw.options && typeof raw.options === 'object') ? {
    A: trimCell(raw.options.A),
    B: trimCell(raw.options.B),
    C: trimCell(raw.options.C),
    D: trimCell(raw.options.D)
  } : {
    A: trimCell(raw['選項 A'] || raw['選項A'] || raw.optionA || raw.A),
    B: trimCell(raw['選項 B'] || raw['選項B'] || raw.optionB || raw.B),
    C: trimCell(raw['選項 C'] || raw['選項C'] || raw.optionC || raw.C),
    D: trimCell(raw['選項 D'] || raw['選項D'] || raw.optionD || raw.D)
  };
  var ansRaw = Array.isArray(raw.answers) && raw.answers.length
    ? raw.answers.join(',')
    : trimCell(raw.answer || raw['正確答案'] || raw['正解']);
  var ansList = parseAnswerTokens(ansRaw);
  var explanation = trimCell(raw.explanation || raw['解析'] || raw['詳解']);
  var unit = trimCell(raw.unit || raw['單元'] || raw['模組']);
  var subject = trimCell(raw.subject || raw['考科'] || raw['科目']);
  var track = trimCell(raw.track || raw['軌道']);

  if (!id || !question || !opts.A || !opts.B || !opts.C || !opts.D || ansList.length === 0) {
    return null;
  }
  var allCheck = [id, question, opts.A, opts.B, opts.C, opts.D, explanation].join(' ');
  if (ERROR_CELL_RE.test(allCheck)) {
    return null;
  }

  var qTypeRaw = trimCell(raw.questionType || raw.question_type || raw['題型']).toLowerCase();
  var isMulti = ansList.length > 1 || /multi|複選/.test(qTypeRaw) || question.indexOf('複選') >= 0;
  var difficulty = normalizeDifficulty(raw.difficulty || raw['難度']);

  var resolvedModId = inferModuleId({
    moduleId: raw.moduleId || raw.module_id || raw['模組代碼'],
    unit: unit,
    question: question,
    explanation: explanation,
    subject: subject
  });

  var item = {
    id: id,
    moduleId: resolvedModId,
    questionType: isMulti ? 'multi' : 'single',
    difficulty: difficulty,
    subject: subject || ((/^M0[1-6]$/.test(resolvedModId) || /IPMVP/i.test(id)) ? '考科一' : '考科二'),
    unit: unit || ('MODULE ' + resolvedModId.slice(1)),
    question: question,
    options: opts,
    answer: ansList.join(','),
    explanation: explanation || '請參閱對應單元規範。'
  };
  if (track) {
    item.track = track;
  } else if (/^IPMVP/i.test(id) || /IPMVP/i.test(subject)) {
    item.track = 'IPMVP';
  }
  return item;
}

function readInputFile(filePath) {
  var rawText = fs.readFileSync(filePath, 'utf8');
  var ext = path.extname(filePath).toLowerCase();
  if (ext === '.json') {
    var parsed = JSON.parse(rawText);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.questions)) return parsed.questions;
    if (parsed && Array.isArray(parsed.data)) return parsed.data;
    throw new Error('JSON 檔案缺少題目陣列：' + filePath);
  }
  if (ext === '.csv') {
    var rows = parseCsv(rawText);
    if (rows.length < 2) return [];
    var headers = rows[0].map(trimCell);
    var out = [];
    for (var r = 1; r < rows.length; r++) {
      var cells = rows[r];
      if (!cells || cells.every(function (c) { return trimCell(c) === ''; })) continue;
      var obj = {};
      for (var c = 0; c < headers.length; c++) {
        if (headers[c]) obj[headers[c]] = cells[c] != null ? cells[c] : '';
      }
      out.push(obj);
    }
    return out;
  }
  throw new Error('不支援的檔案格式（僅支援 .json / .csv）：' + filePath);
}

function buildShardsFromQuestions(rawList, bankVersion) {
  var buckets = {};
  var seenIds = Object.create(null);
  var i;
  for (i = 0; i < MODULE_IDS.length; i++) {
    buckets[MODULE_IDS[i]] = [];
  }
  var skipped = 0;
  var duplicates = 0;
  for (i = 0; i < rawList.length; i++) {
    var q = normalizeQuestion(rawList[i], i);
    if (!q) {
      skipped += 1;
      continue;
    }
    if (seenIds[q.id]) {
      duplicates += 1;
      continue;
    }
    seenIds[q.id] = true;
    buckets[q.moduleId].push(q);
  }

  var modulesMeta = {};
  var total = 0;
  for (i = 0; i < MODULE_IDS.length; i++) {
    var mId = MODULE_IDS[i];
    var arr = buckets[mId];
    var single = 0;
    var multi = 0;
    var easy = 0;
    var medium = 0;
    var hard = 0;
    for (var j = 0; j < arr.length; j++) {
      if (arr[j].questionType === 'multi') multi += 1;
      else single += 1;
      if (arr[j].difficulty === 'easy') easy += 1;
      else if (arr[j].difficulty === 'hard') hard += 1;
      else medium += 1;
    }
    total += arr.length;
    modulesMeta[mId] = {
      id: mId,
      file: 'data/' + mId.toLowerCase() + '.js',
      count: arr.length,
      byType: { single: single, multi: multi },
      byDifficulty: { easy: easy, medium: medium, hard: hard }
    };
  }

  var manifest = {
    bankVersion: bankVersion,
    updatedAt: new Date().toISOString(),
    totalQuestions: total,
    modules: modulesMeta
  };

  return {
    manifest: manifest,
    buckets: buckets,
    skipped: skipped,
    duplicates: duplicates
  };
}

function renderManifestJs(manifest) {
  return [
    '/* ipas-netzero-web 輕量題庫索引（由 scripts/split-bank.js 自動產生） */',
    '(function (root) {',
    "  'use strict';",
    '  var manifest = ' + JSON.stringify(manifest, null, 2) + ';',
    '  root.IPAS_MANIFEST = manifest;',
    "  if (typeof module === 'object' && module.exports) {",
    '    module.exports = manifest;',
    '  }',
    "})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));",
    ''
  ].join('\n');
}

function renderShardJs(moduleId, questions, bankVersion) {
  var payload = {
    moduleId: moduleId,
    bankVersion: bankVersion,
    questions: questions
  };
  return [
    '/* ipas-netzero-web 題庫分片 ' + moduleId + '（由 scripts/split-bank.js 自動產生） */',
    '(function (root) {',
    "  'use strict';",
    '  var payload = ' + JSON.stringify(payload) + ';',
    "  if (typeof root.__IPAS_REGISTER_SHARD__ === 'function') {",
    '    root.__IPAS_REGISTER_SHARD__(payload.moduleId, payload.questions, payload.bankVersion);',
    '  }',
    "  if (typeof module === 'object' && module.exports) {",
    '    module.exports = payload;',
    '  }',
    "})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));",
    ''
  ].join('\n');
}

function runCli(argv) {
  var args = argv.slice(2);
  var inputs = [];
  var outDir = path.resolve(__dirname, '..', 'data');
  var version = new Date().toISOString().slice(0, 10).replace(/-/g, '.') + '-v1';
  var dryRun = false;

  for (var i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) {
      outDir = path.resolve(args[i + 1]);
      i += 1;
    } else if (args[i] === '--version' && args[i + 1]) {
      version = args[i + 1];
      i += 1;
    } else if (args[i] === '--dry-run') {
      dryRun = true;
    } else if (args[i].charAt(0) !== '-') {
      inputs.push(path.resolve(args[i]));
    }
  }

  if (!inputs.length) {
    console.error('用法：node scripts/split-bank.js <input.json|csv> [more...] [--out data] [--version 2026.12.18-v2] [--dry-run]');
    process.exit(1);
  }

  var allRaw = [];
  for (var k = 0; k < inputs.length; k++) {
    allRaw = allRaw.concat(readInputFile(inputs[k]));
  }

  var built = buildShardsFromQuestions(allRaw, version);
  if (!dryRun) {
    fs.mkdirSync(outDir, { recursive: true });
    for (var m = 0; m < MODULE_IDS.length; m++) {
      var mId = MODULE_IDS[m];
      var shardFile = path.join(outDir, mId.toLowerCase() + '.js');
      fs.writeFileSync(shardFile, renderShardJs(mId, built.buckets[mId], version), 'utf8');
    }
    fs.writeFileSync(path.join(outDir, 'manifest.js'), renderManifestJs(built.manifest), 'utf8');
  }

  console.log(JSON.stringify({
    ok: true,
    dryRun: dryRun,
    outDir: outDir,
    bankVersion: version,
    totalQuestions: built.manifest.totalQuestions,
    skipped: built.skipped,
    duplicates: built.duplicates,
    perModule: MODULE_IDS.reduce(function (acc, id) {
      acc[id] = built.manifest.modules[id].count;
      return acc;
    }, {})
  }, null, 2));
}

if (require.main === module) {
  runCli(process.argv);
}

module.exports = {
  parseCsv: parseCsv,
  normalizeQuestion: normalizeQuestion,
  buildShardsFromQuestions: buildShardsFromQuestions,
  renderManifestJs: renderManifestJs,
  renderShardJs: renderShardJs
};
