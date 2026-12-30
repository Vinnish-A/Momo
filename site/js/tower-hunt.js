// 筒子楼的追逐调度：追（chase）、不露面（away）、摸近（stalk），和不露面时的几下惊吓。
// 碰撞和抓人在 tongzilou.html 里。听到撞门声时，先找响过的那一侧楼梯，见到人才改追人。
import { doorHand, doorHandId, stairHair, stairHairId, watcher, watcherId } from '/motions/motions/tower-scares.js';

import { canReachLanding, chooseHunt, reconsiderCover } from './tower-strategy.js';
import { huntMemory } from './tower-memory.js';
import { publicSight, publicStep, washStandZ } from './tower-space.js';
import { brakingDistance, timeToStop, stoppingDelay, stopTolerance } from './tower-pursuit.js';

// 走廊与动作预览按同一段距离计步。近起时不够她跌下再站稳。
export const chasePace=Object.freeze({search:1.05,walk:2.1,run:3.55,delay:3,stumbleDistance:7.4});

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
  const { WW, seize, state, scene, voiceLights, roomsList, wallAt, walkLimit, laneZ, lastBay, clothes, floorGroups, floorHeight, corridorPaper, deadHand, wraith,
    monsterRig, audio, pan, ear, close, pose, doorOpen, inView, playerForward,
    physics, penLure, litAt, inGallery, galleryBlocks, acoustics } = deps;
  const m = state.monster;
  const memory = huntMemory();
  let grilleSide = 0;
  const lamps5 = voiceLights.filter(l => l.floor === 5 && l.zoneKind === 'corridor');
  const playerPoint = () => ({x:state.px,z:state.pz,zone:state.zone,stamina:state.stamina});
  const lit = spot => litAt(spot.x,m.y,spot.z,5);
  let decision, nextThink = 0, lastVisible, triedGallery = false;
  const cadence = 1 / 6;
  const h = { goal: null, frameSpot:null, unseen: 0, rest: 0, still: 0, stare: 0, waited: 0, breathed: false,
    flankCooldown: 0, scareGap: 32, washCooldown: 0, entry: 0, wrongWay: 0, washChoice: null };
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
  // ---------------------------------------------------------------- 一楼铁门外
  // 从尖啸算起。留两次停步，最后一趟一直走到身后。门闩一响就交给长廊。
  const ARRIVE = 30, WAIT_BEHIND = 5;
  function doorstep(dt, now, shot) {
    if (doorOpen() || state.zone !== 'porch') return true;
    if (state.unlockPending) dt = 0;
    const w = shot.walk ||= { t: 0, foot: 0, heavy: true, side: state.seed & 1 ? 1 : -1 };
    if (w.here != null) return !lunge(dt, now, w);
    const prev = w.t;
    w.t += dt;
    if (w.t >= ARRIVE) {
      w.here = 0;
      audio.stopGhostSteps();
      audio.setLoopGain('rain_stairwell_loop', .05, 0, .25);
      w.spot = behind();
      log('doorstep');
      return true;
    }
    const near = w.t / ARRIVE, d = 10 - near * 8.5;
    const pos = ear(state.px + w.side * d * .75, 1, state.pz + d * .66);
    if (prev < 11 && w.t >= 11)
      audio.playSample('nail_scratch_plaster', { gain: .7, offset: 1, maxDur: 2.1, pos, filterFreq: 2800, wet: .4 });
    if (prev < 21 && w.t >= 21)
      audio.playSample('cloth_linen_rustle_2', { gain: .72, rate: .74, pos, wet: .24 });
    if (w.t < 5 || (w.t >= 10 && w.t < 15) || (w.t >= 20 && w.t < 24)) return true;
    w.foot -= dt;
    if (w.foot <= 0) {
      w.heavy = !w.heavy;
      w.foot = (w.heavy ? .78 : 1.12) - near * .4;
      audio.playGhostBarefootStep(pos, { gain: (w.heavy ? .95 : .5) * (.6 + near * .5), filterFreq: 900 + near * 3200, wet: .55 - near * .25 });
    }
    return true;
  }
  const facing = (x, z) => {
    const v = playerForward(), dx = x - state.px, dz = z - state.pz;
    return (v.x * dx + v.z * dz) / Math.max(.1, Math.hypot(v.x, v.z) * Math.hypot(dx, dz));
  };
  function behind() {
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
    if (state.unlockPending) return false;
    if (w.here < WAIT_BEHIND && facing(m.x, m.z) < (innerWidth < innerHeight ? .95 : .82)) return false;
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
    seize();
    log('doorstep-lunge');
    return true;
  }

  // ---------------------------------------------------------------- 两人之间有没有遮挡
  const flat = () => Math.hypot(m.x - state.px, m.z - state.pz);
  function sees() {
    const dy = Math.abs(m.y - state.py), d = flat();
    if (state.sheltered314 || dy > 1.9) return false;
    if (state.floor === 5 && m.floor === 5 && (state.zone === 'gallery' || inGallery(m.x, m.z))) {
      return dy < 1.1 && !galleryBlocks(m.x, m.z, state.px, state.pz);
    }
    if (d < 2.2 || (state.zone === 'porch' && m.z > 6.6)) return true;
    const ps = Math.abs(state.px) > 17.8, ms = Math.abs(m.x) > 17.8;
    if (ps && ms) return state.px * m.x > 0 && d < 7;
    if (dy > 1.1) return false;
    const washP = state.zone === 'washroom', washM = Math.abs(m.x) < 2.2 && m.z < -1.6;
    if (washP && washM) return true;
    const inP = Math.abs(state.pz) > wallAt(state.px) + .05, inM = Math.abs(m.z) > wallAt(m.x) + .05;
    if (inP && inM) return state.pz * m.z > 0 && d < 3.2;   // 同一间空房
    if (inP || inM) {   // 一个在门里一个在走廊：只有视线正好穿过门洞才看得见
      const [ix, iz, ox, oz] = inP ? [state.px, state.pz, m.x, m.z] : [m.x, m.z, state.px, state.pz];
      const x = ix + (ox - ix) * (Math.sign(iz) * (wallAt(ix) - .05) - iz) / (oz - iz);
      if (washP || washM) return Math.abs(Math.abs(x) - 1.25) < .44;
      const r = roomAt(ix, iz); if (!r || Math.abs(x - r.x) > .44) return false;
      // 门板往屋里开，也挡视线
      const e = freeEdge(r), k = Math.sign(iz), hx = r.x - e * .46, hz = r.z, a = Math.abs(r.doorAngle);
      const lx = e * .96 * Math.cos(a), lz = k * .96 * Math.sin(a), dx = ox - ix, dz = oz - iz, det = dx * lz - dz * lx;
      const t = ((hx - ix) * lz - (hz - iz) * lx) / det, u = ((hx - ix) * dz - (hz - iz) * dx) / det;
      return !(t > 0 && t < 1 && u > 0 && u < 1);
    }
    if (ps || ms) {
      // 从楼梯侧面看过去，门牌那排墙还挡着她，不能隔墙算作对视。
      const corner = Math.sign(ps ? state.px : m.x) * lastBay;
      const t = (corner - state.px) / (m.x - state.px);
      return d < 12 && (t <= 0 || t >= 1 || Math.abs(state.pz + t * (m.z - state.pz)) < wallAt(corner));
    }
    return d < (state.floor === 2 ? 16 : 26);   // 二楼的衬衫挡掉一些视线
  }
  // 只按楼层调整压力，防止量歇息时间、巡逻边界和现身距离推算门牌。
  function nearness() {
    return Math.max(0, 1 - Math.abs(state.floor - state.trueTargetRoom.floor) / 3);
  }
  const byFloor = (far, near) => far + (near - far) * nearness();
  // 玩家正看着她：太远、太黑的不算
  function watched(peek=m.peek) {
    const d = flat(); if (d > 15 || !(peek || sees())) return false;
    const point = peek?.hand || m;
    return inView(point.x, m.y + 1.42, point.z);
  }
  function mark() {   // 楼梯上的人记到楼梯口，她站不到台阶中间去
    const stairs = state.zone === 'stair' && Math.abs(state.px) > 18.6;
    h.goal = stairs ? { x: Math.sign(state.px) * 19, z: 0, floor: state.floor } : { x: state.px, z: state.pz, floor: state.floor };
  }
  function resumeRain() { audio.setLoopGain('rain_stairwell_loop', state.sheltered314 ? .12 : .26, 0, 1.2); }
  // 玩家甩开了她：脚步和碎念突然全停，她先站着不动，再往真门那层回
  function hide() {
    grilleSide = 0;
    clearAmbush();
    m.mode = 'away'; m.speed = 0; m.losDuration = 0;
    h.rest = byFloor(15, 3.5); h.still = 4; h.stare = 0; h.waited = 0; h.breathed = false;
    h.scareGap = Math.min(h.scareGap, 3);
    audio.stopGhostSteps();
    audio.setLoopGain('rain_stairwell_loop', .05, 0, .25);
    log('away');
  }
  function stalk() { m.mode = 'stalk'; h.waited = 0; h.breathed = false; resumeRain(); log('stalk'); }

  // 在追：被挡住两秒多，算甩开。hear() 会让她多追一会儿
  function chasing(dt, dist) {
    if (sees()) { grilleSide = 0; h.unseen = 0; return; }
    // 她到了水房前才会盯住这道门，隔着外廊或宿舍墙不能靠进门动作续追。
    if (!grilleSide && followingDoor() && dist < 10 && !inGallery(m.x, m.z) && area(m.x, m.z) === 'hall') return;
    h.unseen += dt;
    if (h.unseen > 2.2 && dist > 4) hide();
  }
  function hear(patience = 4, side = 0) {
    grilleSide = side;
    h.unseen = -patience; h.stare = 0; h.waited = 0;
    clearAmbush();
    resumeRain();
  }

  // 没在追的时候，这一帧她要不要现身。被看着就站定不动，看够了才扑出来；没被看着就接着摸近。
  function reveals(dt) {
    if (state.sheltered314) return false;
    if (ambush) return encounter(dt);
    if (h.wrongWay > 0) { h.wrongWay -= dt; return false; }
    h.watched = watched();
    if (h.watched) {
      if (!m.peek || h.waited > 2.7) h.stare += dt;   // 探头时等脸露出来再算
      m.gaze = Math.min(1, h.stare / byFloor(1.5, .6) + .001);
      m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
      if (h.stare > byFloor(1.5, .6) || flat() < 2.6) return true;
    } else { m.gaze = 0; if (m.mode === 'away' && sees() && flat() < 3.2) return true; }
    if (m.mode !== 'stalk' || !h.arrived) return false;
    // 停在几米外了：先让玩家听见一口气，再现身
    const patience = byFloor(5, 1.8) + (m.peek ? 2.6 : 0);
    h.waited += dt;
    if (!h.breathed && h.waited > patience - 1.2) {
      h.breathed = true;
      acoustics.breath(m);
    }
    return h.waited > patience;
  }
  // 探头的位置：从玩家的眼睛过墙角拉一条线，她的脸正好卡在线上，露半张。
  // side 是墙洞在她的哪一边，hand 是她扒着的墙边
  const freeEdge = r => Math.sign(r.doorPivot.parent.localToWorld(new THREE.Vector3(1, 0, 0)).x - r.x);
  function peekSpot(washSide = Math.sign(m.x) || 1, middle = false) {
    const px = state.px, pz = state.pz;
    let cx, cz, x, z, along, out = 0;
    if (state.zone === 'washroom' || state.zone === 'open_room') {
      const wash = state.zone === 'washroom', r = !wash && roomAt(px, pz); if (!wash && !r) return null;
      const s = Math.sign(pz), dx = wash ? washSide * 1.25 : r.x;
      const e = wash ? Math.sign(dx) * (middle ? -1 : 1) : freeEdge(r);   // 门板往里开，没门板挡着的那一边
      const wall = wash ? wallAt(dx) : Math.abs(r.z);
      cx = dx + e * .5; cz = s * (wall - .07); z = s * (wall - .43);
      if (!wash && Math.abs(pz) < wall + .45) return null;
      x = wash ? cx + e * .15 : cx + (cx - px) * (z - cz) / (cz - pz) + e * .2;
      // 从另一道门截路时停在中柱后面，避免从玩家正看着的门洞横穿过去。
      if (middle) {
        x = cx + e * .04;
        z = washStandZ;
      } else if (wash) {
        z = s * Math.min(Math.abs(z), walkLimit(x));
      }
      along = 'x'; out = e;
    } else if (state.zone === 'corridor' && Math.abs(m.x) > 17.8 && flat() > 3.5 && flat() < 15) {
      const d = Math.sign(m.x), e = Math.sign(m.z) || 1;
      cx = d * 18.17; cz = e * wallAt(cx); x = d * 18.5;
      // 落脚在平台斜边以内。给转身留出一点肩宽，手仍扣在原来的墙角。
      const edge = cz + (cz - pz) * (x - cx) / (cx - px);
      z = e * Math.min(Math.abs(edge) + .2, walkLimit(x) - .06);
      along = 'z'; out = e;
    } else return null;
    return grip({x,z,along,out,hand:{x:cx,z:cz}});
  }
  function grip({x,z,along,out,hand:{x:cx,z:cz}}) {
    const yaw = Math.atan2(state.px - x, state.pz - z), left = [Math.cos(yaw), -Math.sin(yaw)];
    const open = (cx - x) * left[0] + (cz - z) * left[1];
    return { x, z, along, out, side: Math.sign(open) || 1, hand: { x: cx, y: (m.floor - 1) * floorHeight + 1.22, z: cz } };
  }

  // 最后半步也在守人。按原本匀速进入到位区的时刻开始计时，
  // 身体实际站稳后才触框、亮相或发出到位事件。
  function waitingAt(distance, radius) {
    const pace = physics.monsterStalkSpeed;
    return timeToStop(distance, pace) <= stoppingDelay + radius / pace;
  }

  // 不在追时每帧的去处；返回 {x,z,floor,rush,wait,patrol}
  function searching(dt) {
    const tr = state.trueTargetRoom;
    if (ambush) {
      if (ambush.arrived) return { wait: true };
      // 按评分时的同一条路走。逐步贴近折点，不靠重设位置越过墙角。
      if (ambush.route) {
        const points = ambush.route.points;
        while (ambush.turn < points.length-1 &&
            Math.hypot(m.x-points[ambush.turn].x,m.z-points[ambush.turn].z) <= .021) ambush.turn++;
        if (ambush.turn < points.length-1) {
          const target = points[ambush.turn];
          return { x:target.x, z:target.z, floor:m.floor, rush:true, publicPath:true };
        }
      }
      // 只有最后一个目标要停稳。沿途拐点不收脚，藏在墙后的守位也不能提前探头。
      const {spot, route} = ambush;
      const peek = ambush.kind==='wash' ? (route ? grip(spot) : spot) : null;
      return {x:spot.x, z:spot.z, floor:m.floor, rush:true, publicPath:!!route, stop:true, peek};
    }
    if (h.watched) return { wait: true };
    h.arrived = false;
    if (m.mode === 'away') {
      if (state.sheltered314) h.rest = byFloor(15, 3.5);
      else if (!act) h.rest -= dt;
      if (h.still > 0) { h.still -= dt; if (h.still <= 0) resumeRain(); }
      if (h.rest <= 0) stalk();
      else if (h.still > 0) return { wait: true };
      else {
        if (m.floor !== tr.floor) return { x: 0, z: 0, floor: tr.floor };
        if (m.x > 15.8) m.patrolDir = -1;
        if (m.x < -15.8) m.patrolDir = 1;
        return { x: m.x + m.patrolDir * 4, z: 0, floor: tr.floor, patrol: true };
      }
    }
    // 玩家躲在门里，或者她刚从楼梯上来：贴着墙角探头，不直接站出来
    const candidate = state.zone !== 'gallery' && !(m.floor === 5 && inGallery(m.x, m.z)) &&
      m.floor === state.floor && Math.abs(m.y - (m.floor - 1) * floorHeight) < .12 && peekSpot();
    // 探头的站位会随玩家横移变化。进入制动段后同一门框只用眼睛跟，
    // 不用把最后一步反复挪向新的投影点。换门、换层、转追会释放落点。
    const held = h.frameSpot?.hand;
    if (held && (!candidate || held.x!==candidate.hand.x || held.z!==candidate.hand.z ||
        held.y!==candidate.hand.y)) h.frameSpot=null;
    if (candidate) {
      const spot = h.frameSpot || candidate;
      const distance = Math.hypot(m.x - spot.x, m.z - spot.z);
      if (distance <= brakingDistance(physics.monsterStalkSpeed)) h.frameSpot=spot;
      h.arrived = distance <= stopTolerance;
      m.peek = h.arrived ? spot : null;
      if (h.arrived) m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
      else if (waitingAt(distance,.021)) h.waited += dt;
      return h.arrived ? { wait: true } : { x:spot.x, z:spot.z, floor:m.floor, rush:true, stop:true, peek:spot };
    }
    m.peek = null;
    mark();
    h.arrived = m.floor === state.floor && sees() && flat() < byFloor(7, 4);
    // 玩家到了真门那层，她从另一头的楼梯上来
    return h.arrived ? { wait: true } : { ...h.goal, rush: true, east: state.floor === tr.floor ? state.px < 0 : m.x >= 0 };
  }

  // 同一层里从她站的地方走到目标：进出水房、空房间、一楼门厅都得过门
  const roomAt = (x, z) => roomsList.find(r => r.floor === m.floor && Math.sign(r.z) === Math.sign(z) && Math.abs(x - r.x) < 1.55);
  const area = (x, z) => Math.abs(z) < wallAt(x) - .25 || Math.abs(x) > 17.8 ? 'hall' : Math.abs(x) < 2.2 && z < 0 ? 'wash'
    : Math.abs(x) < 2.2 && m.floor === 1 ? 'foyer' : roomAt(x, z) || 'hall';
  // 看得见水槽另一侧也够不到。公共区域须能直走，空屋只认同一间的内侧。
  function handPath(){
    const {px:x,pz:z}=state;
    if(m.floor===5 && (state.zone==='gallery' || inGallery(m.x,m.z)))return publicStep(m,{x,z});
    const from=area(m.x,m.z), to=area(x,z);
    if(typeof from==='object' || typeof to==='object'){
      return from===to && Math.min(Math.abs(m.z),Math.abs(z))>wallAt(x);
    }
    if(from==='foyer' || to==='foyer'){
      if(Math.abs(m.x)>1.95 || Math.abs(x)>1.95)return false;
      if((m.z-6.58)*(z-6.58)>0)return true;
      return doorOpen() && Math.max(Math.abs(m.x),Math.abs(x))<=.56;
    }
    return publicStep(m,{x,z});
  }
  // 水房中间一排水池（|x|<1.14，z -4.04…-2.76）：挡在中间就从近的一头绕
  function aroundTrough(x, z) {
    const inside = t => Math.abs(m.x + (x - m.x) * t) < 1.12 && Math.abs(m.z + (z - m.z) * t + 3.4) < .62;
    let blocked = false;
    for (let t = 0; t <= 1; t += .05) blocked ||= inside(t);
    if (!blocked) return { x, z };
    const side = Math.sign(m.x + x) || 1, end = side * 1.55;
    return Math.abs(m.x - end) > .15 && Math.abs(m.z + 3.4) >= .63 ? { x: end, z: m.z } : { x: end, z: z < -3.4 ? -4.35 : -2.4 };
  }
  function followingDoor() {
    return state.floor === 5 && m.floor === 5 && h.entry && !h.washChoice?.cut &&
      (m.z > -1.68 || Math.abs(m.x) > 2.2);
  }
  function walk(x, z) {
    if (m.floor === 5 && (inGallery(m.x, m.z) || inGallery(x, z))) return { x, z };
    if (m.floor === 1 && (m.z - 6.6) * (z - 6.6) < 0 && Math.abs(m.x) > .4) return { x: 0, z: 6.6 + Math.sign(m.z - 6.6) * .6 };   // 先对准铁门的门洞
    const from = area(m.x, m.z), to = area(x, z);
    if (m.floor===5 && Math.abs(m.x)<2.3 && Math.abs(x)>2.3 && Math.abs(m.z)>laneZ && from==='hall') {
      // 从中段拐角扑出，先沿斜边收肩再进最窄的一段。
      return { x:Math.sign(x)*2.35, z:Math.sign(m.z)*(laneZ-.06) };
    }
    // 从平台追进窄廊，先沿斜边收肩。直接瞄准远处玩家会被碰撞额外横推一步。
    if (Math.abs(m.x) > lastBay && Math.abs(x) <= lastBay && Math.abs(m.z) > laneZ) {
      return { x: Math.sign(m.x) * (lastBay - .05), z: Math.sign(m.z) * (laneZ - .06) };
    }
    // 先沿走廊走到水房外的宽处，提前斜切会拐进旁边开着的宿舍门。
    if (from === 'hall' && Math.abs(m.x) > 2.25 && Math.abs(x) < 2.2 && z < -laneZ)
      return { x: Math.sign(m.x) * 2.15, z: .1 - laneZ };
    // 还在门洞里横着追，会被中柱挤回走廊。先穿过这侧门框，再绕水槽。
    if (from === 'wash' && to === 'wash' && m.z > -1.68 && Math.abs(m.x - x) > .4)
      return { x: Math.sign(m.x) * 1.25, z: -1.86 };
    if (from === to) return from === 'wash' ? aroundTrough(x, z) : { x, z };
    const here = from === 'hall' ? to : from, out = from !== 'hall';
    // 跟进时瞄准玩家选的门，不能图路近从另一侧堵住玩家。
    const washSide = !out && followingDoor() ? h.entry : Math.sign(m.x) || 1;
    const door = here === 'wash' ? washSide * 1.25 : here === 'foyer' ? Math.max(-1.6, Math.min(1.6, m.x)) : here.x;
    const side = here === 'wash' ? -1 : here === 'foyer' ? 1 : Math.sign(here.z);
    const wall = wallAt(door);
    if (Math.abs(m.x - door) > .3) return { x: door, z: side * (out ? wall + .65 : laneZ - .15) };
    return { x: door, z: side * (out ? laneZ : wall + .7) };
  }

  // 只在玩家经过岔路时押一次方向。绕错了就留在原地收步，不能换到另一道门。
  let ambush = null, stairs = null;
  function clearAmbush() {
    if (ambush) {
      decision = null;
      nextThink = 0;
      delete m.gait;
    }
    ambush = null;
    h.frameSpot = null;
    h.watched = h.arrived = false;
    h.wrongWay = 0;
    m.offer = 0;
    m.peek = null;
    m.gaze = 0;
  }
  function commit(kind, target) {
    clearAmbush();
    ambush = { kind, ...target, turn:1, elapsed: 0, seen: 0, wait: 0 };
    m.losDuration = m.speed = h.stare = 0;
    audio.stopGhostSteps();
    stalk();
    log(kind + '-cut');
  }
  function anticipate(dt, previous, travelX) {
    memory.observe(dt, state, previous);
    if (m.mode !== 'chase') grilleSide = 0;
    if (state.zone !== 'gallery') triedGallery = false;
    nextThink -= dt;
    if (state.floor !== 5 || m.floor !== 5 || !['corridor','washroom','gallery'].includes(state.zone))
      decision = null;
    h.flankCooldown = Math.max(0, h.flankCooldown - dt);
    h.washCooldown = Math.max(0, h.washCooldown - dt);
    const ai = state.directorAi, side = Math.sign(state.px);
    if (state.zone !== 'stair') stairs = null;
    else if (!stairs || (stairs.floor !== state.floor && Math.abs(state.px) < 20)) {
      stairs = { floor: state.floor };
      ai.sameStairCount = ai.lastStairSide === side ? ai.sameStairCount + 1 : 1;
      ai.lastStairSide = side;
    }
    if (state.zone !== 'washroom') h.entry = 0;
    else if (previous === 'corridor' && state.pz > -1.6) {
      h.entry = side;
      h.washChoice = null;
    }
    if (grilleSide || ambush || act || state.sheltered314 || state.lampLock > 0 || m.vanishing || h.wrongWay > 0) return;

    if (state.floor === 5 && m.floor === 5 && Math.abs(m.y-4*floorHeight)<.12 &&
        (state.zone==='gallery' || state.zone==='washroom' || state.zone==='corridor')) {
      const visible = sees() && publicSight(m,playerPoint());
      const reachedTrough = h.entry && !h.washChoice && state.pz <= -2.76 && m.mode==='chase';
      if (nextThink<=0 || previous!==state.zone || visible!==lastVisible || reachedTrough) {
        nextThink = cadence;
        lastVisible = visible;
        const intent = memory.forecast();
        if (triedGallery) intent.gallery = null;
        const result = chooseHunt({
          player:playerPoint(), m, physics, intent, visible, lamps:lamps5, lit,
          freeze:monsterRig.freezeStareTimer,
          washOpen:!h.washCooldown && !h.washChoice && !m.stunTimer
        });
        const {best,chosen} = result;
        // 调试只记候选分数和时间，不把 Three 对象、导航路径或提示送进画面。
        decision = {chosen, options:result.options.map(({kind,score,confidence,player,ghost,late,spot}) =>
          ({kind,score,confidence,player,ghost,late,point:spot?.id}))};
        if (reachedTrough && !m.stunTimer) {
          const plan = result.options.find(o=>o.kind==='wash');
          h.washChoice = {cut:chosen==='wash',player:plan?.player,ghost:plan?.ghost};
          if (!h.washChoice.cut) log('wash-follow');
        }
        if (chosen!=='chase') {
          if (chosen==='wash') h.washCooldown = 18;
          if (chosen==='gallery') triedGallery = true;
          if (chosen==='guard') memory.miss('guard');
          if (chosen==='cover') best.nearest = Math.abs(state.px-best.spot.watch.x);
          commit(chosen,{...best,floor:5});
          return;
        }
      }
    } else if (state.floor !== 5 && h.entry && !h.washCooldown && m.mode === 'chase' &&
        m.floor === state.floor && state.pz < -1.65 && state.px * h.entry > .8 && !m.stunTimer &&
        area(m.x,m.z)==='hall' && flat()>2.8 && flat()<10 && m.x*h.entry>0) {
      commit('wash',{floor:state.floor,entry:h.entry,spot:peekSpot(-h.entry,true)});
      h.washCooldown=18;
      return;
    }

    // 楼梯截路只用已在下一层、来得及沿主廊跑到灯下的同一个人。
    if (!stairs || h.flankCooldown || travelX * side <= 0 || Math.abs(state.px) < 21.6 || Math.abs(state.px) > 22.6 ||
        (m.mode !== 'away' && ai.sameStairCount < 2) || sees() || facing(m.x, m.z) > 0 ||
        Math.hypot(flat(), m.y - state.py) < 10 || playerForward().x * side < .35) return;
    const up = Math.sign(state.py - (stairs.floor - 1) * floorHeight);
    if (!up || state.pz * up >= 0) return;
    const floor = stairs.floor + up;
    // 三楼西口的灯紧挨 314，不能用等候堵住安全屋。
    if ((floor === 3 && side < 0) || m.floor !== floor || m.onStairs ||
        (floor === 5 && inGallery(m.x, m.z)) || area(m.x,m.z) !== 'hall') return;
    const lamp = voiceLights.find(l => l.floor === floor && l.zoneKind === 'corridor' &&
      l.x * side > 10 && !l.dead && !l.brokenFlicker);
    if (!lamp || facing(lamp.x, 0) >= 0) return;
    const spot = { x: lamp.x - side * .35, z: 0 };
    if (!canReachLanding(state, physics, spot.x, monsterRig.freezeStareTimer)) return;
    commit('landing', { floor, lamp, spot });
    h.flankCooldown = 35;
    ai.sameStairCount = 0;
    ai.flankCount++;
  }

  function encounter(dt) {
    const a = ambush;
    a.elapsed += dt;
    const wash = a.kind === 'wash', guard = a.kind === 'guard', gallery = a.kind === 'gallery';
    const cover = a.kind === 'cover';
    let giveUp = false;
    if (cover && state.floor===a.floor && state.zone==='corridor') {
      if (flat()<2.6 && publicSight(m,playerPoint())) return true;
      if (nextThink<=0 || !a.review) {
        nextThink = cadence;
        a.review = reconsiderCover(a,playerPoint(),m,memory.forecast(),physics,publicSight(m,playerPoint()));
        a.nearest = Math.min(a.nearest,a.review.d);
        if (a.review.pursue) return true;
        giveUp = a.review.abandon;
      }
    }
    const doubledBack = cover ? giveUp || state.zone!=='corridor' || state.floor!==a.floor : gallery
      ? state.floor !== a.floor || (state.zone !== 'gallery' && Math.abs(state.px - a.entry) < 1)
      : wash
      ? state.zone !== 'washroom' && (state.px * a.entry > 0 || state.floor !== a.floor)
      : guard ? state.floor !== a.floor
      : a.lit ? Math.abs(state.py - m.y) > .85 : state.floor !== a.floor && state.zone !== 'stair';
    if (doubledBack || a.elapsed > 12) {
      if (a.floor === 5 && (gallery || wash)) memory.miss(a.kind);
      log(a.kind + '-miss');
      hide();
      h.rest = 2.4;
      h.wrongWay = 1.25;
      return false;
    }
    if (wash && (state.zone !== 'washroom' || (flat() < 1.65 && state.px * a.entry < 0))) return true;
    if (gallery && (state.zone !== 'gallery' || (sees() && flat() < 6))) return true;
    if (!a.arrived) {
      if (guard && sees() && flat() < 2.9) return true;
      const distance = Math.hypot(m.x - a.spot.x, m.z - a.spot.z);
      if (distance > stopTolerance) {
        if ((wash || guard || gallery || cover) && waitingAt(distance,.06)) {
          a.wait += dt;
          if (guard) a.seen = watched() ? a.seen + dt : 0;
          // 看住的是门洞。她仍在柱后收步，不能用被墙挡住的身体重算视线。
          if (wash && watched(a.spot)) a.seen += dt;
        }
        return false;
      }
      a.arrived = true;
      // 藏在墙后时不能先踮脚探出身体。等门口露指，再交给探头动作。
      if (cover || gallery) m.gait = 'dead_stillness';
      if (wash) {
        m.peek = a.route ? grip(a.spot) : a.spot;
        log('wash-peek');
      } else {
        m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
        log(a.kind + '-wait');
      }
    }
    if (cover) {
      a.wait += dt;
      m.yaw = Math.atan2(state.px-m.x,state.pz-m.z);
      // 让动作随来人接近展开。人还远时只贴墙，临近时让手先露出来。
      if (!m.peek && (a.review.seconds < 3.4 || a.wait >= 3.5)) {
        m.peek = grip(a.spot);
        log('cover-peek');
      }
      if (m.peek) {
        a.shown = (a.shown || 0) + dt;
        if (!a.breathed && a.shown > 1.8) {
          a.breathed = true;
          acoustics.breath(m);
        }
      }
      return a.shown >= 2.8 || a.wait >= 5;
    }
    if (gallery) {
      m.yaw = 0; // 朝南看住门洞，不隔墙跟着玩家转头
      a.wait += dt;
      if (!a.breathed && a.wait >= 3.5) {
        a.breathed = true;
        acoustics.breath(m);
      }
      return a.wait >= 5;
    }
    if (guard) {
      a.wait += dt;
      h.watched = watched();
      // 普通守位靠接近引追。试验组在灯下看清了执笔的手，会提前摊掌离开。
      const visible = state.zone === 'corridor' && sees();
      if (!visible || flat() < 2.9 || a.wait >= 5) return true;
      m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
      if (penLure && !a.taking && facing(m.x, m.z) > .5 && flat() <= 8 &&
          litAt(m.x, m.y, m.z, m.floor)) {
        a.taking = true;
        log('guard-pen');
      }
      // 正式守位先背手踮脚。玩家看住她一秒才开始捧手，转追照原时限打断。
      // 不读真门、笔光或房号，也不触发试验组的引离。
      if (!penLure) {
        if (!a.asking) {
          if (a.wait >= .35) m.gait = 'heel_peek';
          a.seen = h.watched ? a.seen + dt : 0;
          if (a.seen >= 1 && a.wait >= 1.55 && a.wait <= 3.05) a.asking = true;
        }
        if (a.asking) m.offer = Math.min(1, m.offer + dt / 1.95);
      }
      if (a.taking) {
        m.offer = Math.min(1, m.offer + dt / 1.45);
        return m.offer >= .9;
      }
      return false;
    }
    if (!wash) {
      // 下行时楼层编号在第一跑就改变。过了半层平台，走到第二跑才等她现身。
      if (state.floor !== a.floor || Math.abs(state.py - m.y) > .85) return false;
      if (!a.lit) {
        a.lit = true;
        if (a.lamp.onTimer <= 0 && a.lamp.pendingTimer < 0) a.lamp.pendingTimer = .08;
        log('landing-light');
      }
      if (a.lamp.onTimer <= 0 && !a.wait) return false;
    }
    m.yaw = Math.atan2(state.px - m.x, state.pz - m.z);
    h.watched = watched();
    a.wait += dt;
    if (h.watched) a.seen += dt;
    if (!wash) m.offer = Math.min(1, a.seen / 2.1);
    if (!a.breathed && a.wait > (wash ? 2.45 : 1.5)) {
      a.breathed = true;
      acoustics.breath(m);
    }
    return wash ? a.wait > 4.6 || a.seen > 2.85
      : flat() < 2.9 || a.seen > 2.45 || a.wait > 5;
  }

  // 她走到哪，头顶的灯就亮到哪；摸近时没有脚步声，只有灯一盏一盏亮过来
  function lamps() {
    if (!m.active || m.speed < .1 || state.lampLock > 0) return;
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

  // 铁门外扑抓和假房间回身的顶光。
  const face = new THREE.SpotLight(0xffc284, 0, 7, .62, .6, 1.2);
  scene.add(face, face.target);
  let faceLeft = 0;
  let faceAt = null;      // 照的不是她，是假房间里那个人
  function overFace(dt, now) {
    if (faceLeft <= 0) {
      faceAt = null;
      // 近扑时借原有顶光照出手背，斜着掠过指节和脸。随距离收光，不点亮声控灯。
      const reach=monsterRig.motion?.pursuitReach;
      if(!reach || !m.active || m.mode!=='chase' || m.floor!==state.floor || state.sheltered314 ||
          monsterRig.poseId!=='blackout_blink_lunge'){
        face.intensity=0;
        return;
      }
      const angle=monsterRig.root.rotation.y, dx=Math.sin(angle), dz=Math.cos(angle);
      const fade=reach.outcome ? 1-THREE.MathUtils.smoothstep(reach.age-reach.missed,0,.38) : 1;
      face.position.set(m.x+dx*1.42-dz*.65,m.y+2.34,m.z+dz*1.42+dx*.65);
      face.target.position.set(m.x+dx*.54,m.y+1.42,m.z+dz*.54);
      face.color.setHex(0x9dbacc);
      face.intensity=2.9*fade*THREE.MathUtils.smoothstep(reach.age,0,.18)*
        (1-THREE.MathUtils.smoothstep(flat(),1.8,2.56));
      return;
    }
    face.color.setHex(0xffc284);
    faceLeft -= dt;
    face.position.set(state.px, state.py + (faceAt ? 1.9 : 2.5), state.pz);
    if (faceAt) face.target.position.copy(faceAt); else face.target.position.set(m.x, m.y + 1.45, m.z);
    face.intensity = faceLeft <= 0 ? 0 : !faceAt && Math.sin(now * 31) * Math.cos(now * 47) < -.45 ? 3 : faceAt ? 34 : 26;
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
  // 远处的旧印一直延到人跟前。灯灭后最后三步绕过玩家，声源和湿印共用落点。
  const footTimes = [.18, .42, .62];
  let trailTime = 0, trailFloor = 0, trailCount = 0;
  function trail(fromX) {
    const dir = Math.sign(state.px - fromX) || 1;
    const side = state.pz > 0 ? -1 : 1;
    const end = Math.max(-17.6, Math.min(17.6, state.px + dir * 1.05));
    trailCount = Math.min(prints.length, Math.max(4, Math.round(Math.abs(end - fromX) / .55) + 1));
    trailFloor = state.floor;
    trailTime = 0;
    for (let i = 0; i < trailCount; i++) {
      const p = prints[i], x = fromX + (end - fromX) * i / (trailCount - 1);
      const beside = Math.exp(-(((x - state.px) / 1.45) ** 2));
      const z = (state.pz + side * .48) * beside + (i % 2 ? .095 : -.095);
      p.position.set(x, (trailFloor - 1) * floorHeight + .009, Math.max(-laneZ, Math.min(laneZ, z)));
      p.rotation.z = -dir * Math.PI / 2 + (i % 2 ? .16 : -.05);
      const beat = i - (trailCount - footTimes.length);
      p.visible = beat < 0;
      p.material.opacity = .86;
      if (beat >= 0) acoustics.wetStep(beat, p.position, trailFloor, footTimes[beat]);
    }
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
    if (trailCount) {
      trailTime += dt;
      const opacity = Math.min(.86, (26 - trailTime) * .12);
      for (let i = 0; i < trailCount; i++) {
        const beat = i - (trailCount - footTimes.length);
        const p = prints[i];
        p.visible = state.floor === trailFloor && opacity > 0 && (beat < 0 || trailTime >= footTimes[beat]);
        p.material.opacity = Math.max(0, opacity);
      }
      if (opacity <= 0) trailCount = 0;
    }
    if (act) return play(dt);
    const calm = state.zone === 'corridor' && !ambush && !state.screamRuntime.firstLight && !sees() &&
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
        const caught = act.seen > .5 && state.zone === 'corridor' && Math.abs(figure.root.position.y - state.py) < .1;
        figure.root.visible = false; act = null; WW.action.endTrack('tower-scare');
        if (caught) {
          dark(.62);
          trail(figure.root.position.x);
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
    get grilleSide() { return grilleSide; },
    resetRoute() {
      grilleSide = 0;
      clearAmbush();
      stairs = null;
      memory.reset();
      decision = lastVisible = null;
      triedGallery = false;
      nextThink = 0;
      h.washChoice = null;
      h.entry = h.washCooldown = h.flankCooldown = h.unseen = h.stare = 0;
      state.directorAi.sameStairCount = 0;
      state.directorAi.lastStairSide = null;
    },
    lightFace(at, seconds) { faceAt = at; faceLeft = seconds; overFace(0, 0); },
    // 试玩脚本用：站好位置以后直接起一段
    force(id) { act = { watcher: pickWatcher, hand: pickHand }[id](); return !!act; },
    at: () => act && (act.room ? [act.room.x, act.room.z] : [figure.root.position.x, figure.root.position.z]),
    chasing, searching, reveals, walk, handPath, hide, hear, anticipate, doorstep, dressFloors, events, dark,
    listen(room) { memory.listen(room); nextThink = 0; },
    cutting: () => !!ambush && !ambush.arrived,
    tick(dt, now) {
      if (state.endingTriggered) return;
      overFace(dt, now); overhead(dt, now); scares(dt);
      lamps();
    },
    status: () => ({ goal: h.goal, unseen: h.unseen, rest: h.rest, stare: h.stare, watched: h.watched, waited: h.waited, near: nearness(), guard: ambush?.code || null, decision, lastExit:memory.forecast().lastExit, washChoice: h.washChoice, ambush: ambush?.kind || null, act: act?.id || null, hair: { ...hair, rig: undefined }, events: events.slice() })
  };
}
