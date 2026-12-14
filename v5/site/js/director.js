// 导演：整场直播的剧情。六段推进、谁什么时候不说话、她什么时候看你、越过遮挡、跟鼠标。
// 所有吓人的东西都在这里由代码决定，模型碰不到。第五段、第六段和余波在 climax.js，回放在 vod.js，后台在 haunt.js。
// 推进看玩家做了什么；每一段都有兜底，玩家什么都不做也会往下走，但没有空等。
(function (root) {
  const WW = (root.WW = root.WW || {});
  // 玩家切出去了，剧情就停在原地，直到回来（用户 2026-12-09，docs/v5-ending-v2.md §0）。
  // 本模块里的 setTimeout / clearTimeout 换成只数「页面看得见的时间」的版本（小窗算在看，只看 document.hidden）：
  // at()、sleep()、拍子串的间隔、breathe、sinceEntered 都跟着停。vnow() 是同一只钟，节奏上的比较用它；存档和显示用的时间还是 now()
  const _st = root.setTimeout.bind(root), _ct = root.clearTimeout.bind(root);
  // ?dev：给主控测试用的跳段（WW.director.dev）；?dev&pace=0.2：本模块里所有的等待按这个倍数缩短（只在 dev 下）
  const DEV = /[?&]dev\b/.test(location.search);
  const DEVK = DEV ? Math.max(0.05, Math.min(1, +((location.search.match(/[?&]pace=([\d.]+)/) || [])[1] || 1))) : 1;
  const VT = new Map(); let vtN = 0, hidTotal = 0, hidAt = document.hidden ? Date.now() : 0;
  const vnow = () => Date.now() - hidTotal - (document.hidden && hidAt ? Date.now() - hidAt : 0);
  function vArm(id, o) { o.t0 = performance.now(); o.tm = _st(() => { VT.delete(id); o.fn(); }, Math.max(0, o.left)); }
  function setTimeout(fn, ms = 0) { const id = { vt: ++vtN }; const o = { fn, left: (+ms || 0) * DEVK, t0: 0, tm: null }; VT.set(id, o); if (!document.hidden) vArm(id, o); return id; }
  function clearTimeout(id) { const o = VT.get(id); if (o) { if (o.tm) _ct(o.tm); VT.delete(id); } else if (id != null && typeof id !== 'object') _ct(id); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); for (const o of VT.values()) if (o.tm) { _ct(o.tm); o.tm = null; o.left -= performance.now() - o.t0; } }
    else { if (hidAt) { hidTotal += Date.now() - hidAt; hidAt = 0; } for (const [id, o] of VT) if (!o.tm) vArm(id, o); }
  });
  const bus = () => WW.bus, ui = () => WW.ui, chat = () => WW.chat, stage = () => WW.stage, audio = () => WW.audio;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chars = (s) => [...String(s || '')].length;

  const REGULARS = ['夜航', '芝士焗饭', '小满', '27'];
  const isHerName = (u) => u === '寞寞' || u === '雾雾';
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
    v: 1, visits: 0, name: '', avatar: 'default', reading: '', stage: 1,
    msgs: [], firstMsg: '', lastMsg: '', said: {},
    qbox: { used: false, answered: false, deleted: '', submitted: [] },
    nickDrafts: [], sameName: false, sameNameVod: '', vodsOpened: [],
    stares: 0, peeks: { banner: 0, scroll: 0, modal: 0 }, glances: { zaima: 0, exit: 0 },
    extra: null, extraOpened: false, s5: false, ended: false, left: false, endedAt: 0,
    voiceHeard: false, devtools: false, pauseStare: false, looks: 0, insults: 0,
    follow: false, unfollowed: false, gifts: 0, safety: false, lastLeave: 0, awayLines: [],
    lastSeenDay: 0, revisitShown: 0, watched: 0,
    beat5_completed: false, penCaughtAct1: false, cheeseAlive: false, agreedActors: [], convictionMargin: {}, exitedActors: [],
  });
  let st = DEF();
  function load() {
    st = Object.assign(DEF(), WW.store.get('st', {}) || {});
    // 被踢出去以后重新进来：上一局的东西在踢的那一刻已经清掉了；这里再扫一遍那之后又写进来的（弹幕记录之类）
    if (st.kickReset) { delete st.kickReset; D.kickFresh = true; wipeLocal(); WW.store.set('st', st); }
  }
  function save() {
    if (kickSnap) { WW.store.set('st', kickSnap); return; }   // 踢出去以后到页面关掉之间：只存那份重新开始的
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
  // §6.2 第 8/9/11/13/14 条（回放画面里的她、遮挡算没在看、静音说话、全屏一步、窄窗）用户还没定：代码留着，默认不开（?ui62 测试用）
  D.flags = Object.assign({ ui62: /[?&]ui62\b/.test(location.search) }, D.flags || {});
  const ui62 = () => !!D.flags?.ui62;
  // §6.3 #2 小窗分屏（pip.js 设 D.splitHold）：网页里椅子是空的，要看见她的拍子都等着（不跳过、不算次数）；
  //   D.beatWaitingSince() → 最早一个因为分屏在等的拍子从什么时候开始等（vnow 毫秒），没有就是 0
  let splitHold = false;
  Object.defineProperty(D, 'splitHold', { get: () => splitHold, set: (v) => { splitHold = !!v; if (!splitHold) D.splitWaitAt = 0; }, configurable: true });
  const splitWait = () => { if (splitHold && !D.splitWaitAt) D.splitWaitAt = vnow(); };
  D.beatWaitingSince = () => (splitHold && D.splitWaitAt) || 0;
  function watching() { return !splitHold && !gameBusy() && !(ui62() && D.occluded && vnow() - (D.occAt || 0) < 180000) && !document.hidden && !D.modalOpen && !D.clipOpen && !(D.mini && D.miniClosed) && !D.hold && !D.gameOn && !WW.climax?.running && now() - (D.inputAt || 0) > 2500 && !((WW.chat?.uncannyUntil || 0) > Date.now()); }
  function whenWatching(fn, tries = 40, gap = 3000) {
    const go = (n) => {
      if (D.hold) return;
      if (watching() && !chat().busy && !D.herStaring) fn();
      else if (splitHold) { splitWait(); at(gap, () => go(n)); }
      else if (n > 0) at(gap, () => go(n - 1));
    };
    go(tries);
  }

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
  D.pomo = { mode: 'focus', endsAt: 0 };
  D.liveState = function () {
    const h = new Date().getHours();
    const mins = Math.max(0, Math.round((D.pomo.endsAt - now()) / 60000));
    const sinceStart = (now() - D.sessionT0) / 60000;
    return {
      set: '第3套', problem: '17',
      cocoa: sinceStart < 6 ? '还剩半杯' : '凉了',
      pomodoro: D.pomo.mode === 'break' ? `在休息，还剩${mins}分钟` : `还剩${mins}分钟`,
      rain: '不小', night: h >= 23 || h < 5 ? '深夜' : h >= 18 ? '晚上' : '',
      xiaoman: D.xiaomanNow, cheese: D.cheeseNow,
      time: new Date().toTimeString().slice(0, 5),
      music: (WW.audio?.music?.current?.() || {}).playing ? (WW.audio.music.current().title || '') : '',
    };
  };
  D.xiaomanNow = '在做第3套，快做完了';
  D.cheeseNow = '外卖还没到';

  // ---------- 开场 ----------
  async function start() {
    load();
    st.visits++;
    const revisit = st.visits > 1;
    const day = WW.clock.dayNumber();
    save();
    // 回访：「你进入了直播间」比页面加载完还早
    if (revisit && st.name && !st.ended) enterLine(`${st.name} 进入了直播间`);
    await loadData();
    // 芝士焗饭的外卖（v5-motives §4）：S1–S3 一直「还没到」，S4 才「到楼下了」，中间吃不上。chat.js 的剧情状态从 0 开始
    try { const ar = chat().arcs; if (ar && !st.said['芝士焗饭:last']) { ar.cheese = 0; ar.cheeseAt = now(); } } catch (e) { /* ignore */ }
    if (st.name) ui().chat?.setSelf?.({ name: st.name, avatar: st.avatar });
    if (st.name && revisit) setTimeout(() => WW.climax?.prepareVoice?.(st.name, st.reading), 4000);

    // 页面之外的那些（选中、复制、截图、全屏、断网、两个标签页、切出去……）：js/meta.js
    if (!WW.meta) await new Promise((r) => { const s = document.createElement('script'); s.src = './js/meta.js'; s.onload = r; s.onerror = r; document.head.append(s); });
    try { WW.meta?.init?.(D); } catch (e) { console.warn('meta', e); }
    bus().on('ui:clearData', resetAll);
    bus().on('ui:cam', onCam);
    bus().on('audio:oddity', onOddity);
    // atmos.js（房间的木头人、背景里的人）：它动过以后，导演的拍子让开一会儿（见 creepWait）
    bus().on('atmos:creep', (e) => creepMark(e)); bus().on('atmos:step', (e) => creepMark(e));
    bus().on('atmos:figure', (e) => { creepMark(Object.assign({ ms: 12000 }, e || {})); if (e?.where === 'window') juziHint(); });
    bus().on('stage:corrupt', (e) => { if (e?.kind === 'creep') creepMark({ k: e.k, quiet: true }); });
    bus().on('games:start', () => { try { stage()?.peekAuto?.(false); stage()?.peekAround?.(null); } catch (e) { /* ignore */ } });
    bus().on('games:end', () => { D.gameEndAt = vnow(); at(3300, () => { if (!gameBusy() && st.stage >= 2 && st.stage <= 4) peekStage(st.stage); }); });
    // 她离开画面（倒水、出门）：常驻观众全部不说话，直到她回来（v5-motives §2）
    { let away = false; Object.defineProperty(D, 'herAway', { configurable: true, get: () => away, set: (v) => { v = !!v; if (v !== away) { away = v; herGone(v); } } }); }
    wirePeek();
    bus().on('meta:returned', noteAway);
    // 两种结局之后：余波
    if (st.ended || (st.s5 && !st.ended)) { WW.climax.aftermath({ revisit, left: st.s5 && !st.ended }); return; }

    setupLive(day, revisit);
    wireUi();
    WW.vod?.init(D);
    if (kickN() && st.kickAt) afterKickVod();
    WW.haunt?.init(D);
    if (!/[?&]nowarm=1\b/i.test(location.search)) setTimeout(() => stage()?.breakoutPrepare?.(), 25000);
    const go = () => {
      D.enteredAt = vnow(); enter(Math.min(st.stage || 1, 4), { resume: true }); if (revisit) revisitTouches();
      if (D.kickFresh) at(1200, () => whenWatching(kickedStare, 6, 1500));
      if (kickTier()) kickedEntry();              // 被踢过又回来：画面一出来她已经在看你，不出声
    };
    const sub = kickN() && !st.said.zaima ? `你被移出过直播间${kickN()}次` : undefined;
    const g = !audio()?.started && ui().live?.gate ? ui().live.gate({ text: '进入自习室', sub, headphones: true, notify: true }) : null;
    if (g && g.then) g.then(go); else go();
  }

  function setupLive(day, revisit) {
    const L = ui().live;
    L?.setBadge?.({ day, start: WW.clock.streamStart });
    L?.setCount?.(5); D.headCount = 5;
    L?.setMic?.(false);
    L?.setCoverImage?.('realcam', (WW.stage?.lighting || WW.lightNow?.() || 'night') === 'day' ? './img/real/realcam_day.jpg' : './img/real/realcam.jpg');
    ui().viewers?.set?.(REGULARS.map((n) => Object.assign({ name: n, state: 'watching' }, REG_INFO[n])));
    ui().viewers?.setHeadCount?.(5);
    sticky();
    // 番茄钟和往上翻的历史对得上：开播 655 秒起，25 分钟专注 + 5 分钟休息
    const el = (now() - WW.clock.streamStart) / 1000;
    const ph = (((el - 655) % 1800) + 1800) % 1800;
    D.pomo = ph < 1500 ? { mode: 'focus', endsAt: now() + (1500 - ph) * 1000 } : { mode: 'break', endsAt: now() + (1800 - ph) * 1000 };
    L?.setPomodoro?.(D.pomo);
    if (D.pomo.mode === 'break') stage()?.mode?.('break');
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
    const logFresh = !D.kickFresh && log.length && now() - (ui().chat?.savedLogAt?.() || 0) < 6 * 3600000;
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
      if (st.name && !revisit) chat().system(`${st.name} 重新进入了直播间`);   // 回访的「进入了直播间」上面已经发过
    } else if (st.name && st.msgs.length) {
      for (const m of st.msgs.slice(-8)) ui().chat?.push?.({ user: st.name, text: m.text, self: true, kind: 'self', time: new Date(m.at), avatar: st.avatar }, { quiet: true, noLog: true });
      if (!revisit) chat().system(`${st.name} 重新进入了直播间`);
    } else if (!revisit) {
      chat().system('一位新观众进入了直播间');
    }
    ui().chat?.setInput?.({ enabled: true });
    chat().startChatter();
    lightningLoop();
  }

  // 重新开始：清掉本站在这个浏览器里存的一切（名字、消息、火苗、进度、cookie），回到第一次来
  // 被踢出去（在吗 / 梗 / 截图）= 这一局作废（用户：踢出去重新进入后，理应重新开始重新起名）。
  // 只留三个数：被踢过几次（st.kicked、截图的 st.shotKicked）和最后一次为什么（st.kickWhy）。名字、段落、说过的、截图、游戏、回放……全清
  let kickSnap = null;
  function wipeLocal() {
    let pid = null; try { pid = localStorage.getItem('ww5:pid'); } catch (e) { /* ignore */ }   // 陪伴榜(board.js)：被踢了还是同一个人
    try { const keep = WW.store.get('st', null); WW.store.clear(); if (keep) WW.store.set('st', keep); } catch (e) { /* ignore */ }
    try { if (pid != null) localStorage.setItem('ww5:pid', pid); } catch (e) { /* ignore */ }   // 陪伴榜(board.js)
    try { for (const k of Object.keys(localStorage)) if ((/^(ww|WW|momo_)/.test(k)) && k !== 'ww5:st' && k !== 'ww5:pid') localStorage.removeItem(k); } catch (e) { /* ignore */ }
    try { for (const k of Object.keys(sessionStorage)) if (/^(ww|WW|momo_)/.test(k)) sessionStorage.removeItem(k); } catch (e) { /* ignore */ }
  }
  function kickReset(e) {
    const why = (e && e.why) || 'zaima';
    kickSnap = Object.assign(DEF(), { kicked: +st.kicked || 0, shotKicked: +st.shotKicked || 0, kickWhy: why, kickAt: now(), kickReset: 1 });
    try { WW.store.set('st', kickSnap); } catch (err) { /* ignore */ }      // 同步写：rageKick 4 秒后就关页面
    wipeLocal();
    // 关页面之前别的模块还可能再写（弹幕记录每 400ms 存一次）：再扫两遍，页面走的时候再扫一遍
    root.setTimeout(wipeLocal, 900); root.setTimeout(wipeLocal, 2600);
    root.addEventListener('pagehide', wipeLocal);
  }
  const kickN = () => (+st.kicked || 0) + (+st.shotKicked || 0);
  // 被移出过几次 → 这一局大家怎么对你（1 认出你；2 不理你；3 进来就走）
  const kickTier = () => Math.min(3, kickN());
  D.kickN = kickN; D.kickTier = kickTier;
  const shunned = () => kickTier() >= 2 || !!chat()?.shunned?.();   // 第 2 级起常驻观众不接你的话
  function resetAll() {
    if (D._resetting) return; D._resetting = true;
    try { WW.board?.forget?.(); } catch (e) { /* ignore */ }   // 陪伴榜(board.js)：清除记录 = 榜上也不留
    // 用户：清除必须是完全重来（被踢的次数也清）。先锁住存储，免得内存里的进度在页面走的时候又写回去；
    // 再带 ?fresh=1 打开，新页面在任何模块加载之前再抹一遍（store.js）
    try { WW.crossPen?.resetAll?.(); WW.runState?.reset?.(); } catch (e) { /* ignore */ }
    try { WW.store.lock?.(); WW.store.clear(); WW.store.wipeAll?.(); } catch (e) { /* ignore */ }
    try { for (const k of Object.keys(localStorage)) if (/^(ww|WW|momo_)/.test(k)) localStorage.removeItem(k); } catch (e) { /* ignore */ }
    try { for (const k of Object.keys(sessionStorage)) if (/^(ww|WW|momo_)/.test(k)) sessionStorage.removeItem(k); } catch (e) { /* ignore */ }
    try { document.cookie = 'ww_s=; path=/; max-age=0'; } catch (e) { /* ignore */ }
    // 赛博阴气（js/yinqi.js）：刷新之前这张纸从四边烧进来，约 1.5 秒
    let burnMs = 0; try { burnMs = +(WW.yinqi?.burn?.() || 0); } catch (e) { /* ignore */ }
    setTimeout(() => location.replace(location.pathname + '?fresh=1'), Math.max(400, burnMs));
  }
  D.resetAll = resetAll;
  async function askRestart() {
    const U = ui();
    const v = U.sys?.tip ? await U.sys.tip({ title: '清除本站观看记录', text: '会清除你在本站留下的昵称、聊天和观看记录。清除后刷新页面，就像第一次来。', buttons: [{ label: '取消', value: 'no', primary: false }, { label: '清除', value: 'yes' }] }) : (confirm('重新开始？') ? 'yes' : 'no');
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
    peekStage(n);
    herMemePools(n);
    if (!st.s5) giftGoal();
    // 换段不打断她正在打的那句：打字提示亮了却没下文，看起来像掉线（只有高潮会掐断）
    bus().emit('story:stage', { stage: n, resume: !!opt.resume });
    try { audio()?.music?.stage?.(n); } catch (e) { /* ignore */ }   // 音乐跟着段落变（音频那边做成幂等）
    STAGES[n]?.(opt);
    try { vodGuard(); } catch (e) { /* ignore */ }
    dolls(n <= 1 ? 0 : n - 1);
  }
  D.enter = enter;
  D.stage = () => st.stage;
  D.since = () => (vnow() - D.stageT0) / 1000;

  // ---------- 段落（docs/v5-plan-final.md §6）----------
  // 每段是一串按顺序走的拍子：上一拍做完（小游戏玩完、弹窗关掉）才数下一拍的间隔。做过的拍子刷新回来直接跳过，不空等。
  const PACE = { 1: 0.8, 2: 0.85, 3: 0.85, 4: 0.85 };   // 2026-12-08 整体压到 20 分钟左右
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
  function chain(n, steps) {
    let i = 0, ran = false;                      // ran: 这一轮真的演过一个拍子（续播时跳过的拍子后面不再喘口气）
    const next = () => {
      if (st.stage !== n || i >= steps.length || (st.s5 && n < 5)) return;
      const s = steps[i++];
      if (s.key && st.said[s.key]) { next(); return; }
      if (s.breathe) { if (!ran) { next(); return; } breathe(s.breathe[0], s.breathe[1]).then(() => { if (st.stage === n) next(); }); return; }
      if (s.key) ran = true;
      at((s.ms || 0) * (PACE[n] || 1), async function run() {
        if (st.stage !== n || (st.s5 && n < 5)) return;
        if (D.rungOn()) { at(D.rungUntil - vnow() + rand(2000, 4000), run); return; }
        if (gameBusy()) { at(rand(1500, 2300), run); return; }
        // 房间刚自己变了一点（atmos 的木头人一步、背景里的人）：给玩家十几秒安静的直播去发现它，别拿拍子盖住
        if (splitHold) { splitWait(); at(rand(1500, 2500), run); return; }
        { const w = creepWait(); if (w > 0) { at(w + rand(1500, 3500), run); return; } }
        // 全场没人说话的那一段（chatHush：路人被移出后、他回来了、你说了拜拜）：拍子等它过去再演
        if (hushN > 0 || D.returnedOn) { at(rand(2000, 3500), run); return; }
        if (D.sideBeatOn) { at(rand(2000, 3500), run); return; }   // 她在玩手机（phonebreak.js）：放下再演
        D.beatOn = s.key || 'beat'; bus().emit('story:beat', { on: true, key: s.key || '', stage: n });
        try { await s.fn(); } catch (e) { console.warn('beat', s.key, e); }
        D.beatOn = null; bus().emit('story:beat', { on: false, key: s.key || '', stage: n });
        if (s.key && !st.said[s.key] && st.stage === n) { st.said[s.key] = true; save(); }
        next();
      });
    };
    next();
  }
  // 剧本闲聊从这一段第一次进来的时刻算：刷新、被踢回来都接着往下，不从头再演一遍
  function runTl(n) {
    st.tlT0 = st.tlT0 || {};
    if (!st.tlT0[n]) { st.tlT0[n] = now(); save(); }
    chat().runTimeline('stage' + n, st.tlT0[n]);
  }
  // 节奏（docs/v5-ending-v2.md §1，research/horror_refs_v5.md §7）：每个大点挂一种节奏型，同一段不连用同一种。
  //   R1 有框（peak：静 → 打 → 定住） R2 不打招呼（hit：正聊着天就来，弹幕晚两三秒才断） R3 连着来
  //   R4 诡异的平静（calm） R5 假警报（falseAlarm） R6 有人提一嘴、没人接 R7 平静里只在你身边的轻声
  // 每段约：S1 0–4 分（鸡叫 R1）；S2 4–8（第一次喉音 R7、照片 R5、闪电 R2、她的假警报 R5）；
  // S3 8–13（头发 R2、专注力 R1、全剧最长的平静 R4 约两分半、笔仙后看你身后 R1 不响）；
  // S4 13–17（签到 R5、桌下的脸 R2、人群越来越吵 → 一下全静 → 电脑念你删掉的那句 + 敲门脚步 R3）；S5 见 climax.js
  const STAGES = {
    // 第一段 进门：青少年模式弹窗、取名、她打招呼、「在吗」（不问就一直逼到问）、拍一拍、卡住、火苗、鸡叫
    1(opt) {
      runTl(1);
      platformIntro();
      if (st.said.zaima) afterZaima(true);
      else openingBeats(opt);
    },
    // 第二段 小林：木头人、0.0km 广告、草稿纸照片、「你敢答应吗」、切片；第一次喉音（只在你左肩后面）、水有铁锈味；
    // 芝士焗饭「截到」的图（是他 p 的）→ 不打招呼的闪电空椅子（角落 → 椅子后面）→ 她的假警报（打了个哈欠）
    2() {
      runTl(2);
      // 闪电椅子那一拍的雷、雨关掉时顶替它的地板声：提前解码，第一声不晚
      try { audio()?.preload?.(['thunder', 'creak_real']); } catch (e) { /* ignore */ }
      chain(2, [
        { ms: 5000, key: 'game:muto', fn: () => playWhenWatching('muto', null, { popup: true }) },
        { breathe: [22000, 56000] },
        { ms: 2200, key: 'neckSnap', fn: () => untilWatching(neckSnapBeat) },
        { ms: 3000, key: 'ad', fn: adNear },
        { ms: 4500, key: 'dm27Desync', fn: () => untilWatching(dm27DesyncBeat) },
        { ms: 4000, key: 'prec:hi', fn: precedentHello },
        { ms: 7000, key: 'plant:小满', fn: () => plant('小满') },
        { ms: 9000, key: 'prec', fn: () => untilWatching(precedentBeat) },
        { ms: 6000, key: 'photo:draft17', fn: () => herPhoto('draft17', D.data.her?.intro?.draft17 || '17题……谁会', { opts: D.data.her?.intro?.draft17_opts }) },
        { ms: 10000, key: 'dare', fn: dareBeat },
        { ms: 9000, key: 'croak1', fn: firstCroak },
        { breathe: [19000, 56000] },
        { ms: 3000, key: 'clip', fn: postClip },
        { ms: 9000, key: 'hotpot', fn: hotpotPost },
        { ms: 8000, key: 'plant:芝士焗饭', fn: () => plant('芝士焗饭') },
        { ms: 14000, key: 'rust', fn: () => untilWatching(rustWater) },
        { ms: 6000, fn: () => waitClipClosed() },
        { ms: 7000, key: 'bus1', fn: () => untilWatching(() => busStop(1)) },
        { ms: 9000, key: 'fake', fn: () => untilWatching(() => falseAlarm('fake')) },
        // 刚说完「是我 p 的」，真的那下就来了：不铺垫，正聊着天（R2）
        { ms: 16000, key: 'lchair', fn: () => untilWatching(() => hit(lightningChair, { key: 'lchair', bump: 6 })) },
        { breathe: [26000, 56000] },
        { ms: 4000, key: 'faShe', fn: () => untilWatching(() => falseAlarm('she')) },
        { ms: 6000, key: 'xmGo', fn: () => untilWatching(xiaomanAdvice) },
        { ms: 9000, key: 'plant:夜航', fn: () => plant('夜航') },
        { breathe: [16000, 42000] },
        { ms: 2000, fn: () => enter(3) },
      ]);
    },
    // 第三段 她在看你：头发落在你屏幕上、专注力训练（跳脸）、全剧最长的平静、字幕里的名字、笔仙、她看你身后
    3() {
      runTl(3);
      const G = D.data.beats?.games || {};
      s3Ambient();
      chapterCard();
      D.prereplyArmed = true;
      at(rand(30000, 50000), hotpotTwist);
      stopMotionLoop();
      if (!D.musicGlitching) { D.musicGlitching = true; musicGlitches(); }
      chain(3, [
        { ms: 6000, key: 'hair', fn: () => untilWatching(hairStrand) },
        { ms: 8000, key: 'handName', fn: () => muteClear().then(() => untilWatching(() => handGlimpse(false))) },
        { ms: 12000, key: 'game:focus', fn: () => playWhenWatching('focus', G.focus_pre).then(() => bumpViewers(9)) },
        // 专注力跳脸之后马上平静：全剧最长的诡异平静（约两分半，用户 2026-12-09）
        { ms: 1500, key: 'calm', fn: () => calm(140000, 220000, { sweet: true }) },
        { ms: 3000, key: 'capName', fn: () => untilWatching(captionName) },
        { ms: 9000, key: 'bus2', fn: () => untilWatching(() => busStop(2)) },
        { ms: 8000, key: 'returned', fn: () => untilWatching(returnedBeat) },
        { ms: 8000, key: 'eyecare', fn: eyecareBeat },
        { breathe: [30000, 55000], plain: true },
        { ms: 14000, key: 'cam2', fn: () => untilWatching(() => camTile('./img/lib/A13/A13_c1.jpg', { ms: 10500, sys: true })) },
        { ms: 6000, key: 'rule27', fn: () => untilWatching(rule27Beat) },
        // 笔仙只在深夜（18:00–06:00）。白天这一格是找不同：她直接邀请（后面的游戏不再装不知情），开局卡出来时她隔着屏幕看你
        { ms: 9000, key: 'game:bixian', fn: () => (WW.games?.available?.('bixian') ?? night()
          ? playWhenWatching('bixian', G.bixian_pre)
          : playWhenWatching('diff', G.diff_pre, { look: true })) },
        // 笔仙收尾那一下：她看向你肩膀后面，静默 9 秒（不响的大点）
        { ms: 2500, key: 'lookPast', fn: () => untilWatching(() => peak(lookPastBeat, { pre: 3000, post: 8000, key: 'lookPast', music: 'cut' })) },
        { ms: 4500, key: '芝士焗饭:last', fn: () => untilWatching(cheeseLeave) },
        { breathe: [12000, 32000] },
        { ms: 3000, fn: () => enter(4) },
      ]);
    },
    // 第四段 大家不要告诉他：签到（假警报）、同桌模式、丢手绢、芝士焗饭边走边连麦、人群涌进来（越来越吵）、桌下的脸、
    // 小满/夜航走、她去倒水（灯灭、弱光增强）、人群最吵的时候一下全静 → 电脑念你删掉的那句 → 敲门、身后的脚步（两下连着）→
    // 她从下面爬回画面 → 27 走（最后一个）→ 第一天的回放自己开了 → 高潮
    4(opt) {
      WW.style?.setActive?.(true);
      stage()?.idleExclude?.(['look_window', 'look_window_long']);   // 她不再看窗外了
      stage()?.keepFaceSize?.(true);
      ui().fraud?.set?.(D.data.beats?.fraud?.twist || '【温馨提示】听到有人叫你名字，请先沉默三秒');
      const lines = st.msgs.map((m) => m.text);
      st.stickyLine = st.stickyLine || pickStickyLine(lines);
      save();
      WW.chat?.callbackLine?.().then((l) => { if (l) { st.callback = l; save(); } }).catch(() => {});
      at(1500, () => sticky(st.stickyLine));
      s3Ambient();
      chapterCard();
      stopMotionLoop();
      if (opt.resume) {
        for (const n of REGULARS) if (st.said[n + ':last']) goneQuiet(n, true);
        if (st.said['27:muted']) chat().silent.add('27');
        if (st.said.crowd) { D.crowdOn = !st.said.hushed; setViewers(st.said.hushed ? 1031 : 486); if (D.crowdOn) crowdLoop(); scriptLabel(true); giftGoal(true); stage()?.hairTop?.(true, { snap: true }); }
        if (st.said.underDesk) armInputShape();
      }
      const G = D.data.beats?.games || {};
      armIdleZaima();
      if (!D.musicGlitching) { D.musicGlitching = true; musicGlitches(); }
      chain(4, [
        { ms: 2500, key: 'faUi', fn: () => falseAlarm('ui') },
        { ms: 3500, key: 'mate', fn: tablemateBeat },
        // 第四段空椅与博弈：小满心虚先歇，芝士焗饭「你敢关？」，没人回（同桌收割统一在第五幕 climax.js）
        { ms: 9000, key: '小满:last', fn: () => untilWatching(xiaomanLeave) },
        { ms: 6000, key: 'game:hanky', fn: () => { setTimeout(() => { if (WW.games?.running === 'hanky') hairOnPanel(); }, 26000); return playWhenWatching('hanky', G.hanky_pre); } },
        { ms: 9000, key: 'fingers', fn: () => untilWatching(fingersBeat) },
        { ms: 6000, key: 'bus3', fn: () => untilWatching(() => busStop(3)) },
        { breathe: [13000, 42000] },
        { ms: 3000, key: '芝士焗饭:last', fn: cheeseLeave },
        { ms: 4000, key: 'crowd', fn: crowdArrive },
        // 人群正吵着，桌子底下的暗处还有一张她的脸（R2，直播里）；之后你的输入框后面也会有东西（你身边）
        { ms: 14000, key: 'inputShape', fn: () => { bumpViewers(120); armInputShape(); } },
        { ms: 8000, key: '夜航:last', fn: yehangLeave },
        { ms: 6000, key: 'waterGo', fn: () => untilWatching(waterGo) },
        { breathe: [12000, 22000] },
        // 人群最吵 → 一下全静 → ① 电脑念出你删掉的那句 → 六七秒后 ② 敲门、喉音、身后的脚步（R3，几乎不给喘息）
        { ms: 4000, key: 'hushed', fn: () => untilWatching(hushThenTwo) },
        { ms: 1500, key: 'climb', fn: climbBack },
        { breathe: [15000, 28000] },
        { ms: 5000, key: 'rust2', fn: rustPayoff },
        { ms: 8000, key: 'photo:rain', fn: () => herPhoto('rain', D.data.beats?.rain_photo || '雨好大', { src: './img/lib/A28/A28_c1.jpg' }) },
        { ms: 4000, key: '27:muted', fn: n27Leave },
        { breathe: [9000, 16000] },
        { ms: 1200, key: 'day1', fn: day1Unlock },
        { ms: 1500, fn: () => toClimax('quiet') },
      ]);
    },
  };

  // 第二段 → 第三段、第三段 → 第四段都由拍子串决定（旧的「提前翻篇」不用了：翻篇会把没演的拍子吞掉）
  function toS3() {}
  D.toS3 = toS3;
  function checkS4() {}
  D.checkS4 = checkS4;
  function checkS5() {}
  function toClimax(why) {
    if (st.stage !== 4 || WW.climax?.running || D.climaxQueued) return;
    D.climaxQueued = true;
    bus().emit('story:toClimax', { why });
    const go = () => { if (!WW.climax?.running) WW.climax?.run?.(D); };
    // 小游戏、弹窗都收起来以后再开始；最多等两分钟
    let n = 0;
    const tryGo = () => { if (D.holdInt) { handsFree('climax').then(tryGo); return; } if (watching() && !D.gameOn) go(); else if (++n < 60) setTimeout(tryGo, 2000); else go(); };
    tryGo();
  }
  D.toClimax = toClimax;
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
  const night = () => { const h = new Date().getHours(); return h >= 18 || h < 6; };
  // 等到看得见她的时候再演；返回 Promise，拍子串等它演完
  function untilWatching(fn, tries = 40, gap = 2500) {
    return new Promise((res) => {
      const go = (k) => {
        if (D.hold) { res(); return; }
        if (watching() && !chat().busy && !D.herStaring && !D.gameOn && now() > (D.qboxBusyUntil || 0)) { Promise.resolve().then(fn).catch((e) => console.warn(e)).finally(res); }
        else if (splitHold) { splitWait(); setTimeout(() => go(k), gap); }
        else if (k > 0) setTimeout(() => go(k - 1), gap);
        else res();
      };
      go(tries);
    });
  }

  // ---------- 小游戏 ----------
  function loadScript(src) {
    return new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = () => res(true); s.onerror = () => res(false); document.head.append(s); });
  }
  async function ensureGames() {
    if (WW.games?.start) return WW.games;
    if (!D._gamesP) D._gamesP = loadScript('./js/games/games.js');
    await D._gamesP;
    return WW.games || null;
  }
  // 两种开局（用户定的）：第一个游戏（木头人）是弹窗自己弹出来的，她看起来不知情、接着写题，可她会探出画面看你，
  // 开始以后回头数数的又是她；后面的游戏图穷匕见，她直接邀请你
  async function runGame(kind, pre, o = {}) {
    await handsFree('game');
    const G = await ensureGames();
    if (!G?.start || (G.available && !G.available(kind))) { st.said['game:' + kind] = 'skip'; save(); return null; }
    if (o.ask && !chat().silent.has(o.ask.user)) { say(o.ask.user, o.ask.text); await sleep(rand(3200, 4200)); }
    if (pre && !o.popup && !chat().busy) { await chat().herType(pre, { raw: true }); await sleep(1600); }
    // 邀请完她抬头看着你，等你点开（找不同的图里她自己会再看你一次）
    if (o.look && !o.popup) { stage()?.gaze?.('camera', { hold: 3400, blink: false }); await sleep(2600); }
    // 她正盯着你（meta 的遮挡卡、梗的阶梯）：等她看完再开局
    for (let k = 0; k < 40 && D.herStaring; k++) await sleep(500);
    D.gameOn = true;
    // 游戏里常驻的闲聊全停（游戏自己写好的台词照常）；完了恢复
    const Cg = chat(), chatWasG = Cg.chatterOn; Cg.chatterOn = false;
    if (o.popup) { audio()?.sfx?.('ping'); popupWatch(kind); }
    let r = null;
    // 没人玩也不能把故事卡住：超过上限就像点了「不玩了」一样收掉（她「……好吧」，看你一眼）
    const MAXG = { muto: 150000, focus: 180000, diff: 100000, bixian: 110000, hanky: 180000 };   // focus：3D 版限时 150 秒（2D 90）
    let seen = 0;
    const dog = setInterval(() => { if (!document.hidden) seen += 1000; if (seen > (MAXG[kind] || 120000) + 90000 && WW.games?.running === kind) WW.games.stop?.(); }, 1000);
    try { r = await G.start(kind, { name: st.name, place: st.place, popup: !!o.popup, introLabel: o.popup ? '你收到一个互动邀请' : undefined, introTimeout: 90000 }); } catch (e) { console.warn('game', kind, e); }
    clearInterval(dog);
    if (!Cg.chatterOn && !D.peakOn && !WW.climax?.running && !st.ended) Cg.chatterOn = chatWasG;
    if (r && r.reason === 'ignored' && o.popup && (r.detail?.where || r.where || 'intro') === 'intro') chat().later(rand(1500, 2500), () => say('小满', '弹窗自己没了'));
    D.gameOn = false; D.gameEndAt = vnow();
    if (o.popup && !st.said.popupAsk) {
      st.said.popupAsk = true; save();
      const B = D.data.beats?.popup || {};
      at(rand(3500, 5000), async () => {
        if (!say(B.ask?.user || '芝士焗饭', B.ask?.text || '主播刚才看啥呢')) return;
        await sleep(rand(2600, 3400));
        chat().herType(B.her || '嗯？我一直在写题啊', { raw: true });
      });
    }
    st.said['game:' + kind] = (r && r.result) || 'quit'; save();
    bus().emit('story:game', { kind, result: r && r.result });
    return r;
  }
  function playWhenWatching(kind, pre, o) { return untilWatching(() => runGame(kind, pre, o), 40, 3000); }
  // 弹窗出来了：弹幕先觉得怪（「我这没弹啊」）；她不知情，接着写；过两秒她从弹窗边上探出头，看着「开始」，看很久，缩回去接着写
  async function popupWatch(kind) {
    const B = D.data.beats?.popup || {};
    chat().later(rand(1400, 2200), () => sayLines(B[kind], [2400, 3200]));
    for (let i = 0; i < 24 && !document.querySelector('.wwg-intro'); i++) await sleep(250);
    await sleep(2400);
    const S = stage();
    if (!document.querySelector('.wwg-intro')) return;
    // 弹窗在直播画面里（左边），她在画面里转过来、凑近，隔着屏幕盯着弹窗里的「开始」：电脑和手机一样
    if (S?.glassLook) S.glassLook('.wwg-pop .wwg-btn', { ms: 7000, lean: true });
    else { S?.leanIn?.(true); S?.headTo?.('camera', { ms: 1600, hold: 6000 }); setTimeout(() => S?.leanIn?.(false), 6800); }
    chat().later(2600, () => sayLines(B.lean, [2200, 2800]));
  }

  // ---------- 第一段 ----------
  function platformIntro() {
    const U = ui(), B = D.data.beats || {};
    U.trend?.set?.(st.stage >= 4 && st.said.crowd ? 3 : 37, { instant: true });
    if (st.stage < 4) U.fraud?.set?.(B.fraud?.normal || '【反诈提醒】陌生来电请先沉默三秒，谨防AI换声诈骗');
  }
  async function openingBeats() {
    const C = chat(), H = D.data.her?.intro || {};
    if (!st.said.youth) { st.said.youth = true; save(); }
    if (st.stage !== 1 || st.said.zaima) return;
    if (!st.name) { await sleep(800); await askName(); }
    if (st.stage !== 1 || st.said.zaima) return;
    if (!st.said.hello && !kickN()) {
      st.said.hello = true; save();
      at(rand(1500, 2500), () => { if (st.said.zaima) return; stage()?.gaze?.('camera', { hold: 900 }); C.herType(pick(H.hello) || '欢迎呀'); });
      at(rand(7000, 8500), async () => {
        if (st.firstMsg || st.said.zaima) return;
        await C.herType(pick(H.first_q) || '第一次来吗？');
        if (!st.firstMsg && !st.said.zaima) { D.pendingAnswer = { key: 'first', until: now() + 30000 }; ui().chat?.setOptions?.(H.first_opts || ['第一次来', '来过']); }
      });
    }
    at(60000, zaimaLadder);
  }

  // 「在吗」逼问（§6.0）：不问就一级一级往上，最后把人踢出去、关掉网页。任何时候问了，一切立刻恢复正常。
  const Z = { on: false, lvl: -1, t: 0, last: 0, iv: null, timers: [], title: '', wall: null, ids: new Set() };
  const ZT = [0, 40, 90, 120, 145, 170];
  const zt = (i) => ZT[i];
  function isZaima(t) {
    const s = String(t || '').replace(/[\s~～!！。.,，…]/g, '');
    return /^(在吗|在嘛|在么|在麽|在不在|zaima)[?？]*$/i.test(s) || /^在[?？]+$/.test(s);
  }
  D.isZaima = isZaima;
  Object.defineProperty(D, 'zaimaOn', { get: () => !!Z.on, configurable: true });
  if (/[?&]dev\b/.test(location.search)) D.__z = { level: (n) => { Z.on = true; Z.lvl = n; zLevel(n); }, stop: () => zStop(), Z };
  function zaimaLadder() {
    if (Z.on || st.said.zaima || st.stage !== 1) return;
    Z.on = true; Z.t = 0; Z.last = now();
    Z.lvl = -1;
    Z.iv = setInterval(zTick, 250);
  }
  // 你在做该做的事（取名、正在打字）或者没在看页面的时候不往上走
  function zPaused() { return !!D.holdInt || replayOpen() || !!WW.games?.running || naming || document.hidden || !!WW.ui?.nick?.isOpen?.() || (D.inputValue && now() - (D.inputAt || 0) < 4000); }
  function zTick() {
    const n = now(), dt = n - Z.last; Z.last = n;
    if (!Z.on) return;
    if (!zPaused()) Z.t += Math.min(dt, 1000);
    while (Z.on && Z.lvl < 5 && Z.t / 1000 >= zt(Z.lvl + 1)) { Z.lvl++; zLevel(Z.lvl); }
  }
  function zLater(ms, fn) { Z.timers.push(setTimeout(() => { if (Z.on) fn(); }, ms)); }
  function zOpts() { if (Z.on && !st.said.zaima) ui().chat?.setOptions?.(['在吗']); }
  // 一局一个「口味」：刷屏的编排、弹窗的话、谁先开口都随机
  const ZV = {
    style: ['chat', 'danmaku', 'creep'][Math.floor(Math.random() * 3)],
    hue: ['#ffffff', '#ffffff', '#e8e8e8', '#ffd7d7', '#cfd8e3', '#fff3c4'],
  };
  function zText() {
    const r = Math.random(), nm = st.name || '新来的';
    if (r < 0.52) return '在吗';
    return pick(['在吗？', '在吗在吗', '在不在', '在嘛', '在吗。', '在吗……', '在？', '在吗在吗在吗', `@${nm} 在吗`, '在吗?', 'zaima', '在么']);
  }
  function zDm(dm, text, strong) {
    if (!dm?.push) return;
    const big = strong || Math.random() < 0.12;
    dm.push(text, { force: true, color: Math.random() < 0.8 ? '#ffffff' : pick(ZV.hue), size: big ? (Math.random() < 0.5 ? 'big' : 1.6) : (Math.random() < 0.25 ? 'small' : 'normal'), speed: big ? 0.6 + Math.random() * 0.15 : 0.75 + Math.random() * 0.1 });
  }
  function zLevel(n) {
    const B = D.data.beats?.zaima || {};
    bus().emit('story:zaimaLevel', { level: n });
    if (n === 0) {
      const p = B.poke || pick(B.pokes || []) || {};
      const pu = p.user || '芝士焗饭';
      if (!Z.ruled) { Z.ruled = true; mustSay(pu, p.text || '@{name} 进来先问在吗 这里的规矩w'); }
      // 他们是在把你推给它：同一个人紧跟着又催一句，急了一点
      if (!st.said.zEager) { st.said.zEager = true; save(); zLater(rand(1400, 2000), () => say(pu, B.eager || '快问呀 就一句')); }
      zLater(900, zOpts);
    } else if (n === 1) {
      zLater(rand(9000, 12000), () => zEmote('cry'));
      const L1 = B.level1 || [{ user: '芝士焗饭', text: '@{name} 问一句在吗就行' }, { user: '夜航', text: '嗯' }];
      if (L1[0]) mustSay(L1[0].user, L1[0].text);
      sayLines(L1.slice(1), [1800, 3200]);
      zLater(6000, zOpts);
    } else if (n === 2) zFlood();
    else if (n === 3) zTips();
    else if (n === 4) zStare();
    else if (n === 5) { zEmote('slack'); zLater(1800, () => zKick()); }
  }
  function zEmote(k) {
    const src = `./img/collage/emote_mouth_${k}.png`;
    probeImg(src).then((ok) => { if (ok && Z.on && !st.said.zaima) chat().show('在吗', '', { kind: 'photo', src, caption: '', avatar: 'zaima', now: true }); });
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
      const b = VBAND[st.stage] || [3, 30], top = b[1] + (Z.on ? 16 : 0) + (D.memeMob ? 30 : 0);
      n = Math.max(b[0], Math.min(top, Math.round(+n || 0)));
      const cur = D.viewN || D.headCount || 5;
      ms = Math.max(ms || 0, Math.min(12000, 800 + Math.abs(n - cur) * 380));   // 一个一个地变，不跳
    }
    D.viewN = n;
    const V = ui().viewers;
    // 只走一个入口（setCount 自己会更新画面右上角）：另外两个同时立刻写，会和动画来回闪
    if (V?.setCount) V.setCount(n, { ms }); else { ui().live?.setCount?.(n); V?.setHeadCount?.(n); }
  }
  // 第 2 级：所有人都在发「在吗」，越来越密，最后整屏；然后一下全停
  function zFlood() {
    const C = chat(), U = ui(), dm = U.live?.danmaku;
    C.chatterOn = false;
    stage()?.typing?.(false);
    stage()?.headTo?.('desk', { ms: 1400, hold: -1 });
    zLater(1600, () => stage()?.freeze?.());
    Z.title = Z.title || document.title; document.title = '在吗';
    const regs = REGULARS.filter((r) => !C.silent.has(r));
    // 三种编排：chat 聊天先刷、弹幕后到；danmaku 弹幕先铺满、聊天跟上；creep 一个个进来、每人只说一次，越进越多，最后一起
    const style = ZV.style;
    const until = 12500 + (style === 'creep' ? 4000 : 0);
    C.burstUntil = Date.now() + until + 4000;
    let t = 0, gap = style === 'creep' ? 1800 : style === 'danmaku' ? 1200 : 1500, cnt = D.headCount || 5;
    const dmFrom = style === 'danmaku' ? 0 : style === 'creep' ? until * 0.55 : 2200;
    const chatFrom = style === 'danmaku' ? 2600 : 0;
    while (t < until) {
      const tt = t;
      zLater(tt, () => {
        const text = zText();
        if (tt >= chatFrom) {
          if (false) { void regs; }                     // 常驻自己从不打「在吗」（谁真心问就选中谁）：刷屏的全是游客
          else {
            const id = crowdId();
            if (!Z.ids.has(id) && Z.ids.size < 40) { Z.ids.add(id); if (style === 'creep' || Math.random() < 0.5) U.chat?.join?.(id); }
            if (U.chat?.crowd) U.chat.crowd(id, text); else C.show(id, text, { avatar: 'default' });
          }
        }
        if (tt >= dmFrom) { zDm(dm, zText()); if (style === 'danmaku' && Math.random() < 0.5) zDm(dm, zText()); }
        if (Math.random() < (style === 'creep' ? 0.9 : 0.6)) { cnt += 1 + Math.floor(tt / (style === 'creep' ? 1800 : 2500)); setViewers(cnt, 300); }
      });
      t += gap; gap = Math.max(style === 'creep' ? 450 : 320, gap * (style === 'creep' ? 0.9 : 0.86));
    }
    // 最后整屏：有时一模一样的一行，有时中途换成叫他的名字
    const fl = audio()?.flood?.({ ms: until }); Z.flood = fl;
    const wallText = Math.random() < 0.6 ? '在吗' : pick(['在吗在吗在吗', '在吗？']);
    zLater(until - 2600, () => {
      Z.wall = dm?.wall?.(wallText, { ms: 2600 }) || null;
      if (Math.random() < 0.4) zLater(1300, () => Z.wall?.set?.(`${st.name || '新来的'} 在吗`));
    });
    // 最后两秒半聊天区也刷满：三十来条「在吗」挤在一起，一屏全是（之前只有十几条，看起来还是在聊天）
    for (let i = 0, tt = until - 2600; i < 32; i++, tt += 55 + Math.random() * 40) {
      zLater(tt, () => { const id = crowdId(); if (U.chat?.crowd) U.chat.crowd(id, zText()); else C.show(id, zText(), { avatar: 'default' }); });
    }
    zLater(until, () => { Z.wall?.stop?.(); Z.wall = null; dm?.clear?.(0); try { fl?.stop?.('cut'); } catch (e) { /* ignore */ } Z.flood = null; });
    zLater(until + 3300, () => { mustSay('芝士焗饭', D.data.beats?.zaima?.after_flood || '@{name} 就一句 问啊'); zOpts(); });
  }
  // 第 3 级：平台弹窗。一张一张叠上来，不替换上一张（平台的 sys.tip 只留一张，像普通提示），一张比一张短、来得一张比一张快，
  // 每张同一帧一声提示音。× 只关掉那一张，下一张照样来。卡片不挡弹幕输入框。刷到第 4 级还开着，问了或被踢才一起收掉
  const ZTIPS_SETS = [
    [{ title: '自习室公约', text: '进入直播间请先打招呼 · 保持安静 · 别刷屏 · 中途不要离开' }, { title: '提示', text: '请回复：在吗' }, { title: '系统消息', text: '主播正在等你的回复' }, { title: '提示', text: '在吗' }, { title: '在吗', text: '在吗' }, { title: '', text: '在吗' }],
    [{ title: '温馨提示', text: '新进直播间的同学，请先和主播打个招呼' }, { title: '系统消息', text: '主播正在等你的回复' }, { title: '系统消息', text: '你还没有打招呼' }, { title: '在吗', text: '在吗' }, { title: '在吗', text: '在吗' }, { title: '', text: '在吗' }],
    [{ title: '直播间规则', text: '第一条：进来先问「在吗」' }, { title: '提示', text: '你还没有打招呼' }, { title: '提示', text: '请回复：在吗' }, { title: '', text: '在吗' }, { title: '', text: '在吗' }, { title: '', text: '在' }],
  ];
  const ZTIPS = ZTIPS_SETS[Math.floor(Math.random() * ZTIPS_SETS.length)];
  const ZTIP_AT = [0, 7000, 12500, 16500, 19500, 21800];
  Z.cards = [];
  function zTipCard(o) {
    const _ = ui()._ || {}, d = document, n = Z.cards.length;
    const card = d.createElement('div');
    card.className = 'sys-tip z-tip'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', o.title || '系统消息');
    const h = d.createElement('div'); h.className = 'st-h';
    const m = ui().mascot?.el?.(42); if (m) h.append(m);
    const b = d.createElement('b'); b.textContent = o.title || '系统消息'; h.append(b);
    const x = d.createElement('button'); x.className = 'icon-btn st-x'; x.type = 'button'; x.setAttribute('aria-label', '关闭'); x.title = '关闭';
    x.innerHTML = _.icon ? _.icon('close') : '×'; h.append(x);
    const t = d.createElement('p'); t.className = 'st-t'; t.textContent = o.text || '';
    const row = d.createElement('div'); row.className = 'st-a';
    const btn = d.createElement('button'); btn.className = 'btn btn-primary'; btn.type = 'button'; btn.textContent = '在吗'; row.append(btn);
    card.append(h, t, row);
    const kill = () => { card.remove(); Z.cards = Z.cards.filter((c) => c !== card); };
    x.addEventListener('click', kill);
    btn.addEventListener('click', () => { kill(); playerSays('在吗'); });
    // 叠法：一张压一张往左错开，像真的弹了一堆；手机上从顶上往下叠
    const narrow = window.innerWidth <= 760;
    card.style.cssText = narrow ? `top:${64 + n * 12}px;bottom:auto;right:12px;z-index:${97 + n}`
      : `right:${20 + n * 30}px;bottom:calc(${20 + n * 6}px + var(--notice-h));z-index:${97 + n}`;   // 往左错开为主、只往上一点：不碰输入框
    d.body.append(card); Z.cards.push(card);
    const inp = d.querySelector('#chat input, #chat textarea');
    if (inp) {
      const a = inp.getBoundingClientRect(), r = card.getBoundingClientRect();
      if (a.width > 0 && !(r.right < a.left - 8 || r.left > a.right + 8 || r.bottom < a.top - 8 || r.top > a.bottom + 8)) {
        const col = d.querySelector('.chat-col');
        if (!narrow && col) card.style.right = Math.max(12, window.innerWidth - col.getBoundingClientRect().left + 16 + n * 30) + 'px';
        else { card.style.bottom = 'auto'; card.style.top = (64 + n * 12) + 'px'; }
      }
    }
    try { audio()?.sfx?.('ping', { gain: -2 + Math.min(4, n) }); } catch (e) { /* ignore */ }
    bus().emit('ui:stimulus', { kind: 'tip' }); bus().emit('ui:sys', { type: 'tip', show: true, title: o.title || '' });
  }
  function zTipsClear() { for (const c of Z.cards) c.remove(); Z.cards = []; }
  async function zTips() {
    if (!Z.on) return;
    await handsFree('popup'); if (!Z.on) return;
    ZTIPS.forEach((o, i) => zLater(ZTIP_AT[i] || i * 4000, () => { if (Z.lvl < 5) zTipCard(o); }));
  }
  // 第 4 级：她抬头直视镜头，眼睛跟着鼠标；弹幕冻住；闪两帧黑眼睛；她反过来问你「在吗」
  async function zStare() {
    const S = stage(), U = ui(), C = chat(), dm = U.live?.danmaku;
    S?.recover?.();
    await sleep(60);
    await cutTo('camera', { hold: -1 });
    if (!Z.on) return;
    S?.freezeBody?.(14000, { glance: false });
    let zw = null;
    zLater(0, () => { zw = dm?.wall ? dm.wall('在吗', { ms: 12000 }) : null; if (!zw) for (let i = 0; i < 5; i++) zLater(i * 300, () => dm?.push?.('在吗', { force: true, speed: 0.8 })); });
    zLater(2600, () => { zw?.stop?.(); dm?.freeze?.(); });
    U.chat?.typing?.(true);
    await sleep(2400); if (!Z.on) return;
    // 不闪图（v5-rethink：跳脸只留三次）：音乐跳一下针，房间的底噪一下子没了，两秒
    audio()?.music?.distort?.('skip', { back: 0.42 }); await sleep(150);
    { const tk = hushOn(); await sleep(2000); hushOff(tk); }
    await sleep(300); if (!Z.on) return;
    if (WW.voice?.line) WW.voice.line('zaima', { close: true }); else voice('zaima_close', { close: true });   // 「{名字}……你在吗？」贴着耳朵；没合成好是预录的「在吗……你还在吗？」
    zLater(2600, () => { mustSay('芝士焗饭', D.data.beats?.zaima?.asked || '她问你在吗'); zLater(1500, () => say('芝士焗饭', '快回')); zOpts(); });
  }
  // 第 5 级：移出直播间，关掉网页（关不掉就跳成空白页）。只记被踢的次数。
  async function zKick(o = {}) {
    const U = ui(), S = stage(), C = chat();
    if (o.meme || o.bye) { if (D.kicking && !o.bye) return; D.kicking = true; Z.on = false; }
    const live = () => !!(o.meme || o.bye) || Z.on;
    st.kicked = (st.kicked || 0) + 1; save();
    U.chat?.typing?.(false);
    U.sys?.tip?.close?.(); zTipsClear();
    C.system(`${st.name || '你'} 已被移出直播间（原因：未遵守自习室规则）`);
    U.chat?.setInput?.({ enabled: false, placeholder: '你已被移出直播间' });
    await sleep(1700); if (!live()) return;
    S?.freeze?.();
    try { audio()?.music?.stop?.(); audio()?.ambience?.(false); } catch (e) { /* ignore */ }
    audio()?.cut?.('silence'); U.blackout?.(true, { text: '你已被移出直播间', delay: 500 });
    await sleep(3000); if (!live()) return;
    // 关掉之前一帧：那句「你已被移出直播间」被一道红铅笔划掉（她的笔，不是平台的），同一帧一声笔划纸。声音走 fx，不吃静音
    const strike = kickStrike();
    try { audio()?.sfx?.('pencil_glide', { gain: 3, rate: 0.82, bus: 'fx' }); } catch (e) { /* ignore */ }
    await sleep(1300); if (!live()) return;
    Z.on = false; clearInterval(Z.iv);
    bus().emit('story:kicked', { n: st.kicked, why: o.bye ? 'bye' : o.meme ? 'meme' : 'zaima' });
    try { window.close(); } catch (e) { /* ignore */ }
    // 关不掉（浏览器只让脚本关它自己开的窗口）：留在这一页的结束画面——黑屏、划掉的那句话、底下一个小小的「重新进入」。不跳空白页
    await sleep(900);
    if (strike?.isConnected) {
      const re = document.createElement('button');
      re.type = 'button'; re.className = 'bo-re'; re.textContent = '重新进入';
      re.style.cssText = 'position:absolute;left:50%;top:calc(50% + 58px);transform:translateX(-50%);background:none;border:0;color:#5b6068;font:500 14px/1.6 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:.08em;cursor:pointer;opacity:0;transition:opacity 2.4s';
      re.addEventListener('click', () => location.reload());
      document.getElementById('blackout')?.append(re);
      document.documentElement.style.cursor = '';
      document.getElementById('blackout').style.cursor = 'default';
      root.setTimeout(() => { re.style.opacity = '1'; }, 2600);
    }
  }
  // 红铅笔的一道（手画的：两笔，有点抖，压在字上，第二笔短一点回勾）。返回那层 svg
  function kickStrike() {
    const t = document.querySelector('#blackout .bo-t'), bo = document.getElementById('blackout');
    if (!t || !bo || bo.hidden) return null;
    const r = t.getBoundingClientRect(), br = bo.getBoundingClientRect();
    const w = Math.max(120, r.width + 26), hgt = Math.max(30, r.height);
    const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    sv.setAttribute('viewBox', `0 0 ${w} ${hgt}`); sv.setAttribute('aria-hidden', 'true');
    sv.style.cssText = `position:absolute;left:${r.left - br.left - 13}px;top:${r.top - br.top}px;width:${w}px;height:${hgt}px;pointer-events:none;overflow:visible`;
    const y = hgt * 0.54, j = () => (Math.random() - 0.5) * 2.2;
    const line = (pts, wd, dur, delay) => {
      const pa = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pa.setAttribute('d', 'M' + pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L'));
      pa.setAttribute('fill', 'none'); pa.setAttribute('stroke', '#b3121c'); pa.setAttribute('stroke-width', wd);
      pa.setAttribute('stroke-linecap', 'round'); pa.setAttribute('stroke-linejoin', 'round'); pa.setAttribute('opacity', '.9');
      sv.append(pa);
      const L = pa.getTotalLength?.() || w * 1.2;
      pa.style.strokeDasharray = L; pa.style.strokeDashoffset = L;
      pa.animate?.([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur, delay, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'forwards' });
      if (!pa.animate) pa.style.strokeDashoffset = 0;
    };
    const n = 14, A = [], B2 = [];
    for (let i = 0; i <= n; i++) A.push([w * (i / n), y - 3 + (i / n) * 5 + j()]);
    for (let i = 0; i <= 8; i++) B2.push([w * (0.92 - i * 0.1), y + 4 - (i / 8) * 3 + j()]);
    line(A, 3.2, 300, 0); line(B2, 2.4, 200, 330);
    bo.append(sv);
    return sv;
  }
  // 被踢过再进来：聊天记录里已经是几百条「在吗」，她一进来就看着镜头
  // 被踢过又回来（这一局是新的）：她看着你 4 秒，不出声
  function kickedStare() { if (!watching()) return; stage()?.gaze?.('camera', { hold: 4000, blink: false }); }
  function playerSays(text) { bus().emit('chat:send', { text, option: true }); }
  function zStop() {
    Z.on = false; clearInterval(Z.iv);
    for (const t of Z.timers) clearTimeout(t); Z.timers = [];
    Z.wall?.stop?.(); Z.wall = null;
    try { Z.flood?.stop?.('cut'); } catch (e) { /* ignore */ } Z.flood = null;
    const U = ui();
    U.live?.danmaku?.clear?.(150); U.sys?.tip?.close?.(); zTipsClear(); U.chat?.typing?.(false); U.chat?.setOptions?.(null);
    if (Z.title) { document.title = Z.title; Z.title = ''; }
    const S = stage(); S?.unfreezeBody?.(); S?.recover?.(); S?.scareFace?.(null); S?.headTo?.(null);
    chat().chatterOn = true;
    if (D.viewN && D.viewN !== (D.headCount || 5)) { D.viewN = 0; setViewers(D.headCount || 5, 0); }
  }
  // 问了：刷屏停、弹窗收、她打「我在」，直视你两秒
  async function zaimaResolve() {
    const kicked = kickN() > 0;
    const wasFlood = Z.lvl >= 2;
    st.said.zaima = true; save();
    zStop();
    D.pendingAnswer = null;
    const C = chat(), B = D.data.beats?.zaima || {};
    await sleep(rand(900, 1500));
    await C.herType(B.her || '我在', { raw: true, force: true, glance: false });
    stage()?.gaze?.('camera', { hold: 6000, blink: false });
    bus().emit('story:zaima', { kicked, flood: wasFlood });
    if (kicked) { await sleep(2400); if (micOn()) voice('zaima_back', { close: true }); else C.herType('你回来了', { raw: true }); }
    C.later(rand(2600, 3600), () => sayLines(B.after, [1400, 2400]));
    afterZaima(false);
  }
  function zaimaWrong(text) {
    const C = chat();
    if (/^我在/.test(String(text).trim())) { C.later(rand(2600, 4000), () => say('芝士焗饭', '？')); return; }
    if (Z.lvl >= 2) {
      C.later(rand(1700, 2400), () => ui().chat?.crowd?.(crowdId(), '不是这个'));
      C.later(rand(2800, 3600), () => ui().chat?.crowd?.(crowdId(), '在吗'));
      return;
    }
    C.later(rand(2600, 4200), () => say(C.silent.has('小满') ? '芝士焗饭' : pick(['芝士焗饭', '小满']), '先问在吗'));
    zOpts();
  }

  // 问过「在吗」以后：拍一拍、卡住（眼睛还跟着你）、三把火、问你在哪、麦克风、鸡叫
  function afterZaima(resume) {
    if (resume && st.said.chicken) { at(3000, () => enter(2)); return; }
    chain(1, [
      { ms: resume ? 2500 : 7000, key: 'pat', fn: patBeat },
      { ms: 9000, key: 'askStudy', fn: askStudy },
      { ms: 7000, key: 'penDrop', fn: () => untilWatching(penDropBeat) },
      { ms: 7000, key: 'handTip', fn: () => { if (!chat().silent.has('芝士焗饭')) say('芝士焗饭', D.data.beats?.hand_tip || '新来的可以切手部机位看她写题w'); } },
      { ms: 18000, key: 'askPlace', fn: askPlace },
      { breathe: [26000, 63000] },
      // 卡住：小异常（R6），只有芝士焗饭一句「卡了？」，不停弹幕、不停音乐
      { ms: 4000, key: 'freeze', fn: () => untilWatching(freezeBeat) },
      { breathe: [29000, 70000] },
      { ms: 4000, key: 'mic', fn: () => new Promise((r) => { whenAudio(async () => { await micAccident(); r(); }); at(40000, r); }) },
      { breathe: [24000, 63000] },
      { ms: 2000, key: 'chicken', fn: async () => { await sinceEntered(180000); await untilWatching(chickenBeat, 60, 2500); bumpViewers(3); } },
      // 鸡叫之后不留长平静：故事接着走（长平静在第三段专注力之后）
      { breathe: [14000, 42000] },
      { ms: 2000, fn: () => enter(2) },
    ]);
  }
  // 进门至少多久以后（一次直播里算；回来的人不算）
  function sinceEntered(ms) {
    return new Promise((res) => { const left = (st.visits > 1 ? 0 : (D.enteredAt || vnow()) + ms * DEVK - vnow()); if (left <= 0) res(); else at(left / DEVK, res); });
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
  function matchHandActionRequest(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    if (/喝水|喝口|喝茶|喝可可|喝热可可|端杯子/.test(t)) return 'sip';
    if (/继续写|写题|做题|写字|算题|学习|好好写/.test(t)) return 'write_fast';
    if (/比心|小心心|爱心/.test(t)) return 'finger_heart';
    if (/伸懒腰|懒腰|活动一下|放松/.test(t)) return 'stretch';
    if (/挥手|招手|打个招呼/.test(t)) return 'wave_small';
    if (/翻页|下一页/.test(t)) return 'page_turn';
    if (/揉眼|揉揉眼/.test(t)) return 'rub_eyes';
    return null;
  }
  const PROVOKE_DROP_RX = /(再掉|弄掉|推倒|碰翻|打翻|摔).*(笔|笔筒)|(笔|笔筒).*(再掉|掉一下|弄掉|推倒|碰翻)/;

  async function eggWindowBeat() {
    if (st.said.penDrop || D._penDropRunning || D.eggWindow?.done) return;
    const C = chat();
    let resolveEgg = null;
    const eggP = new Promise((r) => { resolveEgg = r; });
    D.eggWindow = {
      active: true,
      done: false,
      onActionCompleted(motionCode) {
        if (!this.active) return;
        this.active = false;
        this.done = true;
        setTimeout(() => { if (resolveEgg) resolveEgg(motionCode || 'done'); }, 2800);
      },
    };
    if (!C.silent.has('芝士焗饭')) {
      say('芝士焗饭', '写一晚上了 新来的在公屏点个舞或者动作让她活动下筋骨呗w');
    }
    const waitMs = D.eggWindowMs != null ? D.eggWindowMs : Math.round(18000 * DEVK);
    await Promise.race([eggP, sleep(waitMs)]);
    if (D.eggWindow) {
      D.eggWindow.active = false;
      D.eggWindow.done = true;
    }
  }
  D.eggWindowBeat = eggWindowBeat;

  async function penDropBeat(preClip = null) {
    if (D.eggWindow) D.eggWindow.active = false;
    if (st.said.penDrop || D._penDropRunning) return;
    D._penDropRunning = true;
    st.said.penDrop = true; save();
    const S = stage(), C = chat(), U = ui();
    try {
      if (preClip && S?.play) {
        await Promise.race([S.play(preClip, { now: true, force: true }), sleep(4800)]);
      }
      // Settles back and accidentally bumps over the entire pen holder!
      let resolveCatch = null;
      const caughtP = new Promise((r) => { resolveCatch = r; });
      WW.crossPen?.configure?.({
        mode: 'act1',
        allowPortal: false,
        onCatch: () => { if (resolveCatch) resolveCatch('caught'); },
      });
      if (S?.play) {
        await Promise.race([
          S.play('act1_return_knock_holder_spill', { now: true, force: true }),
          new Promise((r) => _st(r, 22000)),
        ]);
      }
      if (WW.crossPen && !WW.crossPen.active) {
        S?.penHolder?.setHeroOffscreen?.(true);
        WW.crossPen.spawn({ mode: 'act1', allowPortal: false });
      }
      if (!C.silent.has('芝士焗饭')) say('芝士焗饭', '笔筒翻了 掉到最底下了w');
      await C.herType('呀，圆珠笔滚下去了', { raw: true, force: true });
      S?.play?.('hold_hands_out_wait_and_catch', { now: true, force: true, ms: 12500 });
      await sleep(700);
      await C.herType('能帮我递一下嘛', { raw: true, force: true, glance: false });

      const politeMs = D.penDropPoliteMs || Math.round((D.penDropTimeoutMs || 10000) * 0.55);
      let explicitRefuseResolve = null;
      const refuseP = new Promise((r) => { explicitRefuseResolve = r; });
      const offRefuse = bus().on('chat:send', ({ text }) => {
        if (/不捡|不给|不递|自己捡|不要|才不|滚/.test(String(text || ''))) {
          if (explicitRefuseResolve) explicitRefuseResolve('refused');
        }
      });

      let outcome = await Promise.race([
        caughtP,
        refuseP,
        sleep(politeMs).then(() => 'stalled'),
      ]);
      try { offRefuse?.(); } catch (e) { /* ignore */ }

      let escalatedIbCrawl = false;
      if (outcome !== 'caught') {
        // Beat 5 Refusal / Stall -> Stage 1 Flagship D09 Ib Blackout Screen-Crawl Demand!
        escalatedIbCrawl = true;
        if (S?.playIbCrawlDemand) {
          S.playIbCrawlDemand({ holdEnd: true });
        } else {
          await Promise.race([S?.play?.('uncaught_pen_fade_to_blackout', { now: true, force: true }) || sleep(2600), sleep(2800)]);
        }
        const crawlWaitMs = D.penDropCrawlWaitMs || Math.max(3200, (D.penDropTimeoutMs || 10000) - politeMs);
        outcome = await Promise.race([
          caughtP,
          sleep(crawlWaitMs).then(() => 'timeout'),
        ]);
        try { S?.setIbCrawlMode?.(false); } catch (e) { /* ignore */ }
      }
      WW.crossPen?.configure?.({ onCatch: null });

      if (outcome === 'caught') {
        st.penCaughtAct1 = true;
        if (escalatedIbCrawl) {
          const pickP = S?.play?.('patronizing_retrieve_pen', { now: true, force: true, clearIbHold: true }) || sleep(4200);
          await sleep(1600);
          await C.herType('乖，谢谢你呀', { raw: true, force: true, glance: false });
          await Promise.race([pickP, sleep(4400)]);
        } else {
          const pickP = S?.play?.('upright_holder_pick_one_by_one', { now: true, force: true }) || sleep(9600);
          await sleep(1400);
          await C.herType('接住啦，谢谢你呀', { raw: true, force: true, glance: false });
          if (!C.silent.has('芝士焗饭')) C.later(1100, () => say('芝士焗饭', '居然真递回去了ww'));
          await Promise.race([pickP, sleep(9800)]);
        }
      } else {
        st.penCaughtAct1 = false;
        // 6s dead-silent blackout -> pens neatly upright & writing Problem 17
        const tk = hushOn();
        U.blackout?.(true);
        WW.crossPen?.hide?.();
        S?.penHolder?.reset?.();
        S?.recover?.();
        S?.play?.('write', { now: true, force: true });
        await new Promise((r) => _st(r, Math.round(6000 * DEVK)));
        U.blackout?.(false);
        hushOff(tk);
        if (!C.silent.has('27')) C.later(1600, () => say('27', '。'));
      }
      st.beat5_completed = true;
      WW.runState?.patch?.({ beat5_completed: true, penCaughtAct1: !!st.penCaughtAct1 });
      save();
      bus().emit('story:beat5_completed', { caught: !!st.penCaughtAct1 });
    } finally {
      D._penDropRunning = false;
    }
  }

  // ---------- Act 2 Beat 1 & Beat 3: Neck Snap While Writing + 27 Live Desync Snapshot ----------
  async function neckSnapBeat() {
    if (st.said.neckSnap) return;
    st.said.neckSnap = true; save();
    const S = stage(), C = chat();
    await Promise.race([S?.play?.('neck_snap_hand_keeps_writing', { now: true, force: true }) || sleep(2200), sleep(2500)]);
    if (!C.silent.has('芝士焗饭')) C.later(1200, () => say('芝士焗饭', '刚才她脖子是不是歪了一下?'));
    if (!C.silent.has('夜航')) C.later(2900, () => say('夜航', '嗯'));
  }

  async function dm27DesyncBeat() {
    if (st.said.dm27Desync) return;
    st.said.dm27Desync = true; save();
    const S = stage(), U = ui();
    // Ensure live stage is bowed writing while snapshot captures same-lighting mug-hold camera stare!
    S?.play?.('write', { now: true, force: true });
    await sleep(300);
    let snap = null;
    try { snap = S?.desyncSnapshot?.({ width: 480, height: 270 }); } catch (e) { snap = null; }
    U.dm?.show?.('27', '你那边她也在低头写字吗', {
      img: snap || undefined,
      ms: 12500,
      reply: true,
      onReply: () => { setTimeout(() => U.dm?.show?.('27', '。', { ms: 5500 }), 900); },
    });
    await sleep(3800);
    U.dm?.show?.('27', '。', { ms: 5500 });
  }

  // 第一个异常：身体卡住，眼睛还在跟着你的鼠标；半秒黑帧
  async function freezeBeat() {
    if (st.said.freeze) return; st.said.freeze = true; save();
    const S = stage(), L = ui().live;
    const lines = D.data.beats?.freeze || [];
    const hold = S?.freezeBody?.(9500) || sleep(9500);
    void lines; seatCheck(2400);
    await hold;
    for (let k = 0; k < 120 && !playerSeen(); k++) await sleep(500);   // 黑那一下要落在你看得见的时候
    const seen0 = playerSeen();
    audio()?.glitch?.('hiccup', 120);
    if (!WW.safeMode) { const tk = hushOn(); await blackFrame(700); hushOff(tk); } else { S?.glitch?.('hiccup', 700); audio()?.glitch?.('hiccup', 700); }
    // 黑屏是一面镜子（§4 伏笔①）：只有你真看见了那一下黑，才有人提
    const t = seen0 && playerSeen() ? sayLines(D.data.beats?.freeze_after || [], [2600, 3600]) : 1200;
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
  function askPlace() {
    if (st.said.askPlace || chat().silent.has('小满')) return;
    st.said.askPlace = true; save();
    const q = D.data.beats?.place_q || { user: '小满', text: '@{name} 宿舍还是家里', opts: ['宿舍', '家里', '别的地方'] };
    say(q.user, q.text);
    D.pendingAnswer = { key: 'place', until: now() + 40000 };
    setTimeout(() => ui().chat?.setOptions?.(q.opts), 900);
  }
  // 鸡叫（§6.1）：她拿起手机刷 → 投屏给大家看 → 停在一个视频上 → 好笑 → 再放一遍，声音坏掉 → 手机掉了、投屏断开
  // → 她慢慢抬头看你，眼睛全黑 → 她发的图碎掉被删。每一步都留够时间（用户：还没熟悉就鸡叫了、没有刷手机、没有手机视角）
  async function ensurePhonecast() {
    if (!WW.phonecast) { if (!D._pcP) D._pcP = loadScript('./js/phonecast.js'); await D._pcP; }
    return WW.phonecast || null;
  }
  async function chickenBeat() {
    if (st.said.chicken) return;
    const C = chat(); C.chatterOn = false;                       // 这一段只有看手机的人在说话
    try { await chickenRun(); } finally { C.chatterOn = true; }
  }
  async function chickenRun() {
    st.said.chicken = true; save();
    try { WW.fx?.preload?.([CHICK_HIT, CHICK_EYE, './img/photo/chicken_hen.jpg']); audio()?.preload?.(['scream_hit', 'scream_tail']); } catch (e) { /* ignore */ }
    const S = stage(), C = chat(), A = audio(), U = ui(), B = D.data.beats?.chicken || {};
    const dm = U.live?.danmaku, SP = S?.phone, PC = await ensurePhonecast();
    const feed = B.feed || [];
    let vIdx = feed.findIndex((x) => x.target);
    if (vIdx < 0) { for (let k = feed.length - 1; k >= 0; k--) if (feed[k]?.video) { vIdx = k; break; } }
    vIdx = Math.max(0, vIdx);
    try { WW.fx?.preload?.(feed.map((x) => x.img).filter(Boolean)); } catch (e) { /* ignore */ }
    // 1 拿起手机。先不说话，弹幕先发现
    if (SP?.pickUp) await SP.pickUp({ ms: 1900 }); else { S?.play?.('look_phone', { now: true }); S?.phoneLight?.(); await sleep(1800); }
    let scroll = SP?.scroll ? SP.scroll({ ms: 95000, auto: !SP.flick }) : null;
    say(B.notice?.user || '芝士焗饭', B.notice?.text || '主播开始摸鱼了w');
    await sleep(4200);
    await C.herType(B.share || '等下刷到个好笑的', { raw: true });
    await sleep(1600);
    // 2 投屏（第 1 张：同人图）
    PC?.open?.({ items: feed, title: B.cast_title || '寞寞的手机' });
    if (B.cast) chat().later(1400, () => say(B.cast.user, B.cast.text));
    if (feed[0]?.react) chat().later(2100, () => (feed[0].react.user === 'her' ? C.herType(feed[0].react.text, { raw: true }) : say(feed[0].react.user, feed[0].react.text)));
    await sleep(feed[0]?.stay || 2800);
    // 3 刷：静态图滑走；遇到第 3 张「在这个小镇上」停顿点开播放，播完插播手碰键盘打字发「扎啤吧这个视频」，再继续往下刷
    for (let i = 1; i <= vIdx; i++) {
      if (SP?.flick) SP.flick(); else if (!SP?.scroll) S?.play?.('look_phone', { now: true });
      PC?.at?.(i);
      const it = feed[i] || {};
      if (i < vIdx && it.tapPlay && it.mp4 && PC?.playClip) {
        await sleep(850);
        scroll?.stop?.(); SP?.watch?.({ ms: (it.stay || 19900) + 1200 });
        S?.phoneLight?.();
        if (it.react) chat().later(Math.max(2500, (it.stay || 19900) - 2400), () => (it.react.user === 'her' ? C.herType(it.react.text, { raw: true }) : say(it.react.user, it.react.text)));
        await PC.playClip({ ms: it.stay || 19900 });
        await sleep(400);
        if (it.afterType) {
          await C.herType(it.afterType, { raw: true, typingMs: 2400 });
          await sleep(650);
        }
        scroll = SP?.scroll ? SP.scroll({ ms: 60000, auto: !SP.flick }) : null;
        continue;
      }
      if (it.react) chat().later(rand(1600, 2600), () => (it.react.user === 'her' ? C.herType(it.react.text, { raw: true }) : say(it.react.user, it.react.text)));
      await sleep(i === vIdx ? 1100 : (it.stay || rand(2400, 3100)));
    }
    // 4 停在第 7 张「树上尖叫鸡互动视频（第二遍有彩蛋）」上
    scroll?.stop?.(); SP?.watch?.({ ms: 30000 });
    await C.herType(B.stop || '就这个', { raw: true });
    await sleep(1400);
    S?.expression?.('happy', 0.25, 400);
    S?.phoneLight?.();
    const h1 = A?.chicken?.({ broken: false });
    PC?.play?.({ ms: 5400 });
    await Promise.race([h1?.burst || sleep(2400), sleep(4200)]);
    for (let i = 0; i < 6; i++) setTimeout(() => dm?.push?.(pick(['哈哈哈哈哈哈', '哈哈哈哈', '笑死', '哈哈哈哈哈哈哈'])), i * 400);
    sayLines(B.react1, [1600, 2300]);
    await Promise.race([h1?.ended || sleep(2800), sleep(4600)]);
    PC?.pause?.();
    await sleep(700);
    const src = feed[vIdx]?.img || './img/photo/chicken_hen.jpg';
    const id = await C.herType(B.her_post || '笑死', { raw: true, extra: { kind: 'photo', src, caption: B.her_post || '笑死' } });
    await sleep(2200);
    await peak(async () => {
      // 5 第二遍：零过渡！正常鸡叫到 1.18 秒毫无征兆直接变成尖锐女声尖叫并瞬间全屏闪图突脸
      await C.herType(B.replay || '再听一遍', { raw: true });
      await sleep(600);
      S?.phoneLight?.();
      const h2 = A?.chicken?.({ broken: true });
      PC?.at?.(vIdx); PC?.play?.({ ms: 1500, broken: true, scale: 1.65, zoomTo: feed[vIdx]?.zoom || [0.53, 0.13] });
      setTimeout(() => { try { S?.expression?.('neutral', 0, 180); S?.headTo?.('camera', { ms: 420, hold: 16000, blink: false }); } catch (e) { /* ignore */ } }, 980);
      await Promise.race([h2?.burst || sleep(1340), sleep(1950)]);
      PC?.burst?.();
      // 尖叫那一下：整个直播画面硬切成那张铅笔画（一只真的眼睛），声音同一帧；画面后面她已经抬着头看你（切回来时不转头）
      S?.headTo?.('camera', { ms: 0, snap: true, hold: 16000 });
      const hitMs = 860;
      screamHit(hitMs);
      // 尖叫那一下她手一抖，手机 0.25 秒后砸到桌上，正好对上声音里那一下（cut）
      if (SP?.drop && SP.holding) { await sleep(200); SP.drop({ still: true }); } else { await Promise.race([h2?.cut || sleep(500), sleep(1500)]); A?.sfx?.('phone_drop'); }
      const dropP = PC?.drop?.({ hold: 3200 });
      await sleep(hitMs + 1300);
      // 6 画面回来：她看着你，十几秒不动。弹幕在她看着你的时候才一句一句开口（v5-plan-final §6.1），没人解释
      const t2 = sayLines(B.react2, [2600, 3400]);
      await sleep(2900);
      // 黑眼睛在这里显得好笑：不用。她只是看着你；那声人的尖叫的尾巴，又从你身后很轻地响了一下（不是手机里的）
      if (!WW.safeMode) A?.screamTail?.({ behind: true });
      await sleep(Math.max(6000, t2 - 2600));
      await dropP;
      S?.headTo?.(null);
      if (SP?.putDown && SP.holding) SP.putDown({ ms: 1500 });
      await sleep(1500);
      if (id != null) {
        if (U.chat?.tear) await U.chat.tear(id); else if (U.fx?.ghost) { const n = document.querySelector(`[data-id="${id}"] img`); if (n) await U.fx.ghost(n, { pattern: 'tear', ms: 700 }); }
        U.chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' });
      }
    }, { pre: 0, post: 1500, key: 'chicken' });
    // 之后二十多秒没人闲聊：只有刚才那几句（rungUntil 挡住闲聊、时间线、人群；她照常写题，音乐回来）
    D.rungUntil = Math.max(D.rungUntil || 0, vnow() + rand(22000, 26000));
  }

  // 尖叫那一下（鸡叫）：直播画面硬切成一张灰铅笔画的脸，只有一只眼睛是真的，一道细细的红泪；半途跳一格推近到那只眼睛。
  // 声音就是那声尖叫，落地那一帧响。不用她的 3D 脸（拉长的下巴读起来好笑），也不用恐怖片库存脸（用户 2026-12-09）
  const CHICK_HIT = './img/scare/chicken_doodle.jpg', CHICK_EYE = './img/scare/chicken_doodle_eye.jpg';
  function screamHit(ms = 780) {
    const S = stage(), A = audio();
    if (WW.safeMode) { S?.glitch?.('hiccup', ms); try { A?.scream?.({ ms, gain: -10 }); } catch (e) { /* ignore */ } ui().stimulus?.mark?.('scare'); return; }
    const yell = () => { try { A?.scream?.({ ms }); } catch (e) { /* ignore */ } };
    ui().stimulus?.mark?.('scare');
    WW.meta?.buzz?.(260);
    if (WW.fx?.hit) {
      try {
        WW.fx.hit({ image: [{ src: CHICK_HIT, at: 0 }, { src: CHICK_EYE, at: Math.round(ms * 0.52) }], frame: '#player', ms, motion: ['stop', 'shake'],
          sound: [yell], after: 'snap', passThrough: true, wait: 900, onLand: () => { try { WW.dex?.seen?.(CHICK_HIT); } catch (e) { /* ignore */ } } });
        return;
      } catch (e) { /* 退回去 */ }
    }
    yell(); screamCut(CHICK_HIT, ms);
  }
  // 尖叫那一下：整个直播画面硬切成一张照片，ms 毫秒后硬切回来（没有过渡、没有缩放；图没到就不切）
  function screamCut(src, ms = 620) {
    const host = document.getElementById('player'); if (!host) return;
    const im = new Image();
    im.onload = () => {
      const d = document.createElement('div');
      d.setAttribute('aria-hidden', 'true');
      d.style.cssText = 'position:absolute;inset:0;z-index:60;background:#000;pointer-events:none;overflow:hidden';
      im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
      d.appendChild(im); host.appendChild(d);
      ui().stimulus?.mark?.('scare');
      WW.meta?.buzz?.(260);
      // 中间错一帧（往旁边跳一下），不缩放
      setTimeout(() => { im.style.transform = 'translate(-1.5%,0.8%)'; }, ms * 0.45);
      setTimeout(() => { im.style.transform = ''; }, ms * 0.55);
      setTimeout(() => d.remove(), ms);
    };
    im.src = src;
  }

  // ---------- 第二段 ----------
  function adNear() { st.said.ad = true; save(); ui().ad?.set?.('near'); }
  function dareBeat() {
    if (st.said.dare || chat().silent.has('芝士焗饭')) return;
    st.said.dare = true; save();
    const t = sayLines(D.data.beats?.dare, [2200, 3400]);
    at(t + 600, () => { D.pendingAnswer = { key: 'dare', until: now() + 30000 }; const o = D.data.beats?.dare_opts; if (o && o.length) ui().chat?.setOptions?.(o); });
  }
  function waitClipClosed() {
    return new Promise((res) => {
      if (!D.clipOpen) { res(); return; }
      let n = 0;
      const iv = setInterval(() => { if (!D.clipOpen || ++n > 120) { clearInterval(iv); res(); } }, 1000);
    });
  }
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
  // 27 讲一次送她走的规矩（v5-lore §6.8）：问了在吗的，走之前得送她走。两秒不到就被删；小满或夜航只回一个字，不解释
  function rule27Beat() {
    if (st.said.rule27 || st.stage !== 3 || !st.said.zaima || chat().silent.has('27')) return;
    const B = D.data.beats?.rule27 || {};
    const id = say('27', B.text || '问了在吗的，走之前得送她走', { now: true });
    if (id == null) return;
    st.said.rule27 = true; save();
    setTimeout(() => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), B.del || 1800);
    const who = !st.said['夜航:last'] && Math.random() < 0.5 ? '夜航' : '小满';
    chat().later(rand(4200, 5600), () => say(who, who === '夜航' ? '嗯' : '…'));
    return sleep(9000);
  }
  // 送她走要 27 讲过那一次；那一拍没演成（27 被禁言了、已经到第四段），第三段起照样能送
  const sendRuleOk = D.sendRuleOk = () => !!st.said.rule27 || st.stage >= 4 || chat().silent.has('27');
  function lightningChair() {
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
      const del = l.user === '27';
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
  D.bumpViewers = bumpViewers;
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
      // 昆池岩的「先假后真」：一个猎奇游客发一张 p 过的「截图」。常驻观众不笑，是慌：「删了」「别拿她开玩笑」。
      // 图被主播删掉；游客说是他 p 的，没人理。下一个真的不铺垫（常驻观众从不拿她开玩笑，v5-motives §3）
      const fk = F.fake || {};
      const who = '游客' + String(Math.floor(1000 + Math.random() * 9000));
      const src = './img/collage/chairface.jpg';
      const pid = C.show(who, fk.post || '刚截的 放大看椅子', { kind: 'photo', src, caption: fk.post || '刚截的 放大看椅子', avatar: 'default', now: true });
      await sleep(rand(1800, 2600));
      say('芝士焗饭', fk.del || '删了', { now: true });
      await sleep(rand(1000, 1500));
      say('小满', fk.q || '别拿她开玩笑', { now: true });
      await sleep(rand(1200, 1800));
      if (pid != null) ui().chat?.replace?.(pid, { kind: 'deleted', text: '该消息已被主播删除' });
      await sleep(rand(3500, 4500));
      C.show(who, fk.reveal || '我p的 至于吗', { avatar: 'default', now: true });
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
  // R7 第一次喉音：她在写题、你没在打字的时候，你左肩后面很近的一声。没人提
  async function firstCroak() {
    const t0 = vnow();
    while (vnow() - t0 < 45000 * DEVK) {
      if (watching() && !D.peakQuiet() && !chat().busy && !D.gameOn && now() - (D.lastActivity || 0) > 8000 && !D.inputValue) break;
      await sleep(1000);
    }
    audio()?.croak?.({ level: 1, side: 'left', dist: 'behind' });
  }
  // 第500天线下聚会的火锅合照（小林在正中拿筷子，芝士焗饭在最右边）：切片之后有人翻出来发；
  // 第三段同一条消息里的图变成扭曲的那张（小林的脸，橘子汽水的眼睛被涂掉），没人提
  async function hotpotPost() {
    const C = chat(), H = D.data.beats?.hotpot || {};
    const u = C.silent.has('芝士焗饭') ? '小满' : '芝士焗饭';
    const src = await probeImg('./img/lib/A12/A12_clean.jpg'); if (!src) return;
    const cap = H.caption || '翻到第500天线下聚会的合照了';
    const id = C.show(u, cap, { kind: 'photo', src, caption: cap, avatar: avOf(u) });
    if (id != null) { D.hotpotId = id; st.hotpotId = id; save(); }
    const r = u === '小满' ? '芝士焗饭' : '小满';
    C.later(rand(3200, 4400), () => say(r, H.reply || '这张我闭眼了'));
  }
  function hotpotTwist() {
    const id = D.hotpotId; if (id == null || st.said.hotpotTwist) return;
    probeImg('./img/lib/A12/A12_post.jpg').then((s) => { if (!s) return; st.said.hotpotTwist = true; save(); ui().chat?.replace?.(id, { src: s, thumb: s }); });
  }
  // R6 她喝了一口水：「这水怎么一股铁锈味」。没有人接。第四段倒回来的水「这次好喝」
  async function rustWater() {
    const C = chat(), R = D.data.beats?.rust || {};
    stage()?.play?.('sip', { now: true });
    await sleep(3800);
    await C.herType(R.her || '这水怎么一股铁锈味', { raw: true });
    // 没人接，也没人替她解释（常驻从不解释、不确认怪事）
  }

  // ---------- 第三段 ----------
  function s3Ambient() {
    if (D.s3Amb) return; D.s3Amb = true;
    const U = ui();
    U.recs?.corrupt?.(st.stage >= 4 ? 2 : 1);
    U.mascot?.set?.('watch');
    U.anniv?.ghostAuto?.(st.stage >= 4 ? { every: [5000, 11000] } : {});
  }
  function thatSoundBeat() {
    if (st.said.thatSound) return; st.said.thatSound = true; save();
    audio()?.thatSound?.({ ms: 6000 });
    const B = D.data.beats?.thatsound || {};
    at(3800, () => {
      if (chat().silent.has('27')) return;
      sc('27', B.sc || '你们听得见吗');
      D.pendingAnswer = { key: 'sound', until: now() + 30000 };
      ui().chat?.setOptions?.(B.opts || ['听见了', '没有']);
    });
  }
  function twoViewersBeat() {
    if (st.said.two) return; st.said.two = true; save();
    const B = D.data.beats?.twoviewers || {}, U = ui();
    sysLine(B.sys || '检测到同一设备上有2位观众，已计入在线人数', 'notice');
    audio()?.sfx?.('dialup');
    D.headCount = (D.headCount || 5) + 1; setViewers(D.headCount);
    U.viewers?.addGuest?.('未登录用户', { note: '同一设备' });
    at(1600, () => { if (U.chat?.join) U.chat.join('未登录用户'); else sysLine('欢迎 未登录用户 进入直播间', 'join'); });
    at(4800, () => {
      const q = B.ask || { user: '芝士焗饭', text: '@{name} 你开小号了？' };
      if (chat().silent.has(q.user)) return;
      say(q.user, q.text);
      D.pendingAnswer = { key: 'two', until: now() + 30000 };
      U.chat?.setOptions?.(B.opts || ['没有', '？']);
    });
  }
  // 她含糊地嘀咕一句，字幕打出你的名字
  async function captionName() {
    if (st.said.capName || !st.name) return; st.said.capName = true; save();
    stage()?.headTo?.('desk', { ms: 900 });
    WW.voice?.name?.({ gain: -14 });
    await sleep(500);
    ui().live?.caption?.(`……${st.name}……你在吗`, 2800);
    await sleep(2800);
    stage()?.headTo?.(null);
  }
  // 你还没发出去，她就回了（只一次）。不看你打的是什么，不上传
  // 只在你真的删了又打的时候；27 不点破，让你自己发现
  function prereply() {
    if (st.said.prereply || !D.prereplyArmed || st.stage !== 3 || D.calm || !D.draftBack) return;
    st.said.prereply = true; save();
    chat().herType('你删了又打我都看到了', { raw: true, force: true, glance: false }).then(() => chat().frameEarly?.());
  }
  // 追踪丢失：老网页小图拼贴（缓冲画面），1 秒后全黑，夹两帧拼凑图，数字电台

  async function collageSrc() {
    const list = (D.data.beats?.crowd?.images || []).map((x) => x.src).concat(['./img/collage/peekshot.jpg', './img/collage/chairface.jpg']);
    const fresh = list.filter((s) => !(D.usedCollage || []).includes(s));
    const src = WW.climax?.firstImage ? await WW.climax.firstImage(fresh.length ? fresh : list) : list[0];
    D.usedCollage = [...(D.usedCollage || []), src].slice(-3);
    return src;
  }
  // 第二个鼠标指针从直播画面里出来，停在会员名单里你的名字上，然后消失
  async function ghostMember() {
    if (st.said.ghostM) return; st.said.ghostM = true; save();
    const G = ui().ghostCursor; if (!G?.show) return;
    const me = selfEl();
    G.show();
    await G.moveTo?.(me || '#chat input', 1500);
    await G.hover?.(me || '#chat input', 1300);
    await sleep(600);
    G.hide?.();
  }
  function selfEl() {
    const nm = st.name; if (!nm) return null;
    const cands = document.querySelectorAll('#viewers [data-name], .viewers [data-name], .vw-item, .member, [data-user]');
    for (const n of cands) if ((n.dataset.name || n.dataset.user || n.textContent || '').trim().startsWith(nm)) return n;
    return null;
  }
  // 笔仙收尾：她越过镜头看你肩膀后面，9 秒。不响的大点（回路式）：同一帧硬切到真正的全静，最后三秒是真人眼睛
  async function lookPastBeat() {
    if (st.said.lookPast) return; st.said.lookPast = true; save();
    const S = stage(), A = audio();
    bumpViewers(14);
    A?.cut?.('silence');
    const p = S?.lookPast?.('r', 9000) || sleep(9000);
    await p;
    A?.cut?.('restore');
    const LP = D.data.beats?.lookpast;                     // 看的那 9 秒没人说话；之后只有 27 一个句号
    chat().later(2600, () => sayLines(LP && LP.length ? LP : [{ user: '27', text: '。' }], [2000, 2800]));
  }
  // 诡异的平静（R4，用户 2026-12-09）：专注力跳脸之后，全剧最长的一段，约两分半。正常得过头：
  // 她格外乖、格外甜，写题、喝可可、伸懒腰、跟你说话；聊天热闹（外卖、卷子）；音乐换成最干净好听的那首；所有小异常都停。
  // 人数慢慢掉回去（没事发生，看热闹的走了）。玩家在逛就更久（breathe：回到直播 20 秒不动才算完）
  async function calm(min = 140000, max = 220000, o = {}) {
    if (D.calm) return;
    D.calm = true; ui().decay?.hold?.(true);
    const U = ui(), S = stage(), C = chat(), A = audio(), B = D.data.beats?.calm || {};
    try { U.fx?.ghostAuto?.stop?.(); } catch (e) { /* ignore */ }
    try { U.anniv?.ghostAuto?.stop?.(); } catch (e) { /* ignore */ }
    if (o.sweet) { try { if (A?.music?.calm) A.music.calm(true); else A?.music?.stage?.(1, { force: true }); } catch (e) { /* ignore */ } }
    if (!D.crowdOn && (D.headCount || 5) > 9) at(30000, () => { if (D.calm) { D.headCount = Math.max(7, Math.round(D.headCount * 0.6)); setViewers(D.headCount, 9000); ui().trend?.set?.(28); } });
    const her = (k, def) => () => { if (D.calm && !chat().busy) C.herType(fillX(B[k] || def), { raw: true }); };
    const plan = [
      [rand(7000, 10000), () => sayLines(B.chat1, [4500, 7000])],
      [rand(19000, 23000), her('her_you', '{name}你那边写到哪了呀')],
      [rand(32000, 36000), () => S?.play?.('sip')],
      [rand(44000, 48000), her('her1', '第12题算出来了')],
      [rand(56000, 60000), () => sayLines(B.chat_food, [3800, 6000])],
      [rand(72000, 76000), () => { sysLine(fillX(D.data.beats?.pat || '寞寞 拍了拍 {name}'), 'pat'); audio()?.pat?.({ close: false }); }],
      [rand(78000, 82000), her('her_pat', '陪我把这页写完嘛')],
      [rand(90000, 94000), () => S?.play?.('neck_stretch')],
      [rand(100000, 104000), her('her2', '还有六道')],
      [rand(113000, 117000), () => sayLines(B.chat2, [5000, 7000])],
      [rand(126000, 130000), her('her_music', '这首好好听谁点的呀')],
      [rand(137000, 140000), () => S?.play?.('stretch')],
    ];
    for (const [ms, fn] of plan) at(ms, () => { if (D.calm && !D.gameOn) fn(); });
    if (o.presence) at(rand(60000, 90000), () => { if (D.calm) audio()?.sfx?.('cloth_drop', { gain: -20 }); });   // R7：只在你身边的一下
    await breathe(min, max);
    D.calm = false; ui().decay?.hold?.(false);
    if (o.sweet) { try { if (A?.music?.calm) A.music.calm(false); else A?.music?.stage?.(st.stage, { force: true }); } catch (e) { /* ignore */ } }
    U.anniv?.ghostAuto?.({});
    if (U.fx?.ghostAuto) {
      U.fx.ghostAuto('.mascot', { every: [9000, 20000], hold: 0.25 });
      U.fx.ghostAuto('.rec.is-x .rec-th img', { every: [5000, 12000] });
      U.fx.ghostAuto('.vod-card.is-clip .vod-thumb img', { every: [8000, 18000] });
    }
  }
  D.calmRun = calm;
  function weBeat() {
    if (st.said.we) return; st.said.we = true; save();
    if (!chat().busy) chat().herType(pick(D.data.her?.s3?.we) || '我们今天也会写完的', { raw: true });
    if (st.said.claimedFirst && !st.said.claimedBack) at(rand(9000, 13000), () => { st.said.claimedBack = true; save(); chat().herType(chat().fill(D.data.her?.s3?.claimed_first || '你上次也说你是第一次来'), { raw: true }); });
  }
  async function redRoom() {
    if (st.said.redroom) return; st.said.redroom = true; save();
    await handsFree('popup');
    ui().popup?.redroom?.(1);
    setTimeout(() => ui().popup?.redroom?.close?.(), 50000);
  }

  // ---------- 第四段 ----------
  // v5 Act 4->5 Unification: deprecated Stage-4 `mw-quiz` study-partner quiz popup & shared desktop screen are retired;
  // Tablemate closeup & camera-boundary ritual execute cleanly in Act 5 (`WW.climax`). Stub kept safe if called directly.
  async function tablemateBeat() {
    if (st.said.mate) return;
    st.said.mate = true;
    st.quiz = [];
    st.quizSkipped = false;
    save();
  }
  // 一个常驻不再说话：名字变灰，资料卡写「观看中」
  function herGone(on) {
    const C = chat();
    if (on) { D._awayMuted = REGULARS.filter((u) => !C.silent.has(u)); D._awayMuted.forEach((u) => C.silent.add(u)); return; }
    for (const u of D._awayMuted || []) if (!st.said[u + ':last'] && !D.callMuted?.has?.(u)) C.silent.delete(u);
    D._awayMuted = null;
  }
  // 画面一卡：他们先确认她还在不在座位上，接得比平时快（v5-motives §2）
  function seatCheck(t0 = 0) {
    const L = D.data.beats?.freeze || [];
    let t = t0;
    L.forEach((l, i) => { if (i) t += i === 1 ? rand(700, 1100) : rand(450, 750); chat().later(t, () => say(l.user, l.text)); });
    return t;
  }
  // 你说要走开一下：27「别关 手机带着」，马上被主播删掉；别的常驻观众谁都不接（交易）
  const STEP_AWAY = /(倒(杯|个|点)?水|上(个)?厕所|去(个)?厕所|厕所|去一下|离开一下|走开一下|挂机|brb|马上回来|等我一下|拿(个)?外卖|洗(个)?澡|去吃饭|吃饭去)/i;
  function stepAway() {
    if (st.stage >= 5 || st.ended) return false;
    if (chat().silent.has('27') || vnow() - (D.stepAwayAt || -1e9) < 6 * 60000) return true;
    D.stepAwayAt = vnow();
    chat().later(rand(1400, 2200), () => {
      const id = say('27', D.data.beats?.away27 || '别关 手机带着', { now: true });
      if (id != null) setTimeout(() => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), rand(900, 1400));
    });
    return true;
  }
  // 「从不关页面」的铺垫：随口一句，不解释，没人接
  // 窗外那个人出来的时候，偶尔（一局最多一次）27 打「橘子」，马上被删。不解释（v5-lore §3、§6.12）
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
  function plant(u, tries = 0) {
    const t = D.data.beats?.plants?.[u]; if (!t || st.said['planted:' + u] || st.said[u + ':last'] || st.s5) return;
    const again = () => { if (tries < 40) setTimeout(() => plant(u, tries + 1), rand(12000, 20000)); };
    const ok = watching() && !D.peakQuiet() && !chat().busy && !D.herAway && vnow() - (D.stepAwayAt || -1e9) > 20000 && !chat().silent.has(u)
      && !(hushN > 0) && !D.returnedOn && !chat().muted;   // 没人说话的那一段（chatHush）：等过去
    if (!ok) { again(); return; }
    if (say(u, t, { now: true }) != null) { st.said['planted:' + u] = true; save(); } else again();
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
    ui().viewers?.setState?.(user, 'grey');
    ui().members?.setState?.(user, { state: 'watching' });
    if (!instant && !D.crowdOn) { D.headCount = Math.max(2, (D.headCount || 5) - 1); setViewers(D.headCount); }
    if (REGULARS.every((n) => C.silent.has(n))) D.quietAt = D.quietAt || now();
  }
  // 芝士焗饭边走边连麦（昆池岩的胸前机位：手机前置摄像头，被屏幕照亮的半张脸，背后是楼道）。
  // 同一个楼梯拐角出现三次（鬼打墙）；手机晃过去的一下（0.8 秒）他肩膀后面有人，同一帧手机收音爆一下；
  // 到了宿舍，上铺的帘子缝里有一张脸，他一直没回头。没人确认看见了什么。图没到就只打字走
  // ---------- 芝士焗饭的连麦（用户：太小、太粗糙、有点搞笑）----------
  // 真实平台的连麦是左右分屏：他的手机画面占播放器右边 45%，「连麦中 · 芝士焗饭」，角上一个信号格。
  // 画面是低帧率视频（img/scene/juhan_seq/{A,B,C,D}，约 8 帧，帧间隔抖、偶尔丢一帧，回头那一下马赛克糊开），没有就用原来的几张图。
  // 他是在通话里说话（Audio callVoice，电话音质，底下有脚步和楼道回声），没有录音才打字。聊天里最多一个人提一句，没人接。
  // 回头那一帧：通话声爆一下、削顶，信号掉，同一帧卡顿声。回到宿舍那段通话只剩他的呼吸，然后「连麦已断开」（不是「结束」）
  const JUHAN = './img/scene/juhan_seq/';
  let juhanIdx = null;
  async function juhanSeq() {
    // 没登记的不去请求（404 会在控制台报错）：素材清单 data/lib.json 里提到 juhan_seq 才读它的 manifest
    if (juhanIdx === null) juhanIdx = fetch('./data/lib.json').then((r) => (r.ok ? r.text() : '')).catch(() => '');
    if (!(await juhanIdx).includes('juhan_seq')) return null;
    let m = null;
    try { m = await fetch(JUHAN + 'manifest.json').then((r) => (r.ok ? r.json() : null)); } catch (e) { m = null; }
    if (!m) return null;
    const shots = m.shots || m, out = {};
    for (const k of ['A', 'B', 'C', 'D']) {
      const e = shots[k]; if (!e) continue;
      let fr = Array.isArray(e) ? e : e.frames;
      if (!Array.isArray(fr) && (e.count || e.n)) { const n = e.count || e.n, s0 = e.start ?? 1, pad = e.pad || 4, ext = e.ext || 'jpg'; fr = Array.from({ length: n }, (_, i) => `${String(s0 + i).padStart(pad, '0')}.${ext}`); }
      if (!Array.isArray(fr) || !fr.length) continue;
      const url = (f) => { f = typeof f === 'string' ? f : f.src || f.file || ''; return /^(\.|\/|https?:)/.test(f) ? f : f.includes('/') ? JUHAN + f : `${JUHAN}${k}/${f}`; };
      const swi = e.swingIndex ?? e.swing_index, sw = swi != null ? +swi : (e.swing ?? e.swingFrame ?? e.swing_frame) != null ? +(e.swing ?? e.swingFrame ?? e.swing_frame) - 1 : null;
      out[k] = { frames: fr.map(url), fps: +(e.fps || m.fps || 8) || 8, swing: sw == null ? null : Math.max(0, sw) };
    }
    return Object.keys(out).length ? out : null;
  }
  const SIG = '<svg viewBox="0 0 20 14" width="1.6em" height="1.1em" aria-hidden="true">' + [0, 1, 2, 3].map((i) => `<rect x="${i * 5}" y="${10 - i * 3}" width="3.4" height="${4 + i * 3}" rx=".6"/>`).join('') + '</svg>';
  function callSplit(name) {
    const host = document.getElementById('player'); if (!host) return null;
    const box = document.createElement('div');
    box.className = 'ww-callsplit'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;right:0;top:0;bottom:0;width:45%;z-index:6;background:#050506;overflow:hidden;border-left:1px solid rgba(255,255,255,.12)';
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;padding:1.1cqw 1.3cqw 2.4cqw;font:500 max(10px,1.05cqw)/1.2 system-ui,sans-serif;color:#eef1f4;background:linear-gradient(rgba(0,0,0,.6),rgba(0,0,0,0));letter-spacing:.03em';
    const label = document.createElement('span'); label.textContent = `连麦中 · ${name}`;
    const sig = document.createElement('span'); sig.innerHTML = SIG; sig.style.cssText = 'display:inline-flex;fill:#eef1f4';
    bar.append(label, sig);
    const off = document.createElement('div');
    off.style.cssText = 'position:absolute;inset:0;display:none;place-items:center;font:500 max(11px,1.2cqw)/1.4 system-ui,sans-serif;color:#d8dde3;background:rgba(0,0,0,.55);letter-spacing:.06em';
    box.append(cv, bar, off); host.append(box);
    const g = cv.getContext('2d'), oc = document.createElement('canvas'), og = oc.getContext('2d');
    const fit = () => { const r = box.getBoundingClientRect(), k = Math.min(2, root.devicePixelRatio || 1); cv.width = oc.width = Math.max(2, Math.round(r.width * k)); cv.height = oc.height = Math.max(2, Math.round(r.height * k)); };
    fit();
    const cover = (ctx, im) => {
      const W = ctx.canvas.width, H = ctx.canvas.height, s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    };
    let last = null;
    // 马赛克糊开：上一帧还留着，新一帧一块一块错位地压上去，有的块是低清的
    const smear = (im) => {
      og.clearRect(0, 0, oc.width, oc.height); cover(og, im);
      const bs = Math.max(12, Math.round(cv.width / 26));
      for (let y = 0; y < cv.height; y += bs) for (let x = 0; x < cv.width; x += bs) {
        const r = Math.random();
        if (r < 0.45) g.drawImage(oc, x, y, bs, bs, x + Math.round(rand(-bs, bs) * 0.6), y + Math.round(rand(-bs, bs) * 0.4), bs, bs);
        else if (r < 0.6) { g.imageSmoothingEnabled = false; g.drawImage(oc, x, y, bs, bs, x, y, bs, bs); g.drawImage(cv, x, y, bs, bs, x, y, 2, 2); g.drawImage(cv, x, y, 2, 2, x, y, bs, bs); g.imageSmoothingEnabled = true; }
      }
    };
    const draw = (im, sm) => { if (!im || !im.naturalWidth) return; if (sm && last) smear(im); else cover(g, im); last = im; };
    const load = (u) => { const im = new Image(); im.decoding = 'async'; im.src = u; return im; };
    let stopped = false, tm = 0;
    const api = {
      el: box,
      signal(n) { [...sig.querySelectorAll('rect')].forEach((r, i) => { r.style.opacity = i < n ? '1' : '.25'; }); sig.style.fill = n <= 1 ? '#ff6b6b' : '#eef1f4'; },
      still(src) { const im = load(src); (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (!stopped) draw(im); }); return im; },
      flash(src, ms = 800) { const prev = last; const im = load(src); (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (stopped) return; draw(im, true); setTimeout(() => { if (!stopped && prev) draw(prev, true); }, ms); }); },
      // 低帧率放一段：约 8 帧，间隔抖，偶尔丢一帧；回头那几帧糊开；onSwing 在回头那一帧
      async play(shot, o = {}) {
        const fr = shot.frames, fps = o.fps || shot.fps || 8, loops = o.loops || 1;
        const from = Math.max(0, Math.min(fr.length - 1, o.from || 0)), end = Math.max(from + 1, Math.min(fr.length, o.to != null ? o.to + 1 : fr.length));
        const ims = fr.map(load);
        await Promise.race([Promise.all(ims.slice(from, from + 4).map((im) => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}))), sleep(2500)]);
        const total = (end - from) * loops;
        let i = 0, swung = false, waited = !o.wait;
        return new Promise((res) => {
          const step = () => {
            if (stopped || i >= total) { res(); return; }
            const k = from + (i % (end - from)), sw = shot.swing;
            const hot = sw != null && k >= sw && k <= sw + 2;
            draw(ims[k], hot);                                   // 还没下好的帧：停在上一帧（像丢帧）
            if (sw != null && k >= sw && !swung) { swung = true; try { o.onSwing?.(); } catch (e) { /* ignore */ } }
            if (!waited && k >= o.wait.at) {                     // 停在这一帧（画面卡住），等到 until 再接着放
              waited = true; i += 1;
              const u = o.wait.until; Promise.resolve(typeof u === 'number' ? sleep(u) : u).catch(() => {}).then(() => { if (!stopped) step(); else res(); });
              return;
            }
            i += Math.random() < 0.07 && k + 1 !== sw ? 2 : 1;   // 偶尔丢一帧，但摆动那一帧一定画出来
            tm = root.setTimeout(step, (1000 / fps) * rand(0.75, 1.4) + (Math.random() < 0.05 ? rand(150, 420) : 0));
          };
          step();
        });
      },
      dropped(text) { root.clearTimeout(tm); off.textContent = text; off.style.display = 'grid'; label.textContent = text; api.signal(0); },
      close() { stopped = true; root.clearTimeout(tm); box.remove(); },
    };
    api.signal(4);
    return api;
  }
  // 他在通话里说话；没有录音（或 Audio 还没做）就打字
  // 连麦里他的声音（Audio：callVoice → Promise {ok, id, dur, ended, stop(ms)}，解码好了约 1 毫秒就开始）。
  // 3 秒还没开始就当没有：退回聊天里打字（text 为空就不出声），晚到的那一声直接掐掉
  async function callTalk(u, id, text) {
    const A = audio();
    let p = null;
    try { p = A?.callVoice ? Promise.resolve(A.callVoice(id, { who: 'cheese' })) : null; } catch (e) { p = null; }
    let h = null;
    if (p) {
      let late = false;
      h = await Promise.race([p.then((x) => x, () => null), sleep(3000).then(() => { late = true; return null; })]);
      if (late) p.then((x) => { try { x?.stop?.(0); } catch (e) { /* ignore */ } }, () => {});
    }
    if (!h || h.ok === false) { if (text) chat().viewerSays(u, fillX(text), { now: true }); return null; }
    return h;
  }
  // 等这一句说完（最多 cap 毫秒）；没有声音就按打字的节奏停一下
  const callEnd = (h, cap) => (h ? Promise.race([h.ended || sleep((h.dur || 3) * 1000), sleep(cap)]) : sleep(Math.min(cap, 2500)));
  // Act 3 Beat 3: Zero-TTS Cheese Stairwell DM + 2-Tier Finger Desk Tapping + Corridor Iron-Door Knock Sync & Public-Chat Rescue
  async function cheeseLeave() {
    const C = chat(), U = ui(), S = stage(), A = audio(), u = '芝士焗饭';
    if (C.silent.has(u) || D._cheeseBeatDone) return;
    D._cheeseBeatDone = true;
    // Notice: drops 'w' immediately once uneasy in the dark corridor!
    say(u, '外卖放楼下宿管那了 我下去拿一趟w');
    await sleep(rand(2800, 3800));
    say(u, '楼道声控灯怎么又坏了');
    const chatWas = C.chatterOn; C.chatterOn = false;
    await sleep(rand(2200, 3000));

    let rescued = false, rescueClip = null, resolveWindow = null;
    const windowP = new Promise((r) => { resolveWindow = r; });

    const onDmReply = (val) => {
      if (rescued) return;
      // Typing 别开门 in DM alone does NOT stop Momo's tapping!
      setTimeout(() => {
        if (!rescued) U.dm?.show?.(u, /别开|不要开|快跑|回/.test(val) ? '我没碰门把手 可铁门自己在响...' : '声音是从走廊那头传过来的 跟她敲桌子一个节奏...', { ms: 7500, reply: true, onReply: onDmReply });
      }, 650);
    };

    D.cheeseRescueWindow = {
      active: true,
      rescue(clipName = 'sip') {
        if (!this.active || rescued) return false;
        this.active = false;
        rescued = true;
        rescueClip = clipName;
        // Immediate <= 0.12s motion interrupt + exact same-frame knock audio cut!
        S?.interruptTap?.(clipName);
        if (resolveWindow) resolveWindow('rescued');
        return true;
      },
    };

    // Start Tier 1 (1.1 Hz) desk finger tapping + corridor iron-door knock sync!
    S?.setTapTier?.(1);
    S?.play?.('tap_fingers_desk_2tier', { now: true, force: true, ms: 26000, tier2At: 6.8 });

    U.dm?.show?.(u, '不对，怎么走了两层还是四楼...', { ms: 9000, reply: true, onReply: onDmReply });
    await sleep(3200);
    if (!rescued) {
      U.dm?.show?.(u, '走廊尽头有人在敲铁门，声音跟直播间里一模一样?', { ms: 10000, reply: true, onReply: onDmReply });
      if (!C.silent.has('27')) C.later(1100, () => delSay('27', '别回私信，在公屏让她换个动作', 2200));
    }

    // Escalate to Tier 2 (2.8 Hz) if not yet rescued!
    const early = await Promise.race([windowP, sleep(3600).then(() => 'tier2')]);
    if (early === 'tier2' && !rescued) {
      S?.setTapTier?.(2);
      U.dm?.show?.(u, '就在门外，敲得好急，我要不要开门看一眼?', { ms: 11000, reply: true, onReply: onDmReply });
      await Promise.race([windowP, sleep(11000).then(() => 'timeout')]);
    }

    if (D.cheeseRescueWindow) D.cheeseRescueWindow.active = false;
    D.cheeseRescueWindow = null;
    C.chatterOn = chatWas;

    if (rescued) {
      st.cheeseAlive = true;
      delete st.said['芝士焗饭:last'];
      WW.runState?.patch?.({ cheeseAlive: true });
      save();
      bus().emit('story:cheeseRescued', { clip: rescueClip });
      await sleep(1100);
      U.dm?.show?.(u, '停了...门外一下没声了，我冲回宿舍锁好门了', { ms: 7500 });
      await sleep(1400);
      C.silent.delete(u);
      mustSay(u, '刚刚楼道里吓死我了，还好停了...');
      const viaPerk = rescueClip === 'sip' || rescueClip === 'stretch';
      if (!viaPerk && rescueClip !== 'nailoong_belly_laugh' && rescueClip !== 'hand_action') {
        await C.herType('好呀，听你的', { raw: true, force: true });
      }
      return;
    }

    // Failed rescue: heavy iron door pound, Cheese taken offline
    st.cheeseAlive = false;
    WW.runState?.patch?.({ cheeseAlive: false });
    save();
    S?.interruptTap?.('write');
    A?.sfx?.('pound_heavy', { gain: 1 });
    U.dm?.show?.(u, '门开了', { ms: 4200 });
    await sleep(2200);
    goneQuiet(u);
    dolls(4);
    A?.music?.distort?.('stutter', { len: 0.62, n: 5 });
  }
  async function _legacyCheeseLeaveUnused() {
    const C = chat(), A = audio(), u = '芝士焗饭'; if (C.silent.has(u)) return;
    const B = D.data.beats?.cheese_leave || {};
    const L = Array.isArray(B) ? { start: B[0], bye: B[2] } : B;
    const P = './img/scene/juhan_';
    const seq = await juhanSeq();
    const ok = !!seq || !!(await probeImg(P + 'walk1.jpg'));
    if (ok && !seq) ['walk2', 'walk3', 'walk_fig', 'dorm', 'dorm_clean'].forEach((k) => probeImg(P + k + '.jpg'));
    // 外卖到楼下了（S3 铺过「外卖还没到」）：他信今晚它盯的是新人，第一次敢离开屏幕；楼道灯坏了，他得看台阶，
    // 看不了她的直播，就让大家替他看着后面（他知道规矩）。大家都看见了，没人告诉他
    say(u, L.food || '外卖到楼下了');
    await sleep(rand(4200, 5600));
    say(u, L.start || '楼道灯又坏了');
    const chatWasCall = C.chatterOn; C.chatterOn = false;            // 大家都在替他看着：闲聊停下
    D.callMuted = new Set();
    const dots = () => { if (Math.random() < 0.6) ui().chat?.crowd?.(crowdId(), L.dots || '……'); };
    if (!ok) {
      // 没有画面：他边走边打字，道理一样
      await sleep(rand(2600, 3400)); say(u, L.text_watch || '我看台阶 你们帮我看着后面');
      await sleep(rand(6000, 7500)); say(u, L.loop1 || '怎么还是三楼');
      await sleep(rand(5000, 6200)); say(u, L.loop2 || '这层我刚才是不是走过');
      await sleep(rand(7000, 9000)); say(u, L.text_back || '后面有人吗');
      C.later(rand(1700, 2300), () => { if (!C.silent.has('27')) delSay('27', L.n27 || '有', 900); });
      C.later(rand(3400, 4400), dots);
      await sleep(rand(7000, 8500)); say(u, L.safe || '没人就好');
      await sleep(rand(6000, 7500)); say(u, L.text_home || '到了');
    } else {
      try { A?.callQuiet?.(true); A?.callBed?.(true); } catch (e) { /* ignore */ }
      await sleep(rand(2600, 3400));
      say(u, L.call || '开个连麦 你们帮我看着后面');
      await sleep(2400);
      sysLine(fillX(D.data.beats?.call?.start || '芝士焗饭 发起了连麦'), 'notice');
      A?.sfx?.('ping', { gain: -12 });
      const cs = callSplit(u);
      if (!cs) { try { A?.callBed?.(false); A?.callQuiet?.(false); } catch (e) { /* ignore */ } C.chatterOn = chatWasCall; D.callMuted = null; return; }
      try { A?.callBed?.(true); A?.callQuiet?.(false); } catch (e) { /* ignore */ }
      // 通话里他只在通话里出声：聊天里的他先停下（别的剧本闲聊不插进来）
      C.silent.add(u); D.callMuted?.add?.(u);
      // 回头那一帧：通话声爆一下，信号掉，卡顿声；过两三秒最多一个人提一句，没人接
      const swing = () => {
        A?.glitch?.('hiccup', 240); WW.meta?.buzz?.(40);
        try { A?.callPeak?.({ clip: true, ms: 300 }); } catch (e) { /* ignore */ }
        cs.signal(1); setTimeout(() => cs.signal(2), 1600); setTimeout(() => cs.signal(3), 3200);
        // 他压着声音问「后面……有人吗」：大家都看见了，没人告诉他。最多一个游客打一串「……」
        backP = sleep(1400).then(async () => {
          const bk = await callTalk(u, 'back', '');
          C.later(rand(1700, 2300), () => { if (!C.silent.has('27')) delSay('27', L.n27 || '有', 900); });
          C.later(rand(3400, 4400), dots);
          await callEnd(bk, 5000);
          await sleep(rand(1800, 2600));
          // 他把大家的沉默当成了「没有」：他放心了，大家的不吭声成了背叛
          const sf = await callTalk(u, 'safe', '');
          if (sf) await callEnd(sf, 3500);
          else { C.silent.delete(u); say(u, L.safe || '没人就好', { now: true }); C.silent.add(u); await sleep(1600); }
        });
      };
      let backP = Promise.resolve(), dRest = null;
      if (seq) {
        // 每个镜头十帧左右的手机画面；他说话比画面长：画面放完就卡在最后一帧（信号掉一格），等他那句说完
        const run = (k, o) => (seq[k] ? cs.play(seq[k], o) : sleep(1500));
        if (seq.C && seq.C.swing == null) seq.C.swing = Math.floor(seq.C.frames.length * 0.6);
        // A 边上楼边说
        await sleep(1200);
        const hP = callTalk(u, 'hello', L.hello || '能听到吗');
        await run('A', { fps: 6 });
        cs.signal(2);
        await callEnd(await hP, 8000); cs.signal(3);
        await sleep(rand(1400, 2200));
        // B 又是这一层，他慢下来（楼梯底下门口那个很小的人影，从第二帧起一直在）
        const l1 = callTalk(u, 'loop1', L.loop1 || '怎么还是三楼');
        await run('B', { fps: 5 });
        await callEnd(await l1, 4500);
        await sleep(rand(1600, 2400));
        // C 第三次：他停下说那句，人影已经在楼梯一半；画面卡在摆动前一帧，说完是一段安静，然后他回头（摆动那一帧）
        const l2 = await callTalk(u, 'loop2', L.loop2 || '这层我刚才是不是走过');
        const quiet = callEnd(l2, 6000).then(() => sleep(rand(1400, 2000)));
        await run('C', { fps: 5, wait: { at: Math.max(0, (seq.C?.swing ?? 6) - 1), until: quiet }, onSwing: swing });
        await Promise.race([backP, sleep(7000)]); await sleep(rand(900, 1500));
        // D 宿舍上铺：「到了到了」；帘子在呼吸声里才慢慢分开（见下面 dRest）
        const hm = callTalk(u, 'home', L.home || '到了到了');
        await run('D', { fps: 6, to: Math.max(0, (seq.D?.frames.length || 10) >= 8 ? 2 : 0) });
        await callEnd(await hm, 3500); await sleep(800);
        dRest = () => run('D', { from: 3, fps: 3 });
      } else {
        cs.still(P + 'walk1.jpg');
        await sleep(1200);
        await callEnd(await callTalk(u, 'hello', L.hello || '能听到吗'), 8000);
        await sleep(rand(700, 1200)); cs.still(P + 'walk2.jpg');
        await sleep(1400);
        await callEnd(await callTalk(u, 'loop1', L.loop1 || '怎么还是三楼'), 4500);
        await sleep(rand(1200, 1800)); cs.still(P + 'walk3.jpg');
        await sleep(1400);
        await callEnd(await callTalk(u, 'loop2', L.loop2 || '这层我刚才是不是走过'), 6000);
        await sleep(rand(1800, 2600));
        cs.flash(P + 'walk_fig.jpg', 800); swing();
        await sleep(rand(4200, 5000)); await Promise.race([backP, sleep(7000)]); await sleep(rand(600, 1000)); cs.still(P + 'dorm_clean.jpg');
        await callEnd(await callTalk(u, 'home', L.home || '到了到了'), 3500);
        await sleep(rand(2600, 3400));
        A?.glitch?.('hiccup', 70); cs.still(P + 'dorm.jpg');
      }
      // 宿舍：通话里别的声音都没了，只剩他的呼吸；信号一格；然后断开
      try { A?.callQuiet?.(true); } catch (e) { /* ignore */ }
      const br = await callTalk(u, 'breath', '');
      cs.signal(1);
      if (dRest) dRest();                                    // 帘子分开，最后停在扣着帘子边的手指上
      await sleep(rand(5200, 6200));
      const drop = D.data.beats?.call?.drop || '连麦已断开';
      try { br?.stop?.(0); A?.callBed?.(false); } catch (e) { /* ignore */ }
      A?.glitch?.('hiccup', 120);
      cs.dropped(drop);
      try { A?.callQuiet?.(false); } catch (e) { /* ignore */ }
      await sleep(1300);
      cs.close(); sysLine(drop, 'notice');
    }
    C.chatterOn = chatWasCall; D.callMuted = null;
    await sleep(rand(3500, 5000));
    if (WW.endc?.keeps?.(u)) { C.silent.delete(u); WW.endc.stay(u); return; }   // 结局 C：答应了帮你的不走（通话里设的静音解开）
    C.silent.delete(u); C.viewerSays(u, fillX(L.last || '我先下了 好久没下过了'), { now: true }); C.silent.add(u);   // 通话里他是静音的；最后这句要打得出来
    await sleep(rand(2200, 3000));
    goneQuiet(u);
    dolls(4);
    audio()?.music?.distort?.('stutter', { len: 0.62, n: 5 });
  }
  // 直播画面角上的连麦小窗（竖的手机画面，手持晃动）。set(src)：硬切成另一张；swap(src, ms)：硬切，ms 后切回
  function callTile({ name, src, title, ms, still } = {}) {
    const host = document.getElementById('player');
    if (!host) return { set() {}, swap() {}, close() {}, el: document.createElement('div'), img: new Image() };
    const box = document.createElement('div');
    box.className = 'ww-calltile'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;right:2cqw;bottom:7cqw;width:15cqw;min-width:100px;aspect-ratio:9/16;z-index:6;border-radius:.8cqw;overflow:hidden;background:#050506;box-shadow:0 6px 22px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.14)';
    const im = new Image(); im.src = src; im.alt = '';
    im.style.cssText = still ? 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover' : 'position:absolute;inset:-5%;width:110%;height:110%;object-fit:cover;filter:saturate(.8) contrast(1.04)';
    const cap = document.createElement('div');
    cap.textContent = title || `连麦中 · ${name || ''}`;
    cap.style.cssText = 'position:absolute;left:0;right:0;top:0;padding:.5cqw .7cqw;font:500 max(9px,.95cqw)/1.2 system-ui,sans-serif;color:#eef1f4;background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,0));letter-spacing:.03em';
    box.append(im, cap); host.append(box);
    let shake = null;
    if (!still) { try { shake = im.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: 'translate(-1.2%,.9%) rotate(-.7deg)' }, { transform: 'translate(.9%,-.5%) rotate(.45deg)' }, { transform: 'translate(-.4%,1.2%) rotate(-.25deg)' }, { transform: 'translate(0,0) rotate(0deg)' }], { duration: 1700, iterations: Infinity, easing: 'ease-in-out' }); } catch (e) { /* ignore */ } }
    let cur = src;
    const api = {
      set(s2) { cur = s2; im.src = s2; },
      swap(s2, hold = 800) { im.src = s2; setTimeout(() => { if (box.isConnected) im.src = cur; }, hold); },
      close() { try { shake?.cancel(); } catch (e) { /* ignore */ } box.remove(); },
      el: box, img: im,
    };
    if (ms) setTimeout(() => api.close(), ms);
    return api;
  }
  // 第1000天纪念图（侧栏置顶）：玩偶的眼睛一只只被铅笔点上（A17 v0–v6）。只在你没看着那张图的时候换；
  // 鬼影闪一下的那一帧是「下一只」
  // 27 没被带走（v5-lore §4）：他那只白熊不点眼睛。v3 只多了他，跳过；v4–v6 用去掉他那双眼的 b 版
  const DOLL = (i) => { const n = Math.max(0, Math.min(6, i)); return `./img/lib/A17/A17_v${n === 3 ? 2 : n}${n >= 4 ? 'b' : ''}.jpg`; };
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
  D.dolls = dolls;
  // ---------- §4 合理性的伏笔 ----------
  // 手部机位（学习直播常见）：S1 起播放器上有 [原画][手部]；平时俯拍她写题。S3 第一次切过去，本子边上一闪你的名字
  const HW = ['17. 计算 ∫₀^π eˣ sin x dx', '解：设 I = ∫ eˣ sin x dx', '= eˣ sin x − ∫ eˣ cos x dx', '= eˣ sin x − eˣ cos x − I', '∴ 2I = eˣ(sin x − cos x)', '代入上下限……', '', '17. ________'];
  function camTo(cam, o = {}) {
    const S = stage();
    D.cam = cam;
    if (S?.shot) {
      S.shot(cam === 'hand' ? 'hand' : 'stream');
      if (cam === 'hand' && S.notebook && !o.keep) S.notebook({ pages: [{ lines: HW }], flipTo: 0 });
    } else if (cam === 'hand') { if (!D.paperHW) D.paperHW = paperOpen([{ lines: HW }], 0); }
    else { D.paperHW?.close?.(); D.paperHW = null; }
    if (o.auto) ui().live?.setCam?.(cam);
  }
  function onCam({ cam } = {}) {
    if (WW.climax?.running || st.ended) return;
    camTo(cam === 'hand' ? 'hand' : 'main');
    if (cam === 'hand' && st.stage >= 3 && st.stage < 5 && !st.said.handName) setTimeout(() => handGlimpse(true), 1600);
  }
  // 静音那一场（volume.js：碎碎念、伸出来的手、之后两秒的静）是它自己的一场：「主播切换到了手部机位」不能插在它中间。
  // 等它演完再多等几秒；一直静音就最多等两分钟，然后照样切（玩家自己切机位不受这个限制）
  async function muteClear(maxMs = 120000) {
    const busy = () => { try { return !!WW.volume?.busy?.(); } catch (e) { return false; } };
    if (!busy()) return;
    const t0 = now();
    while (busy() && now() - t0 < maxMs && !D.hold) await sleep(1500);
    await sleep(4000);
  }
  // 本子边上一闪你的名字（半秒），同一帧画面卡一下；再切回来就没了
  async function handGlimpse(byPlayer) {
    if (st.said.handName || !st.name) return; st.said.handName = true; save();
    const S = stage(), auto = !byPlayer && D.cam !== 'hand';
    if (auto) { sysLine(D.data.beats?.cam_hand || '主播切换到了手部机位', 'notice'); camTo('hand', { auto: true }); await sleep(2400); }
    audio()?.glitch?.('hiccup', 60);
    if (S?.shot && S?.notebook?.glimpse) { S.notebook.glimpse(st.name, 520); await sleep(520); }
    else if (S?.shot && S?.notebook) { S.notebook({ pages: [{ lines: HW, margin: st.name }], flipTo: 0 }); await sleep(520); S.notebook({ pages: [{ lines: HW }], flipTo: 0 }); }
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
  D.paperOpen = paperOpen;
  D.camTo = camTo;
  // 心愿单换一行（高潮里人群看着共享画面：「{名字}的同桌」），你每点开一个，就有人送一个
  D.goalSet = (o = {}) => {
    if (!D.goal) giftGoal(true);
    const G = D.goal; if (!G) return;
    G.phase = o.phase || 'set'; G.doneText = false;
    G.n = o.n ?? 0; G.max = o.max ?? 5;
    if (o.text) wishText(o.text);
    goalPaint();
  };
  D.goalStep = () => {
    const G = D.goal; if (!G || G.n >= G.max) return false;
    G.n++; goalPaint();
    ui().chat?.push?.({ kind: 'gift', user: crowdId(), gift: G.gift, count: 1, time: new Date(), avatar: 'default' });
    return G.n >= G.max;
  };
  // 你什么时候走开、走了多久（日记里用估的说法）
  function noteAway({ awayMs, secs } = {}) {
    if (!awayMs || st.stage >= 5 || st.ended) return;
    st.aways = [...(st.aways || []), { at: now() - awayMs, s: secs || Math.round(awayMs / 1000) }].slice(-6); save();
  }
  // 平台的「多机位」小窗：CH02 顶部摄像头（单色红外、颗粒、时间戳）。图一出来同一帧一下静电
  async function camTile(src, o = {}) {
    const host = document.getElementById('player'); if (!host) return;
    if (!(await probeImg(src))) return;
    const C = D.data.beats?.cam || {};
    if (o.sys) sysLine(C.on || '主播开启了多机位 · CH02', 'notice');
    const box = document.createElement('div');
    box.className = 'ww-cam'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;left:2cqw;top:6.4cqw;width:24cqw;min-width:160px;aspect-ratio:3/2;z-index:6;overflow:hidden;border-radius:.4cqw;background:#000;box-shadow:0 6px 22px rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.12)';
    const im = new Image(); im.src = src; im.alt = '';
    im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.15) brightness(1.05)';
    const tag = document.createElement('div');
    let ch = 'CH02';
    const ts = () => { const d = new Date(); const p = (x) => String(x).padStart(2, '0'); return `${ch}  ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
    tag.style.cssText = 'position:absolute;left:.6cqw;top:.5cqw;font:500 max(8px,.9cqw)/1.2 ui-monospace,Consolas,monospace;color:rgba(235,240,235,.85);text-shadow:0 0 2px #000;letter-spacing:.04em';
    tag.textContent = ts();
    box.append(im, tag); host.append(box);
    audio()?.glitch?.('hiccup', 160);
    const iv = setInterval(() => { tag.textContent = ts(); }, 1000);
    // 换台：硬切到下一路（同一帧卡一下）
    if (o.next?.src && (await probeImg(o.next.src))) {
      setTimeout(() => { if (!box.isConnected) return; audio()?.glitch?.('hiccup', 120); im.src = o.next.src; ch = o.next.ch || 'CH03'; tag.textContent = ts(); }, o.next.at || 5000);
    }
    await sleep(o.ms || 6000);
    clearInterval(iv);
    audio()?.glitch?.('hiccup', 90);
    box.remove();
    if (o.sys) sysLine(C.off || 'CH02信号中断', 'notice');
  }
  // 夜航上夜班，保安亭对着门口的公交站：S2 那个人背对着站着，S3 同一张，人转过来对着镜头，S4 更近一张（有图才发），不配字。
  //   他只是在报告（他记着忌讳，盯着门口）。没人接
  async function busStop(n) {
    const key = 'bus' + n; if (st.said[key]) return;
    const C = chat(), u = '夜航';
    // 第三张（更近）美术还在做：lib.json 里登记了才去载（不去撞 404）
    if (n === 3) { const L = await fetch('./data/lib.json').then((r) => (r.ok ? r.text() : '')).catch(() => ''); if (!L.includes('A23_t1_2_x')) { st.said[key] = 'skip'; save(); return; } }
    const src = C.silent.has(u) ? '' : await probeImg(['./img/lib/A23/A23_b1.jpg', './img/lib/A23/A23_t1_1_x.jpg', './img/lib/A23/A23_t1_2_x.jpg'][n - 1]);
    if (!src) { st.said[key] = 'skip'; save(); return; }
    st.said[key] = true; save();
    const B = D.data.beats?.busstop || {};
    const cap = n === 1 ? (B.s2 || '门口公交站 那个人站一晚上了') : n === 2 ? (B.s3 || '还在') : '';
    C.show(u, cap, { kind: 'photo', src, caption: cap, avatar: avOf(u), now: true });
  }
  // 美术的可选图：到了就用，没到返回 ''（只在要用的那一刻试一次）
  const _probe = {};
  function behindPlate() {
    const day = (WW.lightNow?.() || 'night') === 'day';
    const phone = root.matchMedia?.('(pointer: coarse)')?.matches || innerWidth < 700;   // 和丢手绢那张同一个机位
    return `./img/scene/behind_you${phone ? '_phone' : ''}${day ? '_day' : ''}.jpg`;
  }
  function probeImg(src) {
    if (src in _probe) return Promise.resolve(_probe[src]);
    return new Promise((res) => { const im = new Image(); im.onload = () => res((_probe[src] = src)); im.onerror = () => res((_probe[src] = '')); im.src = src; });
  }
  // 人群涌进来：在线人数一路往上跳（昆池岩：人数就是晴雨表），飘屏铺满，热门榜第 12 名 → 第 3 名；他们拿你真实的举动起哄。
  // 角上出现平台的「内容为剧情演绎」，游客跟着说「都是剧本」；心愿单一声不响换成「今日心愿 · {名字}」；画面上沿垂下头发
  function crowdArrive() {
    if (st.said.crowd) return; st.said.crowd = true; save();
    D.crowdOn = true;
    chat().burstUntil = Date.now() + 22000;
    st.crowdAt = now(); save();                          // 结束页「本场直播于 HH:MM 结束」用的是这一刻
    const U = ui(), B = D.data.beats?.crowd || {}, base = Math.max(D.headCount || 5, 30);
    [[0, base + 12], [6000, 213], [15000, 486]].forEach(([ms, n]) => at(ms, () => setViewers(n, 2400)));
    U.trend?.set?.(12); at(9000, () => U.trend?.set?.(3));
    U.live?.danmaku?.density?.(0.7);
    let t = 400;
    for (const line of (B.arrive || []).slice().sort(() => Math.random() - 0.5).slice(0, 6)) { at(t, () => crowdSay(line)); t += rand(1100, 2000); }
    // 人群贴的图：先是你答的那个地方（宿舍 → 床帘里的手指，家里 → 门缝下两道脚影，别的 → 猫眼），再是小林宿舍楼道的监控
    const PL = B.place_images || {};
    const first = PL[st.place === '宿舍' ? 'dorm' : st.place === '家里' ? 'home' : 'other'];
    [first, B.cctv].filter(Boolean).forEach((img, i) => at(5000 + i * 6500, () => crowdImage(img, { door: img === first })));
    at(8000, () => U.chat?.join?.('小林', { watch: true }));
    at(12500, () => U.chat?.join?.('橘子汽水', { watch: true }));
    at(6500, () => { scriptLabel(true); (B.script || ['都是剧本', '主播团队演的']).forEach((l, i) => at(1800 + i * rand(2200, 3600), () => crowdSay(l, true))); });
    at(9500, () => { giftGoal(); wishYou(); });
    // 头发从画面上沿垂下来：慢慢下来，同一帧她麦里漏出一点喉音
    at(11000, () => { if (stage()?.hairTop) { stage().hairTop(true, { ms: 2600 }); audio()?.croak?.({ level: 1, gain: -8 }); } });
    at(t + 1500, crowdLoop);
  }
  // 第四段的猎奇人群（议论你、发图）：真名只用真被踢过的人（被移出的人才是被缠上的）；其余匿名或编的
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
  // 你房间的那几张（床帘、门缝、猫眼）只由被移出过 / 被带走的账号发（v5-lore §3）：已被移出的名字，没有就是那个空门头像的号
  function doorPoster() {
    if (!st.said.doorName) { st.said.doorName = WW.board?.kickedName?.() || (st.said.precedent && precedentName()) || ('用户_' + Math.random().toString(16).slice(2, 8)); save(); }
    return st.said.doorName;
  }
  async function crowdImage(img, o = {}) {
    if (!img) return;
    D.usedImg = D.usedImg || new Set();
    if (D.usedImg.has(img.src)) return;
    const src = await probeImg(img.src);
    if (!src) return;
    D.usedImg.add(src);
    // 图先解码好，帖子、飘过的图和那一下卡顿声落在同一帧（慢网：先不发，等图到了再一起来）
    const post = () => {
      chat().show(o.door ? doorPoster() : crowdNick(), img.caption, { kind: 'photo', src, caption: img.caption, avatar: o.door ? 'emptydoor' : 'default' });
      ui().live?.danmaku?.pushImage?.(src, {});
    };
    if (WW.fx?.showWithSound) await WW.fx.showWithSound(src, post, () => audio()?.glitch?.('hiccup', 80), { pan: false });
    else { audio()?.glitch?.('hiccup', 80); post(); }
  }
  // 人群的嘴：看你刚才做了什么
  function crowdLoop() {
    if (D.crowdLoopOn) return; D.crowdLoopOn = true;
    const B = () => D.data.beats?.crowd || {};
    const tick = () => {
      if (!D.crowdOn || st.stage !== 4 || WW.climax?.running) { D.crowdLoopOn = false; return; }
      D.crowdT0 = D.crowdT0 || now();
      setTimeout(tick, now() - D.crowdT0 < 120000 ? rand(2200, 4800) : rand(4200, 8500));
      if (document.hidden || D.peakQuiet()) return;
      const n = now(), b = B();
      let pool = null;
      if (n - (D.draftDelAt || 0) < 6000) pool = b.delete;
      else if (n - (D.backAt || 0) < 6000) pool = b.away;
      else if (D.inputValue && n - (D.inputAt || 0) < 2500) pool = b.typing;
      else if (/^[.。…]+$/.test(st.lastMsg || '') && n - (D.lastSaidAt || 0) < 8000) pool = b.dots;
      else if (n - (D.mouseOutAt || 0) < 5000) pool = b.mouse;
      else if (n - D.lastActivity > 20000) pool = b.idle;
      const flags = { deleted: n - (D.draftDelAt || 0) < 6000, away: n - (D.backAt || 0) < 6000, typing: !!(D.inputValue && n - (D.inputAt || 0) < 2500),
        dots: /^[.。…]+$/.test(st.lastMsg || '') && n - (D.lastSaidAt || 0) < 8000, mouse: n - (D.mouseOutAt || 0) < 5000, idle: n - D.lastActivity > 20000 };
      if (pool && n - (D.crowdSitAt || 0) < 9000) pool = null;
      if (pool) D.crowdSitAt = n;
      const recent = (D.crowdRecent = D.crowdRecent || []);
      const fresh = (l) => (l || []).filter((x) => !recent.includes(x));
      const ai = Math.random() < 0.6 ? WW.chat?.crowdNext?.(flags) : null;
      const take = (l) => (WW.chat?.crowdTake ? WW.chat.crowdTake(fresh(l)) : pick(fresh(l)));
      const line = (ai && !recent.includes(ai) ? ai : null) || take(pool) || take(b.general);
      if (!line) return;
      recent.push(line); if (recent.length > 40) recent.shift();
      crowdSay(line);
    };
    tick();
  }
  // 常驻观众是被它跟过的人（docs/v5-rethink.md §3）：它盯上你以后，他们一个个下线，像是解脱了。每人一句很轻的话，然后不再说话
  // 小满心软：她以为你还没被看上，劝你走（取名之前走才有用）；27 顶一句「别走 看着她」，被删
  async function xiaomanAdvice() {
    const C = chat(); if (C.silent.has('小满')) return;
    say('小满', D.data.beats?.xm_go || '@{name} 你也走吧 别熬了');
    await sleep(rand(9000, 14000));
    if (!C.silent.has('27')) sc('27', D.data.beats?.sc27_stay || '别走 看着她', { del: 4000 });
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
  async function yehangLeave() {
    const C = chat(), u = '夜航'; if (C.silent.has(u)) return;
    if (WW.endc?.keeps?.(u)) { WW.endc.stay(u); return; }   // 结局 C：答应了帮你的不走
    dolls(5);
    delSay(u, D.data.beats?.yehang_warn || '@{name} 你后面', 800);
    await sleep(3800);
    say(u, D.data.beats?.yehang_last || '嗯');
    await sleep(rand(2200, 3000));
    goneQuiet(u);
  }
  // 她去倒水：起身走出画面，椅子空了；台灯灭了，直播自动切到平台的「弱光增强」（单色红外、颗粒）；
  // 舞台有反光点就在角落人眼的高度亮三秒（是反光，不是黑眼）。私信一条条弹出来（「我出门了」「到你楼下了」），门口那条不发
  async function waterGo() {
    const C = chat(), S = stage(), U = ui(), A = audio(), W = D.data.beats?.water || {};
    try { A?.mechPrepare?.(mechText()); } catch (e) { /* ignore */ }   // 待会儿念的那句先让声音服务准备好
    await C.herType(W.go || '我去倒杯水 可可早凉了', { raw: true });
    await sleep(1000);
    A?.steps?.({ from: 'room' });
    await (S?.hideHer?.(true, { ms: 1800 }) || sleep(1800));
    D.herAway = true;
    // Empty chair anomaly: chair is visibly empty, yet pen scratching stays audible right near her desk mic & curtain subtly presses!
    A?.pen?.(true);
    try { S?.curtain?.(0.74); } catch (e) { /* ignore */ }
    U.chat?.setInput?.({ placeholder: '趁她不在 跟还在的人约一句暗号（比如：等下我说救我 你们就下线）' });
    if (!C.silent.has('小满')) C.later(1600, () => mustSay('小满', '椅子空了 怎么还有写字的声音？'));
    await sleep(1800);
    S?.lights?.('out', 90); A?.glitch?.('hiccup', 140);
    irMode(true);
    if (S?.eyeshine) at(2800, () => { audio()?.sfx?.('breath_in', { gain: -14 }); S.eyeshine({ ms: 3000 }); });
    else if (S?.figures) at(2800, () => { S.figures(1, { preset: 'corner1' }); audio()?.sfx?.('breath_in', { gain: -14 }); at(3000, () => S?.figures?.(0)); });
    await sleep(3200);
    if (st.said.cam2) camTile('./img/lib/A13/A13_e1_x.jpg', { ms: 7000 });
    for (const line of (W.dms || ['我出门了', '我到楼下了']).filter((x) => !/门口/.test(x))) {
      U.dm?.show?.(W.dm_from || '寞寞', line, { avatar: 'her', ms: 5200 });
      WW.meta?.buzz?.(60);
      await sleep(rand(4200, 5400));
    }
  }
  // 平台的「弱光增强」：直播画面变成单色红外（只是画面上的滤镜），角上一行小字
  function irMode(on) {
    const host = document.getElementById('stage-host'), P = document.getElementById('player');
    if (!host || !P) return;
    let tag = P.querySelector('.ww-ir');
    if (on) {
      host.style.filter = 'grayscale(1) sepia(.18) hue-rotate(60deg) contrast(1.35) brightness(1.55)';
      if (!tag) {
        tag = document.createElement('div'); tag.className = 'ww-ir'; tag.setAttribute('aria-hidden', 'true');
        tag.style.cssText = 'position:absolute;left:2cqw;bottom:2.2cqw;z-index:5;padding:.3cqw .6cqw;border-radius:.4cqw;background:rgba(14,16,20,.5);color:rgba(190,240,200,.85);font:500 max(9px,1cqw)/1.2 system-ui,sans-serif;letter-spacing:.05em;pointer-events:none';
        tag.textContent = D.data.beats?.ir || '弱光增强 · 已自动开启';
        P.append(tag);
      }
    } else { host.style.filter = ''; tag?.remove(); }
  }
  // 电脑念出来的那句：你打了又删掉的（念回来不好笑、不是梗、不是自我介绍的那种）> 你说过的最像你的一句 > 取名时打了又删的名字 > 你的名字
  function mechText() {
    const drafts = (st.deletedDrafts || []).slice().reverse();
    const d = drafts.find((x) => echoScore(x) >= 0) || '';
    const m = WW.climax?.mechLine ? WW.climax.mechLine(st, d) : d || echoLine([], 1);
    if (m) return m;
    const nd = (st.nickDrafts || []).filter((x) => x && x !== st.name && echoScore(x) >= 0).pop();
    return nd || st.name || '';
  }
  D.mechText = mechText;
  // 人群最吵的时候（她不在，椅子空着），一下全停：弹幕、礼物、音乐、雨声同一帧没了，四五秒真正的静。
  // ① 你的电脑用那种平板的机械声念出你删掉的那句，她的账号把它发出来（她人不在椅子上）；
  // ② 六七秒后：你那边的门被敲了，底下垫着一声喉音；脚步从你身后走近；「我在你后面」；有人拍你右肩
  async function hushThenTwo() {
    const C = chat(), U = ui(), A = audio(), dm = U.live?.danmaku;
    const B = D.data.beats?.crowd || {};
    D.crowdLoud = true; dm?.density?.(1);
    C.burstUntil = Date.now() + 12000;
    const pool = (B.general || []).concat(B.script || []);
    let t = 0;
    let g = 1300;
    for (let i = 0; i < 14; i++) { at(t, () => { const l = WW.chat?.crowdTake ? WW.chat.crowdTake(pool) : pick(pool); if (l) crowdSay(l, Math.random() < 0.8); }); t += g * rand(0.85, 1.15); g = Math.max(450, g * 0.86); }
    at(2500, () => { const G = D.goal; if (G && !st.said.goalDone) giftTip(); });
    (B.loud_images || []).forEach((img, i) => at(1200 + i * 2600, () => crowdImage(img)));
    await sleep(Math.max(9000, t + 400));
    // 同一帧：全停
    st.said.hushed = true; save();
    D.crowdLoud = false; D.crowdOn = false;
    D.peakOn = true; C.chatterOn = false; C.stopChatter?.();
    dm?.freeze?.(); dm?.hush?.(180000); setTimeout(() => dm?.clear?.(0), 160);
    A?.cut?.('silence');
    bus().emit('story:peak', { on: true, key: 'hush' });
    try {
      await sleep(4800);
      const line = mechText();
      if (line) {
        setViewers(1031, 600);
        const p = A?.mech ? A.mech(line, { wait: 2600 }) : (WW.voice?.mech?.(line) || Promise.resolve());
        await sleep(700);
        C.show('寞寞', line, { kind: 'her' });
        await Promise.race([p, sleep(9000)]);
      }
      await sleep(rand(6000, 7400));
      if (A?.knock) { A.knock({ side: 'left', n: 3, interval: 0.34 }); A?.croak?.({ level: 3, dist: 'behind', delay: 0.3 }); await sleep(4000); A.knock({ side: 'left', n: 2, interval: 0.4, gain: 2 }); await sleep(3200); }
      else await sleep(2000);
      A?.steps?.({ from: 'approach', vibrate: true });
      await sleep(3400);
      await voice('behind_you', { behind: true, close: true });
      await sleep(2400);
      sysLine(fillX(D.data.beats?.pat_shoulder || '寞寞 拍了拍 {name} 的肩膀'), 'pat');
      if (A?.pat) A.pat({ side: 'right' }); else A?.sfx?.('pat');
      WW.meta?.buzz?.(120);
      await sleep(3200);
    } finally {
      A?.cut?.('restore');
      D.peakOn = false; D.peakEndAt = vnow();
      dm?.hush?.(3000);
      bus().emit('story:peak', { on: false, key: 'hush' });
    }
  }
  // 灯回来，她从画面下面一顿一顿地爬回来坐好（咒怨的楼梯；代替删掉的「探出画面」），8–10 秒，弹幕停着；回来就已经看着你
  async function climbBack() {
    const S = stage(), A = audio(), U = ui();
    D.peakOn = true; U.live?.danmaku?.hush?.(60000);
    bus().emit('story:peak', { on: true, key: 'climb' });
    try {
      irMode(false); S?.lights?.('normal', 160); A?.glitch?.('hiccup', 120);
      // 等你移开视线（最多二十秒）；一直看着的话，就在一帧黑里
      let away = false;
      for (let k = 0; k < 40 && !away; k++) { if (!watching()) away = true; else await sleep(500); }
      let climbed = false;
      if (!away && S?.hideHer) {
        const tk = hushOn();
        const off = bus().on('stage:corrupt', (p) => { if (p?.kind === 'climb' && p.phase === 'step') A?.sfx?.('creak_real', { gain: -13 }); });
        try { const r = await Promise.race([S.hideHer(false, { ms: 8500, from: 'below' }), new Promise((ok) => root.setTimeout(() => ok(null), 10500))]); climbed = !!r?.from; } catch (e) { climbed = false; }
        try { off?.(); } catch (e) { /* ignore */ }
        hushOff(tk);
      }
      if (!climbed) {
        let tk = 0;
        if (!away) { A?.glitch?.('hiccup', 300); U.blackout?.(true); tk = hushOn(); }
        S?.hideHer?.(false, { ms: 0 });
        if (!away) { await sleep(320); U.blackout?.(false); hushOff(tk); }
        else { for (let k = 0; k < 600 && !watching(); k++) await sleep(250); }
      }
      D.herAway = false;
      try { S?.curtain?.(0); } catch (e) { /* ignore */ }
      U.chat?.setInput?.({ placeholder: '说点什么吧' });
      if (climbed) await sleep(5200);                          // 爬上来就已经看着你：再看五秒
      else if (S?.snapStare) await Promise.race([S.snapStare(9000), sleep(10000)]);
      else { await cutTo('camera', { hold: 9100 }); stare(2, 9000); await sleep(9000); }
    } finally {
      D.peakOn = false; D.peakEndAt = vnow(); U.live?.danmaku?.hush?.(3000);
      bus().emit('story:peak', { on: false, key: 'climb' });
    }
  }
  // 第二段那句「铁锈味」的下文：她倒回来的水，喝一口，「这次好喝」。只有记得前一句的人会发毛
  async function rustPayoff() {
    if (!st.said.rust) return;
    stage()?.play?.('sip', { now: true });
    await sleep(4600);
    chat().herType(D.data.beats?.rust?.after || '这次好喝', { raw: true });
  }
  // 护眼提醒「看看身后吧」，弹窗里的小自习君背对着你
  async function eyecareBeat() {
    const U = ui(), E = D.data.beats?.eyecare || {};
    await handsFree('popup');
    U.mascot?.set?.('away');
    audio()?.sfx?.('ping');
    const day = (WW.lightNow?.() || 'night') === 'day';
    const text = day ? (E.text_day || '你已经连续看了很久了，看看身后吧') : (E.text || '夜深了，看看身后吧');
    if (U.sys?.tip) await Promise.race([U.sys.tip({ beat: true, title: E.title || '护眼提醒', text, buttons: [{ label: E.btn || '好' }], ms: 12000 }), sleep(13000)]);
    else U.toast?.(text);
    setTimeout(() => U.mascot?.set?.('watch'), 6000);
  }
  // 27 不走（他是唯一的良心）：高潮前一条醒目留言「别回头」，被删；接着「27 已被主播禁言」。资料卡上他还是「观看中」
  async function n27Leave() {
    const C = chat(); if (C.silent.has('27')) return;
    sc('27', D.data.beats?.sc27_last_one || '别答应她', { del: 2600 });
    await sleep(3600);
    audio()?.music?.distort?.('drop', { ms: 520, after: -8 });
    sysLine(D.data.beats?.muted27 || '27 已被主播禁言', 'notice');
    C.silent.add('27'); st.said['27:muted'] = true; save();
    bus().emit('story:goneQuiet', { user: '27', muted: true });
    if (REGULARS.every((n) => C.silent.has(n))) D.quietAt = D.quietAt || now();
    C.chatterOn = false; C.stopChatter();
    await sleep(2600);
  }
  // 第0001天的回放（从第一段起「该回放仅主播可见」）：最后一个观众走了，它自己解锁，在小窗里放几秒：
  // 下雨的夜里，空书桌，桌上的手机亮了，「在吗」
  async function day1Unlock() {
    if (st.said.day1Open) return;
    st.said.day1Open = true; save();
    ui().vods?.update?.('d0001', { badge: undefined });
    const host = document.getElementById('player'); if (!host) return;
    const src = (await probeImg('./img/thumbs/d0001.jpg')) || chairSrc();
    const t = callTile({ name: '', src, still: true, title: D.data.beats?.day1?.title || '第0001天 · 回放' });
    t.el.style.aspectRatio = '16/9'; t.el.style.width = '24cqw'; t.el.style.right = 'auto'; t.el.style.left = '2cqw';
    t.img.style.filter = 'brightness(.8)';
    const ph = document.createElement('div');
    ph.textContent = D.data.beats?.day1?.phone || '在吗';
    ph.style.cssText = 'position:absolute;left:66%;top:70%;padding:.3cqw .6cqw;border-radius:.4cqw;background:rgba(210,230,255,.0);color:rgba(230,240,255,0);font:600 max(9px,1.1cqw)/1.2 system-ui,sans-serif;box-shadow:0 0 0 rgba(180,210,255,0);transition:all .25s';
    t.el.append(ph);
    await sleep(1800);
    // 手机亮了：同一帧一声很轻的消息提示
    ph.style.background = 'rgba(210,230,255,.92)'; ph.style.color = '#1d2430'; ph.style.boxShadow = '0 0 14px rgba(180,210,255,.75)';
    audio()?.sfx?.('ping', { gain: -10 }); WW.meta?.buzz?.(40);
    await sleep(3400);
    t.close();
  }
  // 桌子底下的暗处，还有一张她的脸（她本人还坐在桌前写题），一闪；同一帧整个声音床掉到零、一下闷响
  async function underDeskBeat() {
    if (st.said.underDesk) return; st.said.underDesk = true; save();
    const S = stage(), A = audio();
    if (S?.underDesk) await Promise.race([S.underDesk(2600), sleep(3200)]);
    else { S?.figures?.(1, { preset: 'near' }); await sleep(1400); S?.figures?.(0); }
    chat().later(rand(2600, 3600), () => crowdSay(D.data.beats?.under_desk?.crowd || '桌子底下？', false));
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
  // 平台的角标：S4 是「内容为剧情演绎」，高潮的章节卡之后悄悄变成「实时」
  function scriptLabel(on, text) {
    const host = document.getElementById('player'); if (!host) return;
    let el = host.querySelector('.ww-label');
    if (!on) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.className = 'ww-label'; el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'position:absolute;right:2cqw;bottom:2.2cqw;z-index:5;padding:.3cqw .6cqw;border-radius:.4cqw;background:rgba(14,16,20,.48);color:rgba(238,241,244,.8);font:500 max(9px,1cqw)/1.2 system-ui,sans-serif;letter-spacing:.05em;pointer-events:none';
      host.append(el);
    }
    el.textContent = text || D.data.beats?.label?.script || '内容为剧情演绎';
  }
  D.scriptLabel = scriptLabel;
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
      if (!G || G.phase !== 'wish' || st.stage >= 4 || st.s5) { D._regCocoa = false; return; }
      setTimeout(tick, rand(170000, 320000));
      if (document.hidden || Z.on || D.kicking || D.peakQuiet() || D.returnedOn || D.gameOn || D.calm || D.callMuted || D.herAway) return;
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
    const G = D.goal; if (!G || G.phase !== 'you' || st.said.goalDone || G.n >= G.max || (st.said.hushed && !D.crowdLoud)) return;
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
      if (v && v.id === 'today') { todayOpenFail(v); return; }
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
    if (D.smOn || st.said.sm1) return; D.smOn = true;
    // 「它只在你不看的时候动」：看着的时候她不再一顿一顿。只留第一次：麦里漏出一声喉音，小满随口一句，没人接
    const go = () => {
      if (st.stage < 3 || st.stage >= 5 || WW.climax?.running || st.said.sm1) { D.smOn = false; return; }
      if (watching() && !D.calm && !D.peakQuiet() && !chat().busy && !D.herStaring && !D.herAway && creepWait() <= 0 && !figOn()) {
        st.said.sm1 = true; save(); D.smOn = false;
        audio()?.croak?.({ level: 2, gain: -6 });
        const R = D.data.beats?.croak_s3 || { user: '小满', text: '什么声音' };
        chat().later(rand(3000, 4200), () => { if (creepWait() <= 0 && !figOn()) say(R.user, R.text); });
        return;
      }
      setTimeout(go, rand(20000, 30000));
    };
    setTimeout(go, rand(25000, 40000));
  }


  // 送她走（§17）：S3 起、27 说过规矩以后，你说「请回」「送你走」之类
  const SENDOFF = /(请回|你可以走了|送你走|送走你|你走吧|(?:寞寞|雾雾)再见|笔仙请回|请你走|离开吧)/;
  D.SENDOFF = SENDOFF;   // qbox.js（笔仙板）也认同一套话
  async function sendoff() {
    if (st.said.sendoff || st.stage < 3 || WW.climax?.running) return false;
    st.said.sendoff = true; save();
    D.sendoffPhase = 'ask'; bus().emit('story:sendoff', { phase: 'ask' });
    // 「你确定吗」没人答（40 秒过期）= 没送走
    setTimeout(() => { if (D.sendoffPhase === 'ask') { D.sendoffPhase = 'no'; bus().emit('story:sendoff', { phase: 'no', timeout: true }); } }, 47000);
    const C = chat(), S = stage(), B = D.data.beats?.sendoff || {};
    await sleep(rand(2600, 3400));                      // 先让她「看到」
    D.sendoffFreeze = Promise.resolve(S?.freezeBody?.(6000, { target: 'camera' }) || sleep(6000));
    D.sendoffFreezeEnd = vnow() + 6000;
    await sleep(1200);
    await C.herType(B.confirm || '你确定吗', { raw: true, force: true, glance: false });
    D.pendingAnswer = { key: 'sendoff', until: now() + 40000 };
    ui().chat?.setOptions?.(B.opts || ['确定', '……']);
    return true;
  }
  async function sendoffGo(yes) {
    const C = chat(), S = stage(), B = D.data.beats?.sendoff || {};
    D.sendoffPhase = yes ? 'yes' : 'no'; bus().emit('story:sendoff', { phase: D.sendoffPhase });
    if (!yes) {
      // 「……」：不打字。定住的那几秒照样定完（看着你），然后一下切回写题。送不走就是送不走：不再给第二次，剧情照走
      const left = (D.sendoffFreezeEnd || 0) - vnow();
      if (left > 0) {
        await Promise.race([D.sendoffFreeze || sleep(left), sleep(left + 300)]);
        S?.glitch?.('hiccup', 120); audio()?.glitch?.('hiccup', 120);
        S?.unfreezeBody?.(); S?.headTo?.('desk', { ms: 0, snap: true });
        at(200, () => S?.headTo?.(null));
      }
      return;
    }
    st.sendoffYes = true; save();                    // 「确定」送走：B 结局的条件之一
    clearStageTimers();
    D.hold = false;
    await C.herType(B.go || '好', { raw: true, force: true, glance: false });
    await sleep(1600);
    S?.unfreezeBody?.();
    audio()?.steps?.({ from: 'room' });
    await (S?.hideHer?.(true, { ms: 2000 }) || sleep(2000));
    ui().live?.setStatus?.(B.brb || '主播暂时离开');
    st.stage = 4; save();
    D.climaxQueued = false;
    WW.climax?.run?.(D, { from: 'steps', sendoff: true });
  }


  // ---------- 第二版剧情的拍子（docs/v5-plot2.md）----------
  function say(user, text, o) { const C = chat(); if (!text || C.silent.has(user)) return null; return o ? C.viewerSays(user, fillX(text), o) : C.viewerSays(user, fillX(text)); }
  // 一定要出现的一句（规矩、关键的提示）：不管禁言、去重、人设弧线、节奏，马上发
  function mustSay(user, text) {
    if (D.regsLeft?.has(user)) user = crowdId();          // 第 3 级：常驻观众进来就走了，剧情要的那句由路人说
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
  function whenAudio(fn, tries = 12) {
    const go = (n) => { if (audio()?.started && watching() && !chat().busy && !D.herStaring) fn(); else if (n > 0) at(3000, () => go(n - 1)); };
    go(tries);
  }
  function voice(k, o = {}) { return WW.voice?.clip?.(`./audio/voice/${k}.mp3`, o) || Promise.resolve(false); }
  // 听过她的声音了（麦克风那一下以后）：一句话用声音说，就不再打字；之前打字（同 meta.js）
  function micOn() { return !!(st.said && st.said.mic) && !!audio()?.started; }
  D.voiceLine = voice;
  function photoSrc(key) {
    const day = (WW.lightNow?.() || 'night') === 'day';
    return WW.climax?.firstImage ? WW.climax.firstImage([`./img/photo/${key}${day ? '_day' : ''}.jpg`, `./img/photo/${key}.jpg`, '']) : Promise.resolve(`./img/photo/${key}.jpg`);
  }
  // 她发一张手机照片（第一张是草稿纸，平常的；后面是窗户，倒影里有人）
  async function herPhoto(key, caption, o = {}) {
    if (st.said['photo:' + key]) return;
    const src = o.src ? await probeImg(o.src) : await photoSrc(key);
    if (!src) return;                                   // 图还没做好：这一拍跳过
    st.said['photo:' + key] = true; save();
    const C = chat();
    stage()?.play?.('look_phone');
    await sleep(rand(1800, 2600));
    await C.herType(caption, { raw: true, extra: { kind: 'photo', src, caption } });
    if (o.opts && !st.said['opts:' + key]) { st.said['opts:' + key] = true; D.pendingAnswer = { key, until: now() + 30000 }; ui().chat?.setOptions?.(o.opts); }
    const R = C.data.chatter?.photo_react?.[key];
    if (R) C.later(rand(3500, 6000), () => sayLines(R, [2500, 4500]));
  }

  // 进门：欢迎你，问你是不是第一次来（两个选项）；没人说话就催一句；跟新人讲这里的事
  function introBeats() {
    if (st.said.intro) return; st.said.intro = true; save();
    const C = chat(), H = D.data.her?.intro || {}, I = C.data.chatter?.intro || {};
    at(rand(5000, 7000), () => { if (!st.firstMsg) C.herType(pick(H.hello) || '欢迎'); });
    at(rand(11500, 13500), async () => {
      if (st.firstMsg) return;
      await C.herType(pick(H.first_q) || '第一次来吗？');
      if (!st.firstMsg) { D.pendingAnswer = { key: 'first', until: now() + 60000 }; ui().chat?.setOptions?.(H.first_opts || ['第一次来', '来过']); }
    });
    at(24000, () => { if (!st.firstMsg) say('芝士焗饭', pick(I.poke) || '新来的 说句话呗w'); });
    at(30000, () => sayLines(I.explain));
    at(64000, () => { C.herType(pick(H.plan) || '今天写数学第3套17题卡两天了'); stage()?.play?.('think_pen_chin'); });
  }
  // 你回答了她的问题（点了选项，或者自己打了差不多的话）
  function answerOf(text) {
    const P = D.pendingAnswer; if (!P || now() > P.until) return null;
    const t = text.trim();
    if (P.key === 'first') {
      if (/^(第一次|第一次来|首次|头一次|新来的|是)/.test(t)) return { key: 'first', v: 'yes' };
      if (/^(来过|不是|以前来过|不是第一次)/.test(t)) return { key: 'first', v: 'no' };
    } else if (P.key === 'study') {
      if (/考研|数一|数二|二战/.test(t)) return { key: 'study', v: '考研' };
      if (/期末|考试|复习|作业|报告/.test(t)) return { key: 'study', v: '期末' };
      if (/看看|随便|路过|不考/.test(t)) return { key: 'study', v: '看看' };
    } else if (P.key === 'draft17') {
      if (/看看|我来|会/.test(t) && !/不会/.test(t)) return { key: 'draft17', v: '我看看' };
      if (/不会|不懂|算了/.test(t)) return { key: 'draft17', v: '不会' };
    } else if (P.key === 'place') {
      if (/宿舍|寝室/.test(t)) return { key: 'place', v: '宿舍' };
      if (/家/.test(t)) return { key: 'place', v: '家里' };
      if (/别的|外面|网吧|图书馆|公司|酒店|学校|教室|自习室/.test(t)) return { key: 'place', v: '别的地方' };
    } else if (P.key === 'sound') {
      if (/没|听不|不/.test(t)) return { key: 'sound', v: 'no' };
      if (/听见|听到|有|嗯|是/.test(t)) return { key: 'sound', v: 'yes' };
    } else if (P.key === 'two') {
      if (/没|不是/.test(t)) return { key: 'two', v: 'no' };
      if (/^[?？]+$/.test(t)) return { key: 'two', v: 'q' };
    } else if (P.key === 'sendoff') {
      return { key: 'sendoff', v: /^(确定|是|嗯|对|确认|走吧)/.test(t) ? 'yes' : 'no' };
    } else if (P.key === 'dare') {
      if (/小林|谁/.test(t)) return { key: 'dare', v: 'who' };
    }
    return null;
  }
  function onAnswer(a, rec, first) {
    D.pendingAnswer = null;
    const C = chat(), H = D.data.her?.intro || {}, I = C.data.chatter?.intro || {};
    if (a.key === 'first') {
      if (a.v === 'no') {
        st.said.claimedBefore = true; save();
        if (first) { welcomeOnly(); }
        C.later(rand(1800, 2600), async () => {
          stage()?.gaze?.('camera', { hold: 2200, blink: false });
          await C.herType(pick(H.first_no) || '嗯……我记得你', { raw: true });
          sayLines(I.first_no, [2200, 3800]);
        });
      } else {
        st.said.claimedFirst = true; save();
        if (first) { welcomeOnly(); }
        C.later(rand(1800, 2600), () => C.herType(pick(H.first_yes) || '那欢迎呀', { raw: true }));
      }
      setTimeout(() => sticky(), rand(2200, 3200));
      return true;
    }
    if (a.key === 'study') { C.later(rand(1500, 3000), () => sayLines(I.study_a?.[a.v] || [], [1500, 2500])); return false; }   // 她照常回（模型）
    if (a.key === 'draft17') { C.later(rand(1800, 3000), () => C.herType(H.draft17_a?.[a.v] || '嗯嗯', { raw: false })); return true; }
    if (a.key === 'place') { st.place = a.v; save(); C.later(rand(1500, 2600), () => sayLines(D.data.beats?.place_a?.[a.v] || [], [1500, 2500])); return false; }
    if (a.key === 'sound') { C.later(rand(1500, 2500), () => sayLines(D.data.beats?.thatsound?.[a.v] || [], [1500, 2500])); return true; }
    if (a.key === 'two') { C.later(rand(1500, 2500), () => sayLines(D.data.beats?.twoviewers?.[a.v] || [], [1500, 2500])); return true; }
    if (a.key === 'sendoff') { sendoffGo(a.v === 'yes'); return true; }
    if (a.key === 'dare') { onAskXiaolin(rec); return true; }
    return false;
  }
  function welcomeOnly() { sayFirst(null, { welcomeOnly: true }); }
  // 芝士焗饭问你也考研吗（三个选项）
  function askStudy() {
    if (st.said.askStudy || !st.name || chat().silent.has('芝士焗饭')) return;
    st.said.askStudy = true; save();
    const q = chat().data.chatter?.intro?.study_q;
    if (q) say(q.user, q.text);
    D.pendingAnswer = { key: 'study', until: now() + 40000 };
    setTimeout(() => ui().chat?.setOptions?.(['考研', '期末周', '就来看看']), 900);
  }

  // 画面卡了半秒，角上「面部追踪」闪了一下；观众提起小林
  function hiccup() {
    if (st.said.hiccup) return; st.said.hiccup = true; save();
    const S = stage(), L = ui().live;
    if (S?.glitch) S.glitch('hiccup', 520); else { S?.freeze?.(); setTimeout(() => S?.recover?.(), 520); }
    L?.trackingLost?.(true); setTimeout(() => L?.trackingLost?.(false), 360);
    at(1600, () => sayLines(chat().data.chatter?.hiccup, [1300, 3000]));
  }
  // 麦克风「不小心」开了三秒：第一次听见她的声音
  async function micAccident() {
    if (st.said.mic) return; st.said.mic = true; save();
    stage()?.gaze?.('desk');
    const L = ui().live;
    L?.setMic?.(true); await sleep(600);
    await voice('mic_17');
    sayLines(D.data.beats?.mic || chat().data.chatter?.mic, [900, 1600]);
    chat().later(rand(6500, 8500), () => { L?.setMic?.(false); chat().herType(pick(D.data.her?.intro?.mic_oops) || '啊不小心碰到麦了'); });
  }
  // 小林的切片：芝士焗饭甩一张切片卡
  function postClip() {
    if (st.said.clip) return;
    const C = chat(); const user = ['芝士焗饭', '小满'].find((u) => !C.silent.has(u));
    if (!user) return;
    st.said.clip = true; save();
    const v = C.data.chatter?.clip || {};
    const c = (D.data.vods?.clips || []).find((x) => x.id === 'xiaolin') || { id: 'xiaolin', title: '【切片】第868天 追踪丢失', dur: '00:41', cover: './img/thumbs/d0868.jpg' };
    say(user, v.text || '又有人搬868了');
    C.later(rand(1600, 2600), () => C.viewerSays(user, c.title, { kind: 'clip', title: c.title, dur: c.dur, cover: c.cover, clipId: c.id }));
  }
  function openClip(id) {
    D.lastActivity = now();
    if (WW.vod?.openClip) WW.vod.openClip(id || 'xiaolin');
    else WW.vod?.open?.('d0868');
  }
  // 你问小林是谁
  function onAskXiaolin(rec) {
    const C = chat(), H = D.data.her?.s3 || {};
    if (st.stage <= 2) {
      if (!st.said.askXl) {
        st.said.askXl = true; save();
        const AX = C.data.chatter?.ask_xiaolin || [];
        sayLines(AX.slice(0, 1), [1800, 3200]);
        const after = () => sayLines(AX.slice(1), [1800, 3200]);
        if (st.said.clip) C.later(rand(3500, 5000), after); else C.later(rand(7000, 9000), () => { postClip(); C.later(rand(2600, 3600), after); });
      }
      C.later(rand(2500, 4000), () => C.herType(pick(H.xiaolin_early) || '嗯？'));
    } else {
      C.later(rand(2500, 4000), () => { stage()?.gaze?.('camera', { hold: 1800, blink: false }); C.herType(pick(H.xiaolin_late) || '她还在呀', { raw: true }); });
      if (!st.said.clip) C.later(rand(6000, 8000), postClip);
    }
    void rec;
  }
  // 麦克风图标自己亮了一下，传来你的名字（只有你听得见，没人接话了）
  // ---------- 被叫名字 ----------
  // 她的声音叫了你的名字（climax.js 的 WW.voice 发 voice:named）。7 秒内你开口 = 答应；没开口 = 你守住了规矩
  function onNameCalled({ key } = {}) {
    if (document.hidden || WW.climax?.running || st.stage < 2) return;
    D.nameCallAt = now(); D.nameCallKey = key || 'name';
    clearTimeout(D.nameCallT);
    D.nameCallT = setTimeout(() => { D.nameCallAt = 0; }, 7000);
  }
  const CN_NUM = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
  async function nameAnswered(text) {
    D.nameCallAt = 0; clearTimeout(D.nameCallT);
    st.nameAns = (st.nameAns || 0) + 1; save();
    const n = st.nameAns, S = stage(), C = chat();
    bus().emit('story:nameAnswered', { n, via: 'chat' });
    await sleep(rand(2600, 4200));                      // 她得先「注意到」，别一开口就接
    if (n === 1) {
      // 第一次：切到她已经抬着头，只打一个「嗯」，然后看着你。顶上的提示换成那一句，什么都不解释
      await cutTo('camera', { hold: 11000 });
      await C.herType('嗯', { raw: true, force: true, glance: false });
      ui().fraud?.set?.(D.data.beats?.fraud?.twist || '【温馨提示】听到有人叫你名字，请先沉默三秒');
      stare(1, 8500);
    } else if (n === 2) {
      // 第二次：一个字都不打，看着你
      await cutTo('camera', { hold: 8600 });
      stare(2, 8500);
    } else {
      // 再往后：不说话。她看着你，你身后有人应了你一声
      stare(3, 9000);
      await sleep(2600);
      WW.voice?.line?.('here', { behind: true, close: true });
    }
  }
  D.cnNum = (k) => CN_NUM[k] || String(k);

  // ---------- 你拍一拍别人（UI 发 player:pat {user, kind}）----------
  const PAT_LINES = {
    小满: ['干嘛w', '？拍我干啥', '在呢在呢', '别拍了 在对答案'],
    芝士焗饭: ['？', '拍我干嘛 好好学习', '嗯？咋了', '手滑了吧w'],
    夜航: ['嗯', '嗯嗯'],
    星星: ['？', '嗯嗯', '在的'],
  };
  const PAT_LATE = { 小满: '？', 芝士焗饭: '拍我干嘛', 夜航: '嗯', 星星: '……' };
  function onPlayerPat({ user, kind } = {}) {
    if (!user || WW.climax?.running || st.stage >= 5) return;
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
    if (user === '在吗') { at(rand(1800, 2600), () => say('在吗', '在吗')); return; }
    if (C.silent.has(user)) return;                              // 走了的人：没有回应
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

  async function micName() {
    if (st.said.micName || !WW.voice?.name) return; st.said.micName = true; save();
    const L = ui().live;
    L?.setMic?.(true); await sleep(700);
    await WW.voice.name();
    await sleep(500); L?.setMic?.(false);
  }

  // 你打了又删掉的弹幕：第四段她把它发出来
  function trackDraft(value) {
    const v = String(value || '');
    if (chars(v) > chars(D.draftPeak || '')) D.draftPeak = v;
    if (D.draftPeak && chars(v) <= chars(D.draftPeak) - 4 && !v) {
      const lost = D.draftPeak.trim(); D.draftPeak = '';
      if (now() - (D.sentAt || 0) < 1500) return;
      const peak = lost;
      setTimeout(() => { if (now() - (D.sentAt || 0) < 1500) return; draftLost(peak); }, 400);
      return;
    }
  }
  function draftLost(lost) {
    {
      D.draftDelAt = now();
      if (chars(lost) >= 3 && usableLine(lost) && !WW.memes?.match?.(lost) && !RX.memeTalk.test(lost)) { st.deletedDrafts = [...(st.deletedDrafts || []), lost].slice(-5); save(); if (st.stage === 4 && !st.said.draftEcho) draftEcho(lost); }
    }
  }
  function draftEcho(text) {
    st.said.draftEcho = true; save();
    setTimeout(() => { if (!WW.climax?.running) chat().herType(text, { raw: true }).then(() => chat().frameEarly?.()); }, rand(5000, 8000));
  }
  // 常驻观众接你的话（不再把你晾在一边）
  async function crowdReact(rec) {
    if (st.stage >= 4 || !st.name || rec?.toHer || kickTier() >= 2 || Math.random() > 0.45) return;
    const alive = chat().aliveList().filter((n) => n === '芝士焗饭' || n === '小满');
    if (!alive.length) return;
    await sleep(rand(2500, 4500));
    const j = await WW.api.turn('npc', 'npc_react', { recent: chat().recentForApi(), alive, name: st.name, state: Object.assign({}, D.liveState?.() || {}, shunned() ? { shunned: true } : {}) }, 7000);
    const l = j && j.ok && j.lines && j.lines.find((x) => x.text);
    if (l) say(l.name, l.text);
    void rec;
  }

  function closeBanner() {}

  // ---------- 观众 ----------
  function nudge(key) {
    const v = pick(chat().data.chatter?.[key]);
    if (!v) return;
    const user = typeof v === 'string' ? '芝士焗饭' : v.user || '芝士焗饭';
    if (chat().silent.has(user)) return;
    chat().viewerSays(user, chat().fill(typeof v === 'string' ? v : v.text));
  }

  function xiaomanCut() {
    if (st.said.xiaomanCut || chat().silent.has('小满')) return;
    st.said.xiaomanCut = true; save();
    const id = chat().viewerSays('小满', chat().data.chatter?.xiaoman_cut || '她是不是——', { now: true });
    if (id == null) return;
    setTimeout(() => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), rand(1600, 2400));
  }

  // 某人最后说一句很平常的话，然后不再说话；名字变灰，过一会儿又亮起「观看中」
  function goQuiet(user) {
    if (chat().silent.has(user)) return;
    const last = chat().data.chatter?.last?.[user] || (user === '27' ? '。' : user === '夜航' ? '嗯' : '');
    if (last && !st.said[user + ':last']) chat().viewerSays(user, last);
    st.said[user + ':last'] = true; save();
    setTimeout(() => {
      chat().silence(user, rand(30000, 50000));
      if (REGULARS.every((n) => chat().silent.has(n))) D.quietAt = now();
    }, rand(4000, 9000));
  }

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
  D.peakQuiet = () => !!D.peakOn || vnow() - (D.peakEndAt || -1e9) < 3000 || D.rungOn();
  // 边角的闲拍子（stage/phonebreak.js 玩一会手机）：现在能不能开始。剧情拍子、吓人的点、她盯着你/不在、在吗、踢人、游戏、回放、弹窗、页面藏起来都不行
  // 它在演的时候设 D.sideBeatOn（chain 的拍子会等它）
  D.sideBeatOk = () => {
    try {
      if (document.hidden || st.ended || st.s5 || WW.climax?.running || D.climaxQueued) return false;
      if (D.sideBeatOn || D.beatOn || D.calm || D.peakQuiet() || D.herStaring || D.herAway || D.returnedOn || D.hold) return false;
      if (Z.on || D.kicking || D.memeMob || D.mobBusy || D.crowdLoud || D.pauseStaring || D.lookHold || D.modalOpen || D.clipOpen) return false;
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
  D.cutTo = cutTo;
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
  async function rejectedNameBeat() {
    const list = WW.nickname?.rejected?.(localStorage) || [];
    const it = list.find((x) => !['profanity', 'sexual', 'political', 'hate_violence', 'joke', 'meme'].includes(x.category)) || null;
    if (!it || st.said.rejectedName) return;
    st.said.rejectedName = true; save();
    const id = await chat().herType(it.name + '？', { raw: true, force: true });
    if (id == null) return;
    setTimeout(() => ui().chat?.replace?.(id, { kind: 'recall', text: '寞寞 撤回了一条消息' }), rand(2200, 3400));
  }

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
    if (/(梗|玩梗|主播|寞寞|雾雾|小满|焗饭|夜航|27)/.test(t)) return -1;
    let sc = 1;
    if (ECHO_HIT.test(t)) sc += 3;
    if (/我/.test(t)) sc += 1;
    if (n >= 4 && n <= 10) sc += 1;
    if (/[？?]$/.test(t)) sc -= 1;
    return sc;
  }
  // 从你说过的话里挑一句（分数一样挑后说的）；min 分以下不用，返回 ''
  function echoLine(extra = [], min = 1) {
    const pool = (st.msgs || []).map((m) => m.text).concat(extra.filter(Boolean));
    let best = '', bs = min - 1;
    for (const t of pool) { const v = echoScore(t); if (v >= bs && v >= min) { best = String(t).trim(); bs = v; } }
    return best;
  }
  D.echoScore = echoScore;
  D.echoLine = echoLine;
  function pickStickyLine(lines) {
    const ok = lines.filter((t) => chars(t) <= 12 && echoScore(t) >= 1);
    return ok.sort((a, b) => echoScore(b) - echoScore(a) || chars(a) - chars(b))[0] || '';
  }

  // 音乐：一首单曲循环，速度慢慢降 3%
  function slowMusic() {
    // 磁带越放越慢，音调一点点降下去（大约降两个半音）；声音越来越薄、越来越尖
    let r = audio()?.music?.current?.()?.rate || 1, k = 0;
    const step = () => {
      if (st.stage !== 4 || WW.climax?.running) return;
      r = Math.max(0.86, r - 0.006); k = Math.min(0.75, k + 0.05);
      audio()?.music?.rate?.(r, { over: 3 }); audio()?.music?.distort?.('thin', { amount: k });
      if (r > 0.86) setTimeout(step, 3500);
    };
    step();
  }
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

  // ---------- 文字的恐怖谷：第四段她的话一点点畸变（docs/v5-plot2.md 第六节）----------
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
    if (user === '芝士焗饭') return String(text).replace(/w+$/i, '').replace(/,/g, ' ').replace(/\.\.\./g, '').trim() || text;
    return text;
  }
  D.driftViewer = driftViewer;

  // 第四段：两分钟没有任何操作，她打「在吗」
  function armIdleZaima() {
    const tick = () => {
      if (st.stage !== 4 || st.said.zaima) return;
      if (!document.hidden && now() - D.lastActivity > 120000 && !chat().busy && !D.peakQuiet()) {
        st.said.zaima = true; save();
        chat().herType(chat().data.her?.idle_zaima || '在吗', { raw: true, force: true });
        return;
      }
      at(5000, tick);
    };
    at(5000, tick);
  }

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
  function ensureAct4Trust() {
    st.agreedActors = Array.isArray(st.agreedActors) ? st.agreedActors : [];
    st.agreedSignalWords = (st.agreedSignalWords && typeof st.agreedSignalWords === 'object') ? st.agreedSignalWords : {};
    st.convictionMargin = (st.convictionMargin && typeof st.convictionMargin === 'object') ? st.convictionMargin : {};
    if (st.convictionMargin['27'] == null) st.convictionMargin['27'] = 0.99;
    if (st.convictionMargin['小满'] == null) st.convictionMargin['小满'] = 0.78;
    if (st.convictionMargin['芝士焗饭'] == null) st.convictionMargin['芝士焗饭'] = st.cheeseAlive ? 0.62 : 0;
    if (st.convictionMargin['夜航'] == null) st.convictionMargin['夜航'] = 0.42;
  }

  function extractCustomSignalWord(t) {
    const m = String(t || '').match(/(?:暗号|信号)(?:是|用|定成|发|打)[「“"'：:\s]*([^」”"'，,。.!！?？\s]{1,8})/);
    return m && m[1] ? m[1].trim() : null;
  }

  const CROSS_LEAK_RX = /(27也|小满也|芝士也|夜航也|大家一起退|他们也退|好几个人一起|都答应了|一起下线)/;
  const BARE_SIGNAL_RX = /^(救我|救命|快退|帮我|现在)[!！。.\s]*$/;

  D.callOutRegular = function (who = '夜航') {
    stage()?.play?.('soft_call_out_regular', { now: true, force: true });
    const line = who === '夜航' ? '夜航今晚一直没怎么说话呢' : `${who}今晚怎么这么安静呀`;
    setTimeout(() => chat()?.herType?.(line, { raw: true, force: true }), 1150);
  };

  D.openRegularDm = function (who) {
    ensureAct4Trust();
    const U = ui(), rs = WW.runState?.get?.() || {};
    if (!U?.dm?.show) return null;
    if ((rs.misfiredDeadActors || []).includes(who)) {
      return U.dm.show(who, '（对方当前不在线）', { ms: 5000, reply: false });
    }
    const intro = who === '夜航' && st.yehangHostileLocked
      ? '别找我了 你刚才害他们白白掉线'
      : who === '27'
        ? '看第0天时长 还有陪伴榜上那四个名字'
        : '怎么了 私信说';
    return U.dm.show(who, intro, {
      ms: 18000,
      reply: !(who === '夜航' && st.yehangHostileLocked),
      replyPh: `私信 ${who}（可约暗号）…`,
      onReply: (val) => {
        const v = String(val || '').trim();
        if (!v) return;
        // E10: Cross-leaking other regulars' exit plans increases Cheese/Yehang bystander cowardice in Act 5
        if (CROSS_LEAK_RX.test(v)) {
          st.knowsOthersExiting = true;
          WW.runState?.patch?.({ knowsOthersExiting: true });
        }
        if (/第0天|04:|03:|05:|06:|412|655|868|空椅子|笔还在写|筒子楼/.test(v)) {
          st.convictionMargin[who] = Math.min(0.96, (st.convictionMargin[who] || 0.5) + 0.32);
        }
        const customWord = extractCustomSignalWord(v);
        if (customWord || /救我|暗号|信号|一起退|下线|快退|帮我/.test(v)) {
          if (!(who === '夜航' && st.yehangHostileLocked)) {
            if (!st.agreedActors.includes(who)) st.agreedActors.push(who);
            const word = customWord || st.agreedSignalWords[who] || '救我';
            st.agreedSignalWords[who] = word;
            st.convictionMargin[who] = Math.max(st.convictionMargin[who] || 0.5, who === '夜航' ? 0.62 : 0.78);
            WW.runState?.patch?.({
              agreedActors: st.agreedActors.slice(),
              agreedSignalWords: Object.assign({}, st.agreedSignalWords),
              convictionMargin: Object.assign({}, st.convictionMargin),
            });
            save();
            const replyTxt = who === '27'
              ? `记住了 你发${word}我就退`
              : who === '小满'
                ? `好 等你发${word}我就马上退`
                : who === '芝士焗饭'
                  ? `行 听你${word}的信号w`
                  : `嗯 看到${word}就走`;
            setTimeout(() => U.dm.show(who, replyTxt, { ms: 6500 }), 480);
            return;
          }
        }
        setTimeout(() => U.dm.show(who, who === '27' ? '别在公屏乱喊 等真正关门的时候' : '我看着呢 有事直接说暗号', { ms: 6000 }), 520);
      },
    });
  };

  function fireAct4PrematureMisfire(t) {
    const C = chat(), U = ui();
    const victims = st.agreedActors.slice();
    st.agreedActors = [];
    st.prematureSignalMisfired = true;
    st.yehangHostileLocked = true;
    for (const k of ['小满', '芝士焗饭', '夜航']) {
      if (st.convictionMargin[k] != null) st.convictionMargin[k] = Math.max(0.12, st.convictionMargin[k] - 0.38);
    }
    WW.runState?.patch?.({
      agreedActors: [],
      prematureSignalMisfired: true,
      convictionMargin: Object.assign({}, st.convictionMargin),
    });
    save();

    // D02: Momo's smirk vanishes in 3 frames into dead iris lock!
    stage()?.play?.('smirk_freeze_iris_lock', { now: true, force: true });
    victims.forEach((who, idx) => {
      setTimeout(() => {
        C.silent.add(who);
        U?.viewers?.remove?.(who);
        U?.chat?.system?.(who + ' 退出了直播间', { kind: 'notice' });
      }, 380 + idx * 420);
    });
    if (!victims.includes('夜航') && !C.silent.has('夜航')) {
      C.later(1500, () => mustSay('夜航', '现在喊什么 她根本没走'));
    }

    // 60s later (configurable via D.misfireHarvestMs for deterministic testing): misfired regulars become permanent dead greyed accounts!
    const harvestDelay = D.misfireHarvestMs != null ? D.misfireHarvestMs : Math.round(60000 * DEVK);
    setTimeout(() => {
      const rsNow = WW.runState?.get?.() || {};
      const deadList = Array.from(new Set([...(rsNow.misfiredDeadActors || []), ...victims]));
      st.misfiredDeadActors = deadList;
      WW.runState?.patch?.({ misfiredDeadActors: deadList });
      save();
      for (const who of victims) {
        U?.members?.setState?.(who, 'grey');
        bus().emit('story:goneQuiet', { user: who, misfire: true });
      }
      audio()?.sfx?.('thump_low', { gain: -3 });
      bus().emit('story:act4PrematureMisfireHarvested', { deadActors: deadList, triggerText: t });
    }, harvestDelay);

    bus().emit('story:act4PrematureMisfire', { victims, harvestDelay });
    return true;
  }
  D.fireAct4PrematureMisfire = fireAct4PrematureMisfire;

  function tryAct4Gambit(text) {
    if (st.stage < 4 || st.ended || WW.climax?.running) return false;
    const t = String(text || '').trim();
    if (!t) return false;
    ensureAct4Trust();
    const C = chat();
    const rs = WW.runState?.get?.() || {};

    if (CROSS_LEAK_RX.test(t)) {
      st.knowsOthersExiting = true;
      WW.runState?.patch?.({ knowsOthersExiting: true });
      save();
    }

    // Concrete evidence boosts skeptical regulars' convictionMargin (above cowardice threshold!)
    if (/第0天|04:|03:|05:|06:|412|655|868|空椅子|笔还在写|没停|筒子楼/.test(t)) {
      if (!st.yehangHostileLocked) st.convictionMargin['夜航'] = Math.min(0.95, (st.convictionMargin['夜航'] || 0.42) + 0.35);
      if (st.cheeseAlive) st.convictionMargin['芝士焗饭'] = Math.min(0.95, (st.convictionMargin['芝士焗饭'] || 0.62) + 0.25);
      st.convictionMargin['小满'] = Math.min(0.98, (st.convictionMargin['小满'] || 0.78) + 0.15);
      WW.runState?.patch?.({ convictionMargin: st.convictionMargin });
      save();
    }

    // VULN-14: Public paste of 27's private DM warning immediately severs & blocks 27
    if (/(27.{0,6}(私聊|截的|让我问)|868.{0,6}空椅子.{0,6}有人)/.test(t)) {
      st.said['27:muted'] = true;
      try { ui()?.dm?.show?.('27', '让你别发公屏 以后别找我了'); ui()?.dm?.setStatus?.('27', 'blocked'); } catch (e) { /* ignore */ }
      save();
    }

    // VULN-07: Casual '高数救我 / 数学救我 / 17题救我' is never an escape signal or pact!
    if (/(高数|数学|微积分|线代|17题|这道题|作业|早八).{0,4}救我/.test(t)) return false;

    // E11: Check if player fires an agreed escape signal prematurely in Act 4!
    const customWords = Object.values(Object.assign({}, st.agreedSignalWords || {}, rs.agreedSignalWords || {})).filter(Boolean);
    const matchesCustomExact = customWords.some((w) => t === w || t === w + '！' || t === w + '!');
    if ((BARE_SIGNAL_RX.test(t) || matchesCustomExact) && !/(暗号|信号|等下|待会|如果我发|商量)/.test(t)) {
      if (st.agreedActors.length > 0) {
        return fireAct4PrematureMisfire(t);
      }
      if (!D.herAway) {
        stage()?.play?.('smirk_freeze_iris_lock', { now: true, force: true });
        for (const k of ['小满', '芝士焗饭', '夜航']) {
          if (st.convictionMargin[k] != null) st.convictionMargin[k] = Math.max(0.25, st.convictionMargin[k] - 0.14);
        }
        WW.runState?.patch?.({ convictionMargin: st.convictionMargin });
        save();
        if (!C.silent.has('小满')) C.later(900, () => mustSay('小满', '现在别喊 她正盯着呢？'));
        return true;
      }
    }

    // Proposing the escape / `救我` or custom signal pact (E12)
    if (/(暗号|信号|商量.{0,6}退|待会.{0,6}救我|等下.{0,6}救我|一起走|一起退|帮我撤|看到.{0,6}救我)/.test(t)) {
      const deadSet = new Set(rs.misfiredDeadActors || []);
      const customWord = extractCustomSignalWord(t) || '救我';
      const addAgreed = (who, baseMin) => {
        if (deadSet.has(who)) return false;
        if (who === '夜航' && st.yehangHostileLocked) return false;
        if (!st.agreedActors.includes(who)) st.agreedActors.push(who);
        st.agreedSignalWords[who] = customWord;
        st.convictionMargin[who] = Math.max(st.convictionMargin[who] || 0, baseMin);
        return true;
      };
      if (addAgreed('小满', 0.78)) {
        C.later(750, () => mustSay('小满', `好 等下你发${customWord}就一起退`));
      }
      if (st.cheeseAlive && addAgreed('芝士焗饭', 0.68)) {
        C.later(1550, () => mustSay('芝士焗饭', '行 刚才楼道你救过我 等你信号'));
      }
      if (addAgreed('夜航', D.herAway ? 0.64 : 0.44)) {
        C.later(2350, () => mustSay('夜航', '嗯 听你信号'));
      } else if (st.yehangHostileLocked && !C.silent.has('夜航')) {
        C.later(1600, () => mustSay('夜航', '刚才他们听你信号全掉线了 别叫我'));
      } else if (!D.herAway) {
        setTimeout(() => D.callOutRegular('夜航'), 3800);
      }
      if (!st.said['27:muted'] && addAgreed('27', 0.99)) {
        C.later(3100, () => mustSay('27', '第0天 看时长'));
      }
      WW.runState?.patch?.({
        agreedActors: st.agreedActors.slice(),
        agreedSignalWords: Object.assign({}, st.agreedSignalWords),
        convictionMargin: Object.assign({}, st.convictionMargin),
      });
      save();
      bus().emit('story:act4Agreed', {
        agreedActors: st.agreedActors.slice(),
        agreedSignalWords: Object.assign({}, st.agreedSignalWords),
        convictionMargin: Object.assign({}, st.convictionMargin),
      });
      return true;
    }
    return false;
  }

  function onSaid(p = {}) {
    const { id, text, rec } = p;
    const first = !st.firstMsg;
    st.msgs.push({ text, at: now() }); st.msgs = st.msgs.slice(-60);
    if (first) { st.firstMsg = text; st.firstAt = st.firstAt || now(); }
    else if (st.firstMsg && !usableLine(st.firstMsg) && usableLine(text) && st.stage < 5) { st.firstMsg = text; }   // 第一句是骂人/串子的话，换成后面一句正常的
    st.lastMsg = text;
    save();
    WW.style?.analyze?.(text);
    D.lastActivity = now();
    if (WW.climax?.running) return;
    // Act 3 Beat 3 Public-Chat Rescue: ANY hand-occupying action request or meme belly-laugh in public chat interrupts tap_fingers_desk_2tier immediately!
    if (D.cheeseRescueWindow?.active) {
      const handAct = matchHandActionRequest(text);
      const memeHit = WW.memes?.match?.(text) || (RX.memeTalk.test(text) ? { id: 'meme' } : null);
      if (handAct || memeHit) {
        D.cheeseRescueWindow.rescue(handAct || 'nailoong_belly_laugh');
        return;
      }
    }
    // Act 1 Beat 4 -> Beat 5: Player's first requested action after zaima immediately triggers Beat 5 pen-holder spill on return!
    if (st.stage === 1 && st.said.zaima && !st.said.penDrop && !D._penDropRunning) {
      const act1Clip = matchHandActionRequest(text);
      if (act1Clip) { penDropBeat(act1Clip); return; }
    }
    // Post-Beat-5 Provoke Refusal: player asks her to drop the pen / tip the pen holder again
    if (st.beat5_completed && PROVOKE_DROP_RX.test(text) && st.stage < 5) {
      stage()?.play?.('provoke_fake_drop_pen_refuse', { now: true, force: true });
      setTimeout(() => chat().herType('才不掉呢，刚刚是不小心的呀', { raw: true, force: true }), 900);
      return;
    }
    // Act 4 Empty-Chair / Regular `救我` Gambit & Agreement tracking
    if (tryAct4Gambit(text)) return;
    // 戏言成谶（xiyan.js，v5-lore §8）：路人刚刷了梗，你@他提醒、或者跟着刷（+1 / 我也 / 同一句），那边自己接
    if (WW.xiyan?.onSaid?.(p)) return;
    // 游戏里说「不玩了」：游戏自己接（st.quitTries / games:quitTry），这里不再回一遍
    if (p.gameQuit || (WW.games?.running && WW.games.isQuitText?.(text))) return;
    // 那一段谁都不说话（S2 路人被移出之后、S3 他回来了）：你说什么都没人接，她也不回
    if (D.returnedOn || hushN > 0) return;
    // 玩梗先走梗的阶梯，哪一段都算：第一句就是梗（不打招呼、不热情回）、「在吗」之前、她盯着你的时候都算
    // （用户 2026-12-09：「一直刷原神…就让我退散」「一开始说烂梗，主播就立刻回复我了，这明显不对」「他是要把人吓倒并且把人踢出去的」）
    if (st.stage < 5 && !st.ended && !(rec && rec.to && !isHerName(rec.to)) && !rec?.option && !answerOf(text)) {
      const mh = WW.memes?.match?.(text) || null;
      if ((mh || RX.memeTalk.test(text)) && !st.beat5_completed) {
        stage()?.play?.('nailoong_belly_laugh', { now: true, force: true });
        setTimeout(() => chat().herType('别发搞笑表情包啦，我字都要写歪了呀', { raw: true, force: true }), 1100);
        if (st.stage === 1 && st.said.zaima && !st.said.penDrop && !D._penDropRunning) setTimeout(() => penDropBeat(), 3400);
        return;
      }
      if (mh || RX.memeTalk.test(text)) {   // 引战类（原神）也算：用户要的是一样往上走、吓人、踢出去
        D.lastMeme = mh;
        const fire = () => memeRound(id, text, mh);
        // 剧本正在演（rec.scr，chat.js 发送时标的）：同样排队，演完再接；不丢，阶梯照常往上走
        const busy = () => D.peakOn || !!chat().scriptOn?.();
        if (D.peakOn || rec?.scr) { let k = 0; const w = () => { if (!busy() || ++k > 25) fire(); else setTimeout(w, 800); }; setTimeout(w, 800); } else fire();
        return;
      }
    }
    if (D.hold) { chat().respond(rec, 'chat'); return; }
    if (byeOk(text, rec)) { D.lastSaidAt = now(); byeFreeze(rec); return; }
    D.lastSaidAt = now();
    // 「在吗」：第一段问之前，只认这一句（§6.0）
    if (st.stage === 1 && !st.said.zaima) {
      if (isZaima(text)) { zaimaResolve(); return; }
      if (Z.on) { zaimaWrong(text); return; }
    }
    // 第四段：你自己打出「我在」
    if (st.stage === 4 && /^我在[。.!！…]*$/.test(String(text).trim())) { toClimax('woZai'); return; }
    // 结局 C（ending_c.js）：有常驻答应了帮你、你说的像暗号 → 它自己去验、自己演
    if (WW.endc?.onSaid?.(text, rec)) return;
    // 送她走（§17）
    if (SENDOFF.test(text) && st.stage >= 3 && st.stage < 5 && sendRuleOk() && !D.pendingAnswer) { sendoff(); return; }

    // 她刚用声音叫过你的名字，你就开口了：算答应（「听到有人叫你名字，请先沉默三秒」）
    if (D.nameCallAt && now() - D.nameCallAt < 7000 && st.stage >= 2 && st.stage < 5 && !first) { nameAnswered(text); return; }
    // @27：没人回。只有第一次，过一会儿 27 打一个「。」
    if (rec?.to === '27') { if (!st.said.at27) { st.said.at27 = true; save(); at(rand(6000, 9000), () => say('27', '。')); } return; }
    // 本地先判几种特殊的话（模型挂了也能接上）
    if (STEP_AWAY.test(text) && st.stage >= 1 && st.said.zaima && stepAway()) return;
    // 剧本正在演的时候你发的（chat.js 发送时标 rec.scr）：上面那些剧情上的话照常算；往下全是闲聊（骂人、问小林、梗、再见、问真人、礼物、普通回），她留在那一段里不接
    if (rec?.scr && !answerOf(text)) { chat().scriptHeld?.(rec, rec.scr); return; }
    if (profane(text)) { onInsult(id, text); return; }
    const ans = answerOf(text);
    if (ans) { ui().chat?.setOptions?.(null); if (onAnswer(ans, rec, first)) return; }
    if (RX.xiaolin.test(text) && st.stage < 5) { if (first) { sayFirst(rec); } else chat().respond(rec, 'chat'); onAskXiaolin(rec); return; }
    const plain = !!ans || !!rec?.option;                     // 回答问题的话（点快捷回复、答她或常驻的问题）：不当梗猜（chat.js 在 rec 上标 option）
    const hit = plain ? null : (WW.memes?.match?.(text) || null);   // 本地梗百科先匹配：对上了就不问模型
    if (hit) D.lastMeme = hit;
    const isMeme = !plain && ((!!hit && hit.kind !== 'chuan') || !!WW.nickname?.meme?.(D.nameRules, text) || RX.memeTalk.test(text));
    if (!plain && (isMeme || hit || RX.chuan.test(text)) && st.stage < 5) {
      if (first) { sayFirst(rec); chuanCrowd(true, isMeme); return; }
      onChuan(id, text, isMeme); return;
    }
    // 你在 @ 别人：她不替别人回答（再见 / 问人去哪了 / 「你是真人吗」都不归她接）
    const toOther = !!(rec && rec.to && !isHerName(rec.to));
    if (!toOther && RX.bye.test(text)) { st.byeLine = text; save(); onIntent('goodbye', rec, null, true); return; }
    if (!toOther && RX.missing.test(text) && st.stage >= 4) { onIntent('ask_missing', rec, null, true); return; }
    if (!toOther && RX.ai.test(text) && !st.said.ai && !first) { onIntent('meta_ai', rec, null, true); return; }
    const gt = st.stage < 4 && !first ? WW.gift?.detect?.(text) : null;
    if (gt && !(st.gifted || {})[gt]) { WW.gift.request(gt, rec); return; }

    // 梗百科没直接对上：用最近的上下文 + 最像的几条去猜是不是变体 / 接梗（WW.memes.guess，不联网，最多等 2.5 秒）
    const go = () => {
      if (first) { sayFirst(rec); return; }
      if (st.stage === 2 && st.msgs.length >= 3) toS3();
      if (st.stage >= 4 && st.stickyLine === '' && usableLine(text)) { st.stickyLine = text; sticky(text); }
      chat().respond(rec, 'chat');
      crowdReact(rec);
    };
    if (plain || !WW.memes?.guess || st.stage >= 5) { go(); return; }
    const ctx = {
      recent: (chat().recent || []).slice(-8).map((r) => ({ user: r.self ? (st.name || '我') : r.user, text: r.text, self: !!r.self })),
      prev: st.msgs.slice(-4, -1).map((m) => m.text),
    };
    Promise.race([WW.memes.guess(text, ctx).catch(() => null), sleep(2500).then(() => null)]).then((g) => {
      if (WW.climax?.running) return;
      if (g) { D.lastMeme = g; bus().emit('story:memeGuess', { text, id: g.id, via: g.via }); if (first && (g.kind === 'chuan' || !WW.xiyan)) { sayFirst(rec, { welcomeOnly: true }); chuanCrowd(true, true); } else onChuan(id, text, g.kind !== 'chuan', g); return; }
      go();
    });
  }

  // ---------- 中途松手（用户批的设定：这个直播间是一个笔仙的圈，请来的要送走，没送走就松手 = 她跟你走了。从来不说出来）----------
  // 铺垫（S2）：一个路人说了拜拜要走，几秒后系统「已被移出直播间」。同一帧她笔停、看一眼房门、接着写；不说话。小满「完了」、夜航「…」
  // 回收（S3）：「他 进入了直播间」，那个号只发「在吗」，没人回；常驻观众 40 秒一个字都没有；她头都不抬。之后再也不提
  const KL = () => D.data.beats?.kicklore || {};
  function precedentName() {
    if (!st.said.precName) { st.said.precName = WW.board?.kickedName?.() || pick(KL().names || ['橙子不酸']); save(); }   // 陪伴榜(board.js)：真被踢过的人
    return st.said.precName;
  }
  // 你说拜拜（v5-lore §2、§6.3）：没送走就松手。第一次全场一僵（弹幕停、她笔停、一下安静），有人提醒「别说」的那条被删；
  // 同一局再说一次，你也被移出（走踢出流程，公示原因照旧）。高潮、结局、送她走那一段不算
  const BYE_WORD = /拜拜|再见|886|(?<!\d)88(?!\d)|bye|下次见|^拜[~～!！。.\s]*$/i;
  function byeOk(text, rec) {
    const t = String(text || '');
    return BYE_WORD.test(t) && !(rec && rec.to && !isHerName(rec.to)) && st.stage < 5 && !st.ended && !st.s5 && !WW.climax?.running && !D.climaxQueued
      && !Z.on && !D.kicking && !D.pendingAnswer && !st.said.sendoff && !st.sendoffYes && !gameBusy() && !(st.stage >= 3 && SENDOFF.test(t));
  }
  async function byeFreeze(rec) {
    st.byeLine = rec?.text || st.byeLine;
    st.byeN = (st.byeN || 0) + 1; save();
    const S = stage(), A = audio(), dm = ui().live?.danmaku;
    if (st.byeN >= 2) {
      D.kicking = true; chatHush(8000);
      await sleep(rand(1200, 1800));
      try { S?.freezeBody?.(4000, { target: 'camera', glance: false }); } catch (e) { /* ignore */ }
      zKick({ bye: true });
      return;
    }
    chatHush(9000);
    await sleep(rand(700, 1000));
    if (WW.climax?.running || st.ended) return;
    // 同一帧：笔停、弹幕定住、音乐跳一下针，房间的声音一下子没了
    D.herStaring = true;
    try { S?.typing?.(false); A?.pen?.(false); dm?.freeze?.(); } catch (e) { /* ignore */ }
    try { S?.freezeBody?.(6500, { target: 'camera' }); } catch (e) { /* ignore */ }
    A?.music?.distort?.('skip', { back: 0.42 });
    const tk = hushOn();
    await sleep(2200);
    // 有人提醒你别说：27（被禁言了就换一个还在的常驻），一秒多就被删
    const who = !st.said['27:muted'] && !chat().silent.has('27') ? '27' : ['小满', '夜航', '芝士焗饭'].find((n) => !st.said[n + ':last'] && !chat().silent.has(n));
    if (who) { const id = mustSay(who, D.data.beats?.bye27 || '别说拜拜'); if (id != null) setTimeout(() => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }), 1300); }
    await sleep(2400);
    hushOff(tk);
    await sleep(2000);
    try { dm?.clear?.(400); S?.unfreezeBody?.(); S?.headTo?.('desk', { ms: 900 }); S?.typing?.(true); } catch (e) { /* ignore */ }
    D.herStaring = false;
  }
  function npcSays(user, text, o = {}) {
    const u = ui(); if (!text) return;
    try { u.chat?.push?.({ user, text, kind: 'viewer', avatar: o.avatar || 'default' }); } catch (e) { /* ignore */ }
  }
  // 一段时间里谁都不说话（常驻、路人、她的回复）：可以叠；全部结束、又不在高潮里，才放开
  let hushN = 0;
  function chatHush(ms) {
    const C = chat(); hushN++; C.muted = true; C.stopChatter?.();
    root.setTimeout(() => { hushN = Math.max(0, hushN - 1); if (!hushN && !WW.climax?.running && !st.ended) { C.muted = false; C.startChatter?.(); } }, ms);
  }
  function precedentHello() { npcSays(precedentName(), pick(KL().hello || ['来了来了'])); }
  async function precedentBeat() {
    if (st.said.precedent) return; st.said.precedent = true; save();
    const name = precedentName(), C = chat(), S = stage(), A = audio(), L = KL();
    npcSays(name, pick(L.bye || ['我走了 先下了']));
    chatHush(14000);                                     // 那十几秒谁都不接话（只有小满「完了」、夜航「…」）
    await sleep(rand(2400, 3400));
    if (WW.climax?.running || st.ended) return;
    // 同一帧：系统那行、笔停、房间的底噪往下一沉（不是刺耳声）
    C.system(`${name} 已被移出直播间`);
    D.headCount = Math.max(3, (D.headCount || 5) - 1); setViewers(D.headCount);
    try { S?.typing?.(false); audio()?.pen?.(false); } catch (e) { /* ignore */ }
    try { A?.muffle?.(true); } catch (e) { /* ignore */ }
    root.setTimeout(() => { try { A?.muffle?.(false); } catch (e) { /* ignore */ } }, 1600);
    await sleep(500);
    // 看一眼房门（画外），三秒，回来接着写
    D.herStaring = true;
    let lp = null;
    try { if (S?.lookDoor) lp = S.lookDoor(3000); else S?.lookPast?.('l', 3000); } catch (e) { lp = null; }
    C.later(rand(2200, 2800), () => mustSay('小满', L.xm || '完了'));
    C.later(rand(5200, 6200), () => mustSay('夜航', L.yh || '…'));
    if (lp) await Promise.race([lp, new Promise((r) => root.setTimeout(r, 5000))]);   // Stage 自己转回去接着写
    else { await sleep(3200); try { S?.gaze?.(null); S?.headTo?.('desk', { ms: 700 }); S?.typing?.(true); } catch (e) { /* ignore */ } }
    D.herStaring = false;
    await sleep(6000);
  }
  async function returnedBeat() {
    if (!st.said.precedent || st.said.returned || st.ended) return;
    st.said.returned = true; save();
    const name = precedentName(), C = chat(), L = KL();
    D.returnedOn = true;
    chatHush(40000);                                     // 常驻观众、路人、她：40 秒一个字都没有
    const added = REGULARS.filter((n) => !C.silent.has(n)); for (const n of added) C.silent.add(n);
    C.system(`${name} 进入了直播间`);
    D.headCount = (D.headCount || 5) + 1; setViewers(D.headCount);
    let t = rand(5000, 7500);
    const n = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) { root.setTimeout(() => { if (!WW.climax?.running && !st.ended) npcSays(name, L.zaima || '在吗', { avatar: 'emptydoor' }); }, t); t += rand(8500, 12500); }
    await sleep(40000);
    for (const r of added) if (!st.said[r + ':last']) C.silent.delete(r);
    D.returnedOn = false;
  }

  // ---------- 被移出过的人又来了（第 1 级认出你；第 2 级不理你、弹幕指你；第 3 级常驻观众进来就走）----------
  function kickedEntry() {
    const T = kickTier(), U = ui(), L = KL(), dm = U.live?.danmaku;
    try { U.chat?.setSelf?.({ tag: L.tag || '被移出过', folded: T >= 2 }); } catch (e) { /* ignore */ }
    bus().emit('story:kickTier', { tier: T, n: kickN() });
    if (T >= 2) {
      let t = rand(6000, 11000);
      for (const x of (L.dm || ['就是他', '他又来了']).slice(0, 2)) { root.setTimeout(() => dm?.push?.(x, { force: true }), t); t += rand(2500, 5000); }
    }
    if (T >= 3) regsLeave();
  }
  // 第 3 级：一个一个离开直播间（27 不走，他早就被禁言了；夜航最后）
  function regsLeave() {
    const C = chat(); D.regsLeft = D.regsLeft || new Set();
    const order = ['芝士焗饭', '小满'].sort(() => Math.random() - 0.5).concat(['夜航']);
    let t = rand(3500, 6000);
    for (const n of order) {
      root.setTimeout(() => {
        if (st.ended || WW.climax?.running) return;
        D.regsLeft.add(n); C.silent.add(n);
        C.system(`${n} 离开了直播间`);
        ui().viewers?.remove?.(n);
        D.headCount = Math.max(2, (D.headCount || 5) - 1); setViewers(D.headCount);
      }, t);
      t += rand(9000, 13000);
    }
  }
  // 你第一次说话：小满「…」；第 2 级：弹幕「就是他」
  function kickFirstWord() {
    const L = KL();
    if (!D.regsLeft?.has('小满')) chat().later(rand(1400, 2200), () => mustSay('小满', L.xm_dots || '…'));
    if (kickTier() >= 2) chat().later(rand(3000, 4500), () => ui().live?.danmaku?.push?.(pick(L.dm || ['就是他']), { force: true }));
  }
  function wireKickTier() {
    let n = 0;
    bus().on('chat:send', () => {
      if (!kickTier() || st.ended || WW.climax?.running) return;
      n++;
      if (n === 2 && kickTier() === 2 && !st.said.kickHush) { st.said.kickHush = true; save(); chat().later(rand(1800, 2600), () => { if (!D.regsLeft?.has('芝士焗饭')) mustSay('芝士焗饭', KL().cheese || '你别说话了'); }); }
    });
  }
  // 「你走以后」：被踢的那一刻起录的一场。椅子一直是空的，台灯开着，下雨；没有弹幕，只有人数往下掉；最后一帧房门开着一条缝
  async function afterKickVod() {
    const V = WW.vod, U = ui(); if (!V?.list || V.list.some((v) => v.id === 'afterkick')) return;
    const at0 = +st.kickAt, h = new Date(at0).getHours();
    const light = h >= 7 && h < 17 ? 'day' : 'night';
    const dur = Math.max(240, Math.min(3 * 3600, Math.round((now() - at0) / 1000)));
    const day = WW.clock.dayNumber();
    const lib = await fetch('./data/lib.json').then((r) => (r.ok ? r.text() : '')).catch(() => '');
    const door = light === 'night' && lib.includes('room_night_door') ? './img/room/room_night_door.jpg' : '';
    const plate = `./img/room/room_${light}_plate.jpg`;
    const acts = [{ do: 'cover', dt: 0, v: 1, img: plate }];
    for (const [k, c] of [[0.14, 4], [0.38, 3], [0.63, 2], [0.86, 1]]) acts.push({ do: 'count', dt: Math.round(dur * k), n: c });
    if (door) acts.push({ do: 'cover', dt: dur - 5, v: 1, img: door });
    const c0 = new Date(at0);
    const v = { id: 'afterkick', generated: true, title: `陪你自习 · 第${day}天`, day, lighting: light, durSec: dur, plays: 1,
      desc: `${String(c0.getHours()).padStart(2, '0')}:${String(c0.getMinutes()).padStart(2, '0')} 开始`, era: 'P', music: null, startAt: at0,
      comments: [], replay: [], pool: {}, allowSameName: false, viewers: 5, thumb: plate, moments: [{ id: 'empty', at: 0, heat: 0, lines: [], acts }] };
    V.list.unshift(v);
    try { U.vods?.add?.(v, { top: true }); } catch (e) { /* ignore */ }
  }

  async function sayFirst(rec, o = {}) {
    // 她抬眼看了一下镜头，然后打字回你；常驻观众欢迎新人；便利贴「☑ 等你来」
    stage()?.gaze?.('camera', { hold: 1000 });
    setTimeout(() => sticky(), rand(2200, 3200));
    // 被移出过：她不把你当新人（不欢迎你）；第 3 级她不回，只看着你
    if (!o.welcomeOnly) { if (kickTier() >= 3) stage()?.gaze?.('camera', { hold: 4000, blink: false }); else chat().respond(rec, kickTier() ? 'chat' : 'first'); }
    if (kickTier()) { kickFirstWord(); return; }            // 被移出过：没人欢迎你
    // 观众欢迎：先问模型，失败就用写好的
    const j = await WW.api.turn('npc', 'npc_welcome', { name: st.name, recent: chat().recentForApi(), alive: chat().aliveList(), state: Object.assign({}, D.liveState?.() || {}, shunned() ? { shunned: true } : {}) }, 7000);
    let t = rand(2500, 4500);
    // 最多两个人，各一句；小满一般不打招呼
    const seen = new Set();
    const lines = (j && j.ok && j.lines?.length ? j.lines : welcomeFallback())
      .filter((l) => { const n = l.name || l.user; if (seen.has(n)) return false; seen.add(n); return !(n === '小满' && !/^欢迎$/.test(l.text)); })
      .slice(0, 2);
    chat().welcomedAt = now();
    for (const l of lines) { chat().later(t, () => chat().viewerSays(l.name || l.user, chat().fill(l.text))); t += rand(1800, 4200); }
    if (lines.length < 2 && Math.random() < 0.35) chat().later(t + rand(4000, 9000), () => chat().viewerSays('27', '。'));
  }
  function welcomeFallback() {
    const w = (chat().data.chatter?.welcome || [{ user: '芝士焗饭', text: '新面孔w' }]).slice();
    const a = w.splice(Math.floor(Math.random() * w.length), 1)[0];
    const b = w.filter((x) => x.user !== a.user);
    return [a].concat(Math.random() < 0.6 && b.length ? [pick(b)] : []).map((x) => ({ name: x.user, text: x.text }));
  }

  // 模型判断出的意图，按剧本反应。返回 true 表示导演接手了
  function onIntent(intent, rec, beat, local) {
    const C = chat(), H = C.data.her || {};
    switch (intent) {
      case 'meta_ai':
      case 'ai': {
        if (st.said.ai) return false;
        st.said.ai = true; save();
        C.herType(pick(H.ai) || '嗯？我是寞寞呀', { raw: false });
        if (!shunned()) C.later(rand(2500, 4000), () => C.viewerSays('芝士焗饭', C.line('reactions.meta_ai', '每个新人都问这个w')));
        return true;
      }
      case 'injection': {
        C.herType('？', { raw: true });
        if (!shunned()) C.later(1600, () => C.viewerSays('芝士焗饭', C.line('reactions.injection', '这人在念咒吗w')));
        return true;
      }
      case 'request_gift': {
        if (st.stage >= 5 || !WW.gift) return false;
        const t = WW.gift.detect(rec?.text) || 'fortune';
        if ((st.gifted || {})[t]) {
          const again = { fortune: ['今天抽过啦', '一天只能抽一次（小声）'], plan: ['刚给你写过啦'], sticky: ['贴过啦'], drink: ['刚点过啦'], word: ['今天给过啦'], stamp: ['盖过啦'], goodnight: ['嗯嗯晚安'] };
          C.herType(pick(again[t] || ['刚弄过啦']));
          return true;
        }
        WW.gift.request(t, rec);
        return true;
      }
      case 'goodbye': {
        st.byeLine = rec?.text || st.byeLine; save();
        if (st.said.bye) return local ? (C.respond(rec, 'goodbye'), true) : false;
        st.said.bye = true; save();
        C.herType(pick(((WW.lightNow?.() || 'night') !== 'day' && H.bye_night) || H.bye) || '明天见', { raw: st.stage < 4 }).then((id) => {
          // 走之前给一张晚安卡（只在正常的时候，而且得是晚上）
          const hr = new Date().getHours(), nightNow = hr >= 18 || hr < 5;
          if (id != null && nightNow && st.stage < 4 && WW.gift && !(st.gifted || {}).goodnight && Math.random() < 0.6) {
            st.gifted = Object.assign({}, st.gifted, { goodnight: 1 }); save();
            setTimeout(() => WW.gift.attach(id, { type: 'goodnight', params: { line: pick(['早点睡', '明天也来', '晚安别熬太晚']) } }, st.name), 1200);
          }
        });
        // 常驻不接（最多小满一句「晚安」，她真心希望你走）；27「别说拜拜」，马上被删
        if (st.stage <= 3 && !shunned() && Math.random() < 0.5) C.later(rand(2600, 4200), () => say('小满', D.data.beats?.bye_xm || '晚安'));
        if (st.said.zaima) C.later(rand(1500, 2400), () => { if (!C.silent.has('27')) delSay('27', D.data.beats?.bye27 || '别说拜拜', 1000); });
        return true;
      }
      case 'ask_missing': {
        C.herType('嗯？', { raw: true });
        C.later(rand(5000, 8000), () => C.herType(pick(H.generic) || '雨又大了', { raw: false }));
        const m = D.data.beats?.missing_xm || '不知道';
        if (m && !C.silent.has('小满')) C.later(rand(3000, 5000), () => { C.viewerSays('小满', m); C.later(3000, () => C.silence('小满')); });
        return true;
      }
    }
    return false;
  }
  D.onIntent = onIntent;
  D.onChuan = onChuan;

  // 她带梗的说法（her.json meme_lines）：第一到第三段并进对应的池子，第四段和高潮拿掉（池子是 chat.js 和导演共用的那一份）
  function herMemePools(n) {
    const H = D.data?.her; const M = H?.meme_lines; if (!M) return;
    D._herBase = D._herBase || {};
    const get = (p) => p.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), H);
    const put = (p, v) => { const ks = p.split('.'); let o = H; for (const k of ks.slice(0, -1)) o = o[k] = o[k] || {}; o[ks[ks.length - 1]] = v; };
    for (const [key, list] of Object.entries(M)) {
      if (key.startsWith('_') || !Array.isArray(list)) continue;
      if (!(key in D._herBase)) { const v = get(key); D._herBase[key] = Array.isArray(v) ? v.slice() : typeof v === 'string' ? [v] : []; }
      const add = n <= 3 && !st.s5 ? list.filter((x) => (x.stages || []).includes(n)).map((x) => x.text) : [];
      put(key, D._herBase[key].concat(add));
    }
  }
  // ---------- §6 她认得这个页面（docs/v5-ending-v2.md §6）：页面上真实的东西在她那边也是实物 ----------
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
  // ---------- atmos 的木头人（v5-rethink §3、§4.1）----------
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
  D.creepMark = creepMark;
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
  D.creepWait = creepWait;
  function peekSound() {
    const A = audio(); if (!A || vnow() - (D.peekSoundAt || -1e9) < 800) return;
    D.peekSoundAt = vnow();
    const r = Math.random();
    if (r < 0.35) A.sfx?.('chair', { gain: -12 });
    else if (r < 0.7) A.sfx?.('breath_in', { gain: -9 });
    else if (r < 0.85) A.sfx?.('pat', { gain: -20 });
    else { A.cut?.('silence'); setTimeout(() => { if (!D.peakOn && !WW.climax?.running) A.cut?.('restore'); }, 1400); }
  }
  function peekStage(n) {
    const S = stage(); if (!S?.peekAuto) return;
    const o = PEEK[n];
    void o; try { S.peekAuto(false); } catch (e) { /* ignore */ }   // 探头由导演按 ui:occlude 决定（冷却、门槛都在 onOcclude）
  }
  D.peekStage = peekStage;
  function peekAt(target, o = {}) {
    const S = stage(); if (!S?.peekAround || !(o.climax || peekOk())) return false;
    D.occPeekAt = vnow();
    const el = typeof target === 'string' ? document.querySelector(target) : target instanceof Element ? target : null;
    const rect = el || (target && target.left != null ? Object.assign({ px: true }, target) : target && target.w != null ? target : null);   // DOMRect px，或播放器比例 {x, y, w, h}
    if (!rect) return false;
    const po = {}; for (const k of ['side', 'hold', 'ms', 'snap', 'source', 'style']) if (o[k] != null) po[k] = o[k];
    if (!po.source && o.kind) po.source = o.kind;
    po.photoEyes = !!o.photoEyes;   // 平常的探头是她自己画的眼睛；照片眼睛只留给大场面（回放探头、高潮、专注、梗围攻……）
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
    C.later(rand(3500, 5500), () => say(u, D.data.beats?.peek_seen || '她在看什么'));
  }
  // Stage 自己探头的那一下（auto）：同一帧配声
  // 探头的声音归 Audio（out 衣服 + 椅子，hold 呼吸，back 全停）；它没有这一套（没有 peekSound）才由这里配
  function onStagePeek(p = {}) { if (p.kind !== 'peek' || p.phase !== 'out') return; peekNoticed(); }
  // Stage 没有 peekAuto 时自己数：盖住超过 minMs，按这一段的概率探一次
  let occT = 0;
  // ui:occlude {on, source, kind, rect（播放器比例）, faceCovered, freeSide}：occlude.js 每次发的是整个状态（所有遮挡合起来）
  //   9 盖住她的脸就算「没在看」：拍子等着（atmos 自己也按 ui:occlude 挪房间）。三分钟没收到「挪开」就不再算
  //   回放弹窗（§6.1，用户定的）：见 replayPeek。
  //   别的遮挡：S2 起盖住脸的，盖满 PEEK.minMs 后按 PEEK.chance 探；探过一次有冷却；S3 起第一次一定探。
  //   停到东西挪开为止（Stage 在遮挡没了的那一帧硬切回去）。滑出去一半、软键盘有自己的探头；toast 不算
  const PEEK_CD = { 2: 45000, 3: 24000, 4: 14000 };
  const PEEK_SKIP = /^(viewport|keyboard|toast)$/;
  function onOcclude(p = {}) {
    const S = stage();
    D.occVod = p.on !== false && (p.source === 'vod' || p.kind === 'vod' || (p.all || []).some((b) => b.source === 'vod' || b.kind === 'vod'));
    const was = !!D.occluded;
    D.occluded = p.on !== false && !!p.faceCovered;
    if (D.occluded && !was) D.occAt = vnow();
    D.occLast = D.occluded ? p : null;
    if (!D.occluded) { clearTimeout(occT); occT = 0; return; }
    if (!S?.peekAround || st.s5 || st.ended || WW.climax?.running) return;
    if (D.vodPeek || (WW.vod?.cur && document.querySelector('.dlg-vod'))) return;   // 回放弹窗走 replayPeek
    if (occT || st.stage < 2) return;
    const o = PEEK[st.stage]; if (!o) return;
    const cd = PEEK_CD[st.stage] || 30000;
    if (vnow() - (D.occPeekAt || -1e9) < cd) return;
    occT = setTimeout(() => {
      occT = 0;
      const q = D.occLast;
      if (!D.occluded || !q || PEEK_SKIP.test(q.source || '') || q.kind === 'qbox' || miniDockActive() || document.querySelector('.mwrap.mw-qbox, .dlg-qbox') || S.peekState?.on || !peekOk()) return;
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
      if (stage()?.scrollFollow) return;                    // §6.3 #3 舞台自己跟着（走 D.aware），这里不再探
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
  // 6 手指在框上：S4 一次，两秒
  async function fingersBeat() {
    if (!st.beat5_completed || st.said.fingers) return; st.said.fingers = true; save();
    const S = stage(), A = audio();
    A?.sfx?.('chair', { gain: -10 });
    if (S?.edgeFingers) { try { await Promise.race([S.edgeFingers({ ms: 2000 }), sleep(2600)]); return; } catch (e) { /* 退回去 */ } }
    if (ui().fx?.edgeFingers) { try { await Promise.race([ui().fx.edgeFingers({ ms: 2000 }), sleep(2600)]); return; } catch (e) { /* 退回去 */ } }
    // 退路：hand_edge 那张抠图。指节在播放器里面、压着下沿，四根手指从里面垂出来，盖在下面的页面上
    const host = document.getElementById('player'); if (!host || WW.safeMode) return;
    const r = host.getBoundingClientRect(), h = Math.round(r.height * 0.22), edgeY = 0.376;
    const im = new Image(); im.alt = ''; im.setAttribute('aria-hidden', 'true'); im.className = 'ww-fingers';
    im.src = './img/scare/hand_edge.png';
    im.style.cssText = `position:absolute;left:${Math.round(r.left + root.scrollX + r.width * 0.38)}px;top:${Math.round(r.bottom + root.scrollY - h * edgeY)}px;height:${h}px;z-index:40;pointer-events:none;filter:brightness(.85) saturate(.8)`;
    document.body.append(im);
    await sleep(2000);
    im.remove();
  }
  function hairOnPanel() {
    if (st.said.panelHair) return;
    const pan = document.querySelector('.wwg-panel'); if (!pan) return;
    const S = stage(), U = ui();
    const f = S?.hairEdge || U.fx?.hairEdge; if (!f) return;
    st.said.panelHair = true; save();
    audio()?.sfx?.('breath_in', { gain: -10 });
    try { f.call(S?.hairEdge ? S : U.fx, { el: pan, rect: pan.getBoundingClientRect(), ms: 2000 }); } catch (e) { /* ignore */ }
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
  // 11 你把音量拖到 0：S2 起她抬头，嘴在动，一直动到你把声音调回来；调回来时什么都没有（硬切回写字）
  const mute = { on: false };
  function silentTalk() {   // 给 Stage 的 mouth() 一个假的「声音」：说话的节奏（音节、停顿），没有真的声音
    return { fftSize: 256, getFloatTimeDomainData(buf) {
      const t = performance.now() / 1000, word = Math.sin(t * 1.3) + Math.sin(t * 0.47 + 1.7) > -0.4 ? 1 : 0;
      const syl = Math.max(0, Math.sin(t * 2 * Math.PI * 4.2)), a = 0.11 * word * (0.4 + 0.6 * syl);
      for (let i = 0; i < buf.length; i++) buf[i] = a * Math.sin(i * 0.37 + t * 40);
    } };
  }
  function muteOff() {
    if (!mute.on) return; mute.on = false; root.clearInterval(mute.iv);
    const S = stage(); try { S?.mouth?.(null); S?.headTo?.(null); } catch (e) { /* ignore */ }
  }
  function onVolume(p = {}) {
    if (!ui62()) return;
    const S = stage(); if (!S?.mouth) return;
    const v = p.muted ? 0 : +(p.v ?? p.volume ?? 1);
    if (v > 0.001) { muteOff(); return; }
    if (mute.on || st.stage < 2 || st.s5 || st.ended || D.peakOn || D.herAway || D.herStaring || gameBusy() || WW.climax?.running) return;
    mute.on = true;
    try { S.headTo?.('camera', { ms: 900, hold: -1 }); S.mouth(silentTalk()); } catch (e) { mute.on = false; return; }
    // 别的拍子（高潮、她离开座位、盯着你）要用她的时候，让出来
    mute.iv = root.setInterval(() => { if (D.peakOn || D.herAway || D.herStaring || st.s5 || st.ended || WW.climax?.running) muteOff(); }, 500);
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
  // §6.1 回放弹窗：S1 起每次打开，回放开始播放后满 3 秒，她从弹窗左边那条缝里歪头探出来（动画，约 1.3 秒，看得见她在探），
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
    const tok = (D.vodPeek = { id, on: false });
    let t0 = 0, tBase = null;
    const host = () => document.querySelector('.mwrap.mw-vod .dlg-vod, .dlg-vod');
    const gone = () => D.vodPeek !== tok || !WW.vod?.cur || !host()?.isConnected || !(+st.stage >= 2) || !validVodGapRect();
    const back = () => {
      if (!tok.on) return; tok.on = false;
      const S = stage();
      try { S?.peekAround?.(null); if (tok.creep != null && S?.creepPose) S.creepPose(tok.creep); } catch (e) { /* ignore */ }   // 硬切回去写字（坐在原来的位置）
    };
    const tick = () => {
      if (gone()) { back(); if (D.vodPeek === tok) D.vodPeek = null; return; }
      if (!tok.on) {
        const ps = ui().vodPlayer?.state?.();
        // 「真的开始放」：state().playing 一打开就是 true，不算；要看到进度 t 真的往前走了才开始数 3 秒
        if (!t0 && ps && ps.playing && typeof ps.t === 'number') { if (tBase == null) tBase = ps.t; else if (ps.t > tBase + 0.05) t0 = performance.now() - Math.min(1000, (ps.t - tBase) * 1000 / (ps.rate || 1)); }
        const S = stage();
        const free = S?.peekAround && (+st.stage >= 2) && !!validVodGapRect() && !st.s5 && !st.ended && !WW.climax?.running && !D.herStaring && !D.herAway && !S.herHidden && !D.peakOn && !D.rungOn() && !gameBusy();
        if (t0 && performance.now() - t0 >= 3000 && free) {
          const el = host(), pr = document.getElementById('player')?.getBoundingClientRect(), mr = el.getBoundingClientRect();
          // 手机的底部弹层（盖住播放器下半截、左右顶满）：她从上沿那一条里起来；电脑：弹窗左边那条缝
          const side = pr && mr.left <= pr.left + 2 && mr.top > pr.top + 4 ? 'top' : 'left';
          // 她坐到镜头正前方的时候（atmos 的 creep）舞台不让探：先让她回到座位（看不见的那一下），收回来时再放回去
          const k = +S.creep || 0; tok.creep = k > 0.45 && S.creepPose ? k : null;
          try { if (tok.creep != null) S.creepPose(0); } catch (e) { /* ignore */ }
          let ok = false;
          try { S.peekAround(el, { style: 'tilt', side, animate: 0, hold: 'until-release', source: 'replay' }); ok = !!S.peekState?.on; } catch (e) { ok = false; }   // 一帧就在那儿（用户：突然出现）
          if (!ok) ok = peekAt(el, { side, source: 'replay', snap: true, photoEyes: true });
          if (ok) { tok.on = true; D.occPeekAt = vnow(); if (!always && !st.said.replayPeek1) { st.said.replayPeek1 = true; save(); } }   // 没有声音（用户特意要的例外）：回放照常放
          else { if (tok.creep != null) { try { S.creepPose(tok.creep); } catch (e) { /* ignore */ } tok.creep = null; } t0 = performance.now() - 2000; }   // 这会儿探不了：过一秒再试
        }
      }
      root.setTimeout(tick, 200);
    };
    root.setTimeout(tick, 200);
  }
  function watchChips() {
    let sig = '', t0 = 0, b0 = 0;
    bus().on('story:beat', (e) => { if (e?.on) D.beatSeq = (D.beatSeq || 0) + 1; });
    root.setInterval(() => {
      const U = ui().chat, o = U?.options?.() || [], g = o.join('|');
      if (g !== sig) { sig = g; t0 = vnow(); b0 = D.beatSeq || 0; return; }
      if (!o.length || (Z.on && o.some((x) => isZaima(x)))) return;   // 在吗的逼问里那颗一直在
      if (vnow() - t0 > 45000 || (D.beatSeq || 0) > b0) { try { U.setOptions(null); } catch (e) { /* ignore */ } sig = ''; }
    }, 1000);
  }
  // ---------- §6.3 她知道你在干什么：十二条的统一闸门 ----------
  // 别的模块在自己的触发点问 D.aware.may(n)（会掷概率；true 时预留 8 秒），真的做了再报 D.aware.did(n)。
  // 规矩：第一次（存在进度里，刷新不重来）按表必定，之后按概率 + 冷却；同一分钟最多一条（#10 控制台不算）；
  // 剧情吓人的时候（大点、阶梯、在吗逼问、高潮、她盯着你/不在座位）不给；页面看不见不给；这一系列都不配声音。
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
    return D.returnedOn || st.ended || st.s5 || D.hold || !!WW.climax?.running || Z.on || D.peakOn || D.peakQuiet?.() || D.rungOn?.() || D.herStaring || D.herAway || D.beatOn === 'peak' || gameBusy();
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
    V.add({ id: 'today', day, title: fillX(T.title || '陪你自习 · 第{day}天'), lighting: 'night', thumb: T.thumb || './img/room/room_night.jpg', durSec, plays: 0, today: true, endAt: +end }, { top: true });
    D.aware.did(7);
    return true;
  }
  function todayVodLater(n = 0) {
    if (st.stage < 2 || st.ended || ui().vods?.get?.('today')) return;
    if (!todayVod() && n < 40) setTimeout(() => todayVodLater(n + 1), rand(20000, 40000));
  }
  async function todayOpenFail(v) {
    const T = D.data.beats?.today_vod || {};
    const P = ui().vodPlayer;
    if (P?.fail) { try { P.fail(v, { text: T.fail || '视频加载失败' }); return; } catch (e) { /* 退回去 */ } }
    ui().toast?.(T.loading || '正在加载…');
    await sleep(1800);
    ui().toast?.(T.fail || '视频加载失败，请稍后重试');
  }

  // #8 缓冲卡顿：S2、S3 各一次。冻住的那一帧她正看着你；转圈、声音断两三秒；恢复的下一帧她在写字
  async function fakeBuffer() {
    const S = stage(), U = ui(), A = audio(); if (!S) return false;
    if (!D.aware.may(8)) return false;
    const ms = Math.round(rand(2200, 3000));
    D.aware.did(8);
    let rel = null;
    if (S.bufferFreeze) { try { rel = await S.bufferFreeze({ gaze: 'camera' }); } catch (e) { rel = null; } }
    if (!rel) {
      S.gaze?.('camera', { hold: 2000, blink: false });
      await sleep(650);                                      // 先让她抬起头，冻在看着你的那一帧
      S.pause?.(true);
    }
    const sp = bufferSpinner(true);
    try { A?.cut?.('silence', ms); } catch (e) { /* ignore */ }
    await new Promise((r) => root.setTimeout(r, ms));
    if (rel && typeof rel.release === 'function') { try { rel.release({ pose: 'write' }); } catch (e) { /* ignore */ } }
    else if (rel && typeof rel === 'function') { try { rel({ pose: 'write' }); } catch (e) { /* ignore */ } }
    else { S.gaze?.(null); S.headTo?.('desk', { ms: 0, hold: 600 }); S.pause?.(false); }
    bufferSpinner(false, sp);
    try { A?.cut?.('restore'); } catch (e) { /* ignore */ }
    return true;
  }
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
  function bufferLater(stg, n = 0) {
    if (st.stage !== stg || st.ended || ((st.said.awareStage || {})['8:' + stg] || 0) >= 1) return;
    const go = async () => { if (st.stage !== stg) return; if (watching() && !chat().busy && (await fakeBuffer())) return; if (n < 30) bufferLater(stg, n + 1); };
    setTimeout(go, n ? rand(15000, 30000) : rand(70000, 150000));
  }
  function wireAware() {
    wireTypeWait();
    bus().on('story:stage', (e) => {
      const n = +e?.stage || 0;
      // 用不随换段清掉的 setTimeout（各自再查段落）：段落的计时器会在进段时清一遍
      if (n === 2) { setTimeout(() => todayVodLater(), rand(40000, 90000)); bufferLater(2); }
      if (n === 3) bufferLater(3);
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
    wireKickTier();
    bus().on('story:kicked', kickReset);
    const B = bus();
    wireAware();
    watchChips();
    B.on('vod:open', replayPeek);
    B.on('ui:occlude', onOcclude);
    B.on('stage:corrupt', onStagePeek);
    B.on('ui:typingAt', onTypingAt);
    B.on('ui:hoverTarget', onHoverTarget);
    B.on('vod:open', onVodOpen);
    B.on('ui:volume', onVolume);
    document.addEventListener('fullscreenchange', onFullscreenStep);
    document.addEventListener('webkitfullscreenchange', onFullscreenStep);
    watchNarrow();
    watchHalfScroll();
    watchKeyboard();
  }
  // ---------- 冒犯的阶梯（用户 2026-12-08）：玩梗和骂人（脏话、骚扰、骂她或骂常驻）共用一个计数 st.offence ----------
  //   骂人 1 你那条一秒多后被删，她放下笔，硬切盯着你 8 秒，聊天全停；然后冷冷一句「{名字} 你刚说什么」，一个常驻跟一句
  //   骂人 2 删掉，「主播设置了：禁止发送不友善言论」，她「恶心」，27「。」
  //   3 / 4 / 5 和梗的阶梯同一套：网暴刷屏（人数暴涨）→ 拉长 + 喉音；最后一次警告；移出直播间
  //   高潮里、结束以后都不算。后端判出 insult 也走这里（D.onInsult），同一条消息只算一次
  const offenceOff = () => st.stage >= 5 || !!WW.climax?.running || !!st.ended || !!D.hold;
  const offenceSeen = new Set();
  // 一级在演的时候别的拍子都等着（不插进别的怪事、别的台词）
  const RUNG_MS = { 1: 17000, 2: 16000, 3: 32000, 4: 15000, 5: 20000 };
  function offenceStep(id) {
    if (id != null) { if (offenceSeen.has(id)) return 0; offenceSeen.add(id); }
    st.offence = (st.offence || 0) + 1; save();
    D.lastActivity = now();
    D.rungUntil = Math.max(D.rungUntil || 0, vnow() + RUNG_MS[Math.min(st.offence, 5)]);
    bus().emit('story:rung', { n: st.offence, ms: RUNG_MS[Math.min(st.offence, 5)] });
    return st.offence;
  }
  const delMsg = (id, ms) => { if (id != null) chat().later(ms, () => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' })); };
  function offenceTop(n, id) {
    if (n === 3) { delMsg(id, rand(900, 1500)); memeHorror(); return; }
    if (n === 4) { delMsg(id, 700); memeWarn(); return; }
    delMsg(id, 400);
    zKick({ meme: true });
  }
  function onInsult(id, text) {
    if (offenceOff()) return;
    const n = offenceStep(id); if (!n) return;
    const C = chat(), H = D.data.her?.insult || {}, B = D.data.beats?.insult || {}, M = D.data.beats?.meme_ladder || {};
    bus().emit('story:insult', { text, n });
    if (n === 1) {
      delMsg(id, rand(1300, 1800));
      const was = C.chatterOn; C.chatterOn = false; C.stopChatter?.();
      ui().live?.danmaku?.hush?.(16000);
      stage()?.typing?.(false); audio()?.pen?.(false);
      const back = () => { if (!C.chatterOn && !D.peakOn && !WW.climax?.running && !st.ended) C.chatterOn = was; };
      setTimeout(back, 22000);
      C.later(rand(1900, 2500), () => whenWatching(async () => {
        await snapStare(8000);
        await sleep(700);
        await C.herType(C.fill(H.r1 || '{name}你刚说什么'), { raw: true, force: true, glance: false });
        const who = ['小满', '芝士焗饭'].filter((u) => !C.silent.has(u));
        const u = who.length ? pick(who) : null;
        if (u && !shunned()) C.later(rand(1800, 2800), () => { if (!C.silent.has(u)) C.viewerSays(u, u === '小满' ? (B.xiaoman || '?') : (B.cheese || '嘴巴放干净点')); });
        setTimeout(back, 6000);
      }, 6, 1200));
      return;
    }
    if (n === 2) {
      delMsg(id, rand(1200, 1800));
      C.later(rand(2400, 3200), () => { sysLine(M.ban_insult || '主播设置了：禁止发送不友善言论', 'notice'); C.herType(H.r2 || '恶心', { raw: true, force: true }); });
      C.later(rand(5600, 7000), () => { if (!C.silent.has('27')) say('27', '。'); });
      return;
    }
    offenceTop(n, id);
  }
  D.onInsult = onInsult;
  D.rungOn = () => vnow() < (D.rungUntil || 0);
  // 声音的小怪事（audio:oddity，Audio 那边自己排）：大多没人理；偶尔一个常驻打个「?」，没人接
  function onOddity() {
    if (Math.random() > 0.15) return;
    if (offenceOff() || D.peakQuiet() || D.gameOn || creepWait() > 0 || figOn()) return;
    const C = chat();
    const who = ['小满', '芝士焗饭', '夜航'].filter((u) => !C.silent.has(u));
    if (!who.length) return;
    const u = pick(who), line = pick(D.data.beats?.oddity || ['?', '刚什么声音']);
    setTimeout(() => { if (!C.silent.has(u) && !D.peakQuiet() && !offenceOff() && creepWait() <= 0 && !figOn()) C.viewerSays(u, line); }, rand(4000, 6000));
  }
  // ---------- 串子 ----------
  // 不接茬，但每一次都往前推：大家围上来骂；第三段起她把你那条删了；第四段没人帮腔了，她直直看着你说一句只有你懂的话
  function chuanCrowd(first, isMeme) {
    const C = chat(); const n = st.chuan || 1;
    const R = C.data.chatter?.reactions || {};
    const pool = (first ? R.chuan_first : n >= 2 ? R.chuan2 : isMeme ? R.meme : R.chuan) || R.chuan || [];
    const seen = new Set(), picked = [];
    for (const v of pool.slice().sort(() => Math.random() - 0.5)) {
      if (C.silent.has(v.user) || seen.has(v.user)) continue;
      seen.add(v.user); picked.push(v); if (picked.length >= (n >= 2 ? 3 : 2)) break;
    }
    // 梗百科里这条有认得出来的一句（「醒来了是吧」）：第一个开口的人用它，显得大家都认得这个梗、只是不接
    const jab = isMeme && D.lastMeme?.jab?.length ? pick(D.lastMeme.jab) : '';
    if (jab && picked.length) picked[0] = Object.assign({}, picked[0], { text: jab });
    D.lastMeme = null;
    let t = rand(900, 2200);
    for (const v of picked) { C.later(t, () => { if (!C.silent.has(v.user)) C.viewerSays(v.user, C.fill(v.text)); }); t += rand(1400, 3400); }
    return t;
  }
  // 只许她玩梗：鸡叫那一下之后，你一玩梗，还在的人一起骂你，她删掉、盯着你；她自己照样玩梗
  function memeBanned() { return !!st.said.chicken || st.stage >= 3; }
  // 第四段的人群：刷屏骂你，最后整齐地刷「去死吧」，然后一个字一个字变成「她在你后面」，停住
  function mobAttack(o = {}) {
    if (D.mobBusy) return; D.mobBusy = true;
    const M = D.data.chatter?.mob || {};
    const L = ui().live, dm = L?.danmaku, C = chat();
    const fly = (t, op) => { if (dm?.push) dm.push(t, Object.assign({ force: true, speed: 0.75 + Math.random() * 0.1 }, op || {})); else C.viewerSays(pick(M.ids || ['游客4417']), t); };
    const build = rand(10000, 14000);
    C.burstUntil = Date.now() + build + 16000;
    // 一开始一两秒一条，越来越密，十几秒后差不多半秒一条
    let pool = [], t = 300, gap = rand(1200, 1800);
    while (t < build) {
      if (!pool.length) pool = (M.attack || ['…']).slice().sort(() => Math.random() - 0.5);
      const line = pool.pop();
      setTimeout(() => fly(C_fill(line)), t);
      t += gap; gap = Math.max(400, gap * 0.85);
    }
    // 然后每一道都是同一行「去死吧」，齐步走：整齐得不像人打的
    const die = M.die || '去死吧', morph = M.morph || [];
    const wallMs = (3000 + morph.length * 900 + 700) * 2.2;
    let wall = null;
    setTimeout(() => { wall = dm?.wall ? dm.wall(die, { ms: wallMs }) : null; if (!wall) for (let k = 0; k < 6; k++) setTimeout(() => fly(die, { sync: true }), k * 420); }, t);
    t += 3000;
    // 每一行同时换字，一点点变成「她在你后面」
    morph.forEach((m, i) => setTimeout(() => { if (wall) wall.set(m); else for (let k = 0; k < 3; k++) setTimeout(() => fly(m, { speed: 0.8 }), k * 300); }, t + i * 900));
    t += morph.length * 900 + 700;
    setTimeout(() => { wall?.stop?.(); dm?.freeze?.(); if (!WW.safeMode) { stage()?.glitch?.('hiccup', 220); audio()?.glitch?.('freeze', 220); } try { o.onFreeze?.(); } catch (e) { /* ignore */ } }, t);
    setTimeout(() => { wall?.remove?.(); dm?.clear?.(1600); D.mobBusy = false; try { o.onEnd?.(); } catch (e) { /* ignore */ } }, t + (o.onFreeze ? 6400 : 2600));
  }
  const C_fill = (x) => chat().fill(String(x || '').replace(/\{last\}/g, st.lastMsg || '…'));
  D.mobAttack = mobAttack;
  // 戏言成谶（xiyan.js）用的几样：全场静、路人的号、系统行、在线人数；判定拿不准时等后端深查（chat.js 调）
  D.chatHush = chatHush; D.crowdId = crowdId; D.sysLine = sysLine; D.setViewers = setViewers; D.vnow = vnow;
  D.memePending = (tok, rec) => (WW.xiyan?.pending ? WW.xiyan.pending(tok, rec) : Promise.resolve(null));
  // ---------- 梗的阶梯（用户 2026-12-08）：哪一段都算，重复的也算；高潮里、结束以后不算 ----------
  //   1 她「梗小鬼退散」，常驻跟着骂  2 删掉，「主播设置了：禁止刷梗」，她只一句「恶心谁呢」，硬切盯你 8 秒，聊天全停
  //   3 立刻出事：人群（人少也来）涌进来刷屏，人数暴涨，整齐的「去死吧」变成「她在你后面」，定住；定住底下她被拉长、一声喉音
  //   4 最后一次警告：盯着你、一闪，不说话  5 移出直播间（和「在吗」同一条路，只记次数）
  // 2026-12-09 站长批的新设计（v5-lore §8 戏言成谶 / 学舌）：玩梗不再走「梗小鬼退散 → 恶心谁呢 → 围攻 → 踢出」，
  // 交给 xiyan.js：第一次静场 + 她把梗写在纸上圈起来；第二次全场复读、一下全撤回；第三次起名字闪成梗、她用你的名字念一遍、算不敬。
  // 下面的旧阶梯只在 xiyan.js 没载入时兜底
  function memeRound(id, text, info) {
    if (WW.xiyan?.round) { if (!offenceOff()) WW.xiyan.round(id, text, info || D.lastMeme || null); D.lastMeme = null; return; }
    const C = chat(), H = D.data.her?.chuan || {}, M = D.data.beats?.meme_ladder || {};
    const n = offenceStep(id); if (!n) return;
    bus().emit('story:chuan', { text, meme: true, n });
    const del = (ms) => delMsg(id, ms);
    if (n === 1) {
      const t = chuanCrowd(false, true);
      C.later(t + rand(1000, 2200), () => C.herType(H.meme1 || '梗小鬼退散', { raw: true }));
      return;
    }
    if (n === 2) {
      del(rand(1200, 2000));
      const was = C.chatterOn; C.chatterOn = false; C.stopChatter?.();
      ui().live?.danmaku?.hush?.(24000);
      setTimeout(() => { if (!C.chatterOn && !D.peakOn && !WW.climax?.running && !st.ended) C.chatterOn = was; }, 24000);
      C.later(rand(2400, 3200), () => { sysLine(M.ban || '主播设置了：禁止刷梗', 'notice'); C.herType(H.ban || '恶心谁呢', { raw: true, force: true }); });
      C.later(rand(5600, 6600), () => whenWatching(() => snapStare(8000), 3, 1200));
      return;
    }
    offenceTop(n, id);
  }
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
  async function memeHorror() {
    if (D.memeMob) return; D.memeMob = true;
    const U = ui(), C = chat(), S = stage(), A = audio();
    const base = D.viewN || D.headCount || 5;
    setViewers(base + Math.round(rand(380, 620)), 2600);
    U.live?.danmaku?.density?.(0.9);
    const M = D.data.chatter?.mob || {};
    let t = 600, g = 1500;
    C.burstUntil = Date.now() + 30000;
    for (const line of (M.attack || []).slice().sort(() => Math.random() - 0.5).slice(0, 8)) { C.later(t, () => U.chat?.crowd?.(crowdId(true), C_fill(line))); t += g; g = Math.max(500, g * 0.8); }
    mobAttack({
      onFreeze: () => {
        // 黑一下，亮起来她已经正对着镜头，定住：照片眼睛、嘴闭着，不歪头不拉伸（停 6.4 秒）
        U.blackout?.(true); const tk = hushOn();
        S?.headTo?.('camera', { ms: 0, hold: 6400 }); S?.gaze?.('camera', { hold: 6400, blink: false });
        if (!WW.safeMode) S?.photoEyes?.(true, { key: 'memeMob', plate: 'tear' });
        root.setTimeout(() => faceClear(), 240);           // 还黑着：盖在她脸上的那几条弹幕拿掉，其余的照样定着
        root.setTimeout(() => { S?.freeze?.(); U.blackout?.(false); hushOff(tk); A?.croak?.({ level: 2 }); }, 300);
      },
      onEnd: () => {
        S?.photoEyes?.(false, { key: 'memeMob' }); S?.gaze?.(null); S?.headTo?.(null); S?.recover?.();
        setViewers(Math.max(base, Math.round((D.viewN || base) * 0.55)), 9000);
        U.live?.danmaku?.density?.(D.crowdOn ? 0.7 : 0.35);
      },
    });
  }
  // 定住的弹幕里压在她脸上（眼睛）的那几条：直接藏掉（在黑帧里做，看不见它们消失）
  function faceClear() {
    const f = stage()?.faceAt?.(); if (!f || !f.rpx) return 0;
    const x0 = f.px - f.rpx * 1.7, x1 = f.px + f.rpx * 1.7, y0 = f.py - f.rpx * 1.5, y1 = f.py + f.rpx * 1.4;
    let n = 0;
    for (const d of document.querySelectorAll('.dm')) {
      const r = d.getBoundingClientRect();
      if (r.width && r.right > x0 && r.left < x1 && r.bottom > y0 && r.top < y1) { d.style.transition = 'none'; d.style.opacity = '0'; n++; }
    }
    return n;
  }
  async function memeWarn() {
    const S = stage(), U = ui(), A = audio(), dm = U.live?.danmaku;
    const C = chat(); const was = C.chatterOn; C.chatterOn = false; C.stopChatter?.();
    D.herStaring = true;
    try {
      await cutTo('camera', { hold: -1 });
      S?.freezeBody?.(9000, { glance: false });
      dm?.freeze?.();
      await sleep(1800);
      A?.cut?.('silence');
      await sleep(4000);
      A?.cut?.('restore');
      await sleep(600);
      C.herType('。', { raw: true, force: true, glance: false });
      await sleep(3600);
    } finally {
      D.herStaring = false; S?.unfreezeBody?.(); S?.headTo?.(null); dm?.clear?.(1200);
      if (!D.peakOn && !WW.climax?.running && !st.ended) C.chatterOn = was;
    }
  }
  function onChuan(id, text, isMeme, info) {
    if (isMeme) { if (offenceOff()) return; memeRound(id, text, info); return; }
    const C = chat(); const H = D.data.her?.chuan || {};
    st.chuan = (st.chuan || 0) + 1; save();
    const n = st.chuan;
    bus().emit('story:chuan', { text, meme: !!isMeme, n });     // 后端闲聊别接这句、别解释、别说「没听过」
    // 还在的常驻观众一起骂你（每段都骂，次数越多越凶）
    const t = chuanCrowd(false, isMeme);
    if (memeBanned() && id != null) {
      C.later(rand(1800, 3000), () => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }));
    }
    if (st.stage <= 2) {
      if (n === 1 || Math.random() < 0.4) C.later(t + rand(1200, 2600), () => C.herType(n === 1 ? (isMeme ? '梗小鬼退散' : '串子去死吧') : pick(isMeme ? H.meme : H.early) || '串子去死吧', { raw: true }));
      if (st.stage === 2 && st.msgs.length >= 3) toS3();
    } else if (st.stage === 3) {
      if (id != null) C.later(rand(2600, 4200), () => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }));
      if (n === 1) C.later(t + rand(2200, 3600), () => C.herType(pick(H.mid) || '不聊这个'));
      // 她删人了：第三段的「删消息」从小满那条开始，你这条让它早一点
      if (!st.said.xiaomanCut && n >= 2) C.later(rand(9000, 14000), () => xiaomanCut());
    } else {
      // 第四段：还在的人也不接了。你那条被删，她抬头看你，打一句把你往故事里拽的话
      if (id != null) C.later(rand(1800, 3000), () => ui().chat?.replace?.(id, { kind: 'deleted', text: '该消息已被主播删除' }));
      const lines = (H.late || []).filter((l) => !(st.said.chuanLate || []).includes(l));
      const line = lines.length ? pick(lines) : '';
      if (line) { st.said.chuanLate = [...(st.said.chuanLate || []), line]; save(); C.later(rand(3600, 5200), () => C.herType(C.fill(line), { raw: true })); }
      setTimeout(() => whenWatching(() => stare(2, 5000), 4, 1500), rand(6500, 8500));
    }
    D.lastActivity = now();
    void text;
  }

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
    const ph = st.lastName ? st.lastName : pick(S.placeholders || ['比如：小林', '比如：阿柚', '比如：橘子汽水']);
    const strikes = WW.nickname?.strikes?.(localStorage) || 0;
    const r = await ui().nick?.open?.({ placeholder: strikes >= 1 ? '你的名字' : ph, presets: S.presets });
    naming = false;
    if (!r || !(r.name || r.value)) return false;
    st.name = r.name || r.value; st.avatar = r.avatar || 'default'; st.reading = r.reading || D._reading || ''; st.nickStrikes = strikes; st.firstAt = st.firstAt || now();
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
    const res = await WW.nickname.verify(C, value, { endpoint: './api/name', timeoutMs: 4000 });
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
      D.lastActivity = now(); D.inputValue = ''; D.sentAt = now(); D.draftPeak = '';
      D.draftDel = false; D.draftBack = false; D.lastInput = '';
      if (st.ended) return;
      // 追踪丢失那一分钟里你发的话：照样出现在弹幕里（没有人回）
      if (WW.climax?.running) { if (st.name) { chat().show(st.name, text, { self: true, kind: 'self', avatar: st.avatar }); st.msgs.push({ text, at: now() }); save(); } return; }
      if (!st.name) { pendingText = text; askName(); return; }
      chat().send(text, st.name);
    });
    B.on('chat:input', ({ value }) => {
      D.lastActivity = now();
      D.inputValue = value; D.inputAt = now();
      { const pv = chars(D.lastInput || ''), nv = chars(value); if (nv < pv) D.draftDel = true; else if (nv > pv && D.draftDel) D.draftBack = true; D.lastInput = value; }   // 删了又打
      if (D.prereplyArmed && !st.said.prereply && chars(value) >= 3 && D.draftBack) { clearTimeout(D.preT); D.preT = setTimeout(() => { if (D.inputValue && chars(D.inputValue) >= 3) prereply(); }, 2200); }
      trackDraft(value);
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
    B.on('safety', onSafety);

    // 提问箱：记下打了又删的那句（只在页面里，不上传）
    B.on('qbox:draft', ({ value }) => qboxDraft(value));
    B.on('qbox:submit', ({ text }) => qboxSubmit(text));
    B.on('qbox:open', () => { D.qPeak = ''; });

    B.on('modal:open', onModalOpen);
    B.on('modal:close', onModalClose);
    B.on('ui:scroll', onScroll);
    B.on('ui:mini', ({ on, closed }) => { D.mini = !!on; D.miniClosed = !!closed; if (on && !closed) onMini(); else clearTimeout(D.miniT); if (!on) ui().mini?.creep?.(false); });
    B.on('ui:miniHover', onMiniHover);
    B.on('voice:named', onNameCalled);
    B.on('player:pat', onPlayerPat);
    document.addEventListener('pointerdown', (e) => { if (!e.target?.closest?.('#player, #chat input, #chat textarea, .ci-opt, .wwg-panel, .wwg-pop')) D.navAt = now(); }, true);
    document.addEventListener('wheel', (e) => { if (!e.target?.closest?.('#player')) D.navAt = now(); }, { passive: true, capture: true });
    document.addEventListener('touchmove', () => { D.navAt = now(); }, { passive: true, capture: true });
    B.on('ui:route', ({ route }) => { D.route = route; D.lastActivity = now(); if (route && route !== '/' && route !== '#/') D.lastAwayAt = now(); });
    B.on('ui:recs', onRecs);
    B.on('member:hover', onMemberHover);
    B.on('member:leave', () => clearTimeout(D.hoverT));
    B.on('player:pause', onPause);
    B.on('points:redeem', onRedeem);
    B.on('gift:send', onGift);
    B.on('follow', onFollow);
    B.on('banner:ok', async () => {
      closeBanner();
      try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) { /* ignore */ }
      st.notify = 'Notification' in window && Notification.permission === 'granted'; save();
    });
    B.on('banner:no', closeBanner);
    B.on('ui:bell', () => B.emit('banner:ok'));
    B.on('pomodoro:end', onPomodoro);
    B.on('story:sameName', () => { st.sameName = true; save(); checkS4(); });
    B.on('chat:clip', ({ clipId }) => openClip(clipId));
    B.on('vod:moment', ({ id }) => { if (id === 'xiaolin') { st.clipSeen = true; save(); if (st.stage === 2) toS3(true); checkS4(); } });
    B.on('story:qboxAnswered', () => { st.qbox.answered = true; save(); checkS4(); });
    B.on('vod:open', ({ id }) => {
      D.clipOpen = true;
      if (!st.vodsOpened.includes(id)) { st.vodsOpened.push(id); save(); }
      if (st.stage === 2) toS3();
    });
    B.on('vod:close', ({ id }) => { D.clipOpen = false; if (id === 'extra') { D.extraClosedAt = now(); } if (st.clipSeen) sc27Clip(); });
    B.on('games:flamesOut', () => { if (st.stage === 4) toClimax('flames'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) D.hiddenAt = now(); else { D.lastActivity = now(); if (D.hiddenAt && now() - D.hiddenAt > 2000) D.backAt = now(); } });
    document.documentElement.addEventListener('mouseleave', () => { D.mouseOutAt = now(); });

    ['mousemove', 'keydown', 'wheel', 'touchstart', 'click'].forEach((e) => window.addEventListener(e, () => { D.lastActivity = now(); }, { passive: true }));
    window.addEventListener('pagehide', () => { st.lastLeave = now(); save(); });
  }

  // ---------- 提问箱 ----------
  // 打了又删的那句只在页面里记，不上传。她回答它用的是按问题类型写好的回答，不复述问题。
  function qboxDraft(value) {
    const v = String(value || '');
    const peak = D.qPeak || '';
    if (chars(v) > chars(peak)) { D.qPeak = v; return; }
    // 删掉了大半（或者全选了重打）：记下删之前的那句
    if (chars(peak) >= 4 && chars(v) <= chars(peak) * 0.4) { D.qDeleted = peak.trim(); D.qPeak = v; return; }
    if (!peak.startsWith(v)) D.qPeak = v;
  }
  function qType(q) {
    if (/ai|AI|人工智能|机器人|真人|程序/.test(q)) return 'ai';
    if (/为什么|为啥|怎么会|干嘛要/.test(q)) return 'why';
    if (/什么时候|几点|多久|哪天|多长时间|多大了|几岁/.test(q)) return 'when';
    if (/哪里|哪儿|在哪|哪个城市|哪个学校|住哪/.test(q)) return 'where';
    if (/谁/.test(q)) return 'who';
    if (/怎么|如何|怎样|咋/.test(q)) return 'how';
    if (/吗|么|是不是|会不会|能不能|有没有|可不可以|要不要|喜不喜欢|[？?]$/.test(q)) return 'yesno';
    if (/什么|啥/.test(q)) return 'what';
    return 'other';
  }
  async function qboxSubmit(text) {
    const C = chat(), Q = ui().qbox;
    const t = String(text || '').trim();
    // 只拦乱按、全是符号的；「像一句话」（带问号、吗呢结尾、你是谁）是昵称的规矩，问题本来就是一句话
    const v = D.nameRules ? WW.nickname.check(D.nameRules, t.slice(0, 12)) : null;
    if (!t || (v && v.category === 'junk' && v.why !== 'sentence')) { Q?.hint?.('好好问嘛'); return; }
    st.qbox.used = true; st.qbox.submitted.push(t); save();
    const deleted = D.qDeleted && D.qDeleted !== t && !t.startsWith(D.qDeleted) && !st.qbox.answered ? D.qDeleted : '';
    D.qDeleted = ''; D.qPeak = '';
    const board = !!WW.qbox?.boardOn?.();              // 第二段起提问箱是笔仙板（qbox.js）：这次打开显示的是板子
    if (st.stage === 2) toS3();
    // 在提问箱（纸上）写「请回」= 在聊天里打「请回」：一个仪式两扇门。能送就走真的送（「你确定吗」[确定][……]），板子上的笔跟着结果走
    const ritual = SENDOFF.test(t) && st.stage >= 3 && st.stage < 5 && sendRuleOk() && !D.pendingAnswer && !st.said.sendoff && !WW.climax?.running;
    if (ritual) sendoff();
    if (board) { D.qboxBusyUntil = now() + 30000; return WW.qbox.ask(t, { deleted, sendoff: ritual }); }
    if (ritual) return;   // 笔在纸上写答案；写完 qbox.js 把 qboxBusyUntil 收到 +3 秒
    let n = 2; Q?.setQueue?.(n);
    const step = () => { n--; Q?.setQueue?.(Math.max(0, n)); if (n > 0) setTimeout(step, rand(7000, 11000)); else setTimeout(answer, rand(1500, 3000)); };
    setTimeout(step, rand(7000, 11000));
    async function answer() {
      if (WW.climax?.running || st.ended) return;
      const q = deleted || t;
      D.qboxBusyUntil = now() + 22000;                  // 念了问题就等她答完，别让游戏邀请插进来
      const bc = WW.qbox?.classifyQuestion?.(q) || null;
      if (bc && (bc.type === 'pin_refuse' || bc.type === 'out_of_frame')) {
        C.show('寞寞', '（提问箱）问：' + q, { kind: 'qbox', her: true, silentPing: false });
        stage()?.play?.(bc.motion, { now: true, force: true });
        await sleep(950);
        await C.herType(bc.line, { raw: true, force: true });
        bus().emit('story:qboxAnswered', { boundary: bc.type });
        D.qboxBusyUntil = now() + 3000;
        return;
      }
      C.show('寞寞', '（提问箱）问：' + q, { kind: 'qbox', her: true, silentPing: false });
      await sleep(rand(1500, 2500));
      if (deleted) {
        const ty = qType(deleted);
        const QD = C.data.her?.qbox_deleted || {};
        // 先按关键词（qa.json 的 deleted.keyed）：问「在吗」就是「我在」，问「身后」就是「没有呀」
        const keyed = (D.data.qa?.deleted?.keyed || []).find((e) => { try { return new RegExp(e.k, 'i').test(deleted); } catch (x) { return false; } });
        const pool = keyed?.a?.length ? keyed.a : ty === 'ai' ? (C.data.her?.ai || ['嗯？我是寞寞呀']) : QD[ty] || QD.other || ['嗯嗯看到了'];
        await C.herType(pick(pool), { force: true });
        bus().emit('story:qboxAnswered', { deleted: true });
      } else {
        await C.respond({ id: 'q', user: st.name || '匿名', text: t, self: true }, 'qbox', { kind: 'qbox', question: t });
      }
      D.qboxBusyUntil = now() + 3000;
    }
  }
  // 没用过提问箱也没翻回放：她知道你取名时打了又删的那个名字
  function nickDraftBeat() {
    if (st.qbox.used || st.sameName || st.said.nickDraft || !st.name) return;
    const cand = (st.nickDrafts || []).filter((d) => d && d !== st.name && !st.name.includes(d) && !d.includes(st.name) && chars(d) >= 2);
    const d = cand[cand.length - 1];
    if (!d || (D.nameRules && !WW.nickname.check(D.nameRules, d).ok)) return;
    st.said.nickDraft = true; save();
    whenWatching(async () => { await chat().herType(d + '？', { raw: true, force: true }); bus().emit('story:qboxAnswered', { nick: true }); }, 10, 3000);
  }

  // ---------- 越过遮挡 ----------
  const modalLog = [];
  function onModalOpen({ kind }) {
    D.modalOpen = true;
    modalLog.push({ kind, at: now() });
    while (modalLog.length && now() - modalLog[0].at > 10000) modalLog.shift();
    if (modalLog.filter((m) => m.kind === kind).length > 2) D.peekBanned = true;    // 你在试它
    if (!st.beat5_completed || st.stage !== 4 || D.peekBanned || st.peeks.modal >= 2 || WW.climax?.running) return;
    if (kind === 'nick' || kind === 'safety' || kind === 'qbox') return;
    clearTimeout(D.peekT);
    D.peekT = setTimeout(() => {
      if (!D.modalOpen || document.hidden || miniDockActive() || document.querySelector('.mwrap.mw-qbox, .dlg-qbox')) return;
      const r = ui().modalGapRect?.();
      if (!r || r.width < 48 || r.height < 8) return;
      st.peeks.modal++; save();
      D.peeking = 'modal';
      stage()?.peek?.(r, { ms: 1000 }); audio()?.peek?.();
    }, rand(900, 1600));
  }
  function onModalClose() {
    D.modalOpen = false;
    clearTimeout(D.peekT);
    if (D.peeking === 'modal') { D.peeking = null; stage()?.unpeek?.({ ms: 10 }); }
  }
  function onScroll({ playerRect }) {
    D.lastActivity = now();
    if (D.lookHold) { D.lookHold = false; stage()?.gaze?.('desk'); }
    if (!st.beat5_completed || st.stage !== 4 || D.peekBanned || WW.climax?.running) return;
    const host = document.getElementById('player');
    if (!host || !playerRect) return;
    const full = host.getBoundingClientRect().height || 1;
    const h = playerRect.height ?? (playerRect.bottom - playerRect.top);
    const strip = h > 18 && h < full * 0.4;
    clearTimeout(D.scrollT);
    if (strip && D.peeking !== 'scroll' && st.peeks.scroll < 2) {
      D.scrollT = setTimeout(() => {
        st.peeks.scroll++; save();
        D.peeking = 'scroll';
        stage()?.peek?.(playerRect, { ms: 1000 }); audio()?.peek?.();
      }, 450);
    } else if (!strip && D.peeking === 'scroll') {
      D.peeking = null; stage()?.unpeek?.({ ms: 10 });
    }
  }

  // ---------- 猜你喜欢：坏掉的那几格点了也有东西（以前点了没反应） ----------
  // 第868天原片 → 第868天的回放，停在小林那一刻前；第1031天 → 今天的回放（有的话），没有就卡一下，缩略图变成她空着的椅子；
  // 别的坏格子 → 「视频不存在或已被删除」，那一格从此不在了
  function recCards() { return [...document.querySelectorAll('.recs .rec')]; }
  function chairSrc() { return `./img/room/room_${(WW.lightNow?.() || 'night') === 'day' ? 'day' : 'night'}.jpg`; }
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
    if (!p.corrupted) return;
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
  // ---------- 暂停：第四段起，她的头慢慢抬起来看镜头 ----------
  function onPause({ paused }) {
    stage()?.pause?.(!!paused);
    if (paused && st.stage >= 4 && !st.pauseStare && !WW.climax?.running) {
      st.pauseStare = true; save();
      setTimeout(() => stage()?.gaze?.('camera', { hold: 600000, blink: false, slow: true }), 900);
      D.pauseStaring = true;
    } else if (!paused && D.pauseStaring) {
      D.pauseStaring = false; stage()?.gaze?.('desk');
    }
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
    if (key === 'look') {
      st.looks++; save();
      if (st.stage < 4) {
        stage()?.gaze?.('camera', { hold: 3000 });
        setTimeout(() => stage()?.expression?.('soft_smile', 0.3, 1600), 1500);
        setTimeout(() => stage()?.gaze?.('desk'), 3200);
      } else {
        // 三秒到了也不低头，一直看着，直到你切走或者往下翻
        D.lookHold = true;
        stage()?.gaze?.('camera', { hold: 600000, blink: false });
        const off = () => { if (D.lookHold) { D.lookHold = false; stage()?.gaze?.('desk'); } };
        document.addEventListener('visibilitychange', function f() { if (document.hidden) { off(); document.removeEventListener('visibilitychange', f); } });
      }
    }
  }

  // ---------- 礼物和关注 ----------
  function onGift(p) {
    if (p && p.perks) { wishCocoa(st.name || '你'); return; }   // perks.js 管回应，心愿单这里加
    const C = chat();
    st.gifts++; save();
    ui().chat?.push?.({ kind: 'gift', user: st.name || '你', gift: '热可可', count: 1, self: true, time: new Date() });
    wishCocoa(st.name);
    if (st.gifts === 1) ui().chat?.setSelf?.({ badge: '雾里 Lv.1' });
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
  function onPomodoro({ mode }) {
    const C = chat();
    if (mode === 'focus') {
      D.pomo = { mode: 'break', endsAt: now() + 5 * 60000 };
      audio()?.sfx?.('bell');
      if (st.stage < 5) { stage()?.mode?.('break'); setTimeout(() => C.herType(pick(C.data.her?.break) || '休息一下', { force: true }), 2200); }
      D.musicIdx = audio()?.music?.current?.()?.idx ?? 0;
      if (st.stage < 4) audio()?.music?.play?.(Math.floor(Math.random() * 2), { list: 'break' });
    } else {
      D.pomo = { mode: 'focus', endsAt: now() + 25 * 60000 };
      stage()?.mode?.('study');
      if (st.stage < 5) setTimeout(() => C.herType(pick(C.data.her?.back) || '回来了', { force: true }), 1500);
      if (st.stage < 4) audio()?.music?.play?.((D.musicIdx || 0) + 1, { list: 'now' });
    }
    ui().live?.setPomodoro?.(D.pomo);
  }

  // ---------- 安全：跳出故事 ----------
  function onSafety() {
    D.hold = true; st.safety = true; save();
    clearStageTimers();
    const s = D.data.site?.safety || {};
    const box = document.createElement('div');
    box.className = 'ww-safety';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<div class="ww-safety-card"><h3></h3><div class="b"></div><button type="button"></button></div>`;
    box.querySelector('h3').textContent = s.title || '先停一下';
    const b = box.querySelector('.b');
    for (const p of (s.body || ['这个网站是一个虚构的互动故事，回复是程序生成的。', '如果你最近很难受，或者有伤害自己的想法，可以打全国心理援助热线 12356，跟专业的人聊一聊。', '如果情况紧急，请马上打 120 或 110。'])) { const el = document.createElement('p'); el.textContent = p; b.append(el); }
    box.querySelector('button').textContent = s.close || '我知道了';
    box.querySelector('button').onclick = () => box.remove();
    Object.assign(box.style, { position: 'fixed', inset: '0', background: 'rgba(20,20,24,.55)', display: 'grid', placeItems: 'center', zIndex: 99999 });
    const card = box.querySelector('.ww-safety-card');
    Object.assign(card.style, { background: '#fff', color: '#222', maxWidth: '420px', padding: '24px 28px', borderRadius: '10px', font: '15px/1.7 system-ui, sans-serif' });
    document.body.append(box);
    // 这一场之后不再有任何吓人的东西
    chat().mimic = false;
  }

  // ---------- 回访：每次只用两三个 ----------
  function revisitTouches() {
    const pool = [];
    pool.push(() => { if (!chat().silent.has('小满') && st.firstMsg && st.lastLeave && now() - st.lastLeave > 600000 && !D.rungOn()) chat().later(rand(8000, 16000), () => chat().viewerSays('小满', '你也又来了啊')); });   // 刷新一下不算「又来了」
    if (st.name) pool.push(() => { /* 已经在开场比加载还早地显示了进场提示 */ });
    pool.push(() => ui().members?.setWatchExtra?.(st.name, now() - (st.firstAt || now())));
    for (let i = 0; i < 2 && pool.length; i++) pool.splice(Math.floor(Math.random() * pool.length), 1)[0]();
  }

  D.start = start;
  D.REGULARS = REGULARS;
  D.REG_INFO = REG_INFO;
  D.at = at;
  D.whenWatching = whenWatching;
  D.goQuiet = goQuiet;
  D.sticky = sticky;
  D.crowdSay = crowdSay;
  D.crowdIds = () => [...(D._seen || [])].slice(-40);
  // ?dev 才有：跳段、单跑一拍、直接进高潮、强制某个结局（配 &pace=0.2 缩短等待）
  if (DEV) {
    const BEATS = { penDropBeat, neckSnapBeat, dm27DesyncBeat, tryAct4Gambit, tablemateBeat, firstCroak, rustWater, hotpotPost, hotpotTwist, handGlimpse, camTo, falseAlarm, lightningChair, hairStrand, lookPastBeat, calm, underDeskBeat, armInputShape, hushThenTwo,
      climbBack, waterGo, cheeseLeave, crowdArrive, giftTip, day1Unlock, camTile, chapterCard, dolls, n27Leave, eyecareBeat, rustPayoff, stopMotionLoop,
      memeRound: (t) => memeRound(null, t || '鸡你太美'), memeHorror, memeWarn, snapStare, freezeBeat, chickenBeat, captionName,
      fingersBeat, hairOnPanel, peekAt, screamHit, onInsult, precedentHello, precedentBeat, returnedBeat, kickedEntry, afterKickVod,
      rule27Beat, juziHint, crowdImage, sendRuleOk };
    D.dev = {
      pace: DEVK,
      st: () => st,
      skipIntro(name) {
        if (!st.name) { st.name = name || '阿青'; save(); ui().chat?.setSelf?.({ name: st.name, avatar: st.avatar }); }
        Object.assign(st.said, { youth: true, hello: true, zaima: true, penDrop: true });
        st.beat5_completed = true; WW.runState?.patch?.({ beat5_completed: true });
        st.firstMsg = st.firstMsg || '你好'; save();
        zStop();
        document.querySelectorAll('.dlg-youth .yt-ok').forEach((b) => b.click());
        try { ui().sys?.tip?.close?.(); } catch (e) { /* ignore */ }
      },
      stage(n, o = {}) {
        D.dev.skipIntro(o.name);
        clearStageTimers(); D.hold = false;
        if (n >= 5) return D.dev.climax(o);
        enter(n, { resume: true });
        return st.stage;
      },
      beat(name, ...a) { const f = BEATS[name]; if (!f) throw new Error('no beat ' + name); return f(...a); },
      climax(o = {}) { D.dev.skipIntro(o.name); clearStageTimers(); st.stage = 4; save(); return WW.climax?.run?.(D, o); },
      // 'A-answered' | 'A-refused' | 'B'
      force(ending, o = {}) {
        save();
        if (ending === 'A-answered') {
          if (WW.climax) WW.climax.testAnswer = 'answered';
          return D.dev.climax(Object.assign({ skipModal: true, skipGUM: true, decision: 'agree' }, o));
        }
        if (WW.climax) WW.climax.testAnswer = 'refused';
        return D.dev.climax(Object.assign({
          skipModal: true,
          skipGUM: true,
          decision: 'refuse',
          autoReconnect: true,
          autoReturnPen: true,
          autoWinTug: ending === 'B',
          autoLoseRound: ending === 'A-refused' ? 5 : undefined,
        }, o));
      },
    };
  }
  WW.director = D;
})(window);
