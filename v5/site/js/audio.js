// 声音引擎：WW.audio。直播里本来就有的声音（雨、笔、翻页、杯子、椅子、键盘、弹幕提示音），
// 恐怖只来自这些声音的变化：停、循环、变慢、变闷、真正的静音、三秒钟"真实麦克风"的质感。
// 没有配乐、没有惊吓音效、没有低频轰鸣。
//
// 载入顺序无所谓：先载入或后载入都行，资源缺失只打警告，不抛错。后台标签页照常放（不用 requestAnimationFrame）。
// AudioContext 在第一次用户手势时创建并 resume；在那之前显示「点击开启声音」（WW.ui.live.soundChip）。
//
// 总线：master ← gate(静音门) ← duck ← muffle ← live{music, rain, room, actions, ui, realroom, bed}
//                                   gate ← vod
//       vox ← voice, vfx（她的人声：不经过静音门，也不经过 master；玩家静音只关房间的声音，不关她，见 volume() 和 volume.js）
//       master ← fx（脚步、身后的声音、刺耳声：也不经过静音门）
//
// v5 声音的位置（§10.1）：S1–S3 从直播里来（voice / live）；S4 起从你这边来（voice {close}）；高潮从你正后方来（behind，HRTF）。
//   behind(src, {gain, dist, side})        正后方、略偏一点、干、近；voice(src, {behind:true}) 同
//   steps({from:'room'|'far'|'near'|'pass'|'approach', n, onStep})   合成脚步，放在她房间或你家里
//   chicken('phone'|'broken')               §6.1 鸡叫；broken 只有鸡叫，在 .burst 处戛然而止（尖叫由 scream() 出）
//   pat() clothDrop() whisper()             拍肩、身后落地的手绢、耳边低语；其余新音效走 sfx(name)
//   penTap({n, gain, delay})               她用笔敲桌子，不耐烦（你离开页面时的动静）；actions 总线，和写字声同一个位置
//   高潮（这里是全站唯一有低频轰鸣的地方）：
//   swell({ms, gain}) -> {stop('cut'|'fade'), ended}   低鸣 + 心跳，ms 内慢慢涨满；cut = 连同直播的声音一起切成真正的静音
//   sent({side})                            「我在」发出去：你身边有人按了回车，然后身后一口气
//   peek({side})                            她从画面外探过来：衣服、椅子、一下闷响
//   key({near})                             高潮里输入框自己打字时，按键声就在你右肩后面（fx，不经过静音门）
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.audio && WW.audio.__ww5) return;

  const warn = (...a) => { try { console.warn('[audio]', ...a); } catch (e) { /* ignore */ } };
  const emit = (evt, p) => { try { WW.bus && WW.bus.emit(evt, p); } catch (e) { /* ignore */ } };
  const db = (d) => Math.pow(10, (d || 0) / 20);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ------------------------------------------------------------ base URL (works from / and from /dev/)
  function resolveBase() {
    if (WW.audioBase) return WW.audioBase;
    try {
      const s = [...document.querySelectorAll('script[src]')].find((el) => /(^|\/)js\/audio\.js(\?|$)/.test(el.getAttribute('src')));
      if (s) return new URL('../', s.src).href;
    } catch (e) { /* ignore */ }
    return new URL('./', location.href).href;
  }
  const BASE = resolveBase();
  const url = (p) => { try { return new URL(p, BASE).href; } catch (e) { return p; } };

  // ------------------------------------------------------------ mix constants
  const MIX = {
    musicTarget: -27.5,     // LUFS: one step under the rain (rain sum about -23.7)
    // track loudness as played when music.json has no lufs field (measured 2026-12-08: all -18 LUFS; the guitar era
    // is mono, which two speakers play 3 dB louder)
    musicAssumed: { now: -18, break: -18, synth: -18, guitar: -15 },
    muffleHz: 750, muffleDb: -4,
    duckDb: -15,            // live mix under a playing VOD
    farHz: 650,
    vodTarget: -24,
    bedDb: -4,              // the whole live bed (rain, room, music, her desk sounds) under her voice
    voiceDb: 3,             // her voice lines, stream and close
    voiceDuckDb: -5,        // the bed dips this much more while she speaks
  };

  // Fallback manifest (data/sfx.json wins). Only file names and rough gains, so a missing sfx.json still plays.
  const FALLBACK = {
    base: 'audio/sfx/',
    sounds: {
      rain_distant: { file: 'rain_distant.mp3', kind: 'loop', bus: 'rain', loop: [0.25, 90.25], gain_db: -3 },
      rain_window: { file: 'rain_window.mp3', kind: 'loop', bus: 'rain', loop: [0.25, 53.77], gain_db: -6.5 },
      rain_gutter: { file: 'rain_gutter.mp3', kind: 'loop', bus: 'rain', loop: [0.25, 63.0], gain_db: -4 },
      room_tone: { file: 'room_tone.mp3', kind: 'loop', bus: 'room', loop: [0.25, 40.25], gain_db: -24 },
      lamp_hum: { file: 'lamp_hum.mp3', kind: 'loop', bus: 'room', loop: [0.25, 20.25], gain_db: -30 },
      realroom: { file: 'realroom.mp3', kind: 'loop', bus: 'realroom', loop: [0.25, 9.25], gain_db: 2.4 },
      ping: { kind: 'oneshot', bus: 'ui', gain_db: -7.5, variants: [{ file: 'ping.mp3' }] },
    },
  };
  // v5 additions (Audio agent, 2026-12-08), merged into whatever manifest loads. These files are stored at their playback
  // loudness (gain_db 0): momentary max as played, on the sfx.json scale (rain sum about -23.7 LUFS, her voice lines about
  // -11.5 momentary max). Rendered by scratchpad/audio/render.py; sources in CREDITS.md (音效 · v5 新增).
  const EXTRA = {
    pat: { file: 'pat.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -26 },                 // 拍一拍: palm through clothes, twice
    cloth_drop: { file: 'cloth_drop.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -29 },   // 手绢 landing on the floor
    dialup: { file: 'dialup.mp3', kind: 'oneshot', bus: 'ui', gain_db: 0, mom: -31 },           // modem dials 163, handshakes, cuts at CONNECT
    kids_count: { file: 'kids_count.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -34 },   // 「一、二、三」 far away, a courtyard (stereo)
    whisper_quiz: { file: 'whisper_quiz.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -21 }, // whispered 「好。」 at your ear
    numbers: { file: 'numbers.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -26 },         // shortwave 「二 六 〇……一 〇 三 一」
    glitch_burst: { file: 'glitch_burst.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -10 }, // digital tear + static (stereo)
    phone_drop: { file: 'phone_drop.mp3', kind: 'oneshot', bus: 'actions', gain_db: 0, mom: -25 }, // her phone onto the desk, via her mic
    pound_heavy: { file: 'pound_heavy.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -12 },
    iron_door_frantic_pound: { file: 'iron_door_frantic_pound.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -12 },
    // 15 single laptop key presses (down + up), close, for the key pressed right beside you. Slot starts; onset 0.02 s in.
    key_near: { file: 'key_near.mp3', kind: 'hits', bus: 'fx', gain_db: 0, lead: 0.27, enter: 0,
      mom: -28, hits: [0.25, 0.65, 1.05, 1.45, 1.85, 2.25, 2.65, 3.05, 3.45, 3.85, 4.25, 4.65, 5.05, 5.45, 5.85].map((t) => [t, 0.32]) },
    // v3: the meme clean and punchy; broken = the chicken only: tape drag (wow, warp, head-gap loss, dropouts) sinking until
    // it stops dead at the burst point (5.86 s). The scream there is A.scream (one per frame); her phone landing on the
    // desk is played on Stage's phoneDrop {phase:'land'}
    chicken_phone: { file: 'chicken_phone.mp3', kind: 'oneshot', bus: 'voice', gain_db: 0, mom: -16 },
    chicken_broken: { file: 'chicken_broken.mp3', kind: 'oneshot', bus: 'voice', gain_db: 0, mom: -16, burst: 1.34, cut: 2.20 },   // chicken only, ends dead at burst
    scream_tail: { file: 'scream_tail.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24 },   // the rest of that scream, dry
    // 「咯咯」: a throat creak, re-sequenced from real recorded glottal pulses (freesound 786060 + 462865, CC0)
    croak: { kind: 'oneshot', bus: 'voice', gain_db: 0, mom: -20, variants: [{ file: 'croak_1.mp3' }, { file: 'croak_2.mp3' }, { file: 'croak_3.mp3' }, { file: 'croak_4.mp3' }] },
    croak_sting: { file: 'croak_sting.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -18 },
    // her in-breath before a line (real close-mic recording, freesound 513408, CC0): voice(src, {breath: true})
    breath_in: { kind: 'oneshot', bus: 'voice', gain_db: 0, mom: -24, variants: [{ file: 'breath_in_1.mp3' }, { file: 'breath_in_2.mp3' }, { file: 'breath_in_3.mp3' }] },
    // the screenshot-rage pound (v2): real found recordings, art/v5/sfx_src/rage2/LICENSES.md, cut by
    // scratchpad rage_sfx/build_rage2.py. Takes 1-6 go hesitant -> violent: open palm on a window (freesound 803842
    // OpenNSFW, CC-BY 4.0), a fist on the pane (261068 tompallant, CC0), a full slam rattling the pane (376607 Soundkrampf,
    // CC0); crack ticks + spreading cracks (379008 13FPanska_Cerny_Jan, 422623 Aurelon, CC0); glass stress creak (174754
    // sgarrison2127, CC0); a big window pane smashed (155620 samueljustice00, CC0); a wet palm squeal (396053
    // EricsSoundschmiede, CC0). mk: make-up dB to the set's loudness (stored peak-safe, transients untouched)
    pound_take: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -14, variants: [{ file: 'pound_glass_1.mp3' }, { file: 'pound_glass_2.mp3', mk: 3.8 }, { file: 'pound_glass_3.mp3', mk: 0.9 }, { file: 'pound_glass_4.mp3', mk: 1.5 }, { file: 'pound_glass_5.mp3', mk: 1.8 }, { file: 'pound_glass_6.mp3' }] },
    crack_tick: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24, variants: [{ file: 'crack_tick_1.mp3', mk: 2.8 }, { file: 'crack_tick_2.mp3', mk: 1.0 }, { file: 'crack_tick_3.mp3', mk: 7.4 }] },
    crack_spread: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -19, variants: [{ file: 'crack_spread_1.mp3' }, { file: 'crack_spread_2.mp3', mk: 10.0 }, { file: 'crack_spread_3.mp3', mk: 9.2 }] },
    glass_creak: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -25, variants: [{ file: 'glass_creak_1.mp3' }, { file: 'glass_creak_2.mp3' }] },
    shatter_pane: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -9, variants: [{ file: 'shatter_pane.mp3', mk: 8.9 }] },
    palm_squeak: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -25, variants: [{ file: 'palm_squeak.mp3' }] },
    // the chicken-cut scream: a reversed real gasp sucking up into a real woman's scream fused with the chicken pitched
    // down, chewed at the end, hard cut at 0.62 s (v5_audio_agent/scream_build.py, candidate B)
    scream_hit: { file: 'scream_hit.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -9 },
    // real recordings that replace the synthesized one-shots (art/v5/audio/sourced; v5_audio_agent/sourced_build.py)
    knock_hit: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24, variants: [{ file: 'knock_hit_1.mp3' }, { file: 'knock_hit_2.mp3' }, { file: 'knock_hit_3.mp3' }, { file: 'knock_hit_4.mp3' }, { file: 'knock_hit_5.mp3' }, { file: 'knock_hit_6.mp3' }, { file: 'knock_hit_7.mp3' }, { file: 'knock_hit_8.mp3' }, { file: 'knock_hit_9.mp3' }, { file: 'knock_hit_10.mp3' }] },
    step_real: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -22, variants: [{ file: 'step_real_1.mp3' }, { file: 'step_real_2.mp3' }, { file: 'step_real_3.mp3' }, { file: 'step_real_4.mp3' }, { file: 'step_real_5.mp3' }, { file: 'step_real_6.mp3' }, { file: 'step_real_7.mp3' }, { file: 'step_real_8.mp3' }, { file: 'step_real_9.mp3' }] },
    creak_real: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24, variants: [{ file: 'creak_real_1.mp3' }, { file: 'creak_real_2.mp3' }, { file: 'creak_real_3.mp3' }, { file: 'creak_real_4.mp3' }] },
    breath_out: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24, variants: [{ file: 'breath_out_1.mp3' }, { file: 'breath_out_2.mp3' }] },
    // her pen tapping on the desk, one tap per file (freesound 596550, v5_audio_agent/pentap_build.py); penTap() plays them
    pen_tap: { kind: 'oneshot', bus: 'actions', gain_db: 0, mom: -24, variants: [{ file: 'pen_tap_1.mp3' }, { file: 'pen_tap_2.mp3' }, { file: 'pen_tap_3.mp3' }, { file: 'pen_tap_4.mp3' }, { file: 'pen_tap_5.mp3' }, { file: 'pen_tap_6.mp3' }, { file: 'pen_tap_7.mp3' }, { file: 'pen_tap_8.mp3' }, { file: 'pen_tap_9.mp3' }, { file: 'pen_tap_10.mp3' }, { file: 'pen_tap_11.mp3' }, { file: 'pen_tap_12.mp3' }] },
    sting_hit: { file: 'sting_hit.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -8 },
    sting_screech: { file: 'sting_screech.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -11 },
    thump_low: { file: 'thump_low.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -12 },
    ping_soft: { kind: 'oneshot', bus: 'ui', gain_db: 0, mom: -20, variants: [{ file: 'ping_soft_1.mp3' }, { file: 'ping_soft_2.mp3' }] },
    glitch_stut: { kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -13, variants: [{ file: 'glitch_stut_1.mp3' }, { file: 'glitch_stut_2.mp3' }] },
    static_drop: { file: 'static_drop.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -13 },
    cd_tick: { file: 'cd_tick.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -20 },
    whine_thin: { file: 'whine_thin.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24 },
    wrong_note: { kind: 'oneshot', bus: 'music', gain_db: 0, mom: -20, variants: [{ file: 'wrong_note_1.mp3' }, { file: 'wrong_note_2.mp3' }, { file: 'wrong_note_3.mp3' }] },
    // new real one-shots / beds for the director: sfx(name, {pos})
    phone_buzz: { file: 'phone_buzz.mp3', kind: 'oneshot', bus: 'actions', gain_db: 0, mom: -24 },   // a phone buzzing 3x on a wooden desk
    door_rattle: { file: 'door_rattle.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -22 },      // someone trying a locked door
    door_handle: { file: 'door_handle.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24 },      // a handle pressed slowly, released
    door_creak: { file: 'door_creak.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24 },        // an old door creaking open, 3 s
    whisper_bed: { file: 'whisper_bed.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -30 },      // ghostly whispers, no words, 15 s
    whisper_many: { file: 'whisper_many.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -28 },    // one woman whispering in 4 layers, 10 s
    // 赛博阴气 (js/yinqi.js), synthesized (art/v5/audio/v5_audio_agent/yinqi_build.py): 纸钱 rustle, faint burning paper, a hard hiss
    yq_rustle: { file: 'yq_rustle.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -27 },
    yq_burn: { file: 'yq_burn.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -29 },
    flame: { file: 'flame.mp3', kind: 'oneshot', bus: 'fx', gain_db: -4.0, mom: -25 },
    apex_wraith_shatter: { file: 'apex_wraith_shatter.mp3', kind: 'oneshot', bus: 'fx', gain_db: -1.5, mom: -16 },
    apex_bright_room_tone: { file: 'apex_bright_room_tone.mp3', kind: 'loop', bus: 'room', gain_db: -9.0, mom: -28 },
    yq_hiss: { file: 'yq_hiss.mp3', kind: 'oneshot', bus: 'fx', gain_db: 0, mom: -24 },
    // Ib fourth-wall blackout crawl & frame-brace walkout + D01-D08 branch foley + Tongzilou 314 cues
    ib_glass_palm_press: { file: 'ib_glass_palm_press.mp3', kind: 'oneshot', bus: 'fx', gain_db: -3.0, mom: -20 },
    ib_frame_grip_creak: { file: 'ib_frame_grip_creak.mp3', kind: 'oneshot', bus: 'fx', gain_db: -2.5, mom: -18 },
    ib_walkout_pan_steps: { file: 'ib_walkout_pan_steps.mp3', kind: 'oneshot', bus: 'fx', gain_db: -2.0, mom: -18 },
    taunt_cold_chuckle_breath: { file: 'taunt_cold_chuckle_breath.mp3', kind: 'oneshot', bus: 'fx', gain_db: -4.0, mom: -22 },
    dm_tape_snap_erase: { file: 'dm_tape_snap_erase.mp3', kind: 'oneshot', bus: 'fx', gain_db: -3.0, mom: -18 },
    leak_near_mic_breath: { file: 'leak_near_mic_breath.mp3', kind: 'oneshot', bus: 'fx', gain_db: -5.0, mom: -24 },
    lamp_tungsten_sizzle: { file: 'lamp_tungsten_sizzle.mp3', kind: 'oneshot', bus: 'actions', gain_db: -6.0, mom: -25 },
    paper_taut_snap_kick: { file: 'paper_taut_snap_kick.mp3', kind: 'oneshot', bus: 'actions', gain_db: -4.5, mom: -21 },
    tablemate_close_breath_loop: { file: 'tablemate_close_breath_loop.mp3', kind: 'loop', bus: 'fx', gain_db: -7.0, mom: -26 },
    safe314_corridor_muffled_loop: { file: 'safe314_corridor_muffled_loop.mp3', kind: 'loop', bus: 'fx', gain_db: -8.0, mom: -26 },
    safe314_spotlight_stinger: { file: 'safe314_spotlight_stinger.mp3', kind: 'oneshot', bus: 'fx', gain_db: -2.5, mom: -16 },
    safe314_track_disco: { file: 'safe314_track_disco.mp3', kind: 'loop', bus: 'music', gain_db: -5.0, mom: -18 },
    safe314_track_hiphop: { file: 'safe314_track_hiphop.mp3', kind: 'loop', bus: 'music', gain_db: -5.0, mom: -18 },
    safe314_track_electro: { file: 'safe314_track_electro.mp3', kind: 'loop', bus: 'music', gain_db: -5.0, mom: -18 },
    safe314_track_fortnite: { file: 'safe314_track_fortnite.mp3', kind: 'loop', bus: 'music', gain_db: -5.0, mom: -18 },
    decoy_door_muffled_pound: { file: 'decoy_door_muffled_pound.mp3', kind: 'oneshot', bus: 'fx', gain_db: -3.0, mom: -18 },
  };

  // ------------------------------------------------------------ state
  let ctx = null, started = false, graph = null;
  let manifest = null, manifestP = null;
  const raw = new Map();      // file -> Promise<ArrayBuffer>
  const decoded = new Map();  // file -> Promise<AudioBuffer|null>
  let decoderCtx = null;
  const want = { ambience: false, rain: true, far: false, muffle: false, cut: 'restore', bed: null, musicOn: true, volume: 1, vox: 1 };
  const ambi = { layers: [], gen: 0 };
  const lastVariant = {};

  // ------------------------------------------------------------ loading
  function getManifest() {
    if (manifestP) return manifestP;
    manifestP = fetch(url('data/sfx.json'), { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .catch((e) => { warn('data/sfx.json missing, using built-in list:', e.message); return FALLBACK; })
      .then((m) => {
        m.sounds = m.sounds || {};
        for (const k of Object.keys(EXTRA)) if (!m.sounds[k]) m.sounds[k] = EXTRA[k];
        manifest = m; return m;
      });
    return manifestP;
  }
  const entry = (name) => (manifest && manifest.sounds && manifest.sounds[name]) || null;

  function fetchRaw(f) {
    if (!raw.has(f)) {
      const u = new URL(f, url((manifest && manifest.base) || 'audio/sfx/')).href;
      raw.set(f, fetch(u).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status + ' ' + u))))
        .catch((e) => { warn('missing asset', f, e.message); return null; }));
    }
    return raw.get(f);
  }
  function decoder() {
    if (ctx) return ctx;
    if (!decoderCtx) {
      const O = root.OfflineAudioContext || root.webkitOfflineAudioContext;
      try { decoderCtx = O ? new O(1, 1, 44100) : null; } catch (e) { decoderCtx = null; }
    }
    return decoderCtx;
  }
  function decodeFile(f) {
    if (!decoded.has(f)) {
      decoded.set(f, fetchRaw(f).then((ab) => {
        if (!ab) return null;
        const d = decoder();
        if (!d) return null;
        return new Promise((res) => {
          try {
            const p = d.decodeAudioData(ab.slice(0), (b) => res(b), (e) => { warn('decode failed', f, e && e.message); res(null); });
            if (p && p.catch) p.catch(() => res(null));
          } catch (e) { warn('decode failed', f, e.message); res(null); }
        });
      }));
    }
    return decoded.get(f);
  }
  function filesOf(e) { return e ? (e.variants ? e.variants.map((v) => v.file) : e.file ? [e.file] : []) : []; }
  function load(name) {
    return getManifest().then(() => {
      const e = entry(name);
      if (!e) { warn('unknown sound', name); return null; }
      return Promise.all(filesOf(e).map(decodeFile)).then((bufs) => (bufs.some(Boolean) ? { e, bufs } : null));
    });
  }
  // what to fetch before the first gesture, in order
  // the hits go first so the first scream / sting / croak lands on its frame (fx audit)
  const PRELOAD_HITS = ['scream_hit', 'sting_hit', 'sting_screech', 'croak', 'croak_sting', 'thump_low', 'glitch_stut', 'static_drop', 'ping'];   // ping: bursts on the audio clock need it decoded
  const PRELOAD = [...PRELOAD_HITS, 'rain_distant', 'room_tone', 'lamp_hum', 'rain_window', 'rain_gutter', 'pen', 'ping', 'keys', 'page',
    'cup_down', 'chair', 'erase', 'gift', 'bell', 'thunder', 'realroom', 'drip',
    'pat', 'pound_heavy', 'pen_holder_tip', 'pen_roll_desk', 'pen_insert_cup', 'finger_desk_tap', 'corridor_iron_knock', 'paper_tear_pen', 'door_crack_long_breath', 'cloth_linen_rustle', 'chicken_phone', 'chicken_broken', 'whisper_quiz', 'cloth_drop', 'dialup', 'phone_drop', 'numbers', 'glitch_burst', 'kids_count', 'key_near', 'scream_tail', 'breath_in', 'pen_tap', 'ib_glass_palm_press', 'ib_frame_grip_creak', 'ib_walkout_pan_steps', 'taunt_cold_chuckle_breath', 'dm_tape_snap_erase', 'leak_near_mic_breath', 'lamp_tungsten_sizzle', 'paper_taut_snap_kick'];
  function preload() {
    getManifest().then(async () => {
      for (const n of PRELOAD) {
        const e = entry(n);
        if (!e) continue;
        await Promise.all(filesOf(e).map(decodeFile)).catch(() => null);
      }
    }).catch(() => null);
  }

  // ------------------------------------------------------------ graph
  function gainNode(v = 1, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function setP(param, v, t = 0.004) {
    if (!ctx) return;
    const now = ctx.currentTime;
    try {
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
      else { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); }
      if (t <= 0) param.setValueAtTime(v, now);
      else { param.linearRampToValueAtTime(v, now + t); param.setValueAtTime(v, now + t); }
    } catch (e) { try { param.value = v; } catch (e2) { /* ignore */ } }
  }
  function setF(param, v, tau = 0.015) {
    if (!ctx) return;
    const now = ctx.currentTime;
    try { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); param.setTargetAtTime(v, now, tau); }
    catch (e) { param.value = v; }
  }

  function buildGraph() {
    const G = {};
    G.master = gainNode(want.volume, ctx.destination);
    G.gate = gainNode(1, G.master);
    // her voice has its own path to the output (volume.js: the player's mute silences the room, not her; see api.volume)
    G.vox = gainNode(want.vox, ctx.destination);
    G.voice = gainNode(db(MIX.voiceDb), G.vox);
    G.vfx = gainNode(1, G.vox);       // her close / behind / machine voice: placed like fx, on the voice path
    G.fx = gainNode(1, G.master);        // 脚步、刺耳声：不走 gate，「全部安静」的时候也听得见
    G.duck = gainNode(1, G.gate);
    G.muffleGain = gainNode(1, G.duck);
    G.muffle = ctx.createBiquadFilter(); G.muffle.type = 'lowpass'; G.muffle.frequency.value = 20000; G.muffle.Q.value = 0.5;
    G.muffle.connect(G.muffleGain);
    G.stut = gainNode(1, G.muffle);      // glitch(): the live sound chopping when the picture glitches
    G.live = gainNode(db(MIX.bedDb), G.stut);
    G.vod = gainNode(1, G.gate);
    // rain: layers -> rain -> far lowpass -> on/off -> live
    G.rainOn = gainNode(want.rain ? 1 : 0, G.live);
    G.rainFar = ctx.createBiquadFilter(); G.rainFar.type = 'lowpass'; G.rainFar.frequency.value = 20000; G.rainFar.Q.value = 0.5;
    G.rainFar.connect(G.rainOn);
    G.rain = gainNode(1, G.rainFar);
    G.music = gainNode(want.musicOn ? 1 : 0, G.live);
    G.room = gainNode(1, G.live);
    G.actions = gainNode(1, G.live);
    G.ui = gainNode(1, G.live);
    G.realroom = gainNode(0, G.live);
    G.bed = gainNode(1, G.live);
    G.tap = ctx.createAnalyser(); G.tap.fftSize = 2048; G.tap.smoothingTimeConstant = 0; G.master.connect(G.tap);
    G.tapShort = ctx.createAnalyser(); G.tapShort.fftSize = 256; G.master.connect(G.tapShort); G.vox.connect(G.tap); G.vox.connect(G.tapShort);   // 5.8 ms window for level/zero checks   // test/debug meter, not routed out
    return G;
  }
  const BUS = (b) => (graph && graph[b]) || (graph && graph.actions);

  // ------------------------------------------------------------ start / unlock
  const GESTURES = ['pointerdown', 'pointerup', 'keydown', 'touchend', 'mousedown', 'click'];
  function onGesture(ev) {
    if (ev && ev.type === 'keydown' && ev.key === 'Escape') return;
    unlock();
  }
  function listen(on) {
    for (const t of GESTURES) {
      try { on ? root.addEventListener(t, onGesture, true) : root.removeEventListener(t, onGesture, true); } catch (e) { /* ignore */ }
    }
  }
  function chip(show) { try { WW.ui && WW.ui.live && WW.ui.live.soundChip && WW.ui.live.soundChip(show); } catch (e) { /* ignore */ } }

  function unlock() {
    try {
      if (!ctx) {
        const C = root.AudioContext || root.webkitAudioContext;
        if (!C) { warn('no Web Audio'); return Promise.resolve(false); }
        ctx = new C();
        graph = buildGraph();
        ctx.onstatechange = () => { if (ctx.state === 'running' && !started) onStarted(); };
      }
      if (ctx.state === 'running') { if (!started) onStarted(); return Promise.resolve(true); }
      const p = ctx.resume();
      return (p && p.then ? p : Promise.resolve()).then(() => {
        if (ctx.state === 'running' && !started) onStarted();
        return ctx.state === 'running';
      }).catch(() => false);
    } catch (e) { warn('unlock failed', e.message); return Promise.resolve(false); }
  }

  function onStarted() {
    started = true;
    chip(false);
    // keep a light listener so an OS/browser suspension is undone by the next gesture
    listen(false);
    for (const t of ['pointerdown', 'keydown', 'touchend']) root.addEventListener(t, () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => null); }, true);
    applyState();
    emit('audio:ready', { sampleRate: ctx.sampleRate });
    Promise.all(PRELOAD_HITS.map((n) => load(n).catch(() => null))).then(() => emit('audio:preloaded', { names: PRELOAD_HITS }));
    loadReal();
    setTimeout(() => { try { stepBank(ctx); climaxBank(ctx); } catch (e) { warn('step bank', e.message); } }, 1200);
    if (arc.want && arc.want !== arc.stage) setTimeout(() => arcStage(arc.want, { force: true }), 500);   // ~15 ms of synthesis, off the click
  }

  function applyState() {
    if (!started) return;
    setP(graph.rainOn.gain, want.rain ? 1 : 0, 0);
    setP(graph.music.gain, want.musicOn ? 1 : 0, 0);
    setMuffle(want.muffle, true);
    setFar(want.far, true);
    if (want.ambience) startAmbience();
    if (want.bed) startBed(want.bed);
    if (pen.wanted) pen.set(true);
    if (typing.wanted) typing.set(true);
    if (music.pending) { const p = music.pending; music.pending = null; musicApi.play(p.idx, p.opts); }
    if (want.cut !== 'restore') cut(want.cut);
  }

  // ------------------------------------------------------------ ambience
  const AMBI = ['rain_distant', 'rain_window', 'rain_gutter', 'room_tone', 'lamp_hum'];
  function loopSource(buf, e, bus, gainDb, randomPhase = true) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const [a, b] = e.loop || [0, buf.duration];
    src.loopStart = a; src.loopEnd = Math.min(b, buf.duration);
    const g = gainNode(db(gainDb), bus);
    src.connect(g);
    const off = randomPhase ? a + Math.random() * (src.loopEnd - a) : a;
    src.start(ctx.currentTime + 0.002, off);
    return { src, g, name: e.file };
  }
  function startAmbience() {
    if (!started) return;
    if (ambi.layers.length) return;
    const gen = ++ambi.gen;
    for (const n of AMBI) {
      load(n).then((r) => {
        if (!r || gen !== ambi.gen || !want.ambience || !r.bufs[0]) return;
        const bus = r.e.bus === 'room' ? graph.room : graph.rain;
        const L = loopSource(r.bufs[0], r.e, bus, r.e.gain_db);
        L.key = n;
        ambi.layers.push(L);
        if (want.far) applyFarLayer(L, true);
      });
    }
  }
  function stopAmbience() {
    ambi.gen++;
    for (const L of ambi.layers) { try { L.src.stop(); L.src.disconnect(); L.g.disconnect(); } catch (e) { /* ignore */ } }
    ambi.layers = [];
  }

  // ------------------------------------------------------------ far (end card: very distant rain + lamp hum)
  function applyFarLayer(L, on) {
    const e = entry(L.key) || {};
    const base = db(e.gain_db);
    if (L.key === 'rain_window' || L.key === 'rain_gutter') setP(L.g.gain, on ? 0 : base, 0.004);
    else if (L.key === 'rain_distant') setP(L.g.gain, on ? base * db(-7) : base, 0.004);
    else if (L.key === 'room_tone') setP(L.g.gain, on ? base * db(-6) : base, 0.004);
  }
  function setFar(on, quiet) {
    want.far = !!on;
    if (!started) return;
    setF(graph.rainFar.frequency, on ? MIX.farHz : 20000, 0.004);
    for (const L of ambi.layers) applyFarLayer(L, want.far);
  }

  // ------------------------------------------------------------ muffle (modal open)
  function setMuffle(on) {
    want.muffle = !!on;
    if (!started) return;
    setF(graph.muffle.frequency, on ? MIX.muffleHz : 20000, 0.015);
    setP(graph.muffleGain.gain, on ? db(MIX.muffleDb) : 1, 0.03);
  }

  // ------------------------------------------------------------ cuts
  const CUT_MUTE = ['music', 'rain', 'room', 'actions', 'bed'];
  let realroomSrc = null, gateTimer = null;
  let cutTok = 0;
  function cut(mode, ms) {
    mode = mode || 'restore';
    want.cut = mode;
    const tok = ++cutTok;
    if (mode === 'silence' && +ms > 0) setTimeout(() => { if (cutTok === tok && want.cut === 'silence') cut('restore'); }, +ms);
    if (!started) return;
    const G = graph;
    if (mode === 'silence') {
      // true digital zero: everything behind the gate, room tone and hum included
      setP(G.gate.gain, 0, 0.004);
      clearTimeout(gateTimer);
      gateTimer = setTimeout(() => { if (want.cut === 'silence') { try { G.gate.disconnect(); G.gate._off = true; } catch (e) { /* ignore */ } } }, 40);
      return;
    }
    if (G.gate._off) { try { G.gate.connect(G.master); } catch (e) { /* ignore */ } G.gate._off = false; }
    clearTimeout(gateTimer);
    if (mode === 'realroom') {
      for (const b of CUT_MUTE) setP(G[b].gain, 0, 0.004);
      setP(G.realroom.gain, 1, 0.004);
      setP(G.gate.gain, 1, 0.004);
      load('realroom').then((r) => {
        if (!r || want.cut !== 'realroom' || !r.bufs[0]) return;
        if (realroomSrc) return;
        realroomSrc = loopSource(r.bufs[0], r.e, G.realroom, r.e.gain_db, false);
      });
      return;
    }
    // restore
    if (realroomSrc) { try { realroomSrc.src.stop(); realroomSrc.g.disconnect(); } catch (e) { /* ignore */ } realroomSrc = null; }
    setP(G.realroom.gain, 0, 0.004);
    setP(G.music.gain, want.musicOn ? 1 : 0, 0.004);
    for (const b of ['rain', 'room', 'actions', 'bed']) setP(G[b].gain, 1, 0.004);
    setP(G.gate.gain, 1, 0.004);
  }

  // ------------------------------------------------------------ one-shots
  const ALIAS = { cup: 'cup_down', cupdown: 'cup_down', mug: 'cup_down', eraser: 'erase', chat: 'ping', msg: 'ping',
    pomodoro: 'bell', 'thunder_distant': 'thunder', 'page_turn': 'page' };
  let pingAt = [];   // scheduled play times (performance.now ms) of recent pings: the 70 ms throttle is by play time
  function sfx(name, opts = {}) {
    let n = String(name || '');
    let variant = opts.variant || opts.v;
    const m = n.match(/^(.*?)[_-]?(\d+)$/);
    if (m && !entry(n) && m[1]) { n = m[1]; variant = variant || +m[2]; }
    n = ALIAS[n] || n;
    if (n === 'key' || n === 'keys' || n === 'type') return key(opts);
    if (n === 'keys_short' || n === 'keys_long') return typing.burst(n === 'keys_long' ? 'long' : 'short', opts);
    if (!started) return null;
    if ((n === 'breath_in' || n === 'breath_out') && !breathTake({ breath: true }, 'sfx:' + n)) return null;
    if (n === 'ping') {   // two pings closer than 70 ms in play time = one; a burst scheduled ahead on the audio clock keeps every ping
      const now = performance.now(), at = now + 1000 * Math.max(0, +opts.delay || 0);
      pingAt = pingAt.filter((x) => x > now - 200);
      if (pingAt.some((x) => Math.abs(x - at) < 70)) return null;
      pingAt.push(at);
    }
    const when = ctx.currentTime + 0.002 + Math.max(0, +opts.delay || 0);
    let endRes;
    const handle = { ended: new Promise((r) => { endRes = r; }),
      stop() { this._stop = true; try { this.src && this.src.stop(); } catch (e) { /* ignore */ } endRes(false); } };
    load(n).then((r) => {
      if (!r || handle._stop) { endRes(false); return; }
      const vs = r.e.variants || [{ file: r.e.file }];
      let i;
      if (variant && vs[variant - 1]) i = variant - 1;
      else {
        i = Math.floor(Math.random() * vs.length);
        if (vs.length > 1 && i === lastVariant[n]) i = (i + 1 + Math.floor(Math.random() * (vs.length - 1))) % vs.length;
      }
      lastVariant[n] = i;
      const buf = r.bufs[i] || r.bufs.find(Boolean);
      if (!buf) { endRes(false); return; }
      const src = ctx.createBufferSource(); src.buffer = buf;
      if (opts.loop != null ? opts.loop : r.e.kind === 'loop') src.loop = true;
      if (opts.rate) src.playbackRate.value = opts.rate;
      const v = vs[i] || {};
      const g = gainNode(db((v.gain_db != null ? v.gain_db : r.e.gain_db) + (+opts.gain || 0)));
      let tail = g;
      if (opts.behind || opts.pos) {
        // placed in the player's room (HRTF), dry, never gated: {behind:true, dist, side} or {pos:{x,y,z}} in metres
        const pos = opts.pos ? Object.assign({ x: 0, y: 0, z: 0 }, opts.pos) : behindPos(opts);
        g.connect(placeChain(ctx, pos, BUS(opts.bus || 'fx')));
      } else {
        if (opts.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(opts.pan, -1, 1); g.connect(p); tail = p; }
        tail.connect(BUS(opts.bus || r.e.bus));
      }
      src.connect(g);
      src.onended = () => { endRes(!handle._stop); try { g.disconnect(); tail.disconnect(); } catch (e) { /* ignore */ } };
      src.start(Math.max(when, ctx.currentTime));
      handle.src = src;
    });
    return handle;
  }
  function thunder(opts = {}) {
    // distant, through a closed window; she doesn't like thunder, so it's never close or loud
    return sfx('thunder', { delay: opts.delay != null ? opts.delay : rnd(2.5, 6), gain: opts.gain || rnd(-3, 0), variant: opts.variant });
  }

  // ------------------------------------------------------------ grain players: pen (writing) and typing
  // Phrases of real writing/typing cut at quiet points, shuffled, pitch/gain jittered, so it never loops.
  function grainPlayer(sound, cfg) {
    const P = { wanted: false, on: false, sess: null, recent: [], fix: null, underruns: 0 };
    function delayFix(r) {
      if (P.fix != null) return P.fix;
      // same rule as the build: first sample above -50 dB of the whole sprite's peak
      const b = r.bufs[0]; const d = b.getChannelData(0);
      let pk = 0; const lim = Math.min(d.length, Math.floor(b.sampleRate * 1.5));
      for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > pk) pk = v; }
      const th = pk * Math.pow(10, -50 / 20); let i0 = 0;
      for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > th) { i0 = i; break; }
      P.fix = clamp(i0 / b.sampleRate - (r.e.lead || 0), -0.06, 0.12);
      if (Math.abs(P.fix) > 0.003) warn(sound, 'decoder offset', P.fix.toFixed(4), 's (corrected)');
      return P.fix;
    }
    function pick(segs) {
      let k, tries = 0;
      do { k = Math.floor(Math.random() * segs.length); } while (P.recent.includes(k) && tries++ < 12);
      P.recent.push(k); if (P.recent.length > Math.min(10, segs.length - 1)) P.recent.shift();
      return segs[k];
    }
    function startSession(r) {
      const s = { gate: gainNode(0, BUS('actions')), active: new Set(), next: 0, timer: null, r, first: true };
      setP(s.gate.gain, 1, 0.006);
      s.next = ctx.currentTime + 0.003;
      const fix = delayFix(r);
      const tick = () => {
        if (P.sess !== s || !P.on) return;
        const look = document.hidden ? 1.8 : 0.4;
        const now = ctx.currentTime;
        if (s.next < now) { if (!s.first) P.underruns++; s.next = now + 0.003; }   // schedule ran dry (throttled timers)
        while (s.next < now + look) {
          const seg = pick(r.e.segs);
          const rate = cfg.rate();
          const src = ctx.createBufferSource(); src.buffer = r.bufs[0]; src.playbackRate.value = rate;
          const g = gainNode(db(r.e.gain_db + cfg.jitterDb()), s.gate);
          src.connect(g);
          let off = seg[0] + fix, dur = seg[1];
          if (s.first && cfg.enterMid) { const cut = dur * rnd(0, 0.35); off += cut; dur -= cut; }   // hand already moving
          s.first = false;
          try { src.start(s.next, Math.max(0, off), dur); } catch (e) { break; }
          s.active.add(src);
          src.onended = () => { s.active.delete(src); try { g.disconnect(); } catch (e) { /* ignore */ } };
          s.next += dur / rate + cfg.gap();
        }
        s.timer = setTimeout(tick, document.hidden ? 450 : 90);
      };
      P.sess = s;
      tick();
      return s;
    }
    function endSession(s) {
      if (!s) return;
      clearTimeout(s.timer);
      setP(s.gate.gain, 0, 0.008);
      const t = ctx.currentTime + 0.012;
      for (const src of s.active) { try { src.stop(t); } catch (e) { /* ignore */ } }
      setTimeout(() => { try { s.gate.disconnect(); } catch (e) { /* ignore */ } }, 200);
    }
    P.delayFix = delayFix;
    P.set = (on) => {
      on = !!on;
      P.wanted = on;
      if (!started) return;
      if (on === P.on) return;
      P.on = on;
      if (!on) { endSession(P.sess); P.sess = null; return; }
      load(sound).then((r) => {
        if (!r || !r.bufs[0] || !P.on || P.sess) return;
        if (!r.e.segs || !r.e.segs.length) { warn(sound, 'has no segments'); return; }
        P.sess = startSession(r);
      });
    };
    return P;
  }
  const pen = grainPlayer('pen', {
    rate: () => rnd(0.95, 1.06),
    jitterDb: () => rnd(-2.5, 2),
    // short lifts only: a long silence while the hand writes would blunt the one deliberate early stop
    gap: () => (Math.random() < 0.05 ? rnd(0.22, 0.38) : Math.exp(rnd(Math.log(0.02), Math.log(0.2)))),
    enterMid: true,
  });
  const typing = grainPlayer('keys', {
    rate: () => rnd(0.96, 1.05),
    jitterDb: () => rnd(-2, 1.5),
    gap: () => (Math.random() < 0.15 ? rnd(0.35, 0.8) : rnd(0.07, 0.3)),
    enterMid: false,
  });
  typing.burst = (len, opts = {}) => {
    if (!started) return null;
    load('keys').then((r) => {
      if (!r || !r.bufs[0] || !r.e.segs) return;
      const segs = r.e.segs.filter((s) => (len === 'long' ? s[1] >= 1.4 : s[1] < 1.4));
      const seg = (segs.length ? segs : r.e.segs)[Math.floor(Math.random() * (segs.length || r.e.segs.length))];
      const src = ctx.createBufferSource(); src.buffer = r.bufs[0];
      const g = gainNode(db(r.e.gain_db + (+opts.gain || 0)), BUS('actions'));
      src.connect(g); src.onended = () => g.disconnect();
      src.start(ctx.currentTime + 0.002, Math.max(0, seg[0] + typing.delayFix(r)), seg[1]);
    });
    return true;
  };
  let lastKey = -1;
  // key({gain, near, room, side}). Two keyboards:
  //   her keyboard, in the stream (stage typing, her Enter): actions bus, through her mic. bindStage passes {room:true}.
  //   a key pressed right beside YOU, just behind your shoulder (the input box typing by itself): dry, HRTF, fx bus,
  //   so it is heard through cut('silence'). Default while WW.climax.running; force either way with {near:true|false}.
  function key(opts = {}) {
    if (!started) return null;
    const near = opts.near != null ? !!opts.near : (!opts.room && !!(WW.climax && WW.climax.running));
    if (near) {
      nearKeys().then((K) => { if (K) { keyNearOn(ctx, graph.fx, K, opts, ctx.currentTime + 0.002); emit('audio:key', { near: true }); } });
      return true;
    }
    load('keys').then((r) => {
      if (!r || !r.bufs[0] || !r.e.ticks || !r.e.ticks.length) return;
      let k = Math.floor(Math.random() * r.e.ticks.length);
      if (k === lastKey) k = (k + 1) % r.e.ticks.length;
      lastKey = k;
      const t = r.e.ticks[k];
      const src = ctx.createBufferSource(); src.buffer = r.bufs[0]; src.playbackRate.value = rnd(0.96, 1.05);
      const g = gainNode(db((r.e.tick_gain_db != null ? r.e.tick_gain_db : r.e.gain_db) + rnd(-2, 1) + (+opts.gain || 0)), BUS('actions'));
      src.connect(g); src.onended = () => g.disconnect();
      src.start(ctx.currentTime + 0.001, Math.max(0, t[0] + typing.delayFix(r)), t[1]);
    });
    return true;
  }

  // ------------------------------------------------------------ white-noise beds (点播)
  let bedSrc = null;
  function startBed(name) {
    const n = name && !String(name).startsWith('bed_') ? 'bed_' + name : name;
    if (bedSrc) { try { bedSrc.src.stop(); bedSrc.g.disconnect(); } catch (e) { /* ignore */ } bedSrc = null; }
    if (!n || n === 'bed_rain') return;            // 雨 = the room's own rain
    load(n).then((r) => {
      if (!r || !r.bufs[0] || want.bed !== name) return;
      bedSrc = loopSource(r.bufs[0], r.e, graph.bed, r.e.gain_db);
    });
  }

  // ------------------------------------------------------------ music (media element, tape-like rate)
  const STUB = {
    now: [['rainy_tuesday', '下雨的周二'], ['hot_cocoa', '热可可'], ['set_three', '第3套'], ['wrong_notes', '错题本'],
      ['desk_lamp', '台灯'], ['nine_pm', '21:00'], ['five_more', '还有五分钟'], ['good_night', '明天见']],
    break: [['break_rest', '休息一下'], ['break_water', '去倒杯水']],
  };
  const music = {
    lists: null, listName: 'now', idx: -1, el: null, node: null, trackGain: null, loopOn: false, stopAfter: false,
    rateNow: 1, rateTarget: 1, rateFrom: 1, rateT0: 0, rateDur: 0, rateTimer: null, titles: {}, errors: 0, playing: false,
    pending: null, listsP: null,
  };
  const assumedLufs = (t) => (MIX.musicAssumed[t.era] != null ? MIX.musicAssumed[t.era] : -18);
  function normTrack(t, era) {
    const e = (t.era || era || 'now').toLowerCase();
    let f = t.file || t.src || t.url || (t.id ? t.id + '.mp3' : '');
    if (f && !/^(\.\/|\/|https?:|blob:|data:|audio\/)/.test(f)) f = 'audio/music/' + (f.includes('/') ? '' : e + '/') + f;
    return { id: t.id || f, title: t.title || t.name || t.id || '', era: e, duration: t.duration || t.dur || 0, file: f,
      lufs: t.lufs != null ? t.lufs : (t.loudness != null ? t.loudness : null), gain_db: t.gain_db || 0 };
  }
  function parseMusic(j) {
    const out = {};
    const add = (t, era) => { const n = normTrack(t, era); const k = n.era === 'piano' || n.era === 'live' ? 'now' : n.era; (out[k] = out[k] || []).push(n); };
    if (Array.isArray(j)) j.forEach((t) => add(t));
    else if (j && typeof j === 'object') {
      const src = j.playlists || j.lists || j;
      if (Array.isArray(j.tracks)) j.tracks.forEach((t) => add(t));
      for (const k of Object.keys(src)) if (Array.isArray(src[k]) && k !== 'tracks') src[k].forEach((t) => add(t, k));
    }
    return out;
  }
  function stubLists() {
    const o = {};
    for (const k of Object.keys(STUB)) o[k] = STUB[k].map(([id, title]) => normTrack({ id, title, era: k, file: 'audio/music/' + k + '/' + id + '.mp3' }));
    return o;
  }
  function getLists() {
    if (music.listsP) return music.listsP;
    music.listsP = fetch(url('data/music.json'), { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((j) => { const l = parseMusic(j); if (!l.now || !l.now.length) throw new Error('no "now" playlist'); return l; })
      .catch((e) => { warn('data/music.json not usable (' + e.message + '), using stub playlist'); return stubLists(); })
      .then((l) => { if (!music.lists) music.lists = l; return music.lists; });
    return music.listsP;
  }
  function musicEl() {
    if (music.el) return music.el;
    const el = new Audio();
    el.preload = 'auto';
    el.preservesPitch = false; el.mozPreservesPitch = false; el.webkitPreservesPitch = false;
    el.addEventListener('ended', onTrackEnded);
    el.addEventListener('error', () => {
      if (!el.getAttribute('src')) return;
      warn('music track failed:', el.getAttribute('src'));
      music.errors++;
      const L = curList();
      if (music.playing && L.length && music.errors < L.length) setTimeout(() => musicApi.next(), 400);
      else { music.playing = false; }
    });
    el.addEventListener('playing', () => { music.errors = 0; });
    music.el = el;
    try {
      music.node = ctx.createMediaElementSource(el);
      music.trackGain = gainNode(1, graph.music);
      // 畸变用的一段链：高通（变薄、变尖）→ 峰值（刺耳）→ 失真程度可调 → 音量（断一下、低一截）
      music.hp = ctx.createBiquadFilter(); music.hp.type = 'highpass'; music.hp.frequency.value = 10; music.hp.Q.value = 0.7;
      music.pk = ctx.createBiquadFilter(); music.pk.type = 'peaking'; music.pk.frequency.value = 3200; music.pk.Q.value = 1.2; music.pk.gain.value = 0;
      music.fragG = gainNode(1, music.trackGain);     // the arc's fragment gate (stage 4), after every distortion
      music.dGain = gainNode(1, music.fragG);
      music.shaper = ctx.createWaveShaper(); music.shaper.oversample = '4x';     // no curve = clean pass-through
      music.node.connect(music.hp); music.hp.connect(music.pk); music.pk.connect(music.shaper); music.shaper.connect(music.dGain);
    } catch (e) { warn('media element routing failed', e.message); }
    return el;
  }
  const curList = () => (music.lists && music.lists[music.listName]) || [];
  function trackInfo() {
    const L = curList(); const t = L[music.idx];
    if (!t) return { title: '', idx: -1, total: L.length, list: music.listName, playing: false };
    const key = music.listName + ':' + music.idx;
    return { title: music.titles[key] != null ? music.titles[key] : t.title, idx: music.idx, total: L.length, id: t.id,
      list: music.listName, playing: music.playing, loop: music.loopOn, rate: music.rateNow };
  }
  // the music's distortion stage: 0 = clean (no curve), 1 = a broken speaker. Asymmetric tanh, oversampled.
  const driveCurves = new Map();
  const musicCrush = (() => { const N = 4096, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N / 2) - 1; cv[i] = Math.round(x * 12) / 12; } return cv; })();   // 12 steps a side, no gain
  function musicDrive(k, mode) {
    if (!music.shaper) return;
    if (mode === 'crush') { music.shaper.curve = musicCrush; return; }
    k = clamp(+k || 0, 0, 1);
    if (k < 0.02) { music.shaper.curve = null; return; }
    const q = Math.round(k * 20) / 20;
    if (!driveCurves.has(q)) {
      const N = 2048, cv = new Float32Array(N), d = 1 + q * 14, b = 0.06 * q, tb = Math.tanh(d * b), slope = d * (1 - tb * tb);
      for (let i = 0; i < N; i++) { const x = i / (N / 2) - 1; cv[i] = (Math.tanh(d * (x + b)) - tb) / slope; }   // unity gain for small signals: it distorts, it does not get louder
      driveCurves.set(q, cv);
    }
    music.shaper.curve = driveCurves.get(q);
  }
  // a click on the music bus (needle jump, buffer repeat, a tape clunk) and a short hole in the music
  function musicTick(gainDb, hole) {
    const ck = realPick('cd_tick');
    if (ck) {
      const t = ctx.currentTime; oneShot(ctx, ck, t, db(gainDb - 4), graph.music, 0.9 + Math.random() * 0.2);
      if (hole && music.dGain) { const p = music.dGain.gain, v = p.value; try { p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(0, t + 0.003); p.setValueAtTime(0, t + hole); p.linearRampToValueAtTime(v, t + hole + 0.004); } catch (e) { /* ignore */ } }
      return;
    }
    const t = ctx.currentTime, sr = ctx.sampleRate, n = Math.floor(sr * 0.012), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.0015)) + (i < 3 ? 0.8 : 0);
    const s2 = ctx.createBufferSource(); s2.buffer = b; const g = gainNode(db(gainDb), graph.music); s2.connect(g); s2.start(t); s2.onended = () => g.disconnect();
    if (hole && music.dGain) { const p = music.dGain.gain, v = p.value; try { p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(0, t + 0.003); p.setValueAtTime(0, t + hole); p.linearRampToValueAtTime(v, t + hole + 0.004); } catch (e) { /* ignore */ } }
  }
  function applyRate(r) {
    music.rateNow = r;
    const el = music.el; if (!el) return;
    const rr = r * (music.detune || 1) * (bedRate.cur || 1);
    try { el.defaultPlaybackRate = rr; el.playbackRate = rr; } catch (e) { /* ignore */ }
  }
  // tracks whose title names a time of day only play near it: 「21:00」 (nine_pm) only 19:00-02:00 local time
  const TRACK_HOURS = { nine_pm: (h) => h >= 19 || h < 2 };
  const trackOk = (t) => { const f = t && TRACK_HOURS[t.id]; return !f || f(new Date().getHours()); };
  function startTrack(i) {
    const L = curList();
    if (!L.length) return;
    const step = i < music.idx ? -1 : 1;
    for (let k = 0; k < L.length && !trackOk(L[((i % L.length) + L.length) % L.length]); k++) i += step;
    music.idx = ((i % L.length) + L.length) % L.length;
    const t = L[music.idx];
    const el = musicEl();
    if (music.trackGain) {
      const lufs = t.lufs != null ? t.lufs : assumedLufs(t);
      music.trackGain.gain.value = db(MIX.musicTarget - lufs + (t.gain_db || 0));
    }
    el.src = url(t.file);
    applyRate(music.rateNow);
    el.preservesPitch = false; el.mozPreservesPitch = false; el.webkitPreservesPitch = false;
    music.playing = true;
    const p = el.play();
    if (p && p.catch) p.catch((e) => { if (e && e.name !== 'AbortError') warn('music play blocked:', e.message); });
    emit('music:track', trackInfo());
  }
  function onTrackEnded() {
    if (music.stopAfter) {
      music.stopAfter = false; music.playing = false;
      emit('music:ended', trackInfo());
      return;
    }
    if (music.loopOn) {
      const el = music.el; el.currentTime = 0; applyRate(music.rateNow);
      const p = el.play(); if (p && p.catch) p.catch(() => null);
      emit('music:loop', trackInfo());
      return;
    }
    if (music.nextList && music.lists && music.lists[music.nextList]) {
      music.listName = music.nextList; music.nextList = null;
      startTrack(Math.floor(Math.random() * music.lists[music.listName].length));
      return;
    }
    musicApi.next();
  }
  const musicApi = {
    play(idx, opts = {}) {
      if (typeof idx === 'object' && idx) { opts = idx; idx = opts.idx; }
      if (!started) { music.pending = { idx, opts }; getLists(); return trackInfo(); }
      getLists().then(() => {
        if (opts.list && music.lists[opts.list]) music.listName = opts.list;
        else if (opts.list) warn('no playlist', opts.list);
        music.stopAfter = false;
        startTrack(idx == null ? Math.max(0, music.idx) : idx);
      });
      return trackInfo();
    },
    next() { if (!started || !music.lists) return musicApi.play(music.idx + 1); music.stopAfter = false; startTrack(music.idx + 1); return trackInfo(); },
    prev() { if (!started || !music.lists) return trackInfo(); startTrack(music.idx - 1); return trackInfo(); },
    stop() { music.pending = null; music.stopAfter = false; music.playing = false; if (music.el) { try { music.el.pause(); } catch (e) { /* ignore */ } } },
    pause() { if (music.el) { music.el.pause(); music.pausedAt = performance.now(); } },
    // after a pause (a peak framed by silence) the music comes back slightly changed: a few seconds further on, a
    // touch flatter, and it fades in rather than starting on the beat. resume({same:true}) for the plain old resume.
    resume(o = {}) {
      const el = music.el; if (!el || !music.playing) return;
      if (!o.same && music.pausedAt) {
        try { if (el.duration && isFinite(el.duration)) el.currentTime = (el.currentTime + 3 + Math.random() * 9) % Math.max(1, el.duration - 2); } catch (e) { /* ignore */ }
        music.detune = Math.max(0.955, (music.detune || 1) * (0.988 - Math.random() * 0.006));
        try { el.playbackRate = music.rateNow * music.detune * (bedRate.cur || 1); } catch (e) { /* ignore */ }
        if (started && music.dGain) { const p = music.dGain.gain, t = ctx.currentTime, v = p.value || 1; try { p.cancelScheduledValues(t); p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + 1.6); } catch (e) { /* ignore */ } }
      }
      music.pausedAt = 0;
      el.play().catch(() => null);
    },
    loop(on) { music.loopOn = !!on; emit('music:loopmode', { loop: music.loopOn }); return music.loopOn; },
    // rate(0.97) lowers speed and pitch together, like tape. rate(r, {over: 60}) ramps there over 60 s.
    rate(r, opts = {}) {
      r = clamp(+r || 1, 0.5, 2);
      clearInterval(music.rateTimer);
      const over = +opts.over || 0;
      if (!over) { applyRate(r); return r; }
      music.rateFrom = music.rateNow; music.rateTarget = r; music.rateT0 = performance.now(); music.rateDur = over * 1000;
      music.rateTimer = setInterval(() => {
        const k = clamp((performance.now() - music.rateT0) / music.rateDur, 0, 1);
        applyRate(music.rateFrom + (music.rateTarget - music.rateFrom) * k);
        if (k >= 1) clearInterval(music.rateTimer);
      }, 250);
      return r;
    },
    // 畸变（第三段起偶尔，第四段越来越多）：
    //   wow：磁带抖一下（音高忽高忽低几秒）  skip：跳针（往回跳一小截）  stutter：一句话卡住反复几遍
    //   thin：变薄变尖（0..1）               drop：断半秒，回来低一截        crackle：底噪和咔哒声（秒数）
    distort(kind, o = {}) {
      const el = music.el; if (!started || !el) return;
      const t = ctx.currentTime;
      if (kind === 'wow') {
        // real wow: the speed swings irregularly (two slow sines + a 12 Hz flutter) and the tape saturates while it does
        const base = music.rateNow, dur = (o.sec || 3) * 1000, depth = (o.depth || 0.012) * 1.7, t0 = performance.now(), hz = o.hz || 1.6;
        clearInterval(music.wowT); musicDrive(0.25);
        music.wowT = setInterval(() => {
          const k = (performance.now() - t0) / dur; if (k >= 1) { clearInterval(music.wowT); applyRate(base); musicDrive(music.thinK * 0.45); return; }
          const s2 = (performance.now() - t0) / 1000, env = Math.sin(Math.PI * k);
          const m = 0.7 * Math.sin(2 * Math.PI * hz * s2) + 0.3 * Math.sin(2 * Math.PI * hz * 2.37 * s2 + 1.3) + 0.08 * Math.sin(2 * Math.PI * 12 * s2);
          try { el.playbackRate = base * (1 + depth * env * m); } catch (e) { /* ignore */ }
        }, 30);
      } else if (kind === 'skip') {
        musicTick(-14, 0.03);                                     // the needle / buffer jumping: a click and a hole
        setTimeout(() => { try { el.currentTime = Math.max(0, el.currentTime - (o.back || 0.38)); } catch (e) { /* ignore */ } }, 12);
      } else if (kind === 'stutter') {
        // a digital buffer stuck on one slice: every repeat clicks, and each pass is a little more broken
        const len = o.len || 0.6, n = o.n || 4; let i = 0; const from = el.currentTime;
        clearInterval(music.stuT);
        music.stuT = setInterval(() => {
          if (++i > n) { clearInterval(music.stuT); musicDrive(music.thinK * 0.45); return; }
          musicTick(-16, 0.022); musicDrive(Math.min(0.75, 0.18 + i * 0.12));
          setTimeout(() => { try { el.currentTime = from; } catch (e) { /* ignore */ } }, 8);
        }, len * 1000);
      } else if (kind === 'thin') {
        const k = clamp(+o.amount || 0, 0, 1); music.thinK = k;
        setP(music.hp.frequency, 10 + k * k * 1400, 1.5);
        setP(music.pk.gain, k * 10, 1.5);
        musicDrive(k * 0.45);                                     // thin, sharp AND gritty
      } else if (kind === 'drop') {
        // tape stop: the pitch dives and the level falls in 0.25 s, a dead hole, then it comes back lower with a clunk
        const base = music.rateNow, ms = o.ms || 500, t0 = performance.now();
        clearInterval(music.dropT);
        music.dropT = setInterval(() => {
          const k = Math.min(1, (performance.now() - t0) / 250);
          try { el.playbackRate = Math.max(0.25, base * (1 - 0.72 * k * k)); } catch (e) { /* ignore */ }
          if (k >= 1) clearInterval(music.dropT);
        }, 20);
        musicDrive(0.5);
        try { const p = music.dGain.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setValueAtTime(p.value, t + 0.12); p.exponentialRampToValueAtTime(0.001, t + 0.26); p.setValueAtTime(0, t + 0.27); } catch (e) { /* ignore */ }
        setTimeout(() => {
          clearInterval(music.dropT); applyRate(base); musicDrive(music.thinK * 0.45);
          musicTick(-12, 0.04);
          setP(music.dGain.gain, db(o.after != null ? o.after : -7), 0.012);
        }, Math.max(300, ms));
      } else if (kind === 'crackle') {
        const sec = o.sec || 6, buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
          d[i] = (Math.random() * 2 - 1) * 0.014;
          if (Math.random() < 0.0012) { const a = (Math.random() * 2 - 1) * (Math.random() < 0.15 ? 1 : 0.55); for (let j = 0; j < 12 && i + j < d.length; j++) d[i + j] += a * Math.exp(-j / 3); }
        }
        const src = ctx.createBufferSource(); src.buffer = buf; const g = gainNode(db(o.gain || -10), graph.music); src.connect(g); src.start(); src.stop(ctx.currentTime + sec);
      } else if (kind === 'reset') {
        clearInterval(music.wowT); clearInterval(music.stuT); clearInterval(music.dropT); music.thinK = 0;
        setP(music.hp.frequency, 10, 0.5); setP(music.pk.gain, 0, 0.5); setP(music.dGain.gain, 1, 0.3); musicDrive(0);
      }
    },
    // let the current track (or loop pass) finish, then stop and emit music:ended
    stopAfterCurrent() { music.stopAfter = true; if (!music.playing) { music.stopAfter = false; emit('music:ended', trackInfo()); } },
    current: trackInfo,
    setEnabled(b) { want.musicOn = !!b; if (started && want.cut !== 'realroom') setP(graph.music.gain, want.musicOn ? 1 : 0, 0.004); },
    // replace a playlist (e.g. the aftermath list); tracks: [{title, file, lufs?}]
    setPlaylist(name, tracks) {
      if (Array.isArray(name)) { tracks = name; name = 'now'; }
      music.lists = music.lists || {};
      music.lists[name] = (tracks || []).map((t) => normTrack(t, name));
      if (!music.listsP) music.listsP = Promise.resolve(music.lists);
    },
    retitle(idx, title, list) { music.titles[(list || music.listName) + ':' + idx] = title; if (idx === music.idx) emit('music:track', trackInfo()); },
    lists() { return getLists(); },
    stage(n, o) { return arcStage(n, o); },
    arc() { return { stage: arc.stage, calm: arc.calm, frag: !!arc.frag, drones: Object.keys(arc.drones).filter((k) => arc.drones[k].on), list: music.listName, next: music.nextList, detune: music.detune || 1, log: arc.log.slice(-10),
      odd: { due: Math.round(odd.due), at: odd.acc, count: odd.count, cap: odd.cap, on: !!odd.iv, log: odd.log.slice(-6) },
      wrong: { due: Math.round(wrong.due), at: wrong.acc, on: !!wrong.iv, busy: wrong.busy, pen: !!wrong.penArmed, clock: wrong.clock ? wrong.clock.left : 0, log: wrong.log.slice(-6) } }; },
    position() { const el = music.el; return el ? { t: el.currentTime || 0, dur: el.duration || 0 } : { t: 0, dur: 0 }; },
  };

  // ------------------------------------------------------------ sources: AudioBuffer | ArrayBuffer | Blob | url | manifest name
  function bufferOf(srcIn, c = ctx) {
    if (srcIn && typeof srcIn === 'object' && 'getChannelData' in srcIn) return Promise.resolve(srcIn);
    if (typeof srcIn === 'string' && /^[a-z0-9_]+$/i.test(srcIn) && c === ctx) {
      return load(srcIn).then((r) => (r && r.bufs.find(Boolean)) || Promise.reject(new Error('unknown sound ' + srcIn)));
    }
    let abP;
    if (srcIn instanceof ArrayBuffer) abP = Promise.resolve(srcIn);
    else if (root.Blob && srcIn instanceof Blob) abP = srcIn.arrayBuffer();
    else if (typeof srcIn === 'string') abP = fetch(new URL(srcIn, BASE).href).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))));
    else return Promise.reject(new Error('unsupported source'));
    return abP.then((ab) => new Promise((res, rej) => {
      const p = c.decodeAudioData(ab.slice(0), res, rej); if (p && p.catch) p.catch(rej);
    }));
  }
  const coarse = () => { try { return !!(root.navigator?.vibrate && matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } };
  const buzz = (ms) => { if (coarse()) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } };

  // ------------------------------------------------------------ 3D placement in the PLAYER's room (HRTF)
  // Listener at the origin, Web Audio default orientation (facing -z): +x right, +y up, +z BEHIND, metres.
  // The floor is about 1.1 m under a seated listener's ears. Level is ours (rolloff 0), the panner only does direction.
  // HRTF works on speakers too, just weaker; with headphones "behind" is behind.
  function setPos(p, x, y, z) {
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
  }
  function placeChain(c, pos, out, o = {}) {
    const x = pos.x || 0, y = pos.y || 0, z = pos.z || 0, d = Math.max(1e-3, Math.hypot(x, y, z));
    const head = c.createGain(); let tail = head;
    if (z > 0.05) {     // behind: a little less top end (pinna shadow), so it never reads as "in front"
      const hs = c.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 4500; hs.gain.value = -4 * Math.min(1, z / d + 0.15);
      tail.connect(hs); tail = hs;
    }
    if (d < 0.9 && o.proximity !== false) {   // within arm's reach: proximity lift
      const ls = c.createBiquadFilter(); ls.type = 'lowshelf'; ls.frequency.value = 220; ls.gain.value = 3.5 * (0.9 - d) / 0.9;
      tail.connect(ls); tail = ls;
    }
    if (c.createPanner) {
      const p = c.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.maxDistance = 10000; p.rolloffFactor = 0;
      p.coneInnerAngle = 360; p.coneOuterAngle = 360;
      try { p.channelCount = 1; p.channelCountMode = 'explicit'; } catch (e) { /* ignore */ }
      setPos(p, x, y, z);
      tail.connect(p); p.connect(out);
    } else if (c.createStereoPanner) {
      const sp = c.createStereoPanner(); sp.pan.value = clamp(x / Math.max(0.3, Math.hypot(x, z)), -1, 1) * 0.85;
      tail.connect(sp); sp.connect(out);
    } else tail.connect(out);
    return head;
  }
  // Directly behind you, slightly off-centre (azimuth about 170 or 190 degrees) so it does not collapse into the middle
  // of the head. {dist: metres (0.5), side: 'left'|'right' (random), x/y/z to override}
  function behindPos(o = {}) {
    const dist = o.dist != null ? Math.max(0.15, +o.dist) : 0.5;
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    return { x: o.x != null ? +o.x : side * Math.max(0.07, dist * 0.2), y: o.y != null ? +o.y : 0.12, z: o.z != null ? +o.z : dist };
  }
  // core, usable on any context (the live one or an OfflineAudioContext for tests)
  function behindOn(c, out, buf, o = {}) {
    const pos = o.pos || behindPos(o);
    const d = Math.hypot(pos.x, pos.y, pos.z);
    const g = c.createGain(); g.gain.value = db((+o.gain || 0) + 1.5) * clamp(0.5 / Math.max(d, 1e-3), 0.15, 1.25);
    g.connect(placeChain(c, pos, out));
    const src = c.createBufferSource(); src.buffer = buf;
    return { src, g, pos };
  }
  // Breaths are opt-in only and rare (the player heard an inhale before every name call): a line gets her in-breath only
  // with {breath: true | 1|2|3}, and every breath sound this file makes (in-breath before a line, the approach's breath
  // by your ear, sent()'s breath, the peek hold, sfx('breath_in'|'breath_out')) shares one budget: at most one per story
  // stage. Asked for twice in a stage, the second is silently skipped ('audio:breath' {skipped:true}).
  // Meant for the scripted close-behind moments only: the climax whisper, the peek hold, the approach.
  let breathSpent = null;
  function breathStageKey() {
    try { const d = WW.director, s = d && typeof d.stage === 'function' ? d.stage() : null; if (s != null) return 's' + s; } catch (e) { /* ignore */ }
    return 'a' + ((typeof arc !== 'undefined' && arc.stage) || 0);
  }
  function breathTake(o, why) {
    const b = o && o.breath;
    if (!(b === true || (typeof b === 'number' && b > 0))) return false;
    const k = breathStageKey();
    if (breathSpent === k) { emit('audio:breath', { why, stage: k, skipped: true }); return false; }
    breathSpent = k; emit('audio:breath', { why, stage: k }); return true;
  }
  // A line never starts with a breath of its own either: TTS clips sometimes come with an inhale in front. Same rule as
  // the TTS service's gate (art/v5/audio/v5_audio_agent/breath_gate.py), on 20 ms frames against the loudest one;
  // voiced = within 20 dB of the peak and < 6 % zero crossings (breaths sit at 10-15 %, fricatives higher):
  // unvoiced sound starting 220 ms+ before the first voiced frame -> cut to 100 ms before the voicing (a consonant is
  // shorter; a whispered line has no voiced frame and is left alone); an unvoiced blob, a gap of 50 ms+ below top-32 dB,
  // then the voice (inside the first second) -> cut 20 ms before the gap ends.
  function headCut(buf) {
    const sr = buf.sampleRate, d = buf.getChannelData(0), w = Math.round(0.02 * sr), h = Math.round(0.01 * sr);
    const n = Math.min(Math.floor((d.length - w) / h) + 1, Math.round(1.6 * sr / h));
    if (n < 10) return 0;
    const dbs = new Float32Array(n), zc = new Float32Array(n); let top = -200;
    for (let i = 0; i < n; i++) {
      let e = 0, z = 0;
      for (let j = i * h, J = j + w; j < J; j++) { e += d[j] * d[j]; if (j > i * h && (d[j] < 0) !== (d[j - 1] < 0)) z++; }
      dbs[i] = 10 * Math.log10(Math.max(e / w, 1e-20)); zc[i] = z / w * (sr / 24000); if (dbs[i] > top) top = dbs[i];   // crossings per sample at 24 kHz
    }
    const voiced = (i) => dbs[i] > top - 20 && zc[i] < 0.06;
    let sAny = -1, v0 = -1;
    for (let i = 0; i < n; i++) { if (sAny < 0 && dbs[i] > top - 45) sAny = i; if (voiced(i)) { v0 = i; break; } }
    if (sAny < 0 || v0 < 0) return 0;
    let cut = v0 - sAny >= 22 ? v0 - 10 : -1, run = 0;
    for (let j = sAny, lim = Math.min(n, sAny + Math.round(sr / h)); j < lim; j++) {
      if (dbs[j] < top - 32) { run++; continue; }
      if (run >= 5 && j - run > sAny) { let any = false; for (let i = sAny; i < j - run; i++) if (voiced(i)) { any = true; break; } if (!any) cut = j - 2; break; }
      run = 0;
      if (voiced(j)) break;
    }
    const at = cut * h;
    return at > 0.02 * sr ? at : 0;
  }
  function noBreathHead(buf) {
    if (!buf || !ctx) return buf;
    const at = headCut(buf); if (!at) return buf;
    const sr = buf.sampleRate, pad = Math.round(0.05 * sr), f = Math.round(0.01 * sr), ch = buf.numberOfChannels;
    const out = ctx.createBuffer(ch, pad + buf.length - at, sr);
    for (let c = 0; c < ch; c++) { const a = buf.getChannelData(c), b = out.getChannelData(c); for (let i = at; i < a.length; i++) b[pad + i - at] = a[i] * Math.min(1, (i - at) / f); }
    emit('audio:breathTrim', { cut: +(at / sr).toFixed(3) });
    return out;
  }
  // behind(url | AudioBuffer | name, {gain, dist, side, delay}) -> {ended, analyser, stop(), pos}: dry, close, from behind you.
  // breath:true|1|2|3 (opt-in, budgeted): her real in-breath (freesound 513408, CC0) in front of the line, baked into one
  // buffer so it sits exactly where the line sits and the line starts as the breath stops (3 is the softest; breathGain dB).
  function withBreath(bufP, o) {
    const gated = Promise.resolve(bufP).then(noBreathHead);
    if (!breathTake(o, 'line')) return gated;
    return Promise.all([gated, load('breath_in').catch(() => null)]).then(([buf, br]) => {
      const bufs = br && br.bufs.filter(Boolean);
      if (!buf || !bufs || !bufs.length) return buf;
      const k = typeof o.breath === 'number' ? clamp(Math.round(o.breath) - 1, 0, bufs.length - 1) : Math.floor(Math.random() * Math.min(2, bufs.length));
      const b = bufs[k], sr = buf.sampleRate, off = Math.max(0, Math.round((b.duration - 0.06) * sr));
      const g = db(-2 + (+o.breathGain || 0)), ch = buf.numberOfChannels;
      const out = ctx.createBuffer(ch, off + buf.length, sr);
      for (let c = 0; c < ch; c++) {
        const d = out.getChannelData(c), bd = b.getChannelData(Math.min(c, b.numberOfChannels - 1));
        const n = Math.min(bd.length, d.length);
        if (b.sampleRate === sr) for (let i = 0; i < n; i++) d[i] = bd[i] * g;
        else { const r = b.sampleRate / sr; for (let i = 0; i < d.length && i * r < bd.length; i++) d[i] = bd[Math.floor(i * r)] * g; }
        const ld = buf.getChannelData(c);
        for (let i = 0; i < ld.length; i++) d[off + i] += ld[i];
      }
      return out;
    });
  }
  // ------------------------------------------------------------ voice-line events (AI字幕 for players who can't hear her)
  // 'audio:voiceLine' {url, phase:'start', audible, ms?, text?} when a voice clip starts; {url, phase:'end'} when it ends or
  // is stopped. voice(), behind() and mediaVoice() all send it. A line skipped because audio isn't started yet (or that
  // failed to load) still sends start with audible:false, then end when it would have ended (its length read from the
  // file's metadata, no gesture needed; 4 s if unreadable). audible = started, context running, master volume > 0.
  // url: the src as given; a named line resolves to its file path (basename = the clip). text: opts.text, or what
  // voiceText(url, text) registered for that url (the blob: name clips), else left out.
  const vlText = new Map();
  function voiceText(u, text) {
    if (!u || !text) return false;
    vlText.set(String(u), String(text)); if (vlText.size > 64) vlText.delete(vlText.keys().next().value);
    return true;
  }
  const audibleNow = () => !!(started && ctx && ctx.state === 'running' && want.vox > 0);
  function lineSrc(src) {     // -> {url (as the UI maps it), href (absolute)}
    if (typeof src !== 'string') return { url: null, href: null };
    if (/^[a-z0-9_]+$/i.test(src)) {
      const e = manifest && entry(src), f = filesOf(e)[0], base = (manifest && manifest.base) || 'audio/sfx/';
      const u = f ? base + f : 'audio/voice/' + src + '.mp3';
      return { url: u, href: url(u) };
    }
    return { url: src, href: url(src) };
  }
  function voiceLine(srcIn, opts) {
    const S = lineSrc(srcIn);
    const text = (opts && (opts.text || opts.caption)) || (S.url && vlText.get(S.url)) || (typeof srcIn === 'string' && vlText.get(srcIn)) || undefined;
    let st = false, done = false, endT = null;
    const L = {
      url: S.url, href: S.href,
      start(audible, ms) {
        if (st || done) return; st = true;
        const p = { url: S.url, phase: 'start', audible: !!audible };
        if (ms > 0) p.ms = Math.round(ms);
        if (text) p.text = text;
        emit('audio:voiceLine', p);
        if (!audible) endT = setTimeout(() => L.end(), ms > 0 ? ms + 150 : 4000);   // no 'ended' may ever come (suspended context)
      },
      end() { if (!st || done) return; done = true; clearTimeout(endT); emit('audio:voiceLine', { url: S.url, phase: 'end' }); },
      // not playing at all: start (inaudible) after delay, with the clip's real length if its metadata can be read
      skipped(delay) {
        let fired = false;
        const fire = (ms) => { if (fired) return; fired = true; setTimeout(() => L.start(false, ms), Math.max(0, (+delay || 0) * 1000)); };
        if (!S.href || typeof Audio === 'undefined') { fire(0); return; }
        try {
          const a = new Audio(); a.preload = 'metadata';
          a.onloadedmetadata = () => fire(isFinite(a.duration) ? a.duration * 1000 : 0);
          a.onerror = () => fire(0);
          a.src = S.href;
          setTimeout(() => fire(0), 400);
        } catch (e) { fire(0); }
      },
    };
    return L;
  }

  function behind(srcIn, o = {}) {
    const dummy = { ended: Promise.resolve(false), analyser: null, stop() {}, pos: null };
    if (!started) { warn('behind before audio start, skipped'); voiceLine(srcIn, o).skipped(o.delay); return dummy; }
    const VL = voiceLine(srcIn, o);
    const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.6;
    let src = null, g = null, stopped = false, resolveEnd;
    const ended = new Promise((r) => { resolveEnd = r; });
    const h = { ended, analyser: an, pos: o.pos || behindPos(o),
      stop() { stopped = true; try { src && src.stop(); } catch (e) { /* ignore */ } VL.end(); resolveEnd(false); } };
    withBreath(bufferOf(srcIn), o).then((buf) => {
      if (stopped) { resolveEnd(false); return; }
      const B = behindOn(ctx, graph.vfx, buf, Object.assign({}, o, { pos: h.pos }));
      src = B.src; g = B.g;
      src.connect(an); an.connect(g);
      src.onended = () => { VL.end(); resolveEnd(!stopped); setTimeout(() => { try { an.disconnect(); g.disconnect(); } catch (e) { /* ignore */ } }, 50); };
      if (o.vibrate !== false) buzz(30);
      const t = ctx.currentTime + (+o.delay || 0.005);
      src.start(t);
      lineAt(VL, t, buf.duration, () => stopped);
    }).catch((e) => { warn('behind failed:', e && e.message); if (!stopped) VL.skipped(0); resolveEnd(false); });
    return h;
  }

  // ------------------------------------------------------------ voice
  // voice(src, {gain, pan, close, behind, dist, side, delay}). close: dry, near, one ear. behind: see behind().
  let duckN = 0;
  function voiceDuck(on) {
    if (!graph || !graph.live) return;
    duckN = Math.max(0, duckN + (on ? 1 : -1));
    const t = ctx.currentTime, gp = graph.live.gain;
    try { gp.cancelScheduledValues(t); gp.setValueAtTime(gp.value, t); gp.linearRampToValueAtTime(db(MIX.bedDb + (duckN ? MIX.voiceDuckDb : 0)), t + (duckN ? 0.18 : 0.7)); } catch (e) { /* ignore */ }
  }
  // A hidden tab whose AudioContext the browser has suspended (some mobile browsers) can still play a plain media element:
  // url voice lines go that way then (no placement, just the level).
  // the start event when the clip really starts sounding (t on the audio clock)
  function lineAt(VL, t, dur, gone) {
    const go = () => { if (!gone()) VL.start(audibleNow(), dur * 1000); };
    const ms = (t - ctx.currentTime) * 1000;
    if (ms < 15) go(); else setTimeout(go, ms);
  }
  function mediaVoice(src, opts) {
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const VL = voiceLine(src, opts);
    let href = null, eDb = 0;
    if (/^[a-z0-9_]+$/i.test(src)) {                       // a named line: its file from the manifest
      const e = manifest && entry(src), f = filesOf(e)[0];
      href = f ? new URL(f, url((manifest && manifest.base) || 'audio/sfx/')).href : url('audio/voice/' + src + '.mp3');   // as fetchRaw / WW.voice.line
      eDb = f ? +(e.gain_db || 0) : 0;
    } else href = new URL(src, BASE).href;
    const el = new Audio(href), vol = clamp(db((+opts.gain || 0) + eDb + (opts.close ? 1.5 : 0)) * want.vox, 0, 1);
    el.volume = vol;
    el.onended = () => { VL.end(); endRes(true); };
    el.onerror = () => { if (!gone) VL.skipped(0); endRes(false); };
    el.onplaying = () => { if (!gone) VL.start(want.vox > 0 && vol > 0, isFinite(el.duration) ? el.duration * 1000 : 0); };
    let br = null, gone = false;
    const go = () => { if (gone) return; const p = el.play(); if (p && p.catch) p.catch(() => { if (!gone) VL.skipped(0); endRes(false); }); };
    // her in-breath first, as on the Web Audio path (opt-in breath:true, budgeted)
    const wantBr = breathTake(opts, 'line');
    if (wantBr) {
      const e = manifest && entry('breath_in'), fs = filesOf(e);
      const k = typeof opts.breath === 'number' ? clamp(Math.round(opts.breath) - 1, 0, fs.length - 1) : Math.floor(Math.random() * Math.min(2, fs.length));
      if (fs[k]) {
        br = new Audio(new URL(fs[k], url((manifest && manifest.base) || 'audio/sfx/')).href);
        br.volume = clamp(vol * db(-2 + (+opts.breathGain || 0)), 0, 1);
        let fired = false; const fire = () => { if (!fired) { fired = true; go(); } };
        br.ontimeupdate = () => { if (br.duration && br.currentTime >= br.duration - 0.06) fire(); };
        br.onended = fire; br.onerror = fire;
        const pb = br.play(); if (pb && pb.catch) pb.catch(fire);
      } else go();
    } else go();
    emit('audio:mediaVoice', { url: src, breath: !!br });
    return { ended, analyser: null, stop() { gone = true; try { el.pause(); if (br) br.pause(); } catch (e) { /* ignore */ } VL.end(); endRes(false); } };
  }
  function voice(srcIn, opts = {}) {
    const dummy = { ended: Promise.resolve(false), analyser: null, stop() {} };
    if (ctx && ctx.state !== 'running' && typeof srcIn === 'string' && document.hidden) return mediaVoice(srcIn, opts);
    if (!started) { warn('voice before audio start, skipped'); voiceLine(srcIn, opts).skipped(opts.delay); return dummy; }
    if (opts.behind) return behind(srcIn, opts.close && opts.dist == null ? Object.assign({}, opts, { dist: 0.35 }) : opts);
    const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.6;
    let g;
    if (opts.close) {
      // 从你这边传来：不走直播的人声通道，干、近、低频多一点（贴着耳朵的感觉）
      g = gainNode(db((+opts.gain || 0) + 1.5 + MIX.voiceDb), graph.vfx);
      const sh = ctx.createBiquadFilter(); sh.type = 'lowshelf'; sh.frequency.value = 200; sh.gain.value = 4;
      sh.connect(g); g = sh;
      if (opts.pan == null) opts = Object.assign({}, opts, { pan: Math.random() < 0.5 ? -0.7 : 0.7 });
    } else g = gainNode(db(+opts.gain || 0), graph.voice);
    if (opts.pan && ctx.createStereoPanner) {            // 从一侧传来（戴耳机像在你身后）
      const pn = ctx.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, +opts.pan)); an.connect(pn); pn.connect(g);
    } else an.connect(g);
    let src = null, stopped = false, resolveEnd;
    const ended = new Promise((r) => { resolveEnd = r; });
    const VL = voiceLine(srcIn, opts);
    withBreath(bufferOf(srcIn), opts).then((buf) => {
      if (stopped) { resolveEnd(false); return; }
      const t = ctx.currentTime + (+opts.delay || 0.005);
      src = ctx.createBufferSource(); src.buffer = buf;
      src.connect(an);
      src.onended = () => { voiceDuck(false); VL.end(); resolveEnd(!stopped); setTimeout(() => { try { an.disconnect(); g.disconnect(); } catch (e) { /* ignore */ } }, 50); };
      voiceDuck(true);
      if (opts.close) buzz(30);
      src.start(t);
      lineAt(VL, t, buf.duration, () => stopped);
    }).catch((e) => { warn('voice failed:', e && e.message); if (!stopped) VL.skipped(0); resolveEnd(false); });
    return { ended, analyser: an, stop() { stopped = true; try { src && src.stop(); } catch (e) { /* ignore */ } VL.end(); resolveEnd(false); } };
  }

  // ------------------------------------------------------------ small placed one-shots (wrappers over sfx)
  // 拍一拍: close = on your shoulder (HRTF, just behind and to one side); close:false = a platform notification sound.
  function pat(o = {}) {
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    if (o.close === false) return sfx('pat', { bus: 'ui', gain: o.gain, delay: o.delay });
    if (o.vibrate !== false) setTimeout(() => buzz([18, 190, 14]), Math.max(0, (+o.delay || 0) * 1000));
    return sfx('pat', { pos: { x: side * 0.24, y: -0.16, z: 0.1 }, gain: o.gain, delay: o.delay });
  }
  // the handkerchief lands on the floor just behind your chair
  function clothDrop(o = {}) {
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    if (o.vibrate !== false) setTimeout(() => buzz(40), Math.max(0, ((+o.delay || 0) + 0.34) * 1000));
    return sfx('cloth_drop', { pos: { x: side * 0.3, y: -1.05, z: 0.8 }, gain: o.gain, delay: o.delay });
  }
  // a whisper at your ear, a little behind it (after the 同桌 quiz)
  function whisper(o = {}, o2 = {}) {
    if (typeof o === 'string') o = Object.assign({}, o2, { name: /^whisper_/.test(o) ? o : 'whisper_' + o });
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    return sfx(o.name || 'whisper_quiz', { pos: { x: side * 0.2, y: 0.04, z: 0.13 }, gain: o.gain, delay: o.delay });
  }

  // S3 tracking loss: the shortwave numbers 「二 六 〇……一 〇 三 一」 (about 6 s, never gated)
  function numbers(o = {}) { return sfx('numbers', o); }

  // ------------------------------------------------------------ the chicken (§6.1): her phone on the desk, in the stream
  // chicken('phone'|'broken', {gain, pan, onBurst, onCut}) -> {ended, burst, cut, stop(), at:{burst, cut}}
  // 'broken' plays the same first 1.3 s, then the tape drags and sinks, still only the chicken, and stops dead at the BURST
  // (5.86 s; the .burst promise / 'burst' event fire 30 ms early so a scream() called on it lands on the exact sample).
  // .cut = 6.48 s, where scream()'s default 620 ms cut falls. Promises resolve false if stopped / no file.
  // Bus event 'audio:chicken' {kind, phase: 'start'|'burst'|'cut'|'end'}.
  function chicken(kind, o = {}) {
    if (kind && typeof kind === 'object') { o = kind; kind = kind.broken ? 'broken' : (kind.kind || 'phone'); }
    kind = kind === 'broken' ? 'broken' : 'phone';
    const name = 'chicken_' + kind, meta = EXTRA[name];
    let rs = {}, stopped = false, src = null; const timers = [];
    const pr = (k) => new Promise((r) => { rs[k] = r; });
    const h = { kind, ended: pr('ended'), burst: pr('burst'), cut: pr('cut'), at: { burst: meta.burst || null, cut: meta.cut || null },
      then: (x, y) => h.ended.then(x, y),
      stop() { stopped = true; timers.forEach(clearTimeout); try { src && src.stop(); } catch (e) { /* ignore */ } for (const k in rs) rs[k](false); } };
    if (!started) { warn('chicken before audio start, skipped'); for (const k in rs) rs[k](false); return h; }
    if (kind === 'phone') { rs.burst(false); rs.cut(false); }
    load(name).then((r) => {
      const buf = r && r.bufs.find(Boolean);
      if (!buf || stopped) { for (const k in rs) rs[k](false); return; }
      src = ctx.createBufferSource(); src.buffer = buf;
      const g = gainNode(db((r.e.gain_db || 0) + (+o.gain || 0)));
      // her phone lies a little to her right on the desk (screen left); the room is in the file. A sound of her room, so on
      // the room channel (the player's mute silences it), at the level it had on the voice bus (voice +3 dB vs bed -4 dB)
      let tail = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan != null ? clamp(+o.pan, -1, 1) : -0.12; g.connect(p); tail = p; }
      const lift = gainNode(db(MIX.voiceDb - MIX.bedDb), graph.room); tail.connect(lift); tail = lift;
      src.connect(g);
      const t0 = ctx.currentTime + 0.01 + Math.max(0, +o.delay || 0);
      src.start(t0);
      src.onended = () => { try { g.disconnect(); tail.disconnect(); } catch (e) { /* ignore */ } emit('audio:chicken', { kind, phase: 'end' }); rs.ended(!stopped); };
      const at = (sec, fn) => timers.push(setTimeout(() => { if (!stopped) fn(); }, Math.max(0, (t0 + sec - ctx.currentTime) * 1000)));
      at(0, () => emit('audio:chicken', { kind, phase: 'start' }));
      if (kind === 'broken') {
        chickBurst = t0 + meta.burst;
        at(meta.burst - 0.03, () => { emit('audio:chicken', { kind, phase: 'burst' }); rs.burst(true); try { o.onBurst && o.onBurst(); } catch (e) { /* ignore */ } });
        at(meta.cut, () => { emit('audio:chicken', { kind, phase: 'cut' }); rs.cut(true); try { o.onCut && o.onCut(); } catch (e) { /* ignore */ } });
      }
    });
    return h;
  }

  // ------------------------------------------------------------ 脚步声 v2（全部合成；载入时算好几种步子，再放到位置上）
  // One step on a wooden / laminate floor in socks: heel contact exciting the floor's modes (about 95, 200, 460, 1.1k,
  // 2.3 kHz), a soft body thud and contact click, then the ball of the foot 75-110 ms later, a sock scuff as it rolls.
  // Sometimes a board creaks under the weight (stick-slip clicks through wood resonances). Eight variants, never twice in a row.
  function rng32(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function biq(x, type, f, q, sr) {          // RBJ biquad, in place
    const w = 2 * Math.PI * f / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2; const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; } else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i]; const o = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = o; x[i] = o; }
    return x;
  }
  function ring(src, out, f, decay, amp, sr, k) {   // a decaying mode (time to -60 dB = decay) excited by src, added into out
    const r = Math.exp(-6.91 / (decay * sr)), w = 2 * Math.PI * f / sr, a1 = -2 * r * Math.cos(w), a2 = r * r, g = amp * Math.sin(w) * 2 / Math.max(1, k);
    let y1 = 0, y2 = 0;
    for (let i = 0; i < out.length; i++) { const o = g * src[i] - a1 * y1 - a2 * y2; y2 = y1; y1 = o; out[i] += o; }
  }
  const peakTo = (y, p) => { let m = 0; for (let i = 0; i < y.length; i++) m = Math.max(m, Math.abs(y[i])); if (m > 0) for (let i = 0; i < y.length; i++) y[i] *= p / m; return y; };
  function makeStep(sr, seed) {
    const R = rng32(seed), rr = (a, b) => a + R() * (b - a), nz = () => R() * 2 - 1;
    const n = Math.floor(sr * 0.55), y = new Float32Array(n);
    const contact = (t0, amp, shift) => {
      const i0 = Math.floor(t0 * sr), k = Math.max(2, Math.floor(sr * rr(0.0025, 0.004)));
      const imp = new Float32Array(n);
      for (let i = 0; i < k && i0 + i < n; i++) imp[i0 + i] = Math.pow(Math.sin(Math.PI * i / k), 2);
      for (const [f, d, a] of [[rr(84, 104), 0.13, 1.0], [rr(180, 225), 0.08, 0.62], [rr(410, 520), 0.045, 0.34], [rr(900, 1250), 0.02, 0.16], [rr(2000, 2700), 0.009, 0.07]]) {
        ring(imp, y, f * shift, d, a * amp, sr, k);
      }
      const th = new Float32Array(n), tl = Math.floor(sr * 0.045);
      for (let i = 0; i < tl && i0 + i < n; i++) th[i0 + i] = nz() * Math.exp(-i / (sr * 0.012));
      biq(th, 'lp', 260, 0.7, sr);
      const ck = new Float32Array(n), cl = Math.floor(sr * 0.003);
      for (let i = 0; i < cl && i0 + i < n; i++) ck[i0 + i] = nz() * (1 - i / cl);
      biq(ck, 'hp', 1600, 0.7, sr);
      for (let i = 0; i < n; i++) y[i] += (th[i] * 0.45 + ck[i] * 0.1) * amp;
    };
    contact(0.004, 1.0, 1.0);                                   // heel
    contact(rr(0.075, 0.11), rr(0.35, 0.5), rr(1.03, 1.1));     // ball of the foot
    const sc = new Float32Array(n), s0 = Math.floor(sr * rr(0.03, 0.06)), sl = Math.floor(sr * rr(0.06, 0.1));
    for (let i = 0; i < sl && s0 + i < n; i++) sc[s0 + i] = nz() * Math.sin(Math.PI * i / sl);
    biq(sc, 'bp', rr(1800, 3200), 0.8, sr);
    for (let i = 0; i < n; i++) y[i] += sc[i] * 0.06;
    return peakTo(y, 0.9);
  }
  function makeCreak(sr, seed) {
    const R = rng32(seed), rr = (a, b) => a + R() * (b - a);
    const dur = rr(0.28, 0.5), n = Math.floor(sr * (dur + 0.1)), y = new Float32Array(n), imp = new Float32Array(n);
    const f0 = rr(70, 130), f1 = f0 * rr(0.6, 1.4);
    for (let t = 0; t < dur;) {
      const k = t / dur; imp[Math.floor(t * sr)] += Math.sin(Math.PI * k) * (0.6 + 0.4 * R());
      t += (1 / (f0 + (f1 - f0) * k)) * (1 + (R() - 0.5) * 0.25);
    }
    ring(imp, y, rr(380, 520), 0.03, 1, sr, 1); ring(imp, y, rr(950, 1300), 0.02, 0.6, sr, 1); ring(imp, y, rr(2000, 2600), 0.012, 0.3, sr, 1);
    return peakTo(y, 0.9);
  }
  function makeRustle(sr, seed) {           // trousers / sleeve moving, close
    const R = rng32(seed), n = Math.floor(sr * 0.45), y = new Float32Array(n), m = new Float32Array(n);
    for (let i = 0; i < n; i++) { y[i] = R() * 2 - 1; m[i] = R() * 2 - 1; }
    biq(y, 'bp', 2600, 0.5, sr); biq(m, 'lp', 30, 0.7, sr);
    for (let i = 0; i < n; i++) { const t = i / sr; y[i] *= (0.4 + 6 * Math.abs(m[i])) * Math.min(1, t / 0.06) * Math.exp(-Math.max(0, t - 0.06) / 0.12); }
    return peakTo(y, 0.9);
  }
  function makeBreath(sr, seed) {           // one slow breath out through the nose, right behind you
    const R = rng32(seed), n = Math.floor(sr * 1.4), a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i] = R() * 2 - 1; b[i] = a[i]; }
    biq(a, 'bp', 900, 0.7, sr); biq(b, 'bp', 1900, 1.2, sr);
    const y = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr; y[i] = (a[i] + 0.5 * b[i]) * Math.min(1, Math.pow(t / 0.25, 1.5)) * Math.exp(-Math.max(0, t - 0.25) / 0.38); }
    biq(y, 'hp', 300, 0.7, sr); biq(y, 'lp', 4200, 0.7, sr);
    const fo = Math.floor(sr * 0.35);           // let the tail die out instead of stopping at -26 dB (heard in a silent room)
    for (let i = 0; i < fo; i++) y[n - fo + i] *= Math.pow(1 - i / fo, 2);
    return peakTo(y, 0.9);
  }
  // ------------------------------------------------------------ real recordings in place of the synthesized one-shots
  // (art/v5/audio/sourced + v5_audio_agent/sourced_build.py, CREDITS.md). Loaded after start; until then, or if a file is
  // missing, the synthesized version plays. Each real set is scaled so its loudest 50 ms match the synthesized set it
  // replaces: every caller's gain keeps its meaning. _real(false) = synthesized again (A/B).
  const REAL = {}; let realP = null, realOff = false;
  const REAL_SETS = ['knock_hit', 'step_real', 'creak_real', 'breath_out', 'sting_hit', 'sting_screech', 'glitch_stut', 'static_drop', 'cd_tick', 'whine_thin', 'wrong_note', 'ping_soft', 'thump_low'];
  const realSet = (k) => (!realOff && REAL[k] && REAL[k].length ? REAL[k] : null);
  const realPick = (k, i) => { const a = realSet(k); return a ? a[i != null ? i % a.length : Math.floor(Math.random() * a.length)] : null; };
  function peak50(arr, sr) {
    const w = Math.max(1, Math.floor(sr * 0.05)); let acc = 0, m = 0;
    for (let i = 0; i < arr.length; i++) { acc += arr[i] * arr[i]; if (i >= w) acc -= arr[i - w] * arr[i - w]; if (acc > m) m = acc; }
    return Math.sqrt(Math.max(m, 1e-12) / w);
  }
  function scaledCopy(buf, k) {
    const c = ctx || decoder(), b = c.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) { const a = buf.getChannelData(ch), d = b.getChannelData(ch); for (let i = 0; i < a.length; i++) d[i] = a[i] * k; }
    return b;
  }
  function matchSet(bufs, refs, sr, trimDb) {   // trimDb: by-ear-equivalent offset measured on the live meter (peaks)
    let ref = 0; for (const a of refs) ref += peak50(a, sr); ref /= refs.length;
    return bufs.map((b) => scaledCopy(b, Math.min(10, db(trimDb || 0) * ref / peak50(b.getChannelData(0), b.sampleRate))));
  }
  function loadReal() {
    if (realP) return realP;
    const MATCHED = new Set(['knock_hit', 'step_real', 'creak_real', 'breath_out', 'thump_low']), pend = {};
    realP = getManifest().then(() => Promise.all(REAL_SETS.map((n) => load(n).then((r) => { const b = r && r.bufs.filter(Boolean); if (b && b.length) { if (MATCHED.has(n)) pend[n] = b; else REAL[n] = b; } }).catch(() => null))))
      .then(() => new Promise((res) => setTimeout(res, 0)))       // the matching (a few synth references) off the decode tick
      .then(() => {
        const sr = 44100;
        Object.assign(REAL, pend);
        if (REAL.knock_hit) REAL.knock_hit = matchSet(REAL.knock_hit, [0, 1, 2].map((i) => makeKnock(sr, 41 + i * 7)), sr, 2.5);
        if (REAL.step_real) REAL.step_real = matchSet(REAL.step_real, [0, 1, 2, 3].map((i) => makeStep(sr, 1031 + i * 17)), sr, 0);
        if (REAL.creak_real) REAL.creak_real = matchSet(REAL.creak_real, [0, 1].map((i) => makeCreak(sr, 260 + i * 31)), sr);
        if (REAL.breath_out) REAL.breath_out = matchSet(REAL.breath_out, [makeBreath(sr, 21)], sr, 0);
        if (REAL.thump_low) REAL.thump_low = matchSet(REAL.thump_low, [makeThump(sr)], sr);
        emit('audio:real', { sets: Object.keys(REAL) });
        return REAL;
      });
    return realP;
  }
  const banks = new Map();   // sampleRate -> {steps, creaks, rustle, breath}
  function stepBank(c) {
    const sr = c.sampleRate;
    if (banks.has(sr)) return banks.get(sr);
    const mk = (arr) => { const b = c.createBuffer(1, arr.length, sr); b.getChannelData(0).set(arr); return b; };
    const B = { steps: [], creaks: [], rustle: null, breath: null, last: -1 };
    for (let i = 0; i < 8; i++) B.steps.push(mk(makeStep(sr, 1031 + i * 17)));
    for (let i = 0; i < 4; i++) B.creaks.push(mk(makeCreak(sr, 260 + i * 31)));
    B.rustle = mk(makeRustle(sr, 17)); B.breath = mk(makeBreath(sr, 21));
    banks.set(sr, B);
    return B;
  }
  function makeIR(c, rt, dur, dark, seed) {
    const sr = c.sampleRate, n = Math.floor(sr * dur), b = c.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const R = rng32(seed + ch * 101), d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, w = R() * 2 - 1; lp += (w - lp) * (1 - dark);
        d[i] = w * Math.exp(-6.91 * t / (rt * 0.5)) * 0.5 + lp * Math.exp(-6.91 * t / rt) * (1 + dark * 2);
        if (t < 0.002) d[i] *= t / 0.002;
      }
    }
    // equal energy in both ears, so a distant source is placed by its direct sound, not by a lopsided tail
    const e = [0, 1].map((ch) => { const d = b.getChannelData(ch); let s = 0; for (let i = 0; i < n; i++) s += d[i] * d[i]; return Math.sqrt(s); });
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), k = e[0] / e[ch]; for (let i = 0; i < n; i++) d[i] *= k; }
    return b;
  }
  const VERBS = { her: [0.45, 0.9, 0.5, 7], mine: [0.32, 0.7, 0.4, 9], hall: [1.05, 2.0, 0.86, 11] };
  const verbsBy = new WeakMap();   // context -> {name: input node}
  function verbIn(c, out, name) {
    let m = verbsBy.get(c); if (!m) { m = {}; verbsBy.set(c, m); }
    const key = name + (out === c.destination ? ':d' : ':o');
    if (m[key]) return m[key];
    const [rt, dur, dark, seed] = VERBS[name];
    const cv = c.createConvolver(); cv.buffer = makeIR(c, rt, dur, dark, seed);
    cv.connect(out); m[key] = cv;
    return cv;
  }
  // Routes. Positions in metres (listener frame above); level = dB at 1 m for the 0.9-peak step; lp = occlusion / air.
  const ROUTE = {
    room: { n: 5, iv: 0.66, level: -11, lp: 5200, hp: 110, verb: 'her', send: -8, creak: 0.3, stereo: true },       // her room, in the stream
    far: { n: 6, iv: 0.8, level: -24, lp: 360, verb: 'hall', send: -2, creak: 0, heavy: true, irregular: 0.14, ramp: 3 }, // far inside YOUR home
    near: { n: 5, iv: 0.7, level: -17.5, lp: 1100, verb: 'hall', send: -5, creak: 0.15, ramp: 2 },                    // one room away
    pass: { n: 7, iv: 0.62, level: -9, lp: 12000, verb: 'mine', send: -13, creak: 0.2, dref: 1.55 },               // behind you, left to right
    approach: { n: 7, iv: 0.68, level: -6, lp: 12000, verb: 'mine', send: -15, creak: 0.15, dref: 1.25 },          // up from behind, stops there
  };
  function routePos(name, i, n, side, o) {
    const k = n > 1 ? i / (n - 1) : 1;
    if (name === 'far') return { x: side * (4.5 - 1.0 * k), y: -1.1, z: 5.5 - 1.5 * k };
    if (name === 'near') return { x: side * (3.0 - 0.9 * k), y: -1.1, z: 2.6 - 0.6 * k };
    if (name === 'pass') { const dir = o.dir === 'rtl' ? -1 : 1; return { x: dir * (-2.7 + 5.4 * k), y: -1.1, z: 1.1 }; }
    if (name === 'approach') {
      if (i === n - 1) return { x: side * 0.12, y: -1.0, z: 0.42 };       // stops right behind your chair
      if (i === n - 2) return { x: side * 0.24, y: -1.05, z: 0.95 };
      const kk = n > 3 ? i / (n - 3) : 1;
      return { x: side * (0.75 - 0.4 * kk), y: -1.1, z: 4.6 - 3.0 * kk };
    }
    return { pan: -0.55 + 0.75 * k, dist: 0.8 - 0.2 * k };
  }
  // stepsOn(c, out, o): schedule the whole walk on the audio clock (keeps time in background tabs). Returns timing info.
  function stepsOn(c, out, o = {}) {
    const legacy = (o.from && typeof o.from === 'object') || (o.to && typeof o.to === 'object');
    const name = legacy ? 'room' : (ROUTE[o.from] ? o.from : ROUTE[o.route] ? o.route : 'room');
    const R = ROUTE[name], B = stepBank(c);
    const n = Math.max(1, Math.round(o.n || R.n)), iv = o.interval || R.iv;
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    const t0 = c.currentTime + 0.04 + Math.max(0, +o.delay || 0);
    const nodes = [], times = [], poses = [];
    let t = t0;
    const play = (buf, at, g0, chain, rate) => {
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate || 1;
      const g = c.createGain(); g.gain.value = g0; s.connect(g); g.connect(chain);
      s.start(at); nodes.push(s); s.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
      return s;
    };
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        let gap = iv * (1 + (Math.random() - 0.5) * 2 * (R.irregular || 0.06)) + (i % 2 ? 0.018 : 0);
        if (name === 'approach' && i === n - 2) gap *= 1.25;
        if (name === 'approach' && i === n - 1) gap *= 1.55;      // a pause before the last step
        t += gap;
      }
      times.push(t);
      let pos, lvl, lpHz = R.lp;
      if (legacy) {
        const from = o.from || { pan: -0.7, dist: 0.9 }, to = o.to || { pan: -0.15, dist: 0.15 }, k = n === 1 ? 1 : i / (n - 1);
        pos = { pan: from.pan + (to.pan - from.pan) * k, dist: from.dist + (to.dist - from.dist) * k };
        lvl = -pos.dist * 14; lpHz = 450 + Math.pow(1 - pos.dist, 2) * 3200;
      } else {
        pos = routePos(name, i, n, side, o);
        if (R.stereo) lvl = R.level - pos.dist * 6;
        else if (R.dref) lvl = R.level - 20 * Math.log10(Math.max(0.5, Math.hypot(pos.x, pos.y, pos.z)) / R.dref);
        else lvl = R.level + (R.ramp || 0) * (n > 1 ? i / (n - 1) : 1);
      }
      poses.push(pos);
      // chain: step -> lowpass (occlusion / air / her mic) [-> highpass] -> placement -> out ; lowpass -> reverb send
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpHz; lp.Q.value = 0.5;
      let tail = lp;
      if (R.hp && !legacy) { const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = R.hp; lp.connect(hp); tail = hp; }
      if (pos.pan != null) {
        const sp = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
        if (sp.pan) sp.pan.value = clamp(pos.pan, -1, 1);
        tail.connect(sp); sp.connect(out);
      } else tail.connect(placeChain(c, pos, out));
      const send = c.createGain(); send.gain.value = db(R.send); tail.connect(send); send.connect(verbIn(c, out, R.verb));
      const ST = realSet('step_real') || B.steps, CR = realSet('creak_real') || B.creaks;
      let k = Math.floor(Math.random() * ST.length); if (k === B.last) k = (k + 1) % ST.length; B.last = k;
      const last = i === n - 1;
      const amp = db(lvl + (+o.gain || 0)) * (name === 'approach' && last ? 0.85 : 1);   // the last foot is put down carefully
      play(ST[k], t, amp, lp, (R.heavy || o.heavy ? 0.84 : 1) * (0.94 + Math.random() * 0.1));
      const creak = name === 'approach' && last ? 1 : (o.creak != null ? +o.creak : R.creak);
      if (Math.random() < creak) play(CR[Math.floor(Math.random() * CR.length)], t + 0.07 + Math.random() * 0.06, amp * db(-11), lp, 0.95 + Math.random() * 0.1);
      if (name === 'approach' && i >= n - 2) {     // clothes moving, at body height, just before the foot lands
        const rp = { x: pos.x, y: 0.05, z: Math.max(0.3, pos.z - 0.05) };
        play(B.rustle, Math.max(c.currentTime, t - 0.12), amp * db(-17), placeChain(c, rp, out), 0.9 + Math.random() * 0.2);
      }
    }
    let tEnd = t + 0.6;
    if (name === 'approach' && o.breath) {        // opt-in: a slow breath out next to your ear, a moment after it stops
      const bp = { x: side * 0.16, y: 0.14, z: 0.28 }, tb = t + (+o.breathDelay || 1.6);
      play(realPick('breath_out') || B.breath, tb, db(-17 + (+o.gain || 0)), placeChain(c, bp, out), 1);
      tEnd = tb + 1.5;
    }
    return { name, n, t0, times, poses, tEnd, nodes, side };
  }
  // steps({from:'room'|'far'|'near'|'pass'|'approach', n, interval, side, dir, gain, delay, creak, breath, vibrate, onStep})
  //   -> {ended, stop(), n, route, duration}. The old form steps({from:{pan,dist}, to:{pan,dist}, ...}) still works.
  //   onStep(i, {n, last, pos}) fires as each step sounds (for navigator.vibrate on phones). Bus event 'audio:step'.
  function steps(o = {}) {
    if (!started) return { ended: Promise.resolve(false), stop() {}, n: 0, route: null, duration: 0 };
    if (o.breath) o = Object.assign({}, o, { breath: o.from === 'approach' && breathTake({ breath: true }, 'approach') });
    const S = stepsOn(ctx, graph.fx, o);
    let stopped = false, endRes; const ids = [];
    const ended = new Promise((r) => { endRes = r; });
    S.times.forEach((tt, i) => {
      ids.push(setTimeout(() => {
        if (stopped) return;
        const info = { n: S.n, last: i === S.n - 1, pos: S.poses[i], route: S.name };
        try { o.onStep && o.onStep(i, info); } catch (e) { /* ignore */ }
        if (o.vibrate) { const near = S.name === 'approach' ? 18 + 10 * i : S.name === 'pass' ? 25 : 12; buzz(Math.min(70, near)); }
        emit('audio:step', Object.assign({ i }, info));
      }, Math.max(0, (tt - ctx.currentTime) * 1000)));
    });
    ids.push(setTimeout(() => endRes(!stopped), Math.max(0, (S.tEnd - ctx.currentTime) * 1000)));
    return { ended, n: S.n, route: S.name, duration: S.tEnd - S.t0, then: (a, b) => ended.then(a, b),
      stop() { stopped = true; ids.forEach(clearTimeout); for (const s of S.nodes) { try { s.stop(); } catch (e) { /* ignore */ } } endRes(false); } };
  }
  // 唯一一次跳脸的刺耳声（v2：要真的刺耳）。起头一声宽带的噼啪；几个走调的锯齿波 + 2.3–3.7 kHz 往上拽的方波尖啸（带 23–29 Hz
  // 的粗糙颤动，像嗓子撕开）；一起推进硬削波（4 倍过采样），3 kHz 再顶一下；底下一记低频。短，不拖。
  const stingCurve = (() => { const N = 2048, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N / 2) - 1; cv[i] = clamp(Math.tanh(x * 9) * 1.04, -0.93, 0.93); } return cv; })();
  const STING_REAL_DB = 3;
  function stingReal(c, out, o, t, hitB, scrB) {
    const dur = o.dur || 0.55, G = (o.gain != null ? +o.gain : -5) + STING_REAL_DB, nodes = [];
    const tail = clamp(dur * 2.4, 0.3, 2.4);
    const g = c.createGain(); g.connect(out);
    g.gain.setValueAtTime(db(G), t); g.gain.setValueAtTime(db(G), t + Math.min(dur, tail * 0.5)); g.gain.exponentialRampToValueAtTime(0.0005, t + tail);
    const pres = c.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 0.8; pres.gain.value = 3; pres.connect(g);
    oneShot(c, hitB, t, 1, pres, 1, nodes);
    if (scrB) oneShot(c, scrB, t + 0.004, db(-5), pres, 1 + (Math.random() - 0.5) * 0.05, nodes);
    return { nodes, tEnd: t + tail };
  }
  function stingOn(c, out, o, t) {
    const hitB = !o.synth && realPick('sting_hit');
    if (hitB) return stingReal(c, out, o, t, hitB, realPick('sting_screech'));
    const dur = o.dur || 0.55, G = (o.gain != null ? +o.gain : -5) - 5.5, nodes = [];
    const shaper = c.createWaveShaper(); shaper.curve = stingCurve; shaper.oversample = '4x';
    const pres = c.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 0.8; pres.gain.value = 5;
    shaper.connect(pres);
    const g = c.createGain(); g.gain.value = 0; g.connect(out); pres.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(db(G), t + 0.003); g.gain.setValueAtTime(db(G), t + Math.min(0.08, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    const osc = (type, f, f2, level, mod) => {
      const s2 = c.createOscillator(); s2.type = type; s2.frequency.setValueAtTime(f, t); s2.frequency.exponentialRampToValueAtTime(f2, t + dur);
      if (mod) { const dg = c.createGain(); dg.gain.value = f * mod.depth; mod.node.connect(dg); dg.connect(s2.frequency); }
      const og = c.createGain(); og.gain.value = level; s2.connect(og); og.connect(shaper); s2.start(t); s2.stop(t + dur + 0.05); nodes.push(s2);
    };
    for (const f of [311, 329, 466, 698, 989]) { const ff = f * (1 + (Math.random() - 0.5) * 0.02); osc('sawtooth', ff, ff * 0.94, 0.13); }
    const lfo = c.createOscillator(); lfo.frequency.value = 23 + Math.random() * 6; lfo.start(t); lfo.stop(t + dur + 0.05); nodes.push(lfo);
    for (const f of [2350, 2960, 3720]) { const ff = f * (1 + (Math.random() - 0.5) * 0.03); osc('square', ff, ff * 1.32, 0.065, { node: lfo, depth: 0.035 }); }
    const nb = c === ctx ? noiseBuffer() : climaxBank(c).noise;
    const src = c.createBufferSource(); src.buffer = nb;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
    const ng = c.createGain(); ng.gain.value = 0.45; src.connect(hp); hp.connect(ng); ng.connect(shaper); src.start(t, Math.random() * 2); src.stop(t + dur + 0.05); nodes.push(src);
    // the crack: 15 ms of full-band noise straight past the shaper
    const ck = c.createBufferSource(); ck.buffer = nb; const cg = c.createGain(); cg.gain.value = 0; ck.connect(cg); cg.connect(g);
    cg.gain.setValueAtTime(0, t); cg.gain.linearRampToValueAtTime(0.9, t + 0.001); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
    ck.start(t, Math.random() * 2); ck.stop(t + 0.03); nodes.push(ck);
    const boom = c.createOscillator(); boom.frequency.setValueAtTime(82, t); boom.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    const bg = c.createGain(); bg.gain.value = 0; bg.connect(out);
    bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(db(G - 2.5), t + 0.008); bg.gain.exponentialRampToValueAtTime(0.0005, t + 0.7);
    boom.connect(bg); boom.start(t); boom.stop(t + 0.75); nodes.push(boom);
    return { nodes, tEnd: t + Math.max(dur, 0.75) };
  }
  // sting({gain, pre, hold}): everything stops, then the hit. The whole bed (music, rain, room) drops to digital zero at
  // once, the hit lands `pre` s later (default 0.12; 0 = on the call), the bed comes back `hold` s after the hit. -> {hitIn: ms}
  function sting(o = {}) {
    if (!started) return { hitIn: 0 };
    const pre = o.pre != null ? Math.max(0, +o.pre) : 0.12;
    const t = ctx.currentTime + 0.005;
    if (pre > 0 || o.hold) bedHole(t, pre + (o.hold != null ? +o.hold : 0.9), 0.003, 0.7);
    stingOn(ctx, graph.fx, o, t + pre);
    emit('audio:sting', { pre });
    return { hitIn: pre * 1000 };
  }

  // ------------------------------------------------------------ climax: the key beside you, the swell, sent, peek
  // A key pressed just behind your right shoulder, at desk height (about 110 degrees, 0.5 m). Real laptop key ticks.
  const KEY_NEAR = { x: 0.34, y: -0.3, z: 0.14 }, KEY_NEAR_DB = -2;
  const keyPos = (o = {}) => o.pos || { x: (o.side === 'left' ? -1 : 1) * KEY_NEAR.x, y: KEY_NEAR.y, z: KEY_NEAR.z };
  // the presses: key_near.mp3 (stored at -6 dBFS a press); without it, the stream's tick sprite, brought to the same level
  let nearK = null;
  function nearSet(r, old) {
    const b = r.bufs[0], d = b.getChannelData(0);
    let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    if (old) return { buf: b, hits: r.e.ticks, fix: typing.delayFix(r), db: (r.e.tick_gain_db != null ? r.e.tick_gain_db : r.e.gain_db), enter: -1 };
    let i0 = 0; const th = pk * Math.pow(10, -30 / 20), lim = Math.min(d.length, b.sampleRate);
    for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > th) { i0 = i; break; }
    return { buf: b, hits: r.e.hits, fix: clamp(i0 / b.sampleRate - (r.e.lead || 0), -0.03, 0.06), db: r.e.gain_db || 0, enter: r.e.enter != null ? r.e.enter : -1 };
  }
  function nearKeys() {
    if (nearK) return Promise.resolve(nearK);
    return load('key_near').then((r) => {
      if (r && r.bufs[0] && r.e.hits) return (nearK = nearSet(r, false));
      return load('keys').then((k) => (k && k.bufs[0] && k.e.ticks ? nearSet(k, true) : null));
    }).catch(() => null);
  }
  // one press into `into` (already placed) or placed at keyPos(o) on `out`. o.hit picks a press (o.hit:'enter').
  function keyNearOn(c, out, K, o = {}, at, into) {
    const n = K.hits.length;
    let k = o.hit === 'enter' && K.enter >= 0 ? K.enter : Number.isInteger(o.hit) ? o.hit % n : Math.floor(Math.random() * n);
    if (o.hit == null && k === lastKey) k = (k + 1) % n;
    if (o.hit == null) lastKey = k;
    const tk = K.hits[k], rate = (o.rate || 1) * (o.jitter === false ? 1 : 0.97 + Math.random() * 0.06), dur = tk[1] / rate;
    const src = c.createBufferSource(); src.buffer = K.buf; src.playbackRate.value = rate;
    const v = db(K.db + KEY_NEAR_DB + (o.jitter === false ? 0 : -1.2 + Math.random() * 2) + (+o.gain || 0));
    const g = c.createGain(); g.gain.setValueAtTime(v, at); g.gain.setValueAtTime(v, at + dur - 0.015); g.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(g); g.connect(into || placeChain(c, keyPos(o), out));
    src.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
    src.start(at, Math.max(0, tk[0] + K.fix), tk[1]);
    return src;
  }
  // synthesized one-shots, built once per sample rate
  function makeHeart(sr) {        // one lub-dub: low body thumps, a little driven so laptop speakers carry the 100-300 Hz part
    const R = rng32(77), n = Math.floor(sr * 0.75), y = new Float32Array(n);
    const beat = (t0, amp, fs) => {
      const i0 = Math.floor(t0 * sr), k = Math.floor(sr * 0.012), imp = new Float32Array(n);
      for (let i = 0; i < k && i0 + i < n; i++) imp[i0 + i] = Math.pow(Math.sin(Math.PI * i / k), 2);
      for (const [f, d, a] of [[44, 0.2, 0.8], [72, 0.14, 0.6], [116, 0.085, 0.5], [185, 0.05, 0.3], [300, 0.028, 0.12]]) ring(imp, y, f * fs, d, a * amp, sr, k);
      const th = new Float32Array(n), tl = Math.floor(sr * 0.07);
      for (let i = 0; i < tl && i0 + i < n; i++) th[i0 + i] = (R() * 2 - 1) * Math.exp(-i / (sr * 0.016));
      biq(th, 'lp', 170, 0.7, sr);
      for (let i = 0; i < n; i++) y[i] += th[i] * 1.6 * amp;
    };
    beat(0.004, 1, 1); beat(0.285, 0.62, 1.14);
    peakTo(y, 1);
    for (let i = 0; i < n; i++) y[i] = Math.tanh(2.4 * y[i]) / Math.tanh(2.4);
    return peakTo(y, 0.9);
  }
  function makeThock(sr) {        // a keycap bottoming out (Enter): short plastic body + click
    const R = rng32(5), n = Math.floor(sr * 0.12), y = new Float32Array(n), imp = new Float32Array(n), k = Math.floor(sr * 0.0015);
    for (let i = 0; i < k; i++) imp[i] = Math.pow(Math.sin(Math.PI * i / k), 2);
    for (const [f, d, a] of [[240, 0.035, 1], [530, 0.022, 0.7], [1380, 0.012, 0.45], [3100, 0.006, 0.3]]) ring(imp, y, f, d, a, sr, k);
    const ck = new Float32Array(n), cl = Math.floor(sr * 0.002);
    for (let i = 0; i < cl; i++) ck[i] = (R() * 2 - 1) * (1 - i / cl);
    biq(ck, 'hp', 2500, 0.7, sr);
    for (let i = 0; i < n; i++) y[i] += ck[i] * 0.35;
    return peakTo(y, 0.9);
  }
  function makeThump(sr) {        // weight landing on a desk / leaning in: a sub sweep with a harmonic small speakers can play
    const R = rng32(9), n = Math.floor(sr * 0.5), y = new Float32Array(n), nz = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = 34 + 26 * Math.exp(-t / 0.07);
      ph += 2 * Math.PI * f / sr;
      const env = Math.min(1, t / 0.006) * Math.exp(-t / 0.11);
      y[i] = (Math.sin(ph) + 0.28 * Math.sin(2 * ph + 0.4)) * env;
      nz[i] = (R() * 2 - 1) * Math.exp(-t / 0.02);
    }
    biq(nz, 'lp', 320, 0.7, sr);
    for (let i = 0; i < n; i++) y[i] = Math.tanh(1.6 * (y[i] + nz[i] * 0.5));
    return peakTo(y, 0.9);
  }
  const climaxBanks = new Map();
  function climaxBank(c) {
    const sr = c.sampleRate;
    if (climaxBanks.has(sr)) return climaxBanks.get(sr);
    const mk = (arr) => { const b = c.createBuffer(1, arr.length, sr); b.getChannelData(0).set(arr); return b; };
    const n = sr * 3, nb = c.createBuffer(1, n, sr), nd = nb.getChannelData(0), R = rng32(31);
    for (let i = 0; i < n; i++) nd[i] = R() * 2 - 1;
    const B = { heart: mk(makeHeart(sr)), thock: mk(makeThock(sr)), thump: mk(makeThump(sr)), noise: nb,
      knocks: [0, 1, 2].map((i) => mk(makeKnock(sr, 41 + i * 7))), chime: mk(makeChime(sr)), buzz: mk(makeBuzz(sr)) };
    climaxBanks.set(sr, B);
    return B;
  }
  function oneShot(c, buf, at, gain, out, rate, nodes, from, dur) {
    const s = c.createBufferSource(); s.buffer = buf; if (rate) s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = gain; s.connect(g); g.connect(out);
    if (dur) { g.gain.setValueAtTime(gain, at + dur - 0.08); g.gain.linearRampToValueAtTime(0, at + dur); }
    s.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
    if (dur) s.start(at, from || 0, dur); else s.start(at, from || 0);
    if (nodes) nodes.push(s);
    return s;
  }

  // The swell: a low drone that opens up (sawtooth E1 pair through a rising lowpass, sub sine, pressure noise) and your
  // heartbeat, 54 -> 78 bpm, both building over `ms`, then holding at the top until stopped. Level at the top, gain 0:
  // about -16 LUFS momentary (gain -6: about -22, over the rain, which it pushes down 8 dB on the way).
  function swellOn(c, out, o = {}) {
    const B = climaxBank(c), dur = Math.max(1, (+o.ms || 20000) / 1000), t0 = c.currentTime + 0.03, G = +o.gain || 0;
    const nodes = [];
    const F = c.createGain(); F.gain.value = 1; F.connect(out);                     // the stop control
    const T = c.createGain(); T.gain.value = db(G - 2); T.connect(F);
    // drone: -32 dB -> 0 dB, dB-linear
    const M = c.createGain(); M.connect(T);
    M.gain.setValueAtTime(0, t0); M.gain.linearRampToValueAtTime(db(-32), t0 + 0.08); M.gain.exponentialRampToValueAtTime(db(-7), t0 + dur);
    const W = c.createGain(); W.gain.value = 1; W.connect(M);                      // slow wobble
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 0.16; lfo.connect(lg); lg.connect(W.gain); lfo.start(t0); nodes.push(lfo);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(110, t0); lp.frequency.exponentialRampToValueAtTime(1300, t0 + dur); lp.connect(W);
    const osc = (type, f, cents, pan, g, from) => {
      const s = c.createOscillator(); s.type = type; s.frequency.value = f; s.detune.value = cents;
      const gg = c.createGain(); gg.gain.value = g; s.connect(gg);
      if (from) { gg.gain.setValueAtTime(0, t0); gg.gain.setValueAtTime(0, t0 + dur * from); gg.gain.linearRampToValueAtTime(g, t0 + dur); }
      let tail = gg;
      if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; gg.connect(p); tail = p; }
      tail.connect(lp); s.start(t0); nodes.push(s);
    };
    osc('sawtooth', 41.2, -7, -0.6, 0.32); osc('sawtooth', 41.2, 8, 0.6, 0.32); osc('sine', 41.2, 0, 0, 0.4);
    osc('sawtooth', 43.65, 0, 0.25, 0.22, 0.45);                                    // a minor second creeps in, second half
    const nz = c.createBufferSource(); nz.buffer = B.noise; nz.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(170, t0); bp.frequency.exponentialRampToValueAtTime(480, t0 + dur);
    const ng = c.createGain(); ng.gain.value = 0.9; nz.connect(bp); bp.connect(ng); ng.connect(M); nz.start(t0); nodes.push(nz);
    // heartbeat: audible from the first few seconds, -18 dB -> 0 dB, getting faster
    const H = c.createGain(); H.gain.value = 1; H.connect(T);
    let next = t0 + 0.9;
    const until = (tEnd) => {
      while (next < tEnd) {
        const k = clamp((next - t0) / dur, 0, 1);
        oneShot(c, B.heart, next, db(-18 + 18 * Math.pow(k, 0.8)), H, 1, nodes);
        next += 60 / (54 + 24 * k * k);
      }
    };
    const stopAt = (at, fade) => {
      try { F.gain.cancelScheduledValues(at); F.gain.setValueAtTime(1, at); F.gain.linearRampToValueAtTime(0, at + fade); } catch (e) { /* ignore */ }
      for (const s of nodes) { try { s.stop(at + fade + 0.02); } catch (e) { /* ignore */ } }
      setTimeout(() => { try { F.disconnect(); } catch (e) { /* ignore */ } }, (fade + 0.3) * 1000);
    };
    return { t0, dur, until, stopAt, F };
  }
  let swellCur = null;
  // swell({ms, gain, duck}) -> {stop(mode, {keepRoom, ms}), ended}
  //   stop('cut'): swell gone in 6 ms AND the live room (rain, room tone) to digital zero, i.e. cut('silence');
  //     voice and fx still play (behind(), steps, sent()). cut('restore') brings the room back. {keepRoom:true} cuts only the swell.
  //   stop('fade'): fades over 0.6 s ({ms} to change), the rain comes back up over 1.2 s.
  function swell(o = {}) {
    const dummy = { stop() {}, ended: Promise.resolve(false) };
    if (!started) return dummy;
    if (swellCur) swellCur.stop('fade');
    const S = swellOn(ctx, graph.fx, o);
    let stopped = false, endRes;
    const ended = new Promise((r) => { endRes = r; });
    const pump = () => { if (!stopped) S.until(ctx.currentTime + 1.6); };
    pump();
    const timer = setInterval(pump, 250);
    const duck = db(-Math.abs(o.duck != null ? +o.duck : 8)), t = ctx.currentTime;
    for (const b of ['rain', 'room']) {
      const p = graph[b].gain;
      try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(duck, t + S.dur); } catch (e) { /* ignore */ }
    }
    emit('audio:swell', { phase: 'start', ms: S.dur * 1000 });
    const h = {
      ended,
      stop(mode, so = {}) {
        if (stopped) return; stopped = true; clearInterval(timer); if (swellCur === h) swellCur = null;
        const isCut = mode === 'cut', fade = isCut ? 0.006 : (so.ms ? so.ms / 1000 : 0.6);
        S.stopAt(ctx.currentTime, fade);
        if (isCut && !so.keepRoom) cut('silence');
        else if (want.cut !== 'realroom') for (const b of ['rain', 'room']) setP(graph[b].gain, 1, isCut ? 0.3 : 1.2);
        emit('audio:swell', { phase: isCut ? 'cut' : 'fade' });
        setTimeout(() => endRes(true), fade * 1000 + 30);
      },
    };
    swellCur = h;
    return h;
  }

  // sent({side, gain, enter}): the moment 「我在」 goes. Enter, pressed right beside you (key tick, keycap bottoming out, the
  // key coming back up), then a slow breath out from behind you on that side. Dry, fx bus: heard through cut('silence').
  // enter:false = only the breath (0.35 s in), for when the player pressed Enter on their own keyboard.
  function sentOn(c, out, K, o, t) {
    const side = o.side === 'left' ? -1 : 1, G = +o.gain || 0, B = climaxBank(c), SB = stepBank(c), nodes = [];
    const enter = o.enter !== false, tb = t + (enter ? 0.62 : 0.35);
    if (enter) {
      const at = keyPos(o), chain = placeChain(c, at, out);
      if (K) keyNearOn(c, out, K, { hit: 'enter', rate: 0.92, gain: G + 3, jitter: false }, t, chain);
      oneShot(c, B.thock, t + 0.022, db(-20 + G), chain, 1, nodes);
    }
    const bp = o.breathPos || { x: side * 0.17, y: 0.1, z: 0.3 };
    if (o.breath !== false) oneShot(c, realPick('breath_out') || SB.breath, tb, db(-16 + G), placeChain(c, bp, out), 0.96, nodes);
    return { nodes, tEnd: o.breath !== false ? tb + 1.45 : t + 0.3 };
  }
  function sent(o = {}) {
    if (!started) return { ended: Promise.resolve(false) };
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const br = breathTake({ breath: o.breath !== false }, 'sent');
    if (!br && o.enter === false) { endRes(false); return { ended }; }
    nearKeys().then((K) => {
      const S = sentOn(ctx, graph.fx, K, Object.assign({}, o, { breath: br }), ctx.currentTime + 0.004);
      buzz(25);
      emit('audio:sent', { side: o.side || 'right' });
      setTimeout(() => endRes(true), (S.tEnd - ctx.currentTime) * 1000);
    }).catch(() => endRes(false));
    return { ended };
  }

  // peek({side, gain}): she leans in over the chat panel from outside the video frame, close, front-right (left: side:'left').
  // A sleeve dragging, her chair giving a little behind her, a sub thump as her weight lands. About 0.8 s.
  function peekOn(c, out, chairR, o, t) {
    const side = o.side === 'left' ? -1 : 1, G = +o.gain || 0, B = climaxBank(c), SB = stepBank(c), nodes = [];
    const pos = o.pos || { x: side * 0.42, y: 0.06, z: -0.3 };
    oneShot(c, SB.rustle, t, db(-11 + G), placeChain(c, pos, out), 1.12, nodes);
    const chairPos = { x: side * 0.3, y: -0.35, z: -0.9 };
    if (chairR && chairR.bufs[0]) {
      const v = (chairR.e.variants && chairR.e.variants[0]) || {};
      oneShot(c, chairR.bufs[0], t + 0.04, db((v.gain_db != null ? v.gain_db : -12.7) - 7 + G), placeChain(c, chairPos, out), 1.04, nodes, 0.1, 0.75);
    } else oneShot(c, SB.creaks[1], t + 0.05, db(-27 + G), placeChain(c, chairPos, out), 1.3, nodes);
    oneShot(c, B.thump, t + 0.13, db(-9 + G), out, 1, nodes);
    return { nodes, tEnd: t + 0.9 };
  }
  function peek(o = {}) {
    if (!started) return { ended: Promise.resolve(false) };
    let endRes; const ended = new Promise((r) => { endRes = r; });
    load('chair').then((r) => {
      const S = peekOn(ctx, graph.fx, r, o, ctx.currentTime + 0.004);
      buzz(60);
      emit('audio:peek', {});
      setTimeout(() => endRes(true), (S.tEnd - ctx.currentTime) * 1000);
    }).catch(() => endRes(false));
    return { ended };
  }

  // peekPhase(phase, {side, ms}): Stage's peekAround (she leans out past whatever covers the video), through her mic.
  //   out:  a soft cloth rustle as she leans, a faint chair creak under her, off-centre on the side she comes out on
  //   hold: her slow breath, close to the mic (breath budget: at most one breath a stage; otherwise nothing at all)
  //   back: nothing; whatever is still sounding stops dead (the room was never touched)
  // Quiet on purpose: the dread is the silence around it. actions bus (her room, under the bed's level); WW.safeMode -4 dB.
  // peekSound(false): Audio stays silent on 'peek' (someone else plays the frame's sound); 'back' still cuts what is sounding
  const peekS = { nodes: [], last: { phase: '', at: -1e9 }, on: true };
  function peekKill() {
    const N = peekS.nodes; peekS.nodes = [];
    const t = ctx ? ctx.currentTime : 0;
    for (const n of N) { try { if (n.gain) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(0, t); } if (n.stop) n.stop(t + 0.005); } catch (e) { /* ignore */ } }
    setTimeout(() => { for (const n of N) { try { n.disconnect(); } catch (e) { /* ignore */ } } }, 60);
  }
  // while she holds there the rain and room tone sink 5 dB (only if nothing else is holding them); back = at once
  function peekRoom(on) {
    for (const k of ['rain', 'room']) {
      const p = graph[k] && graph[k].gain; if (!p) continue;
      if (on) { if (Math.abs(p.value - 1) > 0.02) continue; peekS.dip = true; try { p.cancelScheduledValues(ctx.currentTime); p.setValueAtTime(1, ctx.currentTime); p.linearRampToValueAtTime(db(-5), ctx.currentTime + 1.5); } catch (e) { /* ignore */ } }
      else if (peekS.dip) setP(p, 1, 0.005);
    }
    if (!on) peekS.dip = false;
  }
  function peekPhase(phase, o = {}) {
    if (!started) return false;
    const now = performance.now();
    if (peekS.last.phase === phase && now - peekS.last.at < 300) return false;     // A.corrupt and the bus, same frame
    peekS.last = { phase, at: now };
    if (phase === 'back' || phase === 'end') { peekKill(); peekRoom(false); emit('audio:peek', { phase: 'back' }); return true; }
    if (!peekS.on) return false;
    const sd = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1) * 0.35;
    const up = o.side === 'top' ? 0.12 : o.side === 'bottom' ? -0.1 : 0;
    const safeM = WW.safeMode ? -4 : 0, out = graph.actions, t = ctx.currentTime + 0.01, SB = stepBank(ctx);
    if (phase === 'out') { peekKill(); peekRoom(false); }
    // (one gain per phase so 'back' can zero it at once; oneShot's own sources are collected too)
    const g = gainNode(1, out); peekS.nodes.push(g);
    if (phase === 'out') {
      const dur = clamp((+o.ms || 1600) / 1000, 0.9, 2.6);
      const rp = { x: 0.34 * sd, y: 0.02 + up, z: -0.75 };
      // the sleeve / top dragging as she leans: the rustle stretched over the first part of the lean, then a smaller one
      oneShot(ctx, SB.rustle, t + 0.05, db(-19 + safeM), placeChain(ctx, rp, g), 0.78, peekS.nodes);
      oneShot(ctx, SB.rustle, t + dur * 0.55, db(-25 + safeM), placeChain(ctx, { x: rp.x * 1.2, y: rp.y, z: rp.z }, g), 0.92, peekS.nodes);
      // her chair taking the weight shift, faint, lower and a little behind her
      const cr = realPick('creak_real');
      const cp = { x: 0.22 * sd, y: -0.4, z: -1.05 };
      if (cr) oneShot(ctx, cr, t + 0.18 + Math.random() * 0.12, db(-29 + safeM), placeChain(ctx, cp, g), 1.06, peekS.nodes);
      else oneShot(ctx, SB.creaks[1], t + 0.2, db(-30 + safeM), placeChain(ctx, cp, g), 1.25, peekS.nodes);
      emit('audio:peek', { phase: 'out', side: o.side || null });
      return true;
    }
    if (phase === 'hold') {
      peekRoom(true);
      if (!breathTake({ breath: true }, 'peek')) { emit('audio:peek', { phase: 'hold', breath: false }); return true; }
      // slow: in through the nose, a long way out, close to her mic, a little to the side she is on
      const bp = { x: 0.12 * sd, y: 0.04 + up, z: -0.42 };
      const ch = placeChain(ctx, bp, g);
      const bi = load('breath_in');
      const bo = realPick('breath_out');
      bi.then((r) => {
        const b = r && r.bufs.filter(Boolean); if (!peekS.nodes.includes(g)) return;
        const tt = Math.max(t, ctx.currentTime + 0.005) + 0.35;
        if (b && b.length) oneShot(ctx, b[b.length - 1], tt, db(-10 + safeM), ch, 0.86, peekS.nodes);
        if (bo) oneShot(ctx, bo, tt + 1.25, db(-19 + safeM), ch, 0.84, peekS.nodes);
      }).catch(() => null);
      emit('audio:peek', { phase: 'hold', breath: true });
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ 芝士焗饭's 连麦 call (a viewer on the phone, walking back to his dorm)
  // His voice is a CosyVoice clone of a CC0 male speech sample (CREDITS), processed as a phone call (300-3400 Hz, a light
  // codec, stairwell reverb, his own steps and breathing under it: real recordings), audio/voice/cheese/<id>.mp3.
  // callVoice(id, {who:'cheese', gain}) -> Promise of {ok:true, id, dur, ended, stop()} once it is playing, or {ok:false}
  //   ids: hello (= start) light loop1 loop2 back safe home bye; 'breath' loops (his breathing on the stairs) until stop().
  // callBed(on): the call's own background (stairwell tone, a distant hum), looped. callQuiet(on): the bed sinks away
  // (only his breathing left). callPeak({clip, ms}): the swing frame, the call audio slams into clipping for ms (300).
  // Everything goes through one call bus into her stream's voice bus (she is streaming the call), a little right.
  const CALL_FILES = { start: 'start', hello: 'start', light: 'light', loop1: 'loop1', loop2: 'loop2', back: 'back', safe: 'safe', home: 'home', bye: 'bye', breath: 'breath', bed: 'bed' };
  const CALL = { inp: null, clean: null, drive: null, bedG: null, bedSrc: null, bufs: {}, live: new Set(), peakT: null };
  function callBus() {
    if (CALL.inp) return CALL.inp;
    const inp = gainNode(1), clean = gainNode(1), drive = gainNode(0), post = gainNode(1);
    const sh = ctx.createWaveShaper(), n = 2048, cv = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cv[i] = Math.max(-0.42, Math.min(0.42, Math.tanh(x * 2.2) * 0.6)); }
    sh.curve = cv; sh.oversample = 'none';
    const clipOut = gainNode(db(3));
    inp.connect(clean); clean.connect(post); inp.connect(drive); drive.connect(sh); sh.connect(clipOut); clipOut.connect(post);
    let tail = post;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = 0.1; post.connect(p); tail = p; }
    tail.connect(graph.voice);
    Object.assign(CALL, { inp, clean, drive, post });
    return inp;
  }
  function callBuf() { return Promise.resolve(null); }
  function callVoice(id) {
    return Promise.resolve({ ok: false, id, why: 'disabled', ended: Promise.resolve(false), stop() {} });
  }
  function callBed() { return false; }
  function callQuiet(on) {
    CALL.quiet = !!on;
    if (started && CALL.bedG) setP(CALL.bedG.gain, on ? 0 : 1, on ? 1.5 : 0.6);
    return CALL.quiet;
  }
  function callPeak(o = {}) {
    if (!started) return false;
    callBus();
    const ms = clamp(+o.ms || 300, 60, 1200), t = ctx.currentTime + 0.003, clip = o.clip !== false;
    const c = CALL.clean.gain, d = CALL.drive.gain;
    try {
      c.cancelScheduledValues(t); d.cancelScheduledValues(t);
      c.setValueAtTime(clip ? 0 : db(8), t); d.setValueAtTime(clip ? db(18) : 0, t);
      c.setValueAtTime(1, t + ms / 1000); d.setValueAtTime(0, t + ms / 1000);
    } catch (e) { /* ignore */ }
    // the phone's mic overloading: a burst of band-limited noise slammed into the clipper with whatever is on the line
    if (clip) {
      const nz = ctx.createBufferSource(); nz.buffer = noiseBuffer();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6;
      const ng = gainNode(db(-16)); nz.connect(bp); bp.connect(ng); ng.connect(CALL.drive);
      nz.start(t, Math.random() * 2, ms / 1000); nz.onended = () => { try { ng.disconnect(); bp.disconnect(); } catch (e) { /* ignore */ } };
    }
    emit('audio:callPeak', { ms, clip });
    return true;
  }

  // ------------------------------------------------------------ chicken tail, knock, chime, the 在吗 flood, glitches
  // screamTail({behind, dist, side, gain, delay}): the rest of the chicken beat's burst scream (the part the phone drop cut
  // off), very quiet, from behind you in YOUR room: about 2 m back, at standing height, with your room around it. ~1 s.
  function screamTailOn(c, out, buf, o, t) {
    const side = o.side === 'left' ? -1 : o.side === 'right' ? 1 : (Math.random() < 0.5 ? -1 : 1);
    const dist = o.dist != null ? Math.max(0.5, +o.dist) : 2.2;
    const pos = o.behind === false ? { x: side * 1.6, y: 0.4, z: -1.2 } : { x: side * dist * 0.22, y: 0.45, z: dist };
    const g = c.createGain(); g.gain.value = db(-4 + (+o.gain || 0));
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7500; lp.Q.value = 0.5;
    g.connect(lp); lp.connect(placeChain(c, pos, out));
    const send = c.createGain(); send.gain.value = db(-6); lp.connect(send); send.connect(verbIn(c, out, 'mine'));
    const src = c.createBufferSource(); src.buffer = buf; src.connect(g); src.start(t);
    return { src, g, lp, send, pos, side, dist };
  }
  function screamTail(o = {}) {
    const dummy = { ended: Promise.resolve(false), stop() {} };
    if (!started) return dummy;
    let S = null, stopped = false, endRes; const ended = new Promise((r) => { endRes = r; });
    load('scream_tail').then((r) => {
      const buf = r && r.bufs[0]; if (!buf || stopped) { endRes(false); return; }
      S = screamTailOn(ctx, graph.fx, buf, o, ctx.currentTime + 0.01 + Math.max(0, +o.delay || 0));
      S.src.onended = () => { endRes(!stopped); setTimeout(() => { try { S.g.disconnect(); S.lp.disconnect(); S.send.disconnect(); } catch (e) { /* ignore */ } }, 1500); };
      emit('audio:screamTail', { side: S.side < 0 ? 'left' : 'right', dist: S.dist });
    });
    return { ended, stop() { stopped = true; try { S && S.src.stop(); } catch (e) { /* ignore */ } endRes(false); } };
  }

  // knock({side:'left'|'right', n:3, gain, interval}): soft knuckle knocks on a door behind you (behind-left by default,
  // about 3 m): door panel modes + a knuckle click, a little of your room. 「我在门口」. Dry, not loud. -> {ended}
  function makeKnock(sr, seed) {
    const R = rng32(seed), rr = (a, b) => a + R() * (b - a), n = Math.floor(sr * 0.32), y = new Float32Array(n), imp = new Float32Array(n);
    const k = Math.max(2, Math.floor(sr * rr(0.0004, 0.0007)));       // a knuckle: under a millisecond of contact
    for (let i = 0; i < k; i++) imp[i] = Math.pow(Math.sin(Math.PI * i / k), 2);
    for (const [f, d, a] of [[rr(92, 112), 0.1, 0.6], [rr(175, 215), 0.08, 0.75], [rr(400, 500), 0.05, 0.85], [rr(900, 1150), 0.03, 0.7], [rr(2000, 2500), 0.012, 0.35]]) ring(imp, y, f, d, a, sr, k);
    const ck = new Float32Array(n), cl = Math.floor(sr * 0.003);
    for (let i = 0; i < cl; i++) ck[i] = (R() * 2 - 1) * (1 - i / cl);
    biq(ck, 'hp', 1800, 0.7, sr);
    for (let i = 0; i < n; i++) y[i] += ck[i] * 0.5;
    return peakTo(y, 0.9);
  }
  function knockOn(c, out, o, t) {
    const B = climaxBank(c), side = o.side === 'right' ? 1 : -1, n = Math.max(1, Math.min(6, Math.round(o.n || 3)));
    const pos = o.pos || { x: side * 1.7, y: -0.05, z: 2.4 };
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.Q.value = 0.5;
    lp.connect(placeChain(c, pos, out));
    const send = c.createGain(); send.gain.value = db(-11); lp.connect(send); send.connect(verbIn(c, out, 'mine'));
    const nodes = []; let tt = t;
    const KN = realSet('knock_hit') || B.knocks, k0 = Math.floor(Math.random() * KN.length);   // one hand: neighbouring takes
    for (let i = 0; i < n; i++) {
      const amp = db(-13 + (+o.gain || 0) + (i === 1 ? 1 : (i === n - 1 && n > 2) ? -1.5 : 0) + (Math.random() - 0.5));
      oneShot(c, KN[(k0 + i) % KN.length], tt, amp, lp, 0.97 + Math.random() * 0.06, nodes);
      tt += (o.interval || 0.3) * (0.93 + Math.random() * 0.14);
    }
    return { nodes, tEnd: tt + 0.5 };
  }
  function knock(o = {}) {
    if (!started) return { ended: Promise.resolve(false) };
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const S = knockOn(ctx, graph.fx, o, ctx.currentTime + 0.02 + Math.max(0, +o.delay || 0));
    emit('audio:knock', { side: o.side || 'left', n: o.n || 3 });
    setTimeout(() => endRes(true), (S.tEnd - ctx.currentTime) * 1000);
    return { ended };
  }

  // penTap({n, gain, delay}) -> {ok, ended, stop(ms)}: her pen tapping on her desk, impatient (haunt cue while you're away).
  //   n taps (default 6-10), 3-5 a second, irregular, now and then a quick pair, a hair faster toward the end. Real taps,
  //   never the same file twice running, pitch/level jittered. Her desk's place in the mix: the actions bus like her pen
  //   (so cut()/duck/muffle apply). All taps are put on the audio clock at once, so it keeps time in a hidden tab.
  //   delay (s) counts from the call. A new penTap() stops the one still running. ended -> true, or false if stopped.
  //   Bus event 'audio:penTap' {n, dur}.
  let penTapCur = null;
  function penTap(o = {}) {
    if (!started) return { ok: false, ended: Promise.resolve(false), stop() {} };
    if (penTapCur) penTapCur.stop(40);
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const out = gainNode(db(+o.gain || 0), BUS('actions')), srcs = [], t00 = performance.now();
    let stopped = false;
    const h = {
      ok: true, ended, n: 0, dur: 0,
      stop(ms = 30) {
        if (stopped) return; stopped = true;
        const T = Math.max(0.005, (+ms || 0) / 1000), t = ctx.currentTime;
        out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + T);
        srcs.forEach((s) => { try { s.stop(t + T + 0.01); } catch (e) { /* ignore */ } });
        setTimeout(() => { try { out.disconnect(); } catch (e) { /* ignore */ } }, T * 1000 + 200);
        if (penTapCur === h) penTapCur = null;
        endRes(false);
      },
    };
    penTapCur = h;
    load('pen_tap').then((r) => {
      const bufs = r ? r.bufs.filter(Boolean) : [];
      if (stopped) return;
      if (!bufs.length) { warn('pen_tap missing'); h.ok = false; endRes(false); return; }
      const n = clamp(Math.round(+o.n || 6 + Math.floor(Math.random() * 5)), 1, 30);
      const t0 = ctx.currentTime + 0.02 + Math.max(0, (+o.delay || 0) - (performance.now() - t00) / 1000);   // delay counts from the call
      let t = t0, last = -1, pair = false, tEnd = t0;
      for (let i = 0; i < n; i++) {
        let k; do { k = Math.floor(Math.random() * bufs.length); } while (k === last && bufs.length > 1); last = k;
        const g = rnd(-2.5, 1.5) + (pair ? -4 : 0) + (i === 0 ? -1.5 : 0);            // the second of a pair is the bounce
        const s = oneShot(ctx, bufs[k], t, db(g), out, rnd(0.95, 1.06)); srcs.push(s);
        tEnd = t + bufs[k].duration;
        if (!pair && i < n - 2 && Math.random() < 0.22) { pair = true; t += rnd(0.075, 0.11); continue; }
        pair = false;
        t += (Math.random() < 0.1 ? rnd(0.4, 0.55) : rnd(0.2, 0.33)) * (1 - 0.15 * i / n);   // waiting, getting shorter
      }
      h.n = n; h.dur = +(tEnd - t0).toFixed(2);
      srcs[srcs.length - 1].addEventListener('ended', () => {
        if (stopped) return;
        if (penTapCur === h) penTapCur = null;
        setTimeout(() => { try { out.disconnect(); } catch (e) { /* ignore */ } }, 100);
        endRes(true);
      });
      emit('audio:penTap', { n, dur: h.dur });
    }).catch(() => { if (!stopped) { h.ok = false; endRes(false); } });
    return h;
  }

  // chime({kind:'tts', gain, bus}): the platform's 弹幕朗读 cue. Two soft FM bell notes, G5 then C6, 0.15 s apart. ui bus.
  function makeChime(sr) {
    const n = Math.floor(sr * 0.9), y = new Float32Array(n);
    const note = (t0, f, amp) => {
      const i0 = Math.floor(t0 * sr);
      for (let i = 0; i + i0 < n; i++) {
        const t = i / sr, env = Math.min(1, t / 0.004) * Math.exp(-t / 0.22), idx = 0.9 * Math.exp(-t / 0.05);
        y[i0 + i] += amp * env * (Math.sin(2 * Math.PI * f * t + idx * Math.sin(2 * Math.PI * f * t)) + 0.18 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t / 0.08));
      }
    };
    note(0.005, 784, 0.85); note(0.155, 1046.5, 1);
    biq(y, 'lp', 6000, 0.7, sr);
    return peakTo(y, 0.9);
  }
  function chime(o = {}) {
    if (!started) return { ended: Promise.resolve(false) };
    const B = climaxBank(ctx), t = ctx.currentTime + 0.01 + Math.max(0, +o.delay || 0);
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const s2 = oneShot(ctx, B.chime, t, db(-21 + (+o.gain || 0)), BUS(o.bus || 'ui'));
    s2.addEventListener('ended', () => endRes(true));
    emit('audio:chime', { kind: o.kind || 'tts' });
    return { ended };
  }

  // flood({ms, gain}) -> {stop('cut'|'fade'), ended}: the 在吗 flood. The chat's own notification ping, over and over, faster
  // and faster (0.8 s apart -> 50 ms), pitched and panned all over, pushed into distortion over the last 40 % with a thin
  // high whine on top, then holding at the top until stopped. stop('cut') = dead stop (pair it with the wall vanishing).
  const PING_REAL_DB = -6;
  function flood(o = {}) {
    const dummy = { stop() {}, ended: Promise.resolve(false) };
    if (!started) return dummy;
    const dur = Math.max(1, (+o.ms || 12000) / 1000), t0 = ctx.currentTime + 0.03, G = +o.gain || 0;
    const F = gainNode(db(G - 4), BUS(o.bus || 'ui'));
    const sh = ctx.createWaveShaper(); sh.oversample = '4x';
    sh.curve = (() => { const N = 2048, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N / 2) - 1; cv[i] = Math.tanh(3 * x) / Math.tanh(3); } return cv; })();
    sh.connect(F);
    const pre = gainNode(0.33, sh);
    pre.gain.setValueAtTime(0.33, t0); pre.gain.setValueAtTime(0.33, t0 + dur * 0.6); pre.gain.exponentialRampToValueAtTime(2.2, t0 + dur);
    const comp = gainNode(1, F); sh.disconnect(); sh.connect(comp);   // (keeps one output node to fade)
    comp.gain.setValueAtTime(1, t0); comp.gain.setValueAtTime(1, t0 + dur * 0.6); comp.gain.linearRampToValueAtTime(0.55, t0 + dur);
    const wb = realPick('whine_thin');
    const wh = [3150, 3171].map((f) => {
      let s2;
      if (wb) { s2 = ctx.createBufferSource(); s2.buffer = wb; s2.loop = true; s2.loopStart = Math.random() * 2; s2.playbackRate.value = f / 1570; s2.start(t0, Math.random() * 3); }
      else { s2 = ctx.createOscillator(); s2.frequency.value = f; s2.start(t0); }
      return s2;
    });
    const wg = gainNode(0, F); wh.forEach((s2) => s2.connect(wg));
    wg.gain.setValueAtTime(0, t0); wg.gain.setValueAtTime(0, t0 + dur * 0.6); wg.gain.linearRampToValueAtTime(db(-36 + G + (wb ? 18 : 0)), t0 + dur);
    const PITCH = [-5, -3, 0, 0, 0, 2, 4, 7];
    let next = t0, stopped = false, timer = null, endRes, pingDb = -7.5; const nodes = [];
    const ended = new Promise((r) => { endRes = r; });
    load('ping').then((r) => {
      const buf = r && r.bufs[0]; if (!buf || stopped) return;
      pingDb = r.e.gain_db != null ? r.e.gain_db : (r.e.variants && r.e.variants[0].gain_db) || -7.5;
      const pump = () => {
        if (stopped) return;
        const until = ctx.currentTime + 0.6;
        while (next < until) {
          const k = clamp((next - t0) / dur, 0, 1);
          const s2 = ctx.createBufferSource(), rp = Math.random() < 0.45 ? realPick('ping_soft') : null;   // the site's ping + real ones
          s2.buffer = rp || buf;
          s2.playbackRate.value = Math.pow(2, PITCH[Math.floor(Math.random() * PITCH.length)] / 12) * (1 + (Math.random() - 0.5) * 0.02 * (1 + 3 * k));
          const g = ctx.createGain(); g.gain.value = db(pingDb + 2 + 4 * k + (Math.random() - 0.5) * 5 + (rp ? PING_REAL_DB : 0));
          s2.connect(g);
          if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = (Math.random() * 2 - 1) * (0.3 + 0.55 * k); g.connect(p); p.connect(pre); } else g.connect(pre);
          s2.start(Math.max(next, ctx.currentTime)); nodes.push(s2);
          s2.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } const i = nodes.indexOf(s2); if (i >= 0) nodes.splice(i, 1); };
          next += 0.8 * Math.pow(0.05 / 0.8, Math.min(1, k * 1.05)) * (0.65 + Math.random() * 0.7);
        }
      };
      pump(); timer = setInterval(pump, 200);
    });
    emit('audio:flood', { phase: 'start', ms: dur * 1000 });
    const safety = setTimeout(() => h.stop('fade'), (dur + 30) * 1000);
    const h = {
      ended,
      stop(mode) {
        if (stopped) return; stopped = true; clearInterval(timer); clearTimeout(safety);
        const t = ctx.currentTime, fade = mode === 'cut' ? 0.005 : 0.4;
        try { F.gain.cancelScheduledValues(t); F.gain.setValueAtTime(F.gain.value, t); F.gain.linearRampToValueAtTime(0, t + fade); } catch (e) { /* ignore */ }
        for (const s2 of nodes.slice()) { try { s2.stop(t + fade); } catch (e) { /* ignore */ } }
        wh.forEach((s2) => { try { s2.stop(t + fade + 0.01); } catch (e) { /* ignore */ } });
        setTimeout(() => { try { F.disconnect(); } catch (e) { /* ignore */ } endRes(true); }, (fade + 0.1) * 1000);
        emit('audio:flood', { phase: mode === 'cut' ? 'cut' : 'fade' });
      },
    };
    return h;
  }

  // glitch(kind, ms): the sound of a picture glitch, to pair with S.glitch(kind, ms).
  //   'hiccup' / 'freeze': the stream stalls: the live sound chops in 25-60 ms slices, with a digital buzz under it.
  //   'tear': the same chop + the digital tear and static of glitch_burst, cut to length.  -> {ended}
  function makeBuzz(sr) {
    const R = rng32(13), n = Math.floor(sr * 2), y = new Float32Array(n);
    let held = 0, ph = 0;
    const hold = Math.max(1, Math.floor(sr / 3800));
    for (let i = 0; i < n; i++) {
      ph += 117 / sr; if (ph >= 1) ph -= 1;
      if (i % hold === 0) held = Math.round((R() * 2 - 1) * 3) / 3;               // sample-and-hold, 3-bit noise
      const gate = (Math.floor(i / (sr * 0.019)) % 3) === 1 ? 0.25 : 1;
      y[i] = ((ph < 0.5 ? 0.6 : -0.6) + held * 0.5) * gate;
    }
    biq(y, 'hp', 90, 0.7, sr);
    return peakTo(y, 0.9);
  }
  const GLITCH_REAL_DB = 0;
  function glitch(kind, ms, o = {}) {
    if (kind && typeof kind === 'object') { o = kind; kind = o.kind; ms = o.ms; }
    kind = kind || 'hiccup';
    if (!started) return { ended: Promise.resolve(false) };
    const dur = clamp((+ms || (kind === 'tear' ? 500 : 360)) / 1000, 0.06, 3), t = ctx.currentTime + 0.004, G = +o.gain || 0;
    const p = graph.stut.gain;
    try {
      p.cancelScheduledValues(t); p.setValueAtTime(1, t);
      let x = t;
      while (x < t + dur) { const r = Math.random(); p.setValueAtTime(r < 0.42 ? 0 : r < 0.62 ? 0.35 : 1, x); x += 0.025 + Math.random() * 0.035; }
      p.setValueAtTime(1, t + dur);
    } catch (e) { /* ignore */ }
    const GB = kind === 'freeze' ? realPick('static_drop') : realPick('glitch_stut', kind === 'tear' ? 1 : 0);
    if (GB) oneShot(ctx, GB, t, db((kind === 'tear' ? -12 : kind === 'freeze' ? -15 : -13) + G + GLITCH_REAL_DB), graph.fx, 1, null, Math.random() * Math.max(0, GB.duration - dur - 0.05), Math.max(0.09, Math.min(dur, GB.duration)));
    else oneShot(ctx, climaxBank(ctx).buzz, t, db((kind === 'tear' ? -24 : -27) + G), graph.fx, 1, null, Math.random() * 1.2, Math.max(0.09, dur));
    if (kind === 'tear') {
      load('glitch_burst').then((r) => {
        const buf = r && r.bufs[0]; if (!buf) return;
        oneShot(ctx, buf, Math.max(t, ctx.currentTime), db((r.e.gain_db || 0) - 6 + G), graph.fx, 1, null, 0, Math.min(buf.duration, Math.max(0.12, dur)));
      });
    }
    emit('audio:glitch', { kind, ms: dur * 1000 });
    return { ended: new Promise((r) => setTimeout(() => r(true), dur * 1000 + 20)) };
  }

  // ------------------------------------------------------------ the machine voice: your computer reading your words
  // mech(text, {gain, wait}) -> Promise<bool>. Her own TTS of the text is only the modulator: a 22-band channel vocoder puts
  // its spectral envelope on a fixed 92 Hz buzz (no intonation at all), formants shifted down 12 %, hiss bands for s/sh/x;
  // then 5-bit crush, a 157 Hz ring modulator and a 300 Hz-3.6 kHz PA-speaker band, squeezed flat. Nothing like her.
  // The TTS gets `wait` ms (default 2500; call mechPrepare(text) early to have it ready). Late or missing: the browser's
  // local voice at pitch 0.1 / rate 0.75. Resolves false if nothing could speak (the caller can type it on screen).
  // The text is kept in memory only (a small LRU of fetched clips).
  const MECH = { f0: 92, n: 22, lo: 170, hi: 6800, shift: 0.88, q: 5.5, envHz: 34, preDb: 9, outDb: -2 };
  const mechCurves = {};
  function mechCurve(k) {
    if (mechCurves[k]) return mechCurves[k];
    const N = 4096, cv = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i / (N / 2) - 1; cv[i] = k === 'abs' ? Math.abs(x) : k === 'gate' ? clamp((x - 0.03) / 0.05, 0, 1) : Math.round(x * 16) / 16; }
    return (mechCurves[k] = cv);
  }
  function mechOn(c, out, buf, o, t) {
    const nodes = [], conn = [], G = +o.gain || 0;
    const mk = (type, f, q) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; conn.push(b); return b; };
    const gn = (v) => { const g = c.createGain(); g.gain.value = v; conn.push(g); return g; };
    const src = c.createBufferSource(); src.buffer = buf; nodes.push(src);
    // carriers
    const saw = c.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = MECH.f0;
    const sq = c.createOscillator(); sq.type = 'square'; sq.frequency.value = MECH.f0;
    const carLo = gn(1), carHi = gn(1), sqG = gn(0.35);
    saw.connect(carLo); sq.connect(sqG); sqG.connect(carLo);
    const sawHi = gn(0.45); saw.connect(sawHi); sawHi.connect(carHi);
    const nz = c.createBufferSource(); nz.buffer = c === ctx ? noiseBuffer() : climaxBank(c).noise; nz.loop = true;
    const nzG = gn(0.9); nz.connect(nzG); nzG.connect(carHi);
    nodes.push(saw, sq, nz);
    const sum = gn(1);
    for (let i = 0; i < MECH.n; i++) {
      const fc = MECH.lo * Math.pow(MECH.hi / MECH.lo, i / (MECH.n - 1));
      const a1 = mk('bandpass', fc, MECH.q), a2 = mk('bandpass', fc, MECH.q);
      const rect = c.createWaveShaper(); rect.curve = mechCurve('abs'); conn.push(rect);
      const e1 = mk('lowpass', MECH.envHz, 0.5), e2 = mk('lowpass', MECH.envHz, 0.5);
      const k = gn(Math.sqrt(fc / 500) * 3);
      src.connect(a1); a1.connect(a2); a2.connect(rect); rect.connect(e1); e1.connect(e2); e2.connect(k);
      const s1 = mk('bandpass', fc * MECH.shift, MECH.q), s2 = mk('bandpass', fc * MECH.shift, MECH.q);
      const vca = gn(0); k.connect(vca.gain);
      (fc > 3000 ? carHi : carLo).connect(s1); s1.connect(s2); s2.connect(vca); vca.connect(sum);
    }
    // the PA speaker: band-limited, crushed, ring-modulated, flat
    const hp = mk('highpass', 300, 0.7), pk = mk('peaking', 1900, 1); pk.gain.value = 5;
    const lp1 = mk('lowpass', 3600, 0.7), lp2 = mk('lowpass', 3600, 0.7);
    const crush = c.createWaveShaper(); crush.curve = mechCurve('crush'); conn.push(crush);
    // squeezed flat first, brought up to just under full scale, THEN crushed (so quiet parts don't fall between the steps)
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -34; comp.knee.value = 3; comp.ratio.value = 10; comp.attack.value = 0.002; comp.release.value = 0.06; conn.push(comp);
    const pre = gn(db(o.preDb != null ? +o.preDb : MECH.preDb));
    // a hard gate on the modulator's own level: dead silence between words, no carrier leaking into the pauses
    const gHp = mk('highpass', 200, 0.7), gRect = c.createWaveShaper(); gRect.curve = mechCurve('abs'); conn.push(gRect);
    const gl1 = mk('lowpass', 25, 0.5), gl2 = mk('lowpass', 25, 0.5), gk = gn(4), gSh = c.createWaveShaper(); gSh.curve = mechCurve('gate'); conn.push(gSh);
    const gate = gn(0);
    src.connect(gHp); gHp.connect(gRect); gRect.connect(gl1); gl1.connect(gl2); gl2.connect(gk); gk.connect(gSh); gSh.connect(gate.gain);
    sum.connect(gate); gate.connect(hp); hp.connect(pk); pk.connect(comp); comp.connect(pre); pre.connect(crush); crush.connect(lp1); lp1.connect(lp2);
    const rm = gn(0), rmo = c.createOscillator(); rmo.frequency.value = 157; rmo.connect(rm.gain); nodes.push(rmo);
    const outG = gn(db(G + MECH.outDb)), rmMix = gn(0.4), dry = gn(0.8);
    lp2.connect(rm); rm.connect(rmMix); lp2.connect(dry); rmMix.connect(outG); dry.connect(outG); outG.connect(out);
    for (const n of [saw, sq, nz, rmo]) n.start(t);
    src.start(t + 0.03);
    const tEnd = t + 0.03 + buf.duration + 0.15;
    for (const n of [saw, sq, nz, rmo]) n.stop(tEnd);
    return { src, nodes, tEnd, free() { for (const n of conn) { try { n.disconnect(); } catch (e) { /* ignore */ } } } };
  }
  const mechCache = new Map();
  function mechPrepare(text) {
    text = String(text || '').trim();
    if (!text || !(WW.api && WW.api.tts)) return Promise.resolve(null);
    if (!mechCache.has(text)) {
      const p = Promise.resolve(WW.api.tts(text, '', 'soft')).then((u) => {
        if (!u) return null;
        return fetch(u).then((r) => r.arrayBuffer()).finally(() => { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } });
      }).catch(() => null);
      mechCache.set(text, p);
      p.then((ab) => { if (!ab) mechCache.delete(text); });
      while (mechCache.size > 12) mechCache.delete(mechCache.keys().next().value);
    }
    return mechCache.get(text);
  }
  function mechSpeech(text, o = {}) {
    return new Promise((resolve) => {
      let synth = null; try { synth = root.speechSynthesis; } catch (e) { synth = null; }
      if (!synth || !root.SpeechSynthesisUtterance) { resolve(false); return; }
      const pickV = () => { try { return synth.getVoices().filter((v) => /^zh/i.test(v.lang) && v.localService !== false && !/natural|online|neural/i.test(v.name)); } catch (e) { return []; } };
      let started2 = false;
      const go = () => {
        if (started2) return; started2 = true;
        const vs = pickV(); if (!vs.length) { resolve(false); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.voice = vs[0]; u.lang = vs[0].lang; u.rate = o.rate || 0.75; u.pitch = o.pitch != null ? o.pitch : 0.1; u.volume = 1;
        let done = false; const fin = (ok) => { if (!done) { done = true; resolve(ok); } };
        u.onend = () => fin(true); u.onerror = () => fin(false);
        try { synth.cancel(); synth.speak(u); } catch (e) { fin(false); return; }
        emit('audio:mech', { phase: 'start', via: 'speech' });
        setTimeout(() => fin(true), 1500 + [...text].length * 500);
      };
      if (!pickV().length) { try { synth.onvoiceschanged = () => { synth.onvoiceschanged = null; go(); }; } catch (e) { /* ignore */ } setTimeout(go, 600); } else go();
    });
  }
  function mech(text, o = {}) {
    text = String(text || '').trim();
    if (!text) return Promise.resolve(false);
    const wait = o.wait != null ? +o.wait : 2500;
    const abP = mechPrepare(text);
    return Promise.race([abP, new Promise((r) => setTimeout(() => r('late'), wait))]).then((ab) => {
      if (!ab || ab === 'late' || !started || ctx.state !== 'running') return mechSpeech(text, o);
      return bufferOf(ab).then((buf) => new Promise((res) => {
        const S = mechOn(ctx, o.out || graph.vfx, buf, o, ctx.currentTime + 0.02);   // o.out: volume.js's own path
        voiceDuck(true); emit('audio:mech', { phase: 'start', via: 'vocoder', dur: +buf.duration.toFixed(2) });
        let done = false;
        const fin = () => { if (done) return; done = true; voiceDuck(false); setTimeout(() => S.free(), 300); emit('audio:mech', { phase: 'end' }); res(true); };
        S.src.onended = () => setTimeout(fin, 120);
        setTimeout(fin, (S.tEnd - ctx.currentTime) * 1000 + 800);
      })).catch(() => mechSpeech(text, o));
    });
  }

  // ------------------------------------------------------------ the music arc (music.stage(n), driven by the director)
  const ARC_BOX = [
    { id: 'box_rainy_tuesday', title: '下雨的周二', file: 'audio/music/arc/box_rainy_tuesday.mp3', lufs: -22.4, gain_db: -3 },
    { id: 'box_hot_cocoa', title: '热可可', file: 'audio/music/arc/box_hot_cocoa.mp3', lufs: -22.5, gain_db: -3 },
    { id: 'box_desk_lamp', title: '台灯', file: 'audio/music/arc/box_desk_lamp.mp3', lufs: -22.4, gain_db: -3 },
    { id: 'box_good_night', title: '晚安', file: 'audio/music/arc/box_good_night.mp3', lufs: -22.4, gain_db: -3 },
  ];
  const DRONES = { low: 'audio/music/arc/drone_low.mp3', dis: 'audio/music/arc/drone_dis.mp3' };
  const arc = { stage: 0, want: 0, timer: null, sub: [], drones: {}, frag: null, calm: false, log: [] };
  // heavy-tailed waits: mostly around `mean`, sometimes much shorter, sometimes very long. Nothing to count.
  const arcWait = (mean, lo, hi) => clamp(mean * Math.exp((Math.random() + Math.random() + Math.random() - 1.5) * 1.0), lo, hi) * 1000;
  function arcLater(ms, fn) { const id = setTimeout(() => { arc.sub = arc.sub.filter((x) => x !== id); fn(); }, ms); arc.sub.push(id); return id; }
  function arcNote(what) { arc.log.push([Math.round(performance.now() / 1000), arc.stage, what]); if (arc.log.length > 40) arc.log.shift(); emit('music:arc', { stage: arc.stage, event: what }); }
  function droneOn(name, gainDb, fadeSec) {
    let D = arc.drones[name];
    if (!D) {
      const el = new Audio(); el.crossOrigin = 'anonymous'; el.loop = true; el.preload = 'auto'; el.src = url(DRONES[name]);
      const node = ctx.createMediaElementSource(el), g = gainNode(0, graph.music); node.connect(g);
      D = arc.drones[name] = { el, g, on: false };
    }
    D.on = true;
    if (D.el.paused) { try { D.el.currentTime = Math.random() * 50; } catch (e) { /* ignore */ } D.el.play().catch(() => null); }
    const t = ctx.currentTime, p = D.g.gain;
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); if (fadeSec > 0.05) p.linearRampToValueAtTime(db(gainDb), t + fadeSec); else p.setValueAtTime(db(gainDb), t); } catch (e) { /* ignore */ }
  }
  function droneOff(name, fadeSec) {
    const D = arc.drones[name]; if (!D || !D.on) return;
    D.on = false;
    const t = ctx.currentTime, p = D.g.gain;
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); if (fadeSec > 0.05) p.linearRampToValueAtTime(0, t + fadeSec); else p.setValueAtTime(0, t); } catch (e) { /* ignore */ }
    setTimeout(() => { if (!D.on) { try { D.el.pause(); } catch (e) { /* ignore */ } } }, (fadeSec + 0.2) * 1000);
  }
  function fragOff() { clearTimeout(arc.frag); arc.frag = null; if (music.fragG) setP(music.fragG.gain, 1, 0.004); }
  function fragOn() {
    // the lo-fi only in pieces: on for 2-9 s, gone for 1-6 s, a different place in the track every time, hard cuts
    fragOff();
    let on = true;
    const step = () => {
      on = !on;
      const el = music.el;
      if (on && el && el.duration && isFinite(el.duration)) { try { el.currentTime = Math.random() * Math.max(1, el.duration - 10); } catch (e) { /* ignore */ } }
      if (music.fragG) setP(music.fragG.gain, on ? 1 : 0, 0.003);
      arc.frag = setTimeout(step, (on ? rnd(2, 9) : rnd(1, 6)) * 1000);
    };
    arc.frag = setTimeout(step, rnd(3, 8) * 1000);
  }
  function ensureArcList() {
    return getLists().then((L) => { if (!L.arc) L.arc = ARC_BOX.map((t) => normTrack(t, 'arc')); return L; });
  }
  function playList(name, idx) {
    return ensureArcList().then((L) => {
      const list = L[name]; if (!list || !list.length) return;
      music.listName = name; music.stopAfter = false;
      startTrack(idx != null ? idx : Math.floor(Math.random() * list.length));
    });
  }
  function sweetTrack() {
    // a perfectly normal, sweet track: no distortion, no detune, no drone
    musicApi.distort('reset'); music.detune = 1; applyRate(1);
    return playList('now', Math.floor(Math.random() * Math.min(8, (music.lists && music.lists.now || []).length || 1)));
  }
  function barRepeat() {
    const el = music.el; if (!el || !musicLive()) return;
    const back = rnd(2.0, 3.4);                      // about one bar at her tempos
    const p = music.dGain.gain, t = ctx.currentTime, v = p.value;
    try { p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(0, t + 0.02); p.setValueAtTime(0, t + 0.06); p.linearRampToValueAtTime(v, t + 0.09); } catch (e) { /* ignore */ }
    setTimeout(() => { try { el.currentTime = Math.max(0, el.currentTime - back); } catch (e) { /* ignore */ } }, 25);
  }
  function sag(depth, sec) {
    const t0 = performance.now(), base = music.detune || 1;
    const id = setInterval(() => {
      const k = (performance.now() - t0) / (sec * 1000);
      if (k >= 1) { clearInterval(id); music.detune = base; applyRate(music.rateNow); return; }
      music.detune = base * (1 - depth * Math.sin(Math.PI * k)); applyRate(music.rateNow);
    }, 120);
    arc.sub.push(id);
  }
  function hardDrop(sec, then) {
    // a dead stop of the whole bed (music, drones, rain, room), then `then` while it is silent
    bedHole(ctx.currentTime + 0.003, sec, 0.003, 0.02);
    if (then) arcLater(Math.min(sec * 500, 1500), then);
  }
  const arcBusy = () => !started || want.cut !== 'restore' || (WW.climax && WW.climax.running) || (music.el && music.pausedAt);
  function arcPick(table) { let r = Math.random() * table.reduce((a, x) => a + x[0], 0); for (const x of table) { r -= x[0]; if (r <= 0) return x[1]; } return table[table.length - 1][1]; }
  function arcTick() {
    const n = arc.stage;
    if (n < 2) return;
    if (arcBusy()) { arc.timer = setTimeout(arcTick, 5000); return; }
    let next = 60;
    if (n === 2) {
      const ev = arcPick([[35, 'wow'], [25, 'bar'], [15, 'sag'], [8, 'drop'], [17, 'none']]);
      if (ev === 'wow' && musicLive()) musicApi.distort('wow', { sec: rnd(2, 4), depth: rnd(0.008, 0.016) });
      else if (ev === 'bar') barRepeat();
      else if (ev === 'sag') sag(rnd(0.008, 0.016), rnd(18, 34));
      else if (ev === 'drop') { hardDrop(rnd(1.4, 3.2), () => { const el = music.el; if (el && el.duration) { try { el.currentTime = (el.currentTime + rnd(3, 9)) % el.duration; } catch (e) { /* ignore */ } } }); }
      arcNote(ev); next = arcWait(75, 22, 220);
    } else if (n === 3) {
      if (arc.calm) {
        // the calm ends the only way it can: everything gone, then the music box and the drone are just there
        arc.calm = false;
        hardDrop(rnd(3, 7), () => { music.detune = 0.985; playList('arc'); droneOn('low', -7.5, 0); });
        arcNote('calm-end'); next = arcWait(70, 30, 160);
      } else {
        let ev = arcPick([[24, 'calm'], [20, 'wow'], [14, 'bar'], [14, 'shadow'], [16, 'sag'], [14, 'oddity'], [12, 'none']]);
        if (ev === 'oddity') ev = oddGated() ? 'none' : 'odd:' + oddity();
        if (ev === 'calm') {
          arc.calm = true;
          hardDrop(rnd(2, 4.5), () => { droneOff('low', 0); musicApi.distort('reset'); music.nextList = null; sweetTrack(); });
          arcNote('calm'); arc.timer = setTimeout(arcTick, arcWait(105, 55, 190)); return;
        }
        if (ev === 'wow' && musicLive()) musicApi.distort('wow', { sec: rnd(3, 5), depth: rnd(0.018, 0.03) });
        else if (ev === 'bar') barRepeat();
        else if (ev === 'shadow') corrupt('shadow', { phase: 'start' });
        else if (ev === 'sag') sag(rnd(0.015, 0.03), rnd(15, 30));
        arcNote(ev); next = arcWait(55, 18, 150);
      }
    } else if (n === 4) {
      if (arc.calm) {
        arc.calm = false;
        hardDrop(rnd(2, 6), () => { music.detune = 0.975; applyRate(music.rateNow); droneOn('dis', -1.5, 0); droneOn('low', -9, 0); fragOn(); });
        arcNote('calm-end'); next = arcWait(40, 12, 110);
      } else {
        const ev = arcPick([[34, 'drop'], [20, 'calm'], [16, 'shadow'], [14, 'wow'], [16, 'none']]);
        if (ev === 'calm') {
          arc.calm = true;
          hardDrop(rnd(1.5, 3.5), () => { fragOff(); droneOff('dis', 0); droneOff('low', 0); sweetTrack(); });
          arcNote('calm'); arc.timer = setTimeout(arcTick, arcWait(40, 18, 95)); return;
        }
        if (ev === 'drop') hardDrop(rnd(1, 5));
        else if (ev === 'shadow') corrupt('shadow', { phase: 'start' });
        else if (ev === 'wow' && musicLive()) musicApi.distort('wow', { sec: rnd(2, 4), depth: rnd(0.02, 0.035) });
        arcNote(ev); next = arcWait(38, 10, 120);
      }
    }
    arc.timer = setTimeout(arcTick, next);
  }
  // ---- oddities: sound only, nothing on screen, no chat. Visible time only; never in a peak, a game, the climax or a cut.
  // oddity(kind) plays one now: 'sag' (the music, or the rain/room if no music, sags in pitch over 3-6 s, then one heavy
  // thud nearby, as if something hit the floor or the wall, and it all snaps back), 'knock' (one distant knock), 'dropout'
  // (room tone + rain gone for ~1 s), 'upstairs' (one faint footstep above you), 'stutter' (the music skips once).
  // Emits audio:oddity {kind, stage} at the moment it lands (the thud, for 'sag').
  const ODD_KINDS = {
    1: [[70, 'sag'], [8, 'knock'], [8, 'dropout'], [8, 'upstairs'], [6, 'stutter']],
    2: [[55, 'sag'], [12, 'knock'], [11, 'dropout'], [12, 'upstairs'], [10, 'stutter']],
    3: [[45, 'sag'], [15, 'knock'], [13, 'dropout'], [15, 'upstairs'], [12, 'stutter']],
  };
  const odd = { iv: null, acc: 0, due: 0, count: 0, cap: 0, busy: false, log: [] };
  const gameOn = () => !!(WW.games && WW.games.running);
  function oddGated() {
    return !started || document.hidden || want.cut !== 'restore' || odd.busy || (typeof wrong !== 'undefined' && wrong.busy) || gameOn() || !!(WW.climax && WW.climax.running) ||
      !!(WW.director && WW.director.peakQuiet && WW.director.peakQuiet());
  }
  function oddThud(G) {
    const side = Math.random() < 0.5 ? -1 : 1, t = ctx.currentTime + 0.004;
    const pos = Math.random() < 0.55 ? { x: side * rnd(1.6, 2.4), y: -1.1, z: rnd(-0.6, 1.6) }   // the floor, beside / behind you
      : { x: side * rnd(2.2, 3), y: rnd(-0.2, 0.6), z: rnd(-1.2, 1.2) };                         // the wall
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = rnd(380, 520); lp.Q.value = 0.6;
    lp.connect(placeChain(ctx, pos, graph.fx));
    const send = gainNode(db(-12), verbIn(ctx, graph.fx, 'mine')); lp.connect(send);
    const th = realPick('thump_low');
    if (th) oneShot(ctx, th, t, db(-12 + G), lp, rnd(0.8, 0.9));
    oneShot(ctx, climaxBank(ctx).thump, t, db(-17 + G), graph.fx, rnd(0.85, 0.95));         // the sub, felt
    buzz(60);
    setTimeout(() => { try { lp.disconnect(); send.disconnect(); } catch (e) { /* ignore */ } }, 3000);
  }
  function oddity(kind, o = {}) {
    if (!started || odd.busy) return null;
    const st = clamp(arc.stage || 1, 1, 3);
    kind = kind || arcPick(ODD_KINDS[st]);
    if (kind === 'stutter' && !musicLive()) kind = 'dropout';
    const safeM = !!WW.safeMode, G = (+o.gain || 0) + (safeM ? -7 : 0), t = ctx.currentTime + 0.005;
    const done = () => { odd.log.push([Math.round(performance.now() / 1000), st, kind]); if (odd.log.length > 20) odd.log.shift(); emit('audio:oddity', { kind, stage: arc.stage }); };
    if (kind === 'sag') {
      const sec = o.sec || rnd(3, 6), depth = (o.depth || rnd(0.035, 0.06)) * (safeM ? 0.6 : 1);
      odd.busy = true;
      bedRate(1 - depth, sec);
      setTimeout(() => {
        odd.busy = false;
        if (want.cut !== 'restore') { bedRate(1, 0.3); return; }     // a cut came in the middle: just let go
        oddThud(G); bedRate(1, 0.035); done();                       // the thud, and everything is fine again
      }, sec * 1000);
    } else if (kind === 'knock') {
      const side = Math.random() < 0.5 ? 'left' : 'right';
      knock({ n: 1, side, gain: -6 + G, pos: { x: (side === 'left' ? -1 : 1) * rnd(2.4, 3.2), y: rnd(0.1, 0.6), z: rnd(3.5, 5) } });
      done();
    } else if (kind === 'dropout') {
      const len = rnd(0.8, 1.3);
      for (const b of ['rain', 'room']) {
        const p = graph[b].gain, v = p.value;
        try { p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(0, t + 0.004); p.setValueAtTime(0, t + len); p.linearRampToValueAtTime(v, t + len + 0.006); } catch (e) { /* ignore */ }
      }
      done();
    } else if (kind === 'upstairs') {
      const B = stepBank(ctx), stp = realPick('step_real') || B.steps[Math.floor(Math.random() * B.steps.length)];
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = rnd(420, 600); lp.Q.value = 0.5;
      lp.connect(placeChain(ctx, { x: rnd(-1.5, 1.5), y: 2.8, z: rnd(-1, 2) }, graph.fx));
      const send = gainNode(db(-10), verbIn(ctx, graph.fx, 'mine')); lp.connect(send);
      oneShot(ctx, stp, t, db(-25 + G), lp, rnd(0.78, 0.86));
      setTimeout(() => { try { lp.disconnect(); send.disconnect(); } catch (e) { /* ignore */ } }, 3000);
      done();
    } else if (kind === 'stutter') {
      corrupt('jerk', { phase: 'step' });
      done();
    } else return null;
    return kind;
  }
  // ---- sound wrongness (v5-rethink §4.2): atmosphere, not stings. From S2, never on a peak / game / climax / cut, never
  // stacked: at least 25 s clear of any oddity, wrongness, scream or pound. Visible seconds, heavy-tailed waits.
  // wrong(kind) plays one now (test / director); each emits audio:wrong {kind, ...} when it lands.
  //   pen      she stops writing; the pen goes on for 1-2 s with no hand (armed until her next stop, up to 90 s)
  //   rain     the stream's rain stops; rain goes on in YOUR headphones, wider and closer, 20-40 s; then hers comes back
  //   breath   somebody else breathing, very low, inside her room tone, 10-15 s (own budget: 2 a stage; not a close breath)
  //   silence  everything but her own sounds (pen, keys, chair) drops out for 6-10 s
  //   clock    S3, once: slow steps upstairs exactly on each of your local minute boundaries, 3-5 minutes running
  const WRONG_KINDS = {
    2: [[30, 'pen'], [22, 'rain'], [22, 'breath'], [16, 'silence']],
    3: [[20, 'pen'], [16, 'rain'], [20, 'breath'], [20, 'silence'], [24, 'clock']],
  };
  const wrong = { iv: null, acc: 0, due: 0, busy: false, last: -1e9, penArmed: 0, penHold: null, breathN: {}, clock: null, log: [], nodes: [] };
  function wrongNote(kind, extra) {
    wrong.last = performance.now();
    wrong.log.push([Math.round(performance.now() / 1000), arc.stage, kind]); if (wrong.log.length > 20) wrong.log.shift();
    emit('audio:wrong', Object.assign({ kind, stage: arc.stage }, extra || {}));
  }
  const wrongClear = () => {
    const now = performance.now(), lastOdd = odd.log.length ? odd.log[odd.log.length - 1][0] * 1000 : -1e9;
    return now - wrong.last > 25000 && now - lastOdd > 25000 && now - screamLast > 30000 && now - poundLast.at > 30000;
  };
  const nearMinute = (sec) => { if (!wrong.clock) return false; const ms = Date.now() % 60000; return ms < sec * 1000 || ms > 60000 - sec * 1000; };
  // the pen: called for every stage 'pen' event / api.pen()
  function penStage(on) {
    on = !!on;
    if (on) { if (wrong.penHold) { clearTimeout(wrong.penHold); wrong.penHold = null; } pen.set(true); return; }
    if (wrong.penHold) return;
    if (wrong.penArmed && performance.now() < wrong.penArmed && pen.on && !oddGated()) {
      wrong.penArmed = 0;
      const ms = Math.round(rnd(1000, 2000));
      wrong.penHold = setTimeout(() => { wrong.penHold = null; pen.set(false); }, ms);
      wrongNote('pen', { ms });
      return;
    }
    pen.set(false);
  }
  function rainSwap(len) {
    if (!want.rain || want.far || want.cut !== 'restore' || !ambi.layers.some((L) => /^rain/.test(L.key))) return false;
    const t = ctx.currentTime + 0.01, out = gainNode(0, graph.fx), N = [out];
    // yours: the same rain, other phases, no far filter, a little brighter and spread wide around your head
    const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 3200; hs.gain.value = 2.5; hs.connect(out); N.push(hs);
    const lay = [['rain_window', -0.85], ['rain_window', 0.85], ['rain_distant', -0.6], ['rain_gutter', 0.7]];
    Promise.all(lay.map(([k]) => load(k).catch(() => null))).then((R) => {
      R.forEach((r, i) => {
        if (!r || !r.bufs[0] || !N.length) return;
        const p = ctx.createStereoPanner(); p.pan.value = lay[i][1]; p.connect(hs); N.push(p);
        const L = loopSource(r.bufs[0], r.e, p, r.e.gain_db - (lay[i][0] === 'rain_window' ? 3 : 0), true); N.push(L.src, L.g);
      });
    });
    const p = graph.rain.gain, lvl = db(MIX.bedDb + 1.5);
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + 0.12); } catch (e) { /* ignore */ }
    out.gain.setValueAtTime(0, t + 0.02); out.gain.linearRampToValueAtTime(lvl, t + 0.16);
    wrong.busy = true; wrong.nodes = N;
    setTimeout(() => {
      wrong.busy = false;
      const t2 = ctx.currentTime + 0.01;
      if (want.cut === 'restore') { try { p.cancelScheduledValues(t2); p.setValueAtTime(p.value, t2); p.linearRampToValueAtTime(1, t2 + 0.25); } catch (e) { /* ignore */ } }
      try { out.gain.cancelScheduledValues(t2); out.gain.setValueAtTime(out.gain.value, t2); out.gain.linearRampToValueAtTime(0, t2 + 0.25); } catch (e) { /* ignore */ }
      setTimeout(() => { for (const n of N) { try { n.stop && n.stop(); } catch (e) { /* ignore */ } try { n.disconnect(); } catch (e) { /* ignore */ } } N.length = 0; }, 600);
      emit('audio:wrong', { kind: 'rain', phase: 'back' });
    }, len * 1000);
    return true;
  }
  function otherBreath(len) {
    const k = 's' + (arc.stage || 0); if ((wrong.breathN[k] || 0) >= 2) return false;
    wrong.breathN[k] = (wrong.breathN[k] || 0) + 1;
    const t0 = ctx.currentTime + 0.05, out = gainNode(1, graph.room), N = [out];
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = 0.5; N.push(lp);
    const pn = ctx.createStereoPanner(); pn.pan.value = rnd(-0.45, 0.45); lp.connect(pn); pn.connect(out); N.push(pn);
    const send = gainNode(db(-8), verbIn(ctx, out, 'her')); lp.connect(send); N.push(send);
    load('breath_in').then((r) => {
      const ins = (r && r.bufs.filter(Boolean)) || [], outs = (REAL.breath_out && !realOff ? REAL.breath_out : []);
      if (!ins.length && !outs.length) return;
      let t = t0, i = 0;
      while (t < t0 + len - 2) {
        const ramp = Math.min(1, 0.45 + i * 0.3);       // comes up out of the room tone, never above it
        if (ins.length) oneShot(ctx, ins[i % ins.length], t, db(-28) * ramp, lp, 0.8, N);
        if (outs.length) oneShot(ctx, outs[i % outs.length], t + 1.55, db(-34) * ramp, lp, 0.78, N);
        t += rnd(4.2, 5.2); i++;
      }
    }).catch(() => null);
    setTimeout(() => { for (const n of N) { try { n.disconnect(); } catch (e) { /* ignore */ } } }, (len + 4) * 1000);
    return true;
  }
  function trueSilence(len) {
    if (want.cut !== 'restore') return false;
    const t = ctx.currentTime + 0.005, keys = ['music', 'rain', 'room', 'ui', 'bed', 'realroom'];
    for (const b of keys) { const p = graph[b].gain; try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + 0.004); } catch (e) { /* ignore */ } }
    wrong.busy = true;
    setTimeout(() => {
      wrong.busy = false;
      if (want.cut !== 'restore') return;                      // a cut took over: its restore puts everything back
      setP(graph.music.gain, want.musicOn ? 1 : 0, 0.006);
      for (const b of ['rain', 'room', 'ui', 'bed']) setP(graph[b].gain, 1, 0.006);
      emit('audio:wrong', { kind: 'silence', phase: 'back' });
    }, len * 1000);
    return true;
  }
  // footsteps above you on the minute: 4-6 slow steps crossing the ceiling, starting on :00 of your clock
  function clockSteps(at) {
    const B = stepBank(ctx), n = 4 + Math.floor(Math.random() * 3), dir = Math.random() < 0.5 ? -1 : 1, x0 = -dir * rnd(0.8, 1.6), z0 = rnd(-0.5, 1.5);
    const fc = rnd(430, 560), safeM = WW.safeMode ? -6 : 0, N = [];
    const send = gainNode(db(-10), verbIn(ctx, graph.fx, 'mine')); N.push(send);
    let tt = at;
    for (let i = 0; i < n; i++) {
      const stp = realPick('step_real') || B.steps[Math.floor(Math.random() * B.steps.length)];
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = fc; lp.Q.value = 0.5; N.push(lp);
      lp.connect(placeChain(ctx, { x: x0 + (i / (n - 1)) * (-2 * x0), y: 2.8, z: z0 + i * 0.15 }, graph.fx)); lp.connect(send);
      oneShot(ctx, stp, tt, db(-30 + safeM + (i === 0 || i === n - 1 ? -2 : 0)), lp, rnd(0.78, 0.84));
      tt += rnd(1.0, 1.25);
    }
    setTimeout(() => { for (const x of N) { try { x.disconnect(); } catch (e) { /* ignore */ } } }, (tt - ctx.currentTime + 4) * 1000);
    return tt - at;
  }
  function clockStart(mins) {
    if (wrong.clock) return false;
    const C = wrong.clock = { left: mins, ids: [] };
    const next = () => {
      if (wrong.clock !== C) return;
      if (C.left <= 0) { wrong.clock = null; emit('audio:wrong', { kind: 'clock', phase: 'end' }); return; }
      const ms = 60000 - (Date.now() % 60000);
      C.ids.push(setTimeout(() => {
        if (wrong.clock !== C) return;
        const lead = (60000 - (Date.now() % 60000)) % 60000 / 1000;   // ~0.25 s to the boundary: schedule on the audio clock
        C.left--;
        if (!oddGated() && !wrong.busy) { clockSteps(ctx.currentTime + Math.min(lead, 1)); wrongNote('clock', { at: new Date(Date.now() + lead * 1000).toTimeString().slice(0, 8), left: C.left }); }
        next();
      }, Math.max(0, ms - 250)));
    };
    next();
    return true;
  }
  function wrongStop() {
    clearInterval(wrong.iv); wrong.iv = null; wrong.penArmed = 0;
    if (wrong.clock) { wrong.clock.ids.forEach(clearTimeout); wrong.clock = null; }
  }
  function wrongDo(kind, o = {}) {
    if (!started) return null;
    const st = clamp(arc.stage || 2, 2, 3);
    kind = kind || arcPick(WRONG_KINDS[st]);
    if (kind === 'pen') {
      if (o.now && pen.on) { wrong.penArmed = performance.now() + 90000; penStage(false); return 'pen'; }
      wrong.penArmed = performance.now() + (o.window || 90000); emit('audio:wrong', { kind: 'pen', phase: 'armed' }); return 'pen';
    }
    if (kind === 'rain') return rainSwap(o.sec || rnd(20, 40)) ? (wrongNote('rain'), 'rain') : null;
    if (kind === 'breath') { const len = o.sec || rnd(10, 15); return otherBreath(len) ? (wrongNote('breath', { sec: +len.toFixed(1) }), 'breath') : null; }
    if (kind === 'silence') { const len = o.sec || rnd(6, 10); return trueSilence(len) ? (wrongNote('silence', { sec: +len.toFixed(1) }), 'silence') : null; }
    if (kind === 'clock') return clockStart(o.mins || 3 + Math.floor(Math.random() * 3)) ? (emit('audio:wrong', { kind: 'clock', phase: 'start' }), 'clock') : null;
    return null;
  }
  function wrongPlan(first) {
    wrong.acc = 0;
    wrong.due = first ? rnd(45, 150) : arc.stage >= 3 ? arcWait(100, 40, 300) / 1000 : arcWait(130, 50, 380) / 1000;
  }
  function wrongTick() {
    if (document.hidden) return;
    wrong.acc += 1;
    if (wrong.acc < wrong.due) return;
    if (oddGated() || wrong.busy || wrong.penHold || !wrongClear() || nearMinute(10)) { wrong.due = wrong.acc + rnd(5, 18); return; }
    let k = arcPick(WRONG_KINDS[clamp(arc.stage, 2, 3)]);
    if (k === 'clock' && (wrong.clock || wrong.clockDone)) k = 'breath';
    if (k === 'clock') wrong.clockDone = true;
    if (k === 'silence' && !pen.on && Math.random() < 0.6) k = 'breath';      // the silence wants her pen in it
    if (!wrongDo(k)) wrongDo('pen');
    wrongPlan(false);
  }
  function wrongStart(n) {
    wrongStop();
    if (n < 2 || n > 3) return;
    wrongPlan(true);
    wrong.iv = setInterval(wrongTick, 1000);
  }
  // the S1/S2 schedule, counted in visible seconds. S1: 1-2 in all, the first no earlier than ~90 s in. S2: more often.
  // S3 draws its oddities from its own event table. Heavy-tailed waits; a gated moment just slides a few seconds.
  function oddPlan(first) {
    odd.acc = 0;
    odd.due = arc.stage <= 1 ? (first ? 90 + arcWait(60, 0, 260) / 1000 : arcWait(150, 55, 420) / 1000) : arcWait(105, 30, 320) / 1000;
  }
  function oddTick() {
    if (document.hidden) return;
    odd.acc += 1;
    if (odd.acc < odd.due) return;
    if (oddGated()) { odd.due = odd.acc + rnd(4, 15); return; }
    oddity();
    odd.count++;
    if (arc.stage <= 1 && odd.count >= odd.cap) { clearInterval(odd.iv); odd.iv = null; return; }
    oddPlan(false);
  }
  function oddStart(n) {
    clearInterval(odd.iv); odd.iv = null;
    if (n < 1 || n > 2) return;
    if (n === 1) { odd.count = 0; odd.cap = Math.random() < 0.5 ? 1 : 2; }
    oddPlan(n === 1);
    odd.iv = setInterval(oddTick, 1000);
  }
  function arcStage(n, o = {}) {
    n = clamp(Math.round(+n || 1), 1, 5);
    arc.want = n;
    if (!started) return arc.want;
    if (n === arc.stage && !o.force) return n;                      // idempotent
    const prev = arc.stage; arc.stage = n;
    clearTimeout(arc.timer); arc.sub.forEach((id) => { clearTimeout(id); clearInterval(id); }); arc.sub = []; arc.calm = false;
    ensureArcList();
    if (n <= 1) {
      fragOff(); droneOff('low', 2); droneOff('dis', 2); music.nextList = null; music.detune = 1; applyRate(music.rateNow);
      musicApi.distort('reset');
    } else if (n === 2) {
      fragOff(); droneOff('dis', 3); droneOff('low', 6); music.nextList = null;
      music.detune = 0.994; applyRate(music.rateNow);
    } else if (n === 3) {
      fragOff(); droneOff('dis', 4);
      // the current track thins out; the next one comes from the music box
      music.detune = 0.985; applyRate(music.rateNow);
      if (musicLive()) { [0.12, 0.22, 0.32].forEach((a, i) => arcLater(i * 25000, () => { if (arc.stage === 3 && !arc.calm) musicApi.distort('thin', { amount: a }); })); }
      music.nextList = 'arc';
      droneOn('low', -7.5, 90);
    } else {
      music.nextList = 'arc'; music.detune = 0.975; applyRate(music.rateNow);
      droneOn('dis', -1.5, prev >= 3 ? 12 : 4); droneOn('low', -9, 6);
      fragOn();
    }
    arcNote('stage');
    oddStart(n);
    wrongStart(n);
    arc.timer = setTimeout(arcTick, n === 2 ? arcWait(50, 20, 120) : n === 3 ? arcWait(45, 20, 100) : arcWait(20, 8, 50));
    return n;
  }

  // ------------------------------------------------------------ corrupt: the sound of the picture going wrong
  // corrupt(kind, {phase:'start'|'step'|'end', ms, k}). Breaks the bed that is already there: the music if it plays,
  // otherwise the rain and room tone. Same frame as the visual. WW.safeMode = gentler (smaller moves, quieter hits,
  // a shorter silence).
  const musicLive = () => !!(music.el && music.playing && !music.el.paused && !music.el.ended);
  function bedHole(t, len, fadeIn, fadeOut) {
    // the live bed (music + rain + room + her room) to zero at t, back after len (stut sits on the live bus)
    const p = graph.stut.gain;
    try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + (fadeIn || 0.003)); p.setValueAtTime(0, t + len); p.linearRampToValueAtTime(1, t + len + (fadeOut || 0.004)); } catch (e) { /* ignore */ }
  }
  // the bed's speed as one tape: the music (media element, stepped every 25 ms) and the rain/room loops (sample-exact)
  let bedT = null;
  function bedRate(to, sec, curve) {
    clearInterval(bedT);
    const from = bedRate.cur || 1, t = ctx.currentTime, dur = Math.max(0.02, sec);
    bedRate.cur = to;
    for (const L of ambi.layers) { const p = L.src.playbackRate; try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); if (curve === 'exp') p.setTargetAtTime(to, t, dur / 3); else p.linearRampToValueAtTime(to, t + dur); } catch (e) { /* ignore */ } }
    const el = music.el; if (!el) return;
    const t0 = performance.now();
    bedT = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / (dur * 1000)), kk = curve === 'exp' ? 1 - Math.pow(1 - k, 2) : k;
      try { el.playbackRate = Math.max(0.3, music.rateNow * (music.detune || 1) * (from + (to - from) * kk)); } catch (e) { /* ignore */ }
      if (k >= 1) clearInterval(bedT);
    }, 25);
  }
  bedRate.cur = 1;
  function dryTick(gainDb, t) {
    // a dry digital tick, straight to the output (not part of the bed, so a hole does not swallow it): one tick of a real
    // skipping CD (synthesized until it loads)
    const ck = realPick('cd_tick');
    if (ck) { oneShot(ctx, ck, t || ctx.currentTime, db(gainDb - 4), graph.fx, 0.95 + Math.random() * 0.1); return; }
    const sr = ctx.sampleRate, n = Math.floor(sr * 0.006), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (i < 2 ? 0.9 : 0) + (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.0007));
    const s2 = ctx.createBufferSource(); s2.buffer = b;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const g = gainNode(db(gainDb), graph.fx); s2.connect(hp); hp.connect(g); s2.start(t || ctx.currentTime); s2.onended = () => g.disconnect();
  }
  function wrongNoteBuf(c, f) {
    // a soft struck note (electric-piano-ish FM), a little flat
    const sr = c.sampleRate, n = Math.floor(sr * 2.2), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / sr, env = Math.min(1, t / 0.004) * Math.exp(-t / 0.7), mi = 1.6 * Math.exp(-t / 0.25);
      d[i] = 0.5 * env * Math.sin(2 * Math.PI * f * t + mi * Math.sin(2 * Math.PI * f * 1.0007 * t)) + 0.12 * env * Math.sin(2 * Math.PI * 2.01 * f * t) * Math.exp(-t / 0.3); }
    return b;
  }
  const CX = { on: {}, nodes: {} };
  function cxStop(kind) { const N = CX.nodes[kind]; if (!N) return; const t = ctx.currentTime; for (const n of N) { try { if (n.gain) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + 0.25); } else n.stop(t + 0.3); } catch (e) { /* ignore */ } } CX.nodes[kind] = null; }
  function corrupt(kind, o = {}) {
    if (kind && typeof kind === 'object') { o = kind; kind = o.kind; }
    if (!started || !graph) return false;
    const phase = o.phase || 'start', safeM = !!WW.safeMode, t = ctx.currentTime + 0.003, el = music.el, live = musicLive();
    const ms = +o.ms || 0, k = o.k != null ? clamp(+o.k, 0, 1) : 1;
    emit('audio:corrupt', { kind, phase, ms, music: live });
    switch (kind) {
      case 'jerk': {
        if (phase !== 'step' && phase !== 'start') return true;
        // a scratched CD: 40-80 ms of the music again (or skipped), a dry tick on the pose jump
        const d = 0.04 + Math.random() * 0.04;
        dryTick(safeM ? -26 : -17, t);
        if (live) {
          musicTick(-60, d + 0.01);
          setTimeout(() => { try { el.currentTime = Math.max(0, el.currentTime + (Math.random() < 0.65 ? -d : d * 1.5)); } catch (e) { /* ignore */ } }, 4);
        } else bedHole(t, d, 0.002, 0.003);
        return true;
      }
      case 'overturn': {
        if (phase === 'start') {
          // the tape dragging: everything slows and sinks while the head keeps turning; a thin tone climbs underneath
          const sec = Math.max(0.6, (ms || 1600) / 1000);
          bedRate(safeM ? 0.9 : 0.74, sec, 'exp');
          const wb = realPick('whine_thin');
          let osc;
          if (wb) {   // a real CRT line whine (brought down to ~1.57 kHz), climbing
            osc = ctx.createBufferSource(); osc.buffer = wb; osc.loop = true;
            osc.playbackRate.setValueAtTime(1500 / 1570, t); osc.playbackRate.exponentialRampToValueAtTime((safeM ? 3000 : 5600) / 1570, t + sec + 1.5);
          } else { osc = ctx.createOscillator(); osc.frequency.setValueAtTime(1500, t); osc.frequency.exponentialRampToValueAtTime(safeM ? 3000 : 5600, t + sec + 1.5); }
          const vib = ctx.createOscillator(); vib.frequency.value = 5.3; const vg = gainNode(wb ? 10 : 9); vib.connect(vg); vg.connect(wb ? osc.detune : osc.frequency);
          const g = gainNode(0, graph.fx); osc.connect(g);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(db((safeM ? -46 : -37) + (wb ? 13 : 0)), t + Math.min(0.6, sec));
          osc.start(t); vib.start(t); CX.nodes.overturn = [g, osc, vib];
          clearTimeout(CX.on.overturn); CX.on.overturn = setTimeout(() => corrupt('overturn', { phase: 'end' }), (sec + 10) * 1000);
        } else if (phase === 'end') {
          clearTimeout(CX.on.overturn); cxStop('overturn'); bedRate(1, 0.35);           // spins back up
        }
        return true;
      }
      case 'stretch': {
        if (phase === 'start') {
          const sec = Math.max(0.8, (ms || 4000) / 1000);
          bedRate(safeM ? 0.96 : 0.9, sec);
          setP(graph.room.gain, db(-9), sec / 3); setP(graph.rain.gain, db(-4), sec / 3);
          // a near-subliminal low drone: two low tones beating, felt more than heard
          const g = gainNode(0, graph.fx), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.connect(g);
          const a = ctx.createOscillator(); a.frequency.value = 43.65; const b2 = ctx.createOscillator(); b2.frequency.value = 65.9; b2.type = 'triangle';
          const bg = gainNode(0.5, lp); a.connect(lp); b2.connect(bg);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(db(safeM ? -34 : -27), t + sec);
          a.start(t); b2.start(t); CX.nodes.stretch = [g, a, b2];
          clearTimeout(CX.on.stretch); CX.on.stretch = setTimeout(() => corrupt('stretch', { phase: 'end' }), (sec + 15) * 1000);
        } else if (phase === 'end') {
          clearTimeout(CX.on.stretch);
          const N = CX.nodes.stretch; CX.nodes.stretch = null;
          if (N) { const tt = ctx.currentTime; try { N[0].gain.cancelScheduledValues(tt); N[0].gain.setValueAtTime(N[0].gain.value, tt); N[0].gain.linearRampToValueAtTime(0, tt + 1.5); N[1].stop(tt + 1.6); N[2].stop(tt + 1.6); } catch (e) { /* ignore */ } }
          bedRate(1, 1.5); setP(graph.room.gain, 1, 0.5); setP(graph.rain.gain, 1, 0.5);
        }
        return true;
      }
      case 'tear': {
        if (phase === 'start' || phase === 'step') {
          // static, the music crushed to a few bits, and the bed stuttering, for ms
          const sec = clamp((ms || 600) / 1000, 0.1, 6);
          if (live) musicDrive(1, 'crush');
          const p = graph.stut.gain; let x = t;
          try { p.cancelScheduledValues(t); while (x < t + sec) { p.setValueAtTime(Math.random() < 0.45 ? 0 : 1, x); x += 0.03 + Math.random() * 0.05; } p.setValueAtTime(1, t + sec); } catch (e) { /* ignore */ }
          const nodes = CX.nodes.tear || (CX.nodes.tear = []);
          load('glitch_burst').then((r) => {
            const buf = r && r.bufs[0]; if (!buf || !CX.nodes.tear) return;
            nodes.push(oneShot(ctx, buf, Math.max(t, ctx.currentTime), db((r.e.gain_db || 0) - (safeM ? 14 : 6)), graph.fx, 1, null, 0, Math.min(buf.duration, sec + 0.05)));
          });
          const GB = realPick('glitch_stut', 1);
          if (GB) nodes.push(oneShot(ctx, GB, t, db(safeM ? -22 : -13), graph.fx, 1, null, Math.random() * Math.max(0, GB.duration - sec - 0.05), Math.min(sec, GB.duration)));
          else nodes.push(oneShot(ctx, climaxBank(ctx).buzz, t, db(safeM ? -34 : -25), graph.fx, 1, null, Math.random(), sec));
          clearTimeout(CX.on.tear); CX.on.tear = setTimeout(() => corrupt('tear', { phase: 'end' }), (sec + 0.05) * 1000);
        } else if (phase === 'end') {
          // HARD cut to total silence (~1.2 s), then everything comes back
          clearTimeout(CX.on.tear);
          const N = CX.nodes.tear || []; CX.nodes.tear = null;
          for (const n of N) { try { n.stop(); } catch (e) { /* ignore */ } }
          musicDrive(music.thinK * 0.45);
          const hold = safeM ? 0.6 : 1.2;
          const p = graph.stut.gain, tt = ctx.currentTime;
          try { p.cancelScheduledValues(tt); p.setValueAtTime(0, tt); p.setValueAtTime(0, tt + hold); p.linearRampToValueAtTime(1, tt + hold + 0.25); } catch (e) { /* ignore */ }
        }
        return true;
      }
      case 'closer': {
        if (phase !== 'step' && phase !== 'start') return true;
        // a sub thump and nothing at all during the black frame; afterwards the music is somewhere else
        const len = clamp((ms || 220) / 1000, 0.05, 2);
        bedHole(t, len, 0.002, 0.006);
        const th = realPick('thump_low'); oneShot(ctx, th || climaxBank(ctx).thump, t, db((safeM ? -20 : -9) + (k - 1) * 6 - (th ? 3 : 0)), graph.fx, 0.8 + 0.1 * k);
        // and a real footstep behind you, nearer with k (k = 1..3)
        const st = realPick('step_real');
        if (st) oneShot(ctx, st, t + 0.01, db((safeM ? -30 : -21) + (k - 1) * 4), placeChain(ctx, { x: (Math.random() - 0.5) * 0.7, y: -1.05, z: Math.max(0.5, 2.6 - 0.7 * k) }, graph.fx), 0.84);
        if (live) setTimeout(() => { try { if (el.duration && isFinite(el.duration)) el.currentTime = (el.currentTime + 4 + Math.random() * 20) % Math.max(1, el.duration - 3); } catch (e) { /* ignore */ } }, len * 500);
        return true;
      }
      case 'scream': {
        // the chicken cut's corrupted face: the scream on this frame, hard cut at ms (default 620)
        if (phase === 'start' || phase === 'step') { if (performance.now() - screamLast > 400) scream({ ms: o.ms, gain: o.gain, hold: o.hold }); }
        return true;
      }
      case 'peek': {
        peekPhase(phase, o);
        return true;
      }
      case 'pound': {
        // the stage's own impact frames (S.pound): start {n, ms} warms the layers; step {i, n, last} is the hit itself
        if (phase === 'start') { poundWarm(); return true; }
        if (phase === 'step') { pound(+o.i || 0, { n: o.n, last: !!o.last, gain: o.gain, cutMs: o.cutMs }); return true; }
        return true;
      }
      case 'shadow': {
        if (phase === 'end') return true;
        // one wrong note, inside the music (or alone in the room if nothing plays)
        const f = [233.08, 277.18, 369.99, 415.3, 554.37][Math.floor(Math.random() * 5)] * Math.pow(2, -38 / 1200);
        const s2 = ctx.createBufferSource(), wn = realPick('wrong_note');
        // the playlist's own piano, one note, 38 cents flat (sampled upright; synthesized FM until it loads)
        if (wn) { s2.buffer = wn; s2.playbackRate.value = Math.pow(2, ([-2, 0, 0, 1, 3][Math.floor(Math.random() * 5)] * 100 - 38) / 1200); } else s2.buffer = wrongNoteBuf(ctx, f);
        const g = gainNode(db((live ? -15 : -22) - (safeM ? 6 : 0) + (wn ? 4 : 0)), live ? graph.music : graph.bed); s2.connect(g); s2.start(t); s2.onended = () => g.disconnect();
        return true;
      }
      default: return false;
    }
  }

  // ------------------------------------------------------------ 「咯咯」 the throat croak
  // croak({level, side, dist, gain, stinger, variant}) -> {ended, dist}
  //   level 1: barely there, leaking from her mic while she is silent (her stream, her room, band-limited, ~-36 LUFS)
  //   level 2: clear and close, from the stream (~-22 LUFS)
  //   level 3: in YOUR room, behind you, and nearer every time: dist in metres (default: 3.2 m, then 0.62x the last one,
  //            down to 0.35 m). Pair each corrupt('closer') step with a croak({level:3}). Louder as it comes (1/d).
  //   stinger:true (or level:'sting'): a short fast rattle that catches, behind-left by default (under the knock)
  let croakLast = -1, croakDist = 0, croakAt = 0;
  function croakOn(c, B, buf, o, t) {
    const sting = !!o.stinger, lvl = o.level, G = +o.gain || 0;
    const src = c.createBufferSource(); src.buffer = buf;
    src.playbackRate.value = o.rate || (sting ? 1 : 0.97 + Math.random() * 0.06);
    const g = c.createGain(); src.connect(g);
    const nodes = [g];
    if (!sting && (lvl === 1 || lvl === 2)) {
      // from her stream: her mic, her room
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lvl === 1 ? 240 : 120;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lvl === 1 ? 4200 : 9000;
      g.gain.value = db((lvl === 1 ? -19 : -5) + G);
      g.connect(hp); hp.connect(lp); lp.connect(B.voice); nodes.push(hp, lp);
      const send = c.createGain(); send.gain.value = db(lvl === 1 ? -6 : -12); lp.connect(send); send.connect(verbIn(c, B.voice, 'her')); nodes.push(send);
    } else {
      const side = o.side === 'right' ? 1 : o.side === 'left' ? -1 : (sting ? -1 : (Math.random() < 0.5 ? -1 : 1));
      const d = sting ? (o.dist != null ? +o.dist : 2.4) : Math.max(0.3, +o.dist || 1.2);
      const pos = { x: side * Math.min(1.7, d * 0.45), y: sting ? -0.05 : 0.35, z: Math.max(0.15, d * 0.9) };
      g.gain.value = db((sting ? -6 : 3) + G + (sting ? 0 : -20 * Math.log10(Math.max(0.35, d) / 1.2)));
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = d > 2 ? 5000 : 9000;
      g.connect(lp); lp.connect(placeChain(c, pos, B.fx)); nodes.push(lp);
      const send = c.createGain(); send.gain.value = db(-10); lp.connect(send); send.connect(verbIn(c, B.fx, 'mine')); nodes.push(send);
    }
    src.start(t);
    return { src, nodes };
  }
  function croak(o = {}) {
    const none = { ended: Promise.resolve(false), dist: 0 };
    if (!started) return none;
    const sting = !!o.stinger || o.level === 'sting';
    const lvl = sting ? 0 : clamp(Math.round(+o.level || 2), 1, 3), G = +o.gain || 0;
    let endRes; const ended = new Promise((r) => { endRes = r; });
    let dist = 0;
    if (lvl === 3) {
      if (performance.now() - croakAt > 60000) croakDist = 0;                    // a new approach
      dist = o.dist != null ? Math.max(0.3, +o.dist) : Math.max(0.35, croakDist ? croakDist * 0.62 : 3.2);
      croakDist = dist; croakAt = performance.now();
    }
    load(sting ? 'croak_sting' : 'croak').then((r) => {
      const bufs = r && r.bufs.filter(Boolean); if (!bufs || !bufs.length) { endRes(false); return; }
      let i = o.variant ? clamp(o.variant - 1, 0, bufs.length - 1) : Math.floor(Math.random() * bufs.length);
      if (!o.variant && bufs.length > 1 && i === croakLast) i = (i + 1) % bufs.length;
      croakLast = i;
      const t = ctx.currentTime + 0.01 + Math.max(0, +o.delay || 0);
      const { src, nodes } = croakOn(ctx, { voice: graph.voice, fx: graph.fx }, bufs[i], Object.assign({}, o, { level: lvl, stinger: sting, dist }), t);
      src.onended = () => { endRes(true); setTimeout(() => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } } }, 1500); };
      src.start(t);
      emit('audio:croak', { level: sting ? 'sting' : lvl, dist: +(dist || 0).toFixed(2), variant: i + 1 });
    }).catch(() => endRes(false));
    return { ended, dist };
  }

  // ------------------------------------------------------------ the screenshot rage: pound + 去死吧
  // pound(i, {n, last, safe, gain, cutMs}): her hand slamming the glass of your screen, right in front of you. One real
  // recording per hit (audio/sfx/pound_glass_1..6, see EXTRA), the take chosen by i / n so it goes hesitant -> violent: an
  // open palm, a fist, a full slam that rattles the pane; each hit a little louder and tighter than the last (its tail is
  // cut shorter as the hits come faster). From the 2nd hit a small crack tick, from the 3rd the glass creaks under it; the
  // second-to-last hit sets off a spreading crack; after the first one her wet palm squeals on the glass. last: the slam +
  // the pane breaking, then a hard cut to digital zero cutMs later (default 320; every pound still sounding goes with it,
  // the caller cuts the rest with cut('silence')). Starts on the call's frame (fx bus, ungated; the files are decoded when
  // meta prepares the rage). safe / WW.safeMode: 7 dB down, the softer takes only, no squeal / creak / spreading crack /
  // shatter (the last hit is a slam + one tick). The music jerk is the caller's (corrupt('jerk')). -> {ended, k}
  const poundCurves = {};
  function poundCurve(q) {
    const key = Math.round(q * 20); if (poundCurves[key]) return poundCurves[key];
    // odd length, symmetric: silence in = exactly 0 out (an even curve put a DC offset on every pound chain, which stepped at the cut)
    const N = 2049, cv = new Float32Array(N), d = 1 + key / 20 * 3.5, t = Math.tanh(d);
    for (let i = 0; i < N; i++) { const x = i / ((N - 1) / 2) - 1; cv[i] = Math.tanh(d * x) / t; }
    return (poundCurves[key] = cv);
  }
  let poundLast = { i: -1, at: -1e9 }, rageCur = null, rageB = null;
  // the rage bus: pounds + 去死吧 share one fast limiter (-4 dBFS) so the overlaps drive into it instead of clipping the output
  function rageBusOn(c, out) {
    const g = c.createGain(), L = c.createDynamicsCompressor();
    L.threshold.value = -4; L.knee.value = 0; L.ratio.value = 20; L.attack.value = 0.0008; L.release.value = 0.15;
    g.connect(L); L.connect(out); return g;
  }
  const rageBus = () => rageB || (rageB = rageBusOn(ctx, graph.fx));
  const poundLive = new WeakMap();                     // context -> the pounds still sounding (their out gains), for the cut
  const liveOf = (c) => { let m = poundLive.get(c); if (!m) { m = new Set(); poundLive.set(c, m); } return m; };
  function poundOn(c, out, L, o, t) {
    const n = Math.max(2, Math.round(+o.n || 6)), i = clamp(Math.round(+o.i || 0), 0, n - 1), last = !!o.last;
    const safeM = o.safe != null ? !!o.safe : !!WW.safeMode, k = last ? 1 : i / (n - 1), G = (+o.gain || 0) + (safeM ? -7 : 0) - 8;
    const nodes = [], conn = [];
    const outG = c.createGain(); outG.gain.value = 0.7; outG.connect(out); conn.push(outG); liveOf(c).add(outG);
    const sh = c.createWaveShaper(); sh.curve = poundCurve(safeM ? 0 : 0.3 * k); sh.oversample = '2x'; sh.connect(outG); conn.push(sh);   // a little grit at the top only
    const pre = c.createGain(); pre.connect(sh); conn.push(pre);
    const front = placeChain(c, { x: (Math.random() - 0.5) * 0.24, y: -0.05, z: -0.42 }, pre);   // the screen, an arm's length ahead
    // play one take (x = {buf, mk}) at `at`, gDb re the set's loudness; dur cuts it with a short fade (tighter as it speeds up)
    const hit = (x, at, gDb, rate, dur) => { if (x && x.buf) oneShot(c, x.buf, at, db(gDb + G + x.mk), front, rate || 1, nodes, 0, dur ? Math.min(dur, x.buf.duration) : 0); };
    const pick = (arr, j) => (arr.length ? arr[((j % arr.length) + arr.length) % arr.length] : null);
    const T = L.takes, nt = T.length;
    const ti = safeM ? Math.min(Math.round(k * 3), 3, nt - 1) : last ? nt - 1 : Math.round(k * (nt - 1));   // safe: the softer four only
    const lvl = -4 + 8 * k;                                        // each one louder
    const rate = 1 - 0.04 * k + (Math.random() - 0.5) * 0.03;     // and heavier
    hit(pick(T, ti), t, lvl, rate, last ? 0 : 0.62 - 0.24 * k);
    if (!last && !safeM) {
      if (i === 0) hit(L.squeak, t + 0.24, -7, 1, 0.55);        // her wet palm squealing on the glass after the first one
      if (i >= 1) hit(pick(L.tick, i - 1), t + 0.006 + Math.random() * 0.018, -5 + 5 * k, 0.97 + Math.random() * 0.06);
      if (i >= 2) hit(pick(L.creak, i), t + 0.09 + Math.random() * 0.05, -9 + 5 * k, 0.96 + Math.random() * 0.08, 0.45);
      if (i === n - 2) hit(pick(L.spread, Math.floor(Math.random() * 3)), t + 0.012, 2, 1);
    }
    let tEnd = t + 1.1;
    if (last) {
      if (!safeM) { hit(L.shatter, t + 0.004, 2, 1); hit(pick(L.spread, 0), t + 0.01, -8, 1); } else hit(pick(L.tick, 1), t + 0.01, -6, 1);
      const cutT = t + Math.max(0.06, (o.cutMs != null ? +o.cutMs : 320) / 1000);   // = the director's cut('silence')
      for (const g of liveOf(c)) { g.gain.cancelScheduledValues(cutT); g.gain.setValueAtTime(0.7, cutT); g.gain.linearRampToValueAtTime(0, cutT + 0.0015); }
      for (const s2 of nodes) { try { s2.stop(cutT + 0.003); } catch (e) { /* ignore */ } }
      tEnd = cutT + 0.005;
    }
    return { nodes, conn, tEnd, k, last, outG };
  }
  // the decoded set: {takes, tick, spread, creak, shatter, squeak}, each a {buf, mk} (mk: the file's make-up dB from EXTRA)
  function poundLayers() {
    const names = ['pound_take', 'crack_tick', 'crack_spread', 'glass_creak', 'shatter_pane', 'palm_squeak'];
    return Promise.all(names.map((nm) => load(nm).catch(() => null))).then((rs) => {
      const f = (r) => (r ? r.bufs.map((buf, j) => ({ buf, mk: +((r.e.variants && r.e.variants[j] && r.e.variants[j].mk) || 0) })).filter((x) => x.buf) : []);
      const [takes, tick, spread, creak, shatter, squeak] = rs.map(f);
      if (!takes.length) { const th = climaxBank(ctx || decoder()).thump; takes.push({ buf: th, mk: 0 }); }
      return { takes, tick, spread, creak, shatter: shatter[0] || null, squeak: squeak[0] || null };
    });
  }
  let poundLP = null, poundL = null;                      // poundL: the decoded set once ready (pound() then schedules synchronously)
  const poundWarm = () => {
    if (!poundLP) poundLP = poundLayers().then((L) => (poundL = L)).catch(() => { poundLP = null; return null; });
    return poundLP;
  };
  function pound(i, o = {}) {
    if (i && typeof i === 'object') { o = i; i = o.i; }
    if (!started) return { ended: Promise.resolve(false) };
    poundLast = { i: +i || 0, at: performance.now() };
    let endRes; const ended = new Promise((r) => { endRes = r; });
    const t = ctx.currentTime + 0.004;
    // scheduled in the call itself (not a microtask later): whatever the caller does next on this frame (the finale's
    // crack drawing took ~150 ms) cannot push the hit back
    const go = (L) => {
      if (!L) { endRes(false); return; }
      const S = poundOn(ctx, rageBus(), L, Object.assign({}, o, { i }), Math.max(t, ctx.currentTime + 0.002));
      if (S.last && rageCur) rageCur.stopAt(S.tEnd);
      setTimeout(() => { endRes(true); liveOf(ctx).delete(S.outG); for (const x of S.conn) { try { x.disconnect(); } catch (e) { /* ignore */ } } }, (S.tEnd - ctx.currentTime) * 1000 + 1500);
      emit('audio:pound', { i: +i || 0, n: o.n, last: !!o.last, k: S.k });
    };
    if (poundL) go(poundL); else poundWarm().then(go).catch(() => endRes(false));
    return { ended };
  }

  // rageMix({gain, ms, start}): 「去死吧」 in her own voice and in the machine voice, overlapping and alternating left/right,
  // denser and louder over ms (default 4000). Her lines close, at your ears (fx bus); the machine lines come out of the
  // stream (voice bus). The files are audio/voice/rage_die.mp3, rage_die_mech.mp3, rage_die2_mech.mp3. pound(last)
  // stops it at its hard cut. -> {ended, stop(), stopAt(t)}
  const RAGE = { d: '../voice/rage_die.mp3', m: '../voice/rage_die_mech.mp3', m2: '../voice/rage_die2_mech.mp3' };
  const RAGE_PLAN = [   // [fraction of ms, line, pan, dB, rate]
    [0.00, 'd', -0.55, -3, 1.0], [0.10, 'm', 0.6, -4, 1.0], [0.24, 'm2', -0.15, -5, 1.0], [0.32, 'd', 0.65, -2, 1.02],
    [0.43, 'm', -0.7, -2, 1.0], [0.50, 'd', -0.3, -1, 1.03], [0.58, 'm2', 0.5, -2, 1.02], [0.66, 'd', 0.72, 0, 1.04],
    [0.73, 'm', -0.5, -1, 1.01], [0.79, 'd', -0.78, 1, 1.05], [0.85, 'm2', 0.25, 0, 1.03], [0.90, 'd', 0.4, 2, 1.06], [0.95, 'm', -0.2, 1, 1.02]];
  function rageOn(c, outClose, outStream, bufs, o, t0) {
    const span = clamp((+o.ms || 4000) / 1000, 1.2, 10), G = (+o.gain || 0) + (o.safe || WW.safeMode ? -6 : 0) - 5, srcs = [], conn = [];
    let tEnd = t0;
    for (const [f, w, pan, gDb, rate] of RAGE_PLAN) {
      const buf = bufs[w]; if (!buf) continue;
      const at = t0 + f * span, s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
      const g = c.createGain(); g.gain.value = db(gDb + G + (w === 'd' ? 1.5 : 0));
      const p = c.createStereoPanner(); p.pan.value = pan;
      s.connect(g); g.connect(p);
      if (w === 'd') { const sh = c.createBiquadFilter(); sh.type = 'lowshelf'; sh.frequency.value = 200; sh.gain.value = 4; p.connect(sh); sh.connect(outClose); conn.push(sh); }
      else p.connect(outStream);
      s.start(at); srcs.push(s); conn.push(g, p);
      tEnd = Math.max(tEnd, at + buf.duration / rate);
    }
    return { srcs, conn, tEnd };
  }
  function rageMix(o = {}) {
    const dummy = { ended: Promise.resolve(false), stop() {}, stopAt() {} };
    if (!started) return dummy;
    let S = null, stopped = false, endRes; const ended = new Promise((r) => { endRes = r; });
    const t = ctx.currentTime + 0.02 + Math.max(0, +o.delay || 0);
    const h = {
      ended,
      stop() { h.stopAt(ctx.currentTime); },
      stopAt(at) { stopped = true; if (S) for (const s of S.srcs) { try { s.stop(Math.max(ctx.currentTime, at)); } catch (e) { /* ignore */ } } setTimeout(() => endRes(false), Math.max(0, (at - ctx.currentTime) * 1000)); },
    };
    Promise.all([decodeFile(RAGE.d), decodeFile(RAGE.m), decodeFile(RAGE.m2)]).then(([d, m, m2]) => {
      if (stopped) return;
      const vb = gainNode(db(MIX.voiceDb + 1.5), rageBus()), vs = gainNode(db(MIX.voiceDb), rageBus());
      S = rageOn(ctx, vb, vs, { d, m, m2 }, o, Math.max(t, ctx.currentTime + 0.005)); S.conn.push(vs);
      setTimeout(() => { if (!stopped) endRes(true); setTimeout(() => { for (const x of S.conn.concat([vb])) { try { x.disconnect(); } catch (e) { /* ignore */ } } }, 800); }, (S.tEnd - ctx.currentTime) * 1000 + 50);
      emit('audio:rageMix', { ms: o.ms || 4000 });
    }).catch(() => endRes(false));
    rageCur = h; ended.then(() => { if (rageCur === h) rageCur = null; });
    return h;
  }

  // scream({ms, gain, hold, delay}): the chicken cut. 0.62 s on the call's frame: a gasp sucked up backwards (the hit is
  // 0.15 s in), a real woman's scream with the chicken's own scream fused into it, chewed at the end; at ms (default
  // 620) everything goes to digital zero at once: the scream and the bed (music, rain, room) for `hold` s (default 1.2,
  // 0 = the bed stays). fx bus. WW.safeMode: 8 dB down. -> {ended, cutAt (ms from now)}
  let screamLast = -1e9, screamCur = null, chickBurst = null;
  function screamOn(c, out, buf, o, t) {
    const ms = clamp(+o.ms || 620, 80, buf.duration * 1000), G = (+o.gain || 0) + ((o.safe != null ? o.safe : WW.safeMode) ? -8 : 0);
    const g = c.createGain(); g.gain.value = db(G); g.connect(out);
    const src = c.createBufferSource(); src.buffer = buf; src.connect(g); src.start(t);
    const cutT = t + ms / 1000;
    g.gain.setValueAtTime(db(G), cutT - 0.0005); g.gain.linearRampToValueAtTime(0, cutT); src.stop(cutT + 0.01);
    return { src, g, cutT };
  }
  function scream(o = {}) {
    if (!started) return { ended: Promise.resolve(false), cutAt: 0 };
    // one scream per frame, however many ways it is asked for (Stage's corrupt -> A.corrupt, the bus, the director)
    if (screamCur && performance.now() - screamLast < 400) return screamCur;
    screamLast = performance.now();
    let endRes; const ended = new Promise((r) => { endRes = r; });
    let t = ctx.currentTime + 0.004 + Math.max(0, +o.delay || 0);
    const ms = +o.ms || 620;
    // the chicken's burst: chicken_broken stops dead at its burst point; the scream lands on that exact sample (the burst
    // event fires 30 ms early for this) or, if the call comes late, right away
    if (chickBurst && !o.delay && Math.abs(chickBurst - ctx.currentTime) < 0.25) { t = Math.max(t, chickBurst); chickBurst = null; }
    load('scream_hit').then((r) => {
      const buf = r && r.bufs[0]; if (!buf) { endRes(false); return; }
      const t2 = Math.max(t, ctx.currentTime + 0.002), S = screamOn(ctx, graph.fx, buf, o, t2);
      const hold = o.hold != null ? +o.hold : 1.2;
      if (hold > 0) bedHole(S.cutT, hold, 0.0008, 0.25);
      S.src.onended = () => { try { S.g.disconnect(); } catch (e) { /* ignore */ } endRes(true); };
      emit('audio:scream', { ms, hold });
    }).catch(() => endRes(false));
    const h = { ended, cutAt: (t - ctx.currentTime) * 1000 + ms };
    screamCur = h;
    return h;
  }

  // ------------------------------------------------------------ VOD player audio (old era track + rain, aged)
  let vodState = null, hissBuf = null;
  function noiseBuffer() {
    if (hissBuf) return hissBuf;
    const n = ctx.sampleRate * 4; const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    hissBuf = b; return b;
  }
  function vodStop() {
    const s = vodState; vodState = null;
    if (!s) return;
    try { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); } catch (e) { /* ignore */ }
    for (const n of s.nodes) { try { n.stop && n.stop(); } catch (e) { /* ignore */ } try { n.disconnect(); } catch (e) { /* ignore */ } }
    if (started) setP(graph.duck.gain, 1, 0.03);
  }
  function vod(opts) {
    if (opts === false || opts === null || opts === 'stop') { vodStop(); return null; }
    opts = opts || {};
    if (!started) { warn('vod before audio start, skipped'); return null; }
    vodStop();
    let age = +opts.age || 0;
    if (age > 10) age = age / 365;                    // given in days
    age = clamp(age, 0, 3);
    const noMusic = opts.music === null || opts.music === false || opts.music === 'none';
    const era = noMusic ? null : ({ guitar: 'guitar', synth: 'synth', piano: 'now', now: 'now' }[opts.music] || 'now');
    const s = { nodes: [], el: new Audio(), age, era, noMusic, paused: false };
    vodState = s;
    const el = s.el; el.preload = 'auto';
    // chain: in -> (mono) -> hp -> lp -> soft clip -> out ; hiss -> out
    const out = gainNode(db(opts.gain || 0), graph.vod);
    const inp = ctx.createGain();
    const monoize = age >= 0.5;
    if (monoize) { inp.channelCount = 1; inp.channelCountMode = 'explicit'; inp.channelInterpretation = 'speakers'; }
    const hpF = ctx.createBiquadFilter(); hpF.type = 'highpass'; hpF.frequency.value = 70 + 60 * age;
    const lpF = ctx.createBiquadFilter(); lpF.type = 'lowpass'; lpF.frequency.value = clamp(16000 - 3800 * age, 7000, 16000); lpF.Q.value = 0.6;
    const sh = ctx.createWaveShaper();
    const k = 1 + age * 1.2, curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k); }
    sh.curve = curve;
    inp.connect(hpF); hpF.connect(lpF); lpF.connect(sh); sh.connect(out);
    s.nodes.push(out, inp, hpF, lpF, sh);
    // hiss: more with age
    const hs = ctx.createBufferSource(); hs.buffer = noiseBuffer(); hs.loop = true;
    const hsF = ctx.createBiquadFilter(); hsF.type = 'highpass'; hsF.frequency.value = 2500;
    const hsG = gainNode(db(-62 + 9 * age), out);
    hs.connect(hsF); hsF.connect(hsG); hs.start();
    s.nodes.push(hs, hsF, hsG);
    // the rain of that night (every night in every era, it rained)
    load('rain_distant').then((r) => {
      if (vodState !== s || !r || !r.bufs[0]) return;
      const L = loopSource(r.bufs[0], r.e, inp, r.e.gain_db - 2);
      // slight wow on the old recording
      if (age > 0.3) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.55;
        const depth = gainNode(6 * age); lfo.connect(depth); depth.connect(L.src.detune); lfo.start();
        s.nodes.push(lfo, depth);
      }
      s.nodes.push(L.src, L.g);
    });
    // the old track
    try {
      const node = ctx.createMediaElementSource(el);
      const tg = gainNode(1, inp); node.connect(tg); s.nodes.push(node, tg); s.trackGain = tg;
    } catch (e) { warn('vod routing failed', e.message); }
    if (!noMusic) getLists().then((lists) => {
      if (vodState !== s) return;
      const L = lists[era] || [];
      if (!L.length) { warn('no tracks for era', era); return; }
      let i = opts.idx != null ? opts.idx : Math.floor(Math.random() * L.length);
      const play = () => {
        const t = L[((i % L.length) + L.length) % L.length];
        if (s.trackGain) s.trackGain.gain.value = db(MIX.vodTarget - (t.lufs != null ? t.lufs : assumedLufs(t)) - 2);
        el.src = url(t.file);
        el.playbackRate = s.rate || 1;
        if (!s.paused) el.play().catch(() => null);
      };
      el.addEventListener('ended', () => { i++; play(); });
      el.addEventListener('error', () => { if (el.getAttribute('src')) warn('vod track failed:', el.getAttribute('src')); });
      play();
    });
    setP(graph.duck.gain, db(MIX.duckDb), 0.03);
    return {
      el,
      stop: vodStop,
      pause() { s.paused = true; try { el.pause(); } catch (e) { /* ignore */ } setP(out.gain, 0, 0.01); },
      resume() { s.paused = false; if (!s.noMusic) el.play().catch(() => null); setP(out.gain, db(opts.gain || 0), 0.01); },
      setRate(r) { s.rate = r; try { el.playbackRate = r; } catch (e) { /* ignore */ } },
      seek(t) { try { if (el.duration) el.currentTime = t % el.duration; } catch (e) { /* ignore */ } },
    };
  }

  // 「那个声音」：她叫名字之前那段很轻的高音（年轻人更容易听见）。14.5 kHz，很轻，淡入淡出
  function thatSound(o = {}) {
    if (!started) return null;
    const t = ctx.currentTime, dur = Math.max(2.8, o.sec || (o.ms ? o.ms / 1000 : 6)), f = o.hz || 14500;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
    const g = gainNode(0, graph.fx);
    const peak = db(o.gain != null ? -40 + (+o.gain + 6) : -40);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 1.2);
    g.gain.setValueAtTime(peak, t + dur - 1.5); g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g); osc.start(t); osc.stop(t + dur + 0.05);
    return { stop() { try { osc.stop(); } catch (e) { /* ignore */ } } };
  }
  // 回放暂停：老录音的歌和雨一起停
  let vodHandle = null;
  function vodPause(on) { if (!vodHandle) return; if (on) vodHandle.pause(); else vodHandle.resume(); }

  // ------------------------------------------------------------ wiring helpers (main.js decides whether to call them)
  function bindStage(stage) {
    if (!stage || typeof stage.on !== 'function') { warn('bindStage: no stage.on'); return; }
    stage.on('pen', (p) => penStage(p && typeof p === 'object' ? p.on : !!p));
    stage.on('page', () => sfx('page'));
    stage.on('cupdown', () => sfx('cup_down'));
    stage.on('chair', (p) => sfx('chair', p || {}));
    stage.on('stretch', () => { if (Math.random() < 0.7) sfx('chair', { variant: 2 }); });
    stage.on('key', () => key({ room: true }));
    // Stage has already waited its delay (ms) before emitting 'thunder': play now (sfx's delay is in seconds)
    stage.on('thunder', (p) => thunder(Object.assign({}, p || {}, { delay: 0, stageDelayMs: p && p.delay })));
  }
  // Only the question box and the VOD player muffle the live sound (v5-sound §三); the nickname dialog does not.
  const MUFFLE_KINDS = new Set(['qbox', 'vod', 'vodPlayer', 'vodplayer']);
  function bindUI() {
    const b = WW.bus; if (!b) { warn('bindUI: no WW.bus'); return; }
    const open = new Set();
    b.on('modal:open', (p) => { const k = (p && p.kind) || ''; if (MUFFLE_KINDS.has(k)) { open.add(k); setMuffle(true); } });
    b.on('modal:close', (p) => { const k = p && p.kind; if (k) open.delete(k); else open.clear(); if (!open.size) setMuffle(false); });
    b.on('vod:close', () => vodStop());
    b.on('player:music', (p) => musicApi.setEnabled(p && typeof p === 'object' ? p.on : !!p));
    b.on('player:rain', (p) => api.setRain(p && typeof p === 'object' ? p.on : !!p));
    // the rage's glass: decoded when meta prepares the rage (prepRage runs from the step-5 shot on), so every hit is on its frame
    b.on('meta:shot', (p) => { if (p && +p.step >= 5) poundWarm(); });
    b.on('meta:rageready', () => poundWarm());
    b.on('meta:rage', (p) => { if (p && p.phase === 'start') poundWarm(); });
    // the stage's pound frames: play pound(i) unless the director already called it for this hit (direct calls win)
    b.on('stage:corrupt', (p) => {
      if (!p || p.kind !== 'pound' || (p.phase && p.phase !== 'step')) return;
      setTimeout(() => { if (performance.now() - poundLast.at < 300) return; pound(+p.i || 0, { n: p.n, last: !!p.last, fromStage: true }); }, 30);
    });
    // the stage's peek (peekAround), when it only reaches the bus (Stage also calls A.corrupt('peek'); peekPhase dedupes)
    b.on('stage:corrupt', (p) => { if (p && p.kind === 'peek') setTimeout(() => peekPhase(p.phase, p), 20); });
    // her phone landing on the desk (S.phone.drop(): the chicken cut): the thud through her mic
    b.on('stage:phoneDrop', (p) => {
      if (!started || (p && p.phase && p.phase !== 'land')) return;
      const r = realPick('thump_low');
      sfx('phone_drop', { gain: -2 });
      if (r) oneShot(ctx, r, ctx.currentTime + 0.003, db(-21), placeChain(ctx, { x: -0.25, y: -0.3, z: -0.8 }, graph.actions), 1.15);
      emit('audio:phoneLand', {});
    });
    // the stage's scream frame (S.corrupt('scream')): the scream, unless it was already played for this frame
    b.on('stage:corrupt', (p) => {
      if (!p || p.kind !== 'scream' || (p.phase && p.phase !== 'start' && p.phase !== 'step')) return;
      setTimeout(() => { if (performance.now() - screamLast < 400) return; scream({ ms: p.ms, fromStage: true }); }, 20);
    });
  }

  // ------------------------------------------------------------ public API
  const safe = (fn, name) => function () { try { return fn.apply(null, arguments); } catch (e) { warn(name + ' failed:', e && e.message); return null; } };
  const api = {
    __ww5: true,
    init() { return api; },
    get started() { return started; },
    get ctx() { return ctx; },
    state() {
      return { started, ctx: ctx ? ctx.state : 'none', ambience: want.ambience, rain: want.rain, far: want.far, muffle: want.muffle,
        cut: want.cut, volume: want.volume, vox: want.vox, pen: pen.on, typing: typing.on, vod: !!vodState, bed: want.bed,
        // playing = audibly playing right now (not paused, not ended, not muted by the music switch); wanted = in the playlist
        music: Object.assign(trackInfo(), { playing: musicLive() && want.musicOn, wanted: !!music.playing, paused: !!(music.el && music.el.paused) }),
        underruns: { pen: pen.underruns, typing: typing.underruns } };
    },
    unlock: safe(unlock, 'unlock'),
    ambience: safe((on) => { want.ambience = !!on; if (!started) return; on ? startAmbience() : stopAmbience(); }, 'ambience'),
    setRain: safe((b) => { want.rain = !!b; if (started) setP(graph.rainOn.gain, want.rain ? 1 : 0, 0.004); }, 'setRain'),
    far: safe(setFar, 'far'),
    muffle: safe(setMuffle, 'muffle'),
    cut: safe(cut, 'cut'),
    // preload(names[]): decode these now (sfx names, 'scream', 'sting', or 'real' / 'steps' / 'climax' for the sampled sets
    // and synth banks) -> Promise of {ok: [...], missing: [...]}. preload() with no names: the manifest queue, as before.
    preload(names) {
      if (names == null) { try { preload(); } catch (e) { /* ignore */ } return Promise.resolve({ ok: [], missing: [] }); }   // the old no-arg call: the manifest queue
      const L = Array.isArray(names) ? names : [names], ok = [], missing = [];
      return Promise.all(L.map((n) => {
        if (n === 'real') return loadReal().then(() => ok.push(n));
        if (n === 'steps' || n === 'climax') { if (started) { try { (n === 'steps' ? stepBank : climaxBank)(ctx); ok.push(n); } catch (e) { missing.push(n); } } else missing.push(n); return null; }
        if (n === 'sting') return Promise.all([load('sting_hit'), load('sting_screech')]).then((r) => (r.every(Boolean) ? ok : missing).push(n)).catch(() => missing.push(n));
        if (n === 'scream') n = 'scream_hit';
        return load(n).then((r) => (r ? ok : missing).push(n)).catch(() => missing.push(n));
      })).then(() => ({ ok, missing }));
    },
    sfx: safe(sfx, 'sfx'),
    thunder: safe(thunder, 'thunder'),
    pen: safe((on) => penStage(on), 'pen'),
    typing: safe((on) => (on === 'tick' ? key({ room: true }) : typing.set(on)), 'typing'),
    key: safe(key, 'key'),
    bed: safe((name) => { want.bed = name || null; if (started) startBed(want.bed); }, 'bed'),
    voice: safe(voice, 'voice'),
    behind: safe(behind, 'behind'),
    steps: safe(steps, 'steps'),
    chicken: safe(chicken, 'chicken'),
    pat: safe(pat, 'pat'),
    clothDrop: safe(clothDrop, 'clothDrop'),
    whisper: safe(whisper, 'whisper'),
    numbers: safe(numbers, 'numbers'),
    sting: safe(sting, 'sting'),
    swell: safe(swell, 'swell'),
    screamTail: safe(screamTail, 'screamTail'),
    knock: safe(knock, 'knock'),
    penTap: safe(penTap, 'penTap'),
    // voiceText(url, text): the caption text for a clip whose url says nothing (blob: TTS name clips); see 'audio:voiceLine'
    voiceText: safe(voiceText, 'voiceText'),
    chime: safe(chime, 'chime'),
    flood: safe(flood, 'flood'),
    glitch: safe(glitch, 'glitch'),
    corrupt: safe(corrupt, 'corrupt'),
    _arcTick: () => { clearTimeout(arc.timer); arcTick(); return arc.log.slice(-1)[0]; },   // test hook: run the next arc event now
    croak: safe(croak, 'croak'),
    pound: safe(pound, 'pound'),
    _real: (on) => { if (on != null) realOff = on === false; return realOff ? [] : Object.keys(REAL); },
    _peek: (phase, o) => peekPhase(phase, o || {}),
    peekSound(on) { if (on != null) peekS.on = !!on; return peekS.on; },
    _breath: { spent: () => breathSpent, reset() { breathSpent = null; }, headCut: (b) => headCut(b) },
    rageMix: safe(rageMix, 'rageMix'),
    oddity: safe(oddity, 'oddity'),
    wrong: safe(wrongDo, 'wrong'),
    callVoice: safe(callVoice, 'callVoice'),
    callBed: safe(callBed, 'callBed'),
    callQuiet: safe(callQuiet, 'callQuiet'),
    callPeak: safe(callPeak, 'callPeak'),
    _clockSteps: () => clockSteps(ctx.currentTime + 0.05),
    _tap() { const d = ctx.createMediaStreamDestination(); graph.master.connect(d); return d.stream; },
    scream: safe(scream, 'scream'),
    mech: safe(mech, 'mech'),
    mechPrepare: safe(mechPrepare, 'mechPrepare'),
    sent: safe(sent, 'sent'),
    peek: safe(peek, 'peek'),
    vod: safe((o) => (vodHandle = vod(o)), 'vod'),
    thatSound: safe(thatSound, 'thatSound'),
    vodPause: safe(vodPause, 'vodPause'),
    // volume(v, {voice, t}): v = everything but her voice (room, music, sfx); voice = her voice path (default v); t = ramp s
    volume: safe((v, o = {}) => {
      want.volume = clamp(+v, 0, 1); want.vox = clamp(o.voice != null ? +o.voice : want.volume, 0, 1);
      const t = o.t != null ? Math.max(0, +o.t) : 0.02;
      if (started) { setP(graph.master.gain, want.volume, t); setP(graph.vox.gain, want.vox, t); }
    }, 'volume'),
    bindStage: safe(bindStage, 'bindStage'),
    bindUI: safe(bindUI, 'bindUI'),
    music: {},
    // debug: what is sounding right now
    _debug() {
      return { layers: ambi.layers.map((L) => L.key), realroom: !!realroomSrc, bed: !!bedSrc, vod: !!vodState,
        pen: !!pen.sess, typing: !!typing.sess, musicEl: music.el ? { paused: music.el.paused, src: music.el.currentSrc } : null,
        gate: graph ? graph.gate.gain.value : null };
    },
    // debug: RMS (dBFS) and peak of what reaches the output (the voice bus included); exact zero reads -Infinity
    // test hook: render footsteps or a behind() placement offline, same code as live. Resolves {sr, L, R, info}.
    //   _offline('steps', {from:'approach'}, 7) · _offline('behind', {url | noise:true, dist, side}, 2)
    _offline(kind, o = {}, sec = 6) {
      const O = root.OfflineAudioContext || root.webkitOfflineAudioContext;
      const c = new O(2, Math.ceil(44100 * sec), 44100);
      let info = null;
      const go = () => c.startRendering().then((b) => ({ sr: b.sampleRate, L: b.getChannelData(0), R: b.getChannelData(1), info }));
      if (kind === 'steps') { const S = stepsOn(c, c.destination, o); info = { times: S.times, poses: S.poses, route: S.name }; return go(); }
      //   _offline('swell', {ms, gain, stopAt: s, mode: 'cut'|'fade'}, sec) · _offline('key'|'sent'|'peek', {side, gain}, sec)
      if (kind === 'swell') {
        const S = swellOn(c, c.destination, o); S.until(sec);
        if (o.stopAt) c.suspend(o.stopAt).then(() => { S.stopAt(o.stopAt, o.mode === 'cut' ? 0.006 : 0.6); c.resume(); });
        info = { t0: S.t0, dur: S.dur }; return go();
      }
      if (kind === 'peek') return load('chair').then((r) => { peekOn(c, c.destination, r, o, 0.05); return go(); });
      if (kind === 'sting') return loadReal().then(() => { stingOn(c, c.destination, o, 0.05); return go(); });
      //   _offline('pound', {seq: [{at, i, n, last}], rage: {at, ms}}, sec): the rage sequence for listen files
      if (kind === 'pound') return Promise.all([poundLayers(), decodeFile(RAGE.d), decodeFile(RAGE.m), decodeFile(RAGE.m2)]).then(([L, d, m, m2]) => {
        const bus = rageBusOn(c, c.destination);
        const vb = c.createGain(); vb.gain.value = db(MIX.voiceDb + 1.5); vb.connect(bus);
        const vs = c.createGain(); vs.gain.value = db(MIX.voiceDb); vs.connect(bus);
        let R = null;
        if (o.rage) R = rageOn(c, vb, vs, { d, m, m2 }, o.rage, o.rage.at || 0.05);
        for (const it of o.seq || []) {
          const S = poundOn(c, bus, L, it, it.at);
          if (S.last) { if (R) for (const s of R.srcs) { try { s.stop(S.tEnd); } catch (e) { /* ignore */ } } vb.gain.setValueAtTime(vb.gain.value, S.tEnd); vb.gain.linearRampToValueAtTime(0, S.tEnd + 0.0015); vs.gain.setValueAtTime(vs.gain.value, S.tEnd); vs.gain.linearRampToValueAtTime(0, S.tEnd + 0.0015); }
        }
        return go();
      });
      if (kind === 'scream') return load('scream_hit').then((r) => { screamOn(c, c.destination, r.bufs[0], o, 0.05); return go(); });
      if (kind === 'croak' || kind === 'croakSeq') return Promise.all([load('croak'), load('croak_sting')]).then(([r, rs]) => {
        const vb = c.createGain(); vb.gain.value = db(MIX.voiceDb); vb.connect(c.destination);
        const seq = kind === 'croakSeq' ? (o.seq || []) : [Object.assign({ at: 0.05, level: 3 }, o)];
        for (const it of seq) {
          const b = it.stinger ? rs.bufs[0] : (r.bufs[(it.variant || 1) - 1] || r.bufs[0]);
          croakOn(c, { voice: vb, fx: c.destination }, b, Object.assign({ rate: 1 }, it), it.at || 0.05);
        }
        return go();
      });
      if (kind === 'mech') return bufferOf(o.url, c).then((buf) => { mechOn(c, c.destination, buf, o, 0.05); info = { dur: buf.duration }; return go(); });
      if (kind === 'knock') { knockOn(c, c.destination, o, 0.05); return go(); }
      if (kind === 'chime') { const s2 = c.createBufferSource(); s2.buffer = climaxBank(c).chime; const g = c.createGain(); g.gain.value = db(-21 + (+o.gain || 0)); s2.connect(g); g.connect(c.destination); s2.start(0.05); return go(); }
      if (kind === 'screamTail') return load('scream_tail').then((r) => { const S = screamTailOn(c, c.destination, r.bufs[0], o, 0.05); info = { pos: S.pos }; return go(); });
      if (kind === 'key' || kind === 'sent') {
        return nearKeys().then((K) => {
          if (kind === 'sent') sentOn(c, c.destination, K, o, 0.05);
          else for (let i = 0; i < (o.n || 4); i++) keyNearOn(c, c.destination, K, o, 0.05 + i * (o.iv || 0.5));
          return go();
        });
      }
      const bufP = o.noise
        ? Promise.resolve((() => { const b = c.createBuffer(1, 22050, 44100), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.3 * Math.min(1, i / 400, (d.length - i) / 400); return b; })())
        : bufferOf(o.url || o.name, c);
      return bufP.then((buf) => { const B = behindOn(c, c.destination, buf, o); info = { pos: B.pos }; B.src.connect(B.g); B.src.start(0.05); return go(); });
    },
    meter(spectrum) {
      if (!started) return null;
      const a = graph.tap, ts = graph.tapShort, d = new Float32Array(ts.fftSize); ts.getFloatTimeDomainData(d);
      let s = 0, pk = 0; for (const v of d) { s += v * v; pk = Math.max(pk, Math.abs(v)); }
      const out = { rms: s ? 10 * Math.log10(s / d.length) : -Infinity, peak: pk, zero: pk === 0 };
      if (spectrum) {   // energy below 800 Hz vs above 2.5 kHz, dB
        const f = new Float32Array(a.frequencyBinCount); a.getFloatFrequencyData(f);
        const hz = ctx.sampleRate / a.fftSize; let lo = 0, hi = 0;
        f.forEach((v, i) => { const p = Math.pow(10, v / 10); if (i * hz < 800) lo += p; else if (i * hz > 2500) hi += p; });
        out.lo = 10 * Math.log10(lo + 1e-30); out.hi = 10 * Math.log10(hi + 1e-30);
      }
      return out;
    },
  };
  for (const k of Object.keys(musicApi)) api.music[k] = typeof musicApi[k] === 'function' ? safe(musicApi[k], 'music.' + k) : musicApi[k];
  WW.audio = api;

  // ------------------------------------------------------------ boot
  try {
    listen(true);
    getManifest();
    getLists();
    preload();
    document.addEventListener('visibilitychange', () => { /* grain schedulers adapt their look-ahead on their next tick */ });
    let tries = 0;
    const showChip = () => { if (started) return; chip(true); if (++tries < 8) setTimeout(showChip, 400 * tries); };
    setTimeout(showChip, 0);
    if (WW.bus) WW.bus.on('ui:ready', () => { if (!started) chip(true); });
    // Firefox can tell us up front that audio is allowed without a gesture
    if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('audiocontext') === 'allowed') unlock();
  } catch (e) { warn('boot failed:', e && e.message); }
})(window);
