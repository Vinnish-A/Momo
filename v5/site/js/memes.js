// 本地梗百科：玩家的话先在这里匹配（data/memes.json），对上了就按「玩梗」处理，不交给模型去猜。
// 对上以后怎么演：js/xiyan.js（戏言成谶 / 学舌，docs/v5-lore.md §8）。M.learn：后端学会的梗（server/memelearn.py），管理面板可收进本表
// 收「借来的话」：抽象梗、二创宇宙、引战口号、整句的名梗，以及烂梗（yyds、绝绝子、典孝急乐绷赢、麻了、绝了、破防……，标 lit:true =
// 只按字面认，不参与相似度猜测）。只有一小撮没有梗味的日常用语（点赞、早八、摸鱼、内卷、笑死、886、无语、离谱）标 kind:'slang'：
// 能认出来，但 M.match 不返回它们，导演不会当成玩梗去骂。
// 条目：{ id, name, kind: 'meme'|'chuan'|'slang', since, exact[], contains[], regex[], jab[], note }
// 另有：拼音表（data/pinyin_map.json，谐音 / 拼音输入）和脏话表（data/profanity.json，M.profane）
//   exact    规范化后整句等于它（单字、短词只放这里，免得误伤）
//   contains 规范化后包含它（至少两个汉字或四个字母，要是别处几乎不会出现的组合）
//   regex    对原句（小写、去首尾空白）测；写得越窄越好
//   jab      常驻观众认出这个梗时的一句（可选，没有就用通用的骂串子）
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
  // 同一套规范化，但记住每个留下来的字在原句里是第几个字：对上的那一截（span）要原样写出来（戏言成谶，v5-lore §8）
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
        id: e.id, name: e.name || e.id, kind: e.kind === 'chuan' || e.kind === 'slang' ? e.kind : 'meme', jab: e.jab || [], lit: !!e.lit, q: !!e.q,   // lit：只按字面认（从日常用语里挑出来的烂梗，换一个字就是正常话）
        exact: new Set(exact), exactBare: new Set(exact.map(bare).filter(Boolean)), contains, rx,
        long: contains.filter((w) => w.length >= 8),   // 长台词：玩家只打了一半也认（见 match）
        // guess 用：所有能拿来比的字串（规范化后），和发给后端的原样例句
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
  // → { t, fuzzy } 或 null；all = true 时返回全部（给 guess 当候选）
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
  // → { id, name, kind, jab, via? } 或 null。opts.py === false：只用字面规则（校验用）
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
      if (span != null) return { id: e.id, name: e.name, kind: e.kind, jab: e.jab, span: span || wholeSpan(text), q: !!e.q };
    }
    if (PY.ready && !(opts && opts.py === false) && n.length <= 40) {
      const h = pyFind(n, list, 5, false);                       // 同音直接认；模糊音只认 5 个音节以上的长词
      if (h) {
        const e = h.t.e, m = h.i !== undefined ? normMap(text) : null;
        return { id: e.id, name: e.name, kind: e.kind, jab: e.jab, via: h.fuzzy ? 'pinyin~' : 'pinyin', span: (m && spanBack(m, h.i, h.L)) || wholeSpan(text), q: !!e.q };
      }
    }
    return null;
  }
  // ---------- guess：没精确对上的时候，猜是不是变体（雾建国 ↔ 灭建国）或者在接梗 ----------
  // 先在本地打分，不联网：像得很就直接认（fuzzy / context）；有点像、刚有人玩过梗、或者像在接梗，才把最像的 5 条
  // 发给后端判一下（kind 'memecheck'，最多 2.2 秒）；都不像就 null，不发请求。长的、正经的句子直接放过
  const COMMON = new Set([...'的一是不了人我在有他这中大来上个们到说国和地也子时道出而要于就下得可你年生自会那后能对着事其里所去行过家十用发天如然作方成者多日都三小二无同么经法当起与好看学进种将还分此心前面又定见只主没公从吗呢吧啊哦嗯呀啦哈谁啥怎样点些今明昨想知真太很最再才刚已被把给让跟或嘛咋咱您她它题写做吃喝睡玩走等问回打开关买卖叫听写读想找换完']);
  const STOP_WORDS = new Set(['主播', '寞寞', '雾雾', '直播', '弹幕', '宿舍', '考研', '学习', '写题', '自习', '室友', '作业', '老师', '同学', '名字', '时候', '东西', '问题', '感觉', '朋友', '喜欢', '觉得', '已经', '因为', '所以', '但是', '哈哈', '嘿嘿', '呜呜']);
  const RECENT = [];                     // 直播间里刚出现过的梗（谁发的都算）{id, at}
  const GAP = 90000;
  function noteHit(id, text) {
    const key = norm(text || ''), now = Date.now();
    if (key && RECENT.some((r) => r.id === id && r.key === key && now - r.at < GAP)) return;   // 同一句（页面记过、导演又带来）只算一次
    RECENT.push({ id, at: now, key }); while (RECENT.length > 12) RECENT.shift();
  }
  function bigr(s) { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; }
  function dice(a, b) {
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    const A = bigr(a), B = bigr(b); let n = 0; for (const x of A) if (B.has(x)) n++;
    return (2 * n) / (A.size + B.size);
  }
  let SIX = new WeakMap();
  function strIndex(list) {
    let ix = SIX.get(list);
    if (ix && ix.n === list.length) return ix;
    ix = { n: list.length, map: new Map() };
    list.forEach((e, ei) => {
      if (e.kind === 'slang' || e.lit) return;
      e.strs.forEach((st, si) => { if (si > 4095) return; for (const ch of new Set(st.s)) { if (COMMON.has(ch)) continue; let a = ix.map.get(ch); if (!a) ix.map.set(ch, a = []); a.push((ei << 12) | si); } });
    });
    SIX.set(list, ix);
    return ix;
  }
  function diceB(a, A, b, B) {
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    let n = 0; for (const x of A) if (B.has(x)) n++;
    return (2 * n) / (A.size + B.size);
  }
  const rare = (c) => /[一-鿿]/.test(c) && !COMMON.has(c);
  // 等长换字：文本里有一段和 s 一样长、只差一个字（s 至少 3 个字）→ { strong }：换的是「雾」，或者没换的字里至少两个不常见
  function subst(n, s) {
    if (s.length < 3 || n.length < s.length || !HANS.test(s)) return null;    // 只比汉字：siu ↔ sin、dab ↔ dax 这种字母碰巧差一个不算
    let out = null;
    for (let i = 0; i + s.length <= n.length; i++) {
      let diff = 0, at = -1;
      for (let j = 0; j < s.length && diff <= 1; j++) if (n[i + j] !== s[j]) { diff++; at = j; }
      if (diff === 1) {
        const same = [...s].filter((c, j) => j !== at);
        // 3 个字的梗换掉一个字，剩下两个字常常就是个普通词（扎啤吧→扎啤好喝吗、鸡排哥→鸡排好吃）：只有换成「雾」才算数，别的交给后端判
        const strong = n[i + at] === '雾' || (s.length >= 4 && same.filter(rare).length >= 2);
        if (strong) return { strong };
        // 换掉的字和换上的字都是最常用的那一小撮（体→传、养→吃、了→万）：多半是一句正常话恰好挨着梗里的两个字，不问
        const R = PY.ready ? PY.rank : COMMON;
        if (R.has(n[i + at]) && R.has(s[at])) continue;
        out = { strong: false };
      }
    }
    return out;
  }
  // 有没有它的一个特别的片段（3 字以上至少两个不常见字；或者 2 个都不常见的字，只从 exact/contains 里取）
  function fragment(n, s, k) {
    for (let L = Math.min(5, s.length); L >= 2; L--) {
      for (let i = 0; i + L <= s.length; i++) {
        const f = s.slice(i, i + L);
        if (STOP_WORDS.has(f) || !n.includes(f)) continue;
        const r = [...f].filter(rare).length;
        if ((L >= 3 && r >= 2) || (L === 2 && r === 2 && (k === 'exact' || k === 'contains'))) return true;
      }
    }
    return false;
  }
  // 纯本地，不联网：→ { decide: 'hit'|'ask'|'none', hit?, via?, cands: [{e, score}] }
  function scoreLocal(text, ctx = {}, entries) {
    const list = entries || M.entries, n = norm(String(text || '').replace(/@\S+\s*/g, ''));   // @谁 不算话的内容
    if (!list.length || n.length < 2) return { decide: 'none', cands: [] };
    const now = Date.now();
    for (const r of (ctx.recent || [])) { if (r && !r.self) { const h = match(r.text, list); if (h) noteHit(h.id, r.text); } }   // 最近 8 条里别人刚刷的
    const recentAt = new Map(), bare = new Map();                 // 梗 id → 最近一次出现（毫秒前）；bare：还能凭「刚出现」问一次的那条
    for (const r of RECENT) if (now - r.at < GAP) { recentAt.set(r.id, now - r.at); if (!r.used) bare.set(r.id, r); }
    // (b) 他上一句 + 这一句连起来就是梗
    const prev = (ctx.prev || []).slice(-1)[0];
    // 回答问题的话（点快捷回复、答「宿舍还是家里」）不猜梗
    if (ctx.answer) return { decide: 'none', cands: [] };
    // 两句各自都不是梗，连起来才是（「专是专」+「本是本」）。只按字面认，不用谐音：
    // 「雾雾在写哪一套呀」+「宿舍」接起来「呀宿」读着像「亚索」，被当成玩梗（blind3：点「宿舍」得了一句「梗小鬼退散」）
    if (prev && !match(prev, list) && !match(text, list)) {
      const h = match(String(prev) + String(text), list, { py: false });
      if (h && !match(String(prev), list, { py: false }) && h.kind !== 'slang') return { decide: 'hit', hit: h, via: 'context', cands: [] };
    }
    if (n.length > 24) return { decide: 'none', cands: [] };        // 长句、正经话：放过
    const scored = [];
    const nset = new Set(n);
    // 先粗筛：每种信号（相似、换字、片段、接梗）都要求和这一句至少有两个字对得上，对不上的字串直接跳过（梗百科上千条时省下大半时间）
    // 至少两个字对得上，而且其中至少一个不是最常用的那一小撮字（只靠「我」「了」「是」对上的不算沾边）
    const touch = (s) => { let c = 0, r = false; for (const ch of s) if (nset.has(ch)) { c++; if (!COMMON.has(ch)) r = true; if (c >= 2 && r) return true; } return false; };
    const nbi = bigr(n), nbs = n.replace(TAIL, "") || null;
    const keyNear = (e) => {
      if (!e.keyBi) { e.keyBi = new Set(); for (const w of [...e.exact, ...e.contains]) for (const b of bigr(w)) e.keyBi.add(b); }
      for (const b of nbi) if (e.keyBi.has(b)) return true;
      return false;
    };
    // 倒排索引：只看和这句话有共同「不常用字」的字串（梗百科近两千条，逐条扫太慢），外加刚出现过的梗
    const six = strIndex(list), cand = new Map();
    for (const ch of nset) { const a = six.map.get(ch); if (a) for (const v of a) { const ei = v >> 12; let c = cand.get(ei); if (!c) cand.set(ei, c = []); c.push(v & 4095); } }
    const order = [...cand.keys()];
    if (recentAt.size) list.forEach((e, ei) => { if (recentAt.has(e.id) && !cand.has(ei)) order.push(ei); });
    order.sort((a, b) => a - b);
    for (const ei of order) {
      const e = list[ei];
      if (e.kind === 'slang' || e.lit) continue;                   // 日常网络用语、lit 烂梗只按字面认：「我麻了」「太绝了」这种三个字的词，换一个字就是正常话
      let score = 0, strong = false, ctxHit = false, why = '';
      const up = (v, w) => { if (v > score) { score = v; why = w; } };
      for (const si of new Set(cand.get(ei) || [])) {
        const st = e.strs[si], { s, k } = st;
        if (!touch(s)) continue;
        // 样例句、下半句常带着普通的话（我在宿舍葛优瘫、今天星期四v我50）：只有和这条梗的关键词也沾边，相似度才算数
        // 这句话整个是原句的一截（安全第一 ⊂ 安全第一条、第一条、这是什么）：那多半是正常话，交给下面的「片段」规则（要有人刚玩过才问）
        const part = s.includes(n) || (nbs && s.includes(nbs));
        const d = part ? 0 : (k === 'exact' || k === 'contains' || keyNear(e)) ? diceB(n, nbi, s, st.bi || (st.bi = bigr(s))) : 0;
        if (n.length >= 5 && d >= 0.8) strong = true;             // 四个字以内太容易碰上，不直接算命中
        if (d >= 0.6) up(d, 'dice:' + s); else if (d >= 0.5) up(0.35, 'dice:' + s);   // 0.5 多半是两三个字碰巧一样（你好 ↔ 你好蒸蚌）
        if ((k === 'sample' || k === 'chain') && s.length >= 4 && n.includes(s)) { strong = true; ctxHit = ctxHit || k === 'chain'; }
        const sb = k !== 'chain' && !(nbs && s.includes(nbs)) ? subst(n, s) : null;   // 安全第一嘛：去掉语气词是「安全第一」，原句的一截，不算换字
        if (sb) { if (sb.strong) strong = true; up(0.6, 'subst:' + s); }
        if (fragment(n, s, k)) up(0.35, 'frag:' + s);          // 片段单独不算（加油、星期四、北京这种词太常见），配上「刚有人玩过」才问
        if (k === 'chain' && d >= 0.4 && recentAt.has(e.id)) { up(0.5, 'chain:' + s); ctxHit = true; }   // 像下半句：得是刚有人刷过上半句
        if (k === 'chain' && n === s && recentAt.has(e.id)) { strong = true; ctxHit = true; }   // (c) 刚有人刷了这个梗，他原样接下一句
      }
      // (a) 刚有人玩过这个梗：这句和它沾点边，或者 30 秒内的一句很短的话，才可能是在接梗（不然梗一出现，接下来每句都要等判定）
      const ago = recentAt.get(e.id);
      // 光凭「刚出现」（不沾边）只问一次：梗出现后他紧跟着的那一句
      const bareOk = bare.has(e.id) && n.length <= 8 && ago < 30000;
      const near = ago !== undefined && n.length <= 12 && (score >= 0.35 || bareOk);
      if (near && score < 0.35) bare.get(e.id).used = true;
      if (near && score < 0.45) { score = 0.45; why = 'recent'; }
      if (strong) return { decide: 'hit', hit: { id: e.id, name: e.name, kind: e.kind, jab: e.jab }, via: ctxHit ? 'context' : 'fuzzy', cands: [] };
      if (score > 0) scored.push({ e, score, ctx: ctxHit || near, why });
    }
    // 模糊音对上的短词（3–4 个音节，不够直接认）：当候选，交给后端判
    for (const { t } of pyFind(n, list, 0, true)) if (t.e.kind !== 'slang' && !t.e.lit && !scored.some((c) => c.e === t.e)) scored.push({ e: t.e, score: 0.5, ctx: false, why: 'pinyin:' + t.k });
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 5);
    const ask = top.length && (top[0].score >= 0.5 || top.some((c) => c.ctx && c.score >= 0.35));
    return { decide: ask ? 'ask' : 'none', cands: top };
  }
  const CACHE = new Map();
  M.stats = { guesses: 0, asked: 0, hits: 0 };
  function askable(text, r) {
    const nt = norm(text);
    return !([...nt].length <= 4 && !r.cands.some((c) => c.ctx || (c.e.samplesRaw || []).concat(c.e.chainRaw || [], [c.e.name]).some((x) => norm(x) === nt)));
  }
  // 校验用：这句话会不会被拿去问模型（返回会给模型的候选，或 null）。和 guess 走同一套判断，但不联网
  function wouldAsk(text, ctx = {}) {
    const r = scoreLocal(text, ctx);
    return r.decide === 'ask' && askable(text, r) ? r.cands.map((c) => c.e.id) : null;
  }
  async function guess(text, ctx = {}) {
    M.stats.guesses++;
    const r = scoreLocal(text, ctx);
    if (r.decide === 'hit') { M.stats.hits++; noteHit(r.hit.id, text); return Object.assign({ conf: 0.9, via: r.via }, r.hit); }
    if (r.decide !== 'ask' || !root.WW?.api?.turn) return null;
    // 很短的一句（四个字以内）只是和某个梗撞了几个字：不问模型（「第一条」不是「道路千万条 安全第一条」）。
    // 除非它本身就是那个梗的一句原话，或者刚有人玩过这个梗（接梗）
    if (!askable(text, r)) return null;
    const cands = r.cands.map(({ e }) => ({ id: e.id, name: e.name, note: e.note, samples: e.samplesRaw, chain: e.chainRaw }));
    // 同一句话、同一批候选、同样的「刚有人玩过梗/上一句」：结果一样，问一次就够
    const key = norm(text) + '|' + r.cands.map((c) => c.e.id + (c.ctx ? '*' : '')).join(',') + '|' + norm((ctx.prev || []).slice(-1)[0] || '');
    M.stats.asked++;
    if (!CACHE.has(key)) {
      CACHE.set(key, Promise.resolve(root.WW.api.turn('memecheck', 'memecheck', {
        msgs: [{ id: 'm', user: 'p', text: String(text).slice(0, 60), self: true }],
        recent: (ctx.recent || []).slice(-8).map((x, i) => ({ id: 'r' + i, user: x.user || '?', text: String(x.text || '').slice(0, 60), self: !!x.self })),
        prev: (ctx.prev || []).slice(-3).map((x) => String(x).slice(0, 40)), cands,
      }, 2300)).catch(() => null));
      if (CACHE.size > 300) CACHE.delete(CACHE.keys().next().value);
    }
    const j = await CACHE.get(key);
    if (!j || !j.ok) CACHE.delete(key);                                // 超时/出错不记，下次再问
    if (!j || !j.ok || !j.meme || !(j.conf >= 0.8)) return null;   // 0.6 太松：普通话被当成梗（用户在测试里被误判）
    const e = r.cands.find((c) => c.e.id === j.id)?.e;
    if (!e) return null;
    M.stats.hits++; noteHit(e.id, text);
    return { id: e.id, name: e.name, kind: e.kind, jab: e.jab, conf: j.conf, via: 'llm' };
  }
  // 直播间里谁发了梗（她、人群、常驻观众）：记下来，接下来 90 秒里有人接梗也认得出
  M.note = function (text) { const h = match(text); if (h) noteHit(h.id, text); return h; };
  M.forget = () => { RECENT.length = 0; CACHE.clear(); };   // 测试用：当作直播间里最近没人玩过梗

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
  // ---------- 梗积累（后端 memelearn.py，GET /api/memes/learned）：她从别人那里学会的梗，下次本地立刻认出来 ----------
  // 只拿梗本身 {k: 规范化的词, s: 写出来的样子, q: 问句}；2 个字的只按整句认，3 个字以上按包含认。都标 lit（不参与相似度猜）
  M.learned = [];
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
      add.push({ id: 'L:' + k, name: String(it.s || k).slice(0, 16), kind: 'meme', jab: [], lit: true, q: !!it.q, learned: true,
        exact: new Set(two ? [k] : []), exactBare: new Set(), contains: two ? [] : [k], rx: [], long: [], strs: [], chain: [], samplesRaw: [String(it.s || k)], chainRaw: [], note: '' });
    }
    M.entries = M.entries.filter((e) => keep.has(e.id)).concat(add);
    M.learned = add.map((e) => ({ k: e.id.slice(2), s: e.name, q: e.q }));
    return add.length;
  };
  M.loadLearned = function () {
    if (typeof module === 'object' || !root.fetch) return Promise.resolve(0);
    return root.fetch('./api/memes/learned', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.ok ? M.learn(j.items) : 0)).catch(() => 0);
  };
  // 本地对上了一条学会的梗：告诉后端记一次（只发那个词，不发整句）
  M.reportHit = function (id) {
    if (!String(id || '').startsWith('L:') || typeof module === 'object' || !root.fetch) return;
    Promise.resolve(root.WW?.api?.session?.()).then((sid) => root.fetch('./api/memes/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sid || '', k: String(id).slice(2) }) })).catch(() => {});
  };
  // 给导演用：对上 kind:'slang'（我麻了、绝了、破防了这种日常网络用语）不算玩梗，返回 null，再看同一句里有没有真梗。
  // 要连日常用语一起认，传 { slang: true }；校验脚本和 chat.js 的「要不要联网查」用 matchIn（原样返回）
  let NS = { src: null, list: [] };
  const nonSlang = () => { if (NS.src !== M.entries) NS = { src: M.entries, list: M.entries.filter((e) => e.kind !== 'slang') }; return NS.list; };
  M.match = (text, opts) => {
    let h = match(text);
    if (h && h.kind === 'slang' && !(opts && opts.slang)) h = match(text, nonSlang());
    if (h) noteHit(h.id, text);
    return h;
  };
  M.guess = guess;
  M.wouldAsk = wouldAsk;
  M.scoreLocal = scoreLocal;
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
