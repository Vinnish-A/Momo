// 平台管理普通直播。寞寞只有根页面的实机，目录预览不会进房或重连。
import {rooms, nextLine} from './rooms.js';
import {feed, screen} from './feed.js';
import {Mixer} from './sound.js';

const $ = selector => document.querySelector(selector);
const page = $('#page'), ids = Object.keys(rooms);
const ordinary = ids.filter(id => id !== 'momo');
const recent = JSON.parse(localStorage.getItem('nengmao.recent') || '[]');
const levels = JSON.parse(localStorage.getItem('nengmao.volume') || '{}');
const mixer = new Mixer(), renderer = screen(), video = renderer.domElement;
const started = performance.now(), clock = () => (performance.now() - started) / 1000;
const feeds = new Map();
let current = null, active, featured = 'sing', frame, previous = 0;

const svg = paths => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const people = svg('<circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>');
const volume = muted => svg('<path d="M3 9h4l5-4v14l-5-4H3z"/>' + (muted ? '<path d="m16 10 5 5m0-5-5 5"/>' : '<path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>'));
const avatar = id => `<i class="avatar ${id}" style="background-image:url(${id === 'momo' ? '/avatar.png' : id + '.jpg'})"></i>`;
const eye = id => `<span class="people">${people}<span data-count="${id}">${rooms[id].people.toLocaleString('en-US')}</span></span>`;
const badge = id => `<span class="badge">${rooms[id].tag}</span>`;
const preview = id => `<div class="picture" style="background-image:url(${id}.jpg)"><span class="live"><i></i>直播中</span>${eye(id)}</div>`;

function remember(id) {
  if (recent.includes(id)) recent.splice(recent.indexOf(id), 1);
  recent.unshift(id);
  localStorage.setItem('nengmao.recent', JSON.stringify(recent));
}

function card(id) {
  const r = rooms[id];
  return `<button class="card" data-room="${id}">${preview(id)}
    <div class="info">${avatar(id)}<div><b>${r.title}</b><p>${r.name}</p></div>${badge(id)}</div>
  </button>`;
}

function stopVideo() {
  cancelAnimationFrame(frame);
  video.remove();
  active = null;
}

function draw() {
  const t = clock(), dt = t - previous;
  if (dt >= 1 / 40) {
    previous = t;
    mixer.update(t);
    active.draw(t, Math.min(.08, dt), !current && featured === 'sing' ? mixer.preview(t) : mixer.level());
  }
  frame = requestAnimationFrame(draw);
}

async function watch(id, host) {
  if (!feeds.has(id)) {
    feeds.set(id, feed(id, renderer, () => { if (current === id) mixer.chop(); }));
  }
  const stream = await feeds.get(id);
  // 首次加载模型时可能已经切台或回到寞寞。旧播放器不能把画布抢回来。
  if (!host.isConnected) return;
  active = stream;
  if (stream.channel.shots) {
    if (current) {
      const room = rooms[id], panel = $('#shots');
      function change(index) {
        room.shot = index;
        stream.channel.setShot(index);
        [...panel.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
      }
      stream.channel.shots.forEach((label, index) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = () => change(index);
        panel.append(b);
      });
      change(room.shot || 0);
    } else stream.channel.setShot(0);
  }
  host.prepend(video);
  draw();
}

function directory(history = false, filter = '全部') {
  stopVideo();
  const list = history ? recent : ids.filter(id => filter === '全部' || rooms[id].tag === filter);
  const full = !history && filter === '全部';
  const feature = rooms[featured];
  const tabs = ['全部','游戏','音乐','美食','自习'].map(k =>
    `<button data-filter="${k}" class="${filter === k ? 'on' : ''}">${k}</button>`).join('');
  const hero = `<section class="spot">
    <button class="featured" data-room="${featured}">${preview(featured)}
      <div class="caption"><h2>${feature.title}</h2><p>${avatar(featured)}${feature.name}<i></i>${feature.tag}</p></div>
    </button>
    <div class="dots">${ids.map(id => `<button data-feature="${id}" class="${featured === id ? 'on' : ''}" title="${rooms[id].title}"></button>`).join('')}</div>
  </section>`;
  page.innerHTML = `<div class="headline"><h1>${history ? '最近看过' : '正在直播'}</h1>${history ? '' : `<div class="tabs">${tabs}</div>`}</div>
    ${list.length ? `<div class="catalog ${full ? 'all' : ''}">${full ? hero : ''}${list.filter(id => !full || id !== featured).map(card).join('')}</div>` : '<p class="empty">还没有观看记录</p>'}`;
  if (full && featured !== 'momo') watch(featured, $('.featured .picture'));
}

function line(name, text) {
  const chat = $('#chat'), bottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 22;
  const row = document.createElement('p'), user = document.createElement('b');
  user.textContent = name;
  if (name === '我') row.className = 'mine';
  row.append(user, document.createTextNode(text));
  chat.append(row);
  if (chat.children.length > 100) chat.firstChild.remove();
  if (bottom || name === '我') chat.scrollTop = chat.scrollHeight;
}

function add(room, name, text) {
  room.messages.push([name, text]);
  if (room.messages.length > 100) room.messages.shift();
  if (rooms[current] === room) line(name, text);
}

function chat(room) {
  const field = $('#message');
  field.value = room.draft;
  field.oninput = () => { room.draft = field.value; };
  let composing = false;
  field.oncompositionstart = () => { composing = true; };
  field.oncompositionend = () => { composing = false; };
  field.onkeydown = e => {
    if (composing || e.isComposing || e.keyCode === 229) {
      if (e.key === 'Enter') e.preventDefault();
      e.stopPropagation();
    }
  };
  $('form').onsubmit = e => {
    e.preventDefault();
    const text = field.value.trim();
    if (!text || composing) return;
    add(room, '我', text);
    field.value = room.draft = '';
    field.focus();
  };
  for (const message of room.messages) line(...message);
  $('#chat').scrollTop = $('#chat').scrollHeight;
  if (room.draft) field.focus();
}

function player(id) {
  const r = rooms[id];
  page.innerHTML = `<div class="title">${avatar(id)}<div><h1>${r.title}</h1><p>${r.name}${badge(id)}${eye(id)}</p></div>
    <div class="spacer"></div><button id="close">${svg('<path d="m6 6 12 12M6 18 18 6"/>')}关闭直播间</button></div>
    <section class="room"><div class="screen">${preview(id)}<div class="controls">
      <button id="quiet" aria-label="直播静音" title="直播静音"></button><input type="range" min="0" max="100" aria-label="直播音量">
      <div class="spacer"></div><div id="shots"></div><button id="expand" title="全屏" aria-label="全屏">${svg('<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>')}</button>
    </div></div>
    <aside><h3>聊天区</h3><div id="chat"></div><form><input id="message" placeholder="发条弹幕" aria-label="弹幕" maxlength="140" autocomplete="off"><button>发送</button></form></aside></section>
    <div class="rail">${ids.filter(i => i !== id).map(i => `<button data-room="${i}"><img src="${i}.jpg" alt=""><div><b>${rooms[i].name}</b><p>${rooms[i].tag} · <span data-count="${i}">${rooms[i].people.toLocaleString('en-US')}</span> 人</p></div></button>`).join('')}</div>`;
  watch(id, $('.screen .picture'));
  chat(r);
  $('#close').onclick = () => navigate(null);
  const range = $('input[type=range]');
  function setLevel(value) {
    if (value > 0) r.lastVolume = value;
    mixer.player.gain.value = levels[id] = r.volume = value;
    range.value = Math.round(value * 100);
    $('#quiet').innerHTML = volume(!value);
    $('#quiet').setAttribute('aria-pressed', String(!value));
  }
  setLevel(levels[id] ?? r.volume);
  const save = () => localStorage.setItem('nengmao.volume', JSON.stringify(levels));
  range.oninput = () => setLevel(range.value / 100);
  range.onchange = save;
  $('#quiet').onclick = () => { setLevel(r.volume ? 0 : r.lastVolume || .8); save(); };
  $('#expand').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('.screen').requestFullscreen();
}

function navigate(id, history = false) {
  if (id) remember(id);
  if (id === 'momo') return parent.WW.desktop.enter();
  stopVideo();
  current = id;
  document.body.dataset.room = id || '';
  $('#home').classList.toggle('selected', !id && !history);
  $('#history').classList.toggle('selected', history);
  mixer.tune(id, clock);
  if (id) player(id);
  else directory(history);
  window.scrollTo(0, 0);
}

// 公屏按各自的开播时间走，普通房发言不经过主线的公屏、提问箱和私聊。
for (const id of ordinary) {
  const r = rooms[id];
  for (const msg of r.chat.slice(0, 7)) add(r, ...msg.split('|'));
  r.next = r.delay;
}
setInterval(() => {
  const t = clock();
  for (const id of ordinary) {
    const r = rooms[id];
    if (t < r.next) continue;
    add(r, ...nextLine(r));
    r.next = t + r.delay * (r.queue.length ? .45 + Math.random() * .46 : 1.1 + Math.random() * 1.4);
  }
}, 400);

$('#mute').onclick = () => parent.WW.desktop.mute(!!mixer.master.gain.value);
$('.me').onclick = () => parent.WW.desktop.settings();
$('#home').onclick = $('#brand').onclick = () => navigate(null);
$('#history').onclick = () => navigate(null, true);
page.onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  const {room, feature, filter} = button.dataset;
  if (room) navigate(room);
  if (feature) { featured = feature; directory(); }
  if (filter) directory(false, filter);
};
document.addEventListener('click', () => mixer.ctx.resume(), {once:true, capture:true});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !current || e.isComposing || e.keyCode === 229 || e.repeat) return;
  if (document.fullscreenElement) document.exitFullscreen();
  else navigate(null);
});

window.catalog = {
  room: () => current,
  show: navigate,
  hide() {
    if (document.fullscreenElement) document.exitFullscreen();
    stopVideo();
    mixer.tune(null, clock);
    page.replaceChildren();
    current = null;
    document.body.dataset.room = '';
  },
  door(on) {
    if (on) {
      mixer.ctx.resume();
      mixer.leave();
    } else mixer.back();
  },
  setMuted(on) {
    mixer.master.gain.value = on ? 0 : 1;
    $('#mute').innerHTML = volume(on);
    $('#mute').setAttribute('aria-pressed', String(on));
  },
  setCount(n) {
    rooms.momo.people = n;
    for (const el of document.querySelectorAll('[data-count="momo"]')) el.textContent = n.toLocaleString('en-US');
  },
};
