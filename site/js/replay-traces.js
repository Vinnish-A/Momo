(function ({ WW }) {
  const B = WW.bus, D = () => WW.director;
  const face = '/motions/assets/horror/curtain_peek_juon.png';
  // 同一张脸始终裁在手指以上。预览里更近，不在视频帧上烙印。
  function eye(host) {
    const slit = document.createElement('div');
    slit.className = 'archive-slit';
    slit.style.cssText = 'position:absolute;z-index:4;top:0;height:100%;aspect-ratio:.58;pointer-events:none;'+
      'background:url('+face+') 25% 30% / 220% auto no-repeat;filter:brightness(.63) saturate(.6);'+
      'mask-image:radial-gradient(ellipse 50% 50%,#000 38%,rgba(0,0,0,.8) 55%,transparent 100%)';
    host.append(slit);
    return slit;
  }
  let archive, mark, hum, scratch;
  function clear() {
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
    const preload = new Image();
    preload.src = face;
    const at = vod.moments.find(m => m.id === 'xiaolin').at;
    archive = { id, at, last:-1, seen:false, inside:false };
  });
  B.on('vod:close', () => { clear(); archive=null; disarm(); });
  function inside({id,t}) { return id === archive?.id && t >= archive.at-14 && t < archive.at+21; }
  B.on('vod:preview', e => {
    if (!inside(e) || Math.abs(e.t-archive.at-12)>4) return;
    queueMicrotask(() => {
      const pv = document.querySelector('.scrub-tip .pv');
      if (!pv || !archive) return;
      pv.style.position = 'relative';
      pv.style.overflow = 'hidden';
      pv.querySelector('.archive-slit')?.remove();
      eye(pv).style.left = '0';
    });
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
    if (here && !archive.glint && e.t >= archive.at+12 && e.t < archive.at+14 && e.playing) {
      archive.glint = true;
      const glint = eye(document.querySelector('.vod-video'));
      glint.style.cssText += ';left:32%;top:24%;height:13%;opacity:.48';
      requestAnimationFrame(()=>requestAnimationFrame(()=>glint.remove()));
    }
  }
  B.on('vod:time', position);
  B.on('vod:seek', e => { clear(); disarm(); position(e); });
  B.on('vod:play', () => { clear(); disarm(); });
  B.on('vod:pause', e => {
    if (!inside(e) || mark) return;
    position(e);
    const n = archive.replayed ? WW.store.get('archiveDistance') : advance();
    archive.replayed = false;
    archive.glint = true;
    approach(n-1, [8800,4700,1][n-1]);
  });
  const CLOSE = { left:'-6%', top:'0%', height:'100%', opacity:1 };
  const FROM = [{ left:'32%', top:'24%', height:'13%', opacity:.54 },
    { left:'16%', top:'16%', height:'45%', opacity:.84 }, CLOSE];
  function approach(from, duration) {
    mark = eye(document.querySelector('.vod-video'));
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

  // 27 的图。把真门内同一张桌子映在左边玻璃上，和原图一起放大。
  B.on('chat:photo', ({src,user}) => {
    if (user !== '27' || !/desync_27_(sip|stare)\.jpg$/.test(src)) return;
    const img = document.querySelector('.dlg-photo .ph-img');
    const frame = document.createElement('div'), picture = document.createElement('div');
    frame.style.cssText = 'overflow:hidden;touch-action:none;cursor:zoom-in;max-width:100%;position:relative';
    picture.style.cssText = 'position:relative;transform-origin:0 0;user-select:none';
    img.replaceWith(frame);
    frame.append(picture);
    picture.append(img);
    img.draggable = false;
    img.style.display = 'block';
    const glass = document.createElement('div');
    glass.style.cssText = 'position:absolute;left:0;top:2%;width:13.4%;height:39%;background:url(./img/thumbs/glass-27.jpg) 56% 62% / 230% auto no-repeat;'+
      'transform:scaleX(-1);filter:grayscale(.85);opacity:.14;mix-blend-mode:screen;mask-image:radial-gradient(ellipse,#000 26%,transparent 77%)';
    picture.append(glass);
    let x=0,y=0,k=1, last;
    const pointers = new Map();
    function zoom(cx,cy,scale,dx=0,dy=0) {
      const r=frame.getBoundingClientRect(), a=cx-r.left, b=cy-r.top;
      const next=Math.min(6,Math.max(1,k*scale));
      x=Math.max(r.width*(1-next),Math.min(0,a-(a-x-dx)*next/k));
      y=Math.max(r.height*(1-next),Math.min(0,b-(b-y-dy)*next/k));
      k=next;
      picture.style.transform='translate('+x+'px,'+y+'px) scale('+k+')';
      frame.style.cursor=k>1?'grab':'zoom-in';
    }
    frame.addEventListener('wheel',e=>{
      e.preventDefault();
      zoom(e.clientX,e.clientY,Math.exp(-e.deltaY*.002));
    },{passive:false});
    function sample() {
      const [a,b=a]=pointers.values();
      if (!a) return;
      return { x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2,
        dist:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY) || 1 };
    }
    frame.onpointerdown=e=>{
      frame.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,e);
      last=sample();
    };
    frame.onpointermove=e=>{
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId,e);
      const p=sample();
      zoom(p.x,p.y,p.dist/last.dist,p.x-last.x,p.y-last.y);
      last=p;
    };
    frame.onlostpointercapture=e=>{ pointers.delete(e.pointerId); last=sample(); };
  });
})(window);
