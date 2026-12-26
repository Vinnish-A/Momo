"""Browser recovery from a failed model turn and an acknowledgement lost after commit."""

import sys
from pathlib import Path

from glory_web_test import service, sync_playwright, launch


def check(out):
    with service() as (base, _), sync_playwright() as pw:
        browser = launch(pw)
        p = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
        p.set_default_timeout(90000)
        errors = []
        p.on("pageerror", lambda e: errors.append(e.name))
        failed = []
        lost = []

        def inject(route):
            request = route.request
            if request.method == "POST":
                move = request.post_data_json
                if move["op"] == "tick" and len(failed) < 2:
                    failed.append(move["revision"])
                    route.fulfill(status=503, body="{}")
                    return
                if move["op"] == "gray" and not lost:
                    lost.append(move["revision"])
                    ack = route.fetch()
                    assert ack.status == 200
                    route.abort()
                    return
            route.continue_()

        # Reuse a tab after the temporary state directory changed.
        p.add_init_script("sessionStorage.setItem('glory','0'.repeat(32))")
        p.route("**/api/glory/*", inject)
        p.goto(base + "/glory/", wait_until="commit")
        p.wait_for_selector("#veil button:enabled")
        assert p.evaluate(
            "sessionStorage.glory.length===32 && sessionStorage.glory!=='0'.repeat(32)"
        )
        p.locator("#veil button").tap()
        p.wait_for_selector(".retry")
        assert failed == [1, 1]
        assert p.locator("time").text_content() == "00:00:00"
        p.locator(".retry").tap()
        p.wait_for_selector("nav button.ready")
        p.locator("#player").tap()
        p.wait_for_selector("#feed.silent")
        p.locator("input").fill("你还在吗")
        p.locator("input").press("Enter")
        p.wait_for_selector("[data-kind=gray]")
        p.wait_for_function("document.querySelector('time').textContent>'00:00:05'")
        assert len(lost) == 1
        assert p.locator("[data-kind=gray]").count() == 1
        assert p.evaluate("document.body.scrollWidth<=innerWidth")
        if out:
            p.screenshot(path=str(out / "mobile.png"))
        assert not errors, errors
        print("OK mobile: same revision retried, exactly one gray, ticks restored")
        browser.close()


if __name__ == "__main__":
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
