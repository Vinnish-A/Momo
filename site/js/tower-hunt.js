// 筒子楼的追逐调度：追（chase）、不露面（away）、摸近（stalk），和不露面时的几下惊吓。
// 她始终知道玩家在哪。速度、碰撞和抓人仍在 tongzilou.html 里；这里决定她往哪去、什么时候现身、什么时候吓人。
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
  const { WW, seize, state, scene, voiceLights, roomsList, clothes, floorGroups, floorHeight, corridorPaper, deadHand, wraith,
    monsterRig, audio, pan, ear, close, pose, doorOpen, playerForward } = deps;
  const m = state.monster;
  const h = { goal: null, unseen: 0, rest: 0, still: 0, stare: 0, waited: 0, breathed: false,
    flankCooldown: 0, scareGap: 32, travel: 0, water: -1 };
  const events = [];
  const log = name => { events.push(name); WW.bus?.emit?.('tower:' + name, {}); };

  // ---------------------------------------------------------------- 每层的脾气
  function dressFloors() {
    const broken6 = state.seed & 1 ? [-13.5, 5.5] : [-5.5, 13.5];   // 六层四盏坏两盏，好坏隔着来
    for (const l of voiceLights) {
      const corridor = l.zoneKind === 'corridor';
      l.dead = corridor && !l.brokenFlicker && ((l.floor === 6 && broken6.includes(l.x)) || (l.floor === 4 && Math.abs(l.x) < 6));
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

  // ---------------------------------------------------------------- 一楼铁门外
  // 没人替玩家拖着她：一落地就开始追。她从院子那头贴着外墙过来，走一段，停下来刮一阵墙，越来越近；
  // 到了身后先没声音，等玩家回头，那一帧才尖叫着扑。开了门跑进走廊，换成走廊里的第一次照面。
  const ARRIVE = 150, BOUT = 18;   // 走到门廊的秒数；每一段多久
  function doorstep(dt, now, shot) {
    if (!shot.shriek || (state.zone !== 'porch' && state.zone !== 'foyer')) return true;
    const w = shot.walk ||= { t: 0, foot: 0, heavy: true, bout: -1, side: state.seed & 1 ? 1 : -1 };
    w.t += dt;
    if (w.here != null) return !lunge(dt, now, w);
    if (w.t >= ARRIVE) {
      w.here = 0;
      audio.stopGhostSteps();
      audio.setLoopGain('rain_stairwell_loop', .05, 0, .25);
      w.spot = behind();
      log('doorstep');
      return true;
    }
    const left = 1 - w.t / ARRIVE, phase = w.t % BOUT;
    // 隔着外墙，听得见方向；按听感压过的距离，不然二十米外什么都没有
    const at = d => ear(state.px + w.side * d * .75, 1, state.pz + d * .66);
    const far = 1.7 + left * 9, near = 1 - left;
    if (phase > 7 && phase < 12.5) {
      w.foot -= dt;
      if (w.foot <= 0) {
        w.heavy = !w.heavy; w.foot = w.heavy ? .52 : .82;
        audio.playGhostBarefootStep(at(far), { gain: (w.heavy ? .95 : .5) * (.6 + near * .5), filterFreq: 900 + near * 3200, wet: .55 - near * .3 });
      }
    }
    if (phase > 12.5 && w.bout !== (w.bout = Math.floor(w.t / BOUT)))
      audio.playSample('nail_scratch_plaster', { gain: .7 + near * .3, offset: Math.random() * 5, maxDur: 2.6 + near * 1.8, pos: at(far), filterFreq: 1400 + near * 4500, wet: .5 - near * .25 });
    return true;
  }
  const facing = (x, z) => {
    const v = playerForward(), dx = x - state.px, dz = z - state.pz;
    return (v.x * dx + v.z * dz) / Math.max(.1, Math.hypot(v.x, v.z) * Math.hypot(dx, dz));
  };
  function behind() {
    if (state.zone === 'foyer') return { x: 0, z: Math.max(7, state.pz + 1.7) };   // 门开着，她站在门口
    const z = Math.min(10.3, Math.max(9, state.pz + 2.3));
    return z - state.pz > 1.6 || facing(0, 11) > .3 ? { x: state.px * .3, z } : { x: state.px > 0 ? -1.3 : 1.4, z: 9.6 };
  }
  // 她已经在身后。返回 true 是扑出来了
  function lunge(dt, now, w) {
    const breath = w.here < .5; w.here += dt;
    if (breath && w.here >= .5) audio.playSample('breath_creepy', { gain: .8, offset: 3, maxDur: 1.8, pos: ear(w.spot.x, 1.5, w.spot.z), wet: .1 });
    Object.assign(m, { x: w.spot.x, z: w.spot.z, y: 0, floor: 1, speed: 0, mode: 'stalk', yaw: Math.atan2(state.px - w.spot.x, state.pz - w.spot.z) });
    monsterRig.root.visible = true;
    monsterRig.root.position.set(m.x, m.y, m.z); monsterRig.root.rotation.y = m.yaw;
    pose(m, dt, now, flat());
    if (facing(m.x, m.z) < (innerWidth < innerHeight ? .95 : .82) && w.here < 9) return false;   // 等她进了画面再扑
    close();
    state.screamRuntime.firstLight = null;
    Object.assign(m, { active: true, mode: 'chase', losDuration: 0, stunTimer: 0, premonitionTimer: 1.5, screamPoseTimer: .9, vanishing: false });
    monsterRig.freezeStareTimer = .9; monsterRig.blinkCooldown = 2.4;
    h.unseen = -40;
    faceLeft = 1.4; overFace(0, now);
    state.scareFlash = .4;
    audio.lastScreamAt = -9; audio.playGhostScream(1, pan(m.x, m.z));
    audio.playTrapDoorSlam();
    resumeRain();
    if (state.zone === 'porch' && !doorOpen()) seize();   // 门没开，躲不掉了
    log('doorstep-lunge');
    return true;
  }

  // ---------------------------------------------------------------- 两人之间有没有遮挡
  const flat = () => Math.hypot(m.x - state.px, m.z - state.pz);
  function sees() {
    const dy = Math.abs(m.y - state.py), d = flat();
    if (state.zone === 'easter_0314' || dy > 1.9) return false;
    if (d < 2.2 || (state.zone === 'porch' && m.z > 6.6)) return true;
    const ps = Math.abs(state.px) > 17.8, ms = Math.abs(m.x) > 17.8;
    if (ps && ms) return state.px * m.x > 0 && d < 7;
    if (dy > 1.1) return false;
    const washP = state.pz < -1.6, washM = m.z < -1.6;
    if (washP && washM) return true;
    const inP = Math.abs(state.pz) > 1.6, inM = Math.abs(m.z) > 1.6;
    if (inP && inM) return state.pz * m.z > 0 && d < 3.2;   // 同一间空房
    if (inP || inM) {   // 一个在门里一个在走廊：只有视线正好穿过门洞才看得见
      const [ix, iz, ox, oz] = inP ? [state.px, state.pz, m.x, m.z] : [m.x, m.z, state.px, state.pz];
      const x = ix + (ox - ix) * (Math.sign(iz) * 1.5 - iz) / (oz - iz);
      if (washP || washM) return Math.abs(Math.abs(x) - 1.25) < .44;
      const r = roomAt(ix, iz); if (!r || Math.abs(x - r.x) > .44) return false;
      // 门板往屋里开，也挡视线
      const e = freeEdge(r), k = Math.sign(iz), hx = r.x - e * .46, hz = k * 1.55, a = Math.abs(r.doorAngle);
      const lx = e * .96 * Math.cos(a), lz = k * .96 * Math.sin(a), dx = ox - ix, dz = oz - iz, det = dx * lz - dz * lx;
      const t = ((hx - ix) * lz - (hz - iz) * lx) / det, u = ((hx - ix) * dz - (hz - iz) * dx) / det;
      return !(t > 0 && t < 1 && u > 0 && u < 1);
    }
    if (ps || ms) return d < 12;
    return d < (state.floor === 2 ? 16 : 26);   // 二楼的衬衫挡掉一些视线
  }
  // 离真门多近：0 远，1 到门口。越近，她歇得越短、贴得越近、越没耐心。
  function nearness() {
    const tr = state.trueTargetRoom;
    const d = Math.abs(state.floor - tr.floor) * 16 + Math.abs(state.px - tr.x) * (state.floor === tr.floor ? 1 : .3);
    return Math.max(0, Math.min(1, 1 - (d - 4) / 48));
  }
  const byDoor = (far, near) => far + (near - far) * nearness();
  // 玩家正看着她：太远、太黑的不算
  function watched() {
    const d = flat(); if (d > 15 || !(m.peek || sees())) return false;
    const v = playerForward();
    return (v.x * (m.x - state.px) + v.z * (m.z - state.pz)) / Math.max(.1, d * Math.hypot(v.x, v.z)) > .62;
  }
  function mark() {   // 楼梯上的人记到楼梯口，她站不到台阶中间去
    const stairs = Math.abs(state.px) > 18.6;
    h.goal = stairs ? { x: Math.sign(state.px) * 19, z: 0, floor: state.floor } : { x: state.px, z: state.pz, floor: state.floor };
  }
  function resumeRain() { audio.setLoopGain('rain_stairwell_loop', state.zone === 'easter_0314' ? .12 : .26, 0, 1.2); }
  // 玩家甩开了她：脚步和碎念突然全停，她先站着不动，再往真门那层回
  function hide() {
    m.mode = 'away'; m.speed = 0; m.losDuration = 0; m.peek = null; m.gaze = 0;
    h.rest = byDoor(15, 3.5); h.still = 4; h.stare = 0; h.waited = 0; h.breathed = false;
    h.scareGap = Math.min(h.scareGap, 3);
    audio.stopGhostSteps();
    audio.setLoopGain('rain_stairwell_loop', .05, 0, .25);
    log('away');
  }
  function stalk() { m.mode = 'stalk'; h.waited = 0; h.breathed = false; resumeRain(); log('stalk'); }

  // 在追：被挡住两秒多，算甩开。hear() 会让她多追一会儿
  function chasing(dt, dist) {
    if (sees()) { h.unseen = 0; return; }
    h.unseen += dt;
    if (h.unseen > 2.2 && dist > 4) hide();
  }
  function hear(patience = 4) {
    h.unseen = -patience; h.stare = 0; h.waited = 0; m.peek = null; m.gaze = 0;
    if (staging) endStage(false);
    resumeRain();
  }

  // 没在追的时候，这一帧她要不要现身。被看着就站定不动，看够了才扑出来；没被看着就接着摸近。
  function reveals(dt) {
    if (state.zone === 'easter_0314') return false;
    h.watched = watched();
    if (h.watched) {
      if (!m.peek || h.waited > 2.7) h.stare += dt;   // 探头时等脸露出来再算
      m.gaze = Math.min(1, h.stare / byDoor(1.5, .6) + .001);
      m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
      if (h.stare > byDoor(1.5, .6) || flat() < 2.6) return burst();
    } else { m.gaze = 0; if (m.mode === 'away' && sees() && flat() < 3.2) return true; }
    if (m.mode !== 'stalk' || !h.arrived) return false;
    // 停在几米外了：先让玩家听见一口气，再现身
    const patience = byDoor(5, 1.8) + (m.peek ? 2.6 : 0);
    h.waited += dt;
    if (!h.breathed && h.waited > patience - 1.2) {
      h.breathed = true;
      audio.playSample('breath_creepy', { gain: .55, offset: 3, maxDur: 1.2, pan: pan(m.x, m.z), wet: .2 });
    }
    return h.waited > patience && burst();
  }
  // 探着头现身：尖叫那一帧她已经堵在门口正中
  function burst() {
    if (m.peek) Object.assign(m, m.peek.door);
    return true;
  }

  // 探头的位置：从玩家的眼睛过墙角拉一条线，她的脸正好卡在线上，露半张。
  // side 是墙洞在她的哪一边，hand 是她扒着的墙边
  const freeEdge = r => Math.sign(r.doorPivot.parent.localToWorld(new THREE.Vector3(1, 0, 0)).x - r.x);
  function peekSpot() {
    const px = state.px, pz = state.pz;
    let cx, cz, x, z, along, door, out = 0;
    if (state.zone === 'washroom' || state.zone === 'open_room') {
      const wash = state.zone === 'washroom', r = !wash && roomAt(px, pz); if (!wash && !r) return null;
      const s = Math.sign(pz), dx = wash ? (m.x < 0 ? -1.25 : 1.25) : r.x;
      const e = wash ? Math.sign(dx) : freeEdge(r);   // 门板往里开，没门板挡着的那一边
      cx = dx + e * .5; cz = s * 1.48; z = s * 1.12;
      if (Math.abs(pz) < 2) return null;
      x = cx + (cx - px) * (z - cz) / (cz - pz) + e * .2; along = 'x'; out = e; door = { x: wash ? dx : dx + e * .2, z: s * 1.2 };
    } else if (state.zone === 'corridor' && Math.abs(m.x) > 17.8 && flat() > 3.5 && flat() < 15) {
      const d = Math.sign(m.x), e = Math.sign(m.z) || 1;
      cx = d * 18.17; cz = e * 1.55; x = d * 18.5;
      z = cz + (cz - pz) * (x - cx) / (cx - px) + e * .2; along = 'z'; door = { x: d * 18.3, z: 0 };
    } else return null;
    const yaw = Math.atan2(px - x, pz - z), left = [Math.cos(yaw), -Math.sin(yaw)];
    const open = along === 'x' ? (cx - x) * left[0] : (cz - z) * left[1];
    return { x, z, door, out, side: Math.sign(open) || 1, hand: { x: cx + out * .07, y: (m.floor - 1) * floorHeight + 1.22, z: cz } };
  }

  // 不在追时每帧的去处；返回 {x,z,floor,rush,wait,patrol}
  function searching(dt) {
    const tr = state.trueTargetRoom;
    if (h.watched) return { wait: true };
    h.arrived = false;
    if (m.mode === 'away') {
      if (state.zone === 'easter_0314') h.rest = byDoor(15, 3.5);
      else if (!act) h.rest -= dt;
      if (h.still > 0) { h.still -= dt; if (h.still <= 0) resumeRain(); }
      if (h.rest <= 0) stalk();
      else if (h.still > 0) return { wait: true };
      else {
        if (m.floor !== tr.floor) return { x: tr.x, z: 0, floor: tr.floor };
        const lo = Math.max(-15.8, tr.x - 9.5), hi = Math.min(15.8, tr.x + 9.5);
        if (m.x > hi) m.patrolDir = -1;
        if (m.x < lo) m.patrolDir = 1;
        return { x: m.x + m.patrolDir * 4, z: 0, floor: tr.floor, patrol: true };
      }
    }
    // 玩家躲在门里，或者她刚从楼梯上来：贴着墙角探头，不直接站出来
    const spot = m.floor === state.floor && Math.abs(m.y - (m.floor - 1) * floorHeight) < .12 && peekSpot();
    if (spot) {
      // 从门板那头过来的话，不从门洞前面走过去：趁玩家看不见，直接换到露脸的那一侧
      if (spot.out && (m.x - spot.x) * spot.out < -.3 && Math.abs(m.x - spot.door.x) < 2.6 && !sees()) m.x = spot.x + spot.out * .8;
      h.arrived = Math.hypot(m.x - spot.x, m.z - spot.z) < .25;
      if (h.arrived && !m.peek) audio.playSample('nail_scratch_plaster', { gain: .6, offset: Math.random() * 5, maxDur: 1.1, pos: ear(spot.hand.x, spot.hand.y, spot.hand.z), wet: .3 });
      m.peek = h.arrived ? spot : null;
      if (h.arrived) { Object.assign(m, { x: spot.x, z: spot.z }); m.yaw = Math.atan2(state.px - m.x, state.pz - m.z); }
      return h.arrived ? { wait: true } : { ...spot, floor: m.floor, rush: true };
    }
    m.peek = null;
    mark();
    h.arrived = m.floor === state.floor && Math.abs(m.y - state.py) < 1.9 && flat() < byDoor(7, 4);
    // 玩家到了真门那层，她从另一头的楼梯上来
    return h.arrived ? { wait: true } : { ...h.goal, rush: true, east: state.floor === tr.floor ? state.px < 0 : m.x >= 0 };
  }

  // 同一层里从她站的地方走到目标：进出水房、空房间、一楼门厅都得过门
  const roomAt = (x, z) => roomsList.find(r => r.floor === m.floor && Math.sign(r.z) === Math.sign(z) && Math.abs(x - r.x) < 1.55);
  const area = (x, z) => Math.abs(z) < 1.3 || Math.abs(x) > 17.8 ? 'hall' : Math.abs(x) < 2.2 && z < 0 ? 'wash'
    : Math.abs(x) < 2.2 && m.floor === 1 ? 'foyer' : roomAt(x, z) || 'hall';
  // 水房中间一排水池（|x|<1.14，z -4.04…-2.76）：挡在中间就从近的一头绕
  function aroundTrough(x, z) {
    const inside = t => Math.abs(m.x + (x - m.x) * t) < 1.12 && Math.abs(m.z + (z - m.z) * t + 3.4) < .62;
    let blocked = false;
    for (let t = 0; t <= 1; t += .05) blocked ||= inside(t);
    if (!blocked) return { x, z };
    const side = Math.sign(m.x + x) || 1, end = side * 1.55;
    return Math.abs(m.x - end) > .15 && Math.abs(m.z + 3.4) >= .63 ? { x: end, z: m.z } : { x: end, z: z < -3.4 ? -4.35 : -2.4 };
  }
  function walk(x, z) {
    if (m.floor === 1 && (m.z - 6.6) * (z - 6.6) < 0 && Math.abs(m.x) > .4) return { x: 0, z: 6.6 + Math.sign(m.z - 6.6) * .6 };   // 先对准铁门的门洞
    const from = area(m.x, m.z), to = area(x, z);
    if (from === to) return from === 'wash' ? aroundTrough(x, z) : { x, z };
    const here = from === 'hall' ? to : from, out = from !== 'hall';
    const door = here === 'wash' ? (m.x < 0 ? -1.25 : 1.25) : here === 'foyer' ? Math.max(-1.6, Math.min(1.6, m.x)) : here.x;
    const side = here === 'wash' ? -1 : here === 'foyer' ? 1 : Math.sign(here.z);
    if (Math.abs(m.x - door) > .3) return { x: door, z: side * (out ? 2.2 : .95) };
    return { x: door, z: side * (out ? .6 : 2.25) };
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
    stalk(); log('intercept');
    h.flankCooldown = 45; ai.flankInterceptTimer = 0; ai.sameStairCount = 0;
    audio.playSample('metal_door_creak_heavy', { gain: .5, pan: pan(m.x, 0), wet: .7 });
  }

  // 她走到哪，头顶的灯就亮到哪；摸近时没有脚步声，只有灯一盏一盏亮过来
  function lamps() {
    if (!m.active || (m.speed < .1 && !h.watched)) return;
    for (const l of voiceLights) {
      if (l.onTimer > 0 || l.pendingTimer >= 0) continue;
      const near = l.zoneKind === 'stair' ? Math.hypot(l.x - m.x, l.z - m.z) < 3 && Math.abs(l.y - m.y - 2) < 1.9
        : l.floor === m.floor && Math.hypot(l.x - m.x, l.z - m.z) < (h.watched ? 5 : 1.5);   // 盯着她的时候，近处那盏会亮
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
  let faceAt = null;      // 照的不是她，是假房间里那个人
  function overFace(dt, now) {
    if (faceLeft <= 0) { faceAt = null; return; }
    faceLeft -= dt;
    face.position.set(state.px, state.py + (faceAt ? 1.9 : 2.5), state.pz);
    if (faceAt) face.target.position.copy(faceAt); else face.target.position.set(m.x, m.y + 1.45, m.z);
    face.intensity = faceLeft <= 0 ? 0 : !faceAt && Math.sin(now * 31) * Math.cos(now * 47) < -.45 ? 3 : faceAt ? 34 : 26;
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
      if (looked || !back || state.zone !== 'corridor' || !m.active || m.vanishing || m.mode !== 'away') return false;
      if (sees() || Math.hypot(flat(), (m.y - state.py) * 1.4) < 9) return false;
      // 她得站在一盏能亮的灯正下方；前面还要留得出跑的地方
      const lamp = voiceLights.find(l => l.floor === state.floor && l.zoneKind === 'corridor' && !l.dead &&
        (state.px - l.x) * h.travel > 8.5 && (state.px - l.x) * h.travel < 17);
      if (!lamp || 17.4 - state.px * h.travel < 6) return false;
      staging = { phase: 'far', t: 0, x: lamp.x + h.travel * .35, lamp, dir: h.travel, floor: state.floor };
      Object.assign(m, { x: staging.x, z: 0, floor: state.floor, y: (state.floor - 1) * floorHeight, speed: 0, mode: 'away', onStairs: false });
      m.yaw = staging.dir * Math.PI / 2;
      monsterRig.blinkCooldown = 0; monsterRig.initialized = false;
      audio.stopGhostSteps();
      log('lookback-far');
    }
    const s = staging; s.t += dt;
    if (state.floor !== s.floor || state.zone !== 'corridor' || state.px * s.dir > 13.5 || s.t > 24 ||
        (s.phase !== 'far' && Math.abs(state.px - s.x) < 6)) {
      // 没再回头：她从刚才站的地方接着来
      endStage(false); looked = true; hide();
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
      h.unseen = -3;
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
      (!m.active || m.mode === 'away') && state.floor > 1 && !state.modalOpen;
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
    lightFace(at, seconds) { faceAt = at; faceLeft = seconds; overFace(0, 0); },
    // 试玩脚本用：站好位置以后直接起一段
    force(id) { act = { watcher: pickWatcher, hand: pickHand }[id](); return !!act; },
    at: () => act && (act.room ? [act.room.x, act.room.z] : [figure.root.position.x, figure.root.position.z]),
    chasing, searching, reveals, walk, hide, hear, stage, doorstep, dressFloors, events, dark,
    footGain: () => m.floor === 5 && state.floor === 5 ? .32 : 1,
    tick(dt, now) {
      if (state.endingTriggered) return;
      overFace(dt, now); water(); overhead(dt, now); scares(dt);
      if (m.active && !staging) { intercept(dt); lamps(); }
    },
    status: () => ({ goal: h.goal, unseen: h.unseen, rest: h.rest, stare: h.stare, watched: h.watched, waited: h.waited, near: nearness(), staging: staging?.phase || null, act: act?.id || null, hair: { ...hair, rig: undefined }, events: events.slice() })
  };
}
