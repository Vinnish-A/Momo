"""Exercise all invitations through the live stage with audio and game outcomes stubbed."""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def main():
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
                {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:0.5});
            WW.ui.live.loading(false);
            WW.director.st.stage = 4;
            window.events = [];
            WW.bus.on('action:start', x => events.push(x.id));
            WW.bus.on('action:end', x => events.push(x.done ? 'done' : 'cut'));
            s.performer.on('invite_ready', () => events.push('ready'));
            s.performer.on('cup_forward', () => events.push('cup'));
            WW.climax.say = async id => { events.push(id); };
            WW.director.playGame = () => new Promise(resolve => {
                events.push('game');
                window.finishGame = () => resolve({result:'win'});
            });
            WW.api.reopenQbox = async () => ({
                ok:true,qbox_quota:3,stage:{qbox_quota:3,qbox_closed:false}
            });
        }""")
        for tier in range(1, 6):
            page.evaluate("""() => {
                events.length = 0;
                Object.assign(WW.director.st.qbox, {closed:true,quota:0});
                WW.ui.qbox.setLocked(true);
                window.invitation = WW.qbox.invite();
            }""")
            page.wait_for_function("events.includes('game') || events.includes('cut')", timeout=90000)
            expected = [f"qbox_invite_t{tier}", "ready"]
            if tier < 5:
                expected.append(f"GM0{tier}")
            if tier == 3:
                expected.append("cup")
            expected.append("game")
            actual = page.evaluate("events")
            assert actual == expected, actual
            if tier == 5:
                assert page.evaluate("WW.stage.camera.position.z < WW.stage.config.camera.pos[2] - .3")
            page.evaluate("async () => { finishGame(); await invitation; }")
            assert page.evaluate("events") == expected + ["GM05", "done"]
            assert page.evaluate("WW.stage.performer.penInHand && !WW.action.busy()")
            assert page.evaluate("WW.stage.camera.position.z === WW.stage.config.camera.pos[2]")
            print("PASS", expected, flush=True)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
