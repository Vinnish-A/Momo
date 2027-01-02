// 行动层（WW.action）：寞寞做的每一个「被要求的动作」都从这里走——公屏点的、积分兑的、后端规划出来的、剧情安排的。
//
// 三条规矩（docs/architecture-env-action-momo.md）：
// 1. 阶段跟着执行状态走，不跟计时器走：一个动作可能做半分钟、一分钟，没做完，这一拍就不算结束（settled()）。
//    这里只给「等玩家开口」设上限，从不给「动作本身」设上限。
// 2. 动作只是笔仙的表演。她本人忠实照做的只有第一幕芝士起哄（剧情 open() 一个窗口、给一次额度）和第三幕提前劝住芝士后的那次休息；
//    她出门那次休息，椅子上是分身，点播不进这一层（director.js 的 D.orderAbsent）。
//    窗口里只认付了积分的点播（/80、/200 描述，见 world/command.js；积分菜单兑换；剧情自己安排的），
//    公屏随口说「跳个舞」不算（2026-12-14 定）；窗口外点播仍按动作本身找片段；
//    第四幕保留动作，换表演方式。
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

  const EMPTY = { requested_default_sec: 30, requested_sec: {}, story: {}, twisted: {} };
  let table = EMPTY;
  const ready = (typeof fetch === 'function'
    ? fetch(root.document?.currentScript?.src ? new URL('../../data/action-slots.json', root.document.currentScript.src) : './data/action-slots.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : Promise.resolve(null)
  ).then((j) => { table = Object.assign({}, EMPTY, j || {}); return table; });

  const windows = new Map();     // id -> { id, allow, used, mode, openedAt, waiters: Set }
  let current = null;            // 正在执行的动作
  const settleWaiters = [];
  let twistedMode = false;
  const PAID_SOURCES = new Set(['story', 'perk', 'command']);
  const isPaid = (opt) => !!(opt && (opt.paid || PAID_SOURCES.has(opt.source)));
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
  // 同一条有窗口限制的计划，点名、兜底和重播可能分别传入动作名、编号或剧情别名。
  function storyAction(r, id) {
    const story = table.story || {};
    if (story[id]) return story[id];
    return Object.values(story).find(e => e.plan && (
      e.plan === (r.code || id).toUpperCase() || e.skill === id ||
      e.skill === r.clip || id === e.plan.toLowerCase() + '_' + e.skill
    ));
  }
  // req: 字符串（片段名或表里的 id）或 { id, code, clip, zh, sec, hands, kind }
  function resolve(req) {
    if (!req) return null;
    if (typeof req === 'string') req = { id: req };
    const id = String(req.id || req.code || req.clip || '').trim();
    const fromTable = storyAction(req, id) || (table.twisted || {})[id] || null;
    const kind = req.kind || ((table.twisted || {})[id] ? 'twisted' : (table.story || {})[id] ? 'story' : 'requested');
    const candidates = [req.clip, fromTable && fromTable.clip, req.clip_name, req.clipName, id].filter(Boolean);
    const code = String(req.code || fromTable?.plan || '').toUpperCase();
    // 兜底和点名大笑都走站立计划。聊天用的同名短片段不能抢走离座和回座。
    const full = fromTable?.plan;
    const clip = full || (stagePlan(id) && !stageHas(id)) ? null : candidates.find(c => stageHas(c)) || null;
    const plan = req.combination ? id : clip ? null : [full, code, id].find(q => q && stagePlan(q)) || null;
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
    current = rec;
    rec.interrupt = () => {
      rec.interrupted = true;
      if (rec.plan) stage()?.cancelPlan?.();
      else stage()?.cancelClip?.(rec.clip);
    };
    const S = stage();
    const order = opt.paid || rec.window;
    const stayBack = rec.window === 'act1_hype' || opt.stayBack;
    const stare = opt.cold && !['perk_turn','perk_cold_look','read_monitor'].includes(a.id);
    if (order) S?.shot?.('stream');
    if (stare) S.gaze?.('camera',{hold:-1,blink:false,follow:.32});
    emit('action:start', publicView(rec));
    if (typeof opt.onStart === 'function') { try { opt.onStart(publicView(rec)); } catch (e) { /* ignore */ } }
    let res = null;
    try {
      const rise = order && S?.riseForOrder?.();
      if (rise) {
        await rise;
        if (rec.interrupted) return { id: rec.id, done: false, interrupted: true };
      }
      if (rec.plan) {
        const query = req.combination ? {id:a.id,zh:a.zh,leaveChair:req.combination.leave_chair} : rec.plan;
        res = await (S?.runPlan?.(query, {...opt.plan,combination:req.combination,stayBack})
          || Promise.resolve({ done: false, error: 'no stage' }));
      } else {
        res = await (S?.play?.(rec.clip, Object.assign({ now: true, force: true, stayBack }, opt.play || {}, rec.args || {}))
          || Promise.resolve({ done: false, error: 'no stage' }));
      }
    } catch (e) {
      res = { done: false, error: String(e && e.message || e) };
    } finally {
      if (stare) S.gaze?.(null);
      if (order && res?.done && !stayBack) S.resumeWriting?.();
      if (rec.interrupted && res) res = {...res,done:false,interrupted:true};
      const end = Object.assign(publicView(rec), { ms: now() - rec.startedAt, done: !!(res && res.done), interrupted: rec.interrupted || !!(res && res.done === false && !res.slot) });
      log.push(end); if (log.length > 30) log.shift();
      current = null;
      emit('action:end', end);
      wake(end);
    }
    return Object.assign({ id: rec.id, slot: rec.slot }, res || {});
  }

  function publicView(r) {
    return { id: r.id, code: r.code, zh: r.zh, clip: r.clip, plan: r.plan, slot: r.slot, sec: r.sec, hands: r.hands, kind: r.kind, source: r.source, window: r.window, startedAt: r.startedAt };
  }

  // 一次只叫醒一个。它接着做了下一个动作，后面的就继续等，不会两个同时醒来、后一个被拒
  async function wake(end) {
    while (!current && settleWaiters.length) {
      settleWaiters.shift()(end);
      await new Promise((r) => setTimeout(r));
    }
  }

  // 现在没在做动作就立刻好；在做就等它做完（不设上限——这正是「没做完不算结束」）
  function settled() {
    if (!current) return Promise.resolve(null);
    return new Promise((r) => settleWaiters.push(r));
  }

  // ---------------------------------------------------------------- 窗口：剧情给的那一次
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
    if (!w && windows.size) return {handled:false,mode:'used'};
    if (w && !isPaid(opt)) return { handled: false, mode: 'unpaid', window: w.id };   // 窗口里没付积分：不算点播
    if (w && resolve(req)?.slot) return {handled:false,mode:'unknown'};
    if (w) {
      w.used += 1;
      // 开始的那一刻通知等开口的人
      const onStart = (a) => {
        w.started = a;
        for (const fn of [...w.waiters]) { try { fn(a); } catch (e) { /* ignore */ } }
      };
      const p = perform(req, { source: opt.source || 'chat', window: w.id, onStart, play: opt.play });
      p.catch(() => {});
      return { handled: true, mode: w.mode, window: w.id, result: p };
    }
    if (!isPaid(opt)) return { handled:false, mode:'none' };
    // E18 keeps the requested movement. Only the performance changes after the reveal.
    const a = resolve(req);
    if (a.slot) return { handled:false, mode:'unknown' };
    const altered = twistedMode && a.kind !== 'twisted';
    const id = altered && a.id === 'perk_look' ? 'perk_cold_look' : a.id;
    const result = perform(id === a.id ? req : id, {
      source:opt.source, play:opt.play, paid:true, cold:altered,
      plan:{variant:altered ? 'anomaly' : 'normal'},
    });
    return { handled:true, mode:altered || a.kind === 'twisted' ? 'twisted' : 'normal', result };
  }
  function onlyWindowOf(req) {
    const r = typeof req === 'string' ? { id: req } : (req || {});
    const e = storyAction(r, r.id || r.code || r.clip || '');
    if (e?.only_window) return e.only_window;
    return null;
  }
  // 后端（Mogents）规划出来的动作 → 统一入口
  function planRequest(spec) {
    const s = typeof spec === 'string' ? { id: spec } : spec;
    return {
      id: s.clip_name || s.clipName || s.id || s.code,
      code: s.code,
      combination: s.breakdowns ? s : null,
      clip: s.clip_name || s.clipName || null,
      zh: s.title || s.zh,
      args: s.args || null,
    };
  }
  function fromPlan(spec, opt = {}) {
    if (!spec) return { handled: false, mode: 'none' };
    return request(planRequest(spec), Object.assign({ source: 'mogents' }, opt));
  }

  // Independent actors (corridor, room 314, VOD) advance only on simulation frames.
  const tracks = new Map();
  function endTrack(actor, done = true) {
    const rec = tracks.get(actor);
    if (!rec) return;
    tracks.delete(actor);
    const end = { ...rec, ms: now()-rec.startedAt, done, interrupted: !done };
    emit('action:end', end);
    return end;
  }
  function frame(actor, id, draw, source = 'tongzilou') {
    if (tracks.get(actor)?.id !== id) {
      endTrack(actor);
      const rec = { id, actor, slot:false, startedAt:now(), source };
      tracks.set(actor, rec);
      emit('action:start', rec);
    }
    try { return draw(); }
    catch (e) { endTrack(actor, false); throw e; }
  }

  // 回放用自己的舞台和时钟，不占用正在直播的点播窗口。
  function replay(stage, cue, t, held, seeking) {
    if (cue && !stage.has(cue.pose)) throw Error('回放动作不存在 '+cue.pose);
    stage.replayRest(cue, t, held, seeking);
  }

  WW.action = {
    replay,
    frame, endTrack,
    ready,
    resolve,
    perform,
    request,
    fromPlan, planRequest,
    settled,
    open,
    close,
    waitStart,
    window: (id) => (id ? windows.get(id) || null : openWindow()),
    current: () => (current ? publicView(current) : null),
    busy: () => !!current,
    interrupt: () => { if (current) current.interrupt(); },
    setTwisted: (on) => { twistedMode = !!on; },
    twisted: () => twistedMode,
    log: () => log.slice(),
    table: () => table,
  };
})(typeof window !== 'undefined' ? window : globalThis);
