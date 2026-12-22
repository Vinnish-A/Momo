"""A slow model plays as a stalling stream: plain in act 1, she stares and lunges later."""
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
            window.log = [];
            s.on('buffer_freeze', e => e.on && log.push('stall'));
            WW.bus.on('lag:scare', e => log.push(e.kind));
            window.slow = (stage, ms) => {
                WW.director.st.stage = stage; log.length = 0; window.back = false;
                WW.lag.cover(new Promise(r => setTimeout(() => r('ok'), ms))).then(() => { back = true; });
            };
            window.clean = () => !document.querySelector('.ww-lag') && !s.buffering
                && !WW.director.herStaring && document.querySelector('#blackout').hidden;
        }""")

        def shot(name):
            if shots:
                page.screenshot(path=str(shots / f"lag-{name}.png"))

        def finish():
            page.wait_for_function("back", timeout=30000)
            assert page.evaluate("clean()")
            return page.evaluate("[...log]")

        page.evaluate("slow(3, 1200)")
        assert finish() == []
        page.evaluate("slow(1, 11000)")
        page.wait_for_function("document.querySelector('.ww-lag')", timeout=20000)
        shot("0-stall")
        seen = finish()
        assert seen and set(seen) == {"stall"}, seen
        page.evaluate("slow(3, 20000)")
        page.wait_for_function("log.includes('stare')", timeout=30000)
        shot("1-stare")
        page.wait_for_function("log.includes('lunge')", timeout=30000)
        shot("2-lunge")
        seen = finish()
        assert seen.index("stare") < seen.index("lunge"), seen
        page.wait_for_timeout(1500)
        shot("3-after")
        page.evaluate("slow(3, 10000)")      # inside the gap she does not do it again
        assert set(finish()) == {"stall"}
        assert not errors, errors
        print("PASS", seen)
        browser.close()


if __name__ == "__main__":
    main()
