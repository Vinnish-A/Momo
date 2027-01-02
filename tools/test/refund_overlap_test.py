"""真实私聊与公屏点播交错。只调整回复交付时机，验演出回执、积分和下一单。"""
import sys
from pathlib import Path
from time import monotonic

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room

with room(at='knock') as page:
    page.set_default_timeout(30000)
    page.wait_for_function("WW.story.current.node==='knock' && WW.perks.canRedeem()")
    waiting = []
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def deliver(route):
        payload = route.request.post_data_json
        if payload['channel']=='dm:芝士焗饭':
            waiting.append((route, route.fetch()))
        elif payload.get('paid') and waiting:
            first, reply = waiting.pop()
            first.fulfill(response=reply)
            route.continue_()
        else:
            route.continue_()

    page.route('**/api/mogents/v6-step', deliver)
    page.evaluate("""()=>{
        window.notices=[];
        const report=WW.ui.chat.notice;
        WW.ui.chat.notice=function(text,...args){notices.push(text);return report.call(this,text,...args)};
        WW.ui.dm.openThread('芝士焗饭');
        WW.ui.chat.setTab('dm','芝士焗饭');
    }""")
    before = page.evaluate("WW.ui.points.get()")
    field = page.locator('.ci-field textarea:visible').first
    field.fill('别开门')
    field.press('Enter')
    for _ in range(80):
        if waiting: break
        page.wait_for_timeout(25)
    assert waiting
    page.evaluate("WW.ui.chat.setTab('public')")

    def order():
        field.fill('/80')
        field.press('Escape')
        field.press('Enter')

    start = monotonic()
    order()
    page.wait_for_function("WW.story.current.node==='refund_wait'")
    assert page.evaluate("WW.ui.points.get()")==before-80
    page.wait_for_function("WW.story.current.node==='knock' && WW.perks.canRedeem()")
    elapsed = monotonic()-start
    assert 9.6<elapsed<18,elapsed
    assert page.evaluate("WW.ui.points.get()")==before
    assert page.evaluate("notices.filter(t=>t.includes('积分已退回')).length")==1
    assert page.evaluate("""()=>{
        const texts=WW.ui.dm.threads().find(t=>t.name==='芝士焗饭').messages.map(m=>m.text);
        return ['主播不是在椅子上坐着吗','那肯定不是她啊'].every(t=>texts.filter(x=>x===t).length===1);
    }""")
    order()
    page.wait_for_function("WW.story.current.node==='wand_check' && !!WW.wand.active")
    assert page.evaluate("WW.ui.points.get()")==before-80
    assert not page.evaluate("WW.story.current.saved")
    assert not errors,errors
    print('PASS 插话一次、退款一次、第二单正常，未自动救人',round(elapsed,2))
