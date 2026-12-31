"""Scrub to the actual density peak, see the silent flash, then pause and rewind."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def check(phone):
    with room(at="archive", phone=phone) as page:
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(45000)
        page.wait_for_function("WW.story.current?.node==='archive' && WW.stage?.rig")
        page.evaluate("WW.ui.qbox.open(); WW.bus.emit('qbox:submit', {text:'868 被隐藏了吗'})")
        page.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
        page.evaluate("""() => {
            WW.ui.qbox.close();
            WW.ui.vods.open('d0868');
            window.seeks = [];
            WW.bus.on('vod:seek', e => seeks.push(e.t));
            window.flashes = [];
            window.cues = [];
            window.noticed = [];
            WW.bus.on('vod:pause', e => {if(e.manual)window.pauseAt=performance.now()});
            WW.bus.on('replay:shadow', () => noticed.push(performance.now()-pauseAt));
            for (const key of ['sting','sfx']) {
                const f = WW.audio[key];
                WW.audio[key] = function(...args) {
                    if (Math.abs(WW.ui.vodPlayer.state()?.t - 6830) < .6) cues.push(key);
                    return f.apply(this,args);
                };
            }
            WW.bus.on('vod:cross', () => {
                const s=WW.vod.stage, actor=s.scene.getObjectByName('archive-figure');
                const head=actor.getObjectByName('archive-head');
                const p=head.position.clone();
                const top=p.clone().set(0,.15,0), chin=p.clone().set(0,-.088,0);
                head.updateWorldMatrix(true,false);
                flashes.push([WW.ui.vodPlayer.state().t,
                    (head.localToWorld(top).project(s.camera).y-head.localToWorld(chin).project(s.camera).y)/2,
                    actor.visible,actor.position.z]);

            });
        }""")
        page.wait_for_function("WW.ui.vodPlayer.state()?.t>0 && WW.vod.stage")
        assert not page.locator('.vod-card[data-id="d0868"]').get_by_text("高能").count()
        assert page.evaluate("""() => {
          const v=WW.vod.cur;
          return v.vod.durSec===13660 && !v.ev.some(e=>e.t>6830 && e.line?.user==='小林');
        }""")
        slider = page.locator('.vod-ctl .scrub')
        r = slider.bounding_box()
        x, y = r['x'] + r['width']/2, r['y'] + 14
        toggle = page.locator('.vod-ctl > button').first
        toggle.click()
        assert page.evaluate("WW.story.current.node==='archive' && !WW.ui.vodPlayer.state().playing")
        if phone:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.move(x, y)
            assert page.locator('.scrub-tip').inner_text().strip() == '1:53:40'
            page.mouse.click(x, y - 19)
            assert page.evaluate('seeks.at(-1)') == 6820
            page.mouse.move(r['x'] + r['width'] * .65, y)
            page.mouse.down()
            page.mouse.move(x+2, y, steps=8)
            page.mouse.up()
        assert page.evaluate("seeks.at(-1)") == 6820
        assert page.evaluate("WW.ui.vodPlayer.state().t") == 6820
        def visible_goodbye():
            return page.evaluate("""()=>{
              const list=WW.vod.cur.list, r=list.getBoundingClientRect();
              const rows=[...list.children].slice(-3);
              return ['上岸啦','谢谢陪我写了一年','小林别关页面'].every((line,i)=>{
                const row=rows[i], b=row.getBoundingClientRect();
                return row.textContent.includes(line) && b.top>=r.top && b.bottom<=r.bottom;
              });
            }""")
        page.wait_for_timeout(350)
        assert visible_goodbye()
        page.evaluate("""()=>{
          for(let i=0;i<10;i++) WW.ui.vodPlayer.seek(i%2 ? 6820 : 6833,true);
        }""")
        page.wait_for_timeout(350)
        assert visible_goodbye()
        assert page.evaluate("!flashes.length && !noticed.length")
        assert not page.evaluate("WW.vod.stage.scene.getObjectByName('archive-figure').visible")
        toggle.click()
        page.wait_for_function("flashes.length===1")
        assert page.evaluate("flashes[0][0]>=6830 && flashes[0][0]<6831 && flashes[0][1]>.16 && flashes[0][2] && flashes[0][3]<-.4"), page.evaluate('flashes')
        page.wait_for_function("!WW.vod.stage.scene.getObjectByName('archive-figure').visible")
        assert page.evaluate("!cues.length")
        toggle.click()
        page.wait_for_function("WW.vod.stage.scene.getObjectByName('archive-figure').visible")
        page.wait_for_function("['shadow','shadow_reply'].includes(WW.story.current.node)")
        assert page.evaluate('noticed.length===1 && noticed[0]>=240'), page.evaluate('noticed')
        page.evaluate("""()=>{
          window.figure=WW.vod.stage.scene.getObjectByName('archive-figure');
          WW.bus.on('vod:pause',()=>{window.startZ=figure.position.z;});
        }""")
        for _ in range(2):
            toggle.click()
            distance, z = page.evaluate("[WW.store.get('archiveDistance',0),figure.position.z]")
            assert 0 < distance <= 8.8, distance
            page.wait_for_timeout(160)
            toggle.click()
            assert page.evaluate("z=>figure.visible && Math.abs(startZ-z)<.001",z)
            page.wait_for_timeout(330)
        paused = page.evaluate("WW.ui.vodPlayer.state().t")
        page.wait_for_function("figure.position.z>-.4")
        assert page.evaluate("WW.ui.vodPlayer.state().t")==paused
        page.evaluate("WW.ui.vodPlayer.close()")
        page.wait_for_function("WW.director.st.said.endSlam && !WW.replayImpact()")
        assert page.evaluate("WW.stage.writeActive && WW.stage.lighting==='night'")
        assert not errors, errors
        print("PASS", "mobile" if phone else "desktop", page.evaluate("[seeks,flashes,cues]"))


if __name__ == "__main__":
    check(False)
