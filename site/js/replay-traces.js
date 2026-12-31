// 868 has two different clocks. The figure in the archive walks while the
// footage is paused. The live impact starts only after closing the window.
(function ({ WW }) {
  const B=WW.bus;
  const models=import('/motions/motions/archive-868.js');
  const full='d0868', segment='clip_xiaolin';
  const noticedAfter=.25;
  const frame=(id,draw)=>WW.action.frame('archive',id,draw,'replay');
  let archive, pending;
  WW.replayImpact=()=>pending;

  // Compile and actually draw a frame before attaching the canvas. Closing
  // while the replay buffers must still show the start of the lunge.
  async function prepareImpact() {
    const [{liveImpact},T]=await Promise.all([models,import('three')]);
    const actor=liveImpact(WW.stage.rig);
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    const camera=new T.PerspectiveCamera(42,1,.01,3);
    const scene=new T.Scene();
    scene.add(actor.root);
    const canvas=renderer.domElement;
    canvas.className='replay-slam';
    let w=0,h=0;
    function draw(t){
      if(w!==innerWidth || h!==innerHeight){
        w=innerWidth; h=innerHeight;
        renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2200000/(w*h))));
        renderer.setSize(w,h,false);
        camera.aspect=w/h; camera.updateProjectionMatrix();
      }
      actor.pose(t,camera.aspect,WW.safeMode);
      renderer.render(scene,camera);
    }
    const glass=WW.audio.preload(['pound_take']);
    draw(.1);
    await glass;
    return { canvas,draw,dispose(){
      canvas.remove();
      actor.dispose(); renderer.dispose(); renderer.forceContextLoss();
    }};
  }

  async function slam(shot) {
    const {canvas,draw,dispose}=await shot;
    let t=0,last=null,hit=false;
    const D=WW.director;
    try {
      while (t<.47) {
        const now=await new Promise(requestAnimationFrame);
        if (D.st.ended || WW.climax?.running || D.kicking) return;
        if (document.hidden || D.peakOn || WW.ui.launcher?.isOpen() || WW.ui.vodPlayer.isOpen()) { last=null; continue; }
        if(!canvas.isConnected) {
          (document.fullscreenElement || document.body).append(canvas);
        }
        if(last!=null) t=Math.min(hit ? .47 : .10,t+Math.min(.05,(now-last)/1000));
        last=now;
        frame('archive_live_impact',()=>draw(t));
        if(!hit && t>=.1) {
          hit=true;
          WW.audio.sfx('pound_take',{bus:'fx',variant:WW.safeMode?3:6,gain:WW.safeMode?-7:0});
          D.st.said.endSlam=true;
          D.save();
          // The replay has already released its pen rest and the edge peek.
          // Settle the real host behind the close-up; never wake an empty chair.
          if(!D.herAway && !WW.story.current.absent && !WW.stage.herHidden &&
             WW.stage.performer.mode==='study' && !WW.action.busy()) {
            WW.stage.resumeWriting();
          }
        }
      }
    } finally {
      dispose();
      WW.action.endTrack('archive',hit);
      pending=null;
    }
    B.emit('replay:slammed');
  }

  function clear() {
    if(!archive?.mode) return;
    const a=archive;
    a.figure.root.visible=false;
    // Seeking or tapping pause without seeing motion never moves her closer.
    if(a.mode==='approach' && a.noticed){
      WW.store.set('archiveDistance',Math.min(8.8,a.time));
    }
    a.mode=null;
    a.hum?.stop(); a.scratch?.stop();
    a.hum=a.scratch=null;
    WW.action.endTrack('archive');
  }

  // Advance from a real, visible frame of the replay WebGL stage. The
  // performer has its own pause; the curtain, table and chair still occlude.
  function step(a,now) {
    if(!a.mode || archive!==a) return;
    if(document.hidden || WW.ui.launcher?.isOpen()) { a.last=null; return; }
    const flash=a.mode==='flash';
    if(a.last!=null) a.time+=Math.min(.09,Math.max(0,now-a.last)/1000);
    a.last=now;
    if(flash && a.time>=.38) { clear(); return; }
    frame('archive_'+a.mode,()=>a.figure.pose(a.time,flash));
    if(flash)return;
    a.scratch?.panTo?.(a.figure.root.position.x * 1.4);
    if(!a.noticed && a.time-a.start>=noticedAfter){
      a.noticed=true;
      if(a.id===full)B.emit('replay:shadow');
    }
  }

  // Called once at the end of the actual VOD stage load, before playback.
  WW.mountReplayTrace=async stage=>{
    const a=archive;
    if(!a) return;
    const {recording}=await models;
    if(archive!==a) return;
    a.figure=recording(stage);
    a.off=stage.on('frame',({now})=>step(a,now));
    a.figure.root.visible=true;
    stage.renderer.compile(stage.scene,stage.camera);
    a.figure.root.visible=false;
  };
  B.on('vod:open',({id,vod})=>{
    if(id!==full && id!==segment) return;
    const at=vod.moments.find(m=>m.id==='xiaolin').at;
    const shot=id===full && !pending && !WW.director.st.said.endSlam ? prepareImpact():null;
    archive={id,at,shot};
    WW.audio.preload(['lamp_hum','glass_creak']);
  });
  B.on('vod:close',({id,reason})=>{
    if(id!==archive?.id)return;
    const {off,figure,shot}=archive;
    clear(); off?.(); figure?.dispose();
    archive=null;
    if(!shot) return;
    if(reason==='button'||reason==='close') {
      pending=slam(shot);
    } else shot.then(s=>s.dispose());
  });

  // Crossing this time by scrubbing never emits vod:cross. The flash itself
  // has no sound cue, including on repeat visits.
  B.on('vod:cross',({id,moment})=>{
    const a=archive;
    if(id!==a?.id || !a.figure || moment!=='xiaolin' || a.mode)return;
    a.mode='flash'; a.time=0; a.last=null;
    step(a,performance.now());
  });
  B.on('vod:seek',clear);
  B.on('vod:play',clear);
  B.on('vod:pause',({id,t,manual})=>{
    const a=archive;
    if(!a || a.id!==id)return;
    clear();
    if(!manual || !a.figure || t<a.at-14 || t>=a.at+21) return;
    a.mode='approach';
    a.noticed=false;
    a.last=null;
    a.start=a.time=WW.store.get('archiveDistance',0);
    step(a,performance.now());
    a.hum=WW.audio.sfx('lamp_hum',{bus:'fx',gain:6,loop:true});
    a.scratch=WW.audio.sfx('glass_creak',{gain:-14,pan:a.figure.root.position.x*1.4,loop:true,rate:.76});
  });
  document.addEventListener('visibilitychange',()=>{ if(archive)archive.last=null; });
})(window);
