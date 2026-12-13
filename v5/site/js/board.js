// 陪伴榜（用户 2026-12-09 批）：每个玩家一个随机 id（ww5:pid），后端只存昵称、看了多久、看到第几段、结局、被移出几次、热可可、第一次和最后一次来。
// 从不发弹幕原文。界面：弹幕区顶上「陪伴榜」（亲密度 / 毕业名单）、页脚「自习室公示」（被移出的人）。
// 给剧情用：WW.board.viewerName() 路人的名字换成真来过的人；WW.board.kickedName() 中途松手的那个路人用真被移出过的人（director.js）。
// WW.board.forget()：「清除本站观看记录」先让后端删掉这个人（director.js resetAll）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const B = (WW.board = WW.board || {});
  const D = () => WW.director, st = () => (WW.director && WW.director.st) || {};
  const U = () => WW.ui || {}, _ = () => (WW.ui && WW.ui._) || null;
  const TICK = 3 * 60000;           // 看着的时候每三分钟报一次

  // ---------------------------------------------------------------- id
  function newId() {
    const a = new Uint8Array(16);
    try { root.crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256); }
    return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function pid() {
    let v = WW.store && WW.store.get('pid');
    if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{16,40}$/.test(v)) { v = newId(); try { WW.store.set('pid', v); } catch (e) { /* ignore */ } }
    return v;
  }
  B.pid = pid;

  // ---------------------------------------------------------------- 上报
  let visMs = 0, visAt = doc.hidden ? 0 : performance.now(), lastSend = 0, off = false;
  function flushVis() { if (visAt) { const t = performance.now(); visMs += t - visAt; visAt = t; } }
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) { flushVis(); visAt = 0; } else visAt = performance.now(); });
  const kicks = () => (+st().kicked || 0) + (+st().shotKicked || 0);
  const stageNow = () => { const s = st(); return s.ended ? 6 : s.s5 ? 5 : +s.stage || 0; };
  function send(ev, extra = {}, keep = false) {
    if (off) return;
    const s = st();
    if (!s.name && !kicks() && ev !== 'kick') return;      // 还没取名：先攒着，取了名一起报
    flushVis();
    const watch = Math.min(15, visMs / 60000);
    const body = Object.assign({ pid: pid(), ev, name: s.name || '', avatar: s.avatar && s.avatar !== 'default' ? s.avatar : '', watch_add: +watch.toFixed(2),
      stage: stageNow(), ending: s.ended ? (s.ending || 'A') : '', kicks: kicks(), bujing: +(WW.store && WW.store.get('bujing')) || 0, cocoa_add: 0,   // 不敬（xiyan.js）：只报次数
      title: WW.dex && WW.dex.title && WW.dex.title() ? WW.dex.titleText() : '' }, extra);   // 图鉴称号（dex.js）；服务器只认「赤石英雄」
    visMs = Math.max(0, visMs - watch * 60000);
    lastSend = Date.now();
    try {
      fetch('./api/board/progress', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: keep || ev === 'kick' || ev === 'leave' })
        .catch(() => { visMs += watch * 60000; });
    } catch (e) { /* ignore */ }
  }
  B.send = send;

  function wire() {
    const bus = WW.bus; if (!bus) return;
    bus.on('story:named', () => { send('name'); setTimeout(load, 1500); });
    bus.on('story:stage', (e) => { if (!e || !e.resume) send('stage'); });
    bus.on('story:climax', (e) => { if (e && e.phase === 'start') send('stage'); });
    bus.on('story:ended', () => send('ending', {}, true));
    bus.on('story:kicked', () => send('kick', {}, true));
    bus.on('gift:send', (g) => { if (!g || /可可/.test(g.name || '热可可')) send('gift', { cocoa_add: 1 }); });
    setInterval(() => { if (!doc.hidden && Date.now() - lastSend >= TICK - 1000) send('tick'); }, 20000);
    root.addEventListener('pagehide', () => send('leave', {}, true));
  }

  B.forget = function () {
    off = true;
    const id = WW.store && WW.store.get('pid');
    if (typeof id !== 'string') return;
    try { fetch('./api/board/forget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pid: id }), keepalive: true }).catch(() => {}); } catch (e) { /* ignore */ }
  };

  // ---------------------------------------------------------------- 榜单数据
  let data = null, loading = null;
  function load() {
    if (loading) return loading;
    loading = fetch('./api/board?pid=' + encodeURIComponent(pid()), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && j.ok) { data = j; paint(); } return data; }).catch(() => data).finally(() => { loading = null; });
    return loading;
  }
  B.load = load;
  B.data = () => data;

  // 剧情里用的真名字：不是你自己，不是你试过的名字，不是你弹幕里提过的名字
  const nk = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  function excluded() {
    const s = st(), out = new Set();
    if (s.name) out.add(nk(s.name));
    try { for (const r of (WW.nickname && WW.nickname.rejected(localStorage)) || []) out.add(nk(r.name)); } catch (e) { /* ignore */ }
    return { set: out, said: (s.msgs || []).map((m) => nk(m.text)).join('\n') };
  }
  function usable(n, ex) { const k = nk(n); return k && !ex.set.has(k) && !ex.said.includes(k); }
  let bag = [];
  B.viewerName = function () {
    const pool = (data && data.names) || [];
    if (!pool.length) return null;
    if (Math.random() > Math.min(0.55, 0.15 + 0.1 * pool.length)) return null;
    const ex = excluded();
    for (let tries = 0; tries < 2; tries++) {
      if (!bag.length) bag = pool.slice().sort(() => Math.random() - 0.5);
      while (bag.length) { const n = bag.pop(); if (usable(n, ex)) return n; }
    }
    return null;
  };
  // 现在能用的真名（陪伴榜 / 被移出过的）：人群署名时按数量决定掺多少编的
  B.pool = function (kickedOnly) {
    const ex = excluded(), d = data || {};
    return [...new Set([...(kickedOnly ? [] : d.names || []), ...(d.kicked || [])])].filter((n) => usable(n, ex));
  };
  B.kickedName = function () {
    const ex = excluded();
    const c = ((data && data.kicked) || []).filter((n) => usable(n, ex)).slice(0, 5);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  };

  // ---------------------------------------------------------------- 界面：陪伴榜
  const ZAIMA_DAYS = 1030;
  let btn = null, panel = null, tab = 'main', closeP = () => {};
  function avatarOf(av, name) { const u = _(); return u ? u.avatarUrl(av || null, name) : ''; }
  function label(r) { return r.grad ? '已毕业' : '陪伴' + Math.max(1, r.min || 0) + '分钟'; }
  function row(r, me) {
    const u = _(), { el } = u;
    const cls = 'lb-row'
      + (r.kicked ? ' is-out' : '')
      + (r.isOldHost ? ' is-deceased-host' : '')
      + (r.deceased ? ' is-deceased' : '')
      + (me ? ' is-me' : '')
      + (r.rank <= 3 ? ' top' + r.rank : '');
    const li = el('li', { class: cls, 'data-rank': String(r.rank), 'data-name': r.name });
    li.append(el('span', { class: 'lb-rk tnum', text: String(r.rank) }), el('img', { class: 'lb-av', src: avatarOf(r.av, r.name), alt: '' }));
    const nm = el('span', { class: 'lb-nm' }, el('span', { class: 'lb-n bd-name', text: r.name }));
    if (r.lv && !r.isOldHost) nm.insertAdjacentHTML('beforeend', u.badgeHtml(r.lv));
    if (r.title) nm.append(el('span', { class: 'lb-title', text: r.title }));
    const valTxt = r.kicked ? '已被移出' : r.isOldHost ? '已停播' : r.days ? '陪伴' + r.days + '天' : label(r);
    li.append(nm, el('span', { class: 'lb-v', text: valTxt }));
    return li;
  }
  B.intimacyEntries = function () {
    return (WW.runState && WW.runState.get && WW.runState.get().intimacyBoard) || [];
  };
  function paint() {
    if (!panel || panel.hidden) return;
    const u = _(), { el } = u;
    const body = panel.querySelector('.lb-body'), foot = panel.querySelector('.lb-foot');
    body.innerHTML = ''; foot.innerHTML = '';
    for (const b of panel.querySelectorAll('.lb-tabs button')) b.setAttribute('aria-selected', b.dataset.t === tab ? 'true' : 'false');
    const me = data && data.me;
    if (tab === 'main') {
      const ul = el('ol', { class: 'lb-list bd-list' });
      const ib = B.intimacyEntries();
      const canonicalNames = new Set(ib.map((x) => x.name));
      for (const entry of ib) {
        ul.append(row(entry, false));
      }
      let extraRank = ib.length + 1;
      for (const r of (data && data.main) || []) {
        if (canonicalNames.has(r.name)) continue;
        const rr = Object.assign({}, r, { rank: extraRank++ });
        ul.append(row(rr, me && me.name === r.name));
      }
      body.append(ul);
      const shownRank = me && me.name ? Math.max(10, (+me.rank || 2) + 8) : null;
      foot.append(el('span', { text: '你的排名' }), el('b', { class: 'tnum', text: shownRank ? '第' + shownRank : '未上榜' }));
      if (me && me.name) foot.append(el('span', { class: 'lb-mv', text: me.kicked ? '已被移出' : label(me) }));
      if (me && me.name && me.title) foot.append(el('span', { class: 'lb-title', text: me.title }));
    } else {
      const ul = el('ol', { class: 'lb-list lb-ends' });
      for (const r of data.endings || []) {
        ul.append(el('li', { class: 'lb-row' }, el('img', { class: 'lb-av', src: avatarOf(null, r.name), alt: '' }),
          el('span', { class: 'lb-nm' }, el('span', { class: 'lb-n', text: r.name })), el('span', { class: 'lb-v', text: r.e === 'A' ? '已毕业' : r.e === 'x' ? '已下课' : '？？？' })));
      }
      if (!ul.children.length) body.append(el('div', { class: 'lb-empty', text: '还没有人毕业' }));
      else body.append(ul);
      foot.append(el('span', { text: '毕业 = 陪雾雾看完一整场' }));
    }
  }
  function buildPanel() {
    const u = _(); if (!u) return false;
    const box = doc.getElementById('chat'); const head = box && box.querySelector('.chat-head');
    if (!head || btn) return !!btn;
    const { el } = u;
    btn = el('button', { class: 'lb-btn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'lb-panel', html: u.icon('trend') + '<span>陪伴榜</span>' });
    const h3 = head.querySelector('h3');
    const left = el('div', { class: 'chat-head-l' });
    head.insertBefore(left, h3); left.append(h3, btn);
    panel = el('div', { class: 'lb-panel', id: 'lb-panel', hidden: true, role: 'dialog', 'aria-label': '陪伴榜' });
    const tabs = el('div', { class: 'lb-tabs', role: 'tablist' });
    for (const [k, txt] of [['main', '亲密度'], ['ends', '毕业名单']]) {
      const b = el('button', { type: 'button', role: 'tab', 'data-t': k, text: txt });
      b.addEventListener('click', () => { tab = k; paint(); });
      tabs.append(b);
    }
    const x = el('button', { class: 'icon-btn lb-x', type: 'button', 'aria-label': '关闭', title: '关闭', html: u.icon('close') });
    x.addEventListener('click', () => closeP());
    panel.append(el('div', { class: 'lb-top' }, tabs, x), el('div', { class: 'lb-body' }), el('div', { class: 'lb-foot' }));
    head.after(panel);
    btn.addEventListener('click', () => {
      if (!panel.hidden) return closeP();
      closeP = u.popover(panel, btn, () => btn.setAttribute('aria-expanded', 'false'));
      btn.setAttribute('aria-expanded', 'true');
      paint(); load();
      try { WW.bus && WW.bus.emit('board:open', {}); } catch (e) { /* ignore */ }
    });
    return true;
  }
  B.paint = paint;
  B.open = (t) => { if (!btn) buildPanel(); if (t) tab = t; if (panel && panel.hidden) btn.click(); };

  // ---------------------------------------------------------------- 界面：自习室公示（页脚）
  const pad = (n) => String(n).padStart(2, '0');
  function when(sec) { const d = new Date(sec * 1000); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  B.openNotice = async function () {
    const u = _(); if (!u) return;
    const { el } = u;
    const dlg = el('div', { class: 'dlg-lbn', 'aria-labelledby': 'lbn-h' });
    const x = el('button', { class: 'icon-btn x', type: 'button', 'aria-label': '关闭', title: '关闭', html: u.icon('close') });
    const body = el('div', { class: 'lbn-body' }, el('div', { class: 'lb-empty', text: '加载中…' }));
    dlg.append(el('div', { class: 'dlg-head' }, el('h2', { id: 'lbn-h', text: '自习室公示' }), x), body);
    const m = u.modal.open('lbnotice', dlg, { backdropClose: true });
    x.addEventListener('click', () => u.modal.close(m, 'button'));
    await load();
    body.innerHTML = '';
    body.append(el('p', { class: 'lbn-intro', text: '以下观众未遵守自习室规则，已记录或移出直播间。' }));
    const tb = el('table', { class: 'lbn-t' });
    tb.append(el('thead', {}, el('tr', {}, el('th', { text: '昵称' }), el('th', { text: '原因' }), el('th', { text: '移出次数' }), el('th', { text: '不敬' }), el('th', { text: '最近一次' }))));
    const tbody = el('tbody');
    for (const r of (data && data.notice) || []) {
      tbody.append(el('tr', {}, el('td', { class: 'nm', text: r.name }), el('td', { text: r.times ? '未遵守自习室规则' : '不敬' }), el('td', { class: 'tnum', text: r.times ? r.times + '次' : '–' }), el('td', { class: 'tnum', text: r.bj ? r.bj + '次' : '–' }), el('td', { class: 'tnum', text: r.at ? when(r.at) : '' })));
    }
    tb.append(tbody); body.append(tb);
    body.append(el('p', { class: 'lbn-foot', text: '自习室管理' }));
  };
  function footLink() {
    const nav = doc.querySelector('#footer .foot-links');
    if (!nav || nav.querySelector('#foot-board')) return;
    const a = doc.createElement('a');
    a.href = '#'; a.id = 'foot-board'; a.textContent = '自习室公示';
    a.addEventListener('click', (e) => { e.preventDefault(); B.openNotice(); });
    const clr = nav.querySelector('#foot-clear');
    nav.insertBefore(a, clr || null);
  }

  // ---------------------------------------------------------------- 开始
  function init() {
    pid();
    wire();
    footLink();
    if (!buildPanel()) { let n = 0; const iv = setInterval(() => { if (buildPanel() || ++n > 40) clearInterval(iv); }, 250); }
    load();
    setInterval(() => { if (!doc.hidden) load(); }, 5 * 60000);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
