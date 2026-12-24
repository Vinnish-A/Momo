// 她的侧屏（WW.sidescreen）：她右手边那台显示器上放的东西，跟着她正在做的事走。
// 屏幕朝着她，直播机位从斜侧面看得见；画的就是这里的画布（monitorScreen）。
//
// 底色：她在座位上时是正在做的题（隔一阵翻页，角上一个计时器）；她不在座位上时是屏保。
// 临时画面 show(mode, opts)，到 opts.ms 自己翻回底色：
//   dance   点播动作的像素小人示范（opts.title），动作做完前一直循环
//   typist  像素小人坐在小桌前，跟着玩家的按键打字（attention:key），停手后定住，再转头正对镜头
//   qbox    提问箱界面：opts.question 高亮，她的回复 opts.answer 一个字一个字出来
//   mirror  玩家此刻的页面；在私聊里就是那个私聊窗口，输入框里的字跟着玩家一起长
//   frame   一张停住的画面（opts.image：canvas / img）
//   music   播放器和当前曲名
//   text    黑底上一行字（opts.text）
// 换画面时侧屏的补光跳一下（monitorFlash）。
(function (root) {
  'use strict';
  const WW = root.WW;
  const doc = root.document;
  const bus = WW.bus;
  const W = 640, H = 400;
  const cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const px = doc.createElement('canvas'); px.width = 160; px.height = 100;   // 像素小人的低分辨率底板
  const p = px.getContext('2d');
  const FONT = () => getComputedStyle(doc.body).fontFamily || 'sans-serif';
  const R = (a, b) => a + Math.random() * (b - a);

  const PAGES = [
    { head: '高等数学 · 第三章 微分中值定理与导数的应用', foot: '47 / 312', lines: [
      '例 3  证明：当 x > 0 时，', '        x/(1+x) < ln(1+x) < x', '证  设 f(t) = ln(1+t)，f(t) 在 [0, x] 上满足', '拉格朗日中值定理的条件，于是',
      '        f(x) − f(0) = f′(ξ)·x，0 < ξ < x', '即 ln(1+x) = x/(1+ξ)。由 0 < ξ < x 得', '        x/(1+x) < x/(1+ξ) < x'] },
    { head: '数学二 · 第 3 套模拟卷', foot: '4 / 6', timer: true, lines: [
      '17.（本题满分 10 分）', '    计算 ∫₀^π eˣ sin x dx。', '', '18.（本题满分 12 分）', '    设 f(x) = x ln x，求 f(x) 的单调区间与极值。', '',
      '19.（本题满分 12 分）', '    求 lim (sin x − x) / x³（x → 0）。'] },
    { head: '考研英语 · 核心词汇 Unit 12', foot: '12 / 40', lines: [
      'abandon      v. 放弃；抛弃', 'absorb       v. 吸收；使专心', 'abstract     adj. 抽象的', 'abundant     adj. 丰富的；大量的',
      'academic     adj. 学术的', 'accelerate   v. 加速', 'access       n. 进入；使用的机会'] },
    { head: '政治 · 马克思主义基本原理 第二章', foot: '63 / 220', lines: [
      '物质决定意识，意识对物质具有能动的反作用。', '意识的能动作用主要表现在：', '（1）意识活动具有目的性和计划性；', '（2）意识活动具有创造性；',
      '（3）意识具有指导实践、改造客观世界的作用；', '（4）意识具有调控人的行为和生理活动的作用。'] },
  ];
  const S = { page: 1, nextPage: 0, examEnd: Date.now() + (2 * 3600 + 14 * 60) * 1000, cur: null, flipAt: 0, bound: false, typist: { at: 0, del: 0, keys: 0, turnAt: 0 } };

  function flash() { WW.stage.monitorFlash(); }
  function base() { return WW.director?.herAway ? 'saver' : 'study'; }
  function show(mode, opts = {}) {
    S.cur = { mode, opts, at: performance.now(), until: opts.ms ? performance.now() + opts.ms : Infinity };
    flash();
    bus.emit('sidescreen:mode', { mode });
    return S.cur;
  }
  function clear(handle) {
    if (handle && S.cur !== handle) return;
    if (S.cur) { S.cur = null; flash(); bus.emit('sidescreen:mode', { mode: base() }); }
  }
  function mode() { return S.cur ? S.cur.mode : base(); }

  // ---------------------------------------------------------------- 画法
  function wrap(text, x, y, w, lh) {
    let line = '';
    for (const ch of [...text]) {
      if (c.measureText(line + ch).width > w && line) { c.fillText(line, x, y); y += lh; line = ch; } else line += ch;
    }
    if (line) c.fillText(line, x, y);
    return y + lh;
  }
  function rr(x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  function drawStudy(now) {
    const pg = PAGES[S.page], f = FONT();
    c.fillStyle = '#1b1f27'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#262b35'; c.fillRect(0, 0, W, 34);
    c.fillStyle = '#9aa6b8'; c.font = `15px ${f}`; c.fillText(pg.head, 18, 23);
    c.fillStyle = '#232833'; c.fillRect(40, 48, W - 80, H - 76);
    c.fillStyle = '#d4dae4'; c.font = `19px ${f}`;
    pg.lines.forEach((l, i) => c.fillText(l, 62, 86 + i * 37));
    c.fillStyle = '#6c7586'; c.font = `13px ${f}`; c.fillText(pg.foot, W - 100, H - 12);
    if (pg.timer) {
      const left = Math.max(0, Math.round((S.examEnd - Date.now()) / 1000));
      const t = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60].map((n) => String(n).padStart(2, '0')).join(':');
      c.fillStyle = '#2f3644'; rr(W - 150, 44, 118, 28, 5); c.fill();
      c.fillStyle = '#c9d2df'; c.font = `14px ui-monospace, monospace`; c.fillText('剩余 ' + t, W - 140, 63);
    }
    if (now > S.nextPage) {
      if (S.nextPage) { S.page = (S.page + 1) % PAGES.length; flash(); }
      S.nextPage = now + R(45000, 90000);
    }
  }
  function drawSaver(now, o = {}) {
    c.fillStyle = '#05070a'; c.fillRect(0, 0, W, H);
    const t = now / 1000, x = W / 2 + Math.sin(t * 0.13) * 170, y = H / 2 + Math.sin(t * 0.21 + 1) * 110;
    const d = new Date(), hm = o.time || String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    c.fillStyle = 'rgba(120,140,170,.45)'; c.font = `300 44px ${FONT()}`; c.textAlign = 'center'; c.fillText(hm, x, y);
    c.textAlign = 'left';
  }
  function drawMusic(o) {
    const f = FONT();
    c.fillStyle = '#16181d'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2a2e37'; rr(120, 110, 400, 180, 12); c.fill();
    c.fillStyle = '#8b93a3'; c.font = `15px ${f}`; c.fillText('正在播放', 150, 150);
    c.fillStyle = '#e3e7ee'; c.font = `24px ${f}`; c.fillText(o.title || '', 150, 192);
    c.fillStyle = '#3b414d'; c.fillRect(150, 236, 340, 4);
    const k = Math.min(1, (performance.now() - S.cur.at) / 60000);
    c.fillStyle = '#b9c3d3'; c.fillRect(150, 236, 340 * k, 4);
  }
  function drawQbox(o, now) {
    const f = FONT();
    c.fillStyle = '#f7f3f5'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 46); c.fillStyle = '#eadfe3'; c.fillRect(0, 46, W, 1);
    c.fillStyle = '#221e20'; c.font = `600 19px ${f}`; c.fillText('提问箱', 22, 30);
    c.fillStyle = '#fbeef2'; rr(22, 66, W - 44, 112, 10); c.fill();
    c.strokeStyle = '#d9a3b4'; c.lineWidth = 2; rr(22, 66, W - 44, 112, 10); c.stroke();
    c.fillStyle = '#908489'; c.font = `14px ${f}`; c.fillText('匿名提问', 40, 92);
    c.fillStyle = '#221e20'; c.font = `18px ${f}`; wrap(o.question || '', 40, 122, W - 84, 26);
    c.fillStyle = '#908489'; c.font = `14px ${f}`; c.fillText('寞寞的回复', 40, 214);
    const text = o.answer ? [...o.answer].slice(0, Math.floor((now - (o.answerAt || now)) / 160)).join('') : '';
    c.fillStyle = '#221e20'; c.font = `18px ${f}`;
    wrap(text, 40, 246, W - 84, 26);
  }
  function drawDm(to) {
    const f = FONT(), th = WW.ui.dm.threads().find((t) => t.name === to);
    c.fillStyle = '#f7f3f5'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 48); c.fillStyle = '#eadfe3'; c.fillRect(0, 48, W, 1);
    c.fillStyle = '#221e20'; c.font = `600 18px ${f}`; c.fillText('私聊 · ' + (to || ''), 20, 31);
    let y = H - 74;
    c.font = `16px ${f}`;
    for (const m of (th ? th.messages : []).slice(-6).reverse()) {
      const text = String(m.text || ''), w = Math.min(W * 0.62, c.measureText(text).width + 24);
      y -= 46; if (y < 56) break;
      const x = m.self ? W - 20 - w : 20;
      c.fillStyle = m.self ? '#efd7df' : '#fff'; rr(x, y, w, 36, 10); c.fill();
      c.fillStyle = '#221e20'; c.fillText(text.length > 28 ? text.slice(0, 27) + '…' : text, x + 12, y + 24);
    }
    c.fillStyle = '#fff'; rr(14, H - 60, W - 28, 44, 10); c.fill();
    c.strokeStyle = '#eadfe3'; c.lineWidth = 1; rr(14, H - 60, W - 28, 44, 10); c.stroke();
    const draft = WW.attention.region().region === 'dm' ? WW.ui.chat.inputEl.value : '';
    c.fillStyle = '#221e20'; c.font = `16px ${f}`; c.fillText(draft, 28, H - 32);
    if (Math.floor(performance.now() / 530) % 2) { c.fillStyle = '#221e20'; c.fillRect(30 + c.measureText(draft).width, H - 48, 2, 20); }
  }
  function drawMirror(o) {
    const region = WW.attention.region();
    if (o.to || region.region === 'dm') return drawDm(o.to || region.to);
    const m = WW.ui.live.mirror;
    if (!m.isOn()) m.start({ fps: 10, phone: false });
    c.fillStyle = '#f7f3f5'; c.fillRect(0, 0, W, H);
    c.drawImage(m.canvas(), 0, 0, W, H);
  }
  function drawText(o) {
    c.fillStyle = '#0d1119'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#f2dede'; c.font = `700 26px ${FONT()}`;
    wrap(String(o.text || ''), 40, H / 2 - 10, W - 80, 36);
  }
  function drawFrame(o) {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const im = o.image, iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, k = Math.min(W / iw, H / ih);
    c.drawImage(im, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
  }

  // ---------------------------------------------------------------- 像素小人
  // 关节都在 160×100 的底板上算，用 2×2 的方块画，最后不插值放大到 640×400
  function dot(x, y, col) { p.fillStyle = col; p.fillRect(Math.round(x), Math.round(y), 2, 2); }
  function limb(x0, y0, len, ang, col) {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    for (let i = 0; i <= len; i += 1) dot(x0 + (x1 - x0) * i / len, y0 + (y1 - y0) * i / len, col);
    return [x1, y1];
  }
  function figure(f) {
    const col = '#e8e2d6', hair = '#1a1a22';
    const [nx, ny] = limb(f.x, f.y, 14, -Math.PI / 2 + f.lean, col);               // 躯干：胯到颈
    const [ex, ey] = limb(nx, ny, 7, f.armL[0], col); limb(ex, ey, 7, f.armL[1], col);
    const [ex2, ey2] = limb(nx, ny, 7, f.armR[0], col); limb(ex2, ey2, 7, f.armR[1], col);
    if (f.legL) { const [kx, ky] = limb(f.x, f.y, 8, f.legL[0], col); limb(kx, ky, 8, f.legL[1], col); }
    if (f.legR) { const [kx, ky] = limb(f.x, f.y, 8, f.legR[0], col); limb(kx, ky, 8, f.legR[1], col); }
    const hx = nx + Math.cos(-Math.PI / 2 + f.lean) * 5, hy = ny + Math.sin(-Math.PI / 2 + f.lean) * 5;
    p.fillStyle = col; p.fillRect(Math.round(hx - 4), Math.round(hy - 5), 8, 9);
    p.fillStyle = hair; p.fillRect(Math.round(hx - 5), Math.round(hy - 6), 10, 4);
    p.fillRect(Math.round(hx - 5), Math.round(hy - 6), 3, f.face === 'front' ? 12 : 13);
    if (f.face === 'front') { p.fillRect(Math.round(hx + 2), Math.round(hy - 6), 3, 12); dot(hx - 3, hy - 1, '#111'); dot(hx + 1, hy - 1, '#111'); }
    else if (f.face === 'three') { dot(hx, hy - 1, '#111'); dot(hx + 3, hy - 1, '#111'); }
    else dot(hx + 2, hy - 1, '#111');
  }
  function pixelBase(bg) {
    p.fillStyle = bg; p.fillRect(0, 0, 160, 100);
    p.fillStyle = 'rgba(255,255,255,.05)';
    for (let x = 0; x < 160; x += 8) p.fillRect(x, 78, 1, 22);
    p.fillStyle = '#2d3140'; p.fillRect(0, 78, 160, 1);
  }
  function blit(title) {
    c.imageSmoothingEnabled = false;
    c.drawImage(px, 0, 0, 160, 100, 0, 0, W, H);
    c.imageSmoothingEnabled = true;
    if (!title) return;
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, W, 34);
    c.fillStyle = '#e6e9ef'; c.font = `15px ${FONT()}`; c.fillText(title, 16, 23);
  }
  function drawDance(o, now) {
    const t = (now - S.cur.at) / 1000, b = Math.sin(t * 6.2), q = Math.sin(t * 3.1);
    pixelBase('#1d2233');
    figure({ x: 80 + q * 6, y: 58 - Math.abs(b) * 2, lean: q * 0.18, face: 'front',
      armL: [Math.PI + 0.6 + b * 0.9, Math.PI + 0.2 + b * 1.3], armR: [-0.6 - b * 0.9, -0.2 - b * 1.3],
      legL: [Math.PI / 2 + 0.35 + q * 0.25, Math.PI / 2 + 0.1], legR: [Math.PI / 2 - 0.35 + q * 0.25, Math.PI / 2 - 0.1] });
    blit(o.title ? '动作示范 · ' + o.title : '动作示范');
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(16, H - 16, W - 32, 3);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(16, H - 16, (W - 32) * ((t % 6) / 6), 3);
  }
  function drawTypist(now) {
    const T = S.typist, since = now - T.at, typing = since < 450;
    pixelBase('#1a1e29');
    p.fillStyle = '#5b4632'; p.fillRect(84, 62, 52, 3); p.fillRect(88, 65, 3, 13); p.fillRect(130, 65, 3, 13);   // 小桌
    p.fillStyle = '#9aa3b5'; p.fillRect(100, 60, 22, 2);                                                       // 键盘
    p.fillStyle = '#2b3245'; p.fillRect(110, 40, 18, 14); p.fillStyle = '#7f9cc9'; p.fillRect(112, 42, 14, 10); // 小屏幕
    p.fillStyle = '#3a3f4f'; p.fillRect(62, 64, 18, 3); p.fillRect(64, 67, 3, 11);                             // 凳子
    const tap = typing ? (T.keys % 2 ? 1 : 0) : 0;
    const one = typing && T.del && now - T.del < 450;
    const face = T.turnAt && now > T.turnAt ? (now - T.turnAt < 140 ? 'three' : 'front') : 'side';
    figure({ x: 72, y: 62, lean: 0.12, face,
      armL: [0.25, one ? 0.05 : 0.35 - tap * 0.25], armR: [0.45, one ? 0.6 + (Math.floor(now / 90) % 2) * 0.3 : 0.25 + tap * 0.25],
      legL: [0.15, Math.PI / 2], legR: null });
    blit('');
  }
  bus.on('attention:key', ({ key }) => {
    const T = S.typist;
    T.at = performance.now(); T.keys++;
    if (key === 'Backspace' || key === 'Delete') T.del = T.at;
    T.turnAt = 0;
  });

  // ---------------------------------------------------------------- 主循环
  function draw() {
    if (!WW.stage) return;
    if (!S.bound) { WW.stage.monitorScreen(cv, { fps: 12 }); S.bound = true; }
    if (doc.hidden) return;
    const now = performance.now();
    if (S.cur && now > S.cur.until) clear();
    const m = mode(), o = S.cur ? S.cur.opts : {};
    if (m === 'study') drawStudy(now);
    else if (m === 'saver') drawSaver(now, o);
    else if (m === 'dance') drawDance(o, now);
    else if (m === 'typist') drawTypist(now);
    else if (m === 'qbox') drawQbox(o, now);
    else if (m === 'mirror') drawMirror(o);
    else if (m === 'frame') drawFrame(o);
    else if (m === 'music') drawMusic(o);
    else if (m === 'text') drawText(o);
    if (m !== 'mirror' && WW.ui.live.mirror.isOn()) WW.ui.live.mirror.stop();
    WW.stage.monitorScreen(cv);
  }
  setInterval(draw, 100);

  // ---------------------------------------------------------------- 她在做的事
  // 点播的动作：做之前和做的时候，侧屏放这支动作的像素示范
  let dance = null;
  bus.on('action:start', (a) => { if (a.window || ['perk', 'command', 'mogents'].includes(a.source)) dance = show('dance', { title: a.zh }); });
  bus.on('order:absent', ({ title }) => { dance = show('dance', { title, ms: 9000 }); });
  bus.on('action:end', () => { if (dance) { clear(dance); dance = null; } });
  // 提问箱：她回答时，侧屏上是提问箱，正在回答的那一条高亮
  let box = null;
  bus.on('qbox:submit', ({ text }) => { box = show('qbox', { question: text, ms: 60000 }); });
  bus.on('story:qboxAnswered', ({ text }) => {
    if (!box || S.cur !== box) return;
    box.opts.answer = text; box.opts.answerAt = performance.now();
    box.until = performance.now() + [...text].length * 160 + 6000;
  });
  bus.on('music:track', (i) => { if (!S.cur && i?.title) show('music', { title: i.title, ms: 5000 }); });

  // 像素小人停手以后转过头来：先侧过一点，再正对镜头
  function typistTurn() { S.typist.turnAt = performance.now(); }
  WW.sidescreen = { show, clear, mode, typistTurn, canvas: () => cv };
})(window);
