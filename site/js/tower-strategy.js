import { gallery, inGallery } from './tower-gallery.js';
import { publicRoute, publicSight, coverSpots, publicExits } from './tower-space.js';

const unit = x => Math.min(1, Math.max(0, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const corners = coverSpots().filter(p => p.kind === 'hall');
const washCorners = coverSpots().filter(p => p.kind === 'wash');
const gates = publicExits().filter(p => p.kind === 'gallery');

// 按当前体力估计玩家最快能到的时间。耗尽后按走跑交替的平均速度计算。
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

// 同一把尺子比较眼前的追赶和未来的机会。分数是偏好，不是抓获概率。
// 近处能看见人、直道已经加速时，放弃这段追逐的代价最高。
function pursuit(distance, visible, running, surge) {
  return .19 + .46 * Math.exp(-distance / 4) + (visible ? .14 : 0) +
    (running ? .08 : 0) + (visible && running ? .25 + .19 * surge : 0);
}

function utility({confidence, player, ghost, hidden, light, exposure, saving}, backtrack) {
  const lead = unit((player - ghost) / 2);
  // 抄近路能省的追赶时间也有价值。余量不足一次决策周期时，优先继续跟进。
  const benefit = .81 + lead * .22 + (hidden ? .14 : 0) + .23 * saving;
  const lost = .13 * (1 - confidence) + .025 * ghost + .055 * Math.max(0, player - 4) +
    .16 * exposure + .14 * backtrack + (light ? .07 : 0);
  return confidence * benefit * unit((player - ghost) * 6) - lost;
}

// 只给已经能从当前公共区域走到的点估价。走位和估时共用同一条折线。
// 不接收房间列表、真门、键盘或剧情分支。
export function chooseHunt({player, m, physics, intent, freeze, visible, lamps, lit, washOpen}) {
  const direct = publicRoute(m, player);
  const separation = dist(player,m), running = m.mode === 'chase';
  const chase = {kind:'chase', confidence:1, ghost:direct.distance / physics.monsterStalkSpeed,
    score:pursuit(separation,visible,running,unit(m.losDuration / physics.monsterLosAccelDelay))};
  const options = [chase];
  let best = chase;
  // 近身不能收招改守位。另一跑和住宅内沿用原先的寻路。
  if (!Number.isFinite(direct.distance) || (visible && separation <= 2.9))
    return {chosen:chase.kind, best, options};

  function offer(kind, spot, confidence, seconds, setup, extra = {}) {
    const route = publicRoute(m, spot);
    if (!Number.isFinite(route.distance) || !Number.isFinite(seconds)) return;
    const ghost = route.distance / physics.monsterStalkSpeed + Math.max(freeze,m.stunTimer) +
      setup + route.turns * .075;
    const hidden = !publicSight(player,spot);
    // 守位本身就在灯下。临门的剧情闪光不参与给调查过的门打分。
    const light = kind !== 'guard' && lit(spot);
    const exposure = kind === 'cover' ? route.points.slice(1).filter(p => publicSight(player,p)).length /
      Math.max(1,route.points.length - 1) : 0;
    const saving = unit((direct.distance + (extra.detour || 0) - route.distance) / physics.monsterStalkSpeed);
    const option = {kind, spot, route, confidence, player:seconds, ghost, hidden, light, saving,
      exposure, late:ghost >= seconds, ...extra};
    option.score = utility(option, intent.backtrack);
    options.push(option);
    if (!option.late && option.score > best.score) best = option;
  }
  const eta = d => arrival(d,physics.sprintCorridorSpeed,player.stamina,physics);
  const {wash, gallery:outside, door, direction} = intent;
  if (outside && player.z >= 3 && !inGallery(m.x,m.z) && !visible) {
    const exit = gates.find(p=>p.x===outside.exit);
    const mid = (outside.entry+exit.x)/2;
    const via = (player.x-mid)*(exit.x-mid)<0 ? [{x:mid,z:gallery.z-.6}] : [];
    const remaining = publicRoute(player,exit,{via});
    offer('gallery',{x:exit.x,z:0},outside.confidence,eta(remaining.distance),physics.monsterTurnStun,
      {entry:outside.entry,detour:remaining.distance});
  }
  if (wash && washOpen && running && player.z <= -2.76 && player.x * wash.entry > 0 &&
      m.x * wash.entry > 0 && m.z > -1.25 && !inGallery(m.x,m.z)) {
    const spot = washCorners.find(p=>p.watch.x===wash.exit);
    const around = publicRoute(player,spot.watch,{via:[{x:0,z:-4.1}]});
    offer('wash',spot,wash.confidence,eta(around.distance),.45,{entry:Math.sign(wash.entry),detour:around.distance});
  }
  if (player.zone === 'corridor') {
    if (door && !running && !inGallery(m.x,m.z)) {
      for (const lamp of lamps) {
        if (lamp.dead || lamp.brokenFlicker || Math.abs(lamp.x-door.x)>=3) continue;
        const spot={x:lamp.x,z:0};
        if ((spot.x-player.x)*(m.x-player.x)<=0 || Math.abs(spot.x-player.x)<=3.2) continue;
        const attention = door.confidence * (1 - .035 * Math.abs(lamp.x-door.x));
        // 她在赌玩家下次回访，最多把五秒花在赶往守位上。
        offer('guard',spot,attention,5,0,{code:door.code,lamp});
      }
    }
    if (!visible && !m.peek && Math.abs(direction)>.12) {
      for (const spot of corners) {
        const forward = (player.x-spot.watch.x)*spot.approach;
        if (forward <= 0 || direction * spot.approach >= 0 || publicSight(player,spot) ||
            !publicSight(player,spot.hand)) continue;
        const confidence = unit(Math.abs(direction)*1.95) * Math.exp(-forward/24);
        // 走路时有时间藏得更深；来人突然冲刺时仍须能及时赶到。
        const pace = Math.max(physics.walkSpeed,Math.abs(direction)*physics.sprintCorridorSpeed);
        offer('cover',spot,confidence,forward/pace,1.2,{pace});
      }
    }
  }
  return {chosen:best.kind,best,options};
}

// 有了落脚点以后继续观察。已付出的路程不再计入比较，轻微摇摆不换招。
// 已经听见/看见的近身机会逐帧处理，不必等下一次评分。
export function reconsiderCover(plan, player, m, intent, physics, visible) {
  const d = (player.x-plan.spot.watch.x)*plan.spot.approach;
  const forward = -intent.direction * plan.spot.approach;
  const approach = Math.max(forward*physics.sprintCorridorSpeed,physics.walkSpeed);
  const seconds = Math.max(0,d) / approach;
  const remaining = publicRoute(m,plan.spot).distance / physics.monsterStalkSpeed;
  const confidence = unit(forward*1.95) * Math.exp(-Math.max(0,d)/24);
  const score = utility({...plan,confidence,player:seconds,ghost:remaining},intent.backtrack);
  const chase = pursuit(dist(m,player),visible,false,0);
  // 刹住脚看墙角和真的退走有不同代价。已经站稳时等她露面，
  // 中途停下来也只会让她转追。走远、速度又反向才让她扑空。
  const reverse = d > plan.nearest + .2 && forward < -.04;
  const losing = plan.elapsed > .55 && score + .14 < chase;
  const exposed = visible && (!plan.arrived || dist(m,player) < 3.25);
  return {score,chase,seconds,d,reverse,
    pursue: exposed || d <= 0 || (!plan.arrived && (remaining >= seconds || (losing && !reverse))),
    abandon: losing && reverse};
}
