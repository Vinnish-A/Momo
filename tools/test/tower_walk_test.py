"""把玩家放在走廊中间，女鬼从 13 米外追上来，检查自动换步和脚步声。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1120, "height": 700})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(100000)
        page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411")
        page.wait_for_function("!!window.tongzilouLab")
        result = page.evaluate("""async()=>{
          const l=tongzilouLab, yaw=-Math.PI/2;
          await l.whenAssetsReady();
          l.submitKeypadCode(l.getState().keypadCode);
          function place(floor,x){
            l.setPose({x,z:0,floor,yaw,y:(floor-1)*3.2,zone:'corridor',pitch:0});
          }
          place(1,-14);
          l.step(420,{live:true,yaw},true);
          l.applyPreset('monster_chase');
          place(4,0);
          const transitions=[],steps=[];
          l.foley.playGhostBarefootStep=(at,s)=>steps.push([l.getState().wraithPose,s.gain]);
          l.setWraith({x:13,z:0,y:9.6,yaw,floor:4,mode:'chase',active:true,
            stunTimer:0,losDuration:0,onStairs:false});
          for(let i=0;i<350;i++){
            const s=l.step(1,{live:true,yaw},true);
            if(transitions.at(-1)?.[0]!==s.wraithPose)
              transitions.push([s.wraithPose,Math.abs(s.monster.x-s.pos.x)]);
            if(s.endingTriggered)break;
          }
          return {transitions,steps};
        }""")
        stages = result["transitions"]
        assert [name for name, _ in stages] == ["glide", "sidle", "rush", "blackout_blink_lunge"], result
        assert stages[-1][1] < 2.6, stages
        for name in ("glide", "sidle", "rush"):
            assert any(pose == name and gain > 0 for pose, gain in result["steps"]), result
        assert not errors, errors
        print("PASS", stages, len(result["steps"]), "步")
        browser.close()


if __name__ == "__main__":
    main()
