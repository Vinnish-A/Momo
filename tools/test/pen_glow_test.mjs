import assert from 'node:assert/strict';
import { penSignal, doorCue } from '../../site/js/pen-glow.js';

for (const side of [-1,1]) {
  const real = {x:-8, z:side*.90, floor:4};
  const across = {...real, z:-real.z, isAdjacentTrueDecoy:true};
  const trap = {...real,x:real.x+3.8,isTrapRoom:true};
  const ordinary = {...real,x:11.8};
  const rooms = [across,trap,ordinary,real];
  const state = {trueTargetRoom:real, zone:'corridor', floor:4, px:real.x, pz:0,
    lookBackBlend:0, reverseSenseActive:false, yaw:side<0?0:Math.PI};
  const signal = patch=>penSignal({...state,...patch},rooms);
  const strength = patch=>signal(patch)?.strength ?? 0;
  assert.equal(strength({}),1);
  assert.equal(strength({px:real.x+.5}),0);
  assert(strength({px:real.x+.36})>0 && strength({px:real.x+.36})<1);
  assert.equal(strength({pz:-side*.35}),0);
  assert.equal(strength({floor:3}),0);
  assert.equal(strength({px:ordinary.x}),0);
  for(const zone of ['gallery','stair','open_room','washroom','target_room','easter_0314'])
    assert.equal(signal({zone}),null);
  for(const reverseSenseActive of [false,true]) {
    const nearDoor={...state,reverseSenseActive};
    const turned={...nearDoor,lookBackBlend:1};
    for(const dir of [-1,1]) for(let i=-720;i<=720;i++) {
      const px=i/40, yaw=dir*Math.PI/2;
      for (const pz of [-.60,0,.60]) assert.equal(signal({reverseSenseActive,yaw,px,pz}),null);
    }
    assert.equal(strength(nearDoor),reverseSenseActive?0:1);
    assert.deepEqual(signal(turned),{strength:1,trap:!reverseSenseActive});
    assert.deepEqual(signal({...nearDoor,px:trap.x}),{strength:1,trap:!reverseSenseActive});
    assert.equal(doorCue(nearDoor,real),reverseSenseActive?'cold_silent':'true_target');
    assert.equal(doorCue(nearDoor,across),reverseSenseActive?'true_target':'trap');
    assert.equal(doorCue(nearDoor,{...trap,floor:2}),'trap');
    assert.equal(doorCue(nearDoor,{...trap,isEasterEggReserved:true}),'empty');
    across.unlocked=true;
    assert.equal(signal(turned),null);
    across.unlocked=false;
  }
  // 两扇门的起光边界完全相同，站在同一位置没有距离差可利用。
  for(let i=-30;i<=30;i++){
    const dx=i/50;
    assert(Math.abs(strength({px:real.x+dx})-strength({px:trap.x+dx}))<1e-12);
  }
  trap.isUnclosedEasterRoom=true;
  assert.equal(signal({px:trap.x}),null);
  real.unlocked=true;
  assert.equal(signal({}),null);
}
console.log('PASS 双向全廊三条跑线、真假门同范围、捷径、对门、异层与推门后');
