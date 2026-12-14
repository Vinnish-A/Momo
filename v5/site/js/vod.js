// 回放：列表、播放器里的第二个舞台、弹幕回放、进度条预览、同名观众、高能进度条、切片（openClip）、
// 第 0 天 360p 原始试播界面（动态 0F:RR 时长 + 21:44 黄圆珠笔特写 + 仅「在吗」在线）、
// 第 412 / 655 / 868 天已故观众回放私聊触发（4.5s 真相透露 → 寞寞顿住盯镜头 → 原地抹除为 [该消息已被删除]）、
// 1030 天全量归档确定性合成播放，以及 momo_v5_run_state（真门 0F:RR + 亲密度榜 1–9 名四位已故账号名次派生 1F 密码）。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const ui = () => WW.ui, bus = () => WW.bus, chat = () => WW.chat;
  const now = () => Date.now();
  const doc = root.document;
  const norm = (s) => (typeof s === 'string' ? s.replace(/雾雾/g, '寞寞') : s);

  const V = { list: [], clips: {}, cur: null, stage: null, D: null, wired: false, pendingSeek: null };
  // ---------- v5 Seeded Run State (#20 Intimacy Board 1-9 PIN + E10-E20 + 6 Save Slots) ----------
  const RUN_STATE_KEY = 'momo_v5_run_state';
  const SAVE_SLOTS_KEY = 'momo_v5_save_slots_v1';
  const SESSION_TAINTS_KEY = 'momo_v5_session_taints';

  function seedRng(seedStr) {
    let h = 2166136261 >>> 0;
    const s = String(seedStr || 'momo_v5');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return mulberry32(h || 20261213);
  }

  function mulberry32(a) {
    let t = (a >>> 0) || 20261213;
    return function () {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function loadSessionTaints() {
    const def = { qboxSolutionNotAsked: true, door1fFirstTry: true, nonTrueRoomsEntered: 0, saw1fInnerNotice: false };
    try {
      const raw = root.sessionStorage && root.sessionStorage.getItem(SESSION_TAINTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            qboxSolutionNotAsked: parsed.qboxSolutionNotAsked !== false,
            door1fFirstTry: parsed.door1fFirstTry !== false,
            nonTrueRoomsEntered: Math.max(0, +parsed.nonTrueRoomsEntered || 0),
            saw1fInnerNotice: Boolean(parsed.saw1fInnerNotice),
          };
        }
      }
    } catch (e) { /* ignore */ }
    return def;
  }

  function saveSessionTaints(patch, allowReset = false) {
    const cur = allowReset
      ? { qboxSolutionNotAsked: true, door1fFirstTry: true, nonTrueRoomsEntered: 0, saw1fInnerNotice: false }
      : loadSessionTaints();
    if (patch && typeof patch === 'object') {
      if (allowReset) {
        if (patch.qboxSolutionNotAsked != null) cur.qboxSolutionNotAsked = Boolean(patch.qboxSolutionNotAsked);
        if (patch.door1fFirstTry != null) cur.door1fFirstTry = Boolean(patch.door1fFirstTry);
        if (patch.nonTrueRoomsEntered != null) cur.nonTrueRoomsEntered = Math.max(0, +patch.nonTrueRoomsEntered || 0);
        if (patch.saw1fInnerNotice != null) cur.saw1fInnerNotice = Boolean(patch.saw1fInnerNotice);
      } else {
        // Monotonic taint rules: reloading a save slot within a session NEVER scrubs taints!
        if (patch.qboxSolutionNotAsked === false) cur.qboxSolutionNotAsked = false;
        if (patch.door1fFirstTry === false) cur.door1fFirstTry = false;
        if (patch.nonTrueRoomsEntered != null) cur.nonTrueRoomsEntered = Math.max(cur.nonTrueRoomsEntered, Math.max(0, +patch.nonTrueRoomsEntered || 0));
        if (patch.saw1fInnerNotice === true) cur.saw1fInnerNotice = true;
      }
    }
    try { root.sessionStorage && root.sessionStorage.setItem(SESSION_TAINTS_KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ }
    return cur;
  }

  const DECEASED_CHRONO = [
    { name: '原主播', day: 0, vodId: 'd0001', deceased: true, isOldHost: true, legacyHost: true, avatar: 'emptydoor', level: 0, hours: 24744, note: '初代房主 · 第 0 天' },
    { name: '橘子汽水', day: 412, vodId: 'd0412', deceased: true, avatar: 'cocoa', level: 16, hours: 14856, note: '第 412 天后静默挂机' },
    { name: '阿柚', day: 655, vodId: 'd0655', deceased: true, avatar: 'umbrella', level: 19, hours: 9024, note: '第 655 天后静默挂机' },
    { name: '小林', day: 868, vodId: 'd0868', deceased: true, avatar: 'lamp', level: 22, hours: 3912, note: '第 868 天连麦中断' },
  ];
  // Build 9-entry Intimacy Board (ranks 1..9) mixing 5 live regulars + 4 deceased accounts at their exact seeded ranks
  const RANK_DAYS_TABLE = [1031, 1028, 964, 886, 772, 654, 518, 411, 286];
  const LIVE_BOARD_ACTORS = [
    { name: '在吗', av: 'zaima', lv: 30, deceased: false },
    { name: '27', av: 'n27', lv: 26, deceased: false },
    { name: '夜航', av: 'yehang', lv: 25, deceased: false },
    { name: '芝士焗饭', av: 'cheese', lv: 22, deceased: false },
    { name: '小满', av: 'xiaoman', lv: 19, deceased: false },
  ];
  function buildIntimacyBoardFromRanks(doorPinRanks, seed) {
    const prng = mulberry32((seed >>> 0) ^ 0x51F2A9);
    const byRank = new Array(10).fill(null);
    byRank[doorPinRanks.host0] = { rank: doorPinRanks.host0, name: '原主播', av: 'default', lv: 28, deceased: true, isOldHost: true, incidentDay: 0 };
    byRank[doorPinRanks.juzi412] = { rank: doorPinRanks.juzi412, name: '橘子汽水', av: 'default', lv: 24, deceased: true, incidentDay: 412 };
    byRank[doorPinRanks.ayou655] = { rank: doorPinRanks.ayou655, name: '阿柚', av: 'default', lv: 23, deceased: true, incidentDay: 655 };
    byRank[doorPinRanks.xiaolin868] = { rank: doorPinRanks.xiaolin868, name: '小林', av: 'default', lv: 21, deceased: true, incidentDay: 868 };

    const livePool = LIVE_BOARD_ACTORS.slice();
    for (let i = livePool.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      const tmp = livePool[i]; livePool[i] = livePool[j]; livePool[j] = tmp;
    }
    const HOURS_BY_NAME = {
      '原主播': 24744, '在吗': 24744, '橘子汽水': 14856, '阿柚': 9024,
      '夜航': 7410, '27': 6820, '芝士焗饭': 5290, '小满': 4180, '小林': 3912,
    };
    const AV_BY_NAME = {
      '原主播': 'emptydoor', '在吗': 'zaima', '橘子汽水': 'cocoa', '阿柚': 'umbrella',
      '小林': 'lamp', '夜航': 'yehang', '27': 'default', '芝士焗饭': 'zhishi', '小满': 'xiaoman',
    };
    let li = 0;
    const out = [];
    for (let rk = 1; rk <= 9; rk++) {
      const entry = byRank[rk] || Object.assign({ rank: rk }, livePool[li++]);
      entry.rank = rk;
      entry.days = RANK_DAYS_TABLE[rk - 1];
      entry.legacyHost = Boolean(entry.isOldHost || entry.legacyHost || entry.name === '原主播');
      entry.level = entry.legacyHost ? 0 : (entry.level != null ? entry.level : (entry.lv || 18));
      entry.avatar = AV_BY_NAME[entry.name] || entry.avatar || entry.av || 'default';
      entry.hours = HOURS_BY_NAME[entry.name] || (entry.days * 8);
      entry.score = Math.max(18000, 106800 - rk * 7320);
      out.push(entry);
    }
    return out;
  }

  function createFreshRunState(seedOpt, slotOpt = 1) {
    const seed = ((seedOpt != null ? Number(seedOpt) : (now() ^ Math.floor(Math.random() * 0xFFFFFFFF))) >>> 0) || 20261213;
    const prng = mulberry32(seed);
    const floors = [3, 4, 5, 6];
    let F = floors[Math.floor(prng() * floors.length)];
    let RR = 3 + Math.floor(prng() * 12); // 3..14 middle corridor rooms
    if (F === 3 && RR === 14) RR = 11;    // 0314 is the lit safe room, never the true room!
    const rrStr = String(RR).padStart(2, '0');
    const label = String(F) + rrStr;
    const code = '0' + F + rrStr;
    const vodDurSec = F * 60 + RR;

    // Pick 4 distinct ranks in 1..9 for Day 0 (原主播), Day 412 (橘子汽水), Day 655 (阿柚), Day 868 (小林)
    const pool1to9 = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = pool1to9.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      const tmp = pool1to9[i]; pool1to9[i] = pool1to9[j]; pool1to9[j] = tmp;
    }
    const doorPinRanks = {
      host0: pool1to9[0],
      juzi412: pool1to9[1],
      ayou655: pool1to9[2],
      xiaolin868: pool1to9[3],
    };
    const doorPin = `${doorPinRanks.host0}${doorPinRanks.juzi412}${doorPinRanks.ayou655}${doorPinRanks.xiaolin868}`;
    const intimacyBoard = buildIntimacyBoardFromRanks(doorPinRanks, seed);
    const taints = loadSessionTaints();

    return {
      version: 6,
      seed,
      activeSlot: Math.min(6, Math.max(1, +slotOpt || 1)),
      createdAt: now(),
      apexTainted: false,
      trueRoom: { floor: F, room: RR, label, code, vodDurSec, durText: '0' + F + ':' + rrStr },
      doorPinRanks,
      doorPin,
      intimacyBoard,
      pin1F: doorPin,
      intimacyRanks: intimacyBoard,
      runSeed: String(seed),
      beat5_completed: false,
      cheeseAlive: false,
      agreedActors: [],
      agreedSignalWords: {},
      knowsOthersExiting: false,
      prematureSignalMisfired: false,
      misfiredDeadActors: [],
      tablemateEvasionCount: 0,
      deadDmIntercepted: {},
      convictionMargin: {},
      exitedActors: [],
      taints,
    };
  }

  function isValidNewPin(pin, ranks) {
    if (typeof pin !== 'string' || !/^[1-9]{4}$/.test(pin)) return false;
    if (new Set(pin.split('')).size !== 4) return false;
    if (!ranks || typeof ranks !== 'object') return false;
    const expected = `${ranks.host0 || ''}${ranks.juzi412 || ''}${ranks.ayou655 || ''}${ranks.xiaolin868 || ''}`;
    return expected === pin;
  }

  function normalizeRunState(s) {
    if (!s || typeof s !== 'object') return null;
    if (!s.trueRoom || ![3, 4, 5, 6].includes(+s.trueRoom.floor) || +s.trueRoom.room < 3 || +s.trueRoom.room > 14) return null;
    if (!isValidNewPin(s.doorPin, s.doorPinRanks)) return null;
    let F = +s.trueRoom.floor, RR = +s.trueRoom.room;
    if (F === 3 && RR === 14) RR = 11;
    const rrStr = String(RR).padStart(2, '0');
    s.seed = (Number(s.seed) >>> 0) || 20261213;
    s.activeSlot = Math.min(6, Math.max(1, +s.activeSlot || 1));
    s.trueRoom = { floor: F, room: RR, label: String(F) + rrStr, code: '0' + F + rrStr, vodDurSec: F * 60 + RR, durText: '0' + F + ':' + rrStr };
    if (!Array.isArray(s.intimacyBoard) || s.intimacyBoard.length !== 9) {
      s.intimacyBoard = buildIntimacyBoardFromRanks(s.doorPinRanks, s.seed);
    s.intimacyRanks = s.intimacyBoard;
    s.pin1F = s.doorPin;
    if (!s.runSeed) s.runSeed = String(s.seed);
    }
    if (!Array.isArray(s.agreedActors)) s.agreedActors = [];
    if (!s.agreedSignalWords || typeof s.agreedSignalWords !== 'object') s.agreedSignalWords = {};
    s.knowsOthersExiting = Boolean(s.knowsOthersExiting);
    s.prematureSignalMisfired = Boolean(s.prematureSignalMisfired);
    if (!Array.isArray(s.misfiredDeadActors)) s.misfiredDeadActors = [];
    s.tablemateEvasionCount = Math.max(0, Math.min(3, +s.tablemateEvasionCount || 0));
    if (!s.deadDmIntercepted || typeof s.deadDmIntercepted !== 'object') s.deadDmIntercepted = {};
    if (!Array.isArray(s.exitedActors)) s.exitedActors = [];
    if (!s.convictionMargin || typeof s.convictionMargin !== 'object') s.convictionMargin = {};
    // Always merge monotonic session-level taints on read
    s.taints = saveSessionTaints(s.taints || {}, false);
    return s;
  }

  function syncRunStateToBackend(s) {
    if (!s || !WW.mogents?.syncSessionState) return;
    const t = s.taints || loadSessionTaints();
    WW.mogents.syncSessionState({
      seed: s.seed,
      active_slot: s.activeSlot || 1,
      door_pin: s.doorPin,
      door_pin_ranks: s.doorPinRanks,
      true_room: s.trueRoom?.code || '0411',
      exited_actors: s.exitedActors || [],
      qbox_solution_not_asked: t.qboxSolutionNotAsked,
      door_1f_first_try: t.door1fFirstTry,
      non_true_rooms_entered: t.nonTrueRoomsEntered,
      saw_1f_inner_notice: t.saw1fInnerNotice,
    }).catch(() => {});
  }

  function loadRunState() {
    try {
      const raw = root.localStorage.getItem(RUN_STATE_KEY);
      if (raw) {
        const norm = normalizeRunState(JSON.parse(raw));
        if (norm) return norm;
      }
    } catch (e) { /* ignore */ }
    const fresh = createFreshRunState();
    try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
    return fresh;
  }

  const runStateApi = {
    KEY: RUN_STATE_KEY,
    DECEASED_CHRONO,
    get() { return loadRunState(); },
    patch(p) {
      const cur = loadRunState();
      if (p && typeof p === 'object') {
        if (p.taints) {
          cur.taints = saveSessionTaints(p.taints, false);
          const copy = Object.assign({}, p);
          delete copy.taints;
          Object.assign(cur, copy);
        } else {
          Object.assign(cur, p);
        }
      }
      cur.taints = loadSessionTaints();
      try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ }
      cur.pin1F = cur.doorPin;
      cur.intimacyRanks = cur.intimacyBoard;
      syncRunStateToBackend(cur);
      try { bus()?.emit('runstate:changed', cur); } catch (e) { /* ignore */ }
      return cur;
    },
    getTaints() { return loadSessionTaints(); },
    taint(patch) {
      const nextT = saveSessionTaints(patch, false);
      const cur = loadRunState();
      cur.taints = nextT;
      try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(cur)); } catch (e) { /* ignore */ }
      syncRunStateToBackend(cur);
      return nextT;
    },
    reset(seedOpt, opts = {}) {
      if (opts.resetTaints) saveSessionTaints({}, true);
      const curSlot = opts.slot || loadRunState().activeSlot || 1;
      const fresh = createFreshRunState(seedOpt, curSlot);
      try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
      syncRunStateToBackend(fresh);
      if (V.D) { try { V.refreshDay0(); } catch (e) { /* ignore */ } }
      try { WW.board?.paint?.(); } catch (e) { /* ignore */ }
      try { bus()?.emit('runstate:changed', fresh); } catch (e) { /* ignore */ }
      return fresh;
    },
    resetForSeed(seed) { return this.reset(seed, { resetTaints: true }); },
    syncBackend() { syncRunStateToBackend(loadRunState()); },
  };
  WW.runState = runStateApi;
  const _bootRunState = loadRunState();
  setTimeout(() => syncRunStateToBackend(_bootRunState), 600);

  // ---------- E20: 6 Independent Seeded Save Slots (Slot 1-6) ----------
  function readSlotsStore() {
    try {
      const raw = root.localStorage.getItem(SAVE_SLOTS_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && obj.slots) return obj;
      }
    } catch (e) { /* ignore */ }
    return { activeSlot: _bootRunState.activeSlot || 1, slots: {} };
  }
  function writeSlotsStore(storeObj) {
    try { root.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(storeObj)); } catch (e) { /* ignore */ }
  }
  const savesApi = {
    KEY: SAVE_SLOTS_KEY,
    activeSlot() { return readSlotsStore().activeSlot || runStateApi.get().activeSlot || 1; },
    list() {
      const storeObj = readSlotsStore();
      const out = [];
      for (let i = 1; i <= 6; i++) {
        const rec = storeObj.slots[String(i)];
        if (!rec || !rec.runState) {
          out.push({ slot: i, empty: true, active: storeObj.activeSlot === i });
        } else {
          const rs = rec.runState;
          const dst = rec.directorState || {};
          out.push({
            slot: i,
            empty: false,
            active: storeObj.activeSlot === i,
            savedAt: rec.savedAt || rs.createdAt,
            label: rec.label || '',
            seed: rs.seed,
            stage: dst.stage || 1,
            name: dst.name || '',
            trueRoomLabel: rs.trueRoom?.label || '',
            doorPinRanks: Object.assign({}, rs.doorPinRanks || {}),
            agreedCount: Array.isArray(rs.agreedActors) ? rs.agreedActors.length : 0,
          });
        }
      }
      return out;
    },
    save(slotId, label = '') {
      const id = Math.min(6, Math.max(1, +(slotId || this.activeSlot()) || 1));
      const storeObj = readSlotsStore();
      const curRun = runStateApi.patch({ activeSlot: id });
      const curStory = WW.director?.st ? JSON.parse(JSON.stringify(WW.director.st)) : (WW.store?.get?.('story') || null);
      // Strip taints out of slot payload so taints strictly remain session-authoritative!
      const runCopy = JSON.parse(JSON.stringify(curRun));
      delete runCopy.taints;
      storeObj.activeSlot = id;
      storeObj.slots[String(id)] = {
        slot: id,
        savedAt: now(),
        label: String(label || '').slice(0, 32),
        runState: runCopy,
        directorState: curStory,
      };
      writeSlotsStore(storeObj);
      WW.mogents?.checkpoint?.('save', 'slot_' + id, {
        qbox_solution_not_asked: curRun.taints.qboxSolutionNotAsked,
        door_1f_first_try: curRun.taints.door1fFirstTry,
        non_true_rooms_entered: curRun.taints.nonTrueRoomsEntered,
        saw_1f_inner_notice: curRun.taints.saw1fInnerNotice,
      });
      bus()?.emit?.('saves:saved', { slot: id, seed: curRun.seed });
      return this.list().find((x) => x.slot === id);
    },
    load(slotId, opts = {}) {
      const id = Math.min(6, Math.max(1, +slotId || 1));
      const storeObj = readSlotsStore();
      const sessionTaints = loadSessionTaints(); // Preserve monotonic session taints across reload!
      let rec = storeObj.slots[String(id)];
      let nextRun;
      if (!rec || !rec.runState) {
        // Empty slot initializes its own independent seeded run
        const slotSeed = opts.seed != null ? (Number(opts.seed) >>> 0) : (((now() + id * 2654435761) ^ (id * 0x9E3779B9)) >>> 0);
        nextRun = createFreshRunState(slotSeed, id);
      } else {
        nextRun = normalizeRunState(Object.assign({}, JSON.parse(JSON.stringify(rec.runState)), { activeSlot: id })) || createFreshRunState(opts.seed, id);
      }
      // Enforce session-level taint immunity!
      nextRun.taints = saveSessionTaints(sessionTaints, false);
      storeObj.activeSlot = id;
      if (!rec) {
        const runCopy = JSON.parse(JSON.stringify(nextRun));
        delete runCopy.taints;
        storeObj.slots[String(id)] = { slot: id, savedAt: now(), label: '', runState: runCopy, directorState: null };
      }
      writeSlotsStore(storeObj);
      try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(nextRun)); } catch (e) { /* ignore */ }

      if (rec && rec.directorState && WW.director?.st) {
        const restoredSt = JSON.parse(JSON.stringify(rec.directorState));
        Object.keys(WW.director.st).forEach((k) => { delete WW.director.st[k]; });
        Object.assign(WW.director.st, restoredSt);
        try { WW.director.save?.(); } catch (e) { /* ignore */ }
      } else if (WW.store?.set && rec?.directorState) {
        try { WW.store.set('story', rec.directorState); } catch (e) { /* ignore */ }
      }

      syncRunStateToBackend(nextRun);
      WW.mogents?.checkpoint?.('restore', 'slot_' + id, {
        qbox_solution_not_asked: nextRun.taints.qboxSolutionNotAsked,
        door_1f_first_try: nextRun.taints.door1fFirstTry,
        non_true_rooms_entered: nextRun.taints.nonTrueRoomsEntered,
        saw_1f_inner_notice: nextRun.taints.saw1fInnerNotice,
      });
      try { V.refreshDay0?.(); } catch (e) { /* ignore */ }
      try { WW.board?.paint?.(); } catch (e) { /* ignore */ }
      bus()?.emit?.('saves:loaded', { slot: id, seed: nextRun.seed, taints: nextRun.taints });
      return nextRun;
    },
    newRunInSlot(slotId, explicitSeed) {
      const id = Math.min(6, Math.max(1, +slotId || 1));
      const storeObj = readSlotsStore();
      const seed = explicitSeed != null ? (Number(explicitSeed) >>> 0) : (((now() + id * 2246822519) ^ (Math.floor(Math.random() * 0xFFFFFFFF))) >>> 0);
      const fresh = createFreshRunState(seed, id);
      const runCopy = JSON.parse(JSON.stringify(fresh));
      delete runCopy.taints;
      storeObj.activeSlot = id;
      storeObj.slots[String(id)] = { slot: id, savedAt: now(), label: '', runState: runCopy, directorState: null };
      writeSlotsStore(storeObj);
      try { root.localStorage.setItem(RUN_STATE_KEY, JSON.stringify(fresh)); } catch (e) { /* ignore */ }
      syncRunStateToBackend(fresh);
      try { V.refreshDay0?.(); } catch (e) { /* ignore */ }
      try { WW.board?.paint?.(); } catch (e) { /* ignore */ }
      bus()?.emit?.('saves:newRun', { slot: id, seed: fresh.seed });
      return fresh;
    },
    openModal() {
      const _ = ui()?._;
      if (!_) return null;
      const { el, icon } = _;
      const dlg = el('div', { class: 'dlg-saves', 'aria-labelledby': 'sv-h' });
      const x = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': '关闭', title: '关闭', html: icon('close') });
      dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'sv-h', text: '自习室存档位（1–6）' }), x));
      const grid = el('div', { class: 'sv-grid' });
      dlg.append(grid);
      let modalRef = null;
      const renderSlots = () => {
        grid.innerHTML = '';
        for (const s of this.list()) {
          const card = el('div', { class: 'sv-card' + (s.active ? ' is-active' : ''), 'data-slot': String(s.slot) });
          card.append(el('div', { class: 'sv-head' },
            el('span', { text: '存档位 ' + s.slot + (s.active ? ' · 当前' : '') }),
            el('small', { text: s.empty ? '空档位' : ('第' + (s.stage || 1) + '幕') })));
          const dtTxt = s.savedAt ? new Date(s.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
          card.append(el('div', { class: 'sv-meta', text: s.empty
            ? '点击「新周目」或「存入」绑定独立随机种子'
            : `${s.name ? s.name + ' · ' : ''}种子 #${String(s.seed).slice(-5)} · 保存于 ${dtTxt}` }));
          const acts = el('div', { class: 'sv-acts' });
          const bSave = el('button', { type: 'button', class: 'is-pri', text: '存入' });
          const bLoad = el('button', { type: 'button', text: s.empty ? '切换' : '读取' });
          const bNew = el('button', { type: 'button', text: '新周目' });
          bSave.addEventListener('click', () => { this.save(s.slot); renderSlots(); });
          bLoad.addEventListener('click', () => { this.load(s.slot); renderSlots(); });
          bNew.addEventListener('click', () => { this.newRunInSlot(s.slot); renderSlots(); });
          acts.append(bSave, bLoad, bNew);
          card.append(acts);
          grid.append(card);
        }
      };
      renderSlots();
      modalRef = _.modal.open('saves', dlg, { backdropClose: true, focus: x });
      x.addEventListener('click', () => _.modal.close(modalRef, 'button'));
      return modalRef;
    },
  };
  WW.saves = savesApi;

  function mountSavesEntry() {
    const nav = doc.querySelector('#footer .foot-links');
    if (nav && !nav.querySelector('#foot-saves')) {
      const a = doc.createElement('a');
      a.href = '#'; a.id = 'foot-saves'; a.textContent = '存档位 (1-6)';
      a.addEventListener('click', (e) => { e.preventDefault(); savesApi.openModal(); });
      nav.insertBefore(a, nav.firstChild);
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mountSavesEntry);
  else setTimeout(mountSavesEntry, 150);

  const REG_INFO = () => WW.director?.REG_INFO || {};
  const OLD_COLORS = { 橘子汽水: '#c87338', 阿柚: '#b88f28', 小林: '#5c7fa8', 南风: '#7d8f9e', 一颗柠檬: '#a89928', 北北: '#9a7b5f', Kiki: '#b4628c', 豆浆油条: '#a08060', 七月: '#7a6fb0', 陈同学: '#5f7f9a', 一只鹅: '#8a9aa8', 在吗: '#8d8588', 原主播: '#7d7578' };
  const DECEASED_BY_VOD = { d0412: '橘子汽水', d0655: '阿柚', d0868: '小林' };
  const isHerUser = (u) => u === '寞寞' || u === '雾雾';

  const lightAt = (ms) => { const h = new Date(ms).getHours(); return h >= 7 && h < 17 ? 'day' : 'night'; };
  const dayTitle = (n) => '陪你自习 · 第' + n + '天';

  const probed = {}, probedOk = new Set(), probedIm = {};
  function probe(url) {
    if (!probed[url]) probed[url] = new Promise((res) => { const im = new Image(); im.decoding = 'async'; probedIm[url] = im; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { probedOk.add(url); res(true); }); im.onerror = () => res(false); im.src = url; });
    return probed[url];
  }

  function memberOf(name) { return (V.D?.data.members || []).find((m) => m.name === name); }
  function lineMsg(vod, l, base) {
    const her = isHerUser(l.user) || l.kind === 'her';
    const uName = her ? '寞寞' : norm(l.user || '');
    const info = REG_INFO()[uName] || REG_INFO()[l.user] || {};
    const m = memberOf(uName) || memberOf(l.user);
    const kind = her ? 'her' : (l.kind === 'system' || l.kind === 'deleted' || l.kind === 'recall' ? l.kind : (l.self ? 'self' : 'viewer'));
    return {
      user: uName, text: norm(l.text), kind,
      self: !!l.self, time: new Date(base + (l.t || 0) * 1000),
      color: info.color || OLD_COLORS[uName], avatar: her ? 'her' : (l.avatar || info.avatar || m?.avatar || 'default'),
      badge: info.level ? '寞里 Lv.' + info.level : undefined,
      deadTarget: DECEASED_BY_VOD[vod.id] === uName ? uName : null,
    };
  }
  function baseTime(vod) {
    if (vod.startAt) return vod.startAt;
    const d = WW.clock ? WW.clock.dayDate(typeof vod.day === 'number' ? vod.day : WW.clock.dayNumber()) : new Date();
    const [hh, mm] = String(vod.start || '21:00').split(':').map(Number);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh || 21, mm || 0).getTime();
  }
  const st = () => (V.D && V.D.st) || {};
  function plays(id, base) { const p = (st().vodPlays || {})[id] || 0; return (base || 0) + p; }

  function normalizeVodItem(v, rs) {
    const copy = Object.assign({}, v);
    if (copy.title) copy.title = norm(copy.title);
    if (copy.desc) copy.desc = norm(copy.desc);
    if (Array.isArray(copy.comments)) copy.comments = copy.comments.map((c) => Object.assign({}, c, { user: norm(c.user), text: norm(c.text) }));
    if (copy.id === 'd0001' || copy.day === 0) {
      const durSec = rs.trueRoom.vodDurSec;
      const penAt = Math.max(24, Math.min(durSec - 14, Math.round(durSec * 0.72)));
      return Object.assign(copy, {
        id: 'd0001',
        day: 0,
        title: '陪你自习 · 第0天',
        desc: '试播 · 无背景音乐 · 原始 360p 采集流',
        music: null,
        viewers: 1,
        durSec,
        durText: rs.trueRoom.durText,
        penCloseAt: penAt,
        replay: [
          { t: 2, user: '', text: '在吗 进入了直播间', kind: 'system' },
          { t: 16, user: '在吗', text: '在吗' },
          { t: penAt, user: '在吗', text: '那支黄色的笔……还在桌角。' },
        ],
        pool: {},
        moments: [
          {
            id: 'day0_pen',
            at: penAt,
            heat: 0.85,
            hook: '21:44 · 黄色圆珠笔特写',
            lines: [],
            acts: [{ dt: 0, do: 'stop' }],
          },
        ],
      });
    }
    return copy;
  }

  // ---------- 1030 天全量归档确定性合成场次（供 #/vods 点击任意一天播放） ----------
  const ARCHIVE_THUMBS_NIGHT = ['./img/thumbs/d1030.jpg', './img/thumbs/d1029.jpg', './img/thumbs/d1019.jpg', './img/thumbs/d1001.jpg', './img/thumbs/d0869.jpg', './img/thumbs/d0671.jpg', './img/thumbs/d0656.jpg', './img/thumbs/d0413.jpg'];
  const ARCHIVE_THUMBS_DAY = ['./img/thumbs/d1024.jpg', './img/room/room_day.jpg'];
  function buildSyntheticVod(dayNum) {
    const d = Math.max(1, Math.min(1030, Math.round(+dayNum || 1)));
    const id = 'd' + String(d).padStart(4, '0');
    const R = seedRng('arch_' + id);
    const isWeekendMatinee = d % 11 === 0;
    const lighting = isWeekendMatinee ? 'day' : 'night';
    const durSec = 10800 + Math.floor(R() * 5400); // 3h00m ~ 4h30m
    const basePlays = Math.round(180 + (d / 1030) * 1900 + R() * 420);
    const thumbPool = lighting === 'day' ? ARCHIVE_THUMBS_DAY : ARCHIVE_THUMBS_NIGHT;
    const thumb = thumbPool[d % thumbPool.length];
    const peers = ['在吗', '夜航', '27', '芝士焗饭', '小满'];
    if (d < 412) peers.push('橘子汽水');
    if (d < 655) peers.push('阿柚');
    if (d < 868) peers.push('小林');
    const p1 = peers[Math.floor(R() * peers.length)] || '夜航';
    const p2 = peers[(peers.indexOf(p1) + 2) % peers.length] || '小满';
    const descs = ['雨夜晚自习，安静写完手头这一页。', '今天窗外雨有点大，不开麦，大家自习加油。', '番茄钟四轮，写累了记得喝口热水。', '陪伴模式录播归档 · 无剪辑原片。'];
    return {
      id,
      day: d,
      synthetic: true,
      title: dayTitle(d),
      desc: descs[d % descs.length],
      lighting,
      start: isWeekendMatinee ? '14:00' : '21:00',
      durSec,
      plays: plays(id, basePlays),
      viewers: 4 + (d % 5),
      thumb,
      comments: [
        { at: '04:15', user: p1, text: '打卡第 ' + d + ' 天，今晚也准时到了。' },
        { at: '42:10', user: p2, text: '雨声配写字声真的很安心。' },
      ],
      replay: [
        { t: 3, user: '在吗', text: '晚上好' },
        { t: 11, user: p1, text: '来了来了，摊开书本' },
        { t: 22, user: '寞寞', text: '晚上好呀，今天也一起安静写一会儿吧', kind: 'her' },
        { t: 39, user: p2, text: '第一轮番茄钟走起' },
      ],
      pool: {
        [p1]: ['这章题量真不少', '喝口水继续', '雨声好催眠但还得撑住'],
        [p2]: ['翻页声听着很踏实', '再写半小时收工'],
        寞寞: ['累了就活动一下肩膀哦', '今天也辛苦啦'],
      },
      moments: [],
    };
  }
  V.syntheticForDay = buildSyntheticVod;

  // ---------- 列表 ----------
  V.init = function (D, opts = {}) {
    V.D = D;
    const S = D.st;
    S.vodPlays = S.vodPlays || {};
    const rs = runStateApi.get();
    const fixed = ((D.data.vods && D.data.vods.vods) || []).map((v) => normalizeVodItem(v, rs)).sort((a, b) => b.day - a.day);
    const list = fixed.map((v) => Object.assign({}, v, { plays: plays(v.id, v.plays) }));
    if (S.extra) list.unshift(buildExtra(S.extra));
    if (opts.left || S.left) list.unshift(buildAfterLeft(S));
    V.list = list;
    V.clips = {};
    for (const c of (D.data.vods && D.data.vods.clips) || []) V.clips[c.id] = Object.assign({}, c, { title: norm(c.title), desc: norm(c.desc) });
    ui().vods?.set?.(list);
    for (const v of list) if (v.generated && !v.screen) dayThumb(v);
    const al = list.find((v) => v.screen);
    if (al) recThumb(al).then((url) => { if (url) { al.thumb = url; ui().vods?.update?.(al.id, { thumb: url }); } }).catch(() => {});
    if (!V.wired) wire();
  };

  async function dayThumb(v) {
    if (v.lighting !== 'day' || !v.thumb) return;
    const url = v.thumb.replace(/\.jpg$/, '_day.jpg');
    if (await probe(url)) { v.thumb = url; ui().vods?.update?.(v.id, { thumb: url }); }
  }

  function wire() {
    V.wired = true;
    const B = bus();
    if (!B) return;
    B.on('vod:open', ({ id }) => open(id));
    B.on('vod:time', ({ id, t, rate }) => tick(id, t, rate));
    B.on('vod:seek', ({ id, t }) => seek(id, t));
    B.on('vod:rate', ({ rate }) => V.stage?.setSpeed?.(rate));
    B.on('vod:play', () => { V.stage?.pause?.(false); WW.audio?.vodPause?.(false); dropSlate(V.cur); });
    B.on('vod:pause', () => { V.stage?.pause?.(true); WW.audio?.vodPause?.(true); });
    B.on('vod:close', close);
    B.on('vod:preview', ({ id, t }) => preview(id, t));
    B.on('runstate:changed', (rs) => {
      const d0 = V.list.find((x) => x.id === 'd0001');
      if (d0 && rs && rs.trueRoom) {
        Object.assign(d0, normalizeVodItem(d0, rs));
        ui().vods?.update?.('d0001', { durSec: d0.durSec, durText: d0.durText, title: d0.title, desc: d0.desc });
      }
    });
  }

  function find(id) {
    const hit = V.list.find((v) => v.id === id) || (V.clipVod && V.clipVod.id === id ? V.clipVod : null);
    if (hit) return hit;
    const m = /^d(\d{4})$/.exec(String(id || ''));
    if (m) {
      const dayNum = +m[1];
      if (dayNum === 0) return normalizeVodItem({ id: 'd0001', day: 0, thumb: './img/thumbs/d0001.jpg', lighting: 'night', empty: true }, runStateApi.get());
      if (dayNum >= 1 && dayNum <= 1030) return buildSyntheticVod(dayNum);
    }
    return null;
  }
  V.find = find;

  function rng(str) {
    let a = 0; for (const c of str) a = (Math.imul(a ^ c.charCodeAt(0), 2654435761) + 1) >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const HUM = /^(嗯+|嗯嗯+|en+|。+|…+)$/i;
  function poolEvents(vod, cut) {
    const out = [];
    const rawP0 = vod.pool || {};
    const p0 = {};
    for (const k of Object.keys(rawP0)) {
      const nk = isHerUser(k) ? '寞寞' : k;
      p0[nk] = (rawP0[k] || []).map((item) => (typeof item === 'string' ? norm(item) : Object.assign({}, item, { text: norm(item.text) })));
    }
    const users = Object.keys(p0).filter((u) => p0[u] && p0[u].length);
    if (vod.clip || !users.length) return out;
    const R = rng(vod.id + ':pool');
    const lastRep = (vod.replay || []).length ? vod.replay[vod.replay.length - 1].t : 0;
    const afters = (vod.moments || []).filter((m) => m.after).sort((a, b) => a.at - b.at);
    const lastText = {};
    const dur = vod.durSec || 3600;
    const said = new Map();
    let hums = 0;
    const normT = (x) => String(x || '').trim();
    const isHum = (x) => HUM.test(normT(x).replace(/[~～！!？?]+$/, ''));
    const count = (x) => { const k = normT(x); said.set(k, (said.get(k) || 0) + 1); if (isHum(k)) hums++; };
    const ok = (x) => { const k = normT(x); return (said.get(k) || 0) < 2 && !(isHum(k) && hums >= 3); };
    for (const l of vod.replay || []) count(norm(l.text));
    for (const l of vod.later || []) count(norm(l.text));
    for (const m of vod.moments || []) for (const l of m.lines || []) count(norm(l.text));
    const txt = (x) => (typeof x === 'string' ? x : x.text);
    const leftUses = () => {
      let n = 0; const seen = new Set();
      for (const u of users) for (const x of p0[u]) { const k = normT(txt(x)); if (seen.has(k) || isHum(k)) continue; seen.add(k); n += Math.max(0, 2 - (said.get(k) || 0)); }
      return n + Math.max(0, 3 - hums);
    };
    const t0 = Math.max(60, lastRep) + 2 + R() * 4;
    const budget0 = leftUses();
    const step = (t) => (t < t0 + 540 && out.length < budget0 * 0.4 ? 4 + R() * 7 : Math.max(6, (dur - 4 - t) / Math.max(1, leftUses())) * (0.5 + R()));
    for (let t = t0; t < dur - 4; t += step(t)) {
      if (inMoment(vod, t)) continue;
      const after = afters.filter((m) => t > m.at).pop();
      const herAfter = after && (after.after['寞寞'] || after.after['雾雾']);
      const p = herAfter ? Object.assign({}, p0, { 寞寞: herAfter.map((x) => (typeof x === 'string' ? norm(x) : x)) }) : p0;
      const us = users.filter((u) => !(cut[u] != null && t > cut[u]) && p[u] && p[u].length);
      if (!us.length) continue;
      const others = us.filter((x) => x !== '寞寞');
      const herW = us.includes('寞寞') ? (others.length ? 0.22 : 1) : 0;
      let u = us[0];
      if (R() < herW) u = '寞寞';
      else if (others.length) { const tot = others.reduce((a, x) => a + p[x].length, 0); let r = R() * tot; for (const x of others) { r -= p[x].length; if (r <= 0) { u = x; break; } } }
      const late = t > dur - 900;
      let arr = (late ? p[u] : p[u].filter((x) => !BYE.test(txt(x)))).filter((x) => ok(txt(x)));
      if (!arr.length) {
        const alt = us.filter((x) => x !== u && p[x].some((y) => ok(txt(y)) && (late || !BYE.test(txt(y)))));
        if (!alt.length) continue;
        u = alt[Math.floor(R() * alt.length)];
        arr = (late ? p[u] : p[u].filter((x) => !BYE.test(txt(x)))).filter((x) => ok(txt(x)));
        if (!arr.length) continue;
      }
      let text = arr[Math.floor(R() * arr.length)];
      if (text === lastText[u] && arr.length > 1) text = arr[(arr.indexOf(text) + 1) % arr.length];
      lastText[u] = text;
      count(txt(text));
      const tt = Math.round(t * 10) / 10;
      out.push({ t: tt, line: { t: tt, user: u, text: txt(text), kind: u === '寞寞' ? 'her' : 'viewer' } });
    }
    return out;
  }
  const BYE = /明天见|晚安|拜拜|下次见/;
  function eventsOf(vod, cut) {
    const ev = poolEvents(vod, cut || {});
    for (const l of vod.replay || []) ev.push({ t: l.t, line: l });
    for (const l of vod.later || []) ev.push({ t: l.t, line: l });
    for (const m of vod.moments || []) {
      for (const l of m.lines || []) ev.push({ t: m.at + l.dt, line: { t: m.at + l.dt, user: isHerUser(l.user) ? '寞寞' : l.user, text: norm(l.text), kind: l.kind || (isHerUser(l.user) ? 'her' : 'viewer') }, m });
      for (const a of m.acts || []) if (!STATE_ACTS.has(a.do)) ev.push({ t: m.at + a.dt, act: a, m });
      ev.push({ t: m.at + (m.emitAt || 0), found: m });
    }
    return ev.sort((a, b) => a.t - b.t);
  }
  const STATE_ACTS = new Set(['tile', 'count', 'cover']);
  function tracksOf(vod) {
    const tr = { tile: [], count: [], cover: [] };
    if (vod.viewers != null) tr.count.push({ t: -1, v: vod.viewers });
    for (const m of vod.moments || []) {
      for (const a of m.acts || []) {
        if (a.do === 'tile') tr.tile.push({ t: m.at + a.dt, v: a.v, img: a.img, label: a.label });
        else if (a.do === 'count') tr.count.push({ t: m.at + a.dt, v: a.n });
        else if (a.do === 'cover') tr.cover.push({ t: m.at + a.dt, v: a.v, img: a.img, label: a.label });
      }
    }
    for (const k in tr) tr[k].sort((a, b) => a.t - b.t);
    return tr;
  }
  function stateAt(cur, t) {
    const at = (arr) => { let x = null; for (const e of arr) { if (e.t <= t) x = e; else break; } return x; };
    return { tile: at(cur.tracks.tile), count: at(cur.tracks.count), cover: at(cur.tracks.cover) };
  }

  // ---------- 已故老观众回放私聊触发（d0412 橘子汽水 / d0655 阿柚 / d0868 小林） ----------
  function deadAccountSecret(who, vodId) {
    const rs = runStateApi.get();
    const pin = rs.pin1F || rs.doorPin || '4186';
    if (vodId === 'd0412' || who === '橘子汽水') {
      return '别在公屏拿真名应她……一楼防盗门锁死了，钥匙藏在走廊那排生锈铁皮信报箱里，先摸钥匙再找门牌——';
    }
    if (vodId === 'd0655' || who === '阿柚') {
      return '快记下来！一楼防盗门密码按亲密度榜出事先后排，前两位是 ' + pin.slice(0, 2) + ' ——她低头看名单了，千万别信公屏——';
    }
    return '三楼 314 常年亮着灯没上锁，那是唯一能喘口气的空屋，但别碰桌上的脏东西……她就在镜头后面看着——';
  }

  function freezeMomoForDeadDm() {
    for (const S of [V.stage, WW.stage]) {
      if (!S) continue;
      try {
        S.typing?.(false);
        S.idle?.(false);
        S.gaze?.('camera', { hold: 6500, blink: false });
        S.play?.('stare_silent', { now: true });
      } catch (e) { /* ignore */ }
    }
    try { WW.audio?.glitch?.('tear', 360, { gain: -12 }); } catch (e) { /* ignore */ }
  }

  function triggerDeadReplayDm(cur, who) {
    if (!cur || !who) return;
    const vodId = cur.vod.id;
    const secret = deadAccountSecret(who, vodId);
    // 1. 同步写入右侧 #chat 私聊会话（4.5s 后原地抹除）
    if (ui().dm && typeof ui().dm.triggerReplayDeadDm === 'function') {
      ui().dm.triggerReplayDeadDm(who, vodId, secret, freezeMomoForDeadDm);
    } else {
      setTimeout(freezeMomoForDeadDm, 4500);
    }
    // 2. 在当前回放弹窗右侧弹幕区顶部同时浮出私聊回执卡，确保看回放时零遮挡直读那 4.5 秒真相
    const dlg = doc.querySelector('.dlg-vod');
    const chatCol = dlg && dlg.querySelector('.vod-chat');
    if (!chatCol) return;
    let card = chatCol.querySelector('.vod-dead-dm-card');
    if (card) card.remove();
    const _ = ui()._;
    card = doc.createElement('div');
    card.className = 'vod-dead-dm-card';
    card.innerHTML = `<div class="vdd-head"><span class="vdd-tag">${_?.icon ? _.icon('dm') : ''}<span>回放私聊 · ${who}</span></span><span class="vdd-st tnum">4.5s</span></div>`
      + `<p class="vdd-body"></p>`;
    const bodyEl = card.querySelector('.vdd-body');
    const stEl = card.querySelector('.vdd-st');
    bodyEl.textContent = secret;
    chatCol.insertBefore(card, chatCol.querySelector('.chat-body') || null);
    const t0 = performance.now();
    const cd = setInterval(() => {
      if (!card.isConnected) { clearInterval(cd); return; }
      const left = Math.max(0, (4500 - (performance.now() - t0)) / 1000);
      if (stEl && !card.classList.contains('is-wiped')) stEl.textContent = left.toFixed(1) + 's';
    }, 100);
    later(cur, 4500, () => {
      clearInterval(cd);
      if (!card.isConnected) return;
      card.classList.add('is-wiped');
      if (stEl) stEl.textContent = '已注销';
      bodyEl.textContent = '[该消息已被删除]';
    });
  }
  V.triggerDeadReplayDm = (who, vodId) => {
    const fakeCur = V.cur || { vod: { id: vodId || 'd0412' }, timers: [] };
    triggerDeadReplayDm(fakeCur, who);
  };

  async function open(id) {
    let vod = find(id);
    if (!vod) return;
    if (vod.id === 'd0001' || vod.day === 0) vod = normalizeVodItem(vod, runStateApi.get());
    close();
    const S = st();
    const cut = cutoffs(vod);
    const cur = (V.cur = { vod, id: vod.id, lastT: -1, pt: -1, base: baseTime(vod), sameAt: null, cut,
      ev: eventsOf(vod, cut), tracks: tracksOf(vod), shown: {}, ended: false });
    if (!S.sameName && S.firstMsg && S.name && vod.allowSameName !== false && /^d\d{4}$/.test(vod.id) && vod.id !== 'd0001' && !vod.generated && !vod.synthetic) {
      cur.sameAt = 12 + (hashStr(vod.id + S.name) % 8);
    }
    for (const k of ['tile', 'cover']) for (const e of cur.tracks[k]) if (e.img) probe(e.img);
    if (vod.id === 'extra') { S.extraOpened = true; }
    if (!vod.clip && V.D) {
      S.vodPlays = S.vodPlays || {};
      S.vodPlays[vod.id] = (S.vodPlays[vod.id] || 0) + 1;
      V.D.save?.();
    }
    mountUi(cur);
    cur.poll = setInterval(() => poll(cur), 100);
    const host = ui().vodPlayer?.stageHost?.();
    if (host && WW.createStage && !vod.screen) {
      try {
        const s = await WW.createStage(host, { lighting: vod.lighting || 'night', mode: 'vod', speed: 1 });
        if (V.cur !== cur) { s.destroy?.(); return; }
        V.stage = s;
        s.idle?.(true);
        s.setRain?.(true);
        if (vod.empty) { if (s.hideHer) s.hideHer(true); else s.shot?.('empty'); }
        const s0 = ui().vodPlayer?.state?.();
        if (s0 && s0.id === vod.id) ongoing(cur, s0.t, s0.rate || 1);
      } catch (e) { console.warn('vod stage', e); }
    }
    if (vod.clip && vod.audio) await trackReady(cur, 8000);
    if (V.cur !== cur) return;
    ui().vodPlayer?.buffer?.(false);
    const vDay = typeof vod.day === 'number' ? vod.day : 1031;
    WW.audio?.vod?.({ music: vod.music === null || vDay === 0 ? null : (vod.music || eraMusic(vod)), age: Math.max(0, ((WW.clock ? WW.clock.dayNumber() : 1031) - vDay) / 365) });
    if (V.pendingSeek && V.pendingSeek.id === vod.id) { const t = V.pendingSeek.t; V.pendingSeek = null; ui().vodPlayer?.seek?.(t, true); }
    if (cur.lastT < 0) tick(vod.id, 0, 1);
  }

  async function trackReady(cur, maxMs) {
    const t0 = Date.now();
    while (V.cur === cur && Date.now() - t0 < maxMs) {
      const a = cur.track;
      if (a && a.readyState >= 3) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  }
  function eraMusic(v) { const d = typeof v.day === 'number' ? v.day : 1031; return d === 0 ? null : d <= 412 ? 'guitar' : d <= 868 ? 'synth' : 'piano'; }

  function close() {
    const cur = V.cur;
    if (!cur) return;
    clearInterval(cur.poll);
    for (const t of cur.timers || []) clearTimeout(t);
    cur.layer?.remove(); cur.heat?.remove(); cur.note?.remove(); cur.slate?.remove();
    cur.deadBtn?.remove();
    doc.querySelector('.dlg-vod .vod-dead-dm-card')?.remove();
    for (const el of cur.ctlEls || []) el.remove();
    if (cur.rev) reverseOff(cur, false);
    cur.track?.pause(); cur.track = null;
    unsilence(cur);
    cur.actx?.close?.().catch?.(() => {});
    V.cur = null;
    try { V.stage?.destroy?.(); } catch (e) { /* ignore */ }
    V.stage = null;
    WW.audio?.vod?.(null);
  }

  function cutoffs(vod) {
    const out = {};
    const seg = ((V.D?.data.scrollback?.past) || []).find((p) => p.day === vod.day);
    const gone = (V.D?.data.members || []).filter((m) => m.lastDay === vod.day && !m.regular);
    if (!seg || !gone.length || vod.clip) return out;
    const [sh, sm] = String(vod.start || '21:00').split(':').map(Number);
    for (const m of gone) {
      const lines = (seg.lines || []).filter((l) => l.user === m.name);
      const last = lines[lines.length - 1];
      if (!last) continue;
      const [h, mi] = String(last.time).split(':').map(Number);
      let dt = (h * 60 + mi - (sh * 60 + sm)) * 60;
      if (dt < 0) dt += 24 * 3600;
      out[m.name] = dt;
    }
    return out;
  }

  function decorateDeadRow(cur, row, msg) {
    if (!row || !msg || !msg.deadTarget) return;
    row.classList.add('is-dead-dmable');
    const nm = row.querySelector('.m-name');
    if (nm) nm.title = '点击私聊 ' + msg.deadTarget;
    const chip = doc.createElement('button');
    chip.type = 'button';
    chip.className = 'vod-inline-dm';
    chip.textContent = '私聊';
    chip.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerDeadReplayDm(cur, msg.deadTarget);
    });
    const body = row.querySelector('.m-body');
    if (body) body.append(chip);
  }

  function push(cur, l) {
    const msg = lineMsg(cur.vod, l, cur.base);
    const row = ui().vodPlayer?.pushChat?.(msg);
    decorateDeadRow(cur, row, msg);
    follow(cur);
  }
  function follow(cur) {
    const list = cur.list;
    if (!list || cur.follow === false) return;
    list.scrollTop = list.scrollHeight;
    if (!cur.raf) cur.raf = requestAnimationFrame(() => { cur.raf = 0; if (cur.follow !== false) list.scrollTop = list.scrollHeight; });
  }
  function inMoment(vod, t) { return (vod.moments || []).some((m) => t > m.at - 35 && t < m.at + 55); }

  function tick(id, t, rate) {
    const cur = V.cur;
    if (!cur || cur.id !== id) return;
    if (rate) V.stage?.setSpeed?.(rate);
    if (t <= cur.lastT) return;
    if (cur.sameAt != null && t >= cur.sameAt && !st().sameName) {
      const S = st();
      push(cur, { t: Math.min(t, cur.sameAt + 1), user: S.name, text: S.firstMsg, self: true, avatar: S.avatar });
      S.sameName = true; S.sameNameVod = id; V.D?.save?.();
      cur.sameAt = null;
      bus()?.emit('story:sameName', { id });
    }
    cur.lastT = t;
  }

  function poll(cur) {
    if (V.cur !== cur) return;
    const P = ui().vodPlayer;
    const s = P?.state?.();
    if (!s || s.id !== cur.id) return;
    if (cur.rev) { if (!doc.querySelector('.dlg-vod .scrub.is-drag')) reverseTick(cur); return; }
    const t = s.t;
    if (cur.pt < 0) cur.pt = -0.01;
    if (doc.querySelector('.dlg-vod .scrub.is-drag')) { cur.dragging = true; return; }
    if (cur.dragging) { cur.dragging = false; if (Math.abs(t - cur.pt) > 0.5) { seek(cur.id, t); return; } }
    const wall = performance.now(), expect = cur.wall ? ((wall - cur.wall) / 1000) * (s.rate || 1) : 0;
    cur.wall = wall;
    if (cur.pt > 0 && (t < cur.pt - 0.6 || t - cur.pt > expect + 1.5)) { seek(cur.id, t); return; }
    if (t > cur.pt) {
      for (const e of cur.ev) {
        if (e.t <= cur.pt) continue;
        if (e.t > t) break;
        fire(cur, e, s);
      }
      cur.pt = t;
    }
    applyState(cur, t);
    syncTrack(cur, s);
    if (cur.vod.clip && !cur.ended && t >= cur.vod.durSec - 0.05) { cur.ended = true; clipEnd(cur); }
  }
  function fire(cur, e, s) {
    if (e.line) { push(cur, e.line); return; }
    if (e.found) { found(cur, e.found); return; }
    if (e.act && s.playing) runAct(cur, e.act, s.rate || 1);
  }
  function found(cur, m) {
    const S = st();
    const vodId = cur.vod.clip ? cur.vod.from : cur.vod.id;
    const key = vodId + ':' + m.id;
    S.vodMoments = S.vodMoments || [];
    if (S.vodMoments.includes(key)) return;
    S.vodMoments.push(key); V.D?.save?.();
    bus()?.emit('vod:moment', { vod: vodId, id: m.id, key: !!m.key });
  }
  function ongoing(cur, t, rate) {
    if (!V.stage) return;
    let hold = null;
    for (const e of cur.ev) {
      if (e.t > t) break;
      const a = e.act;
      if (!a) continue;
      if ((a.do === 'lookPast' || a.do === 'stare') && t < e.t + (a.ms || 8000) / 1000) hold = { a, left: e.t + (a.ms || 8000) / 1000 - t };
      else if (a.do === 'stop') hold = { a, left: 0 };
      else if (a.do === 'write' || a.do === 'play') hold = null;
      else if ((a.do === 'lookPast' || a.do === 'stare') && hold && hold.a === a) hold = null;
    }
    if (hold && hold.left > 0.5) runAct(cur, Object.assign({}, hold.a, { ms: Math.round(hold.left * 1000) }), rate);
    else if (hold && hold.a.do === 'stop') runAct(cur, hold.a, rate);
  }
  function later(cur, ms, fn) { (cur.timers ||= []).push(setTimeout(() => { if (V.cur === cur) fn(); }, ms)); }
  function runAct(cur, a, rate) {
    const S = V.stage;
    try {
      switch (a.do) {
        case 'hiccup':
          if (S?.glitch) S.glitch('hiccup', a.ms || 500); else S?.hiccup?.((a.ms || 500) / rate);
          if (cur.track && !cur.track.paused) { cur.track.pause(); later(cur, (a.ms || 500) / rate, () => cur.track?.play?.().catch?.(() => null)); }
          break;
        case 'lightning': S?.lightning?.({ delay: 900 / rate, jolt: true }); WW.audio?.thunder?.({ delay: 0.9 / rate, gain: -4 }); break;
        case 'stare': S?.gaze?.('camera', { hold: a.ms || 6000, blink: false }); S?.play?.('stare', { now: true, ms: a.ms || 6000 }); break;
        case 'play': S?.play?.(a.name, { now: true }); break;
        case 'stop': S?.typing?.(false); S?.idle?.(false); S?.gaze?.('camera', { hold: 60000, blink: false }); S?.play?.('stare_silent', { now: true }); break;
        case 'write': S?.gaze?.(null); S?.idle?.(true); S?.play?.('read_monitor', { now: true }); break;
        case 'lookPast':
          if (S?.lookPast) S.lookPast(a.side || 'r', a.ms || 8000);
          else { S?.idle?.(false); S?.gaze?.('camera', { hold: a.ms || 8000, blink: false }); later(cur, a.ms || 8000, () => S?.idle?.(true)); }
          break;
        case 'sound': if (!cur.track) WW.audio?.thatSound?.({ gain: -6 }); break;
        case 'voice': WW.audio?.voice?.(a.url); break;
        case 'mech':
          unsilence(cur);
          if (WW.voice?.mech) WW.voice.mech(a.text);
          else if (a.text === '我在') WW.audio?.voice?.('./audio/voice/xiaolin_here.mp3');
          break;
      }
    } catch (e) { console.warn('vod act', a.do, e); }
  }

  function silence(cur) {
    try { const A = WW.audio; if (!A?.cut || cur.silenced || (A.state && A.state().cut !== 'restore')) return; A.cut('silence'); cur.silenced = true; } catch (e) { /* ignore */ }
  }
  function unsilence(cur) {
    if (!cur || !cur.silenced) return;
    cur.silenced = false;
    try { const A = WW.audio; if (A?.state && A.state().cut === 'silence') A.cut('restore'); } catch (e) { /* ignore */ }
  }

  function applyState(cur, t) {
    const L = cur.layer;
    if (!L) return;
    if (cur.rec) drawRecAt(cur, t);
    // Day 0 21:44 黄圆珠笔特写帧
    if (cur.day0PenCard) {
      const penAt = cur.vod.penCloseAt || 44;
      cur.day0PenCard.hidden = !(t >= penAt - 0.5 && t <= penAt + 14);
    }
    const w = stateAt(cur, t);
    const key = (e) => (e ? e.v + '|' + (e.img || '') + '|' + (e.label || '') : '');
    if (key(w.tile) !== cur.shown.tile) {
      cur.shown.tile = key(w.tile);
      const tile = L.querySelector('.vs-tile');
      const e = w.tile;
      if (!e || e.v === 'none') { tile.hidden = true; unsilence(cur); }
      else {
        tile.hidden = false;
        const full = e.v === 'turn';
        Object.assign(tile.style, full
          ? { right: '0', bottom: '0', top: '0', width: '100%', height: '100%', aspectRatio: 'auto', borderRadius: '0', outline: 'none' }
          : { right: '0', bottom: '0', top: '0', width: '50%', height: '100%', aspectRatio: 'auto', borderRadius: '0', outline: '1px solid rgba(255,255,255,.12)' });
        const tear = () => { try { WW.audio?.glitch?.('tear', 420); } catch (er) { /* ignore */ } };
        if (full && (!e.img || probedOk.has(e.img))) tear();
        const off = e.v === 'off';
        if (off && t - e.t < 1.5) silence(cur); else if (!off) unsilence(cur);
        tile.classList.toggle('is-off', off);
        const name = tile.querySelector('.vs-tname'), msg = tile.querySelector('.vs-toff'), pic = tile.querySelector('.vs-tpic');
        name.hidden = off; msg.hidden = !off;
        if (off) { msg.textContent = e.label || ''; pic.style.backgroundImage = 'none'; }
        else {
          name.textContent = e.label || '';
          const fall = e.v === 'figure' || e.v === 'turn'
            ? 'radial-gradient(28% 44% at 76% 38%, rgba(0,0,0,.85), transparent 70%), radial-gradient(60% 70% at 45% 70%, #4a5a78, #10131b 75%)'
            : 'radial-gradient(60% 70% at 45% 70%, #4a5a78, #10131b 75%)';
          if (e.img && probedOk.has(e.img)) pic.style.backgroundImage = `url("${e.img}")`;
          else {
            pic.style.backgroundImage = fall;
            if (e.img) probe(e.img).then((ok) => { if (ok && cur.shown.tile === key(e)) requestAnimationFrame(() => { if (cur.shown.tile !== key(e)) return; pic.style.backgroundImage = `url("${e.img}")`; if (full) tear(); }); else if (full && cur.shown.tile === key(e)) tear(); });
          }
        }
      }
    }
    const n = w.count ? w.count.v : null;
    if (n !== cur.shown.count) {
      cur.shown.count = n;
      const c = L.querySelector('.vs-count');
      c.hidden = n == null;
      if (n != null) c.querySelector('b').textContent = String(n);
    }
    if (key(w.cover) !== cur.shown.cover) {
      cur.shown.cover = key(w.cover);
      const cv = L.querySelector('.vs-cover');
      const e = w.cover;
      if (!e || e.v === 'none') cv.hidden = true;
      else {
        cv.hidden = false;
        cv.style.backgroundImage = 'radial-gradient(70% 60% at 50% 60%, #1b2230, #050608 80%)';
        if (e.img) probe(e.img).then((ok) => { if (ok && cur.shown.cover === key(e)) cv.style.backgroundImage = `url("${e.img}")`; });
        cv.querySelector('.vs-clabel').textContent = e.label || '';
      }
    }
  }

  function syncTrack(cur, s) {
    const a = cur.track;
    if (!a || cur.rev) return;
    if (!s.playing || s.buffering) { if (!a.paused) a.pause(); return; }
    if (Math.abs(a.currentTime - s.t) > 0.35) { try { a.currentTime = s.t; } catch (e) { /* ignore */ } }
    a.playbackRate = s.rate || 1;
    if (a.paused) a.play().catch(() => {});
  }
  async function reverseOn(cur) {
    const P = ui().vodPlayer;
    const s = P?.state?.();
    if (!s || !cur.vod.audio) return;
    try {
      const ctx = (cur.actx ||= new (root.AudioContext || root.webkitAudioContext)());
      if (!cur.revBuf) {
        const raw = await (await fetch(cur.vod.audio)).arrayBuffer();
        const buf = await ctx.decodeAudioData(raw);
        const rb = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
        for (let ch = 0; ch < buf.numberOfChannels; ch++) { const src = buf.getChannelData(ch), dst = rb.getChannelData(ch); for (let i = 0, n = src.length; i < n; i++) dst[i] = src[n - 1 - i]; }
        cur.revBuf = rb;
      }
      if (V.cur !== cur) return;
      P.pause(); V.stage?.pause?.(true); cur.track?.pause();
      dropSlate(cur);
      const s2 = P.state() || s;
      const from = s2.t >= cur.vod.durSec - 0.2 || s2.t <= 0.2 ? cur.vod.durSec : s2.t;
      const node = ctx.createBufferSource();
      node.buffer = cur.revBuf;
      node.connect(ctx.destination);
      await ctx.resume();
      node.start(0, Math.max(0, cur.revBuf.duration - from));
      cur.rev = { node, from, at: ctx.currentTime };
      node.onended = () => { if (cur.rev && cur.rev.node === node) reverseOff(cur, true); };
      cur.revBtn?.classList.add('is-on');
      if (cur.revBtn) cur.revBtn.lastChild.textContent = tpl('clip_forward', '正放');
    } catch (e) { console.warn('reverse', e); }
  }
  function dropSlate(cur) { if (cur && cur.slate) { cur.ended = false; cur.slate.remove(); cur.slate = null; } }
  function reverseOff(cur, ended) {
    const r = cur.rev;
    cur.rev = null;
    try { r?.node.stop(); } catch (e) { /* ignore */ }
    cur.revBtn?.classList.remove('is-on');
    if (cur.revBtn) cur.revBtn.lastChild.textContent = tpl('clip_reverse', '倒放');
    if (ended) { const P = ui().vodPlayer; P?.seek?.(0, true); P?.pause?.(); }
  }
  function reverseTick(cur) {
    const r = cur.rev;
    const t = Math.max(0, r.from - (cur.actx.currentTime - r.at));
    ui().vodPlayer?.seek?.(t, false);
    applyState(cur, t);
  }

  function mountUi(cur) {
    const dlg = doc.querySelector('.dlg-vod');
    if (!dlg) return;
    const vod = cur.vod;
    const scrub = dlg.querySelector('.scrub');
    const video = dlg.querySelector('.vod-video');
    const _ = ui()._;
    if (scrub && !vod.clip) {
      cur.heat = heatSvg(vod);
      scrub.insertBefore(cur.heat, scrub.firstChild);
      scrub.addEventListener('pointerenter', () => { if (cur.heat) cur.heat.style.opacity = '1'; });
      scrub.addEventListener('pointerleave', () => { if (cur.heat) cur.heat.style.opacity = '.62'; });
    }
    const list = (cur.list = dlg.querySelector('.chat-list'));
    cur.follow = true;
    if (list) {
      const check = () => setTimeout(() => { cur.follow = list.scrollHeight - list.scrollTop - list.clientHeight < 40; }, 60);
      for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerup']) list.addEventListener(ev, check, { passive: true });
      // 点击回放弹幕中已故观众（橘子汽水 / 阿柚 / 小林）的头像或昵称即可发起回放私聊
      const deadWho = DECEASED_BY_VOD[vod.id];
      if (deadWho) {
        list.addEventListener('click', (e) => {
          const row = e.target.closest && e.target.closest('.msg.is-dead-dmable');
          if (!row) return;
          if (e.target.closest('.m-name, .m-av')) {
            e.preventDefault();
            e.stopPropagation();
            triggerDeadReplayDm(cur, deadWho);
          }
        });
      }
    }
    // 已故观众回放（d0412 / d0655 / d0868）：弹幕回放标题栏右侧挂「私聊 XXX」按钮
    const deadWho = DECEASED_BY_VOD[vod.id];
    if (deadWho) {
      const chatHead = dlg.querySelector('.vod-chat > h3');
      if (chatHead) {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'vod-dead-dm-btn';
        btn.innerHTML = (_?.icon ? _.icon('dm') : '') + `<span>私聊 ${deadWho}</span>`;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerDeadReplayDm(cur, deadWho);
        });
        chatHead.append(btn);
        cur.deadBtn = btn;
      }
    }
    const tip = dlg.querySelector('.scrub-tip');
    if (tip) {
      cur.note = doc.createElement('div');
      Object.assign(cur.note.style, { maxWidth: '176px', margin: '0 auto 3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '12px', color: '#f6d8b8' });
      cur.note.className = 'pv-note';
      cur.note.hidden = true;
      tip.insertBefore(cur.note, tip.lastChild);
    }
    if (video) {
      const isDay0 = vod.id === 'd0001' || vod.day === 0;
      if (isDay0) dlg.classList.add('is-day0-vod');
      const L = (cur.layer = doc.createElement('div'));
      L.className = 'vod-scene' + (isDay0 ? ' is-day0-raw' : '');
      Object.assign(L.style, { position: 'absolute', inset: '0', zIndex: '2', pointerEvents: 'none' });
      const cover = doc.createElement('div');
      cover.className = 'vs-cover';
      Object.assign(cover.style, { position: 'absolute', inset: '0', background: '#050608 center / cover no-repeat', filter: 'saturate(.8)' });
      const grain = doc.createElement('div');
      Object.assign(grain.style, { position: 'absolute', inset: '0', backgroundImage: 'url("./img/ui/grain.png")', opacity: '.3', mixBlendMode: 'overlay' });
      const clabel = doc.createElement('div');
      clabel.className = 'vs-clabel';
      Object.assign(clabel.style, { position: 'absolute', left: '2.2cqw', top: '2cqw', color: 'rgba(240,240,236,.9)', font: '500 max(10px, 1.5cqw)/1 ui-monospace, Menlo, Consolas, monospace', letterSpacing: '.04em', textShadow: '0 1px 2px rgba(0,0,0,.7)' });
      cover.append(grain, clabel);
      cover.hidden = true;
      const tile = doc.createElement('div');
      tile.className = 'vs-tile';
      Object.assign(tile.style, { position: 'absolute', right: '2cqw', bottom: '2cqw', width: '24%', aspectRatio: '4 / 3', borderRadius: '.7cqw', overflow: 'hidden', background: '#000', boxShadow: '0 .4cqw 1.6cqw rgba(0,0,0,.45)', outline: '1px solid rgba(255,255,255,.22)' });
      const pic = doc.createElement('div');
      pic.className = 'vs-tpic';
      Object.assign(pic.style, { position: 'absolute', inset: '0', background: '#10131b center / cover no-repeat' });
      const tname = doc.createElement('div');
      tname.className = 'vs-tname';
      Object.assign(tname.style, { position: 'absolute', left: '.7cqw', bottom: '.6cqw', padding: '.25cqw .6cqw', borderRadius: '.4cqw', background: 'rgba(0,0,0,.5)', color: '#eef0f2', fontSize: 'max(9px, 1.1cqw)', lineHeight: '1.2' });
      const toff = doc.createElement('div');
      toff.className = 'vs-toff';
      Object.assign(toff.style, { position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', color: '#c9ccd2', font: '500 max(10px, 1.25cqw)/1 var(--mono, ui-monospace, monospace)', letterSpacing: '.04em' });
      toff.hidden = true;
      tile.append(pic, tname, toff);
      tile.hidden = true;
      const count = doc.createElement('span');
      count.className = 'ov-chip ov-count vs-count';
      Object.assign(count.style, { position: 'absolute', top: '2cqw', right: '2cqw', fontSize: 'max(9px, 1.15cqw)', lineHeight: '1' });
      count.innerHTML = (_?.icon ? _.icon('user') : '') + '<b></b>';
      count.hidden = true;
      L.append(cover, tile, count);

      // 第 0 天专属 360p 原始试播采集 HUD（试播 · 无背景音乐 · 动态 0F:RR 时长 · 21:44 黄圆珠笔特写 · 仅「在吗」在线）
      if (isDay0) {
        const rs = runStateApi.get();
        const hud = doc.createElement('div');
        hud.className = 'day0-raw-hud';
        hud.innerHTML = `<div class="d0-top"><span class="d0-pill">360P RAW · 试播</span><span class="d0-meta">无背景音乐 · 仅「在吗」在线</span></div>`
          + `<div class="d0-bot"><span class="d0-clock tnum">1999 / DAY 0 · 21:00</span><span class="d0-dur tnum">总时长 ${rs.trueRoom.durText}</span></div>`;
        const penCard = doc.createElement('div');
        penCard.className = 'day0-pen-closeup';
        penCard.hidden = true;
        penCard.innerHTML = `<div class="d0-pen-tag tnum">21:44 · 桌面近景特写</div>`
          + `<svg viewBox="0 0 220 34" width="188" height="28" aria-hidden="true"><rect x="12" y="11" width="16" height="11" rx="2.4" fill="#d9c487" stroke="#6c5622" stroke-width="1"/><polygon points="26,10 176,10.4 182,12 182,21 176,22.6 26,23" fill="#e5b935" fill-opacity=".86" stroke="#6a4e11" stroke-width="1"/><rect x="64" y="14.8" width="110" height="3.2" rx="1" fill="#241a12" opacity=".9"/><polygon points="182,12 204,15.2 204,17.8 182,21" fill="#c9a54a" stroke="#5f4716" stroke-width=".9"/><circle cx="206" cy="16.5" r="1.2" fill="#1e1b18"/></svg>`
          + `<div class="d0-pen-cap">半透明旧黄色圆珠笔停在桌沿（0.7 · 94）</div>`;
        cur.day0PenCard = penCard;
        L.append(hud, penCard);
        if (scrub && vod.penCloseAt && vod.durSec) {
          const mk = doc.createElement('button');
          mk.type = 'button';
          mk.className = 'day0-scrub-mark';
          mk.title = '21:44 · 黄色圆珠笔特写';
          mk.style.left = Math.min(96, Math.max(4, (vod.penCloseAt / vod.durSec) * 100)) + '%';
          mk.addEventListener('pointerdown', (e) => e.stopPropagation());
          mk.addEventListener('click', (e) => { e.stopPropagation(); ui().vodPlayer?.seek?.(vod.penCloseAt, true); });
          const tr = scrub.querySelector('.tr');
          if (tr) tr.append(mk);
        }
      }

      if (vod.screen) {
        const cv = doc.createElement('canvas');
        cv.className = 'vs-rec';
        cv.width = 1440; cv.height = 810;
        Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', background: '#f7f3f5' });
        L.insertBefore(cv, L.firstChild);
        cur.rec = { cv, ctx: cv.getContext('2d'), key: '' };
        recImages(vod);
      }
      video.append(L);
    }
    if (vod.clip && vod.audio) clipControls(cur, dlg);
    commentTweaks(cur, dlg);
  }

  function commentTweaks(cur, dlg) {
    const ul = dlg.querySelector('.vod-cmts');
    if (!ul) return;
    const vod = cur.vod;
    const lis = [...ul.children];
    (vod.comments || []).forEach((c, i) => {
      if (c.img && lis[i]) commentImg(lis[i], c.img);
      if (!c.deleted || !lis[i]) return;
      const span = lis[i].querySelector('span');
      if (span) { span.style.textDecoration = 'line-through'; span.style.opacity = '.45'; }
      const tag = doc.createElement('small');
      tag.textContent = ' ' + tpl('comment_deleted', '该评论已被删除');
      tag.style.color = 'var(--ink-3, #908489)';
      span?.after(tag);
    });
    const o = vod.onOpen;
    if (o && o.text) {
      const li = lis[0] ? lis[0].cloneNode(true) : null;
      if (!li) return;
      const img = li.querySelector('img'); if (img) img.src = ui()._?.avatarUrl?.('default', o.user) || img.src;
      const who = li.querySelector('.who'); if (who) who.textContent = norm(o.user);
      const at = li.querySelector('.at'); if (at) { at.textContent = tpl('comment_now', '刚刚'); at.disabled = true; }
      const sp = li.querySelector('span'); if (sp) { sp.textContent = norm(o.text); sp.style.textDecoration = ''; sp.style.opacity = ''; }
      li.querySelector('small')?.remove();
      li.style.background = 'rgba(244, 232, 236, .65)';
      li.style.transition = 'background 1.6s';
      ul.insertBefore(li, ul.firstChild);
      setTimeout(() => { li.style.background = ''; }, 900);
      const h = ul.parentNode?.querySelector('h3');
      if (h) h.textContent = h.textContent.replace(/(\d+)\s*$/, (m0, n) => String(Number(n) + 1));
    }
  }

  function commentImg(li, src) {
    const span = li.querySelector('span');
    if (!span) return;
    probe(src).then((ok) => {
      if (!li.isConnected && !li.parentNode) return;
      if (!ok) {
        const tag = doc.createElement('small');
        tag.textContent = ' ' + tpl('comment_img_missing', '[图片]');
        tag.style.color = 'var(--ink-3, #908489)';
        span.after(tag);
        return;
      }
      const b = doc.createElement('button');
      b.type = 'button';
      b.className = 'vc-img';
      Object.assign(b.style, { display: 'block', margin: '6px 0 2px', padding: '0', border: '0', background: 'none', cursor: 'zoom-in' });
      const im = doc.createElement('img');
      im.src = src; im.alt = ''; im.loading = 'lazy';
      Object.assign(im.style, { display: 'block', maxWidth: '148px', maxHeight: '108px', borderRadius: '4px', objectFit: 'cover', boxShadow: '0 0 0 1px rgba(0,0,0,.08)' });
      b.append(im);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const big = b.dataset.big !== '1';
        b.dataset.big = big ? '1' : '';
        Object.assign(im.style, big ? { maxWidth: 'min(100%, 420px)', maxHeight: '420px', objectFit: 'contain' } : { maxWidth: '148px', maxHeight: '108px', objectFit: 'cover' });
        b.style.cursor = big ? 'zoom-out' : 'zoom-in';
      });
      (span.parentNode || li).append(b);
    });
  }

  async function clipControls(cur, dlg) {
    const ok = await fetch(cur.vod.audio, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    if (!ok || V.cur !== cur) return;
    const a = (cur.track = new Audio(cur.vod.audio));
    a.preload = 'auto'; a.volume = 0.9;
    if (!cur.vod.reverse) return;
    const ctl = dlg.querySelector('.vod-ctl');
    if (!ctl) return;
    const _ = ui()._;
    const mk = (tag, cls, icon, text) => {
      const b = doc.createElement(tag);
      b.className = 'spd ' + cls;
      Object.assign(b.style, { display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' });
      b.innerHTML = (icon && _?.icon ? _.icon(icon) : '') + '<span></span>';
      b.lastChild.textContent = text;
      const ic = b.querySelector('svg'); if (ic) { ic.style.width = '14px'; ic.style.height = '14px'; }
      return b;
    };
    const rev = (cur.revBtn = mk('button', 'vod-rev', null, tpl('clip_reverse', '倒放')));
    rev.type = 'button';
    rev.addEventListener('click', (e) => { e.stopPropagation(); if (cur.rev) { reverseOff(cur, false); ui().vodPlayer?.play?.(); } else reverseOn(cur); });
    const dl = mk('a', 'vod-dl', 'download', tpl('clip_download', '下载音频'));
    dl.href = cur.vod.audio;
    dl.setAttribute('download', cur.vod.download || 'clip.wav');
    const before = ctl.querySelector('.menu-wrap');
    if (before) { ctl.insertBefore(rev, before); ctl.insertBefore(dl, before); } else ctl.append(rev, dl);
    cur.ctlEls = [rev, dl];
  }

  function heatSvg(vod) {
    const N = 500, dur = vod.durSec || 3600;
    let seed = 0; for (const c of vod.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const bumps = [{ t: 25, h: 0.34, w: 70 }];
    const at = (s) => String(s).split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
    for (const c of vod.comments || []) bumps.push({ t: at(c.at), h: 0.16, w: dur * 0.004 });
    for (const m of vod.moments || []) bumps.push({ t: m.at - 6, h: m.heat || 0.5, w: Math.max(40, dur * 0.0035) });
    for (const l of vod.later || []) bumps.push({ t: l.t, h: 0.08, w: 60 });
    const ys = [];
    let walk = 0.1;
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.5) / N) * dur;
      walk += (rnd() - 0.5) * 0.03; walk = Math.max(0.03, Math.min(0.12, walk));
      let y = walk;
      for (const b of bumps) y += b.h * Math.exp(-((t - b.t) ** 2) / (2 * b.w * b.w));
      ys.push(Math.min(1, y));
    }
    const W = 1000, H = 100;
    let d = `M0 ${H}`;
    ys.forEach((y, i) => { d += ` L${((i / (N - 1)) * W).toFixed(1)} ${(H - y * H).toFixed(1)}`; });
    d += ` L${W} ${H} Z`;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'vod-heat');
    Object.assign(svg.style, { position: 'absolute', left: '0', right: '0', top: '-14px', width: '100%', height: '26px', pointerEvents: 'none', opacity: '.62', transition: 'opacity .15s' });
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'var(--accent, #955b6d)');
    path.setAttribute('fill-opacity', '.28');
    path.setAttribute('stroke', 'var(--accent, #955b6d)');
    path.setAttribute('stroke-opacity', '.55');
    path.setAttribute('stroke-width', '1.2');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.append(path);
    return svg;
  }

  function seek(id, t) {
    const cur = V.cur;
    if (!cur || cur.id !== id) return;
    const P = ui().vodPlayer;
    P?.clearChat?.();
    const lines = [];
    for (const e of cur.ev) {
      if (e.t > t) break;
      if (e.line) lines.push(e.line);
      if (e.found && t - e.t < 60) found(cur, e.found);
    }
    for (const l of lines.slice(-280)) {
      const msg = lineMsg(cur.vod, l, cur.base);
      const row = ui().vodPlayer?.pushChat?.(msg);
      row?.classList.remove('is-new');
      decorateDeadRow(cur, row, msg);
    }
    cur.follow = true;
    follow(cur);
    if (cur.sameAt != null && t > cur.sameAt) cur.sameAt = t + 5;
    cur.lastT = t;
    cur.pt = t;
    applyState(cur, t);
    ongoing(cur, t, P?.state?.()?.rate || 1);
    if (cur.track) { try { cur.track.currentTime = t; } catch (e) { /* ignore */ } }
    if (cur.vod.clip && t < cur.vod.durSec - 0.5) { cur.ended = false; cur.slate?.remove(); cur.slate = null; }
    if (cur.rev) revSeek(cur, t);
  }

  function revSeek(cur, t) {
    const r = cur.rev, ctx = cur.actx;
    if (!r || !ctx || !cur.revBuf) return;
    if (t <= 0.1) { reverseOff(cur, true); return; }
    try { r.node.onended = null; r.node.stop(); } catch (e) { /* ignore */ }
    const node = ctx.createBufferSource();
    node.buffer = cur.revBuf; node.connect(ctx.destination);
    node.start(0, Math.max(0, cur.revBuf.duration - t));
    cur.rev = { node, from: t, at: ctx.currentTime };
    node.onended = () => { if (cur.rev && cur.rev.node === node) reverseOff(cur, true); };
  }

  function preview(id, t) {
    const v = find(id);
    if (!v) return;
    const P = ui().vodPlayer;
    const cur = V.cur;
    const dur = v.durSec || 3600;
    const win = Math.max(16, dur * 0.015);
    const m = (v.moments || []).find((x) => Math.abs(x.at - 4 - t) <= win);
    if (cur && cur.note) {
      cur.note.hidden = !m;
      cur.note.textContent = m ? norm(m.hook || '') : '';
    }
    const hit = (v.preview || []).find((p) => Math.abs(p.at - t) <= Math.max(45, dur * 0.006));
    if ((hit && hit.img === 'empty') || (m && m.img === 'empty')) { P?.setPreview?.(`./img/room/room_${v.lighting || 'night'}.jpg`); return; }
    if (v.empty) { P?.setPreview?.(`./img/room/room_${v.lighting || 'night'}.jpg`); return; }
    if (v.previews && v.previews.length) { const k = Math.min(v.previews.length - 1, Math.floor((t / dur) * v.previews.length)); P?.setPreview?.(v.previews[k]); return; }
    P?.setPreview?.(ui().vods?.thumbUrl?.(v) || null);
  }

  V.openClip = function (id, opts = {}) {
    const c = V.clips[id];
    const full = c && V.list.find((v) => v.id === c.vod);
    if (!c || !full) return false;
    const m = (full.moments || []).find((x) => x.id === c.moment);
    if (!m) return false;
    const off = m.at + c.from;
    const shiftM = Object.assign({}, m, { at: -c.from });
    const vod = {
      id: 'clip_' + id, clip: true, from: full.id, title: norm(c.title), day: full.day, lighting: full.lighting, durSec: c.durSec || 41,
      plays: plays('clip_' + id, c.plays), desc: norm(c.desc || ''), era: full.era, music: full.music, comments: (c.comments || []).map((x) => Object.assign({}, x, { user: norm(x.user), text: norm(x.text) })),
      replay: [], pool: {}, moments: [shiftM], allowSameName: false, startAt: baseTime(full) + off * 1000, generated: true,
      thumb: c.cover || ui().vods?.thumbUrl?.(full), related: c.related || [full.id], fullAt: Math.max(0, off - 20),
      viewers: full.viewers, audio: c.audio, reverse: !!c.reverse, download: c.download, onOpen: c.onOpen,
    };
    V.clipVod = vod;
    const S = st();
    S.vodPlays = S.vodPlays || {};
    S.vodPlays['clip_' + id] = (S.vodPlays['clip_' + id] || 0) + 1; V.D?.save?.();
    vod.plays = plays('clip_' + id, c.plays);
    ui().vodPlayer?.open?.(vod);
    bus()?.emit('vod:clipOpen', { id, from: opts.from || null, plays: vod.plays });
    return true;
  };

  function clipEnd(cur) {
    const vod = cur.vod;
    bus()?.emit('vod:clipEnd', { id: vod.id.replace(/^clip_/, ''), vod: vod.from });
    const video = doc.querySelector('.dlg-vod .vod-video');
    if (!video) return;
    const _ = ui()._;
    const box = (cur.slate = doc.createElement('div'));
    box.className = 'vod-slate';
    Object.assign(box.style, { position: 'absolute', inset: '0', zIndex: '4', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: '1.6cqw', background: 'rgba(14,12,11,.86)', color: '#f3ece2' });
    const h = doc.createElement('div');
    h.textContent = tpl('clip_related', '相关推荐');
    Object.assign(h.style, { font: '600 max(12px, 1.7cqw)/1.2 inherit', letterSpacing: '.04em', opacity: '.85' });
    const row = doc.createElement('div');
    Object.assign(row.style, { display: 'flex', gap: '1.6cqw', justifyContent: 'center', width: '88%' });
    for (const rid of vod.related || []) {
      const v = V.list.find((x) => x.id === rid);
      if (!v) continue;
      const a = doc.createElement('button');
      a.type = 'button';
      Object.assign(a.style, { flex: '1 1 0', maxWidth: '30%', padding: '0', border: '0', background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer', pointerEvents: 'auto' });
      const img = doc.createElement('div');
      Object.assign(img.style, { aspectRatio: '16 / 9', borderRadius: '.8cqw', background: `#2a221c center / cover url("${ui().vods?.thumbUrl?.(v) || ''}")`, position: 'relative' });
      if (v.badge) { const b = doc.createElement('span'); b.textContent = v.badge; Object.assign(b.style, { position: 'absolute', left: '.6cqw', top: '.6cqw', padding: '1px 6px', borderRadius: '4px', background: 'var(--accent, #955b6d)', color: '#fff', fontSize: 'max(10px, 1.1cqw)', fontWeight: '600' }); img.append(b); }
      const dur = doc.createElement('span');
      dur.textContent = ui().vods?.durText?.(v) || '';
      Object.assign(dur.style, { position: 'absolute', right: '.6cqw', bottom: '.6cqw', padding: '0 5px', borderRadius: '4px', background: 'rgba(0,0,0,.6)', fontSize: 'max(10px, 1.1cqw)' });
      img.append(dur);
      const tt = doc.createElement('div');
      tt.textContent = v.title + (rid === vod.from ? ' · ' + tpl('clip_full', '完整回放') : '');
      Object.assign(tt.style, { marginTop: '.6cqw', fontSize: 'max(11px, 1.35cqw)', lineHeight: '1.35', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
      const sub = doc.createElement('div');
      sub.textContent = v.desc || '';
      Object.assign(sub.style, { fontSize: 'max(10px, 1.15cqw)', opacity: '.6', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
      a.append(img, tt, sub);
      a.addEventListener('click', () => {
        if (rid === vod.from) V.pendingSeek = { id: rid, t: vod.fullAt };
        ui().vodPlayer?.close?.('switch');
        setTimeout(() => ui().vods?.open?.(rid), 60);
      });
      row.append(a);
    }
    const again = doc.createElement('button');
    again.type = 'button';
    again.innerHTML = (_?.icon ? _.icon('play') : '') + '<span>' + tpl('clip_replay', '重播') + '</span>';
    Object.assign(again.style, { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 16px', borderRadius: '999px', border: '1px solid rgba(255,255,255,.3)', background: 'rgba(255,255,255,.08)', color: 'inherit', font: 'inherit', fontSize: 'max(11px, 1.3cqw)', cursor: 'pointer', pointerEvents: 'auto' });
    const ic = again.querySelector('svg'); if (ic) { ic.style.width = '14px'; ic.style.height = '14px'; }
    again.addEventListener('click', (e) => {
      e.stopPropagation();
      const P = ui().vodPlayer;
      P?.seek?.(0, true);
      V.stage?.pause?.(false); WW.audio?.vodPause?.(false);
      P?.play?.();
    });
    box.addEventListener('click', (e) => e.stopPropagation());
    box.append(h, row, again);
    video.append(box);
  }

  V.makeExtra = function () {
    const D = V.D, S = D.st;
    if (S.extra) return;
    const real = D.lastAwayAt || WW.haunt?.lastHiddenAt || 0;
    const awayAt = real || now() - (3 + (hashStr(S.name || '') % 4)) * 60000;
    S.extra = { at: awayAt, dur: 172 + (hashStr((S.name || '') + awayAt) % 25), away: real || 0 };
    D.save();
    const vod = buildExtra(S.extra);
    V.list = [vod].concat(V.list.filter((v) => v.id !== 'extra'));
    insertWhenFree(vod, 0);
    dayThumb(vod);
  };
  function insertWhenFree(vod, n) {
    const busy = doc.querySelector('#vod-grid:hover, #vod-grid-page:hover') || ui().vodPlayer?.isOpen?.();
    if (busy && n < 60) { setTimeout(() => insertWhenFree(vod, n + 1), 1500); return; }
    ui().vods?.add?.(vod, { top: true });
  }

  function hashStr(x) { let h = 2166136261; for (const c of String(x)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }
  function spread(lines, from, to, seed) {
    const R = rng(String(seed || 'spread') + lines.join('|'));
    const n = lines.length; const out = [];
    for (let i = 0; i < n; i++) out.push({ t: Math.round(from + ((to - from) * (i + R() * 0.6)) / n), user: '寞寞', text: norm(lines[i]), kind: 'her' });
    return out;
  }
  function yourWords(S, until) {
    const ok = WW.director?.usableLine || ((x) => !!x);
    const out = [];
    for (const m of (S.msgs || []).slice().reverse()) {
      if (until && m.at && m.at > until) continue;
      const x = String(m.text || '').trim();
      if (x.length >= 2 && x.length <= 20 && ok(x) && !out.includes(x)) out.push(x);
    }
    return out;
  }
  function fillTrack(track, S, extra) {
    const words = yourWords(S, extra && extra.at ? extra.at + (extra.dur || 184) * 1000 : 0);
    const ok = WW.director?.usableLine || ((x) => !!x);
    const first = S.firstMsg && ok(S.firstMsg) ? String(S.firstMsg).trim() : '';
    const prof = WW.style?.profile?.() || {};
    const cat = (prof.catchphrases || []).find((c) => ok(c) && c.length >= 2) || '';
    const used = new Set();
    let wi = 0;
    const out = [];
    for (const l of track) {
      let miss = false;
      const text = norm(String(l.text)).replace(/\{(w|first|catch|name|away)\}/g, (_, k) => {
        let v = '';
        if (k === 'w') { while (wi < words.length && used.has(words[wi])) wi++; v = words[wi++] || ''; }
        else if (k === 'first') v = first && !used.has(first) ? first : '';
        else if (k === 'catch') v = cat && !used.has(cat) ? cat : '';
        else if (k === 'name') v = S.name || '';
        else if (k === 'away') v = extra && extra.away && WW.clock ? WW.clock.fmtTime(new Date(extra.away)) : '';
        if (!v) miss = true;
        if (k === 'w' || k === 'first' || k === 'catch') used.add(v);
        return v;
      });
      if (!miss) out.push({ t: l.t, user: '寞寞', text, kind: 'her' });
    }
    return out;
  }
  function tpl(key, def) { const raw = (V.D?.data.vods?.templates || {})[key]; return raw != null ? norm(raw) : def; }

  function buildExtra(x) {
    const light = lightAt(x.at || now());
    const track = tpl('extra_lines', [{ t: 6, text: '加更一小会儿（小声）' }, { t: 40, text: '{w}' }, { t: 90, text: '{w}' }, { t: 150, text: '等你回来（小声）' }]);
    const dur = x.dur || 184;
    return {
      id: 'extra', generated: true, title: '陪你自习 · 加更', day: WW.clock ? WW.clock.dayNumber() : 1031, lighting: light, durSec: dur, plays: plays('extra', 1),
      desc: tpl('extra_desc', '加更一小会儿'), era: 'P', music: 'piano', startAt: x.at, comments: [],
      replay: fillTrack(track, st(), x).filter((l) => l.t < dur - 4), pool: {}, allowSameName: false, thumb: './img/thumbs/extra.jpg',
    };
  }

  function buildAfterLeft(S) {
    const end = S.endedAt || S.lastLeave || now();
    const ok = WW.director?.usableLine || ((x) => !!x);
    const msgs = (S.msgs || []).filter((m) => m.at && m.at <= end + 1000 && ok(m.text));
    const start = Math.min(S.firstAt || end, msgs.length ? msgs[0].at - 30000 : end) - 5000;
    const dur = Math.max(90, Math.round((end - start) / 1000) + 12);
    const name = S.name || '';
    const day = S.endDay || (WW.clock ? WW.clock.dayNumber() : 1031);
    const c0 = new Date(start + 5000);
    const fill = (x) => norm(String(x || '')).replace('{name}', name).replace('{day}', day).replace('{clock}', String(c0.getHours()).padStart(2, '0') + ':' + String(c0.getMinutes()).padStart(2, '0'));
    const replay = [{ t: 3, user: '', text: (ui()._?.t?.('enterName', { name }) || name + ' 进入了直播间'), kind: 'system' }]
      .concat(msgs.map((m) => ({ t: Math.max(4, Math.round((m.at - start) / 100) / 10), user: name, text: m.text, self: true, avatar: S.avatar })));
    const mmss = (t) => { t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
    const firstT = replay[1] ? replay[1].t : dur * 0.2;
    const rawCmts = (V.D?.data.vods?.templates?.today_comments) || [];
    const comments = rawCmts.map((c) => Object.assign({ at: mmss(c.p === 'first' ? firstT + 3 : c.p * dur), user: norm(c.user), text: norm(c.text) }, c.img ? { img: c.img } : {}))
      .sort((a, b) => a.at.split(':').reduce((x, y) => x * 60 + +y, 0) - b.at.split(':').reduce((x, y) => x * 60 + +y, 0));
    const visits = Math.max(1, S.visits || 1);
    const base = 900 + visits * 2600 + (hashStr(name + day) % 700);
    const light = lightAt(end);
    const typeAt = dur - 6;
    const counts = S.ended ? [[0, 5], [dur * 0.62, 12], [dur * 0.72, 47], [dur * 0.8, 213], [dur * 0.88, 1284]] : [[0, 5]];
    return {
      id: 'afterleft', generated: true, screen: true, clipOf: 'today', title: fill(tpl('today_title', '【切片】第{day}天 · {name}')), by: tpl('today_by', '芝士焗饭'),
      day, lighting: light, durSec: dur, plays: plays('afterleft', base),
      desc: fill(tpl('today_desc', '')), era: 'P', music: 'piano', startAt: start, comments,
      replay, pool: {}, allowSameName: false, thumb: `./img/room/room_${light}.jpg`,
      rec: { name, avatar: S.avatar || 'default', day, plate: `./img/room/room_${light}.jpg`, typeAt, counts, seed: hashStr(name + day + start) },
      moments: [{ id: 'typed', at: typeAt + 1, heat: 0.7, hook: fill(tpl('today_hook', '我在')), lines: [], acts: [] }],
    };
  }

  // ---------- 屏幕录像（微粉素纸配色 & 寞寞命名） ----------
  const REC_IM = new Map();
  function recIm(src) {
    if (!src) return null;
    let im = REC_IM.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; REC_IM.set(src, im); im.onload = () => { if (V.cur?.rec) V.cur.rec.key = ''; }; }
    return im.complete && im.naturalWidth ? im : null;
  }
  function recSrcs(v) { const _ = ui()._; return [v.rec.plate, _?.avatarUrl?.('her'), _?.avatarUrl?.(v.rec.avatar, v.rec.name)].filter(Boolean); }
  function recImages(v) { for (const src of recSrcs(v)) recIm(src); }
  function recThumb(v) {
    const srcs = recSrcs(v);
    return Promise.all(srcs.map((src) => new Promise((res) => { const im = recIm(src); if (im) return res(); const x = REC_IM.get(src); x.addEventListener('load', res, { once: true }); x.addEventListener('error', res, { once: true }); setTimeout(res, 4000); })))
      .then(() => {
        const cv = doc.createElement('canvas');
        cv.width = 1440; cv.height = 810;
        drawRec(cv.getContext('2d'), v, v.durSec, 1440, 810);
        const out = doc.createElement('canvas');
        out.width = 640; out.height = 360;
        out.getContext('2d').drawImage(cv, 0, 0, 640, 360);
        return out.toDataURL('image/jpeg', 0.86);
      });
  }
  function drawRecAt(cur, t) {
    const R = cur.rec;
    const v = cur.vod;
    const k = t >= v.rec.typeAt - 1 ? Math.floor(t * 4) : Math.floor(t * 2);
    const key = k + '|' + (cur.rev ? 1 : 0);
    if (key === R.key) return;
    R.key = key;
    drawRec(R.ctx, v, t, 1440, 810);
  }
  const p2 = (n) => String(n).padStart(2, '0');
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fitText(c, text, w) {
    if (c.measureText(text).width <= w) return text;
    const a = [...text];
    while (a.length && c.measureText(a.join('') + '…').width > w) a.pop();
    return a.join('') + '…';
  }
  function wrapText(c, text, w, max) {
    const out = []; let line = '';
    for (const ch of [...text]) {
      if (c.measureText(line + ch).width > w && line) { out.push(line); line = ch; if (out.length === max) break; } else line += ch;
    }
    if (out.length < max && line) out.push(line);
    if (out.length === max && [...out.join('')].length < [...text].length) out[max - 1] = fitText(c, out[max - 1] + '…', w);
    return out;
  }
  function circleImg(c, im, x, y, d, fill) {
    c.save(); c.beginPath(); c.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); c.clip();
    if (im) c.drawImage(im, x, y, d, d); else { c.fillStyle = fill || '#e6dce0'; c.fillRect(x, y, d, d); }
    c.restore();
  }
  function drawRec(c, v, t, W, H) {
    const R = v.rec, _ = ui()._;
    const T = (k, o, d) => { const x = _?.t?.(k, o); return x && x !== k ? norm(x) : d; };
    const f = getComputedStyle(doc.body).fontFamily || 'sans-serif';
    const clock = new Date((v.startAt || now()) + t * 1000);
    const typed = t >= R.typeAt + 0.9 ? '我在' : t >= R.typeAt ? '我' : '';
    const done = t >= R.typeAt + 0.9;
    let count = R.counts[0][1];
    for (const [at, n] of R.counts) if (t >= at) count = n;
    c.save();
    c.fillStyle = '#f7f3f5'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 60); c.fillStyle = '#eadfe3'; c.fillRect(0, 60, W, 1);
    circleImg(c, recIm(_?.avatarUrl?.('her')), 24, 14, 32);
    c.fillStyle = '#221e20'; c.font = `700 22px ${f}`; c.fillText(T('siteName', null, '寞寞的自习室'), 66, 38);
    c.font = `17px ${f}`; c.fillStyle = '#5a5155';
    ['直播', '回放', '提问箱', '会员', '关于'].forEach((n, i) => c.fillText(n, 300 + i * 74, 37));
    c.fillStyle = '#955b6d'; c.fillRect(300, 57, 34, 3);
    const vx = 24, vy = 80, vw = 860, vh = Math.round(vw * 9 / 16);
    c.fillStyle = '#141113'; c.fillRect(vx, vy, vw, vh);
    const plate = recIm(R.plate);
    if (plate) {
      const sc = Math.max(vw / plate.naturalWidth, vh / plate.naturalHeight), sw = vw / sc, sh = vh / sc;
      c.drawImage(plate, (plate.naturalWidth - sw) / 2, (plate.naturalHeight - sh) / 2, sw, sh, vx, vy, vw, vh);
    }
    c.fillStyle = '#d9473a'; rr(c, vx + 14, vy + 14, 58, 26, 4); c.fill();
    c.fillStyle = '#fff'; c.font = `700 15px ${f}`; c.fillText('LIVE', vx + 25, vy + 32);
    const badge = `陪你自习 · 第${R.day}天 ${p2(clock.getHours())}:${p2(clock.getMinutes())}:${p2(clock.getSeconds())}`;
    c.font = `600 15px ${f}`;
    const bw = c.measureText(badge).width + 20;
    c.fillStyle = 'rgba(20,18,20,.62)'; rr(c, vx + 78, vy + 14, bw, 26, 4); c.fill();
    c.fillStyle = '#fff'; c.fillText(badge, vx + 88, vy + 32);
    const cs = String(count);
    c.font = `600 15px ${f}`;
    const cw0 = c.measureText(cs).width + 40;
    c.fillStyle = 'rgba(20,18,20,.62)'; rr(c, vx + vw - 14 - cw0, vy + 14, cw0, 26, 4); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(vx + vw - cw0 + 2, vy + 23, 4, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(vx + vw - cw0 + 2, vy + 35, 7, Math.PI, 0); c.fill();
    c.fillText(cs, vx + vw - cw0 + 14, vy + 32);
    circleImg(c, recIm(_?.avatarUrl?.('her')), vx, vy + vh + 16, 48);
    c.fillStyle = '#221e20'; c.font = `700 22px ${f}`;
    c.fillText(T('streamTitle', { day: R.day }, `陪你自习 · 第${R.day}天`), vx + 62, vy + vh + 38);
    c.font = `15px ${f}`; c.fillStyle = '#5a5155'; c.fillText('寞寞  ·  学习  ·  陪伴  ·  不露脸', vx + 62, vy + vh + 62);
    const cx = 904, cw = W - cx - 24, cy = 80, ch = H - cy - 24;
    c.fillStyle = '#fff'; rr(c, cx, cy, cw, ch, 8); c.fill(); c.strokeStyle = '#eadfe3'; c.lineWidth = 1; rr(c, cx, cy, cw, ch, 8); c.stroke();
    c.fillStyle = '#221e20'; c.font = `600 18px ${f}`; c.fillText('公屏', cx + 18, cy + 32);
    c.font = `15px ${f}`; c.fillStyle = '#908489';
    const vt = T('viewersHead', { n: count }, `在线观众（${count}）`); c.fillText(vt, cx + cw - c.measureText(vt).width - 18, cy + 32);
    c.fillStyle = '#eadfe3'; c.fillRect(cx, cy + 50, cw, 1);
    c.fillStyle = '#faf2f5'; rr(c, cx + 14, cy + 62, cw - 28, 34, 6); c.fill();
    c.fillStyle = '#784354'; c.font = `15px ${f}`; c.fillText(T('pinned', null, '主播不开麦，有事打字就好'), cx + 28, cy + 84);
    const ih = 64, iy = cy + ch - ih - 16;
    const ly = cy + 108, lh = iy - 50 - ly;
    const lines = (v.replay || []).filter((l) => l.t <= t);
    c.save(); c.beginPath(); c.rect(cx + 10, ly, cw - 20, lh); c.clip();
    let yy = ly + lh;
    const fs = 17, gap = 9, lineH = Math.round(fs * 1.45);
    const meIm = recIm(_?.avatarUrl?.(R.avatar, R.name));
    for (let i = lines.length - 1; i >= 0 && yy > ly; i--) {
      const L = lines[i];
      c.font = `${fs}px ${f}`;
      if (L.kind === 'system') {
        yy -= lineH + gap;
        c.fillStyle = '#908489'; c.textAlign = 'center'; c.fillText(fitText(c, norm(L.text), cw - 60), cx + cw / 2, yy + fs); c.textAlign = 'left';
        continue;
      }
      const at = new Date((v.startAt || now()) + L.t * 1000);
      const tm = `${p2(at.getHours())}:${p2(at.getMinutes())}`;
      c.font = `13px ${f}`;
      const tw = c.measureText(tm).width + 10;
      c.font = `600 ${fs}px ${f}`;
      const nm = norm(L.user || R.name) + '：';
      const nw = c.measureText(nm).width;
      c.font = `${fs}px ${f}`;
      const d = 24, x0 = cx + 20;
      const body = wrapText(c, norm(L.text), cw - 40 - tw - d - 8 - nw, 2);
      const hh = Math.max(d, body.length * lineH);
      yy -= hh + gap;
      c.fillStyle = '#f4e8ec'; rr(c, x0 - 6, yy - 3, cw - 28, hh + 6, 6); c.fill();
      c.fillStyle = '#908489'; c.font = `13px ${f}`; c.fillText(tm, x0, yy + fs);
      circleImg(c, meIm, x0 + tw, yy + 1, d);
      const xx = x0 + tw + d + 8;
      c.font = `600 ${fs}px ${f}`; c.fillStyle = _?.nameColor ? _.nameColor(R.name) : '#955b6d'; c.fillText(nm, xx, yy + fs * 1.05);
      c.font = `${fs}px ${f}`; c.fillStyle = '#221e20';
      body.forEach((b, k2) => c.fillText(b, xx + nw, yy + fs * 1.05 + k2 * lineH));
    }
    c.restore();
    const ix = cx + 14, iw = cw - 28;
    c.fillStyle = '#fff'; rr(c, ix, iy, iw, ih, 8); c.fill();
    c.lineWidth = 2; c.strokeStyle = typed ? '#955b6d' : '#dbcdd2'; rr(c, ix, iy, iw, ih, 8); c.stroke();
    c.font = `24px ${f}`;
    if (!typed) { c.fillStyle = '#908489'; c.fillText(T('inputPh', null, '说点什么吧'), ix + 16, iy + ih / 2 + 9); }
    else { c.fillStyle = '#221e20'; c.fillText(typed, ix + 16, iy + ih / 2 + 9); }
    if (done || Math.floor(t * 2) % 2 === 0) { const kx = ix + 16 + (typed ? c.measureText(typed).width + 2 : 0); c.fillStyle = '#221e20'; c.fillRect(kx, iy + ih / 2 - 15, 2, 30); }
    const sb = ih - 14;
    c.fillStyle = typed ? '#955b6d' : '#f1eaed'; rr(c, ix + iw - sb - 7, iy + 7, sb, sb, 6); c.fill();
    circleImg(c, meIm, cx + 16, iy - 36, 24);
    c.fillStyle = '#5a5155'; c.font = `15px ${f}`; c.fillText(R.name, cx + 48, iy - 18);
    const tt = Math.min(t, R.typeAt - 2);
    const sd = (R.seed % 1000) / 1000;
    const mx = 640 + 300 * Math.sin(tt * 0.031 + sd * 6) + 140 * Math.sin(tt * 0.083 + sd * 11);
    const my = 420 + 170 * Math.sin(tt * 0.027 + sd * 3) + 80 * Math.sin(tt * 0.11 + sd * 7);
    c.save(); c.translate(mx, my); c.scale(1.3, 1.3);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 16.2); c.lineTo(3.9, 12.5); c.lineTo(6.6, 18.9); c.lineTo(8.9, 17.9); c.lineTo(6.3, 11.7); c.lineTo(11.6, 11.7); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = '#000'; c.stroke();
    c.restore();
    const sec = Math.max(0, Math.floor(t));
    const rec = `REC ${p2(Math.floor(sec / 3600))}:${p2(Math.floor(sec / 60) % 60)}:${p2(sec % 60)}`;
    c.font = `700 18px ui-monospace, Menlo, Consolas, monospace`;
    const rw = c.measureText(rec).width + 44;
    c.fillStyle = 'rgba(12,12,14,.78)'; rr(c, W - 24 - rw, 12, rw, 36, 6); c.fill();
    if (done || Math.floor(t * 1.25) % 2 === 0) { c.fillStyle = '#e5322d'; c.beginPath(); c.arc(W - 24 - rw + 20, 30, 7, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f2f2f0'; c.fillText(rec, W - 24 - rw + 34, 37);
    c.restore();
  }

  V.refreshDay0 = function () {
    const rs = runStateApi.get();
    for (const v of V.list || []) {
      if (v.id === 'd0001' || v.day === 0) {
        v.durSec = rs.trueRoom.vodDurSec;
        v.durText = rs.trueRoom.durText;
        ui()?.vods?.update?.(v.id, { durSec: v.durSec, durText: v.durText });
      }
    }
  };

  // ---------- E19: Historical VOD (412 / 655 / 868) Dead-Account DM Underground Intel Channel ----------
  const DEAD_VOD_ACCOUNTS = {
    '橘子汽水': {
      vodId: 'd0412',
      day: 412,
      cover: '看错了吧',
      buildIntel: () => '一楼有扇防盗铁门锁着捏 钥匙在门外生锈铁皮箱里',
    },
    '阿柚': {
      vodId: 'd0655',
      day: 655,
      cover: '看错了吧',
      buildIntel: (rs) => `楼下密码前两位是 ${String(rs.doorPin || '1234').slice(0, 2)}  快记`,
    },
    '小林': {
      vodId: 'd0868',
      day: 868,
      cover: '看错了吧',
      buildIntel: () => '三楼314门一直开着亮灯能躲 （小声）里面也有脏东西',
    },
  };
  V.DEAD_VOD_ACCOUNTS = DEAD_VOD_ACCOUNTS;
  V.isDeadVodAccount = (name) => Boolean(name && Object.prototype.hasOwnProperty.call(DEAD_VOD_ACCOUNTS, name));
  V.focalDeadAccountForVod = (vodId) => {
    for (const [nm, cfg] of Object.entries(DEAD_VOD_ACCOUNTS)) if (cfg.vodId === vodId) return nm;
    return null;
  };

  V.sendDeadAccountDm = function (account, playerText = '在吗', opts = {}) {
    const spec = DEAD_VOD_ACCOUNTS[account];
    if (!spec) return null;
    const rs = runStateApi.get();
    const locked = Boolean((rs.deadDmIntercepted || {})[account]);
    const U = ui();
    if (locked) {
      if (U?.dm?.show) U.dm.show(account, '[该消息已被删除]', { ms: 5500, reply: false });
      return { account, locked: true, intercepted: true, text: '[该消息已被删除]' };
    }

    const intelText = spec.buildIntel(rs);
    const holdMs = Math.max(500, Number(opts.interceptMs) || 4500);
    let cardEl = opts.cardEl || null;
    let dmId = opts.dmId || null;
    if (!cardEl && U?.dm?.show) {
      dmId = U.dm.show(account, intelText, {
        ms: holdMs + 7500,
        reply: false,
      });
      cardEl = doc.querySelector(`.dm-card[data-id="${dmId}"]`);
    }

    let msgNode = null;
    if (cardEl) {
      const txBox = cardEl.querySelector('.dm-tx');
      if (opts.appendBubble && txBox) {
        if (playerText) {
          const meP = doc.createElement('p');
          meP.className = 'dm-me';
          meP.textContent = '我：' + playerText;
          txBox.appendChild(meP);
        }
        msgNode = doc.createElement('p');
        msgNode.className = 'dm-intel-msg';
        msgNode.textContent = intelText;
        txBox.appendChild(msgNode);
      } else if (txBox) {
        msgNode = txBox.querySelector('p');
        if (msgNode) msgNode.classList.add('dm-intel-msg');
      }
    }

    const stateRec = { account, dmId, intelText, erased: false, holdMs };
    bus()?.emit?.('vod:deadDmIntel', { account, text: intelText, holdMs });

    setTimeout(() => {
      stateRec.erased = true;
      const curRs = runStateApi.get();
      const map = Object.assign({}, curRs.deadDmIntercepted || {});
      map[account] = true;
      runStateApi.patch({ deadDmIntercepted: map });

      // D06: Main stage sudden pen stop + sharp neck snap + desk swipe erase + dm_tape_snap_erase SFX!
      try { WW.stage?.play?.('vod_dm_intercept_erase', { now: true, force: true }); } catch (e) { /* ignore */ }
      try { WW.audio?.sfx?.('dm_tape_snap_erase'); } catch (e) { /* ignore */ }

      if (msgNode) {
        msgNode.textContent = '[该消息已被删除]';
        msgNode.classList.add('dm-erased');
      } else if (cardEl) {
        const p0 = cardEl.querySelector('.dm-tx p');
        if (p0) { p0.textContent = '[该消息已被删除]'; p0.classList.add('dm-erased'); }
      }
      if (cardEl) {
        cardEl.classList.add('is-dead-locked');
        const inp = cardEl.querySelector('.dm-inp');
        if (inp) { inp.value = ''; inp.disabled = true; inp.placeholder = '该账号已停止接收私信'; }
        const btn = cardEl.querySelector('.dm-send');
        if (btn) btn.disabled = true;
        setTimeout(() => {
          const txBox = cardEl.querySelector('.dm-tx');
          if (txBox && !txBox.querySelector('.dm-cover-line')) {
            const cov = doc.createElement('p');
            cov.className = 'dm-cover-line';
            cov.textContent = spec.cover;
            txBox.appendChild(cov);
          }
        }, 260);
      }
      bus()?.emit?.('vod:deadDmIntercepted', { account, replacement: '[该消息已被删除]', cover: spec.cover });
    }, holdMs);

    return stateRec;
  };

  V.openDeadAccountDm = function (account, opts = {}) {
    const spec = DEAD_VOD_ACCOUNTS[account];
    if (!spec) return null;
    const rs = runStateApi.get();
    const locked = Boolean((rs.deadDmIntercepted || {})[account]);
    const U = ui();
    if (!U?.dm?.show) return null;
    if (locked) {
      const id = U.dm.show(account, '[该消息已被删除]', { ms: 5500, reply: false });
      const card = doc.querySelector(`.dm-card[data-id="${id}"]`);
      if (card) card.classList.add('is-dead-locked');
      return { id, locked: true };
    }
    let fired = false;
    let cardRef = null;
    const holdForReply = Math.max(500, Number(opts.interceptMs) || 4500);
    const id = U.dm.show(account, `（第${spec.day}天回放历史观众 · 发送私信）`, {
      ms: 28000,
      repliedMs: holdForReply + 5500,
      reply: true,
      replyPh: `发私信给 ${account}…`,
      onReply: (val) => {
        if (fired) return;
        fired = true;
        // Clear the default echo added by platform.js so sendDeadAccountDm formats cleanly
        const echoes = cardRef ? cardRef.querySelectorAll('.dm-me') : [];
        if (echoes.length) echoes[echoes.length - 1].remove();
        V.sendDeadAccountDm(account, val, { cardEl: cardRef, dmId: id, appendBubble: true, interceptMs: opts.interceptMs });
      },
    });
    cardRef = doc.querySelector(`.dm-card[data-id="${id}"]`);
    if (cardRef) {
      const inp = cardRef.querySelector('.dm-inp');

      setTimeout(() => inp?.focus?.(), 40);
    }
    return { id, locked: false, card: cardRef };
  };

  WW.vod = V;
})(window);
