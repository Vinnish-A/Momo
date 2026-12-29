// 她只对玩家实际听过的门感兴趣。房号用来区分同一开间两侧的住户，
// 不查询真门标志，也不拿她的巡逻范围向玩家暗示目标的横坐标。
export function doorVisits() {
  const heard = new Map();
  function listen({ code, floor, x, z }) {
    if (floor !== 5) return;
    const old = heard.get(code);
    if (old && !old.left) return;
    for (const door of heard.values()) door.remaining *= .5;
    heard.set(code, { code, x, z, left: false, ready: !!old, remaining: 45 });
  }
  function observe(dt, state) {
    for (const door of heard.values()) {
      door.remaining -= dt;
      if (door.remaining <= 0) { heard.delete(door.code); continue; }
      const d = Math.hypot(state.px - door.x, state.pz - door.z);
      if (state.floor !== 5 || d > 3) door.left = true;
      else if (door.left && state.zone === 'corridor' && d < 1.65) {
        door.left = false;
        door.ready = true;
      }
    }
  }
  function target() {
    let chosen = null;
    for (const door of heard.values()) {
      if (door.ready && (!chosen || door.remaining > chosen.remaining)) chosen = door;
    }
    return chosen;
  }
  return { listen, observe, target, reset: () => heard.clear() };
}

// 按剩余体力估计最早到达时刻。体力用完后，玩家可以一边走一边恢复，
// 按交替走跑的平均速度给拦截留出保守估计，不要求玩家先站定休息。
function arrival(distance, sprintSpeed, stamina, physics) {
  const sprint = Math.min(distance / sprintSpeed, stamina);
  const share = physics.staminaMax / (physics.staminaMax + physics.staminaRegenTime);
  const pace = share * sprintSpeed + (1 - share) * physics.walkSpeed;
  return sprint + (distance - sprint * sprintSpeed) / pace;
}

export function canReachLanding(state, physics, x, freeze) {
  const { monster: m, px, pz } = state;
  // 只在她已经身处目标层的直廊时选择灯位。玩家按最短路径绕过中间的栏杆，
  // 第二跑进入最后 .85 米高度差时，灯下必须已经有人。
  const toRail = Math.hypot(22.65 - Math.abs(px), Math.abs(pz) - .44);
  const toLight = (1.6 - .85) / 1.6 * 2.6;
  const player = arrival(toRail + .88 + toLight, physics.sprintStairSpeed, state.stamina, physics);
  const ghost = Math.hypot(x - m.x, m.z) / physics.monsterStalkSpeed + Math.max(freeze, m.stunTimer);
  return ghost < player;
}

// 玩家已经到了水槽侧面。她赌玩家从水槽后边绕，仍允许玩家中途折返。
// 本次出口比上一次猜测更可信，尤其是她曾经押错的那一次。
export function washPlan(state, physics, spot, lastExit, laneZ) {
  const { monster: m, px, pz } = state;
  const around = Math.hypot(Math.abs(px) - 1.14, Math.max(0, pz + 4.04))
    + 2 * 1.14 + 4.04 - 1.62;
  const player = arrival(around, physics.sprintCorridorSpeed, state.stamina, physics);
  // 沿走廊走到加宽处，再往中柱收步。进门切断视线带来的硬直已在场景中消耗。
  const side = Math.sign(m.x), waypoint = 2.15 * side;

  const travel = Math.abs(m.x) > 2.25
    ? Math.hypot(m.x - waypoint, m.z + laneZ - .1) + Math.hypot(spot.x - waypoint, spot.z + laneZ - .1)
    : Math.hypot(spot.x - m.x, spot.z - m.z);
  const ghost = travel / physics.monsterStalkSpeed + .45; // 收步、伸手到触框，实际声音仍等接触事件
  return { player, ghost, cut: ghost < player && lastExit !== 'back' };
}
