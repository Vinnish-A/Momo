"""在楼内用实际按键状态和碰撞步核对冲刺、耗尽、恢复和再次起跑。"""

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


def inspect(route):
    response = route.fetch()
    marker = "window.tongzilouLab = {"
    assert response.text().count(marker) == 1
    route.fulfill(response=response, body=response.text().replace(
        marker, "window.probe={state,keys,stepSimulation};" + marker))


PLAY = """async()=>{
  await tongzilouLab.whenAssetsReady();
  const {state:s,keys,stepSimulation}=probe;
  s.paused=false;
  // 保持追逐开始前的状态，防止重复跑动时因被抓而锁住按键。
  s.screamRuntime.frozen=true;
  let now=0;
  const rates=[20,30,60,90,120,144];
  for(const [i,hz] of rates.entries()) {
    function check(actual,expected) {
      if(!(Math.abs(actual-expected)<1e-8))
        throw Error(hz+'Hz @ '+now+'s: '+actual+' != '+expected);
    }
    function advance(seconds,...held) {
      keys.clear();
      for(const key of held)keys.add(key);
      const x=s.px, frames=Math.round(seconds*hz);
      check(frames/hz,seconds);
      for(let j=0;j<frames;j++) stepSimulation(1/hz,now+=1/hz,null);
      return s.px-x;
    }
    const run=t=>advance(t,'KeyW','ShiftLeft');
    Object.assign(s,{px:-15,py:i*3.2,pz:0,floor:i+1,zone:'corridor',yaw:-Math.PI/2,
                     stamina:7,exhaustedLock:false});
    check(run(7),21.7);
    check(s.stamina,0);
    check(s.exhaustedLock,true);
    // 跨过两次解锁和一次再耗尽。每次都要先走到恢复 1.2 秒为止。
    const wait=1.2*1.5/7;
    check(run(2),2*wait*1.5+(2-2*wait)*3.1);
    check(s.stamina,2*1.2+2*wait-2);
    check(s.exhaustedLock,false);
    check(advance(.5,'KeyW'),.75);
    check(s.stamina,2*1.2+2*wait-2+7/3);
    check(run(.5),1.55);

    for(const held of [['ShiftRight'],['KeyW'],[]]) {
      Object.assign(s,{px:0,stamina:0,exhaustedLock:true});
      const speed=held.includes('KeyW')?1.5:0;
      check(advance(1,...held),speed);
      check(s.stamina,7/1.5);
      check(s.exhaustedLock,false);
      check(advance(.5,...held),speed*.5);
      check(s.stamina,7);
    }

    // 半帧体力，跑完后同一帧剩余时间只能走。上楼沿踏步计水平距离。
    const half=.5/hz;
    Object.assign(s,{px:20,py:3.2,pz:-1.25,floor:2,zone:'stair',stamina:half});
    check(run(1/hz),half*(2.1+1.5));
    check(s.stamina,half*7/1.5);
    check(s.exhaustedLock,true);
    check(run(.5-1/hz),(wait-half)*1.5+(.5-wait-half)*2.1);
    check(s.py,3.2+(s.px-20)*1.6/2.6);
    check(s.exhaustedLock,false);
  }
  return rates;
}"""


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 960, "height": 540})
        page.set_default_timeout(180000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/dev/tongzilou.html?*", inspect)
        page.goto(base + "/dev/tongzilou.html?dev&paused=1&seed=77&exited=27&room=0505")
        page.wait_for_function("!!window.tongzilouLab")
        rates = page.evaluate(PLAY)
        assert not errors, errors
        print("PASS 走廊、楼梯、体力耗尽与恢复", rates, "Hz")
        browser.close()


if __name__ == "__main__":
    main()
