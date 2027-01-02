// Monet 选择当前拍，导演只安排这一拍的画面、台词、声音与回执。
(function (root) {
  const WW = (root.WW = root.WW || {});
  // 玩家切出去了，剧情就停在原地，直到回来（用户 2026-12-09）。
  // 本模块里的 setTimeout / clearTimeout 换成只数「页面看得见、直播没暂停的时间」的版本（小窗算在看，只看 document.hidden）：
  // at()、sleep()、拍子串的间隔、breathe 都跟着停。vnow() 是同一只钟，节奏上的比较用它；存档和显示用的时间还是 now()
  const _st = root.setTimeout.bind(root), _ct = root.clearTimeout.bind(root);
  // ?dev：给主控测试用的跳段（WW.director.dev）；?dev&pace=0.2：本模块里所有的等待按这个倍数缩短（只在 dev 下）
  const DEV = /[?&]dev\b/.test(location.search);
  const DEVK = DEV ? Math.max(0.05, Math.min(1, +((location.search.match(/[?&]pace=([\d.]+)/) || [])[1] || 1))) : 1;
  const VT = new Map(); let vtN = 0, hidTotal = 0, hidAt = document.hidden ? Date.now() : 0, held = false;
  const vnow = () => Date.now() - hidTotal - (hidAt ? Date.now() - hidAt : 0);
  function vArm(id, o) { o.t0 = performance.now(); o.tm = _st(() => { VT.delete(id); o.fn(); }, Math.max(0, o.left)); }
  function setTimeout(fn, ms = 0) { const id = { vt: ++vtN }; const o = { fn, left: (+ms || 0) * DEVK, t0: 0, tm: null }; VT.set(id, o); if (!hidAt) vArm(id, o); return id; }
  function clearTimeout(id) { const o = VT.get(id); if (o) { if (o.tm) _ct(o.tm); VT.delete(id); } else if (id != null && typeof id !== 'object') _ct(id); }
  function clock() {
    const stop = document.hidden || held;
    if (stop === !!hidAt) return;
    if (stop) { hidAt = Date.now(); for (const o of VT.values()) if (o.tm) { _ct(o.tm); o.tm = null; o.left -= performance.now() - o.t0; } }
    else { hidTotal += Date.now() - hidAt; hidAt = 0; for (const [id, o] of VT) if (!o.tm) vArm(id, o); }
  }
  document.addEventListener('visibilitychange', clock);
  let pausedAt, trayAt;
  WW.bus.on('desktop:tray',on=>{
    // 在别房时播放器始终暂停，恢复托盘不会再触发 player:resumed。天色也要扣掉这一段。
    if (on) trayAt=Date.now();
    else if (held && D.pomo) {
      const gap=Date.now()-Math.max(trayAt,pausedAt);
      D.pomo.endsAt+=gap;
      pausedAt+=gap;
    }
  });
  WW.bus.on('player:held', () => { pausedAt = Date.now(); held = true; clock(); });
  WW.bus.on('player:resumed', () => {
    if (held && D.pomo) {
      D.pomo.endsAt += Date.now() - pausedAt;
      ui().live.setPomodoro(D.pomo);
    }
    held = false; clock();
  });
  const bus = () => WW.bus, ui = () => WW.ui, chat = () => WW.chat, stage = () => WW.stage, audio = () => WW.audio;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chars = (s) => [...String(s || '')].length;

  const REGULARS = ['夜航', '芝士焗饭', '小满', '27'];
  const isHerName = (u) => u === '寞寞';
  const REG_INFO = {
    夜航: { avatar: 'yehang', color: '#3f8f8a', level: 7 },
    芝士焗饭: { avatar: 'zhishi', color: '#d9822b', level: 5 },
    小满: { avatar: 'xiaoman', color: '#5f9a4c', level: 3 },
    27: { avatar: 'n27', color: '#8a8a8a', level: 12 },
  };
  // 内容里的头像 key → img/ui/av-*.svg 的文件名
  const AV = { plane: 'yehang', gratin: 'zhishi', wheat: 'xiaoman', 27: 'n27', soda: 'juzi', lemon: 'ningmeng', bear: 'beibei', pomelo: 'ayou',
    kiki: 'kiki', youtiao: 'doujiang', leaf: 'xiaolin', july: 'qiyue', pencil: 'chen', goose: 'goose', wind: 'nanfeng', default: 'default' };
  const avKey = (k) => AV[k] || k || 'default';

  // ---------- 持久状态 ----------
  const DEF = () => ({
    v: 1, visits: 0, name: '', penNamed: false, avatar: 'default', reading: '', stage: 1,
    msgs: [], firstMsg: '', lastMsg: '', said: {},
    qbox: { history: [], closed: false },
    nickDrafts: [], sameName: false, sameNameVod: '', vodsOpened: [],
    stares: 0, glances: { zaima: 0, exit: 0 },
    extra: null, extraOpened: false, s5: false, ended: false, left: false, endedAt: 0,
    voiceHeard: false, devtools: false, insults: 0, controlCounts: {pause:0, mute:0, away:0},
    follow: false, unfollowed: false, gifts: 0, lastLeave: 0, awayLines: [],
    lastSeenDay: 0, revisitShown: 0, watched: 0,
    beat5_completed: false, penCaughtAct1: false, cheeseAlive: false, agreedActors: [], convictionMargin: {}, exitedActors: [],
  });
  let st = DEF();
  function load() {
    st = WW.story.at && !history.state?.jumpSid ? DEF() : Object.assign(DEF(), WW.store.get('st', {}) || {});
  }
  function save() {
    WW.store.set('st', st);
    // 只有进度（第几段.第几次来.是否下播），给页面源代码里的注释用；不含名字和任何你说过的话
    if (D._resetting) return;
    try { document.cookie = `ww_s=${st.stage || 1}.${st.visits || 1}.${st.ended ? 1 : 0}; path=/; max-age=31536000; SameSite=Lax`; } catch (e) { /* ignore */ }
  }

  const D = {
    get st() { return st; }, save, nameRules: null, data: {}, vnow,
    stageT0: vnow(), sessionT0: now(), timers: new Set(), hold: false,
    modalOpen: false, mini: false, lastActivity: now(), herStaring: false,
  };

  // 每段的计时器，换段时清掉
  function at(ms, fn) { const t = setTimeout(() => { D.timers.delete(t); try { fn(); } catch (e) { console.warn(e); } }, ms); D.timers.add(t); return t; }
  function clearStageTimers() { for (const t of D.timers) clearTimeout(t); D.timers.clear(); }

  // 吓人的拍子只在玩家看得见她的时候发生：页面在前台、直播没被弹窗盖住、她没在打字
  // 小游戏开着（谁开的都算）以及关掉后 3 秒：算没在看直播，拍子、探头都不动
  function gameBusy() { return !!D.gameOn || !!WW.games?.running || vnow() - (D.gameEndAt || -1e9) < 3000; }
  // （回放画面里的她、遮挡算没在看、全屏一步、窄窗）用户还没定：代码留着，默认不开（?ui62 测试用）
  D.flags = Object.assign({ ui62: /[?&]ui62\b/.test(location.search) }, D.flags || {});
  const ui62 = () => !!D.flags?.ui62;
  // 小窗分屏（pip.js 设 D.splitHold）：网页里椅子是空的，要看见她的拍子都等着（不跳过、不算次数）；
  //   D.beatWaitingSince() → 最早一个因为分屏在等的拍子从什么时候开始等（vnow 毫秒），没有就是 0
  let splitHold = false;
  Object.defineProperty(D, 'splitHold', { get: () => splitHold, set: (v) => { splitHold = !!v; if (!splitHold) D.splitWaitAt = 0; }, configurable: true });
  D.beatWaitingSince = () => (splitHold && D.splitWaitAt) || 0;
  function watching() { return !splitHold && !gameBusy() && !(ui62() && D.occluded && vnow() - (D.occAt || 0) < 180000) && !document.hidden && !D.modalOpen && !D.clipOpen && !(D.mini && D.miniClosed) && !D.hold && !D.gameOn && !WW.climax?.running && now() - (D.inputAt || 0) > 2500 && !((WW.chat?.uncannyUntil || 0) > Date.now()); }

  // ---------- 数据 ----------
  async function getJSON(path, def) {
    try { const r = await fetch('./' + path, { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } catch (e) { return def; }
  }
  async function loadData() {
    const [her, chatter, members, scrollback, rules, vods, site, music, qa, beats, memes] = await Promise.all([
      getJSON('data/her.json', {}), getJSON('data/chat/chatter.json', {}), getJSON('data/members.json', []),
      getJSON('data/chat/scrollback.json', { today: [], past: [] }), getJSON('data/name-rules.json', null),
      getJSON('data/vods.json', { vods: [] }), getJSON('data/site.json', {}), getJSON('data/music.json', null),
      getJSON('data/qa.json', {}), getJSON('data/beats.json', {}), getJSON('data/memes.json', null),
    ]);
    if (memes && WW.memes) WW.memes.load(memes);
    const mem = (Array.isArray(members) ? members : members.members || []).map((m) => Object.assign({}, m, { avatar: avKey(m.avatar) }));
    D.data = { her, chatter, members: mem, scrollback, rules, vods, site, music, qa, beats };
    Object.assign(chat().data, { her, chatter, members: D.data.members, scrollback });
    if (rules && WW.nickname) D.nameRules = WW.nickname.compile(rules);
  }

  // ---------- 她眼下的状态（给模型看的那一行） ----------
  D.pomo = null;
  D.liveState = function () {
    const mins = D.pomo ? Math.max(0, Math.round((D.pomo.endsAt - (held ? pausedAt : now())) / 60000)) : 0;
    const sinceStart = (now() - D.sessionT0) / 60000;
    return {
      activity: WW.momo.activity(),
      set: `第${WW.momo.task().set}套`, problem: String(WW.momo.task().q),
      cocoa: sinceStart < 6 ? '还剩半杯' : '凉了',
      pomodoro: !D.pomo ? '' : D.pomo.mode === 'break' ? `在休息，还剩${mins}分钟` : `还剩${mins}分钟`,
      rain: '不小',
      xiaoman: D.pomo?.mode === 'break' ? '正在休息，不报做题进度' : D.xiaomanNow, cheese: D.cheeseNow,
      music: (WW.audio?.music?.current?.() || {}).playing ? (WW.audio.music.current().title || '') : '',
    };
  };
  D.xiaomanNow = '在做第3套，快做完了';
  D.cheeseNow = '外卖还没到，在写实验报告';

  // ---------- 开场 ----------
  async function start() {
    load();
    if (WW.outside.pending()) WW.outside.cover();     // 被踢在外面时刷新：还是黑屏
    if (st.work) WW.momo.resume(st.work);
    bus().on('momo:change', ({ key }) => { if (key === 'task') { st.work = WW.momo.work(); save(); } });
    if (st.cheeseAlive) D.cheeseNow = '回来了，没怎么说话';
    st.visits++;
    const revisit = st.visits > 1;
    const day = WW.clock.dayNumber();
    save();
    // 回访：「你进入了直播间」比页面加载完还早
    if (revisit && st.name && !st.ended && !WW.outside.pending()) enterLine(`${st.name} 进入了直播间`);
    await loadData();
    if (st.name) ui().chat?.setSelf?.({ name: st.name, avatar: st.avatar });
    if (st.name && revisit) setTimeout(() => WW.climax?.prepareVoice?.(st.name, st.reading), 4000);

    // 页面之外的那些（选中、复制、截图、全屏、断网、两个标签页、切出去……）：js/meta.js
    if (!WW.meta) await new Promise((r) => { const s = document.createElement('script'); s.src = './js/meta.js'; s.onload = r; s.onerror = r; document.head.append(s); });
    if (st.name || WW.story.at || st.ended) WW.meta.init(D);
    else bus().once('story:named', () => WW.meta.init(D));
    bus().on('ui:clearData', resetAll);
    bus().on('ui:cam', onCam);
    bus().on('audio:oddity', onOddity);
    // atmos.js（房间的木头人、背景里的人）：它动过以后，导演的拍子让开一会儿（见 creepWait）
    bus().on('atmos:creep', (e) => creepMark(e)); bus().on('atmos:step', (e) => creepMark(e));
    bus().on('atmos:figure', (e) => { creepMark(Object.assign({ ms: 12000 }, e || {})); if (e?.where === 'window') juziHint(); });
    bus().on('stage:corrupt', (e) => { if (e?.kind === 'creep') creepMark({ k: e.k, quiet: true }); });
    bus().on('modal:open', ({kind}) => {
      if (D.herAway && (kind==='dm' || kind==='vod') && !WW.action.busy()) WW.action.perform('empty_chair_peek');
    });
    bus().on('games:start', () => { try { stage()?.peekAuto?.(false); stage()?.peekAround?.(null); } catch (e) { /* ignore */ } });
    bus().on('games:end', () => { D.gameEndAt = vnow(); at(3300, () => { if (!gameBusy() && st.stage >= 2 && st.stage <= 4) peekStage(st.stage); }); });
    // 她离开画面（倒水、出门）：常驻观众全部不说话，直到她回来
    { let away = false; Object.defineProperty(D, 'herAway', { configurable: true, get: () => away, set: (v) => { v = !!v; if (v !== away) { away = v; herGone(v); } } }); }
    wirePeek();
    bus().on('meta:returned', noteAway);
    // 两种结局之后：余波
    if (st.ended) { WW.climax.aftermath({ revisit, left: st.s5 && !st.ended }); return; }

    D.hold = true;     // 发「在吗」之前剧情不开始，吓人的、插曲、截图反应都不出
    if (sessionStorage.getItem('broadcast-over')) return fromTower(day);
    setupLive(day, revisit);
    wireUi();
    WW.vod?.init(D);

    if (!/[?&]nowarm=1\b/i.test(location.search)) setTimeout(() => stage()?.breakoutPrepare?.(), 25000);
    const go = async () => {
      if (ui().launcher.isOpen()) await new Promise(resolve=>bus().once('launcher:close', resolve));
      // 旁观时只有常驻之间的公屏闲聊。
      if (!WW.story.at && !st.name) {
        const stop = chat().spectate();
        await new Promise(resolve=>bus().once('story:named',resolve));
        stop();
      }
      D.stageT0 = vnow(); D.sessionT0 = now();
      WW.haunt?.init(D);
      chat().startChatter();
      lightningLoop();
      Z.hold = true;
      await WW.story.start();
    };
    if (WW.desktop) {
      audio().unlock();
      go().catch(e=>console.error('直播间启动失败', e));
      return;
    }
    if (WW.story.at || WW.outside.pending()) {
      audio().unlock();
      return go();
    }
    const g = !audio()?.started && ui().live?.gate ? ui().live.gate({ text: '进入自习室', headphones: true, notify: true }) : null;
    if (g && g.then) g.then(go); else go();
  }

  // 她在楼里被送走了：暖光褪掉，直播间已经停播，公屏停在进楼前那一刻
  async function fromTower(day) {
    sessionStorage.removeItem('broadcast-over');
    const dawn = document.createElement('div');
    dawn.className = 'dawn';
    document.body.append(dawn);
    stage().setVisible(false);
    ui().live.setBadge({ day, start: WW.clock.streamStart });
    ui().members.set(D.data.members);
    for (const m of ui().chat.savedLog()) ui().chat.push(m, { quiet: true, noLog: true });
    wireUi();
    await WW.story.start();
    dawn.classList.add('is-gone');
    setTimeout(() => dawn.remove(), 3600);
  }

  function setupLive(day, revisit) {
    const L = ui().live;
    L?.setBadge?.({ day, start: WW.clock.streamStart });
    L?.setCount?.(5); D.headCount = 5;
    L?.setMic?.(false);
    L?.setCoverImage?.('realcam', WW.lightNow() !== 'night' ? './img/real/realcam_day.jpg' : './img/real/realcam.jpg');
    ui().viewers?.set?.(REGULARS.map((n) => Object.assign({ name: n, state: 'watching' }, REG_INFO[n])));
    ui().viewers?.setHeadCount?.(5);
    sticky();
    L?.setPomodoro?.(null);
    L?.setLatency?.('延迟 1.8s');
    latencyJitter();
    ui().members?.set?.(D.data.members);
    // 往上翻的历史
    const hp = chat().historyProvider();
    if (ui().chat) ui().chat.historyProvider = hp;
    const hist = chat().initialHistory();
    let tail = hist.slice(-30);
    // 刷新：弹幕区还是刚才那样（她、常驻观众、路人和你自己的，ui/chat.js 存的最近 50 条）；存的太旧（隔了 6 小时以上）就只摆你自己的
    const log = ui().chat?.savedLog?.() || [];
    const logFresh = log.length && now() - (ui().chat?.savedLogAt?.() || 0) < 6 * 3600000;
    // 生成的历史要比摆回来的那些更早（时间不能倒着走）：整段往前挪，最后一条落在最早那条存档之前半分钟到一分半
    if (logFresh && tail.length) {
      const t0 = Math.min(...log.map((m) => +new Date(m.time)).filter((x) => x > 0));
      const last = Math.max(...tail.map((m) => +new Date(m.time)).filter((x) => x > 0));
      if (isFinite(t0) && isFinite(last) && last >= t0 - 30000) {
        const shift = t0 - rand(30000, 90000) - last;
        tail = tail.map((m) => (m.time ? Object.assign({}, m, { time: new Date(+new Date(m.time) + shift) }) : m));
      }
    }
    ui().chat?.prependHistory?.(tail);
    if (logFresh) {
      for (const m of log) ui().chat?.push?.(m, { quiet: true, noLog: true });
      // 模型那边也接着刚才的话（不然常驻观众会当你刚来、再欢迎一遍）
      const C = chat();
      if (Array.isArray(C.recent) && !C.recent.length) {
        for (const m of log.filter((x) => x.text && !['system', 'notice', 'pat', 'recall', 'deleted'].includes(x.kind)).slice(-30)) {
          C.recent.push({ id: null, user: m.self ? st.name : m.user, text: m.text, self: !!(m.self || m.kind === 'self'), her: isHerName(m.user) || m.kind === 'her', at: +m.time });
        }
      }
      if (st.name && !revisit && !WW.outside.pending()) chat().system(`${st.name} 重新进入了直播间`);   // 回访的「进入了直播间」上面已经发过
    } else if (st.name && st.msgs.length) {
      for (const m of st.msgs.slice(-8)) ui().chat?.push?.({ user: st.name, text: m.text, self: true, kind: 'self', time: new Date(m.at), avatar: st.avatar }, { quiet: true, noLog: true });
      if (!revisit && !WW.outside.pending()) chat().system(`${st.name} 重新进入了直播间`);
    }
    ui().chat?.setInput?.({ enabled: true });
  }

  // 这一局被踢过几次。次数只有服务端那一份，跟着存档走
  D.kicks = () => WW.story.current?.kick.times || 0;
  // 重新开始：清掉本站在这个浏览器里存的一切（名字、消息、火苗、进度、cookie），回到第一次来
  function resetAll() {
    if (D._resetting) return; D._resetting = true;
    try { WW.board?.forget?.(); } catch (e) { /* ignore */ }   // 陪伴榜(board.js)：清除记录 = 榜上也不留
    // 用户：清除必须是完全重来（被踢的次数也清）。先锁住存储，免得内存里的进度在页面走的时候又写回去；
    // 再带 ?fresh=1 打开，新页面在任何模块加载之前再抹一遍（store.js）
    try { WW.crossPen?.resetAll?.(); WW.runState?.reset?.(); } catch (e) { /* ignore */ }
    try { WW.store.lock?.(); WW.store.clear(); WW.store.wipeAll?.(); } catch (e) { /* ignore */ }
    try { for (const k of Object.keys(localStorage)) if (/^(ww[._]|momo[:_])/.test(k)) localStorage.removeItem(k); } catch (e) { /* ignore */ }
    try { for (const k of Object.keys(sessionStorage)) if (/^(ww[._]|momo[:_])/.test(k)) sessionStorage.removeItem(k); } catch (e) { /* ignore */ }
    try { document.cookie = 'ww_s=; path=/; max-age=0'; } catch (e) { /* ignore */ }
    // 赛博阴气（js/yinqi.js）：刷新之前这张纸从四边烧进来，约 1.5 秒
    let burnMs = 0; try { burnMs = +(WW.yinqi?.burn?.() || 0); } catch (e) { /* ignore */ }
    setTimeout(() => location.replace(location.pathname + '?fresh=1'), Math.max(400, burnMs));
  }
  D.resetAll = resetAll;
  async function askRestart() {
    const U = ui();
    const v = U.sys?.tip ? await U.sys.tip({ title: '清除观看记录', text: '清除后，你的昵称、积分、存档、聊天记录和观看进度都会被删除。确定要重新开始吗？', buttons: [{ label: '取消', value: 'no', primary: false }, { label: '清除', value: 'yes' }] }) : (confirm('重新开始？') ? 'yes' : 'no');
    if (v === 'yes') resetAll();
  }
  D.askRestart = askRestart;
  function sticky(extra) {
    const s = st.stage;
    const lines = [
      { text: '背单词50个', checked: false },
      { text: '刷两套题', checked: false },
      { text: '等你来', checked: st.firstMsg ? true : false },
    ];
    if (extra || st.stickyLine) lines.push({ text: extra || st.stickyLine, checked: null });
    ui().live?.setSticky?.(lines);
  }

  function latencyJitter() {
    let v = 1.8;
    const tick = () => { if (WW.meta?.offline) { setTimeout(tick, 3000); return; } v = Math.min(2.5, Math.max(1.5, v + rand(-0.15, 0.15))); ui().live?.setLatency?.(`延迟 ${v.toFixed(1)}s`); setTimeout(tick, rand(2500, 6000)); };
    setTimeout(tick, 3000);
  }

  function lightningLoop() {
    const go = () => { if (WW.climax?.running || D.calm || !watching() || D.peakQuiet()) { setTimeout(go, 15000); return; } stage()?.lightning?.(); setTimeout(go, rand(90000, 220000)); };
    setTimeout(go, rand(40000, 90000));
  }

  // ---------- 段落 ----------
  function enter(n, opt = {}) {
    if (D.hold && n > 1) return;
    if (!opt.resume && n <= st.stage && st.stage > 1) return;
    clearStageTimers();
    st.stage = n; D.stageT0 = vnow(); save();
    WW.action?.setTwisted?.(n >= 4);   // 撕破脸以后（第四段起）：保留点播的动作和机位，改变目光和表演方式
    peekStage(n);
    if (!st.s5) giftGoal();
    // 换段不打断她正在打的那句：打字提示亮了却没下文，看起来像掉线（只有高潮会掐断）
    bus().emit('story:stage', { stage: n, resume: !!opt.resume });
    try { audio()?.music?.stage?.(n); } catch (e) { /* ignore */ }   // 音乐跟着段落变（音频那边做成幂等）

    try { vodGuard(); } catch (e) { /* ignore */ }
    dolls(n <= 1 ? 0 : n - 1);
  }
  D.enter = enter;
  D.stage = () => st.stage;
  D.since = () => st.name || WW.story.at ? (vnow() - D.stageT0) / 1000 : 0;

  // ---------- 段落----------
  // 每段是一串按顺序走的拍子：上一拍做完（小游戏玩完、弹窗关掉）才数下一拍的间隔。做过的拍子刷新回来直接跳过，不空等。
  function exploring() {
    return !!(D.mini || D.clipOpen || D.modalOpen || document.hidden || now() - (D.navAt || 0) < 20000);
  }
  // 喘口气：至少 min；玩家在逛就一直等（最长 max）。不是干等：这段时间直播照常（弹幕、她写题、回你的话）
  function breathe(min, max) {
    const t0 = vnow(), stg = st.stage;
    min *= DEVK; max *= DEVK;
    return new Promise((res) => {
      const tick = () => {
        if (st.stage !== stg) return;
        const el = vnow() - t0;
        if ((el >= min && !exploring()) || el >= max) { res(); return; }
        at(1500, tick);
      };
      at(1500, tick);
    });
  }
  D.breathe = breathe;
  let displayedAct = 0;
  D.presentStage = s => {
    const n = ['','I','II','III','IV','V'].indexOf(s.act), early = [...LADDER, 'hello', 'removed'].includes(s.node);
    if (Z.hold && !early) Z.hold = D.hold = false;
    if (n > 1) {
      st.said.chicken = true;
      ui().live.setMic(true);
    }
    if (n === displayedAct) return;
    displayedAct = n;
    enter(n, {resume:true});
    if (n === 1) platformIntro();
    if (n===2 || n===3) WW.roomTurns.preload();
    if (n === 2) { adNear(); audio()?.preload?.(['thunder','creak_real']); }
    if (n === 3 || n === 4) {
      s3Ambient(); chapterCard(); stopMotionLoop();
      if (!D.musicGlitching) { D.musicGlitching=true; musicGlitches(); }
    }
    if (n === 4) {
      stage().idleExclude?.(['look_window','look_window_long']);
      stage().keepFaceSize?.(true);
      st.stickyLine ||= pickStickyLine(st.msgs.map(m=>m.text));
      sticky(st.stickyLine);
    }
  };

  function showAnonymous(q,a) {
    if (st.qbox.history.some(item=>item.q===q)) return;
    st.qbox.history.push({q,a,at:Date.now(),posted:true});
    ui().qbox.refreshHistory();
    ui().qbox.setUnread(true);
    save();
  }

  // 27 找来了：私聊替他点开。他在公屏上写着、刚说完等她回话的时候不抢，先亮红点，等他闲下来
  function open27(ctx) {
    const U = ui();
    if (U.chat.tab() === 'public' && (D.inputValue || now() - (D.sentAt || 0) < 20000)) { ctx.later(1500, () => open27(ctx)); return; }
    U.dm.openThread('27');
  }
  // 观众看到这一帧以后才开始打字。直播暂停时，跟画面有关的等待也暂停。
  const WATCH_DELAY = 10000;
  async function afterWatching(fn, extra = 0) {
    const ticket = WW.story.current?.ticket;
    await sleep(WATCH_DELAY + extra);
    if (ticket !== WW.story.current?.ticket || st.ended || WW.climax?.running) return;
    return fn();
  }
  // 同一个人连续打字要读、要想。接别人的话可以在对方打字时就想好。
  const typingGap = text => Math.min(11500, 3100 + chars(text) * 470);
  async function visitorScene(ctx, returning) {
    const name=precedentName(), C=chat(), dm=ui().dm, note=ctx.s.visitor_dm;
    let asking=false;
    const listening=()=>ctx.valid()&&!st.said.visitorGone&&!st.said.visitorQuiet &&
        st.said.visitorDM && dm.viewing(name) && !document.hidden && !ui().live.isPaused();
    const whisper=async()=>{
      if(asking||st.said.visitorVoice||!listening())return;
      asking=true;
      try{
        if(await WW.climax.whisper(note.voice,listening)){
          st.said.visitorVoice=true;
          save();
        }
      }finally{asking=false;}
    };
    for(const event of ['ui:chatTab','dm:thread','audio:ready','player:resumed','player:sound','player:volume']){
      ctx.on(event,()=>ctx.later(60,whisper));
    }
    if (returning) {
      C.system(name+' 进入了直播间');
      setViewers(++D.headCount);
    }
    let previous, publicCount = 0;
    for (const line of ctx.s.lines) {
      if (line.channel!=='public') continue;
      const same = previous === line.speaker;
      // 他连问两句，离开键盘一阵，才回来报平安。
      const gap = returning ? [2800, 4400, 17500, 5900][publicCount++] :
        !previous ? WATCH_DELAY : same ? typingGap(line.text) : 4800;
      await sleep(gap);
      if (!ctx.valid()) return;
      previous = line.speaker;
      // 四句挑衅、移出通知和重连必须指向同一个账号。
      const speaker=REGULARS.includes(line.speaker) ? line.speaker : name;
      C.show(speaker,line.text,{now:true,raw2:true});
      if(returning && publicCount===3){st.said.visitorQuiet=true;save();}
      if(returning && publicCount===2 && !st.said.askedVisitor) {
        dm.show(name,note.return,{reply:true});
        st.said.askedVisitor=true;save();whisper();
      }
    }
    await sleep(returning ? 5200 : 3600);
    if (!ctx.valid()) return;
    if (!returning) {
      if(!st.said.visitorDM) {
        for(const text of note.first.split('\n')){
          dm.show(name,text,{reply:true});
          await sleep(1750);
          if(!ctx.valid())return;
        }
        st.said.visitorDM=true;save();whisper();
        await sleep(3700);
        if(!ctx.valid())return;
      }
      showAnonymous('你是真人吗，坐那写一天了','不算吧');
      await precedentBeat();
      return;
    }
    st.said.visitorGone=true;
    save();
    ui().viewers.grey(name);
    ui().dm.setStatus(name,'offline');
    await sleep(12500);
    if (!ctx.valid()) return;
    showAnonymous('刚才那个人死了吗','没有呀，他留下来了');
  }

  async function scriptLines(ctx) {
    let lastPublic;
    for (const line of ctx.s.lines || []) {
      if (!ctx.valid()) return;
      if (line.channel === 'public') {
        const gap = lastPublic === line.speaker ? typingGap(line.text) :
          lastPublic ? 3800 : ['paid_action','stretch'].includes(ctx.s.node) ? 3400 : 0;
        if (gap) await sleep(gap);
        if (!ctx.valid()) return;
        lastPublic = line.speaker;
      }
      if (['negotiate','welcome','downstairs','request'].includes(ctx.s.node)) {
        const key=ctx.s.node+':'+line.speaker;
        if(st.said[key]) continue;
        st.said[key]=true; save();
        // 重连可能先从公屏记录恢复了邀请。点播窗口仍照常打开。
        if(ctx.s.node==='request' && ui().chat.savedLog().some(m=>m.user===line.speaker && m.text===line.text)) continue;
      }
      if (line.channel.startsWith('dm:')) {
        ui().dm.show(line.speaker,line.text,{ms:11000,reply:true});
      } else if (line.speaker === '寞寞') {
        await chat().herType(line.text,{raw:true,force:true,scripted:true});
      } else {
        mustSay(line.speaker==='死号借用'?'芝士焗饭':line.speaker,line.text);
      }
      if (line.channel !== 'public') await sleep(1450);
    }
    if (lastPublic) await sleep(1450);
  }
  D.presentInsert = async ({s}) => {
    const name=s.active[1];
    await D.frozen;   // 画面正冻着、要黑的那一下先演完
    if(name==='panic_exit') return xiaomanLeave();
    if(name==='excuse'||name==='still') {
      for(const text of s.interruption.lines) { ui().dm.show('芝士焗饭',text,{reply:true}); await sleep(1450); }
      return;
    }
    if(name==='premature') {
      st.prematureSignalMisfired=true;
      await tauntDone;
      if(s.interruption) _st(()=>mustSay(s.interruption.speaker,s.interruption.text), LAMP_BACK+2600);   // 他的号又亮了以后，那句话才冒出来
      return;
    }
    if(name==='walkout'||name==='realize'){
      if(s.interruption) ui().dm.show('27',s.interruption.text,{reply:true});
      if(name==='walkout') {
        chat().silent.add('27');
        ui().viewers.setState('27','grey');
        ui().dm.setStatus('27','offline');
      }
      await sleep(2300);
      return;
    }
    if (name==='cut27') ui().dm.setStatus('27','blocked');
    else if (name==='kick') return kickOut(s);
    else if (name==='blood_flash') await screamHit();
    else if (name==='closer') await lookPastBeat();
    else if (name==='shadow' || name==='empty_eye') await lightningChair();
    else if (name!=='early_dm27') stage()?.gaze?.('camera',{hold:2400,blink:false});
    await sleep(2300);
  };
  const receivePen = (phase, handoff) => ({id:'after_tidy_notice_missing_and_receive',args:{phase,handoff}});
  let handoff, hands, pendingMove;
  async function move(id, opts) {
    await WW.action.settled();
    const result=await WW.action.perform(id,{source:'story',...opts});
    if (!result.done) throw Error('动作没有完成 '+(id.id||id));
  }
  async function finishOrder(spec, moment) {
    // 读档和动作中断后，仍然执行已付过积分的那一项。没有执行回执就不能碰桌。
    if (!pendingMove) {
      if (!spec) throw Error('没有找到已点播的动作');
      await WW.action.settled();
      const replay = await WW.action.perform(WW.action.planRequest(spec), {
        source:'story', paid:true, stayBack:true,
        onStart() { pendingMove=WW.action.settled(); }
      });
      if (!pendingMove) throw Error(replay.error || '点播未启动');
    }
    const result=await pendingMove;
    pendingMove=null;
    if(!result?.done) throw Error('点播中断');
    famousMoment(2, moment);
  }
  // The clock also rings if 芝士 stays. Only the absent branch loses control.
  async function leaveBody(ctx,phase) {
    const S=stage();
    await WW.action.settled();
    if(!ctx.valid())return;
    S.idle(false);
    const head=S._perf.layers.head;
    if(head)S.cancelClip(head.name);
    if(S.rig.frozen)S.rig.unfreeze();
    D.orderedAbsent=true;
    if(phase==='settle')S.glitch('hiccup',480,{sound:true});
    ctx.cleanup(()=>{
      if(WW.action.current()?.id==='act3_unheld')WW.action.interrupt();
    });
    const result=await WW.action.perform({id:'act3_unheld',args:{phase,holdEnd:true}},{source:'story'});
    if(ctx.valid() && D.orderedAbsent && !result.done)throw Error('椅上姿势中断');
  }
  D.reclaimBody=()=>{
    D.orderedAbsent=false;
    if(WW.action.current()?.id==='act3_unheld')WW.action.interrupt();
    if(stage().rig.frozen)stage().rig.unfreeze();
  };
  // 第一单的扣款和页面积分共存。只在等单结束后退一次，第二单给玩具。
  D.orderAbsent=async (channel,text,title,cost)=>{
    D.orderPending=true;
    const receipt={sid:WW.api.getSid(),cost};
    const first=WW.story.current.choices.includes('paid_action');
    if(first)WW.store.set('silentOrder',receipt);
    try{
      const res=await WW.api.v6Step({channel,text,paid:true},{deferStory:true});
      if(res.decision!=='unmoved'){
        if(first)WW.store.set('silentOrder',null);
        ui().points.add(cost);
      }else bus().emit('order:absent',{title});
      await WW.story.update(res);
    }finally{D.orderPending=false;}
  };
  bus().on('story:sync',s=>{
    if(D.orderedAbsent && !s.absent && s.away){
      D.reclaimBody();
      stage().idle(true);
    }
    const paid=WW.store.get('silentOrder');
    if(!paid||paid.sid!==WW.api.getSid()||s.node==='refund_wait'||D.orderPending&&s.node==='knock')return;
    WW.store.set('silentOrder',null);
    ui().points.add(paid.cost);
    ui().chat.notice('这次没点上，积分已退回');
  });
  function famousMoment(n, text) {
    const key='famous:'+n;
    if(st.said[key]) return;
    // 小满自己存图，只把这句玩笑打在公屏上。玩家的截图只看本机操作。
    mustSay('小满',text);
    st.said[key]=true;
    save();
  }
  function actionWindow(ctx,id) {
    ui().points.openFirstOrder();
    WW.action.open(id,{allow:1});
    const win={active:true};
    D.eggWindow=win;
    ctx.on('action:start',a=>{
      if (a.window!==id) return;
      pendingMove=WW.action.settled();
      if(a.source==='perk') {
        WW.api.v6Step({channel:'perk',paid:true,text:a.id},{autoApply:false});
      }
    });
    ctx.cleanup(()=>{
      win.active=false;
      WW.action.close(id);
      ui().chat.setGhost?.('', 'act1');
    });
  }
  let stopEmptyChair;
  D.present=async ctx=>{
    const {s,choose,valid,cleanup,later,on}=ctx;
    const S=stage(), C=chat(), U=ui();
    const node=s.node;
    if (s.act==='II'||s.guard_old_pen||node==='empty'||s.choices.includes('take_pen')){
      const pen=await import('./old-pen.js');
      if(!valid())return;
      pen.bind(ctx);
    }
    if (WW.horror.pending(node)) {
      const waitForRoom = async () => {
        while (valid() && (gameBusy() || document.hidden || replayOpen() || D.modalOpen ||
               U.launcher.isOpen() || !document.body.classList.contains('route-live'))) await ctx.wait(200);
        return valid();
      };
      if (!await waitForRoom()) return;
      await WW.horror.perform(s, waitForRoom, ctx);
      return;
    }
    if (LADDER.includes(node)) return ladder(ctx);
    cleanup(()=>{D.calm=false;});
    const returningAtBell=node==='round' && D.orderedAbsent;
    if (s.act==='III' && s.absent) {
      D.calm=true;
      if(node!=='early_bell' && (!D.orderedAbsent || !S.rig.frozen)){
        await leaveBody(ctx,'hold');
        if(!valid())return;
      }
      if(node==='hiding'||node==='gone')return leaveBody(ctx,'slip');
    } else if(D.orderedAbsent) {
      D.reclaimBody();
      await WW.action.settled();
      if(!valid())return;
      if(returningAtBell)await move('act3_resume_writing');
      S.idle(true);
      if(!valid())return;
    }
    if (['archive','rest','negotiate'].includes(node) && !s.absent) callInRoom(ctx);
    switch(node) {
      case 'hello': await zHerHello(valid); return;
      case 'removed': return kickOut(s);
      case 'welcome':
        st.said.zaima=true;   // 从断点直接进来的没走催「在吗」那段
        U.chat.setGhost(['我在准备期末考试','我在考研','路过随便看看'],'act1');
        cleanup(()=>U.chat.setGhost('','act1'));
        break;
      case 'exam': case 'finals': case 'visiting': break;
      case 'delivery': {
        const steps=[
          [WATCH_DELAY,()=>{
            showAnonymous('你看到那个新来的吗','看到啦');
            st.qbox.gray='刚才那条是谁问的';
          }],
          [4800,()=>mustSay('芝士焗饭','谁在提问箱里问新人啊w')],
          [9600,()=>mustSay('小满','不是我')],
          [10800,()=>mustSay('芝士焗饭','外卖四十多分钟了还没到...要不退了吧')],
          [8600,()=>mustSay('芝士焗饭','已经到了，手机静音了...两个未接来电')],
          [7500,()=>mustSay('芝士焗饭','骑手进不了一楼的防盗门，放楼下外卖架上了')],
          [5000,()=>scriptLines(ctx)],
          [10000,patBeat],
          [0,()=>D.frozen=freezeBeat()],
        ];
        // 她中途停笔看他、把他踢出去，回来都从没说到的那一句接着
        for(let i=st.said.delivery||0;i<steps.length;i++){
          const [rest,step]=steps[i];
          await step(); st.said.delivery=i+1; save();
          await sleep(rest);
          if(!valid()) return;
        }
        return;
      }
      case 'heart_plea': {
        await sleep((s.not_before||0)*1000+100);
        while(valid() && (D.pomo?.mode!=='break' || !watching())) await sleep(500);
        if(!valid()) return;
        const [ask,refusal,plead] = s.lines;
        const was = C.chatterOn;
        C.chatterOn = false;
        S.idle(false);
        try {
          await D.frozen;
          await WW.action.settled();
          if (!valid()) return;
          await S.riseForOrder();
          if (S._perf.penInHand) await move('pen_put');
          if (!valid()) return;
          // 公屏先出现，留出读字、打字和等对方回话的时间。
          const pause = async ms => { await sleep(ms); return valid(); };
          const off=S.performer.on('motionCue',({phase})=>{
            if (phase==='reading_phone' && valid()) mustSay(ask.speaker,ask.text);
          });
          try { await move('act1_rest_phone'); } finally { off(); }
          if (!valid()) return;
          await move({id:'read_monitor',args:{duration:2.5}});
          if (!await pause(650)) return;
          await move('shake_head');
          if (!await pause(1100)) return;
          await C.herType(refusal.text,{raw:true,force:true,scripted:true});
          if (!await pause(4600)) return;
          mustSay(plead.speaker,plead.text);
          await sleep(2300);
        } finally {
          C.chatterOn = was;
          S.idle(true);
        }
        return;
      }
      case 'cheese_order': {
        const was = C.chatterOn;
        C.chatterOn = false;
        S.idle(false);
        try {
          U.chat.system(`芝士焗饭 点播了 那个（${s.cheese_spent} 积分）`,{kind:'redeem'});
          await sleep(2400);
          if (!valid()) return;
          await move({id:'cat_wand',args:{demo:true}});
          if (!valid()) return;
          famousMoment(1, s.famous_moment);
          await sleep(2050);
        } finally {
          C.chatterOn = was;
          S.idle(true);
        }
        return;
      }
      case 'rooster':
        await sleep((s.not_before||0)*1000+100);
        while(valid()&&!watching())await sleep(500);
        if(valid()) await chickenBeat();
        break;
      case 'request':
        actionWindow(ctx,ACT1_WIN);
        U.chat.setGhost?.(['/200 摇花手','/200 比个心'],'act1_hype');
        break;
      // 新人点播时公屏跟着起哄，落座后直接交给下一拍拉椅碰桌。
      case 'laugh': await Promise.all([finishOrder('act1_hype_fallback',s.famous_moment),scriptLines(ctx)]); return;
      case 'paid_action':
        await Promise.all([finishOrder(s.paid_move,s.famous_moment),scriptLines(ctx)]);
        return;
      case 'stretch':
        await S.riseForOrder();
        if (valid()) await Promise.all([move('self_stretch',{stayBack:true}),scriptLines(ctx)]);
        return;
      case 'drop_pen':
        D._penDropRunning=true; st.said.penDrop=true;
        WW.crossPen.configure({mode:'act1',allowPortal:false,allowCatch:false,onCatch:null});
        await move('act1_return_knock');
        if(!WW.crossPen.active) throw Error('旧圆珠笔没有滚出桌沿');
        await move({id:'upright_holder_pick_one_by_one',args:{leaveHeroOffscreen:true}});
        if (!valid()) return;
        // 只有新人这一屏接到了笔。她先看筒口、找遍桌面，发现笔在下面才摊手。
        await move(receivePen('notice'));
        return;
      case 'pen_wait':
        handoff={};
        WW.crossPen.configure({mode:'act1',allowCatch:true,onCatch:({x,y})=>{
          if (!valid()) return;
          // 松手即落。动作和剧情回执并行，不能让笔在等网络时消失。
          handoff.ray=S.penReleaseRay(x,y);
          handoff.caught=true;
          choose('return_pen');
        }});
        if(!WW.crossPen.active)WW.crossPen.spawn({mode:'act1',allowPortal:false});
        hands=WW.action.perform(receivePen('wait', handoff));
        return;
      case 'catch_pen': case 'blackout':
        if(hands) {
          handoff[node==='catch_pen'?'caught':'withdraw']=true;
          const result=await hands;
          hands=null;
          if(!result.done){
            console.warn('接笔动作中断',result.error);
            if(node==='catch_pen') await move(receivePen('receive'));
          }
        }
        else if(node==='catch_pen') await move(receivePen('receive'));
        WW.crossPen.configure({onCatch:null,allowCatch:false});
        if(node==='blackout'){
          await Promise.all([S.playIbCrawlDemand({holdEnd:true}), sleep(3800)]);
          if (!valid()) return;
          S.setIbCrawlMode(false);
          await reclaimPen();
        }
        st.penCaughtAct1=node==='catch_pen';
        st.beat5_completed=true;D._penDropRunning=false;
        WW.runState.patch({beat5_completed:true,penCaughtAct1:st.penCaughtAct1});
        bus().emit('story:beat5_completed',{caught:st.penCaughtAct1});
        return;
      case 'visitor':
        // 她还在休息，等铃响。这段时间照样能点播
        D.breakLeft=true; cleanup(()=>{D.breakLeft=false;});
        await sleep((s.not_before||0)*1000+100);
        D.breakLeft=false;
        await WW.action.settled();
        if(valid()){bumpViewers(3);await visitorScene(ctx,false);}
        return;
      case 'visitor_return': return visitorScene(ctx,true);
      case 'compare':
        // 27 说她一直端着杯子。玩家眼前的她仍然在写字。
        S.idle(false);
        S.play('write',{now:true,force:true});
        try { await scriptLines(ctx); } finally { S.idle(true); }
        return;
      case 'screenshot':
        open27(ctx);
        U.chat.setDmGhost('27','是你那边卡了吧');
        ctx.cleanup(()=>U.chat.setDmGhost('27',null));
        break;
      case 'archive': {
        // 只调度自习动作。翻回放、回答玩家或出现插演时让开。
        const moves=['click_pen','rub_eyes','write_think','think_pen_chin','check_cup','pen_twirl','look_window','write_fast','tap_pen','sip','stretch'];
        moves.forEach((id,i)=>{
          const delay=45+i*68;
          if(delay+14<s.remaining)later(delay*1000,()=>{
            if(!U.live.isPaused()&&!D.kicking&&watching()&&!D.sideBeatOn&&!WW.action.busy()&&!C.busy) return WW.action.perform(id);
          });
        });
        on('replay:shadow',()=>{if(s.choices.includes('pause'))choose('pause');});
        break;
      }
      case 'shadow': await S.play('look_past',{now:true});await sleep(2000);break;
      case 'shadow_reply': open27(ctx); break;
      case 'anonymous': {
        await hairStrand();
        await lookPastBeat();
        if(!valid())return;
        showAnonymous(...s.post);
        await sleep(7000);
        break;
      }
      case 'downstairs':
        await scriptLines(ctx);
        D.cheeseNow='说下楼拿外卖去了';
        await sleep(24000);
        return;
      case 'lazy':
        D.breakLeft=true; cleanup(()=>{D.breakLeft=false;});
        await sleep(1600);
        break;
      case 'early_bell':
        C.silent.add('芝士焗饭');
        presence('芝士焗饭','grey');
        U.points.set(Math.max(80,U.points.get()));   // 到这里至少够点一次最便宜的
        if(s.act==='III' && s.absent)await leaveBody(ctx,'settle');
        return;
      case 'borrowed':
        presence('芝士焗饭','watching');
        await scriptLines(ctx);
        await sleep(600);
        return;
      case 'knock':
        U.chat.setDmGhost('芝士焗饭','说不定真是外卖员，开门看一眼呗');
        cleanup(()=>U.chat.setDmGhost('芝士焗饭',null));
        break;
      case 'refund_wait': return;
      case 'wand_check': return WW.roomTurns.wand(ctx);
      case 'pen_stop': {
        const result=await WW.action.settled();
        if(!valid())return;
        if(result&&!result.done)throw Error('夺回旧笔动作中断');
        await scriptLines(ctx);
        return;
      }
      case 'woken':
        await sleep(3600);
        await scriptLines(ctx);
        return;
      case 'taken':
        await sleep(1200);
        await scriptLines(ctx);
        U.dm.taken();
        return;
      case 'round':
        if(!returningAtBell)await sleep(4200);
        if(s.saved){
          C.silent.delete('芝士焗饭');
          D.cheeseNow='回来了，没怎么说话';
        }
        await scriptLines(ctx);
        await sleep(2600);
        return;
      case 'focus':
        U.qbox.close();WW.crossPen.hide();
        await WW.action.settled();
        const game=await D.playGame('focus','act3');
        if(game.detail?.error||game.reason==='busy')throw Error('专注力测试没有启动');
        ctx.gameResult=game.result;
        await WW.action.settled();
        return;
      case 'empty':
        D.herAway=true; S.hideHer(true,{ms:0});audio().pen(true);
        // Catching the pen issues another empty ticket. The same chair
        // must keep turning through the cap game.
        stopEmptyChair??=WW.horror.chair();
        cleanup(()=>{
          const next=ctx.signal.reason?.nextNode;
          if(next==='empty')return;
          stopEmptyChair();
          stopEmptyChair=null;
          if(next!=='back' && next!=='clear')S.rig.releaseEmptyChair?.();
        });
        // A short look at an ordinary replay, a DM or a question never
        // spends the return. Only the completed hidden recording counts.
        on('vod:end',({id})=>{
          if(['d0412','d0655','d0868','d0001'].includes(id)) {
            st.said.finishedHiddenVod=id;
            save();
          }
        });
        on('vod:close',({id,reason})=>{
          if(reason!=='story' && id===st.said.finishedHiddenVod)choose('close_popup');
        });
        await scriptLines(ctx);
        return;
      case 'back':
        if(WW.desktop){
          await WW.desktopPlatform.returning();
          if(!valid())return;
          if(WW.desktop.browsing)await WW.desktop.enter();
          if(WW.pip.on) WW.pip.close();
          if(!valid())return;
        }
        // 提问箱里的小游戏还开着：面板挡着画面，等他玩完再从桌下起来
        await WW.replayImpact();
        // 游戏的结束卡、全屏恢复和直播画面分属不同帧。真正回到自习室后再起身。
        while (valid() && (WW.games.running || D.gameOn || WW.games.fs.settling() ||
               document.hidden || U.live.isPaused() || U.launcher.isOpen())) await ctx.wait(80);
        if(!valid())return;
        if (!document.body.classList.contains('route-live')) U.go('/');
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if(!valid())return;
        try { await WW.pressure.rise(); }
        finally { D.herAway=false; }
        if(!valid())return;
        WW.horror.returned();
        return;
      case 'negotiate':
        if(!st.said.openRoom){st.said.openRoom=true;underDeskBeat();}
        break;
    }
    await scriptLines(ctx);
  };
  D.holdInteractive = (on) => { D.holdInt = !!on; };
  D.interactivePending = () => (D.holdInt && D.intPending) || null;
  // 回放弹窗开着（ui:occlude source 'vod'，或者回放还在）：要你动手的拍子也等它关上
  const replayOpen = () => !!D.occVod || !!(WW.vod?.cur && document.querySelector('.dlg-vod'));
  async function handsFree(kind) {
    if (!D.holdInt && !replayOpen()) return;
    D.intPending = kind; if (D.holdInt) bus().emit('director:interactiveHeld', { kind, on: true });
    while (D.holdInt || replayOpen()) await new Promise((r) => root.setTimeout(r, 400));
    D.intPending = null; bus().emit('director:interactiveHeld', { kind, on: false });
  }

  // ---------- 小游戏 ----------
  function loadScript(src) {
    return new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); });
  }
  D.playGame = async (kind, source, assist = false) => {
    if (D.gameOn || WW.games?.running) return { result: 'quit', reason: 'busy' };
    const C = chat(), was = C.chatterOn;
    D.gameOn = true;
    C.chatterOn = false;
    let result;
    try {
      result = await WW.games.start(kind, {
        name: st.name, freeQuit: true, storyFocus: source === 'act3',
        darkroom: source !== 'act3', introLabel: source === 'act3' ? '自习室' : '提问箱',
        assist,
      });
    } catch (error) {
      console.error('[story:game]', error);
      result = { result: 'quit', reason: 'error', detail: { error: String(error) } };
    } finally {
      D.gameOn = false;
      D.gameEndAt = vnow();
      if (!D.peakOn && !WW.climax?.running && !st.ended) C.chatterOn = was;
    }
    bus().emit('story:game', { ...result, kind, source });
    return result;
  };

  // ---------- 第一段 ----------
  // ---------- 芝士催你发「在吗」（第一幕第一拍）----------
  // 起好名字只算进了屋：随便聊，不发「在吗」就一级一级往上催，最后把人踢出去。发了，一切当场停下来，芝士接着问考研。
  // 哪一级、多少秒、走到哪儿都登记在 Monet（act-1.json 开头那几个节点），这里只管演和停表：
  // Z.t 是这一级已经过了多少毫秒，玩家正在打字、开着回放或小游戏、切出页面时不走，数够了才报超时
  const LADDER = D.ladder = ['arrival', 'poke', 'nudge', 'flood', 'tips', 'stare'];
  const Z = { on: false, node: '', lvl: -1, t: 0, timers: new Set(), cards: [], wrongAt: 0 };
  const zData = () => D.data.beats.zaima;
  const zOn = () => LADDER.includes(WW.story.current?.node);
  function isZaima(text) {
    const at = /^@(\S+)\s*/.exec(text);
    if (at && !/^(寞寞|主播)$/.test(at[1])) return false;
    const s = text.slice(at ? at[0].length : 0).replace(/[\s~～!！。.,，、…]/g, '');
    return /^(请问)?(寞寞|主播|你|有人|还)*((在不在|在(吗|嘛|么|麽|不|没))+|在[?？]+|zaima)(寞寞|主播|呀|啊|w)*[?？]*$/i.test(s);
  }
  D.isZaima = isZaima;
  function ladder(ctx) {
    const { s } = ctx;
    if (Z.sent || st.said.zaima) return ctx.choose('zaima');   // 发出「在吗」的同时正好到点，先换了一级：照样算数
    if (Z.node !== s.node) {
      // 刷新回来停在刚才那一级，过几秒重来一遍
      const wait = Z.node || (D.pokeBack && s.node === 'stare') ? 0 : 4000;
      Object.assign(Z, { on: true, node: s.node, lvl: LADDER.indexOf(s.node) - 1, t: 0 });
      if (Z.lvl < 0) zHello(); else if (wait) zLater(wait, () => zLevel(Z.lvl)); else zLevel(Z.lvl);
    }
    let last = vnow();
    const tick = () => {
      if (!Z.on) return;
      const n = vnow();
      if (!zPaused()) Z.t += n - last;
      last = n;
      if (Z.t > s.timeout * 1000 + 200) ctx.send('/timeout'); else ctx.later(250, tick);
    };
    tick();
  }
  function zPaused() {
    return replayOpen() || gameBusy() || D.modalOpen || !!ui().launcher.isOpen() || (!!D.inputValue && now() - (D.inputAt || 0) < 4000);
  }
  function zLater(ms, fn) { const id = setTimeout(() => { Z.timers.delete(id); if (Z.on) fn(); }, ms); Z.timers.add(id); }
  function zLines(list, from = 0) { let t = from; for (const l of list) { zLater(t, () => mustSay(l.user, l.text)); t += rand(1500, 2300); } }
  function zHello() {
    if (st.said.hello) return;
    const [hi, box] = D.data.her.hello;
    zLater(1800, async () => {
      st.said.hello = true; save();
      stage().gaze('camera', { hold: 2600 });
      await chat().herType(hi, { raw: true, glance: false });
      // 他已经开口就让她接着聊，不往对话中间插一条提问箱介绍。
      const last = D.sentAt;
      zLater(5000, () => {
        if (last === D.sentAt && !chat().busy && !st.msgs.length && !zPaused())
          chat().herType(box, { raw: true });
      });
    });
  }
  function zLevel(n) {
    const B = zData();
    ui().chat.setGhost(B.opts, 'zaima');
    const back = D.pokeBack; D.pokeBack = false;     // 没发「在吗」被踢，刚回来
    Z.silent = back && n === 4;
    if (back && !Z.silent) zLines(B.poke_back);
    if (n === 0) zLines(B.poke);
    else if (n === 1) zLines(st.firstMsg ? B.level1.slice(1) : B.level1);   // 说过话的人没在潜水，只催他发在吗
    else if (n === 2) zLater(back ? 4000 : 0, () => zFlood(B));
    else if (n === 3) zTips();
    else if (Z.silent) zAwait(B);
    else zStare(B);
  }
  function zText() {
    return Math.random() < 0.52 ? '在吗' : pick(['在吗？', '在吗在吗', '在不在', '在嘛', '在吗。', '在？', '在吗在吗在吗', `${st.name} 在吗`, '在吗?', '在么']);
  }
  // 一群游客刷「在吗」，越刷越密，最后公屏和弹幕满屏都是，然后一下全停。常驻自己从不这么发
  function zFlood(B) {
    const C = chat(), U = ui(), dm = U.live.danmaku, until = 12500, style = pick(['chat', 'danmaku']);
    C.chatterOn = false;
    Z.title = document.title; document.title = '在吗';
    C.burstUntil = now() + until + 4000;
    const row = () => U.chat.crowd(crowdId(true), zText());
    const fly = () => { const big = Math.random() < 0.12; dm.push(zText(), { force: true, size: big ? 'big' : Math.random() < 0.25 ? 'small' : 'normal', speed: big ? 0.65 : 0.75 + Math.random() * 0.1 }); };
    let n = D.headCount || 5;
    for (let t = 0, gap = 1500; t < until; t += gap, gap = Math.max(320, gap * 0.86)) {
      const from = t;
      zLater(t, () => {
        if (style === 'chat' || from > 2600) row();
        if (style === 'danmaku' || from > 2200) fly();
        if (Math.random() < 0.6) setViewers(n = Math.min(28, n + 1 + Math.floor(from / 2500)), 300, { surge: true });
      });
    }
    Z.flood = audio().flood({ ms: until });
    zLater(until - 2600, () => { Z.wall = dm.wall('在吗　'.repeat(14), { ms: 4600 }); });   // 从右边压过来，盖满整个画面
    for (let i = 0, t = until - 2600; i < 32; i++, t += 55 + Math.random() * 25) zLater(t, row);
    zLater(until, () => { zQuiet(); zLines(B.after_flood, 3300); });
  }
  // 刷屏一下全停
  function zQuiet() {
    Z.wall?.remove(); Z.wall = null;
    Z.flood?.stop('cut'); Z.flood = null;
    ui().live.danmaku.clear(0);
    if (Z.title) { document.title = Z.title; Z.title = ''; }
  }
  // 平台弹窗一张张叠上来，越来越快。× 只关掉那一张；卡片不压输入框
  function zTips() {
    [0, 7000, 12500, 16500, 19500, 21800].forEach((t, i) => zLater(t, () => zTipCard(i % 2 ? '请回复：在吗' : '你还没有打招呼')));
  }
  function zTipCard(text) {
    const { el, icon } = ui()._, n = Z.cards.length, narrow = innerWidth <= 1080;
    const x = el('button', { class: 'icon-btn st-x', type: 'button', 'aria-label': '关闭', html: icon('close') });
    const card = el('div', { class: 'sys-tip', role: 'dialog', 'aria-label': '系统消息' },
      el('div', { class: 'st-h' }, el('b', { text: '系统消息' }), x), el('p', { class: 'st-t', text }));
    x.addEventListener('click', () => { card.remove(); Z.cards = Z.cards.filter((c) => c !== card); });
    const col = document.querySelector('.chat-col').getBoundingClientRect();
    const under = Math.max(0, document.getElementById('player-slot').getBoundingClientRect().bottom);   // 窄屏叠在画面底下，不挡她的脸
    card.style.cssText = narrow ? `top:${under + 10 + n * 14}px;bottom:auto;left:${12 + n * 3}px;z-index:${97 + n}`
      : `right:${innerWidth - col.left + 16 + n * 30}px;bottom:calc(${20 + n * 12}px + var(--notice-h));z-index:${97 + n}`;
    document.body.append(card); Z.cards.push(card);
    audio().sfx('ping', { gain: -2 + Math.min(4, n) });
  }
  // 她停下来，抬头盯着你，弹幕冻住，屋里的声音全没了。她打字，不出声
  async function zStare(B) {
    const S = stage(), dm = ui().live.danmaku;
    chat().chatterOn = false;
    S.recover();
    await cutTo('camera', { hold: -1 });
    if (!Z.on) return;
    S.freezeBody(60000, { glance: false, target: 'camera' });
    for (let i = 0; i < 14; i++) zLater(i * 130, () => dm.push('在吗', { force: true, now: true, size: pick(['small', 'normal', 'normal', 'big']), speed: rand(0.6, 1.5) }));
    zLater(2600, () => { dm.freeze(); audio().music.distort('skip', { back: 0.42 }); });
    zLater(2800, () => { Z.hush = hushOn(); });
    zLater(5200, async () => {
      await chat().herType(B.stare_her, { raw: true, force: true, noBody: true, glance: false });
      if (Z.on) zLines(B.stare, 2400);
    });
  }
  // 不发「在吗」第二次被踢再回来：黑屏一掀开，屋里已经没声音，她早停了笔盯着你，谁也不说话。她在喘气，眼睛跟着鼠标走
  async function zAwait(B) {
    const S = stage();
    chat().chatterOn = false;
    Z.hush = hushOn();
    ui().live.danmaku.clear(0);
    S.headTo('camera', { ms: 0, snap: true, hold: -1 });
    await sleep(400);
    S.freezeBody(60000, { glance: false, breathe: true });
    WW.outside.uncover();
    if (Z.on) zLater(1200, () => zAsk(B));
  }
  const zAsk = (B) => chat().herType(B.stare_her, { raw: true, force: true, noBody: true, glance: false });
  // 把催的那些全收干净
  function zClear() {
    Z.on = false;
    for (const t of Z.timers) clearTimeout(t);
    Z.timers.clear();
    zQuiet();
    for (const c of Z.cards) c.remove();
    Z.cards = [];
    chat().burstUntil = 0;
  }
  function zThaw() {
    zClear();
    if (Z.hush) { hushOff(Z.hush); Z.hush = 0; }
    ui().chat.typing(false);
    ui().chat.setGhost('', 'act1');
    if (Z.lvl >= 4) { stage().unfreezeBody(); stage().recover(); }
  }
  function zResolve() {
    const high = Z.lvl >= 2;
    st.said.zaima = Z.sent = true; save();
    zThaw();
    if (high) setViewers(D.headCount || 5, 0, { surge: true });
    WW.story.choose('zaima');
  }
  async function zHerHello(valid) {
    const C = chat(), S = stage(), B = zData();
    // 关窗后回到 hello，只接着说公屏上还没有的几句。
    if (!st.said.zaimaProgress) {
      await sleep(rand(700, 1100));
      if (!valid()) return;
      S.gaze('camera', { hold: 6000, blink: false });
      await C.herType(B.her, { raw: true, force: true, noBody: true, glance: false, valid });
      if (!valid()) return;
      st.said.zaimaProgress = 1;
      save();
      bus().emit('story:zaima');
      await sleep(rand(2200, 2800));
    }
    for (const l of B.after.slice(st.said.zaimaProgress - 1)) {
      if (!valid()) return;
      mustSay(l.user, l.text);
      st.said.zaimaProgress++;
      save();
      await sleep(rand(1500, 2300));
    }
    C.chatterOn = true;
  }
  // 催的时候发了别的：那种一两个字应付的，芝士顶回去；正经说话照样有人接。她盯着你的时候，只认「在吗」
  function zWrong(text) {
    if (Z.lvl < 0) return false;
    const talk = chars(text) >= 5 || /[?？吗呢啥谁@]/.test(text), stare = Z.lvl >= 4;
    if ((stare || !talk) && now() - Z.wrongAt > 9000) {
      Z.wrongAt = now();
      zLater(rand(1400, 2200), () => (Z.silent ? zAsk(zData()) : mustSay('芝士焗饭', zData().wrong)));
    }
    return stare;
  }
  function platformIntro() {
    const U = ui(), B = D.data.beats || {};
    U.trend?.set?.(WW.desktop ? 1 : st.stage >= 4 && st.said.crowd ? 3 : 37, { instant: true });
    if (st.stage < 4) U.fraud?.set?.(B.fraud?.normal || '【反诈提醒】陌生来电请先沉默三秒，谨防AI换声诈骗');
  }
  function crowdId(anon) {
    if (!anon) { const r = WW.board?.viewerName?.(); if (r) return r; }   // 陪伴榜(board.js)：以前来过的真人（有时）
    const B = D.data.beats?.crowd?.ids || [];
    if (Math.random() < 0.3 && B.length) return pick(B);
    return Math.random() < 0.55 ? '游客' + String(Math.floor(1000 + Math.random() * 9000)) : '用户_' + Math.random().toString(16).slice(2, 8);
  }
  const VBAND = { 1: [3, 12], 2: [4, 16], 3: [6, 22], 4: [8, 30] };
  function setViewers(n, ms = 1200, o = {}) {
    const surge = o.surge || D.crowdOn || st.said.crowd || st.stage >= 5 || !!WW.climax?.running || st.ended;
    if (!surge) {
      const b = VBAND[st.stage] || [3, 30], top = b[1] + (D.memeMob ? 30 : 0);
      n = Math.max(b[0], Math.min(top, Math.round(+n || 0)));
      const cur = D.viewN || D.headCount || 5;
      ms = Math.max(ms || 0, Math.min(12000, 800 + Math.abs(n - cur) * 380));   // 一个一个地变，不跳
    }
    D.viewN = n;
    const V = ui().viewers;
    // 只走一个入口（setCount 自己会更新画面右上角）：另外两个同时立刻写，会和动画来回闪
    if (V?.setCount) V.setCount(n, { ms }); else { ui().live?.setCount?.(n); V?.setHeadCount?.(n); }
  }
  // 被踢的那一刻：别的拍子都让开，记住人在外面
  D.kicked = (s) => {
    const U = ui(), n = s.kick.times + 1;
    D.kicking = true;
    if (zOn() || s.node === 'removed') { zThaw(); Z.node = ''; }
    WW.outside.mark(n, n > 3 ? 'lunge' : 'wait');
    U.chat.typing(false);
    U.chat.setInput({ enabled: false, placeholder: '你已被移出直播间' });
    bus().emit('story:kicked', { n, why: s.kick.cause || s.node });
    return n;
  };
  async function kickOut(s) {
    const shots = s.kick.cause === 'shots', last = s.kick.times >= 3;
    const controls = s.kick.cause === 'controls';
    if (controls) await WW.controlHorror.play(s);
    else if (shots) await WW.meta.rage({ last });      // 第八张放完才开始算门外的时间。第四次被踢直接扑脸
    else if (!last) { stare(3, 8000); await sleep(2400); }   // 玩梗玩过头：她先停笔抬头盯住他，再把人请出去
    const n = D.kicked(s);
    chat().system(`${st.name} 已被移出直播间（原因：未遵守自习室规则）`);
    if (last) return WW.outside.strikeDead();
    if (!shots && !controls) await sleep(1700);
    await WW.outside.out(n);
  }
  // 直播画面现在看得见吗（标签页在前面、播放器至少一半在屏幕里，或者小窗开着）
  function playerSeen() {
    if (document.hidden) return false;
    if (D.mini) return !D.miniClosed;
    const r = document.getElementById('player')?.getBoundingClientRect(); if (!r || !r.height) return false;
    return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= r.height * 0.5;
  }
  function sysLine(text, kind) { const U = ui(); if (U.chat?.system) U.chat.system(text, { kind }); else chat().system(text); }
  function patBeat() {
    if (st.said.pat) return; st.said.pat = true; save();
    sysLine(fillX(D.data.beats?.pat || '寞寞 拍了拍 {name}'), 'pat');
    if (audio()?.pat) audio().pat({ close: false }); else audio()?.sfx?.('pat');
  }
  // ---------- Act 1 Beat 5: Cross-Screen Pen Drop, Drag-to-Catch & 1-by-1 Pickup / 10s Blackout ----------

  // Act 1 Beat 4：芝士焗饭起哄 → 玩家点一个动作（这时攒的分正好够一次）→ 她做完（可能半分钟、一分钟）→ Beat 5 掉笔。
  // 窗口只给「等玩家开口」设上限；动作本身做多久都等。没人点，她自己起身伸个懒腰，回座位时一样碰到桌子。
  const ACT1_WIN = 'act1_hype';
  async function reclaimPen(){
    const S=stage(), C=chat();
        const tk = hushOn();
        const reveal = WW.horror.darkPage();
        let reclaim;
        try {
          audio().sfx('pen_drag', { pos: { x: 0, y: -0.6, z: -0.3 } });
          WW.crossPen?.hide?.();
          S.recover();
          await new Promise(r => _st(r, 4000));
          // 收笔动作在第 4 秒转头。先把凝视放慢，伸手时恢复正常速度。
          S.setSpeed(0.44);
          reclaim = WW.action.perform({id:'act1_pen_unreturned_reclaim',args:{clearIbHold:true}});
          await new Promise(resolve => root.requestAnimationFrame(resolve));
        } finally {
          reveal();
          hushOff(tk);
        }
        const restore = _st(() => S.setSpeed(1), 8500);
        try {
          const result = await reclaim;
          if (!result.done) {
            console.warn('收笔被打断，等当前动作完成后重试',result.reason || result.error);
            S.setSpeed(1);
            await move({id:'act1_pen_unreturned_reclaim',args:{clearIbHold:true}});
          }
        } finally {
          _ct(restore);
          S.setSpeed(1);
        }
      }
  // ---------- Act 2 Beat 1 & Beat 3: Neck Snap While Writing + 27 Live Desync ----------

  // 第一个异常：身体卡住，眼睛还在跟着你的鼠标；半秒黑帧
  async function freezeBeat() {
    if (st.said.freeze) return; st.said.freeze = true; save();
    const S = stage();
    const hold = S.freezeBody(9500, { room: true });
    seatCheck(5400);
    await hold;
    for (let k = 0; k < 120 && !playerSeen(); k++) await sleep(500);   // 黑那一下要落在你看得见的时候
    const seen0 = playerSeen();
    audio()?.glitch?.('hiccup', 120);
    if (!WW.safeMode) {
      const tk = hushOn();
      try { await blackFrame(700); } finally { hushOff(tk); }
    } else { S?.glitch?.('hiccup', 700); audio()?.glitch?.('hiccup', 700); }
    // 黑屏是一面镜子：只有你真看见了那一下黑，才有人提
    if (!seen0 || !playerSeen()) return;
    await sleep(WATCH_DELAY);
    const t = sayLines(D.data.beats?.freeze_after || [], [3200, 4500]);
    at(t + 900, () => { chat().later(rand(2400, 3400), () => say('27', '。')); });
  }
  // 直播画面黑半秒（只盖播放器，不盖页面）
  // 黑帧 = 数字零（fx.hush 只恢复自己切的；没有 fx 就直接切 Audio，-1 表示要自己恢复）
  function hushOn() {
    if (WW.fx?.hush) return WW.fx.hush();
    const A = audio(); try { if (!A?.cut || A.state?.()?.cut === 'silence') return 0; } catch (e) { return 0; }
    A.cut('silence'); return -1;
  }
  function hushOff(tok) { if (tok === -1) audio()?.cut?.('restore'); else if (tok) WW.fx?.unhush?.(tok); }
  function blackFrame(ms) {
    if (ui().live?.blackFrame) return ui().live.blackFrame(ms);
    const host = document.getElementById('player') || document.querySelector('.player');
    if (!host) return sleep(ms);
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;inset:0;background:#000;z-index:40;pointer-events:none';
    host.append(d);
    return sleep(ms).then(() => d.remove());
  }
  // 鸡叫：她拿起手机刷 → 投屏给大家看 → 停在一个视频上 → 好笑 → 再放一遍，声音坏掉 → 手机掉了、投屏断开
  // → 她慢慢抬头看你，眼睛全黑 → 她发的图碎掉被删。每一步都留够时间（用户：还没熟悉就鸡叫了、没有刷手机、没有手机视角）
  async function ensurePhonecast() {
    if (!WW.phonecast) { if (!D._pcP) D._pcP = loadScript('./js/phonecast.js'); await D._pcP; }
    return WW.phonecast || null;
  }
  async function chickenBeat() {
    const C = chat(), was = C.chatterOn;
    C.chatterOn = false;
    bus().emit('story:beat', {key:'chicken'});
    delete st.qbox.gray;
    // 鸡叫视频从拿起手机到收尾的静默都算演出：这期间收到的回复等它彻底演完再打出来
    bus().emit('story:scripted', {key:'chicken', on:true});
    try {
      await chickenRun();
      // 这段静默属于演出。等它结束，才交给剧本发小满的收尾台词。
      D.rungUntil = Math.max(D.rungUntil || 0, vnow() + 21000);
      await sleep(21000);
    } finally {
      C.chatterOn = was;
      bus().emit('story:scripted', {key:'chicken', on:false});
    }
  }
  async function chickenRun() {
    // 和公屏共用导演时钟，暂停或切出网页都不计入这十秒。
    try { WW.fx?.preload?.([CHICK_HIT, './img/photo/chicken_hen.jpg']); audio()?.preload?.(['chicken_scream', 'scream_tail']); } catch (e) { /* ignore */ }
    const S = stage(), C = chat(), A = audio(), U = ui(), B = D.data.beats?.chicken || {};
    const dm = U.live?.danmaku, SP = S?.phone, PC = await ensurePhonecast();
    const feed = B.feed || [];
    let vIdx = feed.findIndex((x) => x.target);
    if (vIdx < 0) { for (let k = feed.length - 1; k >= 0; k--) if (feed[k]?.video) { vIdx = k; break; } }
    vIdx = Math.max(0, vIdx);
    try { WW.fx?.preload?.(feed.map((x) => x.img).filter(Boolean)); } catch (e) { /* ignore */ }
    await WW.action.settled();
    if (S._perf.penInHand) await move('pen_put');
    const up = await SP.pickUp({ ms: 1900 });
    if (!up.done) throw Error('没能拿起手机');
    ui().live.setMic(true);
    let scroll = SP.scroll({ms:95000,auto:false});
    st.said.chicken = true; save();
    await afterWatching(() => mustSay(B.notice.user, B.notice.text));
    await sleep(4200);
    await C.herType(B.reply, { raw: true });
    await sleep(1600);
    // 2 投屏（第 1 张：同人图）
    PC?.open?.({ items: feed, title: B.cast_title || '寞寞的手机' });
    // 图已经划走，观众的评论才到。短视频说的是结尾，必须等播放完才计时。
    const comments = [];
    function react(line, extra = 0) {
      if (!line) return;
      comments.push(afterWatching(() => mustSay(line.user, line.text), extra));
    }
    react(B.cast);
    react(feed[0]?.react, 2800);
    await sleep(feed[0]?.stay || 2800);
    // 静态图滑走，方块镇视频播完再往下刷。
    for (let i = 1; i <= vIdx; i++) {
      if (SP?.flick) SP.flick(); else if (!SP?.scroll) S?.play?.('look_phone', { now: true });
      PC?.at?.(i);
      const it = feed[i] || {};
      if (i < vIdx && it.tapPlay && it.mp4 && PC?.playClip) {
        await sleep(850);
        scroll?.stop?.(); SP?.watch?.({ ms: (it.stay || 19900) + 1200 });
        S?.phoneLight?.();
        if (await PC.playClip({ ms: it.stay || 19900 })) react(it.react);
        await sleep(400);
        scroll = SP?.scroll ? SP.scroll({ ms: 60000, auto: !SP.flick }) : null;
        continue;
      }
      react(it.react);
      await sleep(i === vIdx ? 1100 : (it.stay || rand(2400, 3100)));
    }
    // 停在树上的鸡。
    scroll?.stop?.(); SP?.watch?.({ ms: 30000 });
    await sleep(1400);
    S?.phoneLight?.();
    const h1 = A?.chicken?.({ broken: false });
    PC?.play?.({ ms: 5400 });
    const heard = sleep(WATCH_DELAY);
    // 第一遍只有鸡叫，没有第二遍的 burst 事件。
    await sleep(1350);
    S.expression('happy', 0.8, 260);
    await Promise.race([h1?.ended || sleep(2800), sleep(4600)]);
    PC?.pause?.();
    await sleep(700);
    S.expression('neutral', 0, 300);
    const id = await C.herType(B.her_post || '笑死', { raw: true });
    // 笑声对应第一遍。等他们笑完再重播，不能有一条笑声拖进尖叫后面。
    await Promise.all([...comments, heard]);
    for (const [i,line] of B.react1.entries()) {
      if (i) await sleep(2350);
      dm?.push?.(pick(['哈哈哈哈哈哈', '哈哈哈哈', '笑死', '哈哈哈哈哈哈哈']));
      mustSay(line.user,line.text);
    }
    await sleep(2200);
    await peak(async () => {
      // 第二遍跟随音轨的 burst，切图和尖叫共用落帧回调。
      await C.herType(B.replay || '再听一遍', { raw: true });
      await sleep(600);
      S?.phoneLight?.();
      const h2 = A?.chicken?.({ broken: true });
      PC?.at?.(vIdx); PC?.play?.({ ms: 1500, broken: true, scale: 1.65, zoomTo: feed[vIdx]?.zoom || [0.53, 0.13] });
      await h2.burst;
      PC.burst();
      D.heardScream = WW.story.current.ticket;
      const startled = sleep(WATCH_DELAY);
      S.headTo('camera', { ms: 0, snap: true, hold: 24000, blink: false });
      const hitMs = 860;
      screamHit(hitMs, true);
      // 尖叫那一下她手一抖，手机 0.25 秒后砸到桌上，正好对上声音里那一下（cut）
      if (SP?.drop && SP.holding) { await sleep(200); SP.drop({ still: true }).then(() => S.freezeBody(60000, { glance: false, target: 'camera' })); } else { await Promise.race([h2?.cut || sleep(500), sleep(1500)]); A?.sfx?.('phone_drop'); }
      const dropP = PC?.drop?.({ hold: 3200 });
      await sleep(hitMs + 5100);
      if (!WW.safeMode) A.screamTail({behind:true});
      await startled;
      for (const [i,line] of B.react2.entries()) {
        if (i) await sleep(3600);
        C.show(line.user,line.text,{now:true,raw2:true});
      }
      await sleep(4800);
      await dropP;
      if (id != null) {
        await U.chat.tear(id);
        U.chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' });
      }
      S.unfreezeBody();     // 那句“笑死”碎掉以前她整个人定着，之后才低头接着写
      S.headTo(null);
      if (SP.holding) await SP.putDown({ms:1500});
    }, { pre: 0, post: 0, key: 'chicken' });
  }

  const CHICK_HIT = './img/scare/chicken_doodle.jpg';
  function screamHit(ms = 780, chicken = false) {
    const image = chicken ? CHICK_HIT : './img/scare/real_wrong.jpg';
    const pos = chicken ? '41% 52%' : '53% 42%';
    const S = stage(), A = audio();
    ui().stimulus?.mark?.('scare');
    if (WW.safeMode) {
      S.glitch('hiccup',ms);
      A.scream({ms,gain:-10});
      return;
    }
    WW.meta?.buzz?.(260);
    WW.fx.hit({
      frame:'#player', image, pos, ms,
      motion:['stop','shake'], sound:[()=>A.scream({ms,chicken})],
      after:'snap', passThrough:true, wait:900,
      content(layer,{at}) {
        // 第二次推近对准画上的眼睛。
        const img=layer.querySelector('img');
        const aspect=layer.clientWidth/layer.clientHeight;
        const zoom=Math.min(1.85,Math.max(1,aspect*1.18));
        img.style.transformOrigin=pos;
        at(Math.round(ms*0.52),()=>{
          img.style.transform=`translate(-3%,8%) scale(${zoom})`;
        });
      },
      onLand:()=>WW.dex?.seen?.(image),
    });
  }

  // ---------- 第二段 ----------
  function adNear() { st.said.ad = true; save(); ui().ad?.set?.('near'); }
  // 醒目留言（有的几秒后被删，删了留在原处）
  function sc(user, text, o = {}) {
    const U = ui();
    const id = U.chat?.superchat ? U.chat.superchat(user, fillX(text), { ms: o.ms || 12000, color: o.color, avatar: o.avatar || avOf(user) }) : chat().viewerSays(user, fillX(text), { now: true });
    if (o.del && id != null) setTimeout(() => U.chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), o.del);
    return id;
  }
  function avOf(user) { return REG_INFO[user]?.avatar || (user === '在吗' ? 'zaima' : 'default'); }
  function sc27Clip() {
    if (st.said.sc27clip || st.stage > 3 || chat().silent.has('27')) return;
    st.said.sc27clip = true; save();
    setTimeout(() => sc('27', D.data.beats?.sc27_clip || '她叫你名字的时候别答应', { del: 4000 }), rand(2000, 3200));
  }
  // 送她走要 27 讲过那一次；那一拍没演成（27 被禁言了、已经到第四段），第三段起照样能送
  const sendRuleOk = D.sendRuleOk = () => !!st.said.rule27 || st.stage >= 4 || chat().silent.has('27');
  function lightningChair() {
    if (['shadow','empty_eye'].includes(WW.story?.current?.active?.[1])) return;
    if (st.said.lchair) return; st.said.lchair = true; save();
    const S = stage();
    // 不是「她不见了」，是「她在不该在的地方」：第一下闪电椅子空着，墙角站着一个她的形状；
    // 第二下，那个形状已经站到椅子后面了。灯回来，她坐在那儿写题，像什么都没发生，也不看你。
    S?.figures?.(1, { preset: 'corner1' });
    S?.lightning?.({ empty: true, emptyMs: 1800, jolt: false, delay: rand(1800, 2500) });
    setTimeout(() => S?.figures?.(0), 1850);
    setTimeout(() => {
      // 第二下：同一帧房间静到零；她回到椅子上那一帧声音回来，近处一声雷正好落在这一帧
      // 雨关着就没有雷（雷走雨的总线）：这一帧换成你房间里地板一声（不走静音闸，静下来也听得见）
      S?.figures?.(1, { preset: 'behind' });
      const tk = hushOn();
      S?.lightning?.({ empty: true, emptyMs: 1300, jolt: false, delay: 1360 });
      let rain = true; try { rain = audio()?.state?.()?.rain !== false; } catch (e) { /* ignore */ }
      if (!rain) audio()?.sfx?.('creak_real', { gain: -10 });
      setTimeout(() => { S?.figures?.(0); hushOff(tk); }, 1350);
    }, 2700);
    // 弹幕不大惊小怪：多数人什么都没看见；看见的那一个（27）没人接，而且被删了
    const LE = D.data.beats?.lightning_empty || [];
    let t = rand(6000, 7000);
    for (const l of LE) {
      const del = l.user === '27' && l.text !== '。';
      chat().later(t, () => { const id = say(l.user, l.text, del ? { now: true } : undefined); if (del && id != null) chat().later(3200, () => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' })); });
      t += rand(2600, 4200);
    }
    return sleep(4200);
  }

  // 在线人数是晴雨表（昆池岩）：每出一次事就往上跳一截（看热闹的人闻着味来了）；人群来了以后照样跳
  function bumpViewers(n) {
    if (!n) return;
    if (D.crowdOn || st.said.crowd) { setViewers((D.viewN || 486) + n, 2200); return; }
    D.headCount = (D.headCount || 5) + n; setViewers(D.headCount, 2200);
  }
  // R2 不打招呼：正聊着天就来；弹幕晚两三秒才断（大家正打着字），断四五秒，然后有一两句迟到的反应
  async function hit(fn, o = {}) {
    if (D.peakOn) return fn();
    const C = chat(), U = ui();
    const p = Promise.resolve().then(fn);
    if (o.bump) at(rand(1800, 3000), () => bumpViewers(o.bump));
    await sleep(rand(2000, 3000));
    const chatWas = C.chatterOn; C.chatterOn = false;
    D.peakOn = true; U.live?.danmaku?.hush?.(60000);
    bus().emit('story:peak', { on: true, key: o.key || '' });
    try { await p; await sleep(o.post ?? rand(4000, 6000)); } finally {
      C.chatterOn = chatWas;
      D.peakOn = false; D.peakEndAt = vnow();
      U.live?.danmaku?.hush?.(3000);
      bus().emit('story:peak', { on: false, key: o.key || '' });
    }
  }
  D.hit = hit;
  // R5 假警报：铺得很重，然后什么都没有（或者是个笑话）。一场两三次，让玩家不知道哪一次是真的
  async function falseAlarm(kind) {
    const C = chat(), S = stage(), A = audio(), U = ui(), F = D.data.beats?.false_alarm || {};
    if (kind === 'fake') {
      // 游客故意说椅背后有人，大家一慌，他才承认是编的。
      const fk = F.fake || {};
      const who = '游客' + String(Math.floor(1000 + Math.random() * 9000));
      const pid = C.show(who, fk.post, { avatar:'default',now:true });
      await ui().live.sleep(WATCH_DELAY);
      say('芝士焗饭', fk.del || '删了', { now: true });
      await sleep(rand(2400, 3200));
      say('小满', fk.q || '别拿她开玩笑', { now: true });
      await sleep(rand(1200, 1800));
      if (pid != null) ui().chat?.replace?.(pid, { kind: 'deleted', text: '该消息已被主播删除' });
      await sleep(rand(3500, 4500));
      C.show(who, fk.reveal, { avatar: 'default', now: true });
      return;
    }
    if (kind === 'she') {
      // 音乐掉下去、笔停了，她猛地抬头盯着镜头，六秒，什么都没有；然后捂着嘴打个哈欠：「困死了，刚才差点睡着」
      const sh = F.she || {};
      await peak(async () => {
        await cutTo('camera', { hold: 6600 });
        stare(1, 6000);
        await sleep(6200);
        S?.headTo?.(null);
        S?.play?.('yawn_cover', { now: true });
        await sleep(1800);
        await C.herType(sh.her || '困死了刚才差点睡着', { raw: true, glance: false });
      }, { pre: 2600, post: 1200, key: 'faShe', music: 'cut' });
      await sleep(rand(1600, 2400));
      say('芝士焗饭', sh.c1 || '吓我一跳w');
      await sleep(rand(1800, 2600));
      say('小满', sh.c2 || '我也是');
      return;
    }
    if (kind === 'ui') {
      // 第四段一开头：音乐停、笔停、弹幕停四五秒……然后「叮」，签到成功
      const ui1 = F.ui || {};
      await handsFree('popup');
      await peak(async () => {
        A?.sfx?.('ping');
        if (U.sys?.tip) await Promise.race([U.sys.tip({ beat: true, title: ui1.title || '签到成功', text: ui1.text || '连续签到第1031天 · 经验+5', buttons: [{ label: ui1.btn || '好' }], ms: 2200 }), sleep(2600)]);
        else U.toast?.(ui1.title || '签到成功 · 经验+5');
      }, { pre: 4600, post: 600, key: 'faUi' });
    }
  }
  D.falseAlarm = falseAlarm;

  // ---------- 第三段 ----------
  function s3Ambient() {
    if (D.s3Amb) return; D.s3Amb = true;
    const U = ui();
    U.recs?.corrupt?.(st.stage >= 4 ? 2 : 1);
    U.mascot?.set?.('watch');
    U.anniv?.ghostAuto?.(st.stage >= 4 ? { every: [5000, 11000] } : {});
  }
  // 你还没发出去，她就回了（只一次）。不看你打的是什么，不上传
  // 只在你真的删了又打的时候；27 不点破，让你自己发现
  function prereply() {
    if (st.said.prereply || !D.prereplyArmed || st.stage !== 3 || D.calm || !D.draftBack) return;
    st.said.prereply = true; save();
    chat().herType('你删了又打我都看到了', { raw: true, force: true, glance: false }).then(() => chat().frameEarly?.());
  }
  // 追踪丢失：老网页小图拼贴（缓冲画面），1 秒后全黑，夹两帧拼凑图，数字电台

  // 第二个鼠标指针从直播画面里出来，停在会员名单里你的名字上，然后消失
  // 笔仙收尾：她越过镜头看你肩膀后面，9 秒。不响的大点（回路式）：同一帧硬切到真正的全静，最后三秒是真人眼睛
  async function lookPastBeat() {
    if (WW.story?.current?.active?.[1] === 'closer') return; // 切屏变化统一在 atmos 落画
    if (st.said.lookPast) return; st.said.lookPast = true; save();
    const S = stage(), A = audio();
    bumpViewers(14);
    A?.cut?.('silence');
    const p = S?.lookPast?.('r', 9000) || sleep(9000);
    await p;
    A?.cut?.('restore');
    const LP = D.data.beats?.lookpast;                     // 看的那 9 秒没人说话；之后只有 27 一个句号
    if(WW.story.current.node!=='anonymous')chat().later(2600, () => sayLines(LP && LP.length ? LP : [{ user: '27', text: '。' }], [2000, 2800]));
  }

  // ---------- 第四段 ----------
  // 一个常驻不再说话：名字变灰，资料卡写「观看中」
  function herGone(on) {
    const C = chat();
    if (on) { D._awayMuted = REGULARS.filter((u) => !C.silent.has(u)); D._awayMuted.forEach((u) => C.silent.add(u)); return; }
    for (const u of D._awayMuted || []) if (!st.said[u + ':last'] && !D.callMuted?.has?.(u)) C.silent.delete(u);
    D._awayMuted = null;
  }
  // 画面一卡：他们先确认她还在不在座位上，接得比平时快
  function seatCheck(t0 = 0) {
    const L = D.data.beats?.freeze || [];
    let t = t0;
    L.forEach((l, i) => {
      if (i) t += i === 1 ? rand(1800, 2600) : rand(1600, 2100);
      // 芝士的两句已有间隔，再套一次同人发言的冷却，问座位时画面已经恢复了。
      chat().later(t, () => say(l.user, l.text, { now: i < 2 }));
    });
    return t;
  }
  // 「从不关页面」的铺垫：随口一句，不解释，没人接
  // 窗外那个人出来的时候，偶尔（一局最多一次）27 打「橘子」，马上被删。不解释
  function juziHint() {
    if (st.said.juzi || st.stage < 2 || st.stage > 4 || !st.said.zaima || WW.climax?.running || chat().silent.has('27') || Math.random() > 0.45) return;
    st.said.juzi = true; save();
    at(rand(2200, 3000), () => { if (!WW.climax?.running) delSay('27', '橘子', 1100); });
  }
  function delSay(u, text, ms = 1000) {
    const id = say(u, text, { now: true });
    if (id != null) setTimeout(() => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), ms);
    return id;
  }
  function enterLine(text) {
    const norm = (x) => String(x || '').replace(/\s+/g, '');
    const nodes = document.querySelectorAll('#chat [data-id], #chat .sys, #chat [class*="system"], #chat [class*="notice"]');
    const last = nodes.length ? norm(nodes[nodes.length - 1].textContent) : '';
    if (last && last.endsWith(norm(text))) return;
    if (D._enterLine === text && now() - (D._enterAt || 0) < 20000) return;
    D._enterLine = text; D._enterAt = now();
    chat().system(text);
  }
  function goneQuiet(user, instant) {
    const C = chat();
    st.said[user + ':last'] = true; save();
    C.silent.add(user);
    bus().emit('story:goneQuiet', { user });
    if (user === '芝士焗饭' && st.said.cheeseTakenAt) return;
    ui().viewers?.setState?.(user, 'grey');
    ui().members?.setState?.(user, { state: 'watching' });
    if (!instant && !D.crowdOn) { D.headCount = Math.max(2, (D.headCount || 5) - 1); setViewers(D.headCount); }
    if (REGULARS.every((n) => C.silent.has(n))) D.quietAt = D.quietAt || now();
  }
  // 第1000天纪念图（侧栏置顶）：玩偶的眼睛一只只被铅笔点上（A17 v0–v6）。只在你没看着那张图的时候换；
  // 鬼影闪一下的那一帧是「下一只」
  // 27 没被带走：他那只白熊不点眼睛。v3 只多了他，跳过；v4–v6 用去掉他那双眼的 b 版
  const DOLL = (i) => { const n = Math.max(0, Math.min(6, i)); return `./img/lib/A17/A17_${n === 3 ? 2 : n}${n >= 4 ? 'b' : ''}.jpg`; };
  function dolls(n, tries = 0) {
    const U = ui(); if (!U.anniv?.set) return;
    if ((st.dolls ?? -1) >= n && tries === 0 && D._dollSet === n) return;
    const pic = document.querySelector('.anniv-pic');
    const r = pic?.getBoundingClientRect?.();
    const seen = r && r.bottom > 0 && r.top < innerHeight && r.width > 0 && !document.hidden;
    if (seen && tries < 20) { setTimeout(() => dolls(n, tries + 1), 3000); return; }
    st.dolls = Math.max(st.dolls ?? -1, n); save(); D._dollSet = n;
    Promise.resolve(U.anniv.set({ src: DOLL(n), ghostSrc: n < 6 ? DOLL(n === 2 ? 4 : n + 1) : undefined })).catch(() => {});
  }
  // ---------- 合理性的伏笔 ----------
  // 手部机位（学习直播常见）：S1 起播放器上有 [原画][手部]；平时俯拍她写题。S3 第一次切过去，本子边上一闪你的名字
  // 她正写的那一页，舞台没起来时用：到她正写的这一行为止
  const homework = () => Array.from({ length: 8 }, (_, i) => WW.momo.textAt(i, 7));
  function camTo(cam, o = {}) {
    const S = stage();
    D.cam = cam;
    if (S?.shot) {
      S.shot(cam === 'hand' ? 'hand' : 'stream');
      if (cam === 'hand' && S.notebook && !o.keep) S.notebook({ homework: WW.momo.textAt });
    } else if (cam === 'hand') { if (!D.paperHW) D.paperHW = paperOpen([{ lines: homework() }], 0); }
    else { D.paperHW?.close?.(); D.paperHW = null; }
    if (o.auto) ui().live?.setCam?.(cam);
  }
  function onCam({ cam } = {}) {
    if (WW.climax?.running || st.ended) return;
    camTo(cam === 'hand' ? 'hand' : 'main');
    if (cam === 'hand' && st.stage >= 3 && st.stage < 5 && !st.said.handName) setTimeout(() => handGlimpse(true), 1600);
  }
  // 本子边上一闪你的名字（半秒），同一帧画面卡一下；再切回来就没了
  async function handGlimpse(byPlayer) {
    if (st.said.handName || !st.name) return; st.said.handName = true; save();
    const S = stage(), auto = !byPlayer && D.cam !== 'hand';
    if (auto) { sysLine(D.data.beats?.cam_hand || '主播切换到了手部机位', 'notice'); camTo('hand', { auto: true }); await sleep(2400); }
    audio()?.glitch?.('hiccup', 60);
    if (S?.shot && S?.notebook?.glimpse) { S.notebook.glimpse(st.name, 520); await sleep(520); }
    else { D.paperHW?.margin?.(st.name, 520); await sleep(520); }
    if (auto) { await sleep(2800); camTo('main', { auto: true }); }
  }
  // 手部机位的画面（舞台还没有手部机位时用）：俯拍摊开的练习本，台灯下，横线纸，蓝黑色的字
  function paperOpen(pages, idx = 0, o = {}) {
    const host = document.getElementById('player'); if (!host) return null;
    const box = document.createElement('div');
    box.className = 'ww-paper'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;inset:0;z-index:4;overflow:hidden;background:radial-gradient(ellipse at 62% 30%,#5a4a38,#241d17 70%)';
    const pg = document.createElement('div');
    pg.style.cssText = 'position:absolute;left:19%;top:5%;width:62%;height:96%;box-sizing:border-box;padding:2.2cqw 3.4cqw 2cqw 6.4cqw;background:linear-gradient(90deg,transparent 5.2cqw,rgba(200,80,80,.5) 5.2cqw 5.35cqw,transparent 5.35cqw),repeating-linear-gradient(#f3eee2 0 2.5cqw,#b9c6d4 2.5cqw 2.6cqw);transform:rotate(-2.2deg);box-shadow:0 1.4cqw 3.4cqw rgba(0,0,0,.6);font:400 1.7cqw/2.6cqw "Kaiti SC","STKaiti","KaiTi","楷体",serif;color:#26304a;filter:sepia(.12) brightness(.86) contrast(1.05)';
    const tag = document.createElement('div');
    tag.textContent = o.tag || D.data.beats?.cam_tag || '手部机位';
    tag.style.cssText = 'position:absolute;left:2cqw;bottom:2.2cqw;padding:.3cqw .6cqw;border-radius:.4cqw;background:rgba(14,16,20,.5);color:rgba(238,241,244,.85);font:500 max(9px,1cqw)/1.2 system-ui,sans-serif;letter-spacing:.05em';
    box.append(pg, tag); host.append(box);
    let cur = idx;
    const render = (i) => {
      cur = i; pg.innerHTML = '';
      for (const l of (pages[i]?.lines || [])) { const d = document.createElement('div'); d.textContent = l || ' '; d.style.cssText = 'position:relative;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'; pg.append(d); }
      if (pages[i]?.crossed) api.cross(i, true);
    };
    const api = {
      el: box,
      flip(i) { render(i); },
      // 把这一页上的名字一行行划掉（i：页；now：不要动画）
      cross(i = cur, now) {
        const nm = pages[i]?.name; if (!nm) return;
        for (const d of pg.children) {
          if (!d.textContent.includes(nm) || d.querySelector('i')) continue;
          const s = document.createElement('i');
          s.style.cssText = `position:absolute;left:0;right:8%;top:52%;height:.22cqw;background:#26304a;transform-origin:left;transform:rotate(${(-2 + Math.random() * 3).toFixed(1)}deg) scaleX(${now ? 1 : 0});transition:transform .3s`;
          d.append(s);
          if (!now) requestAnimationFrame(() => { s.style.transform = s.style.transform.replace('scaleX(0)', 'scaleX(1)'); });
        }
      },
      margin(name, ms = 520) {
        const m = document.createElement('div');
        m.textContent = name;
        m.style.cssText = 'position:absolute;left:1.2cqw;top:38%;writing-mode:vertical-rl;font:400 1.5cqw/1 "Kaiti SC","STKaiti","KaiTi",serif;color:#26304a;opacity:.9;letter-spacing:.3em';
        pg.append(m); setTimeout(() => m.remove(), ms);
      },
      close() { box.remove(); },
    };
    render(idx);
    return api;
  }
  D.camTo = camTo;
  // 你什么时候走开、走了多久（日记里用估的说法）
  function noteAway({ awayMs, secs } = {}) {
    if (awayMs < WW.haunt.awayGrace || st.stage < 2 || st.stage >= 5 || st.ended) return;
    st.aways = [...(st.aways || []), { at: now() - awayMs, s: secs || Math.round(awayMs / 1000) }].slice(-6); save();
  }
  // 第四段的猎奇人群（议论你、起哄）：真名只用真被踢过的人（被移出的人才是被缠上的）；其余匿名或编的
  // 署名：真名 + 编的网名洗成一袋轮着发，连着两句不会是同一个人；真名不到 8 个就用编的补够（之前榜上只有一个被移出的名字时，整段人群全是他签的）
  const FAKE_NICKS = ['今晚不熬夜', '豆浆要甜的', '路过的考研人', '五点半的闹钟', '没睡醒的猫', '数学救救我', '咸鱼翻身中', '一颗橘子糖', '晚安小熊', '背单词的鹅',
    '凌晨两点半', '图书馆占座王', '芒果不加冰', '今天也摸鱼', '北方的雪', '耳机没电了', '早八人', '学不完了', '奶茶续命', '一只路人'];
  let nickBag = [], nickLast = '';
  function crowdName() {
    const real = WW.board?.pool?.(true) || [];   // 第四段只用真被踢过的名字（被移出的人才是被缠上的）
    const C = chat(), story = new Set([...REGULARS, st.name, '小林', '阿青', ...(KL().names || [])].filter(Boolean));
    if (!nickBag.length) {
      const fake = FAKE_NICKS.filter((n) => !story.has(n) && !real.includes(n)).sort(() => Math.random() - 0.5).slice(0, Math.max(0, 8 - real.length));
      nickBag = [...real, ...fake].sort(() => Math.random() - 0.5);
    }
    for (let i = 0; i < nickBag.length; i++) {
      const n = nickBag[i];
      if (n !== nickLast && !C.silent?.has?.(n)) { nickBag.splice(i, 1); nickLast = n; return n; }
    }
    nickBag = [];
    const id = crowdId(true); nickLast = id; return id;
  }
  // 三成是匿名号（游客xxxx / 用户_xxxx），其余从那一袋里拿
  const crowdNick = () => (Math.random() < 0.3 ? crowdId(true) : crowdName());   // 陪伴榜(board.js)
  function crowdSay(text, dmToo = Math.random() < 0.55) {
    const t = fillX(text).replace(/\{last\}/g, st.lastMsg || '…');
    const id = crowdNick();
    (D._seen = D._seen || new Set()).add(id);
    if (ui().chat?.crowd) ui().chat.crowd(id, t); else chat().show(id, t, { avatar: 'default' });
    if (dmToo) ui().live?.danmaku?.push?.(t);
  }
  async function xiaomanLeave() {
    const C = chat(), u = '小满'; if (C.silent.has(u)) return;
    if (WW.endc?.keeps?.(u)) { WW.endc.stay(u); return; }   // 结局 C：答应了帮你的不走
    // Tablemate announcement deferred to Act 5 (climax.js Beat 1.1)
    say(u, D.data.beats?.xiaoman_leave || '终于能睡了');
    await sleep(rand(2400, 3200));
    say('芝士焗饭', D.data.beats?.xiaoman_dare || '你敢关？');
    await sleep(rand(3600, 4600));
    goneQuiet(u);
  }
  // 桌子底下的暗处，还有一张她的脸（她本人还坐在桌前写题），一闪；同一帧整个声音床掉到零、一下闷响
  async function underDeskBeat() {
    if (st.said.underDesk) return; st.said.underDesk = true; save();
    const S = stage(), A = audio();
    if (S?.underDesk) await Promise.race([S.underDesk(2600), sleep(3200)]);
    else { S?.figures?.(1, { preset: 'near' }); await sleep(1400); S?.figures?.(0); }
    afterWatching(() => crowdSay(D.data.beats?.under_desk?.crowd || '桌子底下？', false));
    armInputShape();
  }
  // 你在打字的时候，输入框后面慢慢浮出一团暗影，跟着你的光标；一停手它就停，慢慢沉下去。点它（掀被子）：
  // 硬切，输入框后面是她的半张脸，0.8 秒，同一帧一下刺响；然后真正的全静、黑一秒，恢复。只有一次
  function armInputShape() {
    if (D.shapeOn || st.said.shapeSeen) return;
    const U = ui(), inp = U.chat?.inputEl, box = inp?.parentElement;
    if (!inp || !box) return;
    D.shapeOn = true;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const sh = document.createElement('div');
    sh.className = 'ww-shape'; sh.setAttribute('aria-hidden', 'true');
    sh.style.cssText = 'position:absolute;top:-30%;height:160%;width:3.6em;left:0;border-radius:48% 48% 40% 40%/58% 58% 42% 42%;background:radial-gradient(ellipse at 50% 40%,rgba(10,10,12,.9),rgba(10,10,12,.55) 46%,rgba(10,10,12,0) 74%);filter:blur(2.5px);opacity:0;pointer-events:none;z-index:3;mix-blend-mode:multiply;transition:left 1.4s ease-out;cursor:default';
    box.append(sh);
    const cv = document.createElement('canvas').getContext('2d');
    let typedAt = -1e9, op = 0;
    const off = bus().on('chat:input', ({ value }) => { if (value) typedAt = vnow(); });
    const caretX = () => {
      try {
        const cs = getComputedStyle(inp); cv.font = cs.font;
        const w = cv.measureText(inp.value.slice(0, inp.selectionStart ?? inp.value.length)).width;
        return inp.offsetLeft + parseFloat(cs.paddingLeft || 0) + w - inp.scrollLeft;
      } catch (e) { return 40; }
    };
    const cleanup = () => { clearInterval(iv); off?.(); sh.remove(); D.shapeOn = false; };
    const iv = setInterval(() => {
      if (st.stage !== 4 || WW.climax?.running || st.ended || !sh.isConnected) { cleanup(); return; }
      const typing = vnow() - typedAt < 1600 && !D.peakOn;
      op = typing ? Math.min(0.62, op + 0.035) : Math.max(0, op - 0.012);
      sh.style.opacity = op.toFixed(3);
      if (typing) sh.style.left = Math.max(0, caretX() - 30) + 'px';
      sh.style.pointerEvents = op > 0.22 ? 'auto' : 'none';
    }, 120);
    sh.addEventListener('pointerdown', async (e) => {
      e.preventDefault(); e.stopPropagation();
      st.said.shapeSeen = true; save();
      const r = box.getBoundingClientRect(), x = e.clientX;
      cleanup();
      void r; void x;
      const A = audio();
      A?.cut?.('silence');
      await new Promise((r2) => root.setTimeout(r2, 1000));
      A?.cut?.('restore');
    });
  }
  // 心愿单（用户：原来那句太直白）：S1 起就是普通主播的「今日心愿 · 陪寞寞写完第3套 · 热可可 n/20」，你和常驻偶尔送的
  // 热可可真的会加上去。S4 人群来的时候它一声不响换成「今日心愿 · {名字}」，0/5，人群把它送满：「心愿已达成」，你身后一声布料落地。
  // 高潮的共享画面里同一块写着「{名字}的同桌」，你每点开一个就满一格。周围的人从不说回头、看一眼、身后
  function giftGoal(resume) {
    if (D.goal) return;
    const host = document.getElementById('player'); if (!host) return;
    const B = D.data.beats?.gift_goal || {};
    const el = document.createElement('div');
    el.className = 'ww-goal'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;right:2cqw;top:6.4cqw;z-index:5;width:19cqw;min-width:150px;padding:.6cqw .8cqw;border-radius:.6cqw;background:rgba(14,16,20,.58);color:#eef1f4;font:500 max(9px,1cqw)/1.35 system-ui,sans-serif;backdrop-filter:blur(2px);pointer-events:none';
    el.innerHTML = '<div style="display:flex;justify-content:space-between;gap:.6em"><b style="color:#ffcf6b;font-weight:600"></b><span class="g-n" style="font-variant-numeric:tabular-nums;opacity:.9"></span></div><div class="g-t" style="opacity:.92;margin-top:.15em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></div><div style="height:.35cqw;min-height:3px;margin-top:.4cqw;border-radius:9px;background:rgba(255,255,255,.16);overflow:hidden"><i class="g-bar" style="display:block;height:100%;width:0;background:#ffcf6b;transition:width .6s"></i></div>';
    el.querySelector('b').textContent = B.tag || '今日心愿';
    host.append(el);
    D.goal = { el, n: 0, max: 20, gift: B.gift || '热可可', phase: 'wish' };
    if (st.said.crowd) wishYou(true); else { st.wishN = st.wishN ?? (11 + Math.floor(Math.random() * 4)); save(); wishText(B.text || '陪寞寞写完第3套'); D.goal.n = Math.min(st.wishN, 20); goalPaint(); regularCocoa(); }
    void resume;
  }
  function wishText(t) { const G = D.goal; if (G) G.el.querySelector('.g-t').textContent = fillX(t); }
  function goalPaint() {
    const G = D.goal; if (!G) return;
    G.el.querySelector('.g-n').textContent = G.doneText ? '' : `${G.gift}${G.n}/${G.max}`;
    G.el.querySelector('.g-bar').style.width = Math.round((Math.min(G.n, G.max) / G.max) * 100) + '%';
  }
  // 前三段：你送的热可可和常驻偶尔送的都算进「陪寞寞写完第3套」
  function wishCocoa(user) {
    const G = D.goal; if (!G || G.phase !== 'wish') return;
    // 用户：我送热可可右上角没加——你送的每杯都要看得见地加上（可以送满 20/20），常驻送的最多到 18
    const mine = !['芝士焗饭', '小满', '夜航'].includes(user);
    G.n = mine ? Math.min(G.max, G.n + 1) : Math.min(G.max - 2, G.n + 1); st.wishN = G.n; save(); goalPaint();
  }
  function regularCocoa() {
    if (D._regCocoa) return; D._regCocoa = true;
    const tick = () => {
      const G = D.goal;
      if (!G || G.phase !== 'wish' || st.stage >= 3 || st.s5) { D._regCocoa = false; return; }
      setTimeout(tick, rand(170000, 320000));
      if (document.hidden || D.kicking || D.peakQuiet() || D.returnedOn || D.gameOn || D.calm || D.callMuted || D.herAway || WW.story.current?.active) return;
      const C = chat(), u = ['芝士焗饭', '小满', '夜航'].filter((x) => !C.silent.has(x));
      if (!u.length) return;
      const who = pick(u);
      ui().chat?.push?.({ kind: 'gift', user: who, gift: G.gift, count: 1, time: new Date(), avatar: avOf(who) });
      wishCocoa(who);
    };
    setTimeout(tick, rand(90000, 160000));
  }
  // S4 人群来了：一声不响换成「今日心愿 · {名字}」，从 0/5 开始
  function wishYou(resume) {
    const G = D.goal; if (!G) return;
    const B = D.data.beats?.gift_goal || {};
    G.phase = 'you'; G.max = 5; G.n = st.said.goalDone ? 5 : 0;
    wishText(B.you || '{name}');
    if (st.said.goalDone) { G.doneText = true; wishText(B.done || '心愿已达成'); }
    goalPaint();
    if (!st.said.goalDone && !resume) at(rand(9000, 13000), giftTip);
  }
  // 人群一个个送；周围只说「快了」「还差一个」「别告诉他」，满了「心愿已达成」，你身后一声布料落地
  function giftTip() {
    const G = D.goal; if (!G || G.phase !== 'you' || st.said.goalDone || G.n >= G.max) return;
    if (D.peakOn || D.gameOn) { at(2500, giftTip); return; }
    const B = D.data.beats?.gift_goal || {}, A2 = B.around || {};
    G.n++; goalPaint();
    ui().chat?.push?.({ kind: 'gift', user: crowdId(), gift: G.gift, count: 1, time: new Date(), avatar: 'default' });
    if (G.n < G.max) {
      if (G.n === G.max - 1) at(rand(1800, 2600), () => crowdSay(pick(A2.almost || ['还差一个', '就差你了']), true));
      else if (Math.random() < 0.45) at(rand(1800, 2600), () => crowdSay(pick(A2.filling || ['快了', '别告诉他']), true));
      at(rand(13000, 19000), giftTip); return;
    }
    st.said.goalDone = true; save();
    at(900, () => { G.doneText = true; wishText(B.done || '心愿已达成'); goalPaint(); });
    at(rand(2600, 3400), () => {
      // 你身后，一声布料落在地上（和丢手绢那一声一样）
      const A = audio();
      if (A?.clothDrop) A.clothDrop({ side: Math.random() < 0.5 ? 'left' : 'right' }); else A?.sfx?.('cloth_drop');
      at(rand(3000, 4200), () => crowdSay(pick(B.after || ['他还不知道', '别告诉他']), true));
    });
  }
  // 回放列表：第0001天从一开始就「仅主播可见」；第三段起顶上多出一张没有封面、一直在加载的「第1031天 · ……」
  function vodGuard() {
    const V = ui().vods; if (!V) return;
    if (V.get?.('d0001')) V.update?.('d0001', { badge: undefined });
    if (V._wwGuard) return; V._wwGuard = true;
    const prev = V.onOpen;
    V.onOpen = (v) => {
      if (v && v.id === 'ch1031') { ui().toast?.(D.data.beats?.chapter?.click || '视频处理中，请稍后再看'); return; }
      if (v?.id === 'today') v = V.get('d' + v.day);
      if (typeof prev === 'function') prev(v); else ui().vodPlayer?.open?.(v);
    };
  }
  D.vodGuard = vodGuard;
  const SPIN = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'><rect width='160' height='90' fill='#0b0b0c'/><g transform='translate(80 45)'><circle r='8' fill='none' stroke='#26262a' stroke-width='2.2'/><path d='M0 -8 A8 8 0 0 1 8 0' fill='none' stroke='#8d8d94' stroke-width='2.2' stroke-linecap='round'><animateTransform attributeName='transform' type='rotate' from='0' to='360' dur='1.1s' repeatCount='indefinite'/></path></g></svg>");
  function chapterCard(n = 0) {
    const V = ui().vods; if (!V?.add) return;
    vodGuard();
    if (V.get?.('ch1031')) return;
    if (document.querySelector('#vod-grid:hover, #vod-grid-page:hover') && n < 40) { at(1500, () => chapterCard(n + 1)); return; }
    const day = WW.clock.dayNumber();
    V.add({ id: 'ch1031', day, title: fillX(D.data.beats?.chapter?.wait || '【切片】第{day}天 · ……'), thumb: SPIN, durText: '--:--', plays: 0, lighting: 'night' }, { top: true });
  }
  // 高潮的章节卡那一刻：标题填上你的名字
  D.chapterName = () => { const V = ui().vods; if (!V?.get?.('ch1031')) chapterCard(); V?.update?.('ch1031', { title: fillX(D.data.beats?.chapter?.named || '【切片】第{day}天 · {name}') }); };
  // 第三段：一缕长发出现在你屏幕的最上层，跟着鼠标轻轻晃；你去拨它，它晃开又回来，拿不掉；过一会儿自己没了。同一帧她麦里漏出一点喉音
  function hairStrand() {
    if (!st.beat5_completed || st.said.hairDone) return Promise.resolve(); st.said.hairDone = true; save();
    const S = stage();
    if (S?.hairStrand) {
      try {
        const ms = rand(20000, 26000);
        audio()?.croak?.({ level: 1, gain: -4 });               // 同一帧她麦里漏出一点喉音
        const h = S.hairStrand({ ms });
        return Promise.race([Promise.resolve(h?.done), sleep(ms + 6000)]).then(() => {});
      } catch (e) { /* 退回去 */ }
    }
    return new Promise((res) => {
      const NS = 'http://www.w3.org/2000/svg', H = Math.round(innerHeight * (0.5 + Math.random() * 0.14)), W = 70;
      const x0 = Math.round(innerWidth * (0.3 + Math.random() * 0.4));
      const outer = document.createElement('div');
      outer.className = 'ww-hair'; outer.setAttribute('aria-hidden', 'true');
      outer.style.cssText = `position:fixed;left:${x0 - W / 2}px;top:-4px;width:${W}px;height:${H}px;z-index:2147482000;pointer-events:none;transform:translateY(-70%);transition:transform .22s cubic-bezier(.3,1.4,.6,1),opacity 4s`;
      const inner = document.createElement('div');
      inner.style.cssText = `width:100%;height:100%;transform-origin:${W / 2}px 0`;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const n = 6 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const dx = (Math.random() - 0.5) * 6, l = H * (0.7 + Math.random() * 0.3), a1 = (Math.random() - 0.5) * 18, a2 = (Math.random() - 0.5) * 26, tip = (Math.random() - 0.5) * 22;
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', `M ${W / 2 + dx} 0 C ${W / 2 + dx + a1} ${l * 0.32}, ${W / 2 + dx + a2} ${l * 0.66}, ${W / 2 + dx + tip} ${l}`);
        p.setAttribute('fill', 'none'); p.setAttribute('stroke', i % 4 === 3 ? '#2a221e' : '#0c0a09');
        p.setAttribute('stroke-width', (0.55 + Math.random() * 0.8).toFixed(2)); p.setAttribute('stroke-linecap', 'round');
        p.setAttribute('opacity', (0.55 + Math.random() * 0.4).toFixed(2));
        svg.append(p);
      }
      inner.append(svg); outer.append(inner); document.body.append(outer);
      audio()?.croak?.({ level: 1, gain: -4 });
      requestAnimationFrame(() => { outer.style.transform = 'translateY(0)'; });
      let ang = 0, vel = 0, lastX = null, alive = true;
      const onMove = (e) => {
        if (lastX != null) vel += (e.clientX - lastX) * 0.00055;
        lastX = e.clientX;
        // 碰到它：晃开，又回来
        const y = e.clientY, hx = x0 - Math.sin(ang) * y;
        if (y > 0 && y < H && Math.abs(e.clientX - hx) < 26) vel += (e.clientX < hx ? 1 : -1) * 0.012;
      };
      addEventListener('pointermove', onMove, true);
      const step = () => {
        if (!alive) return;
        vel += -ang * 0.01; vel *= 0.95; ang = Math.max(-0.45, Math.min(0.45, ang + vel));
        inner.style.transform = `rotate(${ang.toFixed(4)}rad)`;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      setTimeout(() => {
        outer.style.opacity = '0';
        root.setTimeout(() => { alive = false; removeEventListener('pointermove', onMove, true); outer.remove(); }, 4200);
        res();
      }, rand(20000, 26000));
    });
  }
  // 第三段起她的动作开始一顿一顿（定格，每秒六七帧，偶尔一帧姿势不对；舞台同一帧配声音）。
  // 第一次她抬头看着你，麦里漏出一声喉音，小满随口一句「什么声音」，没人接
  function stopMotionLoop() {
    if (st.stage===3 || D.smOn || st.said.sm1) return; D.smOn = true;
    // 「它只在你不看的时候动」：看着的时候她不再一顿一顿。只留第一次：麦里漏出一声喉音，小满随口一句，没人接
    const go = () => {
      if (st.stage < 3 || st.stage >= 5 || WW.climax?.running || st.said.sm1) { D.smOn = false; return; }
      if (watching() && !D.calm && !D.peakQuiet() && !chat().busy && !D.herStaring && !D.herAway && creepWait() <= 0 && !figOn()) {
        st.said.sm1 = true; save(); D.smOn = false;
        audio()?.croak?.({ level: 2, gain: -6 });
        const R = D.data.beats?.croak_s3 || { user: '小满', text: '什么声音' };
        afterWatching(() => { if (creepWait() <= 0 && !figOn()) say(R.user, R.text); });
        return;
      }
      setTimeout(go, rand(20000, 30000));
    };
    setTimeout(go, rand(25000, 40000));
  }

  // 送她走：S3 起、27 说过规矩以后，你说「请回」「送你走」之类
  // ---------- 剧情拍子----------
  function say(user, text, o) { const C = chat(); if (!text || C.silent.has(user)) return null; return o ? C.viewerSays(user, fillX(text), o) : C.viewerSays(user, fillX(text)); }
  // 一定要出现的一句（规矩、关键的提示）：不管禁言、去重、人设弧线、节奏，马上发
  function mustSay(user, text) {
    const C = chat(), t = fillX(text); if (!t) return null;
    const was = C.silent.has(user); if (was) C.silent.delete(user);
    let r = null;
    try { r = C.viewerSays(user, t, { now: true, shunOk: true }); if (r == null) r = C.show(user, t, { now: true }); } catch (e) { r = null; }
    if (was) C.silent.add(user);
    return r;
  }
  function fillX(t) { return chat().fill(String(t || '').replace(/\{day\}/g, String(WW.clock.dayNumber()))); }
  function sayLines(list, gaps = [1600, 3600]) {
    let t = rand(300, 900);
    for (const l of list || []) { const u = l.user, x = l.text; chat().later(t, () => say(u, x)); t += rand(gaps[0], gaps[1]); }
    return t;
  }

  function openClip(id) {
    D.lastActivity = now();
    if (WW.vod?.openClip) WW.vod.openClip(id || 'xiaolin');
    else WW.vod?.open?.('d0868');
  }
  // 她喊的是玩家，不往公屏贴这句话。玩家在看回放、读私聊或等回复时先让开。
  function callInRoom({s,valid,cleanup}) {
    const key='called:'+s.node;
    if(st.said[key])return;
    const line={archive:'call',rest:'near',negotiate:'curse'}[s.node];
    const free=()=>valid() && watching() && !D.herAway && !D.herStaring && !D.calm &&
      !D.peakQuiet() && !chat().busy && !WW.action.busy() && !WW.volume.busy() &&
      !stage().herHidden && !stage().buffering && !replayOpen() && !ui().launcher.isOpen() &&
      !ui().live.isPaused();
    let timer;
    const attempt=async()=>{
      if(!valid())return;
      if (!free() || WW.voice.busy) { timer=setTimeout(attempt,4500); return; }
      const ok=await WW.voice.line(line,{look:true,close:s.act!=='II',valid:free});
      if(ok){st.said[key]=true;save();}
      else if(valid())timer=setTimeout(attempt,45000);
    };
    timer=setTimeout(attempt,rand(18000,26000));
    cleanup(()=>clearTimeout(timer));
  }
  function onNameCalled({ key } = {}) {
    if (document.hidden || WW.climax?.running || st.stage < 2) return;
    D.nameCallAt = now(); D.nameCallKey = key || 'name';
    clearTimeout(D.nameCallT);
    D.nameCallT = setTimeout(() => { D.nameCallAt = 0; }, 7000);
  }

  // ---------- 你拍一拍别人（UI 发 player:pat {user, kind}）----------
  const PAT_LINES = {
    小满: ['干嘛w', '？拍我干啥', '在呢在呢', '别拍了 在对答案'],
    芝士焗饭: ['？', '拍我干嘛 好好学习', '嗯？咋了', '手滑了吧w'],
    夜航: ['嗯', '嗯嗯'],
    星星: ['？', '嗯嗯', '在的'],
  };
  const PAT_LATE = { 小满: '？', 芝士焗饭: '拍我干嘛', 夜航: '嗯', 星星: '……' };
  function onPlayerPat({ user, kind } = {}) {
    if (!st.name || !user || WW.climax?.running || st.stage >= 5) return;
    if (now() - (D.patAt || 0) < 2500) return; D.patAt = now();
    st.pats = st.pats || {}; const k = (st.pats[user] = (st.pats[user] || 0) + 1); save();
    bus().emit('story:pat', { user, n: k });
    const S = stage(), C = chat(), nm = st.name || '新来的';
    if (kind === 'her' || isHerName(user)) {
      // 第一下：头不动，眼睛还在本子上，打一个「嗯？」。都等她「注意到」（2.5 秒以后）
      if (k === 1) at(rand(2600, 4200), () => C.herType('嗯？', { raw: true, force: true, glance: false }));
      else if (k === 2) at(rand(2800, 4600), () => C.herType(st.stage >= 3 ? '你拍的是哪一个我' : '别拍啦在写题', { raw: true, force: true }));
      else if (st.stage >= 3 && k === 3) {
        // 她不说话，看着你；然后从你后面拍回来
        at(rand(2600, 3400), () => { cutTo('camera', { hold: 8100 }); stare(2, 8000); });
        at(rand(8200, 9200), () => { sysLine(fillX(D.data.beats?.pat_shoulder || '寞寞 拍了拍 {name} 的肩膀'), 'pat'); const A = audio(); if (A?.pat) A.pat({ side: 'right' }); else A?.sfx?.('pat'); WW.meta?.buzz?.(120); });
      } else at(rand(2600, 4400), () => C.herType(pick(st.stage >= 3 ? ['……', '嗯。', '你的手好凉'] : ['嗯嗯', '干嘛呀', '……']), { raw: true }));
      return;
    }
    if (user === '27') {
      if (k === 1) at(rand(4000, 5200), () => sysLine(`27 拍了拍 ${nm} 身后的人`, 'pat'));
      else if (k === 3) at(rand(3000, 4000), () => sysLine(`27 拍了拍 ${nm}`, 'pat'));
      return;
    }
    if (C.GONE.includes(user) || C.silent.has(user)) return;                              // 走了的人：没有回应
    const lines = PAT_LINES[user];
    if (!lines) { if (Math.random() < 0.3) at(rand(1800, 3200), () => say(user, '？')); return; }
    if (st.stage >= 3 && !st.said['patLate:' + user]) { st.said['patLate:' + user] = true; save(); at(rand(2200, 3600), () => say(user, PAT_LATE[user])); return; }
    if (Math.random() < 0.3) at(rand(1600, 2800), () => sysLine(`${user} 拍了拍 ${nm}`, 'pat'));
    else at(rand(2000, 3600), () => say(user, lines[(k - 1) % lines.length]));
  }

  // ---------- 小窗：你去逛别的页面了，她在角上 ----------
  function onMini() {
    clearTimeout(D.miniT);
    if (st.stage < 2 || st.stage >= 5 || WW.climax?.running) return;
    const k = 'mini' + st.stage;
    if (st.said[k]) { if (st.stage >= 4) ui().mini?.creep?.(true); return; }
    D.miniT = setTimeout(() => {
      if (!D.mini || D.miniClosed || D.gameOn || D.hold || WW.climax?.running || document.hidden) return;
      st.said[k] = true; save();
      const S = stage(), C = chat();
      // 她停笔，切到她已经看着小窗外面的你，看 8 秒
      cutTo('camera', { hold: 8600 });
      stare(st.stage >= 3 ? 2 : 1, 8500);
      if (st.stage === 3) at(3200, () => C.herType('你在看什么呀', { raw: true, force: true, glance: false }));
      if (st.stage >= 4) { at(3200, () => C.herType('往下翻也没有别的了', { raw: true, force: true, glance: false })); at(9000, () => ui().mini?.creep?.(true)); }
    }, rand(7000, 10000));
  }
  function onMiniHover({ day, title } = {}) {
    if (!D.mini || st.stage < 3 || st.stage >= 5 || WW.climax?.running || D.herStaring) return;
    const n = (D.miniHoverN = (D.miniHoverN || 0) + 1);
    if (n > 2 || now() - (D.miniHoverAt || 0) < 40000) return;
    D.miniHoverAt = now();
    const C = chat();
    // 她得先「注意到」；然后切到她已经看着你，看 8 秒
    at(rand(2600, 3600), () => {
      if (!D.mini || D.herStaring || WW.climax?.running) return;
      cutTo('camera', { hold: 8000 });
      at(rand(1200, 1800), () => C.herType(n === 1 ? '那一期别看' : (day ? `第${day}天我也记得` : '那天我也在'), { raw: true, force: true, glance: false }));
      at(8400, () => stage()?.headTo?.(null));
    });
  }

  // ---------- 观众 ----------

  // ---------- 直勾勾 ----------
  // ---------- 吓人的点要突出（用户 2026-12-08：叙事拉长以后太平，把吓人的点突出来）----------
  // 之前：弹幕和飘屏停下来、音乐收掉、她停笔——安静 pre 毫秒（默认 2.6 秒），像整个直播间都屏住了；
  // 然后 fn() 是那一下；之后：继续安静 post 毫秒（默认 6 秒，至少撑到 8 秒的定格交给 fn 自己），再慢慢回来
  async function peak(fn, o = {}) {
    if (D.peakOn) return fn();
    D.peakOn = true;
    const C = chat(), A = audio(), S = stage(), U = ui();
    const pre = o.pre ?? 2600, post = o.post ?? 6000;
    const chatWas = C.chatterOn; C.chatterOn = false;
    U.live?.danmaku?.hush?.(pre + post + 120000);           // 整个点都安静（fn 多长都盖住）；结束时改成再安静 3 秒
    const musicOn = !!A?.state?.()?.music?.playing;
    if (o.music !== false && musicOn) { if (o.music === 'cut') A.music.distort?.('drop', { ms: 400, after: -30 }); else A?.music?.pause?.(); }
    if (o.pen !== false) { A?.pen?.(false); S?.typing?.(false); }
    bus().emit('story:peak', { on: true, key: o.key || '' });
    try {
      await sleep(pre);
      await fn();
      await sleep(post);
    } finally {
      if (o.music !== false && musicOn) { try { A.music.distort?.('reset'); } catch (e) { /* ignore */ } A?.music?.resume?.(); }
      if (o.pen !== false) A?.pen?.(true);
      C.chatterOn = chatWas;
      D.peakOn = false; D.peakEndAt = vnow();
      U.live?.danmaku?.hush?.(3000);
      bus().emit('story:peak', { on: false, key: o.key || '' });
    }
  }
  D.peak = peak;
  // 吓人的点进行中、以及结束后 3 秒：闲聊、人群、飘屏、环境里的小动静都不出
  D.rungOn = D.rungOn || (() => vnow() < (D.rungUntil || 0));
  D.peakQuiet = () => D.kicking || !!D.peakOn || vnow() - (D.peakEndAt || -1e9) < 3000 || D.rungOn();
  // 边角的闲拍子（stage/phonebreak.js 玩一会手机）：现在能不能开始。剧情拍子、吓人的点、她盯着你/不在、在吗、踢人、游戏、回放、弹窗、页面藏起来都不行
  // 它在演的时候设 D.sideBeatOn（chain 的拍子会等它）
  D.sideBeatOk = () => {
    try {
      if (document.hidden || st.ended || st.s5 || WW.climax?.running || D.climaxQueued) return false;
      if (D.sideBeatOn || D.beatOn || D.calm || D.peakQuiet() || D.herStaring || D.herAway || D.returnedOn || D.hold) return false;
      if (D.kicking || D.memeMob || D.mobBusy || D.modalOpen || D.clipOpen) return false;
      if (hushN > 0 || splitHold || gameBusy() || creepWait() > 0) return false;
      return true;
    } catch (e) { return false; }
  };
  // 硬切（转头不转，切）：画面掉一帧（定格 ms），这一帧里她已经是那个姿势；同一帧配卡顿的声音
  function cutTo(where, o = {}) {
    const S = stage(); if (!S) return Promise.resolve();
    const ms = o.ms ?? 120;
    S.glitch?.('hiccup', ms);
    audio()?.glitch?.('hiccup', ms);
    const p = S.headTo?.(where, { ms: 0, snap: true, hold: o.hold ?? -1, blink: o.blink ?? false });
    return Promise.resolve(p).then(() => sleep(ms));
  }
  function stare(level, ms = 6000) {
    if (D.herStaring) return;
    D.herStaring = true;
    st.stares++; save();
    const clip = level >= 3 ? 'stare_silent' : 'stare';
    stage()?.gaze?.('camera', { hold: ms, blink: false });
    const p = stage()?.play?.(clip, { now: true, ms });
    bus().emit('story:stare', { level });
    Promise.resolve(p).finally(() => setTimeout(() => { D.herStaring = false; stage()?.gaze?.('desk'); }, 200));
  }
  D.stare = stare;

  // 第四段：她把你试过的一个名字打出来，后面跟一个问号，然后撤回

  // 你说过的话会被她拿去用（便利贴、歌名、她的声音、通知）：骂人的、串子话、问她是不是 AI 的不要，会变成笑话
  function usableLine(t) {
    if (!t || chars(t) < 2) return false;
    if (WW.chat?.isSticker?.(t) || /\[[^\[\]\s]{1,6}\]/.test(t)) return false;   // 表情（「[困]」、夹着 [xx] 的）：说回来 / 机械音念出来就是一串方括号
    if (/[a-z]'[a-z]/i.test(t) || /^[a-z]{1,6}(\s?[a-z]{1,6}){0,3}$/.test(t.trim()) && !/\s/.test(t.trim()) && t.trim().length <= 8) return false;   // 输入法拼音残留（gan'a / ganma）
    if (profane(t) || RX.chuan.test(t) || RX.ai.test(t) || WW.nickname?.meme?.(D.nameRules, t)) return false;
    return !/(丑|滚|垃圾|恶心|去死|闭嘴|sb|傻|蠢|有病|神经)/i.test(t);
  }
  D.usableLine = usableLine;
  // 能被她原样说回来的话：说回来要让人发毛，不能让人笑（用户 2026-12-08：她说一句「我是大专」太难绷了；第一句玩梗后面咋办）
  const ECHO_BLAND = /^(你好|您好|大家好|主播好|晚上好|早上好|下午好|中午好|hello|hi|嗨|哈喽|在吗|在|嗯+|哦+|噢+|啊+|哈+|嘿+|好的?|行|ok|okk|是的?|对|没|没有|不|不是|谢谢|拜拜|晚安|来了|签到|？+|\?+|。+|6+|草|笑死|绷)[呀啊吧呢哦～~!！。.？?]*$/i;
  const ECHO_HIT = /(宿舍|家里|房间|床|楼|门|窗|灯|黑|冷|怕|吓|困|累|安静|声音|听见|听到|看见|看到|看我|看着|后面|身后|背后|有人|一个人|睡|水|停电|回头|别|不要|走|回来|等|还在|这里|这儿)/;
  function echoScore(t) {
    t = String(t || '').trim();
    const n = chars(t);
    if (n < 3 || n > 16 || !usableLine(t)) return -1;
    if (ECHO_BLAND.test(t) || RX.memeTalk.test(t) || WW.memes?.match?.(t)) return -1;
    if (/^我是|^我(大专|本科|专科|高中|初中|研究生|男|女)|(大专|本科|专科|985|211|几岁|多大了|男的|女的|性别)/.test(t)) return -1;
    if (/[a-z]{4,}/i.test(t) || /\d{3,}/.test(t) || /[@＠]/.test(t)) return -1;
    if (/(梗|玩梗|主播|寞寞|小满|焗饭|夜航|27)/.test(t)) return -1;
    let sc = 1;
    if (ECHO_HIT.test(t)) sc += 3;
    if (/我/.test(t)) sc += 1;
    if (n >= 4 && n <= 10) sc += 1;
    if (/[？?]$/.test(t)) sc -= 1;
    return sc;
  }
  function pickStickyLine(lines) {
    const ok = lines.filter((t) => chars(t) <= 12 && echoScore(t) >= 1);
    return ok.sort((a, b) => echoScore(b) - echoScore(a) || chars(a) - chars(b))[0] || '';
  }

  // 音乐：一首单曲循环，速度慢慢降 3%
  // 第三段起，歌偶尔走音、跳针；第四段卡住反复、带底噪
  function musicGlitches() {
    const M = () => audio()?.music;
    const go = () => {
      if (st.stage < 3 || st.stage >= 5 || WW.climax?.running) return;
      if (!document.hidden && !D.calm && !D.peakQuiet() && M()?.current?.()?.playing) {
        if (st.stage === 3) (Math.random() < 0.6 ? M().distort('wow', { sec: 2.5, depth: 0.01 }) : M().distort('skip', { back: 0.35 }));
        else { const r = Math.random(); if (r < 0.35) M().distort('stutter', { len: rand(0.45, 0.8), n: 3 + Math.floor(Math.random() * 3) }); else if (r < 0.7) M().distort('wow', { sec: 3.5, depth: 0.02 }); else M().distort('crackle', { sec: 7, gain: -9 }); }
      }
      setTimeout(go, st.stage === 3 ? rand(40000, 70000) : rand(16000, 28000));
    };
    setTimeout(go, rand(20000, 35000));
  }

  // ---------- 文字的恐怖谷：第四段她的话一点点畸变----------
  // 只挑一种：字重复（嗯嗯嗯嗯嗯 / 在在在）、词序错一点（写完了我）、用你的名字自称（VV 去倒杯水）
  function distort(text) {
    if (st.stage !== 4 || !text || Math.random() > 0.45) return text;
    const t = String(text), n = chars(t);
    const opts = [];
    if (n <= 6) opts.push(() => { const a = [...t.replace(/[。！？!?～~，,]+$/, '')]; const c = a[a.length - 1]; return a.join('') + c.repeat(2 + Math.floor(Math.random() * 3)); });
    if (/^我[^们]/.test(t) && n >= 4 && n <= 10) opts.push(() => t.replace(/^我/, '').replace(/[。！？!?～~]+$/, '') + '我');
    if (/(在|嗯|好)/.test(t) && n <= 8) opts.push(() => t.replace(/(在|嗯|好)/, (m) => m.repeat(3)));
    if (!opts.length) return t;
    return pick(opts)();
  }
  D.distort = distort;
  // 常驻观众也在被吸进去：「观看中」之前，说话已经像她了
  function driftViewer(user, text) {
    if (st.stage !== 4 || !text) return text;
    if (user === '芝士焗饭') return String(text).replace(/w+$/i, '').replace(/\.\.\.$/, '').trim() || text;
    return text;
  }
  D.driftViewer = driftViewer;

  // ---------- 玩家 ----------
  const RX = {
    bye: /^(拜拜|拜|88|晚安|我走了|先走了|我先走了|走了|睡了|睡了睡了|撤了|溜了|下了|我下了|明天见|我关了|bye)[~～!！。.\s]*$/i,
    ai: /(是不是|是|难道是).{0,3}(ai|AI|人工智能|机器人|bot|真人|程序)|(ai|AI|机器人|真人)(吗|嘛|？|\?)/,
    missing: /(夜航|芝士焗饭|小满|27).{0,6}(去哪|哪去|呢|怎么不|不说话|走了|还在吗|在吗)/,
    xiaolin: /小林|868|八六八|追踪丢失|上次卡/,
    // 说到「梗」本身（「你们没听过这个梗吗」）：也是玩梗，不许问「是什么梗」
    memeTalk: /(这个|这|那个|什么|啥|新|老|烂|热|名)梗|梗(吗|嘛|呢|啊|吧|[？?])|玩梗|刷梗|听过.{0,4}梗|梗都不/,
    // 串子 / 带节奏：游戏圈、饭圈的引战话（只认明显的，别误伤「我刚打完王者来学习」）
    chuan: new RegExp([
      '(原神|崩坏|崩铁|星铁|星穹铁道|绝区零|鸣潮|明日方舟|方舟|王者荣耀|农药|英雄联盟|lol|瓦罗兰特|无畏契约|蛋仔|第五人格|金铲铲|永劫|米哈游|mhy|二游)(启动|批|孝|厨|狗|吗|嘛|么|好玩|牛逼|nb|天下第一|垃圾|无敌|op|玩家)',
      '玩(原神|崩铁|星铁|绝区零|鸣潮|明日方舟|方舟|王者|农药|lol|英雄联盟|瓦|蛋仔|第五人格|金铲铲|二游)(吗|嘛|么|\\?|？|没)',
      '^(原神|崩铁|星铁|鸣潮|绝区零|方舟|王者|lol|op|原神启动)[!！?？。.\\s]*$',
      '(原|o|O|粥|农|米|舟|铁|鸣)批', '米孝子', '原神玩家',
      '^(典|孝|急|绷|唐|赢|乐|典中典|急了|赢麻了|蚌|绷不住了)[了!！]*$', '你急了', '主播急了', '破防了吧', '带节奏', '引战',
    ].join('|'), 'i'),
  };

  // ---------- Act 4 Regular Agreements (`E10` cross-leak, `E11` premature misfire, `E12` custom signals, `D07` soft callout) ----------
  // 第四幕轻念被点到的人（docs/voice-lines.md 一）：回眸以后，她轻声念出那个人的昵称（字幕同步）
  const CALL_OUT_VOICE = { 夜航: 'NM01', 芝士焗饭: 'NM02', 小满: 'NM03', 27: 'NM04' };
  D.callOutRegular = function (who) {
    const id = CALL_OUT_VOICE[who];
    if (!id) throw Error('没有这个人的轻念配音：' + who);
    stage()?.play?.('soft_call_out_regular', { now: true, force: true });
    setTimeout(() => WW.climax.say(id), 1150);
  };

  function onSaid(p = {}) {
    const { id, text, rec } = p;
    const first = !st.firstMsg;
    st.msgs.push({ text, at: now() }); st.msgs = st.msgs.slice(-60);
    if (first) { st.firstMsg = text; st.firstAt = st.firstAt || now(); }
    else if (st.firstMsg && !usableLine(st.firstMsg) && usableLine(text) && st.stage < 5) { st.firstMsg = text; }   // 第一句是骂人/串子的话，换成后面一句正常的
    st.lastMsg = text;
    save();
    D.lastActivity = now();
    if (WW.climax?.running) return;
    if (p.gameQuit) return;
    const gift = st.stage<4 && WW.gift?.detect?.(text);
    if(gift && !st.gifted?.[gift]) return WW.gift.request(gift,rec);
    if (zOn() && Z.on) {
      if (isZaima(text)) return zResolve();
      if (zWrong(text)) return;
    }
    chat().respond(rec,'chat');
  }

  // ---------- 中途松手（用户批的设定：这个直播间是一个笔仙的圈，请来的要送走，没送走就松手 = 她跟你走了。从来不说出来）----------
  // 铺垫（S2）：一个路人说了拜拜要走，几秒后系统「已被移出直播间」。同一帧她笔停、看一眼房门、接着写；不说话。小满「完了」、夜航「…」
  // 回收（S3）：「他 进入了直播间」，那个号只发「在吗」，没人回；常驻观众 40 秒一个字都没有；她头都不抬。之后再也不提
  const KL = () => D.data.beats?.kicklore || {};
  function precedentName() {
    if (!st.said.precName) { st.said.precName = WW.board?.kickedName?.() || pick(KL().names || ['橙子不酸']); save(); }   // 陪伴榜(board.js)：真被踢过的人
    return st.said.precName;
  }
  // 一段时间里谁都不说话（常驻、路人、她的回复）：可以叠；全部结束、又不在高潮里，才放开
  let hushN = 0;
  function chatHush(ms) {
    const C = chat(); hushN++; C.muted = true; C.stopChatter?.();
    root.setTimeout(() => { hushN = Math.max(0, hushN - 1); if (!hushN && !WW.climax?.running && !st.ended) { C.muted = false; C.startChatter?.(); } }, ms);
  }
  async function precedentBeat() {
    if (st.said.precedent) return; st.said.precedent = true; save();
    const name = precedentName(), C = chat(), S = stage(), A = audio();
    chatHush(14000);                                     // 那十几秒谁都不接话（只有小满「完了」、夜航「…」）
    await sleep(rand(2400, 3400));
    if (WW.climax?.running || st.ended) return;
    // 同一帧：系统那行、笔停、房间的底噪往下一沉（不是刺耳声）
    await WW.frights.beforeKick();
    C.system(`${name} 已被移出直播间`);
    await WW.frights.kicked();
    D.headCount = Math.max(3, (D.headCount || 5) - 1); setViewers(D.headCount);
    try { S?.typing?.(false); audio()?.pen?.(false); } catch (e) { /* ignore */ }
    try { A?.muffle?.(true); } catch (e) { /* ignore */ }
    root.setTimeout(() => { try { A?.muffle?.(false); } catch (e) { /* ignore */ } }, 1600);
    await sleep(500);
    // 看一眼房门（画外），三秒，回来接着写
    D.herStaring = true;
    let lp = null;
    try { if (S?.lookDoor) lp = S.lookDoor(3000); else S?.lookPast?.('l', 3000); } catch (e) { lp = null; }
    const kickedAt=now();
    if (lp) await Promise.race([lp, new Promise((r) => root.setTimeout(r, 5000))]);   // Stage 自己转回去接着写
    else { await sleep(3200); try { S?.gaze?.(null); S?.headTo?.('desk', { ms: 700 }); S?.typing?.(true); } catch (e) { /* ignore */ } }
    D.herStaring = false;
    await sleep(Math.max(0,58000-(now()-kickedAt)));
  }

  // ---------- 她认得这个页面：页面上真实的东西在她那边也是实物 ----------
  // 都是大拍子之间的小东西，不是高潮；每一下同一帧配一声（椅子、很近的呼吸、衣服、或者突然静一下）；聊天里最多一个人提一次
  //   1 探头：东西盖住直播画面，她从边上探出半张脸看你。自动的交给 Stage（S.peekAuto）：S2 很少，S3–S4 多；
  //     写好的：S3 回放弹窗、S4 同桌弹窗、高潮里共享窗口旁边（climax.js）
  //   2 滚出去一半：她往还看得见的那一半里探  3 手机键盘挡掉一截：她探到键盘上面那一条里
  //   4 S3 起你打字，她的眼睛跟着光标走  5 S3 起指针停在「关闭」「返回」上，她先看按钮再看你
  //   6 S4 一次：四个指尖扣住播放器下沿；丢手绢的时候头发从游戏面板上沿垂下来一缕
  const PEEK = { 2: { chance: 0.25, minMs: 4000 }, 3: { chance: 0.6, minMs: 2500 }, 4: { chance: 0.75, minMs: 2000 } };
  // 她坐到镜头正前方以后（creepPose > 0.45）一动不动地看着你：探头、眼睛跟光标都会把这份静止打破，停掉
  const creepFar = () => (+stage()?.creep || 0) > 0.45;
  function peekOk() {
    const S = stage();
    return !!S && !!st.beat5_completed && !D.returnedOn && !st.s5 && !st.ended && !D.herStaring && !D.herAway && !S.herHidden && !D.peakOn && !D.rungOn() && !creepFar() && !gameBusy();
  }
  // ---------- atmos 的木头人----------
  // 它只在你不看的时候动；你回来时房间已经变了，不响、没人说。导演这边只做三件事：
  //   1 它动过以后，从你重新看着直播那一刻起 ms（默认 14 秒）里不开新的拍子，留给你自己发现
  //   2 她坐到镜头前（> 0.45）时关掉自动探头，回到桌前再开
  //   3 chat 不提它（这里什么都不说）
  // atmos 可以发 atmos:creep / atmos:step / atmos:figure {step, ms}，或者直接调 D.creepMark({ms})；
  // 它想知道导演什么时候不该被打扰：D.beatOn（拍子正在演）、D.peakQuiet()、story:peak / story:rung / story:beat
  function creepMark(o = {}) {
    const ms = Math.max(4000, Math.min(60000, +o.ms || 14000));
    D.creep = { at: vnow(), back: null, ms, step: o.step ?? null };
    if (o.k != null || creepFar()) {
      const S = stage();
      if (creepFar()) { try { S?.peekAuto?.(false); S?.peekAround?.(null); } catch (e) { /* ignore */ } }
      else if (st.stage >= 2 && st.stage <= 4) peekStage(st.stage);
    }
  }
  // 还要等多久（ms）：你还没回来就一直等（每 3 秒看一次），回来以后从那一刻数 ms；最多等 3 分钟，免得卡死一段
  const figOn = () => !!WW.atmos?.state?.()?.figOn;   // atmos 的人影正露着
  function creepWait() {
    const c = D.creep; if (!c) return 0;
    const t = vnow();
    if (t - c.at > 180000) { D.creep = null; return 0; }
    if (!watching()) { c.back = null; return 3000; }
    if (c.back == null) c.back = t;
    const left = c.ms - (t - c.back);
    if (left <= 0) { D.creep = null; return 0; }
    return left;
  }
  function peekStage(n) {
    const S = stage(); if (!S?.peekAuto) return;
    const o = PEEK[n];
    void o; try { S.peekAuto(false); } catch (e) { /* ignore */ }   // 探头由导演按 ui:occlude 决定（冷却、门槛都在 onOcclude）
  }
  function peekAt(target, o = {}) {
    const S = stage(); if (!S?.peekAround || D.occVod || WW.vod?.cur || !(o.climax || peekOk())) return false;
    D.occPeekAt = vnow();
    const el = typeof target === 'string' ? document.querySelector(target) : target instanceof Element ? target : null;
    const rect = el || (target && target.left != null ? Object.assign({ px: true }, target) : target && target.w != null ? target : null);   // DOMRect px，或播放器比例 {x, y, w, h}
    if (!rect) return false;
    const po = {}; for (const k of ['side', 'hold', 'ms', 'snap', 'source', 'style']) if (o[k] != null) po[k] = o[k];
    if (!po.source && o.kind) po.source = o.kind;
    // 声音和「她真的探出来了」同一帧：Stage 发 stage:corrupt {kind:'peek', phase:'out'} 时配（onStagePeek）
    try { S.peekAround(rect, po); } catch (e) { return false; }
    return true;
  }
  D.peekAt = peekAt;
  // 聊天里最多一个人、一次，平平的一句，没人接
  function peekNoticed() {
    if (st.said.peekSeen || st.stage < 3 || st.s5 || Math.random() > 0.3) return;
    st.said.peekSeen = true; save();
    const C = chat(), u = ['芝士焗饭', '小满'].find((x) => !C.silent.has(x)); if (!u) return;
    afterWatching(() => say(u, D.data.beats?.peek_seen || '她在看什么'));
  }
  // Stage 自己探头的那一下（auto）：同一帧配声
  // 探头的声音归 Audio（out 衣服 + 椅子，hold 呼吸，back 全停）；它没有这一套（没有 peekSound）才由这里配
  function onStagePeek(p = {}) { if (p.kind !== 'peek' || p.phase !== 'out') return; peekNoticed(); }
  // Stage 没有 peekAuto 时自己数：盖住超过 minMs，按这一段的概率探一次
  let occT = 0;
  // ui:occlude {on, source, kind, rect（播放器比例）, faceCovered, freeSide}：occlude.js 每次发的是整个状态（所有遮挡合起来）
  //   9 盖住她的脸就算「没在看」：拍子等着（atmos 自己也按 ui:occlude 挪房间）。三分钟没收到「挪开」就不再算
  //   回放弹窗（用户定的）：见 replayPeek。
  //   别的遮挡：S2 起盖住脸的，盖满 PEEK.minMs 后按 PEEK.chance 探；探过一次有冷却；S3 起第一次一定探。
  //   停到东西挪开为止（Stage 在遮挡没了的那一帧硬切回去）。滑出去一半、软键盘有自己的探头；toast 不算
  const PEEK_CD = { 2: 45000, 3: 24000, 4: 14000 };
  const PEEK_SKIP = /^(viewport|keyboard|toast|vod)$/;
  function onOcclude(p = {}) {
    const S = stage();
    D.occVod = p.on !== false && (p.source === 'vod' || p.kind === 'vod' || (p.all || []).some((b) => b.source === 'vod' || b.kind === 'vod'));
    const was = !!D.occluded;
    D.occluded = p.on !== false && !!p.faceCovered;
    if (D.occluded && !was) D.occAt = vnow();
    D.occLast = D.occluded ? p : null;
    if (!D.occluded) { clearTimeout(occT); occT = 0; return; }
    if (!S?.peekAround || st.s5 || st.ended || WW.climax?.running) return;
    if (D.occVod || D.vodPeek || WW.vod?.cur) { clearTimeout(occT); occT=0; return; }
    if (occT || st.stage < 2) return;
    const o = PEEK[st.stage]; if (!o) return;
    const cd = PEEK_CD[st.stage] || 30000;
    if (vnow() - (D.occPeekAt || -1e9) < cd) return;
    occT = setTimeout(() => {
      occT = 0;
      const q = D.occLast;
      if (D.occVod || WW.vod?.cur || !D.occluded || !q || PEEK_SKIP.test(q.source || '') || q.kind === 'qbox' || miniDockActive() || document.querySelector('.mwrap.mw-qbox, .dlg-qbox') || S.peekState?.on || !peekOk()) return;
      const first = st.stage >= 3 && !st.said.occPeek3;
      if (!first && Math.random() >= o.chance) { D.occPeekAt = vnow() - cd * 0.6; return; }
      if (peekAt(q.rect, { side: q.freeSide, source: q.source || q.kind || 'overlay' }) && first) { st.said.occPeek3 = true; save(); }
    }, o.minMs);
  }
  // 2 滚出去一半（小窗出来之前）：她往还看得见的那一半里探
  function watchHalfScroll() {
    const host = document.getElementById('player'); if (!host || !('IntersectionObserver' in root)) return;
    let t = 0, lastAt = -1e9;
    new IntersectionObserver((es) => {
      const e = es[es.length - 1]; clearTimeout(t);
      if (!e || e.intersectionRatio < 0.2 || e.intersectionRatio > 0.65 || st.stage < 2) return;
      if (stage()?.scrollFollow) return;                    // 舞台自己跟着（走 D.aware），这里不再探
      t = setTimeout(() => {
        const r = host.getBoundingClientRect(), vh = root.innerHeight;
        const vis = { left: r.left, right: r.right, top: Math.max(0, r.top), bottom: Math.min(vh, r.bottom) };
        const ratio = (vis.bottom - vis.top) / Math.max(1, r.height);
        if (ratio < 0.2 || ratio > 0.65 || vnow() - lastAt < 90000) return;
        if (Math.random() > (st.stage === 2 ? 0.25 : 0.8)) { lastAt = vnow() - 60000; return; }
        const cov = r.top < 0 ? { left: r.left, right: r.right, top: r.top, bottom: 0 } : { left: r.left, right: r.right, top: vh, bottom: r.bottom };
        if (peekAt(cov, { side: r.top < 0 ? 'bottom' : 'top', hold: 6000, ms: 2000, kind: 'scroll' })) lastAt = vnow();
      }, 1500);
    }, { threshold: [0.2, 0.35, 0.5, 0.65, 0.8] }).observe(host);
  }
  // 3 手机键盘把画面挡掉一截：她探到键盘上面那一条里
  function watchKeyboard() {
    const vv = root.visualViewport; if (!vv || root.innerWidth > 760) return;
    let lastAt = -1e9;
    vv.addEventListener('resize', () => {
      const inp = ui().chat?.inputEl; if (!inp || document.activeElement !== inp) return;
      if (vv.height > root.innerHeight * 0.8 || st.stage < 3 || vnow() - lastAt < 120000) return;
      const host = document.getElementById('player'); if (!host) return;
      const r = host.getBoundingClientRect(), bottom = Math.min(r.bottom, vv.offsetTop + vv.height);
      if (bottom - r.top < 40) return;
      setTimeout(() => { if (peekAt({ left: r.left, right: r.right, top: bottom, bottom: r.bottom }, { side: 'top', hold: 4000, kind: 'keyboard' })) lastAt = vnow(); }, 700);
    });
  }
  // 4 跟着读  5 看你要点的东西
  let readT = 0;
  function onTypingAt(p) {
    const S = stage(); if (!S?.lookAtPage) return;
    if (p && p.on === false) { if (D.typingLook) { D.typingLook = false; try { S.lookAtPage(null); } catch (e) { /* ignore */ } } return; }   // ui:typingAt {on, x, y, fx, fy}
    if (st.stage < 3 || !peekOk() || D.gameOn) return;
    if (vnow() - readT < 150 && !p?.deleted) return; readT = vnow(); D.typingLook = true;
    const x = p?.x ?? (p?.rect ? p.rect.left + p.rect.width : null), y = p?.y ?? (p?.rect ? p.rect.top + p.rect.height / 2 : null);
    if (x == null || y == null) return;
    // 删掉一句：眼睛停在删掉的地方
    try { S.lookAtPage(x, y, { hold: p.deleted ? 2600 : 900, head: 0.12 }); } catch (e) { /* ignore */ }
  }
  let hoverT = 0;
  function onHoverTarget(p = {}) {
    const S = stage(); if (!S?.lookAtPage || st.stage < 3 || !peekOk() || D.gameOn) return;
    clearTimeout(hoverT);
    if (p.on === false || p.leave) return;
    const r = p.rect || (p.el && p.el.getBoundingClientRect ? p.el.getBoundingClientRect() : null);
    const x = p.x ?? (r ? r.left + r.width / 2 : null), y = p.y ?? (r ? r.top + r.height / 2 : null);
    if (x == null || y == null) return;
    try { S.lookAtPage(x, y, { hold: 1100, head: 0.35 }); } catch (e) { return; }
    // 先看按钮，再看你
    hoverT = setTimeout(() => { if (peekOk()) { try { S.lookAtPage(null); } catch (e) { /* ignore */ } S.gaze?.('camera', { hold: 1600, blink: false }); } }, rand(1000, 1400));
  }
  // 8 回放里的她也知道：S2 起你打开一场回放，回放画面里的她停笔，头往弹窗外、直播画面那一侧偏一下；
  //   回放的弹幕里多一条现在这个时间的「在吗」（不是那天的）
  function onVodOpen({ id } = {}) {
    if (!ui62()) return;
    if (st.stage < 2 || st.s5 || st.ended || /^clip_/.test(String(id || ''))) return;
    const t0 = performance.now();
    // 头偏向直播画面那一侧：弹窗左边留给她的那条缝（直播画面的左沿）
    const tryStage = () => {
      const V = WW.vod, s = V?.stage;
      if (!V?.cur || V.cur.id !== id) return;
      if (!s) { if (performance.now() - t0 < 9000) root.setTimeout(tryStage, 300); return; }
      root.setTimeout(() => {
        if (WW.vod?.stage !== s) return;
        const live = document.getElementById('player')?.getBoundingClientRect(); if (!live?.width || !s.lookAtPage) return;
        try { s.lookAtPage(live.left + Math.min(28, live.width * 0.02), live.top + live.height * 0.42, { head: 0.5, hold: 2400 }); } catch (e) { return; }
        root.setTimeout(() => { if (WW.vod?.stage === s) { try { s.lookAtPage(null); } catch (e) { /* ignore */ } } }, 2600);
      }, 600);
    };
    root.setTimeout(tryStage, 300);
    // 回放的弹幕里多一条她的「在吗」，时间是现在（每段一次）
    const k = 'vodZaima' + st.stage; if (st.said[k]) return;
    //   拖进度条会清掉重放，所以放下以后看一眼：被清掉了就再放一次（最多三次）
    const push = (n) => {
      if (!WW.vod?.cur || WW.vod.cur.id !== id || st.said[k] || n > 3) return;
      const row = ui().vodPlayer?.pushChat?.({ user: '寞寞', text: D.data.beats?.vod_zaima || '在吗', kind: 'her', avatar: 'her', time: new Date() });
      if (!row) return;
      root.setTimeout(() => { if (row.isConnected) { st.said[k] = true; save(); } else push(n + 1); }, 2500);
    };
    root.setTimeout(() => push(1), rand(6000, 9500));
  }
  // 13 全屏 / 退出全屏算一次眨眼：画面重排的那一帧，她已经离镜头近了一步（椅子往前挪一点，不响）
  //   和 atmos 的步子同向：atmos 下一步把她摆到更近的时候直接接上（这里只到 0.4，坐到镜头正前方还是 atmos 的事）
  let fsAt = -1e9;
  function onFullscreenStep() {
    if (!ui62() || WW.games?.fsOwned) return;          // 小游戏自己进出的全屏不算一次眨眼
    const S = stage(); if (!S?.creepPose || st.stage < 2 || st.s5 || st.ended || D.peakOn || D.herAway || WW.climax?.running) return;
    if (vnow() - fsAt < 20000) return;
    requestAnimationFrame(() => {
      const k = +S.creep || 0; if (k >= 0.4) return;
      fsAt = vnow();
      try { S.creepPose(Math.min(0.4, k + 0.07)); } catch (e) { /* ignore */ }   // stage:corrupt {kind:'creep'} → creepMark
    });
  }
  // 14 窄窗口（电脑上播放器窄于 520px）：她往画面边上靠，肩膀抵着边框，像被挤着（Stage 的 edgeLean，没有就不做）
  function watchNarrow() {
    if (!ui62()) return;
    const host = document.getElementById('player'); if (!host || !('ResizeObserver' in root)) return;
    const coarse = root.matchMedia?.('(pointer: coarse)')?.matches;
    let on = false;
    new ResizeObserver(() => {
      const S = stage(); if (!S?.edgeLean || coarse) return;
      const w = host.getBoundingClientRect().width, narrow = w > 0 && w < 520 && st.stage >= 2 && !st.s5;
      if (narrow === on) return; on = narrow;
      try { S.edgeLean(narrow ? 'left' : null, { k: narrow ? Math.min(1, (520 - w) / 200 + 0.4) : 0 }); } catch (e) { /* ignore */ }
    }).observe(host);
  }
  // 回放弹窗：S1 起每次打开，回放开始播放后满 3 秒，她从弹窗左边那条缝里歪头探出来（动画，约 1.3 秒，看得见她在探），
  //   一直看着你，弹窗关掉的那一帧硬切回去。重新打开重新数 3 秒；暂停、拖进度条都不管她。不掷骰子、没有冷却
  //   哪一次探：这个浏览器里第一次打开回放一定探（记在进度里，刷新不重来）；之后每次约 35%，不连着两次
  function miniDockActive() {
    const U = ui();
    if (U?.miniOn?.() || U?.mini?.isOn?.() || D.mini) return true;
    const dock = document.getElementById('mini-dock');
    return !!(dock && !dock.hidden && dock.offsetWidth > 0);
  }
  function validVodGapRect() {
    if (miniDockActive()) return null;
    if (document.querySelector('.mwrap.mw-qbox, .dlg-qbox')) return null;
    const vodWrap = document.querySelector('.mwrap.mw-vod');
    const vodDlg = vodWrap ? vodWrap.querySelector('.dlg-vod, .dlg') : document.querySelector('.dlg-vod');
    if (!vodDlg || !vodDlg.isConnected) return null;
    const wraps = document.querySelectorAll('.mwrap');
    if (wraps.length && vodWrap && wraps[wraps.length - 1] !== vodWrap) return null;
    const gap = ui()?.modalGapRect?.();
    if (!gap || !(gap.width >= 48)) return null;
    return gap;
  }
  function replayPeek({ id } = {}) {
    // A queued occlusion from the question box can fire after the replay
    // opens. Release it before counting actual playback towards the peek.
    clearTimeout(occT); occT=0;
    const live=stage();
    D.vodPeek?.release();
    if (live?.peekState?.on) live.peekAround(null);
    // BUG-001 guard: ONLY run when (+st.stage >= 2) after Act 1 Beat 5 gate, #mini-dock is hidden,
    // and WW.ui.modalGapRect() has width >= 48px on the vod modal (never on qbox!).
    if (!st.beat5_completed || !(+st.stage >= 2) || !validVodGapRect()) { D.vodPeek = null; return; }
    // 第868天小林那条切片（用户：必定触发）：每次打开都探，不掷骰子、不算进「不连着两次」，也不改别的回放的记录
    const always = String(id || '') === 'clip_xiaolin';
    if (!always && /^clip_/.test(String(id || ''))) return;
    const first = !st.said.replayPeek1;
    const go = always || first || (!st.said.replayPeekLast && Math.random() < 0.35);
    if (!always) { st.said.replayPeekLast = go; save(); }
    if (!go) { D.vodPeek = null; return; }
    const tok = (D.vodPeek = { id, on: false, release });
    let t0 = 0, tBase = null, returnTimer;
    const host = () => document.querySelector('.mwrap.mw-vod .dlg-vod, .dlg-vod');
    const gone = () => D.vodPeek !== tok || !WW.vod?.cur || !host()?.isConnected || !(+st.stage >= 2) || !validVodGapRect();
    function release() {
      if (D.vodPeek !== tok) return;
      clearTimeout(returnTimer);
      D.vodPeek = null;
      if (!tok.on) return;
      const S = stage();
      if (S.peekState.src === 'replay') S.peekAround(null);
      if (tok.creep != null) S.creepPose(tok.creep);
    }
    const tick = () => {
      if (gone()) { release(); return; }
      if (!tok.on) {
        const ps = ui().vodPlayer?.state?.();
        // 「真的开始放」：state().playing 一打开就是 true，不算；要看到进度 t 真的往前走了才开始数 3 秒
        if (!t0 && ps && ps.playing && typeof ps.t === 'number') { if (tBase == null) tBase = ps.t; else if (ps.t > tBase + 0.05) t0 = performance.now() - Math.min(1000, (ps.t - tBase) * 1000 / (ps.rate || 1)); }
        const S = stage();
        const free = S?.peekAround && (+st.stage >= 2) && !!validVodGapRect() && !st.s5 && !st.ended && !WW.climax?.running && !D.herStaring && !D.herAway && !S.herHidden && !D.peakOn && !D.rungOn() && !gameBusy();
        if (t0 && performance.now() - t0 >= 3000 && free) {
          // 她坐到镜头正前方的时候（atmos 的 creep）舞台不让探：先让她回到座位（看不见的那一下），收回来时再放回去
          const k = +S.creep || 0; tok.creep = k > 0.45 && S.creepPose ? k : null;
          try { if (tok.creep != null) S.creepPose(0); } catch (e) { /* ignore */ }
          S.peekAround(host(), { style:'tilt', side:'left', animate:0, source:'replay' });
          const ok = S.peekState.on && S.peekState.src==='replay';
          if (ok) {
            tok.on = true;
            // 探头已经入画。从这一帧计时，拖动或暂停录像不改变直播里的五秒。
            returnTimer = setTimeout(release, 5000);
            D.occPeekAt = vnow();
            if (!always && !st.said.replayPeek1) { st.said.replayPeek1 = true; save(); }
          }
          else { if (tok.creep != null) { try { S.creepPose(tok.creep); } catch (e) { /* ignore */ } tok.creep = null; } t0 = performance.now() - 2000; }   // 这会儿探不了：过一秒再试
        }
      }
      root.setTimeout(tick, 200);
    };
    root.setTimeout(tick, 200);
  }
  // ---------- 她知道你在干什么：十二条的统一闸门 ----------
  // 别的模块在自己的触发点问 D.aware.may(n)（会掷概率；true 时预留 8 秒），真的做了再报 D.aware.did(n)。
  // 规矩：第一次（存在进度里，刷新不重来）按表必定，之后按概率 + 冷却；同一分钟最多一条（#10 控制台不算）；
  // 剧情吓人的时候（大点、阶梯、高潮、她盯着你/不在座位）不给；页面看不见不给；这一系列都不配声音。
  // ?aware=N：第 N 条一直放行（测试用）。没掷中会把这一条压 20 秒，免得每帧问都在掷骰子
  const AWARE = {
    1: { stage: 1, p: 0.3, cd: 60000 },               // 进度条预览（UI + Stage）
    2: { stage: 1, p: 0.5, cd: 120000 },              // 小窗里才有她（PiP + Stage）
    3: { stage: 2, p: 0.5, cd: 120000 },              // 往下滚页面（Stage + UI）
    4: { stage: 1, p: 0.4, cd: 120000 },              // 鼠标停在她身上（Stage）
    5: { stage: 1, p: 0.45, cd: 90000 },              // 打字时她在等（导演 + Stage）
    6: { stage: 2, p: 1, cd: 0, max: 1 },             // 推荐卡片（UI）
    7: { stage: 2, p: 1, cd: 0, max: 1 },             // 回放列表里的今天（导演 + UI）
    8: { stage: 2, p: 1, cd: 0, perStage: { 2: 1, 3: 1 } },   // 缓冲卡顿（导演）
    9: { stage: 2, p: 0.5, cd: 180000 },              // 她的头像（UI）
    10: { stage: 1, p: 1, cd: 0, free: true },        // 控制台留言（Meta）
    11: { cut: true },                                // 礼物飘屏被接住：用户删掉了
    12: { cut: true },                                // 页面最底下：用户删掉了
  };
  const AW = { last: -1e9, at: {}, hold: {}, res: null, act: {}, force: +((location.search.match(/[?&]aware=(\d+)/) || [])[1] || 0) };
  function awareCount(n) { const c = st.said.aware || {}; return +c[n] || 0; }
  function awareQuiet() {
    return D.returnedOn || st.ended || st.s5 || D.hold || !!WW.climax?.running || D.peakOn || D.peakQuiet?.() || D.rungOn?.() || D.herStaring || D.herAway || D.beatOn === 'peak' || gameBusy();
  }
  function awareWhy(n) {
    const c = AWARE[n]; if (!c) return 'unknown';
    if (c.cut) return 'cut';
    if (document.hidden) return 'hidden';
    if (AW.force === n) return '';
    if ((st.stage || 1) < c.stage) return 'stage';
    if (c.until && st.stage > c.until) return 'late';
    if (awareQuiet()) return 'scare';
    const k = awareCount(n);
    if (c.max && k >= c.max) return 'done';
    if (c.perStage && ((st.said.awareStage || {})[n + ':' + st.stage] || 0) >= (c.perStage[st.stage] || 0)) return 'done';
    const t = vnow();
    if (!c.free && t - AW.last < 60000) return 'minute';
    if (AW.res && AW.res.n !== n && t < AW.res.until) return 'reserved';
    if (!c.free && Object.keys(AW.act).some((k) => +k !== n && AW.act[k] && t - AW.act[k] < 180000)) return 'active';
    if (k && c.cd && t - (AW.at[n] || -1e9) < c.cd) return 'cooldown';
    if (t < (AW.hold[n] || 0)) return 'rolled';
    return '';
  }
  D.aware = {
    // may(n): 现在可以做第 n 条吗（第一次必定；之后掷概率）。true 的话 8 秒内别的条不放行，做了请调 did(n)
    may(n, o = {}) {
      n = +n; const why = awareWhy(n);
      if (why) { if (o.why) o.why(why); return false; }
      const c = AWARE[n];
      if (AW.force !== n && awareCount(n) > 0 && !(Math.random() < c.p)) { AW.hold[n] = vnow() + 20000; return false; }
      if (!c.free) AW.res = { n, until: vnow() + 8000 };
      return true;
    },
    // did(n): 第 n 条真的发生了
    did(n) {
      n = +n; const c = AWARE[n]; if (!c) return;
      const t = vnow(); AW.at[n] = t; if (!c.free) AW.last = t; if (AW.res?.n === n) AW.res = null;
      st.said.aware = Object.assign({}, st.said.aware, { [n]: awareCount(n) + 1 });
      if (c.perStage) st.said.awareStage = Object.assign({}, st.said.awareStage, { [n + ':' + st.stage]: ((st.said.awareStage || {})[n + ':' + st.stage] || 0) + 1 });
      save();
      bus().emit('aware:did', { n, count: awareCount(n), stage: st.stage });
    },
    // 持续一段的（小窗里的她、等你打字）：start(n) = did(n) 并且在 end(n) 之前别的条都等着（最多 3 分钟）
    start(n) { D.aware.did(n); AW.act[+n] = vnow(); },
    end(n) { delete AW.act[+n]; AW.last = vnow(); },
    why: (n) => awareWhy(+n) || 'ok',
    forced: () => AW.force || 0,
    state: () => ({ last: AW.last, at: Object.assign({}, AW.at), counts: Object.assign({}, st.said.aware || {}), force: AW.force, res: AW.res }),
  };

  // #5 打字时她在等：你在聊天框打到一半停住两秒多，她的笔停了，抬眼看着你；你删空不发，她才低头接着写；发出去她照常
  const tw = { on: false, val: '', t: 0, tm: 0, cap: 0 };
  function typeWaitOn() {
    const S = stage(); if (!S || tw.on) return;
    if (!D.aware.may(5)) return;
    tw.on = true; D.aware.start(5);
    try {
      if (S.penRest) S.penRest(true, { look: 'camera' });
      else { S.headTo?.('camera', { ms: 700, hold: -1, blink: true }); }
    } catch (e) { /* ignore */ }
    root.clearTimeout(tw.cap); tw.cap = root.setTimeout(() => typeWaitOff(), 30000);
  }
  function typeWaitOff() {
    if (!tw.on) return; tw.on = false; root.clearTimeout(tw.cap); D.aware.end(5);
    const S = stage();
    try { if (S?.penRest) S.penRest(false); else S?.headTo?.(null); } catch (e) { /* ignore */ }
  }
  function wireTypeWait() {
    const B = bus();
    const poke = (v) => {
      root.clearTimeout(tw.tm);
      tw.val = v; tw.t = performance.now();
      if (!v) { typeWaitOff(); return; }                      // 删空了：她低头接着写
      if (tw.on) return;                                     // 已经在等：接着看着
      tw.tm = root.setTimeout(() => { if (tw.val && performance.now() - tw.t >= 1900 && !document.hidden) typeWaitOn(); }, 2100);
    };
    B.on('chat:input', ({ value } = {}) => { if (WW.climax?.running || st.ended) return; poke(String(value || '').trim()); });
    B.on('ui:typingAt', (p = {}) => { if (p.on === false) root.clearTimeout(tw.tm); });
    B.on('chat:send', () => { root.clearTimeout(tw.tm); tw.val = ''; typeWaitOff(); });   // 发出去：照常
    B.on('story:peak', (e) => { if (e?.on) typeWaitOff(); });
  }

  // #7 回放列表里多出今天这场：「陪你自习 · 第1031天」，时长写到一个还没到的时间（今晚四点十几分）；点开加载失败
  function todayEnd() {
    const d = new Date(), t = new Date(d); t.setHours(4, 10 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 60), 0);
    if (t <= d) t.setDate(t.getDate() + 1);
    return t;
  }
  function todayVod() {
    const V = ui().vods; if (!V?.add || V.get?.('today')) return false;
    if (document.querySelector('#vod-grid:hover, #vod-grid-page:hover')) return false;
    if (!D.aware.may(7)) return false;
    const day = WW.clock.dayNumber(), end = st.todayEnd ? new Date(st.todayEnd) : todayEnd();
    if (!st.todayEnd) { st.todayEnd = +end; save(); }
    const start = WW.clock.streamStart || (Date.now() - 3600000);
    const durSec = Math.max(60, Math.round((+end - start) / 1000));
    const T = D.data.beats?.today_vod || {};
    // 怪的是这一条已经是明天那场（第 1031 天）的回放，写的却是今天；用今天的天数就成了第二条「第1030天 今天」
    V.add({ id: 'today', day, title: fillX((T.title || '陪你自习 · 第{day}天').replace(/\{day\}/g, String(day + 1))), lighting: 'night', thumb: T.thumb || './img/room/room_night.jpg', durSec, plays: 0, today: true, endAt: +end }, { top: true });
    D.aware.did(7);
    return true;
  }
  function todayVodLater(n = 0) {
    if (st.stage < 2 || st.ended || ui().vods?.get?.('today')) return;
    if (!todayVod() && n < 40) setTimeout(() => todayVodLater(n + 1), rand(20000, 40000));
  }
  async function fakeBuffer() {
    const S = stage(), A = audio();
    const frame = await S.bufferFreeze({ gaze: null });
    const spinner = bufferSpinner(true);
    try {
      A.sfx('cup_down', { variant: 1, gain: -5 });
      A.sfx('swallow', { delay: 0.53 });
      A.sfx('cup_down', { variant: 2, delay: 1.43 });
      A.sfx('rings', { delay: 1.74 });
      await new Promise(r => _st(r, 2800));
      S.steam(false);
    } finally {
      frame.release({ pose: 'keep' });
      bufferSpinner(false, spinner);
    }
  }
  D.fakeBuffer = fakeBuffer;
  function bufferSpinner(on, el) {
    const U = ui();
    if (U.live?.stall) { try { U.live.stall(on); return null; } catch (e) { /* 退回去 */ } }
    if (!on) { el?.remove?.(); return null; }
    const host = document.getElementById('player'); if (!host) return null;
    const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.className = 'ww-stall';
    d.style.cssText = 'position:absolute;inset:0;z-index:7;display:grid;place-items:center;pointer-events:none;background:rgba(0,0,0,.18)';
    d.innerHTML = '<i style="width:42px;height:42px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:rgba(255,255,255,.9);animation:wwspin .9s linear infinite"></i>';
    if (!document.getElementById('ww-stall-kf')) { const k = document.createElement('style'); k.id = 'ww-stall-kf'; k.textContent = '@keyframes wwspin{to{transform:rotate(360deg)}}'; document.head.append(k); }
    host.append(d);
    return d;
  }
  function wireAware() {
    wireTypeWait();
    bus().on('story:stage', (e) => {
      const n = +e?.stage || 0;
      // 用不随换段清掉的 setTimeout（各自再查段落）：段落的计时器会在进段时清一遍
      if (n === 2) { setTimeout(() => todayVodLater(), rand(40000, 90000)); }
      if (AW.force === 7 && n >= 2) setTimeout(() => todayVodLater(), 3000);   // ?aware=7 / 8：进 S2 以后马上来一次
      if (AW.force === 8 && n >= 2) setTimeout(() => fakeBuffer(), 4000);
    });
  }
  // 照片眼睛只留给大场面（用户：第一次「在吗」不要变眼睛，把戏用多了就不好了）。
  // 「盯着超过 1.5 秒就自动换照片眼睛」整个关掉；要的地方按 key 明着开（梗围攻 memeMob、高潮 closer；逼近、回放探头 Stage 自己开）
  function plainEyesAuto(n = 0) {
    const S = stage();
    if (S?.photoEyesAuto) { try { S.photoEyesAuto(false); } catch (e) { /* ignore */ } return; }
    if (n < 40) root.setTimeout(() => plainEyesAuto(n + 1), 500);
  }
  function wirePeek() {
    plainEyesAuto();
    const B = bus();
    wireAware();
    B.on('vod:open', replayPeek);
    B.on('vod:close', ({ id }) => { if (D.vodPeek?.id === id) D.vodPeek.release(); });
    B.on('ui:occlude', onOcclude);
    B.on('stage:corrupt', onStagePeek);
    B.on('ui:typingAt', onTypingAt);
    B.on('ui:hoverTarget', onHoverTarget);
    B.on('vod:open', onVodOpen);
    document.addEventListener('fullscreenchange', onFullscreenStep);
    document.addEventListener('webkitfullscreenchange', onFullscreenStep);
    watchNarrow();
    watchHalfScroll();
    watchKeyboard();
  }
  const offenceOff = () => st.stage >= 5 || !!WW.climax?.running || !!st.ended || !!D.hold;
  // 声音的小怪事（audio:oddity，Audio 那边自己排）：大多没人理；偶尔一个常驻打个「?」，没人接
  function onOddity() {
    if (Math.random() > 0.15) return;
    if (offenceOff() || D.calm || D.peakQuiet() || D.gameOn || creepWait() > 0 || figOn()) return;
    const C = chat();
    const who = ['小满', '芝士焗饭', '夜航'].filter((u) => !C.silent.has(u));
    if (!who.length) return;
    const u = pick(who), line = pick(D.data.beats?.oddity || ['?', '刚才什么声音']);
    setTimeout(() => { if (!C.silent.has(u) && !D.calm && !D.peakQuiet() && !offenceOff() && creepWait() <= 0 && !figOn()) C.viewerSays(u, line); }, rand(4000, 6000));
  }
  D.vnow = vnow;
  // 硬切到看着你：同一帧卡一下、配卡顿声；定住 ms，不眨眼
  async function snapStare(ms) {
    const S = stage(), A = audio();
    D.herStaring = true;
    try {
      if (S?.snapStare) { A?.glitch?.('hiccup', 90); await Promise.race([S.snapStare(ms), sleep(ms + 800)]); }
      else { await cutTo('camera', { hold: ms }); stare(2, ms); await sleep(ms); }
    } finally { D.herStaring = false; S?.headTo?.(null); }
  }
  D.snapStare = snapStare;
  function profane(t) {
    if (!t) return false;
    // 梗百科那边的整句脏话匹配（谐音、缩写都认）；「卧槽」「我靠」这种吓一跳的口头禅（mild）不算
    if (WW.memes?.profane) { try { const r = WW.memes.profane(String(t)); if (r && typeof r === 'object') return !!r.hit && r.category !== 'mild'; return !!r; } catch (e) { /* 退回取名规则 */ } }
    if (!D.nameRules || !WW.nickname) return false;
    try { const r = WW.nickname.check(D.nameRules, String(t).slice(0, 12)); return !r.ok && r.category === 'profanity'; } catch (e) { return false; }
  }

  D.allowGlance = () => !D.herStaring && st.stage < 3;   // 第三段起不再冲镜头笑、挥手
  D.afterReply = function () { stage()?.monitorFlash?.(); };

  // ---------- 取名 ----------
  let pendingText = null, naming = false;
  async function askName() {
    if (naming || st.name) return !!st.name;
    naming = true;
    await handsFree('name');
    const S = D.data.site?.nick || {};
    const strikes = WW.nickname?.strikes?.(localStorage) || 0;
    const r = await ui().nick?.open?.({ presets: S.presets });
    naming = false;
    if (!r || !(r.name || r.value)) return false;
    st.name = r.name || r.value; st.penNamed = r.byPen; st.avatar = r.avatar || 'default'; st.reading = r.reading || D._reading || ''; st.nickStrikes = strikes; st.firstAt = st.firstAt || now();
    save();
    ui().chat?.setSelf?.({ name: st.name, avatar: st.avatar });
    enterLine(`${st.name} 进入了直播间`);
    bus().emit('story:named', { name: st.name });
    WW.climax?.prepareVoice?.(st.name, st.reading);
    ui().chat?.focusInput?.();
    if (pendingText) { const t = pendingText; pendingText = null; setTimeout(() => chat().send(t, st.name), 400); }
    return true;
  }

  async function onNickSubmit({ value, avatar }) {
    const C = D.nameRules;
    if (!C || !WW.nickname) { ui().nick?.result?.({ ok: true, name: value }); return; }
    const res = await WW.nickname.verify(C, value, { endpoint: './api/name', timeoutMs: 8000 });
    if (res.ok) {
      D._reading = res.reading || '';
      ui().nick?.result?.({ ok: true, name: res.name || value, reading: res.reading || '' });
      return;
    }
    const strikes = WW.nickname.strikes(localStorage);
    const out = WW.nickname.respond(C, res, strikes);
    WW.nickname.remember(localStorage, value, res);
    if (!out) { ui().nick?.result?.({ ok: false, silent: true }); return; }
    ui().nick?.result?.({ ok: false, text: out.text, level: out.level, category: res.category });
  }

  // ---------- 界面事件 ----------
  function wireUi() {
    const B = bus();
    B.on('chat:focus', (p) => { D.lastActivity = now(); if (!st.name && !(p && p.restored)) askName(); });
    B.on('chat:send', ({ text }) => {
      D.lastActivity = now(); D.inputValue = ''; D.sentAt = now();
      D.draftDel = false; D.draftBack = false; D.lastInput = '';
      if (st.ended) return;
      if (WW.climax?.running) {
        // 同桌是你和她两个人的座位：说的话只在同桌框里回显，不进公屏
        if (WW.climax.phase !== 'tablemate') chat().show(st.name || '我', text, { self: true, kind: 'self', avatar: st.avatar });
        st.msgs.push({ text, at: now() });
        WW.climax.send(text);
        save();
        return;
      }
      if (!st.name) { pendingText = text; askName(); return; }
      clearTimeout(D.typeEcho); ui().chat.typing(false);
      chat().send(text, st.name);
    });
    B.on('chat:input', ({ value }) => {
      D.lastActivity = now();
      D.inputValue = value; D.inputAt = now();
      { const pv = chars(D.lastInput || ''), nv = chars(value); if (nv < pv) D.draftDel = true; else if (nv > pv && D.draftDel) D.draftBack = true; D.lastInput = value; }   // 删了又打
      if (D.prereplyArmed && !st.said.prereply && chars(value) >= 3 && D.draftBack) { clearTimeout(D.preT); D.preT = setTimeout(() => { if (D.inputValue && chars(D.inputValue) >= 3) prereply(); }, 2200); }
      // 第四段起：你打字，「寞寞正在输入…」跟着亮；你停，它灭
      if (st.stage >= 4 && !WW.climax?.running && !chat().busy) {
        ui().chat?.typing?.(!!value);
        clearTimeout(D.typeEcho);
        D.typeEcho = setTimeout(() => { if (!chat().busy) ui().chat?.typing?.(false); }, 650);
      }
    });
    B.on('nick:input', ({ value }) => { if (value && chars(value) >= 2) { const l = st.nickDrafts; if (l[l.length - 1] !== value) { l.push(value); st.nickDrafts = l.slice(-10); } } });
    B.on('nick:submit', onNickSubmit);
    B.on('player:said', onSaid);
    B.on('player:read', () => {});

    B.on('modal:open', onModalOpen);
    B.on('modal:close', onModalClose);
    B.on('ui:scroll', onScroll);
    B.on('ui:mini', ({ on, closed }) => { D.mini = !!on; D.miniClosed = !!closed; if (on && !closed) onMini(); else clearTimeout(D.miniT); if (!on) ui().mini?.creep?.(false); });
    B.on('ui:miniHover', onMiniHover);
    B.on('voice:named', onNameCalled);
    B.on('player:pat', onPlayerPat);
    document.addEventListener('pointerdown', (e) => { if (!e.target?.closest?.('#player, #chat input, #chat textarea, .wwg-panel, .wwg-pop')) D.navAt = now(); }, true);
    document.addEventListener('wheel', (e) => { if (!e.target?.closest?.('#player')) D.navAt = now(); }, { passive: true, capture: true });
    document.addEventListener('touchmove', () => { D.navAt = now(); }, { passive: true, capture: true });
    B.on('ui:route', ({ route }) => { D.route = route; D.lastActivity = now(); if (route && route !== '/' && route !== '#/') D.lastAwayAt = now(); });
    B.on('ui:recs', onRecs);
    B.on('member:hover', onMemberHover);
    B.on('member:leave', () => clearTimeout(D.hoverT));
    B.on('player:pause', ({paused}) => stage().pause(paused));
    B.on('player:volume', ({value,muted}) => {
      if(muted || !value) stage()?.mouth?.(null);
    });
    B.on('points:redeem', onRedeem);
    B.on('gift:send', onGift);
    B.on('follow', onFollow);
    B.on('banner:ok', () => ui().bell.enable());
    B.on('pomodoro:end', () => setTimeout(() => WW.story.refresh(), 120));
    B.on('story:sameName', () => { st.sameName = true; save(); });
    B.on('chat:clip', ({ clipId }) => openClip(clipId));
    B.on('vod:moment', ({ id }) => { if (id === 'xiaolin') { st.clipSeen = true; save(); } });
    B.on('vod:open', ({ id }) => {
      D.clipOpen = true;
      if (!st.vodsOpened.includes(id)) { st.vodsOpened.push(id); save(); }
    });
    B.on('vod:close', ({ id }) => { D.clipOpen = false; if (id === 'extra') { D.extraClosedAt = now(); } if (st.clipSeen) sc27Clip(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) D.hiddenAt = now(); else { D.lastActivity = now(); if (D.hiddenAt && now() - D.hiddenAt > 2000) D.backAt = now(); } });
    document.documentElement.addEventListener('mouseleave', () => { D.mouseOutAt = now(); });

    ['mousemove', 'keydown', 'wheel', 'touchstart', 'click'].forEach((e) => window.addEventListener(e, () => { D.lastActivity = now(); }, { passive: true }));
    window.addEventListener('pagehide', () => { st.lastLeave = now(); save(); });
  }

  // ---------- 越过遮挡 ----------
  // ui:occlude、scrollFollow 和 replayPeek 分别处理各自的遮挡。
  function onModalOpen() { D.modalOpen = true; }
  function onModalClose() { D.modalOpen = false; }
  function onScroll() { D.lastActivity = now(); }

  // ---------- 猜你喜欢：坏掉的那几格点了也有东西（以前点了没反应） ----------
  // 第868天原片 → 第868天的回放，停在小林那一刻前；第1031天 → 今天的回放（有的话），没有就卡一下，缩略图变成她空着的椅子；
  // 别的坏格子 → 「视频不存在或已被删除」，那一格从此不在了
  function recCards() { return [...document.querySelectorAll('.recs .rec')]; }
  function chairSrc() { return `./img/room/room_${WW.lightNow()}.jpg`; }
  function pruneRecs() {
    const gone = st.recsGone || [];
    for (const a of recCards()) {
      const t = a.getAttribute('aria-label') || '';
      if (gone.includes(t)) a.remove();
      else if (st.said.rec1031 && /第1031天/.test(t)) { const im = a.querySelector('.rec-th img'); if (im && !a._chair) { a._chair = true; im.src = chairSrc(); } }
    }
  }
  function openVodAt(id, mid) {
    const v = (D.data.vods?.vods || []).find((x) => x.id === id);
    const m = (v?.moments || []).find((x) => x.id === mid);
    const c = (D.data.vods?.clips || []).find((x) => x.vod === id && x.moment === mid);
    if (!ui().vods?.get?.(id)) return false;
    if (m && WW.vod) WW.vod.pendingSeek = { id, t: Math.max(0, m.at + (c?.from ?? -14)) };
    ui().vods.open(id);
    return true;
  }
  function recToday(card) {
    const list = WW.vod?.list || [], today = WW.clock.dayNumber();
    const v = list.find((x) => x.id === 'afterleft' || x.clipOf === 'today') || list.find((x) => x.day === today);
    if (v && ui().vods?.get?.(v.id)) { ui().vods.open(v.id); return; }
    const img = card?.querySelector('.rec-th img');
    if (!img || card._chair) return;
    card._chair = true; st.said.rec1031 = true; save();
    // 0.4 秒的追踪丢失（缩略图跳、发灰），配同一帧的卡顿声；回来就是她空着的椅子
    audio()?.glitch?.('hiccup', 400);
    try {
      img.animate([
        { transform: 'translateX(0)', filter: 'none' },
        { transform: 'translateX(-7%) skewX(-6deg)', filter: 'grayscale(1) contrast(1.9) brightness(.8)' },
        { transform: 'translateX(5%)', filter: 'grayscale(1) contrast(2.4) brightness(1.3)' },
        { transform: 'translateX(-2%)', filter: 'grayscale(1) brightness(.35)' },
        { transform: 'translateX(0)', filter: 'none' },
      ], { duration: 400, easing: 'steps(5, end)' });
    } catch (e) { /* ignore */ }
    setTimeout(() => { img.src = chairSrc(); }, 400);
  }
  function onRecs(p = {}) {
    if (p.action === 'corrupt' || p.action === 'set') { pruneRecs(); return; }
    if (p.action !== 'click') return;
    D.lastActivity = now(); D.navAt = now();
    const title = String(p.title || '');
    const card = recCards().find((a) => a.getAttribute('aria-label') === title) || null;
    const day = +((title.match(/第(\d+)天/) || [])[1] || 0);
    if (day === 868 && openVodAt('d0868', 'xiaolin')) return;
    if (day >= 1031) { recToday(card); return; }
    const vid = day ? 'd' + String(day).padStart(4, '0') : '';
    if (vid && ui().vods?.get?.(vid)) { ui().vods.open(vid); return; }
    if (!p.corrupted) { location.hash='#/notfound'; return; }   // 没有这场录像，跟直播中那张一样打不开
    ui().toast?.('视频不存在或已被删除');
    st.recsGone = [...new Set([...(st.recsGone || []), title])].slice(-12); save();
    card?.remove();
  }

  // ---------- 跟鼠标（整场两次） ----------
  function onMemberHover({ name, rect }) {
    D.lastActivity = now();
    if (name !== '在吗' || st.glances.zaima >= 1 || st.stage < 2 || !rect) return;
    clearTimeout(D.hoverT);
    D.hoverT = setTimeout(() => {
      if (document.hidden) return;
      st.glances.zaima++; save();
      stage()?.cursorGlance?.(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }, 650);
  }
  // ---------- 积分兑换 ----------
  function onRedeem(p) {
    if (p && p.perks) return;
    const key = p.key || p.id;
    D.lastActivity = now();
    const C = chat();
    if (key === 'sip') { stage()?.play?.('sip'); return; }
    if (key === 'stretch') { stage()?.play?.('stretch'); return; }
    if (key === 'noise') {
      const list = D.data.site?.noise || [{ key: 'rain', name: '雨声' }, { key: 'fire', name: '篝火' }, { key: 'cafe', name: '咖啡馆' }, { key: 'library', name: '图书馆翻书声' }];
      const n = list.find((x) => x.key === p.noise) || pick(list);
      C.system(`${st.name || '你'} 点播了 ${n.name}`);
      audio()?.bed?.(n.key);
      return;
    }
  }

  // ---------- 礼物和关注 ----------
  function onGift(p) {
    if (p && p.perks) { wishCocoa(st.name || '你'); return; }   // perks.js 管回应，心愿单这里加
    const C = chat();
    st.gifts++; save();
    ui().chat?.push?.({ kind: 'gift', user: st.name || '你', gift: '热可可', count: 1, self: true, time: new Date() });
    wishCocoa(st.name);
    if (!WW.desktopPlatform && st.gifts === 1) ui().chat?.setSelf?.({ badge: '寞莉 Lv.1' });
    if (st.stage >= 5) return;
    const line = (pick(C.data.her?.gift_thanks) || '谢谢{name}的热可可').replace(/\{name\}/g, st.name || '');
    setTimeout(() => C.herType(line, { glance: true }), rand(2600, 4200));
  }
  function onFollow(p = {}) {
    if (p && p.perks) return;
    const { on, confirmed } = p;
    if (on) { st.follow = true; save(); ui().toast?.(chat().data.her?.follow_thanks || '谢谢关注'); return; }
    st.follow = false; save();
    if (!st.unfollowed && st.stage < 5) { st.unfollowed = true; save(); setTimeout(() => chat().herType('……', { raw: true }), rand(2600, 4000)); }
  }

  // ---------- 番茄钟 ----------
  // 钟由后端报（Monet 的 timing.pomodoro）：从这一局的「在吗」算起，刷新、重连都对得上。
  D.setClock = (p) => {
    const was = D.pomo;
    if (!p) { if (was) { D.pomo = null; ui().live.setPomodoro(null); } return; }
    if (held && was) return;
    const endsAt = (held ? pausedAt : now()) + p.left * 1000;
    if (was?.mode === p.mode && Math.abs(was.endsAt - endsAt) < 1500) return;
    // 第三只番茄钟走到 00:00 就停在那儿：这次的铃归第五幕清场（climax.js restBell）
    if (was && WW.story.current.node === 'clear') return;
    D.pomo = { mode: p.mode, endsAt };
    ui().live.setPomodoro(D.pomo);
    if (was?.mode === p.mode) return;
    const rest = p.mode === 'break';
    // 第五幕同桌以后她一直盯着人，休息铃响了也不伸懒腰
    const unheld=WW.story.current.act==='III' && WW.story.current.absent;
    if(rest && unheld)stage().idle(false);
    if ((was || rest) && !st.s5) stage().mode(rest ? 'break' : 'study');
    if (!was) return;
    audio().sfx('bell');
    if (st.stage > 3) return;
    if (rest) {
      if (!unheld && stage()._perf.penInHand && !WW.action.busy()) WW.action.perform('pen_put');
      D.musicIdx = audio().music.current()?.idx ?? 0;
      audio().music.play(Math.floor(Math.random() * 2), { list: 'break' });
    } else {
      if (!D.orderedAbsent && !WW.action.busy()) stage().resumeWriting();
      audio().music.play((D.musicIdx || 0) + 1, { list: 'now' });
    }
  };
  // 只有休息时能点她做动作；芝士起哄那一拍本来就在休息里，做到铃响以后也算
  D.canOrder = () => D.pomo?.mode === 'break' || WW.story.current?.node === 'request';
  // 点了凑企鹅飞踢：脚底贴上她镜头的那一帧，巨响和黑屏一起来
  WW.bus.on('action:start', ({ id }) => {
    if (id !== 'penguin_flying_kick_live') return;
    audio().poundWarm();
    const off = stage().performer.on('motionCue', ({ phase }) => {
      if (phase !== 'contact') return;
      off();
      ui().live.blackFrame(620);
      audio().pound(5, { n: 6 });
    });
  });
  let tooEarlyAt = 0;
  D.tooEarly = () => {
    if (now() - tooEarlyAt < 5000) return;
    tooEarlyAt = now();
    ui().chat.notice('还没到休息时间呢');
  };
  // 第四幕喊早了暗号（E11）：她先替他听有没有人应，笑他没人理；约好的人偏偏当真退了；
  // 过一会儿远处一声惨叫；大约一分钟，号又自己亮了，人再也不说话。一个人都没约过，就只有她这一下
  const LEAVE = 6000, SCREAM = 25000, LAMP_BACK = 60000;
  let tauntDone = null;
  const fourth = (fn) => () => { if (WW.story.current.act === 'IV') fn(); };
  D.leftTooSoon = (names) => {
    const off = stage().performer.on('motionCue', (e) => { if (e.phase === 'taunt_listen_say') WW.climax.say('LN01'); });
    tauntDone = WW.action.perform('taunt_listen_for_you').finally(off);
    names.forEach((who, i) => {
      chat().silent.add(who);
      _st(fourth(() => {
        ui().intimacy.extinguish([who], { delayMs: 0 });
        ui().members.setState(who, { state: 'grey' });
        audio().sfx('light_off', { gain: -3 });
        sysLine(who + ' 退出了直播间');
      }), LEAVE + i * 700);
      _st(fourth(() => {
        audio().sfx(who === '小满' ? 'scream_far_her' : 'scream_far_him', { pos: { x: 3.4, y: .4, z: -4.5 } });
        if (!WW.action.busy()) WW.action.perform('heard_it');
      }), SCREAM + i * 11000);
      _st(fourth(() => { ui().intimacy.relight(who); ui().members.setState(who, { state: 'watching' }); }), LAMP_BACK + i * 1300);
    });
  };
  function presence(who, state) {
    ui().viewers.setState(who, state);
    ui().members.setState(who, { state });
  }

  // ---------- 回访：每次只用两三个 ----------

  D.start = start;
  D.REGULARS = REGULARS;
  D.REG_INFO = REG_INFO;
  D.at = at;
  D.sticky = sticky;
  D.askName = askName;
  D.crowdSay = crowdSay;
  // ?dev 才有：跳段、单跑一拍、直接进高潮、强制某个结局（配 &pace=0.2 缩短等待）
  if (DEV) {
    const BEATS = { fakeBuffer, handGlimpse, camTo, falseAlarm, lightningChair, hairStrand, lookPastBeat, underDeskBeat, armInputShape,
      giftTip, chapterCard, dolls, stopMotionLoop,
      snapStare, freezeBeat, chickenBeat,
      peekAt, screamHit, precedentBeat,
      juziHint, sendRuleOk };
    D.dev = {
      pace: DEVK,
      st: () => st,
      skipIntro(name) {
        if (!st.name) { st.name = name || '阿青'; save(); ui().chat?.setSelf?.({ name: st.name, avatar: st.avatar }); ui().nick.close(); bus().emit('story:named', { name: st.name }); }
        Object.assign(st.said, { youth: true, hello: true, zaima: true, penDrop: true });
        st.beat5_completed = true; WW.runState?.patch?.({ beat5_completed: true });
        st.firstMsg = st.firstMsg || '你好'; save();

        document.querySelectorAll('.dlg-youth .yt-ok').forEach((b) => b.click());
        try { ui().sys?.tip?.close?.(); } catch (e) { /* ignore */ }
      },
      stage(n, o = {}) {
        D.dev.skipIntro(o.name);
        const jump = () => { clearStageTimers(); D.hold = false; enter(n, { resume: true }); };
        jump();
        if (!WW.story.current) bus().once('story:node', () => setTimeout(jump));     // 故事刚接上时会先进第一幕，再跳一次
        return st.stage;
      },
      beat(name, ...a) { const f = BEATS[name]; if (!f) throw new Error('no beat ' + name); return f(...a); },
    };
  }
  WW.director = D;
})(window);
