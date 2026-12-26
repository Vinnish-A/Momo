"""从新档开始旁观，跨过一次催促时限再取名。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


with room() as page:
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if page.locator("#launcher-home").is_visible():
        page.click("#launcher-saves-btn")
        page.click('.lh-slot[data-slot="1"] .lhs-open')
    if page.locator(".gt-btn").is_visible():
        page.click(".gt-btn")
    page.wait_for_function("!WW.ui.launcher.isOpen() && !WW.ui.live.gate.isOpen()")
    page.evaluate("""()=>{
        window.beats=[];
        window.passive=[];
        const push=WW.ui.chat.push;
        WW.ui.chat.push=function(m,opts){
            if(opts?.noLog && ['viewer','her'].includes(m.kind)) passive.push([m.user,m.text]);
            return push.call(this,m,opts);
        };
        for (const key of ['story:node','meta:shot','pomodoro:end','action:start','chat:arrived'])
            WW.bus.on(key,e=>beats.push(e.node||e.id||key));
        window.enterTime=WW.stage.performer.time;
    }""")
    field = page.locator(".ci-field textarea:visible").first
    field.click()
    page.locator(".dlg-nick .nk-x").click()
    page.keyboard.press("PrintScreen")
    page.wait_for_timeout(66000)
    assert not page.locator("#nk-input").is_visible()
    assert page.evaluate("""()=> !WW.story.current && !WW.director.pomo && WW.director.since()===0 &&
        !beats.length && WW.stage.performer.time>enterTime+10"""), page.evaluate("beats")
    assert page.evaluate("""()=>WW.chat.data.chatter.spectator.some(group=>
        group.every(([user,text],i)=>passive[i]?.[0]===user && passive[i][1]===text))"""), page.evaluate("passive")
    print("PASS passive study with ambient conversation")
    field.click()
    page.wait_for_selector("#nk-input")
    before_name = page.evaluate("passive.length")
    page.evaluate("WW.ui.nick.result({ok:true,name:'小青'})")
    page.wait_for_function("WW.story.current?.node==='arrival'")
    print("PASS reopened name and entered arrival")
    assert not page.evaluate("WW.director.pomo")
    for _ in range(3):
        page.keyboard.press("PrintScreen")
        page.wait_for_timeout(2150)
    assert page.evaluate("!WW.meta.shots() && !WW.meta.state().shotStep && !beats.includes('meta:shot')")
    page.wait_for_function("WW.story.current?.node==='poke'",timeout=80000)
    assert not page.evaluate("WW.director.pomo")
    assert page.evaluate("passive.length") == before_name
    assert not errors, errors
    print("PASS named greeting and screenshot immunity")
