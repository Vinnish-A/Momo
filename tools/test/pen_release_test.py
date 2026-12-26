"""第一幕用真实指针松笔。让服务器迟到，确认笔已落在手里。"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room


def check(phone):
    with room(at="pen_wait", phone=phone) as page:
        page.set_default_timeout(30000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.wait_for_function("WW.story?.current?.node==='pen_wait' && WW.crossPen.active && WW.crossPen.state.resting")
        page.evaluate("""()=>{
            window.path=[];
            window.letGo=0;
            WW.bus.on('crosspen:caught',e=>{letGo=performance.now()});
            const s=WW.stage, camera=s.camera;
            function sample(){
                if(letGo){
                    const m=s.rig._sharedPenHolderProp.pens[0].mesh;
                    const pt=m.getWorldPosition(m.position.clone()).project(camera);
                    const r=s.host.getBoundingClientRect();
                    if(m.visible) path.push([performance.now()-letGo, (1+pt.x)*r.width/2+r.left,
                        (1-pt.y)*r.height/2+r.top, m.position.y,WW.story.current.node]);
                }
                if(!letGo || performance.now()-letGo<3200) requestAnimationFrame(sample);
            }
            sample();
        }""")
        def slow(route):
            time.sleep(1.3)
            route.continue_()
        page.route('**/choose/return_pen', slow)
        x, y, r, head = page.evaluate("""()=>{
             const s=WW.stage,host=s.host.getBoundingClientRect(), [x,y,w,h]=s.headBox(0);
             return [WW.crossPen.state.x,WW.crossPen.state.y,s.cupCatchClientRect(),
                    [host.left+(x+w/2)*host.width,host.top+y*host.height,host.top,host.height]];
        }""")
        # 在旧的手掌区松手不能触发归还，笔应落回浏览器底部。
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(head[0],head[2]+head[3]*.78,steps=6)
        page.mouse.up()
        page.wait_for_function("WW.crossPen.active && WW.crossPen.state.resting")
        assert not page.evaluate("letGo")
        x,y = page.evaluate("[WW.crossPen.state.x, WW.crossPen.state.y]")
        page.mouse.move(x,y)
        page.mouse.down()
        drop_x,drop_y=head[0]+8,max(head[2]+9,head[1])
        page.mouse.move(drop_x,drop_y,steps=8)
        assert not page.locator('.cp-catch-aura').count()
        assert page.locator('#cross-pen').bounding_box()['width'] < 170
        page.mouse.up()
        page.wait_for_function("path.length>3 && path.at(-1)[0]>700")
        path=page.evaluate("path")
        print('mobile' if phone else 'desktop', 'first visible (ms)',path[0][0],flush=True)
        assert path[0][0]<350 and abs(path[0][1]-drop_x)<26 and abs(path[0][2]-drop_y)<40, path[:2]
        # 接到笔以后掌心向下缓冲，再回升。找实际最低点。
        landing=min(path, key=lambda row:row[3])
        assert landing[2] > head[2]+head[3]*.52, landing
        print('cushioned (ms)',landing[0],flush=True)
        assert landing[0]<720 and landing[4]=='pen_wait',landing
        page.wait_for_function("WW.story.current?.node==='rooster'")
        assert page.evaluate("WW.director.st.penCaughtAct1 && !WW.crossPen.active")
        assert not errors,errors
        print('PASS head to hands',phone,flush=True)

if __name__=='__main__':
    check(False)
    check(True)
