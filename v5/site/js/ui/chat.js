// 弹幕区：置顶、在线名单、消息列表（自动滚动、有新消息、往上翻历史、日期分隔）、正在输入、
// 本地提示、输入框、表情、免费礼物、点赞。WW.ui.chat / WW.ui.viewers / WW.ui.likes。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;

  const box = doc.getElementById('chat');
  const chat = (ui.chat = ui.chat || {});
  const viewers = (ui.viewers = ui.viewers || {});

  // ---------------------------------------------------------------- 名字颜色
  const NAME_COLORS = { '夜航': '#3f8f8a', '芝士焗饭': '#d9822b', '小满': '#5f9a4c', '27': '#8a8a8a' };
  const PALETTE = ['#7a6fb0', '#b0687a', '#4f86a8', '#a0794a', '#6b9a7c', '#b4705a', '#8a7a5a', '#5f7fa0'];
  _.nameColor = function (name, c) {
    if (c) return c;
    if (NAME_COLORS[name]) return NAME_COLORS[name];
    let h = 0; for (const ch of String(name || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return PALETTE[h % PALETTE.length];
  };

  // ---------------------------------------------------------------- 自己（玩家）
  const self = { name: null, avatar: 'default', badge: null, tag: null, title: null, folded: false, mark: !!_.get('eyeMark', false) };
  // setSelf({name, avatar, badge, tag, folded})：只改传进来的字段。badge 之后自己发的弹幕都带（比如送过热可可以后「雾里 Lv.1」）
  //   tag：名字后面一个灰色小标签（导演：被移出过一次以后「被移出过」）；null/'' 去掉
  //   folded：自己的弹幕折叠成「该用户多次被移出 消息已折叠」，原文小字灰色留在下面（自己还看得见自己说了什么）。只是样子，照常发出去
  //   已经在列表里的自己那几行跟着一起改
  //   title：图鉴（dex.js）收到 75% 以后的称号「赤石英雄」，名字后面一个小牌子；只加在之后发的弹幕上（之前的不重画）
  chat.setSelf = function ({ name, avatar, badge, tag, title, folded } = {}) {
    if (title !== undefined) self.title = title ? String(title) : null;
    if (name != null) self.name = String(name);
    if (avatar != null) self.avatar = avatar || 'default';
    if (badge !== undefined) self.badge = badge || null;
    let restyle = false;
    if (tag !== undefined && (tag || null) !== self.tag) { self.tag = tag ? String(tag) : null; restyle = true; }
    if (folded !== undefined && !!folded !== self.folded) { self.folded = !!folded; restyle = true; }
    if (restyle && typeof restyleSelf === 'function') restyleSelf();
    if (typeof paintMe === 'function') paintMe();
  };
  chat.self = () => Object.assign({}, self);
  // 说过话的人（@ 小名单、自己那行的 @ 高亮用）：名字 → {avatar, at}，新的在后
  const REGULARS = ['夜航', '芝士焗饭', '小满', '27'];
  const seenUsers = new Map();
  function noteUser(m) {
    if (!m || m.self || m.kind === 'self' || !m.user) return;
    if (['system', 'notice', 'recall', 'gift', 'join'].includes(m.kind)) return;
    seenUsers.delete(m.user);
    seenUsers.set(m.user, { avatar: m.avatar || null, at: Date.now(), anon: !!m.anon });
    if (seenUsers.size > 80) seenUsers.delete(seenUsers.keys().next().value);
  }
  // 干掉的暗红色印子（取名时撞上眼睛以后，从此一直在你的头像下沿）
  chat.setMark = function (on) {
    self.mark = !!on; _.set('eyeMark', self.mark);
    for (const av of _.$$('.msg.is-self .m-av')) {
      const m = av.querySelector('.mark');
      if (self.mark && !m) av.append(el('span', { class: 'mark', 'aria-hidden': 'true' }));
      if (!self.mark && m) m.remove();
    }
  };

  // ---------------------------------------------------------------- 文本：转义、@ 名字高亮、表情
  const EMO = () => t('emotes') || [];
  function emoteHtml(name) {
    const e = EMO().find((x) => x.name === name);
    if (!e) return null;
    const src = _.asset('img/emotes/' + e.key + '.png');
    // 表情图还没画好时，用一个小块代替
    return `<img class="emo" src="${src}" alt="[${esc(name)}]" title="${esc(name)}" onerror="this.outerHTML=WW.ui._.emoPh('${esc(name)}')">`;
  }
  _.emoPh = (name) => `<span class="emo-ph"><img src="${_.avatarUrl('her')}" alt="">${esc(name)}</span>`;
  _.richText = function (text, opts = {}) {
    let s = esc(text);
    s = s.replace(/\[([^\[\]\s]{1,4})\]/g, (m, n) => emoteHtml(n) || m);
    const me = opts.selfName === undefined ? self.name : opts.selfName;
    const names = ['新来的'].concat(me && me.length ? [me] : []).map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // 「@新来的」只在带 @ 时算；你的名字带不带 @ 都标出来
    const re = new RegExp('[@＠](?:' + names.join('|') + ')' + (me && me.length ? '|' + names[names.length - 1] : ''), 'g');
    s = s.replace(re, (m) => `<mark class="mention">${m}</mark>`);
    // 自己发的：@ 了聊天里的谁（雾雾、常驻、刚说过话的人）也标出来
    if (opts.atNames && opts.atNames.length) {
      const an = opts.atNames.filter((n) => n && n !== me).sort((a, b) => b.length - a.length).map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (an.length) s = s.replace(new RegExp('(^|[^>])([@＠](?:' + an.join('|') + '))', 'g'), (m, pre, at) => pre + `<mark class="mention">${at}</mark>`);
    }
    return s;
  };

  // ---------------------------------------------------------------- @你
  // 一条现场弹幕是不是在叫你：带「@你的名字」，或者「@新来的」（常驻在你取名前后都这么叫你），或者显式标了 mention / to
  const NO_AT = ['system', 'notice', 'recall', 'deleted', 'join', 'gift', 'self'];
  function mentionsMe(m) {
    if (!m || m.self || NO_AT.includes(m.kind)) return false;
    if (m.mention === true || (m.to && (m.to === 'me' || m.to === self.name))) return true;
    const tx = String(m.text || m.caption || '');
    if (!/[@＠]/.test(tx)) return false;
    if (/[@＠]新来的/.test(tx)) return true;
    return !!(self.name && (tx.includes('@' + self.name) || tx.includes('＠' + self.name)));
  }
  chat.mentionsMe = mentionsMe;
  // 通知里只放正文：开头那个「@新来的 」去掉
  const stripAt = (tx) => String(tx || '').replace(new RegExp('^\\s*[@＠](?:新来的' + (self.name ? '|' + self.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '') + ')[\\s，,：:]*'), '') || String(tx || '');

  // ---------------------------------------------------------------- 一条消息
  // msg = {user, text, kind, time, color, badge, avatar, self}
  // kind: viewer | her | self | system | qbox | gift | recall | deleted | notice | photo | clip
  //   photo: {user, src, caption?, time}  缩略图，点开看大图（发 chat:photo {src}）
  //   clip:  {user, title, dur, cover, clipId}  切片分享卡，点开发 chat:clip {clipId}
  //   fu:    {user, fwd?, self?}  转发符（js/yinqi.js）：她发的是整张；fwd 是「谁 转发了这条消息」+ 一张小的
  const FU_SVG = '<svg viewBox="0 0 46 60" aria-hidden="true"><g fill="none" stroke="#b5121a" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 3.5h40v53H3z" stroke-width="1.5"/><path d="M5.6 6h34.8v48H5.6z" stroke-width=".5"/>' +
    '<path d="M17 10.5h12M23 9v5.5M18.5 14.5l4.5 2 4.5-2" stroke-width="1.3"/>' +
    '<path d="M23 38.5c-5 1.5-8 3.6-3.6 5.1s9.4.6 3.8 3.4-7.8 2.6-2 4.3" stroke-width="1.4"/><path d="M13 45.5c2-1 3-.2 2.6 1.3M33 45.5c-2-1-3-.2-2.6 1.3" stroke-width="1.1"/></g></svg>';
  function fuCard(mini) {
    const eye = WW.meta && WW.meta.sigil ? WW.meta.sigil(128) : null;
    const fu = el('span', { class: 'fu-fu', html: FU_SVG });
    if (eye) { const e = el('span', { class: 'fu-eye' }); e.style.setProperty('--eye', `url("${eye}")`); fu.append(e); }
    return el('span', { class: 'm-fu' + (mini ? ' is-mini' : ''), role: 'img', 'aria-label': '转发此符 保你平安' },
      el('span', { class: 'fu-paper' }, el('span', { class: 'fu-t', text: '转发此符' }), fu, el('span', { class: 'fu-t', text: '保你平安' }), el('span', { class: 'fu-s', text: '不转的人今晚别关灯' })));
  }
  _.renderMsg = function (m, opts = {}) {
    const kind = m.kind || (m.self ? 'self' : 'viewer');
    const row = el('div', { class: 'msg k-' + kind });
    if (kind === 'fu' && m.fwd) {
      row.classList.add('is-fwd');
      const av = el('img', { src: _.avatarUrl(m.avatar || (m.self ? self.avatar : null), m.user || ''), alt: '' });
      row.append(el('div', { class: 'm-body' }, el('span', { class: 'm-fwd' }, av, el('b', { text: m.self ? '你' : (m.user || '') }), el('span', { text: '转发了这条消息' })), fuCard(true)));
      return row;
    }
    if (kind === 'system' || kind === 'recall') {
      const text = m.text != null && kind === 'system' ? m.text : kind === 'recall' ? (m.text || t('recall', { user: m.user || '' })) : '';
      row.append(el('div', { class: 'm-body', text }));
      return row;
    }
    if (kind === 'notice') {
      row.append(el('div', { class: 'm-body', html: icon('qmark') + `<span>${esc(m.text)}</span>` }));
      return row;
    }
    const isSelf = !!m.self || kind === 'self';
    const isHer = kind === 'her' || ((kind === 'qbox' || kind === 'photo' || kind === 'clip' || kind === 'fu') && (m.user === t('host') || m.her));
    if (isSelf) row.classList.add('is-self');
    if (isHer) row.classList.add('is-her');
    row.append(el('span', { class: 'm-time', text: _.timeLabel(m.time) }));
    const name = m.user || (isHer ? t('host') : isSelf ? self.name || '' : '');
    const av = el('span', { class: 'm-av' }, el('img', { src: _.avatarUrl(m.avatar || (isSelf ? self.avatar : isHer ? 'her' : null), name), alt: '', loading: 'lazy', decoding: 'async' }));
    if (isSelf && (opts.mark != null ? opts.mark : self.mark)) av.append(el('span', { class: 'mark', 'aria-hidden': 'true' }));
    row.append(av);
    const body = el('div', { class: 'm-body' });
    let head = '';
    const badge = m.badge || (isSelf ? self.badge : null);
    if (isHer) head += `<span class="tag-host">${esc(t('hostTag'))}</span>`;
    else if (badge) head += _.badgeHtml(badge);
    const stag = isSelf ? (opts.selfTag !== undefined ? opts.selfTag : self.tag) : null;
    if (name && kind !== 'gift') head += `<span class="m-name" data-user="${esc(name)}" style="color:${esc(isHer ? '' : _.nameColor(name, m.color))}">${esc(name)}</span>` + (isSelf && self.title && opts.selfTitle !== false ? `<span class="m-title">${esc(self.title)}</span>` : '') + (stag ? `<span class="m-stag">${esc(stag)}</span>` : '') + `<span class="m-sep">：</span>`;
    const fold = isSelf && (opts.folded !== undefined ? opts.folded : self.folded) && !['gift', 'qbox', 'photo', 'clip', 'deleted', 'fu'].includes(kind);
    if (kind === 'qbox') {
      const q = String(m.text || '').replace(/^（提问箱）问：/, '');
      body.innerHTML = (name ? head : '') + `<span class="m-qbox">${icon('mail')}<em>${esc(t('qboxAsk'))}</em>${esc(q)}</span>`;
    } else if (kind === 'gift') {
      const txt = (m.text || t('giftLine', { user: name, gift: m.gift || t('cocoa'), n: m.count || 1 })).replace(/\s+×/, '×');
      body.innerHTML = (m.badge ? _.badgeHtml(m.badge) : '') + icon('cocoa') + `<span class="m-text">${esc(txt)}</span>`;
    } else if (kind === 'photo') {
      body.innerHTML = head + (m.caption || m.text ? `<span class="m-text">${_.richText(m.caption || m.text, opts)}</span>` : '');
      const btn = el('button', { class: 'm-photo', type: 'button', 'aria-label': t('photoOpen') }, el('img', { src: m.thumb || m.src, alt: m.caption || '', decoding: 'async' }));
      btn.addEventListener('click', (e) => { e.stopPropagation(); const r = btn.closest('.msg'); if (ui.lightbox) ui.lightbox.open({ src: m.src, caption: m.caption || m.text || '', user: name, time: m.time, id: r ? r.dataset.id : null }); });
      body.append(btn);
    } else if (kind === 'clip') {
      body.innerHTML = head + (m.text ? `<span class="m-text">${_.richText(m.text, opts)}</span>` : '');
      const cv = el('span', { class: 'cl-cv' });
      if (m.cover) cv.append(el('img', { src: m.cover, alt: '', decoding: 'async' }));
      cv.insertAdjacentHTML('beforeend', `<span class="cl-pl">${icon('play')}</span>`);
      if (m.dur) cv.append(el('span', { class: 'cl-dur tnum', text: m.dur }));
      const card = el('button', { class: 'm-clip', type: 'button', 'data-clip': m.clipId || '' }, cv,
        el('span', { class: 'cl-tx' }, el('span', { class: 'cl-t', text: m.title || '' }), el('span', { class: 'cl-s', html: icon('play-circle') + esc(m.sub || t('clipSub')) })));
      card.addEventListener('click', (e) => { e.stopPropagation(); emit('chat:clip', { clipId: m.clipId, title: m.title || '' }); });
      body.append(card);
    } else if (kind === 'fu') {
      body.innerHTML = head;
      body.append(fuCard(false));
    } else if (kind === 'deleted') {
      body.innerHTML = head + `<span class="m-text is-deleted">${esc(m.text || t('deleted'))}</span>`;
    } else if (fold) {
      // 平台把你的弹幕折叠了：别人看到的是一行灰字；你自己还看得见原文（小字、灰，像「仅自己可见」）
      row.classList.add('is-folded');
      body.innerHTML = head + `<span class="m-fold">${esc(t('chatFolded'))}</span><span class="m-fold-tx">${_.richText(m.text, opts)}</span>`;
    } else {
      const ro = isSelf && !opts.atNames && chat.atNames ? Object.assign({}, opts, { atNames: chat.atNames() }) : opts;
      body.innerHTML = head + `<span class="m-text">${_.richText(m.text, ro)}</span>`;
    }
    row.append(body);
    return row;
  };
  // 自己那几行重画一遍（setSelf 改了 tag / folded）；byId 在下面定义，初始化之前调到就什么都不做
  function restyleSelf() {
    let map; try { map = byId; } catch (e) { return; }
    for (const [id, cur] of map) {
      const m = cur && cur.msg; if (!m || !(m.self || m.kind === 'self') || !cur.el || !cur.el.isConnected) continue;
      const row = _.renderMsg(m);
      for (const a of cur.el.attributes) if (a.name !== 'class') row.setAttribute(a.name, a.value);
      for (const c of cur.el.classList) if (!/^(k-.*|is-self|is-folded|is-her)$/.test(c)) row.classList.add(c);
      cur.el.replaceWith(row); cur.el = row;
    }
  }

  // ---------------------------------------------------------------- 骨架
  box.innerHTML = '';
  const head = el('div', { class: 'chat-head' });
  const vwBtn = el('button', { class: 'vw-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'vw-panel' });
  head.append(el('h3', { html: icon('chat') + '<span>弹幕</span>' }), vwBtn);
  const vwPanel = el('div', { class: 'vw-panel', id: 'vw-panel', hidden: true, role: 'list' });
  const pin = el('div', { class: 'chat-pin', html: icon('pin') + `<span>${esc(t('pinned'))}</span>` });
  const bodyWrap = el('div', { class: 'chat-body' });
  const list = el('div', { class: 'chat-list', role: 'log', 'aria-live': 'off', tabindex: '0' });
  const empty = el('div', { class: 'chat-empty', text: t('chatEmpty') });
  const typingRow = el('div', { class: 'chat-typing', 'aria-live': 'polite' });
  const newBtn = el('button', { class: 'chat-new', type: 'button', hidden: true, html: icon('arrow-down') + esc(t('newMsgs')) });
  const atBtn = el('button', { class: 'chat-at', type: 'button', hidden: true, text: t('chatAt') });
  bodyWrap.append(list, empty, typingRow, atBtn, newBtn);

  const input = el('input', { type: 'text', placeholder: t('inputPh'), autocomplete: 'off', enterkeyhint: 'send', 'aria-label': t('inputPh') });
  const cc = el('span', { class: 'cc', text: '0/40' });
  const sendBtn = el('button', { class: 'ci-send', type: 'button', disabled: true, 'aria-label': t('send'), title: t('send'), html: icon('send') });
  const ciBox = el('div', { class: 'ci-box' }, input, cc, sendBtn);
  const emoBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('emotePanel'), title: t('emotePanel'), 'aria-haspopup': 'dialog', html: icon('smile') });
  // 礼物按钮：图标外面一圈慢慢填满（像斗鱼的宝箱倒计时），满了出数字、轻轻跳一下。不写「每看几分钟」
  const giftBtn = el('button', { class: 'icon-btn gift-btn', type: 'button', 'aria-label': t('cocoa'), title: t('cocoa'), 'aria-haspopup': 'dialog',
    html: icon('cocoa') + '<svg class="g-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="g-ring-bg" cx="18" cy="18" r="16"/><circle class="g-ring-fg" cx="18" cy="18" r="16" pathLength="100"/></svg>' });
  const giftCnt = el('span', { class: 'cnt', hidden: true });
  giftBtn.append(giftCnt);
  const giftRing = giftBtn.querySelector('.g-ring-fg');
  const likeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('likeAria'), title: t('likeAria'), html: icon('heart') });
  const likeN = el('span', { class: 'like-n tnum' });
  // 肩上三把火：你自己的头像 + 三朵小火苗（夜航说了「人身上三把火」以后才出现）
  const meBox = el('span', { class: 'ci-me', hidden: true, title: t('flamesTitle') }, el('img', { alt: '' }), el('span', { class: 'fl3' }));
  const tools = el('div', { class: 'ci-tools' }, emoBtn, giftBtn, likeBtn, likeN, el('span', { class: 'grow' }), meBox);
  const emoPop = el('div', { class: 'chat-pop', hidden: true, role: 'dialog', 'aria-label': t('emotePanel') });
  const giftPop = el('div', { class: 'chat-pop', hidden: true, role: 'dialog', 'aria-label': t('giftTitle') });
  const opts = el('div', { class: 'ci-opts', role: 'group', 'aria-label': t('optionsAria'), hidden: true });
  const inputArea = el('div', { class: 'chat-input' }, tools, ciBox, opts);
  inputArea.append(emoPop, giftPop);
  inputArea.style.position = 'relative';
  const scArea = el('div', { class: 'sc-area', 'aria-live': 'polite' });
  box.append(head, vwPanel, pin, scArea, bodyWrap, inputArea);

  // ---------------------------------------------------------------- 列表状态
  let seq = 0;
  const byId = new Map(); // id -> {el, msg, day}
  let stick = true, unseen = 0, rafScroll = 0;
  const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 30;
  function scrollBottom() {
    if (rafScroll) return;
    rafScroll = requestAnimationFrame(() => { rafScroll = 0; list.scrollTop = list.scrollHeight; stick = true; lastTop = list.scrollTop; });
  }
  function setUnseen(n) { unseen = n; newBtn.hidden = n <= 0; }
  newBtn.addEventListener('click', () => { list.scrollTop = list.scrollHeight; stick = true; lastTop = list.scrollTop; setUnseen(0); });
  // 只有人往上翻了才算「不跟着底部」：新消息进来、程序滚动时触发的 scroll 不算（刷屏时这两个会撞上）
  let lastTop = 0;
  list.addEventListener('scroll', () => {
    const st = list.scrollTop;
    if (nearBottom()) stick = true;
    else if (st < lastTop - 4) stick = false;
    lastTop = st;
    if (stick && unseen) setUnseen(0);
    if (list.scrollTop < 140) maybeLoadHistory();
  }, { passive: true });
  list.addEventListener('wheel', (e) => { if (e.deltaY < 0 && list.scrollTop <= 0) maybeLoadHistory(); }, { passive: true });
  if (root.ResizeObserver) new ResizeObserver(() => { if (stick) list.scrollTop = list.scrollHeight; }).observe(list);
  // ---------------------------------------------------------------- 拍一拍、@ 别人
  // 点名字：输入框里插入「@名字 」；点头像：会员小卡片。双击（手机上长按 450ms）头像或名字：拍一拍。
  // 拍一拍：系统行「你 拍了拍 X」，那一行的头像抖一下，轻轻一声；发 player:pat {user, kind:'her'|'viewer', id}。2.5 秒一次。
  let patAt = 0, clickT = 0, lpT = 0, lpFired = false, lpXY = null;
  const rowUser = (row) => { const n = row && row.querySelector('.m-name'); return n ? n.dataset.user : ''; };
  const patTarget = (e) => { const h = e.target.closest('.m-av, .m-name'); const row = h && h.closest('.msg'); return row && list.contains(row) ? row : null; };
  function patRow(row) {
    if (!row || row.classList.contains('is-self') || /\bk-(system|notice|recall|gift|deleted)\b/.test(row.className)) return false;
    const user = rowUser(row);
    if (!user || (self.name && user === self.name)) return false;
    const now = performance.now();
    if (now - patAt < 2500) return false;
    patAt = now;
    const av = row.querySelector('.m-av');
    if (av) { av.classList.remove('is-patted'); void av.offsetWidth; av.classList.add('is-patted'); setTimeout(() => av.classList.remove('is-patted'), 700); }
    const line = chat.system(t('patLine', { user }), { kind: 'pat' });
    try { const A = WW.audio; if (A && A.pat) A.pat({ close: false, gain: -6 }); else if (A && A.sfx) A.sfx('pat', { gain: -8 }); } catch (err) { /* 没声音也照样拍 */ }
    emit('player:pat', { user, kind: row.classList.contains('is-her') ? 'her' : 'viewer', id: row.dataset.id || null, line });
    return true;
  }
  chat.pat = (id) => { const c = byId.get(id); return c ? patRow(c.el) : false; };
  // insertAt(name)：输入框里光标处插入「@名字 」，聚焦
  chat.insertAt = function (name) {
    if (!name || input.disabled) return false;
    const v = input.value, a = input.selectionStart != null && doc.activeElement === input ? input.selectionStart : v.length, b = input.selectionEnd != null && doc.activeElement === input ? input.selectionEnd : v.length;
    const pre = v.slice(0, a), post = v.slice(b);
    const ins = (pre && !/\s$/.test(pre) ? ' ' : '') + '@' + name + ' ';
    if (len(pre + ins + post) > MAX) return false;
    input.value = pre + ins + post;
    updCount();
    try { input.focus({ preventScroll: true }); const c = (pre + ins).length; input.setSelectionRange(c, c); } catch (err) { /* ignore */ }
    emit('chat:input', { value: input.value });
    return true;
  };
  list.addEventListener('click', (e) => {
    if (lpFired) { lpFired = false; e.preventDefault(); return; } // 长按拍过了，这一下点击不算
    const row = patTarget(e);
    if (!row) return;
    const nameEl = e.target.closest('.m-name'), avEl = e.target.closest('.m-av');
    clearTimeout(clickT);
    if (e.detail >= 2) { clickT = 0; patRow(row); return; }
    // 等一下看是不是双击
    clickT = setTimeout(() => {
      clickT = 0;
      if (nameEl) { if (!row.classList.contains('is-self')) chat.insertAt(nameEl.dataset.user); }
      else if (avEl && ui.memberCard) { const u = rowUser(row); if (u) ui.memberCard.open(u, avEl); }
    }, 260);
  });
  list.addEventListener('dblclick', (e) => { if (patTarget(e)) { e.preventDefault(); const s0 = root.getSelection && root.getSelection(); if (s0) s0.removeAllRanges(); } });
  list.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const row = patTarget(e);
    if (!row) return;
    lpFired = false; lpXY = [e.clientX, e.clientY];
    clearTimeout(lpT);
    lpT = setTimeout(() => { lpT = 0; if (patRow(row)) { lpFired = true; clearTimeout(clickT); try { navigator.vibrate && navigator.vibrate(12); } catch (err) { /* ignore */ } } }, 450);
  });
  const lpCancel = () => { clearTimeout(lpT); lpT = 0; };
  list.addEventListener('pointerup', lpCancel);
  list.addEventListener('pointercancel', lpCancel);
  list.addEventListener('pointermove', (e) => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 10) lpCancel(); });
  list.addEventListener('contextmenu', (e) => { if (e.pointerType !== 'mouse' && patTarget(e) && (lpT || lpFired)) e.preventDefault(); });

  // ---------------------------------------------------------------- 有人@你：通知、「有人@你」小条、跳过去
  let atPending = null, atLast = 0, atBatch = [], atT = 0;
  const rowVisible = (id) => {
    const c = byId.get(id); if (!c || !c.el.isConnected) return true;
    const lr = list.getBoundingClientRect(), rr = c.el.getBoundingClientRect();
    const slot = doc.getElementById('player-slot');
    const top = Math.max(lr.top, 0, root.matchMedia('(max-width: 760px)').matches && slot ? slot.getBoundingClientRect().bottom : 0);
    return !doc.hidden && rr.top >= top - 4 && rr.bottom <= Math.min(lr.bottom, innerHeight) + 4;
  };
  function setAtPill(id) { atPending = id; atBtn.hidden = !id; }
  function checkAtPill() { if (atPending && rowVisible(atPending)) setAtPill(null); }
  function onMention(id, m) {
    // 看得见这一行就不用小条；看不见（往上翻着、手机上弹幕区滚出去了、标签页在后台）就留一个「有人@你」
    requestAnimationFrame(() => { if (!rowVisible(id) && !atPending) setAtPill(id); });
    atBatch.push({ id, m });
    if (atT) return;
    atT = setTimeout(flushAt, Math.max(0, 2500 - (performance.now() - atLast))); // 刷屏时几条并一条
  }
  function flushAt() {
    atT = 0;
    const b = atBatch.splice(0); if (!b.length) return;
    atLast = performance.now();
    const { id, m } = b[b.length - 1];
    const name = m.user || (m.kind === 'her' ? t('host') : '');
    if (ui.inpageNotify) ui.inpageNotify({ from: name, avatar: m.avatar || (m.kind === 'her' ? 'her' : null), text: stripAt(m.text || m.caption), kind: 'mention', at: Date.now(), more: b.length - 1, onClick: () => chat.jumpTo(id) });
    emit('chat:mention', { id, user: name, text: m.text || '' });
  }
  // jumpTo(id)：回到直播页、把弹幕区放进屏幕、滚到这一行、闪一下
  chat.jumpTo = function (id) {
    const c = byId.get(id);
    if (location.hash && location.hash !== '#/' && location.hash !== '#') location.hash = '#/';
    if (ui.showChat) ui.showChat();
    setAtPill(null);
    if (!c || !c.el.isConnected) { list.scrollTop = list.scrollHeight; stick = true; return false; }
    list.scrollTop = Math.max(0, c.el.offsetTop - list.clientHeight / 2 + c.el.offsetHeight / 2);
    lastTop = list.scrollTop; stick = nearBottom();
    c.el.classList.remove('is-flash'); void c.el.offsetWidth; c.el.classList.add('is-flash');
    setTimeout(() => c.el.classList.remove('is-flash'), 1800);
    return true;
  };
  atBtn.addEventListener('click', () => { if (atPending) chat.jumpTo(atPending); });
  list.addEventListener('scroll', checkAtPill, { passive: true });
  root.addEventListener('scroll', () => { if (atPending) checkAtPill(); }, { passive: true });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) setTimeout(checkAtPill, 300); });

  const firstRow = () => { let n = list.firstElementChild; while (n && !n.classList.contains('msg') && !n.classList.contains('chat-sep')) n = n.nextElementSibling; return n; };
  const lastRow = () => { let n = list.lastElementChild; while (n && !n.classList.contains('msg') && !n.classList.contains('chat-sep')) n = n.previousElementSibling; return n; };
  function sepEl(day, label) {
    return el('div', { class: 'chat-sep', 'data-day': _.dayKey(day), role: 'separator' }, el('span', { text: _.dateLabel(day) + (label ? ' · ' + label : '') }));
  }
  function msgDay(m) { return _.dateOf(m) || _.midnight(new Date()); }

  // push(msg, {key, quiet}) → id。msg.key / opts.key：关键的一句，高亮；之后 3 秒别的弹幕放慢（排队一条一条出），让人看得到它
  let keyHold = 0, drainT = 0;
  const held = [];
  let lastShownT = 0; // 最近一条现场消息显示的时间：后来的不会比它早
  function appendRow(id, m) {
    const cur = byId.get(id);
    if (!cur) return;
    if (!cur.keepTime) {
      const at = Math.max(Date.now(), lastShownT);
      lastShownT = at;
      cur.msg.time = new Date(at);
      const tm = cur.el.querySelector('.m-time');
      if (tm) tm.textContent = _.timeLabel(cur.msg.time);
    }
    const day = msgDay(m);
    const dk = _.dayKey(day);
    const last = lastRow();
    if (last && last.dataset.day !== dk) list.append(sepEl(day, m.label));
    cur.el.dataset.day = dk;
    list.append(cur.el);
    empty.hidden = true;
    if (stick || m.self || m.kind === 'self') scrollBottom();
    else setUnseen(unseen + 1);
    if (cur.live) miniSurface(id, cur);
    if (cur.mention && cur.live) onMention(id, cur.msg);
    if (++sinceTrim > 20) trimRows();
  }
  // 小窗开着（你在别的页面）：她的话在小窗上面打字出来；照片、提问箱 → 小窗旁边的页面通知，点了回直播页（@你的走 onMention，一样的位置）
  function miniSurface(id, cur) {
    if (!ui.mini || !ui.mini.isOn || !ui.mini.isOn()) return;
    const m = cur.msg, kind = m.kind || 'viewer';
    const her = kind === 'her' || m.her || m.user === t('host');
    if (her && !['photo', 'qbox', 'clip'].includes(kind)) { if (ui.mini.say && m.text) ui.mini.say(String(m.text)); return; }
    if ((kind === 'photo' || kind === 'qbox') && !cur.mention && ui.inpageNotify) {
      const name = m.user || (her ? t('host') : '');
      const text = kind === 'photo' ? (t('ipnPhoto') + ' ' + (m.caption || m.text || '')).trim() : t('ipnQbox') + ' ' + String(m.text || '').replace(/^（提问箱）问：/, '');
      ui.inpageNotify({ from: name, avatar: m.avatar || (her ? 'her' : null), text, kind: 'system', at: Date.now(), onClick: () => chat.jumpTo(id) });
    }
  }
  function drain() {
    drainT = 0;
    if (!held.length) return;
    if (performance.now() >= keyHold) { while (held.length) { const id = held.shift(); const c = byId.get(id); if (c) appendRow(id, c.msg); } return; }
    const id = held.shift(); const c = byId.get(id);
    if (c) appendRow(id, c.msg);
    drainT = setTimeout(drain, 700);
  }
  // 刷新以后弹幕区还是刚才那样：最近 50 条（她、常驻观众、路人、系统提示、你自己的）存在这个浏览器里，重新进来照原样摆回去。
  // 只存在本地（和你自己的消息一样），「清除本站观看记录」会一起清掉。直播结束以后不再记。
  const chatLog = (() => {
    const KEY = 'ww5:chatlog', CAP = 50;
    let items = [], t = 0;
    const PG = Date.now().toString(36) + ':';           // 每次打开页面的消息 id 从头数，存的时候带上这一次的前缀
    try { items = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { items = []; }
    const keep = (m) => { const o = {}; for (const [k, v] of Object.entries(m || {})) if (v == null || ['string', 'number', 'boolean'].includes(typeof v)) o[k] = v; return o; };
    const save = () => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(items.slice(-CAP))); } catch (e) { /* 存不下就算了 */ } }, 400); };
    const ended = () => { try { return !!(root.WW && WW.director && WW.director.st && WW.director.st.ended); } catch (e) { return false; } };
    return {
      add(id, m, at) { if (ended() || !m || m.kind === 'typing') return; items.push({ id: PG + id, at, m: keep(m) }); if (items.length > CAP * 2) items = items.slice(-CAP); save(); },
      update(id, m) { const it = items.find((x) => x.id === PG + id); if (it) { it.m = keep(m); save(); } },
      // 系统提示（「已被移出直播间」「进入了直播间」）不摆回去：那是上一次的事，再出现一遍像刚刚又发生了一次
      list() { return items.slice(-CAP).filter((x) => !['system', 'notice'].includes(x.m && x.m.kind)).map((x) => Object.assign({}, x.m, { time: new Date(x.at) })); },
      lastAt() { return items.length ? items[items.length - 1].at : 0; },
    };
  })();
  chat.savedLog = () => chatLog.list();
  chat.savedLogAt = () => chatLog.lastAt();
  // ---------------------------------------------------------------- 反应下限（「弹幕晚一两秒出现会更真」）
  // 她说话、发照片/切片/提问箱、醒目留言、弹窗和对话框、小游戏和手机投屏一出现，观众的弹幕不会一秒内就到：
  // 这之后进来的观众弹幕排队，到 刺激时刻 + max(1.6s, 0.6s + 每字 0.11s，最多 3.8s) + 0–0.9s 才显示；顺序不乱，id 马上返回。
  // 不等的：自己、她、系统；带 {urgent}/{now}/{peak}/{quiet} 的；高潮进行中；路人刷屏（3 秒内 4 条以上匿名弹幕：在吗刷屏、第四段人群）
  const stimulus = (ui.stimulus = ui.stimulus || {});
  let stimAt = -1e9;
  stimulus.mark = (kind) => { stimAt = performance.now(); return stimAt; };
  stimulus.at = () => stimAt;
  _.on('ui:stimulus', () => stimulus.mark());
  _.on('games:start', () => stimulus.mark('game'));
  const pl = doc.getElementById('player');
  if (pl && root.MutationObserver) new MutationObserver((ms) => { for (const r of ms) for (const n of r.addedNodes) if (n.classList && n.classList.contains('pc-win')) stimulus.mark('phonecast'); }).observe(pl, { childList: true });
  const FLOOR_WIN = 4700;
  const floorQ = [];
  let floorT = 0;
  const anonAt = [];
  const STIM_KINDS = ['her', 'photo', 'clip', 'qbox'];
  function floorDue(m, opts) {
    if (opts.urgent || opts.now || opts.peak || opts.quiet || (WW.climax && WW.climax.running)) return 0;
    if ((m.kind || 'viewer') !== 'viewer' || m.self) return 0;
    const now = performance.now();
    if (m.anon) { anonAt.push(now); while (anonAt.length && now - anonAt[0] > 3000) anonAt.shift(); if (anonAt.length >= 4) return 0; }
    let due = 0;
    if (now - stimAt < FLOOR_WIN) {
      const len = [...String(m.text || '')].length;
      due = stimAt + Math.min(3800, Math.max(1600, 600 + 110 * len)) + Math.random() * 900;
    }
    if (floorQ.length) due = Math.max(due, floorQ[floorQ.length - 1].due + 150); // 排在前面那条后面
    return due > now ? due : 0;
  }
  function flushFloor() {
    floorT = 0;
    const now = performance.now();
    while (floorQ.length && floorQ[0].due <= now + 10) { const { id } = floorQ.shift(); const c = byId.get(id); if (c && !c.el.isConnected) appendRow(id, c.msg); }
    if (floorQ.length) floorT = setTimeout(flushFloor, Math.max(16, floorQ[0].due - now));
  }
  // 刷新后摆回去的旧记录（quiet + noLog 一串）和这一次的第一条之间隔一条「以上是之前的记录」
  // 这一次的「进入了直播间」要是先发了（回访的时候导演先发这句再摆旧记录），挪到分隔线下面：它是这一次的事
  let restoredDay = null, enteredRow = null, restT = 0;
  function endRestore() {
    if (!restoredDay) return;
    const day = restoredDay; restoredDay = null;
    const s = el('div', { class: 'chat-sep is-restored', 'data-day': _.dayKey(day), 'data-label': '1', role: 'separator' }, el('span', { text: t('chatRestoredSep') }));
    list.append(s);
    if (enteredRow) { if (enteredRow.isConnected) list.append(enteredRow); enteredRow = null; }
  }
  chat.push = function (m, opts = {}) {
    if (!m) return null;
    if (opts.quiet && opts.noLog) {
      if (!restoredDay) {
        const last = lastRow();
        const c = last && last.dataset.id ? byId.get(last.dataset.id) : null;
        if (c && c.msg && c.msg.kind === 'system' && /进入了直播间/.test(c.msg.text || '') && Date.now() - +new Date(c.msg.time || 0) < 8000) enteredRow = last;
      }
      restoredDay = msgDay(m);
      clearTimeout(restT); restT = setTimeout(endRestore, 0);      // 导演是一口气摆回去的：摆完就画分隔线
    } else endRestore();
    const id = 'm' + (++seq);
    const row = _.renderMsg(m);
    row.dataset.id = id;
    if (!opts.quiet) row.classList.add('is-new');
    const isKey = !!(m.key || opts.key);
    if (isKey) row.classList.add('is-key');
    // quiet 且自带时间的（haunt 的离开期间补发、余波里上一场的记录、开场前的旧弹幕）照原样显示；其余的一律显示「出现的那一刻」
    byId.set(id, { el: row, msg: m, keepTime: !!(opts.quiet || opts.keepTime) && m.time != null, live: !opts.quiet });
    noteUser(m.kind === 'her' && !m.user ? Object.assign({}, m, { user: t('host') }) : m);
    if (mentionsMe(m)) { row.classList.add('is-mention'); byId.get(id).mention = true; }
    if (!opts.noLog) chatLog.add(id, m, byId.get(id).keepTime && m.time != null ? +new Date(m.time) : Date.now());
    if (m.kind === 'gift') logGift(m);
    const mine = m.self || m.kind === 'self';
    const hers = m.kind === 'her' || m.her || m.user === t('host');
    if (!opts.quiet && STIM_KINDS.includes(m.kind)) stimulus.mark(m.kind);
    const fd = !isKey && !mine && !hers ? floorDue(m, opts) : 0;
    if (fd) { floorQ.push({ id, due: fd }); if (!floorT) floorT = setTimeout(flushFloor, Math.max(16, floorQ[0].due - performance.now())); return id; }
    if (!isKey && !mine && !hers && !opts.now && !opts.peak && performance.now() < keyHold) {
      held.push(id);
      if (!drainT) drainT = setTimeout(drain, 700);
      return id;
    }
    appendRow(id, m);
    if (isKey) { keyHold = performance.now() + 3000; clearTimeout(drainT); drainT = setTimeout(drain, 700); emit('chat:key', { id, text: m.text || '' }); }
    return id;
  };
  // 刷屏时（第四段一大群路人涌进来，一秒好几条）只留最近 ~200 条在页面上。只在贴着底部时剪，往上翻着看的时候不动
  const ROW_CAP = 200;
  let sinceTrim = 0;
  function trimRows() {
    sinceTrim = 0;
    const rows = list.getElementsByClassName('msg');
    let extra = rows.length - ROW_CAP;
    if (extra <= 0 || !stick) return;
    let n = firstRow();
    while (n && extra > 0) {
      const next = n.nextElementSibling;
      if (n.classList.contains('msg')) {
        const id = n.dataset.id;
        const cur = id && byId.get(id);
        if (cur && cur.att) cur.att.forEach((x) => x.remove());
        if (id) byId.delete(id);
        extra--;
      }
      if (n.classList.contains('msg') || n.classList.contains('chat-sep')) n.remove();
      n = next;
    }
    // 剪到最前面的如果是孤零零的日期分隔，也去掉
    while ((n = firstRow()) && n.classList.contains('chat-sep') && n.nextElementSibling && n.nextElementSibling.classList.contains('chat-sep')) n.remove();
    hist.done = true; // 剪过以后不再往上加载历史（不然会接不上）
    list.scrollTop = list.scrollHeight; lastTop = list.scrollTop;
  }
  chat.replace = function (id, m) {
    if (scById.has(id)) return scReplace(id, m);
    const cur = byId.get(id);
    if (!cur) return false;
    const merged = Object.assign({}, cur.msg, m);
    if ('kind' in m && (m.kind === 'recall' || m.kind === 'deleted') && !('text' in m)) delete merged.text;
    const row = _.renderMsg(merged);
    row.dataset.id = id; row.dataset.day = cur.el.dataset.day;
    for (const c of ['is-key', 'is-anon', 'is-sc', 'is-mention']) if (cur.el.classList.contains(c)) row.classList.add(c);
    if (cur.el.style.cssText) row.style.cssText = cur.el.style.cssText;
    cur.el.replaceWith(row);
    byId.set(id, { el: row, msg: merged });
    chatLog.update(id, merged);
    if (stick) scrollBottom();
    return true;
  };
  chat.remove = function (id) {
    if (scById.has(id)) { scExpire(id, true); return true; }
    const cur = byId.get(id);
    if (!cur) return false;
    cur.el.remove(); if (cur.att) cur.att.forEach((n) => n.remove()); byId.delete(id);
    if (!byId.size) empty.hidden = false;
    return true;
  };
  chat.get = (id) => (byId.get(id) || {}).msg || null;
  // recent(n)：最近 n 条已经显示出来的消息（数据，不读 DOM），给页面镜像这类重画用
  chat.recent = function (n = 6) {
    const out = [];
    for (const [id, c] of byId) if (c.el.isConnected) out.push(Object.assign({ id }, c.msg));
    return out.slice(-n);
  };
  // attach(id, node)：在某条弹幕下面挂一个东西（比如 gift.js 的小卡片）。跟着那条走，remove 时一起删
  chat.attach = function (id, node) {
    const cur = byId.get(id);
    const wasStuck = stick;
    node.classList.add('msg-attach');
    if (cur) { cur.el.after(node); (cur.att = cur.att || []).push(node); } else list.append(node);
    if (wasStuck) scrollBottom();
    return node;
  };
  chat.clear = function () { list.innerHTML = ''; byId.clear(); hist.cursor = undefined; hist.done = false; empty.hidden = false; setUnseen(0); stick = true; };
  // notice(text)：只有自己看得见的灰色提示（发言太快之类）
  chat.notice = (text) => chat.push({ kind: 'notice', text });
  // system(text, {kind:'pat'|'join'|'follow'|'notice'})：平台自己的一行。「雾雾 拍了拍 阿北」「欢迎 未登录用户 进入直播间」「你已关注 雾雾」
  chat.system = function (text, o = {}) {
    const k = o.kind || 'system';
    if (k === 'notice') return chat.push({ kind: 'notice', text, time: o.time });
    const id = chat.push({ kind: 'system', text, time: o.time });
    const cur = byId.get(id);
    if (cur) cur.el.classList.add('sys-' + k);
    return id;
  };
  // superchat(user, text, {ms:45000, color, avatar}) → id：B站那种醒目留言，钉在弹幕区最上面，大字，ms 到了才收起（弹幕里也留一条）。
  // replace(id, {kind:'deleted'}) → 原地变成「该消息已被主播删除」，照样钉到时间到
  const scById = new Map();
  const SC_COLORS = ['#2a60b2', '#427d9e', '#e2b52b', '#e09443', '#e54d4d'];
  chat.superchat = function (user, text, o = {}) {
    stimulus.mark('superchat');
    const id = 'sc' + (++seq);
    const ms = o.ms != null ? o.ms : 45000;
    const color = o.color || SC_COLORS[0];
    const card = el('div', { class: 'sc-card', 'data-id': id, style: { '--sc': color } });
    const headEl = el('div', { class: 'sc-h' },
      el('img', { src: _.avatarUrl(o.avatar, user), alt: '' }),
      el('span', { class: 'sc-n', text: user }),
      el('span', { class: 'sc-tag', text: t('scTag') }));
    const bodyEl = el('div', { class: 'sc-b', text: text });
    const bar = el('i', { class: 'sc-bar' });
    bar.style.animationDuration = ms + 'ms';
    card.append(headEl, bodyEl, bar);
    scArea.prepend(card);
    while (scArea.children.length > 3) { const old = scArea.lastElementChild; scExpire(old.dataset.id, true); if (old.parentNode) old.remove(); }
    const rowId = chat.push({ user, text, avatar: o.avatar, badge: o.badge, color: o.nameColor, time: Date.now() }, { key: true });
    const r = byId.get(rowId);
    if (r) { r.el.classList.add('is-sc'); r.el.style.setProperty('--sc', color); }
    const timer = setTimeout(() => scExpire(id), ms);
    scById.set(id, { card, bodyEl, rowId, timer, user, text });
    emit('chat:superchat', { id, user, text });
    return id;
  };
  function scReplace(id, m) {
    const sc = scById.get(id);
    if (!m) return false;
    if (m.kind === 'deleted' || m.kind === 'recall') {
      sc.card.classList.add('is-deleted');
      sc.bodyEl.textContent = m.text || t('deleted');
    } else if (m.text != null) sc.bodyEl.textContent = m.text;
    if (sc.rowId) chat.replace(sc.rowId, m);
    const r = byId.get(sc.rowId);
    if (r) r.el.classList.add('is-sc');
    emit('chat:superchat', { id, replaced: m.kind || 'text' });
    return true;
  }
  function scExpire(id, now) {
    const sc = scById.get(id);
    if (!sc) return;
    clearTimeout(sc.timer);
    scById.delete(id);
    if (now) { sc.card.remove(); return; }
    sc.card.classList.add('is-out');
    setTimeout(() => sc.card.remove(), 420);
  }
  chat.superchat.active = () => [...scById.keys()];

  // ---------------------------------------------------------------- 三把火
  // 真的那一套在 WW.games.flames（games.js，弹幕工具栏旁边）。ui.flames 只是它的别名，页面上永远只有一套。
  function paintMe() {
    const img = meBox.querySelector('img');
    const src = _.avatarUrl(self.avatar, self.name);
    if (img.getAttribute('src') !== src) img.src = src;
  }
  const GF = () => (WW.games && WW.games.flames) || null;
  ui.flames = {
    set(n) { const g = GF(); if (!g) return n; if (!g.shown) g.show(); return g.set(n); },
    get: () => { const g = GF(); return g ? g.count : 3; },
    hide() { const g = GF(); if (g) g.hide(); },
  };

  // join(name, {watch:true})：「小林 进入直播间」。watch 时顺便挂进在线名单（观看中，不说话）
  chat.join = function (name, o = {}) {
    const id = chat.system(t('joinLine', { name }), { kind: 'join' });
    const cur = byId.get(id);
    if (cur) cur.el.querySelector('.m-body').innerHTML = `<b class="m-jn">${esc(name)}</b> ${esc(t('joinTail'))}`;
    if (o.watch !== false && !vList.some((x) => x.name === name)) viewers.add({ name, avatar: o.avatar, badge: o.badge, quiet: true });
    // 已经挂着「观看中」的老会员（在吗、小林……）不从 0 重新算：那个很大的数字要一直对得上
    if (o.watch !== false && ui.members && ui.members.setState) {
      const mm = ui.members.get && ui.members.get(name);
      if (!mm || (mm.state !== 'watching' && mm.state !== 'grey')) ui.members.setState(name, { state: 'watching', since: Date.now() });
    }
    emit('chat:join', { name });
    return id;
  };
  // crowd(user, text) / crowd([{user, text}, …])：路人刷屏（游客4417、用户_8f3a…）。没有等级牌子，默认头像
  chat.crowd = function (user, text) {
    if (Array.isArray(user)) return user.map((x) => chat.crowd(x.user, x.text));
    const id = chat.push({ user, text, kind: 'viewer', avatar: 'default', anon: true, time: Date.now() });
    const cur = byId.get(id);
    if (cur) cur.el.classList.add('is-anon');
    return id;
  };
  // updatePhoto(id, src)：照片换一张（缩略图、开着的大图一起换）
  // tear(id) → Promise：照片消息碎成彩条和雪花（约 600ms），然后 resolve；之后主控再 chat.replace(id, {kind:'deleted'})。
  // 不是照片就整行做一样的事。安全模式下不闪彩条，只是慢慢糊成雪花。
  chat.tear = function (id, o = {}) {
    const hi = held.indexOf(id);
    if (hi >= 0) { held.splice(hi, 1); const c0 = byId.get(id); if (c0) appendRow(id, c0.msg); } // 还在排队的先放出来
    const fi = floorQ.findIndex((q) => q.id === id);
    if (fi >= 0) { floorQ.splice(fi, 1); const c1 = byId.get(id); if (c1) appendRow(id, c1.msg); }
    const cur = byId.get(id);
    if (!cur || !cur.el.isConnected) return Promise.resolve(false);
    // 碎掉的同一帧：一声数字撕裂（导演不用再加自己的）
    try { if (!o.silent && WW.audio && WW.audio.glitch) WW.audio.glitch('tear', o.ms || 600, { gain: -14 }); } catch (e) { /* ignore */ }
    const host = cur.el.querySelector('.m-photo') || cur.el;
    const r = host.getBoundingClientRect();
    const W = Math.max(8, Math.round(r.width)), H = Math.max(8, Math.round(r.height));
    const cv = el('canvas', { class: 'm-tear', 'aria-hidden': 'true' });
    const k = Math.min(2, root.devicePixelRatio || 1);
    cv.width = Math.round(W * k / 2); cv.height = Math.round(H * k / 2); // 半分辨率，糊一点才像信号坏了
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.append(cv);
    const c = cv.getContext('2d');
    const safe = doc.documentElement.classList.contains('safe-mode');
    const BARS = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    const ms = o.ms || 600, t0 = performance.now();
    const img = c.createImageData(cv.width, cv.height), d = img.data;
    emit('chat:tear', { id });
    return new Promise((res) => {
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        const w = cv.width, h = cv.height;
        // 前半段彩条一截截往外错，后半段被雪花吃掉
        const bars = safe ? 0 : Math.max(0, 1 - p * 1.6);
        for (let y = 0; y < h; y++) {
          const shift = bars ? Math.round((Math.random() < 0.18 ? (Math.random() - 0.5) * w * 0.5 : 0)) : 0;
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const sn = Math.random() * 255;
            let R = sn, G = sn, B = sn;
            if (bars && Math.random() < bars) {
              const hex = BARS[Math.floor((((x + shift) % w + w) % w) / w * 7)];
              R = parseInt(hex.slice(1, 3), 16); G = parseInt(hex.slice(3, 5), 16); B = parseInt(hex.slice(5, 7), 16);
            }
            d[i] = R; d[i + 1] = G; d[i + 2] = B;
            d[i + 3] = 255 * Math.min(1, safe ? p * 1.4 : 0.55 + p);
          }
        }
        c.putImageData(img, 0, 0);
        if (p < 1 && !fin) { root.requestAnimationFrame(step); return; }
        end();
      };
      let fin = false;
      const end = () => { if (fin) return; fin = true; setTimeout(() => { cv.remove(); res(true); }, 60); };
      setTimeout(end, ms + 250); // 标签页在后台时 rAF 不跑，也要按时 resolve
      root.requestAnimationFrame(step);
    });
  };

  chat.updatePhoto = function (id, src) {
    const cur = byId.get(id);
    if (!cur || !src) return false;
    cur.msg.src = src;
    if (cur.msg.thumb) cur.msg.thumb = src;
    const img = cur.el.querySelector('.m-photo img');
    if (img) img.src = src;
    if (ui.lightbox && ui.lightbox.current && ui.lightbox.current() === id) ui.lightbox.swap(src);
    emit('chat:photoUpdate', { id, src });
    return true;
  };
  chat.scrollToBottom = () => { list.scrollTop = list.scrollHeight; stick = true; lastTop = list.scrollTop; setUnseen(0); };
  chat.isAtBottom = () => stick;

  // prependHistory(msgs)：按时间从早到晚的一批，插到最上面，保持当前看到的位置不动
  chat.prependHistory = function (msgs) {
    if (!msgs || !msgs.length) return [];
    const frag = doc.createDocumentFragment();
    const ids = [];
    let prevDk = null;
    for (const m of msgs) {
      const day = msgDay(m), dk = _.dayKey(day);
      if (dk !== prevDk || m.label) { frag.append(sepEl(day, m.label)); prevDk = dk; }
      const id = 'm' + (++seq);
      const row = _.renderMsg(m);
      row.dataset.id = id; row.dataset.day = dk;
      frag.append(row);
      byId.set(id, { el: row, msg: m });
      ids.push(id);
    }
    const h0 = list.scrollHeight, s0 = list.scrollTop;
    let top = firstRow();
    // 原来最上面那条分隔线和这批最后一天是同一天，就去掉，免得重复
    if (top && top.classList.contains('chat-sep') && top.dataset.day === prevDk && !top.dataset.label) { const nx = top.nextElementSibling; top.remove(); top = nx; }
    else if (top && top.classList.contains('msg') && top.dataset.day !== prevDk) {
      const d = byId.get(top.dataset.id);
      list.insertBefore(sepEl(d ? msgDay(d.msg) : new Date(), null), top);
      top = firstRow();
    }
    const anchor = top || null;
    list.insertBefore(frag, anchor && anchor.parentNode === list ? anchor : list.firstChild);
    if (hist.loader && hist.loader.parentNode === list) list.prepend(hist.loader);
    list.scrollTop = s0 + (list.scrollHeight - h0);
    empty.hidden = true;
    return ids;
  };

  // 往上翻：WW.ui.chat.historyProvider = async (beforeCursor) => ({msgs, cursor})
  const hist = { loading: false, done: false, cursor: undefined, loader: null };
  async function maybeLoadHistory() {
    const prov = chat.historyProvider;
    if (!prov || hist.loading || hist.done) return;
    hist.loading = true;
    if (!hist.loader) hist.loader = el('div', { class: 'chat-more' });
    hist.loader.textContent = t('historyLoading');
    const h0 = list.scrollHeight, s0 = list.scrollTop;
    list.prepend(hist.loader);
    list.scrollTop = s0 + (list.scrollHeight - h0);
    try {
      const r = await prov(hist.cursor);
      const msgs = (r && r.msgs) || [];
      hist.cursor = r ? r.cursor : null;
      if (msgs.length) chat.prependHistory(msgs);
      if (!msgs.length || hist.cursor == null) { hist.done = true; hist.loader.textContent = t('historyEnd'); }
      else { const h1 = list.scrollHeight, s1 = list.scrollTop; hist.loader.remove(); list.scrollTop = s1 - (h1 - list.scrollHeight); }
    } catch (e) {
      console.error('[ui] history', e);
      hist.loader.remove();
    } finally {
      hist.loading = false;
    }
  }
  chat.loadHistory = maybeLoadHistory;
  chat.resetHistory = () => { hist.done = false; hist.cursor = undefined; if (hist.loader) hist.loader.remove(); };

  // typing(on, who)：输入框上面那一行「雾雾正在输入…」
  chat.typing = function (on, who) {
    if (on) {
      typingRow.innerHTML = `<span class="dots"><i></i><i></i><i></i></span><span>${esc(t('typing', { who: who || t('host') }))}</span>`;
      typingRow.classList.add('is-on');
    } else typingRow.classList.remove('is-on');
  };

  // ---------------------------------------------------------------- 输入框
  const MAX = 40;
  let composing = false, restoring = false;
  const len = (s) => [...s].length;
  function updCount() {
    const n = len(input.value);
    cc.textContent = n + '/' + MAX;
    cc.classList.toggle('is-full', n >= MAX);
    ciBox.classList.toggle('has-text', n > 0);
    sendBtn.disabled = input.disabled || !input.value.trim();
  }
  function clamp() { if (len(input.value) > MAX) input.value = [...input.value].slice(0, MAX).join(''); }
  // ---------------------------------------------------------------- @ 谁：打 @（或 ＠）弹出一个小名单
  // 雾雾在最前，然后是现在在直播间的常驻，再是最近说过话的人，最多 8 个。↑↓ 选，Enter / Tab 确定，Esc 收起，点一下也行。
  function atCandidates() {
    const host = t('host'), out = [host], me = self.name;
    const regs = (WW.chat && WW.chat.regulars) || REGULARS;
    const silent = WW.chat && WW.chat.silent;
    for (const r of regs) if (!(silent && silent.has && silent.has(r)) && (seenUsers.has(r) || vList.some((v) => v.name === r))) out.push(r);
    for (const u of [...seenUsers.keys()].reverse()) if (!out.includes(u)) out.push(u);
    return out.filter((u) => u && u !== me);
  }
  chat.atNames = () => atCandidates().concat((WW.chat && WW.chat.regulars) || REGULARS);
  const atPick = el('div', { class: 'chat-pop at-pick', hidden: true, role: 'listbox', 'aria-label': t('atPick') });
  inputArea.append(atPick);
  let atQ = null; // {start, query, items, sel}
  function atToken() {
    if (doc.activeElement !== input) return null;
    const v = input.value, c = input.selectionStart == null ? v.length : input.selectionStart;
    const pre = v.slice(0, c);
    const m = /(^|[^\w@＠])[@＠]([^\s@＠]{0,12})$/.exec(pre);
    if (!m) return null;
    return { start: c - m[2].length - 1, end: c, query: m[2] };
  }
  function atClose() { atQ = null; atPick.hidden = true; atPick.innerHTML = ''; }
  function atRender() {
    atPick.innerHTML = '';
    atQ.items.forEach((u, i) => {
      const info = seenUsers.get(u) || {};
      const b = el('button', { class: 'at-item' + (i === atQ.sel ? ' is-on' : ''), type: 'button', role: 'option', 'aria-selected': i === atQ.sel ? 'true' : 'false', tabindex: '-1' },
        el('img', { src: _.avatarUrl(u === t('host') ? 'her' : info.avatar || null, u), alt: '' }), el('span', { text: u }));
      if (u === t('host')) b.append(el('small', { text: t('hostTag') }));
      b.addEventListener('pointerdown', (e) => e.preventDefault()); // 不让输入框失焦
      b.addEventListener('click', () => { atQ.sel = i; atChoose(); });
      atPick.append(b);
    });
  }
  function atUpdate() {
    const tk = atToken();
    if (!tk || input.disabled) return atClose();
    const all = atCandidates();
    const q = tk.query;
    const items = (q ? all.filter((u) => u.startsWith(q)).concat(all.filter((u) => !u.startsWith(q) && u.includes(q))) : all).slice(0, 8);
    if (!items.length) return atClose();
    const keep = atQ && atQ.items[atQ.sel];
    atQ = { start: tk.start, end: tk.end, query: q, items, sel: Math.max(0, items.indexOf(keep)) };
    atPick.hidden = false;
    atRender();
  }
  function atChoose() {
    if (!atQ) return;
    const u = atQ.items[atQ.sel];
    const v = input.value, pre = v.slice(0, atQ.start), post = v.slice(atQ.end).replace(/^\s+/, '');
    const ins = '@' + u + ' ';
    atClose();
    if (len(pre + ins + post) > MAX) return;
    input.value = pre + ins + post;
    updCount();
    const c = (pre + ins).length;
    try { input.setSelectionRange(c, c); } catch (err) { /* ignore */ }
    emit('chat:input', { value: input.value });
  }
  input.addEventListener('blur', () => setTimeout(() => { if (doc.activeElement !== input) atClose(); }, 120));
  input.addEventListener('click', () => { if (!composing) atUpdate(); });
  // 这句话 @ 了谁（聊天里的人，最长的那个名字优先）→ chat:send 带上 to
  function atTo(text) {
    const names = chat.atNames().sort((a, b) => b.length - a.length);
    const m = String(text).match(/[@＠]\s*([^\s@＠]+)/g) || [];
    for (const x of m) { const body = x.replace(/^[@＠]\s*/, ''); const hit = names.find((n) => body.startsWith(n)); if (hit) return hit; }
    return '';
  }
  chat.atTo = atTo;

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; clamp(); updCount(); emit('chat:input', { value: input.value }); atUpdate(); });
  // 输入法还在拼（gan'a 这种）不算打字内容：只在上屏以后报给导演（用户：她发了一句「gan'a」）
  input.addEventListener('input', (e) => { if (!composing) { clamp(); atUpdate(); } updCount(); if (!composing && !(e && e.isComposing)) emit('chat:input', { value: input.value }); });
  input.addEventListener('focus', () => { emit('chat:focus', { restored: restoring }); restoring = false; });
  input.addEventListener('keydown', (e) => {
    if (atQ && !e.isComposing && !composing && e.keyCode !== 229) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = atQ.items.length; atQ.sel = (atQ.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; atRender(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); atChoose(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); atClose(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !composing && e.keyCode !== 229) { e.preventDefault(); send(); }
  });
  input.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') atUpdate(); });
  sendBtn.addEventListener('click', send);
  // 发送冷却：被拦下时字留在输入框里，发送按钮上显示还剩几秒
  let coolT = 0;
  function coolTick() {
    clearTimeout(coolT);
    const left = (WW.chat && WW.chat.cooldownLeft && WW.chat.cooldownLeft()) || 0;
    if (left <= 0) { delete sendBtn.dataset.cool; sendBtn.classList.remove('is-cool'); return; }
    sendBtn.dataset.cool = String(Math.ceil(left / 1000)); sendBtn.classList.add('is-cool');
    coolT = setTimeout(coolTick, Math.min(250, left + 20));
  }
  chat.coolTick = coolTick;
  function send() {
    const text = input.value.trim();
    if (!text || input.disabled) return;
    const g = WW.chat && WW.chat.gate && WW.chat.gate();
    if (g) {
      if (g.notice) chat.notice(g.notice);
      sendBtn.classList.remove('is-nudge'); void sendBtn.offsetWidth; sendBtn.classList.add('is-nudge');
      coolTick(); return;
    }
    atClose();
    chat.setOptions(null);
    const to = atTo(text);
    emit('chat:send', to ? { text, to } : { text });
    input.value = ''; updCount();
    emit('chat:input', { value: '' });
    setTimeout(coolTick, 30);
  }
  // setOptions(['好', '再等等'])：输入框下面的快捷回复。点一个就当作发了这句（chat:send {text, option:true}），然后都收起来。
  // 传空数组或 null 收起；自己打字发出去也会收起。
  let optsLocked = false;
  _.on('story:climax', (e) => { if (!e || e.phase !== 'after') { optsLocked = true; chat.setOptions(null); } });
  _.on('story:ended', () => { optsLocked = true; chat.setOptions(null); });
  chat.setOptions = function (list) {
    if (optsLocked) list = null;
    opts.innerHTML = '';
    const items = (list || []).map((o) => (typeof o === 'string' ? o : o && (o.text || o.label))).filter(Boolean).slice(0, 4);
    opts.hidden = !items.length;
    for (const text of items) {
      const b = el('button', { class: 'ci-opt', type: 'button', title: text, text });
      b.addEventListener('click', () => {
        if (input.disabled) return;
        chat.setOptions(null);
        emit('chat:send', { text, option: true });
      });
      opts.append(b);
    }
  };
  chat.options = () => [...opts.querySelectorAll('.ci-opt')].map((b) => b.textContent);
  chat.setInput = function ({ enabled, placeholder, value } = {}) {
    if (enabled != null) {
      input.disabled = !enabled;
      inputArea.classList.toggle('is-disabled', !enabled);
      for (const b of [emoBtn, giftBtn]) b.disabled = !enabled;
      if (!enabled) chat.setOptions(null);
    }
    if (placeholder != null) { input.placeholder = placeholder; input.setAttribute('aria-label', placeholder); }
    if (value != null) { input.value = String(value); clamp(); updCount(); }
    updCount();
  };
  chat.focusInput = function () { restoring = true; input.focus(); setTimeout(() => { restoring = false; }, 0); };
  chat.inputValue = () => input.value;
  chat.inputEl = input;

  // 弹窗关掉、焦点回到输入框时，chat:focus 带上 restored:true，导演就不会再弹一次取名框
  const origClose = _.modal.close;
  _.modal.close = function (m, reason) {
    const top = typeof m === 'string' ? _.modal.stack.slice().reverse().find((x) => x.kind === m) : m;
    if (top && top.prev === input) restoring = true;
    const r = origClose.call(this, m, reason);
    restoring = false;
    return r;
  };

  // ---------------------------------------------------------------- 表情面板
  function buildEmo() {
    emoPop.innerHTML = '';
    emoPop.append(el('h4', { text: t('emotePanel') }));
    const g = el('div', { class: 'emo-grid' });
    for (const e of EMO()) {
      const b = el('button', { type: 'button', title: e.name });
      const img = el('img', { src: _.asset('img/emotes/' + e.key + '.png'), alt: '' });
      img.addEventListener('error', () => { img.replaceWith(el('span', { class: 'emo-tile', html: `<img src="${_.avatarUrl('her')}" alt="">` })); }, { once: true });
      b.append(img, el('span', { text: e.name }));
      b.addEventListener('click', () => { insertAtCaret('[' + e.name + ']'); closeEmo(); input.focus(); });
      g.append(b);
    }
    emoPop.append(g);
  }
  function insertAtCaret(s) {
    if (input.disabled) return;
    const a = input.selectionStart ?? input.value.length, b = input.selectionEnd ?? a;
    const next = input.value.slice(0, a) + s + input.value.slice(b);
    if (len(next) > MAX) return;
    input.value = next;
    const p = a + s.length; input.setSelectionRange(p, p);
    updCount(); emit('chat:input', { value: input.value });
  }
  // 手机上直播画面吸在顶上：往上弹的小浮层顶端要是钻到画面底下，就把页面往下挪一点，让整块露出来
  function clearOfPlayer(pop) {
    root.requestAnimationFrame(() => {
      if (pop.hidden) return;
      const p = doc.getElementById('player');
      if (!p) return;
      const r = pop.getBoundingClientRect(), pr = p.getBoundingClientRect();
      if (pr.top > 1 || pr.left >= r.right || pr.right <= r.left) return;
      const need = pr.bottom + 8 - r.top;
      if (need > 0) root.scrollBy({ top: -need, behavior: 'instant' });
    });
  }
  let closeEmo = () => {};
  emoBtn.addEventListener('click', () => {
    if (!emoPop.hidden) return closeEmo();
    closeGift(); buildEmo();
    closeEmo = _.popover(emoPop, emoBtn, () => emoBtn.setAttribute('aria-expanded', 'false'));
    emoBtn.setAttribute('aria-expanded', 'true');
    clearOfPlayer(emoPop);
    const f = emoPop.querySelector('button'); if (f) f.focus();
  });

  // ---------------------------------------------------------------- 免费礼物：热可可。第一杯看满 2 分钟，之后每 5 分钟一杯
  // 界面上只「显示」不「说明」：一圈进度、好了出数字、跳一下；弹层里是杯子、「热可可 ×N」和送出按钮。送了以后的事在 WW.perks
  const GIFT_FIRST = 120, GIFT_EVERY = 300;
  const gift = { watch: +_.get('watchSec', 0) || 0, sent: +_.get('cocoaSent', 0) || 0, log: [], lastN: -1 };
  const earned = () => (gift.watch < GIFT_FIRST ? 0 : 1 + Math.floor((gift.watch - GIFT_FIRST) / GIFT_EVERY));
  const avail = () => Math.max(0, earned() - gift.sent);
  const progress = () => (gift.watch < GIFT_FIRST ? gift.watch / GIFT_FIRST : ((gift.watch - GIFT_FIRST) % GIFT_EVERY) / GIFT_EVERY);
  const giftClosed = () => !!(WW.perks && WW.perks.canGift && !WW.perks.canGift());
  function updGift() {
    const n = avail(), closed = giftClosed();
    giftCnt.hidden = n <= 0 || closed; giftCnt.textContent = n;
    giftRing.style.strokeDashoffset = String(100 - Math.round(progress() * 100));
    giftBtn.classList.toggle('is-ready', n > 0 && !closed);
    giftBtn.classList.toggle('is-closed', closed);
    giftBtn.disabled = closed || input.disabled;
    if (gift.lastN === 0 && n > 0 && !closed) { giftBtn.classList.remove('is-pulse'); void giftBtn.offsetWidth; giftBtn.classList.add('is-pulse'); emit('ui:giftReady', { n }); }
    gift.lastN = n;
    if (closed && !giftPop.hidden) closeGift();
    else if (!giftPop.hidden) paintGiftPop();
  }
  setInterval(() => {
    if (doc.visibilityState !== 'visible') return;
    gift.watch++;
    if (gift.watch % 10 === 0) _.set('watchSec', gift.watch);
    updGift();
  }, 1000);
  _.on('story:climax', () => updGift());
  _.on('perks:closed', () => updGift());
  function logGift(m) {
    gift.log.unshift({ user: m.user, gift: m.gift || t('cocoa'), n: m.count || 1, time: _.timeLabel(m.time) });
    gift.log = gift.log.slice(0, 30);
    if (!giftPop.hidden) buildGift();
  }
  // 小杯子：没有可送的时候，杯子里的可可慢慢涨上来（只是进度，不写字）
  const miniCup = (k) => `<svg class="g-mini" viewBox="0 0 20 20" aria-hidden="true"><defs><clipPath id="gmc"><path d="M4 5h10v7.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z"/></clipPath></defs>` +
    `<rect clip-path="url(#gmc)" x="3" y="${(5 + 11.5 * (1 - k)).toFixed(1)}" width="12" height="13" fill="currentColor" opacity=".55"/>` +
    `<path d="M4 5h10v7.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M14 7.5h1.2a2.2 2.2 0 0 1 0 4.4H14" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
  // 弹层开着的时候每秒只改数字、小杯子和按钮，不重建（不然按钮会在你点下去的那一刻被换掉）
  let gRefs = null;
  function paintGiftPop() {
    if (!gRefs || !gRefs.row.isConnected) return;
    const n = avail(), closed = giftClosed(), empty = n <= 0 || closed;
    const key = n + '|' + closed + '|' + (empty && !closed ? Math.round(progress() * 20) : '');
    if (key === gRefs.key) return;
    gRefs.key = key;
    gRefs.row.classList.toggle('is-empty', empty);
    gRefs.sendB.disabled = empty;
    gRefs.gt.innerHTML = `<b>${esc(t('cocoa'))}×${n}</b>` + (empty && !closed ? miniCup(progress()) : '');
  }
  function buildGift() {
    const n = avail(), closed = giftClosed();
    giftPop.innerHTML = '';
    giftPop.append(el('h4', { text: t('giftTitle') }));
    const sendB = el('button', { class: 'btn btn-primary', type: 'button', disabled: n <= 0 || closed ? true : null, text: t('giftSend') });
    sendB.addEventListener('click', () => {
      if (avail() <= 0 || giftClosed()) return;
      gift.sent++; _.set('cocoaSent', gift.sent);
      if (WW.perks && WW.perks.gift) WW.perks.gift();
      else emit('gift:send', { name: t('cocoa'), count: 1 });
      updGift(); closeGift();
    });
    const row = el('div', { class: 'gift-row' }, el('img', { src: _.asset('img/ui/av-cocoa.svg'), alt: '' }), el('div', { class: 'g-t' }), sendB);
    giftPop.append(row);
    gRefs = { row, gt: row.querySelector('.g-t'), sendB, key: '' };
    paintGiftPop();
    const ul = el('ul', { class: 'gift-log', 'aria-label': t('giftRecent') });
    if (!gift.log.length) ul.append(el('li', { class: 'none', text: t('giftNone') }));
    for (const g of gift.log) ul.append(el('li', null, el('span', { text: `${g.user} · ${g.gift}×${g.n}` }), el('time', { text: g.time })));
    giftPop.append(el('h4', { style: { margin: '12px 0 2px' }, text: t('giftRecent') }), ul);
  }
  let closeGift = () => {};
  giftBtn.addEventListener('click', () => {
    if (!giftPop.hidden) return closeGift();
    closeEmo(); buildGift();
    closeGift = _.popover(giftPop, giftBtn, () => giftBtn.setAttribute('aria-expanded', 'false'));
    giftBtn.setAttribute('aria-expanded', 'true');
    clearOfPlayer(giftPop);
  });
  chat.gifts = {
    available: avail, progress, sent: () => gift.sent, watchSec: () => gift.watch,
    add(n = 1) { gift.watch = gift.watch < GIFT_FIRST ? GIFT_FIRST + GIFT_EVERY * (n - 1) : gift.watch + GIFT_EVERY * n; updGift(); },
    log: () => gift.log.slice(),
  };
  updGift();

  // ---------------------------------------------------------------- 点赞（和信息栏共用一个数）
  const likes = (ui.likes = { count: +_.get('likes', 0) || 0, base: 4216, recent: [], subs: [] });
  likes.total = () => likes.base + likes.count;
  likes.set = function (total) { likes.base = Math.max(0, total - likes.count); render(); };
  likes.hit = function (anchor) {
    const now = Date.now();
    likes.recent = likes.recent.filter((x) => now - x < 10000);
    const counted = likes.recent.length < 10; // 连点有上限：10 秒内最多算 10 下
    if (counted) { likes.recent.push(now); likes.count++; _.set('likes', likes.count); }
    if (anchor) floatHeart(anchor);
    render();
    emit('ui:like', { total: likes.total(), counted });
  };
  function floatHeart(anchor) {
    const r = anchor.getBoundingClientRect();
    const h = el('span', { class: 'float-heart', html: icon('heart-fill'), style: { left: r.left + r.width / 2 + 'px', top: r.top - 4 + 'px' } });
    h.style.setProperty('--dx', Math.round(Math.random() * 30 - 15) + 'px');
    h.querySelector('svg').style.cssText = 'width:22px;height:22px';
    doc.body.append(h);
    setTimeout(() => h.remove(), 1050);
  }
  function render() {
    likeN.textContent = _.fmtCount(likes.total());
    for (const f of likes.subs) f(likes.total());
  }
  likeBtn.addEventListener('click', () => likes.hit(likeBtn));
  render();

  // ---------------------------------------------------------------- 在线名单
  let vList = [];
  viewers.set = function (arr) { vList = (arr || []).map((v) => Object.assign({ state: 'watching' }, v)); renderViewers(); };
  viewers.setState = function (name, state) { const v = vList.find((x) => x.name === name); if (v) { v.state = state; renderViewers(); } emit('ui:viewerState', { name, state }); };
  viewers.add = function (v) { vList.push(Object.assign({ state: 'watching' }, v)); renderViewers(); };
  viewers.remove = function (name) { vList = vList.filter((x) => x.name !== name); renderViewers(); };
  viewers.list = () => vList.map((v) => Object.assign({}, v));
  let headCount = null;
  viewers.setHeadCount = (n) => { headCount = n; renderViewers(); };
  viewers.headCount = () => (headCount != null ? headCount : vList.length);
  // addGuest('未登录用户', {note:'与你同一设备', count:true})：多一位没有名字的观众；在线人数（名单头和画面右上角）+1
  viewers.addGuest = function (name = '未登录用户', o = {}) {
    if (vList.some((x) => x.name === name)) return false;
    vList.push({ name, state: 'watching', guest: true, note: o.note || '', avatar: o.avatar || 'default', color: o.color || '#8a919c' });
    if (o.count !== false) {
      if (headCount != null) headCount += 1;
      const c = ui.live && ui.live.getCount ? ui.live.getCount() : null;
      if (typeof c === 'number' && ui.live.setCount) ui.live.setCount(c + 1);
    }
    renderViewers();
    emit('viewers:guest', { name, note: o.note || '' });
    return true;
  };
  // setCount(n, {ms})：在线人数（名单头 + 画面右上角）一起变；跳得多时滚上去（5 → 1284 大约两秒）
  let cntRaf = 0;
  viewers.setCount = function (n, o = {}) {
    n = Math.max(0, Math.round(+n || 0));
    cancelAnimationFrame(cntRaf);
    const from = headCount != null ? headCount : (ui.live && ui.live.getCount ? +ui.live.getCount() || vList.length : vList.length);
    const diff = n - from;
    const ms = o.ms != null ? o.ms : Math.abs(diff) <= 3 ? 0 : Math.min(2600, 500 + Math.log10(Math.abs(diff)) * 700);
    const put = (v) => { headCount = v; vwBtn.querySelector('span').textContent = headText(v); if (ui.live && ui.live.setCount) ui.live.setCount(v); };
    if (!ms) { put(n); renderViewers(); emit('viewers:count', { n }); return n; }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      put(Math.round(from + diff * e));
      if (k < 1) cntRaf = requestAnimationFrame(step); else { renderViewers(); emit('viewers:count', { n }); }
    };
    cntRaf = requestAnimationFrame(step);
    return n;
  };
  viewers.count = () => (headCount != null ? headCount : vList.length);
  // 下播以后（结束页、「主播不在」页）名单头不再报人数，只写「直播已结束」；名单本身还能打开
  const offAir = () => doc.documentElement.classList.contains('off-air');
  function headText(n) { return offAir() ? t('viewersEnded') : t('viewersHead', { n }); }
  _.on('ui:onAir', () => renderViewers());
  // grey(name)：名字变灰（还挂着，不说话）；grey(name, false) 恢复
  viewers.grey = (name, on = true) => viewers.setState(name, on ? 'grey' : 'watching');
  // 刷屏时一秒十几个人进来：名单收着的时候只改名单头，打开时再画（不然每进一个人就重画整张名单）
  let vwDirty = true;
  function renderViewers() {
    const head = `<span>${esc(headText(headCount != null ? headCount : vList.length))}</span>` + icon('chev-d');
    if (vwBtn.innerHTML !== head) vwBtn.innerHTML = head;
    vwDirty = true;
    if (vwPanel.hidden) return;
    paintViewers();
  }
  function paintViewers() {
    vwDirty = false;
    vwPanel.innerHTML = '';
    if (!vList.length) { vwPanel.append(el('div', { class: 'vw-empty', text: t('viewersEmpty') })); return; }
    for (const v of vList) {
      const b = el('button', { class: 'vw-row' + (v.state === 'grey' ? ' is-grey' : ''), type: 'button', role: 'listitem', 'data-name': v.name },
        el('img', { src: _.avatarUrl(v.avatar, v.name), alt: '' }),
        el('span', { class: 'nm', style: { color: _.nameColor(v.name, v.color) }, text: v.name }));
      if (v.level != null || v.badge) b.insertAdjacentHTML('beforeend', _.badgeHtml(v.badge || v.level));
      if (v.note) b.querySelector('.nm').append(el('small', { class: 'vw-note', text: v.note }));
      if (v.guest) b.classList.add('is-guest');
      b.append(el('span', { class: 'st', text: t('stateWatching') }));
      b.addEventListener('click', () => { if (ui.memberCard) ui.memberCard.open(v.name, b, v); });
      b.addEventListener('mouseenter', () => emit('member:hover', { name: v.name, rect: b.getBoundingClientRect(), from: 'viewers' }));
      vwPanel.append(b);
    }
  }
  let closeVw = () => {};
  vwBtn.addEventListener('click', () => {
    if (!vwPanel.hidden) return closeVw();
    if (vwDirty) paintViewers();
    closeVw = _.popover(vwPanel, vwBtn, () => vwBtn.setAttribute('aria-expanded', 'false'));
    vwBtn.setAttribute('aria-expanded', 'true');
    emit('viewers:open');
  });
  renderViewers();
  updCount();
})(window);
