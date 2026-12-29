import { ritualHost, stackPen, guardPen } from '/motions/motions/ritual-seated-host.js';
import { driveWraith } from '/motions/motions/wraith.js';
// ============================================================================
// MOMO ACT 5 — REAL PBR LIBRARY, REAL RECORDED FOLEY ENGINE,
// 1F EXTERIOR PORCH 38-SLOT 6-STATE MAILBOXES & DUAL-UNLOCK SECURITY DOOR,
// BLIND-COUNTING SCREAMS, TRUE DOOR TRIPLE DEFENSE & ENDING C 4-FOLD HARD CUT
// ============================================================================

export function mulberry32(a) {
  let seed = a >>> 0;
  return function () {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function lerp(a, b, t) { return a + (b - a) * t; }

// ============================================================================
// 1. REAL POLY HAVEN CC0 PBR TEXTURE LOADER (`../img/games/pbr/`)
//    - Diffuse maps in `THREE.SRGBColorSpace`
//    - Normal / Roughness / Metalness maps in `THREE.NoColorSpace` (linear)
// ============================================================================
export function loadTongzilouPbrLibrary(THREE, renderer, baseUrl = '../img/games/pbr/') {
  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  const promises = [];

  function loadMap(file, isSRGB, rx = 1, ry = 1, clampY = false) {
    let resolveFn;
    const p = new Promise((res) => { resolveFn = res; });
    promises.push(p);

    const tex = loader.load(
      baseUrl + file,
      () => resolveFn(tex),
      undefined,
      () => resolveFn(tex)
    );
    if ('colorSpace' in tex) {
      tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    }
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    return tex;
  }

  function cloneRepeat(baseTex, rx, ry, clampY = false) {
    const c = baseTex.clone();
    c.wrapS = THREE.RepeatWrapping;
    c.wrapT = clampY ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    c.repeat.set(rx, ry);
    c.anisotropy = maxAniso;
    c.colorSpace = baseTex.colorSpace;
    baseTex.image ? (c.needsUpdate = true) : null;
    promises.push(Promise.resolve().then(() => {
      // Ensure cloned textures refresh once base image finishes loading
      const check = () => {
        if (baseTex.image) {
          c.image = baseTex.image;
          c.needsUpdate = true;
        } else {
          setTimeout(check, 25);
        }
      };
      check();
    }));
    return c;
  }

  const greenMetalDiff  = loadMap('green_metal_rust_diff.jpg', true, 1, 1);
  const greenMetalNor   = loadMap('green_metal_rust_nor.jpg', false, 1, 1);
  const greenMetalRough = loadMap('green_metal_rust_rough.jpg', false, 1, 1);

  const rustyPaintDiff  = loadMap('rusty_painted_metal_diff.jpg', true, 1, 1);
  const rustyPaintNor   = loadMap('rusty_painted_metal_nor.jpg', false, 1, 1);
  const rustyPaintRough = loadMap('rusty_painted_metal_rough.jpg', false, 1, 1);

  const rust04Diff  = loadMap('rusty_metal_04_diff.jpg', true, 2, 2);
  const rust04Nor   = loadMap('rusty_metal_04_nor.jpg', false, 2, 2);
  const rust04Rough = loadMap('rusty_metal_04_rough.jpg', false, 2, 2);
  const rust04Metal = loadMap('rusty_metal_04_metal.jpg', false, 2, 2);

  const rustFineDiff  = loadMap('rusty_metal_diff.jpg', true, 2, 2);
  const rustFineNor   = loadMap('rusty_metal_nor.jpg', false, 2, 2);
  const rustFineRough = loadMap('rusty_metal_rough.jpg', false, 2, 2);

  const terrazzoDiff  = loadMap('terrazzo_tiles_diff.jpg', true, 18, 2);
  const terrazzoNor   = loadMap('terrazzo_tiles_nor.jpg', false, 18, 2);
  const terrazzoRough = loadMap('terrazzo_tiles_rough.jpg', false, 18, 2);

  const tongFloorDiff  = loadMap('tongzilou_floor_diff.jpg', true, 3, 3);
  const tongFloorRough = loadMap('tongzilou_floor_rough.jpg', false, 3, 3);

  const dadoDiff  = loadMap('tongzilou_dado_diff.jpg', true, 12, 1, true);
  const dadoRough = loadMap('tongzilou_dado_rough.jpg', false, 12, 1, true);

  const plasterDmgDiff  = loadMap('damaged_plaster_diff.jpg', true, 3, 2);
  const plasterDmgNor   = loadMap('damaged_plaster_nor.jpg', false, 3, 2);
  const plasterDmgRough = loadMap('damaged_plaster_rough.jpg', false, 3, 2);

  const concreteDiff  = loadMap('cracked_concrete_diff.jpg', true, 2.5, 2.5);
  const concreteNor   = loadMap('cracked_concrete_nor.jpg', false, 2.5, 2.5);
  const concreteRough = loadMap('cracked_concrete_rough.jpg', false, 2.5, 2.5);

  const plasterWallDiff  = loadMap('painted_plaster_wall_diff.jpg', true, 2.2, 1.8);
  const plasterWallNor   = loadMap('painted_plaster_wall_nor.jpg', false, 2.2, 1.8);
  const plasterWallRough = loadMap('painted_plaster_wall_rough.jpg', false, 2.2, 1.8);

  const woodDeskDiff  = loadMap('wood_table_worn_diff.jpg', true, 1.4, 1.0);
  const woodDeskNor   = loadMap('wood_table_worn_nor.jpg', false, 1.4, 1.0);
  const woodDeskRough = loadMap('wood_table_worn_rough.jpg', false, 1.4, 1.0);

  const woodFloorDiff  = loadMap('old_wood_floor_diff.jpg', true, 2.5, 2.5);
  const woodFloorNor   = loadMap('old_wood_floor_nor.jpg', false, 2.5, 2.5);
  const woodFloorRough = loadMap('old_wood_floor_rough.jpg', false, 2.5, 2.5);

  const denimDiff  = loadMap('denim_fabric_diff.jpg', true, 3, 5);
  const denimNor   = loadMap('denim_fabric_nor.jpg', false, 3, 5);
  const denimRough = loadMap('denim_fabric_rough.jpg', false, 3, 5);

  return {
    maxAniso,
    loadMap,
    cloneRepeat,
    whenReady: () => Promise.all(promises),
    greenMetalDiff, greenMetalNor, greenMetalRough,
    rustyPaintDiff, rustyPaintNor, rustyPaintRough,
    rust04Diff, rust04Nor, rust04Rough, rust04Metal,
    rustFineDiff, rustFineNor, rustFineRough,
    terrazzoDiff, terrazzoNor, terrazzoRough,
    tongFloorDiff, tongFloorRough,
    dadoDiff, dadoRough,
    plasterDmgDiff, plasterDmgNor, plasterDmgRough,
    concreteDiff, concreteNor, concreteRough,
    plasterWallDiff, plasterWallNor, plasterWallRough,
    woodDeskDiff, woodDeskNor, woodDeskRough,
    woodFloorDiff, woodFloorNor, woodFloorRough,
    denimDiff, denimNor, denimRough
  };
}

// ============================================================================
// 2. REAL RECORDED MP3 FOLEY ENGINE (`../audio/sfx/`)
//    - ZERO WebAudio sine oscillators (pure real recorded samples only!)
//    - Real corridor & stairwell footsteps (audio/sfx/real/), real linen cloth rustle,
//      real 6-state mailbox & brass-key Foley, real heavy iron door & Ending C snaps!
// ============================================================================
export const FOLEY_FILES = {
  // Porch Mailboxes & Brass Key
  mailbox_open_smooth_1: 'mailbox_open_smooth_1.mp3',
  mailbox_open_smooth_2: 'mailbox_open_smooth_2.mp3',
  mailbox_rust_tug_1:    'mailbox_rust_tug_1.mp3',
  mailbox_rust_tug_2:    'mailbox_rust_tug_2.mp3',
  mailbox_rust_burst:    'mailbox_rust_burst.mp3',
  mailbox_jam_rattle:    'small_keyring_coins_light_jingle.mp3',
  mailbox_welded_thud:   'mailbox_welded_thud.mp3',
  mailbox_lock_jiggle:   'mailbox_lock_jiggle.mp3',
  key_brass_slide:       'key_brass_slide.mp3',
  door_deadbolt_1:       'real/door_deadbolt_1.mp3',
  door_deadbolt_2:       'real/door_deadbolt_2.mp3',
  door_deadbolt_3:       'real/door_deadbolt_3.mp3',
  door_deadbolt_4:       'real/door_deadbolt_4.mp3',

  // Heavy Iron Doors & Ending C Cut
  metal_door_creak_heavy:   'real/garage_roller_shutter_rattle_with_voice.mp3',
  iron_door_slam_1:         'real/iron_door_slam_1.mp3',
  iron_door_slam_2:         'real/iron_door_slam_2.mp3',
  iron_door_slam_lock:      'real/iron_door_slam_lock.mp3',
  door_pound_frantic_metal: 'real/thin_tin_shed_panel_shake_clatter.mp3',
  door_pound_muffled:       'real/door_pound_muffled.mp3',
  relay_click:              'real/relay_click.mp3',
  door_rattle:             'door_rattle.mp3',
  door_creak:              'door_creak.mp3',
  door_handle:             'door_handle.mp3',
  door_knock_metal_1:      'real/door_knock_metal_1.mp3',
  door_knock_metal_2:      'real/door_knock_metal_2.mp3',
  door_knock_metal_3:      'real/door_knock_metal_3.mp3',
  door_knock_metal_4:      'real/door_knock_metal_4.mp3',
  door_knock_metal_5:      'real/door_knock_metal_5.mp3',
  door_knock_metal_6:      'real/door_knock_metal_6.mp3',
  door_pound_metal_1:      'real/door_pound_metal_1.mp3',
  door_pound_metal_2:      'real/door_pound_metal_2.mp3',
  door_pound_metal_3:      'real/door_pound_metal_3.mp3',
  door_pound_metal_4:      'real/door_pound_metal_4.mp3',
  door_pound_metal_5:      'real/door_pound_metal_5.mp3',
  door_pound_metal_6:      'real/door_pound_metal_6.mp3',

  // Corridor / Stairwell Footsteps
  step_corridor_1:    'real/step_corridor_1.mp3',
  step_corridor_2:    'real/step_corridor_2.mp3',
  step_corridor_3:    'real/step_corridor_3.mp3',
  step_corridor_4:    'real/step_corridor_4.mp3',
  step_corridor_5:    'real/step_corridor_5.mp3',
  step_corridor_6:    'real/step_corridor_6.mp3',
  step_stair_1:       'real/step_stair_1.mp3',
  step_stair_2:       'real/step_stair_2.mp3',
  step_stair_3:       'real/step_stair_3.mp3',
  step_stair_4:       'real/step_stair_4.mp3',
  step_stair_5:       'real/step_stair_5.mp3',
  step_stair_6:       'real/step_stair_6.mp3',

  // Horror, Paper, Cloth, Lamps & Rain
  cloth_linen_rustle_1:   'cloth_linen_rustle_1.mp3',
  cloth_linen_rustle_2:   'cloth_linen_rustle_2.mp3',
  fluorescent_start:        'real/fluorescent_start.mp3',
  fluorescent_flicker_loop: 'real/electric_bass_plucked_notes_amp_hum_loop.mp3',
  pen_scribble_frantic:     'real/pen_scribble_frantic.mp3',
  rain_behind_door_loop:    'real/muffled_sub_rumble_underwater_drone_loop.mp3',
  // 外廊用檐下近雨，水房用单独的漏水录音，底噪里不带人物脚步。
  rain_stairwell_loop:      'real/storm_rain_inside_moving_car_or_tarp_loop.mp3',
  corridor_night_tone_loop: 'real/mains_hum_loop.mp3',
  wash_leak_loop:           'real/bathroom_shower_wash_splash_hiss_loop.mp3',
  gallery_rain_loop:        'real/rain_eaves_drips_loop.mp3',
  rain_window:            'hail_patter_on_plastic_skylight_loop.mp3',
  kick_shriek:               'kick_shriek.mp3',        // 她的脸贴满屏幕那一声
  shriek_chase_1:            'real/shriek_chase_1.mp3',
  shriek_chase_2:            'real/shriek_chase_2.mp3',
  shriek_chase_3:            'real/shriek_chase_3.mp3',
  scream_far_1:              'real/scream_far_male_1.mp3',
  scream_far_2:              'real/scream_far_male_2.mp3',
  scream_far_3:              'real/scream_far_male_3.mp3',
  scream_far_4:              'real/scream_close_dry_bright_yelp.mp3',
  wet_cloth_slap_1:          'real/wet_cloth_slap_1.mp3',
  wet_cloth_slap_2:          'real/wet_cloth_slap_2.mp3',
  wet_cloth_slap_3:          'real/wet_cloth_slap_3.mp3',
  wet_cloth_slap_4:          'real/wet_cloth_slap_4.mp3',
  step_barefoot_1:           'real/step_barefoot_1.mp3',
  step_barefoot_2:           'real/step_barefoot_2.mp3',
  step_barefoot_3:           'real/step_barefoot_3.mp3',
  step_barefoot_4:           'real/step_barefoot_4.mp3',
  step_barefoot_5:           'real/step_barefoot_5.mp3',
  step_barefoot_6:           'real/step_barefoot_6.mp3',
  steps_barefoot_slap:       'real/steps_barefoot_slap.mp3',
  croak_1:                'croak_1.mp3',
  croak_2:                'croak_2.mp3',
  croak_3:                'croak_3.mp3',
  croak_4:                'croak_4.mp3',
  breath_in_1:            'breath_in_1.mp3',
  breath_in_2:            'breath_in_2.mp3',
  breath_in_3:            'breath_in_3.mp3',
  breath_out_1:           'breath_out_1.mp3',
  breath_out_2:           'breath_out_2.mp3',
  pen_roll_desk_2:        'pen_roll_desk_2.mp3',
  pen_insert_cup_1:       'pen_insert_cup_1.mp3',
  cd_tick:                'cd_tick.mp3',
  drip:                   'drip.mp3',
  creak_real_1:           'creak_real_1.mp3',
  creak_real_2:           'creak_real_2.mp3',
  breath_creepy:          'real/male_zombie_monster_rasp_growl.mp3',
  breath_heavy:           'real/breath_ear_slow_loop.mp3',   // 贴门听：门后沉重的喘息
  scream_hit:             'scream_hit.mp3',                  // 假房间里的人猛地转过脸来
  nail_scratch_plaster:   'real/heavy_cart_rumble_concrete_roll.mp3',

  // PR #20 Real Foley & 0314 Multi-Genre Seamless Dance Tracks
  ib_glass_palm_press:           'glass_thud_cartoon_balloon_groan.mp3',
  ib_frame_grip_creak:           'rubber_seal_fart_like_groan.mp3',
  ib_walkout_pan_steps:          'heavy_linen_coat_rustle_pan_right.mp3',
  taunt_cold_chuckle_breath:     'female_tired_sigh_exhale.mp3',
  dm_tape_snap_erase:            'dm_tape_snap_erase.mp3',
  leak_near_mic_breath:          'leak_near_mic_breath.mp3',
  paper_taut_snap_kick:          'paper_taut_snap_kick.mp3',
  safe314_spotlight_stinger:     'safe314_spotlight_stinger.mp3',
  safe314_track_hiphop:          'safe314_track_hiphop.mp3',
  apex_wraith_shatter:           'apex_wraith_shatter.mp3',
  apex_bright_room_tone:         'heavy_rain_waterfall_wash_loop.mp3',

  // 她在筒子楼里的碎念（docs/voice-lines.md 三；处理参数见 audio/voice/v2/manifest.json）
  ch01: '../voice/v2/CH01_wet.mp3',
  ch02: '../voice/v2/CH02_wet.mp3',
  ch03: '../voice/v2/CH03_wet.mp3',
  ch05: '../voice/v2/CH05_wet.mp3',
  ch06: '../voice/v2/CH06_wet.mp3',
  ch07: '../voice/v2/CH07_wet.mp3',
  ch08: '../voice/v2/CH08_wet.mp3',
  ch09: '../voice/v2/CH09_wet.mp3',
  ch10: '../voice/v2/CH10_wet.mp3',
  ch11: '../voice/v2/CH11_wet.mp3',
  ch12: '../voice/v2/CH12_wet.mp3',
  ch_door: '../voice/v2/CH_door.mp3'
};

// real/ 下的实录统一做到约 -16 LUFS（audio/sfx/real/manifest.json）。这里按被替换的旧文件实测响度对齐（短声比最大瞬时响度，
// 循环比积分响度），同一组变体也因此一样响；正值最多 +6 dB。单位 dB，乘在每次调用的 gain 上。
export const FOLEY_TRIM_DB = {
  door_deadbolt_1: 1.9, door_deadbolt_2: 4.0, door_deadbolt_3: 0.1, door_deadbolt_4: 3.6,
  metal_door_creak_heavy: -1.4,
  iron_door_slam_1: -2.3, iron_door_slam_2: 1.1, iron_door_slam_lock: 3.0,
  door_pound_frantic_metal: -6.4, door_pound_muffled: -0.9, relay_click: -5.8,
  door_knock_metal_1: -1.9, door_knock_metal_2: -1.1, door_knock_metal_3: -0.8,
  door_knock_metal_4: -0.8, door_knock_metal_5: -1.2, door_knock_metal_6: -1.9,
  door_pound_metal_1: 2.3, door_pound_metal_2: -0.9, door_pound_metal_3: -2.2,
  door_pound_metal_4: -0.3, door_pound_metal_5: -0.7, door_pound_metal_6: -2.2,
  step_corridor_1: 5.4, step_corridor_2: 4.0, step_corridor_3: 5.2,
  step_corridor_4: 5.7, step_corridor_5: 6.0, step_corridor_6: 3.5,
  step_stair_1: 1.2, step_stair_2: 3.0, step_stair_3: -2.3,
  step_stair_4: -3.5, step_stair_5: -3.4, step_stair_6: -4.7,
  fluorescent_start: 4.9, fluorescent_flicker_loop: 3.5, pen_scribble_frantic: 2.7,
  rain_behind_door_loop: -5.1, rain_stairwell_loop: -9.9,
  rain_window: -3, corridor_night_tone_loop: -3, apex_bright_room_tone: -3,
  shriek_chase_1: 0.9, shriek_chase_2: 1.8, shriek_chase_3: 1.3,
  scream_far_1: 1.6, scream_far_2: 1.4, scream_far_3: 0.2, scream_far_4: 3.8,
  wet_cloth_slap_1: 4.1, wet_cloth_slap_2: 2.6, wet_cloth_slap_3: 5.1, wet_cloth_slap_4: 3.0,
  breath_creepy: 0.1,
  // 她的光脚没有旧文件可对，统一到最大瞬时 -27（2、6 号瞬态峰太高，只补 6 dB）
  step_barefoot_1: 0.1, step_barefoot_2: 6.0, step_barefoot_3: 2.7,
  step_barefoot_4: 4.5, step_barefoot_5: 0.2, step_barefoot_6: 6.0,
  steps_barefoot_slap: 5.3
};
const trimGain = (key) => Math.pow(10, (FOLEY_TRIM_DB[key] || 0) / 20);

export class RealRecordedFoleyEngine {
  constructor(sfxBase = '../audio/sfx/') {
    this.sfxBase = sfxBase;
    this.ctx = null;
    this.enabled = true;
    this.initialized = false;
    this.fetchStarted = false;
    this.rawArrayBuffers = {};
    this.buffers = {};
    this.activeLoops = {};
    this.master = null;
    this.reverbSend = null;
    this.lastVariant = {};
    this.ghostStepHandles = [];
    this.doorSounds = [];
    this.clothIdx = 0;
    this.lastScreamAt = -10;
    this.lastBreathAt = -10;
    this.eventLog = [];
    this._prefetchAllMp3s();
  }

  _prefetchAllMp3s() {
    if (this.fetchStarted) return;
    this.fetchStarted = true;
    this.prefetchPromise = Promise.all(
      Object.entries(FOLEY_FILES).map(([key, filename]) =>
        fetch(this.sfxBase + filename)
          .then((r) => {
            if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + filename);
            return r.arrayBuffer();
          })
          .then((ab) => {
            this.rawArrayBuffers[key] = ab;
            if (this.ctx && !this.buffers[key]) {
              return this._decodeSingle(key, ab);
            }
          })
          .catch((err) => {
            console.error('[Foley Fetch Error]', key, err);
          })
      )
    );
  }

  _decodeSingle(key, ab) {
    if (!this.ctx || !ab) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        this.ctx.decodeAudioData(
          ab.slice(0),
          (buf) => {
            this.buffers[key] = buf;
            const pending = this.activeLoops[key];
            if (pending?.pendingGain > 0) this.setLoopGain(key, pending.pendingGain, pending.pan);
            if (key === 'rain_stairwell_loop' && !this.activeLoops.rain_stairwell_loop) {
              this.setLoopGain('rain_stairwell_loop', 0.26, 0, 0.4);
            }
            // 老楼夜里的楼道底噪，一直垫在雨声下面
            if (key === 'corridor_night_tone_loop' && !this.activeLoops.corridor_night_tone_loop) {
              this.setLoopGain('corridor_night_tone_loop', 0.06, 0, 0.4);
            }
            resolve(buf);
          },
          () => resolve(null)
        );
      } catch (_) {
        resolve(null);
      }
    });
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this._buildBus();

    this.initialized = true;
    this.decodePromise = Promise.all(
      Object.entries(this.rawArrayBuffers).map(([k, ab]) =>
        this.buffers[k] ? Promise.resolve(this.buffers[k]) : this._decodeSingle(k, ab)
      )
    );
  }

  _buildBus() {
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.80 : 0.0;
    this.master.connect(this.ctx.destination);
    this.ambient = this.ctx.createGain();      // 雨声这些一直垫着的，贴门听的时候单独压下去
    this.ambient.connect(this.master);

    // Concrete stairwell slapback convolver impulse response (pure room acoustics)
    const rate = this.ctx.sampleRate;
    const irLen = Math.floor(rate * 1.18);
    const irBuf = this.ctx.createBuffer(2, irLen, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = irBuf.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const t = i / rate;
        const early = (i % Math.floor(rate * 0.049) < 18) ? 0.38 : 1.0;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t / 1.18, 2.75) * early * 0.36;
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = irBuf;
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.35;
    this.reverbSend.connect(convolver);
    convolver.connect(this.master);
  }

  // 正在响的循环、单次声音和混响尾巴一起切断；之后的声音走一条新的总线
  cutToSilence(cutWithinSec = 0.03) {
    const now = this.ctx.currentTime;
    const old = this.master;
    old.gain.cancelScheduledValues(now);
    old.gain.setValueAtTime(old.gain.value, now);
    old.gain.linearRampToValueAtTime(0, now + cutWithinSec);
    for (const rec of Object.values(this.activeLoops)) rec.src?.stop(now + cutWithinSec);
    this.activeLoops = {};
    this.stopGhostSteps();
    setTimeout(() => old.disconnect(), cutWithinSec * 1000 + 60);
    this._buildBus();
  }

  async whenDecodedReady() {
    await this.prefetchPromise;
    this.init();
    if (this.decodePromise) await this.decodePromise;
  }

  _logEvent(key, opts) {
    this.eventLog.push({
      key,
      file: FOLEY_FILES[key] || key,
      t: Number((performance.now() * 0.001).toFixed(3)),
      gain: opts && opts.gain != null ? Number(opts.gain.toFixed(3)) : 0.4
    });
    if (this.eventLog.length > 240) this.eventLog.shift();
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.80 : 0.0, this.ctx.currentTime, 0.04);
    }
  }

  setListeningMuffle(isListening) {
    if (!isListening) this.stopDoorCue();
    const rainLoop = this.activeLoops.rain_stairwell_loop;
    if (rainLoop && rainLoop.filter && this.ctx) {
      rainLoop.filter.frequency.setTargetAtTime(isListening ? 620 : 2100, this.ctx.currentTime, 0.08);
    }
  }

  setSafeRoomShelter(inSafeRoom) {
    this.setLoopGain('rain_stairwell_loop', inSafeRoom ? 0.12 : 0.26, 0, 0.35);
    this.setLoopGain('corridor_night_tone_loop', inSafeRoom ? 0.02 : 0.06, 0, 0.35);
    this.setLoopGain('rain_window', inSafeRoom ? 0.22 : 0.0, 0, 0.35);
  }

  // 判死才收掉楼里的声场。袖口扑到耳边，尖啸跟着她收嘴、再贴近，一口气到底。
  playWraithGrab() {
    if (!this.enabled || !this.initialized) return;
    this.cutToSilence(.008);
    this.playSample('wet_cloth_slap_1', { gain:.32, offset:.043, rate:.76, maxDur:.15 });
    const shriek = this.playSample('kick_shriek', { gain:.7, offset:.006 });
    if (!shriek) { console.error('抓获时尖啸尚未解码'); return; }
    const {src,gainNode} = shriek;
    const t = this.ctx.currentTime;
    const gain = gainNode.gain;
    gain.setValueAtTime(gain.value, t+.16);
    gain.linearRampToValueAtTime(.16, t+.30);
    gain.setValueAtTime(.16, t+.395);
    gain.linearRampToValueAtTime(.72, t+.475);
    src.playbackRate.setValueAtTime(1, t+.16);
    src.playbackRate.linearRampToValueAtTime(.78, t+.36);
    src.playbackRate.linearRampToValueAtTime(.91, t+.49);
    src.playbackRate.linearRampToValueAtTime(.61, t+.70);
  }

  playSample(key, opts = {}) {
    this._logEvent(key, opts);
    if (!this.initialized || !this.enabled || !this.ctx) return null;
    const buf = this.buffers[key];
    if (!buf) return null;

    const t = this.ctx.currentTime + (opts.delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate || 1.0;

    let node = src, filter, panner;
    if (opts.filterFreq) {
      const f = filter = this.ctx.createBiquadFilter();
      f.type = opts.filterType || 'lowpass';
      f.frequency.setValueAtTime(opts.filterFreq, t);
      if (opts.filterQ) f.Q.value = opts.filterQ;
      node.connect(f);
      node = f;
    }
    if (typeof opts.pan === 'number' && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(clamp(opts.pan, -1, 1), t);
      node.connect(p);
      node = p;
    }
    // opts.pos：以玩家耳朵为原点的位置（米，+x 右、+y 上、-z 前），用 HRTF 放进空间，距离衰减交给 PannerNode
    if (opts.pos && this.ctx.createPanner) {
      const p = panner = this.ctx.createPanner();
      p.panningModel = 'HRTF';
      p.distanceModel = 'inverse';
      p.refDistance = opts.refDistance ?? 1.2;
      p.rolloffFactor = 1.1;
      p.maxDistance = 40;
      if (p.positionX) {
        p.positionX.setValueAtTime(opts.pos.x, t);
        p.positionY.setValueAtTime(opts.pos.y, t);
        p.positionZ.setValueAtTime(opts.pos.z, t);
      } else {
        p.setPosition(opts.pos.x, opts.pos.y, opts.pos.z);
      }
      node.connect(p);
      node = p;
    }

    const g = this.ctx.createGain();
    const gainVal = Math.max(0.0001, (opts.gain != null ? opts.gain : 0.45) * trimGain(key));
    g.gain.setValueAtTime(gainVal, t);
    node.connect(g);
    g.connect(this.master);

    if (opts.wet && this.reverbSend) {
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(gainVal * opts.wet, t);
      node.connect(wg);
      wg.connect(this.reverbSend);
    }
    src.start(t, opts.offset || 0);
    if (opts.maxDur) {
      // 从长录音里截一段时，尾巴收 40 ms，免得硬停出爆音
      g.gain.setTargetAtTime(0.0001, t + Math.max(0, opts.maxDur - 0.05), 0.012);
      src.stop(t + opts.maxDur);
    }
    return { src, gainNode: g, filter, panner };
  }

  // 同一种声音的几条实录随机轮换，不连着两次放同一条：pickVariant('door_knock_metal', 6) -> 'door_knock_metal_3'
  pickVariant(base, count) {
    let i = 1 + Math.floor(Math.random() * count);
    if (count > 1 && i === this.lastVariant[base]) i = (i % count) + 1;
    this.lastVariant[base] = i;
    return base + '_' + i;
  }

  setLoopGain(key, targetGain, pan = 0, rampSec = 0.15, offset = 0) {
    let rec = this.activeLoops[key];
    if (targetGain > 0.002 && (!rec || !rec.loggedActive)) {
      this._logEvent(key, { gain: targetGain });
    }
    if (!this.initialized || !this.ctx) {
      this.activeLoops[key] = { pendingGain: targetGain, pan, loggedActive: targetGain > 0.002 };
      return;
    }
    const buf = this.buffers[key];
    if (!buf) {
      this.activeLoops[key] = { pendingGain: targetGain, pan, loggedActive: targetGain > 0.002 };
      return;
    }
    if (!rec || !rec.src) {
      if (targetGain <= 0.001) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const isSeamlessMaster = (
        key.indexOf('safe314_') === 0 ||
        /_loop$/.test(key) ||
        key === 'apex_bright_room_tone'
      );
      if (!isSeamlessMaster && buf.duration > 0.8) {
        src.loopStart = 0.08;
        src.loopEnd = buf.duration - 0.06;
      }
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const wideband = key.startsWith('safe314_track_') || key === 'gallery_rain_loop' || key === 'apex_bright_room_tone';
      filter.frequency.value = key === 'door_pound_frantic_metal' ? 1220 : wideband ? 19000 : 2200;
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(0.0001, this.ctx.currentTime);

      src.connect(filter);
      if (panner) {
        panner.pan.value = clamp(pan, -1, 1);
        filter.connect(panner);
        panner.connect(gainNode);
      } else {
        filter.connect(gainNode);
      }
      gainNode.connect(this.ambient);
      src.start(0, offset);
      rec = { src, filter, panner, gainNode, loggedActive: true };
      this.activeLoops[key] = rec;
    }

    rec.loggedActive = targetGain > 0.002;
    const now = this.ctx.currentTime;
    const tc = Math.max(0.015, rampSec / 3.0);
    rec.gainNode.gain.cancelScheduledValues(now);
    rec.gainNode.gain.setTargetAtTime(Math.max(0.0, targetGain * trimGain(key)), now, tc);
    if (rec.panner) {
      rec.panner.pan.setTargetAtTime(clamp(pan, -1, 1), now, 0.05);
    }
  }

  hardCutLoop(key, cutWithinSec = 0.08) {
    this._logEvent(key + '_cut', { gain: 0 });
    const rec = this.activeLoops[key];
    if (!rec || !rec.gainNode || !this.ctx) {
      if (rec) { rec.pendingGain = 0; rec.loggedActive = false; }
      return;
    }
    const now = this.ctx.currentTime;
    rec.gainNode.gain.cancelScheduledValues(now);
    rec.gainNode.gain.setValueAtTime(rec.gainNode.gain.value, now);
    rec.gainNode.gain.linearRampToValueAtTime(0.0, now + Math.max(0.02, cutWithinSec));
    rec.loggedActive = false;
  }

  // 奔跑也按移动层给出的真实步点播放单步。停在水槽后不能再听见循环里多跑的半步。
  playPlayerFootstep(zone, sprinting) {
    const stair = zone === 'stair';
    const key = this.pickVariant(stair ? 'step_stair' : 'step_corridor', 6);
    this.playSample(key, {
      gain: sprinting ? .41 : .36,
      rate: (sprinting ? 1.11 : 1) * (zone === 'washroom' ? 1.08 : 1) + (Math.random() - .5) * .07,
      wet: stair ? .62 : zone === 'gallery' ? .13 : .36
    });
  }

  // 每次足底接触只放一步。连续拍地素材的单次重音留给掌根。
  playGhostBarefootStep(pos, opts = {}) {
    const key = this.pickVariant('step_barefoot', 6);
    const h = this.playSample(key, {
      gain: opts.gain,
      rate: 0.94 + Math.random() * 0.08,
      filterFreq: opts.filterFreq || 0,
      refDistance: opts.refDistance,
      pos,
      wet: opts.wet
    });
    if (h) {
      this.ghostStepHandles.push(h);
      if (this.ghostStepHandles.length > 4) this.ghostStepHandles.shift();
    }
    return h;
  }

  // 她停下来：还在响的脚步 60 ms 内收掉
  stopGhostSteps() {
    if (!this.ctx || !this.ghostStepHandles.length) return;
    const now = this.ctx.currentTime;
    for (const h of this.ghostStepHandles) {
      try {
        h.gainNode.gain.cancelScheduledValues(now);
        h.gainNode.gain.setTargetAtTime(0.0001, now, 0.02);
        h.src.stop(now + 0.08);
      } catch (_) { /* 已经停了 */ }
    }
    this.ghostStepHandles = [];
  }

  playClothRustle(intensity, pan) {
    const key = (this.clothIdx++ % 2 === 0) ? 'cloth_linen_rustle_1' : 'cloth_linen_rustle_2';
    this.playSample(key, {
      gain: Math.min(0.32, 0.08 + intensity * 0.22),
      rate: 0.95 + Math.random() * 0.10,
      pan: pan || 0,
      wet: 0.24
    });
  }

  playBreath(exhausted) {
    const now = this.ctx ? this.ctx.currentTime : performance.now() * 0.001;
    if (now - this.lastBreathAt < (exhausted ? 1.05 : 1.65)) return;
    this.lastBreathAt = now;
    const inPool = ['breath_in_1', 'breath_in_2', 'breath_in_3'];
    const outPool = ['breath_out_1', 'breath_out_2'];
    const key = Math.random() < 0.52
      ? inPool[Math.floor(Math.random() * inPool.length)]
      : outPool[Math.floor(Math.random() * outPool.length)];
    this.playSample(key, {
      gain: exhausted ? 0.38 : 0.18,
      rate: 0.96 + Math.random() * 0.08,
      wet: 0.12
    });
  }

  playRelayClick(dist) {
    const atten = Math.max(0.05, 1.0 - dist / 16.0);
    this.playSample('relay_click', {
      gain: 0.52 * atten, maxDur: .16,
      rate: 0.95 + Math.random() * 0.12,
      wet: 0.34
    });
  }

  playWaterDrip(pan, dist) {
    const atten = Math.max(0.03, 1.0 - dist / 12.0);
    this.playSample('drip', {
      gain: 0.26 * atten,
      rate: 0.94 + Math.random() * 0.14,
      pan: pan || 0,
      wet: 0.55
    });
  }

  playPenScratchPulse(intensity) {
    if (intensity <= 0.08) return;
    this.playPenScribble({
      gain: Math.min(0.42, 0.08 + intensity * 0.32),
      rate: 0.96 + Math.random() * 0.08,
      pan: 0.24,
      wet: 0.18
    });
  }

  // 圆珠笔划纸：从 8 秒的乱划实录里随机截一小段
  playPenScribble(opts = {}) {
    return this.playSample('pen_scribble_frantic', Object.assign({
      offset: Math.random() * 6.6,
      maxDur: 0.9 + Math.random() * 0.4
    }, opts));
  }

  // 慢敲用指节敲铁门，急砸用砸铁门，各自随机轮换
  playKnock(heavy) {
    if (heavy) {
      this.playSample(this.pickVariant('door_pound_metal', 6), { gain: 0.53, rate: 0.96, wet: 0.48 });
      this.playSample(this.pickVariant('door_pound_metal', 6), { gain: 0.58, rate: 0.94, delay: 0.15, wet: 0.52 });
      this.playSample(this.pickVariant('door_pound_metal', 6), { gain: 0.73, rate: 0.98, delay: 0.29, wet: 0.56 });
    } else {
      this.playSample(this.pickVariant('door_knock_metal', 6), { gain: 0.48, rate: 1.02, wet: 0.42 });
      this.playSample(this.pickVariant('door_knock_metal', 6), { gain: 0.44, rate: 0.99, delay: 0.18, wet: 0.42 });
    }
  }

  playDoorUnlockCreak() {
    this.playSample('door_handle', { gain: 0.52, rate: 1.0, wet: 0.30 });
    this.playSample('door_creak', { gain: 0.46, rate: 0.96, delay: 0.20, wet: 0.45 });
  }

  playTrapDoorSlam() {
    this.playSample(this.pickVariant('door_pound_metal', 6), { gain: 0.84, rate: 0.95, wet: 0.60 });
    this.playSample('door_rattle', { gain: 0.68, rate: 1.02, delay: 0.08, wet: 0.50 });
    this.playSample('croak_3', { gain: 0.56, rate: 0.96, delay: 0.12, wet: 0.55 });
  }

  // 外面有人被找上门：楼道深处远远传来一声惨叫（不是尖啸），声控灯跟着电压不稳闪半秒
  playBlindHarvestScream() {
    this.playSample(this.pickVariant('scream_far', 4), { gain: 0.72, rate: 1.0, pan: (Math.random() - 0.5) * 0.5, wet: 0.88 });
    this.playSample('fluorescent_start', { gain: 0.42, rate: 1.0, delay: 0.05, offset: Math.random() * 4.6, maxDur: 0.55, wet: 0.45 });
  }

  playGhostScream(intensity, pan) {
    const now = this.ctx ? this.ctx.currentTime : performance.now() * 0.001;
    if (now - this.lastScreamAt < 1.8) return;
    this.lastScreamAt = now;
    const vol = Math.min(0.94, 0.54 + (intensity || 0.7) * 0.38);
    this.playSample(this.pickVariant('shriek_chase', 3), { gain: vol, rate: 0.98 + Math.random() * 0.05, pan: pan || 0, wet: 0.75 });
  }

  // Real Recorded Foley replacement for 0314 Safe Room recession (ZERO sine oscillator!)
  playSafeRoomGhostRecede(pan) {
    this.playSample('breath_creepy', { gain: 0.44, rate: 0.92, pan: pan || 0, offset: Math.random() * 16, maxDur: 1.6, wet: 0.72 });
    this.playSample('cd_tick', { gain: 0.36, rate: 1.15, delay: 0.34, pan: 0.18, wet: 0.25 });
    this.playSample('creak_real_2', { gain: 0.26, rate: 0.84, delay: 0.62, pan: pan || 0, wet: 0.85 });
  }

  // 耳朵贴着门板：外面的雨压到 level，门里的才听得见；抬起头就恢复
  _pressEar(level) {
    this.ambient.gain.setTargetAtTime(level, this.ctx.currentTime, 0.12);
  }
  stopDoorCue() {
    for (const sound of this.doorSounds) sound.src.stop();
    this.doorSounds.length = 0;
    if (this.ambient) this.ambient.gain.setTargetAtTime(1, this.ctx.currentTime, .25);
  }
  playDoorListenCue(kind) {
    this.stopDoorCue();
    const remember = handle => { if (handle) this.doorSounds.push(handle); };
    if (kind === 'dead') {
      // 一片死寂：连外面的雨都听不见了
      this._pressEar(0);
    } else if (kind === 'breath') {
      this._pressEar(0.3);
      remember(this.playSample('breath_heavy', { gain: 0.75, rate: 0.8, offset: 4 + Math.random() * 14, maxDur: 7, filterFreq: 1500, wet: 0.08 }));
    } else if (kind === 'name') {
      this._pressEar(0.3);
      remember(this.playSample('door_name', { gain: 0.9, rate: 0.93, delay: 0.9, filterFreq: 1300, filterQ: 0.6, wet: 0.22 }));
    } else if (kind === 'true_target') {
      remember(this.playPenScribble({ gain: 0.48, rate: 1.0, filterFreq: 1550, wet: 0.15 }));
      remember(this.playSample('rain_window', { gain: 0.38, offset: 0.8, maxDur: 1.5, filterFreq: 1250 }));
    } else if (kind === 'trap') {
      remember(this.playSample('rain_behind_door_loop', { gain: 0.46, offset: Math.random() * 30, maxDur: 1.3, wet: 0.25 }));
      remember(this.playSample('door_pound_muffled', { gain: 0.38, rate: 0.96, delay: 0.22, offset: Math.random() * 4, maxDur: 1.9, wet: 0.28 }));
    } else if (kind === 'cold_silent') {
      remember(this.playSample('fluorescent_start', { gain: 0.18, rate: 0.82, offset: Math.random() * 4.6, maxDur: 0.75, filterFreq: 1100, wet: 0.30 }));
    }
  }

  playKeypadTick(ok) {
    this.playSample('cd_tick', {
      gain: ok ? 0.48 : 0.32,
      rate: ok ? 1.28 : 0.94,
      wet: 0.15
    });
    if (ok) {
      this.playSample(this.pickVariant('door_deadbolt', 4), { gain: 0.78, rate: 1.0, delay: 0.08, wet: 0.42 });
    }
  }
}

// ============================================================================
// 3. URL & `localStorage('momo_run_state')` ACT 5 CONFIG + SCREAM SCHEDULER
// ============================================================================
export function normalizeDoorPinRanks(rawRanks, pinStr) {
  const p = String(pinStr || '1378');
  const r = (rawRanks && typeof rawRanks === 'object') ? rawRanks : {};
  const d0 = Number(r.host0 ?? r.day0_host ?? p[0]) || 1;
  const d1 = Number(r.juzi412 ?? r.day412_orange ?? p[1]) || 3;
  const d2 = Number(r.ayou655 ?? r.day655_ayou ?? p[2]) || 7;
  const d3 = Number(r.xiaolin868 ?? r.day868_xiaolin ?? p[3]) || 8;
  return {
    host0: d0,
    juzi412: d1,
    ayou655: d2,
    xiaolin868: d3,
    day0_host: d0,
    day412_orange: d1,
    day655_ayou: d2,
    day868_xiaolin: d3
  };
}

export function syncTongzilouBackend(sid, endpoint, payload = {}) {
  const effSid = String(sid || '').trim();
  if (!effSid || typeof fetch !== 'function') return Promise.resolve(null);
  return fetch('../api/mogents/' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ sid: effSid }, payload))
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

export function parseAct5RunConfig(defaultSeed = 20261213) {
  let lsObj = {};
  try {
    const raw = localStorage.getItem('momo_run_state');
    if (raw) lsObj = JSON.parse(raw) || {};
  } catch (_) {}

  let sessTaints = {};
  let savedSid = '';
  try {
    if (typeof sessionStorage !== 'undefined') {
      savedSid = sessionStorage.getItem('momo_sid') || '';
      const rawSt = sessionStorage.getItem('momo_session_taints');
      if (rawSt) sessTaints = JSON.parse(rawSt) || {};
    }
  } catch (_) {}

  let params = new URLSearchParams('');
  try { params = new URLSearchParams(window.location.search || ''); } catch (_) {}
  // seed / pin / room in the address bar are honoured only for ?dev testing; a real run reads them from momo_run_state
  const devOverride = params.has('dev');
  const devParam = (k) => (devOverride ? params.get(k) : null);

  const sid = (params.get('sid') || savedSid || lsObj.sid || '').trim();
  if (sid) {
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('momo_sid', sid); } catch (_) {}
  }

  const seedParam = devParam('seed') || lsObj.seed;
  const seed = seedParam != null && String(seedParam).trim() !== ''
    ? (Number(seedParam) >>> 0) || defaultSeed
    : defaultSeed;
  const rng = mulberry32(seed ^ 0xA5C391);

  // 1) PR #20 Dynamic `1–8` Intimacy Rank Keypad PIN (4 unique digits `'1'..'8'`, with legacy `'0468'` only when `?legacy_pin=1`)
  let pin = '';
  const rawPin = devParam('pin') || lsObj.doorPin || lsObj.door_pin || lsObj.pin || lsObj.keypadCode || '';
  if (/^[0-9]{4}$/.test(String(rawPin).trim())) {
    pin = String(rawPin).trim();
  } else if (params.get('legacy_pin') === '1') {
    const digits = ['0', '4', '6', '8'];
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = digits[i]; digits[i] = digits[j]; digits[j] = tmp;
    }
    pin = digits.join('');
  } else {
    const pool19 = ['1', '2', '3', '4', '5', '6', '7', '8'];
    for (let i = pool19.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool19[i]; pool19[i] = pool19[j]; pool19[j] = tmp;
    }
    pin = pool19.slice(0, 4).join('');
  }

  const rawRanks = lsObj.doorPinRanks || lsObj.door_pin_ranks || null;
  const doorPinRanks = normalizeDoorPinRanks(rawRanks, pin);

  // 2) Target `0F:RR` Room (`0303`..`0614`, excluding `0314`; supports `lsObj.trueRoom.code` object or string)
  const lsRoomVal = (lsObj.trueRoom && typeof lsObj.trueRoom === 'object')
    ? (lsObj.trueRoom.code || lsObj.trueRoom.label || '')
    : (lsObj.trueRoom || '');
  let requestedRoom = devParam('room') || lsObj.room || lsRoomVal || '';
  requestedRoom = String(requestedRoom).trim().replace(':', '');
  if (/^\d{3}$/.test(requestedRoom)) requestedRoom = '0' + requestedRoom;
  if (!/^0[3-6](0[3-9]|1[0-4])$/.test(requestedRoom) || requestedRoom === '0314') {
    requestedRoom = (seed === defaultSeed && !devParam('seed')) ? '0411' : '';
  }

  // 3) Exited Regulars (`0–4` names for Blind-Counting Scream Queue)
  let exited = null;
  if (params.has('exited')) {
    const exStr = params.get('exited').trim();
    if (!exStr || exStr === 'none' || exStr === '[]') {
      exited = [];
    } else {
      exited = exStr.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    }
  } else if (Array.isArray(lsObj.exitedActors)) {
    exited = lsObj.exitedActors.map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
  } else if (Array.isArray(lsObj.exited_actors)) {
    exited = lsObj.exited_actors.map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
  } else if (Array.isArray(lsObj.exited)) {
    exited = lsObj.exited.map((s) => String(s).trim()).filter(Boolean).slice(0, 4);
  } else {
    exited = ['27', '小满'];
  }

  // Shuffle harvest order & assign randomized 60–110s intervals
  const shuffledQueue = exited.slice();
  for (let i = sid ? 0 : shuffledQueue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffledQueue[i]; shuffledQueue[i] = shuffledQueue[j]; shuffledQueue[j] = tmp;
  }
  const intervals = shuffledQueue.map(() => Number((60.0 + rng() * 50.0).toFixed(2)));

  // 4) PR #20 Monotonic Objective Session Taints (immune to F5 reloads; only `?fresh=1` resets!)
  const isFreshReset = params.get('fresh') === '1';
  const lsTaints = (lsObj.taints && typeof lsObj.taints === 'object') ? lsObj.taints : {};
  const qboxTaintedInStorage = !isFreshReset && (
    lsObj.qbox_solution_not_asked === false ||
    lsObj.qboxSolutionNotAsked === false ||
    lsTaints.qboxSolutionNotAsked === false ||
    sessTaints.qboxSolutionNotAsked === false
  );
  const qboxSolutionNotAsked = params.get('qbox_asked') === '1' ? false : !qboxTaintedInStorage;

  const sameSavedSeed = (lsObj.seed != null && (Number(lsObj.seed) >>> 0) === seed);
  const inheritTaint = !isFreshReset && (sameSavedSeed || Object.keys(sessTaints).length > 0);

  const savedNonTrue = Math.max(
    Number(lsObj.non_true_rooms_entered || 0) || 0,
    Number(lsTaints.nonTrueRoomsEntered || 0) || 0,
    Number(sessTaints.nonTrueRoomsEntered || 0) || 0
  );
  const initialNonTrueRoomsEntered = params.has('taint')
    ? (Number(params.get('taint')) || 0)
    : (inheritTaint ? savedNonTrue : 0);

  const initialKeypadAttempts = inheritTaint ? (Number(lsObj.door_attempts || 0) || 0) : 0;
  const initialDoor1fTainted = inheritTaint
    ? Boolean(lsObj.door_1f_tainted || lsTaints.door1fFirstTry === false || sessTaints.door1fFirstTry === false)
    : false;
  const initialDoor1fFirstTry = inheritTaint && !initialDoor1fTainted
    ? Boolean(lsObj.door_1f_first_try)
    : false;
  const initialSaw1fNotice = inheritTaint
    ? Boolean(lsObj.saw_1f_inner_notice || lsTaints.saw1fInnerNotice || sessTaints.saw1fInnerNotice)
    : false;

  if (sid) {
    syncTongzilouBackend(sid, 'session-state', {
      seed,
      door_pin: pin,
      door_pin_ranks: {
        host0: doorPinRanks.host0,
        juzi412: doorPinRanks.juzi412,
        ayou655: doorPinRanks.ayou655,
        xiaolin868: doorPinRanks.xiaolin868
      },
      true_room: requestedRoom || '0411',
      exited_actors: exited.slice(),
      qbox_solution_not_asked: qboxSolutionNotAsked,
      door_1f_first_try: !initialDoor1fTainted,
      non_true_rooms_entered: initialNonTrueRoomsEntered,
      saw_1f_inner_notice: initialSaw1fNotice,
      reset_taints: isFreshReset
    });
  }

  return {
    sid,
    seed,
    pin,
    doorPinRanks,
    requestedRoom,
    initialExited: exited.slice(),
    screamQueue: shuffledQueue,
    screamIntervals: intervals,
    cheeseDead: Boolean(lsObj.cheeseDead || lsObj.cheeseAlive === false),
    qboxSolutionNotAsked,
    initialNonTrueRoomsEntered,
    initialKeypadAttempts,
    initialDoor1fTainted,
    initialDoor1fFirstTry,
    initialSaw1fNotice,
    rawStorage: lsObj
  };
}

export function persistAct5SessionTaint(runConfig, state) {
  const normRanks = normalizeDoorPinRanks(runConfig ? runConfig.doorPinRanks : null, state.keypadCode);
  if (runConfig) runConfig.doorPinRanks = normRanks;
  const door1fClean = !state.door1fTainted;
  const mergedTaints = {
    qboxSolutionNotAsked: Boolean(state.qboxSolutionNotAsked),
    door1fFirstTry: door1fClean,
    nonTrueRoomsEntered: Number(state.nonTrueRoomsEntered || 0),
    saw1fInnerNotice: Boolean(state.saw1fInnerNotice)
  };
  const nextState = Object.assign({}, (runConfig && runConfig.rawStorage) || {}, {
    sid: runConfig ? runConfig.sid : '',
    seed: state.seed,
    pin: state.keypadCode,
    doorPin: state.keypadCode,
    doorPinRanks: normRanks,
    door_pin_ranks: normRanks,
    qbox_solution_not_asked: Boolean(state.qboxSolutionNotAsked),
    exitedActors: runConfig ? runConfig.initialExited : [],
    exited_actors: runConfig ? runConfig.initialExited : [],
    door_attempts: Number(state.keypadAttempts || 0),
    door_1f_tainted: Boolean(state.door1fTainted),
    door_1f_first_try: Boolean(state.door1fFirstTry),
    saw_1f_inner_notice: Boolean(state.saw1fInnerNotice),
    non_true_rooms_entered: Number(state.nonTrueRoomsEntered || 0),
    reverse_sense_active: Boolean(state.reverseSenseActive),
    taints: mergedTaints
  });
  if (runConfig) runConfig.rawStorage = nextState;
  try {
    localStorage.setItem('momo_run_state', JSON.stringify(nextState));
  } catch (_) {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('momo_session_taints', JSON.stringify(mergedTaints));
    }
  } catch (_) {}
  if (runConfig && runConfig.sid) {
    syncTongzilouBackend(runConfig.sid, 'session-state', {
      seed: state.seed,
      door_pin: state.keypadCode,
      true_room: (state.trueTargetRoom && state.trueTargetRoom.code) || (runConfig && runConfig.requestedRoom) || '0411',
      exited_actors: runConfig.initialExited || [],
      qbox_solution_not_asked: Boolean(state.qboxSolutionNotAsked),
      door_1f_first_try: door1fClean,
      non_true_rooms_entered: Number(state.nonTrueRoomsEntered || 0),
      saw_1f_inner_notice: Boolean(state.saw1fInnerNotice)
    });
  }
  return nextState;
}

export function persistAct5EndingC(runConfig, screamRuntime, trueRoomCode) {
  const surviving = screamRuntime.queue.slice();
  const harvested = screamRuntime.harvested.slice();
  const normRanks = normalizeDoorPinRanks(runConfig ? runConfig.doorPinRanks : null, runConfig ? runConfig.pin : '');
  const nextState = Object.assign({}, runConfig.rawStorage || {}, {
    sid: runConfig.sid || '',
    seed: runConfig.seed,
    pin: runConfig.pin,
    doorPin: runConfig.pin,
    doorPinRanks: normRanks,
    door_pin_ranks: normRanks,
    room: trueRoomCode,
    exitedActors: runConfig.initialExited,
    exited_actors: runConfig.initialExited,
    surviving_actors: surviving,
    harvested_actors: harvested,
    ending: 'C',
    ending_title: '意义的荒原',
    stream_status: '直播已结束',
    dead_accounts_offline: ['在吗', '橘子汽水', '阿柚', '小林'],
    completed_at: '2026-12-13'
  });
  try {
    localStorage.setItem('momo_run_state', JSON.stringify(nextState));
  } catch (_) {}
  return nextState;
}

// ============================================================================
// 4. HIGH-CRAFT PAINT-WORN `0 / 4 / 6 / 8` KEYPAD CANVAS GENERATOR
// ============================================================================
export function makeWorn1990sKeypadCanvas(pinDigitsStr) {
  const wornSet = new Set(String(pinDigitsStr || '0468').split(''));
  const c = document.createElement('canvas');
  c.width = 512; c.height = 680;
  const ctx = c.getContext('2d');

  // Dark weathered postal/industrial iron keypad housing
  const bg = ctx.createLinearGradient(0, 0, 512, 680);
  bg.addColorStop(0.0, '#2a2e2c');
  bg.addColorStop(0.5, '#1d2120');
  bg.addColorStop(1.0, '#141716');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 680);

  // Rust streaks & chipped paint around housing edges
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = (i % 3 === 0) ? 'rgba(98, 46, 24, 0.22)' : 'rgba(12, 14, 14, 0.26)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 680, 1.5 + Math.random() * 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(130, 140, 134, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 644);

  // 4 rusted corner mounting screws
  [[42, 42], [470, 42], [42, 638], [470, 638]].forEach(([sx, sy]) => {
    ctx.fillStyle = '#4a3122';
    ctx.beginPath(); ctx.arc(sx, sy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#686e6c';
    ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#181a19';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sx - 6, sy - 4); ctx.lineTo(sx + 6, sy + 4); ctx.stroke();
  });

  // Stamped 1990s factory nameplate
  ctx.fillStyle = 'rgba(196, 202, 194, 0.58)';
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('单元防盗电控锁 · 94型', 256, 112);

  // Recessed dim green 4-digit LED window (`left:27%..73%, top:24.5%..35%`)
  ctx.fillStyle = '#09110d';
  ctx.fillRect(130, 162, 252, 76);
  ctx.strokeStyle = '#3b423f';
  ctx.lineWidth = 4;
  ctx.strokeRect(130, 162, 252, 76);

  // 3x4 Physical Metal Button Matrix (`left:26%..74%, top:43.5%..82%`)
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  const gx0 = 133, gy0 = 296, gw = 246, gh = 262;
  const cellW = gw / 3, cellH = gh / 4;

  labels.forEach((lbl, idx) => {
    const col = idx % 3, row = Math.floor(idx / 3);
    const bx = gx0 + col * cellW + 6;
    const by = gy0 + row * cellH + 5;
    const bw = cellW - 12;
    const bh = cellH - 10;
    const isWorn = wornSet.has(lbl);

    // Base dark painted keycap
    ctx.fillStyle = '#252a28';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#101312';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, bw, bh);

    if (isWorn) {
      // Realistic chipped paint exposing rubbed bare steel ring & bright specular center!
      const cx = bx + bw * 0.52, cy = by + bh * 0.50;
      const rg = ctx.createRadialGradient(cx, cy, 3, cx, cy, bw * 0.44);
      rg.addColorStop(0.0, 'rgba(226, 232, 230, 0.78)');
      rg.addColorStop(0.48, 'rgba(164, 172, 170, 0.52)');
      rg.addColorStop(0.82, 'rgba(72, 64, 54, 0.25)');
      rg.addColorStop(1.0, 'rgba(37, 42, 40, 0.0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bw * 0.40, bh * 0.37, -0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Dusty untouched matte grime on unused keys
      ctx.fillStyle = 'rgba(18, 20, 19, 0.44)';
      ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    }

    ctx.fillStyle = isWorn ? 'rgba(28, 32, 32, 0.88)' : 'rgba(196, 204, 198, 0.66)';
    ctx.font = 'bold 26px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, bx + bw / 2, by + bh / 2 + 1);
  });

  return c;
}

// ============================================================================
// 5. 1F EXTERIOR UNIT PORCH (`铁门外侧半封闭单元门廊`) +
//    38-SLOT 6-STATE OLD SHEET-METAL MAILBOXES + BRASS KEY & DUAL UNLOCK
// ============================================================================
const NON_1TO1_STENCIL_LABELS = [
  { stencil: '01',     tape: '',          crossed: '' },
  { stencil: '02/03',  tape: '王(已搬)',   crossed: '王建国' },
  { stencil: '04',     tape: '',          crossed: '' },
  { stencil: '105_',   tape: '勿塞广告',   crossed: '' },
  { stencil: '一楼西', tape: '',          crossed: '' },
  { stencil: '收发',   tape: '',          crossed: '' },
  { stencil: '2_',     tape: '二楼合用',   crossed: '' },
  { stencil: '203',    tape: '',          crossed: '刘' },
  { stencil: '206/08', tape: '',          crossed: '' },
  { stencil: '二楼东', tape: '欠费',       crossed: '' },
  { stencil: '211',    tape: '',          crossed: '' },
  { stencil: '214-16', tape: '',          crossed: '' },
  { stencil: '三楼西', tape: '',          crossed: '' },
  { stencil: '304/305',tape: '橘',        crossed: '陈阿柚' },
  { stencil: '308',    tape: '空置',       crossed: '张伟' },
  { stencil: '311_',   tape: '',          crossed: '' },
  { stencil: '314',    tape: '勿动',       crossed: '林' },
  { stencil: '三楼东', tape: '',          crossed: '' },
  { stencil: '04_',    tape: '四楼西',     crossed: '' },
  { stencil: '403/04', tape: '',          crossed: '' },
  { stencil: '407',    tape: '',          crossed: '周' },
  { stencil: '409-12', tape: '合用箱',     crossed: '' },
  { stencil: '414',    tape: '',          crossed: '' },
  { stencil: '四楼公用',tape: '',         crossed: '' },
  { stencil: '501/02', tape: '',          crossed: '' },
  { stencil: '505_',   tape: '李记',       crossed: '李' },
  { stencil: '五楼中', tape: '',          crossed: '' },
  { stencil: '508/509',tape: '',          crossed: '' },
  { stencil: '512',    tape: '转交门卫',   crossed: '' },
  { stencil: '515/16', tape: '',          crossed: '' },
  { stencil: '601-03', tape: '',          crossed: '' },
  { stencil: '六楼西', tape: '',          crossed: '' },
  { stencil: '606_',   tape: '',          crossed: '林海' },
  { stencil: '609/10', tape: '停用',       crossed: '' },
  { stencil: '612-14', tape: '',          crossed: '' },
  { stencil: '六楼东', tape: '漏雨勿投',   crossed: '' },
  { stencil: '公共报刊 · 一至三楼', tape: '旧报招领', crossed: '' },
  { stencil: '公共报刊 · 四至六楼', tape: '水电催缴投递处', crossed: '' }
];

function makeMailboxDecalTexture(THREE, pbr, info, stateKind, slotIdx, onRust) {
  const c = document.createElement('canvas');
  const wide = info.stencil.includes('·');
  c.width = wide ? 1536 : 512; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);

  // Transparent weathered decal layer (sits cleanly over the real green_metal_rust / rusty_painted_metal PBR flap!)

  // Dark grime under mail louver slot
  ctx.fillStyle = 'rgba(12, 16, 13, 0.65)';
  ctx.fillRect(36, 22, 184, 12);
  ctx.fillStyle = 'rgba(180, 192, 176, 0.16)';
  ctx.fillRect(36, 19, 184, 3);

  // Rust drip streaks from louver corners & bottom flange
  if (stateKind === 'rusted_swollen_multi_yank' || stateKind === 'welded_rusted_shut') {
    const rg = ctx.createLinearGradient(0, 88, 0, 160);
    rg.addColorStop(0, 'rgba(84, 32, 14, 0.0)');
    rg.addColorStop(0.55, 'rgba(92, 36, 16, 0.58)');
    rg.addColorStop(1.0, 'rgba(58, 20, 9, 0.88)');
    ctx.fillStyle = rg;
    ctx.fillRect(8, 86, c.width / 2 - 16, 74);
  }

  // Faded 1990s red spray-stencil unit label (non-1:1 shared unit numbering!)
  if (info.stencil) {
    ctx.save();
    ctx.translate(44, 80);
    ctx.rotate(((slotIdx % 5) - 2) * 0.014);
    ctx.fillStyle = onRust ? 'rgba(222, 210, 180, 0.80)' : 'rgba(164, 36, 28, 0.84)';   // 锈成红的门上喷的是白漆
    ctx.font = 'bold 40px "Noto Serif CJK SC", monospace';
    ctx.fillText(info.stencil, 0, 0);
    ctx.restore();
  }

  // Torn white medical-tape handwritten strip
  if (info.tape) {
    ctx.save();
    ctx.translate(124, 96);
    ctx.rotate((((slotIdx * 3) % 7) - 3) * 0.025);
    ctx.fillStyle = 'rgba(216, 210, 192, 0.84)';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(106, 0);
    ctx.lineTo(102, 28);
    ctx.lineTo(3, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e2432';
    ctx.font = '17px "Noto Serif CJK SC", serif';
    ctx.fillText(info.tape, 8, 21);
    ctx.restore();
  }

  // Blacked-out ballpoint pen tenant name scratch!
  if (info.crossed) {
    ctx.save();
    ctx.translate(42, 124);
    ctx.fillStyle = 'rgba(205, 198, 178, 0.72)';
    ctx.font = '16px "Noto Serif CJK SC", serif';
    ctx.fillText(info.crossed, 4, 0);
    ctx.strokeStyle = 'rgba(14, 20, 46, 0.94)';
    ctx.lineWidth = 2.6;
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.moveTo(0, -10 + s * 3);
      ctx.lineTo(68, -2 - s * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = pbr.maxAniso;
  return tex;
}

function makeZeroYuanPenFlyerTexture(THREE, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1020;   // 凑近了要读得清
  const ctx = c.getContext('2d');
  ctx.scale(3, 3);
  ctx.fillStyle = '#c8bf9e';
  ctx.fillRect(0, 0, 256, 340);
  // Mold spots
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 256, y = Math.random() * 340, r = 3 + Math.random() * 17;
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r), rgb = i % 2 ? '74,58,38' : '42,52,38';
    spot.addColorStop(0, `rgba(${rgb},.24)`); spot.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = spot;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.fillStyle = '#98221c';
  ctx.font = 'bold 27px "Noto Sans CJK SC", sans-serif';
  ctx.fillText('急修开锁 · 换锁芯', 16, 52);
  ctx.fillStyle = '#1d222c';
  ctx.font = 'bold 22px "Noto Sans CJK SC", sans-serif';
  ctx.fillText('特价 0.00元 圆珠笔', 16, 108);
  ctx.font = '18px "Noto Serif CJK SC", serif';
  ctx.fillText('凭此单到校门文具店', 18, 148);
  ctx.fillText('免费领英雄0.5mm一支', 18, 178);
  ctx.fillText('（深夜自习常备 · 勿丢）', 18, 214);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

function makeIntegralCalculusScrapTexture(THREE, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 576;
  const ctx = c.getContext('2d');
  ctx.scale(3, 3);
  ctx.fillStyle = '#cbbd8e';
  ctx.fillRect(0, 0, 256, 192);
  // Damp rust ring where the brass key sat
  const rg = ctx.createRadialGradient(134, 98, 8, 134, 98, 66);
  rg.addColorStop(0, 'rgba(92, 58, 24, 0.46)');
  rg.addColorStop(1, 'rgba(92, 58, 24, 0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = 'rgba(72, 102, 126, 0.35)';
  for (let y = 28; y < 180; y += 28) {
    ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(246, y); ctx.stroke();
  }
  ctx.fillStyle = '#1b2442';
  ctx.font = 'italic 22px serif';
  ctx.fillText('17.  ... ∫₀¹ x²·ln(1+x) dx', 16, 54);
  ctx.font = '15px monospace';
  ctx.fillText('= [ x³/3 ln(1+x) ]₀¹ - ...', 18, 92);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

export function buildUnitPorchAnd38Mailboxes(THREE, opts) {
  const {
    pbr,
    foyerGroup,
    ironDoor,
    interactables,
    audio,
    seed,
    pin,
    onUnlock1FDoor,
    onPickupBrassKey,
    triggerFpvAction,
    say
  } = opts;

  const rng = mulberry32((seed ^ 0x38B09D) >>> 0);
  const porchGroup = new THREE.Group();
  porchGroup.name = 'unitPorch1F';
  foyerGroup.add(porchGroup);

  const H = 2.74;

  // --- 1. SEMI-ENCLOSED 1F EXTERIOR UNIT PORCH ARCHITECTURE (z = 6.60 .. 10.60) ---
  const porchTerrazzoDiff  = pbr.cloneRepeat(pbr.terrazzoDiff, 3.2, 3.2);
  const porchTerrazzoNor   = pbr.cloneRepeat(pbr.terrazzoNor, 3.2, 3.2);
  const porchTerrazzoRough = pbr.cloneRepeat(pbr.terrazzoRough, 3.2, 3.2);

  const porchFloorMat = new THREE.MeshStandardMaterial({
    map: porchTerrazzoDiff,
    normalMap: porchTerrazzoNor,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: porchTerrazzoRough,
    roughness: 0.42,
    metalness: 0.12
  });
  const porchFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.68, 4.20), porchFloorMat);
  porchFloor.rotation.x = -Math.PI / 2;
  porchFloor.position.set(0, 0.003, 8.68);
  porchFloor.receiveShadow = true;
  porchGroup.add(porchFloor);

  // Wet rainwater specular puddle blown in from the rainy courtyard
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0a1014,
    roughness: 0.05,
    metalness: 0.68,
    transparent: true,
    opacity: 0.66
  });
  const porchPuddle = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), puddleMat);
  porchPuddle.rotation.x = -Math.PI / 2;
  porchPuddle.scale.set(1.32, 0.82, 1);
  porchPuddle.position.set(0.15, 0.006, 9.25);
  porchGroup.add(porchPuddle);

  const porchWallDiff  = pbr.cloneRepeat(pbr.dadoDiff, 2.4, 1, true);
  const porchWallRough = pbr.cloneRepeat(pbr.dadoRough, 2.4, 1, true);
  const porchPlasterNor = pbr.cloneRepeat(pbr.plasterDmgNor, 2.4, 1.4);

  const porchWallMat = new THREE.MeshStandardMaterial({
    map: porchWallDiff,
    normalMap: porchPlasterNor,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: porchWallRough,
    roughness: 0.88,
    metalness: 0.04
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: pbr.concreteDiff,
    normalMap: pbr.concreteNor,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: pbr.concreteRough,
    roughness: 0.90,
    metalness: 0.04
  });

  // Covered concrete porch ceiling + West mailbox wall + East shelter wall + South rain archway pillars
  const porchCeil = new THREE.Mesh(new THREE.PlaneGeometry(4.68, 4.20), concreteMat);
  porchCeil.rotation.x = Math.PI / 2;
  porchCeil.position.set(0, H, 8.68);
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, 4.15), porchWallMat);
  westWall.position.set(-2.44, H / 2, 8.66);
  const eastWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, H, 4.15), porchWallMat);
  eastWall.position.set(2.34, H / 2, 8.66);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.52, 0.28), concreteMat);
  archTop.position.set(0, H - 0.24, 10.65);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.68, H, 0.28), concreteMat);
  pillarL.position.set(-1.98, H / 2, 10.65);
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.68, H, 0.28), concreteMat);
  pillarR.position.set(1.98, H / 2, 10.65);
  porchGroup.add(porchCeil, westWall, eastWall, archTop, pillarL, pillarR);

  // Rusted iron vertical rainwater drainpipe in NE porch corner
  const rustPipeMat = new THREE.MeshStandardMaterial({
    map: pbr.rust04Diff,
    normalMap: pbr.rust04Nor,
    roughnessMap: pbr.rust04Rough,
    metalnessMap: pbr.rust04Metal,
    roughness: 0.82,
    metalness: 0.76
  });
  const drainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, H, 14), rustPipeMat);
  drainPipe.position.set(2.12, H / 2, 6.84);
  porchGroup.add(drainPipe);

  // 院子里漏进来的一点夜光。门廊顶上那盏是声控灯，在 tongzilou.html 里和楼道的灯一起登记
  const porchRainMoonLight = new THREE.PointLight(0x5c82a6, 2.4, 7.5, 1.55);
  porchRainMoonLight.position.set(0.0, 2.25, 10.55);
  porchGroup.add(porchRainMoonLight);

  // --- 2. 1F SECURITY DOOR BRASS KEYHOLE CYLINDER + 3D WORN `0/4/6/8` KEYPAD ---
  // Mounted directly on the 1F Security Door leaf (`ironDoor1FPivot`) & doorframe (`z = 6.60..6.70`)
  const brassLockMat = new THREE.MeshStandardMaterial({
    map: pbr.rustFineDiff,
    normalMap: pbr.rustFineNor,
    roughnessMap: pbr.rustFineRough,
    color: 0xc8a45c,
    roughness: 0.36,
    metalness: 0.86
  });
  const lockEscutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.016, 20), brassLockMat);
  lockEscutcheon.rotation.x = Math.PI / 2;
  lockEscutcheon.position.set(1.22, 1.06, 0.05);
  const lockSlit = new THREE.Mesh(
    new THREE.BoxGeometry(0.005, 0.022, 0.018),
    new THREE.MeshBasicMaterial({ color: 0x070606 })
  );
  lockSlit.position.set(1.22, 1.06, 0.052);
  const doorHandleBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.045), rustPipeMat);
  doorHandleBar.position.set(1.22, 1.22, 0.065);
  // 锁和把手跟着门扇转
  const doorLock = new THREE.Group();
  doorLock.name = 'doorLock';
  doorLock.add(lockEscutcheon, lockSlit, doorHandleBar);
  ironDoor.add(doorLock);

  // Register 1F security door lock cylinder interactable (dual unlock: brass key OR keypad!)
  const securityDoorLockInteractable = {
    type: 'security_door_lock',
    x: 0,
    y: 1.08,
    z: 6.63,
    floor: 1,
    hint: '[E] 防盗铁门锁孔'
  };
  interactables.push(securityDoorLockInteractable);

  // 3D Worn Paint-Chipped Doorframe Keypad (`0`, `4`, `6`, `8` bare metal rub shine!)
  const keypadCanvas = makeWorn1990sKeypadCanvas(pin);
  const keypadTex = new THREE.CanvasTexture(keypadCanvas);
  if ('colorSpace' in keypadTex && THREE.SRGBColorSpace) keypadTex.colorSpace = THREE.SRGBColorSpace;
  keypadTex.anisotropy = pbr.maxAniso;

  const keypad3DMat = new THREE.MeshStandardMaterial({
    map: keypadTex,
    normalMap: pbr.rustFineNor,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.42,
    metalness: 0.62
  });
  const keypad3DBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.048), keypad3DMat);
  keypad3DBox.position.set(0.98, 1.36, 6.70);
  keypad3DBox.userData.interactType = 'keypad_1f';
  porchGroup.add(keypad3DBox);

  // Inner 1F Foyer Property Management PIN Notice (`【门禁换码通知】` — strictly inside foyer at z=6.54 facing -Z, invisible from exterior porch!)
  {
    const nc = document.createElement('canvas');
    nc.width = 512; nc.height = 360;
    const nctx = nc.getContext('2d');
    nctx.fillStyle = '#dfd9c8';
    nctx.fillRect(0, 0, 512, 360);
    for (let i = 0; i < 600; i++) {
      nctx.fillStyle = i % 2 === 0 ? 'rgba(65,55,40,0.06)' : 'rgba(255,252,242,0.08)';
      nctx.fillRect(Math.random() * 512, Math.random() * 360, 3, 2);
    }
    nctx.strokeStyle = 'rgba(40,36,30,0.45)';
    nctx.lineWidth = 4;
    nctx.strokeRect(16, 16, 480, 328);
    nctx.fillStyle = '#1b1e22';
    nctx.font = 'bold 34px "Noto Serif CJK SC", serif';
    nctx.textAlign = 'center';
    nctx.fillText('【门禁换码通知】', 256, 78);
    nctx.font = '24px "Noto Serif CJK SC", serif';
    nctx.fillText('本月单元门密码已更新为：', 256, 142);
    nctx.fillStyle = '#202630';
    nctx.font = 'bold 56px monospace';
    nctx.fillText(String(pin || '0468').split('').join(' '), 256, 212);
    nctx.fillStyle = '#26292e';
    nctx.font = '22px "Noto Serif CJK SC", serif';
    nctx.fillText('请勿告知外来人员。', 256, 272);
    nctx.fillStyle = 'rgba(168, 34, 28, 0.62)';
    nctx.beginPath(); nctx.arc(410, 278, 38, 0, Math.PI * 2); nctx.stroke();
    nctx.font = 'bold 16px "Noto Serif CJK SC", serif';
    nctx.fillText('物业管理处', 410, 283);

    const noticeTex = new THREE.CanvasTexture(nc);
    if ('colorSpace' in noticeTex && THREE.SRGBColorSpace) noticeTex.colorSpace = THREE.SRGBColorSpace;
    noticeTex.anisotropy = pbr.maxAniso;
    const noticeMat = new THREE.MeshStandardMaterial({ map: noticeTex, roughness: 0.88, metalness: 0.01 });
    const innerFoyerNotice = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.30), noticeMat);
    innerFoyerNotice.position.set(-1.34, 1.54, 6.535);
    innerFoyerNotice.rotation.y = Math.PI; // Faces -Z (strictly inward toward foyer, invisible from porch!)
    innerFoyerNotice.name = 'foyer_1f_pin_notice';
    porchGroup.add(innerFoyerNotice);
  }

  // Also replace `#kp-ref-img` in the close-up modal with our authentic paint-chipped `0/4/6/8` keypad artwork!
  try {
    const kpImg = document.getElementById('kp-ref-img');
    if (kpImg) kpImg.src = keypadCanvas.toDataURL('image/jpeg', 0.92);
  } catch (_) {}

  // --- 3. 38-SLOT 6-DIMENSIONAL OLD SHEET-METAL MAILBOXES (`2 banks × (3×6) + 2 wide = 38`) ---
  const greenMailboxMat = new THREE.MeshStandardMaterial({
    map: pbr.greenMetalDiff,
    normalMap: pbr.greenMetalNor,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: pbr.greenMetalRough,
    roughness: 0.64,
    metalness: 0.56
  });
  const rustedMailboxMat = new THREE.MeshStandardMaterial({
    map: pbr.rustyPaintDiff,
    normalMap: pbr.rustyPaintNor,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.rustyPaintRough,
    roughness: 0.76,
    metalness: 0.58
  });
  const darkCavityMat = new THREE.MeshStandardMaterial({
    map: pbr.rust04Diff,
    normalMap: pbr.rust04Nor,
    roughnessMap: pbr.rust04Rough,
    color: 0x26221e,
    roughness: 0.92,
    metalness: 0.48,
    side: THREE.DoubleSide
  });

  // Deterministic assignment of exact 38 states:
  // A: open_broken (6), B: welded_rusted_shut (8), C: smooth_ajar (7),
  // D: rusted_swollen_multi_yank (8), E: bent_false_hope_jam (4), F: locked_cylinder_jiggle (5)
  const stateBag = [
    ...Array(6).fill('open_broken'),
    ...Array(8).fill('welded_rusted_shut'),
    ...Array(7).fill('smooth_ajar'),
    ...Array(8).fill('rusted_swollen_multi_yank'),
    ...Array(4).fill('bent_false_hope_jam'),
    ...Array(5).fill('locked_cylinder_jiggle')
  ];
  for (let i = stateBag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = stateBag[i]; stateBag[i] = stateBag[j]; stateBag[j] = tmp;
  }

  // Layout coordinates for all 38 compartments on West Porch Wall (`x = -2.18`, facing `+X`)
  // Bank 0: z center 7.64 (3 cols × 6 rows + 1 wide bottom box #36)
  // Bank 1: z center 9.04 (3 cols × 6 rows + 1 wide bottom box #37)
  const slotDefs = [];
  const colW = 0.39, rowH = 0.195, cavDepth = 0.20;
  const bankCentersZ = [7.62, 9.04];

  for (let bank = 0; bank < 2; bank++) {
    const bz = bankCentersZ[bank];
    // Open-fronted 1990s sheet-metal gang-box cabinet carcass (hollow cavities x = -2.305 .. -2.105!)
    const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.49, 1.23), greenMailboxMat);
    cabBack.position.set(-2.312, 1.19, bz);
    const cabTopHood = new THREE.Mesh(new THREE.BoxGeometry(cavDepth + 0.045, 0.028, 1.24), greenMailboxMat);
    cabTopHood.position.set(-2.20, 1.925, bz);
    const cabBotSill = new THREE.Mesh(new THREE.BoxGeometry(cavDepth + 0.035, 0.026, 1.24), greenMailboxMat);
    cabBotSill.position.set(-2.205, 0.455, bz);
    const cabSideL = new THREE.Mesh(new THREE.BoxGeometry(cavDepth + 0.025, 1.49, 0.024), greenMailboxMat);
    cabSideL.position.set(-2.21, 1.19, bz - 0.605);
    const cabSideR = new THREE.Mesh(new THREE.BoxGeometry(cavDepth + 0.025, 1.49, 0.024), greenMailboxMat);
    cabSideR.position.set(-2.21, 1.19, bz + 0.605);
    const cabMidBar = new THREE.Mesh(new THREE.BoxGeometry(cavDepth + 0.022, 0.034, 1.21), greenMailboxMat);
    cabMidBar.position.set(-2.208, 0.712, bz);
    porchGroup.add(cabBack, cabTopHood, cabBotSill, cabSideL, cabSideR, cabMidBar);

    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = bank * 18 + r * 3 + c;
        const cy = 1.81 - r * rowH;
        const cz = bz - colW + c * colW;
        const isDeadCenterEyeLevel = (c === 1 && (r === 1 || r === 2));
        slotDefs.push({
          index: idx,
          bank, row: r, col: c,
          isWide: false,
          w: colW - 0.022,
          h: rowH - 0.018,
          y: cy,
          z: cz,
          isDeadCenterEyeLevel,
          state: stateBag[idx]
        });
      }
    }
  }
  // 2 Wide Bottom Public Newspaper / Parcel Compartments (#36 and #37)
  for (let bank = 0; bank < 2; bank++) {
    const idx = 36 + bank;
    slotDefs.push({
      index: idx,
      bank, row: 6, col: 1,
      isWide: true,
      w: colW * 3 - 0.026,
      h: 0.215,
      y: 0.58,
      z: bankCentersZ[bank],
      isDeadCenterEyeLevel: false,
      state: stateBag[idx]
    });
  }

  // Seed Single Brass Key: 70% into a State D (`rusted_swollen_multi_yank`) slot,
  // 30% into an off-center State C (`smooth_ajar`) slot — NEVER dead-center eye-level!
  const keyPreferD = rng() < 0.70;
  const dCandidates = slotDefs.filter((s) => s.state === 'rusted_swollen_multi_yank' && !s.isDeadCenterEyeLevel);
  const cCandidates = slotDefs.filter((s) => s.state === 'smooth_ajar' && !s.isDeadCenterEyeLevel);
  const keyPool = keyPreferD
    ? (dCandidates.length ? dCandidates : cCandidates)
    : (cCandidates.length ? cCandidates : dCandidates);
  const keySlotDef = keyPool[Math.floor(rng() * keyPool.length)] || slotDefs[0];
  const keySlotIndex = keySlotDef.index;

  const flyerTex = makeZeroYuanPenFlyerTexture(THREE, pbr.maxAniso);
  const flyerMat = new THREE.MeshStandardMaterial({
    map: flyerTex, roughness: 0.86, side: THREE.DoubleSide
  });
  const integralTex = makeIntegralCalculusScrapTexture(THREE, pbr.maxAniso);
  const integralMat = new THREE.MeshStandardMaterial({
    map: integralTex, roughness: 0.88, side: THREE.DoubleSide
  });
  const wetHairMat = new THREE.MeshStandardMaterial({
    color: 0x07080a, roughness: 0.22, metalness: 0.08
  });
  const milkBagMat = new THREE.MeshStandardMaterial({
    color: 0xb8bec0, roughness: 0.55, metalness: 0.04
  });

  const mailboxSlots = [];
  const raycastMeshes = [];
  let openBrokenCount = 0;

  slotDefs.forEach((sd) => {
    const wallFaceX = -2.105;
    const slotRoot = new THREE.Group();
    slotRoot.position.set(wallFaceX, sd.y, sd.z);
    porchGroup.add(slotRoot);

    // 1) Recessed 3D Sheet-Metal Interior Cavity (floor, ceiling, back, 2 side dividers)
    const cavFloor = new THREE.Mesh(new THREE.BoxGeometry(cavDepth, 0.008, sd.w), darkCavityMat);
    cavFloor.position.set(-cavDepth / 2, -sd.h / 2 + 0.004, 0);
    const cavCeil = new THREE.Mesh(new THREE.BoxGeometry(cavDepth, 0.008, sd.w), darkCavityMat);
    cavCeil.position.set(-cavDepth / 2, +sd.h / 2 - 0.004, 0);
    const cavBack = new THREE.Mesh(new THREE.PlaneGeometry(sd.w, sd.h), darkCavityMat);
    cavBack.rotation.y = Math.PI / 2;
    cavBack.position.set(-cavDepth + 0.006, 0, 0);
    const cavDivL = new THREE.Mesh(new THREE.PlaneGeometry(cavDepth, sd.h), darkCavityMat);
    cavDivL.position.set(-cavDepth / 2, 0, -sd.w / 2 + 0.003);
    const cavDivR = new THREE.Mesh(new THREE.PlaneGeometry(cavDepth, sd.h), darkCavityMat);
    cavDivR.rotation.y = Math.PI;
    cavDivR.position.set(-cavDepth / 2, 0, +sd.w / 2 - 0.003);
    slotRoot.add(cavFloor, cavCeil, cavBack, cavDivL, cavDivR);

    // 2) Individually Hinged 3D Sheet-Metal Door Flap (hinged on left Z edge `-sd.w/2`, swings outward into `+X`!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0.004, 0, -sd.w / 2 + 0.008);
    slotRoot.add(doorPivot);

    const isHeavyRust = (sd.state === 'rusted_swollen_multi_yank' || sd.state === 'welded_rusted_shut' || (sd.index % 3 === 0));
    const flapBaseMat = isHeavyRust ? rustedMailboxMat : greenMailboxMat;

    // State A (`open_broken`): half-missing broken flap on some, crooked bent hinge on others!
    const isHalfBrokenPanel = (sd.state === 'open_broken' && (openBrokenCount % 2 === 1));
    const flapH = isHalfBrokenPanel ? sd.h * 0.54 : sd.h - 0.008;
    const flapW = sd.w - 0.012;
    const flapMesh = new THREE.Mesh(new THREE.BoxGeometry(0.010, flapH, flapW), flapBaseMat);
    flapMesh.position.set(0, isHalfBrokenPanel ? (sd.h * 0.20) : 0, flapW / 2);
    flapMesh.castShadow = true;
    flapMesh.receiveShadow = true;
    doorPivot.add(flapMesh);

    // Per-slot non-1:1 stencil / medical tape / blacked-out name decal overlay
    const labelInfo = NON_1TO1_STENCIL_LABELS[sd.index % NON_1TO1_STENCIL_LABELS.length];
    const decalMat = new THREE.MeshStandardMaterial({
      map: makeMailboxDecalTexture(THREE, pbr, labelInfo, sd.state, sd.index, isHeavyRust),
      transparent: true,
      roughness: 0.78,
      metalness: 0.15,
      depthWrite: false
    });
    const decalPlane = new THREE.Mesh(new THREE.PlaneGeometry(flapW * 0.96, flapH * 0.94), decalMat);
    decalPlane.rotation.y = Math.PI / 2;
    decalPlane.position.set(0.0062, isHalfBrokenPanel ? (sd.h * 0.20) : 0, flapW / 2);
    doorPivot.add(decalPlane);

    // 3D Bent Sheet-Metal Finger-Pull Tab (`折弯拉片`) on right free edge
    const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.006), rustPipeMat);
    pullTab.position.set(0.013, -0.01, flapW - 0.018);
    const pullLip = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.036, 0.016), rustPipeMat);
    pullLip.position.set(0.023, -0.01, flapW - 0.013);
    doorPivot.add(pullTab, pullLip);

    // 3D Circular Lock Cylinder (`小圆锁芯`)
    const lockCylMat = (sd.state === 'locked_cylinder_jiggle') ? brassLockMat : rustPipeMat;
    const lockCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 14), lockCylMat);
    lockCyl.rotation.z = Math.PI / 2;
    lockCyl.position.set(0.006, 0.015, flapW - 0.034);
    doorPivot.add(lockCyl);

    // Invisible slightly padded raycast collider covering the whole compartment front so clicking never misses thin edges
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, sd.h, sd.w),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0.01, 0, 0);
    slotRoot.add(hitBox);

    // 3) State-Specific Physical Details & 3D Props Inside Cavities
    let initialAngle = 0, inside = '', page = null;   // 里面的东西；page 是能拿起来读的纸
    if (sd.state === 'open_broken') {
      // 40°–68° ajar (`0.70 .. 1.19 rad`) hanging crookedly on one broken hinge, ZERO clicks required!
      initialAngle = 0.72 + (openBrokenCount / 5) * 0.45;
      doorPivot.rotation.x = (openBrokenCount % 2 === 0 ? 1 : -1) * 0.14;
      doorPivot.rotation.z = -0.09;

      // Populate select open slots with moldy 0.00元 ballpoint flyer, wet tangled black hair, or dusty milk bag!
      const propRoll = openBrokenCount % 3;
      if (propRoll === 0) {
        // Curled moldy 0.00元 ballpoint-pen promo flyer protruding slightly onto lip
        const flyerGeo = new THREE.PlaneGeometry(0.13, 0.17, 6, 4);
        const fp = flyerGeo.attributes.position;
        for (let vi = 0; vi < fp.count; vi++) {
          const ux = fp.getX(vi);
          fp.setZ(vi, Math.sin(ux * 18.0) * 0.012 + ux * ux * 1.1);
        }
        flyerGeo.computeVertexNormals();
        const flyerProp = new THREE.Mesh(flyerGeo, flyerMat);
        flyerProp.rotation.x = -Math.PI / 2 + 0.28;
        flyerProp.rotation.y = 0.12;
        flyerProp.rotation.z = 0.20;
        flyerProp.position.set(-0.038, -sd.h / 2 + 0.026, 0.015);
        slotRoot.add(flyerProp);
        inside = '里面有张纸'; page = flyerTex.image;
      } else if (propRoll === 1) {
        // Wet clump of tangled pitch-black hair inside compartment!
        const hairGrp = new THREE.Group();
        for (let hIdx = 0; hIdx < 9; hIdx++) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.12 + (hIdx % 3) * 0.02, -sd.h / 2 + 0.012, -0.05 + hIdx * 0.01),
            new THREE.Vector3(-0.07, -sd.h / 2 + 0.018 + (hIdx % 2) * 0.008, 0.02 - (hIdx % 3) * 0.02),
            new THREE.Vector3(-0.02, -sd.h / 2 + 0.010, -0.03 + (hIdx % 4) * 0.02),
            new THREE.Vector3( 0.015, -sd.h / 2 - 0.012, 0.01)
          ]);
          const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0022, 6, false), wetHairMat);
          hairGrp.add(strand);
        }
        slotRoot.add(hairGrp);
        inside = '里面一绺湿头发';
      } else {
        // Flattened dusty 1990s plastic milk bag
        const milkBag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.14), milkBagMat);
        milkBag.position.set(-0.08, -sd.h / 2 + 0.012, -0.01);
        milkBag.rotation.y = 0.22;
        slotRoot.add(milkBag);
        inside = '里面一只压扁的奶袋';
      }
      openBrokenCount++;
    } else if (sd.state === 'welded_rusted_shut') {
      // Thick 3D dark-red rust nodules sealing the seam OR rusted padlock!
      if (sd.index % 2 === 0) {
        for (let n = 0; n < 4; n++) {
          const nodule = new THREE.Mesh(new THREE.DodecahedronGeometry(0.011 + (n % 2) * 0.004, 0), rustPipeMat);
          nodule.position.set(0.008, -sd.h / 2 + 0.025 + n * 0.036, sd.w / 2 - 0.006);
          slotRoot.add(nodule);
        }
      } else {
        const padlockBody = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, 0.024), brassLockMat);
        padlockBody.position.set(0.018, -0.012, sd.w / 2 - 0.016);
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 8, 14, Math.PI), rustPipeMat);
        shackle.rotation.y = Math.PI / 2;
        shackle.position.set(0.018, 0.006, sd.w / 2 - 0.016);
        slotRoot.add(padlockBody, shackle);
      }
    } else if (sd.state === 'smooth_ajar') {
      // Slightly lifted 3mm (~2.2°) flap
      initialAngle = 0.038;
      if (sd.index !== keySlotIndex && (sd.index % 2 === 0)) {
        // Yellowed utility slip with blacked-out name inside
        const slip = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.14), integralMat);
        slip.rotation.set(-0.42, Math.PI / 2, 0.08, 'YXZ');   // 斜靠在里面，站着就看得见
        slip.position.set(-0.12, -sd.h / 2 + 0.072, 0.0);
        slotRoot.add(slip);
        inside = '里面有张纸'; page = integralTex.image;
      }
    } else if (sd.state === 'bent_false_hope_jam') {
      // Tiny metallic glint inside (3D bent steel wire / soda pull-tab) + bent internal tongue!
      const glintTab = new THREE.Mesh(
        new THREE.TorusGeometry(0.012, 0.0022, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xe4edf2, roughness: 0.14, metalness: 0.96 })
      );
      glintTab.rotation.x = Math.PI / 2 - 0.25;
      glintTab.position.set(-0.045, -sd.h / 2 + 0.013, sd.w * 0.18);
      const bentTongue = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.006), rustPipeMat);
      bentTongue.position.set(-0.012, 0.02, sd.w / 2 - 0.02);
      bentTongue.rotation.y = 0.45;
      slotRoot.add(glintTab, bentTongue);
    }

    // 4) Seeded Single Corroded Flat-Head Brass Key on Damp Yellowed Integral-Calculus Scrap (`...∫₀¹`)
    let keyAssembly = null;
    if (sd.index === keySlotIndex) {
      const scrapMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.11), integralMat);
      scrapMesh.rotation.set(-0.42, Math.PI / 2, -0.08, 'YXZ');
      scrapMesh.position.set(-0.12, -sd.h / 2 + 0.058, 0.012);
      slotRoot.add(scrapMesh);
      inside = '里面有张纸'; page = integralTex.image;

      keyAssembly = new THREE.Group();
      const kBow = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.003, 20), brassLockMat);
      const kHole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.0036, 12),
        new THREE.MeshBasicMaterial({ color: 0x090807 })
      );
      kHole.position.x = -0.005;
      const kShaft = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0026, 0.0075), brassLockMat);
      kShaft.position.x = 0.026;
      const kBit1 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0026, 0.0045), brassLockMat);
      kBit1.position.set(0.039, 0, 0.005);
      const kBit2 = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.0026, 0.0038), brassLockMat);
      kBit2.position.set(0.029, 0, 0.0045);
      keyAssembly.add(kBow, kHole, kShaft, kBit1, kBit2);
      // Rests at x = -0.048 inside the slot on the `...∫₀¹` scrap; slides forward +1.5cm (`+0.015m` -> `-0.033m` gleaming at the front lip!) when burst/opened!
      keyAssembly.scale.setScalar(1.22);
      keyAssembly.position.set(-0.048, -sd.h / 2 + 0.014, 0.016);
      keyAssembly.rotation.y = -0.22;
      slotRoot.add(keyAssembly);
    }

    doorPivot.rotation.y = -initialAngle; // negative Y swings flap outward toward `+X`!

    const slotRec = {
      index: sd.index,
      bank: sd.bank,
      row: sd.row,
      col: sd.col,
      isWide: sd.isWide,
      label: labelInfo.stencil || ('#' + (sd.index + 1)),
      state: sd.state,
      hasKey: sd.index === keySlotIndex,
      keyRevealed: false,
      keyPickedUp: false,
      keySlideProgress: 0,
      keyBaseX: -0.056,
      keyAssembly,
      inside, page, tried: false,
      worldPos: new THREE.Vector3(wallFaceX, sd.y, sd.z),
      doorPivot,
      flapMesh,
      hitBox,
      angle: initialAngle,
      targetAngle: initialAngle,
      yankCount: 0,
      holdTugSec: 0,
      isOpened: sd.state === 'open_broken',
      jamSnapTimer: 0,
      jiggleTimer: 0,
      wobble: 0,
      upstairsEchoTimer: -1
    };

    hitBox.userData.mailboxSlot = slotRec;
    flapMesh.userData.mailboxSlot = slotRec;
    raycastMeshes.push(hitBox, flapMesh);
    if (keyAssembly) {
      keyAssembly.traverse((m) => {
        if (m.isMesh) {
          m.userData.brassKeySlot = slotRec;
          raycastMeshes.push(m);
        }
      });
    }

    mailboxSlots.push(slotRec);
  });

  // --- 4. MAILBOX INTERACTION & CONTINUOUS HOLD-TUG CONTROLLER ---
  const raycaster = new THREE.Raycaster();
  const centerNdc = new THREE.Vector2(0, 0);
  const porchState = {
    hasPorchKey: false,
    keySlotIndex,
    holdingSlot: null,
    upstairsReactionCount: 0,
    focusedMailbox: null,
    focusedBrassKey: null,
    unlockingKeyAnimTimer: -1
  };

  function revealKeyIfPresent(slot) {
    if (slot.hasKey && !slot.keyRevealed) {
      slot.keyRevealed = true;
      audio.playSample('key_brass_slide', { gain: 0.72, rate: 1.0, pan: -0.25, wet: 0.22 });
    }
  }

  function burstOpenRustSlot(slot) {
    if (slot.isOpened) return;
    slot.isOpened = true;
    slot.yankCount = 3;
    slot.targetAngle = (76 * Math.PI) / 180; // 76° burst!
    slot.upstairsEchoTimer = 0.40; // 0.4s later: subtle upstairs stairwell clink/step reaction!
    audio.playSample('mailbox_rust_burst', { gain: 0.86, rate: 1.0, pan: -0.2, wet: 0.52 });
    triggerFpvAction('mailbox_rust_burst', 0.58);
    revealKeyIfPresent(slot);
  }

  const openedText = (slot) => '拉开了，' + (slot.hasKey ? '里面压着把钥匙' : slot.inside || '里面是空的');

  function interactWithSlot(slot) {
    audio.init();

    // If the key inside this open slot is already revealed, clicking the slot also picks up the key!
    if (slot.hasKey && slot.keyRevealed && !slot.keyPickedUp) {
      pickupBrassKey(slot);
      return { text: '拿到了黄铜钥匙' };
    }
    slot.tried = true;
    // 开着的格子：有纸就拿起来看，没有就碰一下箱门
    const look = (empty) => {
      slot.wobble = 0.7;
      audio.playSample('mailbox_open_smooth_2', { gain: 0.34, rate: 1.16, pan: -0.2, wet: 0.25 });
      triggerFpvAction('mailbox_smooth', 0.45);
      return { text: slot.inside || empty, page: slot.page };
    };

    switch (slot.state) {
      case 'open_broken':
        return look('箱门已经坏了，里面是空的');

      case 'welded_rusted_shut':
        // 0° movement, 0.26s welded thud + stiff FPV left-hand jolt!
        audio.playSample('mailbox_welded_thud', { gain: 0.74, rate: 0.98 + Math.random() * 0.05, pan: -0.2, maxDur: 0.28, wet: 0.25 });
        triggerFpvAction('mailbox_welded', 0.28);
        return { text: '锈死了，拉不动' };

      case 'smooth_ajar':
        if (!slot.isOpened) {
          slot.isOpened = true;
          slot.targetAngle = (78 * Math.PI) / 180; // 78° smooth open
          const sfx = (slot.index % 2 === 0) ? 'mailbox_open_smooth_1' : 'mailbox_open_smooth_2';
          audio.playSample(sfx, { gain: 0.64, rate: 1.0, pan: -0.2, wet: 0.30 });
          triggerFpvAction('mailbox_smooth', 0.75);
          revealKeyIfPresent(slot);
          return { text: openedText(slot) };
        }
        if (slot.page) return look();
        slot.isOpened = false;
        slot.targetAngle = 0.038;
        audio.playSample('mailbox_open_smooth_2', { gain: 0.42, rate: 1.12, pan: -0.2, wet: 0.25 });
        triggerFpvAction('mailbox_smooth', 0.45);
        return { text: '合上了' };

      case 'rusted_swollen_multi_yank':
        if (slot.isOpened) return look('里面是空的');
        slot.yankCount++;
        if (slot.yankCount === 1) {
          slot.targetAngle = (6.0 * Math.PI) / 180;
          audio.playSample('mailbox_rust_tug_1', { gain: 0.70, rate: 1.0, pan: -0.2, wet: 0.35 });
          triggerFpvAction('mailbox_rust_tug_1', 0.44);
          return { text: '锈住了，松了一点' };
        }
        if (slot.yankCount === 2) {
          slot.targetAngle = (13.0 * Math.PI) / 180;
          audio.playSample('mailbox_rust_tug_2', { gain: 0.76, rate: 1.0, pan: -0.2, wet: 0.38 });
          triggerFpvAction('mailbox_rust_tug_2', 0.48);
          return { text: '又松了一点' };
        }
        burstOpenRustSlot(slot);
        return { text: openedText(slot) };

      case 'bent_false_hope_jam':
        // Opens 1.5cm (11°), jams against bent tongue with rattle, snaps back shut!
        slot.targetAngle = (11.0 * Math.PI) / 180;
        slot.jamSnapTimer = 0.36;
        audio.playSample('mailbox_jam_rattle', { gain: 0.72, rate: 1.0, pan: -0.2, wet: 0.34 });
        triggerFpvAction('mailbox_jam', 0.56);
        return { text: '开了条缝又弹回去，锁舌卡住了' };

      case 'locked_cylinder_jiggle':
        slot.jiggleTimer = 0.34;
        audio.playSample('mailbox_lock_jiggle', { gain: 0.62, rate: 1.0 + (Math.random() - 0.5) * 0.06, pan: -0.2, wet: 0.22 });
        triggerFpvAction('mailbox_jiggle', 0.36);
        return { text: '锁着，只晃了两下' };
    }
  }

  function pickupBrassKey(slot) {
    if (!slot || !slot.hasKey || slot.keyPickedUp) return false;
    audio.init();
    slot.keyPickedUp = true;
    porchState.hasPorchKey = true;
    if (typeof onPickupBrassKey === 'function') onPickupBrassKey();
    if (slot.keyAssembly) slot.keyAssembly.visible = false;
    audio.playSample('key_brass_slide', { gain: 0.65, rate: 1.18, wet: 0.18 });
    return true;
  }

  function tryKeyUnlockSecurityDoor() {
    if (!porchState.hasPorchKey) {
      audio.playSample('mailbox_lock_jiggle', { gain: 0.58, rate: 0.92, wet: 0.25 });
      triggerFpvAction('mailbox_jiggle', 0.38);
      return false;
    }
    if (porchState.unlockingKeyAnimTimer >= 0) return true;
    audio.init();
    audio.playSample(audio.pickVariant('door_deadbolt', 4), { gain: 0.80, rate: 1.0, wet: 0.30 });
    audio.playSample(audio.pickVariant('door_deadbolt', 4), { gain: 0.85, rate: 1.0, delay: 0.42, wet: 0.44 });
    porchState.unlockingKeyAnimTimer = 0.52;
    return true;
  }

  function beginHoldInteract() {
    if (porchState.focusedBrassKey) {
      pickupBrassKey(porchState.focusedBrassKey);
      return true;
    }
    if (porchState.focusedMailbox) {
      const sl = porchState.focusedMailbox;
      if (sl.state === 'rusted_swollen_multi_yank' && !sl.isOpened) {
        porchState.holdingSlot = sl;
        sl.holdTugSec = 0;
      }
      return interactWithSlot(sl);
    }
    return false;
  }

  function endHoldInteract() {
    porchState.holdingSlot = null;
  }

  function updatePorch(dt, nowSec, camera, playerState) {
    // 1) Precision center-screen raycast when player is on 1F porch
    porchState.focusedMailbox = null;
    porchState.focusedBrassKey = null;

    if (playerState.floor === 1 && playerState.zone === 'porch' && !playerState.modalOpen) {
      raycaster.setFromCamera(centerNdc, camera);
      raycaster.far = 2.15;
      const hits = raycaster.intersectObjects(raycastMeshes, false);
      if (hits.length > 0) {
        const obj = hits[0].object;
        if (obj.userData.brassKeySlot && obj.userData.brassKeySlot.keyRevealed && !obj.userData.brassKeySlot.keyPickedUp) {
          porchState.focusedBrassKey = obj.userData.brassKeySlot;
        } else if (obj.userData.mailboxSlot) {
          const sl = obj.userData.mailboxSlot;
          if (sl.hasKey && sl.keyRevealed && !sl.keyPickedUp) {
            porchState.focusedBrassKey = sl;
          } else {
            porchState.focusedMailbox = sl;
          }
        }
      }
    }

    // 2) Continuous 2.2s click-and-hold backward tug on State D rusted mailbox!
    if (porchState.holdingSlot) {
      const hs = porchState.holdingSlot;
      if (hs.isOpened || porchState.focusedMailbox !== hs) {
        porchState.holdingSlot = null;
      } else {
        hs.holdTugSec += dt;
        const holdProg = clamp01(hs.holdTugSec / 2.2);
        hs.targetAngle = Math.max(hs.targetAngle, (18 * Math.PI / 180) * holdProg);
        if (Math.floor((hs.holdTugSec - dt) * 1.6) !== Math.floor(hs.holdTugSec * 1.6) && hs.holdTugSec < 2.0) {
          audio.playSample('mailbox_rust_tug_2', { gain: 0.55, rate: 0.96 + holdProg * 0.12, pan: -0.2, wet: 0.30 });
          triggerFpvAction('mailbox_rust_tug_2', 0.42);
        }
        if (hs.holdTugSec >= 2.20) {
          burstOpenRustSlot(hs);
          say(hs.label + ' · ' + openedText(hs));
          porchState.holdingSlot = null;
        }
      }
    }

    // 3) Key 90° lock-turn completion -> swing 1F security door open!
    if (porchState.unlockingKeyAnimTimer >= 0) {
      porchState.unlockingKeyAnimTimer -= dt;
      if (porchState.unlockingKeyAnimTimer < 0) {
        onUnlock1FDoor('brass_key');
      }
    }

    // 4) Per-slot door hinge physics, jam snap-back, jiggle, key 1.5cm slide, and 0.4s upstairs stairwell reaction!
    for (let i = 0; i < mailboxSlots.length; i++) {
      const sl = mailboxSlots[i];

      if (sl.jamSnapTimer > 0) {
        sl.jamSnapTimer -= dt;
        if (sl.jamSnapTimer <= 0) {
          sl.targetAngle = 0;
        }
      }

      let extraShake = 0;
      if (sl.jiggleTimer > 0) {
        sl.jiggleTimer = Math.max(0, sl.jiggleTimer - dt);
        // 1.5° (`0.026 rad`) rapid lock cam rattle
        extraShake = Math.sin(nowSec * 92.0) * 0.026 * (sl.jiggleTimer / 0.34);
      }
      if (sl.wobble > 0) {
        sl.wobble = Math.max(0, sl.wobble - dt);
        extraShake = Math.sin(sl.wobble * 21) * 0.26 * sl.wobble;
      }

      const speed = sl.state === 'smooth_ajar' ? 6.2 : (sl.jamSnapTimer <= 0 && sl.state === 'bent_false_hope_jam' ? 18.0 : 12.5);
      sl.angle += (sl.targetAngle - sl.angle) * Math.min(1, dt * speed);
      sl.doorPivot.rotation.y = -(sl.angle + extraShake);

      // Slide brass key forward 1.5cm (`0.015m`) along sheet-metal floor upon slot opening!
      if (sl.hasKey && sl.keyRevealed && !sl.keyPickedUp && sl.keyAssembly) {
        sl.keySlideProgress = Math.min(1.0, sl.keySlideProgress + dt * 3.2);
        const ease = 1.0 - Math.pow(1.0 - sl.keySlideProgress, 3);
        sl.keyAssembly.position.x = sl.keyBaseX + 0.015 * ease;
      }

      // 0.4s post-burst chilling subtle upstairs stairwell reaction (railing clink + single paused concrete step above!)
      if (sl.upstairsEchoTimer >= 0) {
        sl.upstairsEchoTimer -= dt;
        if (sl.upstairsEchoTimer < 0) {
          porchState.upstairsReactionCount++;
          audio.playSample(audio.pickVariant('door_knock_metal', 6), {
            gain: 0.24, rate: 1.24, pan: 0.45, filterFreq: 1650, wet: 0.92
          });
          audio.playSample(audio.pickVariant('step_stair', 6), {
            gain: 0.28, rate: 0.88, delay: 0.24, pan: 0.42, filterFreq: 1350, wet: 0.95
          });
        }
      }
    }
  }

  function getPorchFocusOverride() {
    if (porchState.focusedBrassKey) {
      return {
        type: 'porch_brass_key',
        slot: porchState.focusedBrassKey,
        hint: '[E] 钥匙'
      };
    }
    if (porchState.focusedMailbox) {
      const sl = porchState.focusedMailbox;
      const verdict = { welded_rusted_shut: '锈死了', bent_false_hope_jam: '卡住了', locked_cylinder_jiggle: '锁着' }[sl.state];
      const open = sl.isOpened;
      // 试过拉不开的记在箱子上，省得在三十八格里绕回来
      const suffix = open ? (sl.page ? '[E] 看里面的纸' : sl.state === 'open_broken' ? '破损敞开' : '已拉开')
        : sl.tried && verdict || '[E] 拉信报箱门';
      return {
        type: 'porch_mailbox',
        slot: sl,
        hint: `信报箱 ${sl.label} · ${suffix}`
      };
    }
    return null;
  }

  return {
    porchGroup,
    mailboxSlots,
    porchState,
    securityDoorLockInteractable,
    interactWithSlot,
    pickupBrassKey,
    tryKeyUnlockSecurityDoor,
    beginHoldInteract,
    endHoldInteract,
    updatePorch,
    getPorchFocusOverride
  };
}

// ============================================================================
// 6. `0F:RR` ADJACENT DECOY DOOR OBSCURED PLATES +
//    "WALKING INTO THE BACK OF THE LIVESTREAM" (`走进直播间背面`) +
//    ENDING C 3-SECOND STACKED-HAND HIGH-DAMPING DRAG & 4-FOLD HARD CUT
// ============================================================================
function makeBixianSheetTextures(THREE, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');

  const n = document.createElement('canvas');
  n.width = 512; n.height = 512;
  const nctx = n.getContext('2d');
  nctx.fillStyle = '#808080';
  nctx.fillRect(0, 0, 512, 512);

  function drawBasePaper() {
    // Aged yellowed frayed Bixian ritual paper (`画满圈和字、已被反复划烂的泛黄笔仙纸` — NOT a math test!)
    const bg = ctx.createRadialGradient(512, 512, 40, 512, 512, 680);
    bg.addColorStop(0.0, '#d4c08d');
    bg.addColorStop(0.65, '#bfa772');
    bg.addColorStop(1.0, '#9c8351');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 1024);

    // Paper fibers, tea/sweat stains & frayed dark edges
    for (let i = 0; i < 3400; i++) {
      ctx.fillStyle = (i % 2 === 0) ? 'rgba(68, 48, 24, 0.08)' : 'rgba(242, 228, 190, 0.07)';
      ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 6, 1.5);
    }

    // Frayed torn border illusion
    ctx.strokeStyle = 'rgba(56, 38, 18, 0.55)';
    ctx.lineWidth = 14;
    ctx.strokeRect(8, 8, 1008, 1008);

    // Traditional hand-drawn Bixian concentric rings & radial divisions
    ctx.strokeStyle = 'rgba(22, 26, 48, 0.72)';
    ctx.lineWidth = 3.2;
    [135, 275, 415].forEach((rad) => {
      ctx.beginPath();
      ctx.arc(512, 512, rad, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Ring characters around the Bixian sheet
    const outerChars = ['是', '否', '留', '走', '陪', '在', '死', '活', '真', '假', '问', '答'];
    ctx.fillStyle = 'rgba(20, 24, 46, 0.84)';
    ctx.font = 'bold 42px "Noto Serif CJK SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    outerChars.forEach((ch, idx) => {
      const ang = (idx / outerChars.length) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(ch, 512 + Math.cos(ang) * 345, 512 + Math.sin(ang) * 345);
    });

    const innerDigits = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    ctx.font = 'bold 34px "Noto Serif CJK SC", monospace';
    innerDigits.forEach((dg, idx) => {
      const ang = (idx / innerDigits.length) * Math.PI * 2;
      ctx.fillText(dg, 512 + Math.cos(ang) * 205, 512 + Math.sin(ang) * 205);
    });

    ctx.font = 'bold 30px "Noto Serif CJK SC", serif';
    ctx.fillText('笔 仙', 512, 488);
    ctx.font = '22px "Noto Serif CJK SC", serif';
    ctx.fillText('一直都在', 512, 536);

    // 1030 days of frantic overlapping ballpoint-pen spiral circles & deep paper-tearing gouges!
    const rng = mulberry32(103017);
    for (let cIdx = 0; cIdx < 165; cIdx++) {
      const cx = 512 + (rng() - 0.5) * 140;
      const cy = 512 + (rng() - 0.5) * 140;
      const rx = 35 + rng() * 240;
      const ry = 30 + rng() * 220;
      const rot = rng() * Math.PI;
      ctx.strokeStyle = cIdx % 5 === 0 ? 'rgba(48, 18, 16, 0.42)' : 'rgba(12, 20, 56, 0.52)';
      ctx.lineWidth = 1.6 + rng() * 2.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * (1.3 + rng() * 0.9));
      ctx.stroke();

      // Deep physical bump gouges in heightmap
      nctx.strokeStyle = cIdx % 2 === 0 ? 'rgba(28, 28, 28, 0.65)' : 'rgba(220, 220, 220, 0.45)';
      nctx.lineWidth = 1.5 + rng() * 2.2;
      nctx.beginPath();
      nctx.ellipse(cx * 0.5, cy * 0.5, rx * 0.5, ry * 0.5, rot, 0, Math.PI * 1.6);
      nctx.stroke();
    }

    // Center frayed worn-through dark ink pit where her pen nib hovered & dug for 1030 days!
    const pit = ctx.createRadialGradient(512, 512, 4, 512, 512, 58);
    pit.addColorStop(0.0, 'rgba(8, 10, 22, 0.92)');
    pit.addColorStop(0.55, 'rgba(18, 24, 52, 0.62)');
    pit.addColorStop(1.0, 'rgba(18, 24, 52, 0.0)');
    ctx.fillStyle = pit;
    ctx.beginPath(); ctx.arc(512, 512, 58, 0, Math.PI * 2); ctx.fill();

    // Diagonal violent scratch tears
    for (let s = 0; s < 38; s++) {
      const x0 = 280 + rng() * 460, y0 = 280 + rng() * 460;
      const x1 = x0 + (rng() - 0.5) * 240, y1 = y0 + (rng() - 0.5) * 240;
      ctx.strokeStyle = 'rgba(10, 14, 38, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      // Pale torn paper fiber highlight right alongside scratch
      ctx.strokeStyle = 'rgba(235, 224, 192, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + 2); ctx.lineTo(x1 + 2, y1 + 2); ctx.stroke();

      nctx.strokeStyle = '#181818';
      nctx.lineWidth = 2.5;
      nctx.beginPath(); nctx.moveTo(x0 * 0.5, y0 * 0.5); nctx.lineTo(x1 * 0.5, y1 * 0.5); nctx.stroke();
    }
  }

  drawBasePaper();
  const baseSnapshot = ctx.getImageData(0, 0, 1024, 1024);

  const map = new THREE.CanvasTexture(c);
  if ('colorSpace' in map && THREE.SRGBColorSpace) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(n);
  bump.anisotropy = maxAniso;

  function drawDragInkTrail(progress01) {
    ctx.putImageData(baseSnapshot, 0, 0);
    if (progress01 > 0.005) {
      const endX = 512 + progress01 * 505;
      const endY = 512 + Math.sin(progress01 * 9.0) * 10 + progress01 * 68;
      ctx.strokeStyle = 'rgba(8, 15, 48, 0.95)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(512, 512);
      ctx.quadraticCurveTo(512 + progress01 * 240, 526, endX, endY);
      ctx.stroke();
    }
    map.needsUpdate = true;
  }

  return { map, bump, drawDragInkTrail };
}

function makeObscuredDoorplateDecalTexture(THREE, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 180;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 180);

  // Dark damp water stain running over the last digit of the doorplate
  const wg = ctx.createRadialGradient(54, 42, 6, 54, 62, 68);
  wg.addColorStop(0.0, 'rgba(24, 28, 24, 0.88)');
  wg.addColorStop(0.65, 'rgba(42, 38, 28, 0.65)');
  wg.addColorStop(1.0, 'rgba(42, 38, 28, 0.0)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, 160, 130);

  // Torn skewed `急修开锁 / 0.00元圆珠笔` sticker pasted right across the last digit!
  ctx.save();
  ctx.translate(22, 18);
  ctx.rotate(0.11);
  ctx.fillStyle = '#cfc6a8';
  ctx.fillRect(0, 0, 122, 142);
  ctx.fillStyle = '#9c221c';
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.fillText('急修开锁', 10, 32);
  ctx.fillStyle = '#18202c';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('0.00元圆珠笔', 8, 66);
  ctx.font = '14px sans-serif';
  ctx.fillText('换锁 疏通', 14, 96);
  ctx.fillText('勿撕广告', 14, 122);
  ctx.restore();

  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

export function createLivestreamBackstageSystem(THREE, opts) {
  const {
    pbr,
    worldGroup,
    interactables,
    audio,
    instantiateHostCharacter,
    createDeformableWindowCurtain,
    wovenCurtainMat,
    onTriggerDeadEnd,
    onTriggerEndingC,
    onTryEnterTrueDoor, onPenEvent
  } = opts;

  const obscuredDecalMat = new THREE.MeshStandardMaterial({
    map: makeObscuredDoorplateDecalTexture(THREE, pbr.maxAniso),
    transparent: true,
    roughness: 0.84,
    depthWrite: false
  });
  const decoyOverlayMeshes = [];

  // Dynamic 60Hz Livestream Webpage CanvasTexture (`空椅子 + 剧烈雪花噪点闪烁 + 侧边聊天栏`)
  const monCanvas = document.createElement('canvas');
  monCanvas.width = 512; monCanvas.height = 320;
  const monCtx = monCanvas.getContext('2d');
  const monTex = new THREE.CanvasTexture(monCanvas);
  if ('colorSpace' in monTex && THREE.SRGBColorSpace) monTex.colorSpace = THREE.SRGBColorSpace;

  // 玩家刚才在看的直播间：空椅子，公屏停在这一局最后真实的几条
  const emptyRoom = new Image();
  emptyRoom.src = new URL('../../../img/photo/live_empty.jpg', import.meta.url).href;
  monCtx.font = '11px "Noto Sans CJK SC", sans-serif';
  const feedRows = JSON.parse(localStorage.getItem('momo:chatlog') || '[]')
    .map(({ m }) => m).filter(m => m.user && m.text && !['system', 'notice', 'deleted'].includes(m.kind)).slice(-6)
    .flatMap(m => {
      const rows = [''];
      for (const ch of m.user + '：' + m.text) {
        if (monCtx.measureText(rows.at(-1) + ch).width > 118) rows.push('');
        rows[rows.length - 1] += ch;
      }
      return rows.length > 3 ? [rows[0], rows[1], rows[2].slice(0, -1) + '…'] : rows;
    }).slice(-9);

  function renderMonitorFrame(nowSec, poweredOff) {
    if (poweredOff) {
      monCtx.fillStyle = '#030406';
      monCtx.fillRect(0, 0, 512, 320);
      monTex.needsUpdate = true;
      return;
    }

    // Browser dark UI shell
    monCtx.fillStyle = '#12151c';
    monCtx.fillRect(0, 0, 512, 320);

    monCtx.fillStyle = '#1b202b';
    monCtx.fillRect(0, 0, 512, 30);
    monCtx.fillStyle = '#cfd8e2';
    monCtx.font = 'bold 13px "Noto Sans CJK SC", sans-serif';
    monCtx.fillText('● 陪你自习 · 第 1030 天', 14, 20);

    // Main video viewport (left 356x274): Empty Chair + Desk Lamp + Violent Snow Static Flicker!
    const vx = 10, vy = 36, vw = 346, vh = 272;
    monCtx.fillStyle = '#0b0e14';
    monCtx.fillRect(vx, vy, vw, vh);

    if (emptyRoom.complete) {
      const k = Math.max(vw / emptyRoom.width, vh / emptyRoom.height), w = vw / k, h = vh / k;
      monCtx.drawImage(emptyRoom, (emptyRoom.width - w) / 2, (emptyRoom.height - h) / 2, w, h, vx, vy, vw, vh);
    }

    // Heavy flickering TV snow / scanline static burst!
    const snowBurst = 0.35 + 0.55 * Math.abs(Math.sin(nowSec * 19.0) * Math.cos(nowSec * 31.0));
    for (let s = 0; s < 380; s++) {
      const sx = vx + Math.random() * (vw - 8);
      const sy = vy + Math.random() * (vh - 3);
      const sw = 3 + Math.random() * 18;
      const lum = Math.floor(150 + Math.random() * 105);
      monCtx.fillStyle = `rgba(${lum}, ${lum + 8}, 255, ${(Math.random() * 0.48 * snowBurst).toFixed(2)})`;
      monCtx.fillRect(sx, sy, sw, 2);
    }
    if (Math.sin(nowSec * 27.0) > 0.45) {
      const barY = vy + ((nowSec * 190) % (vh - 24));
      monCtx.fillStyle = 'rgba(185, 220, 255, 0.28)';
      monCtx.fillRect(vx, barY, vw, 16);
    }

    // Right-side Frozen Chat & Online Viewer Sidebar (364..504)
    const cx = 364, cy = 36, cw = 138, ch = 272;
    monCtx.fillStyle = '#171b24';
    monCtx.fillRect(cx, cy, cw, ch);

    // Online viewer green dots (4 permanent dead accounts)
    const deadAccounts = ['在吗', '橘子汽水', '阿柚', '小林'];
    monCtx.font = '11px "Noto Sans CJK SC", sans-serif';
    deadAccounts.forEach((acc, i) => {
      const ay = cy + 18 + i * 18;
      monCtx.fillStyle = '#4ad66d';
      monCtx.beginPath(); monCtx.arc(cx + 12, ay - 3, 3.5, 0, Math.PI * 2); monCtx.fill();
      monCtx.fillStyle = '#9aa6b8';
      monCtx.fillText(acc, cx + 22, ay);
    });

    monCtx.strokeStyle = 'rgba(255,255,255,0.08)';
    monCtx.beginPath(); monCtx.moveTo(cx + 6, cy + 90); monCtx.lineTo(cx + cw - 6, cy + 90); monCtx.stroke();

    monCtx.fillStyle = '#9aa6b8';
    feedRows.forEach((row, n) => monCtx.fillText(row, cx + 10, cy + 108 + n * 15));
    monCtx.fillStyle = '#10131a';
    monCtx.fillRect(cx + 8, cy + 238, cw - 16, 24);

    monTex.needsUpdate = true;
  }

  let activeRoomGroup = null;
  let activeProps = null;

  const rt = {
    adjacentDecoys: [],
    trueDoorPushProgress: 0.0,
    trueDoorPushing: false,
    trueDoorVisiblyEntered: false,
    doorVoice: null,
    entering: false,
    waitingForRelease: false,
    seatedTime: 0,
    entrySlammed: false,
    breachTimer: 23.0,
    ceremonyActive: false,
    ceremonyBlend: 0.0,
    draggingPen: false,
    dragProgress: 0.0,
    dragCursorPull: 0.0,
    snapRecoil: 0.0,
    releaseStrikes: 0,
    fourFoldCutTriggered: false,
    postCutElapsed: 0.0,
    endingCardShown: false,
    lastMonitorRedraw: -1
  };

  function setupAdjacentDecoyDoors(trueRoom, roomsList) {
    // Clear previous decoy overlays
    while (decoyOverlayMeshes.length) {
      const m = decoyOverlayMeshes.pop();
      if (m.parent) m.parent.remove(m);
    }
    rt.adjacentDecoys = [];

    // Pick 2–3 doors directly adjacent to True Door on the same floor
    const neighbors = roomsList
      .filter((r) => r.floor === trueRoom.floor && r !== trueRoom && !r.isEasterEggReserved)
      .sort((a, b) => {
        const da = Math.abs(a.x - trueRoom.x) + (a.side === trueRoom.side ? 0 : 1.6);
        const db = Math.abs(b.x - trueRoom.x) + (b.side === trueRoom.side ? 0 : 1.6);
        return da - db;
      })
      .slice(0, 3);

    neighbors.forEach((decoyRm) => {
      decoyRm.isAdjacentTrueDecoy = true;
      decoyRm.isTrapRoom = true;
      // Place water-stain + `开锁 / 0.00元圆珠笔` flyer right over the right side of the enamel doorplate (partially obscuring the last digit!)
      const bayGrp = decoyRm.doorPivot.parent;
      const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.14), obscuredDecalMat);
      sticker.position.set(0.068, 2.08 + 0.13, 0.039);
      bayGrp.add(sticker);
      decoyOverlayMeshes.push(sticker);
      rt.adjacentDecoys.push(decoyRm);
    });
  }

  function stopDoorVoice() {
    rt.doorVoice?.src.stop();
    rt.doorVoice = null;
  }

  // Sample 24 ms of the actual playback. Releasing the door or waiting for
  // the server must stop the jaw as soon as the audible fragment ends.
  function doorVoiceLevel() {
    if (!rt.doorVoice) return;
    const {src, start} = rt.doorVoice;
    const time = src.context.currentTime - start;
    if (time >= 1) return 0;
    const samples = src.buffer.getChannelData(0);
    const rate = src.buffer.sampleRate;
    const begin = Math.max(0, Math.floor((time - .012) * rate));
    const end = Math.min(samples.length, begin + Math.floor(.024 * rate));
    let power = 0;
    for (let i = begin; i < end; i++) power += samples[i] * samples[i];
    return clamp01(Math.sqrt(power / (end - begin)) * 5.8);
  }

  function buildTrueRoomInterior(roomRec) {
    if (activeRoomGroup) {
      worldGroup.remove(activeRoomGroup);
      activeRoomGroup = null;
    }

    // Reset runtime state for fresh room build
    rt.trueDoorPushProgress = 0;
    rt.trueDoorPushing = false;
    rt.trueDoorVisiblyEntered = false;
    stopDoorVoice();
    rt.entering = false;
    rt.waitingForRelease = false;
    rt.seatedTime = 0;
    if(activeProps)WW.action.endTrack('original-host',false);
    rt.entrySlammed = false;
    rt.breachTimer = 23.0;
    rt.ceremonyActive = false;
    rt.ceremonyBlend = 0.0;
    rt.draggingPen = false;
    rt.dragProgress = 0.0;
    rt.dragCursorPull = 0.0;
    rt.snapRecoil = 0.0;
    rt.releaseStrikes = 0;
    rt.fourFoldCutTriggered = false;
    rt.postCutElapsed = 0.0;
    rt.endingCardShown = false;

    const fy = (roomRec.floor - 1) * 3.20;
    const H = 2.74;
    const dirZ = roomRec.side === 'even' ? 1 : -1;

    const tg = new THREE.Group();
    tg.position.set(roomRec.x, fy, roomRec.z);
    // Flip local Z by dirZ via a child group if needed? Careful: negative scale flips winding!
    // Instead keep positive scale and multiply Z coordinates by dirZ cleanly!
    worldGroup.add(tg);
    activeRoomGroup = tg;

    // 1) PBR Room Shell (`old_wood_floor` + `painted_plaster_wall` + `cracked_concrete` ceiling)
    const floorMat = new THREE.MeshStandardMaterial({
      map: pbr.woodFloorDiff,
      normalMap: pbr.woodFloorNor,
      roughnessMap: pbr.woodFloorRough,
      roughness: 0.64,
      metalness: 0.04
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: pbr.plasterWallDiff,
      normalMap: pbr.plasterWallNor,
      roughnessMap: pbr.plasterWallRough,
      color: 0xaab0aa,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    const ceilMat = new THREE.MeshStandardMaterial({
      map: pbr.concreteDiff,
      normalMap: pbr.concreteNor,
      roughnessMap: pbr.concreteRough,
      color: 0x7b807d,
      roughness: 0.92
    });

    const tFl = new THREE.Mesh(new THREE.PlaneGeometry(3.30, 3.55), floorMat);
    tFl.rotation.x = -Math.PI / 2;
    tFl.position.set(0, 0.004, dirZ * 1.78);
    tFl.receiveShadow = true;

    const tCl = new THREE.Mesh(new THREE.PlaneGeometry(3.30, 3.55), ceilMat);
    tCl.rotation.x = Math.PI / 2;
    tCl.position.set(0, H, dirZ * 1.78);

    const tBk = new THREE.Mesh(new THREE.PlaneGeometry(3.30, H), wallMat);
    tBk.position.set(0, H / 2, dirZ * 3.52);
    if (dirZ > 0) tBk.rotation.y = Math.PI;

    const tFrL = new THREE.Mesh(new THREE.PlaneGeometry(1.16, H), wallMat);
    tFrL.position.set(-1.07, H / 2, dirZ * 0.03);
    if (dirZ < 0) tFrL.rotation.y = Math.PI;
    const tFrR = new THREE.Mesh(new THREE.PlaneGeometry(1.16, H), wallMat);
    tFrR.position.set(1.07, H / 2, dirZ * 0.03);
    if (dirZ < 0) tFrR.rotation.y = Math.PI;

    const tLw = new THREE.Mesh(new THREE.PlaneGeometry(3.55, H), wallMat);
    tLw.rotation.y = Math.PI / 2;
    tLw.position.set(-1.64, H / 2, dirZ * 1.78);
    const tRw = new THREE.Mesh(new THREE.PlaneGeometry(3.55, H), wallMat);
    tRw.rotation.y = -Math.PI / 2;
    tRw.position.set(1.64, H / 2, dirZ * 1.78);
    tg.add(tFl, tCl, tBk, tFrL, tFrR, tLw, tRw);

    // 2) 1990s Rainy Night Casement Window (`雨夜木格窗` + real `window_rain.jpg` + condensation streaks & mullions) & Breathing Curtain
    const winFrameMat = new THREE.MeshStandardMaterial({
      map: pbr.woodDeskDiff,
      normalMap: pbr.woodDeskNor,
      roughnessMap: pbr.woodDeskRough,
      color: 0x2d231c,
      roughness: 0.78,
      metalness: 0.05
    });
    const rainGlassTex = new THREE.TextureLoader().load('../img/photo/window_rain.jpg');
    if ('colorSpace' in rainGlassTex && THREE.SRGBColorSpace) rainGlassTex.colorSpace = THREE.SRGBColorSpace;
    rainGlassTex.anisotropy = pbr.maxAniso;

    // Subtle raindrop-streak bump texture on dark night glass
    const rainBumpCv = document.createElement('canvas');
    rainBumpCv.width = 256; rainBumpCv.height = 256;
    const rbCtx = rainBumpCv.getContext('2d');
    rbCtx.fillStyle = '#808080';
    rbCtx.fillRect(0, 0, 256, 256);
    const rbRng = mulberry32(9017);
    for (let i = 0; i < 210; i++) {
      const rx = rbRng() * 256, ry = rbRng() * 230, rl = 8 + rbRng() * 26;
      rbCtx.strokeStyle = i % 3 === 0 ? 'rgba(235,235,235,0.55)' : 'rgba(40,40,40,0.45)';
      rbCtx.lineWidth = 1.0 + rbRng() * 1.4;
      rbCtx.beginPath(); rbCtx.moveTo(rx, ry); rbCtx.lineTo(rx + (rbRng() - 0.5) * 3, ry + rl); rbCtx.stroke();
      rbCtx.fillStyle = 'rgba(248,248,248,0.75)';
      rbCtx.beginPath(); rbCtx.arc(rx, ry + rl, 1.2 + rbRng() * 1.1, 0, Math.PI * 2); rbCtx.fill();
    }
    const rainBumpTex = new THREE.CanvasTexture(rainBumpCv);

    const winGlassMat = new THREE.MeshStandardMaterial({
      map: rainGlassTex,
      emissiveMap: rainGlassTex,
      emissive: new THREE.Color(0x3a5570),
      emissiveIntensity: 0.78,
      color: 0x2b3e50,
      bumpMap: rainBumpTex,
      bumpScale: 0.0035,
      roughness: 0.16,
      metalness: 0.30
    });

    const winGrp = new THREE.Group();
    winGrp.position.set(-0.42, 1.54, dirZ * 3.47);
    if (dirZ > 0) winGrp.rotation.y = Math.PI;

    const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 1.10), winGlassMat);
    winGlass.position.z = -0.012;
    winGrp.add(winGlass);

    // Outer 1990s timber frame jambs + header + deep sill
    const jambTop = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.055, 0.075), winFrameMat);
    jambTop.position.set(0, 0.565, 0.015);
    const jambBot = new THREE.Mesh(new THREE.BoxGeometry(1.40, 0.052, 0.075), winFrameMat);
    jambBot.position.set(0, -0.562, 0.015);
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.18, 0.075), winFrameMat);
    jambL.position.set(-0.672, 0, 0.015);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.18, 0.075), winFrameMat);
    jambR.position.set(0.672, 0, 0.015);

    // Central twin-casement meeting stiles + upper transom bar + lower muntin bar
    const midStileL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.09, 0.052), winFrameMat);
    midStileL.position.set(-0.018, 0, 0.012);
    const midStileR = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.09, 0.052), winFrameMat);
    midStileR.position.set(0.018, 0, 0.012);
    const transomBar = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.034, 0.048), winFrameMat);
    transomBar.position.set(0, 0.24, 0.012);
    const lowerMuntin = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.026, 0.042), winFrameMat);
    lowerMuntin.position.set(0, -0.18, 0.010);

    // Oxidized iron casement latch handle
    const latchMat = new THREE.MeshStandardMaterial({ color: 0x464038, roughness: 0.52, metalness: 0.72 });
    const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.058, 0.016), latchMat);
    latchPlate.position.set(0.018, -0.04, 0.042);
    const latchLever = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.052, 8), latchMat);
    latchLever.position.set(0.022, -0.058, 0.052);
    latchLever.rotation.z = 0.22;

    const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.045, 0.17), winFrameMat);
    winSill.position.set(0, -0.585, 0.048);

    winGrp.add(jambTop, jambBot, jambL, jambR, midStileL, midStileR, transomBar, lowerMuntin, latchPlate, latchLever, winSill);
    tg.add(winGrp);

    if (typeof createDeformableWindowCurtain === 'function' && wovenCurtainMat) {
      const curtain = createDeformableWindowCurtain(
        0.64, 1.24, wovenCurtainMat, 'normal', roomRec.floor,
        roomRec.x - 0.88, roomRec.z + dirZ * 3.38
      );
      curtain.position.set(-0.88, 2.16, dirZ * 3.39);
      if (dirZ > 0) curtain.rotation.y = Math.PI;
      tg.add(curtain);
    }

    // 3) Worn Wood Study Desk (`wood_table_worn` full PBR!)
    // Keep the same composition and rightward drag on both sides of the hall.
    const desk = new THREE.Group();
    if(dirZ>0)desk.rotation.y=Math.PI;
    tg.add(desk);
    const deskMat = new THREE.MeshStandardMaterial({
      map: pbr.woodDeskDiff,
      normalMap: pbr.woodDeskNor,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: pbr.woodDeskRough,
      roughness: 0.62,
      metalness: 0.04
    });
    const deskZ = -2.78;
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.046, 0.66), deskMat);
    deskTop.position.set(0.10, 0.74, deskZ);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    const deskLegL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.60), deskMat);
    deskLegL.position.set(-0.51, 0.36, deskZ);
    const deskDrawerBank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.60), deskMat);
    deskDrawerBank.position.set(0.52, 0.36, deskZ);
    desk.add(deskTop, deskLegL, deskDrawerBank);

    // Study Chair
    const chairZ = -2.12;
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.42), deskMat);
    chairSeat.position.set(0.04, 0.44, chairZ);
    const chairBackPostL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.035), deskMat);
    chairBackPostL.position.set(-0.15, 0.68, -1.93);
    const chairBackPostR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.035), deskMat);
    chairBackPostR.position.set(0.23, 0.68, -1.93);
    const chairSlat = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.025), deskMat);
    chairSlat.position.set(0.04, 0.78, -1.93);
    const chairBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), winFrameMat);
    chairBase.position.set(0.04, 0.21, chairZ);
    desk.add(chairSeat, chairBackPostL, chairBackPostR, chairSlat, chairBase);

    // 4) Warm Study Desk Lamp (`暖黄台灯`)
    const lampMetalMat = new THREE.MeshStandardMaterial({
      color: 0x303b34, roughness: 0.42, metalness: 0.72
    });
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 18), lampMetalMat);
    lampBase.position.set(0.56, 0.774, -2.94);
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.36, 10), lampMetalMat);
    lampArm.position.set(0.53, 0.94, -2.90);
    lampArm.rotation.z = 0.22;
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.13, 18, 1, true), lampMetalMat);
    lampShade.position.set(0.46, 1.10, -2.84);
    lampShade.rotation.z = 0.38;
    const lampBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe4ad })
    );
    lampBulb.position.set(0.45, 1.07, -2.84);
    desk.add(lampBase, lampArm, lampShade, lampBulb);

    const warmDeskLight = new THREE.SpotLight(0xffb464, 2.05, 4.8, Math.PI * 0.44, 0.72, 1.45);
    warmDeskLight.position.set(0.44, 1.07, -2.83);
    warmDeskLight.target.position.set(0.06, 0.74, -2.68);
    warmDeskLight.castShadow = true;
    warmDeskLight.shadow.mapSize.set(512, 512);
    warmDeskLight.shadow.camera.near = 0.08;
    warmDeskLight.shadow.camera.far = 3.6;
    warmDeskLight.shadow.bias = -0.0012;
    const warmDeskBounce = new THREE.PointLight(0xffad5c, 0.68, 5.2, 1.6);
    warmDeskBounce.position.set(0.32, 1.12, -2.55);
    desk.add(warmDeskLight, warmDeskLight.target, warmDeskBounce);

    // 5) Dried Encrusted Hot Cocoa Mug (`干涸结垢的热可可杯` — dark-brown dried cocoa ring inside, ZERO steam!)
    const mugGrp = new THREE.Group();
    mugGrp.position.set(-0.26, 0.763, -2.72);
    const mugCeramicMat = new THREE.MeshStandardMaterial({
      color: 0xd8cfc0, roughness: 0.34, metalness: 0.04, side: THREE.DoubleSide
    });
    const mugWall = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.039, 0.094, 22, 1, true), mugCeramicMat);
    mugWall.position.y = 0.047;
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 8, 16, Math.PI * 1.15), mugCeramicMat);
    mugHandle.rotation.z = -Math.PI / 2;
    mugHandle.position.set(-0.045, 0.048, 0);
    // Dark-brown dried encrusted cocoa residue ring & cracked dry bottom crust!
    const cocoaCrustCanvas = document.createElement('canvas');
    cocoaCrustCanvas.width = 128; cocoaCrustCanvas.height = 128;
    const cctx = cocoaCrustCanvas.getContext('2d');
    cctx.fillStyle = '#24120a';
    cctx.fillRect(0, 0, 128, 128);
    const crg = cctx.createRadialGradient(64, 64, 8, 64, 64, 58);
    crg.addColorStop(0.0, '#3b2114');
    crg.addColorStop(0.68, '#1f0f08');
    crg.addColorStop(0.88, '#4d2b1a');
    crg.addColorStop(1.0, '#2a150c');
    cctx.fillStyle = crg;
    cctx.beginPath(); cctx.arc(64, 64, 60, 0, Math.PI * 2); cctx.fill();
    const crustTex = new THREE.CanvasTexture(cocoaCrustCanvas);
    if ('colorSpace' in crustTex && THREE.SRGBColorSpace) crustTex.colorSpace = THREE.SRGBColorSpace;
    const crustDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.038, 20),
      new THREE.MeshStandardMaterial({ map: crustTex, roughness: 0.96, metalness: 0.0 })
    );
    crustDisc.rotation.x = -Math.PI / 2;
    crustDisc.position.y = 0.018;
    // Dried brown ring stain halfway up inner mug wall
    const crustRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0425, 0.0415, 0.024, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b1e11, roughness: 0.94, side: THREE.BackSide })
    );
    crustRing.position.y = 0.062;
    mugGrp.add(mugWall, mugHandle, crustDisc, crustRing);
    desk.add(mugGrp);

    // Tipped empty pen holder on desk corner (`被碰倒的空笔筒` — closed bottom + dark matte hollow cavity!)
    const cupGrp = new THREE.Group();
    const cupOuterMat = new THREE.MeshStandardMaterial({ color: 0x3b535c, roughness: 0.52, metalness: 0.28 });
    const cupInnerMat = new THREE.MeshStandardMaterial({ color: 0x101417, roughness: 0.94, metalness: 0.05, side: THREE.BackSide });
    const cupOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.096, 20, 1, true), cupOuterMat);
    cupOuter.castShadow = true;
    const cupInner = new THREE.Mesh(new THREE.CylinderGeometry(0.0342, 0.0305, 0.093, 20, 1, true), cupInnerMat);
    cupInner.position.y = 0.0015;
    const cupBottomOuter = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), cupOuterMat);
    cupBottomOuter.rotation.x = Math.PI / 2;
    cupBottomOuter.position.y = -0.048;
    const cupBottomInner = new THREE.Mesh(
      new THREE.CircleGeometry(0.0305, 20),
      new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.96 })
    );
    cupBottomInner.rotation.x = -Math.PI / 2;
    cupBottomInner.position.y = -0.045;
    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.0351, 0.0016, 8, 22), cupOuterMat);
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.y = 0.048;
    cupGrp.add(cupOuter, cupInner, cupBottomOuter, cupBottomInner, cupRim);
    cupGrp.rotation.z = Math.PI / 2 - 0.14;
    cupGrp.rotation.y = 0.42;
    cupGrp.position.set(0.46, 0.796, -2.60);
    desk.add(cupGrp);

    // 6) Heavily Circled, Ink-Scratched, Frayed Yellowed Bixian Sheet (`泛黄笔仙纸` — NOT a math test!)
    const bixianTex = makeBixianSheetTextures(THREE, pbr.maxAniso);
    const bixianMat = new THREE.MeshStandardMaterial({
      map: bixianTex.map,
      bumpMap: bixianTex.bump,
      bumpScale: 0.0032,
      roughness: 0.89,
      metalness: 0.01
    });
    const bixianSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), bixianMat);
    bixianSheet.rotation.x = -Math.PI / 2;
    // Orient sheet so right edge (+X = `0.15 + 0.18 = 0.33`) leads directly onto bare wood desk (`0.33 .. 0.68`)!
    bixianSheet.position.set(0.14, 0.7645, -2.68);
    bixianSheet.receiveShadow = true;
    desk.add(bixianSheet);

    // 3D Returned Yellow Hero Ballpoint Pen resting on bare wood desk just past the Bixian sheet edge after the 4-fold cut!
    const deskReturnedPen = new THREE.Group();
    const dPenBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0042, 0.135, 14),
      new THREE.MeshStandardMaterial({ color: 0xc8962e, roughness: 0.42, metalness: 0.15 })
    );
    dPenBarrel.rotation.z = Math.PI / 2;
    const dPenGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0046, 0.0044, 0.036, 14),
      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.75 })
    );
    dPenGrip.rotation.z = Math.PI / 2;
    dPenGrip.position.x = -0.046;
    const dPenTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.0042, 0.018, 14),
      new THREE.MeshStandardMaterial({ color: 0xd4ad52, roughness: 0.30, metalness: 0.85 })
    );
    dPenTip.rotation.z = Math.PI / 2;
    dPenTip.position.x = -0.073;
    deskReturnedPen.add(dPenBarrel, dPenGrip, dPenTip);
    deskReturnedPen.position.set(0.39, 0.768, -2.65);
    deskReturnedPen.rotation.y = -0.24;
    deskReturnedPen.visible = false;
    desk.add(deskReturnedPen);

    // 7) Old Black Webcam (`老旧黑色摄像头`) Mounted Facing the Chair/Host with Bright Red Recording LED (`小红灯`)!
    const webcamGrp = new THREE.Group();
    // Placed on a small stand at the back-center edge of the desk, lens & glowing red LED pointing straight back toward the chair & entering player!
    webcamGrp.position.set(0.06, 0.763, -3.04);

    const camDarkMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.42, metalness: 0.28 });
    const camLensMat = new THREE.MeshStandardMaterial({ color: 0x05080d, roughness: 0.08, metalness: 0.85 });
    const camStand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.032, 0.24, 14), camDarkMat);
    camStand.position.y = 0.12;
    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.044, 0.046), camDarkMat);
    camBody.position.set(0, 0.25, 0);
    const camBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.022, 18), camDarkMat);
    camBarrel.rotation.x = Math.PI / 2;
    camBarrel.position.set(0, 0.25, 0.028);
    const camGlass = new THREE.Mesh(new THREE.CircleGeometry(0.013, 16), camLensMat);
    camGlass.position.set(0, 0.25, 0.040);

    const webcamLedMat = new THREE.MeshStandardMaterial({
      color: 0xff1e18,
      emissive: new THREE.Color(0xff1a12),
      emissiveIntensity: 3.2,
      roughness: 0.15
    });
    const webcamLed = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 12, 10), webcamLedMat);
    webcamLed.position.set(0.028, 0.256, 0.025);
    const webcamRedGlow = new THREE.PointLight(0xff2218, 0.55, 0.95, 1.8);
    webcamRedGlow.position.set(0.028, 0.256, 0.055);
    webcamGrp.add(camStand, camBody, camBarrel, camGlass, webcamLed, webcamRedGlow);
    desk.add(webcamGrp);

    // 8) PC Monitor Glowing Cool Blue (`电脑显示器`) Displaying Live Dynamic Livestream Webpage!
    const monGrp = new THREE.Group();
    monGrp.position.set(-0.34, 0.763, -2.94);
    // Angled toward the chair & clearly readable from both doorway entry and over-shoulder desk view!
    monGrp.rotation.y = 0.34;

    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.52, metalness: 0.22 });
    const monBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.016, 0.14), bezelMat);
    monBase.position.y = 0.008;
    const monNeck = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.035), bezelMat);
    monNeck.position.set(0, 0.06, -0.02);
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.29, 0.032), bezelMat);
    monFrame.position.set(0, 0.24, 0);

    const monitorScreenMat = new THREE.MeshStandardMaterial({
      map: monTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: monTex,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.06
    });
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.405, 0.254), monitorScreenMat);
    monScreen.position.set(0, 0.24, 0.0175);
    const monitorBlueLight = new THREE.PointLight(0x5b92d6, 1.85, 2.8, 1.6);
    monitorBlueLight.position.set(0, 0.25, 0.22);
    monGrp.add(monBase, monNeck, monFrame, monScreen, monitorBlueLight);
    desk.add(monGrp);

    // 9) Seated Backlit Original Host (`逆光背对镜头的原主播剪影`) with Tense Raised Shoulders & Hovering Stiff Right Hand!
    const hostChar = instantiateHostCharacter();
    hostChar.root.name='original_host';
    // The host is lit from the window. Keep her separate from the pursuer
    // and let the light catch the edge of her hair and the hand on the sheet.
    const materials=new Set();
    hostChar.root.traverse(m=>{
      if(!m.isSkinnedMesh || materials.has(m.material))return;
      materials.add(m.material);
      m.material.color.setHex(0x8b98ac);
      m.material.roughness=.92;
      m.material.metalness=0;
      m.material.onBeforeCompile=sh=>{
        sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
          float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
          outgoingLight+=vec3(.022,.041,.063)*rim;
          #include <opaque_fragment>
        `);
      };
    });
    desk.add(hostChar.root);
    const applyHostPose=ritualHost.create(THREE,hostChar,chairZ);
    applyHostPose(0,0,0,0);

    // 10) Volumetric Cold Mist Particles Seeping Under the Slammed Iron Door Crack (`门缝渗进冷雾`)!
    const mistGroup = new THREE.Group();
    const mistPuffs = [];
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128; mistCanvas.height = 128;
    const mctx = mistCanvas.getContext('2d');
    const mg = mctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    mg.addColorStop(0.0, 'rgba(186, 214, 232, 0.42)');
    mg.addColorStop(0.55, 'rgba(138, 172, 196, 0.18)');
    mg.addColorStop(1.0, 'rgba(110, 145, 170, 0.0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 128, 128);
    const mistTex = new THREE.CanvasTexture(mistCanvas);
    if ('colorSpace' in mistTex && THREE.SRGBColorSpace) mistTex.colorSpace = THREE.SRGBColorSpace;
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    for (let i = 0; i < 18; i++) {
      const puff = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.38), mistMat);
      puff.rotation.x = -Math.PI / 2 + 0.18 * dirZ;
      const seedU = (i / 18);
      puff.position.set(((i % 6) - 2.5) * 0.16, 0.03 + (i % 3) * 0.025, dirZ * (0.08 + seedU * 0.95));
      mistGroup.add(puff);
      mistPuffs.push({ mesh: puff, phase: seedU * Math.PI * 2, u: seedU });
    }
    tg.add(mistGroup);

    // Replace `original_host` interactable
    for (let i = interactables.length - 1; i >= 0; i--) {
      if (interactables[i].type === 'original_host') interactables.splice(i, 1);
    }
    interactables.push({
      type: 'original_host',
      room: roomRec,
      x: roomRec.x - dirZ * 0.10,
      y: fy + 0.85,
      z: roomRec.z + dirZ * 2.52,
      floor: roomRec.floor,
      hint: '[E] 走近书桌'
    });

    renderMonitorFrame(0, false);

    activeProps = {
      roomRec,
      fy,
      dirZ,
      warmDeskLight, warmDeskBounce,
      webcamLedMat,
      webcamRedGlow,
      monitorScreenMat,
      monitorBlueLight,
      bixianTex,
      bixianSheet,
      deskReturnedPen,
      hostChar,
      applyHostPose,
      mistMat,
      mistPuffs
    };
  }

  function enterCeremonyDeskView() {
    if (!activeProps || rt.ceremonyActive || rt.fourFoldCutTriggered) return;
    rt.ceremonyActive = true;
    audio.init();
    audio.playSample('cloth_linen_rustle_1', { gain: 0.35, rate: 0.96, wet: 0.20 });
  }

  function beginCeremonyDrag() {
    if (!rt.ceremonyActive || rt.fourFoldCutTriggered) return false;
    audio.init();
    // Monet times the three seconds from its touch receipt. Until then
    // keep the nib on the sheet, including under fast local frame stepping.
    if(onPenEvent){
      rt.touchAt=Infinity;
      onPenEvent('touch').then(()=>{rt.touchAt=performance.now();});
    }
    rt.draggingPen = true;
    rt.dragCursorPull = Math.max(rt.dragCursorPull, 0.25);
    audio.playPenScribble({ gain: 0.62, rate: 0.96, wet: 0.16 });
    return true;
  }

  function feedCeremonyMouseDelta(dx, dy) {
    if (!rt.ceremonyActive || !rt.draggingPen || rt.fourFoldCutTriggered) return;
    // Outward drag (rightward +dx or downward/outward +dy toward bare desk edge) builds pull force against viscous damping!
    const outward = (dx * 0.0065) + (dy * 0.0040);
    rt.dragCursorPull = clamp(rt.dragCursorPull + outward, 0.0, 1.35);
  }

  function releaseCeremonyDrag() {
    if (!rt.draggingPen) return;
    rt.draggingPen = false;
    rt.dragCursorPull = 0.0;
    if (rt.fourFoldCutTriggered) return;

    if (rt.dragProgress > 0.03 && rt.dragProgress < 1.0) {
      // Unseen force violently snaps pen tip back to center circle + iron door lock behind clicks looser!
      rt.dragProgress = 0.0;
      rt.snapRecoil = 1.0;
      if (activeProps) activeProps.bixianTex.drawDragInkTrail(0);
      rt.releaseStrikes++;
      audio.playPenScribble({ gain: 0.78, rate: 1.22, wet: 0.20 });
      audio.playSample('door_rattle', { gain: 0.88, rate: 0.94 + rt.releaseStrikes * 0.08, wet: 0.55 });

      if (activeProps && activeProps.roomRec) {
        // Door lock clicks looser by a notch on strike 1 & 2; shatters open on strike 3 -> Dead End!
        activeProps.roomRec.targetDoorAngle = rt.releaseStrikes * 0.065;
      }

      if(onPenEvent)onPenEvent('release');
      else if (rt.releaseStrikes >= 3) {
        triggerDoorBreachDeadEnd('drag_release_3_strikes');
      }
    }
  }

  function triggerDoorBreachDeadEnd(reason) {
    WW.action.endTrack('original-host',false);
    audio.hardCutLoop('door_pound_frantic_metal', 0.04);
    audio.hardCutLoop('pen_scribble_frantic', 0.04);
    if (activeProps && activeProps.roomRec) {
      activeProps.roomRec.targetDoorAngle = 1.35;
      activeProps.roomRec.doorAngle = 1.35;
      activeProps.roomRec.doorPivot.rotation.y = 1.35;
    }
    audio.playSample(audio.pickVariant('iron_door_slam', 2), { gain: 0.95, rate: 0.88, wet: 0.65 });
    onTriggerDeadEnd(reason);
  }

  function executeFourFoldHardCut() {
    if (rt.fourFoldCutTriggered || !activeProps) return;
    rt.fourFoldCutTriggered = true;
    rt.draggingPen = false;
    rt.dragProgress = 1.0;
    rt.postCutElapsed = 0.0;

    // Pen tip crosses off the yellowed Bixian paper onto the wood desk!
    audio.playSample('pen_insert_cup_1', { gain: 0.72, rate: 0.96, wet: 0.16 });
    if (activeProps.deskReturnedPen) activeProps.deskReturnedPen.visible = true;

    // ① PC monitor snaps pitch-black with a relay click!
    audio.playSample('relay_click', { gain: 0.86, rate: 1.0, wet: 0.18 });
    renderMonitorFrame(0, true);
    activeProps.monitorScreenMat.emissiveIntensity = 0.0;
    activeProps.monitorScreenMat.color.setHex(0x050608);
    activeProps.monitorBlueLight.intensity = 0.0;

    // ② 1030-day red webcam LED begins smooth fade to dark (completed over 0.8s in update)
    // ③ Frantic outer door pounding & cold mist cut to 0 within 0.1s; only soft window rain remains!
    audio.hardCutLoop('door_pound_frantic_metal', 0.08);
    audio.hardCutLoop('pen_scribble_frantic', 0.06);
    audio.hardCutLoop('fluorescent_flicker_loop', 0.06);
    audio.setLoopGain('rain_window', 0.18, 0, 0.25);
    audio.setLoopGain('rain_stairwell_loop', 0.06, 0, 0.25);

    // ④ Original Host's tense raised shoulders visibly drop and relax with a quiet exhale (`breath_out_1.mp3`)!
    audio.playSample('breath_out_1', { gain: 0.62, rate: 0.92, delay: 0.10, wet: 0.18 });

    // Immediately notify main controller to freeze scream queue & persist surviving regulars!
    onTriggerEndingC('four_fold_cut_instant');
  }

  function updateBackstageAndDefense(dt, nowSec, ctx) {
    const {
      playerState,
      camera,
      trueRoom,
      monsterRig,
      voiceLights,
      holdInteractActive
    } = ctx;

    if (!trueRoom || !activeProps) return;

    const pFloor = playerState.floor;
    const pZone = playerState.zone;
    const distToTrueDoor = Math.hypot(trueRoom.x - playerState.px, trueRoom.z - playerState.pz);
    const onTrueFloor = (pFloor === trueRoom.floor);
    // 窗外不能凭桌灯和屏幕的漏光认出真门。保持光源数量，避免跨门槛重编着色器。
    if (pZone === 'gallery' && !activeProps.insideLights) {
      activeProps.insideLights = [activeProps.warmDeskLight, activeProps.warmDeskBounce, activeProps.monitorBlueLight]
        .map(light => [light, light.intensity]);
      for (const [light] of activeProps.insideLights) light.intensity = 0;
    } else if (pZone !== 'gallery' && activeProps.insideLights) {
      for (const [light, intensity] of activeProps.insideLights) light.intensity = intensity;
      activeProps.insideLights = null;
    }

    // --- A. ADJACENT DECOY DOORS MUFFLED FAKE RAIN (`rain_behind_door_loop`) ---
    let closestDecoyDist = 999;
    let closestDecoyPan = 0;
    if (onTrueFloor && pZone === 'corridor' && !rt.entrySlammed) {
      for (let i = 0; i < rt.adjacentDecoys.length; i++) {
        const dr = rt.adjacentDecoys[i];
        const dd = Math.hypot(dr.x - playerState.px, dr.z - playerState.pz);
        if (dd < closestDecoyDist) {
          closestDecoyDist = dd;
          closestDecoyPan = ctx.computeStereoPanTo(dr.x, dr.z);
        }
      }
    }
    if (closestDecoyDist < 3.6 && !rt.fourFoldCutTriggered) {
      const decoyVol = Math.pow(1.0 - closestDecoyDist / 3.6, 1.5) * 0.34;
      audio.setLoopGain('rain_behind_door_loop', decoyVol, closestDecoyPan, 0.18);
    } else {
      audio.setLoopGain('rain_behind_door_loop', 0.0, 0, 0.18);
    }

    // 这里只控制灯管和划纸声。笔与门缝共用 pen-glow.js 的距离、朝向和门类判定。
    if (playerState.reverseSenseActive) {
      audio.setLoopGain('fluorescent_flicker_loop', 0.0, 0, 0.2);
      if (!rt.entrySlammed) audio.setLoopGain('pen_scribble_frantic', 0.0, 0, 0.2);
    } else if (!rt.entrySlammed && onTrueFloor && pZone !== 'gallery' && distToTrueDoor < 10.0 && !rt.fourFoldCutTriggered) {
      const prox10 = clamp01(1.0 - distToTrueDoor / 10.0);

      if (pZone === 'corridor') {
        const panTD = ctx.computeStereoPanTo(trueRoom.x, trueRoom.z);
        audio.setLoopGain('fluorescent_flicker_loop', prox10 * 0.30, 0, 0.2);
        audio.setLoopGain('pen_scribble_frantic', Math.pow(prox10, 1.3) * 0.44, panTD, 0.2);

        // Erratically flicker corridor voice-lights within 10m of True Door!
        for (let i = 0; i < voiceLights.length; i++) {
          const vl = voiceLights[i];
          if (vl.zoneKind === 'corridor' && vl.floor === trueRoom.floor && Math.abs(vl.x - trueRoom.x) < 11.5) {
            if (pFloor === 5) vl.doorFlicker = true;
            else vl.brokenFlicker = true;
            if (vl.onTimer < 0.8) vl.onTimer = 2.4;
          }
        }
      } else {
        audio.setLoopGain('fluorescent_flicker_loop', 0.0, 0, 0.15);
        audio.setLoopGain('pen_scribble_frantic', 0.18, 0, 0.2);
      }
    } else {
      audio.setLoopGain('fluorescent_flicker_loop', 0.0, 0, 0.2);
      if (!rt.entrySlammed) audio.setLoopGain('pen_scribble_frantic', 0.0, 0, 0.2);
    }

    // --- C. One-second push, with the pursuer at the right shoulder ---
    const aimedAtTrueDoor = Boolean(
      !rt.entrySlammed &&
      pZone === 'corridor' &&
      playerState.focusedTarget &&
      playerState.focusedTarget.type === 'room_door' &&
      playerState.focusedTarget.room === trueRoom
    );

    if (!holdInteractActive) rt.waitingForRelease = false;
    const pushing = aimedAtTrueDoor && holdInteractActive && !trueRoom.unlocked && !rt.waitingForRelease;
    if (rt.entering || pushing) {
      if (!rt.trueDoorPushing) {
        rt.trueDoorPushing = true;
        audio.init();
        audio.playSample('metal_door_creak_heavy', { gain: 0.85, rate: 1.0, maxDur: 1.0, wet: 0.35 });
        rt.doorVoice=audio.playSample('ch_door',{gain:.95,pan:.76,offset:rt.trueDoorPushProgress,maxDur:1-rt.trueDoorPushProgress});
        if (rt.doorVoice) rt.doorVoice.start = rt.doorVoice.src.context.currentTime - rt.trueDoorPushProgress;
      }
      rt.trueDoorPushProgress = Math.min(1.0, rt.trueDoorPushProgress + dt * 1.0); // Exact 1.0s viscous hold!
      trueRoom.doorAngle = rt.trueDoorPushProgress * 0.46;
      trueRoom.targetDoorAngle = trueRoom.doorAngle;
      trueRoom.doorPivot.rotation.y = trueRoom.doorAngle;

      holdShoulderWraith(playerState, monsterRig, dt, nowSec, distToTrueDoor);

      if (rt.trueDoorPushProgress >= 1.0 && !rt.entering) {
        const pendingRoom=activeProps;
        rt.entering=true;
        Promise.resolve(onTryEnterTrueDoor()).then(result=>{
          if(pendingRoom!==activeProps)return;
          rt.entering=false;
          rt.trueDoorPushing=false;
          if(result==='plan_a'||playerState.endingTriggered)return;
          playerState.pitch=playerState.prevPitch=-.46;
          playerState.yaw=playerState.prevYaw=activeProps.dirZ>0?Math.PI:0;
          trueRoom.unlocked=true;
          playerState.px=trueRoom.x-activeProps.dirZ*.12;
          playerState.pz=trueRoom.z+activeProps.dirZ*1.08;
          playerState.zone = 'target_room';
        }).catch(error=>{
          console.error(error);
          if(pendingRoom!==activeProps)return;
          rt.entering=false;
          rt.trueDoorPushing=false;
          rt.waitingForRelease=true;
          stopDoorVoice();
        });
      }
    } else if (!trueRoom.unlocked && rt.trueDoorPushProgress > 0) {
      if(rt.trueDoorPushing)stopDoorVoice();
      rt.trueDoorPushing = false;
      rt.trueDoorPushProgress = Math.max(0, rt.trueDoorPushProgress - dt * 2.4);
      trueRoom.doorAngle = rt.trueDoorPushProgress * 0.46;
      trueRoom.targetDoorAngle = trueRoom.doorAngle;
      trueRoom.doorPivot.rotation.y = trueRoom.doorAngle;
    }

    // As the door gives, warm light spills through the gap onto her face.
    // Reuse the lamp bounce without changing the renderer light count.
    if(rt.trueDoorPushProgress>0 || activeProps.restoreLamp){
      const progress=rt.entrySlammed||pZone==='target_room'?0:rt.trueDoorPushProgress;
      const lean=THREE.MathUtils.smoothstep(progress,.04,.68);
      camera.position.z+=pushBack(playerState,progress);
      camera.rotation.x=lerp(camera.rotation.x,-.46,lean);
      camera.rotation.y-=Math.max(0,.66-.55*camera.aspect)*lean;
      camera.updateMatrixWorld(true);
      const bounce=activeProps.warmDeskBounce;
      const forward=new THREE.Vector3(-Math.sin(playerState.yaw),0,-Math.cos(playerState.yaw));
      const aperture=camera.position.clone().addScaledVector(forward,-.11);
      aperture.y=playerState.py+1.54;
      bounce.position.set(.32,1.12,-2.55).lerp(bounce.parent.worldToLocal(aperture),lean);
      bounce.intensity=lerp(.68,.34,lean);
      activeProps.restoreLamp=progress>0;
    }

    // --- D. ENTERING TRUE ROOM: DOOR SLAMS & LOCKS + FRANTIC POUNDING + VOLUMETRIC COLD MIST + 23s BREACH ---
    if (playerState.zone === 'target_room' && !rt.entrySlammed) {
      rt.entrySlammed = true;
      stopDoorVoice();
      audio.hardCutLoop('pen_scribble_frantic',.06);
      audio.hardCutLoop('fluorescent_flicker_loop',.06);
      rt.trueDoorPushProgress = 0;
      rt.trueDoorPushing = false;
      // Heavy iron door slams shut & locks behind!
      trueRoom.unlocked = false;
      trueRoom.doorAngle = 0.0;
      trueRoom.targetDoorAngle = 0.0;
      trueRoom.doorPivot.rotation.y = 0.0;

      audio.playSample('iron_door_slam_lock', { gain: 0.92, rate: 1.0, wet: 0.48 });
      audio.setLoopGain('door_pound_frantic_metal', 0.72, 0, 0.22);
      audio.setLoopGain('rain_window', 0.28, -0.35, 0.35);
      audio.setLoopGain('rain_stairwell_loop', 0.08, 0, 0.35);
      audio.setLoopGain('corridor_night_tone_loop', 0.0, 0, 0.35);
    }

    // Update Live Dynamic Livestream Webpage Monitor (24fps snow flicker) until 4-fold hard cut!
    if (!rt.fourFoldCutTriggered) {
      if (nowSec - rt.lastMonitorRedraw >= 0.042) {
        rt.lastMonitorRedraw = nowSec;
        renderMonitorFrame(nowSec, false);
      }
    }

    // Volumetric Cold Mist Seeping Through Bottom Door Crack
    if (rt.entrySlammed && !rt.fourFoldCutTriggered) {
      const mistTargetOpacity = 0.44 + rt.releaseStrikes * 0.14;
      activeProps.mistMat.opacity += (mistTargetOpacity - activeProps.mistMat.opacity) * Math.min(1, dt * 4.5);
      for (let i = 0; i < activeProps.mistPuffs.length; i++) {
        const mp = activeProps.mistPuffs[i];
        mp.u = (mp.u + dt * 0.36) % 1.0;
        const spread = 0.10 + mp.u * 1.15;
        mp.mesh.position.z = activeProps.dirZ * spread;
        mp.mesh.position.x = Math.sin(nowSec * 1.2 + mp.phase) * (0.28 + mp.u * 0.32);
        mp.mesh.scale.setScalar(0.65 + mp.u * 0.95);
      }

      // 23s Idle Breach Countdown -> Wraith shatters door -> Dead End!
      if (!onPenEvent && !playerState.endingTriggered) {
        rt.breachTimer -= dt;
        if (rt.breachTimer <= 0) {
          triggerDoorBreachDeadEnd('true_room_23s_idle_breach');
          return;
        }
      }

      // Stepping up to the desk brings the sheet into view over her shoulder.
      const deskWorldX = trueRoom.x - activeProps.dirZ * 0.08;
      const deskWorldZ = trueRoom.z + activeProps.dirZ * 2.28;
      const distDesk = Math.hypot(playerState.px - deskWorldX, playerState.pz - deskWorldZ);
      if (distDesk < 0.74 && !rt.ceremonyActive) {
        enterCeremonyDeskView();
      }
    } else if (rt.fourFoldCutTriggered) {
      // ③ Cold mist cuts to 0 within 0.1s!
      activeProps.mistMat.opacity = Math.max(0, activeProps.mistMat.opacity - dt * 12.0);
    }

    // --- E. OVER-SHOULDER CEREMONY CAMERA, 3.0s HIGH-DAMPING STACKED-HAND DRAG & 4-FOLD HARD CUT ---
    if (rt.ceremonyActive) {
      rt.ceremonyBlend = Math.min(1.0, rt.ceremonyBlend + dt * 2.8);
    }
    if (rt.snapRecoil > 0) {
      rt.snapRecoil = Math.max(0, rt.snapRecoil - dt * 5.5);
    }

    if (rt.ceremonyActive && !rt.fourFoldCutTriggered) {
      if (rt.draggingPen) {
        // The last few millimetres yield only after three seconds.
        const netPull = Math.max(0.08, Math.min(1.0, rt.dragCursorPull));
        const advanceRate = 0.338 * netPull;
        const limit=onPenEvent && performance.now()-rt.touchAt<3000 ? .994 : 1;
        rt.dragProgress = Math.min(limit, rt.dragProgress + advanceRate * dt);
        // Viscous inward spring decay on pull buffer so player must actively keep pulling outward
        rt.dragCursorPull = Math.max(0.28, rt.dragCursorPull - dt * 0.42);
        activeProps.bixianTex.drawDragInkTrail(rt.dragProgress);

        // Escalate frantic door pounding & rasping pen-on-paper Foley as pen nears paper edge!
        audio.setLoopGain('door_pound_frantic_metal', 0.74 + rt.dragProgress * 0.24, 0, 0.1);
        if (Math.floor((rt.dragProgress - advanceRate * dt) * 6) !== Math.floor(rt.dragProgress * 6)) {
          audio.playPenScribble({ gain: 0.44 + rt.dragProgress * 0.25, rate: 0.94 + rt.dragProgress * 0.12, wet: 0.14 });
        }

        if (rt.dragProgress >= 1.0) {
          executeFourFoldHardCut();
        }
      }
    } else if (rt.fourFoldCutTriggered) {
      rt.postCutElapsed += dt;
      // ② Red webcam LED fades dark over ~0.8s
      const ledFade = Math.max(0, 1.0 - rt.postCutElapsed / 0.80);
      activeProps.webcamLedMat.emissiveIntensity = 3.2 * ledFade;
      activeProps.webcamLedMat.color.setRGB(0.12 + 0.88 * ledFade, 0.04, 0.04);
      activeProps.webcamRedGlow.intensity = 0.55 * ledFade;

      // After 2.2s of quiet warm post-cut stillness, present the clean Ending C `《意义的荒原》` card
      if (rt.postCutElapsed >= 2.25 && !rt.endingCardShown) {
        rt.endingCardShown = true;
        onTriggerEndingC('show_ending_c_card');
      }
    }
    if(rt.entrySlammed && !rt.endingCardShown && !playerState.endingTriggered) {
      rt.seatedTime+=dt;
      WW.action.frame('original-host',ritualHost.id,()=>
        activeProps.applyHostPose(nowSec,rt.dragProgress,rt.postCutElapsed/.85,rt.seatedTime));
    }else if(rt.endingCardShown||playerState.endingTriggered){
      WW.action.endTrack('original-host',rt.fourFoldCutTriggered);
    }

    // Smoothly blend camera into the over-shoulder desk interaction view when `ceremonyBlend > 0`
    if (rt.ceremonyBlend > 0.001) {
      const cb = rt.ceremonyBlend * rt.ceremonyBlend * (3 - 2 * rt.ceremonyBlend);
      const dZ = activeProps.dirZ;
      const release = THREE.MathUtils.smoothstep(rt.postCutElapsed, 0, .96);
      // Approach the sheet from above the shoulder. The host's head
      // must clear the line of sight to the pen and the paper edge.
      const targetCamPos = new THREE.Vector3(
        trueRoom.x - dZ * (.29 + .14 * release),
        activeProps.fy + 1.63,
        trueRoom.z + dZ * (2.26 - .38 * release)
      );
      const lookTarget = new THREE.Vector3(
        trueRoom.x - dZ * (0.14 + rt.dragProgress * 0.045),
        activeProps.fy + .815 + .11 * release,
        trueRoom.z + dZ * (2.82 - .21 * release)
      );

      camera.position.lerp(targetCamPos, cb);
      const savedQ = camera.quaternion.clone();
      camera.lookAt(lookTarget);
      const targetQ = camera.quaternion.clone();
      camera.quaternion.copy(savedQ).slerp(targetQ, cb);
    }
  }

  // 贴门时向后让出贴肩的空间。只动镜头和演员，不改玩家碰撞位置。
  function pushBack(playerState,progress){
    const gap=Math.abs(activeProps.roomRec.z-playerState.pz);
    return -activeProps.dirZ*Math.max(0,.76-gap)*THREE.MathUtils.smoothstep(progress,0,.52);
  }

  // 推门时从右肩贴近。按推门进度驱动，可以随时松开。
  function holdShoulderWraith(playerState, monsterRig, dt, nowSec, distToTrueDoor) {
    const viewYaw = playerState.yaw;
    const fwdX = -Math.sin(viewYaw), fwdZ = -Math.cos(viewYaw);
    const rightX=Math.cos(viewYaw),rightZ=-Math.sin(viewYaw);
    const progress=rt.trueDoorPushing ? rt.trueDoorPushProgress : 1;
    const u=THREE.MathUtils.smoothstep(progress,.03,.72);
    const lateral=lerp(.45,.30,u),forward=lerp(.08,.43,u);
    const x=playerState.px+rightX*lateral+fwdX*forward;
    const pz=playerState.pz+pushBack(playerState,progress);
    const z=pz+rightZ*lateral+fwdZ*forward;
    const yaw=Math.atan2(playerState.px+fwdX*.28-x,pz+fwdZ*.28-z);
    const doorEdge=activeProps.roomRec.doorPivot.parent.localToWorld(new THREE.Vector3(.485,1.39,.06));
    monsterRig.root.visible=true;
    monsterRig.root.position.set(x,playerState.py,z);
    monsterRig.root.rotation.y=yaw;
    driveWraith(WW.action, monsterRig, {
      ...playerState,pz,monster:{...playerState.monster,whisper:true,x,z,yaw,doorEdge,
        pushProgress:progress,voiceLevel:doorVoiceLevel(),speed:0,travel:0,onStairs:false,groundAt:null}
    }, dt, nowSec, distToTrueDoor);
  }

  function stackHand(camera,vmCamera,fpv){
    if(rt.trueDoorPushProgress>0)guardPen(THREE,fpv,rt.trueDoorPushProgress);
    if(rt.ceremonyBlend>0)stackPen(THREE,activeProps.hostChar,camera,vmCamera,fpv,rt);
  }

  return {
    rt,
    stackHand,
    holdShoulderWraith,
    setupAdjacentDecoyDoors,
    buildTrueRoomInterior,
    enterCeremonyDeskView,
    beginCeremonyDrag,
    feedCeremonyMouseDelta,
    releaseCeremonyDrag, triggerDoorBreachDeadEnd,
    executeFourFoldHardCut,
    updateBackstageAndDefense,
    getActiveProps: () => activeProps
  };
}
