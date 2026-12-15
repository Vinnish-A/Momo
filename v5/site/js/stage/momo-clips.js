// momo-clips.js: Momo's own clips on top of the shared Motions stage.
// The rig, the performer and every Motions action suite load from /motions (the Motions checkout);
// this module adds what only Momo has: its versions of the storyline clips (pen holder, Ib crawl and
// walk-out, Act 2-5 beats) that stage.js gameplay is written against, their metadata rows and
// aliases, and the performer hooks that hold the Ib tableaux. As each clip moves to its Motions
// version, its entry here goes.
import * as THREE from 'three';
import { ease, TAU } from '/motions/stage/rig.js';
import { CLIPS, META, ACTIONS, ALIASES, handPen, handFlat, blendHand, chinRest, glance, hp, writeRun } from '/motions/stage/actions.js';
import '/motions/motions/index.js'; // the Motions suites register first; Momo's versions below replace same-named ones

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mix = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------------------
// Metadata rows, same shape as the T table in actions.js
// ---------------------------------------------------------------------------
const T = [
  // ---- v5 5-act storyline clips (pen holder, cross-screen pen, Act 2 snap, Act 3 2-tier desk tap, Act 5 reconnect & Day 1031)
  ['act1_return_knock_holder_spill', 'director', 3.4, 0, 'dir', '大笑后拉椅坐回桌前，膝盖不小心磕震书桌震倒笔筒，黄圆珠笔滚落屏幕下缘', { interruptible: false, hands: 'both' }],
  ['hold_hands_out_wait_and_catch', 'director', 13, 0, 'dir', '身体微微前倾，双手在画面下沿捧出弧度等你把笔递回来', { interruptible: true, hands: 'both' }],
  ['upright_holder_pick_one_by_one', 'director', 9.6, 0, 'dir', '接住旧圆珠笔扶正笔筒，再把散在桌上的四支笔一支一支捡回笔筒', { interruptible: false, aka: ['catch_and_upright_pick_one_by_one'], hands: 'both' }],
  ['uncaught_pen_fade_to_blackout', 'director', 2.6, 0, 'dir', '没人帮她捡笔，脸上的笑一点点淡到零，收回手', { interruptible: false, hands: 'both' }],
  ['provoke_fake_drop_pen_refuse', 'director', 3.0, 0, 'dir', '看一眼笔筒，轻轻往里推了一点，对着镜头摇摇头不肯再掉', { interruptible: false, hands: 'L' }],
  ['nailoong_belly_laugh', 'chat', 3.2, 45, 'both', '看到搞笑表情包忍不住捧腹憋笑，肩膀一抖一抖', { interruptible: false, aka: ['meme_belly_laugh'], hands: 'both', family: 'laugh' }],
  ['neck_snap_hand_keeps_writing', 'director', 2.2, 0, 'dir', '右手一秒没停地继续写题，脖子却猛地歪过三十二度停住', { layer: 'head', interruptible: false }],
  ['tap_fingers_desk_2tier', 'director', 30, 0, 'dir', '左手指尖在桌面上有节奏地敲击，越来越急', { interruptible: true, hands: 'L' }],
  ['tease_tip_pen_holder', 'director', 3.6, 0, 'dir', '直直盯着镜头，慢慢伸出一根手指把笔筒推倒', { interruptible: false, hands: 'L' }],
  ['reconnect_cold_snatch_insert', 'director', 3.4, 0, 'dir', '一把抓回递上来的黄圆珠笔，扶起笔筒插进去，冷冷看着你', { interruptible: false, hands: 'both' }],
  ['day1031_hard_freeze_12s_stare', 'director', 12.0, 0, 'dir', '一动不动、不呼吸也不眨眼地盯满十二秒', { interruptible: false, hands: 'both' }],
  ['taunt_lonely_chuckle', 'director', 3.8, 0, 'dir', '托腮半眯着眼冷笑，手指懒洋洋敲着笔杆：没人理你呀', { interruptible: false, hands: 'both' }],
  ['smirk_freeze_iris_lock', 'director', 2.6, 0, 'dir', '嘴角笑意三帧归零，低头抬眼死死锁住镜头', { interruptible: false, hands: 'both' }],
  ['patronizing_retrieve_pen', 'director', 4.2, 0, 'dir', '慢条斯理捏回黄圆珠笔，隔空宠溺轻拍镜头再插回笔筒', { interruptible: false, hands: 'both' }],
  ['qbox_casual_brush_off', 'director', 2.8, 0, 'dir', '眼睛不离开草稿纸，左手随手拂一下页角敷衍带过', { interruptible: true, hands: 'L' }],
  ['qbox_boundary_lean_bite', 'director', 3.4, 0, 'dir', '笔尖猛地顿住，俯身压向桌面冷冷盯着镜头拒答', { interruptible: false, hands: 'both' }],
  ['vod_dm_intercept_erase', 'director', 2.9, 0, 'dir', '笔尖骤停猛然转头锁死镜头，左手指尖横抹桌沿抹除私信', { interruptible: false, hands: 'L' }],
  ['soft_call_out_regular', 'director', 3.3, 0, 'dir', '视线飘向右侧在线名单停顿片刻，再笑着转回镜头点名', { interruptible: false, hands: 'none' }],
  ['tablemate_evasion_3tier', 'director', 3.2, 0, 'dir', '三段渐进俯身逼近镜头，第三轮伸指替你按下发送键', { interruptible: false, hands: 'both' }],
  ['ib_blackout_crawl_demand_pen', 'director', 7.0, 0, 'dir', '台灯断电昏暗自习室里自然撑桌起身死盯镜头，短闪逼近单手伸出窗口讨笔，超时全网页熄灭半身探出窗口俯视要笔', { interruptible: false, hands: 'both' }],
  ['ib_spot_escape_brace_frame_exit', 'director', 3.6, 0, 'dir', '瞥见救命弹幕骤然硬切黑屏，恢复常态表情贴近右边框垂肘自然扶框，随后松手迈两步走出直播间右边缘', { interruptible: false, hands: 'both' }],
  ['ib_crawl_lunge_snatch_blackout', 'director', 2.4, 0, 'dir', '黑屏索笔超时俯身猛扑抓走旧笔', { interruptible: false, hands: 'both', aka: ['d09b_ib_crawl_lunge_snatch_blackout'] }],
  ['startle_knock_holder_scramble', 'director', 3.0, 0, 'dir', '惊颤碰晃笔筒双掌按桌拦笔缩肩', { interruptible: false, hands: 'both', aka: ['a05_startle_knock_holder_scramble'] }],
  ['rooster_jolt_locked_iris', 'director', 2.2, 0, 'dir', '鸡鸣肩手惊颤而双瞳死锁镜头', { interruptible: false, hands: 'both', aka: ['c01_rooster_jolt_locked_iris'] }],
  ['twisted_perfunctory_demo', 'director', 2.6, 0, 'dir', '半幅僵腕假笑零眨眼敷衍营业', { interruptible: false, hands: 'L', aka: ['c04_twisted_perfunctory_demo'] }],
  ['stance_contract_stillness', 'director', 3.8, 0, 'dir', '契约死寂定格零呼吸穿透凝视', { interruptible: false, hands: 'none', aka: ['c05_stance_contract_stillness'] }],
  ['stance_alien_curiosity_tilt', 'director', 3.2, 0, 'dir', '非人好奇匀速偏头22度零眨眼审视', { interruptible: false, layer: 'head', aka: ['c06_stance_alien_curiosity_tilt'] }],
  ['stance_shell_rejection_glitch', 'director', 1.8, 0, 'dir', '躯壳排异三帧骨骼抽动瞬间归零', { interruptible: false, hands: 'both', aka: ['c07_stance_shell_rejection_glitch'] }],
  ['curtain_glance_double_take', 'director', 3.2, 0, 'dir', '余光瞥向身后窗帘猛回头二次确认', { interruptible: false, layer: 'head', aka: ['c10_curtain_glance_double_take'] }],
  ['pen_hover_phantom_trace', 'director', 3.6, 0, 'dir', '笔尖悬空4毫米无声空转画圈假笑死盯镜头', { interruptible: false, hands: 'R', aka: ['c11_pen_hover_phantom_trace'] }],
  ['asymmetric_eye_lag_stare', 'director', 3.0, 0, 'dir', '双瞳异步追踪横向扫视锁死镜头', { interruptible: false, layer: 'head', aka: ['c12_asymmetric_eye_lag_stare'] }],
  ['lamp_flicker_frozen_listening', 'director', 3.4, 0, 'dir', '台灯闪烁屏息侧耳倾听后眼珠滑向镜头锁死', { interruptible: false, layer: 'head', aka: ['c13_lamp_flicker_frozen_listening'] }],
  ['fourth_wall_lean_close_whisper', 'director', 3.8, 0, 'dir', '俯身撑桌打破第四面墙贴近镜头无声低语', { interruptible: false, hands: 'both', aka: ['c14_fourth_wall_lean_close_whisper'] }],
  ['horror_wraith_stalk', 'director', 4.6, 0, 'dir', '白衣女鬼四拍非对称抽帧迫近', { interruptible: false, hands: 'both', aka: ['w01_horror_wraith_stalk_4beat'] }],
  ['mogents_choreo', 'chat', 3.4, 0, 'code', '看副屏中割分解后执行五通道并行律动与手势编排', { interruptible: true, hands: 'both' }],
];
for (const [name, group, dur, cooldown, who, zh, x = {}] of T) {
  const a = {
    name, group, dur, cooldown, who, llm: who === 'llm' || who === 'both', zh, desc: zh,
    interruptible: x.interruptible ?? true, layer: x.layer || 'body', hands: x.hands || 'none',
    gesture: !!x.gesture, activity: x.activity || null, aka: x.aka || [], family: x.family || null,
  };
  const i = ACTIONS.findIndex((r) => r.name === name);
  if (i >= 0) ACTIONS[i] = a; else ACTIONS.push(a);
  META[name] = a;
}
const def = (name, o) => { CLIPS[name] = { pen: 'any', ...o, meta: META[name] || { name, group: 'internal', layer: o.layer || 'body', interruptible: true, cooldown: 0 } }; };

// ---------------------------------------------------------------------------
// v5 5-Act Storyline Clips: Pen Holder Spill / Catch / 1-by-1 Pickup, Act 2 Neck Snap,
// Act 3 2-Tier Desk Finger Tapping (with instant <=0.12s interrupt), Act 5 Tease Tip & Freeze
// ---------------------------------------------------------------------------
function handCup(h, pos, side) {
  const s = side === 'L' ? 1 : -1;
  h.pos.copy(pos);
  h.eff = 'palm';
  h.a1 = 'f'; h.d1.set(-0.34 * s, 0.14, 0.93).normalize();
  h.a2 = 'p'; h.d2.set(-0.22 * s, 0.94, 0.25).normalize();
  h.pole.set(0.46 * s, -0.78, -0.22);
  h.grip = 'cup'; h.grip2 = null; h.gmix = 0; h.fingers = null;
}

function handPinchVertical(h, pos, side = 'R') {
  const s = side === 'L' ? 1 : -1;
  h.pos.copy(pos);
  h.eff = 'tip';
  h.a1 = 'f'; h.d1.set(-0.25 * s, -0.22, 0.94).normalize();
  h.a2 = 'p'; h.d2.set(-0.82 * s, -0.45, -0.35).normalize();
  h.pole.set(0.45 * s, -0.75, -0.25);
  h.grip = 'pinch'; h.grip2 = null; h.gmix = 0; h.fingers = null;
}

// 46° diagonal thumb-index-middle pinch around upper-third pen barrel:
// Tip points diagonally down-forward toward the cup opening (46° below horizontal, sin(46°)=0.7193),
// keeping the upper cap tucked cleanly inside the thumb-index web (never 90° vertical through open knuckles!)
const _PINCH46_TIP_DIR = new V3(0.41, -0.7193, 0.56).normalize();
const _PINCH46_BARREL_UP = _PINCH46_TIP_DIR.clone().negate();
const _PINCH46_PEN_QUAT = new Q().setFromUnitVectors(new V3(0, 1, 0), _PINCH46_BARREL_UP);

function handPinchAngled46(h, pinchWorldPos, side = 'R') {
  const s = side === 'L' ? 1 : -1;
  h.pos.copy(pinchWorldPos);
  h.eff = 'tip';
  // Fingers angle forward-inward & slightly upward (+0.24 Y) from wrist to pinch point so wrist stays low (13–15cm above desk.top!)
  h.a1 = 'f'; h.d1.set(-0.54 * s, 0.24, 0.806).normalize();
  h.a2 = 'p'; h.d2.set(-0.62 * s, -0.68, -0.39).normalize();
  h.pole.set(0.46 * s, -0.78, -0.24);
  h.grip = 'pinch'; h.grip2 = null; h.gmix = 0; h.fingers = null;
}

function handChairSeatGrip(h, pos, side) {
  const s = side === 'L' ? 1 : -1;
  h.pos.copy(pos);
  h.eff = 'palm';
  // Arms down by her hips below desk, fingers curling down around the left/right chair seat edges
  h.a1 = 'f'; h.d1.set(0.06 * s, -0.94, 0.33).normalize();
  h.a2 = 'p'; h.d2.set(-0.96 * s, -0.14, 0.24).normalize();
  h.pole.set(0.34 * s, -0.62, -0.58);
  h.grip = 'loose'; h.grip2 = null; h.gmix = 0; h.fingers = null;
}

// Physical inverted-pendulum cup topple:
//   u in [0.00, 0.29]: slow teeter past 0.30 rad unstable balance point
//   u in [0.29, 0.64]: quadratic gravity acceleration slamming "啪!" onto π/2
//   u in [0.64, 1.00]: crisp 0.06 rad damped wood bounce on π/2
function invertedPendulumCupTilt(u) {
  const uc = clamp(u, 0, 1);
  if (uc < 0.29) {
    const k = uc / 0.29;
    return 0.30 * (1.35 * k - 0.35 * k * k);
  }
  if (uc < 0.64) {
    const k = (uc - 0.29) / 0.35;
    return 0.30 + (Math.PI / 2 - 0.30) * (k * k);
  }
  const kb = (uc - 0.64) / 0.36;
  const woodBounce = Math.sin(kb * Math.PI) * 0.06 * (1 - 0.35 * kb);
  return Math.PI / 2 - woodBounce;
}

function animateSpill(ph, u, dropHeroOffscreen = true) {
  if (!ph) return;
  const top = ph._rig.cfg.desk.top, pr = ph.PEN_R;
  const tilt = invertedPendulumCupTilt(u);
  const slideK = clamp((tilt - 0.24) / (Math.PI / 2 - 0.24), 0, 1);
  ph.setCupPose(mix(ph.cfg.x, ph.cfg.x + 0.026, slideK), mix(ph.cfg.z, ph.cfg.z + 0.014, slideK), tilt, -0.42);

  for (let i = 0; i < 4; i++) {
    const p = ph.pens[i];
    if (u < 0.34) {
      p.mode = 'in_cup';
      continue;
    }
    const delay = i * 0.042;
    const kp = ease.out(clamp((u - 0.34 - delay) / (0.60 - delay), 0, 1));
    p.mode = 'world';
    const startX = ph.cfg.x + p.slot.dx * 1.4, startZ = ph.cfg.z + 0.042 + p.slot.dz;
    const startY = top + 0.048 * Math.pow(1 - Math.min(1, kp * 2.2), 2);
    p.pos.set(mix(startX, p.scatter.x, kp), Math.max(top + pr, startY), mix(startZ, p.scatter.z, kp));
    ph.deskQuat(mix(-0.2, p.scatter.yaw, kp), kp * (4.4 + i * 1.3), p.quat);
  }

  const hero = ph.hero;
  if (u < 0.33) {
    hero.mode = 'in_cup';
    return;
  }
  const kh = ease.in2(clamp((u - 0.33) / 0.62, 0, 1));
  const hz = mix(ph.cfg.z + 0.048, dropHeroOffscreen ? 0.785 : 0.70, kh);
  const hx = mix(ph.cfg.x, hero.scatter.x, ease.out(kh));
  if (dropHeroOffscreen && hz >= 0.748) {
    if (!ph.offscreenFired) {
      ph.offscreenFired = true;
      ph.setHeroOffscreen(true);
      ph._rig.emit('hero_pen_offscreen', { worldX: hx, worldZ: 0.75 });
    }
  } else {
    hero.mode = 'world';
    hero.mesh.visible = true;
    const dropY = hz > 0.73 ? (hz - 0.73) * 1.6 : 0;
    hero.pos.set(hx, top + pr - dropY, hz);
    ph.deskQuat(mix(-0.15, hero.scatter.yaw, kh), kh * 11.5, hero.quat);
  }
}

def('act1_return_knock_holder_spill', { pen: 'any', dur: () => 3.4, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  c.perf.smileScriptedUntil = c.perf.time + 1.0;
  P.penHeld = 0;
  c.perf.penInHand = false;
  if (t < 0.04 && ph) { ph.resetAllUpright(); }

  const s5 = (x) => { const u = clamp(x, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };

  // 0.00..0.74s: Scooting chair forward from pulled-back position (-0.04, 0.02, -0.15) -> (0, 0, 0)
  // with BOTH hands down by her hips gripping the chair seat edges below the desk!
  const scootK = ease.in2(clamp(t / 0.74, 0, 1));
  const scootZ = mix(-0.15, 0.0, scootK);
  // Crisp 1.4cm impact micro-stop right when her knee bumps "咚!" under the desk at t = 0.74s
  const impactStop = (t >= 0.74 && t < 1.16) ? Math.exp(-(t - 0.74) * 10.5) * Math.sin(Math.min(Math.PI, (t - 0.74) * 26)) : 0;

  P.hip.set(
    mix(-0.04, 0.0, scootK),
    mix(0.02, 0.0, scootK) - 0.014 * Math.max(0, impactStop),
    scootZ - 0.008 * Math.max(0, impactStop)
  );
  c.emit(0.05, 'chair', { kind: 'lean_in' });

  const seatL = new V3(0.21, top - 0.33, -0.08 + scootZ);
  const seatR = new V3(-0.21, top - 0.33, -0.08 + scootZ);
  const restDeskR = new V3(-0.12, top + 0.018, 0.31);
  const midDeskL = new V3(0.11, top + 0.024, 0.40);
  const watchDeskL = new V3(0.09, top + 0.026, 0.54);

  if (t <= 0.74) {
    handChairSeatGrip(L, seatL, 'L');
    handChairSeatGrip(R, seatR, 'R');
    // Fast initial spring settle on frame 0 so hands start down on the chair seat (zero floating zombie hands over notebook!)
    const fastHl = t < 0.08 ? 0.005 : 0.032;
    L.hl = fastHl; R.hl = fastHl;
    if (t < 0.03 && c.rig?.s) {
      const qL = c.rig._handFrameQuat('L', L, new Q());
      const qR = c.rig._handFrameQuat('R', R, new Q());
      c.rig.s.L.q.copy(qL); c.rig.s.R.q.copy(qR);
      c.rig.s.L.wrist.snap(seatL.clone().sub(c.rig._effLocal('L', L.eff, new V3()).applyQuaternion(qL)));
      c.rig.s.R.wrist.snap(seatR.clone().sub(c.rig._effLocal('R', R.eff, new V3()).applyQuaternion(qR)));
      c.rig.s.hip.snap(P.hip);
    }

    const chuckle = Math.max(0, Math.sin(t * TAU * 3.8)) * (1 - scootK * 0.75);
    P.lean.set(0.15, -0.03 * (1 - scootK), 0.016 * chuckle);
    P.shL.set(0.024 * chuckle, -0.02);
    P.shR.set(0.024 * chuckle, -0.02);
    P.head.set(-0.02 + 0.02 * chuckle, 0, 0);
    P.expr.happy = mix(0.36, 0.24, scootK);
    P.gaze.copy(c.nbPt(-0.01, -0.02, 0.02));
    P.headFollow = 0.70;
  } else {
    // At t = 0.74s knee bumps "咚!" under desk -> 0.78..2.60s natural human reflex (half a beat too late!):
    // Hands release chair seat below desk; left forearm rises smoothly onto desk (0.09, top+0.026, 0.54) with ~90° bent elbow
    const relR = s5((t - 0.82) / 0.72);
    const arcR = seatR.clone().lerp(restDeskR, relR);
    arcR.y += Math.sin(relR * Math.PI) * 0.07;
    if (relR < 0.35) handChairSeatGrip(R, arcR, 'R');
    else { handFlat(R, arcR, 'R'); R.grip = 'relaxed'; }
    R.hl = 0.058;

    if (t < 1.38) {
      const kL = s5((t - 0.78) / 0.56);
      const pL = seatL.clone().lerp(midDeskL, kL);
      pL.y += Math.sin(kL * Math.PI) * 0.085;
      if (kL < 0.30) handChairSeatGrip(L, pL, 'L');
      else { handFlat(L, pL, 'L'); L.grip = 'loose'; }
      L.hl = 0.052;

      const startle = c.env4(0.74, 0.81, 1.06, 1.36);
      P.lean.set(0.15 + 0.035 * Math.max(0, impactStop) - 0.02 * kL, -0.05 * kL, -0.02 * startle);
      P.shL.x += 0.046 * startle;
      P.shR.x += 0.042 * startle;
      P.head.x += 0.036 * Math.max(0, impactStop);
      P.expr.happy = 0.20 * (1 - startle);
      P.expr.surprised = 0.30 * startle;
      // Gaze snaps immediately to toppling cup (0.76..1.05s), then tracks the rolling yellow pen!
      const gK = s5((t - 0.75) / 0.24);
      P.gaze.set(mix(0.06, 0.29, gK), top + 0.05, mix(0.42, 0.51, gK));
      P.headFollow = 0.85;
    } else {
      const kFollow = s5((t - 1.38) / 1.22);
      const pL = midDeskL.clone().lerp(watchDeskL, kFollow);
      handFlat(L, pL, 'L');
      L.grip = 'relaxed';
      // Keep left elbow comfortably bent (~90°): torso leans gently forward as gaze peers over front edge after falling yellow pen
      L.pole.set(0.46, -0.82, -0.22);
      L.hl = 0.056;

      P.lean.set(mix(0.13, 0.19, kFollow), mix(-0.05, 0.02, kFollow), 0);
      P.hip.z = 0.018 * kFollow;
      P.expr.surprised = 0.22 * (1 - Math.min(1, kFollow * 1.4));
      P.expr.happy = 0.16 * kFollow;
      P.gaze.set(mix(0.24, 0.08, kFollow), mix(top + 0.02, top - 0.12, kFollow), mix(0.56, 0.88, kFollow));
      P.headFollow = 0.86;
    }
  }

  // Trigger unmistakable knee-under-desk thud ("咚!") & camera/prop jolt at t = 0.74s
  c.at(0.74, () => c.perf.emit('desk_bump_jolt', { amp: 1.75 }));
  c.emit(0.74, 'foley', { sfx: 'finger_desk_tap', opts: { gain: 2.5 } });

  // Physical inverted-pendulum cup topple:
  //   0.74–0.89s (0.15s): slow teeter past 0.30 rad balance point
  //   0.89–1.07s (0.18s): quadratic gravity acceleration slamming "啪!" onto π/2
  //   1.07–1.25s (0.18s): 0.06 rad wood bounce + pens rolling & #cross-pen dropping to innerHeight - 26px!
  if (t >= 0.74 && ph) {
    c.emit(1.06, 'foley', { sfx: 'pen_holder_tip' });
    c.emit(1.12, 'foley', { sfx: 'pen_roll_desk' });
    let uSpill;
    if (t < 0.89) uSpill = ((t - 0.74) / 0.15) * 0.29;
    else if (t < 1.07) uSpill = 0.29 + ((t - 0.89) / 0.18) * 0.35;
    else uSpill = 0.64 + clamp((t - 1.07) / 0.56, 0, 1) * 0.36;
    animateSpill(ph, uSpill, true);
  }
} });

def('hold_hands_out_wait_and_catch', { pen: 'free', dur: (r, o) => (o?.ms ? o.ms / 1000 : 14), run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t;
  c.perf.smileScriptedUntil = c.perf.time + 1.0;
  const enter = c.w(0, 0.65, ease.io);
  const breathe = Math.sin(t * 2.1) * 0.0025;
  const pL = new V3(0.046, 1.058 + breathe, 0.640);
  const pR = new V3(-0.043, 1.054 + breathe * 0.8, 0.636);
  const fromL = c.saved('fromL', () => L.pos.clone());
  const fromR = c.saved('fromR', () => R.pos.clone());
  handCup(L, fromL.clone().lerp(pL, enter), 'L');
  handCup(R, fromR.clone().lerp(pR, enter), 'R');
  L.hl = 0.06; R.hl = 0.06;
  P.penHeld = 0;

  P.lean.x += 0.13 * enter;
  P.hip.z += 0.032 * enter;
  P.head.z += 0.035 * enter;
  P.expr.happy = 0.31 * enter;
  P.expr.relaxed = 0.14 * enter;
  P.lid = Math.max(P.lid, 0.16 * enter);

  const trk = c.rig.penTrackTarget;
  if (trk) P.gaze.copy(trk);
  else P.gaze.set(0.02, 0.94, 0.88);
  P.headFollow = 0.78;
} });

def('upright_holder_pick_one_by_one', { pen: 'free', dur: () => 9.6, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  c.perf.smileScriptedUntil = c.perf.time + 1.0;
  P.penHeld = 0;
  if (!ph) return;
  const hero = ph.hero;
  const homeCupX = ph.cfg.x, homeCupZ = ph.cfg.z; // (0.30, 0.49)
  const workCupX = 0.23, workCupZ = 0.42;         // slid closer within comfortable bent-elbow reach!
  const lMarginRest = new V3(0.13, top + 0.020, 0.35);

  const s5 = (x) => { const u = clamp(x, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const qBez = (a, ctrl, b, u, out = new V3()) => {
    const m = 1 - u;
    return out.set(
      m * m * a.x + 2 * m * u * ctrl.x + u * u * b.x,
      m * m * a.y + 2 * m * u * ctrl.y + u * u * b.y,
      m * m * a.z + 2 * m * u * ctrl.z + u * u * b.z
    );
  };

  // Given desired lower-tip position of a 46°-angled pen, compute thumb-index-middle pinch position (upper-third barrel = 0.092m from tip)
  const pinchFromTip46 = (tipPos) => tipPos.clone().addScaledVector(_PINCH46_TIP_DIR, -0.092);
  const centerFromPinch46 = (pinchPos) => pinchPos.clone().addScaledVector(_PINCH46_TIP_DIR, 0.023);

  if (t < 0.08) ph.setHeroOffscreen(false);

  // Gaze organically leads her active right hand by ~0.14s
  const gazeAtTime = (gt) => {
    if (gt < 0.36) return new V3(0.0, top + 0.06, 0.56);
    if (gt < 1.02) return new V3(workCupX, top + 0.11, workCupZ);
    if (gt < 8.58) {
      const segDur = 1.90;
      const rel = gt - 0.98;
      const i = clamp(Math.floor(rel / segDur), 0, 3);
      const lt = rel - i * segDur;
      const p = ph.pens[i];
      const dp = new V3(p.scatter.x, top + 0.015, p.scatter.z);
      const cp = new V3(workCupX, top + 0.11, workCupZ);
      if (lt < 0.78) return cp.clone().lerp(dp, s5(lt / 0.62));
      return dp.clone().lerp(cp, s5((lt - 0.78) / 0.58));
    }
    if (gt < 9.15) return new V3(homeCupX, top + 0.08, homeCupZ);
    return c.nbPt(-0.02, -0.04, 0);
  };
  P.gaze.copy(gazeAtTime(t + 0.14));
  P.hl.gazeHead = 0.10;
  P.headFollow = 0.68;

  const breathe = Math.sin(t * 2.1);

  if (t < 0.98) {
    // 0.00–0.95s:
    //   - Left hand reaches to fallen cup, uprights it while sliding it closer to (0.23, 0.42),
    //     AND IMMEDIATELY RELEASES THE PEN CUP back to left notebook margin (0.13, top + 0.020, 0.35)!
    //   - Right hand catches returned hero pen at 46° diagonal pinch, brings lower tip over cup mouth at (0.23, 0.42),
    //     opens thumb & index at 0.84s, and drops hero pen under 9.8 m/s² gravity (0.11s -> 0.95s)!
    const uUpright = s5((t - 0.14) / 0.54); // upright & slid to (0.23, 0.42) by t = 0.68s!
    const curCupX = mix(homeCupX + 0.022, workCupX, uUpright);
    const curCupZ = mix(homeCupZ + 0.012, workCupZ, uUpright);
    ph.setCupPose(curCupX, curCupZ, (Math.PI / 2) * (1 - uUpright), -0.42);

    const lCatch = new V3(0.045, top + 0.056, 0.58);
    const lCupTouch = new V3(curCupX + 0.036, top + 0.042, curCupZ + 0.016);
    if (t < 0.68) {
      const kL = s5(t / 0.38);
      handFlat(L, lCatch.clone().lerp(lCupTouch, kL), 'L');
      L.grip = kL > 0.45 ? 'loose' : 'cup';
    } else {
      // Immediate left-hand release (0.68..0.95s) back to left notebook margin (0.13, top+0.020, 0.35), ~92° bent elbow!
      const kRelL = s5((t - 0.68) / 0.27);
      const lFixedCup = new V3(workCupX + 0.036, top + 0.042, workCupZ + 0.016);
      handFlat(L, qBez(lFixedCup, new V3(0.19, top + 0.055, 0.40), lMarginRest, kRelL), 'L');
      L.grip = kRelL > 0.5 ? 'rest' : 'relaxed';
    }
    L.pole.set(0.46, -0.82, -0.22);
    L.hl = 0.045;

    // Torso leans softly forward & turns slightly toward work cup so right elbow stays ~75°–92° bent!
    const poseK = s5(t / 0.55);
    P.hip.set(0.035 * poseK, 0, 0.026 * poseK);
    const nod = t < 0.55 ? Math.sin((t / 0.55) * Math.PI) : 0;
    P.lean.set(mix(0.12, 0.18, poseK), 0.20 * poseK, -0.08 * poseK);
    P.shR.set(0.02 * poseK, 0.14 * poseK);
    P.head.x += 0.07 * nod;
    P.expr.happy = 0.28; P.expr.relaxed = 0.14;
    c.emit(0.14, 'foley', { sfx: 'cloth_linen_rustle', opts: { gain: -6 } });

    const cupMouthTip = new V3(workCupX + hero.slot.dx, top + ph.cfg.h + 0.008, workCupZ + hero.slot.dz);
    const cupMouthPinch = pinchFromTip46(cupMouthTip);
    const catchPinch = new V3(0.01, top + 0.085, 0.48);

    if (t < 0.84) {
      const kCarry = s5((t - 0.14) / 0.68);
      const curPinch = qBez(catchPinch, new V3(0.11, top + 0.178, 0.43), cupMouthPinch, kCarry);
      handPinchAngled46(R, curPinch, 'R');
      R.grip = t < 0.12 ? 'cup' : 'pinch';
      hero.mode = 'world';
      hero.pos.copy(centerFromPinch46(curPinch));
      hero.quat.slerpQuaternions(ph.deskQuat(0.12, 0.2, new Q()), _PINCH46_PEN_QUAT, s5(t / 0.34));
    } else {
      // 0.84–0.95s (0.11s): Open thumb & index (pinch -> relaxed) and drop-slide under 9.8 m/s² gravity!
      const dtDrop = clamp(t - 0.84, 0, 0.11);
      const uDrop = dtDrop / 0.11;
      const slot = ph.slotWorld(hero, new V3(), new Q());
      const startCenter = centerFromPinch46(cupMouthPinch);
      const gravDy = 0.14 * dtDrop + 0.5 * 9.8 * dtDrop * dtDrop; // exact 9.8 m/s² gravity acceleration!
      const totalDy = Math.max(0.01, startCenter.y - slot.pos.y);
      const gFrac = clamp(gravDy / totalDy, 0, 1);

      hero.mode = uDrop >= 0.98 ? 'in_cup' : 'world';
      hero.pos.lerpVectors(startCenter, slot.pos, gFrac);
      hero.quat.slerpQuaternions(_PINCH46_PEN_QUAT, slot.quat, ease.in2(uDrop));

      handPinchAngled46(R, cupMouthPinch.clone().add(new V3(-0.004 * uDrop, 0.004 * uDrop, -0.004 * uDrop)), 'R');
      R.grip = 'relaxed';
      c.emit(0.94, 'foley', { sfx: 'pen_insert_cup' });
    }
    R.hl = 0.046;
  } else if (t < 8.58) {
    // 0.98–8.58s: 4 scattered pens picked up one-by-one with SINGLE right arm (left hand stays softly on left notebook margin!)
    ph.setCupPose(workCupX, workCupZ, 0, -0.42);
    hero.mode = 'in_cup';

    // Left hand remains completely at rest near left margin of notebook (0.13, top+0.020, 0.35), ~92° bent elbow!
    handFlat(L, new V3(lMarginRest.x, lMarginRest.y + 0.0012 * breathe, lMarginRest.z), 'L');
    L.grip = 'rest';
    L.pole.set(0.46, -0.82, -0.22);
    L.hl = 0.065;

    const segDur = 1.90;
    const relT = t - 0.98;
    const idx = clamp(Math.floor(relT / segDur), 0, 3);
    const localT = relT - idx * segDur;
    for (let j = 0; j < idx; j++) ph.pens[j].mode = 'in_cup';

    const pen = ph.pens[idx];
    const deskCenter = new V3(pen.scatter.x, top + ph.PEN_R, pen.scatter.z);
    const deskQ = ph.deskQuat(pen.scatter.yaw, 0, new Q());
    // Pinch upper-third barrel on the near side toward her so wrist stays comfortably close (elbowFlexDeg 64°–88°!)
    const deskPinch = new V3(pen.scatter.x - 0.024, top + 0.020, pen.scatter.z - 0.032);
    const slot = ph.slotWorld(pen, new V3(), new Q());
    const cupMouthTip = new V3(workCupX + pen.slot.dx, top + ph.cfg.h + 0.008, workCupZ + pen.slot.dz);
    const cupMouthPinch = pinchFromTip46(cupMouthTip);

    const prevCupTip = idx === 0
      ? new V3(workCupX + hero.slot.dx, top + ph.cfg.h + 0.010, workCupZ + hero.slot.dz)
      : new V3(workCupX + ph.pens[idx - 1].slot.dx, top + ph.cfg.h + 0.010, workCupZ + ph.pens[idx - 1].slot.dz);
    const startPinch = pinchFromTip46(prevCupTip);

    // Torso leans softly forward-toward-pen on reach and settles to (lean.x~0.16, lean.z~-0.08) at cup drop,
    // keeping right elbow comfortably bent (64°–96°, never stretched straight!) and wrist <= 13–15cm above desk.top!
    const reachWave = localT < 0.72 ? s5(localT / 0.72) : (1 - s5((localT - 0.72) / 0.68));
    const reachLx = 0.30 + (pen.scatter.z - 0.50) * 1.10;
    const reachLy = 0.30 + (pen.scatter.x - 0.17) * 0.52;
    const reachLz = -0.11 - (pen.scatter.x - 0.17) * 0.42;
    const reachHx = 0.055 + (pen.scatter.x - 0.17) * 0.34;

    P.hip.set(mix(0.035, reachHx, reachWave), 0, mix(0.026, 0.030, reachWave));
    P.lean.set(
      mix(0.16, reachLx, reachWave) + 0.005 * breathe,
      mix(0.21, reachLy, reachWave),
      mix(-0.08, reachLz, reachWave)
    );
    P.shR.set(0.02 + 0.015 * reachWave, mix(0.15, 0.21, reachWave));
    P.head.z = 0.025 * reachWave;

    if (localT < 0.72) {
      // Reach smoothly from cup mouth down to scattered pen's upper-third barrel
      const k = s5(localT / 0.72);
      const midCtrl = startPinch.clone().lerp(deskPinch, 0.52).add(new V3(-0.01, 0.032, -0.01));
      const curPinch = qBez(startPinch, midCtrl, deskPinch, k);
      handPinchAngled46(R, curPinch, 'R');
      R.grip = k > 0.74 ? 'pinch' : 'relaxed';
      pen.mode = 'world';
      pen.pos.copy(deskCenter);
      pen.quat.copy(deskQ);
    } else if (localT < 1.42) {
      // Lift & carry pen at natural 46° diagonal angle (wrist peaks at only ~14cm above desk.top!)
      const k = s5((localT - 0.72) / 0.70);
      const liftCtrl = deskPinch.clone().lerp(cupMouthPinch, 0.48).add(new V3(-0.014, 0.028, -0.012));
      const curPinch = qBez(deskPinch, liftCtrl, cupMouthPinch, k);
      handPinchAngled46(R, curPinch, 'R');
      R.grip = 'pinch';

      pen.mode = 'world';
      const carriedCenter = centerFromPinch46(curPinch);
      pen.pos.lerpVectors(deskCenter, carriedCenter, s5(k / 0.35));
      if (k >= 0.35) pen.pos.copy(carriedCenter);
      pen.quat.slerpQuaternions(deskQ, _PINCH46_PEN_QUAT, s5(k / 0.48));
    } else if (localT < 1.53) {
      // 0.11s Newtonian 9.8 m/s² gravity drop-slide into cup as thumb & index open (pinch -> relaxed)!
      const dtDrop = clamp(localT - 1.42, 0, 0.11);
      const uDrop = dtDrop / 0.11;
      const startCenter = centerFromPinch46(cupMouthPinch);
      const gravDy = 0.14 * dtDrop + 0.5 * 9.8 * dtDrop * dtDrop; // 9.8 m/s² gravity acceleration!
      const totalDy = Math.max(0.01, startCenter.y - slot.pos.y);
      const gFrac = clamp(gravDy / totalDy, 0, 1);

      pen.mode = uDrop >= 0.98 ? 'in_cup' : 'world';
      pen.pos.lerpVectors(startCenter, slot.pos, gFrac);
      pen.quat.slerpQuaternions(_PINCH46_PEN_QUAT, slot.quat, ease.in2(uDrop));

      handPinchAngled46(R, cupMouthPinch.clone().add(new V3(-0.004 * uDrop, 0.005 * uDrop, -0.004 * uDrop)), 'R');
      R.grip = 'relaxed';
      c.emit(0.98 + idx * segDur + 1.52, 'foley', { sfx: 'pen_insert_cup' });
    } else {
      // Gentle post-release hand hover & breath before next pen
      pen.mode = 'in_cup';
      const uPost = s5((localT - 1.53) / 0.37);
      const hoverPinch = cupMouthPinch.clone().add(new V3(-0.008 * uPost, 0.005 - 0.004 * uPost, -0.008 * uPost));
      handPinchAngled46(R, hoverPinch, 'R');
      R.grip = 'relaxed';
    }
    R.hl = 0.048;
    P.expr.happy = 0.18;
  } else {
    // 8.58–9.60s (last ~1.0s): Right fingers lightly slide the filled cup from (0.23, 0.42) back to (0.30, 0.49), then resume writing!
    for (const p of ph.pens) p.mode = 'in_cup';

    handFlat(L, lMarginRest.clone().lerp(c.nbPt(0.105, -0.085, 0.02), s5((t - 8.58) / 0.95)), 'L');
    L.grip = 'rest'; L.hl = 0.062;

    if (t < 9.12) {
      const kSlide = s5((t - 8.58) / 0.54);
      const cx = mix(workCupX, homeCupX, kSlide);
      const cz = mix(workCupZ, homeCupZ, kSlide);
      ph.setCupPose(cx, cz, 0, -0.35);

      // Right fingertips lightly push the near-inner side of the cup back to (0.30, 0.49) with bent elbow!
      const touchPt = new V3(cx - 0.036, top + 0.056, cz - 0.018);
      R.pos.copy(touchPt);
      R.eff = 'tip';
      R.a1 = 'f'; R.d1.set(0.55, -0.14, 0.82).normalize();
      R.a2 = 'p'; R.d2.set(0.62, -0.72, -0.31).normalize();
      R.pole.set(-0.46, -0.78, -0.24);
      R.grip = 'relaxed';
      R.hl = 0.048;

      P.hip.set(mix(0.035, 0.045, kSlide), 0, 0.028);
      P.lean.set(mix(0.16, 0.22, kSlide), mix(0.21, 0.26, kSlide), mix(-0.08, -0.11, kSlide));
      P.shR.set(0.02, mix(0.15, 0.19, kSlide));
      c.emit(8.62, 'cupslide', {});
      c.emit(8.64, 'foley', { sfx: 'cloth_linen_rustle', opts: { gain: -7 } });
      P.expr.happy = 0.20;
    } else {
      ph.resetAllUpright();
      const kWrite = s5((t - 9.12) / 0.48);
      const fromTouch = new V3(homeCupX - 0.036, top + 0.056, homeCupZ - 0.018);
      const penTarget = c.W.toWorld({ ...c.W.cur, h: 0.012 });
      const arcMid = new V3((fromTouch.x + penTarget.x) * 0.5, top + 0.095, (fromTouch.z + penTarget.z) * 0.5 - 0.02);
      handPen(R, qBez(fromTouch, arcMid, penTarget, kWrite));
      R.hl = 0.052;
      P.penHeld = kWrite;
      P.hip.set(mix(0.045, 0, kWrite), 0, mix(0.028, 0, kWrite));
      P.lean.set(mix(0.22, 0.15, kWrite), mix(0.26, 0, kWrite), mix(-0.11, 0, kWrite));
      P.shR.set(0.02 * (1 - kWrite), 0.19 * (1 - kWrite));
    }
  }
}, end(c) {
  c.rig.penHolder?.resetAllUpright();
  c.perf.penInHand = true;
} });

def('uncaught_pen_fade_to_blackout', { pen: 'free', dur: () => 2.6, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t;
  c.perf.smileScriptedUntil = c.perf.time + 0.5;
  P.penHeld = 0;
  const fade = clamp(1 - t / 2.4, 0, 1);
  const wdr = ease.io(clamp((t - 0.4) / 2.1, 0, 1));
  const pL = new V3(0.046, 1.058, 0.640).lerp(c.nbPt(0.10, -0.07, 0.02), wdr);
  const pR = new V3(-0.043, 1.054, 0.636).lerp(c.nbPt(-0.08, -0.05, 0.02), wdr);
  handCup(L, pL, 'L'); handCup(R, pR, 'R');
  if (wdr > 0.55) { L.grip = 'rest'; R.grip = 'relaxed'; }
  L.hl = 0.08; R.hl = 0.08;

  P.lean.x += 0.13 * (1 - wdr * 0.7);
  P.hip.z += 0.032 * (1 - wdr);
  P.expr.happy = 0.30 * fade;
  P.expr.relaxed = 0.14 * fade;
  P.lid = 0.16 * fade;
  P.blink = false;
  P.fixate = 'lock';
  P.still = 1 - fade;
  P.breath = 0.3 + 0.7 * fade;
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.86;
} });

def('provoke_fake_drop_pen_refuse', { pen: 'need', dur: () => 3.0, run(c) {
  const P = c.P, L = P.L, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  c.perf.smileScriptedUntil = c.perf.time + 0.8;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.012 })); P.penHeld = 1;
  if (!ph) return;
  const cupPos = new V3(ph.cfg.x, top + 0.055, ph.cfg.z);
  const fromL = c.saved('fromL', () => L.pos.clone());
  if (t < 1.35) {
    const k = c.env4(0.15, 0.65, 1.0, 1.35);
    handFlat(L, fromL.clone().lerp(cupPos.clone().add(new V3(-0.01, 0, 0.025)), k), 'L');
    L.grip = 'relaxed'; L.hl = 0.05;
    P.gaze.set(ph.cfg.x, top + 0.07, ph.cfg.z);
    P.headFollow = 0.68;
  } else {
    handFlat(L, fromL, 'L'); L.grip = 'rest';
    const u = clamp((t - 1.45) / 1.1, 0, 1);
    P.head.y += Math.sin(u * TAU * 1.5) * 0.11 * Math.sin(u * Math.PI);
    P.expr.happy = 0.18 * Math.sin(u * Math.PI);
    P.gaze.copy(c.env.camPos());
    P.headFollow = 0.78;
  }
} });

def('nailoong_belly_laugh', { pen: 'free', dur: () => 3.2, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t, d = c.dur;
  c.perf.smileScriptedUntil = c.perf.time + 0.8;
  P.penHeld = 0;
  const env = c.env4(0, 0.45, d - 0.65, d);
  const shake = Math.max(0, Math.sin(t * TAU * 4.8)) * env;
  const mouth = hp(c, 'mouth').add(new V3(0.02, -0.025, 0.075));
  const belly = new V3(-0.06, c.cfg.desk.top + 0.045, 0.36);
  const fromL = c.saved('fromL', () => L.pos.clone());
  const fromR = c.saved('fromR', () => R.pos.clone());
  handFlat(L, fromL.clone().lerp(mouth, env), 'L');
  L.a1 = 'f'; L.d1.set(-0.2, 0.88, -0.42).normalize();
  L.a2 = 'p'; L.d2.set(-0.25, -0.42, -0.87).normalize();
  L.grip = 'cup'; L.hl = 0.05;
  handFlat(R, fromR.clone().lerp(belly, env), 'R');
  R.grip = 'relaxed'; R.hl = 0.06;

  P.lean.x -= 0.06 * env - 0.015 * shake;
  P.shL.x += 0.04 * shake; P.shR.x += 0.04 * shake;
  P.head.x += 0.07 * env + 0.02 * shake;
  P.expr.happy = 0.35 * env;
  P.lid = Math.max(P.lid, 0.32 * env);
  P.gaze.copy(c.env.points.monitor);
} });

def('neck_snap_hand_keeps_writing', { dur: () => 2.2, run(c) {
  const P = c.P, t = c.t;
  c.perf.forceWrite = true;
  let k = 0;
  if (t < 0.07) k = ease.out2(t / 0.07);
  else if (t < 1.27) k = 1;
  else k = 1 - ease.io(clamp((t - 1.27) / 0.88, 0, 1));
  P.head.z += 0.5585 * k;
  P.hl.head = t < 1.28 ? 0.016 : 0.16;
  if (t < 1.28) { P.blink = false; P.expr.happy = 0; P.expr.relaxed = 0; }
} });

def('tap_fingers_desk_2tier', { pen: 'any', dur: (r, o) => (o?.ms ? o.ms / 1000 : 32), run(c) {
  const P = c.P, L = P.L, t = c.t, top = c.cfg.desk.top;
  c.perf.writePause = true;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.004 })); P.penHeld = c.perf.penInHand ? 1 : 0;

  const st = c.saved('tapSt', () => ({ ph: 0.85, lastT: 0, count: 0 }));
  const dt = Math.max(0, t - st.lastT); st.lastT = t;
  const tier2At = c.opts.tier2At ?? 8.5;
  const tier = (c.perf.tapTier === 2 || t >= tier2At) ? 2 : 1;
  const hz = tier === 2 ? 2.8 : 1.1;
  const prevFloor = Math.floor(st.ph);
  st.ph += dt * hz;
  const curFloor = Math.floor(st.ph);
  const frac = st.ph - curFloor;

  if (curFloor > prevFloor && t > 0.12) {
    st.count++;
    c.perf.emit('tap_knock_hit', { tier, count: st.count, hz });
  }

  const lift = frac < 0.14 ? (frac / 0.14) * 0.25 : frac < 0.72 ? Math.sin(((frac - 0.14) / 0.58) * Math.PI) : (1 - (frac - 0.72) / 0.28) * 0.25;
  const tapSpot = new V3(0.215, top + 0.011 + 0.018 * lift, 0.485);
  handFlat(L, tapSpot, 'L');
  L.eff = 'tip';
  L.grip = 'tap';
  const strikeCurl = (1 - lift) * 0.36;
  L.fingers = [0, strikeCurl, strikeCurl * 0.92, 0, 0];
  L.hl = 0.018;

  P.still = 0.75;
  P.blink = tier === 1;
  P.gaze.copy(tier === 2 ? c.env.camPos() : c.env.points.monitor);
  P.headFollow = 0.55;
}, end(c) {
  c.P.L.fingers = null;
  c.perf.tapTier = 1;
  c.perf.emit('tap_knock_stop', {});
} });

def('tease_tip_pen_holder', { pen: 'any', dur: () => 3.6, run(c) {
  const P = c.P, L = P.L, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  c.perf.smileScriptedUntil = c.perf.time + 1.0;
  c.perf.writePause = true;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.008 })); P.penHeld = c.perf.penInHand ? 1 : 0;
  if (t < 0.05 && ph) { ph.resetAllUpright(); }

  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.92;
  P.blink = false;
  P.fixate = 'lock';
  P.still = 0.85;
  P.expr.happy = 0.14;

  const fromL = c.saved('fromL', () => L.pos.clone());
  const touchSide = new V3(0.325, top + 0.088, 0.485);
  const pushThrough = new V3(0.275, top + 0.076, 0.515);

  if (t < 1.05) {
    const k = c.w(0, 1.05, ease.io);
    handFlat(L, fromL.clone().lerp(touchSide, k), 'L');
    L.eff = 'tip'; L.grip = k > 0.45 ? 'point' : 'relaxed';
  } else if (t < 1.55) {
    const k = c.w(1.05, 1.55, ease.in2);
    handFlat(L, touchSide.clone().lerp(pushThrough, k), 'L');
    L.eff = 'tip'; L.grip = 'point';
  } else {
    const k = c.w(1.85, 3.3, ease.io);
    handFlat(L, pushThrough.clone().lerp(fromL, k), 'L');
    L.eff = k > 0.5 ? 'palm' : 'tip'; L.grip = k > 0.5 ? 'rest' : 'point';
  }
  L.hl = 0.04;

  if (t >= 1.15 && ph) {
    c.emit(1.15, 'foley', { sfx: 'pen_holder_tip' });
    c.emit(1.30, 'foley', { sfx: 'pen_roll_desk' });
    const u = clamp((t - 1.15) / 1.05, 0, 1);
    animateSpill(ph, u, c.opts.dropHeroOffscreen !== false);
  }
} });

def('reconnect_cold_snatch_insert', { pen: 'free', dur: () => 3.4, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  P.penHeld = 0;
  if (!ph) return;
  if (t < 0.06) ph.setHeroOffscreen(false);
  const hero = ph.hero, cupX = ph.cfg.x, cupZ = ph.cfg.z;
  const snatchPt = new V3(-0.01, 1.085, 0.62);
  const highRim = new V3(cupX, 1.178, cupZ);

  P.gaze.copy(c.env.camPos()); P.headFollow = 0.94; P.blink = false; P.fixate = 'lock'; P.still = 0.9;

  const uCup = c.w(0.35, 0.95, ease.io);
  ph.setCupPose(mix(cupX + 0.026, cupX, uCup), mix(cupZ + 0.014, cupZ, uCup), 1.43 * (1 - uCup), -0.42);
  handFlat(L, new V3(cupX + 0.036, top + 0.048, cupZ + 0.02), 'L'); L.grip = 'pinch'; L.hl = 0.035;

  if (t < 0.36) {
    const k = ease.out2(t / 0.36);
    handPinchVertical(R, new V3(-0.08, 1.04, 0.45).lerp(snatchPt, k), 'R');
    hero.mode = 'world'; hero.pos.copy(snatchPt); ph.deskQuat(0.1, 0, hero.quat);
  } else if (t < 1.25) {
    const k = c.w(0.36, 1.25, ease.io);
    const slot = ph.slotWorld(hero, new V3(), new Q());
    hero.mode = 'world';
    hero.pos.lerpVectors(snatchPt, highRim, k);
    hero.quat.slerpQuaternions(ph.deskQuat(0.1, 0, new Q()), slot.quat, k);
    handPinchVertical(R, hero.pos.clone().add(new V3(-0.008, 0.045, 0.006)), 'R');
  } else if (t < 1.85) {
    const k = c.w(1.25, 1.72, ease.in2);
    const slot = ph.slotWorld(hero, new V3(), new Q());
    hero.mode = k >= 0.96 ? 'in_cup' : 'world';
    hero.pos.lerpVectors(highRim, slot.pos, k);
    hero.quat.copy(slot.quat);
    handPinchVertical(R, hero.pos.clone().add(new V3(-0.008, 0.045, 0.006)), 'R');
    c.emit(1.62, 'foley', { sfx: 'pen_insert_cup' });
  } else {
    const k = c.w(1.85, 3.2, ease.io);
    for (const p of ph.pens) p.mode = 'in_cup';
    handPen(R, highRim.clone().lerp(c.W.toWorld({ ...c.W.cur, h: 0.01 }), k));
    P.penHeld = k;
  }
  R.hl = 0.03;
}, end(c) {
  c.rig.penHolder?.resetAllUpright();
  c.perf.penInHand = true;
} });

def('day1031_hard_freeze_12s_stare', { pen: 'any', dur: (r, o) => (o?.ms ? o.ms / 1000 : 12.0), run(c) {
  const P = c.P;
  c.perf.writePause = true;
  P.lean.set(0.08, 0, 0);
  P.head.set(0, 0, 0);
  P.hip.set(0, 0, 0);
  P.gaze.copy(c.env.camPos());
  P.headFollow = 1;
  P.fixate = 'lock';
  P.blink = false;
  P.still = 1;
  P.breath = 0;
  P.noise = 0;
  for (const k in P.expr) P.expr[k] = 0;
  P.lid = 0;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.006 }));
  P.penHeld = 1;
  Object.assign(P.hl, { body: 0.04, head: 0.03, gazeHead: 0.03, hand: 0.04 });
}, end(c) {
  c.perf.penInHand = true;
} });

// ===========================================================================
// D01 - D08: Storyline Branch Motions (#12 / #18 / #20 / E10-E20)
// ===========================================================================
def('taunt_lonely_chuckle', { pen: 'any', dur: () => 3.8, run(c) {
  const d = c.dur, P = c.P, t = c.t;
  const k = c.env4(0.05, 0.65, d - 0.7, d - 0.05, ease.io, ease.io);
  c.perf.writePause = true;
  c.perf.smileScriptedUntil = c.perf.time + 1.2;
  chinRest(c, k);
  const penSpot = c.W.toWorld({ ...c.W.cur, h: 0.014 });
  handPen(P.R, penSpot);
  P.penHeld = c.perf.penInHand ? 1 : 0;
  // Lazy aloof index-finger tap on the pen barrel
  const tapEnv = c.env4(0.65, 0.85, d - 0.9, d - 0.7);
  const tapWave = Math.max(0, Math.sin((t - 0.65) * TAU * 2.1)) * tapEnv;
  P.R.fingers = [0, -0.26 * tapWave, 0, 0, 0];
  if (t > 0.75 && t < d - 0.9) c.perf.emitThrottled('foley', { sfx: 'pen_tap' }, 0.46);
  c.emit(0.52, 'foley', { sfx: 'taunt_cold_chuckle_breath' });
  const chuckle = Math.max(0, Math.sin((t - 0.55) * TAU * 3.6)) * c.env4(0.55, 0.72, 1.35, 1.65);
  P.shL.x += 0.028 * chuckle; P.shR.x += 0.032 * chuckle;
  P.gaze.copy(c.env.camPos());
  P.headFollow = mix(P.headFollow, 0.88, k);
  P.fixate = 'lock';
  P.blink = t > 2.8;
  P.lid = 0.34 * k;
  P.expr.happy = 0.18 * k;
  P.head.z += 0.075 * k;
  P.head.x -= 0.035 * k;
}, end(c) { c.P.R.fingers = null; } });

def('smirk_freeze_iris_lock', { pen: 'any', dur: () => 2.6, run(c) {
  const P = c.P, t = c.t;
  c.perf.writePause = true;
  c.perf.smileScriptedUntil = c.perf.time + 0.5;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.005 }));
  P.penHeld = c.perf.penInHand ? 1 : 0;
  // 0..0.35s soft smirk -> 3-frame (0.05s) instantaneous vanish into dead Kubrick iris lock!
  const drop = clamp((t - 0.35) / 0.05, 0, 1);
  const smirk = (1 - drop) * 0.22;
  P.expr.happy = smirk;
  P.expr.relaxed = smirk * 0.4;
  P.hl.expr = drop > 0 && drop < 1 ? 0.008 : 0.04;
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.96;
  P.fixate = 'lock';
  P.blink = false;
  P.eyesWide = drop >= 1;
  P.lid = (1 - drop) * 0.16;
  P.head.x += 0.115 * drop;
  P.lean.x += 0.06 * drop;
  P.still = drop;
  P.breath = mix(0.8, 0.04, drop);
  P.noise = 1 - drop;
  P.hl.head = 0.045;
} });

def('patronizing_retrieve_pen', { pen: 'free', dur: () => 4.2, run(c) {
  const P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top, ph = c.rig.penHolder;
  c.perf.writePause = true;
  c.perf.smileScriptedUntil = c.perf.time + 1.5;
  P.penHeld = 0;
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.92;
  P.fixate = 'lock';
  P.blink = t > 3.3;

  const cupX = ph ? ph.cfg.x : 0.30, cupZ = ph ? ph.cfg.z : 0.49;
  const rimY = top + (ph ? ph.cfg.h : 0.105);
  // >= 5cm clear above pen-holder rim (+8.0cm apex at rimY + 0.080)
  const clearApex = new V3(cupX, rimY + 0.080, cupZ);
  const retrievePt = new V3(-0.02, top + 0.085, 0.58);

  if (ph && t < 0.06) ph.setHeroOffscreen(false);
  if (ph) {
    const uCup = c.w(0.15, 0.85, ease.io);
    ph.setCupPose(mix(cupX + 0.024, cupX, uCup), mix(cupZ + 0.012, cupZ, uCup), 1.38 * (1 - uCup), -0.4);
  }

  // Right hand: slow pinch retrieve -> hold while left hand pats -> >=5cm rim-clearing arc -> cup insert
  if (t < 1.15) {
    const k = c.w(0, 1.15, ease.io);
    handPinchVertical(R, new V3(-0.09, top + 0.04, 0.42).lerp(retrievePt, k), 'R');
    if (ph) { ph.hero.mode = 'world'; ph.hero.pos.copy(retrievePt); ph.deskQuat(0.08, 0, ph.hero.quat); }
  } else if (t < 2.45) {
    const hover = retrievePt.clone().lerp(new V3(0.08, rimY + 0.045, 0.53), c.w(1.15, 1.85, ease.io));
    handPinchVertical(R, hover.clone().add(new V3(-0.008, 0.042, 0.006)), 'R');
    if (ph) {
      const slot = ph.slotWorld(ph.hero, new V3(), new Q());
      ph.hero.mode = 'world'; ph.hero.pos.copy(hover);
      ph.hero.quat.slerpQuaternions(ph.deskQuat(0.08, 0, new Q()), slot.quat, c.w(1.15, 2.1, ease.io));
    }
  } else if (t < 3.45) {
    const u = c.w(2.45, 3.45, ease.io);
    const slot = ph ? ph.slotWorld(ph.hero, new V3(), new Q()) : { pos: new V3(cupX, rimY - 0.02, cupZ), quat: new Q() };
    const startP = new V3(0.08, rimY + 0.045, 0.53);
    const curP = u < 0.52 ? startP.clone().lerp(clearApex, ease.io(u / 0.52)) : clearApex.clone().lerp(slot.pos, ease.in2((u - 0.52) / 0.48));
    if (ph) {
      ph.hero.mode = u >= 0.96 ? 'in_cup' : 'world';
      ph.hero.pos.copy(curP); ph.hero.quat.copy(slot.quat);
    }
    handPinchVertical(R, curP.clone().add(new V3(-0.008, 0.045, 0.006)), 'R');
    c.emit(3.32, 'foley', { sfx: 'pen_insert_cup' });
  } else {
    const k = c.w(3.45, 4.2, ease.io);
    if (ph) for (const p of ph.pens) p.mode = 'in_cup';
    handPen(R, clearApex.clone().lerp(c.W.toWorld({ ...c.W.cur, h: 0.01 }), k));
    P.penHeld = k;
  }

  // Left hand: upright cup (0..1.0s) -> condescending 2-tap pat toward camera lens ('乖', 1.15..2.45s) -> rest
  const restL = c.saved('restL', () => L.pos.clone());
  if (t < 1.05) {
    const k = c.env4(0, 0.35, 0.8, 1.05, ease.io, ease.io);
    handFlat(L, restL.clone().lerp(new V3(cupX + 0.034, top + 0.046, cupZ + 0.018), k), 'L');
    L.grip = k > 0.4 ? 'pinch' : 'rest';
  } else if (t < 2.65) {
    const k = c.env4(1.05, 1.42, 2.25, 2.65, ease.io, ease.io);
    const patWave = Math.sin(clamp((t - 1.45) / 0.72, 0, 1) * TAU * 2) * (t > 1.45 && t < 2.17 ? 1 : 0);
    const patPos = new V3(0.11, 1.245 - 0.024 * Math.max(0, patWave), 0.56);
    L.pos.lerpVectors(restL, patPos, k);
    L.eff = 'palm'; L.a1 = 'f'; L.d1.set(-0.1, 0.22, 0.97).normalize();
    L.a2 = 'p'; L.d2.set(0, -0.94, 0.34).normalize();
    L.grip = 'cup'; L.pole.set(0.36, -0.86, 0.14);
    P.expr.happy = 0.20 * k; P.lid = 0.22 * k; P.head.z -= 0.055 * k; P.lean.x += 0.09 * k;
    c.emit(1.56, 'foley', { sfx: 'pat' });
  } else {
    handFlat(L, restL, 'L'); L.grip = 'rest';
  }
  R.hl = 0.04; L.hl = 0.045;
}, end(c) {
  c.rig.penHolder?.resetAllUpright();
  c.perf.penInHand = true;
} });

def('qbox_casual_brush_off', { pen: 'need', dur: () => 2.8, run(c) {
  const d = c.dur, P = c.P, L = P.L, t = c.t;
  // Eyes stay on math paper; right hand keeps writing casually
  writeRun(c, 1.05);
  P.gaze.copy(c.W.toWorld(c.W.cur));
  P.headFollow = 0.68;
  P.lid = 0.16;
  const k = c.env4(0.25, 0.65, 1.65, 2.25, ease.io, ease.io);
  const sweep = ease.io(clamp((t - 0.62) / 0.68, 0, 1));
  const cornerA = c.nbPt(0.125, -0.055, 0.018);
  const cornerB = c.nbPt(0.185, -0.035, 0.032);
  const brushPos = cornerA.clone().lerp(cornerB, sweep);
  const fromL = c.saved('fromL', () => L.pos.clone());
  handFlat(L, fromL.clone().lerp(brushPos, k), 'L', -0.04);
  L.grip = k > 0.4 ? 'wave' : 'rest';
  L.hl = 0.045;
  P.head.z -= 0.04 * k;
  P.shL.x += 0.035 * Math.sin(Math.PI * sweep) * k;
  c.emit(0.72, 'foley', { sfx: 'cloth_linen_rustle' });
} });

def('qbox_boundary_lean_bite', { pen: 'any', dur: () => 3.4, run(c) {
  const d = c.dur, P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top;
  c.perf.writePause = true;
  const k = c.env4(0.04, 0.42, d - 0.65, d - 0.06, ease.out2, ease.io);
  // Hard pen stop pressed taut onto paper
  const stopPt = c.saved('stopPt', () => c.W.toWorld({ ...c.W.cur, h: -0.0004 }));
  handPen(R, stopPt); P.penHeld = c.perf.penInHand ? 1 : 0; R.hl = 0.025;
  c.emit(0.06, 'foley', { sfx: 'paper_taut_snap_kick' });
  // Forward desk-lean cold stare
  P.hip.z += 0.115 * k;
  P.hip.y += 0.016 * k;
  P.lean.x += 0.24 * k;
  const braceL = new V3(0.18, top + 0.015, 0.54);
  const fromL = c.saved('fromL', () => L.pos.clone());
  handFlat(L, fromL.clone().lerp(braceL, k), 'L');
  L.grip = k > 0.4 ? 'flat' : 'rest'; L.hl = 0.04;
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.95;
  P.head.x += 0.08 * k;
  P.fixate = 'lock';
  P.blink = false;
  P.eyesWide = k > 0.5;
  P.still = 0.92 * k;
  P.breath = mix(1, 0.1, k);
  P.expr.angry = 0.08 * k;
  P.expr.happy = 0;
  P.hl.head = 0.05; P.hl.body = 0.08;
} });

def('vod_dm_intercept_erase', { pen: 'any', dur: () => 2.9, run(c) {
  const d = c.dur, P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top;
  c.perf.writePause = true;
  // Sudden pen stop + sharp neck turn locking camera
  const stopPt = c.saved('stopPt', () => c.W.toWorld({ ...c.W.cur, h: 0.002 }));
  handPen(R, stopPt); P.penHeld = c.perf.penInHand ? 1 : 0; R.hl = 0.02;
  const lockK = c.env4(0.0, 0.16, d - 0.55, d - 0.05, ease.out2, ease.io);
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.98;
  P.fixate = 'lock';
  P.blink = false;
  P.eyesWide = lockK > 0.4;
  P.still = 0.95 * lockK;
  P.breath = mix(1, 0.08, lockK);
  P.hl.head = 0.032; P.hl.gazeHead = 0.028;
  P.lean.x += 0.10 * lockK;

  // Left fingers swipe sharply across front-right desk edge as DM becomes [该消息已被删除]
  const fromL = c.saved('fromL', () => L.pos.clone());
  const swipeStart = new V3(0.07, top + 0.016, 0.57);
  const swipeEnd = new V3(0.28, top + 0.016, 0.58);
  let lPos = fromL.clone();
  if (t < 0.28) {
    lPos.lerpVectors(fromL, swipeStart, c.w(0, 0.28, ease.out2));
  } else if (t < 0.78) {
    lPos.lerpVectors(swipeStart, swipeEnd, c.w(0.28, 0.78, ease.in2));
  } else if (t < 1.95) {
    lPos.copy(swipeEnd);
  } else {
    lPos.lerpVectors(swipeEnd, fromL, c.w(1.95, d, ease.io));
  }
  handFlat(L, lPos, 'L');
  L.eff = t > 0.2 && t < 2.1 ? 'tip' : 'palm';
  L.grip = t > 0.2 && t < 2.1 ? 'tap' : 'rest';
  L.hl = 0.025;
  c.emit(0.28, 'foley', { sfx: 'dm_tape_snap_erase' });
} });

def('soft_call_out_regular', { pen: 'any', dur: () => 3.3, run(c) {
  const d = c.dur, P = c.P, t = c.t;
  c.perf.writePause = true;
  c.perf.smileScriptedUntil = c.perf.time + 1.6;
  handPen(P.R, c.W.toWorld({ ...c.W.cur, h: 0.012 }));
  P.penHeld = c.perf.penInHand ? 1 : 0;
  // 0.0..1.15s (~0.85s hold): gaze drifts to right-side online viewer list (+X), then smiles back at camera
  const viewerListPt = new V3(0.72, 1.34, 0.82);
  if (t < 1.15) {
    const k = c.w(0, 0.30, ease.io);
    P.gaze.lerp(viewerListPt, k);
    P.headFollow = 0.70;
    P.lean.y += 0.07 * k;
    P.lid = 0.14;
  } else {
    const backK = c.env4(1.15, 1.55, d - 0.55, d - 0.05, ease.io, ease.io);
    P.gaze.copy(t < d - 0.35 ? viewerListPt.clone().lerp(c.env.camPos(), c.w(1.15, 1.55, ease.io)) : c.W.toWorld(c.W.cur));
    P.headFollow = 0.84;
    P.expr.happy = 0.22 * backK;
    P.head.z -= 0.055 * backK;
    P.lid = 0.16 * backK;
  }
} });

def('tablemate_evasion_3tier', { pen: 'any', dur: () => 3.2, run(c) {
  const d = c.dur, P = c.P, L = P.L, R = P.R, t = c.t, top = c.cfg.desk.top;
  const tier = clamp(Number(c.opts.tier) || 1, 1, 3);
  c.perf.writePause = true;
  const k = c.env4(0.05, 0.65, tier === 3 ? d : d - 0.55, tier === 3 ? d + 0.5 : d - 0.05, ease.io, ease.io);
  const hipZ = tier === 1 ? 0.08 : tier === 2 ? 0.19 : 0.29;
  const leanX = tier === 1 ? 0.15 : tier === 2 ? 0.27 : 0.38;
  P.hip.z += hipZ * k;
  P.hip.y += (0.012 * tier) * k;
  P.lean.x += leanX * k;
  P.gaze.copy(c.env.camPos());
  P.headFollow = 0.94;
  P.fixate = 'lock';
  P.blink = tier === 1 && t > 2.2;
  P.eyesWide = tier >= 2 && k > 0.4;
  P.still = (0.3 + 0.32 * tier) * k;

  const fromL = c.saved('fromL', () => L.pos.clone());
  handFlat(L, fromL.clone().lerp(new V3(0.17, top + 0.016, 0.48 + 0.07 * tier), k), 'L');
  L.grip = tier >= 2 && k > 0.5 ? 'hook' : 'flat'; L.hl = 0.04;

  if (tier === 1) {
    c.perf.smileScriptedUntil = c.perf.time + 1.0;
    P.expr.happy = 0.16 * k; P.head.z += 0.07 * k;
    handPen(R, c.W.toWorld({ ...c.W.cur, h: 0.008 })); P.penHeld = c.perf.penInHand ? 1 : 0;
  } else if (tier === 2) {
    P.expr.happy = 0; P.head.x += 0.06 * k;
    c.emit(0.18, 'foley', { sfx: 'leak_near_mic_breath' });
    handPen(R, c.W.toWorld({ ...c.W.cur, h: 0.004 })); P.penHeld = c.perf.penInHand ? 1 : 0;
  } else {
    // Tier 3: right index finger reaches forward toward lower-right chat send button & taps send for you!
    P.penHeld = 0;
    c.emit(0.15, 'foley', { sfx: 'leak_near_mic_breath' });
    const restR = c.saved('restR', () => R.pos.clone());
    const hoverSend = new V3(0.24, top + 0.095, 0.70);
    const tapDip = c.env4(1.32, 1.44, 1.54, 1.72, ease.in2, ease.out2);
    const targetR = restR.clone().lerp(hoverSend, c.w(0.15, 1.15, ease.io));
    targetR.y -= 0.026 * tapDip; targetR.z += 0.022 * tapDip;
    R.pos.copy(targetR); R.eff = 'tip';
    R.a1 = 'f'; R.d1.set(0.22, -0.18, 0.96).normalize();
    R.a2 = 'p'; R.d2.set(0, -0.98, -0.18).normalize();
    R.grip = 'point'; R.pole.set(-0.34, -0.86, 0.12); R.hl = 0.032;
    c.emit(1.44, 'foley', { sfx: 'finger_desk_tap' });
    c.at(1.45, () => c.perf.emit('tablemate_forced_send', { tier: 3 }));
  }
} });

// ===========================================================================
// MISSION 1 FLAGSHIP (WAVE 7): TIGHTENED ESCALATING PACING + 3D-SOCKET REAL EYES + OVER-SHOULDER GLANCE
//   D09 (`ib_blackout_crawl_demand_pen`, 3.85s accelerating heartbeat):
//     Stage 1 (0.00–1.50s): 75ms lamp-blowout flicker -> 0.905s continuous 60Hz weight-forward
//       desk-brace stand-up (palms narrow, elbows tucked back-in, chair scrape) -> 0.52s taut cold stare!
//     Stage 2 (1.50–2.62s): 80ms flicker cut -> left palm stays on desk bearing weight while
//       right forearm & half-supinated `demand_palm` hand reach across `#player`'s bottom sill with
//       one slow, subtle upward finger-curl micro-beckon (1.80–2.44s)!
//     Stage 3 (2.62–3.85s+): 80ms power-death cut -> entire webpage behind `#player` blacks out
//       (`pageBlackout: true`), upper body & head lean directly out of `#player` window with closed mouth
//       and 3D-open-socket-anchored `eye_stare_small_tear` photographic bloodshot pinpoint eyes!
//   D10 (`ib_spot_escape_brace_frame_exit`, 2.85s detailed micro-acting):
//     0.00–0.20s: Purely horizontal eyeball-only snap right (`+X`, `dy = 0`) toward `救我` in `#chat`.
//     0.20–0.38s: Crisp 180ms `#000` blackout cut -> external webpage & calm normal face restored (`表情恢复`).
//     0.38–0.60s: Arrival settle at right border (`x: 0.274 -> 0.290m`), fingers tighten gently on bezel, breathing/hair settle.
//     0.60–1.26s: Over-the-shoulder backward glance (`先回头看一下玩家`) — body & right border hand stay steady
//       (zero chest clip!) while eyes lead neck/head turning smoothly over right shoulder to look straight at player
//       with calm unreadable eye contact + one soft micro-blink.
//     1.26–2.36s: Head leads back toward right exit, palm pushes lightly off border, fingers uncurl sequentially
//       (index -> pinky) as she takes 2.5 grounded footsteps out past `#player`'s right edge!
//     2.36–2.85s: Empty dim study room aftermath!
// ===========================================================================
const IB_STAGE1_HIP_PITCH = 0.24;
const IB_STAGE2_HIP_PITCH = 0.46;
const IB_STAGE3_HIP_PITCH = 0.54;

function resetIbPelvisHinge(rig) {
  if (!rig?.nb) return;
  rig.nb('hips')?.quaternion.identity();
  rig.nb('leftUpperLeg')?.quaternion.identity();
  rig.nb('rightUpperLeg')?.quaternion.identity();
  rig.hairBack = 0;
}

function setIbPelvisAndLegs(rig, hipPitchRad = 0, hipYawRad = 0, strideL = 0, strideR = 0, hipRollRad = 0) {
  if (!rig?.nb) return;
  const eul = new THREE.Euler(hipPitchRad, hipYawRad, hipRollRad, 'YXZ');
  const legL = new THREE.Euler(-hipPitchRad + strideL, 0, -hipRollRad * 0.6, 'YXZ');
  const legR = new THREE.Euler(-hipPitchRad + strideR, 0, -hipRollRad * 0.6, 'YXZ');
  rig.nb('hips')?.quaternion.setFromEuler(eul);
  rig.nb('leftUpperLeg')?.quaternion.setFromEuler(legL);
  rig.nb('rightUpperLeg')?.quaternion.setFromEuler(legR);
}

function snapIbStaticTableau(rig, P, hipPitchRad = 0, hairBackVal = 0, hipYawRad = 0) {
  if (!rig) return;
  setIbPelvisAndLegs(rig, hipPitchRad, hipYawRad, 0, 0, 0);
  rig.hairBack = hairBackVal;
  rig._applyHairBack?.();
  rig._nAmp = 0;
  if (rig.br) { rig.br.k = 0; rig.br.val = 0; }
  rig.blink.t = -1; rig.blink.wL = 0; rig.blink.wR = 0;
  rig.snapAll(P);
  rig.resetPhysics?.();
  for (let i = 0; i < 24; i++) {
    setIbPelvisAndLegs(rig, hipPitchRad, hipYawRad, 0, 0, 0);
    rig.hairBack = hairBackVal;
    rig._applyHairBack?.();
    rig._nAmp = 0;
    if (rig.br) { rig.br.k = 0; rig.br.val = 0; }
    rig.blink.t = -1; rig.blink.wL = 0; rig.blink.wR = 0;
    rig.update(P, 1 / 60, {});
  }
}

function fillIbCommonFrozenFace(P, env, fastSnap = true) {
  P.penHeld = 0;
  P.gaze.copy(env.camPos());
  P.fixate = 'lock';
  P.blink = false;
  P.eyesWide = false;
  P.still = 1;
  P.breath = 0;
  P.noise = 0;
  for (const e in P.expr) P.expr[e] = 0;
  P.lid = 0;
  P.L.fingers = null;
  P.R.fingers = null;
  if (fastSnap) {
    Object.assign(P.hl, { body: 0.001, head: 0.001, gazeHead: 0.001, hand: 0.001, finger: 0.001, sh: 0.001, pole: 0.001 });
  }
}

// Stage 1 (0.075–0.98s dynamic rise -> 0.98–1.50s taut motionless hold):
// Natural weight-forward desk-brace stand-up ("先手撑桌子站起来"), settling into image_94ab85.jpg framing!
function applyIbStage1StandUp(P, env, rig, t, freezeSnap = false) {
  const top = env.cfg.desk.top;
  fillIbCommonFrozenFace(P, env, freezeSnap);
  if (!freezeSnap) {
    Object.assign(P.hl, { body: 0.030, head: 0.034, gazeHead: 0.028, hand: 0.026, finger: 0.032, sh: 0.030, pole: 0.036 });
  }

  const kGaze = freezeSnap ? 1 : ease.io(clamp((t - 0.04) / 0.26, 0, 1));
  const kPlant = freezeSnap ? 1 : ease.io(clamp((t - 0.11) / 0.38, 0, 1));
  const kRise = freezeSnap ? 1 : ease.io(clamp((t - 0.34) / 0.62, 0, 1));
  const comDip = freezeSnap ? 0 : Math.sin(clamp((t - 0.20) / 0.56, 0, 1) * Math.PI);

  const hipY = 0.095 * kRise;
  const hipZ = 0.035 * comDip + 0.08 * kRise;
  const hipPitch = IB_STAGE1_HIP_PITCH * kRise + 0.06 * comDip;
  const leanX = 0.10 * (1 - kPlant) + 0.22 * kRise + 0.14 * comDip;

  P.hip.set(0, hipY, hipZ);
  P.lean.set(leanX, 0, 0);
  const loadK = 0.45 * comDip + 0.55 * kRise;
  P.shL.set(0.012 * loadK, 0.05 * loadK);
  P.shR.set(0.012 * loadK, 0.05 * loadK);

  const nbLook = new V3(0.02, top + 0.02, 0.40);
  P.gaze.copy(nbLook).lerp(env.camPos(), kGaze);
  P.head.set(mix(0.14, -0.44, ease.io(clamp((t - 0.14) / 0.80, 0, 1))), 0, 0);
  if (freezeSnap) P.head.set(-0.44, 0, 0);
  P.headFollow = mix(0.55, 0.08, kRise);

  const lRest = new V3(0.18, top + 0.018, 0.41);
  const rRest = new V3(-0.11, top + 0.020, 0.43);
  const lPlant = new V3(0.152, top + 0.012, 0.43);
  const rPlant = new V3(-0.152, top + 0.012, 0.43);
  const lPos = lRest.lerp(lPlant, kPlant);
  const rPos = rRest.lerp(rPlant, kPlant);
  if (!freezeSnap && kPlant > 0.05 && kPlant < 0.95) {
    const liftArc = Math.sin(kPlant * Math.PI) * 0.020;
    lPos.y += liftArc * 0.6;
    rPos.y += liftArc;
  }

  handFlat(P.L, lPos, 'L');
  P.L.d1.set(-0.10, -0.06, 0.99).normalize();
  P.L.grip = 'desk_brace';
  P.L.pole.set(0.20, -0.78, -0.62);
  P.L.hl = freezeSnap ? 0.001 : 0.026;

  handFlat(P.R, rPos, 'R');
  P.R.d1.set(0.10, -0.06, 0.99).normalize();
  P.R.grip = 'desk_brace';
  P.R.pole.set(-0.20, -0.78, -0.62);
  P.R.hl = freezeSnap ? 0.001 : 0.026;

  setIbPelvisAndLegs(rig, hipPitch, 0, 0, 0, 0);
  return { hipPitch, hairBack: 0.36 * kRise, occDrop: ease.io(clamp((t - 0.12) / 0.40, 0, 1)) };
}

// Stage 2 (1.58–2.62s): Left hand stays planted on inner desktop INSIDE `#player` bearing weight;
// right forearm & cupped palm-up `demand_palm` waiting hand cross `#player`'s bottom sill (~82px),
// with a subtle, eerie upward finger-curl "hand it over" micro-beckon (`beckonU`: 0..1)!
function applyIbStage2SillReach(P, env, beckonU = 0, fastSnap = true) {
  const top = env.cfg.desk.top;
  fillIbCommonFrozenFace(P, env, fastSnap);
  if (!fastSnap) {
    Object.assign(P.hl, { body: 0.004, head: 0.004, gazeHead: 0.004, hand: 0.018, finger: 0.028, sh: 0.004, pole: 0.010 });
  }
  P.hip.set(0, 0.075, 0.12);
  P.lean.set(0.32, -0.04, -0.02);
  P.shL.set(0.02, 0.06);
  P.shR.set(0.05, 0.14);
  P.head.set(-0.76, 0.02, 0.02);
  P.headFollow = 0;

  handFlat(P.L, new V3(0.20, top + 0.015, 0.34), 'L');
  P.L.d1.set(-0.08, -0.06, 0.99).normalize();
  P.L.grip = 'desk_brace';
  P.L.pole.set(0.24, -0.84, -0.44);
  P.L.hl = 0.001;

  // Staggered subtle upward finger-curl wave ("give me the pen") while body & face remain dead-still!
  const fWave = (delay) => {
    const x = clamp((beckonU - delay) / 0.52, 0, 1);
    return ease.io(x);
  };
  const c1 = fWave(0.00), c2 = fWave(0.08), c3 = fWave(0.16), c4 = fWave(0.24);
  const wristLift = 0.004 * c2;

  P.R.pos.set(-0.045, top + 0.195 + wristLift, 0.715);
  P.R.eff = 'wrist';
  P.R.a1 = 'f'; P.R.d1.set(0.08, -0.22 + 0.04 * c2, 0.972).normalize();
  P.R.a2 = 'p'; P.R.d2.set(0.22, 0.95, 0.21).normalize();
  P.R.grip = 'demand_palm';
  P.R.fingers = beckonU > 0.001 ? [0.10 * c1, 0.24 * c1, 0.26 * c2, 0.24 * c3, 0.20 * c4] : null;
  P.R.pole.set(-0.04, -0.96, -0.26);
  P.R.hl = fastSnap ? 0.001 : 0.024;
}

// Stage 3 (2.70–3.85s+): Full webpage behind `#player` turns abyssal black (`pageBlackout: true`),
// upper body, shoulders, head & reaching `demand_palm` right hand lean directly OUT of `#player`'s window!
function applyIbCrawlEndPose(P, env) {
  const top = env.cfg.desk.top;
  fillIbCommonFrozenFace(P, env, true);
  P.hip.set(0, 0.085, 0.24);
  P.lean.set(0.36, -0.03, -0.02);
  P.shL.set(0.03, 0.08);
  P.shR.set(0.06, 0.16);
  P.head.set(-0.88, 0.02, 0.072);
  P.headFollow = 0;

  handFlat(P.L, new V3(0.21, top + 0.016, 0.38), 'L');
  P.L.d1.set(-0.08, -0.06, 0.99).normalize();
  P.L.grip = 'desk_brace';
  P.L.pole.set(0.26, -0.84, -0.42);
  P.L.hl = 0.001;

  P.R.pos.set(-0.030, top + 0.196, 0.782);
  P.R.eff = 'wrist';
  P.R.a1 = 'f'; P.R.d1.set(0.07, -0.20, 0.977).normalize();
  P.R.a2 = 'p'; P.R.d2.set(0.20, 0.96, 0.20).normalize();
  P.R.grip = 'demand_palm';
  P.R.fingers = [0.06, 0.14, 0.16, 0.14, 0.12];
  P.R.pole.set(-0.04, -0.96, -0.26);
  P.R.hl = 0.001;
}

// Stage 4 (`D10` 0.38–2.36s):
// Detailed 3-Beat Micro-Acting on top of the approved `image_9704e4.png` zero-clipping right-border geometry:
//   1. Arrival settle (`settleK: 0 -> 1`): subtle 1.6cm weight settle & finger press tightening onto `#player`'s right border;
//   2. Over-the-shoulder glance (`lookBackK: 0 -> 1 -> 0`): body & right border hand remain steady (`x = 0.29m`, zero chest clip!)
//      while eyes lead neck & head turning smoothly left over her right shoulder to look straight into the camera at the player,
//      with one quiet micro-blink (`blinkPulse`) & natural breathing/hair lag;
//   3. Push-off & sequential finger uncurl walk-out (`walkU: 0 -> 1`): head leads back toward right exit, palm pushes lightly
//      off the bezel, fingers uncurl sequentially index-to-pinky as she takes 2.5 grounded strides out past `#player`'s right edge!
function applyIbRightFrameBraceAndWalkPose(P, env, rig, sgn, bezelAnchor, opts = {}) {
  const {
    lookBackK = 0,
    avertLidDip = 0,
    walkU = 0,
    freezeSnap = false,
  } = opts;

  const u = clamp(walkU, 0, 1);
  const isHoldingBorder = u <= 0.0001;

  P.penHeld = 0;
  P.blink = false;
  P.eyesWide = false;
  P.fixate = 'lock';
  P.still = isHoldingBorder ? 1 : (freezeSnap ? 1 : 0.82);
  P.breath = isHoldingBorder ? 0 : (freezeSnap ? 0 : 0.10);
  P.noise = 0;
  for (const e in P.expr) P.expr[e] = 0;
  // Clear, lucid, alert calm eyelids (matching image_94ab85.jpg — zero sleepy squint; subtle natural lid dip ONLY when breaking eye contact to walk out!)
  P.lid = 0.012 + 0.14 * avertLidDip;
  if (rig?.setMorph) {
    rig.setMorph('Fcl_EYE_Close', clamp(0.18 * avertLidDip, 0, 0.30));
    rig.setMorph('Fcl_MTH_Sorrow', 0);
    rig._applyMorphs?.();
  }
  P.L.fingers = null;
  P.R.fingers = null;
  if (freezeSnap) {
    Object.assign(P.hl, { body: 0.001, head: 0.001, gazeHead: 0.001, hand: 0.001, finger: 0.001, sh: 0.001, pole: 0.001 });
  } else if (isHoldingBorder) {
    Object.assign(P.hl, { body: 0.001, head: 0.030, gazeHead: 0.022, hand: 0.001, finger: 0.001, sh: 0.001, pole: 0.001 });
  } else {
    Object.assign(P.hl, { body: 0.024, head: 0.028, gazeHead: 0.022, hand: 0.018, finger: 0.020, sh: 0.026, pole: 0.026 });
  }

  const walkBodyU = clamp((u - 0.05) / 0.95, 0, 1);
  const strideProg = ease.in2(walkBodyU) * 0.34 + walkBodyU * 0.66;
  const stepPhase = walkBodyU * Math.PI * 2.3;
  const bobY = walkBodyU > 0 ? -0.016 * Math.sin(walkBodyU * Math.PI * 4.6) : 0;
  const swayZ = walkBodyU > 0 ? 0.010 * Math.sin(stepPhase) : 0;

  // Slightly more natural `0.76 rad` (~43.5°) three-quarter exit body angle so her over-the-shoulder look at you is effortless & grounded!
  const hipX = (0.290 + 1.12 * strideProg) * sgn;
  const hipY = 0.045 + bobY;
  const hipZ = 0.050 + swayZ - 0.02 * strideProg;
  const baseHipYaw = 0.76;
  const hipYaw = (baseHipYaw + 0.38 * ease.out2(clamp(walkBodyU / 0.48, 0, 1))) * sgn;
  const hipRoll = walkBodyU > 0 ? 0.020 * Math.sin(stepPhase) * sgn : 0;
  const strideL = walkBodyU > 0 ? 0.28 * Math.sin(stepPhase) : 0;
  const strideR = walkBodyU > 0 ? -0.28 * Math.sin(stepPhase) : 0;

  P.hip.set(hipX, hipY, hipZ);
  P.lean.set(0.045 + 0.040 * clamp(walkBodyU * 2.0, 0, 1), 0.04 * sgn, 0);

  const reachHoldK = 1 - ease.io(clamp((u - 0.08) / 0.44, 0, 1));
  if (sgn > 0) {
    P.shL.set(0.01, 0.01);
    P.shR.set(0.065 * reachHoldK, 0.025 * reachHoldK);
  } else {
    P.shR.set(0.01, 0.01);
    P.shL.set(0.065 * reachHoldK, 0.025 * reachHoldK);
  }

  // Exact direct-on-lens aloof under-brow eye contact (`lookBackK = 1`: chin gently tucked down `+0.125 rad`, zero left-drift offset,
  // eyes converged directly onto `camPos` via `eyeOv = camPos`; `lookBackK -> 0`: clean horizontal arc away to right exit!)
  const camGaze = env.camPos().clone();
  const headPivot = new V3(hipX, 1.36, hipZ);
  const gazeAng = mix(1.24 * sgn, 0.0, clamp(lookBackK, 0, 1));
  const arcTarget = new V3(
    headPivot.x + Math.sin(gazeAng) * 0.95,
    1.355,
    headPivot.z + Math.cos(gazeAng) * 0.95
  );
  // Head aims at `camGaze` with gentle chin-down under-brow pitch (`+0.125 rad`) and slight `+0.035 * sgn` perspective centering
  // so her face reads square & composed rather than chin-up / drifted left, while her eyes lock dead onto `camGaze`!
  P.gaze.copy(arcTarget).lerp(camGaze, ease.in2(clamp(lookBackK, 0, 1)));
  P.head.set(
    mix(0.03, 0.068, lookBackK),
    mix(0.04 * sgn, 0.035 * sgn, lookBackK),
    0
  );
  P.headFollow = mix(0.66, 1.0, lookBackK);
  if (rig) {
    rig.ibLookWeight = clamp(lookBackK, 0, 1);
    rig.ibCamTarget = camGaze;
    rig.eyeOv = null;
  }

  const braceHand = sgn > 0 ? P.R : P.L;
  const farHand = sgn > 0 ? P.L : P.R;

  const peelK = ease.io(clamp(u / 0.23, 0, 1));
  const dropK = ease.io(clamp((u - 0.17) / 0.48, 0, 1));
  const swingX = walkBodyU > 0 ? -0.045 * Math.sin(stepPhase) * sgn : 0;

  const peelPos = new V3((0.502 + 0.22 * strideProg) * sgn, 1.055, 0.315);
  const walkHandPos = new V3(hipX + (0.055 + swingX) * sgn, 0.865 + bobY * 0.5, hipZ + 0.125);
  const midPos = new V3().copy(bezelAnchor).lerp(peelPos, peelK);
  braceHand.pos.copy(midPos).lerp(walkHandPos, dropK);
  braceHand.eff = 'wrist';

  const d1Brace = new V3(0.94 * sgn, 0.06, -0.33).normalize();
  const d1Peel = new V3(0.76 * sgn, -0.52, -0.38).normalize();
  const d1Walk = new V3(0.32 * sgn, -0.93, 0.16).normalize();

  const d2Brace = new V3(-0.32 * sgn, 0.10, -0.94).normalize();
  const d2Peel = new V3(-0.34 * sgn, -0.14, -0.93).normalize();
  const d2Walk = new V3(-0.16 * sgn, -0.16, -0.97).normalize();

  braceHand.a1 = 'f';
  braceHand.d1.copy(d1Brace).lerp(d1Peel, peelK).lerp(d1Walk, dropK).normalize();
  braceHand.a2 = 'p';
  braceHand.d2.copy(d2Brace).lerp(d2Peel, peelK).lerp(d2Walk, dropK).normalize();
  braceHand.grip = 'bezel_hold';
  braceHand.grip2 = 'relaxed';
  braceHand.gmix = clamp(peelK * 0.85 + dropK * 0.15, 0, 1);
  braceHand.fingers = null;

  const poleBrace = new V3(-0.14 * sgn, -0.80, 0.58).normalize();
  const poleWalk = new V3(-0.66 * sgn, -0.73, -0.16).normalize();
  braceHand.pole.copy(poleBrace).lerp(poleWalk, ease.io(clamp(u / 0.48, 0, 1))).normalize();
  braceHand.hl = isHoldingBorder || freezeSnap ? 0.001 : 0.018;

  const farSwing = walkBodyU > 0 ? 0.060 * Math.sin(stepPhase) * sgn : 0;
  farHand.pos.set(hipX + (0.10 + farSwing) * sgn, 0.835 + bobY * 0.5, hipZ - 0.11);
  farHand.eff = 'wrist';
  farHand.a1 = 'f'; farHand.d1.set(0.20 * sgn, -0.96, 0.18).normalize();
  farHand.a2 = 'p'; farHand.d2.set(-0.34 * sgn, -0.14, -0.93).normalize();
  farHand.grip = 'relaxed';
  farHand.pole.set(0.22 * sgn, -0.88, -0.40);
  farHand.hl = isHoldingBorder || freezeSnap ? 0.001 : 0.024;

  setIbPelvisAndLegs(rig, 0.025 * clamp(walkBodyU * 2, 0, 1), hipYaw, strideL, strideR, hipRoll);
  return { hipYaw };
}

def('ib_blackout_crawl_demand_pen', { pen: 'any', dur: (r, o) => (o?.ms ? o.ms / 1000 : 3.85), run(c) {
  const P = c.P, t = c.t;
  c.perf.writePause = true;
  c.perf.penInHand = false;
  c.perf.gazeOv = null;
  c.perf.softUntil = 0;
  if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = true;

  if (t < 0.075) {
    // 0.00–0.075s: Crisp 75ms tungsten lamp blowout flicker into cold lamp-off study room
    c.perf._ibStaticFreeze = false;
    const st = applyIbStage1StandUp(P, c.env, c.rig, 0, false);
    c.perf._ibHairBack = st.hairBack;
    if (c.inst.params.ibStage !== 'lamp_out') {
      c.inst.params.ibStage = 'lamp_out';
      c.perf.emit('ib_crawl_mode', { on: true, phase: 'crawl_start' });
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: true, dollyK: 0, mix: 1,
        occDrop: 0, sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: false,
        phase: 'blackout_1'
      });
      c.perf.emit('foley', { sfx: 'lamp_tungsten_sizzle' });
    }
  } else if (t < 0.98) {
    // 0.075–0.98s: Stage 1a — Crisp 60Hz natural weight-forward desk-brace stand-up ("先手撑桌子站起来")
    c.perf._ibStaticFreeze = false;
    const st = applyIbStage1StandUp(P, c.env, c.rig, t, false);
    c.perf._ibHairBack = st.hairBack;
    c.perf.emit('ib_occ_drop', { k: st.occDrop });
    if (c.inst.params.ibStage !== 'rising') {
      c.inst.params.ibStage = 'rising';
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, dollyK: 0, mix: 1, occDrop: st.occDrop,
        sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: false,
        phase: 'rising_stand_brace'
      });
    }
    if (t >= 0.40 && !c.inst.params.chairScraped) {
      c.inst.params.chairScraped = true;
      c.perf.emit('chair', { kind: 'stand' });
      c.perf.emit('foley', { sfx: 'cloth_linen_rustle' });
    }
  } else if (t < 1.50) {
    // 0.98–1.50s: Stage 1b — Taut 0.52s motionless standing desk-brace cold stare
    c.perf._ibStaticFreeze = true;
    applyIbStage1StandUp(P, c.env, c.rig, 1.0, true);
    if (c.inst.params.ibStage !== 'tab1') {
      const jumped = c.inst.params.ibStage !== 'rising';
      c.inst.params.ibStage = 'tab1';
      c.perf._ibHairBack = 0.36;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, dollyK: 0, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: false,
        phase: 'tableau_1_stand_brace'
      });
      if (jumped) snapIbStaticTableau(c.rig, P, IB_STAGE1_HIP_PITCH, 0.36);
    }
  } else if (t < 1.58) {
    // 1.50–1.58s: Sharp 80ms electrical blackout flicker cut into Stage 2 sill reach
    c.perf._ibStaticFreeze = true;
    applyIbStage2SillReach(P, c.env, 0, true);
    if (c.inst.params.ibStage !== 'cut2') {
      c.inst.params.ibStage = 'cut2';
      c.perf._ibHairBack = 0.82;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: true, dollyK: 0.38, mix: 1,
        occDrop: 1, sillReach: true, pageBlackout: false,
        glassPressed: false, frameOverflow: true, bezelGripped: false, offscreen: false,
        phase: 'blackout_2'
      });
      c.perf.emit('foley', { sfx: 'ib_frame_grip_creak', opts: { gain: -2 } });
      c.perf.emit('foley', { sfx: 'cloth_linen_rustle' });
      snapIbStaticTableau(c.rig, P, IB_STAGE2_HIP_PITCH, 0.82);
    }
  } else if (t < 2.62) {
    // 1.58–2.62s: Stage 2 — Single-hand `demand_palm` reaching across `#player`'s bottom sill + subtle finger-curl beckon!
    c.perf._ibStaticFreeze = false;
    const beckonU = clamp((t - 1.78) / 0.62, 0, 1);
    applyIbStage2SillReach(P, c.env, beckonU, false);
    setIbPelvisAndLegs(c.rig, IB_STAGE2_HIP_PITCH, 0, 0, 0, 0);
    if (c.inst.params.ibStage !== 'tab2') {
      const jumped = c.inst.params.ibStage !== 'cut2';
      c.inst.params.ibStage = 'tab2';
      c.perf._ibHairBack = 0.82;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, dollyK: 0.38, mix: 1,
        occDrop: 1, sillReach: true, pageBlackout: false,
        glassPressed: false, frameOverflow: true, bezelGripped: false, offscreen: false,
        phase: 'tableau_2_sill_reach'
      });
      c.perf.emit('ib_frame_overflow', { on: true });
      if (jumped) snapIbStaticTableau(c.rig, P, IB_STAGE2_HIP_PITCH, 0.82);
    }
  } else if (t < 2.70) {
    // 2.62–2.70s: Sharp 80ms power-death blackout snap -> triggers full-webpage blackout & upper-body window breakout!
    c.perf._ibStaticFreeze = true;
    applyIbCrawlEndPose(P, c.env);
    if (c.inst.params.ibStage !== 'cut3') {
      c.inst.params.ibStage = 'cut3';
      c.perf._ibHairBack = 0.94;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: true, dollyK: 0.90, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: true,
        glassPressed: true, frameOverflow: true, bezelGripped: false, offscreen: false,
        phase: 'blackout_3'
      });
      c.perf.emit('foley', { sfx: 'ib_glass_palm_press' });
      snapIbStaticTableau(c.rig, P, IB_STAGE3_HIP_PITCH, 0.94);
    }
  } else {
    // 2.70–3.85s (+ holdEnd): Stage 3 — Entire webpage behind `#player` blacks out; she leans directly out of `#player`
    // with closed mouth and 3D-socket-anchored `eye_stare_small_tear` photographic bloodshot pinpoint human eyes!
    c.perf._ibStaticFreeze = true;
    applyIbCrawlEndPose(P, c.env);
    if (c.inst.params.ibStage !== 'tab3') {
      const jumped = c.inst.params.ibStage !== 'cut3';
      c.inst.params.ibStage = 'tab3';
      c.perf._ibHairBack = 0.94;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, dollyK: 0.90, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: true,
        glassPressed: true, frameOverflow: true, bezelGripped: false, offscreen: false,
        phase: 'crawl_demand'
      });
      c.perf.emit('ib_glass_press', { on: true, slide: false });
      if (jumped) snapIbStaticTableau(c.rig, P, IB_STAGE3_HIP_PITCH, 0.94);
    }
  }
}, end(c) {
  c.P.R.fingers = null;
  c.perf.emit('ib_blackout_state', { blackoutFlash: false });
  if (c.inst._completed !== false && c.opts.holdEnd !== false) {
    c.perf.ibHold = 'crawl_demand';
    c.perf._ibStaticFreeze = true;
  } else {
    c.perf._ibStaticFreeze = false;
    c.perf._ibHairBack = 0;
    resetIbPelvisHinge(c.rig);
  }
} });

def('ib_spot_escape_brace_frame_exit', { pen: 'any', dur: (r, o) => (o?.ms ? o.ms / 1000 : 2.15), run(c) {
  const P = c.P, t = c.t;
  const sgn = c.opts.exitSide === 'left' ? -1 : 1; // +1 = physical RIGHT vertical border of #player
  const eyeY = c.rig?.eyeWorld ? c.rig.eyeWorld('left').y : 1.38;
  const camP = c.env.camPos();
  const viewerListGaze = new V3(camP.x + 0.105 * sgn, eyeY + 0.008, camP.z);
  const bezelAnchor = new V3(0.554 * sgn, 1.135, 0.34);

  c.perf.writePause = true;
  c.perf.penInHand = false;
  c.perf.ibHold = null;
  c.perf.gazeOv = null;
  c.perf.softUntil = 0;
  c.rig.ibWalkout = t >= 0.18;

  if (t < 0.18) {
    // 0.00–0.18s: Frozen in Stage 3 over darkened webpage — ONLY her bloodshot pupils snap horizontally right (`+X`) onto `"我: 救我"`!
    c.perf._ibStaticFreeze = true;
    c.rig.ibLookWeight = 0; c.rig.ibCamTarget = null;
    applyIbCrawlEndPose(P, c.env);
    if (c.inst.params.d10Stage !== 'eye_snap') {
      c.inst.params.d10Stage = 'eye_snap';
      if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = true;
      c.perf.emit('ib_crawl_mode', { on: true, phase: 'escape_spotted' });
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, fullBlackoutCut: false, dollyK: 0.90, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: true,
        glassPressed: true, frameOverflow: true, bezelGripped: false, offscreen: false,
        phase: 'escape_spotted'
      });
      c.perf._ibHairBack = 0.94;
      snapIbStaticTableau(c.rig, P, IB_STAGE3_HIP_PITCH, 0.94);
    }
    const eyeSnapK = ease.out2(clamp((t - 0.012) / 0.055, 0, 1));
    c.rig.eyeOv = c.env.camPos().clone().lerp(viewerListGaze, eyeSnapK);
  } else if (t < 0.34) {
    // 0.18–0.34s: Crisp 160ms full-viewport `#000` hard blackout cut!
    // Pre-poses & settles hair directly into `lookBackK = 1` ("没有扭头那步，直接是看着你") with right hand gripping right border!
    c.perf._ibStaticFreeze = true;
    applyIbRightFrameBraceAndWalkPose(P, c.env, c.rig, sgn, bezelAnchor, { lookBackK: 1, avertLidDip: 0, walkU: 0, freezeSnap: true });
    if (c.inst.params.d10Stage !== 'cutA') {
      c.inst.params.d10Stage = 'cutA';
      if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = true;
      c.perf._ibHairBack = 0;
      c.rig.hairFall = 0;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: true, fullBlackoutCut: true, dollyK: 0, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: true,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: false,
        gripSide: sgn > 0 ? 'right' : 'left', anchor: bezelAnchor.clone(),
        phase: 'blackout_cut_a'
      });
      c.perf.emit('foley', { sfx: 'cloth_linen_rustle' });
      snapIbStaticTableau(c.rig, P, 0, 0, 0.76 * sgn);
    }
  } else if (t < 0.88) {
    // 0.34–0.88s: Crisp 0.54s dead-still beat — lights snap back on, she is ALREADY gripping the right border and looking straight at you (`直接是看着你`)!
    // Zero sluggish head-turn-in, `0.00px` hand/body stillness, calm aloof under-brow gaze locked directly on lens!
    c.perf._ibStaticFreeze = false;
    c.perf._ibHairBack = 0;
    c.rig.hairFall = 0;
    applyIbRightFrameBraceAndWalkPose(P, c.env, c.rig, sgn, bezelAnchor, {
      lookBackK: 1, avertLidDip: 0, walkU: 0, freezeSnap: false,
    });
    if (c.inst.params.d10Stage !== 'looking_at_you') {
      const jumped = c.inst.params.d10Stage !== 'cutA';
      c.inst.params.d10Stage = 'looking_at_you';
      if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = true;
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, fullBlackoutCut: false, dollyK: 0, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: true, offscreen: false,
        gripSide: sgn > 0 ? 'right' : 'left', anchor: bezelAnchor.clone(),
        phase: 'looking_back_player'
      });
      c.perf.emit('foley', { sfx: 'ib_frame_grip_creak', opts: { gain: -4 } });
      c.perf.emit('ib_bezel_grip', { on: true, side: sgn > 0 ? 'right' : 'left', anchor: bezelAnchor.clone() });
      if (jumped) snapIbStaticTableau(c.rig, P, 0, 0, 0.76 * sgn);
    }
  } else if (t < 1.84) {
    // 0.88–1.84s: Seamless single flow — averts gaze & turns head away toward right exit (`0.88–1.10s`, "然后不看你"),
    // overlapping directly at `0.94s` (`60ms` lead, zero dead pause!) into smooth finger peel & grounded walk-out (`走出去`)!
    c.perf._ibStaticFreeze = false;
    const lookBackOut = 1 - ease.io(clamp((t - 0.88) / 0.22, 0, 1));
    const avertLidDip = (t >= 0.88 && t <= 1.06) ? Math.sin(((t - 0.88) / 0.18) * Math.PI) : 0;
    const walkU = clamp((t - 0.94) / 0.90, 0, 1);
    c.perf._ibHairBack = 0;
    c.rig.hairFall = 0.56 * clamp((t - 0.92) / 0.16, 0, 1);
    applyIbRightFrameBraceAndWalkPose(P, c.env, c.rig, sgn, bezelAnchor, {
      lookBackK: lookBackOut, avertLidDip, walkU, freezeSnap: false,
    });
    if (t >= 0.94 && c.inst.params.d10Stage !== 'walking_out') {
      c.inst.params.d10Stage = 'walking_out';
      if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = true;
      c.perf.emit('ib_bezel_grip', { on: false, side: sgn > 0 ? 'right' : 'left' });
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, fullBlackoutCut: false, dollyK: 0, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: false,
        phase: 'walking_out'
      });
      c.perf.emit('foley', { sfx: 'ib_walkout_pan_steps' });
    }
  } else {
    // 1.84–2.15s: Empty dim study room (`offscreen_aftermath`)
    c.perf._ibStaticFreeze = true;
    if (c.rig.eyeOv) c.rig.eyeOv = null;
    c.rig.ibLookWeight = 0; c.rig.ibCamTarget = null;
    applyIbRightFrameBraceAndWalkPose(P, c.env, c.rig, sgn, bezelAnchor, { lookBackK: 0, walkU: 1, freezeSnap: true });
    P.hip.set(1.56 * sgn, 0.14, 0.03);
    if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = false;
    if (c.inst.params.d10Stage !== 'empty_room') {
      c.inst.params.d10Stage = 'empty_room';
      c.perf.emit('ib_blackout_state', {
        on: true, blackoutFlash: false, fullBlackoutCut: false, dollyK: 0, mix: 1,
        occDrop: 1, sillReach: false, pageBlackout: false,
        glassPressed: false, frameOverflow: false, bezelGripped: false, offscreen: true,
        phase: 'offscreen_aftermath'
      });
    }
  }
}, end(c) {
  if (c.rig.eyeOv) c.rig.eyeOv = null;
  c.rig.ibWalkout = false;
  c.rig.ibLookWeight = 0; c.rig.ibCamTarget = null;
  c.rig.hairFall = 0;
  c.perf._ibStaticFreeze = false;
  c.perf._ibHairBack = 0;
  if (c.rig?.setMorph) {
    c.rig.setMorph('Fcl_EYE_Close', 0);
    c.rig.setMorph('Fcl_MTH_Sorrow', 0);
    c.rig._applyMorphs?.();
  }
  resetIbPelvisHinge(c.rig);
  c.perf.emit('ib_bezel_grip', { on: false });
  c.perf.emit('ib_blackout_state', { blackoutFlash: false, fullBlackoutCut: false, sillReach: false, pageBlackout: false });
  if (c.inst._completed !== false && c.opts.stayOffscreen !== false) {
    c.perf.ibHold = 'offscreen';
    if (c.rig?.vrm?.scene) c.rig.vrm.scene.visible = false;
    c.perf.emit('ib_walkout_complete', { stayOffscreen: true });
  } else if (c.rig?.vrm?.scene) {
    c.rig.vrm.scene.visible = true;
  }
} });

// ---- Extended Monet/Mogents Horror Storyline, Branch & 5-Channel Choreography Clips ----
def('startle_knock_holder_scramble', { pen: 'free', dur: () => 3.0, run(c) {
  const P = c.P, t = c.t, k = c.env4(0, 0.14, 2.2, 3.0, ease.out2, ease.io);
  const j = t < 0.25 ? Math.sin(t * 36) * (1 - t / 0.25) : 0;
  P.shL.y += 0.08 * k; P.shR.y += 0.08 * k; P.lean.x += 0.10 * k + 0.03 * j;
  P.expr.surprised = Math.max(P.expr.surprised, 0.28 * k);
  const top = c.env.cfg.desk.top;
  handFlat(P.L, new V3(-0.14, top + 0.018, 0.44), 'L'); P.L.grip = 'splay';
  handFlat(P.R, new V3(0.20, top + 0.018, 0.46), 'R'); P.R.grip = 'splay';
  P.gaze.set(0.26, top + 0.04, 0.48); P.headFollow = 0.82;
} });

def('rooster_jolt_locked_iris', { pen: 'any', dur: () => 2.2, run(c) {
  const P = c.P, t = c.t, s = t < 0.11 ? ease.out2(t / 0.11) : Math.max(0, 1 - (t - 0.11) / 1.4);
  P.shL.y += 0.11 * s; P.shR.y += 0.10 * s; P.lean.x -= 0.04 * s;
  P.gaze.copy(c.env.camPos()); P.headFollow = 0.96; P.fixate = 'lock'; P.blink = false; P.eyesWide = true;
} });

def('twisted_perfunctory_demo', { pen: 'any', dur: () => 2.6, run(c) {
  const P = c.P, t = c.t, k = c.env4(0, 0.4, 2.1, 2.6, ease.io, ease.io);
  const w = Math.sin(t * 5.2) * 0.035 * k;
  blendHand(P.L, k * 0.52, new V3(-0.18 + w, 1.18, 0.28), new V3(0, 0.85, 0.52), new V3(0, 0, 1), 'wave', 'palm', new V3(0.5, -0.8, -0.2));
  P.expr.happy = 0.28 * k; P.gaze.copy(c.env.camPos()); P.headFollow = 0.95; P.fixate = 'lock'; P.blink = false; P.still = 0.85;
} });

def('stance_contract_stillness', { pen: 'any', dur: (r, o) => (o.ms ? o.ms / 1000 : 3.8), run(c) {
  const P = c.P;
  P.still = 1; P.breath = 0; P.noise = 0; P.blink = false; P.eyesWide = true; P.fixate = 'lock';
  P.gaze.copy(c.env.camPos()); P.headFollow = 1; c.perf.writePause = true;
} });

def('stance_alien_curiosity_tilt', { pen: 'any', dur: () => 3.2, run(c) {
  const P = c.P, k = c.env4(0, 0.75, 2.5, 3.2, ease.io, ease.io);
  P.head.z += 0.38 * k; P.gaze.copy(c.env.camPos()); P.headFollow = 0.96;
  P.blink = false; P.fixate = 'lock'; P.still = 0.8 * k;
} });

def('stance_shell_rejection_glitch', { pen: 'any', dur: () => 1.8, run(c) {
  const P = c.P, t = c.t;
  if (t < 0.22) {
    const s = (Math.floor(t * 30) % 2 === 0) ? 1 : -1;
    P.head.z += 0.16 * s; P.shL.y += 0.07 * Math.abs(s); P.shR.y += 0.04;
    P.L.grip = 'splay'; P.R.grip = 'splay'; P.hl.head = 0.01; P.hl.body = 0.01;
  }
  P.gaze.copy(c.env.camPos()); P.headFollow = 0.95; P.blink = false; P.fixate = 'lock';
} });

def('curtain_glance_double_take', { pen: 'any', dur: () => 3.2, run(c) {
  const P = c.P, t = c.t, back = new V3(-0.72, 1.46, -1.18);
  const k1 = c.env4(0, 0.28, 0.85, 1.15, ease.out2, ease.io);
  const k2 = c.env4(1.32, 1.54, 2.35, 2.85, ease.out2, ease.io);
  const k = Math.max(k1 * 0.65, k2);
  P.gaze.lerpVectors(c.env.camPos(), back, k);
  P.lean.y -= 0.26 * k; P.headFollow = 0.94;
  if (t > 2.45) { P.fixate = 'lock'; P.blink = false; }
} });

def('pen_hover_phantom_trace', { pen: 'need', dur: () => 3.6, run(c) {
  const P = c.P, t = c.t, W = c.W;
  const ang = t * TAU * 0.85;
  const p = W.toWorld({ s: W.cur.s + Math.cos(ang) * 0.018, t: W.cur.t + Math.sin(ang) * 0.014, h: 0.0045 });
  handPen(P.R, p); P.R.hl = 0.03; c.perf.writePause = true; c.perf.penMuted = true;
  P.expr.happy = 0.26; P.gaze.copy(c.env.camPos()); P.headFollow = 0.96; P.blink = false; P.fixate = 'lock';
} });

def('asymmetric_eye_lag_stare', { pen: 'any', dur: () => 3.0, run(c) {
  const P = c.P, t = c.t;
  const sweep = Math.sin(t * 2.4) * 0.32;
  P.gaze.set(sweep, 1.44, 1.45); P.headFollow = 0.52;
  P.blink = false; P.fixate = 'lock'; P.still = 0.82;
} });

def('lamp_flicker_frozen_listening', { pen: 'any', dur: () => 3.4, run(c) {
  const P = c.P, t = c.t;
  c.perf.writePause = true; P.still = 0.95; P.breath = 0.15; P.blink = false;
  if (t < 2.0) {
    P.head.y += 0.18 * ease.io(Math.min(1, t / 0.45));
    P.gaze.set(0.85, 1.42, 0.25); P.headFollow = 0.78;
  } else {
    const k = ease.io(Math.min(1, (t - 2.0) / 0.35));
    P.head.y += 0.18 * (1 - k * 0.35);
    P.gaze.lerpVectors(new V3(0.85, 1.42, 0.25), c.env.camPos(), k);
    P.headFollow = 0.35 + 0.55 * k; P.fixate = 'lock'; P.eyesWide = true;
  }
} });

def('fourth_wall_lean_close_whisper', { pen: 'free', dur: () => 3.8, run(c) {
  const P = c.P, t = c.t, k = c.env4(0, 0.85, 3.0, 3.8, ease.io, ease.io);
  const top = c.env.cfg.desk.top;
  P.hip.z += 0.18 * k; P.hip.y += 0.03 * k; P.lean.x += 0.34 * k; P.head.x -= 0.22 * k;
  handFlat(P.L, new V3(-0.18, top + 0.016, 0.56), 'L');
  handFlat(P.R, new V3(0.18, top + 0.016, 0.56), 'R');
  P.gaze.copy(c.env.camPos()); P.headFollow = 0.98; P.blink = false; P.fixate = 'lock';
  c.perf.mouthShape = 'aa'; c.perf.mouthW = (t > 0.9 && t < 2.9) ? (0.06 + 0.05 * Math.abs(Math.sin(t * 8.5))) : 0;
} });

def('ib_crawl_lunge_snatch_blackout', { pen: 'free', dur: () => 2.4, run(c) {
  const P = c.P, t = c.t, top = c.env.cfg.desk.top;
  const k = ease.out2(clamp(t / 0.55, 0, 1));
  P.hip.set(0, 0.08 * k, 0.24 * k); P.lean.set(0.52 * k, 0, 0); P.head.set(-0.34 * k, 0, 0);
  blendHand(P.R, k, new V3(0.05, top + 0.14, 0.72), new V3(0, -0.35, 0.93), new V3(-0.3, -0.9, -0.2), 'hook', 'palm', new V3(-0.4, -0.8, -0.2));
  handFlat(P.L, new V3(-0.20, top + 0.02, 0.56), 'L');
  P.gaze.copy(c.env.camPos()); P.headFollow = 1; P.blink = false; P.eyesWide = true; P.fixate = 'lock';
} });

def('horror_wraith_stalk', { pen: 'free', dur: () => 4.6, run(c) {
  const P = c.P, t = c.t;
  const qT = Math.floor(t * 12) / 12;
  const lurch = Math.sin(qT * 3.2) * 0.06;
  const sp = (t > 2.2 && t < 3.4) ? Math.sin(t * 58) * 0.025 : 0;
  P.hip.set(lurch, 0.12 * ease.io(clamp(t / 1.2, 0, 1)), -0.02 + clamp((t - 3.4) / 1.0, 0, 1) * 0.24);
  P.lean.set(0.28 + sp, lurch * 0.8, -0.14 + sp * 1.5);
  P.head.set(-0.18, sp * 1.4, 0.24 + sp);
  P.gaze.copy(c.env.camPos()); P.headFollow = 0.98; P.blink = false; P.eyesWide = true; P.fixate = 'lock';
  blendHand(P.R, 0.85, new V3(-0.16, 1.18, 0.52), new V3(-0.1, -0.2, 0.97), new V3(-0.2, -0.95, -0.2), 'splay', 'palm', new V3(-0.4, -0.8, -0.2));
} });

def('mogents_choreo', { pen: 'free', dur: (r, o) => Math.max(1.8, Math.min(8.5, Number(o.durSec) || 3.4)), run(c) {
  const P = c.P, t = c.t, d = c.dur;
  const bds = Array.isArray(c.opts.breakdowns) && c.opts.breakdowns.length
    ? c.opts.breakdowns
    : [
        { duration: d * 0.5, channels: { lower_body: 'bounce_groove', torso_core: 'upright_groove', arm_left: 'twirl_roll', arm_right: 'peace_v', head_gaze: 'joy_groove_nod' } },
        { duration: d * 0.5, channels: { lower_body: 'hip_sway_8', torso_core: 'body_wave_s', arm_left: 'akimbo', arm_right: 'point_camera', head_gaze: 'spot_camera' } },
      ];
  const anomaly = Boolean(c.opts.anomaly);
  const amp = anomaly ? 0.52 : 1.0;
  const env = c.env4(0, 0.28, Math.max(0.4, d - 0.32), d, ease.io, ease.io);

  let acc = 0, cur = bds[bds.length - 1], localT = 0;
  const totRaw = bds.reduce((s, b) => s + (Number(b.duration) || 1.0), 0) || 1;
  const scaleT = d / totRaw;
  for (const b of bds) {
    const segD = (Number(b.duration) || 1.0) * scaleT;
    if (t <= acc + segD) { cur = b; localT = t - acc; break; }
    acc += segD;
  }
  const ch = cur.channels || {};
  const mv = (v) => (v && typeof v === 'object' ? (v.move || '') : String(v || ''));
  const lo = mv(ch.lower_body), to = mv(ch.torso_core), al = mv(ch.arm_left), ar = mv(ch.arm_right), hg = mv(ch.head_gaze);
  const beat = t * TAU * 2.1;

  // Seated / standing-above-desk groove without clipping desk front (z <= 0.12)
  const standLift = c.opts.leaveChair ? 0.13 * env : 0.03 * env;
  const swayX = /sway|floss|carlton|horse|diamond|baboon/.test(lo) ? Math.sin(beat * 0.5) * 0.055 * amp : Math.sin(beat * 0.5) * 0.022 * amp;
  const bounceY = /tpose|rigid/.test(lo) ? 0 : Math.abs(Math.sin(beat)) * 0.028 * amp;
  P.hip.set(swayX * env, standLift + bounceY * env, c.opts.leaveChair ? -0.03 * env : 0.01 * env);

  const waveX = /wave|belly|laugh_wheeze|crouch/.test(to) ? (0.12 + Math.sin(beat) * 0.09) : (/throw_back|arch/.test(to) ? -0.10 : 0.06);
  const twistY = /twist|waack|qinwang|floss/.test(to) ? Math.sin(beat * 0.5) * 0.24 : swayX * 1.8;
  P.lean.set(waveX * amp * env, twistY * amp * env, -swayX * 0.9 * env);

  const armPose = (side, moveName) => {
    const sgn = side === 'L' ? 1 : -1;
    const H = side === 'L' ? P.L : P.R;
    let px = 0.20 * sgn, py = 1.24, pz = 0.28, grip = 'relaxed';
    if (/tpose_horizontal/.test(moveName)) { px = 0.48 * sgn; py = 1.27; pz = 0.06; grip = 'flat'; }
    else if (/sky|high|crown|jubilation|xianren|lasso|overhead|windmill/.test(moveName)) {
      px = (0.18 + Math.sin(beat) * 0.06) * sgn; py = 1.48 + Math.cos(beat) * 0.05 * amp; pz = 0.20;
      grip = /point|xianren|one_finger/.test(moveName) ? 'point' : 'wave';
    } else if (/scratch|baboon|shy_head|take_l|salute|brow_guard|goggles|wipe_tears/.test(moveName)) {
      px = 0.11 * sgn; py = 1.43 + Math.sin(beat * 1.8) * 0.035 * amp; pz = 0.22;
      grip = /point|take_l/.test(moveName) ? 'point' : 'hook';
    } else if (/peace|heart|clap|frame|speedbag|cross_arms|pillow/.test(moveName)) {
      px = 0.09 * sgn; py = 1.26 + Math.sin(beat) * 0.03 * amp; pz = 0.33;
      grip = /peace/.test(moveName) ? 'peace' : 'wave';
    } else if (/point|punch|flick|whip|swing|floss|rainbow/.test(moveName)) {
      px = (0.24 + Math.sin(beat) * 0.11 * amp) * sgn; py = 1.25 + Math.cos(beat) * 0.05 * amp; pz = 0.36;
      grip = /point|mock/.test(moveName) ? 'point' : 'fist';
    } else if (/akimbo|belly_hold|waist/.test(moveName)) {
      px = 0.19 * sgn; py = 1.11; pz = 0.16; grip = 'hook';
    } else {
      px = (0.20 + Math.sin(beat) * 0.05 * amp) * sgn; py = 1.22 + Math.abs(Math.cos(beat)) * 0.05 * amp; pz = 0.28;
      grip = 'wave';
    }
    blendHand(
      H, env,
      new V3(px, py, pz),
      new V3(0.15 * sgn, 0.55, 0.82).normalize(),
      new V3(-0.35 * sgn, -0.25, 0.90).normalize(),
      grip, 'palm',
      new V3(0.45 * sgn, -0.78, -0.24),
    );
    H.hl = 0.055;
  };
  armPose('L', al);
  armPose('R', ar);

  if (/neck_slide/.test(hg)) P.head.z += Math.sin(beat) * 0.16 * amp * env;
  else if (/nod|groove|laugh/.test(hg)) P.head.x += Math.sin(beat) * 0.08 * amp * env;
  else if (/tilt|swan/.test(hg)) P.head.z += 0.14 * env;

  if (anomaly || /deadpan|sarcastic/.test(hg)) {
    P.expr.happy = anomaly ? 0.26 * env : 0;
    P.blink = false; P.fixate = 'lock';
  } else if (/grin|joy|smug|laugh/.test(hg)) {
    P.expr.happy = 0.30 * env;
  }
  P.gaze.copy(/side_screen/.test(hg) ? c.env.points.monitor : c.env.camPos());
  P.headFollow = 0.88;
} });

// ---------------------------------------------------------------------------
// Aliases. A catalogue name (b01_..., d09_...) goes to the real Motions clip when there is one,
// else to Momo's stand-in. Names that are real clips are never shadowed by an alias.
// ---------------------------------------------------------------------------
const MOMO_ALIASES = {
  hands_to_keyboard: 'pen_put', hands_to_pen: 'pen_take', push_cup2: 'cup2_give',
  tablemate_closeup_push_cup2: 'cup2_give', c08_tablemate_closeup_push_cup2: 'cup2_give',
  a01_act1_return_knock_holder_spill: 'act1_return_knock_holder_spill',
  a02_hold_hands_out_wait_and_catch: 'hold_hands_out_wait_and_catch',
  a03_upright_holder_pick_one_by_one: 'upright_holder_pick_one_by_one',
  a04_uncaught_pen_fade_to_blackout: 'uncaught_pen_fade_to_blackout',
  a06_tease_tip_pen_holder: 'tease_tip_pen_holder',
  a07_reconnect_cold_snatch_insert: 'reconnect_cold_snatch_insert',
  a08_provoke_fake_drop_pen_refuse: 'provoke_fake_drop_pen_refuse',
  welcome_pause_tuck_wave: 'wave_small', b01_welcome_pause_tuck_wave: 'wave_small',
  pen_spin_fumble_cute_save: 'pen_twirl', b02_pen_spin_fumble_cute_save: 'pen_twirl',
  erase_blow_sweep_crumbs: 'erase_pen_end', b03_erase_blow_sweep_crumbs: 'erase_pen_end',
  sip_cocoa_cup_both_hands: 'hold_mug', b04_sip_cocoa_cup_both_hands: 'hold_mug',
  chin_rest_lip_tap_ponder: 'pen_lip_tap', b05_chin_rest_lip_tap_ponder: 'pen_lip_tap',
  tuck_hair_pearl_pin: 'hair_tuck', b06_tuck_hair_pearl_pin: 'hair_tuck',
  phone_touch_peek_mute: 'look_phone', b07_phone_touch_peek_mute: 'look_phone',
  stifle_yawn_pat_cheeks: 'yawn_stifle', b08_stifle_yawn_pat_cheeks: 'yawn_stifle',
  danmaku_glance_shy_nod: 'nod_double', b09_danmaku_glance_shy_nod: 'nod_double',
  notebook_page_turn_smooth: 'page_turn', b10_notebook_page_turn_smooth: 'page_turn',
  wrist_roll_relief_sigh: 'shake_hand', b11_wrist_roll_relief_sigh: 'shake_hand',
  adjust_collar_focus_settle: 'settle_in', b12_adjust_collar_focus_settle: 'settle_in',
  c02_neck_snap_hand_keeps_writing: 'neck_snap_hand_keeps_writing',
  c03_tap_fingers_desk_2tier: 'tap_fingers_desk_2tier',
  c09_day1031_hard_freeze_12s_stare: 'day1031_hard_freeze_12s_stare',
  d01_taunt_lonely_chuckle: 'taunt_lonely_chuckle',
  d02_smirk_freeze_iris_lock: 'smirk_freeze_iris_lock',
  d03_patronizing_retrieve_pen: 'patronizing_retrieve_pen',
  d04_qbox_casual_brush_off: 'qbox_casual_brush_off',
  d05_qbox_boundary_lean_bite: 'qbox_boundary_lean_bite',
  d06_vod_dm_intercept_erase: 'vod_dm_intercept_erase',
  d07_soft_call_out_regular: 'soft_call_out_regular',
  d08_tablemate_evasion_3tier: 'tablemate_evasion_3tier',
  d09_ib_blackout_crawl_demand_pen: 'ib_blackout_crawl_demand_pen',
  d10_ib_spot_escape_brace_frame_exit: 'ib_spot_escape_brace_frame_exit',
  m65_nailoong_belly_laugh: 'nailoong_belly_laugh',
};

for (const [k, v] of Object.entries(MOMO_ALIASES)) {
  if (Object.hasOwn(CLIPS, k)) continue;
  const bare = k.replace(/^[a-z]\d\d_/, '');
  ALIASES[k] = Object.hasOwn(CLIPS, bare) ? bare : v;
}

// ---------------------------------------------------------------------------
// Performer hooks: the held Ib tableaux (offscreen after the walk-out, frozen crawl end pose)
// ---------------------------------------------------------------------------
const IB_FREE_FROM_HOLD = new Set(['ib_spot_escape_brace_frame_exit', 'patronizing_retrieve_pen', 'reconnect_cold_snatch_insert']);
const IB_CLIPS = new Set(['ib_spot_escape_brace_frame_exit', 'ib_blackout_crawl_demand_pen']);
export function installMomoHooks(perf) {
  perf.hooks = {
    beforePlay(name, opts) {
      if (perf.ibHold === 'offscreen' && !opts.allowFromOffscreen && !IB_CLIPS.has(name)) return { name, done: false, error: 'offscreen' };
      if (perf.ibHold && (opts.allowFromOffscreen || IB_FREE_FROM_HOLD.has(name) || opts.clearIbHold)) {
        if (perf.ibHold === 'offscreen' && perf.rig?.vrm?.scene) perf.rig.vrm.scene.visible = true;
        perf.ibHold = null;
        if (!IB_CLIPS.has(name)) {
          perf._ibStaticFreeze = false;
          resetIbPelvisHinge(perf.rig);
          perf.emit('ib_blackout_state', { blackoutFlash: false });
        }
      }
      return null;
    },
    basePose(P) {
      if (!perf.layers.body && perf.ibHold !== 'crawl_demand') { perf._ibStaticFreeze = false; perf._ibHairBack = 0; }
      if (perf.ibHold === 'offscreen') {
        perf.writePause = true; P.penHeld = 0;
        P.hip.set(1.62, 0.19, -0.05); P.still = 1; P.noise = 0; P.breath = 0;
        if (perf.rig?.vrm?.scene) perf.rig.vrm.scene.visible = false;
        return true;
      }
      if (perf.ibHold === 'crawl_demand' && !perf.layers.body) {
        perf.writePause = true;
        perf._ibStaticFreeze = true;
        applyIbCrawlEndPose(P, perf.env);
        return true;
      }
      return false;
    },
    hairBack(lc) {
      const hb = perf._ibHairBack || 0;
      return perf._ibStaticFreeze ? hb : Math.max(hb, lc > 0.002 ? Math.min(1, lc) : 0);
    },
    rigUpdate(P, dt) {
      if (!perf._ibStaticFreeze) return false;
      const rig = perf.rig;
      rig._nAmp = 0;
      if (rig.br) { rig.br.k = 0; rig.br.val = 0; }
      rig.blink.t = -1; rig.blink.wL = 0; rig.blink.wR = 0;
      rig.update(P, dt, { bodyDt: 0, headDt: 0 });
      return true;
    },
    reset() {
      perf.rig.ibWalkout = false;
      perf.rig.hairFall = 0;
      perf._ibStaticFreeze = false;
      resetIbPelvisHinge(perf.rig);
      if (perf.ibHold) {
        perf.ibHold = null;
        if (perf.rig?.vrm?.scene) perf.rig.vrm.scene.visible = true;
      }
    },
  };
}
