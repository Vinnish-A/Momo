// 以真实楼层坐标检查外廊行走、视线和实际建出的墙体。独立于房号和剧情状态。
import assert from 'node:assert/strict';
import * as THREE from '../../site/vendor/three/three.module.js';
import { gallery as g, buildGallery, resolveGallery, inGallery, gallerySight } from '../../site/js/tower-gallery.js';

const material = new THREE.MeshBasicMaterial();
const M = Object.fromEntries(['stairConcrete','stairDadoWall','shortWall','skirtingDark',
  'stairRainWindow','pipeMetal','rustedIron'].map(key => [key, material]));
const fy = 12.8;
const root = new THREE.Group();
buildGallery(THREE, root, M, (x,y,w,d) => {
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);
  slab.rotation.x = -Math.PI/2;
  slab.position.set(x,y,0);
  return slab;
}, fy, 2.74, 3.2);
root.updateMatrixWorld(true);

function obstructed([x,z], [tx,tz]) {
  const delta = new THREE.Vector3(tx-x,0,tz-z), dist = delta.length();
  const ray = new THREE.Raycaster(new THREE.Vector3(x, fy+1.57, z),delta.normalize(),0,dist);
  return ray.intersectObject(root).length > 0;
}

for (const [a,b,clear] of [
  [[g.west,0],[g.west,g.z],true],
  [[g.middle,0],[g.middle,g.z],true],
  [[g.west,g.z],[g.middle,g.z],true],
  [[g.west,3],[g.middle,3],false],
  [[g.middle,2.8],[-8,g.z],false],
  [[g.west,3],[-10,g.z],false],
  [[g.middle,g.z],[-.1,0],false],
  [[-19.15,0],[-18.1,3.5],false],
  [[-19.15,0],[-20.8,4],false],
  ...[-15.6,-11.8,-8,-4.2].map(x=>[[x,0],[x,g.z],false])
]) {
  for(const [u,v] of [[a,b],[b,a]]) {
    assert.equal(gallerySight(...u,...v),clear,'sight '+u+' → '+v);
    assert.equal(!obstructed(u,v),clear,'wall mesh '+u+' → '+v);
  }
}
assert(gallerySight(g.middle,-4.3,g.middle,g.z));
assert(!gallerySight(0,-4.3,g.middle,g.z));
assert(!gallerySight(-4.2,0,g.middle,1.7));

// 0.05 秒碰撞步上限，覆盖快走、冲刺、追赶和短冲。两头都能进、都能退。
for (const speed of [1.5,2.1,3.1,3.55,3.8/.7]) {
  const step = speed * .05;
  for (const [a,b] of [[g.west,g.middle],[g.middle,g.west]]) {
    const gate = a === g.west ? g.westGate : g.middleGate;
    let x=a,z=gate-.30;
    for (const [tx,tz] of [[a,g.z],[b,g.z],[b,(b===g.west?g.westGate:g.middleGate)-.29]]) {
      while (Math.hypot(tx-x,tz-z) > .00001) {
        const p=resolveGallery(x,z,x+Math.max(-step,Math.min(step,tx-x)),z+Math.max(-step,Math.min(step,tz-z)),fy);
        assert(p && inGallery(p.x,p.z) && p.zone==='gallery' && p.y===fy && p.floor===5);
        assert(Math.hypot(p.x-x,p.z-z) > 0, 'stuck '+x+','+z);
        x=p.x;z=p.z;
      }
    }
    assert.equal(resolveGallery(x,z,x,z-step,fy),null,'exit');
    for(const sign of [-1,1]) {
      const p=resolveGallery(a,3,a+sign*3,3,fy);
      assert(p && inGallery(p.x,p.z));
      assert(Math.abs(p.x-a)<=.50001);
      assert.equal(resolveGallery(p.x,p.z,p.x+sign*step,p.z,fy).x,p.x);
    }
  }
}
// 两侧门边与原有斜墙相交，必须在碰到斜墙之前接住行走者。
for (const [x,limit] of [[-18.89,1.99],[-18.8,1.9],[-1.74,1.16],[-1.7,1.2]]) {
  assert(!inGallery(x,limit));
  const p=resolveGallery(x,limit,x,limit+.025,fy);
  assert(p && inGallery(p.x,p.z),'blocked at x='+x);
  assert.equal(resolveGallery(x,p.z,x,limit,fy),null,'cannot return at x='+x);
}
for (const x of [-15.6,-11.8,-8,-4.2]) {
  const end=resolveGallery(x,5.26,x,5.08,fy);
  assert(Math.abs(end.z-5.25)<1e-6,'inside wall');
  assert.equal(resolveGallery(x,4.1,x,4.2,fy),null,'no entrance through a dwelling');
}
assert(Math.abs(resolveGallery(-8,6.44,-8,6.6,fy).z-6.45)<1e-6,'railing');
console.log('PASS 两端通行、门柱、栏杆、住户后墙、屏蔽视线与实景网格');
