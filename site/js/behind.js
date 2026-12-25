// 被踢出去以后门外的她（第五幕正文「被踢出去以后」）：敲门、拍门、安静，黑屏的右上角慢慢映出她的脸，扑上来。
// 哪一次从哪儿演起归 outside.js；她的动作归 Motions 的 wraith.js，这里只管门声、灯光、她站在哪。
// 筒子楼里被她抓死也是这张脸：grab。
import * as THREE from 'three';
import { loadVRM } from './games/vr/engine.js';
import { MOMO_WRAITH_MODEL_URL } from './character-model.js';
import { driveWraith } from '/motions/motions/wraith.js';

const { WW } = window;
const DOOR = { x: -0.7, y: 0, z: 1.3 };
const FAR = 1.15;            // 她离玩家（镜头）多远，米
const APPEAR = 15, HOLD = 2.6;   // 从看不见到最清楚，再从头发底下盯着你，秒
const ease = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const wait = (ms, signal) => new Promise((resolve, reject) => {
  signal.throwIfAborted();
  const stop = () => { clearTimeout(id); reject(signal.reason); };
  const id = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  signal.addEventListener('abort', stop, { once: true });
});

// driveWraith 认的骨架接口：骨头短名、绑定姿势、按她自己的坐标转
function skeleton(vrm) {
  const names = {};
  for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']) names[n] = n;
  const limbs = { shoulder: 'Shoulder', upperArm: 'UpperArm', lowerArm: 'LowerArm', hand: 'Hand', upperLeg: 'UpperLeg',
    lowerLeg: 'LowerLeg', foot: 'Foot', thumb1: 'ThumbMetacarpal', thumb2: 'ThumbProximal' };
  for (const [short, long] of [['index', 'Index'], ['mid', 'Middle'], ['ring', 'Ring'], ['little', 'Little']]) {
    limbs[short + '1'] = long + 'Proximal'; limbs[short + '2'] = long + 'Intermediate';
  }
  for (const [short, long] of Object.entries(limbs)) { names[short + 'L'] = 'left' + long; names[short + 'R'] = 'right' + long; }
  vrm.scene.updateMatrixWorld(true);
  const boneIndexByName = {}, bones = [], rest = [], restPos = [], worldRestQuats = [];
  for (const [short, long] of Object.entries(names)) {
    const bone = vrm.humanoid.getRawBoneNode(long);
    boneIndexByName[short] = bones.length;
    bones.push(bone); rest.push(bone.quaternion.clone()); restPos.push(bone.position.clone());
    worldRestQuats.push(bone.getWorldQuaternion(new THREE.Quaternion()));
  }
  const turn = new THREE.Quaternion(), euler = new THREE.Euler();
  return {
    modelPivot: vrm.scene, bones, boneIndexByName, restPos, worldRestQuats,
    setBoneCharEuler(name, x, y, z) {
      const i = boneIndexByName[name];
      if (i === undefined) return;      // 头发由模型自己的弹簧骨带
      turn.setFromEuler(euler.set(x, y, z));
      bones[i].quaternion.copy(rest[i]).multiply(worldRestQuats[i].clone().invert().multiply(turn).multiply(worldRestQuats[i]));
    },
    setFacialHorrorMorph(whisper, jaw) {
      vrm.expressionManager.setValue('wraithWhisper', whisper);
      vrm.expressionManager.setValue('wraithRattle', jaw);
    },
  };
}

async function build() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2));      // 发丝比一个像素还细，低分屏上多采一点
  renderer.setClearColor(0x000000);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 6);
  const world = { hd: true, disposers: [], ps1ify() {} };
  const vrm = await loadVRM(world, MOMO_WRAITH_MODEL_URL, { pbr: true });
  vrm.scene.traverse((m) => {
    if (!m.isMesh) return;
    if (/EyeIris/.test(m.material.name)) {      // 眼珠死黑，只有角膜上一点很弱的湿光
      m.material = new THREE.MeshPhysicalMaterial({ map: m.material.map, roughness: 0.32, specularIntensity: 0.09 });
    }
    for (const mat of [].concat(m.material)) {
      mat.dithering = true;
      if (/^(Body|Gown|Bottoms|Shoes|Tops)_/.test(mat.name)) mat.color.multiplyScalar(0.1);    // 只有脸亮：肩膀要是也亮，垂在前面的黑头发会把它切出一条直边
      if (/HAIR/.test(mat.name)) { mat.roughness = 0.6; mat.color.setScalar(0.85); }    // 湿头发，一根根看得出明暗
    }
  });
  scene.add(vrm.scene);
  // 屏幕黑着，只有脸上落着一点冷光：从斜下方来，眼窝和头发底下留着黑，肩膀往下就看不见了
  const LOW = new THREE.Vector3(-0.42, 0.95, 1.1), FACE = new THREE.Vector3(0, 1.5, 0.05);
  const spot = (color, angle, x, y, z) => {
    const l = new THREE.SpotLight(color, 0, 0, angle, 1, 0);
    l.position.set(x, y, z); l.target.position.copy(FACE); scene.add(l, l.target);
    return l;
  };
  const low = spot(0xa9bccb, 0.17, ...LOW), rim = spot(0x6f8496, 0.2, 0.8, 2.0, -0.55);

  const ch = skeleton(vrm), rig = { root: vrm.scene, ch, freezeStareTimer: 0, blinkCooldown: 0 };
  const monster = { x: 0, y: 0, z: 0, speed: 0, mode: 'away', gaze: 0 };
  const state = { monster, px: 0, py: 0, pz: FAR };
  const head = new THREE.Vector3(0, 1.45, 0);     // 抬起头以后脑袋的位置，取景按它定
  const now = new THREE.Vector3();
  let clock = 0, light = 0, loom = 0, rush = 0, push = 1, jolt = 0;    // loom：越过你肩膀凑上来 0→1，更大也更亮；rush：从角上来到正中 0→1；push：到了跟前还在往前冲多少倍；jolt：抖得多厉害
  function pose(dt) {
    clock += dt;
    const z = FAR - rush * 0.24;
    camera.position.set(0, 1.44, z);
    Object.assign(state, { py: camera.position.y - 1.6, pz: z });
    driveWraith(WW.action, rig, state, dt, clock, monster.mode === 'chase' ? z : 9);
    vrm.expressionManager.update();
    vrm.scene.updateMatrixWorld(true);
    vrm.springBoneManager.update(dt);
  }
  function draw() {
    const { z } = camera.position;
    // 头落在右上角；扑过来的时候往正中间来
    const w = innerWidth, h = innerHeight, face = Math.min(h * 0.33, w * 0.56) * (1 + 0.45 * loom);
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    const near = (1 + rush * (Math.min(h * 0.92, w * 1.2) / face - 1)) * push;     // 扑到跟前，两只眼和张开的嘴撑满屏幕
    const px = face * FAR / 0.25 * near;     // 她站的那个距离上一米是多少像素
    camera.aspect = w / h;
    camera.fov = 2 * Math.atan(h / 2 / px) * 180 / Math.PI;
    const cx = w - face * (0.62 - 0.1 * loom) - w * 0.05, cy = face * 0.62 + h * 0.03;
    const at = (from, to) => from + (to - from) * rush;
    ch.bones[ch.boneIndexByName.head].getWorldPosition(now);
    const k = px / at(FAR, z - now.z);
    const shake = () => (Math.random() - 0.5) * jolt * Math.min(w, h);
    camera.setViewOffset(w, h, w / 2 - at(cx, w / 2) + at(head.x, now.x) * k + shake(),
      h / 2 - at(cy, h / 2) - (at(head.y + 0.06, now.y + 0.036) - 1.44) * k + shake(), w, h);
    // 光跟着脸走，伸过来的两条胳膊留在黑里
    low.position.copy(LOW).lerp(camera.position, rush); low.position.y -= rush * 0.12;
    low.target.position.copy(FACE).lerp(now.setY(now.y + 0.07), rush); low.target.updateMatrixWorld();
    low.angle = 0.17 + 0.1 * rush;
    low.intensity = light * (2.3 + 3.4 * loom + 1.6 * rush * (1 - loom)); rim.intensity = light * (1.3 + 1.5 * loom);
    renderer.render(scene, camera);
  }
  // 贴图和着色器现在就送进显卡，头发先垂好
  light = 1; monster.gaze = 0.65;
  await renderer.compileAsync(scene, camera);
  for (let i = 0; i < 40; i++) pose(1 / 30);
  draw();
  ch.bones[ch.boneIndexByName.head].getWorldPosition(head);

  // 扑到跟前那几帧也先画一遍：嘴里、贴脸的贴图头一次上屏要卡一下
  monster.mode = 'chase';
  for (const k of [0.5, 1]) { rush = k; pose(1 / 30); draw(); }

  // hitch：卡一下最多算多少秒。扑脸不能让卡顿吃掉
  const run = (signal, seconds, step, hitch = Infinity) => new Promise((resolve, reject) => {
    signal.throwIfAborted();
    let t = 0, last = performance.now(), id;
    const stop = () => { cancelAnimationFrame(id); reject(signal.reason); };
    signal.addEventListener('abort', stop, { once: true });
    (function tick(now) {
      const dt = Math.max(0, now - last) / 1000; last = now; t += Math.min(hitch, dt);
      step(t); pose(Math.min(0.05, dt)); draw();
      if (t < seconds) id = requestAnimationFrame(tick);
      else { signal.removeEventListener('abort', stop); resolve(); }
    })(last);
  });
  const start = () => { Object.assign(monster, { mode: 'away', gaze: 0 }); rig.initialized = false; light = loom = rush = jolt = 0; push = 1; armed = false;
    // 上一次的姿势会把长头发甩出去：回到原位，趁黑垂好
    pose(0); vrm.springBoneManager.reset(); for (let i = 0; i < 12; i++) vrm.springBoneManager.update(1 / 30);
    draw();
  };
  // 张着嘴等在黑里，要扑的那一帧直接画
  let armed = false;
  const arm = () => { start(); monster.mode = 'chase'; for (let i = 0; i < 12; i++) pose(1 / 30); armed = true; };
  arm();
  const leave = () => { canvas.remove(); WW.action.endTrack('wraith'); };
  return {
    // 从看不见到最清楚用 seconds 秒，at 是已经过去的；curve 越大，前面越暗
    async show(root, signal, seconds, at, hold, curve) {
      start();
      root.prepend(canvas);
      try {
        await run(signal, seconds - at + hold, (t) => { const k = Math.min(1, (at + t) / seconds); light = k ** curve; loom = ease(k, 0.55, 1); monster.gaze = 0.2 + 0.45 * ease(k, 0.3, 1); });
      } catch (error) { leave(); throw error; }
    },
    // 扑到满屏的那一帧和尖啸同时到，还在往前冲就断。她已经在角上就从角上来，不然直接从黑里来
    async lunge(root, signal, door) {
      const there = canvas.isConnected, full = there || door ? 0.2 : 0.1;
      monster.mode = 'chase';
      if (!there) { if (!armed) arm(); root.prepend(canvas); }
      const shriek = WW.audio.sfx('kick_shriek', { delay: full - WW.audio.lag(), gain: WW.safeMode ? -8 : 0 });
      if (door) for (const [name, gain] of [['door_burst', 4], ['pound_heavy', 5]]) WW.audio.sfx(name, { delay: full - WW.audio.lag() - (name === 'door_burst' ? 0.1 : 0), gain });
      try {
        await run(signal, 1.05, (t) => {
          jolt = t < full ? 0 : door ? 0.012 + 0.03 * Math.max(0, 1 - t / 0.5) : 0.012;
          rush = there ? ease(t, 0.05, full) : 0.3 + 0.7 * Math.min(1, t / full);
          push = 1 + Math.max(0, t - full) * 0.35;
          light = there ? 1 : Math.min(1, 0.25 + 0.75 * t / full);
        }, 0.1);
      } finally {
        shriek?.stop();
        leave();
      }
    },
    // 被她抓到手：头一帧脸就贴满屏幕，抖着往前顶 seconds 秒，一刀断
    async grab(root, signal, seconds) {
      if (!armed) arm();
      root.prepend(canvas);
      rush = light = 1;
      try { await run(signal, seconds, (t) => { push = 1 + t * 0.35; jolt = 0.022; }, 0.1); }
      finally { leave(); }
    },
    dispose() { for (const f of world.disposers) f(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

let ready;
export const prepare = () => (ready ||= build());

export async function release() {
  const her = ready;
  ready = null;
  (await her)?.dispose();
}

// 门声整段先排在声音的时钟上，页面卡一下也不会乱拍；断掉时不留尾音
async function door(signal, hits, seconds) {
  const playing = hits.map(([at, name, gain, rate]) => WW.audio.sfx(name, { pos: DOOR, gain, rate, delay: at }));
  try { await wait(seconds * 1000, signal); }
  finally { for (const sound of playing) sound?.stop(); }
}

// 敲门：三下一停，不紧不慢
export function knock(root, signal) {
  const hits = [];
  let at = 0;
  for (let group = 0; group < 3; group++) {
    for (let i = 0; i < 3; i++) { hits.push([at, 'corridor_iron_knock', 1, 1]); at += i < 2 ? 0.62 : 1.7; }
  }
  return door(signal, hits, at);
}

// 拍门：seconds 秒里越来越急，越来越重。whole 是整段多长，刷新回来只补剩下的
export function hammer(signal, seconds, whole = Math.max(seconds, 15)) {
  const hits = [], gone = whole - seconds;
  for (let at = 0; at < whole;) {
    const k = at / whole;
    if (at >= gone) hits.push([at - gone, 'pound_heavy', -9 + 14 * k, 1.03 - 0.1 * k]);
    at += 0.82 - 0.52 * k;
  }
  return door(signal, hits, seconds);
}
export const pound = (root, signal) => hammer(signal, 9.2, 9.2);
export const quiet = (root, signal) => wait(3600, signal);

// 被踢第三次：一黑屏脸就在显，seconds 秒显清楚，at 是已经过去的
export const show = async (root, signal, seconds, at) => (await prepare()).show(root, signal, seconds, at, 0, 1.7);
export const appear = async (root, signal, n) => (await prepare()).show(root, signal, n === 3 ? 8 : APPEAR, 0, n === 3 ? 0 : HOLD, n === 3 ? 1.7 : 2.6);
export async function lunge(root, signal, n, door) {
  await (await prepare()).lunge(root, signal, door);
  await wait(350, signal);
}
export const grab = async (root, signal, seconds = 0.7) => (await prepare()).grab(root, signal, seconds);
