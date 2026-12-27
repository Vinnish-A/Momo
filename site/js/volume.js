// 静音时不说话。声音恢复后再等两秒，第二幕起才贴着耳朵叫名字。
// 从第二幕起，第一次静音她会伸手去够音量条。往后四成概率，不连着两次。
// 可选的短视频层（?vsv=1）：静音期间房间里有人在刷短视频，静音开始时响，调回来的同一帧停。
// 高潮、小游戏、下播以后、安全暂停的时候都不做。标签页藏起来就停，回来还静音就接着来。没有闪烁。
// 只记一个数：本局静音了几次（st.volMutes），和上一次有没有出手（st.volHandLast）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.volume) return;
  const doc = root.document;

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
    a.volume(g, { t: t != null ? t : 0.02 });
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
    if (!s.name || d.hold || WW.ui?.live?.isPaused?.()) return 'hold';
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
    // 第一幕按下的静音只管音量，跨幕后再开声音也不追认。
    if (!WW.story?.current || WW.story.current.act === 'I') {
      V.n = 0;
      return;
    }
    s.volMutes = (s.volMutes || 0) + 1; V.n = s.volMutes;
    const prev = !!s.volHandLast;
    s.volHandLast = false; save();
    const w = why();
    if (w) { note('mute', { n: V.n, blocked: w }); return; }
    V.response = WW.controlHorror.note('mute');
    svStart();
    const roll = Math.random(), hand = !!V.response || (!prev && (!s.volHandSeen || roll < HAND_P || V.force === true));
    V.force = false;
    note('mute', { n: V.n, roll: +roll.toFixed(3), prevHand: prev, hand });
    if (hand) V.pend = 1.0;
  }
  function onRestore(by) {
    V.muted = false; V.pend = 0;
    if (!V.n && by==='player') return;
    const ran = by==='hand' || V.t >= 1.2, live = !why();
    svEnd();
    note('restore', { by, ran, t: +V.t.toFixed(2) });
    const ticket = WW.story.current?.ticket;
    const response = V.response;
    V.response = '';
    if (response === 'freeze' || response === 'warn') { cancelSilence(); apply(.02); return; }
    if (live) hardSilence(SILENCE_MS, ran ? async () => {
      if (V.hand?.control === 'volume') await WW.action.settled();
      if (ticket !== WW.story.current?.ticket) return;
      if (response === 'whisper') WW.controlHorror.whisper();
      else restoredVoice();
    } : null);
    else apply(0.02);
  }
  function restoredVoice() {
    const scene=WW.story.current, n=V.n;
    const valid=()=>WW.story.current?.ticket===scene?.ticket && !V.muted && V.n===n &&
      !blocked() && !doc.hidden && effVol()>RESTORE && !D().peakQuiet() && !D().calm &&
      !D().herAway && !D().clipOpen && !WW.chat.busy && !WW.action.busy();
    if (st().stage < 2 || !valid()) return;
    WW.voice.line(n>1 || st().stage===4 ? 'curse' : 'listen',{look:true,close:true,valid});
  }
  function onVolume(p = {}) {
    if (p.by === 'hand') return;
    if (V.hand?.control === 'volume') V.hand.playerChanged = true;
    if (V.hand?.control === 'volume' || V.pend) cancelControl();
    apply(0.02);
    const v = p.muted ? 0 : +p.value || 0;
    if (!V.muted && v <= 0) onMute();
    else if (V.muted && v > 0) onRestore('player');
  }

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

  // 只有玩家亲自按暂停键才会安排这次演出。暂停期间只让这一个动作动。
  let pendingResume = null;
  function clearResume() {
    if (!pendingResume) return;
    clearTimeout(pendingResume.timer);
    pendingResume = null;
    emit('player:pause-music', false);
  }
  function scheduleResume(delay) {
    const plan = pendingResume;
    plan.timer = setTimeout(async () => {
      if (plan !== pendingResume || doc.hidden) return;
      try {
        if (!WW.story.current?.active) await WW.stage.freeForPlayer();
        if (plan === pendingResume && plan.ticket === WW.story.current?.ticket) await reach('resume');
      } finally {
        if (plan === pendingResume) clearResume();
      }
    }, delay);
  }
  function available(control) {
    const d = D(), s = WW.story?.current, stage = WW.stage;
    if (!s || s.act === 'I' || !stage || doc.hidden || s.away || s.absent || s.ending || s.act === 'V' ||
        d.hold || d.herAway || d.modalOpen || d.clipOpen || d.gameOn || d.calm ||
        d.herStaring || d.peakQuiet() || d.st.ended || d.st.left || !d.st.name ||
        WW.games?.running || WW.climax.running || WW.ui.launcher.isOpen() ||
        WW.ui.vodPlayer?.isOpen() || !doc.body.classList.contains('route-live') ||
        stage.herHidden || stage.buffering || stage.frameInfo().shot !== 'stream' ||
        stage.performer.bodyFrozen || stage.rig.frozen ||
        stage.breakoutMode !== 'none' || s.active) return false;
    if (control === 'resume') return cstate().paused && s.player_paused;
    return V.muted && (V.hand?.touched || effVol() === 0) && !WW.ui.live.isPaused();
  }

  function cancelControl() {
    clearResume();
    V.pend = 0;
    if (!V.hand) return;
    V.hand.cancelled = true;
    if (WW.action.current()?.source === 'controls') WW.action.interrupt();
  }

  function onPause({paused, by}) {
    if (by === 'momo') return;
    cancelControl();
    if (!paused || by !== 'player' || doc.hidden || !WW.story.current?.controls_available) return;
    const response = WW.controlHorror.note('pause');
    if (response === 'freeze' && !V.muted) {
      pendingResume = { ticket:WW.story.current.ticket };
      return;
    }
    const last = st().lastResumeTouch;
    if (!response && last && (Date.now() - last < 120000 || Math.random() >= .3)) return;
    pendingResume = { ticket:WW.story.current.ticket, response };
    scheduleResume(response ? 1600 : 5000);
  }

  async function reach(control) {
    const resume = control === 'resume';
    if (V.hand || WW.action.busy() || !available(control)) return;
    const C = ctls(), ticket = WW.story.current.ticket, initial = C.state();
    C.reach(control);
    const start = C.target(control);
    if (!start) { C.reach(null); return; }
    const hand = V.hand = { control, touched:false, completed:false, cancelled:false };
    let pos = start;
    const valid = () => V.hand === hand && !hand.cancelled && !doc.hidden &&
      ticket === WW.story.current?.ticket &&
      (hand.completed || (available(control) && C.target(control)?.slider === start.slider));
    function target(k) {
      if (!hand.completed) pos = C.target(control, k) || pos;
      return pos;
    }
    function phase(phase, extra={}) {
      const p = {phase, ...pos, ...extra};
      if (phase !== 'drag') note(resume ? 'resume' : 'hand', p);
      emit(resume ? 'pause:hand' : 'volume:hand', p);
    }
    function turnUp(k) {
      if (!valid() || !hand.touched) return false;
      if (hand.completed) return true;
      pos = C.target(control,k);
      if (!pos) return false;
      C.setVolume(k,k===0);
      if (start.slider) phase('drag',{value:k});
      if (k >= 1 && valid()) {
        hand.completed = true;
        st().volHandSeen = st().volHandLast = true;
        save();
        onRestore('hand');
        emit('player:volume',{value:1,muted:false,by:'hand'});
        phase('release');
      }
      return true;
    }
    function touch() {
      if (!valid() || hand.touched) return false;
      hand.touched = true;
      target();
      phase('grip');
      if (!valid()) return false;
      if (resume) {
        hand.completed = true;
        st().lastResumeTouch = Date.now();
        save();
        WW.ui.live.paused(false,'momo');
      } else {
        gripSound();
        if (!start.slider) return turnUp(1);
      }
      return true;
    }
    const args = {control,target,touch,valid};
    if (start.slider) args.drag = turnUp;
    try {
      const response = resume ? pendingResume?.response : V.response;
      if (response) {
        await WW.controlHorror.before(response, valid, gripSound);
        if (!valid()) return;
      }
      const result = await WW.action.perform({id:'player_controls',args}, {
        source:'controls', onStart:()=>phase('start'),
      });
      if (result.error) console.error('操作播放器失败',result.error);
    } finally {
      killHandSound();
      if (!resume && hand.touched && !hand.completed && !hand.playerChanged) {
        C.setVolume(initial.volume,initial.muted);
        apply(0);
      }
      C.reach(null);
      V.hand = null;
      phase('end',{completed:hand.completed});
    }
  }

  // ------------------------------------------------------------ clock
  function tick() {
    const n = now(), dt = Math.min(1, (n - V.last) / 1000); V.last = n;   // a hidden tab never counts (visibilitychange resets V.last)
    if (!V.muted || (!V.n && !V.pend) || doc.hidden) return;
    const w = why();
    if (w) { svEnd(); V.pend = 0; return; }
    svStart();
    V.t += dt;
    if (V.pend > 0) { V.pend -= dt; if (V.pend <= 0) { V.pend = 0; reach('volume'); } }
    svTick();
  }
  setInterval(tick, 100);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) {
      svEnd();
      if (!pendingResume || !cstate().paused) return cancelControl();
      // 玩家先暂停再离开，音乐可以往下走。手伸到一半也停在这一帧。
      clearTimeout(pendingResume.timer);
      emit('player:pause-music', true);
    } else {
      V.last = now();
      if (pendingResume && !V.hand && (!WW.controlHorror.due() || V.muted)) scheduleResume(450);
    }
  });

  // ------------------------------------------------------------ wiring
  function bind() {
    const B = WW.bus; if (!B) return false;
    B.on('player:volume', onVolume);
    B.on('player:pause', onPause);
    for (const k of ['ui:route','story:node','modal:open','games:start','vod:open','story:climax','ui:cam'])
      B.on(k,cancelControl);
    B.on('audio:ready', () => apply(0));
    return true;
  }
  if (!bind()) setTimeout(bind, 0);
  setTimeout(() => apply(0), 0);

  WW.volume = {
    // 上一次静音她没出手，第七、八次可能由切屏触发。台词要等她把声音拉回来。
    restoreForControl(response) {
      if (!V.muted || V.hand || V.pend || !available('volume')) return;
      V.response = response;
      V.pend = .1;
    },
    state: () => ({ muted: V.muted, t: +V.t.toFixed(2), n: V.n, hand: !!V.hand, sv: !!SVS, silence: now() < silenceUntil, blocked: why(), handLast: !!st().volHandLast }),
    log: () => LOG.slice(),
    // true while the mute is ours: the hand is running, the hard silence after a mute, or a mute that is not blocked (other
    // listeners of the same 'player:volume' may run before ours). meta.js's S4 volume reaction and the director check it.
    busy: () => !!V.hand || V.pend > 0 || now() < silenceUntil || (V.n > 0 && effVol() <= 0 && !why()),
    // the 短视频 layer (off unless ?vsv=1 or this): a phone playing short videos somewhere in the room while muted
    // 开发页可指定下一次静音触发，仍然不连着来两次。
    _force: /[?&]dev\b/.test(location.search) ? () => { V.force = true; } : undefined,
  };
})(window);
