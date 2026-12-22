"""Play the act 4 return on the live stage: silence, slam on one frame, clean seat."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1200, "height": 820})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/js/main.js", lambda r: r.fulfill(
            content_type="text/javascript", body="WW.lightNow=()=>'night';"))
        page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        page.evaluate("""async () => {
            await WW.ui.ready;
            WW.ui.launcher.close();
            const {createStage} = await import('./js/stage/stage.js');
            const s = WW.stage = await createStage(document.querySelector('#stage-host'),
                {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1});
            WW.ui.live.loading(false);
            WW.director.st.stage = 4;
            window.events = [];
            for (const e of ['desk_silent','glass_slam','glass_release'])
                s.performer.on(e, () => events.push([e, s.rig.vrm.scene.visible]));
            const sting = WW.audio.sting;
            WW.audio.sting = o => { events.push(['sting', true]); return sting(o); };
            window.ended = false;
            window.returning = WW.pressure.rise().then(() => { ended = true; });
        }""")

        def shot(name):
            if shots:
                page.screenshot(path=str(shots / f"{name}.png"))

        page.wait_for_function("events.some(e => e[0] === 'desk_silent')", timeout=60000)
        shot("0-silent")
        page.wait_for_function("events.some(e => e[0] === 'glass_slam')", timeout=60000)
        shot("1-slam")
        page.wait_for_function("events.some(e => e[0] === 'glass_release')", timeout=60000)
        shot("2-leave")
        page.wait_for_function("WW.stage.performer.penInHand", timeout=60000)
        shot("2-smile")
        page.wait_for_function("ended", timeout=60000)
        shot("3-seated")
        events = page.evaluate("events")
        assert [e[0] for e in events] == ["desk_silent", "glass_slam", "sting", "glass_release"], events
        assert page.evaluate("""WW.stage.performer.penInHand && WW.stage.rig.vrm.scene.visible
            && !WW.stage.renderer.domElement.style.transform && !WW.stage.renderer.domElement.style.filter && !document.querySelector('#face-pressure')
            && !document.querySelector('.oil-palm')""")
        assert not errors, errors
        print("PASS", events)
        browser.close()


if __name__ == "__main__":
    main()
