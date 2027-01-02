"""Play the act 4 return on the live stage: silence, slam on one frame, clean seat."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

from gpu import launch
from frontend_acceptance_test import run_live_server


def main():
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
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
            const sfx = WW.audio.sfx;
            WW.audio.sfx = (id,o) => {
                if(id==='pound_take') events.push([id,s.rig.vrm.scene.visible]);
                return sfx(id,o);
            };
            // 同一张透明画布同时画人物、桌上实物和副屏。只查结尾会漏掉撤掌时的缩放。
            const draw=s.renderer.render.bind(s.renderer);
            window.samples=[];
            s.renderer.render=(scene,cam)=>{
                draw(scene,cam);
                if(cam!==s.camera || !events.some(e=>e[0]==='glass_slam'))return;
                const at=obj=>obj.getWorldPosition(cam.position.clone()).project(cam);
                const {style}=s.renderer.domElement;
                samples.push({transform:style.transform,filter:style.filter,
                    desk:[s.rig.keyboard,s.rig.mug,s.rig.phone].flatMap(o=>at(o).toArray()),
                    head:at(s.rig.nb('head')).z,visible:s.rig.vrm.scene.visible});
            };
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
        assert [e[0] for e in events] == ["desk_silent", "glass_slam", "pound_take", "glass_release"], events
        assert [row[1] for row in events]==[False,True,True,True],events
        frames=page.evaluate('samples')
        assert len(frames)>15
        assert all(f['visible'] and not f['transform'] and not f['filter'] for f in frames)
        drift=max(abs(v-origin) for f in frames for v,origin in zip(f['desk'],frames[0]['desk']))
        assert drift<1e-5,drift
        assert frames[-1]['head'] - frames[0]['head'] > .04
        print('frames',len(frames),'desk drift',drift)
        assert page.evaluate("""WW.stage.performer.penInHand && WW.stage.rig.vrm.scene.visible
            && !WW.stage.renderer.domElement.style.transform && !WW.stage.renderer.domElement.style.filter && !document.querySelector('#face-pressure')
            && !document.querySelector('.oil-palm')""")
        # 在拍屏之前打断，随后切回直播镜头，舞台和骨架必须同时恢复。
        page.evaluate("""() => {
            const s=WW.stage;
            window.events.length=0;
            window.offset=s.rig.bodyOff;
            window.cancelled=WW.pressure.rise().then(()=>false,()=>true);
        }""")
        page.wait_for_function("events.some(e=>e[0]==='desk_silent')")
        page.evaluate("WW.stage.cancelClip('act4_underdesk_return')")
        assert page.evaluate('cancelled')
        assert page.evaluate("""() => {
            const s=WW.stage;
            s.shot('stream');
            return !s.herHidden && s.rig.vrm.scene.visible && s.rig.bodyOff===offset;
        }""")
        assert not errors, errors
        print("PASS", events)
        browser.close()


if __name__ == "__main__":
    main()
