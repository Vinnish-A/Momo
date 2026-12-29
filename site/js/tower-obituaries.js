// 楼道墙上的讣告。纸和照片取自一楼公告栏那张图，越往上贴得越密。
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

function paper(img, { src, lines }) {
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
  g.fillStyle = '#1b1a18'; g.textBaseline = 'top';
  lines.forEach((t, i) => {
    let size = 16.5;
    do g.font = `${size}px ${FONT}`; while (g.measureText(t).width > 230 && (size -= .5) > 8);
    g.fillText(t, 25, 262 + i * 22.5);
  });
  return c;
}

export function towerObituaries(THREE, { image, floorGroups, wallZ, floorHeight, interactables }) {
  const img = new Image();
  const papers = [];
  const ready = new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = image; }).then(() => {
    const maps = OTHERS.map((o) => {
      const canvas = paper(img, o), map = new THREE.CanvasTexture(canvas);
      papers.push(canvas);
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      return map;
    });
    let n = 0;
    for (const [floor, list] of Object.entries(PLACES)) for (const [x, side] of list) {
      const kind = n++ % OTHERS.length;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.35, .74),
        new THREE.MeshStandardMaterial({ map: maps[kind], roughness: .92, color: 0xb9b5aa }));
      mesh.position.set(x, (floor - 1) * floorHeight + 1.5, side * (wallZ - .02));
      mesh.rotation.set(0, side > 0 ? Math.PI : 0, ((n * 7) % 5 - 2) * .018);
      floorGroups[floor].add(mesh);
      interactables.push({ type: 'carrier_board', carrier: 'obit' + kind, x, y: mesh.position.y, z: side * (wallZ - .25), floor: +floor, hint: '[E] 讣告' });
    }
  });
  return { ready, url: key => papers[+key.slice(4)].toDataURL('image/jpeg', .9) };
}
