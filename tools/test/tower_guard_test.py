"""同一局部路线换三次真门。用实际贴门回执、倒退与冲刺输入检查五楼守位。"""

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server


# 只取当前听到的门号，移动、照明、体力、追逐和碰撞都由原关卡计算。
def observe(route):
    response = route.fetch()
    anchor = "window.tongzilouLab = {"
    assert response.text().count(anchor) == 1
    route.fulfill(response=response, body=response.text().replace(
        anchor, "window.heardDoor=()=>state.listenRevealedFor;" + anchor))


ROUTE = """async pen=>{
  const l=tongzilouLab, west=Math.PI/2, east=-west;
  await l.whenAssetsReady();
  l.submitKeypadCode(l.getState().keypadCode);
  l.applyPreset('monster_chase');
  l.setWraith({active:true, x:14,z:0, floor:5,y:12.8, mode:'away',stunTimer:0,losDuration:0,onStairs:false});
  l.rest();
  l.setPose({x:8,z:-.32,y:12.8,floor:5,yaw:0,zone:'corridor',pitch:-.14});
  const doors=[], path=[], poses=[];
  function listen(){
    l.listenFocusedDoor();
    doors.push(heardDoor());
  }
  function walk(n,yaw,dir=0){
    let s;
    for(let i=0;i<n;i++){
      s=l.step(1,{live:true,yaw,forceFwd:dir===1,forceBack:dir===-1,forceSprint:!!dir},true);
      const m=s.monster;
      if(s.hunt.guard && poses.at(-1)!==s.wraithPose)poses.push(s.wraithPose);
      path.push([m.mode,+m.x.toFixed(4),+m.z.toFixed(4),s.hunt.near,s.hunt.guard]);
      if(s.endingTriggered)throw Error('unexpected catch');
    }
    return s;
  }
  listen();listen();
  const idle=walk(68,west,1);
  walk(68,west,-1);
  walk(1,0);
  listen();
  walk(134,west,1);
  const arrived=walk(125,west);
  const face=walk(57,east);
  const after=walk(pen?125:155,east);
  // 取笔组已经起追了，原地等她走到跟前后转身往水房跑。
  const end=walk(47,pen?west:east,1);
  return {room:idle.trueTargetCode,doors,path,poses,ask:after.monster.offer,release:end.monster.offer,idle:idle.hunt.ambush,
    wait:arrived.hunt.guard,back:arrived.monster.offer,raised:face.monster.offer,mode:after.monster.mode,
    result:end.monster.mode,events:end.hunt.events,from:arrived.monster.x,to:after.monster.x};
}"""


WASH = """([side,cut])=>{
  const l=tongzilouLab;
  l.applyPreset('monster_chase');
  l.setWraith({active:true,x:(cut ? 4.5 : -2.96)*side,z:0,floor:5,y:12.8,
      mode:'chase',stunTimer:0,losDuration:0,onStairs:false});
  l.setPose({x:side*(cut ? 1.34 : 1.16),z:-1,floor:5,y:12.8,zone:'corridor',yaw:0,pitch:0});
  const entry=l.step(70,{live:true,yaw:0,forceSprint:true,forceFwd:true},true);
  for(let i=0;i<180;i++){
    const s=l.step(1,{live:true,yaw:side*2.4},true);
    if(s.monster.peek || s.monster.z< -1.65)
      return [entry.hunt.washChoice.cut,s.hunt.events.at(-1),s.monster.x*side];
  }
  throw Error('没有走到门框');
}"""


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader",
                                            "--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 1240, "height": 776})
        page.set_default_timeout(180000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.route("**/dev/tongzilou.html?*", observe)
        baseline = None
        for room, pen in (("0505", False), ("0507", False), ("0512", False), ("0505", True)):
            url = f"{base}/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room={room}"
            page.goto(url + ("&lure=pen" if pen else ""), wait_until="domcontentloaded")
            page.wait_for_function("!!window.tongzilouLab")
            report = page.evaluate(ROUTE, pen)
            path = report.pop("path")
            print(report, flush=True)
            assert report["room"] == room and report["doors"] == ["0505"] * 3
            assert report["idle"] is None and report["wait"] == "0505" and report["back"] == 0
            assert report["events"].count("guard-cut") == report["events"].count("guard-wait") == 1
            assert report["result"] == "chase"
            if pen:
                assert report["events"].count("guard-pen") == 1
                assert report["raised"] > .4 and report["mode"] == "chase"
                assert report["to"] < report["from"] - .2
            else:
                assert report["raised"] == 0 and report["mode"] == "stalk"
                assert "guard-pen" not in report["events"]
                assert report["poses"][-2:] == ["heel_peek", "stare_head_lift"], report
                assert report["ask"] > .95 and report["release"] == 0, report
                if baseline is not None:
                    assert path == baseline, room
                baseline = path
        for side in [1,-1]:
            cut, event, offset = page.evaluate(WASH, [side, False])
            assert not cut and event == 'wash-follow' and .82 <= offset <= 1.68, (side, cut, event, offset)
            cut, event, offset = page.evaluate(WASH, [side, True])
            assert cut and event == 'wash-peek' and -.75 < offset < -.60, (side, cut, event, offset)
        browser.close()
        assert not errors, errors
    print("PASS 505、507、512 同轨迹，单次贴门不守位，重复访问守假门，普通靠近与独立取笔，双侧水房跟进与截路")


if __name__ == "__main__":
    main()
