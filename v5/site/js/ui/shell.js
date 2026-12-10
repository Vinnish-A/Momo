// 页面外壳：顶栏、路由、各个页面、页脚、底部提示条、toast、小窗、滚动和尺寸事件、站名/图标/标题。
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
  let atTitle = false; // 标签页在后台时有人@你：标题前面加「【有人@你】」
  const baseTitle = () => (pageTitle ? t('titlePage', { page: pageTitle, site: siteName }) : onAirTitle ? t('titleLive', { site: siteName }) : siteName);
  function applyTitle() {
    if (titleOverride != null) { doc.title = titleOverride; return; }
    doc.title = (atTitle && doc.hidden ? t('titleAt') : '') + baseTitle();
  }
  // titleMention(true)：只在后台、而且标题还是我们自己的默认标题时才加（haunt 正在改标题、主控直接写了标题，都不抢）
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
  // 站名只会是雾雾的（v5-plot3：不把站改成玩家的名字、不把玩家当主播）。别的名字一律当没传
  ui.setSiteName = function (s) {
    if (s && !/雾雾/.test(String(s))) s = null;
    siteName = String(s || t('siteName'));
    for (const id of ['site-name', 'foot-name']) { const n = doc.getElementById(id); if (n) n.textContent = siteName; }
    const b = _.$('.brand'); if (b) b.setAttribute('aria-label', siteName);
    applyTitle();
    _.emit('ui:siteName', { name: siteName });
  };
  ui.siteName = () => siteName;
  // setTitle(s)：直接改标签页标题；传 null 恢复成默认（站名 · 直播中）。
  ui.setTitle = function (s) { titleOverride = s == null ? null : String(s); applyTitle(); };
  ui.setFavicon = function (url) {
    let l = doc.getElementById('favicon');
    if (!l) { l = el('link', { rel: 'icon', id: 'favicon' }); doc.head.append(l); }
    l.type = /\.svg(\?|$)/.test(url || '') ? 'image/svg+xml' : /\.png(\?|$)/.test(url || '') ? 'image/png' : '';
    l.href = url || _.asset('img/ui/favicon.svg');
    blinkFav(l, url && /favicon-eye\.svg/.test(url) ? url : null);
  };
  // 标签页在后台时眼睛图标偶尔眨一下（后台定时器一秒一跳，闭眼那下就是一秒左右）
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
    const n = el('div', { class: 'toast', role: 'status', text });
    // 手机：贴在弹幕区工具条（表情、礼物、点赞那一排）上面，压不到输入框和快捷回复；工具条不在屏幕上就从播放器下边出来。
    // 页面里的通知占着播放器下边，两个不叠在一起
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
    if (_.get('noticeOk', false)) { bar.hidden = true; setNoticeH(0); return; }
    bar.innerHTML = '';
    bar.append(el('span', { class: 'nb-t', text: t('notice') }),
      el('button', { class: 'btn', type: 'button', text: t('noticeOk'), onclick: () => {
        _.set('noticeOk', true); bar.hidden = true; setNoticeH(0); _.emit('ui:noticeOk');
      } }));
    bar.hidden = false;
    requestAnimationFrame(() => setNoticeH(bar.offsetHeight));
    // 「继续浏览就算知道了」：在页面别处点一下、按一下键就收起来，那一下照常生效（手机上它常常正好盖在快捷回复上）。
    // 字那一块不接点击，点下去落在底下的东西上
    if (!bar.dataset.any) {
      bar.dataset.any = '1';
      const any = (e) => {
        if (bar.hidden || (e.target && e.target.closest && e.target.closest('#notice-bar .btn'))) return;
        _.set('noticeOk', true); bar.hidden = true; bar.classList.remove('is-tucked'); setNoticeH(0); _.emit('ui:noticeOk', { auto: true });
      };
      doc.addEventListener('pointerdown', any, true);
      doc.addEventListener('keydown', any, true);
    }
    // 在弹幕框里打字时先收起来（手机上键盘一弹，底部这条会正好压在输入框上）
    if (!bar.dataset.tuck) {
      bar.dataset.tuck = '1';
      doc.addEventListener('focusin', (e) => { if (!bar.hidden && e.target.closest && e.target.closest('#chat')) { bar.classList.add('is-tucked'); setNoticeH(0); } });
      doc.addEventListener('focusout', (e) => { if (!bar.hidden && bar.classList.contains('is-tucked') && e.target.closest && e.target.closest('#chat')) { bar.classList.remove('is-tucked'); setNoticeH(bar.offsetHeight); } });
    }
  }
  function setNoticeH(h) { doc.documentElement.style.setProperty('--notice-h', h + 'px'); }
  ui.notice = { reset() { _.set('noticeOk', false); initNotice(); }, render() { if (!_.get('noticeOk', false)) initNotice(); } };

  // ---------------------------------------------------------------- 开播提醒（铃铛）
  const inpageOnly = () => root.isSecureContext === false || !root.Notification;
  ui.inpageOnly = inpageOnly;
  // 页面里的开播提醒：铃铛开着、页面开着，到了九点在页面里提醒一次（浏览器通知能用时交给浏览器）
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
      b.querySelector('span').textContent = on ? t('bellOn') : t('bell');
    };
    const N = root.Notification;
    // http 打开的公网站点不是安全上下文，浏览器通知根本用不了：铃铛改成「页面里的提醒」，不许诺浏览器会通知
    set(!!(_.get('bell', false) && (inpageOnly() || (N && N.permission === 'granted'))));
    b.addEventListener('click', () => toggleBell());
    function toggleBell(forceOn) {
      const on = b.classList.contains('is-on');
      if (on) { set(false); _.set('bell', false); _.emit('ui:bell', { on: false, permission: inpageOnly() ? 'unsupported' : N.permission }); return; }
      if (inpageOnly()) {
        set(true); _.set('bell', true);
        ui.toast(t('bellInpageOn'));
        _.emit('ui:bell', { on: true, permission: 'unsupported', inpage: true });
        return;
      }
      // 必须在点击里同步调用，浏览器才会弹出询问
      let fired = false;
      const done = (p) => {
        if (fired) return; fired = true;  // 新浏览器回调和 Promise 都会来，只算一次
        const ok = p === 'granted';
        set(ok); _.set('bell', ok);
        if (!ok) ui.toast(t('bellDenied'));
        _.emit('ui:bell', { on: ok, permission: p });
      };
      try {
        const r = N.requestPermission(done);
        if (r && r.then) r.then(done, () => done('denied'));
      } catch (e) { done('denied'); }
    }
    ui.bell = { set(on) { set(!!on); }, isOn: () => b.classList.contains('is-on'), el: b };
    // hint({text, ok, no})：铃铛下面的小提示，「开启」和「不用了」。开启在点击里同步走跟点铃铛一样的通知授权。
    // hint.close() 收起。发 ui:bellhint {action:'ok'|'no'|'close'}；开启后照旧发 ui:bell。铃铛上带一圈很轻的提示光。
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

  // ---------------------------------------------------------------- 小窗：#player 本身移到右下角
  // via 'route'：不在直播页（看回放、会员……）；via 'scroll'：还在直播页，但往下滑到播放器大半看不见了（和真的直播网站一样）。
  // 两种都发 ui:mini {on, closed, via}。滑回去（播放器露出一半以上）自动放回原位；滚动小窗点 × 以后，滑回播放器那里才重新生效。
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
  // 播放器挪走以后原来那块地方：高度不变（16:9），中间一行「小窗播放中」，点一下滑回去
  function slotPh(on) {
    const slot = doc.getElementById('player-slot');
    if (!slot) return;
    let ph = slot.querySelector('.slot-ph');
    if (on && !ph) { ph = el('button', { class: 'slot-ph', type: 'button', html: icon('expand') + '<span>' + esc(t('miniPlaying')) + '</span>' }); ph.addEventListener('click', () => root.scrollTo({ top: 0, behavior: 'smooth' })); slot.append(ph); }
    if (ph) ph.hidden = !on;
  }
  // holdMini(true)：先别把画面挪进小窗（导演要让她多看一会儿）。松开时补上该做的那一步。最多 4 秒自动松开。
  let hold = false, holdPending = null, holdVia = 'route', holdT = 0;
  ui.holdMini = function (on) {
    hold = !!on;
    clearTimeout(holdT);
    if (hold) holdT = setTimeout(() => ui.holdMini(false), 4000);
    else if (holdPending != null) { const v = holdPending; holdPending = null; if (holdVia === 'scroll') scrollMiniCheck(); else setMini(v, holdVia); } // 滚动的：按现在滚到哪重新判断
  };
  function setMini(on, via = 'route', closedByUser = false) {
    if (on && html.classList.contains('off-air')) on = false; // 下播了就不出小窗（小窗里只会是半张结束页）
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

  // 滚动小窗：IntersectionObserver 看 #player-slot 露出来多少。< 0.35 进小窗，> 0.5 放回去（中间不动，免得来回跳）
  let slotRatio = 1, scrollClosed = false;
  function scrollMiniAllowed() {
    const b = doc.body;
    return b.classList.contains('route-live') && !b.classList.contains('webfull') && !doc.fullscreenElement &&
      !html.classList.contains('off-air') && !html.classList.contains('story-ended') && !html.classList.contains('modal-open') &&
      !html.classList.contains('wwg-lock') && !(WW.climax && WW.climax.running); // 小游戏邀请（还没开始玩）跟着播放器进小窗，开始玩以后不进
  }
  function scrollMiniCheck() {
    if (slotRatio > 0.5) {
      scrollClosed = false;
      if (mini.on && mini.via === 'scroll') setMini(false, 'scroll');
      return;
    }
    if (slotRatio < 0.35 && !mini.on && !scrollClosed && scrollMiniAllowed()) setMini(true, 'scroll');
  }
  // 要用到播放器的时候先把它放回去：带缝的弹窗（util.js modal.open）、小游戏面板打开（wwg-lock）
  function dockBack() { if (mini.on && mini.via === 'scroll') { setMini(false, 'scroll'); return true; } return false; }
  function dockBackAndShow() {
    if (!dockBack()) return;
    const slot = doc.getElementById('player-slot');
    const r = slot.getBoundingClientRect();
    root.scrollTo({ top: Math.max(0, root.scrollY + r.top - (root.innerWidth < 760 ? 0 : 66)), behavior: 'instant' });
  }
  // 小游戏面板打开（html.wwg-lock；games.js 的 bringPlayer 在小窗里算不对位置）：放回去、滚到播放器
  if (root.MutationObserver) new MutationObserver(() => { if (html.classList.contains('wwg-lock')) dockBackAndShow(); }).observe(html, { attributes: true, attributeFilter: ['class'] });
  (function watchSlot() {
    const slot = doc.getElementById('player-slot');
    if (!slot || !root.IntersectionObserver) return;
    new IntersectionObserver((es) => { for (const e of es) slotRatio = e.intersectionRatio; scrollMiniCheck(); }, { threshold: [0, 0.1, 0.2, 0.3, 0.35, 0.4, 0.5, 0.55, 0.7, 1] }).observe(slot);
    // 比例没变但条件变了（小游戏结束、弹窗关掉）：滚一下就重新看
    root.addEventListener('scroll', () => { if (doc.body.classList.contains('route-live')) scrollMiniCheck(); }, { passive: true });
  })();
  const dockEl = () => doc.getElementById('mini-dock');
  const miniVisible = () => { const d = dockEl(); return mini.on && !!d && !d.hidden; };

  // 小窗上面的一行字幕：她在弹幕里说的话一个字一个字打出来，停 4 秒左右收起（chat.js 在她的话显示出来时调）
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

  // 小窗开着时，鼠标在一张回放 / 推荐卡片上停 1 秒：发 ui:miniHover {day, title, id, kind}，她可以说你在看什么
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

  // creep(on)（第四段）：小窗每 8 秒大 2%（最多大 25%），一点点往鼠标那边挪；回到直播页就复原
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
    // 不出屏幕、不压顶栏；只往左上挪（它本来就在右下角）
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
    // rect()：小窗在屏幕上的位置（DOMRect）；没开 / 关掉了 → null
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
      _.emit('ui:scroll', { playerRect: _.visibleRect(p), scrollY: root.scrollY, mini: mini.on });
      playerVis(p);
    });
  }
  // §6.3 #3：直播画面露在屏幕上的比例。ui:playerVisible {frac 0..1, cut:'bottom'（只剩上半截）|'top'|null, rect}，变了 2% 以上才发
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

  // ---------------------------------------------------------------- 手机：弹幕区的高度和位置
  // 播放器吸在顶上。弹幕区的高度 = 可见高度（visualViewport，键盘弹起来时会变小）减去播放器；
  // 点输入框、发弹幕、键盘弹起/收起时，把页面停在「弹幕区顶边正好贴着播放器底边」，至少能看到七八行，输入框也在屏幕里。
  const phoneLive = () => root.matchMedia('(max-width: 760px)').matches && doc.body.classList.contains('route-live') && !(mini.on && mini.via === 'route');
  function fitPhoneChat() {
    const col = doc.querySelector('.chat-col'), slot = doc.getElementById('player-slot');
    if (!col || !slot) return;
    if (!phoneLive()) { if (col.style.height) col.style.height = ''; return; }
    const vv = root.visualViewport, vh = vv ? vv.height : root.innerHeight;
    const nb = doc.getElementById('notice-bar'); // 底部的存储提示条还在的话，别让它压住输入框
    const nh = nb && !nb.hidden && !nb.classList.contains('is-tucked') ? nb.offsetHeight : 0;
    col.style.height = Math.max(300, Math.round(vh - slot.offsetHeight - nh)) + 'px';
  }
  function pinPhoneChat() {
    if (!phoneLive()) return;
    fitPhoneChat();
    const col = doc.querySelector('.chat-col'), slot = doc.getElementById('player-slot');
    const y = col.getBoundingClientRect().top + root.scrollY - slot.offsetHeight;
    if (Math.abs(root.scrollY - y) > 2) root.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  // showChat()：把弹幕区放进屏幕（手机上贴到播放器下面；电脑上弹幕区不在屏幕里才滚）
  ui.showChat = function () {
    if (phoneLive()) { pinPhoneChat(); return; }
    const c = doc.getElementById('chat');
    if (!c) return;
    const r = c.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) c.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  const chatFocused = () => { const a = doc.activeElement; return !!(a && a.closest && a.closest('#chat') && a.matches('input, textarea')); };
  const pinSoon = () => { requestAnimationFrame(pinPhoneChat); setTimeout(pinPhoneChat, 350); };
  doc.addEventListener('focusin', (e) => { if (e.target.closest && e.target.closest('#chat') && e.target.matches('input, textarea')) pinSoon(); });
  _.on('chat:send', pinSoon);
  if (root.visualViewport) root.visualViewport.addEventListener('resize', () => { fitPhoneChat(); if (chatFocused()) pinSoon(); });
  root.addEventListener('resize', fitPhoneChat);
  _.on('ui:mini', fitPhoneChat);
  _.on('ui:noticeOk', fitPhoneChat);
  doc.addEventListener('focusout', (e) => { if (e.target.closest && e.target.closest('#chat')) setTimeout(fitPhoneChat, 0); });

  // ---------------------------------------------------------------- 路由
  const ROUTES = ['about', 'faq', 'schedule', 'fanart', 'privacy', 'members', 'vods', 'notfound'];
  let route = null;
  let siteData = null; // data/site.json（或演示数据）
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
    setData(d) { siteData = d || null; if (d && d.strings && ui.applyStrings) ui.applyStrings(d.strings); if (route) renderPage(route); _.emit('ui:siteData', d); },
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
      if (/语音包/.test(k)) continue; // 第 2 版：关于页不再列语音包
      dl.append(el('dt', { text: k }), el('dd', { text: v }));
    }
    return dl;
  }
  const RENDER = {
    // 站内 404（推荐里那个直播间点进去）：平台自己的那种，没有一个字解释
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
        el('div', null, el('h2', { text: a.name || t('host') }), paras(a.intro || [])));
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
        w.append(el('div', { class: 'card page-card' }, el('h3', { html: `${esc(t('aboutNotes'))}` }), ul, el('p', { class: 'hid-text', text: t('hidDont') })));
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
      c.append(el('p', { class: 'hid-text', text: t('hidRule') }));
      w.append(c);
      return w;
    },
    schedule() {
      const sc = S().schedule || {};
      const w = pageShell('schedule');
      const c = el('div', { class: 'card page-card' });
      const week = el('div', { class: 'week' });
      const now = new Date();
      // 本周一开始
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
      c.append(paras(p.paragraphs || p.body || p.text || [t('privacyText')]));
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
      const list = ui.vods ? ui.vods.list() : [];
      const w = pageShell('vods', true, t('vodsCount', { n: list.length }));
      const g = el('div', { class: 'vod-grid', id: 'vod-grid-page' });
      if (ui.vods) ui.vods.renderInto(g);
      w.append(g);
      return w;
    },
  };
  function renderPage(r) {
    const page = doc.getElementById('view-page');
    page.innerHTML = '';
    try { page.append(RENDER[r]()); } catch (e) { console.error('[ui] page', r, e); }
  }
  ui.pages.refresh = (r) => { if (route && (!r || r === route)) renderPage(route); };

  // 清除本站观看记录：页脚、结束页、「主播不在」页都有一条。主控在就走它的确认框，不在就直接清
  ui.clearHistory = function () {
    if (WW.director && WW.director.askRestart) return WW.director.askRestart();
    _.emit('ui:clearData');
  };

  // ---------------------------------------------------------------- 初始化
  function init() {
    const fc = doc.getElementById('foot-clear');
    if (fc) fc.addEventListener('click', (e) => { e.preventDefault(); ui.clearHistory(); });
    initNotice();
    initBell();
    const qn = _.$('.nav a[data-nav="qbox"]');
    if (qn) qn.addEventListener('click', (e) => { e.preventDefault(); if (ui.qbox) ui.qbox.open(); });
    root.addEventListener('hashchange', go);
    root.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('resize', () => { onScroll(); emitResize(); });
    const p = player();
    if (p && root.ResizeObserver) new ResizeObserver(() => emitResize()).observe(p);
    go();
  }
  ui._shellInit = init;
})(window);
