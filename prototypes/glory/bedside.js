import { enterScreen } from './transition.js';
import * as THREE from 'three';
import { createStage } from '/js/stage/stage.js';

const find = (q) => document.querySelector(q);
const title = find('#title'),
  entry = find('#title button');
const webOnly = new URLSearchParams(location.search).has('web');
const fetchJSON = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw Error(url + ' ' + response.status);
  return response.json();
};
const data = Promise.all([fetchJSON('/script.json'), fetchJSON('/episodes.json')]);
const clips = new Map();
function audio(name) {
  if (!clips.has(name)) clips.set(name, new Audio('/audio/sfx/' + name + '.mp3'));
  return clips.get(name);
}
function sound(name, gain = 0.45, loop = false) {
  const a = audio(name);
  a.loop = loop;
  a.volume = gain;
  if (!a.paused) a.currentTime = 0;
  a.play().catch((e) => {
    if (e.name !== 'AbortError') console.error(e);
  });
  return a;
}
document.addEventListener('visibilitychange', () => {
  for (const a of clips.values()) {
    if (document.hidden) {
      a.dataset.resume = a.paused ? '' : 'yes';
      a.pause();
    } else if (a.dataset.resume) a.play().catch(console.error);
  }
});

function desktop(script) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 576;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f4f6';
  ctx.fillRect(0, 0, 1024, 576);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1024, 48);
  ctx.fillRect(696, 66, 311, 495);
  ctx.fillStyle = '#8d4b61';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('寞寞自习', 23, 33);
  ctx.font = '17px sans-serif';
  ctx.fillText('直播　　 回放', 175, 30);
  ctx.fillText('公屏　　 私聊　　 提问箱', 718, 98);
  ctx.fillText('陪你自习 · 第1030天', 24, 488);
  ctx.fillStyle = '#111620';
  ctx.fillRect(16, 66, 664, 374);
  ctx.fillStyle = '#ede7ea';
  ctx.fillRect(716, 504, 269, 38);
  ctx.font = '16px sans-serif';
  script.initial
    .filter((e) => ['public', 'reply'].includes(e.kind))
    .slice(-10)
    .forEach((e, i) => {
      ctx.fillStyle = '#9f6775';
      ctx.fillText(script.names[e.actor], 715, 145 + 36 * i);
      ctx.fillStyle = '#473641';
      ctx.fillText(e.text, 800, 145 + 36 * i, 190);
    });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let stageReady;
function stage() {
  return (stageReady ??= createStage(find('#source'), { lighting: 'night', fps: 24 }).then((s) => {
    WW.stage = s;
    s.setFpsCap(24);
    return s;
  }));
}
const effects = {
  awaken: ['breath_in_1', 0.8],
  turn: ['sting_hit', 0.94],
  shield: ['chair_2', 0.78],
  miss: ['pen_tap_2', 0.62],
  reach: ['cloth_linen_rustle_1', 0.5],
  ghost_miss: ['pen_roll_desk_2', 0.48],
  wry_smile: ['breath_out_2', 0.48],
  settle: ['chair_1', 0.5],
  monitor: ['glitch_stut_1', 0.32],
};
const bedroom = find('#bedroom'),
  line = find('#line');
let promptTimer,
  held = false;
function cue(phase) {
  bedroom.dataset.phase = phase;
  if (effects[phase]) sound(...effects[phase]);
  if (phase === 'turn') audio('pencil_glide_1').pause();
  if (phase === 'awaken') {
    find('#lids').animate(
      [
        { backgroundColor: '#000', offset: 0 },
        { backgroundColor: '#09070690', offset: 0.32 },
        { backgroundColor: '#0c0b0bee', offset: 0.45 },
        { backgroundColor: '#03030300', offset: 1 },
      ],
      2200,
    );
  }
  if (phase === 'reach') {
    held = false;
    promptTimer = setTimeout(() => {
      if (!held) bedroom.classList.add('reach');
    }, 1500);
  }
  if (phase === 'ghost_miss') {
    clearTimeout(promptTimer);
    bedroom.classList.remove('reach');
  }
  if (phase === 'line') line.textContent = '看来我们两个都不算人。';
  if (phase === 'settle' || phase === 'monitor') line.textContent = '';
  if (phase === 'wry_smile' || phase === 'monitor') stage();
}
const [script, episodes] = await data;
let shot, texture;
if (!webOnly) {
  const { createOpening } = await import('/motions/fixtures/glory-opening/opening.js');
  texture = desktop(script);
  shot = window.shot = await createOpening({ host: find('#world'), screenTexture: texture, onCue: cue });
} else await stage();
for (const [name] of Object.values(effects)) audio(name).preload = 'auto';
entry.disabled = false;
const fade = (el, ms) =>
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished;
entry.onclick = async () => {
  if (entry.disabled) return;
  entry.disabled = true;
  sound('rain_window', 0.15, true);
  sound('pencil_glide_1', 0.27, true);
  await fade(title, 650);
  title.hidden = true;
  if (shot) {
    const grab = () => {
      held = true;
      bedroom.classList.remove('reach');
    };
    bedroom.addEventListener('pointerdown', grab);
    const key = (e) => {
      if (!e.repeat && e.code === 'KeyE') {
        grab();
        shot.grab();
      }
    };
    window.addEventListener('keydown', key);
    await shot.play();
    window.removeEventListener('keydown', key);
    bedroom.removeEventListener('pointerdown', grab);
  }
  const [live, { watch }] = await Promise.all([stage(), import('./watch.js')]);
  const wall = find('#wall');
  const pen = sound('pencil_glide_1', 0.13, true);
  window.desk = watch({ wall, script, episodes, live, sound, pen });
  if (shot) await enterScreen(wall, shot, texture);
  else await fade(bedroom, 250);
  wall.inert = false;
  window.desk.start();
  bedroom.hidden = true;
  shot?.dispose();
  texture?.dispose();
};
window.addEventListener('keydown', (e) => {
  if (!title.hidden && e.code === 'KeyE' && !e.repeat) entry.click();
});
