"""跨幕时，提问箱游戏、标题页和小林的公屏台词不能同时出现。"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def snap(page, name):
    if out := os.environ.get("MOMO_ACCEPTANCE_SHOTS"):
        Path(out).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(out) / ("pardon-" + name + ".png"))


def check(mode):
    with room(at="anonymous", phone=mode == "mobile") as page:
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(120000)
        page.evaluate("""()=>{
            window.heard=[];
            WW.bus.on('chat:arrived', ({user,text})=>{
                if(user==='小林') heard.push([text,WW.games.running,WW.ui.chat.tab(),WW.ui.launcher.isOpen()]);
            });
            WW.ui.dm.openThread('27');
            // 在导演接到假原谅之前开始真实的提问箱游戏。
            WW.bus.on('story:node',({node})=>{
                if(node==='pardon') WW.director.playGame('muto','darkroom');
            });
        }""")
        page.wait_for_selector(".wwg-muto .wwg-intro button")
        print(
            "muto opened",
            page.evaluate("[WW.story.current.node,WW.games.running,WW.ui.chat.tab()]"),
        )
        page.locator(".wwg-muto .wwg-intro button").click()
        page.wait_for_timeout(4200)
        snap(page, "waiting-" + mode)
        assert page.evaluate(
            "WW.story.current.node==='pardon' && WW.games.running==='muto' && !heard.length"
        )
        page.evaluate("WW.games.stop()")
        page.wait_for_function("!WW.games.running && !WW.director.gameOn")
        if mode == "draft":
            page.locator(".ci-field textarea:visible").first.fill("你刚才说")
            page.evaluate("WW.ui.chat.inputEl.blur()")
        elif mode == "mobile":
            page.evaluate("WW.ui.mobileTabs.set('vods')")
        page.evaluate("WW.ui.launcher.open()")
        page.wait_for_timeout(6000)
        assert page.evaluate("WW.ui.launcher.isOpen() && !heard.length")
        page.evaluate("WW.ui.launcher.close()")
        page.wait_for_function("heard.length>=2", timeout=30000)
        page.wait_for_timeout(800)
        snap(page, "after-" + mode)
        lines = page.evaluate("heard")
        print("observed", lines)
        tab = "dm" if mode == "draft" else "public"
        assert lines == [
            ["早没事了，别老惦记", None, tab, False],
            ["早点睡吧", None, tab, False],
        ], lines
        if mode == "draft":
            assert page.evaluate("WW.ui.chat.inputValue()") == "你刚才说"
            assert "27" in page.evaluate("WW.ui.chat.inputEl.placeholder")
            for line, *_ in lines:
                assert page.locator(".ov-dm .dm", has_text="小林：" + line).is_visible()
        else:
            if mode == "mobile":
                assert page.evaluate("WW.ui.mobileTabs.get()") == "chat"
            for line, *_ in lines:
                row = page.locator("#chat .chat-list .msg", has_text=line).last
                assert row.is_visible() and "小林" in row.inner_text()
                assert row.evaluate("""el=>{
                    const r=el.getBoundingClientRect(),list=el.closest('.chat-list').getBoundingClientRect();
                    return r.top>=list.top-1 && r.bottom<=list.bottom+1 && r.bottom<=innerHeight;
                }""")
        assert not errors, errors
        print("PASS", mode, "two lines exactly once")


if __name__ == "__main__":
    for mode in ("desktop", "draft", "mobile"):
        check(mode)
