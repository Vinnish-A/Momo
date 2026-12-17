// 寞寞自己（WW.momo）：她此刻在做的事和她的身体。
//
// - 任务（task）：她整晚在写数学模拟卷第 3 套（共 22 题），卡在第 17 题。只在被问起时才说（act-0 设定）。
//   这是她「活人感」的主心骨，舞台、聊天、导演、后端都读这一份，不要在别处再写死「第3套 / 17题」。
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

  const task = { paper: '数学模拟卷第3套', subject: '数学', total: 22, q: 17, line: 0, strokes: 0, pageFull: false, pages: 0, note: '卡在第17题' };
  const STROKES_PER_LINE = 14;   // 舞台 pen 事件 = 笔尖落纸一次；约十几笔一行
  const body = {
    posture: 'seated',
    clip: 'write',
    clipSince: now(),
    recent: [],              // 最近 6 个片段名
    pen: 'hand',             // hand | holder | offscreen | player（滚到你屏幕上了）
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
      body.clip = 'write';
      body.clipSince = now();
      changed('clip');
    }
  }

  function bindStage(S) {
    if (!S || typeof S.on !== 'function' || S.__momoBound) return;
    S.__momoBound = true;
    S.on('clip', onClip);
    S.on('pendrop', () => { body.pen = 'offscreen'; changed('pen'); });
    S.on('page', () => { task.pages += 1; task.line = 0; task.strokes = 0; task.pageFull = false; changed('task'); });
    S.on('pen', (e) => {
      if (!e || !e.on) return;
      task.strokes += 1;
      const line = Math.floor(task.strokes / STROKES_PER_LINE);
      if (line !== task.line) { task.line = line; changed('task'); }
    });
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

  // 后端自我感知帧（字段与 Mogents ProprioceptiveFrame 一一对应；新增字段后端会照收）
  function frame() {
    const env = WW.env?.snapshot?.() || {};
    const writing = IDLE_WRITE.has(body.clip);
    // 画面上看得见的位置：舞台把她藏起来（空椅）时是 away，坐到镜头正前方（atmos 第 7 步）时是 at_lens
    const S = WW.stage;
    const posture = S?.herHidden ? 'away' : +S?.creep > 0.45 ? 'at_lens' : body.posture;
    return {
      posture,
      active_clip: body.clip || 'write',
      activity_loop_sec: Math.round((now() - body.clipSince) / 100) / 10,
      recent_idle_clips: body.recent.slice(),
      pen_in_hand: body.pen === 'hand',
      notebook_line: task.line,
      page_full: task.pageFull,
      cocoa_cold: env.cocoa === 'cold',
      interrupted_clip: body.interrupted && now() - body.interrupted.at < 20000 ? body.interrupted.clip : null,
      interrupted_at_u: null,
      tapping_linked_target: env.knock && env.knock.linked ? 'corridor_iron_door' : null,
      hand_writing_while_looking: false,
      audio_pen_desync: false,
      smile_eye_detached: false,
      twisted_perfunctory_active: !!(action && action.kind === 'twisted'),
      eye_lag_ms: 0,
      performed_actions_count: Object.assign({}, body.performed),
      // 新增：她手上的事和正在做的动作
      task_paper: task.paper,
      task_question: task.q,
      task_total: task.total,
      writing,
      pen_location: body.pen,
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
    setTask(p = {}) { Object.assign(task, p); changed('task'); },
    body: () => Object.assign({}, body, { recent: body.recent.slice(), performed: Object.assign({}, body.performed) }),
    action: () => action,
    frame,
    // 「她在干嘛」的一句话事实（给聊天兜底用；她自己说的时候不主动提题号，被问才说）
    doing: () => (action ? action.zh : IDLE_WRITE.has(body.clip) ? `在写${task.subject}第${task.paper.replace(/^.*第/, '')}，第${task.q}题` : body.clip),
  };
  if (WW.bus) bind();
})(typeof window !== 'undefined' ? window : globalThis);
