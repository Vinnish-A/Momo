// 这几场演出只接管当前剧情票据，正常断网重连及被踢结算仍归 outside。
(function (root) {
  'use strict';
  const { WW }=root;
  const visible=()=>!document.hidden && !WW.ui.live.isPaused() &&
    !WW.games.running && !WW.vod?.cur && !WW.director.modalOpen &&
    document.body.classList.contains('route-live');
  function waitFor(ctx, predicate) {
    return new Promise(resolve=>{
      const stop=()=>{clearInterval(timer);ctx.signal.removeEventListener('abort',stop);resolve();};
      const timer=setInterval(()=>{if(predicate())stop();},80);
      if(!ctx.valid()||predicate())stop();
      else ctx.signal.addEventListener('abort',stop,{once:true});
    });
  }
  let room;
  const prepare=()=>room ||= import('./death-room.js').then(m=>m.prepare(WW.stage))
    .catch(e=>{room=null;throw e;});
  function preload(){
    WW.audio.preload(['afterimage','pound_heavy','corridor_iron_knock']);
    prepare().catch(e=>console.error('死亡房间预载',e));
  }
  async function death(ctx) {
    const {stage:S,audio:A,director:D}=WW;
    const set=await prepare();
    await waitFor(ctx,visible);
    if(!ctx.valid())return;
    D.calm=true;
    const wasPlaying=A.state().music.playing;
    let cue;
    try{
      S.idle(false);
      // Leave the current stroke alone. If she is between activities,
      // settle into writing before exposing the other room.
      S.gaze('desk',{hold:7600});
      if(!S.writeActive)S.play('write',{now:true,force:true,ms:11000});
      await ctx.wait(1000);
      await waitFor(ctx,visible);
      const start=performance.now();
      await waitFor(ctx,()=>visible() && (S.writeActive && S.rig.penOn || performance.now()-start>1600));
      if(!ctx.valid())return;
      await new Promise(requestAnimationFrame);
      if(!ctx.valid())return;
      if(wasPlaying)A.music.pause();
      set.show();
      cue=A.sfx('afterimage',{bus:'music'});
      WW.bus.emit('death:room',{on:true});
      let left=6000,last=performance.now();
      await waitFor(ctx,()=>{
        const now=performance.now();
        if(visible())left-=now-last;
        last=now;return left<=0;
      });
    }finally{
      cue?.stop(); set.hide();
      if(wasPlaying)A.music.resume({same:true});
      S.gaze(null); S.idle(true); D.calm=false;
      WW.bus.emit('death:room',{on:false});
    }
  }
  async function blackout(ctx) {
    const {audio:A,director:D}=WW;
    const {prepare:actor}=await import('./behind.js');
    const ghost=await actor();
    await waitFor(ctx,visible);
    if(!ctx.valid())return;
    const screen=document.createElement('div');
    screen.className='simulated-cut';
    screen.style.cssText='position:fixed;inset:0;background:black;z-index:2147483600;overflow:hidden';
    D.calm=true;
    const stop=new AbortController(), sounds=[];
    const interrupt=()=>stop.abort();
    ctx.signal.addEventListener('abort',interrupt,{once:true});
    try{
      await new Promise(requestAnimationFrame);
      if(!ctx.valid())return;
      document.documentElement.classList.add('room-disconnected');
      (document.fullscreenElement||document.body).append(screen);
      A.cut('silence');
      for(const [delay,key,gain,rate] of [[0,'pound_heavy',2,1],[.53,'corridor_iron_knock',0,.93],[.98,'corridor_iron_knock',0,1],[2.13,'pound_heavy',0,.95]])
        sounds.push(A.sfx(key,{bus:'fx',gain,rate,delay,pos:{x:-.65,y:0,z:1.3}}));
      await ctx.wait(2200);
      if(!ctx.valid())return;
      await waitFor(ctx,()=>!document.hidden&&!WW.ui.live.isPaused());
      if(!ctx.valid())return;
      await ghost.show(screen,stop.signal,4.8,0);
      await waitFor(ctx,()=>!document.hidden&&!WW.ui.live.isPaused());
      if(ctx.valid())await ctx.wait(160);
    }catch(e){if(!stop.signal.aborted)throw e;}
    finally{
      ctx.signal.removeEventListener('abort',interrupt);
      interrupt(); ghost.dismiss(); screen.remove();
      document.documentElement.classList.remove('room-disconnected');
      for(const sound of sounds)sound?.stop();
      A.cut('restore');D.calm=false;
    }
  }
  async function wand(ctx){
    const set=await prepare();
    if(!ctx.valid())return;
    let timer,accept;
    const restore=()=>{clearTimeout(timer);if(set.active)set.hide();};
    // Submit the sweep on contact. Only an accepted rescue owns a visual
    // tail in woken. Losing the race to a timeout or the pen cancels it.
    ctx.cleanup(()=>{
      if(ctx.signal.reason?.nextNode!=='woken')WW.wand.cancel();
    });
    const off=WW.bus.on('story:node',({node})=>{
      if(node!=='woken' || !accept){WW.wand.cancel();return;}
      accept();
      set.show();
      timer=setTimeout(restore,400);
    });
    try{
      await WW.wand.absent({onSweep(confirm){
        accept=confirm;
        ctx.choose('track_wand');
      }});
    }finally{off();restore();}
  }
  WW.roomTurns={preload,death,blackout,wand};
})(window);
