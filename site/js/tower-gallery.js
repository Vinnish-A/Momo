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

  const { box, finish } = architecture(THREE, group, true);
  function deck(x1, x2, z1, z2) {
    const w = x2 - x1, d = z2 - z1, x = (x1 + x2) / 2, z = (z1 + z2) / 2;
    box(M.stairConcrete, x, -.096, z, w, .18, d, 2.6);
    const slab = floorSlab(x, 0, w, d);
    slab.position.z = z;
    slab.receiveShadow = true;
    // 主廊地砖以 UV.x 为行进方向，UV.y 为离中线的距离。短过道转九十度，
    // 偏移取整块砖，门内、门外和横廊交接处的砖缝才能接上。
    if (z1 < inner) {
      const { position, uv } = slab.geometry.attributes;
      const gridX = Math.round(x / .45) * .45;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, position.getY(i) - z, position.getX(i) + x - gridX);
    }
    group.add(slab);
    box(M.stairConcrete, x, H + .085, z, w, .17, d, 2.6);
  }
  function gateWalls(gate, min, max, height) {
    const { x, start, half } = gate, d = inner - start;
    const material = gate === west ? M.stairDadoWall : M.shortWall;
    for (const [a, b] of [[min, x - half], [x + half, max]]) {
      box(material, (a + b) / 2, height / 2, start + .05, b - a, height, .10, 2.7, height);
      box(M.skirtingDark, (a + b) / 2, .084, start - .012, b - a, .168, .024);
    }
    box(M.stairConcrete, x, (height + 2.28) / 2, start + .05, half * 2, height - 2.28, .10, 2.6);
    box(M.pipeMetal, x, 2.27, start + .05, half * 2, .02, .12);
    deck(x - half, x + half, start, inner);
    for (const side of [-1, 1]) {
      const edge = x + side * half, z = (start + inner) / 2;
      // 两个内角的最后 11 cm 已由住户后墙封口，侧墙伸到这里会重面闪烁。
      const trim = (gate === west ? side > 0 : side < 0) ? .11 : 0;
      box(M.shortWall, edge + side * .05, H / 2, z + .05 - trim/2, .10, H, d - .10 - trim, 2.7, H);
      box(M.skirtingDark, edge - side * .012, .084, z, .024, .168, d);
      box(M.pipeMetal, edge - side * .014, .172, z, .028, .008, d);
      box(M.pipeMetal, edge - side * .01, 1.14, start + .05, .02, 2.28, .12);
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
    box(panes, x, 1.55, inner + .012, 1.34, 1.16, .02, 0);
    for (const side of [-1, 1]) {
      box(M.pipeMetal, x + side * .68, 1.55, inner + .032, .045, 1.24, .064);
      box(M.pipeMetal, x, 1.55 + side * .60, inner + .032, 1.41, .04, .064);
    }
    box(M.stairConcrete, x, .90, inner + .06, 1.55, .08, .15);
    for (let i = -3; i <= 3; i++) box(M.rustedIron, x + i * .19, 1.53, inner + .095, .018, 1.22, .018);
  }
  box(M.stairDadoWall, (start + end) / 2, H / 2, inner - .055, end - start, H, .11, 2.7, H);
  box(M.skirtingDark, (start + end) / 2, .084, inner + .012, end - start, .168, .024);
  box(M.pipeMetal, (start + end) / 2, .172, inner + .014, end - start, .008, .028);
  for (const side of [-1, 1]) {
    const x = side === -1 ? left : right;
    box(M.shortWall, x + side * .06, H / 2, gallery.z, .12, H, outer - inner, 2.7, H);
    box(M.skirtingDark, x - side * .012, .084, gallery.z, .024, .168, outer - inner);
    box(M.pipeMetal, x - side * .014, .172, gallery.z, .028, .008, outer - inner);
  }

  // 圆管上沿接住檐外的冷光和两盏灯的倒影，锈面和接头沿用楼梯栏杆材质。
  const span = right - left, mid = (left + right) / 2;
  const wet = M.rustedIron.clone();
  wet.roughness = .32;
  wet.metalness = .54;
  const radius = .032, repeat = wet.map.repeat;
  const handrail = new THREE.CylinderGeometry(radius, radius, span, 16, 1, true);
  const uv = handrail.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 2 * radius * Math.PI / repeat.x, uv.getY(i) * span / repeat.y);
  const rail = new THREE.Mesh(handrail, wet);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(mid, 1.12, outer - .05);
  rail.castShadow = rail.receiveShadow = true;
  group.add(rail);
  box(M.stairConcrete, mid, .12, outer - .05, span, .24, .10, 2.6);
  box(M.skirtingDark, mid, .06, outer - .11, span, .12, .02);
  box(M.pipeMetal, mid, .62, outer - .05, span, .024, .03);
  box(M.rustedIron, mid, H - .08, outer - .04, span, .16, .12);
  for (let i = 0; i <= 100; i++) {
    const x = left + .08 + (span - .16) * i / 100;
    if (i % 20 === 0) {
      box(M.stairConcrete, x, H / 2, outer - .05, .11, H, .11, 2.6);
      box(M.rustedIron, x, 1.12, outer - .05, .135, .095, .135);
      box(M.skirtingDark, x, .245, outer - .05, .15, .095, .15);
    } else {
      box(M.rustedIron, x, .68, outer - .05, .018, .86, .018);
      box(M.pipeMetal, x, .245, outer - .05, .036, .045, .036);
    }
  }
  for (const x of [-13.7, -6.1]) {
    box(M.pipeMetal, x, H / 2, inner + .057, .09, H, .09);
    for (const y of [.29, 2.22]) box(M.rustedIron, x, y, inner + .064, .18, .045, .13);
  }
  finish();
}

// 按材质合并静态构件。UV 沿各面以米计，接缝两边共用同一个原点。
// 墙裙贴图竖直方向只铺一次，玻璃则保留每扇窗完整的雨痕。
function architecture(THREE, group, shadows) {
  const batches = new Map();
  const cube = new THREE.BoxGeometry();
  const { position, normal, uv } = cube.attributes;
  const tint = new THREE.Color();
  function box(material, x, y, z, w, h, d, tile = 1, rise = tile, color, turn = 0) {
    if (!batches.has(material)) batches.set(material, { xyz: [], normals: [], uv: [], index: [], colors: [] });
    const batch = batches.get(material);
    const offset = batch.xyz.length / 3;
    const repeat = material.map?.repeat;
    const c = Math.cos(turn), s = Math.sin(turn);
    for (let i = 0; i < position.count; i++) {
      const px = x + w * position.getX(i), py = y + h * position.getY(i), pz = z + d * position.getZ(i);
      const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i);
      batch.xyz.push(x + c*(px-x) + s*(pz-z), py, z - s*(px-x) + c*(pz-z));
      batch.normals.push(c*nx + s*nz, ny, c*nz - s*nx);
      if (color) {
        // 远景背阴面和低层压暗。窗洞上沿、窗台下方按各自的檐深着色。
        tint.setHex(color[position.getY(i) > 0 ? 1 : 0]);
        const light = (.30 + .70 * clamp(py / 17, 0, 1)) * (ny < 0 ? .18 : nx ? .46 : 1);
        batch.colors.push(tint.r * light, tint.g * light, tint.b * light);
      }
      if (tile && repeat) {
        const u = nx ? -nx * pz : nz ? nz * px : px;
        const v = ny ? -ny * pz : py;
        batch.uv.push(u / (tile * repeat.x), v / (rise * repeat.y));
      } else batch.uv.push(uv.getX(i), uv.getY(i));
    }
    for (const i of cube.index.array) batch.index.push(offset + i);
  }
  function finish() {
    for (const [material, batch] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.xyz, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
      if (batch.colors.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
      geo.setIndex(batch.index);
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = mesh.receiveShadow = shadows;
      group.add(mesh);
    }
  }
  return { box, finish };
}

// 南楼已有的亮窗在墙前 3 cm，深窗洞的玻璃退到它后方。远景只受场景雾影响，
// 不响应玩家脚边的声控灯，也不参与楼内阴影绘制。
export function buildCourtyardFacade(THREE, parent, M, building) {
  const group = new THREE.Group();
  group.name = 'courtyard-facade';
  group.position.set(building.x, 0, building.z - building.d / 2);
  parent.add(group);
  const { box, finish } = architecture(THREE, group, false);
  // 复用楼内已经加载的破损灰泥原图。窗扇、管线和玻璃共用第二次绘制。
  const plaster = new THREE.MeshBasicMaterial({ map: M.cardboard.map, vertexColors: true });
  const metal = new THREE.MeshBasicMaterial({ vertexColors: true });
  const wall = (x,y,z,w,h,d,tone) => box(plaster,x,y,z,w,h,d,4.7,4.7,tone);
  const detail = (tone,x,y,z,w,h,d,turn) => box(metal,x,y,z,w,h,d,0,0,tone,turn);
  const half = building.w / 2, top = building.h - 1.6;
  const grey = 0x84a6c6, shadow = 0x40596d;
  const iron = [0x131c23,0x283941], lip = [0x2d414b,0x5a737f];
  const glass = [[0x18232d,0x081218], [0x354c61,0x112331], [0x7291ac,0x334a5d]];
  const warm = [0x88613c,0x422918];
  wall(0,-.8,-.10,building.w,1.6,.20,[shadow,grey]);
  for (let floor = 0; floor < 6; floor++) {
    const base = floor * 3.2, y = base + 1.5;
    const ceiling = floor === 5 ? top : base + 3.2;
    wall(0,base+.415,-.10,building.w,.83,.20,[grey,0x678497]);
    wall(0,(y+.67+ceiling)/2,-.10,building.w,ceiling-y-.67,.20,[grey,shadow]);
    detail(lip,0,base,-.225,building.w,.085,.08);
    let edge = -half;
    for (const [i, x] of [-23.1, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22].entries()) {
      const width = i === 0 ? 1.26 : 1.82, a = x - width/2, b = x + width/2;
      wall((edge+a)/2,y,-.10,a-edge,1.34,.20,[0x678497,grey]);
      edge = b;
      const tint = (i * 7 + floor * 11 + i * floor) % 13;
      const sky = floor === 4 && (x === -23.1 || x === -6);
      const lit = (floor === 3 && x === -14) || (floor === 5 && x === 2);
      const pane = sky || tint === 0 ? 2 : tint < 5 ? 1 : 0;
      detail(lit ? warm : glass[pane],x,y,-.009,width,1.34,.01);
      detail(iron,x,y+.31,-.07,width,.06,.08);
      detail(iron,x-.12,y,-.075,.065,1.34,.08);
      detail(lip,x,y-.71,-.20,width+.22,.08,.34);
      if (i % 3 === 1) wall(x,y+.75,-.22,width+.36,.11,.58,[shadow,grey]);
      if (i && !sky && (tint === 3 || tint === 6)) {
        // 左扇绕外边铰链向院里开，先露出后面的暗窗，再看见斜着反光的玻璃。
        const turn = tint === 3 ? .45 : 1.04, w = width/2 - .12;
        const cx = a + w/2 * Math.cos(turn), cz = -.09 - w/2 * Math.sin(turn);
        detail(glass[1],cx,y-.18,cz,w,.94,.04,turn);
        detail(iron,2*cx-a,y-.18,2*cz+.09,.055,.98,.065,turn);
      }
    }
    wall((edge+half)/2,y,-.10,half-edge,1.34,.20,[0x678497,grey]);
    // 西端楼梯间凸出墙面，平台和翼墙从斜向也能看见。
    wall(-23,base,-.77,2.12,.18,1.54,[shadow,grey]);
    for (const side of [-23.9,-22.10]) wall(side,base+1.56,-.77,.2,3.12,1.54,[grey,shadow]);
  }
  wall(-23,top,-.77,2.24,.21,1.75,[shadow,grey]);
  for (const x of [-21, -12, 0, 12, 20]) {
    detail(iron,x,top/2,-.31,.14,top,.14);
    for (let i = 0; i < 6; i++) detail(lip,x,.4+3.2*i,-.31,.20,.068,.21);
  }
  finish();
}
