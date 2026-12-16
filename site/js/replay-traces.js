(function ({ WW }) {
  const B = WW.bus;
  const face = '/motions/assets/horror/curtain_peek_juon.png';
  // 同一张脸始终裁在手指以上。预览里更近，不在视频帧上烙印。
  function eye(host) {
    const slit = document.createElement('div');
    slit.className = 'archive-slit';
    slit.style.cssText = 'position:absolute;z-index:4;top:0;height:100%;aspect-ratio:.58;pointer-events:none;'+
      'background:url('+face+') 25% 30% / 220% auto no-repeat;filter:brightness(.63) saturate(.6);'+
      'mask-image:linear-gradient(90deg,#000 65%,transparent)';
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
  B.on('vod:close', () => { clear(); archive=null; });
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
  B.on('vod:seek', e => { clear(); position(e); });
  B.on('vod:play', clear);
  B.on('vod:pause', e => {
    if (!inside(e) || mark) return;
    position(e);
    const n = archive.replayed ? WW.store.get('archiveDistance') : advance();
    archive.replayed = false;
    archive.glint = true;
    mark = eye(document.querySelector('.vod-video'));
    const close = { left:'-6%', top:'0%', height:'100%', opacity:1 };
    const frames = [{ left:'32%', top:'24%', height:'13%', opacity:.54 },
      { left:'16%', top:'16%', height:'45%', opacity:.84 },close];
    mark.animate([frames[n-1],close], { duration:[8800,4700,1][n-1], easing:'ease-in', fill:'both' });
    hum = WW.audio.sfx('lamp_hum',{bus:'fx',gain:6,loop:true});
    scratch = WW.audio.sfx('glass_creak',{gain:-14,pan:-.36,loop:true,rate:.76});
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
