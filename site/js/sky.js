// 天色（WW.sky）：每一局都从昏黄的下午开始，跟着剧情黑到夜里，不看玩家的钟（docs/storyline/act-0 第一节）。
// 第一幕一直昏黄；第二幕从番茄钟新一轮开始一点点暗下去；关掉 868 的窗口就全黑；第三幕起都是夜里。
// 都从剧情进度里推，刷新、跳转以后自己对得上；第二幕暗到哪了记在 st.dark，开始页和刷新接着用。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const FOCUS = 1800, FROM = 300, LAST = 720;      // 第二幕在这一轮专注的第 5 到第 12 分钟
  const CLIP = 12000;                              // 868 开着的时候，窗口后面的天在这么久里黑下来
  const SEEN = ['shadow_reply', 'confirmed', 'dismissed'];
  const st = () => WW.director.st;
  const clip = { open: false, at: 0, from: 0, closed: false };

  // 桌面首页会早于导演启动，先取本槽已保存的天色，首次对齐舞台后只看实况。
  let placed=false;
  const saved=root.nengmao ? WW.store.get('st') : null;
  function dark() {
    const s = (!placed && saved && !WW.story.at && !st().visits) ? saved : st();
    if (s.stage >= 3 || s.s5 || s.ended) return 1;
    if (s.stage < 2) return 0;
    if (SEEN.includes(WW.story.current?.node) || (s.vodPlays?.d0868 && !clip.open)) return 1;
    const p = WW.director.pomo;
    const at = p?.mode === 'focus' ? FOCUS - (p.endsAt - WW.clock.wallNow) / 1000 : FROM;
    const k = Math.max(s.dark || 0, 0.95 * Math.min(1, Math.max(0, (at - FROM) / (LAST - FROM))));
    return clip.open ? Math.max(k, clip.from + (1 - clip.from) * Math.min(1, (WW.clock.gameNow() - clip.at) / CLIP)) : k;
  }

  let shown = null, busy = false, fresh = true;     // fresh：刚打开页面，剧情还没对上，直接摆过去，不慢慢走
  // 每次只挪一点点，跳得多（刚进第三幕）就分几秒走完
  async function step() {
    const S = WW.stage;
    // 换台只暂停自习室的表演。看着其他直播时，天色仍由同一个番茄钟推进。
    const offscreen=WW.desktop?.offscreen && !document.hidden && !WW.ui.live.controls.state().paused;
    if (WW.clock.minimized || !S || busy || S.buffering || (WW.ui.live.isPaused() && !offscreen) || !S.nightfall) return;
    shown ??= S.dark;
    const to = dark(), gap = to - shown;
    if (Math.abs(gap) < 0.002 && !(to === 1 && S.lighting !== 'night')) return;
    const k = gap > 0.01 && !fresh && !hidden() ? shown + 0.01 : to;
    busy = true;
    try { await S.nightfall(k); shown = k; if (st().stage === 2) st().dark = k; } finally { busy = false; }
  }
  const hidden = () => document.hidden || !!WW.ui.launcher?.isOpen?.();

  WW.sky = {
    get dark() { return dark(); },
    // 开场用：舞台建好以后、揭开之前，直接摆成现在该有的天色
    get placed() { return placed; },
    async place() { shown = dark(); await WW.stage.nightfall(shown); placed=true; },
    bind() {
      WW.bus.on('vod:open', ({ id }) => { if (id === 'd0868' && st().stage === 2 && !clip.open) Object.assign(clip, { open: true, from: shown, at: WW.clock.gameNow() }); });
      WW.bus.on('vod:close', () => { if (clip.open) { clip.open = false; shown = st().dark = 1; WW.director.save(); WW.stage.nightfall(1); } });
      const first = WW.bus.on('story:sync', () => { first?.(); setTimeout(() => { fresh = false; }, 1500); });
      setInterval(step, 100);
    },
  };
  WW.lightNow = () => (dark() < 0.5 ? 'afternoon' : 'night');
})(window);
