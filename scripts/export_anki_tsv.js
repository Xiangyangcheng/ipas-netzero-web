#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
function getArg(name, fallback) {
  const hit = args.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const MODE = getArg('mode', 'B').toUpperCase(); // A: 僅 /^IPMVP-/i；B: id 或 unit 含 IPMVP
const SCOPE = getArg('scope', 'ipas-m05'); // ipas-m05 | ipas-module | ipas-all | ipmvp
const MODULE_ARG = getArg('module', 'M05').toUpperCase();
const DATE_STR = getArg('date', '20261220');
const OUT_ARG = getArg('out', '');
const INSPECT_ONLY = args.includes('--inspect');

if (MODE !== 'A' && MODE !== 'B') {
  console.error('FAIL: --mode 僅支援 A 或 B');
  process.exit(1);
}

function extractQuestions(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.questions)) return payload.questions;
  if (payload && Array.isArray(payload.items)) return payload.items;
  if (payload && payload.data && Array.isArray(payload.data.questions)) return payload.data.questions;
  return [];
}

function isIpmvpQuestion(q, mode) {
  const id = String((q && q.id) || '');
  const unit = String((q && q.unit) || '');
  if (/^IPMVP-/i.test(id)) return true;
  if (mode === 'B' && /IPMVP/i.test(unit)) return true;
  return false;
}

function escapeAnkiField(raw) {
  let s = raw === null || raw === undefined ? '' : String(raw);
  s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  s = s.replace(/\t/g, ' ');
  s = s.replace(/\*\*/g, '').replace(/```/g, '');
  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  s = s.replace(/\n/g, '<br>');
  return s.trim();
}

function cleanTag(raw) {
  return String(raw || '').trim().replace(/\s+/g, '_').replace(/[^\w\u4e00-\u9fff-]/g, '');
}

function buildRows(questions, modId, trackFilter, mode) {
  const rows = [];
  for (const q of questions) {
    const isIpmvp = isIpmvpQuestion(q, mode);
    if (trackFilter === 'ipmvp' && !isIpmvp) continue;
    if (trackFilter === 'ipas' && isIpmvp) continue;

    const deck = isIpmvp ? 'IPMVP專軌' : ('iPAS淨零中級::' + (q.moduleId || modId));
    const headerLine = '[' + (q.id || '') + '] ' + (q.subject || '') + (q.unit ? '｜' + q.unit : '');
    const frontLines = [headerLine, q.question || ''];
    if (q.options && typeof q.options === 'object') {
      for (const k of ['A', 'B', 'C', 'D', 'E']) {
        if (q.options[k] !== undefined && String(q.options[k]).trim() !== '') {
          frontLines.push(k + '. ' + q.options[k]);
        }
      }
    }
    const backLines = ['正解：' + (q.answer || '')];
    if (q.explanation) backLines.push('解析：' + q.explanation);
    if (q.source) backLines.push('依據：' + q.source);

    const tagSet = [isIpmvp ? 'IPMVP' : 'iPAS', q.moduleId || modId, q.questionType || 'single', q.difficulty || ''];
    if (!isIpmvp && /IPMVP/i.test(String(q.unit || '') + ' ' + String(q.id || ''))) {
      tagSet.push('IPMVP跨概念');
    }
    const tags = Array.from(new Set(tagSet.map(cleanTag).filter(Boolean))).join(' ');

    rows.push([
      escapeAnkiField(deck),
      escapeAnkiField(frontLines.join('\n')),
      escapeAnkiField(backLines.join('\n')),
      tags
    ]);
  }
  return rows;
}

const manifest = require(path.join(ROOT, 'data', 'manifest.js'));
const moduleIds = Object.keys(manifest.modules || {}).sort();

if (INSPECT_ONLY) {
  for (const id of ['M03', 'M05']) {
    const meta = manifest.modules[id];
    if (!meta) continue;
    const payload = require(path.join(ROOT, meta.file));
    const qs = extractQuestions(payload);
    console.log(id, 'type=', Array.isArray(payload) ? 'Array' : typeof payload, 'keys=', Object.keys(payload || {}), 'questions=', qs.length);
  }
  process.exit(0);
}

let targetMods = [];
let trackFilter = 'ipas';
let defaultFile = '';

if (SCOPE === 'ipas-m05') {
  targetMods = ['M05'];
  trackFilter = 'ipas';
  defaultFile = `anki_ipas_M05_${DATE_STR}.tsv`;
} else if (SCOPE === 'ipas-module') {
  if (!manifest.modules[MODULE_ARG]) {
    console.error('FAIL: 找不到模組 ' + MODULE_ARG);
    process.exit(1);
  }
  targetMods = [MODULE_ARG];
  trackFilter = 'ipas';
  defaultFile = `anki_ipas_${MODULE_ARG}_${DATE_STR}.tsv`;
} else if (SCOPE === 'ipas-all') {
  targetMods = moduleIds;
  trackFilter = 'ipas';
  defaultFile = `anki_ipas_ALL_${DATE_STR}.tsv`;
} else if (SCOPE === 'ipmvp') {
  targetMods = moduleIds;
  trackFilter = 'ipmvp';
  defaultFile = `anki_ipmvp_${DATE_STR}.tsv`;
} else {
  console.error('FAIL: --scope 僅支援 ipas-m05 | ipas-module | ipas-all | ipmvp');
  process.exit(1);
}

const allRows = [];
for (const id of targetMods) {
  const meta = manifest.modules[id];
  if (!meta || !meta.file) continue;
  const payload = require(path.join(ROOT, meta.file));
  const qs = extractQuestions(payload);
  allRows.push(...buildRows(qs, id, trackFilter, MODE));
}

const header = [
  '#separator:tab',
  '#html:true',
  '#deck column:1',
  '#tags column:4',
  '#columns:Deck\tFront\tBack\tTags'
].join('\n');

const content = header + '\n' + allRows.map((r) => r.join('\t')).join('\n') + '\n';
const outPath = OUT_ARG ? path.resolve(OUT_ARG) : path.join(ROOT, 'data', 'exports', defaultFile);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, content, { encoding: 'utf8' });
console.log(`PASS: scope=${SCOPE} mode=${MODE} rows=${allRows.length} -> ${outPath}`);
