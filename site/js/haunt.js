// 你切走的时候：标题「在吗」、图标眨眼、熄火；木头人：没人看着她才动。
// 不拦你走，不弹离开确认，没有 beforeunload；关掉页面就全停。
// 剧情上的接法交给导演：离开发 meta:away，回来发 meta:returned {awayMs, secs, stage, pip, posted, backlog}；她打不打字由 meta.js / 导演决定。
// 手机也一样：切到别的应用、回桌面、锁屏都是 visibilitychange。安卓上歌在放页面就还活着（声音、定时器都在）；iOS 很快冻住后台页面，冻住期间错过的不补。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const now = () => Date.now();
  // 普通切屏仍计时。收进托盘时停下离开演出，托盘叫名另由 desktop-visit 调度。
  const {later:setTimeout, cancel:clearTimeout} = WW.clock || {later:root.setTimeout, cancel:root.clearTimeout};
  const mono = WW.clock?.gameNow || (() => root.performance.now());
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const emit = (e, p) => { try { WW.bus?.emit(e, p); } catch (err) { /* ignore */ } };
  const chars = (t) => [...String(t || '')].length;

  // meta.js 还没挂进 index.html 的话，自己带上（挂了就什么也不做）
  function ensureMeta() {
    if (WW.meta || doc.querySelector('script[src*="js/meta.js"]')) return;
    const s = doc.createElement('script'); s.src = './js/meta.js'; s.async = false;
    (doc.head || doc.documentElement).append(s);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ensureMeta); else ensureMeta();

  const H = { awayGrace: 30000, D: null, after: false, wired: false, timers: [], hiddenAt: 0, lastHiddenAt: 0, zaimaAt: 0, posted: { self: 0, crowd: 0 }, voices: [], mechOn: false, prevTitle: null, favOn: false, favEye: false, rotT: 0, favT: 0, W: null, penOff: false };

  function clear() { for (const t of H.timers) clearTimeout(t); H.timers = []; }
  // 定时器到点时如果晚了 5 秒以上，说明页面被冻住过（手机切后台、锁屏）：错过的就不补，免得你一回来全部一起响
  function at(ms, fn) {
    const due = mono() + ms;
    H.timers.push(setTimeout(() => { if (mono() - due > 5000) return; try { fn(); } catch (e) { console.warn(e); } }, ms));
  }
  // 一个标签页里只发生一次的（刷新也不再来）
  const ss = (() => { try { return root.sessionStorage; } catch (e) { return null; } })();
  const once = (k) => { try { if (!ss) return !H['_' + k] && (H['_' + k] = true); if (ss.getItem('momo:haunt:' + k)) return false; ss.setItem('momo:haunt:' + k, '1'); return true; } catch (e) { return true; } };
  const calm = () => !!(H.D && H.D.calm);                              // 导演安排的安静段：不闹
  const gameOn = () => !!((WW.games && WW.games.running) || (H.D && H.D.gameOn));
  const blocked = () => !!(WW.ui?.live?.controls?.state().paused || WW.climax?.running || (H.D && H.D.hold) || calm() || gameOn());
  const pipOn = () => !!(WW.meta && (WW.meta.pip || WW.meta.pipAway));      // 开着小窗：你一直看着她
  // 合成的声音（敲门、叮、呼吸）只在 AudioContext 真的在跑时出：iOS 一切到后台声音就停了，排进去的声音会攒着、你一回来全部一起响
  const audioLive = () => { try { const c = WW.audio && WW.audio.ctx; return !!(c && c.state === 'running'); } catch (e) { return false; } };
  // 机械声（弹幕朗读）：后台标签页里 AudioContext 被挂起时也照样念，只要声音开过就行
  const audioStarted = () => { try { return !!(WW.audio && (WW.audio.started || audioLive())); } catch (e) { return false; } };
  const canVoice = () => doc.hidden && !blocked() && audioStarted();
  // 回来时她已经在看你了：这一帧就到位，盯 ms，然后慢慢、小幅地低回去写字
  function snapLook(ms) {
    const S = WW.stage; if (!S || !S.gaze) return;
    S.gaze('camera', { hold: ms, blink: false, snap: true });
  }
  function settle(ms = 2800) {
    const S = WW.stage;
    try { if (S && S.headTo) S.headTo('desk', { ms, hold: ms + 400 }); else S?.gaze?.('desk'); } catch (e) { /* ignore */ }
  }

  H.init = function (D, opts = {}) {
    H.D = D;
    H.after = !!opts.aftermath;
    if (H.after) schedule21();
    if (H.wired) return;
    H.wired = true;
    favImg('b', './img/ui/favicon.svg'); favImg('eo', './img/ui/favicon-eye.svg'); favImg('ec', './img/ui/favicon-eye-closed.svg');   // 图标底图先载好
    doc.addEventListener('visibilitychange', () => (doc.hidden ? onHide() : onShow()));
    // 手机：页面被冻住 / 解冻（Chrome 的页面生命周期），从往返缓存里恢复
    doc.addEventListener('freeze', () => emit('meta:freeze', {}));
    doc.addEventListener('resume', () => emit('meta:resume', {}));
    root.addEventListener('pageshow', (e) => { if (!e.persisted) return; emit('meta:restored', {}); if (H.hiddenAt && !doc.hidden) onShow(); });
    if (doc.hidden) onHide();
  };

  // ---------------------------------------------------------------- 标签页：标题、图标（右上角红点数字一直涨；第三段起是眨眼的铅笔眼睛）
  // 标签页标题正在被 watching.js 打你删掉的那句时，这里的标题招先让开
  function setTitle(s) { if (WW.watching.title()) return; const U = WW.ui; if (U && U.setTitle) U.setTitle(s); else doc.title = s; }
  function setFav(url) {
    try {
      if (WW.ui && WW.ui.setFavicon) { WW.ui.setFavicon(url); return; }
      let l = doc.getElementById('favicon');
      if (!l) { l = doc.createElement('link'); l.rel = 'icon'; l.id = 'favicon'; doc.head.append(l); }
      l.href = url || './img/ui/favicon.svg';
    } catch (e) { /* ignore */ }
  }
  const AT = '【有人@你】';
  // 走开那一刻的标题。界面在后台有人 @ 你时自己会在前面加「【有人@你】」：去掉，回来时还原成干净的
  function saveTitle() { if (H.prevTitle == null) H.prevTitle = String(doc.title || '').replace(/^【有人@你】/, ''); return H.prevTitle; }
  function tabLook(titles) {
    titles = titles.filter(Boolean);
    if (!titles.length) return;
    saveTitle();
    let i = 0;
    setTitle(titles[0]);
    clearTimeout(H.rotT);
    if (titles.length > 1) {
      const rot = () => { i = (i + 1) % titles.length; setTitle(titles[i]); H.rotT = setTimeout(rot, rand(2400, 3600)); };
      H.rotT = setTimeout(rot, rand(2400, 3600));
    }
    favBlink();
  }
  // 图标画在 64×64 的 canvas 上：底图（平时的头像；第三段起铅笔眼睛，睁或闭）+ 右上角红点和数字（你不在时来了几条）
  const FI = {};
  function favImg(k, src) {
    if (k === 'b' && WW.desktop) src = '/platform/nengmao.png';
    if (!src) return null;
    let i = FI[k];
    if (!i || i._src !== src) { i = FI[k] = new Image(); i._src = src; i.onload = () => { i._ok = true; }; i.src = src; }
    return i._ok ? i : null;
  }
  function favBase(shut) {
    if (!H.favEye) return favImg('b', './img/ui/favicon.svg');
    const M = WW.meta, s = M && M.sigil ? M.sigil(64, shut ? { closed: true } : {}) : null;
    return s ? favImg(shut ? 'sc' : 'so', s) : favImg(shut ? 'ec' : 'eo', shut ? './img/ui/favicon-eye-closed.svg' : './img/ui/favicon-eye.svg');
  }
  function favPaint(shut) {
    const n = H.W ? H.W.n : 0;
    try {
      const c = doc.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), base = favBase(shut);
      if (base) g.drawImage(base, 0, 0, 64, 64);
      else { g.fillStyle = H.favEye ? '#1b1512' : '#f0dcc6'; g.beginPath(); if (g.roundRect) g.roundRect(0, 0, 64, 64, 16); else g.rect(0, 0, 64, 64); g.fill(); }
      if (n > 0) {
        const txt = n > 99 ? '99+' : String(n), r = txt.length > 1 ? 21 : 18, cx = 65 - r, cy = r - 1;
        g.beginPath(); g.arc(cx, cy, r + 2.5, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();   // 一圈暗边：浅色标签栏上也分得清
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#f5222d'; g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${txt.length > 2 ? 17 : txt.length > 1 ? 24 : 28}px system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif`;
        g.fillText(txt, cx, cy + 1.5);
      }
      setFav(c.toDataURL('image/png')); H.favOn = true; return true;
    } catch (e) { return false; }
  }
  // 铅笔眼睛（meta.js 画的）眨眼，红点一直在；后台定时器一秒一跳，闭眼那下就是一秒左右
  function favBlink() {
    clearTimeout(H.favT);
    H.favEye = true; H.favOn = true;
    if (!favPaint(false)) { setFav('./img/ui/favicon-eye.svg'); return; }   // 画不了：界面自己会让这只眼睛眨
    const step = (open) => { favPaint(!open); H.favT = setTimeout(() => step(!open), open ? rand(2800, 6000) : 180); };
    H.favT = setTimeout(() => step(false), rand(1800, 3200));
  }
  function untab() {
    clearTimeout(H.rotT); clearTimeout(H.favT); H.favT = 0; H.favEye = false;
    if (H.prevTitle != null) {
      const U = WW.ui;
      // 原来是界面的默认标题就回到默认（路由还能接着改它）；原来是别人设的就还给它
      if (U && U.setTitle) { U.setTitle(null); if (doc.title !== H.prevTitle) U.setTitle(H.prevTitle); } else doc.title = H.prevTitle;
      H.prevTitle = null;
    }
    if (H.favOn) { H.favOn = false; setFav(null); }
  }

  // ---------------------------------------------------------------- 离开：你在别的应用里
  // 人在 Word 里也要被叫回来。http 站点发不了系统通知：只有声音和标签页（标题「【有人@你】」，图标右上角的红点数字一直涨）。
  // 故事照样暂停（导演只数看得见的时间），这些只是后台的动静；你一回来全部停下。开着小窗算在看，不做。不拦你走，关掉页面全停。
  // 手机冻住期间错过的不补（at() 晚了 5 秒以上就跳过）；合成的声音只在 AudioContext 真的在跑时出。
  //   前半分钟没有反应。之后一分钟（PLAN）：从轻到重，每一下的时间抖 ±0.7 秒。
  //     第一幕自习和休息都不催人回来，歌照常放。
  //     第二幕开始有人 @ 你，40 秒三下敲门。
  //     第三段：加歌慢慢变调；房间突然死寂几秒，然后很近的一口气；通知卡、标题轮换
  //     第四段：加脚步从左往右走过你身后、敲门
  //   一分钟以后轮换（POOL），一局里的大句子在 LATER 的时间点插进来：五分钟以内每 14–40 秒一下（越往后的段越密），
  //   五分钟以后每 40–120 秒一下（多数偏短，偶尔很长），直到你回来。没有次数上限。
  //   她不出声。机械声（平台的「弹幕朗读」）只念你自己打过的字。
  //   常驻观众 @ 你是怕：你一移开视线，她就离你近一点。不开玩笑。这些弹幕真的发出来，回来时都在。
  //   回来：她已经在盯着镜头（离开半分钟以上）；房间变了一步是 atmos 自己做的（切走算没在看）；常驻问一句「你去哪了」（以后是「?」）；标题、图标还原。
  //   安静段、高潮、小游戏、暂停、下播以后、开着小窗：都不做。
  function ownLines() {
    const D = H.D;
    return (D.st.msgs || []).map((m) => (m && typeof m === 'object' ? m.text : m)).map((t) => String(t || '').trim())
      .filter((t) => t && chars(t) <= 40 && (!D.usableLine || D.usableLine(t)));
  }
  // 弹幕朗读：叮一声，机械声念「{名字}说：…」。同一刻这句以你的名字出现在弹幕里（时间就是这一刻）
  function readOut(text, speak) {
    const st = H.D.st;
    if (!text || !st.name) return false;
    pushLine({ self: true, text, at: now() });
    H.posted.self++;
    emit('meta:readout', { text, spoken: !!speak });
    if (!speak) return true;
    try { if (audioLive()) { if (WW.audio && WW.audio.chime) WW.audio.chime({ kind: 'tts' }); else WW.audio?.sfx?.('ping', { gain: -12 }); } } catch (e) { /* ignore */ }
    at(700, () => {
      if (!doc.hidden || !WW.voice || !WW.voice.mech) return;
      H.mechOn = true;
      Promise.resolve(WW.voice.mech(`${st.name}说：${text}`)).catch(() => null).then(() => { H.mechOn = false; });
    });
    return true;
  }
  // ---------------------------------------------------------------- 离开时的动静（见上面「离开」）
  const PLAN = {
    2: [[3000, 'tab'], [5500, 'ping'], [9500, 'at'], [13500, 'chair'], [17000, 'spell'], [20000, 'notify'], [22500, 'skip'], [27500, 'her'], [33000, 'burst', 5],
      [40000, 'knock', 'right'], [46000, 'tap'], [51500, 'burst', 3], [57000, 'musicOff']],
    3: [[3000, 'tab'], [5000, 'ping'], [11500, 'at'], [15000, 'chair'], [20000, 'notify'], [24000, 'skip'], [25000, 'spell'], [28000, 'detune'],
      [33000, 'burst', 5], [47000, 'tap'], [54000, 'dead']],
    4: [[3000, 'tab'], [10000, 'at'], [13000, 'notify'], [16000, 'chair'], [18000, 'spell'], [20000, 'knock', 'left'],
      [25000, 'detune'], [35000, 'burst', 5], [40000, 'pass'], [45000, 'tap'], [57000, 'dead']],
  };
  // 一局里的大句子：到点以后轮换的下一拍就是它
  const LATER = { 2: [[62000, 'readout']], 3: [[240000, 'repost']], 4: [[150000, 'repost']] };
  const POOL = {
    2: ['at', 'burst', 'tap', 'ping', 'knock', 'chair'],
    3: ['at', 'burst', 'tap', 'knock', 'dead', 'ping'],
    4: ['at', 'burst', 'tap', 'knock', 'pass', 'dead', 'ping'],
  };
  const GAP = { 2: [18000, 34000], 3: [16000, 30000], 4: [14000, 26000] };
  const awayOk = () => !!H.W && doc.hidden && !blocked() && !pipOn();
  const synthOk = () => awayOk() && audioLive();
  const secs = () => (H.W ? Math.round((mono() - H.W.t0) / 100) / 10 : 0);
  const who = () => H.D.st.name || '新来的';
  const alive = (u) => { const C = WW.chat; return !!C && !(C.silent && C.silent.has && C.silent.has(u)); };
  const musicPlaying = () => { try { const s = WW.audio.state(); return !!(s && s.music && s.music.playing); } catch (e) { return false; } };
  // 不会因为晚了被跳过的定时器（放开死寂、还原房间声必须做）；你回来时 clear() 一起清掉
  function later(ms, fn) { H.timers.push(setTimeout(() => { try { fn(); } catch (e) { console.warn(e); } }, ms)); }
  function bump(k) { const W = H.W; if (!W || !k) return; W.n += k; favPaint(false); }
  // 叮：一串里的每一下都排在音频时钟上（后台的定时器一秒才醒一次，靠它排不出连着的几下）
  function pings(times, gain = -5) {
    const A = WW.audio;
    if (synthOk()) for (const d of times) {
      const sound = A.sfx('ping', { gain: gain + rand(-1.5, 1), delay: d });
      if (sound) {
        H.voices.push(sound);
        sound.ended.then(() => {
          const i = H.voices.indexOf(sound);
          if (i >= 0) H.voices.splice(i, 1);
        });
      }
    }
    bump(times.length);
    return true;
  }
  // 常驻观众 @ 你：真的发出来（后台时界面把 @ 提醒排着，你一回来弹出最新那条「还有 N 条」）
  const AT_ONE = [['芝士焗饭', '@{n} 人呢'], ['夜航', '@{n} 还在吗'], ['小满', '@{n}？']];
  const AT_MANY = ['@{n}', '@{n} 回来', '@{n} 人呢', '@{n} 还在吗', '@{n}？', '@{n} 看着她', '@{n} 回来啊'];
  function post(user, text) {
    const C = WW.chat;
    if (!C || !C.show || !alive(user)) return false;
    if (C.show(user, text, { now: true }) == null) return false;
    H.posted.crowd++;
    return true;
  }
  function unhushW(W) {
    if (!W || !W.hush) return;
    const tok = W.hush; W.hush = 0;
    try { if (tok > 0 && WW.fx && WW.fx.unhush) WW.fx.unhush(tok); else WW.audio?.cut?.('restore'); } catch (e) { /* ignore */ }
  }
  // 每一下：做了返回 true（或者实际做的那一下的名字），没做返回 false（轮换会换下一个）
  const CUE = {
    tab() { saveTitle(); if (!H.favEye) setTitle(AT + H.prevTitle); bump(1); return true; },
    // 叫魂（赛博阴气，js/yinqi.js）：标题像笔仙那样一个字一个字拼出「回来」，几秒一个字；拼完停在那儿，你回来时 untab 还原
    spell() {
      saveTitle(); clearTimeout(H.rotT);
      const word = '回来';
      let i = 1;
      setTitle(word.slice(0, 1));
      const step = () => { if (!doc.hidden || !H.W) return; i++; setTitle(word.slice(0, i)); if (i < word.length) H.rotT = setTimeout(step, rand(3200, 4800)); };
      H.rotT = setTimeout(step, rand(3200, 4800));
      return 'spell';
    },
    ping(n) { return pings(n === 2 ? [0, rand(0.15, 0.24)] : [0]); },
    at() {
      const one = pick(AT_ONE.filter(([u]) => alive(u)));
      pings([0, rand(0.15, 0.24)]);
      if (one) post(one[0], one[1].replace('{n}', who()));
      return true;
    },
    burst(n = 5) {
      const C = WW.chat, users = ((C && C.regulars) || []).filter(alive);
      const lines = AT_MANY.slice().sort(() => Math.random() - 0.5).slice(0, n), times = [];
      let t = 0;
      for (let i = 0; i < lines.length; i++) { times.push(Math.round(t * 100) / 100); t += rand(0.2, 0.75); }
      pings(times, -4);
      if (!users.length) return true;
      let u = Math.floor(Math.random() * users.length);
      lines.forEach((tx, i) => {
        u = (u + 1 + (users.length > 2 && Math.random() < 0.4 ? 1 : 0)) % users.length;
        const user = users[u];
        at(times[i] * 1000, () => { if (awayOk()) post(user, tx.replace('{n}', who())); });
      });
      return true;
    },
    // 笔声停了，她的椅子响了一声（没人看着，她才会动）
    chair() { const A = WW.audio; if (!synthOk()) return false; H.penOff = true; A.pen?.(false); A.sfx?.('chair'); return true; },
    skip() { if (!synthOk() || !musicPlaying()) return false; WW.audio.music.distort('skip', { back: 0.42 }); return true; },
    her() {
      const C = WW.chat; if (!C || !C.show) return false;
      const ok = C.show('寞寞', '人呢') != null;
      if (ok) H.posted.crowd++;
      pings([0]);
      return ok;
    },
    // 笔在桌上一下一下地敲（不耐烦）：先让她停笔
    tap() {
      const A = WW.audio; if (!synthOk() || !A.penTap) return false;
      H.penOff = true; A.pen?.(false);
      const h = A.penTap({}); if (h && h.stop) H.voices.push(h);
      return true;
    },
    musicOff() {
      const W = H.W; if (!synthOk() || !musicPlaying() || !WW.audio.music.setEnabled) return false;
      WW.audio.music.setEnabled(false); W.musicOff = true;
      return true;
    },
    knock(side) {
      const A = WW.audio; if (!synthOk() || !A.knock) return false;
      A.knock({ side: side || pick(['left', 'right']), n: 3 });
      return true;
    },
    // 歌慢慢变调（像磁带拖慢），一直降到死寂那一下
    detune() {
      const A = WW.audio, W = H.W; if (!synthOk() || !musicPlaying() || !A.music.rate) return false;
      if (W.rate0 == null) { try { W.rate0 = +A.state().music.rate || 1; } catch (e) { W.rate0 = 1; } }
      A.music.distort('skip', { back: 0.3 });
      A.music.rate(W.rate0 * 0.93, { over: 24 });
      return true;
    },
    // 整个房间突然死寂（歌、雨、房间声全没），几秒后一口很近的气，然后房间声回来；歌不回来
    dead() {
      const A = WW.audio, W = H.W; if (!synthOk() || W.hush) return false;
      W.hush = (WW.fx && WW.fx.hush && WW.fx.hush()) || (A.cut('silence'), -1);
      if (musicPlaying() && A.music.setEnabled) { A.music.setEnabled(false); W.musicOff = true; }
      later(rand(3200, 4400), () => {
        if (H.W !== W) return;
        const h = doc.hidden && audioLive() && A.sent ? A.sent({ enter: false, side: pick(['left', 'right']), gain: 1 }) : null;
        Promise.resolve(h && h.ended).catch(() => null).then(() => later(rand(900, 1500), () => { if (H.W === W) unhushW(W); }));
      });
      return true;
    },
    // 脚步从左往右走过你身后（你自己的房间）
    pass() {
      const A = WW.audio; if (!synthOk() || !A.steps) return false;
      const h = A.steps({ from: 'pass', dir: 'ltr' }); if (h && h.stop) H.voices.push(h);
      return true;
    },
    notify() {
      const name = H.D.st.name || '';
      tabLook([AT + saveTitle(), '在吗', name ? `${name}？` : null, '回来']);
      if (name) WW.meta.notify(`${name}，回来吧。`, {title:'寞寞'});
      return true;
    },
    // 第二段（一局一次）：叮一声，机械声「{名字}说：{你最后一句}」，同一刻这句以你的名字出现在弹幕里
    readout() {
      if (!canVoice() || !H.D.st.name || !once('read60')) return false;
      const l = ownLines(); if (!l.length) return false;
      readOut(l[l.length - 1], true);
      return true;
    },
    repost() { const l = ownLines(); if (!l.length || !H.D.st.name) return false; readOut(pick(l), canVoice()); return true; },
  };
  function fire(W, k, arg) {
    if (H.W !== W || !awayOk()) return false;
    let r = false;
    try { r = CUE[k](arg); } catch (e) { console.warn(e); }
    if (!r) return false;
    const line = typeof r === 'string' ? r : k;
    W.log.push([secs(), line]);
    emit('meta:awaycue', { at: secs(), line, stage: W.S, n: W.n });
    return true;
  }
  // 一分钟以后：轮换，到点的大句子先来；五分钟以后间隔 40–120 秒，多数偏短（u^2.4），偶尔很长
  function loop(W) {
    const ms = mono() - W.t0 < 300000 ? rand(GAP[W.S][0], GAP[W.S][1]) : 40000 + 80000 * Math.pow(Math.random(), 2.4);
    const due = mono() + ms;
    H.timers.push(setTimeout(() => {
      if (H.W !== W) return;
      if (mono() - due <= 5000) rotate(W);        // 冻住过（手机）：这一下不补，接着排下一下
      loop(W);
    }, ms));
  }
  function rotate(W) {
    const t = mono() - W.t0;
    const i = W.later.findIndex(([ms]) => ms <= t);
    if (i >= 0) { const [, k, arg] = W.later.splice(i, 1)[0]; if (fire(W, k, arg)) return; }
    const pool = POOL[W.S].filter((k) => !W.recent.includes(k)).sort(() => Math.random() - 0.5);
    for (const k of pool) if (fire(W, k)) { W.recent.push(k); if (W.recent.length >= Math.min(3, POOL[W.S].length)) W.recent.shift(); return; }
  }
  // 她停了笔：你不在的这段时间里，舞台那边再落笔也不出笔声
  function penGuard() {
    if (H.penWired || !(WW.stage && WW.stage.on)) return;
    H.penWired = true;
    WW.stage.on('pen', (p) => { if (H.penOff && doc.hidden && (p && typeof p === 'object' ? p.on : p)) { try { WW.audio?.pen?.(false); } catch (e) { /* ignore */ } } });
  }
  // 这一次离开结束（回来、或者又一次 visibilitychange）：放开死寂、歌的音高和开关还原
  function endAway() {
    const W = H.W; H.W = null;
    if (H.penOff && WW.stage?.writeActive) WW.audio.pen(true);
    H.penOff = false;
    if (!W) return null;
    const A = WW.audio;
    unhushW(W);
    try { if (W.rate0 != null && A && A.music && A.music.rate) A.music.rate(W.rate0); } catch (e) { /* ignore */ }
    try { if (W.musicOff && A && A.music && A.music.setEnabled) A.music.setEnabled(true); } catch (e) { /* ignore */ }
    return W;
  }
  function onHide() {
    const D = H.D; if (!D || WW.desktop?.offscreen) return;
    const st = D.st;
    H.hiddenAt = mono(); H.lastHiddenAt = now(); H.zaimaAt = 0; H.posted = { self: 0, crowd: 0 };
    clear(); endAway();
    emit('meta:away', { stage: st.stage, aftermath: H.after, pip: pipOn() });
    if (blocked()) return;
    if (st.ended && !H.after) return;
    // 余波：标签页标题是「在吗」，图标在眨眼
    if (H.after) { tabLook(['在吗']); return; }
    if (pipOn() || st.stage < 2) return;
    const S = Math.max(1, Math.min(4, +st.stage || 1));
    const W = (H.W = { t0: mono(), S, n: 0, log: [], recent: [], later: (LATER[S] || []).map((x) => x.slice()), hush: 0, musicOff: false, rate0: null });
    let last = 0;
    for (const [ms, k, arg] of PLAN[S]) { const t = H.awayGrace + ms + rand(-700, 700); last = Math.max(last, t); at(t, () => fire(W, k, arg)); }
    later(last, () => { if (H.W === W) loop(W); });
    penGuard();
  }

  // 回来以后：常驻观众问一句。第一次「你去哪了」，之后多半是一个「?」。怕，不是开玩笑
  function whereLine(st, away) {
    const C = WW.chat; if (!C || !C.show) return;
    const said = st.said || (st.said = {});
    if (+st.stage === 3 && away >= H.awayGrace && !said['meta:away27']) return;     // meta.js 让 27 说那句，不叠
    const first = !said['meta:where1'];
    if (!first && Math.random() < 0.35) return;
    const regs = ((C.regulars) || []).filter(alive);
    const u = first ? ['芝士焗饭', '小满', '夜航'].find(alive) : pick(regs.filter((x) => x !== '27'));
    if (!u) return;
    setTimeout(() => {
      if (doc.hidden || WW.climax?.running || H.D.hold || calm()) return;
      if (C.show(u, first ? '你去哪了' : '?') != null && first) { said['meta:where1'] = true; try { H.D.save?.(); } catch (e) { /* ignore */ } }
      emit('meta:whereline', { user: u, first });
    }, rand(2600, 4200));
  }

  // ---------------------------------------------------------------- 回来
  function onShow() {
    const D = H.D; if (!D) return;
    const st = D.st;
    clear();
    const W = endAway();
    untab();
    hush();
    if (!H.hiddenAt) return;
    // lastHiddenAt 是录像里用的真实时间，不能把托盘里过去的时间又加到离开时长。
    const away = Math.round(Math.max(mono() - H.hiddenAt, WW.desktop ? 0 : now() - H.lastHiddenAt));
    H.hiddenAt = 0;
    const pip = !!(WW.meta && WW.meta.pipAway);          // 你开着小窗走的：你一直看着她
    // 手机可能挂起后台计时器。先补记这一次，免得第八次回来先演一遍空椅子。
    WW.controlHorror?.finishAway(away,pip);
    const live = away >= H.awayGrace && st.stage >= 2 && !WW.controlHorror?.due() && !WW.ui.live.controls.state().paused && !WW.climax?.running && !D.hold && !st.ended;
    const haunt = live && !calm() && st.stage >= 3;
    const game = !!((WW.games && WW.games.running) || D.gameOn);   // 小游戏自己管你走开这件事（比如笔仙松手）
    // 第一帧画出来之前就定好她在不在椅子上、在看哪儿
    const beat = live ? returnBeat(away, st, pip) : { empty: 0, stare: false, after: 0, beat: false };
    const n = H.posted || { self: 0, crowd: 0 };
    emit('meta:returned', { awayMs: away, secs: Math.round(away / 1000), stage: st.stage, pip, posted: n.self, backlog: n.crowd, empty: beat.empty, stare: beat.stare, after: beat.after, beat: beat.beat, aftermath: H.after, cues: W ? W.log.length : 0 });
    if (!live) return;
    if (W?.S >= 2 && W.log.length && away >= H.awayGrace && !pip && !game && !beat.beat && st.stage >= 2 && st.stage < 5) whereLine(st, away);
    // meta.js 没接上的话：她至少看你两秒
    if (!(WW.meta && WW.meta.inited) && haunt && !pip && !beat.stare && away >= H.awayGrace) {
      snapLook(8000); setTimeout(() => settle(), 8000);
    }
  }

  // 回来时她的样子。可怕的是她在哪儿、只有你看见了，不是她不在。弹幕不大惊小怪，歌照放，什么都不宣布。
  // 导演的拍子优先：安静段、高潮、小游戏、暂停、下播以后、开着小窗、弹窗挡着直播、她正在盯人时都不做。
  //   第二段，走开半分钟以上：第一帧她已经在直勾勾地看着屏幕，盯 8 秒，再慢慢低回去写。
  //   第二段，走开 45 秒以上（一局一次）：第一帧她就已经整个转过来对着镜头，一动不动、不眨眼、嘴微微张着，像你走了以后一直这样；
  //     8 秒后硬切回写字（没有过渡），她从不承认。没人提；大约 20 秒后 27 打「你走的时候她就这样了」，没人接。
  //   第三段起，走开半分钟以上（一局一次）：第一帧椅子是空的，她的身形就站在椅子正后面，一动不动；8 秒后硬切：她坐在那儿写字，不看你。
  //     最多一个老观众打一个「？」。
  // 返回 {empty: 空椅子的毫秒数, stare: 她是不是已经在看你（meta 就不再盯一次）, after: 这一套多久做完, beat: 做了大的那一下}
  function returnBeat(away, st, pip) {
    const D = H.D, S = WW.stage, none = { empty: 0, stare: false, after: 0, beat: false };
    if (!S || !S.gaze || pip || away < H.awayGrace || st.ended || st.stage >= 5 || calm() || D.hold || WW.climax?.running || gameOn() || D.clipOpen || D.modalOpen || D.herStaring) return none;
    const said = st.said || (st.said = {});
    const mark = (k) => { said['meta:' + k] = true; try { D.save?.(); } catch (e) { /* ignore */ } };
    const lock = (ms) => { D.herStaring = true; setTimeout(() => { D.herStaring = false; }, ms); };   // 这期间导演的拍子先等等
    const C = WW.chat, alive = (u) => !!(C && C.viewerSays) && !(C.silent && C.silent.has && C.silent.has(u));
    const say = (users, text, ms) => setTimeout(() => { if (doc.hidden || WW.climax?.running) return; const u = users.find(alive); if (u) C.viewerSays(u, text); }, ms);
    if (st.stage === 2 && away >= 45000 && !said['meta:empty2'] && S.freezeBody) {
      mark('empty2');
      S.headTo?.('camera', { snap: true, hold: 9000 });
      try { S.expression?.('surprised', 0.12, 0, 9000); } catch (e) { /* ignore */ }
      S.freezeBody(8000, { glance: false, target: 'camera' });
      lock(8600);
      // 像直播卡住了：回来那一帧房间的声音掉没了（只是死寂，不响）；她动起来的那一帧声音原样回来
      const tok = WW.fx?.hush?.() || 0;
      setTimeout(() => {
        try { S.unfreezeBody?.(); S.expression?.('neutral', 0, 0); } catch (e) { /* ignore */ }
        try { WW.fx?.unhush?.(tok); } catch (e) { /* ignore */ }
        S.gaze('desk', { snap: true });
      }, 8000);
      if (!said['meta:empty2_27']) { said['meta:empty2_27'] = true; say(['27'], '你走的时候她就这样了', rand(19000, 22000)); }
      emit('meta:returnbeat', { stage: 2, kind: 'frozen', ms: 8000 });
      return { empty: 0, stare: true, after: 8000, beat: true };
    }
    if (st.stage >= 3 && away >= H.awayGrace && !said['meta:empty3'] && S.hideHer && S.figures) {
      mark('empty3');
      S.figures(1, { preset: 'behind' });
      S.hideHer(true, { ms: 0 });
      lock(8600);
      const tok = WW.fx?.hush?.() || 0;            // 椅子空着、后面站着人：房间同一帧死寂，她回来的那一帧声音回来
      if (Math.random() < 0.6) say(['小满', '芝士焗饭'], '？', rand(3500, 5500));
      setTimeout(() => {
        try { S.figures(0); } catch (e) { /* ignore */ }
        try { WW.fx?.unhush?.(tok); } catch (e) { /* ignore */ }
        S.gaze('desk', { snap: true });
        S.hideHer(false, { ms: 0 });
      }, 8000);
      emit('meta:returnbeat', { stage: st.stage, kind: 'behind', ms: 8000 });
      return { empty: 8000, stare: true, after: 8000, beat: true };
    }
    if (st.stage === 2) {
      snapLook(8000);
      lock(8200);
      setTimeout(() => settle(), 8000);
      return { empty: 0, stare: true, after: 8000, beat: false };
    }
    return none;
  }

  // 你一回来：正在念的、正在响的，立刻停
  function hush() {
    try { if (H.mechOn && root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    H.mechOn = false;
    for (const v of H.voices.splice(0)) { try { v.stop(); } catch (e) { /* ignore */ } }
  }
  // 你不在时弹幕区里出现的一行（真的在那一刻发出去：时间就是那一刻）
  function pushLine(i) {
    const U = WW.ui && WW.ui.chat, C = WW.chat, st = H.D.st;
    if (!U || !U.push) return;
    if (i.self) { U.push({ user: st.name, text: i.text, self: true, kind: 'self', time: new Date(i.at), avatar: st.avatar }, { quiet: true }); return; }
    const her = i.user === '寞寞';
    const mem = ((C && C.data && C.data.members) || []).find((m) => m.name === i.user);
    U.push({
      user: i.user, text: i.text, kind: her ? 'her' : 'viewer', time: new Date(i.at),
      color: C && C.colors ? C.colors[i.user] : undefined,
      badge: C && C.levels && C.levels[i.user] ? '寞莉 Lv.' + C.levels[i.user] : undefined,
      avatar: her ? 'her' : (mem && mem.avatar) || 'default',
    }, { quiet: true });
    if (C && C.recent) { C.recent.push({ id: null, user: i.user, text: i.text, self: false, her, at: i.at }); if (C.recent.length > 40) C.recent.shift(); }
  }

  // ---------------------------------------------------------------- 余波：晚上九点，页面还开着
  // 系统通知「{名字}，我在。」（一天一条，几个标签页也只一条）；发不了系统通知（http 站点 / 没允许）就是页面里的一张卡片。发 meta:nine 给导演
  function schedule21() {
    root.clearTimeout(H.t21);
    const d = new Date(), t = new Date(d);
    t.setHours(21, 0, 0, 0);
    if (t <= d) t.setDate(t.getDate() + 1);
    H.t21 = root.setTimeout(() => { fire21(); schedule21(); }, t - d + 400);
  }
  function fire21() {
    const st = H.D && H.D.st;
    if (!st || !st.name) return;
    emit('meta:nine', { hidden: doc.hidden });
    const key = 'momo:haunt:n21:' + new Date().toDateString();
    try { if (root.localStorage.getItem(key)) return; root.localStorage.setItem(key, '1'); } catch (e) { /* ignore */ }
    const body = `${st.name}，九点了，你的位置还空着`;
    if (WW.meta?.notify) { WW.meta.notify(body, { after: true, tag: 'momo-21' }); return; }
    try {
      if (WW.ui.notify.enabled() && root.Notification?.permission === 'granted') {
        const n = new root.Notification('寞寞自习', { body, icon: WW.ui._.herAvatar, tag: 'momo-21' });
        n.onclick = () => { root.focus(); n.close(); };
        return;
      }
    } catch (e) { /* fall through to the in-page card */ }
    try { WW.ui?.inpageNotify?.({ from: '寞寞', avatar: WW.ui._.herAvatar, text: body, kind: 'dm', at: Date.now(), ms: 9000 }); } catch (e) { /* ignore */ }
  }

  Object.defineProperty(H, 'lastHidden', { get: () => H.lastHiddenAt });
  WW.haunt = H;
})(window);
