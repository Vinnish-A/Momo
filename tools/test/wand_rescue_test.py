"""真实点播、退款、再点、移动羽毛、核对死亡房间的私人短闪和平台静图。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def rescue(page, phone=False, folder=None, late=False):
    page.set_default_timeout(45000)
    page.wait_for_function("WW.story.current.node==='knock' && WW.perks.canRedeem()")
    page.evaluate("""()=>{
        window.refundAt=null;window.debitAt=null;window.reveals=[];window.rescueAt=null;
        WW.bus.on('story:node',s=>{
            if(s.node==='woken' && WW.story.current.saved)rescueAt=performance.now();
        });
        WW.bus.on('points:redeem',()=>{debitAt??=performance.now()});
        WW.bus.on('story:sync',s=>{
            if (s.node==='refund_wait') window.reported=s.remaining;
            if (s.node==='knock' && window.reported!=null) refundAt??=performance.now();
        });
        const layer=WW.stage.renderer.domElement.parentElement;
        let dead=false;
        new MutationObserver(()=>{
           const isDead=layer.style.filter.includes('grayscale');
           if(dead!==isDead) reveals.push([isDead,performance.now()]);
           dead=isDead;
        }).observe(layer,{attributes:true,attributeFilter:['style']});
    }""")
    field=page.locator(".ci-field textarea:visible").first
    initial=page.evaluate("WW.ui.points.get()")
    assert initial>=80,initial

    def buy():
        field.fill("/80")
        # Dismiss the autocomplete first so Enter sends the preset.
        field.press("Escape")
        field.press("Enter")

    buy()
    page.wait_for_function("WW.story.current.node==='refund_wait'")
    assert page.evaluate("WW.ui.points.get()")==initial-80
    assert page.evaluate("!WW.story.current.saved && !WW.perks.canRedeem() && !WW.wand.active")
    page.wait_for_function("refundAt && WW.perks.canRedeem()")
    elapsed=page.evaluate("refundAt-debitAt")
    print("debit->refund",elapsed,"ms, wait visible",page.evaluate("reported"),flush=True)
    assert 9600<=elapsed<18000,elapsed
    assert page.evaluate("WW.ui.points.get()")==initial
    assert not page.evaluate("WW.story.current.saved")
    buy()
    page.wait_for_function("WW.story.current.node==='wand_check' && !!WW.wand.active")
    assert page.evaluate("WW.ui.points.get()")==initial-80
    assert page.evaluate("WW.stage.rig.frozen && !WW.stage._perf.penInHand && !WW.story.current.saved")
    page.evaluate('''()=>{
        window.rings=0;
        const sfx=WW.audio.sfx;
        WW.audio.sfx=function(name,...args){
            if(name==='wand_bell') rings++;
            return sfx.call(this,name,...args);
        };
    }''')
    rect=page.locator('.cat-wand').bounding_box()
    left,top,width,height=page.evaluate("WW.stage.headBox(.04)")
    # This puts the accepted crossing inside the last 1.35 seconds, so the
    # original timeout falls during the private flash or its playable tail.
    page.wait_for_timeout(40450 if late else 1000)
    assert page.evaluate("!reveals.length && !WW.story.current.saved")
    tag='phone' if phone else 'desk'
    page.evaluate("""()=>{
        window.startedPlaying=performance.now();
        window.beforeEye=WW.stage.rig.nb('leftEye').quaternion.toArray();
    }""")
    for index,x in enumerate((.09,.91)*14):
        u=rect['x']+rect['width']*(left+x*width)
        v=rect['y']+rect['height']*(top+.58*height)
        if phone:
            page.touchscreen.tap(u,v+min(.12*rect['height'],38))
        else:
            page.mouse.move(u,v)
        page.wait_for_timeout(177 if late else 410 if phone else 230)
        if page.evaluate("performance.now()-startedPlaying<3400"):
            assert page.evaluate("!reveals.length && !WW.story.current.saved && !!WW.wand.active")
        if page.evaluate("reveals.length"): break
    page.wait_for_function("reveals.length>=2")
    assert page.evaluate("rings") >= 2
    events=page.evaluate("reveals")
    assert page.evaluate("rescueAt!==null && rescueAt<=reveals[0][1] && !!WW.wand.active"),events
    elapsed_play=events[0][1]-page.evaluate("startedPlaying")
    assert 3450<=elapsed_play<10500,elapsed_play
    assert page.evaluate("WW.stage.rig.nb('leftEye').quaternion.toArray().every((x,i)=>x===beforeEye[i])")
    assert [e[0] for e in events]==[True,False] and 300<=events[1][1]-events[0][1]<780,events
    page.wait_for_function("WW.story.current.node==='woken' && WW.story.current.saved")
    frame=page.locator('.k-wand_frame img').last
    frame.wait_for()
    assert page.locator('.k-wand_frame img').count()==1
    assert frame.evaluate("""img=>{
       const c=document.createElement('canvas').getContext('2d');
       c.drawImage(img,0,0,160,90);
       const a=c.getImageData(0,0,160,90).data;
       let color=0;
       for(let i=0;i<a.length;i+=4) if(Math.abs(a[i]-a[i+2])>16) color++;
       return color>600;
    }""")
    if folder:frame.screenshot(path=folder/(tag+'-public.png'))
    assert page.evaluate("!WW.wand.active && WW.stage.rig.frozen")
    print("PASS",tag,"refund",round(elapsed),"play",round(elapsed_play),"flash",round(events[1][1]-events[0][1]),"ms",flush=True)


if __name__=='__main__':
    late='--late' in sys.argv
    directory=next((Path(a) for a in sys.argv[1:] if a!='--late'),None)
    if directory:directory.mkdir(parents=True,exist_ok=True)
    with room(at='knock',phone=False) as page:
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        rescue(page,False,directory,late)
        assert not errors,errors
