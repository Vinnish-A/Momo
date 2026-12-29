#!/usr/bin/env python3
"""筒子楼追逐：她始终知道玩家在哪；甩开后先不露面，再摸到几米外，现身以后才抓；离真门越近歇得越短；回头观察、水房折返和楼梯口等候。"""
import sys
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server

SHOTS = sys.argv[1] if len(sys.argv) > 1 else None

with run_live_server() as base, sync_playwright() as pw:
    b = launch(pw)
    g = b.new_page(viewport={"width": 1280, "height": 720}); g.set_default_timeout(120000)
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();l.submitKeypadCode(l.getState().keypadCode);
      window.at=(x,z,floor,yaw)=>l.setPose({x,z,floor,yaw,y:(floor-1)*3.2,zone:'corridor',pitch:0});
      window.st=(n,yaw,fwd)=>{let s;for(let i=0;i<n;i++)s=l.step(1,{live:true,yaw,forceFwd:!!fwd},true);return s;};}""")

    # 开场以后甩开她：先不露面
    seen = g.evaluate("""()=>{const E=-Math.PI/2,seen=[];at(-14,0,1,E);let s=st(420,E);
      for(let i=0;i<90&&s.monster.mode!=='away';i++){const f=s.monster.floor>3?1:5;at(-9,0,f,E);s=st(60,E);
        if(seen.at(-1)!==s.monster.mode)seen.push(s.monster.mode);}
      const f=s.monster.floor>3?1:5;at(-1,0,f,E);st(30,E,1);return seen;}""")
    assert seen == ['chase', 'away'], seen

    # 来回看不改她的位置，也不会强制抓人。
    turn = g.evaluate("""()=>[Math.PI/2,-Math.PI/2,Math.PI/2,-Math.PI/2].map(yaw=>{
        const s=st(24,yaw);
        return [s.monster.floor,s.monster.x,s.monster.mode,s.endingTriggered];
    })""")
    assert all(v == turn[0] and v[2:] == ['away', None] for v in turn), turn

    g.evaluate("""()=>{
      const l=tongzilouLab;
      window.contacts=[];
      WW.bus.on('wraith:contact',h=>contacts.push(h.part));
      window.begin=(x,floor)=>{
        l.applyPreset('monster_chase');
        l.setWraith({x,z:0,floor,y:3.2*(floor-1),mode:'chase',active:true,
          stunTimer:0,losDuration:0,onStairs:false,prevInWashroomDoorway:false});
        contacts.length=0;
      };
      window.run=(ticks,yaw)=>l.step(ticks,{live:true,yaw,forceFwd:true,forceSprint:true},true);
      window.wash=side=>{
        begin(side*8,3);
        at(side*1.34,-1,3,0);
        const s=run(70,0);
        if(s.zone!=='washroom'||s.hunt.ambush!=='wash')throw Error('no wash cut');
        return st(130,side*2.4);
      };
    }""")

    def shot(name):
        if SHOTS:
            g.evaluate("tongzilouLab.step(1,{live:true},false)")
            g.screenshot(path=f'{SHOTS}/{name}.png')

    # 两侧都要看到另一扇门的右手，原路撤出能骗过她。
    for side in (1, -1):
        peek = g.evaluate("side=>wash(side)", side)
        assert peek["monster"]["x"] * side < -1.7 and peek["wraithPose"] == "doorway_half_face"
        assert g.evaluate("contacts.filter(k=>k==='fingerR').length") == 1
        assert "nail_scratch_plaster" in peek["recentFoley"]
        shot(f'hand-{side}')
        face = g.evaluate("side=>st(106,side*2.4)", side)
        assert face["hunt"]["ambush"] == "wash" and not face["endingTriggered"]
        shot(f'face-{side}')
        if side == 1:
            miss = g.evaluate("run(78,Math.PI)")
            assert miss["zone"] == "corridor" and "wash-miss" in miss["hunt"]["events"]
            assert miss["monster"]["mode"] == "away" and miss["monster"]["x"] < -1.7
        else:
            burst = g.evaluate("st(52,-2.4)")
            assert burst["monster"]["mode"] == "chase" and not burst["monster"]["peek"]
            assert not burst["endingTriggered"]

    # 三楼西梯靠近 314，不得在这里等人。倒着上东梯时不能当面换位。
    skipped = g.evaluate("""()=>{
      const l=tongzilouLab;
      return [-1,1].map(side=>{
        const yaw=Math.PI/2;
        begin(-10*side,2);l.rest();
        l.setPose({x:side*19.4,z:-1.25,y:3.2,floor:2,zone:'stair',yaw,pitch:0});
        const t=l.step(110,{live:true,yaw,forceFwd:side<0,forceBack:side>0,forceSprint:true},true);
        return [t.hunt.ambush,t.monster.floor,t.pos.x];
      });
    }""")
    assert all(plan is None and floor == 2 and abs(x) > 22.6 for plan, floor, x in skipped), skipped

    # 沿实际台阶走到上一层，玩家转过平台以前她已就位。
    landing = g.evaluate("""()=>{
      const l=tongzilouLab;
      begin(-10,2);l.rest();
      l.setPose({x:19.4,z:-1.25,y:3.2,floor:2,zone:'stair',yaw:-Math.PI/2,pitch:-.1});
      const half=run(125,-Math.PI/2);
      run(72,Math.PI);
      const top=run(115,Math.PI/2);
      const offer=st(72,Math.PI/2);
      return [half.hunt.ambush, half.monster.x, top.monster.x, offer.monster.x,
        offer.monster.offer,offer.floor,l.lampStates().find(l=>l.x===13.5).intensity,offer.hunt.events];
    }""")
    assert landing[0] == 'landing' and 12 < landing[1] == landing[2] == landing[3] < 14, landing
    assert landing[4] > .55 and landing[5] == 3 and landing[6] > 1 and 'landing-light' in landing[7], landing
    shot('offer')
    chasing = g.evaluate("st(110,Math.PI/2)")
    assert chasing["monster"]["mode"] == "chase" and chasing["monster"]["x"] > landing[1]
    assert not chasing["endingTriggered"] and not chasing["monster"]["offer"]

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
print('PASS 不露面、摸近、现身、水房两侧探头与折返、楼梯口等候')
