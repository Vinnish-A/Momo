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
        ui.close();
        ui.challenge();
        return;
      }
      ui.consume(outcome.qbox_quota);
      director.save();
      WW.api.applyOutcome(outcome, text);
      const answer = outcome.reply.join(' ');
      if (!answer) return;
      box.history.push({ q: text, a: answer, at: Date.now() });
      director.save();
      ui.refreshHistory();
      ui.setUnread(true);
      WW.bus.emit('story:qboxAnswered', { text, stage: director.st.stage });
    } finally {
      ui.setPending(false);
    }
  }

  // 上锁和吞题共用轮换顺序。尝试次数跟着本次锁走，退出不会自动再弹一局。
  async function challenge() {
    const box = state();
    const stage = director.st.stage;
    const current = () => state() === box && !director.st.ended && stage === director.st.stage;
    if (!box.completed) {
      const pool = ['diff', 'muto', 'hanky', 'bixian'].filter(k => k !== 'bixian' || WW.games?.available(k));
      const kind = pool[(pool.indexOf(box.lastGame) + 1) % pool.length];
      const r = await director.playGame(kind, box.closed ? 'password' : 'darkroom', !!box.attempts);
      if (!current() || r.reason === 'busy' || r.detail?.error) return;
      box.lastGame = kind;
      if (r.result === 'quit' && !r.detail?.error && r.reason !== 'timeout') {
        director.save();
        return;
      }
      box.attempts = (box.attempts || 0) + 1;
      box.completed = true;
      box.result = ['win','stay'].includes(r.result) ? 'win' : 'lose';
      box.gameId = crypto.randomUUID();
      director.save();
      if (!box.completed) return;
    }
    // 断线后只重试开锁。被吞掉的问题不会再发一次。
    let response;
    try {
      response = await WW.api.reopenQbox(box.result,box.gameId);
    } catch (error) {
      console.warn('[qbox] reopen', error);
      return;
    }
    if (!current() || !response?.ok) return;
    // 额度为零时保留最后一条回答，提问箱仍上锁。未拿到额度时保留本局回执。
    const gated = stage === 4;
    const quota = gated ? response.qbox_quota : 0;
    if (gated && (!Number.isInteger(quota) || quota < 0)) {
      console.error('[qbox] invalid qbox_quota');
      return;
    }
    box.completed = false;
    box.attempts = 0;
    box.closed = gated && quota === 0;
    box.quota = quota;
    director.save();
    ui.setLocked(box.closed, { autoRelock: gated, quota });
    if (!box.closed) WW.bus.emit('qbox:unlocked', { quota });
  }

  WW.bus.on('qbox:submit', ask);
  WW.qbox = { history, challenge };
})(window);
