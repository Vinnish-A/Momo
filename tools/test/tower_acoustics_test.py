"""桌面实机的脚步、触框同帧、门洞传声、回头与退场。用实际音频，物理步进不等待绘制。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


def instrument(route):
    r = route.fetch()
    body = r.text()
    for needle, before in (
        ('window.tongzilouLab = {', 'window.mix={acoustics,state,hunt,audio,roomsList,listenerSpaceOf};'),
        ('function renderFrame() {', 'function renderFrame() {return;'),
    ):
        assert body.count(needle) == 1
        body = body.replace(needle, before + needle if needle.startswith('window') else before)
    route.fulfill(response=r, body=body)


SCENE = """async()=>{
  const l=tongzilouLab, {state:s,acoustics:fx,hunt,audio,roomsList}=mix;
  await l.whenAssetsReady();
  await audio.ctx.resume();
  const need=(ok,what)=>{if(!ok) throw Error(what)};
  const {soundPath}=await import('/js/tower-acoustics.js');
  const {gallerySight}=await import('/js/tower-gallery.js');
  const pt=(x,z,floor=5)=>({x,z,floor});
  const path=(l,r)=>soundPath(l,r,roomsList);
  for (const side of [1,-1]){
    const ear=pt(0,-4.45);
    const hall=path(ear,pt(4*side,0));
    need(hall.via.length===2 && hall.via[0].x===side*1.25 && hall.via[1].x===side*2.3,'wrong washroom portal');
    need(hall.filterFreq<path(ear,pt(side*1.25,-2)).filterFreq,'threshold clarity');
    const stairs=path(pt(side*8,0),pt(side*12,0,4));
    need(stairs.via[0].x*side>18 && stairs.filterFreq<1500,'stairs');
  }
  const wall=path(pt(-8,1.8),pt(-8,5.85));
  need(wall.via.length>=3 && wall.horizontal>14,'sound passed through a window');
  const room=roomsList.find(q=>q.floor===5 && q.x===8 && q.z<0);
  const before=room.doorAngle;
  room.doorAngle=0;
  const inside=pt(room.x,-3);
  const closed=path(inside,pt(room.x,0));
  room.doorAngle=1.32;
  need(closed.filterFreq<1000 && path(inside,pt(room.x,0)).via.length===0, 'room door');
  need(path(inside,pt(16,0)).via[0].x===room.x,'sound missed doorway');
  room.doorAngle=before;
  // 声线穿过第一道门时，还要查对面的墙。交换听者和声源后必须走同一段路。
  const north=roomsList.find(q=>q.floor===5 && q.x===-8 && q.z<0);
  const saved=north.doorAngle;
  north.doorAngle=1.32;
  for (const [a,b] of [[pt(-8,-3),pt(-8,5.85)],[pt(-1.25,-4.45),pt(-2.7,5.85)]]) {
    const fwd=path(a,b), rev=path(b,a);
    need(fwd.via.length>=2 && fwd.filterFreq<18000 && fwd.horizontal>Math.hypot(a.x-b.x,a.z-b.z),
      'leak beyond open door');
    need(Math.abs(fwd.horizontal-rev.horizontal)<1e-6 && rev.filterFreq===fwd.filterFreq,'one-way wall');
  }
  need(!path(pt(-1.25,-4.45),pt(-1.25,5.85)).via.length,'clear line across two entrances');
  north.doorAngle=saved;
  const traces=[];
  let tick, samples=[],hits=[];
  const play=audio.playSample.bind(audio);
  audio.playSample=(key,opts)=>{
    const h=play(key,opts);
    if(key.startsWith('step_barefoot_') || key==='nail_scratch_plaster')
      samples.push({key,tick,pos:opts.pos,loaded:!!h,cut:hunt.cutting()});
    return h;
  };
  WW.bus.on('wraith:contact',h=>hits.push({part:h.part,tick,cut:hunt.cutting()}));
  l.submitKeypadCode(l.getState().keypadCode);
  for(const side of [1,-1]){
    l.applyPreset('monster_chase');
    l.setWraith({x:5*side,z:0,y:12.8,yaw:0,floor:5,active:true,mode:'chase',
      losDuration:0,stunTimer:0,onStairs:false,prevInWashroomDoorway:false});
    l.setPose({x:1.34*side,z:-1,y:12.8,yaw:0,floor:5,zone:'corridor',pitch:0});
    samples=[];hits=[];
    for(tick=0;tick<240;tick++){
      const run=tick<70;
      l.step(1,{live:true,yaw:run?0:Math.PI,forceSprint:run,forceFwd:run},true);
      if(samples.some(a=>a.key==='nail_scratch_plaster'))break;
    }
    const feet=hits.filter(h=>h.cut&&h.part.startsWith('foot')).map(h=>h.tick);
    const sound=samples.filter(q=>q.cut&&q.key.startsWith('step_barefoot')).map(q=>q.tick);
    const finger=hits.filter(h=>h.part==='fingerR');
    const scratch=samples.filter(q=>q.key==='nail_scratch_plaster');
    need(feet.length>0 && String(feet)===String(sound),'missing or duplicate footsteps '+JSON.stringify({feet,sound,events:hunt.status().events}));
    need(samples.every(e=>e.loaded),'missing buffer');
    need(scratch.length===1 && finger.length===1 && scratch[0].tick===finger[0].tick,'contact mismatch');
    need(scratch[0].pos.x*side>0,'scratch from wrong door');
    traces.push({side,feet,finger:tick,x:scratch[0].pos.x});
  }
  audio.playSample=play;
  fx.reset();
  Object.assign(s,{floor:5,px:0,pz:-4.45,py:12.8,zone:'washroom',yaw:Math.PI,lookBackBlend:0});
  fx.update(false);
  const handle=fx.voice('ch01',{x:4,y:12.8,z:0,floor:5},.4);
  await new Promise(r=>setTimeout(r,65));
  const x=handle.panner.positionX.value;
  s.lookBackBlend=1;
  fx.update(false);
  await new Promise(r=>setTimeout(r,130));
  const turned=handle.panner.positionX.value;
  need(x<0 && turned>0,'source did not turn '+x+' '+turned);
  Object.assign(s,{px:-8,pz:5.85,zone:'gallery'});
  fx.update(false);
  need(audio.activeLoops.gallery_rain_loop?.src && !audio.activeLoops.wash_leak_loop?.loggedActive,'gallery rain');
  s.zone='target_room';fx.update(false);
  need(!audio.activeLoops.gallery_rain_loop.loggedActive,'rain continued into room');
  need(!audio.ghostStepHandles.length,'stale feet');
  // 站在碰撞已经交给外廊、耳朵还没过门槛的区间，声源仍应在前方。
  const gates=[];
  const emit=audio.playSample;
  let projection;
  audio.playSample=(_,opts)=>{projection=opts.pos};
  for(const [x,sx,zs] of [[-1.25,-5,[1.3,1.55,1.68,3]],[-19.15,-10,[2.12,2.35,2.48,3.7]]]){
    for(const z of zs){
      Object.assign(s,{floor:5,px:x,pz:z,py:12.8,yaw:0,lookBackBlend:0,zone:'gallery'});
      const from=pt(x,z), to=pt(sx,0);
      for(const [a,b] of [[from,to],[to,from]]){
        const route=[a,...path(a,b).via,b];
        for(let i=1;i<route.length;i++){
          const u=route[i-1],v=route[i];
          need(gallerySight(u.x,u.z,v.x,v.z),'sound through wall '+JSON.stringify(route));
        }
      }
      fx.voice('ch01',{...to,y:12.8},.4);
      need(projection.z<0 && projection.x*(sx-x)>0,'gate reversed '+JSON.stringify({x,z,projection}));
      gates.push(+projection.z.toFixed(3));
    }
  }
  audio.playSample=emit;
  // 灯灭瞬间回头，只更新一次。三次起音均不可被排队时预写的旧方位覆盖。
  await audio.ctx.suspend();
  const wet=[];
  audio.playSample=function(id,opts){
    const h=emit.call(this,id,opts);
    if(id.startsWith('step_barefoot_')) wet.push({...opts,h});
    return h;
  };
  Object.assign(s,{floor:3,px:-1,pz:0,py:6.4,pitch:0,yaw:-Math.PI/2,lookBackBlend:0,zone:'corridor'});
  need(hunt.force('watcher'),'watcher');
  for(let i=0;i<140 && !wet.length;i++)hunt.tick(1/60,i/60);
  need(wet.length===3 && wet.every((q,i)=>q.h && q.delay===[.18,.42,.62][i]),'missing wet steps');
  s.lookBackBlend=1;
  fx.update(false);
  await audio.ctx.resume();
  const start=audio.ctx.currentTime;
  for(const cue of wet){
    while(audio.ctx.currentTime-start<cue.delay+.04) await new Promise(r=>setTimeout(r,10));
    const p=cue.h.panner;
    need(Math.hypot(p.positionX.value+cue.pos.x,p.positionZ.value+cue.pos.z)<.01,
      'turn before wet step '+JSON.stringify({delay:cue.delay,pos:cue.pos,x:p.positionX.value,z:p.positionZ.value}));
  }
  audio.playSample=emit;
  fx.reset();
  // 在独立声道上渲染相同的右指实录。检验两侧真实输出，不能只对照事件的位置字段。
  const {towerAcoustics}=await import('/js/tower-acoustics.js');
  const stereo=[];
  Object.assign(s,{floor:5,py:12.8,yaw:Math.PI,px:0,pz:-4.45,zone:'washroom',lookBackBlend:0});
  for(const side of [-1,1]){
    const ctx=new OfflineAudioContext(2,48000,48000);
    const engine=Object.assign(Object.create(Object.getPrototypeOf(audio)),{
      ctx,master:ctx.createGain(),buffers:audio.buffers,initialized:true,enabled:true,eventLog:[]});
    engine.master.connect(ctx.destination);
    const channel=towerAcoustics({state:s,roomsList,audio:engine,ear:mix.listenerSpaceOf,floorHeight:3.2,eyeHeight:1.66,chaseSpeed:2.1});
    channel.contact({part:'fingerR',point:[side*.75,14.02,-1.62]},{floor:5},3,false);
    const pcm=await ctx.startRendering();
    const power=k=>pcm.getChannelData(k).reduce((sum,v)=>sum+v*v,0);
    const db=10*Math.log10(power(0)/power(1));
    need(Number.isFinite(db) && db*side>0,'HRTF output reversed or silent '+db);
    stereo.push(db);
  }
  return {traces,x,turned,detour:wall.horizontal,stereo,gates,wet:wet.map(p=>p.delay)};
}"""


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        g = browser.new_page(viewport=dict(width=1280, height=720))
        g.set_default_timeout(120000)
        errors = []
        g.on("pageerror", lambda exc: errors.append(str(exc)))
        g.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
        g.route("**/dev/tongzilou.html?*", instrument)
        g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0511')
        g.wait_for_function('!!window.tongzilouLab')
        g.mouse.click(200, 200)
        print(g.evaluate(SCENE))
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
