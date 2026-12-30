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
  window.aimLock=side=>l.setPose({x:23.13*side,y:8,z:-.86,floor:3,zone:'stair',yaw:Math.PI,pitch:-.74});
  window.aimRack=()=>l.setPose({x:l.getState().grilleKey.x,y:3.2,z:-4.49,floor:2,zone:'washroom',yaw:0,pitch:-.28});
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
        p.evaluate("""()=>{
          const racks=stairTest.worldGroup.getObjectsByProperty('name','grille-key-rack');
          const sides=new Set();
          for(const seed of [77,23,49,65,39,81,41,77]){
            l.rerollSeed(seed);
            const visible=racks.filter(r=>r.getObjectByName('grille-key').visible);
            const key=l.getState().grilleKey;
            need(!key.carried && visible.length===1 && visible[0].position.x===key.x,'钥匙重复或不在挂架');
            sides.add(key.x);
          }
          need(sides.size===2,'始终出现在同一侧');
        }""")
        for side in (-1, 1):
            p.evaluate("""()=>{l.rerollSeed(77);aimRack()}""")
            p.keyboard.press('e')
            p.evaluate("""side=>{
              const key=l.getState().grilleKey;
              need(key.carried && key.hidden && !l.getState().hasPorchKey,'未取下钥匙或误用一楼钥匙');
              advance(15);
              need(h.leftArmGroup.visible && l.foley.eventLog.some(e=>e.key==='mailbox_jam_rattle'),'取钥匙手或声音没有到');
              advance(18);
              const racks=stairTest.worldGroup.getObjectsByProperty('name','grille-key-rack');
              need(racks.every(r=>!r.getObjectByName('grille-key').visible),'取走后挂钩仍有钥匙');
              aimLock(side);
              l.foley.eventLog.length=0;
              l.setHoldInteract(true);
              advance(92);
              need(gate(side).unlock>1.5 && !gate(side).hits && !gate(side).clear,'提前开锁或撞门');
              l.setHoldInteract(false);
              advance(18);
              need(!gate(side).unlock && !gate(side).unlocked && l.getState().grilleKey.carried,'中断丢失钥匙');
              l.setHoldInteract(true);
              advance(107);
              need(!gate(side).unlocked,'提前开锁');
              advance(1);
              need(gate(side).unlocked && !gate(side).clear && !gate(side).alarm,'锁未开或门还没转开就能穿过');
              l.setHoldInteract(false);
              advance(60);
              const keys=l.foley.eventLog.map(e=>e.key);
              need(keys.includes('key_brass_slide') && keys.includes('grille_bolt') && !keys.includes('iron_door_slam_lock'),'静开声错位');
              need(gate(side).clear && !gate(side).hits && !gate(-side).clear && !l.getState().grilleKey.carried,'钥匙开错门');
              need(Math.min(...chainHeights())>.1,'静开时铁链掉地');
              advance(25,{forceFwd:true,yaw:Math.PI},.05);
              need(s.pz>.55,'用钥匙开门后不能通过');
              l.rerollSeed(77);
            }""", side)
        print('PASS 水房两侧取钥匙、开锁打断、安静开门与通行', flush=True)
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
              let last=chainHeights()[6], checked=1, elapsed=0;
              need(last<restChain[6]-.03,'退开后第一击没有留下松垂');
              const attacks=['door_pound_metal_1','iron_door_slam_1','iron_door_slam_2','mailbox_rust_burst'];
              for(let n=0;n<130;n++){
                const count=gate(side).hits;
                advance(1,{},.05);
                if(gate(side).hits===count){
                  elapsed+=.05;
                  if(count>checked && count<5 && elapsed>=.45){
                    const h=chainHeights()[6];
                    need(h<last-.03,'第 '+count+' 下铁链未继续变松 '+[h,last]);
                    checked=count;last=h;
                  }
                  continue;
                }
                elapsed=0;
                const keys=l.foley.eventLog.slice(-12).map(e=>e.key);
                need(keys.includes(attacks[count-1]),'重复或缺少撞击 '+count);
                if(count===4)need(keys.includes('grille_bolt'),'锁扣没有落地声');
              }
              l.setHoldInteract(false);
              need(checked===4,'缺少逐次松脱检查');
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
        p.evaluate("""()=>{l.rerollSeed(77);l.applyPreset('monster_chase');aimRack()}""")
        p.keyboard.press('e')
        p.evaluate("""()=>{
          const {hunt}=stairTest;
          const bang=side=>{near(side); l.setHoldInteract(true); advance(44); l.setHoldInteract(false)};

          const m=l.setWraith({active:true,mode:'away',x:9,z:0,y:9.6,floor:4,onStairs:false,stunTimer:0});
          bang(1);
          need(gate(1).hits===1 && hunt.grilleSide===1,'没记住东梯的撞门声');
          aimLock(-1);
          l.setHoldInteract(true);
          advance(40,{},.05);
          l.setHoldInteract(false);
          need(gate(-1).unlocked && gate(-1).alarm<7.1,'静开另一侧惊动寞寞');
          need(m.x>14 && hunt.grilleSide===1,'没看见人就调头去西梯 '+[m.x,m.y,m.z]);
          advance(155,{},.05);
          need(!gate(1).alarm && m.x>22.6 && m.z>.5 && m.y===8 && hunt.grilleSide===1,
               '没到东梯门前就离开 '+[m.x,m.y,m.z,hunt.grilleSide]);
          advance(40,{},.05);
          need(m.mode==='away' && !hunt.grilleSide && !s.grabbed,'扑空后没有结束追赶');

          // 上一段让玩家直接换梯，检查两秒内静开能否打断追声。这一段实际跑过整条走廊。
          l.rerollSeed(77);
          l.applyPreset('monster_chase');
          l.setWraith({active:true,mode:'away',x:9,z:0,y:9.6,floor:4,onStairs:false,stunTimer:0});
          bang(1);
          need(gate(1).hits===1 && hunt.grilleSide===1,'没记住东梯的撞门声');
          // 退回三楼，从长廊跑到西梯。她在四楼，只能听见东边那一声。
          const run=n=>advance(n,{forceFwd:true,forceSprint:true,yaw:Math.PI/2},.05);
          run(40);
          need(m.x>14 && hunt.grilleSide===1,'没看见人就调头 '+[m.x,m.y,m.z]);
          run(155);
          need(!gate(1).alarm && s.px<0 && m.x>22.6 && m.z>.5 && m.y===8 && hunt.grilleSide===1,
               '过中线之后她跟着换梯 '+[s.px,m.x,m.y,m.z,hunt.grilleSide]);
          run(40);
          need(m.mode==='away' && !hunt.grilleSide && !s.grabbed,'扑空后没有结束追赶');
          for(let i=0;i<300 && s.px>-23.3;i++)run(1);
          need(s.px<-23.3 && s.py===8 && m.x>0 && !s.grabbed,'没能横穿到西梯 '+[s.px,s.py,s.pz,m.x,m.y,m.z]);
          // 再次撞响另一扇门，声源应立即切换。隔层时追声，看见人后直接追人。
          bang(-1);
          need(hunt.grilleSide===-1 && gate(-1).hits===1,'漏掉西梯的撞门声');
          l.setPose({x:10,y:9.6,z:0,zone:'corridor',floor:4});
          l.setWraith({x:14,y:9.6,z:0,floor:4,onStairs:false});
          advance(2);
          need(!hunt.grilleSide && m.mode==='chase' && m.x<14,'看见玩家仍只追声音');
          l.rerollSeed(77);
        }""")
        print('PASS 带钥匙撞东梯、静开西梯、追声扑空和重新追人', flush=True)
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
