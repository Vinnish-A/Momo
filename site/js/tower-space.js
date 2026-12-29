// 五楼公共区域。脚下的碰撞以肩宽为界，眼高射线只算实体墙，
// 例如水槽的中隔顶高 1.295 米，能看过水槽，追人仍须绕到两头。
import { gallery, gallerySight, inGallery } from './tower-gallery.js';

const { west, middle, z: rail } = gallery;
const point = (x, z) => ({x, z});
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const sides = [-1, 1];
const exits = [
  {id:'gallery-west', kind:'gallery', x:west, z:gallery.westGate},
  {id:'gallery-middle', kind:'gallery', x:middle, z:gallery.middleGate},
  ...sides.flatMap(s => [
    {id:'wash-' + (s < 0 ? 'west' : 'east'), kind:'wash', x:s * 1.25, z:-1.55},
    {id:'stair-' + (s < 0 ? 'west' : 'east'), kind:'stair', x:s * 19.3, z:0}
  ])
];
export const publicExits = () => exits;

// 手扣墙的棱边，脚站在 walkLimit 的斜边以内。朝向和手高交给探头动作。
// 1.80 米身量收步转肩时，右手也要让过水房中柱。
export const washStandZ = -1.215;
const spots = [];
for (const s of sides) {
  const end = s < 0 ? 'west' : 'east';
  spots.push({id:'wash-' + end, kind:'wash', x:s*.71, z:washStandZ, along:'x', out:-s,
    hand:point(s*.75, -1.48), watch:point(s*1.25, -1.55)});
  for (const out of sides) {
    const corner = end + (out < 0 ? '-north' : '-south');
    spots.push({id:'stair-' + corner, kind:'stair', x:s*18.5, z:out*1.54, along:'z', out,
      hand:point(s*18.17, out*1.55), watch:point(s*17.5, 0)});
    for (const inner of [true, false]) {
      const edge = s * (inner ? 2.3 : 17.5);
      spots.push({id:(inner ? 'lobby-' : 'landing-') + corner, kind:'hall', approach:inner ? s : -s,
        x:s*(inner ? 1.78 : 18.03), z:out*1.10, along:'z', out,
        hand:point(edge, out*.89), watch:point(edge, 0)});
    }
  }
  const edge = s < 0 ? west + .70 : middle - .80;
  spots.push({id:'gallery-' + end, kind:'gallery', x:edge-s*.15, z:rail-.52, along:'x', out:-s,
    hand:point(edge, rail-.90), watch:point(s < 0 ? west : middle, rail)});
}
export const coverSpots = () => spots;

// 每一位是一块可直走的凸区域。交叠处才允许换道，留出实机一帧内
// 先夹住过道横坐标、再进入横廊的次序，不能用一条斜线抄过墙角。
const [
  lane, lobby, westLanding, eastLanding, westPass, middlePass, deck,
  front, rear, left, right, westDoor, eastDoor, westSill, eastSill,
  westNorth, westSouth, eastNorth, eastSouth
] = Array.from({ length:19 }, (_, i) => 1 << i);
const eps = 1e-9;
function cells({x,z}) {
  const ax = Math.abs(x), az = Math.abs(z);
  let mask = 0;
  if (ax <= 19.95) {
    if (az <= .6 + eps) mask |= lane;
    if (az <= 1.25 && ax + az <= 2.90 + eps) mask |= lobby;
    if (az <= 2.05 + eps && ax - az >= 16.90 - eps) mask |= x < 0 ? westLanding : eastLanding;
  }
  // 两跑之间的栏杆从 19.95 开始，20 米以外交给楼梯的高度解算。
  if (ax >= 19 && ax <= 20 && az >= .44 && az <= 2.05 + eps) {
    mask |= x < 0 ? (z < 0 ? westNorth : westSouth) : (z < 0 ? eastNorth : eastSouth);
  }
  if (ax <= 1.92 && z >= -4.95 && z <= -1.64) {
    if (z >= -2.76) mask |= front;
    if (z <= -4.04) mask |= rear;
    if (ax >= 1.14) mask |= x < 0 ? left : right;
  }
  if (ax >= .82 && ax <= 1.68 && z >= -2.76) {
    if (z < -1.25) mask |= x < 0 ? westSill : eastSill;
    if (ax <= 1.65 && z <= .6) mask |= x < 0 ? westDoor : eastDoor;
  }
  if (z >= 0 && z <= rail + .6 + eps) {
    if (z >= rail - .6 - eps && inGallery(x, rail)) mask |= deck;
    if (inGallery(x, gallery.westGate)) mask |= x < (west + middle)/2 ? westPass : middlePass;
  }
  return mask;
}

export function publicStep(a, b) {
  return !!(cells(a) & cells(b));
}

export function publicSight(a, b) {
  // 两座楼梯间的南北翼墙，主廊末端只留中间 3.10 米的开口。
  for (const s of sides) {
    const ax = s*a.x, bx = s*b.x;
    if (Math.min(ax, bx) >= 18.17 || Math.max(ax, bx) <= 17.95) continue;
    const at = x => a.z + (b.z-a.z)*Math.max(0, Math.min(1, (x-ax)/(bx-ax)));
    const za = ax === bx ? a.z : at(17.95), zb = ax === bx ? b.z : at(18.17);
    if (Math.min(za,zb) < -1.55 || (Math.max(za,zb) > 1.55 && Math.min(za,zb) < 2.35)) return false;
  }
  // 外廊的东侧封墙只挡到东梯，平台本身在这面墙以外。
  if (a.x > b.x) [a,b] = [b,a];
  if (a.x >= 17.5) return true;
  if (b.x > 17.5 && b.z > 1.55) {
    const z = a.z + (b.z-a.z)*(17.5-a.x)/(b.x-a.x);
    return Math.abs(z) <= .90 && gallerySight(a.x,a.z,17.5,z);
  }
  return gallerySight(a.x,a.z,b.x,b.z);
}

// 只把需要转向的位置存进图。节点距切换区边缘超过移动器的 2 厘米停步距离。
const nodes = [
  ...sides.flatMap(s => [
    ...sides.flatMap(t => [point(s*19.8,t*1.25), point(s*17.55,t*.55), point(s*2.25,t*.55)]),
    point(s*1.25,-1.10), point(s*1.25,-1.35), point(s*1.25,-1.86),
    point(s*1.20,-2.70), point(s*1.20,-4.10)
  ]),
  ...[west, middle].flatMap(x => [point(x,.50), point(x,rail-.45)])
];
const masks = nodes.map(cells);
const paths = nodes.map((a,i) => nodes.map((b,j) => ({
  distance: masks[i] & masks[j] ? distance(a,b) : Infinity,
  via: []
})));
for (const k of nodes.keys()) for (const row of paths) for (const j of nodes.keys()) {
  const d = row[k].distance + paths[k][j].distance;
  if (d < row[j].distance - eps) row[j] = { distance:d, via:[...row[k].via, nodes[k], ...paths[k][j].via] };
}

function path(a, b) {
  const start = cells(a), end = cells(b);
  if (!start || !end) return null;
  if (start & end) return [a,b];
  let best = Infinity, first, last;
  // 已经身处交叠区时不用再踏到中心点。否则恰好走到距节点 2 厘米内
  // 时，移动器会收步，但同一直线上的下一段仍在等她走完这一小步。
  const tail = nodes.map((p,i) => (masks[i] & end) && (masks[i] & ~end) ? distance(p,b) : Infinity);
  for (let i=0; i<nodes.length; i++) {
    if (!(start & masks[i]) || !(masks[i] & ~start)) continue;
    const lead = distance(a,nodes[i]);
    for (let j=0; j<nodes.length; j++) {
      const d = lead + paths[i][j].distance + tail[j];
      if (d < best - eps) { best = d; first = i; last = j; }
    }
  }
  if (!Number.isFinite(best)) return null;
  return first === last ? [a,nodes[first],b] : [a,nodes[first],...paths[first][last].via,nodes[last],b];
}

// points[1] 是下一落脚点。via 用来固定已选的出口或水槽绕行方向。
// 略微收肩和同一直线上的门槛不重复收取转身时间。
const turnCos = Math.cos(18 * Math.PI / 180);
export function publicRoute(from, to, {via = []} = {}) {
  const points = [point(from.x, from.z)];
  let total = 0, turns = 0;
  for (const goal of [...via, to]) {
    const segment = path(points.at(-1), goal);
    if (!segment) return {distance:Infinity, turns:0, points:[]};
    for (let i=1; i<segment.length; i++) {
      const p = segment[i], a = points.at(-1), b = points.at(-2);
      const d = distance(p, a);
      if (d < eps) continue;
      if (b && (a.x-b.x)*(p.x-a.x) + (a.z-b.z)*(p.z-a.z) < turnCos*distance(b,a)*d) turns++;
      total += d;
      points.push(point(p.x,p.z));
    }
  }
  return {distance:total, turns, points};
}
