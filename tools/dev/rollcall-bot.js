// 试玩《晚自习点名》的机器人：手快、普通、手慢三种人。批跑（tools/playtest/rollcall_bots.js）和单独试玩页共用。
// 它看得见的和人一样：屏幕中间一个字一个字冒出来的名字；偶尔也低头看一眼名单，上过一次当以后看得勤。认错、走神、收不住手都会有。
(function (root) {
  'use strict';
  // rt 自己的名字冒全了到手按下去；look 有多少次先看了名单；miss 把很像的看成自己；nod 走神，没按；stop 手已经出去了，多久以前看见不对还收得回来
  const SPEED = {
    fast: { rt: 0.34, look: 0.40, miss: 0.030, nod: 0.01, stop: 0.16 },
    normal: { rt: 0.46, look: 0.25, miss: 0.050, nod: 0.02, stop: 0.21 },
    slow: { rt: 0.66, look: 0.20, miss: 0.060, nod: 0.03, stop: 0.28 },
  };
  function bot(speed, rnd) {
    const P = SPEED[speed]; let at = Infinity, want = false, core = null, wait = 0, burnt = 0;
    const norm = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd()), spread = (m, s) => m * Math.exp(norm() * s);
    return {
      bind(c) { core = c; },
      on(type, d) {
        if (type === 'err' && d.row.trick === 'bait') burnt++;      // 上过当的人会低头去看名单
        if (type === 'row') {
          at = Infinity; want = d.kind === 'me' && rnd() >= P.nod; const looked = rnd() < P.look + burnt * 0.3;
          // 差得越少越容易认错。那种念完了又补一个字的，没看名单就一定会伸手
          if (d.kind === 'like') want = d.trick === 'bait' ? !looked : rnd() < P.miss * [0, 0.3, 0.7, 1.25][d.sim] * (looked ? 0.3 : 1);
          wait = d.trick === 'bait' ? 2 : 1;
        } else if (type === 'read') {
          if (want && d.i === d.row.units.length - wait) at = core.t + spread(P.rt, 0.2);
          else if (d.row.trick === 'bait' && at < Infinity && at - core.t > P.stop && rnd() < 0.92) at = Infinity;
        } else if (/^(err|page|still|dark|behind)$/.test(type)) { at = Infinity; want = false; } else if (type === 'dare') at = core.t + spread(1.1, 0.3);
      },
      due(t) { if (t >= at) { at = Infinity; return true; } return false; },
    };
  }
  const API = { SPEED, bot };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.RollcallBot = API;
})(typeof window !== 'undefined' ? window : globalThis);
