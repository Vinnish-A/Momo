"""剧情服真门分支。用私有时钟选 Ω，正常组按真实的送神时限执行。"""

from urllib.parse import urlsplit
from wraith_retry_test import room
import sys


def probe(kind):
    with room() as page:
        page.set_default_timeout(180000)
        base = page.evaluate("location.origin")

        def pause(route):
            response = route.fetch(timeout=180000)
            anchor = "if(runConfig.sid)arrival=arrive();"
            assert response.text().count(anchor) == 1
            route.fulfill(
                response=response,
                body=response.text().replace(
                    anchor,
                    """state.paused=true;"""
                    + anchor
                    + """window.atNode=async()=>{await arrival;await dragReceipt;return view?.node};
                window.l=tongzilouLab;window.tick=(n,opts={})=>l.step(n,opts,true);""",
                ),
            )

        page.route("**/play/tongzilou.html?*", pause)
        page.goto(base + "/?dev&nowarm=1&at=stairs", wait_until="domcontentloaded")
        page.wait_for_function("!!window.atNode")
        assert page.evaluate("()=>atNode()") == "stairs"
        page.mouse.click(12, 12)
        page.evaluate("""async()=>{await l.whenAssetsReady();l.applyPreset('true_target');l.setWraith({active:false});
           l.setHoldInteract(true);tick(30);l.setHoldInteract(false);tick(21)}""")
        print(kind, "ready", flush=True)
        assert page.evaluate("()=>atNode()") == "stairs"
        if kind == "omega":

            def clock(route):
                route.continue_(
                    headers={**route.request.headers, "x-playtest-seconds": "-1800"}
                )

            page.route("**/api/mogents/verify-door", clock, times=1)
        with page.expect_response(
            lambda r: urlsplit(r.url).path.endswith("/verify-door"), timeout=30000
        ) as enter:
            page.evaluate("l.setHoldInteract(true); tick(62).trueDoorPushProgress")
        assert enter.value.ok
        stage = enter.value.json()["stage"]["node"]
        print("verify", stage, flush=True)
        page.wait_for_function(
            "async()=>await atNode()!=='stairs'", timeout=120000, polling=100
        )
        node = page.evaluate("()=>atNode()")
        print("door →", node, flush=True)
        if kind == "omega":
            assert node in ("light", "Ω")
            page.evaluate("l.advanceOmega(12)")
            page.wait_for_function(
                "async()=>await atNode()==='Ω'", timeout=90000, polling=100
            )
            print("PASS Ω", flush=True)
            return
        assert node == "ritual", node
        assert page.evaluate("""()=>{l.setHoldInteract(false);tick(12);tick(28,{forceFwd:true});
          const s=tick(28);return s.zone==='target_room'&&!s.monster.active&&s.ceremonyActive}""")
        if kind == "timeout":
            page.wait_for_function("async()=>await atNode()==='dead'", timeout=30000)
        for target in (
            []
            if kind == "timeout"
            else ["slip1", "slip2", "dead" if kind == "loose" else "unplug"]
        ):
            assert page.evaluate("l.beginCeremonyDrag()")
            page.evaluate("()=>atNode()")
            if target == "unplug":
                page.wait_for_timeout(3050)
                page.evaluate(
                    "l.feedCeremonyMouseDelta(900,0);tick(98);l.feedCeremonyMouseDelta(900,0);tick(100)"
                )
            else:
                assert (
                    0.03
                    < page.evaluate(
                        "l.feedCeremonyMouseDelta(900,0);tick(32).ceremonyDragProgress"
                    )
                    < 1
                )
                page.evaluate("l.releaseCeremonyDrag();tick(12)")
            node = page.evaluate("()=>atNode()")
            print("pen →", node, flush=True)
            assert node == target
        page.evaluate("tick(245)")
        if kind == "cross":
            page.wait_for_function("async()=>await atNode()==='C'", timeout=10000)
        else:
            page.wait_for_selector("#ending-modal.open")
            assert page.evaluate("()=>atNode()") == "dead"
        print("PASS", kind, flush=True)


if __name__ == "__main__":
    for case in sys.argv[1:] or ["cross", "loose", "timeout", "omega"]:
        probe(case)
