([game, profile, shots, vr, assist]) => {
  window.kind = game;
  // The isolated game harness has no live room. Model the silence and
  // restore events that focus.js reads during a jump.
  let audioCut = 'restore';
  window.WW = {
    bus: { on() {}, emit() {} },
    audio: {state: () => ({cut:audioCut}), cut(mode) {audioCut=mode;}, sting() {}}
  };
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
  if (vr && !shots) {
    // Playwright request routing disables browser caching. Reuse bytes, never parsed characters.
    const models = new Map();
    const load = window.fetch.bind(window);
    window.fetch = async (req, opt) => {
      const url = req.url || String(req);
      if (!url.endsWith('.vrm')) return load(req, opt);
      if (!models.has(url))
        models.set(
          url,
          load(req, opt).then((r) => r.blob()),
        );
      return new Response(await models.get(url));
    };
  }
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
        storyFocus: !vr && kind === 'focus',
        force3d: vr,
        darkroom: kind !== 'focus',
      })
      .then((r) => {
        result = {
          three: flags.three,
          covered: flags.covered,
          tooClose: flags.tooClose,
          auto: r.detail?.auto,
          result: r.result,
          t: (t - begin) / 1000,
          error: r.detail?.error,
          reason: r.reason,
        };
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
      flags.three = !!$('.wwg-vr');
      btn.click();
      begin = t;
      return;
    }
    const g = WW.games._cur;
    if (!g || !$('.wwg-panel')) return;
    if (kind === 'focus' && vr) {
      const fc = WW.games._vr?.fc;
      if (!fc) return;
      // Follow the floor line with WASD. A player may release too late at a corner.
      if (fc.state() !== 'walk') {
        if (pressed) key(false, pressed);
        pressed = false;
        idx = 0;
        return;
      }
      if (level !== fc.lv()) {
        level = fc.lv();
        idx = 0;
      }
      const path = fc.path();
      if (t < next || idx >= path.length - 1) return;
      const [x, z] = fc.pos(),
        [tx, tz] = path[idx + 1],
        [ox, oz] = path[idx];
      const direction = tx === ox ? 'w' : tx > ox ? 'd' : 'a';
      if (!pressed) {
        key(true, direction);
        pressed = direction;
      }
      const left = tx === ox ? z - tz : (tx - x) * Math.sign(tx - ox);
      if (left < 0.38 && idx < path.length - 2) {
        const pause = sample(145, 220, 310, 250);
        setTimeout(() => {
          key(false, direction);
          pressed = false;
        }, pause);
        next = t + pause + [160, 350, 740][profile];
        idx++;
      }
      if (fc.prog() > (level === 0 ? 0.12 : level === 2 ? 0.59 : 0.3)) return snap('level' + (level + 1));
    }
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
      if (vr && round <= 2 && (ph === 'freeze' || ph === 'count')) {
        const { her, W } = WW.games._vr;
        const h = her.head();
        const top = h.clone(),
          bottom = h.clone();
        top.y += 0.23;
        bottom.y -= 0.08;
        W.camera.updateMatrixWorld();
        top.project(W.camera);
        bottom.project(W.camera);
        const box = W.canvas.getBoundingClientRect();
        const label = $('.wwvr-prompt')?.getBoundingClientRect();
        if (
          label &&
          top.z < 1 &&
          Math.abs(top.x) < 1 &&
          label.bottom > box.top + ((1 - top.y) * box.height) / 2 &&
          label.top < box.top + ((1 - bottom.y) * box.height) / 2
        )
          flags.covered = true;
        if (round === 1 && Math.hypot(W.player.pos.x - h.x, W.player.pos.z - h.z) < 3.6)
          flags.tooClose = true;
      }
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
          next = t + (pressed ? (vr ? 2450 : 1900) : 600);
        } else if (['freeze', 'count'].includes(ph) && round <= 2) return snap(ph + round);
      }
    }
    if (kind === 'bixian') {
      const cv = $('.wwg-bx-board canvas');
      flags.three = !!$('.wwg-panel').__bx?.st().has3d;
      if (vr && !flags.three) return;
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
      if (t - flags.down > 10300) return snap('first');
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
        if (vr && !shots && !flags.walk) {
          flags.walk = true;
          key(true, 'ArrowRight');
          setTimeout(() => key(false, 'ArrowRight'), 2400);
          next = t + 2600;
          return;
        }
        if (!d.disabled) d.click();
        else if (vr && !shots) {
          key(true, 'ArrowRight');
          setTimeout(() => key(false, 'ArrowRight'), 550);
        } else if (!vr) {
          pointer($('.wwg-hk-p'), 'pointerdown');
        }
        next = t + 900;
        return snap('drop');
      }
    }
    if (kind === 'diff') {
      const cv = document.querySelectorAll('.wwg-df-pic canvas')[shots ? idx % 2 : 0];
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
      if (t - begin > 16500) return snap('return');
      if (t - begin > 8500) return snap('search');
    }
  }
  window.advance = async () => {
    for (let i = 0; i < (vr && shots ? 5 : 80); i++) {
      if (result) return result;
      if (vr && shots && (seen.has('freeze2') || seen.has('drop') || seen.has('hold'))) WW.games.stop();
      if (vr && !$('.wwg-panel') && !flags.three && i >= 2) break;
      t +=
        vr && shots && kind !== 'focus'
          ? 100
          : shots || kind === 'muto' || (vr && kind === 'focus')
            ? 50
            : 100;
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
    await wait(shots ? 20 : vr && !flags.three ? 10 : 1);
    return result;
  };
};
