// 音量：玩家把直播的音量拉到 0、点静音以后（2026-12-09 用户批的设计；2026-12-15 起她在静音时不再出声）。
//
// 1. 静音只关房间：雨、底噪、音乐、她桌上的声音、所有音效。她的人声（她说的话、机械音）不经过 master，静音也照样听得见
//    （audio.js 的 vox 通道；volume(v, {voice})）。音量大于 0 时滑块照常调所有声音，人声也一样。
// 2. 音量一回到 10% 以上：两秒真正的静音，房间回来；静音超过 1.2 秒的，她再打一行「这样才对」。
// 3. 每次静音大约四成的概率，一只手从直播画面的下沿伸出来，捏住音量滑块，一直拖到最大，松手，缩回画面里（不会连着两次）。
//    手拖过 10% 的那一刻和自己调回来一样，但她不打字：手已经替她说完了。
//    手机上没有音量滑块：手捏住静音按钮，按回有声。
// 可选的短视频层（?vsv=1 或 shortVideo(true)）：静音期间房间里有人在刷短视频，静音开始时响，调回来的同一帧停。
// 高潮、小游戏、下播以后、安全暂停的时候都不做。标签页藏起来就停，回来还静音就接着来。没有闪烁。
// 只记一个数：本局静音了几次（st.volMutes），和上一次有没有出手（st.volHandLast）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.volume) return;
  const doc = root.document;

  const BASE = (() => {
    try {
      const s = [...doc.querySelectorAll('script[src]')].find((e) => /(^|\/)js\/volume\.js(\?|$)/.test(e.getAttribute('src')));
      if (s) return new URL('../', s.src).href;
    } catch (e) { /* ignore */ }
    return new URL('./', location.href).href;
  })();
  const U = (p) => new URL(p, BASE).href;
  const A = () => WW.audio;
  const D = () => WW.director;
  const st = () => (D() && D().st) || {};
  const save = () => { try { D() && D().save && D().save(); } catch (e) { /* ignore */ } };
  const ctls = () => (WW.ui && WW.ui.live && WW.ui.live.controls) || null;
  const cstate = () => { try { return ctls() ? ctls().state() : null; } catch (e) { return null; } };
  const emit = (e, p) => { try { WW.bus && WW.bus.emit(e, p); } catch (x) { /* ignore */ } };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const db = (d) => Math.pow(10, (d || 0) / 20);
  const now = () => performance.now();

  const HAND_P = 0.4;          // 每次静音出手的概率（上一次出过手就不出）
  const RESTORE = 0.1;         // 音量回到这以上算调回来了
  const MUTE_VOICE = 1;        // 静音时她人声的电平：和默认 80% 时一样
  const SILENCE_MS = 2000;

  // ------------------------------------------------------------ log (dev / tests)
  const V = { muted: false, t: 0, n: 0, pend: 0, hand: null, last: now() };
  const LOG = [];
  function note(kind, o) {
    const r = Object.assign({ kind, t: +V.t.toFixed(2), wall: Math.round(now()) }, o || {});
    LOG.push(r); if (LOG.length > 600) LOG.shift();
    emit('volume:log', r);
    return r;
  }

  // ------------------------------------------------------------ the slider -> the mix
  const gainOf = (v) => (v >= 0.8 ? 1 : Math.pow(Math.max(0, v) / 0.8, 2));
  let silenceUntil = 0, silenceT = 0;
  function effVol() { const c = cstate(); return c ? (c.muted ? 0 : +c.volume || 0) : 1; }
  function apply(t) {
    const a = A(); if (!a || !a.volume) return;
    if (now() < silenceUntil) { a.volume(0, { voice: 0, t: 0 }); return; }
    const v = effVol(), g = gainOf(v);
    a.volume(g, { voice: v <= 0 ? MUTE_VOICE : g, t: t != null ? t : 0.02 });
  }
  function hardSilence(ms, after) {
    clearTimeout(silenceT);
    silenceUntil = now() + ms; apply(0);
    note('silence', { ms });
    silenceT = setTimeout(() => { silenceUntil = 0; apply(0.6); note('room'); if (after) after(); }, ms);
  }
  function cancelSilence() { if (!silenceUntil) return; clearTimeout(silenceT); silenceUntil = 0; apply(0.02); }

  // ------------------------------------------------------------ gating
  function why() {
    const a = A(), s = st(), d = D() || {};
    if (!a || !a.started || !a.ctx) return 'audio';
    if (WW.climax && WW.climax.running) return 'climax';
    if ((WW.games && WW.games.running) || d.gameOn) return 'game';
    if (s.ended || s.left) return 'offair';
    if (s.safety) return 'safety';
    return '';
  }
  const blocked = () => !!why();

  // ------------------------------------------------------------ the mute's own path (not the page volume: the page is muted)
  let OUT = null;
  function out() {
    const c = A() && A().ctx; if (!c) return null;
    if (OUT && OUT.c === c) return OUT;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -18; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.14;
    const g = c.createGain(); g.gain.value = db(-2);
    lim.connect(g); g.connect(c.destination);
    OUT = { c, in: lim };
    return OUT;
  }

  // ------------------------------------------------------------ 短视频 (optional, off by default): someone in the room
  // scrolling short videos on a phone, a few metres off. Synthesised: a cheap beat and a babble of vowel-like syllables (no
  // words, no real audio) through a phone speaker and the air of the room; every 5-15 s a swipe and another clip
  const SV = { on: /[?&]vsv=1\b/.test(location.search) };
  let NOISE = null;
  function noiseBuf(c) {
    if (NOISE && NOISE.sampleRate === c.sampleRate) return NOISE;
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (NOISE = b);
  }
  function svBuild() {
    const c = A().ctx, nodes = [];
    const bq = (type, f, q, g) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; };
    const inp = c.createGain(); nodes.push(inp);
    let last = inp;
    const add = (n) => { last.connect(n); last = n; nodes.push(n); };
    add(bq('highpass', 700, 0.8)); add(bq('peaking', 1700, 1.2, 7)); add(bq('lowpass', 3400, 0.7));
    const ws = c.createWaveShaper(), cv = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) cv[i] = Math.tanh(2.2 * (i / 511.5 - 1));
    ws.curve = cv; add(ws);
    add(bq('lowpass', 2100, 0.5));
    const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 0.5; p.rolloffFactor = 0.8;
    if (p.positionX) { p.positionX.value = 0.9; p.positionY.value = 0; p.positionZ.value = 1.6; } else p.setPosition(0.9, 0, 1.6);
    add(p);
    const g = c.createGain(); g.gain.value = db(-21); add(g);
    last.connect(out().in);
    return { c, inp, nodes, next: c.currentTime + rnd(0.3, 1), clip: null };
  }
  function svStop(S) { for (const n of S.nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } } }
  function svEnv(S, src, t, d, g, a) {
    const e = S.c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + (a || 0.005)); e.gain.exponentialRampToValueAtTime(0.0005, t + d);
    src.connect(e); e.connect(S.inp); src.start(t); src.stop(t + d + 0.03);
    src.onended = () => { try { e.disconnect(); src.disconnect(); } catch (x) { /* ignore */ } };
    return e;
  }
  function svTone(S, type, f, t, d, g, f2) {
    const o = S.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    svEnv(S, o, t, d, g);
  }
  function svNoise(S, t, d, g, f, q, f2) {
    const c = S.c, s = c.createBufferSource(); s.buffer = noiseBuf(c);
    const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q || 1;
    s.connect(b);
    const fake = { connect: (n) => b.connect(n), start: (x) => s.start(x, Math.random() * 0.5), stop: (x) => s.stop(x), disconnect: () => { s.disconnect(); b.disconnect(); }, set onended(fn) { s.onended = fn; } };
    svEnv(S, fake, t, d, g);
  }
  function svSyl(S, t, d, f) {
    const c = S.c, o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * rnd(0.85, 1.12), t + d);
    const mix = c.createGain(); mix.gain.value = 1;
    for (const [lo, hi, q, g] of [[350, 850, 6, 1], [1000, 2400, 8, 0.6]]) {
      const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q;
      b.frequency.setValueAtTime(rnd(lo, hi), t); b.frequency.linearRampToValueAtTime(rnd(lo, hi), t + d);
      const bg = c.createGain(); bg.gain.value = g; o.connect(b); b.connect(bg); bg.connect(mix);
    }
    const src = { connect: (n) => mix.connect(n), start: (x) => o.start(x), stop: (x) => o.stop(x), disconnect: () => { o.disconnect(); mix.disconnect(); }, set onended(fn) { o.onended = fn; } };
    svEnv(S, src, t, d, 0.55, 0.02);
    if (Math.random() < 0.4) svNoise(S, t, 0.03, 0.12, 2600, 1.5);
  }
  function svClip(S) {
    const steps = [1, 0, 1.12, 0, 1.33, 0, 1.12, 1.5].map((v) => (Math.random() < 0.55 ? v : 0));
    S.clip = { end: S.next + rnd(5, 15), bpm: rnd(92, 136), key: 196 * Math.pow(2, Math.floor(rnd(0, 10)) / 12), music: Math.random() < 0.8,
      voice: Math.random() < 0.85, f0: rnd(150, 300), pat: steps, step: 0, wordAt: S.next + rnd(0.1, 0.6) };
  }
  function svTick() {
    const S = SVS; if (!S) return;
    const horizon = S.c.currentTime + 0.4;
    while (S.next < horizon) {
      if (!S.clip || S.next >= S.clip.end) {
        if (S.clip) { svNoise(S, S.next, 0.2, 0.1, 800, 0.8, 2600); S.next += rnd(0.15, 0.45); }
        svClip(S); continue;
      }
      const C = S.clip, e8 = 60 / C.bpm / 2, k = C.step % 8;
      if (C.music) {
        if (k % 4 === 0) svTone(S, 'sine', 150, S.next, 0.14, 0.7, 50);
        if (k % 2 === 1) svNoise(S, S.next, 0.03, 0.1, 3000, 2);
        if (C.pat[k]) for (const [m, g] of [[1, 0.08], [1.26, 0.05], [1.5, 0.05]]) svTone(S, 'square', C.key * C.pat[k] * m, S.next, e8 * 0.8, g);
      }
      C.step++; S.next += e8;
    }
    const C = S.clip;
    while (C && C.voice && C.wordAt < horizon && C.wordAt < C.end) {
      let t = C.wordAt;
      for (let n = 1 + Math.floor(Math.random() * 4); n > 0; n--) { const d = rnd(0.09, 0.22); svSyl(S, t, d, C.f0 * rnd(0.88, 1.18)); t += d + rnd(0, 0.03); }
      C.wordAt = t + rnd(0.06, 0.35) + (Math.random() < 0.15 ? rnd(0.4, 0.9) : 0);
    }
  }
  let SVS = null;          // the 短视频 layer sounding now
  function svStart() { if (SV.on && !SVS && out()) SVS = svBuild(); }
  function svEnd() { if (SVS) { svStop(SVS); SVS = null; } }

  // ------------------------------------------------------------ mute / restore
  function onMute() {
    V.muted = true; V.t = 0; V.pend = 0;
    cancelSilence();
    const s = st();
    s.volMutes = (s.volMutes || 0) + 1; V.n = s.volMutes;
    const prev = !!s.volHandLast;
    s.volHandLast = false; save();
    const w = why();
    if (w) { note('mute', { n: V.n, blocked: w }); return; }
    svStart();
    const roll = Math.random(), hand = !prev && (roll < HAND_P || V.force === true);
    V.force = false;
    note('mute', { n: V.n, roll: +roll.toFixed(3), prevHand: prev, hand });
    if (hand) V.pend = 1.0;
  }
  function onRestore(by) {
    V.muted = false; V.pend = 0;
    const ran = V.t >= 1.2, live = !why();
    svEnd();
    note('restore', { by, ran, t: +V.t.toFixed(2) });
    if (live) hardSilence(SILENCE_MS, by === 'hand' || !ran ? null : () => {
      setTimeout(() => {
        if (V.muted || blocked()) return;
        try { WW.chat && WW.chat.herType && WW.chat.herType('这样才对', { glance: false }); note('typed', { text: '这样才对' }); } catch (e) { /* ignore */ }
      }, 700);
    });
    else apply(0.02);
  }
  function onVolume(p = {}) {
    if (p.by === 'hand') return;
    if (V.hand) { V.hand.fights++; return; }      // the hand wins this time: its next frame puts the slider back
    apply(0.02);
    const v = p.muted ? 0 : +p.value || 0;
    if (!V.muted && v <= 0) onMute();
    else if (V.muted && v > RESTORE) onRestore('player');
  }

  // ------------------------------------------------------------ the hand
  // img/vol/meta.json: arm from above, fading out at the top; ax/ay = the pinch, where thumb meets index finger
  const IMG = { grip: { src: 'img/vol/grip.webp', w: 306, h: 576, ax: 0.2124, ay: 0.9462 }, reach: { src: 'img/vol/reach.webp', w: 371, h: 600, ax: 0.2695, ay: 0.9258 } };
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const s = doc.createElement('style');
    s.textContent = `
.ww-vhand{position:fixed;left:0;top:0;z-index:2147482000;pointer-events:none;contain:layout style}
.ww-vhand .vh-in{position:absolute;left:0;top:0;will-change:transform,filter,opacity}
.ww-vhand .vh-arm{position:absolute;-webkit-mask-image:linear-gradient(180deg,transparent 0,transparent 12%,rgba(0,0,0,.35) 24%,#000 44%);mask-image:linear-gradient(180deg,transparent 0,transparent 12%,rgba(0,0,0,.35) 24%,#000 44%)}
.ww-vhand img{position:absolute;display:block;max-width:none;user-select:none;-webkit-user-drag:none}
.ww-vhand .vh-sheen{position:absolute;left:0;top:0;mix-blend-mode:screen;opacity:0;
  background:linear-gradient(100deg,rgba(255,255,255,0) 38%,rgba(226,234,255,.30) 47%,rgba(255,255,255,.08) 52%,rgba(255,255,255,0) 60%);background-size:300% 100%;
  -webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
.ctl .vol.ww-vgrab input{width:76px;opacity:1;margin:0 6px 0 2px;transition:none}`;
    doc.head.append(s);
  }
  for (const k of Object.keys(IMG)) { try { const im = new Image(); im.src = U(IMG[k].src); IMG[k].im = im; } catch (e) { /* ignore */ } }

  function target() {
    const P = doc.getElementById('player'), C = ctls();
    if (!P || !C || !C.el) return null;
    const vol = C.el.querySelector('.vol'); if (!vol) return null;
    const input = vol.querySelector('input[type=range]'), btn = vol.querySelector('button');
    const slider = !!(input && root.getComputedStyle(input).display !== 'none');
    return { P, vol, input, btn, slider };
  }
  // the knob's centre (slider) or the mute button's centre (phone)
  function knob(T, v) {
    if (T.slider) {
      const r = T.input.getBoundingClientRect(), th = 16;
      const w = r.width > 20 ? r.width : 76;
      return { x: r.left + th / 2 + (w - th) * clamp(v, 0, 1), y: r.top + r.height / 2 };
    }
    const r = T.btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  const ease = { out: (x) => 1 - Math.pow(1 - x, 3), io: (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1)), in: (x) => x * x * x };
  const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);

  // 哒 (the knob caught: a small plastic click): on the mute's own path, the page is still muted
  function gripSound() {
    const o = out(); if (!o) return;
    const c = A().ctx, t = c.currentTime + 0.005;
    const hb = c.createGain(); hb.gain.value = 1; hb.connect(o.in);
    V.handBus = hb;
    const n = Math.floor(c.sampleRate * 0.03), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const e = Math.exp(-i / (c.sampleRate * 0.0016)); d[i] = (Math.random() * 2 - 1) * e * 0.9 + Math.sin(i / c.sampleRate * 2 * Math.PI * 1850) * Math.exp(-i / (c.sampleRate * 0.004)) * 0.5 + Math.sin(i / c.sampleRate * 2 * Math.PI * 240) * Math.exp(-i / (c.sampleRate * 0.008)) * 0.35; }
    const s = c.createBufferSource(); s.buffer = b;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
    const g = c.createGain(); g.gain.value = db(-19);
    const pn = c.createStereoPanner ? c.createStereoPanner() : null;
    s.connect(hp); hp.connect(g);
    if (pn) { pn.pan.value = -0.25; g.connect(pn); pn.connect(hb); } else g.connect(hb);
    s.start(t);
    note('grip');
  }
  function killHandSound() {
    const hb = V.handBus; V.handBus = null; if (!hb) return;
    try { const c = A().ctx; hb.gain.cancelScheduledValues(0); hb.gain.setValueAtTime(hb.gain.value, c.currentTime); hb.gain.linearRampToValueAtTime(0, c.currentTime + 0.05); setTimeout(() => { try { hb.disconnect(); } catch (e) { /* ignore */ } }, 120); } catch (e) { /* ignore */ }
  }

  function startHand() {
    if (V.hand || !V.muted || blocked()) { note('hand', { skipped: V.hand ? 'busy' : !V.muted ? 'unmuted' : why() }); return; }
    const T = target(); if (!T) { note('hand', { skipped: 'no control' }); return; }
    const s = st(); s.volHandLast = true; save();
    style();
    try { ctls().show(); } catch (e) { /* ignore */ }
    if (T.slider) T.vol.classList.add('ww-vgrab');
    const Pr = T.P.getBoundingClientRect();
    const k0 = knob(T, 0);
    if (k0.x < 0 || k0.y < 0 || k0.x > root.innerWidth || k0.y > root.innerHeight) { T.vol.classList.remove('ww-vgrab'); note('hand', { skipped: 'offscreen' }); return; }
    // size: a real hand next to the controls; anchor = the pinch, where thumb meets index finger
    const H = clamp(Pr.height * 0.42, 120, 250), gs = H / IMG.grip.h, gw = IMG.grip.w * gs;
    const rw = IMG.reach.w * gs, rh = IMG.reach.h * gs;
    const ax = IMG.grip.ax * gw, ay = IMG.grip.ay * H;
    const wrap = doc.createElement('div'); wrap.className = 'ww-vhand'; wrap.setAttribute('aria-hidden', 'true');
    const inner = doc.createElement('div'); inner.className = 'vh-in';
    inner.style.width = gw + 'px'; inner.style.height = H + 'px'; inner.style.transformOrigin = ax + 'px ' + ay + 'px';
    const reach = doc.createElement('img'); reach.alt = ''; reach.src = U(IMG.reach.src);
    Object.assign(reach.style, { width: rw + 'px', height: rh + 'px', left: (ax - IMG.reach.ax * rw) + 'px', top: (ay - IMG.reach.ay * rh) + 'px' });
    const grip = doc.createElement('img'); grip.alt = ''; grip.src = U(IMG.grip.src);
    Object.assign(grip.style, { width: gw + 'px', height: H + 'px', left: '0px', top: '0px', opacity: '0' });
    const sheen = doc.createElement('div'); sheen.className = 'vh-sheen';
    const mk = 'url("' + U(IMG.grip.src) + '")';
    Object.assign(sheen.style, { width: gw + 'px', height: H + 'px', webkitMaskImage: mk, maskImage: mk });
    // the forearm fades back into the picture over a longer run than the image's own fade
    const arm = doc.createElement('div'); arm.className = 'vh-arm';
    const px = 0.2 * gw, pt = 0.06 * H;           // room for the open hand, which is a little wider than the grip
    Object.assign(arm.style, { left: -px + 'px', top: -pt + 'px', width: gw + 2 * px + 'px', height: H + pt + 'px' });
    for (const e of [reach, grip, sheen]) { e.style.left = (parseFloat(e.style.left || '0') + px) + 'px'; e.style.top = (parseFloat(e.style.top || '0') + pt) + 'px'; }
    arm.append(reach, grip, sheen); inner.append(arm); wrap.append(inner);
    wrap.style.width = gw + 'px'; wrap.style.height = H + 'px';
    doc.body.append(wrap);
    const Hd = V.hand = { fights: 0, t: 0, wrap, phase: 'reach', v: 0, passed: false, gripped: false, released: false };
    note('hand', { phase: 'start', slider: T.slider, H: Math.round(H) });
    emit('volume:hand', { phase: 'start', slider: T.slider });

    const DUR = T.slider ? 2.55 : 2.25;
    const tGrip = 0.74, tDrag0 = 0.84, tDrag1 = T.slider ? 1.96 : 0.9, tRel = DUR - 0.5, tOut = DUR - 0.42;
    let last = now(), showAt = 0;
    const frame = () => {
      if (V.hand !== Hd) return;
      const n = now(); if (Hd.freeze != null) Hd.t = Hd.freeze; else Hd.t += Math.min(0.25, (n - last) / 1000); last = n;
      const u = Hd.t;
      if (n - showAt > 400) { showAt = n; try { ctls().show(); } catch (e) { /* ignore */ } }
      const P = T.P.getBoundingClientRect();
      // the slider: the hand's value wins over anything the player does meanwhile
      if (Hd.gripped) {
        if (Hd.v0 == null) Hd.v0 = clamp(effVol(), 0, 1);          // from wherever it is when the fingers close (0, unless you moved it)
        const v = u < tDrag0 ? Hd.v0 : T.slider ? Hd.v0 + (1 - Hd.v0) * ease.io(seg(u, tDrag0, tDrag1)) : 1;
        Hd.v = v;
        try { ctls().setVolume(v, v <= 0); } catch (e) { /* ignore */ }
        apply(0);
        if (!Hd.passed && v > RESTORE) { Hd.passed = true; V.muted = false; V.pend = 0; svEnd(); killHandSound(); hardSilence(SILENCE_MS, null); note('restore', { by: 'hand', v: +v.toFixed(2) }); }
      }
      const K = knob(T, T.slider ? (Hd.gripped ? Hd.v : effVol()) : 0);
      // motion: out of the bottom of the picture (graded like the video: soft, dim, warm, small), coming forward through the
      // screen onto the knob and over the frame (sharp, real, casting a shadow on the page); then back into the picture
      let dy = 0, sc = 1, blur = 0, br = 1, op = 1, clipOut = 1, rot = 0, sep = 0;
      const up = -0.42 * H;
      if (u < tGrip) {
        const a = ease.out(seg(u, 0, tGrip));
        dy = up * (1 - a); sc = 0.8 + 0.2 * a; blur = 3 * (1 - a); br = 0.52 + 0.48 * a; sep = 0.35 * (1 - a); op = clamp(seg(u, 0, 0.26) * 1.1, 0, 1);
        clipOut = ease.io(seg(u, 0.3, tGrip));
      } else if (u > tOut) {
        const a = ease.in(seg(u, tOut, DUR));
        dy = up * a; sc = 1 - 0.18 * a; blur = 3 * a; br = 1 - 0.48 * a; sep = 0.35 * a; op = 1 - seg(u, DUR - 0.2, DUR);
        clipOut = 1 - ease.io(seg(u, tOut, tOut + 0.25));
      }
      if (u >= tGrip - 0.04 && u < tGrip + 0.1) dy += 1.5 * Math.sin(Math.PI * seg(u, tGrip - 0.04, tGrip + 0.1));   // the press
      if (T.slider && u >= tDrag0 && u <= tDrag1 + 0.15) rot = 2.2 * Math.sin(Math.PI * seg(u, tDrag0, tDrag1 + 0.15));
      // which image: open hand reaching, closing on the knob, open again to let go
      const gA = u < tGrip - 0.05 ? 0 : u < tGrip + 0.05 ? seg(u, tGrip - 0.05, tGrip + 0.05) : u < tRel ? 1 : 1 - seg(u, tRel, tRel + 0.1);
      grip.style.opacity = gA.toFixed(3); reach.style.opacity = (1 - gA).toFixed(3);
      sheen.style.opacity = (0.75 * gA * op).toFixed(3);
      sheen.style.backgroundPosition = (100 - 70 * seg(u, 0.5, DUR)).toFixed(1) + '% 0';
      if (!Hd.gripped && u >= tGrip) { Hd.gripped = true; gripSound(); emit('volume:hand', { phase: 'grip' }); }
      if (!Hd.released && u >= tRel) { Hd.released = true; emit('volume:hand', { phase: 'release' }); }
      const x = K.x - ax, y = K.y - ay + dy;
      wrap.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      // the picture's bottom edge: before it comes out and after it goes back, nothing of it shows below the frame
      const cutAt = P.bottom - y;                       // the frame's bottom edge, in the wrapper's own px
      const inB = (H - cutAt) * (1 - clipOut) - 0.7 * H * clipOut;
      wrap.style.clipPath = `inset(-70% -90% ${inB.toFixed(1)}px -90%)`;
      const sh = clipOut * op;
      inner.style.transform = `scale(${sc.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      inner.style.opacity = op.toFixed(3);
      inner.style.filter = `blur(${blur.toFixed(2)}px) brightness(${(br * 0.93).toFixed(3)}) contrast(1.07) sepia(${sep.toFixed(3)}) drop-shadow(${(5 * sh).toFixed(1)}px ${(11 * sh).toFixed(1)}px ${(6 + 4 * sh).toFixed(1)}px rgba(0,0,0,${(0.46 * sh).toFixed(3)}))`;
      if (u >= DUR) return endHand(T);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function endHand(T) {
    const Hd = V.hand; if (!Hd) return;
    V.hand = null;
    try { Hd.wrap.remove(); } catch (e) { /* ignore */ }
    if (T && T.vol) T.vol.classList.remove('ww-vgrab');
    try { ctls().setVolume(1, false); } catch (e) { /* ignore */ }
    V.muted = false;
    apply(0);
    emit('player:volume', { value: 1, muted: false, by: 'hand' });
    note('hand', { phase: 'end', fights: Hd.fights });
    emit('volume:hand', { phase: 'end', fights: Hd.fights });
  }

  // ------------------------------------------------------------ clock
  function tick() {
    const n = now(), dt = Math.min(1, (n - V.last) / 1000); V.last = n;   // a hidden tab never counts (visibilitychange resets V.last)
    if (!V.muted || doc.hidden) return;
    const w = why();
    if (w) { svEnd(); V.pend = 0; return; }
    svStart();
    V.t += dt;
    if (V.pend > 0) { V.pend -= dt; if (V.pend <= 0) { V.pend = 0; startHand(); } }
    svTick();
  }
  setInterval(tick, 100);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) svEnd();
    else V.last = now();
  });

  // ------------------------------------------------------------ wiring
  function bind() {
    const B = WW.bus; if (!B) return false;
    B.on('player:volume', onVolume);
    B.on('audio:ready', () => apply(0));
    return true;
  }
  if (!bind()) setTimeout(bind, 0);
  setTimeout(() => apply(0), 0);

  WW.volume = {
    state: () => ({ muted: V.muted, t: +V.t.toFixed(2), n: V.n, hand: !!V.hand, sv: !!SVS, silence: now() < silenceUntil, blocked: why(), handLast: !!st().volHandLast }),
    log: () => LOG.slice(),
    // true while the mute is ours: the hand is running, the hard silence after a mute, or a mute that is not blocked (other
    // listeners of the same 'player:volume' may run before ours). meta.js's S4 volume reaction and the director check it.
    busy: () => !!V.hand || V.pend > 0 || now() < silenceUntil || (effVol() <= 0 && !why()),
    // the 短视频 layer (off unless ?vsv=1 or this): a phone playing short videos somewhere in the room while muted
    shortVideo: (on) => {
      if (on == null) return SV.on;
      SV.on = !!on;
      if (!SV.on) svEnd();
      return SV.on;
    },
    // ?dev only: the next mute gets the hand (if the last one didn't: the no-repeat rule still holds)
    _force: /[?&]dev\b/.test(location.search) ? () => { V.force = true; } : undefined,
    // ?dev only: hold the hand at u seconds (null lets it run on); for frame sheets
    _scrub: /[?&]dev\b/.test(location.search) ? (u) => { if (V.hand) V.hand.freeze = u; return !!V.hand; } : undefined,
  };
})(window);
