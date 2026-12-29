import { gallery } from './tower-gallery.js';

const unit = x => Math.max(0, Math.min(1, x));

// 每个入口分别记从这里进去以后横穿还是折返。正负证据都逐渐退回
// 初见时的估计。离开后只保留历史记录，扑空的反馈可能晚到一帧。
function passage(zone, west, east) {
  const outside = zone === 'gallery';
  const gates = [west, east].map(x => ({ x, bias: 0 }));
  let active, recent, depth, deepest, returning;
  function reset() {
    active = recent = null;
    returning = 0;
    for (const gate of gates) gate.bias = 0;
  }
  reset();
  function observe(dt, { zone: here, px, pz }, previous) {
    for (const gate of gates) gate.bias *= Math.exp(-dt / 26);
    const gate = gates[px < (west + east) / 2 ? 0 : 1];
    const hall = z => z === 'corridor' || (outside && z === 'stair' && px >= -20 && px < 0);
    if (here === zone) {
      if (hall(previous)) {
        active = gate;
        deepest = 0;
      }
      if (!active) return;
      const threshold = outside ? (active.x === west ? gallery.westGate : gallery.middleGate) : 1.25;
      depth = unit((Math.abs(pz) - threshold) / ((outside ? 3 : 2.76) - threshold));
      deepest = Math.max(deepest, depth);
      return;
    }
    if (active) {
      const entered = active;
      active = null;
      if (!hall(here) || previous !== zone) return;
      const back = entered === gate;
      if (back && deepest < .5) return; // 在门槛前后挪脚
      recent = entered;
      returning = 0;
      const outcome = back ? -1 : 1;
      entered.bias += .94 * (outcome - entered.bias);
      // 外廊换向会打断原来的绕圈。水房两侧共用同一座水槽，
      // 从另一口进来时，上次绕槽的走法仍有参考价值。
      const other = gates.find(g => g !== entered);
      other.bias = outside ? other.bias * .25 : (other.bias + outcome) / 2;
      return back ? 'back' : 'through';
    }
    if (outside && recent) {
      if (!hall(here)) reset();
      else if (here === 'corridor') {
        const exit = west + east - recent.x;
        returning = Math.max(returning, unit(2 * (px - exit) / (recent.x - exit)));
      }
    }
  }
  function forecast(direction) {
    if (!active) return null;
    const entry = active.x, exit = entry === west ? east : west;
    // 过门时去向仍不明。沿主廊走回两口中间，才逐渐有了再绕一圈的证据。
    const prior = outside ? .2 : .55;
    let bias = active.bias;
    if (outside && bias > 0) bias *= returning;
    const through = prior + bias * (bias > 0 ? 1 - prior : prior);
    const across = direction * Math.sign(exit - entry);
    const confidence = .1 + depth * (through - .1 + .15 * across);
    return { entry, exit, confidence: unit(confidence) };
  }
  function miss() {
    const gate = active || recent;
    if (gate) gate.bias = (gate.bias - 1) / 2;
  }
  return { observe, forecast, miss, reset };
}

export function huntMemory() {
  const doors = new Map();
  const outside = passage('gallery', gallery.west, gallery.middle);
  const wash = passage('washroom', -1.25, 1.25);
  let x, direction, backtrack, lastExit, heading, extreme;
  function reset() {
    outside.reset();
    wash.reset();
    doors.clear();
    x = extreme = lastExit = null;
    heading = direction = backtrack = 0;
  }
  reset();

  function listen({ floor, code, x, z }) {
    if (floor !== 5) return;
    const old = doors.get(code);
    if (old && !old.left) return;
    for (const door of doors.values()) door.remaining *= .5;
    doors.set(code, { code, x, z, left: false, interest: old ? .9 : 0, remaining: 45 });
  }
  function favorite() {
    let best = null;
    for (const { code, x, z, interest, remaining } of doors.values()) {
      const confidence = interest * remaining / 45;
      if (confidence > (best?.confidence ?? 0)) best = { code, x, z, confidence };
    }
    return best;
  }
  function observe(dt, state, previous) {
    const { floor, px, pz, zone } = state;
    if (floor !== 5) {
      if (x !== null || doors.size) reset();
      return;
    }
    // 按实际位移平滑速度。转动镜头、顶着墙跑都不会算作改变去向。
    const speed = x === null || !dt ? 0 : (px - x) / (3.1 * dt);
    x = px;
    direction += (Math.max(-1, Math.min(1, speed)) - direction) * (1 - Math.exp(-dt / .23));
    backtrack *= Math.exp(-dt / 18);
    // 主廊上反向走出一米才算掉头。绕槽和外廊的转角由实际出入口判定。
    if (zone !== 'corridor' || previous !== zone || extreme === null) {
      extreme = px;
      heading = 0;
    } else if (Math.abs(px - extreme) >= 1) {
      const sign = Math.sign(px - extreme);
      if (heading === -sign) backtrack += .35 * (1 - backtrack);
      heading = sign;
      extreme = px;
    } else if ((px - extreme) * heading > 0) extreme = px;

    const lap = outside.observe(dt, state, previous);
    const crossing = wash.observe(dt, state, previous);
    if (crossing) lastExit = crossing;
    const result = lap || crossing;
    if (result) backtrack += .55 * (Number(result === 'back') - backtrack);
    for (const door of doors.values()) {
      door.remaining -= dt;
      if (door.remaining <= 0) { doors.delete(door.code); continue; }
      const distance = Math.hypot(px - door.x, pz - door.z);
      if (distance > 3) door.left = true;
      else if (door.left && zone === 'corridor' && distance < 1.65) {
        door.left = false;
        door.interest += .86 * (1 - door.interest);
      }
    }
  }
  function forecast() {
    return { door: favorite(), gallery: outside.forecast(direction), wash: wash.forecast(direction),
      direction, backtrack, lastExit };
  }
  function miss(kind) {
    if (kind === 'guard') doors.delete(favorite()?.code);
    if (kind === 'gallery') outside.miss();
    if (kind === 'wash') wash.miss();
  }
  return { observe, listen, forecast, miss, reset };
}
