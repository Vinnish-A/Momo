import {liftInSlot,drawOut,teasePose,atEdge,interceptPose,caughtPose,CLEAR,CONTACT} from '/motions/motions/pen_at_frame.js';

const {WW}=window;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let held;
const pointer={};
const mix=(a,b,t)=>a+(b-a)*t;
const rect=()=>WW.stage.renderer.domElement.getBoundingClientRect();

function projection(prop){
  const r=rect(),project=v=>{
    v.project(WW.stage.camera);
    return {x:r.left+(1+v.x)*r.width/2,y:r.top+(1-v.y)*r.height/2};
  };
  const a=project(prop.penUpperCapWorld(0)),b=project(prop.penLowerTipWorld(0));
  return {cap:a,x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x),length:Math.hypot(a.x-b.x,a.y-b.y)};
}

function draw(id,edge,pose){
  WW.action.frame('old_pen',id,()=>edge.draw(pose),'story');
}
function grabLayer(prop){
  const edge=atEdge(prop);
  const el=edge.canvas;
  el.className='underframe-grip';
  el.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:115;display:block';
  (document.fullscreenElement||document.body).append(el);
  return edge;
}

function destroy(edge){
  edge.dispose();
  WW.action.endTrack('old_pen');
}

// Lock the choice at contact. The two actors can then finish their
// struggle without the investigation timer taking the pen back.
export async function gripTransition(valid){
  if(!held)return ()=>{};
  const {edge,pose,caught}=held;
  const prop=WW.stage.rig._sharedPenHolderProp;
  let start=pose;
  function present(p,bottom=WW.stage.host.getBoundingClientRect().bottom){
    draw('pen_tug',edge,p);
    edge.canvas.style.clipPath='inset(0 0 '+Math.max(0,edge.canvas.clientHeight/2+p.y-bottom)+'px 0)';
  }
  if(caught){
    let prev=performance.now(),t=0;
    do {
      const now=await new Promise(requestAnimationFrame);
      if(!valid())break;
      if(!document.hidden)t+=clamp((now-prev)/1000,0,.085);
      prev=now;
      start=caughtPose(pose,rect().bottom,t);
      present(start);
    }while(!start.done);
  }
  const off=WW.stage.performer.on('pen_confront_align',({amount})=>{
    // Sample after IK on the same tick, even while the full actor is
    // occluded. Using the nominal centre misses the cap on portrait phones.
    const p=projection(prop);
    const d=p.angle-start.angle;
    const q={x:mix(start.x,p.x,amount),y:mix(start.y,p.y,amount),
      length:mix(start.length,p.length,amount),angle:start.angle+Math.atan2(Math.sin(d),Math.cos(d))*amount,
      reach:1,grip:1,load:1-amount};
    // The arm moves behind the actual rear rim of the desk. As the
    // knuckles slip below it, only the lit end of the barrel remains.
    const {top,front,depth}=prop.rig.cfg.desk;
    const rim=prop.penUpperCapWorld(0).set(0,top,front-depth).project(WW.stage.camera);
    const r=rect();
    present(q,mix(WW.stage.host.getBoundingClientRect().bottom,r.top+r.height*(1-rim.y)/2,amount));
    if(amount===1)WW.bus.emit('pen:handoff',{...q});
  });
  return ()=>{
    off();
    if(held?.edge===edge){held=null;destroy(edge);}
  };
}

export function bind(ctx){
  const {s,signal,valid,cleanup,choose}=ctx,S=WW.stage;
  const guard=s.act==='II'||s.guard_old_pen;
  const empty=s.node==='empty';
  if(!valid()||s.away||s.active?.[0]==='insert'||!(guard||empty||s.choices.includes('take_pen')))return;
  const prop=S.rig._sharedPenHolderProp;
  let retrieving=false;
  let phase=s.pen_tease?'tease':'slot',start,edge,pose,raf,busy=false,travel=0;
  let attempt=s.pen_tease ? WW.director.st.said.penPasses||0 : 0,until=0,lastFrame=0,elapsed=0,rested=false,stamp=0;
  let pulls=0,anchor,aim,retreat,cap,pausedAt,drawFrom;
  if(attempt===3){
    prop.setHeroOffscreen(true);
    return;
  }
  // 从画面内落鼠时，即使没抓中笔也不能拖选便签或外面的网页文字。
  const player = document.getElementById('player');
  player.addEventListener('selectstart',e=>e.preventDefault(),{signal});
  player.addEventListener('dragstart',e=>e.preventDefault(),{signal});
  function remember(e){pointer.x=e.clientX;pointer.y=e.clientY;}
  const target=document.createElement('div');
  target.className='old-pen-hit';
  target.style.cssText='position:fixed;left:0;top:0;cursor:grab;touch-action:none;z-index:55;transform-origin:center';
  (document.fullscreenElement||document.body).append(target);
  if(phase==='slot')prop.setHeroOffscreen(false);
  else {prop.setHeroOffscreen(true);until=performance.now()+720;}
  const clip=(y=pose.y)=>{
    const r=rect();
    edge.canvas.style.clipPath='inset(0 0 '+Math.max(0,edge.canvas.clientHeight/2+y-r.bottom)+'px 0)';
  };
  const showTarget=(x,y,a,len,h)=>{
    Object.assign(target.style,{width:len+'px',height:h+'px',
      transform:'translate3d('+(x-len/2)+'px,'+(y-h/2)+'px,0) rotate('+a+'rad)'});
  };
  const obscured=()=>document.hidden||WW.director.modalOpen||WW.vod?.cur||WW.games.running||WW.ui.live.isPaused()||
    WW.director.kicking||WW.director.peakOn||!document.body.classList.contains('route-live');
  const slipping=()=>s.absent && s.node==='hiding' && S.performer.layers.body?.name==='act3_unheld' && S.performer.layers.body.opts.phase==='slip';
  function takeHold(){
    const {mesh}=prop.pens[0];
    drawFrom={pos:mesh.position.clone(),quat:mesh.quaternion.clone()};
    start=null;phase='strike';target.hidden=true;
    lastFrame=performance.now();elapsed=0;
  }
  const reveal=(now,r)=>{
    if(now<until){target.hidden=true;if(edge)edge.canvas.style.visibility='hidden';return;}
    const L=Math.max(76,r.width*.157);
    if(!stamp){
      stamp=now;
      // Aim once. Following the cursor every frame would move the target
      // out from under a player who is already trying to catch it.
      const x=(pointer.x-r.left)/r.width, y=(r.bottom-pointer.y)/L;
      const near=x>=.05 && x<=.95 && y>=0 && y<=.56;
      const side=x>.5?1:-1;
      aim=near ? {x,y:clamp(y,.19,.5)} :
        {x:.5+side*[.37,-.18,.05][attempt],y:[.26,.34,.42][attempt]};
    }
    const t=(now-stamp)/1000;
    const q=teasePose(t,attempt,aim);
    if(retreat){
      const k=clamp((now-retreat.time)/245,0,1);
      q.x=retreat.x+(attempt?-.045:.045)*k;
      q.lift=retreat.lift*(1-k*k);
      q.angle=retreat.angle+(attempt?.27:-.27)*k;
      q.done=k>=1;
    }
    cap=q;
    const x=r.left+r.width*q.x,y=r.bottom-L*q.lift;
    pose={x:x+Math.cos(q.angle)*L*.45,y:y+Math.sin(q.angle)*L*.45,angle:q.angle,length:L};
    if(!edge)edge=grabLayer(prop);
    draw('tease_cap',edge,pose);clip();
    showTarget(x,Math.min(y+6,r.bottom-19),0,44,38);
    target.hidden=q.lift<.12;
    if(q.done){
      // Persist the end of each pass, including her final withdrawal.
      WW.director.st.said.penPasses=++attempt;
      WW.director.save();
      stamp=0;retreat=null;until=now+550;target.hidden=true;
      edge.canvas.style.visibility='hidden';
      if(attempt===3){phase='hidden';destroy(edge);edge=null;}
    }
  };
  function tick(now){
    if(!valid())return;
    raf=requestAnimationFrame(tick);
    const r=rect();
    if(phase==='hold'||phase==='hidden')return;
    if(phase==='strike'){
      if(obscured()){edge.canvas.style.visibility='hidden';lastFrame=now;return;}
      edge.canvas.style.visibility='';
      // Don't spend the struggle while a fresh shader compiles or the tab is hidden.
      elapsed+=clamp((now-lastFrame)/1000,0,.085);
      lastFrame=now;
      if(!pose){
        drawOut(prop,drawFrom,elapsed);
        if(elapsed<CLEAR)return;
        pose=projection(prop);
        prop.setHeroOffscreen(true);
      }
      const lock=s.choices.includes('pull_pen');
      const active=interceptPose(pose,r.bottom,elapsed,lock);
      draw('intercept',edge,active);clip(active.y);
      if(!rested && elapsed>=CONTACT){
        rested=true;
        WW.audio.sfx('old_pen_catch',{pan:.23});
        WW.bus.emit('pen:intercept',{});
      }
      if(!lock && elapsed>=2.87 && !drawFrom.slid){
        drawFrom.slid=true;
        WW.audio.sfx('old_pen_shift',{pan:.18});
      }
      if(active.done){
        if(lock)startTable(active);
        else{phase='hold';choose('intercept_pen');}
      }
      return;
    }
    const hidden=busy||(!slipping() && ((!empty&&WW.action.busy())||(s.absent&&!S.rig.frozen)))||obscured()||r.bottom<=0||r.top>=innerHeight;
    target.hidden=hidden;
    if(edge)edge.canvas.style.visibility=hidden?'hidden':'';
    if(hidden){pausedAt??=now;return;}
    if(pausedAt!=null){
      if(stamp)stamp+=now-pausedAt;
      if(retreat)retreat.time+=now-pausedAt;
      until+=now-pausedAt;pausedAt=null;
    }
    if(phase==='tease'){reveal(now,r);return;}
    if(phase==='slot'){
      const p=projection(prop);
      const coarse=matchMedia('(pointer:coarse)').matches;
      const len=Math.max(coarse?40:26,p.length*.29);
      showTarget(p.cap.x+(p.x-p.cap.x)*.23,p.cap.y+(p.y-p.cap.y)*.23,p.angle,len,coarse?36:22);
    }
  }
  function startTable(contact,caught=false){
    WW.audio.sfx('old_pen_shift',{gain:-4});
    phase='hold';target.hidden=true;
    clip(contact.y);
    held={edge,pose:contact,caught};edge=null;
    choose('pull_pen');
  }
  function dodge(){
    if(phase!=='tease'||target.hidden||attempt>=2||retreat)return;
    retreat={...cap,time:performance.now()};
  }
  document.addEventListener('pointermove',e=>{
    remember(e);
    if(phase!=='tease'||target.hidden||e.pointerType!=='mouse'||attempt>=2)return;
    const r=target.getBoundingClientRect();
    const distance=Math.hypot(e.clientX-r.left-22,e.clientY-r.top-19);
    // A moving pointer prompts a real withdrawal. The cap stays live
    // until it has actually slipped out of the player's grasp.
    if(distance<54 && Math.hypot(e.movementX,e.movementY)>0)dodge();
  },{signal});
  target.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||busy||obscured())return;
    e.preventDefault();e.stopPropagation();
    remember(e);
    if(phase==='tease'){
      if(!pose||target.hidden)return;
      startTable(pose,true);
      return;
    }
    if(phase!=='slot')return;
    target.setPointerCapture(e.pointerId);
    start=[e.clientX,e.clientY];
    anchor=null;
    travel=0;
  });
  target.addEventListener('pointermove',async e=>{
    if(!start||!target.hasPointerCapture(e.pointerId)||busy)return;
    const r=rect(),dx=e.clientX-start[0],dy=e.clientY-start[1];
    travel=Math.hypot(dx,dy);
    if(empty){
      const distance=clamp(r.width*.025,10,24);
      if(anchor){
        // Rocking the same held pointer back counts as releasing the tension.
        if((anchor.x-e.clientX)*anchor.ux+(anchor.y-e.clientY)*anchor.uy<distance*.66)return;
        start=[e.clientX,e.clientY];anchor=null;
        return;
      }
      if(travel<4)return;
      const pull=clamp(Math.max(Math.abs(dy),travel*.67)/distance,0,1);
      WW.action.frame('old_pen','pen_lift',()=>liftInSlot(prop,pulls,pull,clamp(dx/distance,-1,1)),'story');
      if(pull>=1){
        WW.audio.sfx('old_pen_lift',{variant:pulls+1,pan:.36});
        pulls++;
        anchor={x:e.clientX,y:e.clientY,ux:dx/travel,uy:dy/travel};
        if(pulls===3){
          edge=grabLayer(prop);takeHold();
        }
      }
      return;
    }
    if(travel<4)return;
    if(WW.action.busy()&&!slipping())return;
    liftInSlot(prop,guard?0:2,1,clamp(dx/24,-1,1));
    busy=true;start=null;
    const take=!guard;
    if(take){
      WW.audio.sfx('old_pen_lift',{variant:3});
      WW.director.reclaimBody();
      await WW.action.settled();
      if(!valid())return;
    }
    const off=S.performer.on('old_pen_contact',()=>{
      if(!valid())return;
      WW.audio.sfx(take?'old_pen_catch':'finger_desk_tap',{gain:take?0:2});
      WW.bus.emit('pen:contact',{take});
      if(take){
        retrieving=true;
        choose('take_pen');
      }
    });
    try{
      const result=await WW.action.perform({id:'protect_old_pen',args:{retrieve:take}},{source:'story'});
      if(!valid())return;
      if(!result.done)throw Error('旧笔动作中断');
      if(!take)prop.placePenInSlot(0);
    }finally{off();busy=false;if(take)S.idle(true);}
  });
  target.addEventListener('lostpointercapture',()=>{
    if(!start)return;
    start=null;
    anchor=null;
    if(empty){
      liftInSlot(prop,pulls,0,0);
      WW.action.endTrack('old_pen');
    }
  });
  cleanup(()=>{
    cancelAnimationFrame(raf);target.remove();
    if(held && signal.reason?.nextNode!=='clear'){
      destroy(held.edge);
      held=null;
    }
    if(edge)destroy(edge);
    if(empty && phase==='slot'){
      prop.setHeroOffscreen(false);
      WW.action.endTrack('old_pen');
    }
    if(!held&&!retrieving&&!empty)prop.setHeroOffscreen(false);
  });
  raf=requestAnimationFrame(tick);
}
