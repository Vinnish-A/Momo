// 回放播放器和提问箱。两个都是大弹窗：电脑上靠右、左边露出一大条直播画面，手机上留一条缝（WW.ui.modalGapRect()）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;
  const fmtDur = (s) => (WW.clock ? WW.clock.fmtDur(s) : String(Math.floor(s)));
  // 评论里的时间点 '12:40' / '1:02:13' → 秒
  const parseAt = (s) => String(s || '').split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0);

  // ================================================================ 回放播放器
  const vp = (ui.vodPlayer = {});
  let V = null; // 当前这一场的状态

  vp.open = function (vod) {
    if (!vod) return;
    if (V) vp.close('switch');
    const st = { vod, id: vod.id, t: 0, rate: 1, playing: true, dur: vod.durSec || 3600, chatOn: true, volume: 0.8, lastEmit: -1, previewT: null };
    V = st;
    const dlg = el('div', { class: 'dlg-vod', 'aria-labelledby': 'vod-h' });
    // 头
    const d = ui.vods ? ui.vods.dateOf(vod) : null;
    const sub = [d ? _.dateLabel(d) : '', vod.durSec ? fmtDur(vod.durSec) : '', vod.plays != null ? t('vodPlays', { n: _.fmtCount(vod.plays) }) : ''].filter(Boolean).join(' · ');
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => vp.close('button'));
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'vod-h', text: vod.title || '' }), el('span', { class: 'sub', text: sub }), xBtn));
    // 画面
    const stageHost = el('div', { id: 'vod-stage' });
    const bigPlay = el('button', { class: 'big-play vod-bigplay', type: 'button', hidden: true, 'aria-label': t('ctl.play'), html: icon('play') });
    bigPlay.addEventListener('click', () => setPlaying(true, true));
    const video = el('div', { class: 'vod-video' }, stageHost, bigPlay);
    // 缓冲：回放的画面（第二个舞台）还没好的时候停在 0 秒，盖着这一场的封面，中间一个小圈（平台看视频的样子）。
    // vod.js 舞台和切片音轨都到了以后 vp.buffer(false)，从 0 秒开始走；剧本的时间从那一刻算，一点不变。最多等 25 秒
    st.buffering = !!(WW.vod && WW.createStage && !vod.screen);
    if (st.buffering) {
      const poster = el('div', { class: 'vod-buffer', 'aria-hidden': 'true' }, el('i'));
      const pu = ui.vods && ui.vods.thumbUrl ? ui.vods.thumbUrl(vod) : vod.thumb;
      if (pu) poster.style.backgroundImage = `url("${pu}")`;
      video.insertBefore(poster, bigPlay);   // 暂停的大按钮、开声音的按钮都在它上面
      st.poster = poster;
      st.bufCap = setTimeout(() => { if (V === st) vp.buffer(false); }, 25000);
    }
    // 回放默认有声：点开的那下已经解锁过；浏览器还是拦了的话，画面上给一个「点击开启声音」
    try { if (WW.audio && !WW.audio.started && WW.audio.unlock) WW.audio.unlock(); } catch (e) { /* ignore */ }
    const vGate = el('button', { class: 'vod-gate', type: 'button', hidden: true, html: icon('volume') + `<span>${esc(t('soundChip'))}</span>` });
    vGate.addEventListener('click', (e) => { e.stopPropagation(); try { WW.audio && WW.audio.unlock && WW.audio.unlock(); } catch (err) { /* ignore */ } vGate.hidden = true; emit('player:sound', { on: true, from: 'vod' }); });
    video.append(vGate);
    setTimeout(() => { if (V === st && WW.audio && WW.audio.started === false) vGate.hidden = false; }, 450);
    const offReady = _.on('audio:ready', () => { vGate.hidden = true; });
    st.offReady = offReady;
    video.addEventListener('click', (e) => { if (e.target === video || e.target === stageHost || stageHost.contains(e.target)) setPlaying(!st.playing, true); });
    // 控制条
    const playBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('ctl.pause'), title: t('ctl.pause'), html: icon('pause') });
    playBtn.addEventListener('click', () => setPlaying(!st.playing, true));
    const timeEl = el('span', { class: 'vod-time' });
    const scrub = el('div', { class: 'scrub', role: 'slider', tabindex: '0', 'aria-label': vod.title || '', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(st.dur)) });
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
    // 简介和评论
    const infoBox = el('div', { class: 'vod-info' });
    infoBox.append(el('section', null, el('h3', { text: t('vodDesc') }), el('p', { class: 'vod-desc', text: vod.desc || t('vodNoDesc') })));
    const cm = el('ul', { class: 'vod-cmts' });
    for (const c of vod.comments || []) {
      const li = el('li', null, el('img', { src: _.avatarUrl(c.avatar, c.user), alt: '' }));
      const atBtn = el('button', { class: 'at', type: 'button', text: c.at });
      atBtn.addEventListener('click', () => vp.seek(parseAt(c.at), true));
      const span = el('span', { class: c.deleted ? 'vc-del' : null, text: c.text });
      const body = el('div', null, atBtn, span);
      if (c.deleted) body.append(el('small', { class: 'vc-deltag', text: ' ' + t('cmtDeleted') }));
      const isDeadAcc = !!(WW.vod && WW.vod.isDeadVodAccount && WW.vod.isDeadVodAccount(c.user));
      const whoEl = el('div', { class: 'who' + (isDeadAcc ? ' is-dm-clickable' : ''), text: c.user });
      if (isDeadAcc) {
        const pill = el('button', { type: 'button', class: 'vod-dm-pill', text: '私信', 'data-dm-user': c.user });
        pill.addEventListener('click', (ev) => { ev.stopPropagation(); WW.vod.openDeadAccountDm(c.user); });
        whoEl.addEventListener('click', () => WW.vod.openDeadAccountDm(c.user));
        whoEl.append(pill);
      } else if (c.user && ui.memberCard) {
        whoEl.style.cursor = 'pointer';
        whoEl.addEventListener('click', () => ui.memberCard.open(c.user, whoEl));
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
    const chatCol = el('div', { class: 'vod-chat' }, el('h3', { html: icon('chat') + esc(t('vodReplay')) }), focalStrip, el('div', { class: 'chat-body' }, list, waitNote, offNote));
    chatTgl.addEventListener('change', () => {
      st.chatOn = chatTgl.checked;
      chatCol.classList.toggle('is-off', !st.chatOn);
      offNote.hidden = st.chatOn;
      emit('vod:chat', { id: st.id, on: st.chatOn });
    });
    dlg.append(el('div', { class: 'vod-body' }, left, chatCol));
    Object.assign(st, { dlg, stageHost, playBtn, bigPlay, timeEl, scrub, fill, thumb, tip, spdBtn, spdMenu, list, waitNote, rows: 0 });

    // 进度条：点击 / 拖动跳转，悬停出预览小图（vod:preview → setPreview(url)）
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
    // §6.3 #1 进度条预览：鼠标悬停满 1.5 秒（手机：按着进度条满 1.5 秒）问导演一次；放行的话，预览小图换成那天的她抬着头直直看镜头。
    // 挪开再回来，又是正常的一帧。不配声音
    let awT = 0, awOn = false;
    const awareGo = () => {
      awT = 0;
      const A = WW.director && WW.director.aware, S = WW.vod && WW.vod.stage;
      if (V !== st || !awOn || !A || vod.empty || vod.screen || vod.clip) return;
      if (!S || !S.snapshot) { awT = setTimeout(awareGo, 500); return; }        // 回放的舞台还在加载：手还停着就再等等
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
      if (st.t >= st.dur) { setPlaying(false, true); st.atEnd = true; }   // 放完停下的（不是你按的暂停）：再拖进度条就接着放
      renderTime();
    }
    // 每秒一次 vod:time（墙上时间的每一秒）
    const sec = Math.floor(now / 1000);
    if (sec !== st.lastEmit) { st.lastEmit = sec; emit('vod:time', { id: st.id, t: Math.round(st.t * 100) / 100, rate: st.rate, playing: st.playing }); }
  }
  function renderTime() {
    const st = V; if (!st) return;
    const p = st.dur ? st.t / st.dur : 0;
    st.fill.style.width = p * 100 + '%';
    st.thumb.style.left = p * 100 + '%';
    st.timeEl.textContent = fmtDur(st.t) + ' / ' + fmtDur(st.dur);
    st.scrub.setAttribute('aria-valuenow', String(Math.round(st.t)));
    st.scrub.setAttribute('aria-valuetext', fmtDur(st.t));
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
    V = null;
    emit('vod:close', { id: st.id, t: st.t, reason });
  }

  vp.close = function (reason) { const st = V; if (!st) return; teardown(reason || 'close'); _.modal.close(st.modal, reason); };

  // fail(vod, {text})：打不开的那一场（§6.3 #7 回放列表里多出来的「第1031天」）。和回放同一个弹窗：画面里转一会儿圈，
  // 然后「视频加载失败，请稍后重试」；点重试再转一会儿，还是失败。弹幕回放那边也加载不出来
  let F = null;
  vp.fail = function (vod, o = {}) {
    if (!vod) return null;
    if (V) vp.close('switch');
    if (F) _.modal.close(F.modal, 'switch');
    const dlg = el('div', { class: 'dlg-vod is-fail', 'aria-labelledby': 'vod-h' });
    const d = ui.vods ? ui.vods.dateOf(vod) : null;
    const sub = [d ? _.dateLabel(d) : '', vod.plays != null ? t('vodPlays', { n: _.fmtCount(vod.plays) }) : ''].filter(Boolean).join(' · ');
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'vod-h', text: vod.title || '' }), el('span', { class: 'sub', text: sub }), xBtn));
    const spin = el('div', { class: 'vf-spin', role: 'status' }, el('i'), el('span', { text: t('vodLoading') }));
    const retry = el('button', { class: 'btn vf-retry', type: 'button', text: t('vodRetry') });
    const msg = el('div', { class: 'vf-msg', hidden: true }, el('p', { text: o.text || t('vodFail') }), retry);
    const video = el('div', { class: 'vod-video vod-failbox' }, spin, msg);
    const ctl = el('div', { class: 'vod-ctl is-dead', 'aria-hidden': 'true' },
      el('span', { class: 'icon-btn', html: icon('play') }), el('span', { class: 'vod-time', text: '0:00 / --:--' }),
      el('div', { class: 'scrub' }, el('div', { class: 'tr' })));
    const info = el('div', { class: 'vod-info' }, el('section', null, el('h3', { text: t('vodDesc') }), el('p', { class: 'vod-desc', text: vod.desc || t('vodNoDesc') })));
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
  // buffer(false)：画面好了，封面一下撤掉（等两帧，舞台的第一帧已经画上了），从现在的位置开始走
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
  // seek(t, user)：跳到第 t 秒；user 为 true 时发 vod:seek
  vp.seek = function (tt, user) {
    const st = V; if (!st) return;
    st.t = Math.max(0, Math.min(st.dur, tt));
    renderTime();
    if (user) emit('vod:seek', { id: st.id, t: st.t, rate: st.rate });
    // 放完了停在最后（切片放完盖着「相关推荐」）：往回拖 = 从那儿接着放（不然看起来拖了没用）
    if (user && st.atEnd && st.t < st.dur - 0.2) setPlaying(true, true);
  };
  // setPreview(url)：导演根据 vod:preview 给回预览小图
  vp.setPreview = function (url) {
    const st = V; if (!st || st.pvLock) return;
    const pv = st.tip.firstChild;
    pv.innerHTML = '';
    if (url) pv.append(el('img', { src: url, alt: '' }));
  };
  // pushChat(msg)：弹幕回放（样式和直播弹幕一样；self:true 的那条和玩家自己发的长得一样）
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

  // ================================================================ 提问箱
  const qb = (ui.qbox = {});
  const Q = { queue: null, history: null, modal: null, draft: '', area: null };
  const MAXQ = 100;
  qb.open = function () {
    if (Q.modal) return;
    const dlg = el('div', { class: 'dlg-qbox', 'aria-labelledby': 'qb-h' });
    const xBtn = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => qb.close());
    // 「匿名提问，雾雾会在直播里回答」只在左边写的那栏出现一次（以前标题旁边还有一遍）
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'qb-h', text: t('qboxTitle') }), xBtn));
    const area = el('textarea', { placeholder: t('qboxPh'), 'aria-label': t('qboxPh'), maxlength: '200' });
    area.value = Q.draft;
    const cc = el('span', { class: 'cc', text: [...Q.draft].length + '/' + MAXQ });
    const hint = el('div', { class: 'qb-hint', role: 'alert' });
    const submit = el('button', { class: 'btn btn-primary', type: 'button', text: t('qboxSubmit'), disabled: Q.draft.trim() ? null : true });
    const queue = el('span', { class: 'qb-queue' });
    const sent = el('div', { class: 'qb-sent', hidden: true });
    let composing = false;
    const sync = () => {
      if (!composing && [...area.value].length > MAXQ) area.value = [...area.value].slice(0, MAXQ).join('');
      Q.draft = area.value;
      cc.textContent = [...area.value].length + '/' + MAXQ;
      submit.disabled = !area.value.trim();
      hint.textContent = '';
    };
    area.addEventListener('compositionstart', () => { composing = true; });
    area.addEventListener('compositionend', () => { composing = false; sync(); emit('qbox:draft', { value: area.value }); });
    area.addEventListener('input', () => { sync(); if (!composing) emit('qbox:draft', { value: area.value }); });
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit.click(); } });
    submit.addEventListener('click', () => {
      const text = area.value.trim();
      if (!text) return;
      hint.textContent = '';
      emit('qbox:submit', { text });
      if (hint.textContent) return;          // 被拦下了（导演给了「好好问嘛」）：字留着，提示也留着，不显示「提交好了」
      area.value = ''; Q.draft = ''; sync();
      sent.innerHTML = icon('check') + `<div><b>${esc(t('qboxSent'))}</b><span class="qb-q"></span></div>`;
      sent.querySelector('.qb-q').textContent = text;
      sent.hidden = false;
      emit('qbox:draft', { value: '' });
    });
    const write = el('div', { class: 'qb-write' },
      el('div', { class: 'lead' }, el('span', { class: 'qb-ic', html: icon('mail') }), el('p', { html: `<b class="qb-entry">${esc(t('qboxEntry'))}</b>` })),
      el('div', { class: 'qb-area' }, area, el('span', { class: 'anon', html: icon('user') + esc(t('qboxAnon')) }), cc),
      el('p', { class: 'qb-note', text: t('qboxNote') }),
      hint,
      el('div', { class: 'qb-actions' }, submit, queue),
      sent);
    const histBox = el('div', { class: 'qb-hist' });
    dlg.append(el('div', { class: 'qb-body' }, write, histBox));
    Object.assign(Q, { dlg, area, hint, queueEl: queue, histBox, sentEl: sent });
    renderQueue(); renderHistory();
    Q.modal = _.modal.open('qbox', dlg, { gap: true, fit: true, backdropClose: true, focus: area, onClose: () => { Q.modal = null; emit('qbox:close', { draft: Q.draft }); } });
    emit('qbox:open');
  };
  qb.close = () => { if (Q.modal) _.modal.close(Q.modal, 'button'); };
  qb.isOpen = () => !!Q.modal;
  // setQueue(n)：「前面还有 2 个问题」；null 不显示
  qb.setQueue = (n) => { Q.queue = n; renderQueue(); };
  // hint(text)：提交被拦下时的提示（比如「好好问嘛」），导演决定
  qb.hint = (text) => { if (Q.hint) Q.hint.textContent = text || ''; if (Q.sentEl && text) Q.sentEl.hidden = true; };
  qb.setDraft = (s) => { Q.draft = String(s || ''); if (Q.area) { Q.area.value = Q.draft; Q.area.dispatchEvent(new Event('input')); } };
  // setHistory(list)：已回答的问题 [{q, a, day?, date?}]
  qb.setHistory = (list) => { Q.history = list || []; renderHistory(); };
  // 队列为 0 或 null 时这一行什么都不显示
  function renderQueue() { if (Q.queueEl) { const on = Q.queue != null && Q.queue > 0; Q.queueEl.textContent = on ? t('qboxQueue', { n: Q.queue }) : ''; Q.queueEl.hidden = !on; } }
  function renderHistory() {
    const h = Q.histBox; if (!h) return;
    const list = Q.history || [];
    h.innerHTML = '';
    h.append(el('h3', { html: `${esc(t('qboxHistory'))}<small>${list.length || ''}</small>` }));
    if (!list.length) { h.append(el('p', { class: 'empty', text: t('qboxHistoryEmpty') })); return; }
    for (const it of list) {
      const q = it.q || it.question || '', a = it.a || it.answer || '';
      const d = _.dateOf(it);
      const row = el('div', { class: 'qa' },
        el('div', { class: 'q' }, el('i', { text: t('qboxQ') }), el('span', { text: q })),
        el('div', { class: 'a' }, el('i', { text: t('qboxA') }), el('span', { text: a })));
      if (d) row.append(el('time', { text: _.dateLabel(d) }));
      h.append(row);
    }
  }

  // ================================================================ 看大图（弹幕里的照片）
  let lbId = null, lbImg = null;
  ui.lightbox = {
    open({ src, caption, user, time, id } = {}) {
      if (!src) return;
      _.modal.close('photo');
      lbId = id || null;
      const dlg = el('div', { class: 'dlg-photo', 'aria-label': caption || t('photoOpen') });
      const x = el('button', { class: 'icon-btn ph-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
      const img = el('img', { class: 'ph-img', src, alt: caption || '' });
      const cap = el('div', { class: 'ph-cap' });
      if (user) cap.append(el('b', { text: user }));
      if (caption) cap.append(el('span', { text: caption }));
      if (time) cap.append(el('time', { text: _.timeLabel(time) }));
      dlg.append(img, cap, x);
      lbImg = img;
      // 电脑上不整屏：照片在右边，左边露出一大条直播画面（和回放一样）；手机上照旧整屏
      const wide = root.innerWidth >= 760;
      const m = _.modal.open('photo', dlg, { gap: wide, full: wide, backdropClose: true, focus: x, payload: { src, id: id || null }, onClose: () => { lbId = null; lbImg = null; } });
      x.addEventListener('click', () => _.modal.close(m, 'button'));
      dlg.addEventListener('click', (e) => { if (e.target === dlg) _.modal.close(m, 'backdrop'); });
      emit('chat:photo', { src, user: user || '', caption: caption || '' });
      return m;
    },
    close() { _.modal.close('photo'); },
    current: () => lbId,
    swap(src) { if (lbImg && src) lbImg.src = src; },
  };
})(window);
