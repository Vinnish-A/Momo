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
    // 小窗会把整块公屏搬到另一个 document，原列表仍然是同一个节点。
    const list=WW.ui.chat.listEl, canvas=layer(document.body,'canvas','position:fixed;inset:0;z-index:49','spill-hair');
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
      if(list.ownerDocument!==document){
        frame=requestAnimationFrame(draw);
        return;
      }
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

  // 一只贴平的手：每根手指从指根到指尖是连着的一条，指节处微微收进去一点，指肚最宽。f 是各关节的位置（px）
  function pressedHand(m,f,wide){
    const span=Math.hypot(f.middle[0][0]-f.wrist[0],f.middle[0][1]-f.wrist[1]);
    const line=(pts,w)=>{
      for(let i=0;i<pts.length-1;i++)for(let k=0;k<=24;k++){
        const u=k/24,x=pts[i][0]*(1-u)+pts[i+1][0]*u,y=pts[i][1]*(1-u)+pts[i+1][1]*u;
        const r=w*(i===pts.length-2?1.04+.1*Math.sin(Math.PI*u):.95+.09*Math.sin(Math.PI*u));
        m.beginPath();m.arc(x,y,r,0,7);m.fill();
      }
    };
    for(const [n,w] of [['index',.125],['middle',.13],['ring',.122],['little',.105],['thumb',.15]])line(f[n],span*w*wide);
    // 掌：指根一排、大鱼际、小鱼际、掌根，中间略空
    const root=['index','middle','ring','little'].map(n=>f[n][0]);
    m.lineJoin=m.lineCap='round';m.lineWidth=span*.27*wide;m.strokeStyle=m.fillStyle;
    m.beginPath();root.forEach((p,i)=>i?m.lineTo(...p):m.moveTo(...p));
    const heel=[f.wrist[0]*.86+f.middle[0][0]*.14,f.wrist[1]*.86+f.middle[0][1]*.14];
    m.lineTo(heel[0]*.8+root[3][0]*.2,heel[1]*.8+root[3][1]*.2);
    m.lineTo(heel[0]*.8+f.thumb[0][0]*.2,heel[1]*.8+f.thumb[0][1]*.2);
    m.lineTo(...f.thumb[1]);m.closePath();m.stroke();m.fill();
  }
  // 把这只手摆进画布：关节坐标（屏幕比例）换成画布像素，四周留一圈
  function fit(f,W,H){
    const px=Object.fromEntries(Object.entries(f).map(([n,v])=>[n,n==='wrist'?[v[0]*W,v[1]*H]:v.map(p=>[p[0]*W,p[1]*H])]));
    const all=Object.values(px).flatMap(v=>Array.isArray(v[0])?v:[v]);
    const pad=Math.hypot(px.middle[0][0]-px.wrist[0],px.middle[0][1]-px.wrist[1])*.34;
    const x=Math.min(...all.map(p=>p[0]))-pad,y=Math.min(...all.map(p=>p[1]))-pad;
    const w=Math.max(...all.map(p=>p[0]))+pad-x,h=Math.max(...all.map(p=>p[1]))+pad-y;
    const to=k=>Object.fromEntries(Object.entries(px).map(([n,v])=>[n,n==='wrist'?[(v[0]-x)*k,(v[1]-y)*k]:v.map(p=>[(p[0]-x)*k,(p[1]-y)*k])]));
    return {x,y,w,h,to};
  }
  function prints({palms,hands,box}){
    if($('.oil-palm'))return;
    WW.store.set('oilPalm',{palms,hands,box});
    const host=$('#chat .chat-body');
    for(const side of ['L','R']){
      const [x,y]=palms[side], b=fit(hands[side],...box), k=440/b.h, f=b.to(k);
      const c=layer(host,'canvas','width:47%;left:'+(100*Math.max(.24,Math.min(.76,x)))+'%;top:'+(100*Math.max(.29,Math.min(.72,y)))+'%;transform:translate(-50%,-58%) rotate('+(side==='L'?8:-8)+'deg);mix-blend-mode:multiply','oil-palm');
      const w=c.width=Math.round(b.w*k),h=c.height=440;
      const g=c.getContext('2d');
      // 先画整只手的实影，再抠掉中间（油都挤在边上）、指节的横纹、掌纹和没贴实的麻点
      const hand=document.createElement('canvas');hand.width=w;hand.height=h;
      const m=hand.getContext('2d');m.fillStyle='#5a3d1c';pressedHand(m,f,1);
      const r=Math.random;
      g.filter='blur(2.2px)';g.globalAlpha=.52;g.drawImage(hand,0,0);
      g.globalCompositeOperation='destination-out';
      g.filter='blur(9px)';g.globalAlpha=.62;g.drawImage(hand,0,0);
      g.filter='none';g.globalAlpha=1;g.strokeStyle='#000b';
      for(const n of ['index','middle','ring','little','thumb'])for(const i of [1,2]){
        const [p,q]=[f[n][i],f[n][i+1]],a=Math.atan2(q[1]-p[1],q[0]-p[0])+Math.PI/2;
        g.lineWidth=2.4;g.beginPath();g.moveTo(p[0]-Math.cos(a)*20,p[1]-Math.sin(a)*20);g.lineTo(p[0]+Math.cos(a)*20,p[1]+Math.sin(a)*20);g.stroke();
      }
      const mid=(p,q,u)=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u], A=f.thumb[1],I=f.index[0],L=f.little[0],Q=f.wrist;
      for(const [p,c1,c2,q,lw] of [[mid(A,I,.72),mid(I,Q,.3),mid(L,Q,.35),mid(L,Q,.5),3.2],[mid(A,I,.8),mid(I,Q,.35),mid(A,Q,.2),mid(A,Q,.75),3.4],[mid(L,Q,.2),mid(L,Q,.3),mid(I,Q,.2),mid(I,L,.4),2.6]]){
        g.beginPath();g.moveTo(...p);g.bezierCurveTo(...c1,...c2,...q);g.lineWidth=lw;g.stroke();
      }
      for(let y=4;y<h;y+=3.4){
        g.beginPath();g.moveTo(0,y);
        for(let x=0;x<=w;x+=22)g.lineTo(x,y+7*Math.sin(x*.021+y*.013)+r()*1.2);
        g.lineWidth=1;g.strokeStyle='rgba(0,0,0,'+(.12+r()*.25)+')';g.stroke();
      }
      for(let k=0;k<900;k++){g.fillStyle='rgba(0,0,0,'+r()*.5+')';g.fillRect(r()*w,r()*h,1+r()*2.4,1+r()*2);}
      g.globalCompositeOperation='source-over';
      c.animate([{opacity:0},{opacity:1}],1400);
    }
  }
  // 按实的那一片肉：贴着玻璃的地方血被挤走，发白、发平，边上一圈挤出来的红
  function flesh(f,[W,H]){
    const b=fit(f,W,H),k=Math.min(2,devicePixelRatio||1),c=document.createElement('canvas');
    c.width=Math.round(b.w*k);c.height=Math.round(b.h*k);
    c.className='glass-contact';
    c.style.cssText='position:absolute;z-index:12;pointer-events:none;left:'+b.x+'px;top:'+b.y+'px;width:'+b.w+'px;height:'+b.h+'px';
    const g=c.getContext('2d'),at=b.to(k),shape=(colour,wide,blur,alpha,op='source-over')=>{
      const s=document.createElement('canvas');s.width=c.width;s.height=c.height;
      const m=s.getContext('2d');m.fillStyle=colour;pressedHand(m,at,wide);
      g.globalCompositeOperation=op;g.filter='blur('+blur*k+'px)';g.globalAlpha=alpha;g.drawImage(s,0,0);
    };
    shape('#7d3f44',.98,3.2,.55);
    shape('#000',.72,3.6,.85,'destination-out');
    shape('#c9b4b4',.74,3.4,.6);
    shape('#e2d4d1',.40,4.5,.45);
    return c;
  }
  function clearPrints(){
    document.querySelectorAll('.oil-palm').forEach(e=>e.remove());
    WW.store.del('oilPalm');
  }
  B.on('story:node',({node,act})=>{
    const insert=WW.story.current.active?.[1];
    if(insert==='walkout')lost('27');
    if(insert==='panic_exit')lost('小满');
    if(act!=='V'||['dead','A','B','C'].includes(node))clearPrints();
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
    const lens=svg.querySelector('filter'), bend=svg.querySelector('feDisplacementMap'), saved=el.style.filter;
    el.style.filter='url(#face-pressure)';
    return {
      set(k){
        if(el===root)lens.setAttribute('y',scrollY);      // 滤镜按整页的坐标算：手机上打过字，页面往上滚了一截，不跟着挪底下就漏出一条白
        bend.setAttribute('scale',Math.min(155,W*.2)*k);
      },
      remove(){el.style.filter=saved;svg.remove();}
    };
  }
  // 位移量从脸中央向外衰减，同一个滤镜跨过画框和右栏。
  function contact({palms,hands}){
    const host=WW.stage.host,r=host.getBoundingClientRect(),box=[host.offsetWidth,host.offsetHeight];
    prints({palms,hands,box});
    // 公屏这时不在画面里：油印留给它，玻璃上先看见的是被压平的肉
    const glass=['L','R'].map(side=>{
      const mark=flesh(hands[side],box);
      $('#player').append(mark);
      mark.animate([{opacity:0,transform:'scale(.97)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.9,.3,1)'});
      return mark;
    });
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
    let release;
    const lift=()=>{release?.();release=null;};
    try{
      WW.stage.sharpen(2.6);      // 画面要放大两倍多，先画细
      await motion('act5_glass_hold',{glass_contact:p=>{release=contact(p);},glass_release:lift},signal);
    }finally{lift();WW.stage.sharpen(1);}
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
    A.preload(['pound_take']);
    const life=new AbortController();
    // Keep writing audible until the hair retracts, including the quiet
    // interval after the chair animation has finished.
    A.focusPen(0,true);
    let retract,pen;
    const turn=setTimeout(()=>{
      motion('act4_empty_turn',{chair_scratch(){
        pen=A.sfx('seat_slide',{gain:-5,pan:-.08});
      }},life.signal);
    },14000);
    const spread=setTimeout(()=>{retract=hair();},50000);
    return ()=>{
      clearTimeout(turn);clearTimeout(spread);
      life.abort();retract?.();pen?.stop();A.focusPen(null);
    };
  }
  // 画面、撞击声和网页的震动落在同一帧。手印留给第五幕。
  function slam(){
    const r=WW.stage.host.getBoundingClientRect();
    const bend=bulge((r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight);
    A.sfx('pound_take',{bus:'fx',variant:5,gain:0});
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
    const reveal=()=>{S.penHolder.setHeroOffscreen(false);S.hideHer(false,{ms:0});};
    S.shot('stream');
    S.hideHer(true,{ms:0});
    try{
      await motion('act4_underdesk_return',{
        desk_silent(){A.focusPen(null);A.pen(false);},
        glass_slam(){reveal();release=slam();},
        glass_release:lift
      });
    }finally{
      // 静默阶段被打断也要解开舞台的隐藏状态，否则下次切镜会再次消失。
      if(S.herHidden)reveal();
      lift();
      WW.fx.unhush(token);
    }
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
