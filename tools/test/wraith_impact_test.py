"""实机命中接处决。跑动扑抓、直接贴身各从正背面进入。取证只读骨架和渲染结果。"""

import argparse
import math
from pathlib import Path

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from wraith_browser import lab_browser
from wraith_record import PATCHES, check_grab, instrument, save


# 只在测试页比较同次真实绘制中，鼠标偏转前后的视轴。
PATCHES["/js/behind.js"].append(("if(g.dive)impactView(g);",
                                  "window.unresisted=camera.quaternion.clone();"))


PLAY = """async ({rear,dive,hz})=>{
  const {monsterRig,state:s,camera,vmCamera,dualFpv:h,stepSimulation}=sceneProbe;
  const T=await import('three');
  // 沿笔轴和四条平行的笔杆外缘，检查是否穿过她的可见皮肤。
  const ray=new T.Raycaster();
  function penetration(rig){
    if(!h.rightArmGroup.visible)return [];
    const skin=rig.pursuer.parts.Body_00_SKIN;
    skin.computeBoundingSphere();
    const hits=[];
    for(const [x,z] of [[0,0],[.004,0],[-.004,0],[0,.004],[0,-.004]]){
      const start=h.penGroup.localToWorld(new T.Vector3(x,-.091,z));
      const axis=h.penGroup.localToWorld(new T.Vector3(x,.100,z)).sub(start);
      ray.far=axis.length();
      ray.set(start,axis.normalize());
      for(const hit of ray.intersectObject(skin,false))hits.push([hit.face.a,hit.distance]);
    }
    return hits;
  }
  const l=tongzilouLab, yaw=(rear?1:-1)*Math.PI/2;
  await l.whenAssetsReady();
  await l.foley.ctx.resume();
  l.submitKeypadCode(l.getState().keypadCode);
  l.applyPreset('monster_chase');
  l.setPose({x:0,y:9.6,z:0,yaw,pitch:-.12,floor:4,zone:'corridor'});
  l.setWraith({active:true,x:dive?4.2:.92,z:0,y:9.6,floor:4,mode:'chase',yaw:-Math.PI/2,
    stunTimer:0,losDuration:0,onStairs:false});
  monsterRig.blinkCooldown=6;

  // 在楼道和独立特写中分别求出角色局部的实际骨骼、相机，比较屏幕上的笔尖及笔尾。
  const snapshot=(rig,view,handView)=>{
    const root=rig.root;
    root.updateMatrixWorld(true);
    view.updateMatrixWorld(true);
    handView.updateMatrixWorld(true);
    const local=object=>root.worldToLocal(object.getWorldPosition(root.position.clone())).toArray();
    const project=object=>object.getWorldPosition(root.position.clone()).project(handView).toArray().slice(0,2);
    const keys=['hips','spine','chest','head','upperArmR','lowerArmR','handR','mid3R','footL','footR'];
    const bones=Object.fromEntries(keys.map(key=>[key,local(rig.ch.bones[rig.ch.boneIndexByName[key]])]));
    const look=root.getWorldQuaternion(root.quaternion.clone()).invert().multiply(view.quaternion);
    return {bones,position:local(view),rotation:look.toArray(),fov:view.fov,
      pen:[-.091,.100].map(y=>h.penGroup.localToWorld(root.position.clone().set(0,y,0)).project(handView).toArray().slice(0,2)),
      right:project(h.rightRig.handPivot),left:h.leftArmGroup.visible?project(h.leftRig.handPivot):null};
  };
  const draws=[],events=[],frames=[];
  let hit, tick=0, raf;
  const next=()=>{tick++;raf=requestAnimationFrame(next);};
  next();
  function event(kind,details){
    events.push({kind,tick,wallMs:performance.now(),...details});
    if(kind==='caught'){
      const m=s.monster;
      hit={...snapshot(monsterRig,camera,vmCamera),gap:Math.hypot(m.x-s.px,m.z-s.pz),
        strike:!!monsterRig.motion.grasp};
    }
  }
  const modal=document.querySelector('#ending-modal');
  const changes=new MutationObserver(records=>{
    for(const r of records){
      if(r.target.id==='grabbed' && [...r.removedNodes].some(n=>n.tagName==='CANVAS'))event('black');
      if(r.target===modal && modal.classList.contains('open'))event('deathPage');
    }
  });
  changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  window.live={
    event, connect(){},
    draw(kind,rig,canvas,shot,view){
      if(kind!=='grab')return;
      const offset=view.quaternion.angleTo(window.unresisted);
      if(shot.elapsed>.27 && shot.t<.92){
        window.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',movementX:92,movementY:-42}));
      }
      frames.push({kind,draw:draws.length});
      draws.push({tick,wallMs:performance.now(),shot,offset,pose:chasePose(rig),actual:snapshot(rig,view,view),hits:penetration(rig)});
    }
  };
  for(let i=0;i<3*hz && !s.grabbed;i++)stepSimulation(1/hz,10+i/hz,{live:true,yaw});
  if(!s.grabbed)throw Error('直道未抓获');
  const deadline=performance.now()+120000;
  while(!modal.classList.contains('open')){
    if(performance.now()>deadline)throw Error('等待死亡页超时');
    await new Promise(requestAnimationFrame);
  }
  await new Promise(requestAnimationFrame);
  cancelAnimationFrame(raf);
  changes.disconnect();
  window.live=null;
  return {rear,dive,hz,hit,draws,events,frames,ending:s.endingTriggered,reason:s.endingReason,
    restored:h.leftArmGroup.parent===h.fpvRoot && h.rightArmGroup.parent===h.fpvRoot && !document.querySelector('#grabbed')};
}"""


def check(data):
    hit, draws, events = data["hit"], data["draws"], data["events"]
    assert data["ending"] == "DEAD_END" and data["reason"] == "wraith_corridor_catch" and data["restored"]
    assert [e["kind"] for e in events if e["kind"] not in ("cue", "sample", "newBus")] == [
        "caught", "cutToSilence", "black", "deathPage"
    ]
    ticks = {e["kind"]: e["tick"] for e in events}
    assert ticks["caught"] == draws[0]["tick"] < ticks["cutToSilence"] == ticks["black"] < ticks["deathPage"]
    assert sum(e.get("key") == "kick_shriek" for e in events) == 1
    assert data["dive"] == hit["strike"] == draws[0]["shot"]["dive"]
    check_grab(data)
    assert .10 < max(r["offset"] for r in draws) < .21
    assert all(r["offset"] < 1e-5 for r in draws if r["shot"]["grimace"] or
               (data["rear"] and r["shot"]["t"] >= 1.045))
    crossing = [(r["shot"]["elapsed"], r["hits"]) for r in draws if r["hits"]]
    assert not crossing, crossing
    if not data["dive"]:
        assert hit["gap"] < .86
        return
    assert 1.20 < hit["gap"] < 1.35
    start = draws[0]["actual"]
    shifts = {key: math.dist(location, start["bones"][key]) for key, location in hit["bones"].items()}
    assert max(shifts.values()) < .002, shifts
    assert math.dist(start["position"], hit["position"]) < .002
    assert 1 - abs(sum(a*b for a,b in zip(start["rotation"], hit["rotation"]))) < 1e-6
    assert abs(start["fov"] - hit["fov"]) < .01
    pen_error = max(math.dist(a,b) for a,b in zip(start["pen"], hit["pen"]))
    assert pen_error < .02 and math.dist(start["right"], hit["right"]) < .02, (start, hit)
    intro = [d["actual"] for d in draws if d["shot"]["join"] < 1]
    assert len(intro) >= 10
    # 允许借惯性多送一点手。腕已收近后，不应又伸出去抓第二次。
    depth = [p["bones"]["handR"][2] for p in intro]
    assert depth[0] - depth[-1] > .20
    assert max(z - min(depth[:i+1]) for i, z in enumerate(depth)) < .05
    assert any(p["left"] and max(map(abs, p["left"])) < 1 for p in intro)
    assert max(math.dist(p["right"], start["right"]) for p in intro) > .2
    print("首帧骨骼位移上限 mm", round(max(shifts.values())*1000, 3), "笔投影位移", round(pen_error, 5))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--hz", choices=[20, 60], type=int, default=60)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        for dive in (True, False):
            for rear in (False, True):
                name = ("扑抓" if dive else "贴身") + ("背面" if rear else "正面")
                page = browser.new_page(viewport=dict(width=1152, height=648))
                page.set_default_timeout(180000)
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                instrument(page, base, {})
                page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411")
                page.wait_for_function("!!window.tongzilouLab")
                page.mouse.click(12, 12)
                data = page.evaluate(PLAY, dict(rear=rear, dive=dive, hz=args.hz))
                page.close()
                save(args.output / (name + ".json"), data)
                assert not errors, errors
                check(data)
                print("PASS", name, args.hz, "Hz", round(data["hit"]["gap"], 3), "m", len(data["draws"]), "帧")


if __name__ == "__main__":
    main()
