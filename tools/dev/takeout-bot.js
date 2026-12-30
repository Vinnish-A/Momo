// 《外卖凉了》的手速机器人：真人那样看一眼、按一下，会按错、会来不及停。只给试玩页和批跑用。
// makeBot(run, 'fast'|'normal'|'slow', seed)：每帧调一次 bot(dt)
(function (root) {
  'use strict';
  const HANDS = {
    // beat 下楼两脚之间多少秒，up 上楼，wob 手抖，miss 随手按错，turn 转角忘了换边，lean 袋子歪了没看见，see 反应要多久，
    // stop 听出它跟上来要多久才站住，clue 第一回就明白要站住，slip 站着的时候忍不住踩了一脚，early 以为它走了、踩早了，bag 看一个袋子要多久
    fast:   { beat: 0.235, up: 0.325, wob: 0.03, miss: 0.004, turn: 0.03, lean: 0.03, see: 0.20, stop: [1.0, 0.4], slip: 0.01, early: 0.01, bag: 0.5, clue: 0.95 },
    normal: { beat: 0.315, up: 0.385, wob: 0.05, miss: 0.012, turn: 0.09, lean: 0.10, see: 0.30, stop: [1.7, 0.7], slip: 0.04, early: 0.06, bag: 0.8, clue: 0.75 },
    slow:   { beat: 0.43, up: 0.49, wob: 0.08, miss: 0.022, turn: 0.16, lean: 0.20, see: 0.45, stop: [2.4, 0.8], slip: 0.07, early: 0.09, bag: 1.2, clue: 0.6 },
  };
  function makeBot(run, kind, seed = 1) {
    const h = HANDS[kind];
    let a = (seed * 7919 + 13) >>> 0;
    const rnd = () => { a = (Math.imul(1664525, a) + 1013904223) >>> 0; return a / 4294967296; };
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.0;
    let next = 0.8 + h.see, near = null, warm = 0, knocks = 2 + Math.floor(rnd() * 4), wasUp = false;
    return function bot() {
      if (run.result || run.t < next) return;
      const wait = (s) => { next = run.t + Math.max(0.07, s); };
      if (run.phase === 'rack') {
        if (run.freeze > 0 || run.found === 2) { wait(0.2); return; }
        run.press(1); wait(0.3 + h.bag * (0.7 + rnd() * 0.6));      // 颜色看不出来，一个个读名字
        return;
      }
      if (run.phase === 'door') { if (knocks-- > 0) { run.press(knocks % 2 ? 1 : -1); wait(0.22 + rnd() * 0.12); } else wait(1); return; }
      if (run.phase === 'up' && !wasUp) { wasUp = true; warm = 0; wait(h.see + 0.4); return; }
      if (run.stun > 0 || run.freeze > 0) { wait(h.see * (0.6 + rnd() * 0.6)); warm = 0; return; }
      // 它跟上来了：听出来、站住；有的人第一回没明白，接着跑
      if (run.her && !run.her.gone) {
        if (!near || near.i !== run.her.i) { const got = near ? true : rnd() < h.clue; near = { i: run.her.i, at: run.t + (got ? Math.max(0.5, h.stop[0] + gauss() * h.stop[1]) : 99), slip: rnd() < h.slip ? run.t + 3 + rnd() * 4 : 1e9, early: run.her.kind === 'back' && rnd() < h.early }; }
        if (run.t >= near.slip || near.early && run.her.d < -2.8) { run.press(-run.foot || 1); near.slip = 1e9; near.early = false; wait(0.4); return; }
        if (run.t >= near.at) { near.wait = true; wait(0.1); return; }
      } else if (near && near.wait) { near.wait = false; wait(h.see + rnd() * 0.4); return; }
      let side = run.want;
      if (side === null) side = -run.foot || 1;                        // 没停下来的人照样左右踩
      if (side === 0) side = rnd() < 0.5 ? -1 : 1;
      const pivot = !run.tilt && !run.free && side === run.foot;
      if (run.tilt && run.t - run.tiltAt < h.see) side = run.free ? side : -run.foot;      // 还没看见它歪
      else if (run.tilt && side === run.foot && rnd() < h.lean) side = -side;
      else if (pivot && rnd() < h.turn) side = -side;
      else if (rnd() < h.miss) side = -side;
      run.press(side);
      warm = Math.min(1, warm + 0.06);
      const beat = run.phase === 'up' ? h.up : h.beat;
      wait(beat * (1.35 - 0.35 * warm) + gauss() * h.wob + (pivot ? h.see * 0.25 : 0));
    };
  }
  const API = { makeBot, HANDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TakeoutBot = API;
})(typeof window !== 'undefined' ? window : globalThis);
