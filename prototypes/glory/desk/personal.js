// Browsing uses a separate selection and playback position. Only world.js
// can move the viewer, acknowledge mail or discover a waiting line.
export function personal({ doc, sim, story, video, face, names, msg, time, photo, sound, openPhoto, leave }) {
  const $ = (s) => doc.querySelector(s);
  const ui = doc.defaultView.screenUI;
  const make = (tag, cls, text) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const input = $('#ink'),
    feed = $('#feed'),
    slot = $('#pending'),
    seek = $('#replay input');
  const canvas = $('#replay canvas').getContext('2d');
  const replay = story.replay;
  const label = (k) =>
    names[k] || { public: '公屏', box: '提问箱', study: '自习', history: '历史', archive: '回放' }[k];
  let pinned = null,
    view = '',
    owner = null,
    composing = false,
    paused = false,
    pos = 0,
    last = 0,
    logKey = '',
    contactsKey = '',
    lastScroll = 1;
  const current = () => pinned || sim.inside?.page;
  function follow() {
    pinned = null;
    paused = false;
    feed.blur();
    input.blur();
    logKey = '';
    draw();
  }
  function browse(page, position) {
    if (!sim.inside) return;
    if (page === 'dm') {
      const id = sim.inside.id;
      const e = sim.inside.log.findLast((e) => e.kind === 'dm');
      page = e
        ? e.actor === id
          ? e.target
          : e.actor
        : sim.viewers.find((p) => p.online && p !== sim.inside).id;
    }
    if (page === 'archive') {
      const p = sim.inside;
      const visited = p.page === 'archive' || p.log.some((e) => e.kind === 'focus' && e.target === 'archive');
      if (!visited) {
        page = 'history';
      } else {
        pos = position ?? p.pos;
        paused = false;
      }
    }
    pinned = page;
    logKey = '';
    draw();
  }
  function reset() {
    pinned = null;
    paused = false;
    input.blur();
    logKey = '';
    view = '';
    owner = null;
    draw();
  }
  $('#exit').onclick = leave;
  $('#follow').onclick = follow;
  $('#views').onclick = (e) => {
    const page = e.target.dataset.view;
    if (page) browse(page);
  };
  $('#interfere').onclick = () => {
    sim.disturb();
    draw();
  };
  seek.oninput = () => {
    pinned = 'archive';
    pos = +seek.value;
    draw();
  };
  for (const type of ['wheel', 'touchmove']) {
    feed.addEventListener(
      type,
      () => {
        if (!pinned) pinned = view;
      },
      { passive: true },
    );
  }
  $('#play').onclick = () => {
    pinned = 'archive';
    paused = !paused;
    draw();
  };
  $('#draft img').src = photo.src;
  $('#draft').onclick = (e) => (e.target.tagName === 'IMG' ? openPhoto() : input.focus());
  $('#remove').onclick = () => {
    sim.inside.placed.delete(view);
    draw();
  };
  input.addEventListener('compositionstart', () => (composing = true));
  input.addEventListener('compositionend', () => (composing = false));
  input.oninput = () => {
    if (!owner) return;
    if (input.value) owner.notes.set(view, input.value);
    else owner.notes.delete(view);
    sound.scratch();
    controls();
  };
  function commit(placing) {
    if (composing || !owner || owner !== sim.inside || !input.value.trim()) return;
    if (placing) {
      if (!sim.inputBox(view)) return;
      sim.place(view, input.value);
    } else sim.send(input.value);
    owner.notes.delete(view);
    input.value = '';
    input.blur();
    draw();
  }
  $('#place').onclick = () => commit(true);
  $('#writer form').onsubmit = (e) => {
    e.preventDefault();
    commit(false);
  };
  function controls() {
    $('#send').disabled = $('#place').disabled = !input.value.trim();
    $('#place').hidden = !sim.inputBox(view);
    $('#place').textContent = owner.placed.has(view) ? '替换留字' : '留在此框';
  }
  function contacts(p) {
    const peers = sim.viewers.filter((v) => v.online && v !== p);
    const key = [p.id, view, peers.length, ...p.unread, '/', ...p.placed.keys()].join('|');
    if (key === contactsKey) return;
    contactsKey = key;
    $('#contacts').replaceChildren();
    for (const v of peers) {
      const b = make('button', v.id === view ? 'active' : '');
      b.dataset.peer = v.id;
      b.classList.toggle('unread', p.unread.has(v.id));
      b.classList.toggle('placed', p.placed.has(v.id));
      const img = make('img', '');
      img.src = face(v.id);
      img.alt = '';
      b.append(img, names[v.id]);
      b.onclick = () => browse(v.id);
      $('#contacts').append(b);
    }
  }
  function picture() {
    const zoom = make('button', 'dmm-img');
    zoom.append(photo.cloneNode());
    zoom.onclick = openPhoto;
    return zoom;
  }
  function dm(e) {
    const item = make('div', 'dm-msg' + (e.actor === owner.id ? ' is-me' : ''));
    const avatar = make('img', 'dmm-av');
    avatar.src = face(e.actor);
    avatar.alt = '';
    const bubble = make('div', 'dmm-bubble');
    bubble.append(make('div', 'dmm-meta', names[e.actor]), make('p', 'dmm-text', e.text));
    if (e.photo) bubble.append(picture());
    item.append(avatar, bubble);
    feed.append(item);
  }
  function record(e) {
    const peer = e.kind === 'dm' ? (e.actor === owner.id ? e.target : e.actor) : e.target;
    const titles = {
      focus: '浏览',
      seek: '回放',
      gray: e.placedAt != null ? '已看见留字' : '灰字',
      question: '问',
      answer: '答',
      echo: '画面干扰',
      erase: '删字',
      public: '公屏',
      dm: '私聊',
    };
    const route = e.kind === 'seek' ? 'archive' : e.kind === 'public' ? 'public' : peer;
    const jump = view === 'history' && route;
    const item = make(jump ? 'button' : 'div', 'trace ' + e.kind);
    const channel =
      e.kind === 'seek'
        ? time(e.value)
        : e.kind === 'dm'
          ? names[e.actor] + ' → ' + names[e.target]
          : label(peer);
    item.append(
      make(
        'small',
        '',
        [titles[e.kind], channel === titles[e.kind] ? '' : channel].filter(Boolean).join(' · '),
      ),
    );
    if (e.text) item.append(e.text);
    if (e.photo) {
      const thumb = photo.cloneNode();
      thumb.onclick = (ev) => {
        ev.stopPropagation();
        openPhoto();
      };
      item.append(thumb);
    }
    if (jump) item.onclick = () => browse(route, e.value);
    feed.append(item);
  }
  function contents(p) {
    const cue = view === 'archive' ? replay.cues.findLastIndex((e) => e.at <= pos) : -1;
    const key = [
      view,
      p.id,
      p.log.length,
      sim.boxFeed.length,
      sim.publicFeed.length,
      cue,
      p.study,
      !!p.receipt,
    ].join('|');
    if (key === logKey && (pinned || p.scroll === lastScroll)) return;
    const keep = pinned && logKey && feed.scrollHeight - feed.clientHeight - feed.scrollTop > 14;
    const top = feed.scrollTop;
    lastScroll = p.scroll;
    logKey = key;
    feed.replaceChildren();
    if (view === 'history') {
      p.log.forEach(record);
    } else if (view === 'archive') {
      for (const e of replay.cues.slice(0, cue + 1)) {
        const row = make('button', 'trace cue');
        row.append(make('small', '', time(e.at) + '　' + e.user), e.text);
        row.onclick = () => browse('archive', e.at);
        feed.append(row);
      }
    } else if (view === 'study') {
      feed.append(make('p', 'trace', p.study || label(view)));
    } else if (view === 'box') {
      sim.boxFeed.forEach(record);
    } else {
      const list = p.log.filter((e) =>
        e.kind === 'dm'
          ? [e.actor, e.target].includes(view)
          : e.target === view &&
            ['gray', 'erase'].includes(e.kind) &&
            e.at !== p.receipt?.at &&
            e.at !== p.draft?.erasedAt,
      );
      if (view === 'public') list.push(...sim.publicFeed);
      for (const e of list.sort((a, b) => a.at - b.at)) {
        if (e.kind === 'dm') dm(e);
        else if (['public', 'reply'].includes(e.kind))
          feed.append(ui.publicRow({ ...msg(e), self: e.actor === p.id }));
        else record(e);
      }
    }
    feed.scrollTop = keep ? top : (feed.scrollHeight - feed.clientHeight) * (pinned ? 1 : p.scroll);
  }
  function renderWriter(p) {
    const d = p.draft?.target === view ? p.draft : null;
    $('#draft').hidden = !d;
    if (d) {
      $('#draft img').hidden = !d.photo;
      $('#draft span').textContent = sim.line(d) || d.visible;
      $('#draft').classList.toggle('deleted', d.deleted && !sim.line(d));
    }
    const note = p.placed.get(view);
    slot.hidden = !note;
    if (note) $('#pending span').textContent = note.text;
    const receipt = p.receipt;
    $('#receipt').hidden = !receipt;
    if (receipt) {
      const age = sim.clock.now - receipt.at;
      $('#receipt').textContent =
        age > 1500 && receipt.reaction
          ? names[p.id] + '　' + receipt.reaction.slice(0, 1 + Math.floor((age - 1500) / 140))
          : receipt.text;
    }
    controls();
  }
  const pointer = make('div', 'viewer-cursor');
  pointer.setAttribute('aria-hidden', 'true');
  doc.body.append(pointer);
  function track(p) {
    const target = p.cursor?.target;
    const dest =
      target === 'close' ? $('#account') : target === 'input' ? $('#ink') : p.draft ? $('#draft') : null;
    pointer.hidden = !!pinned || !dest;
    if (pointer.hidden) return;
    const r = dest.getBoundingClientRect();
    const k = target === 'close' ? 0.97 : 0.62;
    pointer.style.transform =
      'translate(' + (r.left + k * r.width) + 'px,' + (r.top + r.height * 0.42) + 'px)';
    pointer.textContent = names[p.id];
  }
  function draw() {
    const p = sim.inside;
    const elapsed = sim.clock.now - last;
    last = sim.clock.now;
    doc.body.classList.toggle('inside', !!p);
    doc.body.classList.toggle('slow', sim.clock.rate < 0.98);
    $('#personal').hidden = $('#account').hidden = !p;
    if (!p) {
      $('#replay').hidden = $('#interfere').hidden = true;
      pointer.hidden = true;
      video.follow(null);
      return;
    }
    const next = current();
    if (p !== owner || next !== view) {
      owner = p;
      view = next;
      logKey = '';
      composing = false;
      input.value = p.notes.get(view) || '';
      const target = names[p.id];
      input.placeholder = '灰字 → ' + target;
      input.setAttribute('aria-label', input.placeholder);
      $('#account img').src = face(p.id);
      $('#account strong').textContent = names[p.id];
    }
    const playing = view === 'archive';
    $('#replay').hidden = !playing;
    $('#interfere').hidden = playing || p.page === 'archive';
    video.follow(playing ? p : null);
    if (playing) {
      if (!pinned) pos = p.pos;
      else if (!paused) pos = Math.min(replay.duration, pos + elapsed / 1000);

      video.render(p.id, pos, canvas);
      $('#replay time').textContent = time(pos) + ' / ' + time(replay.duration);
      seek.value = pos;
      $('#play').textContent = paused ? '▶' : 'Ⅱ';
    } else {
      $('#interfere').disabled = p.echoUntil > sim.clock.now;
    }
    const visited = p.page === 'archive' || p.log.some((e) => e.kind === 'focus' && e.target === 'archive');
    $('[data-view=archive]').hidden = !visited;
    for (const btn of doc.querySelectorAll('[data-view]'))
      btn.classList.toggle('active', btn.dataset.view === (names[view] ? 'dm' : view));
    $('#follow').textContent = pinned ? '返回实时' : '实时';
    $('#follow').classList.toggle('detached', !!pinned);
    const context = [names[p.id], label(view)].join(names[view] ? ' → ' : ' · ');
    $('#context').textContent = context;
    if (pinned) $('#context').append(make('span', '', names[p.id] + ' · ' + label(p.page)));
    $('#writer footer span').textContent = sim.inputBox(view) ? label(view) : '';
    contacts(p);
    renderWriter(p);
    contents(p);
    track(p);
  }
  function focusInk() {
    if (!sim.inside) return;
    input.focus({ preventScroll: true });
  }
  input.onfocus = () => {
    if (!pinned) pinned = view;
  };
  return {
    draw,
    reset,
    browse,
    follow,
    focusInk,
    get view() {
      return current();
    },
    get composing() {
      return composing;
    },
  };
}
