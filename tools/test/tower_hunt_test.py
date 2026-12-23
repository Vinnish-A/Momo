#!/usr/bin/env python3
"""筒子楼追逐：断开视线会跟丢，她会去搜；回头杀按 远处→空走廊→正面 演一次；讣告趁看不见时换成玩家的名字。"""
import sys
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server

SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
E, W = '-Math.PI/2', 'Math.PI/2'

with run_live_server() as base, sync_playwright() as pw:
    b = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    g = b.new_page(viewport={"width": 1280, "height": 720}); g.set_default_timeout(60000)
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.add_init_script("sessionStorage.setItem('momo:st',JSON.stringify({name:'阿青'}))")
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();l.submitKeypadCode(l.getState().keypadCode);
      window.at=(x,z,floor,yaw)=>l.setPose({x,z,floor,yaw,y:(floor-1)*3.2,zone:'corridor',pitch:0});
      window.st=(n,yaw,fwd)=>{let s;for(let i=0;i<n;i++)s=l.step(1,{live:true,yaw,forceFwd:!!fwd},true);return s;};}""")

    # 讣告：看过一张，转身，回头已经是自己的
    g.evaluate("at(9.8,-.35,4,0);st(4,0);at(-12,0,4,Math.PI/2);st(4,Math.PI/2)")
    assert g.evaluate("tongzilouLab.getState().obituaries.swapped") == 4
    g.evaluate("at(9.8,-.35,4,0);st(4,0)")
    assert g.evaluate("tongzilouLab.getState().obituaries.startled")

    # 开场以后一直躲在离她最远的楼层：先跟丢，再去搜
    seen = g.evaluate("""()=>{const E=-Math.PI/2,seen=[];at(-14,0,1,E);let s=st(420,E);
      for(let i=0;i<90&&s.monster.mode!=='search';i++){const f=s.monster.floor>3?1:5;at(-9,0,f,E);s=st(60,E);
        if(seen.at(-1)!==s.monster.mode)seen.push(s.monster.mode);}
      const f=s.monster.floor>3?1:5;at(-1,0,f,E);st(30,E,1);return seen;}""")
    assert seen == ['chase', 'lost', 'search'], seen

    def turn(yaw, frames, name):
        s = g.evaluate(f"(()=>{{const s=st({frames},{yaw});return [s.hunt.staging,s.monster.mode,Math.abs(s.monster.x-s.pos.x),s.hunt.events.at(-1)]}})()")
        if SHOTS:
            g.evaluate(f"tongzilouLab.step(1,{{live:true,yaw:{yaw}}},false)"); g.screenshot(path=f'{SHOTS}/{name}.png')
        return s
    far = turn(W, 24, 'far'); assert far[0] == 'far' and far[2] > 8, far
    assert turn(E, 60, 'gone')[0] == 'gone'
    assert turn(W, 20, 'empty')[0] == 'empty'
    front = turn(E, 1, 'front')
    assert front[1] == 'chase' and 1.2 < front[2] < 2.5 and front[3] == 'lookback-front', front
    turn(E, 6, 'front2')
    # 扭头就跑，不会当场被抓
    g.evaluate("st(100,Math.PI/2,1)")
    assert not g.evaluate("tongzilouLab.getState().endingTriggered")
    assert not errors, errors
    b.close()
print('PASS 跟丢、搜寻、回头杀、讣告')
