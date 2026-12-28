// G0 诊断专用，只通过 Playwright 注入隔离页。坐标为骨骼原点，单位米。
(() => {
  const now = () => performance.now();
  const g = window.g0 = { rows: [], events: [], draws: [], rolls: [], landings: [], pictures: [] };
  function device(renderer) {
    const gl = renderer.getContext(), gpu = gl.getExtension('WEBGL_debug_renderer_info');
    return {width: innerWidth, height: innerHeight, dpr: devicePixelRatio, buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      renderer: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL)};
  }
  const bones = rig => {
    rig.root.updateMatrixWorld(true);
    return Object.fromEntries(rig.ch.bones.map(b => [b.name, b.matrixWorld.elements.slice(12, 15)]));
  };
  g.roll = () => {
    const v = g.replay ? g.replay[g.rolls.length] : Math.random();
    if (!Number.isFinite(v) || v < 0 || v >= 1) throw Error('缺少 314 原始落点抽样');
    g.rolls.push(v);
    return v;
  };
  g.land = ({floor, x, y, z}, lastRelocationTag) =>
    g.landings.push({frame: g.frame, floor, x, y, z, lastRelocationTag});

  // 门外按真实墙钟运行。记录点击、服务端节点、实际 draw 调用和调度的声音。
  g.event = (type, data) => g.events.push({type, ms: now(), frame: g.frame, ...data});
  g.draw = (rig, light, rush, loom, clock, renderer) => {
    g.device ??= device(renderer);
    g.draws.push({ms: now(), frame: g.frame, clock, action: rig.poseId, light, rush, loom, bones: bones(rig)});
    if (light > .12 && !g.pictures.length) g.pictures.push({frame: g.frame, png: renderer.domElement.toDataURL()});
  };
  g.outside = () => {
    g.frame = 0;
    document.addEventListener('click', e => {
      if (e.target.closest('.bo-re')) g.event('reenter', {trusted: e.isTrusted});
    }, true);
    WW.bus.on('story:sync', s => g.event('sync', {node: s.node, grace: s.grace, n: s.kick.times, away: s.away}));
    const sfx = WW.audio.sfx;
    WW.audio.sfx = function(name, opts) {
      if (['corridor_iron_knock', 'pound_heavy', 'kick_shriek'].includes(name))
        g.event('sfx', {name, n: WW.story.current.kick.times, scheduledMs: now() + 1000 * (opts?.delay || 0)});
      return sfx.apply(this, arguments);
    };
    requestAnimationFrame(function tick(rafMs) {
      const s = WW.story?.current;
      g.rows.push({frame: ++g.frame, rafMs, observedMs: now(), node: s?.node, n: s?.kick?.times,
        away: s?.away, outside: !!document.querySelector('#outside'), faceCanvas: !!document.querySelector('#outside canvas')});
      requestAnimationFrame(tick);
    });
  };

  // 预热和重放共享 stepSimulation 时基。默认只画动作和判定切换帧。
  g.run = async ({hz, name, rolls, paced}) => {
    const {state, monsterRig: rig, stepSimulation, renderFrame, renderer, backstageSystem} = g.tower;
    const l = tongzilouLab;
    g.device = device(renderer);
    g.replay = rolls;
    g.frame = 0;
    l.submitKeypadCode(l.getState().keypadCode);
    const warm = {px: -14, py: 0, pz: 0, floor: 1, yaw: -Math.PI / 2, pitch: 0, zone: 'corridor'};
    Object.assign(state, warm);
    g.warm = {start: warm, times: []};
    for (let i = 1; i <= 7 * hz; i++) {
      stepSimulation(1 / hz, i / hz, {live: true, yaw: warm.yaw});
      g.warm.times.push([i / hz, now()]);
    }
    const preset = {stairs: 'stair_east', room314: 'easter_0314', door: 'true_target'}[name];
    l.applyPreset(preset);
    const yaw = state.yaw;
    if (name !== 'room314') {
      const x = name === 'stairs' ? 10 : state.px > 0 ? -16 : 16;
      l.setWraith({x, y: state.py, z: 0, floor: state.floor, mode: 'chase', active: true,
        onStairs: false, stunTimer: 0, losDuration: 0, yaw: x < state.px ? Math.PI / 2 : -Math.PI / 2});
    }
    const monster = () => {
      const {x, y, z, floor, yaw, mode, onStairs, active} = state.monster;
      return {x, y, z, floor, yaw, mode, onStairs, active};
    };
    const player = () => {
      const {px: x, py: y, pz: z, floor, yaw, pitch, zone} = state;
      return {x, y, z, floor, yaw, pitch, zone};
    };
    g.start = {preset, player: player(), monster: monster(), lamps: l.lampStates()};
    const plan = {
      stairs: [[1.85, {forceFwd: true, forceSprint: true}], [1.12, {forceFwd: true, forceSprint: true, yaw: Math.PI}],
        [2.7, {forceFwd: true, forceSprint: true, yaw: Math.PI / 2}], [5, {yaw: -Math.PI / 2}]],
      room314: [[1, {forceFwd: true}], [.5, {}], [1, {forceBack: true}], [.5, {}]],
      door: [[.3, {}], [.5, {hold: true}], [.4, {}], [1.25, {hold: true}], [.3, {}]]
    }[name];
    const raf = () => new Promise(requestAnimationFrame);
    let lastRaf = -Infinity, lastLog = l.foley.eventLog.at(-1), prevKey;
    for (const [duration, command] of plan) {
      const {hold = false, ...input} = {live: true, yaw, ...command};
      for (let i = 0; i < Math.round(duration * hz); i++) {
        let rafMs = null, submitMs = null;
        if (paced) {
          do { rafMs = await raf(); } while (rafMs - lastRaf < 1000 / hz - 1);
          lastRaf = rafMs;
        }
        const frame = ++g.frame, simTime = 7 + frame / hz, updateMs = now();
        l.setHoldInteract(hold);
        stepSimulation(1 / hz, simTime, input);
        // 真门的本地判定接在 Promise 后，等同一帧的微任务落定。
        await Promise.resolve();
        const steppedMs = now();
        const log = l.foley.eventLog, rt = backstageSystem.rt;
        const key = [state.zone, state.floor, state.monster.onStairs, state.monster.mode, state.sheltered314,
          rig.root.visible && rig.poseId, rt.trueDoorPushing, rt.entrySlammed, state.seized].join('/');
        if (paced || key !== prevKey) {
          if (!paced) rafMs = await raf();
          renderFrame();
          submitMs = now();
          if (!paced) g.pictures.push({frame, png: renderer.domElement.toDataURL()});
        }
        prevKey = key;
        const foley = log.slice(log.indexOf(lastLog) + 1).map(e => ({name: e.key, gain: e.gain, seconds: e.t}));
        lastLog = log.at(-1);
        g.rows.push({frame, simTime, rafMs, updateMs, steppedMs, submitMs, input: {...input, hold},
          player: player(), monster: monster(), action: rig.root.visible ? rig.poseId : null, visible: rig.root.visible,
          root: rig.root.position.toArray(), bones: rig.root.visible ? bones(rig) : null,
          lamps: l.lampStates().map(lamp => lamp.intensity), safe: !!state.sheltered314,
          pushing: rt.trueDoorPushing, pushed: rt.trueDoorPushProgress, slammed: rt.entrySlammed,
          caught: !!state.seized, ending: state.endingTriggered, foley});
        if (state.seized || state.endingTriggered) return;
      }
    }
  };
})();
