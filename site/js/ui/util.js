// UI 公用：小工具、细线图标（含内联扩展图标）、头像、时间格式、弹窗管理（焦点、Esc、滚动锁、modalGapRect、isVodGapVisible）。
// 其他 js/ui/*.js 都挂在 WW.ui 上，内部工具放在 WW.ui._。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = (ui._ = ui._ || {});
  const doc = root.document;

  // 站点根目录：从本文件地址推出来，dev/ 下的测试页也能找到图片和数据。
  const me = doc.currentScript && doc.currentScript.src;
  _.base = me ? new URL('../../', me).href : './';
  _.asset = (p) => _.base + p.replace(/^\.\//, '');

  _.S = () => WW.uiStrings || {};
  _.t = (k, vars) => {
    const v = k.split('.').reduce((o, p) => (o == null ? o : o[p]), _.S());
    return vars ? WW.uiFmt(v, vars) : v == null ? '' : v;
  };
  _.emit = (evt, p) => { if (WW.bus) WW.bus.emit(evt, p); };
  _.on = (evt, fn) => (WW.bus ? WW.bus.on(evt, fn) : () => {});
  _.gameBusy = () => !!(WW.games && (WW.games.running || WW.games.fsOwned));
  _.afterGame = () => new Promise((res) => { const tick = () => (_.gameBusy() ? setTimeout(tick, 400) : setTimeout(res, 900)); tick(); });

  _.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  _.$ = (sel, r) => (r || doc).querySelector(sel);
  _.$$ = (sel, r) => Array.from((r || doc).querySelectorAll(sel));
  _.el = function (tag, attrs, ...kids) {
    const n = doc.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : doc.createTextNode(String(c)));
    return n;
  };

  // 内联扩展细线 SVG 图标（stroke-width="1.7"，与 icons.svg 完全一致；若当前页面如 dev/ 尚未挂载则自动注入）
  const EXTRA_ICONS = new Set(['save', 'trash', 'lock', 'unlock', 'search', 'dm', 'rank', 'shield', 'home', 'refresh', 'camera-off', 'key', 'download', 'share']);
  const EXTRA_SVG_MARKUP = [
    '<svg id="ui-extra-icons" xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">',
    '<symbol id="i-save" viewBox="0 0 24 24"><rect fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" x="5" y="3.5" width="14.5" height="17" rx="2.4"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M8.6 3.5v17M3.4 8h3M3.4 12h3M3.4 16h3"/><path fill="currentColor" d="M12.3 3.5h4.2v7.2l-2.1-1.7-2.1 1.7z"/></symbol>',
    '<symbol id="i-trash" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M4.5 6.8h15M9.3 6.8V5a1.3 1.3 0 0 1 1.3-1.3h2.8A1.3 1.3 0 0 1 14.7 5v1.8M6.5 6.8l.8 11.9A1.7 1.7 0 0 0 9 20.3h6a1.7 1.7 0 0 0 1.7-1.6l.8-11.9M10.3 10.8v5.6M13.7 10.8v5.6"/></symbol>',
    '<symbol id="i-lock" viewBox="0 0 24 24"><rect fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" x="5" y="10.5" width="14" height="10" rx="2"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle fill="currentColor" cx="12" cy="15.5" r="1.2"/></symbol>',
    '<symbol id="i-unlock" viewBox="0 0 24 24"><rect fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" x="5" y="10.5" width="14" height="10" rx="2"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M8 10.5V7.5a4 4 0 0 1 7.5-1.8"/></symbol>',
    '<symbol id="i-search" viewBox="0 0 24 24"><circle fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" cx="11" cy="11" r="6.5"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M16 16l4.2 4.2"/></symbol>',
    '<symbol id="i-dm" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4 6.5A2 2 0 0 1 6 4.5h12a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H9.5L5 19.5V16A1.5 1.5 0 0 1 4 14.5z"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M8 9.2h8M8 12.2h5"/></symbol>',
    '<symbol id="i-rank" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4.5 19.5h15M6.5 19.5v-6h3v6M10.5 19.5V6.5h3v13M14.5 19.5v-9h3v9"/></symbol>',
    '<symbol id="i-shield" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M12 3.5l7.2 2.6v5.7c0 4.6-3 7.9-7.2 9.4-4.2-1.5-7.2-4.8-7.2-9.4V6.1z"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M9.2 12.2l2 2 3.8-4"/></symbol>',
    '<symbol id="i-home" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4 11l8-6.5L20 11"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M6.5 9.5V19.5h11V9.5"/></symbol>',
    '<symbol id="i-refresh" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M19.5 12a7.5 7.5 0 1 1-2.1-5.2L19.5 9M19.5 4.5V9H15"/></symbol>',
    '<symbol id="i-camera-off" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v8.5A1.5 1.5 0 0 1 20 19H6.5M4 7.5A1.5 1.5 0 0 0 2.5 9v8.5A1.5 1.5 0 0 0 4 19h1.5"/><circle fill="none" stroke="currentColor" stroke-width="1.7" cx="12" cy="13" r="3.2"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" d="M4 4l16 16"/></symbol>',
    '<symbol id="i-key" viewBox="0 0 24 24"><circle fill="none" stroke="currentColor" stroke-width="1.7" cx="8.5" cy="12" r="4"/><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M12.5 12H20.5M17.5 12v3M20 12v2.5"/></symbol>',
    '<symbol id="i-download" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v11M7.5 11.5L12 16l4.5-4.5M5 19.5h14"/></symbol>',
    '<symbol id="i-share" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M14 5l6 5.5-6 5.5M20 10.5h-7.5C8 10.5 5 13 4.5 19"/></symbol>',
    '</svg>',
  ].join('');
  function ensureExtraIcons() {
    if (!doc.body || doc.getElementById('ui-extra-icons')) return;
    doc.body.insertAdjacentHTML('afterbegin', EXTRA_SVG_MARKUP);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ensureExtraIcons, { once: true });
  else ensureExtraIcons();

  _.icon = function (name, cls) {
    if (EXTRA_ICONS.has(name)) {
      ensureExtraIcons();
      return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
    }
    return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="${_.asset('img/ui/icons.svg')}#i-${name}"/></svg>`;
  };

  _.get = (k, d) => (WW.store ? WW.store.get('ui.' + k, d) : d);
  _.set = (k, v) => { if (WW.store) WW.store.set('ui.' + k, v); };

  // ---------------------------------------------------------------- 头像
  const AV_BY_NAME = {
    '夜航': 'yehang', '芝士焗饭': 'zhishi', '小满': 'xiaoman', '27': 'default', '在吗': 'zaima',
    '橘子汽水': 'cocoa', '一颗柠檬': 'default', '北北': 'star', '阿柚': 'umbrella', 'Kiki': 'cat',
    '豆浆油条': 'default', '小林': 'lamp', '七月': 'cat', '陈同学': 'default', '一只鹅': 'umbrella', '南风': 'star',
    '未登录用户': 'default', '寞寞': 'her',
  };
  const AV_KEYS = new Set(['default', 'zaima', 'yehang', 'zhishi', 'xiaoman', 'cat', 'umbrella', 'lamp', 'cocoa', 'star', 'chair', 'her', 'emptydoor', 'me']);
  const AV_FILE = { yehang: 'av-yehang.jpg', zhishi: 'av-zhishi.jpg', xiaoman: 'av-xiaoman.jpg', emptydoor: 'av-emptydoor.jpg' };
  const AV_ALIAS = {
    'plane': 'yehang', 'gratin': 'zhishi', 'wheat': 'xiaoman',
    '27': 'default', 'n27': 'default', 'soda': 'cocoa', 'orange': 'cocoa', 'juzi': 'cocoa', 'lemon': 'default', 'ningmeng': 'default',
    'bear': 'star', 'beibei': 'star', 'pomelo': 'umbrella', 'ayou': 'umbrella', 'kiki': 'cat', 'youtiao': 'default', 'doujiang': 'default',
    'leaf': 'lamp', 'xiaolin': 'lamp', 'july': 'cat', 'qiyue': 'cat', 'pencil': 'default', 'chen': 'default', 'goose': 'umbrella',
    'wind': 'star', 'nanfeng': 'star', 'grey': 'default', 'gray': 'default', 'person': 'default',
    'momo': 'her', 'host': 'her',
  };
  _.hostPhotos = {
    live: _.asset('motions/assets/avatar/selfie.png'),
    portrait: _.asset('motions/assets/avatar/portrait.png'),
    memorial: _.asset('motions/assets/avatar/memorial.png'),
  };
  _.herAvatar = _.hostPhotos.live;
  _.named = () => !!WW.director?.st?.name;   // 没起名字：没有热可可和积分，也不攒
  _.avatarUrl = function (av, name) {
    let k = av;
    if (k && /[./:]/.test(k)) return k;
    if (k && AV_ALIAS[k]) k = AV_ALIAS[k];
    if (!k || !AV_KEYS.has(k)) k = AV_BY_NAME[name] || (k && AV_BY_NAME[k]) || 'default';
    // 玩家自己没挑头像：和 27、路人的灰头像分开。存档和榜单里记的还是 default
    if (k === 'default' && name && name === (ui.chat?.self?.().name || '我')) k = 'me';
    if (k === 'her') return _.herAvatar;
    return _.asset('img/ui/' + (AV_FILE[k] || 'av-' + k + '.svg'));
  };

  // ---------------------------------------------------------------- 数字和时间
  const pad = (n) => String(n).padStart(2, '0');
  _.pad = pad;
  _.fmtNum = (n) => String(Math.round(Number(n) || 0));
  _.fmtCount = function (n) {
    n = Number(n || 0);
    if (n >= 10000) { const w = Math.floor(n / 1000) / 10; return (w % 1 ? w.toFixed(1) : String(w)) + '万'; }
    return _.fmtNum(n);
  };
  _.hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  _.timeLabel = function (t) {
    if (typeof t === 'string') return t;
    const d = t == null ? new Date() : new Date(t);
    return isNaN(d) || WW.clock.tonight(d) ? '' : _.hm(WW.clock.streamTime(d));
  };
  _.midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  _.dateOf = function (o) {
    if (!o) return null;
    if (o.date != null) { const d = o.date instanceof Date ? o.date : new Date(o.date); if (!isNaN(d)) return _.midnight(d); }
    if (typeof o.day === 'number' && WW.clock) return WW.clock.dayDate(o.day);
    if (o.time instanceof Date && !isNaN(o.time)) return _.midnight(o.time);
    if (typeof o.time === 'number' && o.time > 1e11) return _.midnight(new Date(o.time));
    if (typeof o.time === 'string' && /^\d{4}-\d\d-\d\d/.test(o.time)) { const d = new Date(o.time); if (!isNaN(d)) return _.midnight(d); }
    if (typeof o.at === 'number' && o.at > 1e11) return _.midnight(new Date(o.at));
    return null;
  };
  _.dayKey = (d) => (d ? d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() : 'today');
  _.dateLabel = function (d, rel = true) {
    if (!d) return _.t('today');
    const today = _.midnight(new Date());
    const diff = Math.round((today - _.midnight(d)) / 86400000);
    if (rel && diff === 0) return _.t('today');
    if (rel && diff === 1) return _.t('yesterday');
    const y = d.getFullYear() !== today.getFullYear();
    return (y ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  };
  _.badgeHtml = function (b) {
    if (Array.isArray(b)) return b.map((x) => _.badgeHtml(x)).join('');
    if (b == null || b === false || b === '') return '';
    if (typeof b === 'object' && b.kind === 'follow') return `<span class="fan-badge is-follow">${_.esc(b.name || '粉丝')}</span>`;
    let name = _.t('fanBadge'), lv = null;
    if (typeof b === 'number') lv = b;
    else if (typeof b === 'string') { const m = b.match(/^(.*?)\s*Lv\.?\s*(\d+)/i); if (m) { name = (m[1] || name); lv = +m[2]; } else name = b; }
    else if (typeof b === 'object') { name = (b.name || name); lv = b.level != null ? +b.level : null; }
    const tier = lv == null ? 1 : lv >= 10 ? 3 : lv >= 5 ? 2 : 1;
    return `<span class="fan-badge t${tier}">${_.esc(name)}${lv != null ? `<b>Lv.${lv}</b>` : ''}</span>`;
  };

  _.visibleRect = function (el) {
    const r = el.getBoundingClientRect();
    const vw = root.innerWidth, vh = root.innerHeight;
    const x1 = Math.max(0, r.left), y1 = Math.max(0, r.top);
    const x2 = Math.min(vw, r.right), y2 = Math.min(vh, r.bottom);
    return new DOMRect(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
  };

  _.focusables = (r) => _.$$('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])', r)
    .filter((n) => n.offsetParent !== null || n === doc.activeElement);

  _.popover = function (pop, anchor, onClose) {
    let off = false;
    const close = () => {
      if (off) return; off = true;
      doc.removeEventListener('pointerdown', down, true); doc.removeEventListener('keydown', key, true);
      pop.hidden = true; if (onClose) onClose();
    };
    const down = (e) => { if (!pop.contains(e.target) && !(anchor && anchor.contains(e.target))) close(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); if (anchor && anchor.focus) anchor.focus(); } };
    pop.hidden = false;
    setTimeout(() => { if (!off) { doc.addEventListener('pointerdown', down, true); doc.addEventListener('keydown', key, true); } }, 0);
    return close;
  };

  // ---------------------------------------------------------------- 弹窗
  // 注意：只有 VOD 回放弹窗（及宽屏照片）带 { gap: true } 露出左侧探头缝；提问箱（qbox）为居中对称弹窗，无左侧探头缝！
  const modal = (_.modal = { stack: [] });
  const html = doc.documentElement;
  function playerEl() { return doc.getElementById('player'); }
  _.gapW = () => (root.innerWidth < 760 ? 44 : 56);
  _.phoneTop = function () {
    const s = doc.getElementById('player-slot');
    const r = s && s.offsetParent ? s.getBoundingClientRect() : null;
    if (r && r.bottom > 40 && r.top < root.innerHeight * 0.5) return Math.round(r.bottom + 8);
    return 10;
  };
  _.vodSlot = function () {
    const p = playerEl();
    if (!p || p.closest('#mini-dock') || !p.offsetParent) return null;
    const pr = p.getBoundingClientRect();
    if (pr.width < 40 || pr.height < 30) return null;
    const vis = _.visibleRect(p);
    if (vis.width < 32 || vis.height < 24) return null;
    if (root.innerWidth < 760) {
      // 屏幕够高就多露一点：她探进来时整张脸都看得见；底下至少留够标题、视频、控制条和一段弹幕
      const s = Math.round(Math.min(pr.height * 0.6, Math.max(pr.height * 0.25, root.innerHeight - 0.5625 * root.innerWidth - 400)));
      return { side: 'top', strip: s, pr, hole: { left: pr.left, top: pr.top, right: pr.right, bottom: pr.top + s } };
    }
    const s = Math.round(Math.max(64, pr.width * 0.07));
    return { side: 'left', strip: s, pr, hole: { left: pr.left, top: pr.top, right: pr.left + s, bottom: pr.bottom } };
  };

  // 仅当桌面端打开 VOD 回放弹窗且 #player 真实可见时，左侧探头缝才有效
  ui.isVodGapVisible = function () {
    if (root.innerWidth < 761) return false;
    const top = modal.stack[modal.stack.length - 1];
    if (!top || top.kind !== 'vod' || !top.opts.gap) return false;
    const vs = _.vodSlot();
    return !!(vs && vs.side === 'left' && vs.strip >= 40);
  };

  function setHole(m, h) {
    const w = m.wrap;
    if (!h) { for (const k of ['--hl', '--ht', '--hr', '--hb']) w.style.removeProperty(k); return; }
    const vh = root.innerHeight;
    w.style.setProperty('--hl', Math.round(h.left) + 'px'); w.style.setProperty('--hr', Math.round(h.right) + 'px');
    w.style.setProperty('--ht', Math.round(Math.max(0, h.top)) + 'px'); w.style.setProperty('--hb', Math.round(Math.min(vh, h.bottom)) + 'px');
  }

  modal.layout = function (m) {
    if (!m || !m.opts.gap) return;
    const p = playerEl();
    const vw = root.innerWidth, vh = root.innerHeight;
    const d = m.dlg;
    if (!p) return;
    const pr = p.getBoundingClientRect();
    const gap = _.gapW();
    const mini = p.closest('#mini-dock') != null || !p.offsetParent || pr.width < 40;
    const margin = vw < 760 ? 0 : 20;
    let left, right, top, bottom;
    if (!mini && vw < 760) {
      left = Math.max(8, pr.left + gap); right = vw;
    } else if (!mini) {
      const wrap = doc.querySelector('.wrap');
      const wr = wrap ? wrap.getBoundingClientRect().right - (parseFloat(root.getComputedStyle(wrap).paddingRight) || 0) : vw - margin;
      right = Math.min(vw - 12, wr);
      const w = Math.max(720, Math.min(880, right - (pr.left + pr.width * 0.58)));
      left = Math.max(8, right - w);
      if (m.opts.full) right = doc.documentElement.clientWidth || vw;
    } else {
      // 当不在直播页或播放器在小窗中时（如 #/vods 页打开回放），回放弹窗优雅居中，不露空白缝
      const w = Math.min(960, vw - (vw < 760 ? 16 : 48));
      left = Math.round((vw - w) / 2);
      right = left + w;
    }
    const ptop = mini ? 24 : Math.max(0, pr.top), pbot = mini ? vh - 24 : Math.min(vh, pr.bottom);
    top = vw < 760 ? (mini ? 12 : Math.min(ptop, 0)) : Math.min(ptop, 20);
    bottom = Math.max(vh - (vw < 760 ? (mini ? 12 : 0) : 20), pbot);
    top = Math.max(0, top); bottom = Math.min(vh, bottom);
    if (m.opts.fit && vw >= 760 && !mini) { top = Math.max(top, Math.min(ptop, vh - 560)); bottom = Math.min(bottom, top + Math.max(pr.height, 540)); }
    if (m.opts.full && vw >= 760) { top = 0; bottom = vh; }
    const vs = m.kind === 'vod' && !mini ? _.vodSlot() : null;
    if (vs && vs.side === 'top') { left = 0; right = vw; top = Math.max(0, Math.round(vs.hole.bottom)); bottom = vh; }
    else if (vs) left = Math.round(vs.hole.right);
    Object.assign(d.style, { left: left + 'px', top: top + 'px', width: Math.max(280, right - left) + 'px', height: (bottom - top) + 'px' });
    m.wrap.style.setProperty('--dlg-l', left + 'px');
    if (m.kind === 'vod') setHole(m, vs ? vs.hole : null);
  };

  modal.gapRect = function () {
    const top = modal.stack[modal.stack.length - 1];
    const p = playerEl();
    // 只有显式开启 gap 的弹窗（回放 / 宽屏照片）且 #player 可见时才返回探头缝；提问箱居中打开返回 null
    if (!top || !p || !top.opts.gap) return null;
    if (top.kind === 'vod' && root.innerWidth >= 761 && !ui.isVodGapVisible()) return null;
    const v = _.visibleRect(p);
    if (v.width < 8 || v.height < 8) return null;
    const dr = top.dlg.getBoundingClientRect();
    const ix1 = Math.max(v.left, dr.left), ix2 = Math.min(v.right, dr.right);
    const iy1 = Math.max(v.top, dr.top), iy2 = Math.min(v.bottom, dr.bottom);
    if (ix1 >= ix2 || iy1 >= iy2) return new DOMRect(v.left, v.top, v.width, v.height);
    let best = new DOMRect(v.left, v.top, 0, v.height);
    for (const [x, y, w, h] of [[v.left, v.top, ix1 - v.left, v.height], [ix2, v.top, v.right - ix2, v.height], [v.left, v.top, v.width, iy1 - v.top], [v.left, iy2, v.width, v.bottom - iy2]]) {
      if (w > 0 && h > 0 && w * h > best.width * best.height) best = new DOMRect(x, y, w, h);
    }
    return best;
  };

  let savedScroll = null;
  function bringPlayer() {
    const p = playerEl();
    if (!p || p.closest('#mini-dock') || !p.offsetParent || doc.body.classList.contains('webfull')) return;
    const pr = p.getBoundingClientRect(), vh = root.innerHeight;
    const vis = Math.max(0, Math.min(vh, pr.bottom) - Math.max(0, pr.top));
    if (vis >= Math.min(pr.height, vh) - 1) return;
    if (savedScroll == null) savedScroll = root.scrollY;
    const y = root.scrollY + pr.top - (root.innerWidth < 760 ? 0 : 70);
    root.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  modal.open = function (kind, dlg, opts = {}) {
    _.emit('ui:stimulus', { kind: 'modal', modal: kind });
    if (opts.gap) { if (ui.mini && ui.mini.dockBack) ui.mini.dockBack(); bringPlayer(); }
    const wrap = _.el('div', { class: 'mwrap mw-' + kind + (opts.gap ? ' mw-gap' : '') });
    const back = _.el('div', { class: 'mback' });
    wrap.append(back, dlg);
    dlg.classList.add('dlg');
    dlg.setAttribute('role', opts.role || 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
    const m = { kind, wrap, dlg, opts, prev: doc.activeElement };
    modal.stack.push(m);
    (doc.getElementById('modal-root') || doc.body).append(wrap);
    html.classList.add('modal-open');
    modal.layout(m);
    back.addEventListener('click', () => { if (opts.backdropClose) modal.close(m, 'backdrop'); });
    wrap.addEventListener('keydown', (e) => {
      if (modal.stack[modal.stack.length - 1] !== m) return;
      if (e.key === 'Escape' && opts.closable !== false) { e.preventDefault(); e.stopPropagation(); modal.close(m, 'esc'); return; }
      if (e.key === 'Tab') {
        const f = _.focusables(dlg);
        if (!f.length) { e.preventDefault(); dlg.focus(); return; }
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (doc.activeElement === first || doc.activeElement === dlg)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    const focusTarget = opts.focus ? (typeof opts.focus === 'string' ? _.$(opts.focus, dlg) : opts.focus) : _.focusables(dlg)[0];
    try { (focusTarget || dlg).focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    _.emit('modal:open', Object.assign({ kind }, opts.payload || {}));
    return m;
  };

  modal.close = function (m, reason) {
    if (typeof m === 'string') m = modal.stack.slice().reverse().find((x) => x.kind === m);
    const i = modal.stack.indexOf(m);
    if (!m || i < 0) return false;
    modal.stack.splice(i, 1);
    m.wrap.remove();
    if (!modal.stack.length) {
      html.classList.remove('modal-open');
      if (savedScroll != null) { const y = savedScroll; savedScroll = null; root.scrollTo({ top: y, behavior: 'instant' }); }
    }
    if (m.opts.onClose) { try { m.opts.onClose(reason); } catch (e) { console.error(e); } }
    const prev = m.prev;
    if (prev && prev.isConnected && prev.focus) { try { prev.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    _.emit('modal:close', Object.assign({ kind: m.kind, reason: reason || 'close' }, m.opts.payload || {}));
    return true;
  };
  modal.top = () => modal.stack[modal.stack.length - 1] || null;
  modal.isOpen = (kind) => modal.stack.some((x) => !kind || x.kind === kind);

  root.addEventListener('resize', () => { for (const m of modal.stack) modal.layout(m); });
  setInterval(() => { for (const m of modal.stack) if (m.kind === 'vod') modal.layout(m); }, 500);

  ui.modalGapRect = () => modal.gapRect();

  ui.confirm = function ({ text, ok, cancel, kind } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (done) return; done = true; modal.close(m, v ? 'ok' : 'cancel'); resolve(v); };
      const id = 'cf-' + Math.random().toString(36).slice(2, 7);
      const dlg = _.el('div', { class: 'dlg-confirm', 'aria-labelledby': id },
        _.el('p', { class: 'cf-text', id, text: (text || '') }),
        _.el('div', { class: 'cf-actions' },
          _.el('button', { class: 'btn btn-ghost', type: 'button', text: cancel || _.t('unfollowNo'), onclick: () => fin(false) }),
          _.el('button', { class: 'btn btn-primary', type: 'button', text: ok || _.t('unfollowOk'), onclick: () => fin(true) })));
      const m = modal.open(kind || 'confirm', dlg, { focus: '.btn-ghost', onClose: () => { if (!done) { done = true; resolve(false); } } });
    });
  };
})(window);
