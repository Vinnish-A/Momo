// Mogents + Monet 客户端具身动作、15 鬼脸与 18 项一语成谶执行器桥接模块 (v5/site/js/mogents_client.js)
// 连接后端 /api/mogents/*、直播主舞台 WW.stage（及 Motions 3D 控制器 window.motionLab）、
// 提问箱铅笔圈字 WW.qbox、阴气异变 WW.yinqi、弹幕输入框共执一笔灰字与统一命名审查。
(function (root) {
  'use strict';

  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const timers = new Set();
  const history = [];

  // Cross-screen sensorimotor draft & focus trackers (60Hz proprioception fusion)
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
    yq_burn: 'yq_burn',
    flame: 'flame',
    pen_tap: 'pen_tap_1',
    glitch_short: 'glitch_stut_1',
    pencil_glide: 'pencil_glide_1',
    knock_ear_right: 'knock_hit_1',
    eraser_wipe: 'erase_1',
  };

  // Direct M01..M70 seated/gesture mapping onto native WW.stage clips (M71..M109 & novel decompositions run mogents_choreo)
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

  async function resolveSid() {
    if (WW.api && typeof WW.api.getSid === 'function') {
      const fast = WW.api.getSid();
      if (fast) return fast;
    }
    if (WW.api && typeof WW.api.session === 'function') {
      const s = await WW.api.session();
      if (s) return s;
    }
    return '';
  }

  async function postMogents(endpoint, body, timeoutMs = 8500) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = (ctl && timeoutMs > 0) ? setTimeout(() => ctl.abort(), timeoutMs) : null;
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

  function playStageMotionFromPlan(v2Plan) {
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

    const startChoreo = () => {
      if (decompAct && Array.isArray(decompAct.breakdowns) && decompAct.breakdowns.length) {
        const totDur = decompAct.breakdowns.reduce((a, b) => a + (Number(b.duration) || 1.0), 0);
        S.play?.('mogents_choreo', {
          now: true,
          force: true,
          durSec: Math.max(2.2, Math.min(7.5, totDur)),
          leaveChair: Boolean(decompAct.leave_chair),
          anomaly: decompAct.variant === 'anomaly' || v2Plan.eye_state === 'anomaly',
          breakdowns: decompAct.breakdowns,
        });
        return true;
      }
      if (reqAct) {
        const code = String(reqAct.code || '').toUpperCase();
        const candNames = [
          reqAct.clip_name,
          reqAct.clipName,
          reqAct.id,
          STAGE_ACTION_MAP[code],
          code,
        ].filter(Boolean);
        for (const nm of candNames) {
          if (typeof S.has !== 'function' || S.has(nm)) {
            S.play?.(nm, Object.assign({ now: true, force: true }, reqAct.args || {}));
            return true;
          }
        }
        // Full-body / multi-channel dances M01..M20, M71..M109 execute via mogents_choreo on WW.stage
        const steps = Array.isArray(reqAct.breakdown_steps) ? reqAct.breakdown_steps : [];
        const synthBds = (steps.length ? steps : ['① 起势律动', '② 主干节拍', '③ 定格收拍']).map((lbl, idx) => ({
          id: 'B' + (idx + 1),
          label: lbl,
          duration: 1.05,
          channels: {
            lower_body: /tpose|立正/.test(lbl) ? 'fn_tpose_rigid_stand' : (/马步|摆胯|顶胯|扭/.test(lbl) ? 'mengnan_wide_horse_sway' : 'bounce_groove'),
            torso_core: /波浪|甩肚|弯腰/.test(lbl) ? 'body_wave_s' : (/后仰|狂笑/.test(lbl) ? 'fn_laugh_throw_back' : 'waack_twist'),
            arm_left: /T字|水平/.test(lbl) ? 'fn_tpose_horizontal_arm' : (/挠头|捂眼|揉眼|敬礼|掩额/.test(lbl) ? 'mengnan_baboon_head_scratch' : (/比心|抱臂|拍掌|画框/.test(lbl) ? 'mengnan_thankyou_heart' : 'twirl_roll')),
            arm_right: /T字|水平/.test(lbl) ? 'fn_tpose_horizontal_arm' : (/指|刺苍穹|第一名/.test(lbl) ? 'mengnan_xianren_sky_point' : (/敬礼/.test(lbl) ? 'fn_tactical_salute' : (/比耶|心/.test(lbl) ? 'peace_v' : 'fn_floss_arm_sweep'))),
            head_gaze: /死盯|零眨眼|冷/.test(lbl) ? 'mengnan_soul_deadpan_stare' : (/移颈|歪头/.test(lbl) ? 'neck_slide_iso' : 'joy_groove_nod'),
          },
        }));
        S.play?.('mogents_choreo', {
          now: true,
          force: true,
          durSec: Math.max(2.4, Math.min(6.4, synthBds.length * 1.1)),
          leaveChair: Boolean(reqAct.leave_chair),
          anomaly: reqAct.variant === 'anomaly' || Boolean(reqAct.twisted_perfunctory),
          breakdowns: synthBds,
        });
        return true;
      }
      return false;
    };

    if (shouldLearn) {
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

    // Forward 3D room & body effectors directly to Motions runtime controller if mounted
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

  function applyOutcome(res, contextText = '') {
    if (!res || !res.ok) return res;

    const v2 = res.motions_v2_plan || null;
    if (v2 && Array.isArray(v2.exclude_idle_groups)) {
      for (const g of v2.exclude_idle_groups) {
        sensorState.suppressedIdleGroups.add(g);
        try { WW.stage?.exclude?.(g, true); } catch (_) { /* optional stage hook */ }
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

    if (root.motionLab && typeof root.motionLab.applyMogentsTurn === 'function' && res.motions_v2_plan) {
      try {
        root.motionLab.applyMogentsTurn(
          { motions_v2_plan: res.motions_v2_plan, scheduled_effectors: [] },
          { autoPlay: true, contextText },
        );
      } catch (_) { /* fallback to WW.stage */ }
    } else if (WW.stage) {
      const playedMotion = res.motions_v2_plan ? playStageMotionFromPlan(res.motions_v2_plan) : false;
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

  async function classifyChoice(nodeId, text = '', channelOrOpts = 'public_chat', extra = {}) {
    const sid = await resolveSid();
    const isObj = channelOrOpts && typeof channelOrOpts === 'object';
    const opts = isObj ? channelOrOpts : Object.assign({ channel: channelOrOpts }, extra || {});
    return postMogents(
      'classify-choice',
      Object.assign(
        {
          sid,
          node_id: String(nodeId || ''),
          text: String(text || '').slice(0, 160),
          channel: opts.channel || 'public',
          candidates: opts.candidates || undefined,
          recent_context: opts.recentContext || opts.recent_context || [],
        },
        isObj ? {} : (extra || {}),
      ),
      opts.timeoutMs || 6500,
    );
  }

  async function executeNode(choiceIdOrBody, textOrOpts = '', maybeOpts = {}) {
    const sid = await resolveSid();
    let base;
    let opts;
    if (typeof choiceIdOrBody === 'string') {
      const textIsObj = textOrOpts && typeof textOrOpts === 'object';
      opts = textIsObj ? textOrOpts : (maybeOpts || {});
      const txt = textIsObj ? (opts.text || '') : String(textOrOpts || '');
      base = Object.assign({ choice_id: choiceIdOrBody, text: txt.slice(0, 160) }, opts.body || {});
    } else {
      opts = (textOrOpts && typeof textOrOpts === 'object' ? textOrOpts : maybeOpts) || {};
      base = Object.assign({}, choiceIdOrBody || {});
    }
    const body = Object.assign(
      {
        sid,
        proprioception: collectProprioceptiveFrame(base.proprioception),
      },
      base,
    );
    if (!body.proprioception) body.proprioception = collectProprioceptiveFrame();
    const res = await postMogents('execute-node', body, opts.timeoutMs || 8500);
    if (res && opts.autoApply !== false) {
      applyOutcome(res, body.text || '');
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
      const r = await fetch(`./api/mogents/session-state?sid=${encodeURIComponent(sid)}`, { credentials: 'same-origin' });
      if (!r.ok) return null;
      return await r.json();
    } catch (_) {
      return null;
    }
  }

  async function ledger(opts = {}) {
    const sid = await resolveSid();
    if (opts && opts.flags && Array.isArray(opts.flags.exited_actors)) {
      await syncSessionState({ exited_actors: opts.flags.exited_actors });
    }
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeoutMs || 2500) : null;
    try {
      const r = await fetch(`./api/mogents/ledger?sid=${encodeURIComponent(sid)}`, {
        credentials: 'same-origin',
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

  async function v6Step(payload = {}, opts = {}) {
    const sid = await resolveSid();
    const st = WW.director?.st || {};
    const rs = (WW.runState && typeof WW.runState.get === 'function') ? WW.runState.get() : {};
    const unlocked = (WW.ui?.vods && typeof WW.ui.vods.unlockedList === 'function') ? WW.ui.vods.unlockedList() : [];
    const rawBoard = (st.qbox && Array.isArray(st.qbox.board)) ? st.qbox.board : [];
    const qboxHist = rawBoard.slice(-10).map((x) => ({
      q: String((x && x.q) || '').slice(0, 80),
      a: String((x && x.a) || '').slice(0, 24),
    })).filter((x) => x.q && x.a);
    const body = Object.assign(
      {
        sid,
        act: Number(payload.act != null ? payload.act : (st.stage || 1)),
        channel: payload.channel || 'public',
        text: String(payload.text || '').slice(0, 160),
        node_id: payload.node_id || '',
        window_tag: payload.window_tag || '',
        player_name: payload.player_name || st.name || '',
        day0_seen: payload.day0_seen != null ? Boolean(payload.day0_seen) : Boolean(unlocked.includes('d0001') || st.sawDay0),
        visited_underworld: payload.visited_underworld != null
          ? Boolean(payload.visited_underworld)
          : Boolean(st.visitedUnderworld || st.saw1fNotice || rs.saw1fInnerNotice),
        qbox_history: payload.qbox_history || qboxHist,
        proprioception: collectProprioceptiveFrame(payload.proprioception),
      },
      payload,
    );
    if (!body.proprioception) body.proprioception = collectProprioceptiveFrame();
    const res = await postMogents('v6-step', body, opts.timeoutMs != null ? opts.timeoutMs : 14000);
    if (res && res.ok && opts.autoApply !== false) {
      applyOutcome(res, body.text || '');
    }
    return res;
  }

  async function sendDm(to, text, opts = {}) {
    const d = WW.director;
    const winTag = d?.cheeseRescueWindow?.active ? 'tapping_crisis' : '';
    return v6Step(
      Object.assign(
        {
          channel: 'dm:' + String(to || '27').trim(),
          text: String(text || '').slice(0, 160),
          window_tag: opts.window_tag != null ? opts.window_tag : winTag,
        },
        opts.forwarded_qbox ? { forwarded_qbox: opts.forwarded_qbox } : {},
      ),
      Object.assign({ autoApply: true, timeoutMs: 14000 }, opts),
    );
  }

  const api = {
    v6Step,
    sendDm,
    turn,
    qbox,
    classifyChoice,
    executeNode,
    nickname,
    ghostPen,
    checkpoint,
    verifyDoor,
    syncSessionState,
    getSessionState,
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
  WW.mogents = api;
})(typeof window !== 'undefined' ? window : globalThis);
