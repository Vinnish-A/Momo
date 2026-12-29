"""筒子楼第五层。固定输入，逐帧量捧手、打断、门框松手和撑地后的起追。"""

from math import dist
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def observe(route):
    response = route.fetch()
    body = response.text()
    for anchor, replacement in [
        ("window.tongzilouLab = {", "window.traceRig={state,monsterRig,stepSimulation,THREE};window.tongzilouLab = {"),
        ("function renderFrame() {", "function renderFrame() {return;"),
    ]:
        assert body.count(anchor) == 1
        body = body.replace(anchor, replacement)
    route.fulfill(response=response, body=body)


TRACE = """async ({hz,side,early})=>{
  const l=tongzilouLab, {state:s,monsterRig:rig,stepSimulation,THREE:T}=traceRig;
  await l.whenAssetsReady();
  const W=Math.PI/2,E=-W;
  let tick=0;
  function step(n,input){
    for(let i=0;i<n;i++)stepSimulation(1/60,++tick/60,input);
  }
  l.submitKeypadCode(l.getState().keypadCode);
  l.applyPreset('monster_chase');
  const common={active:true,z:0,floor:5,y:12.8,stunTimer:0,losDuration:0,onStairs:false};
  if(side){
    l.setWraith({...common,x:4.5*side,mode:'chase'});
    l.setPose({x:side*1.34,z:-1,floor:5,y:12.8,zone:'corridor',yaw:0,pitch:0});
    step(70,{live:true,yaw:0,forceSprint:true,forceFwd:true});
  }else{
    l.setWraith({...common,x:14,mode:'away'});
    l.rest();
    l.setPose({x:8,z:-.32,y:12.8,floor:5,yaw:0,zone:'corridor',pitch:-.14});
    l.listenFocusedDoor(); l.listenFocusedDoor();
    const run=(n,back=false)=>step(n,{live:true,yaw:W,forceFwd:!back,forceBack:back,forceSprint:true});
    run(68); run(68,true); step(1,{live:true,yaw:0}); l.listenFocusedDoor();
    run(134); step(22,{live:true,yaw:W});
  }
  const rows=[],m=s.monster,mesh=rig.pursuer.parts.Body_00_SKIN;
  for(let i=0;i<hz*(side?4.6:8)&&!s.grabbed;i++){
    const f=i*60/hz,d=f-100,turn=early?95:102;
    const input=side ? {yaw:d<0?side*2.4:d<53?side*W:d<turn?side*3.14:side*2.89,
      forceFwd:d>=0&&d<turn,forceBack:d>=turn}
      : {yaw:E,forceFwd:early&&f>180};
    stepSimulation(1/hz,10+i/hz,{live:true,forceSprint:true,...input});
    rig.root.updateMatrixWorld(true);
    const row={id:rig.poseId,offer:m.offer,mode:m.mode,wait:rig.freezeStareTimer,
      distance:Math.hypot(m.x-s.px,m.z-s.pz),hits:rig.contacts.map(c=>c.part)};
    for(const bone of ['hips','head','lowerArmR','handR','mid3R','footL','footR']){
      row[bone]=rig.ch.bones[rig.ch.boneIndexByName[bone]].getWorldPosition(new T.Vector3()).toArray();
    }
    row.gap=Math.min(...[3540,3497,3485,3480,3481,3486].map(j=>
      mesh.getVertexPosition(j,new T.Vector3()).applyMatrix4(mesh.matrixWorld).y-m.y));
    // 五楼水房的中柱宽 1.5 米，朝走廊的一面在 z=-1.48。查蒙皮，包括膝和垂落的左手。
    if(row.id==='wraith_reach'){
      const v=new T.Vector3();
      row.clip=0;
      for(let j=0;j<mesh.geometry.attributes.position.count;j++){
        mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);
        row.clip=Math.max(row.clip,Math.min(.75-Math.abs(v.x),-v.z-1.48));
      }
    }
    rows.push(row);
  }
  return rows;
}"""


def peak(rows, first, end, bone):
    return max(dist(rows[i][bone], rows[i-1][bone]) for i in range(first, end))


def guard(rows, hz, early):
    offer = next(i for i, r in enumerate(rows) if r["offer"] > 0)
    end = next(i for i in range(offer, len(rows)) if not rows[i]["offer"])
    assert rows[offer-1]["id"] == "heel_peek"
    assert rows[end-1]["id"] == rows[end]["id"] == "stare_head_lift"
    assert rows[end]["mode"] == "chase"
    assert (rows[end-1]["offer"] < .9) == early, rows[end-1]["offer"]
    move = next(i for i in range(end, len(rows)) if rows[i]["wait"] <= .001)
    assert rows[move]["id"] == ("blackout_blink_lunge" if early else "glide"), rows[move]["id"]
    assert all(r["id"] == "stare_head_lift" and not r["hits"] for r in rows[offer:move])
    assert peak(rows, offer, move, "handR") * hz < 3.4
    assert peak(rows, end, move, "head") * hz < 1.1
    assert peak(rows, end, move, "footR") < .003
    assert peak(rows, move, move+1, "handR") * hz < 4.5
    print(hz, "中断" if early else "守位", offer, end, move,
          "收手右腕最大单帧 mm", round(1000*peak(rows, end, move, "handR"), 2))


def doorway(rows, hz, early):
    first = next(i for i, r in enumerate(rows) if r["id"] == "wraith_reach")
    last = next(i for i in range(first, len(rows)) if rows[i]["id"] != "wraith_reach")
    assert rows[first-1]["id"] == "doorway_half_face"
    reach = rows[first:last]
    assert rows[last]["wait"] <= .001 and all(r["wait"] > .001 for r in reach)
    assert all(r["mode"] == "chase" for r in reach)
    assert peak(rows, first, first+1, "handR") * hz < 4.5
    assert peak(rows, first, first+round(.22*hz), "handR") * hz < 6.5
    for foot in ["footL", "footR"]:
        assert max(dist(rows[first-1][foot], r[foot]) for r in reach) < .02
    # 水房两口在同一面墙上。右手越过框，扣空时不可退回中柱。
    assert rows[first-1]["mid3R"][2] - min(r["mid3R"][2] for r in reach[:round(.32*hz)]) > .28
    assert all(abs(r["handR"][0]) > .75 for r in reach if r["handR"][2] < -1.48)
    assert sum(r['hits'].count('fingerR') for r in rows[:last]) == 1
    assert max(r['clip'] for r in reach) <= .02, max(r['clip'] for r in reach)
    contacts = [r for r in reach if "palmR" in r["hits"]]
    low = min(r["gap"] for r in reach)
    assert min(r["distance"] for r in reach) > .86
    if early:
        assert not contacts and low > .45
    else:
        assert len(contacts) == 1 and -.002 <= low <= contacts[0]["gap"] <= .016, (low, contacts)
        assert reach[0]["hips"][1]-min(r["hips"][1] for r in reach) > .33
        assert reach[-1]["head"][1]-min(r["head"][1] for r in reach) > .65
    print(hz, "松框", first, last, "掌根距地最小 mm", round(1000*low, 2), "撑地", len(contacts))


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 1152, "height": 648})
        page.set_default_timeout(150000)
        page.route("**/dev/tongzilou.html?*", observe)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        for hz, side, early in [(60, 0, True), (60, 0, False), (20, 0, False), (60, 1, True),
                                (60, 1, False), (60, -1, False), (20, 1, False), (20, -1, False)]:
            print(hz, side, early)
            page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505")
            page.wait_for_function("!!window.tongzilouLab")
            rows = page.evaluate(TRACE, dict(hz=hz, side=side, early=early))
            assert not errors, errors
            (doorway if side else guard)(rows, hz, early)
        browser.close()


if __name__ == "__main__":
    main()
