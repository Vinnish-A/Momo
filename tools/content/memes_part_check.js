#!/usr/bin/env node
// 梗百科分卷自检：node tools/content/memes_part_check.js <part.json> [more parts…]
// 给扩写梗百科的人用：分卷是一个 JSON 数组（或 {entries:[…]}），条目格式同 data/memes.json（不用写 jab）。
// 用运行时同一份 js/memes.js 匹配。检查：
//   结构（id/name/kind/since/note/samples、样例 ≤24 字、正则能编译）
//   每条的 samples（fuzzy 里的除外）被这一条自己命中；fuzzy 里的确实不靠规则命中
//   误伤：chatter/beats/her/qa/members + data/meme_negatives.json，一条都不许命中（ERROR）
//   重复：和 data/memes.json 已有条目、和同一批分卷里别的条目撞了（WARN，合并时去重）
//   contains 规范化后只有 2 个字的，列出来（WARN：必须是几乎只在玩梗时出现的组合，否则放 exact）
'use strict';
const fs = require('fs');
const path = require('path');
const SITE = path.resolve(__dirname, '../../v5/site');
const M = require(path.join(SITE, 'js/memes.js'));
const read = (p) => JSON.parse(fs.readFileSync(path.join(SITE, p), 'utf8'));
const files = process.argv.slice(2).filter((a) => !a.startsWith('-'));
if (!files.length) { console.log('usage: node tools/content/memes_part_check.js <part.json> …'); process.exit(2); }
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

let list = [];
for (const f of files) {
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (x) { console.log(`ERROR ${f}: not valid JSON (${x.message})`); process.exit(1); }
  const arr = Array.isArray(j) ? j : j.entries || [];
  list = list.concat(arr.map((e) => Object.assign({ _file: path.basename(f) }, e)));
}
const base = read('data/memes.json');
const baseC = M.compile(base);

// structure
const seen = new Map();
for (const e of list) {
  const at = `${e._file}:${e.id || '(no id)'}`;
  if (!e.id || !/^[A-Za-z][A-Za-z0-9_]*$/.test(e.id)) err(`${at}: id must be ascii letters/digits/_`);
  if (seen.has(e.id)) err(`${at}: duplicate id inside parts`); seen.set(e.id, e);
  if (baseC.some((c) => c.id === e.id)) err(`${at}: id already used in data/memes.json`);
  if (!['meme', 'chuan', 'slang'].includes(e.kind)) err(`${at}: kind must be meme|chuan|slang`);
  if (!e.since || !/^(19|20)\d\d(-\d\d)?$/.test(String(e.since))) err(`${at}: since should be YYYY or YYYY-MM`);
  if (!e.name) err(`${at}: no name`);
  if (!e.note || /\n/.test(e.note)) err(`${at}: note must be one line`);
  else if ([...e.note].length > 80) warn(`${at}: note ${[...e.note].length} chars (judge sees 80)`);
  if (!(e.samples || []).length) err(`${at}: no samples`);
  for (const k of ['samples', 'chain']) for (const s of e[k] || []) if ([...String(s)].length > 24) err(`${at}: ${k} longer than 24: ${s}`);
  for (const f of e.fuzzy || []) if (!(e.samples || []).includes(f)) err(`${at}: fuzzy "${f}" not in samples`);
  for (const r of e.regex || []) { try { new RegExp(r, 'iu'); } catch (x) { err(`${at}: bad regex ${r}`); } }
  if (!(e.exact || []).length && !(e.contains || []).length && !(e.regex || []).length) err(`${at}: no exact/contains/regex`);
  for (const w of e.contains || []) { const n = M.norm(w); if (n.length < 2) err(`${at}: contains "${w}" <2 chars after norm — use exact`); else if (n.length === 2) warn(`${at}: 2-char contains "${n}" — only if it basically never appears in sincere chat`); }
  if (e.jab) warn(`${at}: jab is assigned at merge; leave it out`);
}

// samples
const comp = M.compile({ entries: list });
const byId = new Map(comp.map((c) => [c.id, c]));
let sampleN = 0;
for (const e of list) {
  const own = byId.get(e.id); if (!own) continue;
  const fz = new Set(e.fuzzy || []);
  for (const s of e.samples || []) {
    const hit = M.matchIn(s, [own]);
    if (fz.has(s)) { if (hit) err(`${e._file}:${e.id}: fuzzy "${s}" already matches by rule`); continue; }
    sampleN++;
    if (!hit) err(`${e._file}:${e.id}: sample "${s}" does not match its own entry`);
    const old = M.matchIn(s, baseC);
    if (old) warn(`${e._file}:${e.id}: sample "${s}" is already caught by memes.json entry ${old.id} (duplicate?)`);
  }
}
// cross-part duplicates (same normalized key in two entries)
const keyOwner = new Map();
for (const e of list) for (const w of [...(e.exact || []), ...(e.contains || [])]) {
  const n = M.norm(w); if (!n) continue;
  const o = keyOwner.get(n);
  if (o && o !== e.id) warn(`duplicate key "${n}" in ${o} and ${e.id}`); else keyOwner.set(n, e.id);
}

// false positives
const corpus = [];
function walk(x, src) {
  if (typeof x === 'string') { if (/[一-鿿A-Za-z0-9]/.test(x)) corpus.push({ src, t: x }); }
  else if (Array.isArray(x)) x.forEach((y) => walk(y, src));
  else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) { if (k === '_note' || k === '_about') continue; walk(y, src); }
}
const IDLIKE = /^[a-z0-9_./-]+$/i;
walk(read('data/chat/chatter.json'), 'chatter'); walk(read('data/beats.json'), 'beats'); walk(read('data/her.json'), 'her'); walk(read('data/qa.json'), 'qa');
for (const m of read('data/members.json')) { if (m.first) corpus.push({ src: 'members', t: m.first }); if (m.last) corpus.push({ src: 'members', t: m.last }); }
const negs = read('data/meme_negatives.json'); for (const t of negs) corpus.push({ src: 'negatives', t });
let fp = 0, scanned = 0, slangHits = 0;
// slang（日常网络用语、缩写、数字）本来就会出现在正常聊天里：不算误伤，只计数
const compNS = comp.filter((c) => c.kind !== 'slang'), compS = comp.filter((c) => c.kind === 'slang');
for (const { src, t } of corpus) {
  if (src !== 'negatives' && IDLIKE.test(t) && !/^\d+$/.test(t)) continue;
  scanned++;
  const h = M.matchIn(t, compNS);
  if (h) { fp++; err(`false positive [${src}] "${t}" → ${h.id}`); }
  else if (src === 'negatives') { const s = M.matchIn(t, compS); if (s) { slangHits++; if (process.argv.includes('-v')) console.log(`slang hit (allowed) "${t}" → ${s.id}`); } }
}

console.log(`${files.length} part file(s): ${list.length} entries, ${sampleN} rule samples; corpus ${scanned} lines → ${fp} false positives (meme/chuan); slang entries hit ${slangHits} negatives (allowed, -v lists them)`);
for (const m of warns) console.log('WARN ' + m);
for (const m of errors) console.log('ERROR ' + m);
console.log(`errors: ${errors.length} warnings: ${warns.length}`);
process.exit(errors.length ? 1 : 0);
