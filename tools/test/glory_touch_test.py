"""Use touch only from the meeting to the last hit on a phone."""

from pathlib import Path
from glory_scene_test import fixture, service, launch, sync_playwright, Game
import json
import sys


def check(out):
    with service() as (base, tmp), sync_playwright() as pw:
        b = launch(pw)
        session = "c" * 32
        path = tmp / (session + ".json")
        path.write_text(json.dumps([0, fixture("meeting").save()]))
        page = b.new_page(
            viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
        )
        page.set_default_timeout(80000)
        page.add_init_script("sessionStorage.setItem('glory','" + session + "')")
        errors = []
        page.on("pageerror", lambda e: errors.append(e.name))
        page.goto(base + "/glory/", wait_until="commit")
        page.locator("#veil button:enabled").tap()
        forward = page.locator("[data-code=KeyW]")
        forward.wait_for()
        point = forward.bounding_box()
        session = page.context.new_cdp_session(page)
        session.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touchStart",
                "touchPoints": [{"x": point["x"] + 8, "y": point["y"] + 8}],
            },
        )
        ready = "document.querySelector('.aim')?.textContent==='[ E ]'"
        page.wait_for_function(ready)
        session.send(
            "Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}
        )
        if out:
            page.screenshot(path=str(out / "mobile-meeting.png"))
        e = page.locator("[data-code=KeyE]")
        e.tap()
        page.wait_for_selector(".glory-radar", state="hidden")
        for _ in range(3):
            page.wait_for_function(ready)
            e.tap()
            page.wait_for_function(
                "document.querySelector('.aim')?.textContent!=='[ E ]'"
            )
        page.wait_for_selector("main.last .door-key")
        page.locator("#player").tap()
        page.wait_for_selector("#veil.won")
        g = Game.restore(json.loads(path.read_text())[1])
        assert g.route == "offered" and g.node == "G8"
        assert not errors, errors
        print("OK mobile W2 → gate → G8")
        b.close()


if __name__ == "__main__":
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
