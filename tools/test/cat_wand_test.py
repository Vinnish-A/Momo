"""Live stage: controllable toy, the actual grip, and the private flash vs public still."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

from gpu import launch
from frontend_acceptance_test import run_live_server


def exercise(browser, base, phone, folder):
    page = browser.new_page(viewport={"width": 390 if phone else 1200, "height": 840},
                            has_touch=phone, is_mobile=phone)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text[:140]) if msg.type == "error" else None)
    page.route("**/js/main.js", lambda route: route.fulfill(
        content_type="text/javascript", body="WW.lightNow=()=>'night'"))
    page.set_default_timeout(65000)
    page.goto(base + '/?dev&nowarm=1', wait_until="domcontentloaded")
    page.evaluate("""async()=>{
      await WW.ui.ready;
      WW.ui.launcher.close();
      const {createStage}=await import('./js/stage/stage.js');
      const stage=WW.stage=await createStage(document.getElementById('stage-host'),{
         lighting:'night',idle:false,warm:false,pixelRatio:1,mode:'live'});
      WW.ui.live.loading(false);
      window.eye=()=>stage.rig.nb('leftEye').quaternion.toArray();
      window.cues=[];
      stage.performer.on('motionCue',e=>cues.push(e.phase));
      window.started=WW.action.perform({id:'cat_wand',args:{demo:true}});
    }""")
    # Independent of screen density, the free span must lag the pins, then
    # settle under gravity. A pointer jump must not turn the line into elastic.
    assert page.evaluate("""async()=>{
        const {silkCord}=await import('/motions/fixtures/cat-wand.js');
        for(const hz of [15,30,60,120]){
          const advance=silkCord();
          let moving,rest;
          for(let i=0;i<4*hz;i++){
            const t=i/hz, x=t<2?650+245*Math.cos(t*Math.PI*4):895;
            const {rope}=advance(x,265,1/hz,false,{x:0,y:0});
            let length=0;
            for(let j=1;j<rope.length;j++)length+=Math.hypot(
              rope[j].x-rope[j-1].x,rope[j].y-rope[j-1].y);
            if(!(length>145 && length<164) || rope[0].x!==x)return false;
            if(i===2*hz)moving=rope[7].y;
            if(i===3*hz)rest=rope[7].y;
            if(i===4*hz-1 && (Math.abs(moving-rest)<10 ||
                Math.abs(rope[7].y-rest)>1 || rest<250))return false;
          }
        }
        return true;
    }""")
    page.wait_for_function("WW.wand.active?.holding")
    assert page.evaluate("WW.stage.rig.effectorWorld('L','palm').distanceTo(WW.wand.active.tip)<.025")
    assert page.evaluate("""async()=>{
        const decoded=await WW.audio.preload(['wand_bell']);
        return !decoded.missing.length && decoded.ok.includes('wand_bell');
    }""")
    tag = 'phone' if phone else 'desk'
    if folder:
        page.locator('#player').screenshot(path=folder / (tag+'-catch.png'))
    assert page.evaluate("document.querySelector('.cat-wand').width>=WW.stage.host.clientWidth")
    assert page.evaluate("WW.stage.rig.s.mouth.x<.01 && !WW.stage.rig.morphX.Fcl_MTH_Joy")
    page.wait_for_function("""()=>cues.includes('wand_smile') &&
        WW.stage.rig.morphX.Fcl_MTH_Fun>.65 && WW.stage.rig.morphX.Fcl_EYE_Joy>.35""")
    assert page.locator('.cat-wand').count()==0
    assert page.evaluate("""()=>WW.wand.active.demo && WW.stage.rig.s.mouth.x<.01 &&
        WW.stage._perf.P.gaze.distanceTo(WW.stage.camera.position)<.001""")
    if folder:
        page.locator('#player').screenshot(path=folder / (tag+'-smile.png'))
    assert page.evaluate("started")["done"]
    page.wait_for_timeout(450)
    assert page.evaluate("WW.stage._perf.P.gaze.distanceTo(WW.stage.camera.position)<.001")
    assert page.evaluate("!WW.stage.rig.morphX.Fcl_MTH_Fun && !WW.stage.rig.morphX.Fcl_EYE_Joy")
    assert page.evaluate("!cues.includes('wand_pout')")
    assert page.evaluate("cues.filter(e=>e==='wand_caught').length===1")
    assert page.locator('.k-wand_frame img').count()==1
    assert page.locator('.cat-wand').count()==0
    assert page.evaluate("WW.perks.items().find(it=>it.key==='cat_wand').cost===200")
    page.evaluate("""()=>{
        WW.action.open('act1_hype',{allow:1});
        window.player=WW.action.request('cat_wand',{source:'perk'}).result;
    }""")
    page.wait_for_function("WW.wand.active && !WW.wand.active.demo")
    field = page.locator('.cat-wand')
    box = field.bounding_box()
    left, top, width, height = page.evaluate('WW.stage.headBox(.04)')

    def point(f):
        x = box['x'] + box['width']*(left + f*width)
        y = box['y'] + box['height']*(top + height*.55)
        if phone:
            page.touchscreen.tap(x,y+min(38,box['height']*.12))
        else:
            page.mouse.move(x,y)
        page.wait_for_timeout(450)

    point(.05)
    assert page.evaluate("WW.wand.active.pointer && WW.wand.active.tip.x < 0")
    eye = page.evaluate('eye()')
    point(.95)
    assert page.evaluate("WW.wand.active.tip.x > 0")
    assert page.evaluate('eye()')!=eye
    if folder:
        page.locator('#player').screenshot(path=folder / (tag+'-player.png'))
    assert page.evaluate("!cues.includes('wand_pout')")
    page.evaluate("""()=>{
        const actor=WW.wand.active, start=actor.time, field=document.querySelector('.cat-wand');
        const bounds=field.getBoundingClientRect(), [x,y,w,h]=WW.stage.headBox(.04);
        const stop=WW.stage.on('frame',()=>{
          if(!WW.wand.active || actor.poutAt>0 || actor.time-start>5){stop();return;}
          const u=x+w*(.5+.95*Math.cos((actor.time-start)*10.5));
          field.dispatchEvent(new PointerEvent('pointermove',{isPrimary:true,pointerType:'mouse',
            clientX:bounds.left+u*bounds.width,clientY:bounds.top+(y+h*.55)*bounds.height}));
        });
    }""")
    page.wait_for_function("WW.wand.active?.poutAt>0 && WW.stage.rig.morphX.Fcl_BRW_Angry>.8",timeout=8000)
    assert page.evaluate("cues.filter(x=>x==='wand_pout').length===1 && WW.stage.rig.s.mouth.x<.01")
    if folder:page.locator('#player').screenshot(path=folder/(tag+'-pout.png'))
    page.evaluate("WW.action.interrupt();WW.action.close('act1_hype')")
    assert not page.evaluate('player')["done"]
    assert page.evaluate("!WW.stage.rig.morphX.Fcl_BRW_Angry && !WW.stage.rig.morphX.Fcl_MTH_Small")
    assert page.locator('.cat-wand').count()==0
    page.evaluate("""()=>{
      window.reveals=0;
      window.outcome=WW.wand.absent({onSweep(accept){reveals++;accept()}});
    }""")
    eye = page.evaluate('eye()')
    page.wait_for_timeout(1050)
    assert page.evaluate('eye()')==eye
    assert page.evaluate("reveals===0")
    point(.1)
    point(.9)
    point(.1)
    # One pass and a long wait cannot reveal the room, even over an eye.
    page.wait_for_timeout(3800)
    assert page.evaluate("reveals===0 && !!WW.wand.active")
    for x in (.85,.15)*7:
        point(x)
        if page.evaluate("reveals"): break
    assert page.evaluate("reveals===1")
    if folder:
        page.locator('#player').screenshot(path=folder / (tag+'-quiet.png'))
    assert page.evaluate("outcome")["seen"]
    assert page.evaluate("cues.filter(e=>e==='wand_smile').length===1")
    assert page.locator('.cat-wand').count()==0
    assert page.locator('.k-wand_frame img').count()==2
    assert page.evaluate("""()=>WW.ui.chat.savedLog().filter(m=>m.kind==='wand_frame')
            .every(m=>m.cover.startsWith('data:image/jpeg;base64,'))""")
    assert page.evaluate("!WW.stage.rig.frozen")
    if not phone:
        # Check the quill itself across the two changes of control. Testing
        # only the hand would miss the old 65 mm snap back to the spline.
        rows=page.evaluate("""()=>{
          const stage=WW.stage, rows=[];
          stage._manual(true);
          stage.renderer.render=()=>{};
          for(const hz of [15,30,60]){
            stage.play('cat_wand',{demo:true,force:true,now:true});
            let prev=null,maxSpeed=0,edges=0;
            for(let i=0;i<13*hz;i++){
              stage._tick(1/hz);
              const toy=stage._perf.layers.body?.params?.toy;
              if(!toy)continue;
              if(prev && prev.held!==toy.holding){
                edges++;
                maxSpeed=Math.max(maxSpeed,toy.tip.distanceTo(prev.point)*hz);
              }
              prev={held:toy.holding,point:toy.tip.clone()};
            }
            rows.push([hz,edges,maxSpeed]);
          }
          return rows;
        }""")
        assert all(edges==2 and .1<peak<.5 for _,edges,peak in rows),rows
        print('PASS grip and release speeds (m/s)',rows,flush=True)
    assert not errors, errors[:4]
    page.close()
    print("PASS", tag, "grip, tracking, interrupt, stillness, public pictures")


if __name__ == "__main__":
    output = Path(sys.argv[1]) if len(sys.argv)>1 else None
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with run_live_server() as url, sync_playwright() as pw:
        b = launch(pw)
        exercise(b, url, False, output)
        b.close()
