([game, profile, shots, vr, assist]) => {
  window.kind = game;
  window.WW = { bus: { on() {}, emit() {} } };
  const wait = (ms) => new Promise((r) => native(r, ms)),
    native = window.setTimeout;
  let t = 0,
    id = 0,
    jobs = new Map();
  performance.now = () => t;
  function schedule(fn, delay, repeat = false) {
    jobs.set(++id, { fn, at: t + delay, repeat });
    return id;
  }
  window.setTimeout = (fn, d = 0, ...a) => schedule(() => fn(...a), d);
  window.setInterval = (fn, d, ...a) => schedule(() => fn(...a), d, d);
  window.requestAnimationFrame = (fn) => schedule(() => fn(t), 16);
  window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = (i) => jobs.delete(i);
  if (!shots) {
    window.AudioContext = window.webkitAudioContext = undefined;
    for (const name of ['drawImage', 'stroke', 'fill', 'fillRect', 'clearRect', 'fillText'])
      CanvasRenderingContext2D.prototype[name] = () => {};
  }
  const $ = (s) => document.querySelector(s);
  const pointer = (node, type, x = 0, y = 0) =>
    node.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType: shots && profile ? 'touch' : 'mouse',
        pointerId: 1,
        clientX: x,
        clientY: y,
        buttons: 1,
      }),
    );
  const key = (down, k = ' ') =>
    document.dispatchEvent(
      new KeyboardEvent(down ? 'keydown' : 'keyup', {
        key: k,
        code: k === ' ' ? 'Space' : 'KeyW',
        bubbles: true,
      }),
    );
  let result, begin, seen, flags, next, pressed, phase, delay, held, idx, level, seed, round;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const sample = (a, b, c, spread) => [a, b, c][profile] + (rnd() - 0.5) * spread;
  window.startTrial = (i) => {
    seed = (i + 1) * 7919;
    result = null;
    begin = t;
    next = t;
    seen = new Set();
    flags = {};
    pressed = false;
    phase = '';
    idx = round = 0;
    level = -1;
    delay = sample(180, 320, 540, 320);
    held = sample(96000, 74000, 56000, 55000);
    WW.games
      .start(kind, {
        force: true,
        assist,
        flat: !vr,
        freeQuit: true,
        light: 'night',
        storyFocus: kind === 'focus',
        darkroom: kind !== 'focus',
      })
      .then((r) => {
        result = { result: r.result, t: (t - begin) / 1000, error: r.detail?.error, reason: r.reason };
      });
  };
  function act() {
    const snap = (name) => {
      if (shots && !seen.has(name)) {
        seen.add(name);
        return name;
      }
    };
    const btn = $('.wwg-intro button.wwg-btn');
    if (btn) {
      btn.click();
      begin = t;
      return;
    }
    const g = WW.games._cur;
    if (!g || !$('.wwg-panel')) return;
    if (kind === 'focus' && window.trace) {
      const { lv, state, pts } = trace();
      if (state === 'done' || t < next) return;
      if (level !== lv || state === 'wait') {
        level = lv;
        idx = 0;
      }
      const cv = $('.wwg-fc-cv'),
        r = cv.getBoundingClientRect(),
        p = pts[Math.min(idx, pts.length - 1)];
      const error = !shots && idx && idx % 12 === 0 ? (rnd() - 0.5) * [32, 50, 60][profile] : 0;
      pointer(
        cv,
        'pointermove',
        r.left + (p[0] * r.width) / cv.clientWidth + error,
        r.top + (p[1] * r.height) / cv.clientHeight,
      );
      idx += 3;
      next = t + [100, 200, 300][profile];
      if (idx === (lv === 2 ? 54 : 96)) return snap('level' + (lv + 1));
    }
    if (kind === 'muto') {
      const ph = $('.wwg-panel').dataset.phase || WW.games._vr?.phase;
      if (phase !== ph) {
        phase = ph;
        next = t + (ph === 'freeze' ? delay : 400);
        if (ph === 'count') round++;
      }
      if (t >= next) {
        if (ph === 'count' && !pressed) {
          key(true, vr ? 'w' : ' ');
          pressed = true;
          next = t + 750;
        } else if (ph === 'freeze' && pressed) {
          key(false, vr ? 'w' : ' ');
          pressed = false;
          next = t + 700;
        } else if (ph === 'eyes') {
          key(!pressed);
          pressed = !pressed;
          next = t + (pressed ? 1900 : 600);
        } else if (['freeze', 'count'].includes(ph) && round <= 2) return snap(ph + round);
      }
    }
    if (kind === 'bixian') {
      const cv = $('.wwg-bx-board canvas');
      if (!flags.down && t - begin > 1800) {
        const r = cv.getBoundingClientRect();
        pointer(cv, 'pointerdown', r.left + r.width * 0.5, r.top + r.height * 0.45);
        flags.down = t;
      }
      if (t - flags.down > held && !flags.up) {
        pointer(document, 'pointerup');
        flags.up = true;
      }
      if (t - flags.down > 15000) return snap('hold');
    }
    if (kind === 'hanky') {
      const b = $('.wwg-hk-turn');
      if (b && !flags.turn) {
        flags.turn = t + sample(900, 2200, 3400, 2800);
        return snap('turn');
      }
      if (b && t >= flags.turn) {
        pointer(b, 'pointerdown');
        b.click();
      }
      const d = $('.wwg-hk-drop,.hk3-drop');
      if (d && t >= next) {
        if (!d.disabled) d.click();
        else if (!vr) {
          pointer($('.wwg-hk-p'), 'pointerdown');
        }
        next = t + 900;
        return snap('drop');
      }
    }
    if (kind === 'diff') {
      const cv = $('.wwg-df-pic canvas');
      if (!cv) return;
      if (!flags.chair) flags.chair = t + (shots ? 44000 : sample(20000, 47000, 62000, 46000));
      if (t >= next) {
        const r = cv.getBoundingClientRect(),
          p =
            t >= flags.chair
              ? [0.49, 0.5]
              : [
                  [0.19, 0.88],
                  [0.3, 0.4],
                  [0.85, 0.24],
                  [0.89, 0.85],
                ][idx++ % 4];
        pointer(cv, 'pointerdown');
        pointer(cv, 'click', r.left + r.width * p[0], r.top + r.height * p[1]);
        next = t + 4000;
      }
      if (t - begin > 46500) return snap('chair');
      if (t - begin > 8500) return snap('search');
    }
  }
  window.advance = async () => {
    for (let i = 0; i < (vr ? 5 : 80); i++) {
      if (result) return result;
      if (vr && shots && (seen.has('freeze2') || seen.has('drop'))) WW.games.stop();
      t += vr ? 100 : shots || kind === 'muto' ? 50 : 100;
      for (const [k, v] of [...jobs])
        if (v.at <= t && jobs.has(k)) {
          if (v.repeat) v.at = t + v.repeat;
          else jobs.delete(k);
          v.fn();
        }
      for (let j = 0; j < 12; j++) await Promise.resolve();
      const pic = act();
      if (pic) return pic;
      if (t - begin > 245000) {
        console.warn(document.body.innerText.slice(0, 130));
        WW.games.stop();
        return { result: 'stuck', t: 245 };
      }
    }
    await wait(shots ? 20 : 1);
    return result;
  };
};
