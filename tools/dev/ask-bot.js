// 《换我问你》的手速机器人：先看题、一个个看答案、把盖住的拨开，再画一个圈。圈是手画的，会歪、会没接上。只给试玩页和批跑用。
// makeBot(run, 'fast'|'normal'|'slow', seed, { know })：每帧调一次 bot()；画圈和拖纸都一格一格走 down / move / up，和真人同一条路
(function (root) {
  'use strict';
  const HANDS = {
    // see 看见到动手，read 一秒看几个字，drag 拨一次多久，loop 画一圈多久，wob 圈歪多少，open 头尾差多少，know 四类题各记得住几成，dither 拿不准时多想多久
    fast: { see: 0.28, read: 15, drag: 0.42, loop: 0.85, wob: 0.07, open: 0.06, know: [0.9, 0.93, 0.84, 0.95], dither: 0.6 },
    normal: { see: 0.45, read: 9, drag: 0.7, loop: 1.35, wob: 0.10, open: 0.12, know: [0.76, 0.82, 0.66, 0.84], dither: 1.5 },
    slow: { see: 0.75, read: 5.5, drag: 1.15, loop: 2.1, wob: 0.14, open: 0.17, know: [0.68, 0.76, 0.6, 0.8], dither: 2.6 },
  };
  function makeBot(run, kind, seed = 1, o = {}) {
    const h = HANDS[kind]; let a = (seed * 7919 + 13) >>> 0;
    const rnd = () => { a = (Math.imul(1664525, a) + 1013904223) >>> 0; return a / 4294967296; }, gauss = () => rnd() + rnd() + rnd() + rnd() - 2;
    let qi = -1, next = 0, plan = null, act = null, looked = null;
    const len = (s) => [...s].length;
    function begin() { qi = run.qi; act = null; plan = null; looked = new Set(); next = run.t + h.see + (len(run.q.q) + (run.q.quote ? len(run.q.quote) : 0)) / h.read; }
    const cur = { x: 50, y: 60 };
    function dragTo(from, to, secs) { let on = false; const t0 = run.t; return () => { const k = Math.min(1, (run.t - t0) / secs), e = k * k * (3 - 2 * k), x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e; if (!on) { on = true; run.down(from.x, from.y); return false; } run.move(x, y); if (k >= 1) { run.up(); return true; } return false; }; }
    function loop(q) {
      const t0 = run.t, secs = h.loop * (0.85 + rnd() * 0.35), rx = q.w / 2 + 5 + rnd() * 2, ry = q.h / 2 + 4 + rnd() * 2, st = -1.9 + rnd() * 0.6, dir = rnd() < 0.8 ? 1 : -1, turn = 2 * Math.PI * (1.03 + gauss() * h.open), p1 = rnd() * 6, p2 = rnd() * 6, jx = gauss() * 3, jy = gauss() * 2.2; let on = false;
      return () => { const k = Math.min(1, (run.t - t0) / secs), th = st + dir * turn * k, w = 1 + h.wob * (Math.sin(th * 2 + p1) + 0.6 * Math.sin(th * 3 + p2)), x = q.x + jx + Math.cos(th) * rx * w, y = q.y + jy + Math.sin(th) * ry * w; if (!on) { on = true; run.down(x, y); return false; } run.move(x, y); if (k >= 1) { run.up(); return true; } return false; };
    }
    return function bot() {
      if (run.result || run.qi < 0) return;
      if (run.qi !== qi && (run.phase === 'write' || run.phase === 'ask')) begin();
      if (act) { if (run.phase !== 'write' && run.phase !== 'ask') { act = null; return; } if (act()) { act = null; next = run.t + h.see * (0.4 + rnd() * 0.5); } return; }
      if (run.t < next || run.qi !== qi || run.phase !== 'ask' && run.phase !== 'write' || run.fight) return;
      // 有盖着的先拨开
      const clear = (i) => {
        const q = run.ans[i], hd = run.hands.find((x) => x.on && Ask().armDist(x, q.x, q.y) < 14 && x.y > 0);
        if (hd) { act = dragTo({ x: hd.x, y: hd.y }, { x: hd.x + hd.side * 12, y: hd.y - 5 }, h.drag * (0.5 + rnd() * 0.3)); return true; }
        const c = run.covers.slice().reverse().find((r) => Ask().inRect(r, q.x, q.y) || Ask().inRect(r, q.x - q.w / 3, q.y) || Ask().inRect(r, q.x + q.w / 3, q.y)); if (!c) return false;
        const s = c.x < 50 ? -1 : 1, g = { x: Math.max(6, Math.min(94, q.x)), y: q.y }; act = dragTo(g, { x: g.x + s * (q.w + 14), y: g.y + (rnd() - 0.5) * 10 }, h.drag * (0.8 + rnd() * 0.5)); return true;
      };
      if (plan === null) {
        // 一个个看过去；看见对的就圈，盖住的先拨开再看
        const left = run.ans.map((q, i) => i).filter((i) => !looked.has(i)); 
        if (!left.length || run.qi === 4) { const know = rnd() < (o.know || h.know)[run.q.cat - 1]; const n = run.ans.length; plan = run.qi === 4 ? Math.floor(rnd() * n) : know ? run.q.right : (run.q.right + 1 + Math.floor(rnd() * (n - 1))) % n; next = run.t + (know ? 0.15 : h.dither * (0.6 + rnd() * 0.8)); return; }
        const i = left.sort((x, y) => run.hidden(x) - run.hidden(y))[0]; if (run.hidden(i) > 0.35 && clear(i)) return;
        looked.add(i); next = run.t + 0.12 + len(run.ans[i].text) / h.read * (0.8 + rnd() * 0.5); return;
      }
      if (run.hidden(plan) > 0.35 && clear(plan)) return;
      act = loop(run.ans[plan]);
    };
  }
  const Ask = () => (typeof module !== 'undefined' && module.exports ? require('../js/games/ask.js') : root.WW.games.ask);
  // 一局记录的样子：批跑和试玩页用同一份
  const FACTS = {
    name: '青枣', first: '在吗', greet: '寞寞', lastSpeaker: '小满',
    mine: [{ text: '在吗' }, { text: '考研的，刚搬过来' }, { text: '你每天都播到这么晚吗' }, { text: '笔掉了' }, { text: '芝士人呢' }],
    others: [{ user: '寞寞', text: '随便坐呀，我平时基本不开麦' }, { user: '芝士焗饭', text: '新来的？也是考研的吗' }, { user: '夜航', text: '今晚又下雨了' }, { user: '小满', text: '窗帘吹起来了，晚上冷不冷啊' }, { user: '芝士焗饭', text: '外卖怎么还没到' }, { user: '夜航', text: '保温杯又忘带了' }, { user: '寞寞', text: '这题我写过' }, { user: '小满', text: '我先去洗把脸' }],
    deleted: ['你到底是谁啊'], dmTo: ['27'], dmNames: ['27', '芝士焗饭'], dmFirst: '27',
    vods: ['d0868'], vodList: [1030, 1029, 1024, 1019, 1000, 869, 868, 671, 655, 412].map((d) => ({ id: 'd' + String(d).padStart(4, '0'), day: d })), orders: ['伸个懒腰'], asked: ['你坐在那儿几天了'], gifts: 1,
  };
  const API = { makeBot, HANDS, FACTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.AskBot = API;
})(typeof window !== 'undefined' ? window : globalThis);
