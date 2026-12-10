#!/usr/bin/env node
// 梗百科校验：node tools/content/memes_validate.js
// 用运行时同一份 js/memes.js 来匹配（norm / exact / contains / regex 完全一致），检查：
//   1. 结构：id 不重复、kind、since、note 一行、samples/chain ≤24 字、正则能编译
//   2. 每条的 samples（fuzzy 列表里的除外）都被这一条自己的 exact/contains/regex 命中
//      fuzzy 样例：确认它确实不靠规则命中（只给 guess 认）
//   3. 误伤：chatter.json、beats.json、her.json、qa.json、members.json 首句/末句、meme_negatives.json —— 一条都不许命中
//      另外报 guess 本地打分（scoreLocal）在玩家句子上直接判 'hit' 的（应为 0），'ask' 的只计数
//   4. jab：1–3 句，每句 3–8 字，不带～、引号、书名号，不以句号结尾，不和这条梗自己的词共用两个字
//   5. contains 里两个字的词逐个列出（要人看过：必须是几乎只在玩梗时出现的组合）
'use strict';
const fs = require('fs');
const path = require('path');
const SITE = path.resolve(__dirname, '../../v5/site');
const M = require(path.join(SITE, 'js/memes.js'));
const read = (p) => JSON.parse(fs.readFileSync(path.join(SITE, p), 'utf8'));
const data = read('data/memes.json');
// 运行时一样：拼音表、脏话词表也载入（谐音、profane 都要测）
const hasPy = fs.existsSync(path.join(SITE, 'data/pinyin_map.json')) && M.loadPinyin(read('data/pinyin_map.json'));
const hasPf = fs.existsSync(path.join(SITE, 'data/profanity.json')) && M.loadProfanity(read('data/profanity.json'));
const TESTS = fs.existsSync(path.join(__dirname, 'memes_tests.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'memes_tests.json'), 'utf8')) : {};
const errors = [], warns = [], infos = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m), info = (m) => infos.push(m);
const list = data.entries || [];
const VERBOSE = process.argv.includes('-v');

// ---- 1. structure
const seen = new Set();
for (const e of list) {
  const at = e.id || '(no id)';
  if (!e.id) err(`entry without id: ${JSON.stringify(e).slice(0, 60)}`);
  if (seen.has(e.id)) err(`duplicate id ${e.id}`); seen.add(e.id);
  if (!['meme', 'chuan', 'slang'].includes(e.kind)) err(`${at}: kind must be meme|chuan|slang`);
  if (!e.since || !/^(19|20)\d\d(-\d\d)?$/.test(String(e.since))) err(`${at}: since should be YYYY or YYYY-MM`);
  if (!e.name) err(`${at}: no name`);
  if (!e.note || /\n/.test(e.note)) err(`${at}: note must be one line`);
  else if ([...e.note].length > 80) warn(`${at}: note ${[...e.note].length} chars, judge sees the first 80`);
  if (!(e.samples || []).length) err(`${at}: no samples`);
  for (const k of ['samples', 'chain']) for (const s of e[k] || []) if ([...String(s)].length > 24) err(`${at}: ${k} longer than 24: ${s}`);
  for (const f of e.fuzzy || []) if (!(e.samples || []).includes(f)) err(`${at}: fuzzy "${f}" is not in samples`);
  for (const r of e.regex || []) { try { new RegExp(r, 'iu'); } catch (x) { err(`${at}: regex does not compile: ${r} (${x.message})`); } }
  if (!(e.exact || []).length && !(e.contains || []).length && !(e.regex || []).length) err(`${at}: no exact/contains/regex`);
  for (const w of e.contains || []) {
    const n = M.norm(w);
    if (n.length < 2) err(`${at}: contains "${w}" normalises to <2 chars (dropped at runtime) — put it in exact`);
  }
}

// ---- 2. samples
const all = M.compile(data);
M.load(data); M.forget();   // M.wouldAsk / M.match read the loaded list; forget: nobody has just played a meme
const byId = new Map(all.map((c) => [c.id, c]));
let sampleN = 0, fuzzyN = 0, fuzzyPy = 0;
for (const e of list) {
  const own = byId.get(e.id); if (!own) continue;
  const fz = new Set(e.fuzzy || []);
  for (const s of e.samples || []) {
    const hitOwn = M.matchIn(s, [own], { py: false });
    const first = M.matchIn(s, all);
    if (fz.has(s)) {
      fuzzyN++;
      if (hitOwn) err(`${e.id}: fuzzy sample "${s}" already matches by rule — take it out of fuzzy`);
      else if (M.matchIn(s, [own])) fuzzyPy++;
      else if (first) info(`${e.id}: fuzzy "${s}" is caught by another entry (${first.id})`);
      continue;
    }
    sampleN++;
    if (!hitOwn) err(`${e.id}: sample "${s}" does not match its own entry`);
    else if (first && first.id !== e.id) info(`${e.id}: sample "${s}" hits ${first.id} first (entry order)`);
  }
}

// ---- 3. false positives
const corpus = [];
function walk(x, src) {
  if (typeof x === 'string') { if (/[一-鿿A-Za-z0-9]/.test(x) && x.length >= 1) corpus.push({ src, t: x }); }
  else if (Array.isArray(x)) x.forEach((y) => walk(y, src));
  else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) { if (k === '_note' || k === '_about') continue; walk(y, src); }
}
const IDLIKE = /^[a-z0-9_./-]+$/i;                       // keys, ids, file names: not chat
walk(read('data/chat/chatter.json'), 'chatter');
walk(read('data/beats.json'), 'beats');
walk(read('data/her.json'), 'her');
walk(read('data/qa.json'), 'qa');
for (const m of read('data/members.json')) { if (m.first) corpus.push({ src: 'members.first', t: m.first }); if (m.last) corpus.push({ src: 'members.last', t: m.last }); }
const negs = read('data/meme_negatives.json');
for (const t of negs) corpus.push({ src: 'negatives', t });
let fp = 0, asked = 0, guessHit = 0, scanned = 0, siteHits = 0, slangHits = 0, pfMild = 0, pfHard = 0;
const seenT = new Set();
const allNS = all.filter((c) => c.kind !== 'slang');
const times = [];
for (const { src, t } of corpus) {
  if (src !== 'negatives' && IDLIKE.test(t) && !/^\d+$/.test(t)) continue;
  scanned++;
  const t0 = process.hrtime.bigint();
  const h = M.matchIn(t, all);
  const pr = hasPf ? M.profane(t) : null;
  if (!h) M.scoreLocal(t, {}, all);
  times.push(Number(process.hrtime.bigint() - t0) / 1e6);
  if (src !== 'negatives') { if (h) { siteHits++; info(`site line uses a meme [${src}] "${t}" → ${h.id}`); } continue; }
  if (pr && pr.hit) { if (pr.mild) pfMild++; else { pfHard++; err(`profanity false positive [negatives] "${t}" → ${pr.category}:${pr.word}`); } }
  const hn = h && h.kind === 'slang' ? M.matchIn(t, allNS) : h;
  if (h && h.kind === 'slang' && !hn) slangHits++;
  if (hn) { fp++; err(`false positive [${src}] "${t}" → ${hn.id}${hn.via ? ' (' + hn.via + ')' : ''}`); continue; }
  if (h) continue;
  if (src === 'negatives' && !seenT.has(t)) {
    seenT.add(t);
    const r = M.scoreLocal(t, {}, all);
    if (r.decide === 'hit') { guessHit++; err(`guess would hit [negatives] "${t}" → ${r.hit.id} (${r.via})`); }
    else if (M.wouldAsk(t, {})) asked++;   // the same decision guess() makes, the ≤4-character guard included
  }
}

// ---- 4. jabs
const BAD_JAB = /[～~"'“”‘’「」『』《》〈〉]/;
for (const e of list) {
  const keys = [...(e.exact || []), ...(e.contains || [])].map(M.norm);
  const jabs = e.jab || [];
  if (jabs.length > 3) warn(`${e.id}: more than 3 jabs`);
  for (const j of jabs) {
    const L = [...j.replace(/\s/g, '')].length;
    if (L < 3 || L > 8) err(`${e.id}: jab "${j}" is ${L} chars (3–8)`);
    if (BAD_JAB.test(j)) err(`${e.id}: jab "${j}" has ～ / quotes / 书名号`);
    if (/[。.]$/.test(j)) err(`${e.id}: jab "${j}" ends with a full stop`);
    const n = M.norm(j);
    for (let i = 0; i + 2 <= n.length; i++) { const bg = n.slice(i, i + 2); if (keys.some((k) => k.includes(bg))) { err(`${e.id}: jab "${j}" reuses the meme's words (${bg})`); break; } }
  }
}

// ---- 5. must-hit: lines players typed (or the team named) that have to be caught by rule
const MUST = ['你充 q 币吗', '你充Q币么', '我不是针对谁', '我不是针对谁，我是说在座的各位都是垃圾', '蓝瘦香菇', '洪荒之力',
  '雨女无瓜', '真香', '我太南了', '奥利给', '皮皮虾我们走', '我想静静', '雾建国是谁啊', '扎啤吧', '雷霆, 舒嫩'];
const missed = MUST.filter((t) => !M.matchIn(t, all));
for (const t of missed) err(`must-hit line not caught: "${t}"`);
// same normalized key in two entries: the later one never wins it
const owner = new Map(); let dupKeys = 0;
for (const e of list) for (const w of [...(e.exact || []), ...(e.contains || [])]) {
  const n = M.norm(w); const o = owner.get(n);
  if (o && o !== e.id) { dupKeys++; info(`key "${n}" in ${o} and ${e.id}`); } else owner.set(n, e.id);
}

// ---- 6. homophone / abbreviation / profanity test sets (tools/content/memes_tests.json)
const T = { hpos: 0, hpy: 0, hneg: 0, apos: 0, aneg: 0, ppos: 0, pneg: 0, pmild: 0, short: 0, lpos: 0, lneg: 0 };
const hs = TESTS.homophone || {}, ab = TESTS.abbrev || {}, pf = TESTS.profanity || {};
if (hasPy) {
  for (const t of hs.pos || []) { const h = M.matchIn(t, all); if (!h) err(`homophone not caught: "${t}"`); else { T.hpos++; if (h.via) T.hpy++; } }
  for (const t of hs.neg || []) { const h = M.matchIn(t, allNS); if (h) err(`homophone false positive: "${t}" → ${h.id} (${h.via || 'rule'})`); else T.hneg++; }
}
for (const t of ab.pos || []) { const h = M.matchIn(t, all); if (!h) err(`abbreviation/number not caught: "${t}"`); else T.apos++; }
for (const t of ab.neg || []) { const h = M.matchIn(t, all); if (h) err(`abbreviation/number false positive: "${t}" → ${h.id}`); else T.aneg++; }
if (hasPf) {
  for (const [t, cat] of pf.pos || []) { const r = M.profane(t); if (!r.hit) err(`profanity not caught: "${t}" (${cat})`); else if (r.category !== cat) warn(`profanity "${t}": ${r.category} (expected ${cat})`); else T.ppos++; }
  for (const t of pf.neg || []) { const r = M.profane(t); if (r.hit) err(`profanity false positive: "${t}" → ${r.category}:${r.word}`); else T.pneg++; }
  for (const t of pf.mild || []) { const r = M.profane(t); if (!r.hit || !r.mild) err(`should be mild: "${t}" → ${r.hit ? r.category : 'none'}`); else T.pmild++; }
}
// ---- 6a. 烂梗 the director counts (M.match = its default: everyday slang skipped) and the literal uses of the same characters
const ln = TESTS.lan || {};
for (const t of ln.pos || []) { const h = M.match(t); if (!h) err(`烂梗 not counted by M.match: "${t}"`); else T.lpos++; }
for (const t of ln.neg || []) { const h = M.match(t); if (h) err(`literal use counted as 烂梗: "${t}" → ${h.id}`); else T.lneg++; }
// ---- 6b. short ordinary messages (test lines like 第一条, 好的, 晚安): no match, no local hit, and nothing offered to memecheck
const sh = TESTS.short || [];
for (const t of sh) {
  const h = M.match(t), r = M.scoreLocal(t, {}), w = M.wouldAsk(t, {});
  if (h) err(`short ordinary line matched: "${t}" → ${h.id}`);
  else if (r.decide === 'hit') err(`short ordinary line: guess would hit "${t}" → ${r.hit.id}`);
  else if (w) err(`short ordinary line offered to memecheck: "${t}" → ${w.join(',')}`);
  else T.short++;
}
times.sort((x, y) => x - y);
const pct = (q) => (times.length ? times[Math.min(times.length - 1, Math.floor(q * times.length))] : 0).toFixed(2);

// ---- 7. two-character contains: list for review
const two = [];
for (const e of list) for (const w of e.contains || []) { const n = M.norm(w); if (n.length === 2) two.push(`${n}(${e.id})`); }

// ---- report
const kinds = list.reduce((a, e) => ((a[e.kind] = (a[e.kind] || 0) + 1), a), {});
console.log(`memes.json ${data.version || ''}: ${list.length} entries (meme ${kinds.meme || 0}, chuan ${kinds.chuan || 0}), ` +
  `${list.reduce((a, e) => a + (e.regex || []).length, 0)} regex, ${list.reduce((a, e) => a + (e.chain || []).length, 0)} chain lines`);
console.log(`samples: ${sampleN} rule samples checked, ${fuzzyN} fuzzy-only samples (${fuzzyPy} of them now caught by pinyin)`);
console.log(`player negatives: ${negs.length} lines → ${fp} meme/chuan hits (errors), ${slangHits} everyday-slang hits (allowed); profanity: ${pfHard} hard hits (errors), ${pfMild} mild`);
console.log(`site's own lines (chatter/beats/her/qa/members): ${scanned - negs.length} → ${siteHits} use a meme (allowed: regulars and she may; -v lists them)`);
console.log(`pinyin map ${hasPy ? 'loaded' : 'MISSING'}, profanity list ${hasPf ? 'loaded' : 'MISSING'}`);
console.log(`homophone set: ${T.hpos}/${(hs.pos || []).length} caught (${T.hpy} via pinyin), ${T.hneg}/${(hs.neg || []).length} sincere twins left alone`);
console.log(`abbreviation/number set: ${T.apos}/${(ab.pos || []).length} caught, ${T.aneg}/${(ab.neg || []).length} ordinary lines left alone`);
console.log(`profanity set: ${T.ppos}/${(pf.pos || []).length} caught with the right category, ${T.pneg}/${(pf.neg || []).length} sincere lines clean, ${T.pmild}/${(pf.mild || []).length} mild`);
console.log(`time per message (match + profane + guess scoring), ${times.length} lines: p50 ${pct(0.5)} ms, p95 ${pct(0.95)} ms, max ${pct(1)} ms`);
console.log(`烂梗 set (M.match, as the director sees it): ${T.lpos}/${(ln.pos || []).length} counted, ${T.lneg}/${(ln.neg || []).length} literal uses left alone`);
console.log(`short ordinary lines: ${T.short}/${sh.length} left alone (no match, no local hit, nothing sent to memecheck)`);
console.log(`guess on negatives: ${guessHit} local 'hit' (errors), ${asked} would go to the judge (memecheck)`);
console.log(`two-character contains (review, ${two.length}): ${VERBOSE || two.length <= 40 ? two.join(' ') : two.slice(0, 40).join(' ') + ' … (-v for all)'}`);
console.log(`must-hit lines: ${MUST.length - missed.length}/${MUST.length} caught; ${infos.length} info notes (sample caught by an earlier entry, shared keys: ${dupKeys})${VERBOSE ? '' : ' — run with -v to list'}`);
if (VERBOSE) for (const m of infos) console.log('INFO ' + m);
for (const m of warns) console.log('WARN ' + m);
for (const m of errors) console.log('ERROR ' + m);
console.log(`errors: ${errors.length} warnings: ${warns.length}`);
process.exit(errors.length ? 1 : 0);
