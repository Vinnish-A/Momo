// 《换我问你》的画面：玩家和她面对面坐在一张桌子两边，纸在中间，字朝着玩家，她倒着写。
// 规则全在 ../ask.js 的 core 里，这里只管画、响、把鼠标和手指换成纸上的坐标。
// 她用直播间同一份身体（motions/stage/rig.js），这里只摆姿势，不改她的网格、衣服、发色。
import * as THREE from 'three';
import { mount } from './engine.js';
import { loadRig, makeRng, makePose } from '/motions/stage/rig.js';
import { MOMO_MODEL_URL } from '../../character-model.js';

const WW = window.WW;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const SND = 'audio/games/ask/';
const DESK = 1.0, TOP = 1.0035;
const nameOf = (o) => [].concat(o.material)[0].name, FACE = /Face|Eye|Mouth|Brow/;
const FAM = '"WW Hand","LongCang","KaiTi","STKaiti","Kaiti SC",serif';

// ------------------------------------------------------------------ 声音：自己一条线，跟着直播间的音量滑块
function sound(g, W) {
  const A = WW.games.audio, S = { ok: false, live: new Set() }, raw = {}, buf = {};
  let ctx = null, out = null, wet = null, air = null, airG = null, ink = null, inkG = null, inkF = null, map = null, muted = false;
  const db = (v) => Math.pow(10, v / 20), loud = () => { const v = WW.audio?.started ? WW.audio.state?.()?.volume : 1; return 0.95 * (v == null ? 1 : v); };
  S.load = async () => { const b = WW.games.asset(SND); [map, raw.sheet, raw.air, raw.ink] = await Promise.all([fetch(b + 'sheet.json').then((r) => r.json()), ...['sheet.mp3', 'crowded_street_station_commotion_loop.mp3', 'hot_oil_sizzle_or_soda_fizz.mp3'].map((f) => fetch(b + f).then((r) => r.arrayBuffer()))]); const dec = new OfflineAudioContext(2, 64, 48000); await Promise.all(['sheet', 'air', 'ink'].map(async (k) => { buf[k] = await dec.decodeAudioData(raw[k]); })); };
  // 点了「开始」才有声音可放
  S.start = () => {
    ctx = A.ctx(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume().catch(() => null);
    out = ctx.createGain(); out.gain.value = loud();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.18; out.connect(lim);
    // 压缩器会自己补响度，重击那一下会顶破；最后过一道软的，响还是那么响，不破音
    const trim = ctx.createGain(), soft = ctx.createWaveShaper(), cu = new Float32Array(2049); trim.gain.value = 0.5; for (let i = 0; i < 2049; i++) cu[i] = 0.97 * Math.tanh(2 * (i / 1024 - 1)); soft.curve = cu; lim.connect(trim); trim.connect(soft); soft.connect(ctx.destination); S.tap = soft;
    // 小房间：四壁近，尾巴短
    const sr = ctx.sampleRate, n = Math.floor(sr * 0.7), ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (0.5 * Math.exp(-t * 6) + 0.08); d[i] = t < 0.006 ? 0 : lp * Math.exp(-t / 0.13) * 0.6; } }
    const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.3; wet.connect(cv); cv.connect(out);
    air = ctx.createBufferSource(); air.buffer = buf.air; air.loop = true; airG = ctx.createGain(); airG.gain.value = 0; air.connect(airG); airG.connect(out); air.start(); S.air(-15, 1.4);
    ink = ctx.createBufferSource(); ink.buffer = buf.ink; ink.loop = true; inkG = ctx.createGain(); inkG.gain.value = 0; inkF = ctx.createBiquadFilter(); inkF.type = 'lowpass'; inkF.frequency.value = 5000; ink.connect(inkF); inkF.connect(inkG); inkG.connect(out); ink.start();
    S.ok = true;
  };
  S.air = (d, sec = 0.3) => { if (!airG) return; const p = airG.gain, t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(d == null ? 0 : db(d), t + sec); };
  // 笔尖走多快，沙沙声就多响
  S.ink = (v) => { if (!S.ok) return; const k = clamp(v / 90, 0, 1); inkG.gain.setTargetAtTime(v < 1 ? 0 : 0.10 + 0.34 * k, ctx.currentTime, v < 1 ? 0.02 : 0.012); inkF.frequency.setTargetAtTime(2600 + 5200 * k, ctx.currentTime, 0.02); ink.playbackRate.setTargetAtTime(0.8 + 0.45 * k, ctx.currentTime, 0.03); };
  S.play = (name, o = {}) => {
    if (!S.ok || g.paused) return null;
    if (!map[name]) { const n = Object.keys(map).filter((k) => k.replace(/_\d+$/, '') === name); name = n[(o.n != null ? o.n : Math.floor(Math.random() * n.length)) % n.length]; }
    const seg = map[name]; if (!seg) return null;
    const src = ctx.createBufferSource(), v = ctx.createGain(); let tail = v; src.buffer = buf.sheet; src.playbackRate.value = o.rate || 1; v.gain.value = db(o.gain || 0); src.connect(v);
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; v.connect(f); tail = f; }
    if (o.at) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; p.positionX.value = o.at[0]; p.positionY.value = o.at[1]; p.positionZ.value = o.at[2]; tail.connect(p); p.connect(out); }
    else if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); tail.connect(p); p.connect(out); } else tail.connect(out);
    const w = ctx.createGain(); w.gain.value = o.wet != null ? o.wet : 1; tail.connect(w); w.connect(wet);
    src.start(ctx.currentTime + (o.delay || 0), seg[0], seg[1]); const h = { stop() { try { src.stop(); } catch (e) { /* 已经放完 */ } } }; S.live.add(h); src.onended = () => S.live.delete(h); return h;
  };
  S.cut = () => { if (!S.ok) return; for (const h of [...S.live]) h.stop(); S.ink(0); S.air(null, 0.004); };
  S.level = () => { if (out && !muted) out.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05); };
  S.mute = (on) => { muted = on; if (out) out.gain.setTargetAtTime(on ? 0 : loud(), ctx.currentTime, 0.01); };
  S.end = () => { if (!ctx || !out) return; S.ok = false; for (const h of [...S.live]) h.stop(); for (const s of [air, ink]) try { s.stop(); } catch (e) { /* 没起来 */ } out.disconnect(); };
  return S;
}

// ------------------------------------------------------------------ 纸：每张自己一块画布，字、墨、划痕都画在上面
const INK_HER = '22,26,46', INK_ME = '20,20,26';
function paperBase(w, h, seed, kind) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), R = makeRng(seed * 71 + 5);
  c.fillStyle = kind === 'draft' ? '#e6decb' : '#ece7da'; c.fillRect(0, 0, w, h);
  const im = c.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.2; } c.putImageData(im, 0, 0);
  for (let i = 0; i < 240; i++) { const x = R() * w, y = R() * h, a = R() * 6.3, l = 6 + R() * 22; c.strokeStyle = R() < 0.6 ? 'rgba(120,104,80,.06)' : 'rgba(255,255,250,.10)'; c.lineWidth = 0.7 + R(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + R() * 4, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  // 折过又摊平的一道印子、边上发黄
  const fx = w * (0.48 + R() * 0.04); const f = c.createLinearGradient(fx - 14, 0, fx + 14, 0); f.addColorStop(0, 'rgba(90,76,58,0)'); f.addColorStop(0.45, 'rgba(90,76,58,.10)'); f.addColorStop(0.55, 'rgba(255,252,240,.20)'); f.addColorStop(1, 'rgba(90,76,58,0)'); c.fillStyle = f; c.fillRect(fx - 14, 0, 28, h);
  const e = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56); e.addColorStop(0, 'rgba(120,96,60,0)'); e.addColorStop(1, 'rgba(120,96,60,.20)'); c.fillStyle = e; c.fillRect(0, 0, w, h);
  return cv;
}
const PARTS = { 焗: [['火', -0.27, 0, 0.52, 0.96], ['局', 0.17, 0, 0.70, 0.96]], 柚: [['木', -0.27, 0, 0.50, 0.98], ['由', 0.18, 0.02, 0.62, 0.86]], 橘: [['木', -0.28, 0, 0.48, 0.98], ['矛', 0.17, -0.21, 0.60, 0.50], ['同', 0.17, 0.20, 0.62, 0.52]] };
function glyph(c, ch, x, y, size, R, col = INK_HER, a = 0.9) {
  // 每个字歪一点、大小差一点，笔压有轻有重
  const s = size * (0.95 + R() * 0.1), al = a * (0.86 + R() * 0.14); c.save(); c.translate(x + (R() - 0.5) * size * 0.05, y + (R() - 0.5) * size * 0.09); c.rotate((R() - 0.5) * 0.09); c.font = `${s}px ${FAM}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  // 手写体里缺的几个字（都是直播间里的人名）：拿偏旁拼一个，免得一行里蹦出一个印刷体
  if (PARTS[ch]) { for (const [q, dx, dy, sx, sy] of PARTS[ch]) { c.save(); c.translate(dx * s, dy * s); c.scale(sx, sy); c.fillStyle = `rgba(${col},${al})`; c.fillText(q, 0, 0); c.strokeStyle = `rgba(${col},${al * 0.5})`; c.lineWidth = size * 0.05; c.strokeText(q, 0, 0); c.restore(); } c.restore(); return; }
  c.fillStyle = `rgba(${col},${al})`; c.fillText(ch, 0, 0); c.strokeStyle = `rgba(${col},${al * 0.5})`; c.lineWidth = size * 0.036; c.strokeText(ch, 0, 0); c.restore();
}
// 一笔：粗细跟着快慢走，尽头收细，中间偶尔断墨
function brush(c, pts, w, col, a = 0.92, k0 = 0, k1 = 1) {
  const n = pts.length - 1, i0 = Math.floor(k0 * n), i1 = Math.min(n, Math.ceil(k1 * n)); c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = i0; i < i1; i++) { const p = pts[i], q = pts[i + 1], u = i / n; c.strokeStyle = `rgba(${col},${a * (0.82 + 0.18 * Math.sin(i * 1.7))})`; c.lineWidth = w * (0.55 + 0.5 * Math.sin(Math.min(1, u * 6) * 1.57) * (1 - 0.45 * Math.max(0, u - 0.75) * 4)); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
}
// 草稿纸上的算式：是她写过的数学题那一路，只当花纹
const DRAFT = [['f(x)=x³-3x+1', "f'(x)=3x²-3", 'x=±1', 'f(1)=-1'], ['∫xeˣdx', '=xeˣ-eˣ+C', 'a=2  b=-1', 'S=2'], ['Sn=n(n+1)/2', 'n=17', 'Sn=153', '错'], ['lim(1+1/n)ⁿ', '=e', 'y=kx+b', 'k=-2']];

// ------------------------------------------------------------------ 场景
async function build(W, X) {
  const { scene } = W;
  W.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 桌面
  const [wood, nor, rough, room] = await Promise.all([W.tex('img/games/pbr/wood_table_worn_diff.jpg', { repeat: [2.2, 1.6], max: 1024 }), W.tex('img/games/pbr/wood_table_worn_nor.jpg', { repeat: [2.2, 1.6], linear: true, max: 1024 }), W.tex('img/games/pbr/wood_table_worn_rough.jpg', { repeat: [2.2, 1.6], linear: true, max: 512 }),
    W.tex('img/room/room_night.jpg', { max: 1024, crop: [0, 0, 1920, 880], process(c, w, h) { c.filter = 'blur(3px)'; c.drawImage(c.canvas, 0, 0); c.filter = 'none'; } })]);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 1.32), new THREE.MeshStandardMaterial({ map: wood, normalMap: nor, roughnessMap: rough, color: 0x9a7f68, roughness: 0.9, metalness: 0 })); desk.position.set(0, DESK - 0.025, 0.80); desk.receiveShadow = true; scene.add(desk); X.desk = desk;
  // 她身后的屋子：直播画面里那张夜里的房间，离得远、没有灯
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.11), new THREE.MeshBasicMaterial({ map: room, color: 0x39404e, fog: false })); wall.position.set(0.05, 1.72, -1.35); scene.add(wall); X.wall = wall;
  // 她的椅子：深灰的高靠背，和直播画面里是同一把。她不在的时候，对面就剩它
  const chair = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.95 }), edge = new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: 0.8 });
  const back = new THREE.Shape(); { const w = 0.25, h = 0.80, q = 0.06; back.moveTo(-w + q, 0); back.lineTo(w - q, 0); back.quadraticCurveTo(w, 0, w, q); back.lineTo(w - 0.02, h - q); back.quadraticCurveTo(w - 0.03, h, w - q - 0.02, h); back.lineTo(-w + q + 0.02, h); back.quadraticCurveTo(-w + 0.03, h, -w + 0.02, h - q); back.lineTo(-w, q); back.quadraticCurveTo(-w, 0, -w + q, 0); }
  const pad = new THREE.Mesh(new THREE.ExtrudeGeometry(back, { depth: 0.05, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3 }), cloth); pad.position.set(0, 0.62, -0.06); pad.receiveShadow = true; chair.add(pad);
  for (const x of [-0.26, 0.26]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.7, 0.09), edge); m.position.set(x, 0.98, -0.03); chair.add(m); } const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.46), cloth); seat.position.set(0, 0.60, 0.2); chair.add(seat);
  chair.position.set(0.02, 0, -0.30); chair.rotation.y = 0.05; scene.add(chair); X.chair = chair;
  // 灯：桌子左前上方一盏台灯，罩子压得低，光只够照见纸
  const lamp = new THREE.SpotLight(0xffdcae, 3.0, 3.4, 0.62, 0.72, 1.7); lamp.position.set(-0.52, 1.92, 0.22); lamp.target.position.set(0.03, 1.0, 0.47); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 0.3; lamp.shadow.camera.far = 2.6; lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.004; lamp.shadow.radius = 5; scene.add(lamp, lamp.target);
  // 纸把光弹回她脸上：从下往上照。灯放在桌面底下，朝上的桌子和纸照不着，只照她
  const bounce = new THREE.PointLight(0xffe2bd, 0.13, 1.6, 1.5); bounce.position.set(0, 0.9, 0.55); scene.add(bounce);
  const rim = new THREE.DirectionalLight(0x7f9ad0, 0.34); rim.position.set(-1.1, 1.9, -1.1); scene.add(rim);
  const face = new THREE.PointLight(0xdfe8ff, 0, 2.2, 1.4); scene.add(face);
  const gone = new THREE.PointLight(0xffdcb0, 0, 0.85, 1.6); gone.position.set(-0.16, 1.36, -0.06); scene.add(gone);
  X.L = { lamp, bounce, rim, face, gone, amb: null, on: 1, base: { lamp: 3.0, bounce: 0.13, rim: 0.34 } }; scene.traverse((o) => { if (o.isAmbientLight) X.L.amb = o; });
}

// 一张纸：底下一层薄边是厚度，四角微微翘起来
function makeSheet(W, w, h, cw, ch) {
  const g = new THREE.Group(), cv = document.createElement('canvas'), bk = document.createElement('canvas'); cv.width = bk.width = cw; cv.height = bk.height = ch;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, W.renderer.capabilities.getMaxAnisotropy()); 
  const geo = new THREE.PlaneGeometry(w, h, 26, 20); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, metalness: 0, side: THREE.DoubleSide }), m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  const under = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xb8ad97, roughness: 1, side: THREE.DoubleSide })); under.position.y = -0.0007; under.scale.set(1.0035, 1, 1.004); under.castShadow = false; under.receiveShadow = true; g.add(under);
  const base = geo.attributes.position.array.slice(); g.userData = { cv, c: cv.getContext('2d'), bk, b: bk.getContext('2d'), tex, geo, base, w, h, mat };
  g.userData.bend = (curl, lift = 0) => { const p = geo.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { const u = base[i] / (w / 2), v = base[i + 2] / (h / 2), r = Math.max(0, Math.abs(u) + Math.abs(v) - 1.28); a[i + 1] = curl * r * r * (1 + 0.4 * u - 0.3 * v) + lift * (0.5 + 0.5 * u * u) + 0.0006 * Math.sin(u * 5 + v * 3); } p.needsUpdate = true; geo.computeVertexNormals(); };
  g.visible = false; W.scene.add(g); W.disposers.push(() => { geo.dispose(); mat.dispose(); tex.dispose(); });
  return g;
}
// 圆珠笔：蓝杆白字的旧款，尾巴上有牙印
function makePen(W) {
  const g = new THREE.Group(), std = (c, r, m = 0, e = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, e)), add = (geo, mat, y) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  const C = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
  add(new THREE.SphereGeometry(0.00055, 8, 6), std(0x15151a, 0.4), 0.0004); add(C(0.0014, 0.0006, 0.0045), std(0xc9b78a, 0.28, 0.9), 0.0026);
  add(C(0.0038, 0.0015, 0.014), std(0xd7dade, 0.24, 0.85), 0.0118); add(C(0.0042, 0.0039, 0.03, 24), std(0x1b2030, 0.9), 0.0338);
  for (let i = 0; i < 7; i++) { const r = add(new THREE.TorusGeometry(0.0042, 0.00035, 6, 20), std(0x10131d, 0.9), 0.022 + i * 0.0036); r.rotation.x = Math.PI / 2; }
  add(C(0.004, 0.004, 0.078, 6), std(0xdfe3ea, 0.32), 0.0875); add(C(0.0012, 0.0012, 0.078, 8), std(0x131a3c, 0.5), 0.0875);
  add(C(0.0036, 0.0043, 0.017), std(0x1f3c8c, 0.42), 0.1345); const clip = add(new THREE.BoxGeometry(0.0022, 0.034, 0.0011), std(0x1f3c8c, 0.42), 0.124); clip.position.z = 0.0052;
  W.scene.add(g); return g;
}

// 出事时她的眼睛：眼白露出一圈，瞳仁很小，没有反光（两只眼睛共用一张贴图，圆盘的位置照她模型上那张）
function smallIris() {
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), R = makeRng(314);
  for (const u of [0.2515, 0.7485]) {
    c.save(); c.translate(u * W, 0.51 * H); c.scale(1, (0.28 * H) / (0.125 * W)); const r = 0.125 * W * 0.50; c.beginPath(); c.arc(0, 0, r, 0, 7); c.clip();
    const g = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r); g.addColorStop(0, '#0a0606'); g.addColorStop(0.42, '#1a0d08'); g.addColorStop(0.5, '#4a2a18'); g.addColorStop(0.8, '#33180e'); g.addColorStop(1, '#050304'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r);
    for (let i = 0; i < 120; i++) { const a = R() * 6.283, k0 = r * (0.42 + R() * 0.08), k1 = r * (0.7 + R() * 0.24); c.strokeStyle = R() < 0.5 ? 'rgba(120,74,42,.35)' : 'rgba(14,6,4,.4)'; c.lineWidth = 0.8 + R(); c.beginPath(); c.moveTo(Math.cos(a) * k0, Math.sin(a) * k0); c.lineTo(Math.cos(a) * k1, Math.sin(a) * k1); c.stroke(); }
    c.fillStyle = '#040203'; c.beginPath(); c.arc(0, 0, r * 0.40, 0, 7); c.fill(); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 让她的材质编得快一点，画出来一个样。表情有五十多个变形目标，显卡驱动会把那个循环整个摊开编，一套要一两秒：次数改成从贴图里读，就摊不开了。她身上不接影子，接影子那段也不编
const LOOPS = ['morphnormal_vertex', 'morphtarget_vertex'].map((k) => [`#include <${k}>`, THREE.ShaderChunk[k].replace('i < MORPHTARGETS_COUNT', 'i < textureSize( morphTargetsTexture, 0 ).z')]);
function lighten(m) {
  const fix = (v) => LOOPS.reduce((a, [k, to]) => a.replace(k, to), v);
  if (m.isShaderMaterial) { m.vertexShader = '#undef USE_SHADOWMAP\n' + fix(m.vertexShader); m.fragmentShader = '#undef USE_SHADOWMAP\n' + m.fragmentShader; return; }
  const own = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { own.call(m, sh, r); sh.vertexShader = fix(sh.vertexShader); }; m.customProgramCacheKey = () => own.toString() + '|loop';
}

// ------------------------------------------------------------------ 演
function wire(X, { g, W, S, P, T }) {
  const { scene, camera } = W, rng = makeRng(7), rig = X.rig, pose = makePose();
  let run = null, bot = null, done = null, retryRes = null, clock = 0, due = [], wide = true, U = 0.004, page = null, sheets = [], slips = [], used = 0, PW = 0.4, zTop = 0.32, Hu = 72, K = 14;
  const at = (s, fn) => due.push({ at: clock + s, fn });
  const cam = { pos: V(0, 1.6, 1.0), look: V(0, 1.0, 0.45), fov: 40, sx: 0, sy: 0, kick: 0, roll: 0, shake: 0, cut: null };
  const L = X.L, me = { x: 60, y: 60, h: 0.03, down: false, seen: false, px: 60, py: 60, v: 0 }, her = { x: 20, y: -6, h: 0.02, busy: null, q: [] };
  let near = 0, blackT = 0, black = 0, lampK = 1, lampTo = 1, flick = 0, mode = 'play', face = null, lidK = 0, slamK = 0, stabK = 0, lookAt = null, lean = null;
  X.cam = cam; X.her = her; X.me = me;
  const wx = (x) => (x - 50) * U, wz = (y) => zTop + y * U, toWorld = (x, y, h = 0) => V(wx(x), TOP + h, wz(y));

  // ---- 尺寸：横屏纸是横的，竖屏纸是竖的
  function fit() {
    const a = W.size.aspect; wide = a > 0.95; Hu = wide ? 72 : 128; PW = wide ? 0.40 : 0.262; U = PW / 100; zTop = wide ? 0.315 : 0.285; K = wide ? 14.4 : 11;
    for (const s of [...sheets, ...slips]) { scene.remove(s); } sheets = []; slips = [];
    const cw = Math.round(100 * K), ch = Math.round(Hu * K);
    for (let i = 0; i < 4; i++) { const s = makeSheet(W, PW, Hu * U, cw, ch); s.userData.paper = X.papers[(wide ? 0 : 2) + i % 2] ||= paperBase(cw, ch, cw + 1 + i % 2, 'q'); sheets.push(s); }
    for (let i = 0; i < 2; i++) { const s = makeSheet(W, 74 * U, (wide ? 26 : 30) * U, Math.round(74 * 9), Math.round((wide ? 26 : 30) * 9)); slips.push(s); }
    page = null; used = 0; frame();
  }
  // 镜头：整张纸都在画面里，上面留出她的手臂和脸
  function frame() {
    const a = W.size.aspect, fov = wide ? 37 : 44, dir = (wide ? V(0, 0.80, 0.60) : V(0, 0.86, 0.51)).normalize(), c = V(0, DESK, wz(Hu * (wide ? 0.40 : 0.43))), hw = Math.tan(fov * Math.PI / 360) * a, need = wide ? Math.max(0.30, (PW / 2 + 0.03) / hw) : (PW / 2 + 0.012) / hw;
    // 一道题答到一半转了屏：纸不换，退远一点，整张都看得见
    const d = wide ? (a > 0.95 ? clamp(need, 0.665, 0.95) : need) : (a > 0.95 ? Math.max(need, 0.60) : need) + 0.05; cam.base = { pos: c.clone().addScaledVector(dir, d), look: c.clone().add(V(0, 0, wide ? -0.045 : -0.03)), fov };
  }
  X.papers = [];
  X.draft = [0, 1, 2, 3].map((i) => paperBase(74 * 9, 30 * 9, 11 + i, 'draft'));

  // ---- 写字
  // 她的墨两层都画，他的墨只画在正面：没圈上的那一笔要能从纸上退干净
  const ctx2 = () => page.userData.c, dirty = () => { page.userData.tex.needsUpdate = true; }, both = (fn) => { fn(page.userData.c); fn(page.userData.b); };
  function text(c, str, x, y, size, seed, col, a, upto = 1e9) { const R = makeRng(seed); let cx = x; [...str].forEach((ch, i) => { const w = size * T.wide1(ch); if (i < upto) glyph(c, ch, (cx + w / 2) * K, y * K, size * K, R, col, a); else for (let k = 0; k < 6; k++) R(); cx += w * 1.02; }); return cx - x; }
  function printAnswers(c) { run.ans.forEach((q, i) => { c.save(); c.translate(q.x * K, q.y * K); c.rotate(q.rot); c.translate(-q.x * K, -q.y * K); q.rows.forEach((r, j) => text(c, r, q.x - T.widthOf(r) * q.size * 1.02 / 2, q.y + (j - (q.rows.length - 1) / 2) * q.size * 1.16, q.size, i * 31 + j * 7 + run.qi * 101 + 3, INK_HER, 0.86)); c.restore(); }); }
  // 题目：一个字一个字写出来
  function question() {
    const q = run.q, lines = []; if (q.quote) lines.push({ s: '「' + q.quote + '」', y: run.ask.y - 1, size: run.ask.size * 0.82 }, { s: q.q, y: run.ask.y + run.ask.size * 1.02, size: run.ask.size * 0.9 }); else lines.push({ s: q.q, y: run.ask.y, size: run.ask.size });
    const chars = []; lines.forEach((l, j) => { let x = run.ask.x; [...l.s].forEach((ch) => { const w = l.size * T.wide1(ch); chars.push({ ch, x: x + w / 2, y: l.y, size: l.size, line: j }); x += w * 1.03; }); });
    return { chars, n: 0, seed: run.qi * 97 + 5, t: 0 };
  }
  // 她的笔：排着队的一笔一笔。笔尖到哪儿，墨就到哪儿
  const herStroke = (pts, secs, o = {}) => her.q.push(Object.assign({ pts, secs, t: -(o.lead || 0.16), w: 0.7, col: INK_HER, k: 0 }, o));
  const tickAt = (q) => { const x = q.x + q.w / 2 + 6, y = q.y - 1; return [[-3.4, -0.4], [-2.2, 1], [-1, 2.8], [0.6, 0.2], [2.6, -3], [5.4, -6.2]].map(([a, b]) => ({ x: Math.min(97, x) + a, y: y + b })); };
  const strikeAt = (q, k = 0) => { const n = 22, x0 = q.x - q.w / 2 - 6, x1 = q.x + q.w / 2 + 7; return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return { x: lerp(x0, x1, u), y: q.y + (u - 0.5) * -5 + Math.sin(u * 9 + k) * 0.35 + k }; }); };
  function herTick(dt) {
    // 他手里的笔自己在走：她那只手在桌子那头跟着画同样的圈
    if (run.fight) { const f = run.fight, a = run.ans[f.i], k = 1 - Math.exp(-dt * 14); her.x += (15 + (f.at.x - a.x) * 0.42 - her.x) * k; her.y += (-7 + (f.at.y - a.y) * 0.3 - her.y) * k; her.h = 0.003; her.fast = 0; return; }
    if (her.word) {                                   // 正在写题
      const w = her.word; w.t += dt; const want = Math.min(w.chars.length, (w.secs ? w.t / w.secs : run.phase === 'write' ? run.pt / run.writeSecs : 1) * w.chars.length), i = Math.min(w.chars.length - 1, Math.floor(want)), c = w.chars[i], u = want - i;
      while (w.n < Math.floor(want) || (want >= w.chars.length && w.n < w.chars.length)) { const q = w.chars[w.n++]; both((x) => glyph(x, q.ch, q.x * K, q.y * K, q.size * K, makeRng(w.seed + w.n * 17))); dirty(); if (q.ch !== '「' && q.ch !== '」') S.play('write', { gain: -11 - Math.random() * 3, rate: 0.94 + Math.random() * 0.14, pan: (q.x - 50) / 130 }); }
      her.x = c.x + Math.sin(u * 17) * c.size * 0.32; her.y = c.y + Math.cos(u * 12.4) * c.size * 0.34; her.h = 0.0004 + 0.0022 * Math.max(0, Math.sin(u * 17 + 1)); her.fast = 1;
      if (w.n >= w.chars.length) her.word = null; return;
    }
    const s = her.q[0];
    if (s) {
      s.t += dt; if (s.t < 0) { const p = s.pts[0], k = 1 - Math.exp(-dt * 26); her.x += (p.x - her.x) * k; her.y += (p.y - her.y) * k; her.h = lerp(her.h, 0.004, k); her.fast = 1; return; }
      if (!s.on) { s.on = true; if (s.snd) S.play(s.snd, s.sndo || {}); if (s.start) s.start(); }
      const k = clamp(s.t / s.secs, 0, 1), e = s.even ? k : k * k * (3 - 2 * k), n = s.pts.length - 1, p = s.pts[Math.min(n, Math.floor(e * n))], q = s.pts[Math.min(n, Math.floor(e * n) + 1)], f = e * n % 1;
      if (!s.glyph) both((c) => { c.save(); c.scale(K, K); brush(c, s.pts, s.w, s.col, s.a || 0.94, s.k, e); c.restore(); }); s.k = e; dirty();
      her.x = lerp(p.x, q.x, f); her.y = lerp(p.y, q.y, f); her.h = 0.0003; her.fast = 1; if (k >= 1) { her.q.shift(); if (s.end) s.end(); } return;
    }
    her.fast = 0;
    if (her.rest) { const k = 1 - Math.exp(-dt * (her.off ? 13 : 6)); her.x += (her.rest.x - her.x) * k; her.y += (her.rest.y - her.y) * k; her.h += ((her.rest.h || 0.012) - her.h) * k; }
    // 等得不耐烦，笔尖一下一下点着纸
    if (run && run.phase === 'ask' && her.rest) { her.tapT = (her.tapT || 0) - dt * (0.7 + run.hurry * 2.6); if (her.tapT < 0) { her.tapT = 0.9; her.tapU = 0.22; } if (her.tapU > 0) { const b = her.tapU; her.tapU -= dt; her.h = 0.012 * Math.abs(Math.sin(her.tapU / 0.22 * 3.14)); if (b > 0.11 && her.tapU <= 0.11) { her.h = 0; S.play('tap', { gain: -19 + run.hurry * 9, pan: (her.x - 50) / 120 }); } } }
  }

  // ---- 每一页
  function putSlip(s, c, j) {
    const held = run.drag && run.drag.cover === c; s.userData.up = damp(s.userData.up || 0, held ? 1 : 0, 14, 1 / 60); const up = s.userData.up; s.position.copy(toWorld(c.x, c.y, 0.0022 + j * 0.0016 + up * 0.007)); s.rotation.set(clamp(c.vy, -3, 3) * 0.012 * up, -c.rot, clamp(-c.vx, -3, 3) * 0.012 * up); const ku = Math.round(up * 6); if (s.userData.ku !== ku) { s.userData.ku = ku; s.userData.bend(0.026 + 0.03 * up, 0.004 * up); }
  }
  function deal(i) {
    S.play('slide', { gain: -6 });
    // 上一张推到一边，压在底下。i 是 -1：一张空白的
    if (page) { const o = page, r = used % 2 ? 1 : -1; o.userData.go = { t: 0, from: o.position.clone(), r0: o.rotation.y, to: V(wide ? -0.40 - 0.05 * Math.random() : -0.34, TOP - 0.0016 + 0.0002 * (used % 5), wz(Hu * 0.5) - 0.03 + 0.06 * r * Math.random()), r1: 0.24 * r + (Math.random() - 0.5) * 0.2, secs: 0.5 }; }
    page = sheets[used++ % sheets.length]; const u = page.userData; u.go = null; page.visible = true; u.bend(0.012, 0); u.mat.color.set(0xffffff);
    u.b.drawImage(u.paper, 0, 0, u.cv.width, u.cv.height); u.id = i; if (i >= 0) printAnswers(u.b); u.c.drawImage(u.bk, 0, 0); dirty(); soak = null; u.jolt = 0;
    u.go = { t: 0, from: V(0.02 + 0.05 * (Math.random() - 0.5), TOP + 0.012, wz(Hu * 0.5) - (wide ? 0.42 : 0.5)), r0: 0.16 * (Math.random() - 0.5), to: V(0, TOP, wz(Hu * 0.5)), r1: 0, secs: 0.5 }; page.position.copy(u.go.from); page.rotation.set(0, u.go.r0, 0);
    her.word = null; her.q = []; her.off = false; her.rest = { x: 16, y: -5 };
    if (i < 0) return;
    run.covers.forEach((c, j) => { const s = slips[j]; s.userData.c = c; s.visible = true; const x = s.userData.c2 = s.userData.c2 || s.userData.cv.getContext('2d'), w = s.userData.cv.width, h = s.userData.cv.height, R = makeRng(c.kind * 9 + i); x.drawImage(X.draft[c.kind], 0, 0, w, h); x.save(); if (c.x < 50) { /* 字写在露出来的那一头 */ x.translate(w * 0.42, 0); } DRAFT[c.kind].forEach((t, k) => { let cx = 40; for (const ch of t) { glyph(x, ch, cx, 40 + k * 52, 38, R, INK_HER, 0.5); cx += 38 * T.wide1(ch) * 1.02 + 2; } }); x.restore(); s.userData.tex.needsUpdate = true; s.userData.from = c.x < 50 ? -46 : 46; });
    slips.forEach((s, j) => { if (j >= run.covers.length) { s.visible = false; s.userData.c = null; } });
    at(0.12, () => run.covers.forEach((c, j) => S.play('rub', { gain: -14, delay: j * 0.09, pan: c.x < 50 ? -0.6 : 0.6 })));
  }

  // ---- 她的反应
  const hold = (again) => { X.wait = !X.full; if (X.wait) at(0.1, again); return X.wait; };
  const E = {
    deal, phase(p) { if (p === 'write') { her.off = false; her.word = question(); lookAt = null; } if (p === 'ask') { her.rest = { x: 12, y: -4, h: 0.012 }; } },
    push() { S.play('palm', { gain: -12 }); }, lift() { S.play('tap', { gain: -13, rate: 0.7 }); }, rest() { me.lie = !!X.touch; S.play('lay', { gain: -9 }); }, letgo(h) { S.play('palm', { gain: -9, rate: 1.1, pan: h.side * 0.5 }); }, creep(h) { S.play('palm', { gain: -8, rate: 0.8, pan: h.side * 0.5 }); },
    grab() { S.play('rub', { gain: -12 }); }, drag(d) { X.rubT = (X.rubT || 0) + d; if (X.rubT > 13) { X.rubT = 0; S.play('rub', { gain: -13, rate: 0.9 + Math.random() * 0.25 }); } }, drop() { S.play('rub', { gain: -17, rate: 1.2 }); },
    ink(p) { S.play('tap', { gain: -21 }); dot(p); },
    line(d) { seg(d); if (d.forced) { me.x = d.b.x; me.y = d.b.y; } },
    // 没圈上：纸不收这一笔。墨洇开、退掉，笔被顶回来，闷闷的一声，她敲两下
    slip({ pts, real }) {
      soak = { pts, t: 0 }; me.spring = 1; S.play('palm', { gain: -3, rate: 0.55, lp: 520 }); S.play('tap', { gain: -8, rate: 0.5, lp: 900 }); WW.games.audio.vibrate?.(25); page.userData.jolt = Math.max(page.userData.jolt || 0, 0.22);
      if (!real) return; her.tapT = 0.01; at(0.3, () => { her.tapU = 0.22; }); lookAt = 'you'; at(0.9, () => { if (lookAt === 'you') lookAt = null; });
    },
    // 对的一个勾；错的划掉，越到后面划得越狠，最后连纸一起划破。判完了笔和手先撤，让他看清
    mark({ i, ok }) {
      X.knows = true;
      const q = run.ans[i], away = () => { her.off = true; her.rest = { x: -2, y: -17, h: 0.03 }; };
      if (ok) { herStroke(tickAt(q), 0.24, { lead: 0.16, w: 1.15, snd: 'tick', sndo: { gain: -3 }, end: away }); return; }
      const n = Math.min(3, 1 + (run.qi > 0) + (run.qi > 2 || run.wrong > 1)), hard = run.qi + (run.wrong > 1 ? 1 : 0);
      for (let k = 0; k < n; k++) herStroke(strikeAt(q, [0, 1.5, -1.2][k]), 0.14, { lead: k ? 0.07 : 0.24, w: 1.4 + 0.22 * hard, snd: 'strike', sndo: { gain: 1 + hard + k, rate: 1 - 0.05 * hard - 0.04 * k, n: 0 },
        start() { cam.kick = 0.5 + 0.2 * hard; cam.shake = Math.max(cam.shake, 0.3 + 0.12 * hard); page.userData.jolt = 0.4 + 0.2 * hard; lookAt = 'pen'; WW.games.audio.vibrate?.(20 + 15 * hard); },
        end() { if (k < n - 1) return; if (hard > 1) { tear(q, hard); S.play('snatch', { gain: -5 + hard, rate: 1.5 }); S.play('stab', { gain: -10 + 2 * hard, rate: 1.3 }); } away(); lookAt = null; at(0.4, () => { lookAt = 'you'; }); } });
    },
    // 时间到：一巴掌拍在纸上，把纸抽走
    late() { slamK = 1; at(0.13, () => { S.play('slam', { gain: 3 }); cam.shake = 0.7; cam.kick = -0.8; WW.games.audio.vibrate?.(60); }); lookAt = 'you'; if (run.wrong < 2) at(0.72, () => { S.play('snatch', { gain: -3 }); const u = page.userData; u.jolt = 0; u.go = { t: 0, from: page.position.clone(), r0: page.rotation.y, to: V(0.12, TOP + 0.02, wz(0) - 0.42), r1: -0.3, secs: 0.34 }; }); at(1.1, () => { lookAt = null; }); },
    yank(f) { S.play('creak', { gain: -4, rate: 0.9 + Math.random() * 0.4 }); S.play('rub', { gain: -5, rate: 0.7 }); cam.kick = 0.3 + 0.4 * f.pull; cam.shake = Math.max(cam.shake, 0.25); WW.games.audio.vibrate?.(35); },
    seize() { S.play('creak', { gain: -7, rate: 0.8 }); S.play('rise', { gain: -9 }); WW.games.audio.vibrate?.([30, 40, 30, 40, 60]); lookAt = 'pen'; },
    // 她那张脸还没编好就先别演：停在这儿等，不许到那一刻才现做
    last(o) { if (hold(() => E.last(o))) return; (o.id === 'behind' ? behind : holding)(o.i); },
    lost(o) { if (hold(() => E.lost(o))) return; ({ scrub, lunge, snuff })[o.kind](); },
  };
  function dot(p) { const c = ctx2(); c.fillStyle = `rgba(${INK_ME},.9)`; c.beginPath(); c.arc(p.x * K, p.y * K, 0.36 * K, 0, 7); c.fill(); dirty(); }
  function seg({ a, b, step }) {
    // 走得慢，墨重；走得快，墨细，偶尔露出纸的纹
    const c = ctx2(), dtt = Math.max(0.004, b.t - a.t), v = step / dtt, w = clamp(0.86 - v / 420, 0.42, 0.86); me.w = lerp(me.w || w, w, 0.35); c.lineCap = 'round'; c.strokeStyle = `rgba(${INK_ME},${clamp(0.97 - v / 1500, 0.72, 0.97)})`; c.lineWidth = me.w * K; const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, m0 = me.mid && me.mid.b === a ? me.mid : a; c.beginPath(); c.moveTo(m0.x * K, m0.y * K); c.quadraticCurveTo(a.x * K, a.y * K, m.x * K, m.y * K); c.stroke(); me.mid = { x: m.x, y: m.y, b };
    if (v < 14 && Math.random() < 0.3) { c.fillStyle = `rgba(${INK_ME},.5)`; c.beginPath(); c.arc(b.x * K, b.y * K, me.w * 0.62 * K, 0, 7); c.fill(); } dirty();
  }
  // 墨在纸上洇开，越洇越淡，最后只剩一点水印子
  let soak = null;
  function trace(c, pts, w, a) { c.strokeStyle = c.fillStyle = `rgba(${INK_ME},${a})`; c.lineCap = c.lineJoin = 'round'; c.lineWidth = w * K; c.beginPath(); if (pts.length < 3) { c.arc(pts[0].x * K, pts[0].y * K, w * 0.6 * K, 0, 7); c.fill(); return; } c.moveTo(pts[0].x * K, pts[0].y * K); for (const p of pts) c.lineTo(p.x * K, p.y * K); c.stroke(); }
  function dried() { if (!soak) return; const u = page.userData; trace(u.b, soak.pts, 3.4, 0.03); trace(u.b, soak.pts, 1.5, 0.045); u.c.drawImage(u.bk, 0, 0); dirty(); soak = null; }
  function soakTick(dt) {
    if (!soak) return; soak.t += dt; const k = soak.t / 0.7; if (k >= 1) { dried(); return; }
    const e = 1 - Math.pow(1 - k, 3), u = page.userData; u.c.drawImage(u.bk, 0, 0);
    trace(u.c, soak.pts, 0.8 + 5.4 * e, 0.15 * (1 - k)); trace(u.c, soak.pts, 0.8 + 3.0 * e, 0.26 * (1 - k)); trace(u.c, soak.pts, 0.8 + 1.1 * e, 0.92 * Math.pow(1 - k, 1.4)); dirty();
  }
  // 笔尖把纸划破：一道黑口子，两边翻起毛边
  function tear(q, hard) {
    const line = strikeAt(q, 0.4), n = line.length - 1, side = (seed, w0, w1) => { const R = makeRng(seed); return line.map((p, i) => ({ x: p.x + (R() - 0.5) * 0.9, y: p.y, d: (w0 + R() * w1) * Math.pow(Math.sin(Math.PI * clamp(i / n, 0.02, 0.98)), 0.5) * (0.7 + 0.15 * hard) })); };
    const slit = (c, up, dn, dy) => { c.beginPath(); up.forEach((p, i) => (i ? c.lineTo(p.x * K, (p.y - p.d + dy) * K) : c.moveTo(p.x * K, (p.y + dy) * K))); for (let i = n; i >= 0; i--) c.lineTo(dn[i].x * K, (dn[i].y + dn[i].d + dy) * K); c.closePath(); c.fill(); };
    both((c) => { c.fillStyle = 'rgba(70,54,36,.34)'; slit(c, side(3, 0.9, 1.1), side(4, 1.0, 1.2), 0.7); c.fillStyle = '#f8f4ea'; slit(c, side(3, 0.9, 1.1), side(4, 1.0, 1.2), 0); c.fillStyle = '#120c09'; slit(c, side(5, 0.25, 0.65), side(6, 0.3, 0.7), 0); }); dirty();
  }
  // 「数错了」写在圈的旁边
  function wrote(str, x, y, size, secs) { const a = [...str]; a.forEach((ch, i) => { const cx = x + (i + 0.5) * size, one = secs / a.length, pts = Array.from({ length: 9 }, (_, k) => ({ x: cx + Math.sin(k * 2.3) * size * 0.3, y: y + Math.cos(k * 1.7) * size * 0.32 })); herStroke(pts, one * 0.72, { lead: one * 0.28, glyph: true, even: true, snd: 'write', sndo: { gain: -5, rate: 0.85 }, end() { both((c) => glyph(c, ch, cx * K, y * K, size * K, makeRng(77 + i), INK_HER, 1)); dirty(); } }); }); }
  const blank = () => ({ x: wide ? 34 : 24, y: wide ? 67 : 121 });

  // ---- 重击一：他身后有几个人
  function behind(i) {
    const b = blank(); lookAt = 'pen'; her.rest = { x: b.x + 26, y: b.y - 4, h: 0.02 };
    at(0.35, () => wrote('数错了', b.x, b.y - 1, wide ? 9 : 13, 1.15));
    at(1.9, () => { lookAt = 'you'; S.air(-20, 0.8); });
    at(2.7, () => { lookAt = 'behind'; }); at(2.9, () => S.play('breath', { at: [0.32, 0, 0.55], gain: 3, wet: 0.2, n: 0 })); at(3.3, () => S.play('step', { at: [-0.7, -0.8, 1.6], gain: -5, n: 1 }));
    at(3.9, () => { flick = 0.55; S.play('flick', { gain: -4 }); }); at(4.42, () => { flick = 0; lampTo = lampK = 0; S.play('lampoff', { gain: 0 }); S.air(-34, 0.05); });
    at(4.62, () => S.play('chairback', { at: [0, 0, -1], gain: -1 })); for (let k = 0; k < 4; k++) at(4.9 + k * 0.2, () => S.play('step', { at: [Math.sin(k * 0.95) * 0.9, -0.6, -Math.cos(k * 0.95) * 0.9], gain: -5 + k, n: k }));
    // 灯再亮：对面的椅子空了
    at(5.35, () => { mode = 'gone'; X.chair.rotation.y = -0.55; X.chair.position.set(0.10, 0, -0.42); lampTo = lampK = 1; S.play('lampoff', { gain: -4, rate: 1.4 }); }); at(5.75, () => S.play('breath', { at: [0, 0.35, 0.25], gain: 2, wet: 0.1, n: 1, rate: 0.9 }));
    at(6.5, () => { S.cut(); }); at(6.62, () => hit('drop')); at(7.62, () => dark(0));
  }
  // ---- 重击二：现在是谁在握着笔
  function holding() {
    lookAt = 'you'; her.rest = null; at(0.5, () => { S.air(-24, 0.4); });
    at(0.95, () => { lampTo = lampK = 0; S.play('lampoff', { gain: 0 }); S.air(-36, 0.05); });
    at(1.25, () => S.play('scrub', { gain: -7, wet: 0.5 })); at(1.7, () => { S.play('hair', { gain: -8 }); S.play('breath', { at: [0, 0.05, -0.3], gain: 1, wet: 0.15, n: 1 }); });
    at(3.3, () => S.cut()); at(3.45, () => hit('grip')); at(4.6, () => dark(0));
  }
  // ---- 输了，三种来法轮着换
  // 一、狠狠划掉一整片，把笔扎进纸里，再抬脸
  function scrub() {
    const n = 46, pts = []; for (let k = 0; k <= n; k++) { const u = k / n; pts.push({ x: 50 + (k % 2 ? 1 : -1) * lerp(20, 34, u) + Math.sin(k * 3) * 3, y: Hu * (0.42 + 0.28 * u) + Math.sin(k * 5) * 3 }); }
    const fine = []; pts.forEach((p, k) => { if (k) for (let j = 1; j <= 4; j++) fine.push({ x: lerp(pts[k - 1].x, p.x, j / 4), y: lerp(pts[k - 1].y, p.y, j / 4) }); });
    her.off = false; lookAt = 'pen'; at(0.25, () => herStroke(fine, 1.85, { lead: 0.1, w: 1.5, even: true, a: 0.86, snd: 'scrub', sndo: { gain: 2 } })); at(0.2, () => { lean = 0.9; }); at(0.8, () => { cam.shake = 0.18; }); at(1.4, () => { cam.shake = 0.3; });
    at(2.2, () => { S.cut(); her.q = []; lookAt = 'you'; }); at(2.62, () => hit('stab')); at(3.55, () => dark(0));
  }
  // 二、像是还有一次：换一张新纸，同一道题又从头写起。写到一半，直接扑过来
  function lunge() {
    lean = 0.05; lookAt = null; at(0.2, () => { deal(-1); }); at(0.95, () => { const w = question(); w.secs = w.chars.length * 0.15; her.word = w; });
    const half = 0.95 + 0.15 * Math.max(3, Math.min(8, run.q.q.length * 0.55)); at(half, () => { her.word = null; hit('lunge'); }); at(half + 0.95, () => dark(0));
  }
  // 三、她把笔搁下，就看着他。灯自己灭了；再亮的时候，她的脸就贴在他面前的纸上
  function snuff() {
    her.off = true; her.rest = { x: 8, y: -7, h: 0.0 }; lookAt = 'you'; lean = 0.35; at(0.25, () => { S.play('lay', { gain: -4 }); S.air(-24, 0.6); });
    at(1.15, () => { flick = 0.4; S.play('flick', { gain: -4 }); }); at(1.55, () => { flick = 0; lampTo = lampK = 0; black = blackT = 1; S.play('lampoff', { gain: 0 }); S.air(-36, 0.05); });
    at(1.95, () => S.play('chairback', { at: [0, 0, -1], gain: -6, rate: 0.9 })); at(2.35, () => S.play('rub', { at: [0.15, -0.2, -0.5], gain: -1, rate: 0.6 })); at(2.65, () => S.play('hair', { at: [0, -0.1, -0.35], gain: -2 })); at(2.85, () => S.play('breath', { at: [0, -0.05, -0.2], gain: 3, wet: 0.1, n: 1 }));
    const wait = 3.35 + Math.random() * 0.4; at(wait - 0.1, () => S.cut()); at(wait, () => hit('lie')); at(wait + 0.95, () => dark(0));
  }
  function dark(sec = 0) { blackT = 1; if (!sec) black = 1; S.cut(); S.play('lampoff', { gain: -2 }); mode = 'play'; at(0.02, () => { face = null; cam.cut = null; X.scary(false); rig.unc.noBlink = false; stabK = 0; }); }

  // 重击：这一帧画面切过去，声音同一帧响
  function hit(kind) {
    face = { kind, t: 0 }; mode = 'hit'; lampK = lampTo = 1; black = blackT = 0; flick = 0; X.scary(true); cam.shake = 1.2; X.hits = (X.hits || 0) + 1; X.hitAt = clock;
    X.setFace(kind, true); S.ink(0); S.play('hit', { n: kind === 'stab' || kind === 'lunge' ? 1 : 0, gain: 5, wet: 0.5, rate: kind === 'lunge' ? 1.12 : kind === 'lie' ? 0.9 : 1 });
    if (kind === 'stab' || kind === 'lunge') S.play(kind === 'stab' ? 'stab' : 'slam', { gain: 4 }); WW.games.audio.vibrate?.([180, 40, 260]);
  }
  X.hit = hit;
  // 五张脸各是一个机位：倒挂下来、贴在笔后面、从纸面上抬起来、扑过来、侧着脸趴在纸上
  X.setFace = (kind, snap) => {
    const F = X.F[kind]; X.poseFace(kind); if (snap) { rig.snapAll(pose); rig.resetPhysics(); for (let i = 0; i < 40; i++) { hairTick(); rig.update(pose, 1 / 60); } } const e = rig.eyeWorld('left').add(rig.eyeWorld('right')).multiplyScalar(0.5);
    // 窄屏上退到两只眼睛都在画面里为止（贴近以后剩下六成远）
    const safe = g.safe(), half = Math.tan(F.fov * Math.PI / 360), span = Math.abs(Math.sin(F.roll)) > 0.7 ? half : half * W.size.aspect, d = Math.max(F.d, 0.082 / span / 0.62) * (safe ? 1.5 : 1); cam.cut = { eye: e, d, F, t: 0 }; X.stare = V(e.x + F.dx, e.y + F.up, e.z + d * 0.66);
  };
  X.F = {
    drop: { d: 0.31, up: 0.03, roll: Math.PI, fov: 46, dx: 0.0, lift: 0.0, lx: 0.16, ly: 0.20, lz: 0.10 },
    grip: { d: 0.42, up: -0.03, roll: 0.09, fov: 46, dx: -0.03, lift: -0.05, lx: 0.20, ly: -0.20, lz: 0.10 },
    stab: { d: 0.46, up: -0.02, roll: -0.05, fov: 48, dx: 0.0, lift: -0.07, lx: -0.20, ly: -0.12, lz: 0.12 },
    lunge: { d: 0.27, up: 0.02, roll: 0.30, fov: 50, dx: 0.015, lift: -0.012, lx: 0.18, ly: -0.16, lz: 0.10 },
    lie: { d: 0.38, up: 0.0, roll: 1.32, fov: 46, dx: 0.0, lift: -0.02, lx: -0.05, ly: 0.20, lz: 0.12 },
  };
  const handR = (P2, p) => { const h = P2.R; h.eff = 'pen'; h.a1 = 'pen'; h.a2 = 'p'; h.d1.set(0.28, -0.74, 0.56).normalize(); h.d2.set(0.62, -0.72, -0.1).normalize(); h.pole.set(-0.46, -0.70, -0.54); h.grip = 'pen'; h.pos.copy(p); };
  const handFlat = (h, s, p, grip = 'desk_brace') => { h.eff = 'palm'; h.a1 = 'f'; h.d1.set(-0.22 * s, -0.05, 1).normalize(); h.a2 = 'p'; h.d2.set(0, -1, 0); h.pole.set(0.46 * s, -0.70, -0.54); h.grip = grip; h.pos.copy(p); };
  X.poseFace = (kind) => {
    const P2 = pose; P2.noise = 0.15; P2.still = 1; P2.blink = false; P2.fixate = 'lock'; P2.expr.happy = P2.expr.relaxed = P2.expr.sad = 0; P2.expr.surprised = 0.0; P2.lid = 0; P2.mouth = 0; P2.breath = 0.2;
    P2.hip.set(0, 0, 0); P2.headFollow = 0.96; P2.head.set(0, 0, 0);
    if (kind === 'drop') { P2.lean.set(0.05, 0, 0); P2.gaze.set(0, 1.42, 1.4); handFlat(P2.R, -1, V(-0.18, 1.02, 0.2)); handFlat(P2.L, 1, V(0.18, 1.02, 0.2)); P2.penHeld = 0; }
    if (kind === 'grip') { P2.lean.set(0.5, 0, 0.04); P2.gaze.set(0, 1.25, 1.3); P2.penHeld = 1; handR(P2, wide ? V(-0.025, 1.315, 0.365) : V(0.004, 1.325, 0.36)); P2.R.d1.set(0.25, -0.9, 0.1).normalize(); handFlat(P2.L, 1, V(0.17, 1.018, 0.42)); }
    if (kind === 'lunge') { P2.lean.set(0.92, 0, 0.05); P2.hip.set(0, -0.02, 0.10); P2.gaze.set(0, 1.12, 1.4); P2.penHeld = 1; handR(P2, V(-0.20, 1.03, 0.66)); handFlat(P2.L, 1, V(0.20, 1.018, 0.56), 'splay'); }
    if (kind === 'lie') { P2.lean.set(1.24, 0, 0.04); P2.hip.set(0, -0.12, 0.04); P2.gaze.set(0, 1.06, 1.3); P2.penHeld = 1; handR(P2, V(-0.20, 1.004, 0.46)); handFlat(P2.L, 1, V(0.18, 1.018, 0.44)); }
    if (kind === 'stab') { P2.lean.set(1.24, 0, -0.06); P2.hip.set(0, -0.10, 0.03); P2.gaze.set(0, 1.12, 1.3); P2.penHeld = 1; handR(P2, V(-0.10, 1.004, 0.60)); handFlat(P2.L, 1, V(0.16, 1.018, 0.44)); }
  };

  // ---- 平常的姿势：一直坐在对面，越来越低，越来越近
  function herPose(dt) {
    const P2 = pose; P2.penHeld = 1; P2.blink = true; P2.breath = 1; P2.still = near > 0.55 ? 0.7 : 0.15; P2.noise = 1 - 0.5 * near; P2.mouth = 0; P2.expr.happy = 0; P2.expr.surprised = 0;
    const penW = toWorld(her.x, her.y, her.h), reach = clamp((penW.z - 0.34) / 0.26, 0, 1);
    // 横屏的画面矮，她得趴得更低，脸才进得来；竖屏上头有的是地方
    const pn = wide ? 0.95 * (1 - Math.pow(1 - near, 2.6)) : Math.min(near, 0.84), nl = Math.pow(pn, 0.72); P2.hip.set(0, -0.05 * nl, 0.02 + 0.08 * nl); P2.lean.set(0.18 + 0.72 * nl + 0.16 * reach * (her.fast ? 1 : 0.3) * (1 - pn), -0.05 * clamp(-penW.x * 4, -1, 1), 0.03 * Math.sin(clock * 0.6)); P2.head.set(0.02 + 0.05 * near, 0, 0.05 * Math.sin(clock * 0.43) + 0.07 * pn);
    handR(P2, penW); P2.R.hl = her.fast ? 0.022 : 0.07;
    const h = run && run.hands[0], h2 = run && run.hands[1], home = wide ? V(0.26, 1.018, 0.23) : V(0.22, 1.018, 0.2);
    if (slamK > 0) { slamK = Math.max(0, slamK - dt * 0.9); const u = 1 - slamK, up = u < 0.1 ? smooth(0, 0.1, u) * 0.16 : u < 0.13 ? 0.16 * (1 - (u - 0.1) / 0.03) : 0; handFlat(P2.L, 1, toWorld(56, Hu * 0.42, 0.016 + up), 'splay'); P2.L.hl = 0.012; P2.lean.x += 0.18; }
    else if (h && (h.on || h.y > 0 || (run.drag && run.drag.hand === h))) { handFlat(P2.L, 1, toWorld(h.x + 2, h.y - 3, 0.015)); P2.L.hl = 0.03; }
    else { handFlat(P2.L, 1, home); P2.L.hl = 0.09; }
    // 第四道写字的那只手也压下来
    if (h2 && (h2.on || h2.y > 0) && !her.fast && !her.q.length) { const q = toWorld(h2.x, h2.y, 0.006); handR(P2, q); P2.R.hl = 0.04; }
    const g1 = lookAt === 'pen' ? penW : lookAt === 'you' ? camera.position : lookAt === 'behind' ? V(camera.position.x + 0.42, camera.position.y + 0.12, camera.position.z + 0.3) : null, watch = run && run.phase === 'ask' && (near > 0.2 || run.hurry > 0.35);
    if (g1) { P2.gaze.copy(g1); P2.headFollow = lookAt === 'pen' ? 0.7 : 0.94; P2.fixate = 'lock'; } else if (watch) { P2.gaze.copy(camera.position); P2.headFollow = 0.35 + 0.6 * smooth(0.2, 0.6, near); P2.fixate = near > 0.5 ? 'lock' : 'auto'; } else { P2.gaze.copy(penW); P2.headFollow = 0.6; P2.fixate = 'auto'; }
    P2.lid = near > 0.55 && !g1 ? 0.0 : 0.05; rig.unc.noBlink = near > 0.62;
  }
  // 头发：凑近了从肩上滑下来，搭在纸上；倒挂的时候往头顶那边垂
  function hairTick() {
    const up = mode === 'hit' && face.kind === 'drop'; rig.hairFront = mode === 'hit' ? (up || face.kind === 'lie' || face.kind === 'lunge' ? 0 : 0.35) : 0.75 * smooth(0.25, 0.85, near); rig.hairFall = up ? 1 : 0;
    if (up !== !!X.hairUp) { X.hairUp = up; rig._hairKey = null; } if (up) { rig._applyHairBack(); for (const h of rig._hairAll) { h.dirSet.set(0, 1, 0); h.s.gravityDir.set(0, 1, 0); h.s.gravityPower = 3.2; h.s.stiffness = 0.05; } }
  }
  // 着色器要真画一次才算编好，一套要大半秒。所以一件一件来：每件单独画进一张小图里，等显卡做完、让出几帧再画下一件；没编好的先不上场（放在第 1 层，镜头只看第 0 层）
  // 先是桌子和纸，再是她的身子和脸：他看着开局卡、灯底下还没有人的时候编。出事时的眼睛和泪痕排在最后，趁头两题发纸、写题、判分的空当编，他正圈着的时候不编
  X.warm = () => {
    const GPU = W.renderer, gl = GPU.getContext(), eye = camera.clone(), jobs = { desk: [], body: [], face: [], scary: [] }, nap = (ms) => new Promise((r) => setTimeout(r, ms)), gone = () => W.dead || gl.isContextLost(); eye.layers.set(2); GPU.debug.checkShaderErrors = false;
    X.asp = W.size.aspect; fit(); for (const s of [sheets[0], slips[0]]) { s.position.copy(toWorld(50, 40)); s.userData.c.drawImage(s.userData.paper || X.draft[0], 0, 0); } herPose(0.016); rig.snapAll(pose); rig.update(pose, 1 / 60);
    const hers = new Set(), all = []; rig.vrm.scene.traverse((o) => { if (o.isMesh) hers.add(o); }); scene.traverse((o) => { if (o.isLight) o.layers.enable(2); else if (o.isMesh) all.push(o); });
    const cold = (o) => { o.layers.set(1); return o; }, warm = (list) => { for (const o of list) o.layers.set(0); }, parts = (o) => (Array.isArray(o.material) ? o.geometry.groups.map((_, k) => [o, k]) : [[o, -1]]), top = (o) => { while (o.parent !== scene) o = o.parent; return o; };
    const papers = new Set([...sheets, ...slips]), first = new Set([sheets[0], slips[0]]), props = [], kit = [];
    for (const o of all) { if (hers.has(o)) { cold(o); if (/Shoes/.test(nameOf(o))) continue; const to = FACE.test(nameOf(o)) ? jobs.face : jobs.body; for (const p of parts(o)) to.push([p]); } else if (papers.has(top(o))) { if (first.has(top(o))) jobs.desk.push([[o, -1]]); } else if (top(o) === X.pen) kit.push([o, -1]); else if (o === X.desk || o === X.wall) jobs.desk.push([[o, -1]]); else if (top(o) === X.chair) kit.push([o, -1]); else props.push([cold(o), -1]); }
    jobs.desk.push(kit); jobs.body.push(props); jobs.scary = jobs.face.slice();
    const tiny = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 2 });
    // 只画这几件：别的都不在第 2 层。藏着的先掀开，画完原样放回去
    const only = (job, fn) => { const back = []; for (const [o, k] of job) { const l = o.layers.mask, c = o.frustumCulled, gs = o.geometry.groups; o.layers.enable(2); o.frustumCulled = false; if (k >= 0) o.geometry.groups = [gs[k]]; back.push(() => { o.layers.mask = l; o.frustumCulled = c; o.geometry.groups = gs; }); for (let q = o; q; q = q.parent) if (!q.visible) { const v = q; v.visible = true; back.push(() => { v.visible = false; }); } } GPU.setRenderTarget(tiny); fn(); GPU.setRenderTarget(null); while (back.length) back.pop()(); };
    const dress = (on) => { if (X.scared && mode === 'hit') return; X.scary(on); };
    const go = async (name) => {
      const list = jobs[name], sc = name === 'scary';
      for (let i = 0; i < list.length; i++) {
        while ((X.meeting || run && run.phase === 'ask') && !gone()) await nap(60); if (gone()) return;
        if (sc) dress(true); if (i % 3 === 0) for (const q of list.slice(i, i + 3)) only(q, () => { for (const [o] of q) GPU.compile(o, eye, scene); }); if (sc) dress(false);
        while (!gone() && GPU.info.programs.some((p) => !p.isReady())) await nap(8); if (gone()) return;
        if (sc) dress(true); only(list[i], () => GPU.render(scene, eye)); if (sc) dress(false);
        const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await nap(16); while (!gone() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED); if (gone()) return; gl.deleteSync(f);
      }
    };
    X.desked = go('desk'); X.desked.then(() => go('body')).then(() => go('face')).then(() => { warm([...jobs.body, ...jobs.face].flat().map((p) => p[0])); X.head = true; return go('scary'); }).then(() => { tiny.dispose(); X.full = true; });
  };
  X.scary = (on) => {
    if (on === X.scared) return; X.scared = on; const safe = g.safe();
    if (on && !safe) { rig.setRealEyes(X.iris, 3); rig.setTears(true); } else if (on) rig.setIrisWarp(0.86, 0, 0.42, 'cut'); else { rig.setTears(false); rig.setRealEyes(null, 0); rig.setIrisWarp(null); }
    if (rig.mats.iris) { rig.mats.iris.alphaTest = on && !safe ? 0.5 : X.iris0; rig.mats.iris.needsUpdate = true; }
  };

  // ---- 每一帧
  function sheetsTick(dt) {
    // 笔划得太狠，纸跟着一震，翘起来又落下
    if (page && page.userData.jolt > 0 && !page.userData.go) { const u = page.userData; u.jolt = Math.max(0, u.jolt - dt * 2.6); const j = u.jolt * u.jolt; page.position.set((Math.random() - 0.5) * 0.007 * j, TOP + 0.002 * j, wz(Hu * 0.5) + (Math.random() - 0.5) * 0.004 * j); page.rotation.y = (Math.random() - 0.5) * 0.02 * j; u.bend(0.012 + 0.03 * j, 0.006 * j); }
    for (const s of sheets) { const o = s.userData.go; if (!o) continue; o.t += dt; const k = clamp(o.t / o.secs, 0, 1), e = 1 - Math.pow(1 - k, 3); s.position.lerpVectors(o.from, o.to, e); s.position.y = lerp(o.from.y, o.to.y, k) + Math.sin(k * Math.PI) * 0.01; s.rotation.y = lerp(o.r0, o.r1, e); if (k >= 1) s.userData.go = null; }
    if (run) run.covers.forEach((c) => { const j = slips.findIndex((s) => s.userData.c === c), s = slips[j]; if (!s) return; const z = run.covers.indexOf(c); putSlip(s, c, z); if (run.phase === 'slide') s.position.x += s.userData.from * U * Math.pow(1 - clamp((run.pt - 0.14) / 0.46, 0, 1), 3); });
    if (run && (run.phase === 'last' || run.phase === 'lost' || run.phase === 'slam')) for (const s of slips) { s.userData.off = (s.userData.off || 0) + dt; if (s.userData.c && s.userData.off > 0.1) s.position.x += (s.userData.c.x < 50 ? -1 : 1) * smooth(0.1, 0.5, s.userData.off) * 0.2; } else for (const s of slips) s.userData.off = 0;
  }
  // 笔杆往哪边斜：平常像右手拿着；手指按在屏幕上时往右上斜，露在手指旁边；没人拿的时候平躺在桌上
  const LEAN = { pc: V(0.44, 0.62, 0.64).normalize(), touch: V(0.70, 0.62, -0.20).normalize() }, TILT = [LEAN.pc, V(0.78, 0.60, 0.14).normalize(), V(-0.74, 0.62, 0.26).normalize(), V(0.10, 0.62, 0.78).normalize(), V(-0.30, 0.62, 0.72).normalize(), V(0.72, 0.62, -0.30).normalize()], ax = LEAN.pc.clone(), YUP = V(0, 1, 0);
  // 笔杆在画面上压着纸的哪一截
  const tailOn = (x, y, a) => { const t = toWorld(x, y, 0.012).addScaledVector(a, 0.146), c = camera.position, k = (c.y - TOP) / Math.max(0.05, c.y - t.y); return { x: (c.x + (t.x - c.x) * k) / U + 50, y: (c.z + (t.z - c.z) * k - zTop) / U }; };
  // 他停下来想的时候，笔退到不压字的地方，换个角度搁着
  function clearOf(x, y) {
    const mark = run.phase === 'mark', hs = run.hands.filter((h) => h.on), key = `${run.qi}|${mark}|${hs.length}|${x.toFixed(1)}|${y.toFixed(1)}`; if (X.clear && X.clear.key === key) return X.clear;
    const box = run.ans.map((a) => [a.x - a.bw / 2, a.y - a.bh / 2, a.x + a.bw / 2, a.y + a.bh / 2]); box.push([run.ask.x, run.ask.y - run.ask.size * 0.6, run.ask.x + T.widthOf(run.q.q) * run.ask.size * 1.03, run.ask.y + run.ask.size * (run.q.quote ? 1.6 : 0.6)]);
    for (const h of hs) box.push([h.tx - 10, h.ty - 12, h.tx + 10, h.ty + 9]);        // 也别插进她手背里
    if (mark) { const a = run.ans[run.picked]; box.push([a.x - a.bw / 2 - 9, a.y - a.bh / 2 - 8, a.x + a.bw / 2 + 15, a.y + a.bh / 2 + 7]); }        // 勾和圈也别压着
    const on = (px, py, pad) => box.some((b) => px > b[0] - pad && px < b[2] + pad && py > b[1] - pad && py < b[3] + pad); let best = null;
    for (let r = 0; r <= 42; r += 3) for (let k = 0; k < (r ? 10 : 1); k++) {
      const nx = x + Math.cos(k * 0.628) * r, ny = y + Math.sin(k * 0.628) * r; if (on(nx, ny, 1.2)) continue;
      TILT.forEach((a, i) => { const t = tailOn(nx, ny, a); let hit = 0; for (let j = 1; j <= 10; j++) if (on(lerp(nx, t.x, j / 10), lerp(ny, t.y, j / 10), 1.6)) hit++; const cost = hit * 4 + r * 0.5 + i * 0.6; if (!best || cost < best.cost) best = { cost, x: nx, y: ny, a }; });
    }
    return (X.clear = Object.assign(best || { x, y, a: LEAN.pc }, { key }));
  }
  function penTick(dt) {
    const pen = X.pen; pen.visible = mode === 'dark' || !!retryRes || mode === 'play' && !X.handed; if (!pen.visible) return;
    const f = run && run.fight, busy = me.down || me.drag || me.lift; let x = f ? f.at.x : me.x, y = f ? f.at.y : me.y, want = LEAN.pc, k = busy ? 26 : 9;
    if (Math.hypot(me.x - (me.lx || 0), me.y - (me.ly || 0)) > 0.4 || busy) { me.lx = me.x; me.ly = me.y; me.still = 0; } else me.still = (me.still || 0) + dt;
    if (me.lie) { want = wide ? V(0.24, 0.004, 0.97) : V(0.99, 0.004, 0.14); }
    else if (f) { const h = f.hand; want = h ? V(0.44 + clamp((h.x - f.at.x) * 0.03, -0.9, 0.9), 0.62 - 0.2 * f.pull, 0.5 + clamp((h.y - f.at.y) * 0.03, -0.9, 0.9)) : V(0.2, 0.9, 0.2); }
    else if (busy && X.touch) want = LEAN.touch;
    else if (!busy && run && run.ans && me.still > (run.phase === 'mark' ? 0.02 : 0.3) && x > -2 && x < 102 && y > 0 && y < Hu + 4) { const c = clearOf(x, y); x = c.x; y = c.y; want = c.a; }
    me.spring = damp(me.spring || 0, 0, 7, dt); const sp = me.spring;
    me.h = damp(me.h, me.lie ? 0.0042 : me.lift ? 0.034 : me.drag ? 0.05 : me.down ? 0 : 0.012, me.lift ? 12 : 22, dt); me.sx = damp(me.sx == null ? x : me.sx, x, me.down ? 60 : me.still > 0.3 ? 8 : 24, dt); me.sy = damp(me.sy == null ? y : me.sy, y, me.down ? 60 : me.still > 0.3 ? 8 : 24, dt);
    pen.position.copy(toWorld(me.sx + sp * 7, me.sy + sp * 4, me.h + 0.05 * sp * (1 - sp) * 2 + 0.018 * sp));
    const j = f ? 0.05 + 0.16 * f.pull : 0, vx = clamp((x - me.sx) * 0.03, -0.3, 0.3), vy = clamp((y - me.sy) * 0.03, -0.3, 0.3);
    ax.lerp(want, 1 - Math.exp(-dt * k)).normalize(); pen.quaternion.setFromUnitVectors(YUP, V(ax.x - vx + (Math.random() - 0.5) * j + sp * 0.5, ax.y, ax.z - vy + (Math.random() - 0.5) * j).normalize());
  }
  function lights(dt) {
    let k = lampK; if (flick > 0) k *= Math.random() < 0.45 ? 0.12 + Math.random() * 0.3 : 0.8 + Math.random() * 0.2; else k *= 1 - 0.03 * Math.random() * near; lampK = damp(lampK, lampTo, 30, dt);
    const hitK = mode === 'hit'; L.lamp.intensity = L.base.lamp * k * (1 - 0.16 * near) * (hitK ? (face.kind === 'stab' ? 0.55 : 0.12) : 1); L.bounce.intensity = L.base.bounce * k * (1 + 1.1 * near) * (hitK ? 0.15 : 1); L.rim.intensity = L.base.rim * (0.4 + 0.6 * k) * (hitK ? 0.5 : 1); if (L.amb) L.amb.intensity = X.amb * (0.12 + 0.88 * k) * (hitK ? 0.22 : 1); L.gone.intensity = mode === 'gone' && run ? 1.1 * k : 0; X.wall.material.color.setHex(0x39404e).multiplyScalar(0.25 + 0.75 * k);
    if (hitK && cam.cut) { const F_ = cam.cut.F, e = cam.cut.eye; L.face.position.set(e.x + F_.lx, e.y + F_.ly, e.z + F_.lz); L.face.intensity = X.faceK * (0.86 + 0.14 * Math.random()); } else L.face.intensity = 0;
  }
  function camTick(dt) {
    const b = cam.base; if (!b) return; cam.shake = Math.max(0, cam.shake - dt * (mode === 'hit' ? 1.5 : 2.4)); cam.kick = damp(cam.kick, 0, 7, dt); const s = cam.shake * cam.shake * (g.safe() ? 0.3 : 1), rx = (Math.random() - 0.5) * s, ry = (Math.random() - 0.5) * s;
    if (cam.cut) {
      const c = cam.cut, F = c.F; c.t += dt; const push = c.d * (1 - 0.34 * (1 - Math.exp(-c.t * 7)) - 0.08 * c.t), dropIn = F.roll > 3 ? 0.05 * Math.exp(-c.t * 16) : 0;
      camera.position.set(c.eye.x + F.dx + rx * 0.02, c.eye.y + F.up + dropIn + ry * 0.02, c.eye.z + push); camera.up.set(0, 1, 0); camera.lookAt(c.eye.x + rx * 0.02, c.eye.y + F.lift + dropIn, c.eye.z); camera.rotateZ(F.roll + rx * 0.12); setFov(F.fov); return;
    }
    // 他自己的头：跟着笔轻轻偏；她凑近了，他往后缩一点
    cam.sx = damp(cam.sx, (me.x - 50) / 50, 2.2, dt); cam.sy = damp(cam.sy, (me.y - Hu / 2) / Hu, 2.2, dt); const n = near; cam.up = damp(cam.up || 0, mode === 'gone' && run ? 1 : 0, 3.4, dt); const lk = cam.up * (wide ? 0.8 : 0.6);
    camera.position.set(b.pos.x + cam.sx * 0.012 + rx * 0.014, b.pos.y + 0.035 * n + Math.sin(clock * 1.1) * 0.0016 + cam.kick * 0.012 + ry * 0.014, b.pos.z + 0.05 * n + 0.004 * Math.sin(clock * 0.7)); camera.up.set(0, 1, 0);
    camera.lookAt(b.look.x + cam.sx * 0.008, b.look.y + (wide ? 0.05 : 0.04) * n + 0.10 * lk, b.look.z - 0.36 * lk + cam.sy * 0.008 - (wide ? 0.115 : 0.07) * n); camera.rotateZ(rx * 0.05); setFov(b.fov + (wide ? 10 : 6) * n);
  }
  function setFov(f) { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; } camera.updateProjectionMatrix(); }

  X.amb = 0.42; X.faceK = 0.14;
  W.onTick((dt) => {
    if (dt <= 0) return; clock += dt; X.clock = clock;
    if (X.asp !== W.size.aspect) { const w0 = wide, first = X.asp == null; X.asp = W.size.aspect; if (first || (W.size.aspect > 0.95) !== w0) { if (!run || run.result) fit(); else frame(); } else frame(); }
    if (run && !run.result && X.live) { if (bot) bot(); if (!X.wait) run.tick(dt); if (run.result) over(run.result); }
    for (const q of due.filter((x) => x.at <= clock)) { due.splice(due.indexOf(q), 1); q.fn(); }
    // 笔的沙沙声
    if (run) { const s = run.stroke, n = s ? s.length : 0; if (n > (X.n0 || 0) && X.n0) { const a = s[Math.max(0, X.n0 - 1)], b = s[n - 1]; me.v = Math.hypot(b.x - a.x, b.y - a.y) / dt; } else me.v = damp(me.v, 0, 30, dt); X.n0 = n; if (!bot) { me.down = !!s && !run.fight; me.drag = !!run.drag; me.lift = run.lift; if (run.fight) { me.x = run.fight.at.x; me.y = run.fight.at.y; } run.at = { x: clamp(me.x, 8, 92), y: clamp(me.y, 20, Hu - 6) }; } if (bot && s && n) { me.lie = false; me.x = s[n - 1].x; me.y = s[n - 1].y; me.down = true; } else if (bot) { me.down = false; const d = run.drag; if (d && d.cover) { me.x = d.lx; me.y = d.ly; me.drag = true; } else me.drag = !!d; } S.ink(run.stroke ? me.v : 0); }
    const want = run && mode === 'play' ? (lean != null ? lean : run.near) : 0; near = damp(near, Math.max(want, X.nearMin || 0), want > near ? 2.6 : 3.2, dt); X.near = near;
    const nk = Math.floor(near * 5); if (nk > (X.nk || 0) && run && run.phase === 'ask') { S.play('lean', { gain: -15 + nk * 1.6 }); if (nk >= 3) S.play('hair', { gain: -16 + nk }); } X.nk = nk;
    if (run && run.phase === 'ask' && run.qi < 5) { X.beat = (X.beat || 0) - dt * (0.8 + run.hurry * 1.3 + near * 0.5); if (X.beat < 0) { X.beat = 1; if (run.hurry > 0.45) S.play('heart', { gain: -20 + 14 * run.hurry }); } if (near > 0.6) { X.br = (X.br || 0) - dt; if (X.br < 0) { X.br = 2.9; S.play('breath', { at: [0.05, 0.1, -0.5], gain: -12 + near * 8, wet: 0.2 }); } } }
    if (run && mode !== 'hit') { soakTick(dt); herTick(dt); }
    if (mode === 'hit') { X.poseFace(face.kind); if (X.stare) pose.gaze.copy(X.stare); face.t += dt; } else herPose(dt);
    const away = mode === 'gone' || mode === 'dark'; rig.vrm.scene.visible = !away; X.chair.visible = mode !== 'dark'; rig.mug.visible = mode !== 'dark'; const mine = mode === 'hit' && face.kind === 'grip'; rig.pen.visible = !away && !mine;
    hairTick(); rig.update(pose, dt); 
    sheetsTick(dt); penTick(dt); if (mine) { X.pen.visible = true; const q = rig.pen.quaternion; X.pen.quaternion.copy(q); X.pen.position.copy(rig.penTipWorld()); } lights(dt); camTick(dt); X.tipTick(); if (P.root.classList.contains('is-hit') !== (mode === 'hit')) P.root.classList.toggle('is-hit', mode === 'hit');
    if (black !== blackT) black = blackT; W.post.uFade.value = Math.max(black, X.fadeIn = Math.max(0, (X.fadeIn || 0) - dt * 2.2)); W.post.uShake.value = mode === 'hit' ? 0.34 * Math.max(0, 1 - face.t * 2.6) * (g.safe() ? 0.2 : 1) : 0; W.post.uVig.value = 0.5 + 0.28 * near;
    if ((X.lv = (X.lv || 0) + dt) > 0.5) { X.lv = 0; S.level(); }
  });

  // ---- 收尾：灯亮回来，对面没有人，纸上是她判的分
  function settle(r) {
    run = X.run = null; due = []; mode = 'gone'; lampTo = lampK = 1; black = blackT = 0; X.fadeIn = 1; near = 0; cam.cut = null; cam.shake = 0; face = null; X.scary(false); lookAt = null; for (const s of slips) { s.visible = false; s.userData.c = null; }
    for (const s of sheets) { s.visible = false; s.userData.go = null; } page = sheets[used++ % sheets.length]; const u = page.userData, c = u.c; page.visible = true; page.position.copy(V(0, TOP, wz(Hu * 0.5))); page.rotation.set(0, 0.03, 0); u.bend(0.012, 0); c.drawImage(u.paper, 0, 0, u.cv.width, u.cv.height); c.save(); c.scale(K, K);
    // 前四道：对的一个勾，错的一道杠；底下一个分数，拉两条线，像发下来的卷子
    const n = r.marks.length, gap = wide ? 17 : 21, x0 = 50 - gap * (n - 1) / 2, y0 = wide ? 21 : 38, R = makeRng(9);
    r.marks.forEach((ok, i) => { const x = x0 + i * gap, y = y0 + (R() - 0.5) * 2; brush(c, ok ? [[-5, -0.5], [-3.4, 1.6], [-1.6, 4.4], [0.6, 0.2], [3.4, -5], [6.4, -9]].map(([a, b]) => ({ x: x + a, y: y + b })) : [[-5, -4.6], [-2.4, -2.2], [0, 0.2], [2.6, 2.6], [5.2, 4.8]].map(([a, b]) => ({ x: x + a, y: y + b })), 1.15, INK_HER, 0.95); if (!ok) brush(c, [[5, -5], [2.4, -2], [0, 0.4], [-2.8, 3], [-5.4, 5]].map(([a, b]) => ({ x: x + a, y: y + b })), 1.15, INK_HER, 0.95); });
    c.restore(); const big = wide ? 26 : 40, by = wide ? 46 : 78; const s = String(r.right); glyph(c, s, 50 * K, by * K, big * K, makeRng(4), INK_HER, 0.96); c.save(); c.scale(K, K); for (const d of [0, 2.6]) brush(c, Array.from({ length: 16 }, (_, i) => ({ x: 34 + i * 2.1, y: by + big * 0.46 + d + Math.sin(i * 0.7) * 0.4 - i * 0.12 })), 0.8, INK_HER, 0.92); c.restore(); dirty();
    X.handed = true; X.pen.visible = false; S.air(-17, 0.8); S.play('lampoff', { gain: -8, rate: 1.4 });
  }
  // 只在她写题、发纸的空当里换画质，别撞上要紧的那一帧
  X.calm = () => mode === 'play' && !!run && (run.phase === 'slide' || run.phase === 'write') && !run.stroke;
  function over(r) { const d = done; done = null; const inputs = run.inputs, asked = run.qi + 1; lean = null; at(0, () => { settle(r); const wait = r.win ? 2.6 : 0.5; at(wait, () => d && d(Object.assign({}, r, { inputs, asked }))); }); }

  // 笔躺在他手边：横屏在纸的右边，竖屏在纸底下
  const layPen = () => { [me.x, me.y] = wide ? [109, 34] : [30, 134]; me.sx = me.x; me.sy = me.y; me.lie = true; ax.copy(wide ? V(0.24, 0.004, 0.97) : V(0.99, 0.004, 0.14)).normalize(); };
  // 头一局：灯底下只有一张白纸和一支笔，对面黑着，听得见有人走过来坐下。灯闪一下，灭了；再亮，她已经趴在那儿看着他了
  // 她还没编完的话就在这时候编：画面停在这一帧上，显卡全让给它
  const meet = async () => {
    const wait = (ms) => new Promise((r) => g.later(ms, r)), step = (k) => S.play('step', { at: [0.5 - k * 0.2, -0.6, -2.2 + k * 0.6], gain: -10 + k * 3, n: k });
    due = []; mode = 'dark'; X.fadeIn = 1; lampTo = lampK = 1; layPen(); page = sheets[used++ % sheets.length]; const u = page.userData; page.visible = true; page.position.copy(V(0, TOP, wz(Hu * 0.5))); page.rotation.set(0, 0.02, 0); u.bend(0.012, 0); both((c) => c.drawImage(u.paper, 0, 0, u.cv.width, u.cv.height)); dirty(); S.air(-19, 0.5);
    await wait(750); if (!X.head) W.pause(true); P.root.classList.add('is-dark');      // 走过来的影子和灯的呼吸是网页动画，显卡忙着编东西的时候也照样动
    step(0); await wait(560); step(1); await wait(600); step(2); await wait(520); S.play('chairback', { at: [0, -0.2, -0.9], gain: -5, rate: 0.92 }); await wait(480);
    for (let n = 0; !X.head; n++) { if (n % 22 === 8) S.play(['hair', 'tap', 'breath'][Math.floor(n / 22) % 3], { at: [0.1, 0, -0.8], gain: -9, wet: 0.25, n: 1 }); await wait(60); }
    X.meeting = true; W.pause(!!g.paused); P.root.classList.remove('is-dark'); flick = 0.45; S.play('flick', { gain: -4 }); at(0.4, () => { flick = 0; lampTo = lampK = 0; S.play('lampoff', { gain: -1 }); S.air(-32, 0.05); }); at(0.72, () => S.play('breath', { at: [0, 0.1, -0.4], gain: -2, wet: 0.2, n: 0 }));
    await new Promise((r) => at(1.15, r)); X.met = true;
  };
  X.play = async (o) => { if (!X.met) { await X.desked; W.pause(!!g.paused); await meet(); } return deck(o); };
  const deck = (o) => new Promise((res) => {
    const hello = !X.said; X.said = true;
    due = []; mode = 'play'; black = blackT = 0; X.fadeIn = X.fadeIn || 0; lampTo = lampK = 1; near = 0; X.nk = 0; face = null; cam.cut = null; lookAt = null; X.scary(false); X.handed = false; her.q = []; her.word = null; me.down = me.drag = me.lift = false; me.spring = 0; lean = null; soak = null;
    if (!sheets.length) fit(); layPen(); if (!hello) { for (const s of sheets) { s.visible = false; s.userData.go = null; } page = null; } for (const s of slips) { s.visible = false; s.userData.c = null; }
    run = T.core({ paper: o.paper, again: o.again, seed: o.seed, wide, from: o.from || 0, fall: o.fall, on: (t, d) => E[t]?.(d) }); X.run = run; rig.snapAll(pose); rig.resetPhysics(); S.air(-15, 0.6);
    X.chair.rotation.y = 0.05; X.chair.position.set(0.02, 0, -0.30); bot = o.bot && window.AskBot ? window.AskBot.makeBot(run, o.bot, (o.seed || 1) + 5) : null; done = res; X.hint(!bot && !X.knows);
    if (!hello) { X.live = true; return; }
    S.play('lampoff', { gain: -3, rate: 1.4 }); near = lean = 0.8; lookAt = 'you'; S.play('lean', { gain: -4 }); P.root.classList.remove('is-dark'); herPose(0.016); rig.snapAll(pose); for (let i = 0; i < 40; i++) { hairTick(); rig.update(pose, 1 / 60); } at(0.95, () => { lean = 0; lookAt = null; S.play('hair', { gain: -12 }); }); at(1.5, () => { lean = null; X.live = true; X.meeting = false; });
  });
  // 输了：纸还在桌上，笔搁在他手边。按住就再来；一直不碰，这一局就这么算了
  X.retry = () => new Promise((res) => { X.handed = false; layPen(); const q = { from: clock + 0.35, res }; retryRes = q; X.hint(true); at(24, () => { if (retryRes !== q) return; retryRes = null; X.hint(false); S.play('slam', { gain: 4 }); cam.shake = 1; WW.games.audio.vibrate?.(90); at(0.16, () => dark(0)); at(1.1, () => res(false)); }); });


  // ---- 鼠标和手指
  const plane = new THREE.Plane(V(0, 1, 0), -TOP), ray = new THREE.Raycaster(), hitP = V(0, 0, 0);
  const where = (cx, cy) => { const r = W.canvas.getBoundingClientRect(); if (!sheets.length || !r.width || !r.height) return null; ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, 1 - (cy - r.top) / r.height * 2), camera); if (!ray.ray.intersectPlane(plane, hitP)) return null; return { x: hitP.x / U + 50, y: (hitP.z - zTop) / U }; };
  X.where = where; X.screen = (x, y) => { const p = toWorld(x, y).project(camera), r = W.canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; };
  // 按着的是不是她的手：照画面上看见的胳膊和手算，不照桌面算
  const joints = ['LowerArm', 'Hand', 'MiddleProximal', 'MiddleDistal'];
  const onHand = (cx, cy, slack) => {
    const r = W.canvas.getBoundingClientRect(), px = r.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    return run.hands.find((h) => {
      if (!(h.on || h.y > 0) || h.side < 0 && (her.fast || her.q.length)) return false;
      const P = joints.map((j) => { const v = rig.nb((h.side > 0 ? 'left' : 'right') + j).getWorldPosition(V(0, 0, 0)), d = v.distanceTo(camera.position); v.project(camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, d }; });
      return P.some((a, i) => { if (!i) return false; const b = P[i - 1], dx = a.x - b.x, dy = a.y - b.y, t = clamp(((cx - b.x) * dx + (cy - b.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(cx - b.x - dx * t, cy - b.y - dy * t) < (i === 3 ? 0.036 : i === 2 ? 0.044 : 0.032) * px / a.d + slack; });
    }) || null;
  };
  let pid = null;
  // 手指按在哪儿，墨就落在哪儿、抓的就是哪儿；笔杆让到手指旁边
  const dn = (e) => {
    if (pid != null || e.button > 0) return; e.preventDefault(); X.touch = e.pointerType === 'touch'; const p = where(e.clientX, e.clientY); if (!p) return;
    if (retryRes) { if (clock > retryRes.from) { const r = retryRes; retryRes = null; r.res(true); } return; }
    if (!run || run.result || bot) return; pid = e.pointerId; try { W.canvas.setPointerCapture(pid); } catch (err) { /* 指针已经走了 */ } dried(); me.x = p.x; me.y = p.y; me.lie = false;
    const k = run.down(p.x, p.y, onHand(e.clientX, e.clientY, X.touch ? 8 : 0)); if (k === 'pen') { me.sx = p.x; me.sy = p.y; me.h = 0; me.w = 0; if (X.touch) ax.copy(LEAN.touch); }
  };
  const mv = (e) => {
    if (bot) return; const list = pid != null && e.getCoalescedEvents ? e.getCoalescedEvents() : null, held = pid === e.pointerId; if (e.pointerType === 'touch' && !held) return;
    for (const q of list && list.length ? list : [e]) { const p = where(q.clientX, q.clientY); if (!p) return; me.x = p.x; me.y = p.y; me.lie = false; if (held && run) run.move(p.x, p.y); }
  };
  const up = (e) => { if (pid !== e.pointerId) return; pid = null; if (run) run.up(); };
  W.canvas.addEventListener('pointerdown', dn); W.canvas.addEventListener('pointermove', mv); W.canvas.addEventListener('pointerup', up); W.canvas.addEventListener('pointercancel', up);
  W.canvas.style.cursor = 'none'; g.onPause(() => { if (pid != null) { pid = null; if (run) run.up(); } });
  // 只标按键
  const tip = document.createElement('div'); tip.className = 'ask-key'; tip.textContent = '按住'; P.body.append(tip); X.hint = (on) => { X.hinting = on; };
  // 标在笔旁边，一直标到他圈成第一个为止；手里正按着的时候不挡着
  X.tipTick = () => {
    const on = X.hinting && (mode === 'play' || retryRes) && X.pen.visible && pid == null && (retryRes || run && !X.knows && (run.phase === 'write' || run.phase === 'ask')); tip.classList.toggle('is-on', !!on); if (!on) return;
    const v = X.pen.localToWorld(V(0, me.lie ? 0.07 : 0.10, 0)).project(camera), r = W.canvas.getBoundingClientRect(), x = (v.x + 1) / 2 * r.width, y = (1 - v.y) / 2 * r.height;
    tip.style.transform = `translate(-50%,-50%) translate(${Math.round(clamp(x + (wide && me.lie ? -52 : 0), 48, r.width - 48))}px,${Math.round(clamp(y + (wide && me.lie ? 0 : 34), 20, r.height - 24))}px)`;
  };
}

const CSS = `.wwg-ask .wwg-foot{display:none}
.wwg-ask .wwg-body::before,.wwg-ask .wwg-body::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0}
.wwg-ask .wwg-body::before{background:radial-gradient(ellipse 34% 62% at 50% 0,rgba(3,4,9,.96) 30%,rgba(3,4,9,.62) 62%,transparent)}
.wwg-ask .wwg-body::after{background:#050407}
.wwg-ask.is-dark .wwg-body::before{animation:ask-walk 2.2s both,ask-sway 3.1s 2.2s ease-in-out infinite alternate}
.wwg-ask.is-dark .wwg-body::after{animation:ask-lamp 2.7s linear infinite}
@keyframes ask-walk{0%{opacity:0;transform:translate(52%,-58%)}8%,24%{opacity:.5;transform:translate(38%,-46%)}34%,50%{opacity:.7;transform:translate(24%,-34%)}60%,76%{opacity:.85;transform:translate(10%,-24%)}100%{opacity:1;transform:translate(2%,-8%)}}
@keyframes ask-sway{from{opacity:1;transform:translate(2%,-8%)}to{opacity:1;transform:translate(-1.5%,-2%)}}
@keyframes ask-lamp{0%,100%{opacity:.02}22%{opacity:.1}27%{opacity:.03}48%{opacity:.13}52%{opacity:.26}55%{opacity:.06}80%{opacity:.11}}
.ask-key{position:absolute;left:0;top:0;padding:7px 20px 8px;border-radius:999px;background:rgba(12,11,10,.72);color:#f4ecdc;font:500 15px/1.2 var(--sans,system-ui,sans-serif);letter-spacing:.3em;text-indent:.3em;pointer-events:none;opacity:0;transition:opacity .25s;z-index:4}
.ask-key.is-on{opacity:.92}
.wwg-panel.wwg-ask .wwg-title,.wwg-panel.wwg-ask .wwg-quit{flex:none;height:30px;line-height:30px;padding:0 13px!important;border-radius:4px!important;background:rgba(14,12,13,.66)!important;color:#f2ebdf!important;text-shadow:none}
.wwg-ask .wwg-head{padding:10px 12px 0;justify-content:space-between}.wwg-ask .wwg-info{display:none}
.wwg-panel.wwg-ask .wwg-quit:hover{background:rgba(14,12,13,.86)!important;color:#fff!important}
.wwg-ask.is-hit .ask-key{display:none}
.wwg-ask.is-hit .wwg-head,.wwg-ask.is-hit .wwg-quit{opacity:0}`;

// ------------------------------------------------------------------ 上场
export async function open(g, T) {
  WW.games.css('ask-css', CSS);
  const X = { live: false };
  // 场景不在测速里建：空着测完就开面板、出「开始」，她和桌子在他看着开局卡的时候装
  const got = await mount(g, { title: '换我问你', benchMs: 1, world: { hd: true, fog: 0.0, fogColor: 0x07080b, ambient: 0.5, ambientColor: 0x8a93ad, hfov: 60, vfovMin: 30, vfovMax: 60 }, build() {} });
  if (!got) return null;
  const { world: W, P } = got; P.root.classList.add('wwg-ask');
  const S = sound(g, W), A = WW.audio; W.pause(true);
  const cfg = { camera: { pos: [0, 1.6, 1.0], look: [0, 1.0, 0.45], fov: 40 }, desk: { top: DESK, front: 1.46, depth: 1.32, width: 2.6, x: 0 }, notebook: { x: 0, z: 0.46, rotY: 0, top: TOP + 0.0006, w: 0.42, d: 0.3 }, mug: { x: -0.40, z: 0.25, r: 0.042, h: 0.095, color: 0xe9e2d4, handleYaw: 2.4 }, cup2: { x: 0.9, z: 0.1, push: [0, 0] }, monitor: { pos: [0.54, 1.24, 0.06], look: [0.5, 1.28, 0.3], glowR: 0.09 }, phone: { pos: [1.1, 1.004, 0.1], rest: [1.1, 0.1], yaw: 0, size: [0.074, 0.158, 0.0085], land: { x: 1.1, z: 0.1, yaw: 0 } }, keyboard: [0, 1.0, 0.2] };
  const load = async () => {
    const [rig] = await Promise.all([loadRig(MOMO_MODEL_URL, W.scene, cfg, makeRng(1030)), build(W, X), S.load(), document.fonts?.load?.(`40px ${FAM}`, '换我问你')]);
    // 她伸手横过桌子写字的时候，两边的长发绕着胳膊走：离胳膊再远一点，不然胳膊会从头发里穿出来
    for (const l of rig._locks.L) for (const c of l.cols) if (c.arm || c.r) c.r = Math.max(c.r, 0.022);
    X.rig = rig; const mats = new Set(); rig.vrm.scene.traverse((o) => { if (o.isMesh) { [].concat(o.material).forEach((m) => mats.add(m)); o.castShadow = !FACE.test(nameOf(o)); o.receiveShadow = false; } });      // 五官不投影子：头的影子有头发撑着，看不出差别，少编一套
    mats.forEach(lighten); rig.mug.traverse?.((o) => { if (o.isMesh) o.castShadow = true; }); rig.pen.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    for (const o of [rig.keyboard, rig.card, rig.cup2, rig.page, rig.phone, rig.phoneMesh]) if (o) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set() { /* 这张桌子上没有这几样 */ } }); }
    rig.deskMask.visible = false;                                      // 这里的桌子是真的，不用那块只挡人的影子
    X.pen = makePen(W); X.iris = smallIris(); X.iris0 = rig.mats.iris?.alphaTest || 0;
    wire(X, { g, W, S, P, T });
    // 画质降下来只降清晰度：纸和手的影子是玩法的一部分，不关。开场测速赶上别的东西在装，常常测低了，跑稳了再一级一级升回去
    let fell = 9; const keep = (e) => { if (W.dead) return; if (e && X.climb !== e.level) fell = Math.min(fell, e.level); if (!W.renderer.shadowMap.enabled) { W.renderer.shadowMap.enabled = true; W.scene.traverse((m) => { if (m.material) [].concat(m.material).forEach((x) => { x.needsUpdate = true; }); }); } };
    WW.bus?.on?.('vr:quality', keep); g.onEnd(() => WW.bus?.off?.('vr:quality', keep)); keep();
    g.onPause(() => S.mute(true)); g.onResume(() => S.mute(false));
    g.every(2500, () => { const to = W.q.level - 1; if (to >= 0 && to !== fell - 1 && W.fps > 52 && !g.paused && X.calm()) { X.climb = to; W.setQuality(to); } });
    X.warm();
    if (g.opts.dbg !== undefined) window.__ask = { X, W, S, g, rig };
  };
  X.ready = load(); X.ready.catch(() => null);
  let hushed = false; const shut = () => { S.end(); if (hushed) { hushed = false; try { A?.cut?.('restore'); } catch (e) { /* 没有房间的声音 */ } } }; g.onEnd(shut);
  return {
    async play(o) { await X.ready; if (!S.ok) { try { A?.cut?.('silence'); hushed = true; } catch (e) { /* 没有房间的声音 */ } S.start(); } return X.play(o); },
    retry: () => X.retry(),
    close() { X.live = false; shut(); },
  };
}
