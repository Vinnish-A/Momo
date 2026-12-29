// 不开浏览器，先核对她能不能赶上以及她是依据什么记住一扇门。
import assert from 'node:assert/strict';
import { canReachLanding, doorVisits, washPlan } from '../../site/js/tower-strategy.js';

const physics = {
  walkSpeed: 1.5, sprintStairSpeed: 2.1, sprintCorridorSpeed: 3.1,
  staminaMax: 7, staminaRegenTime: 1.5, monsterStalkSpeed: 3.55,
};

const visits = doorVisits();
const p = { floor: 5, zone: 'corridor', px: 8, pz: -.5 };
const door = { floor: 5, code: '0505', x: 8, z: -.9 };
visits.listen({...door, floor: 4, code: '0405'});
visits.observe(.1, {...p, floor: 4});
visits.observe(.1, p);
assert.equal(visits.target(), null);
visits.listen(door);
for (let i=0; i<20; ++i) {
  p.px = 8 + .5 * Math.sin(i);
  visits.observe(.1, p);
  visits.listen(door);
}
assert.equal(visits.target(), null);
visits.observe(1, {...p, px: 11.2});
visits.observe(1, {...p, px: 8, zone: 'open_room'});
assert.equal(visits.target(), null);
visits.observe(1, {...p, px: 8});
assert.equal(visits.target().code, '0505');
visits.observe(1, {...p, px: 4.2});
visits.listen({...door, code: '0507', x: 4.2});
visits.observe(1, {...p, px: 8});
visits.observe(1, {...p, px: 4.2});
assert.equal(visits.target().code, '0507');
// 换查一户把旧记录剩余时间减半，505 先过期。507 在原地不能重复消费。
visits.target().ready = false;
visits.observe(21, {...p, px: 4.2});
visits.observe(1, p);
assert.equal(visits.target(), null);
visits.observe(46, p);
assert.equal(visits.target(), null);
visits.listen(door);
visits.reset();
visits.observe(1, {...p, px: 12});
visits.observe(1, p);
assert.equal(visits.target(), null);

for (const side of [-1,1]) {
  const player = {px: side*21.6, pz: -1.25, stamina: 7, monster:{x: side*9,z:0,stunTimer:0}};
  const landing = freeze => canReachLanding(player, physics, side*13.15, freeze);
  assert(landing(0));
  assert(!landing(.9));
  player.monster.x = -side*10;
  assert(!landing(0));

  const crossing = {px:side*1.25,pz:-2.8,stamina:6,monster:{x:side*3,z:-.5}};
  const plan = previous => washPlan(crossing, physics,{x:-side*.71,z:-1.24},previous,.6);
  assert(plan('through').cut);
  assert(!plan('back').cut);
  crossing.monster.x=side*8;
  assert(!plan('through').cut);
  const full=plan('through');
  crossing.stamina=0;
  const empty=plan('through');
  assert(full.player<empty.player);
  assert.equal(full.ghost, empty.ghost);
}
console.log('PASS 贴门与折返，双向楼梯与水房路程，剩余体力与上次出口');
