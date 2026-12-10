// 会话记录（站长 2026-12-09 定）：每一局完整记下来，长期保存，给站长回看找问题。
// 记：你发出去的弹幕和提问、她和观众说的话、她念出来的台词、剧情和小游戏的事件（截图、静音、切走多久、被移出……）。
// 不记：没发出去的草稿（输入框、提问框里删掉的、没确认的昵称）、页面以外的任何东西。IP 后端也不存。
// 每 10 秒批量发一次 /api/log，页面走的时候用 sendBeacon 补一次。发不出去就丢掉，绝不影响页面。
// 「清除本站观看记录」：director.js resetAll → WW.board.forget() → 后端连这些记录一起删（app.py /api/board/forget）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  if (!WW.bus || !root.JSON || !root.fetch) return;
  const L = (WW.sessionlog = {});
  const FLUSH_MS = 10000, MAX_Q = 800, MAX_BODY = 48000;
  let q = [], sid = null, off = false, timer = null;

  const st = () => (WW.director && WW.director.st) || {};
  const stageNow = () => { try { const s = st(); return s.ended ? 6 : s.s5 ? 5 : +s.stage || 0; } catch (e) { return 0; } };
  const resetting = () => { try { return !!(WW.director && WW.director._resetting); } catch (e) { return false; } };
  function pid() {
    try { if (WW.board && WW.board.pid) return WW.board.pid(); } catch (e) { /* ignore */ }
    try { const v = WW.store && WW.store.get('pid'); return typeof v === 'string' ? v : null; } catch (e) { return null; }
  }
  function device() {
    try {
      const coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
      const sw = Math.min(root.screen.width || 0, root.screen.height || 0);
      return { cls: coarse ? (sw && sw < 700 ? 'phone' : 'tablet') : 'desktop', vw: root.innerWidth | 0, vh: root.innerHeight | 0, dpr: Math.round((root.devicePixelRatio || 1) * 100) / 100 };
    } catch (e) { return { cls: 'unknown' }; }
  }

  // ---------------------------------------------------------------- 记一条
  const clip = (v, n = 400) => (typeof v === 'string' ? v.slice(0, n) : v);
  function pick(p, keys) {
    const o = {};
    if (!p || typeof p !== 'object') return o;
    for (const k of keys) {
      const v = p[k];
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'string') o[k] = clip(v);
      else if (typeof v === 'number' || typeof v === 'boolean') o[k] = v;
    }
    return o;
  }
  function add(k, d) {
    if (off || resetting()) return;
    try {
      const e = { t: Date.now(), k, sg: stageNow() };
      if (d && Object.keys(d).length) e.d = d;
      q.push(e);
      if (q.length > MAX_Q) q.splice(0, q.length - MAX_Q);
    } catch (err) { /* ignore */ }
  }
  L.add = add;

  // 音量拖动会连着来：同一种 1.5 秒内只留最后一条（静音 / 取消静音不合并，一条不少）
  const lastOf = {};
  function coalesce(k, d) {
    const now = Date.now(), prev = lastOf[k];
    if (prev && now - prev.t < 1500 && q.includes(prev.e) && !!(prev.e.d && prev.e.d.muted) === !!(d && d.muted)) { prev.e.d = d; prev.e.t = now; prev.t = now; return; }
    add(k, d);
    lastOf[k] = { t: now, e: q[q.length - 1] };
  }

  // 总线事件 → 记录。只有这张表里的才记；草稿类（chat:input / qbox:draft / nick:input / chat:key）永远不在表里。
  const P = (keys, kind) => (p, evt) => [kind || evt, pick(p, keys)];
  const MAP = {
    'player:said': (p) => ['say', Object.assign(pick(p, ['text', 'to']), p && p.rec && p.rec.option ? { option: true } : {})],
    'qbox:submit': P(['text'], 'qbox'),
    'chat:arrived': (p) => (p ? ['line', typeof p.text === 'string' ? { user: clip(p.user, 24), text: clip(p.text), her: !!p.her } : { user: clip(p.user, 24), kind: typeof p.text, her: !!p.her }] : null),
    'chat:superchat': P(['user', 'text', 'replaced'], 'superchat'),
    'audio:voiceLine': (p) => (p && p.phase === 'start' ? ['voice', Object.assign(pick(p, ['text', 'audible', 'ms']), p.text ? {} : { clip: String(p.url || '').split('/').pop().slice(0, 60) })] : null),
    'voice:named': P(['key']),
    'story:named': P(['name'], 'name'),
    'nick:submit': () => ['nick:try', {}],                    // 试过的名字没确认：只记试了一次，不记字
    'story:stage': P(['stage', 'resume'], 'stage'),
    'story:climax': P(['phase', 'how', 'ending', 'from']),
    'story:toClimax': P(['why']),
    'story:ended': P(['ending'], 'ending'),
    'games:start': P(['kind'], 'game:start'),
    'games:end': P(['kind', 'result', 'reason'], 'game:end'),
    'games:quitTry': P(['kind']),
    'meta:shot': P(['n', 'step', 'mode', 'key', 'off'], 'shot'),
    'meta:shotstep': P(['n', 'step', 'key'], 'shot:step'),
    'meta:shotsnap': P(['kind'], 'shot:snap'),
    'meta:away': P(['pip', 'aftermath'], 'away'),
    'meta:returned': P(['secs', 'posted', 'backlog', 'callback', 'answered', 'stare'], 'returned'),
    'meta:twotabs': P(['role', 'peers']),
    'meta:rage': (p) => (p && (p.phase === 'start' || p.phase === 'black') ? ['rage', pick(p, ['phase', 'safe'])] : null),
    'story:kicked': P(['n', 'why'], 'kick'),
    'story:kickTier': P(['tier', 'n']),
    'story:rung': P(['n', 'ms'], 'ladder'),
    'story:insult': P(['n'], 'insult'),
    'story:memeGuess': P(['id', 'via', 'text'], 'meme'),
    'story:chuan': P(['meme', 'n'], 'chuan'),
    'story:zaima': P(['kicked', 'flood'], 'zaima'),
    'story:zaimaLevel': P(['level'], 'zaima:level'),
    'story:stare': P(['level', 'from'], 'stare'),
    'story:peak': P(['on', 'key'], 'peak'),
    'story:goneQuiet': P(['user', 'muted']),
    'story:nameAnswered': P(['n', 'via']),
    'story:qboxAnswered': P(['deleted', 'nick']),
    'story:sameName': P(['id']),
    'story:pat': P(['user', 'n']),
    'aware:did': P(['n', 'count']),
    'safety': () => ['safety', {}],
    'vod:open': (p) => ['vod:open', Object.assign(pick(p, ['id', 'fail']), p && p.vod ? pick(p.vod, ['title', 'day']) : {})],
    'vod:clipOpen': P(['id', 'from', 'plays']),
    'vod:clipEnd': P(['id', 'vod']),
    'vod:close': P(['id']),
    'gift:send': P(['name', 'type'], 'gift'),
    'gift:made': P(['type'], 'gift:made'),
    'points:redeem': P(['name', 'id', 'cost']),
    'ui:route': P(['route'], 'route'),
    'modal:open': P(['kind'], 'modal'),
    'board:open': () => ['board:open', {}],
    'player:pip': P(['on']),
    'meta:fullscreen': P(['on']),
    'regs:said': P(['name', 'piece', 'del', 'to'], 'regs:said'),     // 结局 C（ending_c.js）：常驻 agent 说的（字在 chat:arrived 里）
    'regs:armed': P(['helper'], 'regs:armed'),
    'regs:stay': P(['name'], 'regs:stay'),
    'endc:attempt': P(['verdict'], 'endc:attempt'),
    'endc:phase': P(['phase', 'helper'], 'endc:phase'),
    'xiyan:round': P(['n', 'tier', 'q', 'via'], 'xiyan'),              // 戏言成谶（xiyan.js）：梗的第几次、走了哪一档
    'xiyan:passer': P(['phase', 'name', 'judged'], 'xiyan:passer'),
    'xiyan:deep': P(['meme', 'ms'], 'xiyan:deep'),
    'story:bujing': P(['n'], 'bujing'),
  };
  const VOLUME = {
    'meta:volume': ['volume', ['value', 'was', 'muted']],
    'player:volume': ['volume:player', ['value', 'muted']],
    'vod:volume': ['volume:vod', ['id', 'value', 'muted']],
    'player:sound': ['sound', ['on', 'from']],
  };

  WW.bus.on('*', (evt, p) => {
    if (off) return;
    try {
      if (evt === 'ui:clearData') { add('reset', {}); stop(); return; }
      const v = VOLUME[evt];
      if (v) { coalesce(v[0], pick(p, v[1])); return; }
      const f = MAP[evt];
      if (!f) return;
      const r = f(p, evt);
      if (r) add(r[0], r[1]);
    } catch (e) { /* ignore */ }
  });

  // 切走 / 回来（自己量，不靠别的模块）
  let hiddenAt = doc.hidden ? Date.now() : 0;
  doc.addEventListener('visibilitychange', () => {
    try {
      if (doc.hidden) { hiddenAt = Date.now(); add('tab', { hidden: true }); flush(true); }
      else { add('tab', { hidden: false, awayMs: hiddenAt ? Date.now() - hiddenAt : 0 }); hiddenAt = 0; }
    } catch (e) { /* ignore */ }
  });

  // ---------------------------------------------------------------- 发出去
  function stop() { off = true; q = []; if (timer) { clearInterval(timer); timer = null; } }
  function body(batch) { return JSON.stringify({ pid: pid(), sid, now: Date.now(), dev: device(), ev: batch }); }
  function takeBatch() {
    const out = [];
    let size = 200;
    while (q.length && out.length < 150) {
      const n = JSON.stringify(q[0]).length + 1;
      if (out.length && size + n > MAX_BODY) break;
      if (n > MAX_BODY) { q.shift(); continue; }
      out.push(q.shift()); size += n;
    }
    return out;
  }
  function flush(beacon) {
    if (off || resetting() || !q.length) return;
    if (!sid || !pid()) { getSid(); return; }
    try {
      for (let guard = 0; q.length && guard < 6; guard++) {
        const b = body(takeBatch());
        if (beacon && root.navigator && root.navigator.sendBeacon) {
          try { root.navigator.sendBeacon('./api/log', new Blob([b], { type: 'application/json' })); } catch (e) { /* drop */ }
        } else {
          fetch('./api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: b, keepalive: b.length < 60000 })
            .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.why === 'forgotten') stop(); }).catch(() => { /* drop */ });
          if (!beacon) break;              // 平时一次一批，攒多了下一轮再发
        }
      }
    } catch (e) { /* drop */ }
  }
  L.flush = flush;
  let asking = null;
  function getSid() {
    if (sid || asking || !WW.api || !WW.api.session) return;
    try { asking = Promise.resolve(WW.api.session()).then((s) => { if (typeof s === 'string') sid = s; }).catch(() => {}).finally(() => { asking = null; }); } catch (e) { asking = null; }
  }
  L.sid = () => sid;

  function boot() {
    try {
      const s = st();
      add('boot', Object.assign({ route: (root.location.hash || '').slice(0, 40) }, pick(s, ['name', 'stage', 'ended', 'ending', 'kicked', 'visits'])));
    } catch (e) { /* ignore */ }
    getSid();
    timer = setInterval(() => flush(false), FLUSH_MS);
    setTimeout(() => flush(false), 2500);
  }
  root.addEventListener('pagehide', () => { try { add('leave', {}); flush(true); } catch (e) { /* ignore */ } });
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})(window);
