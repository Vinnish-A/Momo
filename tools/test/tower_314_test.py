"""314 门槛、飞踢和熄灯后进屋抓人。"""
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server

with run_live_server() as base, sync_playwright() as pw:
    b = launch(pw)
    g = b.new_page(viewport={"width": 960, "height": 600})
    errors = []
    g.set_default_timeout(240000)
    g.on('pageerror', lambda e: (print(str(e)[:180]), errors.append(str(e))))
    g.on('console', lambda m: print(m.text[:160]) if m.type == 'error' else None)
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{
      const l=window.lab=tongzilouLab;
      await l.whenAssetsReady();
      l.submitKeypadCode(l.getState().keypadCode);
      l.applyPreset('easter_0314');
      const x=l.getState().pos.x;
      window.at=(z,dx=0)=>l.setPose({x:x+dx,z,y:6.4,floor:3,yaw:Math.PI,zone:z>1.3?'easter_0314':'corridor'});
      window.step=n=>l.step(n,{yaw:Math.PI,live:true},true);
      at(2.6);step(30);
    }""")
    g.wait_for_function("step(1).safe314.show==='dance' && lab.getState().safe314.realModel", timeout=60000)

    trips = g.evaluate('''()=>{
      const trips=[];
      lab.setSafe314CarouselIndex(39);
      for (const [z,dx] of [[2.7,1],[.6,0],[2.7,-1],[.6,0],[2.5,0]]) {
        at(z,dx);
        const s=step(5), r=s.safe314;
        trips.push([r.dancerYaw,r.carouselIndex,r.dancerVisible,s.monster.mode,r.inSafeRoom]);
      }
      return trips;
    }''')
    assert trips[0][0] > 0 > trips[2][0], trips
    for i, (_, index, visible, mode, safe) in enumerate(trips):
        assert index == 39 and visible and safe == (i % 2 == 0), trips
        assert mode == ('away' if safe else 'chase'), trips

    phases = g.evaluate('''()=>{
      lab.setSafe314CarouselIndex(45);
      let prev='', out=[];
      for(let i=0;i<720;i++){
        const s=step(1),r=s.safe314,k=r.show+!!r.stageLight;
        if(k!==prev){
          out.push([r.show,!!r.stageLight,r.dancerVisible,s.monster.mode,r.inSafeRoom,s.recentFoley.includes('kick_shriek')]);
          prev=k;
        }
        if(r.show==='out') break;
      }
      return out;
    }''')
    assert [p[0] for p in phases[:4]] == ['dance','hit','sink','flicker'], phases
    assert all(p[3:5] == ['away', True] for p in phases[:-1]), phases
    assert phases[2][2] and all(not p[2] for p in phases[3:]), phases
    assert sum(p[:2] == ['flicker', True] for p in phases) >= 2, phases
    assert phases[-1] == ['out',False,False,'chase',False,True], phases
    caught = g.evaluate('''()=>{
      at(.6);at(2.5);
      lab.setWraith({x:lab.getState().pos.x,z:0,y:6.4,floor:3,active:true,mode:'chase',stunTimer:0});
      return step(150).endingTriggered;
    }''')
    assert caught == 'DEAD_END', caught
    assert not errors, errors
    b.close()
print('PASS 314 反复进出、朝向、飞踢、下沉、闪灯、尖啸和熄灯后入屋追杀')
