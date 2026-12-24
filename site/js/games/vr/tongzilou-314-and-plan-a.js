import { driveCarousel } from '/motions/motions/carousel-dance.js';
import { BEAT, CUES, driveEntrance, entranceFloor, entranceId } from '/motions/motions/carousel-entrance.js';
// ============================================================================
// MOMO PR #20 — `0314` ALWAYS-OPEN LUXURY SAFE ROOM (3D MOMO DANCE CAROUSEL
// + MULTI-GENRE LONG TRACKS + DARK-DECEPTION ANTI-CAMPING DIRECTOR)
// ============================================================================

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

// ============================================================================
// 1. EXACT PR #20 `0314` UNINTERRUPTED MECHANICAL DANCE CAROUSEL CATALOG
//    Order:
//      1) Suite `disco`    (`safe314_track_disco`)   : M85 -> ape_scratch_head_groove -> M86..M90
//      2) Suite `hiphop`   (`safe314_track_hiphop`)  : M71, M73..M76
//      3) Suite `electro`  (`safe314_track_electro`) : M82 -> M83 -> M84
//      4) Suite `fortnite` (`safe314_track_fortnite`): M91..M108 -> loops!
// ============================================================================
// 模型地址只从 character-model.js 取（docs/architecture-env-action-momo.md §5），不要在这里再写路径
import { MOMO_MODEL_URL } from '../../character-model.js';

export const SAFE314_DANCE_CAROUSEL = [
  // --- Suite 1: Retro Disco / Funk (`safe314_track_disco.mp3`) ---
  { code: 'M85', id: 'dorm_hoodie_happy_dance', zh: 'M85 宿舍开心舞', track: 'safe314_track_disco', dur: 4.8, bpm: 124 },
  { code: 'APE', id: 'ape_scratch_head_groove', zh: '猩猩挠头', track: 'safe314_track_disco', dur: 3.4, bpm: 124 },
  { code: 'M86', id: 'diamond_step', zh: 'M86 新宝岛 · 复古菱形步', track: 'safe314_track_disco', dur: 3.6, bpm: 124 },
  { code: 'M87', id: 'mengnan_c_debut', zh: 'M87 新宝岛 · 猛男C位甩肚', track: 'safe314_track_disco', dur: 3.6, bpm: 124 },
  { code: 'M88', id: 'xianren_baboon', zh: 'M88 新宝岛 · 仙人指路与狒狒挠头', track: 'safe314_track_disco', dur: 3.6, bpm: 124 },
  { code: 'M89', id: 'qinwang_tornado', zh: 'M89 新宝岛 · 秦王扫六合与龙卷风', track: 'safe314_track_disco', dur: 3.8, bpm: 124 },
  { code: 'M90', id: 'grand_medley', zh: 'M90 新宝岛 · 王牌大串烧比心', track: 'safe314_track_disco', dur: 4.2, bpm: 124 },

  // --- Suite 2: Street / Hip-Hop Breakbeat (`safe314_track_hiphop.mp3`) ---
  { code: 'M71', id: 'street_thomas_groove', zh: 'M71 街舞摇滚下潜回旋步', track: 'safe314_track_hiphop', dur: 3.4, bpm: 108 },
  { code: 'M73', id: 'street_toprock_sixstep', zh: 'M73 街舞交叉摇滚步 Toprock', track: 'safe314_track_hiphop', dur: 3.4, bpm: 108 },
  { code: 'M74', id: 'street_locking_point', zh: 'M74 街舞 Locking 绕腕锁肩指镜头', track: 'safe314_track_hiphop', dur: 3.5, bpm: 108 },
  { code: 'M75', id: 'street_waacking_vogue', zh: 'M75 街舞 Waacking 轮臂接 Vogue 画框', track: 'safe314_track_hiphop', dur: 3.5, bpm: 108 },
  { code: 'M76', id: 'street_dab_groove', zh: 'M76 街舞律动接经典 Dab 定格', track: 'safe314_track_hiphop', dur: 3.4, bpm: 108 },

  // --- Suite 3: Electro-Pop / Viral (`safe314_track_electro.mp3`) ---
  { code: 'M82', id: 'social_shake_laser_rain', zh: 'M82 社会摇 · 激光雨高频卡点', track: 'safe314_track_electro', dur: 4.2, bpm: 136 },
  { code: 'M83', id: 'jile_jingtu_butterfly', zh: 'M83 极乐净土 · 蝴蝶步翻腕舞', track: 'safe314_track_electro', dur: 4.4, bpm: 136 },
  { code: 'M84', id: 'zombie_thriller_dance', zh: 'M84 Thriller · 迈克尔僵尸舞', track: 'safe314_track_electro', dur: 4.4, bpm: 136 },

  // --- Suite 4: Fortnite Complete Dance Suite (`safe314_track_fortnite.mp3`) ---
  { code: 'M91',  id: 'fn_default_dance', zh: 'M91 堡垒之夜 · 默认舞 Dance Moves', track: 'safe314_track_fortnite', dur: 3.2, bpm: 120 },
  { code: 'M92',  id: 'fn_floss', zh: 'M92 堡垒之夜 · 牙线舞 Floss', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M93',  id: 'fn_orange_justice', zh: 'M93 堡垒之夜 · 橙色正义 Orange Justice', track: 'safe314_track_fortnite', dur: 3.2, bpm: 120 },
  { code: 'M94',  id: 'fn_take_the_l', zh: 'M94 堡垒之夜 · 嘲讽 L 舞 Take the L', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M95',  id: 'fn_get_griddy', zh: 'M95 堡垒之夜 · 眼镜步 Get Griddy', track: 'safe314_track_fortnite', dur: 3.2, bpm: 120 },
  { code: 'M96',  id: 'fn_hype_shoot', zh: 'M96 堡垒之夜 · 锤手跳 Hype Shoot', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M97',  id: 'fn_best_mates', zh: 'M97 堡垒之夜 · 好哥们彩虹摆 Best Mates', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M98',  id: 'fn_fresh_carlton', zh: 'M98 堡垒之夜 · 卡尔顿摇摆 Fresh', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M99',  id: 'fn_billy_bounce', zh: 'M99 堡垒之夜 · 比利弹跳步 Billy Bounce', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M100', id: 'fn_boogie_down', zh: 'M100 堡垒之夜 · 复古迪斯科 Boogie Down', track: 'safe314_track_fortnite', dur: 3.2, bpm: 120 },
  { code: 'M101', id: 'fn_ride_the_pony', zh: 'M101 堡垒之夜 · 骑小马套马索 Ride the Pony', track: 'safe314_track_fortnite', dur: 3.0, bpm: 120 },
  { code: 'M102', id: 'fn_crowning_achievement', zh: 'M102 堡垒之夜 · 亮胜利皇冠', track: 'safe314_track_fortnite', dur: 2.8, bpm: 120 },
  { code: 'M103', id: 'fn_laugh_it_up', zh: 'M103 堡垒之夜 · 捧腹大笑 Laugh It Up', track: 'safe314_track_fortnite', dur: 2.8, bpm: 120 },
  { code: 'M104', id: 'fn_t_pose', zh: 'M104 堡垒之夜 · 统治级 T-Pose', track: 'safe314_track_fortnite', dur: 2.6, bpm: 120 },
  { code: 'M105', id: 'fn_infinite_dab', zh: 'M105 堡垒之夜 · 无限连环 Dab', track: 'safe314_track_fortnite', dur: 2.8, bpm: 120 },
  { code: 'M106', id: 'fn_make_it_rain', zh: 'M106 堡垒之夜 · 撒钞票 Make It Rain', track: 'safe314_track_fortnite', dur: 2.8, bpm: 120 },
  { code: 'M107', id: 'fn_slow_clap_salute', zh: 'M107 堡垒之夜 · 慢鼓掌接敬礼', track: 'safe314_track_fortnite', dur: 2.8, bpm: 120 },
  { code: 'M108', id: 'fn_waterworks_jubilation', zh: 'M108 堡垒之夜 · 假哭秒变狂喜欢呼', track: 'safe314_track_fortnite', dur: 3.2, bpm: 120 }
];

const ENTRANCE_TRACK = 'safe314_track_electro';   // 现有四首里最快、低频最重的一首
const ALL_314_TRACKS = [
  'safe314_track_disco',
  'safe314_track_hiphop',
  'safe314_track_electro',
  'safe314_track_fortnite'
];

// ============================================================================
// 2. TRUE 2-BONE ANALYTICAL ARM + LEG IK DANCE SOLVER (`solveLimbIK`)
//    Works identically on BOTH `external_three_vrm` (`momo-aloof.vrm`) AND
//    `builtin_momo_aloof_vrm_bundle`!
//    - Enforces `interiorElbow >= 60°` (strictly >= 58°), pure 1-DOF elbow &
//      knee hinges (`0` axial twist on `lowerArm` / `lowerLeg`), humerus twist
//      coupling, and clamped wrist twist `<= 44°` (ZERO candy-wrapper sleeves!).
//    - Drives `footL`, `footR`, `hips`, `spine/chest`, `head`, `handL`, `handR`
//      and 30-bone finger grips in real 3D stage meters across all dances!
// ============================================================================


// Finger curl presets: { th: [p, i, d], op, f: [[p,i,d] x 4 (index, mid, ring, little)] }
const DANCE_GRIPS = {
  cascade: { th: [0.28, 0.22, 0.14], op: 0.34, f: [[0.20, 0.28, 0.16], [0.30, 0.40, 0.22], [0.40, 0.50, 0.28], [0.50, 0.58, 0.34]] },
  fist:    { th: [0.55, 0.55, 0.50], op: 0.85, wrap: 1, f: [[1.42, 1.52, 0.92], [1.48, 1.58, 0.94], [1.48, 1.58, 0.94], [1.44, 1.52, 0.90]] },
  point:   { th: [0.48, 0.44, 0.35], op: 0.68, f: [[0.04, 0.05, 0.03], [1.32, 1.42, 0.86], [1.38, 1.46, 0.88], [1.40, 1.46, 0.88]] },
  peace:   { th: [0.50, 0.46, 0.36], op: 0.70, f: [[0.05, 0.06, 0.03], [0.06, 0.08, 0.04], [1.34, 1.44, 0.88], [1.38, 1.46, 0.88]] },
  take_l:  { th: [0.02, 0.03, 0.02], op: 0.04, f: [[0.03, 0.04, 0.02], [1.38, 1.46, 0.90], [1.42, 1.48, 0.90], [1.44, 1.48, 0.90]] },
  ok_eye:  { th: [0.46, 0.42, 0.30], op: 0.68, f: [[0.82, 0.96, 0.66], [0.08, 0.10, 0.06], [0.08, 0.10, 0.06], [0.10, 0.12, 0.08]] },
  heart:   { th: [0.36, 0.32, 0.22], op: 0.52, f: [[0.62, 0.78, 0.52], [1.26, 1.36, 0.84], [1.32, 1.40, 0.86], [1.36, 1.42, 0.86]] },
  claw:    { th: [0.44, 0.50, 0.40], op: 0.48, f: [[0.62, 0.94, 0.68], [0.68, 0.98, 0.72], [0.72, 1.02, 0.74], [0.76, 1.04, 0.76]] },
  fan:     { th: [0.20, 0.16, 0.08], op: 0.22, f: [[0.10, 0.14, 0.08], [0.18, 0.24, 0.12], [0.28, 0.34, 0.18], [0.38, 0.46, 0.24]] },
  flat:    { th: [0.10, 0.08, 0.04], op: 0.16, f: [[0.05, 0.06, 0.03], [0.05, 0.06, 0.03], [0.06, 0.07, 0.04], [0.07, 0.08, 0.04]] },
  salute:  { th: [0.38, 0.32, 0.20], op: 0.54, f: [[0.06, 0.08, 0.04], [0.07, 0.09, 0.05], [0.08, 0.10, 0.06], [0.10, 0.12, 0.07]] }
};

export function solveLimbIK(THREE, cfg) {
  const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4;
  const {
    kind,               // 'arm' | 'leg'
    side,               // 'L' | 'R'
    rootPos,            // shoulder or hip socket in Dance Space (V3)
    targetPos,          // wrist or ankle target in Dance Space (V3)
    poleVec,            // elbow or knee pole vector in Dance Space (V3)
    parentQuat,         // accumulated Dance-Space rotation of parent bone (Q)
    lenU,               // upper limb segment length (m)
    lenL,               // lower limb segment length (m)
    palmDir,            // arm: desired palm normal in Dance Space (V3)
    fingerDir,          // arm: optional desired finger direction in Dance Space (V3 | null)
    allowStraight,      // arm: true only for intentional rigid 180 deg T-Pose
    toeDir,             // leg: desired toe forward direction in Dance Space (V3)
    footUp              // leg: desired foot up direction in Dance Space (V3)
  } = cfg;

  const sgn = side === 'L' ? 1 : -1;
  const a = Math.max(0.05, lenU), b = Math.max(0.05, lenL);

  if (kind === 'arm') {
    // Enforce interiorElbow >= 62 deg (strictly >= 58 deg!) so forearms never fold acutely
    const minInterior = 62.0 * Math.PI / 180;
    const minD = Math.sqrt(Math.max(0.004, a * a + b * b - 2 * a * b * Math.cos(minInterior)));
    const maxD = (a + b) * (allowStraight ? 0.9998 : 0.994);

    const D = new V3().subVectors(targetPos, rootPos);
    const rawDist = D.length();
    const dir = rawDist > 1e-6 ? D.clone().divideScalar(rawDist) : new V3(0, -1, 0);
    const d = clamp(rawDist, Math.max(Math.abs(a - b) + 0.012, minD), maxD);

    const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

    const pole = poleVec ? poleVec.clone() : new V3(0.36 * sgn, -0.82, -0.35);
    const n = pole.sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (n.lengthSq() < 1e-6) {
      n.set(0.36 * sgn, -0.82, -0.35);
      n.sub(dir.clone().multiplyScalar(n.dot(dir)));
      if (n.lengthSq() < 1e-6) n.set(0, 0, -1);
    }
    n.normalize();

    const buildHandTargetQ = (fDefault) => {
      const fVec = (fingerDir ? fingerDir.clone() : fDefault.clone()).normalize();
      const exH = fVec.clone().multiplyScalar(sgn);
      const pDesired = palmDir ? palmDir.clone() : new V3(-sgn * 0.85, -0.35, 0.35);
      const pProj = pDesired.sub(exH.clone().multiplyScalar(pDesired.dot(exH)));
      if (pProj.lengthSq() < 1e-6) {
        pProj.set(0, -1, 0).sub(exH.clone().multiplyScalar(-exH.y));
        if (pProj.lengthSq() < 1e-6) pProj.set(0, 0, 1);
      }
      // VRM T-pose palm faces -Y, so local +Y is opposite to palmDir
      const eyH = pProj.normalize().negate();
      const ezH = new V3().crossVectors(exH, eyH).normalize();
      const eyH2 = new V3().crossVectors(ezH, exH);
      return new Q().setFromRotationMatrix(new M4().makeBasis(exH, eyH2, ezH));
    };

    // Smoothly couple up to ±0.36 rad (~21 deg) of wrist twist into humerus roll around `dir`
    {
      const u0 = dir.clone().multiplyScalar(cosA).add(n.clone().multiplyScalar(sinA)).normalize();
      const E0 = rootPos.clone().addScaledVector(u0, a);
      const W0 = rootPos.clone().addScaledVector(dir, d);
      const l0 = W0.sub(E0);
      if (l0.lengthSq() > 1e-8) {
        l0.normalize();
        let b0 = l0.clone().sub(u0.clone().multiplyScalar(l0.dot(u0)));
        if (b0.lengthSq() < 1e-6) b0 = n.clone().negate();
        b0.normalize();
        const ex0 = u0.clone().multiplyScalar(sgn);
        const ey0 = new V3().crossVectors(b0, ex0).normalize();
        const lx0 = l0.clone().multiplyScalar(sgn);
        const lz0 = new V3().crossVectors(lx0, ey0).normalize();
        const ly0 = new V3().crossVectors(lz0, lx0);
        const Ql0 = new Q().setFromRotationMatrix(new M4().makeBasis(lx0, ly0, lz0));
        const Qh0 = buildHandTargetQ(l0);
        const rel0 = Ql0.invert().multiply(Qh0).normalize();
        const tw0 = new Q(rel0.x, 0, 0, rel0.w);
        if (tw0.lengthSq() > 1e-9) {
          tw0.normalize();
          if (tw0.w < 0) tw0.set(-tw0.x, 0, 0, -tw0.w);
          const rawTw = 2 * Math.atan2(clamp(tw0.x * sgn, -1, 1), tw0.w);
          const couple = clamp(0.36 * Math.tanh(rawTw * 0.65), -0.36, 0.36);
          n.applyAxisAngle(dir, couple).normalize();
        }
      }
    }

    const uDir = dir.clone().multiplyScalar(cosA).add(n.clone().multiplyScalar(sinA)).normalize();
    const E = rootPos.clone().addScaledVector(uDir, a);
    const Wc = rootPos.clone().addScaledVector(dir, d);
    const lDir = Wc.sub(E);
    if (lDir.lengthSq() < 1e-8) lDir.copy(uDir); else lDir.normalize();

    let bend = lDir.clone().sub(uDir.clone().multiplyScalar(lDir.dot(uDir)));
    if (bend.lengthSq() < 1e-6) bend = n.clone().negate();
    bend.normalize();

    const ex = uDir.clone().multiplyScalar(sgn);
    const ey = new V3().crossVectors(bend, ex).normalize();
    const ez = new V3().crossVectors(ex, ey);
    const Qu = new Q().setFromRotationMatrix(new M4().makeBasis(ex, ey, ez));

    // Pure 1-DOF elbow hinge: ly === ey -> 0.000 axial X-twist on lowerArm!
    const lx = lDir.clone().multiplyScalar(sgn);
    const lz = new V3().crossVectors(lx, ey).normalize();
    const ly = new V3().crossVectors(lz, lx);
    const Ql = new Q().setFromRotationMatrix(new M4().makeBasis(lx, ly, lz));

    let dqUpper = parentQuat.clone().invert().multiply(Qu).normalize();
    // Clamp humerus axial X-twist <= 53 deg so VRM upperArm sleeve/axilla NEVER collapses or tears into a cavity!
    {
      const twUp = new Q(dqUpper.x, 0, 0, dqUpper.w);
      if (twUp.lengthSq() > 1e-9) {
        twUp.normalize();
        if (twUp.w < 0) twUp.set(-twUp.x, 0, 0, -twUp.w);
        const swUp = dqUpper.clone().multiply(twUp.clone().invert()).normalize();
        const upTwRad = 2 * Math.atan2(clamp(twUp.x * sgn, -1, 1), twUp.w);
        const maxUpTw = 53.0 * Math.PI / 180;
        if (Math.abs(upTwRad) > maxUpTw) {
          dqUpper = swUp.multiply(new Q().setFromAxisAngle(new V3(sgn, 0, 0), clamp(upTwRad, -maxUpTw, maxUpTw))).normalize();
        }
      }
    }
    const QuClamped = parentQuat.clone().multiply(dqUpper).normalize();
    const eyActual = new V3(0, 1, 0).applyQuaternion(QuClamped).normalize();
    const EActual = rootPos.clone().addScaledVector(new V3(sgn, 0, 0).applyQuaternion(QuClamped), a);
    let lDesired = Wc.clone().sub(EActual);
    if (lDesired.lengthSq() < 1e-8) lDesired.copy(lDir); else lDesired.normalize();
    let lProj = lDesired.clone().addScaledVector(eyActual, -lDesired.dot(eyActual));
    if (lProj.lengthSq() < 1e-6) lProj = lDir.clone().addScaledVector(eyActual, -lDir.dot(eyActual));
    if (lProj.lengthSq() < 1e-6) lProj.copy(lDir);
    lProj.normalize();
    const lxAct = lProj.clone().multiplyScalar(sgn);
    const lzAct = new V3().crossVectors(lxAct, eyActual).normalize();
    const lyAct = new V3().crossVectors(lzAct, lxAct);
    const QlAct = new Q().setFromRotationMatrix(new M4().makeBasis(lxAct, lyAct, lzAct));

    const dqLowerRaw = QuClamped.clone().invert().multiply(QlAct).normalize();
    // Explicitly strip any floating-point X-twist residue so lowerArm twist === 0
    const twLo = new Q(dqLowerRaw.x, 0, 0, dqLowerRaw.w);
    if (twLo.lengthSq() > 1e-9) twLo.normalize(); else twLo.set(0, 0, 0, 1);
    const dqLower = dqLowerRaw.multiply(twLo.invert()).normalize();
    const QlPure = QuClamped.clone().multiply(dqLower);

    // Clamp wrist swing <= 38 deg & axial X-twist <= 44 deg (<= 0.768 rad)
    const QhRaw = buildHandTargetQ(lDir);
    const relH = QlPure.clone().invert().multiply(QhRaw).normalize();
    const twH = new Q(relH.x, 0, 0, relH.w);
    if (twH.lengthSq() < 1e-9) twH.set(0, 0, 0, 1); else twH.normalize();
    if (twH.w < 0) twH.set(-twH.x, 0, 0, -twH.w);
    const swH = relH.clone().multiply(twH.clone().invert());
    if (swH.w < 0) swH.set(-swH.x, -swH.y, -swH.z, -swH.w);
    swH.normalize();

    const MAX_SWING = 38.0 * Math.PI / 180;
    const MAX_TWIST = 44.0 * Math.PI / 180;
    const angSw = 2 * Math.acos(clamp(swH.w, 0, 1));
    const swLim = angSw <= MAX_SWING ? swH : new Q().slerpQuaternions(new Q(), swH, MAX_SWING / angSw);
    const twistRad = 2 * Math.atan2(clamp(twH.x * sgn, -1, 1), twH.w);
    const clampedTwist = clamp(twistRad, -MAX_TWIST, MAX_TWIST);
    const twLim = new Q().setFromAxisAngle(new V3(sgn, 0, 0), clampedTwist);
    const dqEnd = swLim.multiply(twLim).normalize();

    return {
      dqUpper,
      dqLower,
      dqEnd,
      wristTwistDeg: clampedTwist * 180 / Math.PI
    };
  }

  // Leg 2-bone analytical IK (pure 1-DOF knee hinge around local +X)
  const minKneeInterior = 52.0 * Math.PI / 180;
  const minLegD = Math.sqrt(Math.max(0.01, a * a + b * b - 2 * a * b * Math.cos(minKneeInterior)));
  const maxLegD = (a + b) * 0.996;

  const D = new V3().subVectors(targetPos, rootPos);
  const rawDist = D.length();
  const dir = rawDist > 1e-6 ? D.clone().divideScalar(rawDist) : new V3(0, -1, 0);
  const d = clamp(rawDist, Math.max(Math.abs(a - b) + 0.015, minLegD), maxLegD);

  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  const pole = poleVec ? poleVec.clone() : new V3(0.14 * sgn, 0.15, 0.98);
  const n = pole.sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (n.lengthSq() < 1e-6) {
    n.set(0.12 * sgn, 0.1, 1.0);
    n.sub(dir.clone().multiplyScalar(n.dot(dir)));
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
  }
  n.normalize();

  const uDir = dir.clone().multiplyScalar(cosA).add(n.clone().multiplyScalar(sinA)).normalize();
  const K = rootPos.clone().addScaledVector(uDir, a);
  const Fc = rootPos.clone().addScaledVector(dir, d);
  const lDir = Fc.sub(K);
  if (lDir.lengthSq() < 1e-8) lDir.copy(uDir); else lDir.normalize();

  // Thigh local -Y aligns with uDir -> eyU = -uDir; knee front +Z points toward +n
  const eyU = uDir.clone().negate();
  const ezU0 = n.clone().sub(uDir.clone().multiplyScalar(n.dot(uDir)));
  if (ezU0.lengthSq() < 1e-6) ezU0.set(0, 0, 1);
  ezU0.normalize();
  const exU = new V3().crossVectors(eyU, ezU0).normalize();
  const ezU = new V3().crossVectors(exU, eyU);
  const QuLeg = new Q().setFromRotationMatrix(new M4().makeBasis(exU, eyU, ezU));

  // Pure 1-DOF knee hinge: exL === exU -> 0 axial Y-twist on lowerLeg!
  const eyL = lDir.clone().negate();
  const ezL = new V3().crossVectors(exU, eyL).normalize();
  const eyL2 = new V3().crossVectors(ezL, exU);
  const QlLeg = new Q().setFromRotationMatrix(new M4().makeBasis(exU, eyL2, ezL));

  const dqUpper = parentQuat.clone().invert().multiply(QuLeg).normalize();
  const dqLowerRaw = QuLeg.clone().invert().multiply(QlLeg).normalize();
  // Strip any numerical Y-twist residue on shin
  const twShin = new Q(0, dqLowerRaw.y, 0, dqLowerRaw.w);
  if (twShin.lengthSq() > 1e-9) twShin.normalize(); else twShin.set(0, 0, 0, 1);
  const dqLower = dqLowerRaw.multiply(twShin.invert()).normalize();
  const QlLegPure = QuLeg.clone().multiply(dqLower);

  const tVec = (toeDir ? toeDir.clone() : new V3(0.10 * sgn, 0, 0.99)).normalize();
  const uVec = (footUp ? footUp.clone() : new V3(0, 1, 0));
  const upProj = uVec.sub(tVec.clone().multiplyScalar(uVec.dot(tVec)));
  if (upProj.lengthSq() < 1e-6) upProj.set(0, 1, 0);
  const eyF = upProj.normalize();
  const exF = new V3().crossVectors(eyF, tVec).normalize();
  const eyF2 = new V3().crossVectors(tVec, exF);
  const Qf = new Q().setFromRotationMatrix(new M4().makeBasis(exF, eyF2, tVec));
  const dqEnd = QlLegPure.clone().invert().multiply(Qf).normalize();

  return { dqUpper, dqLower, dqEnd, wristTwistDeg: 0 };
}

export function applySafeDancePose(THREE, charAdapter, item, localT, resetSprings = false) {
  return WW.action.frame('314',item.id,()=>
    driveCarousel(THREE,charAdapter,item,localT,resetSprings,solveLimbIK));
}


function wrapBuiltInMomoRig(THREE, inst, baseFaceYaw) {
  const hi = inst.boneIndexByName.hips;
  const baseHipPos = inst.restPos[hi].clone();
  const _e = new THREE.Euler(0, 0, 0, 'XYZ');
  const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _pC = new THREE.Vector3();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

  function getBone(name) {
    const idx = inst.boneIndexByName[name];
    return idx != null ? inst.bones[idx] : null;
  }

  function getCharPos(name, out = new THREE.Vector3()) {
    const b = getBone(name);
    if (!b) return out.set(0, 0, 0);
    b.getWorldPosition(out);
    return inst.modelPivot.worldToLocal(out);
  }

  function getStagePos(name, out = new THREE.Vector3()) {
    const b = getBone(name);
    if (!b) return out.set(0, 0, 0);
    b.getWorldPosition(out);
    return inst.root.worldToLocal(out);
  }

  function interiorDeg(uName, lName, eName) {
    const bu = getBone(uName), bl = getBone(lName), be = getBone(eName);
    if (!bu || !bl || !be) return 135.0;
    bu.getWorldPosition(_pA);
    bl.getWorldPosition(_pB);
    be.getWorldPosition(_pC);
    _v1.subVectors(_pA, _pB).normalize();
    _v2.subVectors(_pC, _pB).normalize();
    return (Math.acos(clamp(_v1.dot(_v2), -1, 1)) * 180) / Math.PI;
  }

  inst.root.updateMatrixWorld(true);
  const limbDims = {
    armU: getCharPos('upperArmL', new THREE.Vector3()).distanceTo(getCharPos('lowerArmL', new THREE.Vector3())) || 0.220,
    armL: getCharPos('lowerArmL', new THREE.Vector3()).distanceTo(getCharPos('handL', new THREE.Vector3())) || 0.215,
    legU: getCharPos('upperLegL', new THREE.Vector3()).distanceTo(getCharPos('lowerLegL', new THREE.Vector3())) || 0.353,
    legL: getCharPos('lowerLegL', new THREE.Vector3()).distanceTo(getCharPos('footL', new THREE.Vector3())) || 0.415,
    baseAnkleY: Math.max(0.06, getCharPos('footL', new THREE.Vector3()).y || 0.100)
  };

  return {
    sourceKind: 'builtin_momo_aloof_vrm_bundle',
    root: inst.root,
    limbDims,
    setHipsOffset(dx, dy, dz, spinYaw) {
      inst.bones[hi].position.set(baseHipPos.x + dx, Math.max(0.32, baseHipPos.y + dy), baseHipPos.z + dz);
      inst.modelPivot.rotation.y = baseFaceYaw + (spinYaw || 0);
    },
    setBone(name, rx, ry, rz) {
      inst.setBoneCharEuler(name, rx, ry, rz);
    },
    setBoneQuat(name, q) {
      _e.setFromQuaternion(q, 'XYZ');
      inst.setBoneCharEuler(name, _e.x, _e.y, _e.z);
    },
    syncKinematics() {
      inst.root.updateMatrixWorld(true);
    },
    getCharPos,
    getStagePos,
    setGrip(side, presetName) {
      const g = DANCE_GRIPS[presetName] || DANCE_GRIPS.cascade;
      const sgn = side === 'L' ? -1 : 1;
      const sfx = side === 'L' ? 'L' : 'R';
      inst.setBoneCharEuler('thumb1' + sfx, 0, -sgn * g.op, sgn * g.th[0] * 0.65);
      inst.setBoneCharEuler('thumb2' + sfx, 0, -sgn * g.th[1] * 0.7, 0);
      inst.setBoneCharEuler('index1' + sfx, 0, 0, sgn * g.f[0][0]);
      inst.setBoneCharEuler('index2' + sfx, 0, 0, sgn * g.f[0][1]);
      inst.setBoneCharEuler('mid1' + sfx, 0, 0, sgn * g.f[1][0]);
      inst.setBoneCharEuler('mid2' + sfx, 0, 0, sgn * g.f[1][1]);
      inst.setBoneCharEuler('ring1' + sfx, 0, 0, sgn * g.f[2][0]);
      inst.setBoneCharEuler('little1' + sfx, 0, 0, sgn * g.f[3][0]);
    },
    setSmile(w) {
      inst.setFacialHorrorMorph(clamp01(w) * 0.45, 0);
    },
    updateMatrices() {
      inst.root.updateMatrixWorld(true);
    },
    measurePoseMetrics() {
      const left = interiorDeg('upperArmL', 'lowerArmL', 'handL');
      const right = interiorDeg('upperArmR', 'lowerArmR', 'handR');
      const leftKnee = interiorDeg('upperLegL', 'lowerLegL', 'footL');
      const rightKnee = interiorDeg('upperLegR', 'lowerLegR', 'footR');
      const fmt = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
      return {
        left,
        right,
        min: Math.min(left, right),
        leftKnee,
        rightKnee,
        joints: {
          handL:  fmt(getStagePos('handL', _pA)),
          handR:  fmt(getStagePos('handR', _pA)),
          elbowL: fmt(getStagePos('lowerArmL', _pA)),
          elbowR: fmt(getStagePos('lowerArmR', _pA)),
          footL:  fmt(getStagePos('footL', _pA)),
          footR:  fmt(getStagePos('footR', _pA)),
          hips:   fmt(getStagePos('hips', _pA)),
          head:   fmt(getStagePos('head', _pA))
        }
      };
    }
  };
}

export function wrapExternalThreeVrm(THREE, vrm, baseFaceYaw) {
  const hum = vrm.humanoid;
  const mapName = {
    hips: 'hips', spine: 'spine', chest: 'chest', upperChest: 'upperChest', neck: 'neck', head: 'head',
    shoulderL: 'leftShoulder', upperArmL: 'leftUpperArm', lowerArmL: 'leftLowerArm', handL: 'leftHand',
    shoulderR: 'rightShoulder', upperArmR: 'rightUpperArm', lowerArmR: 'rightLowerArm', handR: 'rightHand',
    upperLegL: 'leftUpperLeg', lowerLegL: 'leftLowerLeg', footL: 'leftFoot',
    upperLegR: 'rightUpperLeg', lowerLegR: 'rightLowerLeg', footR: 'rightFoot'
  };
  const FINGER_CHAINS = {
    L: {
      th: ['leftThumbMetacarpal', 'leftThumbProximal', 'leftThumbDistal'],
      f: [
        ['leftIndexProximal', 'leftIndexIntermediate', 'leftIndexDistal'],
        ['leftMiddleProximal', 'leftMiddleIntermediate', 'leftMiddleDistal'],
        ['leftRingProximal', 'leftRingIntermediate', 'leftRingDistal'],
        ['leftLittleProximal', 'leftLittleIntermediate', 'leftLittleDistal']
      ]
    },
    R: {
      th: ['rightThumbMetacarpal', 'rightThumbProximal', 'rightThumbDistal'],
      f: [
        ['rightIndexProximal', 'rightIndexIntermediate', 'rightIndexDistal'],
        ['rightMiddleProximal', 'rightMiddleIntermediate', 'rightMiddleDistal'],
        ['rightRingProximal', 'rightRingIntermediate', 'rightRingDistal'],
        ['rightLittleProximal', 'rightLittleIntermediate', 'rightLittleDistal']
      ]
    }
  };
  const hipsNode = hum ? hum.getNormalizedBoneNode('hips') : null;
  const baseHipPos = hipsNode ? hipsNode.position.clone() : new THREE.Vector3(0, 0.908, 0.004);
  const _e = new THREE.Euler(0, 0, 0, 'XYZ');
  const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _pC = new THREE.Vector3();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
  const vrmYawBase = baseFaceYaw;

  function getNode(name) {
    if (!hum) return null;
    const vName = mapName[name] || name;
    return hum.getNormalizedBoneNode(vName);
  }

  function syncNormTree() {
    vrm.scene.updateMatrixWorld(true);
    if (hum && hum.normalizedHumanBonesRoot) {
      hum.normalizedHumanBonesRoot.updateMatrixWorld(true);
    }
  }

  function getCharPos(name, out = new THREE.Vector3()) {
    const n = getNode(name);
    if (!n) return out.set(0, 0, 0);
    n.getWorldPosition(out);
    return vrm.scene.worldToLocal(out);
  }

  // Stage-centered coordinates (includes spinYaw rotation around vertical axis, zeroed at dancer floor spot!)
  function getStagePos(name, out = new THREE.Vector3()) {
    const n = getNode(name);
    if (!n) return out.set(0, 0, 0);
    n.getWorldPosition(out);
    if (vrm.scene.parent) vrm.scene.parent.worldToLocal(out);
    out.x -= vrm.scene.position.x;
    out.y -= vrm.scene.position.y;
    out.z -= vrm.scene.position.z;
    return out;
  }

  function interiorDeg(uKey, lKey, eKey) {
    const bu = getNode(uKey), bl = getNode(lKey), be = getNode(eKey);
    if (!bu || !bl || !be) return 135.0;
    bu.getWorldPosition(_pA);
    bl.getWorldPosition(_pB);
    be.getWorldPosition(_pC);
    _v1.subVectors(_pA, _pB).normalize();
    _v2.subVectors(_pC, _pB).normalize();
    return (Math.acos(clamp(_v1.dot(_v2), -1, 1)) * 180) / Math.PI;
  }

  syncNormTree();
  const limbDims = {
    armU: getCharPos('upperArmL', new THREE.Vector3()).distanceTo(getCharPos('lowerArmL', new THREE.Vector3())) || 0.220,
    armL: getCharPos('lowerArmL', new THREE.Vector3()).distanceTo(getCharPos('handL', new THREE.Vector3())) || 0.215,
    legU: getCharPos('upperLegL', new THREE.Vector3()).distanceTo(getCharPos('lowerLegL', new THREE.Vector3())) || 0.353,
    legL: getCharPos('lowerLegL', new THREE.Vector3()).distanceTo(getCharPos('footL', new THREE.Vector3())) || 0.415,
    baseAnkleY: Math.max(0.06, getCharPos('footL', new THREE.Vector3()).y || 0.100)
  };

  return {
    sourceKind: 'external_three_vrm',
    root: vrm.scene,
    vrm,
    limbDims,
    setHipsOffset(dx, dy, dz, spinYaw) {
      if (hipsNode) hipsNode.position.set(baseHipPos.x + dx, Math.max(0.32, baseHipPos.y + dy), baseHipPos.z + dz);
      vrm.scene.rotation.y = vrmYawBase + (spinYaw || 0);
    },
    setBoneQuat(name, q) {
      const node = getNode(name);
      if (!node) return;
      node.quaternion.copy(q);
    },
    syncKinematics: syncNormTree,
    getCharPos,
    getStagePos,
    setGrip(side, presetName) {
      if (!hum) return;
      const g = DANCE_GRIPS[presetName] || DANCE_GRIPS.cascade;
      const chains = FINGER_CHAINS[side];
      if (!chains) return;
      const sgn = side === 'L' ? -1 : 1;
      const vrmS = side === 'L' ? 1 : -1;
      for (let j = 0; j < 3; j++) {
        const tn = hum.getNormalizedBoneNode(chains.th[j]);
        if (tn) {
          if (g.wrap) {
            if (j === 0) _e.set(0.25, 0.22 * vrmS, -0.20 * vrmS, 'YXZ');
            else if (j === 1) _e.set(0.15, 1.20 * vrmS, -0.10 * vrmS, 'YXZ');
            else _e.set(0.0, 0.32 * vrmS, -0.15 * vrmS, 'YXZ');
          } else {
            _e.set(0, -sgn * (j === 0 ? g.op : g.th[j] * 0.72), sgn * g.th[j] * 0.55, 'XYZ');
          }
          tn.quaternion.setFromEuler(_e);
        }
      }
      _e.order = 'XYZ';
      const splays = [-0.06, -0.02, 0.02, 0.07];
      for (let fi = 0; fi < 4; fi++) {
        for (let j = 0; j < 3; j++) {
          const fn = hum.getNormalizedBoneNode(chains.f[fi][j]);
          if (fn) {
            const sp = (j === 0 && presetName === 'fan') ? splays[fi] * 1.8 : (j === 0 ? splays[fi] * 0.5 : 0);
            _e.set(0, sgn * sp, sgn * g.f[fi][j]);
            fn.quaternion.setFromEuler(_e);
          }
        }
      }
    },
    setSmile(w) {
      if (vrm.expressionManager) {
        const hv = Math.min(0.78, clamp01(w) * 0.68);
        vrm.expressionManager.setValue('happy', hv);
        const maxBl = Math.max(0, 0.92 - hv);
        const blL = vrm.expressionManager.getValue('blinkLeft') || 0;
        const blR = vrm.expressionManager.getValue('blinkRight') || 0;
        if (blL > maxBl) vrm.expressionManager.setValue('blinkLeft', maxBl);
        if (blR > maxBl) vrm.expressionManager.setValue('blinkRight', maxBl);
      }
    },
    updateMatrices(resetSprings) {
      syncNormTree();
      if (resetSprings) {
        if (vrm.humanoid && vrm.humanoid.update) vrm.humanoid.update();
        if (vrm.nodeConstraintManager && vrm.nodeConstraintManager.update) vrm.nodeConstraintManager.update();
        vrm.scene.updateMatrixWorld(true);
        if (vrm.springBoneManager && vrm.springBoneManager.reset) vrm.springBoneManager.reset();
      }
      if (vrm.update) vrm.update(resetSprings ? 0 : 1 / 60);
      syncNormTree();
    },
    measurePoseMetrics() {
      const left = interiorDeg('upperArmL', 'lowerArmL', 'handL');
      const right = interiorDeg('upperArmR', 'lowerArmR', 'handR');
      const leftKnee = interiorDeg('upperLegL', 'lowerLegL', 'footL');
      const rightKnee = interiorDeg('upperLegR', 'lowerLegR', 'footR');
      const fmt = (v) => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)];
      return {
        left,
        right,
        min: Math.min(left, right),
        leftKnee,
        rightKnee,
        joints: {
          handL:  fmt(getStagePos('handL', _pA)),
          handR:  fmt(getStagePos('handR', _pA)),
          elbowL: fmt(getStagePos('lowerArmL', _pA)),
          elbowR: fmt(getStagePos('lowerArmR', _pA)),
          footL:  fmt(getStagePos('footL', _pA)),
          footR:  fmt(getStagePos('footR', _pA)),
          hips:   fmt(getStagePos('hips', _pA)),
          head:   fmt(getStagePos('head', _pA))
        }
      };
    }
  };
}

// ============================================================================
// 3. `0314` ALWAYS-OPEN ALWAYS-LIT LUXURY SAFE ROOM SYSTEM
// ============================================================================
export function createLuxurySafeRoom314System(THREE, opts) {
  const {
    roomRec,
    safeRoomGroup,
    safeWarmLight,
    corridorGroup3F,
    instantiateBuiltInMomo,
    audio,
    camera,
    floorMat,
    slabMat,
    entries,          // 这一局已经进来过几次；0 就是还没登过场
    onEnterThreshold, // 每次跨进门槛
    onShow,           // 登场炸开的那一帧
    saveEntries
  } = opts;

  // 登场以前屋里只有普通的灯：舞台的东西都藏着，灯的亮度是 0（不摘灯，免得炸开那一帧重编着色器）
  const DANCER_X = -0.14, DANCER_Z = 1.98, DANCER_FACE_YAW = Math.PI;
  const floor = entranceFloor(THREE, { floor: floorMat, slab: slabMat, size: [3.4, 3.5], middle: 1.80, hole: [DANCER_X, DANCER_Z] });
  floor.root.position.y = 0.004;
  safeRoomGroup.add(floor.root);

  const H = 2.74;
  // Room `0314` is on the `even` side (`z = +1.55`, interior extends toward `+Z`, doorway faces `-Z` into 3F corridor!)
  // Permanently wide open at `1.28 rad`!
  roomRec.doorAngle = 1.28;
  roomRec.targetDoorAngle = 1.28;
  roomRec.doorPivot.rotation.y = 1.28;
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
  trussBar.position.set(0.08, H - 0.14, 1.42);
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
  stageFloorDisc.position.set(-0.14, 0.012, 1.98);
  stageRigGroup.add(stageFloorDisc);

  // Retro stage boombox on 0314 desk playing the multi-genre dance loops
  const boomBox = new THREE.Group();
  boomBox.position.set(0.18, 0.835, 2.66);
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
  const stageTargetPos = new THREE.Vector3(-0.14, 1.05, 1.98);
  const fixtures = [
    { x:  0.14, z: 1.34, col: 0xffe0a6, baseInt: 5.5, showInt: 14.5 },
    { x: -0.74, z: 1.44, col: 0xff5ca8, baseInt: 1.4, showInt: 9.2 },
    { x: +0.94, z: 1.44, col: 0x4ad8ff, baseInt: 1.4, showInt: 9.2 }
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
    beam.position.set((cfg.x + stageTargetPos.x) * 0.5, 1.44, (cfg.z + stageTargetPos.z) * 0.5);
    beam.rotation.z = (cfg.x - stageTargetPos.x) * 0.34;
    beam.rotation.x = 0.25;

    stageRigGroup.add(can, lens, spot, spot.target, beam);
    return { cfg, spot, lensMat, beamMat, meshes: [can, lens, beam] };
  });

  // Backlight halo fill behind Momo dancer so her silhouette & hair gleam richly on camera!
  const dancerRimFill = new THREE.PointLight(0xffb8e0, 2.2, 4.2, 1.45);
  dancerRimFill.position.set(-0.14, 1.68, 2.52);
  stageRigGroup.add(dancerRimFill);

  // 3) Instantiate 3D Momo Dancer Rig (`momo-aloof.vrm` facing `-Z` toward open doorway, `yaw = Math.PI`)
  const UNSEEN_Y = -60;   // 登场以前她在楼外很深的地方：照样送进显卡，出来时不卡
  const builtInInst = instantiateBuiltInMomo();
  builtInInst.root.position.set(DANCER_X, UNSEEN_Y, DANCER_Z);
  safeRoomGroup.add(builtInInst.root);

  let activeAdapter = wrapBuiltInMomoRig(THREE, builtInInst, DANCER_FACE_YAW);

  // Swap in the real VRM (served by server from the Motions submodule) when it is reachable
  (async function tryUpgradeExternalMomoVrm() {
    try {
      const candidateUrls = [MOMO_MODEL_URL];
      let validUrl = null;
      for (let i = 0; i < candidateUrls.length; i++) {
        const res = await fetch(candidateUrls[i], { method: 'HEAD' });
        if (res.ok) { validUrl = candidateUrls[i]; break; }
      }
      if (!validUrl) return;

      const [{ GLTFLoader }, { VRMLoaderPlugin }] = await Promise.all([
        import('../../../vendor/three/addons/loaders/GLTFLoader.js'),
        import('../../../vendor/three-vrm/three-vrm.module.js')
      ]);
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      const gltf = await loader.loadAsync(validUrl);
      const vrm = gltf && gltf.userData && gltf.userData.vrm;
      if (!vrm || !vrm.scene) return;

      vrm.scene.position.set(DANCER_X, 0.0, DANCER_Z);
      vrm.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        const invisibleOutlineMat = new THREE.MeshBasicMaterial({ visible: false });
        const convertMat = (m) => {
          if (!m) return m;
          const mName = String(m.name || '');
          if (m.isMToonOutlineMaterial || m.side === THREE.BackSide || /outline/i.test(mName)) {
            return invisibleOutlineMat;
          }
          const tex = m.map || (m.uniforms && m.uniforms.map && m.uniforms.map.value) || null;
          if (tex && 'colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
          const baseCol = (m.color && m.color.isColor) ? m.color.clone() : new THREE.Color(0xffffff);
          const isHair = /hair/i.test(o.name) || /hair/i.test(mName);
          const isEye = /eye|iris|highlight/i.test(o.name) || /eye|iris|highlight/i.test(mName);
          const isCutout = (m.alphaTest && m.alphaTest > 0);
          return new THREE.MeshStandardMaterial({
            map: tex,
            color: baseCol,
            roughness: isEye ? 0.22 : (isHair ? 0.72 : 0.84),
            metalness: 0.03,
            transparent: Boolean(m.transparent && !isCutout),
            alphaTest: isCutout ? m.alphaTest : 0.0,
            side: THREE.DoubleSide
          });
        };
        if (Array.isArray(o.material)) {
          o.material = o.material.map(convertMat);
        } else {
          o.material = convertMat(o.material);
        }
        o.castShadow = false;
        o.receiveShadow = true;
      });
      safeRoomGroup.add(vrm.scene);
      builtInInst.root.visible = false;
      activeAdapter = wrapExternalThreeVrm(THREE, vrm, DANCER_FACE_YAW);
      pose(true);
    } catch (_) {
      // Silent graceful fallback to built-in 49-bone skinned `momo-aloof.vrm` dancer rig!
    }
  })();

  const showMeshes = [corridorSpillBeam, trussBar, stageFloorDisc, boomBox, ...fixtures.flatMap((f) => f.meshes)];
  showMeshes.forEach((m) => { m.visible = entries > 0; });

  // 4) Runtime Carousel & Luxury Show State
  const rt = {
    carouselIndex: 0,
    itemElapsed: 0.0,
    totalDanceTime: 0.0,
    inSafeRoom: false,
    show: entries ? 'dance' : 'empty',   // empty 空屋 → enter 登场 → dance
    showT: 0,
    held: 0,          // 他没在看，地板多顶了几秒
    insideFor: 0,
    stillFor: 0,
    activeTrack: null,
    lastElbowsDeg: { left: 135, right: 135, min: 135 },
    minObservedElbowDeg: 180,
    entryCount: entries
  };

  function pose(reset = false) {
    const item = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    if (rt.show === 'enter') {
      rt.lastElbowsDeg = WW.action.frame('314', entranceId, () =>
        driveEntrance(THREE, activeAdapter, floor, rt.showT, reset, solveLimbIK));
      return;
    }
    activeAdapter.root.position.y = rt.show === 'empty' ? UNSEEN_Y : 0;
    if (rt.show === 'empty') return;
    rt.lastElbowsDeg = applySafeDancePose(THREE, activeAdapter, item, rt.itemElapsed, reset);
    rt.minObservedElbowDeg = Math.min(rt.minObservedElbowDeg, rt.lastElbowsDeg.min);
  }
  if (rt.show === 'dance') floor.pose(Infinity);
  pose(true);

  function syncAudioMix(playerState, computeStereoPanTo) {
    if (rt.show === 'empty') return;
    const item = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    const entering = rt.show === 'enter';
    rt.activeTrack = entering ? ENTRANCE_TRACK : item.track;

    if (rt.inSafeRoom) {
      // Inside 0314: duck corridor muffled leak & chase noise, bring up active full-range dance track with smooth crossfade!
      audio.setLoopGain('safe314_corridor_muffled_loop', 0.0, 0, 0.25);
      audio.setLoopGain('fluorescent_flicker_loop', 0.0, 0, 0.15);
      audio.setLoopGain('pen_scribble_frantic', 0.0, 0, 0.15);
      audio.setLoopGain('rain_behind_door_loop', 0.0, 0, 0.15);
      ALL_314_TRACKS.forEach((trk) => {
        // 登场曲第一帧就是满的；换到第一支舞也是一刀切，之后换曲才慢慢接
        audio.setLoopGain(trk, trk === rt.activeTrack ? (entering ? 0.98 : 0.56) : 0.0, 0,
          entering || rt.totalDanceTime < 0.3 ? 0.02 : 0.75);
      });
    } else {
      // Outside 0314: silence indoor full-range tracks, leak `safe314_corridor_muffled_loop` into 3F corridor attenuated by distance!
      ALL_314_TRACKS.forEach((trk) => {
        audio.setLoopGain(trk, 0.0, 0, 0.35);
      });
      if (playerState.zone === 'target_room') {
        audio.setLoopGain('safe314_corridor_muffled_loop', 0.0, 0, 0.20);
      } else {
        const floorDiff = Math.abs(playerState.floor - 3);
        const d2D = Math.hypot(roomRec.x - playerState.px, roomRec.z - playerState.pz);
        const effDist = d2D + floorDiff * 14.0;
        if (effDist < 26.0) {
          const atten = Math.pow(1.0 - effDist / 26.0, 1.55) * 0.42;
          const pan = computeStereoPanTo ? computeStereoPanTo(roomRec.x, roomRec.z) : 0;
          audio.setLoopGain('safe314_corridor_muffled_loop', atten, pan, 0.22);
        } else {
          audio.setLoopGain('safe314_corridor_muffled_loop', 0.0, 0, 0.25);
        }
      }
    }
  }

  function updateSafeRoom314(dt, nowSec, playerState, computeStereoPanTo) {
    // Keep 0314 door permanently wide open at 1.28 rad!
    roomRec.doorAngle = 1.28;
    roomRec.targetDoorAngle = 1.28;
    roomRec.doorPivot.rotation.y = 1.28;

    const nowInside = (playerState.zone === 'easter_0314');
    if (nowInside && !rt.inSafeRoom) {
      rt.inSafeRoom = true;
      rt.insideFor = rt.stillFor = 0;
      audio.init();
      onEnterThreshold(rt.show === 'empty');
      if (rt.show !== 'empty') audio.setSafeRoomShelter(true);
      if (rt.show === 'dance') saveEntries(rt.entryCount += 1);
    } else if (!nowInside && rt.inSafeRoom) {
      rt.inSafeRoom = false;
      audio.setSafeRoomShelter(false);
    }

    if (rt.show === 'empty') {
      if (nowInside) {
        rt.insideFor += dt;
        rt.stillFor = playerState.measuredSpeed < 0.2 ? rt.stillFor + dt : 0;
        const stood = rt.stillFor > 0.22 || rt.insideFor > 1.15;
        // 刚刷新就冲进来，曲子可能还没解码完：最多再等两秒
        if (stood && (audio.buffers[ENTRANCE_TRACK] || rt.insideFor > 3.2)) begin();
      }
    } else if (rt.show === 'enter') entrance(dt, playerState);
    else dance(dt);
    if (nowInside && rt.show !== 'empty') keepClear(dt, playerState);

    lightRoom(nowSec);
    syncAudioMix(playerState, computeStereoPanTo);
  }

  const hit = (gain, rate) => audio.playSample(audio.pickVariant('door_pound_metal', 6), { gain, rate, wet: 0.5 });
  function begin() {
    rt.show = 'enter';
    rt.showT = 0;
    showMeshes.forEach((m) => { m.visible = true; });
    audio.playSample('safe314_spotlight_stinger', { gain: 1.0, wet: 0.28 });
    hit(0.8, 0.6);
    audio.setSafeRoomShelter(true);
    onShow();
    saveEntries(rt.entryCount = 1);
    pose(true);
  }

  // 登场：时间跟着曲子走。他背对着屋子中间，地板就按拍子接着顶，等他转过来（最多三秒）
  function entrance(dt, player) {
    let prev = rt.showT;
    rt.showT += dt;
    if (prev < CUES.pop && rt.showT >= CUES.pop && rt.inSafeRoom && facing(player) > 1 && rt.held < 3) {
      rt.showT -= BEAT; rt.held += BEAT;
      prev = CUES.again - 1e-6;
    }
    const cue = (name) => prev < CUES[name] && rt.showT >= CUES[name];
    const heard = rt.inSafeRoom ? 1 : 0.3;
    if (cue('again')) hit(0.95 * heard, 0.62);
    if (cue('pop')) audio.playSample('iron_door_slam_2', { gain: 0.9 * heard, rate: 1.25, wet: 0.3 });
    if (cue('leap')) audio.playSample('iron_door_slam_1', { gain: 1.0 * heard, rate: 1.1, wet: 0.35 });
    if (cue('shut')) audio.playSample('iron_door_slam_2', { gain: 0.8 * heard, rate: 1.4, wet: 0.2 });
    if (cue('land')) hit(1.0 * heard, 0.5);
    if (rt.showT >= CUES.dance) {
      WW.action.endTrack('314');
      floor.pose(Infinity);
      rt.itemElapsed = rt.showT - CUES.dance;
      rt.show = 'dance';
      pose();
      return;
    }
    pose(prev < CUES.pop);
    if (!rt.inSafeRoom) return;
    aim(dt, player);
    // 地板每顶一下、她落地那一下，脚底下跟着震
    const age = rt.showT - lastHit();
    const shake = 0.045 * Math.exp(-age * 8) * Math.sin(age * 62);
    camera.position.y += shake;
    camera.rotation.z += shake * 0.35;
    camera.updateMatrixWorld(true);
  }
  const lastHit = () => [CUES.land, CUES.leap, CUES.pop, CUES.again].find((c) => rt.showT >= c) ?? 0;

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
    const h = hole(), up = rt.showT < CUES.pop ? 0.1 : rt.showT < CUES.leap ? 0.35 : Math.min(1.3, 0.35 + (rt.showT - CUES.leap) * 4);
    const pitch = Math.atan2(up - 1.66, Math.hypot(player.px - h.x, player.pz - h.z));
    player.pitch += (Math.max(-0.75, pitch) - player.pitch) * Math.min(1, dt * 8);
    player.yaw += toHole(player) * Math.min(1, dt * 5);
  }
  // 他要是正站在屋子中间，地板把他顶到门那边；跳舞时也不能从她身上穿过去
  function keepClear(dt, player) {
    const h = hole(), dx = player.px - h.x, dz = player.pz - h.z, gap = Math.hypot(dx, dz);
    const room = rt.show === 'enter' ? 1.25 : 0.55;
    if (gap >= room) return;
    const go = Math.min(room - gap, dt * 4), nx = dx, nz = dz - (rt.show === 'enter' ? 0.7 : 0.05), n = Math.hypot(nx, nz) || 1;
    player.px += (nx / n) * go;
    player.pz += (nz / n) * go;
  }

  function dance(dt) {
    // Advance uninterrupted mechanical dance carousel
    rt.totalDanceTime += dt;
    rt.itemElapsed += dt;
    let curItem = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    while (rt.itemElapsed >= curItem.dur) {
      applySafeDancePose(THREE,activeAdapter,curItem,curItem.dur);
      WW.action.endTrack('314');
      rt.itemElapsed -= curItem.dur;
      rt.carouselIndex = (rt.carouselIndex + 1) % SAFE314_DANCE_CAROUSEL.length;
      curItem = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    }
    pose();
  }

  function lightRoom(nowSec) {
    const curItem = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    // Beat-synced luxury stage spotlight show (vibrant multi-color beat wash inside 0314; warm+stage doorway beacon when outside!)
    const bpmHz = (curItem.bpm || 120) / 60.0;
    const beatPulse = 0.5 + 0.5 * Math.sin(nowSec * bpmHz * Math.PI * 2);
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
      const age = rt.showT - lastHit(), staring = rt.showT >= CUES.pop && rt.showT < CUES.leap;
      const spread = rt.showT > CUES.shut - 0.24 && rt.showT < CUES.shut;   // 半空中张开的那一下也不灭
      const on = staring || spread || (age * 11.5) % 1 < 0.58;
      // 她出来以后收一点，蹿到灯跟前再收一点，不然衣服和头发全照白了
      const out = rt.showT >= CUES.leap, air = out && rt.showT < CUES.land;
      const open = rt.showT >= CUES.pop && rt.showT < CUES.shut;   // 地板掀着，地上的光圈没处落
      safeWarmLight.intensity = on ? 1.35 : 0.1;
      fixtures.forEach((f, i) => {
        f.spot.intensity = !on ? 0 : staring ? (i ? 0.8 : 13) : air ? (i ? 5 : 4) : out ? (i ? 11 : 10) : (i ? 26 : 30);
        f.beamMat.opacity = !on || (staring && i) ? 0 : 0.6;
      });
      stageFloorMat.opacity = on && !open ? 0.9 : 0;
      dancerRimFill.intensity = on ? (staring ? 1.5 : air ? 1.6 : out ? 3.5 : 7) : 0;
      doorwaySpillSpot.intensity = on ? 11.5 : 1.5;
      corridorPoolMat.opacity = on ? 0.85 : 0.2;
    } else if (rt.inSafeRoom) {
      if (safeWarmLight) safeWarmLight.intensity = 1.35;
      fixtures[0].spot.intensity = (4.8 + 1.1 * beatPulse);
      fixtures[1].spot.intensity = (5.4 + 3.2 * beatPulse);
      fixtures[2].spot.intensity = (5.4 + 3.2 * (1.0 - beatPulse));
      fixtures[0].beamMat.opacity = 0.36 + 0.10 * beatPulse;
      fixtures[1].beamMat.opacity = 0.34 + 0.16 * beatPulse;
      fixtures[2].beamMat.opacity = 0.34 + 0.16 * (1.0 - beatPulse);
      stageFloorMat.opacity = 0.72 + 0.16 * beatPulse;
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
  }

  function setCarouselIndex(idx, localSec = 0) {
    rt.carouselIndex = ((idx % SAFE314_DANCE_CAROUSEL.length) + SAFE314_DANCE_CAROUSEL.length) % SAFE314_DANCE_CAROUSEL.length;
    rt.itemElapsed = Math.max(0, localSec);
    const cur = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    rt.activeTrack = cur.track;
    pose(true);
    return getSummary();
  }

  function getSummary() {
    const cur = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    return {
      inSafeRoom: rt.inSafeRoom,
      entryCount: rt.entryCount,
      show: rt.show,
      showT: Number(rt.showT.toFixed(3)),
      stageLight: fixtures[0].spot.intensity,
      dancerY: activeAdapter.root.position.y,
      doorAngleRad: Number(roomRec.doorAngle.toFixed(3)),
      modelSource: activeAdapter.sourceKind,
      carouselIndex: rt.carouselIndex,
      carouselTotal: SAFE314_DANCE_CAROUSEL.length,
      danceCode: cur.code,
      danceId: cur.id,
      danceTitle: cur.zh,
      activeTrack: rt.activeTrack,
      leftElbowDeg: Number(rt.lastElbowsDeg.left.toFixed(1)),
      rightElbowDeg: Number(rt.lastElbowsDeg.right.toFixed(1)),
      currentMinElbowDeg: Number(rt.lastElbowsDeg.min.toFixed(1)),
      minInteriorElbowDeg: Number(rt.minObservedElbowDeg.toFixed(1)),
      leftKneeDeg: Number((rt.lastElbowsDeg.leftKnee || 160).toFixed(1)),
      rightKneeDeg: Number((rt.lastElbowsDeg.rightKnee || 160).toFixed(1)),
      leftWristTwistDeg: Number((rt.lastElbowsDeg.leftWristTwistDeg || 0).toFixed(1)),
      rightWristTwistDeg: Number((rt.lastElbowsDeg.rightWristTwistDeg || 0).toFixed(1)),
      joints: rt.lastElbowsDeg.joints || null
    };
  }

  return {
    rt,
    updateSafeRoom314,
    setCarouselIndex,
    getSummary
  };
}
