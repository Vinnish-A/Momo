// 挡住画面的东西：谁盖住了 #player 的哪一块，她好从旁边探出头来看你（舞台订阅）。还有：你的鼠标停在哪个要紧的按钮上、
// 你在输入框里打到哪儿了，她可以看过去。WW.ui.occlude。
//
// 事件：
//   ui:occlude { on, source, kind, rect, faceCovered, freeSide, free, all, px }
//     rect：挡住的那一块（所有遮挡合起来的外框），相对 #player 的比例 {x, y, w, h}；all：每一块 [{source, kind, rect, area}]
//     source：'vod'（回放弹窗：盖住画面、只留一条缝，faceCovered 总是 true，freeSide 是那条缝的一边：电脑 'left'、手机 'top'）
//             | 'modal' | 'popup'（同桌、青少年弹窗）| 'game' | 'share' | 'menu' | 'toast' | 'viewport'（往下滑出去一半，小窗之前）
//             | 'keyboard'（手机软键盘盖住了一截）| 'other'
//     faceCovered：她的脸（舞台给的头框，没有就用画面正中 40%）被盖住了超过三分之一
//     freeSide：'left' | 'right' | 'top' | 'bottom'（空出来最多的一边；都很窄就是 null）；free：四边空出来的比例
//     遮挡没了发一次 { on:false, source }。最多每秒 5 次，只在有变化的时候发。
//   ui:hoverTarget { on, kind, x, y, fx, fy, label }：鼠标在「关闭 / 返回 / 关注 / 导航」上停了 0.2 秒（x, y 视口像素，fx, fy 相对画面）；
//     离开时 on:false
//   ui:typingAt { on, x, y, fx, fy }：弹幕输入框里光标的位置（打字、移动光标时，每秒最多 5 次）；失焦 on:false
// WW.ui.occlude.state() → 上一次发出去的；check() 马上量一次；faceBox() → 她的脸在画面里的框
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const html = doc.documentElement;
  const { emit } = _;
  const occ = (ui.occlude = {});

  const player = () => doc.getElementById('player');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const area = (r) => Math.max(0, r.w) * Math.max(0, r.h);
  const inter = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };
  const visible = (n) => { if (!n || n.hidden || !n.isConnected) return false; const cs = getComputedStyle(n); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.1; };

  // 认识的遮挡：选择器 → source；toast 要盖住画面 15% 以上才算
  const KNOWN = [
    ['.share', 'share', 0.02], ['.sh-toast', 'toast', 0.15],
    ['.wwg-panel:not(.is-wait)', 'game', 0.02],
    ['.mwrap > .dlg', 'modal', 0.02],
    ['.menu:not([hidden]), .chat-pop:not([hidden]), .ctl-menu:not([hidden])', 'menu', 0.02],
    ['.toast, .ipn', 'toast', 0.15],
  ];
  const KNOWN_SEL = KNOWN.map((k) => k[0]).join(', ');
  const POPUP_KINDS = /^(youth|mate|tablemate)$/;

  function faceBox(P, pr) {
    const S = WW.stage;
    try {
      const fi = S && S.frameInfo ? S.frameInfo() : null;
      const f = fi && (fi.face || fi.faceBox);
      if (f && f.length === 4) return { x: f[0], y: f[1], w: f[2], h: f[3] };
      if (S && S.headBox) {
        const hb = S.headBox(0.25), host = doc.getElementById('stage-host'), hr = host ? host.getBoundingClientRect() : pr;
        if (hb && hb.every(isFinite) && hr.width > 1) {
          // headBox 是相对舞台容器的；换成相对 #player
          return { x: (hr.left - pr.left + hb[0] * hr.width) / pr.width, y: (hr.top - pr.top + hb[1] * hr.height) / pr.height, w: hb[2] * hr.width / pr.width, h: hb[3] * hr.height / pr.height };
        }
      }
    } catch (e) { /* ignore */ }
    return { x: 0.3, y: 0.3, w: 0.4, h: 0.4 };
  }
  occ.faceBox = () => { const P = player(); if (!P) return null; return faceBox(P, P.getBoundingClientRect()); };

  // 把视口像素的框换成相对画面的比例，并裁到画面里
  function rel(r, pr) {
    const x = (r.left - pr.left) / pr.width, y = (r.top - pr.top) / pr.height;
    return inter({ x, y, w: r.width / pr.width, h: r.height / pr.height }, { x: 0, y: 0, w: 1, h: 1 });
  }
  function sourceOf(n) {
    if (n.closest('.share')) return ['share', null];
    if (n.closest('.wwg-panel')) return ['game', null];
    const w = n.closest('.mwrap');
    if (w) { const k = ([...w.classList].find((c) => c.startsWith('mw-')) || '').slice(3) || null; return [k === 'vod' ? 'vod' : POPUP_KINDS.test(k || '') || n.closest('.dlg-youth') ? 'popup' : 'modal', k]; }
    if (n.closest('.menu, .chat-pop, .ctl-menu, [role="menu"]')) return ['menu', null];
    if (n.closest('.toast, .ipn, .sh-toast')) return ['toast', null];
    return ['other', null];
  }

  function measure() {
    const P = player();
    if (!P || doc.hidden) return null;
    const pr = P.getBoundingClientRect();
    if (pr.width < 40 || pr.height < 30) return null;
    const blocks = [];
    const seen = new Set();
    const add = (n, src, kind, min) => {
      if (seen.has(n)) return; seen.add(n);
      if (P.contains(n) && !n.matches('.ctl-menu, .ctl-menu *')) return;
      const r = rel(n.getBoundingClientRect(), pr), a = area(r);
      if (r.w <= 0 || r.h <= 0 || a < min) return;
      blocks.push({ source: src, kind, rect: r, area: a });
    };
    // 1) 认识的那些
    for (const [sel, src, min] of KNOWN) {
      for (const n of doc.querySelectorAll(sel)) {
        if (!visible(n)) continue;
        let s = src, k = null;
        if (src === 'modal') [s, k] = sourceOf(n);
        add(n, s, k, min);
      }
    }
    // 2) 不认识的：在画面上撒一把点，最上面那个元素不在画面里、也不是全屏的一层（遮罩、闪屏）就算挡住了
    const dock = doc.getElementById('mini-dock'), top = doc.getElementById('topbar');
    const vwA = root.innerWidth * root.innerHeight;
    const cols = 8, rows = 5;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = pr.left + pr.width * (i + 0.5) / cols, y = pr.top + pr.height * (j + 0.5) / rows;
      if (x < 0 || y < 0 || x >= root.innerWidth || y >= root.innerHeight) continue;
      const h = doc.elementFromPoint(x, y);
      if (!h || P.contains(h) || h === P || (dock && dock.contains(h)) || (top && top.contains(h))) continue;
      if (h.closest(KNOWN_SEL)) continue;            // 上面已经算过
      if (h.closest('.mwrap')) continue;               // 弹窗的透明遮罩
      let n = h;
      while (n.parentElement && n.parentElement !== doc.body && n.parentElement !== html) {
        const r = n.parentElement.getBoundingClientRect();
        if (r.width * r.height > vwA * 0.85) break;
        n = n.parentElement;
      }
      const r = n.getBoundingClientRect();
      if (r.width * r.height > vwA * 0.85) continue;   // 全屏的一层不算「挡住」
      add(n, 'other', null, 0.06);
    }
    // 3) 视口：往下滑出去一截（小窗出来之前），或者手机键盘盖住了下面
    const mini = ui.mini && ui.mini.isOn && ui.mini.isOn();
    if (!mini) {
      const vv = root.visualViewport;
      let vTop = 0, vBot = root.innerHeight, kb = false;
      if (vv) {
        vTop = vv.offsetTop; vBot = vv.offsetTop + vv.height;
        kb = vv.height < root.innerHeight * 0.78 && !!doc.activeElement && /^(INPUT|TEXTAREA)$/.test(doc.activeElement.tagName);
      }
      // 吸顶的顶栏也算视口的边
      if (top) { const tr = top.getBoundingClientRect(), cs = getComputedStyle(top); if (/fixed|sticky/.test(cs.position) && tr.bottom > vTop && tr.top <= vTop + 1) vTop = Math.max(vTop, tr.bottom); }
      const hidTop = clamp((vTop - pr.top) / pr.height, 0, 1), hidBot = clamp((pr.bottom - vBot) / pr.height, 0, 1);
      if (hidBot > 0.06 && kb) blocks.push({ source: 'keyboard', kind: null, rect: { x: 0, y: 1 - hidBot, w: 1, h: hidBot }, area: hidBot });
      else if (hidTop > 0.12 && hidTop < 0.98) blocks.push({ source: 'viewport', kind: null, rect: { x: 0, y: 0, w: 1, h: hidTop }, area: hidTop });
      else if (hidBot > 0.12 && hidBot < 0.98) blocks.push({ source: kb ? 'keyboard' : 'viewport', kind: null, rect: { x: 0, y: 1 - hidBot, w: 1, h: hidBot }, area: hidBot });
      if (kb && hidTop > 0.06 && !blocks.some((b) => b.source === 'keyboard')) blocks.push({ source: 'keyboard', kind: null, rect: { x: 0, y: 0, w: 1, h: hidTop }, area: hidTop });
    }
    if (!blocks.length) return { on: false, pr };
    blocks.sort((a, b) => b.area - a.area);
    // 合起来的外框
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const b of blocks) { x0 = Math.min(x0, b.rect.x); y0 = Math.min(y0, b.rect.y); x1 = Math.max(x1, b.rect.x + b.rect.w); y1 = Math.max(y1, b.rect.y + b.rect.h); }
    const rect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const fb = faceBox(P, pr), fa = area(fb) || 1;
    let cov = 0; for (const b of blocks) cov = Math.max(cov, area(inter(b.rect, fb)) / fa);
    const free = { left: rect.x, right: 1 - (rect.x + rect.w), top: rect.y, bottom: 1 - (rect.y + rect.h) };
    let freeSide = null, best = 0.08;
    for (const k of ['left', 'right', 'top', 'bottom']) if (free[k] > best) { best = free[k]; freeSide = k; }
    let faceCovered = cov > 0.34;
    // 回放开着：它就是盖住她的那一块，缝在哪边就是哪边（§6.1）
    const vod = blocks.find((b) => b.source === 'vod');
    if (vod) {
      const vs = _.vodSlot ? _.vodSlot() : null;
      blocks.splice(blocks.indexOf(vod), 1); blocks.unshift(vod);
      faceCovered = true; freeSide = vs ? vs.side : freeSide || 'left';
    }
    return { on: true, source: blocks[0].source, kind: blocks[0].kind, rect, faceCovered, freeSide, free, all: blocks.map((b) => ({ source: b.source, kind: b.kind, rect: b.rect, area: +b.area.toFixed(3) })), px: { w: Math.round(pr.width), h: Math.round(pr.height) }, pr };
  }

  const r2 = (v) => Math.round(v * 50) / 50;
  const sig = (s) => !s || !s.on ? 'off' : [s.source, s.kind, r2(s.rect.x), r2(s.rect.y), r2(s.rect.w), r2(s.rect.h), s.faceCovered, s.freeSide, s.all.length].join('|');
  let last = { on: false }, lastSig = 'off';
  function tick() {
    const s = measure();
    if (!s) return;
    const g = sig(s);
    if (g === lastSig) return;
    const was = last;
    lastSig = g;
    delete s.pr;
    last = s;
    if (!s.on) { if (was.on) emit('ui:occlude', { on: false, source: was.source, kind: was.kind }); return; }
    for (const b of s.all) { b.rect = round(b.rect); }
    s.rect = round(s.rect);
    for (const k in s.free) s.free[k] = +s.free[k].toFixed(3);
    emit('ui:occlude', s);
  }
  const round = (r) => ({ x: +r.x.toFixed(3), y: +r.y.toFixed(3), w: +r.w.toFixed(3), h: +r.h.toFixed(3) });
  setInterval(tick, 200);
  if (root.visualViewport) root.visualViewport.addEventListener('resize', () => setTimeout(tick, 60));
  occ.state = () => JSON.parse(JSON.stringify(last));
  occ.check = () => { lastSig = '?'; tick(); return occ.state(); };

  // ---------------------------------------------------------------- 她可以看过去的东西
  const rel2 = (x, y) => { const P = player(); if (!P) return { fx: null, fy: null }; const pr = P.getBoundingClientRect(); return { fx: +((x - pr.left) / pr.width).toFixed(3), fy: +((y - pr.top) / pr.height).toFixed(3) }; };
  const HOVER = [
    ['close', '[aria-label="关闭"], [aria-label^="关闭"], .wwg-pop-x, .dm-x, .ipn-x, .mini-bar .mb-x'],
    ['back', '[aria-label="返回"], .menu-back, .page-back, .sh-back, .mini-back'],
    ['follow', '.act-follow'],
    ['nav', '#topbar .nav a, #topbar .nav button'],
    ['points', '.act-points'],
  ];
  const HOVER_SEL = HOVER.map((h) => h[1]).join(', ');
  let hov = null, hovT = 0;
  doc.addEventListener('pointerover', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const n = e.target.closest && e.target.closest(HOVER_SEL);
    if (n === (hov && hov.n)) return;
    clearTimeout(hovT);
    if (hov && hov.sent) emit('ui:hoverTarget', { on: false, kind: hov.kind });
    hov = null;
    if (!n) return;
    const kind = (HOVER.find((h) => n.matches(h[1])) || [])[0];
    hov = { n, kind, sent: false };
    hovT = setTimeout(() => {
      if (!hov || hov.n !== n || !n.isConnected) return;
      const r = n.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
      hov.sent = true;
      emit('ui:hoverTarget', Object.assign({ on: true, kind, x, y, label: (n.getAttribute('aria-label') || n.textContent || '').trim().slice(0, 12) }, rel2(x, y)));
    }, 200);
  }, true);

  // 输入框里光标的位置：拿输入框的字体量一下光标前面那段字有多宽
  let cvs = null, typT = 0, typLast = 0, typOn = false, typKey = '';
  function caretAt(inp) {
    const cs = getComputedStyle(inp), r = inp.getBoundingClientRect();
    cvs = cvs || doc.createElement('canvas');
    const g = cvs.getContext('2d');
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const pos = inp.selectionStart != null ? inp.selectionStart : inp.value.length;
    const lines = inp.value.slice(0, pos).split('\n');
    const w = g.measureText(lines.at(-1)).width;
    const row = lines.reduce((n, line) => n + Math.floor(g.measureText(line).width / inp.clientWidth), lines.length - 1);
    const x = Math.round(clamp(r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) + w - inp.scrollLeft, r.left, r.right));
    return { x, y: Math.round(clamp(r.top + (row + .5) * parseFloat(cs.lineHeight) - inp.scrollTop, r.top, r.bottom)) };
  }
  function typing(e) {
    const inp = e.target;
    if (!inp || !inp.matches('input, textarea') || !inp.closest('#chat')) return;
    const go = () => {
      typLast = performance.now();
      const c = caretAt(inp), k = c.x + ',' + c.y;
      if (typOn && k === typKey) return;                 // 光标没动就不再发
      typOn = true; typKey = k;
      emit('ui:typingAt', Object.assign({ on: true }, c, rel2(c.x, c.y)));
    };
    clearTimeout(typT);
    const wait = 200 - (performance.now() - typLast);
    if (wait <= 0) go(); else typT = setTimeout(go, wait);
  }
  for (const ev of ['input', 'keyup', 'click', 'focusin']) doc.addEventListener(ev, typing, true);
  doc.addEventListener('focusout', (e) => { if (typOn && e.target && e.target.matches('input, textarea') && e.target.closest('#chat')) { clearTimeout(typT); typOn = false; typKey = ''; emit('ui:typingAt', { on: false }); } }, true);
})(window);
