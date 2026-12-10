// 页面之外的那几下：浏览器本身成了她看你的地方（docs/v5-plan-final.md §9、§18）。
// 只在页面里：不读剪贴板（只在从本页复制时改写）、不碰摄像头麦克风、不弹系统对话框、
// 不拦你走（没有 beforeunload，不劫持返回键），不读浏览器和电脑的任何东西，只用你自己填的名字。
//
// 剧情相关的一律发 WW.bus 事件（meta:*），导演决定怎么接。
// 从 director.wireMeta 搬过来的那几下默认反应（她打字、她看镜头、她的声音）照旧在这里，可以逐项关掉：
//   WW.meta.init(WW.director, { react: { returned: false } })   或   WW.meta.react.returned = false
// 切标签页那一套（标题、图标、离开 8 秒/40 秒的声音、通知、熄火）在 haunt.js。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.meta && WW.meta._v) return;            // 被加载了两次：第二次什么也不做
  const doc = root.document, nav = root.navigator || {};
  // 这里的时间都是时长和冷却：用单调时钟（系统校时不会让「你走了N秒」算错）
  const now = () => (root.performance && root.performance.now ? root.performance.now() : Date.now());
  const since = (t) => (t ? now() - t : Infinity);      // 0 = 从来没有过
  const rand = (a, b) => a + Math.random() * (b - a);
  // 对你做的事她要过一会儿才「注意到」：2.5–5 秒（她手上那句没打完，herSay 还会再等它打完）
  const notice = (a = 2500, b = 5000) => a + Math.random() * (b - a);
  const pick = (a) => (Array.isArray(a) ? (a.length ? a[Math.floor(Math.random() * a.length)] : null) : a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chars = (s) => [...String(s || '')].length;
  const emit = (e, p) => { try { WW.bus?.emit(e, p); } catch (err) { /* ignore */ } };
  const coarse = () => { try { return root.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };

  const M = {
    _v: 1, D: null, inited: false, after: false,
    // 默认反应开关（导演自己接了哪个，就把哪个关掉）
    react: { select: true, copy: true, shot: true, fullscreen: true, offline: true, twotabs: true, returned: true, blur: true, mouseleave: true, resize: true, volume: true },
    offline: false, blurred: false, idle: false, otherInput: '', peers: new Set(),
  };

  // ---------------------------------------------------------------- 状态
  const st = () => (M.D && M.D.st) || {};
  const stageN = () => +st().stage || 1;
  const nameOf = () => st().name || '';
  const climax = () => !!(WW.climax && WW.climax.running);
  const held = () => !!(M.D && (M.D.hold || M.D.calm));      // 安静段（D.calm）里也什么都不做
  const react = (k) => M.react[k] !== false;
  // 这一局只做一次的：记在进度里（刷新也算同一局）
  const said = (k) => !!(st().said && st().said['meta:' + k]);
  const mark = (k) => { const s = st(); if (!s.said) return; s.said['meta:' + k] = true; try { M.D.save?.(); } catch (e) { /* ignore */ } };
  const count = (k) => (st().said && +st().said['meta:' + k]) || 0;
  const bump = (k) => { const s = st(); if (!s.said) return 0; s.said['meta:' + k] = count(k) + 1; try { M.D.save?.(); } catch (e) { /* ignore */ } return s.said['meta:' + k]; };
  // 她下播以后不在房间里，不打字（21:00–21:30 回来开播的那半小时除外）
  // 直播结束了（下播卡 / 未开播 / 第五段起 / 高潮演完 / 余波 / 回访）：她不在，什么都不做
  const offAir = () => {
    const s = st();
    return !M.D || !!s.ended || stageN() >= 5 || !!M.after || !!(WW.haunt && WW.haunt.after) ||
      !!(WW.climax && (WW.climax.done || WW.climax.running)) || !!(doc.documentElement && doc.documentElement.classList.contains('off-air'));
  };
  const herLive = () => { if (!st().ended) return true; const d = new Date(); return d.getHours() === 21 && d.getMinutes() < 30; };
  const usable = (t) => (M.D && M.D.usableLine ? M.D.usableLine(t) : chars(t) >= 2);
  const inField = (n) => !!(n && (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.isContentEditable));

  // 文案：先看 data/her.json 的 meta，没有就用这里的
  function line(k, def) { const m = (M.D && M.D.data && M.D.data.her && M.D.data.her.meta) || {}; const v = m[k]; return v == null || v === '' ? def : v; }
  // 活人说时长是估的，不报秒数（用户：「你走了 n 秒」像 traceback）。句子是固定的几句，可以提前生成语音
  function approxAway(sec) {
    const s = +sec || 0;
    if (s < 40) return '刚去哪了';
    if (s < 80) return '你走了快一分钟';
    if (s < 150) return '你走了两分钟';
    if (s < 330) return '你走了好几分钟';
    return '你走了好久';
  }
  M.approxAway = approxAway;
  function fill(t, x = {}) { return String(t || '').replace(/\{sec\}/g, String(x.sec != null ? x.sec : '')).replace(/\{name\}|\{名字\}/g, nameOf()); }

  // ---------------------------------------------------------------- 她的几个动作（都可能不存在）
  const gaze = (t, o) => { try { WW.stage?.gaze?.(t, o); } catch (e) { /* ignore */ } };
  function stare(ms) {
    const D = M.D;
    setTimeout(captureStare, 1300);
    if (D && D.stare && !D.herStaring) { try { D.stare(2, ms); return; } catch (e) { /* ignore */ } }
    gaze('camera', { hold: ms, blink: false });
  }
  const voiceClip = (k, o = {}) => { try { return WW.voice?.clip?.(`./audio/voice/${k}.mp3`, o) || Promise.resolve(false); } catch (e) { return Promise.resolve(false); } };
  // 她打一句（原话，不走模仿）；手上那句没打完就等一等
  // o.anyway：导演的安静段（D.calm）里也打（截图的反应：是你先动的手）
  async function herSay(text, o = {}) {
    if (!text || !WW.chat || !WW.chat.herType || !herLive() || !nameOf()) return null;
    for (let i = 0; i < 14 && WW.chat.busy; i++) await sleep(700);
    const any = !!o.anyway; o = Object.assign({}, o); delete o.anyway;
    if (climax() || (any ? !!(M.D && M.D.hold) : held()) || doc.hidden) return null;
    return WW.chat.herType(text, Object.assign({ raw: true }, o));
  }
  function viewerSay(user, text) {
    const C = WW.chat;
    if (!C || !C.viewerSays || !text || (C.silent && C.silent.has && C.silent.has(user))) return null;
    return C.viewerSays(user, text);
  }
  // 几个老观众里还在说话的第一个
  function regular(users, text) {
    const C = WW.chat, u = users.find((x) => !(C && C.silent && C.silent.has && C.silent.has(x)));
    return u ? viewerSay(u, text) : null;
  }
  const setN = (k, v) => { const s = st(); if (!s.said) return; s.said['meta:' + k] = v; try { M.D.save?.(); } catch (e) { /* ignore */ } };
  // 她这几秒在盯人：导演的拍子先等等
  function lockStare(ms) {
    const D = M.D; if (!D) return;
    D.herStaring = true; M.lockUntil = now() + ms;
    clearTimeout(M.lockT); M.lockT = setTimeout(() => { if (now() >= M.lockUntil - 50) D.herStaring = false; }, ms);
  }
  // 第一次听见她声音（导演那一拍：麦克风「不小心」开了）之前，她只打字；之后哪一段都可以出声
  const micOn = () => !!(st().said && st().said.mic);
  // 慢慢、小幅地低回去写字
  function settle(ms = 2800) {
    const S = WW.stage;
    try { if (S && S.headTo) S.headTo('desk', { ms, hold: ms + 400 }); else gaze('desk'); } catch (e) { /* ignore */ }
  }
  // 她已经在看你了：这一帧就到位（不是转过来），盯 ms，然后慢慢低回去。不做一两秒的「看一眼」——那一下转头很滑稽
  function snapStare(ms = 8000) {
    const S = WW.stage; if (!S) return;
    gaze('camera', { hold: ms, blink: false, snap: true });
    try { if (S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (e) { /* ignore */ }
    lockStare(ms + 300);
    setTimeout(captureStare, 700);
    clearTimeout(M.settleT); M.settleT = setTimeout(() => { if (!M.blurred) settle(); }, ms);
  }

  // ---------------------------------------------------------------- 截图那几句：一定出声
  // 哪一段都出声。第一次开麦那一拍之前：她的麦自己亮起来说这一句又灭掉（第一次有个老观众打「？她开麦了」，没人接）。
  // 走直播声道的句子麦亮着；贴耳 / 身后的句子之后不亮（麦是静音的，你却听见她）。放不出声音就换一下贴近的呼吸或撕裂声。
  const audioOk = () => { const A = WW.audio; return !!(A && A.started && (!A.ctx || A.ctx.state === 'running')); };
  function shotCue() {
    const A = WW.audio;
    try {
      if (A && A.started) {
        if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => null);
        if (Math.random() < 0.5 && A.glitch) { A.glitch('tear', 300); WW.stage?.glitch?.('tear', 300); }
        else A.sent?.({ enter: false, side: Math.random() < 0.5 ? 'left' : 'right', gain: 1 });
      } else WW.stage?.glitch?.('tear', 300);          // 进来时没开声音：只能让画面撕一下
    } catch (e) { /* ignore */ }
    emit('meta:shotcue', { audio: !!(A && A.started) });
  }
  function shotBreath() {
    if (!audioOk()) return shotCue();
    try { WW.audio.sent({ enter: false, side: Math.random() < 0.5 ? 'left' : 'right', gain: 1 }); } catch (e) { /* ignore */ }
  }
  async function shotVoice(kind, key, o = {}) {
    if (offAir()) return false;
    if (!audioOk() || !WW.voice) { shotCue(); return false; }
    const ghost = !micOn();
    const opts = Object.assign({}, o, ghost || !(o.close || o.behind) ? { mic: true } : {});
    if (ghost && !said('ghostmic')) {
      mark('ghostmic');
      setTimeout(() => { if (!offAir()) regular(['小满', '芝士焗饭'], line('ghostmic', '？她开麦了')); }, rand(1700, 2500));
    }
    emit('meta:shotvoice', { key, ghost });
    try {
      const p = kind === 'line' ? WW.voice.line?.(key, opts) : WW.voice.clip?.(`./audio/voice/${key}.mp3`, opts);
      if (!p) { shotCue(); return false; }
      await p;
      return true;
    } catch (e) { shotCue(); return false; }
  }

  // ---------------------------------------------------------------- 三把火：灭一朵
  // 先用小游戏那套（WW.games.flames.out），没有就用界面的 ui.flames。发 meta:flame {reason, count}
  M.flameOut = function (reason = '') {
    if (held() || climax()) return null;
    let was = null, n = null;
    const G = WW.games && WW.games.flames;
    if (G && G.out) { was = G.count; if (was > 0) n = G.out(reason); }
    else if (WW.ui && WW.ui.flames && WW.ui.flames.set) { was = WW.ui.flames.get(); if (was > 0) n = WW.ui.flames.set(was - 1); }
    if (n == null) return null;
    emit('meta:flame', { reason, count: n, was });
    return n;
  };

  // ---------------------------------------------------------------- 震动（只给触屏；「减少闪烁」开着就不震）
  M.buzz = function (pattern = 30) {
    if (WW.safeMode || !coarse() || typeof nav.vibrate !== 'function') return false;
    try { return !!nav.vibrate(pattern); } catch (e) { return false; }
  };

  // ---------------------------------------------------------------- 铅笔眼睛（§8.4：铅笔画的眼睛，瞳孔里写着 17）
  // 给标签页图标和系统媒体面板用。有 img/ui/sigil.png 就用那张（闭眼是把它压扁成一条缝），没有就在 canvas 上画。
  const sigilCache = new Map();
  let sigilImg = null;     // 加载成功的 sigil.png
  function seeded(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function drawSigil(g, S, closed) {
    const u = S / 64, r = seeded(closed ? 1031 : 17);
    // 纸
    const rr = 13 * u;
    g.beginPath(); g.moveTo(rr, 0); g.arcTo(S, 0, S, S, rr); g.arcTo(S, S, 0, S, rr); g.arcTo(0, S, 0, 0, rr); g.arcTo(0, 0, S, 0, rr); g.closePath();
    g.fillStyle = '#eee8dc'; g.fill();
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(80,70,60,${(r() * 0.07).toFixed(3)})`; g.fillRect(r() * S, r() * S, u, u); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lead = (a) => `rgba(46,46,52,${a.toFixed(3)})`;
    // 铅笔线：同一条线描两三遍，每遍手抖一点
    const stroke = (pts, w, a, passes = 2) => {
      for (let p = 0; p < passes; p++) {
        g.beginPath();
        pts.forEach(([x, y], i) => { const jx = (r() - 0.5) * 1.3, jy = (r() - 0.5) * 1.3; if (i) g.lineTo((x + jx) * u, (y + jy) * u); else g.moveTo((x + jx) * u, (y + jy) * u); });
        g.strokeStyle = lead(a * (0.7 + r() * 0.3)); g.lineWidth = w * u * (0.8 + r() * 0.4); g.stroke();
      }
    };
    const curve = (x0, y0, cx, cy, x1, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; return [a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1]; });
    const lashes = (pts, dir) => { for (const t of [0.22, 0.34, 0.46, 0.58, 0.7, 0.8]) { const [x, y] = pts[Math.round(t * (pts.length - 1))]; const dx = (t - 0.5) * 7; stroke([[x, y], [x + dx, y + dir * (4.5 + r() * 1.5)]], 1.5, 0.75, 1); } };
    if (closed) {
      const lid = curve(6, 30, 32, 47, 58, 30);
      stroke(lid, 2.8, 0.92, 3);
      lashes(lid, 1);
      return;
    }
    const up = curve(5, 33, 32, 5, 59, 31);
    stroke(up, 2.7, 0.92, 3);
    stroke(curve(6, 34, 32, 57, 58, 32), 2.2, 0.82, 2);
    lashes(up, -1);
    // 虹膜：一圈 + 斜着排线
    const ring = Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return [32 + Math.cos(a) * 12, 32.5 + Math.sin(a) * 12]; });
    stroke(ring, 1.8, 0.85, 2);
    g.save(); g.beginPath(); g.arc(32 * u, 32.5 * u, 11.6 * u, 0, Math.PI * 2); g.clip();
    for (let k = -16; k < 16; k += 2.6) stroke([[32 + k - 12, 44.5], [32 + k + 12, 20.5]], 0.9, 0.32, 1);
    g.restore();
    // 瞳孔：涂黑，里面留白写着 17
    g.beginPath(); g.arc(32 * u, 32.5 * u, 7.4 * u, 0, Math.PI * 2); g.fillStyle = lead(0.94); g.fill();
    g.fillStyle = '#eee8dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(8.4 * u)}px "Segoe Print","Bradley Hand","Comic Sans MS","Kaiti SC","KaiTi",cursive,sans-serif`;
    g.fillText('17', 32 * u, 33 * u);
  }
  M.sigil = function (size = 64, o = {}) {
    const key = size + (o.closed ? 'c' : 'o') + (sigilImg ? 'p' : 'd');
    if (sigilCache.has(key)) return sigilCache.get(key);
    let url = null;
    try {
      const c = doc.createElement('canvas'); c.width = c.height = size;
      const g = c.getContext('2d');
      if (sigilImg) {
        if (o.closed) { const h = size * 0.12; g.drawImage(sigilImg, 0, (size - h) / 2 + size * 0.04, size, h); }
        else g.drawImage(sigilImg, 0, 0, size, size);
      } else drawSigil(g, size, !!o.closed);
      url = c.toDataURL('image/png');
    } catch (e) { url = null; }
    if (url) sigilCache.set(key, url);
    return url;
  };
  function loadSigilPng() {
    const im = new Image();
    im.onload = () => { sigilImg = im; sigilCache.clear(); mediaMeta(true); };
    im.onerror = () => {};
    im.src = './img/ui/sigil.png';
  }

  // ---------------------------------------------------------------- 系统通知
  // 只在你点过「允许」之后。直播里每局最多 2 条（第三段起、标签页在后台）；余波 21:00 那条另算（o.after）。
  // 发不了系统通知（http 站点不是安全上下文 / 浏览器没有 / 没允许）：改成页面里的一张卡片（WW.ui.inpageNotify）。
  // 你不在时它排着队，回来时已经在那儿了，时间写的是它"到"的那一刻。条数限制两种一起算。
  let notifIcon = './img/ui/av-her.svg';
  function rasterIcon() {          // 有的系统通知不认 SVG 图标：先画成 PNG
    const im = new Image();
    im.onload = () => { try { const c = doc.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(im, 0, 0, 128, 128); notifIcon = c.toDataURL('image/png'); } catch (e) { /* ignore */ } };
    im.src = './img/ui/av-her.svg';
  }
  M.notifyState = () => { try { return 'Notification' in root ? root.Notification.permission : 'unsupported'; } catch (e) { return 'unsupported'; } };
  M.sysNotify = () => root.isSecureContext !== false && M.notifyState() === 'granted';
  function sysNotify(body, o) {
    if (!M.sysNotify()) return false;
    try {
      const n = new root.Notification(o.title || '雾雾的自习室', { body, icon: notifIcon, tag: o.tag || 'ww5', silent: false });
      n.onclick = () => { try { root.focus(); n.close(); } catch (e) { /* ignore */ } };
      return true;
    } catch (e) { return false; }     // 安卓 Chrome 只能用 service worker 发：改用页面里的卡片
  }
  function inpageNotify(body, o) {
    const f = WW.ui && WW.ui.inpageNotify;
    if (typeof f !== 'function') return false;
    const text = o.text || String(body).replace(/^雾雾[：:]\s*/, '');     // 卡片上已经写了是她发的
    let card = null;
    const onClick = () => {
      try { card && card.close && card.close(); } catch (e) { /* ignore */ }
      emit('meta:notifyclick', { text, after: !!o.after });
    };
    try { card = f({ from: o.from || '雾雾', avatar: o.avatar || './img/ui/av-her.svg', text, kind: o.kind || 'dm', at: Date.now(), ms: o.ms || 9000, onClick }); } catch (e) { return false; }
    return true;
  }
  M.notify = function (body, o = {}) {
    if (!body) return false;
    if (!o.after) {
      if (stageN() < 3 || !doc.hidden || held() || climax()) return false;
      if (count('notifN') >= 2 || since(M.notifAt) < 90000) return false;
    }
    const how = sysNotify(body, o) ? 'system' : inpageNotify(body, o) ? 'inpage' : null;
    if (!how) return false;
    M.notifAt = now();
    const k = o.after ? 0 : bump('notifN');
    try { WW.stage?.phoneLight?.(); } catch (e) { /* ignore */ }   // 她桌上的手机亮了一下
    emit('meta:notified', { body, n: k, after: !!o.after, how });
    return true;
  };

  // ---------------------------------------------------------------- 系统媒体面板（第三段起）
  function mediaMeta(force) {
    if (!('mediaSession' in nav) || typeof root.MediaMetadata !== 'function') return;
    if (stageN() < 3 && !st().ended) return;
    if (M.mediaSet && !force) return;
    const art = sigilImg
      ? [{ src: './img/ui/sigil.png', sizes: `${sigilImg.naturalWidth}x${sigilImg.naturalHeight}`, type: 'image/png' }]
      : [96, 256, 512].map((s) => ({ src: M.sigil(s), sizes: `${s}x${s}`, type: 'image/png' })).filter((a) => a.src);
    try { nav.mediaSession.metadata = new root.MediaMetadata({ title: '你还在听吗', artist: '雾雾的自习室', album: '', artwork: art }); M.mediaSet = true; } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- 控制台（开发者工具）：只说一次，不做检测
  function consoleHello() {
    const art = [
      '            .-~~~~~~~~~-.',
      '        .-~   .-----.   ~-.',
      '      .~     /  ___  \\     ~.',
      '     <      |  ( 17 ) |      >',
      '      `~.    \\  ~~~  /    .~`',
      '         `~-. `-----` .-~`',
      '             `~~~~~~~`',
    ].join('\n');
    try {
      console.log('%c' + art + '\n\n%c你在看什么',
        'font-family:ui-monospace,Consolas,monospace;font-size:12px;line-height:1.2;color:#77767c',
        'font-size:20px;line-height:2;color:#b0566a;letter-spacing:3px;font-family:"PingFang SC","Microsoft YaHei",sans-serif');
    } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- 选中文字（第三段起）
  let selT = 0, lastSel = '';
  function onSelChange() { clearTimeout(selT); selT = setTimeout(onSelect, 1200); }
  function onSelect() {
    const sel = root.getSelection ? root.getSelection() : null;
    const t = String(sel || '').trim().replace(/\s+/g, ' ');
    if (!t) { lastSel = ''; return; }
    if (t === lastSel || stageN() < 3 || climax() || inField(doc.activeElement)) return;
    lastSel = t;
    const elOf = (n) => (n && (n.nodeType === 1 ? n : n.parentElement)) || null;
    const hid = [sel.anchorNode, sel.focusNode].some((n) => { const e = elOf(n); return !!(e && e.closest && e.closest('.hid-text')); });
    emit('meta:select', { text: t.slice(0, 200), hidden: hid, stage: stageN() });
    if (react('select')) reactSelect(t);
  }
  // 第一次：「你在看这个？」；第二次：把你选中的那句打出来。一局最多两次
  function reactSelect(t) {
    if (stageN() >= 5 || count('selN') >= 2 || held() || (WW.chat && WW.chat.busy)) return;
    if (chars(t) < 2 || chars(t) > 24 || !usable(t)) return;
    const n = bump('selN');
    setTimeout(() => herSay(n === 1 ? line('selection', '你在看这个？') : t, { glance: false }), notice(1500, 3800));   // 选中后已经停了 1.2 秒
  }

  // ---------------------------------------------------------------- 复制（第三段起；只改从本页复制走的）
  // 第一次、第二次：剪贴板里是「我在。」（第四段「{名字}，我在。」），她不动——粘出来的时候你才知道；
  // 第三次起：「{名字}，你要贴给谁看」（第四段「{名字}，你复制的我都看见了」），她打一句「你要贴到哪里」（只一次）
  function onCopy(e) {
    try { if (WW.yinqi && WW.yinqi.onCopy && WW.yinqi.onCopy(e)) return; } catch (err) { /* ignore */ }   // 复制本站地址：转发符（js/yinqi.js）
    if (stageN() < 3 || held()) return;
    if (inField(doc.activeElement) || inField(e.target)) return;        // 你自己输入框里的字不动
    const orig = String(root.getSelection ? root.getSelection() : '');
    if (!orig.trim()) return;
    const n = count('copyN') + 1, nm = nameOf(), s4 = stageN() >= 4;
    const out = n >= 3 && nm ? (s4 ? `${nm}，你复制的我都看见了` : `${nm}，你要贴给谁看`) : s4 && nm ? `${nm}，你要贴给谁看` : '别抄这个';
    try { e.clipboardData.setData('text/plain', out); e.preventDefault(); } catch (err) { return; }
    bump('copyN');
    emit('meta:copy', { text: orig.slice(0, 200), out, n, stage: stageN() });
    if (!react('copy') || climax() || stageN() >= 5) return;
    if (n >= 3 && !said('copyTyped')) { mark('copyTyped'); setTimeout(() => herSay(line('copy3', '你要贴到哪里'), { glance: false }), notice()); }
  }

  // ---------------------------------------------------------------- 截图键（全程）：一张比一张近
  // PrintScreen（Windows 上通常只有 keyup）；Win+Shift+S（S 多半被系统吞掉：看 Win+Shift 按下后窗口马上失焦）；⌘⇧3/4/5
  // 张数记在进度里（st.shots，刷新也算同一局）。2 秒内的算同一张（keydown + keyup、组合键 + 失焦）。
  // 用户（2026-12-09）：「连按八次只有第八次有动静」——反应都演在截图工具盖着页面的时候了。所以：
  //   每一级都等你回到页面（窗口在前台、标签页看得见）以后，再过 1.5–2.5 秒才开始（第四级除外：抢在系统截图之前）；
  //   上一级还没演完又按了一张：记下来，这一级演完马上接下一级（只记一张）；再多按的：她停笔，头一下子转到镜头上 3 秒，
  //   同一帧笔声断掉、房间死寂（看得见的一小下）。
  //   安静段（D.calm）和「在吗」前面那几级（只是弹幕在催）里照样有反应；「在吗」刷屏 / 弹窗 / 盯人那几级：记下来，等它过去。
  // 发 meta:shot {n, step, mode: step|queue|snap|count}；排队的那一级真开始时发 meta:shotstep {n, step}
  // 观众看不见你按了截图键：只有她有反应。一句话只走一个声道（她说了就不再打；放不出声音或者你把声音关了，就打出来）。
  //   1 「别拍。」（她的麦）
  //   2 停笔，「别拍。」，然后不眨眼地盯着镜头 8 秒，一声不出
  //   3 贴着耳朵「{名字}，别拍了。」；她打「你拍了三张了」（真实张数）
  //   4 抢在系统截图之前：Win+Shift / ⌘+Shift 一按下，一张倒挂的脸从画面顶上垂下来（S.hangFace，硬切进来；没有就是凑到镜头前），
  //     截下来的就是这一帧；同一帧房间死寂。你回来以后它还挂一下，硬切回她在写字，像什么都没发生；过一会儿她打「好看吗」
  //     （PrintScreen 松开时已经截完了：等你切回页面的那一刻再挂下来一下）
  //   5 画面被盖住，「主播暂时隐藏了画面」12 秒，只剩她贴着你的呼吸；揭开是空椅子，弹幕「她不让拍了」
  //   6 身后贴耳一句「{名字}……删掉。」
  //   7 最后一次警告：她已经在盯着你，打「……」
  //   8 她发疯：捶屏幕、脸坏掉、闪、自然声夹着机械声「去死吧」，屏幕裂开，硬切黑屏，移出直播间（rage()）
  //   被移出以后再回来：导演把这一局清空了（只留 st.shotKicked），从第一级重新走；回来后的第一张，你从截图里回来时
  //   她已经在盯着你，打「你又拍」，然后才是这一级本来的反应
  // 只计数、不出声的只有：高潮、小游戏进行中（她在游戏里，看一眼会坏了规则）、下播以后、安全暂停（D.hold）。
  let comboAt = 0, lastShot = 0, armed = null, hcOn = false, winOut = false, zLvl = -1, pend = null;
  M.shotBusyUntil = 0;
  const ZH = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
  const zhNum = (n) => (n >= 0 && n <= 10 ? ZH[n] : String(n));
  const zaimaOn = () => !!(M.D && M.D.zaimaOn);     // 导演的「在吗」升级正在进行
  const zaimaLoud = () => zaimaOn() && zLvl >= 2;   // 刷屏、弹窗、盯人、踢人那几级（前面几级只是弹幕在催）
  const shotMute = () => !react('shot') || offAir() || climax() || !!(WW.games && WW.games.running) || !!(M.D && (M.D.gameOn || M.D.hold));
  // 这一级现在能开始吗（上一级演完了、遮挡卡和空椅子都过去了、「在吗」没在刷屏 / 弹窗 / 盯人）
  const shotFree = (step) => now() >= M.shotBusyUntil && !RG.on && !hcOn && !M.herHidden && !zaimaLoud();
  const shotReady = () => !shotMute() && !pend && shotFree(nextStep());
  const busy = (ms) => { M.shotBusyUntil = Math.max(M.shotBusyUntil, now() + ms); };   // rage() 用
  // 你不在看这个页面：截图工具盖着（窗口失焦）或者切走了
  const away = () => doc.hidden || (winOut && !(doc.hasFocus && doc.hasFocus()));
  // 等你回到页面，再过 lead 毫秒（中途又走了就重新等）。Win+Shift+S 的失焦要晚几十毫秒才来：先等一下再看
  async function backFor(lead) {
    await sleep(250);
    for (;;) {
      while (away()) await sleep(120);
      await sleep(lead);
      if (!away()) return;
      lead = Math.min(lead, 400);                     // 你回来过、没等她反应又去截了：下次一回来就开始
    }
  }
  // 你把声音关了 / 声音没开：说的那句要打出来
  const quiet = () => !audioOk() || vol <= 0.05;
  // 不分段：1…8，第八级就是发疯（被移出以后导演清空这一局，从第一级重新走）
  const nextStep = () => Math.min(count('shotStep') + 1, 8);   // 用户定的：不分段，第一段也能一路截到第八级发疯
  // 每一级从开始演到演完大概多久（这段时间里再按，就排到它后面）
  const SHOT_MS = [0, 3500, 9000, 6500, 7500, 19500, 4500, 9000, 30000];
  M.shots = () => +st().shots || 0;
  function onShot(kind) {
    if (RG.on) return;                            // 她已经在捶屏幕了
    if (since(lastShot) < 2000) return;          // 同一张：keydown 和 keyup、组合键和随后的失焦
    lastShot = now();
    if (offAir()) {                              // 下播以后：只悄悄记一张，不出声、不看、不盖卡、不打字
      disarm();
      if (M.D && M.D.st) { M.D.st.shots = (+M.D.st.shots || 0) + 1; try { M.D.save?.(); } catch (e) { /* ignore */ } }
      emit('meta:shot', { n: M.shots(), step: 0, mode: 'count', key: kind, stage: stageN(), off: true });
      return;
    }
    const s = st(); s.shots = (+s.shots || 0) + 1;
    try { M.D?.save?.(); } catch (e) { /* ignore */ }
    const n = s.shots;
    const mode = shotMute() ? 'count' : !pend && shotFree(nextStep()) ? 'step' : !pend ? 'queue' : 'snap';
    const step = mode === 'step' ? nextStep() : 0;
    if (step) setN('shotStep', step);
    emit('meta:shot', { n, step, mode, key: kind, stage: stageN() });
    if (step) { reactShot(step, n, kind); return; }
    disarm();
    if (mode === 'queue') { pend = { n, kind }; pump(); }
    else if (mode === 'snap') snapShot();
  }
  // 排着的那一张：上一级一演完就接
  function pump() {
    clearTimeout(M.pumpT);
    if (!pend) return;
    if (shotMute()) { pend = null; return; }
    if (!shotFree(nextStep())) { M.pumpT = setTimeout(pump, 300); return; }
    const p = pend; pend = null;
    const step = nextStep(); setN('shotStep', step);
    emit('meta:shotstep', { n: p.n, step, key: p.kind, stage: stageN() });
    reactShot(step, p.n, p.kind, true);
  }
  // 再多按的那一张：她停笔，头一下子转到镜头上 3 秒，同一帧笔声断掉、房间死寂；声音回来的那一帧她低回去
  // 遮挡卡上 / 椅子空着：贴着你的一口气。她正在发疯 / 脸挂在画面上：那就是反应，不加
  // 排着的那一级还没开始（你一直在截）：先让它开始，这一下跟在后面
  function snapShot() {
    (async () => { for (let i = 0; i < 40 && M.shotBusyUntil === Infinity; i++) await sleep(250); })().then(() => backFor(rand(600, 1000))).then(() => {
      if (offAir() || RG.on || M.hangOn) return;
      if (hcOn || M.herHidden) { try { WW.audio?.sent?.({ enter: false, side: Math.random() < 0.5 ? 'left' : 'right', gain: 1 }); } catch (e) { /* ignore */ } emit('meta:shotsnap', { kind: 'breath' }); return; }
      const staring = now() < (M.lockUntil || 0) - 500;      // 她本来就在盯着你：只是房间一下子死寂
      const tok = hush();
      penHush(3000);
      if (!staring) {
        gaze('camera', { hold: 3000, blink: false, snap: true });
        try { const S = WW.stage; if (S && S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (e) { /* ignore */ }
        lockStare(3300);
      }
      emit('meta:shotsnap', { kind: staring ? 'hush' : 'snap' });
      setTimeout(() => { unhush(tok); if (!staring && !M.blurred && now() >= (M.lockUntil || 0) - 50) settle(1800); }, staring ? 2000 : 3000);
    });
  }
  // 笔声停 ms 毫秒（她手上还在写，声音没了），然后下一笔自己回来
  function penHush(ms = 3000) {
    const A = WW.audio, S = WW.stage;
    if (!A || !A.pen) return;
    M.penHushUntil = now() + ms;
    try { A.pen(false); } catch (e) { /* ignore */ }
    if (!M.penHushOn && S && S.on) {
      M.penHushOn = true;
      S.on('pen', (p) => { if (now() < M.penHushUntil && (p && typeof p === 'object' ? p.on : p)) { try { A.pen(false); } catch (e) { /* ignore */ } } });
    }
    emit('meta:penhush', { ms });
  }
  // 第四级：Win+Shift / ⌘+Shift 刚按下、系统还没截的时候，就把她的脸放到画面里（这一帧立刻画出来）
  // 有 S.hangFace：倒挂的脸从画面顶上硬切进来，同一帧房间死寂（A.cut('silence')），切回去的那一帧声音回来。
  // 没有：她凑到镜头前，直播流卡一下（断续 + 嗡），房间死寂（WW.fx.hush）
  const hush = (o) => { try { return WW.fx?.hush?.(o) || 0; } catch (e) { return 0; } };
  const unhush = (tok) => { try { WW.fx?.unhush?.(tok); } catch (e) { /* ignore */ } };
  const canHang = () => !!(WW.stage && typeof WW.stage.hangFace === 'function');
  function hang(on) {
    const S = WW.stage, A = WW.audio;
    if (!!on === !!M.hangOn) return;
    M.hangOn = !!on;
    try { const p = S.hangFace(!!on, on ? { hold: 30000 } : {}); if (on && p && p.then) p.then(() => { if (M.hangOn) hang(false); }, () => null); } catch (e) { /* ignore */ }
    if (on) { try { if (A && A.cut) { A.cut('silence'); M.hangCut = true; } } catch (e) { /* ignore */ } }
    else if (M.hangCut) {
      M.hangCut = false;
      try { const c = A.state?.()?.cut; if (!c || c === 'silence') A.cut('restore'); } catch (e) { /* ignore */ }
    }
    emit('meta:hangface', { on: !!on });
  }
  function snapFace() {
    const S = WW.stage; if (!S) return;
    if (!M.faceHush) M.faceHush = hush({ stall: 110 });
    try { S.leanIn?.(true, { amount: 'close' }); } catch (e) { /* ignore */ }
    gaze('camera', { hold: 12000, blink: false });
    try { if (S.step) for (let i = 0; i < 10; i++) S.step(0.12); } catch (e) { /* ignore */ }
  }
  function arm() {
    if (offAir()) return;
    if (armed || !shotReady() || nextStep() !== 4 || !WW.stage) return;
    const hg = canHang();
    if (!hg && !WW.stage.leanIn) return;
    armed = { at: now(), used: false, t: 0, hang: hg };
    if (hg) hang(true); else snapFace();
    lockStare(1800);
    armed.t = setTimeout(() => { if (armed && !armed.used) disarm(); }, 1700);     // 不是截图：她坐回去
  }
  function disarm() {
    if (!armed || armed.used) return;
    clearTimeout(armed.t);
    const hg = armed.hang; armed = null;
    if (hg) { hang(false); return; }
    try { WW.stage?.leanIn?.(false); } catch (e) { /* ignore */ }
    unhush(M.faceHush); M.faceHush = 0;
    gaze('desk');
  }
  // 她要等你回到页面才开始：回来以后 1.5–2.5 秒（第四级除外：那一级就是抢在系统截图之前）
  // late = 这一级是排队排上来的（截图早就截完了）
  async function reactShot(step, n, kind, late = false) {
    if (offAir()) return;
    if (step >= 5) prepRage();
    if (step === 4) return shotFace(kind, late);
    M.shotBusyUntil = Infinity;                       // 等你回来的这段也算在演
    const back = reEntry();                            // 被移出以后回来的第一张：你从截图里回来时她已经在盯着你
    if (back) {
      gaze('camera', { hold: 600000, blink: false, snap: true });
      try { const S = WW.stage; if (S && S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (e) { /* ignore */ }
      lockStare(600000);
    }
    await backFor(back ? 200 : rand(1500, 2500));
    if (offAir()) { M.shotBusyUntil = 0; return; }
    M.shotBusyUntil = now() + SHOT_MS[step] + (back ? 6000 : 0);
    if (back) {                                     // 「你又拍」，盯着你；过一会儿才是这一级本来的反应
      setN('shotBack', +st().shotKicked || 0);
      herSay(line('shotback', '你又拍'), { glance: false, anyway: true });
      clearTimeout(M.settleT); M.settleT = setTimeout(() => { lockStare(1200); if (!M.blurred) settle(); }, 9000);
      await sleep(3600); if (offAir()) return;
    }
    if (step === 1) {
      const ok = await shotVoice('clip', 'dont_shoot');
      if ((!ok || quiet()) && !offAir()) herSay(line('printscreen', '别拍'), { glance: false, anyway: true });   // 「别拍了好不好呀。」放不出来 / 你听不见才打字
      return;
    }
    if (step === 2) {
      stare(8000);                                  // 停笔，不眨眼
      await sleep(500); if (offAir()) return;
      const ok = await shotVoice('clip', 'dont_shoot');
      if (!ok || quiet()) setTimeout(() => herSay(line('shot2', '说了别拍'), { glance: false, anyway: true }), ok ? 6800 : 7800);   // 说完就 8 秒一声不出
      return;
    }
    if (step === 3) {
      shotVoice('line', 'noshot', { close: true }).then((ok) => {      // 「{名字}，别拍了好不好呀。」
        if ((!ok || quiet()) && !offAir() && nameOf()) herSay(`${nameOf()} 别拍了`, { glance: false, anyway: true });
      });
      setTimeout(() => { if (!offAir()) herSay(`你拍了${zhNum(n)}张了`, { glance: false, anyway: true }); }, 3600);
      return;
    }
    if (step === 5) return hideScreen();
    if (step === 6) {
      const ok = await shotVoice('line', 'delshot', { behind: true, close: true });   // 「{名字}……把它删掉吧。」
      if ((!ok || quiet()) && !offAir() && !back) herSay('删掉。', { glance: false, anyway: true });
      return;
    }
    if (step === 7) {                               // 最后一次警告：她已经在盯着你，同一帧房间死寂；打完「……」声音回来
      snapStare(8000);
      const tok = hush();
      setTimeout(() => { if (!offAir()) herSay('……', { glance: false, anyway: true }); }, 1400);
      setTimeout(() => unhush(tok), 3200);
      return;
    }
    if (step === 8) { M.shotBusyUntil = 0; return rage(); }
  }
  // 被移出过（截图那一次），回来以后还没拍过
  const reEntry = () => (+st().shotKicked || 0) > count('shotBack');
  function shotFace(kind, late) {
    if (canHang()) return hangShot(kind, late);
    M.shotBusyUntil = Infinity;
    const go = () => {
      if (offAir()) { disarm(); M.shotBusyUntil = 0; return; }
      if (!armed) { armed = { at: now(), used: true, t: 0 }; snapFace(); }
      armed.used = true; clearTimeout(armed.t);
      lockStare(31000);
      setTimeout(() => { if (!offAir()) shotBreath(); }, 400);     // 脸贴在镜头上，呼吸也贴着你
      const t0 = now();
      let done = false;
      const release = () => {
        if (done) return; done = true;
        try { WW.stage?.leanIn?.(false); } catch (e) { /* ignore */ }
        unhush(M.faceHush); M.faceHush = 0;
        gaze('desk'); armed = null; lockStare(1200);
        M.shotBusyUntil = now() + 3000;
        setTimeout(() => herSay(line('shot4', '好看吗'), { glance: false, anyway: true }), 700);
      };
      // 盯 8 秒；截图工具还开着（你没在看页面），就一直盯到你回来再加 3 秒（最多 30 秒）
      setTimeout(async () => {
        if (!away()) return release();
        while (away() && now() - t0 < 30000) await sleep(150);
        setTimeout(release, 3000);
      }, 8000);
    };
    // PrintScreen / 排队排上来的：已经截完了，等你回到页面的那一刻再凑上来
    if (late || (kind === 'printscreen' && !armed)) { backFor(150).then(go); return; }
    go();
  }
  // 有 S.hangFace 的第四级：
  //   Win+Shift / ⌘+Shift：按下那一刻已经挂下来了（arm）；截图工具开着就一直挂着，你回来以后再挂一下，硬切回去
  //   PrintScreen / 排队排上来的：你回到页面的那一刻挂下来一下，硬切回去
  //   切回去以后她在写字，像什么都没发生；过一会儿打「好看吗」
  async function hangShot(kind, late) {
    M.shotBusyUntil = Infinity;
    const pre = !!(armed && armed.hang && !armed.used && !late);
    if (armed) { armed.used = true; clearTimeout(armed.t); }
    if (pre) {
      lockStare(31000);
      await sleep(250);
      let went = false;
      const t0 = now();
      while (away() && now() - t0 < 28000) { went = true; await sleep(100); }
      await sleep(went ? 1200 : 2500);               // 你回来以后它还在；没离开过页面（⌘⇧3 之类）就多挂一会儿
    } else {
      if (armed && armed.hang) hang(false);
      await backFor(150);
      if (offAir()) { armed = null; M.shotBusyUntil = 0; return; }
      lockStare(2000);
      hang(true);
      await sleep(1500);
    }
    hang(false); armed = null;
    gaze('desk'); lockStare(800);
    if (offAir()) { M.shotBusyUntil = 0; return; }
    M.shotBusyUntil = now() + SHOT_MS[4];
    setTimeout(() => { if (!offAir()) herSay(line('shot4', '好看吗'), { glance: false, anyway: true }); }, 6000);
  }
  // 第五级：平台的遮挡卡（画面里，不是系统弹窗），12 秒，只剩她贴着你的呼吸；揭开时椅子是空的
  function hcStyle() {
    if (doc.getElementById('ww-hc-style')) return;
    const css = doc.createElement('style'); css.id = 'ww-hc-style';
    css.textContent = '.ww-hidecard{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;background:#16191e;color:#e9ecef;font-family:var(--sans,system-ui,sans-serif);pointer-events:none;transition:opacity .7s ease}' +
      '.ww-hidecard.out{opacity:0}.ww-hidecard .hc-in{display:flex;flex-direction:column;align-items:center;gap:max(6px,1cqw);text-align:center}' +
      '.ww-hidecard svg{width:max(30px,4.6cqw);height:max(30px,4.6cqw);fill:none;stroke:#8d949c;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}' +
      '.ww-hidecard b{font-weight:500;font-size:max(13px,1.9cqw);letter-spacing:.04em}.ww-hidecard span{font-size:max(11px,1.35cqw);color:#8d949c;letter-spacing:.03em}';
    doc.head.append(css);
  }
  function hideScreen() {
    if (offAir()) return;
    const P = doc.getElementById('player'), S = WW.stage, A = WW.audio;
    if (!P) { shotVoice('line', 'delshot', { behind: true, close: true }); return; }
    hcStyle();
    lockStare(26000);
    const el = doc.createElement('div');
    el.className = 'ww-hidecard'; el.setAttribute('role', 'status');
    el.innerHTML = '<div class="hc-in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1C11 5 11.5 5 12 5c5 0 8.9 4.4 10 7-.5 1.1-1.4 2.6-2.8 3.9M6.6 6.6C4.4 8 2.7 10.1 2 12c1.1 2.6 5 7 10 7 1.9 0 3.6-.6 5.1-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>' +
      '<b>主播暂时隐藏了画面</b><span>画面恢复后将自动继续播放</span></div>';
    P.append(el); hcOn = true; M.herHidden = true;
    emit('meta:hidecard', { on: true });
    try { S?.hideHer?.(true, { ms: 0 }); } catch (e) { /* ignore */ }
    let silenced = false;
    try { if (A && A.cut) { A.cut('silence'); silenced = true; } } catch (e) { /* ignore */ }
    const breaths = [];
    for (let t = 900, i = 0; t < 11200; t += rand(3300, 4100), i++) {
      const side = i % 2 ? 'right' : 'left';
      breaths.push(setTimeout(() => { try { A?.sent?.({ enter: false, side, gain: -2 }); } catch (e) { /* ignore */ } }, t));
    }
    setTimeout(() => {
      breaths.forEach(clearTimeout);
      if (silenced) { try { const c = A.state?.()?.cut; if (!c || c === 'silence') A.cut('restore'); } catch (e) { /* ignore */ } }
      el.remove(); hcOn = false;                    // 硬切揭开：椅子是空的，房间同一帧回来
      emit('meta:hidecard', { on: false });
      setTimeout(() => regular(['小满', '芝士焗饭'], line('shot5crowd', '她不让拍了')), rand(2200, 3000));
      setTimeout(() => { gaze('desk'); try { S?.hideHer?.(false, { ms: 1500 }); } catch (e) { /* ignore */ } setTimeout(() => { M.herHidden = false; }, 1500); }, 6000);
    }, 12000);
  }
  // ---------------------------------------------------------------- 第八级：她发疯（第三段起，警告之后的那一张）
  // 用户：「截图截多了就开始捶屏幕，表情崩坏，开始频繁闪烁，我说你去死吧你去死吧各种话，用自然语夹着机械音，开始说，把玩家推出踢出游戏」
  //       「动静动作都大一点，音乐声效动效合作的好」
  // 0 s 一下子全静（数字零），她已经贴在镜头上、一动不动（S.glassStill），第三下和最后一下各撕一道很短的（不用 stretch）；0.5 s 起从里面捶屏幕 5–7 下、越来越快：
  // 每一下同一刻 = 她的拳（S.pound 的 'pound' 事件；没有就是画面一跳）+ 重重的一声（A.pound；没有就是 sting）+ 整页一震 +
  // 盖在你页面上的裂纹长一截 + 音乐卡一下（A.corrupt jerk）；两下之间闪（安全模式不闪、震得轻、少几下）。
  // 声音压在捶打上：「我让你别拍了」（她，直播里）→「你去死吧」（机械）→「你给我去死吧」（她，贴耳身后）→「去死吧去死吧」（机械，卡顿）。
  // 最后一下：一道白裂纹横过一切 → 硬切全黑、数字零 →「你已被移出直播间」→ 关页面（只记次数 st.shotKicked）。
  // 高潮、下播以后、「在吗」刷屏、小游戏、导演的安静段里都不会走到这一级（那些时候截图只算轻的或只计数）。
  // 每句挂在第几下捶打上（跟着舞台的节奏走，不按钟），d = 那一下之后多少毫秒
  const RAGE_LINES = [
    { key: 'rage_stop', text: '我让你别拍了！', mech: false, hit: 0, d: 90, o: {}, fb: './audio/voice/dont_shoot.mp3' },
    { key: 'rage_die_mech', text: '你去死吧', mech: true, hit: 1, d: 60 },
    { key: 'rage_die', text: '你给我去死吧。', mech: false, hit: 2, d: 60, o: { close: true, behind: true } },
    { key: 'rage_die2_mech', text: '去死吧去死吧', mech: true, hit: 3, d: 40 },
  ];
  const RG = { urls: {}, prep: null, on: false, timers: [] };
  // 第五级起就在后台备好：音频那边的静态录音（有就用），没有就现合成她的声音 / 机械声
  function prepRage() {
    try { WW.rageFx?.prep?.(); } catch (e) { /* ignore */ }   // 玻璃上的手、掌印、照片裂纹：图先解码好
    if (RG.prep) return RG.prep;
    RG.prep = (async () => {
      for (const r of RAGE_LINES) {
        const f = `./audio/voice/${r.key}.mp3`;
        const ok = await fetch(f, { method: 'HEAD' }).then((x) => x.ok && /audio/.test(x.headers.get('content-type') || '')).catch(() => false);
        if (ok) { RG.urls[r.key] = f; continue; }
        if (r.mech) { try { WW.audio?.mechPrepare?.(r.text); } catch (e) { /* ignore */ } continue; }
        const u = WW.api && WW.api.tts ? await Promise.resolve(WW.api.tts(r.text, '', 'soft')).catch(() => null) : null;
        if (u) RG.urls[r.key] = u;
      }
      emit('meta:rageready', { files: Object.keys(RG.urls) });
    })();
    return RG.prep;
  }
  function rageStyle() {
    if (doc.getElementById('ww-rage-style')) return;
    const css = doc.createElement('style'); css.id = 'ww-rage-style';
    css.textContent = '.ww-crack,.ww-rflash{position:fixed;inset:0;pointer-events:none}.ww-crack{z-index:2147483600}.ww-crack svg{width:100%;height:100%;display:block}' +
      '.ww-rflash{z-index:2147483601;opacity:0;background:#fff}';
    doc.head.append(css);
  }
  // 裂纹：盖在整个页面上（玻璃是你的屏幕），从她拳头落下的地方往外长，一下比一下大
  function crackLayer() {
    const NS = 'http://www.w3.org/2000/svg', w = root.innerWidth, h = root.innerHeight, L = Math.hypot(w, h);
    const wrap = doc.createElement('div'); wrap.className = 'ww-crack'; wrap.setAttribute('aria-hidden', 'true');
    const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('preserveAspectRatio', 'none');
    wrap.append(svg); doc.documentElement.append(wrap);
    const P = doc.getElementById('player'), r = P ? P.getBoundingClientRect() : { left: 0, top: 0, width: w, height: h };
    const c = { x: r.left + r.width * rand(0.42, 0.58), y: r.top + r.height * rand(0.36, 0.5) };
    const ends = [];
    const poly = (pts, wd, col) => {
      const p = doc.createElementNS(NS, 'polyline');
      p.setAttribute('points', pts.map((q) => q.x.toFixed(1) + ',' + q.y.toFixed(1)).join(' '));
      p.setAttribute('fill', 'none'); p.setAttribute('stroke', col); p.setAttribute('stroke-width', wd.toFixed(2));
      p.setAttribute('stroke-linejoin', 'miter'); p.setAttribute('stroke-linecap', 'round'); svg.append(p);
    };
    const crack = (pts, wd) => { poly(pts, wd + 1.6, 'rgba(12,12,14,.55)'); poly(pts, wd, 'rgba(255,255,255,.93)'); };   // 深色底边 + 白线：亮的暗的页面上都看得见
    const jag = (from, ang, len, seg) => {
      const pts = [from]; let p = from, a = ang; const st0 = len / seg;
      for (let k = 0; k < seg; k++) { a += (Math.random() - 0.5) * 0.55; const d = st0 * rand(0.6, 1.4); p = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }; pts.push(p); }
      return pts;
    };
    return {
      hit(i, n) {
        const R = L * (0.06 + 0.5 * Math.pow((i + 1) / n, 1.25));
        if (!ends.length) {
          for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI + rand(-0.25, 0.25), pts = jag(c, a, L * rand(0.04, 0.07), 6); crack(pts, 1.7); ends.push({ p: pts[pts.length - 1], a }); }
          return;
        }
        for (const e of ends.splice(0)) {
          const pts = jag(e.p, e.a, R * rand(0.35, 0.6), 9); crack(pts, Math.max(0.9, 1.9 - i * 0.15)); ends.push({ p: pts[pts.length - 1], a: e.a });
          if (Math.random() < 0.4 && ends.length < 36) { const a2 = e.a + (Math.random() < 0.5 ? -1 : 1) * rand(0.4, 0.9), q = jag(e.p, a2, R * rand(0.2, 0.35), 6); crack(q, 0.9); ends.push({ p: q[q.length - 1], a: a2 }); }
        }
        const rr = R * rand(0.22, 0.32), ring = [];                       // 一圈蛛网
        for (let k = 0; k <= 28; k++) { const a = (k / 28) * 2 * Math.PI; ring.push({ x: c.x + Math.cos(a) * rr * rand(0.85, 1.15), y: c.y + Math.sin(a) * rr * rand(0.85, 1.15) }); }
        for (let k = 0; k < ring.length - 1; k++) if (Math.random() < 0.65) crack([ring[k], ring[k + 1]], 0.9);
      },
      final() { const a = rand(-0.35, 0.35); crack(jag(c, a, L, 28), 3.4); crack(jag(c, a + Math.PI, L, 28), 3.4); },
      remove() { wrap.remove(); },
    };
  }
  async function rage() {
    if (RG.on || offAir() || climax() || zaimaLoud()) return;
    RG.on = true; setN('shotStep', 6);
    const S = WW.stage, A = WW.audio, U = WW.ui, safe = !!WW.safeMode, pounding = !!(S && S.pound);
    const T = (ms, fn) => RG.timers.push(setTimeout(() => { try { fn(); } catch (e) { console.warn('rage', e); } }, ms));
    await Promise.race([prepRage(), sleep(300)]);
    // 新的玻璃（js/ragefx.js）：真手拍在玻璃上、掌印、照片裂纹、最后碎成几片。图没备好就走下面的老路（裂纹线）
    let FX = null;
    try { const fx = WW.rageFx; if (fx && fx.prep && (await Promise.race([fx.prep(), sleep(900)])) === true) FX = fx; } catch (e) { FX = null; }
    rageStyle();
    lockStare(20000); busy(30000); disarm();
    emit('meta:rage', { phase: 'start', safe, pounding, fx: !!FX });
    let n = safe ? 4 : 5 + Math.floor(Math.random() * 3), fin = false;
    // 舞台没有 pound 时用的节拍表（毫秒，从现在起）：0.5 s 第一下，越来越快
    const at = []; for (let i = 0, t = FX ? 1000 : 500, g = safe ? 800 : 720; i < n; i++, t += g, g *= safe ? 0.9 : 0.8) at.push(Math.round(t));
    // 0 s：一下子全静；她已经贴在镜头上（有 pound 就是舞台自己扑上来：230 ms），脸开始坏
    try { WW.fx?.hushForget?.(); M.faceHush = 0; } catch (e) { /* ignore */ }
    try { A?.cut?.('silence'); } catch (e) { /* ignore */ }
    let restored = false;
    const restore = () => { if (restored) return; restored = true; try { A?.cut?.('restore'); } catch (e) { /* ignore */ } };
    T(FX ? 1500 : 1200, restore);                   // 第一下捶打时声音回来（保险：最晚 1.2 / 1.5 秒）
    // 新玻璃：她已经在镜头后面、贴着玻璃，一秒钟一动不动、一点声音没有，然后才开始捶
    if (FX) FX.start({ safe });
    else if (!pounding) {
      // 她贴在镜头上、一动不动的一帧（S.glassStill：身体和头冻住，两只真人照片的眼睛，冷光）。没有就是凑近 + 直勾勾地盯 + 照片眼睛
      let still = false;
      try { still = !!(S && S.glassStill && S.glassStill(true, { blood: 1 }) !== false); } catch (e) { still = false; }
      if (!still) {
        try { S?.leanIn?.(true, { amount: 'close' }); } catch (e) { /* ignore */ }
        gaze('camera', { hold: 15000, blink: false, snap: true });
        try { S?.photoEyes?.(true); } catch (e) { /* ignore */ }
        try { if (S && S.step) for (let i = 0; i < 10; i++) S.step(0.12); } catch (e) { /* ignore */ }
      }
      // 不用 stretch（青蛙嘴，像搞笑）。画面要静：只在第三下和最后一下各撕一道很短的
      const tearAt = [...new Set([Math.min(2, n - 1), n - 1])];
      for (const i of tearAt) T(at[i] + 20, () => { try { S?.corrupt?.('tear', { ms: 240, k: 1.1 }); } catch (e) { /* ignore */ } });
    }
    const cr = FX ? { hit: (i, nn, last) => FX.hit(i, nn, last), final: () => FX.final(), remove: () => FX.remove() } : crackLayer();
    const fl = doc.createElement('div'); fl.className = 'ww-rflash'; fl.setAttribute('aria-hidden', 'true'); doc.documentElement.append(fl);
    let lastFlash = 0;
    const flash = (ms, col) => {                    // 整页闪一下：一秒最多三下（光敏安全），安全模式不闪
      if (safe || performance.now() - lastFlash < 340) return;
      lastFlash = performance.now(); fl.style.background = col;
      const op = col === '#fff' ? (FX ? 0.4 : 0.85) : (FX ? 0.6 : 0.9);   // 合成器上跑的动画：主线程卡住也不会停在白屏上（新玻璃：淡一些，手要看得见）
      try { fl.animate([{ opacity: op }, { opacity: op, offset: 0.99 }, { opacity: 0 }], { duration: ms, easing: 'linear' }); } catch (e) { /* ignore */ }
    };
    const B = doc.body, PL = doc.getElementById('player');
    const shake = (i, last) => {
      const amp = safe ? 2 : last ? 14 : 4 + i * 1.6, a = Math.random() * 2 * Math.PI, dx = Math.cos(a) * amp, dy = Math.sin(a) * amp * 0.75;
      try { B?.animate?.([{ transform: 'translate(0,0)' }, { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)` }, { transform: `translate(${(-dx * 0.45).toFixed(1)}px,${(-dy * 0.45).toFixed(1)}px)` }, { transform: 'translate(0,0)' }], { duration: safe ? 240 : last ? 260 : 170, easing: 'ease-out' }); } catch (e) { /* ignore */ }
      if (!safe) try { PL?.animate?.([{ transform: 'scale(1)' }, { transform: `scale(${last ? 1.04 : 1.018})` }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' }); } catch (e) { /* ignore */ }
    };
    // 一下捶打：拳（舞台那一帧）、声、震、裂、音乐卡，同一刻
    const done = new Set(); let src = pounding ? 'stage' : 'timer';
    const onHit = (i, last) => {
      if (i === 0) restore();
      try { if (!last) A?.corrupt?.('jerk', { phase: 'step' }); } catch (e) { /* ignore */ }
      // 重的那一声：舞台每一下都会自己调 A.corrupt('pound', {phase:'step', i, n, last})；没有舞台的拳时这里补
      if (src === 'timer') {
        try {
          if (A && A.pound) A.pound(i, { n, last, safe });
          else { A?.sting?.({ pre: 0, dur: last ? 0.6 : 0.22, gain: last ? 0 : -3 }); A?.glitch?.(last ? 'tear' : 'hiccup', last ? 260 : 90); }
        } catch (e) { /* ignore */ }
        try { S?.glitch?.('hiccup', 90); } catch (e) { /* ignore */ }
      }
      shake(i, last);
      cr.hit(i, n, last);
      // 这一下上挂着的那句（下数少的时候，后面几句挤到最后一下上，错开一点）
      RAGE_LINES.forEach((r, k) => {
        const hi = Math.min(r.hit, n - 1);
        if (hi === i && !r.sent) { r.sent = true; T(r.d + Math.max(0, k - hi) * 420, () => rageLine(r)); }
      });
      // 后半段：她的「去死吧」和机械的「去死吧」叠在一起、左右乱窜（音频的 rageMix；最后一下会把它切掉）
      if (!last && i === Math.max(1, Math.min(3, n - 2)) && A && A.rageMix) { try { A.rageMix({ ms: 3000 }); } catch (e) { /* ignore */ } }
      emit('meta:rage', { phase: 'hit', i, n, last, src });
      if (!last && !safe) {                         // 两下之间：页面闪（舞台自己有撕裂帧；没有舞台的拳时画面也跳）
        T(70, () => { if (src === 'timer') { try { S?.glitch?.(i % 2 && !FX ? 'tear' : 'hiccup', 80); } catch (e) { /* ignore */ } } flash(50, i % 2 ? '#000' : '#fff'); });
      }
      if (last) finale();
    };
    const hit = (i, nn, last, from) => {
      if (fin || from !== src || done.has(i) || i < 0) return;
      if (nn) n = nn;
      done.add(i); onHit(i, last != null ? !!last : i >= n - 1);
    };
    const byTimer = (from0) => {                    // 按节拍表捶（舞台没有 pound，或者它两秒半都没落下第一下）
      src = 'timer';
      const base = at[0];
      at.forEach((ms, i) => { if (!done.has(i)) T(from0 + ms - base, () => hit(i, n, i === n - 1, 'timer')); });
    };
    let offPound = null, gotStage = false, stageStart = false;
    RAGE_LINES.forEach((r) => { r.sent = false; });
    if (pounding) {
      try {
        offPound = S.on?.('corrupt', (p) => {
          if (!RG.on || !p || p.kind !== 'pound') return;
          if (p.phase === 'start') stageStart = true;
          if (p.phase === 'step') { gotStage = true; hit(+p.i, +p.n || n, p.last, 'stage'); }
        });
      } catch (e) { /* ignore */ }
      try { Promise.resolve(S.pound(n, safe ? {} : { ms: 760 })).catch(() => null); } catch (e) { /* ignore */ }
      // 舞台不发事件：马上按节拍表；发了 start 却一直不落第一下：6 秒后按节拍表补完
      if (!stageStart) byTimer(at[0]);
      else T(6000, () => { if (!gotStage && !fin) byTimer(0); });
    } else byTimer(at[0]);
    // 声音压在捶打上：她的麦亮着
    T(560, () => { try { U?.live?.setMic?.(true); } catch (e) { /* ignore */ } });
    // 最后一下：白裂纹横过一切 → 硬切全黑、数字零 → 移出直播间
    function finale() {
      if (fin) return; fin = true;
      cr.final(); if (!FX) flash(90, '#fff');        // 新玻璃：碎开的那一帧本身就是冲击，不再盖白
      T(320, () => {
        try { A?.cut?.('silence'); A?.music?.stop?.(); } catch (e) { /* ignore */ }
        try { if (pounding) S.pound(null); S?.glassStill?.(false); S?.photoEyes?.(false); S?.corrupt?.('none'); S?.freeze?.(); } catch (e) { /* ignore */ }
        try { U?.live?.setMic?.(false); } catch (e) { /* ignore */ }
        try { U?.blackout?.(true, { text: '你已被移出直播间', delay: 700 }); } catch (e) { /* ignore */ }
        try { offPound && offPound(); } catch (e) { /* ignore */ }
        cr.remove(); fl.remove();
        emit('meta:rage', { phase: 'black' });
        rageKick();
      });
    }
    T(12000, () => { if (!fin) finale(); });        // 保险：最后一下怎么都没来，也要收
  }
  function rageLine(r) {
    const A = WW.audio, S = WW.stage, u = RG.urls[r.key] || (!r.mech ? r.fb : null);
    try {
      if (u && A && A.voice) {
        const o = Object.assign({ breath: false }, r.mech ? { close: true, pan: 0.0001 } : r.o);
        const h = A.voice(u, o);
        if (!r.mech && h && h.analyser) S?.mouth?.(h.analyser);
      } else if (A && A.mech) A.mech(r.text, { wait: 400 });
    } catch (e) { /* ignore */ }
    emit('meta:rage', { phase: 'line', key: r.key, file: !!RG.urls[r.key] });
  }
  async function rageKick() {
    const s = st(), U = WW.ui;
    s.shotKicked = (+s.shotKicked || 0) + 1;
    try { M.D?.save?.(); } catch (e) { /* ignore */ }
    try { U?.chat?.setInput?.({ enabled: false, placeholder: '你已被移出直播间' }); } catch (e) { /* ignore */ }
    try { WW.chat?.system?.(`${nameOf() || '你'} 已被移出直播间（原因：未遵守自习室规则）`); } catch (e) { /* ignore */ }
    emit('story:kicked', { n: s.shotKicked, why: 'shots' });
    await sleep(3800);
    try { root.close(); } catch (e) { /* ignore */ }
    await sleep(400);
    try { root.location.replace('about:blank'); } catch (e) { /* ignore */ }
  }
  function onKeyDown(e) {
    const k = e.key || '', c = e.code || '';
    if (k === 'PrintScreen' || c === 'PrintScreen') return onShot('printscreen');
    if (e.shiftKey && e.metaKey) {
      if (c === 'KeyS' || k === 's' || k === 'S') return onShot('win+shift+s');
      if (/^Digit[345]$/.test(c)) return onShot('cmd+shift+' + c.slice(-1));
    }
    if ((k === 'Meta' || k === 'OS') && e.shiftKey) { comboAt = now(); arm(); }
    else if (k === 'Shift' && e.metaKey) { comboAt = now(); arm(); }
    else if (!/^(Shift|Meta|OS)$/.test(k)) comboAt = 0;
  }
  function onKeyUp(e) { if (e.key === 'PrintScreen' || e.code === 'PrintScreen') onShot('printscreen'); }

  // ---------------------------------------------------------------- 全屏（全程）：「这样就只看得到我了」
  // 画面一放大她已经在盯着你（8 秒）。第一次：「这样就只看得到我了」；再全屏（隔一分钟以上）：她凑得更近，不出声；之后退出全屏（第三段起，一次）：「怎么出去了」
  function onFullscreen() {
    if (WW.games && WW.games.fsOwned) return;          // 小游戏自己进的全屏（点「开始」）：不是玩家放大的，不反应、不记
    const on = !!(doc.fullscreenElement || doc.webkitFullscreenElement);
    emit('meta:fullscreen', { on, stage: stageN() });
    if (!react('fullscreen') || offAir() || climax() || held() || (WW.games && WW.games.running)) return;
    if (!on) {
      if (said('fs2') && !said('fsOut') && stageN() >= 3 && since(M.fsAt) > 4000) { mark('fsOut'); setTimeout(() => herSay(line('fsOut', '怎么出去了'), { glance: false }), notice()); }
      return;
    }
    if (!said('fs')) {
      mark('fs'); M.fsAt = now();
      snapStare(8000);                                 // 画面一放大，她已经在看你了
      setTimeout(() => { if (micOn()) voiceClip('only_me'); else herSay(line('onlyMe', '这样就只看得到我了'), { glance: false }); }, notice());
    } else if (!said('fs2') && since(M.fsAt) > 60000 && !(M.D && M.D.herStaring)) {
      mark('fs2'); M.fsAt = now();
      try { WW.stage?.leanIn?.(true, { amount: 1.4 }); } catch (e) { /* ignore */ }
      snapStare(8000);
      setTimeout(() => { try { WW.stage?.leanIn?.(false); } catch (e) { /* ignore */ } }, 8000);
    }
  }

  // ---------------------------------------------------------------- 缩放：发 meta:zoom（页边的眼睛是界面自己出的，跟着 resize）
  const baseDpr = root.devicePixelRatio || 1;
  let lastDpr = baseDpr, dprMq = null, lastScale = 1;
  function watchDpr() {
    try { if (dprMq) dprMq.removeEventListener('change', onDpr); } catch (e) { /* ignore */ }
    try { dprMq = root.matchMedia(`(resolution: ${root.devicePixelRatio || 1}dppx)`); dprMq.addEventListener('change', onDpr); } catch (e) { dprMq = null; }
  }
  function onDpr() {
    const d = root.devicePixelRatio || 1;
    if (Math.abs(d - lastDpr) < 0.01) return;
    lastDpr = d; watchDpr();
    emit('meta:zoom', { level: +(d / baseDpr).toFixed(2), dpr: d, base: baseDpr, out: d < baseDpr - 0.01 });
  }
  function onVvResize() {
    const s = root.visualViewport ? root.visualViewport.scale : 1;
    if (Math.abs(s - lastScale) < 0.05) return;
    lastScale = s;
    emit('meta:zoom', { level: +s.toFixed(2), pinch: true, out: s < 1 });
  }

  // ---------------------------------------------------------------- 窗口拉小（第四段）：「你把窗口拉小了」
  // 量的是视口的物理像素（innerWidth × devicePixelRatio），缩放不算；触屏不管（转屏、键盘会改高度）
  let maxArea = 0;
  const area = () => { const d = root.devicePixelRatio || 1; return { w: Math.round(root.innerWidth * d), h: Math.round(root.innerHeight * d) }; };
  function onResize() {
    onDpr();
    clearTimeout(M.resT);
    M.resT = setTimeout(() => {
      if (WW.games && WW.games.fsOwned) return;        // 小游戏进出全屏引起的变化：不算窗口拉大拉小，也不记成最大
      const { w, h } = area(), a = w * h;
      if (a > maxArea) { maxArea = a; return; }
      if (coarse() || !maxArea || stageN() !== 4 || climax() || doc.hidden) return;
      const ratio = a / maxArea;
      if (ratio > 0.5 || count('resizeN') >= 2 || since(M.resizeAt) < 60000) return;
      const k = bump('resizeN'); M.resizeAt = now();
      emit('meta:resize', { ratio: +ratio.toFixed(2), w, h, n: k });
      if (!react('resize') || held()) return;
      if (k === 1) { snapStare(8000); setTimeout(() => herSay(line('resize', '你把窗口拉小了'), { glance: false }), notice()); return; }
      // 第二次：一个字都不打，她凑近镜头盯你 8 秒
      try { WW.stage?.leanIn?.(true, { amount: 1.3 }); } catch (e) { /* ignore */ }
      snapStare(8000);
      setTimeout(() => { try { WW.stage?.leanIn?.(false); } catch (e) { /* ignore */ } }, 8000);
    }, 500);
  }

  // ---------------------------------------------------------------- 页面音量调低（第四段，只认我们自己播放器的音量条）：「你把我调小了」
  let vol = 0.8;
  function onVolume(p = {}) {
    const was = vol, v = p.muted ? 0 : Math.max(0, Math.min(1, +p.value || 0));
    vol = v;
    if (v >= was || stageN() !== 4 || climax()) return;
    if (!(p.muted || v <= 0.2 || was - v >= 0.25)) return;
    emit('meta:volume', { value: v, was, muted: !!p.muted });
    if (!react('volume') || count('volumeN') >= 2 || since(M.volAt) < 60000 || held() || WW.volume?.busy?.()) return;   // volume.js owns the mute (mutter / hand)
    const k = bump('volumeN'); M.volAt = now();
    snapStare(8000);
    setTimeout(() => herSay(k === 1 ? line('volume', '你把我调小了') : line('volume2', '调小了我也在'), { glance: false }), notice());
  }

  // ---------------------------------------------------------------- 切到别的应用（页面还在屏幕上，第三段起）
  // 她停下来盯着镜头，直到你回来：「你在看别的东西」；超过 30 秒熄一朵火（一局一次）
  function onBlur() {
    winOut = true;
    if (comboAt && now() - comboAt < 4000) { comboAt = 0; onShot('win+shift+s'); return; }   // 页面卡住时失焦要隔两三秒才轮到    // 截图工具抢走了焦点：不算「切到别的应用」
    comboAt = 0;
    clearTimeout(M.blurT);
    const t0 = now();
    M.blurT = setTimeout(() => {
      if (doc.hidden || M.blurred || stageN() < 3 || climax() || st().ended) return;
      M.blurred = true; M.blurAt = t0;
      emit('meta:blur', { stage: stageN() });
      if (react('blur') && !held()) { gaze('camera', { hold: 600000, blink: false, snap: true }); M.blurGaze = true; }
      clearTimeout(M.blurFlameT);
      M.blurFlameT = setTimeout(() => {
        if (!M.blurred || doc.hidden || said('blurFlame')) return;
        mark('blurFlame');
        M.flameOut('blur');
      }, Math.max(0, 30000 - (now() - t0)));
    }, 300);
  }
  function onFocus() {
    winOut = false;
    clearTimeout(M.blurT); clearTimeout(M.blurFlameT);
    if (!M.blurred) return;
    M.blurred = false;
    const ms = Math.round(now() - M.blurAt);
    emit('meta:focus', { ms, stage: stageN() });
    // 第一次（走开 6 秒以上）：「你在看别的东西」；第二次：「又去看别的了」；第三次：一个字不打，你回来以后她多盯你 5 秒。两次之间至少 90 秒
    const k = count('blurN') || (said('blurLine') ? 1 : 0);
    const talk = react('blur') && ms >= 6000 && k < 3 && since(M.blurLineAt) > 90000 && !held() && !climax();
    if (talk) { setN('blurN', k + 1); M.blurLineAt = now(); }
    const hold = talk && k === 2 ? 8000 : Math.max(3500, 8000 - ms);     // 连失焦那段一起，至少盯 8 秒
    if (M.blurGaze) { M.blurGaze = false; lockStare(hold); setTimeout(() => { if (!M.blurred) settle(); }, hold); }   // 你回来了，她还盯了一会儿，再慢慢低回去
    if (talk && k < 2) setTimeout(() => herSay(k === 0 ? line('blur', '你在看别的东西') : line('blur2', '又去看别的了'), { glance: false }), notice());
  }
  function onVisibility() {
    // 切走了：那是 haunt.js 的事，这边的失焦作废
    if (doc.hidden) {
      clearTimeout(M.blurT); clearTimeout(M.blurFlameT);
      if (M.blurred) { M.blurred = false; if (M.blurGaze) { M.blurGaze = false; gaze('desk'); } }
      pipHidden();
    }
  }

  // ---------------------------------------------------------------- 鼠标离开页面（第四段）
  function onMouseOut(e) {
    if (e.relatedTarget || e.toElement) return;
    if (offAir() || climax() || doc.hidden) return;
    const x = e.clientX, y = e.clientY, W = root.innerWidth, H = root.innerHeight;
    const d = { top: y, left: x, right: W - x, bottom: H - y };
    const edge = Object.keys(d).reduce((a, b) => (d[a] <= d[b] ? a : b));
    if (since(M.leaveAt) < 3000) return;
    M.leaveAt = now();
    emit('meta:mouseleave', { edge, x: Math.round(x), y: Math.round(y) });
    if (!react('mouseleave') || held() || (M.D && M.D.herStaring)) return;
    // 第一、二段：不看，只是笔声停 3 秒
    if (stageN() < 3) { if (since(M.leaveHushAt) > 20000) { M.leaveHushAt = now(); penHush(3000); } return; }
    // 第三段起：她已经看着你离开的那条边了（这一帧就到位），盯 8 秒，慢慢低回去
    if (since(M.leaveGazeAt) < 30000) return;
    M.leaveGazeAt = now();
    const pt = { top: { x, y: -160 }, bottom: { x, y: H + 160 }, left: { x: -220, y }, right: { x: W + 220, y } }[edge];
    gaze(pt, { hold: 8000, blink: false, snap: true });
    try { const S = WW.stage; if (S && S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (err) { /* ignore */ }
    lockStare(8300);
    clearTimeout(M.settleT); M.settleT = setTimeout(() => { if (!M.blurred) settle(); }, 8000);
  }

  // ---------------------------------------------------------------- 发呆 7 秒（第三段起）：meta:idle / meta:active
  let lastAct = now(), idleT = 0;
  function poke() {
    lastAct = now();
    if (M.idle) { M.idle = false; emit('meta:active', { ms: Math.round(lastAct - M.idleAt) }); }
    if (!idleT) idleT = setTimeout(checkIdle, 7000);
  }
  function checkIdle() {
    idleT = 0;
    const gap = now() - lastAct;
    if (gap < 7000) { idleT = setTimeout(checkIdle, 7000 - gap + 30); return; }
    if (doc.hidden || M.blurred || stageN() < 3 || climax() || st().ended) { idleT = setTimeout(checkIdle, 2000); return; }
    if (M.idle) return;
    M.idle = true; M.idleAt = lastAct;
    emit('meta:idle', { ms: Math.round(gap), stage: stageN() });
  }

  // ---------------------------------------------------------------- 断网（全程）：直播一帧不卡，延迟变成 0.0s
  function setLatency() { if (M.offline && !st().ended) { try { WW.ui?.live?.setLatency?.('延迟 0.0s'); } catch (e) { /* ignore */ } } }
  function onOffline() {
    if (M.offline) return;
    M.offline = true; M.offAt = now();
    if (M.D) M.D.offline = true;
    setLatency();
    clearInterval(M.offIv); M.offIv = setInterval(setLatency, 1000);   // 导演那边的延迟跳动会盖掉它：一秒补一次
    emit('meta:offline', { stage: stageN() });
    if (!react('offline') || count('offlineN') >= 2 || climax() || held()) return;
    setTimeout(() => {
      if (!M.offline || count('offlineN') >= 2) return;
      bump('offlineN');
      herSay(pick(line('offline', ['你断网了？'])));
    }, rand(3500, 5500));
  }
  function onOnline() {
    if (!M.offline) return;
    M.offline = false;
    if (M.D) M.D.offline = false;
    clearInterval(M.offIv);
    try { WW.ui?.live?.setLatency?.(null); } catch (e) { /* ignore */ }
    emit('meta:online', { ms: Math.round(now() - (M.offAt || now())) });
  }

  // ---------------------------------------------------------------- 第二个标签页（全程）：两个页面互相知道
  // 新开的那个页面问一声，旧的回答（带上它输入框里正在打的字）；新的那个页面上她说「两个窗口都是你吗」
  const tabId = Math.random().toString(36).slice(2);
  let bc = null, twoShown = false;
  function post(msg) { try { bc && bc.postMessage(Object.assign({ from: tabId }, msg)); } catch (e) { /* ignore */ } }
  function onBc(ev) {
    const data = ev && ev.data;
    if (!data || data.from === tabId) return;
    if (data.type === 'hello') {
      M.peers.add(data.from);
      post({ type: 'here', input: M.myInput || '', stage: stageN() });
      emit('meta:twotabs', { role: 'first', peers: M.peers.size, stage: stageN() });
    } else if (data.type === 'here') {
      M.peers.add(data.from);
      if (twoShown) return;
      twoShown = true;
      const input = String(data.input || '');
      emit('meta:twotabs', { role: 'second', peers: M.peers.size, input, stage: stageN() });
      if (react('twotabs')) reactTwo(input);
    } else if (data.type === 'input') {
      M.otherInput = String(data.value || '');
      if (M.D) M.D.otherInput = M.otherInput;
      emit('meta:otherinput', { value: M.otherInput });
    } else if (data.type === 'bye') {
      M.peers.delete(data.from);
    }
  }
  function reactTwo(input) {
    if (said('tab2') || climax() || held() || !nameOf()) return;
    mark('tab2');
    setTimeout(() => {
      gaze('window', { hold: 8000, blink: false, snap: true });         // 她已经看着窗户那边了，8 秒，再慢慢低回去
      lockStare(8300);
      clearTimeout(M.settleT); M.settleT = setTimeout(() => { if (!M.blurred) settle(); }, 8000);
      // 另一个窗口里你正在打、还没发出去的那句，她先打出来了
      const t = input.trim();
      herSay(t && chars(t) <= 30 && usable(t) ? t : line('tab2', '两个窗口都是你吗'), { glance: false });
    }, rand(2500, 4000));
  }
  function onInput(p) {
    M.myInput = String((p && p.value) || '');
    post({ type: 'input', value: M.myInput });
  }

  // ---------------------------------------------------------------- 手机：小窗、锁屏 / 通知栏的媒体卡片、横屏
  const UA = nav.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && nav.maxTouchPoints > 1);
  M.isIOS = isIOS;

  // 小窗（画中画）：「小窗播放」按钮是播放器自己的（live.js，点了才开，用的是浏览器自己的小窗，从不自动打开）。
  // 小窗开着、你切到别的应用时：她停笔，抬头看小窗外面的你（stage.pipMode）；回到页面，她接着写，像什么都没发生过。
  M.pip = false; M.pipAway = false;
  function onPip(p = {}) {
    const on = !!(p.on && !p.failed);
    if (on === M.pip) return;
    M.pip = on;
    if (on && doc.hidden) M.pipAway = true;
    try { WW.stage?.pipMode?.(on && !held() && !climax()); } catch (e) { /* ignore */ }
    emit('meta:pip', { on, hidden: doc.hidden });
  }
  // 页面一藏起来，就把她抬头那一下直接做完（快进 1 秒）：iOS 很快会冻住后台页面，小窗里停住的最后一帧就是她在看你。
  // 安卓和电脑上页面还在跑，小窗里她一直看着你
  function pipHidden() {
    M.pipAway = M.pip;
    if (!M.pip) return;
    const S = WW.stage, go = !held() && !climax();
    try { S?.pipMode?.(go); if (go && S && S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (e) { /* ignore */ }
  }

  // 「她在看你」的一张图：她每次直视镜头的时候，从直播画面上截一张她的脸（不超过 45 秒一次），给锁屏卡片用
  let stareArt = null, stareAt = 0;
  function captureStare() {
    const S = WW.stage;
    if (doc.hidden || !S || !S.snapshot || !S.headBox || !S.frameInfo || since(stareAt) < 45000) return;
    try {
      const f = S.frameInfo();
      if (f.shot && f.shot !== 'stream') return;
      const [x, y, w, h] = S.headBox(1.9);
      const side = Math.min(h * f.hh, f.hw, f.hh);
      const nw = side / f.hw, nh = side / f.hh, cx = x + w / 2, cy = y + h / 2 + nh * 0.1;
      const crop = [Math.max(0, Math.min(1 - nw, cx - nw / 2)), Math.max(0, Math.min(1 - nh, cy - nh / 2)), nw, nh];
      const url = S.snapshot({ crop, cropW: 512, cropH: 512, type: 'image/jpeg', quality: 0.86 });
      if (!url) return;
      stareAt = now();
      fetch(url).then((r) => r.blob()).then((b) => { if (stareArt) URL.revokeObjectURL(stareArt); stareArt = URL.createObjectURL(b); }).catch(() => {});
    } catch (e) { /* ignore */ }
  }
  M.stareArt = () => stareArt;

  // 锁屏 / 通知栏 / 电脑上全局媒体控件里的那张卡片：你走开 20 秒，曲名变成「{名字}？」，艺人「雾雾」，封面是她看着你的脸；
  // 50 秒「回来」，90 秒「我在你后面」（第四段 10 / 30 / 50 秒）。回来就变回去。只在第三段起、页面还开着、歌在放、没开小窗的时候；关了页面什么都不留。
  // iOS 会很快冻住后台页面，定时器不走：一切出去就换。
  let cardT = [], cardOn = false;
  const musicOn = () => { try { const c = WW.audio?.music?.current?.(); return !!(c && c.playing); } catch (e) { return false; } };
  function sigilArt() {
    return sigilImg
      ? [{ src: './img/ui/sigil.png', sizes: `${sigilImg.naturalWidth}x${sigilImg.naturalHeight}`, type: 'image/png' }]
      : [96, 256, 512].map((n) => ({ src: M.sigil(n), sizes: `${n}x${n}`, type: 'image/png' })).filter((a) => a.src);
  }
  function setCard(title, artist, art) {
    if (!('mediaSession' in nav) || typeof root.MediaMetadata !== 'function') return false;
    try { nav.mediaSession.metadata = new root.MediaMetadata({ title, artist, album: '', artwork: art }); return true; } catch (e) { return false; }
  }
  function onAwayCard() {
    clearCard();
    if (stageN() < 3 || st().ended || climax() || held() || !musicOn() || M.pip) return;
    // 「{名字}？」→「回来」→「我在你后面」（第四段更快）
    const titles = [nameOf() ? `${nameOf()}？` : '在吗', '回来', '我到你后面了'];
    const due = stageN() >= 4 ? [10000, 30000, 50000] : [20000, 50000, 90000];
    const swap = (i) => {
      if (!doc.hidden || held() || climax() || !musicOn()) return;
      if (setCard(titles[i], '雾雾', stareArt ? [{ src: stareArt, sizes: '512x512', type: 'image/jpeg' }] : sigilArt())) { cardOn = true; emit('meta:card', { title: titles[i] }); }
    };
    if (isIOS) swap(0); else cardT.push(setTimeout(() => swap(0), due[0]));
    cardT.push(setTimeout(() => swap(1), due[1]));
    cardT.push(setTimeout(() => swap(2), due[2]));
  }
  function clearCard() {
    cardT.forEach(clearTimeout); cardT = [];
    if (cardOn) { cardOn = false; mediaMeta(true); emit('meta:card', { title: null }); }
  }

  // 手机横过来（看得更大）＝ 手机上的「全屏」（iPhone 的网页不能真的全屏）：「这样就只看得到我了」，和全屏共用一次
  function onOrient() {
    if (!coarse()) return;
    let land = false;
    try { land = root.matchMedia('(orientation: landscape)').matches; } catch (e) { return; }
    emit('meta:orientation', { landscape: land });
    if (!land || !react('fullscreen') || said('fs') || !nameOf() || offAir() || climax() || held() || doc.hidden) return;
    mark('fs');
    snapStare(8000);
    setTimeout(() => { if (micOn()) voiceClip('only_me'); else herSay(line('onlyMe', '这样就只看得到我了'), { glance: false }); }, notice());
  }

  // ---------------------------------------------------------------- 离开标签页回来（haunt.js 发 meta:returned）
  // 她盯着你；第一次（离开 8 秒以上）一句估出来的时长（「你走了快一分钟」，不报秒数），之后回来什么都不说；离开 20 秒以上，27 说一句
  function onReturned(p = {}) {
    const ms = +p.awayMs || 0, sec = Math.round(ms / 1000);
    if (!react('returned') || ms < 4000 || stageN() < 3 || stageN() >= 5 || climax() || held() || st().ended) return;
    if (p.pip) return;          // 你一直在小窗里看着她：回来时她接着写，像什么都没发生过
    // haunt.js 回来时做了大的那一下（她冻住盯着你 / 她站在空椅子后面）：她从不承认，这边什么都不加
    if (p.beat) { mark('away27'); return; }
    if (p.callback) return;        // 她叫过你、你回来了：haunt.js 那边应你（或者只是看着你）
    // 走开 8 秒以上（你不在时一直有动静，docs/v5-rethink.md §6）：第一帧她已经在直勾勾地看着屏幕，盯 8 秒；短的不看（不做转头看一眼）
    const stared = !p.stare && ms >= 8000;
    if (stared) snapStare(8000);
    const wait = stared ? 8400 : 0;
    // 只有第一次（走开 8 秒以上）一句估出来的「你走了快一分钟」，不加解释；之后回来一个字都不说，只是看着你。
    // 听过她开麦（st.said.mic）就是她的声音（audio/voice/away/ret_*.mp3，前面自带一口气），否则打字。只走一个声道
    if (!said('away1') && ms >= 8000) {
      mark('away1');
      const text = approxAway(sec);
      const key = sec < 40 ? 'ret_where' : sec < 80 ? 'ret_almost_1min' : sec < 150 ? 'ret_2min' : sec < 330 ? 'ret_minutes' : 'ret_long';
      M.awayLineAt = now();
      setTimeout(() => {
        if (doc.hidden || climax() || held() || offAir()) return;
        if (micOn() && audioOk() && WW.voice && WW.voice.clip) {
          WW.voice.clip(`./audio/voice/away/${key}.mp3`, { close: true });
          emit('meta:retline', { key, text, voiced: true });
          return;
        }
        herSay(text, { glance: false, typingMs: Math.max(900, chars(text) * 160) });
        emit('meta:retline', { key, text, voiced: false });
      }, wait + (stared ? rand(900, 1400) : notice()));
    }
    if (ms >= 20000 && stageN() === 3 && !said('away27')) {
      const t27 = line('away27', '你走的时候她一直看着你的位置');
      setTimeout(() => { if (!climax() && viewerSay('27', t27) != null) mark('away27'); }, rand(4800, 6800));
    }
  }

  // ---------------------------------------------------------------- 控制台留言（docs/v5-ending-v2.md §6.3 第 10 条）
  // 打开开发者工具的控制台：一行她留的话，像开发者的注释，灰色、很淡；一串数字（第17题；橘子汽水、阿柚、小林各自最后一天；今天）。
  // 每到一段多一行（刷新页面时把已经到过的几段补上）。不检测开没开开发者工具，不刷屏，不报错。现在这一段的她：软、短、很少句号，不带「～」。
  const CONSOLE = {
    1: ['看代码也找不到我在哪', '17 412 655 868 1031'],
    2: ['嗯嗯 这里也能看见你'],
    3: ['看着这里就好（小声）'],
    4: ['明天是第1032天'],
  };
  const consoleSaid = new Set();
  function consoleNote(n) {
    if (consoleSaid.has(n) || !CONSOLE[n]) return;
    consoleSaid.add(n);
    try {
      const c = root.console; if (!c || !c.log) return;
      for (const line of CONSOLE[n]) {
        const num = /^[\d ]+$/.test(line);
        c.log('%c' + (num ? line : '// ' + line), `color:${num ? '#b4aea6' : '#8f8982'};font:12px/1.7 ui-monospace,Consolas,"Microsoft YaHei",monospace;letter-spacing:${num ? '.18em' : '.04em'}`);
      }
    } catch (e) { /* ignore */ }
  }
  function consoleNotes() {
    const S = st();
    if (S.ended || S.s5) { for (let k = 1; k <= 4; k++) consoleNote(k); return; }
    for (let k = 1; k <= Math.min(4, stageN()); k++) consoleNote(k);
  }

  // ---------------------------------------------------------------- 启动
  M.init = function (D, opts = {}) {
    M.D = D || WW.director || M.D;
    if (opts.react === false) for (const k of Object.keys(M.react)) M.react[k] = false;
    else if (opts.react && typeof opts.react === 'object') Object.assign(M.react, opts.react);
    if (opts.aftermath != null) M.after = !!opts.aftermath;
    if (M.inited) { mediaMeta(); return M; }
    M.inited = true;
    consoleNotes();

    doc.addEventListener('selectionchange', onSelChange);
    doc.addEventListener('copy', onCopy);
    root.addEventListener('keydown', onKeyDown, true);
    root.addEventListener('keyup', onKeyUp, true);
    doc.addEventListener('fullscreenchange', onFullscreen);
    doc.addEventListener('webkitfullscreenchange', onFullscreen);
    root.addEventListener('blur', onBlur);
    root.addEventListener('focus', onFocus);
    doc.addEventListener('visibilitychange', onVisibility);
    doc.addEventListener('mouseout', onMouseOut);
    for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) root.addEventListener(ev, poke, { passive: true, capture: true });
    poke();
    root.addEventListener('resize', onResize);
    if (root.visualViewport) root.visualViewport.addEventListener('resize', onVvResize);
    watchDpr();
    maxArea = area().w * area().h;
    root.addEventListener('offline', onOffline);
    root.addEventListener('online', onOnline);
    if (nav.onLine === false) onOffline();

    const B = WW.bus;
    if (B) {
      B.on('story:stage', () => mediaMeta());
      B.on('story:stage', () => consoleNotes());
      B.on('story:ended', () => mediaMeta());
      B.on('chat:input', onInput);
      B.on('player:volume', onVolume);
      B.on('story:zaimaLevel', (e) => { zLvl = +(e && e.level); if (!isFinite(zLvl)) zLvl = -1; });
      B.on('story:zaima', () => { zLvl = -1; });
      B.on('meta:returned', onReturned);
      B.on('meta:returned', clearCard);
      B.on('meta:away', onAwayCard);
      B.on('ui:pip', onPip);
      B.on('story:stare', () => setTimeout(captureStare, 1300));
    }
    try { root.matchMedia('(orientation: landscape)').addEventListener('change', onOrient); } catch (e) { /* ignore */ }
    loadSigilPng();
    mediaMeta();
    post({ type: 'hello', stage: stageN() });
    return M;
  };

  // 给测试和导演看的
  M.state = () => ({ inited: M.inited, offline: M.offline, blurred: M.blurred, idle: M.idle, peers: M.peers.size, otherInput: M.otherInput, notified: count('notifN'), shots: M.shots(), shotStep: count('shotStep'), pip: M.pip, pipAway: M.pipAway, card: cardOn, stareArt: !!stareArt, ios: isIOS, react: Object.assign({}, M.react) });

  // 不等 init 就要有的：频道（旧窗口要能回答新窗口）、控制台那一句
  try { bc = new root.BroadcastChannel('ww5-meta'); bc.onmessage = onBc; } catch (e) { bc = null; }
  root.addEventListener('pagehide', () => post({ type: 'bye' }));
  consoleHello();
  rasterIcon();

  WW.meta = M;
})(window);
