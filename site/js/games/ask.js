// 《换我问你》：她把问题写在纸上，下面散着几个答案，按住笔把对的那个圈起来。规格在 docs/storyline/question-box-games.md 第二节。
//
// 上半截是规则，不碰页面，node 里也能跑（tools/playtest/ask_bots.js 批跑一千局）：
//   bank(facts)                     这一局出得了的题：每题 { id, cat, q, quote?, right, wrong[] }
//   paper(facts, { seen, rnd })     挑五道，答案当场定死
//   circle(points, answers, loose)  这一笔圈没圈上：{ ok, i } 或 { ok:false, why }
//   lasso(points, answers, loose)   从别处一路拖过来的那种笔画：只看里面绕成圈的那一段
//   core({ facts, wide, again, seed, seen, fall, on })  一局
// 下半截接小游戏框架：把这一局真有的记录收成 facts（只在页面内存里），画面在 vr/ask3d.js。
//
// 纸上的坐标：左上角 (0,0)，宽 100，高看横竖屏（H）。y 往下是靠近玩家那一边，她坐在 y<0 的对面。
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  const len = (s) => [...String(s)].length;
  const norm = (s) => String(s || '').normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
  const cut = (s, n = 16) => { const a = [...String(s).replace(/\s+/g, ' ').trim()]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ------------------------------------------------------------------ 出题
  // 题目和选项都不碰的东西：号码、密码、门牌、住址学校这些。错的选项多的是，这里宁可少用一条
  const KEEP_OUT = /\d{3,}|[零〇一二三四五六七八九幺]{3,}|密码|门牌|门禁|钥匙|房间号|自习室|几号楼|宿舍|学校|大学|中学|小学|我住|我家|地址|真名|身份证|手机|微信|qq|https?:|www\.|[@＠#]/i;
  const usable = (s) => { const n = len(String(s || '').trim()); return n >= 2 && n <= 24 && !!norm(s) && !KEEP_OUT.test(s); };
  // 回放里那一天坐在屋里的是谁。只有他自己点开过，才拿来问
  const WHO = { d0868: '小林', d0655: '阿柚', d0412: '橘子汽水' };
  const REGULARS = ['芝士焗饭', '小满', '夜航', '27'];
  // 点歌、白噪音不是动作，不在里面
  const ACTS = ['喝口热可可', '伸个懒腰', '比心', '回头看一眼', '看镜头3秒'];
  // 谁都可能说的话：拿来问「哪句是你说的」不公平
  const ANYONE = /^(在|有人|大家|各位|主播|寞寞|晚上|晚安|早|你好|你是|你到底|你怎么|你谁|怎么|为什么|什么|真的|好的|好吧|可以|是啊|对啊|哈|嗯|啊|哦|6|谢谢|加油|来了|走了|再见)/;
  const own = (s) => len(norm(s)) >= 5 && !ANYONE.test(norm(s));
  // 屋里的东西，直播画面或者这张桌子上看得见的。杯子里是褐色的，看着像的几样不放在一起
  const ROOM = [
    { id: 'cup', q: '我杯子里是什么', right: '热可可', wrong: ['白开水', '牛奶', '绿茶'] },
    { id: 'curtain', q: '窗帘是开着还是拉上的', right: '开着的', wrong: ['拉上的', '没有窗帘'] },
    { id: 'clip', q: '我头发上别着什么', right: '发夹', wrong: ['一朵花', '蝴蝶结', '一支笔'] },
    { id: 'mug', q: '我的杯子是什么颜色', right: '白的', wrong: ['黑的', '红的', '绿的'] },
    { id: 'drink', q: '我桌上那杯喝的是什么', right: '热可可', wrong: ['绿茶', '白开水', '牛奶'], same: 'cup' },
    { id: 'shirt', q: '我衣服是什么颜色', right: '白的', wrong: ['黑的', '蓝的', '红的'] },
    { id: 'cap', q: '你手里的笔帽是什么颜色', right: '蓝的', wrong: ['黑的', '红的', '绿的'] },
    { id: 'note', q: '便利贴第三条写的什么', right: '等你来', wrong: ['刷两套题', '背单词50个'] },
  ];

  // facts 里没有的那一类就不出。每题只有一个对的：凡是说得通的都不当错的选项
  function bank(f) {
    const out = [], mine = (f.mine || []).map((x) => x.text), others = (f.others || []);
    const add = (cat, id, q, right, wrong, o = {}) => {
      const seen = new Set([norm(right), norm(cut(right)), ...(o.also || []).map(norm)]), w = [];
      for (const x of wrong) { const k = norm(cut(x)); if (!k || seen.has(k) || seen.has(norm(x)) || [...seen].some((y) => y.length > 1 && k.length > 1 && (y.includes(k) || k.includes(y)) && o.near !== false)) continue; seen.add(k); w.push(x); }
      if (w.length >= (o.need || 2)) out.push(Object.assign({ cat, id, q, right, wrong: w }, o.quote ? { quote: o.quote } : {}, { same: o.same || id }));
    };
    const heard = uniq(others.filter((x) => usable(x.text)).map((x) => x.text)).reverse(), gone = uniq((f.deleted || []).filter(usable)).reverse();
    // 错的选项：删掉的那句排在最前面，保证用得上
    const lines = (own) => [...gone.slice(0, 1), ...heard, ...gone.slice(1), ...own];
    const said = mine.filter((t) => !/^[/／]/.test(t));

    // 1 他说过的
    if (f.first && usable(f.first)) add(1, 'first', '你进来第一句说的什么', f.first, mixIn(lines([]), said.filter((t) => usable(t)).slice(1, 6)), { same: 'me:' + norm(f.first) });
    const last = said[said.length - 1];
    if (said.length > 1 && usable(last)) add(1, 'last', '你最后一句说的什么', last, mixIn(lines([]), said.filter(usable).slice(-6, -1)), { same: 'me:' + norm(last) });
    // 错的三句都得是今晚公屏上别人真说过、一看就是那个人的话；凑不出三句就不问
    { const pub = new Set(heard.map(norm)), ok = said.filter((t) => usable(t) && !pub.has(norm(t))); if (ok.length) { const right = ok[Math.floor(ok.length / 2)]; add(1, 'said', '哪句是你说的', right, heard.filter(own), { also: said, need: 3, same: 'me:' + norm(right) }); } }
    { const ok = (f.asked || []).filter(usable); if (ok.length) add(1, 'boxed', '你在提问箱里问过我什么', ok[ok.length - 1], mixIn(lines([]).filter((t) => /[?？吗呢啥]|什么|谁|怎么|为/.test(t)), lines([])), { also: f.asked }); }

    // 2 屋里的
    for (const r of ROOM) add(2, r.id, r.q, r.right, r.wrong, { near: false, same: r.same });

    // 3 别人的
    // 名字一律写全，写「我」分不清是她还是玩家
    const names = uniq([...others.map((x) => x.user).reverse(), ...REGULARS, '寞寞']).filter((n) => len(n) <= 10 && !/\d{3,}/.test(n));
    if (f.greet) add(3, 'greet', '谁先跟你打的招呼', f.greet, names, { near: false });
    if (f.lastSpeaker) add(3, 'lastone', '公屏上最后说话的是谁', f.lastSpeaker === f.name ? '你' : f.lastSpeaker, names, { near: false });
    {
      const by = new Map(); for (const x of others) { const k = norm(x.text); if (!by.has(k)) by.set(k, new Set()); by.get(k).add(x.user); }
      const near = others.slice(-14).filter((x) => usable(x.text) && len(x.text) <= 11 && len(x.text) >= 4 && by.get(norm(x.text)).size === 1 && !mine.some((m) => norm(m) === norm(x.text)) && names.includes(x.user) && own(x.text));
      if (near.length) { const x = near[near.length - 1]; add(3, 'whose', '这句是谁说的', x.user, names, { near: false, quote: x.text }); }
    }
    if (f.dmFirst && f.dmFirst !== '寞寞') add(3, 'dmfirst', '谁先私聊你的', f.dmFirst, names.filter((n) => n !== '寞寞'), { near: false });

    // 4 他做过的
    const opened = (f.vods || []), days = (f.vodList || []);
    if (opened.length) {
      const hit = days.filter((v) => opened.includes(v.id)); const rest = days.filter((v) => !opened.includes(v.id));
      if (hit.length) add(4, 'vodday', '你点开过哪天的回放', `第${hit[hit.length - 1].day}天`, rest.filter((v) => hit.every((h) => Math.abs(h.day - v.day) > 20)).map((v) => `第${v.day}天`), { near: false });
      const w = hit.filter((v) => WHO[v.id]); if (w.length) { const met = w.map((v) => WHO[v.id]); add(4, 'vodwho', '你点开过谁的回放', met[met.length - 1], names.filter((n) => n !== '寞寞'), { near: false, also: met }); }
    }
    { const d = (f.dmTo || []); if (d.length) add(4, 'dm', '你给谁发过私聊', d[d.length - 1], uniq([...(f.dmNames || []), ...names]).filter((n) => n !== '寞寞'), { near: false, also: d }); }
    { const d = (f.orders || []).filter((t) => ACTS.includes(t)); if (d.length) add(4, 'order', '你叫我做过什么动作', d[d.length - 1], ACTS, { near: true, also: f.orders }); }
    if (f.gifts) add(4, 'gift', '你送过我什么', '热可可', ['一支笔', '一朵花', '一本书'], { near: false });
    return out;
  }
  const uniq = (a) => { const s = new Set(); return a.filter((x) => { const k = norm(x); if (!k || s.has(k)) return false; s.add(k); return true; }); };
  const mixIn = (a, b) => { const o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] != null) o.push(a[i]); if (i % 2 === 1 && b[(i - 1) / 2] != null) o.push(b[(i - 1) / 2]); } return o; };

  // 第五道没有对的
  const LAST = [
    { id: 'behind', cat: 5, q: '你身后有几个人', opts: ['没有人', '一个', '两个', '三个'] },
    { id: 'holding', cat: 5, q: '现在是谁在握着笔', opts: ['你', '我', '没有人'] },
  ];

  // 五道题：一、他说过的 二、屋里的 三、别人的 四、他做过的。哪一类没有真事可问，就从别的类里补还没问过的，屋里的东西总问得出来
  function paper(f, o = {}) {
    const rnd = o.rnd || Math.random, seen = o.seen || [], all = bank(f), used = new Set(), out = [];
    const age = (id) => seen.lastIndexOf(id);                       // -1 没问过，越小越久以前
    const take = (cat) => {
      const c = all.filter((q) => q.cat === cat && !used.has(q.same)); if (!c.length) return null;
      const min = Math.min(...c.map((q) => age(q.id))), pool = c.filter((q) => age(q.id) === min), q = pool[Math.floor(rnd() * pool.length)];
      used.add(q.same); return q;
    };
    for (const cat of [1, 2, 3, 4]) { let q = take(cat); if (!q) for (const c of [4, 3, 1, 2]) if ((q = take(c))) break; out.push(q); }
    const l = LAST.slice().sort((a, b) => age(a.id) - age(b.id)); out.push(age(l[0].id) === age(l[1].id) ? LAST[Math.floor(rnd() * 2)] : l[0]);
    return out.map((q) => {
      if (q.cat === 5) return { id: q.id, cat: 5, q: q.q, opts: q.opts.slice(), right: -1 };
      // 错的选项：第一条固定要（删掉的那句就在这个位置），其余在最近的几条里随便挑
      const w = q.wrong.slice(0, 7), pick = [w.shift()]; while (pick.length < 3 && w.length) pick.push(w.splice(Math.floor(rnd() * w.length), 1)[0]);
      const opts = pick.map((t) => cut(t)); opts.splice(Math.floor(rnd() * (opts.length + 1)), 0, cut(q.right));
      return { id: q.id, cat: q.cat, q: q.q, quote: q.quote || null, opts, right: opts.indexOf(cut(q.right)) };
    });
  }

  // ------------------------------------------------------------------ 圈
  // 圈要绕着答案转一整圈、头尾接上、差不多是圆的，里面只有一个答案
  function circle(pts, answers, loose) {
    if (pts.length < 8) return { ok: false, why: 'short' };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, run = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); if (i) run += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y); }
    const w = x1 - x0, h = y1 - y0; if (w < 6 || h < 4 || run < 18) return { ok: false, why: 'short' };
    const wind = (cx, cy) => { let s = 0; for (let i = 1; i < pts.length; i++) { let d = Math.atan2(pts[i].y - cy, pts[i].x - cx) - Math.atan2(pts[i - 1].y - cy, pts[i - 1].x - cx); if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; s += d; } return s; };
    const need = loose ? 4.7 : 5.25, a = pts[0], b = pts[pts.length - 1], gap = Math.hypot(a.x - b.x, a.y - b.y);
    const turns = (x, y) => Math.abs(wind(x, y)), inside = answers.map((q, i) => i).filter((i) => turns(answers[i].x, answers[i].y) >= need);
    if (!inside.length) { const touch = answers.findIndex((q) => q.x > x0 - 4 && q.x < x1 + 4 && q.y > y0 - 4 && q.y < y1 + 4); return { ok: false, why: touch >= 0 ? 'open' : 'none', i: touch }; }
    if (inside.length > 1) return { ok: false, why: 'many' };
    const i = inside[0], q = answers[i], t = turns(q.x, q.y) / (2 * Math.PI);
    if (t < 1.15 && gap > Math.max(w, h) * (loose ? 0.45 : 0.32)) return { ok: false, why: 'open', i };
    let area = 0; for (let k = 0; k < pts.length; k++) { const p = pts[k], n = pts[(k + 1) % pts.length]; area += p.x * n.y - n.x * p.y; }
    const fill = Math.abs(area) / 2 / Math.max(1, t) / (w * h);
    if (fill < (loose ? 0.42 : 0.5) || fill > 0.96) return { ok: false, why: 'shape', i };
    // 字的主要部分都得在圈里
    const k = loose ? 0.45 : 0.6, c = Math.cos(q.rot), s = Math.sin(q.rot);
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const dx = u * q.w / 2 * k, dy = v * q.h / 2 * k * 0.8; if (turns(q.x + dx * c - dy * s, q.y + dx * s + dy * c) < 3.4) return { ok: false, why: 'clip', i }; }
    return { ok: true, i };
  }

  // 笔是从桌上拿起来、一路拖到纸上的，或者先推开了她的手：前面那一截不是圈，把它掐掉再看
  function lasso(pts, answers, loose) {
    let best = circle(pts, answers, loose); const n = pts.length, d = Math.max(1, Math.round(n / 28));
    for (let i = 0; !best.ok && i < n * 0.8; i += d) for (let j = n; j > i + n * 0.18; j -= d * 2) { const r = circle(pts.slice(i, j), answers, loose); if (r.ok) { best = r; break; } }
    return best;
  }

  // ------------------------------------------------------------------ 一局
  const TUNE = {
    first: { secs: [11.5, 6.1, 5.1, 4.7], miss: 0.6 },
    again: { secs: [19, 18, 17, 16], miss: 0.2 },
  };
  const LASTS = 12;
  const NEAR = [0, 0.12, 0.27, 0.43, 0.60];                 // 每道题一开始她凑得多近，时间用掉一截再近一截
  const WRITE = 0.115;                                      // 她写一个字多久
  // 折行：优先断在标点后面，标点不落在行首
  function rows(text, max) {
    const o = []; let a = [...text];
    while (a.length > max) { const left = Math.ceil(a.length / max), n = Math.ceil(a.length / left); let k = 0; for (let i = max + 1; i >= Math.max(2, a.length - max * (left - 1)); i--) if (/[，。？！、,?!~～]/.test(a[i - 1]) && (!k || Math.abs(i - n) < Math.abs(k - n))) k = i; if (!k) { k = n; if (/[，。？！、,?!~～…]/.test(a[k] || '') && k < max) k++; } o.push(a.slice(0, k).join('')); a = a.slice(k); }
    if (a.length) o.push(a.join('')); return o;
  }
  const wide1 = (c) => (/[\x20-\x7e]/.test(c) ? 0.56 : 1);
  const widthOf = (t) => [...t].reduce((s, c) => s + wide1(c), 0);

  // 答案散在纸上，每张都不一样；转过角度以后的外框互相不碰，也不出纸
  function layout(q, wide, rnd) {
    const H = wide ? 72 : 128, size = wide ? 5.6 : 7.4, max = wide ? 6 : 8, n = q.opts.length, line = wide ? 6.6 : 7.9;
    const ask = { size: Math.min(line, 86 / (widthOf(q.q) * 1.03)), x: 7, y: wide ? 8 : 11 };
    const top = ask.y + line * (q.quote ? 1.7 : 0.8) + 1, bot = q.cat === 5 ? H * 0.83 : H - 5;           // 第五道底下要留一行给她写字
    const cells = (wide
      ? (n === 3 ? [[26, 0.3], [73, 0.45], [36, 0.8]] : [[25, 0.25], [74, 0.22], [27, 0.78], [73, 0.76]])
      : (n === 3 ? [[36, 0.2], [62, 0.5], [38, 0.82]] : [[34, 0.12], [65, 0.37], [35, 0.63], [64, 0.88]])).map(([x, k]) => [x, top + (bot - top) * k]);
    const make = (jit) => q.opts.map((t, i) => {
      const r = rows(t, max), w = Math.max(size * 1.6, Math.max(...r.map(widthOf)) * size * 1.04), h = r.length * size * 1.16, rot = (rnd() - 0.5) * 0.16 * (1 - w / 90) * jit, c = Math.cos(rot), s = Math.abs(Math.sin(rot));
      return { text: t, rows: r, x: cells[i][0] + (rnd() - 0.5) * 11 * jit, y: cells[i][1] + (rnd() - 0.5) * 8 * jit, w, h, size, rot, bw: w * c + h * s, bh: h * c + w * s };
    });
    const inside = (a) => { a.x = clamp(a.x, a.bw / 2 + 6, 94 - a.bw / 2); a.y = clamp(a.y, top + a.bh / 2, bot - a.bh / 2); };
    for (let k = 0; ; k++) {
      const ans = make(Math.max(0, 1 - k / 24)); ans.forEach(inside);
      for (let m = 0; m < 60; m++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = ans[i], b = ans[j], ox = (a.bw + b.bw) / 2 + 8 - Math.abs(a.x - b.x), oy = (a.bh + b.bh) / 2 + 5 - Math.abs(a.y - b.y); if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) { const d = ox / 2 * (a.x < b.x ? 1 : -1); a.x -= d; b.x += d; } else { const d = oy / 2 * (a.y < b.y ? 1 : -1); a.y -= d; b.y += d; } inside(a); inside(b);
      }
      if (k >= 40 || !touching(ans)) return { H, ans, ask };
    }
  }
  const touching = (ans, px = 6, py = 3.5) => ans.some((a, i) => ans.some((b, j) => j > i && Math.abs(a.x - b.x) < (a.bw + b.bw) / 2 + px && Math.abs(a.y - b.y) < (a.bh + b.bh) / 2 + py));
  const inRect = (c, x, y, pad = 0) => { const dx = x - c.x, dy = y - c.y, k = Math.cos(-c.rot), s = Math.sin(-c.rot); return Math.abs(dx * k - dy * s) <= c.w / 2 + pad && Math.abs(dx * s + dy * k) <= c.h / 2 + pad; };
  // 她的手：指尖在 (x,y)，胳膊往她那边斜着出去
  const ARM = 40, PALM = 10.5;
  const armDist = (h, x, y) => { const ax = h.side * 15, ay = -ARM, l2 = ax * ax + ay * ay, t = clamp(((x - h.x) * ax + (y - h.y) * ay) / l2, 0, 1); return Math.hypot(x - h.x - ax * t, y - h.y - ay * t); };

  // 输了她怎么来，轮着换：涂黑整张纸再抬脸；又发一张纸、题写到一半直接扑；搁下笔不动，灯自己灭
  const FALLS = [{ id: 'scrub', secs: 4.0 }, { id: 'lunge', secs: 3.6 }, { id: 'snuff', secs: 4.8 }];
  const READ = 2;                                           // 题目写完，头两秒什么都不挡着他读；过了她才压下来：脸、头发、手
  const YIELD = 6;                                          // 推她的手，推开这么远她就缩回去

  function core(o = {}) {
    const K = o.again ? TUNE.again : TUNE.first, rnd = rng(o.seed || 1), on = (t, d) => { if (o.on) o.on(t, d); };
    const R = { t: 0, qi: -1, phase: 'none', pt: 0, left: 0, limit: 1, right: 0, wrong: 0, marks: [], near: 0, hurry: 0, covers: [], hands: [], drag: null, stroke: null, strokes: [], result: null, inputs: 0, K, again: !!o.again, wide: o.wide !== false };
    R.paper = o.paper || paper(o.facts || {}, { rnd, seen: o.seen });
    const go = (p) => { R.phase = p; R.pt = 0; on('phase', p); };
    const home = (side) => ({ x: side > 0 ? 112 : -12, y: -4 });

    function deal(i) {
      const q = R.paper[i], L = layout(q, R.wide, rnd);
      R.qi = i; R.q = q; R.H = L.H; R.ans = L.ans; R.ask = L.ask; R.strokes = []; R.stroke = null; R.drag = null; R.picked = -1; R.fight = null; R.slip = 0; R.lift = false; R.soft = false;
      R.writeSecs = 0.35 + len(q.q) * WRITE + (q.quote ? len(q.quote) * WRITE * 0.8 : 0);
      R.limit = i < 4 ? K.secs[i] : LASTS; R.left = R.limit; R.hurry = 0;
      // 纸角：盖在答案上的草稿纸，从两边伸进来。第二、三道两张，第四道换成两只手压上来；对的那个从第二道起常常就在底下
      R.covers = []; const order = R.ans.map((a, k) => k).sort(() => rnd() - 0.5), many = i === 1 || i === 2 ? (o.again ? 1 : 2) : 1;
      if (i > 0 && i < 4 && rnd() < 0.72) { order.splice(order.indexOf(q.right), 1); order.unshift(q.right); }
      if (q.id === 'holding' && order[0] === 1) order.reverse();                 // 笔要自己去圈的那个，不能压在纸底下
      const hid = order.slice(0, many);
      for (const k of hid) {
        const a = R.ans[k], side = a.x < 50 ? -1 : 1, w = 74, h = (R.wide ? 21 : 23) + a.h * 0.35, inner = a.x - side * (a.w / 2 + 4 + rnd() * 3), rot = (rnd() - 0.5) * 0.24;
        // 题目得看得全：纸角不往上压到问的那句
        const top = L.ask.y + L.ask.size * (q.quote ? 2.3 : 1.3) + h / 2 + Math.abs(rot) * w * 0.4, y = Math.max(a.y + (rnd() - 0.5) * 3, Math.min(top, a.y + (h - a.h) / 2 - 1));
        R.covers.push({ x: inner + side * w / 2, y, w, h, rot, vx: 0, vy: 0, vr: 0, id: R.covers.length, kind: Math.floor(rnd() * 4), of: k });
      }
      // 她的手：第二道起，不写字的那只按在一个答案上；第四道写字的那只也压上来，推开了还会回来
      R.hands = [{ side: 1, ...home(1), tx: 112, ty: -4, on: false, back: 0, again: 0 }, { side: -1, ...home(-1), tx: -12, ty: -4, on: false, back: 0, again: 0 }];
      const free = order.slice(many).filter((k) => k !== undefined), put = (h, k) => { h.of = k; h.due = true; };
      const onSide = (s) => free.filter((k) => (R.ans[k].x - 50) * s > 0);
      if (i >= 1 && i < 4) { const c = onSide(1); if (c.length) put(R.hands[0], c[Math.floor(rnd() * c.length)]); }
      if (i === 3 && !o.again) { const c = onSide(-1).filter((k) => !R.hands[0].due || k !== R.hands[0].of); if (c.length) put(R.hands[1], c[0]); }
      go('slide'); on('deal', i);
    }
    const press = (h) => { const a = R.ans[h.of]; h.on = true; h.tx = clamp(a.x + h.side * 2, 8, 92); h.ty = a.y + (R.wide ? 5 : 6); on('creep', h); };
    // 这个答案现在有多少被盖着
    R.hidden = (i) => { const a = R.ans[i], c = Math.cos(a.rot), s = Math.sin(a.rot); let n = 0, all = 0; for (let u = -2; u <= 2; u++) for (let v = -1; v <= 1; v++) { const dx = u / 2 * a.w / 2 * 0.9, dy = v * a.h / 2 * 0.8, x = a.x + dx * c - dy * s, y = a.y + dx * s + dy * c; all++; if (R.covers.some((q) => inRect(q, x, y)) || R.hands.some((h) => armDist(h, x, y) < PALM)) n++; } return n / all; };

    const open = () => R.phase === 'write' || R.phase === 'ask';
    const onPage = (x, y) => x > 0 && x < 100 && y > 0 && y < R.H;
    const begin = (x, y, soft) => { R.soft = soft; R.stroke = [{ x, y, t: R.t }]; on('ink', R.stroke[0]); };
    // 她把手缩回去。第一次来的第四道，过一会儿还会再伸回来，只伸一次
    const yieldHand = (h) => { h.on = false; h.back = R.qi === 3 && !o.again && !h.again ? R.t + 3.6 : 0; const a = home(h.side); h.tx = a.x; h.ty = a.y; on('letgo', h); };
    // 按下：她的手、纸角、纸面；按在纸外面就是把笔拿起来。hand 是画面上手指真的按着她哪只手（没按着是 null），不给就按纸上的位置算
    R.down = function (x, y, hand) {
      if (!open() || R.fight) return null; R.inputs++;
      const h = hand !== undefined ? hand : R.hands.find((q) => armDist(q, x, y) < PALM + 1 && q.y > -2);
      if (h) { R.drag = { hand: h, dx: h.x - x, dy: h.y - y, px: x, py: y }; on('push', h); return 'hand'; }
      for (let k = R.covers.length - 1; k >= 0; k--) { const c = R.covers[k]; if (inRect(c, x, y, 1)) { R.covers.splice(k, 1); R.covers.push(c); R.drag = { cover: c, x, y, lx: x, ly: y }; on('grab', c); return 'paper'; } }
      if (!onPage(x, y)) { R.lift = true; on('lift'); return 'lift'; }
      begin(x, y, false); return 'pen';
    };
    R.move = function (x, y) {
      const d = R.drag;
      if (d && d.hand) {
        // 推一下她就让开，手里的笔接着落到纸上，这一笔不白费
        if (Math.hypot(x - d.px, y - d.py) < YIELD) { d.hand.tx = x + d.dx; d.hand.ty = y + d.dy; return; }
        R.drag = null; yieldHand(d.hand); if (onPage(x, y)) begin(x, y, true); else { R.lift = true; on('lift'); } return;
      }
      if (d && d.cover) {
        // 抓着哪儿就从哪儿拖：纸跟着手走，还会顺着劲转一点
        const c = d.cover, mx = x - d.lx, my = y - d.ly, rx = d.lx - c.x, ry = d.ly - c.y, tq = clamp((rx * my - ry * mx) / 2600, -0.05, 0.05);
        const ca = Math.cos(tq), sa = Math.sin(tq), nx = rx * ca - ry * sa, ny = rx * sa + ry * ca;
        c.x = x - nx; c.y = y - ny; c.rot += tq; d.lx = x; d.ly = y; c.vx = mx; c.vy = my; c.vr = tq; on('drag', Math.hypot(mx, my)); return;
      }
      if (R.fight) { R.fight.hand = { x, y }; return; }
      if (R.lift) { if (open() && onPage(x, y)) { R.lift = false; begin(x, y, true); } return; }
      if (!R.stroke) return;
      const q = R.stroke[R.stroke.length - 1], step = Math.hypot(x - q.x, y - q.y); if (step < 0.35) return;
      R.stroke.push({ x, y, t: R.t }); on('line', { a: q, b: R.stroke[R.stroke.length - 1], step });
      if (R.qi === 4 && R.q.id === 'holding' && R.phase === 'ask' && R.stroke.length > 9) seize(x, y);
    };
    R.up = function () {
      const d = R.drag; R.drag = null; if (R.lift) { R.lift = false; on('rest'); }
      if (R.fight) { R.fight.hand = null; return; }
      if (d && d.hand) { yieldHand(d.hand); return; }
      if (d) { on('drop', d.cover); return; }
      if (!R.stroke) return;
      const s = R.stroke, soft = R.soft; R.stroke = null; R.strokes.push(s);
      const r = soft ? lasso(s, R.ans, o.again) : circle(s, R.ans, o.again);
      if (r.ok && R.hidden(r.i) > 0.4) { r.ok = false; r.why = 'hidden'; }
      if (r.ok) { choose(r.i); return; }
      // 没圈上：墨留不住。只是点了一下、顺手带出来的一道，不扣时间
      const real = !soft && !(r.why === 'short' && s.length < 4);
      if (real) { if (R.phase === 'ask' && R.qi < 4) R.left -= K.miss; R.slip++; }
      on('slip', { why: r.why, pts: s, real });
    };
    function choose(i) {
      R.picked = i;
      if (R.qi === 4) { finale(i); return; }
      const ok = i === R.q.right; R.marks.push(ok); if (ok) R.right++; else R.wrong++;
      go('mark'); on('mark', { i, ok });
    }
    // 第五道：笔自己往别处圈。他往回拽，笔就慢下来绷着，绷到头猛地一挣，照样往那边走
    const DRAG = 1.7, SPIN = 3.0;
    function seize(x, y) { const s = R.stroke, p = s[s.length - 1]; R.fight = { t: 0, u: 0, from: { x: p.x, y: p.y }, at: { x: p.x, y: p.y }, i: 1, hand: { x, y }, pull: 0, strain: 0, jerk: 0, ox: 0, oy: 0 }; on('seize', R.fight); }
    function pull(dt) {
      const f = R.fight, a = R.ans[f.i], rx = a.w / 2 + 6, ry = a.h / 2 + 5, st = Math.atan2(f.from.y - a.y, f.from.x - a.x), ring = (th) => ({ x: a.x + Math.cos(th) * rx, y: a.y + Math.sin(th) * ry });
      const dx = f.hand ? f.hand.x - f.at.x : 0, dy = f.hand ? f.hand.y - f.at.y : 0, far = Math.hypot(dx, dy), want = clamp((far - 3) / 22, 0, 1);
      f.t += dt; f.pull += (want - f.pull) * (1 - Math.exp(-dt * 9)); f.jerk = Math.max(0, f.jerk - dt);
      if (!f.jerk) { f.strain += dt * f.pull * 1.5; if (f.strain > 1) { f.strain = 0; f.jerk = 0.2; on('yank', f); } }
      f.u += dt * (f.jerk ? 2.4 : 1 - 0.62 * f.pull);
      const give = f.jerk ? 0 : 3.2 * f.pull * (0.6 + 0.4 * f.strain), m = 1 - Math.exp(-dt * (f.jerk ? 30 : 8)); f.ox += ((far ? dx / far * give : 0) - f.ox) * m; f.oy += ((far ? dy / far * give : 0) - f.oy) * m;
      let p; if (f.u < DRAG) { const k = f.u / DRAG, e = k * k * (3 - 2 * k), q = ring(st); p = { x: lerp(f.from.x, q.x, e), y: lerp(f.from.y, q.y, e) }; } else p = ring(st + Math.min(1, (f.u - DRAG) / SPIN) * 2.2 * 2 * Math.PI);
      const sh = 0.16 + 0.5 * f.pull; p.x += f.ox + Math.sin(f.t * 61) * sh; p.y += f.oy + Math.sin(f.t * 47 + 1) * sh * 0.7;
      const s = R.stroke, q = s[s.length - 1]; s.push({ x: p.x, y: p.y, t: R.t }); f.at = p; on('line', { a: q, b: s[s.length - 1], step: Math.hypot(p.x - q.x, p.y - q.y), forced: true });
      if (f.u >= DRAG + SPIN) { R.strokes.push(s); R.stroke = null; R.picked = f.i; R.fight = null; finale(f.i); }
    }
    function finale(i) { go('last'); on('last', { i, id: R.q.id }); }
    function late() {
      R.stroke = null; R.drag = null; R.lift = false;
      // 他一直没动笔，笔就自己动起来
      if (R.qi === 4 && R.q.id === 'holding') { const p = R.at || { x: 74, y: R.H * 0.8 }; R.stroke = [{ x: p.x, y: p.y, t: R.t }]; seize(p.x, p.y); R.fight.hand = null; return; }
      if (R.qi === 4) { finale(-1); return; }
      R.marks.push(false); R.wrong++; go('slam'); on('late', R.qi);
    }
    function next() {
      if (R.wrong >= 2) { go('lost'); on('lost', { right: R.right, kind: FALL.id }); return; }
      deal(R.qi + 1);
    }
    const LAST_SECS = { behind: 8.2, holding: 6.6 }, FALL = FALLS[(o.fall || 0) % FALLS.length];

    R.tick = function (dt) {
      if (R.result) return; R.t += dt; R.pt += dt;
      if (R.phase === 'none') deal(o.from || 0);
      else if (R.phase === 'slide') { if (R.pt >= 0.62) go('write'); }
      else if (R.phase === 'write') { if (R.pt >= R.writeSecs) go('ask'); }
      else if (R.phase === 'ask') {
        if (R.fight) pull(dt);
        else { R.left -= dt; const held = R.stroke && R.stroke.length > 6; if (R.left <= (held ? -1.4 : 0)) late(); }
      } else if (R.phase === 'mark') { if (R.pt >= (R.marks[R.marks.length - 1] ? 1.35 : 1.7)) next(); }
      else if (R.phase === 'slam') { if (R.pt >= 1.35) next(); }
      else if (R.phase === 'last') { if (R.pt >= LAST_SECS[R.q.id]) { R.result = { win: true, right: R.right, marks: R.marks.slice(), secs: R.t, inputs: R.inputs }; on('done', R.result); } }
      else if (R.phase === 'lost') { if (R.pt >= FALL.secs) { R.result = { win: false, right: R.right, marks: R.marks.slice(), secs: R.t, inputs: R.inputs, at: R.qi }; on('done', R.result); } }
      R.hurry = R.phase === 'ask' ? clamp(1 - R.left / R.limit, 0, 1) : R.phase === 'mark' ? R.hurry : R.phase === 'slam' ? 1 : Math.max(0, R.hurry - dt * 1.6);
      const read = R.phase === 'slide' || R.phase === 'write' || R.phase === 'ask' && R.pt < READ;
      R.near = read ? 0 : clamp(NEAR[Math.max(0, R.qi)] + R.hurry * 0.4, 0, 1);
      // 判完了她先直起身，手和头发让开，他看清了再换纸。笔自己走的时候也让开
      if (R.phase === 'mark') R.near *= 0.3; else if (R.fight) R.near = 0.34;
      // 手和松开的纸
      if (R.phase === 'ask' && R.pt >= READ && !R.stroke && !R.drag) for (const h of R.hands) if (h.due) { h.due = false; press(h); }
      if (R.phase === 'mark' || R.phase === 'last' || R.phase === 'lost') for (const h of R.hands) { h.on = h.due = false; const a = home(h.side); h.tx = a.x; h.ty = a.y; h.back = 0; }
      for (const h of R.hands) {
        const held = R.drag && R.drag.hand === h, k = held ? 9 : h.on ? (h.again ? 2.6 : 4.2) : 8, m = 1 - Math.exp(-dt * k);
        if (R.phase === 'slide' || h.on && R.stroke) continue;       // 他正画着，她的手停在半路
        h.x += (h.tx - h.x) * m; h.y += (h.ty - h.y) * m;
        if (h.back && R.t > h.back && open() && !R.stroke && !R.drag) { h.back = 0; h.again = 1; press(h); }
      }
      for (const c of R.covers) if (!(R.drag && R.drag.cover === c)) { c.x += c.vx; c.y += c.vy; c.rot += c.vr; const f = Math.exp(-dt * 11); c.vx *= f; c.vy *= f; c.vr *= f; if (Math.abs(c.vx) + Math.abs(c.vy) < 0.01) c.vx = c.vy = c.vr = 0; }
    };
    return R;
  }

  const API = { bank, paper, circle, lasso, core, layout, touching, rows, FALLS, rng, norm, cut, usable, widthOf, wide1, inRect, armDist, TUNE, NEAR, ROOM, LAST, ARM, PALM };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ------------------------------------------------------------------ 接到小游戏框架上
  const WW = root.WW, G = WW.games;
  G.ask = API;
  // 这一局的真记录。开局那一刻收一次，之后公屏再有人说话也不变。只在页面内存里，不写进会话记录、不发出去
  function gather() {
    const st = G.st(), log = WW.ui.chat.savedLog(), talk = WW.story.current?.scene?.dialogue || [], safe = (t) => typeof t === 'string' && (!WW.traces || WW.traces.safe(t));
    const pub = talk.filter((l) => l.channel === 'public');
    const rows = log.length ? log.filter((m) => m.text && !['recall', 'deleted', 'system', 'notice', 'gift', 'pat', 'redeem'].includes(m.kind)).map((m) => ({ user: m.user, text: m.text, self: !!m.self || m.kind === 'self' }))
      : pub.filter((l) => l.actor || !l.text.startsWith('点播了 ')).map((l) => ({ user: l.actor || st.name, text: l.text, self: !l.actor }));
    const mine = (st.msgs || []).map((m) => ({ text: m.text })).filter((m) => safe(m.text)), others = rows.filter((m) => !m.self && m.user !== st.name && safe(m.text));
    // 只留着最近六十条：满了就不知道哪句是第一句了
    const first = st.msgs?.length && st.msgs.length < 60 && safe(st.msgs[0].text) ? st.msgs[0].text : null, last = rows[rows.length - 1];
    const threads = WW.ui.dm?.threads?.() || [], started = threads.map((t) => ({ name: t.name, at: Math.min(...t.messages.filter((m) => !m.self && m.time).map((m) => +new Date(m.time))) })).filter((t) => isFinite(t.at)).sort((a, b) => a.at - b.at);
    const named = st.name + ' 点播了 ', ordered = [...log.filter((m) => m.kind === 'redeem' && m.text.startsWith(named)).map((m) => m.text.slice(named.length)), ...pub.filter((l) => !l.actor && l.text.startsWith('点播了 ')).map((l) => l.text.slice(4))].filter((t, i, a) => a.indexOf(t) === i && safe(t));
    return {
      name: st.name, mine, others, first, lastSpeaker: last ? last.user : null,
      greet: st.said?.hello ? '寞寞' : null,                   // 进屋以后头一个开口招呼他的总是她
      dmTo: threads.filter((t) => t.messages.some((m) => m.self)).map((t) => t.name), dmNames: threads.map((t) => t.name), dmFirst: started.length > 1 && started[0].at < started[1].at || started.length === 1 ? started[0].name : null,
      vods: (st.vodsOpened || []).filter((id) => /^d\d{4}$/.test(id) && id !== 'd0001'), vodList: (WW.ui.vods?.list?.() || []).filter((v) => v.id !== 'd0001' && v.day).map((v) => ({ id: v.id, day: v.day })),
      orders: ordered, asked: (WW.qbox?.history?.() || []).map((x) => x.q).filter(safe), gifts: st.gifts || 0,
      deleted: (WW.traces?.data?.().deleted || []).filter((t) => safe(t) && !mine.some((m) => norm(m.text) === norm(t))),
    };
  }
  API.gather = gather;

  const SEEN = 'games-ask-seen', FALLEN = 'games-ask-fallen';
  G._def('ask', async function (g) {
    const o = g.opts, facts = o.facts || gather();
    // 她本人和这张桌子都是三维的，没有平面版：机器慢就降画质，不换玩法
    o.force3d = true;
    let mod = null;
    try { mod = await import(G.asset('js/games/vr/ask3d.js') + '?v=2'); } catch (e) { console.error('[ask]', e); }
    const show = mod && (await mod.open(g, API));
    if (!show) return { result: 'quit', reason: 'load', detail: Object.assign(g.detail, { error: 'load' }) };
    await g.intro({ title: '换我问你' });
    // 问过的问法、上回输了她是怎么来的，都跨局记着：只记是哪一种，不记他说过的话
    const seen = o.seen || WW.store.get(SEEN, []); let fall = o.fall != null ? +o.fall : WW.store.get(FALLEN, 0), again = !!o.assist, last = null, runs = 0, from = o.jump ? clamp(+o.jump - 1, 0, 4) : 0;
    for (;;) {
      const seed = o.seed != null ? +o.seed + runs : (Math.random() * 1e9) | 0, sheet = paper(facts, { rnd: rng(seed ^ 0x5bd1e995), seen });
      if (o.last) { const l = LAST.find((x) => x.id === o.last); if (l) sheet[4] = { id: l.id, cat: 5, q: l.q, opts: l.opts.slice(), right: -1 }; }
      runs++;
      last = await show.play({ paper: sheet, again, seed, from, fall, bot: o.bot }); from = 0;
      for (const q of sheet.slice(0, last.asked)) seen.push(q.id); if (!o.seen) WW.store.set(SEEN, seen.slice(-40));
      if (last.win) break;
      fall = (fall + 1) % FALLS.length; WW.store.set(FALLEN, fall);
      again = true;
      if (o.once || !(await show.retry())) break;
    }
    const result = last.win ? 'win' : 'lose', why = last.win ? 'answered' : 'wrong';
    Object.assign(g.detail, { right: last.right, runs, secs: Math.round(last.secs) });
    g._endShown = true;
    show.close();
    g.closePanel();
    g.declare(result, why);
    return { result, reason: why, detail: g.detail };
  });
})(typeof window !== 'undefined' ? window : globalThis);
