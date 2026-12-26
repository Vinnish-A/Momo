"""第 1031 天。还笔后第一轮没删字，以及直接被接管，都只应出现一次问候。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room
from actions import pen


def check(start):
    with room(at=start) as page:
        page.set_default_timeout(30000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if start == "pen":
            page.locator("#cross-pen").wait_for(state="visible")
            pen(page, "手")
            page.wait_for_function("WW.story.current?.node==='diary'", timeout=60000)
            page.wait_for_function("WW.story.current?.node==='erase1'", timeout=140000)
            draft = page.evaluate("WW.story.current.draft")
        else:
            page.wait_for_function("WW.story.current?.node==='welcome_back'")
            draft = "新来的？一起自习吧"
        page.wait_for_function("WW.story.current?.node==='A'")
        page.wait_for_function("""() => WW.ui.chat.recent(10).some(m =>
            m.user === '游客_3819' && m.text.includes('挂着看会儿书'))""")
        messages = page.evaluate("""() => WW.ui.chat.recent(30)
            .filter(m => m.self || m.user === '游客_3819')
            .map(m => [m.self ? '玩家' : m.user, m.text])""")
        assert [speaker for speaker, _ in messages] == ["游客_3819", "玩家", "游客_3819"], messages
        assert messages[1][1] == draft, (draft, messages)
        assert not errors, errors
        print("PASS", start, messages, flush=True)


if __name__ == "__main__":
    check("pen")
    check("welcome_back")
