// 只在 Playwright 截获的筒子楼页面执行。模拟输入和时钟与真实 rAF / Web Audio 时钟分开保存。
async ({hz, wait, direction, render, distance, retreat=false}) => {
  const lab = window.tongzilouLab;
  const {state, renderer, renderFrame, monsterRig, herFace} = window.chaseProbe;
  await lab.whenAssetsReady();
  await herFace;
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const audio = lab.foley.ctx;
  if (audio.state !== 'running') throw Error('音频未解锁');

  const frames = [], events = [], warmup = [], raf = [];
  const start = performance.now();
  const now = () => performance.now() - start;
  let tick = 0, simTime = 0, frame = -1, rafId;
  const observe = stamp => {
    raf.push(stamp - start);
    rafId = requestAnimationFrame(observe);
  };
  const event = (type, data={}) => events.push({
    type, frame, simTime, raf: raf.length - 1, wallMs: now(), ...data
  });
  window.chaseSound = (key, audioStart, gain) =>
    event('sampleScheduled', {key, audioStart, gain, audioNow: audio.currentTime});
  window.chaseCloseup = rig => event('faceDraw', chasePose(rig));
  const modal = document.getElementById('ending-modal');
  const changes = new MutationObserver(records => {
    for (const record of records) {
      if (record.target.id === 'grabbed' && [...record.removedNodes].some(n => n.tagName === 'CANVAS'))
        event('black');
      if (record.target === modal && modal.classList.contains('open')) event('deathPage');
    }
  });
  changes.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']});

  // 以 1/60 秒为整刻。setPose 自带的一次更新也须经过同一计时器。
  const advance = (dt, input) => {
    tick += Math.round(dt * 60);
    simTime = tick / 60;
    const updateMs = now();
    window.chaseProbe.stepSimulation(dt, simTime, input);
    if (frame < 0) warmup.push({simTime, updateMs});
    return updateMs;
  };
  window.chasePlace = () => advance(1/60, {});
  const place = (floor, x, yaw) => lab.setPose({
    floor, x, y:(floor-1)*3.2, z:0, yaw, pitch:0, zone:'corridor'
  });
  const yaw = -direction * Math.PI/2;
  lab.submitKeypadCode(lab.getState().keypadCode);
  place(1, -14, -Math.PI/2);
  for (let i=0; i<420; ++i) advance(1/60, {live:true, yaw:-Math.PI/2});
  lab.applyPreset('monster_chase');
  const x = wait === null ? 0 : -(1.25 - (retreat ? .75 : 0)) * direction;
  place(4, x, yaw);
  lab.setWraith({x:x+distance*direction, z:0, y:9.6, floor:4, yaw, mode:'chase',
    active:true, stunTimer:0, losDuration:0, onStairs:false});
  const setup = {pos:lab.getState().pos, monster:lab.getState().monster,
    lamps:lab.lampStates(), simTime, yaw, heading:monsterRig.motion?.heading,
    cornerUntil:monsterRig.motion?.cornerUntil};
  const device = {
    renderer:gl.getParameter(debug.UNMASKED_RENDERER_WEBGL), dpr:devicePixelRatio,
    viewport:[innerWidth, innerHeight], buffer:[gl.drawingBufferWidth, gl.drawingBufferHeight],
    sampleRate:audio.sampleRate, timeOriginMs:performance.timeOrigin + start
  };
  const next = () => new Promise(resolve => requestAnimationFrame(resolve));
  rafId = requestAnimationFrame(observe);
  await next();
  let last;
  for (frame=0; frame<hz*6; ++frame) {
    let stamp;
    if (render) {
      do { stamp = await next(); } while (last !== undefined && stamp - last < 1000/hz - 1);
      last = stamp;
    }
    const input = wait !== null && frame >= wait ?
      {live:true, yaw:0, forceFwd:true, forceSprint:true} : {live:true, yaw, forceBack:retreat && frame<hz*.5};
    const updateMs = advance(1/hz, input);
    const m = state.monster;
    const row = {
      frame, simTime, input, updateMs, updateEndMs:now(), raf:render ? raf.length-1 : null,
      rafMs:render ? stamp-start : null, zone:state.zone, floor:state.floor,
      pos:[state.px,state.py,state.pz], yaw:state.yaw,
      monster:[m.x,m.y,m.z], monsterFloor:m.floor, speed:m.speed,
      distance:Math.hypot(m.x-state.px,m.z-state.pz), stun:m.stunTimer,
      mode:m.mode, ...chasePose(monsterRig), lamps:lab.lampStates(),
      caught:!!state.grabbed, ending:state.endingReason || null
    };
    if (render) {
      renderFrame();
      row.renderEndMs = now();
    }
    frames.push(row);
    if (state.grabbed || (state.zone === 'washroom' && state.pz <= -3.5)) break;
  }
  // 逻辑档不预绘楼道，特写第一帧可能才编译场景着色器。只调整宿主等待上限。
  const deadline = now() + (render ? 15000 : 120000);
  while (state.grabbed && !modal.classList.contains('open')) {
    if (now() > deadline) throw Error('等待死亡页超时');
    await next();
  }
  await next();
  cancelAnimationFrame(rafId);
  changes.disconnect();
  if (gl.isContextLost()) throw Error('WebGL 上下文丢失');
  return {device, setup, warmup, frames, events, raf};
}
