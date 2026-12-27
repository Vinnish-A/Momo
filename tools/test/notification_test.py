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

with room(at="archive") as page:
    page.set_default_timeout(42000)
    page.wait_for_function("WW.meta.inited && WW.story.current?.node==='archive'")
    page.evaluate("""() => {
        window.notices=[];
        window.Notification=class {
            static permission='granted';
            constructor(title,opts){ notices.push([title,opts.body]); }
        };
        WW.ui.bell.set(true);
        window.away = on => {
            Object.defineProperty(document,'hidden',{configurable:true,value:on});
            document.dispatchEvent(new Event('visibilitychange'));
        };
    }""")
    assert not page.evaluate("WW.meta.notify('前台')")
    page.evaluate("away(true)")
    assert page.evaluate("WW.ui.live.isPaused()")
    assert not page.evaluate("""async()=>{
        WW.director.st.stage=1;
        const early=await WW.meta.notify('第一幕');
        WW.director.st.stage=2;
        Notification.permission='denied';
        const denied=await WW.meta.notify('关了');
        Notification.permission='granted';
        return early || denied || notices.length;
    }""")
    page.wait_for_timeout(26000)
    assert page.evaluate("!notices.length && WW.director.st.controlCounts.away===0")
    page.wait_for_function("notices.length===1")
    assert page.evaluate("notices[0][1]===WW.director.st.name+'，回来吧。' && WW.meta.state().notified===1")
    assert page.evaluate("WW.director.st.controlCounts.away===1")
    page.evaluate("away(false);away(true)")
    assert page.evaluate("WW.director.st.controlCounts.away===1")
    assert not page.evaluate("WW.meta.notify('第二条')")
    assert page.evaluate("notices.length===1")
    print("PASS 切后台暂停剧情仍收到叫名通知，前台、第一幕、拒绝和再次切走都不发")
