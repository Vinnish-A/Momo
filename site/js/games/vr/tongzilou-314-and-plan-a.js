import { DANCES, driveCarousel, LEAD_IN } from '/motions/motions/dance/index.js';
import { Body } from '/motions/motions/dance/body.js';
import { GRIPS } from '/motions/stage/rig.js';
import { loadDancer } from '/motions/motions/dance/dancer.js';
import { drivePenguin, PENGUINS } from '/motions/motions/penguin/index.js';
import { BEAT, CUES, driveEntrance, entranceFloor, entranceId } from '/motions/motions/carousel-entrance.js';
// ============================================================================
// MOMO PR #20 — `0314` ALWAYS-OPEN LUXURY SAFE ROOM (3D MOMO DANCE CAROUSEL
// + MULTI-GENRE LONG TRACKS + DARK-DECEPTION ANTI-CAMPING DIRECTOR)
// ============================================================================

function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

// ============================================================================
// 1. EXACT PR #20 `0314` UNINTERRUPTED MECHANICAL DANCE CAROUSEL CATALOG
//    Order:
//      1) `september`: M85 -> M86..M90
//      2) `hiphop`   : M73..M76 -> M71 -> M77
//      3) `waltz`    : M78..M84
//      4) `spring`   : M91..M108 -> penguins
// ============================================================================
// 模型地址只从 character-model.js 取（docs/architecture-env-action-momo.md §5），不要在这里再写路径
import { MOMO_MODEL_URL } from '../../character-model.js';
import { SONGS, jukebox, phraseEnd, secondsAt } from './tongzilou-314-songs.js';

// song 是这支舞放哪首歌（tongzilou-314-songs.js），挨着的几支同一首就一直放下去。
// 一支舞至少完整跳一遍，跳到下一个乐句结尾（约八秒）。
// 314 的门一直敞着，一直推到墙边：站在门口往里看，门板不挡她
export const SAFE314_DOOR = 1.9;

export const SAFE314_DANCE_CAROUSEL = [
  // --- 《September》 ---
  { code: 'M85', id: 'dorm_hoodie_happy_dance', zh: 'M85 宿舍开心舞', song: 'september' },
  { code: 'M86', id: 'diamond_step', zh: 'M86 新宝岛 · 复古菱形步', song: 'september' },
  { code: 'M87', id: 'mengnan_c_debut', zh: 'M87 新宝岛 · 猛男C位甩肚', song: 'september' },
  { code: 'M88', id: 'xianren_baboon', zh: 'M88 新宝岛 · 仙人指路与狒狒挠头', song: 'september' },
  { code: 'M89', id: 'qinwang_tornado', zh: 'M89 新宝岛 · 秦王扫六合与龙卷风', song: 'september' },
  { code: 'M90', id: 'grand_medley', zh: 'M90 新宝岛 · 王牌大串烧比心', song: 'september' },

  // --- 街舞 ---
  { code: 'M73', id: 'street_toprock_sixstep', zh: 'M73 街舞摇滚步接六步', song: 'hiphop' },
  { code: 'M74', id: 'street_locking_point', zh: 'M74 街舞 Locking 绕腕锁肩指镜头', song: 'hiphop' },
  { code: 'M75', id: 'street_waacking_vogue', zh: 'M75 街舞 Waacking 轮臂接 Vogue 画框', song: 'hiphop' },
  { code: 'M76', id: 'street_dab_groove', zh: 'M76 街舞律动接经典 Dab 定格', song: 'hiphop' },
  { code: 'M71', id: 'street_thomas_groove', zh: 'M71 托马斯大回旋', song: 'hiphop' },
  { code: 'M77', id: 'kpop_body_wave', zh: 'M77 韩舞 Body Wave', song: 'hiphop' },

  // --- 《第二圆舞曲》 ---
  { code: 'M78', id: 'ballet_swan_pirouette', zh: 'M78 芭蕾天鹅臂转圈', song: 'waltz' },
  { code: 'M79', id: 'tango_head_snap', zh: 'M79 探戈甩头', song: 'waltz' },
  { code: 'M80', id: 'xinjiang_neck_slide', zh: 'M80 新疆舞移颈', song: 'waltz' },
  { code: 'M81', id: 'dunhuang_pipa', zh: 'M81 敦煌反弹琵琶', song: 'waltz' },
  { code: 'M82', id: 'social_shake_laser_rain', zh: 'M82 社会摇 · 激光雨高频卡点', song: 'waltz' },
  { code: 'M83', id: 'jile_jingtu_butterfly', zh: 'M83 极乐净土 · 蝴蝶步翻腕舞', song: 'waltz' },
  { code: 'M84', id: 'zombie_thriller_dance', zh: 'M84 Thriller · 迈克尔僵尸舞', song: 'waltz' },

  // --- 《春节序曲》 ---
  { code: 'M91',  id: 'fn_default_dance', zh: 'M91 堡垒之夜 · 默认舞 Dance Moves', song: 'spring' },
  { code: 'M92',  id: 'fn_floss', zh: 'M92 堡垒之夜 · 牙线舞 Floss', song: 'spring' },
  { code: 'M93',  id: 'fn_orange_justice', zh: 'M93 堡垒之夜 · 橙色正义 Orange Justice', song: 'spring' },
  { code: 'M94',  id: 'fn_take_the_l', zh: 'M94 堡垒之夜 · 嘲讽 L 舞 Take the L', song: 'spring' },
  { code: 'M95',  id: 'fn_get_griddy', zh: 'M95 堡垒之夜 · 眼镜步 Get Griddy', song: 'spring' },
  { code: 'M96',  id: 'fn_hype_shoot', zh: 'M96 堡垒之夜 · 锤手跳 Hype Shoot', song: 'spring' },
  { code: 'M97',  id: 'fn_best_mates', zh: 'M97 堡垒之夜 · 好哥们彩虹摆 Best Mates', song: 'spring' },
  { code: 'M98',  id: 'fn_fresh_carlton', zh: 'M98 堡垒之夜 · 卡尔顿摇摆 Fresh', song: 'spring' },
  { code: 'M99',  id: 'fn_billy_bounce', zh: 'M99 堡垒之夜 · 比利弹跳步 Billy Bounce', song: 'spring' },
  { code: 'M100', id: 'fn_boogie_down', zh: 'M100 堡垒之夜 · 复古迪斯科 Boogie Down', song: 'spring' },
  { code: 'M101', id: 'fn_ride_the_pony', zh: 'M101 堡垒之夜 · 骑小马套马索 Ride the Pony', song: 'spring' },
  { code: 'M102', id: 'fn_crowning_achievement', zh: 'M102 堡垒之夜 · 亮胜利皇冠', song: 'spring' },
  { code: 'M103', id: 'fn_laugh_it_up', zh: 'M103 堡垒之夜 · 捧腹大笑 Laugh It Up', song: 'spring' },
  { code: 'M104', id: 'fn_t_pose', zh: 'M104 堡垒之夜 · 统治级 T-Pose', song: 'spring' },
  { code: 'M105', id: 'fn_infinite_dab', zh: 'M105 堡垒之夜 · 无限连环 Dab', song: 'spring' },
  { code: 'M106', id: 'fn_make_it_rain', zh: 'M106 堡垒之夜 · 撒钞票 Make It Rain', song: 'spring' },
  { code: 'M107', id: 'fn_slow_clap_salute', zh: 'M107 堡垒之夜 · 慢鼓掌接敬礼', song: 'spring' },
  { code: 'M108', id: 'fn_waterworks_jubilation', zh: 'M108 堡垒之夜 · 假哭秒变狂喜欢呼', song: 'spring' }
].map((d) => ({ ...d, bpm: SONGS[d.song].bpm }));
// 37 支跳完接着演这一组，飞踢收尾。不是舞，不算进 37 支
const AFTER = Object.values(PENGUINS), KICK = AFTER.at(-1), DARK = 1.6;

// ============================================================================
// 2. 台上的她。真模型是 Motions 的 dance/dancer.js；没加载好以前先用内嵌的旧模型，同一套舞谱
// ============================================================================
function builtInDancer(THREE, inst, faceYaw) {
  const bone = (name) => inst.bones[inst.boneIndexByName[name]];
  const at = (name) => inst.modelPivot.worldToLocal(bone(name).getWorldPosition(new THREE.Vector3()));
  inst.root.updateMatrixWorld(true);
  inst.modelPivot.rotation.y = faceYaw;
  // 内嵌的模型没有脚趾骨，前脚掌按脚踝往前十二厘米算
  const toes = (foot) => at(foot).setY(0.02).add(new THREE.Vector3(0, 0, 0.12));
  const body = new Body((b) => (bone(b) ? at(b) : toes('foot' + b.slice(-1))), (bones, hips) => {
    bone('hips').position.copy(hips);
    const e = new THREE.Euler();
    for (const b in bones) if (bone(b)) { e.setFromQuaternion(bones[b], 'XYZ'); inst.setBoneCharEuler(b, e.x, e.y, e.z); }
  });
  function grip(side, { th, op, f }) {
    const s = side === 'L' ? -1 : 1, set = (name, x, y, z) => inst.setBoneCharEuler(name + side, x, y, z);
    set('thumb1', 0, -s * op, s * th[0] * 0.65);
    set('thumb2', 0, -s * th[1] * 0.7, 0);
    set('index1', 0, 0, s * f[0][0]); set('index2', 0, 0, s * f[0][1]);
    set('mid1', 0, 0, s * f[1][0]); set('mid2', 0, 0, s * f[1][1]);
    set('ring1', 0, 0, s * f[2][0]); set('little1', 0, 0, s * f[3][0]);
  }
  return {
    root: inst.root,
    still() {},
    carry: () => body.carry(),
    show(p, dt, mix) {
      const g = body.pose(p, mix);
      for (const side of ['L', 'R']) grip(side, GRIPS[Object.entries(g.hands[side].grips).sort((a, b) => b[1] - a[1])[0][0]]);
      inst.setFacialHorrorMorph(clamp01(p.smile) * 0.45, 0);
      inst.root.updateMatrixWorld(true);
    }
  };
}

// ============================================================================
// 3. `0314` ALWAYS-OPEN LUXURY SAFE ROOM SYSTEM
// ============================================================================
export function createLuxurySafeRoom314System(THREE, opts) {
  const {
    roomRec,
    safeRoomGroup,
    safeWarmLight,
    roomDepth,        // 屋里有多深（米）
    corridorGroup3F,
    instantiateBuiltInMomo,
    audio,
    camera,
    floorMat,
    slabMat,
    entries,          // 这一局已经进来过几次；0 就是还没登过场
    onEnterThreshold, // 每次跨进门槛
    onShow,           // 登场炸开的那一帧
    onWatched,        // 他从头到尾看完一支舞，给编号
    finished, onLeave, saveEntries
  } = opts;

  // 登场以前屋里只有普通的灯：舞台的东西都藏着，灯的亮度是 0（不摘灯，免得炸开那一帧重编着色器）
  // 她站在屋子最里面、书桌跟前：玩家在门口平视，从头到脚都看得见
  const DANCER_X = 0.18, DANCER_Z = 3.0, DANCER_FACE_YAW = Math.PI;
  const matte = floorMat.clone(); matte.roughness = 1; matte.metalness = 0;   // 台灯不在她脚边照出一个亮点
  const floor = entranceFloor(THREE, { floor: matte, slab: slabMat, size: [3.4, roomDepth], near: 0.05, tile: [3.4, 3.5], hole: [DANCER_X, DANCER_Z] });
  floor.root.position.y = 0.004;
  safeRoomGroup.add(floor.root);

  const H = 2.74;
  // Room `0314` is on the `even` side (`z = +1.55`, interior extends toward `+Z`, doorway faces `-Z` into 3F corridor!)
  // Permanently wide open
  roomRec.doorAngle = SAFE314_DOOR;
  roomRec.targetDoorAngle = SAFE314_DOOR;
  roomRec.doorPivot.rotation.y = SAFE314_DOOR;
  roomRec.isPermanentlyOpenSafe314 = true;

  // 1) Visible Warm + Stage Light Spill Cone casting out from open `0314` doorway into the dark 3F corridor!
  const doorwaySpillSpot = new THREE.SpotLight(0xffcf86, 11.5, 9.8, Math.PI * 0.38, 0.68, 1.35);
  doorwaySpillSpot.position.set(0.0, 2.28, 1.15);
  doorwaySpillSpot.target.position.set(0.0, 0.0, -2.35);
  safeRoomGroup.add(doorwaySpillSpot, doorwaySpillSpot.target);

  // Volumetric-style doorway light spill cone & warm floor glow pool in 3F corridor right outside `0314`
  const spillConeCanvas = document.createElement('canvas');
  spillConeCanvas.width = 128; spillConeCanvas.height = 256;
  const scCtx = spillConeCanvas.getContext('2d');
  const scGrad = scCtx.createLinearGradient(0, 0, 0, 256);
  scGrad.addColorStop(0.0, 'rgba(255, 214, 148, 0.30)');
  scGrad.addColorStop(0.55, 'rgba(255, 176, 126, 0.13)');
  scGrad.addColorStop(1.0, 'rgba(255, 160, 120, 0.0)');
  scCtx.fillStyle = scGrad;
  scCtx.fillRect(0, 0, 128, 256);
  const spillConeTex = new THREE.CanvasTexture(spillConeCanvas);
  if ('colorSpace' in spillConeTex && THREE.SRGBColorSpace) spillConeTex.colorSpace = THREE.SRGBColorSpace;

  const spillConeMat = new THREE.MeshBasicMaterial({
    map: spillConeTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const corridorSpillBeam = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.35, 20, 1, true), spillConeMat);
  corridorSpillBeam.position.set(0.0, 1.15, -0.45);
  corridorSpillBeam.rotation.x = -Math.PI * 0.34;
  safeRoomGroup.add(corridorSpillBeam);

  // Floor light pool outside 0314 in 3F corridor so player spots 0314 from 30m away down the dark hall!
  const poolCv = document.createElement('canvas');
  poolCv.width = 256; poolCv.height = 256;
  const pCtx = poolCv.getContext('2d');
  const pRg = pCtx.createRadialGradient(128, 128, 6, 128, 128, 122);
  pRg.addColorStop(0.0, 'rgba(255, 208, 136, 0.56)');
  pRg.addColorStop(0.50, 'rgba(244, 152, 118, 0.22)');
  pRg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  pCtx.fillStyle = pRg;
  pCtx.fillRect(0, 0, 256, 256);
  const poolTex = new THREE.CanvasTexture(poolCv);
  if ('colorSpace' in poolTex && THREE.SRGBColorSpace) poolTex.colorSpace = THREE.SRGBColorSpace;
  const corridorPoolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const corridorPoolMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.65), corridorPoolMat);
  corridorPoolMesh.rotation.x = -Math.PI / 2;
  corridorPoolMesh.position.set(roomRec.x, (roomRec.floor - 1) * 3.20 + 0.011, 0.24);
  if (corridorGroup3F) corridorGroup3F.add(corridorPoolMesh);

  // 2) Luxury Stage Truss, Multi-Color Stage Spotlights, Volumetric Stage Cones & Dance Floor Ring inside `0314`!
  const stageRigGroup = new THREE.Group();
  safeRoomGroup.add(stageRigGroup);

  const trussMat = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.35, metalness: 0.84 });
  const trussBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.35, 12), trussMat);
  trussBar.rotation.z = Math.PI / 2;
  trussBar.position.set(DANCER_X + 0.1, H - 0.14, DANCER_Z - 0.86);
  stageRigGroup.add(trussBar);

  const stageFloorCv = document.createElement('canvas');
  stageFloorCv.width = 512; stageFloorCv.height = 512;
  const sfCtx = stageFloorCv.getContext('2d');
  const sfRg = sfCtx.createRadialGradient(256, 256, 18, 256, 256, 244);
  sfRg.addColorStop(0.0, 'rgba(255, 232, 178, 0.42)');
  sfRg.addColorStop(0.52, 'rgba(232, 118, 198, 0.24)');
  sfRg.addColorStop(0.82, 'rgba(88, 204, 255, 0.22)');
  sfRg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  sfCtx.fillStyle = sfRg;
  sfCtx.fillRect(0, 0, 512, 512);
  sfCtx.strokeStyle = 'rgba(255, 224, 156, 0.55)';
  sfCtx.lineWidth = 5;
  sfCtx.beginPath(); sfCtx.arc(256, 256, 196, 0, Math.PI * 2); sfCtx.stroke();
  const stageFloorTex = new THREE.CanvasTexture(stageFloorCv);
  if ('colorSpace' in stageFloorTex && THREE.SRGBColorSpace) stageFloorTex.colorSpace = THREE.SRGBColorSpace;
  const stageFloorMat = new THREE.MeshBasicMaterial({
    map: stageFloorTex,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const stageFloorDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 1.78), stageFloorMat);
  stageFloorDisc.rotation.x = -Math.PI / 2;
  stageFloorDisc.position.set(DANCER_X, 0.012, DANCER_Z);
  stageRigGroup.add(stageFloorDisc);

  // Retro stage boombox on 0314 desk playing the multi-genre dance loops
  const boomBox = new THREE.Group();
  boomBox.position.set(0.18, 0.835, DANCER_Z + 0.76);
  const bbBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.14, 0.11),
    new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.42, metalness: 0.55 })
  );
  const spkMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.65, metalness: 0.35 });
  const spkL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.116, 16), spkMat);
  spkL.rotation.x = Math.PI / 2; spkL.position.x = -0.095;
  const spkR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.116, 16), spkMat);
  spkR.rotation.x = Math.PI / 2; spkR.position.x = +0.095;
  const bbLedMat = new THREE.MeshBasicMaterial({ color: 0x52f2c8 });
  const bbLed = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.026), bbLedMat);
  bbLed.rotation.y = Math.PI;
  bbLed.position.set(0, 0.025, -0.056);
  boomBox.add(bbBody, spkL, spkR, bbLed);
  stageRigGroup.add(boomBox);

  // 3 Overhead Stage Fixtures: Center Warm Gold Key Spot + Left Magenta Rim + Right Electric Cyan Wash
  const stageTargetPos = new THREE.Vector3(DANCER_X, 0.85, DANCER_Z);
  const fixtures = [
    { x: DANCER_X + 0.86, z: DANCER_Z - 0.95, col: 0xffe0a6, baseInt: 5.5, showInt: 14.5 },
    { x: DANCER_X - 0.72, z: DANCER_Z - 0.72, col: 0xff5ca8, baseInt: 1.4, showInt: 9.2 },
    { x: DANCER_X + 0.98, z: DANCER_Z - 0.72, col: 0x4ad8ff, baseInt: 1.4, showInt: 9.2 }
  ].map((cfg) => {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 0.14, 12), trussMat);
    can.position.set(cfg.x, H - 0.20, cfg.z);
    can.lookAt(stageTargetPos);
    const lensMat = new THREE.MeshBasicMaterial({ color: cfg.col });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12), lensMat);
    lens.position.set(cfg.x, H - 0.25, cfg.z + 0.03);
    lens.lookAt(stageTargetPos);

    const spot = new THREE.SpotLight(cfg.col, cfg.baseInt, 5.8, Math.PI * 0.30, 0.62, 1.35);
    spot.position.set(cfg.x, H - 0.22, cfg.z);
    spot.target.position.copy(stageTargetPos);

    const beamMat = new THREE.MeshBasicMaterial({
      map: spillConeTex,
      color: cfg.col,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.72, 2.35, 18, 1, true), beamMat);
    beam.position.set((cfg.x + stageTargetPos.x) * 0.5, 1.44, DANCER_Z + 0.8);   // 光柱在她背后，不从她身上切过去
    beam.rotation.z = (cfg.x - stageTargetPos.x) * 0.34;
    beam.rotation.x = 0.25;

    stageRigGroup.add(can, lens, spot, spot.target, beam);
    return { cfg, spot, lensMat, beamMat, meshes: [can, lens, beam] };
  });

  // 正面那盏追光投影子：她脚下的影子跟着动作走
  const key = fixtures[0].spot;
  key.angle = Math.PI * 0.22;
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.4; key.shadow.camera.far = 6;
  key.shadow.bias = -0.002; key.shadow.radius = 3;

  // Backlight halo fill behind Momo dancer so her silhouette & hair gleam richly on camera!
  const dancerRimFill = new THREE.PointLight(0xffb8e0, 2.2, 4.2, 1.45);
  dancerRimFill.position.set(DANCER_X, 1.68, DANCER_Z + 0.5);
  stageRigGroup.add(dancerRimFill);

  // 3) Instantiate 3D Momo Dancer Rig (`momo-aloof.vrm` facing `-Z` toward open doorway, `yaw = Math.PI`)
  const UNSEEN_Y = -60;   // 登场以前她在楼外很深的地方：照样送进显卡，出来时不卡
  const builtInInst = instantiateBuiltInMomo();
  builtInInst.root.position.set(DANCER_X, UNSEEN_Y, DANCER_Z);
  safeRoomGroup.add(builtInInst.root);

  let activeAdapter = builtInDancer(THREE, builtInInst, DANCER_FACE_YAW);

  // 真模型：和直播间同一个 Rig，材质、描边、头发、手指都一样
  loadDancer(MOMO_MODEL_URL).then((stage) => {
    stage.root.position.set(DANCER_X, UNSEEN_Y, DANCER_Z);
    stage.root.rotation.y = DANCER_FACE_YAW;
    safeRoomGroup.add(stage.root);
    builtInInst.root.visible = false;
    activeAdapter = stage;
    activeAdapter.still();
    if (finished) stage.root.visible = false;
    else pose();
  }).catch((err) => console.error(`[314] 她的模型 ${MOMO_MODEL_URL} 没加载成，现在台上是内嵌的旧模型`, err));

  const showMeshes = [corridorSpillBeam, trussBar, stageFloorDisc, boomBox, ...fixtures.flatMap((f) => f.meshes)];
  showMeshes.forEach((m) => { m.visible = entries > 0; });

  // 4) Runtime Carousel & Luxury Show State
  const rt = {
    carouselIndex: 0,
    itemElapsed: 0.0,
    totalDanceTime: 0.0,
    after: -1,        // 舞跳完以后演到凑企鹅第几个，-1 是在跳舞
    afterT: 0,
    turned: 0,        // 要踹的时候他背对着，等了几秒
    dark: 0,          // 踹黑以后还要黑几秒
    inSafeRoom: false,
    show: finished ? 'out' : entries ? 'dance' : 'empty',   // empty 空屋 → enter 登场 → dance
    showT: 0,         // 登场走到第几秒（按拍子算）
    held: 0,          // 他没在看，她多盯了几拍
    from: 0,          // 这支舞从第几拍跳到第几拍
    to: 0,
    insideFor: 0,
    stillFor: 0,
    activeTrack: null,
    watched: false,   // 这支舞从头到现在他一直在屋里
    entryCount: entries
  };

  const box = jukebox(audio);
  const songOf = (i) => SAFE314_DANCE_CAROUSEL[i].song;
  // 给动作用的拍子。beat 是整首歌的第几拍（小数，0 是第一个小节的第一拍，换舞不清零）；
  // phase 是这一拍走了多少（0–1）；barIndex 是第几小节，inBar 是小节里的第几拍（小数），bar 是几拍一小节；
  // from、to 是这支舞的起止拍，to 落在乐句结尾；seconds、length 是这支舞跳了几秒、一共几秒
  function music(beat = box.beat) {
    const { song, name } = box, start = secondsAt(song, rt.from);
    const length = secondsAt(song, rt.to) - start, whole = Math.floor(beat), barIndex = Math.floor(beat / song.bar);
    return {
      song: name, bpm: song.bpm, bar: song.bar, beat, phase: beat - whole, barIndex, inBar: beat - barIndex * song.bar,
      from: rt.from, to: rt.to, seconds: secondsAt(song, beat) - start, length
    };
  }
  const SHORTEST = 5.5;   // 离句尾不到这么久，就跳到再下一个句尾
  function startDance(from) {
    rt.from = from;
    rt.to = phraseEnd(box.song, from, SHORTEST * box.song.bpm / 60);
    rt.itemElapsed = 0;
    rt.watched = rt.inSafeRoom;
  }
  function playSongOf(i) {
    const changed = box.name !== songOf(i);
    box.play(songOf(i));
    rt.activeTrack = box.key;
    return changed;
  }
  if (entries && !finished) { playSongOf(0); startDance(box.song.start); }

  // 该演哪一支：这一支快完了，就先往下一支的第一拍上接
  function onStage() {
    const i = rt.carouselIndex, now = music();
    if (rt.show === 'enter') {
      const from = Math.round(CUES.dance / BEAT) + rt.held;
      return now.beat > from - LEAD_IN ? [i, { ...now, from }] : null;
    }
    const next = (i + 1) % SAFE314_DANCE_CAROUSEL.length;
    if (songOf(next) !== box.name) return [i, { ...now, end: rt.to }];   // 要换歌：停在收尾的姿势上，等新歌响
    return now.beat > rt.to - LEAD_IN ? [next, { ...now, from: rt.to }] : [i, now];
  }
  function pose(dt = 0) {
    const act = rt.show === 'empty' ? null : onStage();
    if (rt.show === 'enter' && !act) {
      WW.action.frame('314', entranceId, () => driveEntrance(activeAdapter, floor, rt.showT, dt));
      activeAdapter.playing = entranceId;
      return;
    }
    activeAdapter.root.position.y = rt.show === 'empty' ? UNSEEN_Y : 0;
    if (!act) return;
    if (rt.show === 'enter') floor.pose(rt.showT);
    const item = SAFE314_DANCE_CAROUSEL[act[0]];
    WW.action.frame('314', item.id, () => driveCarousel(activeAdapter, item, act[1], dt));
  }
  if (entries) floor.pose(Infinity);
  if (!finished) pose();

  function syncAudioMix(playerState, computeStereoPanTo) {
    if (!rt.activeTrack) return;
    if (rt.inSafeRoom) {
      // Inside 0314: duck chase noise, bring up the song full-range
      audio.setLoopGain('fluorescent_flicker_loop', 0.0, 0, 0.15);
      audio.setLoopGain('pen_scribble_frantic', 0.0, 0, 0.15);
      audio.setLoopGain('rain_behind_door_loop', 0.0, 0, 0.15);
      // 登场放到最响，开跳以后慢慢收回来
      const entering = rt.show === 'enter';
      box.mix(entering ? 1.0 : 0.8, 0, entering ? 0.02 : rt.totalDanceTime < 3 ? 2.5 : 0.5, false);
      return;
    }
    // Outside 0314: the same song leaks into the 3F corridor, attenuated by distance!
    const effDist = Math.hypot(roomRec.x - playerState.px, roomRec.z - playerState.pz) + Math.abs(playerState.floor - 3) * 14.0;
    const heard = playerState.zone !== 'target_room' && effDist < 26.0;
    box.mix(heard ? Math.pow(1.0 - effDist / 26.0, 1.55) : 0, heard ? computeStereoPanTo(roomRec.x, roomRec.z) : 0, 0.25, true);
  }

  function updateSafeRoom314(dt, nowSec, playerState, computeStereoPanTo) {
    // Keep 0314 door permanently wide open
    roomRec.doorAngle = SAFE314_DOOR;
    roomRec.targetDoorAngle = SAFE314_DOOR;
    roomRec.doorPivot.rotation.y = SAFE314_DOOR;

    if (rt.show === 'out') { lightsOff(); return; }
    box.tick();
    if (activeAdapter.eye) camera.getWorldPosition(activeAdapter.eye);
    const nowInside = (playerState.zone === 'easter_0314');
    if (nowInside && !rt.inSafeRoom) {
      rt.inSafeRoom = true;
      rt.insideFor = rt.stillFor = 0;
      audio.init();
      onEnterThreshold(rt.show === 'empty');
      if (rt.show !== 'empty') audio.setSafeRoomShelter(true);
      if (rt.show === 'dance') saveEntries(rt.entryCount += 1);
    } else if (!nowInside && rt.inSafeRoom) {
      rt.inSafeRoom = rt.watched = false;
      audio.setSafeRoomShelter(false);
      onLeave();
    }

    if (rt.show === 'dance' || rt.show === 'sink') {
      const h = hole();
      const yaw = Math.atan2(playerState.px - h.x, playerState.pz - h.z);
      activeAdapter.root.rotation.y = yaw - (activeAdapter.rig ? 0 : DANCER_FACE_YAW);
    }
    if (rt.show === 'empty') {
      if (nowInside) {
        rt.insideFor += dt;
        rt.stillFor = playerState.measuredSpeed < 0.2 ? rt.stillFor + dt : 0;
        const stood = rt.stillFor > 0.22 || rt.insideFor > 1.15;
        if (stood && box.ready(songOf(0))) begin();
      }
    } else if (rt.show === 'enter') entrance(playerState, dt);
    else if (rt.show === 'hit') {
      rt.dark -= dt;
      if (!nowInside || rt.dark <= 0) farewell();
    } else if (rt.show === 'sink') sink(dt);
    else if (rt.show === 'flicker') {
      rt.showT += dt;
      if (rt.showT >= 1.55) {
        rt.show = 'out';
        saveEntries(rt.entryCount, true);
        if (rt.inSafeRoom) {
          rt.inSafeRoom = false;
          audio.setSafeRoomShelter(false);
          onLeave();
        }
        const dist = Math.hypot(playerState.px - roomRec.x, playerState.pz - roomRec.z, playerState.py - roomRec.y);
        audio.playSample('kick_shriek', { gain: 1 / (1 + dist * .09), pan: computeStereoPanTo(roomRec.x, roomRec.z - .7), wet: .55 });
      }
    } else if (rt.after >= 0) penguin(dt, playerState);
    else dance(dt);
    if (nowInside && activeAdapter.root.visible && rt.show !== 'empty') keepClear(dt, playerState);

    lightRoom(nowSec);
    syncAudioMix(playerState, computeStereoPanTo);
  }

  const hit = (gain, rate) => audio.playSample(audio.pickVariant('door_pound_metal', 6), { gain, rate, wet: 0.5 });
  function begin() {
    rt.show = 'enter';
    rt.showT = 0;
    playSongOf(0);
    showMeshes.forEach((m) => { m.visible = true; });
    audio.playSample('safe314_spotlight_stinger', { gain: 1.0, wet: 0.28 });
    audio.playSample('iron_door_slam_2', { gain: 0.9, rate: 1.25, wet: 0.3 });
    audio.setSafeRoomShelter(true);
    onShow();
    saveEntries(rt.entryCount = 1);
    pose();
    activeAdapter.still();
  }

  // 登场跟着曲子的拍子走。他背对着屋子中间，她就露着头盯着他，两拍两拍地等，等他转过来（最多六拍）
  function entrance(player, dt) {
    let prev = rt.showT;
    rt.showT = (box.beat - rt.held) * BEAT;
    if (prev < CUES.duck && rt.showT >= CUES.duck && rt.inSafeRoom && facing(player) > 1 && rt.held < 6) {
      rt.held += 2;
      rt.showT -= 2 * BEAT;
      prev = rt.showT;
    }
    const cue = (name) => prev < CUES[name] && rt.showT >= CUES[name];
    const heard = rt.inSafeRoom ? 1 : 0.3;
    if (cue('leap')) audio.playSample('iron_door_slam_1', { gain: 1.0 * heard, rate: 1.1, wet: 0.35 });
    if (cue('shut')) audio.playSample('iron_door_slam_2', { gain: 0.8 * heard, rate: 1.4, wet: 0.2 });
    if (cue('land')) hit(1.0 * heard, 0.5);
    if (rt.showT >= CUES.dance) {
      WW.action.endTrack('314');
      floor.pose(Infinity);
      rt.show = 'dance';
      startDance(Math.round(CUES.dance / BEAT) + rt.held);
      dance(dt);
      return;
    }
    pose(dt);
    if (!rt.inSafeRoom) return;
    aim(dt, player);
    // 地板掀开、她落地那一下，脚底下跟着震
    const age = rt.showT - lastHit();
    const shake = 0.045 * Math.exp(-age * 8) * Math.sin(age * 62);
    camera.position.y += shake;
    camera.rotation.z += shake * 0.35;
    camera.updateMatrixWorld(true);
  }
  const lastHit = () => [CUES.land, CUES.leap, CUES.pop].find((c) => rt.showT >= c);

  // 玩家朝向和屋子正中差多少（弧度）
  const hole = () => ({ x: roomRec.x + DANCER_X, z: roomRec.z + DANCER_Z });
  function toHole(player) {
    const h = hole(), want = Math.atan2(player.px - h.x, player.pz - h.z);
    return Math.atan2(Math.sin(want - player.yaw), Math.cos(want - player.yaw));
  }
  const facing = (player) => Math.abs(toHole(player)) + player.lookBackBlend * Math.PI;
  // 地板一响，视线被带过去：先低头看洞口，她蹿起来再跟着抬头。鼠标照样能把头拧开
  function aim(dt, player) {
    if (rt.showT > CUES.land || facing(player) > 1.2) return;
    // 竖屏右下角的手会挡住她的脚：让她偏左、偏上一点
    const tall = camera.aspect < 1, h = hole(), up = rt.showT < CUES.leap ? 0.35 : Math.min(tall ? 0.8 : 1.3, 0.35 + (rt.showT - CUES.leap) * 4);
    const pitch = Math.atan2(up - 1.66, Math.hypot(player.px - h.x, player.pz - h.z));
    player.pitch += (Math.max(-0.75, pitch) - player.pitch) * Math.min(1, dt * 8);
    player.yaw += (toHole(player) - (tall ? 0.055 : 0)) * Math.min(1, dt * 5);
  }
  // 他要是正站在屋子中间，地板把他顶到门那边；跳舞时也不能从她身上穿过去
  function keepClear(dt, player) {
    const h = hole(), dx = player.px - h.x, dz = player.pz - h.z, gap = Math.hypot(dx, dz);
    const room = rt.show === 'enter' ? 2.75 : 0.55;
    if (gap >= room) return;
    const go = Math.min(room - gap, dt * 4), nx = dx, nz = dz - (rt.show === 'enter' ? 0.7 : 0.05), n = Math.hypot(nx, nz) || 1;
    player.px += (nx / n) * go;
    player.pz += (nz / n) * go;
  }

  function dance(dt) {
    // Advance uninterrupted mechanical dance carousel
    rt.totalDanceTime += dt;
    while (box.beat >= rt.to) {
      WW.action.endTrack('314');
      if (rt.watched) onWatched(SAFE314_DANCE_CAROUSEL[rt.carouselIndex].code);
      if (rt.carouselIndex === SAFE314_DANCE_CAROUSEL.length - 1 && activeAdapter.rig) { startAfter(0); return; }
      rt.carouselIndex = (rt.carouselIndex + 1) % SAFE314_DANCE_CAROUSEL.length;
      startDance(playSongOf(rt.carouselIndex) ? box.song.start : rt.to);
    }
    rt.itemElapsed = music().seconds;
    pose(dt);
  }

  // ---- 凑企鹅：一个接一个，最后一脚踹在他脸上。不伤人，也不把他踢出去
  const black = document.createElement('div');
  black.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;display:none';
  document.body.appendChild(black);
  function startAfter(i) {
    WW.action.endTrack('314');
    rt.after = i; rt.afterT = rt.turned = 0; rt.watched = false;
  }
  function penguin(dt, player) {
    let a = AFTER[rt.after];
    if (a === KICK) {
      if (!rt.inSafeRoom) { farewell(); return; }
      // 他背对着屋子中间：上一个动作停在盯人的那一下，等他转过来（最多六秒）
      if (!rt.afterT && facing(player) > 0.9 && rt.turned < 6) {
        rt.turned += dt;
        const last = AFTER[rt.after - 1];
        drivePenguin(activeAdapter, last.id, last.dur + rt.turned, dt);
        return;
      }
    }
    rt.afterT += dt;
    const { done } = WW.action.frame('314', a.id, () => drivePenguin(activeAdapter, a.id, rt.afterT, dt, (cue) => { if (a === KICK && cue === 'contact') kicked(); }));
    if (done && !(rt.dark > 0)) startAfter(rt.after + 1);
  }
  // 脚底贴上镜头的这一帧：巨响，全黑，歌也断
  function kicked() {
    rt.show = 'hit';
    box.stop(); rt.activeTrack = null;
    rt.dark = DARK;
    black.style.display = 'block';
    audio.playSample('iron_door_slam_1', { gain: 1.0, rate: 0.9, wet: 0.3 });
    hit(1.0, 0.55);
  }
  // 黑屏里回到台心，接左右摇摆结尾的挥手。人在屋外就直接挥别，不踢走廊里的镜头。
  const wave = PENGUINS.penguin_sway;
  function farewell() {
    WW.action.endTrack('314');
    black.style.display = 'none';
    if (rt.activeTrack) { box.stop(); rt.activeTrack = null; }
    rt.dark = 0;
    rt.show = 'sink';
    rt.showT = 0;
    activeAdapter.playing = null;
    sink(0);
    activeAdapter.still();
  }
  function sink(dt) {
    rt.showT += dt;
    const u = clamp01((rt.showT - .42) / 3.4);
    activeAdapter.root.position.y = -2.1 * u * u * (3 - 2 * u);
    const t = wave.cues.cheer + rt.showT * .61;
    WW.action.frame('314', wave.id, () => drivePenguin(activeAdapter, wave.id, t, dt));
    if (u === 1) {
      WW.action.endTrack('314');
      activeAdapter.root.visible = false;
      rt.show = 'flicker';
      rt.showT = 0;
    }
  }

  const glowing = [corridorPoolMesh, corridorSpillBeam, stageFloorDisc, ...fixtures.flatMap(f => f.meshes.slice(1))];
  function lightsOff() {
    for (const mesh of glowing) mesh.visible = false;
    safeWarmLight.intensity = doorwaySpillSpot.intensity = dancerRimFill.intensity = 0;
    for (const f of fixtures) f.spot.intensity = 0;
  }
  function lightRoom(nowSec) {
    if (rt.show === 'out') return lightsOff();
    if (rt.show === 'flicker') {
      const t = rt.showT;
      if (t < .09 || (t > .23 && t < .39) || (t > .46 && t < .51) || (t > .73 && t < 1.08)) return lightsOff();
      for (const mesh of glowing) mesh.visible = true;
    }
    // Beat-synced luxury stage spotlight show (vibrant multi-color beat wash inside 0314; warm+stage doorway beacon when outside!)
    const beatPulse = !rt.activeTrack ? 0 : 0.5 + 0.5 * Math.cos(box.beat * Math.PI * 2);
    const hueShift = nowSec * 0.42;

    const cMagenta = new THREE.Color().setHSL(0.88 + 0.06 * Math.sin(hueShift), 0.88, 0.60);
    const cCyan = new THREE.Color().setHSL(0.53 + 0.06 * Math.cos(hueShift * 0.8), 0.90, 0.58);
    const cGold = new THREE.Color(0xffe0a2);

    fixtures[0].spot.color.copy(cGold);
    fixtures[1].spot.color.copy(cMagenta);
    fixtures[1].lensMat.color.copy(cMagenta);
    fixtures[1].beamMat.color.copy(cMagenta);
    fixtures[2].spot.color.copy(cCyan);
    fixtures[2].lensMat.color.copy(cCyan);
    fixtures[2].beamMat.color.copy(cCyan);

    if (rt.show === 'empty') {
      safeWarmLight.intensity = 9;   // 没有舞台灯帮忙，台灯得把整间屋照亮
      fixtures.forEach((f) => { f.spot.intensity = 0; });
      dancerRimFill.intensity = 0;
      doorwaySpillSpot.intensity = 11.5;
    } else if (rt.show === 'enter') {
      // 每一下重击后面跟一串频闪；她只露个头盯着人的那几拍，只剩一束追光照着她
      const age = rt.showT - lastHit(), staring = rt.showT >= CUES.tilt && rt.showT < CUES.leap;
      const spread = rt.showT > CUES.shut - 0.24 && rt.showT < CUES.shut;   // 半空中张开的那一下也不灭
      const on = staring || spread || (age * 11.5) % 1 < 0.58;
      // 她出来以后收一点，蹿到灯跟前再收一点，不然衣服和头发全照白了
      const out = rt.showT >= CUES.leap, air = out && rt.showT < CUES.land;
      const open = rt.showT < CUES.shut;   // 地板掀着，地上的光圈没处落
      safeWarmLight.intensity = on ? 1.35 : 0.1;
      fixtures.forEach((f, i) => {
        f.spot.intensity = !on ? 0 : staring ? (i ? 0.8 : 13) : air ? (i ? 5 : 4) : out ? (i ? 11 : 10) : (i ? 26 : 30);
        f.beamMat.opacity = !on || (staring && i) ? 0 : 0.6;
      });
      stageFloorMat.opacity = on && !open ? 0.5 : 0;
      dancerRimFill.intensity = on ? (staring ? 1.5 : air ? 1.6 : out ? 3.5 : 7) : 0;
      doorwaySpillSpot.intensity = on ? 11.5 : 1.5;
      corridorPoolMat.opacity = on ? 0.85 : 0.2;
    } else if (rt.inSafeRoom) {
      if (safeWarmLight) safeWarmLight.intensity = 1.35;
      fixtures[0].spot.intensity = (12 + 3 * beatPulse);
      fixtures[1].spot.intensity = (2.2 + 2.6 * beatPulse);
      fixtures[2].spot.intensity = (2.2 + 2.6 * (1.0 - beatPulse));
      fixtures[0].beamMat.opacity = 0.36 + 0.10 * beatPulse;
      fixtures[1].beamMat.opacity = 0.34 + 0.16 * beatPulse;
      fixtures[2].beamMat.opacity = 0.34 + 0.16 * (1.0 - beatPulse);
      stageFloorMat.opacity = 0.34 + 0.12 * beatPulse;
      dancerRimFill.intensity = 2.2 + 0.9 * beatPulse;
      doorwaySpillSpot.intensity = 9.5;
    } else {
      if (safeWarmLight) safeWarmLight.intensity = 4.6;
      fixtures[0].spot.intensity = 7.8;
      fixtures[1].spot.intensity = 3.2 + 1.6 * beatPulse;
      fixtures[2].spot.intensity = 3.2 + 1.6 * (1.0 - beatPulse);
      fixtures[0].beamMat.opacity = 0.22;
      fixtures[1].beamMat.opacity = 0.16;
      fixtures[2].beamMat.opacity = 0.16;
      stageFloorMat.opacity = 0.42;
      dancerRimFill.intensity = 2.4;
      doorwaySpillSpot.intensity = 11.5 + 1.8 * beatPulse;
      corridorPoolMat.opacity = 0.78 + 0.14 * beatPulse;
    }
    exposeDancer();
  }

  // 灯炸得再狠，照到她身上也只亮到 FULL 附近：看得出肤色和衣褶。暗的时候照原样
  const FULL = 1.5, chest = new THREE.Vector3(DANCER_X, 1.1, DANCER_Z);
  function exposeDancer() {
    if (!activeAdapter.light) return;
    let sum = 0;
    for (const l of [...fixtures.map((f) => f.spot), safeWarmLight, dancerRimFill]) {
      const d = l.position.distanceTo(chest), edge = Math.max(0, 1 - (d / l.distance) ** 4) ** 2;
      const side = l.position.z < chest.z ? 1 : 0.35;     // 背后的灯只照到边
      sum += (l.intensity * side * edge / Math.max(0.01, d ** l.decay)) * (l.color.r * 0.3 + l.color.g * 0.55 + l.color.b * 0.15);
    }
    rt.lit = sum;
    activeAdapter.light.value = sum > 0.01 ? FULL * (1 - Math.exp(-sum / FULL)) / sum : 1;
  }

  // 立刻换到第 idx 支。同一首歌接着放，跳到下一个够远的句尾
  function setCarouselIndex(idx) {
    if (rt.show !== 'dance') return getSummary();
    const dances = SAFE314_DANCE_CAROUSEL.length, n = dances + (activeAdapter.rig ? AFTER.length : 0), i = ((idx % n) + n) % n;
    if (i >= dances) { rt.carouselIndex = dances - 1; playSongOf(dances - 1); startAfter(i - dances); return getSummary(); }
    rt.after = -1; rt.dark = 0;
    rt.carouselIndex = i;
    startDance(playSongOf(rt.carouselIndex) ? box.song.start : box.beat);
    pose();
    return getSummary();
  }

  function getSummary() {
    const cur = rt.after < 0 ? SAFE314_DANCE_CAROUSEL[rt.carouselIndex] : AFTER[rt.after];
    return {
      inSafeRoom: rt.inSafeRoom,
      entryCount: rt.entryCount,
      show: rt.show,
      showT: Number(rt.showT.toFixed(3)),
      stageLight: fixtures[0].spot.intensity,
      dancerYaw: activeAdapter.root.rotation.y,
      dancerVisible: activeAdapter.root.visible,
      dancerY: activeAdapter.root.position.y,
      doorAngleRad: Number(roomRec.doorAngle.toFixed(3)),
      realModel: Boolean(activeAdapter.rig),   // 真模型加载好了没有
      carouselIndex: rt.after < 0 ? rt.carouselIndex : SAFE314_DANCE_CAROUSEL.length + rt.after,
      carouselTotal: SAFE314_DANCE_CAROUSEL.length,
      danceCode: cur.code,
      danceId: cur.id,
      danceTitle: cur.zh,
      activeTrack: rt.activeTrack,
      songPos: box.pos,
      music: rt.activeTrack ? music() : null
    };
  }

  return {
    rt,
    music,
    updateSafeRoom314,
    canSkip: () => rt.show === 'dance' && AFTER[rt.after] !== KICK,
    setCarouselIndex,
    getSummary
  };
}
