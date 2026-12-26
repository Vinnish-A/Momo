"""Run the IF desk in Chromium. Advance only the isolated test page's clock."""

from pathlib import Path
import sys

from playwright.sync_api import sync_playwright
from glory_prototype_test import service
from gpu import launch


def run(browser, base, out, mobile):
    size = (390, 844) if mobile else (1440, 815)
    page = browser.new_page(
        viewport=dict(zip(("width", "height"), size)), has_touch=mobile
    )
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)

    def instrument(route):
        source = route.fetch()
        body = source.text().replace(
            "sim.advance(elapsed);", "window.world=sim;window.repaint=draw;"
        )
        route.fulfill(response=source, body=body)

    page.route("**/desk/desk.js", instrument)
    page.goto(base + "desk/", wait_until="domcontentloaded")
    page.wait_for_function("window.world")
    room = page.frame_locator("iframe")
    public = room.locator('#chat[data-tab="public"] .chat-list')
    questions = room.locator("#questions")
    field = room.locator("#ink")
    feed = room.locator("#feed")

    def enter(actor):
        page.locator(f'.viewer[data-id="{actor}"] .identity').click()

    def leave():
        room.locator("#exit").click()

    def peek(actor):
        room.locator(f'[data-peer="{actor}"]').click()

    def tab(view):
        room.locator(f'[data-view="{view}"]').click()

    def place(text):
        field.fill(text)
        room.locator("#place").click()

    def advance(dt):
        page.evaluate("(dt)=>{world.advance(dt);repaint()}", dt)

    def at(ms):
        assert page.evaluate("!world.inside")
        diff = ms - page.evaluate("world.clock.now")
        assert diff >= 0
        advance(diff)

    def shot(name):
        if out:
            page.wait_for_timeout(250)
            page.screenshot(
                path=out / (("phone-" if mobile else "desktop-") + name + ".png")
            )

    assert page.locator(".viewer:visible").count() == 4
    assert page.locator("iframe").count() == 1
    assert questions.locator(".qa").count() == 2
    assert room.locator("#player-slot").bounding_box()["width"] > 200
    at(7500)
    shot("overview")
    room.locator('.m-name[data-user="27"]').last.click()
    assert room.locator("#personal").is_visible()
    advance(2500)
    assert page.evaluate("world.clock.rate") == 0.15
    assert "寞寞" in feed.inner_text() and "芝士" in feed.inner_text()
    room.locator("#interfere").click()
    assert page.evaluate("world.who('27').echoUntil>world.clock.now")
    enter("xiaoman")
    assert not page.evaluate("world.who('xiaoman').echoUntil")
    field.fill("小满看这里")
    field.dispatch_event("compositionstart")
    field.press("Enter")
    assert field.input_value() == "小满看这里"
    field.dispatch_event("compositionend")
    field.press("Enter")
    assert "小满看这里" in room.locator("#receipt").inner_text()
    enter("27")
    assert "小满看这里" not in feed.inner_text()
    peek("cheese")
    assert "手边" in feed.inner_text()
    field.fill("没写完")
    peek("night")
    assert field.input_value() == ""
    peek("cheese")
    assert field.input_value() == "没写完"
    place("先放第一条")
    place("换句话")
    tab("public")
    place("只在公屏")
    assert page.evaluate("world.who('27').placed.size") == 2
    room.locator("#remove").click()
    peek("cheese")
    assert "换句话" in room.locator("#pending").inner_text()
    assert page.evaluate("world.who('27').page") == "public"
    shot("placed")
    leave()
    at(11500)
    pending = questions.locator(".pending")
    original = pending.locator(".reply-line")
    amendment = pending.locator("input")
    assert "早就写不出水了" in original.inner_text()
    assert "灰字" not in pending.inner_text()
    shot("draft")
    pending.locator(".intercept").click()
    assert not page.evaluate("world.inside")
    assert amendment.input_value() == original.inner_text()
    amendment.fill("你问它干嘛？")
    amendment.dispatch_event("compositionstart")
    amendment.press("Enter")
    assert amendment.is_visible()
    amendment.dispatch_event("compositionend")
    advance(1200)
    assert page.evaluate("world.clock.rate") == 0.15
    shot("intercept")
    amendment.press("Enter")
    assert original.inner_text() == "你问它干嘛？"
    assert not page.evaluate("world.box.slot.editing")
    at(22200)
    published = questions.locator("[data-question=pen-owner]")
    assert published.locator(".a span").inner_text() == "你问它干嘛？"
    assert published.locator("button").count() == 0
    assert "早就写不出水了" not in questions.inner_text()
    assert "你问它干嘛" not in public.inner_text()
    assert not page.evaluate(
        "world.viewers.some(p=>p.log.some(e=>e.kind==='gray'&&e.text==='你问它干嘛？'))"
    )
    assert page.evaluate("world.who('27').placed.size") == 0
    page.locator("#notes").click()
    assert "已看见" in page.locator(".log").inner_text()
    assert page.evaluate("world.who('27').receipt.text") == "换句话"
    assert "换句话" not in public.inner_text()
    enter("cheese")
    assert "换句话" not in feed.inner_text()
    leave()
    at(30500)
    pending.locator(".intercept").click()
    amendment.fill("你猜")
    pending.locator(".replace").click()
    advance(1000)
    assert original.inner_text() == "否"
    at(33000)
    enter("27")
    tab("history")
    assert "换句话" in feed.inner_text()
    feed.locator("img").last.click()
    page.locator("dialog[open] button").click()
    leave()
    at(49000)
    advance(600)
    assert page.locator(".viewer:visible").count() == 5
    assert questions.locator("[data-question=pen-yours] .a span").inner_text() == "否"
    enter("27")
    peek("cheese")
    field.fill("不要串进提问箱")
    pending.locator(".intercept").click()
    assert "27" in room.locator("#account").inner_text()
    amendment.fill("只有你能看到")
    amendment.press("Escape")
    assert field.input_value() == "不要串进提问箱"
    assert page.evaluate("world.inside.id") == "27"
    peek("newcomer")
    place("闭嘴" if mobile else "别发给他")
    shot("waiting")
    leave()
    at(75500)
    assert "只有你能看到" not in questions.inner_text()
    assert questions.locator("[data-question=seen-new] .a span").inner_text() == "是"
    page.keyboard.press("5")
    assert "新人" in room.locator("#account").inner_text()
    assert feed.locator(".dmm-img").count() == int(mobile)
    assert "别发给他" not in feed.inner_text()
    if not mobile:
        assert "算了，你先别问了" in feed.inner_text()
    shot("outcome")
    leave()
    at(116000)
    enter("newcomer")
    if mobile:
        assert room.locator("#replay").is_visible()
        tab("history")
        assert "你把这张存一下" in feed.inner_text()
        advance(3500)
        tab("archive")
        room.locator("#replay input").evaluate(
            "el=>{el.value=350;el.dispatchEvent(new Event('input'))}"
        )
        assert "05:50" in room.locator("#replay time").inner_text()
        assert page.evaluate("world.who('newcomer').pos") < 12
        room.locator("#follow").click()
        assert "00:10" in room.locator("#replay time").inner_text()
        page.keyboard.down("2")
        page.wait_for_timeout(370)
        page.keyboard.up("2")
        assert room.locator("#replay").is_visible()
        shot("replay")
    else:
        assert not room.locator("#replay").is_visible()
    leave()
    at(300000)
    assert public.is_visible() and questions.is_visible()
    assert not errors, errors
    print("OK forwarded & replay" if mobile else "OK withheld", flush=True)
    page.close()


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with service() as base, sync_playwright() as pw:
        browser = launch(pw)
        for mobile in (False, True):
            run(browser, base, out, mobile)
        browser.close()
