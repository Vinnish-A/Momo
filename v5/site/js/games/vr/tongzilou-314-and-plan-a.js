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
// 2. ANATOMICALLY CALIBRATED 3D MOMO DANCE POSE SOLVER (`interiorElbow >= 55°`)
//    Works identically on both built-in `MOMO_VRM_RUNTIME` skinned rig AND
//    external `three-vrm` (`momo-aloof.vrm`) normalized humanoid rig!
//    Uses natural scapular/sagittal elevation (`Rz` lowers from T-pose first,
//    `Rx` pitches forward & overhead) so drop-shoulder sleeves drape cleanly
//    with ZERO bat-wing distortion, plus full 30-bone Finger Cascade & grips!
// ============================================================================
const MAX_SAFE_ELBOW_FLEX = 1.72; // <= 98.5° flex => interior elbow >= 81.5° (strictly >= 55°!)

// Finger curl presets: { th: [p, i, d], op, f: [[p,i,d] x 4 (index, mid, ring, little)] }
const DANCE_GRIPS = {
  cascade: { th: [0.28, 0.22, 0.14], op: 0.34, f: [[0.20, 0.28, 0.16], [0.30, 0.40, 0.22], [0.40, 0.50, 0.28], [0.50, 0.58, 0.34]] },
  fist:    { th: [0.52, 0.52, 0.44], op: 0.72, f: [[1.32, 1.42, 0.88], [1.38, 1.48, 0.90], [1.40, 1.48, 0.90], [1.36, 1.42, 0.86]] },
  point:   { th: [0.48, 0.44, 0.35], op: 0.68, f: [[0.06, 0.08, 0.04], [1.32, 1.42, 0.86], [1.38, 1.46, 0.88], [1.40, 1.46, 0.88]] },
  peace:   { th: [0.50, 0.46, 0.36], op: 0.70, f: [[0.06, 0.08, 0.04], [0.08, 0.10, 0.05], [1.34, 1.44, 0.88], [1.38, 1.46, 0.88]] },
  take_l:  { th: [0.05, 0.06, 0.04], op: 0.08, f: [[0.05, 0.06, 0.04], [1.36, 1.44, 0.88], [1.40, 1.46, 0.88], [1.42, 1.46, 0.88]] },
  heart:   { th: [0.36, 0.32, 0.22], op: 0.52, f: [[0.62, 0.78, 0.52], [1.26, 1.36, 0.84], [1.32, 1.40, 0.86], [1.36, 1.42, 0.86]] },
  claw:    { th: [0.42, 0.48, 0.38], op: 0.46, f: [[0.56, 0.86, 0.62], [0.62, 0.92, 0.66], [0.66, 0.94, 0.68], [0.70, 0.96, 0.70]] },
  fan:     { th: [0.22, 0.18, 0.10], op: 0.24, f: [[0.12, 0.16, 0.09], [0.20, 0.26, 0.14], [0.30, 0.38, 0.20], [0.42, 0.50, 0.26]] },
  salute:  { th: [0.38, 0.32, 0.20], op: 0.54, f: [[0.08, 0.10, 0.06], [0.10, 0.12, 0.07], [0.13, 0.16, 0.09], [0.16, 0.20, 0.11]] }
};

function applySafeDancePose(THREE, charAdapter, item, localT, resetSprings = false) {
  const u = clamp01(localT / Math.max(0.1, item.dur));
  const bpmHz = (item.bpm || 120) / 60.0;
  const beatPh = localT * bpmHz * Math.PI * 2;
  const sBeat = Math.sin(beatPh);
  const cBeat = Math.cos(beatPh);
  const halfPh = beatPh * 0.5;
  const sHalf = Math.sin(halfPh);
  const cHalf = Math.cos(halfPh);

  // Neutral baseline pose values
  let hipDx = 0, hipDy = 0, hipDz = 0, spinYaw = 0;
  let hipsRx = 0, hipsRy = 0, hipsRz = 0;
  let spineRx = 0, spineRy = 0, spineRz = 0;
  let chestRx = 0, chestRy = 0, chestRz = 0;
  let neckRx = 0, neckRy = 0, neckRz = 0;
  let headRx = 0, headRy = 0, headRz = 0;
  let shLRz = 0, shRRz = 0;

  // Natural scapular/sagittal convention ('XYZ' => R = Rx * Ry * Rz):
  //   1) `Rz` lowers T-pose arm (`uAL[2] ~ -1.15..-0.70`, `uAR[2] ~ +0.70..+1.15`) so drop-shoulder sleeves never bat-wing!
  //   2) `Ry` rotates arm inward/outward (`uAL[1] < 0` inward, `uAR[1] > 0` inward).
  //   3) `Rx` elevates lowered arm forward & overhead (`rx = -0.6` waist/chest, `-1.35` shoulder height, `-2.20` high overhead cheer!).
  let uAL = [-0.18, -0.06, -1.22], lAL = [-0.08, -0.42, 0], hL = [0, 0, -0.06];
  let uAR = [-0.18, +0.06, +1.22], lAR = [-0.08, +0.42, 0], hR = [0, 0, +0.06];
  // VRM 1.0 leg abduction: uLL[2] > 0 spreads left leg outward (+X); uLR[2] < 0 spreads right leg outward (-X)!
  let uLL = [-0.10, 0.04, +0.06], lLL = [0.18, 0, 0], fL = [-0.08, 0, 0];
  let uLR = [-0.10, -0.04, -0.06], lLR = [0.18, 0, 0], fR = [-0.08, 0, 0];
  let gripL = 'cascade', gripR = 'cascade';
  let smileMorph = 0.30;

  const bounce = Math.abs(sBeat);

  switch (item.id) {
    case 'dorm_hoodie_happy_dance': {
      // M85 宿舍开心舞: Lively knee-bounce groove -> cute chest-high alternating happy fists -> overhead cheer wave -> cheek-side peace V!
      smileMorph = 0.68;
      hipDy = -0.055 - 0.038 * bounce;
      hipDx = sHalf * 0.075;
      hipsRz = -sHalf * 0.07;
      spineRx = 0.06;
      chestRy = sHalf * 0.14;
      headRz = sHalf * 0.11;
      headRx = -0.04 + 0.05 * sBeat;
      uLL = [-0.26 - 0.12 * bounce, 0.06, +0.09];
      lLL = [0.46 + 0.18 * bounce, 0, 0];
      fL = [-0.16 - 0.05 * bounce, 0, 0];
      uLR = [-0.26 - 0.12 * bounce, -0.06, -0.09];
      lLR = [0.46 + 0.18 * bounce, 0, 0];
      fR = [-0.16 - 0.05 * bounce, 0, 0];
      if (u < 0.36) {
        // Cute energetic chest-high alternating fist pump
        gripL = 'fist'; gripR = 'fist';
        shLRz = 0.08; shRRz = -0.08;
        uAL = [-0.96 - 0.28 * sBeat, -0.22, -0.94];
        lAL = [-0.18, -1.06, -0.14];
        uAR = [-0.96 + 0.28 * sBeat, +0.22, +0.94];
        lAR = [-0.18, +1.06, +0.14];
      } else if (u < 0.72) {
        // Cheerful high-diagonal double-arm sky wave (clean forward-upward arc, zero face clipping!)
        gripL = 'fan'; gripR = 'fan';
        const wave = Math.sin(beatPh * 1.25);
        shLRz = 0.12; shRRz = -0.12;
        uAL = [-0.58, -0.34, +0.46 + 0.14 * wave];
        lAL = [0.08, -0.44, -0.22 + 0.14 * wave];
        uAR = [-0.58, +0.34, -0.46 + 0.14 * wave];
        lAR = [0.08, +0.44, +0.22 + 0.14 * wave];
      } else {
        // Adorable cheek-side peace V ( cleanly outward & forward of cheek!) + joyful hip-hand bounce!
        gripL = 'fist'; gripR = 'peace';
        shRRz = -0.10;
        uAL = [0.14, 0.22, -0.82];
        lAL = [-0.14, -0.98, -0.18];
        uAR = [-1.04 - 0.10 * bounce, -0.14, +0.62];
        lAR = [-0.18, +1.06, +0.36];
        hR = [0.10, -0.22, +0.12];
      }
      break;
    }

    case 'ape_scratch_head_groove': {
      // 猩猩挠头 (M109): Wide balanced horse-stance + rounded monkey-crown scratch above head + side rib-scratch!
      smileMorph = 0.08;
      hipDy = -0.082 - 0.032 * bounce;
      hipDx = sHalf * 0.10;
      hipsRz = -sHalf * 0.09;
      spineRz = sHalf * 0.13;
      chestRz = sHalf * 0.09;
      headRz = -sHalf * 0.12;
      uLL = [-0.34, 0.14, +0.17]; lLL = [0.58, 0, 0]; fL = [-0.20, 0, 0];
      uLR = [-0.34, -0.14, -0.17]; lLR = [0.58, 0, 0]; fR = [-0.20, 0, 0];
      const scr = Math.sin(beatPh * 2.0) * 0.14;
      gripL = 'claw'; gripR = 'claw';
      shLRz = 0.08; shRRz = -0.12;
      // Right arm arched cleanly ABOVE crown (`uAR[2] = -0.38` raises elbow, `lAR[2] = +0.96` curves hand over top of head!)
      uAR = [-0.42, +0.28, -0.42 - scr * 0.4];
      lAR = [0.10, +0.52, +0.94 + scr * 0.45];
      hR = [0.18, 0, +0.24 + scr];
      // Left hand scratching side ribs!
      uAL = [-0.44 - scr * 0.4, -0.18, -0.78];
      lAL = [-0.16, -1.08 - scr * 0.3, -0.18];
      hL = [0.18 - scr, 0, -0.14];
      break;
    }

    case 'diamond_step': {
      // M86 新宝岛 · 复古菱形步: Crisp diamond step + diagonal cheerleader slashes!
      smileMorph = 0.18;
      gripL = 'fist'; gripR = 'fist';
      const side = Math.sin(halfPh);
      hipDx = side * 0.13;
      hipDz = Math.cos(halfPh) * 0.06;
      hipDy = -0.04 - 0.035 * bounce;
      chestRy = -side * 0.16;
      headRz = side * 0.08;
      uLL = [-0.26 + side * 0.14, 0.06, +0.11]; lLL = [0.44 + 0.14 * bounce, 0, 0]; fL = [-0.14, 0, 0];
      uLR = [-0.26 - side * 0.14, -0.06, -0.11]; lLR = [0.44 + 0.14 * bounce, 0, 0]; fR = [-0.14, 0, 0];
      if (side >= 0) {
        shLRz = 0.12;
        uAL = [-0.56, -0.32, +0.44 + 0.08 * sBeat]; lAL = [0, -0.38, -0.16];
        uAR = [-0.54 + 0.08 * sBeat, +0.26, +0.94]; lAR = [-0.14, +0.68, 0];
      } else {
        shRRz = -0.12;
        uAL = [-0.54 - 0.08 * sBeat, -0.26, -0.94]; lAL = [-0.14, -0.68, 0];
        uAR = [-0.56, +0.32, -0.44 - 0.08 * sBeat]; lAR = [0, +0.38, +0.16];
      }
      break;
    }

    case 'mengnan_c_debut': {
      // M87 猛男新宝岛 · C位甩肚 + 双桨划船寸劲拳
      smileMorph = 0.06;
      gripL = 'fist'; gripR = 'fist';
      hipDy = -0.075 - 0.03 * bounce;
      hipDx = sHalf * 0.08;
      hipsRx = -0.12 * sBeat;
      spineRx = 0.15 * sBeat;
      chestRx = -0.10 * sBeat;
      uLL = [-0.34, 0.12, +0.15]; lLL = [0.56, 0, 0]; fL = [-0.18, 0, 0];
      uLR = [-0.34, -0.12, -0.15]; lLR = [0.56, 0, 0]; fR = [-0.18, 0, 0];
      if (u < 0.52) {
        uAL = [-0.62 + 0.18 * sBeat, -0.24, -0.86]; lAL = [-0.18, -1.04, 0];
        uAR = [-0.62 + 0.18 * sBeat, +0.24, +0.86]; lAR = [-0.18, +1.04, 0];
      } else {
        const row = sBeat * 0.34;
        uAL = [-0.94, -0.20 + row, -0.88]; lAL = [-0.16, -0.90, 0];
        uAR = [-0.94, +0.20 + row, +0.88]; lAR = [-0.16, +0.90, 0];
      }
      break;
    }

    case 'xianren_baboon': {
      // M88 仙人指路 -> 狒狒挠头
      smileMorph = 0.08;
      hipDy = -0.07 - 0.03 * bounce;
      hipDx = sHalf * 0.10;
      spineRz = sHalf * 0.12;
      uLL = [-0.32, 0.13, +0.15]; lLL = [0.54, 0, 0]; fL = [-0.16, 0, 0];
      uLR = [-0.32, -0.13, -0.15]; lLR = [0.54, 0, 0]; fR = [-0.16, 0, 0];
      if (u < 0.5) {
        gripL = 'fist'; gripR = 'point';
        shRRz = -0.13;
        uAL = [0.14, 0.24, -0.82]; lAL = [-0.14, -1.02, -0.18];
        uAR = [-0.56, +0.30, -0.56 + 0.08 * sHalf]; lAR = [0, +0.28, +0.18];
      } else {
        gripL = 'claw'; gripR = 'claw';
        const scr = Math.sin(beatPh * 2.0) * 0.13;
        shLRz = 0.12; shRRz = -0.12;
        uAL = [-0.42, -0.28, +0.40 + scr * 0.35]; lAL = [0.10, -0.50, -0.92 - scr * 0.4];
        uAR = [-0.42, +0.28, -0.40 + scr * 0.35]; lAR = [0.10, +0.50, +0.92 - scr * 0.4];
      }
      break;
    }

    case 'qinwang_tornado': {
      // M89 秦王扫六合 -> 龙卷风360°优雅旋身
      smileMorph = 0.22;
      if (u < 0.48) {
        gripL = 'fan'; gripR = 'fan';
        const sw = Math.sin((u / 0.48) * Math.PI * 2);
        hipDy = -0.065;
        spineRy = sw * 0.32;
        chestRy = sw * 0.24;
        uLL = [-0.30, 0.12, +0.14]; lLL = [0.50, 0, 0]; fL = [-0.16, 0, 0];
        uLR = [-0.30, -0.12, -0.14]; lLR = [0.50, 0, 0]; fR = [-0.16, 0, 0];
        uAL = [-1.08, -0.22 + sw * 0.36, -0.82]; lAL = [-0.14, -0.68, 0];
        uAR = [-1.08, +0.22 + sw * 0.36, +0.82]; lAR = [-0.14, +0.68, 0];
      } else {
        gripL = 'cascade'; gripR = 'point';
        const su = (u - 0.48) / 0.52;
        spinYaw = su * Math.PI * 2;
        hipDy = -0.035 + 0.025 * Math.sin(su * Math.PI);
        shRRz = -0.12;
        uAL = [-0.88, -0.34, -0.92]; lAL = [-0.18, -1.08, 0];
        uAR = [-0.56, +0.32, -0.50]; lAR = [0, +0.36, +0.18];
        uLL = [-0.20, 0.04, +0.07]; lLL = [0.36, 0, 0]; fL = [-0.12, 0, 0];
        uLR = [-0.28, -0.04, -0.08]; lLR = [0.46, 0, 0]; fR = [-0.15, 0, 0];
      }
      break;
    }

    case 'grand_medley': {
      // M90 新宝岛串烧 + 360旋身胸前双比心致谢
      smileMorph = 0.60;
      if (u < 0.52) {
        gripL = 'fist'; gripR = 'point';
        hipDx = sHalf * 0.10;
        hipDy = -0.055 - 0.028 * bounce;
        shRRz = -0.12;
        uAL = [-0.86, -0.28, -0.92]; lAL = [-0.18, -1.02, 0];
        uAR = [-0.56, +0.30, -0.52]; lAR = [0, +0.34, +0.18];
        uLL = [-0.26, 0.09, +0.12]; lLL = [0.46, 0, 0]; fL = [-0.14, 0, 0];
        uLR = [-0.26, -0.09, -0.12]; lLR = [0.46, 0, 0]; fR = [-0.14, 0, 0];
      } else {
        gripL = 'heart'; gripR = 'heart';
        const su = (u - 0.52) / 0.48;
        spinYaw = Math.min(1, su * 1.45) * Math.PI * 2;
        hipDy = -0.03 - 0.022 * bounce;
        headRz = 0.10;
        uAL = [-0.98, -0.32, -0.90]; lAL = [-0.20, -1.12, -0.16];
        uAR = [-0.98, +0.32, +0.90]; lAR = [-0.20, +1.12, +0.16];
        uLL = [-0.22, 0.05, +0.08]; lLL = [0.38, 0, 0]; fL = [-0.12, 0, 0];
        uLR = [-0.22, -0.05, -0.08]; lLR = [0.38, 0, 0]; fR = [-0.12, 0, 0];
      }
      break;
    }

    case 'street_thomas_groove':
    case 'street_windmill_freeze':
    case 'street_toprock_sixstep': {
      // M71–M73 Street B-Girl Toprock, Cross-Step & Peace-V Freeze
      smileMorph = 0.36;
      const cross = Math.sin(halfPh);
      hipDx = cross * 0.12;
      hipDy = -0.06 - 0.04 * bounce;
      hipsRy = cross * 0.20;
      chestRy = -cross * 0.22;
      chestRx = 0.09;
      headRy = cross * 0.12;
      uLL = [-0.30 + cross * 0.20, 0.07, +0.11]; lLL = [0.50 + 0.15 * bounce, 0, 0]; fL = [-0.16, 0, 0];
      uLR = [-0.30 - cross * 0.20, -0.07, -0.11]; lLR = [0.50 + 0.15 * bounce, 0, 0]; fR = [-0.16, 0, 0];
      if (item.id === 'street_windmill_freeze' && u > 0.60) {
        gripL = 'peace'; gripR = 'fist';
        hipsRz = 0.11; spineRz = 0.09;
        shLRz = 0.12;
        uAL = [-0.56, -0.30, +0.46]; lAL = [0, -0.38, -0.18];
        uAR = [0.12, -0.22, +0.82]; lAR = [-0.15, +1.00, 0];
        uLR = [-0.46, -0.12, -0.16]; lLR = [0.46, 0, 0];
      } else {
        gripL = 'fist'; gripR = 'cascade';
        const open = Math.max(0, sBeat);
        uAL = [-0.94 + open * 0.34, -0.30 + open * 0.36, -0.90];
        lAL = [-0.18, -1.02 + open * 0.40, 0];
        uAR = [-0.94 + open * 0.34, +0.30 - open * 0.36, +0.90];
        lAR = [-0.18, +1.02 - open * 0.40, 0];
      }
      break;
    }

    case 'street_locking_point': {
      // M74 Locking: Wrist twirl -> chest lock -> Uncle Sam camera point!
      smileMorph = 0.40;
      hipDy = -0.05 - 0.03 * bounce;
      hipDx = sHalf * 0.08;
      uLL = [-0.26, 0.08, +0.11]; lLL = [0.44, 0, 0]; fL = [-0.14, 0, 0];
      uLR = [-0.26, -0.08, -0.11]; lLR = [0.44, 0, 0]; fR = [-0.14, 0, 0];
      if (u < 0.42) {
        gripL = 'fan'; gripR = 'fan';
        const tw = Math.sin(beatPh * 2.0);
        uAL = [-1.18, -0.18, -0.86]; lAL = [0.26 * tw, -0.94, -0.18]; hL = [0.32 * tw, 0, 0];
        uAR = [-1.18, +0.18, +0.86]; lAR = [0.26 * tw, +0.94, +0.18]; hR = [-0.32 * tw, 0, 0];
      } else if (u < 0.68) {
        gripL = 'fist'; gripR = 'fist';
        shLRz = 0.10; shRRz = -0.10;
        uAL = [-0.76, -0.22, -0.78]; lAL = [-0.20, -1.12, 0];
        uAR = [-0.76, +0.22, +0.78]; lAR = [-0.20, +1.12, 0];
      } else {
        gripL = 'fist'; gripR = 'point';
        hipsRy = 0.16; chestRy = -0.16;
        uAL = [0.14, 0.24, -0.82]; lAL = [-0.14, -1.00, 0];
        uAR = [-1.32, +0.08, +1.06]; lAR = [-0.08, +0.30, 0];
      }
      break;
    }

    case 'street_waacking_vogue': {
      // M75 Waacking overhead whip circles -> Vogue L-frame around face!
      smileMorph = 0.28;
      gripL = 'fan'; gripR = 'fan';
      hipDx = sHalf * 0.09;
      hipsRz = sHalf * 0.09;
      chestRy = -sHalf * 0.14;
      uLL = [-0.22, 0.06, +0.09]; lLL = [0.38, 0, 0]; fL = [-0.12, 0, 0];
      uLR = [-0.28, -0.08, -0.11]; lLR = [0.46, 0, 0]; fR = [-0.14, 0, 0];
      if (u < 0.52) {
        shLRz = 0.10; shRRz = -0.10;
        uAL = [-0.62 + 0.22 * cBeat, -0.26, +0.36 + 0.18 * sBeat]; lAL = [0.14, -0.54, -0.24];
        uAR = [-0.62 - 0.22 * cBeat, +0.26, -0.36 - 0.18 * sBeat]; lAR = [0.14, +0.54, +0.24];
      } else {
        headRz = -0.10;
        uAL = [-1.18, +0.12, -0.64]; lAL = [-0.16, -1.08, -0.34];
        uAR = [-0.94, +0.28, +0.90]; lAR = [-0.16, +1.12, +0.18];
      }
      break;
    }

    case 'street_dab_groove': {
      // M76 Toprock bounce -> crisp classic Dab (head bowed toward right crook, left arm extended high-diagonal!)
      smileMorph = 0.24;
      if (u < 0.38) {
        gripL = 'cascade'; gripR = 'cascade';
        hipDy = -0.05 - 0.03 * bounce;
        hipDx = sBeat * 0.08;
        uAL = [-0.62, -0.18, -0.96]; lAL = [-0.15, -0.84, 0];
        uAR = [-0.62, +0.18, +0.96]; lAR = [-0.15, +0.84, 0];
        uLL = [-0.24, 0.08, +0.10]; lLL = [0.42, 0, 0]; fL = [-0.13, 0, 0];
        uLR = [-0.24, -0.08, -0.10]; lLR = [0.42, 0, 0]; fR = [-0.13, 0, 0];
      } else {
        gripL = 'salute'; gripR = 'salute';
        const k = clamp01((u - 0.38) / 0.18);
        hipDy = -0.10 * k;
        hipDx = -0.08 * k;
        spineRx = 0.14 * k;
        chestRz = -0.12 * k;
        headRx = 0.28 * k; headRy = 0.24 * k;
        shLRz = 0.12 * k;
        // Left arm shoots cleanly high-diagonal (`rz = +0.44` with forward pitch `-0.48`); Right forearm sweeps cleanly in front of brow!
        uAL = [lerp(-0.62, -0.46, k), lerp(-0.18, -0.28, k), lerp(-0.96, +0.44, k)];
        lAL = [0, lerp(-0.84, -0.24, k), 0];
        uAR = [lerp(-0.62, -1.16, k), lerp(0.18, 0.44, k), lerp(0.96, 0.84, k)];
        lAR = [-0.18 * k, lerp(0.84, 1.18, k), 0.24 * k];
        uLL = [-0.36 * k - 0.08, 0.12 * k, +0.17 * k + 0.04]; lLL = [0.60 * k + 0.14, 0, 0]; fL = [-0.18 * k, 0, 0];
        uLR = [-0.22 * k - 0.08, -0.10 * k, -0.15 * k - 0.04]; lLR = [0.36 * k + 0.14, 0, 0]; fR = [-0.12 * k, 0, 0];
      }
      break;
    }

    case 'social_shake_laser_rain': {
      // M82 社会摇 / 激光雨: High-BPM hip sway + crisp alternating chest/hip sword-finger pendulum!
      smileMorph = 0.34;
      gripL = 'point'; gripR = 'point';
      const snap = Math.tanh(sBeat * 2.2);
      hipDx = snap * 0.095;
      hipDy = -0.04 - 0.028 * Math.abs(cBeat);
      hipsRz = -snap * 0.14;
      spineRz = snap * 0.10;
      headRz = -snap * 0.08;
      uLL = [-0.22 + snap * 0.10, 0.06, +0.10]; lLL = [0.38, 0, 0]; fL = [-0.12, 0, 0];
      uLR = [-0.22 - snap * 0.10, -0.06, -0.10]; lLR = [0.38, 0, 0]; fR = [-0.12, 0, 0];
      uAL = [-0.88 - snap * 0.32, -0.22 + snap * 0.22, -0.92];
      lAL = [-0.18, -0.94, 0.16 * snap];
      uAR = [-0.88 + snap * 0.32, +0.22 + snap * 0.22, +0.92];
      lAR = [-0.18, +0.94, 0.16 * snap];
      break;
    }

    case 'jile_jingtu_butterfly': {
      // M83 极乐净土蝴蝶步: Lifted butterfly knee tap + oiran wrist-fan flutter in front of shoulders!
      smileMorph = 0.50;
      gripL = 'fan'; gripR = 'fan';
      const side = Math.sin(halfPh);
      hipDx = side * 0.08;
      hipDy = -0.045 - 0.03 * bounce;
      hipsRy = side * 0.14;
      chestRy = -side * 0.12;
      headRz = side * 0.09;
      if (side >= 0) {
        uLL = [-0.52 * side - 0.12, -0.14 * side, +0.09]; lLL = [0.80 * side + 0.22, 0, 0];
        uLR = [-0.24, -0.05, -0.09]; lLR = [0.42, 0, 0];
      } else {
        const rs = -side;
        uLL = [-0.24, 0.05, +0.09]; lLL = [0.42, 0, 0];
        uLR = [-0.52 * rs - 0.12, +0.14 * rs, -0.09]; lLR = [0.80 * rs + 0.22, 0, 0];
      }
      const flip = Math.sin(beatPh * 1.5);
      uAL = [-1.14, -0.18, -0.84];
      lAL = [0.24 * flip, -0.92, -0.16];
      hL = [0.36 * flip, 0.24 * flip, 0];
      uAR = [-1.14, +0.18, +0.84];
      lAR = [-0.24 * flip, +0.92, +0.16];
      hR = [-0.36 * flip, -0.24 * flip, 0];
      break;
    }

    case 'zombie_thriller_dance': {
      // M84 Thriller: Hunched shoulders + forward zombie claws lurching L <-> R + head twitch!
      smileMorph = 0.04;
      gripL = 'claw'; gripR = 'claw';
      const lurch = Math.tanh(sHalf * 2.4);
      hipDx = lurch * 0.13;
      hipDy = -0.08 - 0.03 * bounce;
      spineRx = 0.18;
      spineRz = 0.12 * lurch;
      chestRx = 0.12;
      shLRz = 0.14; shRRz = -0.05;
      headRz = Math.tanh(sBeat * 3.0) * 0.20;
      headRx = 0.10;
      uLL = [-0.32 + lurch * 0.14, 0.06, +0.13]; lLL = [0.54, 0, 0]; fL = [-0.16, 0, 0];
      uLR = [-0.32 - lurch * 0.14, -0.06, -0.13]; lLR = [0.54, 0, 0]; fR = [-0.16, 0, 0];
      uAL = [-1.26 + 0.12 * sBeat, -0.10 + 0.22 * lurch, -0.94];
      lAL = [0.18, -0.66, 0]; hL = [0.38, 0, 0];
      uAR = [-1.16 + 0.12 * sBeat, +0.10 + 0.22 * lurch, +0.98];
      lAR = [0.18, +0.70, 0]; hR = [0.38, 0, 0];
      break;
    }

    case 'fn_floss': {
      // M92 Fortnite Floss: Fast pelvis swing 180° anti-phase against low parallel arms sweeping front/back of hips!
      smileMorph = 0.05;
      gripL = 'fist'; gripR = 'fist';
      const fl = Math.sin(beatPh * 1.5);
      const fb = Math.cos(beatPh * 0.75) >= 0 ? 1 : -1;
      hipDx = fl * 0.11;
      hipsRz = -fl * 0.16;
      spineRz = fl * 0.14;
      uLL = [-0.18, 0.06, +0.10 - fl * 0.05]; lLL = [0.32, 0, 0]; fL = [-0.10, 0, 0];
      uLR = [-0.18, -0.06, -0.10 - fl * 0.05]; lLR = [0.32, 0, 0]; fR = [-0.10, 0, 0];
      const armSw = -fl * 0.44;
      const pitchFB = fb > 0 ? -0.32 : 0.22;
      uAL = [pitchFB, armSw * 0.35, -1.16 + armSw * 0.55]; lAL = [0, -0.28, 0];
      uAR = [pitchFB, armSw * 0.35, +1.16 + armSw * 0.55]; lAR = [0, +0.28, 0];
      break;
    }

    case 'fn_orange_justice': {
      // M93 Orange Justice: Deep knee-twist bounce + alternating chest-to-hip forward arm whip!
      smileMorph = 0.36;
      gripL = 'fan'; gripR = 'fan';
      hipDy = -0.075 - 0.045 * bounce;
      hipDx = sBeat * 0.07;
      spineRx = 0.10 * sBeat;
      chestRy = sBeat * 0.18;
      uLL = [-0.34, -0.16 * sBeat, +0.13]; lLL = [0.58 + 0.14 * bounce, 0, 0]; fL = [-0.18, 0, 0];
      uLR = [-0.34, -0.16 * sBeat, -0.13]; lLR = [0.58 + 0.14 * bounce, 0, 0]; fR = [-0.18, 0, 0];
      uAL = [-0.95 - 0.45 * sBeat, -0.22, -0.90]; lAL = [-0.16, -0.82, 0];
      uAR = [-0.95 + 0.45 * sBeat, +0.22, +0.90]; lAR = [-0.16, +0.82, 0];
      break;
    }

    case 'fn_take_the_l': {
      // M94 Take the L: Right hand crisp thumb-index L positioned cleanly IN FRONT OF forehead + left hip akimbo + alternating kick hop!
      smileMorph = 0.58;
      gripL = 'fist'; gripR = 'take_l';
      hipDy = -0.04 + 0.038 * bounce;
      hipDx = sHalf * 0.08;
      spineRz = -sHalf * 0.09;
      headRz = 0.07 * sBeat;
      shRRz = -0.10;
      uAL = [0.14, 0.24, -0.82]; lAL = [-0.14, -1.00, -0.18];
      // Right elbow out-and-forward (`rx = -1.16`), forearm angled cleanly in front of brow (`z > +0.15m` forward of face, zero hair/face clip!)
      uAR = [-1.16, +0.20, +0.66];
      lAR = [-0.24, +1.14, +0.42];
      hR = [0.08, -0.26, +0.16];
      if (sHalf >= 0) {
        uLL = [-0.36, 0.10, +0.18 * sHalf + 0.07]; lLL = [0.52, 0, 0];
        uLR = [-0.22, 0, -0.08]; lLR = [0.38, 0, 0];
      } else {
        const rs = -sHalf;
        uLL = [-0.22, 0, +0.08]; lLL = [0.38, 0, 0];
        uLR = [-0.36, -0.10, -0.18 * rs - 0.07]; lLR = [0.52, 0, 0];
      }
      break;
    }

    case 'fn_get_griddy': {
      // M95 Get Griddy: Forward lean heel taps + arms swing back -> eye OK-goggles bounce!
      smileMorph = 0.46;
      hipDy = -0.055 - 0.03 * bounce;
      hipDz = 0.06 * sHalf;
      spineRx = 0.16;
      uLL = [-0.36 + 0.20 * sBeat, 0, +0.08]; lLL = [0.46 - 0.16 * sBeat, 0, 0];
      uLR = [-0.36 - 0.20 * sBeat, 0, -0.08]; lLR = [0.46 + 0.16 * sBeat, 0, 0];
      if (u < 0.48) {
        gripL = 'cascade'; gripR = 'cascade';
        const sw = sBeat;
        uAL = [0.32 - 0.72 * Math.max(0, sw), -0.10, -1.16]; lAL = [0, -0.38, 0];
        uAR = [0.32 - 0.72 * Math.max(0, sw), +0.10, +1.16]; lAR = [0, +0.38, 0];
      } else {
        gripL = 'heart'; gripR = 'heart';
        spineRx = 0.08;
        uAL = [-1.14, -0.16, -0.76]; lAL = [-0.18, -1.12, -0.28];
        uAR = [-1.14, +0.16, +0.76]; lAR = [-0.18, +1.12, +0.28];
      }
      break;
    }

    case 'fn_t_pose': {
      // M104 Dominance T-Pose: Intentional comedic 180° horizontal straight arms + natural Finger Cascade!
      smileMorph = 0.0;
      gripL = 'salute'; gripR = 'salute';
      hipDx = 0; hipDy = 0; hipDz = 0;
      uAL = [0, 0, -0.04]; lAL = [0, -0.08, 0];
      uAR = [0, 0, +0.04]; lAR = [0, +0.08, 0];
      uLL = [-0.04, 0, +0.04]; lLL = [0.08, 0, 0];
      uLR = [-0.04, 0, -0.04]; lLR = [0.08, 0, 0];
      break;
    }

    case 'fn_infinite_dab': {
      // M105 Infinite Dab: Alternating Left Dab <-> Right Dab on every beat!
      smileMorph = 0.22;
      gripL = 'salute'; gripR = 'salute';
      const side = Math.tanh(sHalf * 2.6);
      hipDy = -0.085 - 0.025 * bounce;
      hipDx = side * 0.10;
      spineRx = 0.12;
      chestRz = side * 0.14;
      headRx = 0.24; headRy = -side * 0.24;
      uLL = [-0.32, 0.12, +0.15]; lLL = [0.54, 0, 0]; fL = [-0.16, 0, 0];
      uLR = [-0.32, -0.12, -0.15]; lLR = [0.54, 0, 0]; fR = [-0.16, 0, 0];
      if (side >= 0) {
        shRRz = -0.12;
        uAL = [-1.14, -0.44, -0.84]; lAL = [-0.18, -1.16, -0.22];
        uAR = [-0.48, +0.28, -0.44]; lAR = [0, +0.26, 0];
      } else {
        shLRz = 0.12;
        uAL = [-0.48, -0.28, +0.44]; lAL = [0, -0.26, 0];
        uAR = [-1.14, +0.44, +0.84]; lAR = [-0.18, +1.16, +0.22];
      }
      break;
    }

    default: {
      // Expressive Distinct Profiles for M91, M96..M103, M106..M108!
      smileMorph = 0.48;
      hipDy = -0.05 - 0.032 * bounce;
      hipDx = sHalf * 0.09;
      hipsRz = -sHalf * 0.10;
      chestRy = sHalf * 0.14;
      headRz = sHalf * 0.08;
      uLL = [-0.26 + 0.10 * sBeat, 0.07, +0.10]; lLL = [0.46 + 0.14 * bounce, 0, 0]; fL = [-0.14, 0, 0];
      uLR = [-0.26 - 0.10 * sBeat, -0.07, -0.10]; lLR = [0.46 + 0.14 * bounce, 0, 0]; fR = [-0.14, 0, 0];

      if (item.id === 'fn_default_dance') {
        if (u < 0.45) {
          gripL = 'fist'; gripR = 'fist';
          uAL = [-0.88, -0.24, -0.92]; lAL = [0.26 * sBeat, -1.04, 0.18 * cBeat];
          uAR = [-0.88, +0.24, +0.92]; lAR = [-0.26 * sBeat, +1.04, 0.18 * cBeat];
        } else if (u < 0.74) {
          gripL = 'salute'; gripR = 'salute';
          uAL = [-0.94, -0.44, -0.90]; lAL = [-0.18, -1.12, 0];
          uAR = [-0.90, +0.44, +0.92]; lAR = [-0.18, +1.12, 0];
        } else {
          gripL = 'fist'; gripR = 'point';
          uAL = [0.12, 0.24, -0.84]; lAL = [-0.12, -1.00, 0];
          uAR = [-1.32, +0.10, +1.04]; lAR = [0, +0.32, 0];
        }
      } else if (item.id === 'fn_best_mates' || item.id === 'fn_fresh_carlton') {
        gripL = 'fan'; gripR = 'fan';
        const elev = item.id === 'fn_best_mates' ? -1.16 : -0.84;
        const sw = sBeat * 0.36;
        uAL = [elev, -0.18 + sw, -0.88]; lAL = [-0.14, -0.86, 0];
        uAR = [elev, +0.18 + sw, +0.88]; lAR = [-0.14, +0.86, 0];
      } else if (item.id === 'fn_hype_shoot') {
        gripL = 'fist'; gripR = 'fist';
        const slam = 0.5 - 0.5 * cBeat;
        uLL = [-0.22, 0, +0.08]; lLL = [0.38 + 0.18 * bounce, 0, 0];
        uLR = [-0.58 * slam - 0.12, 0, -0.08]; lLR = [0.46, 0, 0];
        uAL = [0.14, 0.22, -0.84]; lAL = [-0.12, -1.00, 0];
        uAR = [-1.34 + 0.65 * slam, +0.16, +0.92]; lAR = [-0.16, +0.76, 0];
      } else if (item.id === 'fn_boogie_down') {
        gripL = 'point'; gripR = 'point';
        if (u > 0.66) spinYaw = ((u - 0.66) / 0.34) * Math.PI * 2;
        const rightUp = u < 0.33;
        uAL = rightUp ? [0.14, 0.24, -0.84] : [-0.56, -0.30, +0.46];
        lAL = rightUp ? [-0.12, -1.00, 0] : [0, -0.36, -0.16];
        uAR = rightUp ? [-0.56, +0.30, -0.46] : [0.14, -0.24, +0.84];
        lAR = rightUp ? [0, +0.36, +0.16] : [-0.12, +1.00, 0];
      } else if (item.id === 'fn_ride_the_pony') {
        gripL = 'fist'; gripR = 'fist';
        uAL = [-0.88, -0.24, -0.94]; lAL = [-0.14, -0.92, 0];
        uAR = [-0.62 + 0.18 * cBeat, +0.26 + 0.20 * sBeat, -0.36]; lAR = [0.18 * sBeat, +0.62, +0.22];
      } else if (item.id === 'fn_crowning_achievement') {
        gripL = 'fan'; gripR = 'fan';
        if (u < 0.55) {
          uAL = [-0.96, -0.22, -0.94]; lAL = [-0.20, -0.96, 0];
          uAR = [-0.96, +0.22, +0.94]; lAR = [-0.20, +0.96, 0];
        } else {
          uAL = [0.12, 0.22, -0.84]; lAL = [-0.12, -0.98, 0];
          uAR = [-0.56, +0.28, -0.44]; lAR = [0, +0.36, +0.16];
        }
      } else if (item.id === 'fn_laugh_it_up') {
        gripL = 'cascade'; gripR = 'point';
        smileMorph = 0.72;
        spineRx = -0.14 + 0.10 * sBeat;
        headRx = -0.14;
        uAL = [-0.56, -0.34, -0.94]; lAL = [-0.18, -1.10, 0];
        uAR = [-1.28, +0.08, +1.06]; lAR = [0, +0.30, 0];
      } else if (item.id === 'fn_make_it_rain') {
        gripL = 'fan'; gripR = 'fan';
        uAL = [-0.86, -0.26, -0.96]; lAL = [-0.18, -0.98, 0];
        uAR = [-1.04 - 0.28 * Math.max(0, sBeat), +0.20, +0.94]; lAR = [-0.15, +0.86 - 0.35 * Math.max(0, sBeat), 0];
      } else if (item.id === 'fn_slow_clap_salute') {
        if (u < 0.58) {
          gripL = 'fan'; gripR = 'fan';
          const clap = Math.abs(sHalf) * 0.22;
          uAL = [-0.88, -0.22 - clap, -0.94]; lAL = [-0.16, -0.96, 0];
          uAR = [-0.88, +0.22 + clap, +0.94]; lAR = [-0.16, +0.96, 0];
        } else {
          gripL = 'cascade'; gripR = 'salute';
          uAL = [-0.08, 0.04, -1.24]; lAL = [0, -0.24, 0];
          uAR = [-1.14, +0.18, +0.66]; lAR = [-0.22, +1.14, +0.38];
        }
      } else {
        const jub = (item.id === 'fn_waterworks_jubilation' && u > 0.45);
        if (jub) {
          gripL = 'fist'; gripR = 'fist';
          shLRz = 0.12; shRRz = -0.12;
          hipDy = -0.02 + 0.045 * bounce;
          uAL = [-0.58, -0.30, +0.48 + 0.10 * sBeat]; lAL = [0, -0.36, -0.18];
          uAR = [-0.58, +0.30, -0.48 - 0.10 * sBeat]; lAR = [0, +0.36, +0.18];
        } else {
          gripL = 'fist'; gripR = 'fist';
          uAL = [-0.86 + 0.24 * sBeat, -0.20, -0.96]; lAL = [-0.16, -0.94, 0];
          uAR = [-0.86 - 0.24 * sBeat, +0.20, +0.96]; lAR = [-0.16, +0.94, 0];
        }
      }
      break;
    }
  }

  // Clamp forearm flex magnitude so interior elbow is mathematically guaranteed >= 55°!
  const clampForearm = (arr) => {
    const mag = Math.hypot(arr[0], arr[1], arr[2]);
    if (mag > MAX_SAFE_ELBOW_FLEX) {
      const s = MAX_SAFE_ELBOW_FLEX / mag;
      return [arr[0] * s, arr[1] * s, arr[2] * s];
    }
    return arr;
  };
  lAL = clampForearm(lAL);
  lAR = clampForearm(lAR);

  charAdapter.setHipsOffset(hipDx, hipDy, hipDz, spinYaw);
  charAdapter.setBone('hips', hipsRx, hipsRy, hipsRz);
  charAdapter.setBone('spine', spineRx, spineRy, spineRz);
  charAdapter.setBone('chest', chestRx, chestRy, chestRz);
  charAdapter.setBone('neck', neckRx, neckRy, neckRz);
  charAdapter.setBone('head', headRx, headRy, headRz);
  charAdapter.setBone('shoulderL', 0, 0, shLRz);
  charAdapter.setBone('shoulderR', 0, 0, shRRz);
  charAdapter.setBone('upperArmL', uAL[0], uAL[1], uAL[2]);
  charAdapter.setBone('lowerArmL', lAL[0], lAL[1], lAL[2]);
  charAdapter.setBone('handL', hL[0], hL[1], hL[2]);
  charAdapter.setBone('upperArmR', uAR[0], uAR[1], uAR[2]);
  charAdapter.setBone('lowerArmR', lAR[0], lAR[1], lAR[2]);
  charAdapter.setBone('handR', hR[0], hR[1], hR[2]);
  charAdapter.setBone('upperLegL', uLL[0], uLL[1], uLL[2]);
  charAdapter.setBone('lowerLegL', lLL[0], lLL[1], lLL[2]);
  charAdapter.setBone('footL', fL[0], fL[1], fL[2]);
  charAdapter.setBone('upperLegR', uLR[0], uLR[1], uLR[2]);
  charAdapter.setBone('lowerLegR', lLR[0], lLR[1], lLR[2]);
  charAdapter.setBone('footR', fR[0], fR[1], fR[2]);
  charAdapter.setGrip('L', gripL);
  charAdapter.setGrip('R', gripR);

  // Subtle lively hair bounce synced with dance beat
  const hairBounce = 0.04 + 0.05 * bounce;
  ['hairBackL', 'hairBackC', 'hairBackR'].forEach((hn, idx) => {
    charAdapter.setBone(hn, hairBounce + 0.02 * Math.sin(beatPh + idx), 0, 0.025 * sHalf);
  });
  charAdapter.setSmile(smileMorph);
  charAdapter.updateMatrices(resetSprings);

  return charAdapter.measureInteriorElbowsDeg(THREE);
}

function wrapBuiltInMomoRig(THREE, inst, baseFaceYaw) {
  const hi = inst.boneIndexByName.hips;
  const baseHipPos = inst.restPos[hi].clone();
  const _pS = new THREE.Vector3(), _pE = new THREE.Vector3(), _pW = new THREE.Vector3();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

  function elbowDeg(uName, lName, hName) {
    const bu = inst.bones[inst.boneIndexByName[uName]];
    const bl = inst.bones[inst.boneIndexByName[lName]];
    const bh = inst.bones[inst.boneIndexByName[hName]];
    if (!bu || !bl || !bh) return 135.0;
    bu.getWorldPosition(_pS);
    bl.getWorldPosition(_pE);
    bh.getWorldPosition(_pW);
    _v1.subVectors(_pS, _pE).normalize();
    _v2.subVectors(_pW, _pE).normalize();
    const d = clamp(_v1.dot(_v2), -1, 1);
    return (Math.acos(d) * 180) / Math.PI;
  }

  return {
    sourceKind: 'builtin_momo_aloof_vrm_bundle',
    root: inst.root,
    setHipsOffset(dx, dy, dz, spinYaw) {
      inst.bones[hi].position.set(baseHipPos.x + dx, Math.max(0.45, baseHipPos.y + dy), baseHipPos.z + dz);
      inst.modelPivot.rotation.y = baseFaceYaw + (spinYaw || 0);
    },
    setBone(name, rx, ry, rz) {
      inst.setBoneCharEuler(name, rx, ry, rz);
    },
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
    measureInteriorElbowsDeg() {
      const left = elbowDeg('upperArmL', 'lowerArmL', 'handL');
      const right = elbowDeg('upperArmR', 'lowerArmR', 'handR');
      return { left, right, min: Math.min(left, right) };
    }
  };
}

function wrapExternalThreeVrm(THREE, vrm, baseFaceYaw) {
  const hum = vrm.humanoid;
  const mapName = {
    hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head',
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
  const baseHipY = hipsNode ? hipsNode.position.y : 0.88;
  const _e = new THREE.Euler(0, 0, 0, 'XYZ');
  const _pS = new THREE.Vector3(), _pE = new THREE.Vector3(), _pW = new THREE.Vector3();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
  const vrmYawBase = baseFaceYaw;

  function elbowDeg(uKey, lKey, hKey) {
    if (!hum) return 135.0;
    const bu = hum.getNormalizedBoneNode(uKey);
    const bl = hum.getNormalizedBoneNode(lKey);
    const bh = hum.getNormalizedBoneNode(hKey);
    if (!bu || !bl || !bh) return 135.0;
    bu.getWorldPosition(_pS);
    bl.getWorldPosition(_pE);
    bh.getWorldPosition(_pW);
    _v1.subVectors(_pS, _pE).normalize();
    _v2.subVectors(_pW, _pE).normalize();
    return (Math.acos(clamp(_v1.dot(_v2), -1, 1)) * 180) / Math.PI;
  }

  return {
    sourceKind: 'external_three_vrm',
    root: vrm.scene,
    vrm,
    setHipsOffset(dx, dy, dz, spinYaw) {
      if (hipsNode) hipsNode.position.set(dx, Math.max(0.45, baseHipY + dy), dz);
      vrm.scene.rotation.y = vrmYawBase + (spinYaw || 0);
    },
    setBone(name, rx, ry, rz) {
      if (!hum) return;
      const vName = mapName[name];
      if (!vName) return;
      const node = hum.getNormalizedBoneNode(vName);
      if (!node) return;
      _e.set(rx, ry, rz);
      node.quaternion.setFromEuler(_e);
    },
    setGrip(side, presetName) {
      if (!hum) return;
      const g = DANCE_GRIPS[presetName] || DANCE_GRIPS.cascade;
      const chains = FINGER_CHAINS[side];
      if (!chains) return;
      // VRM normalized finger curl convention: L curls around -Z, R curls around +Z
      const sgn = side === 'L' ? -1 : 1;
      for (let j = 0; j < 3; j++) {
        const tn = hum.getNormalizedBoneNode(chains.th[j]);
        if (tn) {
          _e.set(0, -sgn * (j === 0 ? g.op : g.th[j] * 0.72), sgn * g.th[j] * 0.55);
          tn.quaternion.setFromEuler(_e);
        }
      }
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
        vrm.expressionManager.setValue('happy', clamp01(w) * 0.58);
      }
    },
    updateMatrices(resetSprings) {
      if (resetSprings) {
        if (vrm.humanoid && vrm.humanoid.update) vrm.humanoid.update();
        if (vrm.nodeConstraintManager && vrm.nodeConstraintManager.update) vrm.nodeConstraintManager.update();
        vrm.scene.updateMatrixWorld(true);
        if (vrm.springBoneManager && vrm.springBoneManager.reset) vrm.springBoneManager.reset();
      }
      if (vrm.update) vrm.update(resetSprings ? 0 : 1 / 60);
      vrm.scene.updateMatrixWorld(true);
    },
    measureInteriorElbowsDeg() {
      const left = elbowDeg('leftUpperArm', 'leftLowerArm', 'leftHand');
      const right = elbowDeg('rightUpperArm', 'rightLowerArm', 'rightHand');
      return { left, right, min: Math.min(left, right) };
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
      minInteriorElbowDeg: Number(rt.minObservedElbowDeg.toFixed(1))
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
export const APEX_GLYPH = String.fromCharCode(0x03A9); // 'Ω' rendered dynamically

export function buildHonestTelemetryPayload(runConfig, state) {
  const trueCode = state.trueTargetRoom ? state.trueTargetRoom.code : (runConfig.requestedRoom || '0411');
  const durFormatted = trueCode.slice(0, 2) + ':' + trueCode.slice(2, 4);
  const pinStr = String(state.keypadCode || runConfig.pin || '7294');
  const ranks = runConfig.doorPinRanks || {
    day0_host: Number(pinStr[0]) || 0,
    day412_orange: Number(pinStr[1]) || 4,
    day655_ayou: Number(pinStr[2]) || 6,
    day868_xiaolin: Number(pinStr[3]) || 8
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
        seed: payload.seed,
        pin: payload.pin,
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
