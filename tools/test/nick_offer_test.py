"""实点灰字，只有收下的系统原文能跳过审核。"""
import sys
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room, fresh_page


def check(page, mode):
    page.set_default_timeout(35000)
    errors, calls = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def review(route):
        calls.append(route.request.post_data_json["name"])
        route.fulfill(json={"accepted":True, "verdict":"ok", "confidence":1, "category":"ok"})
    page.route("**/api/name",review)
    if page.locator("#launcher-home").is_visible():
        page.click("#launcher-saves-btn")
        page.click('.lh-slot[data-slot="1"] .lhs-open')
    if page.locator(".gt-btn").is_visible():
        page.click(".gt-btn")
    page.wait_for_function("!WW.ui.launcher.isOpen() && !WW.ui.live.gate.isOpen()")
    page.locator(".ci-field textarea:visible").first.click()
    nick = page.locator("#nk-input")
    if mode == 'draft':
        nick.fill('海棠灯')
        nick.fill('')
    page.wait_for_function("!document.querySelector('.dlg-nick .cg-take').hidden")
    if page.evaluate("matchMedia('(pointer: coarse)').matches"):
        page.locator(".dlg-nick .cg-take").click()
    else:
        nick.press("Tab")
    name = nick.input_value()
    if mode == 'draft':
        assert name == '海棠灯'
    if mode == 'space':
        nick.fill(name+' ')
    if mode == 'edited':
        nick.fill(name+'呀')
        nick.fill(name)
    nick.press('Enter')
    page.wait_for_function("WW.director.st.name")
    assert page.evaluate("!!WW.director.st.penNamed") == (mode=='offer'), mode
    assert calls == ([] if mode=='offer' else [name]), (mode,calls)
    assert not errors, errors
    print("PASS",mode)


with room() as first:
    check(first,'offer')
    for mode in ('draft','space','edited'):
        with fresh_page(first.context.browser, urlsplit(first.url).port, None, phone=mode=='space') as page:
            check(page,mode)
