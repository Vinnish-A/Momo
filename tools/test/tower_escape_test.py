"""桌面五楼。摆好起点之后只输入方向、贴门、走跑和推门，不挪动玩家或追逐者。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


def inspect(route):
    response = route.fetch()
    marker = "window.tongzilouLab = {"
    assert response.text().count(marker) == 1
    route.fulfill(response=response, body=response.text().replace(
        marker, "window.probe={state,PHYSICS,keys,stepSimulation,alertWraith,audio};" + marker))


PLAY = """async()=>{
  const l=tongzilouLab, {state:s,PHYSICS:p,stepSimulation,keys,audio,alertWraith}=probe;
  const need=(ok,why)=>{if(!ok) throw Error(why)};
  await l.whenAssetsReady();
  l.submitKeypadCode(l.getState().keypadCode);
  need(p.walkSpeed===1.5 && p.sprintCorridorSpeed===3.1 && p.sprintStairSpeed===2.1 &&
    p.staminaMax===7 && p.staminaRegenTime===1.5 && p.monsterChaseSpeed===2.1 &&
    p.monsterLosAccelDelay===3 && p.monsterSurgeSpeed===3.55 && p.monsterTurnStun===.5,'pace');
  // 同一扇假门，队列仍在进行时只有门内的惊吓。她回楼后也只能从自己所在的楼层赶来。
  const trap=s.decoyRoom, runtime=s.screamRuntime;
  const active=runtime.pursuitActivated;
  runtime.pursuitActivated=false;
  const ghost=l.setWraith({x:-9,z:0,y:3.2,floor:2,active:false,mode:'away'});
  alertWraith(trap);
  need(!ghost.active && ghost.floor===2,'interrupted queue');
  runtime.pursuitActivated=active;
  ghost.active=true;
  alertWraith(trap);
  need(ghost.mode==='chase' && ghost.floor===2 && ghost.x===-9,'trap jump');
  // 换门和松开 F 都要取消延迟起音。用录制的调用记录代替耳听。
  const stops=[], gains=[];
  const mock=Object.create(audio);
  Object.assign(mock,{doorSounds:[],ambient:{gain:{setTargetAtTime:v=>gains.push(v)}},
    playSample:key=>({src:{stop:()=>stops.push(key)}})});
  mock.playDoorListenCue('name');
  mock.playDoorListenCue('breath');
  mock.playDoorListenCue('trap');
  mock.playDoorListenCue('dead');
  mock.setListeningMuffle(false);
  need(stops.join(',')==='door_name,breath_heavy,rain_behind_door_loop,door_pound_muffled' &&
    gains.at(-2)===0 && gains.at(-1)===1,'stale cue');
  const floor=5, y=12.8, W=Math.PI/2, E=-W, N=0, S=Math.PI;
  l.applyPreset('monster_chase');
  const m=l.setWraith({x:14,z:0,y,floor,active:true,mode:'away',stunTimer:0,onStairs:false});
  l.rest();
  l.setPose({x:8,z:-.32,floor,y,zone:'corridor',yaw:0,pitch:0});
  s.paused=false;
  const cues=audio.eventLog.length;
  let tick=0;
  function run(n,yaw,key,sprint=false) {
    keys.clear();
    if(key) keys.add(key);
    if(sprint) keys.add('ShiftLeft');
    s.listeningHeld=key==='KeyF';
    for(let i=0;i<n;i++){
      const x=m.x,z=m.z;
      s.yaw=yaw;
      stepSimulation(1/60,++tick/60,null);
      need(!s.endingTriggered && !s.grabbed, 'caught at '+tick);
      need(Math.hypot(m.x-x,m.z-z)<=3.8/.7/60+.0001,'jump at '+tick);
    }
    return l.getState();
  }
  need(run(47,N,'KeyF').trueTargetCode==='0505' && s.listenRevealedFor==='0505','first listen');
  run(145,W,'KeyW');
  need(!audio.doorSounds.length,'cue continued after leaving');
  run(145,W,'KeyS');
  run(47,N,'KeyF');
  need(s.listenRevealedFor==='0505','second listen');
  run(270,W,'KeyW');
  const wait=run(130,W);
  need(wait.hunt.guard==='0505' && Math.abs(m.x-5.5)<.06 && !m.offer,'guard');
  run(65,E,'KeyW');
  run(40,E);
  need(m.mode==='chase','lure');
  run(78,W,'KeyW',true);
  const inside=run(80,N,'KeyW',true);
  need(inside.zone==='washroom' && s.px<0 && inside.hunt.events.includes('wash-follow'),'west entry');
  run(53,E,'KeyW',true);
  const outside=run(83,S,'KeyW',true);
  need(outside.zone==='corridor' && s.px>0 && m.x<0 && outside.hunt.lastExit==='through','east exit');
  run(129,E,'KeyW',true);
  run(2,N);
  const gap=Math.hypot(m.x-s.px,m.z-s.pz), stamina=s.stamina;
  need(s.focusedTarget?.room.code==='0505' && gap>.86,'arrival '+gap);
  const partial=run(20,N,'KeyE');
  need(Math.abs(partial.trueDoorPushProgress-1/3)<.001,'partial push');
  need(run(10,N).trueDoorPushProgress===0,'release');
  const before=run(59,N,'KeyE');
  need(before.trueDoorPushProgress<1 && before.zone==='corridor','too early');
  const after=run(1,N,'KeyE');
  need(after.trueDoorPushProgress===1,'full push');
  need(!audio.eventLog.slice(cues).some(e=>e.key.startsWith('shriek_chase')),'extra shriek');
  return {tick,gap,stamina,events:after.hunt.events};
}"""


with run_live_server() as base, sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.set_default_timeout(180000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/dev/tongzilou.html?*", inspect)
    page.goto(base + '/dev/tongzilou.html?dev&paused=1&seed=77&exited=&room=0505')
    page.wait_for_function('!!window.tongzilouLab')
    result = page.evaluate(PLAY)
    page.wait_for_function("tongzilouLab.getState().zone==='target_room'", timeout=10000)
    assert not errors, errors
    print('PASS 贴门、守位、引追、西进东出、松手、再推满 1 秒进 505', result)
    browser.close()
