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
    box.askedAt = Date.now();
    director.save();
    ui.setPending(true);
    await deliver();
  }

  // 投进去的问题一直留在箱子里，直到她答。她人在门外就等她回来；没连上就隔一会儿再问，答案晚到也照样送到。
  let delivering = false;
  async function deliver() {
    const box = state();
    if (delivering || (!box.waiting && !box.writing)) return;
    delivering = true;
    try {
      if (box.writing) return await publish(box);
      for (let tries = 0; ; tries++) {
        if (WW.story.current?.absent) return;
        const outcome = await WW.api.v6Step({ channel: 'qbox', text: box.waiting }, { deferStory: true }).catch(error => {
          console.warn('[qbox] 没连上，稍后再问', error);
          return null;
        });
        if (state() !== box || director.st.ended) return;
        if (outcome && !outcome.failure) {
          await settle(box, outcome);
          return;
        }
        if (outcome) WW.story.update(outcome);
        await new Promise(done => setTimeout(done, Math.min(60000, 4000 * 2 ** tries)));
        if (state() !== box || director.st.ended) return;
      }
    } finally {
      delivering = false;
    }
  }

  // 她先读一遍，想一会儿再打字。模型已经花掉的时间算在内，慢回复不再多等。
  function writing(box, outcome) {
    const q = box.waiting, a = outcome.reply.join(' ');
    const reading = 3000 + Math.min(2600, [...q].length * 120) + Math.random() * 1100;
    const typing = Math.min(8000, [...a].length * 190);
    const elapsed = Date.now() - box.askedAt;
    let left = Math.max(0, Math.max(5500, reading + typing) - elapsed);
    // 接近限时的最后几秒，先把已经答出来的线索给玩家。
    if (outcome.stage?.remaining != null)
      left = Math.min(left, Math.max(0, outcome.stage.remaining * 1000 - 12000));
    return { q, a, due: Date.now() + left, typing, foundOut: outcome.decision === 'found_out' };
  }

  function settle(box, outcome) {
    const text = box.waiting;
    if (outcome.reply.length) box.writing = writing(box, outcome);
    delete box.waiting;
    delete box.askedAt;
    WW.story.update(outcome);
    if (outcome.mutations?.qbox_solution_clean === 'TAINTED_ASKED') {
      WW.runState.taint({ qboxSolutionNotAsked: false });
      director.st.askedQboxSolution = true;
    }
    sync(outcome);
    // 收到答案就存下，重开页面只接着打字，不能再投一次、扣两次额度。
    director.save();
    if (!box.writing) {
      ui.setPending(false);
      if (box.closed) invite();
      else WW.api.applyOutcome(outcome, text);
      return;
    }
    return publish(box, outcome);
  }

  async function publish(box, outcome) {
    const post = box.writing;
    const left = Math.max(0, post.due - Date.now());
    WW.bus.emit('qbox:typing', { answer: post.a, left, typing: post.typing });
    if (left) await new Promise(done => setTimeout(done, left));
    if (state() !== box || director.st.ended || post !== box.writing) return;
    delete box.writing;
    box.history.push({ q: post.q, a: post.a, at: Date.now() });
    if (post.foundOut && box.closed) box.foundOut = true;
    director.save();
    ui.setPending(false);
    ui.refreshHistory();
    ui.setUnread(true);
    if (outcome) WW.api.applyOutcome(outcome, post.q);
    if (post.foundOut && box.closed) WW.action.perform({ id: 'taunt_lonely_chuckle' });
    WW.bus.emit('story:qboxAnswered', { text: post.q, stage: director.st.stage });
  }

  WW.bus.on('story:sync', () => {
    if (!state().waiting && !state().writing) return;
    ui.setPending(true);
    deliver();
  });

  // 提问箱小游戏：从现有的小游戏库里轮换。尝试次数跟着本次锁走，退出照样算一次。
  // 返回 'win' | 'lose' | null（没能加载、断线）
  // 这几个游戏里她坐在桌前。椅子空着那一段不出，免得和空椅子打架
  const AT_HER_DESK = ['diff', 'muto', 'ask', 'rollcall', 'shield'];
  const broken = new Set();
  async function challenge() {
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
    if (!box.completed) {
      // 七个轮着来：先出没玩过的（几个都没玩过就随便挑一个），再出最久没玩的。玩过哪些跨局记着
      const played = WW.store.get('games-played', []);
      const order = ['diff', 'muto', 'hanky', 'takeout', 'ask', 'rollcall', 'shield']
        .filter(k => WW.games.available(k) && !broken.has(k) && !(director.herAway && AT_HER_DESK.includes(k)))
        .map(k => [k === box.lost ? -2 : played.indexOf(k), Math.random(), k])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , k]) => k);
      let kind, r;
      for (kind of order) {
        r = await director.playGame(kind, box.closed ? 'password' : 'darkroom', !!box.attempts);
        if (!r.detail?.error) break;
        broken.add(kind);   // 这台机器开不起来（太慢、没有三维），换下一个，这次不再挑它
      }
      if (!current() || !r || r.reason === 'busy' || r.detail?.error) return null;
      WW.store.set('games-played', played.filter(k => k !== kind).concat(kind));
      // 挂机、超时、自己点退出都算输
      box.attempts = (box.attempts || 0) + 1;
      box.completed = true;
      // 没点开始就退出也照常结算，但她不说“你输了”。断线后补交回执时也要记得。
      box.quitAtIntro = r.detail?.where === 'intro';
      box.result = ['win','stay'].includes(r.result) ? 'win' : 'lose';
      box.lost = r.result === 'lose' && box.lost !== kind ? kind : '';   // 打输了就同一个放宽再来一次；又输了、没玩完就退了，换别的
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
  let inviting = false, hurry = null;
  async function invite() {
    if (inviting) { hurry?.(); return; }
    if (WW.games?.running || director.gameOn || WW.story.current?.absent) return;
    inviting = true;
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
    const S = WW.stage, D = director, C = WW.chat, U = WW.ui;
    const waitForReturn = async () => {
      while (current() && WW.story.current?.node === 'back') await sleep(100);
    };
    const control = { release: false };
    const leave = () => { ui.close(); U.go('/'); };
    let posing = null, hushed = null, again = false;
    const unhush = () => {
      if (hushed == null) return;
      C.chatterOn = hushed; hushed = null;
      D.peakOn = false; D.peakEndAt = D.vnow();
      WW.bus.emit('story:peak', { on: false, key: 'qbox_invite' });
    };
    try {
      // 她正从桌下起来：别拿游戏盖住，等她起来
      await waitForReturn();
      if (!current()) return;
      // 上一局没赢（输了、挂机、中途退出）：不升级，也不再邀请，直接再开一局；回执没送到的那一局只补回执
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
      // 椅子空着：没有人可以摆姿势，只有她的声音
      let p = null;
      if (!D.herAway) {
        await WW.action.settled();
        if (!current()) return;
        p = pose(tier, control);
        posing = p.done;
        if (!await p.ready || !current()) return;
      }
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
        if (tier === 3 && p && !await p.cup()) return;
      } else {
        await sleep(2600);
      }
      unhush();
      if (current() && (!p || WW.action.current()?.id === 'qbox_invite_t' + tier)) await finish();
    } finally {
      unhush();
      control.release = true;
      await posing;
      S.gaze(null);
      inviting = false;
      if (again) invite();
    }

    async function finish() {
      await waitForReturn();
      if (!current()) return;
      const result = await challenge();
      if (!current()) return;
      box.retry = result !== 'win';
      // 说破过她，转头还得来求她：赢了的这一次，她拿这句嘲讽你
      const line = box.foundOut ? 'GM07' : 'GM05';
      if (result === 'win') box.foundOut = false;
      director.save();
      await waitForReturn();
      if (!current()) return;
      // 她还在说，玩家又来点箱子：不等她说完
      if (result === 'lose' && !box.quitAtIntro) await Promise.race([WW.climax.say('GM06'), new Promise(done => { hurry = () => { again = true; done(); }; })]);
      hurry = null;
      if (result !== 'win') return;
      await WW.climax.say(line);
      // 她说完“问吧”，箱子自己打开，看得见又能问几次
      if (current() && !U._.modal.stack.length) ui.open();
    }
  }

  WW.bus.on('qbox:submit', ask);
  WW.qbox = { history, invite, sync };
})(window);
