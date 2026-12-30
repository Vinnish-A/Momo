"""实机跑两侧半层平台，核对铁门的碰撞、动作、音响和追逐反应。"""
import json
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


def inspect(route):
    response = route.fetch()
    marker = "window.tongzilouLab = {"
    body = response.text()
    assert body.count(marker) == 1
    route.fulfill(response=response, body=body.replace(marker,
        "window.stairTest={state,voiceLights,dualFpv,camera,grilles,stepSimulation,roomsList,hunt,worldGroup};" + marker))


SETUP = """async()=>{
  const l=window.l=tongzilouLab;
  await l.whenAssetsReady();
  const {state:s,voiceLights,dualFpv:h,camera,grilles,stepSimulation,roomsList}=stairTest;
  const gate=side=>grilles.status()[side>0?1:0];
  window.chainHeights=()=>{
    const chain=stairTest.worldGroup.getObjectsByProperty('name','grille-chain')
      .find(mesh=>mesh.parent.parent.visible);
    return Array.from({length:chain.count},(_,i)=>chain.instanceMatrix.array[16*i+13]);
  };
  let t=10;
  const advance=(n,opts={},dt=1/60)=>{for(let i=0;i<n&&!s.grabbed;i++)stepSimulation(dt,t+=dt,opts)};
  const near=(side,z=-.64)=>l.setPose({x:23.35*side,y:8,z,floor:3,zone:'stair',yaw:Math.PI,pitch:-.17});
  const need=(v,why)=>{if(!v)throw Error(why)};
  Object.assign(window,{s,gate,h,camera,near,need,advance,voiceLights});
  const pool=roomsList.filter(r=>r.isEligibleTarget).map(r=>r.code);
  need(pool.length===36 && pool.every(code=>/^0[456](0[3-9]|1[0-4])$/.test(code)),'真门池');
  need(s.trueTargetRoom.floor>=4,'三楼覆盖');
  window.pulls=0;
  WW.bus.on('action:start',({id})=>{if(id==='act5_grille_pull')window.pulls++});
}"""


def play(base, browser, aided):
    p = browser.new_page(viewport={'width': 1280, 'height': 720})
    p.set_default_timeout(180000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.route('**/dev/tongzilou.html?*', inspect)
    p.goto(base + '/dev/tongzilou.html?dev&paused=1&room=0311&seed=77&exited=' + ('27' if aided else ''))
    p.wait_for_function('!!window.tongzilouLab')
    p.evaluate(SETUP)
    if aided:
        # 同一批种子在正式剧情、播放器和关卡里都必须给出同一扇门。
        root = Path(__file__).resolve().parents[2]
        expected = json.loads(subprocess.check_output([
            'python3', '-B', '-c', 'import json; from scripts.momo.rules import world; print(json.dumps([world(s) for s in range(1,1025)]))'
        ], cwd=root/'Monet'))
        actual = json.loads(subprocess.check_output(['node', '-e', '''
          global.window={};require('./site/js/vod.js');
          console.log(JSON.stringify(Array.from({length:1024},(_,i)=>{
            const {doorPin,trueRoom:r}=window.WW.runState.newSlot(i+1);
            if(r.vodDurSec!==r.floor*60+r.room || r.durText.replace(':','')!==r.code)throw Error(r.code);
            return [doorPin,r.code];
          })));
        '''], cwd=root))
        assert expected == actual
        rooms = p.evaluate("""async()=>{
          const {roomFromSeed}=await import('/js/games/vr/tongzilou-porch-and-ending.js');
          return Array.from({length:1024},(_,i)=>roomFromSeed(i+1));
        }""")
        assert len(set(rooms)) == 36 and rooms == [r for _, r in expected]
        print('PASS 1024 局门牌、时长、密码', flush=True)
        for side in (-1, 1):
            p.evaluate("""side=>{
              near(side,-1.3);
              advance(40,{forceFwd:true,forceSprint:true,yaw:Math.PI},.05);
              need(s.pz<-.45 && s.py===8,'走穿门');
              near(side,.9);
              advance(20,{forceFwd:true,yaw:0},.05);
              need(s.pz>.45,'倒走穿门');
              near(side);
              advance(3);
              window.restChain=chainHeights();
              need(restChain.length===20,'缺链环');
              const events=l.foley.eventLog;
              events.length=0;
              const chains=()=>events.filter(e=>e.key==='grille_chain').length;
              l.setHoldInteract(true);
              advance(12);
              need(chains()===0,'手还没搭上门就响链');
              advance(22);
              const keys=events.map(e=>e.key);
              need(chains()>=2 && keys.includes('grille_bolt') && keys.includes('key_brass_slide'),'拉紧前缺少链环碰擦');
              need(chainHeights()[6]>restChain[6],'链响时铁链还垂着');
              const taut=chains();
              l.setHoldInteract(false);
              advance(1);
              need(chains()===taut+1,'松手没有垂链回落声');
              advance(24);
              need(chains()===taut+1 && !gate(side).hits && !gate(side).alarm &&
                !events.some(e=>e.key==='iron_door_slam_lock'),'松手后重复回落或撞门');
              events.length=0;
            }""", side)
            p.keyboard.down('e')
            p.evaluate("""side=>{
              advance(43);
              need(!gate(side).hits && h.leftArmGroup.visible,'提前响');
              need(chainHeights()[6]>restChain[6]+.07,'链条没有拉紧');
              need(l.foley.eventLog.some(e=>e.key==='grille_chain'),'再拉时撞前没响链');
              need(!l.foley.eventLog.some(e=>e.key==='iron_door_slam_lock'),'提前撞门');
              const angle=camera.rotation.x;
              advance(1);
              need(gate(side).hits===1 && !gate(side).alarm && !s.monster.active,'抢走掩护');
              need(Math.abs(camera.rotation.x-angle)>.04 && h.leftArmGroup.visible && h.rightArmGroup.visible,'镜头或手');
              const keys=l.foley.eventLog.slice(-10).map(e=>e.key);
              need(keys.includes('iron_door_slam_lock') && keys.includes('door_rattle') && keys.includes('grille_chain'),'缺碰撞声');
              const floors=voiceLights.filter(a=>a.x*side>0 && a.zoneKind==='stair' && a.onTimer>4.8);
              need(floors.length===4,'灯未同步');
            }""", side)
            p.keyboard.up('e')
            p.evaluate("""side=>{
              advance(12,{forceBack:true,yaw:Math.PI},.05);
              need(!gate(side).reach && gate(side).hits===1 && s.pz<-1,'松手退路');
              near(side);
              l.setHoldInteract(true);
              const attacks=['door_pound_metal_1','iron_door_slam_1','iron_door_slam_2','mailbox_rust_burst'];
              for(let n=0;n<130;n++){
                const count=gate(side).hits;
                advance(1,{},.05);
                if(gate(side).hits===count)continue;
                const keys=l.foley.eventLog.slice(-12).map(e=>e.key);
                need(keys.includes(attacks[count-1]),'重复或缺少撞击 '+count);
                if(count===4)need(keys.includes('grille_bolt'),'锁扣没有落地声');
              }
              l.setHoldInteract(false);
              need(gate(side).hits===5 && gate(side).clear && !h.leftArmGroup.visible,'锁扣或手未释放');
              need(chainHeights().every(h=>h>=0 && h<.04),'链条没有落在地面');
              advance(21,{forceFwd:true,yaw:Math.PI},.05);
              need(s.pz>.55,'开门不通');
              advance(44,{forceFwd:true,yaw:side*Math.PI/2},.05);
              need(s.floor===4 && s.py>9.55,'未到四楼');
              need(!s.monster.active && s.screamRuntime.queue.length===1,'掩护丢失');
            }""", side)
            if side == -1:
                p.evaluate("""()=>{
                  // 西梯开、东梯关。她在东边三楼，玩家在东边四楼，追击必须绕西梯。
                  l.setPose({x:10,z:0,y:9.6,yaw:0,pitch:0,zone:'corridor',floor:4});
                  const m=l.setWraith({active:true,mode:'chase',x:9,z:0,y:6.4,floor:3,onStairs:false,stunTimer:0});
                  stairTest.hunt.hear(50);
                  let crossed=false;
                  for(let i=0;i<810 && m.floor!==4;i++){
                    advance(1,{},.05);
                    if(m.x<-22.6 && m.z>0 && m.y===8)crossed=true;
                  }
                  need(crossed && m.floor===4 && m.x<0 && !gate(1).clear,'未绕行 '+[m.x,m.y,m.z]);
                  l.setWraith({active:false,mode:'away',onStairs:false});
                }""")
        assert p.evaluate("pulls") >= 2
        p.evaluate("""()=>{
          l.rerollSeed(77); near(1);
          need(!gate(1).hits && !gate(-1).hits,'重开仍有进度');
          s.screamRuntime.timer=.02;
          l.setHoldInteract(true);
          l.step(48,null,true);
          need(s.monster.active && s.monster.floor===3 && gate(1).alarm>8,'最后一人退场后她没有回楼');
        }""")
    else:
        p.evaluate("""()=>{
          l.applyPreset('monster_chase'); near(1);
          l.setWraith({active:true,mode:'away',x:9,z:0,y:6.4,floor:3,onStairs:false,stunTimer:0});
          l.setHoldInteract(true);
          advance(34);
          need(!gate(1).hits && !gate(1).alarm,'链声提前触发撞门追击');
          advance(10);
          need(s.monster.mode==='chase' && s.monster.speed>=3.55 && gate(1).alarm>8,'未立即冲刺');
          l.setHoldInteract(false);
          let speed=0;
          for(let n=0;n<150 && !s.grabbed;n++){
            advance(1,{},.05);
            if(s.monster.x>20.3 && s.monster.x<22.3)speed=Math.max(speed,s.monster.speed);
          }
          need(speed>2.1 && s.grabbed,'没追到平台 '+JSON.stringify([speed,s.monster.x,s.monster.y,s.monster.z]));
        }""")
    assert not errors, errors
    p.close()
    print('PASS', '双梯拉链、松手回落、撞门、退开续摇、掩护到期' if aided else '惊动蛰伏、冲刺上楼、平台抓获', flush=True)


if __name__ == '__main__':
    with run_live_server() as base, sync_playwright() as pw:
        b = launch(pw)
        play(base, b, True)
        play(base, b, False)
        b.close()
