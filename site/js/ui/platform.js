// 平台自己的声音（提示卡、青少年/同桌模式弹窗、双人自习确认、浏览器通知、推荐直播间弹窗、第二个鼠标、夜间模式、黑屏、缩小页面时页边的眼睛）。
// 都挂在 WW.ui 上：mascot / ad / recs / anniv / scare / fraud / dm / sys / notify / notifyState / popup / ghostCursor / nightMode / blackout。
// 注意：ui.dm 与 js/ui/chat.js 的私聊工作区无缝融合，绝不覆盖 chat.js 挂载的会话/状态方法！
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  if (!_) return;
  const doc = root.document, de = doc.documentElement;
  const { el, esc, t, icon, emit } = _;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const imgCache = new Map();
  const isTouch = () => !!(root.matchMedia && root.matchMedia('(hover: none)').matches);
  const isDay = () => { try { return (WW.stage && WW.stage.lighting || (WW.lightNow && WW.lightNow()) || 'night') === 'day'; } catch (e) { return false; } };

  ui.banner = { set() {}, hide() {}, state: () => null };

  // ================================================================ 平台提示卡：sys.tip / sys.quiz
  const sys = (ui.sys = {});
  let tipCur = null;
  function keepOffInput(card) {
    const inp = doc.querySelector('#chat input, #chat textarea');
    if (!inp || !card.isConnected) return;
    const hit = () => {
      const a = inp.getBoundingClientRect(), b = card.getBoundingClientRect();
      return a.width > 0 && !(b.right < a.left - 8 || b.left > a.right + 8 || b.bottom < a.top - 8 || b.top > a.bottom + 8);
    };
    card.style.right = card.style.top = card.style.bottom = '';
    if (!hit()) return;
    const col = doc.querySelector('.chat-col');
    if (root.innerWidth > 760 && col) {
      card.style.right = Math.max(12, root.innerWidth - col.getBoundingClientRect().left + 16) + 'px';
      if (!hit()) return;
      card.style.right = '';
    }
    card.style.bottom = 'auto'; card.style.top = '64px';
    if (!hit()) return;
    card.style.top = ''; card.style.bottom = '';
  }

  sys.tip = function (o = {}) {
    emit('ui:stimulus', { kind: 'tip' });
    if (tipCur) tipCur.done(null, 'replaced');
    const title = (o.title || t('sysTitle'));
    const card = el('div', { class: 'sys-tip', role: 'dialog', 'aria-label': title });
    const head = el('div', { class: 'st-h' }, ui.mascot ? ui.mascot.el(42) : el('span', { class: 'st-ic', html: icon(o.icon || 'eye') }), el('b', { text: title }));
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    const cur = {
      done(v, why) {
        if (tipCur !== cur) return;
        tipCur = null;
        card.remove();
        emit('ui:sys', { type: 'tip', value: v, why: why || 'click' });
        resolve(v);
      },
    };
    if (o.close !== false) {
      const x = el('button', { class: 'icon-btn st-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
      x.addEventListener('click', () => cur.done(null, 'close'));
      head.append(x);
    }
    card.append(head, el('p', { class: 'st-t', text: (o.text || '') }));
    const btns = o.buttons || [];
    if (btns.length) {
      const same = btns.length > 1 && btns.every((b) => b.label === btns[0].label);
      const row = el('div', { class: 'st-a' + (same ? ' is-same' : '') });
      btns.forEach((b, i) => {
        const primary = same || (b.primary != null ? b.primary : i === btns.length - 1);
        const btn = el('button', { class: 'btn' + (primary ? ' btn-primary' : ''), type: 'button', text: b.label });
        btn.addEventListener('click', () => cur.done(b.value != null ? b.value : b.label));
        row.append(btn);
      });
      card.append(row);
    }
    doc.body.append(card);
    tipCur = cur;
    keepOffInput(card);
    const onMove = () => { if (tipCur === cur) keepOffInput(card); else { root.removeEventListener('scroll', onMove, true); root.removeEventListener('resize', onMove); } };
    root.addEventListener('scroll', onMove, { passive: true, capture: true });
    root.addEventListener('resize', onMove, { passive: true });
    emit('ui:sys', { type: 'tip', show: true, title });
    if (o.ms) setTimeout(() => cur.done(null, 'timeout'), o.ms);
    return p;
  };
  sys.tip.close = () => { if (tipCur) tipCur.done(null, 'close'); };

  sys.quiz = function (steps, o = {}) {
    if (_.gameBusy && _.gameBusy()) return _.afterGame().then(() => sys.quiz(steps, o));
    steps = (steps || []).map((s) => ({ q: (s.q || s.text || ''), options: (s.options || []).map((x) => (typeof x === 'string' ? { label: x, value: x } : { label: x.label, value: x.value != null ? x.value : x.label })) }));
    const answers = steps.map(() => null);
    let i = 0, resolve, finished = false;
    const p = new Promise((r) => { resolve = r; });
    const dlg = el('div', { class: 'dlg-quiz', 'aria-labelledby': 'qz-h' });
    const h = el('h2', { id: 'qz-h' });
    const x = el('button', { class: 'icon-btn qz-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    const bodyQ = el('p', { class: 'qz-q' });
    const opts = el('div', { class: 'qz-o' });
    const prog = el('div', { class: 'qz-p' });
    dlg.append(el('div', { class: 'qz-head' }, ui.mascot ? ui.mascot.el(38) : el('span', { class: 'qz-ic', html: icon('check') }), h, x), bodyQ, opts, prog);
    const title = (o.title || t('quizTitle'));
    function render() {
      h.textContent = `${title}（${i + 1}/${steps.length}）`;
      bodyQ.textContent = steps[i].q;
      opts.innerHTML = '';
      for (const op of steps[i].options) {
        const b = el('button', { class: 'qz-btn', type: 'button', text: op.label });
        b.addEventListener('click', () => {
          answers[i] = op.value;
          emit('ui:sys', { type: 'quiz', step: i, value: op.value });
          if (i < steps.length - 1) { i++; render(); } else finish(false);
        });
        opts.append(b);
      }
      prog.innerHTML = steps.map((_s, k) => `<i class="${k < i ? 'is-done' : k === i ? 'is-on' : ''}"></i>`).join('');
      const f = opts.querySelector('button'); if (f) f.focus();
    }
    let m = null;
    function finish(closed) {
      if (finished) return;
      finished = true;
      if (closed) answers.closed = true;
      if (m) _.modal.close(m, closed ? 'close' : 'done');
      emit('ui:sys', { type: 'quiz', done: true, closed: !!closed, answers: answers.slice() });
      resolve(answers);
    }
    x.addEventListener('click', () => finish(true));
    render();
    m = _.modal.open('quiz', dlg, { backdropClose: false, focus: opts.querySelector('button'), onClose: () => finish(true) });
    return p;
  };

  // ================================================================ 反诈提醒条
  const fr = el('div', { class: 'fraud', hidden: true, role: 'note' });
  const ib = doc.getElementById('info-bar');
  if (ib) ib.after(fr);
  let frText = null;
  ui.fraud = {
    set(text) {
      const was = frText;
      frText = text ? text : null;
      if (!frText) { fr.hidden = true; emit('ui:fraud', { text: null }); return; }
      const m = /^【([^】]{1,8})】\s*/.exec(frText);
      const tag = m ? m[1] : t('fraudTag');
      const body = m ? frText.slice(m[0].length) : frText;
      const paint = () => {
        fr.innerHTML = '';
        fr.className = 'fraud' + (tag === t('fraudTag') ? '' : ' is-soft');
        fr.append(el('span', { class: 'fr-ic', html: FR_ICON }), el('span', { class: 'fr-tag', text: tag }), el('span', { class: 'fr-t', text: body }));
        fr.hidden = false;
      };
      if (was && !fr.hidden) { fr.classList.add('is-flip'); setTimeout(() => { paint(); fr.classList.add('is-in'); setTimeout(() => fr.classList.remove('is-in'), 400); }, 220); }
      else paint();
      emit('ui:fraud', { text: frText });
    },
    text: () => frText,
  };
  const FR_ICON = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2.8l7.5 2.7v6c0 4.9-3.2 8.3-7.5 9.8-4.3-1.5-7.5-4.9-7.5-9.8v-6z" fill="currentColor"/><path d="M12 7.5v5.2M12 15.6v.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';

  // ================================================================ 私信（融合 js/ui/chat.js 的私聊工作区 + 兼容浮卡回退）
  const dmBox = el('div', { class: 'dm-stack', 'aria-live': 'polite' });
  doc.body.append(dmBox);
  let dmSeq = 0;
  const dmObj = (ui.dm = ui.dm || {});
  const wsShow = dmObj._workspaceShow;
  dmObj.show = function (from, text, o = {}) {
    from = (from || '27');
    text = (text || '');
    // 始终写入右侧 #chat 的私聊工作区、点亮红点并在 #chat 顶部弹出非阻塞横幅
    const wsId = typeof wsShow === 'function' ? wsShow(from, text, o) : null;
    // 若不在直播页（右侧 #chat 不可见）或调用方显式要求浮卡，则额外弹出一张右上角轻提示卡
    const chatEl = doc.getElementById('chat');
    const chatHidden = !chatEl || !chatEl.offsetParent;
    if (!chatHidden && !o.floatCard) return wsId || ('dm' + (++dmSeq));

    const id = wsId || ('dm' + (++dmSeq));
    const card = el('div', { class: 'dm-card' + (o.img ? ' has-img' : '') + (o.reply ? ' has-reply' : ''), role: 'status', 'data-id': id, 'data-from': from });
    const x = el('button', { class: 'dm-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    const txBox = el('div', { class: 'dm-tx' }, el('b', { text: from }), el('p', { text: text || '' }));
    if (o.img) {
      const pic = el('img', { class: 'dm-snap', src: o.img, alt: '' });
      pic.addEventListener('error', () => { pic.src = o.fallbackImg || _.asset('img/thumbs/d1029.jpg'); }, { once: true });
      txBox.append(pic);
    }
    card.append(
      el('div', { class: 'dm-h' }, el('span', { class: 'dm-app', html: icon('mail') + esc(t('dmHead')) }), el('span', { class: 'dm-when', text: t('dmNow') }), x),
      el('div', { class: 'dm-m' }, el('img', { src: _.avatarUrl(o.avatar || (from === t('host') ? 'her' : null), from), alt: '' }), txBox));
    let timer = 0;
    if (o.reply !== false && (o.reply || typeof o.onReply === 'function')) {
      const inp = el('input', { class: 'dm-inp', type: 'text', placeholder: o.replyPh || ('回复 ' + from + '…') });
      const btn = el('button', { class: 'dm-send', type: 'button', text: '发送' });
      const form = el('form', { class: 'dm-reply' }, inp, btn);
      form.addEventListener('click', (e) => e.stopPropagation());
      let replied = false;
      inp.addEventListener('focus', () => { if (timer) clearTimeout(timer); });
      // 点开输入框又没回就离开：卡片照常收走，不一直挡在私聊上面
      inp.addEventListener('blur', () => { if (!replied && !inp.value.trim()) { clearTimeout(timer); timer = setTimeout(() => close('timeout'), 8000); } });
      form.addEventListener('submit', (e) => {
        e.preventDefault(); e.stopPropagation();
        const val = (inp.value || '').trim();
        if (!val) return;
        if ([...val].length > 2000) { ui.toast('私聊最多能发2000个字，请删短一些'); return; }
        inp.value = '';
        replied = true;
        txBox.append(el('p', { class: 'dm-me', text: '我：' + val }));
        if (typeof dmObj.send === 'function') dmObj.send(from, val);
        else {
          emit('ui:dm:reply', { id, to: from, text: val });
          try { if (typeof o.onReply === 'function') o.onReply(val); } catch (err) { /* ignore */ }
        }
        clearTimeout(timer);
        timer = setTimeout(() => close('replied'), Number(o.repliedMs) > 0 ? Number(o.repliedMs) : 3600);
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (form.requestSubmit) form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { cancelable: true }));
      });
      card.append(form);
    }
    dmBox.prepend(card);
    while (dmBox.children.length > 4) dmBox.lastElementChild.remove();
    let gone = false;
    const close = (why) => {
      if (gone) return; gone = true;
      clearTimeout(timer);
      card.classList.add('is-out');
      setTimeout(() => card.remove(), 320);
      if (!wsId) emit('ui:dm', { id, from, text, action: why });
    };
    x.addEventListener('click', (e) => { e.stopPropagation(); close('close'); });
    card.addEventListener('click', () => {
      if (!o.reply) {
        close('click');
        if (typeof dmObj.openThread === 'function') { location.hash = '#/'; dmObj.openThread(from); }
      }
    });
    timer = setTimeout(() => close('timeout'), o.ms || (o.img ? 11000 : o.reply ? 14000 : 6000));
    if (!wsId) emit('ui:dm', { id, from, text, action: 'show' });
    return id;
  };
  const prevClear = dmObj.clear;
  dmObj.clear = function () { dmBox.innerHTML = ''; if (typeof prevClear === 'function') prevClear(); };

  // ================================================================ 小自习君（微粉素纸色调协调）
  const MASCOT_STATES = ['normal', 'watch', 'collage', 'back', 'offline'];
  let mState = 'normal';
  const mascots = new Set();
  const mPng = {}, mGhost = {};
  const eyeSrc = _.asset('img/ui/eye-real.png');
  const MS_BODY = '<ellipse cx="32" cy="58" rx="15" ry="2.6" fill="#000" opacity=".08"/>'
    + '<rect x="15" y="12" width="34" height="42" rx="10" fill="#a56c7e"/><rect x="19" y="16" width="26" height="34" rx="7" fill="#fcf8f9"/>'
    + '<path d="M22 12.5c2-5 7-6.5 10-6.5s8 1.5 10 6.5" fill="none" stroke="#a56c7e" stroke-width="3" stroke-linecap="round"/>'
    + '<rect x="40" y="3" width="4" height="13" rx="1.2" transform="rotate(22 42 9)" fill="#e8b858"/><path d="M45.3 14.6l1.2 3.1-2.9-1.4z" fill="#3a3336"/>';
  const MS_FACE = '<g class="ms-eyes"><circle cx="27" cy="29" r="3.6" fill="#fff" stroke="#221e20" stroke-width="1"/><circle cx="37" cy="29" r="3.6" fill="#fff" stroke="#221e20" stroke-width="1"/>'
    + '<circle class="ms-pupil" cx="27" cy="29.4" r="1.7" fill="#221e20"/><circle class="ms-pupil" cx="37" cy="29.4" r="1.7" fill="#221e20"/></g>'
    + '<path d="M28.5 37c2 1.8 5 1.8 7 0" fill="none" stroke="#221e20" stroke-width="1.4" stroke-linecap="round"/>'
    + '<ellipse cx="23.5" cy="34.5" rx="2" ry="1.1" fill="#f0b4bc" opacity=".82"/><ellipse cx="40.5" cy="34.5" rx="2" ry="1.1" fill="#f0b4bc" opacity=".82"/>';
  const MS_ARMS = '<path d="M15.5 40c-4 1-6 3-6.5 6" fill="none" stroke="#a56c7e" stroke-width="3.2" stroke-linecap="round"/>'
    + '<g class="ms-arm"><path d="M48.5 38c4-1.5 6-5 6.5-9" fill="none" stroke="#a56c7e" stroke-width="3.2" stroke-linecap="round"/></g>';
  const MS_COLLAGE = '<defs><clipPath id="msc"><path d="M19.5 22.5l25-1.8 1.2 17.6-26.8 1.5z"/></clipPath></defs>'
    + '<path d="M18.6 21.6l26.8-2 1.4 19.6-28.6 1.6z" fill="#fff"/><g clip-path="url(#msc)"><rect x="18" y="20" width="30" height="21" fill="#c9b8a6"/>'
    + `<image href="${eyeSrc}" x="20" y="24.5" width="11.5" height="4.6" preserveAspectRatio="none" transform="rotate(-4 26 27)"/>`
    + `<image href="${eyeSrc}" x="33.5" y="23.2" width="11" height="4.4" preserveAspectRatio="none" transform="rotate(3 39 25)"/>`
    + '<path d="M29 34.5c1.6.6 3.6.6 5.4-.3" fill="none" stroke="#5a2e26" stroke-width="1.3" stroke-linecap="round"/></g>';
  const MS_BACK = '<ellipse cx="32" cy="58" rx="15" ry="2.6" fill="#000" opacity=".08"/><rect x="15" y="12" width="34" height="42" rx="10" fill="#8e5869"/>'
    + '<path d="M22 12.5c2-5 7-6.5 10-6.5s8 1.5 10 6.5" fill="none" stroke="#8e5869" stroke-width="3" stroke-linecap="round"/>'
    + '<rect x="22" y="40" width="20" height="5" rx="2" fill="#734252"/><path d="M15.5 40c-3 .5-4.5 2-5 4M48.5 40c3 .5 4.5 2 5 4" fill="none" stroke="#8e5869" stroke-width="3.2" stroke-linecap="round"/>';
  const MS_CHAIR = '<g fill="none" stroke="#8a7c81" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M49 22h11v17H49z" fill="#efe6e9"/><path d="M47 39h15v4H47z" fill="#e2d5da"/><path d="M49 43v14M60 43v14M54.5 43v11M50 57l-2 2M59 57l2 2"/></g>';
  function mascotSvg(st) {
    if (st === 'back') return `<svg viewBox="0 0 64 64">${MS_BACK}</svg>`;
    if (st === 'offline') return `<svg viewBox="0 0 64 64">${MS_CHAIR}<g transform="translate(2 14) scale(.72)">${MS_BODY}${MS_FACE.replace('M28.5 37c2 1.8 5 1.8 7 0', 'M29 38h6')}</g></svg>`;
    if (st === 'collage') return `<svg viewBox="0 0 64 64">${MS_BODY}${MS_ARMS}${MS_COLLAGE}</svg>`;
    return `<svg viewBox="0 0 64 64">${MS_BODY}${MS_FACE}${MS_ARMS}</svg>`;
  }
  function paintMascot(n) {
    const st = mState;
    n.dataset.state = st;
    if (mPng[st]) {
      n.innerHTML = '';
      n.append(el('img', { src: mPng[st], alt: '', 'data-ghost-src': mGhost[st] || null }));
    } else n.innerHTML = mascotSvg(st);
  }
  function probeMascot(st) {
    if (mPng[st] !== undefined) return;
    mPng[st] = null;
    const src = _.asset('img/mascot/' + st + '.png');
    const gsrc = _.asset('img/mascot/' + st + '_ghost.png');
    Promise.all([loadImg(src), loadImg(gsrc)]).then(([ok, gok]) => { if (gok) mGhost[st] = gsrc; if (ok) { mPng[st] = src; if (mState === st) for (const n of mascots) paintMascot(n); } });
  }
  ui.mascot = {
    set(st) {
      if (st === 'eyes') st = 'collage';
      mState = MASCOT_STATES.includes(st) ? st : 'normal';
      if (mState !== 'watch') for (const n of mascots) { const im = n.querySelector('img'); if (im) im.style.transform = ''; }
      probeMascot(mState);
      for (const n of [...mascots]) { if (!n.isConnected && n.dataset.mounted) mascots.delete(n); else paintMascot(n); }
      emit('ui:mascot', { state: mState });
      return mState;
    },
    state: () => mState,
    el(size = 40) {
      const n = el('span', { class: 'mascot', 'aria-hidden': 'true' });
      n.style.width = n.style.height = size + 'px';
      paintMascot(n);
      mascots.add(n);
      setTimeout(() => { n.dataset.mounted = '1'; }, 0);
      return n;
    },
  };
  root.addEventListener('pointermove', (e) => {
    if (mState !== 'watch') return;
    for (const n of mascots) {
      if (!n.isConnected) continue;
      const r = n.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.45);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120) * 1.8;
      for (const p of n.querySelectorAll('.ms-pupil')) p.setAttribute('transform', `translate(${(dx / d * k).toFixed(2)} ${(dy / d * k).toFixed(2)})`);
      const im = n.querySelector('img:not(.fx-gl)');
      if (im) im.style.transform = `translate(${(dx / d * k * 1.2).toFixed(1)}px, ${(dy / d * k * 0.6).toFixed(1)}px) rotate(${(dx / d * k * 2.2).toFixed(1)}deg)`;
    }
  }, { passive: true });
  for (const st of MASCOT_STATES) probeMascot(st);

  // ================================================================ 侧栏广告位
  const adBox = el('aside', { class: 'ad-slot', hidden: true, 'aria-label': t('adTag') });
  const side = doc.querySelector('.below-side');
  if (side) side.append(adBox);
  let adKind = null;
  ui.ad = {
    set(kind) {
      adKind = kind || null;
      adBox.innerHTML = '';
      adBox.className = 'ad-slot' + (kind ? ' ad-' + kind : '');
      if (!kind) { adBox.hidden = true; emit('ui:ad', { kind: null }); return; }
      const tag = el('span', { class: 'ad-tag', text: t('adTag') });
      let inner;
      if (kind === 'chair') {
        inner = el('a', { class: 'ad-in', href: '#', 'aria-label': t('adTag') }, el('img', { class: 'ad-chair', src: chairPhoto(), alt: '' }));
      } else {
        inner = el('a', { class: 'ad-in', href: '#', 'aria-label': t('adNearby1') },
          el('span', { class: 'ad-new', text: 'NEW!' }),
          el('b', { class: 'ad-t1', text: t('adNearby1') }),
          el('span', { class: 'ad-t2', text: t('adNearby2') }),
          el('span', { class: 'ad-t3', text: t('adNearby3') }));
      }
      inner.addEventListener('click', (e) => {
        e.preventDefault();
        adBox.innerHTML = '';
        adBox.className = 'ad-slot is-gone';
        adBox.append(tag, el('div', { class: 'ad-in', text: t('adGone') }));
        emit('ui:ad', { kind, action: 'click' });
      });
      adBox.append(tag, inner);
      adBox.hidden = false;
      emit('ui:ad', { kind });
    },
    kind: () => adKind,
  };
  const chairPhoto = () => _.asset(isDay() ? 'img/scene/realcam_empty_day.jpg' : 'img/scene/realcam_empty.jpg');

  // ================================================================ 猜你喜欢
  const recBox = el('section', { class: 'recs', hidden: true, 'aria-labelledby': 'h-recs' });
  const recHost = doc.querySelector('.below-main');
  if (recHost) recHost.prepend(recBox);
  let recItems = [], recLevel = 0, collage = null, recData = false, recTouched = false;
  const absUrl = (u) => (!u ? '' : /^(https?:|data:|\/)/.test(u) ? u : _.asset(String(u).replace(/^\.\//, '')));
  const REC_PH = ['img/room/room_day.jpg', 'img/room/room_night.jpg', 'img/scene/brb.jpg', 'img/thumbs/d0001.jpg', 'img/thumbs/d0868.jpg', 'img/real/realcam.jpg'];
  async function loadCollage() {
    if (collage) return collage;
    let list = [];
    try { const r = await fetch(_.asset('img/collage/index.json'), { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); list = (Array.isArray(j) ? j : j.files || []).map((f) => _.asset(/[/]/.test(f) ? f : 'img/collage/' + f)); } } catch (e) { /* ignore */ }
    if (!list.length) {
      const names = ['chairface', 'peekshot', 'classphoto', 'mirror', 'emote_mouth'];
      const pr = names.map((n) => _.asset('img/collage/' + n + '.jpg'));
      const ok = await Promise.all(pr.map(loadImg));
      list = pr.filter((_x, i) => ok[i]);
    }
    collage = list;
    return list;
  }
  const X_ORDER = [2, 4, 1, 5, 0, 3];
  function thumbImg(srcs, i) {
    const list = srcs.filter(Boolean).map(absUrl).concat([_.asset(REC_PH[i % REC_PH.length])]);
    let k = 0;
    const img = el('img', { src: list[0], alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { if (++k < list.length) img.src = list[k]; });
    return img;
  }
  function recCard(it, i) {
    const bad = !!it.bad;
    const title = (it.title || '');
    const by = (it.by || '');
    const a = el('a', { class: 'rec' + (bad ? ' is-x' : '') + (it.level ? ' lv-' + it.level : ''), href: '#', 'aria-label': title });
    const th = el('span', { class: 'rec-th' }, thumbImg([it.thumb, it.fallback], i));
    if (it.dur) th.append(el('span', { class: 'rec-dur', text: it.dur }));
    a.append(th, el('span', { class: 'rec-t', text: title }),
      el('span', { class: 'rec-m', text: by + ' · ' + t('vodPlays', { n: _.fmtCount(it.plays || 0) }) }));
    a.addEventListener('click', (e) => { e.preventDefault(); emit('ui:recs', { action: 'click', index: i, level: it.level || 0, corrupted: bad, title }); });
    return a;
  }
  function slotsFor(L) {
    const lv0 = recItems.filter((x) => !x.level);
    const N = Math.min(6, recItems.length);
    const slots = Array.from({ length: N }, (_x, k) => lv0[k] || null);
    const order = X_ORDER.filter((k) => k < N);
    for (const it of recItems) {
      const lv = it.level || 0;
      if (!lv || lv > L) continue;
      let at = order.find((k) => !slots[k]);
      if (at == null) {
        const min = Math.min(...slots.map((x) => (x ? x.level || 0 : -1)));
        if (min >= lv) continue;
        at = order.find((k) => (slots[k].level || 0) === min);
      }
      slots[at] = it;
    }
    return slots.filter(Boolean).map((x) => Object.assign({}, x, { bad: (x.level || 0) >= 2 }));
  }
  async function renderRecs() {
    if (!recItems.length) { recBox.hidden = true; return; }
    let shown;
    if (recData) shown = slotsFor(recLevel);
    else {
      const xs = recLevel ? await loadCollage() : [];
      const nBad = [0, 1, 3, recItems.length][Math.max(0, Math.min(3, recLevel))];
      const badSet = new Set(X_ORDER.filter((k) => k < recItems.length).slice(0, nBad));
      const XT = t('recsX') || [];
      let k = 0;
      shown = recItems.map((it, i) => {
        if (!badSet.has(i)) return it;
        const x = XT[k % XT.length] || {};
        const out = Object.assign({}, it, { bad: true, title: (it.xtitle || x.t), by: (it.xby || x.by), plays: Math.round((it.plays || 3000) * (7 + i * 3.3)), thumb: xs.length ? xs[k % xs.length] : 'img/eye/eye_open.jpg', fallback: it.thumb });
        k++;
        return out;
      });
    }
    const row = el('div', { class: 'recs-row' });
    shown.forEach((it, i) => row.append(recCard(it, i)));
    if (liveRecOn()) row.insertBefore(liveRec(), row.children[3] || null);
    recBox.innerHTML = '';
    recBox.append(el('div', { class: 'sec-head' }, el('h2', { class: 'sec-title', id: 'h-recs', text: t('recsTitle') })), row);
    recBox.hidden = false;
  }
  const liveRecOn = () => !!(WW.director && WW.director.st && (WW.director.st.stage || 1) >= 2 && !WW.director.st.ended);
  let liveIo = null;
  function liveDraw(cv) {
    const S = WW.stage; if (!S || !S.snapshot) return;
    const c = cv.getContext('2d');
    const A = WW.director && WW.director.aware;
    const stare = !!(A && A.may(6));
    let url = null;
    try { url = S.snapshot(Object.assign({ width: cv.width, height: cv.height, type: 'image/jpeg', quality: 0.85 }, stare ? { pose: 'stare', near: true } : null)); } catch (e) { url = null; }
    if (!url) return;
    const im = new Image();
    im.onload = () => { c.drawImage(im, 0, 0, cv.width, cv.height); if (stare) A.did(6); };
    im.src = url;
  }
  function liveRec() {
    const a = el('a', { class: 'rec rec-live', href: '#/notfound', 'aria-label': t('recLiveTitle') });
    const cv = el('canvas', { width: 320, height: 200 });
    const th = el('span', { class: 'rec-th' }, cv, el('span', { class: 'rec-dur rec-tag', text: t('recLiveTag') }));
    a.append(th, el('span', { class: 'rec-t', text: t('recLiveTitle') }), el('span', { class: 'rec-m', text: t('recLiveMeta', { by: t('recLiveBy'), n: 1 }) }));
    a.addEventListener('click', (e) => { e.preventDefault(); emit('ui:recs', { action: 'click', live: true, title: t('recLiveTitle') }); ui.go('/notfound'); });
    if (liveIo) liveIo.disconnect();
    if (root.IntersectionObserver) { liveIo = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) liveDraw(cv); }, { threshold: 0.6 }); liveIo.observe(a); }
    requestAnimationFrame(() => liveDraw(cv));
    return a;
  }
  _.on('story:stage', () => { if (recItems.length) renderRecs(); });
  ui.recs = {
    set(items) {
      recTouched = true;
      if (items === null) { recItems = []; recData = false; }
      else if (items && items.length) { recItems = items.slice(0, 12).map((x) => x); recData = recItems.some((x) => x && x.level != null); }
      else { recItems = (t('recsPh') || []).slice(0, 6); recData = false; }
      renderRecs();
      emit('ui:recs', { action: 'set', n: recItems.length });
    },
    corrupt(level) {
      recLevel = Math.max(0, Math.min(3, Math.round(+level || 0)));
      renderRecs();
      emit('ui:recs', { action: 'corrupt', level: recLevel });
      return recLevel;
    },
    level: () => recLevel,
    async load() {
      try {
        const r = await fetch(_.asset('data/recs.json'), { cache: 'no-cache' });
        if (r.ok) { const j = await r.json(); const items = Array.isArray(j) ? j : j.items; if (items && items.length) { if (!recTouched) ui.recs.set(items); recTouched = false; return true; } }
      } catch (e) { /* ignore */ }
      if (!recTouched) ui.recs.set();
      recTouched = false;
      return false;
    },
  };
  ui.recs.load();

  // ================================================================ 第1000天纪念图
  const AN = { src: null, ghostSrc: null, ghostFrom: null, ready: null };
  const anPics = () => doc.querySelectorAll('.anniv-pic');
  function anApply(img) {
    if (!AN.src) return;
    img.src = AN.src;
    if (AN.ghostSrc) { img.dataset.ghostSrc = AN.ghostSrc; delete img.dataset.ghostFrom; }
    else { delete img.dataset.ghostSrc; if (AN.ghostFrom) img.dataset.ghostFrom = AN.ghostFrom; else delete img.dataset.ghostFrom; }
  }
  function annivCard() {
    const d1000 = WW.clock && WW.clock.dayDate ? WW.clock.fmtDate(WW.clock.dayDate(1000)) : '';
    const img = el('img', { class: 'anniv-pic', alt: t('annivAlt'), decoding: 'async' });
    anApply(img);
    return el('section', { class: 'sec card anniv', 'aria-label': t('annivTitle') },
      el('div', { class: 'an-h' }, el('span', { class: 'an-pin', text: t('annivPin') }), el('b', { text: t('annivTitle') })),
      el('div', { class: 'an-frame' }, img),
      el('p', { class: 'an-sub', text: t('annivSub', { date: d1000 }) }));
  }
  ui.anniv = {
    async set(o = {}) {
      const ph = _.asset('img/ui/anniv-ph.svg');
      let src = o.src ? (/^(https?:|data:|\/|\.)/.test(o.src) ? o.src : _.asset(o.src)) : null;
      let ghost = o.ghostSrc ? (/^(https?:|data:|\/|\.)/.test(o.ghostSrc) ? o.ghostSrc : _.asset(o.ghostSrc)) : null;
      if (!src) { const a = _.asset('img/mascot/anniv.jpg'); src = (await loadImg(a)) ? a : ph; }
      if (!ghost && !o.src) { const g = _.asset('img/mascot/anniv_ghost.jpg'); if (await loadImg(g)) ghost = g; }
      AN.src = src; AN.ghostSrc = ghost; AN.ghostFrom = !ghost && src === ph ? _.asset('img/ui/anniv-ph-x.svg') : null;
      anPics().forEach(anApply);
      emit('ui:anniv', { src, ghostSrc: ghost });
    },
    card: annivCard,
    ghostAuto: (o) => (ui.fx ? ui.fx.ghostAuto('.anniv-pic', Object.assign({ every: [7000, 15000] }, o)) : null),
  };
  const anSide = doc.querySelector('.below-side');
  if (anSide) { const card = annivCard(); anSide.prepend(card); if (adBox.parentElement === anSide) card.after(adBox); }
  AN.ready = ui.anniv.set();

  let fxAutos = [];
  let warmed = false;
  function fxStage() {
    const st = +de.dataset.stage || 0;
    if (st >= 2 && !warmed && ui.scare && ui.cutout) { warmed = true; const go = () => { ui.scare.preload(); ui.cutout.preload(); }; (root.requestIdleCallback || setTimeout)(go, { timeout: 4000 }); }
    const want = (st >= 3 || de.classList.contains('story-ended')) && ui.fx;
    if (want && !fxAutos.length) {
      fxAutos = [
        ui.fx.ghostAuto('.mascot', { every: [9000, 20000], hold: 0.25 }),
        ui.fx.ghostAuto('.rec.is-x .rec-th img', { every: [5000, 12000] }),
        ui.fx.ghostAuto('.vod-card.is-clip .vod-thumb img', { every: [8000, 18000] }),
      ];
    } else if (!want && fxAutos.length) { fxAutos.forEach((h) => h.stop()); fxAutos = []; }
  }
  _.on('story:stage', () => setTimeout(fxStage, 0));
  _.on('story:ended', () => setTimeout(fxStage, 0));
  setTimeout(fxStage, 0);

  // ================================================================ 跳脸
  const scareEl = el('div', { class: 'scare', hidden: true, 'aria-hidden': 'true' }, el('img', { alt: '' }));
  doc.body.append(scareEl);
  function loadImg(src) {
    if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(true); im.onerror = () => res(false); im.src = src; }));
    return imgCache.get(src);
  }
  const scareUrl = (src) => (/^(https?:|data:|\/)/.test(src) ? src : _.asset(/[./]/.test(src) ? src : 'img/scare/' + src + '.jpg'));
  const BLACK_EYES = /^(.*?\/?)(?:void|smile)((?:_tears)?)((?:_sq)?)(?:\.(?:png|jpe?g))?$/;
  function scareName(src) {
    if (WW.safeMode) return src || 'void';
    if (!src) { scareName.n = (scareName.n || 0) + 1; return scareName.n % 2 ? 'real' : 'tilt'; }
    if (typeof src !== 'string' || /^(https?:|data:)/.test(src)) return src;
    if (!/[./]/.test(src)) return src.replace(/^(?:void|smile)(_tears)?$/, 'real$1');
    if (/(^|\/)img\/scare\/(?:void|smile)(?:_tears)?(?:_sq)?\.(?:png|jpe?g)$/.test(src)) return src.replace(BLACK_EYES, (x, dir, tears, sq) => dir + 'real' + tears + sq + '.jpg');
    return src;
  }
  const SCARE_SET = ['real', 'tilt', 'real_tears', 'tilt_tears', './img/scare/eye_bleed_bw.jpg'];
  function warm(url) { return loadImg(url).then((ok) => { if (ok) { const im = new Image(); im.src = url; if (im.decode) im.decode().catch(() => {}); } return ok; }); }
  ui.scare = {
    preload(list) {
      const sq = (root.innerWidth || 1280) < (root.innerHeight || 720) * 1.05;
      for (const x of (list == null ? (WW.safeMode ? ['void', 'void_tears'] : SCARE_SET) : [].concat(list))) if (x) {
        const u = scareUrl(scareName(x));
        warm(sq && /\/img\/scare\/(?:real|tilt|smile|void)(?:_tears)?\.jpg$/.test(u) ? u.replace(/\.jpg$/, '_sq.jpg') : u);
      }
    },
    async flash(src, o = {}) {
      emit('ui:stimulus', { kind: 'scare' });
      if (src && typeof src === 'object' && !o.ms && !o.shake) { o = src; src = null; }
      src = scareName(src);
      let url = scareUrl(src);
      if (o.tears && !/[./]/.test(src)) { const tu = scareUrl(src + '_tears'); if (await loadImg(tu)) url = tu; }
      const narrow = (root.innerWidth || 1280) < (root.innerHeight || 720) * 1.05;
      if (narrow && typeof url === 'string' && /\/img\/scare\/[^/]+\.(?:jpe?g|png)(\?.*)?$/.test(url) && !/_sq\.(?:jpe?g|png)/.test(url)) {
        const su = url.replace(/\.(jpe?g|png)(\?.*)?$/, '_sq.$1$2'); if (await loadImg(su)) url = su;
      }
      const fit = narrow ? 'contain' : 'cover';
      const ms = o.ms != null ? o.ms : 150;
      const safe = !!WW.safeMode;
      if (WW.fx && WW.fx.hit && !o.legacy) {
        emit('ui:scare', { src, ms, safe, via: 'fx' });
        const h = WW.fx.hit({ image: url, imageFit: fit, ms, motion: o.shake ? 'shake' : null, after: 'snap', sound: o.sound, lead: o.lead });
        return h.done.then(() => undefined);
      }
      const img = scareEl.firstChild;
      if (!(await loadImg(url))) { emit('ui:scare', { src, missing: true }); return; }
      img.src = url; img.style.objectFit = fit;
      scareEl.className = 'scare' + (safe ? ' is-safe' : '') + (o.shake && !safe ? ' is-shake' : '');
      scareEl.hidden = false;
      emit('ui:scare', { src, ms, safe });
      return new Promise((res) => setTimeout(() => { scareEl.hidden = true; scareEl.className = 'scare'; res(); }, ms));
    },
  };

  // ================================================================ 破框抠图
  const cutMetaP = fetch(_.asset('img/scare/cutouts.json')).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  let cutCur = null;
  const cutUrl = (k) => _.asset('img/scare/' + k + '.png');
  ui.cutout = {
    preload() { cutMetaP.then((m) => { for (const k of Object.keys(m)) if (WW.safeMode || !/_void$/.test(k)) loadImg(cutUrl(k)); }); },
    async show(name = 'peek_side', target = '#player', o = {}) {
      emit('ui:stimulus', { kind: 'cutout' });
      const meta = await cutMetaP;
      const key = o.void && WW.safeMode && meta[name + '_void'] ? name + '_void' : name;
      const m = meta[key];
      const tg = typeof target === 'string' ? doc.querySelector(target) : target;
      if (!m || !tg || !(await loadImg(cutUrl(key)))) { emit('ui:cutout', { name, missing: true }); return false; }
      ui.cutout.hide();
      const r = tg.getBoundingClientRect(), sx = root.scrollX, sy = root.scrollY;
      const [iw, ih] = m.size, at = o.at != null ? o.at : 0.5;
      const kind = name.replace(/_void$/, '');
      const edge = kind === 'peek_side' ? (o.edge === 'left' ? 'left' : 'right') : 'top';
      let w, h, L, T;
      if (kind === 'peek_top') { w = o.size || Math.min(r.width * 0.36, 380); h = w * ih / iw; L = r.left + r.width * at - w / 2; T = r.top - h; }
      else if (kind === 'peek_side') { h = o.size || Math.min(r.height * 0.92, 620); w = h * iw / ih; T = Math.max(r.top, Math.min(r.bottom - h, r.top + r.height * at - h / 2)); L = edge === 'left' ? r.left - w : r.right; }
      else { w = o.size || Math.max(64, r.width * 0.11); h = w * ih / iw; L = r.left + r.width * at - w / 2; T = r.top - h * (m.edge_y != null ? m.edge_y : 0.376); }
      const safe = !!WW.safeMode;
      const img = el('img', { src: cutUrl(key), alt: '' });
      const box2 = el('div', { class: 'cutout cut-' + kind.replace('_', '-') + ' is-' + edge + (safe ? ' is-safe' : ''), 'aria-hidden': 'true',
        style: { left: (L + sx) + 'px', top: (T + sy) + 'px', width: w + 'px', height: h + 'px' } }, el('span', {}, img));
      doc.body.append(box2);
      const ms = o.ms != null ? o.ms : 2400;
      emit('ui:cutout', { name: key, ms, edge, safe });
      return new Promise((res) => {
        const cur = cutCur = { box: box2, res, t: 0 };
        requestAnimationFrame(() => requestAnimationFrame(() => box2.classList.add('is-in')));
        cur.t = setTimeout(() => {
          box2.classList.remove('is-in');
          cur.t = setTimeout(() => { box2.remove(); if (cutCur === cur) cutCur = null; res(true); }, safe ? 700 : 360);
        }, ms + (safe ? 700 : 420));
      });
    },
    hide() { const c = cutCur; if (!c) return; cutCur = null; clearTimeout(c.t); c.box.remove(); c.res(true); },
  };

  // ---------------------------------------------------------------- 头像、表情、粉丝作品的「坏掉的」版本
  const xCache = new Map();
  const UI_X_AVATARS = new Set(['av-cat', 'av-chair', 'av-cocoa', 'av-default', 'av-lamp', 'av-star', 'av-umbrella', 'av-xiaoman', 'av-yehang', 'av-zaima', 'av-zhishi']);
  function xVariant(url) {
    if (xCache.has(url)) return xCache.get(url);
    const m = /^(.*?)(\.(?:svg|png|jpe?g|webp))(\?.*)?$/i.exec(url);
    let p;
    if (!m) p = Promise.resolve(null);
    else {
      const uiMatch = /\/img\/ui\/(av-[a-z0-9-]+)$/i.exec(m[1]);
      if (uiMatch) {
        const avBase = uiMatch[1].toLowerCase();
        if (avBase === 'av-her' || avBase === 'av-her-eye' || avBase === 'av-her-closed') {
          const target = m[1].replace(/av-her(?:-(?:eye|closed))?$/i, avBase === 'av-her-eye' ? 'av-her-eye_x' : 'av-her_x') + '.svg';
          p = loadImg(target).then((ok) => (ok ? target : null));
        } else if (UI_X_AVATARS.has(avBase)) {
          const target = m[1] + '_x.png';
          p = loadImg(target).then((ok) => (ok ? target : null));
        } else {
          p = Promise.resolve(null);
        }
      } else {
        const cands = [m[1] + '_x' + m[2]];
        if (!/\.png$/i.test(m[2]) && !/\/img\/fanart\//i.test(m[1])) cands.push(m[1] + '_x.png');
        p = (async () => { for (const c of cands) if (await loadImg(c)) return c; return null; })();
      }
    }
    xCache.set(url, p);
    return p;
  }
  async function corruptImgs(imgs, ms, cls) {
    const list = [...imgs].filter((im) => !im.dataset.xOrig);
    await Promise.all(list.map(async (im) => {
      const orig = im.getAttribute('src');
      if (!orig) return;
      im.dataset.xOrig = orig;
      const x = await xVariant(im.src);
      if (x) im.setAttribute('src', x); else im.classList.add(cls);
    }));
    setTimeout(() => {
      for (const im of list) {
        if (im.dataset.xOrig) { if (im.classList.contains(cls)) im.classList.remove(cls); else im.setAttribute('src', im.dataset.xOrig); delete im.dataset.xOrig; }
      }
    }, ms);
    return list.length;
  }
  const avatarUrlsOf = (user) => {
    user = user;
    const u = new Set([_.avatarUrl(null, user)]);
    if (user === t('host')) { u.add(_.asset('img/ui/av-her.svg')); u.add(_.asset('img/ui/av-her-eye.svg')); }
    for (const m of (ui.members && ui.members.list ? ui.members.list() : [])) if (m.name === user && m.avatar) u.add(_.avatarUrl(m.avatar, user));
    return u;
  };
  if (ui.chat) {
    ui.chat.corruptAvatar = function (user, ms = 2000) {
      user = user;
      const me = (WW.director && WW.director.st && WW.director.st.name) || (ui.chat.self && ui.chat.self().name) || '';
      if (me && user === me) return 0;
      const urls = avatarUrlsOf(user);
      const mine = (im) => im.closest('.msg.is-self, .dlg-nick') || (me && im.closest('[data-name], [data-user]') && (im.closest('[data-name], [data-user]').dataset.name || im.closest('[data-name], [data-user]').dataset.user) === me);
      const imgs = [...doc.querySelectorAll('img')].filter((im) => (urls.has(im.getAttribute('src')) || urls.has(im.src)) && !mine(im));
      emit('ui:corrupt', { what: 'avatar', user, ms });
      return corruptImgs(imgs, ms, 'av-corrupt');
    };
    ui.chat.corruptEmotes = function (ms = 2000) {
      const imgs = [...doc.querySelectorAll('img')].filter((im) => /\/img\/emotes\/[^/]+\.png/.test(im.src) && !/_x\.png/.test(im.src));
      emit('ui:corrupt', { what: 'emotes', ms });
      return corruptImgs(imgs, ms, 'emo-corrupt');
    };
  }
  let faOn = false;
  if (ui.fanart) ui.fanart.corrupt = (on) => { faOn = !!on; emit('ui:corrupt', { what: 'fanart', on: faOn }); return faOn; };
  doc.addEventListener('mouseover', async (e) => {
    if (!faOn) return;
    const im = e.target.closest && e.target.closest('.fa-pic img');
    if (!im || im.dataset.xOrig) return;
    const orig = im.getAttribute('src');
    const x = await xVariant(im.src);
    if (!x || !faOn) return;
    im.dataset.xOrig = orig;
    im.setAttribute('src', x);
    const back = () => { if (im.dataset.xOrig) { im.setAttribute('src', im.dataset.xOrig); delete im.dataset.xOrig; } };
    (im.closest('.fa') || im).addEventListener('mouseleave', back, { once: true });
  });

  // ================================================================ 青少年模式 / 同桌模式弹窗
  sys.youth = function (o = {}) {
    if (_.gameBusy && _.gameBusy()) return _.afterGame().then(() => sys.youth(o));
    const mate = !!o.tablemate;
    const dlg = el('div', { class: 'dlg-youth' + (mate ? ' is-mate' : ''), 'aria-labelledby': 'yt-h' });
    const art = el('div', { class: 'yt-art', 'aria-hidden': 'true' });
    if (ui.mascot) art.append(ui.mascot.el(150)); else art.innerHTML = YOUTH_ART;
    const h = el('h2', { id: 'yt-h', text: (o.title || t(mate ? 'mateTitle' : 'youthTitle')) });
    const p = el('p', { class: 'yt-t', text: (o.text || t(mate ? 'mateText' : 'youthText')) });
    const enter = mate ? el('button', { class: 'btn btn-primary yt-ok yt-same', type: 'button', text: t('youthOk') })
      : el('button', { class: 'yt-link', type: 'button', html: esc(t('youthEnter')) + icon('chev-r') });
    const ok = el('button', { class: 'btn btn-primary yt-ok' + (mate ? ' yt-same' : ''), type: 'button', text: t('youthOk') });
    const feat = mate ? el('div', { class: 'yt-feat' },
      el('div', { class: 'yt-feat-row', html: icon('eye') + `<span>${esc(t('mateScreen')).replace('，', '，<br>')}</span>` }),
      el('label', { class: 'yt-feat-opt', 'aria-disabled': 'true', title: t('mateShareOff') }, el('span', { html: icon('webfull') }), el('span', { text: t('mateShare') }), el('small', { text: t('mateShareOff') }), el('input', { type: 'checkbox', disabled: true }), el('span', { class: 'sw' }))) : null;
    if (mate) dlg.append(art, h, p, feat, el('div', { class: 'yt-pair' }, enter, ok));
    else dlg.append(art, h, p, enter, ok);
    let resolve, done = false, m = null;
    const pr = new Promise((r) => { resolve = r; });
    function finish(v, btn) {
      if (done) return;
      done = true;
      if (m) _.modal.close(m, v);
      if (v === 'youth' && ui.toast) ui.toast(t('youthOn'));
      emit('ui:youth', { tablemate: mate, action: v, button: btn });
      resolve(v);
    }
    enter.addEventListener('click', () => finish(mate ? 'ok' : 'youth', 0));
    ok.addEventListener('click', () => finish('ok', 1));
    m = _.modal.open('youth', dlg, { backdropClose: false, focus: ok, onClose: () => finish('close') });
    emit('ui:youth', { tablemate: mate, action: 'show' });
    return pr;
  };
  const YOUTH_ART = '<svg viewBox="0 0 120 96" width="120" height="96"><circle cx="60" cy="50" r="40" fill="#f4e8ec"/><path d="M60 20l26 9v19c0 17-11 28-26 33-15-5-26-16-26-33V29z" fill="#fff" stroke="#955b6d" stroke-width="3" stroke-linejoin="round"/><path d="M60 64V44" stroke="#5c914b" stroke-width="3" stroke-linecap="round"/><path d="M60 50c-1-7-6-11-13-11 0 7 5 12 13 11zM60 46c1-7 6-11 13-11 0 7-5 12-13 11z" fill="#5c914b"/></svg>';

  // ================================================================ 浏览器通知
  const N = root.Notification;
  ui.notifyState = () => (!N || root.isSecureContext === false ? 'unsupported' : N.permission);
  const notify = (ui.notify = {});
  const tips = new Set();
  function paintTips() { for (const f of tips) f(); }
  notify.request = function () {
    const st0 = ui.notifyState();
    if (st0 !== 'default') { paintTips(); return Promise.resolve(st0); }
    let p;
    try { p = N.requestPermission(); } catch (e) { p = null; }
    if (!p || typeof p.then !== 'function') p = new Promise((r) => { try { N.requestPermission(r); } catch (e) { r(N.permission); } });
    return p.then((res) => {
      const stN = res || ui.notifyState();
      if (stN === 'granted') {
        try {
          const n = new N(t('notifyTestTitle'), { body: t('notifyTestBody'), icon: _.asset('img/ui/favicon.svg'), tag: 'ww-notify-test', silent: true });
          n.onclick = () => { try { root.focus(); n.close(); } catch (e) { /* ignore */ } };
        } catch (e) { /* ignore */ }
      }
      paintTips();
      emit('ui:notify', { state: stN });
      return stN;
    }, () => { paintTips(); return ui.notifyState(); });
  };
  const UA = navigator.userAgent || '';
  const myBrowser = /MicroMessenger/i.test(UA) ? 'wechat' : /iPhone|iPad|iPod/.test(UA) ? 'iphone' : /Firefox\//.test(UA) ? 'firefox' : /Edg\/|Chrome\//.test(UA) ? 'chrome' : /Safari\//.test(UA) && /Mac/.test(UA) ? 'safari' : '';
  const myOs = /Windows/.test(UA) ? 'win' : /Mac OS X/.test(UA) && !/iPhone|iPad/.test(UA) ? 'mac' : '';
  notify.help = function () {
    _.modal.close('notify-help');
    const dlg = el('div', { class: 'dlg-nhelp', 'aria-labelledby': 'nh-h' });
    const x = el('button', { class: 'icon-btn nh-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    dlg.append(el('div', { class: 'nh-head' }, ui.mascot ? ui.mascot.el(36) : null, el('h2', { id: 'nh-h', text: t('nhTitle') }), x));
    const ul = el('ul', { class: 'nh-list' });
    for (const r of t('nhRows') || []) {
      const mine = r.k === myBrowser || (r.k === 'sys' && myOs);
      const li = el('li', { class: mine ? 'is-mine' : '' }, el('b', { text: r.name }));
      if (mine) li.append(el('span', { class: 'nh-you', text: t('nhYou') }));
      li.append(el('p', { text: r.k === 'sys' && myOs ? (myOs === 'mac' ? r.mac : r.win) : r.text }));
      ul.append(li);
    }
    dlg.append(ul, el('p', { class: 'nh-foot', text: t('nhFoot') }));
    const m = _.modal.open('notify-help', dlg, { backdropClose: true, focus: x });
    x.addEventListener('click', () => _.modal.close(m));
    emit('ui:notify', { help: true });
  };
  notify.tip = function () {
    const row = el('div', { class: 'nt-row' });
    const paint = () => {
      const stN = ui.notifyState();
      row.innerHTML = '';
      row.dataset.state = stN;
      row.append(el('span', { class: 'nt-ic', html: icon(stN === 'granted' ? 'bell-on' : 'bell') }));
      if (stN === 'granted') { row.append(el('span', { class: 'nt-t', html: esc(t('ntOn')) + icon('check') })); return; }
      if (stN === 'unsupported') { row.append(el('span', { class: 'nt-t', text: t('ntInpage') })); return; }
      if (stN === 'denied') {
        row.append(el('span', { class: 'nt-t', text: t('ntBlocked') }));
      } else {
        row.append(el('span', { class: 'nt-t', text: t('ntTip') }));
        const go = el('button', { class: 'nt-btn is-main', type: 'button', text: t('ntOpen') });
        go.addEventListener('click', (e) => { e.stopPropagation(); notify.request(); });
        row.append(go);
      }
      const where = el('button', { class: 'nt-btn', type: 'button', text: t('ntWhere') });
      where.addEventListener('click', (e) => { e.stopPropagation(); notify.help(); });
      row.append(where);
    };
    paint();
    tips.add(paint);
    return row;
  };
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) paintTips(); });
  try { if (navigator.permissions) navigator.permissions.query({ name: 'notifications' }).then((ps) => { ps.onchange = paintTips; }, () => {}); } catch (e) { /* ignore */ }

  // ================================================================ 页面里的通知
  const ipnQueue = [];
  let ipnCur = null, lastPingAt = 0;
  const relTime = (at) => {
    const d = Date.now() - (+at || Date.now());
    if (d < 60000) return '';
    const m = Math.floor(d / 60000);
    return m < 60 ? t('relMin', { n: m }) : t('relHour', { n: Math.floor(m / 60) });
  };
  function ipnPlace(box3) {
    const phone = root.matchMedia('(max-width: 760px)').matches;
    box3.classList.toggle('is-phone', phone);
    box3.style.left = box3.style.right = box3.style.top = box3.style.bottom = box3.style.width = '';
    const dock = ui.mini && ui.mini.rect ? ui.mini.rect() : null;
    if (dock) {
      if (!phone && dock.left > 340) {
        box3.style.width = '300px';
        box3.style.left = Math.round(dock.left - 312) + 'px';
        box3.style.bottom = Math.round(innerHeight - dock.bottom) + 'px';
      } else {
        const cap = doc.querySelector('#mini-dock .mini-cap:not([hidden])');
        const lift = cap ? cap.getBoundingClientRect().height + 6 : 0;
        box3.style.left = '10px'; box3.style.right = '10px';
        box3.style.bottom = Math.round(innerHeight - dock.top + 8 + lift) + 'px';
      }
      return;
    }
    if (phone) {
      box3.classList.add('is-top');
      box3.style.top = _.phoneTop() + 'px';
      box3.style.left = '10px'; box3.style.right = '10px';
      return;
    }
    const c = doc.getElementById('chat');
    const r = c && c.offsetParent ? c.getBoundingClientRect() : null;
    if (r && r.width > 200 && r.top < innerHeight - 160 && r.bottom > 160) {
      box3.style.left = Math.round(r.left + 10) + 'px';
      box3.style.width = Math.round(r.width - 20) + 'px';
      box3.style.top = Math.round(Math.max(12, r.top + 48)) + 'px';
    } else { box3.style.right = '20px'; box3.style.top = '72px'; box3.style.width = '320px'; }
  }
  function ipnShow(o, more) {
    if (ipnCur) ipnCur.close(true);
    const kind = ['mention', 'dm', 'system'].includes(o.kind) ? o.kind : 'system';
    const from = (o.from || '');
    const text = (o.text || '');
    const box3 = el('div', { class: 'ipn ipn-' + kind, role: 'status', 'aria-live': 'polite' });
    const head = el('div', { class: 'ipn-h' }, el('b', { text: from }));
    if (kind === 'mention') head.append(el('span', { text: t('ipnAt') }));
    else if (kind === 'dm') head.append(el('span', { text: t('ipnDm') }));
    const rel = o.at ? relTime(o.at) : '';
    if (rel || more) head.append(el('small', { text: [rel, more ? t('ipnMore', { n: more }) : ''].filter(Boolean).join(' · ') }));
    const x = el('button', { class: 'ipn-x', type: 'button', 'aria-label': t('ipnClose'), title: t('ipnClose'), html: icon('close') });
    box3.append(el('img', { class: 'ipn-av', src: _.avatarUrl(o.avatar || null, from), alt: '' }),
      el('div', { class: 'ipn-b' }, head, el('div', { class: 'ipn-t', text })), x);
    doc.body.append(box3);
    ipnPlace(box3);
    requestAnimationFrame(() => requestAnimationFrame(() => box3.classList.add('is-in')));
    const ms = o.ms != null ? o.ms : 6000;
    let timer = setTimeout(() => cur.close(), ms);
    const cur = ipnCur = {
      close(now) {
        if (cur.done) return; cur.done = true;
        clearTimeout(timer); if (ipnCur === cur) ipnCur = null;
        root.removeEventListener('resize', re); root.removeEventListener('scroll', re, true);
        if (now) { box3.remove(); return; }
        box3.classList.remove('is-in'); setTimeout(() => box3.remove(), 260);
      },
    };
    const re = () => ipnPlace(box3);
    root.addEventListener('resize', re); root.addEventListener('scroll', re, { passive: true, capture: true });
    box3.addEventListener('mouseenter', () => clearTimeout(timer));
    box3.addEventListener('mouseleave', () => { clearTimeout(timer); timer = setTimeout(() => cur.close(), 2500); });
    x.addEventListener('click', (e) => { e.stopPropagation(); cur.close(); });
    box3.addEventListener('click', () => { cur.close(); try { if (typeof o.onClick === 'function') o.onClick(); } catch (e) { console.warn('[ui] inpageNotify onClick', e); } });
    const now = performance.now();
    if (now - lastPingAt > 4000) { lastPingAt = now; try { if (WW.audio && WW.audio.sfx) WW.audio.sfx('ping', { gain: -6 }); } catch (e) { /* ignore */ } }
    emit('ui:inpageNotify', { kind, from, text });
    return cur;
  }
  ui.inpageNotify = function (o = {}) {
    if (doc.hidden) {
      const q = { o: Object.assign({ at: Date.now() }, o), dead: false };
      ipnQueue.push(q);
      if (ui.titleMention && (o.kind === 'mention' || o.kind === 'dm')) ui.titleMention(true);
      return { close() { q.dead = true; } };
    }
    const h = ipnShow(o, +o.more || 0);
    return { close: () => h.close() };
  };
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) return;
    const live = ipnQueue.splice(0).filter((q) => !q.dead);
    if (!live.length) return;
    setTimeout(() => { const last = live[live.length - 1]; ipnShow(last.o, live.length - 1 + live.reduce((n, q) => n + (+q.o.more || 0), 0)); }, 700);
  });

  // ================================================================ 推荐直播间弹窗
  const popup = (ui.popup = {});
  let rr = null;
  popup.redroom = function (n = 1, o = {}) {
    emit('ui:stimulus', { kind: 'redroom' });
    if (rr) rr.done('replaced');
    n = Math.max(1, Math.min(3, +n || 1));
    const box3 = el('div', { class: 'rr rr-' + n, role: 'dialog', 'aria-label': t('rrHead') });
    const head = el('div', { class: 'rr-h' }, ui.mascot ? ui.mascot.el(30) : null, el('span', { text: t('rrHead') }));
    const x = el('button', { class: 'rr-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    head.append(x);
    const thumb = el('div', { class: 'rr-th' + (n === 3 ? ' is-dark' : '') });
    if (n < 3) thumb.style.backgroundImage = `url("${_.asset(isDay() ? 'img/room/room_day.jpg' : 'img/room/room_night.jpg')}")`;
    thumb.append(el('span', { class: 'rr-live', text: 'LIVE' }));
    const q = el('p', { class: 'rr-q' }, el('span', { text: (o.text || (n === 3 ? t('rrQ3') : t('rrQ'))) }));
    box3.append(head, thumb, q);
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    const cur = rr = {
      done(action) {
        if (rr !== cur) return;
        rr = null; box3.remove();
        if (action !== 'replaced') emit('ui:redroom', { n, action });
        resolve(action);
      },
    };
    if (n < 3) {
      const like = el('button', { class: 'btn btn-primary', type: 'button', text: o.like || t('rrLike') });
      const no = el('button', { class: 'btn', type: 'button', text: o.no || t('rrClose') });
      like.addEventListener('click', () => cur.done('like'));
      no.addEventListener('click', () => cur.done('close'));
      box3.append(el('div', { class: 'rr-a' }, no, like));
    }
    x.addEventListener('click', () => cur.done('close'));
    doc.body.append(box3);
    emit('ui:redroom', { n, action: 'show' });
    return p;
  };
  popup.redroom.close = () => { if (rr) rr.done('close'); };

  // ================================================================ 第二个鼠标
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  const ARROW = MAC
    ? '<svg viewBox="0 0 14 22" width="14" height="22"><path d="M1 1v16.2l3.9-3.7 2.6 6.1 2.4-1-2.6-6h5.4z" fill="#000" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>'
    : '<svg viewBox="0 0 13 20" width="13" height="20"><path d="M.5.5v15.8l3.8-3.7 2.7 6.4 2.3-1-2.6-6.2h5.3z" fill="#fff" stroke="#000" stroke-width="1" stroke-linejoin="miter"/></svg>';
  const gc = el('div', { class: 'ghost-cursor', hidden: true, 'aria-hidden': 'true', html: ARROW });
  doc.body.append(gc);
  const G = { x: -50, y: -50, on: false, vanish: true, run: 0, hoverEl: null };
  function place(x, y) { G.x = x; G.y = y; gc.style.transform = `translate(${x}px, ${y}px)`; }
  function ptOf(target) {
    if (!target) return null;
    if (Array.isArray(target)) return { x: +target[0], y: +target[1] };
    if (target.nodeType === 1) {
      const r = target.getBoundingClientRect();
      return { x: r.left + r.width * (0.38 + Math.random() * 0.24), y: r.top + r.height * (0.4 + Math.random() * 0.2) };
    }
    return { x: +target.x, y: +target.y };
  }
  function playerCenter() {
    const P = doc.getElementById('player');
    const r = P ? P.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    return { x: r.left + r.width * 0.55, y: r.top + r.height * 0.55 };
  }
  function vanish() {
    if (!G.on) return;
    G.run++; G.on = false; gc.hidden = true;
    unhover();
    emit('ui:ghost', { action: 'vanish' });
  }
  root.addEventListener('pointermove', (e) => { if (G.on && G.vanish && e.isTrusted && e.pointerType === 'mouse') vanish(); }, { passive: true, capture: true });
  function fire(elm, type, x, y) { try { elm.dispatchEvent(new MouseEvent(type, { bubbles: type !== 'mouseenter' && type !== 'mouseleave', cancelable: true, clientX: x, clientY: y, view: root })); } catch (e) { /* ignore */ } }
  function unhover() {
    const h = G.hoverEl; G.hoverEl = null;
    if (!h) return;
    h.classList.remove('ghost-hover');
    fire(h, 'mouseout', G.x, G.y); fire(h, 'mouseleave', G.x, G.y);
  }
  const ghost = (ui.ghostCursor = {
    touch: isTouch,
    show(x, y, o = {}) {
      if (isTouch()) return false;
      const p = x == null ? playerCenter() : { x: +x, y: +y };
      G.vanish = o.vanishOnMove !== false;
      place(p.x, p.y); gc.hidden = false; G.on = true; gc.classList.remove('is-down');
      emit('ui:ghost', { action: 'show' });
      return true;
    },
    moveTo(target, ms = 900) {
      if (isTouch()) return Promise.resolve(false);
      const to = ptOf(target);
      if (!to) return Promise.resolve(false);
      if (!G.on) ghost.show();
      const run = ++G.run;
      const from = { x: G.x, y: G.y };
      const bend = (Math.random() - 0.5) * 0.35;
      const cx = (from.x + to.x) / 2 + (to.y - from.y) * bend, cy = (from.y + to.y) / 2 - (to.x - from.x) * bend;
      const t0 = performance.now();
      return new Promise((res) => {
        function step(now) {
          if (run !== G.run || !G.on) return res(false);
          const k = Math.min(1, (now - t0) / Math.max(1, ms));
          const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          const x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * cx + e * e * to.x;
          const y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * cy + e * e * to.y;
          place(x, y);
          if (k < 1) requestAnimationFrame(step); else res(true);
        }
        requestAnimationFrame(step);
      });
    },
    async hover(elm, ms = 1400) {
      if (!elm || isTouch()) return false;
      const ok = await ghost.moveTo(elm, 850);
      if (!ok) return false;
      unhover();
      G.hoverEl = elm;
      elm.classList.add('ghost-hover');
      fire(elm, 'mouseover', G.x, G.y); fire(elm, 'mouseenter', G.x, G.y);
      emit('ui:ghost', { action: 'hover' });
      await sleep(ms);
      if (G.hoverEl === elm) unhover();
      return G.on;
    },
    async click(elm, o = {}) {
      if (!elm) return false;
      if (isTouch()) { const p = ptOf(elm); ghost.tap(p.x, p.y); await sleep(160); elm.click(); emit('ui:ghost', { action: 'click', touch: true }); return true; }
      const ok = await ghost.moveTo(elm, o.ms || 800);
      if (!ok) return false;
      unhover();
      G.hoverEl = elm; elm.classList.add('ghost-hover');
      await sleep(o.wait != null ? o.wait : 380);
      if (!G.on) return false;
      gc.classList.add('is-down');
      fire(elm, 'mousedown', G.x, G.y);
      await sleep(110);
      gc.classList.remove('is-down');
      fire(elm, 'mouseup', G.x, G.y);
      elm.click();
      setTimeout(() => { if (G.hoverEl === elm) unhover(); }, 500);
      emit('ui:ghost', { action: 'click' });
      return true;
    },
    tap(x, y) {
      const r = el('i', { class: 'ghost-tap', 'aria-hidden': 'true' });
      r.style.left = x + 'px'; r.style.top = y + 'px';
      doc.body.append(r);
      setTimeout(() => r.remove(), 650);
      emit('ui:ghost', { action: 'tap' });
    },
    hide() { G.run++; G.on = false; gc.hidden = true; unhover(); },
    isOn: () => G.on,
  });

  // ================================================================ 夜间模式 / 黑屏 / 缩小页边眼睛
  ui.nightMode = function (on) {
    on = !!on;
    de.classList.toggle('night-mode', on);
    emit('ui:night', { on });
    return on;
  };
  ui.nightMode.isOn = () => de.classList.contains('night-mode');

  const bo = el('div', { id: 'blackout', hidden: true, 'aria-hidden': 'true' }, el('p', { class: 'bo-t' }));
  doc.body.append(bo);
  let boT = 0;
  ui.blackout = function (on, o = {}) {
    clearTimeout(boT);
    const tx = bo.querySelector('.bo-t');
    if (!on) { bo.hidden = true; de.classList.remove('is-blackout'); tx.classList.remove('is-on'); emit('ui:blackout', { on: false }); return; }
    tx.textContent = (o.text || '');
    tx.classList.remove('is-on');
    tx.classList.toggle('is-sys', o.tone === 'system' || /移出直播间/.test(o.text || ''));
    bo.hidden = false;
    de.classList.add('is-blackout');
    if (o.text) boT = setTimeout(() => tx.classList.add('is-on'), o.delay != null ? o.delay : 2000);
    emit('ui:blackout', { on: true });
  };
  ui.blackout.isOn = () => !bo.hidden;

  const baseDpr = root.devicePixelRatio || 1;
  const eyes = el('div', { class: 'zoom-eyes', hidden: true, 'aria-hidden': 'true' });
  doc.body.append(eyes);
  let eyesOn = false, blinkT = 0;
  function eyeEl(side, topPct) {
    const e = el('i', { class: 'ze ze-' + side });
    e.style.top = topPct + '%';
    return e;
  }
  function layoutEyes() {
    const wrap = doc.querySelector('#app .wrap');
    const cw = wrap ? wrap.getBoundingClientRect().width : 1600;
    const margin = (innerWidth - cw) / 2;
    if (margin < 130) { eyes.hidden = true; return false; }
    eyes.style.setProperty('--mx', Math.round(margin / 2) + 'px');
    eyes.style.setProperty('--ew', Math.round(Math.min(200, margin * 0.62)) + 'px');
    eyes.hidden = false;
    return true;
  }
  function blink() {
    clearTimeout(blinkT);
    if (!eyesOn) return;
    const all = eyes.querySelectorAll('.ze');
    const pick = all[Math.floor(Math.random() * all.length)];
    if (pick) { pick.classList.add('is-shut'); setTimeout(() => pick.classList.remove('is-shut'), 170); }
    blinkT = setTimeout(blink, 2400 + Math.random() * 3600);
  }
  function checkZoom() {
    const stage = +de.dataset.stage || 0;
    const late = stage >= 3 || de.classList.contains('story-ended');
    const want = late && (root.devicePixelRatio || 1) < baseDpr * 0.8;
    if (want && !eyesOn) {
      eyes.innerHTML = '';
      eyes.append(eyeEl('l', 22), eyeEl('r', 30), eyeEl('l', 64), eyeEl('r', 71));
      if (!layoutEyes()) return;
      eyesOn = true; blink();
      emit('ui:zoomeyes', { on: true, dpr: root.devicePixelRatio, base: baseDpr });
    } else if (want && eyesOn) layoutEyes();
    else if (!want && eyesOn) { eyesOn = false; eyes.hidden = true; clearTimeout(blinkT); emit('ui:zoomeyes', { on: false }); }
  }
  root.addEventListener('resize', checkZoom);
  _.on('story:stage', checkZoom);
  _.on('story:ended', checkZoom);
  _.on('story:climax', (e) => {
    if (!eyesOn || (e && e.phase === 'after')) return;
    const spots = [['l', 8], ['r', 12], ['l', 40], ['r', 48], ['l', 84], ['r', 88], ['l', 54], ['r', 6]];
    spots.forEach(([side, top], i) => setTimeout(() => { if (eyesOn) eyes.append(eyeEl(side, top)); }, 600 + i * 900));
    emit('ui:zoomeyes', { on: true, more: true });
  });
})(window);
