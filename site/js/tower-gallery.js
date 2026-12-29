// 五楼南侧外廊。两道公共门洞、两条短过道和栏杆以内的横廊共用下列边界。
// 这里没有房号，换真门不会移动开口、窗户、灯或碰撞边界。
export const gallery = Object.freeze({
  floor: 5, west: -19.15, middle: -1.25, z: 5.85,
  westGate: 2.35, middleGate: 1.55,
  lamps: [{ x: -16, z: 5.85 }, { x: -6, z: 5.85 }]
});

const shoulder = .30, inner = gallery.z - .90, outer = gallery.z + .90;
function passage(x, start, half) {
  return { x, start, half, min: x - half + shoulder, max: x + half - shoulder };
}
const west = passage(gallery.west, gallery.westGate, .70);
const middle = passage(gallery.middle, gallery.middleGate, .80);
const left = west.x - west.half, right = middle.x + middle.half;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const entrance = x => x >= west.min && x <= west.max ? west :
  x >= middle.min && x <= middle.max ? middle : null;

// 原主廊和楼梯平台的转角都用一段斜边收肩。门洞边缘比门心早交接，
// 否则贴左边走进中门、贴右边走进西门会先撞到原先的斜边。
function threshold(gate, x) {
  const turn = gate === west ? -x - 16.90 : x + 2.90;
  return Math.min(gate.start - shoulder, turn + 1e-6);
}

export function inGallery(x, z) {
  if (z >= inner + shoulder) return x >= left + shoulder && x <= right - shoulder && z <= outer - shoulder;
  const gate = entrance(x);
  return gate !== null && z > threshold(gate, x);
}

// 走廊和楼梯仍由原位置解算器处理。只有跨过公共门槛或人已在外廊时才接管。
// 每个碰撞步最多 50 ms，拐进横廊前要先越过内墙，避免斜着切进住户的后窗。
export function resolveGallery(oldX, oldZ, x, z, y) {
  if (!inGallery(oldX, oldZ)) {
    const gate = entrance(x);
    if (!gate || oldZ > gate.start - shoulder || z <= oldZ || z <= threshold(gate, x)) return null;
  } else if (oldZ < inner + shoulder) {
    const gate = entrance(oldX);
    x = clamp(x, gate.min, gate.max);
    if (z <= threshold(gate, x)) return null;
  } else {
    x = clamp(x, left + shoulder, right - shoulder);
    if (!entrance(x)) z = Math.max(z, inner + shoulder);
  }
  return { x, y, z: Math.min(z, outer - shoulder), floor: gallery.floor, zone: 'gallery' };
}

// 每一排实体墙体按 [北、南、西、东] 裁去遮挡的视线。两端都在外廊时也要检查转角。
// 水房只剩两个门洞，西梯落地平台的南墙开口与楼梯间翼墙错开。
const blocks = [
  [west.start, inner, -Infinity, left],
  [west.start, inner, west.x + west.half, middle.x - middle.half],
  [middle.start, west.start, -18.17, middle.x - middle.half],
  [middle.start, inner, right, Infinity],
  [.90, middle.start, -17.5, -2.3],
  [.90, middle.start, 2.3, 17.5],
  [-1.55, -.90, -17.5, -2.3],
  [-1.55, -.90, 2.3, 17.5],
  [-1.62, -1.48, -2.2, -1.75],
  [-1.62, -1.48, -.75, .75],
  [-1.62, -1.48, 1.75, 2.2]
];
export function gallerySight(ax, az, bx, bz) {
  if (az > bz) return gallerySight(bx, bz, ax, az);
  if (az >= inner) return true;
  const atZ = z => ax + (bx - ax) * (z - az) / (bz - az);
  for (const [z0, z1, x0, x1] of blocks) {
    if (bz <= z0 || az >= z1) continue;
    const a = az < z0 ? atZ(z0) : ax;
    const b = bz > z1 ? atZ(z1) : bx;
    if (Math.max(a, b) > x0 && Math.min(a, b) < x1) return false;
  }
  return true;
}

export function buildGallery(THREE, parent, M, floorSlab, fy, H, FH) {
  const group = new THREE.Group();
  group.name = 'fifth-floor-gallery';
  group.position.y = fy;
  parent.add(group);

  // 同材质的窗框、栏杆、墙脚和檐口共用几何与绘制调用。
  const batches = new Map();
  function box(material, x, y, z, width, height, depth) {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(new THREE.Matrix4().makeScale(width, height, depth).setPosition(x, y, z));
  }
  function deck(x1, x2, z1, z2) {
    const w = x2 - x1, d = z2 - z1, x = (x1 + x2) / 2, z = (z1 + z2) / 2;
    box(M.stairConcrete, x, -.096, z, w, .18, d);
    const slab = floorSlab(x, 0, w, d);
    slab.position.z = z;
    group.add(slab);
    box(M.stairConcrete, x, H + .085, z, w, .17, d);
  }
  function gateWalls(gate, min, max, height) {
    const { x, start, half } = gate, d = inner - start;
    const material = gate === west ? M.stairDadoWall : M.shortWall;
    for (const [a, b] of [[min, x - half], [x + half, max]]) {
      box(material, (a + b) / 2, height / 2, start + .05, b - a, height, .10);
    }
    box(M.stairConcrete, x, (height + 2.28) / 2, start + .05, half * 2, height - 2.28, .10);
    deck(x - half, x + half, start, inner);
    for (const side of [-1, 1]) {
      box(M.shortWall, x + side * (half + .05), H / 2, (start + inner) / 2, .10, H, d);
      box(M.skirtingDark, x + side * (half - .01), .069, (start + inner) / 2, .02, .138, d);
    }
  }
  gateWalls(middle, -2.2, 2.2, H);
  gateWalls(west, -24.4, -18, FH);
  deck(left, right, inner, outer);

  // 住户后墙外侧用不透光的旧磨砂玻璃。房间从外面看不出亮灯、书桌或门牌线索。
  const start = west.x + west.half, end = middle.x - middle.half;
  const panes = M.stairRainWindow.clone();
  panes.emissiveIntensity = .13;
  for (const x of [-15.6, -11.8, -8, -4.2]) {
    box(panes, x, 1.55, inner + .012, 1.34, 1.16, .02);
    for (const side of [-1, 1]) {
      box(M.pipeMetal, x + side * .68, 1.55, inner + .032, .045, 1.24, .064);
      box(M.pipeMetal, x, 1.55 + side * .60, inner + .032, 1.41, .04, .064);
    }
    box(M.stairConcrete, x, .90, inner + .06, 1.55, .08, .15);
    for (let i = -3; i <= 3; i++) box(M.rustedIron, x + i * .19, 1.53, inner + .095, .018, 1.22, .018);
  }
  for (let i = 0; i < 4; i++) {
    const span = (end - start) / 4;
    box(M.stairDadoWall, start + (i + .5) * span, H / 2, inner - .055, span, H, .11);
  }
  box(M.skirtingDark, (start + end) / 2, .09, inner + .012, end - start, .18, .024);
  for (const x of [left - .06, right + .06]) box(M.shortWall, x, H / 2, gallery.z, .12, H, outer - inner);

  // 雨棚外沿、排水立管与锈栏杆。栏杆正对现有雨夜院落，脚下留出完整的 1.8 米。
  const span = right - left, mid = (left + right) / 2;
  box(M.stairConcrete, mid, .12, outer - .05, span, .24, .10);
  box(M.rustedIron, mid, 1.12, outer - .05, span, .052, .055);
  box(M.pipeMetal, mid, .62, outer - .05, span, .024, .03);
  box(M.rustedIron, mid, H - .08, outer - .04, span, .16, .12);
  for (let i = 0; i <= 100; i++) {
    const post = i % 20 === 0, x = left + .08 + (span - .16) * i / 100;
    const width = post ? .11 : .018, height = post ? H : .9;
    box(post ? M.stairConcrete : M.rustedIron, x, (post ? 0 : .23) + height / 2, outer - .05, width, height, width);
  }
  for (const x of [-13.7, -6.1]) {
    box(M.pipeMetal, x, H / 2, inner + .057, .09, H, .09);
    for (const y of [.29, 2.22]) box(M.rustedIron, x, y, inner + .064, .18, .045, .13);
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);
  for (const [material, transforms] of batches) {
    const mesh = new THREE.InstancedMesh(cube, material, transforms.length);
    transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
}
