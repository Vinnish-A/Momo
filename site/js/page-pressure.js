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
    let pageY=scrollY;
    function pageScroll(){
      dy=Math.max(-105,Math.min(105,dy+pageY-scrollY));
      pageY=scrollY;
    }
    window.addEventListener('scroll',pageScroll);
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
    return ()=>{cancelAnimationFrame(frame);list.removeEventListener('scroll',scroll);window.removeEventListener('scroll',pageScroll);canvas.remove();};
  }

  function prints(palms){
    if($('.oil-palm'))return;
    WW.store.set('oilPalm',palms);
    const host=$('#chat .chat-body');
    for(const [side,[x,y]] of Object.entries(palms)){
      const sign=side==='L'?1:-1;
      const c=layer(host,'canvas','width:47%;left:'+(100*Math.max(.24,Math.min(.76,x)))+'%;top:'+(100*Math.max(.29,Math.min(.72,y)))+'%;transform:translate(-50%,-58%) rotate('+(sign*14)+'deg) scaleX('+sign+');mix-blend-mode:multiply','oil-palm');
      c.width=352;c.height=472;
      const g=c.getContext('2d');
      // 先画整只手的实影，再抠掉中间（油都挤在边上）、掌纹和没贴实的麻点
      const hand=document.createElement('canvas');hand.width=352;hand.height=472;
      const m=hand.getContext('2d');m.fillStyle='#5a3d1c';
      const pad=(x,y,w,h,a)=>{m.beginPath();m.ellipse(x,y,w,h,a,0,7);m.fill();};
      // 每根手指从指根到指尖三节（拇指两节）
      for(const [x,y,a,w,parts] of [[92,300,-.74,27,[34,37]],[130,212,-.17,21,[29,26,31]],[174,196,-.01,22,[32,29,33]],
        [217,206,.15,21,[30,27,31]],[256,238,.34,17,[24,20,25]]]){
        let d=0;
        parts.forEach((h,n)=>{d+=h-7;pad(x+Math.sin(a)*d,y-Math.cos(a)*d,w*(n===parts.length-1?1:.94),h+3,a);d+=h-3;});
      }
      pad(134,338,50,78,-.42);pad(224,342,46,86,.2);pad(180,398,58,34,.05);
      pad(138,250,34,30,-.2);pad(182,242,33,28,0);pad(228,256,36,32,.22);
      const r=Math.random;
      g.filter='blur(2.2px)';g.globalAlpha=.52;g.drawImage(hand,0,0);
      g.globalCompositeOperation='destination-out';
      g.filter='blur(9px)';g.globalAlpha=.62;g.drawImage(hand,0,0);
      g.filter='none';g.globalAlpha=1;
      for(const [x0,y0,x1,y1,x2,y2,x3,y3,w] of [[94,300,130,276,196,300,262,292,3.4],[110,282,150,300,176,356,160,420,3.6],[246,270,200,262,150,276,124,264,2.6]]){
        g.beginPath();g.moveTo(x0,y0);g.bezierCurveTo(x1,y1,x2,y2,x3,y3);g.lineWidth=w;g.strokeStyle='#000b';g.stroke();
      }
      for(let y=4;y<472;y+=3.4){
        g.beginPath();g.moveTo(0,y);
        for(let x=0;x<=352;x+=22)g.lineTo(x,y+7*Math.sin(x*.021+y*.013)+r()*1.2);
        g.lineWidth=1;g.strokeStyle='rgba(0,0,0,'+(.12+r()*.25)+')';g.stroke();
      }
      for(let k=0;k<900;k++){g.fillStyle='rgba(0,0,0,'+r()*.5+')';g.fillRect(r()*352,r()*472,1+r()*2.4,1+r()*2);}
      g.globalCompositeOperation='source-over';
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
    else if(WW.store.get('oilPalm'))prints(WW.store.get('oilPalm'));
  });
  // 整个网页从 (x,y) 处向外鼓，x、y 是视口比例。
  // el：只鼓这一个窗口；不给就是整个网页
  function bulge(cx,cy,el=root){
    const W=el===root?innerWidth:el.offsetWidth, H=el===root?innerHeight:el.offsetHeight;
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
    svg.innerHTML='<filter id="face-pressure" filterUnits="userSpaceOnUse" x="0" y="0" width="'+W+'" height="'+H+'" color-interpolation-filters="sRGB"><feImage href="'+map.toDataURL()+'" preserveAspectRatio="none" result="curve"/><feDisplacementMap in="SourceGraphic" in2="curve" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.append(svg);
    const bend=svg.querySelector('feDisplacementMap'), saved=el.style.filter;
    el.style.filter='url(#face-pressure)';
    return {
      set(k){bend.setAttribute('scale',Math.min(155,W*.2)*k);},
      remove(){el.style.filter=saved;svg.remove();}
    };
  }
  // 位移量从脸中央向外衰减，同一个滤镜跨过画框和右栏。
  function contact({palms}){
    prints(palms);
    // The chat history is hidden in full screen. Show contact on the glass
    // here and leave the permanent prints on the restored chat panel.
    // 画里手掌心在 (51%, 70%)，对准她掌心；大小跟着画面高度，中指顺着她手指的方向（往脸那边斜）
    // 手机竖屏里她的手撑在画面外：印子从屏幕两边的边上露进来半只
    const glass=[], r=WW.stage.host.getBoundingClientRect();
    for(const [i,canvas] of [...document.querySelectorAll('.oil-palm')].entries()){
      const [side,at]=Object.entries(palms)[i], sign=side==='L'?1:-1, out=at[0]<0||at[0]>1;
      const [x,y]=out?[.5+sign*.45,.76]:at, wide=out?r.width*.66:r.height*.43;
      const mark=canvas.cloneNode();
      mark.getContext('2d').drawImage(canvas,0,0);
      mark.className='glass-contact';
      mark.style.cssText+=';width:'+wide+'px;left:'+x*100+'%;top:'+y*100+'%;transform-origin:51% 70%;transform:translate(-51%,-70%) rotate('+sign*-12+'deg) scaleX('+sign+');filter:invert(1);mix-blend-mode:screen;opacity:.58';
      $('#player').append(mark);glass.push(mark);
    }
    const {L,R}=palms;
    const cx=(r.left+(L[0]+R[0])*.5*r.width)/innerWidth;
    const cy=(r.top+(L[1]+R[1])*.5*r.height)/innerHeight;
    const bend=bulge(cx,cy);
    const breath=A.sfx('leak_near_mic_breath',{bus:'fx',loop:true,gain:-5});
    const start=performance.now();
    let raf;
    function swell(){
      const t=(performance.now()-start)/1000;
      bend.set(smooth(t/2.6));
      raf=requestAnimationFrame(swell);
    }
    swell();
    return ()=>{glass.forEach(mark=>mark.remove());cancelAnimationFrame(raf);bend.remove();breath?.stop();};
  }
  async function press(signal){
    WW.stage.shot('stream');
    WW.stage.leanIn(false);
    let release;
    const lift=()=>{release?.();release=null;};
    try{
      await motion('act5_glass_hold',{glass_contact:p=>{release=contact(p);},glass_release:lift},signal);
    }finally{lift();}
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
  async function motion(id,events,signal){
    const idle=WW.action.settled();
    if(signal) await Promise.race([idle,new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))]);
    else await idle;
    if(signal?.aborted)return;
    const S=WW.stage;
    const off=Object.entries(events).map(([key,fn])=>S.performer.on(key,fn));
    const cancel=()=>S.cancelClip(id);
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      const result=await WW.action.perform({id,args:{holdChair:id==='act4_empty_turn'}});
      if(!result.done && !signal?.aborted)throw Error(result.error||id+' 中断');
    }finally{
      off.forEach(stop=>stop());
      signal?.removeEventListener('abort',cancel);
    }
  }
  function empty(){
    const life=new AbortController();
    // Keep writing audible until the hair retracts, including the quiet
    // interval after the chair animation has finished.
    A.focusPen(0,true);
    let retract,pen;
    const turn=setTimeout(()=>{
      motion('act4_empty_turn',{chair_scratch(){
        pen=A.sfx('pen_drag',{loop:true,gain:-13,pos:{x:0,y:-.18,z:-1.1}});
      }},life.signal);
    },14000);
    const spread=setTimeout(()=>{retract=hair();},50000);
    return ()=>{
      clearTimeout(turn);clearTimeout(spread);
      life.abort();retract?.();pen?.stop();A.focusPen(null);WW.stage.rig.releaseEmptyChair?.();
    };
  }
  // 画面、撞击声和网页的震动落在同一帧。手印留给第五幕。
  function slam(){
    const r=WW.stage.host.getBoundingClientRect();
    const bend=bulge((r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight);
    A.sfx('pound_heavy',{bus:'fx',gain:3});
    A.sting({pre:0});
    const start=performance.now();
    let raf;
    function ring(){
      const t=(performance.now()-start)/1000;
      bend.set(.62+.75*Math.exp(-5*t)*Math.cos(34*t));
      raf=requestAnimationFrame(ring);
    }
    ring();
    const shake=document.body.animate([
      {transform:'translate(0,0)'},{transform:'translate(-13px,9px)'},{transform:'translate(11px,-8px)'},
      {transform:'translate(-7px,4px)'},{transform:'translate(4px,-2px)'},{transform:'translate(0,0)'}
    ],420);
    return ()=>{cancelAnimationFrame(raf);shake.cancel();bend.remove();};
  }
  async function rise(){
    const S=WW.stage,token=WW.fx.hush();
    let release;
    const lift=()=>{release?.();release=null;};
    S.shot('stream');
    S.hideHer(true,{ms:0});
    try{
      await motion('act4_underdesk_return',{
        desk_silent(){A.focusPen(null);A.pen(false);},
        glass_slam(){S.hideHer(false,{ms:0});release=slam();},
        glass_release:lift
      });
    }finally{lift();WW.fx.unhush(token);}
  }
  function lost(...names){
    const t=WW.traces.data();
    t.lost=[...new Set([...(t.lost||[]),...names])];
    WW.traces.save(t);
  }
  async function age(){
    const S=WW.stage;
    S.shot('stream');
    S.penHolder.setHeroOffscreen(false);
    let dust,token;
    try{
      await motion('act5_age_1030',{
        lamp_out({index}){
          if(index===0)token=WW.fx.hush();
          else dust=A.sfx('yq_rustle',{loop:true,bus:'fx',gain:-5});
        },
        pen_only(){dust?.stop();dust=null;}
      });
    }finally{dust?.stop();WW.fx.unhush(token);}
  }
  WW.pressure={bulge,hair,press,paper,empty,rise,age,lost};

})(window);
