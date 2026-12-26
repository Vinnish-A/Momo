// 模型慢的时候，直播先卡。等得越久，画面恢复时越不对劲；回复一到就收场。
(function (WW) {
  'use strict';
  const STALL = 6500, STARE = 10000, LUNGE = 16000;   // 从玩家发出那句话算起
  const STALL_GAP = 45000, SCARE_GAP = 180000;                          // 盯人和扑脸隔三分钟才再来，其余时候只是卡
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let open = 0, running = null, stalledAt = -STALL_GAP, scaredAt = -SCARE_GAP;

  // 别的演出占着她或画面时只等，不叠戏。同桌贴得近，只卡不演
  function room() {
    const S = WW.stage, D = WW.director;
    if (!S || !D || document.hidden || WW.ui?.live?.isPaused?.() || S.buffering || D.st.ended) return '';
    if (WW.climax.running) return WW.climax.phase === 'tablemate' ? 'stall' : '';
    if (D.peakOn || D.peakQuiet() || D.gameOn || WW.games.running || D.herStaring || D.herAway || S.herHidden
      || S.phone?.holding || S.breakoutMode !== 'none' || WW.action.busy() || D.calm) return '';
    return D.st.stage >= 2 ? 'scare' : 'stall';
  }

  // 等 ms 毫秒，回复先到就提前醒
  async function wait(ms) {
    const end = performance.now() + ms;
    while (open && performance.now() < end) await sleep(80);
  }

  function spinner() {
    const el = document.createElement('div');
    el.className = 'ww-lag';
    el.setAttribute('aria-hidden', 'true');
    document.getElementById('player').append(el);
    return el;
  }

  async function stall(ms) {
    const frame = await WW.stage.bufferFreeze({ gaze: null });
    const el = spinner();
    WW.audio.glitch('freeze', 700);
    try {
      await sleep(600);                               // 卡就卡得像真的，不闪一下就过
      await wait(ms - 600);
    } finally {
      el.remove();
      frame.release({ pose: 'keep' });
    }
  }

  async function scare(t0) {
    const S = WW.stage, D = WW.director;
    scaredAt = performance.now();
    D.herStaring = true;
    try {
      await stall(1400);
      if (!open) return;
      // 恢复的第一帧，她已经在看你
      S.snapStare(60000);
      S.glitch('hiccup', 120);
      WW.audio.glitch('tear', 260);
      WW.bus.emit('lag:scare', { kind: 'stare' });
      if (D.st.stage < 3) { await wait(60000); return; }
      await wait(LUNGE - (performance.now() - t0));
      if (!open) return;
      WW.ui.blackout(true);
      await sleep(180);
      WW.ui.blackout(false);
      WW.audio.sting({ pre: 0 });
      WW.bus.emit('lag:scare', { kind: 'lunge' });
      await S.lunge(WW.safeMode ? 60 : 900);
      S.shot('stream');
      S.snapStare(60000);
      await wait(60000);
    } finally {
      S.snapStare(16);
      S.glitch('hiccup', 120);
      D.herStaring = false;
    }
  }

  async function run() {
    const t0 = performance.now();
    await wait(STALL);
    // 同一批请求只演一次，普通卡顿不连发。剧情规定的卡帧由导演单独触发。
    if (!open || !room()) return;
    if (room() === 'scare' && performance.now() - scaredAt >= SCARE_GAP) {
      await wait(STARE - STALL);
      if (open && room() === 'scare') {
        stalledAt = performance.now();
        await scare(t0);
      }
    } else if (performance.now() - stalledAt >= STALL_GAP) {
      stalledAt = performance.now();
      await stall(1800);
    }
  }

  // 包住一次等模型的请求。画面收拾干净以后才交回结果
  async function cover(request) {
    open++;
    running ??= run().finally(() => { running = null; });
    const mine = running;
    try { return await request; } finally {
      open--;
      if (!open) await mine;
    }
  }

  WW.lag = { cover };
})(window.WW);
