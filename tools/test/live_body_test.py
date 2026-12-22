"""Live room: her body in the picture. Clothes and torso stay behind the desk edge, hair stays out of her arms.

Runs the real live stage (not the Motions preview), plays the everyday seated clips, and at each sample draws only her
clothes and torso with the desk. Any pixel of them below the desk's rear edge is her belly standing in the desk.
Hair joints deeper than 4 mm in her shoulders and arms mean the colliders are not registered with the springs.
Usage: live_body_test.py [screenshot dir]
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server

CLIPS = ["write", "write_fast", "write_think", "page_turn", "sip", "check_cup", "stretch", "rub_eyes",
         "look_window", "chin_rest", "look_phone", "hair_fiddle", "sit_back", "lean_in"]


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
            const THREE = await import('/motions/vendor/three/three.module.js');
            const s = WW.stage = await createStage(document.querySelector('#stage-host'),
                {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1});
            WW.ui.live.loading(false);
            const W = 480, H = 270, rt = new THREE.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4);
            const body = m => /^(Tops|Bottoms)_/.test(m.name) || m.userData.isTorsoSkin;
            const sm = s.rig.vrm.springBoneManager, t = new THREE.Vector3(), n = new THREE.Vector3();
            window.hairInArms = () => {
                let count = 0;
                for (const j of sm.joints) {
                    if (!/Hair/i.test(j.bone.name) || !j.child) continue;
                    for (const g of j.colliderGroups) for (const c of g.colliders) {
                        if (!/Shoulder|Arm/.test(c.parent.name)) continue;
                        j.child.getWorldPosition(t);
                        if (c.shape.calculateCollision(c.matrixWorld, t, j.settings.hitRadius, n) < -.004) count++;
                    }
                }
                return count;
            };
            window.leak = () => {
                const {renderer, scene, camera, rig, config} = s, d = config.desk, hidden = [];
                scene.traverse(o => {
                    if (o === rig.deskMask) return;
                    if (o.isSkinnedMesh) for (const m of [].concat(o.material)) if (!body(m) && m.visible) { m.visible = false; hidden.push(m); }
                    if (!o.isSkinnedMesh && (o.isMesh || o.isPoints || o.isSprite) && o.visible) { o.visible = false; hidden.push(o); }
                });
                const c0 = renderer.getClearColor(new THREE.Color()), a0 = renderer.getClearAlpha(), bg = scene.background;
                scene.background = null; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear();
                renderer.render(scene, camera);
                renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
                renderer.setRenderTarget(null); renderer.setClearColor(c0, a0); scene.background = bg;
                for (const o of hidden) o.visible = true;
                const edge = new THREE.Vector3(0, d.top, d.front - d.depth).project(camera).y;
                const row = Math.floor((edge * .5 + .5) * H) - 1;
                let below = 0, above = 0;
                for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 8) y < row ? below++ : above++;
                return {below, above};
            };
        }""")
        page.wait_for_timeout(1500)
        known = page.evaluate("WW.stage.actions().map(a => a.name || a.id || a)")
        clips = [c for c in CLIPS if c in known]
        assert len(clips) >= 8, known
        bad, hair = {}, {}
        for clip in clips:
            page.evaluate("c => { WW.stage.play(c, {force: true}); }", clip)
            for i in range(4):
                page.wait_for_timeout(500)
                r = page.evaluate("leak()")
                assert r["above"] > 2000, (clip, r)
                if r["below"]:
                    bad.setdefault(clip, []).append(r["below"])
            hair[clip] = page.evaluate("hairInArms()")
            if shots:
                page.screenshot(path=str(shots / f"desk-{clip}.png"))
        # the gate itself must be able to fail: without the cut her belly is in the desk
        page.evaluate("""WW.stage.rig.vrm.scene.traverse(o => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) m.clippingPlanes = null; })""")
        page.evaluate("WW.stage.play('write', {force: true})")
        page.wait_for_timeout(800)
        control = page.evaluate("leak()")
        browser.close()
        assert not errors, errors
        assert not bad, f"clothes or torso in front of the desk edge: {json.dumps(bad)}"
        assert control["below"] > 100, f"the check no longer sees an uncut belly: {control}"
        assert max(hair.values()) <= 4 and sum(hair.values()) <= 2 * len(clips), f"hair goes through her arms: {hair}"
        print("PASS", hair, len(clips), "clips; uncut control leaks", control["below"], "px")


if __name__ == "__main__":
    main()
