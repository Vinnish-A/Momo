// 环境（WW.env）：她身边这间屋子和窗外此刻是什么样——当前场景和用的哪个模型、光、雨、台灯、可可、笔筒、敲门声。
// 只做汇总和广播，不自己演：各处原来的来源（main.js 的光照、舞台的灯和敲桌、导演的可可）照旧，这里统一读出来，
// 给寞寞自己（WW.momo）、后端的感知帧和以后的模块用同一份。变化时发 env:change {key, value, prev}。
//
// 场景与模型（docs/v5-architecture-env-action-momo.md §5）：直播间 = Motions/site/models/momo-aloof.vrm + 房间底图（Motions
// assets/momo-games/img/room）；第五幕筒子楼 = momo-wraith.vrm（追你的那个）+ momo-aloof.vrm（314 里跳舞的那个）。
// 模型地址只从 js/character-model.js 取，别处不要再写路径。
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const SCENES = {
    stream_room: { zh: '直播间（她的书桌）', model: 'host' },
    tongzilou: { zh: '第五幕 · 阴间筒子楼', model: 'wraith' },
  };
  const MODELS = {
    host: 'models/momo-aloof.vrm',
    wraith: 'models/momo-wraith.vrm',
  };

  const s = {
    scene: 'stream_room',
    lamp: 'on',            // on | out（舞台 lights）
    penHolder: 'upright',  // upright | spilled
    knock: { on: false, tier: 0, linked: false, hits: 0 },   // 第三幕：她敲桌 = 门外砸门
  };

  function set(key, value) {
    const prev = s[key];
    if (prev === value) return;
    s[key] = value;
    try { WW.bus?.emit?.('env:change', { key, value, prev }); } catch (e) { /* ignore */ }
  }

  const light = () => {
    try { return typeof WW.lightNow === 'function' ? WW.lightNow() : 'night'; } catch (e) { return 'night'; }
  };
  const lampNow = () => {
    try {
      const m = WW.stage?.lightsMode;
      return m && /out|off/.test(String(m)) ? 'out' : s.lamp;
    } catch (e) { return s.lamp; }
  };
  // 可可：开播头几分钟还有半杯热的，之后凉了；第二段起一直是凉的（导演的 liveState 是原来的来源）
  const cocoa = () => {
    try {
      const st = WW.director?.st || {};
      if (st.stage >= 2) return 'cold';
      const live = WW.director?.liveState?.() || {};
      return /凉/.test(String(live.cocoa || '')) ? 'cold' : 'warm';
    } catch (e) { return 'warm'; }
  };

  function bind() {
    const B = WW.bus;
    if (!B || bind.done) return;
    bind.done = true;
    B.on('stage:tap_knock_hit', (p) => {
      s.knock = { on: true, tier: (p && p.tier) || 1, linked: true, hits: s.knock.hits + 1 };
      if (s.knock.hits === 1) B.emit('env:change', { key: 'knock', value: s.knock });
    });
    B.on('stage:tap_knock_stop', () => { s.knock = { on: false, tier: 0, linked: false, hits: 0 }; B.emit('env:change', { key: 'knock', value: s.knock }); });
    B.on('stage:hero_pen_offscreen', () => set('penHolder', 'spilled'));
    B.on('story:beat5_completed', () => set('penHolder', 'upright'));
  }

  WW.env = {
    bind,
    set,
    scene: () => s.scene,
    sceneInfo: () => Object.assign({ id: s.scene }, SCENES[s.scene] || {}),
    model: () => MODELS[(SCENES[s.scene] || {}).model || 'host'],
    models: () => Object.assign({}, MODELS),
    snapshot: () => ({
      scene: s.scene,
      model: MODELS[(SCENES[s.scene] || {}).model || 'host'],
      light: light(),
      lamp: lampNow(),
      rain: true,           // 窗外常年下雨（设定）
      cocoa: cocoa(),
      penHolder: s.penHolder,
      knock: Object.assign({}, s.knock),
    }),
  };
  if (WW.bus) bind();
})(typeof window !== 'undefined' ? window : globalThis);
