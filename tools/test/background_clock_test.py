"""切屏、手动暂停叠加和首轮点播。用隔离服务的时钟模拟后台时间。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


with room(at="request") as page:
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(45000)
    page.wait_for_function("WW.action.window('act1_hype')?.id")
    page.evaluate("""()=>{
        window.tab = hidden => {
            Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
            document.dispatchEvent(new Event('visibilitychange'));
        };
        window.trace=[];
        for (const k of ['action:start','action:end','story:node','pomodoro:end'])
          WW.bus.on(k,x=>trace.push([k,x.id||x.node||x.mode,x.done]));
        WW.bus.on('chat:arrived',x=>{if(x.text==='主播名场面+2') trace.push(['comment']);});
        if (WW.ui.points.get() !== 200) throw Error("点播开放时应有 200 积分");
    }""")
    clock = page.locator("#player .ov-pomo")
    with page.expect_response("**/pause") as request:
        page.evaluate("tab(true)")
    held = request.value.json()
    shown = clock.inner_text()
    page.set_extra_http_headers({"x-playtest-seconds":"400"})
    page.evaluate("WW.story.refresh()")
    page.wait_for_timeout(1400)
    assert clock.inner_text() == shown
    assert page.evaluate("WW.story.current.remaining") == held["remaining"]
    assert page.evaluate("WW.story.current.pomodoro") == held["pomodoro"]
    with page.expect_response("**/resume") as request:
        page.evaluate("tab(false)")
    back = request.value.json()
    assert back["node"] == "request" and back["pomodoro"]["mode"] == "break"
    assert abs(back["remaining"]-held["remaining"]) < .3
    page.wait_for_function("!WW.story.current.player_paused")
    with page.expect_response("**/pause") as request:
        page.evaluate("WW.ui.live.paused(true)")
    manual = request.value.json()
    page.evaluate("tab(true)")
    page.set_extra_http_headers({"x-playtest-seconds":"800"})
    page.evaluate("tab(false)")
    page.evaluate("WW.story.refresh()")
    assert page.evaluate("WW.ui.live.isPaused() && WW.story.current.player_paused")
    assert page.evaluate("WW.story.current.pomodoro") == manual["pomodoro"]
    with page.expect_response("**/resume") as request:
        page.evaluate("WW.ui.live.paused(false)")
    page.wait_for_function("!WW.story.current.player_paused")
    print("PASS 切屏和手动暂停各跨过 400 秒，休息和点播倒计时均未变",flush=True)
    # 第一幕来回切屏，点播窗口仍在，不能有凝视插演或切屏记录。
    assert page.evaluate("!WW.story.current.active && Object.values(WW.director.st.controlCounts).every(n=>n===0) && !WW.director.st.aways?.length")
    page.wait_for_function("WW.action.window('act1_hype')?.id && WW.perks.canRedeem()")
    assert page.evaluate("WW.story.current.remaining") > 23
    assert page.evaluate("""() => {
        const invitation = WW.story.current.lines[0];
        return WW.ui.chat.savedLog().filter(m => m.user===invitation.speaker && m.text===invitation.text).length===1;
    }""")
    field=page.locator(".ci-field textarea:visible").first
    field.fill("/200 摇花手")
    field.press("Enter")
    page.wait_for_function("WW.story.current.node==='paid_action' && WW.action.current()?.id==='m04_flower_hands'")
    assert page.evaluate("WW.story.current.paid_move.code") == "M04"
    with page.expect_response("**/pause"):
        page.evaluate("tab(true)")
    page.set_extra_http_headers({"x-playtest-seconds":"1200"})
    page.wait_for_timeout(1200)
    with page.expect_response("**/resume"):
        page.evaluate("tab(false)")
    page.wait_for_function("WW.story.current.node==='drop_pen' && WW.action.current()?.id==='act1_return_knock'")
    trace = page.evaluate("trace")
    sequence = [e[:2] for e in trace if e[0] != "story:node"]
    assert sequence == [
        ["action:start","m04_flower_hands"],["action:end","m04_flower_hands"],
        ["comment"],["action:start","act1_return_knock"],
    ],trace
    assert [e[2] for e in trace if e[0]=='action:end'] == [True]
    assert page.evaluate("WW.ui.points.get()") == 0
    assert page.evaluate("WW.director.pomo.mode") == "break"
    assert not errors, errors
    print("PASS 摇花手中途切屏，动作完成后小满发文字，再碰桌，只扣一次积分",flush=True)


with room(at="request") as page:
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(55000)
    page.wait_for_function("WW.action.window('act1_hype')?.id")
    assert page.evaluate("""async()=>{
        if (WW.ui.points.get() !== 200) throw Error("点播开放时应有 200 积分");
        return (await WW.command.run('/200 摇花手')).ok;
    }""")
    page.wait_for_function("WW.story.current.node==='paid_action'")
    saved = page.evaluate("""async()=>{
        const state=await WW.api.checkpoint('save',2);
        return [state.paid_move.code,state.pomodoro.mode,state.pomodoro.left];
    }""")
    assert saved[:2] == ["M04", "break"]
    page.set_extra_http_headers({"x-playtest-seconds":"620"})
    restored = page.evaluate("""async()=>{
        const state=await WW.api.checkpoint('restore',2);
        sessionStorage.setItem('resume-story','1');
        return [state.paid_move.code,state.pomodoro.mode,state.pomodoro.left,state.player_paused];
    }""")
    assert restored[3] and abs(saved[2]-restored[2]) < .25
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.WW?.story?.current?.node==='paid_action'",timeout=90000)
    assert page.evaluate("WW.director.pomo.mode") == "break"
    page.wait_for_function("WW.story.current.node==='drop_pen'")
    assert page.evaluate("WW.action.log().filter(e=>e.code==='M04').map(e=>e.done)") == [True]
    assert page.evaluate("WW.chat.recent.filter(r=>r.text==='主播名场面+2').length") == 1
    assert not errors, errors
    print("PASS 动作中途存档，620 秒后读回仍是休息，重载后完整演一次再碰桌")
