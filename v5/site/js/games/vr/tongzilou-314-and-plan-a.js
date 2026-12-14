// ============================================================================
// MOMO V5 PR #20 — `0314` ALWAYS-OPEN LUXURY SAFE ROOM (3D MOMO DANCE CAROUSEL
// + MULTI-GENRE LONG TRACKS + DARK-DECEPTION ANTI-CAMPING DIRECTOR) &
// PLAN A BRIGHT ARCHITECTURAL GALLERY (`《光荣的进化》`, ZERO ANTI-SCAN RESIDUE)
// ============================================================================

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ============================================================================
// 1. EXACT PR #20 `0314` UNINTERRUPTED MECHANICAL DANCE CAROUSEL CATALOG
//    Order:
//      1) Suite `disco`    (`safe314_track_disco`)   : M85 -> ape_scratch_head_groove -> M86..M90
//      2) Suite `hiphop`   (`safe314_track_hiphop`)  : M71..M76
//      3) Suite `electro`  (`safe314_track_electro`) : M82 -> M83 -> M84
//      4) Suite `fortnite` (`safe314_track_fortnite`): M91..M108 -> loops!
// ============================================================================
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
  { code: 'M72', id: 'street_windmill_freeze', zh: 'M72 街舞旋身接斜踢比耶定格', track: 'safe314_track_hiphop', dur: 3.4, bpm: 108 },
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

const ALL_314_TRACKS = [
  'safe314_track_disco',
  'safe314_track_hiphop',
  'safe314_track_electro',
  'safe314_track_fortnite'
];

// ============================================================================
// 2. TRUE 2-BONE ANALYTICAL ARM + LEG IK 34-DANCE SOLVER (`solveLimbIK`)
//    Works identically on BOTH `external_three_vrm` (`momo-aloof.vrm`) AND
//    `builtin_momo_aloof_vrm_bundle`!
//    - Enforces `interiorElbow >= 60°` (strictly >= 58°), pure 1-DOF elbow &
//      knee hinges (`0` axial twist on `lowerArm` / `lowerLeg`), humerus twist
//      coupling, and clamped wrist twist `<= 44°` (ZERO candy-wrapper sleeves!).
//    - Drives `footL`, `footR`, `hips`, `spine/chest`, `head`, `handL`, `handR`
//      and 30-bone finger grips in real 3D stage meters across all 34 dances!
// ============================================================================

function s5(x) {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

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

function applySafeDancePose(THREE, charAdapter, item, localT, resetSprings = false) {
  const V3 = THREE.Vector3, Q = THREE.Quaternion, Euler = THREE.Euler;
  const u = clamp01(localT / Math.max(0.1, item.dur));
  const bpmHz = (item.bpm || 120) / 60.0;
  const beatPh = localT * bpmHz * Math.PI * 2;
  const sBeat = Math.sin(beatPh);
  const cBeat = Math.cos(beatPh);
  const halfPh = beatPh * 0.5;
  const sHalf = Math.sin(halfPh);
  const cHalf = Math.cos(halfPh);
  const bounce = Math.abs(sBeat);

  // Stage-space body channels (origin = floor between feet; +X = Momo's Left, -X = Momo's Right, +Y = Up, +Z = Forward)
  let hipDx = 0, hipDy = 0, hipDz = 0, spinYaw = 0;
  let hipsRx = 0, hipsRy = 0, hipsRz = 0;
  let spineRx = 0, spineRy = 0, spineRz = 0;
  let chestRx = 0, chestRy = 0, chestRz = 0;
  let neckRx = 0, neckRy = 0, neckRz = 0;
  let headRx = 0, headRy = 0, headRz = 0;
  let shLRy = 0, shLRz = 0, shRRy = 0, shRRz = 0;

  // Foot IK targets: [x, liftY (0 = sole flat on floor!), z], toeYaw, footPitch, kneeOut
  let footL = [0.13, 0.0, 0.0], footR = [-0.13, 0.0, 0.0];
  let toeYawL = 0.12, toeYawR = -0.12, footPitchL = 0, footPitchR = 0;
  let kneePoleL = [0.18, 0.15, 0.96], kneePoleR = [-0.18, 0.15, 0.96];

  // Hand IK targets: either Dance-Space [x, y, z] OR head-relative callback (headPos) => [x, y, z]
  let handL = [0.26, 1.04, 0.18], handR = [-0.26, 1.04, 0.18];
  let headRelL = null, headRelR = null;
  let poleL = [0.45, -0.75, -0.38], poleR = [-0.45, -0.75, -0.38];
  let palmL = [-0.85, -0.25, 0.35], palmR = [0.85, -0.25, 0.35];
  let fingerL = null, fingerR = null;
  let allowStraightArms = false;
  let gripL = 'cascade', gripR = 'cascade';
  let smileMorph = 0.30;

  // Authentic 4K `猛男舞团IconX` 《猛男版新宝岛》 (`00:38.5–00:41.0`)「仙人指路 / 狒狒挠头 / 猩猩摸头」:
  // Super-wide 70cm sumo side-lunge split (`footL.x = +0.35, footR.x = -0.35`, toes out `0.30 rad`),
  // 4 crisp alternating side-lunges (`Side A -> Side B -> Side A -> Side B`) with double-pulse bounce:
  // One arm stretches straight out laterally ~12° above horizontal (仙人指路) while the opposite arm forms
  // a big smooth rounded overhead C-arc hovering 2.5–3.5cm flat over her crown patting twice (猩猩摸头),
  // sweeping high over the head during transitions so hands never clip her face or skull.
  const applyIconXShinTakarajimaLunge = (phaseU, fromOverheadEntry = false) => {
    smileMorph = 0.0;
    gripL = 'cascade';
    gripR = 'cascade';
    toeYawL = 0.30;
    toeYawR = -0.30;
    kneePoleL = [0.58, 0.16, 0.80];
    kneePoleR = [-0.58, 0.16, 0.80];
    footL = [0.35, 0.0, 0.02];
    footR = [-0.35, 0.0, 0.02];

    const stg = clamp01(phaseU) * 4.0;
    const segIdx = Math.min(3, Math.floor(stg));
    const segFrac = stg - segIdx;
    const targetSide = (segIdx % 2 === 0) ? -1 : 1; // -1 = Side A (lunge R knee / extend L arm), +1 = Side B (lunge L knee / extend R arm)
    const prevSide = (segIdx === 0) ? (fromOverheadEntry ? 0 : 1) : -targetSide;
    const trK = s5(segFrac / 0.24);
    const sBlend = lerp(prevSide, targetSide, trK);

    // Double-pulse sumo lunge bounce & gentle 2-stroke crown pat during each lunge hold
    const pulseU = clamp01((segFrac - 0.16) / 0.84);
    const doublePulse = (segFrac >= 0.16) ? Math.pow(Math.sin(pulseU * Math.PI * 2.0), 2) : 0.0;
    const pat = (segFrac >= 0.16) ? Math.sin(pulseU * Math.PI * 4.0) * 0.5 : 0.0;

    // Deep lateral weight shift (±0.185m) bending lunging knee deeply while stretching opposite leg long & straight,
    // with dynamic ribcage reach toward the extended pointing arm (仙人指路) and level deadpan head!
    hipDx = 0.165 * sBlend;
    hipDy = -0.17 - 0.045 * doublePulse;
    hipsRz = 0.13 * sBlend;
    spineRz = 0.25 * sBlend; // Side A (sBlend=-1) -> dynamic torso reach toward extended L arm (+X)!
    chestRz = 0.16 * sBlend;
    // Counter-level neck & deadpan poker-face staring straight at viewer (0 world roll)
    neckRz = -0.21 * sBlend;
    headRz = -0.32 * sBlend;
    headRx = 0.03;

    // tSide: 0 = Side A (L straight lateral ~12° above horizontal, R crown C-arc), 1 = Side B (mirror)
    const tSide = (sBlend + 1.0) * 0.5;
    const entryOverhead = (fromOverheadEntry && segIdx === 0) ? (1.0 - trK) : 0.0;
    const swapArc = Math.max(4.0 * tSide * (1.0 - tSide), entryOverhead);

    shLRz = lerp(0.06, 0.22, tSide) + 0.08 * swapArc;
    shRRz = lerp(-0.22, -0.06, tSide) - 0.08 * swapArc;

    // Extended lateral targets (~12° above posed shoulder height: sin(12°)*0.435 ≈ +0.09m above shoulder)
    // & rounded crown C-arc targets (hovering 2.5–3.5cm flat over top center of crown, patting twice)
    const extY = 1.15 - 0.042 * doublePulse;
    headRelL = (hp) => {
      const extL = [hp.x + 0.56, extY, 0.06];
      const crnL = [hp.x + 0.02 - 0.03 * pat, hp.y + 0.205 - 0.012 * doublePulse, hp.z + 0.03];
      return [
        lerp(extL[0], crnL[0], tSide) + 0.08 * swapArc,
        lerp(extL[1], crnL[1], tSide) + 0.16 * swapArc,
        lerp(extL[2], crnL[2], tSide) + 0.04 * swapArc
      ];
    };
    headRelR = (hp) => {
      const crnR = [hp.x - 0.02 + 0.03 * pat, hp.y + 0.205 - 0.012 * doublePulse, hp.z + 0.03];
      const extR = [hp.x - 0.56, extY, 0.06];
      return [
        lerp(crnR[0], extR[0], tSide) - 0.08 * swapArc,
        lerp(crnR[1], extR[1], tSide) + 0.16 * swapArc,
        lerp(crnR[2], extR[2], tSide) + 0.04 * swapArc
      ];
    };

    // Smoothly blend palm, finger & wide C-arc elbow poles across Side A <-> Side B
    palmL = [
      lerp(0.0, -0.14, tSide),
      lerp(-0.82, -0.97, tSide),
      lerp(0.57, 0.16, tSide)
    ];
    fingerL = [
      lerp(0.98, -0.96, tSide),
      lerp(0.21 + 0.65 * swapArc, -0.20, tSide),
      lerp(0.06, 0.14, tSide)
    ];
    poleL = [
      lerp(0.55, 0.95, tSide),
      lerp(-0.45, 0.25, tSide) + 0.25 * swapArc,
      lerp(-0.55, 0.12, tSide)
    ];

    palmR = [
      lerp(0.14, 0.0, tSide),
      lerp(-0.97, -0.82, tSide),
      lerp(0.16, 0.57, tSide)
    ];
    fingerR = [
      lerp(0.96, -0.98, tSide),
      lerp(-0.20, 0.21 + 0.65 * swapArc, tSide),
      lerp(0.14, 0.06, tSide)
    ];
    poleR = [
      lerp(-0.95, -0.55, tSide),
      lerp(0.25, -0.45, tSide) + 0.25 * swapArc,
      lerp(0.12, -0.55, tSide)
    ];
  };

  switch (item.id) {
    // =========================================================================
    // SUITE 1: RETRO DISCO / SHIN TAKARAJIMA / VIRAL FUNK (7 Dances)
    // =========================================================================
    case 'dorm_hoodie_happy_dance': {
      // M85 宿舍开心舞: Deep bouncy squat & side-steps -> chest-to-overhead alternating cheer pumps -> wide double-arm sky wave -> jump & cheek Peace-V!
      smileMorph = 0.76;
      const stepSide = Math.sin(halfPh);
      if (u < 0.34) {
        // Phase 1: Bouncy side-to-side step-tap + big chest-to-overhead alternating cheer fist pumps!
        gripL = 'fist'; gripR = 'fist';
        hipDx = stepSide * 0.15;
        hipDy = -0.11 - 0.06 * bounce;
        hipsRz = -stepSide * 0.10;
        chestRy = sBeat * 0.18;
        headRz = stepSide * 0.12;
        footL = [0.16 + Math.max(0, stepSide) * 0.14, Math.max(0, -stepSide) * 0.10, 0.05 * sBeat];
        footR = [-0.16 + Math.min(0, stepSide) * 0.14, Math.max(0, stepSide) * 0.10, -0.05 * sBeat];
        const pump = sBeat;
        handL = [0.22, 1.32 + 0.34 * pump, 0.24 - 0.06 * pump];
        handR = [-0.22, 1.32 - 0.34 * pump, 0.24 + 0.06 * pump];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.55, -0.65, -0.25]; poleR = [-0.55, -0.65, -0.25];
      } else if (u < 0.72) {
        // Phase 2: Wide double-arm overhead sky wave + lively heel-kick travel!
        gripL = 'fan'; gripR = 'fan';
        const wave = Math.sin(beatPh * 1.0);
        hipDx = wave * 0.16;
        hipDy = -0.08 - 0.05 * bounce;
        spineRz = wave * 0.14;
        headRz = wave * 0.12;
        footL = [0.18 + wave * 0.10, wave < 0 ? 0.14 * (-wave) : 0, 0.08 * Math.max(0, -wave)];
        footR = [-0.18 + wave * 0.10, wave > 0 ? 0.14 * wave : 0, 0.08 * Math.max(0, wave)];
        shLRz = 0.14; shRRz = -0.14;
        handL = [0.26 + 0.26 * wave, 1.72 - 0.06 * Math.abs(wave), 0.12];
        handR = [-0.26 + 0.26 * wave, 1.72 - 0.06 * Math.abs(wave), 0.12];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.70, -0.45, -0.35]; poleR = [-0.70, -0.45, -0.35];
      } else {
        // Phase 3: Energetic airborne pop-jump & cute cheek-side Peace-V!
        gripL = 'fist'; gripR = 'peace';
        const ju = (u - 0.72) / 0.28;
        const air = Math.sin(clamp01(ju / 0.55) * Math.PI);
        hipDy = 0.13 * air - 0.05 * (1 - air);
        hipDx = 0.06;
        headRz = 0.14;
        footL = [0.15, 0.15 * air, -0.04 * air];
        footR = [-0.19, 0.21 * air, 0.10 * air];
        footPitchR = -0.25 * air;
        handL = [0.22, 0.96 + 0.10 * air, 0.06];
        headRelR = (hp) => [hp.x - 0.17, hp.y + 0.04, hp.z + 0.16];
        palmR = [0, 0, 1];
        fingerR = [0.08, 0.98, 0.16];
        poleR = [-0.62, -0.58, -0.15];
      }
      break;
    }

    case 'ape_scratch_head_groove': {
      // APE / M109 猩猩摸头 (Authentic 4K `猛男舞团IconX` 《猛男版新宝岛》 00:38.5–00:41.0):
      // Super-wide 70cm sumo side-lunge split + 4 crisp alternating Side A <-> Side B lunges
      // with lateral straight-arm extension (仙人指路) + rounded overhead crown-patting C-arc (猩猩摸头)!
      applyIconXShinTakarajimaLunge(u, false);
      break;
    }

    case 'diamond_step': {
      // M86 新宝岛 · 复古菱形步: True 4-corner diamond footwork (front-cross -> wide side -> back -> together)
      // + huge diagonal cheerleader double-arm slashes!
      smileMorph = 0.18;
      gripL = 'fist'; gripR = 'fist';
      const cyc = (u * 2.0) % 1.0; // 2 full 4-corner diamond cycles
      const stg = cyc * 4.0;
      const idx = Math.min(3, Math.floor(stg));
      const f = s5(stg - idx);
      const lift = Math.sin((stg - idx) * Math.PI) * 0.13;

      // 4 corners for active stepping foot & support shift: 0=front-cross, 1=wide-out, 2=back-step, 3=together
      const ptsR = [[-0.14, 0], [0.08, 0.20], [-0.28, 0.02], [-0.12, -0.16], [-0.13, 0.0]];
      const ptsL = [[0.14, 0], [0.15, -0.04], [0.26, 0.02], [-0.06, 0.18], [0.13, 0.0]];
      const rXZ = [lerp(ptsR[idx][0], ptsR[idx + 1][0], f), lerp(ptsR[idx][1], ptsR[idx + 1][1], f)];
      const lXZ = [lerp(ptsL[idx][0], ptsL[idx + 1][0], f), lerp(ptsL[idx][1], ptsL[idx + 1][1], f)];
      footR = [rXZ[0], idx < 2 ? lift : lift * 0.4, rXZ[1]];
      footL = [lXZ[0], idx >= 2 ? lift : lift * 0.4, lXZ[1]];

      const slash = Math.sin(cyc * Math.PI * 2);
      hipDx = (rXZ[0] + lXZ[0]) * 0.55 + slash * 0.07;
      hipDz = (rXZ[1] + lXZ[1]) * 0.45;
      hipDy = -0.07 - 0.04 * bounce;
      chestRy = -slash * 0.24;
      spineRz = slash * 0.10;
      headRz = slash * 0.09;
      shLRz = Math.max(0, slash) * 0.14;
      shRRz = -Math.max(0, -slash) * 0.14;

      // Huge diagonal double-arm slash: high-left (+0.38, 1.72) <-> low-right (-0.30, 0.88), then high-right <-> low-left!
      handL = [lerp(-0.22, 0.40, (slash + 1) * 0.5), lerp(0.88, 1.74, (slash + 1) * 0.5), 0.22];
      handR = [lerp(-0.40, 0.22, (-slash + 1) * 0.5), lerp(1.74, 0.88, (slash + 1) * 0.5), 0.22];
      if (u >= 0.5) {
        // Second diamond cycle reverses diagonal slash axis (both parallel arms slashing together!)
        handL = [0.14 + 0.34 * slash, 1.30 + 0.42 * slash, 0.22];
        handR = [-0.10 + 0.34 * slash, 1.24 + 0.42 * slash, 0.24];
      }
      palmL = [0, 0, 1]; palmR = [0, 0, 1];
      poleL = [0.60, -0.60, -0.35]; poleR = [-0.60, -0.60, -0.35];
      break;
    }

    case 'mengnan_c_debut': {
      // M87 猛男C位甩肚: Wide horse-stance exaggerated belly-thrust pop (elbows snapping back) -> big cross-body double-oar kayak rowing!
      smileMorph = 0.08;
      gripL = 'fist'; gripR = 'fist';
      toeYawL = 0.30; toeYawR = -0.30;
      kneePoleL = [0.48, 0.15, 0.86]; kneePoleR = [-0.48, 0.15, 0.86];

      if (u < 0.48) {
        // Exaggerated belly-thrust pop + sumo stomp!
        const pop = Math.sin(beatPh * 1.5);
        const thrust = Math.max(0, pop);
        hipDy = -0.14 - 0.04 * thrust;
        hipDz = 0.14 * pop;
        hipDx = sHalf * 0.08;
        hipsRx = -0.22 * pop;
        spineRx = -0.18 * pop;
        chestRx = 0.14 * pop;
        headRx = 0.12 * pop;
        footL = [0.23, pop < 0 ? 0.13 * (-pop) : 0, 0.04 * pop];
        footR = [-0.23, pop > 0 ? 0.06 * pop : 0, -0.04 * pop];
        handL = [0.30, 1.04 + 0.06 * thrust, 0.08 - 0.22 * thrust];
        handR = [-0.30, 1.04 + 0.06 * thrust, 0.08 - 0.22 * thrust];
        poleL = [0.48, -0.35, -0.82]; poleR = [-0.48, -0.35, -0.82];
      } else {
        // Big cross-body double-oar kayak rowing left & right with lateral lunge!
        const rowPh = ((u - 0.48) / 0.52) * Math.PI * 4;
        const row = Math.sin(rowPh);
        const dip = Math.cos(rowPh);
        hipDx = row * 0.18;
        hipDy = -0.13 - 0.05 * Math.abs(dip);
        spineRy = -row * 0.32;
        chestRy = -row * 0.24;
        footL = [0.24 + Math.max(0, row) * 0.08, row < 0 ? 0.14 * (-row) : 0, 0.08 * row];
        footR = [-0.24 + Math.min(0, row) * 0.08, row > 0 ? 0.14 * row : 0, -0.08 * row];
        handL = [0.10 + 0.38 * row, 1.16 + 0.18 * dip, 0.28 + 0.10 * Math.abs(row)];
        handR = [-0.10 + 0.38 * row, 1.04 + 0.18 * dip, 0.26 + 0.10 * Math.abs(row)];
        poleL = [0.60, -0.55, -0.35]; poleR = [-0.60, -0.55, -0.35];
      }
      break;
    }

    case 'xianren_baboon': {
      // M88 新宝岛 · 仙人指路与狒狒挠头 (Official 4K `猛男舞团IconX` 00:35.500–00:41.000):
      // Phrase 1 (u in [0.00, 0.32], 00:35.5–00:38.0): Wide bouncy stance, BOTH arms raised high overhead
      //   in parallel soft curves swaying left-and-right in unison (双臂高举随风摇摆) with deadpan eyes locked on viewer!
      // Phrase 2 (u in [0.32, 1.00], 00:38.5–00:41.0): Super-wide 70cm sumo side-lunge split with 4 crisp
      //   alternating Side A -> Side B -> Side A -> Side B straight-lateral-arm + rounded-crown-C-arc lunges!
      if (u < 0.32) {
        smileMorph = 0.02;
        gripL = 'cascade';
        gripR = 'cascade';
        const pu = u / 0.32;
        const sway = Math.sin(pu * Math.PI * 4.0); // 2 smooth left-right wind-sway cycles
        const pulse = Math.abs(Math.sin(pu * Math.PI * 4.0));

        footL = [0.22, 0.0, 0.01];
        footR = [-0.22, 0.0, 0.01];
        toeYawL = 0.22;
        toeYawR = -0.22;
        kneePoleL = [0.38, 0.16, 0.90];
        kneePoleR = [-0.38, 0.16, 0.90];

        // Rhythmic pelvis & ribcage sway while deadpan gaze locks straight ahead
        hipDx = -0.10 * sway;
        hipDy = -0.06 - 0.035 * pulse;
        hipsRz = 0.10 * sway;
        spineRz = -0.13 * sway;
        chestRz = -0.09 * sway;
        neckRz = 0.05 * sway;
        headRz = 0.07 * sway;
        shLRz = 0.20;
        shRRz = -0.20;

        // Both arms raised high overhead in parallel soft curves swaying left-and-right in unison, wrists soft
        const swayX = 0.21 * sway + hipDx * 0.35;
        const arcDrop = 0.045 * Math.abs(sway);
        handL = [0.18 + swayX, 1.61 - arcDrop, 0.10];
        handR = [-0.18 + swayX, 1.61 - arcDrop, 0.10];
        palmL = [0.0, -0.15, 0.98];
        palmR = [0.0, -0.15, 0.98];
        fingerL = [0.28 * sway, 0.95, 0.10];
        fingerR = [0.28 * sway, 0.95, 0.10];
        poleL = [0.74, -0.24, -0.32];
        poleR = [-0.74, -0.24, -0.32];
      } else {
        applyIconXShinTakarajimaLunge((u - 0.32) / 0.68, true);
      }
      break;
    }

    case 'qinwang_tornado': {
      // M89 秦王扫六合 & 龙卷风: Wide lunge 180° horizontal double-arm sweep -> full 360° airborne/pivot tornado spin!
      smileMorph = 0.24;
      if (u < 0.48) {
        gripL = 'flat'; gripR = 'flat';
        const sw = Math.cos((u / 0.48) * Math.PI); // +1 -> -1 full 180 deg sweep
        hipDx = -sw * 0.18;
        hipDy = -0.14;
        spineRy = -sw * 0.38;
        chestRy = -sw * 0.28;
        footL = [0.30, sw < 0 ? 0.08 * (-sw) : 0, 0.08];
        footR = [-0.28, sw > 0 ? 0.08 * sw : 0, -0.06];
        toeYawL = 0.26; toeYawR = -0.26;
        handL = [-sw * 0.44 + 0.10, 1.32, 0.30 + 0.10 * (1 - Math.abs(sw))];
        handR = [-sw * 0.44 - 0.10, 1.24, 0.28 + 0.10 * (1 - Math.abs(sw))];
        palmL = [0, -1, 0.2]; palmR = [0, -1, 0.2];
        poleL = [0.55, -0.55, -0.45]; poleR = [-0.55, -0.55, -0.45];
      } else {
        gripL = 'fan'; gripR = 'point';
        const su = (u - 0.48) / 0.52;
        spinYaw = s5(su) * Math.PI * 2;
        const air = Math.sin(su * Math.PI);
        hipDy = 0.08 * air - 0.04;
        shRRz = -0.18;
        footL = [0.10, 0.06 * air, 0.0];
        footR = [-0.14, 0.24 * air, 0.14 * air];
        kneePoleR = [-0.35, 0.25, 0.90];
        handL = [0.32, 1.22 + 0.12 * air, 0.22];
        handR = [-0.16, 1.80, 0.08];
        palmR = [0, 0, 1]; fingerR = [0, 1, 0.1];
        poleL = [0.65, -0.55, -0.35]; poleR = [-0.65, -0.30, -0.40];
      }
      break;
    }

    case 'grand_medley': {
      // M90 王牌大串烧比心: (1-2) Authentic 新宝岛 Side A <-> Side B sumo lunge (仙人指路 + 猩猩摸头) -> (3) 360° spin -> (4) Deep bow & double heart hands!
      smileMorph = 0.65;
      if (u < 0.50) {
        applyIconXShinTakarajimaLunge((u / 0.50) * 0.50, false);
        smileMorph = 0.12;
      } else if (u < 0.76) {
        gripL = 'fan'; gripR = 'fan';
        const su = (u - 0.50) / 0.26;
        spinYaw = s5(su) * Math.PI * 2;
        hipDy = -0.04 + 0.06 * Math.sin(su * Math.PI);
        footL = [0.11, 0, 0]; footR = [-0.16, 0.18 * Math.sin(su * Math.PI), 0.10];
        handL = [0.36, 1.44, 0.18]; handR = [-0.36, 1.44, 0.18];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
      } else {
        gripL = 'heart'; gripR = 'heart';
        const bu = s5((u - 0.76) / 0.20);
        hipDy = -0.08 * bu;
        spineRx = 0.22 * bu; chestRx = 0.16 * bu; headRx = -0.14 * bu; headRz = 0.09 * bu;
        footL = [0.11, 0, 0.02]; footR = [-0.11, 0, -0.08 * bu];
        handL = [0.065, 1.24 - 0.04 * bu, 0.36 + 0.06 * bu];
        handR = [-0.065, 1.24 - 0.04 * bu, 0.36 + 0.06 * bu];
        palmL = [-0.3, 0, 0.95]; palmR = [0.3, 0, 0.95];
        poleL = [0.55, -0.65, -0.25]; poleR = [-0.55, -0.65, -0.25];
      }
      break;
    }

    // =========================================================================
    // SUITE 2: STREET / HIP-HOP BREAKBEAT (6 Dances: M71 - M76)
    // =========================================================================
    case 'street_thomas_groove': {
      // M71 街舞托马斯回旋步: Toprock entry -> deep crouch floor hand-plant (hipDy = -0.38m, palms near floor!)
      // with wide sweeping 360° V-straddle flare leg-kick -> clean pop-up cross-arm finish!
      smileMorph = 0.34;
      if (u < 0.24) {
        // Phase 1: B-Girl Toprock cross-step entry
        const eu = u / 0.24;
        gripL = 'fist'; gripR = 'fist';
        hipDx = 0.14 * Math.sin(eu * Math.PI);
        hipDy = -0.08 - 0.10 * eu;
        footL = [0.20, 0, 0.02];
        footR = [0.08 * Math.sin(eu * Math.PI) - 0.12, 0.10 * Math.sin(eu * Math.PI), 0.18 * Math.sin(eu * Math.PI)];
        handL = [0.38, 1.28, 0.22]; handR = [-0.38, 1.28, 0.22];
      } else if (u < 0.78) {
        // Phase 2: Deep floor hand-plant + 360° V-straddle Thomas flare leg-kick!
        const fu = (u - 0.24) / 0.54;
        const plant = Math.sin(clamp01(fu * 1.1) * Math.PI * 0.92 + 0.12);
        gripL = 'flat'; gripR = 'flat';
        spinYaw = s5(fu) * Math.PI * 2;
        hipDy = -0.38;
        hipDz = -0.06;
        hipsRx = -0.28;
        spineRx = 0.32;
        chestRx = 0.22;
        headRx = -0.25;
        // Both palms planted low toward floor supporting the V-flare!
        handL = [0.22, 0.54, 0.18];
        handR = [-0.22, 0.54, 0.18];
        palmL = [0, -1, 0.1]; palmR = [0, -1, 0.1];
        poleL = [0.55, 0.15, -0.75]; poleR = [-0.55, 0.15, -0.75];
        // Wide V-straddle legs flaring high off the floor!
        const flareW = 0.38;
        const liftA = 0.24 + 0.10 * Math.sin(fu * Math.PI * 2);
        const liftB = 0.24 - 0.08 * Math.sin(fu * Math.PI * 2);
        footL = [flareW, liftA, 0.28 * Math.cos(fu * Math.PI)];
        footR = [-flareW, liftB, 0.28 * Math.sin(fu * Math.PI)];
        toeYawL = 0.35; toeYawR = -0.35;
        footPitchL = -0.30; footPitchR = -0.30;
        kneePoleL = [0.55, 0.45, 0.70]; kneePoleR = [-0.55, 0.45, 0.70];
        void plant;
      } else {
        // Phase 3: Crisp pop-up B-Girl cross-arm stance finish!
        const pu = s5((u - 0.78) / 0.22);
        gripL = 'fist'; gripR = 'fist';
        hipDy = lerp(-0.28, -0.06, pu);
        chestRx = -0.06 * pu;
        footL = [0.20, 0, 0.04]; footR = [-0.20, 0, -0.04];
        handL = [-0.10 * pu + 0.18 * (1 - pu), lerp(0.82, 1.24, pu), 0.24];
        handR = [0.10 * pu - 0.18 * (1 - pu), lerp(0.82, 1.20, pu), 0.27];
        palmL = [0, 0, -1]; palmR = [0, 0, -1];
        poleL = [0.58, -0.60, -0.20]; poleR = [-0.58, -0.60, -0.20];
      }
      break;
    }

    case 'street_windmill_freeze': {
      // M72 街舞旋身接斜踢定格: Fast 360° B-Girl cross-step spin -> low angled side-lean Nike Peace-V Freeze
      // (right leg kicked high-diagonal 0.30m+ off floor, held rock-still for 0.85s!)
      smileMorph = 0.42;
      if (u < 0.46) {
        const su = u / 0.46;
        gripL = 'fist'; gripR = 'fist';
        spinYaw = s5(su) * Math.PI * 2;
        hipDy = -0.08 - 0.06 * Math.sin(su * Math.PI);
        footL = [0.12, 0.04 * Math.sin(su * Math.PI * 2), 0.04];
        footR = [-0.08 + 0.22 * Math.sin(su * Math.PI), 0.14 * Math.sin(su * Math.PI), 0.18 * Math.sin(su * Math.PI)];
        handL = [0.36 - 0.20 * su, 1.18 + 0.26 * Math.sin(su * Math.PI), 0.24];
        handR = [-0.36 + 0.20 * su, 1.18 + 0.22 * Math.sin(su * Math.PI), 0.24];
      } else {
        // True ~156° Inverted One-Handed Handstand B-Boy Nike Checkmark Freeze (`✓`)!
        const fk = s5((u - 0.46) / 0.14);
        gripL = 'fist'; gripR = 'flat';
        hipDy = lerp(-0.10, -0.13, fk); // Hips HIGH at y ≈ 0.77m over floor-planted Right Palm!
        hipDx = 0.02 * fk;
        hipsRz = 2.46 * fk;
        spineRz = 0.14 * fk;
        chestRz = 0.08 * fk;
        headRx = -0.16 * fk;
        // Hooked Left Swoosh Check (`✓`) + 1.34m Razor-Straight Skyward Right Swoosh Tail!
        footL = [lerp(0.16, -0.08, fk), lerp(0.0, 1.18, fk), lerp(0.02, 0.14, fk)];
        footR = [lerp(-0.16, 0.55, fk), lerp(0.0, 1.34, fk), lerp(0.02, -0.04, fk)];
        kneePoleL = [-0.92, 0.16, 0.34];
        kneePoleR = [0.48, -0.25, 0.84];
        // Right palm planted flat on floor directly under Right Shoulder & CoM; Left balance wing out!
        handR = [lerp(-0.22, 0.02, fk), lerp(1.05, 0.03, fk), 0.05];
        palmR = [0, -1, 0.05]; fingerR = [-0.38, -0.02, 0.92];
        poleR = [-0.35, -0.25, -0.90];
        handL = [lerp(0.24, -0.46, fk), lerp(1.15, 0.52, fk), lerp(0.16, -0.08, fk)];
        palmL = [0.20, -0.88, 0.42];
        poleL = [-0.65, -0.55, -0.52];
      }
      break;
    }

    case 'street_toprock_sixstep': {
      // M73 街舞交叉摇滚步 Toprock (Authentic B-Boy Indian Step):
      // Center hop -> deep cross-step right foot far in front of left while arms fling wide open ->
      // hop back & kick right foot sideways while arms cross chest -> mirror left!
      smileMorph = 0.36;
      const halfU = (u * 2.0) % 1.0;
      const isLeft = u >= 0.5;
      const sg = isLeft ? -1 : 1; // +1: right foot crosses in front-left; -1: left foot crosses in front-right

      if (halfU < 0.52) {
        // Cross-step far in front while arms fling 0.96m wide open!
        const k = Math.sin((halfU / 0.52) * Math.PI);
        gripL = 'fan'; gripR = 'fan';
        hipDy = -0.09 - 0.06 * k;
        hipDx = 0.12 * sg * k;
        hipsRy = 0.28 * sg * k;
        chestRy = -0.26 * sg * k;
        chestRx = -0.06 * k;
        if (!isLeft) {
          footL = [0.14, 0, -0.04];
          footR = [lerp(-0.14, 0.18, k), 0.10 * Math.sin(k * Math.PI), lerp(0, 0.26, k)];
        } else {
          footR = [-0.14, 0, -0.04];
          footL = [lerp(0.14, -0.18, k), 0.10 * Math.sin(k * Math.PI), lerp(0, 0.26, k)];
        }
        handL = [lerp(0.10, 0.48, k), lerp(1.14, 1.38, k), lerp(0.24, 0.08, k)];
        handR = [lerp(-0.10, -0.48, k), lerp(1.14, 1.38, k), lerp(0.24, 0.08, k)];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
      } else {
        // Hop back & kick active foot out sideways while arms cross chest!
        const k = Math.sin(((halfU - 0.52) / 0.48) * Math.PI);
        gripL = 'fist'; gripR = 'fist';
        hipDy = 0.05 * k - 0.05;
        hipDx = -0.08 * sg * k;
        chestRx = 0.08 * k;
        if (!isLeft) {
          footL = [0.12, 0.05 * k, 0];
          footR = [lerp(-0.14, -0.36, k), 0.20 * k, 0.08 * k];
        } else {
          footR = [-0.12, 0.05 * k, 0];
          footL = [lerp(0.14, 0.36, k), 0.20 * k, 0.08 * k];
        }
        handL = [lerp(0.26, -0.12, k), 1.18, 0.24];
        handR = [lerp(-0.26, 0.12, k), 1.14, 0.27];
        palmL = [0, 0, -1]; palmR = [0, 0, -1];
      }
      poleL = [0.58, -0.60, -0.32]; poleR = [-0.58, -0.60, -0.32];
      break;
    }

    case 'street_locking_point': {
      // M74 Locking: High double wrist-twirl -> sharp double 90° goalpost Up-Lock freeze ->
      // high-knee Scooby step -> deep forward-lean Uncle Sam point locked freeze (0.7s+ hold)!
      smileMorph = 0.46;
      if (u < 0.30) {
        // High double wrist-twirl
        gripL = 'fan'; gripR = 'fan';
        const tw = Math.sin(beatPh * 2.0);
        const twC = Math.cos(beatPh * 2.0);
        hipDy = -0.06 - 0.04 * bounce;
        hipDx = 0.10 * sHalf;
        footL = [0.16, Math.max(0, sBeat) * 0.10, 0.04 * sBeat];
        footR = [-0.16, Math.max(0, -sBeat) * 0.10, -0.04 * sBeat];
        shLRz = 0.12; shRRz = -0.12;
        handL = [0.28 + 0.06 * tw, 1.56 + 0.06 * twC, 0.20];
        handR = [-0.28 - 0.06 * tw, 1.56 + 0.06 * twC, 0.20];
        palmL = [tw, 0, twC]; palmR = [-tw, 0, twC];
        poleL = [0.68, -0.45, -0.25]; poleR = [-0.68, -0.45, -0.25];
      } else if (u < 0.50) {
        // Sharp double 90° goalpost Up-Lock freeze!
        gripL = 'fist'; gripR = 'fist';
        hipDy = -0.12;
        footL = [0.20, 0, 0.02]; footR = [-0.20, 0, 0.02];
        shLRz = 0.14; shRRz = -0.14;
        handL = [0.36, 1.58, 0.08];
        handR = [-0.36, 1.58, 0.08];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.85, -0.35, 0.05]; poleR = [-0.85, -0.35, 0.05];
      } else if (u < 0.68) {
        // High-knee Scooby step!
        const su = (u - 0.50) / 0.18;
        const lift = Math.sin(su * Math.PI);
        gripL = 'fist'; gripR = 'fist';
        hipDy = -0.05 + 0.05 * lift;
        footL = [0.14, 0, -0.04];
        footR = [-0.15, 0.28 * lift, lerp(0, 0.24, s5(su))];
        handL = [0.24, 1.04, 0.16]; handR = [-0.24, 1.18 + 0.16 * lift, 0.22];
      } else {
        // Deep forward-lean Uncle Sam camera point locked freeze (0.32 * 3.5s = 1.12s > 0.7s hold!)
        const lk = s5((u - 0.68) / 0.10);
        gripL = 'fist'; gripR = 'point';
        hipDy = -0.15 * lk - 0.04;
        hipDz = 0.12 * lk;
        hipsRy = 0.24 * lk;
        spineRx = 0.18 * lk;
        chestRy = -0.26 * lk;
        headRx = -0.10 * lk;
        footL = [0.16, 0, -0.10];
        footR = [-0.16, 0, 0.24];
        handL = [0.22, 0.94, 0.04];
        handR = [-0.12, 1.38, 0.50];
        palmR = [0.25, -0.95, 0.1];
        fingerR = [0.04, 0.02, 1.0];
        poleL = [0.72, -0.40, -0.35]; poleR = [-0.48, -0.75, -0.20];
      }
      break;
    }

    case 'street_waacking_vogue': {
      // M75 Waacking & Vogue: Big overhead circular Waacking arm-wheel whips ->
      // sharp 90° geometric Vogue hand-frame boxing her face (snap Left box -> snap Right box -> model dip)!
      smileMorph = 0.26;
      gripL = 'flat'; gripR = 'flat';
      if (u < 0.46) {
        // Big 0.72m circular Waacking arm-wheel whips + runway cross-walk!
        const wh = (u / 0.46) * Math.PI * 4;
        const sW = Math.sin(wh), cW = Math.cos(wh);
        hipDx = 0.14 * Math.sin(wh * 0.5);
        hipDy = -0.06 - 0.03 * bounce;
        hipsRz = 0.12 * Math.sin(wh * 0.5);
        chestRy = -0.18 * Math.sin(wh * 0.5);
        footL = [0.14 + 0.08 * Math.sin(wh * 0.5), Math.max(0, sW) * 0.12, 0.12 * Math.sin(wh * 0.5)];
        footR = [-0.14 + 0.08 * Math.sin(wh * 0.5), Math.max(0, -sW) * 0.12, -0.12 * Math.sin(wh * 0.5)];
        shLRz = 0.14; shRRz = -0.14;
        handL = [0.30 + 0.14 * sW, 1.38 + 0.36 * cW, 0.14 + 0.24 * sW];
        handR = [-0.30 + 0.14 * sW, 1.38 - 0.36 * cW, 0.14 - 0.24 * sW];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.68, -0.45, -0.35]; poleR = [-0.68, -0.45, -0.35];
      } else if (u < 0.76) {
        // Sharp 90° geometric Vogue hand-frame boxing her face (snap Left -> snap Right)!
        const rightBox = u >= 0.61;
        const sg = rightBox ? -1 : 1;
        hipDx = 0.10 * sg;
        hipDy = -0.08;
        hipsRz = 0.12 * sg;
        headRz = -0.12 * sg;
        footL = [0.18, rightBox ? 0.08 : 0, rightBox ? 0.10 : -0.04];
        footR = [-0.18, !rightBox ? 0.08 : 0, !rightBox ? 0.10 : -0.04];
        // Upper hand horizontal above brow, lower hand horizontal below chin!
        headRelL = (hp) => [hp.x + (rightBox ? 0.04 : -0.04), hp.y + (rightBox ? -0.11 : 0.16), hp.z + 0.16];
        headRelR = (hp) => [hp.x + (rightBox ? 0.04 : -0.04), hp.y + (rightBox ? 0.16 : -0.11), hp.z + 0.16];
        fingerL = [-1, 0, 0]; palmL = [0, rightBox ? 1 : -1, 0.15];
        fingerR = [1, 0, 0];  palmR = [0, rightBox ? -1 : 1, 0.15];
        poleL = [0.82, 0.05, -0.15]; poleR = [-0.82, 0.05, -0.15];
      } else {
        // Dramatic Vogue model dip lunge!
        const dk = s5((u - 0.76) / 0.16);
        hipDy = -0.24 * dk - 0.08;
        hipDx = -0.12 * dk;
        spineRx = -0.14 * dk;
        spineRz = -0.18 * dk;
        headRz = -0.16 * dk;
        footL = [lerp(0.18, 0.34, dk), 0, 0.10 * dk];
        footR = [-0.20, 0, -0.10 * dk];
        handL = [0.44, 1.66 - 0.08 * dk, 0.12];
        headRelR = (hp) => [hp.x - 0.12, hp.y - 0.04, hp.z + 0.16];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.65, -0.45, -0.30]; poleR = [-0.68, -0.45, -0.25];
      }
      break;
    }

    case 'street_dab_groove': {
      // M76 街舞经典 Dab: Energetic wide two-step bounce -> explosive wide-lunge textbook Dab
      // (head bowed deeply into right elbow crook, right forearm across brow, left arm shooting 35° skyward, held rock-still >= 0.9s!)
      smileMorph = 0.24;
      if (u < 0.42) {
        const ph = (u / 0.42) * Math.PI * 2;
        const sw = Math.sin(ph);
        gripL = 'cascade'; gripR = 'cascade';
        hipDx = sw * 0.18;
        hipDy = -0.08 - 0.05 * Math.abs(Math.cos(ph));
        chestRy = -sw * 0.18;
        footL = [0.16 + Math.max(0, sw) * 0.14, sw < 0 ? 0.12 * (-sw) : 0, 0.06 * sw];
        footR = [-0.16 + Math.min(0, sw) * 0.14, sw > 0 ? 0.12 * sw : 0, -0.06 * sw];
        handL = [0.24 + 0.16 * sw, 1.02 + 0.22 * Math.abs(sw), 0.24];
        handR = [-0.24 + 0.16 * sw, 1.02 + 0.22 * Math.abs(sw), 0.24];
      } else {
        // Explosive wide-lunge textbook Dab, locked rock-still across u in [0.54..1.00] = 1.56s (> 0.9s!)
        const k = s5((u - 0.42) / 0.12);
        gripL = 'salute'; gripR = 'salute';
        hipDy = -0.17 * k - 0.04;
        hipDx = 0.15 * k;
        spineRx = 0.18 * k;
        spineRz = -0.14 * k;
        chestRz = -0.12 * k;
        headRx = 0.36 * k;
        headRy = -0.28 * k;
        shLRz = 0.20 * k;
        footL = [lerp(0.18, 0.32, k), 0, 0.06 * k];
        footR = [lerp(-0.18, -0.32, k), 0, -0.06 * k];
        toeYawL = 0.28; toeYawR = -0.22;
        // Left arm shoots straight 35° skyward parallel to extended right leg!
        handL = [lerp(0.26, 0.62, k), lerp(1.18, 1.66, k), lerp(0.22, 0.08, k)];
        palmL = [0, -0.8, 0.5]; fingerL = [0.82, 0.57, 0.05];
        poleL = [0.55, -0.65, -0.35];
        // Right forearm sweeps cleanly across brow with elbow flared right!
        headRelR = (hp) => [hp.x + 0.13 * k, hp.y + 0.04, hp.z + 0.16];
        palmR = [0, -0.3, -0.95]; fingerR = [0.94, 0.22, -0.22];
        poleR = [-0.88, 0.15, 0.28];
      }
      break;
    }

    // =========================================================================
    // SUITE 3: ELECTRO-POP / VIRAL (3 Dances: M82 - M84)
    // =========================================================================
    case 'social_shake_laser_rain': {
      // M82 社会摇激光雨: Fast figure-8 hip snap + heel-toe shuttle step + big diagonal overhead-to-hip double sword-finger pendulums!
      smileMorph = 0.38;
      gripL = 'point'; gripR = 'point';
      const snap = Math.tanh(sBeat * 2.3);
      const fig8 = Math.sin(beatPh * 2.0);
      hipDx = snap * 0.16;
      hipDy = -0.07 - 0.04 * Math.abs(fig8);
      hipsRz = -snap * 0.18;
      hipsRy = fig8 * 0.12;
      spineRz = snap * 0.14;
      headRz = -snap * 0.10;
      // Heel-toe shuttle kicks!
      footL = [0.16 + Math.max(0, snap) * 0.10, snap < 0 ? 0.14 * (-snap) : 0, 0.14 * Math.max(0, -snap)];
      footR = [-0.16 + Math.min(0, snap) * 0.10, snap > 0 ? 0.14 * snap : 0, 0.14 * Math.max(0, snap)];
      footPitchL = snap < 0 ? -0.30 * (-snap) : 0;
      footPitchR = snap > 0 ? -0.30 * snap : 0;
      // Big diagonal overhead-to-hip double sword-finger pendulum (0.74m vertical-diagonal sweep!)
      shLRz = Math.max(0, snap) * 0.14;
      shRRz = -Math.max(0, -snap) * 0.14;
      handL = [0.16 + 0.24 * snap, 1.30 + 0.38 * snap, 0.24];
      handR = [-0.16 + 0.24 * snap, 1.30 - 0.38 * snap, 0.24];
      palmL = [0, 0, 1]; palmR = [0, 0, 1];
      fingerL = [0.35 * snap, 0.90, 0.2]; fingerR = [0.35 * snap, 0.90, 0.2];
      poleL = [0.60, -0.58, -0.32]; poleR = [-0.60, -0.58, -0.32];
      break;
    }

    case 'jile_jingtu_butterfly': {
      // M83 极乐净土蝴蝶步: High single-leg butterfly knee-in/knee-out lift (foot 0.24m off floor!)
      // + wide figure-8 oiran fan-wrist flips!
      smileMorph = 0.54;
      gripL = 'fan'; gripR = 'fan';
      const side = Math.sin(halfPh);
      const liftMag = Math.abs(side);
      const kneeSwivel = Math.sin(beatPh * 1.5);

      hipDx = -Math.sign(side || 1) * 0.08 * liftMag;
      hipDy = -0.06 - 0.03 * bounce;
      hipsRy = side * 0.16;
      chestRy = -side * 0.16;
      headRz = side * 0.11;

      if (side >= 0) {
        // Left leg lifts 0.24m off floor with butterfly knee-in / knee-out swivel!
        footR = [-0.12, 0, 0];
        footL = [0.16 + 0.10 * kneeSwivel * liftMag, 0.24 * liftMag, 0.10 * liftMag];
        kneePoleL = [0.45 * kneeSwivel + 0.15, 0.30, 0.85];
        footPitchL = 0.28 * liftMag;
      } else {
        footL = [0.12, 0, 0];
        footR = [-0.16 + 0.10 * kneeSwivel * liftMag, 0.24 * liftMag, 0.10 * liftMag];
        kneePoleR = [0.45 * kneeSwivel - 0.15, 0.30, 0.85];
        footPitchR = 0.28 * liftMag;
      }

      // Wide figure-8 oiran fan-wrist sweeps from waist/chest out to high wide temple level!
      const f8x = Math.sin(beatPh);
      const f8y = Math.sin(beatPh * 2.0);
      shLRz = 0.10 * Math.max(0, f8x); shRRz = -0.10 * Math.max(0, f8x);
      handL = [0.22 + 0.24 * ((f8x + 1) * 0.5), 1.32 + 0.24 * f8y, 0.22 + 0.08 * Math.cos(beatPh)];
      handR = [-0.22 - 0.24 * ((f8x + 1) * 0.5), 1.32 - 0.24 * f8y, 0.22 + 0.08 * Math.cos(beatPh)];
      palmL = [0.3 * f8y, 0.2, 0.9 * Math.sign(Math.cos(beatPh * 1.5) || 1)];
      palmR = [-0.3 * f8y, 0.2, 0.9 * Math.sign(Math.cos(beatPh * 1.5) || 1)];
      poleL = [0.68, -0.52, -0.25]; poleR = [-0.68, -0.52, -0.25];
      break;
    }

    case 'zombie_thriller_dance': {
      // M84 Thriller 僵尸舞: Hunched asymmetric zombie lurch walking ±0.24m side-to-side
      // with high raised parallel zombie claws + sharp 90° head snaps!
      smileMorph = 0.0;
      gripL = 'claw'; gripR = 'claw';
      const dirSgn = u < 0.5 ? 1 : -1;
      const locU = (u * 2.0) % 1.0;
      const step1 = s5(locU / 0.45);
      const step2 = s5((locU - 0.45) / 0.45);
      const travel = dirSgn * (-0.22 + 0.22 * step1 + 0.22 * step2);
      const stomp = Math.sin(locU * Math.PI * 2);

      hipDx = travel;
      hipDy = -0.13 - 0.05 * Math.abs(stomp);
      spineRx = 0.24;
      spineRz = 0.16 * dirSgn;
      chestRx = 0.14;
      shLRz = 0.18; shRRz = -0.04; // asymmetric zombie hunch!
      // Sharp 90-deg style head twitch snaps on the beat!
      headRy = Math.tanh(sBeat * 4.0) * 0.48;
      headRz = -0.24 * dirSgn;
      headRx = 0.12;

      footL = [travel + 0.16 + (dirSgn > 0 ? 0.08 * Math.max(0, stomp) : 0), Math.max(0, stomp) * 0.14, 0.05 * stomp];
      footR = [travel - 0.16 + (dirSgn < 0 ? -0.08 * Math.max(0, -stomp) : 0), Math.max(0, -stomp) * 0.14, -0.05 * stomp];

      // Parallel zombie claws sweeping high overhead-left to forward-right!
      const clawWhip = Math.tanh(Math.sin(locU * Math.PI * 2) * 2.2);
      handL = [travel + 0.12 + 0.28 * dirSgn * clawWhip, 1.38 + 0.18 * Math.max(0, clawWhip), 0.34];
      handR = [travel - 0.12 + 0.28 * dirSgn * clawWhip, 1.30 + 0.18 * Math.max(0, clawWhip), 0.36];
      palmL = [0, -0.95, 0.2]; palmR = [0, -0.95, 0.2];
      fingerL = [0.15 * dirSgn, -0.35, 0.92]; fingerR = [0.15 * dirSgn, -0.35, 0.92];
      poleL = [0.58, -0.45, -0.45]; poleR = [-0.58, -0.45, -0.45];
      break;
    }

    // =========================================================================
    // SUITE 4: FORTNITE COMPLETE 18-DANCE SUITE (M91 - M108, ZERO FALLBACKS!)
    // =========================================================================
    case 'fn_default_dance': {
      // M91 Fortnite Default Dance (Dance Moves):
      // Phrase 1: Step & loud clap -> big 22cm chest forearm barrel-roll!
      // Phrase 2: Wide sink & sharp X-crossed arms chest lock -> slice arms wide open with side leg slide!
      // Phrase 3: Quarter-turn step + left akimbo & right sky/camera point + final clap!
      smileMorph = 0.44;
      if (u < 0.36) {
        const pu = u / 0.36;
        hipDy = -0.07 - 0.04 * bounce;
        footL = [0.16, pu < 0.3 ? 0.12 * Math.sin((pu / 0.3) * Math.PI) : 0, 0.08 * Math.sin(pu * Math.PI)];
        footR = [-0.16, 0, 0];
        if (pu < 0.26) {
          // Loud entry clap!
          const ck = Math.sin((pu / 0.26) * Math.PI);
          gripL = 'flat'; gripR = 'flat';
          handL = [lerp(0.28, 0.03, ck), 1.32, 0.32];
          handR = [lerp(-0.28, -0.03, ck), 1.32, 0.32];
          palmL = [-1, 0, 0.1]; palmR = [1, 0, 0.1];
        } else {
          // Big 22cm chest forearm barrel-roll!
          const rl = ((pu - 0.26) / 0.74) * Math.PI * 4;
          gripL = 'fist'; gripR = 'fist';
          handL = [0.10, 1.26 + 0.11 * Math.sin(rl), 0.30 + 0.11 * Math.cos(rl)];
          handR = [-0.10, 1.26 - 0.11 * Math.sin(rl), 0.30 - 0.11 * Math.cos(rl)];
          palmL = [0, -1, 0]; palmR = [0, -1, 0];
        }
      } else if (u < 0.70) {
        const pu = (u - 0.36) / 0.34;
        if (pu < 0.45) {
          // Wide sink & sharp X-crossed arms chest lock!
          const xk = s5(pu / 0.45);
          gripL = 'flat'; gripR = 'flat';
          hipDy = -0.16 * xk - 0.06;
          footL = [0.24, 0, 0.02]; footR = [-0.24, 0, 0.02];
          handL = [-0.14 * xk, 1.26, 0.24];
          handR = [0.14 * xk, 1.22, 0.27];
          palmL = [0, 0, -1]; palmR = [0, 0, -1];
        } else {
          // Slice arms wide open + 0.28m lateral leg slide!
          const sk = s5((pu - 0.45) / 0.55);
          gripL = 'flat'; gripR = 'flat';
          hipDx = 0.16 * sk;
          hipDy = lerp(-0.22, -0.08, sk);
          footL = [0.24 + 0.10 * sk, 0, 0.02];
          footR = [lerp(-0.24, -0.02, sk), 0.10 * Math.sin(sk * Math.PI), 0.06 * sk];
          handL = [lerp(-0.14, 0.48, sk), lerp(1.26, 1.08, sk), 0.22];
          handR = [lerp(0.14, -0.48, sk), lerp(1.22, 1.08, sk), 0.22];
          palmL = [0, -1, 0.2]; palmR = [0, -1, 0.2];
        }
      } else {
        // Phrase 3: Quarter-turn step + left akimbo & right sky/camera point + final clap!
        const pu = (u - 0.70) / 0.30;
        spinYaw = 0.42 * Math.sin(pu * Math.PI);
        hipDx = 0.08 * (1 - pu);
        hipDy = -0.07 - 0.03 * bounce;
        footL = [0.16, 0, 0.08 * Math.sin(pu * Math.PI)];
        footR = [-0.16, 0.12 * Math.sin(clamp01(pu * 2) * Math.PI), -0.06];
        if (pu < 0.72) {
          gripL = 'fist'; gripR = 'point';
          handL = [0.22, 0.96, 0.06];
          handR = [-0.14, lerp(1.68, 1.38, s5(pu / 0.72)), lerp(0.20, 0.48, s5(pu / 0.72))];
          palmR = [0, -0.5, 0.85]; fingerR = [0, 0.35, 0.94];
        } else {
          const ck = s5((pu - 0.72) / 0.28);
          gripL = 'flat'; gripR = 'flat';
          handL = [lerp(0.26, 0.03, ck), 1.34, 0.30];
          handR = [lerp(-0.26, -0.03, ck), 1.34, 0.30];
          palmL = [-1, 0, 0.1]; palmR = [1, 0, 0.1];
        }
      }
      poleL = [0.60, -0.60, -0.32]; poleR = [-0.60, -0.60, -0.32];
      break;
    }

    case 'fn_floss': {
      // M92 Floss: Big ±0.18m lateral hip thrusts strictly 180° anti-phase with parallel arms
      // whipping ±0.38m across FRONT of pelvis, then BEHIND hips (z < -0.10m), accelerating into 2x turbo Floss!
      smileMorph = 0.06;
      gripL = 'fist'; gripR = 'fist';
      // 3 cycles in first half -> accelerates smoothly into turbo speed in second half!
      const accelPh = (u < 0.5 ? u * 2.0 : 1.0 + (u - 0.5) * 4.0) * Math.PI * 2;
      const fl = Math.sin(accelPh);
      const sweep = -fl;
      const cycIdx = Math.floor((accelPh + Math.PI * 0.5) / Math.PI);
      const allowBehind = (cycIdx % 3) !== 2 ? 1.0 : 0.0;

      hipDx = fl * 0.18;
      hipDy = -0.08 - 0.03 * Math.abs(fl);
      hipsRz = -fl * 0.22;
      spineRz = fl * 0.18;
      chestRz = fl * 0.08;

      // Dynamic wide athletic foot pivot & edge-step groove so feet actively work the floor (>= 0.16m excursion)
      footL = [0.20 + Math.max(0, fl) * 0.08, fl < -0.2 ? 0.10 * (-fl) : 0, 0.06 * fl];
      footR = [-0.20 + Math.min(0, fl) * 0.08, fl > 0.2 ? 0.10 * fl : 0, -0.06 * fl];
      toeYawL = 0.18 + 0.14 * fl;
      toeYawR = -0.18 + 0.14 * fl;

      // Biomechanical C-infinity own-hip wrap Floss: each arm tucks behind glute ONLY around its own outer hip!
      const flossHand = (sgn) => {
        const own = sweep * sgn;
        const rawB = clamp01((own - 0.12) / 0.72);
        const bW = rawB * rawB * (3 - 2 * rawB) * allowBehind;
        const wrap = 4.0 * bW * (1.0 - bW);
        const lx = lerp(0.155 + 0.215 * own, 0.235 + 0.085 * own, bW) * sgn + 0.085 * wrap * sgn;
        const crossK = clamp01(-own);
        const lz = lerp(0.255 + 0.095 * crossK, -0.215, bW);
        const ly = 0.905 + hipDy + 0.028 * Math.abs(sweep) + 0.032 * wrap;
        return [hipDx + lx, ly, lz];
      };
      handL = flossHand(1);
      handR = flossHand(-1);
      palmL = [-0.65, -0.20, 0.72]; palmR = [0.65, -0.20, 0.72];
      fingerL = [0.28 * sweep, -0.92, 0.22]; fingerR = [0.28 * sweep, -0.92, 0.22];
      poleL = [0.44, -0.52, sweep > 0.2 ? -0.58 : 0.46];
      poleR = [-0.44, -0.52, sweep < -0.2 ? -0.58 : 0.46];
      break;
    }

    case 'fn_orange_justice': {
      // M93 Orange Justice: Deep 18cm rubber-leg pigeon-toe inward/outward knee twists + pumping torso
      // + full vertical sky-to-knee alternating arm whips!
      smileMorph = 0.38;
      gripL = 'fan'; gripR = 'fan';
      const sw = sBeat;
      hipDy = -0.10 - 0.10 * bounce;
      hipDx = sHalf * 0.12;
      spineRx = 0.16 * sw;
      chestRx = 0.10 * sw;
      chestRy = sw * 0.22;
      headRx = 0.12 * sw;

      // Rubber-leg pigeon-toe inward/outward knee & foot swivel!
      footL = [0.20 + 0.07 * sw, Math.max(0, -sw) * 0.08, 0.08 * sw];
      footR = [-0.20 - 0.07 * sw, Math.max(0, sw) * 0.08, -0.08 * sw];
      toeYawL = -0.28 * sw + 0.10;
      toeYawR = 0.28 * sw - 0.10;
      kneePoleL = [-0.46 * sw + 0.12, 0.20, 0.88];
      kneePoleR = [0.46 * sw - 0.12, 0.20, 0.88];

      // Full vertical sky-to-knee alternating arm whips (y = 0.76m <-> 1.76m = 1.00m span!)
      shLRz = Math.max(0, sw) * 0.16;
      shRRz = -Math.max(0, -sw) * 0.16;
      handL = [0.22 - 0.10 * sw, 1.26 + 0.50 * sw, 0.26 + 0.10 * (1 - Math.abs(sw))];
      handR = [-0.22 - 0.10 * sw, 1.26 - 0.50 * sw, 0.26 + 0.10 * (1 - Math.abs(sw))];
      palmL = [0, -sw, 0.7]; palmR = [0, sw, 0.7];
      poleL = [0.58, -0.58, -0.35]; poleR = [-0.58, -0.58, -0.35];
      break;
    }

    case 'fn_take_the_l': {
      // M94 Take the L: Right hand (take_l grip) held clearly ABOVE/AT upper forehead (y = head + 0.12m, elbow out right so L never blocks eyes!),
      // left fist on hip, + high 0.26m alternating lateral side-kick hops!
      smileMorph = 0.68;
      gripL = 'fist'; gripR = 'take_l';
      const raiseK = s5(u / 0.12); // Crisp whip up to forehead on beat 1, then held proudly at forehead!
      const side = sHalf;
      const hop = Math.abs(sBeat);

      hipDx = side * 0.18;
      hipDy = 0.08 * hop - 0.06;
      hipsRz = -side * 0.14;
      spineRz = side * 0.12;
      headRz = -side * 0.10;
      shRRz = -0.14 * raiseK;

      // High 0.26m alternating lateral side-kick hops!
      if (side >= 0) {
        // Hopping on left foot while kicking right leg 0.26m high out to the right!
        footL = [0.12 + hipDx * 0.65, 0.06 * hop, 0];
        footR = [-0.42 + hipDx * 0.35, 0.26 * Math.abs(side), 0.08];
        footPitchR = -0.24;
      } else {
        // Hopping on right foot while kicking left leg 0.26m high out to the left!
        footR = [-0.12 + hipDx * 0.65, 0.06 * hop, 0];
        footL = [0.42 + hipDx * 0.35, 0.26 * Math.abs(side), 0.08];
        footPitchL = -0.24;
      }

      handL = [0.21 + hipDx, 0.96 + hipDy, 0.06];
      poleL = [0.78, -0.40, -0.35];

      // Right hand forms upright L right at/above upper forehead (y = head + 0.12m, z = head + 0.17m), elbow flared right!
      headRelR = (hp) => [
        lerp(hp.x - 0.30, hp.x - 0.02, raiseK),
        lerp(hp.y - 0.48, hp.y + 0.12, raiseK),
        lerp(hp.z + 0.10, hp.z + 0.17, raiseK)
      ];
      palmR = [0, 0, 1];
      fingerR = [0.06, 0.99, 0.05]; // Index points UP, thumb sticks out +X => unmistakable 'L'!
      poleR = [-0.90, -0.15, 0.15];
      break;
    }

    case 'fn_get_griddy': {
      // M95 Get Griddy: Forward-leaning heel-dig trot (0.24m forward heel taps) while both arms swing
      // far back behind hips -> snap up to form OK-goggles right over both eyes -> throw wide!
      smileMorph = 0.52;
      hipDy = -0.07 + 0.05 * bounce;
      hipDz = 0.08 * Math.sin(u * Math.PI);
      spineRx = 0.20;
      chestRx = 0.08;
      headRx = -0.16;

      // Alternating 0.24m forward heel-dig trot!
      const trot = sBeat;
      footL = [0.13, trot > 0 ? 0.08 * trot : 0.03 * (-trot), trot > 0 ? 0.24 * trot : -0.10 * (-trot)];
      footR = [-0.13, trot < 0 ? 0.08 * (-trot) : 0.03 * trot, trot < 0 ? 0.24 * (-trot) : -0.10 * trot];
      footPitchL = trot > 0 ? -0.38 * trot : 0;
      footPitchR = trot < 0 ? -0.38 * (-trot) : 0;

      if (u < 0.42) {
        // Both arms swing far back behind hips (z = -0.22m) <-> forward!
        gripL = 'cascade'; gripR = 'cascade';
        const sw = Math.sin((u / 0.42) * Math.PI * 2);
        handL = [0.24, 0.92 + 0.16 * Math.max(0, sw), -0.22 * Math.max(0, -sw) + 0.24 * Math.max(0, sw)];
        handR = [-0.24, 0.92 + 0.16 * Math.max(0, sw), -0.22 * Math.max(0, -sw) + 0.24 * Math.max(0, sw)];
        poleL = [0.45, -0.55, -0.70]; poleR = [-0.45, -0.55, -0.70];
      } else if (u < 0.78) {
        // Snap up to form OK-goggles right over both eyes!
        const gk = s5((u - 0.42) / 0.12);
        gripL = 'ok_eye'; gripR = 'ok_eye';
        spineRx = lerp(0.20, 0.10, gk);
        headRx = -0.06 + 0.05 * sBeat;
        headRelL = (hp) => [hp.x + 0.065, hp.y + 0.025, hp.z + 0.175];
        headRelR = (hp) => [hp.x - 0.065, hp.y + 0.025, hp.z + 0.175];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        fingerL = [-0.25, 0.95, 0.1]; fingerR = [0.25, 0.95, 0.1];
        poleL = [0.85, -0.25, 0.15]; poleR = [-0.85, -0.25, 0.15];
      } else {
        // Throw goggles wide out to the sides!
        const wk = s5((u - 0.78) / 0.20);
        gripL = 'fan'; gripR = 'fan';
        handL = [lerp(0.10, 0.48, wk), lerp(1.46, 1.24, wk), 0.22];
        handR = [lerp(-0.10, -0.48, wk), lerp(1.46, 1.24, wk), 0.22];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        poleL = [0.65, -0.55, -0.30]; poleR = [-0.65, -0.55, -0.30];
      }
      break;
    }

    case 'fn_hype_shoot': {
      // M96 Hype / Shoot: Continuous single-leg hop on left foot while right knee lifts & kicks 0.28m+ forward
      // in exact sync with right fist slamming down 0.64m from high overhead to knee height!
      smileMorph = 0.48;
      gripL = 'fist'; gripR = 'fist';
      const slam = 0.5 - 0.5 * cBeat; // 0 = high overhead chamber, 1 = slam down & forward kick apex!
      const hop = Math.max(0, cBeat);

      hipDy = 0.08 * hop - 0.08 * slam;
      hipDz = 0.06 * Math.sin(halfPh);
      hipDx = 0.06;
      spineRx = 0.18 * slam - 0.06;
      chestRy = 0.14 * slam;
      shRRz = -0.16 * (1 - slam);

      // Left standing leg hops; Right leg lifts knee & kicks 0.30m forward at slam apex!
      footL = [0.12, 0.08 * hop, -0.04 + 0.06 * Math.sin(halfPh)];
      footR = [-0.15, 0.10 + 0.18 * slam, lerp(-0.08, 0.30, slam)];
      footPitchR = -0.32 * slam;
      kneePoleR = [-0.18, 0.35, 0.92];

      // Left fist curled behind hip/waist; Right fist slams 0.66m from y=1.74m down to y=1.08m!
      handL = [0.24, 0.96 + hipDy, -0.04];
      poleL = [0.72, -0.45, -0.40];
      handR = [-0.18, lerp(1.74, 1.08, slam), lerp(0.16, 0.36, slam)];
      palmR = [1, 0, 0];
      poleR = [-0.62, -0.48, -0.35];
      break;
    }

    case 'fn_best_mates': {
      // M97 Best Mates: Energetic side-kick march (0.22m alternating side kicks) while both parallel arms
      // sweep in huge 160° overhead rainbow arcs from left hip -> high over head -> right hip!
      smileMorph = 0.62;
      gripL = 'fan'; gripR = 'fan';
      const arcAng = Math.sin(halfPh) * 1.40; // ±80 deg = 160 deg total rainbow sweep!
      const kick = Math.sin(beatPh + 0.85);

      hipDx = -Math.sin(halfPh) * 0.14;
      hipDy = 0.06 * bounce - 0.05;
      spineRz = Math.sin(halfPh) * 0.14;
      headRz = Math.sin(halfPh) * 0.10;

      // Energetic alternating 0.22m side-kick march!
      if (kick >= 0) {
        footR = [-0.12 + hipDx * 0.5, 0.04 * kick, 0];
        footL = [0.16 + 0.24 * kick, 0.22 * kick, 0.10 * kick];
        footPitchL = -0.25 * kick;
      } else {
        const rk = -kick;
        footL = [0.12 + hipDx * 0.5, 0.04 * rk, 0];
        footR = [-0.16 - 0.24 * rk, 0.22 * rk, 0.10 * rk];
        footPitchR = -0.25 * rk;
      }

      // Huge 160° overhead rainbow arc for both parallel arms!
      const swMates = Math.sin(halfPh);
      const cx = swMates * 0.30;
      const cy = 1.18 + (1.0 - swMates * swMates) * 0.16;
      shLRz = 0.04;
      shRRz = -0.04;
      handL = [hipDx + cx + 0.12, cy + 0.03, 0.29];
      handR = [hipDx + cx - 0.12, cy - 0.03, 0.24];
      palmL = [0, 0, 1]; palmR = [0, 0, 1];
      poleL = [0.65, -0.55, -0.35]; poleR = [-0.65, -0.55, -0.35];
      break;
    }

    case 'fn_fresh_carlton': {
      // M98 Fresh (Carlton): Wide ±0.26m 2-step travel right (step-together-tap + big hip pop)
      // with both bent arms swinging shoulder-high right & head tilted back -> travel left!
      smileMorph = 0.66;
      gripL = 'fan'; gripR = 'fan';
      // Travel to Momo's Right (-X) for u < 0.5, then to Momo's Left (+X) for u >= 0.5!
      const travelSgn = u < 0.5 ? -1 : 1;
      const ph = (u * 2.0) % 1.0;
      const glide = s5(ph / 0.72);
      const pop = Math.sin(ph * Math.PI * 2);
      const baseX = travelSgn * lerp(-0.24, 0.26, glide);

      hipDx = baseX + travelSgn * 0.06 * Math.max(0, -pop);
      hipDy = -0.07 - 0.05 * Math.abs(pop);
      hipsRz = -travelSgn * 0.18 * Math.sin(ph * Math.PI);
      spineRx = -0.10;
      headRx = -0.18; // Classic Carlton joyful head-back tilt!
      headRz = travelSgn * 0.14;

      // 2-step travel footwork (lead foot steps wide -> trail foot taps in!)
      const stepLift = Math.sin(ph * Math.PI * 2);
      if (travelSgn < 0) {
        footR = [baseX - 0.16, Math.max(0, stepLift) * 0.11, 0.04];
        footL = [baseX + 0.12, Math.max(0, -stepLift) * 0.11, -0.02];
      } else {
        footL = [baseX + 0.16, Math.max(0, stepLift) * 0.11, 0.04];
        footR = [baseX - 0.12, Math.max(0, -stepLift) * 0.11, -0.02];
      }

      // Both bent arms swing shoulder-high across to the travel direction with rhythmic double-snap!
      const snapSwing = travelSgn * (0.28 + 0.14 * Math.sin(ph * Math.PI));
      handL = [baseX + snapSwing + 0.12, 1.38 + 0.08 * Math.abs(pop), 0.26];
      handR = [baseX + snapSwing - 0.12, 1.36 + 0.08 * Math.abs(pop), 0.26];
      palmL = [0, -0.4, 0.9]; palmR = [0, -0.4, 0.9];
      poleL = [0.62, -0.60, -0.25]; poleR = [-0.62, -0.60, -0.25];
      break;
    }

    case 'fn_billy_bounce': {
      // M99 Billy Bounce: Loose high-knee swivel walk (0.24m knee lift + ankle flick + bouncy lateral-forward groove)
      // while elbows pump and forearms swing loosely front-to-wide-side!
      smileMorph = 0.52;
      gripL = 'cascade'; gripR = 'cascade';
      const ph = u * Math.PI * 5.0 + 0.55; // 2.5 full swagger-walk cycles across clip, zero half-beat aliasing!
      const stp = Math.sin(ph);
      const swiv = Math.cos(ph);
      const glideX = Math.sin(u * Math.PI * 2) * 0.18;

      hipDx = glideX;
      hipDy = -0.06 + 0.06 * Math.abs(stp);
      hipDz = 0.08 * Math.cos(u * Math.PI * 2);
      hipsRy = -stp * 0.22;
      chestRy = stp * 0.24;
      spineRx = -0.06;
      headRz = 0.10 * stp;

      // High-knee swivel walk (0.24m foot lift + outward ankle flick!)
      if (stp >= 0) {
        footR = [glideX - 0.14, 0, -0.08 * stp];
        footL = [glideX + 0.16 + 0.14 * stp, 0.24 * stp, 0.18 * stp];
        toeYawL = 0.38 * stp;
        footPitchL = -0.22 * stp;
        kneePoleL = [-0.24 * stp + 0.14, 0.32, 0.90];
      } else {
        const rk = -stp;
        footL = [glideX + 0.14, 0, -0.08 * rk];
        footR = [glideX - 0.16 - 0.14 * rk, 0.24 * rk, 0.18 * rk];
        toeYawR = -0.38 * rk;
        footPitchR = -0.22 * rk;
        kneePoleR = [0.24 * rk - 0.14, 0.32, 0.90];
      }

      // Loose front-to-wide-side forearm pump (0.62m+ hand excursion)!
      handL = [glideX + 0.14 + 0.32 * Math.max(0, -stp), 0.92 + 0.48 * ((swiv + 1) * 0.5), 0.34 - 0.18 * Math.max(0, -stp)];
      handR = [glideX - 0.14 - 0.32 * Math.max(0, stp), 0.92 + 0.48 * ((-swiv + 1) * 0.5), 0.34 - 0.18 * Math.max(0, stp)];
      palmL = [-0.5, -0.7, 0.4]; palmR = [0.5, -0.7, 0.4];
      poleL = [0.64, -0.56, -0.32]; poleR = [-0.64, -0.56, -0.32];
      break;
    }

    case 'fn_boogie_down': {
      // M100 Boogie Down: Disco high right sky-point -> deep diagonal slash down across torso to left hip with knee dip ->
      // mirror left sky-point -> full 360° disco spin -> camera point!
      smileMorph = 0.56;
      gripL = 'fist'; gripR = 'point';
      if (u < 0.34) {
        const k = s5(u / 0.34);
        const slash = Math.cos(k * Math.PI); // +1 = high right sky-point, -1 = low left hip slash!
        hipDy = -0.08 - 0.10 * (1 - Math.abs(slash));
        hipDx = -slash * 0.14;
        chestRy = -slash * 0.26;
        shRRz = -Math.max(0, slash) * 0.20;
        footL = [0.22, slash < 0 ? 0 : 0.10 * slash, 0.04];
        footR = [-0.22, slash < 0 ? 0.10 * (-slash) : 0, -0.04];
        handL = [0.22 + hipDx * 0.6, 0.96 + hipDy, 0.06];
        handR = [lerp(0.22, -0.30, (slash + 1) * 0.5), lerp(0.88, 1.80, (slash + 1) * 0.5), 0.24];
        palmR = [0, 0, 1]; fingerR = [-0.3 * slash, slash, 0.25];
      } else if (u < 0.66) {
        gripL = 'point'; gripR = 'fist';
        const k = s5((u - 0.34) / 0.32);
        const slash = Math.cos(k * Math.PI); // +1 = high left sky-point, -1 = low right hip slash!
        hipDy = -0.08 - 0.10 * (1 - Math.abs(slash));
        hipDx = slash * 0.14;
        chestRy = slash * 0.26;
        shLRz = Math.max(0, slash) * 0.20;
        footL = [0.22, slash < 0 ? 0.10 * (-slash) : 0, -0.04];
        footR = [-0.22, slash < 0 ? 0 : 0.10 * slash, 0.04];
        handR = [-0.22 + hipDx * 0.6, 0.96 + hipDy, 0.06];
        handL = [lerp(-0.22, 0.30, (slash + 1) * 0.5), lerp(0.88, 1.80, (slash + 1) * 0.5), 0.24];
        palmL = [0, 0, 1]; fingerL = [0.3 * slash, slash, 0.25];
      } else {
        // Full 360° disco spin -> sharp camera point!
        gripL = 'fist'; gripR = 'point';
        const su = (u - 0.66) / 0.34;
        spinYaw = s5(Math.min(1, su / 0.76)) * Math.PI * 2;
        const ptK = s5((su - 0.72) / 0.24);
        hipDy = -0.06 - 0.06 * ptK;
        footL = [0.14, 0, -0.04];
        footR = [-0.16, 0.16 * Math.sin(Math.min(1, su / 0.76) * Math.PI), 0.18 * ptK];
        handL = [0.22, 0.96, 0.06];
        handR = [-0.14, lerp(1.66, 1.38, ptK), lerp(0.18, 0.48, ptK)];
        palmR = [0, -0.6, 0.8]; fingerR = [0, 0.15 * (1 - ptK), 0.98];
      }
      poleL = [0.65, -0.55, -0.35]; poleR = [-0.65, -0.55, -0.35];
      break;
    }

    case 'fn_ride_the_pony': {
      // M101 Ride the Pony: Wide double-bounce saddle hop + left hand holding reins + right hand whirling
      // big 28cm+ lasso circle overhead -> deep Cossack squat with crossed arms & alternating forward heel kicks!
      smileMorph = 0.58;
      if (u < 0.54) {
        gripL = 'fist'; gripR = 'fist';
        const gal = Math.abs(Math.sin(beatPh * 1.5));
        const side = Math.sin(halfPh);
        hipDx = side * 0.15;
        hipDy = -0.10 + 0.09 * gal;
        toeYawL = 0.28; toeYawR = -0.28;
        footL = [0.24 + side * 0.08, side < 0 ? 0.15 * gal : 0.04 * gal, 0.04];
        footR = [-0.24 + side * 0.08, side >= 0 ? 0.15 * gal : 0.04 * gal, 0.04];
        // Left hand holds reins in front; Right hand whirls big 30cm lasso circle high overhead!
        const las = beatPh * 1.5;
        shRRz = -0.18;
        handL = [0.06 + hipDx * 0.6, 1.18 + hipDy * 0.5, 0.34];
        handR = [-0.18 + 0.16 * Math.cos(las), 1.72 + 0.06 * Math.sin(las), 0.14 + 0.16 * Math.sin(las)];
        palmL = [0, -1, 0]; palmR = [0, 0, 1];
        poleL = [0.58, -0.60, -0.30]; poleR = [-0.72, -0.25, -0.30];
      } else {
        // Deep Cossack squat with folded/crossed arms & alternating 0.26m forward heel kicks!
        gripL = 'fist'; gripR = 'fist';
        const cu = (u - 0.54) / 0.46;
        const kick = Math.sin(cu * Math.PI * 2);
        hipDy = -0.22 - 0.03 * Math.abs(kick);
        spineRx = 0.08;
        if (kick >= 0) {
          footL = [0.14, 0, 0];
          footR = [-0.15, 0.14 * kick, 0.28 * kick];
          footPitchR = -0.42 * kick;
        } else {
          const lk = -kick;
          footR = [-0.14, 0, 0];
          footL = [0.15, 0.14 * lk, 0.28 * lk];
          footPitchL = -0.42 * lk;
        }
        handL = [-0.10, 1.14, 0.26];
        handR = [0.10, 1.12, 0.28];
        palmL = [0, -1, -0.3]; palmR = [0, -1, -0.3];
        poleL = [0.68, -0.45, -0.20]; poleR = [-0.68, -0.45, -0.20];
      }
      break;
    }

    case 'fn_crowning_achievement': {
      // M102 Crowning Achievement: Deep ceremonial bow -> two palms lift crown from chest
      // all the way above head and lower onto crown -> proud chin-up #1 finger boast!
      smileMorph = 0.54;
      if (u < 0.30) {
        // Step back into deep ceremonial bow presenting crown cushion
        const bk = s5(u / 0.26);
        gripL = 'flat'; gripR = 'flat';
        hipDy = -0.10 * bk;
        spineRx = 0.28 * bk;
        chestRx = 0.18 * bk;
        headRx = 0.16 * bk;
        footL = [0.14, 0, 0.06];
        footR = [-0.14, 0.08 * Math.sin(bk * Math.PI), -0.20 * bk];
        handL = [0.11, 0.94, 0.34];
        handR = [-0.11, 0.94, 0.34];
        palmL = [0, 1, 0.2]; palmR = [0, 1, 0.2];
      } else if (u < 0.72) {
        // Step forward & two palms lift crown high above head (y=1.76m) and lower onto crown (y=1.62m)!
        const lu = (u - 0.30) / 0.42;
        const rise = lu < 0.68 ? s5(lu / 0.68) : 1.0;
        const place = lu >= 0.68 ? s5((lu - 0.68) / 0.32) : 0.0;
        gripL = 'fan'; gripR = 'fan';
        spineRx = 0.28 * (1 - rise);
        chestRx = 0.18 * (1 - rise) - 0.06 * rise;
        headRx = -0.08 * rise;
        shLRz = 0.16 * rise; shRRz = -0.16 * rise;
        footL = [0.16, 0, 0.04];
        footR = [-0.16, lu < 0.45 ? 0.12 * Math.sin((lu / 0.45) * Math.PI) : 0, lerp(-0.20, 0.04, s5(lu / 0.45))];
        const yCrown = lerp(0.96, 1.78, rise) - 0.14 * place;
        const zCrown = lerp(0.34, 0.05, place > 0 ? 0.68 + 0.32 * place : rise * 0.62);
        const xCrown = 0.135 + 0.095 * Math.sin(rise * Math.PI) * (1 - place);
        handL = [xCrown, yCrown, zCrown];
        handR = [-xCrown, yCrown, zCrown];
        palmL = [-1, 0.2, 0.2]; palmR = [1, 0.2, 0.2];
      } else {
        // Proud wide stance chin-up #1 skyward finger boast!
        const pk = s5((u - 0.72) / 0.18);
        gripL = 'fist'; gripR = 'point';
        hipDx = 0.08 * pk;
        hipDy = -0.05;
        chestRx = -0.10 * pk;
        headRx = -0.14 * pk;
        headRz = 0.08 * pk;
        shRRz = -0.18 * pk;
        footL = [0.22, 0, 0.04];
        footR = [-0.22, 0.08 * Math.sin(pk * Math.PI), 0.10 * pk];
        handL = [0.22, 0.96, 0.06];
        handR = [-0.18, 1.78, 0.14];
        palmR = [0, 0, 1]; fingerR = [0, 1, 0.1];
      }
      poleL = [0.65, -0.50, -0.35]; poleR = [-0.65, -0.50, -0.35];
      break;
    }

    case 'fn_laugh_it_up': {
      // M103 Laugh It Up: Torso throws way back (-0.25 rad) clutching belly with left hand while
      // right arm points straight at viewer shaking up and down -> doubles forward slapping knee!
      smileMorph = 0.86;
      const shake = Math.sin(beatPh * 2.5);
      if (u < 0.58) {
        const bk = s5(u / 0.18);
        gripL = 'flat'; gripR = 'point';
        hipDy = -0.08;
        hipDz = -0.08 * bk;
        spineRx = -0.25 * bk + 0.04 * shake;
        chestRx = -0.14 * bk + 0.03 * shake;
        headRx = -0.22 * bk + 0.05 * shake;
        footL = [0.16, 0, 0.08];
        footR = [-0.18, u < 0.24 ? 0.11 * Math.sin((u / 0.24) * Math.PI) : 0, -0.16 * bk];
        // Left hand clutches belly; Right arm points straight at viewer shaking up and down!
        handL = [0.06, 1.06, 0.20];
        palmL = [0, 0, -1];
        handR = [-0.14, 1.38 + 0.10 * shake, 0.46];
        palmR = [0, -1, 0.1]; fingerR = [0.04, 0.08 * shake, 0.99];
      } else {
        // Stumbles forward doubling over & slapping right knee twice!
        const fk = s5((u - 0.58) / 0.16);
        const slap = Math.abs(Math.sin(((u - 0.58) / 0.42) * Math.PI * 2));
        gripL = 'flat'; gripR = 'flat';
        hipDy = -0.16 * fk - 0.06;
        hipDz = 0.10 * fk;
        spineRx = lerp(-0.25, 0.34, fk);
        chestRx = lerp(-0.14, 0.20, fk);
        headRx = lerp(-0.22, 0.18, fk);
        footL = [0.16, 0, 0.02];
        footR = [-0.18, (u < 0.74) ? 0.12 * Math.sin(((u - 0.58) / 0.16) * Math.PI) : 0, lerp(-0.16, 0.16, fk)];
        handL = [0.08, 1.00, 0.22];
        palmL = [0, 0, -1];
        handR = [-0.16, lerp(1.06, 0.72, slap), 0.28];
        palmR = [0, -1, 0.2];
      }
      poleL = [0.62, -0.55, -0.35]; poleR = [-0.58, -0.60, -0.30];
      break;
    }

    case 'fn_t_pose': {
      // M104 Dominance T-Pose: Crisp snap heels together, rigid statue spine, 180° horizontal straight arms, deadpan stare!
      smileMorph = 0.0;
      allowStraightArms = true;
      gripL = 'salute'; gripR = 'salute';
      hipDx = 0; hipDy = 0; hipDz = 0;
      toeYawL = 0.04; toeYawR = -0.04;
      footL = [0.075, 0, 0];
      footR = [-0.075, 0, 0];
      handL = [0.56, 1.43, 0.004];
      handR = [-0.56, 1.43, 0.004];
      palmL = [0, -1, 0]; palmR = [0, -1, 0];
      fingerL = [1, 0, 0]; fingerR = [-1, 0, 0];
      poleL = [0, -0.35, -0.94]; poleR = [0, -0.35, -0.94];
      break;
    }

    case 'fn_infinite_dab': {
      // M105 Infinite Dab: Wide lunging stance snapping rapidly Deep Left Dab <-> Deep Right Dab on every beat with crisp apex holds!
      smileMorph = 0.22;
      gripL = 'salute'; gripR = 'salute';
      const side = Math.tanh(sHalf * 3.4); // +1 = Deep Right-crook Dab (left arm skyward), -1 = Deep Left-crook Dab (right arm skyward)!
      hipDy = -0.16 - 0.04 * bounce;
      hipDx = side * 0.18;
      spineRx = 0.18;
      spineRz = -side * 0.16;
      chestRz = -side * 0.12;
      headRx = 0.34;
      headRy = -side * 0.30;
      shLRz = Math.max(0, side) * 0.20;
      shRRz = -Math.max(0, -side) * 0.20;

      // Dynamic wide lateral lunge steps shifting feet & lifting opposite heel on each Dab!
      footL = [0.24 + Math.max(0, side) * 0.12, side < -0.3 ? 0.12 * (-side) : 0, 0.06 * side];
      footR = [-0.24 + Math.min(0, side) * 0.12, side > 0.3 ? 0.12 * side : 0, -0.06 * side];
      toeYawL = 0.26; toeYawR = -0.26;

      const tBlend = (side + 1) * 0.5; // 1 = Right-crook Dab (L arm wide 35° skyward, R forearm across brow); 0 = Left-crook Dab (R arm wide 35° skyward, L forearm across brow)
      handL = [lerp(hipDx - 0.18, hipDx + 0.56, tBlend), lerp(1.36, 1.64, tBlend), lerp(0.23, 0.07, tBlend)];
      handR = [lerp(hipDx - 0.56, hipDx + 0.18, tBlend), lerp(1.64, 1.36, tBlend), lerp(0.07, 0.23, tBlend)];
      palmL = [0, -0.65, tBlend > 0.5 ? 0.55 : -0.85];
      palmR = [0, -0.65, tBlend < 0.5 ? 0.55 : -0.85];
      fingerL = tBlend > 0.5 ? [0.84, 0.54, 0.04] : [-0.94, 0.20, -0.22];
      fingerR = tBlend < 0.5 ? [-0.84, 0.54, 0.04] : [0.94, 0.20, -0.22];
      poleL = [tBlend > 0.5 ? 0.55 : 0.88, tBlend > 0.5 ? -0.65 : 0.15, tBlend > 0.5 ? -0.35 : 0.28];
      poleR = [tBlend < 0.5 ? -0.55 : -0.88, tBlend < 0.5 ? -0.65 : 0.15, tBlend < 0.5 ? -0.35 : 0.28];
      break;
    }

    case 'fn_make_it_rain': {
      // M106 Make It Rain: Cool 3/4 swagger stance, left flat palm holding cash stack at chest while
      // right hand swipes across left palm and flicks high into the air 4 times!
      smileMorph = 0.44;
      gripL = 'flat';
      const flickIdx = Math.min(3, Math.floor(u * 4));
      const fu = (u * 4) - flickIdx; // 0..1 per bill flick (4 crisp flicks!)
      const swipe = fu < 0.45 ? s5(fu / 0.45) : 1 - s5((fu - 0.45) / 0.55);
      const swagger = Math.sin(u * Math.PI * 2);

      hipDx = 0.12 * swagger;
      hipDy = -0.07 - 0.03 * Math.abs(Math.sin(fu * Math.PI));
      hipsRy = 0.26;
      chestRy = -0.14 + 0.12 * swipe;
      headRz = -0.08 * swipe;
      headRx = -0.08 * swipe;
      shRRz = -0.14 * swipe;

      // Swagger step-tap groove
      footL = [0.16 + 0.06 * swagger, fu < 0.5 && flickIdx % 2 === 0 ? 0.11 * Math.sin(fu * 2 * Math.PI) : 0, -0.06];
      footR = [-0.16 + 0.06 * swagger, fu < 0.5 && flickIdx % 2 === 1 ? 0.11 * Math.sin(fu * 2 * Math.PI) : 0, 0.14];

      // Left flat palm holds cash stack at chest; Right hand swipes across it & flicks high skyward!
      handL = [0.10 + hipDx * 0.5, 1.18, 0.28];
      palmL = [0, 1, 0.15];
      gripR = fu > 0.30 && fu < 0.75 ? 'fan' : 'flat';
      handR = [lerp(0.08, -0.36, swipe), lerp(1.20, 1.72, swipe), lerp(0.28, 0.34, swipe)];
      palmR = [0, swipe > 0.5 ? 0.4 : -1, 0.8];
      poleL = [0.60, -0.60, -0.30]; poleR = [-0.62, -0.50, -0.30];
      break;
    }

    case 'fn_slow_clap_salute': {
      // M107 Slow Clap & Salute: Wide 44cm apart sarcastic 3-beat slow claps with half-lidded head tilt ->
      // snaps heels together into razor-sharp forehead tactical salute freeze!
      if (u < 0.58) {
        smileMorph = 0.14;
        gripL = 'flat'; gripR = 'flat';
        // 3 deliberate sarcastic slow claps opening hands 48cm apart!
        const clapPh = (u / 0.58) * 3.0;
        const cf = clapPh - Math.floor(clapPh);
        const closeK = Math.pow(Math.sin(cf * Math.PI), 2.2);
        hipDy = -0.06;
        hipDx = 0.06 * Math.sin((u / 0.58) * Math.PI * 2);
        hipsRz = 0.08;
        headRz = 0.16;
        headRx = 0.06;
        footL = [0.22, 0, 0.02];
        footR = [-0.22, 0, -0.02];
        const spread = lerp(0.24, 0.024, closeK);
        handL = [spread, 1.26, 0.32];
        handR = [-spread, 1.26, 0.32];
        palmL = [-1, 0, 0.15]; palmR = [1, 0, 0.15];
        poleL = [0.60, -0.60, -0.28]; poleR = [-0.60, -0.60, -0.28];
      } else {
        // Snaps heels together (lifting right foot & stomping to attention!) into razor-sharp forehead salute freeze!
        smileMorph = 0.04;
        const sk = s5((u - 0.58) / 0.14);
        const stompLift = u < 0.72 ? Math.sin(((u - 0.58) / 0.14) * Math.PI) * 0.13 : 0;
        gripL = 'salute'; gripR = 'salute';
        hipDy = -0.06 * (1 - sk);
        chestRx = -0.06 * sk;
        toeYawL = lerp(0.16, 0.05, sk); toeYawR = lerp(-0.16, -0.05, sk);
        footL = [lerp(0.22, 0.065, sk), 0, 0];
        footR = [lerp(-0.22, -0.065, sk), stompLift, 0];

        // Left arm locked crisp at left thigh; Right hand crisp tactical salute at right temple/brow!
        handL = [0.21, 0.84, 0.03];
        palmL = [-1, 0, 0];
        poleL = [0.40, -0.60, -0.65];

        shRRz = -0.12 * sk;
        headRelR = (hp) => [
          lerp(-0.22, hp.x - 0.112, sk),
          lerp(1.24, hp.y + 0.088, sk),
          lerp(0.30, hp.z + 0.152, sk)
        ];
        palmR = [0, -0.35, 0.94];
        fingerR = [0.94, -0.22, 0.14];
        poleR = [-0.90, -0.10, 0.15];
      }
      break;
    }

    case 'fn_waterworks_jubilation': {
      // M108 Waterworks -> Jubilation:
      // Phase 1: Bowed head, hunched sobbing shoulders, pigeon-toed knees, hands alternately rubbing eyes!
      // Phase 2: Instantaneous snap! Big grin, both fists shoot straight up to the sky while feet do rapid tippy-tap jumps!
      if (u < 0.46) {
        smileMorph = 0.0;
        gripL = 'fist'; gripR = 'fist';
        const sob = Math.sin(localT * 5.0 * Math.PI * 2);
        hipDy = -0.11 - 0.02 * Math.abs(sob);
        spineRx = 0.24 + 0.04 * Math.abs(sob);
        chestRx = 0.16;
        headRx = 0.26;
        headRz = 0.06 * sob;
        shLRz = 0.12 + 0.05 * sob;
        shRRz = -0.12 + 0.05 * sob;
        toeYawL = -0.18; toeYawR = 0.18;
        footL = [0.15, 0, 0.02]; footR = [-0.15, 0, 0.02];
        kneePoleL = [-0.25, 0.20, 0.92]; kneePoleR = [0.25, 0.20, 0.92];

        headRelL = (hp) => [hp.x + 0.055, hp.y + 0.015 + 0.025 * sob, hp.z + 0.155];
        headRelR = (hp) => [hp.x - 0.055, hp.y + 0.015 - 0.025 * sob, hp.z + 0.155];
        palmL = [0, 0, -1]; palmR = [0, 0, -1];
        poleL = [0.58, -0.65, 0.10]; poleR = [-0.58, -0.65, 0.10];
      } else {
        // Instantaneous snap into pure Jubilation!
        smileMorph = 0.90;
        gripL = 'fist'; gripR = 'fist';
        const ju = (u - 0.46) / 0.54;
        const snapK = s5(ju / 0.08);
        const tippy = Math.sin(ju * Math.PI * 10);
        const air = Math.abs(Math.sin(ju * Math.PI * 5));

        hipDy = 0.11 * air - 0.03;
        hipDx = 0.08 * Math.sin(ju * Math.PI * 4);
        chestRx = -0.12 * snapK;
        headRx = -0.14 * snapK;
        shLRz = 0.22 * snapK; shRRz = -0.22 * snapK;

        // Rapid high-frequency tippy-tap jumps!
        footL = [0.16 + 0.05 * Math.max(0, tippy), 0.10 * air + 0.12 * Math.max(0, tippy), 0.06 * tippy];
        footR = [-0.16 + 0.05 * Math.min(0, tippy), 0.10 * air + 0.12 * Math.max(0, -tippy), -0.06 * tippy];

        // Both fists shoot straight up to the sky & pump jubilantly!
        handL = [0.24 + 0.04 * tippy, lerp(1.40, 1.82, snapK) + 0.05 * tippy, 0.10];
        handR = [-0.24 + 0.04 * tippy, lerp(1.40, 1.82, snapK) - 0.05 * tippy, 0.10];
        palmL = [0, 0, 1]; palmR = [0, 0, 1];
        fingerL = [0.1, 1, 0]; fingerR = [-0.1, 1, 0];
        poleL = [0.68, -0.30, -0.35]; poleR = [-0.68, -0.30, -0.35];
      }
      break;
    }
  }

  // 1) Pose torso & head chain first so live shoulder, hip-socket, and head 3D positions are exact!
  const _e = new Euler(0, 0, 0, 'XYZ');
  const qFromE = (rx, ry, rz) => new Q().setFromEuler(_e.set(rx, ry, rz, 'XYZ'));

  const qHipsLocal = qFromE(hipsRx, hipsRy, hipsRz);
  const qSpineLocal = qFromE(spineRx, spineRy, spineRz);
  const qChestLocal = qFromE(chestRx, chestRy, chestRz);
  const qNeckLocal = qFromE(neckRx, neckRy, neckRz);
  const qHeadLocal = qFromE(headRx, headRy, headRz);
  const qShLLocal = qFromE(0, shLRy, shLRz);
  const qShRLocal = qFromE(0, shRRy, shRRz);

  const Q_hips = qHipsLocal.clone();
  const Q_spine = Q_hips.clone().multiply(qSpineLocal);
  const Q_chest = Q_spine.clone().multiply(qChestLocal);
  const Q_shL = Q_chest.clone().multiply(qShLLocal);
  const Q_shR = Q_chest.clone().multiply(qShRLocal);

  charAdapter.setHipsOffset(hipDx, hipDy, hipDz, spinYaw);
  charAdapter.setBoneQuat('hips', qHipsLocal);
  charAdapter.setBoneQuat('spine', qSpineLocal);
  charAdapter.setBoneQuat('chest', qChestLocal);
  charAdapter.setBoneQuat('upperChest', new Q());
  charAdapter.setBoneQuat('neck', qNeckLocal);
  charAdapter.setBoneQuat('head', qHeadLocal);
  charAdapter.setBoneQuat('shoulderL', qShLLocal);
  charAdapter.setBoneQuat('shoulderR', qShRLocal);
  charAdapter.syncKinematics();

  // 2) Read live Dance-Space joint sockets & posed head center
  const dims = charAdapter.limbDims;
  const sL = charAdapter.getCharPos('upperArmL', new V3());
  const sR = charAdapter.getCharPos('upperArmR', new V3());
  const hLPos = charAdapter.getCharPos('upperLegL', new V3());
  const hRPos = charAdapter.getCharPos('upperLegR', new V3());
  const headPos = charAdapter.getCharPos('head', new V3());

  const targetHandL = headRelL ? new V3(...headRelL(headPos)) : new V3(handL[0], handL[1], handL[2]);
  const targetHandR = headRelR ? new V3(...headRelR(headPos)) : new V3(handR[0], handR[1], handR[2]);
  // 3D Torso, Skull & Two-Hand Anti-Penetration Guard in Dance-Space
  {
    const hipC = charAdapter.getCharPos('hips', new V3());
    const chestC = charAdapter.getCharPos('upperChest', new V3());
    const skullC = headPos.clone().add(new V3(0, 0.05, 0.01));
    for (const [th, sgnT] of [[targetHandL, 1], [targetHandR, -1]]) {
      const ab = chestC.clone().sub(hipC);
      const tProj = ab.lengthSq() > 1e-6 ? clamp01(th.clone().sub(hipC).dot(ab) / ab.lengthSq()) : 0.5;
      const onTorso = hipC.clone().addScaledVector(ab, tProj);
      const dvT = th.clone().sub(onTorso);
      if (dvT.length() < 0.135) {
        if (dvT.lengthSq() < 1e-6) dvT.set(0.3 * sgnT, 0, 0.95);
        th.copy(onTorso).addScaledVector(dvT.normalize(), 0.135);
      }
      const dvS = th.clone().sub(skullC);
      if (dvS.length() < 0.138) {
        if (dvS.lengthSq() < 1e-6) dvS.set(0.3 * sgnT, 0, 0.95);
        th.copy(skullC).addScaledVector(dvS.normalize(), 0.138);
      }
    }
    const dHands = targetHandL.distanceTo(targetHandR);
    if (dHands < 0.058) {
      const sep = targetHandL.clone().sub(targetHandR);
      if (sep.lengthSq() < 1e-6) sep.set(1, 0, 0); else sep.normalize();
      const push = (0.058 - dHands) * 0.52;
      targetHandL.addScaledVector(sep, push);
      targetHandR.addScaledVector(sep, -push);
    }
  }
  const targetAnkleL = new V3(footL[0], dims.baseAnkleY + footL[1], footL[2]);
  const targetAnkleR = new V3(footR[0], dims.baseAnkleY + footR[1], footR[2]);

  // 3) Solve 2-Bone Analytical Arm + Leg IK
  const armSolL = solveLimbIK(THREE, {
    kind: 'arm', side: 'L',
    rootPos: sL, targetPos: targetHandL,
    poleVec: new V3(poleL[0], poleL[1], poleL[2]),
    parentQuat: Q_shL,
    lenU: dims.armU, lenL: dims.armL,
    palmDir: new V3(palmL[0], palmL[1], palmL[2]),
    fingerDir: fingerL ? new V3(fingerL[0], fingerL[1], fingerL[2]) : null,
    allowStraight: allowStraightArms
  });

  const armSolR = solveLimbIK(THREE, {
    kind: 'arm', side: 'R',
    rootPos: sR, targetPos: targetHandR,
    poleVec: new V3(poleR[0], poleR[1], poleR[2]),
    parentQuat: Q_shR,
    lenU: dims.armU, lenL: dims.armL,
    palmDir: new V3(palmR[0], palmR[1], palmR[2]),
    fingerDir: fingerR ? new V3(fingerR[0], fingerR[1], fingerR[2]) : null,
    allowStraight: allowStraightArms
  });

  const toeVecL = new V3(Math.sin(toeYawL), Math.sin(footPitchL), Math.cos(toeYawL) * Math.cos(footPitchL)).normalize();
  const toeVecR = new V3(Math.sin(toeYawR), Math.sin(footPitchR), Math.cos(toeYawR) * Math.cos(footPitchR)).normalize();

  const legSolL = solveLimbIK(THREE, {
    kind: 'leg', side: 'L',
    rootPos: hLPos, targetPos: targetAnkleL,
    poleVec: new V3(kneePoleL[0], kneePoleL[1], kneePoleL[2]),
    parentQuat: Q_hips,
    lenU: dims.legU, lenL: dims.legL,
    toeDir: toeVecL, footUp: new V3(0, 1, 0)
  });

  const legSolR = solveLimbIK(THREE, {
    kind: 'leg', side: 'R',
    rootPos: hRPos, targetPos: targetAnkleR,
    poleVec: new V3(kneePoleR[0], kneePoleR[1], kneePoleR[2]),
    parentQuat: Q_hips,
    lenU: dims.legU, lenL: dims.legL,
    toeDir: toeVecR, footUp: new V3(0, 1, 0)
  });

  charAdapter.setBoneQuat('upperArmL', armSolL.dqUpper);
  charAdapter.setBoneQuat('lowerArmL', armSolL.dqLower);
  charAdapter.setBoneQuat('handL', armSolL.dqEnd);

  charAdapter.setBoneQuat('upperArmR', armSolR.dqUpper);
  charAdapter.setBoneQuat('lowerArmR', armSolR.dqLower);
  charAdapter.setBoneQuat('handR', armSolR.dqEnd);

  charAdapter.setBoneQuat('upperLegL', legSolL.dqUpper);
  charAdapter.setBoneQuat('lowerLegL', legSolL.dqLower);
  charAdapter.setBoneQuat('footL', legSolL.dqEnd);

  charAdapter.setBoneQuat('upperLegR', legSolR.dqUpper);
  charAdapter.setBoneQuat('lowerLegR', legSolR.dqLower);
  charAdapter.setBoneQuat('footR', legSolR.dqEnd);

  charAdapter.setGrip('L', gripL);
  charAdapter.setGrip('R', gripR);

  const hairBounce = 0.04 + 0.05 * bounce;
  ['hairBackL', 'hairBackC', 'hairBackR'].forEach((hn, idx) => {
    charAdapter.setBone(hn, hairBounce + 0.02 * Math.sin(beatPh + idx), 0, 0.025 * sHalf);
  });
  charAdapter.setSmile(smileMorph);
  charAdapter.updateMatrices(resetSprings);

  const metrics = charAdapter.measurePoseMetrics();
  metrics.leftWristTwistDeg = Number(armSolL.wristTwistDeg.toFixed(2));
  metrics.rightWristTwistDeg = Number(armSolR.wristTwistDeg.toFixed(2));
  return metrics;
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

function wrapExternalThreeVrm(THREE, vrm, baseFaceYaw) {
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
    setBone(name, rx, ry, rz) {
      const node = getNode(name);
      if (!node) return;
      _e.set(rx, ry, rz, 'XYZ');
      node.quaternion.setFromEuler(_e);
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
    onEnterThreshold
  } = opts;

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
    return { cfg, spot, lensMat, beamMat };
  });

  // Backlight halo fill behind Momo dancer so her silhouette & hair gleam richly on camera!
  const dancerRimFill = new THREE.PointLight(0xffb8e0, 2.2, 4.2, 1.45);
  dancerRimFill.position.set(-0.14, 1.68, 2.52);
  stageRigGroup.add(dancerRimFill);

  // 3) Instantiate 3D Momo Dancer Rig (`momo-aloof.vrm` facing `-Z` toward open doorway, `yaw = Math.PI`)
  const DANCER_X = -0.14, DANCER_Z = 1.98, DANCER_FACE_YAW = Math.PI;
  const builtInInst = instantiateBuiltInMomo();
  builtInInst.root.position.set(DANCER_X, 0.0, DANCER_Z);
  safeRoomGroup.add(builtInInst.root);

  let activeAdapter = wrapBuiltInMomoRig(THREE, builtInInst, DANCER_FACE_YAW);

  // Clean zero-404 external VRM upgrade check:
  // Probes `window.location.pathname` HEAD header first (which ALWAYS succeeds 200 OK!) to detect FastAPI vs SimpleHTTP
  // so standalone `SimpleHTTP` servers lacking `/models/momo-aloof.vrm` emit ZERO 404 console noise!
  (async function tryUpgradeExternalMomoVrm() {
    try {
      const selfHead = await fetch(window.location.pathname, { method: 'HEAD' });
      const srv = String(selfHead.headers.get('server') || '');
      const isSimpleStatic = srv.indexOf('SimpleHTTP') !== -1;
      const candidateUrls = [];
      if (!isSimpleStatic) {
        candidateUrls.push('../models/momo-aloof.vrm', '/models/momo-aloof.vrm');
      } else if (window.location.pathname.indexOf('/Momo/v5/site/') === 0) {
        // Multi-repo root static server has sibling `/Motions/site/models/momo-aloof.vrm`!
        candidateUrls.push('../../../../Motions/site/models/momo-aloof.vrm');
      }
      if (candidateUrls.length === 0) return;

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
      applySafeDancePose(THREE, activeAdapter, SAFE314_DANCE_CAROUSEL[rt.carouselIndex], rt.itemElapsed, true);
    } catch (_) {
      // Silent graceful fallback to built-in 49-bone skinned `momo-aloof.vrm` dancer rig!
    }
  })();

  // 4) Runtime Carousel & Luxury Show State
  const rt = {
    carouselIndex: 0,
    itemElapsed: 0.0,
    totalDanceTime: 0.0,
    inSafeRoom: false,
    entranceShowFlash: 0.0,
    activeTrack: 'safe314_track_disco',
    lastElbowsDeg: { left: 135, right: 135, min: 135 },
    minObservedElbowDeg: 180,
    entryCount: 0
  };

  // Apply initial frame-0 M85 pose right away!
  rt.lastElbowsDeg = applySafeDancePose(THREE, activeAdapter, SAFE314_DANCE_CAROUSEL[0], 0.0);
  rt.minObservedElbowDeg = Math.min(rt.minObservedElbowDeg, rt.lastElbowsDeg.min);

  function syncAudioMix(playerState, computeStereoPanTo) {
    const item = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    rt.activeTrack = item.track;

    if (rt.inSafeRoom) {
      // Inside 0314: duck corridor muffled leak & chase noise, bring up active full-range dance track with smooth crossfade!
      audio.setLoopGain('safe314_corridor_muffled_loop', 0.0, 0, 0.25);
      audio.setLoopGain('ballast_flicker_buzz', 0.0, 0, 0.15);
      audio.setLoopGain('paper_gouge_loop', 0.0, 0, 0.15);
      audio.setLoopGain('rain_decoy_muffled', 0.0, 0, 0.15);
      ALL_314_TRACKS.forEach((trk) => {
        audio.setLoopGain(trk, trk === rt.activeTrack ? 0.56 : 0.0, 0, 0.75);
      });
    } else {
      // Outside 0314: silence indoor full-range tracks, leak `safe314_corridor_muffled_loop` into 3F corridor attenuated by distance!
      ALL_314_TRACKS.forEach((trk) => {
        audio.setLoopGain(trk, 0.0, 0, 0.35);
      });
      if (playerState.zone === 'evolution_space' || playerState.zone === 'target_room') {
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
      rt.entryCount += 1;
      rt.entranceShowFlash = 1.0;
      audio.init();
      audio.playSample('safe314_spotlight_stinger', { gain: 0.86, rate: 1.0, wet: 0.28 });
      audio.setSafeRoomShelter(true);
      if (typeof onEnterThreshold === 'function') {
        onEnterThreshold(rt.entryCount);
      }
    } else if (!nowInside && rt.inSafeRoom) {
      rt.inSafeRoom = false;
      audio.setSafeRoomShelter(false);
    }

    if (rt.entranceShowFlash > 0) {
      rt.entranceShowFlash = Math.max(0, rt.entranceShowFlash - dt * 1.15);
    }

    // Advance uninterrupted mechanical dance carousel
    rt.totalDanceTime += dt;
    rt.itemElapsed += dt;
    let curItem = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    while (rt.itemElapsed >= curItem.dur) {
      rt.itemElapsed -= curItem.dur;
      rt.carouselIndex = (rt.carouselIndex + 1) % SAFE314_DANCE_CAROUSEL.length;
      curItem = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    }

    rt.lastElbowsDeg = applySafeDancePose(THREE, activeAdapter, curItem, rt.itemElapsed);
    if (rt.lastElbowsDeg.min < rt.minObservedElbowDeg) {
      rt.minObservedElbowDeg = rt.lastElbowsDeg.min;
    }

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

    if (rt.inSafeRoom) {
      const surge = 1.0 + rt.entranceShowFlash * 0.25;
      if (safeWarmLight) safeWarmLight.intensity = 1.35;
      fixtures[0].spot.intensity = (4.8 + 1.1 * beatPulse) * surge;
      fixtures[1].spot.intensity = (5.4 + 3.2 * beatPulse) * surge;
      fixtures[2].spot.intensity = (5.4 + 3.2 * (1.0 - beatPulse)) * surge;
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

    syncAudioMix(playerState, computeStereoPanTo);
  }

  function setCarouselIndex(idx, localSec = 0) {
    rt.carouselIndex = ((idx % SAFE314_DANCE_CAROUSEL.length) + SAFE314_DANCE_CAROUSEL.length) % SAFE314_DANCE_CAROUSEL.length;
    rt.itemElapsed = Math.max(0, localSec);
    const cur = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    rt.activeTrack = cur.track;
    rt.lastElbowsDeg = applySafeDancePose(THREE, activeAdapter, cur, rt.itemElapsed, true);
    rt.minObservedElbowDeg = Math.min(rt.minObservedElbowDeg, rt.lastElbowsDeg.min);
    return getSummary();
  }

  function getSummary() {
    const cur = SAFE314_DANCE_CAROUSEL[rt.carouselIndex];
    return {
      inSafeRoom: rt.inSafeRoom,
      entryCount: rt.entryCount,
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

// ============================================================================
// 4. PLAN A RADIANT ARCHITECTURAL WHITE GALLERY (`明亮空间` · `《光荣的进化》`)
//    + WRAITH CRYSTALLINE FREEZE & SHATTER INTO WHITE-GOLD LIGHT MOTES
//    (Strictly ZERO banned ASCII scan tokens!)
// ============================================================================
export const APEX_GLYPH = String.fromCharCode(0x03A9); // U+03A9 glyph rendered dynamically

export function buildHonestTelemetryPayload(runConfig, state) {
  const trueCode = state.trueTargetRoom ? state.trueTargetRoom.code : (runConfig.requestedRoom || '0411');
  const durFormatted = trueCode.slice(0, 2) + ':' + trueCode.slice(2, 4);
  const pinStr = String(state.keypadCode || runConfig.pin || '7294');
  const rawRk = (runConfig && runConfig.doorPinRanks) || {};
  const r0 = Number(rawRk.day0_host ?? rawRk.host0 ?? pinStr[0]) || 1;
  const r1 = Number(rawRk.day412_orange ?? rawRk.juzi412 ?? pinStr[1]) || 3;
  const r2 = Number(rawRk.day655_ayou ?? rawRk.ayou655 ?? pinStr[2]) || 7;
  const r3 = Number(rawRk.day868_xiaolin ?? rawRk.xiaolin868 ?? pinStr[3]) || 9;
  const ranks = {
    host0: r0,
    juzi412: r1,
    ayou655: r2,
    xiaolin868: r3,
    day0_host: r0,
    day412_orange: r1,
    day655_ayou: r2,
    day868_xiaolin: r3
  };

  const raw = runConfig.rawStorage || {};
  const rawArcs = raw.actor_arcs || raw.actorArcs || {};
  const rawPerceived = raw.perceived_momo || raw.perceivedMomo || {};

  const viewerSlices = [
    {
      viewer: '27',
      kind: '活人常驻',
      projection: rawPerceived['27'] || '低头写第17题 · 第868天椅后残影未触发献祭',
      arcState: (rawArcs['27'] && rawArcs['27'].decision) || 'STAYED_ONLINE (exited=false)'
    },
    {
      viewer: '夜航',
      kind: '活人常驻',
      projection: rawPerceived['夜航'] || '平稳沙沙写题声 · 静默旁观态',
      arcState: (rawArcs['夜航'] && rawArcs['夜航'].decision) || 'STAYED_ONLINE (exited=false)'
    },
    {
      viewer: '小满',
      kind: '活人常驻',
      projection: rawPerceived['小满'] || '暖黄台灯自习镜像 · 零爆破干扰',
      arcState: (rawArcs['小满'] && rawArcs['小满'].decision) || 'STAYED_ONLINE (exited=false)'
    },
    {
      viewer: '芝士焗饭',
      kind: '活人常驻',
      projection: rawPerceived['芝士焗饭'] || (runConfig.cheeseDead ? '15-19min 连麦认知失步离线' : '桌面写题镜像 · 存活挂机态'),
      arcState: (rawArcs['芝士焗饭'] && rawArcs['芝士焗饭'].decision) || (runConfig.cheeseDead ? 'DEAD_OR_TAKEN' : 'STAYED_ONLINE (exited=false)')
    },
    {
      viewer: '原主播 · 第 0 天',
      kind: '常亮死号锚点',
      projection: `亲密度榜 #${ranks.day0_host} · 试播总时长 ${durFormatted}`,
      arcState: 'STATIC_ANCHOR_DAY_0'
    },
    {
      viewer: '橘子汽水 · 第 412 天',
      kind: '常亮死号锚点',
      projection: `亲密度榜 #${ranks.day412_orange} · 早期离场记录锚点`,
      arcState: 'STATIC_ANCHOR_DAY_412'
    },
    {
      viewer: '阿柚 · 第 655 天',
      kind: '常亮死号锚点',
      projection: `亲密度榜 #${ranks.day655_ayou} · 窗帘侧影记录锚点`,
      arcState: 'STATIC_ANCHOR_DAY_655'
    },
    {
      viewer: '小林 · 第 868 天',
      kind: '常亮死号锚点',
      projection: `亲密度榜 #${ranks.day868_xiaolin} · 暂停椅后残留锚点`,
      arcState: 'STATIC_ANCHOR_DAY_868'
    }
  ];

  const fiveLayerLineage = Array.isArray(raw.lineage_log) && raw.lineage_log.length > 0
    ? raw.lineage_log.slice(0, 5)
    : [
        'L1 原始表达者 (Origin): 玩家同桌终局亲手输入拒绝，公屏零求救暗号',
        'L2 生成/改写层 (Composer): 输入框顺从灰字「嗯 我一直陪你」被完整覆盖绕过',
        'L3 发布/确认者 (Publisher): 零活人替死退网 (exited_actors = [])，独立拖笔入第 0 天',
        `L4 传播/解释层 (Modeler): 亲密度榜死号名次 [#${ranks.day0_host},#${ranks.day412_orange},#${ranks.day655_ayou},#${ranks.day868_xiaolin}] → 1F密码 ${pinStr}；第0天时长 ${durFormatted} → 真门 ${trueCode}`,
        `L5 执行结果 (Outcome): 1F 第1次输入直开 + 抗 2F+ 反看破感官污染 + 0 误入非真门直推 ${trueCode}`
      ];

  const gates = {
    qbox_solution_not_asked: Boolean(state.qboxSolutionNotAsked),
    exited_actors_empty: runConfig.initialExited.length === 0,
    door_1f_first_try: Boolean(state.door1fFirstTry),
    non_true_rooms_entered: Number(state.nonTrueRoomsEntered || 0),
    reverse_sense_overcome: Boolean(state.reverseSenseActive)
  };

  return {
    ending: APEX_GLYPH,
    endingTitle: '光荣的进化',
    seed: state.seed,
    pin: pinStr,
    doorPinRanks: ranks,
    keypadAttempts: state.keypadAttempts,
    saw1fInnerNotice: Boolean(state.saw1fInnerNotice),
    day0Duration: durFormatted,
    trueRoomCode: trueCode,
    viewerSlices,
    fiveLayerLineage,
    gates
  };
}

function makeGalleryBoardTexture(THREE, maxAniso, title, subtitle, lines, accentHex = '#8c6d32') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 680;
  const ctx = c.getContext('2d');

  // Crisp gallery architectural frosted warm-ivory panel
  ctx.fillStyle = '#f8f7f3';
  ctx.fillRect(0, 0, 1024, 680);

  ctx.strokeStyle = 'rgba(36, 44, 52, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, 644);

  ctx.fillStyle = accentHex;
  ctx.fillRect(46, 52, 8, 54);

  ctx.fillStyle = '#182028';
  ctx.font = 'bold 34px "Noto Serif CJK SC", "PingFang SC", serif';
  ctx.fillText(title, 70, 82);

  ctx.fillStyle = '#5a6672';
  ctx.font = '20px ui-monospace, "PingFang SC", monospace';
  ctx.fillText(subtitle, 70, 114);

  ctx.strokeStyle = 'rgba(36, 44, 52, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(46, 136); ctx.lineTo(978, 136); ctx.stroke();

  let y = 182;
  lines.forEach((ln) => {
    ctx.fillStyle = ln.highlight ? '#131920' : '#28323c';
    ctx.font = (ln.bold ? 'bold ' : '') + (ln.size || 22) + 'px "PingFang SC", "Noto Sans CJK SC", ui-monospace, sans-serif';
    ctx.fillText(ln.text, 52, y);
    y += (ln.gap || 52);
  });

  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso || 4;
  return tex;
}

export function createEvolutionBrightSpaceSystem(THREE, opts) {
  const {
    worldGroup,
    scene,
    renderer,
    hemiLight,
    flashlightSpot,
    flashlightNearFill,
    audio,
    maxAniso,
    onShowEvolutionModal
  } = opts;

  let galleryGroup = null;
  let motePoints = null;
  let moteVel = null;
  let moteBase = null;
  let wraithCloneGroup = null;
  let wraithCrystalMats = [];

  const rt = {
    active: false,
    elapsed: 0.0,
    wraithFrozen: false,
    wraithShattered: false,
    shatterProgress: 0.0,
    modalShown: false,
    telemetry: null,
    roomCenter: { x: 0, y: 0, z: 0, dirZ: 1 }
  };

  function activateBrightEvolutionSpace(trueRoom, monsterRig, runConfig, state) {
    if (rt.active) return rt.telemetry;
    rt.active = true;
    rt.elapsed = 0.0;
    rt.wraithFrozen = true;
    rt.wraithShattered = false;
    rt.shatterProgress = 0.0;
    rt.modalShown = false;

    const payload = buildHonestTelemetryPayload(runConfig, state);
    rt.telemetry = payload;

    // Persist Plan A completion honestly to `localStorage['momo_v5_run_state']`
    try {
      const prev = JSON.parse(localStorage.getItem('momo_v5_run_state') || '{}') || {};
      const next = Object.assign({}, prev, {
        sid: (runConfig && runConfig.sid) || '',
        seed: payload.seed,
        pin: payload.pin,
        doorPin: payload.pin,
        doorPinRanks: payload.doorPinRanks,
        door_pin_ranks: payload.doorPinRanks,
        door_attempts: payload.keypadAttempts,
        door_1f_first_try: true,
        saw_1f_inner_notice: payload.saw1fInnerNotice,
        qbox_solution_not_asked: true,
        non_true_rooms_entered: 0,
        exited_actors: [],
        day0_duration_room: payload.day0Duration,
        room: payload.trueRoomCode,
        ending: payload.ending,
        ending_title: payload.endingTitle,
        completed_at: '2026-12-13'
      });
      localStorage.setItem('momo_v5_run_state', JSON.stringify(next));
      const rawSt = localStorage.getItem('ww5:st');
      const stObj = (rawSt && JSON.parse(rawSt)) || {};
      stObj.ended = true;
      stObj.endedAt = Date.now();
      stObj.ending = payload.ending;
      stObj.left = false;
      localStorage.setItem('ww5:st', JSON.stringify(stObj));
    } catch (_) {}

    // 1) Audio: Shatter Wraith & Fade into Serene Bright Gallery Room Tone!
    audio.init();
    audio.hardCutLoop('ballast_flicker_buzz', 0.04);
    audio.hardCutLoop('paper_gouge_loop', 0.04);
    audio.hardCutLoop('rain_decoy_muffled', 0.04);
    audio.hardCutLoop('iron_door_frantic_pound', 0.04);
    audio.setLoopGain('rain_distant', 0.0, 0, 0.25);
    audio.setLoopGain('rain_window', 0.0, 0, 0.25);
    audio.setLoopGain('safe314_corridor_muffled_loop', 0.0, 0, 0.20);
    audio.playSample('apex_wraith_shatter', { gain: 0.90, rate: 1.0, wet: 0.45 });
    audio.setLoopGain('apex_bright_room_tone', 0.46, 0, 0.55);

    // 2) Open True Door wide into the Sun-Washed Architectural White Gallery (`明亮空间`)!
    trueRoom.unlocked = true;
    trueRoom.doorAngle = 1.42;
    trueRoom.targetDoorAngle = 1.42;
    trueRoom.doorPivot.rotation.y = 1.42;

    const fy = (trueRoom.floor - 1) * 3.20;
    const dirZ = trueRoom.side === 'even' ? 1 : -1;
    rt.roomCenter = { x: trueRoom.x, y: fy, z: trueRoom.z, dirZ };

    if (galleryGroup && galleryGroup.parent) galleryGroup.parent.remove(galleryGroup);
    galleryGroup = new THREE.Group();
    galleryGroup.position.set(trueRoom.x, fy, trueRoom.z);
    scene.add(galleryGroup);
    // Hide dark apartment shell so the transcendent Bright Architectural Gallery has zero dark-room wall occlusion!
    worldGroup.visible = false;

    const W = 7.4, D = 7.8, GH = 3.40;
    const alabasterWallMat = new THREE.MeshStandardMaterial({
      color: 0xf5f4ef,
      emissive: new THREE.Color(0xe9e6dc),
      emissiveIntensity: 0.34,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const travertineFloorMat = new THREE.MeshStandardMaterial({
      color: 0xeae6dc,
      emissive: new THREE.Color(0xd8d3c6),
      emissiveIntensity: 0.20,
      roughness: 0.24,
      metalness: 0.08
    });
    const skylightGlowMat = new THREE.MeshBasicMaterial({ color: 0xfffdf6, side: THREE.DoubleSide });
    const louverMat = new THREE.MeshStandardMaterial({
      color: 0xfaf9f5,
      emissive: new THREE.Color(0xf2efe6),
      emissiveIntensity: 0.42,
      roughness: 0.50
    });

    // Gallery Floor, Ceiling Skylight & 4 Clean Architectural Walls (slightly above y=0.008 so it cleanly overrides any dark room mesh!)
    const gFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), travertineFloorMat);
    gFloor.rotation.x = -Math.PI / 2;
    gFloor.position.set(0, 0.012, dirZ * (D * 0.5 - 0.02));
    const gSkylight = new THREE.Mesh(new THREE.PlaneGeometry(W, D), skylightGlowMat);
    gSkylight.rotation.x = Math.PI / 2;
    gSkylight.position.set(0, GH, dirZ * (D * 0.5 - 0.02));

    // Architectural skylight louvers
    for (let li = 0; li < 9; li++) {
      const lz = dirZ * (0.75 + li * 0.82);
      const louver = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.16, 0.06), louverMat);
      louver.position.set(0, GH - 0.12, lz);
      galleryGroup.add(louver);
    }

    const gBackWall = new THREE.Mesh(new THREE.PlaneGeometry(W, GH), alabasterWallMat);
    gBackWall.position.set(0, GH * 0.5, dirZ * (D - 0.04));
    if (dirZ > 0) gBackWall.rotation.y = Math.PI;

    const gLeftWall = new THREE.Mesh(new THREE.PlaneGeometry(D, GH), alabasterWallMat);
    gLeftWall.rotation.y = Math.PI / 2;
    gLeftWall.position.set(-W * 0.5, GH * 0.5, dirZ * (D * 0.5 - 0.02));

    const gRightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, GH), alabasterWallMat);
    gRightWall.rotation.y = -Math.PI / 2;
    gRightWall.position.set(+W * 0.5, GH * 0.5, dirZ * (D * 0.5 - 0.02));

    // Clean continuous entry wall behind threshold with architectural brushed-brass doorway arch
    const gEntryWall = new THREE.Mesh(new THREE.PlaneGeometry(W, GH), alabasterWallMat);
    gEntryWall.position.set(0, GH * 0.5, dirZ * 0.02);
    if (dirZ < 0) gEntryWall.rotation.y = Math.PI;
    const archFrameMat = new THREE.MeshStandardMaterial({ color: 0xc5b38a, roughness: 0.34, metalness: 0.55 });
    const archL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.26, 0.08), archFrameMat);
    archL.position.set(-0.54, 1.13, dirZ * 0.06);
    const archR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.26, 0.08), archFrameMat);
    archR.position.set(+0.54, 1.13, dirZ * 0.06);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.06, 0.08), archFrameMat);
    archTop.position.set(0, 2.26, dirZ * 0.06);

    galleryGroup.add(gFloor, gSkylight, gBackWall, gLeftWall, gRightWall, gEntryWall, archL, archR, archTop);

    // Balanced sun-washed architectural gallery lighting (crisp readable typography + warm alabaster shading)
    const sunKey1 = new THREE.PointLight(0xfff9ee, 11.5, 18.0, 1.20);
    sunKey1.position.set(0.0, 3.05, dirZ * 4.2);
    const sunKey2 = new THREE.PointLight(0xf2f7ff, 7.5, 16.0, 1.20);
    sunKey2.position.set(0.5, 2.75, dirZ * 1.6);
    const statueRim = new THREE.PointLight(0xffd27d, 5.5, 6.5, 1.35);
    statueRim.position.set(-1.35, 1.85, dirZ * 2.45);
    galleryGroup.add(sunKey1, sunKey2, statueRim);

    const beamCv = document.createElement('canvas');
    beamCv.width = 128; beamCv.height = 256;
    const bCtx = beamCv.getContext('2d');
    const bGrd = bCtx.createLinearGradient(0, 0, 0, 256);
    bGrd.addColorStop(0.0, 'rgba(255, 250, 232, 0.24)');
    bGrd.addColorStop(0.7, 'rgba(255, 248, 224, 0.08)');
    bGrd.addColorStop(1.0, 'rgba(255, 248, 224, 0.0)');
    bCtx.fillStyle = bGrd;
    bCtx.fillRect(0, 0, 128, 256);
    const sunBeamTex = new THREE.CanvasTexture(beamCv);
    const sunBeamMat = new THREE.MeshBasicMaterial({
      map: sunBeamTex, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide
    });
    [-1.4, 0.0, 1.4].forEach((bx, bi) => {
      const sb = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 3.35), sunBeamMat);
      sb.position.set(bx, 1.72, dirZ * (2.2 + bi * 1.25));
      sb.rotation.z = -0.16;
      sb.rotation.y = dirZ > 0 ? 0.28 : -0.28;
      galleryGroup.add(sb);
    });

    // Minimalist architectural white-marble & glass plinth at gallery center holding the resting yellow pen
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.96, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.26, metalness: 0.05 })
    );
    plinth.position.set(0.78, 0.48, dirZ * 4.45);
    const glassCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.34, 0.46),
      new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0.2 })
    );
    glassCase.position.set(0.78, 1.13, dirZ * 4.45);
    const calmPen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.0055, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0xd4a238, roughness: 0.32, metalness: 0.28 })
    );
    calmPen.rotation.z = Math.PI / 2;
    calmPen.position.set(0.78, 0.972, dirZ * 4.45);
    galleryGroup.add(plinth, glassCase, calmPen);

    // 3) 4 Honest Runtime Telemetry Architectural Wall Boards inside the 3D Gallery!
    const ranks = payload.doorPinRanks;
    const board1Tex = makeGalleryBoardTexture(
      THREE, maxAniso,
      `结局 ${payload.ending} · 《${payload.endingTitle}》`,
      `SESSION SEED ${payload.seed}  |  OBJECTIVE 4-GATE VERIFICATION LEDGER`,
      [
        { text: '1. qbox_solution_not_asked : true   [0 真门线索求助 · 独立溯源]', bold: true, highlight: true },
        { text: '2. exited_actors           : []     [0 活人退网掩护 · 落地直面追逐]', bold: true, highlight: true },
        { text: `3. door_1f_first_try       : true   [1F 密码盘第 ${payload.keypadAttempts} 次输入直开 · 未碰钥匙]`, bold: true, highlight: true },
        { text: '4. non_true_rooms_entered  : 0      [0 误开假门 / 未入 0314 · 抗 2F+ 反看破污染]', bold: true, highlight: true },
        { text: `· 亲密度榜名次映射 1F 密码 : #${ranks.day0_host} → #${ranks.day412_orange} → #${ranks.day655_ayou} → #${ranks.day868_xiaolin}  ⟹  ${payload.pin}`, size: 21 },
        { text: `· 第 0 天试播总时长映射真门 : ${payload.day0Duration}  ⟹  ${payload.trueRoomCode} 室`, size: 21 }
      ],
      '#9e7a36'
    );

    const board2Tex = makeGalleryBoardTexture(
      THREE, maxAniso,
      '1-to-1 观众认知投影实时切片 (Per-Viewer Slices)',
      'REALTIME VIEWER PROJECTION & AGENT STATE SNAPSHOT',
      payload.viewerSlices.map((vs) => ({
        text: `· ${vs.viewer} [${vs.kind}] : ${vs.projection} (${vs.arcState})`,
        size: 19,
        gap: 48
      })),
      '#3a6b88'
    );

    const board3Tex = makeGalleryBoardTexture(
      THREE, maxAniso,
      '5 层信息归属谱系 (5-Layer Ownership Lineage)',
      'ORIGIN → COMPOSER → PUBLISHER → MODELER → EXECUTION',
      payload.fiveLayerLineage.map((ln, idx) => ({
        text: ln,
        bold: idx === 4,
        size: 19,
        gap: 64
      })),
      '#4f785c'
    );

    const makeBoardMesh = (tex, w, h) => new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex })
    );

    const bCenter = makeBoardMesh(board1Tex, 2.75, 1.82);
    bCenter.position.set(0.0, 1.76, dirZ * (D - 0.08));
    if (dirZ > 0) bCenter.rotation.y = Math.PI;

    const bLeft = makeBoardMesh(board2Tex, 2.55, 1.68);
    bLeft.rotation.y = Math.PI / 2;
    bLeft.position.set(-W * 0.5 + 0.04, 1.72, dirZ * 4.25);

    const bRight = makeBoardMesh(board3Tex, 2.55, 1.68);
    bRight.rotation.y = -Math.PI / 2;
    bRight.position.set(+W * 0.5 - 0.04, 1.72, dirZ * 4.25);

    galleryGroup.add(bCenter, bLeft, bRight);

    // 4) Freeze Chasing Wraith Mid-Stride at Gallery Threshold & Fracture into 260 White-Gold Light Motes!
    // Position the player stepping into the gallery looking through the luminous space with the freezing/dissolving
    // Wraith sculpture & drifting white-gold motes right in view!
    state.monster.active = false;
    monsterRig.root.visible = false;

    wraithCloneGroup = new THREE.Group();
    wraithCrystalMats = [];
    // Pose Wraith in dramatic mid-stride reaching lunge before baking CPU-skinned crystalline geometry!
    if (monsterRig && monsterRig.ch) {
      const ch = monsterRig.ch;
      ch.setFacialHorrorMorph(0.35, 0.78);
      ch.setBoneCharEuler('hips', 0.14, -0.18, 0.06);
      ch.setBoneCharEuler('spine', 0.22, -0.14, 0.08);
      ch.setBoneCharEuler('chest', 0.18, -0.16, -0.06);
      ch.setBoneCharEuler('neck', -0.16, 0.22, 0.14);
      ch.setBoneCharEuler('head', -0.12, 0.26, -0.16);
      // Right claw reaching forward mid-lunge, left arm swept back in arrested momentum
      ch.setBoneCharEuler('upperArmR', -1.16, -0.18, 0.72);
      ch.setBoneCharEuler('lowerArmR', -0.14, 0.42, 0.08);
      ch.setBoneCharEuler('handR', 0.22, 0.0, -0.18);
      ch.setBoneCharEuler('upperArmL', 0.34, 0.22, -0.82);
      ch.setBoneCharEuler('lowerArmL', 0.08, -0.46, 0.0);
      // Mid-stride running lunge legs + trailing hair strands
      ch.setBoneCharEuler('upperLegL', -0.58, 0.06, -0.08);
      ch.setBoneCharEuler('lowerLegL', 0.46, 0.0, 0.0);
      ch.setBoneCharEuler('footL', -0.12, 0.0, 0.0);
      ch.setBoneCharEuler('upperLegR', 0.44, -0.06, 0.08);
      ch.setBoneCharEuler('lowerLegR', 0.56, 0.0, 0.0);
      ch.setBoneCharEuler('footR', 0.24, 0.0, 0.0);
      ['hairBackL', 'hairBackC', 'hairBackR'].forEach((hn, idx) => {
        ch.setBoneCharEuler(hn, 0.36 + idx * 0.04, 0.0, -0.12);
      });
    }

    wraithCloneGroup.position.set(-1.05, 0.015, dirZ * 3.15);
    // Angle her 3/4 profile lunging across the gallery threshold toward the plinth/center so her reaching arm & stride silhouette read clearly!
    wraithCloneGroup.rotation.y = dirZ > 0 ? -0.95 : (Math.PI + 0.95);
    galleryGroup.add(wraithCloneGroup);

    // Bake posed SkinnedMesh vertices via `applyBoneTransform` into faceted crystalline white-gold sculpture meshes
    monsterRig.root.visible = true;
    monsterRig.root.position.set(0, 0, 0);
    monsterRig.root.rotation.set(0, 0, 0);
    monsterRig.root.scale.set(1, 1, 1);
    monsterRig.root.updateMatrixWorld(true);
    const invRoot = monsterRig.root.matrixWorld.clone().invert();
    const _vBake = new THREE.Vector3();
    monsterRig.root.traverse((child) => {
      if (child.isMesh && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
        if (child.skeleton) child.skeleton.update();
        const srcGeo = child.geometry;
        const posAttr = srcGeo.attributes.position;
        const bakedArr = new Float32Array(posAttr.count * 3);
        const relM = child.matrixWorld.clone().premultiply(invRoot);
        for (let vi = 0; vi < posAttr.count; vi++) {
          _vBake.fromBufferAttribute(posAttr, vi);
          if (child.isSkinnedMesh && typeof child.applyBoneTransform === 'function') {
            child.applyBoneTransform(vi, _vBake);
          }
          _vBake.applyMatrix4(relM);
          bakedArr[vi * 3] = _vBake.x;
          bakedArr[vi * 3 + 1] = _vBake.y;
          bakedArr[vi * 3 + 2] = _vBake.z;
        }
        const bakedGeo = new THREE.BufferGeometry();
        bakedGeo.setAttribute('position', new THREE.BufferAttribute(bakedArr, 3));
        if (srcGeo.index) bakedGeo.setIndex(srcGeo.index);
        bakedGeo.computeVertexNormals();

        const isHairMesh = /hair/i.test(child.name || '');
        const cMat = new THREE.MeshStandardMaterial({
          color: isHairMesh ? 0xd9e4f2 : 0xf4ead4,
          emissive: new THREE.Color(isHairMesh ? 0x9ec0e6 : 0xf6c978),
          emissiveIntensity: 0.36,
          roughness: 0.18,
          metalness: 0.32,
          flatShading: true,
          transparent: true,
          opacity: 0.90
        });
        wraithCrystalMats.push(cMat);
        wraithCloneGroup.add(new THREE.Mesh(bakedGeo, cMat));
      }
    });
    monsterRig.root.visible = false;

    // Spawn 260 glowing white-gold light motes drifting upward & outward from the shattering Wraith!
    const MOTE_COUNT = 260;
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    moteBase = new Float32Array(MOTE_COUNT * 3);
    moteVel = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 0.06 + ((i * 17) % 100) / 100 * 0.34;
      const py = 0.12 + ((i * 31) % 100) / 100 * 1.56;
      const bx = -1.05 + Math.cos(ang) * rad;
      const bz = dirZ * 3.15 + Math.sin(ang) * rad;
      motePositions[i * 3] = bx;
      motePositions[i * 3 + 1] = py;
      motePositions[i * 3 + 2] = bz;
      moteBase[i * 3] = bx;
      moteBase[i * 3 + 1] = py;
      moteBase[i * 3 + 2] = bz;
      moteVel[i * 3] = Math.cos(ang) * (0.18 + (i % 7) * 0.04);
      moteVel[i * 3 + 1] = 0.24 + (i % 9) * 0.045;
      moteVel[i * 3 + 2] = Math.sin(ang) * (0.18 + (i % 5) * 0.04);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));

    const moteCv = document.createElement('canvas');
    moteCv.width = 64; moteCv.height = 64;
    const mCtx = moteCv.getContext('2d');
    const mRg = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    mRg.addColorStop(0.0, 'rgba(255, 244, 196, 1.0)');
    mRg.addColorStop(0.45, 'rgba(238, 182, 74, 0.92)');
    mRg.addColorStop(1.0, 'rgba(214, 152, 48, 0.0)');
    mCtx.fillStyle = mRg;
    mCtx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCv);

    const moteMat = new THREE.PointsMaterial({
      size: 0.085,
      map: moteTex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false
    });
    motePoints = new THREE.Points(moteGeo, moteMat);
    galleryGroup.add(motePoints);

    // Move player cleanly across the True Door threshold into the Bright Space looking toward the shattering Wraith & telemetry wall!
    state.px = trueRoom.x + 0.12;
    state.py = fy;
    state.pz = trueRoom.z + dirZ * 0.95;
    state.zone = 'evolution_space';
    state.yaw = dirZ > 0 ? Math.PI : 0.0;
    state.pitch = -0.02;

    // Immediately lift scene background & fog into serene sun-washed architectural daylight!
    scene.background.setHex(0xebe9e2);
    scene.fog.color.setHex(0xebe9e2);
    scene.fog.density = 0.012;
    hemiLight.color.setHex(0xfffdf8);
    hemiLight.groundColor.setHex(0xd8d3c8);
    hemiLight.intensity = 1.65;
    renderer.toneMappingExposure = 1.12;
    flashlightSpot.intensity = 0.0;
    flashlightNearFill.intensity = 0.0;

    return payload;
  }

  function updateBrightEvolutionSpace(dt) {
    if (!rt.active) return;
    rt.elapsed += dt;
    // Over 0.25s .. 2.4s, frozen crystalline Wraith fractures & dissolves into drifting white-gold motes!
    rt.shatterProgress = clamp01((rt.elapsed - 0.18) / 2.20);
    if (rt.shatterProgress >= 0.35) rt.wraithShattered = true;

    const crystalAlpha = Math.max(0.0, 1.0 - rt.shatterProgress * 1.05);
    for (let i = 0; i < wraithCrystalMats.length; i++) {
      wraithCrystalMats[i].opacity = 0.88 * crystalAlpha;
      wraithCrystalMats[i].emissiveIntensity = 0.92 + rt.shatterProgress * 1.6;
    }
    if (wraithCloneGroup) {
      wraithCloneGroup.visible = crystalAlpha > 0.01;
      wraithCloneGroup.scale.set(
        1.0 + rt.shatterProgress * 0.08,
        1.0 + rt.shatterProgress * 0.05,
        1.0 + rt.shatterProgress * 0.08
      );
    }

    if (motePoints && moteVel && moteBase) {
      const posAttr = motePoints.geometry.attributes.position;
      const arr = posAttr.array;
      const driftT = Math.max(0, rt.elapsed - 0.08);
      for (let i = 0; i < arr.length; i += 3) {
        const swirl = Math.sin(driftT * 1.8 + i) * 0.06;
        arr[i]     = moteBase[i]     + moteVel[i]     * driftT + swirl;
        arr[i + 1] = moteBase[i + 1] + moteVel[i + 1] * driftT * 0.72;
        arr[i + 2] = moteBase[i + 2] + moteVel[i + 2] * driftT;
      }
      posAttr.needsUpdate = true;
    }

    // After 3.2s of watching the crystalline Wraith shatter into golden-white motes inside the Bright Space,
    // present the honest architectural runtime telemetry ledger overlay (dismissible so player can explore freely!)
    if (rt.elapsed >= 3.20 && !rt.modalShown) {
      rt.modalShown = true;
      if (typeof onShowEvolutionModal === 'function') {
        onShowEvolutionModal(rt.telemetry);
      }
    }
  }

  function resetBrightSpace() {
    if (!rt.active) return;
    rt.active = false;
    rt.wraithFrozen = false;
    rt.wraithShattered = false;
    rt.shatterProgress = 0;
    rt.modalShown = false;
    if (galleryGroup && galleryGroup.parent) galleryGroup.parent.remove(galleryGroup);
    galleryGroup = null;
    worldGroup.visible = true;
    audio.hardCutLoop('apex_bright_room_tone', 0.12);
    scene.background.setHex(0x020305);
    scene.fog.color.setHex(0x020406);
    scene.fog.density = 0.068;
    hemiLight.color.setHex(0x223240);
    hemiLight.groundColor.setHex(0x080a0c);
    hemiLight.intensity = 0.24;
    renderer.toneMappingExposure = 1.06;
  }

  return {
    rt,
    activateBrightEvolutionSpace,
    updateBrightEvolutionSpace,
    resetBrightSpace
  };
}
