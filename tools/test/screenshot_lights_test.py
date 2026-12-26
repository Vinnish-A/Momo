"""第七张的抬眼不能快进房间，减少闪烁时第八张贴玻璃，灯只灭一次，黑屏后才恢复。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


with room(at="archive") as page:
    page.set_default_timeout(40000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.wait_for_function("""WW.story.current?.node === 'archive' &&
        WW.stage && WW.meta.inited && !WW.director.hold""")
    page.evaluate("""() => {
        const s = WW.stage, st = WW.director.st;
        WW.ui.live.safeMode(true);
        st.shots = st.said['meta:shotStep'] = 6;
        const out = document.querySelector('#stage-host img[data-out]');
        window.trace = {steps:[], hits:[], dark:[], warnings:0};
        // 截图恰好遇上灯光过渡。抬眼和静音在同一帧，时间差应该为零。
        const gaze = s.gaze;
        s.gaze = (target, opts) => {
            if (target === 'camera' && opts?.snap) {
                s.lights('normal');
                s.lights('dim', 700);
            }
            return gaze(target, opts);
        };
        WW.bus.on('meta:shot', e => { if (e.step) trace.steps.push(e.step); });
        WW.bus.on('meta:shotstep', e => trace.steps.push(e.step));
        WW.bus.on('fx:hush', e => {
            if (e.on && trace.steps.at(-1) === 7) trace.warning = [s.lightsMode, s.performer.gazeOv?.cam];
        });
        WW.bus.on('chat:arrived', e => { if (e.text === '……') trace.warnings++; });
        WW.bus.on('meta:rage', e => {
            if (e.phase === 'hit') {
                // 其他演出延迟恢复灯光，不能在捶屏中间点亮台灯。
                if (e.i === 0) s.lights('normal');
                if (e.i === 1) s.lights('dim');
                trace.hits.push([s.lightsMode, s._L.lamp.intensity, +out.style.opacity]);
            }
            if (e.phase === 'black') trace.black = [!!document.querySelector('#outside'),s.lightsMode];
        });
        const sample = () => {
            if (trace.black) return;
            if (s.lightsMode === 'monitor') trace.started = true;
            if (trace.started) trace.dark.push(+(s._L.lamp.intensity === 0 && out.style.opacity === '1'));
            requestAnimationFrame(sample);
        };
        sample();
    }""")
    page.keyboard.press("PrintScreen")
    page.wait_for_function("trace.warning")
    assert page.evaluate("trace.warning") == ["normal", True]
    page.wait_for_function("trace.warnings && WW.stage.lightsMode === 'dim'")
    page.keyboard.press("PrintScreen")
    page.wait_for_function("trace.black")
    result = page.evaluate("trace")
    assert result["steps"] == [7, 8], result
    assert result["dark"] and all(result["dark"]), result
    assert len(result["hits"]) >= 4 and all(hit == ["monitor", 0, 1] for hit in result["hits"]), result
    assert result["black"] == [True, "dim"], result
    assert not errors, errors
    print("PASS 截图警告、捶屏和灯光交接", len(result["hits"]), "次捶击")
