// 小窗模式：直播画面 + 弹幕挂在屏幕右下角，你在 Word 里干活也看得到她。WW.pip / 控制条上的「小窗」按钮。
//
// 两档（能用 B 就用 B，否则 A）：
//   B 文档小窗（documentPictureInPicture，只在安全上下文：https、127.0.0.1）：约 420×560 的真窗口。上面是直播画面
//     （每帧把舞台合成到小窗里的画布上），下面是真的弹幕区：#chat 整块搬过去（原地留一个占位「弹幕在小窗里 · 收回来」），
//     能看、能打字、能点选项。样式表抄过去。关掉（右上角 ×、「返回标签页」、再点一次按钮）时 #chat 原样搬回占位的位置。
//   A 视频小窗（任何页面，包括 http 的公网站）：在一张 640×600 的离屏画布上合成：上面 16:9 是直播画面，下面是最近几条弹幕
//     （照站里弹幕的样子画：头像、名字颜色、她的带「主播」）。captureStream(24) → 藏起来的静音 <video> → requestPictureInPicture()。
//     声音还是标签页自己在放。浏览器的小窗永远在最上层，Chrome 默认放在右下角，可以拖、可以拉大。
//
// 「小窗算在看」：剧情只在页面看得见的时候走（director / climax / chat / haunt / meta 都看 document.hidden）。小窗开着的时候你一直在看，
//   所以这里只做一件集中的事：在 document 这个实例上遮住 hidden / visibilityState（恒为 false / 'visible'），并在 window 的捕获阶段
//   吞掉真的 visibilitychange，以及 target 是 window 本身的 blur / focus（点进小窗、点进 Word 都不算「去看别的了」）。
//   没开过小窗时什么都不装，一行别的代码都不用改。关小窗时撤掉遮罩；那一刻页面其实藏着的话补发一次 visibilitychange（从这一刻起算你走开），
//   窗口没焦点就补发一次 blur。真实状态：WW.pip.realHidden()。
//   例外（照常暂停，像标签页藏起来一样）：页面真的藏着，而且出现了必须动手的东西（小游戏弹窗、对话框、取名框……）。
//   这时发的 visibilitychange 也是这里合成的，合成的那一下
//   不让舞台的旧小窗凝视（stage.pipMode + document.hidden）起来。
//
// 画面：舞台每画好一帧发 'frame'，在同一个任务里 S.compose() 到小窗的画布（GL 画布不留缓冲，晚一个任务就是空的）。
//   主窗口的 rAF 停了（标签页藏着、被 Word 盖住）超过 100ms，就由 Worker 里的 24fps 节拍（B 档另有小窗自己的 rAF）调 S.renderOnce()。
//
// 互动的拍子：小窗开着、主页面真的看不见时 → WW.director.holdInteractive(true)（有的话），回到页面就放开。等着的时候小窗里一行
//   「需要回到页面操作」（或者她的「@名字 回来一下」）。取名前在 B 档小窗里打不了字（盖一层「回到页面先起个名字」）。
//
// 她：小窗开着、你在别的窗口里的时候，每隔几分钟（第二段起）停笔托腮，朝画面左上方外面——你另一个窗口的方向——看 6–10 秒，
//   椅子轻轻一响，再低头接着写。不加新的吓人的东西。不碰摄像头 / 麦克风，关了页面什么都不留，从不拦你离开。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.pip) return;
  const doc = root.document;

  // ---------------------------------------------------------------- 小工具
  const bus = () => WW.bus;
  const emit = (e, p) => { try { bus() && bus().emit(e, p); } catch (err) { /* ignore */ } };
  const on = (e, fn) => { try { return bus() ? bus().on(e, fn) : () => {}; } catch (err) { return () => {}; } };
  const S = () => WW.stage || null;
  const D = () => WW.director || null;
  const U = () => WW.ui || {};
  const now = () => performance.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const tr = (k, fb) => { try { const v = U()._ && U()._.t ? U()._.t(k) : null; return typeof v === 'string' && v && v !== k ? v : fb; } catch (e) { return fb; } };
  const toast = (s) => { try { U().toast ? U().toast(s) : null; } catch (e) { /* ignore */ } };
  const myName = () => { try { return (D() && D().st && D().st.name) || ''; } catch (e) { return ''; } };

  const DH = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  const DV = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  const realHidden = () => !!WW.desktop?.unfocused || (DH && DH.get ? !!DH.get.call(doc) : false);
  const realState = () => (DV && DV.get ? DV.get.call(doc) : 'visible');

  const canCap = () => !!(root.HTMLCanvasElement && HTMLCanvasElement.prototype.captureStream);
  const canDoc = () => !!root.nengmao || !!(root.isSecureContext && 'documentPictureInPicture' in root);
  const canVid = () => !!(doc.pictureInPictureEnabled && canCap() && root.HTMLVideoElement && HTMLVideoElement.prototype.requestPictureInPicture);
  const canIos = () => !doc.pictureInPictureEnabled && canCap() && !!(root.HTMLVideoElement && HTMLVideoElement.prototype.webkitSetPresentationMode);
  const supported = () => canDoc() || canVid() || canIos();

  const P = { on: false, tier: null, opening: false, closing: false, t0: 0, holdOn: false, pending: null, surface: false, ticks: 0 };

  // ---------------------------------------------------------------- 「小窗算在看」：遮住 document.hidden
  let shadow = false, announced = false, synth = false;
  // 那些必须动手的东西（出现在主页面上）
  const SURF = '.wwg-panel, .wwg-intro, .wwg-pop, .mwrap, .rr, .ww-share-pop, [data-needs-hands]';
  WW.bus.on('desktop:tray',()=>{if(shadow)announce();});
  function suspendWanted() {
    return WW.clock.minimized || (realHidden() && !!P.surface);
  }
  function effHidden() { return P.on ? suspendWanted() : realHidden(); }
  function shadowOn() {
    if (shadow) return;
    shadow = true; announced = realHidden();
    const get = (real, val) => () => (P.on && !suspendWanted() ? val : real());
    Object.defineProperty(doc, 'hidden', { configurable: true, enumerable: true, get: get(realHidden, false) });
    Object.defineProperty(doc, 'visibilityState', { configurable: true, enumerable: true, get: get(realState, 'visible') });
  }
  function shadowOff() {
    if (!shadow) return;
    shadow = false;
    try { delete doc.hidden; delete doc.visibilityState; } catch (e) { /* ignore */ }
    WW.desktop?.trackVisibility();
    announce(true);
  }
  // 模块们上一次看到的是不是「藏着」：变了才合成一次 visibilitychange
  function announce(force) {
    const h = force ? realHidden() : effHidden();
    if (h === announced) return;
    announced = h;
    const s = S();
    // 合成的「藏起来」：meta 的 pipHidden 会叫 stage.pipMode(true) 再快进 1 秒（旧的小窗凝视）。这一下里两个都不做事
    const guard = h && P.on && s && typeof s.pipMode === 'function';
    const keep = guard ? { pm: s.pipMode, st: s.step } : null;
    if (guard) { s.pipMode = () => {}; s.step = () => {}; }
    synth = true;
    try { doc.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }
    finally { synth = false; if (keep) { s.pipMode = keep.pm; s.step = keep.st; } }
    if (P.on && s && s.pipMode) { try { s.pipMode(!h && !(WW.climax && WW.climax.running)); } catch (e) { /* ignore */ } }
  }
  root.addEventListener('visibilitychange', (e) => {
    if (synth || !shadow) return;
    e.stopImmediatePropagation();
    syncHold(); announce(); paintHold();
    if (!realHidden()) P.surface = false;
  }, true);
  for (const ev of ['blur', 'focus']) root.addEventListener(ev, (e) => { if (shadow && e.target === root && !suspendWanted()) e.stopImmediatePropagation(); }, true);

  // ---------------------------------------------------------------- 互动的拍子：等你回来
  function syncHold() {
    const want = P.on && (realHidden() || !!WW.desktop?.browsing || !!P.split);        // 分开的时候也压着：她不在椅子上
    if (want !== P.holdOn) {
      P.holdOn = want;
      try { const d = D(); if (d && typeof d.holdInteractive === 'function') d.holdInteractive(want); } catch (e) { console.warn('[pip] hold', e); }
      emit('pip:hold', { on: want });
    }
    let pend = null;
    try { const d = D(); pend = P.holdOn && d && typeof d.interactivePending === 'function' ? d.interactivePending() : null; } catch (e) { pend = null; }
    if (!P.holdOn) P.heldKind = null;
    P.pending = pend || (P.holdOn ? P.heldKind : null) || null;
  }
  on('desktop:watch', syncHold);
  on('director:interactiveHeld', (p) => { P.heldKind = p && p.on !== false ? p.kind || 'beat' : null; syncHold(); paintHold(); });
  // 等着的那一行：她叫你，还是平台提示
  function holdLine() {
    if (!P.on) return null;
    if (P.split && !realHidden()) return null;                // 你就在页面上看着：压着是因为她不在椅子上，不用喊你
    const waiting = (P.holdOn && P.pending) || (P.surface && realHidden()) || (announced && realHidden());
    if (!waiting) return null;
    const k = String(P.pending || '');
    if (/climax|call|invite/.test(k) && !/popup/.test(k)) return { her: true, text: '@' + (myName() || '新来的') + ' 回来一下' };
    return { her: false, text: '需要回到页面操作' };
  }
  let surfMO = null;
  function watchSurfaces(onIt) {
    if (surfMO) { surfMO.disconnect(); surfMO = null; }
    if (!onIt || !root.MutationObserver) return;
    surfMO = new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if ((n.matches && n.matches(SURF)) || (n.querySelector && n.querySelector(SURF))) { if (realHidden()) { P.surface = true; announce(); paintHold(); } return; }
      }
    });
    surfMO.observe(doc.body, { childList: true, subtree: true });
  }
  function checkSurface() { if (P.surface && !doc.querySelector(SURF)) { P.surface = false; announce(); paintHold(); } }

  // ---------------------------------------------------------------- 节拍：Worker（藏着的标签页里也不降频）
  // rafAt：主窗口 rAF 的心跳（停了 = 标签页藏着 / 被盖住）。frameIv：舞台出帧的间隔（滑动平均）。
  // driveCost / compCost：一次 renderOnce / compose 花多久；下一次至少隔它的 1.5–2 倍，慢机器上不会越补越卡
  const R = { off: null, lastFrame: 0, lastNatural: 0, inDrive: false, lastComp: 0, worker: null, url: '', iv: 0, errs: 0, rafAt: 0, hb: 0, frameIv: 16, driveEnd: 0, driveCost: 0, compCost: 0 };
  function heartbeat() { R.rafAt = now(); R.hb = root.requestAnimationFrame(heartbeat); }
  function startTicker() {
    stopTicker();
    R.rafAt = now(); R.hb = root.requestAnimationFrame(heartbeat);
    try {
      R.url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},' + Math.round(1000 / 24) + ');'], { type: 'text/javascript' }));
      R.worker = new Worker(R.url);
      R.worker.onmessage = tick;
    } catch (e) { R.iv = setInterval(tick, Math.round(1000 / 24)); }
  }
  function stopTicker() {
    if (R.worker) { try { R.worker.terminate(); } catch (e) { /* ignore */ } R.worker = null; }
    if (R.url) { try { URL.revokeObjectURL(R.url); } catch (e) { /* ignore */ } R.url = ''; }
    clearInterval(R.iv); R.iv = 0;
    root.cancelAnimationFrame(R.hb); R.hb = 0;
  }
  // 主窗口的 rAF 停了（或者还在跑、但舞台自己不画：播放器滚出了屏幕）：替它画一帧（舞台自己的帧上限、卡顿、尖叫都还算数）
  function drive() {
    const s = S(); if (!s || typeof s.renderOnce !== 'function') return;
    const t = now();
    const stalled = t - R.rafAt > 150;
    // 舞台自己的 rAF 还在跑、却不画了（页面对它宣布了隐藏、或滚出视野）：只看它自己画的帧，代画的不算，免得越代越稀
    const skipping = !stalled && t - R.lastNatural > Math.max(300, 3 * R.frameIv);
    if (!stalled && !skipping) return;
    if (t - R.driveEnd < Math.max(1000 / 30, R.driveCost * 1.5)) return;
    R.drives = (R.drives || 0) + 1;
    R.inDrive = true;
    try { s.renderOnce(); } catch (e) { if (++R.errs < 4) console.warn('[pip] renderOnce', e); }
    R.inDrive = false;
    R.driveEnd = now(); R.driveCost = R.driveCost * 0.7 + (R.driveEnd - t) * 0.3;
  }
  function tick() {
    if (!P.on) return;
    drive();
    if (P.tier === 'video') paintA();
    splitTick();
    if (++P.ticks % 24 === 0) { syncHold(); checkSurface(); announce(); paintHold(); lookTick(); }
  }
  function onFrame() {
    const t = now();
    if (!R.inDrive) { if (R.lastNatural) R.frameIv = R.frameIv * 0.8 + Math.min(1000, t - R.lastNatural) * 0.2; R.lastNatural = t; }
    R.lastFrame = t;
    if (t - R.lastComp < Math.max((P.tier === 'doc' ? 1000 / 30 : 1000 / 25) - 3, R.compCost * 2)) return;
    R.lastComp = t;
    const s = S(); if (!s || typeof s.compose !== 'function') return;
    try {
      if (P.tier === 'doc' && B.cx) { B.cx.fillStyle = '#0b0c10'; B.cx.fillRect(0, 0, B.cv.width, B.cv.height); s.compose(B.cx, B.cv.width, B.cv.height); }
      else if (A.sx) { A.sx.fillStyle = '#0b0c10'; A.sx.fillRect(0, 0, AW, AVH); s.compose(A.sx, AW, AVH); }
    } catch (e) { if (++R.errs < 4) console.warn('[pip] compose', e); }
    R.compCost = R.compCost * 0.7 + (now() - t) * 0.3;
  }

  // ---------------------------------------------------------------- A：视频小窗（画布合成）
  const AW = 640, AVH = 360, ACH = 240, AH = AVH + ACH;
  const A = { cv: null, cx: null, st: null, sx: null, video: null, stream: null, mo: null, rows: [], dirty: true, list: null };
  const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", "WenQuanYi Zen Hei", system-ui, sans-serif';
  const C = { ink: '#221e20', ink2: '#5a5155', ink3: '#908489', line: '#eadfe3', accent: '#955b6d', accentInk: '#784354', soft: '#f4e8ec', softLine: '#e6d4da', paper3: '#f1eaed', live: '#d9473a' };
  const FS = 20, LH = 27, AV = 26, PX = 14, TX = PX + AV + 10, TW = AW - TX - PX;
  const IMG = new Map();
  function img(src) {
    if (!src) return null;
    let im = IMG.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.onload = () => { A.dirty = true; }; im.onerror = () => { im._bad = true; }; im.src = src; IMG.set(src, im); }
    return im.complete && !im._bad ? im : null;
  }
  function textOf(el) {
    if (!el) return '';
    let s = '';
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) s += c.nodeValue;
        else if (c.nodeType === 1 && !(c.classList && (c.classList.contains('m-tear') || c.classList.contains('ic')))) { if (c.tagName === 'IMG') s += c.alt || ''; else walk(c); }
      }
    })(el);
    return s.replace(/\s+/g, ' ').trim();
  }
  function readRows() {
    const list = A.list && A.list.isConnected ? A.list : (A.list = doc.querySelector('#chat .chat-list'));
    const out = [];
    if (!list) return out;
    const rows = [];
    for (let n = list.lastElementChild; n && rows.length < 12; n = n.previousElementSibling) if (n.classList && n.classList.contains('msg')) rows.push(n);
    for (const r of rows.reverse()) {
      const kind = (r.className.match(/\bk-([a-z]+)/) || [])[1] || 'viewer';
      const nm = r.querySelector('.m-name');
      const tx = r.querySelector('.m-text') || r.querySelector('.m-qbox');
      let text = textOf(tx);
      if (kind === 'clip') text = ('[切片] ' + textOf(r.querySelector('.cl-t'))).trim();
      else if (!tx) text = textOf(r.querySelector('.m-body'));
      const av = r.querySelector('.m-av img');
      out.push({ kind, her: r.classList.contains('is-her'), self: r.classList.contains('is-self'), name: nm ? nm.textContent : '', color: nm ? nm.style.color : '', text, src: av ? av.src : '' });
    }
    const ty = doc.querySelector('#chat .chat-typing');
    A.typing = ty && ty.classList.contains('is-on') ? textOf(ty) : '';
    return out;
  }
  // 中文一个字一个字地断行；最多 max 行，超了省略号
  function wrap(c, s, first, rest, max) {
    const lines = []; let cur = '', w = first;
    for (const ch of s) {
      if (c.measureText(cur + ch).width > w && cur) { lines.push(cur); cur = ch; w = rest; if (lines.length === max) break; }
      else cur += ch;
    }
    if (lines.length < max) { if (cur) lines.push(cur); }
    else { let l = lines[max - 1]; while (l && c.measureText(l + '…').width > (max === 1 ? first : rest)) l = l.slice(0, -1); lines[max - 1] = l + '…'; }
    return lines.length ? lines : [''];
  }
  function layoutRow(c, m) {
    if (m.kind === 'system' || m.kind === 'recall' || m.kind === 'notice') {
      c.font = `16px ${FONT}`;
      return { m, sys: true, lines: wrap(c, m.text, AW - 60, AW - 60, 1), h: m.kind === 'notice' ? 34 : 28 };
    }
    let pre = 0;
    if (m.her) pre += 42;
    if (m.name) { c.font = `600 ${FS}px ${FONT}`; m.nameW = c.measureText(m.name).width; pre += m.nameW; c.font = `${FS}px ${FONT}`; pre += c.measureText('：').width; }
    c.font = `${FS}px ${FONT}`;
    const lines = wrap(c, m.text, Math.max(60, TW - pre), TW, 2);
    return { m, pre, lines, h: lines.length * LH + 8 };
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawRow(c, L, y) {
    const m = L.m;
    if (L.sys) {
      c.font = `16px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
      if (m.kind === 'notice') { const w = c.measureText(L.lines[0]).width + 24; c.fillStyle = C.paper3; rr(c, (AW - w) / 2, y + 4, w, 26, 8); c.fill(); c.fillStyle = C.ink2; }
      else c.fillStyle = C.ink3;
      c.fillText(L.lines[0], AW / 2, y + L.h / 2); c.textAlign = 'left';
      return;
    }
    if (m.her || m.self) {
      const g = c.createLinearGradient(0, 0, AW, 0);
      g.addColorStop(0, m.her ? '#edf2f6' : '#e2ebf2'); g.addColorStop(m.her ? 0.9 : 0.88, m.her ? 'rgba(237,242,246,0)' : 'rgba(226,235,242,.25)');
      c.fillStyle = g; c.fillRect(0, y, AW, L.h);
      if (m.self) { c.fillStyle = C.accent; c.fillRect(0, y, 4, L.h); }
    }
    const ay = y + 4 + (LH - AV) / 2, im = img(m.src);
    c.save(); c.beginPath(); c.arc(PX + AV / 2, ay + AV / 2, AV / 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = C.paper3; c.fillRect(PX, ay, AV, AV);
    if (im) { try { c.drawImage(im, PX, ay, AV, AV); } catch (e) { /* ignore */ } } else { c.fillStyle = m.color || (m.her ? C.accent : C.ink3); c.globalAlpha = 0.55; c.fillRect(PX, ay, AV, AV); c.globalAlpha = 1; }
    c.restore();
    let x = TX; const ty = y + 4 + LH / 2;
    c.textBaseline = 'middle';
    if (m.her) {
      c.fillStyle = C.accent; rr(c, x, ty - 10, 36, 20, 4); c.fill();
      c.fillStyle = '#fff'; c.font = `600 13px ${FONT}`; c.textAlign = 'center'; c.fillText(tr('hostTag', '主播'), x + 18, ty + 0.5); c.textAlign = 'left';
      x += 42;
    }
    if (m.name) {
      c.font = `600 ${FS}px ${FONT}`; c.fillStyle = m.her || m.self ? C.accentInk : (m.color || C.ink); c.fillText(m.name, x, ty); x += m.nameW;
      c.font = `${FS}px ${FONT}`; c.fillStyle = C.ink3; c.fillText('：', x, ty); x += c.measureText('：').width;
    }
    c.font = `${FS}px ${FONT}`; c.fillStyle = m.kind === 'gift' ? C.accentInk : m.kind === 'deleted' ? C.ink3 : C.ink;
    L.lines.forEach((ln, i) => c.fillText(ln, i ? TX : x, ty + i * LH));
  }
  function paintA() {
    const c = A.cx; if (!c) return;
    c.drawImage(A.st, 0, 0);
    // 左上角的直播角标
    c.fillStyle = 'rgba(8,10,14,.5)'; rr(c, 12, 12, 70, 26, 5); c.fill();
    c.fillStyle = C.live; c.beginPath(); c.arc(26, 25, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = `700 14px ${FONT}`; c.textBaseline = 'middle'; c.fillText('LIVE', 36, 25.5);
    // 弹幕
    if (A.dirty || !A.layout) { A.rows = readRows(); A.layout = A.rows.map((m) => layoutRow(c, m)); A.dirty = false; }
    c.fillStyle = '#fff'; c.fillRect(0, AVH, AW, ACH);
    c.fillStyle = C.line; c.fillRect(0, AVH, AW, 1);
    const hl = holdLine();
    const extra = hl && hl.her ? [layoutRow(c, { kind: 'her', her: true, name: tr('host', '寞寞'), text: hl.text, src: (U()._ && U()._.avatarUrl ? U()._.avatarUrl('her') : '') })] : [];
    const rows = A.layout.concat(extra);
    const foot = (A.typing && !hl ? 26 : 0) + (hl && !hl.her ? 46 : 0);
    let y = AH - 6 - foot;
    c.save(); c.beginPath(); c.rect(0, AVH + 1, AW, ACH - 1 - foot); c.clip();
    // 只画放得下的整条：放不下的那条不露半截头像
    for (let i = rows.length - 1; i >= 0 && y - rows[i].h >= AVH + 4; i--) { y -= rows[i].h; drawRow(c, rows[i], y); }
    c.restore();
    if (hl && !hl.her) {
      c.font = `600 17px ${FONT}`; const w = Math.min(AW - 40, c.measureText(hl.text).width + 40), bx = (AW - w) / 2, by = AH - 44;
      c.fillStyle = C.soft; rr(c, bx, by, w, 34, 8); c.fill(); c.strokeStyle = C.softLine; c.lineWidth = 1; c.stroke();
      c.fillStyle = C.accentInk; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(hl.text, AW / 2, by + 17.5); c.textAlign = 'left';
    } else if (A.typing) {
      c.font = `15px ${FONT}`; c.fillStyle = C.ink2; c.textBaseline = 'middle';
      const yy = AH - 15; c.fillText(A.typing, PX, yy); const x0 = PX + c.measureText(A.typing).width + 8, ph = (now() / 400) % 3;
      for (let i = 0; i < 3; i++) { c.globalAlpha = Math.floor(ph) === i ? 1 : 0.35; c.fillStyle = C.accent; c.beginPath(); c.arc(x0 + i * 8, yy, 2.4, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    }
  }
  async function openVideo() {
    const ios = !canVid() && canIos();
    A.cv = doc.createElement('canvas'); A.cv.width = AW; A.cv.height = AH; A.cx = A.cv.getContext('2d');
    A.st = doc.createElement('canvas'); A.st.width = AW; A.st.height = AVH; A.sx = A.st.getContext('2d');
    A.sx.fillStyle = '#0b0c10'; A.sx.fillRect(0, 0, AW, AVH);
    A.list = null; A.dirty = true; A.layout = null;
    const chatEl = doc.getElementById('chat');
    if (chatEl && root.MutationObserver) { A.mo = new MutationObserver(() => { A.dirty = true; }); A.mo.observe(chatEl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] }); }
    paintA();
    A.stream = A.cv.captureStream(24);
    const v = (A.video = doc.createElement('video'));
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = false;
    // iOS 不肯给 1px、透明的视频开画中画：看得见但很小、几乎透明的角落视频（和播放器原来的做法一样）
    Object.assign(v.style, ios ? { position: 'fixed', right: '0', bottom: '0', width: '64px', height: '60px', opacity: '0.02', pointerEvents: 'none', zIndex: '1' } : { position: 'fixed', left: '0', bottom: '0', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' });
    v.srcObject = A.stream;
    doc.body.append(v);
    v.addEventListener('leavepictureinpicture', () => finish('leave'));
    v.addEventListener('webkitpresentationmodechanged', () => { if (v.webkitPresentationMode !== 'picture-in-picture' && P.on) finish('leave'); });
    // 直播没有暂停：小窗里点了暂停就接着放（画面不冻住）
    v.addEventListener('pause', () => { if (P.on && !P.closing) setTimeout(() => { if (P.on && !P.closing && A.video) A.video.play().catch(() => {}); }, 0); });
    await v.play();
    if (ios) v.webkitSetPresentationMode('picture-in-picture'); else await v.requestPictureInPicture();
  }
  function closeVideo() {
    if (A.mo) { A.mo.disconnect(); A.mo = null; }
    const v = A.video; A.video = null;
    if (v) { try { if (doc.pictureInPictureElement === v) doc.exitPictureInPicture().catch(() => {}); else if (v.webkitPresentationMode === 'picture-in-picture') v.webkitSetPresentationMode('inline'); } catch (e) { /* ignore */ } try { v.pause(); } catch (e) { /* ignore */ } v.srcObject = null; v.remove(); }
    if (A.stream) { for (const t of A.stream.getTracks()) { try { t.stop(); } catch (e) { /* ignore */ } } A.stream = null; }
    A.cv = A.cx = A.st = A.sx = null; A.layout = null; A.list = null;
  }

  // ---------------------------------------------------------------- B：文档小窗（真的弹幕区搬进去）
  const B = { win: null, cv: null, cx: null, chat: null, ph: null, raf: 0, mos: [], cover: null, hold: null, call: null, stick: true, offs: [] };
  const PIPW_CSS = `
html { scrollbar-gutter: auto; height: 100%; background: var(--card); }
html, body { margin: 0; height: 100%; overflow: hidden; }
body.ww-pipw { min-height: 0; padding: 0; }
.pipw { display: flex; flex-direction: column; height: 100vh; }
.pipw-stage { position: relative; flex: none; aspect-ratio: 16 / 9; max-height: 62vh; background: #0b0c10; overflow: hidden; }
.pipw-stage canvas { display: block; width: 100%; height: 100%; object-fit: cover; }
.pipw-live { position: absolute; left: 8px; top: 8px; display: inline-flex; align-items: center; gap: 5px; height: 20px; padding: 0 7px; border-radius: 4px; background: rgba(8, 10, 14, .5); color: #fff; font: 700 11px/1 var(--sans); letter-spacing: .06em; pointer-events: none; }
.pipw-live i { width: 6px; height: 6px; border-radius: 50%; background: var(--live); }
.pipw-chat { position: relative; flex: 1; min-height: 0; }
.pipw-chat #chat { border-radius: 0; border-width: 1px 0 0; box-shadow: none; }
.pipw-chat #chat .chat-head, .pipw-chat #chat .chat-pin, .pipw-chat #chat .vw-panel { display: none; }
.pipw-chat .chat-input { padding: 8px 10px 10px; }
.pipw-chat .ci-tools { margin-bottom: 6px; }
.pipw-hold { position: absolute; left: 10px; right: 10px; top: 8px; z-index: 7; padding: 7px 10px; border-radius: 8px; background: var(--accent-soft); border: 1px solid #d7e3ec; color: var(--accent-ink); font-size: 12.5px; font-weight: 600; text-align: center; box-shadow: var(--shadow-2); }
.pipw-call { position: absolute; left: 0; right: 0; bottom: 0; z-index: 7; background: #fff; }
.pipw-call.msg.is-her { background: linear-gradient(90deg, #edf2f6, #fff 90%); }
.pipw-noname { position: absolute; inset: 0; z-index: 8; display: flex; align-items: center; justify-content: center; padding: 0 16px; background: rgba(248, 249, 250, .96); color: var(--ink-2); font-size: 13px; text-align: center; }
`;
  function copyClasses() {
    if (!B.win) return;
    const pd = B.win.document;
    pd.documentElement.className = doc.documentElement.className.replace(/\b(modal-open|wwg-lock)\b/g, '').trim();
    pd.documentElement.style.cssText = doc.documentElement.style.cssText;
    pd.body.className = (doc.body.className.replace(/\bwebfull\b/g, '') + ' ww-pipw').trim();
  }
  function sizeCanvas() {
    if (!B.win || !B.cv) return;
    const dpr = Math.min(2, B.win.devicePixelRatio || 1);
    const w = Math.max(160, Math.min(1280, Math.round((B.cv.clientWidth || B.win.innerWidth) * dpr)));
    const h = Math.round(w * 9 / 16);
    if (B.cv.width !== w || B.cv.height !== h) { B.cv.width = w; B.cv.height = h; B.cx.fillStyle = '#0b0c10'; B.cx.fillRect(0, 0, w, h); R.lastComp = 0; }
  }
  function listEl() { return B.chat ? B.chat.querySelector('.chat-list') : null; }
  function toBottom() { const l = listEl(); if (l) l.scrollTop = l.scrollHeight; }
  async function openDoc() {
    const chatEl = doc.getElementById('chat');
    const pw = root.nengmao
      ? root.open('about:blank','nengmao-pip','popup,width=420,height=560')
      : await root.documentPictureInPicture.requestWindow({ width: 420, height: 560 });
    B.win = pw;
    const pd = pw.document;
    pd.title = doc.title;
    const base = pd.createElement('base'); base.href = doc.baseURI; pd.head.append(base);
    for (const n of doc.querySelectorAll('link[rel="stylesheet"], style')) {
      if (n.tagName === 'LINK') { const l = pd.createElement('link'); l.rel = 'stylesheet'; l.href = n.href; pd.head.append(l); }
      else pd.head.append(pd.importNode(n, true));
    }
    const css = pd.createElement('style'); css.textContent = PIPW_CSS; pd.head.append(css);
    copyClasses();
    const wrapEl = pd.createElement('div'); wrapEl.className = 'pipw';
    const stageEl = pd.createElement('div'); stageEl.className = 'pipw-stage';
    B.cv = pd.createElement('canvas'); B.cx = B.cv.getContext('2d');
    const live = pd.createElement('span'); live.className = 'pipw-live'; live.innerHTML = '<i></i>LIVE';
    stageEl.append(B.cv, live);
    const chatHost = pd.createElement('div'); chatHost.className = 'pipw-chat';
    wrapEl.append(stageEl, chatHost);
    pd.body.append(wrapEl);
    // 弹幕区整块搬过去，原地留占位
    if (chatEl) {
      const l0 = chatEl.querySelector('.chat-list');
      B.stick = !l0 || l0.scrollHeight - l0.scrollTop - l0.clientHeight < 40;
      const ph = (B.ph = doc.createElement('div'));
      ph.className = 'pip-ph';
      const tx = doc.createElement('span'); tx.textContent = '弹幕在小窗里';
      const back = doc.createElement('button'); back.type = 'button'; back.className = 'btn'; back.textContent = '收回来';
      back.addEventListener('click', () => close());
      ph.append(tx, back);
      chatEl.replaceWith(ph);
      chatHost.append(chatEl);
      B.chat = chatEl;
      toBottom();
      const list = listEl();
      if (list) {
        const onScroll = () => { B.stick = list.scrollHeight - list.scrollTop - list.clientHeight < 40; };
        list.addEventListener('scroll', onScroll, { passive: true });
        B.offs.push(() => list.removeEventListener('scroll', onScroll));
        // 主窗口藏着时弹幕区自己的「滚到底」（主窗口的 rAF）不跑：这里接着滚
        const mo = new MutationObserver(() => { if (B.stick) toBottom(); });
        mo.observe(list, { childList: true });
        B.mos.push(mo);
      }
    }
    // 页面的 class（安全模式、下播、第几段的样子）跟着变
    const mo2 = new MutationObserver(copyClasses);
    mo2.observe(doc.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    mo2.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
    B.mos.push(mo2);
    paintNoName();
    B.offs.push(on('story:named', paintNoName));
    sizeCanvas();
    pw.addEventListener('resize', () => { sizeCanvas(); if (B.stick) toBottom(); });
    pw.addEventListener('pagehide', () => finish('leave'), { once: true });
    const loop = () => { if (!B.win) return; B.raf = pw.requestAnimationFrame(loop); drive(); };
    B.raf = pw.requestAnimationFrame(loop);
  }
  // 还没起名字：小窗里打不了字（取名框在主页面上）
  function paintNoName() {
    if (!B.chat) return;
    const need = !myName();
    const area = B.chat.querySelector('.chat-input');
    if (need && area && !B.cover) {
      B.cover = B.win.document.createElement('div'); B.cover.className = 'pipw-noname'; B.cover.textContent = '回到页面先起个名字，就能在小窗里说话';
      area.append(B.cover);
    } else if (!need && B.cover) { B.cover.remove(); B.cover = null; }
  }
  function closeDoc() {
    const pw = B.win; if (!pw) return;
    B.win = null;
    try { pw.cancelAnimationFrame(B.raf); } catch (e) { /* ignore */ }
    for (const mo of B.mos) mo.disconnect(); B.mos = [];
    for (const f of B.offs) { try { f(); } catch (e) { /* ignore */ } } B.offs = [];
    if (B.cover) { B.cover.remove(); B.cover = null; }
    if (B.hold) { B.hold.remove(); B.hold = null; }
    if (B.call) { B.call.remove(); B.call = null; }
    // 弹幕区原样搬回占位的位置
    if (B.chat && B.ph && B.ph.isConnected) { const stick = B.stick; B.ph.replaceWith(B.chat); if (stick) { const l = B.chat.querySelector('.chat-list'); if (l) l.scrollTop = l.scrollHeight; } }
    else if (B.chat && !B.chat.ownerDocument.defaultView) { const col = doc.querySelector('.chat-col'); if (col) col.append(B.chat); }
    if (B.ph) { B.ph.remove(); B.ph = null; }
    B.chat = null; B.cv = B.cx = null;
    try { pw.close(); } catch (e) { /* ignore */ }
  }
  // B 档里等着的那一行
  function paintHoldB() {
    if (!B.win || !B.chat) return;
    const pd = B.win.document, hl = holdLine(), host = B.chat.parentNode;
    if (hl && !hl.her) {
      if (!B.hold) { B.hold = pd.createElement('div'); B.hold.className = 'pipw-hold'; host.append(B.hold); }
      B.hold.textContent = hl.text;
    } else if (B.hold) { B.hold.remove(); B.hold = null; }
    if (hl && hl.her) {
      if (!B.call) {
        const _ = U()._;
        const row = _ && _.renderMsg ? _.renderMsg({ kind: 'her', user: tr('host', '寞寞'), text: hl.text, time: new Date() }) : pd.createElement('div');
        row.classList.add('pipw-call');
        const body = B.chat.querySelector('.chat-body');
        (body || host).append(row);
        B.call = row;
      }
    } else if (B.call) { B.call.remove(); B.call = null; }
  }
  function paintHold() { if (P.tier === 'doc') paintHoldB(); }

  // ---------------------------------------------------------------- 她：朝你另一个窗口那边看一会儿
  const LOOK = { due: 0, until: 0 };
  function lookOk() {
    const d = D(), st = d && d.st, s = S();
    if (!P.on || !s || typeof s.lookAtPage !== 'function' || !st || st.ended || (+st.stage || 1) < 2) return false;
    if (!realHidden() && doc.hasFocus()) return false;                 // 你就在页面上：她不动
    if (WW.climax && WW.climax.running) return false;
    if (d.herStaring || d.gameOn || d.peakOn || d.calm || d.hold || d.herAway || d.modalOpen) return false;
    if (WW.games && WW.games.running) return false;
    if (typeof d.peakQuiet === 'function' && d.peakQuiet()) return false;
    if (WW.chat && WW.chat.busy) return false;
    if (SPLIT.on) return false;                                     // 她正在小窗里看着你
    return true;
  }
  function lookTick() {
    const t = now();
    if (!LOOK.due) LOOK.due = t + rand(100000, 160000);      // 慢慢来：开小窗以后头一两分钟什么都没有
    if (t < LOOK.due) return;
    if (!lookOk()) { LOOK.due = t + 20000; return; }
    const s = S(), r = s.host && s.host.getBoundingClientRect ? s.host.getBoundingClientRect() : null;
    if (!r || !r.width) { LOOK.due = t + 60000; return; }
    const hold = Math.round(rand(6000, 10000));
    try { if (s.play) s.play('chin_rest', { now: true }); } catch (e) { /* ignore */ }
    try { s.lookAtPage(r.left - r.width * 0.55, r.top - r.height * 0.45, { head: 0.75, hold, slow: 0.3 }); } catch (e) { /* ignore */ }
    try { if (WW.audio && WW.audio.sfx) WW.audio.sfx('chair', { gain: -14 }); } catch (e) { /* ignore */ }
    LOOK.until = t + hold;
    LOOK.due = t + hold + rand(170000, 300000);
    emit('pip:look', { hold });
  }

  // ---------------------------------------------------------------- 小窗里才有她
  // 小窗开着、你从别处回到网页：网页里的直播画面椅子是空的，她只在小窗里，木着脸从眉毛底下看镜头（舞台的空白凝视预设，
  // 冷光、不眨眼）。舞台 splitHer(on)：屏幕上那一帧不画她，compose（小窗的画面）照画。不配声音。
  // 频率归导演管（D.aware.may(2) / start / end）；导演没有这个接口时自己兜底：第一次必定，之后约三成、冷却三分钟。
  // 「她只在你不看的时候动」：分开的这段时间导演的拍子全压着（holdInteractive + splitHold），她不会当着你回到椅子上。
  // 收掉的时机只有三种：你移开视线（页面藏起来或窗口失焦满 1 秒）、你关小窗（关的那一帧回来）、有拍子等了 60 秒还在等
  // （直播画面黑一帧，黑的那一帧里她回到椅子上）。
  const SPLIT = { on: false, away: false, awayAt: 0, n: 0, next: 0, t0: 0, waitAt: 0 };
  const awayNow = () => realHidden() || !doc.hasFocus();
  function splitBlocked() {
    const d = D(), st = d && d.st, s = S();
    if (!P.on || !s || typeof s.splitHer !== 'function' || !st || st.ended || !st.name) return true;
    if (WW.climax && WW.climax.running) return true;
    if (d.herStaring || d.gameOn || d.peakOn || d.hold || d.herAway || d.modalOpen || P.surface) return true;
    if (WW.games && WW.games.running) return true;
    if (typeof d.peakQuiet === 'function' && d.peakQuiet()) return true;
    if (typeof d.interactivePending === 'function' && d.interactivePending()) return true;   // 有拍子在等你回来：先给它
    if (s.herHidden || LOOK.until > now()) return true;
    return false;
  }
  function splitMay() {
    const d = D(), A = d && d.aware;
    if (A && typeof A.may === 'function') { try { return !!A.may(2); } catch (e) { return false; } }
    if (now() < SPLIT.next) return false;
    return SPLIT.n === 0 || Math.random() < 0.3;
  }
  // 舞台的空白凝视预设（和 snapshot({pose:'stare'}) 同一个）：木脸、冷光、不眨眼、笔停，头略低、眼睛从眉毛底下钉着镜头
  function stareFace(s, on) {
    try { if (typeof s.blankStare === 'function') { s.blankStare(on, { cam: true, lower: 0.2 }); return true; } } catch (e) { console.warn('[pip] blankStare', e); }
    return false;
  }
  function splitOn() {
    const s = S(), d = D(), A = d && d.aware;
    try { s.splitHer(true); } catch (e) { console.warn('[pip] splitHer', e); return; }
    // 只有小窗里看得见：空白凝视（舞台没有这个预设时退回到放下笔看镜头）
    SPLIT.stare = stareFace(s, true);
    if (!SPLIT.stare) { try { if (s.penRest) s.penRest(true, { look: 'camera', follow: 0.85, slow: 0.4 }); else if (s.headTo) s.headTo('camera', { ms: 1400, hold: -1 }); } catch (e) { /* ignore */ } }
    SPLIT.on = P.split = true; SPLIT.n++; SPLIT.t0 = now(); SPLIT.waitAt = 0; SPLIT.away = false;
    try { if (A) (A.start || A.did || (() => 0)).call(A, 2); } catch (e) { /* ignore */ }
    try { if (d) d.splitHold = true; } catch (e) { /* ignore */ }
    syncHold();
    emit('pip:split', { on: true });
  }
  function splitOff(o = {}) {
    if (!SPLIT.on) return;
    const s = S(), d = D(), A = d && d.aware;
    if (o.black) { try { const L = U().live; if (L && L.blackFrame) L.blackFrame(o.black); } catch (e) { /* ignore */ } }
    SPLIT.on = P.split = false; SPLIT.next = now() + 180000; SPLIT.waitAt = 0;
    if (s && SPLIT.stare) stareFace(s, false);
    else { try { if (s && s.penRest) s.penRest(false); else if (s && s.headTo) s.headTo(null); } catch (e) { /* ignore */ } }
    SPLIT.stare = false;
    try { if (s && s.splitHer) s.splitHer(false); } catch (e) { /* ignore */ }
    try { if (d) d.splitHold = false; } catch (e) { /* ignore */ }
    try { if (A && A.end) A.end(2); } catch (e) { /* ignore */ }
    syncHold();
    emit('pip:split', { on: false, why: o.why || '' });
  }
  // 有拍子在等吗（导演的 beatWaitingSince，或被压着的互动拍子）：从第一次看到它在等开始，自己计 60 秒
  function beatWaiting() {
    const d = D(); if (!d) return false;
    let w = false;
    try { if (typeof d.beatWaitingSince === 'function' && +d.beatWaitingSince() > 0) w = true; } catch (e) { /* ignore */ }
    try { if (!w && typeof d.interactivePending === 'function' && d.interactivePending()) w = true; } catch (e) { /* ignore */ }
    if (!w && P.heldKind) w = true;
    if (w && !SPLIT.waitAt) SPLIT.waitAt = now();
    if (!w) SPLIT.waitAt = 0;
    return w;
  }
  function splitTick() {
    const t = now(), away = awayNow();
    if (away) { if (!SPLIT.away) { SPLIT.away = true; SPLIT.awayAt = t; } }
    if (SPLIT.on) {
      const d = D(), st = d && d.st;
      if (!P.on || !st || st.ended) { splitOff({ why: 'end' }); return; }
      if (away) { if (t - SPLIT.awayAt >= 1000) splitOff({ why: 'away' }); return; }     // 你没在看：她回去了
      SPLIT.away = false;
      if (beatWaiting() && t - SPLIT.waitAt > 60000) splitOff({ black: 70, why: 'beat' });
      return;
    }
    if (away || !SPLIT.away) return;
    SPLIT.away = false;
    if (t - SPLIT.awayAt < 2500) return;                 // 只是点了一下别处，不算回来
    if (splitBlocked() || !splitMay()) return;
    splitOn();
  }

  // ---------------------------------------------------------------- 开 / 关
  async function open() {
    if (P.on || P.opening) return P.on;
    if (!supported()) { toast(tr('pipUnsupported', '这个浏览器不支持小窗播放')); return false; }
    P.opening = true;
    const tier = canDoc() ? 'doc' : 'video';
    try {
      P.tier = tier;
      Object.assign(R, { lastFrame: 0, lastComp: 0, errs: 0, frameIv: 16, driveEnd: 0, driveCost: 0, compCost: 0 });
      const s = S();
      if (s && typeof s.on === 'function') R.off = s.on('frame', onFrame);
      if (tier === 'doc') await openDoc(); else await openVideo();
      P.on = true; P.t0 = now(); P.ticks = 0; P.surface = false; LOOK.due = 0; SPLIT.away = false;
      shadowOn();
      startTicker();
      watchSurfaces(true);
      emit('ui:pip', { on: true, tier });
      emit('player:pip', { on: true, tier });
      syncHold(); paintHold(); paintBtn();
      return true;
    } catch (e) {
      console.warn('[pip] open', e);
      cleanup();
      P.tier = null;
      toast('小窗没打开');
      return false;
    } finally { P.opening = false; }
  }
  function cleanup() {
    if (R.off) { try { R.off(); } catch (e) { /* ignore */ } R.off = null; }
    stopTicker();
    watchSurfaces(false);
    if (P.tier === 'doc') closeDoc(); else closeVideo();
  }
  // 小窗没了（× / 返回标签页 / 按钮 / 页面关掉）：一切放回原样
  function finish() {
    if (!P.on || P.closing) return;
    P.closing = true;
    try {
      const s = S();
      if (LOOK.until > now() && s && s.lookAtPage) { try { s.lookAtPage(null); } catch (e) { /* ignore */ } }
      LOOK.until = 0;
      splitOff();
      cleanup();
      P.on = false;
      emit('ui:pip', { on: false, tier: P.tier });       // meta：先把舞台的小窗模式关掉，再告诉大家页面其实藏着
      emit('player:pip', { on: false, tier: P.tier });
      if (P.holdOn) { P.holdOn = false; try { const d = D(); if (d && d.holdInteractive) d.holdInteractive(false); } catch (e) { /* ignore */ } emit('pip:hold', { on: false }); }
      P.pending = null; P.surface = false;
      shadowOff();
      if (!realHidden() && !doc.hasFocus()) root.dispatchEvent(new FocusEvent('blur'));
      P.tier = null;
      paintBtn();
    } finally { P.closing = false; }
  }
  function close() { if (P.on) finish(); return Promise.resolve(false); }
  function toggle(want) { if (want == null) want = !P.on; return want ? open() : close(); }
  root.addEventListener('pagehide', () => { if (P.on) finish(); });

  // ---------------------------------------------------------------- 控制条上的「小窗」按钮（代替播放器原来的画中画图标）
  let btn = null;
  const TIP = '小窗挂着 · 可以拖到屏幕角落';
  function paintBtn() {
    if (!btn) return;
    btn.hidden = !supported();
    btn.setAttribute('aria-pressed', P.on ? 'true' : 'false');
    btn.title = P.on ? '收回小窗' : TIP;
  }
  function mount() {
    const L = U().live; const ctl = L && L.controls && L.controls.el;
    if (!ctl || btn) return;
    const _ = U()._ || {};
    btn = doc.createElement('button');
    btn.type = 'button'; btn.className = 'cb cb-pip';
    btn.setAttribute('aria-label', '小窗');
    btn.innerHTML = (_.icon ? _.icon('pip') : '') + '<span class="cb-t">小窗</span>';
    btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    const old = [...ctl.querySelectorAll('button.cb')].find((b) => /#i-pip$/.test((b.querySelector('use') && b.querySelector('use').getAttribute('href')) || ''));
    if (old) old.replaceWith(btn); else ctl.append(btn);
    // 别的模块调 ui.live.pip() 也走这里
    const api = (want) => toggle(want == null ? undefined : !!want).then(() => P.on);
    api.supported = supported;
    L.pip = api;
    paintBtn();
  }
  if (U().ready && typeof U().ready.then === 'function') U().ready.then(mount, mount); else mount();
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();

  WW.pip = {
    supported, open, close, toggle, realHidden,
    get on() { return P.on; },
    get tier() { return P.tier; },
    // 测试和调试用：当前状态
    state: () => ({ on: P.on, tier: P.tier, hold: P.holdOn, pending: P.pending, surface: P.surface, shadow, announced, realHidden: realHidden(), lastFrameAgo: Math.round(now() - R.lastFrame), rafAgo: Math.round(now() - R.rafAt), drives: R.drives || 0, ticks: P.ticks, frameIv: Math.round(R.frameIv), lookDue: LOOK.due ? Math.round((LOOK.due - now()) / 1000) : null, canDoc: canDoc(), canVid: canVid(), split: SPLIT.on, splitN: SPLIT.n, splitWait: SPLIT.waitAt ? Math.round(now() - SPLIT.waitAt) : 0 }),
    _canvas: () => (P.tier === 'video' ? A.cv : B.cv),
    _lookNow: () => { LOOK.due = 1; lookTick(); },
  };
})(window);
