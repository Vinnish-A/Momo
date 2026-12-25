// 《外卖凉了》的画面和声音。规则在 ../takeout.js 的 core 里，这里只管照着演。
// 场景：六层的老居民楼（不是筒子楼）。楼梯一跑九级，转角有窗，每半层一盏声控灯。
//   up 是 +y，上楼先朝 +x 走一跑（z<0 那边），在窗边右转，再朝 -x 走一跑（z>0 那边）到上一层的门口。
//   一共搭七层：下楼从第 6 个平台走到底，上楼走到第 7 个，多出来的那层门牌也写 3 楼。
import { mount, loadVRM, THREE } from './engine.js';
import { createAnatomicalFpvSystem } from './tongzilou-fpv-hand.js';
import { MOMO_WRAITH_MODEL_URL } from '../../character-model.js';
import { driveWraith } from '/motions/motions/wraith.js';

const ART = 'img/games/takeout/', SND = 'audio/games/takeout/';
const RISE = 0.16, TREAD = 0.28, RUN = TREAD * 8, HALFH = RISE * 9, FH = HALFH * 2;
const XD = -1.6, XW = RUN + 1.3, ZW = 1.28, GAP = 0.1, ZL = 0.68;       // 门墙、窗墙、侧墙、扶手线、走的那条线
const EYE = 1.56, LEVELS = 7;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const fine = (dt, f) => { const n = Math.max(1, Math.ceil(dt * 120)); for (let i = 0; i < n; i++) f(dt / n); };      // 弹簧一小步一小步走，一卡顿也不会甩飞
const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const touch = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

// ------------------------------------------------------------------ 走的路：第 n 步落在哪、脸朝哪
function route(T, up) {
  const pts = [], P = Math.PI;
  const lv = up ? 0 : 5;
  if (up) pts.push([-0.42, 0, -ZL, 0]); else pts.push([-0.42, lv * FH, ZL, 0]);
  const flight = (y0, dy, x0, dx, z, turn) => { for (let i = 1; i <= 8; i++) pts.push([x0 + dx * (TREAD * (i - 0.5)), y0 + dy * i, z, turn - (turn > 0 ? [0.12, 0.03][i - 1] || 0 : 0) * P + (i === 8 ? 0.03 * P : 0)]); };      // 转身摊在五步里，不甩头
  let y = lv * FH, turn = 0;
  const halves = up ? (T.UP / T.HALF) : (T.DOWN / T.HALF);
  for (let h = 0; h < halves; h++) {
    const out = h % 2 === 0;                 // 朝窗走
    const z = (up ? (out ? -1 : 1) : (out ? 1 : -1)) * ZL;
    if (up) flight(y, RISE, out ? 0 : RUN, out ? 1 : -1, z, turn);
    else flight(y, -RISE, out ? 0 : RUN, out ? 1 : -1, z, turn);
    y += (up ? 1 : -1) * HALFH;
    pts.push([out ? RUN + 0.22 : -0.22, y, z * 0.94, turn + 0.16 * P]);
    pts.push([out ? RUN + 0.56 : -0.56, y, z * 0.3, turn + 0.42 * P]);
    pts.push([out ? RUN + 0.42 : -0.42, y, -z * 0.66, turn + 0.7 * P]);
    turn += P;
  }
  if (up) { const e = pts[pts.length - 1], f = pts[pts.length - 2]; f[0] = -0.45; f[2] = ZL * 0.98; f[3] = turn - P; pts[pts.length - 3][3] = turn - P; e[0] = -0.62; e[2] = ZL * 0.98; e[3] = f[3]; }
  else { const e = pts[pts.length - 1], f = pts[pts.length - 2]; f[0] = -0.3; f[2] = -0.4; f[3] = turn - P; pts[pts.length - 3][3] = turn - P; e[0] = 0.02; e[2] = 0; e[3] = f[3]; }
  const sgn = up ? -1 : 1;
  const n = pts.length - 1, at = (i) => pts[clamp(i, 0, n)];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  return {
    n, up,
    get(s, out = {}) {
      s = clamp(s, 0, n); const i = Math.min(n - 1, Math.floor(s)), t = s - i, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      out.x = cr(a[0], b[0], c[0], d[0], t); out.z = cr(a[2], b[2], c[2], d[2], t);
      // 往上：先把身子撑上去；往下：先探出去，落脚那一下才沉
      const k = up ? 1 - Math.pow(1 - t, 1.7) : Math.pow(t, 1.5);
      out.y = lerp(b[1], c[1], lerp(t, k, 0.55)); out.line = lerp(b[1], c[1], t);
      out.yaw = -Math.PI / 2 + sgn * lerp(b[3], c[3], t);
      out.slope = Math.abs(c[1] - b[1]) > 0.01 ? 1 : 0;
      return out;
    },
  };
}

// 这个地方的地有多高：平台，或者踩着的那一级
const groundAt = (x, y, z) => { const h = x <= 0 ? 0 : x >= RUN ? HALFH : z < 0 ? (Math.floor(x / TREAD) + 1) * RISE : HALFH + (Math.floor((RUN - x) / TREAD) + 1) * RISE; return h + Math.round((y - h) / FH) * FH; };

// ------------------------------------------------------------------ 拼几何：同一种材质的面都并成一块
class Bricks {
  constructor() { this.m = new Map(); }
  part(k) { if (!this.m.has(k)) this.m.set(k, { p: [], u: [], n: [], i: [] }); return this.m.get(k); }
  // a b c d 逆时针（从外面看），uv 默认按米铺
  quad(k, a, b, c, d, uv, seg = 1) {
    const g = this.part(k), N = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize();
    uv = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const o = g.p.length / 3, mixv = (s, t, i) => (1 - s) * (1 - t) * a.getComponent(i) + s * (1 - t) * b.getComponent(i) + s * t * c.getComponent(i) + (1 - s) * t * d.getComponent(i);
    const mu = (s, t, i) => (1 - s) * (1 - t) * uv[0][i] + s * (1 - t) * uv[1][i] + s * t * uv[2][i] + (1 - s) * t * uv[3][i];
    for (let y = 0; y <= seg; y++) for (let x = 0; x <= seg; x++) { const s = x / seg, t = y / seg; g.p.push(mixv(s, t, 0), mixv(s, t, 1), mixv(s, t, 2)); g.u.push(mu(s, t, 0), mu(s, t, 1)); g.n.push(N.x, N.y, N.z); }
    for (let y = 0; y < seg; y++) for (let x = 0; x < seg; x++) { const q = o + y * (seg + 1) + x; g.i.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1); }
  }
  // 盒子；m 每米贴图铺多少，skip 不要的面（六个字母 xXyYzZ）
  box(k, x0, y0, z0, x1, y1, z1, m = 1, skip = '') {
    const q = (f, a, b, c, d, w, h) => { if (!skip.includes(f)) this.quad(k, a, b, c, d, [[0, 0], [w * m, 0], [w * m, h * m], [0, h * m]]); };
    const X = x1 - x0, Y = y1 - y0, Z = z1 - z0;
    q('Z', V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), X, Y); q('z', V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), X, Y);
    q('X', V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), Z, Y); q('x', V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), Z, Y);
    q('Y', V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), X, Z); q('y', V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), X, Z);
  }
  // 两点之间一根杆
  rod(k, a, b, r, n = 6, m = 3) {
    const g = this.part(k), d = V().subVectors(b, a), L = d.length(); d.normalize();
    const u = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), s = V().crossVectors(d, u).normalize(), t = V().crossVectors(s, d), o = g.p.length / 3;
    for (let e = 0; e < 2; e++) for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2, N = s.clone().multiplyScalar(Math.cos(w)).addScaledVector(t, Math.sin(w)), c = (e ? b : a).clone().addScaledVector(N, r); g.p.push(c.x, c.y, c.z); g.n.push(N.x, N.y, N.z); g.u.push(i / n * r * 6 * m, e * L * m); }
    for (let i = 0; i < n; i++) { const q = o + i; g.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
  }
  build(W, mats, parent, y = 0) {
    for (const [k, g] of this.m) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); geo.setIndex(g.i);
      W.disposers.push(() => geo.dispose());
      const me = new THREE.Mesh(geo, mats[k]); me.position.y = y; me.castShadow = !/wall|dado|decal|pane|night/.test(k); me.receiveShadow = !/pane|night/.test(k); me.name = k; parent.add(me);
    }
  }
}

// ------------------------------------------------------------------ 塑料袋：底下鼓、口上扎着，两只耳朵
function bagGeometry(seed = 1) {
  const p = [], u = [], ix = [], rings = 15, seg = 30, w = 0.15, d = 0.105, h = 0.25;
  const wob = (a, y) => Math.sin(a * 3 + seed + y * 4) * 0.045 + Math.sin(a * 7 - seed * 2 + y * 11) * 0.03 + Math.sin(a * 13 + y * 23 + seed) * 0.018;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings, y = t * h;
    const k = t < 0.06 ? 0.86 + t * 2.2 : t < 0.7 ? 1 - 0.10 * Math.pow((t - 0.3) / 0.4, 2) : lerp(0.9, 0.13, ease((t - 0.7) / 0.3));
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = lerp(0.62, 1, clamp((t - 0.55) / 0.4, 0, 1));
      const f = k * (1 + wob(a, t) * (0.4 + t));
      p.push(Math.sign(c) * Math.pow(Math.abs(c), e) * w * f, y + (t > 0.7 ? Math.sin(a * 9 + seed) * 0.006 : 0), Math.sign(q) * Math.pow(Math.abs(q), e) * d * f); u.push(s / seg, t);
    }
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * (seg + 1) + s; ix.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); }
  const base = p.length / 3; p.push(0, 0, 0); u.push(0, 0); for (let s = 0; s < seg; s++) ix.push(base, s, s + 1);
  // 提手：两条带子，从袋口两边绕上去，顶上平一截，四根手指穿得过去
  for (const side of [-1, 1]) {
    const o = p.length / 3, n = 18, m = 8;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI, c = Math.cos(a), q = Math.sin(a), cx = Math.sign(c) * Math.pow(Math.abs(c), 0.6) * 0.05, cy = h - 0.014 + Math.pow(q, 0.62) * 0.107, cz = side * (0.013 - 0.006 * q), hw = 0.0115 - 0.004 * q, th = 0.0034;
      const nx = c, ny = q;
      for (let k = 0; k < m; k++) { const w = k / m * Math.PI * 2, d1 = Math.cos(w) * th, d2 = Math.sin(w) * hw; p.push(cx + nx * d1, cy + ny * d1, cz + d2); u.push(0.1 + k * 0.004, 0.62); }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = o + i * m + k, b = o + i * m + (k + 1) % m; ix.push(a, a + m, b, b, a + m, b + m); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
function tube(rings, seg = 18) {          // 袖子
  const p = [], u = [], ix = [];
  rings.forEach((r, j) => { for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, f = r.foldAmp ? Math.sin(a * r.foldFreq + j * 0.9) * r.foldAmp : 0; p.push((r.x || 0) + Math.cos(a) * (r.rx + f), (r.y || 0) + Math.sin(a) * (r.ry + f), r.z || 0); u.push(s / seg, j / rings.length); } });
  for (let j = 0; j < rings.length - 1; j++) for (let s = 0; s < seg; s++) { const a = j * (seg + 1) + s, c = a + seg + 1; ix.push(a, a + 1, c + 1, a, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// 项目里现成的几条，直接拿来用：憋气、吐气、贴着耳朵的喘、门轴、门框哗啦响、喊
const MORE = { gasp: 'sfx/breath_in_1', exhale: 'sfx/breath_out_2', ear: 'sfx/leak_near_mic_breath', creak: 'sfx/door_creak', rattle: 'sfx/door_rattle', shriek: 'sfx/kick_shriek', croak: 'sfx/croak_2', sizzle: 'sfx/lamp_tungsten_sizzle', laileNear: 'games/takeout/laile_1_dry', buzz: 'sfx/phone_buzz' };

// ------------------------------------------------------------------ 声音：自己一条线，楼道的回声也在这里
function sound(g, W) {
  const A = WW.games.audio, S = { ok: false, live: new Set() };
  let ctx = null, dead = false, master = null, out = null, wet = null, dry = null, tail0 = null, sheet = null, map = null, air = null, airG = null; const buf = {}, raw = {};
  const db = (v) => Math.pow(10, v / 20), loud = () => { const v = WW.audio?.started ? WW.audio.state?.()?.volume : 1; return 0.9 * (v == null ? 1 : v); };      // 跟着直播间的音量滑块
  let muted = false; S.level = () => { if (out && !muted) out.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05); };
  S.load = async () => {
    const base = WW.games.asset(SND), more = Object.entries(MORE);
    [map, buf.sheetRaw, buf.airRaw, buf.laileRaw] = await Promise.all([fetch(base + 'sheet.json').then((r) => r.json()), ...['sheet.mp3', 'air.mp3', 'laile_1.mp3'].map((f) => fetch(base + f).then((r) => r.arrayBuffer()))]);
    await Promise.all(more.map(([k, f]) => fetch(WW.games.asset('audio/' + f + '.mp3')).then((r) => r.arrayBuffer()).then((b) => { raw[k] = b; })));
  };
  // 点了「开始」才有声音可放
  S.start = async () => {
    ctx = A.ctx(); if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => null);
    const dec = (b) => new Promise((res, rej) => { const p = ctx.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); });
    [sheet, buf.air, buf.laile] = await Promise.all([dec(buf.sheetRaw), dec(buf.airRaw), dec(buf.laileRaw), ...Object.keys(raw).map((k) => dec(raw[k]).then((b) => { buf[k] = b; }))]);
    if (dead) return;                                  // 还没解完就被关掉了
    out = ctx.createGain(); out.gain.value = loud();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 6; lim.attack.value = 0.002; lim.release.value = 0.16; out.connect(lim); // 重击那几下会冲过头：圆着压住，不许削平
    const pre = ctx.createGain(), sat = ctx.createWaveShaper(), last = ctx.createGain(), cur = new Float32Array(2049); for (let i = 0; i < 2049; i++) cur[i] = Math.tanh((i / 1024 - 1) * 2.8); pre.gain.value = 0.32; sat.curve = cur; last.gain.value = 0.95; lim.connect(pre); pre.connect(sat); sat.connect(last); last.connect(ctx.destination); S.tap = master = last;
    dry = ctx.createGain(); dry.connect(out);
    // 水泥楼梯井的回声：前面几下近墙，后面一条两秒的尾巴
    const sr = ctx.sampleRate, n = Math.floor(sr * 2.3), ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.5 * Math.exp(-t * 1.5) + 0.06; lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = t < 0.011 ? 0 : lp * Math.exp(-t / 0.42) * 0.5; } for (const [t, v] of [[0.0071, 0.5], [0.0113, 0.42], [0.0189, 0.34], [0.031, 0.26], [0.047, 0.17]]) d[Math.floor((t + c * 0.0017) * sr)] += v; }
    const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.42; wet.connect(cv); tail0 = ctx.createGain(); cv.connect(tail0); tail0.connect(out);
    air = ctx.createBufferSource(); air.buffer = buf.air; air.loop = true; airG = ctx.createGain(); airG.gain.value = 0; air.connect(airG); airG.connect(out); air.start(); S.air(-19, 1.2);
    S.ok = true;
  };
  S.air = (d, sec = 0.3) => { if (!airG || S.quiet) return; const p = airG.gain, t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(d == null ? 0 : db(d), t + sec); };
  // play('step', { n 第几种, at 世界坐标, gain 分贝, rate, delay, wet, lp })
  S.play = (name, o = {}) => {
    if (!S.ok || S.quiet || g.paused) return null;
    let b = sheet, seg = null;
    if (buf[name]) { b = buf[name]; seg = [0, b.duration]; }
    else { if (!map[name]) { const n = Object.keys(map).filter((k) => k.replace(/_\d+$/, '') === name); name = o.n != null ? n[o.n % n.length] : n[Math.floor(Math.random() * n.length)]; } seg = map[name]; }
    if (!seg) return null;
    const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), v = ctx.createGain(); src.buffer = b; src.playbackRate.value = o.rate || 1;
    let gain = o.gain || 0, tail = v;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; v.connect(f); tail = f; }
    if (o.at) {
      const r = W.rel(o.at), d = Math.max(0.35, Math.hypot(r.x, r.y, r.z)); gain -= 20 * Math.log10(Math.max(0.6, d)) * (o.roll != null ? o.roll : 0.9);
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.rolloffFactor = 0; if (p.positionX) { p.positionX.value = r.x; p.positionY.value = r.y; p.positionZ.value = r.z; } else p.setPosition(r.x, r.y, r.z);
      tail.connect(p); p.connect(dry);
    } else if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; tail.connect(p); p.connect(dry); } else tail.connect(dry);
    const w = ctx.createGain(); w.gain.value = o.wet != null ? o.wet : 1; tail.connect(w); w.connect(wet);
    v.gain.value = db(gain); src.connect(v); src.start(t, seg[0], seg[1]);
    const h = { stop() { try { src.stop(); } catch (e) { /* 已经放完 */ } } }; S.live.add(h); src.onended = () => S.live.delete(h);
    return h;
  };
  // 一刀切断：连回声的尾巴一起
  S.cut = () => { if (!S.ok) return; for (const h of [...S.live]) h.stop(); const t = ctx.currentTime; tail0.gain.cancelScheduledValues(t); tail0.gain.setValueAtTime(0, t); tail0.gain.setValueAtTime(1, t + 2.4); S.air(null, 0.004); };
  S.mute = (on) => { muted = on; if (out) out.gain.setTargetAtTime(on ? 0 : loud(), ctx.currentTime, 0.01); };
  S.end = () => { dead = true; S.ok = false; if (!out) return; for (const h of [...S.live]) h.stop(); try { air.stop(); } catch (e) { /* 没起来 */ } master.disconnect(); };
  return S;
}

// ------------------------------------------------------------------ 屏幕上的东西：两个脚印键、温度、表、最后那行字
const CSS = `
.wwg-takeout .wwvr canvas{cursor:default}
.wwg-takeout .wwg-foot{display:none}
.tk{position:absolute;inset:0;pointer-events:none;color:#e8e2d4;font-family:var(--sans,system-ui,sans-serif);-webkit-user-select:none;user-select:none}
.tk[data-off] .tk-key,.tk[data-off] .tk-side,.tk[data-off] .tk-still{opacity:0!important;pointer-events:none}
.tk::before{content:"";position:absolute;left:0;right:0;top:0;height:120px;background:linear-gradient(rgba(0,0,0,.72),transparent)}
.wwg-takeout .wwg-head{z-index:62}
.wwg-takeout .wwg-title,.wwg-takeout .wwg-quit{color:#eee8da!important;font-weight:600!important;text-shadow:0 0 3px #000,0 1px 8px #000}
/* 脚印踩在自己的一块黑垫子上，背后是白墙、绿墙还是外卖袋都一样清楚：亮的是橙的，灭的是暗的，没有半透明 */
.tk-key{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:96px;height:134px;pointer-events:auto;touch-action:none;cursor:pointer}
.tk-key[data-k="-1"]{left:calc(50% - 106px)}.tk-key[data-k="1"]{left:calc(50% + 10px)}
.tk-pad{position:absolute;left:0;right:0;top:0;height:104px;display:flex;align-items:center;justify-content:center;border-radius:20px;background:#0f0f10;border:2px solid #4a4640;box-shadow:0 4px 14px rgba(0,0,0,.55)}
.tk-key svg,.tk-still svg{width:44px;height:72px;overflow:visible}
.tk-key svg path{fill:#25231f;stroke:#6f695f;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
.tk-key svg.ic{display:none}
.tk[data-mode="foot"] .ic-foot,.tk[data-mode="bag"] .ic-bag,.tk[data-mode="fist"] .ic-fist{display:block!important}
.tk-key .ic-bag path{fill:none;stroke-width:8}
.tk-key[data-k="1"] svg{transform:scaleX(-1)}
.tk-key b{position:absolute;left:50%;bottom:0;transform:translateX(-50%);font:600 14px/22px ui-monospace,Menlo,Consolas,monospace;min-width:24px;text-align:center;border:1px solid #8b8578;border-bottom-width:2px;border-radius:4px;color:#e8e2d4;background:#0f0f10}
.tk-key.is-next .tk-pad{border-color:#ffb45e;background:#3a2410;box-shadow:0 0 22px rgba(255,160,70,.45)}
.tk-key.is-next svg path{fill:#ffbd6b;stroke:#fff0d2}
.tk-key.is-next .ic-bag path{fill:none;stroke:#ffc77f}
.tk-key.is-next b{border-color:#ffdca8;color:#ffe9c8}
.tk-key.is-down .tk-pad{transform:translateY(5px) scale(.93)}
.tk-key.is-bad .tk-pad{background:#4a120d;border-color:#ff7a68}.tk-key.is-bad svg path{fill:#e0483a;stroke:#ffb0a4}
/* 它在跟前：两只脚并拢，站定。键没了，只剩一双不动的脚，跟着心跳一紧一紧 */
.tk-still{position:absolute;left:50%;bottom:calc(50px + env(safe-area-inset-bottom,0px));width:128px;height:104px;margin-left:-64px;display:flex;align-items:center;justify-content:center;gap:3px;border-radius:52px;background:#0a0b0d;border:2px solid #7d8a96;opacity:0;pointer-events:none}
.tk-still svg:last-child{transform:scaleX(-1)}
.tk-still path{fill:#c9d3dc;stroke:#fff;stroke-width:1.5}
.tk-still::after{content:"";position:absolute;left:24px;right:24px;bottom:9px;height:3px;border-radius:2px;background:#7d8a96}
.tk[data-still] .tk-still{opacity:1;animation:tkgather .22s cubic-bezier(.2,1.5,.5,1)}
.tk[data-still] .tk-key,.tk[data-clear] .tk-key{opacity:0}
.tk[data-still] .tk-still.beat{animation:tkbeat .38s ease-out}
.tk[data-still] .tk-still.is-bad{border-color:#ff6a55;background:#3d0f0b;animation:tkstir .3s}.tk-still.is-bad path{fill:#ff8a78}
@keyframes tkgather{from{gap:92px;opacity:0;transform:scale(1.5,1)}to{gap:3px;opacity:1;transform:none}}
@keyframes tkbeat{0%{transform:none}25%{transform:scale(1.09);border-color:#fff}100%{transform:none}}
@keyframes tkstir{0%,100%{transform:none}20%{transform:translate(-9px,-6px) rotate(-5deg)}60%{transform:translate(8px,2px) rotate(4deg)}}
/* 手机：她发来的那句话，和芝士那一单。先举到眼前，再搁到边上；找袋子的时候又拿近 */
.tk-ph{position:absolute;left:50%;top:50%;width:300px;margin:-190px 0 0 -150px;padding:13px 11px 26px;border-radius:30px;background:#060607;border:2px solid #2d2f33;box-shadow:0 0 90px rgba(150,180,220,.22),0 18px 50px #000;color:#1b1d21;transform:translateY(120vh);transition:transform .55s cubic-bezier(.2,.9,.3,1),opacity .4s;z-index:3;transform-origin:0 0}
.tk-ph>div{border-radius:19px;overflow:hidden;background:#eceef1;padding:10px 14px 16px}
.tk-ph time{display:block;text-align:center;font:600 13px/1 var(--sans,system-ui,sans-serif);color:#555b64;padding:2px 0 12px}
.tk-ph .m{display:flex;flex-direction:column;align-items:flex-start;gap:5px;margin-bottom:14px}
.tk-ph .m i{font:600 13px/1.2 var(--sans,system-ui,sans-serif);color:#6b717b}
.tk-ph .m p{margin:0;padding:10px 13px;border-radius:5px 15px 15px;background:#fff;font:500 18px/1.5 var(--sans,system-ui,sans-serif)}
.tk-ph .o{padding:12px 14px 13px;border-radius:13px;background:#fff;border-top:5px solid #f0a020;font-family:var(--sans,system-ui,sans-serif)}
.tk-ph .o span{display:flex;justify-content:space-between;font-size:14px;line-height:1.3;color:#6b717b}.tk-ph .o span+b{margin-top:8px}
.tk-ph .o em{font-style:normal;color:#b86e00;font-weight:600}
.tk-ph .o b{display:block;font-size:32px;line-height:1.2;font-weight:900;letter-spacing:.01em;white-space:nowrap}
.tk-ph[data-at="brief"]{transform:none}
.tk-ph[data-at="side"],.tk-ph[data-at="near"],.tk-ph[data-at="off"]{left:16px;top:auto;bottom:18px;margin:0;width:204px;padding:9px 8px 9px;border-radius:20px;transform:rotate(-3deg);box-shadow:0 6px 24px #000}
.tk-ph[data-at="near"]{transform:scale(1.22) rotate(-3deg);transform-origin:0 100%}
.tk-ph[data-at="off"]{transform:translateY(60vh);opacity:0}
.tk-ph:not([data-at="brief"]) time,.tk-ph:not([data-at="brief"]) .m{display:none}
.tk-ph:not([data-at="brief"])>div{padding:0;border-radius:13px}
.tk[data-warm]>*:not(.tk-ph){opacity:.004!important;pointer-events:none!important}
.tk-ph.is-no{animation:tkno .5s}
@keyframes tkno{0%,100%{translate:0}15%,55%{translate:-11px}35%,75%{translate:11px}}
.tk-side{position:absolute;right:calc(20px + env(safe-area-inset-right,0px));top:calc(62px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;align-items:flex-end;gap:16px;transition:opacity .4s}
.tk-temp{position:relative;font-weight:800;font-size:46px;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--c,#ffbf80);text-shadow:0 1px 10px rgba(0,0,0,.7);transition:color .4s}
.tk-temp.is-low{animation:tklow .8s ease-in-out infinite}
@keyframes tklow{0%,100%{transform:none;filter:none}50%{transform:scale(1.13);filter:brightness(1.7) drop-shadow(0 0 9px rgba(120,180,230,.9))}}
.tk-temp.is-hit{animation:tkhit .5s}
@keyframes tkhit{0%{transform:translate(-7px,5px) scale(1.22);color:#ff6a52}100%{transform:none}}
.tk-temp i{position:absolute;left:8px;right:22px;bottom:96%;height:40px;opacity:var(--s,1);pointer-events:none}
.tk-temp i svg{width:100%;height:100%;overflow:visible;fill:none;stroke:rgba(255,236,214,.5);stroke-width:4;stroke-linecap:round;filter:blur(2.6px)}
.tk-temp path{animation:tkst 2.6s linear infinite}.tk-temp path:nth-child(2){animation-delay:-.9s}.tk-temp path:nth-child(3){animation-delay:-1.8s}
@keyframes tkst{0%{transform:translateY(12px);opacity:0}35%{opacity:.9}100%{transform:translateY(-14px);opacity:0}}
.tk-watch{position:relative;width:104px;height:62px;border-radius:13px;background:linear-gradient(160deg,#2b2d2f,#121314 60%);box-shadow:0 5px 16px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.16),inset 0 0 0 1px #000}
.tk-watch::before,.tk-watch::after{content:"";position:absolute;left:21px;right:21px;height:13px;background:linear-gradient(90deg,#0c0d0e,#212325 50%,#0c0d0e)}
.tk-watch::before{bottom:100%;border-radius:4px 4px 0 0;opacity:.8}.tk-watch::after{top:100%;border-radius:0 0 4px 4px;opacity:.8}
.tk-lcd{position:absolute;inset:9px 10px;border-radius:4px;background:linear-gradient(#97a088,#838c76);box-shadow:inset 0 2px 5px rgba(0,0,0,.55);overflow:hidden}
.tk-lcd canvas{position:absolute;inset:0;width:100%;height:100%}
.tk-end{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#020203;pointer-events:none;overflow:hidden}
.tk-end img{position:absolute;inset:-4%;width:108%;height:108%;object-fit:cover;filter:blur(3px) saturate(.75) brightness(.95);animation:tkimg 9s ease-out both}
.tk-end::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,transparent 20%,rgba(0,0,0,.72) 82%)}
@keyframes tkimg{from{transform:scale(1.07)}to{transform:none}}
.tk-end p{position:relative;z-index:1;margin:0;padding:0 6vw;display:flex;flex-wrap:wrap;justify-content:center;gap:.14em .5em;font-size:clamp(38px,6.5vw,116px);font-weight:900;line-height:1.16;letter-spacing:.035em;text-align:center;color:#ece5d6;text-shadow:0 .03em .5em rgba(0,0,0,.9)}
.tk-end p.short{font-size:clamp(60px,10.5vw,190px);letter-spacing:.06em}
.tk-end span{white-space:nowrap}
.tk-end em{font-style:normal;color:#c43a2c}
.tk-end .cold{background:linear-gradient(178deg,#f3d3a6 8%,#b9b7ab 46%,#6d8aa0 92%);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 .03em .22em rgba(0,0,0,.85))}
@media (max-width:759px),(pointer:coarse){
.tk::after{content:"";position:absolute;left:0;right:0;bottom:0;height:190px;background:linear-gradient(transparent,rgba(0,0,0,.82) 45%)}
.tk[data-off]::after{opacity:0}
.tk-key{bottom:0;width:50%;height:min(30%,250px);z-index:1}
.tk-key[data-k="-1"]{left:0}.tk-key[data-k="1"]{left:50%}
.tk[data-mode="bag"] .tk-key{height:164px}
.tk-pad{left:50%;top:auto;bottom:calc(24px + env(safe-area-inset-bottom,0px));right:auto;width:124px;height:132px;margin-left:-62px}
.tk-key svg{width:62px;height:101px}.tk-key b{display:none}
.tk-still{z-index:1;bottom:calc(24px + env(safe-area-inset-bottom,0px));width:176px;height:132px;margin-left:-88px;border-radius:66px}.tk-still svg{width:62px;height:101px}
.tk-ph[data-at="side"],.tk-ph[data-at="near"],.tk-ph[data-at="off"]{left:12px;top:calc(56px + env(safe-area-inset-top,0px));bottom:auto;width:150px;padding:7px 6px;border-radius:16px}
.tk-ph[data-at="near"]{transform:scale(1.12) rotate(-3deg);transform-origin:0 0}.tk-ph[data-at="off"]{transform:translateX(-120vw)}
.tk-ph:not([data-at="brief"]) .o{padding:7px 10px 9px}.tk-ph:not([data-at="brief"]) .o span{font-size:12px}.tk-ph:not([data-at="brief"]) .o span+b{margin-top:3px}.tk-ph:not([data-at="brief"]) .o b{font-size:27px}
.tk-side{right:14px;top:calc(56px + env(safe-area-inset-top,0px));gap:14px;transform:scale(.86);transform-origin:100% 0}
.tk-end p{font-size:clamp(36px,11vw,72px);flex-direction:column;align-items:center}.tk-end p.short{font-size:clamp(60px,21vw,130px)}
}`;
const svg = (k, d) => `<svg class="ic ic-${k}" viewBox="0 0 44 72" aria-hidden="true">${d}</svg>`;
const SOLE_D = '<path d="M20 1C30 0 37 9 37 21c0 10-4 14-5 22-1 5 1 8 1 13 0 9-5 15-12 15-8 0-12-6-12-14 0-7 3-10 2-17C10 33 6 28 6 19 6 8 11 2 20 1Z"/>';
const ICONS = svg('foot', SOLE_D) + svg('bag', '<path d="M29 14 10 36 29 58"/>') + svg('fist', '<path d="M12 66V49C5 44 3 38 4 28c0-4 5-5 7-2V17c0-5 7-5 8 0 0-5 7-6 8 0 1-5 7-4 8 1 1-4 6-3 6 2v16c0 7-3 10-6 13v17Z"/><path d="M11 27v9M19 18v13M27 18v13M35 19v12"/>');
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };

function hud(g, W, press) {
  WW.games.css('wwg-css-takeout', CSS);
  const el = WW.games._el, H = {};
  const key = (k, t) => { const n = el('div', { class: 'tk-key', 'data-k': k, role: 'button', 'aria-label': t }); n.innerHTML = `<div class="tk-pad">${ICONS}</div><b>${t}</b>`; const dn = (e) => { e.preventDefault(); if (e.target.closest('.tk-pad,b') || !H.tapBag?.(e)) press(k); }; n.addEventListener('pointerdown', dn); return n; };
  const keys = { '-1': key(-1, 'A'), 1: key(1, 'D') };
  const deg = document.createTextNode(''), steam = el('i', { html: '<svg viewBox="0 0 60 40"><path d="M14 38c-8-10 8-14 0-28"/><path d="M31 38c-8-10 8-14 0-28"/><path d="M48 38c-8-10 8-14 0-28"/></svg>' });
  const temp = el('div', { class: 'tk-temp' }, steam, deg), lcd = el('canvas', { width: 252, height: 132 });
  const feet = el('div', { class: 'tk-still', html: svg('two', SOLE_D) + svg('two', SOLE_D) });
  const root = el('div', { class: 'tk', 'data-off': '', 'data-mode': 'foot' }, keys['-1'], keys[1], feet, el('div', { class: 'tk-side' }, temp, el('div', { class: 'tk-watch' }, el('div', { class: 'tk-lcd' }, lcd))));
  g.panel.body.append(root);
  // at: brief 举在眼前 / side 搁在边上 / near 找袋子时拿近 / null 收起来
  const now = new Date(), ph = el('div', { class: 'tk-ph' }); ph.innerHTML = `<div><time>${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}</time><div class="m"><i>寞寞</i><p>芝士的外卖还在楼下呢，你去帮他拿一下。</p></div><div class="o"><span>外卖<em>已送达</em></span><b>芝士焗饭</b></div></div>`; root.append(ph);
  H.phone = (at) => { if (at === undefined) return ph.dataset.at || null; ph.dataset.at = at || 'off'; };
  H.phoneNo = () => { ph.classList.remove('is-no'); void ph.offsetWidth; ph.classList.add('is-no'); };
  const x = lcd.getContext('2d'); let shown = '', dTemp = null;
  const digit = (ch, ox, w, h, on) => { const t = 9, m = h / 2, R = { a: [t, 0, w - 2 * t, t], b: [w - t, t, t, m - 1.5 * t], c: [w - t, m + t / 2, t, m - 1.5 * t], d: [t, h - t, w - 2 * t, t], e: [0, m + t / 2, t, m - 1.5 * t], f: [0, t, t, m - 1.5 * t], g: [t, m - t / 2, w - 2 * t, t] }; for (const s of 'abcdefg') { x.fillStyle = on && SEG[ch].includes(s) ? 'rgba(20,24,18,.92)' : 'rgba(20,24,18,.07)'; const [a, b, c, d] = R[s]; x.fillRect(ox + a + 1, 26 + b + 1, c - 2, d - 2); } };
  H.watch = (sec, colon) => { const t = Math.floor(sec), k = t + (colon ? ':' : ' '); if (k === shown) return; shown = k; x.clearRect(0, 0, 252, 132); x.setTransform(1, 0, -0.08, 1, 10, 0); const d = String(Math.floor(t / 60) % 10) + String(t % 60).padStart(2, '0'); digit(d[0], 22, 48, 82, true); digit(d[1], 108, 48, 82, true); digit(d[2], 170, 48, 82, true); x.fillStyle = colon ? 'rgba(20,24,18,.92)' : 'rgba(20,24,18,.07)'; x.fillRect(84, 48, 9, 11); x.fillRect(84, 76, 9, 11); x.setTransform(1, 0, 0, 1, 0, 0); };
  const hot = new THREE.Color('#ffb46a'), mid = new THREE.Color('#e9dcc6'), cold = new THREE.Color('#7fa3bd'), c = new THREE.Color();
  H.temp = (v, lo, hi) => { const k = clamp((v - lo) / (hi - lo), 0, 1), d = Math.ceil(v - 0.001); if (d !== dTemp) { dTemp = d; deg.data = d + '°'; } c.copy(cold).lerp(mid, clamp(k * 3, 0, 1)).lerp(hot, clamp(k * 1.6 - 0.5, 0, 1)); temp.style.setProperty('--c', '#' + c.getHexString()); steam.style.setProperty('--s', (k * 1.05).toFixed(2)); temp.classList.toggle('is-low', d <= lo + 6); };
  H.jolt = () => { temp.classList.remove('is-hit'); void temp.offsetWidth; temp.classList.add('is-hit'); };
  let want = 9;
  H.want = (w) => { if (w === want) return; want = w; for (const k of [-1, 1]) keys[k].classList.toggle('is-next', w === 0 || w === k); };
  // 两只脚并拢站定；beat 心跳一下，stir 动了一下
  H.still = (on) => { if (root.hasAttribute('data-still') !== on) { feet.classList.remove('beat', 'is-bad'); root.toggleAttribute('data-still', on); } };
  const once = (c) => { feet.classList.remove('beat', 'is-bad'); void feet.offsetWidth; feet.classList.add(c); };
  H.beat = () => { if (!feet.classList.contains('is-bad')) once('beat'); }; H.stir = () => { once('is-bad'); setTimeout(() => feet.classList.remove('is-bad'), 300); };
  H.clear = (on) => root.toggleAttribute('data-clear', on);
  H.mode = (m) => { if (root.dataset.mode !== m) root.dataset.mode = m; };
  H.down = (k, bad) => { const n = keys[k]; n.classList.add('is-down'); n.classList.toggle('is-bad', !!bad); setTimeout(() => n.classList.remove('is-down', 'is-bad'), bad ? 320 : 90); };
  // 屏幕上的键和温度有光晕，头一回画也要顿一下：看手机的时候先淡得看不见地画着
  H.warm = (on) => { root.toggleAttribute('data-warm', on); if (on) H.show(true); };
  H.show = (on) => { root.toggleAttribute('data-off', !on); };
  H.side = (on) => { root.querySelector('.tk-side').style.opacity = on ? '' : '0'; };
  let end = null;
  H.end = (line, shot) => {
    H.unend(); const p = el('p', { class: line.length < 6 ? 'short' : null });
    for (const part of line.split(' 外卖')) { const t = part.startsWith('凉') ? '外卖' + part : part; const s = el('span', { class: /^外卖凉了/.test(t) ? 'cold' : null }); s.innerHTML = t.replace(/(\d 楼)/, '<em>$1</em>'); if (/^外卖凉了 /.test(t)) { p.append(el('span', { class: 'cold', text: '外卖凉了' })); const r = el('span'); r.innerHTML = t.slice(5).replace(/(\d 楼)/, '<em>$1</em>'); p.append(r); } else p.append(s); }
    end = el('div', { class: 'tk-end', role: 'status' }, shot ? el('img', { src: shot, alt: '' }) : null, p); root.prepend(end); return end;
  };
  H.unend = () => { end?.remove(); end = null; };
  H.root = root;
  return H;
}

// ------------------------------------------------------------------ 搭楼
async function building(W, T) {
  const t = (f, m) => W.tex(ART + f, Object.assign({ repeat: [1, 1] }, m)), n = (f) => t(f, { linear: true });
  const [wall, wallN, dado, dadoN, tread, riser, floor, floorN, door, doorN, night, decal, crumple, skin, carton, rust, metal] = await Promise.all([
    t('wall.jpg'), n('wall_nor.jpg'), t('dado.jpg'), n('dado_nor.jpg'), t('tread.jpg'), t('riser.jpg'), t('floor.jpg'), n('floor_nor.jpg'), t('door.jpg'), n('door_nor.jpg'), W.tex(ART + 'night.jpg'), W.tex(ART + 'decal.png'), n('crumple_nor.jpg'), t('bag.jpg'), t('carton.jpg'), W.tex('img/games/pbr/rusty_metal_diff.jpg', { repeat: [1, 1], max: 512 }), W.tex('img/games/pbr/green_metal_rust_diff.jpg', { repeat: [1, 1], max: 512, process: (c, w, h) => { const d = c.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3, k = clamp((a[i] - a[i + 1]) / 40, 0, 0.8), v = Math.min(255, 70 + l * 1.05); a[i] = lerp(v, a[i], k); a[i + 1] = lerp(v, a[i + 1], k); a[i + 2] = lerp(v * 0.97, a[i + 2], k); } c.putImageData(d, 0, 0); } }),
  ]);
  const M = {
    wall: W.mat({ map: wall, normalMap: wallN, normalScale: [0.45, 0.45], roughness: 0.95 }),
    dado: W.mat({ map: dado, normalMap: dadoN, normalScale: [0.5, 0.5], roughness: 0.56 }),
    tread: W.mat({ map: tread, roughness: 0.86 }), riser: W.mat({ map: riser, roughness: 0.95 }),
    floor: W.mat({ map: floor, normalMap: floorN, normalScale: [0.7, 0.7], roughness: 0.9 }),
    slab: W.mat({ map: wall, color: 0x9d988c, roughness: 1 }),
    rail: W.mat({ map: rust, color: 0x6f7f78, roughness: 0.62, metalness: 0.35 }), grip: W.mat({ color: 0x5a2a20, roughness: 0.34 }),
    door: W.mat({ map: door, normalMap: doorN, normalScale: [1.1, 1.1], roughness: 0.42, metalness: 0.3 }), frame: W.mat({ map: rust, color: 0x5c4038, roughness: 0.7 }),
    grey: W.mat({ map: metal, color: 0x9aa39e, roughness: 0.6, metalness: 0.3 }), dark: W.mat({ color: 0x0b0b0c, roughness: 0.5 }), glass: W.mat({ color: 0x1a2226, roughness: 0.12, metalness: 0.2 }),
    mat: W.mat({ map: rust, color: 0x6a4038, roughness: 1 }), box: W.mat({ map: carton, roughness: 0.95 }),
    decal: W.mat({ map: decal, transparent: true, depthWrite: false, roughness: 0.95 }), night: W.mat({ map: night, unlit: true, color: 0x8f9bb4, fog: false }),
    pane: W.mat({ color: 0x141a24, unlit: true, transparent: true, opacity: 0.22, depthWrite: false }), black: W.mat({ color: 0x000000, unlit: true, fog: false }),
  };
  M.decal.polygonOffset = true; M.decal.polygonOffsetFactor = -2; M.dado.polygonOffset = true; M.dado.polygonOffsetFactor = -1;
  const R = (() => { let a = 90210; return () => { a = (Math.imul(1664525, a) + 1013904223) >>> 0; return a / 4294967296; }; })();
  const levels = [];
  for (let i = 0; i < LEVELS; i++) {
    const B = new Bricks(), g = new THREE.Group(), top = i === LEVELS - 1, H = top ? 2.72 : FH, ou = R() * 5, S = RISE / TREAD;
    const wallAt = (z, x0, x1, y0, y1) => { const U = (x) => x / 2.3, V2 = (y) => (y + i * FH) / 2.3; if (z < 0) B.quad('wall', V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z), [[U(x0), V2(y0)], [U(x1), V2(y0)], [U(x1), V2(y1)], [U(x0), V2(y1)]], 6); else B.quad('wall', V(x1, y0, z), V(x0, y0, z), V(x0, y1, z), V(x1, y1, z), [[U(x1) + 3, V2(y0)], [U(x0) + 3, V2(y0)], [U(x0) + 3, V2(y1)], [U(x1) + 3, V2(y1)]], 6); };
    const wallX = (x, z0, z1, y0, y1) => { const U = (z) => z / 2.3 + 0.4, V2 = (y) => (y + i * FH) / 2.3, a = x < 0; const P = a ? [[z1, y0], [z0, y0], [z0, y1], [z1, y1]] : [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]; B.quad('wall', ...P.map(([z, y]) => V(x, y, z)), P.map(([z, y]) => [U(z), V2(y)]), 3); };
    const E = 0.006, DH = 1.18;
    const dadoZ = (z, x0, y0, x1, y1, lo = 0) => { const s = z < 0 ? 1 : -1, u = (x) => x / 2.3 + ou, zz = z + s * E, a = [x0, y0], b = [x1, y1]; const [p, q] = z < 0 ? [a, b] : [b, a]; B.quad('dado', V(p[0], p[1] - lo, zz), V(q[0], q[1] - lo, zz), V(q[0], q[1] + DH, zz), V(p[0], p[1] + DH, zz), [[u(p[0]), 0], [u(q[0]), 0], [u(q[0]), 0.985], [u(p[0]), 0.985]], 2); };
    const dadoX = (x, z0, z1, y0, h = DH) => { const a = x < 0, xx = x + (a ? E : -E), P = a ? [z1, z0] : [z0, z1], v = 0.985 * h / DH; B.quad('dado', V(xx, y0, P[0]), V(xx, y0, P[1]), V(xx, y0 + h, P[1]), V(xx, y0 + h, P[0]), [[P[0] / 2.3 + ou, 0], [P[1] / 2.3 + ou, 0], [P[1] / 2.3 + ou, v], [P[0] / 2.3 + ou, v]]); };
    // 四面墙
    for (const z of [-ZW, ZW]) wallAt(z, XD, XW, top ? -0.2 : 0, H);
    const openTop = top;
    if (openTop) { wallX(XD, -ZW, 0.25, 0, H); wallX(XD, 1.19, ZW, 0, H); wallX(XD, 0.25, 1.19, 2.04, H); } else wallX(XD, -ZW, ZW, 0, H);
    // 窗：转角平台那面墙开个洞
    const wy0 = HALFH + 0.92, wy1 = HALFH + 2.0, ww = 0.56;
    if (!top) {
      const hi = FH + HALFH;                         // 窗墙的分层跟着转角平台走
      wallX(XW, -ZW, -ww, i ? HALFH : 0, hi); wallX(XW, ww, ZW, i ? HALFH : 0, hi); wallX(XW, -ww, ww, i ? HALFH : 0, wy0); wallX(XW, -ww, ww, wy1, hi);
      B.box('slab', XW, wy0 - 0.02, -ww, XW + 0.22, wy0, ww, 0.5, 'xXyzZ'); B.box('slab', XW, wy1, -ww, XW + 0.22, wy1 + 0.02, ww, 0.5, 'xXYzZ');
      for (const s of [-1, 1]) B.quad('slab', ...(s < 0 ? [V(XW, wy0, -ww), V(XW + 0.22, wy0, -ww), V(XW + 0.22, wy1, -ww), V(XW, wy1, -ww)] : [V(XW + 0.22, wy0, ww), V(XW, wy0, ww), V(XW, wy1, ww), V(XW + 0.22, wy1, ww)]));
      for (const z of [-ww, -0.02, ww - 0.04]) B.box('rail', XW + 0.1, wy0, z, XW + 0.14, wy1, z + 0.04, 2); for (const y of [wy0, wy0 + 0.72, wy1 - 0.04]) B.box('rail', XW + 0.1, y, -ww, XW + 0.14, y + 0.04, ww, 2);
      B.quad('pane', V(XW + 0.12, wy0, -ww), V(XW + 0.12, wy0, ww), V(XW + 0.12, wy1, ww), V(XW + 0.12, wy1, -ww));
      const o = (R() - 0.5) * 0.3, k = i * 0.03; B.quad('night', V(XW + 0.6, HALFH + 0.45, -1.3), V(XW + 0.6, HALFH + 0.45, 1.3), V(XW + 0.6, HALFH + 2.45, 1.3), V(XW + 0.6, HALFH + 2.45, -1.3), [[0.02 + o * 0.2, k], [0.98 + o * 0.05, k], [0.98 + o * 0.05, 0.8 + k], [0.02 + o * 0.2, 0.8 + k]]);
    } else wallX(XW, -ZW, ZW, HALFH - FH, H);
    // 地、平台、天花
    const fl = (x0, x1, z0, z1, y, k) => B.quad(k || 'floor', V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), [[x0 / 2.2 + ou, z1 / 2.2], [x1 / 2.2 + ou, z1 / 2.2], [x1 / 2.2 + ou, z0 / 2.2], [x0 / 2.2 + ou, z0 / 2.2]], 3);
    const ce = (x0, x1, z0, z1, y) => B.quad('slab', V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), [[x0 / 2.3, z0 / 2.3], [x1 / 2.3, z0 / 2.3], [x1 / 2.3, z1 / 2.3], [x0 / 2.3, z1 / 2.3]], 2);
    if (i === 0) fl(XD, XW, -ZW, ZW, 0); else { fl(XD, 0, -ZW, ZW, 0); ce(XD, 0, -ZW, ZW, -0.16); B.box('slab', -0.2, -0.34, -ZW, 0, 0, ZW, 0.45, 'yY'); B.box('slab', -0.2, -0.34, -ZW, 0, -0.16, ZW, 0.45, 'xXYzZ'); }
    if (top) ce(XD, XW, -ZW, ZW, H);
    dadoX(XD, -ZW, i === 0 ? ZW : -1.19, 0); if (i) { dadoX(XD, -0.25, 0.25, 0); dadoX(XD, 1.19, ZW, 0); }
    for (const z of [-ZW, ZW]) dadoZ(z, XD, 0, 0, 0);
    if (!top) {
      fl(RUN, XW, -ZW, ZW, HALFH); if (true) { ce(RUN, XW, -ZW, ZW, HALFH - 0.14); B.box('slab', RUN, HALFH - 0.32, -ZW, RUN + 0.2, HALFH, ZW, 0.45, 'Yy'); }
      dadoX(XW, -ZW, -ww, HALFH); dadoX(XW, -ww, ww, HALFH, i === LEVELS - 2 ? DH : 0.9); dadoX(XW, ww, ZW, HALFH);
      for (const z of [-ZW, ZW]) dadoZ(z, RUN, HALFH, XW, HALFH);
      dadoZ(-ZW, 0, 0, RUN, HALFH, 0.13); dadoZ(ZW, 0, FH, RUN, HALFH, 0.13);
      // 两跑楼梯
      for (const f of [0, 1]) {
        const z0 = f ? GAP : -ZW, z1 = f ? ZW : -GAP, y0 = f ? HALFH : 0, X = (d) => (f ? RUN - d : d), sg = f ? -1 : 1, zi = f ? GAP : -GAP;
        const rot = R();
        for (let k = 1; k <= 9; k++) {
          const xa = X((k - 1) * TREAD), xb = X(k * TREAD), y = y0 + k * RISE, uu = rot * 3 + k * 0.37;
          // 踢面朝下楼的方向
          const rz = f ? [z1, z0] : [z0, z1];
          B.quad('riser', ...(f ? [V(xa, y - RISE, z1), V(xa, y - RISE, z0), V(xa, y, z0), V(xa, y, z1)] : [V(xa, y - RISE, z0), V(xa, y - RISE, z1), V(xa, y, z1), V(xa, y, z0)]), [[uu, 0], [uu + 1, 0], [uu + 1, 1], [uu, 1]]);
          if (k < 9) {
            const nose = xa - sg * 0.018;
            B.quad('tread', ...(f ? [V(nose, y, z1), V(nose, y, z0), V(xb, y, z0), V(xb, y, z1)] : [V(nose, y, z0), V(nose, y, z1), V(xb, y, z1), V(xb, y, z0)]), [[uu, 0], [uu + 1, 0], [uu + 1, 1], [uu, 1]]);
            B.quad('slab', ...(f ? [V(xa, y - 0.03, z1), V(xa, y - 0.03, z0), V(nose, y - 0.03, z0), V(nose, y - 0.03, z1)].reverse() : [V(xa, y - 0.03, z0), V(xa, y - 0.03, z1), V(nose, y - 0.03, z1), V(nose, y - 0.03, z0)].reverse()));
            B.quad('tread', ...(f ? [V(nose, y - 0.03, z1), V(nose, y - 0.03, z0), V(nose, y, z0), V(nose, y, z1)] : [V(nose, y - 0.03, z0), V(nose, y - 0.03, z1), V(nose, y, z1), V(nose, y, z0)]), [[uu, 0], [uu + 1, 0], [uu + 1, 0.1], [uu, 0.1]]);
            // 靠井那一侧的踏步断面
            const lo = (k - 1) * RISE - 0.14 + y0, lb = k * RISE - 0.14 + y0, a = V(xa, lo, zi), b = V(xb, lb, zi), c = V(xb, y, zi), d = V(xa, y, zi);
            const uv = [[xa / 2, lo / 2], [xb / 2, lb / 2], [xb / 2, y / 2], [xa / 2, y / 2]];
            if (f) B.quad('slab', b, a, d, c, [uv[1], uv[0], uv[3], uv[2]]); else B.quad('slab', a, b, c, d, uv);
          }
        }
        // 板底
        const A0 = y0 - 0.14, A1 = y0 + 8 * RISE - 0.14, u8 = 1.1, p = [V(X(0), A0, z0), V(X(RUN), A1, z0), V(X(RUN), A1, z1), V(X(0), A0, z1)];
        B.quad('slab', ...(f ? [p[1], p[0], p[3], p[2]] : p), [[0, 0], [u8, 0], [u8, 0.5], [0, 0.5]], 2);
        // 扶手：方钢立杆两根一级，木头扶手磨得发亮
        const zr = f ? GAP + 0.05 : -GAP - 0.05;
        for (let k = 1; k <= 8; k++) for (const q of [0.25, 0.75]) { const x = X((k - 1 + q) * TREAD), yb = y0 + k * RISE; B.rod('rail', V(x, yb, zr), V(x, y0 + (k - 1 + q) * RISE + RISE * 0.7 + 0.86, zr), 0.0075, 5); }
        const ya = y0 + RISE * 0.7 + 0.86, yb = ya + 8 * RISE;
        B.rod('grip', V(X(-0.02), ya, zr), V(X(RUN + 0.02), yb, zr), 0.026, 10); B.rod('rail', V(X(0), ya - 0.62, zr), V(X(RUN), yb - 0.62, zr), 0.009, 5);
        for (const [x, y] of [[X(-0.04), y0], [X(RUN + 0.06), y0 + HALFH]]) B.box('rail', x - 0.018, y, zr - 0.018, x + 0.018, y + 1.02, zr + 0.018, 2);
      }
      // 井口两头的弯头
      B.rod('grip', V(RUN + 0.05, HALFH + 0.94, -GAP - 0.05), V(RUN + 0.05, HALFH + 0.94, GAP + 0.05), 0.026, 10);
      if (i) B.rod('grip', V(-0.04, 0.96, -GAP - 0.05), V(-0.04, 0.96, GAP + 0.05), 0.026, 10);
    } else {      // 顶层：再往上没有楼梯了，平台边上一道栏杆
      for (let z = -ZW + 0.06; z < 0.12; z += 0.12) B.rod('rail', V(-0.05, 0, z), V(-0.05, 0.98, z), 0.0075, 5); B.rod('grip', V(-0.05, 1, -ZW), V(-0.05, 1, GAP + 0.05), 0.026, 10);
    }
    // 门：每层两户。门框、门板、把手、猫眼、门缝
    if (i) for (const zc of [-0.72, 0.72]) {
      const z0 = zc - 0.47, z1 = zc + 0.47, x = XD;
      B.box('frame', x - 0.02, 0, z0 - 0.05, x + 0.055, 2.06, z0 + 0.01, 1.4); B.box('frame', x - 0.02, 0, z1 - 0.01, x + 0.055, 2.06, z1 + 0.05, 1.4); B.box('frame', x - 0.02, 2.02, z0 - 0.05, x + 0.055, 2.09, z1 + 0.05, 1.4);
      if (!(top && zc > 0)) { B.quad('door', V(x + 0.02, 0.02, z1), V(x + 0.02, 0.02, z0), V(x + 0.02, 2.03, z0), V(x + 0.02, 2.03, z1)); B.box('grey', x + 0.02, 0.94, zc - 0.41, x + 0.04, 1.12, zc - 0.35, 2); B.rod('grey', V(x + 0.075, 1.04, zc - 0.38), V(x + 0.075, 1.04, zc - 0.26), 0.009, 8); B.rod('grey', V(x + 0.03, 1.04, zc - 0.38), V(x + 0.08, 1.04, zc - 0.38), 0.011, 8); B.rod('dark', V(x + 0.02, 1.52, zc), V(x + 0.032, 1.52, zc), 0.012, 10); }
      if (R() < 0.7 && !(top && zc > 0)) B.box('mat', x + 0.1, 0.002, zc - 0.27, x + 0.44, 0.02, zc + 0.27, 1, 'y');        // 门口的垫子
    }
    // 电表箱和线管：楼层平台的侧墙上
    const mz = i % 2 ? ZW : -ZW, s = mz > 0 ? -1 : 1, bx = (x0, y0, x1, y1, d, k) => B.box(k, x0, y0, Math.min(mz, mz + s * d), x1, y1, Math.max(mz, mz + s * d), 1.6);
    if (i) { bx(-1.28, 1.32, -0.5, 1.96, 0.11, 'grey'); for (const [a, b] of [[-1.23, 1.66], [-0.86, 1.66], [-1.23, 1.37], [-0.86, 1.37]]) { bx(a, b, a + 0.31, b + 0.25, 0.122, 'frame'); bx(a + 0.05, b + 0.08, a + 0.26, b + 0.21, 0.127, 'glass'); } B.rod('grey', V(-0.9, 1.96, mz + s * 0.04), V(-0.9, H, mz + s * 0.04), 0.022, 8); B.rod('grey', V(-0.62, 1.96, mz + s * 0.03), V(-0.62, H, mz + s * 0.03), 0.012, 6); B.rod('dark', V(-1.1, 1.32, mz + s * 0.02), V(-1.1, 0, mz + s * 0.02), 0.008, 5); }
    for (const z of [0.24, 0.3]) B.rod('dark', V(XD, H - 0.22 - z * 0.1, -ZW + z * 0.06), V(XW, H - 0.2 - z * 0.1, -ZW + z * 0.06), 0.006, 4);
    // 小广告、水渍、手印
    const dec = (c, w, z, x, y, rx = 0) => { const u0 = (c % 4) / 4, v1 = 1 - Math.floor(c / 4) / 2, h = w, u1 = u0 + 0.25, v0 = v1 - 0.5, q = z < 0 ? 1 : -1, zz = z + q * 0.011; const c0 = Math.cos(rx), s0 = Math.sin(rx), p = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => V(x + q * (a * c0 - b * s0), y + a * s0 + b * c0, zz)); B.quad('decal', ...p, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
    const decX = (c, w, x, z, y) => { const u0 = (c % 4) / 4, v1 = 1 - Math.floor(c / 4) / 2, q = x < 0 ? -1 : 1, xx = x - q * 0.011; B.quad('decal', V(xx, y - w / 2, z - q * w / 2), V(xx, y - w / 2, z + q * w / 2), V(xx, y + w / 2, z + q * w / 2), V(xx, y + w / 2, z - q * w / 2), [[u0, v1 - 0.5], [u0 + 0.25, v1 - 0.5], [u0 + 0.25, v1], [u0, v1]]); };
    if (!top) {
      for (let k = 0; k < 8; k++) { const x = 0.15 + R() * (RUN - 0.2); dec(Math.floor(R() * 5), 0.17 + R() * 0.13, -ZW, x, x * S + 1.0 + R() * 0.75, S * 0.0 + (R() - 0.5) * 0.3); }
      for (let k = 0; k < 7; k++) { const x = 0.15 + R() * (RUN - 0.2); dec(Math.floor(R() * 5), 0.17 + R() * 0.13, ZW, x, FH - x * S + 0.95 + R() * 0.7, (R() - 0.5) * 0.3); }
      dec(6, 1.3, -ZW, 1.1, 1.1 * S + 1.2, Math.atan(S)); dec(6, 1.2, ZW, 1.0, FH - 1.0 * S + 1.2, Math.atan(S)); dec(5, 1.5, R() < 0.5 ? -ZW : ZW, RUN + 0.5, HALFH + 1.9);
      for (let k = 0; k < 3; k++) decX(Math.floor(R() * 5), 0.18 + R() * 0.12, XW, (R() < 0.5 ? -1 : 1) * (0.72 + R() * 0.35), HALFH + 1.1 + R() * 0.7);
    }
    if (i) { decX(7, 0.3, XD + 0.03, -0.72, 1.34); if (!top) decX(7, 0.3, XD + 0.03, 0.72, 1.34); decX(5, top ? 0.46 : 1.0, XD, 0, H - 0.5); }
    // 楼道里堆的东西
    if (!top && i && R() < 0.75) { const z = i % 2 ? -0.98 : 0.98, w = 0.3 + R() * 0.12, h = 0.3 + R() * 0.2; B.box('box', XW - w - 0.06, HALFH, z - 0.2, XW - 0.06, HALFH + h, z + 0.2, 1.2); if (R() < 0.6) B.box('box', XW - w - 0.02, HALFH + h, z - 0.17, XW - 0.12, HALFH + h + 0.2, z + 0.15, 1.2); }
    if (i === 0) { B.box('slab', 1.25, 0, GAP, 1.4, 1.86, ZW, 0.45, 'yY'); for (const [x, z, w, h] of [[0.7, 0.95, 0.5, 0.42], [0.78, 0.9, 0.4, 0.3], [0.3, 1.02, 0.36, 0.5]]) B.box('box', x, h === 0.3 ? 0.42 : 0, z - 0.2, x + w, (h === 0.3 ? 0.42 : 0) + h, z + 0.22, 1.2); }
    B.build(W, M, g); g.position.y = i * FH; W.scene.add(g);
    // 楼层牌：红漆喷的数字，上下楼时换
    const num = W.canvasTex(256, 256, () => {}, {}); const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), W.mat({ map: num, transparent: true, depthWrite: false, roughness: 0.9 })); sign.position.set(XD + 0.014, 1.62, 0); sign.rotation.y = Math.PI / 2; sign.visible = i > 0; g.add(sign);
    const paint = (k) => num.redraw((c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#a3231c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 210px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif'; c.save(); c.translate(w / 2, h * 0.54); c.scale(0.92, 1); c.fillText(String(k), 0, 0); c.restore(); c.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 170; q++) { c.globalAlpha = 0.25 + Math.random() * 0.6; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3, Math.random() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillRect(w * 0.49, 0, 6, h); c.globalCompositeOperation = 'source-over'; });
    levels.push({ g, sign, paint });
  }
  // 灯泡：每半层一只，挂在天花下面。真正发光的只有手边那两盏
  const lamps = [], bulbG = new THREE.SphereGeometry(0.032, 14, 10), capG = new THREE.CylinderGeometry(0.02, 0.028, 0.06, 10), cordG = new THREE.CylinderGeometry(0.0035, 0.0035, 0.16, 5);
  for (let h = 0; h < LEVELS * 2 - 1; h++) {
    const i = Math.floor(h / 2), half = h % 2, y = half ? i * FH + HALFH + FH - 0.14 : i * FH + (i === LEVELS - 1 ? 2.72 : FH - 0.16);
    const grp = new THREE.Group(), mat = W.mat({ unlit: true, color: 0x1a1512 }); grp.position.set(half ? RUN + 0.66 : -0.72, y, 0);
    const b = new THREE.Mesh(bulbG, mat), c = new THREE.Mesh(capG, M.dark), k = new THREE.Mesh(cordG, M.dark); b.position.y = -0.26; c.position.y = -0.2; k.position.y = -0.08; grp.add(b, c, k); W.scene.add(grp);
    lamps.push({ grp, mat, pos: V(grp.position.x, y - 0.26, 0), on: false });
  }
  return { M, levels, lamps, crumple, skin, R };
}

// ------------------------------------------------------------------ driveWraith 认的骨架接口（和 behind.js 里那份一样）
function skeleton(vrm) {
  const names = {};
  for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']) names[n] = n;
  const limbs = { shoulder: 'Shoulder', upperArm: 'UpperArm', lowerArm: 'LowerArm', hand: 'Hand', upperLeg: 'UpperLeg', lowerLeg: 'LowerLeg', foot: 'Foot', thumb1: 'ThumbMetacarpal', thumb2: 'ThumbProximal', thumb3: 'ThumbDistal' };
  for (const [short, long] of [['index', 'Index'], ['mid', 'Middle'], ['ring', 'Ring'], ['little', 'Little']]) [['1', 'Proximal'], ['2', 'Intermediate'], ['3', 'Distal']].forEach(([n, part]) => { limbs[short + n] = long + part; });
  for (const [short, long] of Object.entries(limbs)) { names[short + 'L'] = 'left' + long; names[short + 'R'] = 'right' + long; }
  vrm.scene.updateMatrixWorld(true);
  const boneIndexByName = {}, bones = [], rest = [], restPos = [], worldRestQuats = [], turn = new THREE.Quaternion(), euler = new THREE.Euler();
  for (const [short, long] of Object.entries(names)) {
    const bone = vrm.humanoid.getRawBoneNode(long); boneIndexByName[short] = bones.length;
    bones.push(bone); rest.push(bone.quaternion.clone()); restPos.push(bone.position.clone()); worldRestQuats.push(bone.getWorldQuaternion(new THREE.Quaternion()));
  }
  const back = worldRestQuats.map((q) => q.clone().invert());
  return {
    modelPivot: vrm.scene, bones, boneIndexByName, restPos, worldRestQuats,
    setBoneCharEuler(name, x, y, z) { const i = boneIndexByName[name]; if (i === undefined) return; turn.setFromEuler(euler.set(x, y, z)); bones[i].quaternion.copy(rest[i]).multiply(back[i]).multiply(turn).multiply(worldRestQuats[i]); },      // 头发由模型自己的弹簧骨带
    setFacialHorrorMorph(whisper, jaw) { vrm.expressionManager.setValue('wraithWhisper', whisper); vrm.expressionManager.setValue('wraithRattle', jaw); },
  };
}

// ------------------------------------------------------------------ 她那条旧白裙子：只改这一局里的材质，模型不动
// 破成锯齿的裙边和袖口补齐，加上往下坠的褶子，布比皮肤亮，黑里头也看得出是裙子
function dress(m) {
  const mat = m.material, im = mat.map.image, w = 1024, h = 1024, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h;
  // 褶子：下摆是竖着坠的长褶，身上和袖子是皱巴巴的碎褶（两层弯过的波叠起来，别成了条纹）
  const wave = (a) => 1 - Math.abs(Math.sin(a)), soft = (a) => 0.5 + 0.5 * Math.sin(a), H = (u, v) => {
    const q = u + 0.02 * Math.sin(v * 31 + Math.sin(u * 19) * 2), r = v + 0.025 * Math.sin(u * 27 + Math.sin(v * 23) * 2.4), long = clamp((v - 0.2) * 3, 0, 1) * (v < 0.785 ? 1 : 0);
    const pleat = wave(q * 44 + Math.sin(v * 6) * 0.9) * 0.6 + wave(q * 71 + 1.3 + Math.sin(v * 4) * 1.4) * 0.4, crush = wave(q * 58 + r * 7) * 0.5 + wave(q * 91 - r * 12 + 2) * 0.24 + soft(q * 21 + r * 52) * 0.2; return lerp(crush, pleat, long);
  };
  x.fillStyle = '#474a42'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h), D = d.data, S = 512, hs = new Float32Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) hs[j * S + i] = H(i / S, j / S);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = (j * w + i) * 4, f = hs[(j >> 1) * S + (i >> 1)], k = (0.5 + 0.62 * f) * (0.9 + 0.1 * Math.sin(i * 1.9) * Math.sin(j * 1.9)); D[q] *= k * 1.0; D[q + 1] *= k * 0.95; D[q + 2] *= k * 0.8; D[q + 3] = 255; } x.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(c); map.flipY = mat.map.flipY; map.colorSpace = mat.map.colorSpace; map.wrapS = mat.map.wrapS; map.wrapT = mat.map.wrapT; map.anisotropy = 4;
  const n = document.createElement('canvas'), y = n.getContext('2d', { willReadFrequently: true }); n.width = n.height = S; const e = y.createImageData(S, S), G = (i, j) => hs[((j + S) % S) * S + (i + S) % S];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (G(i + 1, j) - G(i - 1, j)) * 3.4, dy = (G(i, j + 1) - G(i, j - 1)) * 3.4, l = Math.hypot(dx, dy, 1), q = (j * S + i) * 4; e.data[q] = (-dx / l * 0.5 + 0.5) * 255; e.data[q + 1] = (dy / l * 0.5 + 0.5) * 255; e.data[q + 2] = (1 / l * 0.5 + 0.5) * 255; e.data[q + 3] = 255; } y.putImageData(e, 0, 0);
  const nor = new THREE.CanvasTexture(n); nor.flipY = map.flipY; nor.wrapS = nor.wrapT = THREE.RepeatWrapping;
  Object.assign(mat, { map, normalMap: nor, alphaTest: 0, transparent: false, roughness: 0.95 }); mat.normalScale.set(0.8, 0.8); mat.color.setScalar(1.7); mat.needsUpdate = true;
}
// 裙子底下看不见的身体不画：走路时膝盖就戳不出来
function undress(m) {
  const g = m.geometry, p = g.attributes.position, ix = g.index, keep = [], under = (i) => { const x = Math.abs(p.getX(i)), y = p.getY(i); return y > 0.24 && x < 0.49 && (x > 0.1 || y < 1.27); };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(under(a) && under(b) && under(c))) keep.push(a, b, c); }
  g.setIndex(keep); m.material.color.multiplyScalar(0.42);
}

// ------------------------------------------------------------------ 灯、镜头、手、袋子、架子、门、它
function stageUp(W, X, T) {
  const { M, levels, lamps, crumple, skin } = X.B, { scene, camera } = W;
  // ---- 灯
  const spot = W.light({ type: 'spot', color: LAMP, intensity: 0, distance: 8, angle: 1.16, penumbra: 0.75, decay: 1.5, shadow: 1024, target: [0, 0, 0] });
  spot.shadow.bias = -0.0012; spot.shadow.normalBias = 0.02; spot.shadow.radius = 3;
  const fillA = W.light({ color: LAMP, intensity: 0, distance: 4.2, decay: 1.7 }), fillB = W.light({ color: LAMP, intensity: 0, distance: 5, decay: 1.6 });
  const moon = W.light({ color: 0x6f8fc4, intensity: 1.0, distance: 5.2, decay: 1.1 }), self = W.light({ color: 0x8a98b4, intensity: 0.035, distance: 1.6, decay: 1.4 }); camera.add(self); self.position.set(0, 0.1, 0.05);
  const herL = W.light({ color: 0x9db4d8, intensity: 0, distance: 3, decay: 1.5 });
  let cur = -1, prev = -1, prevT = 0, lit = false; const glow = lamps.map(() => ({ k: 0, t: 9, on: false }));
  X.lampPos = () => lamps[clamp(cur, 0, lamps.length - 1)].pos;
  X.lamp = (idx, on) => { const l = glow[idx]; if (!l || l.on === on) return false; l.on = on; l.t = 0; return true; };
  X.lit = (on) => { lit = on; if (!on) { for (let i = 0; i < glow.length; i++) X.lamp(i, false); } else X.lamp(cur, true); };
  X.goLamp = (idx) => { if (idx === cur) return false; prev = cur; prevT = 0; cur = idx; if (lit) return X.lamp(cur, true); return false; };
  X.slamOn = () => { X.lit(true); for (const l of glow) if (l.on) l.t = 9; };          // 不闪，直接满亮：要跟响声落在同一帧
  X.lampK = 1; X.flick = 0;                           // 吓人那几下另外压；flick 还要闪多久
  // 别处的一盏自己亮了（楼下、楼上有动静）；idx 给 -1 就灭掉
  X.far = -1; X.farLamp = (idx) => { if (X.far >= 0 && X.far !== cur) X.lamp(X.far, false); X.far = idx; if (idx >= 0) { prev = idx; prevT = 0; X.lamp(idx, true); } };
  const tmp = new THREE.Color(), rimAt = V(), warmC = new THREE.Color(0xffe2c4);
  function lights(dt) {
    X.flick = Math.max(0, X.flick - dt); const fl = X.flick > 0 ? (Math.sin(W.t * 61) + Math.sin(W.t * 37) > 0.2 ? 0.12 : 0.9) : 1;
    prevT += dt; if (prev >= 0 && prev !== X.far && prevT > 1.25) { X.lamp(prev, false); prev = -1; }
    glow.forEach((l, i) => {
      l.t += dt; let k = l.on ? (l.t < 0.035 ? 0.65 : l.t < 0.085 ? 0.12 : 0.84 + 0.16 * Math.min(1, (l.t - 0.085) / 0.25)) : Math.max(0, l.k - dt * 16);
      if (l.on) k *= 0.975 + 0.025 * Math.sin(W.t * 31 + i); l.k = k * (l.on ? X.lampK * fl : 1);
      tmp.setRGB(1.0, 0.72, 0.42).multiplyScalar(0.05 + l.k * 4.2); lamps[i].mat.color.copy(tmp);
    });
    const c = lamps[clamp(cur, 0, lamps.length - 1)], kc = glow[clamp(cur, 0, lamps.length - 1)].k;
    spot.position.copy(c.pos); spot.target.position.set(c.pos.x + (c.pos.x > 1 ? -0.75 : 0.6), c.pos.y - 2.4, 0); spot.intensity = 17 * kc; spot.shadow.autoUpdate = kc > 0.02;        // 灯灭了不画影子；castShadow 不许动，一动全场材质重编
    fillA.position.copy(c.pos); fillA.position.y -= 0.12; fillA.intensity = 2.3 * kc;
    const o = prev >= 0 ? prev : clamp(cur, 0, lamps.length - 1); fillB.position.copy(lamps[o].pos); fillB.position.y -= 0.1; fillB.intensity = prev >= 0 ? 6.5 * glow[o].k : 0;
    self.intensity = 0.05 + (X.flash || 0) * 0.3 * Math.min(1, kc) + (X.herOn && !X.flash ? 0.1 : 0); self.color.setHex(X.flash || X.view === 'rack' ? 0xffe2c4 : 0x8a98b4); if (X.view === 'rack') self.intensity = 0.05 + 1.7 * kc; else if (!X.flash) { self.color.lerp(warmC, Math.min(1, kc)); self.intensity += 0.24 * Math.min(1, kc) + (X.glare || 0) * 1.5; }      // 灯亮着的时候，墙和台阶也把光弹回来：手里那袋不是一团黑
    self.position.set(0, X.flash ? -0.2 : 0.1, X.flash ? -0.02 : 0.05);
    const wy = Math.floor((camera.position.y - EYE - HALFH) / FH + 0.5); moon.position.set(XW - 0.62, clamp(wy, 0, LEVELS - 2) * FH + HALFH + 1.5, 0);
    // 黑里头她身上那一道冷边：灯灭了也看得出人在哪
    herL.intensity += ((X.herOn && !X.flash ? (X.run?.her ? clamp(1.35 - X.run.her.d, 0, 1) : 1.2) * (1 - 0.2 * Math.min(1, kc)) : 0) - herL.intensity) * (1 - Math.exp(-dt * 5)); if (X.herOn && X.her) { const q = X.her.root.position; rimAt.set(camera.position.x - q.x, 0, camera.position.z - q.z); const L = Math.max(0.2, rimAt.length()); const e = X.run?.phase === 'down' ? -0.42 : 0.42; herL.position.set(q.x + rimAt.z / L * e + rimAt.x / L * 0.5, q.y + 1.8, q.z - rimAt.x / L * e + rimAt.z / L * 0.5); }
    return kc;
  }

  // ---- 袋子
  const plastic = (c, r, o = {}) => W.mat(Object.assign({ color: c, map: skin, normalMap: crumple, normalScale: [0.6, 0.6], roughness: r, side: THREE.DoubleSide }, o));
  // 都是白塑料袋，只是有新有旧、落灰有多有少；今晚那两袋混在里头，得读名字
  const skins = [plastic(0xdedad2, 0.34), plastic(0xc3baa6, 0.8), plastic(0xd2cfc6, 0.5), plastic(0xb0a898, 0.95), plastic(0xd8cdb2, 0.6), plastic(0xbfc0ba, 0.75)];
  const geos = [1, 2, 3].map(bagGeometry); for (const q of geos) W.disposers.push(() => q.dispose());
  const slip = (name, old) => W.canvasTex(300, 340, (c, w, h) => {
    c.fillStyle = old ? '#a39a86' : '#f2efe6'; c.fillRect(0, 0, w, h); c.fillStyle = old ? 'rgba(50,44,36,.85)' : '#151515'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let px = 104; c.font = `900 ${px}px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif`; const m = c.measureText(name).width; const two = name.length > 3 && m / 272 > 1.35;
    const lines = two ? [name.slice(0, Math.ceil(name.length / 2)), name.slice(Math.ceil(name.length / 2))] : [name], wid = Math.max(...lines.map((q) => c.measureText(q).width)); px = Math.min(104, px * 266 / wid); c.font = `900 ${px}px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif`;
    lines.forEach((q, i) => c.fillText(q, w / 2, (two ? 74 : 108) + i * px * 1.08));
    c.globalAlpha = old ? 0.35 : 0.8; for (let y = 226; y < 268; y += 13) { let x = 24; while (x < 270) { const l = 8 + Math.random() * 40; c.fillRect(x, y, Math.min(l, 276 - x), 5); x += l + 8; } }
    let x = 34; while (x < 262) { const l = 1.5 + Math.random() * 5; c.fillRect(x, 284, l, 40); x += l + 2 + Math.random() * 4; } c.globalAlpha = 1;
    if (old) { for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${120 + Math.random() * 40},${110 + Math.random() * 40},${96 + Math.random() * 34},${Math.random() * 0.5})`; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 3); } }
  }, { max: 340 });
  const slipG = new THREE.PlaneGeometry(0.132, 0.15); W.disposers.push(() => slipG.dispose());
  function makeBag(i, name, isFresh, look = 0) {
    const o = new THREE.Group(), m = new THREE.Mesh(geos[i % 3], skins[look]); m.castShadow = m.receiveShadow = true; o.add(m);
    const tex = slip(name || '', !isFresh), mat = W.mat({ map: tex, roughness: 0.9, side: THREE.DoubleSide }), s = new THREE.Mesh(slipG, mat); s.position.set(0.01, 0.112, 0.112); s.rotation.set(-0.05, 0, 0.05); s.castShadow = false; s.receiveShadow = true; s.visible = !!name; o.add(s);
    return { o, m, s, setName(n) { mat.map.dispose(); mat.map = slip(n, !isFresh); mat.needsUpdate = true; s.visible = true; } };
  }

  // ---- 一楼的铁架子
  const rack = new THREE.Group(), RB = new Bricks(), rx = XD + 0.06, rowY = [0.3, 0.74, 1.18, 1.62];
  for (const z of [-0.68, 0.68]) for (const x of [rx, rx + 0.36]) RB.box('grey', x, 0, z - 0.014, x + 0.028, 2.0, z + 0.014, 2);
  for (const y of rowY) { RB.box('grey', rx, y - 0.018, -0.69, rx + 0.39, y, 0.69, 1.4); RB.box('frame', rx + 0.37, y - 0.04, -0.69, rx + 0.392, y, 0.69, 1.4); }
  RB.build(W, M, rack); scene.add(rack); rack.traverse((q) => { q.castShadow = true; });
  let shelf = [];
  const shelfPos = (i) => V(rx + 0.19, rowY[3 - Math.floor(i / 3)], (1 - (i % 3)) * (X.narrow ? 0.335 : 0.44));
  let packed = '';
  X.fillRack = (bags) => {
    const key = JSON.stringify(bags.map((b) => [b.name, b.fresh])); if (key === packed && shelf.every((b) => !b.open && !b.gone && b.o.visible)) return; packed = key;      // 排练时已经摆好的那一架，正式开始不重摆
    const shade = Math.floor(Math.random() * skins.length); for (const b of shelf) scene.remove(b.o); shelf = bags.map((b, i) => { const q = makeBag(i + 1, b.fresh ? null : b.name, b.fresh, (i * 5 + shade) % skins.length); q.home = shelfPos(i); q.o.position.copy(q.home); q.ry = -Math.PI / 2 + (((i * 37) % 11) / 11 - 0.5) * 0.35; q.o.rotation.y = q.ry; q.f = 0; q.k = 0; q.o.userData.bag = i; if (X.narrow) q.o.scale.setScalar(0.8); scene.add(q.o); return q; });
  };
  X.shelf = () => shelf;
  let sel = -1, seen = -1;
  X.select = (i) => { sel = i; }; X.flip = (i, name) => { shelf[i].setName(name); shelf[i].open = true; }; X.takeOff = (i) => { shelf[i].o.visible = false; bag.m.material = shelf[i].m.material; sel = -1; };
  X.tug = (i, mine) => { shelf[i].tug = { t: 0, mine }; if (!mine) X.puff(shelf[i].o.position, 90, 0.12); };
  function rackTick(dt) {
    const cam = camera.position, e = 1 - Math.exp(-dt * 18);
    shelf.forEach((b, i) => {
      const on = i === sel; b.k += ((on ? 1 : 0) - b.k) * e; b.f += ((b.open || on ? 1 : 0) - b.f) * (1 - Math.exp(-dt * 16));      // 一抽出来就在转身，名字跟着就到眼前
      const near = V(0, X.narrow ? -0.07 : -0.13, X.narrow ? -0.5 : -0.62).applyQuaternion(camera.quaternion).add(cam); near.z = lerp(near.z, b.home.z, X.narrow ? 0.05 : 0.22);
      // 去拿它：往怀里拎一把。旧袋子轻飘飘晃几下又搁回去；写着自己名字的那袋，拎到一半被里头猛地拽回去，撞在架子上
      let pull = 0, sway = 0, back = 0; if (b.tug) { const t = b.tug.t += dt; if (b.tug.mine) { pull = t < 0.2 ? ease(t / 0.2) : 0; back = t < 0.2 ? 0 : Math.exp(-(t - 0.2) * 5.5); sway = t > 0.2 ? Math.sin((t - 0.2) * 46) * Math.exp(-(t - 0.2) * 6) * 0.3 : 0; } else { pull = Math.sin(clamp(t / 0.42, 0, 1) * Math.PI); sway = Math.sin(t * 24) * Math.exp(-t * 4.2) * 0.34; } if (t > 1.2) b.tug = null; }
      b.o.position.lerpVectors(b.home, near, b.k * (1 - back)); b.o.position.y += Math.sin(b.k * Math.PI) * 0.03 + pull * 0.035; b.o.position.x += pull * 0.07;
      b.o.rotation.y = b.ry + (Math.PI * b.f) * (1 - 0) - b.f * (b.ry + Math.PI / 2) * b.k + Math.sin(b.f * Math.PI) * 0.12; b.o.rotation.z = Math.sin(b.k * Math.PI) * 0.12; b.o.rotation.x = sway;
    });
  }

  // ---- 手里那袋和两只手
  const fpv = createAnatomicalFpvSystem(THREE, W.renderer, 2, {});
  const sleeve = W.mat({ color: 0x46505c, map: X.denim, roughness: 0.95 }), cuff = W.mat({ color: 0x151a20, roughness: 0.95 });
  const R = fpv.createRiggedHandInstance(true, sleeve, cuff, tube), L = fpv.createRiggedHandInstance(false, sleeve, cuff, tube);
  for (const h of [R, L]) h.armRoot.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.receiveShadow = false; } });
  fpv.skinMat.envMapIntensity = 0; W.ps1ify(R.armRoot); W.ps1ify(L.armRoot);        // 皮肤自带一点透光，灯灭了要一起压下去
  [[1.12, 1.5, 0.9, -0.02], [1.16, 1.55, 0.95, 0.01], [1.2, 1.58, 1, 0.04], [1.24, 1.6, 1.02, 0.08]].forEach((c, i) => R.setFingerCurl(i, ...c, 0));
  R.aimThumbChain([-0.039, -0.018, -0.052], [-0.033, -0.032, -0.077], [-0.014, -0.037, -0.087], 0.5); R.setWristCurve(0.2, 0, 0);
  [[1.1, 1.25, 0.75, -0.02], [1.22, 1.34, 0.8, 0.01], [1.3, 1.42, 0.86, 0.04], [1.36, 1.46, 0.9, 0.08]].forEach((c, i) => L.setFingerCurl(i, ...c, 0));
  L.aimThumbChain([-0.039, -0.018, -0.052], [-0.033, -0.032, -0.077], [-0.014, -0.037, -0.087], 0.5);
  R.handPivot.rotation.order = L.handPivot.rotation.order = 'YXZ';
  const held = new THREE.Group(), hang = new THREE.Group(), bag = makeBag(1, '芝士焗饭', true); held.add(R.armRoot, hang); hang.add(bag.o); bag.o.position.y = -0.341; X.bag = bag; X.R = R; X.hang = hang; X.held = held; camera.add(held); held.visible = false;
  R.armRoot.position.set(0, 0, 0); R.handPivot.rotation.set(0.5, 0.62, -0.1); const grip = V(-0.002, -0.014, -0.084);      // 四根手指勾住的那一条
  bag.o.rotation.y = 0.62;
  const kn = new THREE.Group(); kn.add(L.armRoot); camera.add(kn); kn.visible = false;
  const pend = { a: 0, v: 0, b: 0, w: 0 }; X.bagHas = 0;
  X.jog = (side, k) => { pend.v += -side * 0.9 * k; pend.w += 1.1 * k; };
  let raise = 0; X.showBag = (on) => { held.visible = on; if (on) raise = 0; };
  let kk = { t: 9, side: 1 }; X.rap = (side) => { kk = { t: 0, side }; kn.visible = true; };
  function handTick(dt, run, light) {
    if (held.visible || kn.visible) for (const h of [R, L]) W.dark(h.armRoot, 0.1 + 0.9 * Math.min(1, light));
    raise = Math.min(1, raise + dt * 2.6);
    const w = X.narrow, lean = run ? run.lean : 0;
    fine(dt, (h) => { pend.v += (-(pend.a - lean * 0.62) * 90 - pend.v * 7) * h; pend.a += pend.v * h; pend.w += (-pend.b * 70 - pend.w * 5) * h; pend.b += pend.w * h; });
    if (X.hush) { const q = Math.exp(-dt * 7); pend.v *= q; pend.w *= q; }
    const hx = w ? 0.13 : 0.35, hy = w ? -0.055 : -0.17, hz = w ? -0.6 : -0.72, y = X.eyeV * 0.5;
    const near = 0.4; held.position.set(hx + X.sway * 0.7 - lean * 0.03, hy - (1 - ease(raise)) * 0.5 - y + X.bagDrop, hz).multiplyScalar(near); held.scale.setScalar((w ? 0.66 : 0.92) * near);      // 整只手缩着放到眼前：看着一样大，扶手和墙就穿不过来
    held.rotation.set(0, 0, -lean * 0.1);
    hang.rotation.set(clamp(pend.b * 0.35, -0.3, 0.3), 0, clamp(-pend.a, -0.95, 0.95)); R.handPivot.rotation.z = -0.1 - pend.a * 0.25; hang.position.copy(grip).applyEuler(R.handPivot.rotation);
    if (kn.visible) {
      kk.t += dt; const t = kk.t, hit = t < 0.05 ? t / 0.05 : Math.max(0, 1 - (t - 0.05) / 0.16), up = clamp(1.6 - t, 0, 0.35) / 0.35;
      kn.position.set((w ? -0.04 : -0.09) + (kk.side < 0 ? -0.012 : 0.012), -0.085 - (1 - ease(up)) * 0.36, -0.43 - hit * 0.1); L.handPivot.rotation.set(0.62 - hit * 0.3, -0.5, 0.35); if (t > 2) kn.visible = false;
    }
  }

  // ---- 从里头撞门的那一户：一扇能动的门板盖在原来那扇上
  const bang = new THREE.Group(), BB = new Bricks(); let bt = 9;
  BB.quad('door', V(0.004, 0, 0), V(0.004, 0, -0.94), V(0.004, 2.01, -0.94), V(0.004, 2.01, 0)); BB.box('grey', 0.004, 0.92, -0.88, 0.024, 1.1, -0.82, 2); BB.rod('grey', V(0.059, 1.02, -0.85), V(0.059, 1.02, -0.73), 0.009, 8); BB.rod('dark', V(0.004, 1.5, -0.47), V(0.016, 1.5, -0.47), 0.012, 10);
  BB.quad('decal', V(0.0145, 1.17, -0.32), V(0.0145, 1.17, -0.62), V(0.0145, 1.47, -0.62), V(0.0145, 1.47, -0.32), [[0.75, 0], [1, 0], [1, 0.5], [0.75, 0.5]]);
  BB.build(W, M, bang); const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.01), M.black); hole.rotation.y = Math.PI / 2; hole.visible = bang.visible = false; scene.add(bang, hole);
  X.bangAt = (lv, zc) => { bang.position.set(XD + 0.044, lv * FH + 0.02, zc + 0.47); hole.position.set(XD + 0.0225, lv * FH + 1.025, zc); bang.visible = hole.visible = true; bt = 0; return V(XD + 0.05, lv * FH + 1.35, zc); };
  function bangTick(dt) { if (!bang.visible) return; bt += dt; let a = 0; for (const [t, k] of [[0, 0.3], [0.2, 0.12], [0.33, 0.24]]) if (bt >= t) a += k * Math.exp(-(bt - t) * 13) * Math.cos((bt - t) * 34); bang.rotation.y = -Math.max(0, a); if (bt > 3) bang.visible = hole.visible = false; }

  // ---- 六楼芝士那扇门
  const door = new THREE.Group(), DB = new Bricks(), dz = 0.72, top = levels[LEVELS - 1].g;
  DB.quad('door', V(0.02, 0, 0), V(0.02, 0, -0.93), V(0.02, 2.0, -0.93), V(0.02, 2.0, 0)); DB.box('frame', -0.03, 0, -0.93, 0.018, 2.0, 0, 1.4, 'X');
  DB.box('grey', 0.02, 0.92, -0.88, 0.04, 1.1, -0.82, 2); DB.rod('grey', V(0.075, 1.02, -0.85), V(0.075, 1.02, -0.73), 0.009, 8); DB.rod('grey', V(0.03, 1.02, -0.85), V(0.08, 1.02, -0.85), 0.011, 8);
  DB.build(W, M, door); door.position.set(XD, 0.025, dz + 0.465); top.add(door);
  const ringG = new THREE.TorusGeometry(0.0125, 0.0036, 10, 28), eyeG = new THREE.CircleGeometry(0.0115, 28), ring = new THREE.Mesh(ringG, W.mat({ color: 0xb59b63, roughness: 0.3, metalness: 0.8 })), eyeM = W.mat({ unlit: true, color: 0x050505, fog: false }), eye = new THREE.Mesh(eyeG, eyeM);
  for (const q of [ring, eye]) { q.position.set(0.031, 1.5, -0.465); q.rotation.y = Math.PI / 2; door.add(q); } eye.position.x = 0.0305;
  const inner = new Bricks(); inner.box('black', XD - 1.4, 0, 0.1, XD - 0.032, 2.2, 1.27, 1, 'X'); inner.build(W, { black: W.mat({ color: 0, unlit: true, fog: false, side: THREE.BackSide }) }, top);
  const gapM = W.mat({ unlit: true, color: 0xffb468, fog: false }), gap = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.02), gapM); gap.rotation.y = Math.PI / 2; gap.position.set(XD + 0.024, 0.014, dz); top.add(gap);
  const feet = [-0.1, 0.1].map((z) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.024), W.mat({ unlit: true, color: 0, fog: false })); f.rotation.y = Math.PI / 2; f.position.set(XD + 0.026, 0.014, dz + z); f.visible = false; top.add(f); return f; });
  const gapL = W.light({ color: 0xffa858, intensity: 0, distance: 1.5, decay: 1.6, x: XD + 0.16, y: (LEVELS - 1) * FH + 0.05, z: dz });      // 直接挂在场景上：跟着楼层显隐，灯的数目一变又要重编
  X.doorHome = (on) => { gap.visible = on; gapL.intensity = on ? 0.32 : 0; feet.forEach((f) => { f.visible = false; }); wet.visible = false; eyeM.color.setRGB(...(on ? [1.5, 0.8, 0.3] : [0.012, 0.012, 0.014])); door.rotation.y = 0; };
  const wet = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 12), W.mat({ unlit: true, color: 0x9a8f80, fog: false })); wet.rotation.y = Math.PI / 2; wet.position.set(0.0312, 1.5035, -0.462); wet.visible = false; door.add(wet);
  X.peer = (k) => { wet.visible = k > 0; wet.position.z = -0.462 - 0.004 * Math.max(0, k - 1); };
  X.eyeDark = () => { eyeM.color.setRGB(0, 0, 0); gapL.intensity = 0.1; feet.forEach((f) => { f.visible = true; }); };
  X.doorAt = V(XD + 0.05, (LEVELS - 1) * FH + 1.45, dz); X.swing = (k) => { door.rotation.y = k * 1.7; dust.visible = k < 0.02; };      // 门里只有黑，连灰尘都不许飘

  // ---- 灰尘
  const N = 260, dp = new Float32Array(N * 3), dv = []; for (let i = 0; i < N; i++) { dp[i * 3] = (Math.random() - 0.5) * 4; dp[i * 3 + 1] = (Math.random() - 0.5) * 3; dp[i * 3 + 2] = (Math.random() - 0.5) * 3; dv.push([Math.random() * 6, 0.02 + Math.random() * 0.05]); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const spr = W.canvasTex(32, 32, (c) => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 15); q.addColorStop(0, 'rgba(255,240,215,1)'); q.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = q; c.fillRect(0, 0, 32, 32); });
  const dm = new THREE.PointsMaterial({ map: spr, size: 0.013, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }), dust = new THREE.Points(dg, dm); dust.frustumCulled = false; scene.add(dust); W.disposers.push(() => { dg.dispose(); dm.dispose(); });
  let puffN = 0, puffT = 0; X.puff = (p, n, r) => { puffT = 1; for (let q = 0; q < n; q++) { const j = (puffN++ % N) * 3; dp[j] = p.x + (Math.random() - 0.5) * r * 2; dp[j + 1] = p.y + 0.1 + (Math.random() - 0.3) * r * 2; dp[j + 2] = p.z + (Math.random() - 0.5) * r * 2; } };
  function dustTick(dt, k) {
    puffT = Math.max(0, puffT - dt * 0.7); const c = camera.position; dm.opacity = 0.05 + (0.4 + 0.5 * puffT) * k;
    for (let i = 0; i < N; i++) { const j = i * 3; dp[j] += Math.sin(W.t * 0.4 + dv[i][0]) * 0.02 * dt; dp[j + 1] -= dv[i][1] * dt; dp[j + 2] += Math.cos(W.t * 0.33 + dv[i][0] * 2) * 0.02 * dt; for (const [a, r, o] of [[0, 2, c.x], [1, 1.5, c.y], [2, 1.5, c.z]]) { const d = dp[j + a] - o; if (d > r) dp[j + a] -= r * 2; else if (d < -r) dp[j + a] += r * 2; } if (Math.hypot(dp[j] - c.x, dp[j + 1] - c.y, dp[j + 2] - c.z) < 0.45) dp[j + 1] -= 1; }      // 贴着眼睛的那粒会糊成一个大白球
    dg.attributes.position.needsUpdate = true;
  }

  // ---- 它：材质、姿势、扑脸时的打光和取景都照 behind.js（被踢出去以后扑上来的那张脸），动作归 Motions 的 wraith.js
  X.her = null;
  // 扑脸单独画一层：楼梯间那几盏灯临时搬过来照她，自己的镜头，画进一张大图再叠上去。灯的数目不变，她的材质就只用编一套；发丝吃得到这张图的抗锯齿，不受楼梯间降画质的连累
  const FACE = 3, faceRoot = new THREE.Group(), closeCam = new THREE.PerspectiveCamera(30, 1, 0.05, 6), NEAR = 0.91; scene.add(faceRoot); closeCam.layers.set(FACE);      // 她站着，镜头离她多远
  const amb = scene.children.find((q) => q.isAmbientLight), lampsAll = [amb, ...W.lights]; for (const l of lampsAll) l.layers.enable(FACE);
  closeCam.position.set(0, 1.44, NEAR);
  let big = null; const over = new THREE.Scene(), overCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), overM = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ vec4 c = texture2D(t, u); vec3 k = clamp(c.rgb / max(c.a, 0.001), 0.0, 1.0); gl_FragColor = vec4(mix(k * 12.92, 1.055 * pow(k, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, k)) * c.a, c.a); }' });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overM); over.add(quad); W.disposers.push(() => { big?.dispose(); quad.geometry.dispose(); overM.dispose(); });
  const plain = W.render, rd = W.renderer, headAt = V();
  const layer = (n) => X.her.vrm.scene.traverse((q) => { if (q.isMesh) q.layers.set(n); });
  // 借灯：主灯从下往上打脸，另一盏勾头发的边
  const lent = (fn) => {
    const was = lampsAll.map((l) => [l, l.intensity]), s = spot, a = [s.color.getHex(), s.decay, s.distance, s.angle, s.penumbra, s.shadow.autoUpdate], p0 = s.position.clone(), t0 = s.target.position.clone(), b = [fillB.color.getHex(), fillB.decay, fillB.distance], b0 = fillB.position.clone(), bg = scene.background, fog = scene.fog.density;
    for (const l of lampsAll) l.intensity = 0; scene.background = null; scene.fog.density = 0;
    Object.assign(s, { intensity: 3.9, decay: 0, distance: 0, angle: 0.27, penumbra: 1 }); s.color.setHex(0xa9bccb); s.shadow.autoUpdate = false; s.position.copy(closeCam.position); s.position.y -= 0.12; s.target.position.copy(headAt); s.target.position.y += 0.07;
    Object.assign(fillB, { intensity: 1.1, decay: 0, distance: 0 }); fillB.color.setHex(0x6f8496); fillB.position.set(0.8, 2.3, -0.75);
    fn(); for (const [l, k] of was) l.intensity = k; scene.background = bg; scene.fog.density = fog;
    s.color.setHex(a[0]); Object.assign(s, { decay: a[1], distance: a[2], angle: a[3], penumbra: a[4] }); s.shadow.autoUpdate = a[5]; s.position.copy(p0); s.target.position.copy(t0); fillB.color.setHex(b[0]); Object.assign(fillB, { decay: b[1], distance: b[2] }); fillB.position.copy(b0);
  };
  const drawClose = () => {
    const h = X.her, { w, h: hh } = W.size, j = X.calm ? 0 : X.shake * X.shake * hh * 0.03, r = () => (Math.random() - 0.5) * j;
    const f = h.from, px = Math.min(hh * 0.92, w * 1.2) * 4.6 * h.push; h.bone.head.getWorldPosition(headAt);      // 两只眼和张开的嘴撑满屏幕
    closeCam.aspect = w / hh; closeCam.fov = 2 * Math.atan(hh / 2 / px) * 180 / Math.PI; const k = px / (NEAR - headAt.z);
    closeCam.rotation.z = f.roll; const co = Math.cos(f.roll), si = Math.sin(f.roll), hx = headAt.x, hy = headAt.y + 0.036 - 1.44, go = Math.exp(-h.ft * 26);      // 从哪边撞进来：头一帧脸已经在画面里了
    closeCam.setViewOffset(w, hh, (hx * co + hy * si) * k - f.x * w * 0.3 * go + r(), -(hy * co - hx * si) * k + f.y * hh * 0.3 * go + r(), w, hh);
    const cw = W.canvas.width, ch = W.canvas.height; big = big || new THREE.WebGLRenderTarget(cw, ch, { type: THREE.HalfFloatType, samples: 4 }); if (big.width !== cw || big.height !== ch) big.setSize(cw, ch);
    lent(() => { rd.setRenderTarget(big); rd.setClearColor(0, 0); rd.clear(); rd.render(scene, closeCam); rd.setRenderTarget(null); rd.setClearColor(0, 1); });
    overM.uniforms.t.value = big.texture; rd.autoClear = false; rd.render(over, overCam); rd.autoClear = true;
  };
  W.render = () => { plain(); if (X.her?.face && W.post.uFade.value < 1) drawClose(); };
  // 扑脸那几帧画布放大到至少一点五倍，发丝比一个像素还细；楼梯间那层不跟着放大
  const crisp = (on) => { const { w, h } = W.size, k = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2), W0 = W.size.lowW * W.q.k, H0 = W.size.lowH * W.q.k; if (on && w * k > W0) rd.setSize(Math.round(w * k), Math.round(h * k), false); else if (!on && W.canvas.width !== W0) rd.setSize(W0, H0, false); };

  // 显卡第一次画一种材质要现编，一种小半秒。趁他看着开局卡、看着手机的时候在后面一件一件编：每件单独画进一张小图，等显卡做完、让出几帧再画下一件，页面不停
  const tiny = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 2 }); W.disposers.push(() => tiny.dispose()); rd.debug.checkShaderErrors = false;
  X.brew = async (list) => {
    const gl = rd.getContext(), nap = (ms) => new Promise((r) => setTimeout(r, ms)), gone = () => W.dead || gl.isContextLost(), eye = camera.clone(), seen = new Set(), jobs = []; eye.layers.set(2); for (const l of lampsAll) l.layers.enable(2);
    for (const o of list) { const m = o.material, k = [m.type, m.customProgramCacheKey(), !!m.map, !!m.normalMap, m.transparent, m.side, m.fog, m.alphaTest > 0, m.dithering, m.isMeshPhysicalMaterial, m.blending, !!o.isSkinnedMesh, !!o.isPoints, !!o.geometry.morphAttributes.position].join(); if (!seen.has(k)) { seen.add(k); jobs.push(o); } }
    const only = (job, fn) => { const back = []; for (const o of job) { const l = o.layers.mask, c = o.frustumCulled; o.layers.enable(2); o.frustumCulled = false; back.push(() => { o.layers.mask = l; o.frustumCulled = c; }); for (let q = o; q; q = q.parent) if (!q.visible) { const v = q; v.visible = true; back.push(() => { v.visible = false; }); } } rd.setRenderTarget(tiny); fn(); rd.setRenderTarget(null); while (back.length) back.pop()(); };
    only(jobs, () => rd.compile(scene, eye)); while (!gone() && rd.info.programs.some((p) => !p.isReady())) await nap(12);
    for (const o of jobs) {
      if (gone()) return; only([o], () => rd.render(scene, eye)); await done(gl); }
    // 剩下的只是把几何和贴图送进显卡
    if (!gone()) { only(list, () => rd.render(scene, eye)); await done(gl); }
  };
  const done = async (gl) => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await new Promise((r) => setTimeout(r, 4)); while (!W.dead && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.UNSIGNALED); if (!W.dead) gl.deleteSync(f); };
  // 楼：每种材质一件，再把每一层的几何送进显卡
  X.warm = async () => {
    const all = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints) && !Array.isArray(o.material)) all.push(o); }); await X.brew(all);
  };
  // 她的表情有六十多个变形目标，显卡驱动会把那个循环整个摊开编，一套要一两秒：次数改成从贴图里读，就摊不开了
  const LOOPS = ['morphnormal_vertex', 'morphtarget_vertex'].map((k) => [`#include <${k}>`, THREE.ShaderChunk[k].replace('i < MORPHTARGETS_COUNT', 'i < textureSize( morphTargetsTexture, 0 ).z')]);
  const lighten = (m) => { const own = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { own.call(m, sh, r); sh.vertexShader = LOOPS.reduce((a, [k, to]) => a.replace(k, to), sh.vertexShader); }; m.customProgramCacheKey = () => key + '|loop'; };
  X.loadHer = async (coming) => {
    const nap = () => new Promise((r) => setTimeout(r, 0)), vrm = await coming;
    if (!vrm || W.dead) return; const mine = []; vrm.scene.traverse((m) => { if (m.isMesh) mine.push(m); });
    for (const m of mine) {
      if (/EyeIris/.test(m.material.name)) { m.material = new THREE.MeshPhysicalMaterial({ map: m.material.map, roughness: 0.32, specularIntensity: 0.09 }); W.ps1ify(m); }      // 眼珠死黑，只有角膜上一点很弱的湿光
      if (/^Gown/.test(m.material.name)) { await nap(); dress(m); await nap(); } else if (/^Body/.test(m.material.name)) undress(m);
      m.material.dithering = true; if (/HAIR/.test(m.material.name)) { m.material.roughness = 0.6; m.material.color.setScalar(0.85); }
      if (m.geometry.morphAttributes.position) { m.castShadow = false; lighten(m.material); }      // 五官不投影子：头的影子有头发撑着
    }
    const root = new THREE.Group(); root.add(vrm.scene); root.visible = false; scene.add(root);
    // 头发跟着她整个人走，只有她自己低头、晃，才甩：转身、挪地方不甩，不然长发横着飞出去
    // 模型里的头发没有重量，低头的时候会硬邦邦撅成一个壳：给它重量，往下垂
    for (const j of vrm.springBoneManager.joints) { j.center = vrm.scene; if (/Hair/.test(j.bone.name)) j.settings.gravityPower = 3.2; }
    const ch = skeleton(vrm), monster = { x: 0, y: 0, z: 0, speed: 0, mode: 'away', gaze: 0 }, state = { monster, px: 0, py: 0, pz: 0 }, act = window.WW.action;
    const h = { root, vrm, bone: { head: vrm.humanoid.getRawBoneNode('head'), chest: vrm.humanoid.getRawBoneNode('chest') }, rig: { root: vrm.scene, ch, freezeStareTimer: 0, blinkCooldown: 0 }, face: false, push: 1, ft: 0, from: { roll: 0, x: 0, y: 0 }, t: 0, act: '', gaze: 0, speed: 0 };
    const pose = (dt, dist) => { h.t += dt; driveWraith(act, h.rig, state, dt, h.t, dist); vrm.expressionManager.update(); vrm.scene.updateMatrixWorld(true); const n = Math.max(1, Math.ceil(dt * 60)); for (let i = 0; i < n; i++) vrm.springBoneManager.update(dt / n); };
    // 摸黑往前走：低着头，两只手垂着晃；脚落地和脚步声是同一下，踩在真的那一级上。站住的时候也不是死的：身子慢慢晃，头一点点歪
    const eyeAt = V(), sole = V(), floor = (x, z) => { sole.set(x, 0, z); vrm.scene.localToWorld(sole); return clamp(groundAt(sole.x, root.position.y, sole.z) - root.position.y, -0.24, 0.24); };
    h.walk = (dt) => {
      const p = root.position, a = h.act, f = V(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y)), crawl = a === 'crawl'; camera.getWorldPosition(eyeAt);
      const face = a === 'look' || a === 'breath' || a === 'lunge' || a === 'snap' || crawl; h.gaze = a === 'snap' ? 1 : clamp(h.gaze + dt * (face ? 0.85 : -2), 0, 1);
      if (face) { state.px = eyeAt.x; state.py = eyeAt.y - 1.6; state.pz = eyeAt.z; } else { state.px = p.x + f.x * 1.4; state.py = p.y + (h.speed ? 0.95 : 1.45) - 1.6; state.pz = p.z + f.z * 1.4; }
      if (crawl) monster.y += dt * 0.95 * 0.57; monster.groundAt = h.flip || crawl ? null : floor;
      Object.assign(monster, { mode: a === 'lunge' ? 'chase' : 'away', gaze: a === 'look' || a === 'snap' ? Math.max(0.01, h.gaze) : 0, whisper: a === 'breath' || a === 'look' && h.gaze >= 1, speed: crawl ? 0.95 : h.speed, onStairs: crawl }); root.updateMatrixWorld(true);
      if (h.rig.motion && h.dist != null) h.rig.motion.dist = h.dist - monster.speed * dt; pose(dt, a === 'lunge' ? 1 : 9);
      if (!h.speed && a !== 'lunge' && !crawl) { const t = h.t; vrm.scene.rotation.z = Math.sin(t * 0.9) * 0.018; vrm.scene.rotation.x = Math.sin(t * 0.63 + 1) * 0.012; h.bone.head.rotateZ(Math.sin(t * 0.55) * 0.1); h.bone.chest.rotateX(Math.sin(t * 1.7) * 0.025); } else vrm.scene.rotation.set(0, 0, 0);
    };
    h.lunge = (dt) => { monster.groundAt = null; vrm.scene.rotation.set(0, 0, 0); Object.assign(state, { px: 0, py: closeCam.position.y - 1.6, pz: NEAR }); Object.assign(monster, { mode: 'chase', gaze: 0.65, speed: 0, whisper: false, onStairs: false }); pose(dt, NEAR); };
    // 换姿势：长头发别甩出去，趁没人看见垂好
    h.settle = (go, n = 12) => { h.rig.initialized = false; h.gaze = 0; go(0); vrm.springBoneManager.reset(); for (let i = 0; i < 24; i++) vrm.springBoneManager.update(1 / 60); for (let i = 0; i < n; i++) go(1 / 30); };
    X.her = h; h.settle(h.lunge); await nap(); await X.brew(mine); if (W.dead) return;
    faceRoot.add(vrm.scene); layer(FACE); drawClose(); layer(0); root.add(vrm.scene); X.ready = true;
  };
  // 她站在 p，脸朝 yaw。act：''走路、stand 站着、look 慢慢抬头看你、snap 猛地扭过头、breath 凑到耳边、lunge 扑过来、crawl 手脚并用爬上来；flip 倒吊着
  X.herAt = (p, yaw, { act = '', speed = 0, dist = null, k = 1, flip = false, n = 12 } = {}) => {
    const h = X.her; if (!h || h.face || !X.ready) return; const first = !X.herOn, turn = act === 'snap' ? 9 : 3.4 * X.dt; h.root.position.copy(p); if (act !== 'crawl' && !flip) h.root.position.y -= groundAt(p.x, p.y, p.z) % HALFH ? 0.05 : 0;
    let d = yaw - h.root.rotation.y; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); h.root.rotation.set(0, first ? yaw : h.root.rotation.y + clamp(d, -turn, turn), flip ? Math.PI : 0); h.flip = flip;
    h.act = act; h.speed = speed; h.dist = dist; h.root.visible = X.herOn = true; if (first) h.settle(h.walk, n); W.dark(h.root, k);
  };
  X.herOff = () => { const h = X.her; X.herOn = false; X.glare = 0; if (h) { h.root.visible = false; if (h.face) { h.face = false; h.root.add(h.vrm.scene); layer(0); crisp(false); } window.WW.action.endTrack('wraith'); } X.flash = 0; };
  // 脸对着脸，嘴已经张着
  X.herFace = (from = {}) => { const h = X.her; if (!h || !X.ready) return false; h.from = Object.assign({ roll: 0, x: 0, y: 0 }, from); h.ft = 0; h.root.visible = false; faceRoot.add(h.vrm.scene); layer(FACE); W.dark(h.vrm.scene, 1); h.settle(h.lunge, X.settleN || 30); h.face = X.herOn = true; h.push = 1; X.flash = 1; crisp(true); return true; };
  // 眼前正对着她的脸：头一帧就看着，不是慢慢转过去
  X.herHead = (v = V()) => X.her && X.ready ? X.her.bone.head.getWorldPosition(v) : null;
  function herTick(dt) { const h = X.her; if (!h || !X.herOn || !dt) return; if (h.face) { h.push += dt * 0.5; h.ft += dt; h.lunge(dt); } else h.walk(dt); }

  // ---- 镜头
  const C = { p: {}, y: 0, vy: 0, pitch: -0.3, roll: 0, vr: 0, px: 0, vp: 0, fov: 0, base: 0, last: -1, lat: 0, yaw: 0 }; X.C = C;
  X.eyeV = 0; X.sway = 0; X.bagDrop = 0; X.dy = 0; X.yawOff = 0; X.pitchTo = -0.3; X.latTo = 0; X.push = 0; X.shake = 0;
  X.dt = 0.016; X.glare = 0; X.dyRate = 3; let signYaw = 0;
  X.view = 'down'; let tr = null, stand = {};
  const target = (run) => {
    const o = X.view === 'up' ? X.up.get(run && run.phase !== 'rack' ? run.s : 0) : X.down.get(run && X.view === 'down' ? run.s : X.view === 'rack' ? X.down.n : 0);
    return o;
  };
  X.turnTo = (v, sec) => { stand = Object.assign({}, C.p); X.view = v; tr = { t: 0, sec }; };
  X.thump = (side, k) => { C.vy -= 0.62 * k; C.vr += side * 0.34 * k; C.vp -= 0.26 * k; };
  // 眼睛转过去看某一点
  X.track = null; X.lookAt = (v, fast = 12) => { X.track = v; X.yawFast = fast; if (!v) X.yawOff = 0; };
  const aim = () => { const v = X.track, d = Math.atan2(-(v.x - camera.position.x), -(v.z - camera.position.z)) - C.p.yaw; X.yawOff = d - Math.PI * 2 * Math.round(d / (Math.PI * 2)); X.pitchTo = Math.atan2(v.y - camera.position.y, Math.hypot(v.x - camera.position.x, v.z - camera.position.z)); };
  X.lurch = (side) => { const m = X.calm ? 0.35 : 1; C.vy -= 2.5 * m; C.vr += side * 1.5 * m; C.vp -= 2.6 * m; X.shake = 0.3 * m; };
  let sw = 0; X.hush = false; X.hushK = 0;
  // 竖屏窄：走近门口的时候头稍微偏过去一点，墙上的楼层号别切在画面外头
  const signLook = (p) => {
    if (!X.narrow || X.track || X.view === 'rack' || Math.abs(X.yawOff) > 0.02) return 0; const dx = p.x - XD, k = clamp((3 - dx) / 1, 0, 1) * clamp((dx - 0.75) / 0.5, 0, 1); if (!k) return 0;
    let a = Math.atan2(dx, p.z) - p.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2)); if (Math.abs(a) > 0.95) return 0;
    const lim = Math.max(0.02, Math.atan(Math.tan(camera.fov * Math.PI / 360) * W.size.aspect) - Math.atan(0.27 / dx) - 0.05); return (a - clamp(a, -lim, lim)) * k;
  };
  // 立刻对准她的脸，不慢慢转
  X.snapTo = (v) => { X.track = v; aim(); C.yaw = X.yawOff; C.pitch = X.pitchTo; };
  X.camera = (dt, run) => {
    X.dt = dt;
    X.narrow = W.size.aspect < 0.9; X.rackDy = X.narrow ? -0.3 : -0.22; const p = target(run); if (X.view === 'rack') { p.x += X.narrow ? 0.62 : 0.85; p.z += X.narrow ? 0.26 : 0.4; p.y += X.narrow ? -0.2 : -0.36; p.yaw -= X.narrow ? 0.12 : 0.17; }
    if (tr) { tr.t += dt; const k = ease(clamp(tr.t / tr.sec, 0, 1)); let d = p.yaw - stand.yaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); const y = stand.yaw + d * k; p.x = lerp(stand.x, p.x, k); p.y = lerp(stand.y, p.y, k); p.z = lerp(stand.z, p.z, k); p.yaw = y; if (tr.t >= tr.sec) tr = null; }
    // 身子有惯性：脚一顿一顿，头是圆着走的
    if (C.s) { const q = C.s, a = 1 - Math.exp(-dt * 13), b = 1 - Math.exp(-dt * 9); let d = p.yaw - q.yaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); q.x += (p.x - q.x) * a; q.z += (p.z - q.z) * a; q.y += (p.y - q.y) * (1 - Math.exp(-dt * 20)); q.yaw += clamp(d * b, -5.2 * dt, 5.2 * dt); p.x = q.x; p.y = q.y; p.z = q.z; p.yaw = q.yaw; } else C.s = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    C.p = p;
    const m = X.calm ? 0.35 : 1; X.hushK += ((X.hush ? 1 : 0) - X.hushK) * (1 - Math.exp(-dt * 4)); W.post.uVig.value = 0.48 + 0.5 * X.hushK;      // 憋着气：身子不晃了，四周收黑
    fine(dt, (h) => { C.vy += (-C.y * 190 - C.vy * 17) * h; C.y += C.vy * h; C.vr += (-C.roll * 120 - C.vr * 13) * h; C.roll += C.vr * h; C.vp += (-C.px * 110 - C.vp * 13) * h; C.px += C.vp * h; });
    sw += ((run && run.mom > 0.02 ? run.foot : 0) - sw) * (1 - Math.exp(-dt * 9)); X.sway = sw * 0.017 * m; X.eyeV = C.y;
    if (X.track) aim();
    C.lat += (X.latTo - C.lat) * (1 - Math.exp(-dt * 4)); C.pitch += (X.pitchTo - C.pitch) * (1 - Math.exp(-dt * (X.track ? X.yawFast : 5))); C.yaw += (X.yawOff - C.yaw) * (1 - Math.exp(-dt * (X.yawFast || 6)));
    const breath = Math.sin(W.t * 1.9) * 0.0035 * m * (1 - X.hushK), yaw = p.yaw + C.yaw + (signYaw += (signLook(p) - signYaw) * (1 - Math.exp(-dt * 5))), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw), off = X.sway + C.lat;
    X.shake = Math.max(0, X.shake - dt * 0.9); const q = X.shake * X.shake * 0.5 * m, r = () => (Math.random() - 0.5) * q;
    camera.position.set(p.x + rx * off + fx * X.push, p.y + EYE + C.y * m + breath + X.dy, p.z + rz * off + fz * X.push); camera.rotation.set(C.pitch + C.px * m + r(), yaw + r(), -X.sway * 0.75 + C.roll * m + r());
    if (camera.fov !== C.last) C.base = camera.fov; C.fov += (((run && (run.phase === 'down' || run.phase === 'up') ? run.mom : 0) * 6 * m + (X.fovKick || 0) - 4 * X.hushK) - C.fov) * (1 - Math.exp(-dt * 5)); camera.fov = C.base + C.fov; C.last = camera.fov; camera.updateProjectionMatrix();
    const lv = clamp(Math.round((p.y) / FH - 0.24), 0, LEVELS - 1); levels.forEach((l, i) => { l.g.visible = Math.abs(i - lv) <= 1; }); lamps.forEach((l, i) => { l.grp.visible = Math.abs(i / 2 - lv) <= 1.6; }); rack.visible = lv <= 1; shelf.forEach((b, i) => { if (!b.gone) b.o.visible = lv <= 1; });
  };
  X.frame = (dt, run) => { X.camera(dt, run); const k = lights(dt); handTick(dt, run, k); rackTick(dt); herTick(dt); bangTick(dt); dustTick(dt, k); };
  X.signs = (labels) => levels.forEach((l, i) => { if (l.no !== labels[i]) { l.no = labels[i]; l.paint(labels[i]); } });
  X.place = () => { X.calm = calm(); X.view = 'down'; tr = null; X.signs([1, 2, 3, 4, 5, 6, 6]); X.fillRack(T.core({ seed: 1 }).bags); X.doorHome(false); cur = -1; X.goLamp(10); X.lit(true); X.frame(0.016, null); };
  X.reset = () => { prev = X.far = -1; X.track = null; X.flick = 0; X.hush = false; bang.visible = hole.visible = false; bag.m.material = skins[0]; glow.forEach((l) => { l.on = false; l.k = 0; }); cur = -1; lit = false; tr = null; sel = -1; Object.assign(C, { s: null, y: 0, vy: 0, roll: 0, vr: 0, px: 0, vp: 0, lat: 0, yaw: 0, pitch: -0.3 }); X.yawOff = X.latTo = X.push = X.shake = X.bagDrop = X.fovKick = 0; X.yawFast = 6; X.dyRate = 3; X.glare = 0; signYaw = 0; X.lampK = 1; X.pitchTo = -0.3; X.showBag(false); kn.visible = false; X.herOff(); W.post.uFade.value = 0; W.post.uGain.value = 1; };
}

// ------------------------------------------------------------------ 一局：规则那边发生了什么，这边就演什么
function wire(X, { g, W, S, H, T }) {
  const { camera } = W;
  let run = null, bot = null, clock = 0, due = [], done = null, lastSec = -1, stepN = 0, echo = null, herN = 0, retryRes = null, home = false, shot = null, walker = null, stalking = null, followed = false, beatAt = 0, lamp0 = null;
  const at = (sec, fn) => due.push({ at: clock + sec, fn });
  const herPos = (d, side = 0) => { const p = X.up.get(run.s - d), c = Math.cos(p.yaw), s = -Math.sin(p.yaw); return { v: V(p.x + c * side, p.line, p.z + s * side), yaw: p.yaw + Math.PI, y: p.yaw }; };
  // 离你 d 步远的地方（正数在身后），下楼、找袋子的时候也算
  const near = (d) => (run.phase === 'up' ? herPos(d).v : run.phase === 'down' ? on3(X.down.get(run.s - d)) : V(0.4 + d * 0.5, 0.1, 0.6));
  const lampIdx = () => (lamp0 != null ? lamp0 : X.view === 'up' ? clamp(Math.floor((run.s + 6) / T.HALF), 0, 12) : X.view === 'rack' ? 0 : clamp(10 - Math.floor((run.s + 6) / T.HALF), 0, 10));
  const snap = () => { try { W.render(); shot = W.canvas.toDataURL('image/jpeg', 0.72); } catch (e) { shot = null; } };
  // 她自己在楼里走：path 是路，from → to 第几步，v 每秒几步
  const downAt = (n) => X.down.get(clamp(n, 0, T.DOWN)), on3 = (p) => V(p.x, p.line, p.z);
  const walk = (o) => { walker = Object.assign({ n: o.from, t: 0 }, o); };
  // 画面和巨响同一帧：灯满亮、脸撑满、一起砸下来
  const slam = (from, o = {}) => {
    S.cut(); X.slamOn(); X.lampK = 1.3; X.frame(0, run);
    if (!X.herFace(from)) window.WW.fx?.hit?.({ image: window.WW.games.asset('img/scare/' + (X.narrow ? 'tilt_tears_sq' : 'tilt_tears') + '.jpg'), ms: 620, motion: ['stop', 'zoom'], after: 'snap' });
    X.shake = 0.95; X.fovKick = -9; S.play('hit', { gain: o.hit != null ? o.hit : 4 }); S.play('shriek', { gain: o.cry != null ? o.cry : -9, rate: o.rate || 0.9, wet: 0.5 });
  };
  // 脸没了，灯也炸了；过一会儿才又亮
  const gone = (lit) => { X.herOff(); X.lit(false); X.lampK = 1; X.fovKick = 0; S.play('lamp_pop', { at: X.lampPos(), gain: 2 }); at(0.4, () => S.play('heart', { gain: -5 })); at(1.1, () => S.play('heart', { gain: -8 })); at(lit, () => { lamp0 = null; X.goLamp(lampIdx()); X.lit(true); S.play('lamp_on', { at: X.lampPos(), gain: -5 }); S.air(-19, 0.5); }); };
  const hush = (on) => { if (X.hush === on) return; X.hush = on; H.still(on); beatAt = clock + 0.9; if (on) { S.play('gasp', { gain: 5, wet: 0.15 }); S.air(-38, 0.35); } };
  const black = (on) => { W.post.uFade.value = on ? 1 : 0; };
  const step3 = (o = {}) => { stepN++; S.play('step', Object.assign({ n: (stepN * 5) % 8, gain: -7, rate: 0.94 + Math.random() * 0.1 }, o)); };

  const E = {
    step(d) {
      const up = run.phase === 'up', k = (0.72 + 0.5 * run.mom) * (up ? 0.86 : 1.06);
      X.thump(d.side, k); step3({ gain: -6 + 4 * run.mom + (up ? -1 : 0), pan: d.side * 0.22, rate: (up ? 0.9 : 0.97) + run.mom * 0.05 + Math.random() * 0.06 }); H.down(d.side);
      if (up) { X.jog(d.side, 0.8 + run.mom * 0.7); if (d.n % 2 === 0) S.play('bag', { gain: -25 + run.mom * 4, pan: 0.4, rate: 0.95 + Math.random() * 0.1 }); if (!run.her && d.n > 9) echo = { t: clock + clamp(d.gap * 0.46, 0.12, 0.24), extra: false, last: clock }; } else if (followed) echo = { t: clock + clamp(d.gap * 0.46, 0.1, 0.22), extra: false, last: clock };
      if (d.n % 9 === 0 && run.mom > 0.6) S.play('pant', { gain: -25 + run.mom * 5, rate: 0.96 + Math.random() * 0.08 });
    },
    slip(k) { H.down(k); step3({ gain: -12, pan: k * 0.3, rate: 1.2 }); X.C.vr += k * 0.2; },
    // 站定的时候动了一下：脚底蹭出声，袋子也响，灯跟着就亮
    stir(k) { H.stir(); step3({ gain: -5, pan: k * 0.3, rate: 1.1 }); S.play('bag', { gain: -9, pan: 0.4 }); X.jog(k, 1.4); X.C.vr += k * 0.35; },
    trip(d) { X.lurch(d.side); H.down(d.side, true); S.play('trip', { gain: -3, pan: d.side * 0.3 }); if (run.phase === 'up') { X.jog(d.side, 3.5); S.play('slosh', { gain: -8, pan: 0.3 }); } },
    spill() { S.play('spill', { gain: -3, pan: 0.35 }); H.jolt(); X.jog(run.tilt || 1, 3); X.shake = Math.max(X.shake, 0.22); },
    slosh(k) { S.play('slosh', { gain: -20 + 12 * k, pan: 0.35, rate: 0.95 + Math.random() * 0.1 }); },
    tilt(d) { S.play('sway', { gain: -9, pan: d * 0.5 }); S.play('slosh', { gain: -15, pan: d * 0.5 }); X.jog(-d, 1.6); },
    right(d) { S.play('bag', { gain: -15, pan: d * 0.3 }); },
    lit(on) { X.lit(on); S.play(on ? 'lamp_on' : 'lamp_off', { at: X.lampPos(), gain: on ? -5 : -8, wet: 0.7 }); if (!X.hush) S.air(on ? -19 : -27, on ? 0.1 : 0.5); },
    // 楼下的灯先亮了，有人在底下。每局不一样：低着头拐过去，走在你前头；背对着你站在平台上；正往上走，朝你来
    peek() {
      const a = run.n, li = lampIdx(), off = (n) => () => { X.farLamp(-1); S.play('lamp_off', { at: on3(downAt(n)), gain: 2 }); }; echo = null; X.farLamp(clamp(li - 1, 0, 12)); S.play('lamp_on', { at: X.lampPos(), gain: 0 });
      if (run.peek === 'window') walk({ from: a + 8.2, to: a + 8.2, v: 0, until: () => run.n >= a + 4, off: off(a + 8) });
      else if (run.peek === 'up') walk({ from: a + 12, to: a + 5.4, v: 4.4, wait: 0.2, turn: true, off: off(a + 6) });
      else walk({ from: a + 6, to: a + 13, v: 4.6, wait: 0.35, off: off(a + 13) });
    },
    // 楼上砰的一声，有东西一路跑下来，到你背后停住。从这儿起，你每走一步，后面都跟着一步
    follow() {
      const p = camera.position.clone(); p.y += 6; S.play('slam', { at: p, gain: 15, lp: 1200, wet: 1.5 }); X.flick = 0.45; X.shake = Math.max(X.shake, 0.3);
      for (let k = 0; k < 9; k++) at(0.7 + k * 0.2, () => { if (!run || run.phase !== 'down') return; const q = camera.position.clone(); q.y += 4.6 - k * 0.5; q.z *= -1; S.play('her', { at: q, gain: 3 + k * 0.6, n: k, wet: 1.2 }); if (k % 2) X.flick = 0.09; });
      at(2.6, () => { followed = true; });
    },
    // 经过那户的时候，里头有人整个撞在门上
    bang() {
      const lv = Math.round(downAt(run.n).y / FH), zc = 0.72, v = X.bangAt(lv, zc); echo = null; X.snapTo(V(v.x, v.y - 0.1, v.z)); X.pushTo = X.push = -0.3; X.shake = 1; X.flick = 0.5; X.lurch(-1); X.puff(V(v.x + 0.25, v.y - 0.2, v.z), 120, 0.4);
      S.play('slam', { at: v, gain: 11, roll: 0.25, wet: 0.8 }); S.play('hit', { gain: -4 }); S.play('rattle', { at: v, gain: 6, roll: 0.3 }); at(0.2, () => S.play('slam', { at: v, gain: 3, roll: 0.3, rate: 1.2 })); at(0.33, () => { S.play('slam', { at: v, gain: 8, roll: 0.3, rate: 0.9 }); X.shake = 0.5; });
      at(0.85, () => { X.lookAt(null, 6); X.pushTo = 0; });
    },
    // 灯灭了。前面平台的灯亮了一下；再亮，已经到跟前了。每局换一种来法：
    // lunge 站在底下看着你，扑到脸前；crawl 手脚并用从底下爬上来；hang 底下没有人，它从楼上倒吊下来；ear 背对着你站着，再亮的时候在你左耳边上
    ahead() {
      const n0 = run.n, li = lampIdx(), nx = clamp(li - 1, 0, 12), kind = run.shape, eye = () => camera.position, to = (v) => Math.atan2(eye().x - v.x, eye().z - v.z);
      echo = null; lamp0 = li; X.lit(false); S.play('lamp_off', { at: X.lampPos(), gain: -3 }); S.air(-34, 0.2);
      at(0.42, () => {
        lamp0 = nx; X.goLamp(nx); X.lit(true); X.pitchTo = -0.3; S.play('lamp_on', { at: X.lampPos(), gain: 3 });
        if (kind === 'crawl') walk({ from: n0 + 9, to: n0 + 6, v: 5, act: 'crawl', turn: true, off() {} });
        else if (kind !== 'hang') { const v = on3(downAt(n0 + 7.6)); X.herAt(v, to(v) + (kind === 'ear' ? Math.PI : 0), { act: 'stand' }); }
      });
      at(0.95, () => { walker = null; X.lit(false); X.herOff(); S.play('lamp_off', { at: X.lampPos(), gain: 0 }); });
      at(1.2, () => {
        const c = eye(), y = X.C.p.yaw, foot = c.y - EYE, put = (f, l, h) => V(c.x - Math.sin(y) * f - Math.cos(y) * l, h, c.z - Math.cos(y) * f + Math.sin(y) * l); X.herOff();
        const v = kind === 'crawl' ? put(0.42, 0, foot + 0.12) : kind === 'hang' ? put(0.72, 0, c.y + 1.36) : kind === 'ear' ? put(0.16, 0.5, foot) : put(0.8, 0, foot - 0.1);
        X.herAt(v, to(v), { act: kind === 'ear' ? 'breath' : kind === 'crawl' ? 'crawl' : 'lunge', flip: kind === 'hang', n: 20 }); const h = X.herHead();
        lamp0 = li; X.goLamp(li); S.cut(); X.slamOn(); X.lampK = 1.3; X.glare = 1; X.shake = 1; X.fovKick = -10; if (h) X.snapTo(h); else window.WW.fx?.hit?.({ image: window.WW.games.asset('img/scare/' + (X.narrow ? 'tilt_tears_sq' : 'tilt_tears') + '.jpg'), ms: 480, motion: ['stop', 'zoom'], after: 'snap' });
        S.play('hit', { gain: 4 }); S.play('shriek', { gain: -9, rate: { lunge: 1.12, crawl: 0.86, hang: 1.2, ear: 1 }[kind], wet: 0.6 });
      });
      at(1.66, () => { X.herOff(); X.lookAt(null, 8); X.lit(false); X.lampK = 1; X.fovKick = 0; S.play('lamp_pop', { at: X.lampPos(), gain: 0 }); });
      at(1.86, () => { lamp0 = null; X.goLamp(lampIdx()); X.lit(true); S.play('lamp_on', { at: X.lampPos(), gain: -5 }); S.air(-19, 0.4); for (let k = 0; k < 7; k++) at(k * 0.15, () => S.play('her', { at: on3(downAt(n0 + 4 + k * 1.6)), gain: 6 - k, n: k, wet: 1.3 })); });
    },
    // 站在黑里不动：脚步从背后一步一步近了，最后一下就在脖子后头。动一下，灯亮，没有人
    stalk(sec) {
      const mark = stalking = {}, n = 6; echo = null; S.air(-36, 0.6); S.play('rail', { at: near(5), gain: 2, wet: 1.3 });
      for (let k = 0; k < n; k++) at(0.5 + k * (sec - 1.5) / n, () => stalking === mark && S.play('her', { at: near(5 - k * 0.85), gain: 2 + k, n: k, wet: 1.1 - k * 0.12 }));
      at(sec - 1.5, () => stalking === mark && S.play('heart', { gain: -6 })); at(sec - 0.95, () => stalking === mark && S.play('ear', { gain: 1, pan: -0.7, wet: 0.1 }));
    },
    scatter() { stalking = null; S.air(-19, 0.2); S.play('exhale', { gain: -3, wet: 0.2 }); },
    // 乱按一气：整个人摔在台阶上，灯碰灭了，听见它朝你跑过来，停在头顶上
    tumble(d) {
      X.lurch(d.side); H.down(d.side, true); X.dyRate = 13; X.dyTo = -1.02; X.pitchTo = X.C.pitch - 0.25; X.C.vr += d.side * 3 * (X.calm ? 0.3 : 1); X.shake = 0.8; S.play('trip', { gain: 5 }); S.play('hit', { gain: -5 }); if (run.phase === 'up') { X.jog(d.side, 5); S.play('slosh', { gain: -5, pan: 0.3 }); }
      at(0.1, () => S.play('lamp_pop', { at: X.lampPos(), gain: 0 })); for (let k = 0; k < 6; k++) at(0.45 + k * 0.13, () => S.play('her', { at: near(5.5 - k), gain: 3 + k, n: k, wet: 1 })); at(1.3, () => S.play('ear', { gain: 0, pan: 0.6, wet: 0.15 }));
      at(1.35, () => { X.dyRate = 5; X.dyTo = 0; });
    },
    // 不是芝士的：拎起来轻飘飘一只空袋子，又搁回去；写着自己名字的那袋，里头有东西在往回拽
    tug(d) {
      X.tug(d.i, d.mine); H.phoneNo(); if (!d.mine) { S.play('bag', { gain: -5 }); at(0.4, () => S.play('bag', { gain: -9, rate: 0.85 })); return; }
      S.play('bag', { gain: -5 }); at(0.2, () => { S.play('slam', { at: X.shelf()[d.i].o.position.clone(), gain: 3, rate: 1.25 }); S.play('rail', { gain: -6 }); X.shake = 0.6; X.flick = 0.35; X.puff(X.shelf()[d.i].home, 60, 0.15); if (d.n > 1) S.play('croak', { at: X.shelf()[d.i].home, gain: 4 }); });
    },
    rack() { followed = false; echo = null; H.phone('near'); X.turnTo('rack', 0.45); X.pitchTo = X.narrow ? -0.29 : -0.14; },
    sel(i) { X.select(i); S.play('bag', { gain: -11, pan: ((i % 3) - 1) * 0.4, rate: 0.96 + Math.random() * 0.1 }); X.yawOff = ((i % 3) - 1) * (X.narrow ? -0.03 : -0.06); },
    open(d) { X.flip(d.i, d.name); S.play('bag', { gain: -14, rate: d.fresh ? 1.06 : 0.86 }); },
    mine() { S.play('lamp_off', { at: X.lampPos(), gain: -5 }); at(0.55, () => S.play('her', { at: V(1.2, 0.1, 0.9), gain: -1, n: 1 })); at(0.55, () => S.play('heart', { gain: -9 })); },
    take(i) { X.shelf()[i].gone = true; X.takeOff(i); X.showBag(true); S.play('bag', { gain: -7, n: 2 }); S.play('slosh', { gain: -16 }); X.yawOff = 0; X.signs(T.LABEL_UP); H.phone(null); at(0.15, () => { X.turnTo('up', 0.8); X.pitchTo = 0.13; }); },
    up() { X.lit(true); },
    // 它跟上来了：你自己先憋住一口气，脚并拢，袋子不晃，屋檐底下的风声都没了，只剩它的脚步和你的心跳
    near() { herN = 0; echo = null; X.latTo = 0; S.play('rail', { at: herPos(6).v, gain: 3, wet: 1.3 }); S.play('her', { at: herPos(5.5).v, gain: 4, n: 0 }); at(0.35, () => run && run.her && !run.her.gone && hush(true)); },
    pass(h) { S.play('pant', { at: herPos(h.d).v, gain: -3, rate: 0.62, wet: 0.2 }); },
    stay(h) { if (h.act === 'snap') { S.play('croak', { at: X.herHead() || herPos(h.d).v, gain: 7, rate: 1.15 }); S.play('heart', { gain: -3 }); X.shake = 0.35; } else if (h.act === 'stand') S.play('pant', { gain: -11, pan: -0.7, rate: 0.58, wet: 0.2 }); else { S.play('ear', { gain: h.act === 'breath' ? 2 : -3, pan: h.act === 'breath' ? 0.75 : -0.75, wet: 0.1 }); if (h.act === 'look') at(0.9, () => run && run.her === h && S.play('croak', { gain: -9, pan: -0.5, wet: 0.25 })); } },
    passed() { hush(false); S.air(run.lit ? -19 : -27, 0.6); S.play('exhale', { gain: 3, wet: 0.2 }); },
    // 没站住：灯一亮，它就在你左边。整张脸横着撞进来，把你挤到墙上
    shove(h) {
      hush(false); stalking = walker = null; X.farLamp(-1); run.lit = true; const ahead = h.d < 0; slam({ roll: ahead ? -0.35 : 0.6, x: ahead ? 0.4 : -1 }, { hit: 5, cry: -7 }); X.lurch(ahead ? -1 : 1); X.latTo = 0.2;
      at(0.55, () => { X.herOff(); X.fovKick = 0; X.lampK = 1; X.latTo = 0; X.flick = 0.3; }); at(0.62, () => S.play('lamp_pop', { at: X.lampPos(), gain: 0 })); for (let k = 0; k < 7; k++) at(0.8 + k * 0.17, () => run && S.play('her', { at: near(-2 - k * 1.5), gain: 5 - k, n: k, wet: 1.2 }));
    },
    // 又是 3 楼：灯虚了一下，后面那一步也没跟上来
    again3() { echo = null; X.flick = 0.7; S.play('sizzle', { at: X.lampPos(), gain: -2 }); S.air(-40, 0.05); at(0.9, () => S.air(-19, 0.8)); },
    // 躲不掉的那一下，每局换一种来法。都是它跟着你上楼、比你多走了那么几步
    face(kind) {
      hush(false); H.want(null); echo = null; X.farLamp(-1);
      if (kind === 'front') {          // 灯没了，脚步也没了；再亮的时候它在脸跟前
        X.lit(false); S.cut(); at(0.75, () => slam()); at(1.42, () => gone(1.15));
      } else if (kind === 'side') {    // 什么前兆都没有，正走着，它从旁边横着贴上来
        slam({ roll: 1.15, x: -1 }, { hit: 5, cry: -6, rate: 1 }); at(0.5, () => gone(1.35));
      } else if (kind === 'turn') {    // 身后多了一步，又多了一步。你回头，楼梯上没有人。转回来
        const y = X.C.p.yaw, back = V(camera.position.x + Math.sin(y) * 2, camera.position.y - 1.5, camera.position.z + Math.cos(y) * 2);
        for (const [t, d] of [[0.3, 2.4], [0.62, 1.2]]) at(t, () => S.play('her', { at: herPos(d).v, gain: 7, n: d > 2 ? 1 : 3, wet: 0.8 }));
        S.air(-34, 0.4); at(0.85, () => { S.play('gasp', { gain: 4 }); X.lookAt(back, 11); }); at(1.2, () => S.play('heart', { gain: -6 }));
        at(1.72, () => { X.lookAt(null, 13); X.pitchTo = 0.02; }); at(1.98, () => { X.C.yaw *= 0.1; slam({ y: -0.5 }); X.yawFast = 6; }); at(2.6, () => gone(0.7));
      } else {                         // 上面那盏灯亮了，它已经在你前头，站在楼梯口慢慢抬起头。灯一灭，脚步冲下来
        const li = lampIdx(), n0 = run.n, q = X.up.get(n0 + 7.2), v = on3(q); lamp0 = li; X.lit(false); S.play('lamp_off', { at: X.lampPos(), gain: -3 }); S.cut();
        at(0.5, () => { lamp0 = Math.min(12, li + 1); X.goLamp(lamp0); X.lit(true); S.play('lamp_on', { at: X.lampPos(), gain: 3 }); X.pitchTo = 0.2; X.herAt(v, Math.atan2(camera.position.x - v.x, camera.position.z - v.z), { act: 'look' }); X.lookAt(V(v.x, v.y + 1.3, v.z), 9); }); at(1.0, () => S.play('croak', { at: v, gain: 6 }));
        at(1.75, () => { X.lit(false); X.herOff(); S.play('lamp_off', { at: X.lampPos(), gain: 0 }); }); for (let k = 0; k < 6; k++) at(1.82 + k * 0.085, () => S.play('her', { at: on3(X.up.get(n0 + 6 - k)), gain: 5 + k, n: k, wet: 0.7 }));
        at(2.36, () => { lamp0 = li; X.goLamp(li); X.lit(true); X.lookAt(null, 6); slam({ y: 1 }); }); at(2.95, () => gone(0.55));
      }
    },
    door() { hush(false); X.herOff(); X.pitchTo = -0.02; X.lit(true); X.latTo = 0; echo = null; S.air(-24, 1); },
    knock(d) { X.rap(d.side); S.play('knock', { n: d.n, at: X.doorAt, gain: 1.5, roll: 0.3, rate: 0.96 + Math.random() * 0.07 }); X.C.vp += 0.12; H.down(d.side); },
    answer() {
      if (home) {      // 屋里没声音。凑近一点，猫眼忽然黑了
        S.air(-34, 0.8); X.pushTo = 0.78; X.pitchTo = 0; X.latTo = -0.056; X.dyTo = -0.03; X.fovKick = -10; X.bagDrop = -0.12; H.show(false);
        at(2.05, () => { X.eyeDark(); X.shake = 0.42; S.cut(); S.play('dark', { gain: 5 }); }); at(2.5, () => X.peer(1)); at(2.95, () => X.peer(2));      // 一个字都没有，停在黑猫眼上
      } else {
        // 里面应了一声，拖鞋一步一步拖到门后头，停住。锁开了，门自己往里退，你跟着往前探。灯是跟着声音亮的，没有人出声，它就灭了
        H.show(false); S.air(-32, 0.8); at(0.5, () => S.play('laile', { at: X.doorAt, gain: 1, roll: 0.2, wet: 0.35 }));
        for (let k = 0; k < 5; k++) at(1.7 + k * 0.42 + k * k * 0.02, () => S.play('slipper', { at: V(X.doorAt.x - 2.6 + k * 0.55, X.doorAt.y - 1.4, X.doorAt.z), gain: -4 + k * 2.4, lp: 500 + k * 260, n: k }));
        at(4.75, () => S.play('latch', { at: X.doorAt, gain: 5, roll: 0.3 })); at(5.05, () => { X.swingTo = 0.3; X.swRate = 1.6; X.latTo = 0; X.pitchTo = -0.04; S.play('creak', { at: X.doorAt, gain: 9, roll: 0.3 }); });      // 先开一条缝，停住
        at(5.3, () => S.air(null, 1.1)); at(6.35, () => { X.swingTo = 1; X.swRate = 1.1; X.pushTo = 1.05; X.pushRate = 0.9; X.bagDrop = -0.2; S.play('creak', { at: X.doorAt, gain: 12, rate: 0.86, roll: 0.3 }); }); at(7.0, () => S.play('heart', { gain: -7 })); at(7.85, () => S.play('heart', { gain: -5 }));
        at(8.35, () => { black(true); S.cut(); S.play('lamp_off', { gain: 1, wet: 0 }); });
      }
    },
    // 全黑里头，那一声又来了：这回没有隔着门，就在你耳朵边上。字和声音同一帧
    win(r) { if (r.why === 'open') { S.play('laileNear', { gain: 9, pan: -0.6, wet: 0 }); S.play('dark', { gain: -4 }); } finish(r, 0, 3.8); },
    lose(r) {
      H.show(false); H.phone(null); echo = null; hush(false); X.farLamp(-1); walker = stalking = null;
      if (r.why === 'caught') {
        hush(false); X.latTo = X.C.lat; X.yawOff = X.C.yaw; X.pitchTo = X.C.pitch; slam({ roll: [-0.25, 0.3, 0][herN % 3], y: -0.6 }, { hit: 5, cry: -5 }); X.fovKick = -14; X.shake = 1.1;
        at(0.62, () => { snap(); black(true); S.play('lamp_pop', { gain: 0 }); }); finish(r, 0.95, 0);
      } else { S.play('lamp_off', { at: X.lampPos(), gain: -2 }); X.C.vy -= 1; at(0.05, () => X.lit(false)); S.air(-30, 0.4); S.play('pant', { gain: -14, rate: 0.7 }); at(0.12, () => { X.lit(true); snap(); X.lit(false); }); at(0.85, () => { black(true); S.play('dark', { gain: -4 }); }); finish(r, 1.1, 0); }
    },
  };
  const hand = (r) => { const d = done; done = null; d && d(Object.assign({}, r, { presses: run.presses, took: run.took, face: run.face.kind, shape: run.shape, peek: run.peek })); };
  function finish(r, wait, stay) { if (r.why === 'peep') { at(0.5, () => { black(true); S.play('lamp_off', { gain: -4 }); }); at(1.1, () => { X.over = r; hand(r); }); return; } at(wait, () => { X.herOff(); H.end(T.lineOf(r), shot); X.over = r; at(stay, () => hand(r)); }); }

  X.pushRate = 2.2; X.swRate = 4.2;
  X.press = (k) => {
    if (retryRes) { if (clock > retryRes.from) { const r = retryRes; retryRes = null; H.down(k); r.res(true); } return; }
    if (!run || run.result || X.auto) return;
    if (!run.her && (run.phase === 'down' || run.phase === 'up') && !run.freeze && !run.stun) H.down(k); run.press(k); tell();
  };
  X.take = () => { if (run && run.phase === 'rack') run.tug(); else if (run && run.phase === 'door' && !run.result) X.press(1); };
  // 该踩哪只，按下去那一刻就换，不等下一帧
  const tell = () => { H.clear(!!X.her?.face || run.phase !== 'rack' && run.freeze > 0); H.want(run.want); H.mode(run.phase === 'rack' ? 'bag' : run.phase === 'door' ? 'fist' : 'foot'); };
  // 直接点那一袋也行；手机上按键盖住了下面两层，点在脚印外面的先看看底下是不是袋子
  H.tapBag = (e) => {
    if (run && run.phase === 'door' && !run.result) { X.press(run.knocks % 2 ? 1 : -1); return true; }      // 直接敲门板也行
    if (!run || run.phase !== 'rack') return false; const r = W.canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const h = ray.intersectObjects(X.shelf().filter((b) => b.o.visible).map((b) => b.o), true)[0]; if (h) { let o = h.object; while (o && o.userData.bag == null) o = o.parent; if (o) { run.pick(o.userData.bag); return true; } }
    if (run.sel >= 0 && run.bags[run.sel].open) { run.tug(); return true; } return false;
  };
  W.canvas.addEventListener('pointerdown', H.tapBag);

  W.onTick((dt) => {
    clock += dt;
    if (run && !run.result && X.live) { if (bot) { X.auto = false; bot(); } run.tick(dt); }
    for (const q of due.filter((x) => x.at <= clock)) { due.splice(due.indexOf(q), 1); q.fn(); }
    X.dy += ((X.dyTo || 0) - X.dy) * (1 - Math.exp(-dt * X.dyRate)); X.push += ((X.pushTo || 0) - X.push) * (1 - Math.exp(-dt * X.pushRate)); X.sw = (X.sw || 0) + ((X.swingTo || 0) - (X.sw || 0)) * (1 - Math.exp(-dt * X.swRate)); X.swing(X.sw);
    if (run) {
      const li = lampIdx(); if (X.goLamp(li)) S.play('lamp_on', { at: X.lampPos(), gain: -9 });
      if (run.result) { /* 镜头也归结局管 */ } else if (run.freeze > 0) { /* 正吓着他，头归那一段管 */ } else if (run.stun > 0 && X.dyTo) { /* 摔在地上 */ } else if (run.phase === 'down') X.pitchTo = (walker ? -0.56 : -0.36) - 0.05 * run.mom; else if (run.phase === 'up' && !run.her && X.view === 'up') X.pitchTo = 0.10;
      // 它的脚步：平时学着你走，你停了，它多走一步
      if (echo && clock > echo.t && !run.her) { S.play('her', { at: run.phase === 'down' ? on3(downAt(run.s - 4.5)) : herPos(run.n > 90 ? 4.2 : 5.6).v, gain: -5, rate: 0.94 + Math.random() * 0.1, wet: 1.3 }); if (echo.extra) echo = null; else echo = { t: clock + 0.52, extra: true, last: clock }; }
      if (walker) {
        const k = walker; k.t += dt; if (k.t > (k.wait || 0)) k.n = k.to < k.n ? Math.max(k.to, k.n - k.v * dt) : Math.min(k.to, k.n + k.v * dt); const p = downAt(k.n);
        if ((k.until ? k.until() || k.t > 9 : k.n === k.to) || run.phase !== 'down') { walker = null; X.herOff(); k.off(); } else { X.herAt(on3(p), p.yaw + (k.turn ? 0 : Math.PI), k.v ? { act: k.act || '', speed: 1.2, dist: Math.abs(k.n - k.from) * 0.875 } : { act: 'stand' }); const q = Math.floor(k.n / 1.1); if (q !== k.q && k.v) { k.q = q; S.play('her', { at: on3(p), gain: 5, n: q, wet: 1.2 }); } }
      }
      const h = run.her;
      if (run.result || X.her?.face || run.freeze > 0) { /* 那张脸归那一段管 */ } else if (h) {
        X.latTo = h.d < 5 && !h.gone ? 0.3 : 0; X.pushTo = h.d < 1.4 && !h.gone ? -0.2 : 0; if (X.narrow) X.bagDrop = h.d < 2.2 && !h.gone ? -0.13 : 0;      // 手机上袋子正好挡在它脸前面：手往下沉一点
        const p = herPos(h.d, h.kind === 'behind' && h.d > 0 ? -0.44 : -0.36), look = h.act === 'look' || h.act === 'breath';
        const n = Math.floor((8 - h.d) / 0.78); if (n !== herN) { herN = n; S.play('her', { at: p.v, gain: h.d > 0 ? 6 - h.d * 0.7 : 4 + h.d * 0.7, n, wet: h.d > 2 ? 1 : 0.5 }); }
        const yaw = look || h.act === 'snap' ? Math.atan2(camera.position.x - p.v.x, camera.position.z - p.v.z) : h.d < h.legs[0]?.[0] ? p.yaw + Math.PI : p.yaw;
        if (h.d < 2.4 && h.d > -12.5) X.herAt(p.v, yaw, { act: h.act, speed: h.stay > 0 ? 0 : 1.2, dist: (8 - h.d) * 0.875 / 0.78 }); else X.herOff();
        X.glare += ((h.act === 'look' || h.act === 'snap' ? 0.42 : 0) - X.glare) * (1 - Math.exp(-dt * 6));      // 转过脸来：看得见那张脸
        // 眼睛自己偏过去看它
        if (h.act === 'breath') {        // 忍不住慢慢往左边看：脸就贴在那儿
          const a = Math.atan2(camera.position.x - p.v.x, camera.position.z - p.v.z) - p.y; X.yawFast = 2.1; X.yawOff = a - Math.PI * 2 * Math.round(a / (Math.PI * 2)) + (X.narrow ? 0.04 : -0.04); X.pitchTo = -0.05;
        } else if (h.d < 1 && !h.gone && (h.kind !== 'behind' || h.d < 0)) {      // 它走到哪儿，眼睛跟到哪儿：脸和头发都在画面里
          const v = X.herHead() || V(p.v.x, p.v.y + 1.3, p.v.z), c = camera.position; let a = Math.atan2(c.x - v.x, c.z - v.z) - X.C.p.yaw; a -= Math.PI * 2 * Math.round(a / (Math.PI * 2));
          X.yawFast = 7; X.yawOff = clamp(a, -0.35, 1.5) * (X.narrow ? 0.95 : 0.7); X.pitchTo = clamp(Math.atan2(v.y - 0.06 - c.y, Math.hypot(v.x - c.x, v.z - c.z)), -0.62, 0.3) * (X.narrow ? 0.95 : 0.8);
        } else { X.yawFast = 5; X.yawOff = 0; if (h.gone) X.pitchTo = 0.1; }
        if (X.hush && clock > beatAt) { const close = clamp(1 - h.d / 6, 0, 1); beatAt = clock + 0.95 - 0.35 * close; S.play('heart', { gain: -13 + 9 * close, wet: 0.1 }); H.beat(); }
      } else if (herN) { herN = 0; hush(false); X.herOff(); X.yawOff = X.latTo = X.pushTo = X.bagDrop = 0; }
      if (X.hush && !(h && !h.gone)) hush(false);
      if (!retryRes) tell(); H.temp(run.temp, run.K.cold, run.K.hot);
      const s2 = Math.floor(run.clock * 2); if (s2 !== lastSec && !run.result && !run.answer) { lastSec = s2; S.level(); H.watch(run.clock, s2 % 2 === 0); if (s2 % 2 === 0) S.play(s2 % 4 === 0 ? 'tick' : 'tock', { gain: run.lit ? -27 : -17, pan: 0.5, wet: 0.2 }); }
    }
    X.frame(dt, run);
  });

  X.play = (o) => new Promise((res) => {
    due = []; walker = stalking = lamp0 = null; H.phone(o.start ? null : 'side'); followed = false; X.pushRate = 2.2; X.swRate = 4.2; H.still(false); X.reset(); H.unend(); H.root.classList.remove('is-over'); echo = null; herN = 0; lastSec = -1; shot = null; home = !!o.home; X.pushTo = X.swingTo = X.sw = X.push = X.dyTo = X.dy = 0; X.over = null;
    X.view = o.start ? 'up' : 'down'; X.signs(o.start ? T.LABEL_UP : [1, 2, 3, 4, 5, 6, 6]);
    run = T.core({ again: o.again, home: o.home, start: o.start, skip: o.skip, skipShape: o.skipShape, skipPeek: o.skipPeek, seed: o.seed != null ? o.seed : X.seed, name: o.name, tune: o.tune, on: (t, d) => E[t]?.(d) }); X.run = run;
    X.fillRack(run.bags); X.doorHome(home); X.goLamp(o.start ? 0 : 10); if (o.start) { run.bags.forEach((b, i) => { if (b.fresh) { X.shelf()[i].gone = true; X.shelf()[i].o.visible = false; } }); X.showBag(true); X.pitchTo = 0.1; } X.lit(true); S.play('lamp_on', { at: X.lampPos(), gain: -5 }); S.air(-19, 0.4);
    bot = o.bot && window.TakeoutBot ? window.TakeoutBot.makeBot(run, o.bot, o.botSeed || 3) : null; X.live = true; H.show(true); done = res;
    if (g.opts.face) { run.face.n += { front: 10, above: 1, turn: 5, side: 6 }[g.opts.face] - run.face.n % T.HALF; run.face.kind = g.opts.face; } if (g.opts.shape) run.shape = g.opts.shape; if (g.opts.peek) run.peek = g.opts.peek; if (g.opts.wait) run.kinds = [g.opts.wait, g.opts.wait, g.opts.wait];      // 只给试玩页
    if (g.opts.jump && !o.start) X.jump(g.opts.jump);
  });
  // 开场前关着灯先走一遍楼：每层的灯、影子、贴图、袋子上的名字都送进显卡，正式开始接着画，不顿
  X.rehearse = async (o) => {
    X.seed = o.seed != null ? o.seed : (Math.random() * 1e9) | 0;
    const p = H.phone(); S.quiet = true; X.play(o); H.phone(p); const nap = () => new Promise((r) => setTimeout(r, 0));
    for (const n of [104, 91, 80, 69, 58, 47, 36, 25, 14, 3, 0]) { if (W.dead) break; run.n = run.s = n; X.C.s = null; W.step(0.03); await nap(); }
    X.live = false; X.herOff(); X.lit(false); S.quiet = false;
  };
  // 只给试玩页：直接跳到某一段
  X.jump = (to) => {
    const r = run, n = { up: 0, floor3: 62, near1: r.nears[0] - 6, near2: r.nears[1] - 6, near3: r.nears[2] - 6, face: r.face.n - 6, door: T.UP - 5 }[to]; if (to === 'rack') { r.n = r.s = T.DOWN - 3; r.free = true; X.C.s = null; return; }
    Object.assign(r, { phase: 'up', free: true, found: 2, n, s: n, nextKick: n + 8, floor: T.LABEL_UP[Math.floor((n + 2) / T.FLOOR)], took: { temp: r.temp, clock: r.clock } }); X.signs(T.LABEL_UP); X.view = 'up'; X.C.s = null; X.showBag(true); H.phone(null);
  };
  X.retry = () => new Promise((res) => { const q = { from: clock + 0.45, res }; retryRes = q; H.show(true); H.side(false); H.clear(false); H.mode('foot'); H.want(0); at(20, () => { if (retryRes === q) { retryRes = null; res(false); } }); }).then((v) => { H.side(true); H.unend(); return v; });
}

// ------------------------------------------------------------------ 上场
const LAMP = 0xffd2a0;
// 慢了降清晰度，跑稳了再一级一级升回去。0 全清，1、2 逐级变小并且不投影子，3 楼道只画一半大再放大，字和按键照样清楚
// 不许重编材质，那要停好几秒：影子的开关不动，只让谁都不投影子
function pace(W, X) {
  let rt = null, lv = 0, slow = 0, good = 0, at = 0, n = 0, sum = 0, wait = 0, up = -99; const R = W.renderer, set = R.setRenderTarget, size = W.resize, cast = new Set();
  R.setRenderTarget = function (t, ...a) { rt = t || rt; return set.call(this, t, ...a); }; W.render(); R.setRenderTarget = set;
  const cut = () => { if (lv < 3) return; const k = Math.min(0.5, 420 / W.size.lowW); rt.setSize(Math.round(W.size.lowW * k), Math.round(W.size.lowH * k)); };
  W.resize = () => { const s = W.size; size(); if (W.size !== s) cut(); };
  const go = (to) => {
    lv = to; W.q.level = Math.min(2, lv); slow = good = 0; W.scene.traverse((m) => { if (!m.isMesh) return; if (lv && m.castShadow) { cast.add(m); m.castShadow = false; } else if (!lv && cast.has(m)) m.castShadow = true; }); if (!lv) cast.clear();
    W.size.w = 0; W.resize(); W.render();
  };
  // 开场前先画几帧掐表：明摆着跑不动的机器，一上来就用低一级的
  W.gauge = async () => { const gl = R.getContext(), px = new Uint8Array(4); const run = () => { for (let i = 0; i < 2; i++) { W.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } }; run(); for (let to = 0; to < 3; to++) { const t = performance.now(); run(); await new Promise((r) => setTimeout(r, 0)); if (performance.now() - t < 70) return; go(to + 1); } };
  W.level = () => lv; W.setLevel = go; let last = 0;
  W.onTick(() => {
    const t = performance.now(), ms = t - last; last = t; if (ms > 1000 || X.her?.face || g0()) { n = sum = 0; at = t; return; }
    n++; sum += ms; if (t - at < 2000) return; const fps = n * 1000 / sum; at = t; n = sum = 0; W.fps = fps;
    if (fps < 27 && lv < 3) { good = 0; if (++slow > 1) { if (t - up < 12000) wait = t + 45000; go(lv + 1); } } else { slow = 0; if (fps > 45 && lv && t > wait && ++good > 1) { up = t; go(lv - 1); } }
  });
  const g0 = () => !X.live;
}
export async function open(g, T, o) {
  const X = {}, mark = (k) => { (X.log = X.log || []).push([k, Math.round(performance.now())]); };
  // 楼不在开面板以前搭：面板和「开始」先出来，楼和她在他看着开局卡、看着手机的时候装
  const got = await mount(g, { title: '外卖凉了', benchMs: 1, world: { hd: true, fixedQuality: true, fog: 0.15, fogColor: 0x05060a, ambient: 0.3, ambientColor: 0x7488b0, hfov: 82, vfovMin: 60, vfovMax: 88 }, build() {} });
  if (!got) return null;
  const { world: W, P } = got; W.pause(true);
  P.root.classList.add('wwg-takeout'); P.root.style.animation = 'none'; P.body.append(o.cover);      // 面板不淡入：淡入那一下会露出后面的直播间
  const S = sound(g, W), A = WW.audio, H = hud(g, W, (k) => X.press?.(k)); mark('open');
  const load = async () => {
    const snd = S.load(), coming = loadVRM(W, MOMO_WRAITH_MODEL_URL, { pbr: true }).catch((e) => { console.error('[takeout] 它没来', e); return null; }); [X.B, X.denim] = await Promise.all([building(W, T), W.tex('img/games/pbr/denim_fabric_diff.jpg', { repeat: [2, 3], max: 512 })]); if (W.dead) return;
    mark('built'); stageUp(W, X, T); X.up = route(T, true); X.down = route(T, false); await document.fonts?.ready; X.place(); await X.warm(); mark('stairs'); if (W.dead) return;
    await X.loadHer(coming); mark('her'); if (W.dead) return; await snd; wire(X, { g, W, S, H, T }); pace(W, X); await X.rehearse({ again: false, home: false, name: g.opts.name || window.WW.games.myName(), seed: g.opts.seed }); if (W.dead) return; await W.gauge(); mark('ready');
    if (g.opts.dbg !== undefined) window.__tk = { X, W, S, H, g };
  };
  const ready = load(); ready.catch((e) => console.error('[takeout]', e));
  g.onPause(() => S.mute(true)); g.onResume(() => { S.mute(false); if (!X.live) W.pause(true); });
  const KEY = { a: -1, arrowleft: -1, d: 1, arrowright: 1, ' ': 0, enter: 0, arrowup: 0 };
  const kd = (e) => { const k = KEY[String(e.key || '').toLowerCase()]; if (k == null || e.ctrlKey || e.metaKey || e.altKey || !X.live) return; if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName || '') && (k || e.target.tagName !== 'BUTTON') || e.target?.isContentEditable) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) (k ? X.press(k) : X.take()); };
  window.addEventListener('keydown', kd, true);
  let hushed = false;
  const shut = () => { window.removeEventListener('keydown', kd, true); S.end(); if (hushed) { hushed = false; try { A?.cut?.('restore'); } catch (e) { /* 没有房间的声音 */ } } };
  g.onEnd(shut);
  // 头一局：黑着，手机亮了，她发来一句话。看完这一眼楼也搭好了；没搭好就接着看手机，头顶那盏灯在后面一明一灭
  const brief = async () => {
    try { A?.cut?.('silence'); hushed = true; } catch (e) { /* 没有房间的声音 */ }
    const on = S.start(); H.phone('brief'); H.warm(true); on.then(() => S.play('buzz', { gain: -7, wet: 0.2 })).catch(() => null);
    let skip = null; const early = new Promise((r) => { skip = () => r(); setTimeout(() => { for (const t of ['pointerdown', 'keydown']) { window.addEventListener(t, skip, true); g.onEnd(() => window.removeEventListener(t, skip, true)); } }, 900); });
    await Promise.race([new Promise((r) => g.later(3000, r)), early]); for (const t of ['pointerdown', 'keydown']) window.removeEventListener(t, skip, true); await Promise.all([ready, on]);
  };
  return {
    async play(o2) { if (!S.ok) { mark('brief'); await brief(); mark('play');
        // 幕布慢慢撤，底下的画面先跑起来：黑的楼道，灯还没亮
        S.quiet = true; W.pause(!!g.paused); H.phone('side'); o.cover.style.transition = 'opacity .5s'; o.cover.style.opacity = 0; await new Promise((r) => g.later(550, r)); S.quiet = false; H.warm(false); mark('go');
      }
      W.pause(!!g.paused); const r = X.play(o2); X.seed = null; o.cover.remove(); return r; },
    retry: () => X.retry(),
    close() { X.live = false; shut(); },
  };
}
