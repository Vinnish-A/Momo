"""Check the real corridor renderer and door-listen dispatch on both story routes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server


def writer(page):
    """假房间里写题的人：推门以后停笔、慢慢转，背过身去就停在半张脸，回头看他才来最后一下。"""
    away, seen = page.evaluate("""() => {
      const l=tongzilouLab, w=l.writerRooms().find(w=>w.decoy), me=()=>l.writerRooms().find(r=>r.code===w.code);
      const stand=turn=>l.setPose({x:w.x,z:w.z-w.dirZ*.35,y:w.y,floor:w.floor,zone:'corridor',pitch:-.2,
        yaw:Math.atan2(w.x-w.at[0],w.z-w.dirZ*.35-w.at[2])+turn});
      stand(0); l.step(90,null,true); const wrote=foley().filter(k=>k==='pen_scribble_frantic').length;
      l.openDoor(w.code,1.34); stand(Math.PI); l.step(60*12,null,true);
      const away={wrote,snap:me().snap,t:me().t,hit:foley().includes('scream_hit')};
      stand(0); l.step(60*2,null,true);
      return [away,{snap:me().snap,hit:foley().includes('scream_hit')}];
    }""")
    print("writer", away, seen, flush=True)
    assert away["wrote"] and away["t"] > 6 and away["snap"] < 0 and not away["hit"]
    assert seen["snap"] >= 0 and seen["hit"]


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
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
                    window.foley = () => audio.eventLog.map(e => e.key);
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
            if not reverse:
                writer(page)
            assert not errors, errors
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
