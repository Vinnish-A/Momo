"""主线描线时跳脸一次。第二关跳过，第三关冲线也能补上，随后回空椅。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check(phone):
    with room(at="focus", phone=phone) as page:
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(60000)
        page.click(".wwg-intro .wwg-btn")
        page.wait_for_function("document.querySelector('.wwg-focus')?.__fc?.pts()?.length && !WW.games.fs.settling()")
        page.evaluate("""phone => {
          const cv = document.querySelector('.wwg-fc-cv');
          window.fc = document.querySelector('.wwg-focus').__fc;
          window.hits = [];
          WW.bus.on('audio:sting', ({pre}) => {
            const face = document.querySelector('.wwg-fc-jump img');
            if (face) hits.push([pre, face.complete && face.naturalWidth > 0, face.currentSrc || face.src]);
          });
          window.trace = (from, to) => {
            const r = cv.getBoundingClientRect(), pts = fc.pts();
            for (let i=0; i<pts.length; ++i) {
              if (i % 3 && i !== pts.length-1) continue;
              if (fc.s()[i] < from || fc.s()[i] >= to) continue;
              cv.dispatchEvent(new PointerEvent(i ? 'pointermove' : 'pointerdown', {
                pointerType:phone ? 'touch':'mouse', bubbles:true, buttons:1,
                clientX:r.left+pts[i][0]*r.width/cv.clientWidth,
                clientY:r.top+pts[i][1]*r.height/cv.clientHeight
              }));
            }
          };
        }""", phone)
        page.evaluate("trace(0,1.1)")
        assert page.evaluate("fc.state()") == "done", errors
        page.wait_for_function("fc.lv()===1")
        if phone:
            # 快速走完第二关，第三关在触发后立刻冲线。
            page.evaluate("trace(0,1.1)")
            page.wait_for_function("fc.lv()===2")
            page.evaluate("trace(0,.7)")
            page.wait_for_timeout(1300)
            page.evaluate("trace(.7,1.1)")
        else:
            page.evaluate("trace(0,.33)")
            page.wait_for_timeout(2100)
            page.evaluate("trace(.33,.75)")
            page.wait_for_timeout(2600)
            page.evaluate("trace(.75,.96)")
            page.wait_for_function("hits.length===1",timeout=5000)
            page.evaluate("trace(.96,1.1)")
            page.wait_for_function("fc.lv()===2")
            page.evaluate("trace(0,.7)")
            page.wait_for_timeout(1300)
            page.evaluate("trace(.7,1.1)")
        page.wait_for_function("WW.story.current.node==='empty'")
        hits = page.evaluate("hits")
        log = page.evaluate("fc.log.filter(e=>e[0]==='jump')")
        assert len(log) == 1 and log[0][1] == (2 if phone else 1), log
        assert len(hits) == 1 and hits[0][:2] == [0, True] and hits[0][2].endswith('jump_focus.jpg'), hits
        assert not page.locator(".wwg-fc-jump").count()
        assert page.evaluate("WW.audio.state().cut!=='silence'")
        assert not errors, errors
        print("PASS", "手机" if phone else "桌面", log, "声画同帧，收回空椅")


if __name__ == "__main__":
    check(False)
    check(True)
