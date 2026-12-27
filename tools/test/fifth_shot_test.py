"""第五次截图，揭开空椅后夜航和 27 各说一句。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def main():
    with room(at="archive") as page:
        page.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited && WW.audio.started")
        page.evaluate("""() => {
            const st = WW.director.st;
            st.shots = st.said['meta:shotStep'] = 4;
            window.startShot = WW.chat.recent.at(-1)?.at || 0;
        }""")
        page.keyboard.press("PrintScreen")
        page.wait_for_selector(".ww-hidecard")
        page.wait_for_function("!WW.meta.herHidden && !WW.stage.herHidden", timeout=35000)
        lines = page.evaluate("""WW.chat.recent.filter(r=>r.at>startShot &&
            ['谁在截屏，不要再截了','快删掉','她不让拍了'].includes(r.text)).map(r=>[r.user,r.text])""")
        assert lines == [["夜航", "谁在截屏，不要再截了"], ["27", "快删掉"]], lines
        print("PASS fifth screenshot, two messages in order, host back")


if __name__ == "__main__":
    main()
