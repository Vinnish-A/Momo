import assert from 'node:assert/strict';
import { galleryStep, darkRun, handCatch } from '../../site/js/tower-pursuit.js';
import { resolveGallery, gallery } from '../../site/js/tower-gallery.js';

const {west, middle, z:rail} = gallery;
const hall = (x,z) => ({x,z});
const points = [[west,0],[middle,0],[-8,0],[6,0],[west,3],[middle,2],[-18.9,4.6],[-1.7,4.7],
  [-19.4,5.28],[-1.2,5.26],[-14,5.25],[-17,rail],[-8,6.4],[middle,rail],[west,rail]];
// 外廊近端走最近的门。两边都刚推入门口，反过来横穿主廊更短。
assert.equal(galleryStep({x:-15,z:0},-16,rail,hall).x,west);
assert.equal(galleryStep({x:5,z:0},-6,rail,hall).x,middle);
assert.deepEqual(galleryStep({x:west,z:2.6},middle,2,hall),{x:west,z:0});
for (const speed of [1.05,2.1,3.55]) for (const dt of [1/60,.05]) {
  for (const [sx,sz] of points) for (const [x,z] of points) {
    let m = {x:sx,z:sz}, budget=60;
    while (Math.hypot(m.x-x,m.z-z) > .025) {
      const t=galleryStep(m,x,z,hall);
      const d=Math.hypot(m.x-t.x,m.z-t.z), step=Math.min(dt*speed,d);
      assert(d>.02 && (budget-=step)>0, 'stuck '+[sx,sz]+' → '+[x,z]+' at '+[m.x,m.z]);
      const nx=m.x+step*(t.x-m.x)/d, nz=m.z+step*(t.z-m.z)/d;
      m=resolveGallery(m.x,m.z,nx,nz,12.8) || hall(nx,Math.min(Math.abs(nx)>18?2.05:Math.abs(nx)<2.2?1.25:.6,nz));
    }
  }
}

for (const hz of [20,30,60,144]) for (const dir of [-1,1]) {
  const m={x:0,y:12.8,z:0,speed:2.1,floor:5,mode:'chase'};
  const dt=1/hz, normal=m.speed*dt;
  let seen=false, lit=false, broken=false, edge=Infinity;
  const dash=darkRun((x,y,z,floor,steady)=> (lit||Math.abs(x)>=edge) && !(steady&&broken),()=>seen);
  const stride=(dx=10*dir,dz=0,clear=true,delay=0)=>dash.stride(m,dx,dz,dt,clear,delay);
  for (const args of [[4],[16],[1,8],[8,0,false],[8,0,true,.3]]) assert.equal(stride(...args),normal);
  for (const key of ['onStairs','stumble']) {
    m[key]=true; assert.equal(stride(),normal); m[key]=false;
  }
  m.mode='stalk';assert.equal(stride(),normal);m.mode='chase';
  seen=true;assert.equal(stride(),normal);seen=false;
  lit=true;assert.equal(stride(),normal);lit=false;
  const frames=Math.ceil(.7*hz);
  for(let i=0;i<frames;i++) {
    const step=stride();
    assert(step>normal && step<=3.8/.7*dt+1e-9);
    m.x+=dir*step;
  }
  assert(Math.abs(m.x*dir-3.8-(frames*dt-.7)*m.speed)<1e-8);
  m.x+=dir*normal;
  assert.equal(stride(),normal);
  lit=broken=true;assert.equal(stride(),normal);
  lit=false;assert.equal(stride(),normal);
  lit=true;broken=false;assert.equal(stride(),normal);
  lit=false;assert(stride()>normal);
  dash.stop();assert.equal(stride(),normal);
  dash.reset();edge=Math.abs(m.x)+normal*1.2;assert.equal(stride(),normal);
  edge=Infinity;dash.reset();assert(stride()>normal);
  seen=true;assert.equal(stride(),normal);
  seen=false;assert.equal(stride(),normal);
}
console.log('PASS 外廊双向寻路，20/30/60/144 Hz 暗段距离、视线、转角、抢亮和坏灯');

// 低帧率下，两次采样在肩膀外，掠过的线段仍能碰到玩家。不能跨硬直或跨次借用前一帧。
{
  const m={x:1.2,y:0,z:0,floor:1}, s={monster:m,px:0,py:0,pz:0,floor:1};
  const point={x:.29,y:1.45,z:.10}, motion={grasp:[{point}],pursuitReach:{}};
  let clear=true;
  const test=handCatch(.30,1.66,()=>clear);
  const touch=(z,enabled=true)=>{point.z=z;return test(motion,s,enabled);};
  assert(!touch(.10));
  assert(touch(-.10));
  motion.pursuitReach={};
  assert(!touch(.10));
  assert(!touch(0,false));
  assert(!touch(-.10));
  clear=false;
  assert(!touch(0));
  clear=true;
  assert(!touch(.10));
  s.floor=2;
  assert(!touch(0));
  s.floor=1;
  point.y=.3;
  assert(!touch(0));
  point.y=1.45;
  point.x=.31;
  motion.pursuitReach={};
  assert(!touch(0));
  point.x=.29;
  assert(touch(0));
  motion.grasp=null;
  assert(!touch(0));
}
console.log('PASS 扑抓扫过肩缘、侧闪、隔墙、跨层、低手、收手和硬直');
