"""直播间动作交接。前一个动作留下的姿势及道具状态不应带进下一场。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1200, "height": 820})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/js/main.js", lambda route: route.fulfill(
            content_type="text/javascript", body="WW.lightNow=()=>'night';"))
        page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        page.evaluate(SET)
        page.evaluate("""async () => {
            await WW.action.ready;
            const s = WW.stage, r = s.rig, advance = t => s._advance(t, 1/60);
            const props = () => [r.pen.visible, r.mug.visible, r.phone.visible, !r._sharedPenHolderProp.hidden];
            let raised = false, finished;
            s.performer.on('motionCue', e => { if (e.phase === 'arms_up') raised = true; });
            WW.action.perform({id:'self_stretch',args:{stayBack:true}}).then(result => finished=result);
            for (let i=0; i<180 && !finished; i++) {
                await new Promise(resolve => setTimeout(resolve, 1));
                advance(.1);
                if (raised && (r._penW || r.pen.position.distanceTo(r.penRest.pos) > .001))
                    throw Error('floating pen');
            }
            if (!raised || !finished?.done || !s.performer.waitingAtSeat) throw Error('stretch');
            s.recover();
            advance(1);
            s.playIbCrawlDemand({holdEnd:true});
            advance(3.8);
            if (props().some(Boolean)) throw Error('blackout: ' + props());
            s.setIbCrawlMode(false);
            for (const t of [.2, 1, 3]) {
                advance(t);
                if (!props().every(Boolean)) throw Error('after blackout: ' + props());
            }

            // atmos 第 6 步换手，第 7 步桌面和手机前移距离不同。恢复动作可能先清掉 special。
            for (const k of [.17, .7, .8]) {
                s.mode('study');
                s.penHand('L');
                s.creepPose(k);
                s.recover();
                advance(.1);
                if (!r.bodyOff.z || r.penSide !== 'L') throw Error('missing approach ' + k);
                s.mode('tablemate');
                advance(.2);
                if (s.creep || r.bodyOff.length() || r.penSide !== 'R' || r.eyeWorld('right').z > .4)
                    throw Error('tablemate ' + k);
            }
            const {takePen} = await import('./js/stage/seance.js');
            let grip;
            takePen(s, () => true).then(g => grip = g);
            for (let i=0; i<200 && !grip; i++) {
                await new Promise(resolve => setTimeout(resolve, 10));
                advance(.1);
            }
            advance(2);
            if (!grip || s.performer.layers.body?.name !== 'bixian_hold_pen' || r.eyeWorld('right').z > .4 ||
                Math.abs(r.penTipWorld().y - (s.config.notebook.top + .004)) > .002) throw Error('grip');
            grip.close();
            advance(1);
            s.shot('hand');
            s.notebook({pages:[{lines:['一','二','三','四','五','测试书写'],distortFrom:5}],
                page:0,live:true,instant:true,beginWriting:true});
            s.play('write_fast',{now:true,force:true,ms:90000});
            let contact = false;
            for (let i=0; i<24; i++) {
                advance(.1);
                if (r._penW > .98 && Math.abs(r.penTipWorld().y - s.config.notebook.top) < .002) contact=true;
            }
            if (!contact || r.penSide !== 'R') throw Error('diary');
        }""")
        browser.close()
        assert not errors, errors
        print("PASS 伸懒腰放笔、黑场道具恢复、前移换手后同桌共握和日记落笔")


if __name__ == "__main__":
    main()
