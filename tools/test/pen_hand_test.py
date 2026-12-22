"""Live room: the pen stays in her hand.

Steps the real live stage frame by frame at 60, 30 and 15 fps through writing, erasing, underlining, thinking, being
interrupted and coming back from pen-free clips. While she holds the pen:
  the three finger pads stay on the same spots of the barrel, and their skin really touches it;
  the tip is on the clip's target (the page decides where the hand goes, nothing slides the pen on its own);
  picking it up, the pen does not leave the page before her fingers are on it.
Usage: pen_hand_test.py [screenshot dir]
"""
import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server

# clip, seconds; page_turn and sip put the pen down, the write after them takes it again
RUN = [("write", 6), ("write_fast", 4), ("write_burst", 5), ("write_think", 6), ("erase", 2.6), ("underline", 2.1),
       ("tap_pen", 1.2), ("write", 2), ("read_book", 1.5), ("write", 1), ("page_turn", 4), ("write", 3),
       ("sip", 1.2), ("write", 4)]

SETUP = r"""async () => {
    await WW.ui.ready;
    WW.ui.launcher.close();
    const {createStage} = await import('./js/stage/stage.js');
    const THREE = await import('/motions/vendor/three/three.module.js');
    const s = WW.stage = await createStage(document.querySelector('#stage-host'),
        {lighting: 'night', mode: 'live', warm: false, idle: false, pixelRatio: 1, seed: 7});
    WW.ui.live.loading(false);
    s._manual(true);
    const rig = s._rig, perf = s._perf, H = rig.vrm.humanoid, v = new THREE.Vector3(), real = s.renderer.render.bind(s.renderer);
    s.renderer.render = () => {};
    const bones = {thumb: 'ThumbDistal', index: 'IndexDistal', middle: 'MiddleDistal'}, skin = {thumb: [], index: [], middle: []};
    rig.vrm.scene.traverse(o => {
        if (!o.isSkinnedMesh) return;
        const {skinIndex: si, skinWeight: sw} = o.geometry.attributes, used = new Set(o.geometry.index.array);
        for (const k in bones) {
            const id = o.skeleton.bones.indexOf(H.getRawBoneNode('right' + bones[k]));
            if (id >= 0) for (const i of used) for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === id && sw.getComponent(i, j) > .6) skin[k].push([o, i]);
        }
    });
    const pads = rig.penHold.fingers.map((f, i) => [Object.values(bones)[i], f.pad]);
    // where each pad is in the pen's own frame, in mm
    window.padsOnPen = () => { rig.pen.updateMatrixWorld(true); return pads.map(([n, p]) => rig.pen.worldToLocal(rig.nb('right' + n).localToWorld(p.clone())).multiplyScalar(1000)); };
    const gaps = () => {
        const inv = rig.pen.matrixWorld.clone().invert(), out = {};
        for (const k in skin) {
            let best = 9;
            for (const [o, i] of skin[k]) { o.getVertexPosition(i, v); o.localToWorld(v).applyMatrix4(inv); best = Math.min(best, Math.hypot(v.x, v.z) - .0043); }
            out[k] = best * 1000;
        }
        return out;
    };
    let home = null;
    window.play = c => { perf.queue.length = 0; perf._stop('body', false); s.play(c, {force: true}); };
    window.follow = (clip, sec, dt) => {
        play(clip);
        const r = {clip, fps: Math.round(1 / dt), frames: 0, slip: 0, gap: [9, -9], off: [], hand: 0, tip: 0, grab: 0, travel: 0};
        const wrist = new THREE.Vector3(), tip = new THREE.Vector3(), lay = new THREE.Vector3();
        let last = null;
        for (let i = 0; i < Math.round(sec / dt); i++) {
            const lying = rig._penW < .001;
            lay.copy(rig.pen.position);
            s._advance(dt, dt);
            if (lying && rig.pen.position.distanceTo(lay) > .0005) r.grab = Math.max(r.grab, rig.effectorWorld('R', 'pinch').distanceTo(rig.pen.localToWorld(v.set(0, -.043, 0))) * 1000);
            if (rig._penW < .999 || perf.P.R.fingers || rig.penWeight.x < .9999) { last = null; continue; }
            const p = padsOnPen(); home ||= p; r.frames++;
            p.forEach((q, k) => r.slip = Math.max(r.slip, q.distanceTo(home[k])));
            if (i % 5 === 0) for (const g of Object.values(gaps())) { r.gap[0] = Math.min(r.gap[0], g); r.gap[1] = Math.max(r.gap[1], g); }
            rig.nb('rightHand').getWorldPosition(wrist); rig.penTipWorld(tip);
            if (perf.P.R.eff === 'pen') {
                // a clip that takes over somewhere else on the page: the hand travels there once, then it is exact
                if (rig.s.R.pen.off.x.length() > .001) r.travel += dt; else r.off.push(tip.distanceTo(perf.P.R.pos) * 1000);
            }
            if (last) { r.hand += wrist.distanceTo(last[0]); r.tip += tip.distanceTo(last[1]); }
            last = [wrist.clone(), tip.clone()];
        }
        r.off.sort((a, b) => a - b);
        r.miss = r.off[Math.floor(r.off.length * .95)] ?? 0; delete r.off;
        return r;
    };
    window.slid = mm => { const p = padsOnPen(); rig.pen.translateY(mm / 1000); return Math.max(...padsOnPen().map((q, i) => q.distanceTo(p[i]))); };
    // the hand, close, from the live camera's side
    window.closeUp = () => {
        const W = 480, HH = 400, rt = window.rt ||= new THREE.WebGLRenderTarget(W, HH, {samples: 4, colorSpace: THREE.SRGBColorSpace});
        const at = rig.nb('rightHand').getWorldPosition(new THREE.Vector3()).lerp(rig.penTipWorld(), .55), c = new THREE.PerspectiveCamera(10, W / HH, .02, 20);
        c.position.copy(s._cam.position); c.lookAt(at); c.fov = 2 * Math.atan(.09 / c.position.distanceTo(at)) * 180 / Math.PI; c.updateProjectionMatrix();
        const px = new Uint8Array(W * HH * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = HH;
        s.renderer.setRenderTarget(rt); s.renderer.clear(); real(s.scene, c); s.renderer.readRenderTargetPixels(rt, 0, 0, W, HH, px); s.renderer.setRenderTarget(null);
        const x = cv.getContext('2d'), im = x.createImageData(W, HH);
        for (let y = 0; y < HH; y++) for (let i = 0; i < W * 4; i++) im.data[(HH - 1 - y) * W * 4 + i] = i % 4 === 3 ? 255 : 255 * Math.pow(px[y * W * 4 + i] / 255, 1 / 2.2);
        x.putImageData(im, 0, 0);
        return cv.toDataURL('image/png').split(',')[1];
    };
}"""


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
        page.evaluate(SETUP)
        page.evaluate("follow('write', 1, 1 / 60)")
        rows = [page.evaluate("([c, s, f]) => follow(c, s, 1 / f)", [clip, sec, fps]) for fps in (60, 30, 15) for clip, sec in RUN]
        if shots:
            page.evaluate("play('write')")
            for i in range(8):
                page.evaluate("WW.stage._advance(.1, 1 / 60)")
                (shots / f"pen-{i}.png").write_bytes(base64.b64decode(page.evaluate("closeUp()")))
        # the gate itself must be able to fail: a pen pushed 2 mm along on its own has to show
        page.evaluate("follow('write', 1, 1 / 60)")
        control = page.evaluate("slid(2)")
        browser.close()
    assert not errors, errors
    for r in rows:
        assert r["slip"] < 0.3, f"the pen slides between her fingers (mm): {r}"
        if r["frames"]:
            assert -2.6 < r["gap"][0] and r["gap"][1] < 0.6, f"a finger is off the pen or inside it (mm): {r}"
        assert r["miss"] < 1.2, f"the tip is not where the clip wants it (mm): {r}"
        assert r["travel"] < 1.0, f"the hand is late (s): {r}"
        assert r["grab"] < 8, f"the pen leaves the page before her fingers have it (mm): {r}"
        if r["clip"] == "write" and r["frames"] > 100:
            assert r["hand"] > 0.12 * r["tip"], f"the pen writes and the hand stands still: {r}"
    assert any(r["grab"] for r in rows), "nobody picked the pen up"
    assert control > 1.9, f"the check no longer sees a sliding pen: {control}"
    print("PASS", len(rows), "runs; worst slip %.3f mm, worst tip miss %.2f mm, worst grab %.1f mm; control %.2f mm" % (
        max(r["slip"] for r in rows), max(r["miss"] for r in rows), max(r["grab"] for r in rows), control))


if __name__ == "__main__":
    main()
