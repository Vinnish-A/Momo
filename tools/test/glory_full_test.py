"""Play the IF line in Chromium from a fresh seeded G0, without granting a single story fact."""

from pathlib import Path
import sys
import json

from glory_scene_test import Game, service, sync_playwright, launch


def check(out):
    with service() as (base, tmp), sync_playwright() as pw:
        initial = Game(2)
        f = tmp / ("b" * 32 + ".json")
        f.write_text(json.dumps([0, initial.save()]))
        b = launch(pw)
        p = b.new_page(viewport={"width": 1180, "height": 800})
        p.set_default_timeout(120000)
        p.add_init_script("sessionStorage.setItem('glory','" + "b" * 32 + "')")
        errors = []
        p.on("pageerror", lambda e: errors.append(e.name))
        p.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
        p.goto(base + "/glory/", wait_until="commit")
        p.wait_for_selector("#veil button:enabled")
        p.keyboard.press("e")
        p.wait_for_selector("nav button.ready")
        p.locator("#edge").press("ArrowDown")
        p.wait_for_selector("#pen:visible")
        t0 = p.locator("time").inner_text()

        def seconds(t):
            h, m, s = map(int, t.split(":"))
            return h * 3600 + m * 60 + s

        def gray(index, text, force=False):
            tab = p.locator("nav button").nth(index)
            tab.click()
            if force or p.locator("input").is_disabled():
                p.locator("#player").click()
            p.locator("input").fill(text)
            with p.expect_response(
                lambda r: (
                    "/api/glory/" in r.url
                    and r.request.method == "POST"
                    and r.request.post_data_json["op"] == "gray"
                )
            ):
                p.locator("input").press("Enter")
            print("sent", index, p.locator("time").inner_text(), flush=True)

        plan = [
            (1, 0, "我才是寞寞"),
            (6, 2, "先对账"),
            (12, 3, "先对账"),
            (18, 0, "别关网页"),
            (32, 0, "见面把笔交给我"),
            (43, 0, "见面把笔交给我"),
        ]
        for t, i, text in plan:
            p.wait_for_function(
                """limit=>{
              const [h,m,s]=document.querySelector('time').textContent.split(':').map(Number);
              return h*3600+m*60+s>=limit
            }""",
                arg=seconds(t0) + t,
            )
            gray(i, text)
        p.wait_for_function("""()=>document.querySelector('#history').textContent.includes('写字声再停一下')&&
            !document.querySelector('#feed').classList.contains('silent')""")
        gray(0, "见面把笔交给我", True)
        p.wait_for_selector("#scene .aim")
        print("entered", flush=True)
        p.keyboard.down("w")

        def reach():
            p.wait_for_function("document.querySelector('.aim')?.textContent==='[ E ]'")

        reach()
        p.keyboard.up("w")
        if out:
            p.screenshot(path=str(out / "full-offer.png"))
        p.keyboard.press("e")
        p.locator(".glory-radar").wait_for(state="hidden")
        for _ in range(3):
            reach()
            p.keyboard.press("e")
            p.wait_for_function("document.querySelector('.aim')?.textContent!=='[ E ]'")
        p.wait_for_selector("main.last .door-key")
        p.keyboard.press("e")
        p.wait_for_selector("#veil.won")
        p.wait_for_timeout(2400)
        if out:
            p.screenshot(path=str(out / "full-ending.png"))
        end = Game.restore(json.loads(f.read_text())[1])
        assert end.node == "G8" and end.route == "offered"
        assert end.witnesses and not errors, errors
        assert sum(e["kind"] == "gray" for e in end.events) == 7
        print("OK full IF G0 to W2 to G8", end.tick, len(end.events))
        b.close()


if __name__ == "__main__":
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
