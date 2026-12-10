// UI 公用：小工具、头像、时间格式、弹窗管理（焦点、Esc、滚动锁、modalGapRect）。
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
  // 小游戏开着（含结束后全屏还没退完那一下）：站里自己的弹窗（取名、青少年模式、平台问答）先等着，游戏完了再弹，别弹进游戏画面里
  _.gameBusy = () => !!(WW.games && (WW.games.running || WW.games.fsOwned));
  _.afterGame = () => new Promise((res) => { const tick = () => (_.gameBusy() ? setTimeout(tick, 400) : setTimeout(res, 900)); tick(); });

  _.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  _.$ = (sel, r) => (r || doc).querySelector(sel);
  _.$$ = (sel, r) => Array.from((r || doc).querySelectorAll(sel));
  // el('div', {class:'a', onclick: fn, html:'<b>x</b>'}, child, 'text')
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
  _.icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="${_.asset('img/ui/icons.svg')}#i-${name}"/></svg>`;

  // UI 自己的本地存储，统一加 ui. 前缀，免得和 lead 的 key 撞上。
  _.get = (k, d) => (WW.store ? WW.store.get('ui.' + k, d) : d);
  _.set = (k, v) => { if (WW.store) WW.store.set('ui.' + k, v); };

  // ---------------------------------------------------------------- 头像
  // 头像可以传 key（'yehang'）、名字（'夜航'）或者图片地址。
  // 常客三位用照片头像（img/ui/av-*.jpg）；以前来过的人只用默认头像或预设头像（美术报告，2026-12-08）
  const AV_BY_NAME = {
    '夜航': 'yehang', '芝士焗饭': 'zhishi', '小满': 'xiaoman', '27': 'default', '在吗': 'zaima',
    '橘子汽水': 'cocoa', '一颗柠檬': 'default', '北北': 'star', '阿柚': 'umbrella', 'Kiki': 'cat',
    '豆浆油条': 'default', '小林': 'lamp', '七月': 'cat', '陈同学': 'default', '一只鹅': 'umbrella', '南风': 'star',
    '未登录用户': 'default', '雾雾': 'her',
  };
  const AV_KEYS = new Set(['default', 'zaima', 'yehang', 'zhishi', 'xiaoman', 'cat', 'umbrella', 'lamp', 'cocoa', 'star', 'chair', 'her', 'emptydoor']);
  // emptydoor：没人的暗房间、门开着（不是她的房间）。美术的图直接覆盖 img/ui/av-emptydoor.jpg（现在是一张暗的占位）
  const AV_FILE = { yehang: 'av-yehang.jpg', zhishi: 'av-zhishi.jpg', xiaoman: 'av-xiaoman.jpg', emptydoor: 'av-emptydoor.jpg' };
  // 内容里用过的旧 key 都落到上面这几个（和 director.js 的 AV 表对齐；旧的单人 svg 不再用）
  const AV_ALIAS = {
    'plane': 'yehang', 'gratin': 'zhishi', 'wheat': 'xiaoman',
    '27': 'default', 'n27': 'default', 'soda': 'cocoa', 'orange': 'cocoa', 'juzi': 'cocoa', 'lemon': 'default', 'ningmeng': 'default',
    'bear': 'star', 'beibei': 'star', 'pomelo': 'umbrella', 'ayou': 'umbrella', 'kiki': 'cat', 'youtiao': 'default', 'doujiang': 'default',
    'leaf': 'lamp', 'xiaolin': 'lamp', 'july': 'cat', 'qiyue': 'cat', 'pencil': 'default', 'chen': 'default', 'goose': 'umbrella',
    'wind': 'star', 'nanfeng': 'star', 'grey': 'default', 'gray': 'default', 'person': 'default', 'wuwu': 'her', 'host': 'her' };
  _.herAvatar = null; // 有了渲染图以后 lead 可以设成图片地址
  _.avatarUrl = function (av, name) {
    let k = av;
    if (k && /[./:]/.test(k)) return k; // 已经是地址
    if (k && AV_ALIAS[k]) k = AV_ALIAS[k];
    if (!k || !AV_KEYS.has(k)) k = AV_BY_NAME[name] || (k && AV_BY_NAME[k]) || 'default';
    if (k === 'her' && _.herAvatar) return _.herAvatar;
    return _.asset('img/ui/' + (AV_FILE[k] || 'av-' + k + '.svg'));
  };

  // ---------------------------------------------------------------- 数字和时间
  const pad = (n) => String(n).padStart(2, '0');
  _.pad = pad;
  // 数字：中文站不用千位逗号。fmtNum 原样输出整数；fmtCount 一万以上写「1.2万」（不加空格）
  _.fmtNum = (n) => String(Math.round(Number(n) || 0));
  _.fmtCount = function (n) {
    n = Number(n || 0);
    if (n >= 10000) { const w = Math.floor(n / 1000) / 10; return (w % 1 ? w.toFixed(1) : String(w)) + '万'; }
    return _.fmtNum(n);
  };
  _.hm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  // 弹幕时间：数字（毫秒）/ Date / 'HH:MM' 字符串，都按玩家电脑的时间显示。
  _.timeLabel = function (t) {
    if (t == null) return _.hm(new Date());
    if (typeof t === 'string') return t;
    const d = t instanceof Date ? t : new Date(t);
    return isNaN(d) ? '' : _.hm(d);
  };
  _.midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // 从消息或会员数据里取日期：date / at / day（第几天）/ daysAgo。
  _.dateOf = function (o) {
    if (!o) return null;
    if (o.date != null) { const d = o.date instanceof Date ? o.date : new Date(o.date); if (!isNaN(d)) return _.midnight(d); }
    if (typeof o.day === 'number' && WW.clock) return WW.clock.dayDate(o.day);
    if (typeof o.daysAgo === 'number' && WW.clock) return WW.clock.daysAgoDate(o.daysAgo);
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
  // 「2 年 41 天 03:12:55」
  _.watchDur = function (ms) {
    let s = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(s / 86400); s -= days * 86400;
    const y = Math.floor(days / 365), d = days % 365;
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (y ? _.t('durY', { n: y }) : '') + (y || d ? _.t('durD', { n: d }) : '') + pad(h) + ':' + pad(m) + ':' + pad(sec);
  };

  // 粉丝牌：'雾里 Lv.7' / {name, level} / 7
  // badge：'雾里 Lv.3' | 3 | {name, level} | {name:'粉丝', kind:'follow'}（关注标，一个小描边标签）| 这些的数组
  _.badgeHtml = function (b) {
    if (Array.isArray(b)) return b.map((x) => _.badgeHtml(x)).join('');
    if (b == null || b === false || b === '') return '';
    if (typeof b === 'object' && b.kind === 'follow') return `<span class="fan-badge is-follow">${_.esc(b.name || '粉丝')}</span>`;
    let name = _.t('fanBadge'), lv = null;
    if (typeof b === 'number') lv = b;
    else if (typeof b === 'string') { const m = b.match(/^(.*?)\s*Lv\.?\s*(\d+)/i); if (m) { name = m[1] || name; lv = +m[2]; } else name = b; }
    else if (typeof b === 'object') { name = b.name || name; lv = b.level != null ? +b.level : null; }
    const tier = lv == null ? 1 : lv >= 10 ? 3 : lv >= 5 ? 2 : 1;
    return `<span class="fan-badge t${tier}">${_.esc(name)}${lv != null ? `<b>Lv.${lv}</b>` : ''}</span>`;
  };

  // 元素在视口里看得见的部分（DOMRect）；完全看不见时宽或高为 0。
  _.visibleRect = function (el) {
    const r = el.getBoundingClientRect();
    const vw = root.innerWidth, vh = root.innerHeight;
    const x1 = Math.max(0, r.left), y1 = Math.max(0, r.top);
    const x2 = Math.min(vw, r.right), y2 = Math.min(vh, r.bottom);
    return new DOMRect(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
  };

  _.focusables = (r) => _.$$('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])', r)
    .filter((n) => n.offsetParent !== null || n === doc.activeElement);

  // 点击外面就关的小浮层（菜单、卡片）。返回关闭函数。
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
  // 大弹窗（回放、提问箱、看大图）：手机上盖住直播画面，左边留一条 44px 的缝；电脑上弹窗只有 720–880 宽、靠右，
  // 左边露出一大条直播画面（包括她的头）。modal.gapRect() 给出露出来的最大那块。
  const modal = (_.modal = { stack: [] });
  const html = doc.documentElement;
  function playerEl() { return doc.getElementById('player'); }
  _.gapW = () => (root.innerWidth < 760 ? 44 : 56);
  // 手机上 toast / 页面里的通知放的位置：播放器（吸在顶上）下边往下 8px；播放器不在屏幕上就贴着顶。
  // 输入框、快捷回复、礼物那一排都在底下，浮层从上面出来就永远压不到它们，也不压画面里的便利贴
  _.phoneTop = function () {
    const s = doc.getElementById('player-slot');
    const r = s && s.offsetParent ? s.getBoundingClientRect() : null;
    if (r && r.bottom > 40 && r.top < root.innerHeight * 0.5) return Math.round(r.bottom + 8);
    return 10;
  };
  // 回放弹窗留给她的缝（v5-ending-v2 §6.1：她歪着头、整张脸挤在缝里盯着你，一直到你关掉回放）
  //   电脑：直播画面左边一条，画面宽的 7%（至少 64px，只露一只眼）；手机：直播画面顶上一条，画面高的 25%。
  //   _.vodSlot() → { side:'left'|'top', strip, pr, hole:{left, top, right, bottom} }（视口像素）| null（小窗里、没有画面）
  _.vodSlot = function () {
    const p = playerEl();
    if (!p || p.closest('#mini-dock')) return null;
    const pr = p.getBoundingClientRect();
    if (pr.width < 40 || pr.height < 30) return null;
    if (root.innerWidth < 760) {
      const s = Math.round(pr.height * 0.25);
      return { side: 'top', strip: s, pr, hole: { left: pr.left, top: pr.top, right: pr.right, bottom: pr.top + s } };
    }
    const s = Math.round(Math.max(64, pr.width * 0.07));
    return { side: 'left', strip: s, pr, hole: { left: pr.left, top: pr.top, right: pr.left + s, bottom: pr.bottom } };
  };
  // 遮罩上开的洞（视口像素）：缝里那一条直播画面不变暗、不模糊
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
    const mini = p.closest('#mini-dock') != null;
    const margin = vw < 760 ? 0 : 20;
    let left, right, top, bottom;
    if (!mini && vw < 760) {
      left = Math.max(8, pr.left + gap); right = vw;
    } else if (!mini) {
      // 电脑：弹窗 720–880 宽，靠右（右边和聊天栏对齐），左边缘尽量让过直播画面中间她的头，
      // 左边留一大条直播画面（第四段她会从这条缝里探头看你）
      const wrap = doc.querySelector('.wrap');
      const wr = wrap ? wrap.getBoundingClientRect().right - (parseFloat(root.getComputedStyle(wrap).paddingRight) || 0) : vw - margin;
      right = Math.min(vw - 12, wr);
      const w = Math.max(720, Math.min(880, right - (pr.left + pr.width * 0.58)));
      left = Math.max(8, right - w);
      if (m.opts.full) right = doc.documentElement.clientWidth || vw; // 看大图：从这条线一直到屏幕右边（不压滚动条）
    } else {
      right = pr.right - gap;
      left = Math.max(20, right - 880);
    }
    const ptop = Math.max(0, pr.top), pbot = Math.min(vh, pr.bottom);
    top = vw < 760 ? Math.min(ptop, 0) : Math.min(ptop, 20);
    bottom = Math.max(vh - (vw < 760 ? 0 : 20), pbot);
    top = Math.max(0, top); bottom = Math.min(vh, bottom);
    // fit：电脑上不拉到屏幕底，和直播画面差不多高（提问箱）；手机上照样整屏
    if (m.opts.fit && vw >= 760 && !mini) { top = Math.max(top, Math.min(ptop, vh - 560)); bottom = Math.min(bottom, top + Math.max(pr.height, 540)); }
    if (m.opts.full && vw >= 760) { top = 0; bottom = vh; }
    // 回放：盖住直播画面，只留那条缝（电脑左边界 = 画面左边 + 缝，往右照旧铺；手机从下往上盖，顶上留一条）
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
    if (!top || !p) return null;
    // 看得见的那块直播画面减掉最上面的弹窗，剩下的左/右/上/下四条里取面积最大的一条
    const v = _.visibleRect(p);
    const dr = top.dlg.getBoundingClientRect();
    const ix1 = Math.max(v.left, dr.left), ix2 = Math.min(v.right, dr.right);
    const iy1 = Math.max(v.top, dr.top), iy2 = Math.min(v.bottom, dr.bottom);
    if (ix1 >= ix2 || iy1 >= iy2) return new DOMRect(v.left, v.top, v.width, v.height); // 弹窗没盖到画面
    let best = new DOMRect(v.left, v.top, 0, v.height); // 整个被盖住
    for (const [x, y, w, h] of [[v.left, v.top, ix1 - v.left, v.height], [ix2, v.top, v.right - ix2, v.height], [v.left, v.top, v.width, iy1 - v.top], [v.left, iy2, v.width, v.bottom - iy2]]) {
      if (w > 0 && h > 0 && w * h > best.width * best.height) best = new DOMRect(x, y, w, h);
    }
    return best;
  };

  // 带缝的弹窗打开时，直播画面如果有一部分滚出了屏幕，就（在遮罩后面）瞬间滚回去，让左边那条缝里是完整的一条画面；
  // 最后一个弹窗关掉时滚回原来的位置。
  let savedScroll = null;
  function bringPlayer() {
    const p = playerEl();
    if (!p || p.closest('#mini-dock') || doc.body.classList.contains('webfull')) return;
    const pr = p.getBoundingClientRect(), vh = root.innerHeight;
    const vis = Math.max(0, Math.min(vh, pr.bottom) - Math.max(0, pr.top));
    if (vis >= Math.min(pr.height, vh) - 1) return; // 整块都看得见就不动
    if (savedScroll == null) savedScroll = root.scrollY;
    const y = root.scrollY + pr.top - (root.innerWidth < 760 ? 0 : 70);
    root.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
  }
  modal.open = function (kind, dlg, opts = {}) {
    _.emit('ui:stimulus', { kind: 'modal', modal: kind }); // 弹幕的反应不会在弹窗出来后一秒内就到（chat.js 的反应下限）
    if (opts.gap) { if (ui.mini && ui.mini.dockBack) ui.mini.dockBack(); bringPlayer(); } // 滚动小窗先放回原位，再把画面滚进来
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
  // 回放开着时画面挪了（布局变了）：缝和洞跟着
  setInterval(() => { for (const m of modal.stack) if (m.kind === 'vod') modal.layout(m); }, 500);

  // 公开：当前弹窗露出来的那条 #player（DOMRect）；没有弹窗时返回 null。
  ui.modalGapRect = () => modal.gapRect();

  // 小确认框：WW.ui.confirm({text, ok, cancel}) → Promise<boolean>
  ui.confirm = function ({ text, ok, cancel, kind } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (done) return; done = true; modal.close(m, v ? 'ok' : 'cancel'); resolve(v); };
      const id = 'cf-' + Math.random().toString(36).slice(2, 7);
      const dlg = _.el('div', { class: 'dlg-confirm', 'aria-labelledby': id },
        _.el('p', { class: 'cf-text', id, text: text || '' }),
        _.el('div', { class: 'cf-actions' },
          _.el('button', { class: 'btn btn-ghost', type: 'button', text: cancel || _.t('unfollowNo'), onclick: () => fin(false) }),
          _.el('button', { class: 'btn btn-primary', type: 'button', text: ok || _.t('unfollowOk'), onclick: () => fin(true) })));
      const m = modal.open(kind || 'confirm', dlg, { focus: '.btn-ghost', onClose: () => { if (!done) { done = true; resolve(false); } } });
    });
  };
})(window);
