// 回放播放器、匿名提问箱、暗房对焦与大图灯箱。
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
    const sub = [vod.day === 0 ? '试播归档' : (d ? _.dateLabel(d) : ''), durLabel, vod.plays != null ? t('vodPlays', { n: _.fmtCount(vod.plays) }) : ''].filter(Boolean).join(' · ');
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
    infoBox.append(el('section', null, el('h3', { text: t('vodDesc') }), el('p', { class: 'vod-desc', text: (vod.desc || t('vodNoDesc')) })));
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
        const pill = el('button', { type: 'button', class: 'vod-dm-pill', text: '私信', 'data-dm-user': uName });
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
    // 弹幕回放 + E19 历史回放常驻观众私信入口（d0412 橘子汽水 / d0655 阿柚 / d0868 小林）
    const list = el('div', { class: 'chat-list', role: 'log' });
    const offNote = el('div', { class: 'off-note', hidden: true, text: t('vodChatOff') });
    const waitNote = el('div', { class: 'chat-empty', text: t('vodChatWait') });
    const focalDead = WW.vod && WW.vod.focalDeadAccountForVod ? WW.vod.focalDeadAccountForVod(vod.id) : null;
    let focalStrip = null;
    if (focalDead) {
      const dmBtn = el('button', { type: 'button', class: 'vod-dm-pill', 'data-vod-dead-dm': focalDead, text: '发私信' });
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
    let drag = false;
    scrub.addEventListener('pointerdown', (e) => { drag = true; scrub.setPointerCapture(e.pointerId); scrub.classList.add('is-drag'); vp.seek(posT(e), false); });
    scrub.addEventListener('pointermove', (e) => {
      const tt = posT(e);
      if (drag) vp.seek(tt, false);
      const r = scrub.getBoundingClientRect();
      tip.hidden = false;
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
    scrub.addEventListener('pointerup', (e) => { if (drag) { drag = false; scrub.classList.remove('is-drag'); vp.seek(posT(e), true); } });
    scrub.addEventListener('pointerleave', () => { if (!drag) tip.hidden = true; });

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
      if (st.t >= st.dur) { setPlaying(false, true); st.atEnd = true; }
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
    if (user !== false) emit(on ? 'vod:play' : 'vod:pause', { id: st.id, t: st.t, rate: st.rate });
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

  let F = null;
  vp.fail = function (vod, o = {}) {
    if (!vod) return null;
    if (V) vp.close('switch');
    if (F) _.modal.close(F.modal, 'switch');
    const dlg = el('div', { class: 'dlg-vod is-fail', 'aria-labelledby': 'vod-h' });
    const d = ui.vods ? ui.vods.dateOf(vod) : null;
    const sub = [d ? _.dateLabel(d) : '', vod.plays != null ? t('vodPlays', { n: _.fmtCount(vod.plays) }) : ''].filter(Boolean).join(' · ');
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'vod-h', text: (vod.title || '') }), el('span', { class: 'sub', text: sub }), xBtn));
    const spin = el('div', { class: 'vf-spin', role: 'status' }, el('i'), el('span', { text: t('vodLoading') }));
    const retry = el('button', { class: 'btn vf-retry', type: 'button', text: t('vodRetry') });
    const msg = el('div', { class: 'vf-msg', hidden: true }, el('p', { text: (o.text || t('vodFail')) }), retry);
    const video = el('div', { class: 'vod-video vod-failbox' }, spin, msg);
    const ctl = el('div', { class: 'vod-ctl is-dead', 'aria-hidden': 'true' },
      el('span', { class: 'icon-btn', html: icon('play') }), el('span', { class: 'vod-time', text: '0:00 / --:--' }),
      el('div', { class: 'scrub' }, el('div', { class: 'tr' })));
    const info = el('div', { class: 'vod-info' }, el('section', null, el('h3', { text: t('vodDesc') }), el('p', { class: 'vod-desc', text: (vod.desc || t('vodNoDesc')) })));
    const wait = el('div', { class: 'chat-empty', text: t('vodChatWait') });
    const chatCol = el('div', { class: 'vod-chat' }, el('h3', { html: icon('chat') + esc(t('vodReplay')) }), el('div', { class: 'chat-body' }, el('div', { class: 'chat-list' }), wait));
    dlg.append(el('div', { class: 'vod-body' }, el('div', { class: 'vod-left' }, video, ctl, info), chatCol));
    const f = { vod, tries: 0, t: 0 };
    F = f;
    const load = (ms) => {
      spin.hidden = false; msg.hidden = true;
      clearTimeout(f.t);
      f.t = setTimeout(() => {
        if (F !== f) return;
        spin.hidden = true; msg.hidden = false; wait.textContent = t('vodChatFail');
        emit('vod:fail', { id: vod.id, tries: f.tries });
      }, ms);
    };
    retry.addEventListener('click', () => { f.tries++; load(1600 + Math.random() * 900); });
    f.modal = _.modal.open('vod', dlg, { gap: true, backdropClose: true, focus: xBtn, payload: { id: vod.id, fail: true }, onClose: () => { clearTimeout(f.t); if (F === f) F = null; emit('vod:close', { id: vod.id, t: 0, reason: 'fail' }); } });
    xBtn.addEventListener('click', () => _.modal.close(f.modal, 'button'));
    emit('vod:open', { id: vod.id, vod: Object.assign({}, vod), fail: true });
    load(2200 + Math.random() * 1200);
    return { close: () => _.modal.close(f.modal, 'api') };
  };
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
    if (user && st.atEnd && st.t < st.dur - 0.2) setPlaying(true, true);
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

  // ================================================================ 提问箱（居中双栏弹窗 + 桌面可拖拽 #qbox-orb + E 快捷键）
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
  const MAXQ = 100;

  function ensureNavDot() {
    const navA = doc.querySelector('.nav a[data-nav="qbox"]');
    if (navA && !navA.querySelector('.nav-dot')) {
      navA.append(el('i', { class: 'nav-dot', hidden: true, 'aria-hidden': 'true' }));
    }
    const secBtn = doc.getElementById('qbox-entry-btn');
    if (secBtn && !secBtn.querySelector('.qbox-sec-dot')) {
      secBtn.append(el('i', { class: 'qbox-sec-dot', hidden: true, 'aria-hidden': 'true' }));
    }
  }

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
      title: '匿名提问箱（按 E 打开 / 可拖动位置）',
    },
    el('span', { class: 'qbo-ic', html: icon('mail') }),
    el('span', { class: 'qbo-label', text: '提问箱' }),
    el('kbd', { class: 'qbo-key', text: 'E' }),
    timeTag,
    dot);

    // 恢复上次拖拽位置（限制在视口安全边界内）
    const saved = _.get('qboxOrbPos', null);
    function clampOrbPos(x, y) {
      const vw = root.innerWidth || 1280, vh = root.innerHeight || 720;
      const w = orb.offsetWidth || 116, h = orb.offsetHeight || 44;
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
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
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
      Object.assign(orb.style, { left: p.x + 'px', top: p.y + 'px', right: 'auto', bottom: 'auto' });
    });
    const finishDrag = (e) => {
      if (!drag || (e && e.pointerId != null && e.pointerId !== drag.id)) return;
      const wasMoved = drag.moved;
      drag = null;
      orb.classList.remove('is-dragging');
      if (wasMoved) {
        const r = orb.getBoundingClientRect();
        _.set('qboxOrbPos', { x: Math.round(r.left), y: Math.round(r.top) });
        orb.dataset.justDragged = '1';
        setTimeout(() => { delete orb.dataset.justDragged; }, 80);
      }
    };
    orb.addEventListener('pointerup', finishDrag);
    orb.addEventListener('pointercancel', finishDrag);
    orb.addEventListener('click', (e) => {
      if (orb.dataset.justDragged === '1') { e.preventDefault(); e.stopPropagation(); return; }
      if (qb.isOpen()) qb.close(); else qb.open();
    });
    root.addEventListener('resize', () => {
      if (!orb.style.left) return;
      const r = orb.getBoundingClientRect();
      const p = clampOrbPos(r.left, r.top);
      Object.assign(orb.style, { left: p.x + 'px', top: p.y + 'px' });
    });

    doc.body.append(orb);
    Q.orb = orb;
    Q.orbDot = dot;
    Q.orbTime = timeTag;
    syncQboxVisualState();
    return orb;
  }

  function rejectionSecLeft() {
    return Math.max(0, Math.ceil((Q.rejectUntil - Date.now()) / 1000));
  }

  function syncQboxVisualState() {
    ensureNavDot();
    const left = rejectionSecLeft();
    const rejected = left > 0;
    if (Q.orb) {
      Q.orb.classList.toggle('is-locked', !!Q.locked);
      Q.orb.classList.toggle('is-rejected', rejected);
      const icEl = Q.orb.querySelector('.qbo-ic');
      if (icEl) icEl.innerHTML = icon(Q.locked ? 'lock' : 'mail');
      if (Q.orbDot) Q.orbDot.hidden = !Q.unread;
      if (Q.orbTime) {
        Q.orbTime.hidden = !rejected;
        if (rejected) Q.orbTime.textContent = left + 's';
      }
    }
    const navDot = doc.querySelector('.nav a[data-nav="qbox"] .nav-dot');
    if (navDot) navDot.hidden = !Q.unread;
    const secDot = doc.querySelector('#qbox-entry-btn .qbox-sec-dot');
    if (secDot) secDot.hidden = !Q.unread;
    if (ui.mobileTabs && ui.mobileTabs.setDot) ui.mobileTabs.setDot('qbox', Q.unread);

    if (Q.dlg && Q.dlg.isConnected) {
      Q.dlg.classList.toggle('is-rejected', rejected);
      Q.dlg.classList.toggle('is-darkroom-locked', !!Q.locked);
      if (Q.gateBox) Q.gateBox.hidden = !Q.locked || Q.pending;
      if (Q.rejectBanner) {
        Q.rejectBanner.hidden = !rejected;
        if (rejected) {
          Q.rejectBanner.innerHTML = icon('shield') + `<span>${esc(Q.rejectReason || '暂时无法提交')}</span><b class="tnum">${left}s</b>`;
        }
      }
      if (Q.area) Q.area.disabled = rejected || Q.locked;
      if (Q.submitBtn) Q.submitBtn.disabled = Q.pending || rejected || Q.locked || !Q.area || !Q.area.value.trim();
    }
  }

  // 构建第四幕暗房显影对焦小游戏门禁（校准焦距误差 <= 4 即可显影解锁 1 次提问权限）
  function buildDarkroomGate(challenge = false) {
    const target = 24 + Math.floor(Math.random() * 54); // 24..77
    const startVal = target > 50 ? 12 : 88;
    const gate = el('div', { class: 'qb-darkroom-gate', hidden: !challenge && !Q.locked });
    const head = el('div', { class: 'qbd-head' },
      el('span', { class: 'qbd-tag', html: icon('lock') + '<span>暗房显影</span>' }),
      el('span', { class: 'qbd-quota tnum', text: challenge ? '校准后解锁提问箱' : '校准后解锁 1 次提问' }));
    const stage = el('div', { class: 'qbd-lens' });
    const ghostA = el('div', { class: 'qbd-frame is-a' }, el('span', { text: '提问箱 · 显影底片' }));
    const ghostB = el('div', { class: 'qbd-frame is-b' }, el('span', { text: '提问箱 · 显影底片' }));
    const cross = el('div', { class: 'qbd-cross' });
    const readout = el('span', { class: 'qbd-readout tnum', text: '失焦偏移 --' });
    stage.append(ghostA, ghostB, cross, readout);

    const slider = el('input', {
      type: 'range',
      class: 'qbd-slider',
      min: '0',
      max: '100',
      step: '1',
      value: String(startVal),
      'aria-label': '调节暗房显影焦距',
    });
    const unlockBtn = el('button', {
      type: 'button',
      class: 'btn btn-primary qbd-btn',
      disabled: true,
      html: icon('unlock') + '<span>定影</span>',
    });

    function updateFocus() {
      const v = +slider.value;
      const diff = v - target;
      const abs = Math.abs(diff);
      const blurPx = (abs * 0.14).toFixed(2);
      ghostA.style.transform = `translateX(${(diff * 0.65).toFixed(1)}px)`;
      ghostB.style.transform = `translateX(${(-diff * 0.65).toFixed(1)}px)`;
      ghostA.style.filter = `blur(${blurPx}px)`;
      ghostB.style.filter = `blur(${blurPx}px)`;
      const aligned = abs <= 4;
      stage.classList.toggle('is-aligned', aligned);
      readout.textContent = aligned ? '焦平面已合焦 · 可定影' : `失焦偏移 ${abs}mm`;
      unlockBtn.disabled = !aligned;
    }
    slider.addEventListener('input', updateFocus);
    unlockBtn.addEventListener('click', async () => {
      if (!stage.classList.contains('is-aligned')) return;
      if (challenge) {
        unlockBtn.disabled = slider.disabled = true;
        if (await WW.qbox.reopen()) {
          if (Q.autoRelock) qb.setLocked(false, { autoRelock: true, quota: 1 });
          _.modal.close('darkroom');
          qb.open();
        }
        return;
      }
      Q.locked = false;
      Q.unlockQuota = 1;
      Q.quotaBadge.hidden = false;
      Q.quotaBadge.textContent = '已显影许可 ×1';
      syncQboxVisualState();
      if (Q.area) { try { Q.area.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      emit('qbox:unlocked', { quota: Q.unlockQuota });
    });
    updateFocus();
    gate.append(head, stage, el('p', { class: 'qbd-tip', text: '拖动滑块，让两张底片重合。' }), el('div', { class: 'qbd-controls' }, slider, unlockBtn));
    return gate;
  }

  qb.open = function () {
    if (Q.modal || _.modal.isOpen('darkroom')) return;
    if (WW.director.st.qbox.closed) return qb.challenge();
    qb.setUnread(false);
    const dlg = el('div', { class: 'dlg-qbox', 'aria-labelledby': 'qb-h' });
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => qb.close());

    const quotaBadge = el('span', { class: 'qb-quota-chip tnum', hidden: Q.unlockQuota <= 0, text: `已显影许可 ×${Q.unlockQuota}` });
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'qb-h', text: t('qboxTitle') }), quotaBadge, xBtn));

    const rejectBanner = el('div', { class: 'qb-reject-banner', hidden: true, role: 'alert' });
    const area = el('textarea', { placeholder: t('qboxPh'), 'aria-label': t('qboxPh'), maxlength: '200' });
    area.value = Q.draft;
    const cc = el('span', { class: 'cc tnum', text: [...Q.draft].length + '/' + MAXQ });
    const hint = el('div', { class: 'qb-hint', role: 'alert' });
    const submit = el('button', { class: 'btn btn-primary', type: 'button', text: t('qboxSubmit'), disabled: Q.draft.trim() ? null : true });
    const queue = el('span', { class: 'qb-queue' });
    const sent = el('div', { class: 'qb-sent', hidden: true });
    const gateBox = buildDarkroomGate();

    let composing = false;
    const sync = () => {
      if (!composing && [...area.value].length > MAXQ) area.value = [...area.value].slice(0, MAXQ).join('');
      Q.draft = area.value;
      cc.textContent = [...area.value].length + '/' + MAXQ;
      submit.disabled = Q.pending || rejectionSecLeft() > 0 || Q.locked || !area.value.trim();
      hint.textContent = '';
    };
    area.addEventListener('compositionstart', () => { composing = true; });
    area.addEventListener('compositionend', () => { composing = false; sync(); emit('qbox:draft', { value: area.value }); });
    area.addEventListener('input', () => { sync(); if (!composing) emit('qbox:draft', { value: area.value }); });
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit.click(); } });
    submit.addEventListener('click', () => {
      if (rejectionSecLeft() > 0 || Q.locked) return;
      const text = area.value.trim();
      if (!text) return;
      hint.textContent = '';
      emit('qbox:submit', { text });
      if (hint.textContent) return;
      if (Q.unlockQuota > 0) {
        Q.unlockQuota = Math.max(0, Q.unlockQuota - 1);
        quotaBadge.hidden = Q.unlockQuota <= 0;
        quotaBadge.textContent = `已显影许可 ×${Q.unlockQuota}`;
        if (Q.unlockQuota === 0 && Q.autoRelock) qb.setLocked(true, { autoRelock: true });
      }
      area.value = ''; Q.draft = ''; sync();
      sent.innerHTML = icon('check') + `<div><b>${esc(t('qboxSent'))}</b><span class="qb-q"></span></div>`;
      sent.querySelector('.qb-q').textContent = text;
      sent.hidden = false;
      syncQboxVisualState();
      emit('qbox:draft', { value: '' });
    });

    const write = el('div', { class: 'qb-write' },
      rejectBanner,
      el('div', { class: 'lead' }, el('span', { class: 'qb-ic', html: icon('mail') }), el('p', { html: `<b class="qb-entry">${esc(t('qboxEntry'))}</b>` })),
      gateBox,
      el('div', { class: 'qb-area' }, area, el('span', { class: 'anon', html: icon('user') + esc(t('qboxAnon')) }), cc),
      el('p', { class: 'qb-note', text: t('qboxNote') }),
      hint,
      el('div', { class: 'qb-actions' }, submit, queue),
      sent);
    const histBox = el('div', { class: 'qb-hist' });
    dlg.append(el('div', { class: 'qb-body' }, write, histBox));
    Object.assign(Q, { dlg, area, hint, queueEl: queue, histBox, sentEl: sent, submitBtn: submit, gateBox, rejectBanner, quotaBadge });
    renderQueue();
    renderHistory();
    syncQboxVisualState();
    // 严格居中双栏弹窗（不传 gap: true，绝不露出左侧探头缝）
    Q.modal = _.modal.open('qbox', dlg, {
      backdropClose: true,
      focus: Q.locked ? (gateBox.querySelector('.qbd-slider') || xBtn) : area,
      onClose: () => {
        Q.modal = null;
        Q.dlg = null;
        syncQboxVisualState();
        emit('qbox:close', { draft: Q.draft });
      },
    });
    emit('qbox:open');
  };

  qb.close = () => { if (Q.modal) _.modal.close(Q.modal, 'button'); };
  qb.isOpen = () => !!Q.modal;
  qb.setQueue = (n) => { Q.queue = n; renderQueue(); };
  qb.hint = (text) => { if (Q.hint) Q.hint.textContent = (text || ''); if (Q.sentEl && text) Q.sentEl.hidden = true; };
  qb.setDraft = (s) => { Q.draft = String(s || ''); if (Q.area) { Q.area.value = Q.draft; Q.area.dispatchEvent(new Event('input')); } };
  qb.setHistory = (list) => { Q.history = (list || []).map((it) => it); renderHistory(); };
  qb.setUnread = function (on) {
    Q.unread = !!on;
    ensureOrb();
    syncQboxVisualState();
    emit('qbox:unread', { unread: Q.unread });
    return Q.unread;
  };
  qb.unread = () => !!Q.unread;
  qb.challenge = function () {
    if (_.modal.isOpen('darkroom')) return;
    const gate = buildDarkroomGate(true);
    const close = el('button', { type: 'button', class: 'icon-btn x', 'aria-label': t('close'), html: icon('close') });
    close.addEventListener('click', () => _.modal.close('darkroom'));
    const dlg = el('div', { class: 'dlg-darkroom', 'aria-label': '暗房显影' }, close, gate);
    _.modal.open('darkroom', dlg, { backdropClose: true, focus: '.qbd-slider' });
  };
  qb.refreshHistory = renderHistory;
  qb.pending = () => Q.pending;
  qb.setPending = (pending) => {
    Q.pending = pending;
    syncQboxVisualState();
  };
  qb.setLocked = function (on, opts = {}) {
    Q.locked = !!on;
    Q.autoRelock = !!opts.autoRelock;
    if (!Q.autoRelock || Q.locked) Q.unlockQuota = 0;
    if (!Q.locked && opts.quota) Q.unlockQuota = +opts.quota || 1;
    if (Q.locked && Q.dlg && Q.dlg.isConnected && Q.gateBox) {
      const freshGate = buildDarkroomGate();
      Q.gateBox.replaceWith(freshGate);
      Q.gateBox = freshGate;
    }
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
    const list = WW.qbox.history().slice().reverse().concat(Q.history || []);
    h.innerHTML = '';
    h.append(el('h3', { html: `${esc(t('qboxHistory'))}<small class="tnum">${list.length || ''}</small>` }));
    if (!list.length) { h.append(el('p', { class: 'empty', text: t('qboxHistoryEmpty') })); return; }
    for (const it of list) {
      const q = (it.q || it.question || ''), a = (it.a || it.answer || '');
      const d = _.dateOf(it);
      const ominous = /隐藏的视频|868|一直都在|有的哦/.test(q + a);
      const row = el('div', { class: 'qa' + (ominous ? ' is-ominous' : '') },
        el('div', { class: 'q' }, el('i', { text: t('qboxAnon') }), el('span', { text: q })),
        el('div', { class: 'a' }, el('i', { text: t('qboxA') }), el('span', { text: a })));
      if (d) row.append(el('time', { text: _.dateLabel(d) }));
      if (it.at) {
        const targets = el('select', { class: 'qa-forward', 'aria-label': '转发这条问答到私聊' },
          el('option', { value: '', text: '转发到私聊' }));
        for (const thread of ui.dm.threads()) {
          if (thread.status === 'online' && WW.chat.regulars.includes(thread.name)) {
            targets.append(el('option', { value: thread.name, text: thread.name }));
          }
        }
        targets.addEventListener('change', () => {
          const who = targets.value;
          if (!who) return;
          ui.dm.forwardQbox(who, it);
          qb.close();
          ui.dm.openThread(who);
        });
        row.append(targets);
      }
      h.append(row);
    }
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
    const topModal = _.modal && _.modal.top && _.modal.top();
    if (topModal && topModal.kind !== 'qbox') return;
    e.preventDefault();
    if (qb.isOpen()) qb.close(); else qb.open();
  });

  _.on('qbox:lock', (p) => { qb.setLocked(!p || p.locked !== false, p || {}); });
  _.on('qbox:reject', (p) => { qb.triggerRejection((p && p.sec) || 12, p && p.reason); });
  _.on('story:stage', ({ stage }) => {
    qb.setLocked(stage === 4, { autoRelock: stage === 4 });
  });

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => { ensureOrb(); ensureNavDot(); }, { once: true });
  else { ensureOrb(); ensureNavDot(); }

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
