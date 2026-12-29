"""实机关卡按连续输入跑完外廊，复走或从原路退回。记录截路时的脚掌和音源。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def physics_only(route):
    response = route.fetch()
    marker = "function renderFrame() {"
    assert response.text().count(marker) == 1
    route.fulfill(response=response, body=response.text().replace(marker, marker + "return;").replace(
        "window.tongzilouLab = {", "window.gates=skySpill;window.tongzilouLab = {"))


ROUTES = """async () => {
  const l = tongzilouLab, audio = l.foley;
  const {gallery, inGallery} = await import('/js/tower-gallery.js');
  await l.whenAssetsReady();
  await audio.ctx.resume();
  l.submitKeypadCode(l.getState().keypadCode);
  l.setPose({x:-14, y:0, z:0, floor:1, yaw:0, pitch:0, zone:'corridor'});
  l.step(420, {live:true}, true);
  const check = (v, msg) => { if (!v) throw Error(msg); };
  const feet = [], sound = [], play = audio.playSample.bind(audio);
  let tick;
  WW.bus.on('wraith:contact', h => { if (h.part.startsWith('foot')) feet.push(tick); });
  audio.playSample = (key, opts) => {
    const handle = play(key, opts);
    if (key.startsWith('step_barefoot_') && handle && opts.gain > 0) sound.push(tick);
    return handle;
  };

  function run(start, retreat) {
    const west = start === gallery.west, end = west ? gallery.middle : gallery.west;
    const across = west ? -Math.PI/2 : Math.PI/2;
    l.applyPreset('monster_chase');
    l.setWraith({active:false});
    l.setPose({x:start, z:0, y:12.8, floor:5, yaw:Math.PI, pitch:0, zone:west?'stair':'corridor'});
    l.step(96, {live:true}, true);
    l.setWraith({x:start+5, z:0, y:12.8, floor:5, mode:'chase', active:true,
      onStairs:false, stunTimer:0, losDuration:0});
    tick = 0;
    feet.length = sound.length = 0;
    let s = l.getState(), cut, wait;
    const initial = s.hunt.events.length;
    const gate = gates.find(g=>g.x===end);
    let lit, out, spill;
    function step(yaw, move=true) {
      tick++;
      const last = s.monster;
      s = l.step(1, {live:true, yaw, forceFwd:move, forceSprint:move}, true);
      const m = s.monster;
      if (s.hunt.ambush !== 'gallery') return;
      if (gate.lamp.intensity > 1) {
        lit ??= tick;
        spill = gate.light.color.r;
      } else if(lit) out ??= tick;
      cut ??= {tick, x:last.x, z:s.pos.z};
      check(m.floor===5 && !inGallery(m.x,m.z), 'cut left main hall');
      check(Math.hypot(m.x-last.x,m.z-last.z) <= 3.55/60+1e-6, 'jump on shortcut');
      if (s.hunt.events.at(-1)==='gallery-wait') {
        wait ??= tick;
        check(Math.hypot(m.x-end,m.z)<.061, 'wrong gate');
        check(tick-wait<=300, 'waited longer than five seconds');
      }
    }
    function go(yaw, axis, goal) {
      const dir = Math.sign(goal-s.pos[axis]);
      for (let i=0; (goal-s.pos[axis])*dir>.024 && !s.endingTriggered; i++) {
        check(i<600, 'stuck heading to '+goal);
        step(yaw);
      }
    }
    go(Math.PI, 'z', gallery.z);
    go(across, 'x', end);
    go(0, 'z', 0);
    go(-across, 'x', start);
    check(!cut && !s.endingTriggered, 'premature cut or catch');
    go(Math.PI, 'z', gallery.z);
    check(cut && cut.z>=3, 'did not read repeat '+JSON.stringify(s.hunt.events.slice(initial)));
    if (retreat) {
      go(0, 'z', 0);
      const x = s.monster.x;
      check(s.monster.mode==='away' && Math.abs(x-start)>10, 'no cost for wrong turn');
      for (let i=0;i<60;i++) step(0,false);
      check(s.monster.x===x && !s.endingTriggered, 'cancelled recovery');
    } else {
      go(across, 'x', end);
      go(0, 'z', 0);
      check(s.endingTriggered==='DEAD_END' && wait, 'no interception');
    }
    const events = s.hunt.events.slice(initial).filter(e=>e.startsWith('gallery-'));
    check(events.filter(e=>e==='gallery-cut').length===1, 'repeated decision');
    check(events.includes('gallery-miss')===retreat, 'incorrect outcome');
    check(lit > cut.tick && lit <= wait+12 && spill > 1, 'missing gate light '+JSON.stringify({lit,cut,wait,spill}));
    const moving = n=>n>=cut.tick && n<wait;
    const contacts = feet.filter(moving);
    check(contacts.length && String(contacts)===String(sound.filter(moving)), 'missing footfalls '+JSON.stringify({cut,wait,contacts,sound}));
    return {start, retreat, events, steps:contacts.length, cut:cut.tick, wait, tick, lit, out, spill};
  }
  return [run(gallery.middle,true),run(gallery.middle,false),run(gallery.west,false)];
}"""


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader',
                                           '--autoplay-policy=no-user-gesture-required'])
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(120000)
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.route('**/dev/tongzilou.html?*', physics_only)
        page.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505')
        page.wait_for_function('!!window.tongzilouLab')
        print(page.evaluate(ROUTES))
        assert not errors, errors
        browser.close()
    print('PASS 外廊双向复跑、主廊截路、脚掌与脚步同帧、折返误判和收步')


if __name__ == '__main__':
    main()
