// 只处理演出。节点和台词由本局剧情给出，不从聊天内容猜剧情。
(function ({ WW }) {
  const D = WW.director, B = WW.bus, ui = WW.ui;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const player = () => document.getElementById('player');
  const traces = WW.traces;
  function darkPage() {
    const cover = document.createElement('div');
    const css = document.createElement('style');
    css.textContent = 'html,body{overflow:hidden!important;scrollbar-gutter:auto!important}';
    cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#000;cursor:none';
    document.head.append(css);
    document.body.append(cover);
    return () => { cover.remove(); css.remove(); };
  }
  const point = { x: 0, y: 0, at: 0 };
  document.addEventListener('pointermove', e => {
    Object.assign(point, { x: e.clientX, y: e.clientY, at: D.vnow() });
  });
  function glow(el, duration) {
    el?.animate([{ backgroundColor: 'rgba(247,191,109,.36)', boxShadow: 'inset 0 0 0 1px #f1c18c' },
      { backgroundColor: 'rgba(247,191,109,.1)' }], duration);
  }
  async function crawl(second, active) {
    const input = ui.chat.inputEl;
    const edge = document.createElement('div');
    edge.style.cssText = 'position:absolute;bottom:0;left:50%;width:30%;height:3px;z-index:7';
    player().append(edge);
    glow(edge, 460);
    await wait(480);
    edge.remove();
    const rows = [...document.querySelectorAll('#chat .msg')].filter(row => {
      const r = row.getBoundingClientRect();
      return r.height && r.top > 0 && r.bottom < input.getBoundingClientRect().top;
    }).slice(-12).reverse();
    for (const row of rows) {
      if (!active()) return;
      glow(row, 88);
      await wait(94);
    }
    await wait(1200 - rows.length * 94);
    for (const selector of ['#qbox-orb', '.ci-send']) {
      if (!active()) return;
      glow(document.querySelector(selector), 360);
      await wait(450);
    }
    if (!active()) return;
    if (second) {
      glow(document.elementFromPoint(point.x + (point.x > innerWidth / 2 ? -38 : 38), point.y), 320);
    } else if (!input.value && !input.disabled) {
      ui.chat.focusInput();
      ui.chat.echo('她刚才一直在听吗');
      glow(input.closest('.ci-box'), 900);
      WW.audio.sfx('cap', { bus: 'fx', gain: -8 });
    }
  }
  let entered;
  function chair() {
    entered = Date.now();
    WW.frights.chair();
    const stop=WW.pressure.empty();
    const start = D.vnow(), until = 90000 + Math.random() * 20000;
    let next = start + 3000, open = true, away = false;
    const visible = () => open && !D.modalOpen && !document.hidden && ui.chat.tab() === 'public';
    const id = setInterval(() => {
      const now = D.vnow(), t = now - start;
      if (away !== (t >= 20000 && t < until)) {
        away = !away;
        ui.live.setStatus(away ? '主播暂时离开' : '直播中');
      }
      if ((t>10000 && t<79000) || now < next || now - point.at < 3000 || !visible() || ui.chat.inputValue()) return;
      const log = traces.data();
      if (log.crawls >= 2 || (log.crawls && !point.at)) return;
      next = now + 50000;
      log.crawls = (log.crawls || 0) + 1;
      traces.save(log);
      crawl(log.crawls === 2, visible);
    }, 250);
    return () => {
      open = false;
      stop();
      clearInterval(id);
      ui.live.setStatus('直播中');
      ui.chat.echo('');
    };
  }
  function returned() {
    WW.frights.back();
    const log = traces.data();
    const line = log.dm.findLast(m => m.away && m.at >= entered);
    if (!line) return;
    log.echo = line.text;
    traces.save(log);
    ui.chat.echo(line.text);
  }
  B.on('gift:send', () => {
    if (!D.herAway || D.st.stage !== 4) return;
    const cup = document.createElement('img');
    cup.src = './img/ui/av-cocoa.svg';
    cup.alt = '';
    cup.style.cssText = 'position:absolute;bottom:-27px;left:calc(50% - 27px);width:54px;height:54px;z-index:6;pointer-events:none';
    player().append(cup);
    cup.animate([{ transform: 'translate(24vw,-12vw) scale(.55)' },
      { transform: 'none', offset: .14 }, { transform: 'none', offset: .76 },
      { transform: 'translateY(32px)' }], { duration: 4850, easing: 'linear' }).onfinish = () => cup.remove();
  });

  setInterval(() => {
    if (D.st.stage !== 4 || D.herAway || D.st.ended || WW.climax.running || document.hidden) return;
    const log = traces.data(), box = ui.qbox;
    if (!log.question || log.answer || box.isLocked()) return;
    if (!log.due) {
      log.due = Date.now() + 15000 + Math.random() * 18000;
      traces.save(log);
    }
    if (Date.now() < log.due || box.pending() ||
        D.gameOn || WW.chat.busy || Date.now() - D.inputAt < 2000) return;
    log.answer = { q: log.question, a: '想问就问嘛' };
    traces.save(log);
    box.refreshHistory();
    box.setUnread(true);
  }, 500);

  // Motions 的 tap_knock_hit 是实演节拍。救援提前打断时，按同一动作的两档频率补齐尾段。
  B.on('action:start', action => {
    if (action.window !== 'act3_tapping') return;
    WW.audio.wrong('silence', {sec:2});
  });
  let lastHit;
  B.on('story:cheeseHelp', () => {
    lastHit = null;
    const t = traces.data();
    t.hits = [];
    traces.save(t);
  });
  B.on('stage:tap_knock_hit', ({ tier }) => {
    const t = traces.data(), now = performance.now();
    if (!t.hits) return;
    t.hits.push({ tier, gap: lastHit ? now - lastHit : 0 });
    lastHit = now;
    traces.save(t);
  });
  function pound() {
    const hits = traces.data().hits || [];
    const fast = D.kickN() > 0;
    let i = fast ? hits.findIndex(h => h.tier === 2) : 0;
    let timer, handle;
    const start = performance.now();
    function beat() {
      const top = fast || performance.now() - start >= 16000;
      // 慢的时候是指节敲铁门，急起来换成砸门
      handle = WW.audio.sfx(top ? 'pound_heavy' : 'corridor_iron_knock', { pos: { x: -0.7, y: 0, z: 1.3 }, gain: top ? -5 : 0 });
      const next = i < 0 ? null : hits[++i];
      const gap = next && (!fast || next.tier === 2) ? next.gap : 1000 / (top ? 2.8 : 1.1);
      timer = setTimeout(beat, Math.max(240, Math.min(1100, gap)));
    }
    beat();
    return () => { clearTimeout(timer); handle?.stop(); };
  }

  let nextCap = performance.now() + 40000 + Math.random() * 50000;
  function pen(on) {
    // 手里真有笔才按笔帽：她举着手机时笔声也会停
    if (on || D.st.stage !== 1 || D._penDropRunning || !WW.stage._perf.penInHand || performance.now() < nextCap) return;
    nextCap = performance.now() + 40000 + Math.random() * 50000;
    WW.frights.clickCap();
  }
  function taken() {
    if (D.st.said.cheeseTakenAt) return;
    WW.audio.sfx('pound_heavy');
    ui.dm.taken();
    const token = WW.fx.hush();
    return WW.pressure.merge().finally(()=>WW.fx.unhush(token));
  }
  function pending(node) {
    return ['pardon', 'desync', 'taken', 'borrowed'].includes(node) && !D.st.said['heard:' + node];
  }
  async function perform({ node, lines = [] }) {
    if (!pending(node)) return;
    D.st.said['heard:' + node] = true;
    D.save();
    const A = WW.audio;
    if (node === 'desync') {
      await D.fakeBuffer();
      await wait(21000);
    } else if (node === 'pardon') {
      const token = WW.fx.hush();
      WW.stage.penRest(true, { look: 'camera' });
      try {
        await wait(2000);
      } finally {
        WW.stage.penRest(false);
        WW.fx.unhush(token);
      }
    } else if (node === 'borrowed') {
      await WW.frights.borrowed();
      A.sfx('cap', { gain: -9 });
      await wait(520);
    } else {
      await taken();
      await wait(2300);
    }
    for (const line of lines) {
      if (node==='pardon' && line.channel==='dm:27') {
        ui.chat.setGhost('他都说没事了，你别太自责');
        ui.dm.show(line.speaker,line.text,{reply:true});
        await wait(4200);
        continue;
      }
      if (line.channel !== 'public') continue;
      if (node==='pardon' && line.speaker==='27') await wait(4800);
      const who = line.speaker === '死号借用' ? (node === 'pardon' ? '小林' : '芝士焗饭') : line.speaker;
      WW.chat.show(who, line.text, { now: true, raw2: true });
      if (node === 'taken') WW.chat.silent.add(who);
      await wait(node==='borrowed'?2000:1700);
    }
    if(node==='pardon') {
      await wait(10000);
      ui.chat.setGhost(null);
    }
  }
  WW.horror = { darkPage, chair, returned, pound, pen, pending, perform, taken };
})(window);
