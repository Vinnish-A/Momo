"""Advance via real story receipts between browser probes, without editing save data."""

import httpx

from check import (
    launch,
    nick,
    open_room,
    server,
    snap,
    state,
    sync_playwright,
    time,
    wait_story,
)
from clock_fixture import shifted_clock

with shifted_clock() as offset:
    with (
        server() as base,
        sync_playwright() as pw,
        httpx.Client(
            base_url=base + "/api/mogents/", timeout=60, trust_env=False
        ) as api,
    ):
        b = launch(pw)
        ctx = b.new_context(
            viewport=dict(width=760, height=620), device_scale_factor=0.45
        )
        p = ctx.new_page()
        p.probe = True
        open_room(p, base, True)
        nick(p)
        sid = p.evaluate("WW.api.getSid()")
        route = "story/" + sid

        def post(url, **kw):
            r = api.post(url, json={"sid": sid, **kw})
            if not r.is_success:
                raise RuntimeError(r.status_code, stage()["node"], url.split("/")[-1])
            return r.json()

        def stage():
            return api.get(route).json()

        def settle(node):
            for i in range(35):
                s = stage()
                print(
                    "at",
                    s["act"],
                    s["node"],
                    s.get("remaining"),
                    s.get("active"),
                    s.get("choices"),
                )
                if s["node"] == node:
                    return
                if not s["active"]:
                    raise RuntimeError(node)
                name = s["active"][1]
                if name == "rooster":
                    offset.write_text("200")
                post(
                    route + "/settle",
                    ticket=s["ticket"],
                    name=name,
                    **({"game_result": "quit"} if s["node"] == "focus" else {}),
                )
            raise RuntimeError(node)

        def say(text, channel="public", **kw):
            return post("v6-step", text=text, channel=channel, **kw)

        def choose(k):
            post(route + "/choose/" + k, ticket=stage()["ticket"])

        def probe(n):
            global p
            if n != 1:
                p = ctx.new_page()
                p.probe = True
                open_room(p, base)
            marker = "翻页" + str(n)
            p.evaluate(
                """m=>{WW.ui.chat.push({text:m,user:'青枣',self:true,kind:'self'});WW.ui.dm.push('27',{text:m});}""",
                marker,
            )
            print("start", n, state(p))
            for how in ("refresh", "reopen"):
                if how == "refresh":
                    p.reload(wait_until="domcontentloaded", timeout=90000)
                    p.wait_for_function(
                        "!!window.WW?.stage && !!WW.ui?.live?.gate?.isOpen()",
                        timeout=120000,
                    )
                    p.evaluate("WW.stage._manual(true)")
                    p.click("#launcher-enter-btn")
                    if p.evaluate("WW.ui.live.gate.isOpen()"):
                        p.evaluate("document.querySelector('.gt-btn').click()")
                    wait_story(p)
                else:
                    p.close()
                    p = ctx.new_page()
                    p.probe = True
                    open_room(p, base)
                p.wait_for_timeout(500)
                print(
                    n,
                    how,
                    state(p),
                    p.evaluate(
                        """m=>[WW.ui.chat.savedLog().some(x=>x.text===m),WW.ui.dm.threads().some(t=>t.messages.some(x=>x.text===m)),WW.ui.live.caption.isOn()]""",
                        marker,
                    ),
                    sid == p.evaluate("WW.api.getSid()"),
                )
                snap(p, f"act{n}-{how}")
            p.close()
            time.sleep(1)
            if stage().get("away"):
                post(route + "/return")

        probe(1)
        if stage()["node"] == "welcome":
            say("我在准备期末考试")
        settle("request")
        say("摇花手", paid=True)
        settle("pen_wait")
        choose("return_pen")
        settle("screenshot")
        say("我这边她一直在写字，没喝水", "dm:27")
        settle("archive")
        probe(2)
        for q in [
            "小林是哪天走的？",
            "阿柚的回放在哪？",
            "橘子汽水是哪天走的？",
            "还有没有被藏起来的回放？",
        ]:
            say(q, "qbox")
        choose("pause")
        settle("shadow_reply")
        say("椅子后面有个人影", "dm:27")
        settle("knock")
        probe(3)
        say("别开门", "dm:芝士焗饭")
        say("sip", "perk", paid=True)
        settle("hiding")
        advance(stage()["remaining"])
        settle("empty")
        choose("close_popup")
        settle("replays")
        probe(4)
        post("qbox/reopen", result="win", game_id="dark")
        choose("done")
        settle("question")
        choose("done")
        for q in ["那支旧笔原来是谁的？", "我拿到笔能进去吗？"]:
            say(q, "qbox")
        choose("done")
        settle("camera")
        choose("deny")
        settle("stay1")
        probe(5)
        b.close()
