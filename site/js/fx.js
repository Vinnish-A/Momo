// WW.fx：整页的「一下」——画面、声音、动作落在同一帧（DDLC 那种）。
// 用户：「输入名字出现流血眼睛的时候，应该是全屏幕变黑、出现音效，然后眼睛还流血」「我们整体都缺少这种配合」
//
//   WW.fx.hit({ lead, leadMs, black, hush, image, imageFit, pos, ms, motion, sound, after, safe, text, content, z, frame, target, tail, wait,
//               passThrough, onLand, stimulus, buzz, priority }) → { done, landed, release(), el, id, skipped? }
//     lead    'skip' 音乐跳针 | 'stutter' 卡住 | 'detune' 往下塌 | 'silence' 一下子数字零 | 不给：直接打。leadMs：前奏多长（默认按种类）
//     black   整个视口一帧变黑，盖过一切（弹窗也盖住）。默认 true；false = 透明层（只放图 / 动作）
//     hush    打下去那一帧把房间（音乐、雨、底噪）切到数字零，收的时候原样回来；刺耳声、低鸣、人声照样响
//     image   图片地址，或一串帧 [{src, at}]（at = 打下去之后多少毫秒换这一帧）。imageFit 'cover'|'contain'，pos = object-position
//     ms      停多久（默认 900）
//     motion  'stop'（约 8 fps 的定格跳帧）'shake' 'zoom'（慢慢逼近）'tear'（横向切片错位）'flicker'，可以组合成数组
//     sound   同一帧的声音：'sting' 'scream' 'static' 'thud' 'croak' 'drone'（低鸣，收的时候一刀切）或音效名 / 函数，可以是数组
//     after   'snap' 硬切回来，像什么都没发生（默认）| 'glitch' 回来时一下数字撕裂 | 'hold' 一直黑着，等 release()
//     text    黑底上一行很暗的字（踢人那种）
//     content (box, ctl) => cleanup：在这一层里自己画；ctl = { ms, safe, at(ms, fn), t0(), ended() }
//     frame   选择器 / 元素：只盖住它（比如 '#player'，她的画面）；target：shake / stop / zoom 也作用在这个真实元素上（没有图也能让画面震）
//     tail    毫秒：画面硬切回来以后死寂再多留一会儿 · wait：最多等图解码多久再落地（默认 350）· passThrough：不挡点击（透明的一下默认如此）
//     onLand  落地那一帧的回调（也有 landed Promise）· stimulus：发 ui:stimulus {kind} · buzz：手机震动毫秒
//     priority 数字，默认 0：正在打的那一下更高时这一下不打（返回 skipped:true）；新的一下接管旧的时，旧的切的死寂交给新的，不会中间回来一下
//     sound 也可以是 { name, gain, ms, hold, delay }；image 帧里 { src: null, at } = 那一刻全黑
//   fx.preload(urls) → Promise：先把图解码好。
//   发 fx:hit {phase:'lead'|'hit'|'after'|'done'|'skipped', id}。
//   光敏安全：整页明暗来回一秒最多三次（flicker 至少隔 340 ms 才换一次，而且只是压暗不是白闪）；
//   安全模式不闪、不撕、动作小、声音轻一点。
//
//   WW.fx.eye({ src: {open,b1,b2,b3,cb3}, drop:{x,y,trail}, ms, onLand, onBack }) → 取名框第三次被拒的那只眼睛：
//     音乐跳一下 → 全黑 + 刺耳声（同一帧），房间切到零，低鸣起来 → 眼睛占满屏幕，一格一格变得不对（斜看、扫视、锁定你后一动不动，
//     瞳孔跟着越来越快的心跳一级级放大，血丝从眼角爬进来，黑红的血流出屏幕，眨眼后是湿的）→ 最后三格扑近 + 一声静电「嗒」→
//     2.6 秒硬切回来（onBack），声音原样回来。时间线在 fx.eyeTimeline；fx.eyePrep(src) 可以提前算好。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const fx = (WW.fx = WW.fx || {});
  const now = () => performance.now();
  const emit = (k, p) => { try { WW.bus && WW.bus.emit && WW.bus.emit(k, p); } catch (e) { /* ignore */ } };
  const arr = (v) => (v == null || v === false ? [] : Array.isArray(v) ? v : [v]);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const safeNow = () => !!(WW.safeMode || (doc.documentElement && doc.documentElement.classList.contains('safe-mode')) ||
    (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches));
  const LEAD_MS = { skip: 140, stutter: 320, detune: 650, silence: 480 };
  let seq = 0, cur = null, handover = false, tailTok = 0;
  const restoreRoom = () => { try { const a = WW.audio; if (a && a.state && a.state().cut === 'silence') a.cut('restore'); } catch (e) { /* ignore */ } };

  function style() {
    if (doc.getElementById('wwfx-style')) return;
    const css = doc.createElement('style'); css.id = 'wwfx-style';
    css.textContent =
      '.wwfx{position:fixed;inset:0;z-index:2147483646;overflow:hidden;pointer-events:auto;contain:strict;cursor:none;touch-action:none}' +
      '.wwfx.is-black{background:#000}.wwfx-st{position:absolute;inset:0;will-change:transform;transform-origin:50% 45%}' +
      '.wwfx-st>img,.wwfx-sl>img{position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}' +
      '.wwfx-sl{position:absolute;inset:0;overflow:hidden}.wwfx-t{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;' +
      'color:#1b1b1b;font:500 15px/1.6 var(--sans,system-ui,sans-serif);letter-spacing:.12em;pointer-events:none}' +
      '.wwfx-bars{position:fixed;inset:0;z-index:2147483646;pointer-events:none}.wwfx-bars i{position:absolute;left:0;right:0;background:#000}' +
      '.wwfx-eye{position:absolute;overflow:hidden;' +
      '-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 14%,#000 84%,transparent 100%),linear-gradient(to right,transparent 0,#000 9%,#000 91%,transparent 100%);-webkit-mask-composite:source-in;' +
      'mask-image:linear-gradient(to bottom,transparent 0,#000 14%,#000 84%,transparent 100%),linear-gradient(to right,transparent 0,#000 9%,#000 91%,transparent 100%);mask-composite:intersect}' +
      '.wwfx-eye img{position:absolute;inset:0;width:100%;height:100%;display:block}.wwfx-drip{position:absolute;left:0;top:0;pointer-events:none}';
    (doc.head || doc.documentElement).append(css);
  }

  // ---------------------------------------------------------------- 声音
  const A = () => WW.audio;
  const audioOn = () => { const a = A(); return !!(a && a.started); };
  function lead(kind, ms) {
    const a = A(); if (!a || !kind) return;
    try {
      if (kind === 'skip') a.music?.distort?.('skip', { back: 0.42 });
      else if (kind === 'stutter') a.music?.distort?.('stutter', { len: Math.max(0.06, ms / 4000), n: 3 });
      else if (kind === 'detune') a.music?.distort?.('wow', { sec: Math.max(0.8, ms / 1000 * 1.6), depth: 0.05, hz: 0.7 });
      else if (kind === 'silence') a.cut?.('silence');
    } catch (e) { /* ignore */ }
  }
  // 声音：名字、函数，或 { name, gain, ms, hold, delay }（delay 毫秒，挂在落地那一帧之后）
  function sounds(list, o) {
    const a = A(), held = {}; if (!a) return held;
    for (const s0 of arr(list)) {
      const s = s0 && typeof s0 === 'object' ? s0 : { name: s0 };
      const play = () => {
        try {
          const n = s.name, G = s.gain != null ? +s.gain : null;
          if (typeof n === 'function') n();
          else if (n === 'sting') a.sting?.({ pre: 0, dur: s.ms ? s.ms / 1000 : o.safe ? 0.45 : 0.7, gain: G != null ? G : o.safe ? -9 : -1, hold: s.hold });
          else if (n === 'scream') a.scream?.({ ms: s.ms || Math.min(900, o.ms), hold: s.hold != null ? s.hold : 0, gain: G != null ? G : undefined });
          else if (n === 'static') a.glitch?.('tear', s.ms || Math.min(700, Math.max(240, o.ms * 0.6)), G != null ? { gain: G } : {});
          else if (n === 'thud') a.sfx?.('thump_low');
          else if (n === 'croak') a.croak?.({ level: 3, gain: G != null ? G : o.safe ? -6 : 0 });
          else if (n === 'drone') held.drone = a.swell?.({ ms: s.ms || Math.max(1200, o.ms), gain: G != null ? G : o.safe ? -12 : -4, duck: 10 });
          else if (n) a.sfx?.(n, G != null ? { gain: G } : {});
        } catch (e) { /* ignore */ }
      };
      if (s.delay > 0) o.at(+s.delay, play); else play();
    }
    return held;
  }
  const elOf = (x) => (!x ? null : typeof x === 'string' ? doc.querySelector(x) : x.nodeType === 1 ? x : null);
  // 图先解码好再落地（刺耳声和图要同一帧）：fx.preload(urls) → Promise<[bool]>。解码好的 Image 留着（不留会被回收，画的时候又得现解码）
  const decoded = new Map(), kept = new Map();
  fx.preload = function (urls) {
    return Promise.all(arr(urls).filter(Boolean).map((u) => {
      if (decoded.has(u)) return decoded.get(u);
      const im = new Image(); im.decoding = 'async'; im.src = u; kept.set(u, im);
      const p = (im.decode ? im.decode() : new Promise((r, j) => { im.onload = r; im.onerror = j; })).then(() => true, () => { kept.delete(u); return false; });
      decoded.set(u, p); return p;
    }));
  };
  // 这一帧：页面看得见就是下一个 rAF（图和声音落在同一帧），切到后台时 rAF 不走，就直接来
  const onFrame = (fn) => { if (doc.hidden || !root.requestAnimationFrame) setTimeout(fn, 0); else root.requestAnimationFrame(fn); };
  // 元素在屏幕上的横向位置 → 声像 -1…1（乘 k，默认 0.8：不全偏到一边）
  fx.panOf = function (x, k = 0.8) {
    const e = elOf(x); if (!e || !e.getBoundingClientRect) return 0;
    const r = e.getBoundingClientRect(), W = root.innerWidth || 1;
    if (!r.width) return 0;
    return Math.max(-1, Math.min(1, ((r.left + r.width / 2) / W * 2 - 1) * k));
  };
  // 图和声音同一帧（共用的一层）：WW.fx.showWithSound(images, show, sound, o?) → Promise<{shown, ok, pan}>
  //   images：url / <img> / 数组。先全部载完、解码好（<img> 就在它自己身上 decode()），同时把 o.sounds（声音名字）解码好、
  //   挂起的音频上下文先叫醒；然后同一个 requestAnimationFrame 里先 show()（把图放上去，返回放上去的元素），再 sound({pan})。
  //   pan：show() 返回的元素（或 o.at）在屏幕上的位置换算的声像；o.pan 给数字就用它。等的时候画面别动（黑着 / 还是原来那样）。
  //   o.wait：最多等多久（默认 12000 ms）；等不到：o.miss 'show'（默认，照样同一帧放）| 'skip'（不放也不响）。
  //   o.alive()：等完了再问一次还要不要（窗口已经关了 → 返回 false，什么都不做）
  fx.showWithSound = function (images, show, sound, o = {}) {
    const list = arr(images).filter(Boolean);
    const decs = list.map((x) => (typeof x === 'string' ? fx.preload([x]).then((r) => r[0])
      : x && x.decode ? x.decode().then(() => true, () => false) : Promise.resolve(!!x)));
    const a = A(), waits = [Promise.all(decs).then((r) => r.every(Boolean))];
    if (a && o.sounds && a.preload) waits.push(Promise.resolve(a.preload(arr(o.sounds))).catch(() => null));
    if (a && a.started && a.ctx && a.ctx.state === 'suspended' && !WW.ui?.live?.isPaused?.()) { try { waits.push(Promise.race([a.ctx.resume(), new Promise((r) => setTimeout(r, 300))]).catch(() => null)); } catch (e) { /* ignore */ } }
    const cap = new Promise((r) => setTimeout(() => r('timeout'), o.wait != null ? +o.wait : 12000));
    return Promise.race([Promise.all(waits).then((r) => r[0]), cap]).then((ok) => new Promise((res) => {
      const late = ok === 'timeout';
      if ((late && o.miss === 'skip') || (o.alive && !o.alive())) { res({ shown: false, ok: false, pan: 0 }); return; }
      onFrame(() => {
        if (o.alive && !o.alive()) { res({ shown: false, ok: false, pan: 0 }); return; }
        let el = null;
        try { el = show ? show() : null; } catch (e) { console.warn('[fx] showWithSound show', e); }
        if (el === false) { res({ shown: false, ok: false, pan: 0 }); return; }
        const pan = typeof o.pan === 'number' ? o.pan : o.pan === false ? 0 : fx.panOf(o.at || el);
        try { if (sound) sound({ pan }); } catch (e) { console.warn('[fx] showWithSound sound', e); }
        emit('fx:sync', { ok: ok === true, late, pan });
        res({ shown: true, ok: ok === true, pan });
      });
    }));
  };
  // fx.hit 的声音名字 → 要先解码的音频（静电那一下撕裂用 glitch_burst，thud 是 thump_low）
  const SOUND_FILES = { static: 'glitch_burst', thud: 'thump_low', drone: null };
  const soundFiles = (list) => arr(list).map((s) => (s && typeof s === 'object' ? s.name : s)).filter((n) => typeof n === 'string')
    .map((n) => (n in SOUND_FILES ? SOUND_FILES[n] : n)).filter(Boolean);

  // ---------------------------------------------------------------- 一下
  //   另外的选项：frame（选择器 / 元素：只盖住它，比如 '#player'）· target（选择器 / 元素：shake / stop / zoom 也作用在这个真实元素上，
  //   没有图也能让她的画面震）· tail（毫秒：画面硬切回来以后，死寂再多留一会儿）· wait（毫秒：最多等图解码这么久再落地，默认 350）·
  //   passThrough（不挡点击、不藏鼠标；透明的一下默认就是）· onLand()（落地那一帧）· stimulus（发 ui:stimulus {kind}）· buzz（手机震动毫秒）·
  //   priority（数字，默认 0：正在打的那一下优先级更高时，这一下不打，返回 skipped:true）
  //   image 帧里 { src: null, at } = 那一刻全黑（图藏起来）
  fx.hit = function (o = {}) {
    const pri = +o.priority || 0;
    if (cur && cur.pri > pri) {
      emit('fx:hit', { phase: 'skipped', pri, busy: cur.pri });
      return { done: Promise.resolve(false), landed: Promise.resolve(false), release() {}, el: null, id: 0, skipped: true };
    }
    handover = false;
    if (cur) cur.end(true);                         // 上一下还没收：直接收掉（它切的死寂交给这一下）
    const inherit = handover || !!tailTok; handover = false; tailTok = 0;
    style();
    const id = ++seq, safe = o.safe != null ? !!o.safe : safeNow();
    const ms = Math.max(60, +o.ms || 900), motion = new Set(arr(o.motion));
    if (safe) { motion.delete('flicker'); motion.delete('tear'); }
    const leadKind = o.lead || null, leadMs = leadKind ? (o.leadMs != null ? +o.leadMs : LEAD_MS[leadKind] || 150) : 0;
    const after = o.after || 'snap', black = o.black !== false;
    let endRes, landRes; const done = new Promise((r) => { endRes = r; }), landed = new Promise((r) => { landRes = r; });
    const H = { id, pri, ended: false, raf: 0, cleanup: null, held: {}, hushed: false, t0: 0 };
    const timers = []; const at = (t, fn) => timers.push(setTimeout(() => { if (H.ended) return; try { fn(); } catch (e) { console.warn('[fx]', e); } }, t));
    // 只收自己切掉的声音：之前已经是 silence（导演自己切的）就不替它恢复
    const cutNow = () => { try { return (A() && A().state && A().state().cut) || 'restore'; } catch (e) { return 'restore'; } };
    if (inherit || (leadKind === 'silence' && cutNow() !== 'silence')) H.hushed = true;
    const el = doc.createElement('div'); el.className = 'wwfx'; el.setAttribute('aria-hidden', 'true');
    if (o.z) el.style.zIndex = String(o.z);
    if (o.passThrough || (o.passThrough == null && !black)) { el.style.pointerEvents = 'none'; el.style.cursor = 'auto'; }
    const stg = doc.createElement('div'); stg.className = 'wwfx-st'; el.append(stg);
    const frameEl = elOf(o.frame), targetEl = elOf(o.target);
    // 图：一张，或者一串帧
    const frames = typeof o.image === 'string' ? [{ src: o.image, at: 0 }] : arr(o.image).filter((f) => f && 'src' in f);
    const first = frames.find((f) => f.src);
    const imgs = [];
    const mkImg = (src) => {
      const im = doc.createElement('img'); im.alt = ''; im.draggable = false; im.decoding = 'sync'; if (src) im.src = src;
      im.style.objectFit = o.imageFit || 'cover'; im.style.objectPosition = o.pos || 'center';
      return im;
    };
    // 图：先全部载完、解码好（这几个 <img> 自己也 decode），声音也先解码好：等到了才落地，黑 + 图 + 声音同一帧
    let imgOk = true;
    const decodeAll = () => Promise.all([fx.preload(frames.map((f) => f.src)).then((r) => r.every(Boolean)),
      Promise.all(imgs.map((im) => (im.decode && im.getAttribute('src') ? im.decode().then(() => true, () => false) : true))).then((r) => r.every(Boolean)),
      A() && A().preload ? Promise.resolve(A().preload(soundFiles(o.sound))).catch(() => null) : null]).then((r) => r[0] && r[1]);
    let slices = null;
    if (first) {
      const src0 = frames[0].src;
      if (motion.has('tear')) {                     // 横向切片：每片一张同样的图，各自错开
        slices = [];
        const n = 7;
        for (let k = 0; k < n; k++) {
          const sl = doc.createElement('div'); sl.className = 'wwfx-sl';
          const a = (k / n) * 100, b = 100 - ((k + 1) / n) * 100;
          sl.style.clipPath = `inset(${a.toFixed(2)}% 0 ${b.toFixed(2)}% 0)`;
          const im = mkImg(src0); sl.append(im); stg.append(sl); imgs.push(im); slices.push(sl);
        }
      } else { const im = mkImg(src0); stg.append(im); imgs.push(im); }
      if (!src0) imgs.forEach((im) => { im.style.visibility = 'hidden'; });
    }
    const ready = first ? decodeAll() : null;
    if (o.text) { const tx = doc.createElement('div'); tx.className = 'wwfx-t'; tx.textContent = o.text; el.append(tx); }
    const tgtTf = targetEl ? targetEl.style.transform : '';

    H.end = (quiet) => {
      if (H.ended) return; H.ended = true;
      timers.forEach(clearTimeout); cancelAnimationFrame(H.raf);
      try { H.cleanup && H.cleanup(); } catch (e) { /* ignore */ }
      try { if (H.held.drone) H.held.drone.stop('cut', { keepRoom: true }); } catch (e) { /* ignore */ }
      if (targetEl) targetEl.style.transform = tgtTf;
      if (H.hushed) {
        // 被下一下接管（quiet）：死寂交给它，不在中间回来一下；tail：画面先回来，死寂再留一会儿（期间来了新的一下也交给它）
        if (quiet) handover = true;
        else if (o.tail > 0) { const tk = (tailTok = H.id); setTimeout(() => { if (tailTok === tk) { tailTok = 0; restoreRoom(); } }, +o.tail); }
        else restoreRoom();
      }
      el.remove();
      if (cur === H) cur = null;
      if (!quiet && after === 'glitch') glitchBack(safe);
      emit('fx:hit', { phase: 'done', id });
      landRes(false); endRes(true);
    };
    const release = () => { if (!H.ended) { emit('fx:hit', { phase: 'after', id, how: after }); H.end(false); } };
    cur = H;

    // 前奏，然后同一帧：黑 + 图 + 声音 + 动作
    emit('fx:hit', { phase: 'lead', id, lead: leadKind, ms: leadMs });
    lead(leadKind, leadMs);
    const land = () => {
      if (H.ended) return;
      if (black) el.classList.add('is-black');
      if (!imgOk) imgs.forEach((im) => { im.style.visibility = 'hidden'; });   // 图等不到：这一下只黑 + 响，图不晚一拍再冒出来
      if (frameEl) {                                // 只盖住这个元素（她的画面）
        const r = frameEl.getBoundingClientRect();
        Object.assign(el.style, { inset: 'auto', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      }
      doc.documentElement.append(el);
      if (o.hush && audioOn() && cutNow() !== 'silence') { try { A().cut('silence'); H.hushed = true; } catch (e) { /* ignore */ } }
      H.held = sounds(o.sound, { ms, safe, at });
      H.t0 = now();
      if (o.stimulus) emit('ui:stimulus', { kind: o.stimulus === true ? 'scare' : o.stimulus });
      if (o.buzz) { try { if (WW.meta && WW.meta.buzz) WW.meta.buzz(o.buzz); else if (navigator.vibrate && root.matchMedia && root.matchMedia('(pointer: coarse)').matches) navigator.vibrate(o.buzz); } catch (e) { /* ignore */ } }
      if (typeof o.content === 'function') { try { H.cleanup = o.content(stg, { ms, safe, at, t0: () => H.t0, ended: () => H.ended }) || null; } catch (e) { console.warn('[fx] content', e); } }
      frames.slice(1).forEach((f) => at(+f.at || 0, () => { for (const im of imgs) { if (f.src) { im.src = f.src; im.style.visibility = ''; } else im.style.visibility = 'hidden'; } }));
      animate();
      try { o.onLand && o.onLand(); } catch (e) { console.warn('[fx] onLand', e); }
      emit('fx:hit', { phase: 'hit', id, image: first && first.src, ms, frame: !!frameEl, sound: arr(o.sound).map((s) => (s && s.name) || s).filter((s) => typeof s === 'string') });
      landRes(true);
      if (after !== 'hold') at(ms, release);
    };
    // 前奏和等图同时走；图（和声音）解码好了才落地，落地在下一个 rAF 里（DOM 和声音同一帧）。
    // 慢网：前奏的死寂 / 原来的画面先撑着，最多等 wait 毫秒（默认 10000）；还没好就只黑 + 响，不让图晚一拍才出来
    const landF = () => onFrame(() => { if (!H.ended) land(); });
    const go = () => { if (leadMs > 0) at(leadMs, landF); else landF(); };
    if (ready) {
      const wait = o.wait != null ? +o.wait : 10000, t0 = now();
      let fired = false;
      const fire = (ok) => { if (fired) return; fired = true; imgOk = ok === true; const left = Math.max(0, leadMs - (now() - t0)); if (left > 0) at(left, landF); else landF(); };
      ready.then(fire, () => fire(false)); at(Math.max(wait, leadMs), () => fire(false));
    } else go();

    // 动作：一个 rAF 循环；'stop' 把时间量化到 8 fps（定格跳帧）。target 给了就让那个真实元素一起动
    function animate() {
      const sh = motion.has('shake'), zm = motion.has('zoom'), sp = motion.has('stop'), fl = motion.has('flicker'), tr = !!slices;
      if (!sh && !zm && !sp && !fl && !tr) return;
      let lastStep = -1, jx = 0, jy = 0, jr = 0, lastFlick = 0, dim = false;
      const tick = () => {
        if (H.ended) return;
        const t = now() - H.t0;
        const step = sp ? Math.floor(t / 125) : Math.floor(t / 16);
        if (step !== lastStep) {
          lastStep = step;
          if (sp) { const a = safe ? 0.25 : 0.9; jx = rnd(-a, a); jy = rnd(-a, a); jr = rnd(-0.4, 0.4) * (safe ? 0.3 : 1); }
          if (tr) for (const sl of slices) sl.style.transform = Math.random() < (sp ? 0.6 : 0.35) ? `translateX(${rnd(-6, 6).toFixed(1)}%)` : 'translateX(0)';
        }
        const kq = Math.min(1, (sp ? Math.floor(t / 125) * 125 : t) / ms);
        let x = jx, y = jy, s = 1;
        if (zm) s *= 1 + (safe ? 0.05 : 0.16) * (1 - Math.pow(1 - kq, 1.6));
        if (sh) { const d = Math.exp(-t / 260) * (safe ? 0.6 : 2.2); x += Math.sin(t / 19) * d; y += Math.cos(t / 23) * d * 0.8; }
        const tf = `translate(${x.toFixed(2)}%,${y.toFixed(2)}%) rotate(${jr.toFixed(2)}deg) scale(${s.toFixed(4)})`;
        stg.style.transform = tf;
        if (targetEl) targetEl.style.transform = (tgtTf ? tgtTf + ' ' : '') + tf;
        // 明暗来回至少隔 340 ms（一秒最多三次），而且只是压暗，不是白闪
        if (fl && t - lastFlick > 340) { lastFlick = t; dim = !dim && Math.random() < 0.7; stg.style.opacity = dim ? '0.22' : '1'; }
        H.raf = requestAnimationFrame(tick);
      };
      H.raf = requestAnimationFrame(tick);
    }
    return { done, landed, release, el, id };
  };
  // 回来时一下数字撕裂：两三道黑条 + 同一帧的卡顿声
  function glitchBack(safe) {
    try { A()?.glitch?.('hiccup', 120); } catch (e) { /* ignore */ }
    if (safe) return;
    const b = doc.createElement('div'); b.className = 'wwfx-bars';
    for (let k = 0; k < 3; k++) { const i = doc.createElement('i'); i.style.top = rnd(5, 90).toFixed(1) + '%'; i.style.height = rnd(1.5, 6).toFixed(1) + '%'; i.style.transform = `translateX(${rnd(-8, 8).toFixed(1)}%)`; b.append(i); }
    doc.documentElement.append(b);
    setTimeout(() => b.remove(), 110);
  }
  fx.active = () => !!cur;
  fx.release = () => { if (cur) cur.end(false); };
  // 房间一下子静到数字零（DDLC 的死寂），画面那一帧就切；只恢复自己切的：
  //   const tok = WW.fx.hush({ stall: 450 })  // stall：同一帧一声直播卡住的数字嗡声，房间死寂
  //   … WW.fx.unhush(tok)                     // 同一帧回来；之前已经是 silence（别人切的）就返回 0，也不替人恢复
  //   WW.fx.hushForget()：别人要接管（比如她发疯那段自己切静音）时调用，之前的 unhush 不再恢复
  let hushTok = 0;
  fx.hush = function (o = {}) {
    const a = A(); if (!a || !a.started || !a.cut) return 0;
    try { if (a.state && a.state().cut === 'silence') return 0; } catch (e) { return 0; }
    const tok = (hushTok = ++seq);
    // stall：卡住的数字嗡声走 fx 总线（不受静音影响），和死寂同一帧——不用定时器，主线程卡顿时也不会错开
    if (o.stall) { try { a.glitch?.('freeze', o.stall); } catch (e) { /* ignore */ } }
    try { a.cut('silence'); } catch (e) { /* ignore */ }
    emit('fx:hush', { on: true, tok, stall: +o.stall || 0 });
    return tok;
  };
  fx.unhush = function (tok) {
    if (!tok || tok !== hushTok) return false;
    hushTok = 0;
    try { const a = A(); if (a && a.state && a.state().cut === 'silence') a.cut('restore'); } catch (e) { /* ignore */ }
    emit('fx:hush', { on: false, tok });
    return true;
  };
  fx.hushForget = () => { hushTok = 0; };

  // ---------------------------------------------------------------- 取名框的眼睛（整屏）
  // 协调人：「眼睛本身是一只正常、健康的眼睛，只有一小滴红，看着很平静」→ 让它在 2.4 秒里一格一格（定格）地变得不对，暗，不血腥：
  //   斜着看 → 两三下很快的扫视 → 锁定你，之后一动不动；瞳孔一级一级放大，快把虹膜吞掉；血丝从两个眼角爬进眼白；
  //   血变成又粗又暗、几乎是黑的一道，流出屏幕下沿，内眼角再流一道；眨一次眼，睁开时已经是湿的；
  //   最后 300 ms 两三格扑近 20%，然后硬切。声音：低鸣下面心跳跟着瞳孔越来越快，扑过来那一下是一声干脆的静电「嗒」。
  // 图是 1200×500（img/eye/eye.json）。整只眼在 canvas 上按状态重画：先把原来的虹膜抹成眼白（每一行用左右两边的眼白插值），
  // 再把虹膜（提亮一点、偏棕，这样纯黑的瞳孔看得出在放大）画到要看的位置，眼睑形状裁掉露出去的部分。
  const EYE_AR = 1200 / 500, IRIS = { x: 586, y: 236, r: 108 };
  const LID_UP = [[318, 322], [345, 290], [380, 252], [420, 215], [470, 182], [530, 160], [590, 150], [650, 152], [710, 166], [770, 193], [812, 222], [836, 252]];
  const LID_LO = [[836, 252], [800, 288], [750, 318], [690, 340], [620, 350], [550, 353], [480, 350], [420, 343], [370, 336], [330, 329], [318, 322]];
  const INNER = [328, 330];                       // 内眼角（泪阜那边，图的左边）
  // 时间线：毫秒，从全黑 + 刺耳声那一帧算起
  const EYE_T = {
    black: 200,
    look: [[0, 62, -10], [380, -48, 8], [520, 34, -12], [680, 0, 0]],      // 斜着看 → 扫视 → 扫视 → 锁定（之后不再动）
    beats: [680, 1120, 1470, 1760, 1990, 2170],                            // 心跳越来越快，瞳孔跟着每一下放大一级
    pupil: [[0, 40], [1120, 54], [1470, 68], [1760, 82], [1990, 94], [2170, 102]],
    veins: [900, 2200],
    frames: [[0, 'open'], [950, 'b1'], [1150, 'b2'], [1350, 'b3']],
    streams: [[1350, 'main'], [1600, 'inner']],
    blink: [1820, 1940],
    lunge: [[2300, 1.07], [2400, 1.14], [2500, 1.2]],                    // 最后 300 ms：三格扑近 20%
    end: 2600,
  };
  fx.eyeTimeline = EYE_T;
  const stepAt = (list, t) => { let v = list[0]; for (const e of list) if (t >= e[0]) v = e; return v; };
  function smoothPath(c, pts, move) {
    if (move) c.moveTo(pts[0][0], pts[0][1]); else c.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  }
  const lidPath = (c) => { c.beginPath(); smoothPath(c, LID_UP, true); smoothPath(c, LID_LO, false); c.closePath(); };
  function makeVeins() {
    let s = 1031; const R = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const starts = [[338, 318], [352, 303], [366, 331], [398, 339], [386, 266], [824, 254], [810, 234], [798, 284], [768, 306], [780, 207]];
    const out = [];
    const grow = (x, y, ang, n, w, delay, depth) => {
      const pts = [[x, y]];
      for (let i = 0; i < n; i++) {
        ang += (R() - 0.5) * 0.7; const st = 5 + R() * 4;
        x += Math.cos(ang) * st; y += Math.sin(ang) * st; pts.push([x, y]);
        if (depth < 2 && R() < 0.16) grow(x, y, ang + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), Math.max(4, Math.floor(n * 0.45)), w * 0.62, delay + (i / n) * 0.45, depth + 1);
      }
      out.push({ pts, w, delay });
    };
    for (const [x, y] of starts) grow(x, y, Math.atan2(IRIS.y - y, IRIS.x - x) + (R() - 0.5) * 0.5, 16 + Math.floor(R() * 12), 2 + R(), R() * 0.35, 0);
    return out;
  }
  function drawVeins(c, veins, kv) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const v of veins) {
      const p = Math.max(0, Math.min(1, kv * 1.4 - v.delay)), m = Math.floor(p * (v.pts.length - 1));
      if (m < 1) continue;
      c.strokeStyle = 'rgba(70,0,2,0.2)'; c.lineWidth = v.w * 2.4;
      c.beginPath(); c.moveTo(v.pts[0][0], v.pts[0][1]); for (let i = 1; i <= m; i++) c.lineTo(v.pts[i][0], v.pts[i][1]); c.stroke();
      c.strokeStyle = 'rgba(84,4,8,0.78)';
      for (let i = 1; i <= m; i++) {
        c.lineWidth = Math.max(0.5, v.w * 0.72 * (1 - 0.7 * (i / v.pts.length)));
        c.beginPath(); c.moveTo(v.pts[i - 1][0], v.pts[i - 1][1]); c.lineTo(v.pts[i][0], v.pts[i][1]); c.stroke();
      }
    }
  }
  // 一次性的准备：眼白补丁、提亮的虹膜、窗户反光、血丝（同源的图，getImageData 可以读）
  let eyePrep = null;
  function prepEye(src) {
    if (eyePrep && eyePrep.key === src.open) return eyePrep;
    const P = (eyePrep = { key: src.open, ready: false, imgs: {} });
    P.p = (async () => {
      // 2× 的图（img/eye/xxx@2x.jpg，美术给）优先；哪一张没有就用 1× 那张
      const at2x = (u) => String(u).replace(/(\.[a-z0-9]+)(\?.*)?$/i, '@2x$1$2');
      const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth ? im : null); im.onerror = () => res(null); im.src = u; });
      await Promise.all(['open', 'b1', 'b2', 'b3', 'cb3'].map(async (k) => {
        if (!src[k]) return;
        P.imgs[k] = (await load(at2x(src[k]))) || (await load(src[k])) || new Image();
      }));
      const im = P.imgs.open; if (!im || !im.naturalWidth) return P;
      const ps = im.naturalWidth >= 1800 ? 2 : 1;   // 补丁按原图的分辨率算
      const w = 1200 * ps, h = 500 * ps, off = doc.createElement('canvas'); off.width = w; off.height = h;
      const c = off.getContext('2d', { willReadFrequently: true });
      c.drawImage(im, 0, 0, w, h);
      let D; try { D = c.getImageData(0, 0, w, h).data; } catch (e) { return P; }
      // 眼白补丁：原来虹膜那一圈当成「没有」，用周围看得见的眼白（眼睑里面、虹膜外面）push-pull 补进去——平滑，没有条纹
      const cx = IRIS.x * ps, cy = IRIS.y * ps, r = IRIS.r * ps, R = r + 18 * ps, M = 40 * ps;
      const x0 = Math.round(cx - R - M), y0 = Math.round(cy - R - M), bw = Math.round(2 * (R + M)) + 1, bh = bw;
      const mk = doc.createElement('canvas'); mk.width = w; mk.height = h;
      const mc = mk.getContext('2d', { willReadFrequently: true }); mc.setTransform(ps, 0, 0, ps, 0, 0); mc.fillStyle = '#fff'; lidPath(mc); mc.fill();
      const MD = mc.getImageData(0, 0, w, h).data;
      const rgb = new Float32Array(bw * bh * 3), wt = new Float32Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const X = x0 + x, Y = y0 + y, j = y * bw + x;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const q = (Y * w + X) * 4, inLid = MD[q + 3] > 200, d = Math.hypot(X - cx, Y - cy);
        rgb[j * 3] = D[q]; rgb[j * 3 + 1] = D[q + 1]; rgb[j * 3 + 2] = D[q + 2];
        wt[j] = inLid && d > r + 12 * ps ? 1 : 0;
      }
      const filled = pushPull(rgb, wt, bw, bh);
      const fill = c.createImageData(bw, bh), iris = c.createImageData(bw, bh), glint = c.createImageData(bw, bh);
      const F = fill.data, I = iris.data, G = glint.data;
      const gam = (q) => 255 * Math.pow(q / 255, 0.8) * 0.92;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const X = x0 + x, Y = y0 + y, d = Math.hypot(X - cx, Y - cy); if (d > R) continue;
        const i = (y * bw + x) * 4, j = y * bw + x, n = (Math.random() - 0.5) * 12;   // 和照片一样的颗粒
        for (let k = 0; k < 3; k++) F[i + k] = filled[j * 3 + k] + n;
        F[i + 3] = 255 * Math.min(1, (R - d) / (8 * ps));
        if (d > r) continue;
        const q = (Y * w + X) * 4, v0 = D[q], v1 = D[q + 1], v2 = D[q + 2], lum = (v0 + v1 + v2) / 3;
        if (d < 48 * ps && lum > 62) { G[i] = v0; G[i + 1] = v1; G[i + 2] = v2; G[i + 3] = 255 * Math.min(1, (lum - 55) / 60); }
        I[i] = Math.min(255, gam(v0) * 1.04); I[i + 1] = Math.min(255, gam(v1) * 0.95); I[i + 2] = Math.min(255, gam(v2) * 0.86);
        I[i + 3] = 255 * Math.min(1, (r - d) / (2.5 * ps));
      }
      const toCv = (d) => { const cv = doc.createElement('canvas'); cv.width = bw; cv.height = bh; cv.getContext('2d').putImageData(d, 0, 0); return cv; };
      // box 是图上的坐标（1200×500 那一套）：x, y, 宽, 高
      Object.assign(P, { fill: toCv(fill), iris: toCv(iris), glint: toCv(glint), box: [x0 / ps, y0 / ps, bw / ps, bh / ps], ps, veins: makeVeins(), ready: true });
      return P;
    })();
    return P;
  }
  fx.eyePrep = (src) => prepEye(src || {}).p;
  // push-pull 补洞：wt=1 的像素是已知的，其余从越来越粗的层里插回来
  function pushPull(rgb, wt, w, h) {
    const lv = [{ c: rgb, a: wt, w, h }];
    while (lv[lv.length - 1].w > 2 && lv[lv.length - 1].h > 2) {
      const L = lv[lv.length - 1], nw = Math.ceil(L.w / 2), nh = Math.ceil(L.h / 2), c = new Float32Array(nw * nh * 3), a = new Float32Array(nw * nh);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        let sw = 0, s0 = 0, s1 = 0, s2 = 0;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          const j = Math.min(L.h - 1, 2 * y + dy) * L.w + Math.min(L.w - 1, 2 * x + dx), q = L.a[j];
          sw += q; s0 += L.c[j * 3] * q; s1 += L.c[j * 3 + 1] * q; s2 += L.c[j * 3 + 2] * q;
        }
        const i = y * nw + x; if (sw > 0) { c[i * 3] = s0 / sw; c[i * 3 + 1] = s1 / sw; c[i * 3 + 2] = s2 / sw; } a[i] = Math.min(1, sw);
      }
      lv.push({ c, a, w: nw, h: nh });
    }
    for (let l = lv.length - 2; l >= 0; l--) {
      const L = lv[l], U = lv[l + 1];
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
        const i = y * L.w + x, q = L.a[i]; if (q >= 1) continue;
        const fx2 = Math.max(0, Math.min(U.w - 1, (x + 0.5) / 2 - 0.5)), fy = Math.max(0, Math.min(U.h - 1, (y + 0.5) / 2 - 0.5));
        const xa = Math.floor(fx2), ya = Math.floor(fy), xb = Math.min(U.w - 1, xa + 1), yb = Math.min(U.h - 1, ya + 1), tx = fx2 - xa, ty = fy - ya;
        for (let k = 0; k < 3; k++) {
          const v = (U.c[(ya * U.w + xa) * 3 + k] * (1 - tx) + U.c[(ya * U.w + xb) * 3 + k] * tx) * (1 - ty) + (U.c[(yb * U.w + xa) * 3 + k] * (1 - tx) + U.c[(yb * U.w + xb) * 3 + k] * tx) * ty;
          L.c[i * 3 + k] = L.c[i * 3 + k] * q + v * (1 - q);
        }
        L.a[i] = 1;
      }
    }
    return lv[0].c;
  }
  function drawEye(c, P, s) {
    const base = (s.blink ? P.imgs.cb3 : P.imgs[s.frame]) || P.imgs.open, k = c.canvas.width / 1200;
    c.setTransform(k, 0, 0, k, 0, 0);                // 画布可能是 1×–2×：下面都按 1200×500 的图坐标画
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (base && base.naturalWidth) c.drawImage(base, 0, 0, 1200, 500); else { c.fillStyle = '#000'; c.fillRect(0, 0, 1200, 500); }
    if (s.blink || !P.ready) { if (s.wet) wetRim(c, true); return; }
    const [bx, by, bw, bh] = P.box;
    c.save(); lidPath(c); c.clip();
    c.drawImage(P.fill, bx, by, bw, bh);
    if (s.kv > 0) { c.fillStyle = `rgba(70,2,4,${(0.24 * s.kv).toFixed(3)})`; c.fillRect(300, 140, 560, 230); drawVeins(c, P.veins, s.kv); }
    c.drawImage(P.iris, bx + s.dx, by + s.dy, bw, bh);
    const qx = IRIS.x + s.dx, qy = IRIS.y + s.dy, g = c.createRadialGradient(qx, qy, 0, qx, qy, s.rp);
    g.addColorStop(0, '#000'); g.addColorStop(Math.max(0, 1 - 3 / s.rp), '#020101'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(qx, qy, s.rp, 0, Math.PI * 2); c.fill();
    c.drawImage(P.glint, bx + s.dx, by + s.dy, bw, bh);
    if (s.wet) {                                     // 睁开时已经湿了：下半边眼白蒙一层暗红的膜，下眼睑一条泪光
      const lg = c.createLinearGradient(0, 270, 0, 356); lg.addColorStop(0, 'rgba(30,0,0,0)'); lg.addColorStop(1, 'rgba(34,0,1,0.55)');
      c.fillStyle = lg; c.fillRect(300, 260, 560, 100);
      c.strokeStyle = 'rgba(225,230,240,0.42)'; c.lineWidth = 1.4;
      c.beginPath(); smoothPath(c, LID_LO.slice(1, -2).map(([x, y]) => [x, y - 3]), true); c.stroke();
    }
    c.restore();
    if (s.wet) wetRim(c, false);
  }
  function wetRim(c, closed) {                       // 下眼睑上积着的暗血 + 睫毛上几颗
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const lid = LID_LO.slice(1, -1).map(([x, y]) => [x, y + 3]);
    for (const [wd, al] of [[11, 0.16], [7, 0.32], [3.5, 0.7]]) {
      c.strokeStyle = `rgba(22,1,2,${al})`; c.lineWidth = closed ? wd * 1.2 : wd;
      c.beginPath(); smoothPath(c, lid, true); c.stroke();
    }
    c.restore();
  }
  // 心跳、低鸣、最后那一声「嗒」：都按 AudioContext 的钟一次排好（主线程卡了也不会错开）
  let noiseBuf = null;
  function eyeSound(safe, ts = 1) {
    const a = A(), c = a && a.started && a.ctx;
    if (!c || c.state !== 'running') return { stop() {} };
    const t0 = c.currentTime + 0.005, G = safe ? 0.5 : 1, nodes = [], S = 1 / ts;   // ts：只给测试放慢用
    const out = c.createGain(); out.gain.value = 1; out.connect(c.destination);
    if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // 低鸣：E1 一对锯齿 + 正弦，低通慢慢打开；第二半一个小二度挤进来
    const dr = c.createGain(); dr.gain.setValueAtTime(0, t0); dr.gain.linearRampToValueAtTime(0.16 * G, t0 + 0.25); dr.connect(out);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1; lp.frequency.setValueAtTime(150, t0); lp.frequency.exponentialRampToValueAtTime(560, t0 + EYE_T.end * S / 1000); lp.connect(dr);
    for (const [type, f, det, g, from] of [['sawtooth', 41.2, -7, 0.32, 0], ['sawtooth', 41.2, 8, 0.32, 0], ['sine', 41.2, 0, 0.45, 0], ['sawtooth', 43.65, 0, 0.22, 1.2]]) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
      const og = c.createGain(); og.gain.setValueAtTime(from ? 0 : g, t0); if (from) { og.gain.setValueAtTime(0, t0 + from); og.gain.linearRampToValueAtTime(g, t0 + from + 0.8); }
      o.connect(og); og.connect(lp); o.start(t0); nodes.push(o);
    }
    // 心跳：低频的「咚—哒」，过一点失真让笔记本喇叭也听得见 100–250 Hz
    const hb = c.createGain(); hb.gain.value = 1;
    const sh = c.createWaveShaper(); const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } sh.curve = cv;
    hb.connect(sh); sh.connect(out);
    const thump = (t, amp) => {
      for (const [f0, f1, a2, dec] of [[62, 34, 1, 0.2], [118, 70, 0.45, 0.11]]) {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dec);
        const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * a2, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + dec + 0.04);
        o.connect(g); g.connect(hb); o.start(t); o.stop(t + dec + 0.06); nodes.push(o);
      }
    };
    const B = EYE_T.beats;
    B.forEach((ms, i) => {
      const t = t0 + ms * S / 1000, gap = (B[i + 1] != null ? B[i + 1] - ms : 160) / 1000, amp = (0.42 + 0.11 * i) * G;
      thump(t, amp); thump(t + Math.min(0.26, Math.max(0.085, gap * 0.38)), amp * 0.6);
    });
    // 扑过来那一下：一声干脆的静电「嗒」（18 ms 高通噪声）
    const tk = t0 + EYE_T.lunge[0][0] * S / 1000, ns = c.createBufferSource(); ns.buffer = noiseBuf;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
    const ng = c.createGain(); ng.gain.setValueAtTime(0, tk); ng.gain.linearRampToValueAtTime(0.85 * G, tk + 0.001); ng.gain.exponentialRampToValueAtTime(0.001, tk + 0.022);
    ns.connect(hp); hp.connect(ng); ng.connect(out); ns.start(tk, Math.random() * 0.5, 0.04); nodes.push(ns);
    return {
      t0,
      stop() {                                      // 硬切：6 ms 归零
        const t = c.currentTime;
        try { out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.006); } catch (e) { /* ignore */ }
        setTimeout(() => { for (const n of nodes) { try { n.stop(); } catch (e) { /* ignore */ } } try { out.disconnect(); } catch (e) { /* ignore */ } }, 80);
      },
    };
  }

  fx.eye = function (o = {}) {
    const src = o.src || {}, D = o.drop || { x: 579 / 1200, y: 1, trail: 10.6 / 1200 }, T = EYE_T;
    const P = prepEye(src);                         // 前奏那 140 ms 里算好（图早就在缓存里）
    const ts = Math.max(0.05, Math.min(1, +o.timeScale || 1));   // 只给测试用：放慢整条时间线看每一格
    const h = fx.hit({
      lead: 'skip', black: true, hush: true, ms: (o.ms || T.end) / ts, sound: ['sting'], after: 'snap',
      content(box, ctl) {
        const safe = ctl.safe, vw = root.innerWidth || 1280, vh = root.innerHeight || 720, portrait = vh > vw * 1.05;
        // 竖屏：眼睛横过来占满宽（两侧裁掉），下面留黑让血往下流；横屏：几乎占满
        const W = vw * (portrait ? 2.0 : 1.22), H = W / EYE_AR, k = W / 1200;
        const left = vw * 0.5 - W * (IRIS.x / 1200), top = portrait ? vh * 0.4 - H * (IRIS.y / 500) : Math.max(-H * 0.06, vh * 0.42 - H * (IRIS.y / 500));
        const rig = doc.createElement('div'); rig.style.cssText = 'position:absolute;inset:0;will-change:transform';
        rig.style.transformOrigin = `${(left + IRIS.x * k).toFixed(1)}px ${(top + IRIS.y * k).toFixed(1)}px`;
        const wrap = doc.createElement('div'); wrap.className = 'wwfx-eye';
        Object.assign(wrap.style, { left: left + 'px', top: top + 'px', width: W + 'px', height: H + 'px', visibility: 'hidden' });
        // 眼睛画布按屏幕实际像素来：1200×500 的 1×–2×；像素数封顶（手机 160 万，其余 240 万），免得手机上开一张巨大的画布
        const coarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
        const ek = Math.max(1, Math.min(2, (W * (root.devicePixelRatio || 1)) / 1200, Math.sqrt((coarse ? 1.6e6 : 2.4e6) / 6e5)));
        const ecv = doc.createElement('canvas'); ecv.width = Math.round(1200 * ek); ecv.height = Math.round(500 * ek); ecv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
        wrap.append(ecv);
        const dpr = Math.min(2, root.devicePixelRatio || 1);
        const cv = doc.createElement('canvas'); cv.className = 'wwfx-drip';
        cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr); cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
        rig.append(wrap, cv); box.append(rig);
        const ec = ecv.getContext('2d'), c = cv.getContext('2d');
        const snd = eyeSound(safe, ts);
        // 血：又粗又暗、几乎是黑的一道从下眼睑流出屏幕下沿；内眼角再一道
        const drips = [], trail = Math.max(5, W * D.trail) * 2.2;
        const drip = (kind) => {
          const [ix, iy] = kind === 'inner' ? INNER : [D.x * 1200, 352];
          const x0 = left + ix * k, y0 = top + iy * k;
          drips.push({ x0, y0, y: y0, pts: [[x0, y0]], w: trail * (kind === 'inner' ? 0.7 : 1), speed: kind === 'inner' ? vh * 0.1 : vh * 0.35, t0: now(), wob: Math.random() * 6, pause: 0, last: 0, bud: kind === 'inner' });
        };
        const said = {};
        const once = (key, fn) => { if (!said[key]) { said[key] = true; fn(); } };
        let lastKey = '', lastDraw = 0, raf = 0, jStep = -1, jx = 0, jy = 0;
        const tick = (tn) => {
          if (ctl.ended()) return;
          const t = (tn - ctl.t0()) * ts, q = Math.floor(t / 125) * 125;
          if (t >= T.black - 20) {
            const lk = stepAt(T.look, t), pu = stepAt(T.pupil, t), fr = stepAt(T.frames, t);
            const kv = Math.max(0, Math.min(1, (q - T.veins[0]) / (T.veins[1] - T.veins[0])));
            const s = { dx: lk[1], dy: lk[2], rp: pu[1], frame: fr[1], kv, blink: t >= T.blink[0] && t < T.blink[1], wet: t >= T.blink[1] };
            const key = [s.dx, s.dy, s.rp, s.frame, kv.toFixed(2), s.blink, s.wet, P.ready].join('|');
            if (key !== lastKey) { lastKey = key; drawEye(ec, P, s); }
            if (wrap.style.visibility !== 'visible' && t >= T.black) { wrap.style.visibility = 'visible'; emit('fx:eye', { phase: 'eye', ready: P.ready }); }
            if (t >= T.look[3][0]) once('lock', () => emit('fx:eye', { phase: 'lock' }));
            if (t >= T.blink[0]) once('blink', () => emit('fx:eye', { phase: 'blink' }));
          }
          for (const [at0, kind] of T.streams) if (t >= at0) once('s' + kind, () => { drip(kind); emit('fx:eye', { phase: 'bleed', kind }); });
          // 镜头：锁定之前小小地定格乱跳，锁定之后一动不动；慢慢逼近（一格一格），最后三格扑过来
          const lock = T.look[3][0], l0 = T.lunge[0][0];
          if (!safe && t < lock) { const st = Math.floor(t / 125); if (st !== jStep) { jStep = st; jx = rnd(-0.5, 0.5); jy = rnd(-0.4, 0.4); } } else { jx = 0; jy = 0; }
          let sc = 1 + (safe ? 0.02 : 0.05) * Math.max(0, Math.min(1, (q - lock) / (l0 - lock)));
          const lu = T.lunge.filter((e) => t >= e[0]).pop();
          if (lu) { sc *= safe ? 1 + (lu[1] - 1) * 0.45 : lu[1]; once('lunge', () => emit('fx:eye', { phase: 'lunge' })); }
          rig.style.transform = `translate(${jx.toFixed(2)}%,${jy.toFixed(2)}%) scale(${sc.toFixed(4)})`;
          // 血流：每一帧算位置，一秒画 12 格（和眼睛一样是定格的）
          for (const d of drips) {
            const dt = Math.min(0.2, d.last ? ((tn - d.last) / 1000) * ts : 0); d.last = tn;
            const age = (tn - d.t0) * ts, budding = d.bud && age < 260;
            if (!budding) {
              if (d.pause > 0) d.pause -= dt;
              else {
                d.speed = Math.min(vh * 0.85, d.speed + vh * 1.5 * dt);
                d.y = Math.min(vh + 40, d.y + d.speed * dt * (0.65 + 0.35 * Math.sin(age / 85 + d.wob)));
                if (Math.random() < 0.012) { d.pause = 0.05 + Math.random() * 0.08; d.speed *= 0.4; }
              }
            }
            const x = d.x0 + Math.sin((d.y - d.y0) / 37 + d.wob) * 2 + (d.y - d.y0) * 0.012;
            const lp = d.pts[d.pts.length - 1]; if (d.y - lp[1] > 2) d.pts.push([x, d.y]);
          }
          if (tn - lastDraw > 83) { lastDraw = tn; drawStreams(c, drips, dpr, vw, vh); }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        try { o.onLand && o.onLand(); } catch (e) { console.warn('[fx.eye] onLand', e); }
        return () => { cancelAnimationFrame(raf); snd.stop(); };
      },
    });
    h.done.then(() => { try { o.onBack && o.onBack(); } catch (e) { console.warn('[fx.eye] onBack', e); } });
    return h;
  };
  function drawStreams(c, drips, dpr, vw, vh) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, vw, vh);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const d of drips) {
      const n = d.pts.length, Wd = d.w, age = now() - d.t0;
      if (n > 1) {
        for (let pass = 0; pass < 2; pass++) {
          c.strokeStyle = pass ? '#0b0001' : '#2a0304';
          for (let i = 1; i < n; i++) {
            c.lineWidth = Math.max(1, Wd * (1 - 0.25 * i / n) * (pass ? 0.62 : 1));
            c.beginPath(); c.moveTo(d.pts[i - 1][0], d.pts[i - 1][1]); c.lineTo(d.pts[i][0], d.pts[i][1]); c.stroke();
          }
        }
        c.strokeStyle = 'rgba(190,190,200,0.28)'; c.lineWidth = Math.max(0.6, Wd * 0.06);
        c.beginPath(); c.moveTo(d.pts[0][0] - Wd * 0.24, d.pts[0][1]); for (const p of d.pts) c.lineTo(p[0] - Wd * 0.24, p[1]); c.stroke();
      }
      const hp = d.pts[n - 1], r0 = d.bud && age < 260 ? Wd * (0.25 + (age / 260) * 0.4) : Wd * 0.66;
      const g = c.createRadialGradient(hp[0] - 1, hp[1] - 1, 0.3, hp[0], hp[1], r0 * 1.5 + 0.5);
      g.addColorStop(0, '#3a0506'); g.addColorStop(0.5, '#140102'); g.addColorStop(1, '#070001');
      c.fillStyle = g; c.beginPath(); c.ellipse(hp[0], hp[1] + 1, r0, r0 * 1.5, 0, 0, Math.PI * 2); c.fill();
    }
  }
})(window);
