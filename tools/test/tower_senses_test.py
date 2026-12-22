"""Check the real corridor renderer and door-listen dispatch on both story routes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        for reverse in (False, True):
            page = browser.new_page(viewport={"width": 960, "height": 540})
            page.set_default_timeout(120000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))

            def observe(route):
                response = route.fetch()
                body = response.text().replace("window.tongzilouLab = {", """
                    const listen = audio.playDoorListenCue.bind(audio);
                    let lastCue;
                    audio.playDoorListenCue = kind => { lastCue=kind; listen(kind); };
                    window.readDoor = () => {
                      const seam = worldGroup.getObjectByName('door-seam');
                      return [state._trueDoorSteadyGlow, seam?.visible ? seam.material.opacity : 0, lastCue];
                    };
                    window.tongzilouLab = {""")
                route.fulfill(response=response, body=body)

            page.route("**/dev/tongzilou.html?*", observe)
            page.goto(base + f"/dev/tongzilou.html?dev&paused=1&exited=&shortcut={int(reverse)}")
            page.wait_for_function("!!window.tongzilouLab")
            page.evaluate("""async () => {
              const l=window.tongzilouLab;
              await l.whenAssetsReady();
              l.submitKeypadCode(l.getState().keypadCode);
              l.step(60,{},true);
              const room=l.getRoomByCode(l.getState().trueTargetCode);
              const trap=Array.from({length:16},(_,i)=>l.getRoomByCode(String(100*room.floor+i+1).padStart(4,'0')))
                .find(r=>r.isAdjacentTrueDecoy && r.side===room.side);
              window.visit = name => {
                const a=name==='trap'?trap:room, far=name==='far';
                const x=far?a.x-Math.sign(a.x)*12:a.x;
                l.setPose({x,z:0,y:a.y,floor:a.floor,yaw:a.z<0?0:Math.PI,pitch:-.09,zone:'corridor'});
                l.step(55,{});
                if(!far)l.listenFocusedDoor();
                return [l.getState().reverseSenseActive, ...readDoor()];
              };
            }""")
            for name in ("far", "real", "trap", "far"):
                active, pen, seam, cue = page.evaluate("name=>visit(name)", name)
                print(reverse, name, active, pen, seam, cue, flush=True)
                if folder := os.getenv("TOWER_SHOTS"):
                    page.screenshot(path=Path(folder) / f"{int(reverse)}-{name}.jpg")
                assert active == reverse
                if name == "far":
                    assert seam == 0
                    if not reverse:
                        assert pen < .01
                elif (name == "real") != reverse:
                    assert pen > .90 and seam > .90 and cue == "true_target"
                else:
                    assert pen < .3 and seam == 0 and cue == ("cold_silent" if reverse else "trap")
            assert not errors, errors
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
