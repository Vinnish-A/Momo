// 所有幕共用匿名提问箱。答案、越界和锁定均由当前会话的阶段引擎判定。
(function ({ WW }) {
  const ui = WW.ui.qbox;
  const director = WW.director;
  const state = () => director.st.qbox;
  const history = () => state().history;

  async function ask({ text }) {
    const box = state();
    if (box.closed || ui.isLocked() || ui.pending()) return;
    ui.setPending(true);
    try {
      let outcome;
      try {
        outcome = await WW.api.v6Step({ channel: 'qbox', text }, { autoApply: false });
      } catch (error) {
        if (state() === box && !director.st.ended) {
          ui.restoreDraft(text);
          ui.hint('没连上，等一下再发吧。');
        }
        return;
      }
      if (state() !== box || director.st.ended) return;
      if (outcome.safety) { WW.bus.emit('safety'); return; }
      if (!outcome.ok) { ui.hint('没有收到回复'); return; }
      if (outcome.mutations?.qbox_solution_clean === 'TAINTED_ASKED') {
        WW.runState.taint({ qboxSolutionNotAsked: false });
        director.st.askedQboxSolution = true;
      }
      if (outcome.qbox_closed && !outcome.reply.length) {
        box.closed = true;
        box.quota = 0;
        ui.setLocked(true, { autoRelock: director.st.stage === 4 });
        director.save();
        invite();
        return;
      }
      ui.consume(outcome.qbox_quota);
      director.save();
      WW.api.applyOutcome(outcome, text);
      const answer = outcome.reply.join(' ');
      if (!answer) return;
      box.history.push({ q: text, a: answer, at: Date.now() });
      // 这一问用掉了最后的额度：答案照常给，箱子随后上锁，等玩家再来碰它时才陪她玩一局
      if (outcome.qbox_closed) {
        box.closed = true;
        box.quota = 0;
        ui.setLocked(true, { autoRelock: director.st.stage === 4 });
      }
      director.save();
      ui.refreshHistory();
      ui.setUnread(true);
      WW.bus.emit('story:qboxAnswered', { text, stage: director.st.stage });
    } finally {
      ui.setPending(false);
    }
  }

  // 提问箱小游戏：从现有的小游戏库里轮换。尝试次数跟着本次锁走，中途退出不算一局。
  // 返回 'win' | 'lose' | null（没玩成、退出、断线）
  async function challenge() {
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
    if (!box.completed) {
      const pool = ['diff', 'muto', 'hanky', 'bixian'].filter(k => k !== 'bixian' || WW.games?.available(k));
      const kind = pool[(pool.indexOf(box.lastGame) + 1) % pool.length];
      const r = await director.playGame(kind, box.closed ? 'password' : 'darkroom', !!box.attempts);
      if (!current() || r.reason === 'busy' || r.detail?.error) return null;
      box.lastGame = kind;
      if (r.result === 'quit' && r.reason !== 'timeout') {
        director.save();
        return null;
      }
      box.attempts = (box.attempts || 0) + 1;
      box.completed = true;
      box.result = ['win','stay'].includes(r.result) ? 'win' : 'lose';
      box.gameId = crypto.randomUUID();
      director.save();
    }
    // 断线后只重试回执。被吞掉的问题不会再发一次。
    let response;
    try {
      response = await WW.api.reopenQbox(box.result,box.gameId);
    } catch (error) {
      console.warn('[qbox] reopen', error);
      return null;
    }
    if (!current() || !response?.ok) return null;
    const result = box.result;
    box.completed = false;
    // 输了不给额度，箱子还锁着，再碰提问箱直接再玩一局
    if (result === 'lose') {
      box.retry = true;
      director.save();
      return result;
    }
    // 额度为零时保留最后一条回答，提问箱仍上锁。
    const gated = stage === 4;
    const quota = gated ? response.qbox_quota : 0;
    if (gated && (!Number.isInteger(quota) || quota < 0)) {
      console.error('[qbox] invalid qbox_quota');
      return null;
    }
    box.attempts = 0;
    box.retry = false;
    box.closed = gated && quota === 0;
    box.quota = quota;
    director.save();
    ui.setLocked(box.closed, { autoRelock: gated, quota });
    return result;
  }

  // 额度用完、玩家又来碰提问箱（打开或提交）：箱子关掉，回到直播间，她看着镜头叫玩家陪她玩，说完弹出提问箱小游戏。
  // 按玩家揭开了多少分五级（docs/voice-lines.md 第四节），同一级不重复，第 5 级之后每次都是它。
  // 不碰提问箱就什么都不发生，剧情也不等这一局。
  // act 是外包的新动作没注册前代替用的现成动作；sound 是她声音的远近：前两级带房间回声，往后越来越干、越来越近
  const INVITE = {
    1: { act: 'chin_rest', voice: 'GM01', sound: { room: 1, gain: -5 } },
    2: { act: 'chin_rest', voice: 'GM02', sound: { room: 0.6, gain: -3 }, posed: true, draft: true },
    3: { act: 'tablemate_closeup_push_cup2', voice: 'GM03', sound: { room: 0.2, gain: -1 }, early: true, hush: true },
    4: { act: 'smirk_freeze_iris_lock', voice: 'GM04', sound: { close: true, pan: 0 }, early: true, hush: true, lights: true },
    5: { act: 'fourth_wall_lean_close_whisper', voice: null, hush: true },
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // 先试 qbox_invite_tN；还没注册（slot）就退回代替的动作。新动作在 invite_ready 那一帧放配音，代替的动作没有这个事件，开演约 1.2 秒后放
  // 返回 { ready: 可以开口的那一刻, done: 动作做完 }
  function pose(tier, control) {
    const S = WW.stage;
    let ready;
    const atReady = new Promise((r) => { ready = r; });
    const off = S.performer.on('invite_ready', () => ready());
    atReady.then(off);
    const run = (id, args) => WW.action.perform({ id, args });
    const done = (async () => {
      // 她手上的小动作（揉眼睛之类）先做完，最多等 3 秒
      await Promise.race([WW.action.settled(), sleep(3000)]);
      let r = run('qbox_invite_t' + tier, { control });
      const first = await Promise.race([r, sleep(50).then(() => null)]);
      if (first?.slot) r = run(INVITE[tier].act, {});
      if (first?.slot || first?.busy) setTimeout(ready, 1200);
      setTimeout(ready, 4000);
      return r;
    })();
    return { ready: atReady, done };
  }
  // 第 4 级：右侧列表里橘子汽水、阿柚、小林的号同时亮一下
  function lightTheDead() {
    const names = new Set(['橘子汽水', '阿柚', '小林']);
    const rows = new Set();
    for (const n of document.querySelectorAll('#view-live *')) {
      if (n.children.length || !names.has(n.textContent.trim())) continue;
      rows.add(n.closest('li, tr, button, .row, [class*="-row"], [class*="rank"]') || n);
    }
    for (const r of rows) { r.classList.remove('ww-dead-lit'); void r.offsetWidth; r.classList.add('ww-dead-lit'); }
    setTimeout(() => { for (const r of rows) r.classList.remove('ww-dead-lit'); }, 1400);
  }
  let inviting = false;
  async function invite() {
    if (inviting || WW.games?.running || director.gameOn) return;
    inviting = true;
    const box = state();
    const S = WW.stage, D = director, C = WW.chat, U = WW.ui;
    const control = { release: false };
    const leave = () => { ui.close(); U.go('/'); };
    let posing = null, hushed = null;
    const unhush = () => {
      if (hushed == null) return;
      C.chatterOn = hushed; hushed = null;
      D.peakOn = false; D.peakEndAt = D.vnow();
      WW.bus.emit('story:peak', { on: false, key: 'qbox_invite' });
    };
    try {
      // 输了以后再来：她已经叫过了，直接再玩一局；回执没送到的那一局只补回执
      if (box.retry || box.completed) {
        leave();
        await finish(await challenge());
        return;
      }
      const tier = Math.min(5, Math.max((box.inviteTier || 0) + 1, WW.story.current?.qbox_reveal || 1));
      const T = INVITE[tier];
      box.inviteTier = tier;
      D.save();
      const draft = ui.draft();
      if (T.hush) {
        hushed = C.chatterOn;
        C.chatterOn = false; C.stopChatter();
        D.peakOn = true; U.live?.danmaku?.hush?.(20000);
        WW.bus.emit('story:peak', { on: true, key: 'qbox_invite' });
      }
      S.gaze('camera', { hold: -1, blink: tier !== 4 });
      let p;
      if (T.posed) {
        // 切回直播间时她已经托着下巴在看镜头
        p = pose(tier, control);
        await p.ready;
        leave();
        await sleep(500);
      } else if (T.early) {
        // 提问箱还没关完，她的声音先响起来
        p = pose(tier, control);
        await p.ready;
      } else {
        leave();
        await sleep(400);
        p = pose(tier, control);
        await p.ready;
      }
      posing = p.done;
      if (T.draft && draft) U.chat.setInput({ value: draft });
      if (T.lights) setTimeout(lightTheDead, 900);
      if (T.voice) {
        const line = WW.climax.say(T.voice, T.sound);
        if (T.early) setTimeout(leave, 450);
        await line;
      } else {
        await sleep(2600);
        leave();
      }
      unhush();
      await finish(await challenge());
    } finally {
      unhush();
      control.release = true;
      await posing;
      S.gaze(null);
      inviting = false;
    }
  }
  // 小游戏结束：赢了 GM05，额度回来；输了 GM06，要再玩一局
  async function finish(result) {
    if (result === 'win') await WW.climax.say('GM05');
    else if (result === 'lose') await WW.climax.say('GM06');
  }

  WW.bus.on('qbox:submit', ask);
  WW.qbox = { history, invite };
})(window);
