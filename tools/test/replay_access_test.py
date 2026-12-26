"""网页搜索、提问箱、读回同一个第二幕存档。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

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
    page.evaluate("WW.ui.vodPlayer.close(); WW.ui.go('/')")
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
