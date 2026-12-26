import { rememberCrop, expandView } from './transition.js';
import { archive } from './archive.js';
import { screen } from './screen.js';

const length = (events) => Math.max(...events.map((e) => e.at + (e.duration || 0)));
const sequence = (events, period = 0) => ({ events, period, t: 0, index: 0 });
const cyclic = (group) => sequence(group.events, group.period);
const narrative = new Set(['public', 'reply', 'join', 'question', 'answer', 'dm']);

export function watch({ wall, script, episodes, live, sound, pen }) {
  const views = new Map(),
    jobs = new Map(),
    loans = new Map();
  const events = script.initial.slice();
  const slots = [];
  let entered = false;
  let phase = 'intro',
    active = 'cheese',
    scene = sequence(script.intro),
    unlockDay = 0;
  const desk = {
    archive: archive(episodes.find((d) => d.day === 868)),
    script,
    episodes,
    history: events,
    sound,
    now: 0,
    pace: 1.75,
    views,
    start() {
      entered = true;
    },
    choose,
    deliver,
    disturb,
    occupied: (id) => loans.has(id),
    get phase() {
      return phase;
    },
    get active() {
      return active;
    },
  };
  const compound = document.createElement('div');
  compound.className = 'desk';
  wall.append(compound);

  function layout() {
    const ids = [...views.keys()];
    compound.dataset.size = ids.length;

    for (const [i, id] of ids.entries()) {
      const view = views.get(id);
      view.main = id === active;
      view.page.classList.toggle('primary', view.main);
      view.page.style.gridArea = view.main ? 'primary' : 's' + (slots.indexOf(id) + 1);
      view.layout(i + 1);
    }
    const prime = views.get(active).page;
    compound.style.setProperty('--w', prime.clientWidth + 'px');
    compound.style.setProperty('--h', prime.clientHeight + 'px');
  }
  function open(id) {
    if (views.has(id)) return;
    const v = screen(id, desk);
    if (id !== active) slots.push(id);
    views.set(id, v);
    compound.append(v.page);
    if (unlockDay) v.event({ unlockDay });
    layout();
    v.focus('public');
    if (views.size > 1) {
      sound('glitch_stut_1', 0.16);
      v.page.animate(
        [
          { opacity: 0.1, filter: 'contrast(4) grayscale(1)' },
          { opacity: 1, filter: 'none' },
        ],
        680,
      );
    }
  }
  window.addEventListener('resize', layout);
  function choose(id) {
    if (!views.has(id) || id === active) return;
    for (const copy of wall.querySelectorAll('.departure')) copy.remove();
    const source = rememberCrop(views.get(id), views.get(active));
    slots[slots.indexOf(id)] = active;
    active = id;
    layout();
    sound('page_1', 0.24);
    const selected = views.get(id);
    expandView(selected, source);
    if (selected.page.classList.contains('receptive') && matchMedia('(pointer:fine)').matches)
      selected.input.focus({ preventScroll: true });
  }
  window.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.target.tagName === 'INPUT') {
      if (e.code === 'Escape') e.target.blur();
      return;
    }
    if (/^[1-5]$/.test(e.key)) choose([...views.keys()][Number(e.key) - 1]);
    if (e.key === 'Enter') views.get(active)?.input.focus();
  });
  function change(next, seq) {
    scene = seq;
    phase = next;
    wall.dataset.phase = next;
  }
  // Hold only this person's local actions. The public conversation and
  // other four windows continue while a response is pending.
  function disturb(id) {
    const view = views.get(id);
    if (!['after', 'loops'].includes(phase) || loans.has(id) || view.receptive) return;
    const seq = sequence(script.disturbance[id]);
    seq.disturbance = true;
    loans.set(id, seq);
  }
  function deliver(id, text) {
    if (id !== active || !['gate', 'after', 'loops'].includes(phase) || loans.has(id)) return false;
    const intent = script.intents.find((t) => new RegExp(t.pattern, 'iu').test(text)).id;
    const view = views.get(id);
    view.allow(false);
    if (jobs.has(id)) delete jobs.get(id).allowAt;
    view.page.querySelector('.typing').textContent = '';
    const note = view.page.querySelector('.ghost');
    note.textContent = text;
    sound('pen_drag', 0.33);
    const reply = sequence(script.reactions[id][intent]);
    reply.t = -1550;
    if (phase === 'gate') change('response', reply);
    else loans.set(id, reply);
    return true;
  }
  function dispatch(e, personal = false) {
    if (e.kind === 'unlock' || e.kind === 'join') open(e.actor);
    if (e.unlockDay) {
      unlockDay = e.unlockDay;
      desk.archive.preload();
    }
    if (narrative.has(e.kind)) events.push(e);
    if (e.kind === 'gate') {
      change('gate', cyclic(script.waiting));
      views.get(e.actor).allow(true);
      sound('pen_tap_2', 0.29);
      return;
    }
    if (phase === 'loops' && e.kind === 'erase' && !loans.has(e.actor)) {
      const job = jobs.get(e.actor);
      job.allowAt = desk.now + e.duration;
    }
    if (e.kind === 'draft' || e.kind === 'focus') {
      const v = views.get(e.actor);
      if (!loans.has(e.actor) && phase === 'loops' && v && !v.input.value) v.allow(false);
    }
    for (const view of views.values()) {
      const held = !personal && loans.has(view.id) && e.actor === view.id;
      if (!held || narrative.has(e.kind)) view.event(e, held);
    }
    if (e.id === 'claim') {
      WW.action.frame('momo', 'stare_silent', () => live.snapStare(3900));
      WW.action.endTrack('momo', true);
      sound('breath_in_3', 0.36);
      views.get('cheese').page.classList.add('claimed');
    }
    if (e.kind === 'reply' || e.kind === 'answer') sound('pen_tap_3', 0.19);
  }
  function advance(seq, dt, personal = false) {
    seq.t += dt;
    while (seq.index < seq.events.length && seq.events[seq.index].at <= seq.t) {
      dispatch(seq.events[seq.index++], personal);
    }
    if (seq.period && seq.t >= seq.period) {
      seq.t -= seq.period;
      seq.index = 0;
    }
    return !seq.period && seq.t > length(seq.events) + 900;
  }
  function update(dt) {
    desk.now += dt;
    for (const [id, seq] of loans) {
      if (advance(seq, dt, true)) {
        loans.delete(id);
        const view = views.get(id);
        view.page.querySelector('.ghost').textContent = '';
        if (seq.disturbance) view.allow(true);
      }
    }
    if (phase !== 'loops') {
      const prior = scene;
      if (!advance(prior, dt) || prior !== scene) return;
      if (phase === 'response') {
        views.get('cheese').page.querySelector('.ghost').textContent = '';
        change('after', sequence(script.afterGray));
      } else if (phase === 'after') {
        for (const id of views.keys()) jobs.set(id, cyclic(script.loops[id]));
        change('loops', null);
      }
    } else
      for (const [id, job] of jobs) {
        const view = views.get(id);
        if (loans.has(id) || view.composing) continue;
        if (view.receptive && view.input.value && document.activeElement === view.input) continue;
        advance(job, dt);
        if (job.allowAt !== undefined && desk.now >= job.allowAt) {
          delete job.allowAt;
          view.allow(true);
        }
      }
  }

  const picture = document.createElement('canvas');
  picture.width = 960;
  picture.height = 540;
  const ctx = picture.getContext('2d', { alpha: false });
  live.on('frame', () => {
    live.compose(ctx);
    for (const view of views.values()) view.draw(picture);
  });
  let prev = performance.now();
  function tick(t) {
    const dt = Math.max(0, Math.min(120, t - prev)) / desk.pace;
    prev = t;
    if (!document.hidden) {
      if (entered || views.size === 0) update(dt);
      const replay =
        views.get(active).active === 'archive'
          ? views.get(active)
          : [...views.values()].find((v) => v.active === 'archive');
      desk.archive.follow(replay || null);
      for (const view of views.values()) view.frame(desk.now, dt);
      pen.muted = views.get(active).quiet;
    }
    requestAnimationFrame(tick);
  }
  change('intro', scene);
  tick(prev);
  return desk;
}
