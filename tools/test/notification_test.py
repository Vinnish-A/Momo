"""标题页、播放器和导航铃铛共用开关，只在玩家点击后请求权限。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

with room() as page:
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""(() => {
        window.requests=0;
        window.Notification=class {
            static permission='default';
            static async requestPermission(){
                requests++;
                return this.permission='granted';
            }
        };
    })()""")
    page.reload(wait_until="domcontentloaded")
    tip = page.locator(".lh-notify")
    tip.wait_for()
    assert "建议开启直播间通知" in tip.inner_text(), tip.inner_text()
    assert page.evaluate("requests===0")
    bell = page.locator("#bell")
    assert bell.text_content().strip() == "通知"
    tip.locator("button").click()
    assert "直播间通知已开启" in tip.inner_text()
    assert bell.get_attribute("aria-pressed") == "true"
    page.locator("#launcher-enter-btn").click()
    bell.click()
    assert page.evaluate("requests===1 && !WW.meta.sysNotify()")
    bell.click()
    assert page.evaluate("requests===1 && WW.meta.sysNotify()")
    assert bell.inner_text().strip() == "通知"
    page.evaluate("WW.ui.launcher.open()")
    assert "直播间通知已开启" in tip.inner_text()
    assert not errors, errors
    print("PASS notification opt-in, shared state and toggle")
