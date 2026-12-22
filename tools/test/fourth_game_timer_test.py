"""A real question-box game outlasts the 3-minute inactivity limit on a private test clock."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def main():
    with room(at="negotiate") as page:
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(60000)
        page.evaluate("window.testGame = WW.games.start('diff', {darkroom:true,freeQuit:true}); void 0")
        page.wait_for_function("WW.story.current.stall_in === null")
        page.set_extra_http_headers({"x-playtest-seconds": "310"})
        page.evaluate("WW.story.refresh()")
        assert page.evaluate("WW.story.current.node === 'negotiate' && WW.games.running === 'diff'")
        page.evaluate("WW.games.stop()")
        page.wait_for_function("!WW.games.running && WW.story.current.stall_in > 170")
        assert page.evaluate("WW.story.current.node === 'negotiate' && WW.ui.qbox.isLocked()")
        page.set_extra_http_headers({"x-playtest-seconds": "450"})
        page.evaluate("WW.story.refresh()")
        assert page.evaluate("WW.story.current.stall_in < 60")
        with page.expect_response("**/replay_control"):
            page.evaluate("WW.bus.emit('vod:seek',{id:'d0001',t:30})")
        page.wait_for_function("WW.story.current.stall_in > 170")
        page.set_extra_http_headers({"x-playtest-seconds": "590"})
        page.evaluate("WW.story.refresh()")
        assert page.evaluate("WW.story.current.node === 'negotiate'")
        with page.expect_response("**/replay_control"):
            page.evaluate("WW.bus.emit('vod:pause',{manual:true})")
        page.wait_for_function("WW.story.current.stall_in > 170")
        page.evaluate("WW.bus.emit('vod:pause',{manual:false})")
        page.set_extra_http_headers({"x-playtest-seconds": "790"})
        page.evaluate("WW.story.refresh()")
        page.wait_for_function("WW.story.current.node === 'clear'")
        assert not errors, errors
        print("PASS long game, manual exit, no free questions and idle timeout after exit")


if __name__ == "__main__":
    main()
