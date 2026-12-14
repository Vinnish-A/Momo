/* 寞寞的自习室 · 管理面板（只读；唯一会写的是「她学会的梗」的收录 / 不用）。数据全部来自 /api/admin/*，要登录 cookie。 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const C = window.WWCrypto;
  let today = '', tab = 'usage', hasPrices = false, sessCache = null, sessKey = '';

  // ---------------------------------------------------------------- helpers
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'cls') e.className = v; else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : String(k));
    return e;
  }
  const svg = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
  const int = (n) => (n == null ? '–' : Math.round(n).toLocaleString('zh-CN'));
  const compact = (n) => (n == null ? '–' : n >= 1e8 ? (n / 1e8).toFixed(2) + '亿' : n >= 1e4 ? (n / 1e4).toFixed(n >= 1e5 ? 1 : 2) + '万' : int(n));
  const pct = (r) => (r == null ? '–' : (r * 100).toFixed(1) + '%');
  const ms = (v) => (v == null ? '–' : v >= 1000 ? (v / 1000).toFixed(2) + ' s' : v + ' ms');
  const secs = (s) => { if (s == null) return '–'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const money = (v, cur) => (v == null ? '–' : (cur || '') + v.toFixed(v < 1 ? 4 : 2));

  async function api(path, opt) {
    const r = await fetch('/api/admin/' + path, Object.assign({ credentials: 'same-origin', cache: 'no-store' }, opt || {}));
    if (r.status === 401) { showLogin(); throw new Error('login'); }
    return r.json();
  }

  function table(t, head, rows, opts) {
    opts = opts || {};
    t.replaceChildren();
    t.append(el('thead', null, el('tr', null, head.map((h) => el('th', { cls: h.n ? 'n' : null }, h.t)))));
    const tb = el('tbody');
    if (!rows.length) tb.append(el('tr', null, el('td', { cls: 'empty', colspan: head.length }, opts.empty || '没有数据')));
    for (const r of rows) {
      const tr = el('tr', null, head.map((h, i) => { const v = r.cells[i]; return el('td', { cls: [h.n ? 'n' : '', r.cls && r.cls[i] || ''].join(' ').trim() || null }, v == null ? '–' : v); }));
      if (r.on) tr.addEventListener('click', r.on);
      if (r.sel) tr.classList.add('sel');
      tb.append(tr);
    }
    t.append(tb);
  }

  function tiles(box, items) {
    box.replaceChildren(...items.map(([l, v, x]) => el('div', { cls: 'tile' }, el('div', { cls: 'l' }, l), el('div', { cls: 'v' }, v), x ? el('div', { cls: 'x' }, x) : null)));
  }

  const tip = $('tip');
  function showTip(e, text) { tip.textContent = text; tip.hidden = false; const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + 'px'; tip.style.top = (e.clientY + 14) + 'px'; }
  const hideTip = () => { tip.hidden = true; };

  // ---------------------------------------------------------------- login
  function showLogin() {
    $('app').hidden = true; $('login').hidden = false;
    setTimeout(() => ($('lg-user').value ? $('lg-pass') : $('lg-user')).focus(), 0);
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = $('lg-user').value.trim(), pw = $('lg-pass').value, msg = $('lg-msg'), btn = $('lg-btn');
    if (!user || !pw) return;
    btn.disabled = true; msg.className = 'msg busy'; msg.textContent = '正在验证…';
    try {
      const ch = await (await fetch('/api/admin/challenge', { cache: 'no-store' })).json();
      if (!ch.ok) throw new Error(ch.msg || '账号或密码不对');
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));      // let 「正在验证…」 paint first
      const K = await C.pbkdf2(C.utf8(pw), C.b64(ch.salt), ch.iters, 32);
      const proof = C.hex(C.hmac(K, C.utf8(ch.nonce + ':' + user)));
      K.fill(0);
      const r = await (await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ user, nonce: ch.nonce, proof }) })).json();
      if (!r.ok) throw new Error(r.msg || '账号或密码不对');
      $('lg-pass').value = ''; msg.textContent = '';
      await boot();
    } catch (err) {
      $('lg-pass').value = '';
      msg.className = 'msg'; msg.textContent = err && err.message && !/fetch|network/i.test(err.message) ? err.message : '连不上服务器';
    } finally { btn.disabled = false; }
  });

  $('logout').addEventListener('click', async () => {
    try { await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }); } catch (e) { /* offline: the cookie still expires */ }
    sessCache = null; showLogin();
  });

  // ---------------------------------------------------------------- shell
  const day = () => $('day').value || today;
  function setDay(d) { $('day').value = d; load(); }
  function shift(n) { const t = new Date(day() + 'T12:00:00'); t.setDate(t.getDate() + n); setDay(t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0')); }
  $('day').addEventListener('change', load);
  $('prev-day').addEventListener('click', () => shift(-1));
  $('next-day').addEventListener('click', () => shift(1));
  $('today').addEventListener('click', () => setDay(today));
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    document.querySelectorAll('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll('.tab').forEach((s) => { s.hidden = s.id !== 'tab-' + tab; });
    load();
  }));

  async function boot() {
    let me;
    try { me = await api('me'); } catch (e) { return; }
    if (!me.ok) return showLogin();
    today = me.today; hasPrices = !!me.prices;
    if (!$('day').value) $('day').value = today;
    $('login').hidden = true; $('app').hidden = false;
    load();
  }

  function load() {
    if (tab === 'usage') return loadUsage().catch(() => {});
    if (tab === 'players') return loadPlayers().catch(() => {});
    if (tab === 'memes') return loadMemes().catch(() => {});
    return loadSessions().catch(() => {});
  }

  // ---------------------------------------------------------------- usage
  async function loadUsage() {
    const d = await api('usage?date=' + encodeURIComponent(day()));
    const t = d.totals, cur = d.currency;
    const items = [
      ['LLM 调用', int(t.calls), t.http && t.http !== t.calls ? 'HTTP 请求 ' + int(t.http) : null],
      ['提示 tokens', compact(t.prompt), int(t.prompt)],
      ['生成 tokens', compact(t.completion), int(t.completion)],
      ['合计 tokens', compact(t.total), int(t.total)],
      ['缓存命中 tokens', compact(t.hit), '未命中 ' + compact(t.miss) + (t.unk ? ' · 没报缓存 ' + compact(t.unk) : '')],
      ['缓存命中率', pct(t.cache_rate), '命中 ÷（命中 + 未命中）'],
      ['错误', int(t.errors), t.calls ? pct((t.errors || 0) / t.calls) + ' 的调用' : null],
      ['平均耗时', ms(t.avg_ms), null],
    ];
    if (cur) items.push(['估算费用', money(t.cost, cur), '按配置的单价']);
    tiles($('u-tiles'), items);
    drawHours(d.hours);
    const ph = [{ t: '用途' }, { t: '调用', n: 1 }, { t: 'HTTP', n: 1 }, { t: '错误', n: 1 }, { t: '提示', n: 1 }, { t: '生成', n: 1 }, { t: '合计', n: 1 }, { t: '命中', n: 1 }, { t: '命中率', n: 1 }, { t: '平均耗时', n: 1 }];
    if (cur) ph.push({ t: '费用', n: 1 });
    table($('u-purposes'), ph, d.purposes.map((p) => ({ cells: [p.purpose, int(p.calls), int(p.http), int(p.errors), int(p.prompt), int(p.completion), int(p.total), int(p.hit), pct(p.cache_rate), ms(p.avg_ms)].concat(cur ? [money(p.cost, cur)] : []) })), { empty: '这天没有调用' });
    table($('u-models'), [{ t: '模型' }, { t: '提示', n: 1 }, { t: '生成', n: 1 }, { t: '命中率', n: 1 }], d.models.map((m) => ({ cells: [m.model, int(m.prompt), int(m.completion), pct(m.cache_rate)] })), { empty: '–' });
    const ek = Object.entries(d.error_kinds || {}).sort((a, b) => b[1] - a[1]);
    table($('u-errors'), [{ t: '错误类型' }, { t: '次数', n: 1 }], ek.map(([k, v]) => ({ cells: [k, int(v)] })), { empty: '没有错误' });
    const dh = [{ t: '日期' }, { t: '调用', n: 1 }, { t: '提示', n: 1 }, { t: '生成', n: 1 }, { t: '合计', n: 1 }, { t: '命中率', n: 1 }, { t: '错误', n: 1 }, { t: '平均耗时', n: 1 }];
    if (cur) dh.push({ t: '费用', n: 1 });
    table($('u-days'), dh, d.days.map((x) => ({ sel: x.date === d.date, on: () => setDay(x.date), cls: x.has ? null : dh.map(() => 'dim'),
      cells: [x.date, int(x.calls || 0), int(x.prompt || 0), int(x.completion || 0), int(x.total || 0), pct(x.cache_rate), int(x.errors || 0), ms(x.avg_ms)].concat(cur ? [money(x.cost, cur)] : []) })));
    $('u-note').textContent = (d.updated ? '这一天最后一次调用：' + new Date(d.updated * 1000).toLocaleString('zh-CN', { hour12: false }) + '。' : '') +
      (cur ? '' : '没有配置单价，所以不估算费用（server/prices.json 或 WW5_PRICE_*）。') + '只统计 token 数，不记任何提示词或回复内容。';
  }

  let hoursData = [];
  function drawHours(hours) {
    hoursData = hours;
    const box = $('u-chart'), W = 960, H = 230, L = 52, R = 8, T = 12, B = 26;
    const keys = [['hit', 's1', '缓存命中'], ['miss', 's2', '未命中'], ['completion', 's3', '生成']];
    $('u-legend').replaceChildren(...keys.map(([, c, l]) => el('span', null, el('i', { cls: c }), l)),
      el('button', { cls: 'ghost', type: 'button', on: { click: toggleHourTable } }, '表格'));
    const max = Math.max(1, ...hours.map((h) => (h.hit || 0) + (h.miss || 0) + (h.completion || 0)));
    const step = niceStep(max / 4), top = Math.ceil(max / step) * step;
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '每小时 token 数' });
    const y = (v) => T + (H - T - B) * (1 - v / top);
    for (let v = 0; v <= top + 1e-9; v += step) {
      s.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
      const tx = svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); tx.textContent = compact(v); s.append(tx);
    }
    const bw = (W - L - R) / 24, gap = 2;
    hours.forEach((h, i) => {
      const x = L + i * bw + 5, w = bw - 10;
      let base = 0;
      const segs = keys.map(([k, c]) => [h[k] || 0, c]).filter(([v]) => v > 0);
      segs.forEach(([v, c], j) => {
        const y0 = y(base), y1 = y(base + v), last = j === segs.length - 1;
        const hh = Math.max(1, y0 - y1 - (j ? gap : 0));
        const yt = y0 - (j ? gap : 0) - hh, r = last ? Math.min(4, hh, w / 2) : 0;
        s.append(svg('path', { d: `M${x},${y0 - (j ? gap : 0)}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + w - r}Q${x + w},${yt} ${x + w},${yt + r}V${y0 - (j ? gap : 0)}Z`, fill: `var(--${c})`, class: 'bar' }));
        base += v;
      });
      if (i % 2 === 0) { const tx = svg('text', { x: x + w / 2, y: H - 8, 'text-anchor': 'middle', class: 'axis' }); tx.textContent = h.h; s.append(tx); }
      const hit = svg('rect', { x: L + i * bw, y: T, width: bw, height: H - T - B, fill: 'transparent' });
      const text = `${h.h}:00–${h.h}:59\n调用 ${int(h.calls || 0)}  错误 ${int(h.errors || 0)}\n缓存命中 ${int(h.hit || 0)}\n未命中 ${int(h.miss || 0)}\n生成 ${int(h.completion || 0)}\n命中率 ${pct(h.cache_rate)}  平均 ${ms(h.avg_ms)}`;
      hit.addEventListener('mousemove', (e) => showTip(e, text)); hit.addEventListener('mouseleave', hideTip);
      s.append(hit);
    });
    s.append(svg('line', { x1: L, x2: W - R, y1: y(0), y2: y(0), stroke: 'var(--line-2)' }));
    const tbl = el('table', { id: 'u-hours', hidden: !box.dataset.table });
    table(tbl, [{ t: '小时' }, { t: '调用', n: 1 }, { t: '缓存命中', n: 1 }, { t: '未命中', n: 1 }, { t: '生成', n: 1 }, { t: '命中率', n: 1 }, { t: '错误', n: 1 }, { t: '平均耗时', n: 1 }],
      hours.filter((h) => h.calls).map((h) => ({ cells: [h.h + ':00', int(h.calls), int(h.hit || 0), int(h.miss || 0), int(h.completion || 0), pct(h.cache_rate), int(h.errors || 0), ms(h.avg_ms)] })), { empty: '这天没有调用' });
    box.replaceChildren(s, el('div', { cls: 'tw' }, tbl));
  }
  function toggleHourTable() { const b = $('u-chart'); b.dataset.table = b.dataset.table ? '' : '1'; const t = $('u-hours'); if (t) t.hidden = !b.dataset.table; }
  function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1)))); const f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

  // ---------------------------------------------------------------- players
  const KICK = { zaima: '一直不回「在吗」', bye: '说了再见 / 要走', meme: '刷梗', shots: '截图' };
  async function loadPlayers() {
    const d = await api('players?date=' + encodeURIComponent(day()));
    tiles($('p-tiles'), [['玩家', int(d.players), '按随机玩家 id 去重'], ['会话', int(d.sessions)], ['平均时长', secs(d.avg_s)], ['中位时长', secs(d.median_s)],
      ['发言', int(d.msgs), '弹幕 + 提问箱'], ['结局 A / B / C', int(d.endings.A) + ' / ' + int(d.endings.B) + ' / ' + int(d.endings.C || 0)], ['移出', int(d.kicks)]]);
    const f = $('p-funnel'), mx = Math.max(1, ...d.funnel.map((x) => x.players));
    f.replaceChildren(...d.funnel.map((x) => {
      const fill = el('div', { cls: 'fill' }); fill.style.width = (100 * x.players / mx) + '%';
      return el('div', { cls: 'frow', title: `${x.label}：${x.players} 人` }, el('span', null, x.label), el('div', { cls: 'track' }, fill), el('span', { cls: 'c' }, int(x.players) + (d.players ? '（' + Math.round(100 * x.players / d.players) + '%）' : '')));
    }));
    table($('p-endings'), [{ t: '结局' }, { t: '会话数', n: 1 }], [{ cells: ['A', int(d.endings.A)] }, { cells: ['B', int(d.endings.B)] }, { cells: ['C（隐藏）', int(d.endings.C || 0)] }]);
    table($('p-kicks'), [{ t: '移出原因' }, { t: '次数', n: 1 }], d.kick_why.map((k) => ({ cells: [KICK[k.why] ? `${KICK[k.why]}（${k.why}）` : k.why, int(k.n)] })), { empty: '这天没人被移出' });
    table($('p-days'), [{ t: '日期' }, { t: '玩家', n: 1 }, { t: '会话', n: 1 }, { t: '平均时长', n: 1 }, { t: '中位时长', n: 1 }, { t: '发言', n: 1 }, { t: '结局 A', n: 1 }, { t: '结局 B', n: 1 }, { t: '结局 C', n: 1 }, { t: '移出', n: 1 }],
      d.days.map((x) => ({ sel: x.date === d.date, on: () => setDay(x.date), cls: x.sessions ? null : Array(9).fill('dim'),
        cells: [x.date, int(x.players), int(x.sessions), secs(x.avg_s), secs(x.median_s), int(x.msgs), int(x.A), int(x.B), int(x.C || 0), int(x.kicks)] })));
    $('p-board-n').textContent = `${d.board_total} 个玩家（名字没过过滤的显示为「（隐藏）」，公开榜上也不显示）`;
    table($('p-board'), [{ t: '#', n: 1 }, { t: '昵称' }, { t: '玩家' }, { t: '分数', n: 1 }, { t: '等级', n: 1 }, { t: '分钟', n: 1 }, { t: '最远', n: 1 }, { t: '结局' }, { t: '移出', n: 1 }, { t: '可可', n: 1 }, { t: '第一次来' }, { t: '最近' }],
      d.board.map((r, i) => ({ cls: [null, r.shown ? null : 'dim'], cells: [i + 1, r.shown ? r.name : '（隐藏）', r.pid + '…', int(r.score), r.lv, int(r.min), r.stage, r.ending || '–', int(r.kicks), int(r.cocoa), r.first, r.last] })), { empty: '还没有玩家' });
  }

  // ---------------------------------------------------------------- 她学会的梗（memelearn.py）：列表只读；收录 / 不用要点按钮
  async function memeAct(path, body) {
    return api('memes/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WW-Admin': '1' }, body: JSON.stringify(body) });
  }
  async function loadMemes() {
    const d = await api('memes');
    const dp = d.deep || {};
    tiles($('m-tiles'), [['学会的梗', int(d.n)], ['深查', int(dp.deep), '判定拿不准时查一次结果页'], ['深查判成梗', int(dp.deep_meme)],
      ['深查平均', dp.deep ? ms(Math.round(dp.deep_ms / dp.deep)) : '–'], ['每天上限', int(d.deep_day_cap)]]);
    const btn = (t, fn) => el('button', { cls: 'ghost', on: { click: (e) => { e.stopPropagation(); fn(); } } }, t);
    const act = async (path, body, ok) => {
      $('m-msg').textContent = '…';
      const r = await memeAct(path, body).catch(() => null);
      $('m-msg').textContent = r && r.ok ? ok(r) : '没成：' + ((r && r.why) || '出错了');
      loadMemes().catch(() => {});
    };
    table($('m-list'), [{ t: '梗' }, { t: '意思' }, { t: '问句' }, { t: '第一次' }, { t: '命中', n: 1 }, { t: '状态' }, { t: '' }],
      d.rows.map((r) => ({ cls: r.hidden ? Array(7).fill('dim') : null, cells: [r.span || r.key, r.meaning || '–', r.q ? '是' : '', r.first || '', int(r.hits),
        r.promoted ? '已收录（' + r.promoted + '）' : r.hidden ? '不用' : '页面在用',
        el('span', null, r.promoted ? null : btn('收进梗百科', () => { if (confirm('把「' + (r.span || r.key) + '」收进 v5/site/data/memes.json？')) act('promote', { key: r.key }, (x) => x.already ? '梗百科里已经有了（' + x.id + '）' : '收好了：' + x.id + '，备份 ' + x.backup); }),
          btn(r.hidden ? '恢复' : '不用', () => act('hide', { key: r.key, on: !r.hidden }, () => '改好了')))] })), { empty: '她还没学会梗' });
  }

  // ---------------------------------------------------------------- sessions
  async function loadSessions() {
    const all = $('s-all').checked, key = all ? '' : day();
    if (!sessCache || sessKey !== key) { sessCache = (await api('sessions?date=' + encodeURIComponent(key))).sessions; sessKey = key; }
    renderSessions();
  }
  function renderSessions() {
    const q = $('s-q').value.trim().toLowerCase();
    const rows = sessCache.filter((s) => !q || [s.name, s.sid, s.pid, s.dev, s.date].some((v) => String(v || '').toLowerCase().includes(q)));
    $('s-n').textContent = `${rows.length} / ${sessCache.length} 个会话` + (sessKey ? `（${sessKey}）` : '（所有日期）');
    table($('s-list'), [{ t: '日期' }, { t: '开始' }, { t: '昵称' }, { t: '时长', n: 1 }, { t: '最远', n: 1 }, { t: '结局' }, { t: '移出', n: 1 }, { t: '发言', n: 1 }, { t: '设备' }, { t: '会话' }],
      rows.map((s) => ({ on: () => openSession(s.sid), cells: [s.date, s.time, s.name || '（没取）', s.dur_s, s.stage, s.ending || '–', int(s.kicks), int(s.msgs), s.dev || '–', s.sid.slice(0, 8)] })), { empty: '没有会话' });
  }
  $('s-q').addEventListener('input', () => sessCache && renderSessions());
  $('s-all').addEventListener('change', () => loadSessions().catch(() => {}));

  async function openSession(sid) {
    const d = await api('session?sid=' + encodeURIComponent(sid));
    if (!d.ok) return;
    const s = d.session, name = s.name || '玩家';
    $('sd-title').textContent = `会话 ${s.sid}`;
    const kw = Object.entries(d.kick_why || {}).map(([k, v]) => `${k}×${v}`).join('、');
    $('sd-meta').textContent = `${s.date} ${s.time} · 昵称 ${s.name || '（没取）'} · 玩家 ${s.pid}… · 时长 ${s.dur_s} · 最远 ${s.stage} · 结局 ${s.ending || '–'} · 移出 ${s.kicks}${kw ? '（' + kw + '）' : ''} · 发言 ${s.msgs} · ${s.dev || '设备未知'} · ${s.n} 条记录`;
    const whoCls = (w) => ((w.startsWith('寞寞') || w.startsWith('雾雾')) ? 'who-her' : w === '后端' ? 'who-srv' : w === '·' ? 'who-ev' : w.startsWith(name) ? 'who-me' : null);
    table($('sd-rows'), [{ t: '时间' }, { t: '进度' }, { t: '段' }, { t: '谁' }, { t: '内容' }],
      d.rows.map((r) => ({ cls: [null, 'dim', null, whoCls(r.who), 't'], cells: [r.time, r.off, r.stage, r.who === '·' ? '事件' : r.who, r.text] })), { empty: '这个会话没有记录' });
    $('s-detail').hidden = false;
    $('s-detail').scrollIntoView({ block: 'start' });
  }
  $('sd-close').addEventListener('click', () => { $('s-detail').hidden = true; });

  $('g-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('g-q').value.trim();
    if (!q) return;
    const d = await api(`grep?q=${encodeURIComponent(q)}&regex=${$('g-re').checked ? 1 : 0}&date=${$('g-day').checked ? encodeURIComponent(day()) : ''}`).catch(() => null);
    if (!d) return;
    if (!d.ok) { $('g-n').textContent = d.msg || '搜不了'; table($('g-hits'), [{ t: '时间' }], []); return; }
    $('g-n').textContent = `${d.n} 条` + (d.capped ? '（只显示前 400 条）' : '');
    table($('g-hits'), [{ t: '时间' }, { t: '昵称' }, { t: '段' }, { t: '谁' }, { t: '内容' }, { t: '会话' }],
      d.hits.map((h) => ({ on: () => openSession(h.sid), cls: [null, null, null, null, 't'], cells: [h.time, h.name || '（没取）', h.stage, h.who === '·' ? '事件' : h.who, h.text, h.sid.slice(0, 8)] })), { empty: '没搜到' });
  });

  boot();
})();
