import assert from 'node:assert/strict';
import {Hunt, doorX, stairSample, dialSample, MAILBOX, KEYPAD} from '../../site/glory/hunt.mjs';

import {WASHROOM,washroomRects} from '../../Motions/site/fixtures/glory/washroom.mjs';

const rooms=Array.from({length:108},(_,i)=>100*(1+Math.floor(i/18))+i%18+1).filter(x=>x!==314);
const race=(room,{key=true,address=true,...options}={})=>new Hunt({
  room,digits:key?'5371':null,destination:address?room:null,...options
},WASHROOM);
function advance(h,seconds,dx=0,dt=1/30){
  for(let n=0;n<Math.round(seconds/dt)&&!h.outcome;n++)h.step(dt,dx);
}
function straight(h,seconds,dt=1/30){
  for(let n=0;n<Math.round(seconds/dt)&&!h.outcome;n++){
    h.step(dt,-1);
    h.touch();
  }
  return h.outcome==='seize';
}
const stats=[];
for(const address of [true,false])for(const key of [true,false])for(const detour of [0,12]){
  const times=[],exits=new Set();
  let automaticLoss=0,grab=0;
  for(const room of rooms){
    const cfg={address,key,detour};
    const h=race(room,cfg);
    if(h.outcome)automaticLoss++;
    assert.equal(h.place(0,h.floor,h.number),false);
    advance(h,280,0,.1);
    assert.equal(h.outcome,'deliver',room);
    assert.equal(h.runner.floor,h.floor);
    assert.ok(Math.abs(h.runner.x-doorX(h.number))<1e-6);
    assert.equal(Math.sign(h.runner.z),h.number<=9?-1:1);
    if(!address)assert.ok(h.visited.has(room),'runner skipped the door '+room);
    if(h.route.length)exits.add(h.route[0]);
    h.touch();
    assert.equal(h.outcome,'deliver');
    times.push(h.time);
    if(straight(race(room,cfg),4.6))grab++;
  }
  assert.equal(automaticLoss,0);
  if(!key&&!detour)assert.equal(grab,0);
  if(address)assert.equal(exits.size,2);
  stats.push({key,address,detour,rooms:times.length,automaticLoss,grab,
    fastest:+Math.min(...times).toFixed(2),slowest:+Math.max(...times).toFixed(2)});
}
assert.equal(rooms.length,107);
console.table(stats);

// Repeated keys still produce distinct presses. No extra press when the arm relaxes.
for(const dt of [1/60,1/30,1/15,.12]){
  const pressed=[];
  let prior=-1;
  for(let s=0;s<3;s+=dt){
    const d=dialSample('9001',s);
    if(d.key!==-1){
      assert.equal(d.weight,1);
      assert.equal(d.z,-1.345);
      if(prior===-1)pressed.push(d.key);
    }
    prior=d.key;
  }
  assert.deepEqual(pressed,[9,0,0,1]);
  assert.equal(dialSample('9001',2.95).weight,0);
}

for(const t of [.68,1.36,2.04]){
  const a=dialSample('1930',t-.0001), b=dialSample('1930',t+.0001);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.0001);
  assert.ok(a.z>-1.3 && b.z>-1.3);
}
// Real first-floor interactions and counterplay. An informed runner skips the mailboxes.
for(const key of [true,false]){
  const h=race(609,{key});
  let mail=false,lock=false;
  for(let i=0;i<500&&h.gate!=='open';i++){
    h.step(.02);
    if(h.contact){
      const target=h.gate==='mail'?MAILBOX:KEYPAD;
      assert.ok(Math.hypot(h.runner.x-target.x,h.runner.z-target.z)<.01);
      if(h.mailOpen>.95)mail=true;
      if(h.gate!=='mail')lock=true;
    }
  }
  assert.equal(h.gate,'open');
  assert.equal(mail,!key);
  assert.ok(lock);
}
const pursuit=race(609,{key:false,address:false});
assert.equal(straight(pursuit,11),false);
assert.equal(pursuit.counter,1);
assert.ok(pursuit.runner.stairs);
const trap=race(609,{key:false,address:false});
assert.equal(trap.place(2,1,7),false);
assert.equal(trap.place(2,3,14),false);
assert.equal(trap.place(2,1,3),true);
assert.equal(trap.place(2,2,3),false);
assert.equal(trap.traps[2].at,2.5);
assert.equal(straight(trap,11),true);
assert.equal(trap.activeTrap,2);
assert.equal(trap.identified.has(103),true);
assert.equal(race(102,{detour:26}).outcome,'deliver');
assert.ok(straight(race(109),10));
const outside=race(108);
assert.equal(outside.climb(-1),false);
outside.me.x=0;
assert.equal(outside.climb(1),false);
outside.step(3.25,1,0,true);
assert.ok(Math.abs(outside.time-1)<1e-6);
assert.equal(outside.slow,0);
assert.equal(outside.climb(1),false);

// Each stair has an ascending and descending flight, with a real interval on
// the landing. Local eye height wraps once, absolute world height is continuous.
for(const side of [-1,1]){
  const h=race(601);
  for(const dir of [1,-1]){
    h.me.x=side*17;
    const from=h.me.floor;
    assert.ok(h.climb(dir));
    const stair=h.me.stairs;
    const first=stairSample(stair,stair.start+.25*stair.duration);
    const last=stairSample(stair,stair.start+.75*stair.duration);
    assert.equal(first.floor,from);
    assert.equal(last.floor,from+dir);
    assert.equal(Math.sign(first.z),-side*dir);
    assert.equal(Math.sign(last.z),side*dir);
    assert.ok(Math.abs(first.x)>18&&Math.abs(last.x)>18);
    let worldY=0;
    for(let i=0;i<=100;i++){
      const p=stairSample(stair,stair.start+i/100*stair.duration);
      const yy=p.y+(p.floor-from)*2.898;
      assert.ok(Math.abs(yy-worldY)<.07);
      worldY=yy;
    }
    h.step(.12);
    assert.equal(h.climb(dir),false);
    assert.equal(h.touch(),false);
    h.step(3.3);
    assert.equal(h.me.stairs,null);
    assert.equal(h.me.floor,from+dir);
  }
}
// The same structural openings are used by the WebGL hall. Sample even
// between waypoints, including turns at a low frame rate.
const wet=washroomRects();
const inside=({x,z})=>z<=WASHROOM.wall||wet.some(r=>
  x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);
const near=(a,b)=>Math.abs(a-b)<1e-6;
const {left,right,corner,wall,back}=WASHROOM;
const middle=(left+right)/2;
const water=race(109).wash;
for(const from of [left,right]){
  const to=from===left?right:left;
  const side=Math.sign(to-from);
  const me={x:from,z:0};
  water.move(me,0,10);
  assert.ok(me.z<back&&me.z>corner);
  water.move(me,side*2,0);
  water.move(me,0,-2);
  assert.ok(me.z>corner,'shoulder clipped through centre wall');
  for(const point of water.wayOut(me)){
    assert.ok(water.clear(me,point)&&inside(point),'camera went through a wall');
    Object.assign(me,point);
  }
  assert.equal(me.z,0);
  me.x=from;
  water.move(me,0,2.1);
  water.move(me,side*10,0);
  assert.ok(Math.abs(me.x-from)<WASHROOM.width/2,'escaped through the jamb');
  water.move(me,0,2);
  water.move(me,side*10,0);
  assert.ok(Math.abs(me.x-to)<WASHROOM.width/2);
  water.move(me,0,-5);
  assert.ok(me.z<0,'cannot leave second opening');
  water.move(me,middle-me.x,0);
  water.move(me,0,4);
  assert.ok(me.z<wall,'entered through a closed front door');
}
for(const dt of [1/60,.12])for(const floor of [1,2,3,4,5,6])for(const east of [true,false]){
  const h=race(100*floor+(east?9:1));
  const start=east?left:right, end=east?right:left, dir=east?1:-1;
  h.gate='open';
  Object.assign(h.runner,{floor,x:start-dir});
  Object.assign(h.me,{floor,x:start-7*dir});
  h.stare=3.1;
  let entered=false,broke=false,emerged=false;
  for(let i=0;i<Math.ceil(6/dt);i++){
    const prev={...h.runner};
    h.step(dt);
    const b=h.runner;
    assert.ok(inside(b)&&h.wash.clear(prev,b));
    assert.ok(Math.hypot(prev.x-b.x,prev.z-b.z)<dt*3.61);
    if(b.z>wall&&near(b.x,start))entered=true;
    if(entered&&b.z>corner&&!h.stare&&h.distance===Infinity)broke=true;
    if(broke&&b.z>wall&&near(b.x,end))emerged=true;
    if(emerged&&b.z<wall)break;
  }
  assert.ok(emerged && h.runner.z<wall && h.washed.has(floor));
  advance(h,60);
  assert.equal(h.outcome,'deliver');
}
const hidden=race(109);
hidden.gate='open';
Object.assign(hidden.me,{x:4,z:1.1});
Object.assign(hidden.runner,{x:2,z:1.8});
hidden.dark=10;
assert.equal(hidden.distance,Infinity);
assert.equal(hidden.touch(),false,'blackout cannot extend reach through a wall');
hidden.dark=0;
hidden.repel();
assert.equal(hidden.counter,0,'runner looked through a wall');
Object.assign(hidden.me,{x:3.4,z:1.12});
Object.assign(hidden.runner,{x:2.34,z:2});
assert.equal(hidden.touch(),false,'caught through a doorway corner');
hidden.me.x=2;
assert.ok(hidden.canTouch);
hidden.me.z=0;
hidden.runner.z=2.5;
hidden.repel();
assert.equal(hidden.counter,1);
const blocked=race(109);
blocked.gate='open';
blocked.runner.x=left-1;
blocked.me.x=right;
advance(blocked,3);
assert.ok(blocked.bypassPath.reversed,'watched exit was not abandoned');
advance(blocked,2.5);
assert.ok(!blocked.bypassPath&&blocked.runner.x<right&&blocked.runner.z===0);
advance(blocked,25);
assert.equal(blocked.outcome,'deliver','repeated reversals trapped the runner');
const blackout=race(109);
blackout.gate='open';
blackout.runner.x=left-1;
blackout.me.x=right;
blackout.dark=2;
advance(blackout,1);
assert.equal(blackout.washed.size,0,'runner spotted a pursuer in a blackout');
const unwatched=race(109);
unwatched.gate='open';
unwatched.runner.x=left-1;
advance(unwatched,4);
assert.equal(unwatched.washed.size,0,'empty corridor caused an unnecessary detour');

// Move between floors, walking into and out of either passage. With no
// final grab, even an uninformed runner must resume checking skipped doors.
let bypasses=0;
for(const room of rooms)for(const address of [false,true])for(const entry of [left,right]){
  const h=race(room,{address,key:room%2===1});
  const a=h.me,b=h.runner;
  while(h.time<360&&!h.outcome){
    const same=a.floor===b.floor;
    if(!same)h.climb(Math.sign(b.floor-a.floor));
    const dx=!same?Math.sign(a.x||1):Math.abs(entry-a.x)>.12?Math.sign(entry-a.x):0;
    h.step(.1,dx,dx===0?Math.sign(Math.cos(h.time*1.3)):0);
    assert.ok(inside(a)&&(h.progress||inside(b)));
  }
  assert.equal(h.outcome,'deliver',room);
  bypasses+=h.washed.size;
}
assert.ok(bypasses>0);
console.log('Washroom routes used in 428 interception attempts:',bypasses);

const offer=race(412,{offered:true,detour:20});
advance(offer,5);
assert.equal(offer.offering,0);
advance(offer,1,-1);
assert.ok(offer.distance>=.95);
assert.equal(offer.touch(),false);
advance(offer,1.7,-1);
assert.equal(offer.offering,1);
assert.equal(offer.touch(),true);
assert.equal(offer.refuse(),false);
assert.equal(offer.touch(),false);
advance(offer,.25);
assert.equal(offer.outcome,'');
assert.ok(offer.handover>.3&&offer.handover<.9);
advance(offer,.5);
assert.equal(offer.outcome,'meet');
const breach=race(102,{offered:true});
advance(breach,3,-1);
assert.ok(breach.canTouch);
assert.ok(breach.refuse());
assert.equal(breach.touch(),false);
assert.equal(breach.refuse(),false);
assert.equal(breach.offering,0);
assert.equal(straight(breach,6),true);
assert.equal(breach.outcome,'seize');
console.log('OK: double-door washroom, two stairways, 107 destinations, actual entry points, attack, consent and transfer');
