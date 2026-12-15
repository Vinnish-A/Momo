// 戏言成谶。右下角的短暂题字演出只用于复读。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const au = () => WW.audio;
  const now = () => Date.now();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const SVGNS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function ensureDefs() {
    if (doc.getElementById('inscription-defs')) return;
    const s = doc.createElementNS(SVGNS, 'svg'); s.id = 'inscription-defs'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true');
    s.style.position = 'absolute';
    s.innerHTML = '<filter id="inscription-graphite" x="-5%" y="-5%" width="110%" height="110%">'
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
    path.setAttribute('class', 'inscription-mk' + (kind === 'dot' ? ' dot' : ''));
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
  const PEN_SVG = '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">'
    + '<defs><linearGradient id="inscription-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eee8d8"/><stop offset=".45" stop-color="#dcd3bb"/><stop offset="1" stop-color="#a99f86"/></linearGradient>'
    + '<linearGradient id="inscription-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd0cc"/><stop offset=".5" stop-color="#8d8f8a"/><stop offset="1" stop-color="#5d5f5b"/></linearGradient></defs>'
    + '<g transform="translate(3 45) rotate(-52)">'
    + '<path d="M0 0 L6.5 -1.5 L6.5 1.5 Z" fill="#33322f"/>'
    + '<path d="M6.5 -1.5 L13 -3.5 L13 3.5 L6.5 1.5 Z" fill="#d8c19c"/>'
    + '<path d="M9.5 -2.4 L13 -3.5 L13 -1.2 Z" fill="#c9ae84" opacity=".7"/>'
    + '<rect x="13" y="-3.5" width="30" height="7" fill="url(#inscription-wood)"/>'
    + '<rect x="13" y="-3.5" width="30" height="1.1" fill="#fff" opacity=".4"/>'
    + '<rect x="19" y="-.5" width="17" height=".7" fill="#8a816c" opacity=".35"/>'
    + '<rect x="43" y="-3.7" width="5" height="7.4" fill="url(#inscription-metal)"/>'
    + '<rect x="48" y="-3.5" width="4.6" height="7" rx="1.6" fill="#b4a29a"/>'
    + '</g></svg>';
  const TIP = { x: 3, y: 45 };
  const P = { layer: null, el: null, x: 0, y: 0, s: 1, rot: 0, on: false };
  function layer() {
    if (P.layer && P.layer.isConnected) return P.layer;
    ensureDefs();
    P.layer = el('div', 'inscription-layer'); P.layer.setAttribute('aria-hidden', 'true');
    P.el = el('div', 'inscription-pen'); P.el.innerHTML = PEN_SVG;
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
  let sess = null;
  const alive = (s) => s === sess;
  function miniPaper() {
    ensureDefs();
    const w = el('div', 'inscription-mini'); w.setAttribute('aria-hidden', 'true');
    const p = el('div', 'inscription up'), sheet = el('div', 'inscription-sheet'), ink = el('div', 'inscription-ink'), strip = el('div', 'inscription-strip');
    const marks = doc.createElementNS(SVGNS, 'svg'); marks.setAttribute('class', 'inscription-marks');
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
    const wd = el('span', 'inscription-wd');
    const sp = chArr.map((ch) => el('span', 'inscription-w', ch));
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
    if (sess) return false;
    const S = (sess = {});
    const B = miniPaper();
    let ok = false;
    try {
      await sleep(rand(450, 650));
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
      const chArr = [...String(t || '').trim()].slice(0, 10);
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
        if (!(await writeWord(S, B, [...String(o.answer)].slice(0, 8)))) return false;
      }
      if (!(await hold(S, o.holdMs || rand(2200, 2800)))) return false;
      ok = true;
      return true;
    } finally {
      if (P.el) { P.el.classList.add('lift'); scratch({ gain: -8, rate: 0.9 }); }
      setTimeout(() => { if (sess === S || !sess) penHide(); }, 650);
      const w = B.wrap;
      setTimeout(() => { w.classList.add('off'); setTimeout(() => w.remove(), 1500); }, ok ? 1800 : 300);
      sess = null;
      WW.director.qboxBusyUntil = now() + 3000;
    }
  }
  WW.inscription = { inscribe };
})(window);
