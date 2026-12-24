// 所有幕共用匿名提问箱。答案、越界和锁定均由当前会话的阶段引擎判定。
(function ({ WW }) {
  const ui = WW.ui.qbox;
  const director = WW.director;
  const state = () => director.st.qbox;
  const history = () => state().history;

  // 锁和余额彼此独立：逐位套问可能还有余额就被锁，第一幕零余额也能问。
  function sync({ qbox_closed, qbox_quota }) {
    const box = state();
    if (box.closed === qbox_closed && box.quota === qbox_quota) return;
    box.closed = qbox_closed;
    box.quota = qbox_quota;
    ui.setLocked(box.closed, { quota: box.quota });
  }

  async function ask({ text }) {
    const box = state();
    if (box.closed || ui.isLocked() || ui.pending()) return;
    if (!director.st.name) { ui.restoreDraft(text); director.askName(); return; }
    delete box.gray;
    box.waiting = text;
    director.save();
    ui.setPending(true);
    await deliver();
  }

  // 投进去的问题一直留在箱子里，直到她答。她人在门外就等她回来；没连上就隔一会儿再问，答案晚到也照样送到。
  let delivering = false;
  async function deliver() {
    const box = state();
    if (delivering || !box.waiting) return;
    delivering = true;
    try {
      for (let tries = 0; ; tries++) {
        if (WW.story.current?.absent) return;
        const outcome = await WW.api.v6Step({ channel: 'qbox', text: box.waiting }, { deferStory: true }).catch(error => {
          console.warn('[qbox] 没连上，稍后再问', error);
          return null;
        });
        if (state() !== box || director.st.ended) return;
        if (outcome && !outcome.failure) return settle(box, outcome);
        if (outcome) WW.story.update(outcome);
        await new Promise(done => setTimeout(done, Math.min(60000, 4000 * 2 ** tries)));
        if (state() !== box || director.st.ended) return;
      }
    } finally {
      delivering = false;
    }
  }

  function settle(box, outcome) {
    const text = box.waiting;
    delete box.waiting;
    ui.setPending(false);
    WW.story.update(outcome);
    if (!outcome.ok) { ui.hint('没有收到回复'); return; }
    if (outcome.mutations?.qbox_solution_clean === 'TAINTED_ASKED') {
      WW.runState.taint({ qboxSolutionNotAsked: false });
      director.st.askedQboxSolution = true;
    }
    sync(outcome);
    director.save();
    if (box.closed && !outcome.reply.length) {
      invite();
      return;
    }
    WW.api.applyOutcome(outcome, text);
    const answer = outcome.reply.join(' ');
    if (!answer) return;
    box.history.push({ q: text, a: answer, at: Date.now() });
    director.save();
    ui.refreshHistory();
    ui.setUnread(true);
    // 当面说破了她：她赖不掉，托着腮玩味地笑着看你，箱子锁上
    if (outcome.decision === 'found_out' && box.closed) {
      box.foundOut = true;
      director.save();
      WW.action.perform({ id: 'taunt_lonely_chuckle' });
    }
    WW.bus.emit('story:qboxAnswered', { text, stage: director.st.stage });
  }

  WW.bus.on('story:sync', () => {
    if (!state().waiting) return;
    ui.setPending(true);
    deliver();
  });

  // 提问箱小游戏：从现有的小游戏库里轮换。尝试次数跟着本次锁走，中途退出不算一局。
  // 返回 'win' | 'lose' | null（没玩成、退出、断线）
  async function challenge() {
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
    if (!box.completed) {
      // 在当前可玩的游戏里选最久没玩的一种。白天跳过请笔仙，晚上再加入。
      const pool = ['diff', 'muto', 'hanky', 'bixian'].filter(k => k !== 'bixian' || WW.games.available(k));
      const recent = box.recentGames || [];
      const kind = pool.sort((a, b) => recent.indexOf(a) - recent.indexOf(b))[0];
      const r = await director.playGame(kind, box.closed ? 'password' : 'darkroom', !!box.attempts);
      if (!current() || r.reason === 'busy' || r.detail?.error) return null;
      box.recentGames = recent.filter(k => k !== kind).concat(kind);
      // 挂机不玩（ignored）和超时都算输；自己点退出不算一局
      if (r.result === 'quit' && r.reason !== 'timeout' && r.reason !== 'ignored') {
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
    WW.story.update(response);
    sync(response.stage);
    if (result === 'win') box.attempts = 0;
    return result;
  }

  // 额度用完、玩家又来碰提问箱（打开或提交）：箱子关掉，回到直播间，她看着镜头叫玩家陪她玩，说完弹出提问箱小游戏。
  // 按玩家揭开了多少分五级（docs/voice-lines.md 第四节），同一级不重复，第 5 级之后每次都是它。
  // 不碰提问箱就什么都不发生，剧情也不等这一局。
  // sound 是她声音的远近：前两级带房间回声，往后越来越干、越来越近
  const INVITE = {
    1: { voice: 'GM01', sound: { room: 1, gain: -5 } },
    2: { voice: 'GM02', sound: { room: 0.6, gain: -3 }, posed: true, draft: true },
    3: { voice: 'GM03', sound: { room: 0.2, gain: -1 }, early: true, hush: true },
    4: { voice: 'GM04', sound: { close: true, pan: 0 }, early: true, hush: true, lights: true },
    5: { voice: null, hush: true },
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // 第二级在动作初始化时就绪，所以要先监听再发起。第三级等杯子停稳再开游戏。
  function pose(tier, control) {
    const id = 'qbox_invite_t' + tier;
    const performer = WW.stage.performer;
    let ready, forward;
    const atReady = new Promise(resolve => { ready = resolve; });
    const atCup = new Promise(resolve => { forward = resolve; });
    const off = performer.on('invite_ready', () => ready(true));
    const done = WW.action.perform({ id, args: { control, onCupForward: () => forward(true) } });
    const stopped = done.then(result => {
      if (result.error || result.busy) throw new Error(id + ': ' + (result.error || 'busy'));
      return false;
    });
    return {
      ready: Promise.race([atReady, stopped]).finally(off),
      cup: () => Promise.race([atCup, stopped]),
      done,
    };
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
    if (inviting || WW.games?.running || director.gameOn || WW.story.current?.absent) return;
    inviting = true;
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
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
      // 上一局没赢（输了、挂机、中途退出）：不升级、不说话，直接再开一局；回执没送到的那一局只补回执
      if (box.retry || box.completed) {
        leave();
        if (current()) await finish();
        return;
      }
      const tier = Math.min(5, Math.max((box.inviteTier || 0) + 1, WW.story.current?.qbox_reveal || 1, box.foundOut ? 4 : 1));
      const T = INVITE[tier];
      const draft = ui.draft();
      if (T.hush) {
        hushed = C.chatterOn;
        C.chatterOn = false; C.stopChatter();
        D.peakOn = true; U.live?.danmaku?.hush?.(20000);
        WW.bus.emit('story:peak', { on: true, key: 'qbox_invite' });
      }
      S.gaze('camera', { hold: -1, blink: tier !== 4 });
      if (!T.posed && !T.early) {
        leave();
        await sleep(400);
      }
      await WW.action.settled();
      if (!current()) return;
      const p = pose(tier, control);
      posing = p.done;
      if (!await p.ready || !current()) return;
      box.inviteTier = tier;
      D.save();
      if (T.posed) {
        leave();
        await sleep(500);
      }
      if (T.draft && draft) U.chat.setInput({ value: draft });
      if (T.lights) setTimeout(lightTheDead, 900);
      if (T.voice) {
        const line = WW.climax.say(T.voice, T.sound);
        if (T.early) {
          await sleep(450);
          if (current()) leave();
        }
        await line;
        if (tier === 3 && !await p.cup()) return;
      } else {
        await sleep(2600);
      }
      unhush();
      if (current() && WW.action.current()?.id === 'qbox_invite_t' + tier) await finish();
    } finally {
      unhush();
      control.release = true;
      await posing;
      S.gaze(null);
      inviting = false;
    }

    async function finish() {
      const result = await challenge();
      if (!current()) return;
      box.retry = result !== 'win';
      // 说破过她，转头还得来求她：赢了的这一次，她拿这句嘲讽你
      const line = box.foundOut ? 'GM07' : 'GM05';
      if (result === 'win') box.foundOut = false;
      director.save();
      if (result === 'win') await WW.climax.say(line);
      else if (result === 'lose') await WW.climax.say('GM06');
    }
  }

  WW.bus.on('qbox:submit', ask);
  WW.qbox = { history, invite, sync };
})(window);
