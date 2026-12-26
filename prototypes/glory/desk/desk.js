import { personal } from './personal.js';
import { createStage } from '/js/stage/stage.js';
import { archive } from '../archive.js';
import { world } from './world.js';
import { ambience } from './sound.js';

const $ = (s) => document.querySelector(s);
const frame = $('iframe');
const stage = createStage($('#source'), { lighting: 'night', fps: 20 });
const [story, episodes] = await Promise.all(
  ['/script.json', '/episodes.json'].map(async (url) => (await fetch(url)).json()),
);
if (!frame.contentWindow.screenUI)
  await new Promise((r) => frame.addEventListener('load', r, { once: true }));
const ui = frame.contentWindow.screenUI;
const { names, replay } = story;
const images = {
  cheese: 'zhishi',
  27: '/img/ui/av-n27.svg',
  xiaoman: 'xiaoman',
  night: 'yehang',
  newcomer: 'me',
  momo: 'her',
};
const face = (id) => ui.avatarUrl(images[id], names[id]);
const labels = { public: '公屏', box: '提问箱', archive: '回放', study: '自习' };
const title = (page) => labels[page] || names[page];
const time = frame.contentWindow.WW.clock.fmtDur;
const video = archive(episodes.find((e) => e.day === 868));

const sound = ambience();
const photo = $('dialog img');
photo.src = '/motions/fixtures/glory-opening/desk-capture.jpg';

$('dialog').onclick = () => $('dialog').close();
const openPhoto = () => $('dialog').showModal();
const msg = (e) => ({
  user: names[e.actor],
  avatar: images[e.actor],
  text: e.text,
  kind: e.actor === 'momo' ? 'her' : 'viewer',
});
const sim = world(story, (e) => {
  if (e.kind === 'join') {
    ui.chat.join(names[e.actor]);
    ui.live.setCount(5);
  } else if (['question', 'answer'].includes(e.kind)) {
    ui.question(e);
    if (e.replyTo === 'missing-868') video.preload();
  } else ui.chat.push(msg(e), { now: true });
});
const log = $('.log');
let manual = null,
  mode = 'mail',
  held = null,
  sideKey = '';
const browser = personal({
  doc: frame.contentDocument,
  sim,
  story,
  video,
  face,
  names,
  msg,
  time,
  photo,
  sound,
  openPhoto,
  leave,
});
function leave() {
  if (!sim.inside) return;
  sim.leave();
  manual = null;
  browser.reset();
  draw();
}
function select(p, write = false) {
  if (!p?.online) return;
  sim.enter(p);
  manual = null;
  browser.reset();
  draw();
  if (write) browser.focusInk();
}
ui.select = (name) => select(sim.viewers.find((p) => names[p.id] === name));
ui.bindInbox(sim.box, sound.scratch);
for (const btn of document.querySelectorAll('#detail header button'))
  btn.onclick = () => {
    manual = btn.id;
    draw();
  };
function keydown(e) {
  if (
    e.isComposing ||
    browser.composing ||
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    $('dialog').open
  )
    return;
  if (sim.box.slot?.editing && e.key === 'Escape') {
    e.preventDefault();
    sim.box.cancel();
    ui.refreshBox();
    return;
  }
  if (e.key === 'Escape') {
    if (e.target.tagName === 'INPUT') e.target.blur();
    else leave();
    return;
  }
  if (e.target.tagName === 'INPUT' || held || !/^[1-5]$/.test(e.key)) return;
  const p = sim.viewers[Number(e.key) - 1];
  if (!p.online) return;
  held = { key: e.key, at: performance.now(), previous: sim.inside };
  select(p);
}
function keyup(e) {
  if (e.key !== held?.key) return;
  const prev = held;
  held = null;
  if (performance.now() - prev.at > 260) prev.previous ? select(prev.previous) : leave();
}
for (const win of [window, frame.contentWindow]) {
  win.addEventListener('keydown', keydown, true);
  win.addEventListener('keyup', keyup, true);
  win.addEventListener(
    'pointerdown',
    () => {
      held = null;
      sound.unlock();
    },
    true,
  );
  win.addEventListener('keydown', sound.unlock, true);
}
window.addEventListener('blur', () => (held = null));

function el(tag, style, text) {
  const node = document.createElement(tag);
  node.className = style;
  if (text != null) node.textContent = text;
  return node;
}
const rows = sim.viewers.map((p, i) => {
  const row = el('div', 'viewer');
  row.dataset.id = p.id;
  row.innerHTML =
    '<button class="identity"><img alt=""><strong></strong><span></span><kbd></kbd></button><button class="preview"></button>';
  const name = row.querySelector('.identity'),
    preview = row.querySelector('.preview');
  name.querySelector('img').src = face(p.id);
  name.querySelector('strong').textContent = names[p.id];
  name.querySelector('kbd').textContent = i + 1;
  name.onclick = () => select(p);
  preview.onclick = () => select(p, !!p.draft);
  $('#people').append(row);
  return { row, preview, caption: name.querySelector('span') };
});
function caption(p) {
  if (p.page === 'archive') return '第' + replay.day + '天 · ' + time(p.pos);
  if (p.page === 'study') return p.study || title(p.page);
  if (p.cursor?.target === 'close') return '×';
  const entry = p.log.findLast(
    (e) =>
      (e.kind === 'dm' && [e.actor, e.target].includes(p.page)) ||
      (p.page === 'public' && e.kind === 'public'),
  );
  if (entry) return names[entry.actor] + '：' + entry.text;
  if (p.page === 'box') return title(p.page);
  return '…';
}
function updateRows() {
  for (const [i, p] of sim.viewers.entries()) {
    const { row, preview, caption: tag } = rows[i];
    row.hidden = !p.online;
    if (!p.online) continue;
    const d = p.draft;
    row.classList.toggle('current', p === sim.inside);
    row.classList.toggle('typing', !!d && !d.deleted);
    row.classList.toggle('unread', !!p.unread.size);
    tag.textContent = (names[p.page] ? '→ ' : '') + title(p.page);
    let text = caption(p);
    if (d) text = sim.line(d) || d.visible || d.text;
    preview.classList.toggle('deleted', !!d?.deleted && !sim.line(d));
    preview.classList.toggle('saved', !!p.placed.size);
    if (preview.textContent !== text) preview.textContent = text;
  }
}

function side() {
  mode = manual || (sim.inside && browser.view !== 'public' ? 'public' : 'mail');
  $('#detail strong').textContent = mode === 'notes' ? '留字' : mode === 'mail' ? '私聊' : '公屏';
  for (const btn of document.querySelectorAll('#detail header button')) btn.hidden = btn.id === mode;
  const key = [
    mode,
    sim.publicFeed.length,
    ...sim.viewers.map((p) => [p.log.length, ...p.placed.values()].map((n) => n.text ?? n).join('/')),
  ].join('|');
  if (key === sideKey) return;
  const keep = sideKey.startsWith(mode + '|') && log.scrollHeight - log.clientHeight - log.scrollTop > 18;
  const top = log.scrollTop;
  sideKey = key;
  log.replaceChildren();
  function line(id, title, text, go, picture = false) {
    const b = el('button', 'activity');
    const avatar = el('img', '');
    avatar.alt = '';
    avatar.src = face(id);
    const span = el('span', '');
    span.append(el('small', '', title), el('span', '', text));
    if (picture) {
      const img = photo.cloneNode();
      img.onclick = (e) => {
        e.stopPropagation();
        openPhoto();
      };
      span.append(img);
    }
    b.append(avatar, span);
    b.onclick = go;
    if (!go) b.disabled = true;
    log.append(b);
  }
  if (mode === 'mail') {
    const peers = new Map();
    for (const p of sim.viewers)
      for (const e of p.log) {
        if (e.kind !== 'dm' || e.actor !== p.id) continue;
        const pair = [p.id, e.target].sort().join('/');
        if (!peers.has(pair) || peers.get(pair).at < e.at) peers.set(pair, e);
      }
    for (const e of [...peers.values()].sort((a, b) => a.at - b.at))
      line(
        e.actor,
        names[e.actor] + ' → ' + names[e.target],
        e.text,
        () => {
          select(sim.who(e.actor));
          browser.browse(e.target);
        },
        e.photo,
      );
  } else if (mode === 'notes') {
    const seen = sim.viewers
      .flatMap((p) => p.log.filter((e) => e.kind === 'gray' && e.placedAt != null).map((e) => ({ p, e })))
      .sort((a, b) => a.e.at - b.e.at);
    for (const { p, e } of seen)
      line(p.id, names[p.id] + ' → ' + title(e.target) + ' · 已看见', e.text, () => {
        select(p);
        browser.browse('history');
      });
    for (const p of sim.viewers)
      for (const [page, note] of p.placed)
        line(p.id, names[p.id] + ' → ' + title(page) + ' · 待发现', note.text, () => {
          select(p);
          browser.browse(page);
        });
    if (!log.childElementCount) log.append(el('p', 'empty', '暂无留字'));
  } else
    for (const e of sim.publicFeed)
      line(e.actor, names[e.actor], e.text, e.actor === 'momo' ? null : () => select(sim.who(e.actor)));
  log.scrollTop = keep ? top : log.scrollHeight;
}
function draw() {
  document.body.classList.toggle('inside', !!sim.inside);
  document.body.classList.toggle('slow', sim.clock.rate < 0.98);
  ui.refreshBox();
  updateRows();
  browser.draw();
  side();
}
draw();
const live = (WW.stage = await stage);
await photo.decode();
live.on('frame', () => {
  if (sim.cut || sim.inside?.echoUntil > sim.clock.now) ui.film.drawImage(photo, 0, 0, 960, 540);
  else live.compose(ui.film);
  ui.film.canvas.style.opacity = 1;
});
let last = performance.now(),
  lastDraw = 0;
function tick(now) {
  const elapsed = Math.max(0, now - last);
  last = now;
  sim.advance(elapsed);
  live.setSpeed(sim.clock.rate);
  video.setSpeed(sim.clock.rate);
  ui.sync(sim.clock.now);
  if (now - lastDraw >= 50) {
    lastDraw = now;
    sound.mix(
      sim.clock.rate,
      sim.viewers.some(
        (p) => p.draft && !p.draft.deleted && sim.clock.now - p.draft.at < p.draft.text.length * 220,
      ),
    );
    draw();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
