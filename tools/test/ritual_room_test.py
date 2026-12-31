"""双向真门的独立场景回归。指定目录可留图。服务端验门与 25 秒时限另验。"""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch

SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None


def observe(route):
    # 只在测试浏览器读取骨骼与两个相机，不给玩家界面加调试入口。
    response = route.fetch(timeout=120000)
    marker = 'window.tongzilouLab = {'
    assert response.text().count(marker) == 1
    route.fulfill(response=response, body=response.text().replace(marker, """
    window.ritualSample = () => {
      const {hostChar: host} = backstageSystem.getActiveProps();
      const {rt} = backstageSystem;
      const vector = (...args) => new THREE.Vector3(...args);
      const local = name => host.root.parent.worldToLocal(
        host.bones[host.boneIndexByName[name]].getWorldPosition(vector()));
      const nib = dualFpv.inkBead.getWorldPosition(vector()).project(vmCamera);
      const ink = host.root.parent.localToWorld(vector(.14+.18*rt.dragProgress,.765,-2.68)).project(camera);
      const skull = monsterRig.ch.bones[monsterRig.ch.boneIndexByName.head]
        .getWorldPosition(vector()).project(camera);
      const face = monsterRig.pursuer.head;
      const gaze = face.focus.getWorldPosition(vector()).project(camera);
      const eyes = face.read().map(({position}) => vector(...position).project(camera).toArray());
      return {
        visible: host.root.visible && host.root.name==='original_host' && host.root!==monsterRig.root,
        gaze: gaze.toArray(), eyes,
        skull: skull.toArray(), pursuing: monsterRig.root.visible, voice: !!rt.doorVoice,
        shoulders: [local('upperArmL').y,local('upperArmR').y],
        hand: local('handR').toArray(), fingers: local('mid1R').toArray(),
        pen: dualFpv.penGroup.visible,
        pixels: Math.hypot((ink.x-nib.x)*innerWidth/2,(ink.y-nib.y)*innerHeight/2)
      };
    };
    """ + marker))


def exercise(page, base, code):
    page.goto(f'{base}/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room={code}', wait_until='domcontentloaded')
    page.wait_for_function('!!window.tongzilouLab', polling=100)
    page.evaluate("""async () => {
      window.l = tongzilouLab;
      await l.whenAssetsReady();
      l.submitKeypadCode(l.getState().keypadCode);
      window.tick = (n,input={}) => l.step(n,input,true);
      tick(40);
      l.applyPreset('true_target');
      l.setWraith({active:false});
    }""")

    def sample(name):
        if SHOTS:
            page.evaluate('l.step(0,{},false)')
            page.screenshot(path=SHOTS / f'{code}-{name}.png')
        return page.evaluate('ritualSample()')

    half = page.evaluate('l.setHoldInteract(true); tick(30)')
    assert .49 < half['trueDoorPushProgress'] < .51 and half['zone'] == 'corridor', half
    outside = page.evaluate('l.setHoldInteract(false); tick(18)')
    assert not outside['trueDoorPushProgress'] and not outside['releaseStrikes'] and not outside['endingTriggered']
    assert outside['zone'] == 'corridor' and not page.evaluate('ritualSample().voice')
    assert page.evaluate(f"l.getRoomByCode('{code}').doorAngle") == 0
    held = page.evaluate('l.setHoldInteract(true); tick(56)')
    assert held['wraithPose'] == 'gonjiam_whisper_spasm' and held['zone'] == 'corridor', held
    shoulder = sample('shoulder')
    assert shoulder['voice'] and all(abs(k) <= 1 for k in shoulder['skull']), shoulder
    # 仅检查头骨会漏掉眼睛被上沿切掉的情况。贴肩时两只眼睛都要留在画面内。
    assert max(map(abs, shoulder['gaze'])) < .85, shoulder
    assert all(max(map(abs, eye)) < 1 for eye in shoulder['eyes']), shoulder
    print(code, '贴肩双眼投影', shoulder['eyes'])
    page.evaluate('tick(4)')
    entered = page.evaluate('l.setHoldInteract(false); tick(10)')
    assert entered['zone'] == 'target_room' and not entered['monster']['active'], entered
    entry = sample('entry')
    assert entry['visible'] and not entry['pursuing'] and not entry['voice'], entry
    assert 'iron_door_slam_lock' in entered['recentFoley'] and 'door_pound_frantic_metal' in entered['recentFoley']
    desk = page.evaluate('tick(28,{forceFwd:true}); tick(28)')
    assert desk['ceremonyActive'], desk

    def stacked(name, progress):
        shot = sample(name)
        assert shot['visible'] and not shot['pursuing'] and shot['pen'], shot
        assert shot['pixels'] < 1, shot
        assert abs(shot['hand'][0] - (.14 + .18 * progress)) < .005, shot
        assert shot['fingers'][2] < shot['hand'][2] - .05, shot
        return shot

    start = stacked('stack', 0)
    # 中途松手的前两次都要回到纸心。
    for attempt in (1, 2):
        pull = page.evaluate('l.beginCeremonyDrag(); l.feedCeremonyMouseDelta(900,0); tick(32)')
        assert .03 < pull['ceremonyDragProgress'] < 1
        snap = page.evaluate('l.releaseCeremonyDrag(); tick(12)')
        assert snap['releaseStrikes'] == attempt and not snap['endingTriggered'] and snap['ceremonyDragProgress'] == 0
        stacked(f'return-{attempt}', 0)

    pull = page.evaluate('l.beginCeremonyDrag(); l.feedCeremonyMouseDelta(900,0); tick(98)')
    assert .45 < pull['ceremonyDragProgress'] < .55
    stacked('drag', pull['ceremonyDragProgress'])
    cut = page.evaluate('l.feedCeremonyMouseDelta(900,0); tick(100)')
    assert cut['fourFoldCutTriggered'] and not cut['endingTriggered'], cut
    page.evaluate('tick(53)')
    loose = sample('release')
    assert not loose['pen'] and not loose['pursuing'] and loose['visible'], loose
    assert all(a-b > .015 for a, b in zip(start['shoulders'], loose['shoulders'])), loose
    props = page.evaluate('l.getBackstagePropsSummary()')
    for key in ('monitorEmissiveIntensity', 'monitorLightIntensity', 'webcamLedEmissiveIntensity', 'mistOpacity'):
        assert props[key] == 0, props
    assert page.evaluate('tick(166).endingTriggered') == 'C'
    print(f'PASS {code} 推门回弹、贴肩、入屋、叠手、松开两次、越界松肩和结局 C')


if __name__ == '__main__':
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        for code in ('0411', '0412'):
            page = browser.new_page(viewport={'width': 1240, 'height': 776})
            page.set_default_timeout(240000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/dev/tongzilou.html*', observe)
            exercise(page, base, code)
            assert not errors, errors
            page.close()
        browser.close()
