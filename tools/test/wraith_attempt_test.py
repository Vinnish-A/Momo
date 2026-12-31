"""四楼直道，后撤时机决定普通抓空、踉跄或右掌撑地。以实际蒙皮和动作实例验收。"""

from itertools import product
from math import dist
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from wraith_browser import lab_browser


def observe(route):
    response = route.fetch()
    body = response.text()
    for anchor, replacement in [
        ("window.tongzilouLab = {", "window.attemptRig={state,monsterRig,stepSimulation,THREE,camera};window.tongzilouLab = {"),
        ("function renderFrame() {", "function renderFrame() {return;"),
    ]:
        assert body.count(anchor) == 1
        body = body.replace(anchor, replacement)
    route.fulfill(response=response, body=body)


TRACE = """async ({hz,start})=>{
  const l=tongzilouLab, {state:s,monsterRig:rig,stepSimulation,THREE:T}=attemptRig;
  l.applyPreset('monster_chase');
  const yaw=-Math.PI/2, hover=start===null;
  l.setPose({x:0,z:0,y:9.6,floor:4,zone:'corridor',yaw,pitch:0});
  l.setWraith({active:true,x:hover?2.64:4.2,z:0,y:9.6,floor:4,mode:'chase',
    yaw,stunTimer:0,losDuration:0,onStairs:false});
  rig.blinkCooldown=6;
  const rows=[],attempts=new Set(), m=s.monster;
  const mesh=rig.pursuer.parts.Body_00_SKIN;
  const vertex=i=>mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld);
  const bone=n=>rig.ch.bones[rig.ch.boneIndexByName[n]].getWorldPosition(new T.Vector3());
  for(let i=0;i<(hover?3.23:2.75)*hz&&!s.grabbed;i++){
    const t=i/hz;
    // 三次进出 2.5 米，最后一次把距离拉到 3 米外再让她追上。
    const retreat=hover ? (t>=.16&&t<.62)||(t>=.84&&t<1.30)||(t>=1.52&&t<2.48) : t>=start;
    stepSimulation(1/hz,10+t,{live:true,yaw,forceBack:retreat,forceSprint:retreat});
    rig.root.updateMatrixWorld(true);
    const a=rig.motion.pursuitReach;
    if(a)attempts.add(a);
    const palm=[3540,3497,3485,3480,3481,3486].map(vertex);
    const tip=bone('mid3R'),screen=tip.clone().project(attemptRig.camera);
    const wrist=bone('handR'),forearm=wrist.clone().sub(bone('lowerArmR'));
    const palmAxis=bone('mid1R').sub(wrist);
    const fingers=[5065,5011,5019,5068,4936,3692,5036].map(vertex);
    rows.push({i,t,screen:screen.toArray(),strike:!!rig.motion.grasp,
      wristBend:forearm.angleTo(palmAxis)*180/Math.PI,
      spread:bone('index3R').distanceTo(bone('little3R')),
      reach:m.x-tip.x,lean:m.x-bone('head').x,reason:s.endingReason,
      touch:Math.min(...fingers.map(q=>Math.hypot(q.x-s.px,q.z-s.pz))),attempts:attempts.size,active:!!a,outcome:a?.outcome,
      caught:s.grabbed,x:m.x,gap:m.x-s.px,hits:rig.contacts.map(c=>c.part),
      front:bone('upperArmR').x-bone('handR').x,grip:bone('mid3R').distanceTo(bone('mid1R')),
      gaze:rig.pursuer.head.focus.getWorldPosition(new T.Vector3()).y-m.y,
      handHeight:bone('handR').y-m.y,head:bone('head').y-m.y,hip:bone('hips').y-m.y,brace:rig.motion.bracing,
      palm:palm[0].toArray(),height:Math.min(...palm.map(q=>q.y-m.y))});
  }
  return rows;
}"""


def check(rows, hz, expected):
    if expected == "catch":
        hit = rows[-1]
        assert hit["caught"] and hit["reason"] == "wraith_corridor_catch" and hit["strike"]
        assert 1.20 < hit["gap"] < 1.35 and hit["touch"] <= .30
        assert all(r["touch"] > .30 for r in rows[:-1])
        # 平视不低头。手从肩外扫入画面中心，命中前持续看得见右手。
        strike = [r for r in rows if r["strike"]]
        assert len(strike)/hz >= .25 and max(r["reach"] for r in strike) > .96
        assert max(r["lean"] for r in strike) > .40
        assert min(r["screen"][0] for r in strike) < -.10 < hit["screen"][0]
        assert all(abs(x)<.65 and abs(y)<.90 and -1<z<1 for x,y,z in (r["screen"] for r in strike))
        # 扑抓时腕部顺着前臂，食指和小指留出抓握的弧度，不摊成扇形。
        bend = max(r["wristBend"] for r in strike)
        assert bend < 15 and .045 < hit["spread"] < .085, (hz, bend, hit["spread"])
        print(hz, "最大折腕角度", round(bend, 2), "命中指距 mm", round(hit["spread"] * 1000, 1))
        # 平地近扑不再把脸压到玩家手下。只在实际命中帧比较眼睛和抓取手的高度。
        assert hit["gaze"] > 1.63 and hit["gaze"] - hit["handHeight"] > .12, hit
        print(hz, "命中眼高", round(hit["gaze"], 3), "手腕高度", round(hit["handHeight"], 3))
        print(hz, "命中间距", round(hit["gap"], 3), "指尖距玩家中心", round(hit["touch"], 3))
        return
    assert not any(r["caught"] for r in rows[:-1])
    assert not any(r["strike"] and r.get("outcome") for r in rows)
    first = [r for r in rows if r["attempts"] == 1]
    assert sum(a["front"] < .35 <= b["front"] for a, b in zip(first, first[1:])) == 1
    if expected == "repeat":
        second = [r for r in rows if r["attempts"] == 2]
        assert rows[-1]["attempts"] == 2 and second
        assert second[-1]["caught"] and second[-1]["strike"] and second[-1]["touch"] <= .30
        assert second[-1]["gap"] > 1.15 and second[-1]["reason"] == "wraith_corridor_catch"
        assert sum(a["gap"] >= 2.5 > b["gap"] for a, b in zip(first, first[1:])) >= 2
        assert max(r["gap"] for r in first) >= 2.95 and not first[-1]["active"]
        assert max(r["front"] for r in first) > .35 and max(r["front"] for r in second) > .35
        print(hz, "重复进出近身范围，拉开后第二次出手", second[0]["i"])
        return
    assert rows[-1]["attempts"] == 1 and not rows[-1]["caught"]
    outcome = {r["outcome"] for r in rows if r.get("outcome")}
    assert outcome == {expected}, (expected, outcome)
    # 失衡不能给玩家额外硬直，也不能让她在原地停住。
    assert all(abs((a["x"]-b["x"])*hz-2.1) < .001 for a, b in zip(rows, rows[1:]))
    extended = [r for r in rows if r["front"] >= .35]
    assert extended[0]["t"]-first[0]["t"] <= .36 and len(extended)/hz >= .15
    assert max(r["grip"] for r in extended)-min(r["grip"] for r in rows) > .01
    assert rows[-1]["front"] < .24 and rows[-1]["head"] > 1.28
    palms = [r for r in rows if "palmR" in r["hits"]]
    support = [r for r in rows if r["brace"]]
    if expected == "fall":
        assert len(palms) == 1 and len(support) >= .075*hz
        assert all(abs(r["height"]) <= .02 for r in support)
        assert max(dist(support[0]["palm"], r["palm"]) for r in support) <= .02
        assert min(r["hip"] for r in rows) < .52
    else:
        assert not palms and not support
        low = min(r["hip"] for r in rows)
        assert (.68 < low < .80) if expected == "stagger" else low > .82
    print(hz, expected, "右腕前伸秒数", round(len(extended)/hz, 3),
          "最低髋高", round(min(r["hip"] for r in rows), 3), "撑地帧", len(support))


def main():
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        # 抓获会启动独立的死亡镜头。每条实际抓获路线单开一页。
        for hz, cases in product((60, 20), (
            [(1.29, "fall"), (1.21, "stagger"), (1.01, "miss"), (None, "repeat")],
            [(1.424, "catch")],
        )):
            page = browser.new_page(viewport={"width": 1152, "height": 648})
            page.route("**/dev/tongzilou.html?*", observe)
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.set_default_timeout(150000)
            page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505")
            page.wait_for_function("!!window.tongzilouLab")
            page.evaluate("async ()=>{await tongzilouLab.whenAssetsReady();tongzilouLab.submitKeypadCode(tongzilouLab.getState().keypadCode)}")
            for start, expected in cases:
                rows = page.evaluate(TRACE, dict(hz=hz, start=start))
                assert not errors, errors
                check(rows, hz, expected)
            page.close()


if __name__ == "__main__":
    main()
