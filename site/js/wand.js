// The actor owns the catch. The page owns the pointing device, toy overlay,
// short bell and room's still. Take the still before the private death flash.
(function (root) {
  'use strict';
  const { WW } = root;
  const art=import('/motions/fixtures/cat-wand.js');
  let active;
  function session(stage, state, absent, onSweep) {
    const overlay=document.createElement('canvas');
    overlay.className='cat-wand';
    overlay.style.cssText='position:absolute;inset:0;pointer-events:none';
    const ctx=overlay.getContext('2d'),host=stage.host,cam=stage.camera;
    const project=p=>p.clone().project(cam);
    const bounds=stage.headBox(.04);
    const life=new AbortController();
    const V=state.tip.constructor;
    let painter, latest, previousDX=0, prevSpeed=0, rang=-1, held=false;
    let portrait, ended=false, lastAt, time=0, seen=false, revealAt;
    let best=-Infinity, nextFrame=0, chime;
    let inputLeft=Infinity,inputRight=-Infinity,direction=0,returned=false;
    // 铃声只跟随玩具的惯性，不读取眼睛位置、判定结果或累计进度。
    let swingDir=0, swingEdge;
    let playTime=0,lastSweep=-1,resolve;
    const done=new Promise(r=>resolve=r);
    const frozen=stage.rig.frozen;
    if (absent && !frozen) stage.rig.freeze();
    host.appendChild(overlay);
    art.then(({createToy})=>painter=createToy());

    function move(e) {
      if (!e.isPrimary || document.hidden || WW.ui.live.controls.state().paused) return;
      const r=host.getBoundingClientRect(), touch=e.pointerType==='touch';
      const x=(e.clientX-r.left)/r.width;
      const y=(e.clientY-r.top-(touch ? Math.min(38,.12*r.height) : 0))/r.height;
      if(absent && !returned){
        // Measure the player's turn, not the feather easing in from its spawn point.
        const [left,top,width,height]=bounds;
        const u=(x-left)/width, v=(y-top)/height;
        if(v>=.2 && v<=.9){
          inputLeft=Math.min(inputLeft,u);
          inputRight=Math.max(inputRight,u);
          if(!direction && inputRight-inputLeft>=.42)direction=u===inputRight?1:-1;
          if(direction) returned=(direction>0?inputRight-u:u-inputLeft)>=.22;
        }
      }
      const ray=new V(2*x-1,1-2*y,.5).unproject(cam).sub(cam.position);
      state.target.copy(cam.position).addScaledVector(ray,(.365-cam.position.z)/ray.z);
      state.pointer=true;
    }
    if (!state.demo) {
      overlay.style.pointerEvents='auto';overlay.style.touchAction='none';overlay.style.cursor='none';
      const opts={signal:life.signal};
      overlay.addEventListener('pointerdown',e=>{
        overlay.setPointerCapture(e.pointerId);
        e.stopPropagation();move(e);
      },opts);
      overlay.addEventListener('pointermove',move,opts);
      overlay.addEventListener('click',e=>e.stopPropagation(),opts);
    }
    function grab() {
      const cv=document.createElement('canvas');
      cv.width=800;cv.height=450;
      const g=cv.getContext('2d');
      stage.compose(g,cv.width,cv.height);
      g.imageSmoothingQuality='high';
      g.drawImage(overlay,0,0,cv.width,cv.height);
      portrait=cv;
    }
    function putAway() {
      off();life.abort();overlay.remove();
    }
    function finish(success) {
      if (ended) return;
      ended=true;putAway();
      if (absent && !frozen) stage.rig.unfreeze();
      if (success && portrait) WW.ui.chat.push({kind:'wand_frame',cover:portrait.toDataURL('image/jpeg',.88),text:''},{now:true});
      active=null;
      resolve({seen:success&&seen});
    }
    function frame({now}) {
      // Release the pointer for her smile. Only a completed action posts the still.
      if (!absent && state.time>=state.playUntil) return putAway();
      if (document.hidden || WW.ui.live.controls.state().paused || !painter) {lastAt=null;return;}
      const dt=lastAt ? Math.min(.1,(now-lastAt)/1000) : 0;
      lastAt=now;
      if (absent) {
        time+=dt;
        state.tip.lerp(state.target,1-Math.exp(-dt*22));
      } else time=state.time;
      const q=project(state.tip), x=(1+q.x)/2,y=(1-q.y)/2;
      const ratio=Math.min(2,root.devicePixelRatio||1,2560/host.clientWidth);
      const w=Math.round(host.clientWidth*ratio),h=Math.round(host.clientHeight*ratio);
      if(!w||!h)return;
      if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h;}
      const dx=latest ? (x-latest.x)/Math.max(.01,dt) : 0;
      const speed=latest ? Math.hypot(x-latest.x,y-latest.y)/Math.max(.01,dt) : 0;
      const turn=dx*previousDX<-.018 || (prevSpeed>.11 && speed<.06);
      const caught=state.holding&&!held;
      let ring = turn || speed>.18 && prevSpeed<.12;
      if (absent) {
        ring=false;
        if (state.pointer) {
          swingEdge ??= x;
          const pull=x-swingEdge;
          if (pull*swingDir>0) swingEdge=x;
          else if (Math.abs(pull)>.009) {
            ring=true;
            swingDir=Math.sign(pull);
            swingEdge=x;
          }
        }
      }
      if (caught || (!state.holding && time-rang>(absent ? .16 : .33) && ring)) {
        rang=time;
        if(caught)chime?.stop();
        chime=WW.audio.sfx('wand_bell',{variant:caught?4:1+Math.floor(Math.random()*3),
          gain:caught?-2:Math.min(0,-5+speed*4),pan:x-.5,bus:'fx'});
      }
      const target=project(state.target);
      painter(ctx,x,y,dt,state.holding,{x:((target.x-q.x)*360*w/h),y:(q.y-target.y)*360});
      latest={x,y};held=state.holding;previousDX=dx;prevSpeed=speed;
      if(!absent) {
        // Keep a real, unobstructed frame from this interaction. Prefer the
        // catch or a change of expression over the toy parked off screen.
        if(time<nextFrame || x<.04 || x>.96 || y<.04 || y>.9)return;
        nextFrame=time+.14;
        const [left,top,width,height]=stage.headBox(.04);
        const u=(x-left)/width,v=(y-top)/height;
        const clear=Math.abs(u-.5)>.35 || v>.7;
        const reaction=state.poutAt>0 && time-state.poutAt>.3 && time-state.poutAt<1.1;
        const score=(state.holding?6:0)+(reaction?4:0)+(clear?3:0)+
          (turn?1:0)+Math.min(1,time/1.4)-Math.abs(Math.abs(u-.5)-.65)-Math.abs(v-.61);
        if(score>best+.3){best=score;grab();}
        return;
      }
      const [left,top,width,height]=bounds;
      if (!seen && state.pointer) {
        const u=(x-left)/width,v=(y-top)/height;
        // Let her miss several passes. Count short hesitations between strokes,
        // but never advance the reveal by parking the toy or playing off to the side.
        if(u>=-.45 && u<=1.45 && v>=.2 && v<=.9 && Math.abs(dx)>.05*width)lastSweep=time;
        if(time-lastSweep<.45)playTime+=dt;
        if (playTime>=3.6 && returned && Math.abs(dx)>.05*width &&
            u>=.06 && u<=.94 && v>=.35 && v<=.81) {
          seen=true;
          onSweep(()=>{revealAt=time;});
          grab();
        }
      }
      if (revealAt!==undefined && time-revealAt>=1.35) finish(true);
    }
    const off=stage.on('frame',frame);
    active={finish,state,done};
    return done;
  }

  WW.bus.on('action:start',e=>{
    if (e.id!=='cat_wand') return;
    const stage=WW.stage;
    const off=stage.performer.on('catWand',s=>{
      s.interactive=!s.demo;
      session(stage,s,false);
    });
    const end=WW.bus.on('action:end',r=>{
      if(r.id!=='cat_wand') return;
      off();end();active?.finish(r.done);
    });
  });
  WW.wand={
    cancel(){active?.finish(false);},
    get active(){return active?.state;},
    absent({onSweep}) {
      if (active) throw Error('已有逗猫棒演出');
      const stage=WW.stage;
      const tip=stage.camera.position.clone().set(.18,1.31,.365);
      return session(stage,{tip,target:tip.clone()},true,onSweep);
    },
  };
})(window);
