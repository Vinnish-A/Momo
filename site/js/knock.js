// 第五幕重连以后门外的砸门（正文 2.1、2.2）。她要笔，外面在砸：越砸越急，越砸越重，每一下灯和网页都跟着震。
// 她站起来以后，隔一阵有一下最重的，灯当场灭掉，她借着这一下黑贴近一步（动作在 Motions 的 ib_blackout_close_in）。
// 有人松了手，她被拽走，砸门声一下子轻了、远了；等到头没人进第 0 天，它又一下一下砸回来，最后破门。
// 什么时候死由服务端说了算，这里只照着剩下的秒数演。
(function () {
  'use strict';
  const { WW } = window;
  const A = () => WW.audio, S = () => WW.stage;
  const clamp = (x) => Math.min(1, Math.max(0, x)), rand = (a, b) => a + Math.random() * (b - a);
  const WHOLE = 30;
  // 离死还剩几秒的时候贴近一步：开头隔四五秒，最后一眨眼一步
  const CLOSER = [25.4, 20.9, 16.9, 13.4, 10.4, 7.8, 5.7, 4.1, 2.9, 2.0, 1.25];
  const DARK = 0.6;              // 最后这半秒全黑，一点声音都没有
  const BACK = 13.5;             // 她走了以后，离死还剩这么久，砸门声开始往回走
  let mode = '', dead = Infinity, base = WHOLE, step = 0, sat = 0, next = 0, timer = null, bend = null, edge = null, shade = null;
  const left = () => (dead - WW.clock.gameNow()) / 1000;

  // 一下砸门。force 0–1：多重；far 0–1：多远。画面、窗口和声音落在同一帧
  function hit(force, far = 0) {
    A().sfx('pound_heavy', { pos: { x: -0.7 - far * 5, y: 0, z: 1.3 + far * 9 }, gain: -8 + 12 * force - 9 * far, rate: 1.02 - 0.16 * force - 0.12 * far });
    if (force > 0.55) A().sfx('thump_low', { gain: -16 + 14 * force - 10 * far, rate: 1.1 });
    WW.clock.later(() => mode && shake(force * (1 - far * 0.75)), A().lag() * 1000);
  }
  // 震的是网页里的一块块东西。她贴在屏幕上，纹丝不动
  function shake(k) {
    const px = 1 + 15 * k * k, ms = 180 + 240 * k;
    const jolt = (el, m, spin = 0) => el.animate([
      { translate: '0 0', rotate: '0deg' }, { translate: `${-px * m}px ${px * .7 * m}px`, rotate: `${-spin}deg`, offset: .08 }, { translate: `${px * .8 * m}px ${-px * .6 * m}px`, rotate: `${spin * .8}deg`, offset: .3 },
      { translate: `${-px * .45 * m}px ${px * .3 * m}px`, offset: .58 }, { translate: '0 0', rotate: '0deg' }], { duration: ms, easing: 'linear' });
    for (const [q, m, spin] of [['#player-slot', 1, .25], ['#chat', .8, .35], ['#topbar', .6, 0], ['#info-bar', 1.1, .2], ['#mobile-tabs', .9, .2], ['#cross-pen', 1.4, 0], ['.below .sec', 1, .2]]) {      // 拿笔时回放卡钉在屏幕上，要震就震它自己，震它外面那层它会掉出屏幕
      for (const el of document.querySelectorAll(q)) if (el.offsetWidth) jolt(el, m, spin * k);
    }
    S().dip(60 + 110 * k);
    if (mode === 'back') dusk(k);
    if (mode !== 'up' && k > .1) S().lights('flicker', 240 + 260 * k, { to: 'normal' });
    if (mode === 'back' && k > .15) S().performer.emit('desk_bump_jolt', { amp: 1 + 3 * k });
    if (mode === 'back') urge(k);
  }
  // 每一下砸门，网页就比上一下暗一层，从四边往里黑，最后只剩第 0 天那一圈还亮着
  function dusk(k) {
    if (!shade) { shade = document.createElement('i'); shade.className = 'knock-shade'; document.body.append(shade); }
    const card = [...document.querySelectorAll('.portal-armed .vod-card[data-id="d0001"]')].map((el) => el.getBoundingClientRect()).find((r) => r.width && r.top < innerHeight && r.bottom > 0);
    shade.style.setProperty('--x', card ? `${card.left + card.width / 2}px` : '50%');
    shade.style.setProperty('--y', card ? `${card.top + card.height / 2}px` : '110%');
    const rest = Math.max(0, k - .1) * .92;
    shade.style.opacity = rest;
    const c = Math.round(248 * (1 - rest) ** 1.6), html = document.documentElement.style;      // 右边滚动条那一条盖不住，跟着一起暗
    html.background = `rgb(${c},${c},${c})`; html.scrollbarColor = `rgb(${c >> 1},${c >> 1},${c >> 1}) rgb(${c},${c},${c})`;
    shade.animate([{ opacity: Math.min(1, rest + .3 * k) }, { opacity: rest }], { duration: 300, easing: 'ease-out' });
  }
  // 亮着的第 0 天跟着每一下往外迸光。它要是不在屏幕里，光就从那一边的屏幕沿漏进来
  function urge(k) {
    const card = document.querySelector('.portal-armed .vod-card[data-id="d0001"]');
    if (!card) return;
    card.animate([{ filter: `brightness(${1 + 1.6 * k})`, boxShadow: `0 0 ${30 + 90 * k}px ${6 + 26 * k}px rgba(255, 208, 96, ${.5 + .5 * k})`, scale: 1 + .06 * k }, { filter: 'brightness(1)', scale: 1 }], { duration: 420, easing: 'ease-out' });
    const r = card.getBoundingClientRect();
    if (r.width && r.top < innerHeight && r.bottom > 0) return;
    if (!edge) { edge = document.createElement('i'); edge.className = 'portal-leak'; document.body.append(edge); }
    edge.classList.toggle('is-top', r.width > 0 && r.bottom <= 0);
    edge.animate([{ opacity: .35 + .65 * k }, { opacity: 0 }], { duration: 620, easing: 'ease-out' });
  }

  // 她贴近一步：灯灭的那一帧就是砸得最重的那一下
  function closer() {
    hit(.62 + .38 * step / CLOSER.length);
    A().sfx('lamp_tungsten_sizzle', { gain: -2 + step * .5, bus: 'fx' });
    if (step >= 3) A().sfx('leak_near_mic_breath', { bus: 'fx', gain: -7 + step * 1.2, rate: 1 - step * .012 });
    if (step === 6) A().sfx('ib_glass_palm_press', { gain: 4 });
    if (step >= 7) press((step - 6) / 5);
    S().closer(step);
    step++;
    base = left();
  }
  // 最后几步，网页被她从里面顶得鼓出来
  function press(k) {
    bend ||= WW.pressure.bulge(.5, .45);
    bend.set(k);
  }
  function gone() {
    mode = 'dark';
    A().cut('silence');
    S().performer.emit('ib_blackout_state', { blackoutFlash: true, fullBlackoutCut: true });
    document.body.classList.add('knock-dark');
  }

  function tick() {
    if (WW.clock.minimized) return;
    const now = WW.clock.gameNow(), rem = left();
    if (mode === 'sit') {              // 她托着腮伸着手：外面一开始是试探，等到她站起来已经在砸了
      const k = clamp((now - sat) / 15000);
      if (now >= next) { hit(.06 + .34 * k * k); next = now + (k > .55 && Math.random() < .5 ? rand(260, 420) : 1000 * rand(2.5 - 1.5 * k, 3.3 - 1.9 * k)); }
    }
    if (mode === 'up' && rem < Infinity && rem > -1) {
      const k = clamp(1 - rem / WHOLE);
      const at = step < CLOSER.length ? CLOSER[step] * base / (step ? CLOSER[step - 1] : WHOLE) : -1;
      if (rem <= DARK) gone();
      else if (rem <= at) { closer(); next = now + 380; }
      else if (now >= next && rem - at > .35) { hit(.2 + .42 * k); next = now + 1000 * rand(1.15 - .85 * k, 1.75 - 1.3 * k); }
    }
    if (mode === 'back' && rem < BACK && now >= next) {
      const k = clamp(1 - rem / BACK);        // 从楼道那头砸回来：越来越近，越来越密，最后几下连成一片
      hit(.12 + .88 * k ** 1.5, (1 - k) ** 1.4);
      if (rem < 5) A().sfx('ib_frame_grip_creak', { gain: -8 + 10 * k, rate: .7 + .3 * k });
      next = now + 1000 * (1.7 * (1 - k) ** 1.25 + .13) * rand(.88, 1.12);
    }
  }

  function to(m) {
    if (!timer) timer = setInterval(tick, 16);
    mode = m; next = WW.clock.gameNow() + 250;
  }
  WW.knock = {
    // 她刚伸手要笔
    sit() { sat = WW.clock.gameNow(); step = 0; to('sit'); },
    // 她探出窗口，手伸到头了
    up() { if (left() < DARK) dead = Infinity; base = left(); to('up'); },      // 机子卡，她要笔要得慢，原先那三十秒已经走完了：等服务端重新起算
    // 剩下多少秒。拖着笔的时候服务端停表，这里也停住，她就停在那一步盯着笔
    clock(sec) { dead = sec == null ? Infinity : WW.clock.gameNow() + sec * 1000; base = sec ?? base; },
    // 第一颗绿点灭了：门外那只手被人拽走，砸了一半的声音一下子远了
    away() {
      if (mode === 'back') return;
      settle(); to('back');
      hit(.5, .55); WW.clock.later(() => mode === 'back' && hit(.4, .9), 700); WW.clock.later(() => mode === 'back' && hit(.3, 1), 1900);
      next = 0;
    },
    stop() { if (mode === 'dark') A().cut('restore'); clearInterval(timer); timer = null; settle(); mode = ''; dead = Infinity; edge?.remove(); if (shade) { shade.remove(); document.documentElement.style.background = document.documentElement.style.scrollbarColor = ''; } edge = shade = null; },
    get back() { return mode === 'back'; },
  };
  function settle() { bend?.remove(); bend = null; document.body.classList.remove('knock-dark'); }
})();
