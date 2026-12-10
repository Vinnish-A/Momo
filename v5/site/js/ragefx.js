/* ragefx.js: the screenshot rage, seen through the glass (meta.js rage() drives it; old crack-line path stays as fallback).
 * She is right behind the lens. Each hit: her real open palm slams flat on the glass in one frame (squash/settle ~60 ms),
 * stays 250-400 ms, pulls off and leaves a wet foggy print that fades over seconds (prints pile up). A photo crack grows
 * from the impact, bigger each hit. Her face comes nearer each hit (S.leanIn amounts), photo eyes on the last two.
 * Last hit: the pane is a spiderweb and the picture behind it sits in displaced shards (canvas), then meta cuts to black.
 * Assets: img/rage/ (hand_N / print_N / crack_*.webp + meta.json); sources and licences in art/v5/rage2/.
 * WW.rageFx = { prep(): Promise<bool>, ready(): bool, start({safe}), hit(i, n, last), final(), remove() }
 */
(function () {
  'use strict';
  const root = window, doc = document, WW = (root.WW = root.WW || {});
  const BASE = './img/rage/';
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const R = { slow: 1, meta: null, img: {}, prep: null, ok: false, on: false, safe: false, pr: null, box: null, cl: null, hands: [], prints: [], last: null, used: -1, sheen: null, sh: null, timers: [] };
  const S = () => WW.stage;
  // the hand in her dark room: only the cold screen light on it (HF0: the blanch of the slam, one frame)
  const HF = 'brightness(.74) contrast(1.1) saturate(.72)', HF0 = 'brightness(.86) contrast(1.12) saturate(.7)';
  const T = (ms, fn) => R.timers.push(setTimeout(() => { try { fn(); } catch (e) { console.warn('ragefx', e); } }, ms * R.slow));   // (R.slow: frame-capture tests stretch the holds)

  function load(src) {
    return new Promise((res) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).then(() => res(im), () => res(im)); };
      im.onerror = () => res(null);
      im.src = BASE + src;
    });
  }
  function prep() {
    if (R.prep) return R.prep;
    R.prep = (async () => {
      try {
        const m = await fetch(BASE + 'meta.json').then((r) => (r.ok ? r.json() : null));
        if (!m || !m.hands || !m.hands.length) return false;
        R.meta = m;
        const names = [...m.hands.flatMap((h) => [h.src, h.print]), ...Object.values(m.cracks).map((c) => c.src)];
        const got = await Promise.all(names.map(load));
        names.forEach((n, k) => { R.img[n] = got[k]; });
        R.ok = got.every(Boolean);
      } catch (e) { R.ok = false; }
      return R.ok;
    })();
    return R.prep;
  }
  function style() {
    if (doc.getElementById('ww-ragefx-style')) return;
    const css = doc.createElement('style'); css.id = 'ww-ragefx-style';
    css.textContent =
      '.rfx-box{position:absolute;inset:0;z-index:3;pointer-events:none;overflow:hidden;contain:strict}' +
      '.rfx-box img,.rfx-cl img{position:absolute;left:0;top:0;max-width:none;user-select:none;transform-origin:0 0;will-change:transform,opacity}' +
      '.rfx-sheen{position:absolute;inset:0;opacity:0;background:linear-gradient(118deg,rgba(255,255,255,0) 30%,rgba(210,225,255,.07) 42%,rgba(255,255,255,0) 50%,rgba(255,255,255,0) 64%,rgba(210,225,255,.045) 70%,rgba(255,255,255,0) 78%)}' +
      '.rfx-cv{position:absolute;inset:0;width:100%;height:100%;display:block}' +
      '.rfx-cl{position:fixed;inset:0;z-index:2147483600;pointer-events:none;overflow:hidden}';
    doc.head.append(css);
  }
  // the player's box now (in viewport px); everything is sized off it (phone: 390 wide -> small player, small hands)
  function measure() {
    const P = doc.getElementById('player'), r = P ? P.getBoundingClientRect() : null;
    R.pr = r && r.width > 40 ? { l: r.left, t: r.top, w: r.width, h: r.height } : { l: 0, t: 0, w: root.innerWidth, h: root.innerWidth * 9 / 16 };
    return P;
  }

  function start(o = {}) {
    if (R.on) remove();
    if (!R.ok) return false;
    R.on = true; R.safe = !!o.safe; R.used = -1; R.grab = null; R.deck = null; R.hands = []; R.prints = []; R.last = null;
    style();
    const P = measure();
    R.box = doc.createElement('div'); R.box.className = 'rfx-box'; R.box.setAttribute('aria-hidden', 'true');
    R.sheen = doc.createElement('div'); R.sheen.className = 'rfx-sheen'; R.box.append(R.sheen);
    (P || doc.body).append(R.box);
    R.cl = doc.createElement('div'); R.cl.className = 'rfx-cl'; R.cl.setAttribute('aria-hidden', 'true');
    doc.documentElement.append(R.cl);
    // the pane: a faint cold reflection across the picture from the first frame (the glass is there before anything hits it)
    R.sheen.style.opacity = '1';
    // warm up: every picture painted once, invisibly, during the silence, so the first hit's frame costs nothing
    const warm = doc.createElement('div'); warm.style.cssText = 'position:absolute;left:0;top:0;width:8px;height:8px;overflow:hidden;opacity:.004';
    for (const k in R.img) { const w = R.img[k].cloneNode(); w.style.cssText = 'position:static;width:' + Math.round(R.pr.h * 0.9) + 'px;height:auto'; warm.append(w); }
    R.box.append(warm); T(900, () => warm.remove());
    // she is already right behind the lens: moved while hidden for one call, so nobody sees her move; dead still, eyes on you
    const s = S();
    try {
      if (s) {
        // glassStill: right at the lens, dead still, the approved photo eyes (one with the thin red line), mouth shut
        s.glassStill?.(true, { blood: 1 });
        s.closeFocus?.(false);                                         // sharp at the lens, not the near-blur
        s.lights?.('monitor', 0);                                      // the lamp dies on the silence: only the cold screen light
      }
    } catch (e) { /* ignore */ }
    // closer than the stage can lean: the picture itself closes in on her face (her eyes stay where they are), shoulders
    // past the frame edges; each hit jolts it a little nearer
    const host = doc.getElementById('stage-host'); R.host = host; R.z = R.safe ? 1.6 : 1.78;
    if (host) {
      let ex = 0.5, ey = 0.34;
      try { const e = s?.eyeScreenPos?.(); const hr = host.getBoundingClientRect(); if (e && e.mid && hr.width) { ex = clamp((e.mid.x - hr.left) / hr.width, 0.25, 0.75); ey = clamp((e.mid.y - hr.top) / hr.height, 0.15, 0.6); } } catch (e) { /* ignore */ }
      R.eye = { x: ex, y: ey };
      R.hostKeep = { t: host.style.transform, o: host.style.transformOrigin };
      host.style.transformOrigin = `${(ex * 100).toFixed(1)}% ${(ey * 100).toFixed(1)}%`;
      host.style.transform = `scale(${R.z})`;
    }
    return true;
  }

  // one hand: placed with its palm centre at (x, y) in player px; flip = the other hand
  function handPose(i, n, last) {
    const H = R.meta.hands, pr = R.pr, frac = n > 1 ? i / (n - 1) : 1;
    let v;
    if (last && H.length > 2) v = H.length - 1;                     // the scraped palm (the smear on its print) is the last one
    else { const pool = H.length > 2 ? [0, 1] : H.map((_, k) => k); v = pool[(i + (Math.random() < 0.3 ? 1 : 0)) % pool.length]; if (v === R.used && pool.length > 1) v = pool[(pool.indexOf(v) + 1) % pool.length]; }
    R.used = v;
    const h = H[v], side = i % 2 ? 1 : -1;                           // alternate hands, each on its own side of her face
    const hh = pr.h * (last ? 0.98 : 0.84 + 0.1 * frac) * (R.safe ? 0.94 : 1), ww = hh * h.w / h.h;   // the palm about the height of her face, a little nearer
    const e = R.eye || { x: 0.5, y: 0.34 };
    const x = pr.w * clamp(e.x + side * rand(last ? 0.04 : 0.13, last ? 0.08 : 0.24), 0.2, 0.8), y = pr.h * clamp(e.y + rand(0.06, 0.2), 0.3, 0.72);
    const rot = side * rand(4, 16) + rand(-5, 5);
    const flip = side > 0;                                           // the source hands are right hands: mirrored for the left
    return { v, h, ww, hh, x, y, rot, flip, ox: h.cx * ww, oy: h.cy * hh };
  }
  const tf = (p, s = 1, sx = 1, dy = 0) => `translate(${(p.x - p.ox).toFixed(1)}px,${(p.y - p.oy + dy).toFixed(1)}px) translate(${p.ox.toFixed(1)}px,${p.oy.toFixed(1)}px) rotate(${p.rot.toFixed(2)}deg) scale(${((p.flip ? -1 : 1) * s * sx).toFixed(4)},${s.toFixed(4)}) translate(${(-p.ox).toFixed(1)}px,${(-p.oy).toFixed(1)}px)`;
  function place(img, p, op) {
    img.style.width = p.ww.toFixed(1) + 'px'; img.style.height = p.hh.toFixed(1) + 'px';
    img.style.transform = tf(p); if (op != null) img.style.opacity = String(op);
  }
  // the print she leaves: fog and skin oil where the palm was flattened; fades over several seconds, they pile up
  function leavePrint(p, k) {
    if (!R.on) return;
    const im = R.img[p.h.print].cloneNode(); im.alt = ''; place(im, p, 0);
    R.box.insertBefore(im, R.sheen.nextSibling);
    const peak = R.safe ? 0.3 : 0.36 + 0.08 * Math.random(), life = rand(4200, 6800);
    try {
      im.animate([{ opacity: 0 }, { opacity: peak, offset: 0.03 }, { opacity: peak * 0.75, offset: 0.35 }, { opacity: 0 }], { duration: life, easing: 'ease-in', fill: 'forwards' });
    } catch (e) { im.style.opacity = String(peak * 0.6); }
    const rec = { im, p, peak, t0: performance.now(), life, k };
    R.prints.push(rec);
    T(life + 50, () => { im.remove(); R.prints = R.prints.filter((x) => x !== rec); });
  }
  // a photo crack, grown from the impact point outwards in ~90 ms
  function crackAt(px, py, D, kind, o = {}) {
    const c = R.meta.cracks[kind]; if (!c || !R.img[c.src]) return null;
    const im = R.img[c.src].cloneNode(); im.alt = '';
    const w = D, h = D * c.h / c.w, ox = c.cx * w, oy = c.cy * h, rot = o.rot ?? rand(0, 360);
    im.style.width = w.toFixed(1) + 'px'; im.style.height = h.toFixed(1) + 'px';
    im.style.transform = `translate(${(px - ox).toFixed(1)}px,${(py - oy).toFixed(1)}px) translate(${ox.toFixed(1)}px,${oy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) translate(${(-ox).toFixed(1)}px,${(-oy).toFixed(1)}px)`;
    im.style.opacity = String(o.op ?? 1);
    R.cl.append(im);
    const at = `${(c.cx * 100).toFixed(1)}% ${(c.cy * 100).toFixed(1)}%`;
    if (o.grow !== false) {
      try { im.animate([{ clipPath: `circle(3% at ${at})` }, { clipPath: `circle(28% at ${at})`, offset: 0.25 }, { clipPath: `circle(110% at ${at})` }], { duration: R.safe ? 160 : 90, easing: 'ease-out' }); } catch (e) { /* ignore */ }
    }
    return im;
  }

  // impacts: a shuffled deck of the photo cracks, so no texture shows twice (the small ones first)
  function nextCrack(small) {
    if (!R.deck || !R.deck.length) {
      const all = Object.keys(R.meta.cracks).filter((k) => !R.meta.cracks[k].web);
      const sm = all.filter((k) => /_s$|imp_2|imp_4/.test(k)), rest = all.filter((k) => !sm.includes(k));
      const sh = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((v) => v[1]);
      R.deck = [...sh(sm), ...sh(rest)];
    }
    if (!small) { const k = R.deck.findIndex((v) => !/_s$/.test(v)); if (k > 0) return R.deck.splice(k, 1)[0]; }
    return R.deck.shift();
  }
  function hit(i, n, last) {
    if (!R.on) return;
    measure();
    n = Math.max(1, n | 0); const frac = n > 1 ? i / (n - 1) : 1, s = S();
    // her face nearer each hit; the photo eyes only for the last two
    // her face jolts at the lens with the hit and stays a little nearer (her head does nothing else)
    if (R.host) {
      const z0 = R.z; R.z = z0 + (R.safe ? 0.02 : 0.035 + 0.02 * frac);
      try { R.host.animate([{ transform: `scale(${(z0 + (R.safe ? 0.03 : 0.07)).toFixed(3)})` }, { transform: `scale(${R.z.toFixed(3)})` }], { duration: R.safe ? 220 : 150, easing: 'ease-out' }); } catch (e) { /* ignore */ }
      R.host.style.transform = `scale(${R.z.toFixed(3)})`;
    }
    // her frame for the shards: early (a slow machine must not pay for it on the last hit), refreshed if there is time
    if (i === Math.max(0, n - 3) || i === n - 2) T(140, () => { if (R.on && !R.sh) R.grab = grab(); });
    // the hand: one frame, already on the glass; squashes flat and settles (~60 ms)
    const p = handPose(i, n, !!last);
    const im = R.img[p.h.src].cloneNode(); im.alt = ''; place(im, p, 1);
    im.style.filter = HF;
    R.box.append(im);
    const sq = R.safe ? 0.02 : 0.045;
    try {
      im.animate([
        { transform: tf(p, 1 + sq * 1.1, 1), filter: HF0 },
        { transform: tf(p, 1 - sq * 0.45, 1.03), filter: HF, offset: 0.5 },
        { transform: tf(p, 1, 1), filter: HF },
      ], { duration: 62, easing: 'ease-out' });
    } catch (e) { /* ignore */ }
    // the glass fogs round the palm while it is pressed (the print's halo, under the hand)
    const fog = R.img[p.h.print].cloneNode(); fog.alt = ''; place(fog, p, R.safe ? 0.2 : 0.3); R.box.insertBefore(fog, im);
    const rec = { im, p, i, fog };
    R.hands.push(rec); R.last = rec;
    // the crack: from under the heel of the palm, bigger each hit, at this impact
    const pr = R.pr, hx = pr.l + p.x, hy = pr.t + p.y + p.hh * 0.1;
    const D = pr.h * (0.5 + 0.7 * Math.pow(frac, 1.3)) * (R.safe ? 0.85 : 1);
    if (!last) crackAt(hx + rand(-6, 6), hy + rand(-6, 6), D * rand(0.9, 1.1), nextCrack(i < 2), { op: 1 });
    // stays, then pulls back off the glass (smaller, darker, out of focus) and leaves its print
    if (!last) {
      const stay = R.safe ? 420 : rand(250, 400);
      T(stay, () => {
        if (!R.on || !im.isConnected) return;
        leavePrint(p, i); fog.remove();
        try {
          const a = im.animate([{ transform: tf(p), opacity: 1, filter: HF }, { transform: tf(p, 0.9, 1, p.hh * 0.03), opacity: 0, filter: 'brightness(.35) contrast(1.08) saturate(.7) blur(3px)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
          a.onfinish = () => im.remove();
        } catch (e) { im.remove(); }
        T(200, () => im.remove());
      });
    }
  }

  // the last hit: the whole pane goes to a spiderweb; the picture behind sits in displaced shards
  function final() {
    if (!R.on) return;
    measure();
    const pr = R.pr, last = R.last, p = last ? last.p : { x: pr.w * 0.5, y: pr.h * 0.48, hh: pr.h * 0.9 };
    const ix = p.x, iy = p.y + (p.hh || 0) * 0.1;                       // impact point in player px
    // the web over the whole screen, centred on the impact
    const webs = Object.keys(R.meta.cracks).filter((k) => R.meta.cracks[k].web), wk = webs[Math.floor(Math.random() * webs.length)], c = R.meta.cracks[wk];
    if (c) {
      const vw = root.innerWidth, vh = root.innerHeight, px = pr.l + ix, py = pr.t + iy, ar = c.h / c.w;
      const need = Math.max(px / c.cx, (vw - px) / (1 - c.cx), py / (c.cy * ar), (vh - py) / ((1 - c.cy) * ar));
      const D = clamp(need * 0.62, pr.w * 1.15, pr.w * 1.9);            // past the player's edges onto the page, the rim fading out
      crackAt(px, py, D, wk, { rot: rand(-8, 8) + (Math.random() < 0.5 ? 180 : 0), grow: false, op: 0.78 });
    }
    try { shards(ix, iy); } catch (e) { console.warn('ragefx shards', e); }
  }
  // her frame for the shards, taken a beat before the last hit (reading a GL canvas back can cost a frame or two; the
  // last hit itself must land on its sound). Her layers as the page shows them, drawn in order, after a render in this task.
  function grab() {
    const s = S(), pr = R.pr, host = doc.getElementById('stage-host');
    if (!s || !host || !pr) return null;
    const dpr = Math.min(1.5, root.devicePixelRatio || 1), W = Math.round(pr.w * dpr), H = Math.round(pr.h * dpr);
    const cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    try { s.renderOnce?.(); } catch (e) { /* ignore */ }
    const hr = { left: pr.l, top: pr.t };
    const walk = (el, op, fl) => {                                      // (the room's dimming is a CSS filter on its layer)
      for (const c of el.children) {
        const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const o = op * (+cs.opacity || 0); if (o < 0.002) continue;
        const f = (fl + ' ' + (cs.filter && cs.filter !== 'none' ? cs.filter : '')).trim();
        if ((c.tagName === 'CANVAS' && c.width) || (c.tagName === 'IMG' && c.complete && c.naturalWidth)) {
          const r = c.getBoundingClientRect(); g.globalAlpha = o; g.filter = f || 'none';
          try { g.drawImage(c, (r.left - hr.left) * dpr, (r.top - hr.top) * dpr, r.width * dpr, r.height * dpr); } catch (e) { /* ignore */ }
        } else if (c.children.length) walk(c, o, f);
      }
    };
    walk(host, 1, ''); g.globalAlpha = 1; g.filter = 'none';
    return { cv, W, H, dpr };
  }
  function shards(ix, iy) {
    const pr = R.pr, got = R.grab && R.grab.W === Math.round(pr.w * Math.min(1.5, root.devicePixelRatio || 1)) ? R.grab : grab();
    if (!got) return;
    const { W, H, dpr } = got;
    const base = doc.createElement('canvas'); base.width = W; base.height = H;
    const b = base.getContext('2d');
    b.drawImage(got.cv, 0, 0);
    // the prints and the hand are on the glass too: they break with it
    const draw = (img, p, op) => {
      b.save(); b.globalAlpha = op; b.scale(dpr, dpr);
      b.translate(p.x, p.y); b.rotate(p.rot * Math.PI / 180); b.scale(p.flip ? -1 : 1, 1); b.translate(-p.ox, -p.oy);
      b.drawImage(img, 0, 0, p.ww, p.hh); b.restore();
    };
    const now = performance.now();
    for (const q of R.prints) { const u = clamp((now - q.t0) / q.life, 0, 1); draw(R.img[q.p.h.print], q.p, q.peak * (1 - u) * 0.9); }
    b.filter = HF; for (const h of R.hands) if (h.im.isConnected) draw(R.img[h.p.h.src], h.p, 1); b.filter = 'none';
    // shard cells: radial wedges from the impact, cut by two rings of chords
    const cx = ix * dpr, cy = iy * dpr, diag = Math.hypot(W, H), K = R.safe ? 6 : 8;
    const angs = []; for (let k = 0; k < K; k++) angs.push((k / K) * Math.PI * 2 + rand(-0.22, 0.22) + 0.3);
    const rings = [0, diag * rand(0.1, 0.14), diag * rand(0.3, 0.38), diag * 2];
    const pt = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    const cells = [];
    for (let j = 0; j < rings.length - 1; j++) {
      for (let k = 0; k < K; k++) {
        const a0 = angs[k], a1 = angs[(k + 1) % K] + (k === K - 1 ? Math.PI * 2 : 0);
        const poly = j === 0 ? [[cx, cy], pt(a0, rings[1]), pt(a1, rings[1])] : [pt(a0, rings[j]), pt(a0, rings[j + 1]), pt(a1, rings[j + 1]), pt(a1, rings[j])];
        cells.push({ poly, j });
      }
    }
    const cv = doc.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'rfx-cv';
    const g = cv.getContext('2d');
    g.drawImage(base, 0, 0);                                           // (no black seams: the offsets alone show the pieces)
    const path = (poly) => { g.beginPath(); poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    const amp = (R.safe ? 2 : 5) * dpr;
    for (const c of cells) {
      const dx = rand(-1, 1) * amp * (0.5 + c.j * 0.4), dy = rand(-1, 1) * amp * (0.5 + c.j * 0.4), br = rand(-0.16, 0.16);
      g.save(); path(c.poly); g.clip();
      const xs = c.poly.map((q) => q[0]), ys = c.poly.map((q) => q[1]);
      const x0 = clamp(Math.floor(Math.min(...xs)) - 8, 0, W), y0 = clamp(Math.floor(Math.min(...ys)) - 8, 0, H), x1 = clamp(Math.ceil(Math.max(...xs)) + 8, 0, W), y1 = clamp(Math.ceil(Math.max(...ys)) + 8, 0, H);
      if (x1 - x0 > 1 && y1 - y0 > 1) g.drawImage(base, x0, y0, x1 - x0, y1 - y0, x0 + dx, y0 + dy, x1 - x0, y1 - y0);   // only the piece's own box
      if (Math.abs(br) > 0.02) { g.globalAlpha = Math.abs(br); g.fillStyle = br > 0 ? '#dfe8ff' : '#000'; g.fill(); }
      g.restore();
    }
    // the pieces swap in one frame for the live layers (the hands / prints are in the canvas now)
    for (const h of R.hands) { h.im.remove(); h.fog?.remove(); }
    for (const q of R.prints) q.im.remove();
    R.box.insertBefore(cv, R.sheen);
    R.sh = cv;
  }

  function remove() {
    R.timers.forEach(clearTimeout); R.timers = [];
    try { R.box?.remove(); R.cl?.remove(); } catch (e) { /* ignore */ }
    R.box = R.cl = R.sh = R.sheen = R.grab = null; R.hands = []; R.prints = []; R.last = null;
    if (R.on) {
      R.on = false;
      try { const s = S(); s?.glassStill?.(false); s?.closeFocus?.(true); s?.lights?.('normal', 0); } catch (e) { /* ignore */ }
      if (R.host && R.hostKeep) { R.host.style.transform = R.hostKeep.t; R.host.style.transformOrigin = R.hostKeep.o; }
      R.host = R.hostKeep = R.eye = null;
    }
  }

  WW.rageFx = { prep, ready: () => R.ok, start, hit, final, remove, get on() { return R.on; }, _R: R };
})();
