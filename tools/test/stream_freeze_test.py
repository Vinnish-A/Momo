"""直播卡帧。雨、热气、副屏和光停在同一帧，第一幕只有眼睛继续跟鼠标。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check(page, eyes=False):
    page.mouse.move(60, 210)
    page.wait_for_timeout(250)
    page.evaluate("""() => {
        const s = WW.stage, gl = s.renderer.domElement;
        const rain = s.host.querySelector('img[data-out]').parentElement.querySelector('canvas');
        const fx = gl.nextElementSibling;
        window.frame = () => ({
            rain: rain.toDataURL(), effects: fx.toDataURL(), monitor: uploads,
            eye: s.rig.nb('leftEye').quaternion.y, time: s.performer.time,
            lamp: s._L.lamp.intensity, held: s.buffering
        });
        window.before = frame();
        WW.bus.emit('ui:resize');
    }""")
    page.mouse.move(730, 210)
    page.wait_for_timeout(500)
    result = page.evaluate("""() => {
        const after = frame();
        return {held:before.held && after.held, diff: Object.keys(after)
            .filter(k => k !== 'eye' && after[k] !== before[k]), turn: Math.abs(before.eye-after.eye)};
    }""")
    assert result["held"] and not result["diff"], result
    assert (result["turn"] > .05 if eyes else result["turn"] == 0), result
    page.wait_for_function("!WW.stage.buffering")
    page.wait_for_function("""() => {
        const after = frame();
        return before.rain !== after.rain && before.monitor < after.monitor && before.time < after.time;
    }""")


with room(at="delivery") as page:
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.evaluate("""() => {
        const s = WW.stage, screen = s.monitorScreen;
        window.uploads = 0;
        s.monitorScreen = (...args) => { uploads++; return screen.apply(s, args); };
        window.seat = [];
        WW.bus.on('chat:arrived', e => {
            if (e.user === '芝士焗饭' && ['卡了？','她还在座位上吗'].includes(e.text))
                seat.push([e.text, s.buffering, frame().rain === before.rain, frame().effects === before.effects]);
        });
    }""")
    page.wait_for_function("WW.stage.buffering && WW.stage.performer.bodyFrozen", timeout=135000)
    assert page.evaluate("WW.stage.steamOn")
    check(page, eyes=True)
    print("自然剧情", page.evaluate("seat"), flush=True)
    assert page.evaluate("seat") == [["卡了？", True, True, True], ["她还在座位上吗", True, True, True]]
    page.wait_for_timeout(1800)
    page.evaluate("()=>{ WW.lag.cover(new Promise(r => setTimeout(r,9000))); }")
    page.wait_for_selector(".ww-lag")
    check(page)
    page.wait_for_function("!document.querySelector('.ww-lag')")
    page.evaluate("()=>{ WW.director.fakeBuffer(); }")
    page.wait_for_function("WW.stage.buffering")
    check(page)
    assert not errors, errors
    print("PASS 第一幕卡帧、模型卡顿和假缓冲")
