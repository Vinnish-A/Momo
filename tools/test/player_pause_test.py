"""主动暂停跨过两次铃声。只改隔离服务时钟，点击真实播放器按钮。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check(start, mode, after):
    with room(at=start) as page:
        page.set_default_timeout(30000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.wait_for_function("WW.story.current?.player_paused === false && WW.director.pomo")
        page.evaluate("""() => {
            window.bells = [];
            const play = WW.audio.sfx;
            WW.audio.sfx = (name, o) => {
                if (name === 'bell') bells.push(WW.director.pomo.mode);
                return play(name, o);
            };
        }""")
        field = page.locator("#player .ov-pomo")
        button = page.locator("#player .ctl .cb").first
        page.wait_for_function("document.querySelector('#player').getBoundingClientRect().height > 300")
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_timeout(400)
        page.locator("#player").hover()
        page.wait_for_timeout(250)
        with page.expect_response("**/pause") as req:
            button.click()
        paused = req.value.json()
        assert paused["player_paused"] and paused["pomodoro"]["mode"] == mode
        before = field.inner_text()
        page.set_extra_http_headers({"x-playtest-seconds": "400"})
        page.evaluate("WW.story.refresh()")
        page.wait_for_timeout(1700)
        assert field.inner_text() == before
        assert page.evaluate("WW.story.current.pomodoro") == paused["pomodoro"]
        assert page.evaluate("WW.director.pomo.mode") == mode and page.evaluate("bells") == []
        assert page.evaluate("WW.story.current.node") == start
        with page.expect_response("**/resume") as req:
            page.locator("#player .big-play").click()
        resumed = req.value.json()
        assert not resumed["player_paused"]
        assert abs(paused["pomodoro"]["left"] - resumed["pomodoro"]["left"]) < .25
        page.wait_for_function("!WW.story.current.player_paused")
        assert page.evaluate("WW.director.pomo.mode") == mode and page.evaluate("bells") == []
        page.set_extra_http_headers({"x-playtest-seconds": str(402 + int(paused["pomodoro"]["left"]))})
        page.evaluate("WW.story.refresh()")
        assert page.evaluate("WW.director.pomo.mode") == after, page.evaluate("WW.story.current.pomodoro")
        assert page.evaluate("bells") == [after]
        if start == "heart_plea":
            # 旧服务没返回 player_paused：按钮仍然工作，不向旧服务发未知操作。
            calls = []
            page.on("request", lambda req: calls.append(req.url.split("/")[-1])
                    if req.url.endswith(("/pause", "/resume")) else None)
            page.evaluate("""() => {
                delete WW.story.current.player_paused;
                WW.ui.live.paused(true);
                WW.ui.live.paused(false);
            }""")
            page.wait_for_timeout(400)
            assert not calls, calls
        assert not errors, errors
        print("PASS", start, mode, "暂停 400 秒", after, flush=True)


if __name__ == "__main__":
    check("heart_plea", "focus", "break")
    check("request", "break", "focus")
