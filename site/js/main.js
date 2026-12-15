// 启动顺序：store → ui → 舞台 → 声音 → 导演。任何一步失败都不让整页白掉。
import { createStage } from './stage/stage.js';

const WW = (window.WW = window.WW || {});
WW.createStage = createStage;
WW.lightNow = () => { const h = new Date().getHours(); return h >= 7 && h < 17 ? 'day' : 'night'; };

async function boot() {
  await WW.ui.ready;
  WW.ui.live?.loading?.(0.3);
  const host = document.getElementById('stage-host');
  try {
    // 直播间的光跟着看的人的钟走（她和你是同一个时间）：白天是阴天下雨，其余是夜里
    const noWarm = /[?&]nowarm=1\b/i.test(location.search);
    WW.stage = await createStage(host, { lighting: WW.lightNow(), mode: 'live', realEyeUrl: './img/eye/iris_real.png', warm: !noWarm });
    WW.stage.idle?.(true);
    WW.momo?.bindStage?.(WW.stage);   // 寞寞自己的身体状态跟着舞台走（js/world/momo.js）
    if (WW.ui?.launcher?.isOpen?.()) { WW.stage._manual?.(true); WW.stage.pause?.(true); }
  } catch (e) {
    console.warn('stage failed', e);
    WW.stage = null;
  }
  WW.ui.live?.loading?.(0.8);
  try {
    WW.audio?.bindStage?.(WW.stage);
    WW.audio?.bindUI?.();
    WW.audio?.ambience?.(true);
    // 音乐条跟着歌单走
    const LABEL = { now: '寞寞的歌单', break: '休息一下' };
    let last = null;
    const show = (i, extra = {}) => { if (!i) return; last = i; WW.ui.live?.setMusic?.(Object.assign({ title: i.title, idx: (i.idx || 0) + 1, total: i.total, loop: i.loop, list: LABEL[i.list] || LABEL.now }, extra)); };
    WW.bus.on('music:track', (i) => show(i));
    WW.bus.on('music:loopmode', ({ loop }) => last && show(Object.assign({}, last, { loop })));
    WW.bus.on('music:ended', () => WW.ui.live?.setMusic?.({ ended: true }));
    WW.stage?.on?.('lightning', () => {});
  } catch (e) { console.warn('audio wiring', e); }
  if (WW.ui?.launcher?.isOpen?.() && WW.director) {
    WW.director.hold = true;
    WW.bus?.on?.('launcher:close', () => { WW.director.hold = false; });
  }
  try { await WW.director.start(); } catch (e) { console.error('director', e); }
  // 直播里的歌单：从随便哪一首开始（下播以后和余波由 climax.js 管）
  if (!WW.director?.st?.ended) WW.audio?.music?.play?.(Math.floor(Math.random() * 8), { list: 'now' });
  WW.ui.live?.loading?.(1);
  setTimeout(() => WW.ui.live?.loading?.(false), 250);
}

boot();
