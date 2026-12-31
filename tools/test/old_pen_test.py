"""Use actual pointer capture on the projected prop and verify contact, choice and handover."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def verify(case):
    if case not in ("visitor", "knock", "leave", "reload", "catch"):
        raise ValueError(f"Unknown old pen case {case!r}")
    stage = case if case in ("visitor", "knock") else "empty"
    with room(at=stage) as page:
        page.set_default_timeout(55000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.wait_for_function("WW.story.current?.node && WW.stage.rig")
        page.evaluate("""()=>{
          window.events=[];
          window.timing={};
          WW.bus.on('pen:handoff',pose=>{
            const s=WW.stage, box=s.renderer.domElement.getBoundingClientRect();
            const prop=s.rig._sharedPenHolderProp;
            window.errorsAtGrip=[prop.penUpperCapWorld(0),prop.penLowerTipWorld(0)].map((v,i)=>{
              v.project(s.camera);
              const k=pose.length*(i-.5);
              return Math.hypot(box.left+(1+v.x)*box.width/2-pose.x-k*Math.cos(pose.angle),
                box.top+(1-v.y)*box.height/2-pose.y-k*Math.sin(pose.angle))*1280/box.width;
            });
          });
          WW.stage.performer.on('pen_confront_voice',()=>{
            const s=WW.stage, v=s.rig._sharedPenHolderProp.penUpperCapWorld(0).project(s.camera);
            const box=s.renderer.domElement.getBoundingClientRect();
            window.inFrameAtVoice=[box.width,(1+v.x)*box.width/2+box.left,innerWidth];
          });
          WW.bus.on('pen:intercept',()=>timing.contact=performance.now());
          WW.bus.on('action:end',e=>{if(e.id==='intercept')timing.release=performance.now()});
          for(const key of ['pen:contact','pen:intercept','story:node','action:end']){
            WW.bus.on(key,e=>events.push([key,e.id??e.node??e.take,e.done]));
          }
          const rig=WW.stage.rig, prop=rig._sharedPenHolderProp;
          window.hero=prop.pens[0];
          window.samples=[];
          WW.stage.on('frame',()=>{
            const b=WW.stage.performer.layers.body;
            if(b?.name!=='protect_old_pen'||b.t<.42||b.t>1.02)return;
            const v=hero.mesh.position.clone();
            const thumb=rig.nb('leftThumbDistal').localToWorld(v.clone().set(.0164,-.0027,.0067));
            const index=rig.nb('leftIndexDistal').localToWorld(v.clone().set(.0174,-.0066,-.0005));
            const grip=thumb.lerp(index,.5);
            const tip=prop.penLowerTipWorld(0),slot=prop.slotInsideTransform(0).pos;
            const axis=tip.clone().sub(v).normalize();
            samples.push([b.t,grip.sub(v).cross(axis).length(),
              tip.y-prop.holder.position.y-.105, Math.hypot(tip.x-slot.x,tip.z-slot.z)]);
          });
        }""")
        if stage == "knock":
            page.wait_for_function("WW.stage.rig.frozen && !WW.stage._perf.penInHand")
        target = page.locator(".old-pen-hit")
        target.wait_for(state="visible")
        assert page.evaluate("hero.inHolder && hero.mesh.visible && !hero.offscreen")
        box = target.bounding_box()
        x, y = box["x"]+box["width"]/2, box["y"]+box["height"]/2
        assert page.evaluate("([x,y])=>document.elementFromPoint(x,y).matches('.old-pen-hit')", [x,y])
        for pull in range(3 if stage=="empty" else 1):
            box=target.bounding_box()
            x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x-4,y+31,steps=3)
            page.mouse.up()
            if stage=="empty" and pull<2:
                page.wait_for_timeout(300)
                assert page.evaluate("!WW.story.current.pen_tease && !events.some(e=>e[0]==='pen:intercept')")
                assert target.is_visible()
                assert page.evaluate("""()=>{
                    const prop=WW.stage.rig._sharedPenHolderProp;
                    return hero.inHolder && hero.mesh.visible &&
                      prop.penLowerTipWorld(0).y<prop.holder.position.y+.105 &&
                      prop.penUpperCapWorld(0).y>prop.holder.position.y+.145;
                }""")
        if stage != "empty":
            page.wait_for_function("events.some(([k,n,done])=>n==='protect_old_pen' && done)")
            assert page.evaluate("events.filter(e=>e[0]==='pen:contact').map(e=>e[1])")==[stage=="knock"]
            if stage == "knock":
                page.wait_for_function("WW.story.current.node==='rest'")
                samples=page.evaluate("samples")
                assert samples and all(offset<.005 for _,offset,_,_ in samples), samples
                assert any(t>.80 and clearance>0 and error<.028 for t,_,clearance,error in samples), samples
                assert page.evaluate("WW.story.current.saved && hero.inHolder && !WW.stage.rig.frozen")
            else:
                assert page.evaluate("WW.story.current.act==='II' && hero.inHolder")
        else:
            page.wait_for_function("WW.story.current.pen_tease && events.some(e=>e[0]==='pen:intercept')")
            page.wait_for_function("timing.release && timing.contact")
            timing=page.evaluate("timing")
            assert timing["release"]-timing["contact"]>=1900, timing
            assert page.evaluate("!hero.mesh.visible")
            page.wait_for_function("""()=>{const r=document.querySelector('.old-pen-hit')?.getBoundingClientRect();
                return r?.width===44 && r.y>0}""")
            if case=="reload":
                for passes in (1,2):
                    page.wait_for_function("n=>WW.director.st.said.penPasses===n",arg=passes)
                    page.reload(wait_until="domcontentloaded")
                    page.wait_for_function("WW.story.current?.node==='empty' && WW.stage?.rig")
                    page.wait_for_function("""()=>document.querySelector('.old-pen-hit')
                        ?.getBoundingClientRect().width===44""")
                    assert page.evaluate("WW.director.st.said.penPasses")==passes
                    assert page.evaluate("!WW.stage.rig._sharedPenHolderProp.pens[0].mesh.visible")
                page.wait_for_function("WW.director.st.said.penPasses===3")
                assert not errors,errors
                print("PASS three passes across two reloads",flush=True)
                return
            if case=="leave":
                page.wait_for_function("!document.querySelector('.underframe-grip') && events.some(e=>e[1]==='tease_cap')")
                assert page.evaluate("WW.story.current.node==='empty' && !hero.mesh.visible")
                assert page.evaluate("WW.director.st.said.penPasses===3")
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("WW.story.current?.node==='empty' && WW.stage?.rig")
                page.wait_for_timeout(2100)
                assert page.evaluate("""WW.story.current.pen_tease && WW.director.st.said.penPasses===3 &&
                  !document.querySelector('.underframe-grip,.old-pen-hit') &&
                  !WW.stage.rig._sharedPenHolderProp.pens[0].mesh.visible""")
                page.evaluate("WW.ui.vods.open('d1030')")
                page.wait_for_function("WW.ui.vodPlayer.isOpen()")
                page.evaluate("WW.ui.vodPlayer.close()")
                page.wait_for_timeout(800)
                assert page.evaluate("WW.story.current.node==='empty'")
                page.evaluate("""()=>{
                  window.events=[];
                  for(const key of ['story:node','action:end'])WW.bus.on(key,e=>events.push([key,e.id??e.node]));
                }""")
                seconds=int(page.evaluate("WW.story.current.remaining"))+1
                page.set_extra_http_headers({"x-playtest-seconds":str(seconds)})
                page.evaluate("WW.story.refresh()")
                page.wait_for_function("WW.story.current.node==='negotiate'")
                assert page.evaluate("""WW.stage.rig._sharedPenHolderProp.pens[0].inHolder &&
                    events.filter(e=>e[1]==='back').length===1 && !document.querySelector('.underframe-grip')""")
            else:
                # Track a moving cap, stopping once the grab has actually registered.
                for _ in range(70):
                    if page.evaluate("WW.story.current.node==='clear'"):
                        break
                    box=target.bounding_box() if target.count() else None
                    if box and box["width"]==44:
                        page.mouse.click(box["x"]+22,box["y"]+19)
                    page.wait_for_timeout(100)
                page.wait_for_function("events.some(([k,n,done])=>n==='pen_confront' && done)")
                offsets=page.evaluate("errorsAtGrip")
                assert max(offsets)<2,offsets
                width,x,screen=page.evaluate("inFrameAtVoice")
                print(case,'handoff px',offsets,'framing',width,x,screen,flush=True)
                assert width>=screen*.97 and 0<x<screen
                assert page.evaluate("""hero.inHolder && hero.mesh.visible &&
                  !document.querySelector('.underframe-grip,.old-pen-hit') &&
                  events.filter(e=>e[1]==='clear').length===1 &&
                  !events.some(e=>e[1]==='back')""")
        assert not errors, errors
        print("PASS",case,page.evaluate("events.map(e=>e[1])"),flush=True)


if __name__=="__main__":
    for case in sys.argv[1:] or ("visitor","knock","leave","catch"):
        verify(case)
