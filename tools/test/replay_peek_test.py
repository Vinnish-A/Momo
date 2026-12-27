"""Check the live host's eyes in the free strip beside a playing 868 replay."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def check(phone):
    with room(at="archive", phone=phone) as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(60000)
        page.wait_for_function("WW.story.current?.node === 'archive' && WW.stage?.rig")
        page.evaluate("WW.ui.qbox.open(); WW.bus.emit('qbox:submit', {text:'868 被隐藏了吗'})")
        page.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
        page.evaluate("WW.ui.qbox.close(); WW.ui.vods.open('d0868')")
        page.wait_for_function("WW.stage._teye.on && WW.stage._teye.drawn")
        widths = page.evaluate("""() => {
            const s = WW.stage, {eyes, cv, c} = s._teye;
            const rect = cv.getBoundingClientRect(), panel = document.querySelector('.dlg-vod').getBoundingClientRect();
            return s._pe().g.filter(g => eyes.includes(g.w)).map(({I,O,sock:[x,y]}) => {
                // Compare the visible white, along the tilted lid, to the projected corners.
                const dx = O[0]-I[0], dy = O[1]-I[1], w = Math.hypot(dx,dy), r = Math.ceil(w*.85);
                const [u,v] = [rect.left+x*rect.width/cv.width, rect.top+y*rect.height/cv.height];
                if (u < rect.left || v < rect.top || (u >= panel.left && v >= panel.top)) throw Error('hidden pupil');
                const px = c.getImageData(Math.floor(x)-r, Math.floor(y)-r, 2*r, 2*r).data;
                let lo = 0, hi = 0;
                for (let i=-r; i<r; i++) for (let j=-r; j<r; j++) {
                    const k = ((j+r)*2*r+i+r)*4;
                    if (px[k+3]<200 || px[k+1]<65) continue;
                    const a = (i*dx+j*dy)/w;
                    lo = Math.min(lo,a); hi = Math.max(hi,a);
                }
                return (hi-lo)/w;
            });
        }""")
        assert len(widths) == (2 if phone else 1), widths
        assert all(.45 < w < 1.1 for w in widths), widths
        page.evaluate("WW.ui.vodPlayer.close()")
        page.wait_for_function("!WW.stage._teye.on && !WW.stage._teye.closed")
        assert not errors, errors
        print("PASS", "phone" if phone else "desktop", "replay eye widths", widths)


if __name__ == "__main__":
    check(False)
    check(True)
