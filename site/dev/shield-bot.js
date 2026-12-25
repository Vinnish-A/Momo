// 《弹幕护体》的手速机器人：看见哪只眼睛露了，挑一条弹幕，伸手过去抓，拖到眼睛上。会看慢、会抓空、会放歪。只给试玩页和批跑用。
// makeBot(run, 'fast'|'normal'|'slow', seed)：每帧调一次 bot(dt)
(function (root) {
  'use strict';
  const HANDS = {
    // see 看见到动手，fit 费茨定律 [起步, 每比特]，off 落点偏差（字高的几分之几），ahead 快露出来时提前多久去补，dumb 挑到太短或太远的一条，
    // train 知道要捏着头、让整条慢慢滑过去；hold 她伸手时按着不放
    fast:   { see: 0.2, fit: [0.06, 0.095], off: 0.13, ahead: 1.1, dumb: 0.06, train: 0.85, hold: 0.55, rest: 0.05 },
    normal: { see: 0.32, fit: [0.1, 0.135], off: 0.24, ahead: 0.55, dumb: 0.2, train: 0.5, hold: 0.2, rest: 0.16 },
    slow:   { see: 0.48, fit: [0.15, 0.18], off: 0.36, ahead: 0.15, dumb: 0.33, train: 0.25, hold: 0.06, rest: 0.32 },
    // 笨办法：不管露没露，每秒往眼睛上叠一条
    spam:   { see: 0.32, fit: [0.1, 0.135], off: 0.24, ahead: 99, dumb: 0, train: 0.5, hold: 0, rest: 0.16 },
  };
  function makeBot(run, kind, seed = 1) {
    const h = HANDS[kind];
    let a = (seed * 7919 + 13) >>> 0;
    const rnd = () => { a = (Math.imul(1664525, a) + 1013904223) >>> 0; return a / 4294967296; };
    const gauss = () => rnd() + rnd() + rnd() + rnd() - 2;
    const L = run.L;
    let p = [L.W * 0.5, L.H * 0.75], job = null, next = 0.9;
    const fitts = (d, w) => (h.fit[0] + h.fit[1] * Math.log2(d / w + 1)) * (L.touch ? 0.9 : 1) * (0.88 + rnd() * 0.24);
    const go = (to, t, then) => { job = { from: p.slice(), to, t: 0, d: Math.max(0.05, t), then }; };
    const cover = (e) => {     // 这只眼睛还能盖多久
      let left = 0;
      for (const it of run.items) if (it.state === 'stuck' && Math.abs(it.y - e.y) < L.fs * 0.5 && it.x < e.x) left = Math.max(left, (it.x + it.w - e.x) / Math.max(1, it.v * run.K.slide));
      return left;
    };
    function target() {
      if (run.phase === 'bury') { const f = run.faceBox(); return run.gaps.some((it) => it.float && it.state === 'fly') ? { x: f.x, y: f.y, r: 20 } : null; }
      if (run.blind || run.dark) return null;
      const c = run.eyes.map((e, i) => (run.open[i] > 0.5 ? { e, i, left: run.cov[i] < 0.7 ? 0 : cover(e) } : null)).filter(Boolean).sort((x, y) => x.left - y.left)[0];
      // 已经叠了两条，再叠就要塌：除了笨办法，都知道等它快露了再补
      const full = c && kind !== 'spam' && c.left > 0 && run.items.filter((it) => it.state === 'stuck' && it.over === c.i).length >= 2;
      return c && !full && c.left < h.ahead ? Object.assign({ i: c.i }, c.e) : null;
    }
    function choose(e) {
      const c = run.items.filter((it) => it.state === 'fly' && (it.wait || it.x < L.W * 0.93 && it.x + it.w > L.W * 0.12) && (run.phase !== 'bury' || it.float));
      if (!c.length) return null;
      if (rnd() < h.dumb) return c[Math.floor(rnd() * c.length)];
      const cost = (it) => { const x = Math.max(it.x + it.w * 0.3, 0); return Math.hypot(x - p[0], it.y - p[1]) + 0.8 * Math.hypot(x - e.x, it.y - e.y) - Math.min(it.w, L.W * 0.4) * 0.9; };
      return c.sort((x, y) => cost(x) - cost(y))[0];
    }
    return function bot(dt) {
      run.move(p[0], p[1]);
      if (run.result || (run.phase !== 'play' && run.phase !== 'bury')) { job = null; return p; }
      if (job) {
        job.t += dt; const u = Math.min(1, job.t / job.d), k = u * u * u * (u * (6 * u - 15) + 10);
        const to = typeof job.to === 'function' ? job.to() : job.to;
        p = [job.from[0] + (to[0] - job.from[0]) * k, job.from[1] + (to[1] - job.from[1]) * k]; run.move(p[0], p[1]);
        if (u >= 1) { const f = job.then; job = null; f(); }
        return p;
      }
      if (run.t < next) return p;
      const e = target(); if (!e) return p;
      const it = choose(e); if (!it) return p;
      next = run.t + h.see * (0.8 + rnd() * 0.5);
      const at = rnd() < h.train ? 0.22 : 0.3 + rnd() * 0.4, ex = gauss() * h.off * L.fs, ey = gauss() * h.off * L.fs;
      const gx = () => Math.min(L.W - 6, Math.max(6, it.x + it.w * at + ex * 1.5)), reach = Math.hypot(gx() - p[0], it.y - p[1]);
      go(() => [gx(), it.y + ey], h.see * (0.75 + rnd() * 0.5) + fitts(reach, L.lh), () => {
        if (!run.grab(p[0], p[1])) { next = run.t + h.see; return; }
        const q = [gauss() * h.off * L.fs * 1.4, gauss() * h.off * L.fs * 1.4], e0 = e.i != null ? () => run.eyes[e.i] : () => e;
        const tx = e0();
        go([tx.x + q[0], tx.y + L.lift + q[1]], fitts(Math.hypot(tx.x - p[0], tx.y - p[1]), L.lh * 1.3), () => {
          const stay = run.hand && rnd() < h.hold ? 0.7 : 0.04;
          go(p.slice(), stay, () => { run.drop(); next = run.t + h.rest * (0.6 + rnd() * 0.8); });
        });
      });
      return p;
    };
  }
  const API = { makeBot, HANDS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ShieldBot = API;
})(typeof window !== 'undefined' ? window : globalThis);
