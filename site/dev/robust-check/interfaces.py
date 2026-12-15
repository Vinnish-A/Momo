"""Real launcher, model and TTS faults, viewport and hit testing."""

from check import launch, nick, open_room, server, snap, state, sync_playwright

with server() as base, sync_playwright() as pw:
    b = launch(pw)
    ctx = b.new_context(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
    )
    p = ctx.new_page()
    p.set_default_timeout(90000)
    ev = p.evaluate
    held = []
    cdp = ctx.new_cdp_session(p)
    cdp.on("Fetch.requestPaused", lambda r: held.append(r["requestId"]))
    patterns = [{"urlPattern": "*/api/mogents/turn"}]
    cdp.send("Fetch.enable", {"patterns": patterns})
    open_room(p, base, True)
    nick(p)
    ev(
        """()=>{const i=WW.ui.chat.inputEl;for(let k=0;k<10;k++){i.value='先写哪一题呀';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))}}"""
    )
    print("burst", state(p))
    assert state(p)["own"] == 1
    print(
        "model timeout",
        ev(
            """async()=>{const t=performance.now();const r=await WW.api.turn('npc','npc',{},1200);return [!!r,performance.now()-t]}"""
        ),
    )
    print(
        "tts offline",
        ev(
            """async()=>{try{return !!(await WW.api.tts('还在吗','','soft'))}catch(e){return e.name}}"""
        ),
    )
    patterns.append({"urlPattern": "*/api/tts"})
    cdp.send("Fetch.enable", {"patterns": patterns})
    print(
        "tts timeout",
        ev(
            """async()=>{const t=performance.now();try{await WW.api.tts('还在吗','','soft')}catch(e){return [e.name,performance.now()-t]}}"""
        ),
    )
    p.wait_for_timeout(6000)
    print("requests", len(held), state(p))
    assert len(held) >= 2
    cdp.send("Fetch.disable")
    cdp.detach()

    def shot(view):
        for w, h in [(390, 844), (320, 640)]:
            p.set_viewport_size(dict(width=w, height=h))
            p.wait_for_timeout(700)
            print(
                view,
                w,
                ev("""()=>{let all=[...document.querySelectorAll('button, textarea, input,[role=button]')].filter(e=>e.getClientRects().length && !e.disabled);
            let usable=all.filter(e=>{let r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
            return [document.documentElement.scrollWidth-innerWidth,usable.length,usable.map(e=>e.id||e.className).slice(-10)]}"""),
            )
            if view in ("public", "dm", "tablemate"):
                print(
                    "input",
                    ev(
                        """()=>{const i=WW.ui.chat.inputEl,r=i.getBoundingClientRect();return [r.bottom,innerHeight,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===i]}"""
                    ),
                )
                assert ev(
                    """()=>{const i=WW.ui.chat.inputEl,r=i.getBoundingClientRect();return r.bottom<=innerHeight && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===i}"""
                )
            assert ev("document.documentElement.scrollWidth<=innerWidth")
            snap(p, view + str(w))

    ev("WW.ui.mobileTabs.set('public')")
    shot("public")
    ev("WW.ui.mobileTabs.set('dm');WW.ui.dm.openThread('27')")
    shot("dm")
    ev("WW.ui.mobileTabs.set('public');WW.ui.qbox.open()")
    shot("qbox")
    ev("WW.ui.qbox.close();WW.ui.vods.open('d1030')")
    shot("vod")
    ev(
        "WW.ui.vodPlayer.close();void WW.games.start('focus',{storyFocus:true,freeQuit:true})"
    )
    p.wait_for_timeout(1800)
    shot("focus")
    ev("WW.games.stop()")
    p.wait_for_timeout(900)
    for w, h in [(390, 844), (320, 640)]:
        p.set_viewport_size(dict(width=w, height=h))
        ev(
            """()=>{window.finished=false;WW.climax.present({s:{node:'stay1',gray:'你还在吗',tablemate_evasion_count:0},valid:()=>true}).then(()=>window.finished=true)}"""
        )
        p.wait_for_function("WW.ui.live.caption.isOn()")
        p.wait_for_timeout(400)
        snap(p, "tablemate" + str(w))
        p.wait_for_function("window.finished")
        print("caption done", w)
    p.goto(
        base + "/dev/tongzilou.html?slot=1",
        wait_until="domcontentloaded",
        timeout=90000,
    )
    p.wait_for_timeout(3000)
    shot("stairs")
    b.close()
