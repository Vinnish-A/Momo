// 本地梗百科：认出玩家在玩梗，给后端和模型当输入，不在前端演任何「接梗」。
// M.learn：后端认出的新梗（server/memelearn.py），管理面板可收进本表
// 收「借来的话」：抽象梗、二创宇宙、引战口号、整句的名梗，以及烂梗（yyds、绝绝子、典孝急乐绷赢、麻了、绝了、破防……，标 lit:true =
// 只按字面认，不参与相似度猜测）。只有一小撮没有梗味的日常用语（点赞、早八、摸鱼、内卷、笑死、886、无语、离谱）标 kind:'slang'：
// 能认出来，但 M.match 不返回它们，导演不会当成玩梗去骂。
// 条目：{ id, name, kind: 'meme'|'chuan'|'slang', since, exact[], contains[], regex[], note }
// 另有：拼音表（data/pinyin_map.json，谐音 / 拼音输入）和脏话表（data/profanity.json，M.profane）
//   exact    规范化后整句等于它（单字、短词只放这里，免得误伤）
//   contains 规范化后包含它（至少两个汉字或四个字母，要是别处几乎不会出现的组合）
//   regex    对原句（小写、去首尾空白）测；写得越窄越好
//   note     团队备注：出处、什么时候火的。页面上不显示
(function (root) {
  'use strict';
  const M = { entries: [], ready: false, version: '' };
  // 规范化：全角半角（NFKC）、大小写、零宽字符、空格和标点符号都去掉；再把几组常见的异写合成一个（两边一起换，不会多撞）：
  // 嘛/么 → 吗，地/得 → 的，喽 → 咯。所以「你充 Ｑ 币么」=「你充q币吗」，「安静地做个美男子」=「安静的做个美男子」
  const VARIANT = { 嘛: '吗', 么: '吗', 地: '的', 得: '的', 喽: '咯' };
  function norm(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/[​-‏⁠﻿]/g, '')
      .replace(/[\s\p{P}\p{S}]/gu, '')
      .replace(/[嘛么地得喽]/g, (c) => VARIANT[c]);
  }
  // 同一套规范化，但记住每个留下来的字在原句里是第几个字：对上的那一截（span）按原样返回
  function normMap(s) {
    const src = [...String(s || '')], out = [], idx = [];
    src.forEach((c, i) => { const n = norm(c); for (const x of n) { out.push(x); idx.push(i); } });
    return { n: out.join(''), idx, src };
  }
  // 规范化后第 i 个字起、L 个字 → 原句里那一截（连同中间夹着的空格标点）
  function spanBack(m, i, L) {
    if (!m || i < 0 || L <= 0 || i + L > m.idx.length) return '';
    return m.src.slice(m.idx[i], m.idx[i + L - 1] + 1).join('').trim();
  }
  // 整句当 span：去掉头尾的标点和句尾语气词
  const wholeSpan = (t) => String(t || '').trim().replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, '').slice(0, 16);
  // 句尾语气词去掉再比 exact（只在剩下 3 个字以上时用：「急吗」不会撞上「急」）
  const TAIL = /[吗呢啊呀吧哦噢啦咯哈嘿诶]+$/u;
  const bare = (s) => { const b = s.replace(TAIL, ''); return b.length >= 3 ? b : null; };
  function compile(data) {
    const list = (data && data.entries) || [];
    const out = [];
    for (const e of list) {
      if (!e || !e.id) continue;
      const rx = [];
      for (const r of e.regex || []) { try { rx.push(new RegExp(r, 'iu')); } catch (x) { /* 坏的正则跳过 */ } }
      const exact = (e.exact || []).map(norm).filter(Boolean), contains = (e.contains || []).map(norm).filter((w) => w.length >= 2);
      const samples = (e.samples || []).map(String).filter(Boolean), chain = (e.chain || []).map(String).filter(Boolean);
      out.push({
        id: e.id, name: e.name || e.id, kind: e.kind === 'chuan' || e.kind === 'slang' ? e.kind : 'meme', lit: !!e.lit, q: !!e.q,   // lit：只按字面认（从日常用语里挑出来的烂梗，换一个字就是正常话）
        exact: new Set(exact), exactBare: new Set(exact.map(bare).filter(Boolean)), contains, rx,
        long: contains.filter((w) => w.length >= 8),   // 长台词：玩家只打了一半也认（见 match）
        strs: [...exact.map((s) => ({ s, k: 'exact' })), ...contains.map((s) => ({ s, k: 'contains' })),
          ...samples.map(norm).filter((s) => s.length >= 2).map((s) => ({ s, k: 'sample' })),
          ...chain.map(norm).filter((s) => s.length >= 2).map((s) => ({ s, k: 'chain' }))],
        chain: chain.map(norm).filter((s) => s.length >= 2),
        samplesRaw: samples.slice(0, 4), chainRaw: chain.slice(0, 3), note: String(e.note || '').slice(0, 80),
      });
    }
    return out;
  }
  // 半句：整句是某条长台词（规范化后 ≥8 字）的前一段或后一段，至少 6 个字、占到六成，而且里面至少两个不常见的字
  // （「二十一世纪什么最贵」→「二十一世纪什么最贵人才」；「我已经用了」「我感觉不太好」全是常用字，不算）。
  // 拼音表载入了就用它的 800 个最常用字来判断「不常见」（更严），没载入用上面那一小撮
  function rareN(s) { const R = PY.ready ? PY.rank : COMMON; let k = 0; for (const c of s) if (/[\u4e00-\u9fff]/.test(c) && !R.has(c)) k++; return k; }
  function partOf(n, e) {
    if (n.length < 6 || !e.long || !e.long.length) return false;
    return e.long.some((w) => w.length > n.length && n.length >= 0.6 * w.length && (w.startsWith(n) || w.endsWith(n))) && rareN(n) >= 2;
  }
  // ---------- 谐音：按拼音再对一遍（data/pinyin_map.json，build_pinyin.py 生成）----------
  // 雷霆嘎巴 → 雷亭嘎巴、滚木 → 棍木、操你妈 → 草泥马；玩家直接打拼音（leitinggaba、gunmu）也认。
  // 防误伤：玩家打的字里，凡是和梗字不一样的地方，相邻两个字是个真实词（w2：纸张≠智障、白吃≠白痴、老大≠牢大），
  // 或者两个都是最常用的字（太难≠太南、你吗≠你妈），就当他在正常说话
  const PY = { ch: null, rank: null, w2: null, ready: false };
  let IDX = new WeakMap();
  function loadPinyin(map) {
    if (!map || !map.py) return false;
    const ch = new Map();
    for (const [sy, cs] of Object.entries(map.py)) for (const c of cs) if (!ch.has(c)) ch.set(c, sy);
    const w2 = new Set(), W = String(map.w2 || '');
    for (let i = 0; i + 1 < W.length; i += 2) w2.add(W.slice(i, i + 2));
    PY.ch = ch; PY.rank = new Set(String(map.rank || '')); PY.w2 = w2; PY.ready = true; IDX = new WeakMap();
    return true;
  }
  // 模糊音：z/zh、c/ch、s/sh、n/l、an/ang、en/eng、in/ing 当成一样
  const fz = (y) => y.replace(/^([zcs])h/, '$1').replace(/^l/, 'n').replace(/([aei])ng$/, '$1n');
  const HANS = /^[一-鿿]+$/;
  function sylOf(s) { const o = []; for (const c of s) { const y = PY.ch.get(c); if (!y) return null; o.push(y); } return o; }
  const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  // 一份词表一个索引：音节对 → 以它开头的词。每句话只查自己有的音节对，不用逐条比
  function pyIndex(list) {
    let ix = IDX.get(list);
    if (ix && ix.n === list.length) return ix;
    ix = { n: list.length, exact: new Map(), bi: new Map(), fbi: new Map(), lat: new Map(), latLong: [] };
    for (const e of list) {
      const add = (k, mode) => {
        if (k.length < 2 || !HANS.test(k)) return;
        const sy = sylOf(k); if (!sy) return;
        const t = { e, k, sy, fs: sy.map(fz), mode };
        if (mode === 'exact') push(ix.exact, sy.join(' '), t);
        else { push(ix.bi, sy[0] + ' ' + sy[1], t); if (sy.length >= 3) push(ix.fbi, t.fs[0] + ' ' + t.fs[1], t); }
        const cat = sy.join('');
        if (cat.length >= 5) push(ix.lat, cat, t);
        if (mode === 'contains' && sy.length >= 3 && cat.length >= 8) ix.latLong.push([cat, t]);
      };
      for (const k of e.exact) add(k, 'exact');
      for (const k of e.contains) add(k, 'contains');
    }
    IDX.set(list, ix);
    return ix;
  }
  // 词表（w2）里没收、自习直播间里天天说的词
  const ROOM_W2 = new Set(['宿舍', '寝室', '图书', '自习', '考研', '复习', '作业', '期末', '室友', '草稿', '外卖', '台灯', '番茄', '错题', '实验', '报告', '高数', '线代', '概率', '刷题', '早八', '晚自']);
  const realW2 = (w) => PY.w2.has(w) || ROOM_W2.has(w);
  function sincereSpan(span, k) {
    // 两个字的词：换上去的字只要是最常用的字就不算（吗弹≠妈蛋、劳大≠牢大）；换成生僻一点的字才像故意的谐音（脑蚕、棍木）
    if (k.length === 2) for (let j = 0; j < 2; j++) if (span[j] !== k[j] && PY.rank.has(span[j])) return true;
    for (let j = 0; j + 1 < k.length; j++) {
      if (span[j] === k[j] && span[j + 1] === k[j + 1]) continue;
      if (PY.w2.has(span[j] + span[j + 1]) || (PY.rank.has(span[j]) && PY.rank.has(span[j + 1]))) return true;
    }
    return false;
  }
  // 在 n（规范化后的整句）里找同音的词：minFuzzy = 模糊音要几个音节以上才认（0 = 不用模糊音）
  // → { t, fuzzy } 或 null；all = true 时返回全部
  function pyFind(n, list, minFuzzy, all) {
    if (!PY.ready || n.length < 2) return all ? [] : null;
    const ix = pyIndex(list), out = [];
    if (/^[a-z]+$/.test(n)) {                                    // 直接打拼音
      if (n.length < 5) return all ? [] : null;
      const a = ix.lat.get(n); if (a) { if (!all) return { t: a[0], fuzzy: false }; a.forEach((t) => out.push({ t, fuzzy: false })); }
      for (const [cat, t] of ix.latLong) if (n.length > cat.length && n.includes(cat)) { if (!all) return { t, fuzzy: false }; out.push({ t, fuzzy: false }); }
      return all ? out : null;
    }
    const ch = [...n], sy = ch.map((c) => PY.ch.get(c) || null);
    if (sy.every(Boolean)) {
      const a = ix.exact.get(sy.join(' '));
      if (a) for (const t of a) if (n !== t.k && !sincereSpan(ch, t.k)) { if (!all) return { t, i: 0, L: ch.length, fuzzy: false }; out.push({ t, i: 0, L: ch.length, fuzzy: false }); }
    }
    const scan = (fuzzy) => {
      const S = fuzzy ? sy.map((y) => y && fz(y)) : sy, I = fuzzy ? ix.fbi : ix.bi;
      for (let i = 0; i + 1 < S.length; i++) {
        if (!S[i] || !S[i + 1]) continue;
        const a = I.get(S[i] + ' ' + S[i + 1]); if (!a) continue;
        for (const t of a) {
          const L = t.sy.length, T = fuzzy ? t.fs : t.sy;
          if (i + L > S.length || (fuzzy && L < minFuzzy && !all)) continue;
          let ok = true; for (let j = 2; j < L; j++) if (S[i + j] !== T[j]) { ok = false; break; }
          if (!ok) continue;
          const span = ch.slice(i, i + L);
          if (span.join('') === t.k || sincereSpan(span, t.k)) continue;
          // 两个字的谐音，边上的字和它连成一个真词：「回宿舍呀宿舍」的「呀宿」后面是「宿舍」，他在说宿舍，不是「犽宿」
          if (L === 2 && ((i + 2 < ch.length && realW2(ch[i + 1] + ch[i + 2])) || (i > 0 && realW2(ch[i - 1] + ch[i])))) continue;
          const r = { t, i, L, fuzzy: fuzzy && sy.slice(i, i + L).join(' ') !== t.sy.join(' ') };
          if (!all) return r; out.push(r);
        }
      }
      return null;
    };
    const r = scan(false); if (r) return r;
    if (minFuzzy || all) { const f = scan(true); if (f) return f; }
    return all ? out : null;
  }
  // → { id, name, kind, via? } 或 null。opts.py === false：只用字面规则（校验用）
  function match(text, entries, opts) {
    const list = entries || M.entries;
    if (!list.length) return null;
    const raw = String(text || '').trim().toLowerCase();
    const n = norm(text);
    if (!n) return null;
    const nb = bare(n);
    for (const e of list) {
      let span = null;
      if (e.exact.has(n) || (nb && e.exactBare && e.exactBare.has(nb)) || partOf(n, e)) span = wholeSpan(text);
      else {
        const w = e.contains.find((x) => n.includes(x));
        if (w) { const m = normMap(text); span = spanBack(m, m.n.indexOf(w), w.length) || w; }
        else {
          const r = e.rx.find((x) => x.test(raw));
          if (r) { const mm = raw.match(r); span = mm && mm[0].trim() ? String(text).trim().slice(mm.index, mm.index + mm[0].length).trim() : wholeSpan(text); }
        }
      }
      if (span != null) return { id: e.id, name: e.name, kind: e.kind, span: span || wholeSpan(text), q: !!e.q };
    }
    if (PY.ready && !(opts && opts.py === false) && n.length <= 40) {
      const h = pyFind(n, list, 5, false);                       // 同音直接认；模糊音只认 5 个音节以上的长词
      if (h) {
        const e = h.t.e, m = h.i !== undefined ? normMap(text) : null;
        return { id: e.id, name: e.name, kind: e.kind, via: h.fuzzy ? 'pinyin~' : 'pinyin', span: (m && spanBack(m, h.i, h.L)) || wholeSpan(text), q: !!e.q };
      }
    }
    return null;
  }
  // 最常用的字：拼音表没载入时拿它判断「不常见」
  const COMMON = new Set([...'的一是不了人我在有他这中大来上个们到说国和地也子时道出而要于就下得可你年生自会那后能对着事其里所去行过家十用发天如然作方成者多日都三小二无同么经法当起与好看学进种将还分此心前面又定见只主没公从吗呢吧啊哦嗯呀啦哈谁啥怎样点些今明昨想知真太很最再才刚已被把给让跟或嘛咋咱您她它题写做吃喝睡玩走等问回打开关买卖叫听写读想找换完']);

  // ---------- 脏话（data/profanity.json）：WW.memes.profane(text) → { hit, category, word, mild } ----------
  // 看整句（不截断）。category：sexual 黄 / mom 骂妈 / insult 骂人 / curse 爆粗 / mild 口头禅（卧槽、我靠、草——游戏自己决定理不理）
  // 规范化同梗百科（全半角、大小写、空格标点去掉：「傻 逼」「s.b」都一样）；
  //   words  规范化后包含它就算，除非这一处落在 not 里的正常词里面（草稿、操场、比较……）
  //   latin  字母缩写（sb、cnm、nmsl）：必须是单独的一串字母（usb、want 不算），可以重复（sbsb）
  //   exact  整句就是它（滚、靠、我去）
  //   regex  对原句（小写）测
  //   pinyin 同音写法也算（煞笔、草泥马），防误伤规则同梗百科的谐音
  const PF = { groups: [], ready: false };
  const SEV = { sexual: 5, mom: 4, insult: 3, curse: 2, mild: 1 };
  function loadProfanity(data) {
    if (!data || !data.groups) return false;
    const gnot = (data.not || []).map(norm).filter(Boolean);
    PF.groups = data.groups.map((g) => {
      const not = gnot.concat((g.not || []).map(norm).filter(Boolean));
      const words = [...new Set([...(g.words || []), ...(g.pinyin || [])].map(norm).filter((w) => w.length >= 1))];   // pinyin 里的词原样写出来也算
      const rx = []; for (const r of g.regex || []) { try { rx.push(new RegExp(r, 'iu')); } catch (x) { /* 坏的跳过 */ } }
      return {
        category: g.category, words, rx, not,
        exact: new Set((g.exact || []).map(norm).filter(Boolean)),
        latin: new Set((g.latin || []).map((w) => String(w).toLowerCase())),
        pinyin: { entries: (g.pinyin || []).map(norm).filter((w) => w.length >= 2 && HANS.test(w)).map((w) => ({ id: g.category, exact: new Set(), contains: [w], rx: [] })) },
      };
    }).sort((a, b) => (SEV[b.category] || 0) - (SEV[a.category] || 0));
    PF.ready = true;
    return true;
  }
  // 这一处（n 里 i 开始、len 个字）和某个正常词重叠了：草莓、操场、比较（傻比较好）……就不算
  function inSincere(n, i, len, not) {
    return not.some((nw) => { for (let o = n.indexOf(nw); o >= 0 && o < i + len; o = n.indexOf(nw, o + 1)) if (o + nw.length > i) return true; return false; });
  }
  function profane(text) {
    if (!PF.ready) throw new Error('profanity list not loaded');
    const raw = String(text || '').normalize('NFKC').toLowerCase().trim();
    const n = norm(text);
    if (!n) return { hit: false, category: null };
    const nb = bare(n);
    const runs = new Set([...(n.match(/[a-z]+/g) || []), ...(raw.match(/[a-z]+/g) || [])]);
    const res = (g, word) => ({ hit: true, category: g.category, word, mild: g.category === 'mild' });
    for (const g of PF.groups) {
      if (g.exact.has(n) || (nb && g.exact.has(nb))) return res(g, n);
      for (const w of g.words) for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + 1)) if (!inSincere(n, i, w.length, g.not)) return res(g, w);
      for (const r of runs) for (const w of g.latin) if (r === w || (r.length % w.length === 0 && r === w.repeat(r.length / w.length))) return res(g, w);
      for (const r of g.rx) {
        const m = raw.match(r); if (!m) continue;
        const w = norm(m[0]), i = w ? n.indexOf(w) : -1;
        if (i >= 0 && inSincere(n, i, w.length, g.not)) continue;
        return res(g, m[0].trim());
      }
      if (PY.ready && g.pinyin.entries.length) {
        const hs = pyFind(n, g.pinyin.entries, 0, true);
        for (const h of hs) if (!h.fuzzy && !(h.i !== undefined && inSincere(n, h.i, h.L, g.not))) return res(g, h.t.k);
      }
    }
    return { hit: false, category: null };
  }

  M.norm = norm;
  M.compile = compile;
  // ---------- 梗积累（后端 memelearn.py，GET /api/memes/learned）：后端认出的新梗，下次本地立刻认出来 ----------
  // 只拿梗本身 {k: 规范化的词, s: 写出来的样子, q: 问句}；2 个字的只按整句认，3 个字以上按包含认。都标 lit（不参与相似度猜）
  M.learn = function (items) {
    const keep = new Set(M.entries.filter((e) => !String(e.id).startsWith('L:')).map((e) => e.id));
    const have = new Set();
    for (const e of M.entries) for (const w of [...e.exact, ...e.contains]) have.add(w);
    const add = [];
    for (const it of items || []) {
      const k = norm(it && it.k); if (k.length < 2 || k.length > 12 || have.has(k)) continue;
      if (match(it.s || k, M.entries.filter((e) => keep.has(e.id)), { py: false })) continue;   // 梗百科本来就认得
      have.add(k);
      const two = k.length <= 2;
      add.push({ id: 'L:' + k, name: String(it.s || k).slice(0, 16), kind: 'meme', lit: true, q: !!it.q, learned: true,
        exact: new Set(two ? [k] : []), exactBare: new Set(), contains: two ? [] : [k], rx: [], long: [], strs: [], chain: [], samplesRaw: [String(it.s || k)], chainRaw: [], note: '' });
    }
    M.entries = M.entries.filter((e) => keep.has(e.id)).concat(add);
    return add.length;
  };
  M.loadLearned = function () {
    if (typeof module === 'object' || !root.fetch) return Promise.resolve(0);
    return root.fetch('./api/memes/learned', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.ok ? M.learn(j.items) : 0)).catch(() => 0);
  };
  // 给导演用：对上 kind:'slang'（我麻了、绝了、破防了这种日常网络用语）不算玩梗，返回 null，再看同一句里有没有真梗。
  // 要连日常用语一起认，传 { slang: true }；校验脚本和 chat.js 的「要不要联网查」用 matchIn（原样返回）
  let NS = { src: null, list: [] };
  const nonSlang = () => { if (NS.src !== M.entries) NS = { src: M.entries, list: M.entries.filter((e) => e.kind !== 'slang') }; return NS.list; };
  M.match = (text, opts) => {
    let h = match(text);
    if (h && h.kind === 'slang' && !(opts && opts.slang)) h = match(text, nonSlang());
    return h;
  };
  M.matchIn = match;
  M.loadPinyin = loadPinyin;
  M.loadProfanity = loadProfanity;
  M.profane = profane;
  M.pinyinReady = () => PY.ready;
  // 浏览器里：梗百科载入时顺手把拼音表、脏话词表也拿来（导演只传 memes.json）。node 里（校验脚本）自己调 loadPinyin / loadProfanity
  M.load = function (data) {
    M.entries = compile(data); M.version = (data && data.version) || ''; M.ready = true;
    if (typeof module !== 'object' && root.fetch) {
      if (!PY.ready) root.fetch('data/pinyin_map.json').then((r) => r.json()).then(loadPinyin).catch(() => {});
      if (!PF.ready) root.fetch('data/profanity.json').then((r) => r.json()).then(loadProfanity).catch(() => {});
      M.loadLearned();
    }
    return M.entries.length;
  };
  if (typeof module === 'object' && module.exports) module.exports = M;
  else (root.WW = root.WW || {}).memes = M;
})(typeof window !== 'undefined' ? window : globalThis);
