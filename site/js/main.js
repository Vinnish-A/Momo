// 启动顺序：store → ui → 舞台 → 声音 → 导演。任何一步失败都不让整页白掉。
import { createStage } from './stage/stage.js';

const WW = (window.WW = window.WW || {});
WW.createStage = createStage;

async function boot() {
  await WW.ui.ready;
  WW.ui.live?.loading?.(0.3);
  const host = document.getElementById('stage-host');
  try {
    // 天色跟着剧情走（js/sky.js）
    const noWarm = /[?&]nowarm=1\b/i.test(location.search);
    WW.stage = await createStage(host, { lighting: WW.lightNow(), mode: 'live', realEyeUrl: './img/eye/iris_real.png', warm: !noWarm });
    WW.stage.idle?.(true);
    WW.momo?.bindStage?.(WW.stage);   // 寞寞自己的身体状态跟着舞台走（js/world/momo.js）
    if (WW.ui?.launcher?.isOpen?.() || WW.desktop?.browsing) { WW.stage._manual?.(true); WW.stage.pause?.(true); }
  } catch (e) {
    console.error('stage failed', e);
    WW.stage = null;
  }
  WW.ui.live?.loading?.(0.8);
  try {
    WW.audio?.bindStage?.(WW.stage);
    WW.audio?.bindUI?.();
    for (const key of ['music', 'rain']) WW.bus.emit('player:' + key, { on: WW.ui.live.sound(key) });   // 上次关掉的还是关着
    WW.audio?.ambience?.(true);
    // 音乐条跟着歌单走
    const LABEL = { now: '寞寞的歌单', break: '休息一下' };
    let last = null;
    const show = (i, extra = {}) => { if (!i) return; last = i; WW.ui.live?.setMusic?.(Object.assign({ title: i.title, idx: (i.idx || 0) + 1, total: i.total, loop: i.loop, list: LABEL[i.list] || LABEL.now }, extra)); };
    WW.bus.on('music:track', (i) => show(i));
    WW.bus.on('music:loopmode', ({ loop }) => last && show(Object.assign({}, last, { loop })));
    WW.bus.on('music:ended', () => WW.ui.live?.setMusic?.({ ended: true }));
    WW.stage?.on?.('lightning', () => {});
  } catch (e) { console.error('audio wiring', e); }
  if (WW.desktop) await WW.desktop.firstWatch;
  try { await WW.director.start(); } catch (e) { console.error('director', e); }
  if (WW.stage) { WW.sky.bind(); await WW.sky.place(); }
  // 直播里的歌单：从随便哪一首开始（下播以后和余波由 climax.js 管）
  if (!WW.director?.st?.ended) WW.audio?.music?.play?.(Math.floor(Math.random() * 8), { list: 'now' });
  WW.ui.live?.loading?.(1);
  setTimeout(() => WW.ui.live?.loading?.(false), 250);
}

boot();
