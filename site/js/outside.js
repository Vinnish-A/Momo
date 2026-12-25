// 被踢出去以后（第五幕正文「被踢出去以后」）。不分哪一幕、因为什么，都走这里。
// 第几次、还剩多少秒由服务端记；这里只管黑屏、「重新进入」、门声和她。演到哪一步存在 st.outside，刷新了接着演。
(function () {
  'use strict';
  const { WW } = window;
  const D = () => WW.director, A = () => WW.audio;
  const behind = () => import('./behind.js');
  // 到时限没回来，每一次从哪儿演起
  const PLAN = {
    1: ['knock', 'pound', 'quiet', 'appear', 'lunge'],
    2: ['pound', 'quiet', 'appear', 'lunge'],
    3: ['appear', 'lunge'],
    4: ['lunge'],
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let root = null, ending = null, armed = false;

  const mark = (n, step, why = D().st.outside?.why) => { D().st.outside = { n, step, why }; D().save(); };
  // 她的模型：黑屏的时候要在；被踢过两次，下一次一黑屏就得有她，回来以后也留着备好
  const keep = (on) => {
    if (on === armed) return;
    armed = on;
    behind().then((m) => (on ? m.prepare() : m.release()));
  };
  // 接下来随时会扑：被踢过两次；第五幕回来以后，她在等那支笔
  const due = (s) => !s.ending && (s.kick.times >= 2 || ['spill', 'pen', 'called', 'lit', 'ready'].includes(s.node));
  const pending = () => { const o = D().st.outside; return !!o && o.step !== 'done'; };

  function cover() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'outside';
    document.body.append(root);
    document.documentElement.classList.add('is-outside');
    if (document.fullscreenElement) document.exitFullscreen();
    WW.fx.hushForget();
    A().cut('silence');
    return root;
  }
  // 黑着的时候直播画面停在那儿不画，显卡都留给她
  const dark = () => { cover(); D().kicking = true; WW.stage.hiccup(Infinity); };
  function uncover() {
    root?.remove(); root = null;
    WW.stage.hiccup(0);
    document.documentElement.classList.remove('is-outside');
  }
  function words() {
    const t = document.createElement('p');
    t.className = 'bo-t';
    t.textContent = '你已被移出直播间';
    cover().append(t);
    return t;
  }
  // 红铅笔的一道（她的笔，不是平台的）：两笔，有点抖，压在字上，第二笔短一点回勾
  function strike(t, live) {
    const w = Math.max(120, t.offsetWidth + 26), h = Math.max(30, t.offsetHeight);
    const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg');
    sv.setAttribute('viewBox', `0 0 ${w} ${h}`); sv.setAttribute('aria-hidden', 'true');
    sv.style.cssText = `left:-13px;top:0;width:${w}px;height:${h}px`;
    const j = () => (Math.random() - 0.5) * 2.2, y = h * 0.54, one = [], two = [];
    for (let i = 0; i <= 14; i++) one.push([w * (i / 14), y - 3 + (i / 14) * 5 + j()]);
    for (let i = 0; i <= 8; i++) two.push([w * (0.92 - i * 0.1), y + 4 - (i / 8) * 3 + j()]);
    t.append(sv);
    for (const [pts, wide, ms, delay] of [[one, 3.2, 300, 0], [two, 2.4, 200, 330]]) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L'));
      p.setAttribute('stroke-width', wide);
      sv.append(p);
      if (!live) continue;
      const long = p.getTotalLength();
      p.style.strokeDasharray = long;
      p.animate([{ strokeDashoffset: long }, { strokeDashoffset: 0 }], { duration: ms, delay, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'both' });
    }
    if (live) A().sfx('pencil_glide', { gain: 3, rate: 0.82, bus: 'fx' });
  }

  // 被踢的那一刻：黑屏、那行字，过一会儿被划掉。door：同桌时拒绝，门外砸一阵，贴着耳朵一句
  async function out(n, { door = false } = {}) {
    dark();
    const t = words();
    setTimeout(() => keep(true), door ? 5000 : 0);
    setTimeout(() => { if (t.isConnected) strike(t, true); }, door ? 5200 : 3000);
    if (!door) return;
    WW.horror.pound(3.6);
    A().voice('./audio/voice/v2/TM34.mp3', { close: true, delay: 3.7 });
    await wait(5000);
  }
  // 第四次被踢，或者回来了却不还笔：没有等待，尖啸和脸一起扑上来
  // door：她走开以后玩家干站到头，门是被撞开的，撞门声和脸同一帧
  async function strikeDead({ door = false } = {}) {
    dark();
    // 滚动条收起来，整页要重排一次：等它排完再扑，不然最要紧的几帧会卡掉
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
    await play(4, door);
  }

  // 在外面等。s.kick.remaining 是服务端算的，刷新回来接着数
  function present({ s, send, cleanup, later }) {
    const n = s.kick.times, left = s.kick.remaining * 1000, until = performance.now() + left;
    mark(n, 'wait', s.kick.cause);
    dark();
    if (!root.querySelector('.bo-t')) strike(words(), false);
    root.querySelector('.bo-re')?.remove();
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'bo-re'; back.textContent = '重新进入';
    root.append(back);
    let around = null, gone = false, whole = !document.hidden;
    const stop = () => { around?.abort(); around = null; };
    // 第二次一黑屏就在拍门，第三次脸已经在显；切走就停，回来按剩下的时间接上
    const begin = () => {
      stop();
      if (document.hidden) { whole = false; return; }
      around = new AbortController();
      const sec = (until - performance.now()) / 1000, { signal } = around;
      if (sec <= 0 || n === 1) return;
      const step = n === 2 ? behind().then((m) => m.hammer(signal, sec)) : behind().then((m) => m.show(root, signal, s.grace, s.grace - sec));
      step.catch((e) => { if (!signal.aborted) console.error('[outside]', e); });
    };
    document.addEventListener('visibilitychange', begin);
    cleanup(() => { document.removeEventListener('visibilitychange', begin); if (!gone) stop(); });
    begin();
    keep(true);
    back.onclick = () => { back.disabled = true; send('/return'); };
    later(left, () => {
      if (back.disabled) return;
      gone = true;
      back.remove(); root.querySelector('.bo-t').remove();
      if (n !== 3) stop();
      // 拍门、显脸要是当着他的面演完了，就往下接；他没在看，从头来
      if (whole && n > 1) mark(n, n === 2 ? 'quiet' : 'lunge');
      end({ times: n });
      send('/return', { late: true });
    });
  }

  async function seen() {
    while (document.hidden) await new Promise((resolve) => document.addEventListener('visibilitychange', resolve, { once: true }));
  }
  // 按次序往下演。页面切走就停，等他回来从这一次的头上演
  async function play(n, door = false) {
    const plan = PLAN[n], m = await behind(), o = D().st.outside;
    let from = o?.n === n && plan.includes(o.step) ? o.step : plan[0];
    keep(true);
    for (;;) {
      await seen();
      const away = new AbortController(), leave = () => away.abort();
      document.addEventListener('visibilitychange', leave);
      try {
        for (const step of plan.slice(plan.indexOf(from))) { mark(n, step); await m[step](root, away.signal, n, door); }
        break;
      } catch (error) {
        if (!away.signal.aborted) throw error;
        from = plan[0];
      } finally {
        document.removeEventListener('visibilitychange', leave);
      }
    }
    mark(n, 'done');
    keep(false);
  }
  // 再也回不去了：把剩下的演完
  function end({ times }) {
    const o = D().st.outside;
    if (o?.n === times && o.step === 'done') return Promise.resolve();
    dark();
    return ending ||= play(Math.min(4, times)).catch((e) => console.error('[outside]', e)).finally(() => { ending = null; });
  }

  // 回来了
  function lift(s) {
    if (!root || s.away || s.ending) return;
    keep(due(s));
    D().pokeBack = D().st.outside?.why === 'zaima';
    // 不发「在吗」第二次被踢再回来：等她抬好头盯住了，由 director 把黑屏掀开
    if (D().pokeBack && s.node === 'stare') WW.stage.hiccup(0); else uncover();
    D().st.outside = null; D().kicking = false; D().save();
    A().cut('restore');
    WW.stage.recover();
    if (s.act === 'V') return;
    WW.ui.chat.setInput({ enabled: true, placeholder: '说点什么吧' });
    WW.chat.system(D().st.name + ' 重新进入了直播间');
  }
  // 黑屏里演着的，演完自己收
  WW.bus.on('story:sync', (s) => { if (!root && s.node !== 'dead') keep(due(s) && !s.scene?.checkpoint); });

  WW.outside = { cover, uncover, pending, mark, out, strikeDead, present, end, lift };
})();
