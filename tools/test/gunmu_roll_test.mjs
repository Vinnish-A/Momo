import assert from 'node:assert/strict';
import {test} from 'node:test';
import {gunmuRoll} from '../../Motions/site/motions/gunmu_roll.js';

const {sample, duration, teeth, radius}=gunmuRoll;

test('首页封面无滚木，全天每隔三至五分钟交替滚过',()=>{
  assert.equal(sample(8.4),null);
  let last=0,dir=0;
  for(let t=1;t<=86400;t++){
    if(!sample(t) || sample(t-1))continue;
    const next=Math.sign(sample(t+.1).x-sample(t).x);
    assert.ok(t-last>=180 && t-last<=300);
    assert.ok(next && next!==dir);
    last=t;dir=next;
  }
  assert.ok(86400-last<300);
});

test('钉尖轮流接地，越过地面的弧度与位移匹配，滚动轨迹避开椅子',()=>{
  const start=214;
  assert.equal(sample(start-.01),null);
  let previous;
  for(let i=0;i<duration*240;i++){
    const {x,y,z,spin,yaw}=sample(start+i/240);
    let lowest=Infinity,index,px,pz;
    for(let j=0;j<teeth;j++){
      const a=spin+j*2*Math.PI/teeth;
      const height=y-radius*Math.cos(a);
      if(height<lowest){
        lowest=height;
        index=j;
        px=x-radius*Math.sin(a)*Math.sin(yaw);
        pz=z-radius*Math.sin(a)*Math.cos(yaw);
      }
    }
    assert.ok(Math.abs(lowest)<1e-8);
    if(previous?.index===index)assert.ok(Math.hypot(px-previous.px,pz-previous.pz)<1e-8);
    previous={index,px,pz};
    // 右前椅脚的外沿最靠近滚动通道，计入椅子转角、车木半径和 1 cm 余量。
    const foot=.205*Math.sin(.31+.235)+.208*Math.cos(.31+.235)+.020;
    assert.ok(x*Math.cos(yaw)-z*Math.sin(yaw)-.415>foot+.01);
  }
  const mid=sample(start+1.5);
  assert.equal(sample(start+duration+.01),null);
  assert.deepEqual(sample(start+1.5),mid);
});
