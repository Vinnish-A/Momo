"""Accelerate waiting, keeping the real page's timer, ticket and server transitions."""

from check import launch, nick, server, snap, state, sync_playwright, wait_story, watch
from clock_fixture import shifted_clock

with shifted_clock() as offset, server() as base, sync_playwright() as pw:
    b = launch(pw)
    p = b.new_page(viewport=dict(width=1100, height=740), device_scale_factor=0.6)
    watch(p)

    def advance(seconds):
        offset.write_text(str(int(offset.read_text()) + int(seconds) + 2))

    p.expose_function("advanceClock", advance)
    p.goto(base + "/?nowarm=1&vr=0", wait_until="domcontentloaded", timeout=90000)
    p.wait_for_function(
        "!!window.WW?.stage && !!WW.ui?.live?.gate?.isOpen()", timeout=120000
    )
    p.evaluate("""()=>{
        WW.stage._manual(true);
        const api=WW.api, story=api.story;
        window.trace=[];
        api.story=async(path,body)=>{
            const s=await story(path,body);
            if (!s.lines) return s;
            trace.push([s.node,s.remaining,path?.split('/')[1]]);
            if(s.remaining!=null){
                await advanceClock(s.remaining);
                s.remaining=s.node==='welcome'?10:2;
            }
            if (s.node==='rooster')await advanceClock(200);
            return s;
        };
        // Simulate completion only for interstitial performances and the focus quit.
        for(const owner of [WW.director, WW.climax]){
            const present=owner.present;
            owner.present=async ctx=>{
                if(ctx.s.active){if(ctx.s.node==='focus')ctx.gameResult='quit';return;}
                return present.call(owner,ctx);
            }
        }
    }""")
    p.click("#launcher-saves-btn")
    p.click('.lh-slot[data-slot="1"] .lhs-btn.btn-primary')
    p.wait_for_function("!WW.ui.launcher.isOpen()")
    if p.evaluate("WW.ui.live.gate.isOpen()"):
        p.evaluate("document.querySelector('.gt-btn').click()")
    wait_story(p)
    nick(p)
    for i in range(120):
        p.wait_for_timeout(1500)
        events = p.evaluate("trace.splice(0)")
        if events:
            print(events)
        s = state(p)
        if s["node"] == "archive":
            print("manual", s)
            snap(p, "archive-wait")
            p.get_by_text("先不查了", exact=True).first.evaluate("b=>b.click()")
        if s["node"] == "A" or "重新连接" in s["choices"]:
            print("end", s)
            snap(p, "idle-last")
            break
    else:
        print("stalled", state(p))
    b.close()
