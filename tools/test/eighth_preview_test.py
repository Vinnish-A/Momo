"""Exercise the standalone screenshot take, including the cut out of the player."""

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server


def check(browser, base, width, height):
    phone = width < height
    page = browser.new_page(
        viewport={"width": width, "height": height}, is_mobile=phone, has_touch=phone
    )
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(base + "/dev/eighth.html")
    start = page.get_by_role("button", name="截第八张")
    start.click(timeout=7000)
    page.evaluate("""() => {
        const v = document.querySelector('video');
        window.hits = [];
        new MutationObserver(() => {
            if (!v.dataset.hit) return;
            const r = v.getBoundingClientRect();
            hits.push([v.dataset.hit, v.currentTime, r.left, r.top, r.width, r.height]);
        }).observe(v, {attributeFilter: ['data-hit']});
    }""")
    video = page.locator("video")
    page.wait_for_function("document.querySelector('video').currentTime > 7")
    assert video.bounding_box()["width"] <= width
    assert video.bounding_box()["height"] < height
    assert video.evaluate("v => !v.muted && v.volume > 0 && !v.dataset.hit")
    page.locator("#outside").wait_for(timeout=6000)
    hits = page.evaluate("hits")
    assert [hit[0] for hit in hits] == ["1", "2", "3"], hits
    for hit, frame in zip(hits, (275, 286, 301)):
        assert abs(hit[1] - frame / 30) < 0.12, hits
        assert hit[2:] == [0, 0, width, height], hits
    page.get_by_role("button", name="重新进入").click()
    start.wait_for()
    assert video.evaluate("v => v.paused && v.currentTime === 0 && !v.dataset.hit")
    page.keyboard.press("Space")
    page.wait_for_function(
        "document.querySelector('video').currentTime > 0.2", timeout=3000
    )
    assert not errors, errors
    page.close()
    print(f"PASS {width}x{height} 直播框、三次整页冲击、黑屏和重播")


if __name__ == "__main__":
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        check(browser, base, 1280, 800)
        check(browser, base, 390, 844)
        browser.close()
