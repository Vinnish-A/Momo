import assert from 'node:assert/strict';
import { canReachLanding, chooseHunt, reconsiderCover } from '../../site/js/tower-strategy.js';
import { gallery } from '../../site/js/tower-gallery.js';

const physics = {
  walkSpeed: 1.5, sprintStairSpeed: 2.1, sprintCorridorSpeed: 3.1, monsterLosAccelDelay:3,
  staminaMax: 7, staminaRegenTime: 1.5, monsterStalkSpeed: 3.55, monsterTurnStun: .5,
};

const ghost = (x,z,mode='chase') => ({x,z,mode,losDuration:0,stunTimer:0});
const player = (x,z,zone='corridor') => ({x,z,zone,stamina:7});
function compare(p, m, forecast, extra={}) {
  const result = chooseHunt({player:p,m,physics,intent:{backtrack:0,direction:0,...forecast},
    visible:false,lamps:[],freeze:0,lit:()=>false,washOpen:true,...extra});
  assert.equal(result.options[0].kind,'chase');
  assert(result.options.every(o=>Number.isFinite(o.score) && (o.late || o.score<=result.best.score)));
  assert(!result.best.late);
  return result;
}

for (const s of [-1,1]) {
  const stairs = {px:s*21.6,pz:-1.25,stamina:7,monster:ghost(s*9,0)};
  const landing = freeze => canReachLanding(stairs,physics,s*13.15,freeze);
  assert(landing(0));
  assert(!landing(.9));
  stairs.monster.x = -s*10;
  assert(!landing(0));

  const p = player(s*1.34,-2.81,'washroom');
  const wash = (confidence,x=3.26) => compare(p,ghost(s*x,-.26),
    {wash:{entry:s*1.25,exit:-s*1.25,confidence}});
  assert.equal(wash(.55).chosen,'wash');
  assert.equal(wash(.2).chosen,'chase');
  assert(wash(.95,8).options[1].late);
  assert.equal(wash(.95,-3).chosen,'chase');
  const full=wash(.8).best;
  p.stamina=0;
  const empty=wash(.8).best;
  assert(full.player<empty.player);
  assert.equal(full.ghost,empty.ghost);

  const from = player(s*11.2,0), m = ghost(s*1.25,-2.1,'away');
  const toward = {direction:-s*1.5/3.1};
  const plan = compare(from,m,toward).best;
  assert.equal(plan.kind,'cover');
  assert(plan.hidden && plan.spot.x*s>0 && plan.spot.z<0);
  const bright = compare(from,m,toward,{lit:()=>true});
  assert(bright.best.score<plan.score);
  assert.equal(compare(from,m,{direction:s*.48}).chosen,'chase');
  const late = compare(player(s*5.5,0),ghost(s*1.25,-4.5),{direction:-s});
  assert.equal(late.chosen,'chase');
  assert(late.options.some(o=>o.kind==='cover' && o.late));
  const review = (elapsed,direction) => reconsiderCover({...plan,nearest:5,arrived:true,elapsed},
    player(s*9,0),plan.spot,{direction,backtrack:.4},physics,false);
  assert(!review(.3,s*.4).abandon);
  assert(review(1,s*.4).abandon);
  assert(!review(1,0).abandon);
  const sprint = compare(from,m,{direction:-s});
  assert.equal(sprint.chosen,'cover'); // 她已经在前面，来得及先躲好
  assert(sprint.best.ghost<sprint.best.player);

  const door = {code:'0505',x:s*6,z:-.9,confidence:.85};
  const lamps = [{x:s*5.5}];
  const guard = (x,lamps) => compare(from,ghost(s*x,0,'stalk'),{door},{visible:true,lamps});
  assert.equal(guard(3,lamps).chosen,'guard');
  assert.equal(guard(3,[{x:s*5.5,dead:true}]).chosen,'chase');
  assert.equal(guard(15,lamps).chosen,'chase');
  const race = compare(from,m,{door,...toward},{lamps});
  assert(race.options.some(o=>o.kind==='guard') && race.options.some(o=>o.kind==='cover'));
  const chase = compare(from,ghost(s*9,0),{door,...toward},{visible:true,lamps});
  assert.equal(chase.chosen,'chase');
}

for (const [entry,exit] of [[gallery.middle,gallery.west],[gallery.west,gallery.middle]]) {
  const p = player(entry,3,'gallery');
  const lap = (confidence,freeze=0) => compare(p,ghost(entry,0),{gallery:{entry,exit,confidence}},{freeze});
  assert.equal(lap(.2).chosen,'chase');
  const cut = lap(.78).best;
  assert.equal(cut.kind,'gallery');
  assert.equal(cut.spot.x,exit);
  assert(lap(.99,5).options[1].late);
  p.stamina=0;
  assert(lap(.78).best.player>cut.player);
}
console.log('PASS 东西双向直追、上下楼、出口置信度、体力与迟到、墙角遮挡与反悔、灯位和多候选比较');
