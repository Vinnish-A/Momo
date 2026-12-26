// 第八张。快门、尖啸和冲击都在同一条录音里，页面只按实际放出的画格切机位。
let film;
export function prepare() {
  return film ||= fetch('/motions/fixtures/eighth/take.mp4', {signal: AbortSignal.timeout(15000)})
    .then(response => {
      if (!response.ok) throw Error('第八张 HTTP ' + response.status);
      return response.blob();
    }).catch(error => { film = null; throw error; });
}

export function watchFrames(video, onHit) {
  let callback;
  function present(time) {
    const frame = Math.round(time * 30);
    if (frame < 275) return;
    const hit = frame < 286 ? '1' : frame < 301 ? '2' : '3';
    if (hit === video.dataset.hit) return;
    video.dataset.hit = hit;
    onHit?.(+hit - 1);
  }
  function next() {
    if (video.requestVideoFrameCallback) {
      callback = video.requestVideoFrameCallback((_, meta) => {
        present(meta.mediaTime);
        next();
      });
    } else {
      callback = requestAnimationFrame(() => {
        present(video.currentTime);
        next();
      });
    }
  }
  next();
  return () => {
    if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
  };
}

export async function play(blob, onHit) {
  const { WW } = window;
  const player = document.getElementById('player');
  const layer = document.createElement('div');
  layer.className = 'eighth-layer';
  layer.setAttribute('aria-hidden', 'true');
  const video = document.createElement('video');
  video.className = 'eighth-take';
  video.playsInline = true;
  video.disablePictureInPicture = video.disableRemotePlayback = true;
  const grain = document.createElement('div');
  grain.className = 'eighth-grain';
  // 保留这场直播自己的角标。镜头冲出播放器的那一帧才一起撤掉。
  for (const badge of player.querySelectorAll(':scope > .ov-badge, :scope > .ov-right')) {
    grain.append(badge.cloneNode(true));
  }
  layer.append(video, grain);

  // 视频始终挂在同一层。冲出直播框时移动 DOM 会让浏览器把声音也停掉。
  function fit() {
    if (video.dataset.hit) return;
    const r = player.getBoundingClientRect();
    const visible = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
    const docked = r.width > 0 && visible >= r.height * .75;
    const w = docked ? r.width : Math.min(innerWidth, innerHeight * 16/9);
    const h = docked ? r.height : w * 9/16;
    Object.assign(layer.style, {
      left: (docked ? r.left : (innerWidth-w)/2) + 'px',
      top: (docked ? r.top : (innerHeight-h)/2) + 'px',
      width: w + 'px', height: h + 'px',
      borderRadius: docked ? getComputedStyle(player).borderRadius : '0'
    });
  }
  let done, fail;
  const ended = new Promise((resolve, reject) => { done = resolve; fail = reject; });
  const held = () => document.hidden || !document.hasFocus() || WW.ui.live.isPaused();
  function sync() {
    if (video.ended) return;
    layer.classList.toggle('paused', player.classList.contains('is-paused'));
    if (held()) video.pause();
    else if (video.paused) video.play().catch(error => {
      if (error.name !== 'AbortError') fail(error);
    });
  }
  const src = URL.createObjectURL(blob);
  const stop = watchFrames(video, onHit);
  const off = ['player:held','player:resumed'].map(key => WW.bus.on(key, sync));
  const resize = new ResizeObserver(fit);
  let sound;
  try {
    video.onended = done;
    video.onerror = () => fail(video.error);
    video.onplaying = () => {
      WW.audio.cut('silence');
      WW.stage.hiccup(Infinity);
      layer.hidden = false;
    };
    video.src = src;
    if (WW.audio.started) sound = WW.audio.mediaFx(video);
    else video.muted = true;
    layer.hidden = true;
    document.body.append(layer);
    fit();
    resize.observe(player);
    window.addEventListener('scroll', fit, true);
    window.addEventListener('resize', fit);
    window.addEventListener('blur', sync);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    await ended;
    // 黑屏先盖上，下一帧才能撤视频，不能露出底下的桌子和台灯。
    WW.outside.cover();
  } finally {
    stop();
    off.forEach(unsubscribe => unsubscribe());
    resize.disconnect();
    window.removeEventListener('scroll', fit, true);
    window.removeEventListener('resize', fit);
    window.removeEventListener('blur', sync);
    window.removeEventListener('focus', sync);
    document.removeEventListener('visibilitychange', sync);
    video.pause();
    sound?.disconnect();
    layer.remove();
    URL.revokeObjectURL(src);
  }
}
