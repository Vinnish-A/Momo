// 暂停、静音和长时间离开分别计数。每种操作只清自己的记录。
(() => {
  'use strict';
  const { WW } = window, doc = document;
  const {later:setTimeout, cancel:clearTimeout} = WW.clock;
  const scene = () => WW.story.current;
  const controls = () => WW.ui.live.controls.state();
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = () => !doc.hidden && doc.hasFocus();
  const signal = phase => WW.bus.emit('meta:controls-rage', {phase});
  const kinds = ['pause','mute','away'];
  const last = new Map();
  let frozen = false, playing = false, pending = false;
  let stillFrame = false;
  let prepared, retry;
  function schedule(delay) {
    clearTimeout(retry);
    retry = setTimeout(dispatch,delay);
  }
  const finalKind = () => kinds.find(k => WW.director.st.controlCounts[k] >= 8);
  const due = () => !!finalKind();
  const warning = () => kinds.find(k => WW.director.st.controlCounts[k] === 7 && !WW.director.st.said['warn:'+k]);
  function inRoom() {
    const d = WW.director, s = scene();
    return !!(s?.controls_available && d.st.name && !s.away && !s.ending && !d.hold &&
      !d.kicking && !d.herAway && !d.gameOn && !d.clipOpen && !d.modalOpen &&
      !WW.climax.running && !WW.games?.running && !WW.ui.launcher.isOpen() &&
      doc.body.classList.contains('route-live'));
  }

  function warm() {
    WW.audio.preload(['scream','knock_hit','thump_low']);
    if (!WW.safeMode && !prepared) {
      prepared = import('./eighth.js').then(async film => ({film, blob:await film.prepare()}))
        .catch(e => { console.warn('近景载入失败，保留拍桌演出', e); prepared = null; return null; });
    }
  }

  function note(kind) {
    const now = WW.clock.gameNow();
    if (playing || due() || !inRoom() || now-(last.get(kind) ?? -Infinity) < 2000) return;
    last.set(kind,now);
    const d = WW.director, n = ++d.st.controlCounts[kind];
    d.save();
    const row = scene().control_reactions[n];
    const response = typeof row === 'string' ? row : row?.[kind];
    WW.bus.emit('meta:control', {n,kind,response});
    if (n >= 5) warm();
    if (response === 'warn' || response === 'freeze') {
      schedule(1100);
    }
    return response;
  }

  // 让静音时拉回音量、暂停时按播放的动作先收手。第八次由她按停画面。
  async function dispatch() {
    if (pending || playing) return;
    const st = WW.director.st;
    const kind = finalKind() || warning();
    if (!kind) return;
    if (inRoom() && visible() && !scene().active) {
      if (due() && WW.stage.frameInfo().shot === 'hand') WW.ui.live.setCam('main');
      if (due() && controls().paused && WW.action.busy()) await WW.stage.freeForPlayer();
      if (controls().muted) WW.volume.restoreForControl(due() ? 'freeze' : 'warn');
    }
    if (!inRoom() || !visible() || scene().active || WW.action.busy() ||
        WW.volume.busy() || WW.director.herStaring || WW.stage.buffering ||
        (!due() && controls().paused)) {
      if (!scene()?.ending && !scene()?.away && scene()?.control_lines) schedule(300);
      return;
    }
    pending = true;
    try {
      if (due()) {
        await WW.story.controls();
      } else {
        const valid = () => !due() && scene()?.control_lines && !WW.director.kicking && !controls().paused;
        const warn = WW.voice.prepareControl(scene().control_lines.avoid);
        WW.stage.gaze('camera',{hold:4800,blink:false});
        await warn({close:true,valid,waitMs:2300});
        if (valid()) {
          st.said['warn:'+kind] = true;
          WW.director.save();
          WW.bus.emit('meta:control-warning', {kind});
        }
      }
    } finally {
      pending = false;
      if ((due() || warning()) && !playing && !scene()?.kick.cause) schedule(500);
    }
  }

  // 叫名字要趁玩家还在别的标签页。浏览器挂起定时器时，回来只补记一次。
  let trip;
  function recordAway() {
    trip.recorded = true;
    trip.response = note('away');
    if (trip.response === 'call') WW.voice.name({background:true,close:true,valid:inRoom});
  }
  WW.bus.on('meta:away', ({pip}) => {
    clearTimeout(trip?.timer);
    trip = null;
    if (pip || controls().paused || !inRoom()) return;
    trip = {timer:setTimeout(() => { if (doc.hidden) recordAway(); },WW.haunt.awayGrace)};
  });
  function finishAway(awayMs,pip) {
    if (!trip) return;
    clearTimeout(trip.timer);
    if (!pip && !controls().paused && awayMs >= WW.haunt.awayGrace) {
      if (!trip.recorded) recordAway();
      if (trip.response === 'stare') WW.stage.gaze('camera',{hold:6200,blink:false,snap:true});
    }
    trip = null;
  }
  WW.bus.on('story:node', () => {
    if ((due() || warning()) && !scene()?.kick.cause && !playing) schedule(900);
  });

  async function before(response,valid,tap) {
    if (response === 'look') {
      await WW.action.perform({id:'glance_camera',args:{controlLook:true,valid}},{source:'controls'});
    } else if (response === 'ear' || response === 'glass') {
      const id = response === 'ear' ? 'player_mute_tap' : 'player_pause_stare';
      const result = await WW.action.perform({id,args:{valid,tap}},{source:'controls'});
      if (result.error) console.error('播放器前奏失败',id,result.error);
    }
  }
  function whisper() {
    if (inRoom()) return WW.voice.prepareControl(scene().control_lines.whisper)({close:true,valid:inRoom,waitMs:2300});
  }

  // 只取第八张最后冲出播放器的近镜头。先解码第一帧，掌根落下时不能再等网络。
  async function closeUp() {
    const take = !WW.safeMode && await prepared;
    if (!take) return null;
    const video = doc.createElement('video');
    video.className = 'eighth-take';
    video.playsInline = true;
    video.disablePictureInPicture = video.disableRemotePlayback = true;
    video.dataset.hit = '1';
    const url = URL.createObjectURL(take.blob);
    try {
      await new Promise((resolve,reject) => {
        const timeout = window.setTimeout(()=>reject(Error('近镜头解码超时')), 3500);
        video.onloadedmetadata = () => { video.currentTime = 275/30; };
        video.onseeked = () => { window.clearTimeout(timeout); resolve(); };
        video.onerror = () => { window.clearTimeout(timeout); reject(video.error); };
        video.src = url;
      });
    } catch (error) {
      console.warn('无法解码冲击镜头',error);
      URL.revokeObjectURL(url);
      return null;
    }
    const sound = WW.audio.started ? WW.audio.mediaFx(video,{impact:true}) : null;
    if (!sound) video.muted = true;
    return {video, watch:take.film.watchFrames, release() {
      video.pause();
      sound?.disconnect();
      URL.revokeObjectURL(url);
    }};
  }

  function position(el, x, y) {
    const r = doc.getElementById('player').getBoundingClientRect();
    el.style.left = r.left+x*r.width+'px';
    el.style.top = r.top+y*r.height+'px';
  }
  async function impact(take) {
    const safe = !!WW.safeMode;
    // 掌根拍在她那边的木桌上。留出一拍看她低头，再让脸冲出直播框。
    WW.audio.deskSlam();
    signal('hit');
    await holdView(780);
    const layer = doc.createElement('div');
    layer.className = 'controls-impact';
    const abort = new AbortController();
    let stop;
    try {
      doc.body.append(layer);
      signal('haunt');
      if (!take || safe) {
        if (safe) WW.audio.sfx('thump_low',{bus:'fx',gain:-4});
        else WW.audio.scream({ms:1200,gain:2});
        await holdView(safe ? 600 : 1200);
        return;
      }
      const {video} = take;
      layer.prepend(video);
      const grain = doc.createElement('div');
      grain.className = 'eighth-grain';
      video.after(grain);
      stop = take.watch(video);
      await new Promise((resolve,reject) => {
        video.onended = resolve;
        video.onerror = () => reject(video.error);
        const sync = () => {
          if (!visible()) video.pause();
          else if (video.paused && !video.ended) video.play().catch(e=>{ if(e.name!=='AbortError') reject(e); });
        };
        for (const type of ['blur','focus','visibilitychange']) {
          (type==='visibilitychange'?doc:window).addEventListener(type,sync,{signal:abort.signal});
        }
        sync();
      });
    } catch (error) {
      console.warn('冲击近景未播完',error);
      WW.audio.scream({ms:1000});
      await WW.ui.live.sleep(1000);
    } finally {
      WW.outside.cover();
      abort.abort();
      stop?.();
      layer.remove();
    }
  }

  // 只数前台真正看得到的时间。标签页切走或失焦，回来的第一帧不补进度。
  function holdView(ms, update) {
    return new Promise(resolve => {
      let last, elapsed = 0;
      function frame(t) {
        if (visible()) {
          if (last !== undefined) elapsed += Math.min(100,t-last);
          last = t;
          update?.(Math.min(1,elapsed/ms));
        } else last=undefined;
        if (elapsed < ms) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // 暂停标志朝向屏幕里面。她从背面按下，玻璃边沿翻过来，落在整个浏览器的中央。
  function reversePause(x,y) {
    const overlay = doc.createElement('div');
    overlay.className = 'control-pause-view';
    overlay.setAttribute('aria-hidden','true');
    const key = doc.createElement('div');
    key.className = 'control-reverse-pause';
    key.append(doc.createElement('i'),doc.createElement('i'));
    overlay.append(key);
    doc.body.append(overlay);
    const r=doc.getElementById('player').getBoundingClientRect();
    const dx=r.left+r.width*x-innerWidth/2, dy=r.top+r.height*y-innerHeight/2;
    const reduced=WW.safeMode;
    const animate = k => {
      const h=reduced ? 0 : Math.pow(1-Math.min(1,k*6),3);
      key.style.transform='translate('+dx*h+'px,'+dy*h+'px) perspective(950px) rotateY('+(180-64*h)+'deg) scale('+(1-.76*h)+')';
      overlay.style.opacity=String(Math.min(1,k*25));
    };
    animate(0);
    return {overlay,animate};
  }

  async function play(s) {
    playing = true;
    const d = WW.director, ui = WW.ui.live;
    const kind = finalKind();
    d.kicking = true;
    warm();
    const say = WW.voice.prepareControl(s.control_lines.button);
    const player = doc.getElementById('player');
    const mark = doc.createElement('div');
    mark.className = 'control-contact';
    const lock = new AbortController();
    const stopInput = e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation(); };
    const options = {capture:true,signal:lock.signal};
    let hit, take, pauseView;
    const resume = () => { if (controls().paused) ui.paused(false,'momo'); };
    const speak = async () => {
      signal('speak');
      await say({close:true,waitMs:1800});
    };
    const touch = async ({x,y}) => {
      frozen = stillFrame = true;
      doc.documentElement.classList.add('controls-frozen');
      ui.danmaku.freeze();
      position(mark,x,y);
      doc.body.append(mark);
      WW.fx.hushForget();
      WW.audio.glitch('freeze',780);
      WW.audio.cut('silence');
      pauseView = reversePause(x,y);
      signal('freeze');
      await holdView(2350,pauseView.animate);
      await holdView(450,k=>{ pauseView.overlay.style.opacity=String(1-k); });
      pauseView.overlay.remove();
      stillFrame = false;
      mark.remove();
    };
    const slam = () => { hit = impact(take); };
    try {
      signal('start');
      take = await closeUp();
      while (!visible()) await sleep(100);
      if (doc.fullscreenElement) await doc.exitFullscreen();
      player.scrollIntoView({block:'nearest',behavior:'instant'});
      doc.documentElement.classList.add('controls-locked');
      for (const event of ['keydown','keyup','pointerdown','click','beforeinput']) window.addEventListener(event,stopInput,options);
      resume();
      await WW.action.settled();
      const result = await WW.action.perform({id:'player_control_rebuke',args:{speak,touch,slam}},{source:'controls'});
      if (!hit) throw Error(result.error || '手掌没有落到桌面');
      await hit;
    } finally {
      resume();
      lock.abort();
      if (frozen) ui.danmaku.clear(0);
      take?.release();
      stillFrame = false;
      pauseView?.overlay.remove();
      mark.remove();
      doc.documentElement.classList.remove('controls-locked','controls-frozen');
      ui.setMic(false);
      frozen = playing = false;
      if (kind) {
        d.st.controlCounts[kind] = 0;
        delete d.st.said['warn:'+kind];
      }
      d.save();
    }
    signal('black');
  }
  WW.controlHorror = {note,finishAway,before,whisper,play,due,get frozen(){return frozen;},get still(){return stillFrame;}};
})();
