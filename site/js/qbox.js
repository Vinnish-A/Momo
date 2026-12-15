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
      const outcome = await WW.api.v6Step({ channel: 'qbox', text }, { autoApply: false });
      if (state() !== box || director.st.ended) return;
      if (outcome.safety) { WW.bus.emit('safety'); return; }
      if (!outcome.ok) { ui.hint('没有收到回复'); return; }
      if (outcome.mutations?.qbox_solution_clean === 'TAINTED_ASKED') {
        WW.runState.taint({ qboxSolutionNotAsked: false });
        director.st.askedQboxSolution = true;
      }
      if (outcome.qbox_closed) {
        box.closed = true;
        director.save();
        ui.close();
        ui.challenge();
        return;
      }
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

  async function reopen() {
    const box = state();
    const result = await WW.api.reopenQbox();
    if (!result.ok || state() !== box) return false;
    box.closed = false;
    director.save();
    return true;
  }

  WW.bus.on('qbox:submit', ask);
  WW.qbox = { history, reopen };
})(window);
