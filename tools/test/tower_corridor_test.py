"""在筒子楼实际模块里检查两排门、贴墙行走、转角和灯灭后的湿脚印。"""

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


def inspect_lab(route):
    res = route.fetch()
    marker = "window.tongzilouLab = {"
    assert res.text().count(marker) == 1
    route.fulfill(response=res, body=res.text().replace(marker, """
        window.hall = {roomsList, state, resolveWalkablePosition, floorGroups, tiles, hunt, audio};
    """ + marker))


def inspect_trail(route):
    res = route.fetch()
    marker = "let trailTime ="
    assert res.text().count(marker) == 1
    route.fulfill(response=res, body=res.text().replace(marker, "window.wetSteps = prints; " + marker))


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1240, "height": 776})
        page.set_default_timeout(180000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
        page.route("**/dev/tongzilou.html?*", inspect_lab)
        page.route("**/js/tower-hunt.js*", inspect_trail)
        page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411")
        page.wait_for_function("!!window.tongzilouLab")
        page.evaluate("async()=>await tongzilouLab.whenAssetsReady()")
        result = page.evaluate("""()=>{
          const {roomsList,resolveWalkablePosition:move,tiles,floorGroups,state,hunt,audio}=hall;
          const close=(x,y)=>Math.abs(x-y)<1e-5;
          function check(ok,msg){if(!ok)throw Error(msg)}
          check(tiles.map.image.width>0 && tiles.normalMap.image.width>0,'floor maps');
          check(roomsList.length===96,'room count');
          for (const r of roomsList){
            check(close(Math.abs(r.z),.90) && close(r.doorPivot.parent.position.z,r.z),r.code);
          }
          for(let floor=1;floor<=6;floor++){
            const y=(floor-1)*3.2, g=floorGroups[floor];
            const wings=g.children.filter(o=>o.material===tiles && close(o.geometry.parameters.width,15.2));
            check(wings.length===2 && wings.every(o=>close(o.geometry.parameters.height,1.8)),'slab '+floor);
            for (const ghost of [true,false]) for(const dir of [-1,1]){
              let x=-dir*19, z=dir*1.15;
              for(let n=0;n<760;n++){
                const p=move(x,y,z,x+dir*.05,z,false,ghost);
                check(Math.abs(p.z-z)<.06 && close(p.x,x+dir*.05),'corner '+x);
                x=p.x; z=p.z;
                if(Math.abs(x)>2.31 && Math.abs(x)<17.49)
                  check(Math.abs(z)<=.60001,'wall '+x);
              }
              for(const x of [4.2,-8,13.7]) {
                const a=move(x,y,dir*.60,x,dir*.66,false,ghost);
                check(a.zone==='corridor' && close(a.z,dir*.60),'closed');
              }
              let p=move(dir*1.25,y,-1.23,dir*1.25,-1.29,true,ghost);
              check(p.zone==='washroom','water entrance');
              p=move(dir*1.25,y,-1.29,dir*1.25,-1.23,true,ghost);
              check(p.zone==='corridor','water exit');
            }
          }
          const room=roomsList.find(r=>r.isUnclosedEasterRoom && !r.isTrueTarget && !r.isEasterEggReserved);
          check(room,'open room');
          const {x,y}=room,side=Math.sign(room.z);
          room.doorAngle=room.targetDoorAngle=1.32;
          for(const ghost of [false,true]){
            let z=0,p;
            for (let i=0;i<32;i++){p=move(x,y,z,x,z+side*.04,true,ghost);z=p.z}
            check(p.zone==='open_room' && Math.abs(z)>1.2,'open entrance');
            for (let i=0;i<25;i++){p=move(x,y,z,x,z-side*.04,true,ghost);z=p.z}
            check(p.zone==='corridor' && Math.abs(z)<.4,'open exit');
          }
          const cues=[];
          audio.playSample=(id,opts)=>{if(id.startsWith('step_barefoot_'))cues.push(opts)};
          Object.assign(state,{floor:3,px:-1,pz:0,py:6.4,pitch:0,yaw:-Math.PI/2,lookBackBlend:0,zone:'corridor'});
          check(hunt.force('watcher'),'watcher');
          for(let i=0;i<140 && !cues.length;i++)hunt.tick(1/60,i/60);
          check(cues.length===3,'footstep count');
          const count=()=>wetSteps.filter(p=>p.visible).length;
          const n=count();
          check(n>3,'no distant prints');
          let t=0;
          for(const [i,cue] of cues.entries()){
            const before=cue.delay-.002;
            hunt.tick(before-t,3+before);
            check(count()===n+i,'early print');
            hunt.tick(.004,3+before+.004);
            t=before+.004;
            const p=wetSteps[n+i].position;
            check(count()===n+i+1 && close(cue.pos.z,state.px-p.x) && close(cue.pos.x,p.z),'sound location');
          }
          check(wetSteps[n+2].position.x<state.px,'last print behind');
          check(wetSteps.every(p=>!p.visible||Math.abs(p.position.z)<=.6),'print in wall');
          state.floor=2;hunt.tick(.016,4);check(count()===0,'prints on other floor');
          state.floor=3;hunt.tick(26,30);check(count()===0,'stale prints');
          return {rooms:roomsList.length,trail:n+3};
        }""")
        assert not errors, errors
        print("PASS", result)
        browser.close()


if __name__ == "__main__":
    main()
