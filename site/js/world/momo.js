// 寞寞自己（WW.momo）：她此刻在做的事和她的身体。
//
// - 任务（task）：她在刷一本数学模拟卷，玩家进来时正写到第 3 套第 17 题，一套 22 题，写完一套接着写下一套（act-0 设定）。
//   题目和解在 world/paper.js。进度只跟着她的笔走：舞台每写满一行报一次 line，休息、空椅、演出时笔不动，进度也不动。
//   本子、聊天、后端都读这一份；进度存在导演的 st.work 里，刷新和读档接着写。只在被问起时才说。
// - 身体（body）：当前在播的片段、最近几个片段、笔在哪、手被什么占着、刚被打断的是哪个动作。
//   来源是舞台事件（WW.stage.on('clip' | 'pen' | 'pendrop' | 'page' …)）和行动层（action:start / action:end）。
// - frame()：上传给后端的自我感知帧（Mogents ProprioceptiveFrame），由这里统一生成。
//
// 不做动作、不演，只记录和回答「她现在怎样」。变化时发 momo:change {key}。
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const now = () => Date.now();
  const IDLE_WRITE = new Set(['write', 'write_think', 'write_fast', 'write_loop', 'idle_write']);

  // row：她正写的是第几行（WW.paper.row）；from：这一页从哪一行开始；line：这一行在纸上的第几格
  const task = { subject: '数学', total: WW.paper.TOTAL, set: 3, q: 17, row: WW.paper.START, from: 0, line: 0, pageFull: false, pages: 0 };
  const body = {
    posture: 'seated',
    clip: null,
    clipSince: now(),
    recent: [],              // 最近 6 个片段名
    pen: 'hand',             // hand | desk | holder | offscreen | player（滚到你屏幕上了）
    handsBusy: null,         // 正在占着她手的动作 id（行动层）
    interrupted: null,       // { clip, at, by }
    performed: {},           // 片段/动作 id → 做过几次
  };
  let action = null;         // 行动层正在执行的动作（publicView）

  const changed = (key) => { try { WW.bus?.emit?.('momo:change', { key }); } catch (e) { /* ignore */ } };

  function onClip({ name, on } = {}) {
    if (!name) return;
    if (on) {
      if (body.clip && body.clip !== name && !IDLE_WRITE.has(body.clip) && now() - body.clipSince < 1200) {
        // 上一个片段刚开头就被换掉：记成被打断（后端据此让她「回头接着刚才那下」）
        body.interrupted = { clip: body.clip, at: now(), by: name };
      }
      body.clip = name;
      body.clipSince = now();
      if (name === 'pen_put' || name === 'hands_to_keyboard') body.pen = 'holder';
      else if (name === 'pen_take' || name === 'hands_to_pen' || IDLE_WRITE.has(name)) { if (body.pen === 'holder') body.pen = 'hand'; }
      body.recent.push(name); if (body.recent.length > 6) body.recent.shift();
      body.performed[name] = (body.performed[name] || 0) + 1;
      changed('clip');
    } else if (body.clip === name) {
      body.clip = null;
      body.clipSince = now();
      changed('clip');
    }
  }

  function bindStage(S) {
    if (!S || typeof S.on !== 'function' || S.__momoBound) return;
    S.__momoBound = true;
    S.on('clip', onClip);
    S.on('pendrop', () => {
      body.pen = S.performer.layers.body?.name === 'act3_unheld' ? 'desk' : 'offscreen';
      changed('pen');
    });
    S.on('page', () => { task.pages += 1; task.line = 0; task.pageFull = false; task.from = task.row; changed('task'); });
    S.homework?.(textAt);
    S.on('line', ({ line, full }) => { if (!S.herHidden) { task.line = line; task.pageFull = full; goto(task.row + 1); } });
  }
  function goto(row) {
    const r = WW.paper.row(row);
    task.row = row; task.set = r.set; task.q = r.q;
    changed('task');
  }
  // 纸上第 line 格写的是什么；at 是她正写的那一格。这一页开头以前是空的
  function textAt(line, at) {
    const i = task.row + line - at;
    return i < task.from ? '' : WW.paper.row(i)?.text || '';
  }

  function bind() {
    const B = WW.bus;
    if (!B || bind.done) return;
    bind.done = true;
    B.on('action:start', (a) => {
      action = a;
      if (a && a.hands) body.handsBusy = a.id;
      if (a && body.clip && !IDLE_WRITE.has(body.clip)) body.interrupted = { clip: body.clip, at: now(), by: a.id };
      changed('action');
    });
    B.on('action:end', (a) => {
      if (a && body.handsBusy === a.id) body.handsBusy = null;
      if (a?.done) body.performed[a.id] = (body.performed[a.id] || 0) + 1;
      if (action?.id === a?.id) action = null;
      changed('action');
    });
    B.on('stage:hero_pen_offscreen', () => { body.pen = 'player'; changed('pen'); });
    B.on('story:beat5_completed', () => { body.pen = 'hand'; changed('pen'); });
  }

  // 读正在执行的身体层。头部短动作、排队中的点播和纸上的题号都不能说明她在写。
  function activity() {
    const s = WW.stage, p = s?.performer;
    if (!p) return null;
    if (s.herHidden) return 'away';
    const clip = p.layers.body, name = clip?.name || '';
    if (s.buffering || p.bodyFrozen || s.rig.frozen) return 'still';
    if (p.typer.on || name === 'type_loop') return 'typing';
    if (name === 'act1_rest_phone' || name.startsWith('rest_')) {
      if (clip.params.leaving) return 'rising';
      if (name === 'rest_lean_back') return 'reclining';
      const lying = s.rig.s.lean.x.x + s.rig.s.hinge.x > .6;
      if (s.rig.phoneState === 'held') return lying ? 'desk_phone' : 'phone';
      if (!lying) return 'rest';
      return name === 'rest_cup_close' ? 'desk_cup' : name === 'rest_pen_flick' ? 'desk_pen' : 'desk';
    }
    if (s.rig.phoneState === 'held') return 'phone';
    if (s.writeActive) return 'writing';
    if (s.rig.mugOnDesk === false) return 'cup';
    if (name === 'finger_heart') return 'heart';
    if (name === 'page_turn') return 'page';
    if (name === 'read_monitor') return 'monitor';
    if (name === 'self_stretch') return 'stretch';
    if (action?.slot) return 'performing';
    return p.mode === 'break' ? 'rest' : 'pause';
  }

  // 后端自我感知帧（字段与 Mogents ProprioceptiveFrame 一一对应；新增字段后端会照收）
  function frame() {
    const env = WW.env?.snapshot?.() || {};
    const doing = activity(), writing = doing === 'writing';
    // 画面上看得见的位置：舞台把她藏起来（空椅）时是 away，坐到镜头正前方（atmos 第 7 步）时是 at_lens
    const S = WW.stage;
    const held = !!S?.performer?.penInHand;
    const posture = S?.herHidden ? 'away' : +S?.creep > 0.45 ? 'at_lens' : body.posture;
    return {
      posture,
      activity: doing,
      active_clip: S?.performer?.layers.body?.name || null,
      activity_loop_sec: Math.round((now() - body.clipSince) / 100) / 10,
      recent_idle_clips: body.recent.slice(),
      pen_in_hand: held,
      notebook_line: task.line,
      page_full: task.pageFull,
      cocoa_cold: env.cocoa === 'cold',
      interrupted_clip: body.interrupted && now() - body.interrupted.at < 20000 ? body.interrupted.clip : null,
      interrupted_at_u: null,
      hand_writing_while_looking: false,
      audio_pen_desync: false,
      smile_eye_detached: false,
      twisted_perfunctory_active: !!(action && action.kind === 'twisted'),
      eye_lag_ms: 0,
      performed_actions_count: Object.assign({}, body.performed),
      // 新增：她手上的事和正在做的动作
      task_set: task.set,
      task_question: task.q,
      task_total: task.total,
      writing,
      pen_location: held ? 'hand' : body.pen === 'hand' ? 'desk' : body.pen,
      hands_busy: body.handsBusy,
      action_in_flight: action ? action.zh : null,
      action_is_slot: !!(action && action.slot),
      scene: env.scene || 'stream_room',
      lamp: env.lamp || 'on',
    };
  }

  WW.momo = {
    bind,
    bindStage,
    task: () => Object.assign({}, task),
    textAt,
    work: () => ({ row: task.row, from: task.from }),
    resume(w) { task.from = w.from; goto(w.row); },
    body: () => Object.assign({}, body, { recent: body.recent.slice(), performed: Object.assign({}, body.performed) }),
    action: () => action,
    frame, activity,

  };
  if (WW.bus) bind();
})(typeof window !== 'undefined' ? window : globalThis);
