// 丢手绢 3D 版（第一人称，PS1 年代的低分辨率画面）。2D 版 js/games/hanky.js 是兜底：mount 返回 null 就走它。
// 拍子、台词、吓人的画面和声音都跟 2D 版一样（见 hanky.js 开头）；这里只是把那个夜里的空教室真的搭出来，你坐在圈上。
//
// 教室：桌子都推到两边墙根（椅子倒扣在桌上），黑板上有一幅粉笔画：六个小人手拉手围成一圈（没人提）。
//   地上粉笔画的圈，圈中间一根蜡烛（唯一的暖光，一跳一跳；每个人的影子从圈里往墙上拉长）。窗外是月亮。
// 圈上坐着：还在的常客（暗的人影，头上一个名字）、你（第一人称，坐在地上，眼睛 0.78 米高）、「在吗」（在你右手边）。
// 第 1–2 轮：你坐着。可以看（拖、←→），头最多转到肩膀那儿——不许回头。没有脸的小孩在圈外绕，
//   脚步是真录音，从它真正的位置放（HRTF：走到你身后就在你背后）。
//   第 2 轮歌停、身后一声布落地，3 秒内按 ↓（手机点「回头」）：镜头真的转过去，它就站在你身后，低着头对着你，
//   没有脸（一块灰白的、什么都没有的脸）。停一下，然后「你身后」那张照片硬切进来（跟 2D 版一样，WW.fx.hit）。
//   没回头：拼凑图（WW.fx.hit，整个游戏唯一的一下刺耳），画面回来它就站在你身后。
// 第 3 轮：你站起来，退到圈外；它走进你的位子坐下（一个空白的名牌）。你拿着手绢绕圈（←→，手机 ◀▶），
//   停在谁身后按空格（手机「丢下」）。空白的那个一直把脸对着你，不管你走到哪。
//   丢给常客：他高高兴兴蹦一下，你走回去，一刀切：你坐下了，它就在你旁边，慢慢把头转过来。
//   丢给「在吗」或者那个空白的：所有人同一帧转过来对着你（一圈椅子吱一声），空白名牌变成你的名字，
//   她的脸（real_wrong）从它头的位置一顿一顿长出来撑满（WW.fx.hit），八音盒塌一个半音，撑满那一帧声音一刀断。
// 结束：蜡烛灭了，「游戏结束 · 本局6人」。黑里只剩名字，你旁边那个名牌。
import { mount, createPlayer, loadVRM, THREE } from './engine.js';
import { MOMO_MODEL_URL, MOMO_WRAITH_MODEL_URL } from '../../character-model.js';

const WW = window.WW, doc = document;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const norm = (a) => { a %= TAU; return a < 0 ? a + TAU : a; };
const adiff = (a, b) => { let d = norm(a - b); if (d > Math.PI) d -= TAU; return d; };

// ---- 曲子和走字（跟 2D 版同一套）
const CHANT = '手绢手绢落在谁，不许回头不许说';
const SYL = (() => {
  const out = [], R = [0, 0.5, 1, 1.5, 2, 2.5, 3];
  for (const [bar, half] of [[0, 0], [1, 1], [2, 0], [3, 1], [6, 0], [7, 1]]) for (let j = 0; j < 7; j++) { if (bar === 3 && j === 6) continue; out.push({ beat: bar * 4 + R[j], i: half * 7 + j }); }
  return out;
})();
const LINE_STARTS = [0, 8, 24];
const MUSIC = { loop: { url: 'audio/games/hanky_loop.mp3', bpm: 84 }, slow: { url: 'audio/games/hanky_slow.mp3', bpm: 84 * 0.78 } };
for (const k in MUSIC) MUSIC[k].L = 32 * 60 / MUSIC[k].bpm;

// ---- 尺寸（米）。圈心在原点；角度 a：(cos a, sin a)，a = π/2 是南边（你）。a 增大 = 从上往下看顺时针
const RS = 1.35;          // 坐的圈
const RW = 1.9;           // 它走的圈
const RP = 2.45;          // 第 3 轮你走的圈（离坐着的人一步多，看得见他们的后脑勺）
const EYE_SIT = 0.78, EYE_STAND = 1.34;
const LOOK_LIM = 1.68;    // 坐着头最多转这么多（肩膀那儿），不许回头
const CANDLE = { x: 0, y: 0.27, z: 0 };

const css = `
.hk3-tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);padding:0;border:0;border-radius:0;background:none;color:rgba(218,212,200,.48);
  font-size:12.5px;line-height:1.35;letter-spacing:.14em;white-space:nowrap;pointer-events:none;text-shadow:0 1px 4px #000,0 0 10px #000;will-change:transform}
.hk3-tag.blank{min-width:0;min-height:0;box-shadow:none}
.hk3-tag.me{color:rgba(212,226,238,.82)}
.hk3-tag.target{color:#f4efe4;background:none;text-decoration:underline;text-decoration-color:rgba(244,239,228,.45);text-underline-offset:4px}
.hk3-tag.off{display:none}
.hk3-tag .wwg-hk-bub{background:none!important;color:rgba(238,234,224,.88)!important;box-shadow:none!important;border-radius:0!important;padding:0 0 4px!important;font-size:14px;font-weight:400;letter-spacing:.12em;text-shadow:0 2px 8px #000,0 1px 2px #000}
.hk3-tag .wwg-hk-bub::after{display:none!important}
.wwg-vr.wwg-hanky .wwg-hk-lyric{bottom:calc(52px + env(safe-area-inset-bottom,0px));z-index:30;font-family:"Noto Serif CJK SC","Songti SC",serif}
.wwg-vr.wwg-hanky .wwg-hk-turn{top:auto;bottom:calc(146px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:rgba(6,8,12,.36)!important;box-shadow:none!important;animation:none!important;font-weight:400;letter-spacing:.22em}
.wwg-vr.wwg-hanky .wwg-hk-turn circle{stroke-width:1.6!important;opacity:.52!important}
.wwg-vr.wwg-hanky .wwg-hk-turn small{position:absolute;left:0;right:0;bottom:-28px;font-size:13px;font-weight:400;letter-spacing:.14em;opacity:.5;text-shadow:0 1px 3px #000}
.wwg-vr.wwg-hanky .wwg-hk-drop{background:transparent!important;border:0!important;border-bottom:1px solid rgba(224,220,210,.4)!important;border-radius:0!important;color:#eae4d8!important;height:36px;padding:0 12px;font-size:15px;font-weight:400;letter-spacing:.16em}
.wwg-vr.wwg-hanky .wwg-hk-drop:disabled{opacity:.25!important}
.wwg-vr.wwg-hanky .wwg-hk-sc{border-radius:2px;background:rgba(10,14,20,.92);box-shadow:0 20px 60px rgba(0,0,0,.92)}
.wwg-vr.wwg-hanky .wwg-hk-sc .h{background:transparent;color:rgba(206,214,224,.68);border-bottom:1px solid rgba(255,255,255,.07);font-weight:400;font-size:15px}
.wwg-vr.wwg-hanky .wwg-hk-sc .h .tag{display:none}
.wwg-vr.wwg-hanky .wwg-hk-sc .b{font-family:"Noto Serif CJK SC","Songti SC",serif;font-weight:500;color:#e6e0d4}
.wwg-vr.wwg-hanky .wwg-hk-end{top:44%;font-family:"Noto Serif CJK SC","Songti SC",serif;font-weight:400;letter-spacing:.18em}
.hk3-pad{position:absolute;bottom:calc(96px + env(safe-area-inset-bottom,0px));width:62px;height:62px;border-radius:50%;border:1px solid rgba(220,228,240,.22);background:rgba(8,10,14,.38);
  color:rgba(228,233,240,.75);font-size:20px;pointer-events:auto;touch-action:none;z-index:6;-webkit-user-select:none;user-select:none}
.hk3-pad.l{left:calc(16px + env(safe-area-inset-left,0px))}.hk3-pad.r{right:calc(16px + env(safe-area-inset-right,0px))}
.hk3-pad.is-held{background:rgba(220,228,240,.16)}
.hk3-drop{position:absolute;left:50%;bottom:calc(104px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);min-width:7.5em;height:42px;padding:0 14px;border-radius:0;
  border:0;border-bottom:1px solid rgba(224,220,210,.42);background:rgba(6,8,12,.35);color:#eae4d8;font-size:15.5px;letter-spacing:.14em;pointer-events:auto;touch-action:manipulation;z-index:6;white-space:nowrap}
.hk3-drop:disabled{opacity:.28}
.hk3-drop u{display:inline-block;min-width:1.8em;text-decoration:none;border-bottom:1px solid currentColor;margin:0 .2em;height:1em;vertical-align:-.1em}
@media (max-width:759px){.wwg-vr.wwg-hanky .wwg-hk-lyric{bottom:calc(46px + env(safe-area-inset-bottom,0px))}.hk3-tag{font-size:12px}
  .wwg-vr.wwg-hanky .wwg-hk-turn{bottom:calc(120px + env(safe-area-inset-bottom,0px))}}
`;


// ------------------------------------------------------------------ 那张空白的脸（它的；坐进你位子的那个也是它）
// 不是一块平的色块：灰白的蜡一样的皮，蜡烛从下面、偏一边照上来（额头暗、下巴亮），
// 眼睛该在的地方是两个浅浅的凹（左边大一点低一点），没有眼珠；鼻子只有底下一点亮；嘴是一道很淡的、歪一点的褶。
// turn：0 正面，0.5 三分之二侧（五官往右挪），用来让「转头」一格一格地读得出来。dim：整体暗多少（坐着的那个暗一点）
function blankFace(c, cx, cy, rx, ry, o = {}) {
  const dim = o.dim == null ? 1 : o.dim, t = o.turn || 0, lx = o.lx == null ? 0.35 : o.lx;
  const fx = (u) => cx + rx * (u * (1 - t * 0.55) + t * 0.42);       // 五官的横坐标（转过去一点：往右挤）
  c.save();
  const face = new Path2D();
  face.moveTo(cx - rx * 0.95, cy - ry * 0.3);
  face.bezierCurveTo(cx - rx * 1.0, cy - ry * 1.08, cx + rx * 1.0, cy - ry * 1.12, cx + rx * (0.97 + t * 0.06), cy - ry * 0.28);
  face.bezierCurveTo(cx + rx * (0.95 + t * 0.08), cy + ry * 0.42, cx + rx * (0.5 + t * 0.2), cy + ry * 0.98, cx + rx * (0.04 + t * 0.2), cy + ry * 1.0);
  face.bezierCurveTo(cx - rx * 0.5, cy + ry * 1.05, cx - rx * 0.99, cy + ry * 0.58, cx - rx * 0.95, cy - ry * 0.3);
  const v = (a) => Math.round(a * dim);
  c.fillStyle = `rgb(${v(150)},${v(146)},${v(139)})`; c.fill(face);
  c.clip(face);
  const box = () => c.fillRect(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
  // 从下面照上来：下巴、颧骨底下亮，额头往上沉进黑里
  let gr = c.createLinearGradient(cx + lx * rx * 0.6, cy + ry * 1.05, cx - lx * rx * 0.3, cy - ry * 1.0);
  gr.addColorStop(0, `rgba(222,206,184,${0.42 * dim})`); gr.addColorStop(0.38, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,.8)');
  c.fillStyle = gr; box();
  // 背着蜡烛那一边：整片沉下去
  gr = c.createLinearGradient(cx + lx * rx, cy, cx - lx * rx * 1.1, cy);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${0.5 + t * 0.2})`);
  c.fillStyle = gr; box();
  // 左边脸颊塌一点
  gr = c.createRadialGradient(cx - rx * 0.55, cy + ry * 0.42, 0, cx - rx * 0.55, cy + ry * 0.42, rx * 0.5);
  gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; box();
  // 眼窝：浅浅的凹，没有眼珠。下沿被下面的光勾出一道很淡的亮边
  const socket = (x, y, sx, sy, a) => {
    const g2 = c.createRadialGradient(x, y - sy * 0.15, 0, x, y, Math.max(sx, sy) * 1.25);
    g2.addColorStop(0, `rgba(12,10,9,${a})`); g2.addColorStop(0.55, `rgba(20,18,16,${a * 0.6})`); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.beginPath(); c.ellipse(x, y, sx * 1.25, sy * 1.25, 0, 0, TAU); c.fill();
    c.strokeStyle = `rgba(226,214,198,${0.16 * dim})`; c.lineWidth = Math.max(0.35, sy * 0.16);
    c.beginPath(); c.ellipse(x, y + sy * 0.25, sx * 0.95, sy * 0.85, 0, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
  };
  socket(fx(-0.42), cy + ry * 0.0, rx * 0.32 * (1 - t * 0.45), ry * 0.22, 0.8);
  socket(fx(0.4), cy - ry * 0.1, rx * 0.26 * (1 - t * 0.2), ry * 0.18, 0.68);
  // 鼻子：只有一道往上的影子、鼻尖底下一小点亮
  gr = c.createLinearGradient(fx(0.02), cy - ry * 0.05, fx(0.02), cy + ry * 0.36);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.28)');
  c.fillStyle = gr; c.beginPath(); c.ellipse(fx(0.03) + t * rx * 0.08, cy + ry * 0.17, rx * 0.09, ry * 0.2, 0, 0, TAU); c.fill();
  c.fillStyle = `rgba(232,220,204,${0.3 * dim})`; c.beginPath(); c.ellipse(fx(0.05) + t * rx * 0.1, cy + ry * 0.38, rx * 0.11, ry * 0.05, 0, 0, TAU); c.fill();
  // 嘴：一道褶，左边往下掉一点
  c.strokeStyle = 'rgba(28,22,20,.55)'; c.lineWidth = Math.max(0.4, ry * 0.05); c.lineCap = 'round';
  c.beginPath(); c.moveTo(fx(-0.3), cy + ry * 0.63); c.quadraticCurveTo(fx(-0.02), cy + ry * 0.56, fx(0.24), cy + ry * 0.58); c.stroke();
  c.strokeStyle = `rgba(226,212,196,${0.14 * dim})`; c.beginPath(); c.moveTo(fx(-0.22), cy + ry * 0.69); c.quadraticCurveTo(fx(0), cy + ry * 0.64, fx(0.18), cy + ry * 0.66); c.stroke();
  // 湿：几点很小的反光
  c.fillStyle = `rgba(240,236,228,${0.22 * dim})`;
  for (const [u, w2] of [[0.55, 0.22], [-0.2, 0.46], [0.18, -0.55]]) { c.beginPath(); c.ellipse(cx + rx * u, cy + ry * w2, rx * 0.05, ry * 0.03, 0.4, 0, TAU); c.fill(); }
  c.restore();
}
// 湿的黑头发：一绺一绺贴下来，刘海盖到眼窝上沿，两边垂过下巴，有一两绺搭在脸上；上面几道冷的反光
function wetHair(c, cx, cy, rx, ry, o = {}) {
  const col = o.col || '#07080b', t = o.turn || 0;
  c.save();
  c.fillStyle = col;
  const strand = (x0, y0, x1, y1, w0, bend) => {
    c.beginPath();
    c.moveTo(x0 - w0, y0);
    c.quadraticCurveTo((x0 + x1) / 2 - w0 * 0.6 + bend, (y0 + y1) / 2, x1, y1);
    c.quadraticCurveTo((x0 + x1) / 2 + w0 * 0.6 + bend, (y0 + y1) / 2, x0 + w0, y0);
    c.closePath(); c.fill();
  };
  // 头顶
  c.beginPath(); c.ellipse(cx, cy - ry * 0.62, rx * 1.12, ry * 0.62, 0, Math.PI, TAU); c.fill();
  c.fillRect(cx - rx * 1.12, cy - ry * 0.63, rx * 2.24, ry * 0.08);
  // 刘海：长短不齐的几绺，最长的那绺搭到左眼窝里
  // 湿了以后一绺一绺粘在一起：粗细、长短都不齐，大多停在眼窝上面；有一绺细的一直搭进左边眼窝
  const fr = [[-0.95, -0.12, 0.13, 0.03], [-0.8, -0.3, 0.09, -0.02], [-0.66, -0.2, 0.11, 0.04], [-0.5, -0.36, 0.07, 0], [-0.38, -0.26, 0.1, 0.03], [-0.2, -0.4, 0.07, -0.03],
    [-0.08, -0.3, 0.1, 0.02], [0.08, -0.42, 0.06, 0], [0.2, -0.33, 0.1, -0.03], [0.36, -0.4, 0.07, 0.02], [0.5, -0.27, 0.1, -0.02], [0.66, -0.36, 0.08, 0.03], [0.8, -0.2, 0.11, -0.03], [0.95, -0.1, 0.13, 0]];
  for (const [u, end, w, b] of fr) { const x = cx + rx * (u * (1 - t * 0.3) + t * 0.25); strand(x, cy - ry * 0.62, x + rx * b * 2, cy + ry * end, rx * w, rx * b); }
  strand(cx - rx * 0.44 + t * rx * 0.3, cy - ry * 0.6, cx - rx * 0.36 + t * rx * 0.3, cy + ry * 0.12, rx * 0.04, -rx * 0.04);
  strand(cx + rx * 0.3 + t * rx * 0.2, cy - ry * 0.6, cx + rx * 0.4 + t * rx * 0.2, cy - ry * 0.12, rx * 0.035, rx * 0.03);
  // 两边：贴着脸垂下去，过了下巴
  strand(cx - rx * 1.02, cy - ry * 0.4, cx - rx * 0.9, cy + ry * 1.25, rx * 0.26 * (1 + t * 0.4), rx * 0.1);
  strand(cx - rx * 0.86, cy - ry * 0.1, cx - rx * 0.66, cy + ry * 1.05, rx * 0.1, rx * 0.06);
  strand(cx + rx * 1.02, cy - ry * 0.4, cx + rx * 0.92, cy + ry * 1.18, rx * 0.24 * (1 - t * 0.5), -rx * 0.1);
  strand(cx + rx * 0.84, cy - ry * 0.05, cx + rx * 0.74, cy + ry * 0.9, rx * 0.08, -rx * 0.04);
  // 反光：几道很细的冷光，顺着头发往下
  c.strokeStyle = 'rgba(150,162,182,.3)'; c.lineWidth = Math.max(0.3, rx * 0.04); c.lineCap = 'round';
  for (const [u, a, b] of [[-0.62, -1.02, -0.8], [-0.3, -1.1, -0.86], [0.4, -1.06, -0.84], [-0.97, 0.05, 0.42], [0.99, 0.12, 0.38], [-0.7, -0.5, -0.4]]) {
    c.beginPath(); c.moveTo(cx + rx * u, cy + ry * a); c.quadraticCurveTo(cx + rx * (u + 0.05), cy + ry * (a + b) / 2, cx + rx * (u + 0.02), cy + ry * b); c.stroke();
  }
  c.restore();
}
// 侧脸（朝右）：额头、眼窝那一下凹、鼻尖、嘴那道褶、下巴；后面全被湿头发盖着
function blankProfile(c, cx, cy, rx, ry, o = {}) {
  const dim = o.dim == null ? 1 : o.dim, col = o.col || '#07080b';
  const v = (a) => Math.round(a * dim);
  c.save();
  const pf = new Path2D();
  pf.moveTo(cx - rx * 0.1, cy - ry * 0.95);
  pf.quadraticCurveTo(cx + rx * 0.78, cy - ry * 0.9, cx + rx * 0.86, cy - ry * 0.25);   // 额头
  pf.quadraticCurveTo(cx + rx * 0.8, cy - ry * 0.08, cx + rx * 0.86, cy + ry * 0.05);   // 眼窝那里凹进去一点
  pf.lineTo(cx + rx * 1.06, cy + ry * 0.33);                                             // 鼻尖
  pf.lineTo(cx + rx * 0.88, cy + ry * 0.42);
  pf.quadraticCurveTo(cx + rx * 0.92, cy + ry * 0.55, cx + rx * 0.86, cy + ry * 0.62);   // 嘴
  pf.quadraticCurveTo(cx + rx * 0.9, cy + ry * 0.7, cx + rx * 0.8, cy + ry * 0.9);
  pf.quadraticCurveTo(cx + rx * 0.5, cy + ry * 1.08, cx + rx * 0.05, cy + ry * 0.85);    // 下巴、下颌
  pf.lineTo(cx - rx * 0.4, cy + ry * 0.2);
  pf.closePath();
  c.fillStyle = `rgb(${v(146)},${v(142)},${v(135)})`; c.fill(pf);
  c.save(); c.clip(pf);
  let gr = c.createLinearGradient(cx + rx * 0.9, cy + ry * 0.9, cx - rx * 0.2, cy - ry * 0.8);
  gr.addColorStop(0, `rgba(222,206,184,${0.36 * dim})`); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.65)');
  c.fillStyle = gr; c.fillRect(cx - rx, cy - ry, rx * 2.2, ry * 2.2);
  gr = c.createRadialGradient(cx + rx * 0.62, cy - ry * 0.04, 0, cx + rx * 0.62, cy - ry * 0.04, rx * 0.26);
  gr.addColorStop(0, 'rgba(10,9,8,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(cx - rx, cy - ry, rx * 2.2, ry * 2.2);
  c.strokeStyle = 'rgba(28,22,20,.5)'; c.lineWidth = Math.max(0.4, ry * 0.05);
  c.beginPath(); c.moveTo(cx + rx * 0.88, cy + ry * 0.56); c.lineTo(cx + rx * 0.7, cy + ry * 0.58); c.stroke();
  c.restore();
  // 头发：后脑勺和耳朵全盖住，前面一绺垂到脸颊
  c.fillStyle = col;
  c.beginPath(); c.moveTo(cx + rx * 0.7, cy - ry * 0.55);
  c.quadraticCurveTo(cx + rx * 0.3, cy - ry * 1.35, cx - rx * 0.9, cy - ry * 0.75);
  c.quadraticCurveTo(cx - rx * 1.2, cy + ry * 0.3, cx - rx * 0.95, cy + ry * 1.25);
  c.lineTo(cx + rx * 0.05, cy + ry * 1.15);
  c.quadraticCurveTo(cx + rx * 0.2, cy + ry * 0.2, cx + rx * 0.35, cy - ry * 0.3);
  c.quadraticCurveTo(cx + rx * 0.6, cy - ry * 0.38, cx + rx * 0.78, cy - ry * 0.2);
  c.closePath(); c.fill();
  c.beginPath(); c.moveTo(cx + rx * 0.5, cy - ry * 0.4); c.quadraticCurveTo(cx + rx * 0.5, cy + ry * 0.3, cx + rx * 0.38, cy + ry * 0.95);
  c.lineTo(cx + rx * 0.3, cy + ry * 0.95); c.quadraticCurveTo(cx + rx * 0.38, cy + ry * 0.2, cx + rx * 0.36, cy - ry * 0.4); c.fill();
  c.strokeStyle = 'rgba(150,162,182,.3)'; c.lineWidth = Math.max(0.3, rx * 0.04);
  for (const [a, b] of [[-0.6, -0.95], [-0.2, -0.9]]) { c.beginPath(); c.moveTo(cx + rx * a, cy - ry * 0.95); c.quadraticCurveTo(cx + rx * (a - 0.25), cy - ry * 0.2, cx + rx * (b + 0.1), cy + ry * 0.7); c.stroke(); }
  c.restore();
}

// ------------------------------------------------------------------ 画人（低分辨率的剪影，canvas）
// 坐在地上盘着腿的人：front / back / side（侧面朝右）。hair: spiky 小满 · hood 芝士焗饭 · long 夜航 · plain 在吗 · bob 它
function drawSeated(c, w, h, o) {
  c.clearRect(0, 0, w, h);
  const body = o.body || '#2a303c', hair = o.hair_c || '#11141a', skin = o.skin || '#5d5853';
  const k = w / 96, X = (x) => x * k, Y = (y) => y * (h / 128);
  const view = o.view || 'front', side = view === 'side' || view === 'side_blank', three = view === 'three';
  c.save();
  // 腿（盘着）
  c.fillStyle = body;
  c.beginPath();
  if (side) { c.ellipse(X(56), Y(112), X(30), Y(12), 0, 0, TAU); }
  else c.ellipse(X(48), Y(112), X(40), Y(13), 0, 0, TAU);
  c.fill();
  // 身子
  c.beginPath();
  if (side) { c.moveTo(X(36), Y(48)); c.quadraticCurveTo(X(52), Y(42), X(60), Y(52)); c.lineTo(X(62), Y(104)); c.lineTo(X(30), Y(106)); c.quadraticCurveTo(X(28), Y(70), X(36), Y(48)); }
  else { c.moveTo(X(26), Y(52)); c.quadraticCurveTo(X(48), Y(40), X(70), Y(52)); c.lineTo(X(74), Y(104)); c.lineTo(X(22), Y(104)); c.closePath(); }
  c.fill();
  // 胳膊：从肩膀垂到膝盖
  c.lineCap = 'round'; c.strokeStyle = body; c.lineWidth = X(9);
  c.beginPath();
  if (side) { c.moveTo(X(50), Y(54)); c.quadraticCurveTo(X(58), Y(82), X(74), Y(102)); }
  else { c.moveTo(X(27), Y(56)); c.quadraticCurveTo(X(18), Y(84), X(22), Y(104)); c.moveTo(X(69), Y(56)); c.quadraticCurveTo(X(78), Y(84), X(74), Y(104)); }
  c.stroke();
  // 脖子
  c.fillStyle = body; c.fillRect(X(42), Y(36), X(12), Y(14));
  // 头
  const hx = side ? 50 : 48, hy = o.hy || 24, hr = o.hr || 15;
  const head = () => { c.beginPath(); c.ellipse(X(hx), Y(hy), X(hr * 0.92), Y(hr * 1.06), 0, 0, TAU); };
  if (o.hood) { c.fillStyle = body; c.beginPath(); c.ellipse(X(hx), Y(hy + 3), X(hr + 7), Y(hr + 8), 0, 0, TAU); c.fill(); }
  if (o.face === 'blank' && view !== 'back') {
    // 它：正面 / 三分之二 / 侧面，都是同一张空白的脸（暗一点），湿头发框着
    c.save(); c.scale(k, h / 128);
    if (side) blankProfile(c, hx, hy + 1, hr * 0.86, hr * 1.02, { dim: o.dim, col: hair });
    else { const tn = three ? 0.7 : 0, fcx = hx + hr * 0.12 * tn; blankFace(c, fcx, hy + 1.5, hr * 0.8, hr * 0.96, { dim: o.dim, turn: tn, lx: 0.3 }); wetHair(c, fcx, hy + 1.5, hr * 0.8, hr * 0.96, { col: hair, turn: tn }); }
    c.restore(); c.restore(); grit(c, w, h, 0.06); return;
  }
  c.fillStyle = view === 'back' ? hair : skin; head(); c.fill();
  if (view !== 'back') {
    // 脸：dim = 暗着，只有两块更暗的眼窝；blank = 灰白的，什么都没有（稍微不对称的一点阴影）
    if (o.face === 'blank') {
      const g = c.createRadialGradient(X(hx - 3), Y(hy - 2), X(2), X(hx), Y(hy + 2), X(hr * 1.2));
      g.addColorStop(0, '#b3aea5'); g.addColorStop(0.6, '#8e8a83'); g.addColorStop(1, '#55524e');
      c.fillStyle = g; head(); c.fill();
    } else if (!side) {
      c.fillStyle = 'rgba(0,0,0,.42)';
      c.beginPath(); c.ellipse(X(hx - 5.5), Y(hy + 1), X(3.2), Y(2.2), 0, 0, TAU); c.ellipse(X(hx + 5.5), Y(hy + 1), X(3.2), Y(2.2), 0, 0, TAU); c.fill();
    }
  }
  // 头发
  c.fillStyle = hair;
  const hs = o.hairStyle;
  c.beginPath();
  if (view === 'back') { /* 头已经是头发的颜色 */ if (hs === 'long') { c.moveTo(X(hx - hr), Y(hy)); c.lineTo(X(hx - hr - 2), Y(hy + 30)); c.lineTo(X(hx + hr + 2), Y(hy + 30)); c.lineTo(X(hx + hr), Y(hy)); } if (hs === 'bob') { c.rect(X(hx - hr - 1), Y(hy), X(hr * 2 + 2), Y(hr + 1)); } }
  else if (hs === 'spiky') { c.moveTo(X(hx - hr), Y(hy - 1)); for (let i = 0; i <= 6; i++) { const x = hx - hr + i * hr / 3; c.lineTo(X(x), Y(hy - hr - 3 + (i % 2) * 6)); } c.lineTo(X(hx + hr), Y(hy - 1)); c.quadraticCurveTo(X(hx), Y(hy - 8), X(hx - hr), Y(hy - 1)); }
  else if (hs === 'long') { c.moveTo(X(hx - hr - 1), Y(hy + 28)); c.lineTo(X(hx - hr - 1), Y(hy - 4)); c.quadraticCurveTo(X(hx), Y(hy - hr - 9), X(hx + hr + 1), Y(hy - 4)); c.lineTo(X(hx + hr + 1), Y(hy + 28)); c.lineTo(X(hx + hr - 4), Y(hy + 28)); c.lineTo(X(hx + hr - 5), Y(hy - 2)); c.quadraticCurveTo(X(hx + 2), Y(hy - 9), X(hx - hr + 3), Y(hy + 2)); c.lineTo(X(hx - hr + 4), Y(hy + 28)); }
  else if (hs === 'bob') {
    // 齐耳短发，刘海一刀齐，盖到眼睛那儿
    if (side) { c.moveTo(X(hx + hr - 2), Y(hy - 3)); c.quadraticCurveTo(X(hx + 2), Y(hy - hr - 8), X(hx - hr - 1), Y(hy - 2)); c.lineTo(X(hx - hr - 1), Y(hy + hr - 2)); c.lineTo(X(hx + 2), Y(hy + hr - 2)); c.lineTo(X(hx + 3), Y(hy - 3)); }
    else { c.moveTo(X(hx - hr - 1), Y(hy + hr - 1)); c.lineTo(X(hx - hr - 1), Y(hy - 3)); c.quadraticCurveTo(X(hx), Y(hy - hr - 9), X(hx + hr + 1), Y(hy - 3)); c.lineTo(X(hx + hr + 1), Y(hy + hr - 1)); c.lineTo(X(hx + hr - 3), Y(hy + hr - 1)); c.lineTo(X(hx + hr - 3), Y(hy - 3)); c.lineTo(X(hx - hr + 3), Y(hy - 3)); c.lineTo(X(hx - hr + 3), Y(hy + hr - 1)); }
  } else { c.moveTo(X(hx - hr), Y(hy - 2)); c.quadraticCurveTo(X(hx), Y(hy - hr - 6), X(hx + hr), Y(hy - 2)); c.quadraticCurveTo(X(hx), Y(hy - hr + 3), X(hx - hr), Y(hy - 2)); }
  c.fill();
  c.restore();
  grit(c, w, h, 0.1);
}
// 没有脸的小孩，站着（跟 2D 版那个 SVG 同一个人形）：swing = 腿和胳膊摆多少（-1..1），hk = 手里有没有手绢，face = 正面看见那张空白的脸
const KIDP = {
  torso: 'M22 44 Q32 40.5 42 44 L46.5 92 Q32 97 17.5 92 Z', neck: 'M28.6 36 h6.8 v9 h-6.8 Z',
  head: 'M16.5 27 C16.5 10.5 24.5 4 32 4 C39.5 4 47.5 10.5 47.5 27 L47.5 35.5 C47.5 38.6 45.6 40 43.2 40 L20.8 40 C18.4 40 16.5 38.6 16.5 35.5 Z',
  hk: 'M41 78.5 C46 77 50 80 52.5 79 L54 93 C50 95.5 46.5 92 42 94.5 Z',
};
function drawKid(c, w, h, o) {
  c.clearRect(0, 0, w, h);
  c.save();
  c.scale(w / 64, h / 150);
  const P2 = (d) => new Path2D(d);
  const fig = o.fig || '#07090d';
  const sw = (o.swing || 0) * 0.3, bob = Math.abs(o.swing || 0) * -1.6;
  c.translate(0, bob);
  c.fillStyle = fig;
  const limb = (x, y, ww, hh, rot) => { c.save(); c.translate(x + ww / 2, y); c.rotate(rot); c.beginPath(); c.roundRect(-ww / 2, 0, ww, hh, ww / 2); c.fill(); c.restore(); };
  limb(24, 86, 7.5, 60, sw); limb(32.5, 86, 7.5, 60, -sw);
  limb(17.5, 45, 7, 35, -sw);
  // 一圈很淡的冷色描边（2D 版那条 stroke）：黑地上也认得出人形，又不是被照亮的
  c.strokeStyle = 'rgba(128,146,176,.55)'; c.lineWidth = 1.6;
  for (const d of [KIDP.torso, KIDP.head]) c.stroke(P2(d));
  c.fill(P2(KIDP.torso)); c.fill(P2(KIDP.neck)); c.fill(P2(KIDP.head));
  c.save(); c.translate(43, 45); c.rotate(sw); c.translate(-43, -45);
  c.beginPath(); c.roundRect(39.5, 45, 7, 35, 3.5); c.fill();
  if (o.hk) { c.fillStyle = '#ece6da'; c.strokeStyle = '#9e3229'; c.lineWidth = 1.1; const p = P2(KIDP.hk); c.fill(p); c.stroke(p); }
  c.restore();
  if (o.face) {
    // 刘海下面那张空白的脸：蜡烛从下面偏右照上来，两个浅浅的眼窝、一道嘴褶，湿头发一绺一绺地框着
    blankFace(c, 32, 27.5, 10.2, 11.2, { lx: 0.35 });
    wetHair(c, 32, 27.5, 10.2, 11.2, { col: fig });
  }
  c.restore();
  grit(c, w, h, 0.08);
}
// 一点颗粒（低分辨率贴图不要太干净），只动不透明的地方
function grit(c, w, h, amt) {
  try {
    const im = c.getImageData(0, 0, w, h), d = im.data;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 10) continue; const n = (Math.random() - 0.5) * 255 * amt; d[i] = clamp(d[i] + n, 0, 255); d[i + 1] = clamp(d[i + 1] + n, 0, 255); d[i + 2] = clamp(d[i + 2] + n, 0, 255); }
    c.putImageData(im, 0, 0);
  } catch (e) { /* ignore */ }
}

export async function play(g) {
  const G = WW.games, A = G.audio, el = G._el;
  const o = g.opts;
  const TX = G.copy.hanky, TV = TX.vr || {};
  const phoneish = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const pick = (k, n) => (phoneish && TV[k + 'Phone'] && TV[k + 'Phone'][n] != null ? TV[k + 'Phone'][n] : (TV[k] && TV[k][n] != null ? TV[k][n] : TX[k][n]));
  const light = o.light || G.light();
  const safe = g.safe();
  const pageWide = () => innerWidth < 760;
  G.css('wwg-css-hanky3d', css);

  // ---- 谁在圈里（跟 2D 一样）
  const regs = (o.players || (WW.chat?.regulars || ['夜航', '芝士焗饭', '小满', '27'])).filter((n) => n !== '27' && g.present(n));
  const myName = G.myName();
  const me = { name: myName, me: true };
  const others = regs.map((n) => ({ name: n, reg: true }));
  const zaima = { name: '在吗', zaima: true };
  const people = [me, ...others, zaima];
  const n0 = people.length;
  g.detail.players = n0;
  const LOOK = {
    小满: { hairStyle: 'spiky', h: 0.86, body: '#2c3340', skin: '#655d55' },
    芝士焗饭: { hairStyle: 'plain', hood: true, h: 1.0, body: '#272e2b', skin: '#5f5953' },
    夜航: { hairStyle: 'long', h: 0.95, body: '#22262f', skin: '#58534e', hy: 26 },
    在吗: { hairStyle: 'plain', h: 0.94, body: '#30343b', skin: '#5a5856' },
  };

  // ---- 图和声音先备好（2D 版同一套）
  const figBase = `img/scene/behind_you${phoneish ? '_phone' : ''}_figure${light === 'day' ? '_day' : ''}`;
  const figP = G.firstImg([...(phoneish ? [figBase + '_lift.jpg'] : []), figBase + '.jpg', ...(G.config.behind || [])]);
  const flashP = safe ? Promise.resolve(null) : G.firstImg(o.collage || ['img/collage/chairface.jpg', ...G.config.collage]).then((im) => im || figP);
  const faceP = safe ? Promise.resolve(null) : G.firstImg(o.faceArt || ['img/scare/hanky_doodle_sq.jpg', 'img/scare/real_wrong_sq.jpg', 'img/scare/real_tears_sq.jpg', 'img/scare/real_sq.jpg']);
  const faceWideP = safe ? Promise.resolve(null) : G.firstImg(o.faceWide || ['img/scare/hanky_doodle.jpg', 'img/scare/real_wrong.jpg', 'img/scare/real_tears.jpg']);
  for (const ip of [figP, flashP, faceP, faceWideP]) ip.then((im) => { try { if (im) WW.fx?.preload?.([im.src]); } catch (e) { /* ignore */ } });
  const FOCUS = [
    [/behind_you_phone_figure.*_lift/, { f: [0.25, 0.09], p: [0.19, 0.5], w: [0.33, 0.54], fl: 'contrast(1.12) saturate(.7)' }],
    [/behind_you_phone_figure/, { f: [0.25, 0.09], p: [0.19, 0.5], w: [0.33, 0.54] }],
    [/behind_you_figure/, { f: [0.73, 0.12], p: [0.78, 0.5], w: [0.64, 0.62] }],
    [/chairface/, { f: [0.503, 0.294], p: [0.5, 0.5] }],
    [/peekshot/, { f: [0.7, 0.42], p: [0.7, 0.5] }],
    [/real_tears\.jpg|real\.jpg/, { f: [0.44, 0.45], p: [0.42, 0.5] }],
  ];
  const focusOf = (src) => (FOCUS.find(([rx]) => rx.test(src)) || [0, { f: [0.5, 0.45], p: [0.5, 0.5] }])[1];
  const sndP = {};
  for (const k of ['loop', 'slow']) sndP[k] = A.decode(MUSIC[k].url);
  sndP.stop = A.decode('audio/games/hanky_stop.mp3');
  const REAL = { step_real: 'step_real_1.mp3', creak_real: 'creak_real_1.mp3', cloth_drop: 'cloth_drop.mp3', sting_hit: 'sting_hit.mp3', thump_low: 'thump_low.mp3',
    glitch_stut: 'glitch_stut_1.mp3', cd_tick: 'cd_tick.mp3', breath_out: 'breath_out_1.mp3', whisper_bed: 'whisper_bed.mp3' };
  const realOk = {};
  for (const k in REAL) fetch(G.asset('audio/sfx/' + REAL[k])).then((r) => { realOk[k] = r.ok; }, () => { realOk[k] = false; });

  // ================================================================== 场景（14.4m × 18m 破败积水筒子楼公区 + 两侧无门幽深黑走廊 + 全真 3D 逆光低头人影）
  const S = { kid: null, flame: null, candle: null, cloth: null, moon: null, mode: 'seat', eastBulb: null, fabricMats: null };
  // 极暗烛光档位：彻底砍掉亮白底光，仅靠地面单根微弱残烛照亮粉笔圈周遭，3 米外没入浓黑深渊
  // Three.js r172 物理坎德拉标定：圈心烛火在 2.8 米内强烈勾勒积水反光与 3D 蜷缩人影边缘，远景与两侧走廊沉入死黑
  const LIGHT = [
    { cand: 10.5, amb: 0.022, gain: 1.05 },
    { cand: 8.2,  amb: 0.017, gain: 1.00 },
    { cand: 6.0,  amb: 0.012, gain: 0.94 },
    { cand: 4.1,  amb: 0.008, gain: 0.88 },
  ];
  let lightK = 0;
  const karaoke = { on: false, kind: 'loop' };

  // 基于真实 55 骨蒙皮人体 VRM (SkeletonUtils.clone) + Poly Haven 重磅冬装织物 PBR 构造围坐人物：
  // 彻底告别胶囊几何体木偶！具备真实手指、屈膝褶皱、垂发与连帽阴影；「空白替身」直接采用白衣女鬼坐姿克隆体！
  function captureHumanoidRawPose(vrm, poseFn) {
    const H = vrm.humanoid;
    const fingerBases = ['Index', 'Middle', 'Ring', 'Little'];
    const fingerJoints = ['Proximal', 'Intermediate', 'Distal'];
    const names = [
      'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
      'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm',
      'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
      'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg',
      'leftFoot', 'rightFoot',
      'leftThumbProximal', 'leftThumbIntermediate', 'rightThumbProximal', 'rightThumbIntermediate',
    ];
    for (const side of ['left', 'right']) {
      for (const fb of fingerBases) {
        for (const fj of fingerJoints) names.push(side + fb + fj);
      }
    }
    const hipN = H.getNormalizedBoneNode('hips');
    const hipY0 = hipN ? hipN.position.y : 0.86;
    for (const n of names) {
      const b = H.getNormalizedBoneNode(n);
      if (b) b.rotation.set(0, 0, 0);
    }
    if (hipN) hipN.position.set(0, hipY0, 0);
    // 手指自然微蜷搭在膝头，告别僵直平板手掌
    for (const fb of fingerBases) {
      for (const [fj, ang] of [['Proximal', 0.36], ['Intermediate', 0.42], ['Distal', 0.24]]) {
        const bL = H.getNormalizedBoneNode('left' + fb + fj);
        const bR = H.getNormalizedBoneNode('right' + fb + fj);
        if (bL) bL.rotation.set(0, 0, -ang, 'YXZ');
        if (bR) bR.rotation.set(0, 0, ang, 'YXZ');
      }
    }
    const thL = H.getNormalizedBoneNode('leftThumbProximal'), thR = H.getNormalizedBoneNode('rightThumbProximal');
    if (thL) thL.rotation.set(0.22, -0.25, -0.18, 'YXZ');
    if (thR) thR.rotation.set(0.22, 0.25, 0.18, 'YXZ');

    poseFn((n, x, y, z) => {
      const b = H.getNormalizedBoneNode(n);
      if (b) b.rotation.set(x, y, z, 'YXZ');
    }, hipN, hipY0);
    H.update();
    vrm.scene.updateMatrixWorld(true);
    try {
      vrm.springBoneManager?.reset();
      for (let step = 0; step < 18; step++) {
        vrm.update(0.033);
        vrm.scene.updateMatrixWorld(true);
      }
    } catch (e) { /* ignore */ }
    // J_Aim_{L,R}_TopsUpperArm 是 J_Bip_{L,R}_UpperArm 的同级袖管跟随骨，直接对齐上臂旋转四元数以消除袖口翘边
    const rawMap = {};
    vrm.scene.traverse((o) => { if (o.isBone) rawMap[o.name] = o; });
    if (rawMap.J_Aim_L_TopsUpperArm && rawMap.J_Bip_L_UpperArm) {
      rawMap.J_Aim_L_TopsUpperArm.quaternion.copy(rawMap.J_Bip_L_UpperArm.quaternion);
    }
    if (rawMap.J_Aim_R_TopsUpperArm && rawMap.J_Bip_R_UpperArm) {
      rawMap.J_Aim_R_TopsUpperArm.quaternion.copy(rawMap.J_Bip_R_UpperArm.quaternion);
    }
    vrm.scene.updateMatrixWorld(true);
    const quats = {};
    let hipPos = null;
    vrm.scene.traverse((o) => {
      if (o.isBone) {
        quats[o.name] = o.quaternion.clone();
        if (/Hips$/i.test(o.name)) hipPos = o.position.clone();
      }
    });
    return { quats, hipPos };
  }

  function buildRealSkinnedSeatedHuman(W, p, look) {
    const rig = new THREE.Group();

    // 1. 身下的老式交叉矮木马扎
    const stoolMat = S.woodPbrMat;
    const seatMat = W.mat({ map: S.fabricDiff, normalMap: S.fabricNor, color: 0x1a1c20, roughness: 0.94 });
    const addBox = (w, h, d, mat, x, y, z, rx = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      m.castShadow = true; m.receiveShadow = true;
      rig.add(m);
      W.disposers.push(() => geo.dispose());
    };
    addBox(0.30, 0.018, 0.24, seatMat, 0, 0.25, -0.04, 0);
    for (const sgn of [-1, 1]) {
      addBox(0.026, 0.29, 0.026, stoolMat, sgn * 0.13, 0.13, -0.04, 0.44);
      addBox(0.026, 0.29, 0.026, stoolMat, sgn * 0.13, 0.13, -0.04, -0.44);
    }

    // 2. 克隆真实蒙皮人体（常驻观众用重制冬装的 donorAloof，第 3 轮坐进你位子的空白替身直接用白衣女鬼 donorWraith！）
    const useWraith = !!(p.blank && S.wraith?.vrm);
    const srcVrm = useWraith ? S.wraith.vrm : (S.donorAloof || S.wraith?.vrm);
    const poseBank = useWraith ? S.wraithSeatedPoses : S.aloofSeatedPoses;

    if (srcVrm && S.SkeletonUtils && poseBank) {
      const model = S.SkeletonUtils.clone(srcVrm.scene);
      const coatCol = new THREE.Color(look.body || '#262d38');
      const pantsCol = new THREE.Color('#161920');
      const darkSkinCol = new THREE.Color(p.blank ? '#6e6a64' : '#4a3f37');
      const shortHair = !useWraith && look.hairStyle !== 'long';

      const coatMat = W.mat({
        map: S.fabricDiff,
        normalMap: S.fabricNor,
        roughnessMap: S.fabricRough,
        color: coatCol,
        roughness: 0.90,
        normalScale: [0.95, 0.95],
        side: THREE.DoubleSide,
      });
      const pantsMat = W.mat({
        map: S.fabricDiff,
        normalMap: S.fabricNor,
        color: pantsCol,
        roughness: 0.93,
        side: THREE.DoubleSide,
      });
      const shoeMat = W.mat({ color: 0x181a1f, roughness: 0.85 });

      model.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        if (useWraith) {
          // 坐进你位子的空白替身（白衣女鬼克隆体）：压暗麻布寿衣并赋予粗麻织物凹凸法线，哑光黑发消除头顶辐射状高光
          const tuneWraithMat = (oldM) => {
            if (!oldM) return oldM;
            const nm = String(oldM.name || m.name || '');
            const wm = oldM.clone();
            if (/Shroud|Tops|Cloth/i.test(nm)) {
              wm.normalMap = S.fabricNor;
              wm.roughnessMap = S.fabricRough;
              wm.normalScale = new THREE.Vector2(0.85, 0.85);
              wm.roughness = 0.94;
              wm.color.multiplyScalar(0.54);
            } else if (/Hair/i.test(nm)) {
              wm.map = null;
              wm.roughness = 0.94;
              wm.color.setHex(0x06070a);
            } else if (/Skin|Face/i.test(nm)) {
              wm.roughness = 0.82;
              wm.color.multiplyScalar(0.68);
            }
            W.disposers.push(() => wm.dispose());
            return wm;
          };
          m.material = Array.isArray(m.material) ? m.material.map(tuneWraithMat) : tuneWraithMat(m.material);
          W.ps1ify(m);
        } else {
          const remapMat = (oldM) => {
            if (!oldM) return oldM;
            const nm = String(oldM.name || m.name || '');
            if (/HairPin|EyeHighlight/i.test(nm)) {
              const hid = new THREE.MeshBasicMaterial({ visible: false });
              W.disposers.push(() => hid.dispose());
              return hid;
            }
            if (shortHair && /HairBack/i.test(nm)) {
              const hid = new THREE.MeshBasicMaterial({ visible: false });
              W.disposers.push(() => hid.dispose());
              return hid;
            }
            if (/Tops/i.test(nm)) return coatMat;
            if (/Bottoms|Body_00_SKIN/i.test(nm)) return pantsMat; // 穿深色长裤与长袖内搭，绝不在阴冷筒子楼露白大腿
            if (/Shoes/i.test(nm)) return shoeMat;
            if (/Hair/i.test(nm)) {
              const hm = oldM.clone();
              hm.color.setHex(0x0a0b0f);
              hm.roughness = 0.54;
              W.disposers.push(() => hm.dispose());
              return hm;
            }
            if (/Face_00_SKIN|EyeWhite/i.test(nm)) {
              const fm = oldM.clone();
              fm.color.copy(darkSkinCol);
              fm.roughness = 0.78;
              W.disposers.push(() => fm.dispose());
              return fm;
            }
            return oldM;
          };
          m.material = Array.isArray(m.material) ? m.material.map(remapMat) : remapMat(m.material);
        }
      });

      // 收集克隆体骨骼，应用屈膝低头坐姿
      const bones = {};
      model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
      const poseKey = (p.zaima || p.blank) ? 'limp' : 'bowed';
      const basePose = poseBank[poseKey] || poseBank.bowed;
      for (const bName in basePose.quats) {
        if (bones[bName]) bones[bName].quaternion.copy(basePose.quats[bName]);
      }
      const hipBone = Object.values(bones).find((b) => /Hips$/i.test(b.name));
      if (hipBone && basePose.hipPos) hipBone.position.copy(basePose.hipPos);



      // 不同常客体型微差（肩宽、身高），避免千篇一律
      const sx = look.hood ? 1.08 : (p.name === '小满' ? 0.94 : 1.0);
      const sy = p.name === '小满' ? 0.93 : (p.name === '夜航' ? 1.02 : 0.98);
      model.scale.set(sx, sy, sx);
      model.position.set(0, 0, -0.04);
      rig.add(model);

      p.bones = bones;
      p.poseBank = poseBank;
      p.poseKey = poseKey;
    }

    W.scene.add(rig);
    p.h = look.h || 0.96;
    p.rig = rig;
    p.breathSeed = Math.random() * TAU;
    p.noBreath = !!(p.zaima || p.blank);
    p.bb = { pos: rig.position, show: (v) => { rig.visible = !!v; } };
    p.tag = el('div', { class: 'hk3-tag' + (p.blank ? ' blank' : ''), text: p.name || '' });
    W.hud.append(p.tag);
  }

  async function build(W) {
    const { scene } = W;
    // 1. 加载 Poly Haven 摄影测量扫描级 CC0 PBR 贴图组（绿墙裙剥落灰泥墙、积水反光水磨石水泥地、破旧暗木、重磅衣物织物）
    const [wallMat, floorMat, ceilMat, woodPbrMat, rustMetalMat, fabricDiff, fabricNor, fabricRough] = await Promise.all([
      W.pbr('tongzilou_dado', { norName: 'damaged_plaster', repeat: [1, 1], normalScale: [1.25, 1.25], color: 0xb8bca8 }),
      W.pbr('tongzilou_floor', { norName: 'cracked_concrete', repeat: [7.5, 9.5], normalScale: [0.95, 0.95], color: 0xb0b6b2 }),
      W.pbr('cracked_concrete', { repeat: [6, 8], color: 0x383c3e, normalScale: [0.8, 0.8] }),
      W.pbr('wood_table_worn', { repeat: [1.5, 1.5], color: 0x564334, normalScale: [1.0, 1.0] }),
      W.pbr('cracked_concrete', { repeat: [2, 2], color: 0x3b332d, metalness: 0.45, roughness: 0.72 }),
      W.tex('img/games/pbr/denim_fabric_diff.jpg', { repeat: [3, 3], max: 256 }),
      W.tex('img/games/pbr/denim_fabric_nor.jpg', { repeat: [3, 3], linear: true, max: 256 }),
      W.tex('img/games/pbr/denim_fabric_rough.jpg', { repeat: [3, 3], linear: true, max: 256 }),
    ]);
    S.woodPbrMat = woodPbrMat;
    S.fabricDiff = fabricDiff; S.fabricNor = fabricNor; S.fabricRough = fabricRough;

    // 2. 14.4m × 18.0m 破败筒子楼整层公共大厅 / 废弃公共水房交界区，东西两侧墙留出无门扇的幽深黑走廊洞口！
    const HALL = { x0: -7.2, x1: 7.2, z0: -9.0, z1: 9.0, h: 3.35 };
    W.room({
      ...HALL,
      wall: wallMat,
      floor: floorMat,
      ceil: ceilMat,
      dadoUV: true,
      texPerM: 0.28,
      holes: [
        { wall: 'w', a0: -2.8, a1: -0.3, y0: 0, y1: 2.62 }, // 西侧无门幽黑长走廊洞口
        { wall: 'e', a0: 0.4, a1: 2.9, y0: 0, y1: 2.62 },   // 东侧无门幽黑长走廊洞口
      ],
    });

    // 东西两条延伸至 ±16m 的死黑长走廊隧道（看不见尽头的空间压迫感）
    const corrDarkMat = W.mat({ color: 0x050706, roughness: 0.96 });
    // 西走廊 (-7.2 -> -16.0, z: -2.8..-0.3)
    W.plane({ w: 8.8, h: 2.6, x: -11.6, y: 0.002, z: -1.55, rotX: -Math.PI / 2, mat: floorMat });
    W.box({ x: -11.6, y: 0, z: -2.86, w: 8.8, h: 2.65, d: 0.12, mat: wallMat, cast: false });
    W.box({ x: -11.6, y: 0, z: -0.24, w: 8.8, h: 2.65, d: 0.12, mat: wallMat, cast: false });
    W.box({ x: -11.6, y: 2.62, z: -1.55, w: 8.8, h: 0.12, d: 2.65, mat: ceilMat, cast: false });
    W.box({ x: -15.95, y: 0, z: -1.55, w: 0.12, h: 2.65, d: 2.65, mat: corrDarkMat, cast: false });
    // 西走廊极深处（14.6 米外）一盏老旧残破的墨绿「安全出口」微光牌，前面挂着两幅阴湿旧床单半遮半掩
    const exitTex = W.canvasTex(128, 56, (c, w, h) => {
      c.fillStyle = '#071c10'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#265c3a'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = '#4bb874'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('安全出口', w / 2, 36);
    });
    W.plane({ w: 0.36, h: 0.16, x: -14.8, y: 2.32, z: -1.55, rotY: Math.PI / 2, mat: W.mat({ map: exitTex, unlit: true, color: 0x58a876 }) });
    // 远端幽绿「安全出口」指示灯（在积水走廊地面与门洞立柱边缘拉出一抹森冷幽绿反光，凸显 16 米深渊纵深）
    W.light({ type: 'point', color: 0x229c54, intensity: 5.8, distance: 11.5, decay: 1.45, x: -13.8, y: 2.15, z: -1.55 });
    W.light({ type: 'point', color: 0x185c34, intensity: 1.6, distance: 6.5, decay: 1.6, x: -8.2, y: 1.8, z: -1.55 });
    // 西走廊半空晾挂的破旧阴湿床单剪影
    W.plane({ w: 0.95, h: 1.45, x: -10.8, y: 1.65, z: -1.25, rotY: Math.PI / 2 + 0.08, mat: W.mat({ color: 0x161918, side: THREE.DoubleSide, roughness: 0.95 }), cast: true });
    W.plane({ w: 0.75, h: 1.25, x: -12.6, y: 1.72, z: -1.85, rotY: Math.PI / 2 - 0.06, mat: W.mat({ color: 0x121514, side: THREE.DoubleSide, roughness: 0.95 }), cast: true });

    // 东走廊 (+7.2 -> +16.0, z: +0.4..+2.9)
    W.plane({ w: 8.8, h: 2.6, x: 11.6, y: 0.002, z: 1.65, rotX: -Math.PI / 2, mat: floorMat });
    W.box({ x: 11.6, y: 0, z: 0.34, w: 8.8, h: 2.65, d: 0.12, mat: wallMat, cast: false });
    W.box({ x: 11.6, y: 0, z: 2.96, w: 8.8, h: 2.65, d: 0.12, mat: wallMat, cast: false });
    W.box({ x: 11.6, y: 2.62, z: 1.65, w: 8.8, h: 0.12, d: 2.65, mat: ceilMat, cast: false });
    W.box({ x: 15.95, y: 0, z: 1.65, w: 0.12, h: 2.65, d: 2.65, mat: corrDarkMat, cast: false });
    // 东走廊深处接触不良、偶尔微闪一下的昏黄坏声控灯与铁栅栏门影
    S.eastBulb = W.light({ type: 'point', color: 0xc87a32, intensity: 0, distance: 4.5, decay: 2.0, x: 13.6, y: 2.45, z: 1.65 });

    // 3. 四根粗大剥落绿墙裙混凝土承重立柱（围在粉笔圈外围暗影交界处，接住一缕微弱烛火侧光并向四周投出巨大扇形黑影）
    for (const [px, pz] of [[-3.15, -3.25], [3.15, -3.25], [-3.15, 3.35], [3.15, 3.35]]) {
      const col = W.box({ x: px, y: 0, z: pz, w: 0.54, h: HALL.h, d: 0.54, mat: wallMat, collide: true });
      const uv = col.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45, uv.getY(i));
      uv.needsUpdate = true;
    }
    // 天花板横纵混凝土大梁与乱拉下垂的黑电线
    for (const bz of [-3.25, 3.35]) W.box({ x: 0, y: HALL.h - 0.34, z: bz, w: 14.4, h: 0.34, d: 0.42, mat: ceilMat, cast: false });
    W.box({ x: 0.08, y: 2.38, z: 0.04, w: 0.014, h: 0.97, d: 0.014, color: 0x0b0c0e, cast: false });

    // 左前方承重柱背面斑驳的粉笔六人拉手圈残迹（隐在暗处，烛光晃动时依稀可辨）
    const chalkWallTex = W.canvasTex(512, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(205,208,196,0.28)'; c.lineWidth = 2.2;
      const cx = w * 0.52, cy = h * 0.52, R = h * 0.25;
      c.beginPath(); c.ellipse(cx, cy + 4, R * 1.15, R * 0.52, 0, 0, TAU); c.stroke();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + i / 6 * TAU, x = cx + Math.cos(a) * R * 1.15, y = cy + Math.sin(a) * R * 0.52;
        c.beginPath(); c.arc(x, y - 14, 3.6, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x, y + 1); c.moveTo(x - 6, y - 5); c.lineTo(x + 6, y - 5);
        c.moveTo(x, y + 1); c.lineTo(x - 4, y + 8); c.moveTo(x, y + 1); c.lineTo(x + 4, y + 8); c.stroke();
      }
    });
    W.plane({ w: 1.5, h: 0.75, x: -2.2, y: 1.48, z: -8.97, mat: W.mat({ map: chalkWallTex, transparent: true, alphaTest: 0.06, roughness: 0.92 }) });

    // 4. 高密度破败生活杂物：废弃水泥公共水池、生锈立管、翻倒搪瓷盆、蛇皮编织袋、散落湿报纸、破木桌烂板凳
    const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
    const woodList = [], metalList = [], sackList = [], m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
    const eul = new THREE.Euler();
    const part = (list, geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
      eul.set(rx, ry, rz, 'YXZ'); q4.setFromEuler(eul); v3.set(x, y, z); m4.compose(v3, q4, s3);
      geo.applyMatrix4(m4); list.push(geo);
    };
    const boxP = (list, w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => part(list, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, rx, ry, rz);

    // 北侧暗影里的水泥公共长水池与锈水管
    boxP(metalList, 3.4, 0.68, 0.65, -4.4, 0, -8.45, 0);
    for (const fx of [-5.4, -4.4, -3.4]) {
      boxP(metalList, 0.04, 1.35, 0.04, fx, 0.68, -8.82, 0);
      boxP(metalList, 0.04, 0.04, 0.18, fx, 1.12, -8.72, 0);
    }
    // 两侧立柱与墙根杂乱推挤的破旧木桌、翻倒板凳、烂木箱
    const oldTable = (x, z, ry, tilt = 0) => {
      const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
      let p2 = at(0, 0); boxP(woodList, 1.05, 0.045, 0.62, p2[0], 0.72, p2[1], ry, tilt);
      for (const [dx, dz] of [[-0.46, -0.25], [0.46, -0.25], [-0.46, 0.25], [0.46, 0.25]]) { p2 = at(dx, dz); boxP(woodList, 0.05, 0.72, 0.05, p2[0], 0, p2[1], ry); }
    };
    for (const [tx, tz, tr] of [[-5.6, -5.2, 0.4], [-6.1, 2.8, 1.48], [5.8, -4.6, -1.32], [5.5, 5.2, -0.65], [-1.8, 6.8, 3.05], [2.4, -6.9, 0.15]]) {
      oldTable(tx, tz, tr);
    }
    // 近圈暗影边缘翻倒的烂木方凳、破木条与鼓囊囊的蛇皮编织袋（在烛光边缘隐约露出破败杂物轮廓！）
    for (const [sx, sz, sr] of [[-2.45, -1.95, 0.7], [2.58, -1.72, -0.5], [-2.72, 1.88, 1.2], [2.35, 2.45, -1.1]]) {
      // 翻倒在地上的旧方凳
      boxP(woodList, 0.34, 0.34, 0.035, sx, 0.02, sz, sr, 0.12);
      boxP(woodList, 0.035, 0.035, 0.42, sx + 0.11, 0.04, sz + 0.16, sr);
      boxP(woodList, 0.035, 0.035, 0.42, sx - 0.11, 0.04, sz + 0.16, sr);
    }
    // 倚在承重柱脚下的鼓胀蛇皮编织袋与破纸箱
    for (const [bx, bz, s1, s2] of [[-2.82, -2.95, 0.42, 0.56], [-3.42, -2.78, 0.36, 0.44], [2.86, -2.92, 0.45, 0.52], [2.92, 3.02, 0.38, 0.48], [-2.85, 3.05, 0.44, 0.42]]) {
      const sg = new THREE.SphereGeometry(s1 * 0.55, 10, 8);
      sg.scale(1.15, s2 / (s1 * 0.8), 0.92);
      part(sackList, sg, bx, s2 * 0.38, bz, 0.1, bx, -0.08);
    }
    // 四面墙根竖向锈铁排水管
    for (const [px, pz] of [[-6.95, -6.8], [6.95, -6.8], [-6.95, 6.8], [6.95, 6.8]]) {
      boxP(metalList, 0.065, HALL.h, 0.065, px, 0, pz);
    }

    const flushBatch = (list, mat) => {
      if (!list.length) return;
      const geo = mergeGeometries(list, false);
      list.forEach((b) => b.dispose());
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      scene.add(m);
      W.disposers.push(() => geo.dispose());
    };
    flushBatch(woodList, woodPbrMat);
    flushBatch(metalList, rustMetalMat);
    flushBatch(sackList, W.mat({ map: fabricDiff, normalMap: fabricNor, color: 0x3b3830, roughness: 0.88 }));

    // 地面散落的浸湿旧报纸、翻倒的暗红搪瓷脸盆（紧贴烛光衰减边缘，打破空旷干净感）
    const newsTex = W.canvasTex(128, 96, (c, w, h) => {
      c.fillStyle = '#6e6a5e'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2d2c28'; c.fillRect(8, 8, w * 0.55, 10);
      for (let y = 24; y < h - 8; y += 7) c.fillRect(8, y, w - 16 - (y % 3) * 14, 2.5);
    });
    const newsMat = W.mat({ map: newsTex, roughness: 0.65, color: 0x7c786c });
    for (const [nx, nz, nr] of [[-1.78, -0.82, 0.42], [1.65, -1.18, -0.85], [-1.15, -1.92, 1.15], [1.92, 0.95, 0.28], [-2.12, 1.12, -0.54], [0.78, -2.24, 0.9]]) {
      W.plane({ w: 0.36, h: 0.26, x: nx, y: 0.004, z: nz, rotX: -Math.PI / 2, rotZ: nr, mat: newsMat });
    }
    // 积水边翻倒的圆弧旧红搪瓷脸盆与锈铁水桶（取代粗糙方盒）+ 高窗锈铁栅栏条
    const addCyl = (rt2, rb2, h2, seg, mat2, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const g2 = new THREE.CylinderGeometry(rt2, rb2, h2, seg);
      const m2 = new THREE.Mesh(g2, mat2);
      m2.position.set(x, y, z);
      if (rx || ry || rz) m2.rotation.set(rx, ry, rz, 'YXZ');
      m2.castShadow = true; m2.receiveShadow = true;
      scene.add(m2);
      W.disposers.push(() => g2.dispose());
      return m2;
    };
    const enamelRedM = W.mat({ color: 0x541614, roughness: 0.36, metalness: 0.18 });
    const enamelGreyM = W.mat({ color: 0x383e3c, roughness: 0.42, metalness: 0.25 });
    addCyl(0.145, 0.185, 0.095, 20, enamelRedM, 2.15, 0.048, -2.05, 0.08, 0.3, 0.05);
    addCyl(0.13, 0.165, 0.085, 18, enamelGreyM, -2.28, 0.043, 0.35, -0.06, 0.5, -0.09);
    addCyl(0.125, 0.10, 0.27, 16, enamelGreyM, -3.55, 0.125, -2.55, Math.PI * 0.47, 0.6, 0); // 承重柱旁翻倒的旧铁皮水桶
    // 两侧高处气窗锈铁栏杆（在冷蓝月光前投出斑驳铁窗暗影）
    for (const wxBar of [-6.95, 6.95]) {
      for (let bi = -2; bi <= 2; bi++) W.box({ x: wxBar, y: 2.72, z: -0.4 + bi * 0.18, w: 0.025, h: 0.52, d: 0.022, mat: rustMetalMat });
    }

    // 5. 并行预加载 SkeletonUtils、白衣女鬼与常客基底 VRM（提速 2.5 倍），并为女鬼粗麻寿衣注入扫描级织物法线与阴冷压暗
    S.wraith = null;
    const [skelMod, wVrmLoaded, aloofLoaded] = await Promise.all([
      import('three/addons/utils/SkeletonUtils.js'),
      loadVRM(W, MOMO_WRAITH_MODEL_URL, { pbr: true }).catch(() => null),
      loadVRM(W, MOMO_MODEL_URL, { pbr: true }).catch(() => null),
    ]);
    S.SkeletonUtils = skelMod;
    S.donorAloof = aloofLoaded;
    try {
      const wVrm = wVrmLoaded;
      if (wVrm) {
        wVrm.scene.traverse((m) => {
          if (!m.isMesh) return;
          [].concat(m.material).forEach((mat) => {
            if (!mat) return;
            const nm = String(mat.name || m.name || '');
            if (/Shroud|Tops|Cloth/i.test(nm)) {
              mat.normalMap = fabricNor;
              mat.roughnessMap = fabricRough;
              mat.normalScale = new THREE.Vector2(0.95, 0.95);
              mat.roughness = 0.95;
              mat.color.multiplyScalar(0.72);
              mat.needsUpdate = true;
            } else if (/Hair/i.test(nm)) {
              mat.roughness = 0.92;
              mat.needsUpdate = true;
            }
          });
        });
        const wRoot = new THREE.Group();
        wRoot.add(wVrm.scene);
        wRoot.visible = false;
        scene.add(wRoot);
        const H = wVrm.humanoid;
        const hipsNode = H?.getNormalizedBoneNode('hips');
        const hipBaseY = hipsNode ? hipsNode.position.y : 0.86;
        const setB = (n, x, y, z) => { const b = H?.getNormalizedBoneNode(n); if (b) b.rotation.set(x, y, z); };

        // 右手攥着的旧白手绢 3D 垂布
        const rHand = H?.getNormalizedBoneNode('rightHand');
        const handClothMat = W.mat({ color: 0x9c9588, roughness: 0.9, side: THREE.DoubleSide });
        const handCloth = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22, 2, 3), handClothMat);
        handCloth.position.set(0.02, -0.11, 0.02);
        handCloth.rotation.y = 0.4;
        handCloth.castShadow = true;
        if (rHand) rHand.add(handCloth);

        const settle = () => {
          try {
            wVrm.humanoid?.update();
            wRoot.updateMatrixWorld(true);
            wVrm.springBoneManager?.reset();
          } catch (e) { /* ignore */ }
        };
        const setCrouchBehindPose = () => {
          if (hipsNode) hipsNode.position.y = hipBaseY - 0.16;
          setB('leftUpperArm', 0.05, 0.04, -1.36);
          setB('rightUpperArm', 0.06, -0.04, 1.34);
          setB('leftLowerArm', -0.08, -0.10, 0);
          setB('rightLowerArm', -0.10, 0.12, 0);
          setB('leftUpperLeg', -0.26, 0, 0.03);
          setB('rightUpperLeg', -0.22, 0, -0.03);
          setB('leftLowerLeg', 0.44, 0, 0);
          setB('rightLowerLeg', 0.38, 0, 0);
          setB('spine', 0.24, 0, -0.05);
          setB('chest', 0.16, 0, 0.03);
          setB('neck', 0.22, 0, 0.08);
          setB('leftShoulder', 0, 0, -0.09);
          setB('head', 0.26, 0, -0.13);
        };
        setCrouchBehindPose();
        settle();

        const placeFacing = (x, z, px, pz) => {
          S.wraith.crouched = true;
          setCrouchBehindPose();
          W.dark(wRoot, 0.44);
          wRoot.position.set(x, 0, z);
          wRoot.rotation.y = Math.atan2(px - x, pz - z);
          settle();
        };

        let wt = 0;
        W.onTick((dt) => {
          if (!wRoot.visible) return;
          wt += dt;
          const qT = Math.floor(wt * 11) / 11; // 11Hz 抽帧骨骼量化顿挫
          if (S.wraith.crouched) {
            const headNode = H?.getNormalizedBoneNode('head');
            if (headNode) {
              headNode.rotation.set(
                0.26 + Math.sin(qT * 2.3) * 0.025,
                Math.sin(wt * 19.0) * 0.014,
                -0.14 + Math.cos(wt * 17.3) * 0.012
              );
            }
          } else {
            // 圈外暗影中四拍舞踏式左迈右拖跛行：双臂死垂，低头长发遮脸，烛光在背后投出 5 米拉长鬼影
            const K2 = S.kid;
            const ph = (K2 && K2.walking) ? Math.floor(K2.phase * 11) / 11 * Math.PI : 0;
            const stride = (K2 && K2.walking) ? Math.sin(ph) : 0;
            if (hipsNode) hipsNode.position.y = hipBaseY - 0.05 - Math.max(0, stride) * 0.035;
            setB('leftUpperLeg', -0.10 - Math.max(0, stride) * 0.42, 0, 0.02);
            setB('leftLowerLeg', 0.18 + Math.max(0, stride) * 0.52, 0, 0);
            setB('rightUpperLeg', 0.12 + Math.max(0, -stride) * 0.16, 0, -0.04); // 右赤足向后僵硬拖曳
            setB('rightLowerLeg', 0.14 + Math.max(0, stride) * 0.22, 0, 0);
            setB('spine', 0.16, Math.sin(ph) * 0.04, -0.06);
            setB('chest', 0.10, 0, -0.03);
            setB('leftShoulder', 0, 0, -0.09);
            setB('leftUpperArm', -0.08 + stride * 0.05, 0.02, -1.43);
            setB('rightUpperArm', -0.06 - stride * 0.04, -0.02, 1.41);
            setB('leftLowerArm', 0, -0.14, 0);
            setB('rightLowerArm', 0, 0.16, 0);
            setB('neck', 0.20, 0, 0.06);
            setB('head', 0.34 + Math.sin(qT * 2.1) * 0.02, Math.sin(wt * 18.0) * 0.01, -0.11);
          }
          if (handCloth) handCloth.visible = !!(S.kid && S.kid.hk && !S.wraith.crouched);
          try {
            wVrm.expressionManager?.setValue('wraithWhisper', 0.42 + 0.45 * Math.abs(Math.sin(wt * 18.5)));
          } catch (e) { /* ignore */ }
          wVrm.update(dt);
        });
        S.wraith = { vrm: wVrm, root: wRoot, handCloth, crouched: false, settle, placeFacing };
      }
    } catch (e) {
      S.wraith = null;
    }

    // 6. 地上的潮湿残缺粉笔圈与圈心唯一残烛（去掉旧版 4x4 像素方格光斑，改为真实柔和烛芯火苗与深衰减动态阴影）
    const ringTex = W.canvasTex(512, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const R = w * 0.42;
      for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = pass ? 'rgba(198,196,186,.68)' : 'rgba(180,178,168,.32)'; c.lineWidth = pass ? 2.6 : 1.4;
        let a = Math.random() * TAU;
        const end = a + TAU * 1.02;
        while (a < end) {
          const L = 0.10 + Math.random() * 0.38;
          c.beginPath();
          const r = R + (pass ? 0 : 2.5) + (Math.random() - 0.5) * 1.8;
          c.arc(w / 2, h / 2, r, a, a + L);
          c.stroke();
          a += L + Math.random() * 0.07; // 潮湿地面粉笔线断断续续
        }
      }
    });
    const ringW = RS * 2 / 0.84;
    W.plane({ w: ringW, h: ringW, x: 0, y: 0.005, z: 0, rotX: -Math.PI / 2, mat: W.mat({ map: ringTex, transparent: true, alphaTest: 0.12, color: 0xbab8b0, roughness: 0.9 }) });

    // 残破圆形旧铁碟上的立体融蜡流泪白蜡烛 + 焦黑烛芯（彻底告别正方体蜡烛与方底座）
    addCyl(0.088, 0.072, 0.012, 24, rustMetalMat, 0, 0.006, 0);
    const saucerRim = new THREE.TorusGeometry(0.086, 0.0055, 8, 24);
    const rimMesh = new THREE.Mesh(saucerRim, rustMetalMat);
    rimMesh.position.set(0, 0.012, 0); rimMesh.rotation.x = Math.PI / 2;
    scene.add(rimMesh); W.disposers.push(() => saucerRim.dispose());
    S.wax = W.mat({ color: 0xd0c0a6, emissive: 0x4e3316, roughness: 0.46 });
    const waxPool = addCyl(0.044, 0.052, 0.008, 18, S.wax, 0, 0.014, 0); waxPool.castShadow = false;
    const waxBody = addCyl(0.019, 0.021, 0.102, 18, S.wax, 0, 0.064, 0); waxBody.castShadow = false;
    // 凝固淌下的几道烛泪
    for (const [da, dh, dr] of [[0.4, 0.065, 0.020], [1.9, 0.048, 0.020], [3.5, 0.078, 0.020], [5.1, 0.042, 0.020]]) {
      const td = addCyl(0.0028, 0.0042, dh, 7, S.wax, Math.cos(da) * dr, 0.016 + dh / 2, Math.sin(da) * dr);
      td.castShadow = false;
    }
    const wickM = addCyl(0.0016, 0.0018, 0.014, 6, W.mat({ color: 0x120d0a }), 0, 0.119, 0, 0.08, 0, -0.06);
    wickM.castShadow = false;
    const flameTex = W.canvasTex(64, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const g1 = c.createRadialGradient(w / 2, h * 0.62, 2, w / 2, h * 0.56, w * 0.44);
      g1.addColorStop(0, 'rgba(255,246,214,0.98)');
      g1.addColorStop(0.45, 'rgba(255,176,76,0.78)');
      g1.addColorStop(1, 'rgba(255,110,24,0)');
      c.fillStyle = g1;
      c.beginPath(); c.moveTo(w / 2, 6); c.quadraticCurveTo(w * 0.86, h * 0.58, w / 2, h * 0.94); c.quadraticCurveTo(w * 0.14, h * 0.58, w / 2, 6); c.fill();
    });
    S.flame = await W.billboard({ frames: [flameTex], w: 0.048, h: 0.095, x: 0, y: 0.118, z: 0, unlit: true, cast: false });
    S.flame.mesh.material.transparent = true;
    S.flame.mesh.material.alphaTest = 0.02;
    S.flame.mesh.material.depthWrite = false;

    const glowTex = W.canvasTex(128, 128, (c, w, h) => {
      const g2 = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w * 0.48);
      g2.addColorStop(0, 'rgba(255,168,78,0.34)');
      g2.addColorStop(0.45, 'rgba(255,124,42,0.10)');
      g2.addColorStop(1, 'rgba(255,96,24,0)');
      c.fillStyle = g2; c.fillRect(0, 0, w, h);
    });
    S.glow = await W.billboard({ frames: [glowTex], w: 0.34, h: 0.34, x: 0, y: 0.02, z: 0, unlit: true, cast: false });
    S.glow.mesh.material.transparent = true;
    S.glow.mesh.material.alphaTest = 0;
    S.glow.mesh.material.depthWrite = false;
    S.glow.mesh.material.blending = THREE.AdditiveBlending;

    S.candle = W.light({
      type: 'point', color: 0xff9a48, intensity: LIGHT[0].cand,
      distance: 8.8, decay: 1.65,
      x: CANDLE.x, y: 0.25, z: CANDLE.z,
      shadow: 1024, seeR: 5.5,
    });
    S.candle.shadow.bias = -0.0028;
    // 地面烛火漫射补光（不投阴影，模拟潮湿水磨石地面对围坐者膝头与下摆的微弱暖反射）
    S.candleBounce = W.light({
      type: 'point', color: 0xd9742a, intensity: 1.8,
      distance: 4.6, decay: 1.85,
      x: 0, y: 0.52, z: 0,
    });
    // 高处锈铁栏杆气窗渗入的雨夜冷蓝月光（从侧上方斜掠四根剥落绿墙裙承重立柱正面与远处北墙水池轮廓，地面暗角与两侧走廊依旧死黑）
    for (const [wx2, wz2, tx2, tz2, inten] of [
      [-5.8, -0.4, -3.15, -3.25, 15.5],
      [5.8, -0.4, 3.15, -3.25, 15.5],
      [0.0, -2.5, -1.6, -8.6, 11.0],
    ]) {
      W.light({
        type: 'spot', color: 0x43608e, intensity: inten, distance: 13.5, angle: 0.62, penumbra: 0.86, decay: 1.45,
        x: wx2, y: 3.05, z: wz2, target: [tx2, 1.25, tz2],
      });
    }

    // 7. 基于并行加载好的真实人体基底模型，预采样「抱膝深低头」「僵直垂手低头」「侧瞥」「仰头死盯」四组真实 55 骨坐姿！
    const makePoseBank = (vrm) => {
      if (!vrm) return null;
      const sitLegs = (setB, hipN, hipY0) => {
        if (hipN) hipN.position.set(0, hipY0 - 0.53, 0);
        setB('leftUpperLeg', 1.34, 0.14, -0.06);
        setB('rightUpperLeg', 1.34, -0.14, 0.06);
        setB('leftLowerLeg', -1.56, 0, 0);
        setB('rightLowerLeg', -1.56, 0, 0);
        setB('leftFoot', 0.18, 0, 0);
        setB('rightFoot', 0.18, 0, 0);
      };
      // 注意：VRM 0.x 归一化骨的腿部前抬与 muto3d 的 sit 一致（muto3d: leftUpperLeg = -1.45, leftLowerLeg = +1.50, spine = +0.16, head = +0.32！）
      const sitBase = (setB, hipN, hipY0) => {
        if (hipN) hipN.position.set(0, hipY0 - 0.46, 0);
        setB('leftUpperLeg', -1.36, 0.10, 0.04);
        setB('rightUpperLeg', -1.36, -0.10, -0.04);
        setB('leftLowerLeg', 1.48, 0, 0);
        setB('rightLowerLeg', 1.48, 0, 0);
        setB('leftFoot', -0.12, 0, 0);
        setB('rightFoot', -0.12, 0, 0);
      };
      void sitLegs;
      return {
        bowed: captureHumanoidRawPose(vrm, (setB, hipN, hipY0) => {
          sitBase(setB, hipN, hipY0);
          setB('spine', 0.28, 0, 0);
          setB('chest', 0.18, 0, 0);
          setB('leftShoulder', 0, 0, -0.06);
          setB('rightShoulder', 0, 0, 0.06);
          // 精确逆运动学解算：双肘自然贴肋下垂，手腕内收掌心朝下平搭在自己双膝上！
          setB('leftUpperArm', -0.20, -0.20, -1.40);
          setB('rightUpperArm', -0.20, 0.20, 1.40);
          setB('leftLowerArm', 0.0, -1.05, -0.30);
          setB('rightLowerArm', 0.0, 1.05, 0.30);
          setB('leftHand', 1.05, 0, -0.18);
          setB('rightHand', 1.05, 0, 0.18);
          setB('neck', 0.28, 0, 0);
          setB('head', 0.48, 0, 0); // 深深低头，重力解算后的 3D 发丝自然垂落遮住面孔
        }),
        limp: captureHumanoidRawPose(vrm, (setB, hipN, hipY0) => {
          sitBase(setB, hipN, hipY0);
          setB('spine', 0.24, 0, -0.03);
          setB('chest', 0.16, 0, 0);
          setB('leftUpperArm', -0.16, -0.15, -1.42);
          setB('rightUpperArm', -0.16, 0.15, 1.42);
          setB('leftLowerArm', 0.0, -0.92, -0.26);
          setB('rightLowerArm', 0.0, 0.92, 0.26);
          setB('leftHand', 1.02, 0, -0.15);
          setB('rightHand', 1.02, 0, 0.15);
          setB('neck', 0.30, 0, 0.05);
          setB('head', 0.50, 0, -0.08);
        }),
        halfTurn: captureHumanoidRawPose(vrm, (setB, hipN, hipY0) => {
          sitBase(setB, hipN, hipY0);
          setB('spine', 0.20, 0.16, 0);
          setB('chest', 0.12, 0.14, 0);
          setB('leftUpperArm', -0.20, -0.20, -1.40);
          setB('rightUpperArm', -0.20, 0.20, 1.40);
          setB('leftLowerArm', 0.0, -1.02, -0.28);
          setB('rightLowerArm', 0.0, 1.02, 0.28);
          setB('leftHand', 1.05, 0, -0.18);
          setB('rightHand', 1.05, 0, 0.18);
          setB('neck', 0.12, 0.28, 0);
          setB('head', 0.14, 0.36, -0.06);
        }),
        lookUp: captureHumanoidRawPose(vrm, (setB, hipN, hipY0) => {
          sitBase(setB, hipN, hipY0);
          setB('spine', 0.14, 0, 0);
          setB('chest', 0.08, 0, 0);
          setB('leftUpperArm', -0.20, -0.20, -1.40);
          setB('rightUpperArm', -0.20, 0.20, 1.40);
          setB('leftLowerArm', 0.0, -1.04, -0.28);
          setB('rightLowerArm', 0.0, 1.04, 0.28);
          setB('leftHand', 1.05, 0, -0.18);
          setB('rightHand', 1.05, 0, 0.18);
          setB('neck', -0.10, 0, 0);
          setB('head', -0.16, 0, -0.07);
        }),
      };
    };
    S.aloofSeatedPoses = makePoseBank(S.donorAloof);
    S.wraithSeatedPoses = makePoseBank(S.wraith?.vrm);
    // 复原 S.wraith 默认俯身立姿，准备开局绕圈
    if (S.wraith) S.wraith.placeFacing(0, -RW, 0, RS);
    if (S.wraith) { S.wraith.crouched = false; S.wraith.root.visible = false; }

    // 围坐的常驻观众与「在吗」：全部采用真实 55 骨蒙皮 3D 人物
    for (const p of people) {
      if (p.me) continue;
      const look = LOOK[p.name] || { hairStyle: 'plain', h: 0.94, body: '#232830', skin: '#4a433d' };
      p.look = look;
      await makeSeated(W, p, look);
    }

    // 8. 圈外绕圈的「它」：优先直接驱动 3D 白衣女鬼实体在暗处跛行（压暗至逆光剪影亮度，只让烛火勾出破白裙摆与5米长影）；无 VRM 时退回 3D 黑影替身
    const fallbackWalker = new THREE.Group();
    if (!S.wraith) {
      const fbP = { blank: true };
      build3DSeatedHuman(W, fbP, { hairStyle: 'long', h: 1.15, body: '#12151a' });
      fbP.tag.remove();
      fallbackWalker.add(fbP.rig);
      scene.add(fallbackWalker);
    }
    S.kid = {
      ang: 0.25, x: Math.cos(0.25) * RW, z: Math.sin(0.25) * RW, vx: 0, vz: 0,
      hk: true, walking: false, face: false, phase: 0, dir: 1, vis: true,
      bb: {
        pos: new THREE.Vector3(0, 0, -RW),
        show: (v) => {
          if (S.wraith) {
            if (!S.wraith.crouched) S.wraith.root.visible = !!v;
          } else {
            fallbackWalker.visible = !!v;
          }
        },
      },
    };

    // 掉在地上的旧脏白手绢
    const clothTex = W.canvasTex(64, 48, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#bfb8a8'; c.strokeStyle = '#6e221c'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(4, 14); c.bezierCurveTo(16, 6, 24, 16, 32, 11); c.bezierCurveTo(42, 6, 52, 6, 60, 14);
      c.lineTo(56, 34); c.bezierCurveTo(48, 40, 40, 32, 32, 38); c.bezierCurveTo(20, 44, 10, 42, 6, 34); c.closePath(); c.fill(); c.stroke();
    });
    S.cloth = W.plane({ w: 0.30, h: 0.22, x: 0, y: 0.008, z: 0, rotX: -Math.PI / 2, mat: W.mat({ map: clothTex, alphaTest: 0.35, roughness: 0.9 }) });
    S.cloth.visible = false;

    // 坐着的你（第一人称相机）
    S.pl = createPlayer(W, { x: 0, z: RS, yaw: 0, eye: EYE_SIT, speed: 0.001, touch: false, bob: 0, turnSpeed: 1.5 });
    S.pl.locked = true; S.pl.steps = false; S.pl.pitch = -0.10;
    W.onTick(preTick); W.ticks.unshift(W.ticks.pop());
    W.onTick(postTick);
    placeSeats();
    seatCam(people.indexOf(me));
    S.W = W;
  }

  async function makeSeated(W, p, look) {
    buildRealSkinnedSeatedHuman(W, p, look);
  }
  function placeSeats() {
    const n = people.length;
    people.forEach((p, i) => { p.ang = Math.PI / 2 + (i / n) * TAU; p.x = Math.cos(p.ang) * RS; p.z = Math.sin(p.ang) * RS; });
  }
  const seatYaw = (a) => Math.atan2(Math.cos(a), Math.sin(a));
  function seatCam(i) {
    const p = people[i], pl = S.pl;
    pl.teleport(p.x * 1.0, p.z * 1.0, seatYaw(p.ang), -0.10);
    pl.eye = EYE_SIT;
    S.seatYaw = seatYaw(p.ang);
  }

  // ---- 每一帧：控制器之前（坐着限制转头 / 第 3 轮绕圈）
  const walk3 = { on: false, ang: Math.PI / 2, v: 0, dirS: 0, drag: 0, dragP: 0, bobPh: 0, dist: 0 };
  function preTick(dt) {
    const pl = S.pl;
    if (S.mode === 'seat' && S.clampOn !== false) {
      const d = adiff(pl.yaw, S.seatYaw);
      if (Math.abs(d) > LOOK_LIM) pl.yaw = S.seatYaw + Math.sign(d) * LOOK_LIM;
      pl.pitch = clamp(pl.pitch, -0.75, 0.6);
    } else if (S.mode === 'walk') {
      const w = walk3;
      const sp = w.auto ? 0.36 : 0.52;
      const da = w.v * sp * dt;
      w.ang += da;
      w.moving = Math.abs(w.v) > 0.01;
      w.dirS = lerp(w.dirS, w.v ? -Math.sign(w.v) : w.dirS * 0.98, 1 - Math.exp(-dt * 3));
      const x = Math.cos(w.ang) * RP, z = Math.sin(w.ang) * RP;
      const yaw = seatYaw(w.ang) - w.dirS * 0.32 + w.drag;
      pl.pos.set(x, 0, z); pl.yaw = yaw; pl.pitch = -0.36 + w.dragP;
      w.dist += Math.abs(da) * RP;
      if (w.moving) w.bobPh += Math.abs(da) * RP / 0.7 * Math.PI;
      w.bob = lerp(w.bob || 0, w.moving ? 1 : 0, 1 - Math.exp(-dt * 6));
      pl.eye = (w.eye || EYE_STAND) + Math.abs(Math.sin(w.bobPh)) * 0.03 * w.bob;
      pl.roll = Math.sin(w.bobPh) * 0.006 * w.bob;
      if (w.dist > 0.7) { w.dist = 0; ownStep(); }
    }
  }

  // ---- 控制器之后：更新 3D 围坐人影姿态/呼吸/转头、圈外 3D 女鬼跛行、东走廊坏声控灯微闪、水房滴水实录声效与蜡烛摇曳
  const _v = new THREE.Vector3(), _r = new THREE.Vector3();
  let flick = 1, flickT = 0, gutter = null, nextDrip = 3.2, nextBulb = 5.5, ambTimer = 0;
  function postTick(dt, t) {
    const W = S.W, cam = W.camera;
    cam.updateMatrixWorld();
    _r.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const cx = cam.position.x, cz = cam.position.z;

    // 筒子楼环境实录声效与远景黑走廊坏灯闪烁
    ambTimer += dt;
    if (ambTimer > nextDrip && !S.out) {
      nextDrip = ambTimer + 4.4 + Math.random() * 4.2;
      if (W.sfx && WW.audio?.started) W.sfx('drip', new THREE.Vector3(-4.4, 0.8, -8.3), { gain: -13, rate: 0.85 + Math.random() * 0.25 });
    }
    if (S.eastBulb) {
      if (ambTimer > nextBulb && !S.out) {
        if (ambTimer > nextBulb + 0.16) { S.eastBulb.intensity = 0; nextBulb = ambTimer + 6.0 + Math.random() * 6.5; }
        else S.eastBulb.intensity = Math.random() > 0.35 ? 0.36 : 0.04;
      } else {
        S.eastBulb.intensity = 0;
      }
    }

    // 蜡烛：慢慢晃动，偶尔被走廊穿堂阴风吹得一抖
    flickT -= dt;
    if (flickT <= 0) { flickT = 0.05 + Math.random() * 0.11; flick = lerp(flick, 0.84 + Math.random() * 0.24, 0.6); if (Math.random() < 0.025) flick = 0.56; }
    let gk = 1;
    if (gutter) { const k = (performance.now() - gutter.t0) / 900; if (k >= 1) gutter = null; else gk = [0.12, 0.88, 0.04, 0.56, 0.08, 0.68, 0.38, 1][Math.floor(k * 8)]; }
    const L = LIGHT[lightK];
    S.candle.intensity = S.out ? 0 : L.cand * flick * gk;
    if (S.candleBounce) S.candleBounce.intensity = S.out ? 0 : (L.cand * 0.17 * flick * gk);
    S.flame.show(!S.out); S.glow.show(!S.out);
    if (S.out && S.wax.emissive) S.wax.emissive.setHex(0x030202);
    S.glow.mesh.scale.setScalar(0.85 + flick * 0.16 * gk);
    S.flame.mesh.scale.set(0.88 + flick * 0.12, 0.82 + flick * 0.26, 1);

    // 更新每一个 3D 围坐人影（位置、朝向圈心、呼吸起伏、以及第 3 轮齐刷刷转头 / 空白替身死盯玩家）
    const rect = W.canvas.getBoundingClientRect(), hr = W.hud.getBoundingClientRect();
    for (const p of people) {
      if (p.me || !p.rig) continue;
      let y = 0;
      if (p.hop) { const k = (g.now() - p.hop) / 840; if (k >= 1) p.hop = 0; else y = Math.abs(Math.sin(k * TAU)) * 0.09; }
      const lean = p.turned ? 0.06 : 0;
      const tx = cx - p.x, tz = cz - p.z, td = Math.hypot(tx, tz) || 1;
      const px = p.x + tx / td * lean, pz = p.z + tz / td * lean;
      p.rig.position.set(px, y, pz);

      const baseYaw = Math.atan2(CANDLE.x - px, CANDLE.z - pz); // 默认面朝圈心蜡烛
      const camYaw = Math.atan2(cx - px, cz - pz);
      let bodyYaw = baseYaw;
      let neckYaw = 0;
      let neckPitch = 0.62; // 默认深深低头，整张脸埋进逆光阴影

      if (p.turned || p.faceMe) {
        // 第 3 轮齐刷刷转向你、或空白替身一直把脸对着你！
        bodyYaw = camYaw;
        neckPitch = 0.14;
      } else if (p.forceFrame === 2) {
        // 坐在你旁边侧着脸
        bodyYaw = baseYaw;
        neckYaw = 0.22;
        neckPitch = 0.44;
      } else if (p.forceFrame === 3) {
        // 脖子咯吱先转一半停住
        bodyYaw = lerp(baseYaw, camYaw, 0.35);
        neckYaw = adiff(camYaw, bodyYaw) * 0.58;
        neckPitch = 0.24;
      }

      p.rig.rotation.y = bodyYaw;
      if (p.bones && p.poseBank) {
        let targetPose = p.poseBank[p.poseKey] || p.poseBank.bowed;
        if (p.turned || p.faceMe) targetPose = p.poseBank.lookUp;
        else if (p.forceFrame === 3) targetPose = p.poseBank.halfTurn;
        if (p._appliedPose !== targetPose) {
          p._appliedPose = targetPose;
          for (const bName in targetPose.quats) {
            if (p.bones[bName]) p.bones[bName].quaternion.copy(targetPose.quats[bName]);
          }
        }
        // 真实微弱脊背呼吸起伏（「在吗」与空白替身完全没有呼吸，死一般静止）
        if (!p.noBreath && p._appliedPose) {
          const sp = Object.values(p.bones).find((b) => /C_Chest$/i.test(b.name));
          const baseQ = p._appliedPose.quats[sp?.name];
          if (sp && baseQ) {
            const br = Math.sin(t * 1.65 + p.breathSeed) * 0.014;
            sp.quaternion.copy(baseQ);
            sp.rotateX(br);
          }
        }
      }

      // 头顶名牌（柔和低调暗灰，绝不刺眼）
      _v.set(px, y + p.h * 0.92 + 0.10, pz).project(cam);
      const on = _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05 && !S.tagsOff;
      p.tag.classList.toggle('off', !on);
      if (on) p.tag.style.transform = `translate(${((_v.x + 1) / 2 * rect.width + rect.left - hr.left).toFixed(1)}px,${((1 - _v.y) / 2 * rect.height + rect.top - hr.top).toFixed(1)}px) translate(-50%,-100%)`;
    }

    // 更新圈外绕圈的 3D 实体 K
    const K = S.kid;
    if (K) {
      K.bb.pos.set(K.x, 0, K.z);
      if (S.wraith && !S.wraith.crouched) {
        S.wraith.root.visible = !!K.vis;
        if (K.vis) {
          W.dark(S.wraith.root, K.face ? 0.44 : 0.24); // 圈外绕行时压暗成深渊鬼影，只露裙摆边缘与地面长影
          S.wraith.root.position.set(K.x, 0, K.z);
          if (K.face) {
            S.wraith.root.rotation.y = Math.atan2(cx - K.x, cz - K.z);
          } else if (Math.hypot(K.vx, K.vz) > 1e-4) {
            S.wraith.root.rotation.y = Math.atan2(K.vx, K.vz);
          }
        }
      }
    }
    for (const f of frameFns) { try { f(dt); } catch (e) { console.warn(e); } }
    karaokeTick();
  }
  const frameFns = new Set();

  // ================================================================== 开 3D（不行就 null → 2D）
  const M = await mount(g, { title: TX.title || '丢手绢', build, minFps: 18, world: { hd: true, fog: 0.105, fogColor: 0x010203, ambient: LIGHT[0].amb, ambientColor: 0x0b101a, hfov: 78 } });
  if (!M) return null;
  const { world: W, P } = M;
  const B = P.body;
  B.style.setProperty('--tb', (phoneish ? 104 : 116) + 'px');
  const ambient = W.scene.children.find((x) => x.isAmbientLight);
  function setLight(k, lift = 0) { lightK = clamp(k, 0, LIGHT.length - 1); const L = LIGHT[clamp(lightK - lift, 0, LIGHT.length - 1)]; if (ambient) ambient.intensity = L.amb; W.post.uGain.value = L.gain; }
  setLight(0);
    G._vr = { W, kind: 'hanky', S, people, walk3, get phase() { return S.phase; }, get target() { return S.target ? S.target.name || '(blank)' : null; } };
  g.onEnd(() => { if (G._vr && G._vr.W === W) G._vr.kind = 'hanky:done'; });
  S.phase = 'intro';
  // 走字
  const lyric = el('div', { class: 'wwg-hk-lyric', 'aria-hidden': 'true' });
  const lyr = [...CHANT].map((ch) => el('span', { text: ch }));
  lyric.append(...lyr);
  const lySpans = lyr.filter((s) => s.textContent !== '，');
  B.append(lyric);
  let grainURL = '';
  try {
    const c = doc.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const im = x.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = Math.random() * 46; }
    x.putImageData(im, 0, 0); grainURL = c.toDataURL();
  } catch (e) { /* ignore */ }

  // ================================================================== 声音（2D 版同一套，位置换成 3D 里真正的位置）
  const AU = () => (WW.audio && WW.audio.started ? WW.audio : null);
  function real(name, o2, fb) {
    const au = AU();
    if (au && au.sfx && realOk[name] !== false) { const h = au.sfx(name, o2 || {}); if (h) return h; }
    if (fb) fb();
    return null;
  }
  // 放在屋里某个位置（世界坐标）：W.sfx 按相机换算成听的人坐标
  function realAt(name, pos, o2 = {}, fb) {
    const au = AU();
    if (au && au.sfx && realOk[name] !== false) { const h = W.sfx(name, pos, o2); if (h) return h; }
    if (fb) fb();
    return null;
  }
  const thudFb = (gain) => A.synth.thud().then((b) => { if (b && g.alive) A.play(b, { close: true, pan: 0.0001, gain }); });
  function hit(o2) {
    const au = AU();
    if (au && au.sting) { try { au.sting({ gain: o2.gain, pre: 0, dur: o2.dur }); return; } catch (e) { /* fall through */ } }
    if (au && au.sfx && realOk.sting_hit !== false) { au.sfx('sting_hit', { gain: o2.gain }); return; }
    thudFb(o2.gain + 4);
  }
  let cutOn = false;
  function silence(on) {
    if (on) { const au = AU(); if (au && au.cut) { try { au.cut('silence'); cutOn = true; } catch (e) { /* ignore */ } } return; }
    if (!cutOn) return;
    cutOn = false;
    try { const c = WW.audio?.state?.()?.cut; if (!c || c === 'silence') WW.audio.cut('restore'); } catch (e) { /* ignore */ }
  }
  g.onEnd(() => silence(false));
  let stepI = 0;
  // 它的脚步：小孩，轻一点快一点；离你近、在你身后的时候更常踩响地板
  function stepAt(x, z) {
    const pos = { x, y: 0.04, z };
    const rel = W.rel(pos), d = Math.hypot(rel.x, rel.y, rel.z);
    const au = AU();
    if (au && au.sfx && realOk.step_real !== false) {
      W.sfx('step_real', pos, { gain: -3, rate: 1.08 + Math.random() * 0.08 });
      const near = rel.z > 0.1 && d < 1.4;
      if (Math.random() < (near ? 0.35 : 0.1)) W.sfx('creak_real', pos, { gain: -11, delay: 0.06 + Math.random() * 0.05, rate: 0.95 + Math.random() * 0.1 });
      return;
    }
    const gain = Math.min(3, -3 - 20 * Math.log10(Math.max(0.5, d)));
    const behindish = rel.z > 0.15, pan = clamp(rel.x / Math.max(0.6, Math.hypot(rel.x, rel.z)), -0.9, 0.9);
    A.synth.step(stepI++).then((b) => { if (!g.alive || !b) return; if (behindish) A.play(b, { behind: true, behindSide: pan * 0.6, gain: gain - 9 }); else A.play(b, { pan: pan || 0.0001, gain: gain - 11, raw: true }); });
  }
  function ownStep() {
    const au = AU();
    if (au && au.sfx && realOk.step_real !== false) { au.sfx('step_real', { pos: { x: (stepI++ % 2 ? 0.08 : -0.08), y: -1.3, z: 0.06 }, gain: -10, rate: 0.9 + Math.random() * 0.06 }); return; }
    A.synth.step(stepI++).then((b) => { if (b && g.alive) A.play(b, { pan: 0.0001, gain: -16, raw: true }); });
  }
  // 八音盒
  const mb = { kind: null, h: null, gen: 0 };
  let musT0 = 0, slowBuf = null;
  async function getBuf(kind) {
    const src = await sndP[kind];
    if (!src || kind !== 'slow') return src;
    if (slowBuf) return slowBuf;
    try {
      const sr = src.sampleRate, L = Math.round(MUSIC.slow.L * sr), d0 = src.getChannelData(0);
      let off = 0; while (off < 4000 && off < d0.length && Math.abs(d0[off]) < 1e-4) off++;
      if (off >= 4000) off = 0;
      const out = A.ctx().createBuffer(src.numberOfChannels, L * 2, sr);
      for (let c = 0; c < src.numberOfChannels; c++) { const s = src.getChannelData(c).subarray(off, off + L), dst = out.getChannelData(c); dst.set(s, 0); dst.set(s, L); }
      slowBuf = out;
    } catch (e) { slowBuf = src; }
    return slowBuf;
  }
  function stopMusic() { mb.gen++; mb.kind = null; const h = mb.h; mb.h = null; try { h?.stop?.(); } catch (e) { /* ignore */ } }
  async function startMusic(kind, off = 0) {
    stopMusic();
    const gen = mb.gen;
    mb.kind = kind;
    const buf = await getBuf(kind);
    if (!buf || gen !== mb.gen || !g.alive) return;
    const go = async (from) => {
      const h = await g.track(from > 0.01 ? A.slice(buf, from) : buf, { gain: kind === 'slow' ? -1 : 0 });
      if (!h) return;
      if (gen !== mb.gen) { h.stop(); return; }
      mb.h = h; musT0 = g.now() - from * 1000;
      h.ended.then(() => { if (gen === mb.gen && mb.h === h && g.alive) go(0); });
    };
    await go(off);
    karaoke.on = true; karaoke.kind = kind;
  }
  function musicSkip(times = 2, back = 0.26) {
    if (!mb.h || !mb.kind) return;
    const kind = mb.kind, pos = (g.now() - musT0) / 1000, from = Math.max(0, pos - back);
    const jump = () => { if (!g.alive || mb.kind !== kind) return; startMusic(kind, from); real('cd_tick', { gain: -3 }); };
    jump();
    for (let i = 1; i < times; i++) g.later(i * back * 1000, jump);
  }
  function hardStop(gain = -11) {
    karaoke.on = false;
    stopMusic();
    silence(true);
    sndP.stop.then((b) => { if (b && g.alive) A.play(b, { gain, pan: 0.0001 }); });
  }
  g.onEnd(stopMusic);
  function karaokeTick() {
    if (!karaoke.on || !mb.h) return;
    const M2 = MUSIC[karaoke.kind];
    const t = ((g.now() - musT0) / 1000) % M2.L, beat = t * M2.bpm / 60;
    const start = LINE_STARTS.filter((b) => b <= beat + 1e-6).pop() ?? 0;
    const on = new Set(SYL.filter((s) => s.beat >= start - 1e-6 && s.beat <= beat).map((s) => s.i));
    const key = [...on].join(',');
    if (key === karaoke.key) return;
    karaoke.key = key;
    lySpans.forEach((s, i) => s.classList.toggle('on', on.has(i)));
  }
  function karaokeReset() { karaoke.key = ''; lySpans.forEach((s) => s.classList.remove('on')); }
  function clothSound(pos, behind) {
    const au = AU();
    if (au && realOk.cloth_drop !== false) {
      if (behind && au.clothDrop) { au.clothDrop({ side: 'right', gain: 6 }); return; }
      if (au.sfx) { W.sfx('cloth_drop', pos, { gain: 2 }); return; }
    }
    A.synth.cloth().then((b) => {
      if (!b || !g.alive) return;
      if (behind) { A.play(b, { behind: true, gain: 4 }); A.vibrate([30, 40, 30]); return; }
      const rel = W.rel(pos), d = Math.hypot(rel.x, rel.z);
      A.play(b, { gain: Math.min(8, 2 - 20 * Math.log10(Math.max(0.5, d))) - 8, pan: clamp(rel.x / Math.max(0.6, d), -0.8, 0.8) || 0.0001, raw: true });
    });
  }

  // ================================================================== 它走路
  const K = S.kid;
  const ringXZ = (a, r = RW) => [Math.cos(a) * r, Math.sin(a) * r];
  function setKid(x, z) { K.vx = x - K.x; K.vz = z - K.z; K.x = x; K.z = z; }
  setKid(...ringXZ(K.ang)); K.vx = K.vz = 0;
  function walk(a0, a1, sp, o2 = {}) {
    return new Promise((res) => {
      const dur = Math.abs(a1 - a0) / sp * 1000, t0 = g.now();
      let nextStep = 0;
      K.walking = true;
      const f = () => {
        if (!g.alive) { frameFns.delete(f); res(); return; }
        const k = Math.min(1, (g.now() - t0) / dur);
        const e = o2.ease === false ? k : (k < 0.82 ? k * 0.94 / 0.82 : 0.94 + (1 - Math.pow(1 - (k - 0.82) / 0.18, 2)) * 0.06);
        const a = a0 + (a1 - a0) * e;
        K.ang = a; setKid(...ringXZ(a));
        const el2 = g.now() - t0;
        K.phase = el2 / 340;
        if (el2 >= nextStep && k < 1) { nextStep = el2 + 340; stepAt(K.x, K.z); }
        if (o2.onAng) o2.onAng(a);
        if (k >= 1) { frameFns.delete(f); K.walking = false; res(); }
      };
      frameFns.add(f);
    });
  }
  function walkTo(x1, z1, ms) {
    return new Promise((res) => {
      const x0 = K.x, z0 = K.z, t0 = g.now(); let nextStep = 0;
      K.walking = true;
      const f = () => {
        if (!g.alive) { frameFns.delete(f); res(); return; }
        const k = Math.min(1, (g.now() - t0) / ms);
        setKid(lerp(x0, x1, k), lerp(z0, z1, k));
        const el2 = g.now() - t0; K.phase = el2 / 340;
        if (el2 >= nextStep && k < 1) { nextStep = el2 + 340; stepAt(K.x, K.z); }
        if (k >= 1) { frameFns.delete(f); K.walking = false; res(); }
      };
      frameFns.add(f);
    });
  }
  function clothAt(target) {
    const r = RS + 0.34;
    const x = Math.cos(target.ang) * r, z = Math.sin(target.ang) * r;
    S.cloth.position.set(x, 0.008, z); S.cloth.rotation.set(-Math.PI / 2, 0, target.ang + 0.6, 'YXZ'); S.cloth.visible = true;
    return { x, y: 0.02, z };
  }
  // 相机动画：坐 → 站、回头之类。to = {x,z,eye,yaw,pitch}
  function camTo(to, ms) {
    const pl = S.pl, fr = { x: pl.pos.x, z: pl.pos.z, eye: pl.eye, yaw: pl.yaw, pitch: pl.pitch };
    const dy = adiff(to.yaw != null ? to.yaw : fr.yaw, fr.yaw);
    const t0 = g.now();
    return new Promise((res) => {
      const f = () => {
        const k = clamp((g.now() - t0) / ms, 0, 1), e = k * k * (3 - 2 * k);
        if (to.x != null) { pl.pos.x = lerp(fr.x, to.x, e); pl.pos.z = lerp(fr.z, to.z, e); }
        if (to.eye != null) pl.eye = lerp(fr.eye, to.eye, e);
        pl.yaw = fr.yaw + dy * e;
        if (to.pitch != null) pl.pitch = lerp(fr.pitch, to.pitch, e);
        if (k >= 1 || !g.alive) { frameFns.delete(f); res(); }
      };
      frameFns.add(f);
    });
  }
  const aimAt = (fx, fy, fz, from) => { const p = from || S.pl.pos, e = from ? from.eye : S.pl.eye; const dx = fx - p.x, dz = fz - p.z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(fy - e, Math.hypot(dx, dz)) }; };

  // ================================================================== 回头的按钮（3 秒），↓ 也行
  function turnButton(ms = 3000) {
    return new Promise((res) => {
      const C = 2 * Math.PI * 70;
      const btn = el('button', { class: 'wwg-hk-turn', type: 'button', html: `<svg viewBox="0 0 148 148"><circle cx="74" cy="74" r="70" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>${TX.turn || '回头'}${phoneish ? '' : '<small>↓</small>'}` });
      B.append(btn);
      const circ = btn.querySelector('circle');
      const t0 = g.now();
      let done = false;
      const fin = (v) => { if (done) return; done = true; btn.remove(); window.removeEventListener('keydown', onK, true); res(v); };
      const onK = (e) => { if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S' || e.key === ' ') { e.preventDefault(); fin(true); } };
      window.addEventListener('keydown', onK, true);
      btn.addEventListener('click', (e) => { e.stopPropagation(); fin(true); });
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      const f = () => { if (done) return; if (!g.alive) return fin(false); const k = (g.now() - t0) / ms; circ.setAttribute('stroke-dashoffset', String(C * Math.min(1, k))); if (k >= 1) fin(false); else requestAnimationFrame(f); };
      f();
      g.onEnd(() => fin(false));
    });
  }
  const say = (u, t, ms = 0) => g.later(ms, () => { if (g.present(u)) g.viewer(u, t); });
  function bubble(p, text, ms = 2600) {
    const b = el('div', { class: 'wwg-hk-bub', text });
    p.tag.append(b);
    g.later(ms, () => b.remove());
    g.onEnd(() => b.remove());
    return b;
  }
  // ================================================================== 吓人的画面（2D 版同一套 WW.fx.hit）
  const grainEl = () => { const d = el('div', { class: 'gr' }); if (grainURL) d.style.backgroundImage = `url(${grainURL})`; return d; };
  const hitFrame = () => (pageWide() ? null : P.root);
  const frameRect = () => (pageWide() ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : P.root.getBoundingClientRect());
  function coverPt(w, h, iw, ih, p, f) {
    const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s, ox = (w - dw) * p[0], oy = (h - dh) * p[1];
    return [(ox + f[0] * dw) / w * 100, (oy + f[1] * dh) / h * 100];
  }
  function aim(im) {
    const F = focusOf(im.src), r = frameRect();
    const iw = im.naturalWidth || 1, ih = im.naturalHeight || 1;
    if (F.w && r.height > r.width * 1.1 && iw > ih) {
      const Wd = 100 / F.w[1], left = -(F.w[0] - F.w[1] / 2) * Wd;
      const H = Wd * (r.width / r.height) * (ih / iw), top = 47 - H / 2;
      const band = { inset: 'auto', left: left.toFixed(2) + '%', top: top.toFixed(2) + '%', width: Wd.toFixed(2) + '%', height: H.toFixed(2) + '%',
        WebkitMaskImage: 'linear-gradient(to bottom,transparent 0,#000 3%,#000 84%,transparent 100%)', maskImage: 'linear-gradient(to bottom,transparent 0,#000 3%,#000 84%,transparent 100%)' };
      return { pos: 'center', band, fl: F.fl, io: `${(F.f[0] * 100).toFixed(1)}% ${(F.f[1] * 100).toFixed(1)}%`, ox: '50%', oy: '47%' };
    }
    const [ox, oy] = coverPt(r.width || 1, r.height || 1, iw, ih, F.p, F.f);
    return { pos: `${F.p[0] * 100}% ${F.p[1] * 100}%`, fl: F.fl, ox: ox.toFixed(1) + '%', oy: oy.toFixed(1) + '%' };
  }
  function dress(stg, A2, o2 = {}) {
    stg.classList.add('wwg-hk-fx');
    stg.style.setProperty('--fx', A2.ox); stg.style.setProperty('--fy', A2.oy);
    const img = stg.querySelector('img');
    if (img) {
      if (A2.band) Object.assign(img.style, A2.band);
      img.style.transformOrigin = A2.band ? A2.io : `${A2.ox} ${A2.oy}`;
      if (o2.filter) img.style.filter = o2.filter;
      if (o2.scale) img.style.transform = `scale(${o2.scale})`;
    }
    const vg = o2.vg === false ? null : el('div', { class: 'vg' });
    stg.append(...[vg, el('div', { class: 'ln' }), grainEl()].filter(Boolean));
    return { img, vg };
  }
  const fxOk = () => !!(WW.fx && WW.fx.hit);
  let stopBreath = () => {};
  async function figureCut() {
    const im = await figP;
    if (!g.alive) return;
    if (!im || !fxOk()) { hit({ gain: safe ? -14 : -4, dur: 0.5 }); return; }
    const A2 = aim(im);
    if (safe) {
      await WW.fx.hit({ frame: hitFrame(), black: false, image: im.src, pos: A2.pos, ms: 1300, passThrough: true, safe: true,
        sound: [() => real('thump_low', { gain: -16 }, () => thudFb(-18))],
        content(stg) { dress(stg, A2, { filter: 'brightness(1.35) saturate(.6)', vg: false }); stg.style.opacity = '0'; stg.style.transition = 'opacity .25s ease'; requestAnimationFrame(() => { stg.style.opacity = '.42'; }); return null; } }).done;
      return;
    }
    const h = WW.fx.hit({
      frame: hitFrame(), image: im.src, pos: A2.pos, ms: 1200, motion: ['stop'], passThrough: true, buzz: 160, stimulus: 'scare', after: 'snap',
      sound: [() => { silence(true); stopBreath(); real('thump_low', { pos: { x: 0, y: -0.1, z: 0.7 }, gain: 0 }, () => thudFb(-2)); }],
      content(stg, ctl) {
        const { img } = dress(stg, A2, { filter: A2.fl || 'brightness(2.4) contrast(1.5) saturate(.6)', scale: 1.05 });
        ctl.at(520, () => { if (img) img.style.transform = 'scale(1.3)'; real('thump_low', { pos: { x: 0.12, y: 0.05, z: 0.35 }, gain: -1 }, () => thudFb(-3)); });
        return null;
      },
    });
    await h.done;
  }
  async function caughtFlash() {
    const im = await flashP;
    if (!g.alive) return;
    if (safe || !im || !fxOk()) { real('thump_low', { gain: safe ? -14 : -4 }, () => thudFb(safe ? -14 : -4)); return; }
    const A2 = aim(im), fm = o.flashMs || 380;
    const h = WW.fx.hit({
      frame: hitFrame(), image: [{ src: im.src, at: 0 }, { src: null, at: fm + 520 }], pos: A2.pos, ms: fm + 520 + 900,
      motion: ['stop'], passThrough: true, buzz: 300, stimulus: 'scare', after: 'snap',
      sound: [() => hit({ gain: -2, dur: 0.42 }), { name: () => real('glitch_stut', { gain: -5 }, null), delay: fm }],
      content(stg, ctl) {
        const { img, vg } = dress(stg, A2, { filter: 'brightness(1.14) contrast(1.15)', scale: 1.04 });
        const tall = frameRect().height > frameRect().width * 1.1;
        ctl.at(fm, () => { if (img) { img.style.transform = tall ? 'scale(1.6)' : 'scale(2.4)'; img.style.filter = tall ? 'brightness(2.3) contrast(1.35) grayscale(.35)' : 'brightness(1.7) contrast(1.6) grayscale(.35)'; } });
        ctl.at(fm + 520, () => vg?.remove());
        return null;
      },
    });
    await h.done;
  }
  // 她的脸：从那个空白的人头的位置（屏幕上）一顿一顿长出来撑满，停 1.2 秒，一下缩回去
  const FACE_STEP = 125, FACE_STEPS = 3, FACE_HOLD = 1200;
  function headRect(p) {
    const cam = W.camera; cam.updateMatrixWorld();
    const c = _v.set(p.bb.pos.x, p.h * 0.8, p.bb.pos.z).project(cam);
    const rect = W.canvas.getBoundingClientRect(), fr = frameRect();
    const r0 = 0.11 / Math.max(0.3, W.camera.position.distanceTo(new THREE.Vector3(p.bb.pos.x, p.h * 0.8, p.bb.pos.z)));
    const rpx = r0 / Math.tan(W.camera.fov * Math.PI / 360) * rect.height / 2;
    let x = (c.x + 1) / 2 * rect.width + rect.left - fr.left, y = (1 - c.y) / 2 * rect.height + rect.top - fr.top;
    if (c.z > 1 || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) { x = fr.width / 2; y = fr.height * 0.45; }
    const r = Math.max(14, rpx);
    return { left: x - r, top: y - r, width: r * 2, height: r * 2 };
  }
  async function faceZoom(p, sq, wide, onHold) {
    if (!fxOk()) { onHold?.(); await g.sleep(FACE_HOLD); return; }
    const r = frameRect(), tall = r.height > r.width;
    const im = (!tall && wide) || sq;
    const ar = headRect(p);
    const ax = ar.left, ay = ar.top, sx = ar.width / r.width, sy = ar.height / r.height;
    const h = WW.fx.hit({
      frame: hitFrame(), image: im.src, pos: im === wide ? '42% 50%' : '50% 42%', ms: FACE_STEP * FACE_STEPS + FACE_HOLD, passThrough: true, stimulus: 'scare', after: 'snap',
      content(stg, ctl) {
        stg.classList.add('wwg-hk-fx');
        const img = stg.querySelector('img');
        if (img && tall) Object.assign(img.style, { inset: 'auto', left: '-9%', top: '50%', width: '118%', height: 'auto', aspectRatio: '1', transform: 'translateY(-50%)' });
        stg.append(el('div', { class: 'ln' }), grainEl());
        const box = stg.parentNode;
        box.style.transformOrigin = '0 0';
        const step = (k) => {
          box.style.transform = k >= 1 ? 'none' : `translate(${(ax * (1 - k)).toFixed(1)}px,${(ay * (1 - k)).toFixed(1)}px) scale(${(sx + (1 - sx) * k).toFixed(4)},${(sy + (1 - sy) * k).toFixed(4)})`;
          box.style.borderRadius = k >= 1 ? '0' : `${(50 * (1 - k)).toFixed(1)}%`;
        };
        step(0);
        for (let i = 1; i <= FACE_STEPS; i++) ctl.at(FACE_STEP * i, () => { step(i / FACE_STEPS); if (i === FACE_STEPS) { try { onHold?.(); } catch (e) { console.warn(e); } } });
        return null;
      },
    });
    await h.done;
  }
  function renderSag(buf, pos, ramp) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC || !buf) return Promise.resolve(null);
    try {
      const sr = buf.sampleRate, oc = new OC(buf.numberOfChannels, Math.ceil(sr * 2.4), sr);
      const s0 = oc.createBufferSource(); s0.buffer = buf; s0.loop = true;
      s0.playbackRate.setValueAtTime(1, 0); s0.playbackRate.linearRampToValueAtTime(Math.pow(2, -1 / 12), ramp);
      s0.connect(oc.destination); s0.start(0, ((pos % buf.duration) + buf.duration) % buf.duration);
      return oc.startRendering().catch(() => null);
    } catch (e) { return Promise.resolve(null); }
  }
  function bigSuperchat(user, text) {
    const color = '#427d9e';
    g.superchat(user, text, { ms: 40000, color, avatar: 'default', inPanel: false });
    const bar = el('i', { class: 'bar' });
    const card = el('div', { class: 'wwg-hk-sc', style: { '--sc': color } },
      el('div', { class: 'h' }, el('img', { src: G.avatarOf(user, 'default'), alt: '' }), el('span', { text: user }), el('span', { class: 'tag', text: '醒目留言' })),
      el('div', { class: 'b', text }), bar);
    bar.style.animationDuration = '7000ms';
    B.append(card);
    musicSkip();
    g.later(7000, () => { card.classList.add('is-out'); g.later(450, () => card.remove()); });
    g.onEnd(() => card.remove());
    return () => card.remove();
  }
  // 蜡烛一抖，一下暗一档（不是慢慢暗）
  function candleDip(k) { gutter = { t0: performance.now() }; setLight(k != null ? k : lightK + 1); }

  // ================================================================== 开局
  const warm = (name) => real(name, { gain: -120 }, null);
  warm('cloth_drop');
  P.setFoot(TV.foot?.before || TX.foot.before);
  await g.intro({ title: TX.title, steps: TV.steps || TX.steps, go: '开始' });
  W.ensureFull();
  S.phase = 'r1';
  say('芝士焗饭', '小学以后就没玩过丢手绢了w', 1500);

  // ---- 第 1 轮
  g.round(1);
  P.setInfo('第1/3轮');
  const look = phoneish ? (TV.lookPhone || TV.look) : TV.look;
  g.prompt(pick('round', 1), look ? { footHtml: `${pick('round', 1)}　<span style="opacity:.7;font-size:.85em">${look}</span>` } : {});
  const xm = people.find((p) => p.name === '小满') || people.find((p) => p.name === '芝士焗饭') || people.find((p) => p.reg) || zaima;
  karaokeReset();
  await startMusic('loop');
  await g.sleep(900);
  let a = -Math.PI / 2;
  let a1 = xm.ang; while (a1 < a + 4.4) a1 += TAU;
  if (a1 > a + TAU * 1.38) a1 -= TAU;
  await walk(a, a1, 0.74);
  g.check();
  a = a1;
  hardStop(-12);
  K.hk = false;
  const c1 = clothAt(xm);
  clothSound(c1, false);
  await g.sleep(1300);
  S.cloth.visible = false;
  silence(false);
  xm.hop = g.now();
  realAt('creak_real', { x: xm.x, y: 0.1, z: xm.z }, { gain: -8, rate: 1.1 });
  const CAUGHT = { 小满: ['抓到了', '吓我一跳'], 芝士焗饭: ['抓到了', '诶 是我'], 夜航: ['嗯', '嗯'], 在吗: ['在吗', ''] };
  const [bub, dm] = CAUGHT[xm.name] || ['嗯', ''];
  bubble(xm, bub, 2200);
  g.toast(`${xm.name}捡到了手绢`, 'ok', 1500);
  if (dm) say(xm.name, dm, 500);
  await g.sleep(2400);
  K.hk = true;

  // ---- 第 2 轮：你
  S.phase = 'r2';
  g.round(2);
  P.setInfo('第2/3轮');
  setLight(1);
  karaokeReset();
  await startMusic('loop');
  P.setFoot(TV.foot?.r2 || TX.foot.r2);
  let a2 = me.ang; while (a2 < a + 4.2) a2 += TAU;
  if (a2 > a + TAU * 1.45) a2 -= TAU;
  let sc = null;
  await walk(a, a2, 0.80, { onAng: (x) => { if (!sc && a2 - x < 1.25) sc = bigSuperchat('在吗', '谁也不许说'); } });
  g.check();
  a = a2;
  // 停在你背后（偏右一点点，回头往右转）
  const behind = { x: 0.1, z: RS + 0.5 };
  await walkTo(behind.x, behind.z, 700);
  K.vx = K.vz = 0;
  hardStop(-12);
  sc?.();
  P.setFoot('');
  await g.sleep(500 + Math.random() * 700);
  K.hk = false;
  const cb = { x: 0.04, z: RS + 0.3 };
  S.cloth.position.set(cb.x, 0.008, cb.z); S.cloth.rotation.set(-Math.PI / 2, 0, 0.4, 'YXZ'); S.cloth.visible = true;
  clothSound({ x: cb.x, y: 0.02, z: cb.z }, true);
  let brH = null;
  const br = g.later(1700, () => { brH = realAt('breath_out', { x: K.x, y: 1.05, z: K.z }, { gain: -14 }, () => A.synth.breath().then((b) => { if (b && g.alive) A.play(b, { behind: true, gain: -9 }); })); });
  stopBreath = () => { g.clear(br); try { brH?.stop?.(); } catch (e) { /* ignore */ } brH = null; };
  const pr2 = g.prompt(pick('round', 2));
  S.phase = 'turn';
  const turned2 = await turnButton(o.turnMs || 3000);
  pr2?.remove(); P.setFoot('');
  g.clear(br);
  let turned = 0, caught = false;
  const pl = S.pl;
  if (turned2) {
    // 回头：镜头真的转过去（往右肩那边）；中式白衣女鬼 3D 实体直接贴在你背后半米处低头俯视你（无 VRM 时由立牌兜底）
    turned++;
    S.phase = 'turned';
    K.face = true;
    const wx = K.x, wz = K.z + (S.wraith ? 0.10 : 0);
    if (S.wraith) {
      K.vis = false;
      S.wraith.placeFacing(wx, wz, pl.pos.x, pl.pos.z);
      S.wraith.root.visible = true;
    }
    S.clampOn = false; pl.lookLocked = true;
    const t = aimAt(wx, S.wraith ? 1.18 : 1.02, wz);
    await camTo({ yaw: t.yaw, pitch: t.pitch }, 420);
    g.check();
    // 转过来的那一帧：呼吸一下没了；它脚下的地板响一声
    stopBreath();
    realAt('creak_real', { x: K.x, y: 0.05, z: K.z }, { gain: -6, rate: 0.82 });
    // 然后什么声音都没有：屋里的底噪也切掉，就这么对着它看 1.3 秒
    silence(true);
    await g.sleep(1300);
    await figureCut();
    g.check();
    // 硬切回来：肩上灭一把火，蜡烛一抖暗一档（你的影子在它身上一晃）。它还站着，一直很静
    G.flames.out('hanky');
    candleDip();
    pl.lookLocked = false;
    S.seatYaw = t.yaw; S.clampOn = true;
    await g.sleep(5200);
  } else {
    caught = true;
    S.phase = 'caught';
    g.round(2, { caught: true });
    setKid(0.06, RS + 0.42); K.vx = K.vz = 0; K.face = true;
    await caughtFlash();
    g.toast('被抓住了', 'warn', 1800);
    g.later(safe ? 600 : 300, () => g.voice('caught', { behind: true, gain: 2 }));
    await g.sleep(4600);
  }
  g.check();

  // ---- 第 3 轮：你站起来，退到圈外；它坐进你的位子
  if (S.wraith) { S.wraith.crouched = false; W.dark(S.wraith.root, 0.35); K.vis = true; }
  S.phase = 'r3';
  g.round(3, { caught });
  P.setInfo('第3/3轮');
  warm('whisper_bed');
  setLight(Math.max(2, lightK), 1);
  g.prompt(pick('round', 3));
  S.cloth.visible = false;
  S.clampOn = false; pl.lookLocked = true;
  const mySeat = { x: me.x, z: me.z, ang: me.ang };
  walk3.ang = me.ang - 0.42;
  const standAt = { x: Math.cos(walk3.ang) * RP, z: Math.sin(walk3.ang) * RP, eye: EYE_STAND };
  const look1 = aimAt(mySeat.x, 0.5, mySeat.z, standAt);
  ownStep();
  await camTo({ x: standAt.x, z: standAt.z, eye: EYE_STAND, yaw: look1.yaw, pitch: look1.pitch }, 1300);
  ownStep();
  g.check();
  K.face = false; K.hk = false;
  await walkTo(mySeat.x, mySeat.z, 1500);
  g.check();
  // 一下子：那儿坐着一个空白的。没有名字
  const blank = { name: '', blank: true, faceMe: true };
  await makeSeated(W, blank, { hairStyle: 'bob', face: 'blank', dim: 0.86, h: 0.82, body: '#0c0e13', hair_c: '#07080b', skin: '#8f8b84' });
  const iMe = people.indexOf(me);
  people[iMe] = blank;
  blank.ang = mySeat.ang; blank.x = mySeat.x; blank.z = mySeat.z;
  K.vis = false;
  // 同一帧：画面跳一下。直播的声音一下回来、卡一下，你原来那个位子的地板响一声，一声干的「嗒」
  silence(false);
  try { WW.audio?.corrupt?.('jerk'); WW.audio?.glitch?.('hiccup', 160, { gain: -4 }); } catch (e) { /* ignore */ }
  W.post.uShake.value = 0.6; g.later(160, () => { W.post.uShake.value = 0; });
  realAt('creak_real', { x: blank.x, y: 0.1, z: blank.z }, { gain: -2 });
  real('cd_tick', { gain: -4 }, () => A.synth.tap().then((b) => { if (b && g.alive) A.play(b, { gain: -6, pan: 0.0001, raw: true }); }));
  await g.sleep(500);
  // 你绕着走
  karaokeReset();
  startMusic('slow');
  S.phase = 'walk';
  walk3.drag = adiff(look1.yaw, seatYaw(walk3.ang)); walk3.dragP = look1.pitch + 0.4; walk3.dirS = 0; walk3.v = 0;
  S.mode = 'walk';
  // 拖到的偏移慢慢回正
  const dragBack = (dt) => { if (!walk3.dragging) { walk3.drag *= Math.exp(-dt * 0.8); walk3.dragP *= Math.exp(-dt * 0.8); } };
  frameFns.add(dragBack);
  const dropTx = (p) => (p ? (p.blank ? '丢在<u></u>身后' : `丢在${p.name}身后`) : (TX.drop || '丢下'));
  const dropBtn = el('button', { class: phoneish ? 'hk3-drop' : 'wwg-btn wwg-hk-drop', type: 'button', disabled: true, text: TX.drop || '丢下' });
  let padL = null, padR = null;
  if (phoneish) {
    padL = el('button', { class: 'hk3-pad l', type: 'button', text: '◀', 'aria-label': '往左走' });
    padR = el('button', { class: 'hk3-pad r', type: 'button', text: '▶', 'aria-label': '往右走' });
    W.hud.append(padL, padR, dropBtn);
    P.setFoot(el('span', { html: (TV.footPhone && TV.footPhone.r3) || TV.foot?.r3 || TX.foot.r3 }));
  } else {
    P.setFoot(el('div', { style: { display: 'contents' } }, el('span', { html: TV.foot?.r3 || TX.foot.r3 }), dropBtn));
  }
  const seatsNow = () => people.filter((p) => !p.me);
  let target = null, r3In = 0, nudged = false, auto = false;
  const r3T0 = g.now();
  function nearestSeat(ang) {
    const list = seatsNow(), thr = Math.PI / list.length * 0.62;
    let best = null, bd = 9;
    for (const p of list) { const d = Math.abs(adiff(ang, p.ang)); if (d < bd) { bd = d; best = p; } }
    return bd < thr ? best : null;
  }
  function setTarget(p) {
    if (p === target) return;
    target?.tag.classList.remove('target');
    target = p; S.target = p;
    if (p) { p.tag.classList.add('target'); dropBtn.disabled = false; dropBtn.innerHTML = dropTx(p); }
    else { dropBtn.disabled = true; dropBtn.textContent = TX.drop || '丢下'; }
  }
  let dropRes = null;
  const dropP = new Promise((r) => { dropRes = r; });
  const doDrop = () => { if (target && dropRes && !walk3.moving) { const t = target; dropRes(t); dropRes = null; } };
  dropBtn.addEventListener('click', (e) => { e.stopPropagation(); r3In++; doDrop(); });
  dropBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
  let keyDir = 0, padDir = 0;
  g.on(doc, 'keydown', (e) => {
    if (!dropRes || auto) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd' || e.key === 'A' || e.key === 'D') { e.preventDefault(); r3In++; keyDir = /Right|d|D/.test(e.key) ? -1 : 1; }
    else if (e.key === ' ' || e.key === 'Enter') {
      // 焦点可能还停在全屏后面的弹幕输入框里（开局前打过字）：那个框现在看不见，空格照样算丢下
      const ae = doc.activeElement, panel = W.canvas.closest('.wwg-panel');
      if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) { if (panel && panel.contains(ae)) return; ae.blur(); }
      e.preventDefault(); r3In++; doDrop();
    }
  }, true);
  g.on(doc, 'keyup', (e) => { if (/^(ArrowLeft|ArrowRight|a|d|A|D)$/.test(e.key)) keyDir = 0; }, true);
  for (const [btn, d] of [[padL, 1], [padR, -1]]) {
    if (!btn) continue;
    const up = () => { padDir = 0; btn.classList.remove('is-held'); };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!dropRes || auto) return; r3In++; padDir = d; btn.classList.add('is-held'); try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
  }
  // 拖着看（偏一点，松手慢慢回正）
  let dragId = null, dx0 = 0, dy0 = 0;
  g.on(W.canvas, 'pointerdown', (e) => { if (S.mode !== 'walk') return; dragId = e.pointerId; dx0 = e.clientX; dy0 = e.clientY; walk3.dragging = true; });
  g.on(window, 'pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const k = 0.0042 * (e.pointerType === 'touch' ? 1.25 : 1), mx = e.clientX - dx0, my = e.clientY - dy0;
    walk3.drag = clamp(walk3.drag - mx * k, -1.6, 1.6); walk3.dragP = clamp(walk3.dragP - my * k * 0.85, -0.6, 0.9);
    dx0 = e.clientX; dy0 = e.clientY;
    if (Math.abs(mx) + Math.abs(my) > 1.5) r3In++;
  }, true);
  const endDrag = (e) => { if (e.pointerId === dragId) { dragId = null; walk3.dragging = false; } };
  g.on(window, 'pointerup', endDrag, true); g.on(window, 'pointercancel', endDrag, true);
  const r3Frame = () => {
    if (!auto) walk3.v = keyDir || padDir;
    else { const d = adiff(blank.ang, walk3.ang); walk3.v = Math.abs(d) > 0.02 ? Math.sign(d) : 0; }
    walk3.moving = !!walk3.v;
    setTarget(walk3.moving ? null : nearestSeat(walk3.ang));
    if (!auto && r3In === 0) {
      const idle = g.now() - r3T0;
      if (!nudged && idle > 25000) { nudged = true; say('小满', '丢我丢我'); say('芝士焗饭', '快丢啊等着呢', 2600); }
      if (idle > 55000) { auto = true; walk3.auto = true; }
    }
    if (auto && !walk3.moving && target === blank && dropRes) { const r = dropRes; dropRes = null; r(blank); }
  };
  frameFns.add(r3Frame);
  const dropped = await g.wait(dropP);
  frameFns.delete(r3Frame);
  walk3.v = 0; walk3.moving = false;
  g.check();
  setTarget(null);
  padL?.remove(); padR?.remove(); dropBtn.remove();
  P.setFoot('');
  S.phase = 'dropped';
  const kind = dropped.blank ? 'blank' : dropped.zaima ? 'zaima' : 'regular';
  let sagP = Promise.resolve(null), sagAt = 0;
  if (kind === 'regular' || !mb.h) hardStop(-9);
  else {
    const mk = mb.kind;
    sagAt = (g.now() - musT0) / 1000 + 0.6;
    sagP = getBuf(mk).then((b) => renderSag(b, sagAt, FACE_STEP * FACE_STEPS / 1000));
  }
  // 蹲一下，手绢落在他身后
  walk3.eye = EYE_STAND - 0.25; g.later(420, () => { walk3.eye = EYE_STAND; });
  const c3 = clothAt(dropped);
  clothSound(c3, false);
  g.detail.dropped = kind; g.detail.dropName = dropped.name || ''; g.detail.auto = auto;
  g.round(3, { dropped: kind });
  // 收尾：圈里重新排开，你坐回来，空白的那个就坐在你旁边。一刀切过去
  function sitDown() {
    const bi = people.indexOf(blank);
    people.splice(bi, 0, me);
    placeSeats();
    S.cloth.visible = false;
    S.mode = 'seat'; frameFns.delete(dragBack);
    pl.roll = 0;
    seatCam(people.indexOf(me));
    // 坐下的时候眼睛先落在旁边那个上（它在你左手边）
    const t = aimAt(blank.x, 0.62, blank.z);
    pl.yaw = S.seatYaw + adiff(t.yaw, S.seatYaw) * 0.72; pl.pitch = -0.1;
    S.clampOn = true; pl.lookLocked = false;
  }
  const n = people.length + 1;
  let scary = false;
  if (kind === 'regular') {
    await g.sleep(700);
    silence(false);
    dropped.hop = g.now();
    realAt('creak_real', { x: dropped.x, y: 0.1, z: dropped.z }, { gain: -8, rate: 1.1 });
    const L = { 小满: ['是我是我', '诶 是我'], 芝士焗饭: ['被发现了w', '被你抓到了w'], 夜航: ['嗯', '嗯'] }[dropped.name] || ['嗯', '嗯'];
    bubble(dropped, L[0], 2400);
    say(dropped.name, L[1], 600);
    await g.sleep(1300);
    S.cloth.visible = false;
    // 你走回自己的位子：那儿坐着它（一直对着你）
    await new Promise((res) => { const f = () => { const d = adiff(blank.ang, walk3.ang); if (Math.abs(d) < 0.02 || !g.alive) { walk3.v = 0; frameFns.delete(f); res(); return; } walk3.v = Math.sign(d); }; frameFns.add(f); });
    await g.sleep(1200);
    g.check();
    // 你坐下的同一帧：又一下全静了，蜡烛一抖。它就在你旁边，侧着脸；过一会儿地板响一声，它把头转过来对着你
    blank.faceMe = false; blank.forceFrame = 2;
    sitDown();
    silence(true);
    candleDip(3);
    realAt('creak_real', { x: blank.x, y: 0.1, z: blank.z }, { gain: -4, rate: 0.85 });
    await g.sleep(2600);
    // 转头：先转一半（停很久），再转过来正对着你。每一下都是脖子那儿很轻的一声
    blank.forceFrame = 3;
    realAt('creak_real', { x: blank.x, y: 0.4, z: blank.z }, { gain: -12, rate: 0.62 });
    await g.sleep(1100);
    blank.forceFrame = null; blank.faceMe = true;
    realAt('creak_real', { x: blank.x, y: 0.4, z: blank.z }, { gain: -10, rate: 0.7 });
    await g.sleep(1600);
  } else {
    scary = true;
    S.phase = 'face';
    const [faceSq, faceWide, sagBuf] = await Promise.all([faceP, faceWideP, sagP]);
    await g.sleep(600);
    g.check();
    // 同一帧：所有人都转过来对着你（你在他们身后），空白的名牌变成你的名字，蜡烛一抖，一圈椅子吱一声，歌往下塌
    for (const p of people) { if (!p.me) p.turned = true; }
    blank.tag.textContent = myName; blank.tag.classList.remove('blank'); blank.tag.classList.add('me');
    candleDip(3);
    people.filter((p) => !p.me).slice(0, 4).forEach((p, i) => realAt('creak_real', { x: p.x, y: 0.1, z: p.z }, { gain: -9 - i * 2, rate: 0.82 + i * 0.05, delay: i * 0.012 }));
    karaoke.on = false;
    let sagH = null;
    const live = mb.h;
    if (sagBuf && live && !safe) {
      const late = Math.min(0.3, Math.max(0, (g.now() - musT0) / 1000 - sagAt));
      stopMusic();
      sagH = Promise.resolve(A.play(late > 0.01 ? A.slice(sagBuf, late) : sagBuf, { gain: -1 }));
    }
    const cutAll = () => { stopMusic(); sagH?.then((h) => { try { h?.stop?.(); } catch (e) { /* ignore */ } }); silence(true); };
    A.vibrate(safe ? 0 : [120, 60, 200]);
    if (!safe && (faceSq || faceWide)) await faceZoom(blank, faceSq || faceWide, faceWide, cutAll);
    else { cutAll(); await g.sleep(1000); }
    cutAll();
    await g.sleep(1400);
    g.check();
    sitDown();
  }
  // ---- 结束：蜡烛灭了。黑里只剩名字
  S.phase = 'end';
  g.round(4, { players: n });
  const end = el('div', { class: 'wwg-hk-end', html: `游戏结束 · 本局<b>${people.length}</b>人` });
  S.out = true;
  B.append(end);
  lyric.style.visibility = 'hidden';
  P.setFoot('');
  const wb = real('whisper_bed', { pos: { x: -0.45, y: 0.1, z: 1.1 }, gain: scary ? 0 : -5 }, null);
  g.onEnd(() => { try { wb?.stop?.(); } catch (e) { /* ignore */ } });
  say('芝士焗饭', '几个人？', 2600);
  await g.sleep(o.endMs || (scary ? 9000 : 8200));
  g.detail = Object.assign(g.detail, { players: n0, final: people.length, turned, caught, vrFps: Math.round(W.fps) });
  const idle = g.inputs === 0;
  const result = idle ? 'quit' : caught ? 'lose' : 'win', why = idle ? 'ignored' : caught ? 'caught' : 'turned';
  g.closePanel();
  try { wb?.stop?.(); } catch (e) { /* ignore */ }
  silence(false);
  g.declare(result, why);
  // ---- 后手（直播画面里，至少 8 秒）：跟 2D 版一样
  if (!caught) {
    if (g.has('figures')) { g.S('figures', 1, { preset: 'behind' }); g.onEnd(() => WW.stage?.figures?.(0)); }
    else g.S('lookPast', 'l', 8000);
    await g.sleep(8600);
    g.S('glitch', 'hiccup', 240); try { WW.audio?.glitch?.('hiccup', 240); } catch (e) { /* ignore */ }
    g.S('figures', 0);
    await g.sleep(900);
  } else {
    g.S('headTo', 'camera', { ms: 500 });
    await g.sleep(600);
    g.S('lookPast', 'l', 8200, { slow: 0.5 });
    await g.sleep(8800);
    g.S('headTo', null);
  }
  return { result, reason: why, detail: g.detail };
}
