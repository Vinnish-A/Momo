// 页面外壳：顶栏、手机五段式工作区栏（#mobile-tabs）、路由、各个页面（含 1030 天完整回放归档页）、
// 页脚、底部提示条、toast、小窗、滚动和尺寸事件、站名/图标/标题。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon } = _;

  // ---------------------------------------------------------------- 站名 / 标题 / 图标
  let siteName = t('siteName');
  let titleOverride = null;
  let pageTitle = null;
  let onAirTitle = true;
  let atTitle = false;
  const baseTitle = () => WW.desktop ? siteName : (pageTitle ? t('titlePage', { page: pageTitle, site: siteName }) : onAirTitle ? t('titleLive', { site: siteName }) : siteName);
  function applyTitle() {
    if (titleOverride != null) { doc.title = titleOverride; return; }
    doc.title = (atTitle && doc.hidden ? t('titleAt') : '') + baseTitle();
  }
  ui.titleMention = function (on) {
    if (on) {
      if (!doc.hidden || titleOverride != null || (doc.title !== baseTitle() && doc.title !== t('titleAt') + baseTitle())) return false;
      atTitle = true; applyTitle(); return true;
    }
    const was = atTitle; atTitle = false;
    if (was && titleOverride == null && doc.title.startsWith(t('titleAt'))) applyTitle();
    return was;
  };
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) ui.titleMention(false); });
  ui.setOnAirTitle = (on) => { onAirTitle = !!on; applyTitle(); };
  ui.setSiteName = function (s) {
    if (WW.desktop) s = '寞寞';
    else if (s && !/寞寞/.test(String(s))) s = null;
    siteName = String(s || t('siteName'));
    // 桌面端的窗口、页脚属于寞寞，直播页左上角保留自习室的标志。
    const roomName = WW.desktop ? t('siteName') : siteName;
    doc.getElementById('site-name').textContent = roomName;
    doc.getElementById('foot-name').textContent = siteName;
    _.$('.brand').setAttribute('aria-label', roomName);
    applyTitle();
    _.emit('ui:siteName', { name: siteName });
  };
  ui.siteName = () => siteName;
  ui.setTitle = function (s) { titleOverride = s == null ? null : String(s); applyTitle(); };
  ui.setFavicon = function (url) {
    let l = doc.getElementById('favicon');
    if (!l) { l = el('link', { rel: 'icon', id: 'favicon' }); doc.head.append(l); }
    if (!url && WW.desktop) url = WW.desktopMark.url;
    l.type = /\.svg(\?|$)/.test(url || '') ? 'image/svg+xml' : /\.png(\?|$)/.test(url || '') ? 'image/png' : '';
    l.href = url || _.asset('img/ui/favicon.svg');
    blinkFav(l, url && /favicon-eye\.svg/.test(url) ? url : null);
  };
  let blinkT = 0;
  function blinkFav(l, openUrl) {
    clearTimeout(blinkT);
    if (!openUrl) return;
    const closed = openUrl.replace('favicon-eye.svg', 'favicon-eye-closed.svg');
    const step = (open) => {
      if (l.href.indexOf('favicon-eye') < 0) return;
      l.href = open ? openUrl : closed;
      blinkT = setTimeout(() => step(!open), open ? 3500 + Math.random() * 4500 : 160);
    };
    blinkT = setTimeout(() => step(false), 2600 + Math.random() * 2000);
  }

  // ---------------------------------------------------------------- toast
  ui.toast = function (text, ms = 2400) {
    const box = doc.getElementById('toasts');
    if (!box || !text) return;
    text = String(text);
    const n = el('div', { class: 'toast', role: 'status', text });
    if (root.innerWidth < 760) {
      box.classList.add('is-phone');
      const tl = doc.querySelector('#chat .ci-tools');
      const r = tl && tl.offsetParent ? tl.getBoundingClientRect() : null;
      if (r && r.top > _.phoneTop() + 120 && r.bottom <= root.innerHeight) { box.style.top = 'auto'; box.style.bottom = Math.round(root.innerHeight - r.top + 8) + 'px'; }
      else { const ip = doc.querySelector('.ipn.is-phone'); box.style.bottom = 'auto'; box.style.top = (ip ? Math.round(ip.getBoundingClientRect().bottom + 8) : _.phoneTop()) + 'px'; }
    } else if (box.classList.contains('is-phone')) { box.classList.remove('is-phone'); box.style.top = box.style.bottom = ''; }
    box.append(n);
    while (box.children.length > 3) box.firstElementChild.remove();
    setTimeout(() => { n.classList.add('is-out'); setTimeout(() => n.remove(), 260); }, ms);
  };

  // ---------------------------------------------------------------- 底部提示条
  function initNotice() {
    const bar = doc.getElementById('notice-bar');
    if (!bar) return;
    if (root.nengmao || _.get('noticeOk', false)) { bar.hidden = true; setNoticeH(0); return; }
    bar.innerHTML = '';
    bar.append(el('span', { class: 'nb-t', text: t('notice') }),
      el('button', { class: 'btn', type: 'button', text: t('noticeOk'), onclick: () => {
        _.set('noticeOk', true); bar.hidden = true; setNoticeH(0); _.emit('ui:noticeOk');
      } }));
    bar.hidden = false;
    requestAnimationFrame(() => setNoticeH(bar.offsetHeight));
    if (!bar.dataset.any) {
      bar.dataset.any = '1';
      const any = (e) => {
        if (bar.hidden || (e.target && e.target.closest && (e.target.closest('#notice-bar .btn') || e.target.closest('#launcher-home')))) return;
        _.set('noticeOk', true); bar.hidden = true; bar.classList.remove('is-tucked'); setNoticeH(0); _.emit('ui:noticeOk', { auto: true });
      };
      doc.addEventListener('pointerdown', any, true);
      doc.addEventListener('keydown', any, true);
    }
    if (!bar.dataset.tuck) {
      bar.dataset.tuck = '1';
      doc.addEventListener('focusin', (e) => { if (!bar.hidden && e.target.closest && e.target.closest('#chat')) { bar.classList.add('is-tucked'); setNoticeH(0); } });
      doc.addEventListener('focusout', (e) => { if (!bar.hidden && bar.classList.contains('is-tucked') && e.target.closest && e.target.closest('#chat')) { bar.classList.remove('is-tucked'); setNoticeH(bar.offsetHeight); } });
    }
  }
  function setNoticeH(h) { doc.documentElement.style.setProperty('--notice-h', h + 'px'); }
  ui.notice = { reset() { _.set('noticeOk', false); initNotice(); }, render() { if (!_.get('noticeOk', false)) initNotice(); } };

  // ---------------------------------------------------------------- 开播提醒（铃铛）
  const inpageOnly = () => !root.nengmao && (root.isSecureContext === false || !root.Notification);
  ui.inpageOnly = inpageOnly;
  setInterval(() => {
    if (!_.get('bell', false) || !inpageOnly() || !ui.inpageNotify) return;
    const d = new Date();
    if (d.getHours() !== 21 || d.getMinutes() > 10) return;
    const key = _.dayKey ? _.dayKey(d) : d.toDateString();
    if (_.get('bellFired', '') === key) return;
    _.set('bellFired', key);
    const day = WW.clock && WW.clock.dayNumber ? WW.clock.dayNumber() : null;
    ui.inpageNotify({ kind: 'system', from: t('bell'), avatar: 'her', text: t('notifyLive') + (day ? ' · ' + t('notifyLiveBody', { day }) : ''), at: Date.now(), ms: 10000,
      onClick: () => { if (location.hash && location.hash !== '#/') location.hash = '#/'; } });
  }, 20000);
  function initBell() {
    const b = doc.getElementById('bell');
    if (!b) return;
    const set = (on) => {
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('use').setAttribute('href', _.asset('img/ui/icons.svg') + '#i-' + (on ? 'bell-on' : 'bell'));
      b.setAttribute('aria-label', t('bell'));
    };
    const N = root.Notification;
    set(ui.notify.enabled());
    b.addEventListener('click', () => toggleBell());
    function toggleBell() {
      if (root.nengmao) {
        const on = !ui.bell.isOn();
        _.set('bell',on);
        set(on);
        _.emit('ui:bell',{on,permission:ui.notifyState()});
        return;
      }
      const on = b.classList.contains('is-on');
      if (on) { set(false); _.set('bell', false); _.emit('ui:bell', { on: false, permission: inpageOnly() ? 'unsupported' : N.permission }); return; }
      if (inpageOnly()) {
        set(true); _.set('bell', true);
        ui.toast(t('bellInpageOn'));
        _.emit('ui:bell', { on: true, permission: 'unsupported', inpage: true });
        return;
      }
      let fired = false;
      const done = (p) => {
        if (fired) return; fired = true;
        const ok = p === 'granted';
        set(ok); _.set('bell', ok);
        if (!ok) ui.toast(t('bellDenied'));
        _.emit('ui:bell', { on: ok, permission: p });
      };
      if (N.permission !== 'default') { done(N.permission); return; }
      try {
        const r = N.requestPermission(done);
        if (r && r.then) r.then(done, () => done('denied'));
      } catch (e) { done('denied'); }
    }
    ui.bell = { set, enable() { if (!ui.bell.isOn()) toggleBell(); }, isOn: () => b.classList.contains('is-on'), el: b };
    let hintEl = null, hintOff = null;
    function placeHint() {
      if (!hintEl) return;
      const r = b.getBoundingClientRect(), w = hintEl.offsetWidth;
      const x = Math.max(10, Math.min(innerWidth - w - 10, r.right - w + 14));
      hintEl.style.left = x + 'px';
      hintEl.style.top = Math.round(r.bottom + 10) + 'px';
      hintEl.style.setProperty('--ax', Math.round(r.left + r.width / 2 - x) + 'px');
    }
    function closeHint(action) {
      if (!hintEl) return;
      hintEl.remove(); hintEl = null;
      b.classList.remove('is-attn');
      if (hintOff) { hintOff(); hintOff = null; }
      _.emit('ui:bellhint', { action: action || 'close' });
    }
    ui.bell.hint = function (o = {}) {
      closeHint('replace');
      const okB = el('button', { class: 'btn btn-primary', type: 'button', text: o.ok || t('bellHintOk') });
      const noB = el('button', { class: 'btn', type: 'button', text: o.no || t('bellHintNo') });
      hintEl = el('div', { class: 'bell-hint', role: 'dialog', 'aria-label': t('bell') },
        el('p', { text: o.text && !inpageOnly() ? o.text : t(inpageOnly() ? 'bellHintTextInpage' : 'bellHintText') }), el('div', { class: 'bh-a' }, noB, okB));
      okB.addEventListener('click', () => { closeHint('ok'); if (!ui.bell.isOn()) toggleBell(true); });
      noB.addEventListener('click', () => closeHint('no'));
      doc.body.append(hintEl);
      b.classList.add('is-attn');
      placeHint();
      const onKey = (e) => { if (e.key === 'Escape') closeHint('close'); };
      root.addEventListener('resize', placeHint);
      root.addEventListener('scroll', placeHint, { passive: true });
      doc.addEventListener('keydown', onKey);
      hintOff = () => { root.removeEventListener('resize', placeHint); root.removeEventListener('scroll', placeHint); doc.removeEventListener('keydown', onKey); };
      return { close: () => closeHint('close') };
    };
    ui.bell.hint.close = () => closeHint('close');
    ui.bell.hint.isOpen = () => !!hintEl;
    b.addEventListener('click', () => { if (hintEl) closeHint('bell'); }, true);
  }

  // ---------------------------------------------------------------- 小窗
  const mini = { on: false, closed: false, via: 'route' };
  const html = doc.documentElement;
  function player() { return doc.getElementById('player'); }
  function miniBack() { if (mini.on && mini.via === 'scroll') root.scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = '#/'; }
  function ensureMiniBar() {
    const dock = doc.getElementById('mini-dock');
    if (dock.querySelector('.mini-bar')) return dock.querySelector('.mini-bar');
    const bar = el('div', { class: 'mini-bar' },
      el('button', { type: 'button', html: icon('expand') + '<span>' + esc(t('miniBack')) + '</span>', onclick: (e) => { e.stopPropagation(); miniBack(); } }),
      el('button', { type: 'button', 'aria-label': t('miniClose'), title: t('miniClose'), html: icon('close'), onclick: (e) => {
        e.stopPropagation();
        if (mini.via === 'scroll') { scrollClosed = true; setMini(false, 'scroll', true); return; }
        mini.closed = true; dock.hidden = true; _.emit('ui:mini', { on: false, closed: true, via: 'route' }); emitResize();
      } }));
    dock.append(bar);
    dock.addEventListener('click', (e) => { if (!e.target.closest('.mini-bar')) miniBack(); });
    return bar;
  }
  function slotPh(on) {
    const slot = doc.getElementById('player-slot');
    if (!slot) return;
    let ph = slot.querySelector('.slot-ph');
    if (on && !ph) { ph = el('button', { class: 'slot-ph', type: 'button', html: icon('expand') + '<span>' + esc(t('miniPlaying')) + '</span>' }); ph.addEventListener('click', () => root.scrollTo({ top: 0, behavior: 'smooth' })); slot.append(ph); }
    if (ph) ph.hidden = !on;
  }
  let hold = false, holdPending = null, holdVia = 'route', holdT = 0;
  ui.holdMini = function (on) {
    hold = !!on;
    clearTimeout(holdT);
    if (hold) holdT = setTimeout(() => ui.holdMini(false), 4000);
    else if (holdPending != null) { const v = holdPending; holdPending = null; if (holdVia === 'scroll') scrollMiniCheck(); else setMini(v, holdVia); }
  };
  function setMini(on, via = 'route', closedByUser = false) {
    if (on && html.classList.contains('off-air')) on = false;
    // 手机端直播页播放器已经吸顶，不触发滚动小窗，保持零遮挡
    if (on && via === 'scroll' && root.matchMedia('(max-width: 760px)').matches && doc.body.classList.contains('route-live')) on = false;
    if (hold && on) { holdPending = on; holdVia = via; return; }
    holdPending = null;
    const p = player(), slot = doc.getElementById('player-slot'), dock = doc.getElementById('mini-dock');
    if (!p || !slot || !dock) return;
    if (on === mini.on && !(on && dock.hidden && !mini.closed)) { if (on && via === 'route' && mini.via !== 'route') { mini.via = 'route'; slotPh(false); } return; }
    mini.on = on;
    if (on) {
      mini.via = via;
      ensureMiniBar();
      if (p.parentElement !== dock) dock.prepend(p);
      dock.hidden = mini.closed;
      slotPh(via === 'scroll');
    } else {
      mini.closed = false;
      if (p.parentElement !== slot) slot.prepend(p);
      dock.hidden = true;
      slotPh(false);
      creepReset(); miniSay(null); hoverCancel();
    }
    _.emit('ui:mini', { on, closed: on ? mini.closed : closedByUser, via: on ? mini.via : via });
    emitResize();
  }
  _.on('ui:onAir', (e) => { if (e && !e.on && mini.on) setMini(false, mini.via); });

  let slotRatio = 1, scrollClosed = false;
  function scrollMiniAllowed() {
    const b = doc.body;
    if (root.matchMedia('(max-width: 760px)').matches && b.classList.contains('route-live')) return false;
    return b.classList.contains('route-live') && !b.classList.contains('webfull') && !doc.fullscreenElement &&
      !html.classList.contains('off-air') && !html.classList.contains('story-ended') && !html.classList.contains('modal-open') &&
      !html.classList.contains('wwg-lock') && !(WW.climax && WW.climax.running);
  }
  function scrollMiniCheck() {
    if (slotRatio > 0.5) {
      scrollClosed = false;
      if (mini.on && mini.via === 'scroll') setMini(false, 'scroll');
      return;
    }
    if (slotRatio < 0.35 && !mini.on && !scrollClosed && scrollMiniAllowed()) setMini(true, 'scroll');
  }
  function dockBack() { if (mini.on && mini.via === 'scroll') { setMini(false, 'scroll'); return true; } return false; }
  function dockBackAndShow() {
    if (!dockBack()) return;
    const slot = doc.getElementById('player-slot');
    const r = slot.getBoundingClientRect();
    root.scrollTo({ top: Math.max(0, root.scrollY + r.top - (root.innerWidth < 760 ? 0 : 66)), behavior: 'instant' });
  }
  if (root.MutationObserver) new MutationObserver(() => { if (html.classList.contains('wwg-lock')) dockBackAndShow(); }).observe(html, { attributes: true, attributeFilter: ['class'] });
  (function watchSlot() {
    const slot = doc.getElementById('player-slot');
    if (!slot || !root.IntersectionObserver) return;
    new IntersectionObserver((es) => { for (const e of es) slotRatio = e.intersectionRatio; scrollMiniCheck(); }, { threshold: [0, 0.1, 0.2, 0.3, 0.35, 0.4, 0.5, 0.55, 0.7, 1] }).observe(slot);
    root.addEventListener('scroll', () => { if (doc.body.classList.contains('route-live')) scrollMiniCheck(); }, { passive: true });
  })();
  const dockEl = () => doc.getElementById('mini-dock');
  const miniVisible = () => { const d = dockEl(); return mini.on && !!d && !d.hidden; };

  let capEl = null, capT = 0, capTypeT = 0;
  function miniSay(text, ms) {
    const dock = dockEl();
    clearTimeout(capT); clearInterval(capTypeT);
    if (text == null || text === '') { if (capEl) { capEl.classList.remove('is-in'); const c = capEl; capT = setTimeout(() => { c.hidden = true; }, 260); } return; }
    if (!dock) return;
    if (!capEl || !dock.contains(capEl)) { capEl = el('div', { class: 'mini-cap', hidden: true, 'aria-live': 'polite' }, el('span')); dock.append(capEl); }
    const span = capEl.firstChild, chars = [...String(text)];
    span.textContent = '';
    capEl.hidden = false;
    requestAnimationFrame(() => capEl.classList.add('is-in'));
    let i = 0;
    const per = Math.max(45, Math.min(90, 1400 / Math.max(1, chars.length)));
    capTypeT = setInterval(() => {
      span.textContent += chars[i++] || '';
      if (i >= chars.length) { clearInterval(capTypeT); capT = setTimeout(() => miniSay(null), ms != null ? ms : 4000); }
    }, per);
    _.emit('ui:miniSay', { text: String(text) });
  }

  let hoverT = 0, hoverCard = null;
  function hoverCancel() { clearTimeout(hoverT); hoverT = 0; hoverCard = null; }
  doc.addEventListener('pointerover', (e) => {
    if (!mini.on || e.pointerType === 'touch') return;
    const c = e.target.closest && e.target.closest('.vod-card, .rec');
    if (c === hoverCard) return;
    hoverCancel();
    if (!c || (dockEl() && dockEl().contains(c))) return;
    hoverCard = c;
    hoverT = setTimeout(() => {
      hoverT = 0;
      if (!mini.on || hoverCard !== c || !c.isConnected) return;
      const v = c.classList.contains('vod-card') && ui.vods && ui.vods.get ? ui.vods.get(c.dataset.id) : null;
      const title = (v && v.title) || c.getAttribute('aria-label') || ((c.querySelector('.vod-title, .rec-t') || {}).textContent || '');
      _.emit('ui:miniHover', { day: v && typeof v.day === 'number' ? v.day : null, title, id: v ? v.id : null, kind: v ? (v.by || v.uploader ? 'clip' : 'vod') : 'rec' });
    }, 1000);
  }, { passive: true });
  doc.addEventListener('pointerout', (e) => { if (hoverCard && !(e.relatedTarget && hoverCard.contains(e.relatedTarget))) hoverCancel(); }, { passive: true });

  let creep = null, ptr = null;
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') ptr = { x: e.clientX, y: e.clientY }; }, { passive: true, capture: true });
  function creepReset() {
    const d = dockEl();
    if (creep) { creep.k = 1; creep.dx = 0; creep.dy = 0; creep.base = null; }
    if (d) { d.style.width = ''; d.style.transform = ''; d.style.transition = ''; d.classList.remove('is-creep'); }
  }
  function creepStep() {
    const d = dockEl();
    if (!creep || !d || !miniVisible()) return;
    if (!creep.base) { const r = d.getBoundingClientRect(); creep.base = { right: r.right, bottom: r.bottom, w: r.width, ar: r.height / Math.max(1, r.width) }; }
    const b = creep.base;
    creep.k = Math.min(1.25, creep.k + 0.02);
    const w = b.w * creep.k, h = w * b.ar;
    if (ptr) {
      const cx = b.right - w / 2 + creep.dx, cy = b.bottom - h / 2 + creep.dy;
      creep.dx += (ptr.x - cx) * 0.07; creep.dy += (ptr.y - cy) * 0.07;
    }
    creep.dx = Math.min(0, Math.max(10 - (b.right - w), creep.dx));
    creep.dy = Math.min(0, Math.max(64 - (b.bottom - h), creep.dy));
    d.classList.add('is-creep');
    d.style.transition = 'width 1.4s linear, transform 7.5s linear';
    d.style.width = w.toFixed(1) + 'px';
    d.style.transform = `translate(${creep.dx.toFixed(1)}px, ${creep.dy.toFixed(1)}px)`;
    setTimeout(emitResize, 1500);
  }

  ui.mini = {
    isOn: () => mini.on,
    via: () => (mini.on ? mini.via : null),
    dockBack,
    show() { mini.closed = false; if (mini.on) dockEl().hidden = false; emitResize(); },
    rect: () => (miniVisible() ? dockEl().getBoundingClientRect() : null),
    say: miniSay,
    creep(on) {
      if (on) { if (!creep) creep = { k: 1, dx: 0, dy: 0, base: null, t: setInterval(creepStep, 8000) }; }
      else if (creep) { clearInterval(creep.t); creepReset(); creep = null; }
    },
  };

  // ---------------------------------------------------------------- 尺寸 / 滚动
  let lastSize = '';
  function emitResize() {
    const p = player(); if (!p) return;
    const r = p.getBoundingClientRect();
    const key = Math.round(r.width) + 'x' + Math.round(r.height) + (mini.on ? 'm' : '');
    if (key === lastSize) return;
    lastSize = key;
    _.emit('ui:resize', { w: r.width, h: r.height, mini: mini.on, rect: r });
  }
  ui._emitResize = () => { lastSize = ''; emitResize(); };
  let scrollRaf = 0;
  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const p = player(); if (!p) return;
      veilHole(p);
      _.emit('ui:scroll', { playerRect: _.visibleRect(p), scrollY: root.scrollY, mini: mini.on });
      playerVis(p);
    });
  }
  // 整页黑下去的时候，黑幕上给画面留的洞跟着画面走：点输入框页面往上滚，不漏出一条亮的
  function veilHole(p) {
    const veil = doc.querySelector('.ib-page-blackout-veil.is-on');
    if (!veil) return;
    const r = p.getBoundingClientRect();
    const at = { '--ib-px': Math.ceil(r.left) + 1, '--ib-py': Math.ceil(r.top) + 1, '--ib-pr': Math.floor(r.right) - 1, '--ib-pb': Math.floor(r.bottom) - 1 };
    for (const k in at) veil.style.setProperty(k, at[k] + 'px');
  }
  let lastVis = -1;
  function playerVis(p) {
    const r = p.getBoundingClientRect();
    if (!r.height || mini.on) return;
    const vis = _.visibleRect(p);
    const frac = Math.round((vis.height / r.height) * 100) / 100;
    if (Math.abs(frac - lastVis) < 0.02 && !(frac === 1 && lastVis !== 1) && !(frac === 0 && lastVis !== 0)) return;
    lastVis = frac;
    const cut = frac >= 1 ? null : r.top < 0 ? 'top' : 'bottom';
    _.emit('ui:playerVisible', { frac, cut, rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) } });
  }
  ui.playerVisible = () => (lastVis < 0 ? 1 : lastVis);
  ui.playerRect = () => { const p = player(); return p ? _.visibleRect(p) : null; };

  // ---------------------------------------------------------------- 手机五段式工作区栏（#mobile-tabs）与高度自适应
  let mTab = 'chat'; // 'chat' | 'dm' | 'vods' | 'rank'
  const phoneLive = () => root.matchMedia('(max-width: 760px)').matches && doc.body.classList.contains('route-live') && !(mini.on && mini.via === 'route');

  function syncMobileTabsDom() {
    doc.body.dataset.mtab = mTab;
    const bar = doc.getElementById('mobile-tabs');
    if (!bar) return;
    for (const b of _.$$('[data-mtab]', bar)) {
      const on = b.dataset.mtab === mTab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function setMobileTab(next) {
    if (next === 'public') next = 'chat';
    if (next === 'board' || next === 'intimacy') next = 'rank';
    // 提问箱是盖在上面的弹窗，不是一页：关掉以后页签和输入栏都还在原来的地方
    if (next === 'qbox') { ui.qbox.open(); return mTab; }
    if (!['chat', 'dm', 'vods', 'rank'].includes(next)) next = 'chat';
    mTab = next;
    syncMobileTabsDom();
    if (next === 'chat' && ui.chat && ui.chat.setTab) ui.chat.setTab('public', { fromMobile: true });
    else if (next === 'dm' && ui.chat && ui.chat.setTab) ui.chat.setTab('dm', { fromMobile: true });
    else if (next === 'rank' && ui.chat && ui.chat.setTab) ui.chat.setTab('intimacy', { fromMobile: true });
    fitPhoneChat();
    if (root.scrollY > phonePin()) pinPhone();   // 上一页翻到了下面：新的一页从头看起
    _.emit('ui:mobileTab', { tab: mTab });
    return mTab;
  }

  ui.mobileTabs = {
    set: setMobileTab,
    get: () => mTab,
    setShown(key, on) {
      const b = doc.querySelector(`#mobile-tabs [data-mtab="${key}"]`);
      if (b) b.hidden = !on;
    },
    setDot(kind, on) {
      const d = doc.querySelector(`#mobile-tabs .mtab-dot[data-dot="${kind}"]`);
      if (d) d.hidden = !on;
    },
  };

  function initMobileTabs() {
    let bar = doc.getElementById('mobile-tabs');
    if (!bar) {
      const liveRow = doc.querySelector('#view-live .live-row');
      const chatCol = liveRow && liveRow.querySelector('.chat-col');
      if (liveRow && chatCol) {
        bar = el('nav', { id: 'mobile-tabs', class: 'mobile-tabs', role: 'tablist', 'aria-label': '直播间分区' });
        liveRow.insertBefore(bar, chatCol);
      }
    }
    if (!bar) return;
    if (!bar.children.length) {
      const defs = [
        ['chat', '弹幕', null],
        ['dm', '私聊', 'dm'],
        ['qbox', '提问箱', 'qbox'],
        ['vods', '回放', null],
        ['rank', '榜单', null],
      ];
      for (const [key, label, dot] of defs) {
        const b = el('button', { type: 'button', class: 'mtab-btn', role: 'tab', 'data-mtab': key },
          el('span', { text: label }));
        b.hidden = key === 'dm' && !(ui.dm?.threads?.() || []).some((th) => th.messages.length);
        if (dot) b.append(el('i', { class: 'mtab-dot', 'data-dot': dot, hidden: true, 'aria-hidden': 'true' }));
        bar.append(b);
      }
    }
    bar.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-mtab]');
      if (!b) return;
      setMobileTab(b.dataset.mtab);
    });
    syncMobileTabsDom();
  }

  // 当桌面/内部切换 #chat 的 tab 时，同步手机栏高亮
  _.on('ui:chatTab', (p) => {
    if (!p || p.fromMobile) return;
    const mapped = p.tab === 'dm' ? 'dm' : p.tab === 'intimacy' ? 'rank' : 'chat';
    if (mTab !== mapped && mTab !== 'vods') {
      mTab = mapped;
      syncMobileTabsDom();
      fitPhoneChat();
    }
  });
  // Act 5 高潮或黄圆珠笔掉落需要拖向第 0 天回放卡片时：手机端若在纯弹幕态自动保持底部可滑达或同步
  _.on('story:climax', () => { if (phoneLive() && mTab !== 'chat') setMobileTab('chat'); });
  _.on('crosspen:pickup', (p) => { if (phoneLive() && p && p.mode === 'act5' && mTab !== 'vods') doc.body.classList.add('m-crosspen-drag'); });
  doc.addEventListener('pointerup', () => doc.body.classList.remove('m-crosspen-drag'));

  function fitPhoneChat() {
    const col = doc.querySelector('.chat-col'), slot = doc.getElementById('player-slot');
    if (!col || !slot) return;
    if (!phoneLive() || mTab === 'vods') {
      col.style.height = '';
      col.style.minHeight = '';
      return;
    }
    const vv = root.visualViewport, vh = vv ? vv.height : root.innerHeight;
    const nb = doc.getElementById('notice-bar');
    const nh = nb && !nb.hidden && !nb.classList.contains('is-tucked') ? nb.offsetHeight : 0;
    // The host bar may wrap or still be partly visible after the keyboard scrolls.
    const top = col.getBoundingClientRect().top - (vv?.offsetTop || 0);
    col.style.minHeight = '210px';
    col.style.height = Math.max(210, Math.floor(vh - top - nh - 2)) + 'px';
  }
  ui._fitPhoneChat = fitPhoneChat;

  // 手机上画面加高（投屏、她写你名字的手部机位）：页签和弹幕跟着往下让，收回时原样回去
  ui.tall = function (on) {
    const html = doc.documentElement, col = doc.querySelector('.chat-col'), y = root.scrollY;
    on = on && phoneLive();
    if (html.classList.contains('pc-tall') === on) return;
    html.classList.toggle('pc-tall', on);
    if (!col || !col.offsetParent) return;
    col.style.height = '200vh';   // 先撑开，滚得回原处，再按剩下的高度收
    root.scrollTo({ top: y, behavior: 'instant' });
    fitPhoneChat();
  };
  _.on('ui:cam', ({ cam }) => ui.tall(cam === 'hand' && doc.documentElement.classList.contains('story-climax')));
  _.on('story:diary_hand_pov', () => ui.tall(true));   // 刷新直接回到这一段时，切机位比页面先到

  // 主播那一条正好接在画面底下；它和页签之间插进来的反诈提醒跟着往下排，不把它顶到画面后面
  const phonePin = () => Math.max(0, doc.getElementById('info-bar').getBoundingClientRect().top + root.scrollY - doc.getElementById('player-slot').offsetHeight);
  function pinPhone() {
    if (!phoneLive()) return;
    const y = phonePin();
    if (Math.abs(root.scrollY - y) > 2) root.scrollTo({ top: y, behavior: 'instant' });
  }
  function pinPhoneChat() {
    if (!phoneLive() || mTab === 'vods') return;
    fitPhoneChat();
    pinPhone();
  }

  ui.showChat = function () {
    if (phoneLive()) {
      if (mTab === 'vods') setMobileTab('chat');
      pinPhoneChat();
      return;
    }
    const c = doc.getElementById('chat');
    if (!c) return;
    const r = c.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) c.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  const chatFocused = () => { const a = doc.activeElement; return !!(a && a.closest && a.closest('#chat') && a.matches('input, textarea')); };
  const pinSoon = () => { requestAnimationFrame(pinPhoneChat); setTimeout(pinPhoneChat, 350); };
  doc.addEventListener('focusin', (e) => { if (e.target.closest && e.target.closest('#chat') && e.target.matches('input, textarea')) pinSoon(); });
  _.on('chat:send', pinSoon);
  _.on('games:end', pinSoon);   // 小游戏收掉以后，信息条和页签栏还露在画面下边
  if (root.visualViewport) root.visualViewport.addEventListener('resize', () => { fitPhoneChat(); if (chatFocused()) pinSoon(); });
  root.addEventListener('resize', fitPhoneChat);
  root.addEventListener('scroll', fitPhoneChat, {passive:true});
  if (root.ResizeObserver) {
    const observer = new ResizeObserver(fitPhoneChat);
    for (const bar of doc.querySelectorAll('#info-bar, #mobile-tabs, #topbar')) observer.observe(bar);
  }
  _.on('ui:mini', fitPhoneChat);
  _.on('ui:noticeOk', fitPhoneChat);
  doc.addEventListener('focusout', (e) => { if (e.target.closest && e.target.closest('#chat')) setTimeout(fitPhoneChat, 0); });

  // ---------------------------------------------------------------- 路由
  const ROUTES = ['about', 'faq', 'schedule', 'fanart', 'privacy', 'members', 'vods', 'notfound'];
  let route = null;
  let siteData = null;
  ui.route = () => route;
  function parse() {
    const h = (location.hash || '').replace(/^#\/?/, '').split(/[?#]/)[0].replace(/\/$/, '');
    return ROUTES.includes(h) ? h : '';
  }
  function go() {
    const r = parse();
    const prev = route;
    route = r;
    const live = doc.getElementById('view-live'), page = doc.getElementById('view-page');
    doc.body.classList.toggle('route-live', !r);
    fitPhoneChat();
    doc.body.classList.toggle('route-page', !!r);
    for (const a of _.$$('.nav a')) a.classList.toggle('is-on', a.dataset.nav === (r || 'live'));
    if (!r) {
      page.hidden = true; page.innerHTML = '';
      live.hidden = false;
      pageTitle = null;
      setMini(false);
    } else {
      renderPage(r);
      live.hidden = true; page.hidden = false;
      pageTitle = t('pages.' + r);
      setMini(true);
    }
    applyTitle();
    if (prev !== null && prev !== r) root.scrollTo(0, 0);
    _.emit('ui:route', { route: r ? '/' + r : '/', path: r ? '/' + r : '/', prev: prev == null ? null : prev ? '/' + prev : '/' });
    onScroll();
  }
  ui.go = (path) => { location.hash = '#' + (path && path[0] === '/' ? path : '/' + (path || '')); };

  // ---------------------------------------------------------------- 页面内容
  ui.pages = {
    setData(d) { siteData = d || null; if (route) renderPage(route); _.emit('ui:siteData', siteData); },
    data: () => siteData,
    rerender() { if (route) renderPage(route); },
  };
  const S = () => siteData || {};
  function pageShell(key, wide, extraTitle) {
    const wrap = el('div', { class: 'page' + (wide ? ' wide' : '') });
    wrap.append(el('a', { class: 'page-back', href: '#/', html: icon('chev-l') + esc(t('backLive')) }));
    const h = el('h1', { class: 'page-title', text: t('pages.' + key) });
    if (extraTitle) h.append(el('small', { text: extraTitle }));
    wrap.append(h);
    return wrap;
  }
  function paras(list, cls) {
    const box = el('div', { class: cls || 'prose' });
    for (const p of [].concat(list || [])) box.append(el('p', { text: p }));
    return box;
  }
  function kvList(list) {
    const dl = el('dl', { class: 'kv' });
    for (const row of list || []) {
      const k = Array.isArray(row) ? row[0] : row.k || row.key || row.label;
      const v = Array.isArray(row) ? row[1] : row.v || row.value;
      if (/语音包/.test(k)) continue;
      dl.append(el('dt', { text: k }), el('dd', { text: v }));
    }
    return dl;
  }
  const RENDER = {
    notfound() {
      const w = el('div', { class: 'page page-404' });
      w.append(el('div', { class: 'nf-box' }, el('div', { class: 'nf-code', text: t('nfTitle') }), el('p', { text: t('nfText') }),
        el('a', { class: 'btn btn-primary', href: '#/', text: t('nfBack') })));
      return w;
    },
    about() {
      const a = S().about || {};
      const w = pageShell('about');
      const hero = el('div', { class: 'card page-card' });
      const head = el('div', { class: 'about-hero' },
        el('img', { src: _.avatarUrl('her'), alt: '' }),
        el('div', null, el('h2', { text: (a.name || t('host')) }), paras(a.intro || [])));
      hero.append(head, el('p', { class: 'hid-text', text: t('hidSees') }));
      w.append(hero);
      if (ui.anniv) w.append(ui.anniv.card());
      if (a.facts) { const c = el('div', { class: 'card page-card' }, el('h3', { html: `${esc(t('aboutFacts'))}` }), kvList(a.facts)); w.append(c); }
      if (a.gear) {
        const c = el('div', { class: 'card page-card' }, el('h3', { html: `${esc(t('aboutGear'))}` }), kvList(a.gear));
        if (a.note) c.append(el('p', { class: 'about-note', text: a.note }));
        w.append(c);
      } else if (a.note) w.append(el('div', { class: 'card page-card' }, el('p', { class: 'about-note', text: a.note })));
      if (a.notes && a.notes.length) {
        const ul = el('ul', { class: 'about-notes' });
        for (const n of a.notes) ul.append(el('li', { text: n }));
        w.append(el('div', { class: 'card page-card' }, el('h3', { html: `${esc(t('aboutNotes'))}` }), ul));
      }
      const contact = a.contact || S().contact;
      if (contact) w.append(el('div', { class: 'card page-card' }, el('h3', { html: `${esc(t('contact'))}` }), el('p', { text: contact })));
      return w;
    },
    faq() {
      const w = pageShell('faq');
      const c = el('div', { class: 'card page-card' });
      for (const f of S().faq || []) c.append(el('div', { class: 'faq-item' }, el('h4', { text: f.q }), el('p', { text: f.a })));
      if (!(S().faq || []).length) c.append(el('p', { class: 'empty', text: '…' }));
      w.append(c);
      return w;
    },
    schedule() {
      const sc = S().schedule || {};
      const w = pageShell('schedule');
      const c = el('div', { class: 'card page-card' });
      const week = el('div', { class: 'week' });
      const now = new Date();
      const mon = _.midnight(new Date(now.getTime() - ((now.getDay() + 6) % 7) * 86400000));
      const items = sc.items || sc.daily || [{ time: '21:00', name: t('schedNight') }];
      const isClock = (x) => /\d{1,2}:\d\d/.test(String(x.time || ''));
      const hasComp = items.some((x) => !isClock(x));
      for (let i = 0; i < 7; i++) {
        const d = new Date(mon.getTime() + i * 86400000);
        const isToday = _.dayKey(d) === _.dayKey(now);
        const day = el('div', { class: 'day' + (isToday ? ' is-today' : '') });
        day.append(el('h4', { html: `${esc(t('weekdays')[d.getDay()])} <small>${d.getMonth() + 1}/${d.getDate()}</small>${isToday ? ` <span class="tday">${esc(t('today'))}</span>` : ''}` }));
        for (const it of items) day.append(el('div', { class: 'slot ' + (isClock(it) ? 'night' : 'comp'), html: `<b>${esc(it.time)}</b>${esc(it.name)}${it.desc ? '<br><small>' + esc(it.desc) + '</small>' : ''}` }));
        if (!hasComp) day.append(el('div', { class: 'slot comp', text: (sc.otherLabel || t('schedOther')) + ' · ' + (sc.other || t('schedCompany')) }));
        week.append(day);
      }
      c.append(week);
      if (sc.note) c.append(el('p', { class: 'sched-note', text: sc.note }));
      w.append(c);
      return w;
    },
    fanart() {
      const list = ui.fanart && ui.fanart.list().length ? ui.fanart.list() : S().fanart || [];
      const w = pageShell('fanart', true);
      const g = el('div', { class: 'fa-grid' });
      for (const f of list) g.append(ui.fanartCard ? ui.fanartCard(f) : el('div'));
      if (!list.length) g.append(el('p', { class: 'empty', text: t('emptyFanart') }));
      w.append(g);
      return w;
    },
    privacy() {
      const p = S().privacy || {};
      const w = pageShell('privacy');
      const c = el('div', { class: 'card page-card' });
      const baseParas = [].concat(p.paragraphs || p.body || p.text || [t('privacyText')]);
      c.append(paras(baseParas));
      const btn = el('button', { class: 'btn', type: 'button', text: t('clearData') });
      btn.addEventListener('click', async () => {
        _.emit('ui:clearData');
        ui.toast(t('cleared'));
      });
      c.append(el('div', { class: 'privacy-actions' }, btn));
      w.append(c);
      return w;
    },
    members() {
      const list = ui.members ? ui.members.list() : [];
      const w = pageShell('members', true, t('membersCount', { n: list.length + (ui.decay && ui.decay.extraMember ? ui.decay.extraMember() : 0) }));
      const c = el('div', { class: 'card page-card' });
      c.append(ui.members ? ui.members.table() : el('div'));
      w.append(c);
      return w;
    },
    vods() {
      const totalDays = ui.vods && ui.vods.archiveCount ? ui.vods.archiveCount() : 1030;
      const w = pageShell('vods', true, t('vodsCount', { n: totalDays }));
      if (ui.vods && ui.vods.renderArchiveInto) {
        ui.vods.renderArchiveInto(w);
      } else {
        const g = el('div', { class: 'vod-grid', id: 'vod-grid-page' });
        if (ui.vods) ui.vods.renderInto(g);
        w.append(g);
      }
      return w;
    },
  };
  function renderPage(r) {
    const page = doc.getElementById('view-page');
    page.innerHTML = '';
    try { page.append(RENDER[r]()); } catch (e) { console.error('[ui] page', r, e); }
  }
  ui.pages.refresh = (r) => { if (route && (!r || r === route)) renderPage(route); };

  ui.clearHistory = function () {
    if (WW.director && WW.director.askRestart) return WW.director.askRestart();
    _.emit('ui:clearData');
  };

  // ---------------------------------------------------------------- 初始化
  function initLauncherLinks() {
    const tbBtn = doc.getElementById('topbar-launcher-btn');
    if (tbBtn && !tbBtn.dataset.wired) {
      tbBtn.dataset.wired = '1';
      tbBtn.addEventListener('click', () => { if (ui.launcher) ui.launcher.open('saves'); });
    }
    const ftBtn = doc.getElementById('foot-launcher');
    if (ftBtn && !ftBtn.dataset.wired) {
      ftBtn.dataset.wired = '1';
      ftBtn.addEventListener('click', (e) => { e.preventDefault(); if (ui.launcher) ui.launcher.open('home'); });
    }
  }

  function init() {
    const fc = doc.getElementById('foot-clear');
    if (fc) fc.addEventListener('click', (e) => { e.preventDefault(); ui.clearHistory(); });
    initNotice();
    initBell();
    initMobileTabs();
    initLauncherLinks();
    // 已经在直播页时点「直播」，哈希不变，不会触发路由：直接回到页顶的播放器
    const ln = _.$('.nav a[data-nav="live"]');
    if (ln) ln.addEventListener('click', () => { if (!route) root.scrollTo(0, 0); });
    root.addEventListener('hashchange', go);
    root.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('resize', () => { onScroll(); emitResize(); fitPhoneChat(); });
    const p = player();
    if (p && root.ResizeObserver) new ResizeObserver(() => { emitResize(); fitPhoneChat(); }).observe(p);
    go();
  }
  ui._shellInit = init;
})(window);
