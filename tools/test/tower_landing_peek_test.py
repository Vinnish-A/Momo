"""楼梯平台的四个墙角。用实际探头和移动逻辑检查收步与转身，跳过场景绘制。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server


def inspect(route):
    response = route.fetch()
    body = response.text()
    for marker, code in [('function renderFrame() {', 'return;'),
                         ('window.tongzilouLab = {', 'inspect:{state,stepSimulation,walkLimit},')]:
        assert body.count(marker) == 1
        body = body.replace(marker, marker + code)
    route.fulfill(response=response, body=body)


RUN = """async () => {
  const l=tongzilouLab, {state:s,stepSimulation,walkLimit}=l.inspect;
  await l.whenAssetsReady();
  l.submitKeypadCode(l.getState().keypadCode);
  const results=[];
  for(const side of [-1,1]) for(const half of [-1,1]) {
    const yaw=side*Math.PI/2, floor=5, y=12.8;
    l.applyPreset('monster_chase');
    const m=l.setWraith({x:side*19.15,y,z:half*1.96,mode:'stalk',floor,active:true,
      stunTimer:0,onStairs:true,losDuration:0});
    l.setPose({x:side*9.75,z:0,y,floor,zone:'corridor',yaw,pitch:0});
    let peak=0, approach=0, held=0, release=0;
    for(let i=0;i<480;i++){
      const {x,z}=m;
      stepSimulation(1/60,i/60,{live:true,yaw});
      const distance=Math.hypot(m.x-x,m.z-z);
      if (m.floor!==floor || Math.abs(m.z)>walkLimit(m.x)+1e-6 || distance>m.speed/60+.0001)
        throw Error(JSON.stringify({side,half,i,x,z,distance,next:[m.x,m.z],speed:m.speed}));
      if (m.peek) {
        if (m.peek.along!=='z'||m.peek.out!==half||m.peek.hand.x*side<18) throw Error('wrong corner');
        held++;
      } else if(!held) approach++;
      else if(m.mode==='chase' && distance>0) release++;
      if (release) peak=Math.max(peak,distance);
      if (release && Math.abs(m.x)<17.4)break;
    }
    if(!approach||!held||!release||Math.abs(m.x)>=17.4)throw Error('stuck '+[side,half,approach,held,release]);
    results.push({side,half,approach,held,release,peak});
  }
  return results;
}"""


with run_live_server() as base, sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/dev/tongzilou.html?*', inspect)
    page.goto(base + '/dev/tongzilou.html?dev&paused=1&seed=77&exited=&room=0505')
    page.wait_for_function('!!window.tongzilouLab')
    result = page.evaluate(RUN)
    assert not errors, errors
    print('PASS', result)
    browser.close()
