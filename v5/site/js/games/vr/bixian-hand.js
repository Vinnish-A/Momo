// 请笔仙 3D 旧圆珠笔暗室单笔透明叠加层（无 3D 手遮挡，鼠标直接控笔）
// 表现重点：深夜暗室窄台灯光圈下的 90 年代英雄 0.5mm 渗墨旧圆珠笔；
// 平时紧跟鼠标，回答时笔杆上半截像被桌子对面看不见的手攥住一样倾斜角力、高频震颤；
// 桌子对面隐形低头人影在 3D 台灯下真实遮挡笔身光线；松手瞬间台灯骤灭，只剩冷光里笔尖直指屏幕外的玩家。
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

function setTexSRGB(tex, aniso) {
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  else if ('encoding' in tex) tex.encoding = THREE.sRGBEncoding;
  if (aniso) tex.anisotropy = aniso;
  return tex;
}

function makeRustBrassTex(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a88948';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(48,34,18,0.28)' : 'rgba(230,208,148,0.16)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 1 + Math.random() * 3);
  }
  const ig = ctx.createLinearGradient(0, 0, 0, 64);
  ig.addColorStop(0, 'rgba(10, 15, 48, 0.90)');
  ig.addColorStop(1, 'rgba(10, 15, 48, 0)');
  ctx.fillStyle = ig;
  ctx.fillRect(0, 0, 128, 64);
  return setTexSRGB(new THREE.CanvasTexture(c), maxAniso);
}

function makeVintagePenBarrelTextures(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0.00, '#7d735d');
  bg.addColorStop(0.18, '#b4aa90');
  bg.addColorStop(0.38, '#c6bc9f');
  bg.addColorStop(0.50, '#998f77');
  bg.addColorStop(0.70, '#beb49a');
  bg.addColorStop(0.88, '#877d66');
  bg.addColorStop(1.00, '#7d735d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  for (let f = 0; f < 6; f++) {
    const fx = Math.round((f / 6) * 512);
    ctx.fillStyle = (f % 2 === 0) ? 'rgba(255, 248, 232, 0.18)' : 'rgba(44, 38, 28, 0.18)';
    ctx.fillRect(fx, 0, 5, 512);
  }

  const inkCore = ctx.createLinearGradient(0, 512, 0, 0);
  inkCore.addColorStop(0.00, 'rgba(14, 20, 56, 0.16)');
  inkCore.addColorStop(0.28, 'rgba(18, 28, 86, 0.42)');
  inkCore.addColorStop(0.95, 'rgba(10, 16, 58, 0.50)');
  inkCore.addColorStop(1.00, 'rgba(10, 16, 58, 0.24)');
  ctx.fillStyle = inkCore;
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(182, 275);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(148, 114, 46, 0.80)';
  ctx.font = 'bold 20px "Noto Serif CJK SC", monospace';
  ctx.fillText('HERO · 英雄  0.5mm   98-17', -120, 0);
  ctx.restore();

  const b = document.createElement('canvas');
  b.width = 256; b.height = 256;
  const bctx = b.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const sx = Math.random() * 512, sy = Math.random() * 512;
    ctx.strokeStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.09)' : 'rgba(42,36,28,0.16)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 18, sy + (Math.random() - 0.5) * 34);
    ctx.stroke();
    bctx.strokeStyle = 'rgba(100,100,100,0.38)';
    bctx.beginPath();
    bctx.moveTo(sx * 0.5, sy * 0.5);
    bctx.lineTo(sx * 0.5 + 4, sy * 0.5 + 9);
    bctx.stroke();
  }
  const map = setTexSRGB(new THREE.CanvasTexture(c), maxAniso);
  const bump = new THREE.CanvasTexture(b);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function makePenRubberGripTextures(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas');
  b.width = 256; b.height = 256;
  const bctx = b.getContext('2d');
  ctx.fillStyle = '#17233b';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 18; y <= 238; y += 20) {
    ctx.fillStyle = 'rgba(5, 8, 15, 0.76)';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = 'rgba(56, 80, 118, 0.22)';
    ctx.fillRect(0, y + 5, 256, 2);
    bctx.fillStyle = '#242424';
    bctx.fillRect(0, y, 256, 5);
    bctx.fillStyle = '#bababa';
    bctx.fillRect(0, y + 6, 256, 8);
  }
  const smudge = ctx.createRadialGradient(128, 52, 4, 128, 52, 62);
  smudge.addColorStop(0, 'rgba(6, 10, 30, 0.75)');
  smudge.addColorStop(1, 'rgba(6, 10, 30, 0)');
  ctx.fillStyle = smudge;
  ctx.fillRect(0, 0, 256, 130);
  const map = setTexSRGB(new THREE.CanvasTexture(c), maxAniso);
  const bump = new THREE.CanvasTexture(b);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

function createHeroBallpointPen(maxAniso, rustMetalTex) {
  const penPivot = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.x = Math.PI;
  inner.position.y = 0.1004;
  penPivot.add(inner);

  const penBarrelTex = makeVintagePenBarrelTextures(maxAniso);
  const penGripTex = makePenRubberGripTextures(maxAniso);

  const penBarrelMat = new THREE.MeshStandardMaterial({
    map: penBarrelTex.map, bumpMap: penBarrelTex.bump, bumpScale: 0.0004,
    color: 0xe2d8c5, roughness: 0.36, metalness: 0.03
  });
  const penGripMat = new THREE.MeshStandardMaterial({
    map: penGripTex.map, bumpMap: penGripTex.bump, bumpScale: 0.001,
    roughness: 0.80, metalness: 0.03
  });
  const penBrassMat = new THREE.MeshStandardMaterial({
    map: rustMetalTex, bumpMap: rustMetalTex, bumpScale: 0.00035,
    color: 0xd4b570, roughness: 0.30, metalness: 0.70
  });
  const penChromeMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2da, roughness: 0.24, metalness: 0.78
  });
  const inkBeadMat = new THREE.MeshStandardMaterial({
    color: 0x090f2e, roughness: 0.06, metalness: 0.38
  });

  const barrelGeo = new THREE.CylinderGeometry(0.0046, 0.0043, 0.148, 24, 1, false);
  const bpPos = barrelGeo.attributes.position;
  for (let i = 0; i < bpPos.count; i++) {
    const vx = bpPos.getX(i), vz = bpPos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.0001) {
      const hexMod = 1.0 - 0.048 * Math.cos(Math.atan2(vz, vx) * 6.0);
      bpPos.setX(i, vx * hexMod);
      bpPos.setZ(i, vz * hexMod);
    }
  }
  barrelGeo.computeVertexNormals();
  const barrel = new THREE.Mesh(barrelGeo, penBarrelMat);

  const gripPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const gy = 0.012 + t * 0.044;
    const waist = 0.0051 - Math.sin(t * Math.PI) * 0.00028 + (t > 0.88 ? -0.0004 : 0);
    gripPts.push(new THREE.Vector2(waist, gy));
  }
  const grip = new THREE.Mesh(new THREE.LatheGeometry(gripPts, 24), penGripMat);

  const tipPts = [
    new THREE.Vector2(0.0045, 0.073),
    new THREE.Vector2(0.0045, 0.077),
    new THREE.Vector2(0.0037, 0.078),
    new THREE.Vector2(0.0035, 0.081),
    new THREE.Vector2(0.0015, 0.095),
    new THREE.Vector2(0.0009, 0.0985),
    new THREE.Vector2(0.00045, 0.100)
  ];
  const brassTip = new THREE.Mesh(new THREE.LatheGeometry(tipPts, 20), penBrassMat);
  const trimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0047, 0.0047, 0.0035, 20), penChromeMat);
  trimRing.position.y = 0.011;
  const rearCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0046, 0.008, 20), penChromeMat);
  rearCollar.position.y = -0.075;
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.0029, 0.0031, 0.013, 16), penChromeMat);
  plunger.position.y = -0.084;

  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.073, 0.0044),
    new THREE.Vector3(0, -0.071, 0.0068),
    new THREE.Vector3(0, -0.048, 0.0064),
    new THREE.Vector3(0, -0.029, 0.0053)
  ]);
  const metalClip = new THREE.Mesh(new THREE.TubeGeometry(clipCurve, 12, 0.0009, 8, false), penChromeMat);
  metalClip.scale.set(1.55, 1.0, 0.75);
  const clipBall = new THREE.Mesh(new THREE.SphereGeometry(0.00145, 10, 10), penChromeMat);
  clipBall.position.set(0, -0.029, 0.0051);

  const inkBead = new THREE.Mesh(new THREE.SphereGeometry(0.0011, 12, 12), inkBeadMat);
  inkBead.position.y = 0.1003;
  inkBead.scale.setScalar(0.55);

  for (const m of [barrel, grip, trimRing, brassTip, rearCollar, plunger, metalClip, clipBall, inkBead]) {
    m.castShadow = true;
    m.receiveShadow = true;
    inner.add(m);
  }
  return { penPivot, inkBead };
}

export function createBixian3DOverlay(boardWrap, cv) {
  const glCv = document.createElement('canvas');
  glCv.className = 'wwg-bx-gl';
  boardWrap.appendChild(glCv);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: glCv,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });
  } catch (e) {
    glCv.remove();
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.04, 2.0);
  camera.position.set(0, -0.018, 0.42);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  // 深夜极低底光 + 桌子对面低角度昏黄窄台灯（把笔影长长拉向玩家一侧；松手瞬间台灯啪地熄灭，只剩极暗屏幕冷光）
  const amb = new THREE.AmbientLight(0x232c3d, 0.34);
  scene.add(amb);

  const deskSpot = new THREE.SpotLight(0xffcf8c, 3.4, 1.4, 0.68, 0.72, 1.5);
  deskSpot.position.set(-0.04, 0.28, 0.34);
  deskSpot.target.position.set(0.0, -0.02, 0.0);
  deskSpot.castShadow = true;
  deskSpot.shadow.mapSize.set(1024, 1024);
  deskSpot.shadow.camera.near = 0.08;
  deskSpot.shadow.camera.far = 1.1;
  deskSpot.shadow.bias = -0.0005;
  deskSpot.shadow.radius = 4.2;
  scene.add(deskSpot, deskSpot.target);

  const coldMonitorRim = new THREE.DirectionalLight(0x6d89b8, 0.42);
  coldMonitorRim.position.set(0.16, -0.32, 0.28);
  scene.add(coldMonitorRim);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.ShadowMaterial({ color: 0x070605, opacity: 0.46 })
  );
  shadowPlane.position.z = 0;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);



  const rustMetalTex = makeRustBrassTex(maxAniso);
  const { penPivot, inkBead } = createHeroBallpointPen(maxAniso, rustMetalTex);
  scene.add(penPivot);

  const _upY = new THREE.Vector3(0, 1, 0);
  const _rayPt = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  const _paperPos = new THREE.Vector3();
  const _tailWorld = new THREE.Vector3();
  const _qPen = new THREE.Quaternion();
  const _qPenRoll = new THREE.Quaternion();

  function projectToPaper(nx, ny, out) {
    const ndcX = nx * 2 - 1;
    const ndcY = 1 - ny * 2;
    _rayPt.set(ndcX, ndcY, 0.5).unproject(camera);
    _rayDir.subVectors(_rayPt, camera.position).normalize();
    const t = -camera.position.z / (_rayDir.z || -1e-5);
    out.copy(camera.position).addScaledVector(_rayDir, t);
    return out;
  }

  let holdBlend = 0;
  let wildLift = 0;
  let presenceSmooth = 0;
  let lastW = 0, lastH = 0, lastDpr = 0;

  function syncLayout(BW, BH, dpr) {
    glCv.style.left = cv.offsetLeft + 'px';
    glCv.style.top = cv.offsetTop + 'px';
    glCv.style.width = BW + 'px';
    glCv.style.height = BH + 'px';
    if (BW !== lastW || BH !== lastH || dpr !== lastDpr) {
      lastW = BW; lastH = BH; lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(BW, BH, false);
      camera.aspect = BW / BH;
      camera.updateProjectionMatrix();
    }
  }

  function renderFrame(state) {
    const {
      BW, BH, dpr, fdt, tt,
      nx, ny, ang,
      held, auth, wildOn, still,
      pullX, pullY, inkOn,
      presence, lampOut
    } = state;

    syncLayout(BW, BH, dpr);

    const dt = fdt || 1 / 60;
    const targetHold = (held && !wildOn) ? 1 : 0;
    holdBlend = lerp(holdBlend, targetHold, 1 - Math.exp(-(targetHold > holdBlend ? 12 : 9) * dt));

    const targetWild = wildOn ? (1 - clamp(still, 0, 1) * 0.90) : 0;
    wildLift = lerp(wildLift, targetWild, 1 - Math.exp(-11 * dt));

    presenceSmooth = lerp(presenceSmooth, clamp(presence || 0, 0, 1), 1 - Math.exp(-1.6 * dt));

    projectToPaper(nx, ny, _paperPos);

    // 未按住：旧圆珠笔孤零零平躺在昏暗纸面上 (elev ≈ 0.028)
    // 鼠标按住：单支圆珠笔自己竖立起来 (elev ≈ 1.06 rad ≈ 61°) 笔尖压纸
    const activeLift = Math.max(holdBlend, wildLift);
    let elev = lerp(0.028, 1.06, activeLift);
    let nibZ = lerp(0.0040, 0.0005, activeLift);
    if (wildOn && still > 0.5) {
      const settle = clamp((still - 0.5) * 2, 0, 1);
      elev = lerp(elev, 0.020, settle);
      nibZ = lerp(nibZ, 0.0046, settle);
    }

    // 「隐形共握抢笔」物理反馈：
    // 平时笔尾朝向你的右下侧；一旦「它」发力回答 (auth > 0)，笔尾明明没人碰，却被一股无形手指往桌子对面 (+Y_world) 扳过去，并伴随高频角力微颤！
    const strain = held ? clamp(auth, 0, 1) : 0;
    const struggleJitter = strain > 0.04
      ? (Math.sin(tt * 33.0) * 0.018 + Math.sin(tt * 57.0 + 1.1) * 0.013 + Math.cos(tt * 21.0) * 0.015) * strain
      : 0;
    // 玩家鼠标往一侧拽 (pullX, pullY)，无形力量把笔杆上端往反方向/对面扳
    const ghostLeanX = (-clamp(pullX || 0, -0.3, 0.3) * 0.52 - 0.14 * strain) * holdBlend;
    const ghostLeanY = (clamp(pullY || 0, -0.3, 0.3) * 0.52 + 0.38 * strain) * holdBlend;

    const cosE = Math.cos(elev), sinE = Math.sin(elev);
    _tailWorld.set(
      cosE * Math.cos(ang + struggleJitter) + ghostLeanX,
      -cosE * Math.sin(ang + struggleJitter) + ghostLeanY,
      sinE
    ).normalize();

    penPivot.position.set(_paperPos.x, _paperPos.y, nibZ);
    _qPen.setFromUnitVectors(_upY, _tailWorld);
    _qPenRoll.setFromAxisAngle(_upY, 0.45 + strain * 0.65 + struggleJitter * 2.2);
    penPivot.quaternion.copy(_qPen).multiply(_qPenRoll);

    inkBead.scale.setScalar(0.55 + (inkOn ? 0.85 : strain * 0.55));



    // 台灯明暗：松手或画完阴圈时台灯熄灭/接触不良闪烁
    if (lampOut) {
      deskSpot.intensity = lerp(deskSpot.intensity, 0.0, 1 - Math.exp(-16 * dt));
      coldMonitorRim.intensity = 0.78;
    } else {
      const humFlicker = (strain > 0.22 || wildOn)
        ? 1.0 - (0.14 * strain + (wildOn ? 0.28 : 0)) * (0.5 + 0.5 * Math.sin(tt * 31.0 + Math.sin(tt * 13.0) * 2.0))
        : 1.0 - 0.02 * Math.sin(tt * 9.0);
      deskSpot.intensity = 3.4 * humFlicker;
      coldMonitorRim.intensity = 0.42;
    }

    renderer.render(scene, camera);
  }

  function dispose() {
    try {
      glCv.remove();
      renderer.dispose();
    } catch (e) { /* ignore */ }
  }

  return { ready: true, glCv, syncLayout, renderFrame, dispose };
}
