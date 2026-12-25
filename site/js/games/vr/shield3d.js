// 《弹幕护体》的画面和声音。规则在 ../shield.js；她就是直播间里那个她，房间、灯、镜头都是直播间的（WW.stage），
// 这里只管她怎么坐、往前凑多少、伸手，和盖在直播画面上面的那一层字。
import * as THREE from 'three';
import { handHang, handFlat } from '/motions/stage/actions.js';

const { WW } = window;
const G = WW.games, el = G._el, V3 = THREE.Vector3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const SND = 'audio/games/shield/', IMG = 'img/games/shield/';
const ASK = '你挡的是谁';

const CSS = `
.wwg-panel.wwg-shield.is-fs.wwg-fs-ov{background:none;box-shadow:none;width:100vw}
.wwg-shield .wwg-foot{display:none}
.wwg-shield .wwg-head{z-index:62}
.wwg-shield[data-still] .wwg-head{opacity:0;pointer-events:none}
.sd{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:default}
.sd[data-hot]{cursor:grab}.sd[data-held]{cursor:grabbing}
.sd canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.sd-back{position:absolute;inset:0;pointer-events:none}
.sd-tag{position:absolute;left:0;top:0;z-index:4;pointer-events:none;padding:2px 10px;border-radius:4px;background:rgba(12,13,16,.86);color:#f1f2f4;font-size:14px;line-height:22px;letter-spacing:.08em;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.2);transition:opacity .2s}
.sd-tag[hidden]{display:block;opacity:0}
.sd-end{position:absolute;left:0;right:0;top:77%;transform:translateY(-50%);z-index:3;pointer-events:none;text-align:center;color:#f4f2ee;font-family:var(--sans,system-ui,sans-serif)}
.sd-end b{display:block;font-size:clamp(36px,5vw,92px);font-weight:900;line-height:1.12;letter-spacing:.05em;font-variant-numeric:tabular-nums}
.sd-end b i{font-style:normal;color:#cf3a2d;padding:0 .08em}
.sd-end p{margin:clamp(10px,1.8vh,22px) 0 0;display:inline-flex;align-items:center;gap:.6em;max-width:88vw;font-size:clamp(17px,1.7vw,28px);color:#a9a6a0}
.sd-end p img{width:1.9em;height:1.9em;border-radius:50%;background:#222;flex:none}
.sd-end p span{color:#f4f2ee;font-weight:700;overflow-wrap:anywhere;text-align:left}
.sd-end p em{font-style:normal;flex:none;font-variant-numeric:tabular-nums}
.sd-cap{position:absolute;left:50%;bottom:9%;transform:translateX(-50%);z-index:5;width:max-content;max-width:90%;padding:6px 18px;border-radius:6px;background:rgba(8,9,11,.78);color:#f3f4f6;font-size:clamp(19px,2vw,27px);line-height:1.5;letter-spacing:.08em;pointer-events:none}
html.wwg-sh-on #stage-host~*{visibility:hidden!important}
@media (max-width:759px){.sd-end b{font-size:12vw}}
`;

// ------------------------------------------------------------------ 声音
function sound(g) {
  const A = G.audio, S = { ok: false }, live = new Set(), db = (v) => Math.pow(10, v / 20);
  let ctx, out, sheet, map, breath, bg, raw;
  const loud = () => { const v = WW.audio?.started ? WW.audio.state?.()?.volume : 1; return 0.95 * (v == null ? 1 : v); };
  S.load = async () => { const get = (f) => fetch(G.asset(SND + f)); [map, ...raw] = await Promise.all([get('sheet.json').then((r) => r.json()), ...['sheet.mp3', 'breath.mp3'].map((f) => get(f).then((r) => r.arrayBuffer()))]); };
  S.start = async () => {      // 点了「开始」才有声音可放
    ctx = A.ctx(); if (ctx.state !== 'running') ctx.resume().catch(() => null);
    const [a, b] = await Promise.all(raw.map((x) => ctx.decodeAudioData(x))); sheet = a;
    out = ctx.createGain(); out.gain.value = loud();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 7; lim.attack.value = 0.002; lim.release.value = 0.14; out.connect(lim); lim.connect(ctx.destination);
    breath = ctx.createBufferSource(); breath.buffer = b; breath.loop = true; bg = ctx.createGain(); bg.gain.value = 0; breath.connect(bg); bg.connect(out); breath.start();
    S.ok = true;
  };
  S.play = (name, o = {}) => {
    if (!S.ok || g.paused) return null;
    const n = map[name] ? [name] : Object.keys(map).filter((k) => k.replace(/_\d+$/, '') === name), seg = map[n[Math.floor(Math.random() * n.length)]];
    const src = ctx.createBufferSource(), v = ctx.createGain(); src.buffer = sheet; src.playbackRate.value = (o.rate || 1) * (0.96 + Math.random() * 0.08); v.gain.value = db(o.gain || 0);
    let tail = v; if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); v.connect(p); tail = p; }
    src.connect(v); tail.connect(out); src.start(ctx.currentTime + (o.delay || 0), seg[0], seg[1]);
    const h = { stop() { src.onended = null; live.delete(h); src.stop(); } }; live.add(h); src.onended = () => live.delete(h); return h;
  };
  S.breath = (d, sec = 0.12) => { if (S.ok) bg.gain.setTargetAtTime(d == null ? 0 : db(d), ctx.currentTime, sec); };
  S.hush = () => { if (!S.ok) return; for (const h of [...live]) h.stop(); bg.gain.cancelScheduledValues(0); bg.gain.setValueAtTime(0, ctx.currentTime); };
  S.mute = (on) => { if (out) out.gain.setTargetAtTime(on ? 0 : loud(), ctx.currentTime, 0.02); };
  S.end = () => { if (!S.ok) return; S.ok = false; for (const h of [...live]) h.stop(); breath.stop(); out.disconnect(); };
  return S;
}

// 半边刘海垂下来遮住一只眼：她自己的头发，画的时候把那半边往下拉长。uLock 1 遮住，0 原样；uSlip 往旁边滑开
const lockU = { uLock: { value: 0 }, uSlip: { value: 0 }, uLockZ: { value: 0.023 } };
async function lock(stage, rig) {
  lockU.uLockZ.value = rig.rest?.head?.z ?? 0.023;
  const fn = `
uniform float uLock; uniform float uSlip; uniform float uLockZ;
vec3 wwLock(vec3 p) {
  if (uLock <= 0.0) return p;
  float k = smoothstep(0.03, 0.056, p.z - uLockZ) * smoothstep(-0.012, 0.012, p.x) * (1.0 - smoothstep(0.07, 0.09, p.x));
  float d = clamp(1.53 - p.y, 0.0, 0.1) * k * uLock * (1.75 - 5.0 * max(0.0, 0.03 - p.x));
  p.y -= d; p.z += d * 0.2; p.x += uSlip * d * 0.55 * (1.0 - smoothstep(0.03, 0.08, p.x));
  return p;
}
`;
  // 头发要换着色器。先拿一份替身在后台编译好再换上去，不然她和玩家都要卡住好几秒
  const swaps = [], probe = new THREE.Group();
  rig.vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const mine = [].concat(o.material).filter((m) => /HAIR|^Hair/.test(m.name || '') && !m.userData.wwLock);
    for (const m of mine) {
      if (swaps.some((q) => q.m === m)) continue;
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), at = (v) => (v.includes('#include <morphtarget_vertex>') ? '#include <morphtarget_vertex>' : '#include <begin_vertex>');
      const build = (sh, r) => { prev.call(m, sh, r); Object.assign(sh.uniforms, lockU); const inc = at(sh.vertexShader); sh.vertexShader = sh.vertexShader.replace('void main()', fn + '\nvoid main()').replace(inc, inc + '\ntransformed = wwLock(transformed);'); }, name = () => key() + '|wwLock';
      swaps.push({ m, put: (x) => { x.onBeforeCompile = build; x.customProgramCacheKey = name; if (x.uniforms) Object.assign(x.uniforms, lockU); x.needsUpdate = true; } });
      const twin = o.clone(false); twin.material = m.clone(); twin.material.name = m.name; swaps[swaps.length - 1].put(twin.material); probe.add(twin);
    }
  });
  if (!swaps.length) return;
  await stage.renderer.compileAsync(probe, stage._cam, stage.scene);
  for (const q of swaps) { q.put(q.m); q.m.userData.wwLock = true; }
}

// ------------------------------------------------------------------ 她：直播间的那个人，坐姿和往前凑多少由这里定
function actress(stage) {
  const rig = stage._rig, perf = stage._perf, cam = stage._cam, H = { z: 0, x: 0, y: 0, roll: 0, bow: 0, lids: 0, look: 0, stun: false, hand: null, lean: 0, hair: 0, dark: false, snap: false };
  H.ready = lock(stage, rig);
  const keep = { special: perf.special, off: rig.bodyOff ? rig.bodyOff.clone() : null, hidden: stage.herHidden, seen: rig.vrm.scene.visible, auto: stage.photoEyesAutoOn, lights: stage.lightsMode, steam: stage.steamOn, before: perf.hooks.beforePlay, rig: perf.hooks.rigUpdate }, cancel = perf.cancelClip;
  const room = stage.host.querySelector('img')?.parentNode, chairs = room ? [...room.children].filter((n) => n.tagName === 'CANVAS' && n.width === 1024 && n.height === 576) : [];   // 第四幕那张转过来的空椅子，另画在一层上
  const off = new V3(), v = new V3(), v2 = new V3(), q = new THREE.Quaternion();
  // 屏幕的冷光打在她脸上，凑得越近越亮
  // 借直播间一盏一直关着的点光源用：灯的数目一变，屋里所有着色器都得重编
  const lamp = stage.scene.children.filter((n) => n.isPointLight).pop(), was = { position: lamp.position.clone(), color: lamp.color.getHex(), distance: lamp.distance, decay: lamp.decay, intensity: lamp.intensity }; let glow = 0;
  Object.defineProperty(lamp, 'intensity', { configurable: true, enumerable: true, get: () => glow, set() {} }); lamp.color.setHex(0xc9d8ff); lamp.distance = 3; lamp.decay = 1;
  // 她身上每块料子原来多亮；灯灭以后整个人压暗，只剩眼睛
  const mats = []; rig.vrm.scene.traverse((n) => { if (n.isMesh) for (const m of [].concat(n.material)) if (m.uniforms?.litFactor && !mats.some((e) => e.m === m)) mats.push({ m, lit: m.uniforms.litFactor.value.clone(), shade: m.uniforms.shadeColorFactor.value.clone(), k: /HAIR|Hair/.test(m.name) ? 0.5 : 0.6 }); });
  const lines = []; rig.vrm.scene.traverse((n) => { if (n.isMesh) for (const m of [].concat(n.material)) if (/Eyeline|Eyelash/.test(m.name || '')) lines.push(m); });
  // 灯灭以后她的眼睛换成一双真眼睛（画在字的那层底下，见 plate()），自己画的那双先闭上
  H.gloom = (on) => {
    H.dark = on; stage.coldLight(on); stage.lights(on ? 'monitor' : 'dim', 0);
    for (const e of mats) { const k = on ? e.k : 1; e.m.uniforms.litFactor.value.copy(e.lit).multiplyScalar(k); e.m.uniforms.shadeColorFactor.value.copy(e.shade).multiplyScalar(k); }
    for (const m of lines) m.visible = !on;
    rig.setMorph('Fcl_EYE_Close', on ? 1 : 0); if (on) { rig.setMorph('Fcl_EYE_Spread', 0); rig.setMorph('Fcl_EYE_Surprised', 0); }
  };
  // 瞳孔缩成一点，瞪着
  H.wide = (on) => { stage.stareFace(true, on ? 'wide' : 'stare'); rig.setIrisWarp(...(on ? [0.6, 0, 0.3, 'cut'] : [null])); if (H.dark) H.gloom(true); };
  function reach(P, h0, eyes) {
    const { kind, k, dir } = h0, sweep = h0.sweep || 0, side = h0.eye ? 'L' : 'R', eye = eyes[h0.eye].clone(), other = eyes[1 - h0.eye];
    // 手心朝着玩家，从下面抬上来，贴在她眼睛前面，再往外一抹
    // hair：撩开自己遮着眼睛的头发；both：从这只眼一直抹到另一只外面；slap：整个巴掌拍在镜头上，再往下拖
    if (kind === 'slap') eye.add(other).multiplyScalar(0.5);
    const h = P[side], s = side === 'L' ? 1 : -1, near = v2.copy(cam.position).sub(eye).normalize(), far = eye.distanceTo(cam.position), gap = kind === 'hair' ? 0.075 : kind === 'slap' ? mix(0.24, 0.4, smooth(sweep * 4)) : Math.min(0.3, far * 0.36);
    const at = eye.clone().addScaledVector(near, gap);
    if (kind === 'slap') at.y -= 0.02 + smooth(sweep * 1.4 - 0.4) * 0.05; else { at.x += dir * sweep * (kind === 'both' ? 0.27 : 0.17); at.y += 0.015 - sweep * 0.03; }
    const from = eye.clone().add(new V3(s * 0.2, -0.42, 0.12));
    h.pos.lerpVectors(from, at, k); h.eff = 'palm'; h.a1 = 'f'; h.d1.set(-s * 0.18 + (kind === 'slap' ? 0 : dir * sweep * 0.75), 1, 0.12).normalize(); h.a2 = 'p'; h.d2.copy(near); h.pole.set(s * 0.7, -0.8, -0.1);
    h.grip = 'splay'; h.grip2 = 'claw_reach'; h.gmix = mix(0.12, 0.42, sweep); h.hl = 0.035;
  }
  const down = new V3(), lens = new V3();
  const fill = (P) => {
    P.penHeld = 0; P.mugHeld = 0; P.phoneHeld = 0; P.still = 0.9; P.noise = H.stun ? 0 : 0.35; P.breath = H.stun ? 0 : 0.7; P.blink = false; P.lid = 0; P.fixate = 'lock'; P.eyesFree = false;
    P.gaze.copy(H.look > 0.02 ? lens.copy(cam.position).lerp(down.set(0.02, 0.9, 0.5 + H.z), H.bow) : v.set(0.02, 1.02, 0.34)); P.headFollow = mix(0.72, 1, H.look);
    P.lean.set(H.lean, 0, -H.roll * 0.12); P.head.set(H.bow * 0.42, 0, -H.roll); Object.assign(P.hl, { body: 0.12, head: H.look < 1 ? 0.16 : 0.07, gazeHead: 0.1, hand: 0.09 }); if (H.snap) for (const k in P.hl) P.hl[k] = 0.004;
  };
  // 两只手最后再摆：她刚才要是在写字，引擎每帧都会把右手放回笔尖上
  const hands = (P) => {
    const hip = rig.nb('hips').getWorldPosition(new V3());
    if (H.z < 0.4 && H.y > -0.08 && Math.abs(H.x) < 0.2) { handFlat(P.R, v.set(-0.19, 1.018, 0.33), 'R'); handFlat(P.L, v.set(0.19, 1.018, 0.33), 'L'); }   // 坐在桌子后面：两只手平按在桌上，人往前探，手不动
    else { handHang(P.R, 'R', hip.clone().add(v.set(-0.13, 0.1, 0.2))); handHang(P.L, 'L', hip.clone().add(v.set(0.13, 0.1, 0.2))); }
    if (H.hand) reach(P, H.hand, [rig.eyeWorld('right'), rig.eyeWorld('left')]);
  };
  const mine = { type: 'pose', fill };
  H.away = keep.hidden || !keep.seen;
  let live = false;
  H.on = () => {
    live = true;
    if (keep.hidden) stage.hideHer(false, { ms: 0 });
    stage.shot('stream'); stage.photoEyesAuto(false);
    for (const n of chairs) n.style.visibility = 'hidden';        // 正演到一半的动作停在原处，玩完接着演
    perf.gaze(null); perf.leanOv = null; perf.special = mine; rig.bodyOff = off;
    // 玩的时候剧情叫的身体动作（空椅子转过来那种）先排着，玩完接着演
    perf.hooks.rigUpdate = (P, dt) => { hands(P); return keep.rig?.(P, dt); };
    perf.hooks.beforePlay = (name, opts) => (perf.layerOf(name) === 'head' ? keep.before?.(name, opts) : new Promise((resolve) => { perf.queue.push({ name, opts, resolve, prio: opts.prio ?? 5 }); }));
    perf.cancelClip = (name) => { const i = perf.queue.findIndex((x) => x.name === name); if (i < 0) return cancel.call(perf, name); perf.queue.splice(i, 1)[0].resolve({ name, done: false }); return true; };
    stage.steam(false);
  };
  H.set = (o) => Object.assign(H, o);
  H.tick = (dt) => {
    lockU.uLock.value = H.hair <= 0 ? 0 : smooth(Math.min(1, H.hair * 1.6)); lockU.uSlip.value = H.slip ? 1 - smooth(H.hair) : 0;
    off.set(H.x, H.y, H.z); rig.vrm.scene.visible = true; if (!H.dark && H.lids !== H.shut) { H.shut = H.lids; rig.setMorph('Fcl_EYE_Close', H.lids); }
    const over = H.z > 0.4; if (rig.deskMask && rig.deskMask.visible === over) rig.deskMask.visible = !over;   // 越过桌子以后，桌沿不再切她的衣服
    glow = H.look * mix(0.75, 0.95, clamp(H.z, 0, 1)) * (H.dark ? 1.35 : 1); lamp.position.set(H.x * 0.4, 1.36, 1.5);
  };
  // 两只眼睛在画面上哪儿：[0] 画面左边（她的右眼），[1] 画面右边
  const host = stage.host, right = new V3();
  H.eyes = () => {
    const r = host.getBoundingClientRect(); cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0);
    return ['right', 'left'].map((k) => {
      const w = rig.eyeWorld(k), a = w.clone().project(cam), b = w.clone().addScaledVector(right, 0.05).project(cam), m = (b.x - a.x) / 2 * r.width / 0.05;
      return { x: r.left + (a.x + 1) / 2 * r.width, y: r.top + (1 - a.y) / 2 * r.height, r: 0.0104 * m, m };
    });
  };
  const props = stage.scene.children.filter((o) => { let lit = false, hers = false; o.traverse((n) => { lit ||= n.isLight; hers ||= n === rig.vrm.scene; }); return !lit && !hers; });   // 杯子、笔、侧屏：画那只手的时候先收起来
  // 只画她伸在最前面的那只手：把镜头的远平面收到手和脸之间
  H.drawHand = (cv) => {
    const e = rig.eyeWorld(H.hand.eye ? 'left' : 'right'), dir = cam.getWorldDirection(v), far = cam.far; cam.far = Math.max(0.06, e.sub(cam.position).dot(dir) - (H.hand.kind === 'hair' ? 0.045 : 0.105)); cam.updateProjectionMatrix();
    const shown = props.filter((o) => o.visible); for (const o of shown) o.visible = false;
    stage.renderer.render(stage.scene, cam); const src = stage.renderer.domElement;
    if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; }
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(src, 0, 0);
    for (const o of shown) o.visible = true; cam.far = far; cam.updateProjectionMatrix(); stage.renderer.render(stage.scene, cam);
  };
  H.off = () => {
    Object.defineProperty(lamp, 'intensity', { configurable: true, enumerable: true, writable: true, value: was.intensity }); lamp.position.copy(was.position); lamp.color.setHex(was.color); lamp.distance = was.distance; lamp.decay = was.decay;
    if (!live) return; live = false;
    H.gloom(false); H.wide(false); lockU.uLock.value = 0; stage.stareFace(false); stage.photoEyesAuto(keep.auto); stage.lights(keep.lights, 0); stage.steam(keep.steam); perf.bodyFrozen = false;
    if (rig.deskMask) rig.deskMask.visible = true;
    if (perf.special === mine) perf.special = keep.special; rig.bodyOff = keep.off; 
    if (!keep.special && !H.away) stage.recover({}); rig.resetPhysics?.();   // 她本来就不在画面里：别打断正在演的空椅子
    perf.hooks.beforePlay = keep.before; perf.hooks.rigUpdate = keep.rig; delete perf.cancelClip;
    if (perf.queue.length && perf.layers.body?.fromIdle) perf._stop('body', false);
    if (keep.hidden) stage.hideHer(true, { ms: 0 }); rig.vrm.scene.visible = keep.seen; for (const n of chairs) n.style.visibility = '';
  };
  return H;
}

// ------------------------------------------------------------------ 整局
export async function open(g, API, { lines, chanted }) {
  const stage = WW.stage, o = g.opts, snd = sound(g), P = g.open({ title: '弹幕护体', fs: 'behind', overlay: true, noFoot: true });
  G.css('wwg-css-shield', CSS);
  P.root.style.setProperty('--ps', '0');
  document.documentElement.classList.add('wwg-sh-on'); g.onEnd(() => document.documentElement.classList.remove('wwg-sh-on'));
  g.stageHold(true);      // 直播画面铺满整屏，由这里摆
  const player = document.getElementById('player');
  const fit = () => { if (g._fs) Object.assign(player.style, { position: 'fixed', left: 0, top: 0, width: '100%', height: '100%', right: 'auto', bottom: 'auto', zIndex: '94', borderRadius: '0' }); };
  g.onEnd(() => { for (const k of ['position', 'left', 'top', 'width', 'height', 'right', 'bottom', 'zIndex', 'borderRadius']) player.style[k] = ''; });

  const cv = el('canvas'), back = el('div', { class: 'sd-back' }), tag = el('div', { class: 'sd-tag', text: '按住拖动', hidden: true });
  const box = el('div', { class: 'sd' }, back, cv, tag); P.body.append(box);
  let c = cv.getContext('2d'); const handCv = document.createElement('canvas');
  let W = 0, H = 0, dpr = 1, L = null;
  const touch = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  function size() {
    const r = box.getBoundingClientRect(); if (r.width === W && r.height === H) return;
    const w0 = W, h0 = H; W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, touch ? 2 : 1.5); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    L = API.layout(W, H, touch); font = `800 ${L.fs}px ${getComputedStyle(P.root).fontFamily}`; glyphs.clear(); baked.clear(); lids.clear(); wall = null;
    if (run && w0) { run.L = L; for (const it of run.items) { it.x *= W / w0; it.y *= H / h0; it.cw = measure(it.line.text, L.fs); it.w = L.av + L.fs * 0.28 + it.cw.reduce((a, b) => a + b, 0); } }
  }

  // ---- 字：白字、很粗的黑边，黑边连成一片，后面的东西透不出来
  let font = ''; const glyphs = new Map(), baked = new Map(), avatars = new Map(), mc = document.createElement('canvas').getContext('2d');
  const measure = (text) => { mc.font = font; return API.split(text).map((ch) => Math.max(L.fs * 0.3, mc.measureText(ch).width + L.fs * 0.03)); };
  const urlOf = (line) => (line.self ? G.myAvatar() : G.avatarOf(line.user, line.avatar));
  const PAD = 0.34;      // 黑边伸出去多少（字高的几倍）
  function edge(x, w) { x.lineJoin = 'round'; x.miterLimit = 2; x.lineWidth = w; x.strokeStyle = '#0b0b0e'; }
  function glyph(ch, self) {
    const k = (self ? '1' : '0') + ch; let q = glyphs.get(k); if (q) return q;
    mc.font = font; const w = mc.measureText(ch).width, pad = L.fs * PAD, cw = Math.ceil((w + pad * 2) * dpr), hh = Math.ceil((L.fs * 1.2 + pad * 2) * dpr);
    const mk = (f) => { const e = document.createElement('canvas'); e.width = cw; e.height = hh; const x = e.getContext('2d'); x.scale(dpr, dpr); x.font = font; x.textBaseline = 'middle'; f(x); return e; };
    q = { o: mk((x) => { edge(x, L.fs * 0.5); x.strokeText(ch, pad, pad + L.fs * 0.62); }), f: mk((x) => { x.fillStyle = self ? '#ffe2ea' : '#ffffff'; x.fillText(ch, pad, pad + L.fs * 0.62); }), w: cw / dpr, h: hh / dpr, pad };
    glyphs.set(k, q); return q;
  }
  function face(x, line, cx, cy, r, ring = true) {
    if (ring) { x.fillStyle = '#0b0b0e'; x.beginPath(); x.arc(cx, cy, r + L.fs * 0.11, 0, 7); x.fill(); }
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip(); x.fillStyle = '#d9dbe0'; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    const im = avatars.get(urlOf(line)); if (im) x.drawImage(im, cx - r, cy - r, r * 2, r * 2); x.restore();
  }
  // 整条先画好存着，不动的时候一张图贴上去
  function bake(line, cw, w) {
    const k = line.user + '\n' + line.text; let b = baked.get(k); if (b) return b;
    const pad = L.fs * PAD, e = document.createElement('canvas'); e.width = Math.ceil((w + pad * 2) * dpr); e.height = Math.ceil((L.lh + pad * 2) * dpr);
    const x = e.getContext('2d'); x.scale(dpr, dpr); x.font = font; x.textBaseline = 'middle';
    const y = pad + L.lh / 2, x0 = pad + L.av + L.fs * 0.28, chars = API.split(line.text);
    x.fillStyle = '#0b0b0e'; x.beginPath(); x.roundRect(pad + L.av * 0.5, y - L.fs * 0.5, w - L.av * 0.5, L.fs, L.fs * 0.34); x.fill();   // 字缝里也不透
    edge(x, L.fs * 0.5); let u = x0; chars.forEach((ch, i) => { x.strokeText(ch, u, y + L.fs * 0.02); u += cw[i]; });
    x.fillStyle = line.self ? '#ffe2ea' : '#fff'; u = x0; chars.forEach((ch, i) => { x.fillText(ch, u, y + L.fs * 0.02); u += cw[i]; });
    if (line.self) { x.strokeStyle = 'rgba(255,176,198,.95)'; x.lineWidth = Math.max(1.5, L.fs * 0.045); x.beginPath(); x.roundRect(x0 - L.fs * 0.1, y - L.fs * 0.62, w - L.av - L.fs * 0.12, L.fs * 1.24, L.fs * 0.12); x.stroke(); }
    face(x, line, pad + L.av / 2, y, L.av / 2);
    b = { cv: e, pad }; baked.set(k, b); return b;
  }
  const still = (it) => { const b = bake(it.line, it.cw, it.w); c.drawImage(b.cv, it.x - b.pad, it.y - L.lh / 2 - b.pad, b.cv.width / dpr, b.cv.height / dpr); };
  // 会动的：一个字一个字画。at(i, x) 给出这个字偏多少 [dx, dy, 转多少, 放大]
  function lively(it, at, alpha = 1) {
    const cells = []; let u = it.x + L.av + L.fs * 0.28;
    for (let i = 0; i < it.chars.length; i++) { const q = glyph(it.chars[i], it.line.self), x = u + it.cw[i] / 2; const t = at(i + 1, x); if (t) cells.push([q, x + t[0], it.y + t[1], t[2] || 0, t[3] || 1, t[4]]); u += it.cw[i]; }
    c.globalAlpha = alpha;
    for (const lay of ['o', 'f']) for (const [q, x, y, a, s] of cells) { c.save(); c.translate(x, y); if (a) c.rotate(a); if (s !== 1) c.scale(s, s); c.drawImage(q[lay], -q.w / 2, -q.h / 2, q.w, q.h); c.restore(); }
    const t = at(0, it.x + L.av / 2); if (t) { c.save(); c.translate(it.x + L.av / 2 + t[0], it.y + t[1]); c.rotate(t[2] || 0); c.scale(t[3] || 1, t[3] || 1); face(c, it.line, 0, 0, L.av / 2); c.restore(); }
    c.globalAlpha = 1;
  }

  // ---- 睁开眼睛的头像
  let white = null, iris = null, wall = null; const lids = new Map();
  // 头像自己裂成上下两片眼皮。k 睁开多少；不带眼珠，中间留着洞
  function lid(x, im, r, k, own) {
    const gap = r * 0.2 * k, w = r * 0.94, up = r * 0.74 * k, dn = r * 0.52 * k;
    x.fillStyle = '#0b0b0e'; x.beginPath(); x.arc(0, 0, r + L.fs * 0.1, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip(); x.fillStyle = '#d9dbe0'; x.fillRect(-r, -r, r * 2, r * 2);
    for (const s of [-1, 1]) { x.save(); x.beginPath(); x.rect(-r, s < 0 ? -r - gap : 0, r * 2, r + gap); x.clip(); x.translate(0, s * gap); if (im) x.drawImage(im, -r, -r, r * 2, r * 2); x.restore(); }
    const almond = () => { x.beginPath(); x.moveTo(-w, r * 0.06); x.bezierCurveTo(-w * 0.5, -up * 1.3, w * 0.5, -up * 1.3, w, 0); x.bezierCurveTo(w * 0.5, dn * 1.35, -w * 0.45, dn * 1.35, -w, r * 0.06); x.closePath(); };
    almond(); x.save(); x.clip(); x.clearRect(-r, -r, r * 2, r * 2);
    const gr = x.createLinearGradient(0, -up, 0, dn); gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(0.36, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,0,0,.28)'); x.fillStyle = gr; x.fillRect(-r, -r, r * 2, r * 2); x.restore();
    almond(); x.lineWidth = r * (own ? 0.06 : 0.085); x.strokeStyle = 'rgba(28,10,10,.92)'; x.stroke(); x.restore();
  }
  function lidOf(line, r, k) {      // 睁到第几格的样子，画过就存着
    const step = Math.round(k * 12), size = Math.round(r), key = [urlOf(line), size, step].join('|'); let e = lids.get(key);
    if (!e) { const half = size * 1.16; e = document.createElement('canvas'); e.width = e.height = Math.ceil(half * 2 * dpr); const x = e.getContext('2d'); x.scale(dpr, dpr); x.translate(half, half); lid(x, avatars.get(urlOf(line)), size, step / 12, false); e.half = half / size; lids.set(key, e); }
    return e;
  }
  let ball = null;      // 眼白，剪成圆的
  const ownCv = document.createElement('canvas');
  function openEye(it, t, look) {
    const q = t - it.eye, own = it.last, k = own ? smooth(q / 1.3) : clamp(1.18 * smooth(q / 0.13) - 0.18 * smooth((q - 0.13) / 0.2), 0, 1.18);
    const big = Math.min(W * 0.31, H * 0.2), r = own ? mix(L.av / 2, big, smooth(q / 1.7)) : L.av / 2 * mix(1, 1.42, smooth(q / 0.22));
    let cx = it.x + L.av / 2, cy = it.y, e; if (own) { cx = mix(cx, clamp(cx, r * 1.12, W - r * 1.12), smooth(q / 1.7)); cy = mix(cy, clamp(cy, L.top + r, H - r * 1.6), smooth(q / 1.7)); }
    if (own) { const half = big * 1.16; e = ownCv; e.width = e.height = Math.ceil(half * 2 * dpr); const x = e.getContext('2d'); x.scale(dpr, dpr); x.translate(half, half); lid(x, avatars.get(urlOf(it.line)), r, k, true); e.half = half / r; } else e = lidOf(it.line, r, k);
    const h = r * e.half;
    if (!ball) { ball = document.createElement('canvas'); ball.width = ball.height = 440; const x = ball.getContext('2d'); x.beginPath(); x.arc(220, 220, 218, 0, 7); x.clip(); x.drawImage(white, -40, 40, 520, 330); }
    c.drawImage(ball, cx - r, cy - r, r * 2, r * 2);
    const [lx, ly] = look(cx, cy), ir = r * (own ? 0.4 : 0.44); c.drawImage(iris, cx + lx * r * 0.42 - ir, cy + ly * r * 0.24 - ir + r * 0.02, ir * 2, ir * 2);
    c.drawImage(e, cx - h, cy - h, h * 2, h * 2);
  }
  // 满屏的字不动了：画一次存成一张
  function wallCv() {
    if (wall) return wall; const keep = c; wall = document.createElement('canvas'); wall.width = cv.width; wall.height = cv.height; c = wall.getContext('2d'); c.scale(dpr, dpr); c.fillStyle = '#0b0b0e'; c.fillRect(0, 0, W, H); for (const it of run.items) still(it); c = keep; return wall;
  }

  // ---- 灯灭以后她那双真眼睛。整只先画好存着（眼窝和眼白一张、眼皮一张），每帧只贴图：
  // 现画要叠十几层模糊，一秒只剩两三帧。照画面左边那只画，右边那只翻过来用
  let sockets = null;
  function socket() {
    if (sockets) return sockets;
    const U = 760, w = U * 0.47, mk = (f) => { const e = document.createElement('canvas'); e.width = e.height = U; const x = e.getContext('2d'); x.translate(U / 2, U / 2); x.lineCap = 'round'; f(x); return e; };
    const pt = (a, b) => [a * U, -b * U], I = pt(0.235, -0.03), O = pt(-0.235, 0.012), T = pt(0.035, 0.118), B = pt(-0.025, -0.085), C1 = pt(0.2, 0.05), Cu = pt(0.03, 0.2), C2 = pt(-0.25, 0.075);
    const q = (a, b, m) => [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2], qT = q(I, O, T), qB = q(I, O, B), qC = q(C1, C2, Cu), hh = Math.hypot(T[0] - B[0], T[1] - B[1]);
    const upper = (x) => { x.beginPath(); x.moveTo(...I); x.quadraticCurveTo(...qT, ...O); }, lower = (x) => { x.beginPath(); x.moveTo(...I); x.quadraticCurveTo(...qB, ...O); };
    const inside = (x) => { x.globalCompositeOperation = 'destination-in'; x.filter = 'blur(3px)'; upper(x); x.quadraticCurveTo(...qB, ...I); x.closePath(); x.fill(); x.filter = 'none'; x.globalCompositeOperation = 'source-over'; };
    const rnd = API.rng(71), glow = (x, [px, py], r0, r, a, b) => { const gr = x.createRadialGradient(px, py, r0, px, py, r); gr.addColorStop(0, a); gr.addColorStop(1, b); x.fillStyle = gr; x.fillRect(-U / 2, -U / 2, U, U); };
    const sclera = mk((x) => {
      x.fillStyle = 'rgb(112,110,118)'; x.fillRect(-U / 2, -U / 2, U, U);
      glow(x, I, 0, w * 0.24, 'rgba(176,112,110,.42)', 'rgba(176,112,110,0)'); glow(x, O, 0, w * 0.2, 'rgba(176,112,110,.42)', 'rgba(176,112,110,0)');
      x.strokeStyle = 'rgba(128,40,36,.7)'; x.lineWidth = w * 0.009;
      for (const [A, n] of [[I, 5], [O, 5]]) for (let j = 0; j < n; j++) { const sy = (rnd() - 0.5) * hh * 0.62, reach = 0.45 + rnd() * 0.26; x.beginPath(); x.moveTo(A[0] * 0.95, A[1] * 0.95 + sy); for (let k = 1; k <= 4; k++) { const u = k / 4 * reach; x.lineTo(A[0] * (1 - u) + (rnd() - 0.5) * hh * 0.14, A[1] * (1 - u) + sy * (1 - u) + (rnd() - 0.5) * hh * 0.14); } x.stroke(); }
      glow(x, [0, hh * 0.1], w * 0.06, w * 0.6, 'rgba(30,26,40,0)', 'rgba(20,16,28,.72)'); inside(x);
    });
    const back = mk((x) => { x.save(); x.translate(0, -hh * 0.06); x.scale(1, 0.62); glow(x, [0, 0], w * 0.2, w * 0.85, 'rgba(26,20,34,.42)', 'rgba(26,20,34,0)'); x.restore(); x.drawImage(sclera, -U / 2, -U / 2); });
    const lidCv = mk((x) => {
      x.filter = `blur(${hh * 0.13}px)`; upper(x); x.lineWidth = hh * 0.52; x.strokeStyle = 'rgba(16,10,18,.74)'; x.stroke();
      x.filter = `blur(${w * 0.012}px)`; x.fillStyle = 'rgba(160,100,110,.8)'; x.beginPath(); x.ellipse(I[0] - w * 0.055, I[1] - hh * 0.04, w * 0.05, hh * 0.18, 0, 0, 7); x.fill(); inside(x);
      const lw = w * 0.036; x.filter = 'blur(1.5px)'; x.strokeStyle = 'rgb(14,8,12)';
      const bz = (u) => [(1 - u) ** 2 * I[0] + 2 * (1 - u) * u * qT[0] + u * u * O[0], (1 - u) ** 2 * I[1] + 2 * (1 - u) * u * qT[1] + u * u * O[1]];
      for (let i = 0; i < 24; i++) { const u = i / 24; x.lineWidth = lw * (0.45 + 0.75 * u) * Math.min(1, 0.35 + 4 * u); x.beginPath(); x.moveTo(...bz(u)); x.lineTo(...bz(u + 1 / 24)); x.stroke(); }
      x.beginPath(); x.moveTo(...C1); x.quadraticCurveTo(...qC, ...C2); x.lineWidth = w * 0.014; x.strokeStyle = 'rgba(56,40,52,.42)'; x.stroke();
      lower(x); x.lineWidth = w * 0.03; x.strokeStyle = 'rgba(36,26,34,.3)'; x.stroke(); lower(x); x.lineWidth = w * 0.022; x.strokeStyle = 'rgba(150,58,62,.66)'; x.stroke(); x.filter = 'none'; lower(x); x.lineWidth = w * 0.005; x.strokeStyle = 'rgba(232,218,224,.5)'; x.stroke();
    });
    const pupil = mk((x) => { const ir = w * 0.135; x.drawImage(iris, -ir, -ir, ir * 2, ir * 2); glow(x, [0, 0], ir * 0.5, ir * 1.1, 'rgba(2,2,4,.9)', 'rgba(8,4,8,0)'); x.fillStyle = '#030204'; x.beginPath(); x.arc(0, 0, ir * 0.62, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-in'; glow(x, [0, 0], ir * 0.82, ir, '#000', 'rgba(0,0,0,0)'); });
    return (sockets = { back, lid: lidCv, pupil });
  }
  // eyes：[左, 右] 屏幕上两只眼睛在哪儿；look：眼珠往哪边偏；k：瞳孔多大
  function plate(eyes, look, k, open) {
    const S = socket(), [a, b] = eyes, gap = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    eyes.forEach((e, i) => {
      if (open && open[i] < 0.5) return;
      c.save(); c.translate(e.x, e.y); c.rotate(ang); if (i) c.scale(-1, 1); const h = gap / 2;
      c.drawImage(S.back, -h, -h, gap, gap); const px = (i ? -1 : 1) * look[0] * gap * 0.07, py = look[1] * gap * 0.03, d = h * k; c.drawImage(S.pupil, px - d, py - d, d * 2, d * 2); c.drawImage(S.lid, -h, -h, gap, gap); c.restore();
    });
  }

  // ---- 准备
  const her = actress(stage);
  const faces = [...new Set(lines.map(urlOf))];
  const behind = import('../../behind.js').then((m) => m.prepare().then(() => m));      // 输的那一下的脸
  behind.catch((e) => console.error('[shield]', e));
  const outside = () => (WW.story?.current?.kick?.times || 0) >= 2 || !!WW.director?.st?.outside;       // 门外那一段自己也要用她，就留着
  g.onEnd(() => { behind.then((m) => { if (!outside()) m.release(); }); snd.end(); her.off(); });
  let run = null, bot = null;
  size();
  [white, iris] = (await Promise.all([G.loadImg(G.asset(IMG + 'white.jpg')), G.loadImg(G.asset(IMG + 'iris.png')), snd.load(), G.audio.decode(SND + 'shei.mp3'), ...faces.map((u) => G.loadImg(u).then((im) => avatars.set(u, im)))]));
  let started = null; g.onGesture(() => { started = snd.start(); });
  g.onPause(() => snd.mute(true)); g.onResume(() => snd.mute(false));
  P.onLayout = () => { fit(); size(); };

  const cap = (text, ms) => { const n = el('div', { class: 'sd-cap', text }); box.append(n); g.later(ms, () => n.remove()); };

  // ---- 手
  let ptr = [innerWidth / 2, innerHeight * 0.7], ptrId = null, onGrab = null, onLift = null;
  const xy = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', (e) => {
    if (bot || ptrId != null) return; e.preventDefault(); ptr = xy(e);
    if (onGrab) { if (onGrab(ptr)) { ptrId = e.pointerId; box.setPointerCapture(ptrId); box.dataset.held = ''; } return; }
    if (!run || !run.grab(ptr[0], ptr[1])) return;
    ptrId = e.pointerId; box.setPointerCapture(ptrId); box.dataset.held = '';
  });
  box.addEventListener('pointermove', (e) => { if (bot || (ptrId != null && e.pointerId !== ptrId)) return; const all = e.getCoalescedEvents?.() || []; ptr = xy(all.length ? all[all.length - 1] : e); run?.move(ptr[0], ptr[1]); });
  const up = (e) => { if (e.pointerId !== ptrId) return; ptrId = null; delete box.dataset.held; if (onLift) onLift(); else run?.drop(); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);

  // ---- 画一帧
  let shake = 0, blackT = 0, seenT = 0, wasHid = [false, false], specks = [], burst = null, dim = 0, pulse = 0, dread = 0, late = null, eyeK = 1;      // late：等她在画面里到了位，再一起亮、一起响
  const puff = (x, y, n, sp) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = sp * (0.3 + Math.random()); specks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, t: 0, life: 0.22 + Math.random() * 0.22, r: L.fs * (0.03 + Math.random() * 0.05) }); } };
  function item(it, t) {
    if (it.state === 'held' || it.state === 'thrown') {
      it.trail = it.trail || []; it.trail.push([t, it.y]); while (it.trail.length > 40) it.trail.shift();
      const from = it.state === 'held' ? it.x + it.grabX : it.lastGrab ?? it.x; it.lastGrab = from;
      const lag = (x) => { const back = t - Math.min(0.2, Math.abs(x - from) / L.fs * 0.013); let y = it.trail[0][1]; for (let i = it.trail.length - 1; i >= 0; i--) if (it.trail[i][0] <= back) { y = it.trail[i][1]; break; } return clamp(y - it.y, -L.lh * 1.3, L.lh * 1.3); };
      const up2 = it.lifted ?? 1, f = (i, x) => { const d = lag(x), d2 = lag(x + L.fs * 0.5) - lag(x - L.fs * 0.5); return [0, d, clamp(Math.atan2(d2, L.fs), -0.5, 0.5), 1 + 0.12 * up2]; };
      c.save(); c.globalAlpha = 0.34 * up2; c.fillStyle = '#000'; let u = it.x + L.av * 0.5; const sh = L.fs * 0.32; c.beginPath(); c.moveTo(u, it.y + lag(u) + sh); for (; u < it.x + it.w + 8; u += L.fs * 0.5) c.lineTo(u, it.y + lag(u) + sh); c.lineWidth = L.fs * 1.5; c.lineCap = 'round'; c.stroke(); c.restore();
      lively(it, f); return;
    }
    if (it.state === 'flung' || it.state === 'blown') { lively(it, (i, x) => { const r = x - it.x - it.w / 2; return [Math.cos(it.rot) * r - r, Math.sin(it.rot) * r + Math.sin(i * 1.7 + it.rot * 5) * L.fs * 0.12, it.rot]; }); return; }
    const a = run.t - it.at; it.trail = null;
    if (it.state === 'stuck' && a < 0.42 && it.landed) { lively(it, (i, x) => { const w = Math.max(0, a - Math.abs(x - it.hitX) / L.fs * 0.012); return [0, 0, 0, 1 + 0.17 * Math.exp(-w * 10) * Math.cos(w * 30)]; }); return; }
    // 要塌了，一条条打滑；她逼上来的时候，挡着她的字也跟着抖
    const slip = run.pile?.got.includes(it) ? Math.min(1, run.pile.t / 0.42) : 0, fear = slip * 0.16 + (it.state === 'stuck' ? 0.07 : 0.03) * dread * (0.4 + pulse);
    if (fear > 0.012) { const x = it.x, y = it.y; it.x += (Math.random() - 0.5) * L.fs * fear; it.y += (Math.random() - 0.5) * L.fs * fear + slip * slip * L.fs * 0.3; still(it); it.x = x; it.y = y; return; }
    still(it);
  }
  function draw(t, dt) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    tag.style.visibility = run?.dark || late || blackT > 0 ? 'hidden' : '';
    if (run?.dark || late) { c.fillStyle = '#020203'; c.fillRect(0, 0, W, H); return; }
    if (shake > 0.2) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= Math.exp(-dt * 16); }
    if (blackT > 0) { blackT -= dt; c.fillStyle = '#020203'; c.fillRect(-20, -20, W + 40, H + 40); return; }
    if (!run) { if (burst) burst(t, dt); return; }
    const lost = run.result?.win === false, still0 = run.phase === 'still';
    pulse *= Math.exp(-dt * 5); dread += ((run.phase === 'play' ? run.lunge : 0) - dread) * (1 - Math.exp(-dt * 12));
    // 越近，四周越暗；被看着的时候，黑一圈一圈往她眼睛上收
    const near = lost ? 1 : run.phase === 'play' ? 0.25 + smooth(run.near) * 0.45 : 0.3; dim += (near - dim) * (1 - Math.exp(-dt * 4));
    if (!burst && !still0) {
      const e = run.faceBox(), D = Math.hypot(W, H) * 0.56, q = c.createRadialGradient(e.x, e.y, Math.min(W, H) * 0.28, W / 2, H / 2, D); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${(0.82 * dim).toFixed(3)})`); c.fillStyle = q; c.fillRect(-20, -20, W + 40, H + 40);
      const k = clamp(dread * 0.85 + pulse * 0.4 * dread, 0, 1);
      if (k > 0.02) { const r0 = mix(Math.min(W, H) * 0.6, e.rx * 0.8, Math.pow(k, 0.6)), v = c.createRadialGradient(e.x, e.y - e.ry * 0.2, r0, e.x, e.y - e.ry * 0.2, r0 * mix(1.9, 1.55, k)); v.addColorStop(0, 'rgba(2,2,4,0)'); v.addColorStop(1, `rgba(2,2,4,${(0.35 + 0.62 * k).toFixed(3)})`); c.fillStyle = v; c.fillRect(-20, -20, W + 40, H + 40); }
    }
    if (her.dark && !burst && !run.blind && (run.phase === 'play' || run.phase === 'bury')) { eyeK += ((1 - 0.3 * dread) - eyeK) * (1 - Math.exp(-dt * 20)); plate(run.eyes, [0, 0], eyeK, run.open); }
    if (burst) { burst(t, dt); return; }
    const eyed = run.phase === 'eyes' || run.phase === 'ask' || run.phase === 'over';
    const held = run.held, up3 = (it) => it.state === 'stuck' || it.state === 'thrown' || it.float;
    if (still0 || eyed) c.drawImage(wallCv(), 0, 0, W, H); else for (const top of [false, true]) for (const it of run.items) if (it !== held && !!up3(it) === top) item(it, t);
    if (run.guide && !tag.hidden) { const q = run.guide; if (q.state === 'fly') tag.style.transform = `translate(${q.x + q.w + L.fs * 0.3}px,${q.y - 13}px)`; else tag.hidden = true; }
    if (eyed) {
      const gl = run.glance != null ? smooth((run.t - run.glance) / 0.09) : 0;
      const look = (x, y) => { const dx = ptr[0] - x, dy = ptr[1] - y, n = Math.hypot(dx, dy) || 1, s = Math.min(1, n / (L.fs * 3.2)); return [mix(dx / n * s, 0.86, gl), mix(dy / n * s, -0.62, gl)]; };
      const fade = 1 - 0.5 * smooth((run.t - (run.items.find((q) => q.last && q.eye)?.eye ?? 1e9)) / 0.9);
      c.fillStyle = `rgba(4,4,6,${(0.3 * Math.min(1, (run.opened || 0) / 14) + (1 - fade)).toFixed(3)})`; c.fillRect(-20, -20, W + 40, H + 40);
      for (const it of run.items) if (it.eye != null && !it.last) openEye(it, run.t, look);
      for (const it of run.items) if (it.eye != null && it.last) { still(it); openEye(it, run.t, look); }
    }
    if (her.hand && her.hand.k > 0.02 && handCv.width) c.drawImage(handCv, 0, 0, W, H);
    if (held) item(held, t);
    if (dread > 0.25 && !burst && run.phase === 'play') { const e = run.faceBox(), k = clamp((dread - 0.25) * 1.05 + pulse * 0.2 * dread, 0, 1), r0 = mix(W * 0.62, Math.max(e.rx * 1.7, W * 0.2), k), v = c.createRadialGradient(e.x, e.y, r0, e.x, e.y, r0 * 1.8); v.addColorStop(0, 'rgba(2,2,4,0)'); v.addColorStop(1, `rgba(2,2,4,${(0.8 * k).toFixed(3)})`); c.fillStyle = v; c.fillRect(-20, -20, W + 40, H + 40); }
    if (specks.length) { c.fillStyle = '#f4f4f6'; for (let i = specks.length - 1; i >= 0; i--) { const s = specks[i]; s.t += dt; if (s.t > s.life) { specks.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; c.globalAlpha = 1 - s.t / s.life; c.fillRect(s.x, s.y, s.r, s.r); } c.globalAlpha = 1; }
  }
  const offFrame = stage.on('frame', () => { if (her.snap) stage._rig.resetPhysics(); if (her.hand && her.hand.k > 0.02) her.drawHand(handCv); }); g.onEnd(offFrame);

  // ---- 跟着规则演
  const panOf = (x) => clamp((x / W - 0.5) * 1.5, -0.9, 0.9);
  function react(type, d) {
    if (type === 'grab') { snd.play('grab', { pan: panOf(run.ptr[0]), gain: -3, rate: clamp(1.25 - d.n * 0.02, 0.82, 1.25) }); G.audio.vibrate(8); }
    else if (type === 'throw') snd.play('throw', { pan: panOf(d.x + d.w / 2), gain: -9 });
    else if (type === 'land') { const { it, eye, soft } = d; it.landed = true; it.hitX = eye ? run.eyes.reduce((b, e) => (Math.abs(e.x - it.x - it.w / 2) < Math.abs(b - it.x - it.w / 2) ? e.x : b), 1e6) : it.x + it.w / 2; snd.play(eye || soft ? 'cover' : 'slap', { pan: panOf(it.x + it.w / 2), gain: eye ? 1 : soft ? -2 : -5 }); if (eye || soft) puff(it.hitX, it.y, 16, L.fs * 9); if (eye) { shake = Math.max(shake, L.fs * 0.16); G.audio.vibrate(18); } }
    else if (type === 'slip') { delete box.dataset.held; snd.play('slip', { pan: panOf(d.x), gain: -4 }); }
    else if (type === 'torn') { delete box.dataset.held; ptrId = null; }
    // 一下一下逼上来，心跳越来越密，越来越重
    else if (type === 'beat') { pulse = 1; snd.play('beat', { gain: mix(-9, 4, d), rate: mix(0.94, 1.12, d) }); shake = Math.max(shake, L.fs * mix(0.03, 0.26, d * d)); if (d > 0.45) G.audio.vibrate(12 + 30 * d); }
    else if (type === 'pile') snd.play('creak', { pan: panOf(run.eyes[d.eye].x), gain: -2 });
    else if (type === 'topple') { snd.play('topple', { gain: 2 }); shake = L.fs * 0.35; G.audio.vibrate(50); for (const it of d.got) puff(it.x + it.w / 2, it.y, 6, L.fs * 6); }
    else if (type === 'scene') {
      snd.breath(null, 0.05);
      if (d.v === 'cut') snd.play('cut', { gain: 0 }); else if (d.v === 'duck' || d.v === 'side') snd.play('duck', { gain: 0, pan: d.v === 'side' ? -d.dir * 0.8 : 0 }); else if (d.v === 'flicker') snd.play('flick', { gain: -1 }); else if (d.v === 'hand') snd.play('hand', { pan: 0.35, gain: 1 });
    }
    else if (type === 'hit') { late = { n: 3, d }; her.snap = true; if (d.kind === 'two') { her.hair = 0; her.wide(true); } her.gloom(true); }      // 灯还亮着的时候，那一下也先灭一瞬
    else if (type === 'settle') { if (!run.dim) { her.gloom(false); blackT = 0.1; snd.play('cut', { gain: -8 }); } }
    else if (type === 'hand') snd.play('hand', { pan: d.eye ? 0.35 : -0.35, gain: d.kind === 'slap' ? 2 : -1 });
    else if (type === 'sweep') {
      const { h, got, kept } = d; if (h.kind === 'slap') { snd.play('slam', { gain: 4 }); shake = L.fs * 0.7; G.audio.vibrate(120); } else { snd.play(got.length ? 'sweep' : 'kept', { pan: h.dir * 0.4, gain: 1 }); if (got.length) shake = L.fs * 0.24; }
      for (const it of got) puff(run.eyes[h.eye].x, it.y, 10, L.fs * 9); if (kept) { snd.play('kept', { pan: h.dir * 0.4 }); shake = Math.max(shake, L.fs * 0.3); G.audio.vibrate(40); }
    }
    else if (type === 'bury') { delete box.dataset.held; ptrId = null; snd.hush(); snd.play('flood', { gain: 0 }); her.stun = true; stage._perf.bodyFrozen = true; P.setInfo('0:00'); }
    else if (type === 'still') { snd.hush(); snd.play('shut', { gain: 2 }); shake = L.fs * 0.3; WW.audio.cut?.('silence'); g.vac = true; P.root.dataset.still = ''; delete box.dataset.held; ptrId = null; }
    else if (type === 'eye') { d.it.last = d.last; if (d.last) { snd.play('own', { pan: panOf(d.it.x) * 0.5, gain: 6 }); G.audio.vibrate(60); } else snd.play('eye', { pan: panOf(d.it.x + L.av / 2), gain: d.i < 4 ? 0 : -6 - Math.min(6, d.i * 0.12), rate: 0.85 + Math.random() * 0.4 }); }
    else if (type === 'ask') { say(); g.later(120, () => cap(ASK, 2300)); }
    else if (type === 'glance') { snd.play('glance', { pan: 0.3, gain: 5 }); G.audio.vibrate(80); }
  }
  // 躲不掉的那一下
  function strike() {
    const { d } = late; late = null; her.snap = false; pulse = 1;
    if (d.kind === 'dim') { snd.play('jump', { gain: 2 }); shake = L.fs * 0.3; G.audio.vibrate(60); return; }
    snd.play('hit', { gain: d.kind === 'two' ? 6 : 4, rate: d.kind === 'two' ? 1 : 0.9 + Math.random() * 0.2 }); if (d.kind === 'two') snd.play('two', { gain: 2 }); shake = L.fs * (d.kind === 'two' ? 1.1 : 0.8); G.audio.vibrate(200);
  }
  // 她只在这儿开口
  function say() {
    const url = G.asset(SND + 'shei.mp3');
    if (WW.audio?.started && WW.audio.behind) return WW.audio.behind(url, { gain: 5 });
    return G.audio.play(url, { behind: true, behindSide: 0.35, gain: 6, raw: true });
  }

  let raf = 0, last = performance.now(), feel = null;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; if (g.paused || !g.alive) return;
    if (late && --late.n < 0) strike();
    if (run && !run.result && run.live) {
      if (bot) ptr = bot(dt);
      for (let k = Math.ceil(dt / 0.02), i = 0; i < k; i++) run.tick(dt / k);
      // 她
      const p = run.pose; if (!her.stun) Object.assign(her, { z: p.z, x: p.x, y: p.y, roll: p.roll, bow: p.bow, lids: p.lids, hand: run.hand, lean: (0.16 * smooth(run.near / 0.3) + 0.3 * dread) * (p.z < 0.4 ? 1 : 0.4) }); else her.hand = null;
      if (run.phase === 'play') {
        snd.breath(run.seen && !run.scene ? mix(-24, -4, Math.max(run.near * 0.7, run.stare)) + (run.seen === 2 ? 3 : 0) : null, run.seen ? 0.25 : 0.03);      // 盖住了，呼吸也停
        run.cov.forEach((v, i) => { const hid = v >= API.HIDE; if (wasHid[i] && !hid && run.open[i] > 0.5 && !run.hand?.done && !run.scene) snd.play('peel', { pan: panOf(run.eyes[i].x), gain: -7 }); wasHid[i] = hid; });
        const s = Math.max(0, Math.ceil(run.K.secs - run.clock)); if (s !== seenT) { seenT = s; P.setInfo(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }
      } else if (run.phase !== 'bury') P.setInfo('');
      box.toggleAttribute('data-hot', !touch && !run.held && !!run.pick(ptr[0], ptr[1]));
    }
    her.tick(dt); draw(now / 1000, dt); feel?.(now / 1000, dt);
  };
  g.onEnd(() => cancelAnimationFrame(raf));

  // ------------------------------------------------------------------ 一局
  let endCard = null;
  const show = { get run() { return run; }, her, snd };
  // 那双真眼睛也趁他还没点开始先画好，等她头一回扑上来才画，画面会停大半秒
  show.ready = Promise.all([behind, her.ready]).then(() => { const x = document.createElement('canvas').getContext('2d'); for (const e of Object.values(socket())) if (e instanceof HTMLCanvasElement) { x.drawImage(e, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); } });
  window.__sh = o.dbg ? show : undefined;
  let before = null;      // 上一局是怎么来的，这一局换个来法
  show.play = async ({ again, seed, first, jump, bot: hand }) => {
    if (first) { await started; her.on(); raf = requestAnimationFrame(loop); if (her.away) { blackT = 0.3; snd.play('black', { gain: 3 }); } }
    endCard?.remove(); endCard = null; wall = null; delete P.root.dataset.still; burst = feel = late = onGrab = onLift = null; wasHid = [false, false]; dim = pulse = dread = 0; specks = []; back.replaceChildren(); back.style.background = ''; tag.hidden = true;
    her.gloom(false); her.wide(false); Object.assign(her, { z: 0, x: 0, y: 0, roll: 0, bow: 0, lids: 0, look: first ? 0 : 1, stun: false, hand: null, lean: 0, hair: first || (jump && jump !== 'two') ? 0 : 1 }); stage._perf.bodyFrozen = false;
    if (first) stage.stareFace(false);
    if (g.vac) { g.vac = false; WW.audio.cut?.('restore'); }
    stage.lights('dim', first ? 900 : 0); fit(); size();
    let done; const over = new Promise((r) => { done = r; });
    run = API.core({ again, seed, lines, measure, last: before, layout: L, eyes: () => her.eyes(), on: (type, d) => { react(type, d); if (type === 'win' || type === 'lose') done(d); } }); before = run.plan;
    run.ptr = ptr; bot = hand ? window.ShieldBot.makeBot(run, hand, seed || 1) : null;
    if (first) {
      // 笔停了，她抬起头，看着他。眼睛换个样子要现编译，趁她低着头先过一遍
      her.wide(true); await g.sleep(120); her.wide(false); stage.stareFace(false);
      await g.sleep(560); stage.stareFace(true, 'stare');
      const t0 = g.now(); feel = () => { const u = (g.now() - t0) / 620; her.look = smooth(u); if (!(jump && jump !== 'two')) her.hair = smooth(u * 1.4 - 0.2); };
      await g.sleep(950); cap(chanted ? '你们不是说弹幕能护体吗。' : '你别让我看见你。', chanted ? 2900 : 2300);
      await g.sleep(chanted ? 1700 : 1200); feel = null; her.look = 1;
    } else { blackT = 0.12; snd.play('black', { gain: -2 }); }
    run.fill(first, tag.offsetWidth + L.fs * 0.5); tag.hidden = !first;
    if (jump) { run.skip(jump); if (run.two) her.wide(true); if (run.dim) her.gloom(true); }
    run.live = true;
    const r = await g.wait(over); P.setInfo('');
    const grabs = run.grabs;
    await (r.win ? won() : lost(r));
    return Object.assign({ grabs }, r);
  };

  function card(r) {
    const s = clamp(Math.floor(r.secs), 1, 59), txt = `<i>${s}</i>秒`;
    endCard = el('div', { class: 'sd-end' }, el('b', { html: `<span>挡住了</span> <span>${txt}</span>` }));
    if (r.best && r.best.secs >= 1) endCard.append(el('p', null, el('img', { src: urlOf(r.best.line), alt: '' }), el('span', { text: r.best.line.text }), el('em', { text: `${Math.round(r.best.secs)}秒` })));
    box.append(endCard); snd.play('card', { gain: -2 });
  }

  // 赢了：所有的眼睛都看着他身后，然后一下全黑
  async function won() {
    snd.hush(); snd.play('black', { gain: 5 }); run = null; back.style.background = '#020203';
    await g.sleep(2400);
  }

  // 输了：字自己扑上来把她盖住，静一下，她的脸从缝里挤出来
  async function lost(r) {
    WW.audio.cut?.('silence'); g.vac = true; snd.hush(); P.root.dataset.still = ''; ptrId = null; delete box.dataset.held; tag.hidden = true; her.stun = true; stage._perf.bodyFrozen = true;
    const f = run.faceBox(), cx = f.x, cy = f.y, rnd = API.rng(7 + run.grabs), wall = run.items.filter((it) => it.state !== 'flung');
    for (const it of wall) { it.sx = it.x; it.sy = it.y; it.tx = it.x; it.ty = it.y; it.go = 0; }
    const pool = lines.slice(), reachY = Math.max(f.ry * 1.5, H * 0.3);
    for (let y = cy - reachY; y <= cy + reachY; y += L.lh * 0.96) for (let x = cx - W * 0.56 - rnd() * L.fs * 4; x < cx + W * 0.56;) {
      const line = pool[Math.floor(rnd() * pool.length)], cw = measure(line.text), w = L.av + L.fs * 0.28 + cw.reduce((a, b) => a + b, 0), left = rnd() < 0.5;
      wall.push({ line, chars: API.split(line.text), cw, w, tx: x, ty: y + (rnd() - 0.5) * L.fs * 0.12, sx: left ? -w - W * rnd() * 0.5 : W * (1 + rnd() * 0.5), sy: y, go: 0.02 + 0.26 * rnd(), state: 'wall' }); x += w + L.fs * 0.1;
    }
    snd.play('rush', { gain: 2 }); snd.play('bulge', { gain: 2, delay: 0.5 });
    const t0 = performance.now() / 1000, HOLD = 1.02, FULL = 0.1; let hit = null; const R0 = Math.min(W * 0.62, H * 0.46);
    burst = (t) => {
      const u = t - t0, bulge = hit == null ? smooth((u - 0.62) / 0.4) : 1, h = hit == null ? 0 : t - hit;
      if (hit == null && her.dark) plate(run.eyes, [0, 0], eyeK, run.open);
      for (const it of wall) {
        const k = it.go ? 1 - Math.pow(1 - clamp((u - it.go) / 0.2, 0, 1), 3) : 1; it.x = mix(it.sx, it.tx, k); it.y = mix(it.sy, it.ty, k);
        if (it.x > W || it.x + it.w < 0) continue;
        if (hit == null && (bulge <= 0 || Math.abs(it.y - cy) > R0 * 1.7)) { still(it); continue; }
        lively(it, (i, x) => {
          const dx = x - cx, dy = it.y - cy, d = Math.hypot(dx, dy * 1.15) || 1, s = ((i * 7919 + it.tx * 13) % 97) / 97;
          if (hit == null) { const p = bulge * L.fs * 0.85 * Math.exp(-((d / R0) ** 2)), j = bulge * 1.6; return [dx / d * p + (Math.random() - 0.5) * j, dy / d * p + (Math.random() - 0.5) * j, dx / R0 * 0.1 * bulge, 1 + 0.12 * bulge * Math.exp(-((d / R0) ** 2))]; }
          // 往四面八方挤开，留在脸的边上，然后往下掉
          const q = 1 - Math.pow(1 - clamp(h / (FULL * 1.1), 0, 1), 2), ex = dx / (W * (touch ? 0.56 : 0.45)), ey = dy / (H * 0.53), e = Math.hypot(ex, ey) || 0.01;
          const rim = (1 + s * 0.34) * (1 + 1.1 * smooth((h - 0.12) / 0.42)), out = e < rim ? (rim / e - 1) * q : 0, fall = Math.max(0, h - 0.4 - s * 0.3);
          return [dx * out + (s - 0.5) * L.fs * q, dy * out + H * 1.9 * fall * fall, (s - 0.5) * 2.6 * q + dx / d * 0.5 * q + fall * (s - 0.5) * 6, 1 + (0.35 + s * 0.55) * q];
        });
      }
    };
    const m = await behind; await g.sleep(Math.max(0, (t0 + HOLD) * 1000 - performance.now()));
    const stop = new AbortController(); g.onEnd(() => stop.abort());
    const face = m.lunge(back, stop.signal); hit = performance.now() / 1000; shake = L.fs * 0.9; G.audio.vibrate(300); back.style.background = '#020203';
    await face;
    snd.play('fall', { gain: 4 });
    await g.sleep(700); burst = () => {}; delete P.root.dataset.still; card(r); await g.sleep(500);
  }

  // 黑屏里她的眼睛还睁着。一条弹幕慢慢飘到他手边停住，抓起来盖上去，就是下一局
  show.retry = async () => {
    const line = lines.filter((q) => q.self && measure(q.text).length < 9)[0] || lines[0], it = { line, state: 'fly', at: 0, chars: API.split(line.text), cw: measure(line.text), x: W + 10, y: H * 0.6 }; it.w = L.av + L.fs * 0.28 + it.cw.reduce((a, b) => a + b, 0);
    const born = performance.now() / 1000, gap = Math.min(W * 0.34, H * 0.24); let go, held = null, glance = [0, 0], shut = 0; const p = new Promise((r) => { go = r; });
    const eyes = () => { const k = 1 + Math.min(0.5, (performance.now() / 1000 - born) * 0.022), y = H * 0.33; return [-1, 1].map((s) => ({ x: W / 2 + s * gap / 2 * k, y: y - s * gap * 0.05 })); };
    const start = () => { if (shut) return; shut = 1; onGrab = onLift = null; ptrId = null; delete box.dataset.held; snd.play('cover', { gain: 2 }); G.audio.vibrate(18); g.later(140, () => go(true)); };
    burst = (t, dt) => {
      const u = t - born, E = eyes(); if (!u) return;
      if (u > 0.5 && !shut) {
        const tx = held ? ptr[0] : it.x + it.w / 2, ty = held ? ptr[1] - L.lift : it.y, dx = tx - W / 2, dy = ty - E[0].y, n = Math.hypot(dx, dy) || 1, a = 1 - Math.exp(-dt * 5); glance = [mix(glance[0], dx / n, a), mix(glance[1], dy / n, a)];
        plate(E, glance, 0.85); c.globalCompositeOperation = 'lighter'; plate(E, glance, 0.85); c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(2,2,3,${(1 - smooth((u - 0.5) / 1.6) * 0.86).toFixed(3)})`; c.fillRect(0, 0, W, H);
      }
      const tail = tag.offsetWidth + L.fs * 0.5;
      if (held) { const k = 1 - Math.exp(-dt * 30); it.x += (ptr[0] - held - it.x) * k; it.y += (ptr[1] - L.lift - it.y) * k; if (E.some((e) => Math.abs(it.y - e.y) < L.lh * 0.6 && e.x > it.x && e.x < it.x + it.w)) start(); }
      else { const k = 1 - Math.exp(-dt * 2.2), hx = touch ? (W - it.w - tail) / 2 : clamp(ptr[0] - it.w * 0.45, 20, W - it.w - tail), hy = touch ? H * 0.62 : clamp(ptr[1] + Math.sin(u * 1.9) * L.fs * 0.2, H * 0.48, H * 0.66); it.x += (hx - it.x) * k; it.y += (hy - it.y) * k; }
      still(it); tag.hidden = !!held || u < 1; tag.style.transform = `translate(${it.x + it.w + L.fs * 0.3}px,${it.y - 13}px)`;
    };
    onGrab = ([x, y]) => { if (x < it.x - 24 || x > it.x + it.w + 24 || Math.abs(y - it.y) > L.lh) return false; held = clamp(x - it.x, 2, it.w - 2); snd.play('grab', { gain: -1 }); return true; };
    onLift = start;
    if (bot) g.later(2600, start);
    const yes = await g.wait(p, 30000); onGrab = onLift = null; tag.hidden = true;
    return !!yes;
  };
  // 黑着的时候让她坐回去，头发垂好，再把直播间露出来
  show.close = async () => {
    cancelAnimationFrame(raf); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); endCard?.remove(); back.style.background = '#020203'; her.off();
    await g.sleep(600);
    if (g.vac) { g.vac = false; WW.audio.cut?.('restore'); }
  };
  return show;
}
