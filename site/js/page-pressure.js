(function ({WW}) {
  const B=WW.bus, D=WW.director, A=WW.audio;
  const $=s=>document.querySelector(s);
  const root=document.documentElement;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  function layer(parent,tag,css,name){
    const el=document.createElement(tag);
    el.className=name;
    el.style.cssText='pointer-events:none;position:absolute;z-index:12;'+css;
    parent.append(el);
    return el;
  }
  // 头发在画面下沿生根，发梢被聊天记录带走，松手后逐渐滑回来。
  function hair(){
    const list=$('#chat .chat-list'), canvas=layer(document.body,'canvas','position:fixed;inset:0;z-index:49','spill-hair');
    const g=canvas.getContext('2d');
    let frame,dy=0,v=0,previous=list.scrollTop,last=performance.now(),start=last;
    const locks=Array.from({length:4},(_,i)=>Array.from({length:22},(_,j)=>({
      i, offset:(Math.random()-.5)*(j<17?9:36), length:.87+Math.random()*.13,
      phase:Math.random()*6.28, alpha:.24+Math.random()*.54, width:.32+Math.random()*.73
    }))).flat();
    function scroll(){
      const delta=previous-list.scrollTop;
      previous=list.scrollTop;
      dy=Math.max(-105,Math.min(105,dy+delta*.84));
    }
    list.addEventListener('scroll',scroll);
    function draw(now){
      const dt=Math.min(.05,(now-last)/1000),t=(now-start)/1000;
      last=now; v+=(-46*dy-10*v)*dt;dy+=v*dt;
      const d=Math.min(devicePixelRatio,2);
      if(canvas.width!==Math.round(innerWidth*d)||canvas.height!==Math.round(innerHeight*d)){
        canvas.width=Math.round(innerWidth*d);canvas.height=Math.round(innerHeight*d);
        canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';
        g.setTransform(d,0,0,d,0,0);
      }
      g.clearRect(0,0,innerWidth,innerHeight);
      const p=$('#player').getBoundingClientRect(), r=list.getBoundingClientRect();
      const down=r.top>=p.bottom-20;
      const reach=r.width?1:.24;
      for(const h of locks){
        const {i,offset,phase}=h;
        const end=smooth((t-i*1.18)/17)*h.length*reach;
        const x0=p.left+p.width*(.49+.093*i), y0=p.bottom-2;
        const x3=r.left+r.width*(.31+.16*i), y3=r.bottom-26-i*32;
        const x1=x0+(down?-25:18),y1=y0+85+23*i;
        const x2=down?x3-85:r.left+20,y2=down?y3-115:Math.max(y0+100,y3+110);
        g.beginPath();
        for(let j=0;j<=58;j++){
          const u=end*j/58,b=1-u;
          const sway=Math.sin(t*1.25+u*9+i)*4+Math.sin(u*13+phase)*3;
          const x=b**3*x0+3*b*b*u*x1+3*b*u*u*x2+u**3*x3+offset*(.42+u)+u*sway+u*4*Math.sin(27*u+phase+Math.sin(t));
          const y=b**3*y0+3*b*b*u*y1+3*b*u*u*y2+u**3*y3+u*(offset*.76+sway)+dy*u**3;
          g.lineTo(x,y);
        }
        g.strokeStyle='rgba(16,12,18,'+h.alpha+')';g.lineWidth=h.width;g.stroke();
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);list.removeEventListener('scroll',scroll);canvas.remove();};
  }

  function prints(){
    if($('.oil-palm'))return;
    WW.store.set('oilPalm',true);
    const host=$('#chat .chat-body');
    for(const side of [-1,1]){
      const c=layer(host,'canvas','width:49%;left:'+(side===1?46:3)+'%;top:'+(side===1?28:14)+'%;transform:rotate('+(side*14)+'deg) scaleX('+side+');mix-blend-mode:multiply','oil-palm');
      c.width=352;c.height=472;
      const g=c.getContext('2d');
      for(const [x,y,w,h,a] of [[66,270,30,68,-.74],[107,129,22,77,-.24],[168,100,23,86,-.05],
        [229,112,23,80,.13],[289,166,19,62,.3],[136,307,45,73,-.54],[229,320,48,81,.38],[180,237,77,29,.08]]){
        g.save();g.translate(x,y);g.rotate(a);g.scale(w,h);
        const ink=g.createRadialGradient(0,0,.1,0,0,1);
        ink.addColorStop(0,'#62431f44');ink.addColorStop(.74,'#76593d28');ink.addColorStop(1,'#76593d00');
        g.fillStyle=ink;g.fillRect(-1,-1,2,2);
        for(let k=.06;k<.95;k+=3/h){
          g.beginPath();g.ellipse(.05*Math.sin(k*5),0,k*.91,k,0,Math.random()*2,4+Math.random()*2);
          g.lineWidth=.9/w;g.strokeStyle='rgba(68,48,21,'+Math.random()*.23+')';g.stroke();
        }
        g.restore();
      }
      c.animate([{opacity:0},{opacity:1}],1400);
    }
  }
  function clearPrints(){
    document.querySelectorAll('.oil-palm').forEach(e=>e.remove());
    WW.store.del('oilPalm');
  }
  B.on('story:node',({node,act})=>{
    const insert=WW.story.current.active?.[1];
    if(insert==='walkout')lost('27');
    if(insert==='panic_exit')lost('小满');
    if(act!=='V'||['dead','A','B','C','Ω'].includes(node))clearPrints();
    else if(WW.store.get('oilPalm'))prints();
  });
  // 位移量从脸中央向外衰减，同一个滤镜跨过画框和右栏。
  async function press(){
    WW.ui.chat.setTab('public');
    const r=$('#player').getBoundingClientRect();
    const cx=(r.left+.52*r.width)/innerWidth,cy=(r.top+.43*r.height)/innerHeight;
    const map=document.createElement('canvas');map.width=map.height=192;
    const g=map.getContext('2d'), im=g.createImageData(192,192);
    for(let n=0;n<192*192;n++){
      const x=n%192/192-cx,y=Math.floor(n/192)/192-cy;
      const k=560*Math.exp(-4.3*(x*x+y*y));
      im.data.set([128-x*k,128-y*k,0,255],n*4);
    }
    g.putImageData(im,0,0);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.style.cssText='position:fixed;width:0;height:0';
    svg.innerHTML='<filter id="face-pressure" filterUnits="userSpaceOnUse" x="0" y="0" width="'+innerWidth+'" height="'+innerHeight+'" color-interpolation-filters="sRGB"><feImage href="'+map.toDataURL()+'" preserveAspectRatio="none" result="curve"/><feDisplacementMap in="SourceGraphic" in2="curve" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.append(svg);
    const bend=svg.querySelector('feDisplacementMap'), saved=root.style.filter;
    root.style.filter='url(#face-pressure)';
    const approach=motion('press',10000,async()=>{
      WW.stage.leanIn(true,{amount:2.15});
      await wait(8500);
      WW.stage.leanIn(false);
    });
    const breath=A.sfx('leak_near_mic_breath',{bus:'fx',loop:true,gain:-5});
    const start=performance.now();
    try{
      while(performance.now()-start<10000){
        const t=(performance.now()-start)/1000;
        bend.setAttribute('scale', Math.min(164,innerWidth*.22)*smooth(t/4.8)*smooth((10-t)/2.7));
        if(t>4.7)prints();
        await wait(40);
      }
      await approach;
    } finally {root.style.filter=saved;svg.remove();breath?.stop();}
  }

  // 单独保留本局实际送出的公屏记录，不能把私聊、模型上下文或自动补全混进来。
  B.on('chat:send',({text})=>{
    if(D.st.ended||!text)return;
    const t=WW.traces.data();
    (t.publicLines ||= []).push(WW.traces.safe(text)?text:'……');
    WW.traces.save(t);
  });
  async function paper(){
    WW.ui.chat.setTab('public');
    const lines=WW.traces.data().publicLines||[];
    const live=$('#view-live'), box=$('#chat .chat-body');
    const sheet=layer(box,'div','inset:0;overflow:hidden;padding:10px 16px;background:linear-gradient(100deg,#dfceb1,#f8edce 16%,#e9dabc);color:#302214;font:23px/1.48 "WW Hand",cursive;letter-spacing:1px;overflow-wrap:anywhere','paper-chat');
    const stain=layer(document.body,'div','position:fixed;inset:0;z-index:55;background:repeating-linear-gradient(93deg,#a67c3811 0 1px,transparent 1px 4px),#cda76e66;mix-blend-mode:multiply','paper-tint');
    const duration=16000+Math.min(12500,lines.length*700);
    const anim=root.animate([{filter:'none'},{filter:'grayscale(1) sepia(.68) contrast(.84) brightness(1.09)',offset:.27},{filter:'grayscale(1) sepia(.8) contrast(.82) brightness(1.07)'}],{duration,fill:'forwards'});
    stain.animate([{opacity:0},{opacity:1}],5200);
    sheet.animate([{opacity:0},{opacity:1}],4300);
    const bleed=live.animate([{textShadow:'none'},{textShadow:'0 0 2.6px #382316bb'}],{duration:7300,fill:'forwards'});
    const rows=lines.map(text=>{
      const row=document.createElement('div');row.textContent=text;
      row.style.cssText='font:15px/34px sans-serif;opacity:.7;border-bottom:1px solid #987c503d';
      sheet.append(row);return row;
    });
    const start=performance.now();
    await wait(4200);
    const per=(duration-6500)/Math.max(1,rows.length);
    let sound;
    try{
      for(const row of rows){
        sheet.scrollTop=Math.max(0,row.offsetTop+row.offsetHeight+36-sheet.clientHeight);
        row.style.cssText='border-bottom:1px solid #987c5040;text-shadow:0 0 1px #321d0b87';
        sound=A.sfx('pen_drag',{bus:'fx',gain:-7,rate:.93+Math.random()*.14});
        const write=Math.min(per*.86,Math.max(950,row.textContent.length*132));
        row.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],write);
        await wait(write); sound?.stop();
        await wait(Math.min(220,per-write));
      }
      await wait(duration-(performance.now()-start));
    } finally {sound?.stop();anim.cancel();bleed.cancel();sheet.remove();stain.remove();}
  }
  // 等 Motions 的片段注册后填入对应 ID。实际片段结束才交还剧情。
  const clips={chair:null,rise:null,merge:null,press:null,age:null};
  async function motion(key,ms,preview){
    if(!clips[key])return preview?preview():wait(ms);
    await WW.action.settled();
    return WW.action.perform({id:clips[key],args:{ms}});
  }
  function empty(){
    let retract,pen;
    const turn=setTimeout(()=>{
      pen=A.sfx('pen_drag',{loop:true,gain:-13,pos:{x:0,y:-.18,z:-1.1}});
      motion('chair',30000).then(()=>pen?.stop());
    },14000);
    const drip=setTimeout(()=>{retract=hair();},50000);
    return ()=>{
      clearTimeout(turn);clearTimeout(drip);
      retract?.();pen?.stop();
      if(clips.chair)WW.stage.cancelClip(clips.chair);
    };
  }
  async function rise(){
    A.focusPen(null);
    A.pen(false);
    const token=WW.fx.hush();
    try{await motion('rise',10000,()=>WW.stage.hideHer(false,{from:'below',ms:10000}));}
    finally{WW.fx.unhush(token);}
  }
  function lost(...names){
    const t=WW.traces.data();
    t.lost=[...new Set([...(t.lost||[]),...names])];
    WW.traces.save(t);
  }
  async function merge(){
    lost('芝士焗饭');
    const drip=A.sfx('drip',{bus:'fx',loop:true,gain:3});
    try{await motion('merge',18000);}
    finally{drip?.stop();}
  }
  let ageing;
  function age(){
    return ageing ||= (async()=>{
      const token=WW.fx.hush();
      const dust=A.sfx('yq_rustle',{loop:true,bus:'fx',gain:-5});
      const fade=$('#stage-host').animate([{filter:'none'},{filter:'sepia(.72) saturate(.44) brightness(.21)'}],{duration:14500,fill:'forwards'});
      try{await motion('age',14500);}
      finally{dust?.stop();WW.fx.unhush(token);fade.cancel();}
    })();
  }
  WW.pressure={hair,press,paper,empty,rise,age,merge,lost};

})(window);
