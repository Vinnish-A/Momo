// 右侧 340px 互动栏：顶栏切换（公屏 / 亲密度榜 / 聊过的人各一个窗口）+ 在线观众按钮、
// 公屏弹幕列表（置顶、醒目留言、自动滚动、历史回翻、拍一拍、@提及）、
// 私聊工作区（27 / 芝士焗饭 / 小满 / 夜航 + 回放已故账号会话、信号约定系统提示、100% 兼容 WW.ui.dm.show）、
// 亲密度榜 1–8 名（4 个 24h 在线已故老账号 × 出事时间线 = 1F 密码，Act 5「救我」0.4–2.2s 错落熄灯）、
// 以及五幕叙事态轻盈输入框（保留 WW.ui.chat.inputEl 原生节点 + 行内灰色幽灵补全 + Tab 键帽补全）。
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
  if (!box) return;

  // ---------------------------------------------------------------- 名字颜色
  const NAME_COLORS = {
    '夜航': '#3f8682', '芝士焗饭': '#c9792b', '小满': '#5c914b', '27': '#7d7478',
    '在吗': '#8d8488', '橘子汽水': '#c87338', '阿柚': '#b38b2d', '小林': '#5c7fa8',
  };
  const PALETTE = ['#84689e', '#a86476', '#4f809e', '#9c754c', '#648f74', '#ac6b59', '#87755b', '#5d7896'];
  _.nameColor = function (name, c) {
    if (c) return c;
    if (NAME_COLORS[name]) return NAME_COLORS[name];
    let h = 0; for (const ch of String(name || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return PALETTE[h % PALETTE.length];
  };

  // ---------------------------------------------------------------- 自己（玩家）
  const self = { name: null, avatar: 'default', badge: null, tag: null, title: null, folded: false, mark: !!_.get('eyeMark', false) };
  chat.setSelf = function ({ name, avatar, badge, tag, title, folded } = {}) {
    if (title !== undefined) self.title = title ? String(title) : null;
    if (name != null) self.name = String(name);
    if (avatar != null) self.avatar = avatar || 'default';
    if (badge !== undefined) self.badge = badge;
    let restyle = false;
    if (tag !== undefined && (tag || null) !== self.tag) { self.tag = tag ? String(tag) : null; restyle = true; }
    if (folded !== undefined && !!folded !== self.folded) { self.folded = !!folded; restyle = true; }
    if (restyle && typeof restyleSelf === 'function') restyleSelf();
  };
  chat.self = () => Object.assign({}, self);
  const REGULARS = ['夜航', '芝士焗饭', '小满', '27'];
  const seenUsers = new Map();
  function noteUser(m) {
    if (!m || m.self || m.kind === 'self' || !m.user) return;
    if (['system', 'notice', 'recall', 'gift', 'join'].includes(m.kind)) return;
    const u = m.user;
    seenUsers.delete(u);
    seenUsers.set(u, { avatar: m.avatar || null, at: Date.now(), anon: !!m.anon });
    if (seenUsers.size > 80) seenUsers.delete(seenUsers.keys().next().value);
  }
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
    return `<img class="emo" src="${src}" alt="[${esc(name)}]" title="${esc(name)}" onerror="this.outerHTML=WW.ui._.emoPh('${esc(name)}')">`;
  }
  _.emoPh = (name) => `<span class="emo-ph"><img src="${_.avatarUrl('her')}" alt="">${esc(name)}</span>`;
  _.richText = function (text, opts = {}) {
    let s = esc(text);
    s = s.replace(/\[([^\[\]\s]{1,4})\]/g, (m, n) => emoteHtml(n) || m);
    const me = opts.selfName === undefined ? self.name : opts.selfName;
    const names = ['新来的'].concat(me && me.length ? [me] : []).map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = new RegExp('[@＠](?:' + names.join('|') + ')' + (me && me.length ? '|' + names[names.length - 1] : ''), 'g');
    s = s.replace(re, (m) => `<mark class="mention">${m}</mark>`);
    if (opts.atNames && opts.atNames.length) {
      const an = opts.atNames.filter((n) => n && n !== me).sort((a, b) => b.length - a.length).map((n) => esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (an.length) s = s.replace(new RegExp('(^|[^>])([@＠](?:' + an.join('|') + '))', 'g'), (m, pre, at) => pre + `<mark class="mention">${at}</mark>`);
    }
    return s;
  };

  const NO_AT = ['system', 'notice', 'recall', 'deleted', 'join', 'gift', 'self'];
  function mentionsMe(m) {
    if (!m || m.self || NO_AT.includes(m.kind)) return false;
    if (m.mention === true || (m.to && (m.to === 'me' || m.to === self.name))) return true;
    const tx = String(m.text || '');
    if (!/[@＠]/.test(tx)) return false;
    if (/[@＠]新来的/.test(tx)) return true;
    return !!(self.name && (tx.includes('@' + self.name) || tx.includes('＠' + self.name)));
  }
  chat.mentionsMe = mentionsMe;
  const stripAt = (tx) => String(tx || '').replace(new RegExp('^\\s*[@＠](?:新来的' + (self.name ? '|' + self.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '') + ')[\\s，,：:]*'), '') || String(tx || '');

  // ---------------------------------------------------------------- 渲染单条公屏消息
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
  // 旧记录只留下能单独读懂的文字。回放卡的 cover 和头像照常保留。
  function chatMessage(message, dmFrom) {
    const { img, src, thumb, fallbackImg, resolvedImg, caption, ...m } = message;
    const photo = m.kind === 'photo';
    const mine = m.self || m.kind === 'self';
    if (photo || img || src || thumb || caption) {
      const parts = photo ? [caption, m.text] : [m.text, caption];
      m.text = parts.find(v => v?.trim() && !['[图片]', '[截图]', '[发来一张画面截图]'].includes(v.trim()));
      if (!m.text) return null;
      if (photo) m.kind = dmFrom ? 'text' : mine ? 'self' : (m.her || m.user === t('host')) ? 'her' : 'viewer';
    }
    if (!mine && (dmFrom || m.user) === '27' && m.text === '我这边是这样的') {
      m.text = '我这边她端着杯子，半天没放下';
    }
    return m;
  }
  _.renderMsg = function (m, opts = {}) {
    if (!opts.ordinary) m = chatMessage(m);
    if (!m) return null;
    // 自习君只给操作提示署名。公屏记录、@ 名单和角色听见的对话里都没有这个观众。
    if (m.kind === 'notice') Object.assign(m, {kind:'assistant', user:'自习君',
      avatar:_.asset('img/mascot/normal.png'), color:'#457597'});
    const kind = m.kind || (m.self ? 'self' : 'viewer');
    const row = el('div', { class: 'msg k-' + kind });
    const rawUser = m.user ? m.user : '';
    if (kind === 'wand_frame') {
      const image=el('img',{src:m.cover,alt:'逗猫棒',decoding:'async'});
      image.style.cssText='display:block;width:100%;max-width:220px;aspect-ratio:16/9;border-radius:6px;object-fit:cover';
      row.append(el('div',{class:'m-body'},image));
      return row;
    }
    if (kind === 'fu' && m.fwd) {
      row.classList.add('is-fwd');
      const av = el('img', { src: _.avatarUrl(m.avatar || (m.self ? self.avatar : null), rawUser), alt: '' });
      row.append(el('div', { class: 'm-body' }, el('span', { class: 'm-fwd' }, av, el('b', { text: m.self ? '你' : rawUser }), el('span', { text: '转发了这条消息' })), fuCard(true)));
      return row;
    }
    if (kind === 'system' || kind === 'recall') {
      const text = m.text != null && kind === 'system' ? m.text : kind === 'recall' ? (m.text || t('recall', { user: rawUser })) : '';
      row.append(el('div', { class: 'm-body', text }));
      return row;
    }
    const isSelf = !!m.self || kind === 'self';
    const isHer = kind === 'her' || ((kind === 'qbox' || kind === 'clip' || kind === 'fu') && (rawUser === t('host') || m.her));
    if (isSelf) row.classList.add('is-self');
    if (isHer) row.classList.add('is-her');
    row.append(el('span', { class: 'm-time', text: _.timeLabel(m.time) }));
    const name = rawUser || (isHer ? t('host') : isSelf ? self.name || '' : '');
    const av = el('span', { class: 'm-av' }, el('img', { src: _.avatarUrl(m.avatar || (isSelf ? self.avatar : isHer ? 'her' : null), name), alt: '', loading: 'lazy', decoding: 'async' }));
    if (isSelf && (opts.mark != null ? opts.mark : self.mark)) av.append(el('span', { class: 'mark', 'aria-hidden': 'true' }));
    row.append(av);
    const body = el('div', { class: 'm-body' });
    let head = '';
    const regular = !opts.ordinary && !isSelf && !isHer && getIntimacyRanks().find(r=>r.name===name);
    const badge = opts.ordinary ? m.badge : regular ? (regular.level ?? regular.lv) : m.badge || (isSelf ? self.badge : null);
    if (isHer) head += `<span class="tag-host">${esc(t('hostTag'))}</span>`;
    else if (badge) head += _.badgeHtml(badge);
    const stag = isSelf && !opts.ordinary ? (opts.selfTag !== undefined ? opts.selfTag : self.tag) : null;
    if (name && kind !== 'gift') head += `<span class="m-name" data-user="${esc(name)}" style="color:${esc(isHer ? '' : _.nameColor(name, m.color))}">${esc(name)}</span>` + (isSelf && !opts.ordinary && self.title && opts.selfTitle !== false ? `<span class="m-title">${esc(self.title)}</span>` : '') + (stag ? `<span class="m-stag">${esc(stag)}</span>` : '') + `<span class="m-sep">：</span>`;
    const fold = !opts.ordinary && isSelf && (opts.folded !== undefined ? opts.folded : self.folded) && !['gift', 'qbox', 'clip', 'deleted', 'fu'].includes(kind);
    if (kind === 'qbox') {
      const q = String(m.text || '').replace(/^（提问箱）问：/, '');
      body.innerHTML = (name ? head : '') + `<span class="m-qbox">${icon('mail')}<em>${esc(t('qboxAsk'))}</em>${esc(q)}</span>`;
    } else if (kind === 'gift') {
      const txt = (m.text || t('giftLine', { user: name, gift: m.gift || t('cocoa'), n: m.count || 1 })).replace(/\s+×/, '×');
      body.innerHTML = (badge ? _.badgeHtml(badge) : '') + icon('cocoa') + `<span class="m-text">${esc(txt)}</span>`;
    } else if (kind === 'clip') {
      body.innerHTML = head + (m.text ? `<span class="m-text">${_.richText(m.text, opts)}</span>` : '');
      const cv = el('span', { class: 'cl-cv' });
      if (m.cover) cv.append(el('img', { src: m.cover, alt: '', decoding: 'async' }));
      cv.insertAdjacentHTML('beforeend', `<span class="cl-pl">${icon('play')}</span>`);
      if (m.dur) cv.append(el('span', { class: 'cl-dur tnum', text: m.dur }));
      const card = el('button', { class: 'm-clip', type: 'button', 'data-clip': m.clipId || '' }, cv,
        el('span', { class: 'cl-tx' }, el('span', { class: 'cl-t', text: (m.title || '') }), el('span', { class: 'cl-s', html: icon('play-circle') + esc((m.sub || t('clipSub'))) })));
      card.addEventListener('click', (e) => { e.stopPropagation(); emit('chat:clip', { clipId: m.clipId, title: (m.title || '') }); });
      body.append(card);
    } else if (kind === 'fu') {
      body.innerHTML = head;
      body.append(fuCard(false));
    } else if (kind === 'deleted') {
      body.innerHTML = head + `<span class="m-text is-deleted">${esc((m.text || t('deleted')))}</span>`;
    } else if (fold) {
      row.classList.add('is-folded');
      body.innerHTML = head + `<span class="m-fold">${esc(t('chatFolded'))}</span><span class="m-fold-tx">${_.richText(m.text, opts)}</span>`;
    } else {
      const ro = isSelf && !opts.atNames && chat.atNames ? Object.assign({}, opts, { atNames: chat.atNames() }) : opts;
      body.innerHTML = head + `<span class="m-text">${_.richText(m.text, ro)}</span>`;
    }
    row.append(body);
    return row;
  };
  function restyleSelf() {
    let map; try { map = byId; } catch (e) { return; }
    for (const [, cur] of map) {
      const m = cur && cur.msg; if (!m || !(m.self || m.kind === 'self') || !cur.el || !cur.el.isConnected) continue;
      const row = _.renderMsg(m);
      for (const a of cur.el.attributes) if (a.name !== 'class') row.setAttribute(a.name, a.value);
      for (const c of cur.el.classList) if (!/^(k-.*|is-self|is-folded|is-her)$/.test(c)) row.classList.add(c);
      cur.el.replaceWith(row); cur.el = row;
    }
  }

  // ================================================================ 骨架：公屏 / 亲密度榜 / 聊过的人各一个窗口 + 底部输入框
  box.innerHTML = '';
  box.dataset.tab = 'public';
  const {head, tabBar, tabPublicBtn, bodyWrap, list} = ui.liveLayout.publicChat();
  const tabIntBtn = el('button', { class: 'ctab', type: 'button', role: 'tab', 'data-ctab': 'intimacy', 'aria-selected': 'false', text: t('tabIntimacy') || '亲密度榜' });
  // 聊过的人一人一个窗口，和公屏并排；没聊过就没有
  const dmTabs = el('div', { class: 'dm-tabs' });
  tabBar.append(tabPublicBtn, tabIntBtn, dmTabs);
  const vwBtn = el('button', { class: 'vw-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'vw-panel' });
  head.append(tabBar, vwBtn);

  const vwPanel = el('div', { class: 'vw-panel', id: 'vw-panel', hidden: true, role: 'list' });
  // 顶部非阻塞私聊微横幅（收到 WW.ui.dm.show 时在 #chat 顶部滑出，点击即切到对应私聊会话）
  const dmBanner = el('div', { class: 'dm-mini-banner', hidden: true, role: 'status', 'aria-live': 'polite' });

  const pin = el('div', { class: 'chat-pin', html: icon('pin') + `<span>${esc(t('pinned'))}</span>` });
  const scArea = el('div', { class: 'sc-area', 'aria-live': 'polite' });
  chat.listEl = list;
  const empty = el('div', { class: 'chat-empty', text: t('chatEmpty') });
  const typingRow = el('div', { class: 'chat-typing', 'aria-live': 'polite' });
  const newBtn = el('button', { class: 'chat-new', type: 'button', hidden: true, html: icon('arrow-down') + esc(t('newMsgs')) });
  const atBtn = el('button', { class: 'chat-at', type: 'button', hidden: true, text: t('chatAt') });
  bodyWrap.append(list, empty, typingRow, atBtn, newBtn);

  // 私聊工作区（#dm-panel + .dm-msgs.dm-list.dm-feed 以原生兼容 api.js findBubbleHost('dm')）
  const dmPanel = el('div', { id: 'dm-panel', class: 'dm-panel', hidden: true });
  const dmThreadHead = el('div', { class: 'dm-thread-head' });
  const dmFeed = el('div', { class: 'dm-msgs dm-list dm-feed', role: 'log', 'aria-live': 'polite' });
  dmPanel.append(dmThreadHead, dmFeed);

  // 亲密度榜（#intimacy-panel：1–9 名，4 个 24h 在线已故账号 + 常驻，1F 密码来源 & Act 5 错落熄灯）
  const intPanel = el('div', { id: 'intimacy-panel', class: 'intimacy-panel', hidden: true });
  const intHead = el('div', { class: 'int-head' },
    el('div', { class: 'int-head-l' },
      el('span', { class: 'int-title', html: icon('rank') + '<span>亲密度榜</span>' })),
    el('div', { class: 'int-board-slot' }));
  const intList = el('ol', { class: 'int-list' });
  const intFoot = el('div', { class: 'int-foot' },
    el('span', { class: 'int-legend' }, el('i', { class: 'int-dot is-on' }), el('span', { text: '在线' })));
  intPanel.append(intHead, intList, intFoot);

  // 底部输入框：原生 input + 行内灰字补全（点灰字或按 Tab 收下，不显示按键提示）
  const input = el('textarea', { rows: 1, placeholder: t('inputPh'), autocomplete: 'off', enterkeyhint: 'send', 'aria-label': t('inputPh') });
  const ghostTypedEl = el('span', { class: 'cg-typed' });
  const ghostRestEl = el('span', { class: 'cg-rest' });
  const ghostTake = el('button', { type: 'button', class: 'cg-take', tabindex: '-1', text: '收下', hidden: true });
  const ghostMirror = el('div', { class: 'ci-ghost-mirror', 'aria-hidden': 'true', hidden: true }, ghostTypedEl, ghostRestEl);
  const {ciField, messageLimit, cc, sendBtn, ciBox, emoBtn} = ui.liveLayout.composer(input, ghostMirror, ghostTake);
  const giftBtn = el('button', { class: 'icon-btn gift-btn', type: 'button', 'aria-label': t('cocoa'), title: t('cocoa'), 'aria-haspopup': 'dialog',
    html: icon('cocoa') + '<svg class="g-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="g-ring-bg" cx="18" cy="18" r="16"/><circle class="g-ring-fg" cx="18" cy="18" r="16" pathLength="100"/></svg>' });
  const giftCnt = el('span', { class: 'cnt', hidden: true });
  giftBtn.append(giftCnt);
  const giftRing = giftBtn.querySelector('.g-ring-fg');
  const likeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('likeAria'), title: t('likeAria'), html: icon('heart') });
  const likeN = el('span', { class: 'like-n tnum' });
  const tools = el('div', { class: 'ci-tools' }, emoBtn, giftBtn, likeBtn, likeN, el('span', { class: 'grow' }));
  const emoPop = el('div', { class: 'chat-pop', hidden: true, role: 'dialog', 'aria-label': t('emotePanel') });
  const giftPop = el('div', { class: 'chat-pop', hidden: true, role: 'dialog', 'aria-label': t('giftTitle') });
  const inputArea = el('div', { class: 'chat-input' }, tools, ciBox);
  inputArea.append(emoPop, giftPop);
  inputArea.style.position = 'relative';

  box.append(head, vwPanel, dmBanner, pin, scArea, bodyWrap, dmPanel, intPanel, inputArea);

  // ================================================================ 切换控制器（公屏 | 亲密度榜 | 私聊窗口）
  let activeTab = 'public'; // 'public' | 'dm' | 'intimacy'
  let publicPhSaved = t('inputPh');
  let publicDisabledSaved = false;

  function syncComposerForTab() {
    if (activeTab === 'dm') {
      const curContact = dmState.current;
      const th = ensureThread(curContact);
      if (th.status === 'blocked') {
        input.disabled = true;
        input.placeholder = t('dmBlockedPh') || '对方已拒收你的私聊';
      } else if (th.status === 'deleted') {
        input.disabled = true;
        input.placeholder = t('dmDeletedPh') || '该账号已注销，无法发送消息';
      } else if (th.status === 'offline' && !isVisitor(curContact)) {
        input.disabled = true;
        input.placeholder = curContact + ' 已离开直播间';
      } else {
        input.disabled = publicDisabledSaved;
        input.placeholder = t('dmInputPh', { who: curContact });
      }
    } else {
      input.disabled = publicDisabledSaved;
      input.placeholder = publicPhSaved;
    }
    inputArea.hidden = activeTab === 'intimacy';
    syncGhostMirror();
    updCount();
  }

  chat.setTab = function (next, o = {}) {
    if (typeof o === 'string') o = { contact: o };
    if (next === 'board') next = 'intimacy';
    if (!['public', 'dm', 'intimacy'].includes(next)) next = 'public';
    if (next === 'dm') {
      const who = o.contact || dmState.current || dmOpened()[0];
      if (who) dmState.current = who; else next = 'public';
    }
    if(next!==activeTab)withdraw();
    activeTab = next;
    box.dataset.tab = next;
    for (const [b, k] of [[tabPublicBtn, 'public'], [tabIntBtn, 'intimacy']]) {
      const on = k === next;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    pin.hidden = next !== 'public';
    scArea.hidden = next !== 'public';
    bodyWrap.hidden = next !== 'public';
    dmPanel.hidden = next !== 'dm';
    intPanel.hidden = next !== 'intimacy';
    if (next === 'dm') {
      hideDmBanner();
      selectDmThread(dmState.current, { silent: !o.contact });
    } else {
      dmState.current = null;
      paintDmTabs();
      if (next === 'intimacy') paintIntimacy();
      else if (stick) scrollBottom();
    }
    syncComposerForTab();
    emit('ui:chatTab', { tab: next, fromMobile: !!o.fromMobile });
    return next;
  };
  chat.switchTab = (next, contactOrOpts) => chat.setTab(next, contactOrOpts);
  chat.tab = () => activeTab;
  tabPublicBtn.addEventListener('click', () => chat.setTab('public'));
  tabIntBtn.addEventListener('click', () => chat.setTab('intimacy'));

  // ================================================================ 五幕幽灵灰字补全（Tab Ghost-Text Mirror）
  const GHOST_POOLS = {
    act1: ['晚上好', '寞寞喝口水吧', '我也开始写了'],
    // 后面几幕由灰字自己接话，剧情钉住的几句优先。
    later: [],
  };
  const ghost = {
    mode: 'act1',
    list: GHOST_POOLS.act1.slice(),
    idx: 0,
    enabled: true,
  };

  // 剧情临时换掉某个私聊窗口的灰字（第三幕芝士私聊里的诱导：「说不定真是外卖员，开门看一眼呗」）
  const dmGhostOverride = new Map();
  // 临时暗号只占灰字层。用后端仍允许提前喊出的约定，发送照走公屏。
  let offered='', fade, quiet=0;
  function signalWords(){
    const s=WW.story?.current;
    if(s?.act!=='IV'||s.active||s.away)return [];
    const agreed=WW.director.st.agreedSignalWords||{};
    const words=s.bound.filter(name=>s.choices.includes('early_'+name)).map(name=>agreed[name]).filter(Boolean);
    const custom=words.filter(word=>word!=='救我');
    return [...new Set(custom.length?custom:words)];
  }
  function withdraw(){
    if(!offered)return;
    offered='';
    fade.cancel();
    updCount();
    syncGhostMirror();
  }
  function offerSignal(word){
    offered=word;
    updCount();
    syncGhostMirror();
    fade=ghostRestEl.animate([{opacity:0},{opacity:1,offset:.14},{opacity:1,offset:.8},{opacity:0}],4900);
    fade.onfinish=withdraw;
  }
  input.addEventListener('compositionstart',withdraw);
  input.addEventListener('input',()=>{quiet=0;withdraw();});
  document.addEventListener('visibilitychange',withdraw);
  _.on('story:stage',withdraw);
  _.on('modal:open',withdraw);
  setInterval(()=>{
    if (WW.controlHorror?.frozen) return;
    const words=signalWords();
    const free=words.length && activeTab==='public' && !composing && !input.disabled && !input.value &&
      !document.hidden && input.offsetWidth && !WW.director.modalOpen && !WW.games?.running && ghost.enabled;
    if(offered){
      if(!free || !words.includes(offered))withdraw();
      return;
    }
    if(!free)return;
    const log=WW.traces.data();
    const cue=log.signalCue || {count:0,max:2+Math.floor(Math.random()*2),gap:16000+Math.random()*12000};
    if(!log.signalCue){log.signalCue=cue;WW.traces.save(log);}
    if(cue.count>=cue.max || (quiet+=500)<cue.gap)return;
    quiet=0;
    offerSignal(words[cue.count++%words.length]);
    cue.gap=53000+Math.random()*32000;
    WW.traces.save(log);
  },500);
  // 只取当前窗口实际露出来的几句，草稿、光标和没发出的字留在网页。
  let pencilled = null, adopted = null, drawing = false, nextPen = 0, lastWindow = '';
  const surface = () => activeTab === 'dm' ? 'dm:' + dmState.current : activeTab;
  function availablePen() {
    const s = WW.story?.current;
    return s && ui.live && !ui.launcher.isOpen() && ['II','III','IV'].includes(s.act) && !s.away && !s.active && !s.absent &&
      !document.hidden && !WW.games?.running && !WW.ui.live.isPaused() &&
      !WW.director.kicking && !WW.director.hold && !WW.director.peakOn;
  }
  function windowLines(ch) {
    const rows = ch==='qbox' ? ui.qbox.history().slice(0,3).reverse().flatMap(r=>[
        ['匿名',r.q || r.question],['寞寞',r.a || r.answer]]) :
      ch==='public' ? chat.recent(10).filter(m=>m.user && !['notice','system','recall','deleted','gift'].includes(m.kind))
        .map(m=>[m.self?'我':m.user,m.text]) :
      dmState.threads.get(ch.slice(3)).msgs.slice(-6).filter(m=>m.kind==='text').map(m=>[m.self?'我':ch.slice(3),m.text]);
    return rows.filter(([,text])=>text).slice(-6).map(([speaker,text])=>({speaker:[...speaker].slice(0,32).join(''),text:[...String(text)].slice(0,320).join('')}));
  }
  const penWindow = () => ui.qbox.isOpen() ? 'qbox' : surface();
  let windowChange = 0;
  function switchWindow() { windowChange++; clearPen(); }
  function clearPen() {
    if (!pencilled) return;
    pencilled = null;
    syncGhostMirror();
    ui.qbox.refreshGhost?.();
  }
  chat.boxGhost = () => pencilled?.channel==='qbox' ? pencilled.line : '';
  async function drawPen() {
    if (!availablePen()) { clearPen(); return; }
    const channel = penWindow(), box = channel==='qbox';
    if (channel==='intimacy' || (!box && (!input.offsetWidth || input.disabled || WW.director.modalOpen)) ||
        (box && (ui.qbox.pending() || ui.qbox.isLocked() || WW.director.st.qbox.gray)) ||
        (channel.startsWith('dm:') && (!DM_REGULARS.includes(dmState.current) ||
          dmState.threads.get(dmState.current)?.status!=='online' || dmGhostOverride.has(dmState.current)))) {
      clearPen();return;
    }
    const rows = windowLines(channel), ticket=WW.story.current.ticket;
    const key = JSON.stringify([ticket,channel,rows]);
    if (pencilled && (key!==pencilled.key || performance.now()>=pencilled.end)) clearPen();
    if (!rows.length || drawing || key===lastWindow || performance.now()<nextPen ||
        (box ? ui.qbox.draft() : (composing || input.value || currentGhostCandidate()))) return;
    const windowId=windowChange;
    nextPen=performance.now()+8500;
    drawing=true;
    try {
      const line=await WW.api.ghostPen(channel,rows);
      if (windowId!==windowChange || !availablePen() || penWindow()!==channel || WW.story.current.ticket!==ticket ||
          JSON.stringify(windowLines(channel))!==JSON.stringify(rows) ||
          (box ? ui.qbox.draft() || ui.qbox.pending() : input.value || composing || currentGhostCandidate())) return;
      lastWindow=key;
      if(!line) return;
      pencilled={channel,key,line,end:performance.now()+17000};
      nextPen=performance.now()+22000;
      if(box) ui.qbox.refreshGhost(); else syncGhostMirror();
    } catch (error) { console.warn('灰字没写完',error.name); }
    finally { drawing=false; }
  }
  setInterval(drawPen, 2400);
  for (const event of ['ui:chatTab','dm:thread','qbox:open','qbox:close','qbox:submit','story:node']) _.on(event, switchWindow);
  document.addEventListener('visibilitychange', switchWindow);
  input.addEventListener('input',()=>{ adopted=null; });
  function currentGhostCandidate() {
    if (!ghost.enabled || input.disabled || input.classList.contains('is-tug-war')) return '';
    if (activeTab === 'intimacy') return '';
    // 同桌模式里，只有她问留不留的那三问才有灰字，一离开就没了
    if (/^stay[123]$/.test(WW.story?.current?.node)) return WW.story.current.gray || '';
    if (WW.climax?.phase === 'tablemate') return '';
    if (offered && activeTab==='public' && !input.value) return offered;
    if (activeTab==='public' && WW.story?.current?.node==='empty' && input.value) {
      return ['椅子怎么空了，笔还在桌上','她刚才一直在听吗'].find(line=>line.startsWith(input.value)) || '';
    }
    if (chat.localGhost && activeTab==='public') return chat.localGhost;
    if (activeTab === 'dm') {
      const th = dmState.threads.get(dmState.current);
      if (th && th.status !== 'online') return '';
      if (dmGhostOverride.has(dmState.current)) return dmGhostOverride.get(dmState.current);
      return pencilled?.channel===surface() ? pencilled.line : '';
    }
    if (pencilled?.channel==='public') return pencilled.line;
    const arr = ghost.list || [];
    return arr.length ? String(arr[ghost.idx % arr.length] || '') : '';
  }

  function syncGhostMirror() {
    drawGhostMirror();
    ghostTake.hidden = ghostMirror.hidden;
  }
  function drawGhostMirror() {
    const cand = currentGhostCandidate();
    const val = input.value || '';
    if (!cand) {
      ghostMirror.hidden = true;
      if (activeTab === 'public' && !input.classList.contains('is-tug-war') && input.placeholder === '') {
        input.placeholder = publicPhSaved ?? t('inputPh');
      }
      return;
    }
    if (val === '') {
      // 空输入时灰字取代原生 placeholder，避免重影
      if (input.placeholder && !input.classList.contains('is-tug-war')) input.placeholder = '';
      ghostTypedEl.textContent = '';
      ghostRestEl.textContent = cand;
      ghostMirror.hidden = false;
      return;
    }
    if (cand.startsWith(val) && cand.length > val.length) {
      ghostTypedEl.textContent = val;
      ghostRestEl.textContent = cand.slice(val.length);
      ghostMirror.hidden = false;
    } else {
      ghostMirror.hidden = true;
    }
  }

  function completeGhost() {
    const cand = currentGhostCandidate();
    const val = input.value || '';
    if (!cand || input.disabled) return false;
    if (val !== '' && !(cand.startsWith(val) && cand.length > val.length)) return false;
    withdraw();
    adopted = {channel:surface(),text:cand};
    clearPen();
    input.value = cand;
    updCount();
    syncGhostMirror();
    try {
      input.focus({ preventScroll: true });
      const end = input.value.length;
      input.setSelectionRange(end, end);
    } catch (e) { /* ignore */ }
    emit('chat:input', { value: input.value, ghostCompleted: true });
    return true;
  }
  chat.completeGhost = completeGhost;
  chat.echo = text => {
    chat.localGhost = text;
    syncGhostMirror();
  };
  input.addEventListener('input', () => { if (chat.localGhost) chat.echo(''); });

  chat.setGhost = function (textOrList, mode) {
    if (mode && GHOST_POOLS[mode]) ghost.mode = mode;
    else if (mode) ghost.mode = String(mode);
    if (textOrList == null || textOrList === false) {
      ghost.list = [];
      ghost.idx = 0;
    } else if (Array.isArray(textOrList)) {
      ghost.list = textOrList.map((x) => String(x || '').trim()).filter(Boolean);
      ghost.idx = 0;
    } else {
      const s = String(textOrList || '').trim();
      const base = GHOST_POOLS[ghost.mode] || [];
      ghost.list = s ? [s].concat(base.filter((x) => x !== s)) : base.slice();
      ghost.idx = 0;
    }
    syncGhostMirror();
    return currentGhostCandidate();
  };
  chat.setDmGhost = function (user, text) {
    if (!user) return;
    if (text) dmGhostOverride.set(String(user), String(text));
    else dmGhostOverride.delete(String(user));
    try { syncGhostMirror(); } catch (e) { /* ignore */ }
  };
  chat.ghostState = () => ({ mode: ghost.mode, list: ghost.list.slice(), index: ghost.idx, current: currentGhostCandidate() });

  // 灰字只在玩家明确收下时才填进输入框：电脑上按 Tab，触屏上点发送键左边的「收下」。点输入框本身只是放光标
  ghostTake.addEventListener('mousedown', (e) => e.preventDefault());
  ghostTake.addEventListener('click', () => completeGhost());

  _.on('story:stage', (e) => {
    const stg = (e && +e.stage) || (+doc.documentElement.dataset.stage) || 1;
    const nextMode = stg >= 2 ? 'later' : 'act1';
    chat.setGhost(GHOST_POOLS[nextMode], nextMode);
  });

  // ================================================================ 私聊工作区（WW.ui.dm）
  const DM_REGULARS = ['27', '芝士焗饭', '小满', '夜航'];
  const DM_OLD = ['在吗', '橘子汽水', '阿柚', '小林'];   // 收得到、没人看的号。只有后三个在回放里会有人回一次
  const dmState = {
    current: null,   // 正开着的私聊窗口
    threads: new Map(),
    pendingOnReply: new Map(),
    agreedSignal: new Set(),
    bannerTimer: 0,
    seq: 0,
  };

  function ensureThread(who) {
    who = String(who);
    if (!dmState.threads.has(who)) {
      const status = WW.runState?.get().deadDmIntercepted[who] ? 'deleted' : 'online';
      dmState.threads.set(who, { name: who, status, unread: 0, msgs: [] }); // 'online' | 'blocked' | 'deleted' | 'offline'
    }
    return dmState.threads.get(who);
  }
  const isVisitor = name => !!name && name === WW.director?.st?.said?.precName;
  const visitorGone = name => isVisitor(name) && WW.director.st.said.visitorGone;
  const dmOpened = () => [...dmState.threads.values()].filter((th) => th.msgs.length || th.name === dmState.current).map((th) => th.name);
  // 走了的人和旧号都不看私聊
  const unheard = (th) => visitorGone(th.name) || th.status === 'offline' || DM_OLD.includes(th.name);
  // 旧号的窗口刷新后只剩玩家自己发的，回放里漏出来的话不留
  function restoreDm() {
    const saved = _.get('dmThreads', null);
    dmState.threads.clear();
    dmState.seq = Number(saved?.seq) || 0;
    dmState.agreedSignal = new Set(Array.isArray(saved?.signals) ? saved.signals : []);
    // 聊天栏比导演先加载。这个名字只属于当前存档，不进常驻或转发名单。
    const visitor = saved?.visitor;
    const names = [...DM_REGULARS, ...DM_OLD];
    if (visitor) names.push(visitor);
    for (const name of names) {
      const row = saved?.threads?.[name];
      if (!row && DM_OLD.includes(name)) continue;
      const th = ensureThread(name);
      if (Array.isArray(row?.msgs)) {
        const rows = row.msgs.slice(-80).map(m => chatMessage(m, name));
        const unread = row.unread ? rows.slice(-row.unread).filter(Boolean).length : 0;
        Object.assign(th, row, {name, msgs: rows.filter(Boolean), unread});
      }
    }
    if (saved) saveDm(visitor);
  }
  function saveDm(visitor = WW.director?.st?.said?.precName) {
    const threads = Object.fromEntries(DM_REGULARS.map((name) => [name, ensureThread(name)]));
    for (const name of DM_OLD) {
      const th = dmState.threads.get(name);
      if (th) threads[name] = { ...th, msgs: th.msgs.filter((m) => m.self) };
    }
    const thread = visitor && dmState.threads.get(visitor);
    if (thread) threads[visitor] = thread;
    _.set('dmThreads', {threads, visitor: thread?.name, seq: dmState.seq, signals: [...dmState.agreedSignal]});
  }
  restoreDm();

  function totalDmUnread() {
    let n = 0;
    for (const th of dmState.threads.values()) n += th.unread || 0;
    return n;
  }

  function syncDmDots() {
    const unread = totalDmUnread() > 0;
    if (ui.mobileTabs && ui.mobileTabs.setDot) ui.mobileTabs.setDot('dm', unread);
  }

  function statusMeta(st) {
    if (st === 'blocked') return { text: '已拉黑拒收', cls: 'is-blocked' };
    if (st === 'deleted') return { text: '已注销', cls: 'is-deleted' };
    if (st === 'offline') return { text: '已离开', cls: 'is-offline' };
    return { text: '在线', cls: 'is-online' };
  }

  function paintDmTabs() {
    const names = dmOpened();
    dmTabs.replaceChildren(...names.map((name) => {
      const th = ensureThread(name), on = activeTab === 'dm' && dmState.current === name;
      const b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(on), 'data-who': name, title: name,
        class: 'ctab dm-contact ' + statusMeta(th.status).cls + (on ? ' is-on' : '') },
        el('img', { src: _.avatarUrl(null, name), alt: '' }),
        el('span', { text: name }),
        el('i', { class: 'dmc-dot', hidden: !(th.unread > 0) }));
      b.addEventListener('click', () => chat.setTab('dm', { contact: name }));
      return b;
    }));
    // 挤不下就只留头像，正在聊的那个还带名字：开了四五个私聊，每个人都点得到
    dmTabs.classList.remove('is-tight');
    dmTabs.classList.toggle('is-tight', dmTabs.scrollWidth > dmTabs.clientWidth);
    dmTabs.querySelector('.is-on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    ui.mobileTabs?.setShown('dm', names.length > 0);
  }

  function renderDmBubble(m) {
    if (m.kind === 'system' || m.kind === 'signal') {
      return el('div', { class: 'dm-sys' + (m.kind === 'signal' ? ' is-signal' : ''), 'data-mid': m.id },
        icon(m.kind === 'signal' ? 'shield' : 'check'),
        el('span', { text: m.text }));
    }
    const mine = !!m.self;
    const row = el('div', { class: 'dm-msg' + (mine ? ' is-me' : '') + (m.kind === 'deleted' ? ' is-deleted' : ''), 'data-mid': m.id });
    const av = el('img', { class: 'dmm-av', src: _.avatarUrl(mine ? self.avatar : m.avatar, mine ? (self.name || '我') : m.from), alt: '' });
    const bubble = el('div', { class: 'dmm-bubble' });
    const meta = el('div', { class: 'dmm-meta' },
      el('b', { text: mine ? (self.name || '我') : m.from }),
      el('time', { class: 'tnum', text: _.timeLabel(m.time) }));
    bubble.append(meta);
    if (m.text) {
      bubble.append(el('p', { class: 'dmm-text' + (m.kind === 'deleted' ? ' is-wiped' : ''), text: m.text }));
    }
    if (mine) meta.append(el('small', { class: 'dmm-read' + (m.read ? ' is-read' : ''), text: m.read ? '已读' : '未读' }));
    if (mine) row.append(bubble, av);
    else row.append(av, bubble);
    return row;
  }

  function paintDmThread() {
    if (!dmState.current) return;
    const th = ensureThread(dmState.current);
    const sm = statusMeta(th.status);
    dmThreadHead.innerHTML = '';
    if (th.status !== 'online') dmThreadHead.append(el('span', { class: 'dmth-badge ' + sm.cls, text: sm.text }));
    dmThreadHead.hidden = !dmThreadHead.children.length;
    dmFeed.innerHTML = '';
    for (const m of th.msgs) dmFeed.append(renderDmBubble(m));
    requestAnimationFrame(() => { dmFeed.scrollTop = dmFeed.scrollHeight; });
  }

  function selectDmThread(who, o = {}) {
    const th = ensureThread(who);
    dmState.current = th.name;
    th.unread = 0;
    saveDm();
    syncDmDots();
    paintDmTabs();
    paintDmThread();
    syncComposerForTab();
    if (!o.silent) emit('dm:thread', { user: th.name });
  }

  function hideDmBanner() {
    clearTimeout(dmState.bannerTimer);
    dmBanner.hidden = true;
    dmBanner.innerHTML = '';
  }

  function showDmBanner(from, text, o = {}) {
    clearTimeout(dmState.bannerTimer);
    dmBanner.innerHTML = '';
    const openBtn = el('button', { type: 'button', class: 'dmb-main' },
      el('img', { src: _.avatarUrl(o.avatar, from), alt: '' }),
      el('div', { class: 'dmb-tx' },
        el('div', { class: 'dmb-top' }, el('span', { class: 'dmb-tag', text: '新私聊' }), el('b', { text: from })),
        el('p', { text })),
      el('span', { class: 'dmb-cta', text: '查看' }));
    const xBtn = el('button', { type: 'button', class: 'icon-btn dmb-x', 'aria-label': t('close'), html: icon('close') });
    openBtn.addEventListener('click', () => {
      dmApi.openThread(from);
    });
    xBtn.addEventListener('click', (e) => { e.stopPropagation(); hideDmBanner(); });
    dmBanner.append(openBtn, xBtn);
    dmBanner.hidden = false;
    dmState.bannerTimer = setTimeout(hideDmBanner, o.ms || 6500);
  }

  const taken = who => who === '芝士焗饭' && WW.director?.st?.said?.cheeseTakenAt;
  function receipt(m, read) {
    if (!m) return;
    m.read = read;
    saveDm();
    const label = dmFeed.querySelector('[data-mid="' + CSS.escape(m.id) + '"] .dmm-read');
    if (label) { label.textContent = read ? '已读' : '未读'; label.classList.toggle('is-read', read); }
  }
  function appendDmMessage(who, msg) {
    msg = chatMessage(msg, who);
    if (!msg || (!msg.self && (taken(who) || visitorGone(who)))) return null;
    const th = ensureThread(who);
    const entry = Object.assign({
      id: msg.id || ('dmm' + (++dmState.seq)),
      from: msg.self ? (self.name || '我') : th.name,
      self: !!msg.self,
      text: msg.text != null ? String(msg.text) : '',
      kind: msg.kind || 'text',
      time: msg.time || Date.now(),
      avatar: msg.avatar || null,
    });
    if (entry.self) {
      entry.read = !!taken(who);
      if (!entry.read && !unheard(th)) setTimeout(() => {
        if (dmState.threads.get(who) !== th || taken(who) || unheard(th)) return;
        receipt(entry, true);
      }, 1800);
    } else if (entry.kind === 'text') receipt(th.msgs.findLast(m => m.self), true);
    if (!entry.self && entry.kind === 'text' && entry.text) WW.traces.received(who, entry.text);
    th.msgs.push(entry);
    if (th.msgs.length > 80) th.msgs = th.msgs.slice(-80);
    const viewingThis = activeTab === 'dm' && dmState.current === th.name;
    if (!entry.self && entry.kind !== 'system' && !viewingThis) {
      th.unread = (th.unread || 0) + 1;
      syncDmDots();
    }
    paintDmTabs();
    if (viewingThis) {
      dmFeed.append(renderDmBubble(entry));
      requestAnimationFrame(() => { dmFeed.scrollTop = dmFeed.scrollHeight; });
    }
    saveDm();
    return entry;
  }

  function markSignalAgreed(who) {
    if (dmState.agreedSignal.has(who)) return;
    dmState.agreedSignal.add(who);
    if (WW.runState && WW.runState.get) {
      const rs = WW.runState.get();
      const next = Array.from(new Set([].concat(rs.agreedActors || [], [who])));
      WW.runState.patch({ agreedActors: next });
    }
    emit('dm:signal_agreed', { actor: who, signal });
  }

  async function standaloneDmReply(to, userText, dmOpts = {}) {
    const th = ensureThread(to);
    if (th.status !== 'online') return;
    const cleanTxt = String(userText || '').replace(/[\u200b-\u200f\u2028-\u202f\ufeff]/g, '').trim();
    if (!cleanTxt) return;

    // 他没接上话就隔一会儿再替玩家送一遍，回得晚一点。一直接不上，就是他已读没回
    let res;
    for (const wait of [4000, 10000, 20000, 0]) {
      res = await WW.api.sendDm(to, cleanTxt, { autoApply: true, ...dmOpts });
      if (!res.failure) break;
      console.warn('[dm] 没接上', to, res.failure);
      if (!wait) return;
      await new Promise((done) => setTimeout(done, wait));
      if (th.status !== 'online' || taken(to) || WW.director.st.ended) return;
    }
    if (!res.ok || th.status !== 'online' || taken(to)) return;
    const bubbles = Array.isArray(res.reply) && res.reply.length ? res.reply : [];
    const muts = res.mutations || {};
    bubbles.forEach((bTxt, idx) => {
      setTimeout(() => {
        if (th.status !== 'blocked') appendDmMessage(to, { text: bTxt });
      }, idx * 460);
    });
    const arcVals = Object.values(muts).map(String);
    if (arcVals.some((v) => v.includes('HOSTILE_LOCKED'))) {
      if (to === '夜航' && WW.director?.st) WW.director.st.yehangHostileLocked = true;
      setTimeout(() => dmApi.setStatus(to, 'blocked'), 620);
      return;
    }
    const isShaky = arcVals.some((v) => v.includes('SHAKY'));
    const isSolid = arcVals.some((v) => v.includes('SOLID') || v.includes('WILLING_SACRIFICE'));

    if (isSolid || isShaky) {
      markSignalAgreed(to);
      const marginVal = isShaky ? 0.42 : 0.92;
      if (WW.director?.st) {
        if (!Array.isArray(WW.director.st.agreedActors)) WW.director.st.agreedActors = [];
        if (!WW.director.st.agreedActors.includes(to)) WW.director.st.agreedActors.push(to);
        WW.director.st.agreedSignalWords = Object.assign({}, WW.director.st.agreedSignalWords, { [to]: muts.signal });
        WW.director.st.convictionMargin = Object.assign({}, WW.director.st.convictionMargin, { [to]: marginVal });
        WW.director.save?.();
      }
      if (WW.runState && typeof WW.runState.get === 'function') {
        const curMargins = (WW.runState.get().convictionMargin) || {};
        WW.runState.patch({ convictionMargin: Object.assign({}, curMargins, { [to]: marginVal }) });
      }
    }
  }

  const dmApi = (ui.dm = ui.dm || {});
  dmApi.viewing = who => activeTab==='dm' && dmState.current===who;
  dmApi.taken = function () {
    const who = '芝士焗饭';
    if (taken(who)) return;
    WW.director.st.said.cheeseTakenAt = Date.now();
    WW.director.save();
    dmState.pendingOnReply.delete(who);
    const last = ensureThread(who).msgs.findLast(m => m.self);
    if (last && !last.read) setTimeout(() => receipt(last, true), 6000 + Math.random() * 4000);
  };
  dmApi._workspaceShow = function (from, text, o = {}) {
    if (taken(from) || visitorGone(from)) return;
    from = String(from || '27');
    const cleanText = chatMessage({ text: String(text || '') }, from).text;
    if (!cleanText.trim()) return;
    const id = 'dm' + (++dmState.seq);
    appendDmMessage(from, {
      id,
      text: cleanText,
      avatar: o.avatar || null,
      time: Date.now(),
    });
    if (o.systemNotice) appendDmMessage(from, { kind: 'signal', text: o.systemNotice });
    if (typeof o.onReply === 'function') dmState.pendingOnReply.set(from, { id, fn: o.onReply });
    const viewingThis = activeTab === 'dm' && dmState.current === from;
    if (!viewingThis) showDmBanner(from, cleanText, o);
    emit('ui:dm', { id, from, text: cleanText, action: 'show' });
    return id;
  };
  dmApi.restoreDialogue = (lines, replace) => {
    if (replace) {
      dmState.threads.clear();
      dmState.agreedSignal.clear();
      chatLog.reset();
    }
    for (const name of DM_REGULARS) {
      const th=ensureThread(name);
      const history=lines.filter(l=>l.channel==='dm:'+name);
      // 旧版把游客重连时的固定私聊也存在浏览器里。以迁移后的对话为准。
      if (!replace && name==='夜航' && !history.some(l=>l.actor===name && l.text==='少在公屏问这些')) {
        const index=th.msgs.findIndex(m=>!m.self && m.text==='少在公屏问这些');
        if (index>=0) {
          if (index>=th.msgs.length-th.unread) th.unread--;
          th.msgs.splice(index,1);
        }
      }
      if (!history.length || (!replace && th.msgs.length)) continue;
      th.msgs=history.map((l,i)=>chatMessage({id:'dms'+(++dmState.seq),kind:'text',
        from:l.actor||self.name,self:!l.actor,text:l.text,time:Date.now()-(history.length-i)*3000}, name)).filter(m => m?.text);
    }
    saveDm();
    paintDmTabs();
    paintDmThread();
  };
  dmApi.show = function (from, text, o = {}) {
    return dmApi._workspaceShow(from, text, o);
  };
  dmApi.push = (who, msg) => appendDmMessage(who, msg || {});
  dmApi.openThread = function (who) {
    function open() {
      if (root.matchMedia('(max-width: 760px)').matches) ui.mobileTabs.set('dm');
      chat.setTab('dm', {contact:who});
    }
    if (!ui.route()) return open();
    WW.bus.once('ui:route', open);
    ui.go('/');
  };
  dmApi.setStatus = function (who, status) {
    const th = ensureThread(who);
    const mapped = status === 'HOSTILE_LOCKED' ? 'blocked' : (['online', 'blocked', 'deleted', 'offline'].includes(status) ? status : 'online');
    th.status = mapped;
    saveDm();
    paintDmTabs();
    if (dmState.current === th.name) paintDmThread();
    syncComposerForTab();
    emit('dm:status', { user: th.name, status: mapped });
  };
  dmApi.threads = () => Array.from(dmState.threads.values()).map((th) => ({
    name: th.name, status: th.status, unread: th.unread, messages: th.msgs.slice(),
  }));
  // 能转发给谁：四位常驻和没人看的号，不管在不在线。收不到的（注销、拉黑）垫底，其余按最近聊过的先后
  dmApi.canContact = name => DM_REGULARS.includes(name) || DM_OLD.includes(name);
  dmApi.contacts = () => [...DM_REGULARS, ...DM_OLD].map((name) => {
    const { status, msgs } = ensureThread(name);
    return { name, status, open: status === 'online' || status === 'offline',
      label: status === 'online' ? '' : statusMeta(status).text, last: msgs.length ? +msgs.at(-1).time : 0 };
  }).sort((a, b) => b.open - a.open || b.last - a.last);
  // 游客生前只在搭话和求证时分别接一次。两段用同一个私聊窗口。
  const visitorReplies = new Set();
  function visitorReply(th) {
    const {node, visitor_dm: lines} = WW.story.current;
    const key = node === 'visitor' ? 'alive_reply' : node === 'visitor_return' ? 'urgent_reply' : null;
    const said = WW.director.st.said;
    const canSpeak = () => dmState.threads.get(th.name) === th && !unheard(th) &&
      WW.story.current.node === node && !said.visitorQuiet &&
      (node === 'visitor' ? !said.precedent : said.askedVisitor);
    if (!key || !canSpeak() || visitorReplies.has(key) || th[key]) return;
    visitorReplies.add(key);
    setTimeout(() => {
      visitorReplies.delete(key);
      if (!canSpeak()) return;
      th[key] = true;
      dmApi.show(th.name, lines[key], {reply:true});
    }, 2100);
  }

  dmApi.send = function (to, text, dmOpts = {}) {
    if (!_.named()) { WW.director.askName(); return false; }
    const target = String(to || dmState.current);
    const th = ensureThread(target);
    const val = String(text || '').trim();
    if (!val || !(th.status === 'online' || (th.status === 'offline' && (dmOpts.forwarded_qbox || isVisitor(target))))) return false;
    if (!navigator.onLine) { ui.toast('网络断了，连上后再发吧。'); return false; }
    const entry = appendDmMessage(target, { self: true, text: val, time: Date.now() });
    if (isVisitor(target) || taken(target)) {
      if (isVisitor(target) && !unheard(th)) visitorReply(th);
      emit('dm:send', { to: target, text: val });
      return true;
    }
    const hook = dmState.pendingOnReply.get(target);
    if (hook) {
      dmState.pendingOnReply.delete(target);
      emit('ui:dm:reply', { id: hook.id, to: target, text: val });
      try { hook.fn(val); } catch (e) { /* ignore */ }
    }
    emit('dm:send', { to: target, text: val });
    if (!hook && !unheard(th)) standaloneDmReply(target, val, dmOpts).catch((error) => {
      console.warn('[dm] 没送到', target, error);
      receipt(entry, false);
    });
    return true;
  };
  dmApi.forwardQbox = function (target, item) {
    const cardText = `【转发提问箱记录】问「${item.q}」→ 答「${item.a}」`;
    return dmApi.send(target, cardText, { forwarded_qbox: { q: item.q, a: item.a }, forwarded_post: item.posted });
  };
  // 回放已故账号私聊：显示 4.5s 真相 → 触发寞寞顿住盯镜头回调 → 原地抹除为 [该消息已被删除] 并标为已注销
  dmApi.triggerReplayDeadDm = function (who, vodId, secretText, onWipe) {
    const name = String(who || '橘子汽水');
    const th = ensureThread(name);
    th.status = 'online';
    const entry = appendDmMessage(name, { text: secretText, time: Date.now() });
    th.status = 'offline';
    syncComposerForTab();
    emit('dm:dead_triggered', { user: name, vodId, id: entry.id });
    setTimeout(() => {
      entry.text = '[该消息已被删除]';
      entry.kind = 'deleted';
      th.status = 'deleted';
      saveDm();
      const domNode = dmFeed.querySelector(`[data-mid="${entry.id}"]`);
      if (domNode) domNode.replaceWith(renderDmBubble(entry));
      paintDmTabs();
      if (dmState.current === name) paintDmThread();
      syncComposerForTab();
      if (typeof onWipe === 'function') { try { onWipe(); } catch (e) { /* ignore */ } }
      emit('dm:dead_recalled', { user: name, vodId, id: entry.id });
    }, 4500);
    return entry.id;
  };
  // Ending C 三态余波更新私聊会话
  dmApi.clear = function () { hideDmBanner(); };

  _.on('mogents:trust', (p) => {
    if (p && p.actor && p.state === 'HOSTILE_LOCKED') dmApi.setStatus(p.actor, 'blocked');
  });

  // ================================================================ 亲密度榜 1–8 名（WW.ui.intimacy）
  const intState = {
    extinguished: new Set(),
    deceasedGrey: false,
  };

  function getIntimacyRanks() {
    if (WW.runState && WW.runState.get) {
      const rs = WW.runState.get();
      if (Array.isArray(rs.intimacyRanks) && rs.intimacyRanks.length === 8) return rs.intimacyRanks;
    }
    return [
      { rank: 1, name: '在吗', day: 0, deceased: true, level: 1, hours: 24744, score: 99420 },
      { rank: 2, name: '夜航', day: 1, deceased: false, level: 7, hours: 7410, score: 79640 },
      { rank: 3, name: '橘子汽水', day: 412, deceased: true, level: 3, hours: 14856, score: 71280 },
      { rank: 4, name: '27', day: 2, deceased: false, level: 12, hours: 6820, score: 64550 },
      { rank: 5, name: '阿柚', day: 655, deceased: true, level: 4, hours: 9024, score: 58190 },
      { rank: 6, name: '芝士焗饭', day: 988, deceased: false, level: 5, hours: 1018, score: 51420 },
      { rank: 7, name: '小林', day: 868, deceased: true, level: 3, hours: 3912, score: 44860 },
      { rank: 8, name: '小满', day: 5, deceased: false, level: 3, hours: 4180, score: 39210 },
    ];
  }

  function paintIntimacy() {
    const ranks = getIntimacyRanks();
    intList.innerHTML = '';
    const FALLBACK_HOURS = { '在吗': 24744, '橘子汽水': 14856, '阿柚': 9024, '夜航': 7410, '27': 6820, '芝士焗饭': 1018, '小满': 4180, '小林': 3912 };
    for (const rawR of ranks) {
      const r = Object.assign({
        avatar: rawR.avatar || rawR.av || null,
        level: rawR.level != null ? rawR.level : (rawR.lv || 0),
        hours: rawR.hours != null ? rawR.hours : (FALLBACK_HOURS[rawR.name] || (rawR.days ? rawR.days * 8 : 3600)),
        score: rawR.score != null ? rawR.score : Math.max(18000, 106800 - (rawR.rank || 5) * 7320),
      }, rawR);
      if (r.hours == null) r.hours = FALLBACK_HOURS[r.name] || 3600;
      if (r.score == null) r.score = Math.max(18000, 106800 - (r.rank || 5) * 7320);
      const isDead = !!r.deceased;
      const isOff = intState.extinguished.has(r.name) || (isDead && intState.deceasedGrey);
      const li = el('li', {
        class: 'int-row'
          + (isDead ? ' is-deceased' : '')
          + (isOff ? ' is-off' : '')
          + (r.rank <= 3 ? ' top-' + r.rank : ''),
        'data-name': r.name,
        'data-rank': String(r.rank),
      });
      const rk = el('span', { class: 'int-rk tnum', text: String(r.rank) });
      const av = el('span', { class: 'int-av' },
        el('img', { src: _.avatarUrl(r.avatar, r.name), alt: '' }),
        el('i', { class: 'int-dot ' + (isOff ? 'is-off' : 'is-on'), title: isOff ? '离线' : '在线观看中' }));
      const info = el('div', { class: 'int-info' });
      const nmLine = el('div', { class: 'int-nm' }, el('span', { class: 'nm-tx', text: r.name }));
      if (r.level) nmLine.insertAdjacentHTML('beforeend', _.badgeHtml(r.level));
      const subText = isDead
        ? (isOff ? '离线 · 挂机已终止' : `24h 挂机中 · 已观看 ${Math.floor(ui.members.watchMsOf(r.name) / 3600000)} 小时`)
        : (isOff ? '刚刚离开直播间' : `陪伴 ${r.hours} 小时 · 亲密度 ${_.fmtNum(r.score)}`);
      info.append(nmLine, el('div', { class: 'int-meta tnum', text: subText }));
      const stLabel = el('span', { class: 'int-st ' + (isOff ? 'is-off' : 'is-on'), text: isOff ? '离线' : '在线' });
      li.append(rk, av, info, stLabel);
      li.addEventListener('click', () => {
        if (ui.memberCard) ui.memberCard.open(r.name, li, { state: isOff ? 'offline' : 'watching', note: r.note });
      });
      intList.append(li);
    }
  }

  function extinguishActors(actors, opts = {}) {
    const listActors = Array.isArray(actors) ? actors : [actors];
    const valid = listActors.filter(Boolean);
    if (!valid.length) return;
    // 0.4s – 2.2s 错落熄灭绿点
    const minMs = opts.minMs != null ? opts.minMs : 400;
    const maxMs = opts.maxMs != null ? opts.maxMs : 2200;
    valid.forEach((actor, i) => {
      const span = valid.length > 1 ? (i / (valid.length - 1)) * (maxMs - minMs) : 0;
      const delay = opts.delayMs != null ? opts.delayMs : Math.round(minMs + span);
      setTimeout(() => {
        intState.extinguished.add(actor);
        const row = intList.querySelector(`.int-row[data-name="${CSS && CSS.escape ? CSS.escape(actor) : actor}"]`);
        if (row) {
          row.classList.add('is-extinguishing');
          setTimeout(() => { row.classList.remove('is-extinguishing'); paintIntimacy(); }, 340);
        } else {
          paintIntimacy();
        }
        viewers.grey(actor, true);
        if (dmState.threads.has(actor) && dmState.threads.get(actor).status === 'online') {
          dmApi.setStatus(actor, 'offline');
        }
        emit('intimacy:extinguished', { actor, delay });
      }, delay);
    });
  }

  ui.intimacy = {
    ranks: () => getIntimacyRanks().map((r) => Object.assign({}, r, {
      online: !(intState.extinguished.has(r.name) || (r.deceased && intState.deceasedGrey)),
    })),
    pin1F: () => {
      if (WW.runState && WW.runState.get) {
        const rs = WW.runState.get();
        if (rs.pin1F) return rs.pin1F;
      }
      const ranks = getIntimacyRanks();
      return ['在吗', '橘子汽水', '阿柚', '小林'].map((nm) => {
        const hit = ranks.find((r) => r.name === nm);
        return hit ? String(hit.rank) : '1';
      }).join('');
    },
    refresh: paintIntimacy,
    extinguish: extinguishActors,
    // 灭掉的号自己又亮了：人已经没了，号还在线
    relight(actor) {
      intState.extinguished.delete(actor);
      paintIntimacy();
      intList.querySelector(`.int-row[data-name="${CSS.escape(actor)}"]`)?.classList.add('is-extinguishing');
      viewers.grey(actor, false);
      dmApi.setStatus(actor, 'online');
    },
    setAllDeceasedGrey(on = true) {
      intState.deceasedGrey = !!on;
      renderViewers();
      paintIntimacy();
      for (const nm of ['在吗', '橘子汽水', '阿柚', '小林']) {
        viewers.grey(nm, !!on);
        if (ui.members && ui.members.setState) ui.members.setState(nm, on ? 'offline' : 'grey');
      }
    },
  };

  _.on('runstate:changed', paintIntimacy);
  _.on('story:regularExited', (p) => {
    if (p && p.actor) extinguishActors([p.actor], { delayMs: Math.min(2200, Math.max(400, +p.delayMs || 420)) });
  });
  _.on('story:ended', (p) => {
    if (p && p.ending === 'C') {
      ui.intimacy.setAllDeceasedGrey(true);
    }
  });

  // ================================================================ 公屏消息列表状态与原有全部契约
  let seq = 0;
  const byId = new Map();
  let stick = true, unseen = 0, rafScroll = 0;
  const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 30;
  // 新的一行先按一行高占位，露出来才量出真高度（content-visibility），所以下一帧再贴一次底，不然两行的话会被「正在输入」压住
  function scrollBottom() {
    if (rafScroll) return;
    const down = () => { list.scrollTop = list.scrollHeight; lastTop = list.scrollTop; };
    rafScroll = requestAnimationFrame(() => { rafScroll = 0; stick = true; down(); requestAnimationFrame(() => { if (stick) down(); }); });
  }
  function setUnseen(n) { unseen = n; newBtn.hidden = n <= 0; }
  newBtn.addEventListener('click', () => { list.scrollTop = list.scrollHeight; stick = true; lastTop = list.scrollTop; setUnseen(0); });
  let lastTop = 0;
  list.addEventListener('scroll', () => {
    const st0 = list.scrollTop;
    if (nearBottom()) stick = true;
    else if (st0 < lastTop - 4) stick = false;
    lastTop = st0;
    if (stick && unseen) setUnseen(0);
    if (list.scrollTop < 140) maybeLoadHistory();
  }, { passive: true });
  list.addEventListener('wheel', (e) => { if (e.deltaY < 0 && list.scrollTop <= 0) maybeLoadHistory(); }, { passive: true });
  if (root.ResizeObserver) new ResizeObserver(() => { if (stick && activeTab === 'public') list.scrollTop = list.scrollHeight; }).observe(list);
  // 私聊也一样：键盘弹出、画面变高时，本来看着最后一句的还看着最后一句
  let dmStick = true;
  dmFeed.addEventListener('scroll', () => { dmStick = dmFeed.scrollHeight - dmFeed.scrollTop - dmFeed.clientHeight < 30; }, { passive: true });
  if (root.ResizeObserver) new ResizeObserver(() => { if (dmStick) dmFeed.scrollTop = dmFeed.scrollHeight; }).observe(dmFeed);

  // ---------------------------------------------------------------- 拍一拍、@ 别人
  let patAt = 0, clickT = 0, lpT = 0, lpFired = false, lpXY = null;
  const rowUser = (row) => { const n = row && row.querySelector('.m-name'); return n ? n.dataset.user : ''; };
  const patTarget = (e) => { const h = e.target.closest('.m-av, .m-name'); const row = h && h.closest('.msg'); return row && list.contains(row) ? row : null; };
  function patRow(row) {
    if (!_.named()) { WW.director.askName(); return false; }
    if (!row || row.classList.contains('is-self') || /\bk-(system|notice|recall|gift|deleted)\b/.test(row.className)) return false;
    const user = rowUser(row);
    if (!user || (self.name && user === self.name)) return false;
    const now = performance.now();
    if (now - patAt < 2500) return false;
    patAt = now;
    const av = row.querySelector('.m-av');
    if (av) { av.classList.remove('is-patted'); void av.offsetWidth; av.classList.add('is-patted'); setTimeout(() => av.classList.remove('is-patted'), 700); }
    const line = chat.system(t('patLine', { user }), { kind: 'pat' });
    try { const A = WW.audio; if (A && A.pat) A.pat({ close: false, gain: -6 }); else if (A && A.sfx) A.sfx('pat', { gain: -8 }); } catch (err) { /* ignore */ }
    emit('player:pat', { user, kind: row.classList.contains('is-her') ? 'her' : 'viewer', id: row.dataset.id || null, line });
    return true;
  }
  chat.pat = (id) => { const c = byId.get(id); return c ? patRow(c.el) : false; };
  chat.insertAt = function (name) {
    if (!name || input.disabled) return false;
    if (activeTab !== 'public') chat.setTab('public');
    const v = input.value, a = input.selectionStart != null && doc.activeElement === input ? input.selectionStart : v.length, b = input.selectionEnd != null && doc.activeElement === input ? input.selectionEnd : v.length;
    const pre = v.slice(0, a), post = v.slice(b);
    const ins = (pre && !/\s$/.test(pre) ? ' ' : '') + '@' + name + ' ';
    if (len(pre + ins + post) > messageLimit) return false;
    input.value = pre + ins + post;
    updCount(); syncGhostMirror();
    try { input.focus({ preventScroll: true }); const c = (pre + ins).length; input.setSelectionRange(c, c); } catch (err) { /* ignore */ }
    emit('chat:input', { value: input.value });
    return true;
  };
  list.addEventListener('click', (e) => {
    if (lpFired) { lpFired = false; e.preventDefault(); return; }
    const row = patTarget(e);
    if (!row) return;
    const nameEl = e.target.closest('.m-name'), avEl = e.target.closest('.m-av');
    clearTimeout(clickT);
    if (e.detail >= 2) { clickT = 0; patRow(row); return; }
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

  // ---------------------------------------------------------------- 有人@你
  let atPending = null, atLast = 0, atBatch = [], atT = 0;
  const rowVisible = (id) => {
    if (activeTab !== 'public') return false;
    const c = byId.get(id); if (!c || !c.el.isConnected) return true;
    const lr = list.getBoundingClientRect(), rr = c.el.getBoundingClientRect();
    const slot = doc.getElementById('player-slot');
    const top = Math.max(lr.top, 0, root.matchMedia('(max-width: 760px)').matches && slot ? slot.getBoundingClientRect().bottom : 0);
    return !doc.hidden && rr.top >= top - 4 && rr.bottom <= Math.min(lr.bottom, innerHeight) + 4;
  };
  function setAtPill(id) { atPending = id; atBtn.hidden = !id; }
  function checkAtPill() { if (atPending && rowVisible(atPending)) setAtPill(null); }
  function onMention(id, m) {
    requestAnimationFrame(() => { if (!rowVisible(id) && !atPending) setAtPill(id); });
    atBatch.push({ id, m });
    if (atT) return;
    atT = setTimeout(flushAt, Math.max(0, 2500 - (performance.now() - atLast)));
  }
  function flushAt() {
    atT = 0;
    const b = atBatch.splice(0); if (!b.length) return;
    atLast = performance.now();
    const { id, m } = b[b.length - 1];
    const name = (m.user || (m.kind === 'her' ? t('host') : ''));
    if (ui.inpageNotify) ui.inpageNotify({ from: name, avatar: m.avatar || (m.kind === 'her' ? 'her' : null), text: stripAt(m.text), kind: 'mention', at: Date.now(), more: b.length - 1, onClick: () => chat.jumpTo(id) });
    emit('chat:mention', { id, user: name, text: (m.text || '') });
  }
  chat.jumpTo = function (id) {
    const c = byId.get(id);
    if (location.hash && location.hash !== '#/' && location.hash !== '#') location.hash = '#/';
    if (activeTab !== 'public') chat.setTab('public');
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

  let keyHold = 0, drainT = 0;
  const held = [];
  let lastShownT = 0;
  // 只有已经落到公屏上的消息才算发言。按实际到达顺序保留记录，撤回后露出上一条。
  const spoken = new Map();
  function updateSpeech(id, msg) {
    const who = msg.self ? self.name : msg.user;
    if (!who) return;
    const lines = spoken.get(who) || [];
    const index = lines.findIndex(x=>x.id===id);
    const text = msg.text;
    if (text && (!msg.kind || ['viewer','her','self'].includes(msg.kind))) {
      const entry = {id, last:text, lastAt:+new Date(msg.time || Date.now())};
      if (index >= 0) lines[index]=entry;
      else lines.push(entry);
    } else if (index >= 0) lines.splice(index,1);
    else return;
    spoken.set(who, lines.slice(-12));
    emit('chat:publicLast', {name:who});
  }
  chat.lastPublic = name => spoken.get(name)?.at(-1);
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
    updateSpeech(id, cur.msg);
    empty.hidden = true;
    if (stick || m.self || m.kind === 'self') scrollBottom();
    else setUnseen(unseen + 1);
    if (cur.live) miniSurface(id, cur);
    if (cur.mention && cur.live) onMention(id, cur.msg);
    if (++sinceTrim > 20) trimRows();
  }
  function miniSurface(id, cur) {
    if (!ui.mini || !ui.mini.isOn || !ui.mini.isOn()) return;
    const m = cur.msg, kind = m.kind || 'viewer';
    const her = kind === 'her' || m.her || m.user === t('host');
    if (her && !['qbox', 'clip'].includes(kind)) { if (ui.mini.say && m.text) ui.mini.say(String(m.text)); return; }
    if (kind === 'qbox' && !cur.mention && ui.inpageNotify) {
      const name = (m.user || (her ? t('host') : ''));
      const text = t('ipnQbox') + ' ' + String(m.text || '').replace(/^（提问箱）问：/, '');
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

  const chatLog = (() => {
    const KEY = 'momo:chatlog', CAP = 50;
    let items = [];
    const PG = Date.now().toString(36) + ':';
    try { items = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { items = []; }
    const keep = (m) => {
      const o = {};
      for (const [k,v] of Object.entries(m || {})) {
        if (v == null || ['string','number','boolean'].includes(typeof v) || (k === 'badge' && Array.isArray(v))) o[k] = v;
      }
      return o;
    };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(items.slice(-CAP))); } catch (e) { /* ignore */ } };
    if (items.length) {
      items = items.map(item => ({ ...item, m: chatMessage(item.m) })).filter(item => item.m);
      save();
    }
    const ended = () => { try { return !!(root.WW && WW.director && WW.director.st && WW.director.st.ended); } catch (e) { return false; } };
    return {
      reset() { items=[]; save(); },
      add(id, m, at) { if (ended() || !m || m.kind === 'typing') return; items.push({ id: PG + id, at, m: keep(m) }); if (items.length > CAP * 2) items = items.slice(-CAP); save(); },
      update(id, m) { const it = items.find((x) => x.id === PG + id); if (it) { it.m = keep(m); save(); } },
      list() { return items.slice(-CAP).filter((x) => !['system', 'notice'].includes(x.m && x.m.kind)).map((x) => Object.assign({}, x.m, { time: new Date(x.at) })); },
      lastAt() { return items.length ? items[items.length - 1].at : 0; },
    };
  })();
  chat.savedLog = () => chatLog.list();
  chat.savedLogAt = () => chatLog.lastAt();

  const stimulus = (ui.stimulus = ui.stimulus || {});
  let stimAt = -1e9;
  stimulus.mark = () => { stimAt = performance.now(); return stimAt; };
  stimulus.at = () => stimAt;
  _.on('ui:stimulus', () => stimulus.mark());
  _.on('games:start', () => stimulus.mark('game'));
  const pl = doc.getElementById('player');
  if (pl && root.MutationObserver) new MutationObserver((ms) => { for (const r of ms) for (const n of r.addedNodes) if (n.classList && n.classList.contains('pc-win')) stimulus.mark('phonecast'); }).observe(pl, { childList: true });
  const FLOOR_WIN = 4700;
  const floorQ = [];
  let floorT = 0;
  const anonAt = [];
  const STIM_KINDS = ['her', 'clip', 'qbox'];
  function floorDue(m, opts2) {
    if (opts2.urgent || opts2.now || opts2.peak || opts2.quiet || (WW.climax && WW.climax.running)) return 0;
    if ((m.kind || 'viewer') !== 'viewer' || m.self) return 0;
    const now = performance.now();
    if (m.anon) { anonAt.push(now); while (anonAt.length && now - anonAt[0] > 3000) anonAt.shift(); if (anonAt.length >= 4) return 0; }
    let due = 0;
    if (now - stimAt < FLOOR_WIN) {
      const l = [...String(m.text || '')].length;
      due = stimAt + Math.min(3800, Math.max(1600, 600 + 110 * l)) + Math.random() * 900;
    }
    if (floorQ.length) due = Math.max(due, floorQ[floorQ.length - 1].due + 150);
    return due > now ? due : 0;
  }
  function flushFloor() {
    floorT = 0;
    const now = performance.now();
    while (floorQ.length && floorQ[0].due <= now + 10) { const { id } = floorQ.shift(); const c = byId.get(id); if (c && !c.el.isConnected) appendRow(id, c.msg); }
    if (floorQ.length) floorT = setTimeout(flushFloor, Math.max(16, floorQ[0].due - now));
  }

  let restoredDay = null, enteredRow = null, restT = 0;
  function endRestore() {
    if (!restoredDay) return;
    const day = restoredDay; restoredDay = null;
    const s = el('div', { class: 'chat-sep is-restored', 'data-day': _.dayKey(day), 'data-label': '1', role: 'separator' }, el('span', { text: t('chatRestoredSep') }));
    list.append(s);
    if (enteredRow) { if (enteredRow.isConnected) list.append(enteredRow); enteredRow = null; }
  }
  chat.push = function (m, opts2 = {}) {
    m = m && chatMessage(m);
    if (!m) return null;
    const mine = m.self || m.kind === 'self';
    if (mine && WW.desktopPlatform && !opts2.quiet) {
      if (!m.kind || m.kind === 'viewer' || m.kind === 'self') WW.desktopPlatform.revealMoli();
      // 留住发送当时的牌子，读档或重排公屏时不能改掉旧消息。
      m.badge ??= self.badge || [];
    }
    if (opts2.quiet && opts2.noLog) {
      if (!restoredDay) {
        const last = lastRow();
        const c = last && last.dataset.id ? byId.get(last.dataset.id) : null;
        if (c && c.msg && c.msg.kind === 'system' && /进入了直播间/.test(c.msg.text || '') && Date.now() - +new Date(c.msg.time || 0) < 8000) enteredRow = last;
      }
      restoredDay = msgDay(m);
      clearTimeout(restT); restT = setTimeout(endRestore, 0);
    } else endRestore();
    const id = 'm' + (++seq);
    if (!opts2.quiet) chat.pushed = { id, at: Date.now() };   // 公屏最后一次有动静
    const row = _.renderMsg(m);
    row.dataset.id = id;
    if (!opts2.quiet) row.classList.add('is-new');
    const isKey = !!(m.key || opts2.key);
    if (isKey) row.classList.add('is-key');
    byId.set(id, { el: row, msg: m, keepTime: !!(opts2.quiet || opts2.keepTime) && m.time != null, live: !opts2.quiet });
    noteUser(m.kind === 'her' && !m.user ? Object.assign({}, m, { user: t('host') }) : m);
    if (mentionsMe(m)) { row.classList.add('is-mention'); byId.get(id).mention = true; }
    if (!opts2.noLog) chatLog.add(id, m, byId.get(id).keepTime && m.time != null ? +new Date(m.time) : Date.now());
    if (m.kind === 'gift') logGift(m);
    const hers = m.kind === 'her' || m.her || m.user === t('host');
    if (!opts2.quiet && STIM_KINDS.includes(m.kind)) stimulus.mark(m.kind);
    const fd = !isKey && !mine && !hers ? floorDue(m, opts2) : 0;
    if (fd) { floorQ.push({ id, due: fd }); if (!floorT) floorT = setTimeout(flushFloor, Math.max(16, floorQ[0].due - performance.now())); return id; }
    if (!isKey && !mine && !hers && !opts2.now && !opts2.peak && performance.now() < keyHold) {
      held.push(id);
      if (!drainT) drainT = setTimeout(drain, 700);
      return id;
    }
    appendRow(id, m);
    if (isKey) { keyHold = performance.now() + 3000; clearTimeout(drainT); drainT = setTimeout(drain, 700); emit('chat:key', { id, text: m.text || '' }); }
    return id;
  };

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
    while ((n = firstRow()) && n.classList.contains('chat-sep') && n.nextElementSibling && n.nextElementSibling.classList.contains('chat-sep')) n.remove();
    hist.done = true;
    list.scrollTop = list.scrollHeight; lastTop = list.scrollTop;
  }
  chat.replace = function (id, m) {
    if (scById.has(id)) return scReplace(id, m);
    const cur = byId.get(id);
    if (!cur) return false;
    const merged = chatMessage({ ...cur.msg, ...m });
    if (!merged) return false;
    if ('kind' in m && (m.kind === 'recall' || m.kind === 'deleted') && !('text' in m)) delete merged.text;
    const row = _.renderMsg(merged);
    row.dataset.id = id; row.dataset.day = cur.el.dataset.day;
    for (const c of ['is-key', 'is-anon', 'is-sc', 'is-mention']) if (cur.el.classList.contains(c)) row.classList.add(c);
    if (cur.el.style.cssText) row.style.cssText = cur.el.style.cssText;
    cur.el.replaceWith(row);
    byId.set(id, { el: row, msg: merged });
    chatLog.update(id, merged);
    if (row.isConnected) updateSpeech(id, merged);
    if (stick) scrollBottom();
    return true;
  };
  chat.remove = function (id) {
    if (scById.has(id)) { scExpire(id, true); return true; }
    const cur = byId.get(id);
    if (!cur) return false;
    updateSpeech(id, {...cur.msg, kind:'deleted'});
    cur.el.remove(); if (cur.att) cur.att.forEach((n) => n.remove()); byId.delete(id);
    if (!byId.size) empty.hidden = false;
    return true;
  };
  chat.get = (id) => (byId.get(id) || {}).msg || null;
  chat.recent = function (n = 6) {
    const out = [];
    for (const [id, c] of byId) if (c.el.isConnected) out.push(Object.assign({ id }, c.msg));
    return out.slice(-n);
  };
  chat.attach = function (id, node) {
    const cur = byId.get(id);
    const wasStuck = stick;
    node.classList.add('msg-attach');
    if (cur) { cur.el.after(node); (cur.att = cur.att || []).push(node); } else list.append(node);
    if (wasStuck) scrollBottom();
    return node;
  };
  chat.clear = function () { spoken.clear(); list.innerHTML = ''; byId.clear(); hist.cursor = undefined; hist.done = false; empty.hidden = false; setUnseen(0); stick = true; };
  chat.notice = text => chat.push({kind:'notice', text}, {noLog:true});
  chat.system = function (text, o = {}) {
    const k = o.kind || 'system';
    if (k === 'notice') return chat.notice(text);
    const id = chat.push({ kind: 'system', text: text, time: o.time });
    const cur = byId.get(id);
    if (cur) cur.el.classList.add('sys-' + k);
    return id;
  };

  const scById = new Map();
  const SC_COLORS = ['#955b6d', '#6b7e99', '#c99b32', '#c87c42', '#c94c4c'];
  chat.superchat = function (user, text, o = {}) {
    stimulus.mark('superchat');
    user = user; text = text;
    const id = 'sc' + (++seq);
    const ms = o.ms != null ? o.ms : 45000;
    const color = o.color || SC_COLORS[0];
    const card = el('div', { class: 'sc-card', 'data-id': id, style: { '--sc': color } });
    const headEl = el('div', { class: 'sc-h' },
      el('img', { src: _.avatarUrl(o.avatar, user), alt: '' }),
      el('span', { class: 'sc-n', text: user }),
      el('span', { class: 'sc-tag', text: t('scTag') }));
    const bodyEl = el('div', { class: 'sc-b', text });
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
    if (!m || !sc) return false;
    if (m.kind === 'deleted' || m.kind === 'recall') {
      sc.card.classList.add('is-deleted');
      sc.bodyEl.textContent = (m.text || t('deleted'));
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


  chat.join = function (name, o = {}) {
    name = name;
    const id = chat.system(t('joinLine', { name }), { kind: 'join' });
    const cur = byId.get(id);
    if (cur) cur.el.querySelector('.m-body').innerHTML = `<b class="m-jn">${esc(name)}</b> ${esc(t('joinTail'))}`;
    if (o.watch !== false && !vList.some((x) => x.name === name)) viewers.add({ name, avatar: o.avatar, badge: o.badge, quiet: true });
    if (o.watch !== false && ui.members && ui.members.setState) {
      const mm = ui.members.get && ui.members.get(name);
      if (!mm || (mm.state !== 'watching' && mm.state !== 'grey')) ui.members.setState(name, { state: 'watching', since: Date.now() });
    }
    emit('chat:join', { name });
    return id;
  };
  chat.crowd = function (user, text) {
    if (Array.isArray(user)) return user.map((x) => chat.crowd(x.user, x.text));
    const id = chat.push({ user: user, text: text, kind: 'viewer', avatar: 'default', anon: true, time: Date.now() });
    const cur = byId.get(id);
    if (cur) cur.el.classList.add('is-anon');
    return id;
  };
  chat.tear = function (id, o = {}) {
    const hi = held.indexOf(id);
    if (hi >= 0) { held.splice(hi, 1); const c0 = byId.get(id); if (c0) appendRow(id, c0.msg); }
    const fi = floorQ.findIndex((q) => q.id === id);
    if (fi >= 0) { floorQ.splice(fi, 1); const c1 = byId.get(id); if (c1) appendRow(id, c1.msg); }
    const cur = byId.get(id);
    if (!cur || !cur.el.isConnected) return Promise.resolve(false);
    try { if (!o.silent && WW.audio && WW.audio.glitch) WW.audio.glitch('tear', o.ms || 600, { gain: -14 }); } catch (e) { /* ignore */ }
    const host = cur.el;
    const r = host.getBoundingClientRect();
    const W = Math.max(8, Math.round(r.width)), H = Math.max(8, Math.round(r.height));
    const cv = el('canvas', { class: 'm-tear', 'aria-hidden': 'true' });
    const k = Math.min(2, root.devicePixelRatio || 1);
    cv.width = Math.round(W * k / 2); cv.height = Math.round(H * k / 2);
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
      setTimeout(end, ms + 250);
      root.requestAnimationFrame(step);
    });
  };

  chat.scrollToBottom = () => { list.scrollTop = list.scrollHeight; stick = true; lastTop = list.scrollTop; setUnseen(0); };
  chat.isAtBottom = () => stick;

  chat.prependHistory = function (msgs) {
    if (!msgs || !msgs.length) return [];
    const frag = doc.createDocumentFragment();
    const ids = [];
    let prevDk = null;
    for (const rawM of msgs) {
      const m = chatMessage(rawM);
      if (!m) continue;
      const day = msgDay(m), dk = _.dayKey(day);
      if (dk !== prevDk || m.label) { frag.append(sepEl(day, m.label)); prevDk = dk; }
      const id = 'm' + (++seq);
      const row = _.renderMsg(m);
      row.dataset.id = id; row.dataset.day = dk;
      frag.append(row);
      byId.set(id, { el: row, msg: m });
      ids.push(id);
    }
    if (!ids.length) return [];
    const h0 = list.scrollHeight, s0 = list.scrollTop;
    let top = firstRow();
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

  chat.typing = function (on, who) {
    if (on) {
      typingRow.innerHTML = `<span class="dots"><i></i><i></i><i></i></span><span>${esc(t('typing', { who: (who || t('host')) }))}</span>`;
      typingRow.classList.add('is-on');
      if (stick) scrollBottom();
    } else typingRow.classList.remove('is-on');
  };

  // ================================================================ 输入框交互
  let composing = false, restoring = false;
  const len = (s) => [...s].length;
  function updCount() {
    const n = len(input.value);
    cc.textContent = n + '/' + messageLimit;
    cc.hidden = n < messageLimit * .9;
    cc.classList.toggle('is-full', n >= messageLimit);
    ciBox.classList.toggle('has-text', n > 0);
    sendBtn.disabled = input.disabled || (!input.value.trim() && !offered);
  }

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
  let atQ = null;
  function atToken() {
    if (activeTab !== 'public' || doc.activeElement !== input) return null;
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
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => { atQ.sel = i; atChoose(); });
      atPick.append(b);
    });
  }
  function atUpdate() {
    const tk = atToken();
    if (!tk || input.disabled || WW.climax?.phase === 'tablemate') return atClose();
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
    if (len(pre + ins + post) > messageLimit) return;
    input.value = pre + ins + post;
    updCount(); syncGhostMirror();
    const c = (pre + ins).length;
    try { input.setSelectionRange(c, c); } catch (err) { /* ignore */ }
    emit('chat:input', { value: input.value });
  }
  input.addEventListener('blur', () => setTimeout(() => { if (doc.activeElement !== input) atClose(); }, 120));
  input.addEventListener('click', () => { if (!composing) atUpdate(); });

  function atTo(text) {
    const names = chat.atNames().sort((a, b) => b.length - a.length);
    const m = String(text).match(/[@＠]\s*([^\s@＠]+)/g) || [];
    for (const x of m) { const body = x.replace(/^[@＠]\s*/, ''); const hit = names.find((n) => body.startsWith(n)); if (hit) return hit; }
    return '';
  }
  chat.atTo = atTo;

  // ---------------- 点播指令补全：打「/」弹出可点的动作，像 skill 一样选（js/world/command.js）
  const cmdPick = el('div', { class: 'chat-pop at-pick cmd-pick', hidden: true, role: 'listbox', 'aria-label': '点播动作' });
  inputArea.append(cmdPick);
  let cmdQ = null;
  function cmdItems() {
    const P = WW.perks, pts = (ui.points && ui.points.get) ? ui.points.get() : Infinity;
    const list = ((P && P.items && P.items()) || (ui.points && ui.points.items) || [])
      .filter((it) => !it.pick && (it.key || it.id) !== 'noise')
      .map((it) => ({ cmd: '/' + it.cost, fill: '/' + it.cost + (it.key==='cat_wand' ? ' '+it.label : ''), label: it.label || it.name, cost: +it.cost }));
    const cc = (WW.command && WW.command.CUSTOM_COST) || 200;
    list.push({ cmd: '/' + cc + ' …', fill: '/' + cc + ' ', label: '自定义动作', cost: cc, custom: true });
    list.sort((a, b) => a.cost - b.cost || (Number(!!a.custom) - Number(!!b.custom)));
    return list.map((x) => Object.assign(x, { short: pts < x.cost }));
  }
  function cmdClose() { cmdQ = null; cmdPick.hidden = true; cmdPick.innerHTML = ''; }
  function cmdRender() {
    cmdPick.innerHTML = '';
    cmdQ.items.forEach((it, i) => {
      const b = el('button', { class: 'at-item cmd-item' + (i === cmdQ.sel ? ' is-on' : '') + (it.short ? ' is-short' : ''), type: 'button', role: 'option', 'aria-selected': i === cmdQ.sel ? 'true' : 'false', tabindex: '-1' },
        el('b', { class: 'cmd-key tnum', text: it.cmd }), el('span', { text: it.label }));
      if (it.short) b.append(el('small', { class: 'cmd-short', text: '积分不够' }));
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => { cmdQ.sel = i; cmdChoose(); });
      cmdPick.append(b);
    });
  }
  function cmdUpdate() {
    if (activeTab !== 'public' || input.disabled || WW.climax?.phase === 'tablemate') return cmdClose();
    const m = /^[\/／](\d{0,4})$/.exec(input.value);
    if (!m) return cmdClose();
    const q = m[1];
    const items = cmdItems().filter((it) => !q || String(it.cost).startsWith(q));
    if (!items.length) return cmdClose();
    const keep = cmdQ && cmdQ.items[cmdQ.sel];
    const at = keep ? items.findIndex((x) => x.fill === keep.fill) : -1;
    cmdQ = { items, sel: at >= 0 ? at : Math.max(0, items.findIndex((x) => !x.short)) };
    cmdPick.hidden = false;
    atClose();
    cmdRender();
  }
  function cmdChoose() {
    if (!cmdQ) return false;
    const it = cmdQ.items[cmdQ.sel];
    cmdClose();
    if (!it) return false;
    if (it.short) ui.toast('积分不够，还差'+(it.cost-ui.points.get())+'分');
    else if (it.custom) ui.toast('在 /200 后面写上想看的动作');
    input.value = it.fill;
    updCount(); syncGhostMirror();
    try { input.focus({ preventScroll: true }); input.setSelectionRange(it.fill.length, it.fill.length); } catch (err) { /* ignore */ }
    emit('chat:input', { value: input.value });
    return true;
  }
  chat.cmdState = () => (cmdQ ? { items: cmdQ.items.map((x) => x.cmd), sel: cmdQ.sel } : null);
  input.addEventListener('blur', () => setTimeout(() => { if (doc.activeElement !== input) cmdClose(); }, 120));

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; updCount(); syncGhostMirror(); emit('chat:input', { value: input.value }); atUpdate(); });
  input.addEventListener('input', (e) => {
    if (!composing) { atUpdate(); cmdUpdate(); }
    updCount(); syncGhostMirror();
    if (!composing && !(e && e.isComposing)) emit('chat:input', { value: input.value });
  });
  // 关闭取名框会把焦点还给输入框。下一次主动点击不一定再触发 focus。
  input.addEventListener('click', () => { if (!_.named()) WW.director.askName(); });
  input.addEventListener('focus', () => { syncGhostMirror(); emit('chat:focus', { restored: restoring }); restoring = false; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.shiftKey) return;
    if (cmdQ && !e.isComposing && !composing && e.keyCode !== 229) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = cmdQ.items.length; cmdQ.sel = (cmdQ.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; cmdRender(); return; }
      if (e.key === 'Tab') { e.preventDefault(); cmdChoose(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const it = cmdQ.items[cmdQ.sel];
        if (it && !it.custom && input.value.trim() === it.fill) { cmdClose(); send(); return; }   // 已经是完整的 /80：直接点
        cmdChoose(); return;
      }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cmdClose(); return; }
    }
    if (atQ && !e.isComposing && !composing && e.keyCode !== 229) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = atQ.items.length; atQ.sel = (atQ.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; atRender(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); atChoose(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); atClose(); return; }
    }
    if (!e.isComposing && !composing && e.keyCode !== 229) {
      // Tab 键一键补全行内幽灵灰字
      if (e.key === 'Tab' && !e.shiftKey && !ghostMirror.hidden) {
        if (completeGhost()) { e.preventDefault(); return; }
      }
      // 空输入时上下方向键轮换当前幕的幽灵建议词
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !input.value && activeTab === 'public' && ghost.list.length > 1) {
        e.preventDefault();
        const n = ghost.list.length;
        ghost.idx = (ghost.idx + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
        syncGhostMirror();
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    }
  });
  input.addEventListener('keyup', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') atUpdate(); });
  sendBtn.addEventListener('click', send);

  // 监听 climax.js 给 input 添加/移除 .is-tug-war 类，拔河期间自动隐藏幽灵镜像绝不干扰
  if (root.MutationObserver) {
    new MutationObserver(() => syncGhostMirror()).observe(input, { attributes: true, attributeFilter: ['class', 'disabled'] });
  }

  let coolT = 0;
  function coolTick() {
    clearTimeout(coolT);
    const left = (WW.chat && WW.chat.cooldownLeft && WW.chat.cooldownLeft()) || 0;
    if (left <= 0) { delete sendBtn.dataset.cool; sendBtn.classList.remove('is-cool'); return; }
    sendBtn.dataset.cool = String(Math.ceil(left / 1000)); sendBtn.classList.add('is-cool');
    coolT = setTimeout(coolTick, Math.min(250, left + 20));
  }
  chat.coolTick = coolTick;

  let lastSend;
  function send() {
    const signal=offered && !input.value && activeTab==='public' && !composing && signalWords().includes(offered);
    const text = signal ? offered : input.value.trim();
    if (!text || input.disabled) return;
    if (!_.named()) { WW.director.askName(); return false; }
    if (len(text)>messageLimit) { ui.toast('最多能发'+messageLimit+'个字，请删短一些'); return; }
    const target = activeTab === 'dm' ? 'dm:' + dmState.current : activeTab;
    if (!navigator.onLine) { ui.toast('网络断了，连上后再发吧。'); return; }
    if (lastSend?.target === target && lastSend.text === text && performance.now() - lastSend.at < 1200) {
      if (!lastSend.warned) ui.toast('刚发过这句了。');
      lastSend.warned = true;
      return;
    }
    const remember = () => { lastSend = {target, text, at: performance.now()}; };
    if (activeTab === 'dm') {
      if (dmApi.send(dmState.current, text, {ghost_adopted:adopted?.channel===target && adopted.text===text})) {
        adopted=null;
        clearPen();
        remember();
        input.value = '';
        updCount();
        syncGhostMirror();
      }
      return;
    }
    if (WW.command && WW.command.parse(text)) {                     // /80、/200 描述：点播，不发到公屏
      remember();
      cmdClose(); atClose();
      Promise.resolve(WW.command.run(text)).then((r) => { if (r && r.why === 'short') { sendBtn.classList.remove('is-nudge'); void sendBtn.offsetWidth; sendBtn.classList.add('is-nudge'); } }).catch(() => ui.toast('点播没有收到回应'));
      input.value = '';
      updCount(); syncGhostMirror();
      emit('chat:input', { value: '', sent: true });
      return;
    }
    const g = WW.chat && WW.chat.gate && WW.chat.gate();
    if (g) {
      if (g.notice) chat.notice(g.notice);
      sendBtn.classList.remove('is-nudge'); void sendBtn.offsetWidth; sendBtn.classList.add('is-nudge');
      coolTick(); return;
    }
    atClose();
    const to = atTo(text);
    remember();
    adopted=null; clearPen();
    withdraw();
    emit('chat:send', to ? { text, to } : { text });
    input.value = '';
    if (ghost.list.length > 1) ghost.idx = (ghost.idx + 1) % ghost.list.length;
    updCount(); syncGhostMirror();
    emit('chat:input', { value: '', sent: true });
    setTimeout(coolTick, 30);
  }

  chat.setInput = function ({ enabled, placeholder, value } = {}) {
    if (enabled != null) {
      publicDisabledSaved = !enabled;
      input.disabled = !enabled;
      inputArea.classList.toggle('is-disabled', !enabled);
      for (const b of [emoBtn, giftBtn]) b.disabled = !enabled;
    }
    if (placeholder != null) {
      publicPhSaved = placeholder;
      if (activeTab === 'public') {
        input.placeholder = publicPhSaved;
        input.setAttribute('aria-label', publicPhSaved);
      }
    }
    if (value != null) { input.value = String(value); updCount(); }
    syncGhostMirror();
    updCount();
  };
  chat.focusInput = function () { restoring = true; input.focus(); setTimeout(() => { restoring = false; }, 0); };
  chat.inputValue = () => input.value;
  chat.inputEl = input;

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
    if (len(next) > messageLimit) return;
    input.value = next;
    const p = a + s.length; input.setSelectionRange(p, p);
    updCount(); syncGhostMirror(); emit('chat:input', { value: input.value });
  }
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

  // ---------------------------------------------------------------- 免费礼物：热可可
  const GIFT_FIRST = 120, GIFT_EVERY = 300;
  const gift = { watch: +_.get('watchSec', 0) || 0, sent: +_.get('cocoaSent', 0) || 0, log: [], lastN: -1, steamStopped: false };
  const earned = () => (gift.watch < GIFT_FIRST ? 0 : 1 + Math.floor((gift.watch - GIFT_FIRST) / GIFT_EVERY));
  const avail = () => Math.max(0, earned() - gift.sent);
  const progress = () => (gift.watch < GIFT_FIRST ? gift.watch / GIFT_FIRST : ((gift.watch - GIFT_FIRST) % GIFT_EVERY) / GIFT_EVERY);
  const giftClosed = () => gift.steamStopped || !!(WW.perks && WW.perks.canGift && !WW.perks.canGift());
  function updGift() {
    const n = avail(), closed = giftClosed();
    giftBtn.hidden = !_.named();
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
    if (doc.visibilityState !== 'visible' || WW.controlHorror?.frozen || gift.steamStopped || !_.named()) return;
    gift.watch++;
    if (gift.watch % 10 === 0) _.set('watchSec', gift.watch);
    updGift();
  }, 1000);
  _.on('story:climax', () => updGift());
  _.on('story:named', () => updGift());
  _.on('perks:closed', () => updGift());
  function logGift(m) {
    gift.log.unshift({ user: m.user, gift: m.gift || t('cocoa'), n: m.count || 1, time: _.timeLabel(m.time) });
    gift.log = gift.log.slice(0, 30);
    if (!giftPop.hidden) buildGift();
  }
  const miniCup = (k) => `<svg class="g-mini" viewBox="0 0 20 20" aria-hidden="true"><defs><clipPath id="gmc"><path d="M4 5h10v7.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z"/></clipPath></defs>` +
    `<rect clip-path="url(#gmc)" x="3" y="${(5 + 11.5 * (1 - k)).toFixed(1)}" width="12" height="13" fill="currentColor" opacity=".55"/>` +
    `<path d="M4 5h10v7.5a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M14 7.5h1.2a2.2 2.2 0 0 1 0 4.4H14" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>`;
  let gRefs = null;
  function paintGiftPop() {
    if (!gRefs || !gRefs.row.isConnected) return;
    const n = avail(), closed = giftClosed(), emptyG = n <= 0 || closed;
    const key = n + '|' + closed + '|' + (emptyG && !closed ? Math.round(progress() * 20) : '');
    if (key === gRefs.key) return;
    gRefs.key = key;
    gRefs.row.classList.toggle('is-empty', emptyG);
    gRefs.sendB.disabled = emptyG;
    gRefs.gt.innerHTML = `<b>${esc(t('cocoa'))}×${n}</b>` + (emptyG && !closed ? miniCup(progress()) : '');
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
    stopSteam(on = true) { gift.steamStopped = !!on; giftBtn.classList.toggle('is-cold', !!on); updGift(); },
    log: () => gift.log.slice(),
  };
  updGift();

  // ---------------------------------------------------------------- 点赞
  const likes = (ui.likes = { count: +_.get('likes', 0) || 0, base: 4216, recent: [], subs: [] });
  likes.total = () => likes.base + likes.count;
  likes.set = function (total) { likes.base = Math.max(0, total - likes.count); renderLikesDom(); };
  likes.hit = function (anchor) {
    if (!_.named()) { WW.director.askName(); return false; }
    const now = Date.now();
    likes.recent = likes.recent.filter((x) => now - x < 10000);
    const counted = likes.recent.length < 10;
    if (counted) { likes.recent.push(now); likes.count++; _.set('likes', likes.count); }
    if (anchor) floatHeart(anchor);
    renderLikesDom();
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
  function renderLikesDom() {
    likeN.textContent = _.fmtCount(likes.total());
    for (const f of likes.subs) f(likes.total());
  }
  likeBtn.addEventListener('click', () => likes.hit(likeBtn));
  renderLikesDom();

  // ---------------------------------------------------------------- 在线观众名单
  let vList = [];
  viewers.set = function (arr) { vList = (arr || []).map((v) => Object.assign({ state: 'watching' }, v, v.name ? { name: v.name } : null)); renderViewers(); };
  viewers.setState = function (name, state) { const v = vList.find((x) => x.name === name); if (v) v.state = state; renderViewers(); emit('ui:viewerState', { name, state }); };
  viewers.add = function (v) { vList.push(Object.assign({ state: 'watching' }, v, v.name ? { name: v.name } : null)); renderViewers(); };
  viewers.remove = function (name) { vList = vList.filter((x) => x.name !== name); renderViewers(); };
  viewers.list = () => vList.map((v) => Object.assign({}, v));
  let headCount = null;
  viewers.setHeadCount = (n) => { headCount = n; renderViewers(); };
  viewers.headCount = () => (headCount != null ? headCount : vList.length);
  let cntRaf = 0;
  viewers.setCount = function (n, o = {}) {
    n = Math.max(0, Math.round(+n || 0));
    cancelAnimationFrame(cntRaf);
    const from = headCount != null ? headCount : (ui.live && ui.live.getCount ? +ui.live.getCount() || vList.length : vList.length);
    const diff = n - from;
    const ms = o.ms != null ? o.ms : Math.abs(diff) <= 3 ? 0 : Math.min(2600, 500 + Math.log10(Math.abs(diff)) * 700);
    const put = (v) => {
      headCount = v;
      const sp = vwBtn.querySelector('span');
      const visible = v + viewers.idleLit();
      if (sp) sp.textContent = compactHeadText(visible);
      vwBtn.title = headText(visible);
      if (ui.live && ui.live.setCount) ui.live.setCount(v);
    };
    if (!ms && !WW.controlHorror?.frozen) { put(n); renderViewers(); emit('viewers:count', { n }); return n; }
    const t0 = performance.now();
    const step = (now) => {
      if (WW.controlHorror?.frozen) { cntRaf = requestAnimationFrame(step); return; }
      const k = ms ? Math.min(1, (now - t0) / ms) : 1;
      const e = 1 - Math.pow(1 - k, 3);
      put(Math.round(from + diff * e));
      if (k < 1) cntRaf = requestAnimationFrame(step); else { renderViewers(); emit('viewers:count', { n }); }
    };
    cntRaf = requestAnimationFrame(step);
    return n;
  };
  viewers.count = () => (headCount != null ? headCount : vList.length);
  const offAir = () => doc.documentElement.classList.contains('off-air');
  function headText(n) { return offAir() ? t('viewersEnded') : t('viewersHead', { n }); }
  function compactHeadText(n) { return offAir() ? t('viewersEnded') : _.fmtNum(n) + '人'; }
  _.on('ui:onAir', () => renderViewers());
  viewers.grey = (name, on = true) => viewers.setState(name, on ? 'grey' : 'watching');
  let vwDirty = true;
  // 挂机号（四个死号）从不说话，也一直挂在在线列表里；送走她以后才一起熄灭
  function idleViewers() {
    return getIntimacyRanks()
      .filter((r) => r.deceased && !vList.some((v) => v.name === r.name))
      .map((r) => ({ name: r.name, avatar: r.avatar, level: r.level,
        state: intState.extinguished.has(r.name) || (r.deceased && intState.deceasedGrey) ? 'grey' : 'watching' }));
  }
  // 额外常亮的老号只占在线人数中的固定席位，不进入亲密度榜或铃声的逐人演出。
  let regulars=[];
  viewers.setRegulars=rows=>{regulars=rows;renderViewers();};
  viewers.regularsOnline=()=>!intState.deceasedGrey && !!WW.desktop.quietViewers();
  // 铃响以后在线名单自己拉开，绿点一个接一个灭
  // 只是看着灭：人都还在，重连回来名单照旧亮着
  const vwOut = new Set();
  viewers.show = function () { chat.setTab('public'); vwPanel.hidden = false; paintViewers(); };
  viewers.lit = () => vList.concat(idleViewers()).filter((v) => v.state !== 'grey').map((v) => v.name);
  viewers.lightOut = function (name) {
    vwOut.add(name);
    const row = [...vwPanel.children].find((r) => r.dataset.name === name);
    row.classList.add('is-grey');
    row.scrollIntoView({ block: 'nearest' });
  };
  viewers.relight = function () { vwOut.clear(); vwPanel.hidden = true; renderViewers(); };
  viewers.idleLit = () => idleViewers().filter((v) => v.state !== 'grey').length + Math.max(0,(WW.desktop?.quietViewers() || 0) - (intState.deceasedGrey ? regulars.length : 0));
  function renderViewers() {
    const n = (headCount != null ? headCount : vList.length) + viewers.idleLit();
    if (ui.live) ui.live.refreshCount();
    const hHtml = icon('user') + `<span class="tnum">${esc(compactHeadText(n))}</span>` + icon('chev-d');
    if (vwBtn.innerHTML !== hHtml) vwBtn.innerHTML = hHtml;
    vwBtn.setAttribute('aria-label', headText(n));
    vwBtn.title = headText(n);
    vwDirty = true;
    if (vwPanel.hidden) return;
    paintViewers();
  }
  function paintViewers() {
    vwDirty = false;
    vwPanel.innerHTML = '';
    const rows = vList.concat(idleViewers());
    if(regulars.length){
      const names=new Set(rows.map(v=>v.name));
      const state=viewers.regularsOnline()?'watching':'grey';
      for(const v of regulars)if(!names.has(v.name))rows.push({...v,state});
    }
    if (!rows.length) { vwPanel.append(el('div', { class: 'vw-empty', text: t('viewersEmpty') })); return; }
    for (const v of rows) {
      const b = el('button', { class: 'vw-row' + (v.state === 'grey' || vwOut.has(v.name) ? ' is-grey' : ''), type: 'button', role: 'listitem', 'data-name': v.name },
        el('img', { src: _.avatarUrl(v.avatar, v.name), alt: '' }),
        el('span', { class: 'nm', style: { color: _.nameColor(v.name, v.color) }, text: v.name }));
      if (v.level != null || v.badge) b.insertAdjacentHTML('beforeend', _.badgeHtml(v.badge || v.level));
      if (v.note) b.querySelector('.nm').append(el('small', { class: 'vw-note', text: v.note }));
      if (v.guest) b.classList.add('is-guest');
      b.append(el('span', { class: 'st', text: t('stateWatching') }));
      b.addEventListener('click', () => {
        if(v.quietProfile) WW.quietProfiles.open(v.name);
        else if(ui.memberCard) ui.memberCard.open(v.name,b,v);
      });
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
  paintDmTabs();
  paintDmThread();
  syncGhostMirror();
  updCount();
})(window);
