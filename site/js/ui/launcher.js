// 启动器主页（#launcher-home）：
// - Minecraft 风格像素化微糊平移自习室全景背景（<canvas id="launcher-pano">，~260p 最近邻像素缓冲 + 柔焦 + 像素雨丝 + 台灯暖光呼吸）
// - 干净克制的前景菜单（零昵称弹窗、零 Emoji、全细线 SVG 图标）：
//   1. 「进入自习室」
//   2. 「读取 / 管理存档（6 个独立存档位）」（localStorage momo:save_slots，含独立 runSeed / 纯白终章 回档污染标记 E20）
//   3. 「设置与隐私说明」（含终局演出摄像头权限首行即关安全声明）
// - URL 含 ?skipHome=1 / ?fast=1 / ?dev=1 / ?demo / ?bench / ?ending= 或直达子路由（如 #/vods）时自动跳过主页直入现场。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, icon } = _;

  const SLOTS_KEY = 'momo:save_slots';
  const ACTIVE_SLOT_KEY = 'momo:active_slot';
  const SLOT_COUNT = 6;

  const NIGHT_CANDIDATES = [
    './img/thumbs/home_pano_night.jpg',
    './img/room/room_night.jpg',
    './img/thumbs/d1030.jpg',
  ];
  const DUSK_CANDIDATES = [
    './img/thumbs/home_pano_dusk.jpg',
    './img/room/room_dusk.jpg',
    './img/thumbs/d1024.jpg',
  ];

  let rootEl = null;
  let canvasEl = null;
  let panelHost = null;
  let openState = false;
  let currentView = 'home'; // 'home' | 'saves' | 'settings'
  let rafId = 0;
  let nightImg = null;
  let duskImg = null;
  let useDusk = false;

  // Offscreen low-res pixel buffer (Minecraft-inspired chunky pixel grid, softly upscaled without heavy CSS blur shader)
  const BUF_W = 256;
  const BUF_H = 144;
  const offCanvas = doc.createElement('canvas');
  offCanvas.width = BUF_W;
  offCanvas.height = BUF_H;
  const offCtx = offCanvas.getContext('2d', { alpha: false });

  // Pixel rain particles in buffer space
  const RAIN_N = 68;
  const rainDrops = Array.from({ length: RAIN_N }, (_, i) => ({
    x: (i * 73) % BUF_W,
    y: (i * 41) % BUF_H,
    len: 7 + (i % 6) * 2,
    spd: 95 + (i % 5) * 22,
    alpha: 0.14 + (i % 4) * 0.05,
  }));

  function randomSeedHex() {
    const arr = new Uint32Array(1);
    try { root.crypto.getRandomValues(arr); } catch (e) { arr[0] = Math.floor(Math.random() * 0xffffffff); }
    return (arr[0] >>> 0).toString(16).padStart(8, '0');
  }

  function shouldAutoBypass() {
    const qs = String(root.location.search || '');
    if (/[?&](at=|skipHome=1|fast=1|dev=1|dev\b|demo\b|bench\b|ending=)/i.test(qs)) return true;
    const h = String(root.location.hash || '').replace(/^#\/?/, '').split(/[?#]/)[0].replace(/\/$/, '');
    if (h && h !== '') return true;
    return false;
  }

  function normSlotIdx(i) {
    const n = Number(i);
    if (!Number.isFinite(n)) return 0;
    if (n === 6) return 5;
    return Math.max(0, Math.min(SLOT_COUNT - 1, Math.floor(n)));
  }

  function getActiveSlotIdx() {
    try {
      const raw = root.localStorage.getItem(ACTIVE_SLOT_KEY);
      if (raw == null) return 0;
      return normSlotIdx(+raw);
    } catch (e) { return 0; }
  }

  function setActiveSlotIdx(idx) {
    try { root.localStorage.setItem(ACTIVE_SLOT_KEY, String(normSlotIdx(idx))); } catch (e) { /* ignore */ }
  }

  function emptySlotRecord(idx) {
    return {
      index: idx,
      slot: idx + 1,
      label: '存档位 ' + (idx + 1),
      empty: true,
      runSeed: '',
      savedAt: 0,
      day: 1031,
      stage: 1,
      playerName: '',
      unlockedVods: [],
      intimacyOrder: null,
      pin1F: '',
      trueRoomCode: '',
      apexTainted: false,
      storageSnap: null,
    };
  }

  function readSlots() {
    let parsed = null;
    try {
      const raw = root.localStorage.getItem(SLOTS_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) { parsed = null; }
    const arr = Array.isArray(parsed) ? parsed : [];
    const out = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const s = arr[i];
      if (s && typeof s === 'object' && !s.empty) {
        out.push(Object.assign(emptySlotRecord(i), s, {
          index: i,
          slot: i + 1,
          label: '存档位 ' + (i + 1),
          empty: false,
          unlockedVods: Array.isArray(s.unlockedVods) ? s.unlockedVods.slice() : [],
          apexTainted: !!s.apexTainted,
        }));
      } else {
        out.push(emptySlotRecord(i));
      }
    }
    return out;
  }

  function writeSlots(slots) {
    try { root.localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); } catch (e) { /* ignore */ }
    return slots;
  }

  function collectSessionSnapshot() {
    const snap = {};
    try {
      for (let i = 0; i < root.localStorage.length; i++) {
        const k = root.localStorage.key(i);
        if (!k) continue;
        if (k === SLOTS_KEY || k === ACTIVE_SLOT_KEY) continue;
        if (k.startsWith('momo:') || k.startsWith('ww.') || k.startsWith('momo_')) {
          snap[k] = root.localStorage.getItem(k);
        }
      }
    } catch (e) { /* ignore */ }
    return snap;
  }

  function currentSessionSummary() {
    const rs = (WW.runState && typeof WW.runState.get === 'function' ? WW.runState.get() : null) || {};
    const dst = (WW.director && WW.director.st) || {};
    const clkDay = WW.clock && typeof WW.clock.dayNumber === 'function' ? WW.clock.dayNumber() : 1031;
    const day = Number(dst.day || rs.day || clkDay || 1031);
    const stage = Math.max(1, Math.min(5, Number(dst.stage || rs.stage || 1)));
    const playerName = String(dst.name || (WW.nickname && WW.nickname.get && WW.nickname.get()) || rs.playerName || '').trim();
    const unlockedVods = ui.vods && typeof ui.vods.unlockedList === 'function'
      ? ui.vods.unlockedList()
      : (Array.isArray(rs.unlockedVods) ? rs.unlockedVods.slice() : []);
    const intimacyOrder = (ui.intimacy && typeof ui.intimacy.ranks === 'function' ? ui.intimacy.ranks() : null)
      || rs.intimacyRanks || rs.intimacy_ranks || null;
    const pin1F = String(rs.pin1F || rs.doorPin || (ui.intimacy && ui.intimacy.pin1F && ui.intimacy.pin1F()) || '');
    const trueRoomCode = String((rs.trueRoom && rs.trueRoom.code) || rs.roomCode || '');
    const runSeed = String(rs.runSeed || dst.runId || randomSeedHex());
    const apexTainted = Boolean(rs.apexTainted || rs.apex_tainted || dst.apexTainted);
    return {
      runSeed,
      day,
      stage,
      playerName,
      unlockedVods,
      intimacyOrder,
      pin1F,
      trueRoomCode,
      apexTainted,
    };
  }

  async function saveSlot(i, opts = {}) {
    const idx = normSlotIdx(i);
    const slots = readSlots();
    const prev = slots[idx] || emptySlotRecord(idx);
    const cur = currentSessionSummary();
    try { if (WW.director && typeof WW.director.save === 'function') WW.director.save(); } catch (e) { /* ignore */ }
    const apexTainted = Boolean(prev.apexTainted || cur.apexTainted || opts.apexTainted);
    if (apexTainted && WW.runState && typeof WW.runState.patch === 'function') {
      WW.runState.patch({ apexTainted: true, apex_tainted: true });
    }
    const record = {
      sid: WW.api.getSid(),
      index: idx,
      slot: idx + 1,
      label: '存档位 ' + (idx + 1),
      empty: false,
      runSeed: cur.runSeed || prev.runSeed || randomSeedHex(),
      savedAt: Date.now(),
      day: cur.day,
      stage: cur.stage,
      playerName: cur.playerName,
      unlockedVods: cur.unlockedVods,
      intimacyOrder: cur.intimacyOrder,
      pin1F: cur.pin1F,
      trueRoomCode: cur.trueRoomCode,
      apexTainted,
      ending: (WW.director && WW.director.st && WW.director.st.ending) || '',
      storageSnap: collectSessionSnapshot(),
    };
    if(!await WW.api.checkpoint('save',idx+1)){
      ui.toast('剧情存档失败，请重试');
      return null;
    }
    slots[idx] = record;
    writeSlots(slots);
    setActiveSlotIdx(idx);
    if (openState && currentView === 'saves') renderPanel();
    if (!opts.silent && ui.toast) ui.toast(`已保存至 存档位 ${idx + 1}`);
    _.emit('launcher:saved', { slot: idx + 1, record });
    return record;
  }

  function applySnapshotToRuntime(record, opts = {}) {
    const snap = (record && record.storageSnap) || {};
    try {
      const toRemove = [];
      for (let i = 0; i < root.localStorage.length; i++) {
        const k = root.localStorage.key(i);
        if (!k || k === SLOTS_KEY || k === ACTIVE_SLOT_KEY) continue;
        if (k === 'momo_run_state' || k.startsWith('momo:') || k.startsWith('ww.')) toRemove.push(k);
      }
      for (const k of toRemove) root.localStorage.removeItem(k);
      for (const k of Object.keys(snap)) {
        if (snap[k] != null) root.localStorage.setItem(k, snap[k]);
      }
    } catch (e) { /* ignore */ }

    if (WW.runState && typeof WW.runState.patch === 'function') {
      const patch = {
        runSeed: record.runSeed || randomSeedHex(),
        apexTainted: !!record.apexTainted,
        apex_tainted: !!record.apexTainted,
      };
      if (record.intimacyOrder) {
        patch.intimacyRanks = record.intimacyOrder;
        patch.intimacy_ranks = record.intimacyOrder;
      }
      if (record.pin1F) {
        patch.pin1F = record.pin1F;
        patch.doorPin = record.pin1F;
      }
      if (Array.isArray(record.unlockedVods)) patch.unlockedVods = record.unlockedVods.slice();
      WW.runState.patch(patch);
    }

    if (ui.vods && typeof ui.vods.setUnlocked === 'function') {
      ui.vods.setUnlocked(record.unlockedVods || []);
    }
    if (ui.intimacy && typeof ui.intimacy.refresh === 'function') {
      ui.intimacy.refresh();
    }
    if (WW.director && WW.director.st) {
      if (record.playerName) WW.director.st.name = record.playerName;
      if (record.stage) WW.director.st.stage = record.stage;
      WW.director.st.apexTainted = !!record.apexTainted;
    }
    if (opts.reload) {
      const url = new URL(root.location.href);
      url.searchParams.set('skipHome', '1');
      root.location.href = url.toString();
    }
  }

  async function loadSlot(i, opts = {}) {
    const idx = normSlotIdx(i);
    const slots = readSlots();
    const record = slots[idx];
    if (!record || record.empty) {
      if (opts.startIfEmpty) return startFreshSlot(idx, opts);
      if (!opts.silent && ui.toast) ui.toast(`存档位 ${idx + 1} 为空，可在此新开一局`);
      return null;
    }
    const previous=WW.api.getSid();
    if(!record.sid){ui.toast('这个存档没有剧情记录');return null;}
    await WW.api.useSession(record.sid);
    if(!await WW.api.checkpoint('restore',idx+1)) {
      if(previous) await WW.api.useSession(previous);
      ui.toast('没有读到这份存档，请重试');
      return null;
    }
    // Mid-climax or dead-end rollback marks 纯白终章 taint per E20 one-shot rule
    const inClimaxOrDead = Boolean(
      opts.taintApex ||
      (WW.climax && (WW.climax.running || WW.climax.phase === 'dead_end')) ||
      (ui.endings && ui.endings.isDeadEnd && ui.endings.isDeadEnd()) ||
      Number(record.stage) >= 5
    );
    if (inClimaxOrDead && !record.apexTainted) {
      record.apexTainted = true;
      slots[idx] = record;
      writeSlots(slots);
    }
    setActiveSlotIdx(idx);
    applySnapshotToRuntime(record);
    _.emit('launcher:loaded', { slot:idx+1,record });
    sessionStorage.setItem('resume-story','1');
    if (WW.story.at) history.replaceState(null,'',location.pathname+'?dev');
    location.reload();
    return record;
  }

  async function startFreshSlot(i, opts = {}) {
    const idx = normSlotIdx(i);
    const slots = readSlots();
    const seed = randomSeedHex();
    await WW.api.createSlot(parseInt(seed, 16) || 20261213, idx + 1);

    // Clear active run keys so new slot starts 100% independent & untainted
    try {
      const toRemove = [];
      for (let kIdx = 0; kIdx < root.localStorage.length; kIdx++) {
        const k = root.localStorage.key(kIdx);
        if (!k || k === SLOTS_KEY || k === ACTIVE_SLOT_KEY) continue;
        if (k === 'momo_run_state' || k.startsWith('momo:') || k.startsWith('ww.')) toRemove.push(k);
      }
      for (const k of toRemove) root.localStorage.removeItem(k);
    } catch (e) { /* ignore */ }

    if (WW.runState && typeof WW.runState.resetForSeed === 'function') {
      WW.runState.reset(parseInt(seed,16), {resetTaints:true,slot:idx+1});
    } else if (WW.runState && typeof WW.runState.patch === 'function') {
      WW.runState.patch({
        runSeed: seed,
        apexTainted: false,
        apex_tainted: false,
        unlockedVods: [],
        exitedActors: [],
        watched_vod_0: false,
        qbox_solution_not_asked: true,
        door_1f_first_try: true,
        non_true_rooms_entered: 0,
      });
    }
    if (ui.vods && typeof ui.vods.setUnlocked === 'function') ui.vods.setUnlocked([]);
    if (ui.intimacy && typeof ui.intimacy.refresh === 'function') ui.intimacy.refresh();

    const freshSummary = currentSessionSummary();
    const record = {
      sid: WW.api.getSid(),
      index: idx,
      slot: idx + 1,
      label: '存档位 ' + (idx + 1),
      empty: false,
      runSeed: seed,
      savedAt: Date.now(),
      day: 1031,
      stage: 1,
      playerName: '',
      unlockedVods: [],
      intimacyOrder: freshSummary.intimacyOrder,
      pin1F: freshSummary.pin1F,
      trueRoomCode: freshSummary.trueRoomCode,
      apexTainted: false,
      ending: '',
      storageSnap: collectSessionSnapshot(),
    };
    slots[idx] = record;
    writeSlots(slots);
    setActiveSlotIdx(idx);
    if(WW.story?.current){
      sessionStorage.setItem('resume-story','1');
      location.reload();
      return record;
    }
    if (ui.endings && ui.endings.isOpen && ui.endings.isOpen()) ui.endings.close();
    closeLauncher();
    if (!opts.silent && ui.toast) ui.toast(`已在 存档位 ${idx + 1} 开启新自习记录`);
    _.emit('launcher:fresh', { slot: idx + 1, record });
    if (opts.reload) {
      const url = new URL(root.location.href);
      url.searchParams.set('skipHome', '1');
      root.location.href = url.toString();
    }
    return record;
  }

  function deleteSlot(i) {
    const idx = normSlotIdx(i);
    const slots = readSlots();
    slots[idx] = emptySlotRecord(idx);
    writeSlots(slots);
    if (openState && currentView === 'saves') renderPanel();
    if (ui.toast) ui.toast(`已清空 存档位 ${idx + 1}`);
    return slots[idx];
  }

  function markApexTainted(reason) {
    const idx = getActiveSlotIdx();
    const slots = readSlots();
    if (WW.runState && typeof WW.runState.patch === 'function') {
      WW.runState.patch({ apexTainted: true, apex_tainted: true, apexTaintReason: reason || 'reload' });
    }
    if (slots[idx] && !slots[idx].empty) {
      slots[idx].apexTainted = true;
      writeSlots(slots);
    }
  }

  // ---------------------------------------------------------------- Panorama Pixel Canvas
  function loadFirstAvailableImage(list, cb) {
    let idx = 0;
    const next = () => {
      if (idx >= list.length) { cb(null); return; }
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => cb(im);
      im.onerror = () => { idx++; next(); };
      im.src = _.asset ? _.asset(list[idx]) : list[idx];
    };
    next();
  }

  let assetsRequested = false;
  function ensurePanoImages() {
    if (assetsRequested) return;
    assetsRequested = true;
    loadFirstAvailableImage(NIGHT_CANDIDATES, (im) => { nightImg = im; });
    loadFirstAvailableImage(DUSK_CANDIDATES, (im) => { duskImg = im; });
  }

  function drawProceduralStudyRoom(ctx, tSec) {
    const pan = Math.sin(tSec * 0.14) * 28;
    // Warm rainy night study room fallback in pixel aesthetic
    const g = ctx.createLinearGradient(0, 0, 0, BUF_H);
    g.addColorStop(0, useDusk ? '#2b2229' : '#16141a');
    g.addColorStop(0.62, useDusk ? '#3c2c33' : '#221c22');
    g.addColorStop(1, '#141115');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, BUF_W, BUF_H);

    // Rainy window frame
    const wx = Math.round(92 - pan * 0.6);
    const wy = 34;
    ctx.fillStyle = useDusk ? '#394257' : '#1d2636';
    ctx.fillRect(wx, wy, 156, 118);
    ctx.strokeStyle = '#2d2529';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, wy, 156, 118);
    ctx.fillStyle = '#2d2529';
    ctx.fillRect(wx + 76, wy, 4, 118);
    ctx.fillRect(wx, wy + 58, 156, 4);

    // Distant apartment window lights outside
    ctx.fillStyle = 'rgba(238, 194, 132, 0.35)';
    ctx.fillRect(wx + 22, wy + 28, 8, 6);
    ctx.fillRect(wx + 112, wy + 40, 10, 6);
    ctx.fillRect(wx + 98, wy + 78, 7, 5);

    // Bookshelf silhouette on right
    const bx = Math.round(292 - pan * 0.85);
    ctx.fillStyle = '#261f23';
    ctx.fillRect(bx, 28, 120, 178);
    const bookColors = ['#6b4a56', '#4d5d6e', '#7c6552', '#5b4b59', '#835b68'];
    for (let row = 0; row < 3; row++) {
      const sy = 44 + row * 48;
      ctx.fillStyle = '#1a1518';
      ctx.fillRect(bx + 6, sy + 28, 108, 5);
      for (let k = 0; k < 11; k++) {
        ctx.fillStyle = bookColors[(row * 3 + k) % bookColors.length];
        const bh = 18 + ((k * 7 + row) % 9);
        ctx.fillRect(bx + 10 + k * 9, sy + 28 - bh, 7, bh);
      }
    }

    // Desk surface
    ctx.fillStyle = '#33272b';
    ctx.fillRect(0, 188, BUF_W, 73);
    ctx.fillStyle = '#47363c';
    ctx.fillRect(0, 186, BUF_W, 4);

    // Open notebook & cocoa mug
    const dx = Math.round(176 - pan);
    ctx.fillStyle = '#efe8ea';
    ctx.fillRect(dx, 196, 86, 32);
    ctx.fillStyle = '#cbbec3';
    ctx.fillRect(dx + 42, 196, 2, 32);
    ctx.fillStyle = '#b47b8a';
    ctx.fillRect(dx + 108, 184, 16, 18);

    // Desk lamp on left-center
    const lx = Math.round(138 - pan);
    ctx.fillStyle = '#4a3d42';
    ctx.fillRect(lx, 184, 24, 5);
    ctx.fillRect(lx + 9, 142, 4, 42);
    ctx.fillStyle = '#705861';
    ctx.fillRect(lx + 4, 132, 26, 12);
  }

  let lastFrameMs = 0;
  function renderPanoFrame(nowMs) {
    if (!openState || !canvasEl) { rafId = 0; return; }
    if (lastFrameMs && (nowMs - lastFrameMs) < 40) { rafId = root.requestAnimationFrame(renderPanoFrame); return; }
    const dt = lastFrameMs ? Math.min(0.1, (nowMs - lastFrameMs) / 1000) : 0.041;
    lastFrameMs = nowMs;
    const tSec = nowMs * 0.001;

    const srcImg = (useDusk && duskImg) ? duskImg : (nightImg || duskImg);
    offCtx.imageSmoothingEnabled = false;

    if (srcImg && srcImg.naturalWidth > 0 && srcImg.naturalHeight > 0) {
      const iw = srcImg.naturalWidth;
      const ih = srcImg.naturalHeight;
      // Gentle Minecraft-style panoramic camera sweep & subtle vertical pitch
      const zoom = 1.24;
      const cropW = iw / zoom;
      const cropH = Math.min(ih, cropW * (BUF_H / BUF_W));
      const actualCropW = Math.min(iw, cropH * (BUF_W / BUF_H));
      const maxPanX = Math.max(0, iw - actualCropW);
      const maxPanY = Math.max(0, ih - cropH);
      const u = 0.5 + 0.5 * Math.sin(tSec * 0.11);
      const v = 0.5 + 0.36 * Math.sin(tSec * 0.07 + 0.9);
      const sx = maxPanX * u;
      const sy = maxPanY * v;
      offCtx.drawImage(srcImg, sx, sy, actualCropW, cropH, 0, 0, BUF_W, BUF_H);
    } else {
      drawProceduralStudyRoom(offCtx, tSec);
    }

    // Subtle rain streaks in pixel buffer
    offCtx.strokeStyle = useDusk ? 'rgba(232, 216, 224, 0.22)' : 'rgba(206, 218, 236, 0.20)';
    offCtx.lineWidth = 1;
    for (let i = 0; i < rainDrops.length; i++) {
      const r = rainDrops[i];
      r.y += r.spd * dt;
      r.x -= r.spd * 0.16 * dt;
      if (r.y > BUF_H + 10) { r.y = -r.len; r.x = (r.x + BUF_W * 0.37 + i * 19) % BUF_W; }
      if (r.x < -10) r.x += BUF_W + 10;
      offCtx.globalAlpha = r.alpha;
      offCtx.beginPath();
      offCtx.moveTo(Math.round(r.x), Math.round(r.y));
      offCtx.lineTo(Math.round(r.x - 2), Math.round(r.y + r.len));
      offCtx.stroke();
    }
    offCtx.globalAlpha = 1;

    // Warm desk-lamp breathing glow + atmospheric vignette
    const breathe = 0.20 + 0.06 * Math.sin(tSec * 1.45);
    const lampX = BUF_W * (0.44 - 0.06 * Math.sin(tSec * 0.11));
    const lampY = BUF_H * 0.62;
    const lg = offCtx.createRadialGradient(lampX, lampY, 6, lampX, lampY, BUF_W * 0.44);
    lg.addColorStop(0, `rgba(255, 206, 158, ${breathe.toFixed(3)})`);
    lg.addColorStop(0.48, `rgba(224, 156, 146, ${(breathe * 0.35).toFixed(3)})`);
    lg.addColorStop(1, 'rgba(20, 14, 18, 0)');
    offCtx.fillStyle = lg;
    offCtx.fillRect(0, 0, BUF_W, BUF_H);

    const vg = offCtx.createRadialGradient(BUF_W * 0.5, BUF_H * 0.5, BUF_W * 0.22, BUF_W * 0.5, BUF_H * 0.5, BUF_W * 0.68);
    vg.addColorStop(0, 'rgba(16, 12, 15, 0.08)');
    vg.addColorStop(1, 'rgba(12, 9, 12, 0.66)');
    offCtx.fillStyle = vg;
    offCtx.fillRect(0, 0, BUF_W, BUF_H);

    // Blit 2x nearest-neighbor (512x288) and let browser bilinear CSS cover give soft pixel-art defocus at 0 GPU shader cost
    const OUT_W = BUF_W * 2;
    const OUT_H = BUF_H * 2;
    if (canvasEl.width !== OUT_W || canvasEl.height !== OUT_H) {
      canvasEl.width = OUT_W;
      canvasEl.height = OUT_H;
    }
    const dstCtx = canvasEl.getContext('2d', { alpha: false });
    if (dstCtx) {
      dstCtx.imageSmoothingEnabled = false;
      dstCtx.drawImage(offCanvas, 0, 0, OUT_W, OUT_H);
    }

    rafId = root.requestAnimationFrame(renderPanoFrame);
  }

  function startLoop() {
    ensurePanoImages();
    if (!rafId) {
      lastFrameMs = 0;
      rafId = root.requestAnimationFrame(renderPanoFrame);
    }
  }

  function stopLoop() {
    if (rafId) {
      root.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // ---------------------------------------------------------------- Foreground Views
  function fmtSaveTime(ms) {
    if (!ms) return '尚未写入';
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function stageLabel(stage, ending) {
    if (ending === 'APEX') return '终局 · 光荣的进化';
    if (ending === 'C') return '终局 · 意义的荒原';
    if (ending === 'B') return '终局 · 正在输入';
    if (ending === 'A') return '终局 · 一直都在';
    const s = Number(stage || 1);
    const map = { 1: '初入晚自习', 2: '雨夜伴读', 3: '旧档残影', 4: '暗房冲印', 5: '第1031夜' };
    return map[s] || '伴读中';
  }

  let slotBusy = false;
  async function slotAction(button, action) {
    if (slotBusy) return;
    if (!navigator.onLine) { ui.toast('网络断了，连上后再试吧。'); return; }
    slotBusy = true;
    button.disabled = true;
    try { await action(); }
    catch (e) { console.warn('存档操作失败', e.name); ui.toast('没连上，稍后再试吧。'); }
    finally { slotBusy = false; button.disabled = false; }
  }

  function enterLiveRoom() {
    if (slotBusy) return;
    closeLauncher();
    try {
      if (WW.audio && typeof WW.audio.unlock === 'function') WW.audio.unlock();
    } catch (e) { /* ignore */ }
    _.emit('launcher:enter');
  }

  function renderHomeMenu() {
    const activeIdx = getActiveSlotIdx();
    const slots = readSlots();
    const filledCount = slots.filter((s) => !s.empty).length;
    const activeRec = slots[activeIdx];

    const box = el('div', { class: 'lh-card lh-home-card' },
      el('div', { class: 'lh-badge-row' },
        el('span', { class: 'lh-live-pill' }, el('i', { class: 'lh-dot' }), el('span', { text: '21:00 晚自习' })),
        el('button', {
          type: 'button',
          class: 'lh-mood-btn',
          title: '切换黄昏 / 夜雨窗景',
          html: icon('clock') + `<span>${useDusk ? '黄昏窗景' : '夜雨窗景'}</span>`,
          onclick: () => { useDusk = !useDusk; renderPanel(); },
        })
      ),
      el('div', { class: 'lh-brand-head' },
        el('img', { class: 'lh-av', src: _.avatarUrl('her'), alt: '' }),
        el('div', { class: 'lh-titles' },
          el('h1', { class: 'lh-title', text: '寞寞的自习室' }),
          el('p', { class: 'lh-sub', text: '雨夜陪伴自习 · 21:00' })
        )
      ),
      el('div', { class: 'lh-menu-actions' },
        el('button', {
          type: 'button',
          class: 'lh-btn lh-btn-primary',
          id: 'launcher-enter-btn',
          html: icon('play') + '<span>进入自习室</span>',
          onclick: enterLiveRoom,
        }),
        el('button', {
          type: 'button',
          class: 'lh-btn',
          id: 'launcher-saves-btn',
          html: icon('save') + `<span>读取 / 管理存档（6 个独立存档位）</span><small class="lh-count tnum">${filledCount}/6</small>`,
          onclick: () => { currentView = 'saves'; renderPanel(); },
        }),
        el('button', {
          type: 'button',
          class: 'lh-btn',
          id: 'launcher-settings-btn',
          html: icon('shield') + '<span>设置与隐私说明</span>',
          onclick: () => { currentView = 'settings'; renderPanel(); },
        })
      ),
      el('div', { class: 'lh-foot-meta' },
        el('span', {
          text: activeRec && !activeRec.empty
            ? `当前槽位：存档位 ${activeIdx + 1} · 第 ${activeRec.day || 1031} 天 · ${stageLabel(activeRec.stage, activeRec.ending)}`
            : `当前槽位：存档位 ${activeIdx + 1} · 新自习会话`,
        }),
        el('span', { class: 'lh-ver tnum', text: 'MOMO STUDY ROOM' })
      )
    );
    return box;
  }

  function renderSavesPanel() {
    const slots = readSlots();
    const activeIdx = getActiveSlotIdx();

    const grid = el('div', { class: 'lh-slots-grid' });
    slots.forEach((s, idx) => {
      const isAct = idx === activeIdx;
      const card = el('div', {
        class: 'lh-slot' + (s.empty ? ' is-empty' : '') + (isAct ? ' is-active' : '') + (s.apexTainted ? ' is-tainted' : ''),
        'data-slot': String(idx + 1),
      });

      const head = el('div', { class: 'lhs-head' },
        el('span', { class: 'lhs-num tnum', text: s.label }),
        isAct ? el('span', { class: 'lhs-tag is-cur', text: '当前使用' }) : null,
        !s.empty
          ? el('span', {
              class: 'lhs-tag ' + (s.apexTainted ? 'is-taint' : 'is-pure'),
              text: s.apexTainted ? '已回档' : '一镜到底',
            })
          : el('span', { class: 'lhs-tag', text: '空白槽位' })
      );

      const body = s.empty
        ? el('div', { class: 'lhs-body is-empty-body' },
            el('p', { class: 'lhs-empty-tx', text: '独立随机种子与亲密度排位将在开启时生成' })
          )
        : el('div', { class: 'lhs-body' },
            el('div', { class: 'lhs-main-line' },
              el('b', { text: s.playerName ? `同桌：${s.playerName}` : '未署名访客' }),
              el('span', { class: 'tnum', text: `第 ${s.day || 1031} 天` })
            ),
            el('div', { class: 'lhs-sub-line' },
              el('span', { text: stageLabel(s.stage, s.ending) }),
              el('span', { class: 'tnum', text: `回放解锁 ${(s.unlockedVods || []).length}/4` })
            ),
            el('div', { class: 'lhs-seed-line tnum' },
              el('span', { text: `SEED #${String(s.runSeed || '').slice(0, 8).toUpperCase()}` }),
              el('time', { text: fmtSaveTime(s.savedAt) })
            )
          );

      const acts = el('div', { class: 'lhs-actions' },
        el('button', {
          type: 'button',
          class: 'btn btn-primary lhs-btn',
          text: s.empty ? '在此槽新开' : '读取存档',
          onclick: e => slotAction(e.currentTarget, () => s.empty ? startFreshSlot(idx) : loadSlot(idx)),
        }),
        el('button', {
          type: 'button',
          class: 'btn lhs-btn',
          text: '存入当前',
          onclick: e => slotAction(e.currentTarget, () => saveSlot(idx)),
        }),
        !s.empty
          ? el('button', {
              type: 'button',
              class: 'btn btn-ghost lhs-btn lhs-del',
              title: '清空此存档位',
              text: '清空',
              onclick: () => { if (!slotBusy) deleteSlot(idx); },
            })
          : null
      );

      card.append(head, body, acts);
      grid.append(card);
    });

    return el('div', { class: 'lh-card lh-wide-card' },
      el('div', { class: 'lh-subhead' },
        el('button', {
          type: 'button',
          class: 'btn btn-ghost lh-back-btn',
          html: icon('chev-l') + '<span>返回标题</span>',
          onclick: () => { currentView = 'home'; renderPanel(); },
        }),
        el('div', { class: 'lh-subhead-tx' },
          el('h2', { text: '读取 / 管理存档（6 个独立存档位）' }),
          el('p', { text: '每个存档位独立保存当前自习进度与房间状态；中途读档会留下回档记录。' })
        ),
        el('button', {
          type: 'button',
          class: 'btn lh-enter-mini',
          html: icon('play') + '<span>返回直播间</span>',
          onclick: enterLiveRoom,
        })
      ),
      grid
    );
  }

  function renderSettingsPanel() {
    const bgmOn = _.get('launcherBgm', true) !== false;
    const rainOn = _.get('launcherRain', true) !== false;
    const safeOn = Boolean((ui.live && ui.live.isSafeMode && ui.live.isSafeMode()) || _.get('safeMode', false));

    const makeToggleRow = (title, desc, checked, onChange) => {
      const inp = el('input', { type: 'checkbox' });
      inp.checked = checked;
      inp.addEventListener('change', () => onChange(inp.checked));
      return el('label', { class: 'lh-toggle-row' },
        el('div', { class: 'lht-tx' },
          el('b', { text: title }),
          el('span', { text: desc })
        ),
        inp,
        el('span', { class: 'sw', 'aria-hidden': 'true' })
      );
    };

    return el('div', { class: 'lh-card lh-wide-card lh-settings-card' },
      el('div', { class: 'lh-subhead' },
        el('button', {
          type: 'button',
          class: 'btn btn-ghost lh-back-btn',
          html: icon('chev-l') + '<span>返回标题</span>',
          onclick: () => { currentView = 'home'; renderPanel(); },
        }),
        el('div', { class: 'lh-subhead-tx' },
          el('h2', { text: '设置与隐私说明' }),
          el('p', { text: '音频环境偏好与浏览器权限透明披露' })
        )
      ),
      el('div', { class: 'lh-toggles' },
        makeToggleRow('自习室钢琴与轻音乐', '开启直播间伴读背景钢琴曲循环', bgmOn, (v) => {
          _.set('launcherBgm', v);
          try { if (WW.audio && WW.audio.music) { if (v) WW.audio.music.resume?.(); else WW.audio.music.stop?.(); } } catch (e) { /* ignore */ }
        }),
        makeToggleRow('窗外夜雨环境音', '开启窗外细雨与房间环境底噪', rainOn, (v) => {
          _.set('launcherRain', v);
          try { if (WW.audio && typeof WW.audio.setRain === 'function') WW.audio.setRain(v); } catch (e) { /* ignore */ }
        }),
        makeToggleRow('减少画面闪烁（温和模式）', '减弱后期故障噪点与强对比闪烁效果', safeOn, (v) => {
          _.set('safeMode', v);
          WW.safeMode = v;
          doc.documentElement.classList.toggle('safe-mode', v);
          if (ui.live && typeof ui.live.setSafeMode === 'function') ui.live.setSafeMode(v);
        })
      ),
      el('div', { class: 'lh-privacy-box', role: 'note', 'aria-label': '摄像头权限安全声明' },
        el('div', { class: 'lhp-head' },
          el('span', { class: 'lhp-ic', html: icon('camera-off') }),
          el('strong', { text: '浏览器摄像头权限隐私与安全声明' })
        ),
        el('p', {
          text: '本作品在后期演出中可能申请一次浏览器摄像头权限以配合剧情表现；即使点击允许，页面也会在接通瞬间立即关闭摄像头，绝不开启画面预览，也绝不采集、录制、保存或上传任何影像。点击拒绝同样可以正常体验完整剧情。',
        }),
        el('p', {
          class: 'lhp-sub',
          text: '全部存档与自习记录仅保存在您本地浏览器的 localStorage 中，可随时在存档管理或页脚一键清除。',
        })
      ),
      el('div', { class: 'lh-settings-foot' },
        el('button', {
          type: 'button',
          class: 'btn btn-primary',
          html: icon('check') + '<span>确认并进入自习室</span>',
          onclick: enterLiveRoom,
        })
      )
    );
  }

  function renderPanel() {
    if (!panelHost) return;
    panelHost.innerHTML = '';
    if (currentView === 'saves') panelHost.append(renderSavesPanel());
    else if (currentView === 'settings') panelHost.append(renderSettingsPanel());
    else panelHost.append(renderHomeMenu());
  }

  function ensureDom() {
    if (rootEl && rootEl.isConnected) return rootEl;
    canvasEl = el('canvas', { id: 'launcher-pano', class: 'launcher-pano', 'aria-hidden': 'true' });
    panelHost = el('div', { class: 'launcher-fg' });
    rootEl = el('section', {
      id: 'launcher-home',
      class: 'launcher-home',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': '寞寞的自习室 · 标题与存档',
      hidden: true,
    },
      el('div', { class: 'launcher-bg-wrap' }, canvasEl, el('div', { class: 'launcher-scrim' })),
      panelHost
    );
    doc.body.append(rootEl);
    doc.addEventListener('keydown', (e) => {
      if (!openState) return;
      if (e.key === 'Escape') {
        if (currentView !== 'home') { currentView = 'home'; renderPanel(); }
        else closeLauncher();
      }
    });
    return rootEl;
  }

  function openLauncher(view = 'home') {
    ensureDom();
    currentView = ['home', 'saves', 'settings'].includes(view) ? view : 'home';
    openState = true;
    rootEl.hidden = false;
    doc.documentElement.classList.add('launcher-open');
    try { if (WW.stage) { WW.stage._manual?.(true); WW.stage.pause?.(true); } } catch (e) { /* ignore */ }
    renderPanel();
    startLoop();
    _.emit('launcher:open', { view: currentView });
    return true;
  }

  function closeLauncher() {
    if (!rootEl) { openState = false; return false; }
    openState = false;
    rootEl.hidden = true;
    doc.documentElement.classList.remove('launcher-open');
    stopLoop();
    try { if (WW.stage) { WW.stage._manual?.(false); WW.stage.pause?.(false); } } catch (e) { /* ignore */ }
    _.emit('launcher:close');
    return true;
  }

  ui.launcher = {
    open: openLauncher,
    close: closeLauncher,
    isOpen: () => openState,
    slots: readSlots,
    activeSlot: () => getActiveSlotIdx() + 1,
    saveSlot,
    loadSlot,
    startFreshSlot,
    deleteSlot,
    markApexTainted,
  };

  // Initial entry check
  function bootLauncher() {
    ensureDom();
    if (sessionStorage.getItem('resume-story')) {sessionStorage.removeItem('resume-story');return;}
    if (!shouldAutoBypass()) {
      openLauncher('home');
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', bootLauncher, { once: true });
  else bootLauncher();
})(window);
