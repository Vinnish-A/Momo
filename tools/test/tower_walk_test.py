"""把玩家放在走廊中间，分别从 13 米、17 米外追上来，检查自动换步和脚步声。"""

from math import dist
import base64
import sys
from pathlib import Path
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

        def inject(route):
            response = route.fetch()
            anchor = "window.tongzilouLab = {"
            assert response.text().count(anchor) == 1
            route.fulfill(
                response=response,
                body=response.text().replace(
                    anchor,
                    "window.sim={state,monsterRig,stepSimulation,renderFrame,renderer};"
                    + anchor,
                ),
            )

        page.route("**/dev/tongzilou.html?*", inject, times=1)
        page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411")
        page.wait_for_function("!!window.tongzilouLab")
        result = page.evaluate(
            """async(save)=>{
          const l=tongzilouLab, yaw=-Math.PI/2;
          await l.whenAssetsReady();
          l.submitKeypadCode(l.getState().keypadCode);
          function place(floor,x){
            l.setPose({x,z:0,floor,yaw,y:(floor-1)*3.2,zone:'corridor',pitch:0});
          }
          let tick=0;
          const {stepSimulation,state,monsterRig:rig}=sim;
          const step=(angle=yaw)=>{
            stepSimulation(1/60,++tick/60,{live:true,yaw:angle});
            return l.getState();
          };
          const point=name=>rig.ch.bones[rig.ch.boneIndexByName[name]].matrixWorld.elements.slice(12,15);
          place(1,0);
          const images={}, first=[];
          function shot(label){
            if(!save)return;
            sim.renderFrame();
            images[label]=sim.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];
          }
          for(let i=0;i<360;i++){
            step();
            if([42,128,205,282].includes(i))shot('first-'+i);
            if(i%6===0 && rig.root.visible && state.screamRuntime.firstLight){
              first.push({t:i/60,offer:state.monster.offer,x:state.monster.x,
                hand:point('handR'),bad:point('handL'),elbow:point('lowerArmL'),
                fingertips:[point('little3L'),point('little3R')],neck:point('neck')});
            }
          }
          const transitions=[],steps=[],hits=[],corner=[];
          WW.bus.on('wraith:contact',e=>hits.push(e));
          l.foley.playGhostBarefootStep=(at,s)=>steps.push([rig.poseId,s.gain]);
          function start(x,z,angle){
            l.setWraith({x,z,y:9.6,yaw:angle,floor:4,mode:'chase',active:true,
              stunTimer:0,losDuration:0,onStairs:false,prevInWashroomDoorway:false});
          }
          // 从长廊向水房拐进门，先刹住，再侧肩通过。
          l.applyPreset('monster_chase');
          start(5,0,yaw);
          l.setPose({x:1.25,z:-4.5,floor:4,yaw:0,y:9.6,zone:'washroom',pitch:0});
          for(let i=0;i<190;i++){
            const s=step(Math.PI);
            if(corner.at(-1)?.[0]!==s.wraithPose)corner.push([s.wraithPose,s.monster.x,s.monster.z]);
            if(s.wraithPose==='blackout_blink_lunge')break;
          }
          l.applyPreset('monster_chase');
          place(4,0);
          start(13,0,yaw);
          // 近起直接跑，直到近扑也不许为了演失衡把人挪远。
          rig.blinkCooldown=6;
          const nearStart=hits.length;
          let ran=false,lunged=false;
          for(let i=0;i<300;i++){
            const s=step();
            if(i===204)shot('run');
            if(s.wraithPose==='rush')ran=true;
            if(s.wraithPose==='blackout_blink_lunge'){lunged=true;break;}
          }
          if(!ran||!lunged||hits.slice(nearStart).some(h=>h.part==='palmR'))
            throw Error('13米常规追逐出现了多余的撑地或没有进入近扑');
          // 远起才有一次短撑。量连续步长时隔离熄灯换位。
          l.applyPreset('monster_chase');
          place(4,0);
          start(17,0,yaw);
          rig.blinkCooldown=6;
          const path=[];
          for(let i=0;i<385;i++){
            const s=step();
            if(transitions.at(-1)?.[0]!==s.wraithPose)
              transitions.push([s.wraithPose,Math.abs(s.monster.x-s.pos.x),i]);
            path.push(s.monster.x);
            if([60,154,203,226,262,323].includes(i))shot('chase-'+i);
            if(s.endingTriggered)break;
          }
          return {first,transitions,steps,hits,corner,path,images};
        }""",
            len(sys.argv) > 1,
        )
        for name, data in result.pop("images").items():
            out = Path(sys.argv[1])
            out.mkdir(parents=True, exist_ok=True)
            (out / (name + ".jpg")).write_bytes(base64.b64decode(data))
        stages, first, corner = result["transitions"], result["first"], result["corner"]
        print(
            "初见",
            first[0]["x"],
            first[-1]["offer"],
            "水房",
            corner,
            "直道",
            stages,
            flush=True,
        )
        assert first and 4.5 <= first[0]["x"] <= 9 and first[-1]["offer"] == 1
        assert first[-1]["hand"][1] - first[0]["hand"][1] > 0.18
        assert first[0]["bad"][1] < first[0]["elbow"][1]
        assert first[-1]["bad"][1] - first[0]["bad"][1] > .32
        # 量掌缘是否合拢。腕距取决于手掌宽度和朝向，捧起时比两小指间距大。
        for r in first:
            if r["offer"] >= .72:
                assert .13 < dist(r["bad"], r["hand"]) < .155, r
                assert dist(*r["fingertips"]) < .045, r
                assert all(0 < r["neck"][1]-r[hand][1] < .15 for hand in ("hand","bad"))
        starts = [next(r["t"] for r in first if r[hand][1] > first[0][hand][1]+.16)
                  for hand in ("hand","bad")]
        assert abs(starts[1]-starts[0]) < .11, starts
        assert any(r[0] == "sidle" for r in corner), corner
        assert [name for name, _, _ in stages] == [
            "glide",
            "rush",
            "blackout_blink_lunge",
        ], stages
        assert stages[-1][1] < 2.6 and 179 <= stages[1][2] <= 181, stages
        path = [17] + result["path"]
        for i in range(stages[-1][2]):
            assert (
                abs(60 * (path[i] - path[i + 1]) - (2.1 if i < stages[1][2] else 3.55))
                < 0.001
            ), i
        for name in ("glide", "sidle", "rush"):
            assert any(pose == name and gain > 0 for pose, gain in result["steps"]), (
                result["steps"]
            )
        hands = [e for e in result["hits"] if e["part"] == "palmR"]
        assert len(hands) == 1 and abs(hands[0]["gap"]) <= 0.02, hands
        assert not errors, errors
        print("PASS", stages, len(result["steps"]), "步")
        browser.close()


if __name__ == "__main__":
    main()
