import { inbox } from './inbox.js';
// Times in the script and the model are world milliseconds. Only the player's
// writing budget uses elapsed real time, independent of which editor has focus.
export class Clock {
  now = 0;
  spent = 0;
  rest = 0;
  rate = 1;
  constructor(config) {
    this.config = config;
  }
  advance(real, writing) {
    const { rates, recoveryDelay, recoveryFactor } = this.config;
    const target = writing ? rates[Math.floor(this.spent / 10000)] : 1;
    const previous = this.rate;
    const ramp = Math.min(real, (Math.abs(target - previous) * 200) / 0.85);
    this.rate = previous + (Math.sign(target - previous) * ramp * 0.85) / 200;
    if (Math.abs(this.rate - target) < 1e-6) this.rate = target;
    this.now += (ramp * (previous + this.rate)) / 2 + (real - ramp) * this.rate;
    if (writing) {
      this.rest = 0;
      this.spent = Math.min((rates.length - 1) * 10000, this.spent + real);
    } else if (this.rate === 1) {
      this.rest += real - ramp;
      this.spent = Math.max(
        0,
        this.spent - recoveryFactor * Math.min(real, Math.max(0, this.rest - recoveryDelay)),
      );
    }
  }
}

export const order = ['cheese', '27', 'xiaoman', 'night', 'newcomer'];
export function world(story, notify) {
  const clock = new Clock(story.desk);
  const box = inbox(story.desk, clock);
  const viewers = order.map((id) => ({
    id,
    online: id !== 'newcomer',
    page: 'public',
    notes: new Map(),
    placed: new Map(),
    echoUntil: 0,
    receipt: null,
    log: [],
    unread: new Set(),
    pos: 0,
    scroll: 1,
  }));
  const who = (id) => viewers.find((p) => p.id === id);
  const publicFeed = [];
  const boxFeed = [];
  const queue = story.desk.events.slice();
  let inside = null,
    cutUntil = 0,
    discouraged = false,
    requested = false,
    leadSent = false,
    photoSent = false;
  function remember(p, event) {
    p.log.push({ at: clock.now, ...event });
  }
  function focus(p, page) {
    if (p.draft && p.page !== page) expire(p);
    if (p.page !== page) {
      p.page = page;
      p.scroll = 1;
      p.study = '';
      remember(p, { kind: 'focus', target: page });
    }
    p.unread.delete(page);
  }
  function say(e) {
    e = { at: clock.now, ...e };
    const p = who(e.actor);
    if (p) remember(p, e);
    if (e.kind === 'dm') {
      const recipient = who(e.target);
      remember(recipient, e);
      if (recipient.page !== e.actor && (e.at ?? clock.now) >= 0) recipient.unread.add(e.actor);
    } else {
      publicFeed.push(e);
      notify(e);
    }
  }
  function expire(p) {
    p.draft = null;
  }
  function erase(p, d) {
    if (d.deleted) return;
    d.visible = line(d);
    d.deleted = true;
    d.erasedAt = clock.now;
    remember(p, { kind: 'erase', text: d.visible, target: d.target });
  }
  function finish(p) {
    const d = p.draft;
    const stop = d.intent === 'stop';
    let target = d.target,
      text = d.send || d.text,
      photo = false;
    if (d.role === 'ask' && stop) {
      discouraged = true;
      target = 'public';
      text = d.stop;
    } else if (d.role === 'offer') {
      photoSent = !(stop || (discouraged && d.intent !== 'send'));
      photo = photoSent;
      if (!photo) text = d.stop;
    } else if (d.eraseAt != null || stop) {
      erase(p, d);
      expire(p);
      return;
    }
    if (d.role === 'request') requested = true;
    if (d.role === 'lead') leadSent = true;
    if (text !== d.text) erase(p, d);
    expire(p);
    const moved = p.page !== target;
    focus(p, target);
    if (moved) discover(p);
    say({ actor: p.id, kind: target === 'public' ? 'public' : 'dm', target, text, photo });
  }
  function start(p, e) {
    expire(p);
    focus(p, e.target);
    p.draft = { ...e, until: e.at + e.duration };
    discover(p);
  }
  function loop(p, at) {
    const { events, period } = story.loops[p.id];
    for (const [i, event] of events.entries()) {
      let e = { ...event, at: at + event.at };
      if (!leadSent && (e.target === 'archive' || e.kind === 'seek')) continue;
      if (!photoSent && e.requiresPhoto) continue;
      if (e.kind === 'draft') {
        const end = events.slice(i + 1).find((v) => ['draft', 'focus'].includes(v.kind))?.at ?? period;
        const eraseAt = events.slice(i + 1).find((v) => v.kind === 'erase').at - event.at;
        e = { ...e, kind: 'write', duration: Math.min(eraseAt + 3700, end - event.at), eraseAt };
      }
      if (e.kind !== 'erase') queue.push(e);
    }
    queue.push({ kind: 'loop', actor: p.id, at: at + period });
    queue.sort((a, b) => a.at - b.at);
  }
  function apply(e) {
    if (e.requiresRequest && !requested) return;
    if (e.requiresLead && !leadSent) return;
    if (e.requiresPhoto && !photoSent) return;
    const p = who(e.actor);
    switch (e.kind) {
      case 'cut':
        cutUntil = e.at + e.duration;
        break;
      case 'join':
        p.online = true;
        notify(e);
        break;
      case 'public':
        if (p && e.at >= 0 && p.page === 'public') discover(p);
        say(e);
        break;
      case 'reply':
      case 'dm':
        say(e);
        break;
      case 'focus':
        if (p.page !== e.target) {
          focus(p, e.target);
          discover(p);
        }
        break;
      case 'study':
        p.study = e.text;
        break;
      case 'scroll':
        p.scroll = e.value;
        break;
      case 'seek':
        p.pos = e.value;
        remember(p, e);
        break;
      case 'write':
        start(p, { ...e, target: e.target || p.page });
        break;
      case 'question':
        if (e.at >= 0) {
          if (p) {
            focus(p, 'box');
            remember(p, { kind: 'question', target: 'box', text: e.text });
          }
          box.open(
            e,
            queue.find((q) => q.replyTo === e.id),
          );
        }
        boxFeed.push({ kind: 'question', id: e.id, text: e.text, at: e.at });
        notify(boxFeed.at(-1));
        break;
      case 'answer': {
        const answer =
          e.at < 0 ? { kind: 'answer', at: e.at, text: e.text, replyTo: e.replyTo } : box.publish(e);
        boxFeed.push(answer);
        for (const viewer of viewers) {
          if (viewer.online && viewer.page === 'box') remember(viewer, { ...answer, target: 'box' });
        }
        notify(answer);
        break;
      }
      case 'loop':
        loop(p, e.at);
        break;
      case 'cursor':
        p.cursor = { ...e, until: e.at + e.duration };
        break;
    }
  }
  function advance(elapsed) {
    while (elapsed > 0) {
      const dt = Math.min(40, elapsed);
      elapsed -= dt;
      const before = clock.now;
      clock.advance(dt, !!inside || !!box.slot?.editing);
      for (const p of viewers) {
        if (p.page === 'archive')
          p.pos = Math.min(story.replay.duration, p.pos + (clock.now - before) / 1000);
        if (p.cursor?.until <= clock.now) p.cursor = null;
        if (p.receipt && clock.now - p.receipt.at >= 5000) p.receipt = null;
        const d = p.draft;
        if (!d) continue;
        if (d.eraseAt != null && clock.now >= d.at + d.eraseAt) erase(p, d);
        if (clock.now >= d.until) finish(p);
      }
      while (queue.length && queue[0].at <= clock.now) apply(queue.shift());
    }
  }
  function enter(p) {
    if (p?.online) inside = p;
  }
  function inputBox(page) {
    return page === 'public' || who(page)?.online;
  }
  function place(page, text) {
    if (!inside?.online || !inputBox(page) || page === inside.id || !text.trim()) return;
    inside.placed.set(page, { at: clock.now, text: text.trim() });
  }
  function discover(p) {
    // Only the viewer opening or starting to use a box consumes its one line.
    const note = p.placed.get(p.page);
    if (!note) return;
    p.placed.delete(p.page);
    deliver(p, note.text, note.at);
  }
  function send(text) {
    if (!inside?.online || !text.trim()) return;
    deliver(inside, text.trim());
  }
  function disturb() {
    if (!inside?.online || inside.echoUntil > clock.now || inside.page === 'archive') return;
    inside.echoUntil = clock.now + 1650;
    remember(inside, { kind: 'echo', target: inside.page });
  }
  function deliver(p, text, placedAt) {
    const d = p.draft;
    const intent = story.intents.find(({ pattern }) => new RegExp(pattern, 'iu').test(text)).id;
    const reaction = story.reactions[p.id][intent].find((e) => e.kind === 'draft');
    const event = { kind: 'gray', target: p.page, at: clock.now, text, placedAt };
    remember(p, event);
    p.receipt = { ...event, reaction: !d?.role ? reaction?.text : null };
    const refuses = story.desk.resist[p.id];
    if (!d || (refuses && new RegExp(refuses, 'u').test(text))) return;
    d.intent = story.desk.rules.find(([, pattern]) => new RegExp(pattern, 'iu').test(text))?.[0] || 'other';
    if (['ask', 'offer'].includes(d.role) || d.intent === 'stop') {
      d.until = Math.min(d.until, clock.now + 2350);
      if (d.intent === 'stop') erase(p, d);
    }
  }
  function line(d) {
    const age = clock.now - d.at;
    const count = Math.min(d.text.length, 1 + Math.floor(age / 220));
    if (!d.deleted) return d.text.slice(0, count);
    return d.visible.slice(0, Math.max(0, d.visible.length - Math.floor((clock.now - d.erasedAt) / 90)));
  }
  for (const e of story.initial) apply(e);
  return {
    clock,
    viewers,
    publicFeed,
    boxFeed,
    box,
    who,
    advance,
    enter,
    place,
    send,
    disturb,
    inputBox,
    line,
    leave() {
      inside = null;
    },
    get inside() {
      return inside;
    },
    get cut() {
      return clock.now < cutUntil;
    },
  };
}
