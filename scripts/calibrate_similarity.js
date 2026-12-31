#!/usr/bin/env node
/**
 * W4-00 相似度門檻校準工具（搭配人工標註 H-06）。
 *
 * 功能 1（抽樣）：
 *   node scripts/calibrate_similarity.js sample \
 *     --input 03_Mock_Exams/export/questions_latest.csv \
 *     --output tests/calibration/pairs_200.tsv \
 *     --count 200 --lo 0.50 --hi 0.90 --dry-run
 *   抽出最多 200 組相似度介於 0.50 ~ 0.90 的題對（依分箱均勻抽樣），
 *   輸出成可直接貼入 Google Sheets 的 TSV 表格供人工標註「重複／不重複」。
 *
 * 功能 2（評估與寫回門檻）：
 *   node scripts/calibrate_similarity.js evaluate \
 *     --input tests/calibration/pairs_200_labeled.tsv \
 *     [--apply-config] [--dry-run]
 *   依人工標註在 0.50..0.90（步長 0.01）搜尋誤判總數最少之門檻；
 *   預設乾跑（DRY_RUN=true），僅於明確傳入 --apply-config 且 DRY_RUN=false 時更新 Config.gs 與 schema/config.json。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { prepareStem, similarityPrepared } = require('../gas/lib/similarity.js');
const { parseCsvRows, isExact21Headers } = require('../gas/lib/csv.js');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      if (eq !== -1) {
        args[tok.slice(2, eq)] = tok.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        args[tok.slice(2)] = argv[++i];
      } else {
        args[tok.slice(2)] = true;
      }
    } else {
      args._.push(tok);
    }
  }
  return args;
}

function isDryRun(args) {
  if (args['dry-run'] === 'false' || args['dry-run'] === false) return false;
  if (args['dry-run'] === true || args['dry-run'] === 'true') return true;
  const env = process.env.DRY_RUN;
  if (env === undefined) return true; // 鐵則 6：預設 DRY_RUN=true
  return String(env).toLowerCase() !== 'false';
}

function loadQuestionsFromCsv(csvPath) {
  const raw = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsvRows(raw);
  if (rows.length < 2) return [];
  const has21 = isExact21Headers(rows[0]);
  const data = rows.slice(1);
  return data
    .map((r, idx) => ({
      id: String(r[0] || `ROW-${idx + 1}`).trim(),
      unit: String(r[1] || '未分類').trim(),
      stem: String(has21 ? r[3] : r[1] || '').trim()
    }))
    .filter((q) => q.id && q.stem);
}

function sampleCandidatePairs(questions, opts = {}) {
  const lo = Number(opts.lo !== undefined ? opts.lo : 0.50);
  const hi = Number(opts.hi !== undefined ? opts.hi : 0.90);
  const targetCount = Number(opts.count !== undefined ? opts.count : 200);
  const prepared = questions.map((q) => ({ ...q, prep: prepareStem(q.stem) }));

  // 分 4 個區間箱（0.50-0.60, 0.60-0.70, 0.70-0.80, 0.80-0.90）確保各區段均勻代表
  const bins = [[], [], [], []];
  for (let i = 0; i < prepared.length; i++) {
    for (let j = i + 1; j < prepared.length; j++) {
      const res = similarityPrepared(prepared[i].prep, prepared[j].prep);
      if (res.sim >= lo && res.sim <= hi) {
        const pair = {
          id_a: prepared[i].id,
          unit_a: prepared[i].unit,
          stem_a: prepared[i].stem,
          id_b: prepared[j].id,
          unit_b: prepared[j].unit,
          stem_b: prepared[j].stem,
          similarity: Math.round(res.sim * 10000) / 10000,
          reason: res.reason
        };
        const span = Math.max(0.0001, hi - lo);
        const binIdx = Math.min(3, Math.floor(((res.sim - lo) / span) * 4));
        bins[binIdx].push(pair);
      }
    }
  }

  for (const b of bins) {
    b.sort((a, b2) => b2.similarity - a.similarity || a.id_a.localeCompare(b2.id_a));
  }

  // 輪流從各箱取樣至 targetCount 組
  const selected = [];
  const cursors = [0, 0, 0, 0];
  while (selected.length < targetCount) {
    let progressed = false;
    for (let b = 0; b < bins.length && selected.length < targetCount; b++) {
      if (cursors[b] < bins[b].length) {
        selected.push(bins[b][cursors[b]++]);
        progressed = true;
      }
    }
    if (!progressed) break;
  }

  selected.sort((a, b) => b.similarity - a.similarity || a.id_a.localeCompare(b.id_a));
  return selected;
}

function formatPairsTsv(pairs) {
  const esc = (s) => String(s ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const header = [
    'pair_id',
    'id_a',
    'unit_a',
    'stem_a',
    'id_b',
    'unit_b',
    'stem_b',
    'similarity',
    'reason',
    '人工標註(重複/不重複)'
  ].join('\t');
  const lines = [header];
  pairs.forEach((p, idx) => {
    lines.push(
      [
        `P-${String(idx + 1).padStart(3, '0')}`,
        esc(p.id_a),
        esc(p.unit_a),
        esc(p.stem_a),
        esc(p.id_b),
        esc(p.unit_b),
        esc(p.stem_b),
        p.similarity.toFixed(4),
        esc(p.reason),
        ''
      ].join('\t')
    );
  });
  return lines.join('\n') + '\n';
}

function parseLabeledRecords(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((ln) => ln.trim().length > 0);
  if (lines.length < 2) return [];
  const isTsv = lines[0].includes('\t');
  const rows = isTsv ? lines.map((ln) => ln.split('\t')) : parseCsvRows(raw);
  const header = rows[0].map((h) => String(h).trim());
  const simIdx = header.findIndex((h) => h.toLowerCase() === 'similarity' || h === '相似度');
  const labelIdx = header.findIndex((h) => h.includes('標註') || h.toLowerCase() === 'label');
  if (simIdx === -1 || labelIdx === -1) {
    throw new Error('標註檔案必須包含 similarity 與 人工標註(重複/不重複) 欄位');
  }

  const records = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const sim = Number(r[simIdx]);
    const lbl = String(r[labelIdx] || '').trim();
    if (!Number.isFinite(sim)) continue;
    if (lbl === '重複' || lbl.toLowerCase() === 'duplicate' || lbl === '1' || lbl.toLowerCase() === 'true') {
      records.push({ similarity: sim, isDuplicate: true });
    } else if (
      lbl === '不重複' ||
      lbl.toLowerCase() === 'not_duplicate' ||
      lbl === '0' ||
      lbl.toLowerCase() === 'false'
    ) {
      records.push({ similarity: sim, isDuplicate: false });
    }
  }
  return records;
}

function evaluateBestThreshold(records, defaultThreshold = 0.70) {
  if (!records || records.length === 0) {
    return {
      bestThreshold: defaultThreshold,
      total: 0,
      errors: 0,
      falsePositives: 0,
      falseNegatives: 0,
      accuracy: 0
    };
  }

  let best = null;
  for (let step = 50; step <= 90; step++) {
    const t = step / 100;
    let fp = 0;
    let fn = 0;
    for (const rec of records) {
      const pred = rec.similarity >= t;
      if (pred && !rec.isDuplicate) fp += 1;
      else if (!pred && rec.isDuplicate) fn += 1;
    }
    const errors = fp + fn;
    const distFromDefault = Math.abs(t - defaultThreshold);
    if (
      !best ||
      errors < best.errors ||
      (errors === best.errors && fp < best.falsePositives) ||
      (errors === best.errors && fp === best.falsePositives && distFromDefault < best.distFromDefault)
    ) {
      best = {
        bestThreshold: Number(t.toFixed(2)),
        total: records.length,
        errors,
        falsePositives: fp,
        falseNegatives: fn,
        accuracy: Math.round(((records.length - errors) / records.length) * 10000) / 10000,
        distFromDefault
      };
    }
  }
  delete best.distFromDefault;
  return best;
}

function applyThresholdToConfigs(repoRoot, threshold) {
  const fixed = Number(threshold).toFixed(2);
  const configGsPath = path.join(repoRoot, 'gas', 'Config.gs');
  const schemaCfgPath = path.join(repoRoot, 'schema', 'config.json');

  const gsOld = fs.readFileSync(configGsPath, 'utf8');
  const gsNew = gsOld.replace(
    /(SIMILARITY_THRESHOLD:\s*)[0-9.]+/,
    `$1${fixed}`
  );
  fs.writeFileSync(configGsPath, gsNew, 'utf8');

  const cfgObj = JSON.parse(fs.readFileSync(schemaCfgPath, 'utf8'));
  cfgObj.similarity_threshold = Number(fixed);
  fs.writeFileSync(schemaCfgPath, JSON.stringify(cfgObj, null, 2) + '\n', 'utf8');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || '';
  const dryRun = isDryRun(args);
  const repoRoot = path.resolve(args['repo-root'] || path.join(__dirname, '..'));

  if (cmd === 'sample') {
    const inputPath = path.resolve(args.input || path.join(repoRoot, '03_Mock_Exams', 'export', 'questions_latest.csv'));
    const outputPath = path.resolve(args.output || path.join(repoRoot, 'tests', 'calibration', 'pairs_200.tsv'));
    if (!fs.existsSync(inputPath)) {
      console.error(`[ERROR] 找不到輸入 CSV：${inputPath}`);
      process.exit(1);
    }
    const questions = loadQuestionsFromCsv(inputPath);
    const pairs = sampleCandidatePairs(questions, {
      lo: args.lo !== undefined ? Number(args.lo) : 0.50,
      hi: args.hi !== undefined ? Number(args.hi) : 0.90,
      count: args.count !== undefined ? Number(args.count) : 200
    });
    const tsv = formatPairsTsv(pairs);
    if (dryRun) {
      console.log(`[DRY_RUN][CALIBRATE] questions=${questions.length} sampled_pairs=${pairs.length} target=${outputPath}`);
      return;
    }
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, tsv, 'utf8');
    console.log(`[CALIBRATE] 已輸出 ${pairs.length} 組題對至 ${outputPath}`);
    return;
  }

  if (cmd === 'evaluate') {
    const inputPath = path.resolve(args.input || '');
    if (!args.input || !fs.existsSync(inputPath)) {
      console.error('[ERROR] evaluate 需指定有效標註檔 --input <path>');
      process.exit(1);
    }
    const records = parseLabeledRecords(inputPath);
    const result = evaluateBestThreshold(records, 0.70);
    console.log(JSON.stringify({ dryRun, ...result }, null, 2));
    if (args['apply-config']) {
      if (dryRun) {
        console.log(`[DRY_RUN][CALIBRATE] 建議門檻=${result.bestThreshold.toFixed(2)}（未改寫 Config.gs，正式寫入請設 DRY_RUN=false）`);
      } else {
        applyThresholdToConfigs(repoRoot, result.bestThreshold);
        console.log(`[CALIBRATE] 已將最佳門檻 ${result.bestThreshold.toFixed(2)} 寫入 gas/Config.gs 與 schema/config.json`);
      }
    }
    return;
  }

  console.error('用法：node scripts/calibrate_similarity.js <sample|evaluate> [--input ...] [--output ...] [--dry-run=false]');
  process.exit(1);
}

if (require.main === module) {
  main();
}

module.exports = {
  loadQuestionsFromCsv,
  sampleCandidatePairs,
  formatPairsTsv,
  parseLabeledRecords,
  evaluateBestThreshold,
  applyThresholdToConfigs
};
