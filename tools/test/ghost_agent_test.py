"""灰字从当前窗口接话。收下和发送分开，改过的字按玩家自己的话算。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

with room(at="archive") as page:
    page.set_default_timeout(65000)
    page.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited")
    errors, sent, requests = [], [], []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def suggest(route):
        data = route.request.post_data_json
        requests.append((data["channel"], data["recent"]))
        line = {"dm:27":"算了，可能真是我卡了", "qbox":"你也没看清吗", "public":"咱们歇会儿吧"}
        route.fulfill(json={"ok":True,"candidates":[line[data["channel"]]]})

    def send(route):
        data = route.request.post_data_json
        sent.append((data['channel'],data['text'],data.get('ghost_adopted')))
        route.fulfill(json={"ok":True,"reply":[]})

    page.route("**/api/mogents/ghost-pen", suggest)
    page.route("**/api/mogents/v6-step", send)
    page.evaluate("""() => {
        WW.ui.dm.openThread('27');
        WW.ui.dm.show('27','我这边她还没坐下呢',{reply:true});
    }""")
    field = page.locator(".ci-box textarea:visible").first
    for edited in (False, True):
        page.wait_for_function("WW.ui.chat.ghostState().current==='算了，可能真是我卡了'")
        assert requests[-1][0]=='dm:27'
        assert any(row['text']=='我这边她还没坐下呢' for row in requests[-1][1])
        field.press("Tab")
        assert field.input_value()=='算了，可能真是我卡了' and len(sent)==int(edited)
        if edited:
            field.fill('我再看看')
        with page.expect_request("**/api/mogents/v6-step"):
            field.press("Enter")
        page.wait_for_timeout(300)
        assert sent[-1]==('dm:27','我再看看' if edited else '算了，可能真是我卡了',not edited),sent
    page.evaluate("WW.ui.qbox.open()")
    page.wait_for_function("WW.ui.chat.boxGhost()==='你也没看清吗'")
    assert all('坐下' not in r['text'] for r in requests[-1][1])
    area=page.locator('.dlg-qbox textarea')
    area.press('Tab')
    assert area.input_value()=='你也没看清吗' and len(sent)==2
    page.evaluate("WW.ui.qbox.close(); WW.ui.chat.setTab('public')")
    assert not page.evaluate("WW.ui.chat.boxGhost()")
    assert not errors,errors
    print("PASS 灰字只用当前窗口，Tab 不发送，原样采用和手动改写分开")
