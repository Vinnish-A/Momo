// 筒子楼里离玩家近、会被盯着看的几样东西：房门、门里的一截屋子、电表、水房、衬衫。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const seeded = n => { let s = n * 7919 + 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function sheet(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

export function towerProps(THREE, { pbr, maxAniso }) {
  const map = (c, color = true) => {
    const t = new THREE.CanvasTexture(c); t.anisotropy = maxAniso;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const merge = list => mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g));

  // ---------------------------------------------------------------- 房门：刷过几遍漆的老木门
  const DW = 0.98, DH = 2.08;
  function doorSkin(paint, seed, couplet) {
    const W = 512, H = 1088, [c, g] = sheet(W, H), [b, h] = sheet(W, H), rnd = seeded(seed);
    const wood = pbr.woodDeskDiff.image;
    g.fillStyle = '#4a3524'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W, 0); g.rotate(Math.PI / 2); g.globalAlpha = .9; g.drawImage(wood, 0, 0, H, W); g.restore();
    g.fillStyle = 'rgba(34,22,12,.45)'; g.fillRect(0, 0, W, H);
    // 漆单独画一层，再把剥落的地方抠掉，露出底下的木头
    const [pc, p] = sheet(W, H);
    p.fillStyle = paint; p.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      p.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,240,210'},${.015 + rnd() * .035})`;
      p.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 40 + rnd() * 260);
    }
    const grime = p.createLinearGradient(0, H * .72, 0, H);
    grime.addColorStop(0, 'rgba(12,10,8,0)'); grime.addColorStop(1, 'rgba(12,10,8,.72)');
    p.fillStyle = grime; p.fillRect(0, 0, W, H);
    const hold = p.createRadialGradient(W * .88, H * .53, 6, W * .88, H * .53, 90);   // 手常摸的地方发黑
    hold.addColorStop(0, 'rgba(10,8,6,.62)'); hold.addColorStop(1, 'rgba(10,8,6,0)');
    p.fillStyle = hold; p.fillRect(0, 0, W, H);
    h.fillStyle = '#909090'; h.fillRect(0, 0, W, H);
    p.globalCompositeOperation = 'destination-out'; p.fillStyle = '#000'; h.fillStyle = '#6a6a6a';
    const flake = (x, y, r) => {
      const pts = []; const n = 9 + (rnd() * 6 | 0);
      for (let k = 0; k < n; k++) { const a = k / n * 6.283, q = r * (.45 + rnd() * .75); pts.push([x + Math.cos(a) * q * .62, y + Math.sin(a) * q * 1.5]); }
      for (const q of [p, h]) { q.beginPath(); pts.forEach(([u, v], k) => k ? q.lineTo(u, v) : q.moveTo(u, v)); q.fill(); }
    };
    for (let i = 0; i < 210; i++) {
      const low = rnd() < .55, edge = rnd() < .4;
      flake(edge ? (rnd() < .5 ? rnd() * 26 : W - rnd() * 26) : rnd() * W, low ? H * (.72 + rnd() * .28) : rnd() * H, 2 + rnd() * rnd() * (low ? 46 : 22));
    }
    g.drawImage(pc, 0, 0);
    // 上下两块门心板：四边一道亮、一道暗
    const panel = (x, y, w, hh) => {
      for (const [q, dark, light] of [[g, 'rgba(0,0,0,.55)', 'rgba(255,235,205,.13)'], [h, '#3c3c3c', '#c4c4c4']]) {
        q.lineWidth = 7;
        q.strokeStyle = dark; q.beginPath(); q.moveTo(x, y + hh); q.lineTo(x, y); q.lineTo(x + w, y); q.stroke();
        q.strokeStyle = light; q.beginPath(); q.moveTo(x + w, y); q.lineTo(x + w, y + hh); q.lineTo(x, y + hh); q.stroke();
        q.lineWidth = 2; q.strokeStyle = dark; q.strokeRect(x + 15, y + 15, w - 30, hh - 30);
      }
    };
    panel(76, 92, 360, 420); panel(76, 648, 360, 350);
    // 撕过的春联和福字，只剩胶印和纸边
    if (couplet) {
      const scrap = (x, y, w, hh, a) => {
        g.save(); g.translate(x, y); g.fillStyle = `rgba(${126 + rnd() * 26 | 0},${34 + rnd() * 16 | 0},${26},${a})`;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(w, rnd() * 5);
        for (let k = 0; k <= 9; k++) g.lineTo(w - k / 9 * w, hh * (.72 + rnd() * .28));
        g.fill(); g.fillStyle = 'rgba(226,206,176,.2)'; for (let k = 0; k < 6; k++) g.fillRect(rnd() * w, rnd() * hh * .7, 2 + rnd() * 9, 2 + rnd() * 14);
        g.restore();
      };
      scrap(20, 150, 44, 210, .78); scrap(449, 150, 44, 110 + rnd() * 160, .7); scrap(22, 560, 40, 60, .5);
      g.save(); g.translate(W / 2, 414); g.rotate(Math.PI / 4 + (rnd() - .5) * .12);
      g.fillStyle = 'rgba(138,36,27,.8)'; g.fillRect(-66, -66, 132, 132);
      g.rotate(-Math.PI / 4); g.fillStyle = 'rgba(28,14,10,.85)'; g.font = 'bold 86px "KaiTi","STKaiti",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', 0, 4);
      g.restore();
      g.fillStyle = '#2f2218'; g.beginPath(); g.moveTo(W / 2 + 20, 344); g.lineTo(W / 2 + 104, 400); g.lineTo(W / 2 + 66, 460); g.lineTo(W / 2 + 34, 424); g.lineTo(W / 2 + 44, 390); g.fill();
    }
    return new THREE.MeshStandardMaterial({ map: map(c), bumpMap: map(b, false), bumpScale: 1.6, roughness: .74, metalness: .02 });
  }
  const doorEdge = new THREE.MeshStandardMaterial({ map: pbr.woodDeskDiff, color: 0x5a4632, roughness: .85 });
  const doorSkins = [['#3f5148', 3, true], ['#5b3a28', 5, false], ['#465058', 8, false], ['#4b4a34', 13, false]]
    .map(([paint, seed, couplet]) => [doorEdge, doorEdge, doorEdge, doorEdge, doorSkin(paint, seed, couplet), doorEdge]);
  const leafGeo = new THREE.BoxGeometry(DW, DH, .05);
  const metal = new THREE.MeshStandardMaterial({ map: pbr.rust04Diff, normalMap: pbr.rust04Nor, color: 0xe0d6bc, roughness: .42, metalness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: .35 });
  const X = DW - .03 - .085;   // 锁在合页对面
  const lockGeo = merge([
    at(new THREE.BoxGeometry(.062, .17, .008), X, .97, .029),                                  // 锁面板
    at(new THREE.CylinderGeometry(.013, .016, .045, 14), X, 1.0, .054, Math.PI / 2),
    at(new THREE.SphereGeometry(.027, 18, 12), X, 1.0, .088),                                  // 球形把手
    at(new THREE.CylinderGeometry(.0125, .0125, .014, 14), X, .925, .036, Math.PI / 2),        // 锁芯
    at(new THREE.TorusGeometry(.0245, .005, 8, 22), DW / 2 - .03, DH * .71, .027),             // 猫眼的圈
    ...[.24, 1.0, 1.82].map(y => at(new THREE.CylinderGeometry(.011, .011, .1, 8), -.004, y, .03)) // 合页
  ]);
  const holeGeo = merge([
    at(new THREE.CircleGeometry(.021, 16), DW / 2 - .03, DH * .71, .0262),
    at(new THREE.BoxGeometry(.003, .012, .002), X, .925, .0436)
  ]);
  function door(pivot, n) {
    const leaf = new THREE.Mesh(leafGeo, doorSkins[n % doorSkins.length]);
    leaf.position.set(DW / 2 - .03, DH / 2, 0);
    pivot.add(leaf, new THREE.Mesh(lockGeo, metal), new THREE.Mesh(holeGeo, dark));
  }

  // ---------------------------------------------------------------- 开着的门里：看得见门口一截，再往里就黑了
  const mouthGeo = (() => {
    const D = 1.5, w = 1.24, parts = [];
    const add = (g, r, gg, b) => {
      const p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const k = Math.pow(Math.max(0, 1 + p.getZ(i) / D), 1.7);
        col.set([r * k, gg * k, b * k], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); parts.push(g);
    };
    add(at(new THREE.PlaneGeometry(w, D, 1, 8), 0, .004, -D / 2, -Math.PI / 2), .30, .27, .23);
    add(at(new THREE.PlaneGeometry(w, D, 1, 8), 0, 2.5, -D / 2, Math.PI / 2), .34, .33, .29);
    for (const s of [-1, 1]) {
      add(at(new THREE.PlaneGeometry(D, 1.1, 8, 1), s * w / 2, .55, -D / 2, 0, -s * Math.PI / 2), .16, .24, .20);   // 半截绿墙裙
      add(at(new THREE.PlaneGeometry(D, 1.4, 8, 1), s * w / 2, 1.8, -D / 2, 0, -s * Math.PI / 2), .42, .40, .34);
      add(at(new THREE.BoxGeometry(.02, .1, D, 1, 1, 8), s * (w / 2 - .01), .05, -D / 2), .2, .12, .08);
    }
    add(at(new THREE.PlaneGeometry(w, 2.5), 0, 1.25, -D), 0, 0, 0);
    add(at(new THREE.BoxGeometry(.012, .3, .21), -w / 2 + .01, 1.5, -.42), .62, .58, .48);   // 墙上的挂历
    add(at(new THREE.BoxGeometry(.014, .08, .08), w / 2 - .01, 1.32, -.2), .6, .58, .52);     // 电灯开关
    for (const x of [-.36, -.25]) {                                                          // 门口一双拖鞋，鞋头朝外
      add(at(new THREE.CapsuleGeometry(.042, .15, 3, 10).scale(1, 1, .3), x, .02, -.3, Math.PI / 2), .22, .1, .09);
      add(at(new THREE.TorusGeometry(.043, .012, 6, 12, Math.PI), x, .026, -.25), .3, .13, .11);
    }
    return merge(parts);
  })();
  const mouthMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 });
  function doorMouth() { const m = new THREE.Mesh(mouthGeo, mouthMat); m.position.z = -.035; m.receiveShadow = true; return m; }

  // ---------------------------------------------------------------- 电表：铁皮箱、玻璃窗、字轮和转盘
  const meterFace = (() => {
    const [c, g] = sheet(384, 512), rnd = seeded(41);
    g.fillStyle = '#59615a'; g.fillRect(0, 0, 384, 512);
    g.globalAlpha = .5; g.globalCompositeOperation = 'multiply'; g.drawImage(pbr.rustFineDiff.image, 0, 0, 384, 512);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 5; g.strokeRect(14, 14, 356, 484);
    g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 2; g.strokeRect(19, 19, 346, 474);
    g.fillStyle = '#17191a'; g.fillRect(62, 58, 260, 262);
    g.fillStyle = '#b9b39b'; g.fillRect(74, 70, 236, 238);
    g.fillStyle = '#26241f'; g.textAlign = 'center'; g.font = '22px "SimSun","Songti SC",serif'; g.fillText('单相电度表', 192, 102);
    g.font = '14px serif'; g.fillText('220V  5(10)A  50Hz', 192, 212); g.fillText('DD28   kWh', 192, 292);
    [...'04172'].forEach((d, i) => {
      g.fillStyle = i === 4 ? '#7a1d18' : '#0c0c0c'; g.fillRect(88 + i * 42, 122, 38, 54);
      const s = g.createLinearGradient(0, 122, 0, 176); s.addColorStop(0, 'rgba(0,0,0,.8)'); s.addColorStop(.5, 'rgba(255,255,255,.12)'); s.addColorStop(1, 'rgba(0,0,0,.8)');
      g.fillStyle = '#e4dfcf'; g.font = 'bold 38px serif'; g.fillText(d, 107 + i * 42, 163); g.fillStyle = s; g.fillRect(88 + i * 42, 122, 38, 54);
    });
    g.fillStyle = '#1b1a17'; g.fillRect(100, 232, 184, 24); g.fillStyle = '#9c9c98'; g.fillRect(100, 240, 184, 7); g.fillStyle = '#a3241c'; g.fillRect(170, 240, 14, 7);
    const glass = g.createLinearGradient(74, 70, 310, 308); glass.addColorStop(0, 'rgba(230,240,240,.26)'); glass.addColorStop(.35, 'rgba(230,240,240,0)'); glass.addColorStop(.6, 'rgba(230,240,240,.1)'); glass.addColorStop(.7, 'rgba(230,240,240,0)');
    g.fillStyle = glass; g.fillRect(74, 70, 236, 238);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(20,15,10,${rnd() * .22})`; g.fillRect(rnd() * 384, 58 + rnd() * 262, 1 + rnd() * 3, 1 + rnd() * 3); }
    g.fillStyle = '#0e0f0f'; g.beginPath(); g.arc(192, 372, 12, 0, 7); g.fill();
    for (const [x, y] of [[36, 36], [348, 36], [36, 476], [348, 476]]) { g.fillStyle = '#2b2d2b'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#8c8f88'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 4); g.lineTo(x + 5, y + 4); g.stroke(); }
    g.fillStyle = '#c4b24a'; g.beginPath(); g.moveTo(192, 408); g.lineTo(224, 464); g.lineTo(160, 464); g.fill(); g.fillStyle = '#141310'; g.font = 'bold 40px serif'; g.fillText('⚡', 192, 460);
    return new THREE.MeshStandardMaterial({ map: map(c), roughness: .48, metalness: .3 });
  })();
  const meterSide = new THREE.MeshStandardMaterial({ map: pbr.rustFineDiff, normalMap: pbr.rustFineNor, color: 0x727a72, roughness: .6, metalness: .45 });
  const meterGeo = new THREE.BoxGeometry(.27, .36, .12);
  const conduitGeo = merge([[-.05, .018], [.05, .012]].map(([x, r]) => at(new THREE.CylinderGeometry(r, r, 1.2, 8), x, .78, 0)));
  function meter() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(meterGeo, [meterSide, meterSide, meterSide, meterSide, meterFace, meterSide]);
    box.castShadow = true; g.add(box, new THREE.Mesh(conduitGeo, meterSide));
    return g;
  }

  // ---------------------------------------------------------------- 水房
  // 平面按真实尺寸铺砖：不管墙多宽，砖都一样大
  function tiled(g, w, h) {
    const uv = g.attributes.uv, n = g.attributes.normal, d = g.parameters.depth ?? 0;
    for (let i = 0; i < uv.count; i++) {
      const across = Math.abs(n.getX(i)) > .5 && d ? d : w, up = Math.abs(n.getY(i)) > .5 && d ? d : h;
      uv.setXY(i, uv.getX(i) * across / 4.4, uv.getY(i) * up / 2.9);
    }
    return g;
  }
  const chrome = new THREE.MeshStandardMaterial({ normalMap: pbr.rustFineNor, color: 0x8b897c, roughness: .34, metalness: .5 });
  const tapGeo = side => {   // 水泥池上的老铜水龙头：横管、阀体、十字把、弯嘴
    const spout = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .005, .07], [0, -.004, .11], [0, -.045, .125]].map(p => new THREE.Vector3(...p)));
    const parts = [
      at(new THREE.CylinderGeometry(.02, .024, .03, 14), 0, 0, .012, Math.PI / 2),
      new THREE.TubeGeometry(spout, 16, .0125, 12, false),
      at(new THREE.CylinderGeometry(.016, .019, .035, 12), 0, .018, .06),
      at(new THREE.CylinderGeometry(.006, .006, .04, 8), 0, .05, .06),
      at(new THREE.CylinderGeometry(.0065, .0065, .07, 8), 0, .07, .06, 0, 0, Math.PI / 2),
      at(new THREE.CylinderGeometry(.0065, .0065, .07, 8), 0, .07, .06, Math.PI / 2)
    ];
    return merge(parts).rotateY(side > 0 ? 0 : Math.PI);
  };
  const grime = (() => {
    const [c, g] = sheet(1024, 400), rnd = seeded(77);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + rnd() * 40 | 0},${40 + rnd() * 30 | 0},${34},${rnd() * .28})`; g.beginPath(); g.arc(rnd() * 1024, rnd() * 400, rnd() * rnd() * 14, 0, 7); g.fill(); }
    for (let i = 0; i < 34; i++) { const x = rnd() * 1024, s = g.createLinearGradient(0, 0, 0, 400); s.addColorStop(0, 'rgba(70,66,54,.4)'); s.addColorStop(1, 'rgba(70,66,54,0)'); g.fillStyle = s; g.fillRect(x, 0, 2 + rnd() * 8, 160 + rnd() * 240); }
    for (const [x, y, r] of [[0, 400, 190], [1024, 0, 150], [1024, 400, 220], [0, 0, 120]]) {   // 边角掉银，发黑
      const s = g.createRadialGradient(x, y, 10, x, y, r); s.addColorStop(0, 'rgba(14,12,10,.95)'); s.addColorStop(.6, 'rgba(30,24,16,.55)'); s.addColorStop(1, 'rgba(30,24,16,0)'); g.fillStyle = s; g.fillRect(0, 0, 1024, 400);
    }
    g.strokeStyle = 'rgba(8,10,10,.85)'; g.lineWidth = 2.2;
    for (let k = 0; k < 7; k++) { let x = 706, y = 128, a = k * .9 + rnd() * .5; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { a += (rnd() - .5) * .5; x += Math.cos(a) * (20 + rnd() * 46); y += Math.sin(a) * (20 + rnd() * 46); g.lineTo(x, y); } g.stroke(); }
    return new THREE.MeshStandardMaterial({ map: map(c), transparent: true, roughness: .8, depthWrite: false });
  })();
  const mirrorTarget = new THREE.WebGLRenderTarget(768, 300, { type: THREE.HalfFloatType, samples: 2 });
  const mirrorMat = new THREE.ShaderMaterial({
    uniforms: { view: { value: mirrorTarget.texture }, lit: { value: 0 } },
    vertexShader: 'varying vec4 at;uniform mat4 seen;varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);at=seen*modelMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec4 at;varying vec2 u;uniform sampler2D view;uniform float lit;
      void main(){vec2 p=at.xy/at.w;vec3 c=texture2D(view,p+vec2(sin(u.y*31.)*.0012,0.)).rgb*vec3(.74,.82,.78);
      gl_FragColor=vec4(mix(vec3(.012,.016,.017),c,lit),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  mirrorMat.uniforms.seen = { value: new THREE.Matrix4() };
  const mirrors = [], eye = new THREE.PerspectiveCamera();
  function washroom(group, fy, tile, concrete) {
    const g = new THREE.Group(); g.position.set(0, fy, 0); group.add(g);
    const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const box = (w, h, d, mat, x, y, z) => put(mat === tile ? tiled(new THREE.BoxGeometry(w, h, d), w, h) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
    // 两面用的长水槽：砖砌的外壁，水泥抹的沿，里面真的凹下去
    box(1.84, .56, .84, tile, 0, .28, -3.4);
    for (const s of [-1, 1]) {
      box(1.84, .3, .06, tile, 0, .71, -3.4 + s * .39); box(.06, .3, .72, tile, s * .89, .71, -3.4);
      box(1.92, .035, .1, concrete, 0, .875, -3.4 + s * .4); box(.1, .035, .72, concrete, s * .91, .875, -3.4);
      box(1.72, .02, .3, concrete, 0, .575, -3.4 + s * .21);
      for (const x of [-.55, .55]) put(new THREE.CylinderGeometry(.028, .028, .006, 16), dark, x, .588, -3.4 + s * .2);
      const pipe = put(new THREE.CylinderGeometry(.016, .016, 1.6, 10), chrome, 0, 1.12, -3.4 + s * .1); pipe.rotation.z = Math.PI / 2;
      for (const x of [-.6, 0, .6]) put(tapGeo(s), chrome, x, 1.12, -3.4 + s * .1);
    }
    box(1.72, .7, .12, tile, 0, .92, -3.4);
    box(1.76, .03, .15, concrete, 0, 1.28, -3.4);
    const mirror = put(new THREE.PlaneGeometry(1.75, .68), mirrorMat, 0, 1.52, -5.225); mirror.castShadow = false; mirror.userData.floorY = fy;
    put(new THREE.PlaneGeometry(1.75, .68), grime, 0, 1.52, -5.221).castShadow = false;
    for (const s of [-1, 1]) { box(1.8, .025, .025, metal, 0, 1.52 + s * .35, -5.23); box(.025, .72, .025, metal, s * .885, 1.52, -5.23); }
    mirrors.push(mirror);
  }
  // 只有人进了水房才照一遍，走廊里远远看过去是一块黑
  function reflect(renderer, scene, camera, state) {
    const here = state.zone === 'washroom' && state.pz > -5.2, u = mirrorMat.uniforms;
    u.lit.value = here ? 1 : 0;
    if (!here) return;
    const mirror = mirrors.find(m => Math.abs(m.userData.floorY - state.py) < 1); if (!mirror) return;
    camera.updateMatrixWorld();
    const z = -5.225, flip = new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * z);
    eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    // 镜像相机：位置翻过去，朝向绕镜面翻，再左右翻一次保持右手系
    const p = camera.getWorldPosition(new THREE.Vector3()), f = camera.getWorldDirection(new THREE.Vector3());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    p.applyMatrix4(flip); f.z *= -1; up.z *= -1;
    eye.position.copy(p); eye.up.copy(up); eye.lookAt(p.clone().add(f)); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    u.seen.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // 近裁面推到镜子前面，不然拍到的是墙背面
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z - .02), old = renderer.clippingPlanes, target = renderer.getRenderTarget();
    renderer.clippingPlanes = [plane]; mirror.parent.visible = true; mirror.visible = false;
    renderer.setRenderTarget(mirrorTarget); renderer.clear(); renderer.render(scene, eye);
    renderer.setRenderTarget(target); renderer.clippingPlanes = old; mirror.visible = true;
  }

  // ---------------------------------------------------------------- 衬衫：前襟朝 +x
  function shirtCloth(base, seed) {
    const S = 1024, [c, g] = sheet(S, S), [b, h] = sheet(S, S), rnd = seeded(seed), F = S * .25;
    g.fillStyle = base; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 2) {
      g.fillStyle = `rgba(0,0,0,${.02 + rnd() * .035})`; g.fillRect(0, i, S, 1); g.fillStyle = `rgba(255,255,255,${rnd() * .03})`; g.fillRect(i, 0, 1, S);
      
    }
    // 拧干以后留下的细褶，斜着走
    for (let i = 0; i < 150; i++) {
      const x = rnd() * S, y = rnd() * S, l = 30 + rnd() * 130, a = 1.2 + (rnd() - .5) * 1.1;
      for (const [q, s, w] of [[g, `rgba(0,0,0,${.03 + rnd() * .05})`, 3], [h, 'rgba(60,60,60,.45)', 4], [h, 'rgba(180,180,180,.35)', 2]]) {
        q.strokeStyle = s; q.lineWidth = w; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * l * .5 + 9, y + Math.sin(a) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke();
      }
    }
    const line = (x, y, w, hh) => { g.strokeStyle = 'rgba(0,0,0,.26)'; g.lineWidth = 2; g.strokeRect(x, y, w, hh); h.strokeStyle = '#4c4c4c'; h.lineWidth = 3; h.strokeRect(x, y, w, hh); };
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(F - 19, 0, 38, S); line(F - 19, -4, 38, S + 8);
    g.setLineDash([5, 4]); line(F - 14, -4, 28, S + 8); g.setLineDash([]);
    for (let y = 70; y < S - 90; y += 142) {
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(F + 1.5, y + 2.5, 9, 0, 7); g.fill();
      g.fillStyle = '#c9c3b2'; g.beginPath(); g.arc(F, y, 8.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,60,46,.7)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#4a4236'; for (const [dx, dy] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { g.beginPath(); g.arc(dx + F, dy + y, 1.3, 0, 7); g.fill(); }
      h.fillStyle = '#e0e0e0'; h.beginPath(); h.arc(F, y, 8.5, 0, 7); h.fill();
    }
    line(F - 150, 235, 96, 118); line(F - 150, 235, 96, 20);   // 左胸口袋
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, S - 22, S, 2);
    const damp = g.createLinearGradient(0, S * .62, 0, S); damp.addColorStop(0, 'rgba(20,20,16,0)'); damp.addColorStop(1, 'rgba(20,20,16,.42)'); g.fillStyle = damp; g.fillRect(0, 0, S, S);
    for (const [x, y, r] of [[F + 120, 610, 80], [F - 60, 760, 54], [S * .72, 420, 120]]) {   // 洗不掉的黄印子
      const s = g.createRadialGradient(x, y, r * .5, x, y, r); s.addColorStop(0, 'rgba(96,72,36,.05)'); s.addColorStop(.86, 'rgba(84,58,26,.12)'); s.addColorStop(1, 'rgba(84,58,26,0)'); g.fillStyle = s; g.fillRect(0, 0, S, S);
    }
    return new THREE.MeshStandardMaterial({ map: map(c), bumpMap: map(b, false), bumpScale: .9, roughness: .95, side: THREE.DoubleSide });
  }
  const cloth = { pale: shirtCloth('#8f8f86', 21), dark: shirtCloth('#39434b', 22), ochre: shirtCloth('#75654b', 23) };
  const slope = z => -.052 - Math.pow(Math.min(1, Math.abs(z) / .215), 1.25) * .062;   // 衣架的肩线
  function shirtBody(seed) {
    const rnd = seeded(seed), g = new THREE.CylinderGeometry(.215, .235, .74, 56, 28, true), p = g.attributes.position;
    const folds = [0, 1, 2, 3].map(() => [rnd() * 6.283, 2 + (rnd() * 3 | 0), .006 + rnd() * .007]);
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.max(0, (.37 - p.getY(i)) / .74), c = Math.cos(a), s = Math.sin(a);
      let z = s * (.212 + .02 * d), x = Math.sign(c) * Math.pow(Math.abs(c), .8) * (.034 + .038 * Math.sqrt(d));
      for (const [ph, n, k] of folds) x += Math.sin(a * n + ph + d * .8) * k * d * 1.5;
      x += Math.sin(s * 9 + 1.3) * .007 * d;
      const drop = -.7 * d - .02 * (1 - Math.abs(s)) * d + Math.sin(a * 2 + 1) * .008 * d;   // 前后襟略长，两侧开衩略短
      p.setXYZ(i, x, slope(z) * (1 - d) - .115 * d + drop, z);
    }
    g.computeVertexNormals(); return g;
  }
  function sleeve(side, seed) {
    const rnd = seeded(seed + side), g = new THREE.CylinderGeometry(1, 1, 1, 26, 22, true), p = g.attributes.position, uv = g.attributes.uv, k1 = rnd() * 6;
    for (let i = 0; i < p.count; i++) {
      const d = Math.max(0, .5 - p.getY(i)), a = Math.atan2(p.getZ(i), p.getX(i)), cuff = d > .9;
      const r = cuff ? .043 : .072 - .026 * d, w = Math.sin(d * 21 + k1 + Math.cos(a) * 2) * .0035 * (cuff ? 0 : 1);
      p.setXYZ(i, Math.cos(a) * (r * .5 + w) + .012 * Math.sin(d * 3), -.115 - .58 * d - Math.sin(a) * side * .034 * (1 - d) - .012 * (1 - d), side * (.196 + .052 * Math.sin(d * 1.9)) + Math.sin(a) * r * .8);
      uv.setXY(i, .5 + uv.getX(i) * .3, uv.getY(i));
    }
    g.computeVertexNormals(); return g;
  }
  const collarGeo = (() => {   // 领座加翻下来的领面，前面留口
    const open = .5, stand = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true, Math.PI / 2 + open / 2, Math.PI * 2 - open);
    const fall = new THREE.CylinderGeometry(1, 1, 1, 28, 3, true, Math.PI / 2 + open / 2, Math.PI * 2 - open);
    let p = stand.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * .036, p.getY(i) > 0 ? -.022 : -.066, p.getZ(i) * .066);
    p = fall.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = .5 - p.getY(i), x = p.getX(i), z = p.getZ(i), tip = Math.pow(Math.max(0, x), 6);   // 领尖
      p.setXYZ(i, x * (.038 + .022 * d) + tip * .012 * d, -.02 - (.044 + .034 * tip) * d, z * (.068 + .03 * d));
    }
    for (const g of [stand, fall]) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + uv.getX(i) * .4, .5 + uv.getY(i) * .08); g.computeVertexNormals(); }
    return merge([stand, fall]);
  })();
  function shirt(color, seed) {
    const mat = cloth[color];
    return { body: new THREE.Mesh(shirtBody(seed), mat), sleeves: [-1, 1].map(s => new THREE.Mesh(sleeve(s, seed), mat)), collar: new THREE.Mesh(collarGeo, mat) };
  }

  // 大面沿用楼内水磨石。用真实米数分砖，免得透视下整条走廊变成一块亮板。
  function corridorFloor(halfWidth, lobbyWidth, firstBay, lastBay, end) {
    const floor = new THREE.MeshStandardMaterial({
      map: pbr.cloneRepeat(pbr.terrazzoDiff, 1, 1),
      normalMap: pbr.cloneRepeat(pbr.concreteNor, .32, .32),
      normalScale: new THREE.Vector2(.65, .65),
      roughness: .62
    });
    floor.onBeforeCompile = shader => {
      shader.uniforms.slab = { value: pbr.concreteDiff };
      shader.uniforms.wear = { value: pbr.tongFloorDiff };
      shader.uniforms.wing = { value: new THREE.Vector4(halfWidth, firstBay, lastBay, lobbyWidth) };
      shader.uniforms.landing = { value: end };
      shader.vertexShader = 'varying float vFloorLevel;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vFloorLevel = modelMatrix[3].y;
      `);
      shader.fragmentShader = 'uniform sampler2D slab, wear; uniform vec4 wing; uniform float landing; varying float vFloorLevel;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', `
          vec2 metres = vMapUv;
          // 每层的裂缝、积水位置不同，分格仍和墙脚、平台对齐。
          vec2 tile = metres / .45;
          vec2 cell = floor(tile);
          float shade = fract(52.982 * fract(dot(cell, vec2(.06711, .00584))));
          vec2 edge = abs(fract(tile + .5) - .5);
          vec2 aa = max(fwidth(tile), vec2(.0001));
          vec2 joint = 1. - smoothstep(vec2(.003), .009 + aa, edge);
          joint *= min(vec2(1.), .026 / aa);
          float grout = max(joint.x, joint.y);
          vec2 patchUV = metres + vec2(.32,-.53) * vFloorLevel;
          vec3 stone = texture2D(map, metres * .48).rgb;
          vec3 damage = texture2D(slab, patchUV * .32 + .34).rgb;
          float grain = texture2D(map, metres * 1.25 + .21).g;
          float stains = texture2D(wear, patchUV * .194 + .28).r;
          float damp = texture2D(wear, patchUV.yx * vec2(.43,.15) - .3).r;
          float sides = smoothstep(wing.y-.1, wing.y, abs(metres.x)) *
                        (1.-smoothstep(wing.z, wing.z+.12, abs(metres.x)));
          float rim = max(0., mix(abs(metres.x) > landing ? 2.35 : wing.w, wing.x, sides) - abs(metres.y));
          float traffic = 1. - smoothstep(.10, .65, abs(metres.y + .11*sin(metres.x*1.63)));
          float dirt = 1. - smoothstep(.015, .30 + 2.*stains, rim);
          float cracks = (1.-smoothstep(.045, .175, damage.g)) * smoothstep(.012,.065,damp);
          float soak = texture2D(wear, patchUV * vec2(.088,.152) + .43).r;
          float wet = smoothstep(.069, .082, soak + damp*.61 + .012*dirt - .012*cracks);
          float scuff = texture2D(slab, patchUV * vec2(.13,1.31)).g;
          float grit = smoothstep(.23,.34,grain) * (1. - traffic*.65);
          float contact = mix(.24, 1., smoothstep(.0, .16, rim));
          vec3 body = mix(stone,damage,.19) * vec3(.118,.238,.39);
          body *= (.60 + .54*shade) * (.27 + 14.*stains) * (.55 + 2.8*grain);
          body *= contact * (1.-.53*dirt) * (1.-.52*cracks) * (1.-.45*wet);
          body *= (.75 + .5*traffic) * (.67 + 2.1*scuff);
          body += .018*grit * contact * (1.-wet);
          diffuseColor.rgb *= body * (1. - .73*grout);
        `)
        .replace('#include <roughnessmap_fragment>', `
          float roughnessFactor = clamp(.62 + .1*shade - .13*traffic - .32*wet + .27*grout + .18*cracks, .185, .95);
        `);
    };
    return floor;
  }

  return { door, doorMouth, meter, washroom, tiled, reflect, shirt, corridorFloor };
}
