// 请笔仙 3D 持笔手部与旧圆珠笔透明叠加层（与筒子楼走阴同款解剖右手 + 90年代英雄 0.5mm 渗墨圆珠笔）
// 保留底层 2D 作业本字迹（是/否/在/不在/0-9）锐利可读与全部指针交互，仅接管圆珠笔与持笔手部的三维空间呈现。
import * as THREE from 'three';
import { createAnatomicalFpvSystem } from './tongzilou-fpv-hand.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

function setTexSRGB(THREE_NS, tex, aniso) {
  if ('colorSpace' in tex && THREE_NS.SRGBColorSpace) tex.colorSpace = THREE_NS.SRGBColorSpace;
  else if ('encoding' in tex) tex.encoding = THREE_NS.sRGBEncoding;
  if (aniso) tex.anisotropy = aniso;
  return tex;
}

function buildLoftedTubeGeometry(rings, radialSegs, capStart, capEnd) {
  const segs = radialSegs || 20;
  const positions = [], uvs = [], indices = [];
  const ringCount = rings.length;
  for (let r = 0; r < ringCount; r++) {
    const rg = rings[r];
    const vCoord = r / Math.max(1, ringCount - 1);
    const cx = rg.x || 0, cy = rg.y || 0, cz = rg.z || 0;
    const foldAmp = rg.foldAmp || 0, foldFreq = rg.foldFreq || 5;
    for (let s = 0; s <= segs; s++) {
      const uCoord = s / segs, theta = uCoord * Math.PI * 2;
      const fold = foldAmp ? (Math.sin(theta * foldFreq + r * 0.9) * foldAmp) : 0;
      positions.push(cx + Math.cos(theta) * (rg.rx + fold), cy + Math.sin(theta) * (rg.ry + fold), cz);
      uvs.push(uCoord, vCoord);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }
  if (capStart) {
    const r0 = rings[0], cIdx = positions.length / 3;
    positions.push(r0.x || 0, r0.y || 0, (r0.z || 0) + (r0.capOffset || 0));
    uvs.push(0.5, 0.0);
    for (let s = 0; s < segs; s++) indices.push(cIdx, s + 1, s);
  }
  if (capEnd) {
    const rl = rings[ringCount - 1], base = (ringCount - 1) * stride, cIdx = positions.length / 3;
    positions.push(rl.x || 0, rl.y || 0, (rl.z || 0) + (rl.capOffset || 0));
    uvs.push(0.5, 1.0);
    for (let s = 0; s < segs; s++) indices.push(cIdx, base + s, base + s + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeRustBrassTex(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b99b58';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(60,44,24,0.22)' : 'rgba(235,215,155,0.16)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 1 + Math.random() * 3);
  }
  // 笔尖渗出的深蓝黑圆珠笔油墨渍
  const ig = ctx.createLinearGradient(0, 0, 0, 56);
  ig.addColorStop(0, 'rgba(12, 18, 52, 0.82)');
  ig.addColorStop(1, 'rgba(12, 18, 52, 0)');
  ctx.fillStyle = ig;
  ctx.fillRect(0, 0, 128, 56);
  return setTexSRGB(THREE, new THREE.CanvasTexture(c), maxAniso);
}

function makeVintagePenBarrelTextures(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0.00, '#8d836c');
  bg.addColorStop(0.18, '#bfb59c');
  bg.addColorStop(0.38, '#cfc6ae');
  bg.addColorStop(0.50, '#a69d86');
  bg.addColorStop(0.70, '#cac1a8');
  bg.addColorStop(0.88, '#968c74');
  bg.addColorStop(1.00, '#8d836c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  for (let f = 0; f < 6; f++) {
    const fx = Math.round((f / 6) * 512);
    ctx.fillStyle = (f % 2 === 0) ? 'rgba(255, 250, 238, 0.18)' : 'rgba(55, 48, 36, 0.16)';
    ctx.fillRect(fx, 0, 5, 512);
  }

  const inkCore = ctx.createLinearGradient(0, 512, 0, 0);
  inkCore.addColorStop(0.00, 'rgba(18, 26, 62, 0.12)');
  inkCore.addColorStop(0.28, 'rgba(22, 34, 96, 0.36)');
  inkCore.addColorStop(0.95, 'rgba(14, 22, 68, 0.44)');
  inkCore.addColorStop(1.00, 'rgba(14, 22, 68, 0.20)');
  ctx.fillStyle = inkCore;
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(182, 275);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(156, 122, 52, 0.78)';
  ctx.font = 'bold 20px "Noto Serif CJK SC", monospace';
  ctx.fillText('HERO · 英雄  0.5mm   98-17', -120, 0);
  ctx.restore();

  const b = document.createElement('canvas');
  b.width = 256; b.height = 256;
  const bctx = b.getContext('2d');
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 360; i++) {
    const sx = Math.random() * 512, sy = Math.random() * 512;
    ctx.strokeStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.10)' : 'rgba(48,42,34,0.13)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 18, sy + (Math.random() - 0.5) * 34);
    ctx.stroke();
    bctx.strokeStyle = 'rgba(105,105,105,0.35)';
    bctx.beginPath();
    bctx.moveTo(sx * 0.5, sy * 0.5);
    bctx.lineTo(sx * 0.5 + 4, sy * 0.5 + 9);
    bctx.stroke();
  }
  const map = setTexSRGB(THREE, new THREE.CanvasTexture(c), maxAniso);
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
  ctx.fillStyle = '#1b2944';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 18; y <= 238; y += 20) {
    ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = 'rgba(62, 88, 128, 0.24)';
    ctx.fillRect(0, y + 5, 256, 2);
    bctx.fillStyle = '#282828';
    bctx.fillRect(0, y, 256, 5);
    bctx.fillStyle = '#b6b6b6';
    bctx.fillRect(0, y + 6, 256, 8);
  }
  // 长期紧攥留下的深蓝墨印与汗渍
  const smudge = ctx.createRadialGradient(132, 48, 4, 132, 48, 56);
  smudge.addColorStop(0, 'rgba(8, 12, 34, 0.68)');
  smudge.addColorStop(1, 'rgba(8, 12, 34, 0)');
  ctx.fillStyle = smudge;
  ctx.fillRect(0, 0, 256, 120);
  const map = setTexSRGB(THREE, new THREE.CanvasTexture(c), maxAniso);
  const bump = new THREE.CanvasTexture(b);
  bump.anisotropy = maxAniso;
  return { map, bump };
}

// 构造以笔尖为原点 (0,0,0)、笔尾沿 +Y (0 -> +0.191m) 延伸的旧圆珠笔
function createHeroBallpointPen(maxAniso, rustMetalTex) {
  const penPivot = new THREE.Group();
  const inner = new THREE.Group();
  // 原网格笔尖在 +0.1004，笔尾在 -0.0905；绕 X 翻转 180° 后平移 +0.1004，使笔尖精确位于 (0,0,0)，笔杆向 +Y 延伸
  inner.rotation.x = Math.PI;
  inner.position.y = 0.1004;
  penPivot.add(inner);

  const penBarrelTex = makeVintagePenBarrelTextures(maxAniso);
  const penGripTex = makePenRubberGripTextures(maxAniso);

  const penBarrelMat = new THREE.MeshStandardMaterial({
    map: penBarrelTex.map, bumpMap: penBarrelTex.bump, bumpScale: 0.00035,
    color: 0xe8dfd0, roughness: 0.34, metalness: 0.03
  });
  const penGripMat = new THREE.MeshStandardMaterial({
    map: penGripTex.map, bumpMap: penGripTex.bump, bumpScale: 0.0009,
    roughness: 0.78, metalness: 0.03
  });
  const penBrassMat = new THREE.MeshStandardMaterial({
    map: rustMetalTex, bumpMap: rustMetalTex, bumpScale: 0.0003,
    color: 0xdcc07c, roughness: 0.28, metalness: 0.68
  });
  const penChromeMat = new THREE.MeshStandardMaterial({
    color: 0xd2dce4, roughness: 0.22, metalness: 0.76
  });
  const inkBeadMat = new THREE.MeshStandardMaterial({
    color: 0x0b1133, roughness: 0.08, metalness: 0.35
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

  const inkBead = new THREE.Mesh(new THREE.SphereGeometry(0.00105, 12, 12), inkBeadMat);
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
  // 42cm 桌面俯视视角：z = 0 平面高约 25.7cm、宽约 34.2cm，与解剖手/圆珠笔真实米制尺寸 1:1 对应
  const camera = new THREE.PerspectiveCamera(34, 4 / 3, 0.04, 2.0);
  camera.position.set(0, -0.018, 0.42);
  camera.up.set(0, 1, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  // 深夜书桌暖台灯主光（在纸面上投下真实柔和的笔杆与手指阴影）+ 屏幕微冷补光
  const amb = new THREE.AmbientLight(0xd9dff0, 0.95);
  scene.add(amb);
  const hemi = new THREE.HemisphereLight(0xf3efe6, 0x3b3530, 0.72);
  scene.add(hemi);

  const deskLamp = new THREE.DirectionalLight(0xffe7c4, 2.15);
  deskLamp.position.set(-0.22, 0.24, 0.46);
  deskLamp.castShadow = true;
  deskLamp.shadow.mapSize.set(1024, 1024);
  deskLamp.shadow.camera.near = 0.08;
  deskLamp.shadow.camera.far = 1.1;
  deskLamp.shadow.camera.left = -0.26;
  deskLamp.shadow.camera.right = 0.26;
  deskLamp.shadow.camera.top = 0.22;
  deskLamp.shadow.camera.bottom = -0.22;
  deskLamp.shadow.bias = -0.0006;
  deskLamp.shadow.radius = 3.2;
  scene.add(deskLamp);

  const monitorFill = new THREE.DirectionalLight(0xa7c2e8, 0.62);
  monitorFill.position.set(0.18, -0.26, 0.36);
  scene.add(monitorFill);

  // 透明接影纸平面（只接收圆珠笔与紧攥右手的真实投影，完全透出底层 2D 手写作业本纸）
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.ShadowMaterial({ color: 0x161412, opacity: 0.26 })
  );
  shadowPlane.position.z = 0;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const rustMetalTex = makeRustBrassTex(maxAniso);
  const { penPivot, inkBead } = createHeroBallpointPen(maxAniso, rustMetalTex);
  scene.add(penPivot);

  // 解剖级持笔右手（与筒子楼逃杀第一人称右手同源模型与夜行深色袖口）
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.88, metalness: 0.02 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.84, metalness: 0.02 });
  const fpvSystem = createAnatomicalFpvSystem(THREE, renderer, maxAniso, rustMetalTex);
  const rightRig = fpvSystem.createRiggedHandInstance(true, sleeveMat, cuffMat, buildLoftedTubeGeometry);
  const HAND_SCALE = 0.86;
  const rightArmGroup = rightRig.armRoot;
  rightArmGroup.scale.setScalar(HAND_SCALE);
  const rWrist = rightRig.handPivot;
  scene.add(rightArmGroup);

  const R_BRANCH_CURLS = [
    [1.30, 1.56, 1.05, -0.02,  0.03],
    [1.38, 1.62, 1.10,  0.01,  0.01],
    [1.44, 1.66, 1.14,  0.05, -0.02],
    [1.50, 1.68, 1.16,  0.09, -0.05]
  ];
  let lastGrip = -999;
  function applyGrip(extraTight) {
    if (Math.abs(extraTight - lastGrip) < 0.004) return;
    lastGrip = extraTight;
    const t = extraTight;
    for (let f = 0; f < 4; f++) {
      const c = R_BRANCH_CURLS[f];
      rightRig.setFingerCurl(f, c[0] + t * 0.42, c[1] + t * 0.58, c[2] + t * 0.36, c[3], c[4]);
    }
    rightRig.aimThumbChain(
      [-0.0395, -0.0225, -0.0510],
      [-0.0335, -0.0345 - t * 0.002, -0.0775],
      [-0.0125 + t * 0.002, -0.0375 - t * 0.0015, -0.0855],
      0.55
    );
  }
  applyGrip(0);

  // 拳心握笔隧道几何锚点（rWrist 局部坐标系）：
  // 小指下侧出笔口 (+0.045, -0.027, -0.056) -> 虎口上侧出笔口 (-0.104, -0.021, -0.083)
  // 笔尖从拳底伸出 4.6cm 触纸，绝不遮挡笔尖周围手写字迹；前臂 (+Z_wrist) 自然伸向画面右下角
  const pUlnar = new THREE.Vector3(0.045, -0.027, -0.056);
  const pRadial = new THREE.Vector3(-0.104, -0.021, -0.083);
  const tunnelDownLocal = new THREE.Vector3().subVectors(pUlnar, pRadial).normalize();
  const tailLocal = tunnelDownLocal.clone().negate();
  const nibLocal = pUlnar.clone().addScaledVector(tunnelDownLocal, 0.046);
  const forearmLocal = new THREE.Vector3(0, 0, 1);

  const _upY = new THREE.Vector3(0, 1, 0);
  const _rayPt = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  const _paperPos = new THREE.Vector3();
  const _tailWorld = new THREE.Vector3();
  const _forearmHint = new THREE.Vector3(0.76, -0.63, 0.16).normalize();
  const _f1 = new THREE.Vector3();
  const _pA = new THREE.Vector3();
  const _pB = new THREE.Vector3();
  const _cross = new THREE.Vector3();
  const _qPen = new THREE.Quaternion();
  const _qPenRoll = new THREE.Quaternion();
  const _qAlign = new THREE.Quaternion();
  const _qTwist = new THREE.Quaternion();
  const _nibOffsetWorld = new THREE.Vector3();
  const _retractDir = new THREE.Vector3(0.72, -0.64, 0.26).normalize();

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
      pullX, pullY, inkOn
    } = state;

    syncLayout(BW, BH, dpr);

    // 按住时右手平滑入场紧攥笔杆；松手失控时右手猛地缩回画面右下外侧，只剩圆珠笔自己在纸上竖立狂窜
    const targetHold = (held && !wildOn) ? 1 : 0;
    const holdSpeed = wildOn ? 18 : (targetHold > holdBlend ? 11 : 8);
    holdBlend = lerp(holdBlend, targetHold, 1 - Math.exp(-holdSpeed * (fdt || 1 / 60)));

    const targetWild = wildOn ? (1 - clamp(still, 0, 1) * 0.88) : 0;
    wildLift = lerp(wildLift, targetWild, 1 - Math.exp(-10 * (fdt || 1 / 60)));

    projectToPaper(nx, ny, _paperPos);

    // 笔杆仰角：未按住时平躺在作业本纸面上 (elev ≈ 0.032)；按住或笔仙失控狂窜时竖起约 51° (elev ≈ 0.89)
    // 松手最后停在纸下边指着玩家 (wildOn && still >= 0.8) 时，笔身贴纸、笔尖微翘直指屏幕外的你
    const activeLift = Math.max(holdBlend, wildLift);
    let elev = lerp(0.030, 0.89, activeLift);
    let nibZ = lerp(0.0038, 0.0006, activeLift);
    if (wildOn && still > 0.5) {
      const settle = clamp((still - 0.5) * 2, 0, 1);
      elev = lerp(elev, 0.022, settle);
      nibZ = lerp(nibZ, 0.0046, settle);
    }

    // 「它」拉扯笔杆时的手腕对抗倾侧与高频微颤
    const strain = held ? clamp(auth, 0, 1) : 0;
    const tremorAng = strain > 0.05
      ? (Math.sin(tt * 37.0) * 0.012 + Math.sin(tt * 59.0 + 1.3) * 0.008) * strain
      : 0;
    const pullTiltX = clamp(pullX || 0, -0.25, 0.25) * 0.24 * holdBlend;
    const pullTiltY = clamp(-pullY || 0, -0.25, 0.25) * 0.24 * holdBlend;

    const cosE = Math.cos(elev), sinE = Math.sin(elev);
    _tailWorld.set(
      cosE * Math.cos(ang + tremorAng) + pullTiltX,
      -cosE * Math.sin(ang + tremorAng) + pullTiltY,
      sinE
    ).normalize();

    // 1. 更新圆珠笔姿态与笔尖渗墨珠
    penPivot.position.set(_paperPos.x, _paperPos.y, nibZ);
    _qPen.setFromUnitVectors(_upY, _tailWorld);
    _qPenRoll.setFromAxisAngle(_upY, 0.52 + strain * 0.18);
    penPivot.quaternion.copy(_qPen).multiply(_qPenRoll);

    const beadScale = 0.52 + (inkOn ? 0.72 : strain * 0.38);
    inkBead.scale.setScalar(beadScale);

    // 2. 更新解剖持笔右手：精确锁死在笔杆握持位，未按住时沿右下前臂方向退出画幅
    if (holdBlend > 0.006) {
      rightArmGroup.visible = true;
      applyGrip(-0.32 * (1 - holdBlend) + strain * 0.55);

      _qAlign.setFromUnitVectors(tailLocal, _tailWorld);
      _f1.copy(forearmLocal).applyQuaternion(_qAlign);

      // 在垂直于笔杆轴的平面上对齐前臂朝向右下角 (_forearmHint)，彻底杜绝万向节翻转
      _pA.copy(_f1).addScaledVector(_tailWorld, -_f1.dot(_tailWorld));
      _pB.copy(_forearmHint).addScaledVector(_tailWorld, -_forearmHint.dot(_tailWorld));
      if (_pA.lengthSq() > 1e-6 && _pB.lengthSq() > 1e-6) {
        _pA.normalize();
        _pB.normalize();
        _cross.crossVectors(_pA, _pB);
        const sinT = _cross.dot(_tailWorld);
        const cosT = clamp(_pA.dot(_pB), -1, 1);
        const twist = Math.atan2(sinT, cosT) + tremorAng * 1.6;
        _qTwist.setFromAxisAngle(_tailWorld, twist);
        rWrist.quaternion.copy(_qTwist).multiply(_qAlign);
      } else {
        rWrist.quaternion.copy(_qAlign);
      }

      _nibOffsetWorld.copy(nibLocal).multiplyScalar(HAND_SCALE).applyQuaternion(rWrist.quaternion);
      const retract = (1 - holdBlend) * (wildOn ? 0.30 : 0.24);
      rightArmGroup.position.set(
        penPivot.position.x - _nibOffsetWorld.x + _retractDir.x * retract,
        penPivot.position.y - _nibOffsetWorld.y + _retractDir.y * retract,
        penPivot.position.z - _nibOffsetWorld.z + _retractDir.z * retract
      );
    } else {
      rightArmGroup.visible = false;
    }

    // 阴影柔化：被阴冷力量拉扯或画圈时台灯微闪
    const flicker = (strain > 0.25 || wildOn)
      ? 1.0 - (0.08 * strain + (wildOn ? 0.14 : 0)) * (0.5 + 0.5 * Math.sin(tt * 29.0))
      : 1.0;
    deskLamp.intensity = 2.15 * flicker;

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
