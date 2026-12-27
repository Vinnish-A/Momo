"""Live room: her body in the picture. Clothes and torso stay behind the desk edge, hair stays out of her arms.

Runs the real live stage (not the Motions preview), plays the everyday seated clips, and at each sample draws only her
clothes and torso with the desk. Any pixel of them below the desk's rear edge is her belly standing in the desk.
Long hair: no lock may bend more than 65 degrees at a joint, and after any action, back at her book, it must lie where it
lay before (the same pose gives the same hair).
Wrists: with her hands on the book, the pen or the keys, a hand may turn at most 20 degrees sideways from its forearm.
Usage: live_body_test.py [screenshot dir]
"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

from gpu import launch
from frontend_acceptance_test import run_live_server

CLIPS = ["write", "write_fast", "write_think", "page_turn", "sip", "check_cup", "stretch", "rub_eyes",
         "look_window", "chin_rest", "look_phone", "hair_fiddle", "sit_back", "lean_in", "type_long"]
DESK = {"write", "write_fast", "write_think", "page_turn", "type_long"}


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
            const THREE = await import('/motions/vendor/three/three.module.js');
            const s = WW.stage = await createStage(document.querySelector('#stage-host'),
                {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1});
            WW.ui.live.loading(false);
            const W = 480, H = 270, rt = new THREE.WebGLRenderTarget(W, H), px = new Uint8Array(W * H * 4);
            const body = m => /^(Tops|Bottoms)_/.test(m.name) || m.userData.isTorsoSkin;
            // the sharpest bend of any long lock, in degrees, and where every tip is relative to her chest
            window.locks = () => {
                let bend = 0; const tips = [];
                for (const l of s.rig._locks.L) {
                    const P = l.js.map(j => j.bone.getWorldPosition(new THREE.Vector3())); P.push(l.js.at(-1).child.getWorldPosition(new THREE.Vector3()));
                    for (let i = 1; i < P.length - 1; i++) bend = Math.max(bend, P[i].clone().sub(P[i - 1]).angleTo(P[i + 1].clone().sub(P[i])) * 57.3);
                    tips.push(s.rig.vrm.humanoid.getRawBoneNode('upperChest').worldToLocal(P.at(-1)).toArray());
                }
                return {bend, tips};
            };
            // time passes without drawing: only the checks below draw
            const draw = s.renderer.render.bind(s.renderer);
            s.renderer.render = () => {};
            window.pass = sec => s._advance(sec, 1 / 30);
            window.show = () => { s.renderer.render = draw; pass(1 / 30); s.renderer.render = () => {}; };
            // a clip begins only after she has put down (or picked up) what it needs: wait until it is really the one playing
            window.begin = async c => {
                const on = () => [s.performer.layers.body?.name, s.performer.layers.head?.name].includes(c);
                s.play(c, {force: true, now: true, chars: 60});
                for (let i = 0; !on(); i++) { if (i > 80) throw Error(c + ' never began'); pass(.1); await new Promise(r => setTimeout(r, 5)); }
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
                draw(scene, camera);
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
        bad, bend, wrist = {}, {}, {}
        settle = "async () => { await begin('write'); pass(6); return locks(); }"
        page.evaluate("show()"); page.evaluate("leak()")   # the first draw compiles the desk cut
        home = page.evaluate(settle)["tips"]
        for clip in clips:
            page.evaluate("c => begin(c)", clip)
            for i in range(4):
                page.evaluate("pass(.5)")
                r = page.evaluate("leak()")
                assert r["above"] > 2000, (clip, r)
                if r["below"]:
                    bad.setdefault(clip, []).append(r["below"])
                if clip in DESK:
                    side = page.evaluate("Object.values(WW.stage.rig.jointMetrics()).map(m => Math.abs(m.wristSideDeg))")
                    wrist[clip] = max(wrist.get(clip, 0), round(max(side)))
                bend[clip] = max(bend.get(clip, 0), round(page.evaluate("locks()")["bend"]))
            if shots:
                page.evaluate("show()")
                page.screenshot(path=str(shots / f"desk-{clip}.png"))
        back = page.evaluate(settle)["tips"]   # she writes further along the line, so her arm moves a lock a few centimetres
        drift = max(sum((a - b) ** 2 for a, b in zip(p, q)) ** .5 for p, q in zip(home, back))
        # Freeze on the first frame looking up. Neither a spring reset nor a silhouette
        # bake may leave the seated avatar with the standing model's unposed hair.
        cut = page.evaluate("""() => {
            const s = WW.stage, r = s.rig;
            s.gaze('camera', {hold:-1, blink:false, square:true, follow:.95});
            s.performer.gazeOv.snap = 8;
            show();
            const distance = () => Math.max(...r._locks.L.map(l => l.x.at(-1).distanceTo(l.t.at(-1))));
            const lag = distance(), before = locks().tips;
            r.resetPhysics();
            const reset = locks().tips;
            r.bakeStanding({tilt:.34}).dispose();
            return {lag, before, reset, baked:locks().tips};
        }""")
        assert cut["lag"] < .001, cut["lag"]
        for key in ("reset", "baked"):
            assert max(abs(a-b) for p,q in zip(cut["before"],cut[key]) for a,b in zip(p,q)) < .001, key
        page.evaluate("WW.stage.gaze(null)")
        # the gate itself must be able to fail: without the cut her belly is in the desk
        page.evaluate("""WW.stage.rig.vrm.scene.traverse(o => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) m.clippingPlanes = null; })""")
        page.evaluate("WW.stage.play('write', {force: true})")
        page.evaluate("pass(.8)")
        control = page.evaluate("leak()")
        browser.close()
        assert not errors, errors
        assert not bad, f"clothes or torso in front of the desk edge: {json.dumps(bad)}"
        assert control["below"] > 100, f"the check no longer sees an uncut belly: {control}"
        assert max(bend.values()) <= 65, f"a lock is bent like a hook: {bend}"
        assert max(wrist.values()) <= 20, f"a hand is bent sideways at the wrist: {wrist}"
        assert drift < .06, f"her hair did not come back to its place: {drift:.3f} m"
        print("PASS", bend, "wrist", wrist, f"drift {drift * 1000:.0f} mm;", len(clips), "clips; uncut control leaks", control["below"], "px")


if __name__ == "__main__":
    main()
