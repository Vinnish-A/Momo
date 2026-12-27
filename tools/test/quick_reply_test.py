"""用桌面回车和手机点击验证快捷回复进同一私聊，断网时保留草稿。"""

from player_reach_test import room


def check(phone):
    with room(at="archive", phone=phone) as page:
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited")
        page.evaluate("""() => {
            WW.ui.dm.push('夜航',{text:'少在公屏问这些'});
            WW.ui.dm.push('夜航',{text:'刚才有动静'});
            WW.ui.dm.restoreDialogue([],false);
        }""")
        assert page.evaluate("""WW.ui.dm.threads().find(t=>t.name==='夜航').messages.map(m=>m.text)""") == ["刚才有动静"]
        page.evaluate("WW.director.tooEarly()")
        hint = page.locator("#chat .k-assistant").filter(has_text="还没到休息时间").last
        hint.scroll_into_view_if_needed()
        hint.locator(".m-name").wait_for()
        assert "自习君" in hint.inner_text(), hint.inner_html()
        avatar = hint.locator(".m-av img")
        avatar.wait_for()
        assert "img/mascot/normal.png" in avatar.get_attribute("src")
        page.evaluate("WW.ui.go('/about')")
        page.wait_for_function("WW.ui.route()==='about'")
        page.evaluate("""() => {
            WW.ui.dm.show('夜航','听到了吗',{reply:true});
            Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
        }""")
        card = page.locator('.dm-card[data-from="夜航"]')
        draft = card.locator(".dm-inp")
        draft.fill("没听清")
        draft.press("Enter")
        assert draft.input_value() == "没听清"
        page.evaluate("delete navigator.onLine")
        if phone:
            page.wait_for_timeout(400)
            card.locator(".dm-send").click()
        else:
            draft.press("Enter")
        card.wait_for(state="hidden")
        panel = page.locator('.route-live #chat[data-tab="dm"]')
        panel.wait_for()
        assert panel.locator(".dm-contact.is-on").get_attribute("data-who") == "夜航"
        if phone:
            assert page.evaluate("WW.ui.mobileTabs.get()") == "dm"
        feed = panel.locator(".dm-feed")
        assert feed.inner_text().count("没听清") == 1 and "听到了吗" in feed.inner_text()
        page.evaluate("WW.ui.dm.show('夜航','刚才那声',{reply:true})")
        assert "刚才那声" in feed.inner_text()
        composer = panel.locator(".chat-input textarea")
        composer.fill("哪边传来的")
        composer.press("Enter")
        feed.get_by_text("哪边传来的", exact=True).wait_for()
        assert not errors, errors
        print("phone" if phone else "desktop", "ok")


if __name__ == "__main__":
    for mobile in (False, True):
        check(mobile)
