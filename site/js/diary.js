// 这一页的字只从当前存档取。不要把纸上的内容放进总线、字幕、语音或剧情请求。
(function ({ WW }) {
  const math = [
    '17.  I = ∫₀¹ x ln(1+x²) / (1+x²)² dx',
    '令 x = tan θ，dx = sec²θ dθ',
    '令 u = 1+x²，du = 2x dx',
    'I = ½ ∫₁² (ln u) / u² du',
    '= ½ [−ln u / u]₁² + ½ ∫₁² u⁻² du',
  ];
  function awayLine({ ms, kind }) {
    const sec = Math.floor(ms / 1000);
    const duration = (sec >= 60 ? Math.floor(sec / 60) + '分' : '') + sec % 60 + '秒';
    const what = { dm: '在私聊里', vod: '看回放', tab: '走开了' };
    return kind === 'close' ? '鼠标移到右上角' : what[kind] + duration;
  }
  function pagesFor(name, history) {
    const t = WW.traces.data();
    const nick = name || '你';
    const repeated = (nick + ' ').repeat(5).trim();
    const rows = [];
    function add(text, pause = false) {
      if (!text) return;
      const chars = [...text];
      while (chars.length) {
        rows.push({ text: chars.splice(0, 18).join(''), pause });
        pause = false;
      }
    }
    add('= ½ (−ln 2 / 2 + ' + nick);
    add(repeated);
    // 玩得久的人走开过几十次，全写要写三四分钟。只记最久的三次，按先后写
    const longest = [...t.away].sort((a, b) => (b.ms || 0) - (a.ms || 0)).slice(0, 3);
    for (const entry of t.away.filter(e => longest.includes(e))) add(awayLine(entry));
    if (t.echo && WW.traces.safe(t.echo)) add(t.echo);
    const unsent = t.answer?.q || t.deleted.at(-1);
    if (unsent && WW.traces.safe(unsent)) add(unsent, true);
    add(repeated);
    const pages = history.map(who => ({
      lines: [...math, who, who + ' ' + who + ' ' + who],
      crossed: [1, 5, 6], violent: true,
    }));
    while (rows.length) {
      const lines = rows.splice(0, 8);
      pages.push({ lines: [...math, ...lines.map(r => r.text)], crossed: [1],
        distortFrom: math.length, pauseAt: lines.findIndex(r => r.pause) });
    }
    return pages;
  }

  async function show(name, history, sleep) {
    const S = WW.stage, pages = pagesFor(name, history);
    // 同桌的前倾和注视都会让书写暂停，切到手部机位时松开。
    S.leanIn(false);
    S.gaze(null);
    S.penRest(false);
    WW.ui.chat.echo('');
    WW.bus.emit('story:diary_hand_pov', { pages: pages.length });
    for (let page = history.length; page < pages.length; page++) {
      if (page > history.length) await S.notebook.flipTo(page);
      const sheet = pages[page];
      S.notebook({ pages: pages.slice(0, page + 1), page, live: true, instant: true, beginWriting: true });
      const count = sheet.lines.length - math.length;
      await WW.action.settled();
      const writing = WW.action.perform({ id: 'write_fast', args: { ms: 180000 } });
      let ended;
      writing.then(result => { ended = result; });
      let paused = false;
      S.setSpeed(2);
      try {
        while (!ended) {
          const row = S.notebook.state().row;
          if (row >= count) break;
          if (!paused && row === sheet.pauseAt) {
            paused = true;
            S.penRest(true, { look: null });
            WW.audio.pen(false);
            await sleep(950);
            S.penRest(false);
          }
          await sleep(45);
        }
        if (ended) throw Error(ended.error || '本子还没写完，写字动作就结束了');
      } finally {
        S.setSpeed(1);
        S.cancelClip('write_fast');
        await writing;
        const visible = pages.slice(0, page + 1);
        if (page + 1 < pages.length) visible.push({ lines: math, crossed: [1], distortFrom: math.length });
        S.notebook({ pages: visible, page, live: false, instant: true });
      }
      await sleep(2100);
    }
    for (let page = pages.length - 2; page >= 0; page--) {
      await S.notebook.flipTo(page);
      await sleep(1200);
    }
    await S.notebook.flipTo(pages.length - 1);
    await sleep(2000);
  }
  WW.diary = { show };
})(window);
