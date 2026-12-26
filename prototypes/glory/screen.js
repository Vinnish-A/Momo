// A window stays mounted when it moves to the side. Its preview is a camera
// on the same DOM, including the actual scroll position and unfinished input.
const faces = {
  cheese: 'zhishi.jpg',
  27: 'default.svg',
  xiaoman: 'xiaoman.jpg',
  night: 'yehang.jpg',
  newcomer: 'me.svg',
  momo: 'her.svg',
};
const avatar = (a) => '<img class="av" alt="" src="/img/ui/av-' + faces[a] + '">';
const icon = (id) =>
  '<svg class="ic" aria-hidden="true"><use href="/img/ui/icons.svg#i-' + id + '"></use></svg>';
const clock = (n) => new Date(Math.floor(n) * 1000).toISOString().slice(11, 19);
const cap = (v, hi) => Math.max(0, Math.min(v, hi));
const cursor =
  '<svg viewBox="0 0 22 28"><path fill="#28232c" stroke="white" stroke-width="1.7" d="M2 2L19 17H11L15 25L11 27L7 19L2 24Z"/></svg>';
function el(tag, cls, text) {
  const n = document.createElement(tag);
  n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
export function screen(id, desk) {
  const { names, replay } = desk.script;
  const page = el('section', 'view');
  page.dataset.actor = id;
  page.innerHTML = `
    <div class="paper">
      <header>
        <div class="brand">${avatar('momo')}寞寞自习</div>
        <span class="tab here" data-zone="public">直播</span><span class="tab" data-zone="archive">回放</span>
        <div class="me">${avatar(id)}<b>${names[id]}</b></div>
      </header>
      <div class="body">
        <div class="column">
          <div class="movie" data-zone="movie">
            <canvas width="960" height="540"></canvas>
            <div class="badge"><i></i>直播中</div><div class="pom">${icon('tomato')}<time></time></div>
            <div class="controls">${icon('mic-off')}<button type="button" aria-label="写字声">${icon('volume')}${icon('volume-x')}</button></div>
            <div class="tape" hidden><div class="sub"></div><div class="track" data-zone="timeline"><div><i></i></div><output></output></div></div>
          </div>
          <div class="author">${avatar('momo')}<div><strong>陪你自习 · 第1030天</strong><span>寞寞</span></div>
          <div class="wave">${'<i></i>'.repeat(16)}</div></div>
          <div class="remarks" hidden></div><div class="shelf"><h2>${icon('play-circle')}往期回放</h2><div class="covers"></div></div>
          <div class="work" hidden><img src="/img/recs/study_math.jpg" alt=""><p></p></div>
        </div>
        <aside>
          <nav><div data-tab="public">${icon('chat')}公屏</div><div data-tab="dm">${icon('mail')}私聊</div><div data-zone="box" data-tab="box">${icon('qmark')}提问箱</div></nav>
          <div class="contact" hidden></div>
          <div class="log"></div>
          <div class="composer" data-zone="input">
            <div class="keyline"><span class="typing"></span><span class="caret"></span></div>
            <form hidden><input aria-label="灰字" maxlength="64" autocomplete="off" spellcheck="false" /><button aria-label="递灰字">↵</button></form>
            <footer>${icon('smile')}${icon('gift-coin')}<span class="ghost"></span>${icon('send')}</footer>
          </div>
        </aside>
      </div>
      <div class="mouse">${cursor}</div>
    </div>
    <button class="swap" aria-label="${names[id]}"><span>${avatar(id)}${names[id]}<kbd></kbd></span></button>`;
  const $ = (s) => page.querySelector(s);
  const paper = $('.paper'),
    log = $('.log'),
    mouse = $('.mouse'),
    form = $('form'),
    input = $('input'),
    typing = $('.typing');
  const ctx = $('canvas').getContext('2d', { alpha: false });
  const contact = $('.contact'),
    work = $('.work'),
    tape = $('.tape');
  const clips = desk.episodes.map((d) => {
    const node = el('div', 'cover');
    node.innerHTML = `<div><img src="/img/thumbs/${d.id}.jpg" alt=""><small>${clock(d.durSec)}</small></div><span>${d.title}</span>`;
    node.hidden = d.day === 868;
    $('.covers').append(node);
    return { node, day: d.day };
  });
  for (const comment of replay.comments) {
    const row = el('p', '', comment.text);
    row.prepend(el('small', '', comment.user + '　' + clock(comment.at) + '　'));
    $('.remarks').append(row);
  }
  let current = 'public',
    zone = 'movie',
    pos = 0,
    seek = null,
    scroll = null,
    edit = null,
    quietUntil = 0;
  let compose = false,
    lastSec = -1,
    lastDeleted = '',
    lastViewed = '',
    tail = true;
  const archiveImage = new Image();
  archiveImage.src = '/img/thumbs/d0868.jpg';
  const route = () =>
    current === 'archive' ? 'archive' : current === 'study' ? 'public' : names[current] ? 'dm' : current;
  const matches = (e) => {
    if (route() === 'dm')
      return (
        e.kind === 'dm' &&
        ((e.actor === id && e.target === current) || (e.actor === current && e.target === id))
      );
    if (route() === 'box') return e.kind === 'question' || e.kind === 'answer';
    return route() === 'public' && ['public', 'reply', 'join'].includes(e.kind);
  };
  function post(e) {
    const cls = e.kind + (e.actor === id ? ' own' : '');
    const row = el('div', 'msg ' + cls);
    if (e.kind === 'join') {
      row.append(el('span', 'arrival', names[e.actor] + ' 进入直播间'));
    } else {
      const q = e.kind === 'question';
      const name = q ? '匿名' : (e.user ?? names[e.actor]);
      const who = q ? null : (e.actor ?? Object.keys(names).find((a) => names[a] === name));
      if (who) row.insertAdjacentHTML('beforeend', avatar(who));
      else row.append(el('i', 'initial', q ? '?' : name.slice(0, 1)));
      const body = el('div', 'copy');
      const caption = el('div', 'signature', name);
      if (!q && who === 'momo') caption.append(el('small', '', '主播'));
      if (e.atLabel) caption.append(el('small', 'when', e.atLabel));
      body.append(caption, el('p', '', e.text));
      row.append(body);
    }
    log.append(row);
    if (tail) log.scrollTop = log.scrollHeight;
    return row;
  }
  function history() {
    tail = true;
    log.replaceChildren();
    if (route() === 'archive') {
      const pool = replay.cues.filter((e) => e.at <= pos);
      for (const e of pool.slice(-16)) post({ ...e, kind: 'replay', atLabel: clock(e.at) });
    } else for (const e of desk.history.filter(matches)) post(e);
    log.scrollTop = log.scrollHeight;
  }
  log.addEventListener(
    'wheel',
    () => {
      scroll = null;
      tail = false;
    },
    { passive: true },
  );
  log.addEventListener('scroll', () => {
    tail = log.scrollHeight - log.scrollTop - log.clientHeight < 15;
  });
  function move(target, ms = 570) {
    zone = target;
    const t = $('[data-zone="' + target + '"]') || $('.body');
    const width = paper.clientWidth,
      height = paper.clientHeight;
    const box = t.getBoundingClientRect(),
      base = paper.getBoundingClientRect();
    if (!base.width) return;
    const scale = base.width / width;
    let x = (box.left - base.left) / scale + t.offsetWidth * 0.56,
      y = (box.top - base.top) / scale + t.offsetHeight * 0.52;
    if (target === 'close') {
      x = width - 16;
      y = 13;
    }
    if (target === 'log') {
      const r = log.getBoundingClientRect();
      x = (r.left - base.left) / scale + log.clientWidth * 0.87;
      y = (r.top - base.top) / scale + log.clientHeight * 0.64;
    }
    if (target === 'input') {
      x = (box.left - base.left) / scale + t.clientWidth * 0.7;
      y = (box.top - base.top) / scale + 24;
    }
    if (target === 'study') {
      x = width * 0.34;
      y = height * 0.51;
    }
    if (target === 'timeline') {
      x = (box.left - base.left) / scale + (pos / replay.duration) * t.firstElementChild.clientWidth;
      y = (box.top - base.top) / scale + 4;
    }
    mouse.style.transitionDuration = ms + 'ms';
    mouse.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    crop();
  }
  function crop() {
    if (api.main) return;
    let target =
      zone === 'study'
        ? work
        : zone === 'movie'
          ? $('.movie')
          : zone === 'timeline'
            ? $('.track')
            : zone === 'input'
              ? $('.composer')
              : log;
    const w = page.clientWidth,
      h = page.clientHeight - paper.offsetTop,
      W = paper.offsetWidth,
      H = paper.offsetHeight;
    if (!w || !h || !W) return;
    const wide = zone === 'study' || zone === 'movie' || zone === 'timeline';
    // offsetParent may be the sidebar, column or video. Sum local offsets
    // before the moving camera transform, never remeasure a tweened scale.
    let x = 0,
      y = 0;
    for (let el = target; el && el !== paper; el = el.offsetParent) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    const scale = Math.max(
      w / W,
      h / H,
      wide
        ? Math.max(w / target.clientWidth, h / ($('.movie').clientHeight || 1))
        : Math.max(w / target.clientWidth, Math.min(0.68, h / 180)),
    );
    x += target.clientWidth * 0.5;
    y += wide && zone !== 'timeline' ? target.clientHeight * 0.5 : target.clientHeight - (h / scale) * 0.48;
    if (zone === 'input') y = H - (h / scale) * 0.48;
    if (!wide && zone !== 'input') {
      const logTop = y - target.clientHeight + (h / scale) * 0.48;
      if (scroll) y = logTop + log.clientHeight * 0.55;
      if (log.scrollHeight <= log.clientHeight) {
        const end = log.lastElementChild;
        if (end)
          y = Math.min(y, logTop + end.offsetTop - log.offsetTop + end.offsetHeight - (h / scale) * 0.37);
      }
    }
    const left = cap(x * scale - w * 0.5, W * scale - w),
      top = cap(y * scale - h * 0.5, H * scale - h);
    paper.style.transform = 'translate(' + -left + 'px,' + -top + 'px) scale(' + scale + ')';
  }
  function focus(target) {
    current = target;
    page.dataset.focus = target;
    const tab = route();
    scroll = null;
    for (const el of page.querySelectorAll('[data-tab]')) el.classList.toggle('here', el.dataset.tab === tab);
    for (const el of page.querySelectorAll('header .tab'))
      el.classList.toggle('here', el.dataset.zone === (tab === 'archive' ? 'archive' : 'public'));
    contact.hidden = tab !== 'dm' && tab !== 'archive';
    if (tab === 'dm') contact.innerHTML = avatar(target) + '<b>' + names[target] + '</b>';
    if (tab === 'archive') contact.textContent = replay.title;
    tape.hidden = tab !== 'archive';
    $('.remarks').hidden = tab !== 'archive';
    $('.shelf').hidden = tab === 'archive';
    work.hidden = target !== 'study';
    $('.author strong').textContent = tab === 'archive' ? replay.title : '陪你自习 · 第1030天';
    $('.author span').textContent =
      tab === 'archive' ? desk.episodes.find((e) => e.day === 868).desc : '寞寞';
    history();
    move(
      tab === 'archive'
        ? 'timeline'
        : target === 'study'
          ? 'study'
          : target === 'public' && id === 'xiaoman'
            ? 'movie'
            : 'log',
    );
  }
  function allow(on) {
    form.hidden = !on;
    page.classList.toggle('receptive', on);
    $('.ghost').textContent = on ? '灰字' : '';
    if (on) {
      edit = null;
      typing.textContent = '';
      input.placeholder = lastDeleted;
      move('input');
      if (api.main && matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true });
    } else input.blur();
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!api.main || !text || compose || form.hidden) return;
    if (desk.deliver(id, text)) input.value = '';
  };
  input.addEventListener('compositionstart', () => (compose = true));
  input.addEventListener('compositionend', () => (compose = false));
  input.addEventListener('blur', () => (compose = false));
  $('.swap').onclick = () => desk.choose(id);
  $('.keyline').onclick = () => {
    if (api.main && typing.textContent && desk.phase === 'loops' && !desk.occupied(id)) allow(true);
  };
  $('.movie').onclick = () => {
    if (api.main && route() !== 'archive') {
      desk.disturb(id);
      quietUntil = desk.now + 4500;
      desk.sound('glitch_stut_2', 0.17);
      page.classList.add('quiet');
    }
  };
  function event(e, held = false) {
    const length = e.duration || 500;
    if (e.unlockDay) {
      for (const { node, day } of clips)
        if (day === e.unlockDay) {
          node.hidden = false;
          $('.covers').prepend(node);
        }
    }
    if (matches(e)) {
      const row = post(e);
      if (api.main)
        row.animate(
          [
            { opacity: 0.1, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'none' },
          ],
          300,
        );
      if (e.kind === 'dm' || e.kind === 'answer' || (e.kind === 'reply' && e.id === 'claim')) move('log');
    }
    if (e.actor !== id || held) return;
    switch (e.kind) {
      case 'focus':
        focus(e.target);
        break;
      case 'cursor':
        move(e.target, length * desk.pace);
        break;
      case 'draft':
        move('input');
        lastDeleted = e.text;
        edit = { text: e.text, start: desk.now, length, erase: false };
        break;
      case 'erase':
        edit = { text: typing.textContent, start: desk.now, length, erase: true };
        if (api.main) desk.sound('dm_tape_snap_erase', 0.19);
        break;
      case 'dm':
      case 'public':
      case 'question':
        edit = null;
        typing.textContent = '';
        move(e.kind === 'public' && id === 'xiaoman' ? 'movie' : 'log');
        break;
      case 'study':
        work.hidden = false;
        move('study');
        $('.work p').textContent = e.text;
        $('.work p').animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          length * desk.pace,
        );
        break;
      case 'seek':
        seek = { from: pos, to: e.value, start: desk.now, length };
        break;
      case 'scroll':
        scroll = {
          from: log.scrollTop,
          to: (log.scrollHeight - log.clientHeight) * e.value,
          start: desk.now,
          length,
        };
        move('log');
        break;
    }
  }
  function frame(now, dt) {
    if (edit) {
      const f = cap((now - edit.start) / edit.length, 1);
      const chars = Array.from(edit.text);
      const text = chars.slice(0, Math.round((edit.erase ? 1 - f : f) * chars.length)).join('');
      if (typing.textContent !== text) typing.textContent = text;
      if (f === 1) edit = null;
    }
    if (scroll) {
      const f = cap((now - scroll.start) / scroll.length, 1);
      log.scrollTop = scroll.from + (scroll.to - scroll.from) * (0.5 - 0.5 * Math.cos(f * Math.PI));
      if (f === 1) {
        scroll = null;
        crop();
      }
    }
    if (quietUntil && now >= quietUntil) {
      quietUntil = 0;
      page.classList.remove('quiet');
    }
    const t = Math.floor((now * desk.pace) / 1000);
    if (lastSec !== t) {
      lastSec = t;
      $('time').textContent = clock(1500 - (t % 1500)).slice(3);
    }
    if (current !== 'archive') return;
    if (seek) {
      const f = cap((now - seek.start) / seek.length, 1);
      pos = seek.from + (seek.to - seek.from) * (0.5 - 0.5 * Math.cos(f * Math.PI));
      move('timeline', 0);
      if (f === 1) seek = null;
    } else pos = cap(pos + (dt * desk.pace) / 1000, replay.duration);
    const mark = clock(pos);
    if (lastViewed !== mark) {
      $('.track output').textContent = mark + ' / ' + clock(replay.duration);
      $('.track i').style.width = (pos / replay.duration) * 100 + '%';
      history();
      const line = replay.cues.findLast((e) => pos - e.at >= 0 && pos - e.at < 4);
      $('.sub').textContent = line ? line.user + '　' + line.text : '';
      lastViewed = mark;
    }
    if (archiveImage.naturalWidth) ctx.drawImage(archiveImage, 0, 0, 960, 540);
    desk.archive.render(id, pos, ctx);
  }
  const api = {
    id,
    page,
    paper,
    main: false,
    move,
    focus,
    event,
    frame,
    allow,
    input,
    layout(n) {
      $('.swap kbd').textContent = n;
      $('.swap').disabled = api.main;
      paper.inert = !api.main;
      if (api.main) paper.style.transform = 'none';
      requestAnimationFrame(() => {
        if (tail) log.scrollTop = log.scrollHeight;
        move(zone, 0);
      });
    },
    draw(src) {
      if (current !== 'archive') ctx.drawImage(src, 0, 0, 960, 540);
    },
    get receptive() {
      return !form.hidden;
    },
    get composing() {
      return compose;
    },
    get quiet() {
      return current === 'archive' ? desk.archive.quiet(pos) : quietUntil > desk.now;
    },
    get active() {
      return current;
    },
  };
  return api;
}
