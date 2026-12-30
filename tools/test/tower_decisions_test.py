"""五楼实机 60 Hz。起点摆好后只逐帧给当前输入，两条岔路共用完全相同的前段。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def physics_only(route):
    response = route.fetch()
    marker = "function renderFrame() {"
    source = response.text()
    assert source.count(marker) == 1
    source = source.replace("window.tongzilouLab = {", "window.captureRig=monsterRig;window.tongzilouLab = {")
    route.fulfill(response=response, body=source.replace(marker, marker + "return;"))


PLAY = """async ({dir, retreat}) => {
  const l = tongzilouLab;
  const {gallerySight} = await import('/js/tower-gallery.js');
  await l.whenAssetsReady();
  l.submitKeypadCode(l.getState().keypadCode);
  l.setPose({x:-14, y:0, z:0, floor:1, yaw:0, pitch:0, zone:'corridor'});
  l.step(420, {live:true}, true);

  let s, tick, yaw, scenario;
  function check(ok, message) {
    if (!ok) {
      const {x, z, mode, speed} = s.monster;
      throw Error(scenario + ' frame ' + tick + ' ' + message + ' ' +
        JSON.stringify({player:s.pos, x, z, mode, speed, decision:s.hunt.decision}));
    }
  }
  function start(label, dir, playerX, ghostX, ghostZ, mode) {
    scenario = label + ' ' + dir;
    tick = 0;
    yaw = dir * Math.PI / 2;
    l.applyPreset('monster_chase');
    l.setWraith({active:false});
    l.setPose({x:dir*playerX, y:12.8, z:0, floor:5, zone:'corridor', yaw, pitch:0});
    l.step(96, {live:true}, true);
    l.setWraith({x:dir*ghostX, y:12.8, z:ghostZ, floor:5, mode, active:true,
      onStairs:false, stunTimer:0, losDuration:0, prevInWashroomDoorway:false});
    if (mode==='away') l.rest();
    s = l.getState();
  }
  // 一直看向她，不能发动暗冲。逐步检查真实位移，连等候、扑空和抓获帧一起算。
  function step(input) {
    const last = s.monster;
    s = l.step(1, {live:true, yaw, ...input}, true);
    tick++;
    const m = s.monster;
    check(m.active && m.floor===5 && m.y===12.8 && s.floor===5, 'left fifth floor');
    const speed = Math.hypot(m.x-last.x, m.z-last.z)*60;
    const limit = m.mode==='chase' && m.losDuration<3 ? 2.1 : 3.55;
    check(m.speed<=limit && speed<=m.speed+1e-6, 'unphysical speed '+speed);
    if (s.endingTriggered) {
      const rig=window.captureRig, skin=rig.pursuer.parts.Body_00_SKIN;
      const reach=rig.motion.grasp?.some(({index})=>{
        const q=skin.getVertexPosition(index,rig.root.position.clone()).applyMatrix4(skin.matrixWorld);
        return Math.hypot(q.x-s.pos.x,q.z-s.pos.z)<.30 && q.y>13.65 && q.y<14.58;
      });
      check(s.endingTriggered==='DEAD_END' && s.endingReason==='wraith_corridor_catch' &&
        m.mode==='chase' && (reach || Math.hypot(s.pos.x-m.x,s.pos.z-m.z)<.86), 'invalid catch');
    }
    return m;
  }

  // 初距三米。步行、站住或冲刺四秒再停，不能为抢另一头放慢直追。
  function straight(dir, pace, caught) {
    start('straight '+pace, dir, -8, -11, 0, 'chase');
    while (tick<caught && !s.endingTriggered) {
      const m = step({forceBack:pace>0 && tick<240, forceSprint:pace===3.1 && tick<240});
      const player = -8 + Math.min(240,tick)*pace/60;
      const ghost = -11 + (Math.min(tick,180)*2.10 + Math.max(tick-180,0)*3.55)/60;
      check(m.mode==='chase' && !s.hunt.ambush, 'abandoned clear pursuit');
      check(Math.hypot(s.pos.x-dir*player,s.pos.z)<1e-6 &&
        Math.hypot(m.x-dir*ghost,m.z)<1e-6, 'changed pace or route');
    }
    check(s.endingTriggered && tick===caught, 'changed catch frame');
    return tick;
  }

  const cornerName = dir => dir>0?'lobby-east-north':'lobby-west-north';
  // 进水房前的墙角。走到 x=±8.5 为止，两次重放的输入完全一致。
  // 先让她押方向并跑到墙后，再分别逼近、倒退，核对她已经走过的路。
  function corner(dir, retreat, prefix) {
    start(retreat?'retreat':'approach', dir, 11.5, 1.25, -2.1, 'away');
    const times = {};
    let count = s.hunt.events.length, face = false, released = false;
    const atCorner = m => Math.hypot(m.x-dir*1.78,m.z+1.10)<.061;
    const visible = p => gallerySight(s.pos.x,s.pos.z,p.x,p.z);
    for (let i=0; i<720 && !s.endingTriggered; i++) {
      const back = retreat && i>=120;
      const m = step({forceFwd:!back && i<280, forceBack:back && i<240});
      const {ambush, events, decision} = s.hunt;
      if (i<120) {
        prefix.push([s.pos.x,m.x,m.z,m.mode,ambush,decision?.chosen,events.slice(count)]);
      }
      if (m.z<-1.25 && m.z>-1.64)
        check(dir*m.x>=.82 && dir*m.x<=1.68, 'crossed washroom wall');
      for (const event of events.slice(count)) {
        if (!event.startsWith('cover-')) continue;
        const kind = event.slice(6);
        check(!times[kind], 'repeated '+event);
        times[kind] = tick;
        if (kind==='cut') {
          const options = decision.options.filter(o=>!o.late);
          const best = options.reduce((a,b)=>a.score>=b.score?a:b);
          check(decision.chosen==='cover' && best.point===cornerName(dir) && best.ghost<best.player &&
            best.score>options.find(o=>o.kind==='chase').score, 'invalid interception');
        } else if (kind==='wait') {
          check(atCorner(m) && !visible(m) && !m.peek, 'waited outside cover');
        } else if (kind==='miss') {
          check(atCorner(m) && !m.peek, 'relocated after misreading the player');
        }
      }
      count = events.length;
      if (ambush==='cover' && times.wait) {
        check(atCorner(m), 'moved while waiting');
        check(s.wraithPose!=='heel_peek', 'rose above cover before peeking');
      }
      if (times.miss && tick-times.miss<=60) check(atCorner(m) && m.speed===0, 'skipped recovery');
      if (tick===120) check(times.cut<times.wait && ambush==='cover' && !times.peek,
        'did not reach cover before fork');
      if (times.peek && m.peek) {
        const hand = m.peek.hand;
        check(atCorner(m) && Math.abs(hand.x-dir*2.3)<.001 && visible(hand), 'wrong wall');
        face ||= s.wraithPose==='doorway_half_face';
      }
      if (times.peek && m.mode==='chase' && !m.peek) released = true;
      if (retreat && tick===240) {
        check(times.miss>120 && !times.peek && !ambush &&
          Math.abs(s.pos.x-dir*11.5)<1e-6, 'failed to abandon wrong guess');
        break;
      }
    }
    if (retreat) check(!s.endingTriggered && tick===240, 'caught on retreat');
    else check(face && released && times.peek>120 && !times.miss &&
      s.endingTriggered && tick>280 && Math.abs(s.pos.x-dir*4.5)<1e-6, 'missed stationary player');
    return {...times, tick};
  }

  // 离拐角只剩 3.2 米时冲刺。她还在水槽后，必须放弃来不及赶到的候选。
  function tooLate(dir) {
    start('late', dir, 5.5, 1.25, -4.5, 'away');
    let late;
    while (tick<63) {
      step({forceFwd:true, forceSprint:true});
      const {ambush, decision} = s.hunt;
      check(!ambush && !s.endingTriggered, 'committed to a late interception');
      const option = decision?.options.find(o=>o.point===cornerName(dir) && o.late);
      if (option) {
        check(decision.chosen==='chase' && option.ghost>=option.player, 'wrong arrival order');
        late ??= tick;
      }
    }
    check(late && s.pos.x*dir<2.3, 'missing late candidate');
    return late;
  }

  const prefix = [];
  const result = {dir, retreat, corner:corner(dir,retreat,prefix), prefix};
  if (!retreat) {
    result.late = tooLate(dir);
    result.straight = [straight(dir,0,49),straight(dir,1.5,190),straight(dir,3.1,312)];
  }
  return result;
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
        # 上一轮的灯光和走廊惊吓会影响选位。两条分支从全新场景开始。
        for direction in (-1, 1):
            traces = []
            for retreat in (False, True):
                page.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505')
                page.wait_for_function('!!window.tongzilouLab')
                result = page.evaluate(PLAY, dict(dir=direction, retreat=retreat))
                traces.append(result.pop('prefix'))
                print(result, flush=True)
            assert traces[0] == traces[1], f'分岔前轨迹已不同，方向 {direction}'
        assert not errors, errors
        browser.close()
    print('PASS 五楼双向直追、速度和抓获时间、拐角埋伏与折返')


if __name__ == '__main__':
    main()
