// 提问箱 · 第二段起的笔仙板（网页是纸，你的光标就是那支笔）
// 第一段：普通匿名提问箱（director.js 照旧，寞寞在弹幕里念、在弹幕里答）。
// 第二段起：打开提问箱，输入框底下透出一张铅笔画的笔仙纸，桌面悬浮球 #qbox-orb 同步呈现泛黄褶皱笔仙纸与多重铅笔圈「在」；
// 未说「请回」就关掉时，角落留一支轻轻摇晃的铅笔，且 #qbox-orb 边角同步悬停小铅笔，直至说「请回」送走。
// 反复试探核心创伤词时触发躯壳排斥钨丝红震颤冷却（WW.ui.qbox.triggerRejection）。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const Dr = () => WW.director || {};
  const st = () => Dr().st || {};
  const bus = () => WW.bus;
  const au = () => WW.audio;
  const now = () => Date.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const chars = (s) => [...String(s || '')].length;
  const norm = (s) => (typeof s === 'string' ? s.replace(/雾雾/g, '寞寞') : s);
  const noHover = () => { try { return root.matchMedia('(hover: none)').matches; } catch (e) { return false; } };
  const SVGNS = 'http://www.w3.org/2000/svg';

  // ---------------------------------------------------------------- 数据
  const DATA = { board: null, py: null, loading: null };
  function loadData() {
    if (DATA.loading) return DATA.loading;
    const get = (p) => fetch('./' + p, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    DATA.loading = Promise.all([get('data/qbox_board.json'), get('data/pinyin_map.json')]).then(([b, m]) => {
      DATA.board = b || { history: [], fallback: {} };
      const inv = new Map(), pos = new Map();
      for (const [sy, cs] of Object.entries((m && m.py) || {})) {
        let i = 0;
        for (const c of cs) { if (!inv.has(c) || i < pos.get(c)) { inv.set(c, sy); pos.set(c, i); } i++; }
      }
      DATA.py = inv;
      return DATA;
    });
    return DATA.loading;
  }

  let syncingOrb = false;
  function syncOrbBixian() {
    if (syncingOrb) return;
    const q = WW.ui && WW.ui.qbox;
    if (!q || !q.setBixianState) return;
    const want = (stage() >= 2 || Boolean(q.isBixian && q.isBixian())) && !st().ended;
    syncingOrb = true;
    try {
      q.setBixianState({
        active: want,
        penLingering: CORNER.on || invited(),
      });
    } finally {
      syncingOrb = false;
    }
  }

  // ---------------------------------------------------------------- 板子
  const NUM = '〇一二三四五六七八九';
  const L1 = 'abcdefghijklm', L2 = 'nopqrstuvwxyz';
  const numeral = (d) => NUM[+d] || d;
  function el(tag, cls, text) { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function cell(k, text, cls) { const s = el('span', 'qbp-c' + (cls ? ' ' + cls : ''), text); s.dataset.k = k; return s; }
  function buildPaper() {
    const p = el('div', 'qbp'); p.setAttribute('aria-hidden', 'true');
    const sheet = el('div', 'qbp-sheet');
    const ink = el('div', 'qbp-ink');
    ink.append(cell('是', '是', 'qbp-yes'), cell('否', '否', 'qbp-no'));
    const nums = el('div', 'qbp-row qbp-num'); for (let i = 0; i < 10; i++) nums.append(cell(String(i), NUM[i]));
    const zai = el('div', 'qbp-zai'); zai.append(cell('在', '在', 'qbp-zc'));
    const r1 = el('div', 'qbp-row qbp-l qbp-l1'); for (const c of L1) r1.append(cell(c, c));
    const r2 = el('div', 'qbp-row qbp-l qbp-l2'); for (const c of L2) r2.append(cell(c, c));
    ink.append(nums, zai, r1, r2);
    const strip = el('div', 'qbp-strip');
    const marks = doc.createElementNS(SVGNS, 'svg'); marks.setAttribute('class', 'qbp-marks');
    sheet.append(ink, marks, strip);
    p.append(sheet);
    return { root: p, sheet, ink, strip, marks };
  }
  function ensureDefs() {
    if (doc.getElementById('qbp-defs')) return;
    const s = doc.createElementNS(SVGNS, 'svg'); s.id = 'qbp-defs'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.position = 'absolute';
    s.innerHTML = '<filter id="qbp-graphite" x="-5%" y="-5%" width="110%" height="110%">'
      + '<feTurbulence type="fractalNoise" baseFrequency="1.35" numOctaves="2" seed="11" result="n"/>'
      + '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.9 1.55" result="m"/>'
      + '<feComposite in="SourceGraphic" in2="m" operator="in" result="g"/>'
      + '<feDisplacementMap in="g" in2="n" scale="1.3" xChannelSelector="R" yChannelSelector="G"/></filter>';
    doc.body.append(s);
  }
  function mark(B, c, kind) {
    if (!B || !c) return;
    const sr = B.sheet.getBoundingClientRect(), r = c.getBoundingClientRect();
    const cx = r.left + r.width / 2 - sr.left, cy = r.top + r.height / 2 - sr.top;
    B.marks.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    const path = doc.createElementNS(SVGNS, 'path');
    let d;
    if (kind === 'dot') {
      const w = rand(5, 8), y = cy + r.height * 0.42;
      d = `M${(cx - w / 2).toFixed(1)} ${(y + rand(-0.6, 0.6)).toFixed(1)} q${(w / 2).toFixed(1)} ${rand(-1.6, 1.2).toFixed(1)} ${w.toFixed(1)} ${rand(-0.8, 0.8).toFixed(1)}`;
    } else {
      const rx = Math.max(r.width, 16) * 0.62 + rand(1, 3), ry = Math.max(r.height, 16) * 0.55 + rand(0.5, 2);
      const pts = [];
      const a0 = rand(0, Math.PI * 2), turns = 1.35;
      for (let i = 0; i <= 28; i++) {
        const a = a0 + (i / 28) * Math.PI * 2 * turns;
        const k = 1 + 0.05 * Math.sin(i * 1.7) + (i / 28) * 0.06;
        pts.push(`${(cx + Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`);
      }
      d = 'M' + pts.join(' L');
    }
    path.setAttribute('d', d);
    path.setAttribute('class', 'qbp-mk' + (kind === 'dot' ? ' dot' : ''));
    B.marks.append(path);
    try {
      const L = path.getTotalLength();
      path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
      path.getBoundingClientRect();
      path.style.transition = `stroke-dashoffset ${kind === 'dot' ? 160 : 420}ms ease-out`;
      path.style.strokeDashoffset = '0';
    } catch (e) { /* ignore */ }
    c.classList.add('hit');
    setTimeout(() => { c.classList.remove('hit'); c.classList.add('was'); }, kind === 'dot' ? 700 : 1600);
  }
  function stripWrite(B, ch) {
    if (!B) return;
    const s = el('span', 'qbp-w', ch);
    B.strip.append(s);
    requestAnimationFrame(() => s.classList.add('on'));
  }

  // ---------------------------------------------------------------- 笔（画出来的光标）
  const PEN_SVG = '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">'
    + '<defs><linearGradient id="qbp-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eee8d8"/><stop offset=".45" stop-color="#dcd3bb"/><stop offset="1" stop-color="#a99f86"/></linearGradient>'
    + '<linearGradient id="qbp-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd0cc"/><stop offset=".5" stop-color="#8d8f8a"/><stop offset="1" stop-color="#5d5f5b"/></linearGradient></defs>'
    + '<g transform="translate(3 45) rotate(-52)">'
    + '<path d="M0 0 L6.5 -1.5 L6.5 1.5 Z" fill="#33322f"/>'
    + '<path d="M6.5 -1.5 L13 -3.5 L13 3.5 L6.5 1.5 Z" fill="#d8c19c"/>'
    + '<path d="M9.5 -2.4 L13 -3.5 L13 -1.2 Z" fill="#c9ae84" opacity=".7"/>'
    + '<rect x="13" y="-3.5" width="30" height="7" fill="url(#qbp-wood)"/>'
    + '<rect x="13" y="-3.5" width="30" height="1.1" fill="#fff" opacity=".4"/>'
    + '<rect x="19" y="-.5" width="17" height=".7" fill="#8a816c" opacity=".35"/>'
    + '<rect x="43" y="-3.7" width="5" height="7.4" fill="url(#qbp-metal)"/>'
    + '<rect x="48" y="-3.5" width="4.6" height="7" rx="1.6" fill="#b4a29a"/>'
    + '</g></svg>';
  const TIP = { x: 3, y: 45 };
  const P = { layer: null, el: null, x: 0, y: 0, s: 1, rot: 0, on: false };
  function layer() {
    if (P.layer && P.layer.isConnected) return P.layer;
    ensureDefs();
    P.layer = el('div', 'qbp-layer'); P.layer.setAttribute('aria-hidden', 'true');
    P.el = el('div', 'qbp-pen'); P.el.innerHTML = PEN_SVG;
    P.layer.append(P.el);
    doc.body.append(P.layer);
    return P.layer;
  }
  function penSize() { return root.innerWidth < 600 ? 0.84 : 0.8; }
  function place(x, y, s, rot) {
    P.x = x; P.y = y; if (s != null) P.s = s; if (rot != null) P.rot = rot;
    const k = penSize() * P.s;
    P.el.style.transform = `translate(${(x - TIP.x).toFixed(2)}px, ${(y - TIP.y).toFixed(2)}px) rotate(${P.rot.toFixed(2)}deg) scale(${k.toFixed(3)})`;
  }
  function penShow(x, y) { layer(); P.el.classList.remove('lift', 'corner'); place(x, y, 1, 0); P.el.classList.add('on'); P.on = true; }
  function penHide() { if (!P.el) return; P.el.classList.remove('on', 'lift'); P.on = false; }
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const jx = (t) => 0.55 * Math.sin(t / 97) + 0.35 * Math.sin(t / 41 + 1.3);
  const jy = (t) => 0.5 * Math.sin(t / 83 + 0.7) + 0.3 * Math.sin(t / 37);
  function scratch(o = {}) {
    try { au()?.sfx?.('pencil_glide', { rate: o.rate || rand(0.93, 1.07), gain: o.gain != null ? o.gain : rand(-3, 0), delay: o.delay || 0 }); } catch (e) { /* ignore */ }
  }
  function glide(S, x, y, o = {}) {
    return new Promise((res) => {
      if (!alive(S)) return res(false);
      const x0 = P.x, y0 = P.y, s0 = P.s, s1 = o.s != null ? o.s : P.s;
      const dist = Math.hypot(x - x0, y - y0);
      const ms = o.ms || Math.max(320, Math.min(900, 220 + dist * 2.3));
      const bend = (o.bend != null ? o.bend : rand(-0.12, 0.12)) * dist;
      const nx = dist ? -(y - y0) / dist : 0, ny = dist ? (x - x0) / dist : 0;
      const tilt = Math.max(-7, Math.min(7, (x - x0) * 0.05));
      if (o.sound !== false && dist > 3) { scratch(o); if (ms > 560) scratch({ delay: ms / 2000, gain: rand(-5, -2) }); }
      const t0 = performance.now();
      const step = (t) => {
        if (!alive(S)) return res(false);
        const u = Math.min(1, (t - t0) / ms), e = ease(u), b = Math.sin(Math.PI * u) * bend;
        place(x0 + (x - x0) * e + nx * b + jx(t), y0 + (y - y0) * e + ny * b + jy(t), s0 + (s1 - s0) * e, tilt * Math.sin(Math.PI * u));
        if (u < 1) requestAnimationFrame(step); else res(true);
      };
      requestAnimationFrame(step);
    });
  }
  function hold(S, ms) {
    return new Promise((res) => {
      const x = P.x, y = P.y, t0 = performance.now();
      const step = (t) => {
        if (!alive(S)) return res(false);
        place(x + jx(t) * 0.8, y + jy(t) * 0.8);
        if (t - t0 < ms) requestAnimationFrame(step); else { place(x, y); res(true); }
      };
      requestAnimationFrame(step);
    });
  }
  function circle(S, cx, cy, r, loops = 1, msPer = 1500) {
    return new Promise((res) => {
      if (!alive(S)) return res(false);
      const a0 = Math.atan2(P.y - cy, P.x - cx);
      const t0 = performance.now(), total = loops * msPer;
      let nextSnd = 0;
      const step = (t) => {
        if (!alive(S)) return res(false);
        const el_ = t - t0, u = Math.min(1, el_ / total);
        if (el_ >= nextSnd) { scratch({ gain: rand(-6, -3), rate: rand(0.9, 1.0) }); nextSnd += msPer / 3; }
        const a = a0 + u * loops * Math.PI * 2;
        const rr = r * (1 + 0.06 * Math.sin(u * 9));
        place(cx + Math.cos(a) * rr + jx(t), cy + Math.sin(a) * rr * 0.82 + jy(t), null, 4 * Math.sin(a));
        if (u < 1) requestAnimationFrame(step); else res(true);
      };
      requestAnimationFrame(step);
    });
  }

  // ---------------------------------------------------------------- 真光标控制
  const ptr = { x: root.innerWidth / 2, y: root.innerHeight / 2, type: 'mouse', at: 0 };
  const onPtr = (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.type = e.pointerType || 'mouse'; ptr.at = now(); };
  doc.addEventListener('pointermove', onPtr, { capture: true, passive: true });
  doc.addEventListener('pointerdown', onPtr, { capture: true, passive: true });
  const usesMouse = () => ptr.type === 'mouse' && !noHover();
  const eat = (e) => { e.preventDefault(); e.stopPropagation(); };
  const EAT = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'touchstart', 'touchend', 'auxclick'];
  function takeCursor(S) {
    const B = S.box;
    if (!B || !B.dlg.isConnected) return false;
    const g = el('div', 'qbp-glass');
    for (const t of EAT) g.addEventListener(t, eat, { capture: true, passive: false });
    B.dlg.append(g);
    B.dlg.classList.add('qbp-penon');
    S.glass = g;
    if (B.area) { B.area.readOnly = true; try { B.area.blur(); B.dlg.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    root.addEventListener('keydown', S.onKey = (e) => { if (e.key === 'Escape' && WW.ui?.qbox?.isOpen?.()) WW.ui.qbox.close(); }, true);
    return true;
  }
  function giveCursor(S) {
    if (S.glass) { S.glass.remove(); S.glass = null; }
    if (S.box) { S.box.dlg.classList.remove('qbp-penon'); if (S.box.area) S.box.area.readOnly = false; }
    if (S.onKey) { root.removeEventListener('keydown', S.onKey, true); S.onKey = null; }
  }
  function startPoint(B) {
    const r = B.dlg.getBoundingClientRect(), pr = B.paper.sheet.getBoundingClientRect();
    if (usesMouse() && ptr.x >= r.left && ptr.x <= r.right && ptr.y >= r.top && ptr.y <= r.bottom) return { x: ptr.x, y: ptr.y };
    return { x: pr.left + pr.width * 0.5 + rand(-20, 20), y: pr.top + pr.height * 0.62 };
  }

  // ---------------------------------------------------------------- 一次打开
  let cur = null;
  let sess = null;
  let TOK = 0;
  let coreWoundProbes = 0;
  const CORE_WOUND_RX = /(尸体|凶手|杀了|死在|868.*真相|原主播.*是谁|筒子楼.*死|门后面是什么)/;
  const alive = (S) => !!S && S === sess && !S.dead;
  const invited = () => !!st().qbox?.penInvited;
  function setInvited(v) { const q = st().qbox; if (q) { q.penInvited = !!v; Dr().save?.(); } syncOrbBixian(); }
  function stage() { return st().stage || (+doc.documentElement.dataset.stage) || 1; }

  function onOpen() {
    const dlg = doc.querySelector('.mw-qbox .dlg-qbox');
    cur = null;
    syncOrbBixian();
    if (!dlg) return;
    if ((stage() < 2 && !WW.ui?.qbox?.isBixian?.()) || st().ended) { restoreHistory(); return; }
    loadData();
    const area = dlg.querySelector('.qb-area');
    const ta = dlg.querySelector('.qb-area textarea');
    if (!area || !ta) return;
    ensureDefs();
    const paper = buildPaper();
    area.prepend(paper.root);
    dlg.classList.add('qbp-board');
    const entry = dlg.querySelector('.qb-entry'), et = entry ? entry.textContent : '', cut = et.search(/[，,]/);
    if (entry && cut > 0 && !entry.querySelector('.qbp-strike')) {
      entry.textContent = et.slice(0, cut + 1);
      entry.append(el('s', 'qbp-strike', et.slice(cut + 1)));
    }
    cur = { dlg, area: ta, wrapEl: area, paper, board: true, at: now() };
    requestAnimationFrame(() => requestAnimationFrame(() => paper.root.classList.add('in')));
    DATA.loading.then(() => { if (cur && cur.dlg === dlg) boardHistory(); });
  }
  function onClose() {
    const was = cur; cur = null;
    const S = sess && !sess.dead ? sess : null;
    if (S) { S.dead = true; giveCursor(S); sess = null; relax(); }
    const stay = invited() && !pendingSend();
    if (S && P.on && !S.leaving) { if (stay) toCorner(() => { cornerOn(false); syncOrbBixian(); }); else { penHide(); syncOrbBixian(); } return; }
    if (was && stay) cornerOn(true);
    syncOrbBixian();
  }
  const relax = () => { try { const d = Dr(); if (d) d.qboxBusyUntil = now() + 3000; } catch (e) { /* ignore */ } };

  // ---------------------------------------------------------------- 历史
  function fmtA(a, n) {
    let s = norm(String(a || ''));
    if (/^\d+$/.test(s)) s = [...s].map(numeral).join('');
    return n ? `${s} ×${n}` : s;
  }
  function boardHistory() {
    const q = WW.ui?.qbox; if (!q) return;
    const mine = (st().qbox?.board || []).slice(-12).reverse().map((x) => ({ q: norm(x.q), a: fmtA(x.a), at: x.at }));
    const old = (DATA.board?.history || []).map((x) => ({ q: norm(x.q), a: fmtA(x.a, x.n), daysAgo: x.daysAgo }));
    q.setHistory(mine.concat(old));
  }
  function restoreHistory() {
    const q = WW.ui?.qbox, qa = WW.ui?.qaJson; if (!q || !qa) return;
    q.setHistory(Array.isArray(qa) ? qa : qa.answered || qa.items || []);
  }

  // ---------------------------------------------------------------- 答案 → 板上的一串动作
  function qType(q) {
    if (/ai|AI|人工智能|机器人|真人|程序/.test(q)) return 'ai';
    if (/为什么|为啥|怎么会|干嘛要/.test(q)) return 'why';
    if (/什么时候|多久|哪天|多长时间|多大了|几岁/.test(q)) return 'when';
    if (/谁/.test(q)) return 'who';
    if (/怎么|如何|怎样|咋/.test(q)) return 'how';
    if (/吗|么|是不是|会不会|能不能|有没有|可不可以|要不要|喜不喜欢|[？?]$/.test(q)) return 'yesno';
    if (/什么|啥/.test(q)) return 'what';
    return 'other';
  }
  const YES = /^(是|对|嗯|会|有|能|要|可以|当然|是的|对的|会的|有的|能的|好)$/;
  const NO = /^(否|不|不是|不会|没有|没|不能|不要|别|不对|不行|不在|没有了)$/;
  const CN = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  function cnNum(s) {
    if (!/^[〇零一二两三四五六七八九十百]+$/.test(s) || /^两$/.test(s)) return null;
    if (!/[十百]/.test(s)) return [...s].map((c) => CN[c]).join('');
    const m = s.match(/^(?:([一二两三四五六七八九])百)?(?:([一二三四五六七八九]?)十)?([一二三四五六七八九])?$/);
    if (!m) return null;
    const n = (m[1] ? CN[m[1]] * 100 : 0) + (s.includes('十') ? (m[2] ? CN[m[2]] : 1) * 10 : 0) + (m[3] ? CN[m[3]] : 0);
    return String(n);
  }
  function shape(raw) {
    let t = norm(String(raw || '').trim());
    t = t.replace(/[\s　"“”'‘’「」『』《》（）()【】\[\]…~～.。,，!！?？:：;；、·\-—]/g, '');
    t = t.replace(/^(嗯+|啊|哦|唔)(?=.)/, '').replace(/(呀|啊|吧|哦|呢|嘛|啦|哈|嗯|的呀|喔)+$/, '');
    if (!t) return null;
    if (YES.test(t)) return { kind: 'yes', text: '是' };
    if (NO.test(t)) return { kind: 'no', text: '否' };
    if (t === '在') return { kind: 'word', text: '在' };
    if (/^\d{1,6}$/.test(t)) return { kind: 'digits', text: t };
    const cn = cnNum(t); if (cn && cn.length <= 6) return { kind: 'digits', text: cn };
    const units = [...t];
    if (units.length > 4) return null;
    for (const c of units) if (!/\d/.test(c) && !(DATA.py && DATA.py.has(c))) return null;
    return { kind: 'word', text: t };
  }
  function fallback(q) {
    const F = DATA.board?.fallback || {};
    const ty = qType(q), sk = stage() >= 3 ? 's3' : 's2';
    const pool = (F[ty] && F[ty][sk]) || (F.other && F.other[sk]) || ['在'];
    return shape(pick(pool)) || { kind: 'word', text: '在' };
  }
  const SENDOFF_RX = () => Dr().SENDOFF || /(请回|你可以走了|送你走|送走你|你走吧|寞寞再见|雾雾再见|笔仙请回|请你走|离开吧)/;
  const PIN_QUERY_RX = /(一楼|1楼|1F|楼下|大门|铁门|防盗门|门禁|密码锁|四位).*(密码|几号|多少|怎么开|是什么)|(密码).*(多少|几|是什么|一楼|1楼|1F|楼下|铁门|大门|防盗门)/i;
  const INNOCENT_ROOM_CURIOSITY_RX = /(亮灯的房间是什么|晚上有人住吗|房间大不大|宿管|多少钱|隔音)/i;
  const ROOM_SOLUTION_RX = /(真门|生路|正确的门|哪扇门能走|(你|主播|寞寞|原主播).{0,6}住.{0,6}(哪一?间|几零几|几楼|几号|房号|门牌)|第0天.{0,6}(几零几|哪间|门牌|房号)|(门牌号|房间号|几零几|几楼几号).{0,6}(真|安全|能走|出口|你.{0,4}住|主播))/i;
  const OUT_OF_FRAME_RX = /(报警|警察|110|医院|新闻|热搜|股票|国家|政府|现实世界|外面的世界|大模型|提示词|prompt|deepseek|chatgpt|claude|源代码|服务器)/i;

  function classifyBoundaryOrClue(q) {
    const t = String(q || '').trim();
    if (!t) return null;
    const s = st();
    const rs = WW.runState?.get?.() || {};
    // #20: 1F PIN on Bixian board — never leaks unless returning from underworld retreat
    if (PIN_QUERY_RX.test(t)) {
      const visited = Boolean(s.visitedUnderworld || s.saw1fNotice || rs.saw1fInnerNotice);
      if (visited && rs.doorPin) {
        return {
          type: 'pin_retreat',
          motion: 'stare_silent',
          boardAns: { kind: 'digits', text: String(rs.doorPin), why: 'pin_retreat' },
        };
      }
      const isYn = /(是不是|对不对|吗|嘛)\s*[?？]*$/.test(t);
      return {
        type: 'pin_refuse',
        motion: stage() <= 2 ? 'qbox_casual_brush_off' : 'qbox_boundary_lean_bite',
        boardAns: isYn ? { kind: 'no', text: '否', why: 'pin_refuse' } : (shape('不用下楼') || { kind: 'no', text: '否', why: 'pin_refuse' }),
      };
    }
    // #20: Asking QBox explicitly for the true-door room number honors 'has to answer' on the board while tainting qboxSolutionNotAsked = false
    if (!INNOCENT_ROOM_CURIOSITY_RX.test(t) && ROOM_SOLUTION_RX.test(t)) {
      WW.runState?.taint?.({ qboxSolutionNotAsked: false });
      const roomDigits = String(rs?.trueRoom?.label || '411').replace(/^0+/, '') || '411';
      return {
        type: 'room_solution_taint',
        motion: 'stare_silent',
        boardAns: { kind: 'digits', text: roomDigits, why: 'room_clue' },
      };
    }
    // E17: Out-of-frame real-world / meta boundary questions circle '在' on the board without typing in public chat
    if (OUT_OF_FRAME_RX.test(t)) {
      return {
        type: 'out_of_frame',
        motion: stage() <= 2 ? 'qbox_casual_brush_off' : 'qbox_boundary_lean_bite',
        boardAns: { kind: 'word', text: '在', why: 'out_of_frame' },
      };
    }
    return null;
  }

  function special(q) {
    const t = String(q || '').trim();
    const bc = classifyBoundaryOrClue(t);
    if (bc) {
      try { WW.stage?.play?.(bc.motion, { now: true, force: true }); } catch (e) { /* ignore */ }
      if (bc.type === 'room_solution_taint') {
        try { WW.mogents?.syncSessionState?.({ qbox_solution_not_asked: false }); } catch (e) { /* ignore */ }
      }
      try {
        WW.mogents?.v6Step?.({ act: stage(), channel: 'qbox', text: t }, { autoApply: true });
      } catch (e) { /* ignore */ }
      return bc.boardAns;
    }
    if (/^小林(在哪|在哪儿|还在吗|在不在)[?？。!！]*$/.test(t)) return { kind: 'word', text: '在', why: 'xiaolin' };
    if (/^(你|寞寞|雾雾|主播)?(在哪|在哪儿|在哪里|在什么地方)[?？]*$|^\bwhere\b/i.test(t)) return { kind: 'out', why: 'where' };
    if (/^(现在)?(几点|什么时间|现在时间)(了)?[?？]*$|\bwhat time\b/i.test(t)) {
      const d = new Date(); const s = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
      return { kind: 'digits', text: s, why: 'time' };
    }
    if (/^(你是谁|你谁|你到底是谁|你是什么东西)[?？]*$|\bwho are you\b/i.test(t)) return { kind: 'who', why: 'who' };
    if (/^(你)?在(吗|么|嘛|不在)[?？。!！]*$|^你还在吗[?？]*$/.test(t)) return { kind: 'word', text: '在', why: 'zaima' };
    return null;
  }
  async function fromBackend(q) {
    const s = st();
    if (WW.mogents && typeof WW.mogents.v6Step === 'function') {
      const v6 = await WW.mogents.v6Step(
        { act: s.stage || 2, channel: 'qbox', text: q, player_name: s.name || '' },
        { autoApply: true, timeoutMs: 7500 },
      ).catch(() => null);
      if (v6 && v6.ok) {
        const vLine = Array.isArray(v6.reply) && v6.reply[0] ? String(v6.reply[0]).trim() : '';
        if (vLine) {
          return shape(vLine) || { kind: 'word', text: '在' };
        }
      }
    }
    try {
      const j = await WW.api?.turn?.('qbox', 'qbox_bixian', {
        name: s.name || '', reading: s.reading || '',
        msgs: [{ id: 'q', user: s.name || '匿名', text: q, self: true }],
        question: q, must: true, stage: s.stage || 2,
        recent: WW.chat?.recentForApi?.() || [], alive: WW.chat?.aliveList?.() || [], facts: WW.store?.get?.('facts', []) || [],
        state: Object.assign({}, Dr().liveState?.() || {}), last_openers: [],
      }, 11000);
      if (j && j.safety) { bus()?.emit('safety'); return { kind: 'none' }; }
      const line = j && j.ok && j.beat && Array.isArray(j.beat.reply) ? j.beat.reply.filter(Boolean)[0] : '';
      return shape(line);
    } catch (e) { return null; }
  }

  // ---------------------------------------------------------------- 划
  function cellEl(S, k) { return S.box?.paper?.ink?.querySelector(`.qbp-c[data-k="${k}"]`) || null; }
  function centerOf(c) { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2 + rand(-2.5, 2.5), y: r.top + r.height * 0.55 + rand(-2, 2) }; }
  async function toCell(S, k, dwell, kind) {
    const c = cellEl(S, k); if (!c) return false;
    const p = centerOf(c);
    if (!(await glide(S, p.x, p.y))) return false;
    mark(S.box.paper, c, kind || (/^[a-z]$/.test(k) ? 'dot' : 'ring'));
    return hold(S, dwell || rand(420, 620));
  }
  async function spellWord(S, word) {
    for (const ch of [...word]) {
      if (!alive(S)) return false;
      if (/\d/.test(ch)) { if (!(await toCell(S, ch, rand(420, 560), 'ring'))) return false; stripWrite(S.box.paper, numeral(ch)); continue; }
      const sy = DATA.py?.get(ch) || '';
      for (const L of sy.replace(/ü/g, 'v')) { if (!(await toCell(S, L))) return false; }
      if (ch === '在') { if (!(await toCell(S, '在', rand(900, 1200), 'ring'))) return false; }
      else { await hold(S, rand(220, 360)); scratch({ gain: -7, rate: 0.9 }); }
      stripWrite(S.box.paper, ch);
      if (!(await hold(S, rand(380, 620)))) return false;
    }
    return true;
  }
  async function play(S, a) {
    if (!a || a.kind === 'none') return true;
    if (a.kind === 'yes' || a.kind === 'no') return toCell(S, a.kind === 'yes' ? '是' : '否', rand(1300, 1700), 'ring');
    if (a.kind === 'digits') {
      for (const d of a.text) { if (!(await toCell(S, d, rand(460, 620), 'ring'))) return false; stripWrite(S.box.paper, numeral(d)); }
      return true;
    }
    if (a.kind === 'who') {
      const c = cellEl(S, '在'); if (!c) return false;
      const p = centerOf(c);
      if (!(await glide(S, p.x + 26, p.y))) return false;
      if (!(await circle(S, p.x, p.y, 26, 2, 1700))) return false;
      return toCell(S, '在', rand(1600, 2000), 'ring');
    }
    if (a.kind === 'out') return goOut(S);
    return spellWord(S, a.text);
  }
  async function goOut(S) {
    const pr = S.box.paper.sheet.getBoundingClientRect(), dr = S.box.dlg.getBoundingClientRect();
    const x = Math.max(pr.left + 30, Math.min(pr.right - 30, P.x + rand(-20, 20)));
    if (!(await glide(S, x, pr.bottom - 10, { ms: 900 }))) return false;
    if (!(await hold(S, 500))) return false;
    const vh = root.innerHeight;
    const y2 = Math.min(vh - 26, dr.bottom + (vh - dr.bottom) * 0.55 + 40);
    P.el.classList.add('near');
    scratch({ rate: 0.82, gain: -1 }); scratch({ rate: 0.78, gain: -4, delay: 0.42 });
    if (!(await glide(S, x + rand(-30, 30), y2, { ms: 1500, s: root.innerWidth < 600 ? 1.9 : 1.75, sound: false, bend: 0.05 }))) return false;
    return hold(S, 3000);
  }
  function firstWord(s) {
    const t = String(s || '').replace(/[^\u4e00-\u9fff\d]/g, '');
    if (!t) return '';
    const ok = (w) => [...w].every((c) => /\d/.test(c) || DATA.py?.has(c));
    try {
      if (root.Intl && Intl.Segmenter) {
        const seg = new Intl.Segmenter('zh', { granularity: 'word' }).segment(t)[Symbol.iterator]().next().value;
        const w = seg && seg.segment ? [...seg.segment].slice(0, 3).join('') : '';
        if (chars(w) >= 2 && ok(w)) return w;
      }
    } catch (e) { /* ignore */ }
    return [...t].filter((c) => /\d/.test(c) || DATA.py?.has(c)).slice(0, 2).join('');
  }
  async function eraseStrip(S) {
    const s = S.box?.paper?.strip; if (!s || !s.childNodes.length) return;
    try { au()?.sfx?.('erase', { bus: 'fx', gain: -6 }); } catch (e) { /* ignore */ }
    s.classList.add('rub');
    await sleep(900);
    s.innerHTML = ''; s.classList.remove('rub');
  }
  async function release(S) {
    if (!alive(S)) return;
    const B = S.box, r = B.dlg.getBoundingClientRect();
    if (usesMouse()) {
      const x = Math.max(r.left + 4, Math.min(r.right - 4, ptr.x)), y = Math.max(r.top + 4, Math.min(r.bottom - 4, ptr.y));
      await glide(S, x, y, { s: 1, ms: Math.max(320, Math.min(700, Math.hypot(x - P.x, y - P.y) * 1.6)) });
      if (!alive(S)) return;
      P.el.classList.remove('near');
      penHide();
      giveCursor(S);
    } else {
      P.el.classList.remove('near');
      P.el.classList.add('lift');
      await sleep(650);
      if (!alive(S)) return;
      penHide();
      giveCursor(S);
    }
    if (B.paper) B.paper.root.classList.remove('up');
  }

  async function ask(text, opts = {}) {
    const B = cur;
    const t = String(text || '').trim();
    if (!B || !t) return;
    // 反复试探核心创伤词时触发躯壳排斥钨丝红震颤冷却
    if (stage() >= 3 && CORE_WOUND_RX.test(t)) {
      coreWoundProbes++;
      if (coreWoundProbes >= 2 && WW.ui?.qbox?.triggerRejection) {
        setTimeout(() => WW.ui.qbox.triggerRejection(9, '躯壳排斥反应：笔尖剧烈震颤，拒绝继续触碰该词'), 1600);
      }
    }
    if (sess && !sess.dead) { sess.dead = true; giveCursor(sess); }
    const S = (sess = { tok: ++TOK, q: t, deleted: opts.deleted || '', sendoff: !!opts.sendoff, box: B });
    await loadData();
    const small = !S.sendoff && SENDOFF_RX().test(t);
    const sp = S.sendoff || small ? null : special(t);
    const ansP = S.sendoff || small || sp ? Promise.resolve(sp) : fromBackend(t);
    if (!S.sendoff && !small) setInvited(true);
    await sleep(rand(800, 1100));
    if (!alive(S)) return;
    B.paper.strip.innerHTML = '';
    B.paper.root.classList.add('up');
    await sleep(rand(650, 850));
    if (!alive(S) || !takeCursor(S)) return;
    const p0 = startPoint(B);
    penShow(p0.x, p0.y);
    try { au()?.sfx?.('pen_tap', { bus: 'fx', gain: -4 }); } catch (e) { /* ignore */ }
    if (!(await hold(S, rand(700, 1000)))) return;
    if (S.sendoff) {
      await hold(S, 3200);
      await release(S);
      if (alive(S)) sess = null;
      relax();
      return;
    }
    if (small) {
      const pr = B.paper.sheet.getBoundingClientRect();
      const cx = pr.left + pr.width / 2, cy = pr.top + pr.height * 0.45;
      await glide(S, cx + 34, cy);
      await circle(S, cx, cy, 34, 1, 1900);
      if (!alive(S)) return;
      setInvited(false); cornerOff(true);
      S.leaving = true;
      P.el.classList.add('lift');
      scratch({ gain: -6, rate: 0.88 });
      await sleep(900);
      if (!alive(S)) return;
      penHide(); giveCursor(S); B.paper.root.classList.remove('up');
      sess = null; relax();
      return;
    }
    let ans = null, done = false;
    ansP.then((a) => { ans = a; done = true; });
    const c0 = { x: P.x, y: P.y };
    for (let i = 0; i < 8 && (i < 2 || !done); i++) { if (!(await circle(S, c0.x, c0.y - 14, 14, 1, 1450))) return; }
    if (!done) ans = await Promise.race([ansP, sleep(3000).then(() => null)]);
    if (!alive(S)) return;
    if (!ans) ans = fallback(t);
    if (S.deleted) {
      const w = firstWord(S.deleted);
      if (w) {
        if (!(await spellWord(S, w))) return;
        await hold(S, 1300);
        bus()?.emit('story:qboxAnswered', { deleted: true, board: true });
        await eraseStrip(S);
        if (!(await hold(S, rand(600, 900)))) return;
      }
    }
    if (!(await play(S, ans))) return;
    await hold(S, rand(1400, 1800));
    if (!alive(S)) return;
    const q = st().qbox;
    if (q && ans.kind !== 'none') {
      const a = ans.kind === 'out' ? '' : ans.kind === 'who' ? '在' : ans.text;
      if (a) { q.board = (q.board || []).concat({ q: t.slice(0, 40), a, at: now() }).slice(-20); Dr().save?.(); }
    }
    await release(S);
    if (alive(S)) { sess = null; if (cur === B) boardHistory(); }
    relax();
  }

  // ---------------------------------------------------------------- 戏言成谶
  function miniPaper() {
    ensureDefs();
    const w = el('div', 'qbp-mini'); w.setAttribute('aria-hidden', 'true');
    const p = el('div', 'qbp up'), sheet = el('div', 'qbp-sheet'), ink = el('div', 'qbp-ink'), strip = el('div', 'qbp-strip');
    const marks = doc.createElementNS(SVGNS, 'svg'); marks.setAttribute('class', 'qbp-marks');
    sheet.append(ink, marks, strip); p.append(sheet); w.append(p);
    const W = root.innerWidth < 600 ? 190 : 230, H = root.innerWidth < 600 ? 108 : 128;
    const pr = doc.getElementById('player')?.getBoundingClientRect();
    let x = root.innerWidth - W - 16, y = 84;
    if (pr && pr.width > W + 40 && pr.bottom > H + 30 && pr.bottom < root.innerHeight + 4) { x = pr.right - W - 14; y = pr.bottom - H - 14; }
    Object.assign(w.style, { left: Math.round(x) + 'px', top: Math.round(y) + 'px', width: W + 'px', height: H + 'px' });
    doc.body.append(w);
    requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('on')));
    return { root: p, sheet, ink, strip, marks, wrap: w };
  }
  async function writeWord(S, B, chArr) {
    const wd = el('span', 'qbp-wd');
    const sp = chArr.map((ch) => el('span', 'qbp-w', ch));
    wd.append(...sp); B.strip.append(wd);
    for (const x of sp) {
      const r = x.getBoundingClientRect();
      if (!(await glide(S, r.left + r.width * 0.3, r.top + r.height * 0.82, { ms: rand(380, 560) }))) return null;
      x.classList.add('on');
      if (!(await hold(S, rand(160, 300)))) return null;
    }
    return wd;
  }
  async function inscribe(text, o = {}) {
    if (sess && !sess.dead) return false;
    const box = cur && cur.board && cur.dlg.isConnected ? cur : null;
    const S = (sess = { tok: ++TOK, ins: true, box: null });
    const B = box ? box.paper : miniPaper();
    S.box = box || { paper: B, dlg: { isConnected: true, classList: { add() {}, remove() {} } } };
    let ok = false;
    try {
      if (box) {
        B.strip.innerHTML = ''; B.root.classList.add('up');
        await sleep(rand(600, 800));
        if (!alive(S) || !takeCursor(S)) return false;
      } else await sleep(rand(450, 650));
      if (!alive(S)) return false;
      const sr = B.sheet.getBoundingClientRect();
      penShow(sr.left + sr.width * 0.5 + rand(-30, 30), sr.top + sr.height * 0.78);
      try { au()?.sfx?.('pen_tap', { bus: 'fx', gain: -4 }); } catch (e) { /* ignore */ }
      if (!(await hold(S, rand(500, 700)))) return false;
      let t = text;
      if (o.wait) {
        let v, done = false;
        Promise.resolve(o.wait).then((x) => { v = x; done = true; }, () => { v = null; done = true; });
        const cx = sr.left + sr.width * 0.5, cy = sr.top + sr.height * 0.5, t0 = now();
        while (!done && now() - t0 < 9000) { if (!(await circle(S, cx, cy, Math.min(26, sr.height * 0.22), 1, 2100))) return false; }
        t = done ? v : null;
      }
      const chArr = [...norm(String(t || '').trim())].slice(0, 10);
      if (!chArr.length) return false;
      const wd = await writeWord(S, B, chArr);
      if (!wd) return false;
      if (!(await hold(S, rand(500, 800)))) return false;
      const r = wd.getBoundingClientRect();
      mark(B, wd, 'ring');
      if (!(await circle(S, r.left + r.width / 2, r.top + r.height / 2, Math.max(18, r.width * 0.62), 1, 1700))) return false;
      if (o.answer) {
        if (!(await hold(S, 1300))) return false;
        try { au()?.sfx?.('erase', { bus: 'fx', gain: -6 }); } catch (e) { /* ignore */ }
        B.strip.classList.add('rub'); await sleep(900); B.strip.innerHTML = ''; B.strip.classList.remove('rub');
        if (!alive(S)) return false;
        if (!(await writeWord(S, B, [...norm(String(o.answer))].slice(0, 8)))) return false;
      }
      if (!(await hold(S, o.holdMs || rand(2200, 2800)))) return false;
      ok = true;
      return true;
    } finally {
      if (P.el) { P.el.classList.add('lift'); scratch({ gain: -8, rate: 0.9 }); }
      setTimeout(() => { if (sess === S || !sess || sess.dead) penHide(); }, 650);
      if (box) { giveCursor(S); setTimeout(() => B.root.classList.remove('up'), ok ? 2600 : 400); }
      else { const w = B.wrap; setTimeout(() => { w.classList.add('off'); setTimeout(() => w.remove(), 1500); }, ok ? 1800 : 300); }
      if (sess === S) sess = null;
      relax();
    }
  }

  // ---------------------------------------------------------------- 角落里那支笔（同步 #qbox-orb 悬笔）
  const CORNER = { el: null, on: false };
  function cornerPos() {
    const phone = root.innerWidth < 600;
    return phone ? { x: 16, y: root.innerHeight - 92 } : { x: 26, y: root.innerHeight - 30 };
  }
  function cornerEl() {
    if (CORNER.el && CORNER.el.isConnected) return CORNER.el;
    ensureDefs();
    CORNER.el = el('div', 'qbp-corner'); CORNER.el.setAttribute('aria-hidden', 'true');
    CORNER.el.innerHTML = '<div class="qbp-sway">' + PEN_SVG.replace(/qbp-wood/g, 'qbp-wood2').replace(/qbp-metal/g, 'qbp-metal2') + '</div>';
    doc.body.append(CORNER.el);
    return CORNER.el;
  }
  function placeCorner() { const e = CORNER.el; if (!e) return; const p = cornerPos(); e.style.left = (p.x - TIP.x * 0.6) + 'px'; e.style.top = (p.y - TIP.y * 0.6) + 'px'; }
  function cornerOn(animate) {
    const q = st().qbox; if (q && !q.pen) { q.pen = true; Dr().save?.(); }
    if (!CORNER.on) {
      CORNER.on = true;
      const e = cornerEl(); placeCorner();
      e.classList.remove('gone');
      if (!animate) e.classList.add('on');
      else { e.classList.add('on', 'arrive'); setTimeout(() => e.classList.remove('arrive'), 1400); }
    }
    syncOrbBixian();
  }
  function cornerOff(animate) {
    const q = st().qbox; if (q && q.pen) { q.pen = false; Dr().save?.(); }
    if (CORNER.on) {
      CORNER.on = false;
      const e = CORNER.el;
      if (e) {
        if (animate) { scratch({ gain: -8, rate: 0.9 }); e.classList.add('gone'); setTimeout(() => { if (!CORNER.on) e.classList.remove('on', 'gone'); }, 1500); }
        else e.classList.remove('on');
      }
    }
    syncOrbBixian();
  }
  function toCorner(then) {
    if (!P.el) return;
    const p = cornerPos();
    const S = { dead: false }; sess = S;
    P.el.classList.remove('near', 'lift');
    glide(S, p.x, p.y, { ms: 1100, s: 0.83 }).then(() => { if (sess === S) sess = null; penHide(); if (then) then(); });
  }

  let askAt = 0;
  const pendingSend = () => Dr().sendoffPhase === 'ask';
  function onSendoff(p = {}) {
    if (p.phase === 'ask') { askAt = now(); return; }
    if (p.phase === 'yes') { setInvited(false); cornerOff(true); return; }
    if (p.phase === 'no') { if (invited() && !WW.ui?.qbox?.isOpen?.()) cornerOn(true); }
  }
  function onSaid(p = {}) {
    const text = String(p.text || '');
    if (!SENDOFF_RX().test(text)) return;
    setTimeout(() => {
      if (pendingSend() && now() - askAt < 3000) return;
      if (invited() || CORNER.on) { setInvited(false); cornerOff(true); }
    }, 80);
  }

  function boot() {
    const B = bus();
    if (!B) { setTimeout(boot, 200); return; }
    B.on('qbox:open', () => { try { onOpen(); } catch (e) { console.warn(e); } });
    const onBixianToggle = (p) => {
      try {
        if (!WW.ui?.qbox?.isOpen?.()) return;
        if (p && p.active) {
          if (!cur || !cur.board) onOpen();
        } else if (cur && cur.board) {
          if (cur.paper && cur.paper.root) cur.paper.root.remove();
          if (cur.dlg) cur.dlg.classList.remove('qbp-board');
          cur = null;
          restoreHistory();
        }
      } catch (e) { console.warn(e); }
    };
    B.on('qbox:bixian', onBixianToggle);
    if (WW.ui && WW.ui._ && WW.ui._.on) WW.ui._.on('qbox:bixian', onBixianToggle);
    B.on('modal:close', (m) => { if (m && m.kind === 'qbox') { try { onClose(); } catch (e) { console.warn(e); } } });
    B.on('story:sendoff', onSendoff);
    B.on('player:said', onSaid);
    B.on('story:stage', () => syncOrbBixian());
    root.addEventListener('resize', placeCorner);
    let n = 0;
    const sync = () => {
      const s = st();
      if (s && s.qbox) {
        if (s.qbox.pen && !CORNER.on && !(sess && !sess.dead)) cornerOn(false);
        else if (!s.qbox.pen && CORNER.on) cornerOff(false);
      }
      syncOrbBixian();
      setTimeout(sync, ++n < 10 ? 600 : 2500);
    };
    setTimeout(sync, 1000);
    if (root.requestIdleCallback) root.requestIdleCallback(() => { if (stage() >= 2) loadData(); }, { timeout: 8000 });
  }
  boot();

  WW.qbox = {
    boardOn: () => !!(cur && cur.board && cur.dlg.isConnected),
    history: () => ((st().qbox && Array.isArray(st().qbox.board)) ? st().qbox.board.slice() : []),
    ask,
    inscribe,
    busy: () => !!(sess && !sess.dead),
    cornerOn: () => CORNER.on,
    // 测试用
    classifyQuestion: classifyBoundaryOrClue, _shape: shape, _special: special, _firstWord: firstWord, _data: () => DATA,
  };
})(window);
