"""死亡页新开一局、标题页新开一局和读档，跨页面验证起名和上一局的记录。"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room, enter_new_slot


def gate(page):
    page.wait_for_function(
        "!!window.WW?.stage && WW.ui.live.gate.isOpen()", timeout=120000
    )


def check_fresh(page, slot):
    page.wait_for_function("WW.stage.lighting === 'afternoon'")
    assert page.evaluate(
        """slot => {
        const {st} = WW.director;
        const record = WW.ui.launcher.slots()[slot-1];
        return WW.ui.launcher.activeSlot() === slot && record.sid === WW.api.getSid() &&
            WW.runState.get().seed === Number(record.runSeed) &&
            !WW.story.current && !st.name && !st.penNamed && st.visits === 1 &&
            !st.msgs.length && !st.qbox.history.length && !st.qbox.closed &&
            !st.follow && !st.ended && !st.s5 && st.stage === 1 && WW.sky.dark === 0 &&
            !WW.ui.chat.savedLog().some(m => m.text === '旧档公屏') &&
            !WW.ui.vods.unlockedList().length && !WW.ui.live.sound('rain') &&
            !JSON.stringify(WW.store.get('ui.dmThreads')).includes('旧档私聊') &&
            !document.body.innerText.includes('旧档公屏');
    }""",
        slot,
    )
    page.locator(".ci-field textarea:visible").first.click()
    page.wait_for_selector("#nk-input")


with room() as page:
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(45000)
    enter_new_slot(page)
    page.locator(".ci-field textarea:visible").first.click()
    page.wait_for_selector("#nk-input")
    page.evaluate("WW.ui.nick.result({ok:true,name:'青枣'})")
    page.wait_for_function("WW.story.current?.node==='arrival'")
    assert page.evaluate("""async () => {
        const st = WW.director.st;
        st.stage = 4;
        st.dark = 1;
        st.qbox = {history:[{q:'旧档提问',a:'旧档回答'}],closed:true};
        st.msgs.push({text:'旧档公屏',at:Date.now()});
        WW.ui.chat.push({user:st.name,text:'旧档公屏',kind:'self',self:true});
        WW.store.set('ui.dmThreads',{threads:{'27':{msgs:[{text:'旧档私聊',self:true}]}}});
        WW.ui.vods.setUnlocked(['d0868']);
        return !!await WW.ui.launcher.saveSlot(0,{silent:true});
    }""")
    page.evaluate("""() => {
        WW.ui.live.sound('rain',false);
        WW.director.st.qbox.history.push({q:'存档之后才问'});
        history.replaceState(null,'','?nowarm=1&ending=dead');
        WW.ui.endings.showDeadEnd();
    }""")
    with page.expect_navigation(wait_until="domcontentloaded"):
        page.locator(".de-slot-btn").nth(1).click()
    gate(page)
    page.click(".gt-btn")
    check_fresh(page, 2)
    assert page.evaluate("""() => {
        const [a,b]=WW.ui.launcher.slots();
        return a.sid!==b.sid && a.playerName==='青枣' && b.playerName==='';
    }""")
    print("PASS 死亡页新局从夕阳起名开始，无旧提问、回放和聊天")
    page.evaluate("WW.ui.nick.result({ok:true,name:'小青'})")
    page.wait_for_function("WW.story.current?.node==='arrival'")
    page.evaluate("WW.ui.launcher.open('saves')")
    with page.expect_navigation(wait_until="domcontentloaded"):
        page.click('.lh-slot[data-slot="1"] .lhs-open')
    gate(page)
    assert page.evaluate("""() => {
        const st=WW.director.st;
        return st.name==='青枣' && st.stage===4 && WW.sky.dark===1 &&
            st.qbox.history.length===1 && st.qbox.history[0].q==='旧档提问' &&
            WW.ui.chat.savedLog().some(m=>m.text==='旧档公屏') &&
            WW.ui.vods.isUnlocked('d0868') && !WW.ui.live.sound('rain');
    }""")
    print("PASS 读档恢复保存时的记录，未带入另一个名字或存档之后的提问")
    page.evaluate("WW.ui.launcher.open('home')")
    enter_new_slot(page, 3)
    check_fresh(page, 3)
    assert not errors, errors
    print("PASS 标题页还没启动剧情时也能独立开新档")


with room(at="dead") as page:
    page.set_default_timeout(45000)
    with page.expect_navigation(wait_until="domcontentloaded"):
        page.locator(".de-slot-btn").first.click()
    gate(page)
    assert page.evaluate("""() => !WW.story.at && !WW.story.current &&
        !WW.director.st.name && WW.sky.dark === 0 &&
        WW.ui.launcher.slots()[0].sid === WW.api.getSid() &&
        !WW.ui.endings.isDeadEnd()""")
    print("PASS 从死亡断点开新档不会再次跳到结局")
