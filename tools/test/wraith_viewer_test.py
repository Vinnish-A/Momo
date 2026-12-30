"""追逐只用追逐版，原版留作对照。检查动作、切换保帧和真实扑脸镜头。"""
from math import dist

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


CLIPS = dict(skip="step_hop", heel="heel_peek", glide="glide", rush="rush", lift="stare_head_lift", still="dead_stillness", drag="butoh_limp_drag",
             offer="stare_head_lift", peek="doorway_half_face", peekRight="doorway_half_face", crawl="stair_crawl", whisper="gonjiam_whisper_spasm",
             lunge="blackout_blink_lunge")


def inspect_route(route):
    response = route.fetch()
    route.fulfill(response=response, body=response.text() + """
    window.checkPen=async()=>{
      play(false);
      const {caughtHand,grabBeats}=await import('/motions/motions/wraith-grab.js');
      const {createDualHandFpvRig}=await import('/js/games/vr/tongzilou-fpv-hand.js');
      const {rig}=actor, skin=rig.pursuer.parts.Body_00_SKIN;
      const hands=createDualHandFpvRig(T,renderer,2);
      hands.updateDualHands({});
      const {rightArmGroup:arm,penGroup:pen}=hands;
      arm.removeFromParent();
      // 与 behind.grab 的独立近景一致，清掉预览暂停时留下的朝向、位移和动作交接。
      rig.initialized=false;
      rig.root.position.set(0,0,0);
      rig.root.rotation.set(0,0,0);
      const monster={x:0,y:0,z:0,speed:0,mode:'chase'};
      const ray=new T.Raycaster();
      let visible=0;
      for(let i=0;i<=42;i++){
        const t=i/60;
        monster.grip=grabBeats(t,false);
        actor.pose(WW.action,{monster,px:0,py:0,pz:1},camera,1/60,t,1);
        rig.root.updateMatrixWorld(true);
        caughtHand(arm,rig,monster.grip);
        if(!arm.visible)continue;
        visible++;
        // 沿笔轴和笔杆外缘测试右腕遮挡。钢笔从尾钮到笔尖长约 19 厘米。
        skin.computeBoundingSphere();
        for(const [x,z] of [[0,0],[.004,0],[-.004,0],[0,.004],[0,-.004]]){
          const start=pen.localToWorld(v(x,-.091,z));
          const axis=pen.localToWorld(v(x,.100,z)).sub(start);
          ray.far=axis.length();
          ray.set(start,axis.normalize());
          if(ray.intersectObject(skin,false).length)throw Error('笔穿过她的皮肤 t='+t);
        }
      }
      return visible;
    };
    window.previewTrack=()=>{
      play(false);
      const {ch,root}=actor.rig, rows=[], facing=camera.quaternion.clone();
      const mesh=actor.rig.pursuer.parts.Body_00_SKIN;
      const sole=i=>mesh.getVertexPosition(i,v()).applyMatrix4(mesh.matrixWorld).y;
      const bone=k=>ch.bones[ch.boneIndexByName[k]].getWorldPosition(v());
      for(let i=0;i<=duration*30;i++){
        time=i/30;
        moveTo(time);
        track();
        if(!i)facing.copy(camera.quaternion);
        const axis=bone('upperArmL').sub(bone('upperArmR')).normalize();
        const bounds=Math.max(...['footL','footR','head','handL','handR'].map(k=>{
          const p=bone(k);
          p.y+=k==='head' ? .21 : k.startsWith('foot') ? -.09 : 0;
          p.project(camera);
          return Math.max(Math.abs(p.x),Math.abs(p.y));
        }));
        const g=grid.getWorldPosition(v()).multiplyScalar(5);
        rows.push({x:root.position.x,z:root.position.z,pose:actor.rig.poseId,axis:axis.x,
          height:actor.rig.standingHeightM, floor:Math.min(...[4243,4182,4195,4836,4775,4788].map(sole)),
          feet:[bone('footL').toArray(),bone('footR').toArray()],
          orbit:facing.angleTo(camera.quaternion),bounds,grid:g.distanceTo(g.clone().round())});
      }
      return rows;
    };
    """)


def check_routes(page):
    for clip in ("sidle", "turn", "startStop"):
        page.locator(f"button[data-clip={clip}]").click()
        rows = page.evaluate("previewTrack()")
        assert all(r["orbit"] < 1e-6 and r["grid"] < 1e-6 and r["bounds"] < 1 for r in rows), clip
        if clip == "sidle":
            # 左右弯之间有一段横向直线，肩线也必须随之转过去再转回来。
            assert rows[90]["x"] - rows[60]["x"] > 2
            assert abs(rows[90]["z"] - rows[60]["z"]) < .01
            assert rows[20]["axis"] > .8 and abs(rows[90]["axis"]) < .3 and rows[160]["axis"] > .8
            for bend in (rows[33:52], rows[108:127]):
                assert any(r["pose"] == "sidle" for r in bend)
        elif clip == "turn":
            assert rows[0]["z"] > rows[42]["z"] == rows[49]["z"] < rows[-1]["z"]
            assert rows[30]["axis"] < -.8 and rows[90]["axis"] > .8
            assert any(abs(r["axis"]) < .5 for r in rows[42:80])
            # 转到一半重新迈步时仍在同一个动作里，检查脚是否突然跳到新落点。
            for leg in (0, 1):
                feet = [r["feet"][leg] for r in rows[41:61]]
                steps = [dist(a, b) for a, b in zip(feet, feet[1:])]
                assert min(p[1] for p in feet) > .08 and max(steps) < .22, (leg, feet)
            pause = rows[42:50]
            # 足踝骨的高度随身量变化，直接检查停步时的足底蒙皮。
            assert all(min(f[1] for f in row["feet"])*1.62/row["height"] < .094 for row in pause)
            # 与 pursuer-contacts 的赤脚接触阈值一致，首个转身帧也算在内。
            assert all(abs(row["floor"]) <= .016 for row in pause), [r["floor"] for r in pause]
            assert any(dist(a["feet"][leg], b["feet"][leg]) < .005
                       for a, b in zip(pause, pause[1:]) for leg in (0, 1))
        else:
            # 末帧仍有前进位移，承重脚须留在原来的世界落点。
            for i in (60, 135):
                leg = min(range(2), key=lambda n: rows[i-1]["feet"][n][1])
                assert dist(rows[i-1]["feet"][leg], rows[i]["feet"][leg]) < .02
            assert rows[0]["z"] == rows[15]["z"] < rows[60]["z"] == rows[84]["z"] < rows[-1]["z"]
            assert [rows[i]["pose"] for i in (10, 45, 75, 110)] == [
                "dead_stillness", "glide", "dead_stillness", "glide"]


def check(base, pw, mobile=False):
    browser = launch(pw)
    page = browser.new_page(viewport=dict(width=390, height=844) if mobile else dict(width=1240, height=776),
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:140]) if m.type == "error" else None)
    page.set_default_timeout(90000)
    page.route("**/preview/wraith/viewer.js*", inspect_route)
    page.goto(base + "/preview/wraith/", wait_until="domcontentloaded")
    assert page.locator("#models button").all_text_contents() == ["追逐版", "原版"]
    page.wait_for_selector('#stage canvas[data-model=new]')
    check_routes(page)
    for clip, pose in CLIPS.items():
        page.locator(f'button[data-clip={clip}]').click()
        page.wait_for_selector(f'#stage canvas[data-pose={pose}]')
        page.evaluate("""() => {
            const bar=document.querySelector('#seek');
            bar.value=bar.max*.6;
            bar.dispatchEvent(new Event('input'));
        }""")
        page.wait_for_function("""() => {
            const t=document.querySelector('#seek');
            return document.querySelector('#time').textContent.startsWith((t.max*.6).toFixed(2));
        }""")
    page.locator("button[data-clip=chase]").click()
    for pose in ("glide", "rush", "blackout_blink_lunge"):
        page.wait_for_selector(f'#stage canvas[data-pose={pose}]',timeout=14000)
    page.locator("#play").click()
    page.evaluate("""() => {
      window.captures=0;
      WW.bus.on('action:start', ({id})=>{
        if(id==='wraith_grab' && document.querySelector('#screen canvas')) captures++;
      });
    }""")
    for i, button in enumerate(("#impact", "#impact-rear"), 1):
        page.locator(button).click()
        page.wait_for_selector("#screen canvas")
        page.wait_for_selector("#screen",state="hidden")
        assert page.evaluate("captures") == i
        assert not page.evaluate("document.querySelector('main').inert")
        assert page.locator(button).is_enabled()
        assert not page.locator("#screen canvas").count()
    # 原版只供比较，切换回来时能继续看同一帧的追逐版。
    before = page.locator("#time").text_content()
    for model in ("vrm", "new"):
        page.locator(f'button[data-model={model}]').click()
        page.wait_for_selector(f'#stage canvas[data-model={model}]')
        assert page.locator("#time").text_content() == before
        for button in ("#impact", "#impact-rear"):
            assert page.locator(button).is_disabled() == (model == "vrm")
    assert page.evaluate("checkPen()") == 41
    assert not errors,errors
    print("mobile" if mobile else "desktop", "OK", flush=True)
    browser.close()


if __name__ == "__main__":
    with run_live_server() as base, sync_playwright() as pw:
        check(base, pw)
        check(base, pw, True)
