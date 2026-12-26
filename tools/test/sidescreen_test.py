"""在 Chromium 里检查副屏的真实公屏、提问箱、动作学习与剧情接管。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


with run_live_server() as base, sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/main.js", lambda r: r.fulfill(content_type="text/javascript", body=""))
    page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
    page.evaluate("""async () => {
        await WW.ui.ready;
        WW.ui.launcher.close();
        WW.ui.live.loading(false);
        const s = window.side = WW.sidescreen;
        const ctx = s.canvas().getContext('2d'), draw = ctx.fillText.bind(ctx);
        window.texts = [];
        ctx.fillText = (str, ...args) => { texts.push(str); draw(str, ...args); };
        WW.ui.chat.push({user:'芝士焗饭',text:'主播，能不能再表演一下那个？'},{now:true});
        WW.ui.qbox.setDraft('尚未投递');
        WW.director.st.qbox.history.push({q:'听得清吗',a:'听得清'});
        s.snapshot();
        WW.stage = {monitorScreen() {}, monitorFlash() {}};
        WW.bus.emit('music:track',{title:'音乐曲名'});
    }""")
    page.wait_for_function("texts.includes('听得清') && texts.includes('芝士焗饭') && texts.includes('回复') && texts.includes('发送')")
    assert page.evaluate("side.mode() === 'chat' && !/数学二|尚未投递|音乐曲名/.test(texts.join(''))")
    page.evaluate("""() => {
        WW.director.st.name = '青枣';
        WW.api.v6Step = () => new Promise(() => {});
        texts.length = 0;
        WW.bus.emit('qbox:submit',{text:'刚刚怎么啦'});
    }""")
    page.wait_for_function("texts.includes('刚刚怎么啦') && texts.includes('听得清') && texts.includes('芝士焗饭')")
    page.evaluate("""() => {
        WW.director.st.qbox.writing = {q:'刚刚怎么啦'};
        WW.bus.emit('qbox:typing',{answer:'看你们说话呀',left:1200,typing:1200});
    }""")
    page.wait_for_function("texts.some(s => /^看你们?$/.test(s))")
    page.wait_for_function("texts.includes('看你们说话呀')")
    page.evaluate("""() => {
        WW.bus.emit('action:start',{id:'heart', zh:'比心', source:'command'});
    }""")
    page.wait_for_function("texts.includes('动作示范 · 比心')")
    page.evaluate("""() => {
        side.show('saver',{time:'21:00'});
        WW.bus.emit('action:end',{id:'heart'});
    }""")
    page.wait_for_function("texts.includes('21:00')")
    page.evaluate("side.clear()")
    assert page.evaluate("side.mode() === 'chat'")
    assert not errors, errors
    browser.close()
    print('sidescreen ok')
