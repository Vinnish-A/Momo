"""网页搜索、提问箱、读回同一个第二幕存档。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

with room(at="compare") as page:
    page.set_default_timeout(60000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    opening = ["别在公屏回", "你那边看到她喝水了吗", "我这边她端着杯子，半天没放下", "我不是疯了吧"]
    reply = "我这边她一直在写字，没喝水"

    def read_27():
        rows = page.evaluate("WW.ui.dm.threads().find(t => t.name === '27').messages")
        assert not any({"img", "src", "thumb", "fallbackImg", "resolvedImg", "caption"} & m.keys()
                       or m.get("kind") == "photo" for m in rows), rows
        assert not page.locator('#chat .dmm-img, #chat .dmm-bubble img').count()
        texts = [m["text"] for m in rows]
        assert page.locator('#chat .dmm-text').all_text_contents() == texts
        return texts

    page.wait_for_function("WW.story.current?.node==='screenshot' && WW.ui.chat.tab()==='dm'")
    assert read_27() == opening
    field = page.locator('#chat .chat-input textarea')
    field.fill(reply)
    field.press('Enter')
    page.wait_for_function("WW.story.current?.node==='believed'")
    page.wait_for_function("WW.story.current?.node==='archive'")
    history = read_27()
    assert history[:5] == opening + [reply] and any(history[5:]), history
    assert page.evaluate("WW.ui.launcher.saveSlot(0,{silent:true}).then(Boolean)")
    with page.expect_navigation(wait_until="domcontentloaded"):
        page.evaluate("void WW.ui.launcher.loadSlot(0)")
    page.wait_for_function("window.WW?.ui?.live?.gate.isOpen() && !!WW.stage")
    page.click('.gt-btn')
    page.wait_for_function("WW.story.current?.node==='archive'")
    page.evaluate("WW.ui.chat.setTab('dm','27')")
    assert read_27() == history
    assert not errors, errors
    print("PASS 27 按顺序发四句纯文字，回复后进入 believed 再到 archive，读档后私聊原样保留")

with room(at="archive") as page:
    page.set_default_timeout(60000)
    page.wait_for_function("WW.story.current?.node==='archive'")
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    def search(day):
        page.evaluate("WW.ui.go('/vods')")
        field=page.locator('.va-search-in:visible').first
        field.fill(day)
        field.press("Enter")
        return page.locator('#vod-grid-page')

    for day in ('0','412','655','第868天'):
        assert search(day).inner_text().strip()=='找不到'
    page.evaluate("WW.ui.go('/');WW.ui.qbox.open()")
    page.evaluate("WW.bus.emit('qbox:submit',{text:'868 被隐藏了吗'})")
    page.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
    page.evaluate("WW.ui.qbox.close()")
    card=search('868').locator('.vod-card[data-id="d0868"]')
    card.click()
    page.wait_for_function("WW.ui.vodPlayer.isOpen()")
    # 跳转重建回放弹幕。和普通公屏一样，头像、昵称可以点，正文不能打开私聊。
    page.wait_for_function("WW.vod.cur?.id==='d0868' && !WW.ui.vodPlayer.state().buffering")
    page.evaluate("""() => {
        const t=WW.vod.cur.ev.find(e=>e.line?.user==='小林').t;
        WW.ui.vodPlayer.seek(t+1,true);
    }""")
    row = page.locator('.vod-chat .msg:has(.m-name[data-user="小林"])').first
    row.wait_for()
    assert not page.locator('.vod-chat h3 button, .vod-chat .m-body button, .vod-cmts .who button').count()
    assert '本场常驻' not in page.locator('.vod-chat').inner_text()
    assert not row.locator('.m-name').get_attribute('title')
    cards = page.locator('.dm-card[data-from="小林"]')
    row.locator('.m-text').click()
    assert not cards.count()
    row.locator('.m-av img').click()
    assert cards.count() == 1
    cards.locator('.dm-inp').fill('你在吗')
    # 桌面上的私聊卡会盖到昵称，直接向昵称派发第二次点击。
    row.locator('.m-name').dispatch_event('click')
    assert cards.count() == 1 and cards.locator('.dm-inp').input_value() == '你在吗'
    assert page.evaluate("WW.ui.dm.threads().find(t=>t.name==='小林').messages.length") == 1
    print("PASS 回放头像和昵称共用一张卡，不重复写入私聊，没有额外提示")
    page.evaluate("WW.ui.vodPlayer.close(); WW.ui.go('/')")
    cards.wait_for(state='detached')
    print("PASS 缺失场次只显示找不到，问到 868 后可从列表打开")
    assert page.evaluate("WW.ui.launcher.saveSlot(0,{silent:true}).then(Boolean)")
    with page.expect_navigation(wait_until="domcontentloaded"):
        page.evaluate("void WW.ui.launcher.loadSlot(0)")
    page.wait_for_function("window.WW?.ui?.live?.gate.isOpen() && !!WW.stage")
    page.click('.gt-btn')
    page.wait_for_function("WW.story.current?.node==='archive'")
    assert page.evaluate("WW.director.st.stage===2 && WW.ui.vods.isUnlocked('d0868')")
    assert not errors,errors
    print("PASS 读第二幕档继续查回放，无需再发在吗")

    # 沿用读回的 868，不给这个玩家预先解锁试播。
    page.evaluate("WW.ui.qbox.open()")
    for question in ("第655天的回放在哪？", "第412天呢？", "第一天开播以前有试播吗？"):
        if page.evaluate("WW.ui.qbox.isLocked()"):
            page.evaluate("""async () => {
                const receipt = await WW.api.reopenQbox('win','test-trial');
                if (!receipt.ok) throw Error('小游戏回执未生效');
                WW.story.update(receipt);
            }""")
            page.wait_for_function("!WW.ui.qbox.isLocked()")
        assert not page.evaluate("WW.ui.vods.isUnlocked('d0001')")
        field = page.locator('.dlg-qbox textarea')
        field.fill(question)
        field.press('Control+Enter')
        page.wait_for_function("q => WW.qbox.history().some(x => x.q === q) && !WW.ui.qbox.pending()", arg=question)
    assert page.evaluate("""WW.qbox.history().at(-1).a.includes('试播') &&
        WW.ui.vods.isUnlocked('d0001') && !WW.story.current.public_replays.includes('d0001')""")
    page.evaluate("WW.ui.qbox.close()")
    page.locator('#vod-grid [data-id="d0001"]').click()
    page.wait_for_function("WW.ui.vodPlayer.isOpen()")
    page.evaluate("WW.ui.vodPlayer.close()")
    assert search('0').inner_text().strip() == '找不到'
    assert not errors, errors
    print('PASS 追问第一天之前有没有试播可打开私人回放，公开归档始终搜不到')
