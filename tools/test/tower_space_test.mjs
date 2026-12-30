import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gallery, resolveGallery} from '../../site/js/tower-gallery.js';
import {publicRoute, publicStep, publicSight, publicExits, coverSpots} from '../../site/js/tower-space.js';

// 直接运行游戏的移动解算器。把两排门都设成打开的空屋，斜切进任意一间都失败。
const page = readFileSync(new URL('../../site/play/tongzilou.html', import.meta.url), 'utf8');
function source(start, end) {
  const a = page.indexOf(start), b = page.indexOf(end,a);
  assert(a >= 0 && b > a, start);
  return page.slice(a,b);
}
const resolve = new Function('gallery','resolveGallery', `
  ${source('const BUILDING = {','const PHYSICS = {')}
  const roomsList = BUILDING.bayXs.flatMap(x => ['odd','even'].map(side => ({
    floor:5, x, side, isUnclosedEasterRoom:true, doorAngle:1
  })));
  function applyRoomInteriorFurnitureCollision() { throw Error('entered room'); }
  ${source('function resolveWalkablePosition(', '/* ====')}
  return resolveWalkablePosition;
`)(gallery,resolveGallery);

const {west,middle,z:rail} = gallery;
const pt = (x,z) => ({x,z});
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const eps = 1e-7;
const spots = coverSpots(), exits = publicExits();
assert.equal(exits.length,6);
assert.equal(new Set(spots.map(p => p.id)).size,spots.length);
assert.equal(spots.filter(p => p.kind === 'hall').length,8);
for (const p of spots) {
  assert(dist(p,p.hand) < .6);
  if (p.kind === 'hall') {
    const approach = pt(8*Math.sign(p.x),0);
    assert.equal(p.approach, Math.sign(approach.x-p.x));
    assert(!publicSight(approach,p));
    assert(publicSight(approach,p.hand));
    assert(publicSight(p.watch,p));
  }
}
for (const [a,b,clear] of [
  [pt(west,0),pt(middle,0),true],
  [pt(west,rail),pt(middle,rail),true],
  [pt(west,2),pt(-10,rail),false],
  [pt(middle,2),pt(-10,rail),false],
  [pt(middle,-4.4),pt(middle,rail),true],
  [pt(-1.45,-3.4),pt(1.45,-3.4),true],
  [pt(0,-1.74),pt(0,-1.14),false],
  [pt(1.25,-2),pt(-1.25,0),false],
  [pt(14.8,-.4),pt(18.9,-2.04),false],
  [pt(-14.8,.4),pt(-18.9,2.04),false]
]) {
  assert.equal(publicSight(a,b),clear, JSON.stringify([a,b]));
  assert.equal(publicSight(b,a),clear);
}
for (const [x,z] of [[8,1.4],[-4.2,-1],[0,-1.5],[0,-3.4],[0,3],[20.2,1.25],[20,0],[west,7]]) {
  const bad = pt(x,z), good = pt(0,0);
  for (const [a,b] of [[bad,good],[good,bad],[bad,bad]]) {
    assert.deepEqual(publicRoute(a,b),{distance:Infinity, turns:0, points:[]});
  }
}
const straight = publicRoute(pt(west,0),pt(middle,0));
assert.equal(straight.distance,middle-west);
assert.equal(straight.turns,0);
assert.equal(straight.points.length,2);
assert.equal(publicRoute(pt(middle,3),pt(middle,-4.5)).turns,0);
for (const z of [-1.09,-1.34]) {
  const start = pt(1.25,z);
  assert(dist(start,publicRoute(start,pt(1.25,-4.1)).points[1]) > .02);
}
// 两口附近沿主廊更快。指定经雨棚横廊时，双方估价要包含实际绕行路程。
const westGate = pt(west,2.5), middleGate = pt(middle,2.5);
const short = publicRoute(westGate,middleGate);
const long = publicRoute(westGate,middleGate,{via:[pt((west+middle)/2,rail-.6)]});
assert(short.points.some(p => p.z <= .6) && short.distance < long.distance);
assert(long.points.every(p => p.z >= 2.5) && long.turns === 2);
assert(!publicStep(pt(-1.45,-3.4),pt(1.45,-3.4)));
assert(!publicStep(pt(0,-2),pt(0,0)));
assert(!publicStep(pt(middle,4.7),pt(-4,rail)));
for (const s of [-1,1]) {
  const a = pt(1.34*s,-2.8), b = pt(-1.25*s,-1.55);
  const via = [pt(0,-4.1)];
  const follow = publicRoute(a,b), around = publicRoute(a,b,{via});
  assert(follow.distance > 2.8 && follow.distance < 3.3);
  assert(around.distance > 6 && around.distance < 6.5 && around.turns >= 2);
  assert(around.points.some(p => dist(via[0],p) < eps));
}
const probes = [
  ...spots,...exits,
  ...[[0,0],[-8,-.6],[8,.6],[west,0],[middle,0],[west,3],[middle,3],[west,rail],[middle,rail],
    [-18.89,5.15],[-1.72,4.7],[-18.45,5.25],[-6,5.25],[-10,6.45],[-1.8,5.26],
    [0,-2.1],[0,-4.95],[-1.68,-1.32],[1.68,-1.27],[-1.25,-4.10],[1.25,-4.10],[-1.14,-3.4],[1.14,-3.4],
    [-19.15,-1.96],[19.15,1.96],[20,-1.25],[-20,1.25]].map(([x,z]) => pt(x,z))
];

function move(a,b,step) {
  const d = dist(a,b), q = Math.min(1,step/d);
  const x = a.x+(b.x-a.x)*q, z = a.z+(b.z-a.z)*q;
  const p = resolve(a.x,12.8,a.z,x,z,true,true);
  if (Math.hypot(p.x-x,p.z-z) > eps || p.y !== 12.8 || p.zone === 'open_room')
    assert.fail(JSON.stringify({a,b,x,z,p}));
  return p;
}
// 既检查静态图给出的每一段，又逐帧重算下一步，覆盖拐角刚好差 2 cm 的停步判定。
const edges = new Map();
for (const a of probes) for (const b of probes) {
  const r = publicRoute(a,b);
  assert(Number.isFinite(r.distance), JSON.stringify([a,b]));
  assert(Math.abs(r.distance - publicRoute(b,a).distance) < eps);
  let length = 0;
  for (let i=1; i<r.points.length; i++) {
    const last = r.points[i-1], next = r.points[i];
    assert(publicStep(last,next));
    assert(publicSight(last,next), JSON.stringify([last,next]));
    edges.set(JSON.stringify([last,next]),[last,next]);
    length += dist(last,next);
  }
  assert(Math.abs(length-r.distance)<eps);
}
for (const [a,b] of edges.values()) for (const stride of [3.55/20,2.1/60]) {
  let p = a;
  while (dist(p,b) > eps) p = move(p,b,stride);
}
for (const a of probes) for (const b of probes) {
  let p = a;
  for (let frame=0; dist(p,b) > .02; frame++) {
    const q = publicRoute(p,b).points[1];
    if (!q || dist(p,q) <= .02 || frame > 600) assert.fail(JSON.stringify({a,b,p,q}));
    p = move(p,q,3.55/30);
  }
}
console.log('PASS 五楼公共路网，' + probes.length + ' 个站位，' + edges.size + ' 条有向路径段，实机碰撞与双向遮挡');
