"""Rapid slot actions with an interrupted first attempt."""

from check import launch, nick, server, snap, state, sync_playwright, wait_story, watch

with server() as base, sync_playwright() as pw:
    b = launch(pw)
    p = b.new_page(viewport=dict(width=980, height=700), device_scale_factor=0.7)
    watch(p)
    calls = []
    p.on("request", lambda r: calls.append(r.method) if "/save/" in r.url else None)
    p.goto(base + "/?nowarm=1", wait_until="domcontentloaded", timeout=90000)
    p.wait_for_function(
        "!!window.WW?.stage && !!WW.ui?.live?.gate?.isOpen()", timeout=120000
    )
    ev = p.evaluate
    ev("WW.stage._manual(true);localStorage.setItem('momo:probe','第一页')")
    p.click("#launcher-saves-btn")
    burst = """()=>{let buttons=[...document.querySelectorAll('.lh-slot .lhs-btn')]; for(let i=0;i<10;i++)buttons[0].click();buttons[1].click();buttons[2].click()}"""
    p.route("**/save/1", lambda r: r.abort(), times=1)
    ev(burst)
    p.wait_for_function("!document.querySelector('.lh-slot .lhs-btn').disabled")
    print(
        "interrupted",
        len(calls),
        ev(
            "[WW.ui.launcher.isOpen(),localStorage.getItem('momo:probe')==='第一页',WW.ui.launcher.slots().every(x=>x.empty)]"
        ),
    )
    ev(burst)
    p.wait_for_function("!WW.ui.launcher.isOpen()")
    if ev("WW.ui.live.gate.isOpen()"):
        ev("document.querySelector('.gt-btn').click()")
    wait_story(p)
    nick(p)
    print("retry", len(calls), ev("WW.ui.launcher.slots().map(x=>!x.empty)"), state(p))
    assert len(calls) == 2
    ev("()=>{for(let i=0;i<10;i++)WW.ui.qbox.open()}")
    print("modal", state(p))
    snap(p, "buttons")
    assert len(state(p)["modals"]) == 1
    sid = ev("WW.api.getSid()")
    ev(
        """()=>{WW.ui.qbox.close();WW.ui.chat.push({text:'还在吗',kind:'self',self:true,user:'青枣'});WW.ui.dm.push('27',{text:'还在吗'})}"""
    )
    p.reload(wait_until="domcontentloaded", timeout=90000)
    p.wait_for_function(
        "!!window.WW?.stage && !!WW.ui?.live?.gate?.isOpen()", timeout=120000
    )
    ev("WW.stage._manual(true)")
    p.click("#launcher-enter-btn")
    if ev("WW.ui.live.gate.isOpen()"):
        ev("document.querySelector('.gt-btn').click()")
    wait_story(p)
    assert ev("WW.api.getSid()") == sid
    assert ev(
        "WW.ui.chat.savedLog().some(x=>x.text==='还在吗') && WW.ui.dm.threads().some(t=>t.messages.some(x=>x.text==='还在吗'))"
    )
    print("reload", state(p))
    b.close()
