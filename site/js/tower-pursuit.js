// 外廊和主廊围成一个环。只在一方进了外廊时走这个环，其他房间照常走自己的门。
import { gallery, gallerySight, inGallery } from './tower-gallery.js';

const { west, middle, z: rail } = gallery;
const width = middle - west;
const length = width + rail * 2;

// 只给确实要停的末段。先留出选支撑脚的一步，随后速度按剩余时间的 1.25 次方
// 衰减。用同一条路程曲线正反求值，长短帧都能跨过减速起点，最后一步恰好到位。
const prepare = 1.25, braking = .45, power = 2.25;
export const stoppingDelay = braking * (1 - 1 / power);
export const brakingDistance = pace => pace * braking / power;
export const stopTolerance = 1e-6;
export function timeToStop(distance, pace) {
  const radius = brakingDistance(pace);
  return distance > radius ? distance / pace + stoppingDelay
    : braking * (distance / radius) ** (1 / power);
}

export function distanceToStop(time, pace) {
  return time > braking ? pace * (time - stoppingDelay)
    : brakingDistance(pace) * (time / braking) ** power;
}

export function approachStop(target, distance, pace, dt) {
  if (distance > prepare) return null;
  const next = timeToStop(distance, pace) - dt;
  const time = next < timeToStop(stopTolerance, pace) ? 0 : next;
  const remaining = distanceToStop(time, pace);
  return { x:target.x, z:target.z, peek:target.peek, remaining, time,
    progress:1 - time / timeToStop(prepare, pace) };
}

// 掌缘和指尖在玩家身体上扫过的线段。只在同一扑的连续有效帧之间连线，
// 收手、硬直、换位或隔墙时清空，不能把两次扑抓串成一次。
export function handCatch(radius, eyeHeight, handPath) {
  let strike=null;
  const last=[];
  return function contact(motion, state, enabled) {
    const m=state.monster,points=motion.grasp;
    const {px,py,pz}=state;
    if(!enabled || !points || m.floor!==state.floor || Math.abs(m.y-py)>.2 ||
        !handPath()){
      strike=null;
      return false;
    }
    const continuing=strike===motion.pursuitReach;
    strike=motion.pursuitReach;
    let hit=false;
    for(const [i,{point}] of points.entries()){
      const x=point.x-px,y=point.y-py,z=point.z-pz;
      const prev=last[i]??={};
      const dx=continuing ? prev.x-x : 0,dz=continuing ? prev.z-z : 0;
      const d2=dx*dx+dz*dz;
      const t=d2 ? Math.max(0,Math.min(1,-(x*dx+z*dz)/d2)) : 0;
      const height=continuing ? y+(prev.y-y)*t : y;
      if(height>.85 && height<eyeHeight+.12 && (x+t*dx)**2+(z+t*dz)**2<radius**2)hit=true;
      Object.assign(prev,{x,y,z});
    }
    return hit;
  };
}

export function galleryBlocks(ax, az, bx, bz) {
  return (inGallery(ax, az) || inGallery(bx, bz)) && !gallerySight(ax, az, bx, bz);
}

// 从西梯算起，沿外廊走到中门的路程。
function along(x, z) {
  if (z < rail - .6) return x < (west + middle) / 2 ? z : length - z;
  return rail + Math.max(0, Math.min(width, x - west));
}

export function galleryStep(m, x, z, walk) {
  const outside = inGallery(m.x, m.z);
  const targetOutside = inGallery(x, z);
  if (!outside && !targetOutside) return {x,z};

  if (!outside) {
    const to = along(x,z);
    const gate = to + Math.abs(m.x - west) < length - to + Math.abs(m.x - middle) ? west : middle;
    // 从水房或空屋出来也要先过原来的门，走到门洞正对面才往外转。
    if (Math.abs(gate - m.x) > .18 || m.z < -.85) return walk(gate,0);
    return {x: gate, z: Math.min(z, rail)};
  }

  const from = along(m.x,m.z);
  let to;
  if (targetOutside) {
    to = along(x,z);
    // 两边都在短过道里时，横穿主廊可能更快。
    const delta = to - from;
    if (Math.abs(delta) > (length + width) / 2) to = delta > 0 ? 0 : length;
  } else {
    to = from + Math.abs(x - west) < length - from + Math.abs(x - middle) ? 0 : length;
  }

  // 不斜切墙角。先对齐雨棚两端，再迎着门洞中心进出。
  if (from < rail - .6 && to >= rail) return {x: west,z: rail};
  if (from > length - rail + .6 && to <= length - rail) return {x: middle,z: rail};
  if (to < rail && Math.abs(m.x - west) > .18 && from >= rail) return {x: west,z: rail};
  if (to > length - rail && Math.abs(m.x - middle) > .18 && from <= length - rail) return {x: middle,z: rail};
  if (to === 0 || to === length) return {x: to === 0 ? west : middle,z: 0};
  if (to < rail && from >= rail) return {x: west,z};
  if (to > length - rail && from <= length - rail) return {x: middle,z};
  return {x,z};
}

// 追逐者只能在同一段无人看见的暗路上提速。每帧只返回本步能走的距离，
// 位置仍由正常的碰撞、步态、接触和抓获流程更新。
const rushDistance = 3.8, rushSpeed = rushDistance / .7;
export function darkRun(litAt, inView) {
  let left = 0, spent = false, floor, startX, startZ, dir;
  function reset() {
    left = 0;
    spent = false;
  }
  function stride(m, dx, dz, dt, clear, cooldown) {
    const normal = m.speed * dt;
    if (floor !== m.floor) { reset(); floor = m.floor; }
    const lit = litAt(m.x,m.y,m.z,m.floor);
    if (lit) {
      left = 0;
      // 坏灯闪烁或原地来回看都不能反复刷新短冲。
      if (spent && Math.hypot(m.x-startX,m.z-startZ) >= rushDistance &&
          litAt(m.x,m.y,m.z,m.floor,true)) spent = false;
      return normal;
    }
    const distance = Math.hypot(dx,dz);
    if (!clear || cooldown > 0 || m.mode !== 'chase' || !normal || m.onStairs ||
        m.stumble || distance < 2.5 || Math.abs(dx) < distance * .9 ||
        inView(m.x,m.y+1.4,m.z) || inView(m.x,m.y+.4,m.z)) {
      left = 0;
      return normal;
    }
    if (!spent && distance > 4 && distance < 16) {
      startX = m.x; startZ = m.z; dir = Math.sign(dx);
      spent = true; left = rushDistance;
    }
    if (!left || Math.sign(dx) !== dir) { left = 0; return normal; }
    const part = Math.min(left, rushSpeed * dt);
    const step = part + (dt - part / rushSpeed) * m.speed;
    const nx = m.x + dx * step / distance, nz = m.z + dz * step / distance;
    if (litAt(nx,m.y,nz,m.floor) || inView(nx,m.y+1.4,nz) || inView(nx,m.y+.4,nz) ||
        inGallery(m.x,m.z) !== inGallery(nx,nz)) {
      left = 0;
      return normal;
    }
    left -= part;
    if (left < 1e-9) left = 0;
    return step;
  }
  return { stride, reset, stop: () => { left = 0; } };
}
