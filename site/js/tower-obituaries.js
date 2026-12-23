// 楼道墙上的讣告。纸和照片取自一楼公告栏那张图，越往上贴得越密。
// 看过一张以后，趁玩家看不见，这一层的讣告会全部换成玩家自己的。
const W = 290, H = 612;
const FONT = '"Noto Serif CJK SC","Songti SC","SimSun",serif';
// 四张纸，两张脸：换了名字，照片还是那两个人
const REST = ['遵照本楼夜间管理规定，丧事从', '简，不设外堂，不迎外客。', '治丧地点：本楼（原房号内）', '夜间经过门口请放轻脚步，切勿', '敲门吊唁。'];
const OTHERS = [
  { src: 346 }, { src: 646 },
  { src: 646, lines: ['兹有本栋 0213 室住户 王某某，于', '昨晚 23 时 14 分在屋内安详辞世，', '得年二十二岁。', ...REST] },
  { src: 346, lines: ['兹有本栋 0116 室住户 赵某某，于', '昨晚 23 时 14 分在屋内安详辞世，', '享年六十一岁。', ...REST] }
];
const PLACES = {   // 层 -> [x, 朝走廊哪一侧]
  2: [[9.9, -1], [-13.7, 1]],
  3: [[13.7, 1], [-6.1, -1]],
  4: [[6.1, 1], [9.9, -1], [-9.9, -1]],
  5: [[13.7, -1], [6.1, 1], [-6.1, 1], [-13.7, -1]],
  6: [[13.7, 1], [9.9, -1], [6.1, 1], [-6.1, -1], [-9.9, 1], [-13.7, -1]]
};

function paper(img, { src, lines, faceless }) {
  const c = document.createElement('canvas');
  c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.drawImage(img, src, 38, W, H, 0, 0, W, H);
  if (!lines) return c;
  // 正文那块用同一张纸下半截的空白盖住，上下边缘化开，再重新写
  const blank = document.createElement('canvas');
  blank.width = 236; blank.height = 206;
  const b = blank.getContext('2d');
  b.drawImage(img, src + 24, 500, 236, 78, 0, 0, 236, 206);
  b.globalCompositeOperation = 'destination-in';
  const edge = b.createLinearGradient(0, 0, 0, 206);
  edge.addColorStop(0, '#0000'); edge.addColorStop(.04, '#000'); edge.addColorStop(.94, '#000'); edge.addColorStop(1, '#0000');
  b.fillStyle = edge; b.fillRect(0, 0, 236, 206);
  g.drawImage(blank, 22, 252);
  if (faceless) {   // 头发、衣领都在，脸没有
    g.save(); g.filter = 'blur(4px)'; g.fillStyle = '#dedcd5';
    g.beginPath(); g.ellipse(faceless.x, faceless.y, faceless.w, faceless.h, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.fillStyle = '#1b1a18'; g.textBaseline = 'top';
  lines.forEach((t, i) => {
    let size = 16.5;
    do g.font = `${size}px ${FONT}`; while (g.measureText(t).width > 230 && (size -= .5) > 8);
    g.fillText(t, 25, 262 + i * 22.5);
  });
  return c;
}

export function towerObituaries(THREE, { image, floorGroups, floorHeight, interactables }) {
  const name = String(window.WW.store.get('st', {})?.name || '').trim();
  const sheets = [];
  const img = new Image();
  const canvases = {};
  let mine, swapped = false, seenFloor = 0, startled = false;

  const texture = canvas => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const ready = new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = image; }).then(() => {
    const maps = OTHERS.map((o, i) => texture(canvases['obit' + i] = paper(img, o)));
    let n = 0;
    for (const [floor, list] of Object.entries(PLACES)) for (const [x, side] of list) {
      const kind = n++ % OTHERS.length;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.35, .74),
        new THREE.MeshStandardMaterial({ map: maps[kind], roughness: .92, color: 0xb9b5aa }));
      mesh.position.set(x, (floor - 1) * floorHeight + 1.5, side * 1.53);
      mesh.rotation.set(0, side > 0 ? Math.PI : 0, ((n * 7) % 5 - 2) * .018);
      floorGroups[floor].add(mesh);
      const item = { type: 'carrier_board', carrier: 'obit' + kind, x, y: mesh.position.y, z: side * 1.3, floor: +floor, hint: '[E] 讣告' };
      interactables.push(item);
      sheets.push({ mesh, item, floor: +floor, x, z: side * 1.53 });
    }
  });

  function inView(s, state) {
    const dx = s.x - state.px, dz = s.z - state.pz, d = Math.hypot(dx, dz);
    const yaw = state.yaw + state.lookBackBlend * Math.PI;
    return d < 13 && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / d > .42;
  }
  function swap(floor) {
    const at = new Date(Date.now() + 2 * 60000);   // 比现在晚两分钟
    canvases.mine = paper(img, { src: 646, faceless: { x: 142, y: 148, w: 25, h: 42 }, lines: [
      `兹有本栋新住户 ${name}，`,
      `于今夜 ${at.getHours()} 时 ${String(at.getMinutes()).padStart(2, '0')} 分在楼道内`, '安详辞世。',
      '遵照本楼夜间管理规定，丧事从', '简，不设外堂，不迎外客。', '治丧地点：本楼', '夜间经过门口请放轻脚步，切勿', '敲门吊唁。'
    ] });
    mine = texture(canvases.mine);
    for (const s of sheets) if (s.floor === floor) {
      s.mesh.material.map = mine; s.mesh.material.needsUpdate = true; s.item.carrier = 'mine';
    }
    swapped = floor;
  }
  return {
    ready, sheets,
    url: key => canvases[key]?.toDataURL('image/jpeg', .9),
    status: () => ({ name, swapped, startled, count: sheets.length }),
    // 返回 true 的那一帧，玩家第一次看清自己的讣告
    update(state) {
      if (!sheets.length || state.zone !== 'corridor' || startled) return false;
      const here = sheets.filter(s => s.floor === state.floor);
      const visible = here.filter(s => inView(s, state));
      const near = visible.some(s => Math.hypot(s.x - state.px, s.z - state.pz) < (swapped ? 3.4 : 4.2));
      if (!swapped) {
        if (near) seenFloor = state.floor;
        if (name && state.floor >= 3 && seenFloor && !visible.length) swap(state.floor);
      } else if (near && state.floor === swapped) return startled = true;
      return false;
    }
  };
}
