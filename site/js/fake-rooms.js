// 假房间里的背影：门半开着，门缝里有个穿睡衣的人背对门、面朝墙角坐着写题。
// 一推门，笔声停了，他慢慢把头转过来；最后那一下他已经在你眼前了，脸顶满屏幕，和巨响同一帧，然后一黑。
// 再看得见的时候他还坐在那儿，脸朝着你。
// 哪几间有，按种子定。身子怎么动在 Motions 的 writer.js。
import { writer, loadWriter, HOLD, TABLE, SEAT, id } from '/motions/motions/writer.js';

export const writersReady = loadWriter();

const FACE = 0.8, BLACK = 0.5;      // 脸顶在眼前多久、黑多久，秒

// 顶到眼前那一下单独画一层，盖在楼道上面：不会卡进墙里，光也不看灯的脸色
function closeUp(THREE, renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .05, 4);
  const men = Object.fromEntries(['paper', 'hole'].map((face) => { const man = writer(face, 1); scene.add(man.root); return [face, man]; }));
  const lamp = (color, power, x, y, z) => { const l = new THREE.SpotLight(color, power, 0, .5, 1, 0); l.position.set(x, y, z); scene.add(l, l.target); return l; };
  const key = lamp(0xffd9ae, 11, -.6, .4, .5), fill = lamp(0x8fa3b5, 2.2, .35, -.2, .7);     // 灯泡从斜上方擦过来，纸上的褶子才看得见
  const from = [key, fill].map((l) => l.position.clone()), eye = new THREE.Vector3();
  let middle, dir;
  return {
    pose(face, now, t) {
      for (const f in men) men[f].root.visible = f === face;
      const man = men[face], open = Math.min(1, Math.max(0, (t - .08) / .4));
      man.gape(.2 + .8 * open * open * (3 - 2 * open));
      if (!t) {      // 先摆正，镜头对好；之后镜头不动，是他在抖
        const h = man.head();
        man.update(now, HOLD, 1, eye.set(0, h.y + .1, 2)); ({ at: middle, dir } = man.face());
        [key, fill].forEach((l, i) => { l.position.copy(middle).add(from[i]); l.target.position.copy(middle); });
      }
      man.update(now, HOLD, t, eye);
      const w = innerWidth, h = innerHeight, far = .36 - .07 * t / FACE;
      const px = Math.min(h * .88 / .19, w * 1.04 / .145);      // 一米画成多少像素：竖着顶到大半个屏幕，手机上左右也顶满
      camera.position.copy(middle).addScaledVector(dir, far); camera.lookAt(middle);
      camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / px / .36) * 180 / Math.PI;
      const shake = () => (Math.random() - .5) * .022 * Math.min(w, h);
      camera.setViewOffset(w, h, shake(), shake(), w, h);
    },
    draw() { renderer.clearDepth(); renderer.render(scene, camera); },
  };
}

export function fakeRooms(THREE, deps) {
  const { WW, MATS, state, audio, renderer, ear, facing, light, onSnap } = deps;
  let close, near = null;
  writersReady.then(() => { close = closeUp(THREE, renderer); });
  const rooms = [];
  const wood = MATS.woodHandrail.clone(); Object.assign(wood, { roughness: 1, roughnessMap: null, envMapIntensity: .2 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

  // 桌上摊着的作业：离得远，只看得出一行一行写满了
  const page = document.createElement('canvas'); page.width = 128; page.height = 180;
  { const g = page.getContext('2d'); g.fillStyle = '#b9b3a2'; g.fillRect(0, 0, 128, 180); g.strokeStyle = '#2a2c38';
    for (let y = 14; y < 172; y += 9) for (let x = 10; x < (y > 120 ? 60 : 116); x += 7) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, y - 5 * ((x * y) % 3) / 2); g.moveTo(x + 2, y - 5); g.lineTo(x + 3, y + 1); g.stroke(); } }
  const pageMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(page), roughness: .9 });
  pageMat.map.colorSpace = THREE.SRGBColorSpace;

  // group 是这间屋子的组，原点在门洞正中的地上；dirZ 是往屋里的方向
  function place(room, group, dirZ, face, open) {
    const e = -dirZ;                                    // 门板开着的那条边在哪一侧：墙角选这一侧，门缝里正好看得见
    const nook = new THREE.Group();
    nook.position.set(e * .95, 0, dirZ * 2.45);
    nook.rotation.y = Math.atan2(e * .3, dirZ);         // 朝着墙角
    nook.add(box(.86, .032, .5, wood, 0, TABLE - .016, .46), box(.8, .09, .02, wood, 0, TABLE - .077, .25));
    for (const x of [-.39, .39]) for (const z of [.24, .67]) nook.add(box(.042, TABLE - .03, .042, wood, x, (TABLE - .03) / 2, z));
    nook.add(box(.36, .03, .28, wood, 0, SEAT - .015, -.02));
    for (const x of [-.14, .14]) for (const z of [-.12, .08]) nook.add(box(.034, SEAT - .03, .034, wood, x, (SEAT - .03) / 2, z));
    for (const [x, z, r, y] of [[.02, .4, .05, 1], [.27, .5, -.3, 2], [-.3, .56, .22, 3]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(.21, .297), pageMat);
      p.rotation.set(-Math.PI / 2, 0, Math.PI + r); p.position.set(x, TABLE + y * .001, z); nook.add(p);
    }
    group.add(nook);
    const w = { room, man: null, face, dirZ, from: open, t: -1, snap: -1, seen: 0, scratch: 0, last: 0, warm: false,
      at: new THREE.Vector3(room.x + e * .95, room.y + 1.15, room.z + dirZ * 2.42) };
    rooms.push(w);
    writersReady.then(() => {
      w.man = writer(face, 1);                       // 往屋子中间这一侧转，不对着墙转
      nook.add(w.man.root); group.updateMatrixWorld(true);
      w.man.update(0, -1, -1, new THREE.Vector3(room.x, room.y + 1.6, 0));
    });
  }

  // 从玩家站的地方看得见他：同一间屋子里，或者视线穿得过门洞
  function visible(w) {
    if (state.floor !== w.room.floor) return false;
    const iz = Math.abs(state.pz), dz = Math.abs(w.at.z);
    if (iz < 1.55 && Math.abs(state.px + (w.at.x - state.px) * (1.55 - iz * Math.sign(state.pz || 1) * w.dirZ) / (dz - iz * Math.sign(state.pz || 1) * w.dirZ) - w.room.x) > .46) return false;
    return facing(w.at.x, w.at.y, w.at.z) > .8;
  }

  // 正在慢慢转头。背过身就停在半张脸，不算
  const turning = () => rooms.some(w => w.t >= 0 && w.snap < 0 && (w.t < HOLD || visible(w)) && Math.hypot(w.at.x - state.px, w.at.z - state.pz) < 4.6);

  const eye = new THREE.Vector3();
  function update(dt, now) {
    for (const w of rooms) {
      const { room, man } = w, d = Math.hypot(w.at.x - state.px, w.at.z - state.pz);
      if (!man) continue;
      man.root.visible = state.floor === room.floor && !near;      // 凳子空了
      if (state.floor !== room.floor || d > 9) continue;
      const here = ear(w.at.x, w.at.y, w.at.z);
      if (w.t < 0) {
        // 一直在写，停一下，再写
        w.scratch -= dt;
        if (w.scratch <= 0 && d < 6.5) {
          audio.playPenScribble({ gain: .5, rate: .84 + Math.random() * .1, filterFreq: 2600, pos: here, wet: .3 });
          w.scratch = 1 + Math.random() * .5 + (Math.random() < .2 ? 1.2 : 0);
        }
        if (room.targetDoorAngle > w.from + .1) { w.t = 0; WW.bus?.emit?.('tower:writer', { code: room.code }); }
      } else if (w.snap < 0) {
        // 停住半张侧脸，等玩家看着他、离得也不远，再来最后一下
        if (w.t < HOLD || (visible(w) && d < 4.6)) w.t += dt;
        // 停笔那一会儿把近脸先画一遍，这一帧马上又被楼道盖掉：贴图和着色器都进了显卡，到时候不卡
        if (!w.warm) { w.warm = true; close.pose(w.face, now, 0); close.draw(); }
        const step = [1.5, 3.3, 5.2].filter(k => k <= w.t).length;
        if (step > w.last) { w.last = step; audio.playSample('ib_frame_grip_creak', { gain: .3 + step * .12, rate: .62 + step * .05, maxDur: 1.3, pos: here, wet: .25 }); }
        if (w.t > HOLD + .9) {
          w.snap = 0;
          light(man.head(), FACE);
          audio.playSample('paper_taut_snap_kick', { gain: 1, rate: .8, wet: .1 });
          near = { w, t: 0, shriek: audio.playSample('scream_hit', { gain: .95, wet: .12 }) };
          onSnap(w);
        }
      } else w.snap += dt;
      eye.set(state.px, state.py + 1.6, state.pz);
      WW.action.frame('writer', id, () => man.update(now, w.t, w.snap, eye));
    }
  }
  // 脸顶在眼前。卡住一帧最多算 0.1 秒，别让卡顿把脸吃掉
  function lunge(dt, now) {
    if (near.t < FACE && near.t + Math.min(dt, .1) >= FACE) near.shriek?.src.stop();
    close.pose(near.w.face, now, near.t);
    near.t += Math.min(dt, .1);
    if (near.t > FACE + BLACK) near = null;
  }
  const leave = () => { near = null; };

  return { place, update, turning, lunge, leave,
    get near() { return !near ? '' : near.t <= FACE ? 'face' : 'black'; }, drawNear: () => close.draw(),
    clear() { rooms.length = 0; WW.action.endTrack('writer'); }, rooms };
}
