"""五楼固定步长回放。量实际根位移、预报落点、停稳前的减速和追逐计时。"""

from math import hypot

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def observe(route):
    response = route.fetch()
    source = response.text()
    for anchor, addition in [
        ("function renderFrame() {", "return;"),
        ("window.tongzilouLab = {", "arrival:{state,stepSimulation},"),
        ("function poseMonster(m, dt, nowSec, dist3D) {", "window.stopPlan=m.stop;"),
    ]:
        assert source.count(anchor) == 1, anchor
        source = source.replace(anchor, anchor + addition)
    route.fulfill(response=response, body=source)


TRACE = """async ({hz, wash}) => {
  const lab = tongzilouLab, {state,stepSimulation} = lab.arrival;
  await lab.whenAssetsReady();
  lab.submitKeypadCode(lab.getState().keypadCode);
  lab.applyPreset('monster_chase');
  const west = Math.PI/2;
  let tick = 0;
  function step(n, yaw, direction=0) {
    for (let i=0; i<n; i++) stepSimulation(1/60,++tick/60,
      {live:true,yaw,forceFwd:direction===1,forceBack:direction===-1,forceSprint:!!direction});
  }
  const m = lab.setWraith({active:true,x:wash?4.5:14,z:0,floor:5,y:12.8,
    mode:wash?'chase':'away',stunTimer:0,losDuration:0,onStairs:false});
  if (!wash) lab.rest();
  lab.setPose({x:wash?1.34:8,z:wash?-1:-.32,y:12.8,floor:5,yaw:0,
    zone:'corridor',pitch:wash?0:-.14});
  if (wash) {
    step(70,0,1);
  } else {
    lab.listenFocusedDoor();
    lab.listenFocusedDoor();
    step(68,west,1);
    step(68,west,-1);
    step(1,0);
    lab.listenFocusedDoor();
    step(134,west,1);
    step(22,west);
  }
  const rows=[];
  for (let i=0; i<hz*(wash?4.8:8); i++) {
    const {x,z}=m;
    stepSimulation(1/hz,10+i/hz,{live:true,yaw:wash?2.4:-west});
    rows.push({i,x:m.x,z:m.z,speed:m.speed,plan:window.stopPlan,peek:!!m.peek,
      mode:m.mode,offer:m.offer,actual:hz*Math.hypot(m.x-x,m.z-z)});
    if (state.grabbed) throw Error('unexpected catch');
  }
  return rows;
}"""


def check(rows, hz, wash):
    stops = [r for r in rows if r.get("plan")]
    first, last = stops[0]["i"], stops[-1]["i"]
    assert len(stops) == last-first+1 and len(stops) >= hz*.5
    assert stops[0]["plan"]["time"] > .48
    assert abs(stops[0]["actual"]-3.55) < 1e-6
    assert stops[-1]["actual"] < .2
    assert sum(.2 < r["actual"] < 3.4 for r in stops) >= hz*.30
    for a, b in zip(stops, stops[1:]):
        assert a["actual"]+1e-6 >= b["actual"] > 0
        assert a["plan"]["progress"] < b["plan"]["progress"] <= 1
        assert abs(b["plan"]["time"]-max(0, a["plan"]["time"]-1/hz)) < 1e-6

    x, z = (-.71, -1.215) if wash else (5.5, 0)
    for r in stops:
        plan = r["plan"]
        assert abs(r["actual"]-r["speed"]) < 1e-6
        assert (plan["x"], plan["z"]) == (x, z)
        assert abs(hypot(r["x"]-x, r["z"]-z)-plan["remaining"]) < 1e-6
        assert bool(plan["peek"]) == wash and not r["peek"]
    assert stops[-1]["plan"]["time"] == 0
    assert hypot(rows[last]["x"]-x, rows[last]["z"]-z) < 1e-6
    assert rows[last+1]["peek"] == wash and rows[last+1]["actual"] == 0

    # 与减速前同一组输入比较，允许 1 个采样步的舍入差。
    release = next(r["i"] for r in rows if r["mode"] == "chase")
    move = next(r["i"] for r in rows[release:] if r["actual"] > 0)
    assert abs(rows[move]["actual"]-2.1) < 1e-6
    if wash:
        expected = (205, 258) if hz == 60 else (69, 86)
        assert all(r["peek"] for r in rows[last+1:release])
    else:
        expected = (397, 450) if hz == 60 else (133, 150)
        offer = next(r["i"] for r in rows if r["offer"])
        assert abs(offer-(190 if hz == 60 else 63)) <= 1
    assert all(abs(a-b) <= 1 for a, b in zip((release, move), expected)), (release, move)
    print(hz, "水房" if wash else "守位", first, last, "末步 m/s", round(stops[-1]["actual"], 3),
          "转追、起步", release, move)


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        page = browser.new_page(viewport={"width": 1152, "height": 648})
        page.set_default_timeout(150000)
        page.route("**/dev/tongzilou.html?*", observe)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        for hz in (60, 20):
            for wash in (False, True):
                page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505")
                page.wait_for_function("!!window.tongzilouLab")
                rows = page.evaluate(TRACE, dict(hz=hz, wash=wash))
                assert not errors, errors
                check(rows, hz, wash)
        browser.close()


if __name__ == "__main__":
    main()
