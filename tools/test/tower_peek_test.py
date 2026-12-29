"""水房双向探头的 60 Hz 几何回归。可指定输出目录和 --source /path/to/Motions。

帧 0 是冲进水房 70 步后回看的第一帧。跳过绘制，不验画面与音轨。
"""

import argparse
import json
import math
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


def inject(route):
    response = route.fetch()
    body = response.text()
    for anchor, replacement in [
        ("function renderFrame() {", "function renderFrame() { return;"),
        ("wg.add(pierCenter, pierL, pierR, lintelL, lintelR);",
         "if(floor===3) window.piers=[pierCenter,pierL,pierR];"
         "wg.add(pierCenter, pierL, pierR, lintelL, lintelR);"),
        ("window.tongzilouLab = {",
         "window.sim={state,monsterRig,stepSimulation,THREE};window.tongzilouLab = {"),
        ("stepSimulation(1 / 60, performance.now() * 0.001, {});", "window.tick({});"),
    ]:
        assert body.count(anchor) == 1, anchor
        body = body.replace(anchor, replacement)
    route.fulfill(response=response, body=body)


PROBE = """
async side=>{
  const lab=tongzilouLab, {state,monsterRig:rig,stepSimulation,THREE}=sim;
  await lab.whenAssetsReady();
  lab.submitKeypadCode(lab.getState().keypadCode);
  let n=0;
  window.tick=input=>stepSimulation(1/60,++n/60,input);
  const yaw=-Math.PI/2;
  lab.setPose({x:-14,z:0,y:0,floor:1,zone:'corridor',yaw,pitch:0});
  for(let i=0;i<420;i++) tick({live:true,yaw});
  lab.applyPreset('monster_chase');
  lab.setWraith({x:side*8,z:0,floor:3,y:6.4,mode:'chase',active:true,stunTimer:0,
    losDuration:0,onStairs:false,prevInWashroomDoorway:false});
  lab.setPose({x:side*1.34,z:-1,floor:3,yaw:0,y:6.4,zone:'corridor',pitch:0});

  // 用正式场景中三根墙柱的世界包围盒。手指的接触面只取入口对面的中柱边。
  const boxes=piers.map(p=>new THREE.Box3().setFromObject(p)), center=boxes[0];
  const edge=side===1?center.min.x:center.max.x;
  function signed(v,{min,max}){
    const x=Math.max(min.x-v.x,v.x-max.x), y=Math.max(min.y-v.y,v.y-max.y);
    const z=Math.max(min.z-v.z,v.z-max.z);
    return Math.hypot(Math.max(x,0),Math.max(y,0),Math.max(z,0))+Math.min(0,Math.max(x,y,z));
  }
  const mesh=rig.pursuer.parts.Body_00_SKIN, {position,skinWeight,skinIndex}=mesh.geometry.attributes;
  const hand=[], v=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    let k=i*4;
    for(let j=k+1;j<i*4+4;j++) if(skinWeight.array[j]>skinWeight.array[k]) k=j;
    const name=mesh.skeleton.bones[skinIndex.array[k]].name;
    if(/^(hand|(thumb|index|mid|ring|little)[123])R$/.test(name)) hand.push([i,name]);
  }
  const vertex=i=>mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
  const hits=[], rows=[];
  WW.bus.on('wraith:contact',h=>{if(h.part==='fingerR') hits.push(h)});
  let lock;
  for(let i=-70;i<420;i++){
    tick(i<0?{live:true,yaw:0,forceFwd:true,forceSprint:true}:{live:true,yaw:side*2.4});
    rig.root.updateMatrixWorld(true);
    const row={i,simTime:n/60,zone:state.zone,pose:rig.poseId,hits:hits.splice(0)};
    for(const k of ['handR','handL','footL','footR'])
      row[k]=rig.ch.bones[rig.ch.boneIndexByName[k]].getWorldPosition(v).toArray();
    rows.push(row);
    if(!state.monster.peek){
      if(lock!=null) break;
      continue;
    }
    row.t=rig.motion.t;
    row.tips={};
    for(const [id,name] of hand){
      vertex(id);
      for(const [pier,box] of boxes.entries()){
        const d=signed(v,box);
        if(!row.nearest || d<row.nearest.d) row.nearest={id,name,pier,d,xyz:v.toArray()};
      }
      if(!name.endsWith('3R')) continue;
      const d=signed(v,center);
      if(d<=0 && row.hits.some(h=>v.distanceToSquared(new THREE.Vector3(...h.point))<1e-12))
        row.hitVertex=id;
      if(!row.tips[name] || d<row.tips[name].d) row.tips[name]={id,d,xyz:v.toArray()};
    }
    const tip=Object.values(row.tips).sort((a,b)=>a.d-b.d)[0];
    row.gap=tip.d;
    // 0.4 至 1.19 秒沿框下划。抓稳后持续跟踪同一个蒙皮顶点。
    if(row.t>=1.2) lock??=tip.id;
    if(lock!=null){
      vertex(lock);
      row.lock={id:lock,xyz:v.toArray(),d:signed(v,center)};
    }
  }
  return {side,edge,boxes,instance:rig.root.uuid,rows};
}
"""


def check(data):
    rows = data["rows"]
    peek = [r for r in rows if "tips" in r]
    held = [r for r in peek if "lock" in r]
    events = [r["i"] for r in rows for h in r["hits"]]
    touch = next((r["i"] for r in peek if r["gap"] <= 0), None)
    print(f"入口 {data['side']:+d}  中柱 x={data['edge']:.3f}  首触 {touch}  事件 {events}")
    if len(held) < 2 or "tips" in rows[-1]:
        return ["缺少连续握持或退出帧"]
    first, last = peek[0]["i"], peek[-1]["i"]
    index = {r["i"]: r for r in rows}
    print(f"探头 {first}–{last}  抓稳 {held[0]['i']}–{last}  单位 mm，@ 后为帧号")
    for k in ("handR", "handL", "footL", "footR"):
        def jump(i):
            return 1000 * math.dist(index[i][k], index[i-1][k])

        print(k, f"切入 {jump(first):.2f}", end="  ")
        for phase, frames in (("跑近", range(first-30, first)), ("收步", range(first, first+31)),
                              ("抓稳", range(held[0]["i"], last+1))):
            peak = max(frames, key=jump)
            print(f"{phase} {jump(peak):.2f}@{peak}", end="  ")
        print(f"退出 {jump(last+1):.2f}")
    for finger in sorted(held[0]["tips"]):
        gaps = [1000*r["tips"][finger]["d"] for r in held]
        print(f"{finger} [{min(gaps):.2f}, {max(gaps):.2f}]", end="  ")
    print()
    slide = [r for r in peek if touch is not None and r["i"] >= touch]
    origin = held[0]["lock"]["xyz"]
    errors = []
    for label, samples, measure in [
        ("全手穿透", peek, lambda r: -r["nearest"]["d"]),
        ("触框后间隙", slide, lambda r: r["gap"]),
        ("锁点间隙", held, lambda r: r["lock"]["d"]),
        ("锁点距门框侧面", held, lambda r: abs(r["lock"]["xyz"][0]-data["edge"])),
        ("锁点切向漂移", held, lambda r: math.dist(origin[1:], r["lock"]["xyz"][1:])),
    ]:
        if not samples:
            errors.append(label + "缺样本")
            continue
        peak = max(samples, key=measure)
        value = max(measure(peak), 0)
        print(f"{label} {value*1000:.3f}@{peak['i']}", end="  ")
        if value > .020:
            errors.append(label)
    print()
    if events != [touch] or touch is None or touch >= held[0]["i"]:
        errors.append("应在首次指尖触框时收到一次事件")
    else:
        row = index[touch]
        hit = row["hits"][0]
        if (hit["instance"] != data["instance"] or hit["action"] != row["pose"] or
                hit["surface"] != "frame" or "hitVertex" not in row):
            errors.append("触框事件与实际指尖不符")
    if not all(r["zone"] == "washroom" and r["pose"] == "doorway_half_face" and
               len(r["tips"]) == 5 for r in peek) or len(peek) != last-first+1:
        errors.append("水房探头采样缺失或中断")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dst", type=Path, nargs="?")
    parser.add_argument("--source", type=Path, help="指定 Motions 工作树根目录")
    parser.add_argument("--seed", type=int, default=77)
    args = parser.parse_args()
    if args.dst:
        args.dst.mkdir(exist_ok=True, parents=True)
    for name in ("MOMO_LIVE_TEST", "MOMO_AUDIT_TRACE"):
        os.environ.pop(name, None)
    errors = []
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        for side in (1, -1):
            page = browser.new_page(viewport=dict(width=1240, height=776))
            page.set_default_timeout(100000)
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            if args.source:
                page.route(base + "/motions/**", lambda route: route.fulfill(
                    path=args.source / "site" / urlsplit(route.request.url).path.removeprefix("/motions/")))
            page.route("**/dev/tongzilou.html?*", inject)
            page.goto(base + f"/dev/tongzilou.html?dev&paused=1&exited=&seed={args.seed}&room=0411")
            page.wait_for_function("!!window.tongzilouLab")
            page.mouse.click(581, 371)
            data = page.evaluate(PROBE, side)
            page.close()
            if args.dst:
                (args.dst / f"peek-{args.seed}-{side:+d}.json").write_text(json.dumps(data, allow_nan=False))
            errors.extend(f"{side:+d} {msg}" for msg in check(data))
        browser.close()
    assert not errors, errors


if __name__ == "__main__":
    main()
