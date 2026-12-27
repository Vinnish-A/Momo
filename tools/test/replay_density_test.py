"""Scrub to the actual density peak, see the silent flash, then pause and rewind."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def check(phone):
    with room(at="archive", phone=phone) as page:
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(45000)
        page.wait_for_function("WW.story.current?.node==='archive' && WW.stage?.rig")
        page.evaluate("WW.ui.qbox.open(); WW.bus.emit('qbox:submit', {text:'868 被隐藏了吗'})")
        page.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
        page.evaluate("""() => {
            WW.ui.qbox.close();
            WW.ui.vods.open('d0868');
            window.seeks = [];
            WW.bus.on('vod:seek', e => seeks.push(e.t));
            window.flashes = [];
            window.cues = [];
            for (const key of ['sting','sfx']) {
                const f = WW.audio[key];
                WW.audio[key] = function(...args) {
                    if (Math.abs(WW.ui.vodPlayer.state()?.t - 6830) < .6) cues.push(key);
                    return f.apply(this,args);
                };
            }
            WW.bus.on('vod:cross', () => {
                const v=document.querySelector('.vod-video'), eye=v.querySelector('.archive-slit');
                flashes.push([WW.ui.vodPlayer.state().t,eye?.offsetHeight/v.offsetHeight]);
            });
        }""")
        page.wait_for_function("WW.ui.vodPlayer.state()?.t>0 && WW.vod.stage")
        assert not page.locator('.vod-card[data-id="d0868"]').get_by_text("高能").count()
        assert page.evaluate("""() => {
          const v=WW.vod.cur;
          return v.vod.durSec===13660 && !v.ev.some(e=>e.t>6830 && e.line?.user==='小林');
        }""")
        slider = page.locator('.vod-ctl .scrub')
        r = slider.bounding_box()
        x, y = r['x'] + r['width']/2, r['y'] + 14
        toggle = page.locator('.vod-ctl > button').first
        toggle.click()
        assert page.evaluate("WW.story.current.node==='archive' && !WW.ui.vodPlayer.state().playing")
        if phone:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.move(x, y)
            assert page.locator('.scrub-tip').inner_text().strip() == '1:53:40'
            page.mouse.click(x, y - 19)
            assert page.evaluate('seeks.at(-1)') == 6820
            page.mouse.move(r['x'] + r['width'] * .65, y)
            page.mouse.down()
            page.mouse.move(x+2, y, steps=8)
            page.mouse.up()
        assert page.evaluate("seeks.at(-1)") == 6820
        assert page.evaluate("WW.ui.vodPlayer.state().t") == 6820
        assert not page.locator('.archive-slit').count()
        toggle.click()
        page.wait_for_function("flashes.length===1")
        assert page.evaluate("flashes[0][0]>=6830 && flashes[0][0]<6831 && flashes[0][1]>.23"), page.evaluate('flashes')
        page.wait_for_timeout(800)
        assert page.evaluate("!cues.length") and not page.locator('.archive-slit').count()
        toggle.click()
        page.wait_for_selector('.archive-slit')
        page.wait_for_function("['shadow','shadow_reply'].includes(WW.story.current.node)")
        assert not errors, errors
        print("PASS", "mobile" if phone else "desktop", page.evaluate("[seeks,flashes,cues]"))


if __name__ == "__main__":
    check(False)
    check(True)
