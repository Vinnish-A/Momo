// 《晚自习点名》的画面和声音。规则在 ../rollcall.js 的 core 里，这里只管照着演。
// 场景就是她那张桌子：玩家站在桌对面往下看，名单朝着玩家，从近处那块点名册的硬壳底下一格一格往她那边抽出来。
// 正在点的那一行永远停在同一个地方（z = ROW），点过的往上走。红勾、红叉是一笔一笔长出来的细条。
// 她的身体直接用 Motions 的 rig.js，这里只给姿势，不碰她的网格、衣服、头发。
import { mount, THREE } from './engine.js';
import { MOMO_MODEL_URL } from '../../character-model.js';
import { loadRig, makePose, makeRng } from '/motions/stage/rig.js';
import { buildRoom } from '/motions/room.js';

const SND = 'audio/games/rollcall/';
const V3 = THREE.Vector3, V = (x, y, z) => new V3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
// 名单：当前行停在哪、纸面高；Z 里是随屏幕宽窄变的那些（手机上纸窄字大，镜头才凑得近）
// pw 纸宽 pitch 行距 head 页头 fs 字高 nx 名字从哪儿写 nw 最宽多少 tx 勾打在哪儿 rest 笔停在哪儿 rear 纸搭下去的地方（正好是行和行的交界，不露半截名字） bw 底板宽 lx 左手
const ROW = 0.435, TOP = 1.0065;
const WIDE = { pw: 0.47, pitch: 0.053, head: 0.104, fs: 0.042, nx: -0.158, nw: 0.30, tx: 0.178, rest: -0.186, rows: 8, bw: 0.53, lx: 0.262 };
const TALL = { pw: 0.36, pitch: 0.056, head: 0.108, fs: 0.046, nx: -0.112, nw: 0.205, tx: 0.132, rest: -0.142, rows: 7, bw: 0.41, lx: 0.205 };
let Z = WIDE, PX = 0, REAR = 0;
const measure = (z) => { Z = z; PX = 1024 / z.pw; REAR = ROW + z.pitch / 2 - z.rows * z.pitch; };
const FONT = '"KaiTi","Kaiti SC","STKaiti","KaiTi_GB2312","Noto Serif CJK SC","Songti SC",serif';

const CFG = {
  desk: { top: 1, front: 0.75, depth: 0.72, width: 2.4, x: 0 }, notebook: { x: 0, z: 0.42, rotY: 0, top: 1.006, w: 0.46, d: 0.5 },
  camera: { pos: [0, 1.62, 0.84], look: [0, 1.1, 0.2], fov: 50 }, keyboard: [0.03, 1.025, 0.36], lamp: [0.22, 1.42, 0.1],
  mug: { x: -0.46, z: 0.2, r: 0.042, h: 0.095, color: 0xe9e2d4, handleYaw: 2.4 }, cup2: { x: 0.3, z: 0.22, push: [0.12, 0.04] }, monitor: { pos: [0.54, 1.24, 0.06], look: [0.5, 1.28, 0.3], glowR: 0.09 },
  phone: { pos: [0.6, 1.004, 0.352], rest: [0.6, 0.352], yaw: 0.03, size: [0.074, 0.158, 0.0085], land: { x: 0.6, z: 0.335, yaw: 0.38 } }, window: { pos: [-0.98, 1.62, -1.39] }, wallZ: -1.42,
};

// ------------------------------------------------------------------ 声音
function sound(g) {
  const A = WW.games.audio, S = { ok: false, live: new Set() }, buf = {}, raw = {};
  let ctx = null, out = null, wet = null, tail = null, map = null; const bed = {};
  const db = (v) => Math.pow(10, v / 20), loud = () => { const v = WW.audio?.started ? WW.audio.state?.()?.volume : 1; return 0.9 * (v == null ? 1 : v); };      // 跟着直播间的音量滑块
  let muted = false; S.level = () => { if (out && !muted) out.gain.setTargetAtTime(loud(), ctx.currentTime, 0.05); };
  S.load = async () => { const base = WW.games.asset(SND); [map, raw.sheet, raw.air, raw.hall] = await Promise.all([fetch(base + 'sheet.json').then((r) => r.json()), ...['sheet', 'outdoor_light_rain_distant_traffic_loop', 'occupied_public_hall_chatter_claps_loop'].map((f) => fetch(base + f + '.mp3').then((r) => r.arrayBuffer()))]); };
  S.start = async () => {                       // 点了「开始」才有声音可放
    ctx = A.ctx(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume().catch(() => null);
    const dec = (b) => new Promise((res, rej) => { const p = ctx.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); });
    [buf.sheet, buf.air, buf.hall] = await Promise.all([dec(raw.sheet), dec(raw.air), dec(raw.hall)]);
    out = ctx.createGain(); out.gain.value = loud();
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; lim.attack.value = 0.002; lim.release.value = 0.16; out.connect(lim);
    const pre = ctx.createGain(), sat = ctx.createWaveShaper(), cur = new Float32Array(2049); for (let i = 0; i < 2049; i++) cur[i] = Math.tanh((i / 1024 - 1) * 2.8); pre.gain.value = 0.36; sat.curve = cur; lim.connect(pre); pre.connect(sat); sat.connect(ctx.destination); S.tap = sat;
    // 空教室一样的回声：短，暗
    const sr = ctx.sampleRate, n = Math.floor(sr * 1.3), ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (0.4 * Math.exp(-t * 3) + 0.05); d[i] = t < 0.009 ? 0 : lp * Math.exp(-t / 0.26) * 0.5; } }
    const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.34; wet.connect(cv); tail = ctx.createGain(); cv.connect(tail); tail.connect(out);
    for (const k of ['air', 'hall']) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = buf[k]; s.loop = true; v.gain.value = 0; s.connect(v); v.connect(out); s.start(); bed[k] = { s, v }; }
    S.ok = true;
  };
  S.bed = (k, d, sec = 0.8) => { if (!bed[k]) return; const p = bed[k].v.gain, t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(d == null ? 0 : db(d), t + sec); };
  S.play = (name, o = {}) => {
    if (!S.ok || g.paused) return null;
    let seg = map[name]; if (!seg) { const n = Object.keys(map).filter((k) => k.replace(/_\d+$/, '') === name); seg = map[o.n != null ? n[o.n % n.length] : n[Math.floor(Math.random() * n.length)]]; }
    const src = ctx.createBufferSource(), v = ctx.createGain(); src.buffer = buf.sheet; src.playbackRate.value = o.rate || 1; v.gain.value = db((o.gain || 0) - (name === 'hit' || name === 'lose' ? 0 : 4.5)); src.connect(v);      // 平时压低一截，重击才顶得出来
    let t = v; if (o.pan) { t = ctx.createStereoPanner(); t.pan.value = o.pan; v.connect(t); }
    t.connect(out); const w = ctx.createGain(); w.gain.value = o.wet != null ? o.wet : 1; t.connect(w); w.connect(wet);
    src.start(ctx.currentTime + (o.delay || 0), seg[0], seg[1]); const h = { stop() { try { src.stop(); } catch (e) { /* 已经放完 */ } } }; S.live.add(h); src.onended = () => S.live.delete(h); return h;
  };
  S.cut = () => { if (!S.ok) return; for (const h of [...S.live]) h.stop(); const t = ctx.currentTime; tail.gain.cancelScheduledValues(t); tail.gain.setValueAtTime(0, t); tail.gain.setValueAtTime(1, t + 1.4); S.bed('air', null, 0.004); S.bed('hall', null, 0.004); };
  S.mute = (on) => { muted = on; if (out) out.gain.setTargetAtTime(on ? 0 : loud(), ctx.currentTime, 0.01); };
  S.end = () => { if (!ctx || !out) return; S.ok = false; for (const h of [...S.live]) h.stop(); for (const k in bed) try { bed[k].s.stop(); } catch (e) { /* 没起来 */ } out.disconnect(); };
  return S;
}

// ------------------------------------------------------------------ 屏幕上的东西：念出来的名字、应声、按键、三个红叉
const CSS = `
.wwg-rollcall .wwvr canvas{cursor:default}
.wwg-rollcall .wwg-foot{display:none}
.rc{position:absolute;inset:0;pointer-events:none;color:#efe8da;font-family:var(--sans,system-ui,sans-serif);-webkit-user-select:none;user-select:none;overflow:hidden}
.rc-hit{position:absolute;inset:44px 0 0;pointer-events:auto;touch-action:none;cursor:pointer}
.rc[data-off] .rc-dock,.rc[data-off] .rc-err,.rc[data-off] .rc-feed,.rc.is-alone :is(.rc-err,.rc-feed){opacity:0!important}
.rc[data-off] .rc-hit{pointer-events:none}
.rc.is-cut>:not(.rc-black):not(.rc-leaf){visibility:hidden}
.rc-say{position:absolute;left:0;right:0;top:var(--say,40%);text-align:center;font-size:clamp(38px,min(5.4vw,8.4vh),116px);line-height:1;font-weight:700;letter-spacing:.08em;text-indent:.08em;white-space:nowrap;transform:translateY(-50%);text-shadow:0 2px 3px rgba(0,0,0,.9),0 0 26px rgba(0,0,0,.95),0 0 60px rgba(0,0,0,.8);transition:opacity .16s}
.rc-say i{font-style:normal;display:inline-block;animation:rcpop .11s cubic-bezier(.2,.8,.3,1.4) both}
.rc-say b{font-weight:inherit;display:inline-block;position:relative}
.rc-say i.nl{display:block;height:.28em}
@keyframes rcpop{from{transform:translateY(.22em) scale(1.32);opacity:0}to{transform:none;opacity:1}}
.rc-say b.is-odd{color:#f0412c;text-shadow:0 2px 3px rgba(0,0,0,.95),0 0 30px rgba(190,20,8,.75),0 0 60px rgba(0,0,0,.9);animation:rcodd .34s cubic-bezier(.2,.9,.3,1) both}
@keyframes rcodd{0%{transform:scale(1.9)}55%{transform:scale(1.02)}100%{transform:scale(1.14)}}
.rc-say.is-late b{color:#8f8a80}
.rc-say.is-late b::after{content:"";position:absolute;left:-.06em;right:-.06em;top:50%;height:.09em;background:#d8301c;transform-origin:0 50%;animation:rcline .1s linear both;animation-delay:calc(var(--n)*.05s)}
@keyframes rcline{from{transform:scaleX(0)}}
.rc-say.is-out{opacity:0}
.rc-say.is-ask{top:58%;font-size:clamp(46px,7.4vw,104px);letter-spacing:.2em;text-indent:.2em;color:#f4ece0}
.rc-say.is-ask i{animation:none}
.rc-say.is-lost{transform:translateY(-76%);color:#d5432f;font-size:clamp(52px,7vw,96px);letter-spacing:.16em;text-indent:.16em}
.rc-feed{position:absolute;right:calc(50% + 84px);bottom:calc(20px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:7px;align-items:flex-end;transition:opacity .4s}
.rc-feed p{margin:0;padding:5px 14px 6px 13px;border-radius:16px;background:rgba(6,8,11,.74);font-size:20px;line-height:1.35;white-space:nowrap;animation:rcin .16s ease-out both;transition:opacity .5s;max-width:min(30vw,320px);display:flex}
.rc-feed b{font-weight:500;color:var(--c,#c9d2e4);margin-right:.6em;overflow:hidden;text-overflow:ellipsis}
.rc-feed p.is-old{opacity:.42}
.rc-feed p.is-old:first-child:nth-last-child(3){opacity:.22}
@keyframes rcin{from{transform:translateX(18px);opacity:0}to{transform:none;opacity:1}}
.rc-dock{transition:opacity .3s;position:absolute;left:0;right:0;bottom:calc(22px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:center;gap:9px}
.rc-key{position:relative;width:112px;height:112px;display:grid;place-items:center;transition:opacity .3s,filter .12s;will-change:transform}
.rc-key svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 7px 0 #3f0f0b) drop-shadow(0 14px 16px rgba(0,0,0,.6));transition:filter .05s}
.rc-key .f,.rc-life .f{fill:#b3352a}.rc-key .r{fill:none;stroke:rgba(255,226,206,.78);stroke-width:2.4}
.rc-key b{position:relative;font:700 52px/1 ${FONT.replace(/"/g, "'")};color:#ffeedd;text-shadow:0 1px 0 rgba(80,10,4,.7);transform:translateY(-1px)}
.rc-key.is-idle{filter:brightness(.5) saturate(.8)}
.rc-key.is-down{transform:translateY(7px)}
.rc-key.is-down svg{filter:drop-shadow(0 0 0 #3f0f0b) drop-shadow(0 3px 6px rgba(0,0,0,.7))}
.rc-key.is-dull{animation:rcdull .16s linear}
@keyframes rcdull{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
.rc-key.is-ok .f{fill:#d8503c}
.rc-key.is-dead{filter:grayscale(1) brightness(.42)}
.rc-key.is-live{animation:rclive 1.05s ease-in-out infinite}
@keyframes rclive{50%{filter:brightness(1.32)}}
.rc-dock kbd{font:600 13px/22px ui-monospace,Menlo,Consolas,monospace;padding:0 12px;border:1px solid rgba(239,232,218,.42);border-bottom-width:2px;border-radius:4px;color:rgba(239,232,218,.82);transition:opacity .3s}
.rc-err{position:absolute;left:calc(50% + 86px);bottom:calc(64px + env(safe-area-inset-bottom,0px));display:flex;gap:9px;transition:opacity .4s}
.rc-life{position:relative;width:46px;height:46px;display:grid;place-items:center;transition:filter .2s}
.rc-life svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 3px 0 #3f0f0b)}
.rc-life b{position:relative;font:700 22px/1 ${FONT.replace(/"/g, "'")};color:#ffeedd}
.rc-life path.x{fill:none;stroke:#ff4a33;stroke-width:13;stroke-linecap:round;stroke-dasharray:130;stroke-dashoffset:130}
.rc-life.on{animation:rclose .62s cubic-bezier(.2,.8,.3,1) both}
.rc-life.on svg.b{filter:grayscale(1) brightness(.62)}.rc-life.on b{color:#6d675f}
.rc-life.on path.x{animation:rcx .14s ease-in both .06s}.rc-life.on path.x+path.x{animation-delay:.2s}
@keyframes rcx{to{stroke-dashoffset:0}}
@keyframes rclose{0%{transform:none}22%{transform:scale(2.1) rotate(-7deg)}60%{transform:scale(1.9) rotate(5deg)}100%{transform:none}}
.rc-err.is-last .rc-life:not(.on){animation:rclive .8s ease-in-out infinite}
.rc-black{position:absolute;inset:0;background:#020203;opacity:0;pointer-events:none}
.rc-leaf{position:absolute;inset:-12%;overflow:hidden;transform:rotate(-7deg);animation:rcleaf .13s cubic-bezier(.2,.7,.3,1) both;box-shadow:0 0 90px #000}
.rc-leaf canvas{width:100%;height:100%;object-fit:cover;object-position:50% 100%;filter:brightness(.62) contrast(1.05)}
@keyframes rcleaf{from{transform:translateY(62%) rotate(9deg) scale(.7)}}
@media (max-width:759px){
.rc-say{font-size:clamp(34px,11.5vw,60px)}
.rc-say.is-ask{top:55%;font-size:clamp(46px,16vw,76px)}
.rc-say.is-lost{font-size:clamp(52px,17vw,84px)}
.rc-key{width:132px;height:132px}.rc-key b{font-size:62px}
.rc-dock{bottom:calc(20px + env(safe-area-inset-bottom,0px))}
.rc-feed{right:calc(50% + 76px);left:8px;bottom:calc(34px + env(safe-area-inset-bottom,0px));gap:5px}.rc-feed p{font-size:16px;padding:3px 10px 4px;max-width:100%}
.rc-err{left:calc(50% + 78px);right:6px;bottom:calc(66px + env(safe-area-inset-bottom,0px));gap:4px}.rc-life{width:34px;height:34px;transform-origin:100% 60%}.rc-life b{font-size:16px}
}
@media (pointer:coarse){.rc-dock kbd{display:none}}
@media (max-width:759px) and (max-height:700px){.rc-key{width:104px;height:104px}.rc-key b{font-size:50px}.rc-dock{bottom:14px}.rc-feed{right:calc(50% + 62px);bottom:16px}.rc-err{left:calc(50% + 64px);bottom:48px}}
@media (min-width:760px) and (min-height:940px){.rc-key{width:146px;height:146px}.rc-key b{font-size:68px}.rc-dock kbd{font-size:16px;line-height:27px}.rc-feed{right:calc(50% + 108px);bottom:30px;gap:9px}.rc-feed p{font-size:26px}.rc-err{left:calc(50% + 112px);bottom:86px;gap:12px}.rc-life{width:60px;height:60px}.rc-life b{font-size:29px}}
@media (min-width:760px) and (max-height:520px){.rc-dock{left:auto;right:34px;bottom:22px}.rc-dock kbd{display:none}.rc-key{width:118px;height:118px}.rc-key b{font-size:56px}.rc-err{left:auto;right:34px;bottom:156px;gap:6px}.rc-life{width:36px;height:36px;transform-origin:100% 60%}.rc-life b{font-size:17px}.rc-feed{right:auto;left:22px;bottom:18px;align-items:flex-start}}`;
const COLOR = { 芝士焗饭: '#f2c879', 小满: '#e9a9b8', 夜航: '#9db8e6', 27: '#a9d3b0' };

function hud(g, T, press) {
  WW.games.css('wwg-css-rollcall', CSS);
  const el = WW.games._el, H = {};
  const say = el('div', { class: 'rc-say is-out', role: 'status' }), feed = el('div', { class: 'rc-feed' }), err = el('div', { class: 'rc-err' }), black = el('div', { class: 'rc-black' });
  const seal = 'M61 3c17-2 33 5 44 18 11 12 17 27 16 43-1 17-9 32-22 43-12 10-27 15-42 14-16-1-30-9-40-21C6 87 1 72 3 56 5 41 12 27 24 17 35 8 47 4 61 3Z';
  // 还剩几次：三枚小的「到」，错一次划掉一枚
  err.innerHTML = `<div class="rc-life"><svg class="b" viewBox="0 0 124 124"><path class="f" d="${seal}"/></svg><b>到</b><svg viewBox="0 0 124 124"><path class="x" d="M18 16 108 106"/><path class="x" d="M106 18 16 108"/></svg></div>`.repeat(3);
  const key = el('div', { class: 'rc-key', role: 'button', 'aria-label': '到' });
  key.innerHTML = '<svg viewBox="0 0 124 124"><path class="f" d="' + seal + '"/><path class="r" d="M62 13c14-1 26 5 35 15 9 10 14 22 13 36-1 13-8 25-18 34-10 8-22 12-34 11-13-1-24-8-32-17-8-10-13-22-11-35 1-12 7-23 16-31 9-8 19-12 31-13Z"/></svg><b>到</b>';
  const kbd = el('kbd', { text: '空格' }), hit = el('div', { class: 'rc-hit' });
  const root = el('div', { class: 'rc', 'data-off': '' }, hit, say, feed, err, el('div', { class: 'rc-dock' }, key, kbd), black);
  hit.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button > 0) return; press(); });
  g.panel.body.append(root);
  let down = 0, leaf = null, count = 0;
  // 念出来的一口。红的是按错以后才补出来的，或者跟玩家的名字不一样的那几个字
  H.say = (s) => { say.className = 'rc-say'; const i = el('i'); for (const c of T.chars(s)) { const b = el('b', { text: c }); b.style.setProperty('--n', count++); i.append(b); } say.append(i); };
  H.odd = (ix) => { const b = say.querySelectorAll('b'); for (const i of ix) b[i]?.classList.add('is-odd'); };
  H.late = () => { say.classList.add('is-late'); };
  H.hush = () => { say.classList.add('is-out'); };
  H.clear = () => { say.textContent = ''; count = 0; say.className = 'rc-say is-out'; };
  // 名字长了就缩，不许折行；她那句话有逗号，窄屏上断成两行
  H.fit = (name, two) => {
    const wide = (s) => T.chars(s).reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.66 : 1.08), 0), w = root.clientWidth * (two ? 0.78 : 0.84); say.style.fontSize = ''; const px = parseFloat(getComputedStyle(say).fontSize), cutAt = two && wide(name) * px > w, n = cutAt ? Math.max(...name.split(/(?<=，)/).map(wide)) : wide(name);
    if (n * px > w) say.style.fontSize = Math.floor(w / n) + 'px'; return cutAt;
  };
  H.nl = () => { say.append(el('i', { class: 'nl' })); };
  H.ask = (s) => { say.textContent = ''; say.style.fontSize = ''; say.className = 'rc-say is-ask'; say.append(el('i', { text: s })); };
  H.lost = () => { say.textContent = ''; say.style.fontSize = ''; say.className = 'rc-say is-lost'; say.append(el('i', { text: '你输了' })); };
  H.da = (who, mine) => { for (const p of feed.children) p.classList.add('is-old'); feed.append(el('p', null, el('b', { text: who, style: mine ? '--c:#efe8da' : `--c:${COLOR[who] || '#c9d2e4'}` }), '到')); while (feed.children.length > 3) feed.firstChild.remove(); };
  H.err = (n) => { [...err.children].forEach((s, i) => s.classList.toggle('on', i >= 3 - n)); err.classList.toggle('is-last', n === 2); };      // 从外往里划
  H.down = (kind) => { clearTimeout(down); key.classList.remove('is-dull'); if (kind === 'dull') { void key.offsetWidth; key.classList.add('is-dull'); return; } key.classList.add('is-down'); key.classList.toggle('is-ok', kind === 'ok'); down = setTimeout(() => key.classList.remove('is-down', 'is-ok'), kind === 'ok' ? 130 : 90); };
  H.key = (s) => { for (const k of ['idle', 'dead', 'live']) key.classList.toggle('is-' + k, s === k); };
  H.show = (on) => { root.toggleAttribute('data-off', !on); if (on) root.classList.remove('is-cut'); };
  H.alone = () => root.classList.add('is-alone');                        // 最后只剩她和那颗键
  H.cut = () => { H.show(false); root.classList.add('is-cut'); };        // 那张脸出来的同一帧，别的全不见
  H.black = (k) => { black.style.opacity = k; };
  H.leaf = (cv) => { leaf?.remove(); leaf = null; if (cv) { leaf = el('div', { class: 'rc-leaf' }, cv); root.append(leaf); } };
  H.reset = () => { H.clear(); feed.textContent = ''; H.err(0); H.key('idle'); H.black(0); H.leaf(null); };
  H.at = (y) => { const px = parseFloat(getComputedStyle(say).fontSize) || 48; root.style.setProperty('--say', (y * root.clientHeight - px * 0.5 - 16).toFixed(0) + 'px'); };      // y：名单露出来的最上边
  H.root = root;
  return H;
}

// ------------------------------------------------------------------ 红笔的笔画：一条会长出来的细带子。点是 [右, 近, 粗]，单位米，相对这一行的勾位
const TICK = [[-0.012, -0.004, 0.6], [-0.007, 0.004, 0.9], [-0.001, 0.0125, 1.25], [0.004, 0.006, 1.0], [0.012, -0.007, 0.8], [0.022, -0.019, 0.55], [0.029, -0.026, 0.2]];
const CROSS = [[[-0.016, -0.014, 0.7], [0, 0.0005, 1.2], [0.017, 0.015, 0.5]], [[0.016, -0.015, 0.8], [0, 0, 1.2], [-0.017, 0.015, 0.4]]];
function curve(pts, n = 26, seed = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], 0, p[1]))), out = [];
  for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPoint(u), f = u * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(f)), w = lerp(pts[a][2], pts[a + 1][2], f - a); out.push([p.x + Math.sin(i * 1.7 + seed) * 0.0002, p.z + Math.cos(i * 1.3 + seed * 2) * 0.0002, w * 0.00165 * (0.92 + 0.08 * Math.sin(i * 2.9 + seed))]); }
  return out;
}
function strip(pts, mat) {
  const pos = [], idx = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; pos.push(p[0] - dz / l * p[2], 0, p[1] + dx / l * p[2], p[0] + dz / l * p[2], 0, p[1] - dx / l * p[2]); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat); m.userData.grow = (k) => geo.setDrawRange(0, Math.ceil(clamp(k, 0, 1) * (pts.length - 1)) * 6); m.userData.grow(0); return m;
}

// ------------------------------------------------------------------ 名单那张纸
const ruler = document.createElement('canvas').getContext('2d');
// 一个名字写出来多大、每个字左右边在哪儿（米，从 Z.nx 算起）。笔尖跟着念到的字走，红圈圈对地方，都靠它
function spans(name, chars) {
  let px = Z.fs * PX; ruler.font = `700 ${px}px ${FONT}`; const w = ruler.measureText(name).width, max = Z.nw * PX; if (w > max) { px *= max / w; ruler.font = `700 ${px}px ${FONT}`; }
  const x = [0]; let s = ''; for (const c of chars(name)) { s += c; x.push(ruler.measureText(s).width / PX); }
  return { px, x };
}
function paintPage(c, W, H, page, no, seed, chars) {
  const u = PX; let s = seed * 9301 + no * 49297; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  c.fillStyle = '#e6decb'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '90,70,40' : '255,252,240'},${0.02 + rnd() * 0.05})`; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 5, 1 + rnd() * 1.4); }
  for (const x of [0.014, Z.pw - 0.014]) { c.strokeStyle = 'rgba(120,60,50,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x * u, 0); c.lineTo(x * u, H); c.stroke(); }
  const ink = 'rgba(30,30,40,.93)', cn = '一二三'[no - 1];
  c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `700 ${0.040 * u}px ${FONT}`; const t = '点名册'; [...t].forEach((x, i) => c.fillText(x, W / 2 + (i - 1) * 0.066 * u, 0.036 * u));
  c.font = `700 ${0.026 * u}px ${FONT}`; c.fillStyle = 'rgba(30,30,40,.82)'; c.fillText(`第 ${cn} 页`, W / 2, 0.077 * u);
  c.strokeStyle = 'rgba(40,40,50,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0.02 * u, (Z.head - 0.004) * u); c.lineTo((Z.pw - 0.02) * u, (Z.head - 0.004) * u); c.stroke();
  page.forEach((row, i) => {
    const y = (Z.head + (i + 0.5) * Z.pitch) * u; c.strokeStyle = 'rgba(60,60,72,.34)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0.02 * u, y + Z.pitch / 2 * u); c.lineTo((Z.pw - 0.02) * u, y + Z.pitch / 2 * u); c.stroke();
    c.textAlign = 'left'; c.fillStyle = ink; c.font = `700 ${spans(row.name, chars).px}px ${FONT}`;
    c.save(); c.translate((Z.pw / 2 + Z.nx) * u, y); c.fillText(row.name, 0, 1); c.globalAlpha = 0.25; c.fillText(row.name, 0.8, 1.6); c.restore();
  });
}

// ------------------------------------------------------------------ 搭桌子
async function desk(W, X) {
  const { scene } = W, room = buildRoom(CFG.desk); scene.add(room); X.room = room;
  room.userData.setLighting?.('stream'); room.userData.setCocoaSteam?.(false);
  const bb = new THREE.Box3(), mid = V(0, 0, 0), size = V(0, 0, 0);          // 名单底下那一片的键盘、鼠标、杯垫、计时器都收走
  for (const o of room.userData.deskShakeGroup.children) { bb.setFromObject(o); bb.getCenter(mid); bb.getSize(size); if (Math.abs(mid.x) < 0.42 && mid.z > 0.13 && size.x < 0.5 && size.y < 0.12) o.visible = false; else o.traverse((q) => { if (q.isMesh) q.receiveShadow = true; }); }
  X.sheet = new THREE.Group(); X.sheet.position.set(-Z.pw / 2, TOP, 0); scene.add(X.sheet);
  // 纸从硬壳底下出来，到桌子靠她那边的边沿就搭下去，看不见了
  const planes = [new THREE.Plane(V(0, 0, 1), -REAR)]; W.renderer.localClippingEnabled = true;
  X.paperMat = W.mat({ roughness: 0.92 }); X.paperMat.clippingPlanes = planes; X.red = new THREE.MeshStandardMaterial({ color: 0xc01a0c, emissive: 0x7a0d04, roughness: 0.6, side: THREE.DoubleSide, clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); W.disposers.push(() => X.red.dispose());
  // 点名册：底下一块板，近处压着硬壳
  const cloth = W.canvasTex(1024, 700, (c, w, h) => {
    c.fillStyle = '#20342f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '150,190,170'},${Math.random() * 0.07})`; c.fillRect(Math.random() * w, Math.random() * h, Math.random() < 0.5 ? 6 : 1.5, Math.random() < 0.5 ? 1.5 : 6); }
    c.strokeStyle = 'rgba(196,178,120,.34)'; c.lineWidth = 5; c.strokeRect(34, 34, w - 68, h - 68); c.lineWidth = 1.5; c.strokeRect(46, 46, w - 92, h - 92);
    const g = c.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, 'rgba(210,230,220,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, 14);
  });
  const cm = W.mat({ map: cloth, roughness: 0.86 }), side = W.mat({ color: 0x16231f, roughness: 0.9 }), edge = ROW + Z.pitch / 2 + 0.0035;
  const board = new THREE.Mesh(new THREE.BoxGeometry(Z.bw, 0.006, 0.36), [side, side, cm, side, side, side]); board.position.set(0, 1.0125, edge + 0.18); board.castShadow = board.receiveShadow = true; scene.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(Z.bw, 0.004, 0.80 - REAR + 0.022), side); back.position.set(0, 1.002, (0.80 + REAR - 0.022) / 2); back.receiveShadow = true; scene.add(back);
  X.board = board; X.back = back;
  // 翻页的那一张
  const lg = new THREE.PlaneGeometry(Z.pw, 0.33, 1, 12); lg.rotateX(-Math.PI / 2); lg.translate(0, 0, 0.165); X.leafPos = lg.attributes.position.array.slice();
  X.leaf = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0xddd4c0, roughness: 0.95, side: THREE.DoubleSide })); X.leaf.visible = false; X.leaf.position.set(0, TOP + 0.002, 0.10); X.leaf.castShadow = true; scene.add(X.leaf);
  // 灯：桌上那盏照着名单，投下她的手影；屋里只剩一点冷光
  const L = X.L = { hemi: new THREE.HemisphereLight(0x7484a0, 0x16181e, 1), lamp: new THREE.SpotLight(0xffe2b8, 1, 3, 0.86, 0.75, 1.5), fill: new THREE.DirectionalLight(0xffe6d6, 1), rim: new THREE.DirectionalLight(0x819ad0, 1), mon: new THREE.PointLight(0x93b2ff, 1, 3, 1.2), under: new THREE.SpotLight(0xdfe8ec, 0, 1.6, 0.9, 0.8, 0.8) };
  L.lamp.position.set(0.30, 1.47, 0.25); L.lamp.target.position.set(0.0, 1, 0.42); L.lamp.castShadow = true; L.lamp.shadow.mapSize.set(1024, 1024); L.lamp.shadow.camera.near = 0.05; L.lamp.shadow.camera.far = 1.4; L.lamp.shadow.bias = -0.002; L.lamp.shadow.normalBias = 0.01; L.lamp.shadow.radius = 3;
  L.fill.position.set(0.9, 2.3, 1.3); L.fill.target.position.set(0, 1.3, 0); L.rim.position.set(-1.6, 1.9, -1.3); L.rim.target.position.set(0, 1.3, 0); L.mon.position.set(0.54, 1.24, 0.06);
  for (const l of Object.values(L)) { scene.add(l); if (l.target) scene.add(l.target); }
}
const LIGHT = { hemi: 0.26, lamp: 1.12, fill: 0.2, rim: 0.6, mon: 0.36 };

// ------------------------------------------------------------------ 她
async function girl(W, X) {
  const rig = X.rig = await loadRig(MOMO_MODEL_URL, W.scene, CFG, makeRng(20261224)); X.pose = makePose();
  rig.vrm.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  for (const p of [rig.keyboard, rig.mug, rig.phone, rig.card, rig.page, rig.cup2]) if (p?.isObject3D) p.removeFromParent();      // 桌上只留名单和笔
  rig.deskMask.position.y -= 0.0015;      // 遮她用的那块和真桌面一样高，会闪
  // 她伸手去打勾，胸前那两绺头发就从袖子和胳膊里穿过去，被切成几截。这两绺比前后的时候往镜头这边让一点，整绺压在胳膊上面。只管遮挡，头发的样子不动
  X.over = { value: 1 }; const lock = new Set(rig._locks.L.filter((l) => l.front > 0).flatMap((l) => l.js.map((j) => j.bone)));
  rig.vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh || ![].concat(o.material).some((m) => /^Hair_/.test(m.name))) return;
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, a = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (lock.has(o.skeleton.bones[si.getComponent(i, k)])) a[i] += sw.getComponent(i, k);
    o.geometry.setAttribute('rcLock', new THREE.BufferAttribute(a, 1));
    for (const m of o.material.filter((x) => !x.isOutline)) {
      const was = m.onBeforeCompile, key = m.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.rcOver = X.over; sh.vertexShader = 'uniform float rcOver; attribute float rcLock;\n' + sh.vertexShader.replace(/}\s*$/, 'float rcZ = -gl_Position.w + 0.12 * rcOver * rcLock; gl_Position.z = (projectionMatrix[2][2] * rcZ + projectionMatrix[3][2]) / -rcZ * gl_Position.w; }'); };
      m.customProgramCacheKey = () => key.call(m) + ',rc'; m.needsUpdate = true;
    }
  });
  X.realTex = await new THREE.TextureLoader().loadAsync(WW.games.asset('img/eye/iris_real.png')); X.realTex.flipY = false; X.realTex.colorSpace = THREE.SRGBColorSpace;
  W.disposers.push(() => rig.vrm.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); } }));
}

// ------------------------------------------------------------------ 那张脸
// 输一次换一种，轮完一圈才重来，也不会连着两次一样。d 镜头离多远（从哪儿推到哪儿）；up 镜头比眼睛高多少；roll 镜头歪多少；
// from / to 脸在画面里从哪儿滑到哪儿（半个屏幕算 1）；one 只对着一只眼睛；tall 竖屏再退多少倍；follow 头跟着眼睛转多少；before 出声以前先演几秒；head 头的姿势；eyes 见 X.eyes
const FACES = {
  win: { d: [0.215, 0.18], up: 0.034, roll: 0.09, lean: 0.52, head: [0.1, 0, 0.10], mouth: 0.1, eyes: 'run', shake: 1.3, vig: 0.1 },
  // 扑过来，没有黑眼珠
  white: { d: [0.27, 0.215], up: 0.03, roll: -0.05, lean: 0.46, head: [0.1, 0, -0.05], mouth: 0.08, eyes: 'white', shake: 1 },
  // 从左边横着探进来
  side: { d: [0.23, 0.195], up: 0.0, roll: 1.12, from: [-1.05, 0.1], to: [-0.30, 0.02], lean: 0.44, head: [0.04, 0, 0.12], mouth: 0.16, eyes: 'needle', shake: 0.8, pan: -0.7 },
  // 灯闪三下，一下比一下近
  flash: { d: [0.165, 0.15], up: 0.012, roll: 0.03, to: [0, -0.10], lean: 0.5, head: [0.05, 0, 0], mouth: 0.05, eyes: 'run', shake: 1.5, tall: 1.55, before: 1.36 },
  // 整只眼睛贴在屏幕上
  eye: { d: [0.12, 0.098], up: 0, roll: -0.16, one: true, lean: 0.46, head: [0.1, 0, 0], mouth: 0, eyes: 'needle', shake: 1.1, before: 0.5 },
  // 名单糊到脸上，再揭开
  leaf: { d: [0.23, 0.20], up: 0.085, roll: 0.14, to: [0.02, 0.06], lean: 0.50, head: [0.30, 0, 0.10], follow: 0.3, mouth: 0.12, eyes: 'needle', shake: 1, tall: 1.4, before: 0.62 },
};
let bag = [], lastFace = '';
function nextFace() {
  if (!bag.length) { bag = ['white', 'side', 'flash', 'eye', 'leaf'].sort(() => Math.random() - 0.5); if (bag[0] === lastFace) bag.push(bag.shift()); }
  return (lastFace = bag.shift());
}

function wire(X, { g, W, S, H, T }) {
  const { scene, camera } = W, rig = X.rig, P = X.pose, L = X.L;
  let run = null, bot = null, clock = 0, due = [], done = null, retryRes = null;
  const at = (d, fn) => due.push({ at: clock + d, fn });
  // 桌面上的状态。笔尖想去哪、她看哪、离多近、灯多亮，全在这里；每帧追过去
  const M = {};
  const calm0 = () => Object.assign(M, { tap: 0, path: null, scroll: 0, scrollTo: 0, scrollK: 1, scrollD: 0.3, look: 'row', near: 0, rush: 0, dim: 1, off: 0, lampK: 1, flick: 0, mouth: 0, talk: 0, shake: 0, kick: 0, still: 0, face: null, drag: 0, round: 0, away: false, host: 0, flip: -1, nib: null, focus: 0, focusTo: 0, lean: 0 });
  calm0(); X.M = M;
  const strokes = [], growing = [];
  X.view = { fov: 50, y: 1.62, z: 0.84, ly: 1.1, lz: 0.2, low: 0, bow: 0.4 };

  // ---- 名单
  const texs = [], sheets = [];
  X.makePages = (pages) => {
    for (const s of sheets.splice(0)) { X.sheet.remove(s); s.geometry.dispose(); }
    pages.map((p, i) => (i === 2 ? [...p, { name: run.name }] : p)).forEach((page, i) => {      // 第三页最后多一行：替他到的那一次
      const len = Z.head + Math.max(page.length, 1) * Z.pitch + 0.62, h = Math.ceil((Z.head + page.length * Z.pitch + 0.02) * PX);
      texs[i]?.dispose(); W.textures.delete(texs[i]); texs[i] = W.canvasTex(1024, h, (c, w, hh) => paintPage(c, w, hh, page, i + 1, run.seed % 97, T.chars));
      const geo = new THREE.PlaneGeometry(Z.pw, len); geo.rotateX(-Math.PI / 2); geo.translate(Z.pw / 2, 0, len / 2);
      const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (1 - uv.getY(k)) * len / (h / PX)); texs[i].wrapT = THREE.ClampToEdgeWrapping;
      const m = new THREE.Mesh(geo, X.paperMat.clone()); m.material.map = texs[i]; m.material.clippingPlanes = X.paperMat.clippingPlanes; m.receiveShadow = true; m.visible = i === 0; X.sheet.add(m); sheets.push(m);
    });
  };
  X.showPage = (r) => { sheets.forEach((s, i) => { s.visible = i === r; }); for (const s of strokes.splice(0)) { X.sheet.remove(s); s.geometry.dispose(); } growing.length = 0; };
  X.warmPages = () => { for (const t of texs) W.renderer.initTexture(t); };
  const rowZ = (i) => Z.head + (i + 0.5) * Z.pitch;
  const scrollFor = (i) => ROW - rowZ(i);
  const scrollTo = (z, d) => { M.scrollA = M.scroll; M.scrollTo = z; M.scrollD = d; M.scrollK = 0; };
  // 一笔：x 从哪儿起；t 秒以后开始写，写 d 秒；hand 表示是她手里那支笔写的
  function stroke(row, pts, x, t, d, hand) {
    const m = strip(curve(pts, pts === TICK ? 26 : 20, row.i), X.red); m.position.set(Z.pw / 2 + x, 0.0008, rowZ(row.i)); m.receiveShadow = true; X.sheet.add(m); strokes.push(m); growing.push({ m, t: clock + t, d });
    if (hand) (M.path = M.path || []).push({ at: clock + t, d, pts, x, z: () => X.sheet.position.z + rowZ(row.i) });
  }
  const cross = (row, t) => { CROSS.forEach((c, i) => stroke(row, c, Z.tx, t + i * 0.17, 0.11, true)); S.play('cross', { gain: 1, pan: 0.12, delay: t }); };
  // 把跟玩家的名字不一样的那几个字圈出来。一圈半，收笔压过起笔
  const ring = (row, ix, t) => {
    const s = spans(row.name, T.chars).x, a = s[ix[0]], b = s[ix[ix.length - 1] + 1], rx = (b - a) / 2 + 0.007, rz = Z.pitch * 0.46, pts = [];
    for (let i = 0; i <= 14; i++) { const q = -2.2 + i / 14 * 6.9, k = 1 + 0.05 * Math.sin(i * 1.1); pts.push([Math.cos(q) * rx * k, Math.sin(q) * rz * k, 0.55 + 0.45 * Math.sin(i / 14 * Math.PI)]); }
    stroke(row, pts, Z.nx + (a + b) / 2, t, 0.3, true); S.play('mark', { gain: -2, pan: -0.12, delay: t });
  };

  // ---- 一件一件事怎么演
  const E = {
    open(d) {
      M.away = true; S.bed('hall', -13, 1.4);
      if (d.again) { S.play('flip', { n: 0, gain: 1 }); return; }
      // 她怎么开的口：看着他说；写着写着抬头说；灯一亮，她已经在看着他了
      const t = [0.35, 0.95, 0.85][d.how], s = '点个名吧，看看谁还在。';
      if (d.how === 1) { M.away = false; for (let i = 0; i < 3; i++) at(0.12 + i * 0.22, () => { M.tap = 1; S.play('tap', { gain: -5, pan: -0.12 }); }); at(0.78, () => { M.look = 'you'; M.away = true; }); } else M.look = 'you';
      if (d.how === 2) { M.off = 1; M.near = 0.7; at(0.62, () => { M.off = 0; S.play('lamp', { gain: 1 }); }); at(2.2, () => { M.near = 0; }); }
      at(t, () => { const two = H.fit(s, true); for (const [i, c] of [...s].entries()) at(i * 0.062, () => { if (run.st !== 'open') return; H.say(c); if (two && c === '，') H.nl(); }); M.talk = 1.5; });
      at(2.85, () => { H.hush(); M.look = 'row'; });
    },
    page(r) {
      M.round = r; M.away = true; M.look = 'row'; M.nib = null; H.hush(); H.key('idle');
      if (r) { S.play('flip', { n: r, gain: 1 }); M.flip = 0; at(0.24, () => { X.showPage(r); M.scroll = M.scrollTo = scrollFor(-1.9); }); S.bed('hall', r === 1 ? -21 : null, 2.5); M.dim = r === 1 ? 0.86 : 0.74; if (r === 2) S.bed('air', -13, 3); } else { X.showPage(0); M.scroll = M.scrollTo = scrollFor(-1.9); }
      at(r ? 0.85 : 0.5, () => { M.away = false; });
    },
    row(d) { H.clear(); H.fit(d.name); H.key('idle'); M.path = null; M.nib = null; M.away = false; M.still = 0; X.ink = spans(d.name, T.chars).x; scrollTo(scrollFor(d.i), run.K.move[d.r] * (d.trick === 'quick' ? 0.7 : 0.95)); S.play('row', { gain: -3, rate: 0.94 + Math.random() * 0.14 + d.r * 0.06 }); M.look = 'row'; M.drag = 1; if (d.r === 2) S.play('heart', { gain: -19 + Math.min(9, d.i * 0.6), wet: 0.1 }); },
    stare() { M.look = 'you'; },
    // 笔尖跟着念到的字走。她停下来的时候，笔就停在还没念的那个字前面
    read({ row, i }) {
      if (i === 0) { if (M.look !== 'you') M.look = 'row'; if (/^(read|final)$/.test(run.st)) H.key(''); }
      H.say(row.units[i]); const n = T.chars(row.units.slice(0, i + 1).join('')).length; M.nib = X.ink[Math.min(n, X.ink.length - 1)]; M.tap = 1; M.mouth = 1;
      S.play('tap', { gain: -2 - (i ? 1.5 : 0), rate: 0.96 + i * 0.03 + row.r * 0.03, pan: -0.12 });
    },
    stuck() { M.look = 'you'; },
    called(d) { M.look = 'you'; if (d.kind === 'dead') S.bed('hall', d.r ? null : -30, 0.5); },
    hear() { H.down('ok'); },
    da({ row, who }) { H.da(who === 'me' ? row.name : who, who === 'me'); if (who === 'me') { H.down('ok'); S.play('da', { gain: 1 }); M.kick = 1; WW.games.audio.vibrate?.(14); } else S.play('tap', { gain: -9, rate: 0.7, pan: -0.5 }); M.look = 'row'; M.nib = null; H.key('idle'); },
    // 她打的勾一挥就完。自己长出来的那个慢慢写，她的笔不在那儿，镜头凑过去看着它写完
    tick(d) {
      if (d.by === 'her') { stroke(d.row, TICK, Z.tx, 0.06, 0.16, true); S.play('mark', { gain: -5, pan: 0.12, delay: 0.05 }); return; }
      stroke(d.row, TICK, Z.tx, 0, 0.62, false); S.play('ghost', { gain: d.final ? 3 : 1, pan: 0.18, wet: 0.7 }); M.tickRow = d.row;
      if (d.final) { H.key('dead'); return; }
      M.focusTo = 1; at(1.05, () => { M.focusTo = 0; });
      if (d.how === 'watch') { M.look = 'tick'; M.flick = 1; S.play('lamp', { gain: -8, delay: 0.1 }); }
      if (d.how === 'dark') at(0.82, () => { M.off = 0; S.play('lamp', { gain: 0 }); });
    },
    blank() { H.hush(); H.key('idle'); M.nib = null; M.away = true; },
    still(row) { H.hush(); H.key('idle'); M.away = true; M.look = 'you'; M.still = 1; S.bed('air', -30, 0.3); S.bed('hall', null, 0.3); if (row.how === 'dark') at(0.45, () => { M.off = 1; S.play('lamp', { gain: -4 }); }); at(1.9, () => { M.still = 0; M.away = false; S.bed('air', M.round > 1 ? -13 : -17, 1); }); },
    host() { M.host = 1; M.look = 'row'; M.still = 1; S.bed('air', -34, 0.5); S.bed('hall', null, 0.4); },
    skip() { M.host = 0; M.still = 0; M.look = 'row'; S.play('row', { gain: -1 }); S.bed('air', M.round > 1 ? -13 : -17, 0.6); },
    // 没在念名字，按不动。她要是正停在「在吗」上，就抬眼看他一下
    dull() { H.down('dull'); S.play('dead', { gain: -10 }); if (M.host) M.look = 'you'; },
    // 灯灭了。再亮的那一帧，她已经凑到名单上头来了
    dark() {
      H.hush(); H.key('idle'); H.show(false); M.away = true; M.still = 1; M.off = 1; S.play('lamp', { gain: 2 }); S.bed('air', null, 0.05); S.bed('hall', null, 0.05);
      at(0.3, () => { M.look = 'you'; M.rush = 1; X.eyes('glare'); }); at(0.85, () => { M.off = 0; M.flick = 1; M.shake = 0.7; S.play('hit', { gain: -7, rate: 1.22, wet: 0.3 }); WW.games.audio.vibrate?.(60); });
      at(1.55, () => { M.off = 1; S.play('lamp', { gain: -2 }); M.rush = 0; X.eyes(run.err > 1 ? 'weep' : 'calm'); }); at(1.75, () => { H.show(true); M.off = 0; M.still = 0; M.look = 'row'; M.away = false; S.bed('air', M.round > 1 ? -13 : -17, 1.2); });
    },
    // 她不看名单，也不看他，看着他身后
    behind() {
      H.hush(); H.key('idle'); M.away = true; M.still = 1; M.look = 'you'; S.bed('hall', null, 0.4); S.bed('air', -28, 0.4);
      at(0.4, () => { M.look = 'behind'; }); at(0.75, () => S.play('shift', { gain: 3, pan: 0.85, wet: 1.6 })); at(1.5, () => { M.look = 'you'; }); at(1.95, () => { M.still = 0; M.away = false; M.look = 'row'; S.bed('air', M.round > 1 ? -13 : -17, 1); });
    },
    // 错了。先把这个名字补全，不一样的字标红；她一直看着他，手自己在名单上圈出来，再打叉
    err({ kind, n, row, said, odd }) {
      const last = n >= T.MAXERR, late = kind === 'late', rest = row.units.slice(said), t0 = rest.length ? 0.16 : 0.04, full = t0 + Math.max(0, rest.length - 1) * 0.09;
      if (!late) H.down('bad'); H.err(n); H.key('idle'); M.host = 0; M.path = null; M.look = 'you'; M.still = 1; M.nib = null; WW.games.audio.vibrate?.([40, 50, 60]);
      rest.forEach((u, i) => at(t0 + i * 0.09, () => { H.say(u); M.mouth = 1; S.play('tap', { gain: 1, rate: 0.72, pan: -0.12 }); }));
      at(full + 0.01, () => { if (late) H.late(); else H.odd(odd.length ? odd : T.chars(row.name).map((c, i) => i)); });
      if (last) { S.cut(); return; }
      S.play('err', { gain: n === 1 ? -4 : -1 }); M.shake = 0.5 + n * 0.25; M.dim *= 0.86; M.flick = 1;
      if (late) { const w = X.ink[X.ink.length - 1]; stroke(row, [[-w / 2 - 0.008, 0.003, 0.7], [0, -0.001, 1.15], [w / 2 + 0.008, 0.001, 0.5]], Z.nx + w / 2, 0.22, 0.2, true); S.play('mark', { gain: -2, pan: -0.12, delay: 0.22 }); } else if (odd.length) ring(row, odd, full + 0.22);
      cross(row, late ? 0.62 : full + 0.72);
      at(0.5, () => { M.near = n; if (n === 2) S.play('breath', { gain: 2, wet: 0.2 }); });
      if (n === 2) at(0.3, () => X.eyes('weep'));
      at(n === 1 ? 1.8 : 1.98, () => { H.hush(); M.still = 0; M.look = 'row'; M.near = n * 0.55; });
    },
    lose() { lost(); },
    dead() { S.play('dead'); WW.games.audio.vibrate?.(8); },
    hush() { S.cut(); H.hush(); M.away = true; M.still = 1; M.look = 'tick'; M.tickRow = run.row; X.eyes('run'); },
    raise() { H.alone(); M.look = 'rise'; S.play('creak', { gain: -8, wet: 0.3 }); M.near = 1.1; },
    ask() { H.ask('那你是谁'); M.talk = 0.75; S.bed('air', -26, 0.02); },
    dare() { H.key('live'); beat(0); },
    hit() { won(); },
  };
  const beat = (i) => { if (run?.st !== 'ask') return; S.play('heart', { gain: -5 + i * 1.6, wet: 0.2 }); at(Math.max(0.42, 0.86 - i * 0.1), () => beat(i + 1)); };

  // ---- 她的眼睛。calm 平常 | glare 眼眶红了，黑眼珠缩成一点 | weep 掉了一滴 | run 血流到下巴 | needle 黑眼珠缩成一点 | white 没有黑眼珠
  X.eyes = (k) => {
    if (X.eyeNow === k) return; X.eyeNow = k; const blood = { calm: 0, glare: 1, weep: 2, run: 3, needle: 3, white: 3 }[k];
    rig.setIrisWarp(null); rig.setRealEyes(blood ? X.realTex : null, blood); rig.unc.noBlink = blood > 0;
    if (k === 'white') rig.setIrisWarp(0.02, 0, 1, 'cut', 1); else if (k === 'needle' || k === 'glare') rig.setIrisWarp(0.36, 0, 0.3, 'cut', 0.6); else if (blood) rig.setIrisWarp(0.62, 0, 0.32, 'cut', 0.5);
  };
  // 画面和巨响在同一帧：先把姿势定死、镜头钉好，再放声
  function strike(name, sound, o) {
    const f = FACES[name]; X.eyes(f.eyes); M.off = 0; M.face = f; M.faceT = 0; M.shake = f.shake; H.leaf(null); H.black(0);
    for (let i = 0; i < 3; i++) { fill(0); rig.snapAll(P); place(0); }      // 眼睛要正对着镜头，先钉头再钉镜头，来回几遍
    rig.resetPhysics(); if (sound) S.play(sound, Object.assign({ wet: 0.5, pan: f.pan || 0 }, o));
  }
  // 收场以后：灯还亮着，椅子空了，名单摊在那儿
  function gone(dim) { M.face = null; M.near = M.rush = 0; M.look = 'row'; M.still = 0; M.lean = 0; M.path = null; M.dim = dim; M.lampK = dim; M.gone = true; }
  const finish = () => { const d = done; done = null; d && d(Object.assign({}, run.result, { presses: run.presses })); };
  function lost() {
    H.clear(); S.cut(); H.cut(); due = []; growing.length = 0;
    const k = X.faceNext || nextFace(), f = FACES[k], t = f.before || 0;
    if (k === 'flash') {
      const blink = (d, on, off) => { at(d, () => { on(); M.off = 0; H.black(0); S.play('lamp', { gain: 3 }); }); at(d + 0.13, () => { off?.(); H.black(1); }); };
      H.black(1); blink(0.42, () => { X.eyes('run'); M.look = 'you'; M.near = 2; for (let i = 0; i < 2; i++) { fill(0); rig.snapAll(P); place(0); } });
      blink(0.94, () => { M.face = { ...f, d: [0.40, 0.40], up: 0.05, to: [0, -0.12], roll: -0.12, shake: 0 }; M.faceT = 1; for (let i = 0; i < 3; i++) { fill(0); rig.snapAll(P); place(0); } });
    } else if (k === 'eye') H.black(1);
    else if (k === 'leaf') { S.play('flip', { n: 2, gain: 5, rate: 0.86 }); const cv = document.createElement('canvas'), src = texs[M.round].image; cv.width = 1024; cv.height = Math.min(src.height, 1500); cv.getContext('2d').drawImage(src, 0, Math.max(0, Math.min(src.height - cv.height, rowZ(run.row.i) * PX - cv.height * 0.6)), 1024, cv.height, 0, 0, 1024, cv.height); H.leaf(cv); }
    const hit = () => { strike(k, 'lose', { gain: 2, rate: { side: 1.06, eye: 0.92, leaf: 0.97 }[k] || 1 }); WW.games.audio.vibrate?.([140]); };
    if (t) at(t, hit); else hit();
    at(t + 1.0, () => { H.black(1); });
    at(t + 1.62, () => { gone(0.62); X.eyes('calm'); H.black(0); H.show(true); H.key('idle'); H.fit(''); H.lost(); S.bed('air', -20, 1); });
    at(t + 1.9, finish);
  }
  // 赢了：她扑上来，黑掉。再亮的时候椅子是空的，身后有动静，然后全黑。不出字
  function won() {
    H.clear(); S.cut(); H.cut(); due = []; growing.length = 0;
    strike('win', 'hit', { gain: 3 }); WW.games.audio.vibrate?.([220, 40, 160]);
    at(1.45, () => { H.black(1); });
    at(2.5, () => { gone(0.5); X.eyes('calm'); H.black(0); });
    at(3.7, () => S.play('creak', { gain: 4, pan: -0.9, wet: 1.4, rate: 0.8 }));
    at(4.5, () => { M.off = 1; S.play('lamp', { gain: 2 }); H.black(1); });
    at(5.3, finish);
  }

  // ---- 姿势。目标位置写给 rig，弹簧它自己管
  const eye = V(0, 1.5, 0.8), tmp = V(), gz = V(0, 1, 0.4);
  function fill() {
    const R = P.R, Lh = P.L; Object.assign(P.hl, { body: 0.22, head: 0.14, hand: 0.05, finger: 0.05, sh: 0.18, expr: 0.2, pole: 0.2, gazeHead: 0.11 });
    for (const k in P.expr) P.expr[k] = 0; P.lid = 0.06; P.eyesWide = false; P.eyeSoft = 0; P.fixate = 'auto'; P.breath = 1; P.noise = 1; P.still = M.still; P.blink = M.still < 0.5; P.penHeld = 1; P.headFollow = 0.8;
    const n = M.near, q = M.rush, v = X.view; P.hip.set(0, 0.05 * q + v.low, 0.012 * n + 0.12 * q); P.lean.set(v.bow + 0.05 * n + 0.06 * q, 0, 0); P.head.set(0, 0, 0); P.shL.set(0, 0); P.shR.set(0, 0); if (q) { P.hl.body = 0.05; P.hl.head = 0.05; P.hl.gazeHead = 0.05; }
    camera.getWorldPosition(eye);
    // 右手：笔
    let h = 0.004, x = Z.rest, z = ROW + 0.003, hl = 0.045;
    if (M.host) { x = Z.nx - 0.012; h = 0.026 + 0.0012 * Math.sin(clock * 21) * clamp(M.hostT, 0, 1); hl = 0.09; }
    else if (M.away) { x = Z.rest - 0.049; h = 0.05; z = ROW - 0.1; hl = 0.09; }
    else { h += 0.017 * (1 - M.tapK) + 0.002; if (M.nib != null) { x = Z.nx + M.nib + 0.004; z = ROW + Z.pitch * 0.36; h -= 0.009 * (1 - M.tapK); hl = 0.03; } }
    if (M.path) {
      const legs = M.path, q = legs.find((l) => clock < l.at + l.d) || legs[legs.length - 1]; const c = q.c || (q.c = curve(q.pts, 24)), k = clamp((clock - q.at) / q.d, 0, 1), i = k * 24, a = c[Math.floor(i)], b = c[Math.min(24, Math.floor(i) + 1)], f = i % 1, e = legs[legs.length - 1];
      if (clock < e.at + e.d + 0.05) { x = q.x + lerp(a[0], b[0], f); z = q.z() + lerp(a[1], b[1], f); h = k > 0 && k < 1 ? 0.001 : 0.009; hl = 0.018; } else M.path = null;
    }
    R.pos.set(x, TOP + h, z); R.eff = 'pen'; R.a1 = 'pen'; R.d1.set(0.30, -0.74, 0.50); R.a2 = 'p'; R.d2.set(0.62, -0.72, -0.1); R.pole.set(-0.6, -0.55, -0.5); R.grip = 'pen'; R.hl = hl;
    // 左手：按着纸边往里抽
    const dz = M.drag > 0 ? -0.05 * Math.sin(Math.PI * clamp(1 - M.drag, 0, 1)) : 0;
    Lh.pos.set(Z.lx, TOP + 0.021 + (M.flip >= 0 ? 0.1 * Math.sin(Math.PI * M.flip) : 0), 0.285 + dz - (M.flip >= 0 ? 0.12 * Math.sin(Math.PI * M.flip) : 0)); Lh.eff = 'palm'; Lh.a1 = 'f'; Lh.d1.set(-0.42, -0.1, 1); Lh.a2 = 'p'; Lh.d2.set(-0.1, -1, -0.06); Lh.pole.set(0.72, -0.6, -0.3); Lh.grip = 'rest'; Lh.hl = 0.05;
    // 她看哪儿
    if (M.look === 'you') { gz.copy(eye); P.headFollow = M.round > 1 && !M.still ? 0.8 : 1; P.fixate = 'lock'; } else if (M.look === 'rise') { gz.copy(eye); P.headFollow = 1; P.hl.gazeHead = 0.52; P.hl.head = 0.4; P.fixate = 'lock'; P.eyesWide = true; }
    else if (M.look === 'behind') { gz.set(eye.x + 0.62, eye.y + 0.16, eye.z + 0.7); P.headFollow = 0.55; P.fixate = 'lock'; P.eyesWide = true; }
    else if (M.look === 'tick') { gz.set(Z.tx, TOP, X.sheet.position.z + rowZ(M.tickRow.i)); P.fixate = 'lock'; } else gz.set(Z.nx + 0.12, TOP, ROW);
    P.gaze.copy(gz); P.mouth = M.mouth * 0.42 + (M.talk > 0 ? 0.24 + 0.2 * Math.sin(clock * 19) : 0);
    if (n > 0.4 || q || M.look === 'rise') { P.eyesWide = true; P.lid = -0.1; P.expr.surprised = 0.12; }
    const f = M.face; if (!f) return;
    // 扑上来：两只手拍在桌上，脸贴到镜头跟前。嘴微微张着，不咧
    P.hip.set(0, 0.06, 0.16); P.lean.set(f.lean, 0, 0); P.head.set(...f.head); P.gaze.copy(eye); if (f.one) P.gaze.sub(rig.eyeWorld('left', V()).sub(rig.eyeWorld('right', V())).multiplyScalar(0.5)); P.headFollow = f.follow ?? 1; P.fixate = 'lock'; P.still = 1; P.blink = false; P.lid = -0.2; P.eyesWide = true; P.mouth = f.mouth; P.expr.surprised = 0.3; P.breath = 0;
    for (const [q, s] of [[R, -1], [Lh, 1]]) { q.pos.set(0.25 * s, 1.03, 0.5); q.eff = 'palm'; q.a1 = 'f'; q.d1.set(-0.15 * s, -0.05, 1); q.a2 = 'p'; q.d2.set(0, -1, 0); q.grip = 'flat'; q.pole.set(0.8 * s, -0.4, -0.4); q.hl = 0; } P.penHeld = 0;
  }
  // ---- 镜头
  const lk = V(), hq = new THREE.Quaternion();
  function place(dt) {
    const v = X.view, tall = W.size.aspect < 0.8, f = M.face;
    if (f) {
      const e1 = rig.eyeWorld('left', V()), mid = f.one ? e1 : e1.add(rig.eyeWorld('right', V())).multiplyScalar(0.5), fw = tmp.set(0, 0, 1).applyQuaternion(rig.nb('head').getWorldQuaternion(hq));
      const push = 1 - Math.exp(-(M.faceT || 0) * 7), d = lerp(f.d[0], f.d[1], push) * (tall ? f.tall || 1.16 : 1); camera.position.copy(mid).addScaledVector(fw, d); camera.position.y += f.up; lk.copy(mid); if (!f.one) lk.y -= 0.026 * d / 0.2;
      const q = M.shake * 0.011; camera.position.x += (Math.random() - 0.5) * q; camera.position.y += (Math.random() - 0.5) * q; camera.lookAt(lk); camera.rotation.z += f.roll + (Math.random() - 0.5) * q * 2; camera.fov = tall ? 62 : 50; camera.updateProjectionMatrix();
      const to = f.to || [0, 0], a = f.from || to, k = 1 - Math.exp(-(M.faceT || 0) * 16); camera.projectionMatrix.elements[8] -= lerp(a[0], to[0], f.from ? 0.45 + 0.55 * k : 1); camera.projectionMatrix.elements[9] -= lerp(a[1], to[1], k); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    } else {
      const ease = (k, to, r) => { M[k] = lerp(M[k], to, dt ? 1 - Math.exp(-dt * r) : 0); return M[k]; };
      const c = ease('lean', M.look === 'rise' ? 1 : (M.look === 'you' || M.look === 'behind') && M.still ? 0.05 : 0, M.look === 'rise' ? 1.1 : 3.2), z = ease('focus', M.focusTo, M.focusTo ? 6 : 4) * 0.55, sway = M.still ? 0.3 : 1, sx = Math.sin(clock * 0.53) * 0.004 * sway, sy = Math.sin(clock * 0.41 + 1) * 0.003 * sway;
      camera.position.set(sx, lerp(v.y, tall ? 1.52 : 1.50, c) + sy - M.kick * 0.006, lerp(v.z, tall ? 0.80 : 0.74, c));
      lk.set(sx * 0.6, lerp(v.ly, tall ? 1.24 : 1.27, c) - M.kick * 0.004, lerp(v.lz, 0.12, c)); if (z > 0.001) lk.lerp(tmp.set(Z.tx * 0.75, 1.03, X.sheet.position.z + rowZ(M.tickRow.i) - 0.06), z);
      if (M.rush) { lk.lerp(rig.eyeWorld('left', V()).add(rig.eyeWorld('right', V())).multiplyScalar(0.5).setX(0), 0.72); camera.position.y -= 0.03; }
      const q = M.shake * 0.012; lk.x += (Math.random() - 0.5) * q; lk.y += (Math.random() - 0.5) * q; camera.lookAt(lk);
      camera.fov = lerp(v.fov, tall ? 56 : 44, c) * (1 - 0.3 * z) * (M.rush ? 0.62 : 1); camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  }
  // 念出来的名字正好在桌沿上面一点，不压着名单
  let laid = '';
  X.layout = () => {
    const a = W.size.aspect, k = `${W.size.w}x${W.size.h}`; if (laid === k) return; laid = k;
    Object.assign(X.view, Z === TALL ? { fov: clamp(2 * Math.atan(0.30 / a) * 57.3, 50, 78), y: 1.65, z: 0.83, ly: 1.13, lz: 0.265, low: -0.05, bow: 0.46 } : a < 0.8 ? { fov: clamp(2 * Math.atan(0.352 / a) * 57.3, 56, 78), y: 1.63, z: 0.83, ly: 1.02, lz: 0.30, low: -0.03, bow: 0.42 } : { fov: 60, y: 1.62, z: 0.86, ly: 1.11, lz: 0.225, low: -0.03, bow: 0.42 });
    const f = M.face; M.face = null; const keep = [M.lean, M.focus, M.kick, M.shake]; M.lean = M.focus = M.kick = M.shake = 0; place(0); [M.lean, M.focus, M.kick, M.shake] = keep; M.face = f;
    const y = tmp.set(0, TOP, REAR).project(camera).y; H.at((1 - y) / 2);
  };

  // ---- 每帧
  function frame(dt) {
    X.layout(); const go = (k, to, r) => { M[k] += (to - M[k]) * (1 - Math.exp(-dt * r)); };
    if (M.scrollK < 1) { M.scrollK = Math.min(1, M.scrollK + dt / M.scrollD); M.scroll = lerp(M.scrollA, M.scrollTo, 1 - Math.pow(1 - M.scrollK, 2.6)); }
    X.sheet.position.z = M.scroll; M.drag = Math.max(0, M.drag - dt / 0.3); M.tap = Math.max(0, M.tap - dt / 0.085); M.tapK = Math.sin(Math.PI * clamp(M.tap, 0, 1)); M.mouth = Math.max(0, M.mouth - dt / 0.13); M.talk = Math.max(0, M.talk - dt); M.hostT = M.host ? (M.hostT || 0) + dt : 0;
    go('shake', 0, M.face ? 2.6 : 7); go('kick', 0, 13); M.flick = Math.max(0, M.flick - dt * 1.5); M.faceT = M.face ? (M.faceT || 0) + dt : 0;
    if (M.flip >= 0) { M.flip += dt / 0.62; if (M.flip >= 1) M.flip = -1; }
    X.leaf.visible = M.flip >= 0; if (X.leaf.visible) { const p = X.leaf.geometry.attributes.position, a = Math.PI * ease(M.flip); for (let i = 0; i < p.count; i++) { const d = X.leafPos[i * 3 + 2], b = a * 0.94 + Math.sin(a) * (d / 0.33 - 0.5) * 0.9; p.setXYZ(i, X.leafPos[i * 3], Math.sin(b) * d, Math.cos(b) * d); } p.needsUpdate = true; X.leaf.geometry.computeVertexNormals(); X.leaf.position.z = lerp(0.2, 0.10, M.flip); }
    for (const q of growing.slice()) { const k = (clock - q.t) / q.d; if (k > 0) q.m.userData.grow(k); if (k >= 1) growing.splice(growing.indexOf(q), 1); }
    go('lampK', M.dim, 3); const f = M.face, on = M.off ? 0.035 : 1, fl = (M.flick > 0 ? 1 - 0.55 * (Math.sin(clock * 47) > 0.2 ? M.flick : 0) : 1) * on;
    L.lamp.intensity = LIGHT.lamp * M.lampK * fl * (f ? 0.1 : 1) * (M.gone ? 0.75 : 1); L.hemi.intensity = LIGHT.hemi * (0.55 + 0.45 * M.lampK) * (f ? 0.3 : 1) * on; L.fill.intensity = LIGHT.fill * Math.pow(M.lampK, 1.4) * fl * (f ? 0.35 : 1) * (M.look === 'rise' ? 0.6 : 1); L.rim.intensity = LIGHT.rim * (f ? 0.6 : 1) * on; L.mon.intensity = LIGHT.mon * (M.round > 1 ? 1.35 : 1) * (f ? 0.5 : 1) * on;
    L.under.intensity = f ? 0.2 : 0; if (f) { L.under.position.copy(camera.position).add(tmp.set(0.10, -0.10, 0.04)); L.under.target.position.copy(lk); }
    W.post.uVig.value = 0.5 + 0.1 * M.round + 0.12 * M.near + (f ? 0.1 : 0); W.post.uShake.value = f ? Math.max(0, 1 - M.faceT * 5) * 0.9 : 0; W.post.uNoise.value = 0.014 + (M.round > 1 ? 0.01 : 0) + (f ? 0.03 : 0); W.post.uGain.value = M.off ? 0.12 : 1;
    X.over.value = f ? 0 : 1;
    if (!M.gone) { fill(); rig.update(P, dt); } place(dt);
    if (M.gone !== X.wasGone) { X.wasGone = M.gone; rig.vrm.scene.visible = !M.gone; if (rig.pen) rig.pen.visible = !M.gone; }
    X.board.visible = X.back.visible = X.sheet.visible = !f;
  }
  X.press = () => {
    if (retryRes) { if (clock > retryRes.from) { const r = retryRes; retryRes = null; H.down('ok'); S.play('da'); r.res(true); } return; }
    if (!run || run.result || X.auto || !X.live) return;
    const r = run.press(); if (r === 'ok') H.down('ok'); else if (r === 'soon') H.down();
  };
  let lv = 0;
  W.onTick((dt) => {
    clock += dt; if ((lv += dt) > 0.5) { lv = 0; S.level(); }
    if (run && !run.result && X.live) { run.tick(dt); if (bot && !run.result && bot.due(run.t)) { X.auto = false; X.press(); X.auto = true; } }
    for (const q of due.filter((x) => x.at <= clock)) { if (due.includes(q)) { due.splice(due.indexOf(q), 1); q.fn(); } }
    frame(dt);
  });
  X.play = (o) => new Promise((res) => {
    due = []; calm0(); M.gone = false; H.reset(); X.eyes('calm');
    bot = o.bot && window.RollcallBot ? window.RollcallBot.bot(o.bot, makeRng(o.botSeed || 7)) : null; X.auto = !!bot;
    const on = (t, d) => { X.log?.push([+run.t.toFixed(3), t, d && (d.row || d).name]); E[t]?.(d); bot?.on(t, d); };
    run = T.core({ again: o.again, seed: o.seed, name: o.name, folk: o.folk, on }); X.run = run; bot?.bind(run);
    if (o.jump) run.jump(+o.jump);
    X.makePages(run.pages); X.warmPages(); X.showPage(0); M.scroll = M.scrollTo = scrollFor(-1.9); X.sheet.position.z = M.scroll;
    M.away = true; fill(); rig.snapAll(P); S.bed('air', -17, 0.6); H.show(true); X.live = true; done = res;
  });
  X.retry = () => new Promise((res) => { const q = { from: clock + 0.3, res }; retryRes = q; at(0.3, () => H.key('live')); at(20, () => { if (retryRes === q) { retryRes = null; res(false); } }); });
}

// 把着色器编好。画面是先画到一张离屏图上的，得照着那种目标编；有的显卡要真画一笔才肯编，就一帧画一种材质，
// 免得第一帧把页面卡住好几秒，开局卡上的按钮按不动
async function warm(W) {
  const { renderer: R, scene, camera } = W, rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType }), list = [], seen = new Set(), next = () => new Promise((r) => requestAnimationFrame(r));
  R.setRenderTarget(rt); await R.compileAsync(scene, camera);
  scene.traverse((o) => { if (o.isMesh) list.push([o, o.layers.mask]); }); const lights = list.map(([o]) => o.castShadow);
  for (const [o] of list) { o.layers.mask = 0; o.castShadow = false; }
  for (const [k, [o, m]] of list.entries()) {
    const fresh = [].concat(o.material).filter((x) => !seen.has(x)); if (!fresh.length) continue; for (const x of fresh) seen.add(x);
    const cull = o.frustumCulled; o.frustumCulled = false; o.layers.mask = m; o.castShadow = lights[k]; R.setRenderTarget(rt); R.render(scene, camera); o.layers.mask = 0; o.castShadow = false; o.frustumCulled = cull; await next();
  }
  for (const [k, [o, m]] of list.entries()) { o.layers.mask = m; o.castShadow = lights[k]; }
  R.setRenderTarget(null); rt.dispose();
}

// ------------------------------------------------------------------ 上场
export async function open(g, T, tapped) {
  const X = {}; measure(innerWidth / innerHeight < 0.8 ? TALL : WIDE);
  const S = sound(g), A = WW.audio, loaded = S.load();
  let hushed = false, up = null, opened = false;
  const begin = () => up || (up = (async () => { try { A?.cut?.('silence'); hushed = true; } catch (e) { /* 没有房间的声音 */ } await loaded; await S.start(); if (!g.alive) quiet(); })());
  const quiet = () => { S.end(); if (hushed) { hushed = false; try { A?.cut?.('restore'); } catch (e) { /* 没有房间的声音 */ } } };
  g.onEnd(quiet);
  // 桌子还没搭好就点了开始：黑着，先听见她来坐下、翻开册子。一次排好，编材质卡住也照样响
  tapped.then(begin).then(() => {
    if (opened || !S.ok) return;
    S.bed('hall', -20, 0.6);
    for (const [name, delay, gain] of [['lamp', 0.1, 0], ['creak', 1.9, 2], ['shift', 2.9, 2], ['lamp', 4.6, -2], ['flip', 6.2, 2], ['breath', 7.6, 2], ['lamp', 9.2, 0], ['tap', 10.8, 0], ['tap', 11.3, 0]]) S.play(name, { delay, gain });
  }).catch(() => null);
  const got = await mount(g, {
    title: '晚自习点名', minFps: 14, benchMs: 500,
    world: { hd: true, fog: 0.12, fogColor: 0x05060a, ambient: 0.12, ambientColor: 0x7488b0, hfov: 70, vfovMin: 30, vfovMax: 100 },
    async build(W) { await Promise.all([desk(W, X), girl(W, X), document.fonts?.ready]); W.camera.position.set(0, 1.62, 0.85); W.camera.lookAt(0, 1.07, 0.215); 
      await warm(W);
    },
  });
  if (!got) return null;
  const { world: W, P } = got; P.root.classList.add('wwg-rollcall');
  await loaded; const H = hud(g, T, () => X.press()); wire(X, { g, W, S, H, T });
  // 先把那双眼睛和扑上来那一下要用的材质编好，别等那一帧才卡
  for (const k of ['white', 'needle', 'glare', 'run', 'weep', 'calm']) { X.eyes(k); W.render(); await new Promise((r) => requestAnimationFrame(r)); }
  const gl = W.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));      // 等显卡真画完，不然黑幕一撤会先闪出流血的眼睛
  g.onPause(() => S.mute(true)); g.onResume(() => S.mute(false));
  const kd = (e) => { if (!X.live || e.ctrlKey || e.metaKey || e.altKey || !(e.code === 'Space' || e.key === ' ')) return; if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '') || e.target?.isContentEditable) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) X.press(); };
  window.addEventListener('keydown', kd, true);
  const shut = () => { window.removeEventListener('keydown', kd, true); quiet(); };
  g.onEnd(shut);
  if (g.opts.dbg !== undefined) window.__rc = { X, W, S, H, g };
  return {
    async play(o) { await begin(); if (!opened) { opened = true; for (const h of [...S.live]) h.stop(); } return X.play(o); },
    retry: () => X.retry(),
    close() { X.live = false; shut(); },
  };
}
