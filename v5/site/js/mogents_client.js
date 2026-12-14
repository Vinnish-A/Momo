// Mogents 客户端、60Hz 本体感知帧采集与 16 项一语成谶具身/网页执行器桥接模块 (v5/site/js/mogents_client.js)
// 连接后端 /api/mogents/*、直播舞台 WW.stage（及 Motions 3D 控制器 window.motionLab）、
// 提问箱铅笔圈字 WW.qbox、阴气异变 WW.yinqi、弹幕输入框共执一笔灰字与五层会话记忆。
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const timers = new Set();
  const history = [];

  // Cross-screen sensorimotor draft & focus trackers
  const sensorState = {
    draftBackspaces: 0,
    deletedDraftSnippet: '',
    lastDraftValue: '',
    tabAwayCount: 0,
    cursorFocus: 'none',
    composerAdoptedThisTurn: false,
    suppressedIdleGroups: new Set(),
  };

  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) sensorState.tabAwayCount += 1;
    });
    doc.addEventListener('keydown', (ev) => {
      const input = findChatInput();
      if (!input || ev.target !== input) return;
      if (ev.key === 'Backspace') {
        sensorState.draftBackspaces += 1;
        if (sensorState.lastDraftValue && sensorState.lastDraftValue.length >= 3) {
          sensorState.deletedDraftSnippet = sensorState.lastDraftValue.slice(0, 18);
        }
      }
      sensorState.lastDraftValue = String(input.value || '');
    }, true);
  }

  const SOUND_MAP = {
    bulb_click_low: 'lamp_hum',
    hum_elec: 'lamp_hum',
    cloth_rub: 'cloth_drop',
    wood_creak: 'creak_real_1',
    cd_tick: 'cd_tick',
    yq_hiss: 'yq_hiss',
    yq_rustle: 'yq_rustle',
    pen_tap: 'pen_tap_1',
    glitch_short: 'glitch_stut_1',
    pencil_glide: 'pencil_glide_1',
    knock_ear_right: 'knock_hit_1',
    eraser_wipe: 'erase_1',
  };

  function schedule(ms, fn) {
    const id = setTimeout(() => {
      timers.delete(id);
      try { fn(); } catch (e) { console.warn('[mogents]', e); }
    }, Math.max(0, ms));
    timers.add(id);
    return id;
  }

  function clearScheduled() {
    for (const id of timers) clearTimeout(id);
    timers.clear();
  }

  async function resolveSid() {
    if (WW.api && typeof WW.api.session === 'function') {
      const s = await WW.api.session();
      if (s) return s;
    }
    return '';
  }

  async function postMogents(endpoint, body, timeoutMs = 8500) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    try {
      const r = await fetch('./api/mogents/' + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: ctl ? ctl.signal : undefined,
      });
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function collectProprioceptiveFrame(overrides = {}) {
    const labProp =
      root.motionLab && typeof root.motionLab.mogentsProprioception === 'function'
        ? root.motionLab.mogentsProprioception() || {}
        : {};
    const st = WW.director?.st || {};
    const live = typeof WW.director?.liveState === 'function' ? WW.director.liveState() || {} : {};
    const cocoaCold = Boolean(
      labProp.cocoa_cold ||
      live.cocoa === 'cold' ||
      (st.stage && Number(st.stage) >= 2) ||
      sensorState.suppressedIdleGroups.has('drink'),
    );
    const mergedSuppressed = Array.from(
      new Set([...(labProp.suppressed_idle_groups || []), ...sensorState.suppressedIdleGroups]),
    );

    const frame = Object.assign(
      {
        posture: labProp.posture || 'seated',
        active_clip: labProp.active_clip || 'write',
        activity_loop_sec: Number(labProp.activity_loop_sec || 0),
        recent_idle_clips: Array.isArray(labProp.recent_idle_clips) ? labProp.recent_idle_clips : [],
        pen_in_hand: labProp.pen_in_hand !== false,
        notebook_line: Number(labProp.notebook_line || 0),
        page_full: Boolean(labProp.page_full),
        cocoa_cold: cocoaCold,
        interrupted_clip: labProp.interrupted_clip || null,
        interrupted_at_u: typeof labProp.interrupted_at_u === 'number' ? labProp.interrupted_at_u : null,
        tapping_linked_target: labProp.tapping_linked_target || null,
        hand_writing_while_looking: Boolean(labProp.hand_writing_while_looking),
        audio_pen_desync: Boolean(labProp.audio_pen_desync),
        smile_eye_detached: Boolean(labProp.smile_eye_detached),
        twisted_perfunctory_active: Boolean(labProp.twisted_perfunctory_active),
        eye_lag_ms: Number(labProp.eye_lag_ms || 0),
        suppressed_idle_groups: mergedSuppressed,
        performed_actions_count: labProp.performed_actions_count || {},
        perceived_by_others: {},
        cursor_focus: sensorState.cursorFocus || 'none',
        panel_occluding_face: Boolean(live.occluded),
        deleted_draft_snippet: sensorState.deletedDraftSnippet || String(WW.qbox?.deleted || '').slice(0, 18),
        draft_backspace_count: sensorState.draftBackspaces || 0,
        composer_adopted_this_turn: Boolean(sensorState.composerAdoptedThisTurn),
        tab_away_count: sensorState.tabAwayCount || 0,
      },
      overrides || {},
    );

    // Reset per-turn draft counters once sampled
    sensorState.draftBackspaces = 0;
    sensorState.deletedDraftSnippet = '';
    sensorState.composerAdoptedThisTurn = false;
    return frame;
  }

  function playMappedSound(soundId) {
    if (!soundId || soundId === 'none') return;
    const mapped = SOUND_MAP[soundId] || soundId;
    try { WW.audio?.sfx?.(mapped); } catch (_) { /* ignore */ }
  }

  function buildOmenMonitorCanvas(text) {
    if (!doc) return null;
    const cv = doc.createElement('canvas');
    cv.width = 512;
    cv.height = 320;
    const c = cv.getContext('2d');
    c.fillStyle = '#0d1119';
    c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#251418';
    c.fillRect(0, 0, cv.width, 28);
    c.fillStyle = '#e05652';
    c.font = '700 13px monospace';
    c.fillText('SYNC ECHO · #17', 18, 19);
    const line = String(text || '我知道你在复制什么').slice(0, 32);
    c.fillStyle = '#f2dede';
    c.font = '700 22px sans-serif';
    c.fillText(line.slice(0, 16), 28, 118);
    if (line.length > 16) c.fillText(line.slice(16, 32), 28, 154);
    return cv;
  }

  function findChatInput() {
    if (!doc) return null;
    return doc.querySelector('#chat textarea, #chat input[type="text"], #chat input:not([type])');
  }

  function applyGhostHint(hintText) {
    if (!hintText || !doc) return false;
    const input = findChatInput();
    if (!input) return false;
    const prev = input.getAttribute('placeholder') || '';
    input.setAttribute('data-mogents-prev-ph', prev);
    input.setAttribute('placeholder', String(hintText));
    WW.bus?.emit?.('mogents:ghost_hint', { text: String(hintText) });
    return true;
  }

  function flashTopbarJossPaper() {
    if (!doc) return;
    if (WW.yinqi?.dev?.coin) {
      try { WW.yinqi.dev.coin(); return; } catch (_) { /* fallback */ }
    }
    const host = doc.querySelector('#topbar .topbar-in') || doc.body;
    const badge = doc.createElement('span');
    badge.className = 'mogents-joss-flash';
    badge.textContent = '冥币 · 伍拾';
    Object.assign(badge.style, {
      position: 'fixed',
      right: '22px',
      top: '14px',
      padding: '3px 9px',
      background: '#161412',
      color: '#d8cfb8',
      border: '1px solid #6e6656',
      fontSize: '12px',
      letterSpacing: '1px',
      zIndex: '9999',
      pointerEvents: 'none',
    });
    host.appendChild(badge);
    schedule(680, () => badge.remove());
  }

  function flashMemorialBoard() {
    if (!doc) return;
    if (WW.yinqi?.dev?.tablet) {
      try { WW.yinqi.dev.tablet(); return; } catch (_) { /* fallback */ }
    }
    const list = doc.getElementById('member-list');
    if (!list) return;
    const prevFilter = list.style.filter;
    const prevOutline = list.style.outline;
    list.style.filter = 'grayscale(1) contrast(1.45) invert(0.92)';
    list.style.outline = '2px solid #111';
    schedule(760, () => {
      list.style.filter = prevFilter;
      list.style.outline = prevOutline;
    });
  }

  function runChatParrotAndRetract(text) {
    const line = String(text || '666').slice(0, 20);
    const regulars = ['芝士焗饭', '小满', '夜航'];
    const inserted = [];
    if (doc) {
      const feed = doc.querySelector('#chat .chat-list, #chat .msgs, #chat');
      if (feed) {
        for (const name of regulars) {
          const row = doc.createElement('div');
          row.className = 'mogents-sync-parrot';
          row.textContent = `${name}：${line}`;
          Object.assign(row.style, { opacity: '0.86', fontSize: '12.5px', padding: '2px 8px' });
          feed.appendChild(row);
          inserted.push(row);
        }
      }
    }
    WW.bus?.emit?.('mogents:sync_parrot', { regulars, text: line, phase: 'emit' });
    schedule(1350, () => {
      playMappedSound('eraser_wipe');
      for (const el of inserted) el.remove();
      WW.bus?.emit?.('mogents:sync_parrot', { regulars, text: line, phase: 'retract' });
    });
  }

  function triggerEffector(effectorId, opts = {}) {
    const rec = {
      effectorId,
      at: Date.now(),
      soundId: opts.sound_id || opts.soundId || 'none',
    };
    history.push(rec);
    if (history.length > 40) history.shift();

    playMappedSound(rec.soundId);

    if (root.motionLab && typeof root.motionLab.triggerMogentsEffector === 'function') {
      try { root.motionLab.triggerMogentsEffector(effectorId, opts); } catch (_) { /* continue to WW.stage */ }
    }

    const S = WW.stage;
    switch (effectorId) {
      case 'lamp_cold_out': {
        S?.lights?.('out', 850);
        S?.coldLight?.(true);
        schedule(8500, () => { S?.coldLight?.(false); S?.lights?.('normal', 1100); });
        break;
      }
      case 'lamp_tungsten_red': {
        S?.lights?.('dim', 650);
        const host = doc?.getElementById('stage-host');
        if (host) {
          const prev = host.style.filter;
          host.style.filter = 'sepia(0.38) hue-rotate(-36deg) saturate(1.55)';
          schedule(7200, () => { host.style.filter = prev; S?.lights?.('normal', 900); });
        }
        break;
      }
      case 'curtain_cloth_press': {
        S?.figures?.(1);
        schedule(6500, () => S?.figures?.(0));
        break;
      }
      case 'curtain_peek_hand': {
        S?.edgeFingers?.({ ms: 2600 });
        break;
      }
      case 'monitor_flash_text': {
        const cv = buildOmenMonitorCanvas(opts.text || '');
        if (cv && S?.monitorScreen) {
          S.monitorScreen(cv);
          schedule(3600, () => S.monitorScreen(null));
        }
        break;
      }
      case 'mic_ghost_meter': {
        const playerEl = doc?.getElementById('player');
        if (playerEl) {
          playerEl.classList.add('mogents-mic-ghost');
          schedule(4600, () => playerEl.classList.remove('mogents-mic-ghost'));
        }
        break;
      }
      case 'cocoa_steam_stop': {
        S?.steam?.(false);
        schedule(10000, () => S?.steam?.(true));
        break;
      }
      case 'momo_smile_eye_desync': {
        S?.realEyes?.(true, { blood: 1 });
        schedule(4400, () => S?.realEyes?.(false));
        break;
      }
      case 'momo_pen_hard_freeze': {
        S?.penRest?.(true, { look: 'camera' });
        schedule(4000, () => S?.penRest?.(false));
        break;
      }
      case 'momo_face_scan_tear': {
        S?.glitch?.('tear', 420, { sound: false });
        break;
      }
      case 'qbox_pencil_inscribe': {
        const word = String(opts.text || '').slice(0, 14);
        if (WW.qbox && typeof WW.qbox.inscribe === 'function' && word) {
          try { WW.qbox.inscribe(word); } catch (_) { S?.writeText?.(word); }
        } else if (word) {
          S?.writeText?.(word);
        }
        break;
      }
      case 'ui_coin_josspaper': {
        flashTopbarJossPaper();
        break;
      }
      case 'ui_board_memorial': {
        flashMemorialBoard();
        break;
      }
      case 'audio_delayed_knock': {
        try { WW.audio?.sfx?.('knock_hit_2'); } catch (_) { /* ignore */ }
        break;
      }
      case 'chat_sync_parrot_retract': {
        runChatParrotAndRetract(opts.text || '');
        break;
      }
      case 'input_ghost_echo': {
        applyGhostHint(opts.ghostHint || opts.text || '我知道你什么意思');
        break;
      }
      default:
        break;
    }

    WW.bus?.emit?.('mogents:effector', rec);
    return rec;
  }

  function applyOutcome(res, contextText = '') {
    if (!res || !res.ok) return res;

    const v2 = res.motions_v2_plan || null;
    if (v2 && Array.isArray(v2.exclude_idle_groups)) {
      for (const g of v2.exclude_idle_groups) {
        sensorState.suppressedIdleGroups.add(g);
        try { WW.stage?.exclude?.(g, true); } catch (_) { /* optional stage hook */ }
      }
    }

    const reqAct = v2 && v2.requested_action ? v2.requested_action : null;
    const decompAct = v2 && v2.decomposed_action ? v2.decomposed_action : null;
    if (reqAct) {
      WW.bus?.emit?.('mogents:requested_action', reqAct);
    }
    if (decompAct) {
      WW.bus?.emit?.('mogents:decomposed_action', decompAct);
    }

    if (root.motionLab && typeof root.motionLab.applyMogentsTurn === 'function' && v2) {
      try {
        root.motionLab.applyMogentsTurn(
          { motions_v2_plan: v2, scheduled_effectors: [] },
          { autoPlay: true, contextText },
        );
      } catch (_) { /* fallback to WW.stage */ }
    } else if (WW.stage && (res.beat || v2)) {
      const learnSpec = decompAct || reqAct;
      const shouldLearn = learnSpec && learnSpec.learn_first && !(v2 && v2.skip_monitor_learn);
      if (shouldLearn && WW.stage.monitorScreen) {
        const stepsTxt = Array.isArray(learnSpec.breakdown_steps) ? learnSpec.breakdown_steps.slice(0, 2).join(' ') : '';
        const cv = buildOmenMonitorCanvas('中割分解 · ' + (stepsTxt || learnSpec.code || learnSpec.title || ''));
        if (cv) {
          WW.stage.monitorScreen(cv);
          schedule(2400, () => WW.stage.monitorScreen(null));
        }
      }
      const b = res.beat;
      if (b && b.uncanny === 'pen_stop') {
        WW.stage.penRest?.(true, { look: 'camera' });
        schedule(1800, () => WW.stage.penRest?.(false));
      } else if (b && b.uncanny === 'stare') {
        WW.stage.realEye?.(650);
      }
    }

    const ghosts = res.ghost_suggestions || (res.ghost_pen_next ? [res.ghost_pen_next] : []);
    if (ghosts.length > 0 && ghosts[0]) {
      applyGhostHint(ghosts[0]);
    }

    const effectors = Array.isArray(res.scheduled_effectors) ? res.scheduled_effectors : [];
    for (const eff of effectors) {
      if (!eff || !eff.effector_id) continue;
      const delayMs = Math.max(0, Number(eff.delay_sec || 0) * 1000);
      const payload = Object.assign({}, eff, {
        text: eff.text || contextText,
        ghostHint: ghosts[0] || '',
      });
      if (delayMs <= 20) {
        triggerEffector(eff.effector_id, payload);
      } else {
        schedule(delayMs, () => triggerEffector(eff.effector_id, payload));
      }
    }

    if (res.kick_player) {
      WW.bus?.emit?.('mogents:kick', { tag: res.departure_curse_tag || '被移出过' });
    }
    return res;
  }

  async function turn(textOrBody, opts = {}) {
    const sid = await resolveSid();
    const st = WW.director?.st || {};
    const base = typeof textOrBody === 'string' ? { text: textOrBody } : Object.assign({}, textOrBody);
    const body = Object.assign(
      {
        sid,
        stage: st.stage || 1,
        chair_empty: Boolean(WW.stage?.herHidden),
        refresh_ghost_pen: opts.refreshGhostPen !== false,
        proprioception: collectProprioceptiveFrame(base.proprioception),
      },
      base,
    );
    if (!body.proprioception) body.proprioception = collectProprioceptiveFrame();
    const res = await postMogents('turn', body, opts.timeoutMs || 8500);
    if (res && opts.autoApply !== false) {
      applyOutcome(res, body.text || '');
    }
    return res;
  }

  async function classifyChoice(nodeId, text = '', opts = {}) {
    const sid = await resolveSid();
    return postMogents(
      'classify-choice',
      {
        sid,
        node_id: String(nodeId || ''),
        text: String(text || '').slice(0, 160),
        channel: opts.channel || 'public',
        candidates: opts.candidates || undefined,
        recent_context: opts.recentContext || [],
      },
      opts.timeoutMs || 6500,
    );
  }

  async function executeNode(choiceIdOrBody, opts = {}) {
    const sid = await resolveSid();
    const base = typeof choiceIdOrBody === 'string'
      ? { choice_id: choiceIdOrBody, text: opts.text || '' }
      : Object.assign({}, choiceIdOrBody);
    const body = Object.assign(
      {
        sid,
        proprioception: collectProprioceptiveFrame(base.proprioception),
      },
      base,
    );
    const res = await postMogents('execute-node', body, opts.timeoutMs || 8500);
    if (res && opts.autoApply !== false) {
      applyOutcome(res, body.text || '');
    }
    return res;
  }

  async function qbox(question, opts = {}) {
    const sid = await resolveSid();
    const st = WW.director?.st || {};
    const res = await postMogents(
      'qbox',
      {
        sid,
        question: String(question || '').slice(0, 120),
        stage: st.stage || 2,
        proprioception: collectProprioceptiveFrame(),
      },
      opts.timeoutMs || 8500,
    );
    if (res && opts.autoApply !== false) {
      applyOutcome(res, question);
    }
    return res;
  }

  async function nickname(name, opts = {}) {
    const sid = await resolveSid();
    return postMogents('nickname', { sid, name: String(name || '').slice(0, 24) }, opts.timeoutMs || 5000);
  }

  async function ghostPen(opts = {}) {
    const sid = await resolveSid();
    const res = await postMogents('ghost-pen', { sid, use_llm: Boolean(opts.useLlm) }, opts.timeoutMs || 4500);
    if (res && Array.isArray(res.candidates) && res.candidates[0] && opts.autoApply !== false) {
      applyGhostHint(res.candidates[0]);
    }
    return res;
  }

  async function checkpoint(action = 'sync_flags', slot = 'before_underworld', flags = {}) {
    const sid = await resolveSid();
    return postMogents('checkpoint', { sid, action, slot, flags }, 4500);
  }

  async function verifyDoor(code, extra = {}) {
    const sid = await resolveSid();
    return postMogents(
      'verify-door',
      Object.assign(
        {
          sid,
          code: String(code || '').slice(0, 12),
          used_key: Boolean(extra.usedKey || extra.used_key),
          entered_room: extra.enteredRoom || extra.entered_room || '',
        },
        Array.isArray(extra.exitedActors) ? { exited_actors: extra.exitedActors } : {},
      ),
      4500,
    );
  }

  async function syncSessionState(payload = {}) {
    const sid = await resolveSid();
    return postMogents('session-state', Object.assign({ sid }, payload), 4500);
  }

  async function getSessionState() {
    const sid = await resolveSid();
    try {
      const r = await fetch(`/api/mogents/session-state?sid=${encodeURIComponent(sid)}`, { credentials: 'same-origin' });
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  const api = {
    turn,
    classifyChoice,
    executeNode,
    qbox,
    nickname,
    ghostPen,
    checkpoint,
    verifyDoor,
    syncSessionState,
    getSessionState,
    collectProprioceptiveFrame,
    triggerEffector,
    applyOutcome,
    applyGhostHint,
    clearScheduled,
    markComposerAdopted: () => { sensorState.composerAdoptedThisTurn = true; },
    setCursorFocus: (focus) => { sensorState.cursorFocus = String(focus || 'none'); },
    history: () => [...history],
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  WW.mogents = api;
})(typeof window !== 'undefined' ? window : globalThis);
