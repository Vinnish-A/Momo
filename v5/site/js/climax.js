// Act 5 Finalized Climax & Endings (WW.climax):
// Stage 1: Tablemate Clear (`story:tablemate_clear`) & Closeup (`push_cup2`) -> Privacy-Safe `getUserMedia` (line-1 immediate track.stop()) -> 3-Round Evasion / Refusal "破纸弹手" Kickout (`pound_heavy`)
// Stage 2: Reconnect Window -> `tease_tip_pen_holder` (yellow pen rolls to bottom edge) ->
//   - Public-chat `救我` freezes her smirk & triggers 0.4–2.2s staggered logoff of agreed regulars (with low-margin cowardice check, saving `exitedActors` to `momo_v5_run_state`)
//   - Dragging yellow pen onto `陪你自习 · 第0天` VOD card ignites `ib_portal_glow` and launches `dev/tongzilou.html?room=...&pin=...&exited=...&player=...`
//   - Dragging yellow pen back to Momo triggers `reconnect_cold_snatch_insert` ("乖") -> Hand-Cam Math-17 Diary (`diary_hand_pov`) ->
//     Day 1031 10–12 Round Backspace Tug-of-War -> Ending A `《一直都在》` (`document.title = '一直都在'`) / Ending B `《正在输入》` (`12s` zero-blink stare + `door_crack_long_breath` + eternal Problem 17 writing + `寞寞 正在输入……`, `document.title = '正在输入…'`)
//   - Emits clean `WW.bus` hooks: `story:tablemate_clear`, `story:dead_end`, `story:ended` (`{ ending: 'A'|'B'|'C'|'APEX', ledger }`) for `WW.ui.endings`.
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const ui = () => WW.ui, chat = () => WW.chat, stage = () => WW.stage, audio = () => WW.audio, bus = () => WW.bus;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);

  const _st = root.setTimeout.bind(root), _ct = root.clearTimeout.bind(root);
  const DEV = /[?&]dev\b/.test(location.search);
  const DEVK = DEV ? Math.max(0.05, Math.min(1, +((location.search.match(/[?&]pace=([\d.]+)/) || [])[1] || 1))) : 1;
  const VT = new Map(); let vtN = 0, hidTotal = 0, hidAt = doc.hidden ? Date.now() : 0;
  function vArm(id, o) { o.t0 = performance.now(); o.tm = _st(() => { VT.delete(id); o.fn(); }, Math.max(0, o.left)); }
  function setTimeout(fn, ms = 0) { const id = { vt: ++vtN }; const o = { fn, left: (+ms || 0) * DEVK, t0: 0, tm: null }; VT.set(id, o); if (!doc.hidden) vArm(id, o); return id; }
  function clearTimeout(id) { const o = VT.get(id); if (o) { if (o.tm) _ct(o.tm); VT.delete(id); } else if (id != null && typeof id !== 'object') _ct(id); }
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { hidAt = Date.now(); for (const o of VT.values()) if (o.tm) { _ct(o.tm); o.tm = null; o.left -= performance.now() - t0Of(o); } }
    else { if (hidAt) { hidTotal += Date.now() - hidAt; hidAt = 0; } for (const [id, o] of VT) if (!o.tm) vArm(id, o); }
  });
  function t0Of(o) { return o.t0 || performance.now(); }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rawSleep = (ms) => new Promise((r) => _st(r, ms));

  const ENDING_TITLES = {
    A: '《一直都在》',
    B: '《正在输入》',
    C: '《意义的荒原》',
    APEX: '《光荣的进化》',
  };

  const X = {
    running: false,
    done: false,
    phase: 'idle',
    voiceUrl: null,
    voiceP: null,
    lines: {},
    testAnswer: null,
    lastLedger: null,
    // Safe no-op stubs so any legacy caller probing retired v4/early-v5 popups never throws TypeError
    sharedDesktopStub: () => Promise.resolve(null),
    quizStub: () => Promise.resolve([]),
  };

  // ---------- Session Ledger Snapshot Helper (for Ending A/B/C/APEX & Dead End UI) ----------
  function buildLocalLedgerFallback(D) {
    const st = (D && D.st) || WW.director?.st || {};
    const rs = (WW.runState && typeof WW.runState.get === 'function' ? WW.runState.get() : null) || {};
    const exited = Array.from(new Set([
      ...(Array.isArray(rs.exitedActors) ? rs.exitedActors : []),
      ...(Array.isArray(rs.exited_actors) ? rs.exited_actors : []),
      ...(Array.isArray(st.exitedActors) ? st.exitedActors : []),
    ]));
    const watchedVod0 = Boolean(
      rs.watched_vod_0 || st.watched_vod_0 || (Array.isArray(st.vodsOpened) && st.vodsOpened.includes('d0001'))
    );
    const qboxClean = rs.qbox_solution_not_asked !== undefined ? Boolean(rs.qbox_solution_not_asked) : !st.askedQboxSolution;
    const door1fClean = rs.door_1f_first_try !== undefined ? Boolean(rs.door_1f_first_try) : !st.door1fFailed;
    const nonTrueRooms = Number(rs.non_true_rooms_entered ?? st.nonTrueRoomsEntered ?? 0) || 0;
    const eligible = qboxClean && exited.length === 0 && door1fClean && nonTrueRooms === 0;
    return Object.assign(
      {
        ok: true,
        watched_vod_0: watchedVod0,
        qbox_solution_not_asked: qboxClean,
        exited_actors: exited,
        door_1f_first_try: door1fClean,
        non_true_rooms_entered: nonTrueRooms,
        apex_eligible: eligible,
        attribution_lineage: Array.isArray(rs.attribution_lineage) ? rs.attribution_lineage : [],
        actor_arcs: rs.actor_arcs || {},
        intimacy_ranks: rs.intimacy_ranks || { 原主播: 1, 橘子汽水: 3, 阿柚: 6, 小林: 8 },
      },
      X.lastLedger || {},
    );
  }

  async function resolveLedgerSnapshot(D, extraFlags = {}) {
    const fallback = buildLocalLedgerFallback(D);
    if (!WW.mogents || typeof WW.mogents.ledger !== 'function') {
      X.lastLedger = fallback;
      return fallback;
    }
    const flags = Object.assign(
      {
        watched_vod_0: fallback.watched_vod_0 || undefined,
        exited_actors: fallback.exited_actors.length ? fallback.exited_actors : undefined,
      },
      extraFlags || {},
    );
    try {
      const remote = await Promise.race([
        WW.mogents.ledger({ flags, timeoutMs: 1400 }),
        rawSleep(1500).then(() => null),
      ]);
      if (remote && remote.ok) {
        X.lastLedger = Object.assign({}, fallback, remote);
        return X.lastLedger;
      }
    } catch (e) { /* use fallback */ }
    X.lastLedger = fallback;
    return fallback;
  }
  X.resolveLedgerSnapshot = resolveLedgerSnapshot;

  // ---------- Preserved WW.voice & Helper APIs (used across director.js, haunt.js, volume.js, dex.js) ----------
  const GREET_NAME = {
    late: '{n}……这么晚了，还没睡呀。',
    early: '{n}……这么早就醒啦。',
    morning: '早上好呀……{n}。',
    noon: '中午好呀，{n}……吃饭了吗。',
    afternoon: '下午好呀……{n}。',
    evening: '晚上好呀……{n}。',
    night: '晚上好呀，{n}……还没睡呀。',
  };
  const NAMED = { back: '{n}……回来好不好呀。', here: '{n}……我在这儿呢。', welcome: '你回来啦，{n}。', refuse: '{n}……你怎么不答应我呀。', noshot: '{n}，别拍了好不好呀。', delshot: '{n}……把它删掉吧。' };
  const CALL = '{n}……你在吗？';
  const hanCount = (t) => (String(t).match(/[\u4e00-\u9fff]/g) || []).length;
  function readingFor(tpl, reading) {
    if (!reading) return '';
    const parts = tpl.split('{n}'), r = [];
    parts.forEach((p, i) => { if (i) r.push(reading); for (let k = hanCount(p); k > 0; k--) r.push('_'); });
    return r.join(' ');
  }
  function greetSlot(h = new Date().getHours()) {
    if (h < 5 || h >= 23) return 'late';
    if (h < 7) return 'early';
    if (h < 11) return 'morning';
    if (h < 14) return 'noon';
    if (h < 18) return 'afternoon';
    if (h < 21) return 'evening';
    return 'night';
  }
  X.greetSlot = greetSlot;
  X.prepareVoice = function (name, reading) {
    if (!name || !WW.api?.tts) return Promise.resolve(null);
    if (X.voiceP && X.voiceFor === name) return X.voiceP;
    X.voiceFor = name; X.lines = {}; X.voiceUrl = null;
    const say = (key, tpl, style) => WW.api.tts(tpl.replace(/\{n\}/g, name), readingFor(tpl, reading || ''), style)
      .then((u) => { if (u && X.voiceFor === name) X.lines[key] = u; return u; }).catch(() => null);
    X.voiceP = say('call', CALL, 'soft').then((u) => (X.voiceUrl = u));
    const slot = greetSlot(new Date(Date.now() + 28 * 60000).getHours());
    X.voiceP.then(() => say('greet', GREET_NAME[slot], 'soft'))
      .then(() => say('back', NAMED.back, 'soft'))
      .then(() => say('here', NAMED.here, 'soft'))
      .then(() => say('welcome', NAMED.welcome, 'soft'))
      .then(() => say('refuse', NAMED.refuse, 'soft'))
      .then(() => say('noshot', NAMED.noshot, 'soft'))
      .then(() => say('delshot', NAMED.delshot, 'soft'));
    X.lines.slot = slot;
    return X.voiceP;
  };
  async function playClip(url, maxMs, o = {}) {
    try {
      const v = await audio()?.voice?.(url, { pan: o.pan, gain: o.gain, close: o.close, behind: o.behind });
      if (v?.analyser) stage()?.mouth?.(v.analyser);
      await Promise.race([v?.ended, sleep(maxMs)]);
      return !!v;
    } catch (e) { return false; }
  }
  X.clip = (url, o = {}) => (async () => {
    const L = ui()?.live;
    if (o.mic) L?.setMic?.(true);
    if (o.mic) await sleep(450);
    const ok = await playClip(url, o.maxMs || 6000, o);
    if (o.mic) { await sleep(350); L?.setMic?.(false); }
    return ok;
  })();
  const LINE_FALLBACK = { back: './audio/voice/come_back.mp3', here: './audio/voice/brb_here.mp3', welcome: './audio/voice/welcome_back.mp3', noshot: './audio/voice/dont_shoot.mp3', delshot: './audio/voice/dont_shoot.mp3', zaima: './audio/voice/zaima_close.mp3' };
  function speakMech(text) {
    return new Promise((resolve) => {
      const host = doc.getElementById('player');
      if (!host) { resolve(); return; }
      const el = doc.createElement('div');
      Object.assign(el.style, { position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: '9%', padding: '4px 14px', background: 'rgba(0,0,0,0.62)', borderRadius: '3px', whiteSpace: 'nowrap', color: '#ecebe8', font: '500 18px/1.5 system-ui, sans-serif', letterSpacing: '0.08em', zIndex: 30, pointerEvents: 'none' });
      host.append(el);
      (async () => {
        for (const ch of [...String(text || '')]) { el.textContent += ch; await sleep(180); }
        await sleep(1200);
        el.remove();
        resolve();
      })();
    });
  }
  WW.voice = {
    clip: X.clip,
    mech: (t) => speakMech(t),
    slot: () => greetSlot(),
    keyOf: (u) => { if (!u) return ''; if (u === X.voiceUrl) return 'call'; for (const k of Object.keys(X.lines)) if (X.lines[k] === u) return k; return ''; },
    name: (o = {}) => { if (!X.voiceUrl) return Promise.resolve(false); if (!o.noCall) bus()?.emit?.('voice:named', { key: 'name' }); return X.clip(X.voiceUrl, o); },
    line: (key, o = {}) => { const u = X.lines[key] || (key === 'zaima' && X.voiceUrl) || LINE_FALLBACK[key]; if (!u) return Promise.resolve(false); if (X.lines[key] && key === 'back' && !o.noCall) bus()?.emit?.('voice:named', { key }); return X.clip(u, o); },
  };

  function mechLine(st, draft) {
    const ok = (t) => t && (WW.director?.usableLine ? WW.director.usableLine(t) : true);
    if (ok(draft) && [...draft].length >= 2) return draft;
    if (ok(st?.callback) && [...st.callback].length >= 2) return st.callback;
    return WW.director?.echoLine ? WW.director.echoLine([], 2) : '';
  }
  X.mechLine = mechLine;

  function firstImage(urls) {
    return new Promise((res) => {
      const go = (i) => { if (i >= urls.length - 1) return res(urls[urls.length - 1]); const im = new Image(); im.onload = () => res(urls[i]); im.onerror = () => go(i + 1); im.src = urls[i]; };
      go(0);
    });
  }
  X.firstImage = firstImage;
  function nextLabel() { return new Date().getHours() < 21 ? '今晚21:00' : '明晚21:00'; }
  X.nextLabel = nextLabel;

  function herSay(text) {
    const U = ui(), C = chat();
    if (C?.show) return C.show('寞寞', text, { kind: 'her', her: true });
    return U?.chat?.push?.({ user: '寞寞', text, kind: 'her', avatar: 'her', time: new Date() });
  }
  function viewerSay(user, text, color) {
    const U = ui();
    return U?.chat?.push?.({ user, text, kind: 'viewer', color, avatar: 'default', time: new Date() });
  }
  function sysNotice(text) {
    const U = ui();
    if (U?.chat?.system) return U.chat.system(text, { kind: 'notice' });
  }

  // ---------- Privacy-Redline Camera Permission Check ----------
  async function requestTablemateCameraOnce() {
    if (!root.navigator?.mediaDevices || typeof root.navigator.mediaDevices.getUserMedia !== 'function') {
      return 'unsupported';
    }
    const p = root.navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then((stream) => {
      // PRIVACY REDLINE (LINE 1 OF CALLBACK): immediately stop all tracks! Zero video/audio binding, zero frame reads!
      stream.getTracks().forEach((t) => t.stop());
      return 'granted';
    }, () => 'denied');
    return Promise.race([p, sleep(4500).then(() => 'timeout')]);
  }

  // ---------- Stage 1: Tablemate Clear (`story:tablemate_clear`) & Closeup (`push_cup2`) ----------
  const AGREE_RX = /^(好|好呀|好的|好吧|愿意|我愿意|答应|可以|行|嗯|嗯嗯|留下来|留下|陪你|一直陪你|当同桌|我在)[!！~～呀啦吧哦。.\s]*$|((不会|绝不)(离开|走|下线)|^我不(走|离开|下线)了?[!！。.\s]*$)|(后台.{0,8}关掉.{0,8}陪)|(一直.{0,4}(留下来|陪着?你))/i;
  const EXCUSE_NOT_REFUSE_RX = /(题|高数|数学|卷子|脑子|早八|作业|困|累).{0,6}(不行|不会|难|卡|写不动)/i;
  const REFUSE_RX = /^(不|别|不行|不要|算了|不去|不留)[!！~～呀啦吧哦。.\s]*$|^(不|不要|不去|不留|不行)[，,\s]|(不要当|不愿意|不当同桌|不当了|拒绝|不想留|不想陪|放我走|我要走|我走了|先走了|退订|我要下线|让我离开|滚|走开|把直播关掉|不答应|才不要|不要陪)/i;

  async function runTablemateDecision(D, opts = {}) {
    X.phase = 'tablemate';
    const S = stage(), U = ui();

    // Beat 1.1: Silent public-chat lock & progressive green-dot dimming (zero jarring quiz / shared-screen popups!)
    try { if (chat()) chat().chatterOn = false; } catch (e) { /* ignore */ }
    try { U?.live?.danmaku?.freeze?.(); } catch (e) { /* ignore */ }
    const clearPayload = { active: true, phase: 'enter', player: D?.st?.name || '' };
    bus()?.emit?.('story:tablemate_clear', clearPayload);
    try { U?.endings?.tablemateClear?.(clearPayload); } catch (e) { /* ignore */ }

    const dimList = ['夜航', '芝士焗饭', '小满', '27', '小林', '阿柚', '橘子汽水', '在吗'];
    dimList.forEach((who, idx) => {
      _st(() => { try { U?.viewers?.setState?.(who, 'grey'); } catch (e) { /* ignore */ } }, Math.round(140 * idx * DEVK));
    });

    try { S?.leanIn?.(true, { amount: 1.4 }); } catch (e) { /* ignore */ }
    herSay('让你看到那些吵人的东西了');
    await sleep(750);
    herSay('现在干净了，只有我们俩');

    // Push second steaming cup of cocoa toward right-front deskmate corner
    await Promise.race([S?.play?.('push_cup2', { now: true, force: true }) || sleep(5200), sleep(5600)]);
    S?.gaze?.('camera', { hold: 60000, blink: false });
    herSay('这杯给你，坐过来当我的同桌吧');
    await sleep(900);

    // Beat 1.2: Privacy-safe getUserMedia prompt (callback line 1 immediately stops all tracks)
    if (!opts.skipGUM) {
      const camRes = await requestTablemateCameraOnce();
      if (camRes === 'granted') {
        herSay('我就知道你会开');
        await sleep(650);
        herSay('不过我们还是打字吧，你说过的话我都想留着');
      } else if (camRes === 'denied') {
        herSay('害羞了吗，没关系，打字我也喜欢');
      }
      await sleep(600);
    }
    let breathLoop = null;
    try { breathLoop = audio()?.sfx?.('tablemate_close_breath_loop', { loop: true, gain: -2 }); } catch (e) { /* ignore */ }
    const stopBreathLoop = () => { try { breathLoop?.stop?.(); breathLoop = null; } catch (e) { /* ignore */ } };
    herSay('以后每天晚上都坐在这个位置陪我，好不好？');
    U?.chat?.setInput?.({ enabled: true, placeholder: '嗯，我一直陪你' });

    if (X.testAnswer === 'answered' || opts.decision === 'agree') {
      stopBreathLoop();
      X.testAnswer = null;
      await sleep(500);
      return 'agreed';
    }
    if (X.testAnswer === 'refused' || opts.decision === 'refuse') {
      stopBreathLoop();
      X.testAnswer = null;
      await sleep(500);
      return 'refused';
    }

    // E14: Interactive 3-round progressive evasion (`tablemate_evasion_3tier` D08 -> Round 3 forced send Ending A)
    let evasions = +(WW.runState?.get?.()?.tablemateEvasionCount || 0);
    return new Promise((resolve) => {
      let offSend = null;
      let idleTimer = null;
      let forcingRound3 = false;
      const cleanup = () => {
        clearTimeout(idleTimer);
        stopBreathLoop();
        try { offSend?.(); } catch (e) { /* ignore */ }
      };
      const handleEvasionRound = (fromIdle = false, customLine = '') => {
        if (forcingRound3) return;
        evasions = Math.min(3, evasions + 1);
        D.st.tablemateEvasionCount = evasions;
        WW.runState?.patch?.({ tablemateEvasionCount: evasions });
        D.save?.();
        bus()?.emit?.('story:tablemateEvasion', { round: evasions, fromIdle });
        if (evasions === 1) {
          S?.play?.('tablemate_evasion_3tier', { now: true, force: true, tier: 1 });
          herSay(customLine || (fromIdle ? '怎么不出声，我在问你留不留下' : '别扯别的，留不留下'));
          resetIdle();
        } else if (evasions === 2) {
          S?.play?.('tablemate_evasion_3tier', { now: true, force: true, tier: 2 });
          herSay(customLine || '杯子都给你摆好了，看着我回答');
          resetIdle();
        } else {
          // Round 3: Momo leans right up to the lens and taps Send for you -> Ending A!
          forcingRound3 = true;
          clearTimeout(idleTimer);
          herSay('不出声就是答应了，我替你按');
          U?.chat?.setInput?.({ enabled: false, value: '好' });
          S?.play?.('tablemate_evasion_3tier', { now: true, force: true, tier: 3 });
          _st(() => {
            cleanup();
            resolve('agreed');
          }, Math.round(1650 * DEVK));
        }
      };
      const resetIdle = () => {
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => handleEvasionRound(true), opts.evasionIdleMs || 16000);
      };
      offSend = bus()?.on?.('chat:send', async ({ text }) => {
        if (forcingRound3) return;
        const t = String(text || '').replace(/[\u200b-\u200f\u2028-\u202f\ufeff]/g, '').trim();
        if (!t) return;
        if (!EXCUSE_NOT_REFUSE_RX.test(t) && REFUSE_RX.test(t)) {
          herSay('坐到我下播');
          cleanup();
          resolve('refused');
          return;
        }
        if (AGREE_RX.test(t)) {
          herSay('坐稳别动');
          cleanup();
          resolve('agreed');
          return;
        }
        let pressLine = '';
        if (WW.mogents && typeof WW.mogents.v6Step === 'function') {
          const v6 = await WW.mogents.v6Step({
            act: 5,
            channel: 'public',
            text: t,
            window_tag: 'tablemate_climax',
            player_name: D?.st?.name || '',
          }, { autoApply: true, timeoutMs: 4200 }).catch(() => null);
          if (v6 && v6.ok) {
            const line0 = Array.isArray(v6.reply) && v6.reply[0] ? String(v6.reply[0]) : '';
            if (v6.decision === 'tablemate_kick') {
              herSay(line0 || '坐到我下播');
              cleanup();
              resolve('refused');
              return;
            }
            if (v6.decision === 'chat' && AGREE_RX.test(t)) {
              if (line0) herSay(line0);
              cleanup();
              resolve('agreed');
              return;
            }
            pressLine = line0;
          }
        }
        if (!forcingRound3) handleEvasionRound(false, pressLine);
      });
      resetIdle();
    });
  }

  // ---------- Tablemate Agreement -> Unstoppable Composer -> Ending A ----------
  async function runUnstoppableWelcome(D) {
    X.phase = 'unstoppable';
    await runHandCamDiary(D, { skipSnatch: true });
    const U = ui(), inp = U?.chat?.inputEl;
    const msg = '好呀 以后每一天都留在这里陪你';
    const chars = [...msg];
    let idx = 0;
    U?.chat?.setInput?.({ enabled: true, value: '', placeholder: '' });
    if (inp) { inp.classList.add('is-tug-war'); try { inp.focus(); } catch (e) { /* ignore */ } }

    await new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        doc.removeEventListener('keydown', onKey, true);
        if (inp) inp.removeEventListener('input', onInp, true);
        resolve();
      };
      const advanceChars = (n = 1) => {
        idx = Math.min(chars.length, idx + n);
        const cur = chars.slice(0, idx).join('');
        U?.chat?.setInput?.({ value: cur });
        audio()?.key?.({ near: true, gain: -3 });
        if (idx >= chars.length) _st(finish, 380);
      };
      const onKey = (e) => {
        if (finished) return;
        // Backspace cannot erase! Every single keypress types welcoming text faster!
        e.preventDefault();
        e.stopPropagation();
        advanceChars(2);
      };
      const onInp = () => {
        if (finished) return;
        const cur = chars.slice(0, idx).join('');
        if (inp && inp.value.length < cur.length) inp.value = cur;
      };
      doc.addEventListener('keydown', onKey, true);
      if (inp) inp.addEventListener('input', onInp, true);

      const iv = _st(function step() {
        if (finished) return;
        advanceChars(1);
        if (idx < chars.length) _st(step, Math.round(140 * DEVK));
      }, Math.round(140 * DEVK));
      void iv;
    });

    if (inp) inp.classList.remove('is-tug-war');
    const nm = D.st.name || '我';
    U?.chat?.setInput?.({ value: '' });
    U?.chat?.push?.({ user: nm, text: msg, self: true, kind: 'self', avatar: D.st.avatar, time: new Date() });
    await sleep(900);
    await finishEndingA(D);
  }

  // ---------- Explicit Refusal -> "破纸弹手" Kickout Scare + Door Pounding + Reconnect / Dead-End Prompt ----------
  async function runKickoutAndWaitReconnect(opts = {}) {
    X.phase = 'kickout';
    const S = stage(), A = audio(), U = ui();
    A?.music?.stop?.();
    S?.expression?.('neutral', 0, 40);
    S?.gaze?.('camera', { hold: 15000, blink: false });
    // "破纸弹手" breach + heavy door pounding!
    try { S?.breach?.('fingers', { ms: 1600 }); } catch (e) { /* ignore */ }
    try { U?.cutout?.show?.('peek_top', { ms: 1100 }); } catch (e) { /* ignore */ }
    A?.sfx?.('pound_heavy', { gain: 2 });
    _st(() => A?.sfx?.('iron_door_frantic_pound', { gain: 0.5 }), 240);
    await sleep(1100);

    // Mount diegetic kickout overlay with Reconnect button (and optional Give-Up -> Dead End path)
    let box = doc.getElementById('momo-kickout-overlay');
    if (box) box.remove();
    box = doc.createElement('div');
    box.id = 'momo-kickout-overlay';
    box.style.cssText = 'position:fixed;inset:0;z-index:9750;background:rgba(8,9,12,0.94);display:grid;place-items:center;color:#e9edf2;font-family:system-ui,-apple-system,sans-serif;';
    box.innerHTML = [
      '<div style="max-width:360px;padding:28px 26px;border-radius:12px;background:rgba(20,23,29,0.96);border:1px solid rgba(255,255,255,0.12);text-align:center;box-shadow:0 18px 48px rgba(0,0,0,0.65)">',
      '  <div style="font-size:17px;font-weight:600;letter-spacing:.04em;margin-bottom:10px">连接已中断 · 你已被移出直播间</div>',
      '  <div style="font-size:13px;color:rgba(210,218,228,0.68);line-height:1.6;margin-bottom:20px">走廊那头的门还在响。房间里还有没带走的人，桌下还有那支笔。</div>',
      '  <div style="display:flex;gap:10px;justify-content:center;align-items:center">',
      '    <button id="momo-reconnect-btn" type="button" style="height:38px;padding:0 22px;border-radius:999px;border:1px solid rgba(242,198,92,0.75);background:rgba(242,198,92,0.16);color:#fbe39e;font-size:14px;font-weight:600;letter-spacing:.06em;cursor:pointer">重新进入直播间</button>',
      '    <button id="momo-giveup-btn" type="button" style="height:38px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.14);background:transparent;color:rgba(210,218,228,0.58);font-size:12.5px;cursor:pointer">放弃重连</button>',
      '  </div>',
      '</div>',
    ].join('');
    doc.body.appendChild(box);
    A?.sfx?.('pound_heavy', { gain: 0 });

    return new Promise((resolve) => {
      const btn = box.querySelector('#momo-reconnect-btn');
      const giveUpBtn = box.querySelector('#momo-giveup-btn');
      const go = (res) => { box.remove(); resolve(res); };
      btn?.addEventListener('click', () => go('reconnected'), { once: true });
      giveUpBtn?.addEventListener('click', () => go('abandoned'), { once: true });
      if (opts.abandonReconnect) _st(() => go('abandoned'), Math.round(400 * DEVK));
      else if (opts.autoReconnect) _st(() => go('reconnected'), Math.round(600 * DEVK));
    });
  }

  // ---------- Stage 2: Reconnect Window (`tease_tip_pen_holder` -> `D09` Ib Blackout Crawl -> `救我` `D10` Frame-Brace Exit OR `D03` Pen Return) ----------
  const DEFAULT_PANIC_SIGNAL_RX = /(救我|救命|快退|帮我|现在|快跑|一起退|下线|撤)/;
  function matchesEscapeSignalText(rawText, rs, dst) {
    const t = String(rawText || '').trim();
    if (!t) return false;
    if (DEFAULT_PANIC_SIGNAL_RX.test(t)) return true;
    const map = Object.assign({}, (dst && dst.agreedSignalWords) || {}, (rs && rs.agreedSignalWords) || {});
    for (const w of Object.values(map)) {
      const s = String(w || '').trim();
      if (s && t.includes(s)) return true;
    }
    return false;
  }
  X.matchesEscapeSignalText = matchesEscapeSignalText;

  function triggerStaggeredRegularsExit(D, signalText = '') {
    const rs = WW.runState ? WW.runState.get() : {};
    const deadMisfired = new Set(rs.misfiredDeadActors || []);
    const rawAgreed = Array.from(new Set([...(rs.agreedActors || []), ...(D.st.agreedActors || [])]))
      .filter((a) => !deadMisfired.has(a));
    // E12: Filter by custom per-actor signal word if an actor specified a custom word and player didn't use a universal panic word
    const sigWords = Object.assign({}, D.st.agreedSignalWords || {}, rs.agreedSignalWords || {});
    const isDefaultPanic = !signalText || DEFAULT_PANIC_SIGNAL_RX.test(signalText);
    const agreed = rawAgreed.filter((who) => {
      const custom = sigWords[who] || sigWords['*'];
      if (!custom || isDefaultPanic) return true;
      return String(signalText).includes(custom);
    });
    const margins = Object.assign({}, D.st.convictionMargin || {}, rs.convictionMargin || {});
    const cheeseAlive = !!(rs.cheeseAlive || D.st.cheeseAlive);
    // E10: Cross-leaking that other regulars are also exiting increases Cheese/Yehang bystander cowardice threshold!
    const cowardThreshold = rs.knowsOthersExiting ? 0.76 : 0.50;
    const exited = Array.isArray(rs.exitedActors) ? rs.exitedActors.slice() : [];
    let frameBraceTriggered = false;

    const recordExit = (who) => {
      if (!exited.includes(who)) exited.push(who);
      D.st.exitedActors = exited.slice();
      WW.runState?.patch?.({ exitedActors: exited.slice() });
      D.save?.();
      ui()?.viewers?.remove?.(who);
      sysNotice(who + ' 退出了直播间');
      bus()?.emit?.('story:regularExited', { actor: who, exitedActors: exited.slice() });
      // D10 FLAGSHIP: The instant the first green dot extinguishes on the right viewer list, Momo spots the escape,
      // braces the physical right vertical border of the livestream frame, and walks out off-screen to hunt them!
      if (!frameBraceTriggered && exited.length > 0) {
        frameBraceTriggered = true;
        try { stage()?.playIbFrameBraceExit?.({ stayOffscreen: true }); } catch (e) { /* ignore */ }
      }
    };

    if (!agreed.length) {
      // D01: 0 regulars agreed -> Ib blackout recedes to cold desk smirk + taunt_lonely_chuckle + '没人理你呀'
      try { stage()?.setIbCrawlMode?.(false); } catch (e) { /* ignore */ }
      try { stage()?.play?.('taunt_lonely_chuckle', { now: true, force: true, clearIbHold: true }); } catch (e) { /* ignore */ }
      _st(() => herSay('没人理你呀'), 650);
      return { scheduled: false, agreedCount: 0, exited };
    }

    // Deterministically compute final exiting list up front so fast pen drags never truncate exitedActors!
    const planned = [];
    if (agreed.includes('27')) planned.push(['27', 420]);
    if (agreed.includes('小满')) planned.push(['小满', 900]);
    if (agreed.includes('芝士焗饭') && cheeseAlive) {
      const m = margins['芝士焗饭'] ?? 0.65;
      if (m < cowardThreshold && (exited.length + planned.length) >= 1) {
        _st(() => bus()?.emit?.('story:regularCowardice', { actor: '芝士焗饭', margin: m, knowsOthersExiting: !!rs.knowsOthersExiting }), 1580);
      } else {
        planned.push(['芝士焗饭', 1580]);
      }
    }
    if (agreed.includes('夜航') && !D.st.yehangHostileLocked) {
      const m = margins['夜航'] ?? 0.55;
      if (m < cowardThreshold && (exited.length + planned.length) >= 1) {
        _st(() => bus()?.emit?.('story:regularCowardice', { actor: '夜航', margin: m, knowsOthersExiting: !!rs.knowsOthersExiting }), 2050);
      } else {
        planned.push(['夜航', 2050]);
      }
    }
    if (planned.length > 0) {
      const committed = Array.from(new Set([...exited, ...planned.map((p) => p[0])]));
      D.st.exitedActors = committed.slice();
      WW.runState?.patch?.({ exitedActors: committed.slice() });
      D.save?.();
      try { WW.mogents?.syncSessionState?.({ exited_actors: committed.slice() }); } catch (e) { /* ignore */ }
      // Prevent pen catch-back onto an empty chair once Momo walks off-screen to hunt!
      WW.crossPen?.setCatchEnabled?.(false);
      for (const [who, delayMs] of planned) {
        _st(() => recordExit(who), delayMs);
      }
    }
    return { scheduled: planned.length > 0, agreedCount: agreed.length, willExitCount: planned.length, exited: D.st.exitedActors || exited };
  }

  async function runReconnectWindow(D, opts = {}) {
    X.phase = 'reconnect';
    const S = stage(), U = ui();
    const exitClearPayload = { active: false, phase: 'exit', player: D?.st?.name || '' };
    bus()?.emit?.('story:tablemate_clear', exitClearPayload);
    try { U?.endings?.tablemateClear?.(exitClearPayload); } catch (e) { /* ignore */ }

    try { S?.leanIn?.(false); } catch (e) { /* ignore */ }
    S?.shot?.('stream');
    S?.gaze?.('camera', { hold: 60000, blink: false });
    sysNotice((D.st.name || '你') + ' 重新进入了直播间');
    U?.chat?.setInput?.({ enabled: true, placeholder: '说点什么吧（或发出暗号 / 拖动底下的黄圆珠笔）' });

    let windowResolve = null;
    const windowP = new Promise((r) => { windowResolve = r; });

    D._reconnectSignalFired = false;
    WW.crossPen?.configure?.({
      mode: 'act5',
      allowPortal: true,
      allowCatch: true,
      signalSent: false,
      onCatch: () => {
        try { S?.setIbCrawlMode?.(false); } catch (e) { /* ignore */ }
        if (windowResolve) { const r = windowResolve; windowResolve = null; r('returned'); }
      },
    });

    // 1) Momo locks eyes with a cold smirk and deliberately tips the 3D pen holder with one finger!
    if (S?.play) {
      await Promise.race([
        S.play('tease_tip_pen_holder', { now: true, force: true, dropHeroOffscreen: true }),
        rawSleep(6000),
      ]);
    }
    try { if (chat()) chat().chatterOn = false; } catch (e) { /* ignore */ }
    if (WW.crossPen && !WW.crossPen.active) {
      S?.penHolder?.setHeroOffscreen?.(true);
      WW.crossPen.spawn({ mode: 'act5', allowPortal: true });
    }

    // 2) D09 FLAGSHIP: Room plunges into Ib abyssal blackout; Momo crawls forward across the desk toward screen glass demanding the pen!
    if (S?.playIbCrawlDemand && !opts.skipIbCrawl) {
      S.playIbCrawlDemand({ holdEnd: true });
      _st(() => { if (X.phase === 'reconnect') herSay('把笔捡起来给我'); }, 1400);
    }

    let signalFired = false;
    let vainTimer = null;
    const offSend = bus()?.on?.('chat:send', ({ text }) => {
      if (X.phase !== 'reconnect') return;
      const t = String(text || '').trim();
      const rs = WW.runState ? WW.runState.get() : {};
      if (!signalFired && matchesEscapeSignalText(t, rs, D.st)) {
        signalFired = true;
        D._reconnectSignalFired = true;
        // D02: 3-frame smirk vanish & Kubrick iris lock before exit check
        S?.expression?.('neutral', 0, 30);
        S?.gaze?.('camera', { hold: 60000, blink: false });
        const out = triggerStaggeredRegularsExit(D, t);
        if (out && out.scheduled) {
          WW.crossPen?.setSignalSent?.(true);
          // Arm Day 0 VOD portal badge once Momo braces the frame & walks out off-screen!
          _st(() => {
            const allDay0 = doc.querySelectorAll('.vod-card[data-id="d0001"]');
            allDay0.forEach((c) => c.classList.add('ib_portal_glow'));
            if (WW.crossPen?.portalArmed) {
              doc.querySelectorAll('.ib-portal-badge').forEach((b) => { b.textContent = '立即进入 第0天'; });
              bus()?.emit?.('story:portalReadyAfterSignal', { url: WW.crossPen.buildPortalUrl() });
            }
          }, 2400);
        }
        // E15: If regulars actually logged off for you and you stand still for 28s without entering Day 0 or returning pen -> Dead End
        const vainMs = opts.vainSacrificeTimeoutMs != null ? opts.vainSacrificeTimeoutMs : 28000;
        vainTimer = setTimeout(() => {
          const curExited = (WW.runState?.get?.()?.exitedActors || D.st?.exitedActors || []);
          if (X.phase === 'reconnect' && curExited.length > 0 && windowResolve) {
            WW.crossPen?.hide?.();
            windowResolve('vain_timeout');
          }
        }, vainMs);
      }
    });

    if (opts.autoReturnPen) {
      _st(() => {
        try { S?.setIbCrawlMode?.(false); } catch (e) { /* ignore */ }
        WW.crossPen?.hide?.();
        if (windowResolve) { const r = windowResolve; windowResolve = null; r('returned'); }
      }, Math.round(900 * DEVK));
    }

    const res = await windowP;
    clearTimeout(vainTimer);
    try { offSend?.(); } catch (e) { /* ignore */ }
    return res;
  }

  // ---------- Stage 2b: Pen Returned -> `patronizing_retrieve_pen` (`D03`, "乖", >=5cm rim clear) -> Hand-Cam Math-17 Diary ----------
  async function runHandCamDiary(D) {
    X.phase = 'diary';
    const S = stage();
    const nm = D.st.name || '你';
    try { S?.setIbCrawlMode?.(false); } catch (e) { /* ignore */ }
    const rsNow = WW.runState ? WW.runState.get() : {};
    const hadSignalOrExit = Boolean(D._reconnectSignalFired || (Array.isArray(rsNow.exitedActors) && rsNow.exitedActors.length > 0));
    const retrieveClip = hadSignalOrExit ? 'patronizing_retrieve_pen' : 'reconnect_cold_snatch_insert';
    await Promise.race([
      S?.play?.(retrieveClip, { now: true, force: true, clearIbHold: true }) || sleep(4000),
      sleep(4500),
    ]);
    herSay(hadSignalOrExit ? '乖' : '这支笔本来就不该离开桌子');
    await sleep(900);

    // Switch to top-down Hand-Cam (`diary_hand_pov`)
    sysNotice('主播切换到了手部机位');
    S?.shot?.('hand');
    ui()?.live?.setCam?.('hand');

    const pad2 = (n) => String(n).padStart(2, '0');
    const dtNow = new Date();
    const hhmmStr = pad2(dtNow.getHours()) + ':' + pad2(dtNow.getMinutes());
    const awayLine = (D.st.awayLines && D.st.awayLines[0]) || `${hhmmStr} 视线离开屏幕 6秒`;
    const delDraft = (D.st.deletedDrafts && D.st.deletedDrafts[D.st.deletedDrafts.length - 1]) || D.qDeleted || '怎么关掉同桌模式';

    const diaryPages = [
      {
        name: '橘子汽水',
        violent: true,
        crossed: [1, 2, 3, 4],
        lines: [
          '第412天 · 数学卷三',
          '橘子汽水 说困了想下线',
          '橘子汽水 橘子汽水 橘子汽水',
          '23:18 切出去 9秒',
          '橘子汽水 留下来了',
        ],
      },
      {
        name: '阿柚',
        violent: true,
        crossed: [1, 2, 3, 4],
        lines: [
          '第655天 · 换元积分',
          '阿柚 说晚安明天见',
          '阿柚 阿柚 阿柚 阿柚',
          '00:07 鼠标移向关闭按钮',
          '阿柚 一直坐在这里',
        ],
      },
      {
        name: '小林',
        violent: true,
        crossed: [1, 2, 3, 4],
        lines: [
          '第868天 · 第17题',
          '小林 说明天开始不来了',
          '小林 小林 小林 小林',
          '22:51 打了又删：救命',
          '小林 哪儿也没去',
        ],
      },
      {
        name: nm,
        distortFrom: 4,
        crossed: [1],
        lines: [
          '17. 解：I = ∫₀¹ x·ln(1+x²) / (1+x²)² dx',
          '令 x = tan θ，dx = sec²θ dθ（舍）',
          '改令 u = 1+x²，du = 2x dx ⇒ ½ ∫₁² (ln u)/u² du',
          '= ½ [ −(ln u)/u ]₁² + ½ ∫₁² u⁻² du',
          `= ½ ( −ln 2 / 2 + ${nm} ${nm} ${nm}`,
          `${nm} ${nm} ${nm} ${nm}`,
          awayLine,
          `打了又删：${delDraft}`,
          `${nm} ${nm} 一直都在`,
        ],
      },
    ];

    S?.notebook?.({ pages: diaryPages, page: 3, live: false, instant: true });
    bus()?.emit?.('story:diary_hand_pov', { pages: diaryPages.length, player: nm });
    await sleep(2800);

    // Flip backward past violently crossed-out 小林 (Day 868), 阿柚 (Day 655), 橘子汽水 (Day 412) with page + paper_tear_pen SFX!
    for (const pi of [2, 1, 0]) {
      audio()?.sfx?.('page');
      if (S?.notebook?.flipTo) {
        await Promise.race([S.notebook.flipTo(pi), sleep(1800)]);
      }
      audio()?.sfx?.('paper_tear_pen');
      await sleep(1150);
    }

    S?.shot?.('stream');
    ui()?.live?.setCam?.('main');
    await sleep(600);
  }

  // ---------- Stage 2c: Day 1031 10–12 Round Backspace Tug-of-War ----------
  const TUG_ROUNDS = [
    // Rounds 1–3: slow welcoming phrases forced through your new regular account
    { round: 1, phrases: ['新来的? 一起写题吧'], charMs: 165, graceMs: 2600, ghost: ['游客_3819', '真一直在写题啊', '#8a939e'] },
    { round: 2, phrases: ['主播在写17题 别关页面就行'], charMs: 155, graceMs: 2500 },
    { round: 3, phrases: ['坐下来挂着自习就行'], charMs: 145, graceMs: 2400, ghost: ['游客_3819', '播了三年？', '#8a939e'] },
    // Rounds 4–7: 2x speed + dead victim accounts speaking flatly in public chat while living regulars stay dead silent!
    { round: 4, phrases: ['我一直在这陪她写题'], charMs: 82, graceMs: 2200, ghost: ['游客_3819', '怎么没人说话', '#8a939e'] },
    { round: 5, phrases: ['哪儿也不去就在这'], charMs: 80, graceMs: 2150, ghost: ['小林', '写题呢 别吵', '#6a8fbf'] },
    { round: 6, phrases: ['不用开麦 挂着看就好'], charMs: 78, graceMs: 2100, ghost: ['阿柚', '一直都在写第3套', '#c9a227'] },
    { round: 7, phrases: ['以后每天晚上都在'], charMs: 74, graceMs: 2050, ghost: ['橘子汽水', '坐久了就不想走了', '#e08a3c'] },
    // Rounds 8–11: public chat freezes completely while Momo lifts her eyes to lock onto the camera!
    { round: 8,  phrases: ['别走', '别走'],         charMs: 56, graceMs: 1950, freezeChat: true },
    { round: 9,  phrases: ['陪我', '陪我'],         charMs: 54, graceMs: 1900, freezeChat: true },
    { round: 10, phrases: ['我在', '我在', '我在'], charMs: 50, graceMs: 1850, freezeChat: true },
    { round: 11, phrases: ['一直都在', '一直都在'], charMs: 48, graceMs: 1850, freezeChat: true },
    { round: 12, phrases: ['同桌', '一直都在', '一直都在'], charMs: 46, graceMs: 1850, freezeChat: true },
  ];

  async function runSingleTugRound(spec, U, opts = {}) {
    const inp = U?.chat?.inputEl;
    if (!inp) return 'won';
    if (spec.ghost) {
      viewerSay(spec.ghost[0], spec.ghost[1], spec.ghost[2]);
    }
    if (spec.freezeChat) {
      U?.live?.danmaku?.freeze?.();
      stage()?.gaze?.('camera', { hold: 60000, blink: false });
    }
    bus()?.emit?.('story:tugRound', { round: spec.round, total: TUG_ROUNDS.length });

    if (opts.autoLoseRound === spec.round) {
      inp.value = spec.phrases[0];
      await rawSleep(120);
      return { outcome: 'lost', sentText: spec.phrases[0] };
    }
    if (opts.autoWinTug) {
      inp.value = spec.phrases[0];
      await rawSleep(45);
      inp.value = '';
      return { outcome: 'won' };
    }

    return new Promise((resolve) => {
      let burstIdx = 0;
      let charIdx = 0;
      let typingBurst = true;
      let done = false;
      let typeTimer = null;
      let deadlineTimer = null;

      const finish = (res) => {
        if (done) return;
        done = true;
        clearTimeout(typeTimer);
        clearTimeout(deadlineTimer);
        inp.removeEventListener('keydown', onKey, true);
        inp.removeEventListener('input', onInput, true);
        resolve(res);
      };

      const armDeadline = () => {
        clearTimeout(deadlineTimer);
        deadlineTimer = setTimeout(() => {
          if (done) return;
          const val = (inp.value || '').trim();
          if (!val) {
            if (burstIdx < spec.phrases.length) {
              startNextBurst();
            } else {
              finish({ outcome: 'won' });
            }
          } else {
            finish({ outcome: 'lost', sentText: val || spec.phrases[spec.phrases.length - 1] });
          }
        }, spec.graceMs);
      };

      const checkCleared = () => {
        if (done) return;
        if (!typingBurst && (inp.value || '') === '') {
          clearTimeout(deadlineTimer);
          if (burstIdx < spec.phrases.length) {
            clearTimeout(typeTimer);
            typeTimer = setTimeout(startNextBurst, 150);
          } else {
            finish({ outcome: 'won' });
          }
        }
      };

      const startNextBurst = () => {
        if (done) return;
        if (burstIdx >= spec.phrases.length) {
          typingBurst = false;
          if ((inp.value || '').trim() === '') finish({ outcome: 'won' });
          else armDeadline();
          return;
        }
        typingBurst = true;
        const targetChars = [...spec.phrases[burstIdx]];
        charIdx = 0;
        const stepChar = () => {
          if (done) return;
          if (charIdx < targetChars.length) {
            inp.value = (inp.value || '') + targetChars[charIdx++];
            audio()?.key?.({ near: true, gain: -4 });
            typeTimer = setTimeout(stepChar, spec.charMs);
          } else {
            burstIdx++;
            typingBurst = false;
            if ((inp.value || '') === '') {
              checkCleared();
            } else {
              armDeadline();
            }
          }
        };
        stepChar();
      };

      const onKey = (e) => {
        if (done) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const val = (inp.value || '').trim() || spec.phrases[0];
          finish({ outcome: 'lost', sentText: val });
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          // Real responsive Backspace resistance: allow player to chew away characters even mid-burst!
          e.preventDefault();
          e.stopPropagation();
          const charsNow = [...(inp.value || '')];
          if (charsNow.length > 0) {
            charsNow.pop();
            inp.value = charsNow.join('');
          }
          checkCleared();
          return;
        }
        // Swallow player-typed resistance characters (e.g. 快跑) so only Backspace/Delete can fight the possession!
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
        }
      };

      const onInput = () => {
        checkCleared();
      };

      inp.addEventListener('keydown', onKey, true);
      inp.addEventListener('input', onInput, true);
      try { inp.focus(); } catch (e) { /* ignore */ }
      inp.value = '';
      startNextBurst();
    });
  }

  async function runBackspaceTugOfWar(D, opts = {}) {
    X.phase = 'tug_of_war';
    const U = ui(), S = stage(), A = audio(), inp = U?.chat?.inputEl;
    // Day 1031 opening: 21:00 study stream resumes with piano, cocoa steam, and your green dot lit among regulars
    try { U?.live?.title?.('陪你自习 · 第1031天'); } catch (e) { /* ignore */ }
    S?.steam?.(true);
    S?.play?.('write', { now: true, force: true });
    const rs = WW.runState ? WW.runState.get() : {};
    const exited = Array.isArray(rs.exitedActors) ? rs.exitedActors : [];
    const cheeseAlive = !!(rs.cheeseAlive || D.st.cheeseAlive) && !exited.includes('芝士焗饭');
    if (!exited.includes('小满')) viewerSay('小满', '第2套还剩最后一道', '#5f9a4c');
    if (cheeseAlive) viewerSay('芝士焗饭', '写完了', '#d9822b');
    else viewerSay('芝士焗饭', '刚点完外卖 坐着写吧', '#d9822b');
    void A;
    U?.chat?.setInput?.({ enabled: true, value: '', placeholder: '按住 / 连按 Backspace 删掉它！' });
    if (inp) { inp.classList.add('is-tug-war'); try { inp.focus(); } catch (e) { /* ignore */ } }

    // Mobile/mouse clear helper × button so touch devices can also fight all 11 rounds!
    let clearBtn = null;
    if (inp && inp.parentElement && !inp.parentElement.querySelector('.tug-clear-btn')) {
      clearBtn = doc.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'tug-clear-btn';
      clearBtn.textContent = '⌫';
      clearBtn.title = '退格删除';
      clearBtn.style.cssText = 'flex:none;height:28px;padding:0 9px;margin-right:4px;border-radius:6px;border:1px solid rgba(158,59,59,0.5);background:rgba(158,59,59,0.14);color:#9e3b3b;font-weight:700;cursor:pointer;';
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
      });
      inp.after(clearBtn);
    }

    let lostText = null;
    for (const spec of TUG_ROUNDS) {
      const res = await runSingleTugRound(spec, U, opts);
      if (res && res.outcome === 'lost') {
        lostText = res.sentText || '我在';
        break;
      }
      await rawSleep(opts.autoWinTug ? 25 : 220);
    }

    if (inp) { inp.classList.remove('is-tug-war'); inp.value = ''; }
    clearBtn?.remove();

    if (lostText) {
      const nm = D.st.name || '我';
      U?.chat?.push?.({ user: nm, text: lostText, self: true, kind: 'self', avatar: D.st.avatar, time: new Date() });
      await sleep(700);
      await finishEndingA(D);
      return 'A';
    }

    await finishEndingB(D, opts);
    return 'B';
  }

  // ---------- Dead End Black Screen (`story:dead_end`) ----------
  async function deadEnd(D, opts = {}) {
    X.phase = 'dead_end';
    const A = audio(), S = stage(), U = ui();
    A?.music?.stop?.();
    A?.pen?.(false);
    if (opts.sfx !== false) {
      A?.sfx?.('pound_heavy', { gain: 1.5 });
    }
    S?.setVisible?.(false);
    U?.chat?.setInput?.({ enabled: false, placeholder: '' });
    const ledger = opts.ledger || (await resolveLedgerSnapshot(D));
    const payload = {
      reason: opts.reason || 'caught',
      ending: opts.ending || null,
      title: opts.title || '连接中断',
      canRetry: opts.canRetry !== false,
      ledger,
    };
    bus()?.emit?.('story:dead_end', payload);
    try {
      if (typeof U?.endings?.showDeadEnd === 'function') U.endings.showDeadEnd(payload);
      else if (typeof U?.endings?.deadEnd === 'function') U.endings.deadEnd(payload);
    } catch (e) { /* ignore */ }
    X.running = false;
    return 'DEAD_END';
  }
  X.deadEnd = deadEnd;

  // ---------- Ending A: 《一直都在》 (`document.title = '一直都在'`) ----------
  async function finishEndingA(D) {
    X.phase = 'ending_A';
    const st = D.st;
    st.answered = true;
    st.refused = false;
    st.ending = 'A';
    doc.title = '一直都在';
    herSay('太好啦 以后我们就一直都在一起啦');
    const ledger = await resolveLedgerSnapshot(D);
    await sleep(1400);
    end(D, { ending: 'A', docTitle: '一直都在', statusText: '《一直都在》', ledger });
  }

  // ---------- Ending B: 《正在输入》 (`12s` Zero-Blink Stare + `door_crack_long_breath.mp3` + Eternal Problem 17 + `寞寞 正在输入……`) ----------
  async function finishEndingB(D, opts = {}) {
    X.phase = 'ending_B_stare';
    const S = stage(), A = audio(), U = ui(), st = D.st;
    // 1. Piano & cocoa steam hard-cut to 0 on the exact victory frame!
    A?.music?.stop?.();
    A?.pen?.(false);
    S?.steam?.(false);
    S?.steam?.(false, { cup: 'cup2' });
    U?.live?.danmaku?.clear?.(0);

    // 2. 12-second zero-blink stare + `door_crack_long_breath.mp3`!
    const stareMs = opts.stareMs != null ? opts.stareMs : 12000;
    A?.sfx?.('door_crack_long_breath', { gain: 1.5 });
    S?.play?.('day1031_hard_freeze_12s_stare', { now: true, force: true, ms: stareMs });
    const ledgerP = resolveLedgerSnapshot(D);
    await rawSleep(opts.stareMs != null ? opts.stareMs : Math.round(12000 * DEVK));
    const ledger = await ledgerP;

    // 3. Bows head to write Problem 17 forever while bottom status bar pulses `寞寞 正在输入……` endlessly!
    X.phase = 'ending_B';
    st.refused = true;
    st.answered = false;
    st.ended = true;
    st.endedAt = now();
    st.ending = 'B';
    D.hold = true;
    D.save?.();

    S?.gaze?.(null);
    S?.play?.('write', { now: true, force: true, ms: 1e8 });
    A?.pen?.(true);

    doc.title = '正在输入…';
    U?.chat?.setInput?.({ enabled: false, value: '', placeholder: '寞寞 正在输入……' });
    U?.chat?.typing?.(true, '寞寞');
    // Pulse 3.0s on -> 0.5s off forever ("每停三秒灭半秒又重新亮起，周而复始永不发出")
    _st(function keepTyping() {
      doc.title = '正在输入…';
      const barEl = doc.querySelector('.momo-eternal-typing');
      if (barEl) barEl.style.opacity = '0';
      U?.chat?.typing?.(false);
      _st(() => {
        const b2 = doc.querySelector('.momo-eternal-typing');
        if (b2) b2.style.opacity = '1';
        U?.chat?.typing?.(true, '寞寞');
        _st(keepTyping, 3000);
      }, 500);
    }, 3000);

    if (!doc.querySelector('.momo-eternal-typing')) {
      const bar = doc.createElement('div');
      bar.className = 'momo-eternal-typing';
      bar.textContent = '寞寞 正在输入……';
      doc.body.appendChild(bar);
    }

    const payload = { ending: 'B', title: '《正在输入》', ledger };
    bus()?.emit?.('story:ended', payload);
    try { U?.endings?.show?.(payload); } catch (e) { /* ignore */ }
    X.running = false;
    X.done = true;
  }

  // ---------- Ending C & Ending APEX Settlement Helpers ----------
  async function finishEndingC(D, opts = {}) {
    X.phase = 'ending_C';
    const effD = D || WW.director || { st: {} };
    const ledger = opts.ledger || (await resolveLedgerSnapshot(effD, { returned_pen_to_origin_host: true, completed_ending_c_before: true }));
    end(effD, {
      ending: 'C',
      docTitle: '直播已结束',
      statusText: '《意义的荒原》',
      ledger,
      survivors: opts.survivors || [],
      sacrificed: opts.sacrificed || [],
    });
    return 'C';
  }
  X.finishEndingC = finishEndingC;

  async function finishEndingApex(D, opts = {}) {
    X.phase = 'ending_APEX';
    const effD = D || WW.director || { st: {} };
    const st = effD.st || (effD.st = {});
    const ledger = opts.ledger || (await resolveLedgerSnapshot(effD, { true_room_opened: true }));
    st.ended = true;
    st.endedAt = now();
    st.ending = 'APEX';
    effD.hold = true;
    effD.save?.();
    audio()?.music?.stop?.();
    audio()?.pen?.(false);
    doc.title = '光荣的进化';
    const payload = { ending: 'APEX', title: '《光荣的进化》', ledger };
    bus()?.emit?.('story:ended', payload);
    try {
      if (typeof ui()?.endings?.showApex === 'function') ui().endings.showApex(payload);
      else if (typeof ui()?.endings?.show === 'function') ui().endings.show(payload);
    } catch (e) { /* ignore */ }
    X.running = false;
    X.done = true;
    return 'APEX';
  }
  X.finishEndingApex = finishEndingApex;

  // ---------- Main Act 5 Entrypoint ----------
  X.run = async function (D, opts = {}) {
    if (X.running) return;
    X.running = true;
    X.done = false;
    const st = D.st;
    st.s5 = true;
    st.stage = 5;
    D.save?.();
    bus()?.emit?.('story:climax', { phase: 'start', opts });

    try {
      let choice = 'refused';
      if (opts.from !== 'reconnect') {
        choice = await runTablemateDecision(D, opts);
      }
      if (choice === 'agreed') {
        await runUnstoppableWelcome(D);
        return 'A';
      }

      if (opts.from !== 'reconnect') {
        const kickRes = await runKickoutAndWaitReconnect(opts);
        if (kickRes === 'abandoned') {
          return await deadEnd(D, { reason: 'abandoned_reconnect' });
        }
      }
      const recRes = await runReconnectWindow(D, opts);
      if (recRes === 'vain_timeout') {
        return await deadEnd(D, { reason: 'vain_signal_timeout' });
      }
      await runHandCamDiary(D);
      return await runBackspaceTugOfWar(D, opts);
    } finally {
      X.running = false;
    }
  };

  // Expose sub-steps for deterministic testing & debugging
  X.runTablemateDecision = runTablemateDecision;
  X.runReconnectWindow = runReconnectWindow;
  X.runHandCamDiary = runHandCamDiary;
  X.runBackspaceTugOfWar = runBackspaceTugOfWar;
  X.triggerStaggeredRegularsExit = triggerStaggeredRegularsExit;

  // ---------- Endcard & Aftermath ----------
  function fmtDur(ms) { const s = Math.max(1, Math.round(ms / 1000)); const m = Math.floor(s / 60); return m ? `${m}分${s % 60}秒` : `${s}秒`; }
  function meAsMember(st) {
    return {
      name: st.name, avatar: st.avatar || 'default', joinedDay: WW.clock ? WW.clock.dayNumber() : 1031, level: st.gifts ? 1 : 0,
      first: st.firstMsg || '', last: st.refused ? '（没有答应）' : (st.byeLine || st.lastMsg || st.firstMsg || ''), lastDay: WW.clock ? WW.clock.dayNumber() : 1031,
      state: 'offline', regular: false, since: st.firstAt || now(),
    };
  }

  function end(D, o = {}) {
    const st = D.st, U = ui(), L = U?.live;
    st.ended = true; st.endedAt = now(); st.ending = o.ending || st.ending || 'A'; D.save?.();
    D.hold = true;
    const durMin = Math.max(1, Math.round((now() - (WW.clock?.streamStart || now())) / 60000));
    const h = Math.floor(durMin / 60), m = durMin % 60;
    const watched = fmtDur(now() - (D.sessionT0 || now()));
    stage()?.setVisible?.(false);
    stage()?.shot?.('empty');
    L?.cover?.('endcard');
    L?.endcard?.show?.({
      durText: `${o.statusText ? o.statusText + ' · ' : ''}直播已结束 · 本次直播${h}小时${m}分`,
      next: o.ending !== 'C' && o.ending !== 'APEX',
      total: o.ending === 'C' ? 2 : 1,
      top: o.ending === 'C' && WW.endc?.endTop ? WW.endc.endTop(st, watched) : [{ name: '在吗', dur: '24744小时' }, { name: st.name || '你', dur: watched }],
    });
    U?.chat?.setInput?.({ enabled: false, placeholder: o.ending === 'A' ? '一直都在' : '直播已结束' });
    audio()?.music?.stop?.();
    audio()?.far?.(true);
    U?.members?.add?.(meAsMember(st));
    if (o.docTitle) doc.title = o.docTitle;
    else if (st.ending === 'A') doc.title = '一直都在';
    else if (st.ending === 'B') doc.title = '正在输入…';
    else if (st.ending === 'APEX') doc.title = '光荣的进化';

    const ledger = o.ledger || buildLocalLedgerFallback(D);
    const payload = {
      ending: st.ending,
      title: ENDING_TITLES[st.ending] || o.statusText || '',
      ledger,
      survivors: o.survivors,
      sacrificed: o.sacrificed,
    };
    bus()?.emit?.('story:ended', payload);
    try { U?.endings?.show?.(payload); } catch (e) { /* ignore */ }
    if (!o.ledger && WW.mogents?.ledger) {
      resolveLedgerSnapshot(D).then((fresh) => {
        try { U?.endings?.updateLedger?.(fresh); } catch (e) { /* ignore */ }
      }).catch(() => {});
    }
    X.running = false;
    X.done = true;
  }
  X.end = end;

  X.aftermath = async function ({ revisit, left } = {}) {
    const D = WW.director, st = D.st, U = ui(), L = U?.live;
    if ((st.ending === 'C' || st.endingC || st.ending === 'APEX') && WW.endc?.aftermath) return WW.endc.aftermath({ revisit, left });
    if (left && !st.ended) { st.ended = true; st.left = true; st.endedAt = st.lastLeave || now(); D.save?.(); }
    U?.members?.set?.((D.data.members || []).concat([meAsMember(st)]));
    WW.vod?.init?.(D, { aftermath: true, left: !!st.left });
    WW.haunt?.init?.(D, { aftermath: true });
    if (st.ending === 'B') {
      doc.title = '正在输入…';
      U?.chat?.setInput?.({ enabled: false, placeholder: '寞寞 正在输入……' });
      U?.chat?.typing?.(true, '寞寞');
      if (!doc.querySelector('.momo-eternal-typing')) {
        const bar = doc.createElement('div');
        bar.className = 'momo-eternal-typing';
        bar.textContent = '寞寞 正在输入……';
        doc.body.appendChild(bar);
      }
      return;
    }
    doc.title = st.ending === 'A' ? '一直都在' : doc.title;
    stage()?.setVisible?.(false);
    stage()?.shot?.('empty');
    L?.offline?.({ title: '主播不在', sub: `下次晚自习：${nextLabel()}` });
    L?.cover?.('offline');
    U?.chat?.setInput?.({ enabled: false, placeholder: '直播已结束' });
    audio()?.far?.(true);
    audio()?.music?.stop?.();
  };

  WW.climax = X;
})(window);
