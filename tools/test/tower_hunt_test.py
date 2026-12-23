#!/usr/bin/env python3
"""筒子楼追逐：她始终知道玩家在哪；甩开后先不露面，再摸到几米外，现身以后才抓；离真门越近歇得越短；回头杀按 远处→空走廊→正面 演一次；讣告趁看不见时换成玩家的名字。"""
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

    # 开场以后甩开她：先不露面
    seen = g.evaluate("""()=>{const E=-Math.PI/2,seen=[];at(-14,0,1,E);let s=st(420,E);
      for(let i=0;i<90&&s.monster.mode!=='away';i++){const f=s.monster.floor>3?1:5;at(-9,0,f,E);s=st(60,E);
        if(seen.at(-1)!==s.monster.mode)seen.push(s.monster.mode);}
      const f=s.monster.floor>3?1:5;at(-1,0,f,E);st(30,E,1);return seen;}""")
    assert seen == ['chase', 'away'], seen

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

    # 站着不动：不管躲在走廊、水房还是空房间，她都会自己找来，而且先现身再抓
    hide = """(place)=>{const l=tongzilouLab,E=-Math.PI/2;l.setPose({...place,y:(place.floor-1)*3.2,yaw:E,pitch:0});
      l.setWraith({x:15,z:0,floor:4,y:9.6,mode:'away',active:true,stunTimer:0,losDuration:0});l.rest();
      let s,last='',log=[],shown=0;
      for(let i=0;i<3600;i++){s=l.step(1,{live:true,yaw:E},true);const m=s.monster,d=Math.hypot(m.x-s.pos.x,m.z-s.pos.z);
        if(m.mode!==last){log.push([m.mode,+(i/60).toFixed(1),+d.toFixed(1)]);if(m.mode==='chase')shown=i;last=m.mode;}
        if(s.endingTriggered)return {log,caught:+((i-shown)/60).toFixed(1),near:s.hunt.near};}
      return {log,m:s.monster,p:s.pos,hunt:s.hunt};}"""
    room = g.evaluate("tongzilouLab.openRoom()")
    where = sys.argv[2] if len(sys.argv) > 2 else 'hall'
    r = g.evaluate(hide, {'hall': dict(x=2, z=0, floor=2, zone='corridor'), 'door': dict(x=2, z=0, floor=4, zone='corridor'),
                          'wash': dict(x=0, z=-4.5, floor=2, zone='washroom'), 'room': room}[where])
    print(where, r)
    assert r.get('caught') and r['caught'] > .8 and all(d > 2 for mode, _, d in r['log'] if mode == 'chase'), r
    assert not errors, errors
    b.close()
print('PASS 不露面、摸近、现身、回头杀、讣告')
