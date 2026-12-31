"""第一次休息，从芝士玩逗猫棒到掉笔、刷手机。使用隔离的直播间和模拟对话。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check(catch):
    with room(at="heart_plea", phone=catch) as page:
        page.set_default_timeout(90000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        assert page.evaluate("""()=>{
            WW.ui.points.add(80);
            if (WW.ui.points.get() >= 200) throw Error("early points");
            window.trace=[];
            window.breakChat=[];
            WW.bus.on('chat:arrived',e=>{
                if(trace.includes('bell')) breakChat.push([e.user,e.text]);
            });
            if(WW.director.pomo.mode!=='focus') throw Error('missing study time');
            WW.bus.on('story:sync',s=>{
                if(s.pomodoro?.mode==='break' && !trace.includes('bell')){
                    trace.push('bell');
                    window.orderStart=performance.now();
                }
            });
            WW.stage.performer.on('motionCue',e=>{
                if(e.phase==='reading_phone' && WW.stage.rig.phoneState==='held') trace.push('scroll_at_desk');
                if(e.phase==='wand_caught') trace.push('wand_pose');
                if(e.phase==='wand_smile') trace.push('wand_smile');
                if(e.phase==='pen_inserted') trace.push('insert'+e.index);
            });
            for(const event of ['story:node','action:end','stage:hero_pen_offscreen'])
                WW.bus.on(event,e=>trace.push(e.node||e.id||event));
            const phone=WW.stage.phone, scroll=phone.scroll.bind(phone);
            phone.scroll=(...args)=>{trace.push('scroll');return scroll(...args)};
            return !WW.perks.canRedeem() && WW.story.current.lines.map(l=>l.text);
        }""") == ["主播，能不能再表演一下那个？", "不要", "求你了主播，再表演一下吧"]
        page.wait_for_function("WW.story.current.node==='cheese_order'")
        assert page.evaluate("WW.ui.points.get()<200")
        assert page.evaluate("WW.director.pomo.mode==='break' && !WW.perks.canRedeem() && WW.story.current.cheese_spent===200")
        page.locator(".sys-redeem", has_text="芝士焗饭 点播了 那个（200 积分）").wait_for()
        page.get_by_text("主播名场面+1", exact=True).first.wait_for()
        page.wait_for_function("WW.action.window('act1_hype')?.id")
        assert page.locator("#chat .k-wand_frame img").count() == 1
        assert page.evaluate("WW.ui.points.get()===200 && WW.story.current.node==='request'")
        assert page.evaluate("performance.now()-orderStart > 24000")
        field = page.locator(".ci-field textarea:visible").first
        field.fill("/200 比心")
        field.press("Enter")
        page.wait_for_function("WW.story.current.node==='pen_wait' && WW.crossPen.active")
        assert not page.evaluate("WW.director.st.said.chicken")
        assert not page.locator('#chat .m-photo, #chat .dmm-img, #chat img[alt^="主播名场面"]').count()
        assert page.evaluate("""() => WW.ui.chat.savedLog().filter(x=>x.text?.startsWith('主播名场面'))
            .every(x=>x.kind==='viewer' && !x.src && !x.img)""")
        assert page.evaluate("WW.meta.shots()===0 && WW.meta.state().shotStep===0 && Object.values(WW.director.st.controlCounts).every(n=>n===0)")
        if catch:
            page.wait_for_function("WW.stage.cupCatchClientRect()?.right > 0")
            page.wait_for_timeout(1800)
            x,y = page.evaluate("[WW.crossPen.state.x,WW.crossPen.state.y]")
            rect = page.evaluate("WW.stage.cupCatchClientRect()")
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move((rect["left"]+rect["right"])/2,(rect["top"]+rect["bottom"])/2,steps=10)
            page.mouse.up()
            page.wait_for_function("trace.includes('catch_pen')", timeout=15000)
        page.wait_for_function("trace.includes('scroll')")
        messages = page.evaluate("breakChat")
        assert all("递一下" not in line and "滚下去" not in line and "接住" not in line for _, line in messages), messages
        assert [line for line in messages if line[1].startswith("主播名场面")] == [
            ["小满","主播名场面+1"], ["小满","主播名场面+2"]
        ], messages
        assert messages.index(["小满","主播名场面+1"]) < messages.index(["芝士焗饭","还真点了啊w"]) < messages.index(["小满","主播名场面+2"])
        assert all(user in ("寞寞","芝士焗饭","小满","夜航","27") and "第5题" not in text for user,text in messages), messages
        trace = iter(page.evaluate("trace"))
        for event in ("bell","scroll_at_desk","act1_rest_phone","read_monitor","shake_head","cheese_order","wand_pose","wand_smile","cat_wand","request","finger_heart","drop_pen",
                      "stage:hero_pen_offscreen","insert1","insert2","insert3","insert4",
                      "upright_holder_pick_one_by_one","after_tidy_notice_missing_and_receive",
                      "pen_wait","catch_pen" if catch else "blackout",
                      "after_tidy_notice_missing_and_receive","rooster","scroll"):
            assert event in trace, (event, page.evaluate("trace"))
        page.wait_for_function("WW.story.current.node==='visitor'", timeout=180000)
        assert not errors, errors
        print("PASS", "catch" if catch else "blackout")


if __name__ == "__main__":
    check(True)
    check(False)
