"""Simulate long tab absences and normal pauses without consuming a live room."""
from pathlib import Path

from playwright.sync_api import sync_playwright
from gpu import launch


def main():
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.clock.install(time="2026-01-01T00:00:00Z")
        page.clock.pause_at("2026-01-01T00:00:01Z")
        page.set_content("<title>晚自习</title>")
        page.evaluate("""() => {
            window.events = [];
            window.rows = [];
            window.WW = {
              ui:{live:{controls:{state:()=>({paused:false})}}},
              meta: {inited: true, notify:t=>events.push({notice:t})}, watching: {title: () => false},
              director: {st: {name:'阿青', stage:1, said:{}}},
              chat: {regulars:['芝士焗饭','小满','27','夜航'], show: (u,t) => rows.push([u,t])},
              bus: {emit: (key, value) => events.push({key,...value})},
              audio: {ctx: {state:'running'}, sfx() {}, penTap() {}},
            };
            window.hide = hidden => {
                Object.defineProperty(document, 'hidden', {value:hidden, configurable:true});
                document.dispatchEvent(new Event('visibilitychange'));
            };
        }""")
        page.add_script_tag(path=Path(__file__).resolve().parents[2] / "site/js/haunt.js")
        page.evaluate("WW.haunt.init(WW.director)")
        for mode, paused in (("focus", False), ("rest", False), ("rest", True)):
            page.evaluate("""([mode, paused]) => {
                WW.director.pomo = {mode};
                WW.director.hold = paused;
                events.length = 0;
                hide(true);
            }""", [mode, paused])
            page.clock.run_for(720000)
            assert page.title() == "晚自习"
            page.evaluate("hide(false)")
            page.clock.run_for(6000)
            assert page.evaluate("rows") == []
            assert page.evaluate("events.find(e=>e.key==='meta:returned').backlog") == 0
            assert not page.evaluate("events.some(e=>e.key==='meta:awaycue')")
        page.evaluate("WW.director.hold=false; WW.director.st.stage=2; hide(true)")
        page.clock.run_for(29900)
        assert not page.evaluate("events.some(e=>e.key==='meta:awaycue' || e.notice)")
        page.clock.run_for(36100)
        assert page.evaluate("events.some(e=>e.notice==='阿青，回来吧。')")
        page.evaluate("hide(false)")
        page.clock.run_for(6000)
        rows = page.evaluate("rows")
        assert any("@阿青" in line for _, line in rows)
        assert ["寞寞", "人呢"] in rows
        assert rows[-1][1] == "你去哪了"
        assert not errors, errors
        browser.close()
        print("PASS no away messages in act I study, break or pause, act II still calls back")


if __name__ == "__main__":
    main()
