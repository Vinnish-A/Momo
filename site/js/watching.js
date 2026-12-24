// 她在注意你：第二到第四幕，玩家越积极（WW.attention 的侵入等级），直播间越靠近他正在用的那块地方。
// 只动演出层：不拦输入、不改字、不替玩家发消息，不发事件给 Monet，不出现在可转发的内容里。
//
// 节奏：同一时间只演一招；招与招之间至少隔 20 秒；剧情演出（导演 hold、小游戏、高潮）进行时一律不出。
// 标了 once 的招一局只完整用一次（按会话号记在本地）。
//
// 等级  招
//  1    gaze       你在私聊或提问箱里打字：她停笔，眼睛先过去，头再慢慢跟，你换地方她跟过去，你停手几秒她才回去写
//  1    emptyPen   空椅子时期：你一打字，贴着话筒的写字声就停；你停手，它过一秒又响
//  2    keys       你每敲一下，直播里晚 0.3～0.6 秒传来一声很轻的键盘声，侧屏的光跟着跳一下
//  2    rain       once 回放一暂停，她窗外的雨停在半空，雨声和写字声一起切掉；关掉回放，侧屏上停着你暂停的那一帧
//  2    chair      once 空椅子时期：椅子朝你正在用的那一侧转（动作 empty_chair_yaw，空位期间只有椅子的吱声）
//  3    screen     once 你发出一句私聊，几秒后镜头挪到她的侧屏：上面是你的私聊窗口和你刚发的话；之后只偶尔闪一下
//  3    typist     once 你在私聊里一直打字：侧屏上的像素小人坐在小桌前用你的节奏打，你停手它定住，再转头正对镜头
//  3    （彩蛋）   你在私聊里说过的原话，切到手部机位时她正写在本子上
//  4    pointer    你在私聊里说服某位常驻：一个鼠标指针从直播画面边缘钻出来，移到那人的头像上停两秒，再缩回去
//  4    title      once 你写了又删掉的一句话，在你切走标签页以后，按你的手速一个字一个字打在标签标题上
//  4    hair       once 空椅子时期：你在私聊里打到一半停住，输入框下沿冒出一个湿发的头顶，你一打字它就沉下去
//  5    danmaku    once 你的下一条公屏也飘成弹幕，从她脑后穿过去，别人的照常从她脸前飞
//  6    press      once 她按住侧屏，你刚发出的私聊气泡被从背面按下去，留下一块油印（动作 touch_side_monitor）
//  7    fingers    once 四根苍白的指尖从你的私聊输入框上沿后面扣过来，压在框面上留下湿痕，你每按一个键就收紧一点（canvas 画；动作 hand_below_frame）
//  不看等级
//       ram        once 第四幕第一个常驻快松口（Monet 视图的 wavering），你正在他的私聊里打字：写字声先停，她的脸从这个窗口后面撞上来。
//                  快说动人就一定有，别的招都让着它（正文第四幕阶段四第 4 小节）
// 她的身体动作先向 WW.action 请求（attention_glance / empty_chair_yaw / touch_side_monitor / hand_below_frame），
// 这些动作还没做出来，返回空位时用舞台现有的看向、停笔、转头接上；动作做出来以后自动用真动作。
(function (root) {
  'use strict';
  const WW = root.WW;
  const doc = root.document;
  const bus = WW.bus;
  const A = () => WW.attention;
  const S = () => WW.stage;
  const D = () => WW.director;
  const R = (a, b) => a + Math.random() * (b - a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const now = () => performance.now();
  const GAP = 20000;
  const LEVEL = { gaze: 1, emptyPen: 1, keys: 2, rain: 2, chair: 2, screen: 3, typist: 3, pointer: 4, title: 4, hair: 4, danmaku: 5, press: 6, fingers: 7 };
  const ONCE = new Set(['rain', 'chair', 'screen', 'typist', 'title', 'hair', 'danmaku', 'ram', 'press', 'fingers']);
  const COOL = { gaze: 40000, keys: 40000, pointer: 60000, flash: 180000 };

  const M = { busy: null, lastEnd: -1e9, last: {}, log: [], sid: null, used: new Set() };
  function usedSet() {
    const sid = WW.api.getSid();
    if (sid !== M.sid) { M.sid = sid; M.used = new Set(WW.store.get('watching:' + sid) || []); }
    return M.used;
  }
  function note(move, phase, extra) {
    const item = { t: Date.now(), move, phase, ...extra };
    M.log.push(item);
    bus.emit('watching:move', item);
  }
  // 你正在打字的这个私聊对象快松口了，那一下还没来过
  const ramDue = () => {
    const s = WW.story.current, r = A().region();
    return s?.act === 'IV' && s.node === 'negotiate' && !s.away && r.region === 'dm' && s.wavering.includes(r.to) && !usedSet().has('ram');
  };
  // 标签页切走时只有 title 这一招能演（它就是演给切走的你看的）
  function quiet(name) {
    const d = D();
    return !d || (name !== 'ram' && ramDue()) || d.hold || d.gameOn || WW.games?.running || WW.climax?.running || d.st.ended || (doc.hidden && name !== 'title') || !(d.st.stage >= 2 && d.st.stage <= 4);
  }
  function can(name) {
    if (M.busy || quiet(name) || A().level() < LEVEL[name]) return false;
    if (name !== 'title' && now() - M.lastEnd < GAP) return false;   // 标题是演给不在看页面的你，不用跟上一招隔开
    if (ONCE.has(name) && usedSet().has(name)) return false;
    return !(COOL[name] && now() - (M.last[name] || -1e9) < COOL[name]);
  }
  function begin(name, extra) {
    M.busy = name; M.last[name] = now();
    if (ONCE.has(name)) { usedSet().add(name); WW.store.set('watching:' + M.sid, [...M.used]); }
    note(name, 'start', extra);
  }
  // 这一招没演成（动作被占着、或者还没伸出画面就被打断）：不算用过，下次还能出
  function unuse(name) {
    usedSet().delete(name);
    WW.store.set('watching:' + M.sid, [...M.used]);
  }
  function end(name, extra) {
    if (M.busy !== name) return;
    M.busy = null; M.lastEnd = now();
    note(name, 'end', extra);
  }
  const present = () => !D().herAway && D().cam !== 'hand' && !WW.action.busy();
  const pending = (name) => A().level() >= LEVEL[name] && !usedSet().has(name);

  // ---------------------------------------------------------------- 她的视线
  // 先请求动作 attention_glance（target 每帧重取，control.release 置真时收回）；空位时用舞台现有的停笔和看向页面
  function pagePoint() { const p = A().spot(); return p && S().pagePoint(p.x, p.y); }
  function outside(p) {
    const r = doc.getElementById('player').getBoundingClientRect();
    return p.x < r.left || p.x > r.right || p.y < r.top || p.y > r.bottom;
  }
  async function look(p, slowHead) {
    S().lookAtPage(p.x, p.y, { head: 0, hold: 2600, slow: 0.35 });
    if (!outside(p)) return;
    await sleep(R(700, 1000));
    S().lookAtPage(p.x, p.y, { head: 0.5, hold: 2600, slow: slowHead });
  }
  async function follow(name, stillGoing, o = {}) {
    const control = { release: false };
    const run = WW.action.perform({ id: 'attention_glance', args: { target: o.target || pagePoint, control } });
    if (await Promise.race([run, sleep(50).then(() => null)]) === null) {   // 真动作在做：等你停手再让它收回
      while (stillGoing()) await sleep(500);
      control.release = true;
      await run;
      return;
    }
    await sleep(R(600, 1100));
    const own = !S().penResting && S().penRest(true, { look: null });
    note(name, 'pen_stop');
    await sleep(R(450, 800));
    let spot = o.spot ? o.spot() : A().spot();
    let region = spot.region;
    await look(spot, 0.9);
    note(name, 'look', { region });
    while (stillGoing()) {
      await sleep(1000);
      spot = o.spot ? o.spot() : A().spot();
      if (spot.region !== region) {
        await sleep(R(500, 800));            // 先顿一下，再跟过去
        region = spot.region;
        note(name, 'follow', { region });
        await look(spot, 1.1);
      } else S().lookAtPage(spot.x, spot.y, { head: outside(spot) ? 0.5 : 0, hold: 2600, slow: 0.9 });
    }
    await sleep(2700);                       // 视线自己落回纸面，然后才接着写
    if (own) S().penRest(false);
    note(name, 'back');
  }

  // ---------------------------------------------------------------- 1 gaze
  async function gaze() {
    begin('gaze', { region: A().region().region });
    const idle = R(3500, 5000);
    await follow('gaze', () => A().idleMs() < idle && !quiet() && !D().herAway);
    end('gaze');
  }

  // ---------------------------------------------------------------- 2 keys
  // 键盘回声是底噪，不算一招：不占用"同一时间只演一招"，也不推迟下一招
  let keysOn = false;
  function keys() {
    M.last.keys = now();
    keysOn = true;
    note('keys', 'start');
  }
  bus.on('attention:key', () => {
    if (!keysOn) return;
    setTimeout(() => { WW.audio.key({ room: true, gain: -14 }); S().monitorFlash(); }, R(300, 600));
  });

  // ---------------------------------------------------------------- 1 emptyPen / 2 chair / 4 hair：空椅子时期
  const emptyNow = () => D().herAway && D().st.stage === 4 && WW.story.current?.node === 'empty';
  const E = { penOff: false, cycles: 0, penT: 0, turns: 0, lastRegion: null };
  function emptyKey() {
    if (!emptyNow() || quiet() || A().level() < LEVEL.emptyPen) return;
    clearTimeout(E.penT);
    if (!E.penOff) { E.penOff = true; WW.audio.pen(false); note('emptyPen', 'stop'); }
  }
  function emptyIdle() {
    if (!E.penOff) return;
    E.penT = setTimeout(() => {
      E.penOff = false;
      if (!emptyNow()) return;
      if (++E.cycles === 3) { WW.audio.sfx('pen_tap', { gain: -16, room: true }); note('emptyPen', 'tap'); }
      WW.audio.pen(true);
      note('emptyPen', 'resume');
    }, 1000);
  }
  async function chair(region) {
    begin('chair', { region });
    const side = region === 'dm' || region === 'public' || region === 'board' ? 'right' : 'down';
    let r = await WW.action.perform({ id: 'empty_chair_yaw', args: { deg: side === 'right' ? 15 : 0, ms: 3000 } });
    while (r.busy) {                         // act4_empty_turn 之类正在演：等它演完再转
      await WW.action.settled();
      if (!emptyNow() || quiet('chair')) { unuse('chair'); end('chair', { side, skipped: true }); return; }
      r = await WW.action.perform({ id: 'empty_chair_yaw', args: { deg: side === 'right' ? 15 : 0, ms: 3000 } });
    }
    if (r.slot) {
      for (let i = 0; i < 2; i++) { WW.audio.sfx('chair', { gain: -16, room: true }); await sleep(R(1100, 1500)); }
    }
    if (++E.turns < 2) { usedSet().delete('chair'); }
    end('chair', { side, slot: !!r.slot });
  }
  async function hair() {
    begin('hair');
    const box = doc.querySelector('#chat .ci-box').getBoundingClientRect();
    const cv = doc.createElement('canvas');
    const w = 96, h = 12;
    cv.width = w * 2; cv.height = h * 2;
    Object.assign(cv.style, { position: 'fixed', left: `${box.left + box.width * 0.58}px`, top: `${box.bottom}px`, width: `${w}px`, height: `${h}px`, pointerEvents: 'none', zIndex: '30' });
    doc.body.append(cv);
    const c = cv.getContext('2d');
    const lock = new Image(); lock.src = '/img/breach/hair_2.png';
    await lock.decode();
    let k = 0, want = 1;
    const t0 = now();
    WW.audio.sfx('breath_in', { gain: -20, scripted: true });
    const draw = () => {
      c.clearRect(0, 0, cv.width, cv.height);
      const rise = 8 * k * 2;                // 冒出来 6～10 像素
      c.save();
      c.beginPath(); c.ellipse(w, cv.height + 34 - rise, 62, 40, 0, Math.PI, 0); c.closePath(); c.clip();
      c.fillStyle = '#1c1715'; c.fillRect(0, 0, cv.width, cv.height);
      for (let x = -24; x < cv.width; x += 22) c.drawImage(lock, 0, 300, 187, 400, x, cv.height - rise - 4, 34, 90);   // 发缝朝中间分开
      c.globalAlpha = 0.35; c.strokeStyle = '#a9b6c8'; c.lineWidth = 1.2;                                                // 湿的反光
      c.beginPath(); c.ellipse(w - 6, cv.height + 34 - rise + 4, 44, 34, 0, Math.PI * 1.22, Math.PI * 1.42); c.stroke();
      c.restore();
    };
    let last = now();
    await new Promise((res) => {
      const tick = () => {
        if (A().typing() || now() - t0 > 12000 || !emptyNow()) want = 0;
        const dt = now() - last; last = now();
        k += (want - k) * (1 - Math.exp(-dt / (want ? 900 : 350)));   // 慢慢冒上来，一打字就沉下去
        draw();
        if (want === 0 && k < 0.02) return res();
        requestAnimationFrame(tick);
      };
      tick();
    });
    cv.remove();
    end('hair');
  }

  // ---------------------------------------------------------------- 2 rain：暂停回放，雨也停
  const RN = { paused: false, frame: null, holdT: 0, on: false };
  bus.on('vod:pause', ({ manual }) => {
    if (!manual || RN.on || !can('rain')) return;   // 播完自己停下的不算，那会儿有别的要演
    RN.frame = WW.vod.stage ? WW.vod.stage.snapshot({ width: 640, height: 360, type: 'image/jpeg', quality: 0.8 }) : null;
    begin('rain');
    RN.on = true;
    S().rainHold(true); WW.audio.setRain(false); WW.audio.pen(false);
    RN.own = !D().herAway && !S().penResting && S().penRest(true, { look: null });
    RN.holdT = setTimeout(rainBack, 40000);
  });
  function rainBack() {
    if (!RN.on) return;
    clearTimeout(RN.holdT);
    RN.on = false;
    S().rainHold(false); WW.audio.setRain(true);
    if (!D().herAway) WW.audio.pen(true);
    if (RN.own) S().penRest(false);
    note('rain', 'resume');
  }
  bus.on('vod:play', rainBack);
  bus.on('vod:close', () => {
    const was = M.busy === 'rain';
    rainBack();
    if (!was) return;
    if (!RN.frame) { end('rain', { frame: false }); return; }
    const im = new Image(); im.src = RN.frame;
    WW.sidescreen.show('frame', { image: im, ms: 8000 });
    note('rain', 'frame');
    setTimeout(() => end('rain'), 8000);
  });

  // ---------------------------------------------------------------- 3 screen：她的侧屏上是你的私聊
  async function screen(to) {
    begin('screen', { to });
    const shown = WW.sidescreen.show('mirror', { to, ms: 14000 });
    S().headTo('monitor', { ms: 1800, hold: 9000 });
    await sleep(1400);
    await S().dolly('monitor', 3200);
    note('screen', 'close');
    await sleep(3800);
    await S().dolly('back', 2800);
    WW.sidescreen.clear(shown);
    S().headTo(null);
    end('screen');
  }
  function screenFlash(to) {
    M.last.flash = now();
    WW.sidescreen.show('mirror', { to, ms: 3000 });
    note('screen', 'flash', { to });
  }

  // ---------------------------------------------------------------- 3 typist：侧屏里的像素小人用你的节奏打字
  async function typist() {
    begin('typist');
    const shown = WW.sidescreen.show('typist');
    let glance = now() + R(2500, 4000);
    while (A().idleMs() < 8000 && !quiet()) {
      await sleep(300);
      if (now() > glance && present()) { S().headTo('monitor', { ms: 1200, hold: 1500 }); glance = now() + R(5000, 8000); note('typist', 'glance'); }
    }
    WW.sidescreen.typistTurn();
    note('typist', 'turn');
    await sleep(1600);
    WW.sidescreen.clear(shown);
    end('typist');
  }

  // ---------------------------------------------------------------- 彩蛋：本子上的私聊原话（只在手部机位）
  const egg = { text: null, done: new Set() };
  bus.on('ui:cam', ({ cam }) => {
    if (cam !== 'hand' || !egg.text || egg.done.has(egg.text) || quiet()) return;
    const text = egg.text;
    egg.done.add(text);
    setTimeout(() => {
      const st = S().notebook.state();
      const lines = st ? [...(st.pages[st.page]?.lines || [])] : [];
      S().notebook({ pages: [{ lines: [...lines, '', text] }], flipTo: 0 });
      note('egg', 'write', { text });
    }, 400);
  });

  // ---------------------------------------------------------------- 4 pointer：第二个指针
  const ARROW = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="26" viewBox="0 0 18 26"><path d="M1 1 L1 20 L6 15.5 L9.6 24 L13 22.6 L9.4 14.2 L16 14.2 Z" fill="#f4f4f4" stroke="#1a1a1a" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  async function pointer(to) {
    const av = [...doc.querySelectorAll('#chat .dm-contact')].find((b) => b.textContent.trim() === to)?.querySelector('img');
    if (!av) return;
    begin('pointer', { to });
    const pr = doc.getElementById('player').getBoundingClientRect();
    const el = doc.createElement('div');
    el.innerHTML = ARROW;
    Object.assign(el.style, { position: 'fixed', left: '0', top: '0', width: '18px', height: '26px', pointerEvents: 'none', zIndex: '2147480000', opacity: '0', filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.35))' });
    doc.body.append(el);
    const a = { x: pr.right - 10, y: pr.top + pr.height * R(0.28, 0.4) };
    const at = (x, y, o) => { el.style.transform = `translate(${x}px,${y}px)`; if (o != null) el.style.opacity = String(o); };
    const path = async (from, toPt, ms, fade) => {
      const t0 = now(), bend = R(-40, 40);
      await new Promise((res) => {
        const tick = () => {
          const u = Math.min(1, (now() - t0) / ms), k = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
          const x = from.x + (toPt.x - from.x) * k + Math.sin(u * Math.PI) * bend + Math.sin(u * 23) * 0.8;
          const y = from.y + (toPt.y - from.y) * k + Math.sin(u * 17) * 0.8;
          at(x, y, fade ? fade(u) : null);
          if (u < 1) requestAnimationFrame(tick); else res();
        };
        tick();
      });
    };
    at(a.x, a.y, 0);
    const r = av.getBoundingClientRect(), b = { x: r.left + r.width * 0.55, y: r.top + r.height * 0.5 };
    await path(a, b, R(4200, 5200), (u) => Math.min(1, u * 6));
    note('pointer', 'on_avatar', { to, x: Math.round(b.x), y: Math.round(b.y) });
    const t0 = now();
    while (now() - t0 < 2000) { at(b.x + R(-0.6, 0.6), b.y + R(-0.6, 0.6)); await sleep(120); }
    await path(b, a, R(2600, 3200), (u) => (u > 0.85 ? (1 - u) / 0.15 : 1));
    el.remove();
    end('pointer', { to });
  }

  // ---------------------------------------------------------------- 4 title：标签页标题打出你删掉的话
  const TT = { text: null, to: null, gaps: [], typing: [], worker: null, timer: 0, icon: null };
  bus.on('attention:key', ({ channel }) => { if (channel === 'dm' || channel === 'qbox') { TT.typing.push(now()); if (TT.typing.length > 80) TT.typing.shift(); } });
  bus.on('attention:dropped', ({ channel, to, text }) => {
    if (!['dm', 'qbox'].includes(channel) || [...text].length < 6 || !WW.traces.safe(text)) return;
    const gaps = TT.typing.slice(-[...text].length - 1).map((t, i, a) => (i ? Math.min(1200, t - a[i - 1]) : 0)).slice(1);
    Object.assign(TT, { text, to: channel === 'dm' ? to : null, gaps });
  });
  doc.addEventListener('visibilitychange', () => {
    if (!doc.hidden) { titleBack(); return; }
    if (!TT.text || A().level() < LEVEL.title || usedSet().has('title')) return;
    clearTimeout(TT.timer);
    const left = Date.now();
    const wait = () => {                       // 切走 5 秒以后，等手上那一招演完再打
      if (!doc.hidden || !TT.text) return;
      if (Date.now() - left >= 5000 && can('title')) titleType(); else TT.timer = setTimeout(wait, 1000);
    };
    TT.timer = setTimeout(wait, 5000);
  });
  function titleType() {
    begin('title', { text: TT.text });
    const chars = [...TT.text];
    const gaps = chars.map((_, i) => TT.gaps[i] || 260);
    WW.ui.setTitle('|');
    const link = doc.querySelector('link[rel~="icon"]');
    const av = TT.to && [...doc.querySelectorAll('#chat .dm-contact')].find((b) => b.textContent.trim() === TT.to)?.querySelector('img');
    if (link && av) { TT.icon = link.href; link.href = av.src; }
    // 后台标签页的定时器被限到每秒一次，计时放进 Worker
    TT.worker = new Worker(URL.createObjectURL(new Blob(['onmessage=e=>{const g=e.data;let i=0;const f=()=>{postMessage(++i);if(i<g.length)setTimeout(f,g[i]);};setTimeout(f,g[0]);}'], { type: 'text/javascript' })));
    TT.worker.onmessage = (e) => { WW.ui.setTitle(chars.slice(0, e.data).join('') + '|'); };
    TT.worker.postMessage([900, ...gaps.slice(1)]);
    TT.text = null;
  }
  function titleBack() {
    clearTimeout(TT.timer);
    if (!TT.worker) return;
    TT.worker.terminate(); TT.worker = null;
    WW.ui.setTitle(null);
    if (TT.icon) { doc.querySelector('link[rel~="icon"]').href = TT.icon; TT.icon = null; }
    end('title');
  }

  // ---------------------------------------------------------------- 5 danmaku：你的弹幕从她脑后穿过去
  bus.on('attention:sent', ({ channel, text }) => {
    if (channel !== 'public' || !can('danmaku')) return;
    begin('danmaku', { text });
    WW.ui.live.danmaku.push(text, { force: true });   // 你自己的这一条也飘进画面
    const t0 = now();
    const find = () => {
      const node = [...doc.querySelectorAll('#player .dm')].find((n) => n.textContent === text && !n.dataset.behind);
      if (node) { behind(node); return; }
      if (now() - t0 < 6000) requestAnimationFrame(find); else end('danmaku', { missed: true });
    };
    find();
  });
  function behind(node) {
    node.dataset.behind = '1';
    let muffled = false;
    const tick = () => {
      if (!node.isConnected) { end('danmaku'); return; }
      const f = S().faceAt(), r = node.getBoundingClientRect();
      if (f && f.visible) {
        const x = f.px - r.left, y = f.py - r.top, rx = f.rpx * 1.45, ry = f.rpx * 1.9;
        const sx = f.rpx * 3.4, sy = f.rpx * 1.9, shy = y + f.rpx * 2.9;
        const m = `radial-gradient(${rx}px ${ry}px at ${x}px ${y}px, transparent 96%, #000 100%), radial-gradient(${sx}px ${sy}px at ${x}px ${shy}px, transparent 96%, #000 100%)`;
        node.style.webkitMaskImage = node.style.maskImage = m;
        node.style.webkitMaskComposite = 'source-in'; node.style.maskComposite = 'intersect';
        const over = r.right > f.px - rx && r.left < f.px + rx;
        if (over && !muffled) { muffled = true; WW.audio.muffle(true); setTimeout(() => WW.audio.muffle(false), 500); note('danmaku', 'behind'); }
      }
      requestAnimationFrame(tick);
    };
    tick();
  }

  // ---------------------------------------------------------------- ram：她的脸从私聊窗口后面撞上来
  // 你在快松口的那个人的私聊里打字：她先搁笔，写字声没了；你再打两秒多，某一下按键她就撞上来。
  // 只有聊天这一个窗口鼓起来，网页不动；输入框不碰，字和焦点都在。然后她坐回去，不写字，看着你，等你看过来。
  const arm = { at: 0, own: false, plate: null };
  function disarm() {
    if (!arm.at) return;
    arm.at = 0; arm.plate = null;
    if (arm.own) S().penRest(false);
  }
  bus.on('attention:key', () => {
    if (!ramDue() || M.busy || quiet('ram') || !present()) return;
    if (!arm.at) {
      arm.at = now();
      arm.own = !S().penResting && S().penRest(true, { look: null });
      const r = doc.querySelector('#chat .dm-panel').getBoundingClientRect(), k = Math.min(2, root.devicePixelRatio || 1);
      arm.plate = S().facePlate(Math.round(r.width * k), Math.round(r.height * k));
    } else if (now() - arm.at > 2400) ram();
  });
  async function ram() {
    begin('ram', { to: A().region().to });
    const { plate, own } = arm;
    arm.at = 0; arm.plate = null;
    const chat = doc.getElementById('chat'), panel = chat.querySelector('.dm-panel'), d = D();
    d.herStaring = true;
    plate.className = 'ram-face';
    panel.append(plate);
    const bend = WW.pressure.bulge(0.5, 0.45, chat);
    chat.classList.add('is-rammed');
    S().hideHer(true, { ms: 0 });
    WW.audio.sfx('pound_heavy', { bus: 'fx', gain: 3 });
    WW.audio.sting({ pre: 0 });
    const t0 = now();
    await new Promise((res) => {
      const tick = () => {
        const t = (now() - t0) / 1000, ring = Math.exp(-6 * t) * Math.cos(38 * t), out = Math.max(0, 1 - Math.max(0, t - 0.72) / 0.1);
        chat.style.transform = `scale(${1 + (0.05 + 0.07 * ring) * out})`;
        plate.style.transform = `scale(${(1.04 + 0.16 * Math.abs(ring)) * (0.8 + 0.2 * out)})`;
        plate.style.opacity = out;
        bend.set((0.5 + 0.6 * ring) * out);
        if (t < 0.82) requestAnimationFrame(tick); else res();
      };
      tick();
    });
    chat.style.transform = ''; chat.classList.remove('is-rammed'); plate.remove(); bend.remove();
    await sleep(500);
    S().hideHer(false, { ms: 0 });
    S().snapStare(90000);
    note('ram', 'seated');
    const back = now(), seen = () => A().region().region === 'stream' || A().idleMs() > 8000;   // 手机上没有鼠标：停手 8 秒就当他抬头了
    while (!seen() && !quiet('ram') && now() - back < 60000) await sleep(100);
    if (seen()) { note('ram', 'seen'); await sleep(3500); }
    S().snapStare(16);
    if (own) S().penRest(false);
    d.herStaring = false;
    end('ram');
  }

  // ---------------------------------------------------------------- 6 press：她按住侧屏，你的气泡被按下去
  const DENT = 'radial-gradient(circle at 50% 46%, rgba(40,30,30,.30), rgba(40,30,30,.10) 48%, rgba(255,255,255,.55) 64%, transparent 72%), repeating-radial-gradient(ellipse 58% 70% at 50% 55%, rgba(60,40,40,.10) 0 1px, transparent 1px 3px)';
  const OIL = 'radial-gradient(ellipse 50% 62% at 50% 55%, rgba(255,250,240,.5), rgba(200,185,170,.22) 58%, transparent 72%), repeating-radial-gradient(ellipse 58% 70% at 50% 55%, rgba(90,75,60,.13) 0 1px, transparent 1px 3px)';
  const oil = { text: null, obs: null };
  function mark(bubble, bg) {
    let d = bubble.querySelector(':scope > i.ww-dent');
    if (!d) {
      d = doc.createElement('i'); d.className = 'ww-dent';
      Object.assign(d.style, { position: 'absolute', left: '50%', top: '50%', width: '42px', height: '42px', margin: '-21px 0 0 -21px', borderRadius: '50%', pointerEvents: 'none' });
      bubble.style.position = 'relative'; bubble.append(d);
    }
    d.style.background = bg;
    return d;
  }
  const myBubbles = () => [...doc.querySelectorAll('#chat .dm-panel .dm-msg.is-me .dmm-bubble')];
  async function press(to) {
    const bubble = myBubbles().pop();
    if (!bubble) return;
    begin('press', { to });
    oil.text = bubble.querySelector('.dmm-text').textContent;
    const dent = mark(bubble, DENT);
    Object.assign(dent.style, { transform: 'scale(.4)', opacity: '0', transition: 'transform .5s ease-out, opacity .3s' });
    const control = { release: false };
    const touch = () => {
      WW.audio.sfx('ib_glass_palm_press', { gain: -18, scripted: true });
      dent.style.opacity = '1'; dent.style.transform = 'scale(1)';
      bubble.style.transition = 'box-shadow .5s, transform .5s';
      bubble.style.boxShadow = 'inset 0 2px 9px rgba(40,25,25,.28)'; bubble.style.transform = 'scale(.985)';
      note('press', 'touch');
    };
    const slide = () => { dent.style.transition = 'transform .5s ease-in-out'; dent.style.transform = 'translateY(6px) scale(1)'; };
    const r = await WW.action.perform({ id: 'touch_side_monitor', args: { hold: 3000, onTouch: touch, onSlide: slide, control } });
    if (r.slot) {
      S().headTo('monitor', { ms: 1000, hold: 5000 });
      await sleep(1200); touch();
      await sleep(2500); slide();
      await sleep(600);
    }
    // 松手：凹陷弹回，留下一块淡淡的油印；私聊列表重画以后也还在那条上
    bubble.style.boxShadow = ''; bubble.style.transform = '';
    dent.style.transition = 'transform .25s'; dent.style.transform = 'translateY(6px) scale(1.1)';
    mark(bubble, OIL);
    const panel = doc.querySelector('#chat .dm-panel');
    oil.obs = new MutationObserver(() => {
      const b = myBubbles().find((n) => n.querySelector('.dmm-text')?.textContent === oil.text);
      if (b && !b.querySelector(':scope > i.ww-dent')) mark(b, OIL).style.transform = 'translateY(6px) scale(1.1)';
    });
    oil.obs.observe(panel, { childList: true, subtree: true });
    S().headTo(null);
    end('press', { slot: !!r.slot });
  }
  bus.on('story:stage', ({ stage }) => {
    if (stage === 4 || !oil.obs) return;
    oil.obs.disconnect(); oil.obs = null;
    for (const n of doc.querySelectorAll('#chat .dm-panel i.ww-dent')) n.remove();
  });

  // ---------------------------------------------------------------- 7 fingers：四根手指扣住你的输入框
  // 四根指尖（canvas 画，不用素材）：手在输入框后面，手指从上沿扣过来——上沿上面只露出弯过来的指背，
  // 指尖朝下弯着压在框面上，看得到指甲。E：输入框上沿在画布里的 y；f.k 伸出来的程度（0 还在框后面），grip 收紧的程度（0..1）。
  const FINGERS = [
    { x: 20, w: 13, H: 6, L: 20, rot: 0.12 },        // 食指
    { x: 33.2, w: 14.2, H: 8, L: 25, rot: 0.02 },    // 中指最长
    { x: 46.8, w: 13.4, H: 7, L: 22.5, rot: -0.06 },
    { x: 59.6, w: 10.8, H: 4.5, L: 15.5, rot: -0.2 }, // 小指短一截，往外撇
  ];
  function fingerPath(c, f, E, L, H, w) {
    const x = f.x, wk = w * 0.5, wt = w * 0.41, tipY = E + L - wt * 1.02;
    c.beginPath();
    c.moveTo(x - wk, E + 2);
    c.bezierCurveTo(x - wk, E - H * 0.7, x - w * 0.3, E - H, x, E - H);                                    // 弯过上沿的指背
    c.bezierCurveTo(x + w * 0.3, E - H, x + wk, E - H * 0.7, x + wk, E + 2);
    c.bezierCurveTo(x + wk + 0.2, E + L * 0.3, x + wt + 0.4, tipY - L * 0.25, x + wt, tipY);                // 远端指节往下收
    c.ellipse(x, tipY, wt, wt * 1.08, 0, 0, Math.PI);                                                       // 指腹朝下的圆头
    c.bezierCurveTo(x - wt - 0.4, tipY - L * 0.25, x - wk - 0.2, E + L * 0.3, x - wk, E + 2);
    c.closePath();
    return { tipY, wt, wk };
  }
  // 固定的皮肤噪点（同一根手指每帧一样，不闪）
  const GRAIN = FINGERS.map((f, i) => { let s = 1234 + i * 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return Array.from({ length: 90 }, () => [r() - 0.5, r(), r()]); });
  function paintFingers(c, E, list, grip, t, wet) {
    for (const m of wet) {                       // 指腹压过的湿痕，松手以后慢慢干
      if (m.a <= 0) continue;
      c.save(); c.globalAlpha = m.a;
      const g = c.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
      g.addColorStop(0, 'rgba(70,92,104,.22)'); g.addColorStop(0.65, 'rgba(70,92,104,.13)'); g.addColorStop(1, 'rgba(70,92,104,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(m.x, m.y, m.r * 0.9, m.r * 1.15, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(m.x - m.r * 0.45, m.y + m.r * 0.2); c.quadraticCurveTo(m.x - m.r * 0.5, m.y + m.r * 0.7, m.x - m.r * 0.2, m.y + m.r * 0.95); c.stroke();
      if (m.drop != null) {                      // 一滴顺着框面往下淌
        const dy = m.y + m.r * 1.1 + m.drop;
        c.fillStyle = 'rgba(70,92,104,.16)'; c.fillRect(m.x + m.r * 0.25 - 0.5, m.y + m.r * 0.6, 1, dy - m.y - m.r * 0.6);
        c.fillStyle = 'rgba(70,92,104,.32)'; c.beginPath(); c.ellipse(m.x + m.r * 0.25, dy, 1.4, 1.9, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(m.x + m.r * 0.25 - 0.5, dy - 0.7, 0.45, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }
    for (const i of [3, 0, 2, 1]) {                // 中指压在最上面
      const f = list[i];
      if (f.k <= 0.01) continue;
      const k = f.k, g1 = grip * (i === 1 || i === 2 ? 1 : 0.75);
      const L = f.L * Math.min(1, k * 1.2) + g1 * 2.4, H = f.H * Math.min(1, 0.3 + k) + g1 * 1.2, w = f.w * (1 - g1 * 0.05);
      c.save();
      c.translate(f.x + Math.sin(t / 190 + i * 1.7) * 0.15, E); c.rotate(f.rot - g1 * f.rot * 0.25); c.translate(-f.x, -E);
      c.save(); c.filter = 'blur(1.8px)';                                                                    // 压在框面上的影子
      c.fillStyle = `rgba(18,24,28,${0.3 + g1 * 0.25})`;
      c.beginPath(); c.ellipse(f.x + 0.8, E + L - 0.5, w * 0.4, 2.6 + g1 * 0.8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(18,24,28,.25)'; c.fillRect(f.x - w * 0.5, E + 1, w, 2.4);
      c.restore();
      const p = fingerPath(c, f, E, L, H, w);
      c.save(); c.clip();
      const sk = c.createLinearGradient(f.x - p.wk, 0, f.x + p.wk, 0);                                     // 苍白、偏青灰的皮肤，圆柱明暗
      sk.addColorStop(0, '#66737a'); sk.addColorStop(0.16, '#8f9ca2'); sk.addColorStop(0.42, '#c3cbcd'); sk.addColorStop(0.58, '#bfc8cb');
      sk.addColorStop(0.84, '#8c989e'); sk.addColorStop(1, '#5d6970');
      c.fillStyle = sk; c.fillRect(f.x - 20, E - H - 2, 40, L + H + 6);
      const v = c.createLinearGradient(0, E - H, 0, E + L);                                                  // 上面退到框后面发暗，指尖充血发一点粉
      v.addColorStop(0, 'rgba(16,20,24,.55)'); v.addColorStop(0.28, 'rgba(16,20,24,.05)'); v.addColorStop(0.75, 'rgba(190,160,170,0)');
      v.addColorStop(1, `rgba(196,168,176,${0.22 + g1 * 0.12})`);
      c.fillStyle = v; c.fillRect(f.x - 20, E - H - 2, 40, L + H + 6);
      c.fillStyle = `rgba(236,240,240,${0.16 + g1 * 0.3})`;                                                // 指节弯过上沿处的高光，攥紧时发白
      c.beginPath(); c.ellipse(f.x - w * 0.08, E - H * 0.45, w * 0.28, H * 0.32, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(48,58,64,${0.2 + g1 * 0.15})`; c.lineWidth = 0.5;                               // 远端指节的横纹，不齐
      for (let j = 0; j < 3; j++) {
        const [a1, a2, a3] = GRAIN[i][j], y = E + 2.2 + j * 1.6 + a2 * 0.6, rw = w * (0.2 + a3 * 0.08);
        c.beginPath(); c.moveTo(f.x - rw + a1 * 2, y); c.quadraticCurveTo(f.x + a1 * 3, y - 1.1 - a2, f.x + rw * (0.6 + a3 * 0.4), y + a1); c.stroke();
      }
      for (const [gx, gy, ga] of GRAIN[i]) {                                                                // 皮肤的细纹和斑点
        c.fillStyle = `rgba(${ga > 0.5 ? '40,50,56' : '235,240,240'},${0.025 + ga * 0.03})`;
        c.fillRect(f.x + gx * w, E - H + gy * (L + H), 0.45, 0.45);
      }
      c.strokeStyle = 'rgba(245,250,252,.32)'; c.lineWidth = 0.55;                                          // 皮肤是湿的：顺着指侧一道反光
      c.beginPath(); c.moveTo(f.x + w * 0.24, E + 2.5); c.quadraticCurveTo(f.x + w * 0.31, E + L * 0.5, f.x + p.wt * 0.55, p.tipY + p.wt * 0.2); c.stroke();
      const top = c.createLinearGradient(0, E - H, 0, E - H * 0.2);                                         // 指背顶上没入框后面的暗处
      top.addColorStop(0, 'rgba(12,16,20,.45)'); top.addColorStop(1, 'rgba(12,16,20,0)');
      c.fillStyle = top; c.fillRect(f.x - 20, E - H - 2, 40, H * 0.9);
      const nw = p.wt * 1.28, ny0 = E + L * 0.47, ny1 = p.tipY + p.wt * 0.72;                                  // 指甲：短，甲根一道弧，甲缘发白
      if (ny1 - ny0 > 3) {
        c.beginPath();
        c.moveTo(f.x - nw / 2, ny0 + 1.4);
        c.quadraticCurveTo(f.x, ny0 - 1.3, f.x + nw / 2, ny0 + 1.4);
        c.bezierCurveTo(f.x + nw / 2 + 0.2, ny1 - nw * 0.5, f.x + nw * 0.35, ny1, f.x, ny1);
        c.bezierCurveTo(f.x - nw * 0.35, ny1, f.x - nw / 2 - 0.2, ny1 - nw * 0.5, f.x - nw / 2, ny0 + 1.4);
        c.closePath();
        const nl = c.createLinearGradient(0, ny0, 0, ny1);
        nl.addColorStop(0, 'rgba(140,146,148,.9)'); nl.addColorStop(0.22, 'rgba(184,188,186,.85)'); nl.addColorStop(0.8, 'rgba(198,198,192,.85)');
        nl.addColorStop(0.93, 'rgba(222,222,212,.92)'); nl.addColorStop(1, 'rgba(232,231,222,.95)');
        c.fillStyle = nl; c.fill();
        c.strokeStyle = 'rgba(70,80,86,.32)'; c.lineWidth = 0.5; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 0.6;
        c.beginPath(); c.moveTo(f.x - nw * 0.2, ny0 + 2.2); c.quadraticCurveTo(f.x - nw * 0.24, (ny0 + ny1) / 2, f.x - nw * 0.14, ny1 - 1.6); c.stroke();
      }
      c.restore();
      c.strokeStyle = 'rgba(36,44,50,.28)'; c.lineWidth = 0.5;
      fingerPath(c, f, E, L, H, w); c.stroke();
      c.restore();
    }
  }

  async function fingers() {
    begin('fingers');
    const control = { release: false };
    let offframe = false;
    let over = false;                        // 动作已经结束：做完、被打断，或者根本没开始（在忙）
    const r = WW.action.perform({ id: 'hand_below_frame', args: { hold: 25000, control, onOffframe: () => { offframe = true; } } });
    r.then(() => { over = true; });
    const slot = (await Promise.race([r, sleep(50).then(() => null)]))?.slot;
    if (slot) {
      const box = doc.querySelector('#chat .ci-box').getBoundingClientRect();
      S().lookAtPage(box.left + box.width / 2, box.top, { head: 0.25, hold: 30000, slow: 0.8 });
      await sleep(1500);
      offframe = true;
    } else while (!offframe && !over) await sleep(50);
    if (!offframe) { unuse('fingers'); end('fingers', { skipped: true }); return; }   // 手还没伸出画面就停了：指尖不出来
    const b = doc.querySelector('#chat .ci-box').getBoundingClientRect();
    const W = 80, E = 14, Hh = 52, dpr = 3, SC = 1.4;   // 画在 80×52 的格子里，放大到和输入框比例像真手
    const cv = doc.createElement('canvas');
    cv.width = W * SC * dpr; cv.height = Hh * SC * dpr;
    Object.assign(cv.style, { position: 'fixed', left: `${b.left + b.width * 0.52}px`, top: `${b.top - E * SC}px`, width: `${W * SC}px`, height: `${Hh * SC}px`, pointerEvents: 'none', zIndex: '40' });
    doc.body.append(cv);
    const c = cv.getContext('2d');
    c.scale(dpr * SC, dpr * SC);
    const list = FINGERS.map((f) => ({ ...f, k: 0 }));
    const wet = [];
    const st = { grip: 0.2, want: 1, t0: now(), gone: 0 };
    let last = now();
    const tick = () => {
      const t = now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
      list.forEach((f, i) => {                // 一根一根从上沿后面扣过来，松手时反过来一根一根缩回去
        const lag = (st.want ? i : 3 - i) * 0.14;
        if (t - (st.want ? st.t0 : st.gone) > lag * 1000) f.k += ((st.want ? 1 : 0) - f.k) * (1 - Math.exp(-dt / (st.want ? 0.32 : 0.28)));
        if (st.want && f.k > 0.85 && !f.wet) { f.wet = { x: f.x + 0.6, y: E + f.L - 3, r: f.w * 0.55, a: 0, drop: i === 1 ? 0 : null }; wet.push(f.wet); }
      });
      st.grip += (0.2 - st.grip) * (1 - Math.exp(-dt / 2.5));
      for (const m of wet) {
        if (st.want) m.a = Math.min(1, m.a + dt * 0.8);
        else if (t - st.gone > 4000) m.a -= dt * 0.5;
        if (m.drop != null && m.a > 0.5) m.drop = Math.min(9, m.drop + dt * 1.3);
      }
      c.clearRect(0, 0, W, Hh);
      paintFingers(c, E, list, Math.min(1, st.grip), t, wet);
      if (!st.want && list.every((f) => f.k < 0.01) && wet.every((m) => m.a <= 0)) { cv.remove(); return; }
      requestAnimationFrame(tick);
    };
    tick();
    note('fingers', 'grip');
    const offKey = bus.on('attention:key', ({ key }) => { if (key !== 'Backspace') st.grip = Math.min(1, st.grip + 0.18); });   // 每按一个键收紧一点
    let sent = false;
    const offSent = bus.on('attention:sent', ({ channel }) => { if (channel === 'dm') sent = true; });
    const t0 = now();
    // 动作被别的演出打断时她的手已经回到画面里，指尖跟着缩回去
    while (!sent && !(over && !slot) && !(A().idleMs() > 6000 && now() - t0 > 8000) && now() - t0 < 40000) await sleep(200);
    offKey(); offSent();
    st.want = 0; st.gone = now();
    control.release = true;
    await sleep(1700);
    if (slot) S().lookAtPage(null);
    await r;
    end('fingers', { slot: !!slot });
  }

  // ---------------------------------------------------------------- 触发
  bus.on('attention:typing', ({ on, channel, to }) => {
    if (!on) {
      if (keysOn) { keysOn = false; note('keys', 'end'); }
      emptyIdle();
      return;
    }
    if (emptyNow()) {
      emptyKey();
      const region = A().region().region;
      if (region !== E.lastRegion && can('chair')) { E.lastRegion = region; chair(region); }
      return;
    }
    if (channel === 'dm' && can('fingers')) return void fingers();
    if (channel === 'dm' && ['typist', 'screen', 'press'].some(pending)) return;   // 让给要等一会儿、或者等你发出去的那几招
    if (channel === 'dm' && can('pointer')) return void pointer(to);
    if ((channel === 'dm' || channel === 'qbox') && can('gaze') && present()) return void gaze();
    if (!keysOn && !M.busy && !quiet() && A().level() >= LEVEL.keys && now() - (M.last.keys || -1e9) > COOL.keys) keys();
  });
  bus.on('attention:key', () => { if (emptyNow()) emptyKey(); });
  bus.on('attention:sent', ({ channel, to, text }) => {
    if (channel !== 'dm') return;
    if (A().level() >= 3 && WW.traces.safe(text)) egg.text = text;
    setTimeout(() => {
      if (can('press')) return void press(to);
      if (can('screen') && present()) return void screen(to);
      if (A().level() >= LEVEL.screen && usedSet().has('screen') && !M.busy && !quiet() && now() - (M.last.flash || -1e9) > COOL.flash) screenFlash(to);
    }, R(3000, 5000));
  });
  // 要等一会儿才出的几招：每半秒看一次
  setInterval(() => {
    if (!D() || !WW.api.getSid()) return;
    const r = A().region();
    if (arm.at && (!ramDue() || quiet('ram') || A().idleMs() > 8000)) disarm();
    if (emptyNow() && !A().typing() && A().idleMs() > 4000 && A().idleMs() < 6000 && r.region === 'dm' && can('hair')) hair();
    if (!A().typing() || r.region !== 'dm') return;
    const typingFor = now() - A().now().typing.since;
    if (typingFor > 10000 && can('typist')) typist();
  }, 500);

  WW.watching = { log: () => M.log.slice(), busy: () => M.busy, title: () => !!TT.worker };
})(window);
