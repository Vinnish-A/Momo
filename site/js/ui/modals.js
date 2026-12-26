// 回放播放器、匿名提问箱与大图灯箱。
// 注意：只有 VOD 回放（及桌面端大图）带 { gap: true } 露出左侧探头缝；提问箱严格居中对称打开，无左侧探头缝！
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;
  const fmtDur = (s) => (WW.clock ? WW.clock.fmtDur(s) : String(Math.floor(s)));
  const parseAt = (s) => String(s || '').split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0);

  // ================================================================ 回放播放器（保留 { gap: true } 左侧探头缝）
  const vp = (ui.vodPlayer = {});
  let V = null;

  vp.open = function (vod) {
    if (!vod) return;
    if (V) vp.close('switch');
    const st = { vod, id: vod.id, t: 0, rate: 1, playing: true, dur: vod.durSec || 3600, chatOn: true, volume: 0.8, lastEmit: -1, previewT: null };
    V = st;
    const dlg = el('div', { class: 'dlg-vod', 'aria-labelledby': 'vod-h' });
    const d = ui.vods ? ui.vods.dateOf(vod) : null;
    const durLabel = vod.durText || (vod.durSec ? fmtDur(vod.durSec) : '');
    const sub = [vod.day === 0 ? '试播' : (d ? _.dateLabel(d) : ''), durLabel, vod.plays != null ? t('vodPlays', { n: _.fmtCount(vod.plays) }) : ''].filter(Boolean).join(' · ');
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => vp.close('button'));
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'vod-h', text: (vod.title || '') }), el('span', { class: 'sub', text: sub }), xBtn));

    const stageHost = el('div', { id: 'vod-stage' });
    const bigPlay = el('button', { class: 'big-play vod-bigplay', type: 'button', hidden: true, 'aria-label': t('ctl.play'), html: icon('play') });
    bigPlay.addEventListener('click', () => setPlaying(true, true));
    const video = el('div', { class: 'vod-video' }, stageHost, bigPlay);
    st.buffering = !!(WW.vod && WW.createStage && !vod.screen);
    if (st.buffering) {
      const poster = el('div', { class: 'vod-buffer', 'aria-hidden': 'true' }, el('i'));
      const pu = ui.vods && ui.vods.thumbUrl ? ui.vods.thumbUrl(vod) : vod.thumb;
      if (pu) poster.style.backgroundImage = `url("${pu}")`;
      video.insertBefore(poster, bigPlay);
      st.poster = poster;
      st.bufCap = setTimeout(() => { if (V === st) vp.buffer(false); }, 25000);
    }
    try { if (WW.audio && !WW.audio.started && WW.audio.unlock) WW.audio.unlock(); } catch (e) { /* ignore */ }
    const vGate = el('button', { class: 'vod-gate', type: 'button', hidden: true, html: icon('volume') + `<span>${esc(t('soundChip'))}</span>` });
    vGate.addEventListener('click', (e) => { e.stopPropagation(); try { WW.audio && WW.audio.unlock && WW.audio.unlock(); } catch (err) { /* ignore */ } vGate.hidden = true; emit('player:sound', { on: true, from: 'vod' }); });
    video.append(vGate);
    setTimeout(() => { if (V === st && WW.audio && WW.audio.started === false) vGate.hidden = false; }, 450);
    const offReady = _.on('audio:ready', () => { vGate.hidden = true; });
    st.offReady = offReady;
    video.addEventListener('click', (e) => { if (e.target === video || e.target === stageHost || stageHost.contains(e.target)) setPlaying(!st.playing, true); });

    const playBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('ctl.pause'), title: t('ctl.pause'), html: icon('pause') });
    playBtn.addEventListener('click', () => setPlaying(!st.playing, true));
    const timeEl = el('span', { class: 'vod-time tnum' });
    const scrub = el('div', { class: 'scrub', role: 'slider', tabindex: '0', 'aria-label': (vod.title || ''), 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(st.dur)) });
    const fill = el('div', { class: 'fl' }), thumb = el('div', { class: 'th' });
    const track = el('div', { class: 'tr' }, fill);
    for (const c of vod.comments || []) {
      const at = parseAt(c.at);
      if (at <= st.dur) track.append(el('span', { class: 'tick', style: { left: (at / st.dur) * 100 + '%' } }));
    }
    scrub.append(track, thumb);
    const tip = el('div', { class: 'scrub-tip', hidden: true }, el('div', { class: 'pv' }), el('span'));
    scrub.append(tip);
    const spdBtn = el('button', { class: 'spd', type: 'button', 'aria-haspopup': 'menu', 'aria-label': t('vodSpeed'), text: '1.0x' });
    const spdMenu = el('div', { class: 'menu', role: 'menu', hidden: true });
    for (const r of t('vodSpeeds')) {
      const b = el('button', { class: 'menu-item' + (r === 1 ? ' is-on' : ''), type: 'button', role: 'menuitemradio', text: r.toFixed(1) + 'x' });
      b.addEventListener('click', () => { setRate(r); closeSpd(); spdBtn.focus(); });
      spdMenu.append(b);
    }
    let closeSpd = () => {};
    spdBtn.addEventListener('click', () => {
      if (!spdMenu.hidden) return closeSpd();
      closeSpd = _.popover(spdMenu, spdBtn);
      const f = spdMenu.querySelector('.is-on'); if (f) f.focus();
    });
    const volBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('ctl.mute'), title: t('ctl.mute'), html: icon('volume') });
    const volIn = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: '0.8', 'aria-label': t('ctl.volume') });
    let muted = false;
    const setVol = (v, m) => {
      st.volume = v; muted = m;
      volIn.value = String(m ? 0 : v);
      volBtn.querySelector('use').setAttribute('href', _.asset('img/ui/icons.svg') + '#i-' + (m || v === 0 ? 'volume-x' : 'volume'));
      emit('vod:volume', { id: st.id, value: v, muted: m });
    };
    volBtn.addEventListener('click', () => setVol(st.volume, !muted));
    volIn.addEventListener('input', () => setVol(+volIn.value, +volIn.value === 0));
    const chatTgl = el('input', { type: 'checkbox', checked: true });
    const chatLab = el('label', { class: 'tgl', title: t('vodReplay') }, chatTgl, el('span', { class: 'sw' }), el('span', { text: t('vodChatToggle') }));
    const fsBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('ctl.fullscreen'), title: t('ctl.fullscreen'), html: icon('fullscreen') });
    fsBtn.addEventListener('click', () => {
      if (doc.fullscreenElement) doc.exitFullscreen();
      else if (video.requestFullscreen) video.requestFullscreen().catch(() => {});
      emit('vod:fullscreen', { id: st.id, on: !doc.fullscreenElement });
    });
    const ctl = el('div', { class: 'vod-ctl' }, playBtn, timeEl, scrub,
      el('div', { class: 'menu-wrap' }, spdBtn, spdMenu), el('div', { class: 'vod-vol' }, volBtn, volIn), chatLab, fsBtn);

    const infoBox = el('div', { class: 'vod-info' });
    if (vod.desc) infoBox.append(el('section', null, el('h3', { text: t('vodDesc') }), el('p', { class: 'vod-desc', text: vod.desc })));
    const cm = el('ul', { class: 'vod-cmts' });
    for (const c of vod.comments || []) {
      const uName = c.user;
      const li = el('li', null, el('img', { src: _.avatarUrl(c.avatar, uName), alt: '' }));
      const atBtn = el('button', { class: 'at', type: 'button', text: c.at });
      atBtn.addEventListener('click', () => vp.seek(parseAt(c.at), true));
      const span = el('span', { class: c.deleted ? 'vc-del' : null, text: c.text });
      const body = el('div', null, atBtn, span);
      if (c.deleted) body.append(el('small', { class: 'vc-deltag', text: ' ' + t('cmtDeleted') }));
      const isDeadAcc = !!(WW.vod && WW.vod.isDeadVodAccount && WW.vod.isDeadVodAccount(uName));
      const whoEl = el('div', { class: 'who' + (isDeadAcc ? ' is-dm-clickable' : ''), text: uName });
      if (isDeadAcc) {
        const pill = el('button', { type: 'button', class: 'vod-dm-pill', text: '私聊', 'data-dm-user': uName });
        pill.addEventListener('click', (ev) => { ev.stopPropagation(); WW.vod.openDeadAccountDm(uName); });
        whoEl.addEventListener('click', () => WW.vod.openDeadAccountDm(uName));
        whoEl.append(pill);
      } else if (uName && ui.memberCard) {
        whoEl.style.cursor = 'pointer';
        whoEl.addEventListener('click', () => ui.memberCard.open(uName, whoEl));
      }
      li.append(el('div', null, whoEl, body));
      // 评论里贴的图：小图，点一下放大、再点收回（帖子里看图那样）；图坏了写「[图片]」
      if (c.img) {
        const im = el('img', { src: c.img, alt: '', loading: 'lazy', decoding: 'async' });
        const ib = el('button', { class: 'vc-img vc-native', type: 'button', 'aria-label': t('photoOpen') }, im);
        im.addEventListener('error', () => { ib.replaceWith(el('small', { class: 'vc-imgmiss', text: ' ' + t('cmtImgMissing') })); }, { once: true });
        ib.addEventListener('click', (e) => { e.stopPropagation(); ib.classList.toggle('is-big'); });
        body.append(ib);
      }
      cm.append(li);
    }
    if (!(vod.comments || []).length) cm.append(el('li', { style: { color: 'var(--ink-3)' }, text: t('vodNoComments') }));
    infoBox.append(el('section', null, el('h3', { text: t('vodComments') + ((vod.comments || []).length ? ' · ' + vod.comments.length : '') }), cm));
    const left = el('div', { class: 'vod-left' }, video, ctl, infoBox);
    // 弹幕回放 + E19 历史回放旧观众私聊入口（d0412 橘子汽水 / d0655 阿柚 / d0868 小林）
    const list = el('div', { class: 'chat-list', role: 'log' });
    const offNote = el('div', { class: 'off-note', hidden: true, text: t('vodChatOff') });
    const waitNote = el('div', { class: 'chat-empty', text: '' });
    const focalDead = WW.vod && WW.vod.focalDeadAccountForVod ? WW.vod.focalDeadAccountForVod(vod.id) : null;
    let focalStrip = null;
    if (focalDead) {
      const dmBtn = el('button', { type: 'button', class: 'vod-dm-pill', 'data-vod-dead-dm': focalDead, text: '私聊' });
      const nameSpan = el('span', { class: 'who is-dm-clickable', 'data-vod-dead-user': focalDead, text: focalDead, style: { fontWeight: '600', cursor: 'pointer' } });
      const trigger = (ev) => { ev.stopPropagation(); WW.vod.openDeadAccountDm(focalDead); };
      dmBtn.addEventListener('click', trigger);
      nameSpan.addEventListener('click', trigger);
      focalStrip = el('div', { class: 'vod-focal-viewer', style: { padding: '6px 12px', borderBottom: '1px solid var(--line, #e6e8ec)', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(60,110,145,0.04)' } },
        el('span', null, el('small', { text: '本场常驻：', style: { color: 'var(--ink-3, #8a919c)' } }), nameSpan),
        dmBtn);
    }
    const chatCol = el('div', { class: 'vod-chat' }, el('h3', { html: icon('chat') + `<span class="vc-htx">${esc(t('vodReplay'))}</span>` }), focalStrip, el('div', { class: 'chat-body' }, list, waitNote, offNote));
    chatTgl.addEventListener('change', () => {
      st.chatOn = chatTgl.checked;
      chatCol.classList.toggle('is-off', !st.chatOn);
      offNote.hidden = st.chatOn;
      emit('vod:chat', { id: st.id, on: st.chatOn });
    });
    dlg.append(el('div', { class: 'vod-body' }, left, chatCol));
    Object.assign(st, { dlg, stageHost, playBtn, bigPlay, timeEl, scrub, fill, thumb, tip, spdBtn, spdMenu, list, waitNote, rows: 0 });

    const posT = (e) => { const r = scrub.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * st.dur; };
    let drag = false, tipT = 0;
    // 鼠标搁在进度条上不动，预览过一会儿就收，不挡着后面的画面
    const tipRest = () => { clearTimeout(tipT); tipT = setTimeout(() => { if (!drag) tip.hidden = true; }, 2600); };
    scrub.addEventListener('pointerdown', (e) => { drag = true; scrub.setPointerCapture(e.pointerId); scrub.classList.add('is-drag'); vp.seek(posT(e), false); });
    scrub.addEventListener('pointermove', (e) => {
      const tt = posT(e);
      if (drag) vp.seek(tt, false);
      const r = scrub.getBoundingClientRect();
      tip.hidden = false;
      tipRest();
      tip.style.left = Math.max(88, Math.min(r.width - 88, e.clientX - r.left)) + 'px';
      tip.lastChild.textContent = fmtDur(tt);
      const sec = Math.floor(tt);
      if (sec !== st.previewT) {
        st.previewT = sec;
        const pv = tip.firstChild;
        if (!pv.firstChild && ui.vods) pv.style.backgroundImage = `url("${ui.vods.thumbUrl(vod)}"), url("${ui.vods.thumbPh(vod)}")`;
        emit('vod:preview', { id: st.id, t: sec });
      }
    });
    scrub.addEventListener('pointerup', (e) => { if (drag) { drag = false; scrub.classList.remove('is-drag'); vp.seek(posT(e), true); tipRest(); } });
    scrub.addEventListener('pointercancel', () => { if (drag) { drag = false; scrub.classList.remove('is-drag'); vp.seek(st.t, true); } });
    scrub.addEventListener('pointerleave', () => { if (!drag) tip.hidden = true; });
    // 手指一抬预览就收，不等浏览器补发 leave
    const lift = (e) => { if (e.pointerType !== 'mouse') tip.hidden = true; };
    scrub.addEventListener('pointerup', lift); scrub.addEventListener('pointercancel', lift);

    let awT = 0, awOn = false;
    const awareGo = () => {
      awT = 0;
      const A = WW.director && WW.director.aware, S = WW.vod && WW.vod.stage;
      if (V !== st || !awOn || !A || vod.empty || vod.screen || vod.clip) return;
      if (!S || !S.snapshot) { awT = setTimeout(awareGo, 500); return; }
      if (!A.may(1)) return;
      let url = null;
      try { url = S.snapshot({ pose: 'stare', width: 336, height: 189, type: 'image/jpeg', quality: 0.82 }); } catch (e) { url = null; }
      if (!url) return;
      st.pvLock = true;
      const pv = tip.firstChild; pv.innerHTML = ''; pv.append(el('img', { src: url, alt: '' }));
      tip.hidden = false;
      tipRest();
      A.did(1);
    };
    const awareArm = () => { awOn = true; clearTimeout(awT); awT = setTimeout(awareGo, 1500); };
    const awareOff = () => { awOn = false; clearTimeout(awT); awT = 0; if (st.pvLock) { st.pvLock = false; st.previewT = null; tip.firstChild.innerHTML = ''; } };
    scrub.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') awareArm(); });
    scrub.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') awareArm(); });
    scrub.addEventListener('pointerleave', () => { if (!drag) awareOff(); });
    scrub.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') awareOff(); });
    scrub.addEventListener('pointercancel', awareOff);
    scrub.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 60 : 10;
      if (e.key === 'ArrowRight') { e.preventDefault(); vp.seek(st.t + step, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); vp.seek(st.t - step, true); }
      else if (e.key === 'Home') { e.preventDefault(); vp.seek(0, true); }
      else if (e.key === 'End') { e.preventDefault(); vp.seek(st.dur, true); }
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === ' ' && !/^(INPUT|TEXTAREA|BUTTON)$/.test(e.target.tagName) && e.target.getAttribute('role') !== 'slider') { e.preventDefault(); setPlaying(!st.playing, true); }
    });

    st.modal = _.modal.open('vod', dlg, { gap: true, backdropClose: true, focus: xBtn, payload: { id: vod.id }, onClose: () => { if (V === st) teardown('close'); } });
    renderTime();
    emit('vod:open', { id: vod.id, vod: Object.assign({}, vod) });
    emit('vod:play', { id: st.id, t: 0, rate: st.rate });
    st.last = performance.now();
    st.timer = setInterval(tickVod, 100);
  };

  function tickVod() {
    const st = V; if (!st) return;
    const now = performance.now();
    const dt = (now - st.last) / 1000;
    st.last = now;
    if (st.playing && !st.buffering) {
      st.t = Math.min(st.dur, st.t + dt * st.rate);
      if (st.t >= st.dur) { setPlaying(false, "ended"); st.atEnd = true; emit('vod:end', { id: st.id }); }
      renderTime();
    }
    const sec = Math.floor(now / 1000);
    if (sec !== st.lastEmit) { st.lastEmit = sec; emit('vod:time', { id: st.id, t: Math.round(st.t * 100) / 100, rate: st.rate, playing: st.playing }); }
  }
  function renderTime() {
    const st = V; if (!st) return;
    const p = st.dur ? st.t / st.dur : 0;
    st.fill.style.width = p * 100 + '%';
    st.thumb.style.left = p * 100 + '%';
    const durStr = (st.vod && st.vod.day === 0 && st.vod.durText) ? st.vod.durText : fmtDur(st.dur);
    const curStr = (st.vod && st.vod.day === 0) ? (String(Math.floor(st.t / 60)).padStart(2, '0') + ':' + String(Math.floor(st.t % 60)).padStart(2, '0')) : fmtDur(st.t);
    st.timeEl.textContent = curStr + ' / ' + durStr;
    st.scrub.setAttribute('aria-valuenow', String(Math.round(st.t)));
    st.scrub.setAttribute('aria-valuetext', curStr);
  }
  function setPlaying(on, user) {
    const st = V; if (!st) return;
    if (on && st.t >= st.dur) st.t = 0;
    st.playing = !!on; st.atEnd = false;
    st.playBtn.querySelector('use').setAttribute('href', _.asset('img/ui/icons.svg') + '#i-' + (on ? 'pause' : 'play'));
    st.playBtn.setAttribute('aria-label', on ? t('ctl.pause') : t('ctl.play'));
    st.bigPlay.hidden = !!on;
    if (user !== false) emit(on ? 'vod:play' : 'vod:pause', { id: st.id, t: st.t, rate: st.rate, manual: user === true });
  }
  function setRate(r) {
    const st = V; if (!st) return;
    st.rate = r;
    st.spdBtn.textContent = r.toFixed(1) + 'x';
    for (const b of st.spdMenu.children) b.classList.toggle('is-on', b.textContent === r.toFixed(1) + 'x');
    emit('vod:rate', { id: st.id, t: st.t, rate: r });
  }
  function teardown(reason) {
    const st = V; if (!st) return;
    clearInterval(st.timer); clearTimeout(st.bufCap);
    if (st.offReady) { try { st.offReady(); } catch (e) { /* ignore */ } }
    V = null;
    emit('vod:close', { id: st.id, t: st.t, reason });
  }

  vp.close = function (reason) { const st = V; if (!st) return; teardown(reason || 'close'); _.modal.close(st.modal, reason); };

  // 小游戏一弹出来，回放和看大图都收掉：直播里只剩她和这个弹窗
  _.on('games:start', () => { vp.close('game'); _.modal.close('photo'); });

  vp.isOpen = () => !!V;
  vp.state = () => (V ? { id: V.id, t: V.t, rate: V.rate, playing: V.playing, dur: V.dur, chatOn: V.chatOn, buffering: !!V.buffering } : null);
  vp.buffer = (on) => {
    const st = V; if (!st || !!on === !!st.buffering) return;
    st.buffering = !!on;
    if (on) return;
    clearTimeout(st.bufCap);
    st.last = performance.now();
    const p = st.poster; st.poster = null;
    if (p) requestAnimationFrame(() => requestAnimationFrame(() => p.remove()));
    emit('vod:buffer', { id: st.id, on: false, t: st.t });
  };
  vp.play = () => setPlaying(true, false);
  vp.pause = () => setPlaying(false, false);
  vp.setRate = (r) => setRate(r);
  vp.seek = function (tt, user) {
    const st = V; if (!st) return;
    st.t = Math.max(0, Math.min(st.dur, tt));
    renderTime();
    if (user) emit('vod:seek', { id: st.id, t: st.t, rate: st.rate });
    if (user && st.atEnd && st.t < st.dur - 0.2) setPlaying(true, "seek");
  };
  vp.setPreview = function (url) {
    const st = V; if (!st || st.pvLock) return;
    const pv = st.tip.firstChild;
    pv.innerHTML = '';
    if (url) pv.append(el('img', { src: url, alt: '' }));
  };
  vp.pushChat = function (m) {
    const st = V; if (!st || !m) return null;
    const list = st.list;
    const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 30;
    const row = _.renderMsg(m);
    row.classList.add('is-new');
    if (m && m.user && WW.vod && WW.vod.isDeadVodAccount && WW.vod.isDeadVodAccount(m.user)) {
      const uEl = row.querySelector('.u') || row;
      uEl.classList.add('is-dm-clickable');
      uEl.dataset.vodDeadUser = m.user;
      row.style.cursor = 'pointer';
      row.addEventListener('click', () => WW.vod.openDeadAccountDm(m.user));
    }
    list.append(row);
    st.waitNote.hidden = true;
    if (++st.rows > 300) { list.firstElementChild.remove(); st.rows--; }
    if (stick) requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
    return row;
  };
  vp.clearChat = function () { const st = V; if (!st) return; st.list.innerHTML = ''; st.rows = 0; st.waitNote.hidden = false; };
  vp.stageHost = () => (V ? V.stageHost : null);

  // ================================================================ 提问箱（悬浮蛋 #qbox-orb，面板贴着蛋弹出 + E 快捷键）
  const qb = (ui.qbox = ui.qbox || {});
  const Q = {
    queue: null,
    history: null,
    modal: null,
    draft: '',
    area: null,
    unread: false,
    locked: false,
    unlockQuota: 0,
    rejectUntil: 0,
    rejectReason: '',
    rejectTimer: 0,
    pending: false,
    orb: null,
    orbDot: null,
    orbTime: null,
  };
  const MAXQ = 200;

  // 蛋里住着一只小寞寞：悬停时顶着上半边蛋壳探头，眼睛跟着鼠标，拖着走会眯眼
  const EGG = 'M32 3C48 3 61 27 61 47C61 65 48 77 32 77C16 77 3 65 3 47C3 27 16 3 32 3Z';
  const EGG_SVG = `<svg class="qbo-egg" viewBox="0 0 64 80" aria-hidden="true">
    <defs>
      <radialGradient id="qbo-shell" cx=".36" cy=".26" r=".85"><stop class="qbo-s1" offset="0"/><stop class="qbo-s2" offset=".55"/><stop class="qbo-s3" offset="1"/></radialGradient>
      <clipPath id="qbo-top"><path d="M0 0H64V37L55 33L47 41L38 32L29 41L20 33L11 40L0 35Z"/></clipPath>
      <clipPath id="qbo-bot"><path d="M0 80H64V37L55 33L47 41L38 32L29 41L20 33L11 40L0 35Z"/></clipPath>
    </defs>
    <ellipse class="qbo-in" cx="32" cy="38" rx="26" ry="11"/>
    <g class="qbo-peep">
      <path class="qbo-hair" d="M32 28C42 28 50 36 50 47C50 57 47 66 45 68H19C17 66 14 57 14 47C14 36 22 28 32 28Z"/>
      <path class="qbo-face" d="M19 47C19 42 22 40 32 40C42 40 45 42 45 47C45 56 40 61 32 61C24 61 19 56 19 47Z"/>
      <path class="qbo-hair" d="M17 48C17 36 24 32 32 32C40 32 47 36 47 48C44 47 43 45 42 42C40 45 37 46 34 45L33 42L31 45C27 46 24 45 22 42C21 45 20 47 17 48Z"/>
      <g class="qbo-blush"><ellipse cx="22.6" cy="53.4" rx="2.6" ry="1.5"/><ellipse cx="41.4" cy="53.4" rx="2.6" ry="1.5"/></g>
      <g class="qbo-eyes"><g><ellipse cx="26" cy="49.6" rx="2.1" ry="2.9"/><ellipse cx="38" cy="49.6" rx="2.1" ry="2.9"/><g class="qbo-lit"><circle cx="26.8" cy="48.4" r=".8"/><circle cx="38.8" cy="48.4" r=".8"/></g></g></g>
      <path class="qbo-squint" d="M23.6 47.6L27.6 49.8L23.6 52M40.4 47.6L36.4 49.8L40.4 52"/>
      <path class="qbo-mouth" d="M30.2 54.2Q32 56 33.8 54.2"/>
    </g>
    <g class="qbo-half" clip-path="url(#qbo-bot)"><path d="${EGG}" fill="url(#qbo-shell)"/><g class="qbo-spk"><circle cx="17" cy="56" r="2.4"/><circle cx="44" cy="62" r="3"/><circle cx="50" cy="48" r="1.6"/><circle cx="29" cy="68" r="1.5"/></g></g>
    <g class="qbo-cap"><g clip-path="url(#qbo-top)"><path d="${EGG}" fill="url(#qbo-shell)"/><g class="qbo-spk"><circle cx="40" cy="18" r="2.2"/><circle cx="22" cy="25" r="1.6"/><circle cx="50" cy="30" r="1.8"/></g></g></g>
  </svg>`;

  function ensureOrb() {
    if (Q.orb && Q.orb.isConnected) return Q.orb;
    if (!doc.body) return null;
    const dot = el('i', { class: 'qbo-dot', hidden: !Q.unread, 'aria-hidden': 'true' });
    const timeTag = el('span', { class: 'qbo-cd tnum', hidden: true });
    const orb = el('button', {
      id: 'qbox-orb',
      class: 'qbox-orb',
      type: 'button',
      'aria-label': '打开提问箱（快捷键 E）',
    },
    el('span', { class: 'qbo-body', html: EGG_SVG }),
    el('span', { class: 'qbo-label' }, el('span', { text: '提问箱' }), el('kbd', { class: 'qbo-key', text: 'E' })),
    timeTag,
    dot);

    // 恢复上次拖拽位置（限制在视口安全边界内）
    const saved = _.get('qboxOrbPos', null);
    function clampOrbPos(x, y) {
      const vw = root.innerWidth || 1280, vh = root.innerHeight || 720;
      const w = orb.offsetWidth, h = orb.offsetHeight;
      return {
        x: Math.max(12, Math.min(vw - w - 14, x)),
        y: Math.max(64, Math.min(vh - h - 18, y)),
      };
    }
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
      requestAnimationFrame(() => {
        const p = clampOrbPos(saved.x, saved.y);
        Object.assign(orb.style, { left: p.x + 'px', top: p.y + 'px', right: 'auto', bottom: 'auto' });
      });
    }

    // 桌面端可丝滑拖拽，轻点不拖动则开关提问箱
    let drag = null;
    orb.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      const r = orb.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, lx: e.clientX, moved: false };
      try { orb.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    orb.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        orb.classList.add('is-dragging');
      }
      if (!drag.moved) return;
      const p = clampOrbPos(drag.ox + dx, drag.oy + dy);
      orb.style.setProperty('--tilt', Math.max(-24, Math.min(24, (e.clientX - drag.lx) * 2.2)) + 'deg');
      drag.lx = e.clientX;
      Object.assign(orb.style, { left: p.x + 'px', top: p.y + 'px', right: 'auto', bottom: 'auto' });
    });
    const finishDrag = (e) => {
      if (!drag || (e && e.pointerId != null && e.pointerId !== drag.id)) return;
      const wasMoved = drag.moved;
      drag = null;
      orb.classList.remove('is-dragging');
      orb.style.removeProperty('--tilt');
      if (wasMoved) {
        const r = orb.getBoundingClientRect();
        _.set('qboxOrbPos', { x: Math.round(r.left), y: Math.round(r.top) });
        orb.dataset.justDragged = '1';
        orb.classList.add('is-landed');
        setTimeout(() => orb.classList.remove('is-landed'), 620);
        setTimeout(() => { delete orb.dataset.justDragged; }, 80);
      }
    };
    orb.addEventListener('pointerup', finishDrag);
    orb.addEventListener('pointercancel', finishDrag);
    orb.addEventListener('click', (e) => {
      if (orb.dataset.justDragged === '1') { e.preventDefault(); e.stopPropagation(); return; }
      if (qb.isOpen()) qb.close(); else qb.open();
    });
    doc.addEventListener('pointermove', (e) => {
      const r = orb.getBoundingClientRect();
      const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 3, d = Math.max(60, Math.hypot(dx, dy));
      orb.style.setProperty('--ex', (dx / d * 1.9).toFixed(2) + 'px');
      orb.style.setProperty('--ey', (dy / d * 1.5).toFixed(2) + 'px');
    }, { passive: true });
    root.addEventListener('resize', () => {
      if (orb.style.left) {
        const r = orb.getBoundingClientRect();
        const p = clampOrbPos(r.left, r.top);
        Object.assign(orb.style, { left: p.x + 'px', top: p.y + 'px' });
      }
      placeQbox();
    });

    doc.body.append(orb);
    Q.orb = orb;
    // 默认停在直播信息栏右端。信息栏不在屏内时靠窗边，给她的手和字幕留位置。
    const player = doc.getElementById('player');
    const infoBar = doc.getElementById('info-bar');
    const dockOrb = () => {
      if (_.get('qboxOrbPos', null) || orb.classList.contains('is-dragging')) return;
      const r = player.getBoundingClientRect(), bar = infoBar.getBoundingClientRect();
      const inBar = bar.width && bar.top > 62 && bar.bottom < root.innerHeight - 8;
      const top = inBar ? bar.top + Math.max(1, (bar.height - orb.offsetHeight) / 2) : r.top + r.height * .64 - orb.offsetHeight;
      const left = inBar ? bar.right - orb.offsetWidth - 10 : r.left + r.width * .035;
      const shown = r.width && !player.closest('#mini-dock') && top > 64 && top + orb.offsetHeight < root.innerHeight - 8;
      Object.assign(orb.style, shown
        ? { left: Math.round(left) + 'px', top: Math.round(top) + 'px', right: 'auto', bottom: 'auto' }
        : { left: '', top: '', right: '', bottom: '' });
      placeQbox();
    };
    const dockObserver = new ResizeObserver(dockOrb);
    dockObserver.observe(player);
    dockObserver.observe(infoBar);
    root.addEventListener('scroll', dockOrb, { passive: true });
    root.addEventListener('resize', dockOrb);
    root.addEventListener('hashchange', () => requestAnimationFrame(dockOrb));
    dockOrb();
    Q.orbDot = dot;
    Q.orbTime = timeTag;
    syncQboxVisualState();
    return orb;
  }

  // 面板贴着蛋：蛋在下半屏就往上开，在上半屏就往下开；左右也朝屏幕里侧展开
  function placeQbox() {
    if (!Q.dlg || root.innerWidth <= 760) return;
    const r = Q.orb.getBoundingClientRect(), vw = root.innerWidth, vh = root.innerHeight;
    const w = 380, up = r.top + r.height / 2 > vh / 2, right = r.left + w > vw - 12;
    const h = Math.min(560, up ? r.top - 46 : vh - r.bottom - 24);
    const chat = doc.querySelector('.chat-col').getBoundingClientRect().left;
    const edge = chat > r.right ? chat - 8 : vw - 12;     // 别压住公屏
    const x = Math.max(12, Math.min(edge - w, right ? r.right - w : r.left));
    Object.assign(Q.dlg.style, { left: x + 'px', top: (up ? r.top - 34 - h : r.bottom + 12) + 'px', width: w + 'px', height: h + 'px',
      transformOrigin: `${r.left + r.width / 2 - x}px ${up ? '100%' : '0'}` });
  }

  function rejectionSecLeft() {
    return Math.max(0, Math.ceil((Q.rejectUntil - Date.now()) / 1000));
  }

  function syncQboxVisualState() {
    const left = rejectionSecLeft();
    const rejected = left > 0;
    if (Q.orb) {
      Q.orb.classList.toggle('is-locked', !!Q.locked);
      Q.orb.classList.toggle('is-rejected', rejected);
      Q.orb.classList.toggle('is-unread', Q.unread);
      Q.orb.classList.toggle('is-open', !!Q.modal);
      if (Q.orbDot) Q.orbDot.hidden = !Q.unread;
      if (Q.orbTime) {
        Q.orbTime.hidden = !rejected;
        if (rejected) Q.orbTime.textContent = left + 's';
      }
    }
    if (ui.mobileTabs && ui.mobileTabs.setDot) ui.mobileTabs.setDot('qbox', Q.unread);

    if (Q.dlg && Q.dlg.isConnected) {
      Q.dlg.classList.toggle('is-rejected', rejected);
      if (Q.quotaBadge) {
        Q.quotaBadge.hidden = !Q.unlockQuota;
        Q.quotaBadge.textContent = `还能问 ${Q.unlockQuota} 次`;
      }
      if (Q.rejectBanner) {
        Q.rejectBanner.hidden = !rejected;
        if (rejected) {
          Q.rejectBanner.innerHTML = icon('shield') + `<span>${esc(Q.rejectReason || '暂时无法提交')}</span><b class="tnum">${left}s</b>`;
        }
      }
      if (Q.area) Q.area.disabled = rejected;
      if (Q.submitBtn) Q.submitBtn.disabled = Q.pending || rejected || !Q.area || !Q.area.value.trim();
    }
  }

  qb.open = function () {
    if (Q.modal || WW.games?.running || WW.director.gameOn) return;
    // 额度用完以后再来碰提问箱：不开箱，回直播间陪她玩一局（qbox.js invite）
    if (!Q.pending && qb.isLocked()) { WW.qbox.invite(); return; }
    qb.setUnread(false);
    const dlg = el('div', { class: 'dlg-qbox', 'aria-labelledby': 'qb-h' });
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => qb.close());

    const quotaBadge = el('span', { class: 'qb-quota-chip tnum', hidden: Q.unlockQuota <= 0, text: `还能问 ${Q.unlockQuota} 次` });
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'qb-h', text: t('qboxTitle') }), quotaBadge, xBtn));

    const rejectBanner = el('div', { class: 'qb-reject-banner', hidden: true, role: 'alert' });
    const area = el('textarea', { placeholder: t('qboxPh'), 'aria-label': t('qboxPh'), maxlength: MAXQ });
    area.value = Q.draft;
    // 看完刚贴出来的那条，框里浮出一句灰字。Tab 或触屏上的「收下」才填进去
    const grayText = el('span', { class: 'cg-rest' });
    const take = el('button', { class: 'cg-take', type: 'button', tabindex: '-1', text: '收下' });
    const gray = el('div', { class: 'ci-ghost-mirror', hidden: true }, grayText, take);
    const offer = () => {
      const line = area.value || Q.pending ? '' : WW.director.st.qbox.gray || ui.chat.boxGhost() || '';
      grayText.textContent = line; gray.hidden = !line;
      area.placeholder = line ? '' : t('qboxPh');
    };
    const accept = () => { qb.setDraft(grayText.textContent); area.focus(); };
    take.addEventListener('click', accept);
    qb.refreshGhost=offer;
    setTimeout(offer, 1800);
    const cc = el('span', { class: 'cc tnum', text: [...Q.draft].length + '/' + MAXQ });
    const hint = el('div', { class: 'qb-hint', role: 'alert' });
    const submit = el('button', { class: 'btn btn-primary', type: 'button', text: t('qboxSubmit'), disabled: Q.draft.trim() ? null : true });
    const queue = el('span', { class: 'qb-queue' });

    let composing = false;
    const sync = () => {
      if (!composing && [...area.value].length > MAXQ) area.value = [...area.value].slice(0, MAXQ).join('');
      Q.draft = area.value;
      cc.textContent = [...area.value].length + '/' + MAXQ;
      submit.disabled = Q.pending || rejectionSecLeft() > 0 || !area.value.trim();
      hint.textContent = '';
    };
    area.addEventListener('compositionstart', () => { composing = true; });
    area.addEventListener('compositionend', () => { composing = false; sync(); emit('qbox:draft', { value: area.value }); });
    area.addEventListener('input', () => { sync(); offer(); if (!composing) emit('qbox:draft', { value: area.value }); });
    area.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && !gray.hidden) { e.preventDefault(); accept(); } });
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit.click(); } });
    submit.addEventListener('click', () => {
      if (rejectionSecLeft() > 0) return;
      const text = area.value.trim();
      if (!text) return;
      // 刚问完最后一次、箱子还开着时又提交：问题留在草稿里，先去陪她玩
      if (qb.isLocked()) { WW.qbox.invite(); return; }
      hint.textContent = '';
      emit('qbox:submit', { text });
      if (hint.textContent) return;
      area.value = ''; Q.draft = ''; sync();
      Q.sent = text;
      renderHistory();
      syncQboxVisualState();
      emit('qbox:draft', { value: '' });
    });

    const write = el('div', { class: 'qb-write' },
      rejectBanner,
      el('div', { class: 'lead' }, el('span', { class: 'qb-ic', html: icon('mail') }), el('p', { html: `<b class="qb-entry">${esc(t('qboxEntry'))}</b>` })),
      el('div', { class: 'qb-area' }, area, gray, el('span', { class: 'anon', html: icon('user') + esc(t('qboxAnon')) }), cc),
      el('p', { class: 'qb-note', text: t('qboxNote') }),
      hint,
      el('div', { class: 'qb-actions' }, submit, queue));
    const histBox = el('div', { class: 'qb-hist' });
    dlg.append(el('div', { class: 'qb-body' }, write, histBox));
    Object.assign(Q, { dlg, area, hint, queueEl: queue, histBox, submitBtn: submit, rejectBanner, quotaBadge });
    renderQueue();
    renderHistory();
    Q.modal = _.modal.open('qbox', dlg, {
      backdropClose: true,
      focus: area,
      onClose: () => {
        Q.picker?.close();
        Q.modal = null;
        Q.dlg = null;
        syncQboxVisualState();
        qb.refreshGhost=null;
        emit('qbox:close', { draft: Q.draft });
      },
    });
    placeQbox();
    syncQboxVisualState();
    emit('qbox:open');
  };

  qb.close = () => { if (Q.modal) _.modal.close(Q.modal, 'button'); };
  qb.isOpen = () => !!Q.modal;
  qb.setQueue = (n) => { Q.queue = n; renderQueue(); };
  qb.hint = (text) => { if (Q.hint) Q.hint.textContent = (text || ''); if (text && Q.sent) { Q.sent = null; renderHistory(); } };
  qb.draft = () => Q.draft;
  qb.restoreDraft = (text) => { if (!Q.draft) qb.setDraft(text); };
  qb.setDraft = (s) => { Q.draft = String(s || ''); if (Q.area) { Q.area.value = Q.draft; Q.area.dispatchEvent(new Event('input')); } };
  // posted：这条不是玩家今晚问的，是早就贴在箱子里的，或者别人投的
  qb.setHistory = (list) => { Q.history = (list || []).map((it) => ({ ...it, posted: true })); renderHistory(); };
  qb.setUnread = function (on) {
    Q.unread = !!on;
    ensureOrb();
    syncQboxVisualState();
    emit('qbox:unread', { unread: Q.unread });
    return Q.unread;
  };
  // 她被送走了，提问箱也跟着没了
  qb.retire = () => { ensureOrb(); Q.orb.style.display = 'none'; };
  qb.unread = () => !!Q.unread;
  qb.history = () => WW.qbox.history().slice().reverse().concat(Q.history || []);
  qb.refreshHistory = renderHistory;
  qb.pending = () => Q.pending;
  qb.setPending = (pending) => {
    Q.pending = pending;
    syncQboxVisualState();
  };
  qb.setLocked = function (on, opts = {}) {
    Q.locked = !!on;
    Q.unlockQuota = Q.locked ? 0 : opts.quota ?? 0;
    ensureOrb();
    syncQboxVisualState();
    emit('qbox:lockState', { locked: Q.locked });
    return Q.locked;
  };
  qb.isLocked = () => Q.locked || WW.director.st.qbox.closed;
  qb.triggerRejection = function (sec = 12, reason = '') {
    const dur = Math.max(2, Math.min(90, Math.round(+sec || 12)));
    Q.rejectUntil = Date.now() + dur * 1000;
    Q.rejectReason = (reason || '暂时无法提交');
    clearInterval(Q.rejectTimer);
    ensureOrb();
    syncQboxVisualState();
    try { WW.audio?.glitch?.('tear', 240, { gain: -14 }); } catch (e) { /* ignore */ }
    Q.rejectTimer = setInterval(() => {
      if (rejectionSecLeft() <= 0) {
        clearInterval(Q.rejectTimer);
        Q.rejectTimer = 0;
        Q.rejectUntil = 0;
      }
      syncQboxVisualState();
    }, 250);
    emit('qbox:rejected', { sec: dur, reason: Q.rejectReason });
    return dur;
  };
  qb.rejectionLeft = rejectionSecLeft;

  function renderQueue() { if (Q.queueEl) { const on = Q.queue != null && Q.queue > 0; Q.queueEl.textContent = on ? t('qboxQueue', { n: Q.queue }) : ''; Q.queueEl.hidden = !on; } }
  function renderHistory() {
    const h = Q.histBox; if (!h) return;
    const list = qb.history();
    const answer = WW.traces.data().answer;
    if (answer) list.unshift({ ...answer, posted: true });
    h.innerHTML = '';
    h.append(el('h3', { html: `${esc(t('qboxHistory'))}<small class="tnum">${list.length || ''}</small>` }));
    h.scrollTop = 0;
    // 刚投的那条先占着最上面，她的回答就落在这一格
    if (Q.pending) Q.sent = WW.director.st.qbox.waiting || WW.director.st.qbox.writing?.q || Q.sent;
    else if (WW.qbox.history().at(-1)?.q === Q.sent) Q.sent = null;
    if (Q.sent) h.append(el('div', { class: 'qa' },
      el('div', { class: 'q' }, el('i', { text: t('qboxAnon') }), el('span', { text: Q.sent })),
      el('div', { class: 'qb-sent', html: icon('check') + esc(t('qboxSent')) })));
    if (!list.length && !Q.sent) { h.append(el('p', { class: 'empty', text: t('qboxHistoryEmpty') })); return; }
    for (const it of list) {
      const q = (it.q || it.question || ''), a = (it.a || it.answer || '');
      const d = _.dateOf(it);
      const row = el('div', { class: 'qa' },
        el('div', { class: 'q' }, el('i', { text: t('qboxAnon') }), el('span', { text: q })),
        el('div', { class: 'a' }, el('i', { text: t('qboxA') }), el('span', { text: a })));
      const fwd = el('button', { class: 'icon-btn qa-fwd', type: 'button', 'aria-label': t('qboxForward'), title: t('qboxForward'), 'aria-haspopup': 'menu', html: icon('share') });
      fwd.addEventListener('click', () => pickForward(fwd, { q, a, posted: it.posted }));
      row.append(el('div', { class: 'qa-foot' }, d && el('time', { text: _.dateLabel(d) }), fwd));
      h.append(row);
    }
  }

  // 转发给谁：能私聊的人都在，聊过的排前面。贴着图标弹出，列表一滚就收
  function pickForward(btn, item) {
    const same = Q.picker?.btn === btn;
    Q.picker?.close();
    if (same) return;
    const menu = el('div', { class: 'menu qa-to', role: 'menu', 'aria-label': t('qboxForward') });
    for (const c of ui.dm.contacts()) {
      const b = el('button', { class: 'menu-item is-' + c.status, type: 'button', role: 'menuitem', 'data-who': c.name, disabled: !c.open },
        el('img', { src: _.avatarUrl(null, c.name), alt: '' }), el('span', { text: c.name }), c.label && el('small', { text: c.label }));
      b.addEventListener('click', () => {
        close();
        if (!ui.dm.forwardQbox(c.name, item)) return;
        qb.close();
        ui.go('/');
        ui.dm.openThread(c.name);
        ui.mobileTabs.set('dm');
      });
      menu.append(b);
    }
    Q.dlg.append(menu);
    const box = Q.dlg.getBoundingClientRect(), r = btn.getBoundingClientRect(), h = menu.offsetHeight;
    const top = r.bottom + h + 10 < box.bottom ? r.bottom + 4 : Math.max(box.top + 8, Math.min(r.top - h - 4, box.bottom - h - 8));
    Object.assign(menu.style, { top: top - box.top + 'px', right: box.right - r.right + 'px' });
    const scrolled = () => Q.histBox.scrollTop + Q.histBox.parentElement.scrollTop, from = scrolled();
    const moved = () => { if (Math.abs(scrolled() - from) > 24) close(); };
    Q.dlg.addEventListener('scroll', moved, true);
    const close = _.popover(menu, btn, () => { Q.dlg.removeEventListener('scroll', moved, true); menu.remove(); Q.picker = null; });
    Q.picker = { btn, close };
    menu.querySelector('.menu-item:not([disabled])').focus({ preventScroll: true });
  }

  // 键盘 E 快捷键开关提问箱（在输入框、标题启动页、结局屏或小游戏锁定中不误触）
  doc.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key !== 'e' && e.key !== 'E') return;
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
    if (ui.launcher && ui.launcher.isOpen && ui.launcher.isOpen()) return;
    if (ui.endings && ui.endings.isOpen && ui.endings.isOpen()) return;
    if (_.gameBusy && _.gameBusy()) return;
    if (WW.director.st.outside || doc.documentElement.classList.contains('is-tablemate-clear')) return;   // 人在直播间外面，或者坐在她旁边
    const topModal = _.modal && _.modal.top && _.modal.top();
    if (topModal && topModal.kind !== 'qbox') return;
    e.preventDefault();
    if (qb.isOpen()) qb.close(); else qb.open();
  });

  _.on('qbox:lock', (p) => { qb.setLocked(!p || p.locked !== false, p || {}); });
  _.on('qbox:reject', (p) => { qb.triggerRejection((p && p.sec) || 12, p && p.reason); });
  _.on('story:stage', ({ stage }) => {
    const box = WW.director.st.qbox;
    const quota = box.quota || 0;
    qb.setLocked(box.closed || (stage === 4 && !quota), { quota });
  });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ensureOrb, { once: true });
  else ensureOrb();

  // ================================================================ 看大图（弹幕与私聊截图共用灯箱）
  let lbId = null, lbImg = null;
  ui.lightbox = {
    open({ src, caption, user, time, id } = {}) {
      if (!src) return;
      _.modal.close('photo');
      lbId = id || null;
      const dlg = el('div', { class: 'dlg-photo', 'aria-label': (caption || t('photoOpen')) });
      const x = el('button', { class: 'icon-btn ph-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
      const img = el('img', { class: 'ph-img', src, alt: (caption || '') });
      const cap = el('div', { class: 'ph-cap' });
      if (user) cap.append(el('b', { text: user }));
      if (caption) cap.append(el('span', { text: caption }));
      if (time) cap.append(el('time', { text: _.timeLabel(time) }));
      dlg.append(img, cap, x);
      lbImg = img;
      const wide = root.innerWidth >= 760;
      const m = _.modal.open('photo', dlg, { gap: false, full: wide, backdropClose: true, focus: x, payload: { src, id: id || null }, onClose: () => { lbId = null; lbImg = null; } });
      x.addEventListener('click', () => _.modal.close(m, 'button'));
      dlg.addEventListener('click', (e) => { if (e.target === dlg) _.modal.close(m, 'backdrop'); });
      emit('chat:photo', { src, user: (user || ''), caption: (caption || '') });
      return m;
    },
    close() { _.modal.close('photo'); },
    current: () => lbId,
    swap(src) { if (lbImg && src) lbImg.src = src; },
  };
})(window);
