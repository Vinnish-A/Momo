// 筒子楼的追逐调度：追、跟丢、搜、守、截，和跟丢以后的几下惊吓。
// 速度、碰撞和抓人仍在 tongzilou.html 里；这里决定她知不知道玩家在哪、往哪去、什么时候吓人。
import { doorHand, doorHandId, stairHair, stairHairId, watcher, watcherId } from '/motions/motions/tower-scares.js';

const LANDING = 19.3;
const between = (a, b) => a + Math.random() * (b - a);

// 走楼梯：北侧半跑上，南侧半跑下，转角平台在 |x|≥22.6。
export function stairStep(m, goalFloor, east) {
  const d = east ? 1 : -1, up = goalFloor > m.floor, ax = Math.abs(m.x);
  const near = up ? -1.25 : 1.25;             // 离开这一层的那一跑
  if (ax < 18.6) return { x: d * LANDING, z: Math.abs(m.z) > 1.3 ? 0 : m.z };
  const s = Math.sign(m.x);
  if (ax < 20) return Math.abs(m.z - near) > .25 ? { x: s * LANDING, z: near } : { x: s * 23.4, z: near };
  if (ax >= 22.7) return Math.abs(m.z + near) > .25 ? { x: s * 23.4, z: -near } : { x: s * LANDING, z: -near };
  // 已经在某一跑上：顺着要去的方向走完
  return m.z * near > 0 ? { x: s * 23.4, z: near } : { x: s * LANDING, z: -near };
}

// 同一层也可能正停在半跑上：先走完或退回这一层，再按平地走。平地上返回 null。
export function climb(m, goalFloor, east, floorHeight) {
  if (m.floor !== goalFloor) return stairStep(m, goalFloor, east);
  const off = m.y - (goalFloor - 1) * floorHeight;
  return Math.abs(off) < .12 ? null : stairStep(m, goalFloor + (off > 0 ? -1 : 1), east);
}

export function towerHunt(THREE, deps) {
  const { WW, state, scene, voiceLights, roomsList, clothes, floorGroups, floorHeight, corridorPaper, deadHand, wraith,
    monsterRig, audio, pan, pose, playerForward } = deps;
  const m = state.monster;
  const h = { quest: 'guard', goal: null, unseen: 0, lostFor: 0, quiet: 0, stalkAt: 45, linger: 0,
    flankCooldown: 0, scareGap: 32, seenAt: null, travel: 0, water: -1 };
  const events = [];
  const log = name => { events.push(name); WW.bus?.emit?.('tower:' + name, {}); };

  // ---------------------------------------------------------------- 每层的脾气
  function dressFloors() {
    for (const l of voiceLights) {
      const corridor = l.zoneKind === 'corridor';
      l.dead = corridor && !l.brokenFlicker && (l.floor === 6 || (l.floor === 4 && Math.abs(l.x) < 6));
      l.brief = corridor && !l.brokenFlicker && l.floor === 4 && !l.dead;
    }
    hair.floor = 2 + (state.seed >>> 3) % 4; hair.side = (state.seed >>> 6) & 1 ? 1 : -1;
    hair.done = false; hair.t = null;
    hair.rig.root.position.set(hair.side * 20.7, (hair.floor - 1) * floorHeight + 3.24, .33);
    hair.rig.root.visible = true; hair.rig.update(0);
  }
  function water() {
    const on = state.floor === 5 && !state.endingTriggered && state.zone !== 'target_room';
    const g = on ? Math.round(Math.max(.1, .5 - Math.hypot(state.px, state.pz + 3.4) * .024) * 20) / 20 : 0;
    if (g === h.water) return;
    if (h.water > 0 || g > 0) audio.setLoopGain('rain_window', g, on ? pan(0, -3.4) : 0, .5);
    h.water = g;
  }

  // ---------------------------------------------------------------- 她看不看得见
  const flat = () => Math.hypot(m.x - state.px, m.z - state.pz);
  function sees() {
    const dy = Math.abs(m.y - state.py), d = flat();
    if (state.zone === 'easter_0314' || dy > 1.9) return false;
    if (d < 2.2) return true;
    const ps = Math.abs(state.px) > 17.8, ms = Math.abs(m.x) > 17.8;
    if (ps && ms) return state.px * m.x > 0 && d < 7;
    if (dy > 1.1) return false;
    const washP = state.pz < -1.6, washM = m.z < -1.6;
    if (washP || washM) return washP && washM;
    if (Math.abs(state.pz) > 1.6 || Math.abs(m.z) > 1.6) return false;   // 躲进了空房间
    if (ps || ms) return d < 12;
    return d < (state.floor === 2 ? 16 : 26);   // 二楼的衬衫挡掉一些视线
  }
  const lit = () => voiceLights.some(l => l.intensity > 1 && Math.abs(l.y - state.py - 2.2) < 1.9 && Math.hypot(l.x - state.px, l.z - state.pz) < 7);
  function spots() {
    if (!sees()) return false;
    const d = flat();
    // 他站着不动、灯又灭着：不走到跟前就看不见
    if (state.measuredSpeed < .3 && !lit()) return d < 2.6;
    if (d < 4.5) return true;
    const facing = (Math.sin(m.yaw) * (state.px - m.x) + Math.cos(m.yaw) * (state.pz - m.z)) / d;
    return d < 17.5 && facing > -.1;
  }

  function mark() {   // 她进不了空房间，只会找到门口
    const wash = state.zone === 'washroom', z = Math.abs(state.pz) > 1.6 && !wash ? Math.sign(state.pz) * 1.1 : state.pz;
    const deep = state.floor === 1 && state.zone !== 'corridor' && state.zone !== 'stair' && !wash;
    const stairs = Math.abs(state.px) > 18.6;   // 人在楼梯上就记到楼梯口，她站不到台阶中间去
    h.goal = stairs ? { x: Math.sign(state.px) * 19, z: 0, floor: state.floor }
      : { x: deep ? 0 : state.px, z: deep ? .8 : z, floor: state.floor };
  }
  function lose() {
    m.mode = 'lost'; m.speed = 0; m.losDuration = 0; h.lostFor = between(3.4, 5); h.quiet = 0;
    h.stalkAt = between(34, 50); h.scareGap = Math.min(h.scareGap, 4);
    audio.stopGhostSteps();
    audio.setLoopGain('rain_stairwell_loop', .05, 0, .25);
    log('lost');
  }
  function resumeRain() { audio.setLoopGain('rain_stairwell_loop', state.zone === 'easter_0314' ? .12 : .26, 0, 1.2); }
  function seek(quest) {
    m.mode = 'search'; h.quest = quest; h.linger = 0;
    resumeRain();
    log(quest);
  }

  // 在追：看不见超过三秒多就跟丢。跑得近，她听得见，丢得慢。
  function chasing(dt, dist) {
    h.quiet = 0;
    if (sees()) { h.unseen = 0; mark(); return; }
    if (h.unseen < 1.6) mark();
    h.unseen += dt * (state.measuredSpeed > 2.3 && dist < 8 ? .6 : 1);
    if (h.unseen > 3.4 && dist > 4) lose();
  }
  // 巨响和推错门：她知道声音在哪，多追一会儿
  function hear(patience = 4) { h.unseen = -patience; mark(); if (staging) endStage(false); resumeRain(); }

  // 不在追时每帧的去处；返回 {x,z,floor,rush}
  function searching(dt, dist) {
    const tr = state.trueTargetRoom;
    h.quiet += dt;
    if (h.quest === 'guard' && h.quiet > h.stalkAt && state.zone !== 'easter_0314') {
      h.goal = { x: state.px * .4, z: 0, floor: state.floor };
      h.quiet = 0; h.stalkAt = between(34, 50);
      seek('stalk');
    }
    if (h.quest !== 'guard' && h.goal) {
      const there = m.floor === h.goal.floor && Math.hypot(m.x - h.goal.x, m.z - h.goal.z) < .7;
      if (there) {
        h.linger += dt;
        if (h.linger > 2.6) seek('guard');
        return { ...h.goal, wait: true };
      }
      return { ...h.goal, rush: m.floor !== state.floor && dist > 9 };
    }
    if (m.floor !== tr.floor) return { x: tr.x, z: 0, floor: tr.floor, rush: m.floor !== state.floor && dist > 9 };
    const lo = Math.max(-15.8, tr.x - 9.5), hi = Math.min(15.8, tr.x + 9.5);
    if (m.x > hi) m.patrolDir = -1;
    if (m.x < lo) m.patrolDir = 1;
    return { x: m.x + m.patrolDir * 4, z: 0, floor: tr.floor, patrol: true };
  }

  // 截：老走同一部楼梯，她就从走廊另一头出来
  function intercept(dt) {
    h.flankCooldown = Math.max(0, h.flankCooldown - dt);
    const ai = state.directorAi;
    if (ai.flankInterceptTimer <= 0 || h.flankCooldown > 0 || state.zone !== 'corridor') return;
    const side = Math.sign(state.px);
    if (Math.abs(state.px) < 14.5 || sees() || Math.hypot(flat(), (m.y - state.py) * 1.4) < 10) return;
    m.x = -side * 18.9; m.z = 0; m.floor = state.floor; m.y = (m.floor - 1) * floorHeight;
    m.yaw = side * Math.PI / 2; m.speed = 0; m.stunTimer = .8;
    mark(); seek('intercept');
    h.flankCooldown = 45; ai.flankInterceptTimer = 0; ai.sameStairCount = 0;
    audio.playSample('metal_door_creak_heavy', { gain: .5, pan: pan(m.x, 0), wet: .7 });
  }

  // 她走到哪，头顶的灯就亮到哪
  function lamps() {
    if (!m.active || m.speed < .1) return;
    for (const l of voiceLights) {
      if (l.onTimer > 0 || l.pendingTimer >= 0) continue;
      const near = l.zoneKind === 'stair' ? Math.hypot(l.x - m.x, l.z - m.z) < 3 && Math.abs(l.y - m.y - 2) < 1.9
        : l.floor === m.floor && Math.hypot(l.x - m.x, l.z - m.z) < 1.5;
      if (near) l.pendingTimer = .02;
    }
  }
  // 一口气全灭，这段时间里出多大声也不亮
  function dark(seconds) {
    state.lampLock = Math.max(state.lampLock, seconds);
    for (const l of voiceLights) if (l.floor === state.floor) { l.onTimer = 0; l.pendingTimer = -1; l.spark = 0; }
    audio.playRelayClick(2);
  }

  // ---------------------------------------------------------------- 回头杀，每局一次
  // 玩家头顶那盏灯：黑了两拍，亮起来时她的脸已经在底下
  const face = new THREE.SpotLight(0xffc284, 0, 7, .62, .6, 1.2);
  scene.add(face, face.target);
  let faceLeft = 0;
  function overFace(dt, now) {
    if (faceLeft <= 0) return;
    faceLeft -= dt;
    face.position.set(state.px, state.py + 2.5, state.pz);
    face.target.position.set(m.x, m.y + 1.45, m.z);
    face.intensity = faceLeft <= 0 ? 0 : Math.sin(now * 31) * Math.cos(now * 47) < -.45 ? 3 : 26;
  }
  let staging = null, looked = false;
  function endStage(done) {
    const s = staging; staging = null;
    if (!s) return;
    scene.fog.density = .068; state.lampLock = 0;
    if (done) looked = true;
    monsterRig.freezeStareTimer = 0;
  }
  function stage(dt, now) {
    if (state.zone === 'corridor' && state.measuredSpeed > 1 && state.lookBackBlend < .1) {
      const vx = playerForward().x;
      if (Math.abs(vx) > .6 && !staging) h.travel = Math.sign(vx);
    }
    const v = playerForward(), back = h.travel && v.x * h.travel < -.6, front = h.travel && v.x * h.travel > .6;
    if (!staging) {
      if (looked || !back || state.zone !== 'corridor' || !m.active || m.vanishing || !['lost', 'search'].includes(m.mode)) return false;
      if (sees() || Math.hypot(flat(), (m.y - state.py) * 1.4) < 9) return false;
      // 她得站在一盏能亮的灯正下方；前面还要留得出跑的地方
      const lamp = voiceLights.find(l => l.floor === state.floor && l.zoneKind === 'corridor' && !l.dead &&
        (state.px - l.x) * h.travel > 8.5 && (state.px - l.x) * h.travel < 17);
      if (!lamp || 17.4 - state.px * h.travel < 6) return false;
      staging = { phase: 'far', t: 0, x: lamp.x + h.travel * .35, lamp, dir: h.travel, floor: state.floor };
      Object.assign(m, { x: staging.x, z: 0, floor: state.floor, y: (state.floor - 1) * floorHeight, speed: 0, mode: 'search', onStairs: false });
      m.yaw = staging.dir * Math.PI / 2;
      monsterRig.blinkCooldown = 0; monsterRig.initialized = false;
      audio.stopGhostSteps();
      log('lookback-far');
    }
    const s = staging; s.t += dt;
    if (state.floor !== s.floor || state.zone !== 'corridor' || state.px * s.dir > 13.5 || s.t > 24 ||
        (s.phase !== 'far' && Math.abs(state.px - s.x) < 6)) {
      // 没再回头：她就从刚才站的地方接着搜
      endStage(false); looked = true; mark(); seek('investigate');
      return false;
    }
    monsterRig.root.visible = s.phase === 'far';
    if (s.phase === 'far') {
      s.lamp.pendingTimer = -1; s.lamp.onTimer = .3;
      scene.fog.density = .028;   // 看得清站着个人
      monsterRig.root.position.set(m.x, m.y, m.z); monsterRig.root.rotation.y = m.yaw;
      pose(m, dt, now, flat());
      if (front && s.t > .25) { s.phase = 'gone'; s.t = 0; scene.fog.density = .068; dark(1.6); }
    } else if (s.phase === 'gone') {
      if (back && s.t > .7) { dark(9); s.phase = 'empty'; s.t = 0; log('lookback-empty'); }
    } else if (front && s.t > .22) {
      endStage(true); state.lampLock = 0;
      Object.assign(m, { x: state.px + s.dir * 1.75, z: 0, mode: 'chase', losDuration: 0, stunTimer: 2.1, screamPoseTimer: 2.1, premonitionTimer: 1.5 });
      m.yaw = -s.dir * Math.PI / 2;
      h.unseen = -3; mark();
      dark(2.1); faceLeft = 2.1; overFace(0, now);
      state.scareFlash = .35;
      audio.lastScreamAt = -9; audio.playGhostScream(1, 0);
      audio.playTrapDoorSlam();
      resumeRain();
      log('lookback-front');
      return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- 安静里的惊吓
  const hair = { rig: stairHair(deadHand), floor: 3, side: 1, t: null, done: false };
  scene.add(hair.rig.root);
  const figure = wraith(); figure.root.visible = false; scene.add(figure.root);
  const hand = doorHand(corridorPaper, deadHand); hand.root.visible = false; scene.add(hand.root);

  const foot = document.createElement('canvas'); foot.width = 64; foot.height = 128;
  { const g = foot.getContext('2d'); g.fillStyle = '#fff';
    const oval = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
    oval(31, 96, 13, 18); oval(37, 66, 8, 26); oval(31, 42, 18, 17);
    [[14, 16, 7], [27, 12, 5], [37, 14, 5], [45, 19, 4], [51, 26, 4]].forEach(([x, y, r]) => oval(x, y, r, r * 1.25)); }
  const footMap = new THREE.CanvasTexture(foot);
  const prints = Array.from({ length: 26 }, (_, i) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.115, .24),
      new THREE.MeshStandardMaterial({ color: 0x05080a, roughness: .04, metalness: .55, alphaMap: footMap, transparent: true, opacity: .86, depthWrite: false }));
    p.rotation.set(-Math.PI / 2, 0, 0); if (i % 2) p.scale.x = -1;
    p.visible = false; scene.add(p); return p;
  });
  let printsLeft = 0;
  function trail(fromX, toX) {
    const dir = Math.sign(toX - fromX) || 1, y = (state.floor - 1) * floorHeight + .009;
    const side = state.pz > 0 ? -1 : 1, n = Math.min(prints.length, Math.floor(Math.abs(toX - fromX) / .44));
    prints.forEach((p, i) => {
      p.visible = i < n; if (!p.visible) return;
      // 一脚实一脚拖；到玩家身边时贴着他绕过去
      const x = fromX + dir * i * .44, beside = Math.exp(-(((x - state.px) / 1.3) ** 2));
      p.position.set(x, y, (state.pz + side * .5) * beside + (i % 2 ? .11 : -.11));
      p.rotation.z = -dir * Math.PI / 2 + (i % 2 ? .16 : -.05);
      p.material.opacity = .86;
    });
    printsLeft = 26;
  }

  let act = null;
  const played = new Set();
  const facingX = () => playerForward().x;
  function pickWatcher() {
    const f = facingX(); if (Math.abs(f) < .75) return null;
    const c = clothes.find(c => c.floor === state.floor && Math.abs(c.x) < 15 &&
      (c.x - state.px) * Math.sign(f) > 6.5 && Math.abs(c.x - state.px) < 12.5);
    if (!c) return null;
    const dir = Math.sign(c.x - state.px);
    figure.root.position.set(c.x + dir * .42, (state.floor - 1) * floorHeight, Math.sign(c.z) * Math.min(.5, Math.abs(c.z)));
    figure.root.rotation.y = -dir * Math.PI / 2; figure.root.visible = true;
    const lamp = voiceLights.filter(l => l.floor === state.floor && l.zoneKind === 'corridor').sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0];
    return { id: 'watcher', x: c.x, t: 0, seen: 0, lamp };
  }
  function pickHand() {
    const f = facingX(); if (Math.abs(f) < .6) return null;
    const r = roomsList.find(r => r.floor === state.floor && !r.isTrueTarget && !r.isAdjacentTrueDecoy && !r.isEasterEggReserved &&
      Math.abs(r.targetDoorAngle) < .02 && Math.abs(r.doorAngle) < .02 && (r.x - state.px) * Math.sign(f) > 3 && Math.abs(r.x - state.px) < 7);
    if (!r) return null;
    r.doorPivot.parent.add(hand.root); hand.root.visible = true;
    audio.playSample('creak_real_1', { gain: .2, rate: .8, pan: pan(r.x, r.z), wet: .4 });
    return { id: 'hand', room: r, t: 0 };
  }
  function scares(dt) {
    if (printsLeft > 0) {
      printsLeft -= dt;
      for (const p of prints) if (p.visible) { p.material.opacity = Math.min(.86, printsLeft * .12); if (printsLeft <= 0) p.visible = false; }
    }
    if (act) return play(dt);
    const calm = state.zone === 'corridor' && !staging && !state.screamRuntime.firstLight && !sees() &&
      (!m.active || ['lost', 'search'].includes(m.mode)) && state.floor > 1 && !state.modalOpen;
    if (!calm) return;
    h.scareGap -= dt;
    if (h.scareGap > 0) return;
    for (const [id, pick] of [['watcher', pickWatcher], ['hand', pickHand]]) {
      if (played.has(id) || !(act = pick())) continue;
      played.add(id); log(id); h.scareGap = between(24, 38);
      return;
    }
  }
  function play(dt) {
    act.t += dt;
    if (act.id === 'watcher') {
      const d = Math.abs(act.x - state.px), look = (act.x - state.px) * facingX() > 0 && Math.abs(facingX()) > .8;
      if (look && d < 10) act.seen += dt;
      if (act.lamp) act.lamp.onTimer = Math.max(act.lamp.onTimer, .3);
      WW.action.frame('tower-scare', watcherId, () => watcher(figure, act.t, act.seen));
      if (act.seen > 2.1 || (look && d < 5.2) || act.t > 14 || state.floor !== Math.round(figure.root.position.y / floorHeight) + 1) {
        const caught = act.seen > .5;
        figure.root.visible = false; act = null; WW.action.endTrack('tower-scare');
        if (caught) {
          dark(.62);
          const past = figure.root.position.x < state.px ? 1 : -1;
          trail(figure.root.position.x, state.px + past * 2.6);
          for (const [i, delay] of [.18, .42, .62].entries())
            audio.playSample('step_barefoot_' + (i + 1), { gain: .62, delay, pos: { x: i < 2 ? .5 : .15, y: -1.4, z: [-1.6, -.2, 1.1][i] }, wet: .15 });
          audio.playSample('breath_creepy', { gain: .5, delay: .95, offset: 3, maxDur: 1.3, pos: { x: .25, y: -.05, z: .55 }, wet: .08 });
        }
      }
      return;
    }
    if (!act.pulled && act.t > 2.5) {
      act.pulled = true;
      audio.playSample('cloth_linen_rustle_1', { gain: .5, rate: .72, pan: pan(act.room.x, act.room.z), wet: .3 });
    }
    const more = WW.action.frame('tower-scare', doorHandId, () => hand.update(act.t));
    if (!more) {
      audio.playSample('door_rattle', { gain: .5, pan: pan(act.room.x, act.room.z), wet: .4 });
      hand.root.visible = false; act = null; WW.action.endTrack('tower-scare');
    }
  }
  function overhead(dt, now) {
    if (hair.done) return;
    const root = hair.rig.root;
    if (hair.t == null) {
      hair.rig.sway(now);
      const dx = root.position.x - state.px, dy = root.position.y - state.py - 1.66, dz = root.position.z - state.pz;
      const d = Math.hypot(dx, dy, dz); if (d > 4.6 || state.zone !== 'stair' || dy < -.2) return;
      const v = playerForward(), dot = (v.x * dx + v.y * dy + v.z * dz) / d;
      if (dot < (d < 2.6 ? .5 : .8)) return;
      hair.t = 0; log('hair');
      audio.playSample('cloth_linen_rustle_2', { gain: .62, rate: .8, pan: pan(root.position.x, root.position.z), wet: .35 });
      audio.playSample('croak_2', { gain: .5, delay: .3, pan: pan(root.position.x, root.position.z), wet: .5 });
    }
    hair.t += dt;
    const more = WW.action.frame('tower-stair', stairHairId, () => hair.rig.update(hair.t));
    if (!more) { hair.done = true; root.visible = false; WW.action.endTrack('tower-stair'); }
  }

  return {
    // 试玩脚本用：站好位置以后直接起一段
    force(id) { act = { watcher: pickWatcher, hand: pickHand }[id](); return !!act; },
    at: () => act && (act.room ? [act.room.x, act.room.z] : [figure.root.position.x, figure.root.position.z]),
    chasing, searching, spots, sees, hear, stage, dressFloors, events, dark,
    lostTick(dt) { h.lostFor -= dt; if (h.lostFor <= 0) seek('investigate'); },
    footGain: () => m.floor === 5 && state.floor === 5 ? .32 : 1,
    tick(dt, now) {
      if (state.endingTriggered) return;
      overFace(dt, now); water(); overhead(dt, now); scares(dt);
      if (m.active && !staging) { intercept(dt); lamps(); }
    },
    status: () => ({ quest: h.quest, goal: h.goal, unseen: h.unseen, quiet: h.quiet, staging: staging?.phase || null, act: act?.id || null, hair: { ...hair, rig: undefined }, events: events.slice() })
  };
}
