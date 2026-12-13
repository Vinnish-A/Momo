// Cross-Screen Draggable 1990s Translucent-Yellow Old Ballpoint Pen (WW.crossPen)
// Bridges 3D `hero_old_pen` rolling off `STAGE_CONFIG.desk.front` (z=0.75) onto the bottom browser edge,
// tracks Momo's 3D gaze in real time during drag, hands off back into her 3D cupped hands (Act 1 Beat 5 & Act 5),
// and ignites the Day 0 VOD card (`ib_portal_glow`) -> launches `dev/tongzilou.html` in Act 5 Reconnect!
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const PEN_SVG = [
    '<svg class="cp-svg" viewBox="0 0 220 32" width="220" height="32" aria-hidden="true">',
    '  <defs>',
    '    <linearGradient id="cpBarrel" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#f7dc6f" stop-opacity="0.88"/>',
    '      <stop offset="32%" stop-color="#e5b935" stop-opacity="0.78"/>',
    '      <stop offset="72%" stop-color="#c4931d" stop-opacity="0.84"/>',
    '      <stop offset="100%" stop-color="#8f6710" stop-opacity="0.92"/>',
    '    </linearGradient>',
    '    <linearGradient id="cpBrass" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#e3c978"/>',
    '      <stop offset="55%" stop-color="#b5913b"/>',
    '      <stop offset="100%" stop-color="#785d1e"/>',
    '    </linearGradient>',
    '    <linearGradient id="cpClip" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#e6dec6"/>',
    '      <stop offset="50%" stop-color="#afa382"/>',
    '      <stop offset="100%" stop-color="#6e654e"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <!-- Aged ivory tail plug -->',
    '  <rect x="8" y="10.5" width="16" height="11" rx="2.5" fill="#d9c487" stroke="#6c5622" stroke-width="0.9"/>',
    '  <!-- Internal dark-ink refill tube (half-spent 1990s ink column) -->',
    '  <rect x="24" y="14.2" width="154" height="3.6" rx="1.2" fill="#efe4be" opacity="0.65"/>',
    '  <rect x="66" y="14.4" width="112" height="3.2" rx="1" fill="#241a12" opacity="0.92"/>',
    '  <!-- Translucent amber-yellow hexagonal outer barrel -->',
    '  <polygon points="22,9.2 178,9.6 183,11.2 183,20.8 178,22.4 22,22.8" fill="url(#cpBarrel)" stroke="#6a4e11" stroke-width="1"/>',
    '  <!-- Hexagonal facet edge lines & specular highlight -->',
    '  <line x1="24" y1="13" x2="177" y2="13" stroke="rgba(255,250,220,0.68)" stroke-width="1.3"/>',
    '  <line x1="24" y1="19.2" x2="177" y2="19.2" stroke="rgba(92,62,10,0.38)" stroke-width="0.9"/>',
    '  <!-- Subtle 1990s worn gold foil print remnants -->',
    '  <text x="86" y="17.5" fill="rgba(110,74,14,0.46)" font-size="5.2" font-family="monospace" letter-spacing="1.4">0.7 · 94</text>',
    '  <!-- Worn metal pocket clip -->',
    '  <path d="M30,9.2 L30,5.6 Q31,4.2 34,4.2 L86,4.8 Q90,5.0 91,7.4 L87,8.4 L34,7.3 L34,9.2 Z" fill="url(#cpClip)" stroke="#574e39" stroke-width="0.75"/>',
    '  <!-- Worn brass nose cone & ballpoint tip -->',
    '  <polygon points="183,11.2 204,14.6 204,17.4 183,20.8" fill="url(#cpBrass)" stroke="#5f4716" stroke-width="0.9"/>',
    '  <line x1="186" y1="12.2" x2="186" y2="19.8" stroke="#6f551d" stroke-width="0.8"/>',
    '  <path d="M204,14.9 L211,15.6 Q212.5,16 211,16.4 L204,17.1 Z" fill="#4f483b"/>',
    '  <circle cx="211.6" cy="16" r="0.95" fill="#1e1b18"/>',
    '</svg>',
  ].join('\n');

  const st = {
    el: null,
    auraEl: null,
    active: false,
    dragging: false,
    mode: 'act1',          // 'act1' | 'act5'
    allowPortal: false,
    signalSent: false,
    portalArmed: false,
    entering: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: -3.5,
    vrot: 0,
    raf: 0,
    dragOffX: 0,
    dragOffY: 0,
    onCatch: null,
    onPortalArmed: null,
    hoverCatch: false,
    hoverVod: null,
  };

  function emit(evt, payload) {
    try { WW.bus && WW.bus.emit(evt, payload || {}); } catch (e) { /* ignore */ }
  }

  function ensureDom() {
    if (st.el && st.el.isConnected) return st.el;
    const node = doc.createElement('div');
    node.id = 'cross-pen';
    node.className = 'cross-pen';
    node.hidden = true;
    node.setAttribute('role', 'button');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', '掉落的旧黄色圆珠笔（拖回画面递给她）');
    node.innerHTML = '<div class="cp-body">' + PEN_SVG + '</div>';
    doc.body.appendChild(node);
    st.el = node;

    const aura = doc.createElement('div');
    aura.id = 'cross-pen-catch-aura';
    aura.className = 'cp-catch-aura';
    aura.hidden = true;
    doc.body.appendChild(aura);
    st.auraEl = aura;

    wireEvents(node);
    return node;
  }

  function restY() {
    const chatInp = doc.querySelector('.chat-input');
    const cr = chatInp ? chatInp.getBoundingClientRect() : null;
    const h = root.innerHeight || 720;
    if (cr && cr.top > h * 0.65 && cr.width > 0) {
      return Math.min(h - 36, Math.max(h - 92, cr.top - 22));
    }
    return h - 44;
  }

  function applyTransform() {
    if (!st.el) return;
    st.el.style.transform = `translate3d(${(st.x - 110).toFixed(1)}px, ${(st.y - 16).toFixed(1)}px, 0) rotate(${st.rot.toFixed(2)}deg)`;
  }

  function stopPhysics() {
    if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
  }

  function stepDropPhysics() {
    let last = performance.now();
    let bounces = 0;
    const tick = (now) => {
      if (!st.active || st.dragging) { st.raf = 0; return; }
      let rem = Math.min(0.45, Math.max(0.001, (now - last) / 1000));
      last = now;
      const floorY = restY();
      const w = root.innerWidth || 1280;
      while (rem > 0) {
        const dt = Math.min(0.016, rem);
        rem -= dt;
        st.vy += 1850 * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.rot += st.vrot * dt;
        st.x = clamp(st.x, 120, Math.max(140, w - 120));
        if (st.y >= floorY) {
          st.y = floorY;
          if (Math.abs(st.vy) > 95 && bounces < 2) {
            bounces++;
            st.vy = -st.vy * (bounces === 1 ? 0.34 : 0.18);
            st.vx *= 0.68;
            st.vrot = (Math.random() - 0.5) * 42;
          } else {
            st.vy = 0;
            st.vx *= Math.pow(0.04, dt);
            st.vrot *= Math.pow(0.02, dt);
            if (Math.abs(st.vx) < 14 && Math.abs(st.vrot) < 10) {
              st.vx = 0; st.vrot = 0;
              applyTransform();
              WW.stage?.setPenTrackClient?.(st.x, st.y);
              st.raf = 0;
              return;
            }
          }
        }
      }
      applyTransform();
      WW.stage?.setPenTrackClient?.(st.x, st.y);
      st.raf = requestAnimationFrame(tick);
    };
    stopPhysics();
    st.raf = requestAnimationFrame(tick);
  }

  function getCatchRect() {
    const sRect = WW.stage?.cupCatchClientRect?.();
    if (sRect && sRect.right > sRect.left) return sRect;
    const pl = doc.getElementById('player') || doc.getElementById('stage-host');
    if (!pl) return null;
    const r = pl.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      left: r.left + r.width * 0.22,
      right: r.left + r.width * 0.78,
      top: r.top + r.height * 0.38,
      bottom: r.bottom + 24,
      cx: r.left + r.width * 0.5,
      cy: r.top + r.height * 0.76,
    };
  }

  function findDay0CardAt(cx, cy) {
    if (!st.allowPortal) return null;
    const cards = doc.querySelectorAll('.vod-card[data-id="d0001"]');
    for (const card of cards) {
      const r = card.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const pad = 18;
      if (cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad) {
        return card;
      }
    }
    return null;
  }

  function updateHoverTargets(cx, cy) {
    const cr = getCatchRect();
    const inCatch = !!(cr && cx >= cr.left && cx <= cr.right && cy >= cr.top && cy <= cr.bottom);
    st.hoverCatch = inCatch;
    if (st.auraEl) {
      if (cr && st.dragging) {
        st.auraEl.hidden = false;
        st.auraEl.style.left = Math.round(cr.left) + 'px';
        st.auraEl.style.top = Math.round(cr.top) + 'px';
        st.auraEl.style.width = Math.round(cr.right - cr.left) + 'px';
        st.auraEl.style.height = Math.round(cr.bottom - cr.top) + 'px';
        st.auraEl.classList.toggle('is-hit', inCatch);
      } else {
        st.auraEl.hidden = true;
        st.auraEl.classList.remove('is-hit');
      }
    }

    const vodCard = findDay0CardAt(cx, cy);
    if (st.hoverVod && st.hoverVod !== vodCard && !st.portalArmed) {
      st.hoverVod.classList.remove('ib_portal_glow');
    }
    st.hoverVod = vodCard;
    if (vodCard) {
      vodCard.classList.add('ib_portal_glow');
    }
    if (st.el) {
      st.el.classList.toggle('is-over-catch', inCatch);
      st.el.classList.toggle('is-over-portal', !!vodCard);
    }
  }

  function buildPortalUrl() {
    const rs = WW.runState ? WW.runState.get() : null;
    const room = (rs && rs.trueRoom && rs.trueRoom.code) || '0411';
    const pin = (rs && rs.doorPin) || '1379';
    const seed = (rs && rs.seed) || 20261213;
    const slot = (rs && rs.activeSlot) || 1;
    const exited = (rs && Array.isArray(rs.exitedActors) ? rs.exitedActors : []).join(',');
    const player = (WW.director && WW.director.st && WW.director.st.name) || (WW.ui && WW.ui.chat && WW.ui.chat.self && WW.ui.chat.self().name) || '同桌';
    const params = new URLSearchParams();
    params.set('seed', String(seed));
    params.set('slot', String(slot));
    params.set('room', room);
    params.set('pin', pin);
    params.set('exited', exited);
    params.set('player', player);
    return './dev/tongzilou.html?' + params.toString();
  }

  function enterPortal() {
    if (st.entering) return buildPortalUrl();
    st.entering = true;
    const targetUrl = buildPortalUrl();
    emit('crosspen:portal_enter', { url: targetUrl });
    try { WW.audio?.sfx?.('door_creak', { gain: -2 }); } catch (e) { /* ignore */ }
    doc.documentElement.classList.add('ib-portal-entering');
    if (!st.preventNavigate) {
      setTimeout(() => {
        root.location.href = targetUrl;
      }, 320);
    }
    return targetUrl;
  }

  function armDay0Portal(card) {
    st.portalArmed = true;
    const allDay0 = doc.querySelectorAll('.vod-card[data-id="d0001"]');
    allDay0.forEach((c) => {
      c.classList.add('ib_portal_glow', 'is-portal-armed');
      if (!c.querySelector('.ib-portal-badge')) {
        const b = doc.createElement('span');
        b.className = 'ib-portal-badge';
        b.textContent = '进入 第0天';
        const th = c.querySelector('.vod-thumb') || c;
        th.appendChild(b);
      }
    });
    try { WW.audio?.sfx?.('cloth_linen_rustle', { gain: -2 }); } catch (e) { /* ignore */ }
    hidePenOnly();
    emit('crosspen:portal_armed', { url: buildPortalUrl() });
    if (typeof st.onPortalArmed === 'function') {
      try { st.onPortalArmed({ enterPortal, buildPortalUrl, card }); } catch (e) { /* ignore */ }
    }
    // If player ALREADY sent `救我` signal before dragging pen to Day 0 card, launch seamlessly right away!
    if (st.signalSent) {
      setTimeout(() => enterPortal(), 380);
    }
  }

  // Intercept click on armed Day 0 VOD card so "drag pen to glow first -> type 救我 -> click Day 0 card" enters tongzilou.html!
  doc.addEventListener('click', (e) => {
    if (!st.portalArmed) return;
    const card = e.target && e.target.closest && e.target.closest('.vod-card[data-id="d0001"]');
    if (!card) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    enterPortal();
  }, true);

  function hidePenOnly() {
    stopPhysics();
    st.active = false;
    st.dragging = false;
    if (st.el) {
      st.el.hidden = true;
      st.el.classList.remove('is-dragging', 'is-over-catch', 'is-over-portal');
    }
    if (st.auraEl) {
      st.auraEl.hidden = true;
      st.auraEl.classList.remove('is-hit');
    }
    WW.stage?.setPenTrackClient?.(null, null);
  }

  function wireEvents(node) {
    node.addEventListener('pointerdown', (e) => {
      if (!st.active) return;
      e.preventDefault();
      e.stopPropagation();
      try { if (WW.audio && !WW.audio.started && WW.audio.unlock) WW.audio.unlock(); } catch (err) { /* ignore */ }
      stopPhysics();
      st.dragging = true;
      st.dragOffX = e.clientX - st.x;
      st.dragOffY = e.clientY - st.y;
      st.rot = -8;
      node.classList.add('is-dragging');
      try { node.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      applyTransform();
      WW.stage?.setPenTrackClient?.(e.clientX, e.clientY);
      updateHoverTargets(e.clientX, e.clientY);
      emit('crosspen:pickup', { mode: st.mode });
    });

    root.addEventListener('pointermove', (e) => {
      if (!st.dragging) return;
      e.preventDefault();
      const w = root.innerWidth || 1280, h = root.innerHeight || 720;
      const nx = clamp(e.clientX - st.dragOffX, 40, w - 40);
      const ny = clamp(e.clientY - st.dragOffY, 24, h - 16);
      const dx = nx - st.x;
      st.x = nx;
      st.y = ny;
      st.rot = clamp(-6 + dx * 0.45, -24, 18);
      applyTransform();
      WW.stage?.setPenTrackClient?.(e.clientX, e.clientY);
      updateHoverTargets(e.clientX, e.clientY);

      // Gentle edge auto-scroll so dragging down to #vod-grid on small viewports is effortless
      if (e.clientY > h - 48) root.scrollBy({ top: 14, behavior: 'auto' });
      else if (e.clientY < 48 && root.scrollY > 0) root.scrollBy({ top: -14, behavior: 'auto' });
    });

    const finishDrag = (e) => {
      if (!st.dragging) return;
      st.dragging = false;
      node.classList.remove('is-dragging');
      try { if (e && e.pointerId != null) node.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const cx = e ? e.clientX : st.x;
      const cy = e ? e.clientY : st.y;
      updateHoverTargets(cx, cy);

      const vodCard = findDay0CardAt(cx, cy);
      if (vodCard && st.allowPortal) {
        armDay0Portal(vodCard);
        return;
      }

      const cr = getCatchRect();
      const caught = !!(cr && cx >= cr.left && cx <= cr.right && cy >= cr.top && cy <= cr.bottom);
      if (st.auraEl) { st.auraEl.hidden = true; st.auraEl.classList.remove('is-hit'); }
      if (caught) {
        const cb = st.onCatch;
        const mode = st.mode;
        hidePenOnly();
        emit('crosspen:caught', { mode });
        if (typeof cb === 'function') { try { cb({ mode }); } catch (err) { console.error('[crossPen]', err); } }
        return;
      }

      // Dropped outside target: fall & bounce back to bottom resting ledge
      st.vy = 40;
      st.vx = 0;
      st.vrot = ( -3.5 - st.rot ) * 2.5;
      stepDropPhysics();
    };

    root.addEventListener('pointerup', finishDrag);
    root.addEventListener('pointercancel', finishDrag);
  }

  const api = {
    configure(opts = {}) {
      if (opts.mode) st.mode = opts.mode;
      if (opts.allowPortal != null) st.allowPortal = !!opts.allowPortal;
      if (opts.signalSent != null) st.signalSent = !!opts.signalSent;
      if (opts.preventNavigate != null) st.preventNavigate = !!opts.preventNavigate;
      if ('onCatch' in opts) st.onCatch = opts.onCatch;
      if ('onPortalArmed' in opts) st.onPortalArmed = opts.onPortalArmed;
      return api;
    },
    setSignalSent(sent = true) {
      st.signalSent = !!sent;
      return st.signalSent;
    },
    spawn(opts = {}) {
      ensureDom();
      if (opts.mode) st.mode = opts.mode;
      if (opts.allowPortal != null) st.allowPortal = !!opts.allowPortal;
      if ('onCatch' in opts) st.onCatch = opts.onCatch;
      if ('onPortalArmed' in opts) st.onPortalArmed = opts.onPortalArmed;

      const pl = doc.getElementById('stage-host') || doc.getElementById('player');
      const pr = pl ? pl.getBoundingClientRect() : { left: 240, width: 720, bottom: Math.round((root.innerHeight || 720) * 0.68) };
      const w = root.innerWidth || 1280;
      st.x = clamp(opts.clientX != null ? opts.clientX : (pr.left + pr.width * 0.56), 130, Math.max(150, w - 130));
      st.y = clamp(opts.clientY != null ? opts.clientY : pr.bottom, 60, restY());
      st.vx = (Math.random() - 0.35) * 85;
      st.vy = 110;
      st.rot = -11;
      st.vrot = 26;
      st.active = true;
      st.dragging = false;
      st.el.hidden = false;
      st.el.dataset.mode = st.mode;
      applyTransform();
      stepDropPhysics();
      emit('crosspen:spawned', { mode: st.mode, x: st.x, y: st.y });
      return api;
    },
    spawnFromStage(payload = {}) {
      return api.spawn({ clientX: payload.clientX, clientY: payload.clientY });
    },
    hide() {
      hidePenOnly();
      if (!st.portalArmed) {
        doc.querySelectorAll('.vod-card.ib_portal_glow').forEach((c) => c.classList.remove('ib_portal_glow'));
      }
    },
    resetAll() {
      hidePenOnly();
      st.portalArmed = false;
      st.signalSent = false;
      st.allowPortal = false;
      st.entering = false;
      st.onCatch = null;
      st.onPortalArmed = null;
      doc.querySelectorAll('.vod-card.ib_portal_glow, .vod-card.is-portal-armed').forEach((c) => {
        c.classList.remove('ib_portal_glow', 'is-portal-armed');
        c.querySelectorAll('.ib-portal-badge').forEach((b) => b.remove());
      });
    },
    buildPortalUrl,
    enterPortal,
    get active() { return st.active; },
    get portalArmed() { return st.portalArmed; },
    get state() { return { active: st.active, dragging: st.dragging, resting: st.raf === 0, mode: st.mode, allowPortal: st.allowPortal, portalArmed: st.portalArmed, signalSent: st.signalSent, x: Math.round(st.x), y: Math.round(st.y) }; },
  };

  // Re-apply ib_portal_glow if UI re-renders #vod-grid while portal is armed
  if (WW.bus && WW.bus.on) {
    WW.bus.on('vod:click', (p) => {
      if (st.portalArmed && p && p.id === 'd0001') enterPortal();
    });
  }

  WW.crossPen = api;
})(window);
