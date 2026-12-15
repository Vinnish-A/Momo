// 行动层（WW.action）：寞寞做的每一个「被要求的动作」都从这里走——公屏点的、积分兑的、后端规划出来的、剧情安排的。
//
// 三条规矩（docs/architecture-env-action-momo.md）：
// 1. 阶段跟着执行状态走，不跟计时器走：一个动作可能做半分钟、一分钟，没做完，这一拍就不算结束（settled()）。
//    这里只给「等玩家开口」设上限，从不给「动作本身」设上限。
// 2. 动作只是笔仙的表演。整局正常照做只有两次（第一幕芝士起哄、第三幕），由剧情 open() 一个窗口、给一次额度；
//    窗口里只认付了积分的点播（/80、/200 描述，见 world/command.js；积分菜单兑换；剧情自己安排的），
//    公屏随口说「跳个舞」不算（2026-12-14 定）；窗口外玩家点动作不归这里管（她当没看见）；
//    撕破脸以后（twisted 模式）点什么都换成扭曲变体。
// 3. 先找舞台片段；没有片段但 Motions 目录里有这个编号（M01–M109 等），就由 Motions 执行器真做（stage.runPlan）。
//    没有注册的动作返回错误，不占用点播窗口，也不发送成功事件。
// 事件（WW.bus）：action:start / action:end {id, zh, clip, plan, slot, hands, source, window, ms?, done?, interrupted?}
//                 action:window {id, open, allow, mode}
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const bus = () => WW.bus;
  const loc = root.location || { search: '' };
  const DEV = /[?&]dev\b/.test(loc.search);
  const PACE = DEV ? Math.max(0.05, Math.min(1, +((loc.search.match(/[?&]pace=([\d.]+)/) || [])[1] || 1))) : 1;

  const EMPTY = { requested_default_sec: 30, requested_sec: {}, story: {}, twisted: {}, twisted_order: [] };
  let table = EMPTY;
  const ready = (typeof fetch === 'function'
    ? fetch(root.document?.currentScript?.src ? new URL('../../data/action-slots.json', root.document.currentScript.src) : './data/action-slots.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : Promise.resolve(null)
  ).then((j) => { table = Object.assign({}, EMPTY, j || {}); return table; });

  const windows = new Map();     // id -> { id, allow, used, mode, openedAt, waiters: Set }
  let current = null;            // 正在执行的动作
  let settleWaiters = [];
  let twistedMode = false;       // 撕破脸以后：点什么都是扭曲变体
  let twistedIdx = 0;
  let grantUntil = 0;            // 付过积分、等后端规划的那一次点播：这段时间里后端给的动作算付过的
  const PAID_SOURCES = new Set(['story', 'perk', 'command']);
  const isPaid = (opt) => !!(opt && (opt.paid || PAID_SOURCES.has(opt.source))) || grantUntil > Date.now();
  const log = [];                // 最近 30 个动作（测试和自我感知帧读）

  const now = () => Date.now();
  const stage = () => WW.stage || null;
  const emit = (evt, p) => { try { bus()?.emit?.(evt, p); } catch (e) { /* ignore */ } };

  // ---------------------------------------------------------------- 动作解析：它是谁、舞台上有没有、占不占手
  function stageHas(clip) {
    const S = stage();
    if (!clip || !S) return false;
    try { return typeof S.has === 'function' ? !!S.has(clip) : false; } catch (e) { return false; }
  }
  function stagePlan(q) {
    const S = stage();
    try { return !!(S && typeof S.hasPlan === 'function' && S.hasPlan(q)); } catch (e) { return false; }
  }
  function stageHands(clip) {
    const S = stage();
    try {
      const a = (S?.actions?.() || []).find((x) => x.name === clip || (x.aka || []).includes(clip));
      return a ? a.hands !== 'none' : true;
    } catch (e) { return true; }
  }
  // req: 字符串（片段名或表里的 id）或 { id, code, clip, zh, sec, hands, kind }
  function resolve(req) {
    if (!req) return null;
    if (typeof req === 'string') req = { id: req };
    const id = String(req.id || req.code || req.clip || '').trim();
    const fromTable = (table.story || {})[id] || (table.twisted || {})[id] || null;
    const kind = req.kind || ((table.twisted || {})[id] ? 'twisted' : (table.story || {})[id] ? 'story' : 'requested');
    const candidates = [req.clip, fromTable && fromTable.clip, req.clip_name, req.clipName, id].filter(Boolean);
    const clip = stagePlan(id) && !stageHas(id) ? null : candidates.find((c) => stageHas(c)) || null;
    const code = String(req.code || '').toUpperCase();
    // no clip: a catalogued Motions plan (M01–M109 ...) runs it for real; only what neither has is a slot
    const plan = clip ? null : [code, id].find((q) => q && stagePlan(q)) || null;
    const planSec = Number(req.sec)
      || Number(fromTable && fromTable.sec)
      || Number((table.requested_sec || {})[code])
      || Number(table.requested_default_sec) || 30;
    const hands = req.hands != null ? !!req.hands
      : fromTable && fromTable.hands != null ? !!fromTable.hands
      : clip ? stageHands(clip) : true;
    return {
      id: id || clip || 'unknown',
      code: code || null,
      zh: req.zh || req.title || (fromTable && fromTable.zh) || id,
      clip,
      plan,
      slot: !clip && !plan,
      sec: planSec,
      hands,
      kind,
      args: req.args || null,
    };
  }

  // ---------------------------------------------------------------- 执行
  // 做一个动作，等它真的做完。同一时间只做一个：前一个没做完，新的返回 { busy: true }，不排队（她只有两只手）。
  async function perform(req, opt = {}) {
    if (table === EMPTY) await ready;
    const a = resolve(req);
    if (!a) return { done: false, error: 'empty' };
    if (a.slot) return { id:a.id, slot:true, done:false, error:'unknown action' };
    if (current) return { done: false, busy: true, id: a.id, current: current.id };
    const rec = Object.assign({}, a, {
      source: opt.source || 'story',
      window: opt.window || null,
      startedAt: now(),
      interrupted: false,
    });
    const tapping = rec.id === 'act3_tapping';
    if (!tapping) current = rec;
    rec.interrupt = () => {
      rec.interrupted = true;
      if (rec.plan) stage()?.cancelPlan?.();
      else stage()?.cancelClip?.(rec.clip);
    };
    emit('action:start', publicView(rec));
    if (typeof opt.onStart === 'function') { try { opt.onStart(publicView(rec)); } catch (e) { /* ignore */ } }
    let res = null;
    try {
      if (rec.plan) {
        const S = stage();
        res = await (S?.runPlan?.(rec.plan, Object.assign({}, opt.plan || {}))
          || Promise.resolve({ done: false, error: 'no stage' }));
      } else {
        const S = stage();
        res = await (S?.play?.(rec.clip, Object.assign({ now: true, force: true }, opt.play || {}, rec.args || {}))
          || Promise.resolve({ done: false, error: 'no stage' }));
      }
    } catch (e) {
      res = { done: false, error: String(e && e.message || e) };
    } finally {
      if (rec.interrupted && res) res = {...res,done:false,interrupted:true};
      const end = Object.assign(publicView(rec), { ms: now() - rec.startedAt, done: !!(res && res.done), interrupted: rec.interrupted || !!(res && res.done === false && !res.slot) });
      log.push(end); if (log.length > 30) log.shift();
      if (!tapping) current = null;
      const ws = tapping ? [] : settleWaiters;
      if (!tapping) settleWaiters = [];
      emit('action:end', end);
      for (const fn of ws) { try { fn(end); } catch (e) { /* ignore */ } }
    }
    return Object.assign({ id: rec.id, slot: rec.slot }, res || {});
  }

  function publicView(r) {
    return { id: r.id, code: r.code, zh: r.zh, clip: r.clip, plan: r.plan, slot: r.slot, sec: r.sec, hands: r.hands, kind: r.kind, source: r.source, window: r.window, startedAt: r.startedAt };
  }

  // 现在没在做动作就立刻好；在做就等它做完（不设上限——这正是「没做完不算结束」）
  function settled() {
    if (!current) return Promise.resolve(null);
    return new Promise((r) => settleWaiters.push(r));
  }

  // ---------------------------------------------------------------- 窗口：剧情给的那两次（以及以后要加的）
  // mode: 'normal' 正常照做 | 'hand' 第三幕：点了任何动作都算把她从敲桌上叫开（占不占手不区分）
  function open(id, o = {}) {
    const w = { id, allow: o.allow == null ? 1 : o.allow, used: 0, mode: o.mode || 'normal', openedAt: now(), waiters: new Set() };
    windows.set(id, w);
    emit('action:window', { id, open: true, allow: w.allow, mode: w.mode });
    return w;
  }
  function close(id) {
    const w = windows.get(id);
    if (!w) return;
    windows.delete(id);
    for (const fn of w.waiters) { try { fn(null); } catch (e) { /* ignore */ } }
    emit('action:window', { id, open: false, allow: w.allow, used: w.used, mode: w.mode });
  }
  function openWindow() {
    for (const w of windows.values()) if (w.used < w.allow) return w;
    return null;
  }
  // 等这个窗口里第一个动作开始（玩家开口）；ms 到了还没人点就返回 null。ms 只管「等开口」，不管动作做多久。
  function waitStart(id, ms) {
    const w = windows.get(id);
    if (!w) return Promise.resolve(null);
    if (w.started) return Promise.resolve(w.started);
    return new Promise((r) => {
      let t = null;
      const fn = (a) => { clearTimeout(t); w.waiters.delete(fn); r(a); };
      w.waiters.add(fn);
      if (ms != null) t = setTimeout(() => fn(null), Math.round(ms * PACE));
    });
  }

  // ---------------------------------------------------------------- 统一入口：有人要她做动作
  // 返回 { handled, mode, result? }。handled=false：这次不归行动层（窗口外的普通点单，她当没看见，交给聊天那边回）。
  // 不等动作做完（要等就 await settled() 或 .result）。
  function request(req, opt = {}) {
    const w = openWindow();
    // 只属于某个窗口的兜底（奶龙大笑只在第一幕起哄）：别处一律不演
    const only = onlyWindowOf(req);
    if (only && (!w || w.id !== only)) return { handled: false, mode: 'none', why: 'only_window' };
    if (current) return { handled: !!w || twistedMode, mode: 'busy' };
    if (w && !isPaid(opt)) return { handled: false, mode: 'unpaid', window: w.id };   // 窗口里没付积分：不算点播
    if (w && resolve(req)?.slot) return {handled:false,mode:'unknown'};
    if (w) {
      grantUntil = 0;
      w.used += 1;
      // 开始的那一刻通知等开口的人（第三幕：动作一开始敲桌就停）
      const onStart = (a) => {
        w.started = a;
        for (const fn of [...w.waiters]) { try { fn(a); } catch (e) { /* ignore */ } }
      };
      const p = perform(req, { source: opt.source || 'chat', window: w.id, onStart, play: opt.play });
      p.catch(() => {});
      return { handled: true, mode: w.mode, window: w.id, result: p };
    }
    if (twistedMode || opt.twisted) {
      const id = opt.twistedId || nextTwisted();
      if (!id) return { handled: false, mode: 'none' };
      const p = perform({ id, kind: 'twisted' }, { source: opt.source || 'chat' });
      return { handled: true, mode: 'twisted', twisted: id, result: p };
    }
    return { handled: false, mode: 'none' };
  }
  function onlyWindowOf(req) {
    const r = typeof req === 'string' ? { id: req } : (req || {});
    const story = table.story || {};
    for (const k of Object.keys(story)) {
      const e = story[k];
      if (!e || !e.only_window) continue;
      if ((r.code || r.id || '').toUpperCase() === 'M65' && k === 'act1_hype_fallback') return e.only_window;
      if (r.id === k || (e.clip && (r.id === e.clip || r.clip === e.clip))) return e.only_window;
    }
    return null;
  }
  function nextTwisted() {
    const order = table.twisted_order || [];
    if (!order.length) return null;
    const id = order[twistedIdx % order.length];
    twistedIdx += 1;
    return id;
  }

  // 后端（Mogents）规划出来的动作 → 统一入口
  function fromPlan(spec, opt = {}) {
    if (!spec) return { handled: false, mode: 'none' };
    const s = typeof spec === 'string' ? { id: spec } : spec;
    return request({
      id: s.clip_name || s.clipName || s.id || s.code,
      code: s.code,
      clip: s.clip_name || s.clipName || (WW.action._stageMap || {})[String(s.code || '').toUpperCase()] || null,
      zh: s.title || s.zh,
      args: s.args || null,
    }, Object.assign({ source: 'mogents' }, opt));
  }

  // The corridor and room 314 have independent bodies and advance only on simulation frames.
  const tracks = new Map();
  function endTrack(actor, done = true) {
    const rec = tracks.get(actor);
    if (!rec) return;
    tracks.delete(actor);
    const end = { ...rec, ms: now()-rec.startedAt, done, interrupted: !done };
    emit('action:end', end);
    return end;
  }
  function frame(actor, id, draw) {
    if (tracks.get(actor)?.id !== id) {
      endTrack(actor);
      const rec = { id, actor, slot:false, startedAt:now(), source:'tongzilou' };
      tracks.set(actor, rec);
      emit('action:start', rec);
    }
    try { return draw(); }
    catch (e) { endTrack(actor, false); throw e; }
  }

  WW.action = {
    frame, endTrack,
    ready,
    resolve,
    perform,
    request,
    fromPlan,
    settled,
    open,
    close,
    waitStart,
    window: (id) => (id ? windows.get(id) || null : openWindow()),
    current: () => (current ? publicView(current) : null),
    busy: () => !!current,
    interrupt: () => { if (current) current.interrupt(); },
    setTwisted: (on) => { twistedMode = !!on; },
    grant: (ms) => { grantUntil = ms > 0 ? Date.now() + ms : 0; },
    twisted: () => twistedMode,
    log: () => log.slice(),
    table: () => table,
    _stageMap: {},
  };
})(typeof window !== 'undefined' ? window : globalThis);
