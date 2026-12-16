// 一套会话用于公屏、私聊、提问箱、演出和存档。模型返回的演出由 applyOutcome 执行。
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const SID_KEY = 'momo_sid';
  let sid = root.sessionStorage?.getItem(SID_KEY);
  let sidPromise;

  async function post(path, body, timeoutMs) {
    const r = await fetch('./api/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) throw new Error(path + ' HTTP ' + r.status);
    return r;
  }

  function session() {
    sidPromise ??= post('session', sid ? { sid } : {}, 12000)
      .then(r => r.json())
      .then(data => {
        sid = data.sid;
        root.sessionStorage?.setItem(SID_KEY, sid);
        return sid;
      })
      .catch(error => { sidPromise = null; throw error; });
    return sidPromise;
  }

  async function postMogents(endpoint, body, timeoutMs = 8500) {
    return (await post('mogents/' + endpoint, body, timeoutMs)).json();
  }

  async function turn(kind, key, data = {}, timeoutMs = 7500) {
    const sid = await session().catch(() => null);
    if (!sid) return null;
    const clock = { hour: new Date().getHours(), light: WW.lightNow() };
    const body = { ...data, sid, kind, key, clock, message_id: root.crypto?.randomUUID?.() };
    const facts = WW.chat.gameFacts();
    if (facts.length) body.facts = facts.concat(data.facts || []).slice(0, 10);
    if (data.stage_step) body.stage_step = stageBody(sid, data.stage_step);
    const result = await postMogents('turn', body, timeoutMs).catch(() => null);
    if (!result) {
      if (kind === 'chat' && data.stage_step) WW.ui.chat.notice('没收到回音，等一会儿再试吧。');
      return null;
    }
    if(result.stage_outcome && WW.story?.current) {
      const next=result.stage_outcome;
      if(next.stage?.active?.[0]==='action' && next.stage.ticket!==WW.story.current.ticket){
        result.beat.reply=[];
        result.presentedByStory=true;
      }
      WW.story.update(next);
    }
    return result;
  }

  async function tts(text, reading, style = 'call') {
    const response = await post('tts', { text, reading, style }, style === 'soft' ? 6000 : 42000);
    const blob = await response.blob();
    if (!blob.size || !blob.type.startsWith('audio/')) return null;
    const url = URL.createObjectURL(blob);
    WW.audio.voiceText(url, text);
    return url;
  }

  const doc = root.document;
  const timers = new Set();
  const history = [];

  // 草稿和走神记录只供本地演出使用。
  const sensorState = {
    cursorFocus: 'none',
    composerAdoptedThisTurn: false,
    suppressedIdleGroups: new Set(),
  };

  const SOUND_MAP = {
    bulb_click_low: 'lamp_hum',
    hum_elec: 'lamp_hum',
    cloth_rub: 'cloth_drop',
    wood_creak: 'creak_real_1',
    cd_tick: 'cd_tick',
    yq_hiss: 'yq_hiss',
    yq_rustle: 'yq_rustle',
    yq_burn: 'yq_burn',
    flame: 'flame',
    pen_tap: 'pen_tap_1',
    glitch_short: 'glitch_stut_1',
    pencil_glide: 'pencil_glide_1',
    knock_ear_right: 'knock_hit_1',
    eraser_wipe: 'erase_1',
  };

  // M 编号 → 舞台现有片段（近似对应）。不在表里、舞台也没有的，是行动层的空位（data/action-slots.json）
  const STAGE_ACTION_MAP = {
    M21: 'finger_heart', M22: 'hands_together', M23: 'wave_small', M24: 'nod_double',
    M25: 'clap_silent', M26: 'shh_finger', M27: 'pout', M28: 'cover_mouth_laugh',
    M29: 'tilt_head', M30: 'fist_pump_small', M31: 'thumbs_up', M32: 'thumbs_up',
    M33: 'facepalm_soft', M34: 'shrug', M35: 'hands_together', M36: 'hair_tuck',
    M37: 'rub_eyes', M38: 'wave_small', M39: 'stretch', M40: 'stretch_side',
    M41: 'neck_roll_full', M42: 'shoulder_roll', M43: 'rub_hands', M44: 'shake_head',
    M45: 'yawn_cover', M46: 'sleepy_sway', M47: 'cough_cover', M48: 'wave_small',
    M49: 'point_monitor', M50: 'glance_camera', M51: 'glance_offscreen', M52: 'look_window',
    M53: 'lean_in', M54: 'sit_back', M55: 'sip', M56: 'blow_cocoa',
    M57: 'hold_mug', M58: 'page_turn', M59: 'pen_twirl', M60: 'erase_pen_end',
    M61: 'tap_timer', M62: 'look_phone', M63: 'sleeve_adjust', M64: 'shake_head',
    M65: 'nailoong_belly_laugh', M66: 'small_laugh', M67: 'tilt_head', M68: 'pout',
    M69: 'fist_pump_small', M70: 'sit_back',
  };
  if (WW.action) WW.action._stageMap = STAGE_ACTION_MAP;

  const VISAGE_STAGE_MAP = {
    V01: { expr: 'soft_smile', eyes: false },
    V02: { expr: 'shy', eyes: false },
    V03: { expr: 'neutral_focus', gaze: true },
    V04: { expr: 'soft_smile', realEyeMs: 520, gaze: true },
    V05: { expr: 'neutral', realEyes: true, sfx: 'pen_tap_1', gaze: true },
    V06: { expr: 'blank', gaze: true, glitch: 'tear' },
    V07: { expr: 'neutral', realEyes: true, blood: 1, gaze: true },
    V08: { expr: 'surprised_small', realEyeMs: 680, sfx: 'croak_1' },
    V09: { expr: 'soft_smile', realEyes: true, gaze: true },
    V10: { expr: 'blank', realEyes: true, blood: 1, sfx: 'glitch_stut_1' },
    V11: { expr: 'blank', gaze: true, sfx: 'door_crack_long_breath' },
    V12: { expr: 'soft_smile', sfx: 'taunt_cold_chuckle_breath', gaze: true },
    V13: { expr: 'neutral', realEyeMs: 750, sfx: 'ib_glass_palm_press', gaze: true },
    V14: { expr: 'blank', realEyes: true, blood: 1, sfx: 'whisper_bed' },
    V15: { expr: 'blank', glitch: 'tear', sfx: 'scream_hit' },
    DAILY_FOCUS: { expr: 'neutral_focus', eyes: false },
    WARM_WELCOME: { expr: 'soft_smile', eyes: false },
    GAZE_CURIOUS: { expr: 'neutral_focus', gaze: true },
    SUBTLE_MISMATCH: { expr: 'soft_smile', realEyeMs: 520, gaze: true },
    SMILE_EYE_DESYNC: { expr: 'soft_smile', realEyes: true, gaze: true },
    ASYMMETRIC_EYE_LAG: { expr: 'neutral', realEyes: true, gaze: true },
    BLEEDING_EYE_TIER3: { expr: 'neutral', realEyes: true, blood: 1, gaze: true },
    JUON_KAYAKO_GLARE: { expr: 'blank', realEyes: true, blood: 1, gaze: true },
    GONJIAM_POSSESSED: { expr: 'blank', realEyes: true, blood: 1, sfx: 'whisper_bed' },
    TRACKING_GLITCH_TEAR: { expr: 'blank', gaze: true, glitch: 'tear' },
    BLACK_FACE_HOLLOW: { expr: 'blank', realEyes: true, blood: 1 },
    WRAITH_PURSUIT_VISAGE: { expr: 'blank', glitch: 'tear', sfx: 'scream_hit' },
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

  function collectProprioceptiveFrame(overrides = {}) {
    // 她的身体和手上的事来自寞寞自身状态层（js/world/momo.js：舞台片段事件 + 行动层 + 当前任务）；
    // 光标这些是玩家这一侧的传感，下面照旧从 sensorState 合进来
    const labProp = (WW.momo && typeof WW.momo.frame === 'function') ? WW.momo.frame() : {};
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
        composer_adopted_this_turn: Boolean(sensorState.composerAdoptedThisTurn),
        // 她手上的事和正在做的动作（WW.momo）
        task_paper: labProp.task_paper || '数学模拟卷第3套',
        task_question: Number(labProp.task_question || 17),
        task_total: Number(labProp.task_total || 22),
        writing: labProp.writing !== false,
        pen_location: labProp.pen_location || 'hand',
        hands_busy: labProp.hands_busy || null,
        action_in_flight: labProp.action_in_flight || null,
        action_is_slot: Boolean(labProp.action_is_slot),
        scene: labProp.scene || 'stream_room',
        lamp: labProp.lamp || 'on',
      },
      overrides || {},
    );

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
    const line = String(text || '我知道你在复制什么').slice(0, 36);
    c.fillStyle = '#f2dede';
    c.font = '700 21px sans-serif';
    c.fillText(line.slice(0, 18), 24, 118);
    if (line.length > 18) c.fillText(line.slice(18, 36), 24, 154);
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

  function applyVisage(visageId) {
    const v = VISAGE_STAGE_MAP[String(visageId || '').toUpperCase()];
    const S = WW.stage;
    if (!v || !S) return false;
    if (v.sfx) playMappedSound(v.sfx);
    if (v.expr) S.expression?.(v.expr, 0.55, 220, 2800);
    if (v.gaze) S.gaze?.('camera', { hold: 3400, blink: false });
    if (v.realEyeMs) S.realEye?.(v.realEyeMs);
    if (v.realEyes) {
      S.realEyes?.(true, { blood: v.blood || 0 });
      schedule(3200, () => S.realEyes?.(false));
    }
    if (v.glitch) S.glitch?.(v.glitch, 380, { sound: false });
    return true;
  }

  function playStageMotionFromPlan(v2Plan, paid) {
    const S = WW.stage;
    if (!S || !v2Plan) return false;
    const reqAct = v2Plan.requested_action
      ? (typeof v2Plan.requested_action === 'string' ? { id: v2Plan.requested_action } : v2Plan.requested_action)
      : null;
    const decompAct = v2Plan.decomposed_action || null;
    const learnSpec = decompAct || reqAct;

    const shouldLearn = Boolean(learnSpec && learnSpec.learn_first && !v2Plan.skip_monitor_learn);
    if (shouldLearn && S.monitorScreen) {
      const stepsTxt = Array.isArray(learnSpec.breakdown_steps) ? learnSpec.breakdown_steps.slice(0, 2).join(' ') : '';
      const cv = buildOmenMonitorCanvas('学习动作 · ' + (stepsTxt || learnSpec.code || learnSpec.title || ''));
      if (cv) {
        S.monitorScreen(cv);
        schedule(2600, () => S.monitorScreen(null));
      }
    }

    // 被要求的动作一律交给行动层（js/world/action.js）：舞台上有真片段就播并等它做完；没有就是空位（按计划时长占住，
    // 画面上不做新动作，留给做动作的模型来填）。不再用正则把动作名拼成一段「仿舞蹈」。
    const startChoreo = () => {
      const spec = reqAct || (decompAct ? {
        id: decompAct.id || decompAct.code || 'decomposed',
        code: decompAct.code,
        title: decompAct.title || decompAct.zh,
        clip_name: decompAct.clip_name,
      } : null);
      if (!spec) return false;
      if (WW.action && typeof WW.action.fromPlan === 'function') {
        const r = WW.action.fromPlan(spec, { source: 'mogents', paid });
        return Boolean(r && r.handled);
      }
      return false;
    };

    if (shouldLearn && !paid) {
      S.gaze?.('monitor', { hold: 750 });
      schedule(620, startChoreo);
      return true;
    }
    return startChoreo();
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
      case 'pencil_inscribe': {
        const word = String(opts.text || '').slice(0, 14);
        if (word) WW.inscription.inscribe(word);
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
      case 'yinqi_page_burn': {
        try { WW.yinqi?.burn?.(); } catch (_) { /* ignore */ }
        break;
      }
      case 'yinqi_talisman_copy': {
        try { WW.yinqi?.fuChain?.(); } catch (_) { /* ignore */ }
        break;
      }
      case 'perk_bar_pulse_sip': {
        if (doc) {
          const btn = doc.querySelector('[data-perk="sip"], #points-btn, .points-pill, .topbar-points');
          if (btn) {
            btn.classList.add('mogents-perk-pulse');
            const prevOutline = btn.style.outline;
            btn.style.outline = '2px solid #e0a952';
            schedule(4200, () => { btn.classList.remove('mogents-perk-pulse'); btn.style.outline = prevOutline; });
          }
        }
        break;
      }
      case 'day0_thumbnail_pen_holder_glow': {
        if (doc) {
          doc.querySelectorAll('.vod-card[data-id="d0001"]').forEach((c) => c.classList.add('ib_portal_glow'));
        }
        break;
      }
      default:
        break;
    }

    WW.bus?.emit?.('mogents:effector', rec);
    return rec;
  }

  function applyOutcome(res, contextText = '', { paid = false } = {}) {
    if (!res || !res.ok) return res;

    const v2 = res.motions_v2_plan || null;
    if (v2 && Array.isArray(v2.exclude_idle_groups)) {
      for (const g of v2.exclude_idle_groups) {
        sensorState.suppressedIdleGroups.add(g);
        try { WW.stage?.idleExclude?.([g], { add: true }); } catch (_) { /* stage not ready */ }
      }
    }

    const reqAct = v2 && v2.requested_action
      ? v2.requested_action
      : null;
    const decompAct = res.motions_v2_plan && res.motions_v2_plan.decomposed_action
      ? res.motions_v2_plan.decomposed_action
      : null;
    if (reqAct) {
      WW.bus?.emit?.('mogents:requested_action', reqAct);
    }
    if (decompAct) {
      WW.bus?.emit?.('mogents:decomposed_action', decompAct);
    }
    const visId = res.visage_id || res.monet_visage_id || (v2 && v2.monet_visage_id) || '';
    if (visId) {
      applyVisage(visId);
    }
    if (Array.isArray(res.extra_lines)) {
      res.extra_lines.forEach((xl, idx) => {
        if (!xl || !xl.text) return;
        const ch = String(xl.channel || '');
        const sp = String(xl.speaker || '27');
        if (ch.startsWith('dm:')) {
          const dmWho = ch.slice(3) || sp;
          schedule(450 + idx * 420, () => { try { WW.ui?.dm?.show?.(dmWho, xl.text); } catch (_) { /* ignore */ } });
        } else if (ch === 'public') {
          schedule(650 + idx * 550, () => { try { WW.chat?.viewerSays?.(sp, xl.text); } catch (_) { /* ignore */ } });
        }
      });
    }

    if (WW.stage) {
      const playedMotion = res.motions_v2_plan ? playStageMotionFromPlan(res.motions_v2_plan, paid) : false;
      if (!playedMotion && res.beat) {
        const b = res.beat;
        if (b.uncanny === 'pen_stop') {
          WW.stage.penRest?.(true, { look: 'camera' });
          schedule(1800, () => WW.stage.penRest?.(false));
        } else if (b.uncanny === 'stare') {
          WW.stage.realEye?.(650);
        }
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

  async function story(path = '', body) {
    const route = 'story/' + encodeURIComponent(await session()) + path;
    const result = await (path && path !== '/ring' ? postMogents(route, body || {},path==="/jump"?120000:20000) : getMogents(route, 20000));

    return result;
  }

  async function ghostPen(opts = {}) {
    const sid = await session();
    const res = await postMogents('ghost-pen', { sid, use_llm: Boolean(opts.useLlm) }, opts.timeoutMs || 4500);
    if (res && Array.isArray(res.candidates) && res.candidates[0] && opts.autoApply !== false) {
      applyGhostHint(res.candidates[0]);
    }
    return res;
  }

  // Keep the old session live until the server has accepted the new slot.
  async function createSlot(seed, slot) {
    const data = await (await post('session', {sid: crypto.randomUUID()}, 12000)).json();
    const next = data.sid;
    await postMogents('session-state', {sid: next, seed, active_slot: slot}, 15000);
    await postMogents('story/' + encodeURIComponent(next) + '/save/' + slot, {}, 20000);
    root.sessionStorage?.setItem(SID_KEY, next);
    sid = next;
    sidPromise = Promise.resolve(next);
  }

  function checkpoint(action, slot) {
    return story('/' + action + '/' + slot).catch(error => {
      console.error('剧情存档操作失败', error);
      WW.ui?.chat?.system?.(action === 'save' ? '剧情存档失败' : '剧情读档失败');
      return null;
    });
  }

  async function verifyDoor(payload) {
    return postMogents('verify-door', { ...payload, sid: await session() }, 4500);
  }

  async function syncSessionState(payload) {
    return postMogents('session-state', { ...payload, sid: await session() }, 15000);
  }

  async function getMogents(endpoint, timeoutMs) {
    const sid = await session();
    const response = await fetch('./api/mogents/' + endpoint + '?sid=' + encodeURIComponent(sid), {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(endpoint + ' HTTP ' + response.status);
    return response.json();
  }

  async function ledger({ flags, timeoutMs = 2500 } = {}) {
    if (flags?.exited_actors) await syncSessionState({ exited_actors: flags.exited_actors });
    return getMogents('ledger', timeoutMs);
  }

  function stageBody(sid, payload) {
    const st = WW.director?.st || {};
    const rs = (WW.runState && typeof WW.runState.get === 'function') ? WW.runState.get() : {};
    const unlocked = (WW.ui?.vods && typeof WW.ui.vods.unlockedList === 'function') ? WW.ui.vods.unlockedList() : [];
    return {
      ...payload,
      sid,
      act: payload.act ?? st.stage ?? 1,
      player_name: payload.player_name ?? st.name ?? '',
      day0_seen: payload.day0_seen ?? Boolean(unlocked.includes('d0001') || st.sawDay0),
      visited_underworld: payload.visited_underworld ?? Boolean(st.visitedUnderworld || st.saw1fNotice || rs.saw1fInnerNotice),
      proprioception: collectProprioceptiveFrame(payload.proprioception),
    };
  }

  async function v6Step(payload, opts = {}) {
    const body = stageBody(await session(), payload);
    body.message_id = root.crypto?.randomUUID?.();
    let res;
    try {
      res = await postMogents('v6-step', body, opts.timeoutMs ?? 14000);
    } catch (error) {
      console.warn('消息未送达', error.name);
      WW.ui?.chat?.system?.('消息没发出去，请再试一次');
      throw error;
    }
    if (opts.deferStory) return res;
    if(res.stage?.active?.[0]==='action' && res.stage.ticket!==WW.story?.current?.ticket && body.channel.startsWith('dm:'))res.reply=[];
    WW.story?.update(res);
    if (res && res.ok && opts.autoApply !== false) {
      applyOutcome(res, body.text || '');
    }
    return res;
  }

  function sendDm(to, text, { forwarded_qbox, ...opts } = {}) {
    return v6Step({
      channel: 'dm:' + to,
      text: text.slice(0, 160),
      window_tag: WW.director.cheeseRescueWindow?.active ? 'tapping_crisis' : '',
      forwarded_qbox,
    }, opts);
  }

  const api = {
    v6Step,
    sendDm,
    async useSession(id) {
      const previous = sid;
      sid = id;
      sidPromise = null;
      try { return await session(); }
      catch (e) { sid = previous; throw e; }
    },
    async reopenQbox(result,game_id) {
      const res=await postMogents('qbox/reopen',{sid:await session(),result,game_id});
      WW.story?.update(res);
      return res;
    },
    turn,
    session,
    getSid: () => sid,
    tts,
    story,
    ghostPen,
    createSlot,
    checkpoint,
    verifyDoor,
    syncSessionState,
    getSessionState: () => getMogents('session-state', 4500),
    ledger,
    collectProprioceptiveFrame,
    triggerEffector,
    applyVisage,
    applyOutcome,
    applyGhostHint,
    clearScheduled,
    markComposerAdopted: () => { sensorState.composerAdoptedThisTurn = true; },
    setCursorFocus: (focus) => { sensorState.cursorFocus = String(focus || 'none'); },
    history: () => [...history],
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  WW.api = api;
})(typeof window !== 'undefined' ? window : globalThis);
