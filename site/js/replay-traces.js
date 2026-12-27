(function ({ WW }) {
  const B = WW.bus, D = () => WW.director;
  const face = '/motions/assets/horror/curtain_peek_juon.png';
  const silhouette = '/img/room/creep/fig_corner_night.png';
  // 第一次在椅背和窗帘之间露头。她往前走时，肩膀留在暗处。
  function behindChair(host, duration) {
    const body = document.createElement('div');
    body.className = 'archive-shadow';
    body.style.cssText = 'position:absolute;z-index:4;pointer-events:none;left:26%;top:6%;width:14.6%;height:43%;' +
      'background:url('+silhouette+') top center / 100% auto no-repeat;' +
      'mask-image:radial-gradient(ellipse 59% 61% at 60% 43%,black 48%,transparent 99%)';
    host.append(body);
    body.animate([{opacity:1},{opacity:1,offset:.55},{opacity:0}],duration).onfinish = () => body.remove();
  }
  // 同一张脸始终裁在手指以上。
  function eye(host) {
    const slit = document.createElement('div');
    slit.className = 'archive-slit';
    slit.style.cssText = 'position:absolute;z-index:4;top:0;height:100%;aspect-ratio:.58;pointer-events:none;'+
      'background:url('+face+') 25% 30% / 220% auto no-repeat;filter:brightness(.63) saturate(.6);'+
      'mask-image:radial-gradient(ellipse 50% 50%,#000 38%,rgba(0,0,0,.8) 55%,transparent 100%)';
    host.append(slit);
    return slit;
  }
  let archive, mark, hum, scratch, flash;
  function clear() {
    document.querySelector('.vod-video .archive-shadow')?.remove();
    flash?.remove(); flash = null;
    mark?.remove();
    mark = null;
    hum?.stop();
    scratch?.stop();
    hum = scratch = null;
  }
  B.on('vod:open', ({ id,vod }) => {
    clear();
    archive = null;
    if (id !== 'd0868' && id !== 'clip_xiaolin') return;
    for (const src of [face, silhouette]) { const preload = new Image(); preload.src = src; }
    const at = vod.moments.find(m => m.id === 'xiaolin').at;
    archive = { id, at, last:-1, seen:false, inside:false };
  });
  B.on('vod:close', () => { clear(); archive=null; disarm(); });
  function inside({id,t}) { return id === archive?.id && t >= archive.at-14 && t < archive.at+21; }
  // 真正播放过这个点才闪，拖动、悬停不泄露画面。重看同一段仍然能看见。
  B.on('vod:cross', ({id, moment}) => {
    if (id !== archive?.id || moment !== 'xiaolin' || mark) return;
    const host = document.querySelector('.vod-video');
    behindChair(host, 380);
    const glint = flash = eye(host);
    Object.assign(glint.style, FROM[0]);
    glint.animate([{opacity:.94}, {opacity:.82, offset:.64}, {opacity:0}], 380).onfinish = () => {
      glint.remove();
      if (flash === glint) flash = null;
    };
  });
  function advance() {
    const n = Math.min(3, WW.store.get('archiveDistance',0)+1);
    WW.store.set('archiveDistance',n);
    return n;
  }
  function position(e) {
    if (!archive || e.id !== archive.id) return;
    const here = inside(e);
    if (here && archive.seen && (!archive.inside || e.t < archive.last-5)) {
      advance();
      archive.replayed = true;
    }
    archive.seen ||= here;
    archive.inside = here;
    archive.last = e.t;
    if (!here) clear();
  }
  B.on('vod:time', position);
  B.on('vod:seek', e => { clear(); disarm(); position(e); });
  B.on('vod:play', () => { clear(); disarm(); });
  B.on('vod:pause', e => {
    if (!inside(e) || mark) return;
    position(e);
    const n = archive.replayed ? WW.store.get('archiveDistance') : advance();
    archive.replayed = false;
    document.querySelector('.vod-video .archive-shadow')?.remove();
    flash?.remove(); flash = null;
    approach(n-1, [8800,4700,1][n-1]);
    if (e.manual && e.id === 'd0868') B.emit('replay:shadow');
  });
  const CLOSE = { left:'-6%', top:'0%', height:'100%', opacity:1, backgroundSize:'220% auto', backgroundPosition:'25% 30%' };
  const FROM = [{ left:'31.2%', top:'9%', height:'29%', opacity:.86, backgroundSize:'164% auto', backgroundPosition:'10% 18%' },
    { left:'16%', top:'16%', height:'45%', opacity:.84 }, CLOSE];
  function approach(from, duration) {
    const host = document.querySelector('.vod-video');
    if (from === 0) behindChair(host, duration * .38);
    mark = eye(host);
    hum = WW.audio.sfx('lamp_hum',{bus:'fx',gain:6,loop:true});
    scratch = WW.audio.sfx('glass_creak',{gain:-14,pan:-.36,loop:true,rate:.76});
    return mark.animate([FROM[from],CLOSE], { duration, easing:'ease-in', fill:'both' });
  }

  // 868 播到头（act-2「播完的那一下」）：停在最后一帧，人影接着靠过来；他去关窗口，或者人影到了最近，脸撞满画面，窗口自己关掉。
  // 他在看别的页面就停着等；走到一半切走，回来重走一遍。整局只撞一次。
  let armed = null;
  function disarm() { armed?.abort(); armed = null; }
  B.on('vod:end', ({id}) => {
    if (id !== 'd0868' || D().st.said.endSlam || D().peakOn || WW.climax?.running) return;
    D().vodPeek = null;   // 她先回座位，窗口一关看到的是她在写字
    const life = armed = new AbortController(), on = { capture:true, signal:life.signal };
    const slab = new Image();
    slab.src = face;
    let walk, timer;
    const start = () => {
      clear();
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(() => {
        walk = approach(Math.min(1, Math.max(0, (WW.store.get('archiveDistance') || 0) - 1)), 4200);
        walk.onfinish = slam;
      }, 700);
    };
    life.signal.addEventListener('abort', () => { clearTimeout(timer); if (walk) walk.onfinish = null; });
    async function slam() {
      disarm();
      D().st.said.endSlam = true;
      D().save();
      await slab.decode();
      const hit = document.createElement('div');
      hit.className = 'replay-slam';
      hit.append(slab);
      (document.fullscreenElement || document.body).append(hit);
      WW.audio.sfx('pound_heavy', { bus:'fx', gain:3 });
      WW.audio.sting({ pre:0 });
      clear();
      setTimeout(() => {
        hit.remove();
        WW.ui.vodPlayer.close('slam');
        WW.stage.gaze('desk');
        B.emit('replay:slammed');
      }, 620);
    }
    const shut = '.mw-vod .mback, .mw-vod .icon-btn.x';
    const grab = e => {
      // 他去拖进度：先让他接着看，人影退回去，下次播到头再来
      if (e.type === 'pointerdown' && e.target.closest?.('.mw-vod .scrub')) { clear(); disarm(); return; }
      if (e.type === 'keydown' ? e.key !== 'Escape' : !e.target.closest?.(shut)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (armed) slam();
    };
    for (const type of ['pointerdown','click','keydown']) document.addEventListener(type, grab, on);
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !mark) return;
      const x = document.querySelector('.mw-vod .icon-btn.x').getBoundingClientRect();
      if (e.target.closest?.('.mw-vod .mback') || Math.hypot(e.clientX-x.x-x.width/2, e.clientY-x.y-x.height/2) < 90) slam();
    }, on);
    document.addEventListener('visibilitychange', start, on);
    start();
  });

})(window);
