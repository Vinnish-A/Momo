// 《弹幕护体》：提问箱小游戏。设定见 docs/storyline/question-box-games.md 第四节。
//
// 这个文件是两样东西：
//   1. core(o)：整局的规则。只有数字，没有画面和声音，在 node 里也能跑（tools/playtest/shield_bots.js 就是拿它批跑）。
//   2. 接到 games.js 上的那一层：今晚公屏上真说过的话、开局卡、输了再来、把结果交回去。画面和声音全在 vr/shield3d.js。
//
// 规则只有一条主线：眼睛不能露着。
//   两只眼一起看着他，她就一下一下逼上来（beat），越来越密，满了就输；只露一只，她贴上来，可是还差一只。
//   弹幕自己往左飘；抓住了它也还在往左滑，从手指底下一点点溜走；盖到眼睛上就贴住，慢慢往前滑，叠到第三条会整摞塌下来。
//   挡得好好的她就换个位置。后来她伸手，把盖着眼睛的拨开；还捏在手里的她拨不走。
//   每局里睁第二只眼、灯灭、伸手、三次扑近，先后和来法都重排（plan）。
(function (root) {
  'use strict';

  // 第一次 / 输过一次以后
  // stare：两只眼一起看着他，从头到输要几秒 [她还远, 她贴着了]；one：只露一只，看到顶要几秒；cool：全挡上以后多久缓过来；fall：叠塌的那一下她一下子近多少
  // move：隔多久换个位置；still：一直挡得好好的，她忍几秒就换；hand：隔多久伸一次手；warn：手抬起来到拨下去
  const TUNE = {
    first: { secs: 60, stare: [3.5, 2.35], one: 4.2, cool: 1.8, slide: 0.4, snap: 0.5, move: [3.4, 5.2], still: 2.6, hand: [5.4, 7.2], warn: 1.0, every: 0.62, fall: 0.92 },
    again: { secs: 60, stare: [4.2, 2.8], one: 5, cool: 1.4, slide: 0.32, snap: 0.75, move: [4.6, 6.6], still: 3.6, hand: [7.4, 9.4], warn: 1.25, every: 0.56, fall: 0.84 },
  };
  const ONE = 0.55;                    // 只露一只眼，最多看到这儿：她贴上来，可是还差一只
  const HIDE = 0.6;                    // 眼珠盖住这么多就算挡住了
  const PILE = 3;                      // 同一只眼睛上叠到第三条就塌；两只加起来，第五条塌
  const STEP = [0.26, 0.5, 0.76, 1];   // 她一共扑近三次，每次以后最近能到哪儿

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

  // 直播镜头照着她：她往前挪 z 米、左右 x、上下 y、偏头 roll，两只眼睛落在屏幕哪儿。数是照直播间那台相机量的
  const TILT = 9.16 * Math.PI / 180, focal = (H) => H / 2 / Math.tan(15 * Math.PI / 180), GAP = 0.041, NECK = 0.13;
  function eyesAt(L, p) {
    const f = focal(L.H);
    return [-1, 1].map((s) => {
      // [0] 画面左边那只，[1] 右边那只。脖子是转轴
      const X = p.x + s * GAP * Math.cos(p.roll) + NECK * Math.sin(p.roll), Y = 1.447 + p.y - NECK + NECK * Math.cos(p.roll) - s * GAP * Math.sin(p.roll);
      const dy = Y - 1.52, dz = 1.5 - p.z;
      const depth = dz * Math.cos(TILT) - dy * Math.sin(TILT), v = dy * Math.cos(TILT) + dz * Math.sin(TILT);
      return { x: L.W / 2 + X / depth * f, y: L.H / 2 - v / depth * f, r: 0.0104 / depth * f, m: f / depth };
    });
  }
  // 一屏的尺寸。手机上字大一点、行距宽一点。zMax：最近能凑到哪儿，两只眼睛都还得在画面里
  function layout(W, H, touch) {
    const fs = Math.round(touch ? clamp(H * 0.036, 27, 38) : clamp(H * 0.049, 28, 62));
    const zMax = Math.min(0.86, 1.5 - 2 * GAP * focal(H) / (W * 0.4));
    return { W, H, touch: !!touch, fs, lh: Math.round(fs * 1.36), av: Math.round(fs * 1.16), top: touch ? 58 : 60, bottom: Math.round(H * (touch ? 0.94 : 0.93)), lift: touch ? Math.round(fs * 1.9) : 0, zMax };
  }
  // near 0–1。0.3 以前她还在桌子后面，再往前就越过桌子了
  const zOf = (L, near) => (near <= 0.3 ? 0.24 * smooth(near / 0.3) : mix(0.42, L.zMax, (near - 0.3) / 0.7));
  // 一个字一个字拆开；表情、带声调的字母不拆散
  const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' }), split = (text) => [...seg.segment(text)].map((x) => x.segment);
  const charW = (ch, fs) => (ch === ' ' ? 0.34 : ch.codePointAt(0) < 0x2e80 ? 0.6 : 1.04) * fs;

  // 这一局怎么来：什么时候睁第二只眼、灯什么时候灭、什么时候开始伸手、三次扑近各是哪种扑法，每局重排。last：上一局的，免得接连一样
  const ORDERS = [['two', 'dim', 'lurch', 'hands', 'lurch', 'lurch'], ['dim', 'two', 'lurch', 'hands', 'lurch', 'lurch'], ['lurch', 'dim', 'two', 'hands', 'lurch', 'lurch'], ['two', 'lurch', 'dim', 'hands', 'lurch', 'lurch'], ['lurch', 'two', 'dim', 'hands', 'lurch', 'lurch'], ['two', 'hands', 'dim', 'lurch', 'lurch', 'lurch']];
  function plan(rnd, last) {
    const pick = (a, not) => { const b = a.filter((x) => x !== not); return b[Math.floor(rnd() * b.length)]; };
    const P = { order: pick(ORDERS, last && last.order), two: pick(['cut', 'hand', 'bow'], last && last.two), dim: pick(['snap', 'flicker', 'shut'], last && last.dim), lurch: [], hand: pick(['wipe', 'both', 'slap'], last && last.hand) };
    // 头一次扑近要越过桌子，得在看不见的时候过去
    P.lurch[0] = pick(['cut', 'duck'], last && last.lurch[0]);
    const rest = ['cut', 'duck', 'side', 'rush'].filter((k) => k !== P.lurch[0]); P.lurch[1] = pick(rest, last && last.lurch[1]); P.lurch[2] = pick(rest.filter((k) => k !== P.lurch[1]));
    let n = 0; P.at = P.order.map((kind, i) => ({ kind, v: kind === 'lurch' ? P.lurch[n++] : P[kind] || null, at: 10.6 + i * 8.1 + (rnd() - 0.5) * 3 }));
    return P;
  }

  // on(type, data)：发生了什么，画面和声音照着演
  function core(o) {
    const rnd = rng(o.seed != null ? o.seed : (Math.random() * 1e9) | 0);
    const K = Object.assign({}, o.again ? TUNE.again : TUNE.first, o.tune || {});
    const on = o.on || (() => {});
    const span = (r) => r[0] + rnd() * (r[1] - r[0]);
    const R = {
      K, L: o.layout || layout(1440, 810, false), t: 0, clock: 0, phase: 'play', plan: plan(rnd, o.last), step: 0, near: 0, stare: 0, seen: 0, lunge: 0,
      pose: { z: 0, x: 0, y: 0, roll: 0, bow: 0, lids: 0 }, dark: false, blind: false, slow: 1, scene: null, grace: 0, two: false, dim: false, hands: false,
      eyes: null, open: [1, 0], cov: [0, 0], items: [], held: null, hand: null, pile: null, result: null, grabs: 0, slips: 0, swept: 0, toppled: 0, face: 0, bestHold: null,
    };
    const P = R.pose, script = R.plan.at.slice();
    let seq = 0, pend = [], spawnAt = 0, beatT = 0, calm = 0, deck = [], side = 1, buryT = 0, moveAt = 5.5, handAt = 0, mv = null, handBag = [R.plan.hand], base = { x: 0, y: 0, roll: 0 };
    const measure = o.measure || ((text, fs) => split(text).map((c) => charW(c, fs)));
    const later = (sec, fn) => pend.push({ at: R.t + sec, fn });
    let sized = new Map(), sizedFor = null;
    const metric = (line) => { if (sizedFor !== R.L) { sized = new Map(); sizedFor = R.L; } let m = sized.get(line); if (!m) { const cw = measure(line.text, R.L.fs); sized.set(line, m = { chars: split(line.text), cw, w: R.L.av + R.L.fs * 0.28 + cw.reduce((a, b) => a + b, 0) }); } return m; };
    // 比屏幕还宽的，抓的时候头都没进来，不要
    const fitting = () => { const max = R.L.W * (R.L.touch ? 0.84 : 0.52), all = o.lines.slice().sort((a, b) => metric(a).w - metric(b).w); return all.filter((l, i) => i < 4 || metric(l).w <= max); };

    // 洗好的牌：今晚的话轮着出，每五六条里有一条是他自己的
    function deal() {
      const sh = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const lines = fitting(), own = sh(lines.filter((l) => l.self)), rest = sh(lines.filter((l) => !l.self));
      const all = rest.length ? rest : own.slice();
      while (rest.length && all.length < own.length * 4) all.push(...sh(rest.slice()));
      if (rest.length) own.slice(0, Math.max(2, Math.floor(all.length / 5))).forEach((l, i) => all.splice(Math.min(all.length, 2 + i * 6), 0, l));
      return all;
    }
    const next = () => { if (!deck.length) deck = deal(); return deck.shift(); };
    function make(line) {
      const L = R.L, { chars, cw, w } = metric(line), n = chars.length;
      const pace = 0.8 + 0.036 * Math.min(n, 24);           // 长的快
      return { id: ++seq, line, chars, cw, w, n, x: L.W + 8, y: 0, v: (L.touch ? 0.2 : 0.112) * L.W * pace, vx: 0, vy: 0, state: 'fly', at: R.t, hid: 0, spin: 0, rot: 0, grabX: 0, tail: 0 };
    }
    function spawn(y, x = R.L.W + 8) { const it = make(next()); it.y = y; it.x = x; R.items.push(it); return it; }
    // 没盖中的落回最近的一行，那一段得空着
    const freeRow = (it) => { const free = (y) => !R.items.some((q) => q !== it && (q.state === 'fly' || q.state === 'stuck') && Math.abs((q.toY ?? q.y) - y) < R.L.lh * 0.9 && q.x < it.x + it.w + R.L.fs * 0.4 && q.x + q.w + q.tail + R.L.fs * 0.4 > it.x), ys = rowsY().sort((a, b) => Math.abs(a - it.y) - Math.abs(b - it.y)); return ys.find(free) ?? ys[0]; };
    const rowsY = () => { const L = R.L, a = []; for (let y = L.top + L.lh / 2; y < L.bottom - L.lh * 0.4; y += L.lh) a.push(y); return a; };
    // 空着的一行。她眼睛那一带留出来：得他自己去抓
    function lane() {
      const L = R.L, e = R.eyes, lo = Math.min(e[0].y, e[1].y) - L.lh * 1.15, hi = Math.max(e[0].y, e[1].y) + L.lh * 1.15;
      const rows = rowsY().filter((y) => (y <= lo || y >= hi || hi > L.H * 1.1) && !R.items.some((it) => it.state !== 'held' && Math.abs(it.y - y) < L.lh * 0.9 && (it.wait || it.x + it.w + it.tail > L.W - L.fs * 1.1)));
      if (!rows.length) return null;
      // 离她近的行多出一点，手机上往下半屏多出一点（拇指够得着）
      const mid = (lo + hi) / 2, wgt = rows.map((y) => 1 / (0.7 + Math.abs(y - mid) / L.H) + (L.touch && y > mid ? 0.5 : 0));
      let k = rnd() * wgt.reduce((a, b) => a + b, 0);
      for (let i = 0; i < rows.length; i++) if ((k -= wgt[i]) <= 0) return rows[i];
      return rows[rows.length - 1];
    }

    // 眼珠上取 13 个点，看几个点上压着字
    const DOTS = [[0, 0]]; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; DOTS.push([Math.cos(a) * 0.55, Math.sin(a) * 0.55], [Math.cos(a + 0.5) * 0.95, Math.sin(a + 0.5) * 0.95]); }
    const solid = (it) => it.state !== 'flung' && it.state !== 'blown';
    const over = (it, x, y) => { const hh = R.L.fs * 0.62; return y > it.y - hh && y < it.y + hh && x > it.x && x < it.x + it.w; };
    const onEye = (it, e) => Math.abs(it.y - e.y) < R.L.lh * 0.6 + e.r * 0.6 && it.x < e.x + e.r * 0.5 && it.x + it.w > e.x - e.r * 0.5;
    function covered(e) {
      let n = 0;
      for (const [dx, dy] of DOTS) {
        const x = e.x + dx * e.r, y = e.y + dy * e.r;
        for (let i = R.items.length - 1; i >= 0; i--) { const it = R.items[i]; if (solid(it) && over(it, x, y)) { n++; it.on = true; break; } }
      }
      return n / DOTS.length;
    }
    R.faceBox = () => { const [a, b] = R.eyes; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + a.m * 0.03, rx: a.m * 0.082, ry: a.m * 0.105 }; };

    // ---- 玩家的手
    R.pick = function (x, y) {
      const L = R.L, pad = L.touch ? L.fs * 0.55 : L.fs * 0.28; let best = null, bd = 1e9;
      for (let i = R.items.length - 1; i >= 0; i--) {
        const it = R.items[i]; if (!solid(it) || it.state === 'wall' || it.state === 'seat') continue;
        const dx = Math.max(it.x - x, 0, x - it.x - it.w), dy = Math.max(0, Math.abs(y - it.y) - L.fs * 0.6);
        if (dx > pad || dy > pad) continue;
        const d = dx + dy * 1.4 + (it.state === 'stuck' ? 3 : 0); if (d < bd) { bd = d; best = it; }
      }
      return best;
    };
    R.grab = function (x, y) {
      if (R.result || R.held || (R.phase !== 'play' && R.phase !== 'bury')) return null;
      const it = R.pick(x, y); if (!it) return null;
      it.state = 'held'; it.wait = false; it.tail = 0; it.grabX = clamp(x - it.x, 2, it.w - 2); it.vx = it.vy = 0; it.lifted = 0; it.oy = it.y - y;
      R.items.splice(R.items.indexOf(it), 1); R.items.push(it);
      R.held = it; R.grabs++; R.ptr = [x, y];
      on('grab', it); return it;
    };
    R.move = function (x, y) { R.ptr = [x, y]; };
    R.drop = function () {
      const it = R.held; if (!it) return; R.held = null;
      const sp = Math.hypot(it.vx, it.vy), L = R.L;
      // 甩出去：顺着手劲再飞一小段
      if (sp > L.H * 1.1) { const k = Math.min(1, L.H * 4 / sp); it.state = 'thrown'; it.vx *= k; it.vy *= k; it.tt = 0; on('throw', it); return; }
      land(it);
    };
    // 贴上去：离眼睛差一点就吸过去；没贴着眼睛的，接着往前飘走
    function land(it) {
      const L = R.L; let best = null, bd = 1e9, eye = -1;
      it.at = R.t; it.vx = it.vy = 0; it.toY = null;
      if (R.phase === 'bury') { it.state = 'seat'; it.fx = it.x; it.fy = it.y; it.go = R.t; it.dur = 0.16; fill(2); on('land', { it, eye: true }); return; }
      R.eyes.forEach((e, i) => {
        if (R.open[i] < 0.5 || R.blind) return;
        const dx = Math.max(it.x - e.x, 0, e.x - it.x - it.w), dy = Math.abs(it.y - e.y) + (R.cov[i] >= HIDE ? L.lh * 0.35 : 0);
        if (dx < L.fs * 0.9 && dy < L.lh * K.snap + e.r && dy < bd) { bd = dy; best = e; eye = i; }
      });
      it.over = eye;
      if (best) {
        it.state = 'stuck'; it.toY = best.y;
        // 原来在这儿的字让开：齐着的并成一行，错开半行的挪到上下一行去，不互相压着
        for (const q of R.items) {
          const dy = q.y - best.y; if (q === it || Math.abs(dy) > L.lh * 0.9 || q.x > it.x + it.w || q.x + q.w < it.x) continue;
          if (q.state === 'fly' && !q.float) q.toY = freeRow(q);
          else if (q.state === 'stuck') { if (Math.abs(dy) < L.fs * 0.4) q.toY = best.y; else if (!R.eyes.some((e, k) => k !== eye && R.open[k] > 0.5 && onEye(q, e))) q.toY = best.y + Math.sign(dy) * L.lh * 0.95; }
        }
        const all = R.items.filter((q) => q.state === 'stuck'), got = all.filter((q) => q.over === eye && q.x < best.x && q.x + q.w > best.x + L.fs * 1.5 && Math.abs(q.y - best.y) < L.lh);
        if ((got.length >= PILE || all.length >= PILE + 2) && !R.pile && !R.scene) { R.pile = { got: all, eye, t: 0 }; on('pile', R.pile); }
      }
      else { it.state = 'fly'; it.toY = freeRow(it); }
      on('land', { it, eye: !!best });
    }
    // 弹幕从她脸上炸开
    function blow() {
      const L = R.L, e = eyesAt(L, { ...P, z: Math.max(P.z, L.zMax) }), f = { x: (e[0].x + e[1].x) / 2, y: (e[0].y + e[1].y) / 2 + e[0].m * 0.03, rx: e[0].m * 0.082, ry: e[0].m * 0.105 };
      if (R.held) { R.held.state = 'stuck'; R.held = null; on('torn'); }
      for (const it of R.items) if (solid(it)) {
        const cx = it.x + it.w / 2, dx = cx - f.x, dy = it.y - f.y; if (it.state === 'fly' && (Math.abs(dx) > f.rx * 1.5 + it.w / 2 || Math.abs(dy) > f.ry * 1.6)) continue;
        const d = Math.hypot(dx, dy) || 1, s = L.W * (1.5 + rnd()); it.state = 'blown'; it.wait = false; it.tail = 0; it.vx = (dx / d || (rnd() < 0.5 ? -1 : 1)) * s; it.vy = dy / d * s * 0.7 - L.H * 0.1; it.spin = (rnd() - 0.5) * 7; it.rot = 0;
      }
    }

    // ---- 她换位置
    const inside = (to, z) => {      // 换过去以后两只眼睛都得留在画面里
      const L = R.L, e = eyesAt(L, { ...to, z }), m = L.W * (L.touch ? 0.17 : 0.2), l = Math.min(e[0].x, e[1].x), r = Math.max(e[0].x, e[1].x);
      if (l < m) to.x += (m - l) / e[0].m; else if (r > L.W - m) to.x -= (r - L.W + m) / e[0].m;
      return to;
    };
    function shift(quick) {
      const L = R.L, big = R.two ? 1 : 0.6, was = { ...base }; side = rnd() < 0.7 ? -side : side;
      const gap = 2 * GAP, how = rnd(), to = how < 0.45 ? { roll: side * (0.2 + rnd() * 0.24) * big, x: 0, y: 0 } : how < 0.75 ? { roll: side * 0.08, x: side * gap * (0.55 + rnd() * 0.5) * (L.touch ? 0.7 : 1), y: 0 } : { roll: -base.roll * 0.4 + side * 0.1, x: base.x * 0.5, y: base.y < -0.01 ? 0.015 : -(0.03 + rnd() * 0.025) };
      base = inside(to, P.z); mv = { t: 0, from: was, dur: quick ? 0.3 : 0.44 }; moveAt = R.clock + span(K.move); calm = 0; on('tilt', base.roll);
    }

    // ---- 大动作：睁第二只眼、灯灭、扑近。hit 是躲不掉的那一下，画面和巨响同一帧
    const LEAD = { two: { cut: 0.42, hand: 1.25, bow: 1.15 }, dim: { snap: 0.02, flicker: 0.95, shut: 1.15 }, lurch: { cut: 0.4, duck: 1.9, side: 1.35, rush: 0.5 } };
    function begin(e) {
      const lead = LEAD[e.kind][e.v] + (e.v === 'duck' ? rnd() * 0.6 : 0);
      R.scene = { kind: e.kind, v: e.v, t: 0, lead, hold: e.kind === 'dim' ? 0.4 : 0.75, hit: false, dir: rnd() < 0.5 ? -1 : 1, x0: P.x, y0: P.y }; R.hand = null; R.pile = null;
      if (e.kind === 'two' && e.v === 'hand') R.hand = { kind: 'hair', eye: 1, t: 0, k: 0, sweep: 0, dir: 1, done: false };
      on('scene', R.scene);
    }
    function sceneTick(s, dt) {
      s.t += dt; const u = s.t / s.lead, L = R.L;
      if (!s.hit) {
        R.dark = s.v === 'cut' || (s.v === 'flicker' && (Math.floor(s.t * 11) * 7919) % 5 < 2);
        P.bow = s.v === 'bow' ? smooth(u * 1.7) : 0;
        P.lids = s.v === 'shut' ? smooth(s.t / 0.16) : 0;
        if (s.v === 'duck') P.y = mix(s.y0, -0.75, Math.pow(clamp(s.t / 0.42, 0, 1), 2));
        if (s.v === 'side') P.x = mix(s.x0, -s.dir * (L.W * 0.5 / R.eyes[0].m + 0.22), Math.pow(clamp(s.t / 0.5, 0, 1), 2));
        if (s.v === 'rush') { const k = Math.min(2, Math.floor(s.t / 0.17)); if (k !== s.k) { s.k = k; on('beat', 0.5 + k * 0.2); } R.lunge = Math.max(R.lunge, 0.2 + k * 0.16); }
        if (s.v === 'hand') { R.hand.t += dt; R.hand.k = smooth(u * 1.15); R.hand.sweep = 0; }
        R.blind = s.v !== 'snap' && s.v !== 'rush' && !(s.v === 'hand') && !(s.v === 'flicker');
        if (u >= 1) {
          s.hit = true; s.t = 0; R.dark = false; R.blind = false; P.bow = P.lids = 0; R.stare = Math.min(R.stare, 0.3); R.lunge = 0; mv = null; calm = 0;
          if (s.kind === 'two') { R.two = true; R.open[1] = 1; base = { x: 0, y: 0, roll: s.v === 'bow' ? 0 : s.dir * 0.14 }; }
          else if (s.kind === 'lurch') { R.step++; R.near = STEP[R.step] - 0.12; base = inside({ x: s.v === 'cut' || s.v === 'rush' ? 0 : s.dir * GAP * 1.6, y: 0, roll: s.v === 'side' ? s.dir * 0.42 : (rnd() - 0.5) * 0.5 }, zOf(L, R.near)); }
          else R.dim = true;
          Object.assign(P, base); if (s.kind !== 'dim') blow(); if (R.hand) { R.hand.done = true; }
          on('hit', s);
        }
        return;
      }
      if (R.hand) { R.hand.sweep = clamp(s.t / 0.22, 0, 1); R.hand.k = 1 - smooth((s.t - 0.25) / 0.4); }
      if (s.t >= s.hold) { R.scene = null; R.hand = null; R.grace = s.kind === 'dim' ? 0.5 : 0.8; moveAt = R.clock + span(K.move); handAt = Math.max(handAt, R.clock + 1.6); on('settle', s); }
    }
    // 她在哪儿：画面和判定用的是同一个数
    function stand(dt) {
      const s = R.scene;
      if (mv) { mv.t += dt; const k = smooth(mv.t / mv.dur); for (const q of ['x', 'y', 'roll']) P[q] = mix(mv.from[q], base[q], k); if (k >= 1) mv = null; }
      const cross = R.step > 0, lunge = cross ? R.lunge * 0.24 : R.lunge * 0.1;
      let z = Math.min(zOf(R.L, R.near) + lunge, cross ? R.L.zMax + 0.05 : 0.32);
      const h = R.hand; if (h && h.kind === 'slap' && h.t > K.warn * 0.7 && h.sweep < 1) z = cross ? Math.max(z, R.L.zMax - 0.08) : 0.32;      // 拍上来的时候整个人跟着扑过来
      if (s && s.hit && s.kind !== 'dim') z = Math.max(z, mix(R.L.zMax + 0.06, R.L.zMax - 0.02, s.t / s.hold));       // 那一下，脸直接顶到跟前
      const jump = s && s.hit && s.t < 0.05 || R.step > 0 !== P.z > 0.4 && !s;
      P.z = jump ? z : P.z + (z - P.z) * (1 - Math.exp(-dt * (z > P.z ? 16 : 5)));
      R.eyes = (o.eyes && o.eyes(R)) || eyesAt(R.L, P);         // 有画面的时候，用她真的眼睛在哪
    }

    // ---- 她伸手。wipe 拨一只眼，both 从一边抹到另一边，slap 整个巴掌拍上来，粘着的全震掉
    function handTick(dt) {
      const L = R.L, h = R.hand;
      if (!h) {
        if (R.clock < handAt || R.clock > K.secs - 2.4 || (script[0] && script[0].at - R.clock < 1.9)) return;
        const i = R.cov[0] >= R.cov[1] ? 0 : 1; if (R.cov[i] < HIDE) { handAt = R.clock + 0.3; return; }          // 没盖着就不用拨
        if (!handBag.length) { handBag = ['wipe', 'both', 'slap', 'wipe']; for (let k = 3; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [handBag[k], handBag[j]] = [handBag[j], handBag[k]]; } }
        R.hand = { kind: handBag.shift(), eye: i, t: 0, k: 0, sweep: 0, done: false, dir: i ? 1 : -1 }; if (R.hand.kind === 'both') R.hand.dir *= -1; on('hand', R.hand); return;
      }
      h.t += dt; const W = K.warn * (h.kind === 'slap' ? 0.85 : 1), len = h.kind === 'both' ? 0.46 : 0.34;
      h.k = h.t < W ? smooth(h.t / W) : h.t < W + len ? 1 : 1 - smooth((h.t - W - len) / 0.5);
      h.sweep = clamp((h.t - W) / len, 0, 1);
      if (!h.done && h.t >= W + 0.05) {
        h.done = true; const got = [];
        const hitsEye = (it) => (h.kind === 'wipe' ? onEye(it, R.eyes[h.eye]) : R.eyes.some((e) => onEye(it, e)));
        for (const it of R.items) if (it.state === 'stuck' && hitsEye(it)) {
          it.state = 'flung'; got.push(it);
          if (h.kind === 'slap') { it.vx = (rnd() - 0.5) * L.W * 0.4; it.vy = -L.H * 0.1; it.spin = (rnd() - 0.5) * 3; }
          else { it.vx = h.dir * L.W * (0.7 + rnd() * 0.3); it.vy = -L.H * (0.25 + rnd() * 0.2); it.spin = h.dir * (1.5 + rnd() * 2); }
        }
        const kept = !!R.held && hitsEye(R.held);
        R.swept += got.length; on('sweep', { h, got, kept });
      }
      if (h.t > W + len + 0.5) { R.hand = null; handAt = R.clock + span(K.hand) * (R.near > 0.7 ? 0.8 : 1); }
    }

    // ---- 撑满了：她不动了，满屏的字涌进来，只剩眼睛那一块空着，等他盖最后几条
    const row = (y) => (Math.round((y + R.L.lh * 0.2) / R.L.lh - 0.5) + 0.3) * R.L.lh;
    function bury() {
      const L = R.L, f = R.faceBox(); R.phase = 'bury'; buryT = 0; R.hand = R.pile = R.scene = null; R.dark = R.blind = false; R.secs = K.secs; R.lunge = R.stare = 0;
      const box = [Math.min(R.eyes[0].x, R.eyes[1].x) - R.eyes[0].r * 3, Math.max(R.eyes[0].x, R.eyes[1].x) + R.eyes[0].r * 3, Math.min(R.eyes[0].y, R.eyes[1].y) - L.lh * 0.7, Math.max(R.eyes[0].y, R.eyes[1].y) + L.lh * 0.7];
      if (R.held) { R.held.state = 'fly'; R.held = null; }
      const have = R.items.filter(solid), rows = Math.ceil(L.H / L.lh) + 1; R.items = R.items.filter((it) => !solid(it)); let gaps = [];
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.3) * L.lh, mine = have.filter((it) => Math.abs(row(it.y) - y) < 2).sort((a, b) => a.x - b.x); let x = -rnd() * L.fs * 5;
        while (x < L.W) {
          const old = mine.shift(), it = old || make(next()); it.tx = x; it.ty = y; it.wait = false; it.tail = 0; it.toY = null; x += it.w + L.fs * 0.2;
          it.fy = old ? it.y : y; it.fx = old ? it.x : rnd() < 0.5 ? -it.w - rnd() * L.W * 0.4 : L.W * (1 + rnd() * 0.4); it.x = it.fx; it.y = it.fy;
          it.dur = old ? 0.5 : 0.42; it.go = R.t + 0.12 + rnd() * 0.75; it.state = 'seat'; it.v = 0;
          if (y > box[2] && y < box[3] && it.tx < box[1] && it.tx + it.w > box[0]) { gaps.push(it); it.go = Infinity; it.x = it.fx = it.tx < f.x ? -it.w - 20 : L.W + 20; it.y = it.fy = y; } else R.items.push(it);
        }
      }
      // 留给他盖的那几条：在旁边慢慢飘着，抓得到
      gaps.sort((a, b) => Math.abs(a.tx + a.w / 2 - f.x) - Math.abs(b.tx + b.w / 2 - f.x));
      R.gaps = gaps; R.gapN = gaps.length; R.fillAt = 2.7;
      later(1.05, () => { const spots = L.touch ? [0.62, 0.72] : [0.3, 0.7]; gaps.slice(0, 2).forEach((it, i) => { it.state = 'fly'; it.wait = true; it.float = L.touch ? [clamp((L.W - it.w) / 2, 8, L.W), L.H * spots[i]] : [L.W * spots[i] - it.w / 2, f.y + f.ry + L.lh * (1.2 + i * 1.1)]; if (it.float[1] > L.H - L.lh) it.float[1] = L.H - L.lh * (1.2 + i); it.x = i ? L.W + 20 : -it.w - 20; it.y = it.float[1]; it.at = R.t; R.items.push(it); }); });
      on('bury');
    }
    // 他盖一条，跟着自己补上几条
    function fill(n) {
      const wait = R.gaps.filter((it) => it.go === Infinity && it.state !== 'held' && !it.float).concat(R.gaps.filter((it) => it.float && it.state === 'fly'));
      for (const it of wait.slice(0, Math.max(n, Math.ceil(R.gapN / 3)))) { it.state = 'seat'; it.fx = it.x; it.fy = it.y; it.go = R.t + 0.05 + rnd() * 0.12; it.dur = 0.2; if (!R.items.includes(it)) R.items.push(it); }
      R.fillAt = buryT + 1.3;
    }
    function buryTick(dt) {
      buryT += dt;
      if (buryT > R.fillAt && !R.held) fill(1);
      if (buryT > 7 && R.held) R.drop();
      if (buryT > 1.6 && R.gaps.every((it) => it.state === 'wall')) {
        R.phase = 'still'; for (const it of R.items) if (solid(it)) { it.x = it.tx; it.y = it.ty; it.state = 'wall'; } on('still'); later(1.7, eyesOpen);
      }
    }
    // 头像一个接一个睁眼，他自己的那个最后睁
    function eyesOpen() {
      R.phase = 'eyes';
      const L = R.L, vis = R.items.filter((it) => it.state === 'wall' && it.x > -L.av * 0.2 && it.x < L.W - L.av * 0.8 && it.y > L.top * 0.5 && it.y < L.H - L.lh * 0.3);
      const f = R.faceBox(), dist = (it) => Math.hypot(it.x + L.av / 2 - f.x, it.y - f.y), mid = (it) => it.x > L.W * 0.14 && it.x < L.W * 0.86 && it.y > L.H * 0.2 && it.y < L.H * 0.7;
      const own = vis.filter((it) => it.line.self).sort((a, b) => (mid(b) - mid(a)) || dist(a) - dist(b)), last = own[0] || vis.slice().sort((a, b) => dist(a) - dist(b))[0];
      const rest = vis.filter((it) => it !== last);
      // 头一个离他的手最近，先看见它
      const p = R.ptr || [L.W / 2, L.H / 2];
      for (const it of rest) it.ord = Math.hypot(it.x - p[0], it.y - p[1]) + rnd() * L.W * 0.5; rest.sort((a, b) => a.ord - b.ord);
      let at = 0; const open = (it, i) => () => { it.eye = R.t; R.opened = (R.opened || 0) + 1; on('eye', { it, i, last: it === last }); };
      rest.forEach((it, i) => { later(at, open(it, i)); at += i === 0 ? 0.95 : i === 1 ? 0.6 : i === 2 ? 0.4 : Math.max(0.03, 0.3 * Math.pow(0.82, i)); });
      at += 0.9; later(at, open(last, rest.length));
      at += 1.7; later(at, () => { R.phase = 'ask'; on('ask'); });
      at += 1.9; later(at, () => { R.glance = R.t; on('glance'); });
      at += 1.05; later(at, () => { R.phase = 'over'; R.result = { win: true, why: 'held', secs: R.secs, best: R.bestHold }; on('win', R.result); });
    }
    function lose() {
      R.phase = 'over'; if (R.held) { R.held.state = 'stuck'; R.held = null; }
      R.result = { win: false, why: 'seen', secs: R.clock, best: R.bestHold }; on('lose', R.result);
    }

    function itemsTick(dt) {
      const L = R.L;
      for (let i = R.items.length - 1; i >= 0; i--) {
        const it = R.items[i]; it.on = false;
        if (it.toY != null) { it.y += (it.toY - it.y) * (1 - Math.exp(-dt * 30)); if (Math.abs(it.toY - it.y) < 0.5) it.toY = null; }
        if (it.state === 'fly') {
          if (it.float) { const k = 1 - Math.exp(-dt * 3.2); it.x += (it.float[0] - it.x) * k; it.y = it.float[1] + Math.sin((R.t - it.at) * 2.4) * L.fs * 0.12; }
          else if (it.wait) it.x += (it.wait - it.x) * (1 - Math.exp(-dt * 1.5));
          else {      // 同一行里追上前面那条，就跟在它后头
            let step = it.v * dt * R.slow;
            for (const q of R.items) if (q !== it && q.state === 'fly' && q.x < it.x && Math.abs(q.y - it.y) < L.lh * 0.6) step = Math.min(step, Math.max(0, it.x - q.x - q.w - q.tail - L.fs * 0.35));
            it.x -= step;
          }
        } else if (it.state === 'stuck') {
          it.x -= it.v * K.slide * dt * R.slow * Math.min(1, (R.t - it.at) / 0.25);
          if (R.t - it.at > 0.3 && !R.eyes.some((e, k) => R.open[k] > 0.5 && Math.abs(it.y - e.y) < L.lh * 1.5 && it.x + it.w > e.x - e.r && it.x < e.x + L.fs * 3)) { it.state = 'fly'; it.toY = freeRow(it); }        // 滑过去了、她挪开了，就接着飘走
        } else if (it.state === 'held') {
          it.lifted = Math.min(1, it.lifted + dt / 0.09);
          if (R.phase === 'play') it.grabX += it.v * K.slide * dt * R.slow;                          // 捏着也在往前溜
          const [px, py] = R.ptr, tx = px - it.grabX, ty = py - L.lift * it.lifted + it.oy * (1 - it.lifted), k = 1 - Math.exp(-dt * 38);
          const nx = it.x + (tx - it.x) * k, ny = it.y + (ty - it.y) * k, a = 1 - Math.exp(-dt * 22);
          it.vx += ((nx - it.x) / dt - it.vx) * a; it.vy += ((ny - it.y) / dt - it.vy) * a; it.x = nx; it.y = ny;
          if (it.grabX > it.w - 4) { R.held = null; R.slips++; it.state = 'fly'; it.v *= 1.4; on('slip', it); }
        } else if (it.state === 'thrown') {
          it.tt += dt; const q = Math.exp(-dt * 11); it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= q; it.vy *= q;
          if (it.tt > 0.2 || it.y < L.top || it.y > L.H - L.lh * 0.4) { it.y = clamp(it.y, L.top + L.lh * 0.4, L.H - L.lh * 0.4); land(it); }
        } else if (it.state === 'flung' || it.state === 'blown') { it.x += it.vx * dt; it.y += it.vy * dt; it.vy += L.H * (it.state === 'flung' ? 2 : 0.8) * dt; it.rot += it.spin * dt; }
        else if (it.state === 'seat' && R.t >= it.go) { const k = smooth((R.t - it.go) / it.dur); it.x = mix(it.fx, it.tx, k); it.y = mix(it.fy, it.ty, k); if (k >= 1) { it.state = 'wall'; if (R.gaps.includes(it)) on('land', { it, eye: false, soft: true }); } }
        if ((it.x + it.w < -10 && (it.state === 'fly' || it.state === 'stuck') && !it.float) || !solid(it) && (it.y > L.H + 200 || it.x > L.W * 1.6 || it.x + it.w < -L.W * 0.6)) R.items.splice(i, 1);
      }
    }

    R.tick = function (dt) {
      if (R.result) return;
      R.t += dt;
      for (const p of pend.filter((x) => x.at <= R.t)) { pend.splice(pend.indexOf(p), 1); p.fn(); if (R.result) return; }
      if (R.phase === 'bury') { itemsTick(dt); buryTick(dt); return; }
      if (R.phase !== 'play') return;
      R.clock += dt;
      R.slow = R.scene && R.scene.hit ? 0.12 : 1; R.grace = Math.max(0, R.grace - dt);
      if (R.scene) sceneTick(R.scene, dt);
      else {
        if (script.length && R.clock >= script[0].at && !R.hand) { const e = script.shift(); if (e.kind === 'hands') { R.hands = true; handAt = R.clock; } else begin(e); }
        else if (!mv && !R.hand && (R.clock > moveAt || calm > K.still)) shift(calm > K.still);
        if (R.hands && !R.scene) handTick(dt);
      }
      stand(dt); itemsTick(dt);
      spawnAt -= dt * R.slow; if (spawnAt <= 0) { const y = R.items.filter((it) => it.state === 'fly').length < (R.L.touch ? 11 : 16) ? lane() : null; if (y != null) spawn(y); spawnAt = K.every * (0.7 + rnd() * 0.6) * (R.clock < 2 || R.grace > 0 ? 0.35 : 1); }

      // 叠厚了自己塌
      if (R.pile) { R.pile.t += dt; if (R.pile.t > 0.42) { const got = R.items.filter((it) => it.state === 'stuck'); for (const it of got) { it.state = 'flung'; it.vx = (rnd() - 0.6) * R.L.W * 0.3; it.vy = R.L.H * 0.05; it.spin = (rnd() - 0.5) * 3; } R.toppled++; if (!R.scene) { R.stare = Math.max(R.stare, Math.min(0.98, K.fall + 0.06 * (R.toppled - 1))); R.lunge = R.stare; R.near = Math.min(STEP[R.step], R.near + 0.1); beatT = 0.1; } on('topple', { got, eye: R.pile.eye }); R.pile = null; } }

      // 两只眼睛各露出来多少
      const ex = R.eyes.map((e, i) => { R.cov[i] = covered(e); return R.blind || R.dark || R.open[i] < 0.5 ? 0 : smooth((HIDE - R.cov[i]) / 0.4); });
      const both = ex[0] > 0.05 && ex[1] > 0.05; R.ex = ex; R.seen = R.scene ? 0 : (ex[0] > 0.05 ? 1 : 0) + (ex[1] > 0.05 ? 1 : 0);
      for (const it of R.items) if (it.on && it.state !== 'fly') { it.hid += dt; if (!R.bestHold || it.hid > R.bestHold.secs) R.bestHold = { line: it.line, secs: it.hid }; }
      if (R.scene || R.grace > 0 || R.clock < 2.4) { R.lunge += (R.stare - R.lunge) * Math.min(1, dt * 4) * (R.scene ? 0 : 1); return; }
      if (both) R.stare += dt / mix(K.stare[0], K.stare[1], R.near) / (R.L.touch ? 0.88 : 1) * mix(0.35, 1, (ex[0] + ex[1]) / 2);
      else if (R.seen) R.stare = R.stare > ONE ? Math.max(ONE, R.stare - dt / K.cool / 2) : Math.min(ONE, R.stare + dt / K.one * mix(0.35, 1, ex[0] + ex[1]));
      else R.stare = Math.max(0, R.stare - dt / K.cool);
      calm = R.seen ? 0 : calm + dt;
      R.near = Math.min(STEP[R.step], R.near + dt * (R.seen ? 0.022 * R.seen : 0.006));
      // 一下一下逼上来，越来越密
      if (R.seen) { beatT -= dt; if (beatT <= 0) { beatT = mix(0.72, 0.17, R.stare); R.lunge = R.stare; on('beat', R.stare); } } else { beatT = 0.12; R.lunge = Math.min(R.lunge, R.stare); }
      if (R.stare >= 1) { lose(); return; }
      if (R.clock >= K.secs) bury();
    };
    // 跳到第几段（只给试玩页）
    R.skip = function (to) {
      const done = { two: ['two'], lurch: ['lurch'], dim: ['dim'], hands: ['hands'], near: null, bury: null, lose: null }; if (!(to in done)) return;
      const i = done[to] ? script.findIndex((e) => e.kind === done[to][0]) : to === 'near' ? 5 : 6;
      for (const e of script.splice(0, i)) { if (e.kind === 'lurch') R.step++; if (e.kind === 'two') { R.two = true; R.open[1] = 1; } if (e.kind === 'dim') R.dim = true; if (e.kind === 'hands') R.hands = true; }
      R.near = R.step ? STEP[R.step] - 0.1 : 0.1; R.clock = script.length ? script[0].at - 1.2 : to === 'lose' ? 45 : K.secs - 0.8; if (to === 'lose') R.stare = 0.8; moveAt = R.clock + 2; handAt = R.clock + 1; P.z = zOf(R.L, R.near);
    };
    R.eyes = eyesAt(R.L, P);
    // 开场时屏幕上已经飘着几条。guide：头一回玩，留一条停在手边等他抓
    R.fill = (guide, tail) => {
      const L = R.L;
      if (guide) { const ys = rowsY(), want = L.H * (L.touch ? 0.66 : 0.62), y = ys.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]; let it; do it = make(next()); while (it.n < 3 || it.n > 7); it.y = y; it.x = L.W * 0.9; it.tail = tail; it.wait = L.touch ? (L.W - it.w - tail) / 2 : L.W * 0.5 - it.w / 2; R.items.push(it); R.guide = it; }
      const used = new Set(R.items.map((it) => it.y)); let n = 0;
      for (let i = 0; i < 40 && n < (L.touch ? 6 : 9); i++) { const y = lane(); if (y == null) break; if (used.has(y)) continue; used.add(y); n++; spawn(y, L.W * (0.2 + rnd() * 0.75)); }
    };
    return R;
  }

  const API = { core, layout, eyesAt, zOf, charW, split, rng, plan, TUNE, HIDE, ONE, PILE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ------------------------------------------------------------------ 接到小游戏框架上
  const WW = root.WW, G = WW.games;
  G.shield = Object.assign({ tonight, chanted: () => chanted() }, API);

  // 今晚公屏上真的说过的话。只认公屏那份记录和公屏列表里摆着的，私聊、提问箱、系统提示、被删掉的、她自己的都不要
  const NOT = new Set(['her', 'system', 'notice', 'deleted', 'recall', 'gift', 'qbox', 'photo', 'clip', 'fu', 'pat', 'typing', 'gap']);
  function tonight() {
    const C = WW.ui.chat, st = G.st(), me = G.myName(), out = [], key = new Set();
    const add = (user, text, self, avatar) => {
      text = String(text ?? '');
      const n = split(text).length, k = user + '\n' + text;
      if (!text.trim() || n > 24 || (!self && /[，,]/.test(text)) || /[\r\n]/.test(text) || key.has(k)) return;       // 太长的整句不用，也不截短
      key.add(k); out.push({ user, text, self: !!self, avatar: avatar || null });
    };
    for (const m of st.msgs || []) add(me, m.text, true, st.avatar);
    for (const m of C.savedLog()) { const self = m.self || m.kind === 'self'; if (!NOT.has(m.kind) && !m.her && !m.anon) add(self ? me : m.user, m.text, self, m.avatar); }
    // 再往上翻：他进来以前大家聊的，也都摆在公屏上
    for (const m of WW.chat.data.scrollback.today) if (m.kind === 'viewer') add(m.user, m.text, false, m.avatar);
    return out;
  }
  // 他刷过「弹幕护体」没有
  const chanted = () => (G.st().msgs || []).concat(WW.ui.chat.savedLog().filter((m) => m.self || m.kind === 'self')).some((m) => /弹幕\s*护体|护体护体/.test(m.text || ''));

  G._def('shield', async function (g) {
    const o = g.opts, lines = o.lines || tonight();
    if (!lines.length) return { result: 'quit', reason: 'load', detail: Object.assign(g.detail, { error: 'nobody spoke' }) };
    const mod = await import(G.asset('js/games/vr/shield3d.js') + '?v=2');
    const show = await mod.open(g, API, { lines, chanted: o.chanted != null ? !!o.chanted : chanted() });
    await g.intro({ title: '弹幕护体' });
    await g.wait(show.ready, 9000);          // 要用的脸和眼睛都备好再开局，别在玩的时候卡一下
    let again = !!o.assist, last = null, runs = 0, touched = 0;
    for (;;) {
      runs++; g.round(runs);
      last = await show.play({ again, seed: o.seed != null ? o.seed + runs - 1 : undefined, bot: o.bot, jump: runs === 1 ? o.jump : null, first: runs === 1 });
      touched += last.grabs;
      if (last.win || o.once) break;
      again = true;
      // 输了就地再来：再抓住一条就是下一局。不抓，这一局就算输
      if (!(await show.retry())) break;
    }
    const idle = !last.win && !touched, result = idle ? 'quit' : last.win ? 'win' : 'lose', why = idle ? 'ignored' : last.why;
    Object.assign(g.detail, { runs, secs: Math.round(last.secs) });
    g._endShown = true;
    await show.close();
    g.closePanel({ still: !show.her.away });      // 椅子空着的时候，别打断正在转的空椅子
    g.declare(result, why);
    return { result, reason: why, detail: g.detail };
  });
})(typeof window !== 'undefined' ? window : globalThis);
