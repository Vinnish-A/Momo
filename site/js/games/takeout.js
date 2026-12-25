// 《外卖凉了》：提问箱小游戏里主打的那个。设定和台词见 docs/storyline/question-box-games.md 第一节。
//
// 这个文件是两样东西：
//   1. core(o)：整局的规则。只有数字，没有画面和声音，在 node 里也能跑（tools/playtest/takeout_bots.js 就是拿它批跑）。
//   2. 接到 games.js 上的那一层：开局卡、一局接一局、把结果交回去。画面和声音全在 vr/takeout3d.js。
//
// 规则只有一条主线：任何时候都有一只「该踩的脚」（run.want）。
//   平地和楼梯上左右轮流；到转角换边，刚踩过的那只脚再踩一次；上楼时袋子往哪边歪，就该踩哪边。
//   踩对了走一步，越踩越快；踩错了绊一跤。上楼踩得太急，汤会洒。按得比身子快不算错，脚会赶上来；绊着、被吓住的时候按下去的最后一下记着，一站稳就迈出去。
//   不看脚乱按一气，整个人摔下去；再乱来一次，摔到它手里。
// 声控灯：有声音就亮，安静一会儿就灭。它贴近时要站住让灯灭掉，它从旁边走过去；它还没走远就出声，灯一亮就被抓住。它在跟前、不许动的时候，外卖不掉温度。
// 黑里站着不动太久，它自己会来：先听见脚步一步一步近了，这时候动一下，灯亮，什么都没有；还不动，就到脸上了。
// 上楼它一共跟上来三回，在哪一级、走到旁边做什么（WAITS），每局都不一样。头一次没站住只是被它撞开，再有一次就被抓。
// 躲不掉的那一下（run.face）也每局换地方、换来法。下楼也不清静（run.scares）：它比你先下去，怎么站着、怎么扑上来（run.shape）每局也换。
// 拿到外卖以后才输的，重来从一楼拎着袋子开始（o.start），温度和表接着拿到手的那一刻走。
(function (root) {
  'use strict';

  const FLIGHT = 9;                    // 一跑楼梯九级，最后一级就是平台
  const HALF = FLIGHT + 2;             // 加上转角两步
  const FLOOR = HALF * 2;              // 一层楼 22 步
  const DOWN = FLOOR * 5;              // 六楼到一楼
  const UP = FLOOR * 6;                // 一楼到六楼，中间多出来一个三楼
  const BAGS = 12;                     // 架子四层，一层三袋
  const LABEL_UP = [1, 2, 3, 3, 4, 5, 6];

  // 第一次 / 输过一次以后
  const TUNE = {
    first: { hot: 71, cold: 40, secs: 126, spill: 3, stun: 0.6, late: 0.34, kick: [7, 11], gapSafe: 0.19, fill: 0.15, near: [7.0, 6.6, 6.4], hold: 1.1 },
    again: { hot: 71, cold: 40, secs: 240, spill: 2, stun: 0.45, late: 0.46, kick: [10, 15], gapSafe: 0.17, fill: 0.11, near: [8.6, 8.2, 7.8], hold: 0.95 },
  };
  // 它跟上来以后怎么走：[走到离你几步（正数在身后）, 每秒几步, 停多久, 停着做什么]。走过 GONE 那么远才算走了
  const GONE = -3.2;
  const WAITS = {
    pass: () => [[-2.1, 1.4, 1.1, 'stand'], [-2.1, 1, 0.75, 'snap']],           // 走到前面停住，猛地回一下头，接着往上
    look: (r) => [[-0.95, 1.25, 2.4 + r * 1.2, 'look']],                       // 停下来，转过脸贴着你
    behind: (r) => [[0.3, 1.4, 2.6 + r * 1.2, 'breath'], [-1.3, 2.6, 0.5, 'stand']],      // 不走过来了，就站在你背后
    back: (r) => [[-2.9, 1.7, 1.0, 'stand'], [-0.85, 2.0, 1.3 + r * 0.8, 'look']],         // 已经走上去了，又退回来
  };
  const FACES = ['front', 'above', 'turn', 'side'];
  const SHAPES = ['lunge', 'crawl', 'hang', 'ear'], PEEKS = ['walk', 'window', 'up'];      // 下楼时灯灭了再亮，它怎么扑上来；头一回看见它，它在干什么
  const IDLE = [6.5, 10.8];            // 站着不动多少秒，听见它过来；再多少秒，它到了

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // 第 n 步踩在哪：n 从 1 数起。转角第一步要换边
  const isCorner = (n) => { const k = (n - 1) % HALF; return k >= FLIGHT; };
  const isPivot = (n) => (n - 1) % HALF === FLIGHT;

  // 架子上的袋子：两袋是今晚的，其余落了灰。颜色都差不多，得翻过来看名字。先翻到的那袋今晚的，写着玩家自己
  function makeBags(rnd) {
    const old = ['小林', '阿柚', '橘子汽水', '小林', '橘子汽水', '阿柚', '小林', '橘子汽水', '小林', '阿柚'];
    for (let i = old.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [old[i], old[j]] = [old[j], old[i]]; }
    const a = 2 + Math.floor(rnd() * 5); let b = 5 + Math.floor(rnd() * 7); if (b <= a + 1) b = a + 2;
    return Array.from({ length: BAGS }, (_, i) => (i === a || i === b ? { fresh: true, name: null, open: false } : { fresh: false, name: old.pop(), open: false }));
  }

  const pickOne = (rnd, a) => a[Math.floor(rnd() * a.length)];
  // 上楼的安排：它跟上来的三级台阶，和躲不掉的那一下。两边错开，每局挑一种
  function plan(rnd, skip) {
    const p = pickOne(rnd, [{ near: [[1], [5], [8, 9]], face: [3] }, { near: [[1, 2], [4], [8, 9]], face: [6] }, { near: [[1, 2], [4, 5], [7]], face: [9, 10] }]);
    const rest = ['look', 'behind', 'back'], x = rest.splice(Math.floor(rnd() * 3), 1)[0], y = pickOne(rnd, rest);
    const kind = pickOne(rnd, FACES.filter((k) => k !== skip)), at = { front: 10, above: 1, turn: 5, side: 6 }[kind];
    return { nears: p.near.map((h) => pickOne(rnd, h) * HALF + 8 + Math.floor(rnd() * 4)), kinds: ['pass', x, y], face: { kind, n: pickOne(rnd, p.face) * HALF + at + (kind === 'turn' || kind === 'side' ? Math.floor(rnd() * 3) - 1 : 0) } };
  }
  // 下楼的安排：楼下的灯先亮了，有人站在那儿；楼上有东西跟下来；一次有人在门里撞门，一次它就在前头的平台上。后面两样谁先谁后不一定
  function planDown(rnd) {
    // 头一下重的不能来得太晚：撞门和它扑上来，总有一样在下到四楼以前
    const flip = rnd() < 0.5, far = (h) => h * HALF + 2, door = (h) => h * HALF + 10;
    return { [far(pickOne(rnd, [1, 2]))]: 'peek', [HALF * 5 + 3 + Math.floor(rnd() * 3)]: 'follow', [flip ? door(3) : door(7)]: 'bang', [flip ? far(pickOne(rnd, [7, 8])) : far(4)]: 'ahead' };
  }

  // on(type, data)：发生了什么，画面和声音照着演
  function core(o) {
    const rnd = rng(o.seed != null ? o.seed : (Math.random() * 1e9) | 0);
    const K = Object.assign({}, o.again ? TUNE.again : TUNE.first, o.tune || {});
    const on = o.on || (() => {});
    const name = o.name || '你';
    const R = {
      K, t: 0, clock: 0, phase: 'down', temp: K.hot, lit: true, floor: 6, presses: 0,
      n: 0, s: 0, v: 0, mom: 0, foot: 0, free: true, stun: 0, last: -9,        // n 踩到第几步，s 身体走到第几步，foot 上一只脚（-1 左 1 右）
      lean: 0, tilt: 0, tiltAt: 0, slosh: 0, nextKick: 12,                    // tilt 袋子歪向哪边（0 是正的）
      bags: makeBags(rnd), sel: -1, selAt: 0, found: 0, picked: 0,
      her: null, met: 0, missed: 0, freeze: 0, pivots: 0, took: null, knocks: 0, knockAt: 0, result: null, spills: 0, trips: 0,
    };
    Object.assign(R, plan(rnd, o.skip), { scares: planDown(rnd), shape: pickOne(rnd, SHAPES.filter((k) => k !== o.skipShape)), peek: pickOne(rnd, PEEKS.filter((k) => k !== o.skipPeek)) });
    Object.assign(R, { buf: null, key: 0, keyAt: -9, over: -9, mess: 0, tumbles: 0, idleAt: 0, stalk: false, hold: 0, tugs: 0, tugAt: -9 });      // buf 记着的那一下，mess 乱按攒到多少，stalk 它正摸黑过来，hold 它在跟前（温度不掉）到几时
    if (o.start) Object.assign(R, { phase: 'up', floor: 1, found: 2, temp: o.start.temp, clock: o.start.clock, took: o.start });
    let quietAt = 0, litHold = 2.1, pend = [];
    const later = (sec, fn) => pend.push({ at: R.t + sec, fn });
    const noise = () => { quietAt = R.t; if (!R.lit) { R.lit = true; on('lit', true); } };
    const dark = () => { if (R.lit) { R.lit = false; on('lit', false); } };
    const len = () => (R.phase === 'up' ? UP : DOWN);

    // 现在该踩哪只脚；0 = 哪只都行；null = 别踩
    Object.defineProperty(R, 'want', { get() {
      if (R.stun > 0 || R.freeze > 0 || R.result) return null;
      if (R.phase === 'rack') return R.found === 2 ? null : 0;
      if (R.phase === 'door') return R.answer ? null : 0;
      if (R.phase !== 'down' && R.phase !== 'up') return null;
      if (R.her && !R.her.gone) return null;
      if (R.tilt) return R.tilt;
      if (R.free) return 0;
      return isPivot(R.n + 1) ? R.foot : -R.foot;
    } });

    // 现在算几楼：过了转角，眼前墙上写的就是下一层的号，跟着墙上的算
    function label() { const f = clamp(Math.floor((R.n + HALF) / FLOOR), 0, 6); return R.phase === 'up' ? LABEL_UP[f] : R.phase === 'door' ? 6 : R.phase === 'rack' ? 1 : Math.max(1, 6 - f); }
    function heat(d) { R.temp = Math.max(K.cold, R.temp - d); }
    function spill(d, why) { heat(d); R.spills++; R.slosh = 0.1; R.mom *= 0.45; on('spill', { why, side: R.tilt || R.foot }); }
    function trip(side, sec) {
      R.trips++; R.mess += 1; if (R.mess >= 3.4) { tumble(side); return; }
      R.stun = sec || K.stun; R.mom *= 0.12; R.free = true; noise();
      on('trip', { side });
      if (R.phase === 'up') { R.slosh += 0.35; }
    }
    // 乱按一气：整个人摔在台阶上，灯也没了。头一回只听见它跑过来；再摔，就摔到它手里
    function tumble(side) {
      R.mess = -2; R.buf = null; R.tumbles++; R.mom = 0; R.free = true; R.tilt = 0; if (R.tumbles > 1) { grab(); return; }
      R.stun = 1.9; noise(); on('tumble', { side }); if (R.phase === 'up') spill(K.spill, 'fall'); later(0.1, () => { dark(); quietAt = -9; }); later(1.6, noise);
    }
    function lose(why) { if (R.result) return; R.floor = label(); R.result = { win: false, why, floor: R.floor, secs: R.clock }; on('lose', R.result); }

    function step(side) {
      const gap = R.t - R.last; R.last = R.t;
      R.foot = side; R.free = false; R.n++;
      R.mom = clamp(R.mom + (gap < 0.62 ? 0.085 : 0.02), 0, 1); if (isPivot(R.n)) R.pivots++;
      noise();
      const f0 = R.floor; R.floor = label();
      if (R.phase === 'up') {
        R.lean -= side * 0.13;
        if (gap < K.gapSafe) { R.slosh += K.fill * (1 + (K.gapSafe - gap) * 6); if (R.slosh >= 1) spill(K.spill, 'fast'); else if (R.slosh > 0.45) on('slosh', R.slosh); }
        // 隔几步袋子就歪一下；转角和它跟上来的时候不添乱
        if (!R.tilt && !R.her && R.n >= R.nextKick && !isCorner(R.n + 1) && !isCorner(R.n + 2)) {
          R.tilt = rnd() < 0.5 ? -1 : 1; R.tiltAt = R.t; on('tilt', R.tilt);
        }
      }
      on('step', { side, n: R.n, gap, corner: isCorner(R.n), floor: R.floor, up: f0 !== R.floor });
      if (R.phase === 'down') downAt(R.n); else upAt(R.n);
      if (R.n >= len()) arrive();
    }
    function stop(sec) { R.freeze = sec; R.mom = 0; R.tilt = 0; later(sec, () => { R.free = true; R.last = R.t; quietAt = R.idleAt = R.t; }); }
    function downAt(n) {
      const k = R.scares[n]; if (!k) return;
      if (k === 'ahead') stop(1.85); else if (k === 'bang') stop(0.9);
      on(k);
    }
    function upAt(n) {
      const i = R.nears.indexOf(n);
      if (i >= 0) near(i);
      else if (n === R.face.n) { R.her = null; stop({ front: 2.6, above: 3.5, turn: 3.3, side: 1.9 }[R.face.kind]); on('face', R.face.kind); }
      else if (n === FLOOR * 3 - 2) on('again3');            // 又是 3 楼
    }
    function near(i) { const kind = R.kinds[i]; R.her = { i, kind, d: K.near[i], legs: WAITS[kind](rnd()), stay: 0, act: '', gone: false }; R.met = i + 1; R.tilt = 0; on('near', R.her); }
    function arrive() {
      if (R.phase === 'down') { R.phase = 'rack'; R.selAt = R.t; R.free = true; R.mom = 0; litHold = 3.4; on('rack', R.bags); return; }
      R.phase = 'door'; R.mom = 0; R.her = null; R.tilt = 0; R.free = true; R.knockAt = R.t; litHold = 4; on('door');
    }

    // 按下一个键：-1 左，1 右
    R.press = function (side) {
      if (R.result || !side) return;
      R.presses++; awake(); const alt = side !== R.key, tap = R.t - R.keyAt; R.key = side; R.keyAt = R.t;
      if (R.freeze > 0 || R.stun > 0 || R.phase === 'rack' && R.found === 2) { R.buf = { side, t: R.t }; if (R.stun > 0 && R.phase !== 'rack') { R.mess += 0.2; if (R.mess >= 3.4) tumble(side); } return; }
      if (R.phase === 'rack') { move(side); return; }
      if (R.phase === 'door') { knock(side); return; }
      if (R.phase !== 'down' && R.phase !== 'up') return;
      if (R.her && !R.her.gone) {
        noise(); on('stir', side);
        if (R.her.close) { grab(); return; }
      }
      const since = R.t - R.last; if (!alt && tap < 0.09) return;      // 一下弹成了两下
      if (R.n - R.s > 4.2) { R.over = R.t; return; }      // 脚比身子快太多：这一下迈不出去，下一下接着算
      if (R.tilt) {
        if (side === R.tilt) { R.tilt = 0; R.nextKick = R.n + K.kick[0] + Math.floor(rnd() * (K.kick[1] - K.kick[0] + 1)); on('right', side); step(side); return; }
        if (R.t - R.tiltAt < K.late && side === -R.foot) { step(side); return; }      // 刚歪，这一步已经迈出去了
        spill(K.spill, 'tilt'); R.tilt = 0; R.nextKick = R.n + K.kick[1]; trip(side); return;
      }
      const w = R.free ? side : isPivot(R.n + 1) ? R.foot : -R.foot;
      if (side !== w) {
        if (alt && R.t - R.over < 0.6) { step(side); return; }      // 左右没乱，只是刚才有一下没迈出去
        if (R.her || isPivot(R.n + 1) && R.pivots < 2 && since < 0.6) { on('slip', side); return; }      // 头两个转角：顺着节奏踩错了只是空踩一下
        trip(side, isPivot(R.n + 1) && since < 0.6 ? K.stun * 0.45 : 0); return;
      }
      step(side);
    };

    const awake = () => { R.idleAt = R.t; if (R.stalk) { R.stalk = false; on('scatter'); } };
    // 翻袋子：左右换一袋，停住就翻过来看；手机上也可以直接点那一袋
    function move(d) { if (R.found === 2 || R.freeze > 0) return; R.sel = R.sel < 0 ? (d > 0 ? 0 : BAGS - 1) : (R.sel + d + BAGS) % BAGS; R.selAt = R.t; noise(); on('sel', R.sel); }
    R.pick = function (i) { if (R.phase !== 'rack' || R.found === 2 || R.freeze > 0 || !R.bags[i]) return; if (R.sel === i) { R.tug(); return; } R.presses++; awake(); R.sel = i; noise(); on('sel', i); R.selAt = R.t - 9; };
    // 伸手去拿眼前这一袋。不是芝士的都拿不走：旧的拎起来是空的，抖一身灰；写着自己名字的那袋，有东西在里头往回拽
    R.tug = function () {
      if (R.phase !== 'rack' || R.found === 2 || R.freeze > 0) return; R.presses++; awake(); if (R.sel < 0) { move(1); return; }
      const b = R.bags[R.sel]; if (!b.open || R.t - R.tugAt < 0.55) return; R.tugAt = R.t; noise(); if (b.fresh) R.tugs++; on('tug', { i: R.sel, mine: b.fresh, n: R.tugs });
    };
    function open(b, i) {
      b.open = true; noise();
      if (b.fresh) { b.name = R.found === 0 ? name : '芝士焗饭'; R.found++; }
      on('open', { i, name: b.name, fresh: b.fresh });
      if (b.fresh && R.found === 1) { R.freeze = 1.8; later(0.7, () => { on('mine', i); dark(); quietAt = -9; }); later(1.8, () => { noise(); R.idleAt = R.t; }); }
      if (b.fresh && R.found === 2) {
        later(0.6, () => on('take', i));
        later(1.5, () => { R.idleAt = R.t; R.phase = 'up'; R.n = 0; R.s = 0; R.v = 0; R.free = true; R.last = R.t; litHold = 2.1; R.floor = 1; R.took = { temp: R.temp, clock: R.clock }; noise(); on('up'); });
      }
    }

    // 没站住：头一次被它撞开，洒一回汤；再有一次就被抓
    function grab() {
      noise(); R.stalk = false;
      if (R.missed++) { lose('caught'); return; }
      const h = R.her || { d: 0.4 }; R.stun = 1.7; if (R.phase === 'rack') R.freeze = 1.7; R.hold = R.t + 1.7; R.her = null; R.mess = -3; R.buf = null; on('shove', h); if (R.phase === 'up') spill(K.spill + 1, 'shove'); R.free = true; R.mom = 0; R.tilt = 0; R.nextKick = R.n + 9; quietAt = R.t; R.idleAt = R.t + 1.7;
      later(0.62, () => { dark(); quietAt = -9; });
    }
    function knock(side) { if (R.answer || R.t - R.knockAt < 0.11 && R.knocks) return; R.knocks++; R.knockAt = R.t; noise(); on('knock', { side, n: R.knocks }); }

    R.tick = function (dt) {
      if (R.result) return;
      R.t += dt; R.clock += dt;
      for (const p of pend.filter((x) => x.at <= R.t)) { pend.splice(pend.indexOf(p), 1); p.fn(); if (R.result) return; }
      if (R.stun > 0) R.stun = Math.max(0, R.stun - dt);
      if (R.freeze > 0) R.freeze = Math.max(0, R.freeze - dt);
      R.mess += (0 - R.mess) * (1 - Math.exp(-dt * 0.35));
      // 站稳了：刚才记着的那一下现在迈出去
      if (R.buf && R.stun <= 0 && R.freeze <= 0 && !(R.phase === 'rack' && R.found === 2)) { const b = R.buf; R.buf = null; if (R.t - b.t < 0.6 && !(R.her && !R.her.gone)) { R.presses--; R.key = 0; R.press(b.side); } }
      if (R.t - R.last > 0.5) R.mom = Math.max(0, R.mom - dt * 0.9);
      R.slosh = Math.max(0, R.slosh - dt * 0.24);
      // 身体追脚：越踩越快，追得也越快
      const top = R.phase === 'up' ? 3.3 + 2.4 * R.mom : 3.6 + 2.3 * R.mom, gap = R.n - R.s;      // 落下太多就赶两步
      R.v += (clamp(gap * 9.5, 0, top + clamp(gap - 1.5, 0, 1.4) * 1.3) - R.v) * (1 - Math.exp(-dt * 26));
      R.s = Math.min(R.n, R.s + R.v * dt);
      // 袋子：歪着不管，自己也会洒
      R.lean += ((R.tilt ? R.tilt * clamp(0.35 + (R.t - R.tiltAt) * 1.3, 0, 1) : 0) - R.lean) * (1 - Math.exp(-dt * (R.tilt ? 9 : 5)));
      if (R.tilt && R.t - R.tiltAt > 2.6) { spill(K.spill, 'tilt'); R.tilt = 0; R.nextKick = R.n + K.kick[1]; }
      // 灯
      if (R.lit && R.freeze <= 0 && R.t - quietAt > (R.her ? K.hold : litHold) && R.phase !== 'door') dark();
      // 它
      if (R.her) {
        const h = R.her, leg = h.legs[0];
        if (h.stay > 0) { h.stay -= dt; if (h.stay <= 0) { h.act = ''; h.legs.shift(); } }
        else {
          const to = leg ? leg[0] : -14, v = leg ? leg[1] * (h.close && h.d < 1 && !h.legs[1] && h.kind === 'pass' ? 0.8 : 1) : h.gone && R.lit ? 6 + R.v : 1.5;      // 走过去以后灯又亮了：它在前头一路跑上去，拐过弯不见了
          h.d = h.d > to ? Math.max(to, h.d - dt * v) : Math.min(to, h.d + dt * v); h.v = v;
          if (h.d === to && leg) { h.stay = leg[2]; h.act = leg[3]; on('stay', h); }
          if (!h.close && !h.gone && h.d <= 1.1) { h.close = true; if (R.lit) { grab(); if (R.result || !R.her) return; } else on('pass', h); }
          if (!leg && !h.gone && h.d <= GONE) { h.gone = true; h.close = false; R.free = true; R.idleAt = R.t; on('passed'); }
          if (h.d <= (R.lit ? -13 : -7)) { R.her = null; R.nextKick = Math.max(R.nextKick, R.n + 6); }
        }
      }
      // 站在黑里不动：它来了
      if ((R.phase === 'down' || R.phase === 'up' || R.phase === 'rack' && R.found < 2) && !(R.her && !R.her.gone) && R.freeze <= 0 && R.stun <= 0) {
        const w = R.t - R.idleAt; if (!R.stalk && w > IDLE[0]) { R.stalk = true; on('stalk', IDLE[1] - IDLE[0]); } if (w > IDLE[1]) { R.her = null; grab(); if (R.result) return; }
      }
      // 翻袋子
      if (R.phase === 'rack' && R.sel >= 0 && R.found < 2 && R.freeze <= 0 && !R.bags[R.sel].open && R.t - R.selAt > 0.16) open(R.bags[R.sel], R.sel);
      // 敲门以后安静一会儿，或者一直不敲，里面都会有动静
      if (R.phase === 'door') {
        if (!R.answer && (R.knocks ? R.t - R.knockAt > (o.home ? 0.9 : 1.15) || R.knocks >= 12 : R.t - R.knockAt > 11)) {
          R.answer = true; on('answer');
          const dur = o.home ? 4.9 : 9.6;
          later(dur, () => { R.result = { win: true, why: o.home ? 'peep' : 'open', floor: 6, secs: R.clock, temp: R.temp }; on('win', R.result); });
        }
      } else {
        if (!(R.her && !R.her.gone) && R.freeze <= 0 && R.t > R.hold) heat(dt * (K.hot - K.cold) / K.secs);
        if (R.temp <= K.cold) lose('cold');
      }
    };
    return R;
  }

  const lineOf = (r) => (r.win ? (r.why === 'open' ? '来了来了' : '') : r.why === 'caught' ? `你在 ${r.floor} 楼被追上了 外卖凉了` : `外卖凉了 你还在 ${r.floor} 楼`);
  const API = { core, lineOf, isCorner, isPivot, FLIGHT, HALF, FLOOR, DOWN, UP, BAGS, LABEL_UP, TUNE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }

  // ------------------------------------------------------------------ 接到小游戏框架上
  const WW = root.WW, G = WW.games;
  G.takeout = API;
  G._def('takeout', async function (g) {
    const o = g.opts;
    // 芝士还在屋里（救下来了，或者提前劝住了）：门不开，猫眼黑掉。没到第三幕、已经出事：来了来了，门开，全黑
    const home = o.cheese ? o.cheese === 'home' : cheeseHome();
    // 一点开就进楼道：黑的，头顶那盏声控灯一明一灭。楼在后面搭，搭好了接开局卡
    const cover = curtain(); document.body.append(cover); g.onEnd(() => cover.remove());
    let mod = null;
    try { mod = await import(G.asset('js/games/vr/takeout3d.js') + '?v=4'); } catch (e) { console.error('[takeout]', e); }
    const show = mod && (await mod.open(g, API, { cover }));
    if (!show) return { result: 'quit', reason: 'load', detail: Object.assign(g.detail, { error: 'load' }) };
    await g.intro({ title: '外卖凉了' });
    let again = !!o.assist, last = null, runs = 0, start = null, touched = false;
    for (;;) {
      runs++;
      last = await show.play({ again, home, start, skip: lastFace, skipShape: lastShape, skipPeek: lastPeek, seed: o.seed == null ? undefined : o.seed + runs - 1, name: o.name || G.myName(), bot: o.bot });
      lastFace = last.face; lastShape = last.shape; lastPeek = last.peek; touched ||= last.presses > 0;
      if (last.win || !touched) break;
      // 输了就地再来：再踩一脚就是下一局。外卖已经到手的，从一楼拎着袋子上。不踩，这一局就算输
      again = true; start = last.took;
      if (o.once || !(await show.retry())) break;
    }
    const result = !touched ? 'quit' : last.win ? 'win' : 'lose', why = !touched ? 'ignored' : last.why;
    Object.assign(g.detail, { floor: last.floor, runs, secs: Math.round(last.secs), line: lineOf(last) });
    g._endShown = true;
    show.close();
    g.closePanel();
    g.declare(result, why);
    return { result, reason: why, detail: g.detail };
  });
  function curtain() {
    const c = document.createElement('div'); c.className = 'tk-curtain';
    c.innerHTML = `<style>.tk-curtain{position:fixed;inset:0;z-index:94;background:#040405;overflow:hidden;pointer-events:none}
.wwg-panel .tk-curtain{position:absolute;z-index:1}
.tk-curtain i{position:absolute;left:50%;top:9%;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:#ffe2b4;box-shadow:0 0 26px 9px rgba(255,206,146,.6);animation:tk-lamp 3.4s linear infinite}
.tk-curtain u{position:absolute;inset:0;background:radial-gradient(ellipse 62% 74% at 50% 9%,rgba(255,206,146,.34),rgba(150,104,60,.13) 46%,transparent 74%);animation:tk-lamp 3.4s linear infinite}
.tk-curtain b{position:absolute;left:0;right:0;top:46%;text-align:center;font:700 clamp(26px,5vw,44px)/1.2 "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:.12em;color:#e9dcc6;animation:tk-name 3.4s linear infinite}
@keyframes tk-name{0%,3%{opacity:.42}4%{opacity:.9}6%{opacity:.6}8%,58%{opacity:1}60%{opacity:.6}62%{opacity:.9}64%,100%{opacity:.42}}
@keyframes tk-lamp{0%,3%{opacity:.12}4%{opacity:.8}6%{opacity:.3}8%,58%{opacity:1}60%{opacity:.35}62%{opacity:.8}64%,100%{opacity:.12}}</style><u></u><i></i><b>外卖凉了</b>`;
    return c;
  }
  // 芝士现在怎么样，看这一局的剧情状态：第三幕救下来或者提前劝住了，cheeseAlive 才是 true
  let lastFace = null, lastShape = null, lastPeek = null;
  const cheeseHome = () => G.st().cheeseAlive === true;
})(typeof window !== 'undefined' ? window : globalThis);
