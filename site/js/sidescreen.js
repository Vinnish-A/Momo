// 她的侧屏（WW.sidescreen）：她右手边那台显示器上放的东西，跟着她正在做的事走。
// 屏幕朝着她，直播机位从斜侧面看得见；画的就是这里的画布（monitorScreen）。
//
// 平时公屏和提问箱并排，回复时展开提问箱。
// 临时画面 show(mode, opts)，到 opts.ms 自己翻回底色：
//   dance   点播动作的像素小人示范（opts.title），动作做完前一直循环
//   typist  像素小人坐在小桌前，跟着玩家的按键打字（attention:key），停手后定住，再转头正对镜头
//   qbox    提问箱界面：opts.question 高亮，她的回复 opts.answer 一个字一个字出来
//   mirror  玩家此刻的页面；在私聊里就是那个私聊窗口，输入框里的字跟着玩家一起长
//   frame   一张停住的画面（opts.image：canvas / img）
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
  const S = { cur: null, bound: false, typist: { at: 0, del: 0, keys: 0, turnAt: 0 } };

  function flash() { WW.stage.monitorFlash(); }
  function show(mode, opts = {}) {
    S.cur = { mode, opts, at: performance.now(), until: opts.ms ? performance.now() + opts.ms : Infinity };
    flash();
    bus.emit('sidescreen:mode', { mode });
    return S.cur;
  }
  function clear(handle) {
    if (handle && S.cur !== handle) return;
    if (S.cur) { S.cur = null; flash(); bus.emit('sidescreen:mode', { mode: 'chat' }); }
  }
  function mode() { return S.cur ? S.cur.mode : 'chat'; }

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
  // 和直播间共用公屏、头像与已发布的问答。她看不到玩家的草稿或私聊。
  const ink = '#e5e8f1', muted = '#9eaac2', pink = '#ffabc2', mint = '#94d9cc';
  function tile(x, y, w, h, color, r = 6) {
    c.fillStyle = color; rr(x, y, w, h, r); c.fill();
  }
  function label(text, x, y, size, color, weight = 400) {
    c.fillStyle = color; c.font = `${weight} ${size}px ${FONT()}`; c.fillText(text, x, y);
  }
  function lines(text, width, size, limit = Infinity) {
    c.font = `${size}px ${FONT()}`;
    const out = [''];
    for (const ch of String(text).replace(/\s+/g, ' ')) {
      if (c.measureText(out.at(-1) + ch).width > width) {
        if (out.length === limit) {
          out[limit - 1] = [...out.at(-1)].slice(0, -1).join('') + '…';
          break;
        }
        out.push('');
      }
      out[out.length - 1] += ch;
    }
    return out;
  }
  function drawChat(w) {
    const t = WW.ui._.t;
    tile(6, 6, w, 388, '#202531');
    label(t('tabPublic'), 22, 35, 19, pink, 600);
    label(t('tabIntimacy'), 80, 34, 15, muted);
    tile(22, 44, 37, 3, pink);
    tile(16, 52, w - 20, 29, '#2e3545');
    label('●  ' + t('pinned'), 25, 72, 14, muted);
    let bottom = 337;
    const list = doc.querySelector('#chat .chat-list');
    for (let row = list.lastElementChild; row; row = row.previousElementSibling) {
      if (!row.classList.contains('msg')) continue;
      const name = row.querySelector('.m-name')?.textContent;
      const msg = row.querySelector('.m-text, .m-qbox, .cl-t, .m-fold')?.textContent || row.querySelector('.m-body').textContent;
      const text = lines(msg, w - (name ? 69 : 30), 16, 4);
      const y = bottom - text.length * 21 - (name ? 28 : 8);
      if (y < 86) break;
      const paid = row.classList.contains('is-sc');
      if (paid) tile(16, y, w - 20, bottom - y + 2, '#594452');
      if (name) {
        const av = row.querySelector('.m-av img');
        if (av?.naturalWidth) {
          c.save(); c.beginPath(); c.arc(37, y + 21, 15, 0, Math.PI * 2); c.clip();
          c.drawImage(av, 22, y + 6, 30, 30); c.restore();
        }
        label(lines(name, w - 69, 15, 1)[0], 62, y + 19, 15, paid ? '#ffda9f' : row.classList.contains('is-her') ? pink : mint, 600);
      }
      text.forEach((str, i) => label(str, name ? 62 : 22, y + (name ? 41 : 20) + 21 * i, 16, name ? ink : muted));
      bottom = y - 5;
    }
    tile(16, 347, w - 20, 37, '#31394c');
    label('☻   @', 26, 372, 18, muted);
    tile(w - 65, 351, 57, 29, '#975d77');
    label(t('send'), w - 52, 371, 15, ink);
  }
  function desktop(o, now) {
    const t = WW.ui._.t, active = !!o.question, split = active ? 215 : 370;
    c.fillStyle = '#11141d'; c.fillRect(0, 0, W, H);
    drawChat(split - 12);
    const x = split + 12, w = W - x - 18;
    tile(split, 6, W - split - 6, 388, '#242938');
    label('✉', x, 36, 23, pink);
    label(t('qboxTitle'), x + 31, 35, 19, ink, 600);
    let y = 54;
    if (active) {
      const question = lines(o.question, w - 24, 16, 10);
      const typed = o.answer ? [...o.answer].slice(0, Math.max(0, Math.floor((now - o.answerAt) / o.charMs))).join('') : '';
      const reply = lines(typed, w - 24, 16).slice(-Math.min(4, 12 - question.length));
      tile(x, y, w, 39 + question.length * 20, '#443646');
      label(t('qboxAnon'), x + 12, y + 21, 14, pink, 600);
      question.forEach((s, i) => label(s, x + 12, y + 45 + i * 20, 16, ink));
      y += 47 + question.length * 20;
      tile(x, y, w, reply.length * 20 + 50, '#323a4d');
      reply.forEach((s, i) => label(s, x + 12, y + 24 + i * 20, 16, ink));
      if (now < o.end && Math.floor(now / 500) % 2)
        tile(x + 13 + c.measureText(reply.at(-1)).width, y + 10 + (reply.length - 1) * 20, 2, 17, pink, 0);
      y += reply.length * 20 + 50;
      tile(x + w - 69, y - 33, 61, 26, '#975d77');
      label('回复', x + w - 54, y - 15, 15, ink);
      y += 7;
    }
    // 没有新提问时也留着回复栏，收件箱和聊天室各占一边。
    if (!active) {
      tile(x, 347, w, 37, '#31394c');
      tile(x + w - 62, 351, 57, 29, '#535369');
      label('回复', x + w - 49, 371, 15, muted);
    }
    const history = WW.ui.qbox.history();
    const bottom = active ? 387 : 340;
    if (y + 78 > bottom) return;
    label(t('qboxHistory') + '   ' + history.length, x + 2, y + 16, 14, muted);
    y += 28;
    for (const item of history) {
      if (active && item === history[0] && item.q === o.question && now >= o.end) continue;
      const q = lines(item.q || item.question, w - 46, 15, 3);
      const a = lines(item.a || item.answer, w - 46, 15, 3);
      const height = 22 + (q.length + a.length) * 20;
      if (y + height > bottom) break;
      tile(x, y, w, height, '#303748');
      label('Q', x + 10, y + 23, 15, pink, 600);
      q.forEach((s, i) => label(s, x + 34, y + 23 + i * 20, 15, ink));
      label('A', x + 10, y + 29 + q.length * 20, 15, mint, 600);
      a.forEach((s, i) => label(s, x + 34, y + 29 + (q.length + i) * 20, 15, '#c1cadd'));
      y += height + 8;
    }
  }
  function drawSaver(now, o = {}) {
    c.fillStyle = '#05070a'; c.fillRect(0, 0, W, H);
    const t = now / 1000, x = W / 2 + Math.sin(t * 0.13) * 170, y = H / 2 + Math.sin(t * 0.21 + 1) * 110;
    // 屏保上是番茄钟还剩多久；第 1031 天那场才写钟点（o.time）
    const left = Math.max(0, Math.ceil(((WW.director.pomo?.endsAt || 0) - Date.now()) / 1000));
    const hm = o.time || (left ? WW.clock.fmtDur(left) : '');
    c.fillStyle = 'rgba(120,140,170,.45)'; c.font = `300 44px ${FONT()}`; c.textAlign = 'center'; c.fillText(hm, x, y);
    c.textAlign = 'left';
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
    if (!WW.stage || WW.stage.buffering || WW.ui.live.isPaused()) return;
    if (!S.bound) { WW.stage.monitorScreen(cv, { fps: 12 }); S.bound = true; }
    if (doc.hidden) return;
    const now = performance.now();
    if (S.cur && now > S.cur.until) clear();
    if (S.cur?.mode === 'qbox' && !S.cur.opts.answer && !WW.ui.qbox.pending()) clear();
    const m = mode(), o = S.cur ? S.cur.opts : {};
    if (m === 'chat' || m === 'qbox') desktop(o, now);
    else if (m === 'saver') drawSaver(now, o);
    else if (m === 'dance') drawDance(o, now);
    else if (m === 'typist') drawTypist(now);
    else if (m === 'mirror') drawMirror(o);
    else if (m === 'frame') drawFrame(o);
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
  bus.on('qbox:submit', () => {
    const question = WW.director.st.qbox.waiting;
    if (question && (!S.cur || S.cur.mode === 'qbox')) show('qbox', { question, ms: 60000 });
  });
  bus.on('qbox:typing', ({ answer, left, typing }) => {
    if (S.cur && S.cur.mode !== 'qbox') return;
    const question = WW.director.st.qbox.writing.q;
    const end = performance.now() + left;
    const box = S.cur || show('qbox');
    box.opts = { question, answer, end, answerAt: end - typing, charMs: typing / [...answer].length };
    box.until = end + 6000;
  });

  // 回放只用开播时的公屏，不能截走直播期间的私聊镜像。
  let firstFrame;
  function snapshot() {
    if (!firstFrame) {
      desktop({}, performance.now());
      firstFrame = doc.createElement('canvas');
      firstFrame.width = W; firstFrame.height = H;
      firstFrame.getContext('2d').drawImage(cv, 0, 0);
    }
    return firstFrame;
  }

  // 像素小人停手以后转过头来：先侧过一点，再正对镜头
  function typistTurn() { S.typist.turnAt = performance.now(); }
  WW.sidescreen = { snapshot, show, clear, mode, typistTurn, canvas: () => cv };
})(window);
