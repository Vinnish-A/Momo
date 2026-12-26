const { chat, live, _ } = WW.ui;
const film = document.querySelector('#stage-host canvas').getContext('2d');
live.setBadge({ day: 1030, start: Date.now() - 9 * 60000 });
live.setCount(4);
live.setOnAir(true);
live.loading(false);
live.setPomodoro({ mode: 'focus', endsAt: Date.now() + 16 * 60000 });
chat.setTab('public');
document.querySelector('.chat-head').inert = true;
document.querySelector('.chat-input').inert = true;

const historyList = document.querySelector('.qb-hist');
const originals = new Map();
let box, stroke;
function bindInbox(model, scratch) {
  box = model;
  stroke = scratch;
}
function refreshBox() {
  const q = box.slot;
  if (!q) return;
  const pair = originals.get(q.id);
  const line = pair.querySelector('.reply-line');
  const preview = box.preview();
  if (line.textContent !== preview) line.textContent = preview;
  pair.classList.toggle('editing', q.editing);
  pair.querySelector('form').hidden = !q.editing;
  pair.querySelector('.intercept').hidden = q.editing;
  pair.style.setProperty('--left', box.remaining);
}
function question(event) {
  if (event.kind === 'answer') {
    const pair = originals.get(event.replyTo);
    pair.className = 'qa';
    pair.removeAttribute('style');
    const reply = document.createElement('div');
    reply.className = 'a';
    reply.innerHTML = '<i>答</i><span></span>';
    reply.querySelector('span').textContent = event.text;
    pair.querySelector('.a').replaceWith(reply);
    pair.querySelector('form')?.remove();
    originals.delete(event.replyTo);
    return;
  }
  const pair = document.createElement('article');
  pair.className = 'qa pending';
  pair.dataset.question = event.id;
  pair.innerHTML =
    '<div class="q"><i>问</i></div><div class="a"><i>拟</i><span class="reply-line"></span><button class="intercept">拦截</button></div>';
  pair.querySelector('.q').append(event.text);
  originals.set(event.id, pair);
  historyList.prepend(pair);
  historyList.scrollTop = 0;
  if (event.at < 0) return;
  const form = document.createElement('form');
  form.hidden = true;
  form.innerHTML =
    '<input autocomplete="off" aria-label="改写笔仙的回复"><button type="button" class="release">放手</button><button class="replace">改写</button>';
  pair.append(form);
  const input = form.querySelector('input');
  let composing = false;
  input.addEventListener('compositionstart', () => (composing = true));
  input.addEventListener('compositionend', () => (composing = false));
  input.oninput = () => stroke();
  pair.querySelector('.intercept').onclick = () => {
    const current = box.intercept(event.id);
    if (current === undefined) return;
    input.value = current;
    refreshBox();
    input.focus({ preventScroll: true });
    input.select();
  };
  form.querySelector('.release').onclick = () => {
    box.cancel();
    refreshBox();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (composing) return;
    box.submit(event.id, input.value);
    refreshBox();
  };
  refreshBox();
}
window.screenUI = {
  chat,
  live,
  film,
  question,
  bindInbox,
  refreshBox,
  avatarUrl: _.avatarUrl,
  publicRow: _.renderMsg,
};
document.addEventListener(
  'click',
  (event) => {
    const hit = event.target.closest('.m-name,.m-av');
    if (!hit) return;
    event.stopImmediatePropagation();
    const name = hit.closest('.msg').querySelector('.m-name')?.dataset.user;
    if (name) window.screenUI.select(name);
  },
  true,
);
// The shared player normally ticks in wall time. This isolated page owns
// only the two visible readouts. Let its world clock drive both, even on hold.
function readout(selector) {
  const original = document.querySelector(selector);
  const node = original.cloneNode(true);
  original.replaceWith(node);
  return node;
}
const elapsed = readout('.ov-badge .up'),
  remaining = readout('.ov-pomo b');
let lastSecond = -1;
window.screenUI.sync = (ms) => {
  const second = Math.floor(ms / 1000);
  if (second === lastSecond) return;
  lastSecond = second;
  elapsed.textContent = WW.clock.fmtDur(540 + second);
  remaining.textContent = WW.clock.fmtDur(960 - second);
};
