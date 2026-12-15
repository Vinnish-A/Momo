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
    '<svg class="cp-svg" viewBox="0 0 340 52" width="340" height="52" aria-hidden="true">',
    '  <defs>',
    '    <linearGradient id="cpBarrel" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#fae17a" stop-opacity="0.90"/>',
    '      <stop offset="28%" stop-color="#eab938" stop-opacity="0.80"/>',
    '      <stop offset="68%" stop-color="#c69118" stop-opacity="0.86"/>',
    '      <stop offset="100%" stop-color="#8b620c" stop-opacity="0.95"/>',
    '    </linearGradient>',
    '    <linearGradient id="cpBrass" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#ecd282"/>',
    '      <stop offset="52%" stop-color="#b89238"/>',
    '      <stop offset="100%" stop-color="#745818"/>',
    '    </linearGradient>',
    '    <linearGradient id="cpClip" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#eee6cf"/>',
    '      <stop offset="50%" stop-color="#b4a785"/>',
    '      <stop offset="100%" stop-color="#6b6149"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <!-- Aged ivory tail plug -->',
    '  <rect x="10" y="17" width="24" height="18" rx="4" fill="#dcc789" stroke="#69531f" stroke-width="1.2"/>',
    '  <line x1="17" y1="18.2" x2="17" y2="33.8" stroke="rgba(105,83,31,0.38)" stroke-width="1"/>',
    '  <!-- Internal clear refill tube & half-spent dark ink column -->',
    '  <rect x="34" y="22.8" width="244" height="6.4" rx="2" fill="#f3e8c4" opacity="0.68"/>',
    '  <rect x="102" y="23.4" width="176" height="5.2" rx="1.6" fill="#211710" opacity="0.94"/>',
    '  <rect x="98" y="23.6" width="5" height="4.8" rx="1" fill="#4b351e" opacity="0.78"/>',
    '  <!-- Large foreground 22px-thick translucent-amber hexagonal barrel -->',
    '  <polygon points="31,15.0 275,15.4 283,18.0 283,34.0 275,36.6 31,37.0" fill="url(#cpBarrel)" stroke="#664a0f" stroke-width="1.35"/>',
    '  <!-- Hexagonal facet ridges & crisp foreground specular highlight -->',
    '  <line x1="34" y1="20.6" x2="274" y2="20.6" stroke="rgba(255,251,226,0.74)" stroke-width="1.9"/>',
    '  <line x1="34" y1="31.4" x2="274" y2="31.4" stroke="rgba(88,58,8,0.44)" stroke-width="1.3"/>',
    '  <!-- Worn 1990s gold-foil barrel stamp -->',
    '  <text x="132" y="28.4" fill="rgba(104,68,10,0.52)" font-size="8.2" font-family="monospace" font-weight="600" letter-spacing="2.2">0.7 · 1994</text>',
    '  <!-- Vintage stamped metal pocket clip -->',
    '  <path d="M44,15.0 L44,8.6 Q45.5,6.2 50,6.2 L134,7.2 Q140,7.5 142,11.2 L136,12.8 L50,11.0 L50,15.0 Z" fill="url(#cpClip)" stroke="#554c36" stroke-width="1.05"/>',
    '  <!-- Machined brass nose cone & tungsten ballpoint tip -->',
    '  <polygon points="283,18.0 316,23.5 316,28.5 283,34.0" fill="url(#cpBrass)" stroke="#5c4414" stroke-width="1.2"/>',
    '  <line x1="288" y1="19.4" x2="288" y2="32.6" stroke="#6c511a" stroke-width="1.1"/>',
    '  <path d="M316,24.0 L327,25.2 Q329.4,26.0 327,26.8 L316,28.0 Z" fill="#4c4538"/>',
    '  <circle cx="328.4" cy="26.0" r="1.5" fill="#1b1815"/>',
    '</svg>',
  ].join('\n');

  const st = {
    el: null,
    auraEl: null,
    active: false,
    dragging: false,
    mode: 'act1',          // 'act1' | 'act5'
    allowPortal: false,
    allowCatch: true,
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

  function playerColumnBounds() {
    const w = root.innerWidth || 1280;
    const pl = doc.getElementById('player') || doc.getElementById('stage-host');
    const pr = pl ? pl.getBoundingClientRect() : null;
    if (pr && pr.width > 120) {
      const minX = 180;
      const maxX = Math.max(minX + 36, Math.min(w - 175, pr.right - 140));
      return { pr, minX, maxX };
    }
    return {
      pr: { left: 160, right: Math.round(w * 0.72), width: Math.round(w * 0.56), bottom: Math.round((root.innerHeight || 720) * 0.68) },
      minX: 180,
      maxX: Math.max(220, Math.round(w * 0.72) - 140),
    };
  }

  function restY() {
    const h = root.innerHeight || 720;
    return h - 26;
  }

  function applyTransform() {
    if (!st.el) return;
    st.el.style.transform = `translate3d(${(st.x - 170).toFixed(1)}px, ${(st.y - 26).toFixed(1)}px, 0) rotate(${st.rot.toFixed(2)}deg)`;
  }

  function stopPhysics() {
    if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
  }

  function stepDropPhysics(fromStage = false) {
    let last = performance.now();
    let bounces = 0;
    const tick = (now) => {
      if (!st.active || st.dragging) { st.raf = 0; return; }
      let rem = Math.min(0.45, Math.max(0.001, (now - last) / 1000));
      last = now;
      const floorY = restY();
      const col = playerColumnBounds();
      while (rem > 0) {
        const dt = Math.min(0.016, rem);
        rem -= dt;
        st.vy += (fromStage ? st.gravity : 1960) * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.rot += st.vrot * dt;
        st.x = clamp(st.x, col.minX, col.maxX);
        if (st.y >= floorY) {
          st.y = floorY;
          if (fromStage) {
            st.vx = st.vy = st.vrot = 0;
            st.raf = 0;
            applyTransform();
            WW.stage?.setPenTrackClient?.(st.x, st.y);
            WW.audio.sfx('pen_landing', { pos: { x: 0, y: -0.65, z: -0.36 } });
            return;
          }
          if (Math.abs(st.vy) > 85 && bounces < 2) {
            bounces++;
            st.vy = -Math.max(Math.abs(st.vy), 290) * (bounces === 1 ? 0.36 : 0.19);
            st.vx *= 0.68;
            st.vrot = (Math.random() - 0.5) * 38;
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
    if (!st.allowCatch || WW.stage?.herHidden) return null;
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
    // 种子、1 楼密码和真门房号不进地址栏：筒子楼页面从同源的 momo_run_state（WW.runState）里读
    const rs = WW.runState ? WW.runState.get() : null;
    const slot = (rs && rs.activeSlot) || 1;
    const exited = (rs && Array.isArray(rs.exitedActors) ? rs.exitedActors : []).join(',');
    const player = (WW.director && WW.director.st && WW.director.st.name) || (WW.ui && WW.ui.chat && WW.ui.chat.self && WW.ui.chat.self().name) || '同桌';
    const sid = WW.api.getSid();
    const params = new URLSearchParams();
    if (sid) params.set('sid', sid);
    params.set('slot', String(slot));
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
    // Sync run state to backend and enter Day 0 portal seamlessly in one drag (both silent pure route and post-signal route)!
    try {
      const rs = WW.runState ? WW.runState.get() : null;
      if (rs && WW.api?.syncSessionState) {
        WW.api.syncSessionState({
          seed: rs.seed,
          active_slot: rs.activeSlot || 1,
          door_pin: rs.doorPin,
          door_pin_ranks: rs.doorPinRanks,
          true_room: rs.trueRoom?.code || '0411',
          exited_actors: rs.exitedActors || [],
          qbox_solution_not_asked: rs.taints?.qboxSolutionNotAsked,
        }).catch(() => {});
      }
    } catch (e) { /* ignore */ }
    if (st.autoEnterOnDrop !== false) {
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
      const nx = clamp(e.clientX - st.dragOffX, 60, w - 60);
      const ny = clamp(e.clientY - st.dragOffY, 26, h - 18);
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
      if (opts.allowCatch != null) st.allowCatch = !!opts.allowCatch;
      if (opts.autoEnterOnDrop != null) st.autoEnterOnDrop = !!opts.autoEnterOnDrop;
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
    setCatchEnabled(enabled = true) {
      st.allowCatch = !!enabled;
      return st.allowCatch;
    },
    drop(opts = {}) {
      ensureDom();
      if (opts.mode) st.mode = opts.mode;
      if (opts.allowPortal != null) st.allowPortal = !!opts.allowPortal;
      if ('onCatch' in opts) st.onCatch = opts.onCatch;
      if ('onPortalArmed' in opts) st.onPortalArmed = opts.onPortalArmed;

      const col = playerColumnBounds();
      const pr = col.pr;
      const floorY = restY();
      const lipY = Math.round((pr.bottom || floorY * 0.68) - 14);
      st.x = clamp(opts.clientX != null ? opts.clientX : (pr.left + pr.width * 0.54), col.minX, col.maxX);
      const startY = opts.clientY != null ? Math.min(opts.clientY, lipY) : lipY;
      st.y = clamp(startY, 48, Math.max(56, floorY - 32));
      st.vx = (Math.random() - 0.35) * 82;
      st.vy = st.mode === 'act1' ? 0 : 165;
      st.gravity = 2 * (floorY - st.y) / (0.3 * 0.3);
      st.rot = -10;
      st.vrot = 28;
      st.active = true;
      st.dragging = false;
      st.el.hidden = false;
      st.el.dataset.mode = st.mode;
      applyTransform();
      stepDropPhysics(st.mode === 'act1');
      emit('crosspen:spawned', { mode: st.mode, x: st.x, y: st.y });
      return api;
    },
    spawn(opts = {}) {
      return api.drop(opts);
    },
    spawnFromStage(payload = {}) {
      return api.drop({ clientX: payload.clientX, clientY: payload.clientY });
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
      st.allowCatch = true;
      st.autoEnterOnDrop = true;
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
