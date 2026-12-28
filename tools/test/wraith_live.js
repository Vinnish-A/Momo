// 仅在隔离副本由 Playwright 注入。录取浏览器实际输出的 Web Audio 两声道。
(() => {
  const now = () => performance.now();
  const buses = new Set(), connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    const result = connect.apply(this, args);
    if (args[0] === this.context.destination) buses.add(this);
    return result;
  };
  window.captureAudio = async (ctx) => {
    const source = `registerProcessor("live-tape",class extends AudioWorkletProcessor{
      constructor(){super();this.n=0;}
      process([channels]){
        const n=this.n++;
        if(channels.length){
          const a=channels[0],b=channels[1]||a, samples=new Int16Array(a.length*2);
          for(let i=0;i<a.length;i++){
            samples[i*2]=Math.max(-1,Math.min(1,a[i]))*32767;
            samples[i*2+1]=Math.max(-1,Math.min(1,b[i]))*32767;
          }
          this.port.postMessage({n,at:currentFrame,samples},[samples.buffer]);
        }
        return true;
      }
    });`;
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
    const tap=new AudioWorkletNode(ctx,'live-tape',{numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'});
    const blocks=[];
    tap.port.onmessage=e=>blocks.push(e.data);
    const outputs=[...buses].filter(b=>b.context===ctx);
    if(!outputs.length)throw Error('找不到游戏输出总线');
    for(const bus of outputs)bus.connect(tap);
    const clock=ctx.createConstantSource();
    clock.offset.value=0;
    clock.connect(tap); clock.start();
    while(blocks.length<10)await new Promise(requestAnimationFrame);
    const sync={ms:now(),audioTime:ctx.currentTime};
    window.endMix=()=>{
      const size=blocks[0].samples.length/2;
      const pcm=new Int16Array(blocks.length*size*2);
      const refs=blocks.map(({at,n,samples},i)=>{
        if(n!==blocks[0].n+i||samples.length!==2*size)throw Error('总线采集缺块 '+i);
        pcm.set(samples,i*size*2);
        return at-i*size;
      });
      refs.sort((a,b)=>a-b);
      const first=refs[Math.floor(refs.length/2)];
      const counters=blocks.map(({at,n})=>[n,at]);
      const bytes=new Uint8Array(pcm.buffer);
      let str='';
      for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return {raw:btoa(str),audioFirstSample:first,audioEndSample:first+pcm.length/2,
              counters,blockSize:size,outputs:outputs.length,sync,
              device:{dpr:devicePixelRatio,viewport:[innerWidth,innerHeight],timeOrigin:performance.timeOrigin,
                      sampleRate:ctx.sampleRate,outputLatency:ctx.outputLatency}};
    };
  };

  if(location.pathname==='/') {
    // 门外主游戏从创建声音总线起自动录音。所有重新进入仍走原按钮和故事回执。
    requestAnimationFrame(function listen(){
      if(window.WW?.audio?.ctx?.state==='running') window.liveMix=captureAudio(WW.audio.ctx);
      else requestAnimationFrame(listen);
    });
  }

  window.towerFeed=(name,rolls)=>{
    const {state:s,monsterRig:rig,backstageSystem,renderer}=g0.tower, l=tongzilouLab;
    const gl=renderer.getContext();
    g0.device={renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
    g0.replay=rolls;
    g0.frame=0;
    for(const type of ['keydown','keyup']) window.addEventListener(type,e=>g0.event(type,{code:e.code,trusted:e.isTrusted}),true);
    const preset={room314:'easter_0314',stairs:'stair_east',door:'true_target'}[name];
    l.applyPreset(preset);
    if(name!=='room314') {
      const x=name==='stairs'?10:s.px>0?-16:16;
      l.setWraith({x,y:s.py,z:0,floor:s.floor,mode:'chase',active:true,onStairs:false,stunTimer:0,losDuration:0,
                   yaw:x<s.px?Math.PI/2:-Math.PI/2});
    }
    g0.event('start',{preset,pos:[s.px,s.py,s.pz],yaw:s.yaw,floor:s.floor,monster:l.getState().monster});
    let prev, last=l.foley.eventLog.at(-1);
    requestAnimationFrame(function tick(rafMs){
      const m=s.monster, rt=backstageSystem.rt, log=l.foley.eventLog;
      const row={frame:++g0.frame,ms:now(),rafMs,audioTime:l.foley.ctx.currentTime,
        pos:[s.px,s.py,s.pz],floor:s.floor,zone:s.zone,yaw:s.yaw,lamps:l.lampStates().map(x=>x.intensity),
        monster:[m.x,m.y,m.z],mode:m.mode,monsterFloor:m.floor,stairs:m.onStairs,active:m.active,
        action:rig.root.visible?rig.poseId:null,safe:!!s.sheltered314,push:rt.trueDoorPushProgress,
        pushing:rt.trueDoorPushing,slammed:rt.entrySlammed,caught:!!s.grabbed};
      g0.rows.push(row);
      for(const e of log.slice(log.indexOf(last)+1))g0.events.push({type:'foley',ms:e.t*1000,name:e.key,frame:row.frame});
      last=log.at(-1);
      const key=[s.floor,s.zone,m.mode,m.onStairs,row.action,row.safe,row.pushing,row.slammed,row.caught].join('/');
      if(key!==prev)g0.event('state',{key});
      prev=key;
      requestAnimationFrame(tick);
    });
  };
})();
