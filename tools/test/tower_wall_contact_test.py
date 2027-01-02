"""实测墙面接触只在碰撞时响一次，后退再撞可重新触发。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
with run_live_server() as base,sync_playwright() as pw:
    b=launch(pw)
    p=b.new_page(viewport={'width':1280,'height':720})
    p.set_default_timeout(165000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    p.wait_for_function("!!window.tongzilouLab")
    p.evaluate("""async()=>{
       const l=tongzilouLab; await l.whenAssetsReady();l.submitKeypadCode(l.getState().keypadCode);
       l.setPose({x:7.2,y:9.6,z:0,yaw:0,pitch:0,floor:4,zone:'corridor'});
       window.scrapes=0;
       const play=l.foley.playSample;
       l.foley.playSample=function(k,a){if(k==='cloth_linen_rustle_1' && a?.maxDur===.21)scrapes++;return play.call(this,k,a)};
    }""")
    p.keyboard.down('w')
    p.evaluate("tongzilouLab.setPaused(false)")
    p.wait_for_function('scrapes===1',timeout=7500)
    p.wait_for_timeout(450)
    p.keyboard.up('w')
    p.evaluate('tongzilouLab.setPaused(true)')
    assert p.evaluate('scrapes')==1
    p.keyboard.down('s')
    p.evaluate('tongzilouLab.setPaused(false)')
    p.wait_for_timeout(300)
    p.keyboard.up('s')
    p.keyboard.down('w')
    p.wait_for_function('scrapes===2',timeout=5000)
    p.keyboard.up('w')
    assert not errors,errors
    print('PASS one sound on collision, second after backing away; pause/resume')
    b.close()
