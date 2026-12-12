// 一二三木头人，第一人称 3D 版（她的出租屋，夜里，下雨）。muto.js 先试这个；返回 null 就走原来的 2D。
// 节拍跟 2D 一一对应（见 muto.js 顶上的注释），只是换成你站在她屋里：
//   开场：她站在窗前对着你说规矩 →「三、二、一」（她念，大字，钟摆一声）→「闭上眼睛」（全黑，屋里的声音几乎没了，她趁黑转过去面对窗户）
//   第 1 轮：她背对你数「一、二、三，木头人」，你往她那边走；「木头人」她转过来，正常地转，有点得意。你不能动（走、转身、拖动看都算动）
//   第 2 轮：她一下就「转」过来了：身子还对着窗，头拧到背后来看你（骨头响 + 音乐被拖住走调，同一帧手电闪一下）；
//            你定着的时候，你自己往前迈了一步（你脚下一声脚步，画面晃一下，不算你动）。谁也不说什么
//   第 3 轮：数得又慢又低，「二」是机器的声音；窗外站着一个黑影（玻璃响一下）；字从「一」跳到「三」：
//            前一刻屋里真正的静音，「三」那一帧她贴在你脸前（WW.fx.hit：真眼睛 + 刺耳声，8 秒）；硬切回来，你已经站在她桌子跟前了
//   动了：她贴着你说一句，下一帧你又回到门口（起点）。没动：她说一句
//   该你了：换你数。背过身去（或者按住空格闭眼），数「一、二、三」：她只在你看不见的时候动，一顿一顿地跳过来，每跳一下脚步就在她落脚的地方响
//            （戴耳机就在你身后）；第一次先是她桌前的椅子响了一下。你转回来看她：她定在新的地方（咯 1→3），一次比一次近；
//            第三次数完屋里一点声音都没有，你一转身她就在你脸前（WW.fx.hit 真眼睛 + 刺耳声，8 秒），硬切回来她还在那；
//            第四次数的时候什么声音都没有；转回来：她坐在桌前写字，像什么都没发生过；你的脚步声没了，她屏幕上那条木头人的跑道上，你的纸人不见了
//   结果、导演钩子、没理你的两条出口（轮间 20 秒没动静；该你了 40 秒没动静）和 2D 一样
import { mount, createPlayer, loadVRM, THREE } from './engine.js';
import { MOMO_MODEL_URL } from '../../character-model.js';

const WW = window.WW;
const G = WW.games, A = G.audio, el = G._el;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const now = () => performance.now();
const isTouch = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

// ---------------------------------------------------------------- 房间（米；-z 是窗户那面墙）
const ROOM = { x0: -1.7, x1: 1.7, z0: -2.3, z1: 2.3, h: 2.55 };
const WIN = { a0: -1.45, a1: -0.25, y0: 0.9, y1: 2.05 };
const DOOR = { a0: 0.55, a1: 1.4, y1: 2.05 };
const START = { x: 0.95, z: 1.78, yaw: 0.18 };
const HER0 = { x: -0.82, z: -1.72 };             // 窗前（第 1–3 轮她面朝窗户数）
const DESK = { x0: 0.05, x1: 1.62, z0: -2.3, z1: -1.7, top: 0.75 };
const CHAIR = { x: 0.72, z: -1.32 };
const BED = { x0: -1.7, x1: -0.82, z0: -0.95, z1: 1.15 };
const AT_DESK = { x: 1.18, z: -1.2 };            // 第 3 轮以后你站的地方：她桌子跟前
const CORNER = { x: -1.4, z: 2.0 };              // 角落里面朝墙的那个人（房主本人）

// ---------------------------------------------------------------- 贴图（自己画的，都很小）
function noiseFill(c, w, h, base, amt, seed = 1) {
  const d = c.getImageData(0, 0, w, h); let s = seed * 9973;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < d.data.length; i += 4) { const n = (r() - 0.5) * amt; d.data[i] = base[0] + n; d.data[i + 1] = base[1] + n; d.data[i + 2] = base[2] + n; d.data[i + 3] = 255; }
  c.putImageData(d, 0, 0);
}
const TEX = {
  floor(c, w, h) {   // 木地板：一条一条，深浅不一，缝是黑的
    noiseFill(c, w, h, [92, 72, 56], 14, 3);
    for (let i = 0; i < 4; i++) {
      const y = i * h / 4;
      c.fillStyle = `rgba(${[60, 40, 30][i % 3]},${[44, 30, 22][i % 3]},${[34, 24, 18][i % 3]},${0.18 + (i % 2) * 0.12})`; c.fillRect(0, y, w, h / 4);
      c.fillStyle = 'rgba(16,10,8,.9)'; c.fillRect(0, y, w, 1);
      const cut = (i * 37) % w; c.fillRect(cut, y, 1, h / 4);
      c.strokeStyle = 'rgba(40,26,18,.35)'; c.beginPath();
      for (let k = 0; k < 3; k++) { c.moveTo(0, y + 4 + k * 5); c.bezierCurveTo(w * 0.3, y + 2 + k * 5, w * 0.7, y + 7 + k * 5, w, y + 4 + k * 5); }
      c.stroke();
    }
  },
  wall(c, w, h) {    // 发黄的白墙纸，竖的暗纹，下面脏一点
    noiseFill(c, w, h, [178, 176, 166], 10, 5);
    for (let x = 0; x < w; x += 8) { c.fillStyle = 'rgba(120,118,104,.10)'; c.fillRect(x, 0, 2, h); }
    const g = c.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'rgba(70,64,52,0)'); g.addColorStop(1, 'rgba(70,64,52,.28)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(90,84,70,.18)'; c.beginPath(); c.ellipse(w * 0.7, h * 0.3, 9, 14, 0.3, 0, 7); c.fill();   // 一块水渍
  },
  ceil(c, w, h) { noiseFill(c, w, h, [150, 150, 146], 8, 7); },
  wood(c, w, h) { noiseFill(c, w, h, [120, 96, 72], 12, 11); c.strokeStyle = 'rgba(70,50,36,.35)'; for (let y = 2; y < h; y += 5) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (y % 3) - 1); c.stroke(); } },
  dark(c, w, h) { noiseFill(c, w, h, [40, 42, 48], 8, 13); },
  duvet(c, w, h) { noiseFill(c, w, h, [138, 150, 166], 10, 17); c.strokeStyle = 'rgba(80,92,110,.35)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, i * 11 + 4); c.bezierCurveTo(w * 0.4, i * 11 + 9, w * 0.6, i * 11, w, i * 11 + 6); c.stroke(); } },
  sheet(c, w, h) { noiseFill(c, w, h, [190, 192, 196], 8, 19); },
  curtain(c, w, h) { // 绿灰的布帘，竖褶
    noiseFill(c, w, h, [84, 98, 88], 8, 23);
    for (let x = 0; x < w; x++) { const k = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 7); c.fillStyle = `rgba(20,30,26,${0.42 * (1 - k)})`; c.fillRect(x, 0, 1, h); c.fillStyle = `rgba(190,210,196,${0.08 * k})`; c.fillRect(x, 0, 1, h); }
  },
  door(c, w, h) {
    noiseFill(c, w, h, [126, 112, 96], 8, 29);
    c.strokeStyle = 'rgba(50,40,30,.55)'; c.lineWidth = 2;
    c.strokeRect(w * 0.14, h * 0.07, w * 0.72, h * 0.38); c.strokeRect(w * 0.14, h * 0.52, w * 0.72, h * 0.4);
  },
  paper(c, w, h) {
    noiseFill(c, w, h, [236, 233, 222], 7, 31);
    c.strokeStyle = 'rgba(105,135,175,.34)'; c.lineWidth = Math.max(1, h / 180);
    for (let y = h * 0.14; y < h * 0.94; y += h * 0.075) { c.beginPath(); c.moveTo(w * 0.06, y); c.lineTo(w * 0.94, y); c.stroke(); }
    c.strokeStyle = 'rgba(195,95,95,.38)'; c.beginPath(); c.moveTo(w * 0.12, 0); c.lineTo(w * 0.12, h); c.stroke();
    c.fillStyle = '#26317a'; c.font = `600 ${Math.round(h * 0.075)}px "Kaiti SC", KaiTi, serif`;
    c.fillText('17. 解：设 f(x) = ln(1+x) - x', w * 0.15, h * 0.22);
    c.font = `${Math.round(h * 0.058)}px "Kaiti SC", KaiTi, serif`;
    c.fillText('lim (n→1031)  ∑ a_k = 0', w * 0.17, h * 0.36);
    c.fillText('当 x ∈ (0, 1) 时，f\'(x) < 0，单调递减', w * 0.16, h * 0.50);
    // 右下角淡淡的「正」字计数与小字
    c.fillStyle = 'rgba(42,48,108,.62)'; c.font = `${Math.round(h * 0.052)}px "Kaiti SC", KaiTi, serif`;
    c.fillText('正 正 正 正  1030', w * 0.54, h * 0.80);
    c.fillText('今天也有人来了', w * 0.58, h * 0.90);
  },
};

// ---------------------------------------------------------------- 窗户：外面的夜（用直播房间画里窗外那一块）+ 玻璃上的雨
const GLASS_FS = `
uniform sampler2D tOut; uniform float uTime, uFlash, uFig; varying vec2 vUv;
float h1(float n){ return fract(sin(n * 91.345) * 47453.11); }
void main(){
  vec2 uv = vUv;
  float cols = 34.0, col = floor(uv.x * cols), fx = fract(uv.x * cols);
  float sp = .05 + h1(col) * .16, ph = h1(col + 7.1);
  float y = fract(uv.y + uTime * sp + ph);
  float drop = smoothstep(.06, 0., abs(fx - .5) - .12) * smoothstep(.0, .03, y) * (1. - smoothstep(.03, .22 + ph * .2, y));
  float bead = step(.86, h1(floor(uv.x * 60.) * 13. + floor(uv.y * 40.)));
  vec2 duv = uv + vec2((drop + bead * .5) * .012, drop * .02);
  vec3 c = texture2D(tOut, duv).rgb;
  c *= .55 + .45 * (1. - uv.y * .4);
  c += vec3(.10, .12, .16) * (drop * .7 + bead * .25);
  c += vec3(.55, .62, .78) * uFlash * (.6 + .4 * uv.y);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
const GLASS_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// ---------------------------------------------------------------- 她的屏幕：直播页（缩得很小），下面一条木头人的跑道，纸人跟着你走
function drawMonitor(c, w, h, s) {
  c.fillStyle = '#eef0f3'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, 11);
  c.fillStyle = '#3c6e91'; c.fillRect(5, 3, 26, 5);
  c.fillStyle = '#d9473a'; c.beginPath(); c.arc(36, 5.5, 2, 0, 7); c.fill();
  const vx = 5, vy = 15, vw = Math.round(w * 0.66), vh = Math.round(vw * 9 / 16);
  if (s.thumb) c.drawImage(s.thumb, vx, vy, vw, vh); else { c.fillStyle = '#20242c'; c.fillRect(vx, vy, vw, vh); }
  // 跑道（直播画面下沿那条互动条）
  const sy = vy + vh - 22;
  c.fillStyle = 'rgba(250,251,252,.95)'; c.fillRect(vx + 8, sy, vw - 16, 18);
  c.strokeStyle = '#b9c1ca'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(vx + 18, sy + 10); c.lineTo(vx + vw - 34, sy + 10); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#c9a39a'; c.beginPath(); c.arc(vx + vw - 24, sy + 9, 6, 0, 7); c.fill();
  if (s.fig) {
    const fx = vx + 18 + (vw - 52) * clamp(s.prog, 0, 1);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#8f99a4'; c.lineWidth = 1;
    c.beginPath(); c.arc(fx, sy + 4, 2.6, 0, 7); c.fill(); c.stroke();
    c.fillRect(fx - 2.5, sy + 7, 5, 6); c.strokeRect(fx - 2.5, sy + 7, 5, 6);
  }
  // 弹幕那一栏
  const cx = vx + vw + 6;
  c.fillStyle = '#ffffff'; c.fillRect(cx, vy, w - cx - 5, h - vy - 6);
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 3 === 0 ? '#9ab' : '#c9ced6'; c.fillRect(cx + 4, vy + 6 + i * 10, 8 + ((i * 29) % 30), 3); }
  c.fillStyle = '#c9ced6'; c.fillRect(vx, vy + vh + 6, vw * 0.6, 4); c.fillRect(vx, vy + vh + 14, vw * 0.4, 3);
}

// ---------------------------------------------------------------- 她（VRM）
function makeHer(W, vrm) {
  const H = vrm.humanoid, nb = (n) => H.getNormalizedBoneNode(n);
  const root = new THREE.Group(); root.add(vrm.scene); W.scene.add(root);
  const BONES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
    'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'];
  const hipY0 = nb('hips').position.y;
  const her = { vrm, root, nb, circle: { x: 0, z: 0, r: 0.28 }, pose: 'stand', writeT: 0, lookCam: false, frozen: false };
  const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  // 姿势：stand（手垂着）· over（头拧到背后，deg）· sit（坐着写字）。tilt：头歪（弧度），down：低头
  her.set = function (name, o = {}) {
    for (const b of BONES) { const n = nb(b); if (n) n.quaternion.identity(); }
    nb('hips').position.y = hipY0;
    const arm = o.arm != null ? o.arm : 1.24;
    nb('leftUpperArm').quaternion.copy(E(0, 0, -arm)); nb('rightUpperArm').quaternion.copy(E(0, 0, arm));
    nb('leftLowerArm').quaternion.copy(E(0, -0.08, 0)); nb('rightLowerArm').quaternion.copy(E(0, 0.08, 0));
    const tilt = o.tilt || 0, down = o.down || 0;
    if (name === 'over') {
      const a = (o.deg || 168) * Math.PI / 180 * (o.side || 1);
      nb('neck').quaternion.copy(E(0, a * 0.45, 0)); nb('head').quaternion.copy(E(-0.05, a * 0.55, tilt));
    } else if (name === 'sit') {
      nb('hips').position.y = hipY0 - 0.36;
      nb('leftUpperLeg').quaternion.copy(E(-1.45, 0, 0.04)); nb('rightUpperLeg').quaternion.copy(E(-1.45, 0, -0.04));
      nb('leftLowerLeg').quaternion.copy(E(1.5, 0, 0)); nb('rightLowerLeg').quaternion.copy(E(1.5, 0, 0));
      nb('spine').quaternion.copy(E(0.16, 0, 0)); nb('neck').quaternion.copy(E(0.12, 0, 0)); nb('head').quaternion.copy(E(0.32, -0.08, 0));
      nb('rightUpperArm').quaternion.copy(E(-0.75, 0, 0.92)); nb('rightLowerArm').quaternion.copy(E(0, 1.2, 0));
      nb('leftUpperArm').quaternion.copy(E(-0.7, 0, -0.95)); nb('leftLowerArm').quaternion.copy(E(0, -1.25, 0));
    } else {
      if (nb('leftShoulder')) nb('leftShoulder').quaternion.copy(E(0, 0, -0.055));
      if (nb('spine')) nb('spine').quaternion.copy(E(0.035, 0, -0.02));
      nb('neck').quaternion.copy(E((down || 0.04) * 0.4, (o.yaw || 0) * 0.4, (tilt || -0.035) * 0.4));
      nb('head').quaternion.copy(E((down || 0.04) * 0.6, (o.yaw || 0) * 0.6, (tilt || -0.035) * 0.6));
    }
    her.pose = name;
    settle();
  };
  // 换姿势 / 瞬移以后：先把骨架摆到位（normalized → raw，世界矩阵），再让头发的弹簧骨从这里重新开始，不然头发会被拽成一团炸起来
  her.settle = settle;
  function settle() {
    try {
      vrm.humanoid.update(); root.updateMatrixWorld(true);
      vrm.springBoneManager?.reset();
    } catch (e) { /* ignore */ }
  }
  her.place = function (x, z, yaw) {
    root.position.set(x, 0, z);
    if (yaw != null) root.rotation.y = yaw;
    her.circle.x = x; her.circle.z = z;
    settle();
  };
  // 站到 (x, z)，面朝 (px, pz)：先挪再算朝向（用旧位置算会背对你）
  her.placeFacing = (x, z, px, pz) => her.place(x, z, Math.atan2(px - x, pz - z));
  her.face = (px, pz) => Math.atan2(px - root.position.x, pz - root.position.z);   // 模型面朝 +z：转到面向 (px, pz)
  her.expr = function (k, v) { try { vrm.expressionManager.setValue(k, v); } catch (e) { /* ignore */ } };
  her.look = function (on) { her.lookCam = !!on; try { vrm.lookAt.target = on ? W.camera : null; vrm.lookAt.autoUpdate = !!on; if (!on) vrm.lookAt.reset?.(); } catch (e) { /* ignore */ } };
  her.head = () => nb('head').getWorldPosition(new THREE.Vector3());
  her.points = () => { const hd = her.head(); return [hd, new THREE.Vector3(root.position.x, hd.y * 0.62, root.position.z), new THREE.Vector3(root.position.x, 0.5, root.position.z)]; };
  // 慢慢转身（第 1 轮那种正常的回头）
  her.turn = (to, ms) => new Promise((res) => {
    const from = root.rotation.y; let d = to - from; d = Math.atan2(Math.sin(d), Math.cos(d));
    const t0 = now();
    const st = () => { const k = clamp((now() - t0) / ms, 0, 1), e = k * k * (3 - 2 * k); root.rotation.y = from + d * e; if (k < 1 && !W.dead) requestAnimationFrame(st); else res(); };
    st();
  });
  W.onTick((dt) => {
    if (her.pose === 'sit') {   // 写字：右手前臂来回一点点
      her.writeT += dt;
      nb('rightLowerArm').quaternion.copy(E(Math.sin(her.writeT * 7.3) * 0.04, 1.2 + Math.sin(her.writeT * 3.1) * 0.05, 0));
    }
    vrm.update(her.frozen ? 0 : dt);
  });
  her.set('stand');
  return her;
}

// ---------------------------------------------------------------- 搭场景
async function build(W, S) {
  const T = (draw, w, h, rep) => W.canvasTex(w, h, draw, { repeat: rep });
  // 全部采用真实摄影测量扫描 CC0 PBR 贴图组（带 OpenGL 法线贴图与物理粗糙度贴图）
  const [floorM, wallM, ceilM, deskM, duvetM, fabricDarkM, draftPhotoT] = await Promise.all([
    W.pbr('old_wood_floor', { repeat: [2.8, 3.8], color: 0x726152, normalScale: [1.15, 1.15] }),
    W.pbr('painted_plaster_wall', { repeat: [1, 1], color: 0x8d8b83, normalScale: [0.85, 0.85] }),
    W.pbr('cracked_concrete', { repeat: [2.5, 3.2], color: 0x4b4d50, normalScale: [0.6, 0.6] }),
    W.pbr('wood_table_worn', { repeat: [1.4, 1.4], color: 0x7a6552, normalScale: [0.95, 0.95] }),
    W.pbr('denim_fabric', { repeat: [2.4, 3.2], color: 0x4c586b, normalScale: [0.8, 0.8] }),
    W.pbr('denim_fabric', { repeat: [1.6, 1.6], color: 0x22262e, normalScale: [0.7, 0.7] }),
    W.tex('img/photo/draft17.jpg', { max: 512 }),
  ]);
  const sheetT = T(TEX.sheet, 128, 128), curtT = T(TEX.curtain, 256, 256), doorT = T(TEX.door, 256, 512), paperT = T(TEX.paper, 512, 360);
  W.room(Object.assign({}, ROOM, {
    wall: wallM, floor: floorM, ceil: ceilM, texPerM: 0.85,
    holes: [{ wall: 'n', a0: WIN.a0, a1: WIN.a1, y0: WIN.y0, y1: WIN.y1 }, { wall: 's', a0: DOOR.a0, a1: DOOR.a1, y0: 0, y1: DOOR.y1 }],
  }));
  // 踢脚线
  for (const [x, z, w, d] of [[0, ROOM.z0 + 0.01, 3.4, 0.02], [0, ROOM.z1 - 0.01, 3.4, 0.02], [ROOM.x0 + 0.01, 0, 0.02, 4.6], [ROOM.x1 - 0.01, 0, 0.02, 4.6]]) W.box({ x, z, w, d, y: 0, h: 0.08, color: 0x5a4e44, cast: false });

  // ---- 窗：窗框、窗台、外面的夜（直播房间那张画里窗外那一块），玻璃上淌雨；左边一大片窗帘
  const outT = await W.tex('img/room/room_night.jpg', { crop: [24, 20, 530, 430], max: 640 });
  S.glassU = { tOut: { value: outT }, uTime: { value: 0 }, uFlash: { value: 0 }, uFig: { value: 0 } };
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN.a1 - WIN.a0, WIN.y1 - WIN.y0), new THREE.ShaderMaterial({ uniforms: S.glassU, vertexShader: GLASS_VS, fragmentShader: GLASS_FS, fog: false }));
  glass.position.set((WIN.a0 + WIN.a1) / 2, (WIN.y0 + WIN.y1) / 2, ROOM.z0 - 0.09); W.scene.add(glass);
  W.onTick((dt) => { S.glassU.uTime.value += dt; });
  const frameM = W.mat({ color: 0xd8d8d2 });
  const wx = (WIN.a0 + WIN.a1) / 2, ww = WIN.a1 - WIN.a0;
  W.box({ x: wx, z: ROOM.z0 - 0.06, w: ww, d: 0.05, y: WIN.y1 - 0.04, h: 0.04, mat: frameM });
  W.box({ x: wx, z: ROOM.z0 - 0.06, w: 0.04, d: 0.05, y: WIN.y0, h: WIN.y1 - WIN.y0, mat: frameM });
  W.box({ x: wx, z: ROOM.z0 + 0.04, w: ww + 0.12, d: 0.16, y: WIN.y0 - 0.04, h: 0.04, mat: frameM });     // 窗台
  W.box({ x: -0.2, z: ROOM.z0 + 0.05, w: 3.0, d: 0.03, y: 2.38, h: 0.03, color: 0x8a8a86, cast: false });  // 窗帘杆
  const curtM = W.mat({ map: curtT, color: 0x9aa89c, side: THREE.DoubleSide });
  W.box({ x: -1.5, z: ROOM.z0 + 0.12, w: 0.36, d: 0.14, y: 0.06, h: 2.32, mat: curtM, collide: true, name: 'curtainL' });
  S.curtainR = W.box({ x: -0.12, z: ROOM.z0 + 0.12, w: 0.26, d: 0.12, y: 0.06, h: 2.32, mat: curtM, name: 'curtainR' });
  // 窗外的人影（第 3 轮）：玻璃后面一块很暗的人形，糊的（隔着淌雨的玻璃）
  const winFigT = await W.tex('img/room/creep/fig_window_night.png', { max: 512 });
  S.winFig = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.58), W.mat({ map: winFigT, transparent: true, unlit: true, color: 0x18202c, fog: false, depthWrite: false, affine: 0 }));
  S.winFig.position.set(wx - 0.18, WIN.y0 + 0.5, ROOM.z0 - 0.075); S.winFig.renderOrder = 2; S.winFig.visible = false; W.scene.add(S.winFig);
  // 雨夜窗外透入的幽冷街灯/月光（带 1024 软阴影，从背后逆光勾勒窗前她的暗黑剪影，并在地板投出拉长黑影）
  S.winSpot = W.light({
    type: 'spot', color: 0x4d6b9c, intensity: 3.4, distance: 5.8, angle: 0.88, penumbra: 0.76, decay: 1.55,
    x: wx, y: 1.72, z: ROOM.z0 - 0.05, target: [-0.45, 0.05, 0.95],
    shadow: true, mapSize: 1024, shadowBias: -0.0008, seeR: 1.8,
  });
  S.winLight = W.light({ type: 'point', color: 0x48628e, intensity: 0.32, distance: 2.2, decay: 1.8, x: wx, y: 1.48, z: ROOM.z0 + 0.28 });

  // ---- 书桌、显示器（全屋另一处惨白偏蓝微光源）、台灯（前 3 轮关着）、实拍第 17 题草稿纸、椅子
  W.box({ x: (DESK.x0 + DESK.x1) / 2, z: (DESK.z0 + DESK.z1) / 2, w: DESK.x1 - DESK.x0, d: DESK.z1 - DESK.z0, y: DESK.top - 0.04, h: 0.04, mat: deskM });
  W.addCollider({ x0: DESK.x0, x1: DESK.x1, z0: DESK.z0, z1: DESK.z1, y0: 0, y1: DESK.top, name: 'desk', see: false });
  for (const x of [DESK.x0 + 0.03, DESK.x1 - 0.03]) W.box({ x, z: (DESK.z0 + DESK.z1) / 2, w: 0.04, d: 0.56, y: 0, h: DESK.top - 0.04, mat: deskM });
  const thumb = await W.image('img/room/room_night.jpg');
  S.monState = { thumb, prog: 0, fig: true };
  S.monT = W.canvasTex(512, 320, (c, w, h) => drawMonitor(c, w, h, S.monState));
  const mon = { x: 1.0, z: -2.08 };
  W.box({ x: mon.x, z: mon.z, w: 0.2, d: 0.14, y: DESK.top, h: 0.02, color: 0x121418 });
  W.box({ x: mon.x, z: mon.z - 0.02, w: 0.05, d: 0.04, y: DESK.top, h: 0.22, color: 0x121418 });
  W.box({ x: mon.x, z: mon.z + 0.02, w: 0.6, d: 0.04, y: DESK.top + 0.16, h: 0.37, color: 0x0e1014 });
  S.monScreenMat = W.mat({ map: S.monT, unlit: true, color: 0xb4c8e8 });
  W.plane({ x: mon.x, y: DESK.top + 0.345, z: mon.z + 0.042, w: 0.56, h: 0.33, mat: S.monScreenMat });
  // 显示器向暗室投射惨白偏蓝扇形微光（带阴影：把椅背与人影长长投在木地板与床沿上，角落依然死黑）
  S.monSpot = W.light({
    type: 'spot', color: 0xb4cef6, intensity: 3.2, distance: 4.9, angle: 0.98, penumbra: 0.72, decay: 1.65,
    x: mon.x, y: DESK.top + 0.35, z: mon.z + 0.07, target: [0.42, 0.48, 0.55],
    shadow: true, mapSize: 1024, shadowBias: -0.0008, seeR: 2.2,
  });
  S.monLight = W.light({ type: 'point', color: 0x9cb8e2, intensity: 0.52, distance: 1.85, decay: 1.85, x: mon.x, y: DESK.top + 0.36, z: mon.z + 0.28, seeR: 1.1 });
  // 台灯（前 3 轮熄灭，第 4 轮啪地亮起局部小团暖黄光圈，仅照亮书桌一隅，身后房间依然漆黑）
  W.box({ x: 0.32, z: -2.12, w: 0.16, d: 0.14, y: DESK.top, h: 0.02, color: 0x17181b });
  W.box({ x: 0.32, z: -2.14, w: 0.025, d: 0.025, y: DESK.top, h: 0.46, color: 0x17181b });
  S.lampShadeMat = W.mat({ color: 0x222328, emissive: 0x000000, roughness: 0.7 });
  W.box({ x: 0.4, z: -2.08, w: 0.16, d: 0.12, y: DESK.top + 0.42, h: 0.08, mat: S.lampShadeMat, rotY: 0.4 });
  S.deskLamp = W.light({ type: 'point', color: 0xffc478, intensity: 0, distance: 2.15, decay: 1.95, x: 0.46, y: DESK.top + 0.36, z: -1.95, seeR: 1.5 });

  // 幕后直播机位支架：对准她座位的手机/摄像头支架 + 微亮环形补光圈 + 红色直播指示灯 + 静音桌面麦
  W.box({ x: 0.66, z: -2.16, w: 0.09, d: 0.09, y: DESK.top, h: 0.015, color: 0x191b1f });
  W.box({ x: 0.66, z: -2.16, w: 0.018, d: 0.018, y: DESK.top + 0.015, h: 0.44, color: 0x23262c });
  const ringTex = W.canvasTex(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = 'rgba(135,152,180,0.26)'; c.lineWidth = 8;
    c.beginPath(); c.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#14171c'; c.fillRect(w * 0.38, h * 0.24, w * 0.24, h * 0.52);
    c.fillStyle = '#e04238'; c.beginPath(); c.arc(w * 0.5, h * 0.31, 4.5, 0, Math.PI * 2); c.fill();
  });
  W.plane({ x: 0.66, y: DESK.top + 0.48, z: -2.13, w: 0.20, h: 0.20, mat: W.mat({ map: ringTex, transparent: true, alphaTest: 0.15, unlit: true, side: THREE.DoubleSide }) });
  // 静音麦克风（红灯常亮 = 已静音）
  W.box({ x: 0.82, z: -1.94, w: 0.07, d: 0.07, y: DESK.top, h: 0.014, color: 0x1c1e22 });
  W.box({ x: 0.82, z: -1.94, w: 0.026, d: 0.026, y: DESK.top + 0.014, h: 0.13, color: 0x282b32 });
  W.box({ x: 0.82, z: -1.925, w: 0.01, d: 0.006, y: DESK.top + 0.09, h: 0.01, mat: W.mat({ color: 0xd9473a, unlit: true }) });

  // 书、第 17 题草稿本、笔筒与旧圆珠笔、热可可马克杯
  W.box({ x: 1.42, z: -1.98, w: 0.26, d: 0.2, y: DESK.top, h: 0.06, color: 0x6f6458 });
  W.box({ x: 1.43, z: -1.98, w: 0.24, d: 0.19, y: DESK.top + 0.06, h: 0.05, color: 0x3d4c5e });
  W.plane({ x: 0.68, y: DESK.top + 0.004, z: -1.89, w: 0.34, h: 0.25, rotX: -Math.PI / 2, rotZ: 0.07, mat: W.mat({ map: draftPhotoT, color: 0xd8d5cc, roughness: 0.9 }) });
  W.plane({ x: 0.56, y: DESK.top + 0.003, z: -1.93, w: 0.30, h: 0.22, rotX: -Math.PI / 2, rotZ: -0.14, mat: W.mat({ map: paperT, color: 0xcfcac0, roughness: 0.92 }) });
  // 笔筒 + 草稿纸旁那支蓝帽旧圆珠笔
  W.box({ x: 0.46, z: -2.04, w: 0.065, d: 0.065, y: DESK.top, h: 0.105, color: 0x454c56 });
  W.box({ x: 0.52, z: -1.86, w: 0.14, d: 0.009, y: DESK.top + 0.005, h: 0.009, color: 0x26318c, rotY: 0.35 });
  W.box({ x: 0.2, z: -1.86, w: 0.08, d: 0.08, y: DESK.top, h: 0.1, color: 0xd9d4c8 });

  // 墙面与屏幕边上的手写便利贴（走近可看清字迹）
  const makeNoteTex = (bg, l1, l2) => W.canvasTex(192, 192, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(0, 0, w, 16);
    c.fillStyle = '#252b38'; c.font = '600 28px "Kaiti SC", KaiTi, serif';
    c.fillText(l1, 16, 76);
    if (l2) { c.font = '24px "Kaiti SC", KaiTi, serif'; c.fillText(l2, 16, 126); }
  });
  W.plane({ x: 0.56, y: 1.44, z: ROOM.z0 + 0.016, w: 0.11, h: 0.11, rotZ: -0.06, mat: W.mat({ map: makeNoteTex('#efe29c', '☑ 等你来', '第 17 题') }) });
  W.plane({ x: 1.32, y: 1.38, z: ROOM.z0 + 0.016, w: 0.11, h: 0.11, rotZ: 0.08, mat: W.mat({ map: makeNoteTex('#e9c9c4', '麦克风关好', '别看门外') }) });
  // 软木板（直播画里那块）
  const corkT = await W.tex('img/room/room_night.jpg', { crop: [870, 0, 1320, 120], max: 512 });
  W.plane({ x: 0.85, y: 1.62, z: ROOM.z0 + 0.012, w: 0.92, h: 0.25, mat: W.mat({ map: corkT, color: 0xc8c8c8 }) });
  const shelfT = await W.tex('img/room/room_night.jpg', { crop: [1350, 0, 1880, 130], max: 512 });
  W.box({ x: 1.2, z: ROOM.z0 + 0.12, w: 0.9, d: 0.22, y: 1.92, h: 0.03, color: 0x4a3e36 });
  W.plane({ x: 1.2, y: 2.06, z: ROOM.z0 + 0.13, w: 0.86, h: 0.22, mat: W.mat({ map: shelfT, color: 0xbcbcbc }) });
  // 椅子：靠背朝你，搭着一件深色旧外套（轮廓在阴暗里像半个人影）
  const chairM = fabricDarkM;
  S.chair = new THREE.Group(); W.scene.add(S.chair);
  W.box({ x: 0, z: 0, w: 0.46, d: 0.44, y: 0.44, h: 0.07, mat: chairM, parent: S.chair });
  W.box({ x: 0, z: 0.21, w: 0.46, d: 0.05, y: 0.5, h: 0.52, mat: chairM, parent: S.chair });
  W.box({ x: -0.14, z: 0.24, w: 0.24, d: 0.08, y: 0.36, h: 0.62, mat: duvetM, rotY: -0.18, parent: S.chair }); // 搭在椅背垂下的旧外套
  W.box({ x: 0, z: 0, w: 0.05, d: 0.05, y: 0.08, h: 0.36, color: 0x16181c, parent: S.chair });
  W.box({ x: 0, z: 0, w: 0.5, d: 0.05, y: 0.04, h: 0.04, color: 0x16181c, parent: S.chair });
  W.box({ x: 0, z: 0, w: 0.05, d: 0.5, y: 0.04, h: 0.04, color: 0x16181c, parent: S.chair });
  S.chair.position.set(CHAIR.x, 0, CHAIR.z); S.chair.rotation.y = 0.12;
  S.chairCol = W.addCollider({ x0: CHAIR.x - 0.26, x1: CHAIR.x + 0.26, z0: CHAIR.z - 0.25, z1: CHAIR.z + 0.27, y0: 0, y1: 1.02, name: 'chair' });

  // ---- 床（左墙：悬空床腿，床底留出死黑空隙，被褥凌乱拱起）
  const bx = (BED.x0 + BED.x1) / 2, bz = (BED.z0 + BED.z1) / 2, bw = BED.x1 - BED.x0, bd = BED.z1 - BED.z0;
  W.addCollider({ x0: BED.x0, x1: BED.x1, z0: BED.z0, z1: BED.z1, y0: 0, y1: 0.56, name: 'bed' });
  for (const [lx, lz] of [[BED.x0 + 0.05, BED.z0 + 0.06], [BED.x1 - 0.05, BED.z0 + 0.06], [BED.x0 + 0.05, BED.z1 - 0.06], [BED.x1 - 0.05, BED.z1 - 0.06]]) {
    W.box({ x: lx, z: lz, w: 0.06, d: 0.06, y: 0, h: 0.24, mat: deskM });
  }
  W.box({ x: bx, z: bz, w: bw, d: bd, y: 0.24, h: 0.08, mat: deskM });
  W.box({ x: bx, z: bz, w: bw - 0.04, d: bd - 0.04, y: 0.32, h: 0.13, mat: W.mat({ map: sheetT, color: 0x7b808a, roughness: 0.9 }) });
  // 凌乱拱起的被团
  W.box({ x: bx + 0.03, z: bz + 0.22, w: bw - 0.04, d: bd - 0.62, y: 0.45, h: 0.09, mat: duvetM, rotY: 0.04 });
  W.box({ x: bx - 0.05, z: bz + 0.05, w: 0.46, d: 0.58, y: 0.49, h: 0.07, mat: duvetM, rotY: -0.22 });
  W.box({ x: bx - 0.04, z: BED.z0 + 0.24, w: 0.56, d: 0.30, y: 0.45, h: 0.10, mat: W.mat({ map: sheetT, color: 0x8e929c, roughness: 0.88 }), rotY: 0.09 });
  W.box({ x: bx, z: BED.z0 - 0.03, w: bw, d: 0.05, y: 0, h: 0.85, mat: deskM });

  // 地板散落的揉皱草稿纸团与书桌旁废纸篓
  W.box({ x: 0.12, z: -1.58, w: 0.21, d: 0.21, y: 0, h: 0.25, color: 0x1c2026 });
  for (const [px, pz, s] of [[0.28, -1.48, 0.042], [0.02, -1.36, 0.036], [0.46, -1.62, 0.038], [-0.24, -1.52, 0.034]]) {
    W.box({ x: px, z: pz, w: s, d: s, y: 0, h: s * 0.85, color: 0x8e8c84, rotY: px * 7 });
  }

  // ---- 衣柜（右墙：柜门没关严，留出一道 8cm 死黑门缝；眼角余光扫过时门缝深处有微弱反光，正眼看去瞬间熄灭）
  const wx0 = ROOM.x1 - 0.28;
  W.addCollider({ x0: ROOM.x1 - 0.58, x1: ROOM.x1, z0: -0.72, z1: 0.42, y0: 0, y1: 1.95, name: 'wardrobe' });
  W.box({ x: wx0, z: -0.70, w: 0.56, d: 0.04, y: 0, h: 1.95, mat: deskM });
  W.box({ x: wx0, z: 0.40, w: 0.56, d: 0.04, y: 0, h: 1.95, mat: deskM });
  W.box({ x: wx0, z: -0.15, w: 0.56, d: 1.14, y: 1.91, h: 0.04, mat: deskM });
  W.box({ x: ROOM.x1 - 0.03, z: -0.15, w: 0.05, d: 1.10, y: 0, h: 1.92, mat: W.mat({ color: 0x030406, roughness: 0.98 }) }); // 柜内死黑背板
  // 左扇门紧闭，右扇门虚掩外撇 11°，露出中间 8cm 幽黑门缝
  W.box({ x: ROOM.x1 - 0.55, z: -0.43, w: 0.035, d: 0.50, y: 0.03, h: 1.88, mat: deskM });
  W.box({ x: ROOM.x1 - 0.585, z: 0.14, w: 0.035, d: 0.48, y: 0.03, h: 1.88, mat: deskM, rotY: -0.19 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0x9ab0cc, transparent: true, opacity: 0.0 });
  const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), glintMat);
  const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), glintMat);
  g1.position.set(ROOM.x1 - 0.42, 1.44, -0.155);
  g2.position.set(ROOM.x1 - 0.42, 1.44, -0.102);
  W.scene.add(g1, g2);
  S.wardGlint = { mat: glintMat, pos: new THREE.Vector3(ROOM.x1 - 0.44, 1.44, -0.13) };
  // ---- 门（关着）+ 黄铜猫眼 + 防盗链锁 + 门边接水红塑料盆（与筒子楼空间暗线呼应）
  const doorCx = (DOOR.a0 + DOOR.a1) / 2;
  W.box({ x: doorCx, z: ROOM.z1 + 0.03, w: DOOR.a1 - DOOR.a0, d: 0.05, y: 0, h: DOOR.y1, mat: W.mat({ map: doorT, color: 0x9b8d7a, roughness: 0.8 }), collide: true, name: 'door' });
  W.box({ x: DOOR.a0 + 0.1, z: ROOM.z1 - 0.01, w: 0.12, d: 0.04, y: 1.0, h: 0.03, color: 0xb0b0aa });
  W.box({ x: doorCx, z: ROOM.z1 + 0.002, w: 0.026, d: 0.015, y: 1.48, h: 0.026, color: 0x8f7a4a }); // 猫眼
  W.box({ x: DOOR.a0 + 0.08, z: ROOM.z1 - 0.005, w: 0.09, d: 0.025, y: 1.38, h: 0.03, color: 0x6f7378 }); // 防盗锁扣
  W.box({ x: DOOR.a0 - 0.16, z: ROOM.z1 - 0.005, w: 0.08, d: 0.01, y: 1.3, h: 0.12, color: 0xdcdcd6 });
  // 门后墙根的红塑料盆与折伞
  W.box({ x: 1.46, z: 2.02, w: 0.30, d: 0.30, y: 0, h: 0.11, color: 0x8f2422, collide: true, name: 'basin' });
  W.box({ x: 1.46, z: 2.02, w: 0.25, d: 0.25, y: 0.02, h: 0.095, color: 0x222830 });
  // ---- 天花板上的灯（不亮）
  W.box({ x: 0, z: 0, w: 0.5, d: 0.5, y: ROOM.h - 0.06, h: 0.06, color: 0x9a9a96, cast: false });

  // ---- 角落里那个人：一张照片，面朝墙角站着（立牌，永远朝着你）。只在手电边上看得到；正照过去，角落是空的
  const cornerSrc = await G.firstImg(['img/games/vr/corner_a.png']) ? ['img/games/vr/corner_a.png', 'img/games/vr/corner_b.png'] : null;
  if (cornerSrc) {
    S.corner = await W.billboard({ frames: cornerSrc, h: 1.6, x: CORNER.x, z: CORNER.z, y: 0, max: 192, color: 0xb4b8c0 });
    S.corner.show(false);
  }

  // ---- 无手电（保持 intensity: 0 兼容引擎接口，全靠显示器惨白微光与窗外雨夜冷光，暗处死黑）
  W.flashlight({ intensity: 0, range: 0.1, angle: 0.2, penumbra: 0.5 });
  W.player = createPlayer(W, { x: START.x, z: START.z, yaw: START.yaw, eye: 1.56, stepGain: -11, lookHint: '' });
  // ---- 她（启用物理 PBR 光影：消除二次元平面亮白漫反射，让她大半身沉入浓黑剪影）
  const vrm = await loadVRM(W, MOMO_MODEL_URL, { pbr: true });
  S.her = makeHer(W, vrm);
  S.her.placeFacing(HER0.x, HER0.z, START.x, START.z);
  S.her.look(true);
  W.player.circles.push(S.her.circle);
  W.player.lookAt(HER0.x, 1.35, HER0.z);
}

// ---------------------------------------------------------------- 游戏
export async function play(g) {
  const S = {};
  const M = await mount(g, { title: '一二三木头人', build: (W) => build(W, S), minFps: 18, world: { hd: true, fog: 0.125, fogColor: 0x010205, ambient: 0.022, ambientColor: 0x0b1322 } });
  if (!M) return null;
  const { world: W, P } = M;
  const pl = W.player, her = S.her;
  const AU = () => WW.audio;
  const has = (n) => g.has(n);
  G._vr = { W, her, S, get phase() { return _phase; } };
  g.onEnd(() => { if (G._vr && G._vr.W === W) G._vr = null; });
  // 真实环境声层：窗玻璃细雨声 + 显示器微弱电流底噪
  let monStrobeUntil = 0, nextLightning = 7.5 + Math.random() * 6.0, lightClock = 0;
  const _wDir = new THREE.Vector3(), _cFwd = new THREE.Vector3();
  W.onTick((dt, t) => {
    lightClock += dt;
    // 显示器惨白冷光微弱刷新波动；第 2 轮拧头时屏幕接触不良剧烈冷闪
    if (S.monSpot) {
      let mk = 1.0 + Math.sin(t * 47.0) * 0.018 + Math.sin(t * 11.3) * 0.022;
      if (performance.now() < monStrobeUntil) mk = (Math.sin(t * 95.0) > -0.15) ? 1.85 : 0.08;
      S.monSpot.intensity = 3.2 * mk;
      if (S.monLight) S.monLight.intensity = 0.52 * mk;
    }
    // 窗外雨夜偶尔一道极克制的远方闷雷冷闪（勾勒出窗前死寂站立的剪影）
    if (lightClock > nextLightning && _phase !== 'done') {
      nextLightning = lightClock + 11.0 + Math.random() * 9.0;
      S.glassU.uFlash.value = 0.65;
      if (!g.safe()) W.sfx('thunder', new THREE.Vector3(-0.85, 1.7, ROOM.z0 - 0.6), { gain: -20, rate: 0.86 });
    }
    if (S.glassU.uFlash.value > 0.001) {
      S.glassU.uFlash.value *= Math.exp(-dt * 4.8);
      if (S.winSpot) S.winSpot.intensity = 3.4 + S.glassU.uFlash.value * 5.2;
    } else if (S.winSpot) {
      S.winSpot.intensity = 3.4;
    }
    // 衣柜 8cm 黑缝里的视线陷阱：只在眼角余光（偏角 22°~48°）极其微弱地反一点冷光，一旦正眼看过去立刻死黑
    if (S.wardGlint) {
      W.camera.getWorldDirection(_cFwd);
      _wDir.copy(S.wardGlint.pos).sub(W.camera.position).normalize();
      const ang = Math.acos(clamp(_cFwd.dot(_wDir), -1, 1));
      const periph = (ang > 0.38 && ang < 0.84 && _phase !== 'done' && !g.safe()) ? 0.34 : 0.0;
      S.wardGlint.mat.opacity += (periph - S.wardGlint.mat.opacity) * Math.min(1, dt * (periph ? 3 : 22));
    }
  });
  let _phase = 'intro';
  const setPhase = (p) => { _phase = p; P.root.dataset.phase = p; };
  setPhase('intro');
  Object.defineProperty(g, 'phase', { get: () => _phase, configurable: true });
  pl.locked = true;
  const foot = (t) => P.setFoot(t ? el('span', { class: 'wwvr-foot', text: t }) : null);
  G.css('wwvr-css-muto', `
.wwg-muto.wwg-vr .wwg-body{flex:1 1 auto;height:auto;min-height:0}
@media (max-width:759px){.wwg-muto.wwg-vr .wwg-body{height:auto}}
.wwg-muto.wwg-vr .wwg-intro .k{display:block}
.wwg-muto.wwg-vr .wwvr-foot{font-size:clamp(16px,1.6vw,20px);letter-spacing:.06em}
.wwvr-det{position:absolute;left:50%;top:62%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:2px solid #d14343;border-radius:4px;
  background:rgba(10,12,16,.6);color:#f06a5a;font:700 20px/1 var(--mono,monospace);letter-spacing:.1em;pointer-events:none}
.wwvr-det i{width:10px;height:10px;border-radius:50%;background:#d14343;animation:wwvrBlink .5s steps(1) infinite}
@keyframes wwvrBlink{50%{opacity:.2}}
`);

  // ---- 进度：离她有多近（0 = 门口，1 = 贴着她）
  const dist0 = Math.hypot(START.x - HER0.x, START.z - HER0.z);
  const herDist = () => Math.hypot(pl.pos.x - her.root.position.x, pl.pos.z - her.root.position.z);

  // ---- 真眼睛：和直播里 photoEyes 同一副（舞台已经拼好的 eye_stare 照片眼，拿不到就自己从 eye_stare_small 裁）。
  // 她离你 2 米以内、脸朝着你：她画的眼睛闭上，照片里的真眼睛贴在眼眶上；不笑，嘴松着，不眨眼；脸和头发压到快黑，
  // 手电从下面照一点下巴，看得清的只有那两只眼睛。她离远了 / 坐回去就收。她只在你没看着的时候挪，所以换上的那一帧你看不见；
  // 万一正看着时换上（你自己走近了），同一帧音乐跳一下
  const PE = { on: false, ready: false, quads: [], mats: null, K: 1.08, light: null, cal: null };
  const _pv = new THREE.Vector3(), _pq = new THREE.Quaternion(), _pf = new THREE.Vector3(), _pl = new THREE.Vector3(), _pr = new THREE.Vector3();
  // 她画的眼睛在哪：拿眼珠 / 眼白的网格量一次（头骨坐标里：每只眼的中心、宽、表面），以后每帧换算到世界里
  const peCal = { ok: false, c: { left: new THREE.Vector3(), right: new THREE.Vector3() }, w: 0.05, axis: 1 };
  const _flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  function peCalib() {
    const head = her.nb('head'); her.settle(); head.updateWorldMatrix(true, false);
    const inv = new THREE.Matrix4().copy(head.matrixWorld).invert(), p = new THREE.Vector3();
    const iris = { l: [], r: [] }, white = { l: [], r: [] };
    const le = her.nb('leftEye'), sideSign = le ? Math.sign(le.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).x) || 1 : 1;
    her.vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      const nm = [].concat(o.material).map((m) => m && m.name || '').join(' ');
      const bucket = /EyeIris/i.test(nm) ? iris : /EyeWhite/i.test(nm) ? white : null;
      if (!bucket) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { o.getVertexPosition(i, p); o.localToWorld(p); p.applyMatrix4(inv); (Math.sign(p.x) === sideSign ? bucket.l : bucket.r).push(p.clone()); }
    });
    if (iris.l.length < 3 || iris.r.length < 3) return false;
    const mean = (a) => a.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / a.length);
    const span = (a) => { let lo = 1e9, hi = -1e9; for (const v of a) { lo = Math.min(lo, v.x); hi = Math.max(hi, v.x); } return hi - lo; };
    const front = (a) => a.reduce((m, v) => (Math.abs(v.z) > Math.abs(m) ? v.z : m), 0);
    const cl = mean(iris.l), cr = mean(iris.r);
    peCal.axis = (cl.z + cr.z) >= 0 ? 1 : -1;
    const wl = white.l.length ? span(white.l) : span(iris.l) * 1.8, wr = white.r.length ? span(white.r) : span(iris.r) * 1.8;
    peCal.w = Math.max(0.02, (wl + wr) / 2);
    const zf = white.l.length ? (front(white.l) + front(white.r)) / 2 : (cl.z + cr.z) / 2;
    cl.z = cr.z = zf + peCal.axis * 0.004;
    peCal.c.left.copy(cl); peCal.c.right.copy(cr); peCal.ok = true;
    return true;
  }
  const headFwd = (out) => {      // 头的朝向（_pq 留着给照片眼用）
    her.nb('head').getWorldQuaternion(_pq);
    if (peCal.axis < 0) _pq.multiply(_flip);
    return out.set(0, 0, 1).applyQuaternion(_pq);
  };
  async function peBuild() {
    let plate = null;
    try {
      const T = WW.stage?._teye;
      if (T && !T.plates && T.loading) await Promise.race([T.loading, g.sleep(4000)]);
      const PL = T?.plates; plate = PL && (PL.eye_stare_tear || PL.eye_stare) || null;
      if (plate && !(plate.boxW > 0 && plate.ic)) plate = null;
    } catch (e) { plate = null; }
    if (!plate) {   // 舞台的拼好的眼睛拿不到：直接用 eye_stare_small_tear（图里自带透明边），几何同舞台里那份
      const im = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = G.asset('img/eye/eye_stare_small_tear.png'); });
      if (im) plate = { im, ic: [513, 310], boxW: 573, noseLeft: true };
    }
    if (!plate || !g.alive) return;
    const E = plate.boxW, ic = plate.ic, cw = 1.7 * E, ch = 0.95 * E;
    const tex = (mirror) => {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * ch / cw);
      const c = cv.getContext('2d');
      if (mirror) { c.translate(cv.width, 0); c.scale(-1, 1); }
      c.drawImage(plate.im, ic[0] - cw / 2, ic[1] - ch / 2, cw, ch, 0, 0, cv.width, cv.height);
      // 冷一点、暗一点：眼白是发灰的冷白，红血丝留着
      const d = c.getImageData(0, 0, cv.width, cv.height), a = d.data;
      for (let i = 0; i < a.length; i += 4) { const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = (a[i] * 0.7 + l * 0.3) * 0.8; a[i + 1] = (a[i + 1] * 0.6 + l * 0.4) * 0.84; a[i + 2] = (a[i + 2] * 0.6 + l * 0.4) * 0.92; }
      c.putImageData(d, 0, 0);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
      return t;
    };
    // 她的左眼（你看过去在右边）鼻子在图的左边
    const nl = plate.noseLeft !== false;
    const geo = new THREE.PlaneGeometry(1, ch / cw);
    for (const side of ['left', 'right']) {
      const mirror = side === 'left' ? !nl : nl;
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(mirror), transparent: true, depthWrite: false, color: 0xc4c8d0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.visible = false; m.renderOrder = 3; m.frustumCulled = false; m.castShadow = false; m.name = 'photoEye_' + side;
      W.scene.add(m); PE.quads.push(m);
    }
    const L = new THREE.PointLight(0xb8c6dc, 0, 1.1, 2); L.visible = false; W.scene.add(L); PE.light = L;
    if (!peCalib()) { console.warn('[muto3d] photo eyes: no eye meshes'); return; }      // 她站好、没拧头的时候量
    PE.ready = true;
  }
  function peMats() {
    if (PE.mats) return PE.mats;
    PE.mats = [];
    her.vrm.scene.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if ((m?.uniforms?.litFactor || m?.userData?.uDark) && !m.isOutline && !PE.mats.some((e) => e.m === m)) PE.mats.push({ m }); });
    return PE.mats;
  }
  function peSwitch(on) {
    PE.on = on;
    for (const q of PE.quads) q.visible = on;
    if (PE.light) { PE.light.visible = on; PE.light.intensity = on ? 0.5 : 0; }
    W.torch.mul = on ? 0.12 : 1;      // 手电只漏一点到她下巴：脸压下去，剩那两只眼睛
    // 脸、头发、衣服压到快黑（头发留一点点，轮廓还在）
    for (const e of peMats()) {
      const k = on ? (/HAIR/i.test(e.m.name) ? 0.05 : /CLOTH/i.test(e.m.name) ? 0.012 : 0.022) : 1;
      if (e.m.userData.uDark) e.m.userData.uDark.value = k;      // 材质最后一步再乘（表情绑定每帧会改回 litFactor，改那个没用）
    }
    if (!on) { her.expr('blink', 0); her.expr('aa', 0); }
    else if (_phase !== 'reveal') {
      let vis = false; try { vis = W.seen(her.root, { points: her.points(), near: 1.15 }).seen; } catch (e) { /* ignore */ }
      if (vis) { try { AU()?.corrupt?.('jerk'); } catch (e) { /* ignore */ } }
    }
    g.detail.photoEyes = (g.detail.photoEyes || 0) + (on ? 1 : 0);
  }
  W.onTick(() => {
    if (!PE.ready) return;
    const want = her.lookCam && her.pose !== 'sit' && herDist() < 2.0 && !g.safe();
    if (want !== PE.on) peSwitch(want);
    if (!PE.on) return;
    her.expr('happy', 0); her.expr('relaxed', 0); her.expr('blink', 1); her.expr('aa', 0.1);
    headFwd(_pf);
    const hm = her.nb('head').matrixWorld;
    _pl.copy(peCal.c.left).applyMatrix4(hm); _pr.copy(peCal.c.right).applyMatrix4(hm);
    const ps = [_pl, _pr];
    for (let i = 0; i < 2; i++) { const q = PE.quads[i]; q.position.copy(ps[i]); q.quaternion.copy(_pq); q.scale.setScalar(1.7 * peCal.w * PE.K); }
    // 手电从下面：下巴前面一点、低一点的冷光
    _pv.copy(_pl).add(_pr).multiplyScalar(0.5).addScaledVector(_pf, 0.42); _pv.y -= 0.24; PE.light.position.copy(_pv);
  });
  peBuild().catch((e) => console.warn('[muto3d] photo eyes', e));
  G._vr.pe = PE;
  let prog = 0;
  const progNow = () => clamp(1 - (herDist() - 0.6) / (dist0 - 0.6), 0, 1);
  let lastMon = -1;
  g.every(200, () => {
    if (_phase === 'count' || _phase === 'freeze') prog = Math.max(0, progNow());
    if (Math.abs(prog - lastMon) > 0.015) { lastMon = prog; S.monState.prog = prog; S.monT.redraw(); }
  });

  // ---- 冻住的时候：任何操作都算动（走、转身、拖动看）
  let movedNow = false, frozenAt = 0, grace = 320;
  W.onTick(() => { if (_phase === 'freeze' && !movedNow && pl.inputAt > frozenAt + grace) movedNow = true; });

  // ---- 她的声音（跟 2D 同一套：时长和每个字的起点从文件里量）
  const VO = 'audio/voice/games/';
  const FALLBACK = { count: [0.015, 0.286, 0.528, 0.761], slow12: [0.04, 0.63], count_mech: [0.045, 0.68], cd3: [0.09], cd2: [0.1], cd1: [0.12], close_eyes: [0.06], your_turn: [0.08], turn: [0.08] };
  const WANT = { count: 4, slow12: 2, count_mech: 2, cd3: 1, cd2: 1, cd1: 1, close_eyes: 1, your_turn: 1, turn: 1 };
  function onsetsOf(buf, want) {
    try {
      const d = buf.getChannelData(0), d2 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null, sr = buf.sampleRate, hop = Math.round(sr * 0.01);
      const rms = [];
      for (let i = 0; i + hop <= d.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) { const v = d2 ? (d[j] + d2[j]) * 0.5 : d[j]; s += v * v; } rms.push(Math.sqrt(s / hop)); }
      const peak = Math.max(...rms), th = Math.max(0.005, peak * 0.08);
      const on = []; let below = 99;
      for (let i = 0; i < rms.length; i++) { if (rms[i] >= th) { if (below >= 18) on.push(i * 0.01); below = 0; } else below++; }
      return on.length >= want ? on.slice(0, want) : null;
    } catch (e) { return null; }
  }
  const voCache = {};
  const vo = (name) => voCache[name] || (voCache[name] = A.decode(G.asset(VO + name + '.mp3')).then((buf) => {
    if (!buf) return null;
    const got = onsetsOf(buf, WANT[name] || 1);
    return { name, buf, dur: buf.duration, marks: got || (FALLBACK[name] || [0.06]).map((f) => f * buf.duration), measured: !!got };
  }));
  for (const n of ['cd3', 'cd2', 'cd1', 'close_eyes', 'count', 'count_mech', 'slow12', 'your_turn', 'turn']) vo(n);
  g.detail.vo = {};
  async function sayVO(name, onMark, fallbackMs) {
    const v = await vo(name);
    if (!g.alive) return;
    if (!v) { const n = WANT[name] || 1; for (let i = 0; i < n; i++) { onMark?.(i); await g.sleep(fallbackMs || 700); } return; }
    g.detail.vo[name] = { dur: +v.dur.toFixed(2), marks: v.marks.map((x) => +x.toFixed(2)), measured: v.measured };
    const h = await g.track(v.buf, {});
    const t0 = g.now();
    for (let i = 0; i < v.marks.length; i++) { await g.sleep(Math.max(0, v.marks[i] * 1000 - (g.now() - t0))); if (!g.alive) return; onMark?.(i, v); }
    await g.sleep(Math.max(0, v.dur * 1000 - (g.now() - t0)));
    return h;
  }
  const clockTick = () => A.play(G.asset('audio/sfx/cd_tick.mp3'), { gain: -5, raw: true }).catch(() => null);
  // 她那边的声音按她的位置放（左右、前后）
  const herSfx = (name, o = {}) => W.sfx(name, new THREE.Vector3(her.root.position.x, o.y != null ? o.y : 0.05, her.root.position.z), o);
  const sideOfHer = () => { const r = W.rel(her.head()); return clamp(r.x / Math.max(0.5, Math.hypot(r.x, r.z)), -0.85, 0.85) || 0.0001; };

  // ---- 吓人的那一下：WW.fx.hit，画面、声音、她的动作落在同一帧。image 给了就是整屏照片（真眼睛）
  async function bigHit(ms, land, sound, o = {}) {
    ms *= Math.max(1, +g.opts.holdScale || 1);
    let landed = false;
    const doLand = () => { if (landed || !g.alive) return; landed = true; try { land(); } catch (e) { console.warn('[muto3d] land', e); } W.render(); };
    const snd = () => { try { sound?.(); } catch (e) { /* ignore */ } };
    const h = WW.fx?.hit ? WW.fx.hit({ black: !!o.image, image: o.image || null, imageFit: 'cover', ms, after: 'snap', sound: [snd].concat(o.sounds || []), onLand: doLand, target: W.el,
      motion: o.motion || 'shake', hush: !!o.hush, buzz: g.safe() ? 0 : o.buzz || 0, priority: 1, passThrough: false }) : null;
    if (h && !h.skipped) {
      await Promise.race([h.done, g.sleep(ms + 1500)]);
      if (!landed) doLand();
    } else { doLand(); snd(); if (o.buzz && !g.safe()) A.vibrate(o.buzz); await g.sleep(ms); }
  }
  const scareImg = () => { const L = [].concat(G.config.scare || []); return L.length ? G.asset(L[0]) : null; };
  try { WW.fx?.preload?.([scareImg()].filter(Boolean)); } catch (e) { /* ignore */ }

  // ---- 角落里的人（第 2 轮起才在）：在画面里、又不在手电正中间才看得到；手电正照过去就没了（地板响一下），转开再转回来她又在
  const corner = { on: false, gone: false, seen: 0, vanish: 0, frame: 0 };
  W.onTick(() => {
    const c = S.corner; if (!c) return;
    if (!corner.on) { c.show(false); return; }
    const p = new THREE.Vector3(CORNER.x, 1.2, CORNER.z);
    const v = p.clone().project(W.camera), inFrame = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
    const cam = W.camera.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(0, 0, -1).applyQuaternion(W.camera.getWorldQuaternion(new THREE.Quaternion()));
    const ang = Math.acos(clamp(dir.dot(p.clone().sub(cam).normalize()), -1, 1));
    if (!inFrame) { if (corner.gone) { corner.gone = false; corner.frame = (corner.frame + 1) % 2; c.setFrame(corner.frame); } c.show(true); return; }
    if (!corner.gone && c.visible && ang < W.torch.angle * 0.5 && herDist() > 0.01) {
      corner.gone = true; corner.vanish++; c.show(false);
      W.sfx('creak_real', new THREE.Vector3(CORNER.x, 0.05, CORNER.z), { gain: -9 });
      g.detail.cornerVanish = corner.vanish;
    }
    if (!corner.gone && c.visible && !corner.seen && ang < W.torch.angle * 1.4) { corner.seen = now(); g.detail.cornerSeen = true; }
  });

  // ---- 打雷（第 2 轮和第 3 轮中间）：窗外一亮，那一下她的头是朝着你的；亮完又对着窗。雷几乎同时（很近）
  async function lightning() {
    const L = S.winLight, i0 = L.intensity;
    const flash = (on) => { L.intensity = on ? 9 : i0; S.glassU.uFlash.value = on ? 1 : 0; };
    try { AU()?.thunder?.({ delay: 0.12, gain: 0 }); } catch (e) { /* ignore */ }
    const yaw0 = her.root.rotation.y, pose = her.pose;
    her.set('over', { deg: 170, side: -1 });
    flash(true); await g.sleep(90); flash(false); await g.sleep(70);
    flash(true); await g.sleep(60); flash(false);
    her.set(pose); her.root.rotation.y = yaw0;
    g.detail.lightning = true;
  }

  // ================================================================ 开局卡
  const touch = isTouch();
  await g.intro({
    title: '一二三木头人',
    rules: '她背过身数数时往她那边走<br>她回头的时候不许动<br>最后一轮也没动就算赢',
    sub: touch ? '左下摇杆走路 · 右边拖动看四周' : '方向键走路 · ← → 转身 · 按住鼠标拖动看四周',
    go: '开始',
  });
  W.ensureFull();
  WW.audio?.unlock?.();
  A.synth.detect(); A.synth.clock(); A.synth.creak();
  W.resize();

  // ---- 她对着你说规矩 → 三、二、一 → 闭上眼睛（她趁黑转过去）
  her.look(true); her.expr('happy', 0.18);
  g.caption('我数数的时候你走，我回头你就别动', 2600);
  await g.sleep(2700);
  for (const [name, num] of [['cd3', '三'], ['cd2', '二'], ['cd1', '一']]) {
    const t0 = g.now();
    await sayVO(name, () => { W.prompt(num, '', { ms: 900 }); clockTick(); }, 0);
    await g.sleep(Math.max(0, 1000 - (g.now() - t0)));
  }
  await sayVO('close_eyes', () => {
    W.prompt('闭上眼睛', '', { ms: 1800 });
    W.fade(0.97, 900);
    try { AU()?.cut?.('realroom'); } catch (e) { /* ignore */ }
  }, 900);
  await g.sleep(1000);
  her.look(false); her.expr('happy', 0); her.set('stand');
  her.place(HER0.x, HER0.z, Math.PI);       // 看不见的时候转过去，面朝窗户
  await g.sleep(1900);
  W.fade(0, 0); W.prompt('', '');
  try { AU()?.cut?.('restore'); } catch (e) { /* ignore */ }
  clockTick();
  let turnedAlready = true;
  const moved = [false, false, false];
  foot('她数数的时候往前走 她回头你就别动');

  // 她转回窗户（每一轮开头，你看着她转）
  const turnAway = async () => { her.look(false); her.expr('happy', 0); her.set('stand'); await her.turn(Math.PI, 650); };
  function detected() {
    A.synth.detect().then((b) => A.play(b, { gain: -4 }));
    const det = el('div', { class: 'wwvr-det' }, el('i'), '检测到移动');
    W.hud.append(det);
    g.later(1600, () => det.remove());
  }
  // 动了：被推回去一点（往门口那边）
  async function pushBack() {
    const dx = START.x - pl.pos.x, dz = START.z - pl.pos.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1.0, d) / d;
    pl.locked = true; await pl.push(dx * k, dz * k, 600);
  }

  // ================================================================ 一轮。返回 { acted, moved }
  async function round(n) {
    g.round(n, { progress: prog });
    P.setInfo(`第${n}/3轮`);
    movedNow = false;
    pl.locked = true;
    if (!turnedAlready) await g.wait(turnAway(), 2600);
    turnedAlready = false;
    const d0 = herDist();
    setPhase('count');
    pl.locked = false;
    W.prompt('她背过身去了', '往她那边走');
    await g.sleep(n === 3 ? rnd(1200, 2200) : rnd(500, 1600));
    if (n < 3) {
      const txt = ['一', '一、二', '一、二、三'];
      await sayVO('count', (i) => { if (i < 3) W.prompt(txt[i], '快走', { ms: 0 }); else W.prompt('一、二、三', '', { ms: 0 }); }, 750);
      setPhase('freeze'); frozenAt = now(); grace = 320;
      if (n === 1) {
        // 第一轮：正常回头，还有点得意
        const back = her.turn(her.face(pl.pos.x, pl.pos.z), 480);
        her.look(true);
        await g.wait(back, 900);
        her.expr('happy', 0.55);
        W.prompt('木头人', '别动', { red: true });
        await g.sleep(2700);
      } else {
        // 第二轮：一下就转过来了：身子还对着窗户，头拧到背后看你。同一帧：骨头响 + 音乐被拖住走调 + 手电闪一下
        her.set('over', { deg: 168, side: 1 }); her.look(true);
        try { AU()?.corrupt?.('overturn', { ms: 4600 }); } catch (e) { /* ignore */ }
        W.sfx('creak_real', new THREE.Vector3(her.root.position.x, 1.35, her.root.position.z), { gain: g.safe() ? -12 : -2, rate: 0.78 });
        monStrobeUntil = performance.now() + 340;
        W.prompt('木头人', '', { red: true });
        // 你死死定住没动的时候，身体却不受控地自己往前挪了半步（脚下清晰一声踩踏 + 地板轻响 + 显示器纸人往前跳一格，不算你违规）
        await g.sleep(1650);
        if (g.alive && !movedNow) {
          const f = pl.forward(), toHer = Math.max(0.18, Math.min(0.46, herDist() - 0.72));
          pl.shakeUntil = now() + 190;
          W.sfx('step_real', new THREE.Vector3(pl.pos.x, 0.05, pl.pos.z), { gain: -2, rate: 0.92 });
          W.sfx('creak_real', new THREE.Vector3(pl.pos.x, 0.04, pl.pos.z), { gain: -8, delay: 0.08 });
          pl.push(f.x * toHer, f.z * toHer, 360);
          g.later(380, () => { prog = Math.max(prog, progNow()); S.monState.prog = prog; S.monT.redraw(); });
          g.detail.selfStep = true;
        }
        await g.sleep(3000);
        try { AU()?.corrupt?.('overturn', { phase: 'end' }); } catch (e) { /* ignore */ }
      }
    } else {
      // 第三轮：数得又慢又低，「二」是机器的声音；窗外站着一个黑影；字从「一」跳到「三」
      const name = (await vo('count_mech')) ? 'count_mech' : 'slow12';
      const v = await vo(name);
      const hush = v ? g.later(Math.max(0, v.marks[1] * 1000 - 650), () => { try { AU()?.cut?.('silence'); } catch (e) { /* ignore */ } }) : null;
      let hitP = null;
      await sayVO(name, (i) => {
        if (i === 0) {
          W.prompt('一……', '', { ms: 0 });
          S.winFig.visible = true;
          W.sfx('glass_creak', new THREE.Vector3(-0.85, 1.4, ROOM.z0), { gain: -8 });
          g.detail.windowFig = true;
        } else {
          W.prompt('三', '', { ms: 0, red: true });
          setPhase('freeze'); frozenAt = now(); grace = 140;
          // 同一帧：她贴在你脸前（真眼睛），刺耳的一下，然后 8 秒死寂；硬切回来你已经在她桌子跟前
          hitP = bigHit(8200, () => {
            const f = pl.forward();
            her.set('stand', { tilt: 0.07 }); her.look(true); her.expr('happy', 0);
            her.placeFacing(pl.pos.x + f.x * 0.42, pl.pos.z + f.z * 0.42, pl.pos.x, pl.pos.z);
            her.root.position.y = W.camera.position.y - her.head().y + her.root.position.y - 0.07; her.settle();      // 头骨在眼睛下面一点：眼睛正对你的眼睛
            S.winFig.visible = false;
            prog = 1; S.monState.prog = 1; S.monT.redraw();
          }, () => AU()?.sting?.({ pre: 0, hold: 8.2, gain: g.safe() ? -16 : -8 }), { image: scareImg(), motion: ['stop', 'shake'], buzz: 160 });
        }
      }, 1200);
      g.clear(hush);
      if (hitP) await hitP;
      try { if (AU()?.state?.()?.cut === 'silence') AU().cut('restore'); } catch (e) { /* ignore */ }
      // 硬切回来：你站在她桌子跟前，面朝她的屏幕；她回到窗前，转过来看着你
      W.prompt('', '');
      her.root.position.y = 0;
      her.place(HER0.x, HER0.z); her.set('stand'); her.look(true);
      pl.teleport(AT_DESK.x, AT_DESK.z); pl.lookAt(1.0, 1.0, -2.08);
      her.root.rotation.y = her.face(AT_DESK.x, AT_DESK.z);
      W.render();
    }
    setPhase('idle');
    pl.locked = true;
    if (movedNow) detected();
    return { acted: d0 - herDist() > 0.22 || n === 3, moved: movedNow };
  }

  // 她等你：轮与轮之间 20 秒没动静，画面跳一下她已经正对着你了；有动静就接着玩，50 秒还没有就算没理
  async function waitForYou() {
    setPhase('wait');
    try { AU()?.corrupt?.('jerk'); } catch (e) { /* ignore */ }
    W.post.uShake.value = 1; g.later(120, () => { W.post.uShake.value = 0; });
    her.set('stand'); her.root.rotation.y = her.face(pl.pos.x, pl.pos.z); her.look(true);
    W.prompt('……', '动一下就接着玩', { ms: 0 });
    const t0 = g.lastInput;
    while (g.lastInput === t0) { if (g.idle() > 50000) return false; await g.sleep(250); }
    W.prompt('', '');
    await g.sleep(900);
    return true;
  }
  async function ignored(where, line) {
    g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3), where });
    await g.endCard(line || '你没回来', '这局不算');
    W.stop();
    g.closePanel();
    g.declare('quit', 'ignored');
    g.S('turnAway', true);
    if (has('freezeBody')) g.S('freezeBody', 9000, { glance: false });
    await g.sleep(9200);
    g.S('unfreezeBody'); g.S('turnAway', false);
    g.S('headTo', null);
    return { result: 'quit', reason: 'ignored', detail: g.detail };
  }

  // ================================================================ 三轮（第 1、2 轮没往前走：不算，再来一遍；连着四遍没走就结束）
  let played = 0, stuck = 0;
  while (played < 3) {
    if (played > 0 && g.idle() > 20000 && !(await waitForYou())) return ignored('play');
    const n = played + 1;
    if (n === 3 && !g.detail.lightning) { await g.sleep(1400); await lightning(); await g.sleep(2600); }
    if (n === 2) corner.on = true;
    const r = await round(n);
    if (n === 3) { moved[2] = r.moved; played++; break; }
    if (!r.acted) {
      stuck = r.moved ? 0 : stuck + 1;
      if (stuck >= 4) return ignored('stuck', '你一步也没走');
      if (r.moved) { W.prompt('动了', '退回去一点', { red: true }); await pushBack(); }
      else W.prompt('没走？', stuck >= 2 ? (touch ? '她背过身的时候 用左下的摇杆往前推' : '她背过身的时候 按住↑往前走') : '她背过身的时候往前走', { ms: 3200 });
      await g.sleep(1800);
      continue;
    }
    stuck = 0;
    played++;
    moved[n - 1] = r.moved;
    if (r.moved) { W.prompt('动了', '退回去一点', { red: true }); await pushBack(); }
    else W.prompt('没动', '');
    await g.sleep(1700);
  }
  // 第三轮之后：动了她贴着你说一句，下一帧你又站回门口；没动她说一句
  if (moved[2]) {
    await g.wait(g.voice('moved', { close: true, pan: sideOfHer() }), 1600);
    try { AU()?.corrupt?.('jerk'); } catch (e) { /* ignore */ }
    W.post.uShake.value = 1; g.later(110, () => { W.post.uShake.value = 0; });
    pl.teleport(START.x, START.z); pl.lookAt(her.root.position.x, 1.3, her.root.position.z);
    prog = 0; S.monState.prog = 0; S.monT.redraw();
    await g.sleep(900);
  } else {
    await g.wait(g.voice('still', { close: false, pan: sideOfHer() }), 1600);
    await g.sleep(1200);
  }

  // ================================================================ 该你了：换你数
  P.setInfo('换你了');
  her.look(true);
  await sayVO((await vo('your_turn')) ? 'your_turn' : 'turn', (i) => { if (i === 0) W.prompt('该你了', ''); }, 700);
  g.caption('该你来数了呀。', 2000);
  await g.sleep(900);
  W.prompt('换你当木头人', '背对着她数到三 再转回来看她', { ms: 3200 });
  foot(touch ? '背对着她数到三 再转回来 · 按住「闭眼」也行' : '背对着她数到三 再转回来 · 按住空格是闭眼');
  pl.locked = false;
  setPhase('eyes');
  g.lastInput = g.now();

  // 闭眼：空格 / 手机上一个按钮。闭着眼也算看不见她
  let eyesShut = false;
  const shut = (on) => { if (eyesShut === on) return; eyesShut = on; W.fade(on ? 0.97 : 0, on ? 120 : 0); eyeBtn?.classList.toggle('is-held', on); };
  let eyeBtn = null;
  if (touch) {
    eyeBtn = el('button', { class: 'wwvr-btn', type: 'button', text: '按住 闭眼' });
    W.hud.append(eyeBtn);
    eyeBtn.addEventListener('pointerdown', (e) => { if (_phase === 'eyes') { shut(true); try { eyeBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } } e.preventDefault(); });
    for (const t of ['pointerup', 'pointercancel']) eyeBtn.addEventListener(t, () => shut(false));
  }
  g.on(document, 'keydown', (e) => { if (e.key === ' ' && _phase === 'eyes' && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) { e.preventDefault(); if (!e.repeat) shut(true); } }, true);
  g.on(document, 'keyup', (e) => { if (e.key === ' ') shut(false); }, true);
  g.onEnd(() => { shut(false); eyeBtn?.remove(); });

  // 她看得见吗（你看不看得见她）
  const herSeen = () => !eyesShut && W.seen(her.root, { points: her.points(), near: 1.15 }).seen;
  // 第 k 次她停在离你多远：2.3、1.25、贴在你背后
  const STOPS = [2.3, 1.25, 0.5];
  const N_REVEAL = 4;
  let reveal = 0, counting = false, counted = false, cnt = null;
  G._vr.st = () => ({ counting, counted, reveal, shut: eyesShut, seen: herSeen() });
  function freeSpot(x, z) {
    const B = W.bounds, m = 0.3;
    x = clamp(x, B.x0 + m, B.x1 - m); z = clamp(z, B.z0 + m, B.z1 - m);
    for (let i = 0; i < 8; i++) {
      const c = W.colliders.find((q) => q.name !== 'bound' && q.y0 < 1.2 && x > q.x0 - 0.22 && x < q.x1 + 0.22 && z > q.z0 - 0.22 && z < q.z1 + 0.22);
      if (!c) break;
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2; x += Math.sign(x - cx || 1) * 0.15; z += Math.sign(z - cz || 1) * 0.15;
      x = clamp(x, B.x0 + m, B.x1 - m); z = clamp(z, B.z0 + m, B.z1 - m);
    }
    return [x, z];
  }
  // 一次跳：她到新的地方、新的姿势（头歪的方向每次不一样），脚落在那儿
  function jump(x, z, k, last) {
    const [fx, fz] = freeSpot(x, z);
    her.placeFacing(fx, fz, pl.pos.x, pl.pos.z);
    her.set('stand', { tilt: (k % 2 ? -1 : 1) * (0.06 + k * 0.02), down: last ? 0.06 : 0.14, arm: 1.3 });      // 头只歪几度（歪得大就成了卖萌）
    her.look(last);
    herSfx('step_real', { gain: -3 + k * 2, rate: 0.9 + Math.random() * 0.06 });
    if (Math.random() < 0.5 || last) herSfx('creak_real', { gain: -12, delay: 0.07 });
  }
  function startCount() {
    if (counting || reveal >= N_REVEAL) return;
    counting = true; counted = false;
    if (W.torch.k < 1) { W.torch.dim(1); W.torch.flicker(420); }      // 你背过身去，手电才一闪一闪地回来
    const k = reveal, timers = [];
    cnt = { timers, k };
    ['一', '一、二', '一、二、三'].forEach((t, i) => timers.push(g.later(500 + i * 550, () => {
      if (!counting) return;
      W.prompt(t, '', { ms: 0 }); clockTick();
      if (i === 2) {
        counted = true;
        W.prompt('一、二、三', '转回来看她', { ms: 2500 });
        // 第三次数完：屋里一点声音都没有了
        if (k === 2) { try { AU()?.cut?.('silence'); } catch (e) { /* ignore */ } g.detail.silence = true; }
      }
    })));
    if (k < 3) {
      // 你听见的：第一次先是她桌前的椅子，然后她一跳一跳地过来，脚步就落在她落脚的地方
      if (k === 0) timers.push(g.later(650, () => { if (counting) W.sfx('chair', new THREE.Vector3(CHAIR.x, 0.4, CHAIR.z), { gain: -2 }); }));
      const from = her.root.position.clone();
      const dir = new THREE.Vector3(pl.pos.x - from.x, 0, pl.pos.z - from.z); const d = dir.length(); dir.normalize();
      const want = Math.max(0.5, Math.min(STOPS[k], d - 0.5));
      const end = new THREE.Vector3(pl.pos.x - dir.x * want, 0, pl.pos.z - dir.z * want);
      const mid = from.clone().lerp(end, 0.5);
      timers.push(g.later(900, () => { if (counting) jump(mid.x, mid.z, k, false); }));
      timers.push(g.later(1480, () => { if (counting) jump(end.x, end.z, k, true); }));
    } else {
      // 第四次：什么声音都没有。她回到桌前坐下写字
      timers.push(g.later(1200, () => {
        if (!counting) return;
        her.root.position.y = 0; her.set('sit'); her.look(false);
        her.place(CHAIR.x, CHAIR.z - 0.16, Math.PI);
        S.chair.visible = true; W.removeCollider(S.chairCol);
        // 她坐着：挡住你，别让镜头钻进她头里（你正站在那儿就不挡，免得卡住）
        const sc = { x0: CHAIR.x - 0.3, x1: CHAIR.x + 0.3, z0: CHAIR.z - 0.5, z1: CHAIR.z + 0.3, y0: 0, y1: 1.4, name: 'her_sit', see: false }, pp = W.player.pos;
        if (!(pp.x > sc.x0 - 0.22 && pp.x < sc.x1 + 0.22 && pp.z > sc.z0 - 0.22 && pp.z < sc.z1 + 0.22)) S.chairCol = W.addCollider(sc);
      }));
    }
  }
  function abortCount() {
    if (!counting) return;
    counting = false;
    for (const t of cnt.timers) g.clear(t);
    if (!counted) W.prompt('还没数到三', '背对着她数到三 再转回来', { ms: 2600 });
  }
  // 你转回来看见她：同一帧她定在新的地方 + 一声「咯」；离得越近停得越久；第三次真眼睛 8 秒
  async function onReveal() {
    const k = reveal++;
    counting = false;
    g.round(4, { reveal: k + 1 });
    setPhase('reveal');
    pl.locked = true; pl.lookLocked = true;
    if (k < 3) {
      W.prompt('', '');
      if (k < 2) {
        // 你的头被她拽过去：同一帧咯一声
        await bigHit([3000, 3600][k], () => { her.look(true); const h = her.head(); pl.lookAt(h.x, h.y - 0.05, h.z, 160); }, () => AU()?.croak?.({ level: k + 1 }), { buzz: 0 });
      } else {
        // 她就在你脸前：贴上来那一帧真眼睛（整屏），刺耳的一下 + 咯，8 秒；切回来她还在
        await bigHit(8000, () => {
          const f = pl.forward();
          her.set('stand', { tilt: 0.07 }); her.look(true);
          her.placeFacing(pl.pos.x + f.x * 0.4, pl.pos.z + f.z * 0.4, pl.pos.x, pl.pos.z);
          her.root.position.y = 0; her.root.position.y = W.camera.position.y - her.head().y - 0.07; her.settle();
          W.torch.dim(0.05);      // 手电在同一帧没了：切回来她是你脸前一团黑，只剩屏幕那点光
        }, () => { AU()?.croak?.({ level: 3 }); AU()?.sting?.({ pre: 0, hold: 0.6, gain: g.safe() ? -16 : -7 }); }, { image: scareImg(), motion: ['stop', 'zoom'], buzz: 140 });
        try { if (AU()?.state?.()?.cut === 'silence') AU().cut('restore'); } catch (e) { /* ignore */ }
      }
      g.detail.reveals = k + 1; g.detail.big = (g.detail.big || 0) + 1;
      if (k < 2) W.prompt('', '再背过身去 再数一次', { ms: 2600 });
    } else {
      // 第四次：反预期收束——啪地一声实录机械开关响，书桌暖台灯亮起（仅照亮书桌 2 米小暖圈，身后房间依然漆黑），她安安静静写第 17 题
      A.play(G.asset('audio/sfx/lamp_switch.mp3'), { gain: -4, raw: true }).catch(() => null);
      if (S.deskLamp) S.deskLamp.intensity = 2.85;
      if (S.lampShadeMat?.emissive) S.lampShadeMat.emissive.setHex(0x8c5e2b);
      if (S.monSpot) S.monSpot.intensity = 1.6;
      try { AU()?.pen?.(true); } catch (e) { /* ignore */ }
      g.onEnd(() => { try { AU()?.pen?.(false); } catch (e) { /* ignore */ } });
      pl.steps = false;
      S.monState.fig = false; S.monT.redraw();
      g.detail.reveals = 4; g.detail.figGone = true;
    }
    pl.locked = false; pl.lookLocked = false;
    setPhase(k >= 3 ? 'done' : 'eyes');
    g.lastInput = g.now();
  }
  let unseenSince = 0;
  const loop = g.every(100, () => {
    if (_phase !== 'eyes') return;
    const seen = herSeen();
    if (!seen) {
      if (!unseenSince) unseenSince = now();
      if (!counting && !counted && now() - unseenSince > 300) startCount();
    } else {
      unseenSince = 0;
      if (counting && !counted) abortCount();
      else if (counted) { counted = false; onReveal().catch(() => null); }
    }
  });
  const t0e = g.now();
  const how = await new Promise((res, rej) => {
    const iv = g.every(250, () => {
      if (reveal >= N_REVEAL && _phase === 'done') { clearInterval(iv); res('done'); return; }
      if (_phase === 'eyes' && !counting && g.now() - Math.max(g.lastInput, t0e) > 40000) { clearInterval(iv); res('idle'); }
    });
    g.quitP.catch(rej);
  });
  clearInterval(loop);
  if (how === 'idle') {
    // 你不转回来了：她就在你面前，一直看着（8 秒以上），然后面板收掉
    g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3), where: 'eyes' });
    shut(false);
    const f = pl.forward();
    her.root.position.y = 0; her.set('stand'); her.look(true);
    her.placeFacing(pl.pos.x + f.x * 0.9, pl.pos.z + f.z * 0.9, pl.pos.x, pl.pos.z);
    try { AU()?.corrupt?.('jerk'); } catch (e) { /* ignore */ }
    await g.sleep(8600);
    await g.endCard('你没再转回来看她', '这局不算');
    W.stop();
    g.closePanel({ still: false });
    g.declare('quit', 'ignored');
    g.S('shot', 'stream'); g.S('headTo', null);
    return { result: 'quit', reason: 'ignored', detail: g.detail };
  }
  // 第四次以后：留出自由环视与室内探索窗口（默认 18 秒，可走近看她的直播支架、草稿本、便利贴与门口红盆；也可随时点按钮或按回车/E 提前离开）
  shut(false);
  eyeBtn?.remove();
  pl.locked = false; pl.lookLocked = false;
  const exploreMs = g.opts.exploreMs != null ? +g.opts.exploreMs : 18000;
  foot(touch ? '她在写作业 · 可以走动看看屋里细节，或点右下角离开' : '她在写作业 · 可以走动看看屋里细节（按 Enter 结束）');
  const leaveBtn = el('button', { class: 'wwvr-btn', type: 'button', text: '离开房间' });
  W.hud.append(leaveBtn);
  await new Promise((res) => {
    let doneExp = false;
    const finish = () => { if (doneExp) return; doneExp = true; leaveBtn.remove(); res(); };
    const tm = g.later(exploreMs, finish);
    leaveBtn.addEventListener('click', () => { g.clear(tm); finish(); });
    g.on(document, 'keydown', (e) => {
      if ((e.key === 'Enter' || e.key === 'Escape') && !doneExp) { e.preventDefault(); g.clear(tm); finish(); }
    }, true);
    g.onEnd(finish);
  });
  g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3), fps: Math.round(W.fps), q: W.q.level });
  const lost = !!moved[2];
  await g.endCard(lost ? '你输了' : '你赢了', lost ? '最后一轮她看见你动了' : '她回头的时候你一次也没动', { tone: lost ? 'lose' : '', ms: 2200 });
  W.stop();
  g.closePanel();
  g.declare(lost ? 'lose' : 'win', lost ? 'moved' : 'still');
  // 回到直播：她在桌前写字
  g.S('headTo', 'desk', { ms: 0 });
  await g.sleep(3400);
  g.S('headTo', null);
  return { result: lost ? 'lose' : 'win', reason: lost ? 'moved' : 'still', detail: g.detail };
}
