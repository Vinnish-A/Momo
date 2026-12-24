// 被踢出去、到时限没回来（第五幕正文「没回来」）：敲门、拍门、安静，黑屏的右上角慢慢映出她的脸，被杀。
// 她的动作归 Motions 的 wraith.js，这里只管门声、灯光、她站在哪。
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
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;cursor:none';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 6);
  const world = { hd: true, disposers: [], ps1ify() {} };
  const vrm = await loadVRM(world, MOMO_WRAITH_MODEL_URL, { pbr: true });
  vrm.scene.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of [].concat(m.material)) { mat.dithering = true; if (/EyeIris/.test(mat.name)) mat.roughness = 1; }   // 眼珠死黑，不反光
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
  let clock = 0, light = 0, rush = 0;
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
    const w = innerWidth, h = innerHeight, face = Math.min(h * 0.33, w * 0.56);
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    const near = 1 + rush * (Math.min(h * 0.92, w) / face / 1.9 - 1);     // 扑到跟前，脸占满屏幕
    const px = face * FAR / 0.25 * near;     // 她站的那个距离上一米是多少像素
    camera.aspect = w / h;
    camera.fov = 2 * Math.atan(h / 2 / px) * 180 / Math.PI;
    const cx = w - face * 0.62 - w * 0.05, cy = face * 0.62 + h * 0.03;
    const at = (from, to) => from + (to - from) * rush;
    ch.bones[ch.boneIndexByName.head].getWorldPosition(now);
    const k = px / at(FAR, z - now.z);
    camera.setViewOffset(w, h, w / 2 - at(cx, w / 2) + at(head.x, now.x) * k,
      h / 2 - at(cy, h / 2) - (at(head.y, now.y) + 0.06 - 1.44) * k, w, h);
    // 光跟着脸走，伸过来的两条胳膊留在黑里
    low.position.copy(LOW).lerp(camera.position, rush); low.position.y -= rush * 0.12;
    low.target.position.copy(FACE).lerp(now.setY(now.y + 0.07), rush); low.target.updateMatrixWorld();
    low.angle = 0.17 + 0.1 * rush;
    low.intensity = light * 2.3; rim.intensity = light * 1.3;
    renderer.render(scene, camera);
  }
  // 贴图和着色器现在就送进显卡，头发先垂好
  light = 1; monster.gaze = 0.65;
  await renderer.compileAsync(scene, camera);
  for (let i = 0; i < 40; i++) pose(1 / 30);
  draw();
  ch.bones[ch.boneIndexByName.head].getWorldPosition(head);

  return {
    async play(signal) {
      Object.assign(monster, { mode: 'away', gaze: 0 }); rig.initialized = false;
      light = rush = 0;
      const run = (seconds, step) => new Promise((resolve, reject) => {
        signal.throwIfAborted();
        let t = 0, last = performance.now(), id;
        const stop = () => { cancelAnimationFrame(id); reject(signal.reason); };
        signal.addEventListener('abort', stop, { once: true });
        (function tick(now) {
          const dt = Math.max(0, now - last) / 1000; last = now; t += dt;
          step(t); pose(Math.min(0.05, dt)); draw();
          if (t < seconds) id = requestAnimationFrame(tick);
          else { signal.removeEventListener('abort', stop); resolve(); }
        })(last);
      });
      try {
        pose(0); draw();
        document.body.append(canvas);
        await run(APPEAR + HOLD, (t) => { light = Math.min(1, t / APPEAR) ** 2.6; monster.gaze = 0.2 + 0.45 * ease(t, APPEAR * 0.3, APPEAR); });
        monster.mode = 'chase';
        WW.audio.scream({ ms: 620, hold: 0 });
        await run(0.62, (t) => { rush = ease(t, 0.08, 0.24); });
      } finally {
        canvas.remove();
        WW.action.endTrack('wraith');
      }
    },
    dispose() { for (const f of world.disposers) f(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

let ready;
export const prepare = () => (ready ||= build());

// 整段先排在声音的时钟上，页面卡一下也不会乱拍
async function door(signal) {
  const playing = [];
  let at = 0;
  const hit = (name, gain, rate) => playing.push(WW.audio.sfx(name, { pos: DOOR, gain, rate, delay: at }));
  // 敲门：三下一停，不紧不慢
  for (let group = 0; group < 3; group++) {
    for (let i = 0; i < 3; i++) { hit('corridor_iron_knock', 1); at += i < 2 ? 0.62 : 1.7; }
  }
  // 拍门：越来越急，越来越重
  const n = 17;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    hit('pound_heavy', -9 + 14 * k, 1.03 - 0.1 * k);
    at += 0.82 - 0.52 * k;
  }
  try { await wait(at * 1000, signal); }
  finally { for (const sound of playing) sound?.stop(); }     // 断掉，不留尾音
}

// 页面切走就停，等他回来从头演
export async function notBack() {
  const her = prepare();
  for (;;) {
    while (document.hidden) await new Promise((resolve) => document.addEventListener('visibilitychange', resolve, { once: true }));
    const away = new AbortController(), leave = () => away.abort();
    document.addEventListener('visibilitychange', leave);
    try {
      await door(away.signal);
      await wait(3600, away.signal);
      await (await her).play(away.signal);
      await wait(900, away.signal);
      break;
    } catch (error) {
      if (!away.signal.aborted) throw error;
    } finally {
      document.removeEventListener('visibilitychange', leave);
    }
  }
  return release();
}

export async function release() {
  const her = ready;
  ready = null;
  (await her)?.dispose();
}
