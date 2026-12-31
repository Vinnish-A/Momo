"""第三幕只有出门才松手。测真休息、门外的静止、滑落中夺笔和铃响后接管。"""
from pathlib import Path
import sys
import math

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check_release(p):
    # Direct entry at early_bell can finish loading after the hiccup. Replay
    # the interrupted stroke on this same stage so we see the first frame.
    frames=p.evaluate("""()=>{
      s._manual(true);
      s.renderer.render=()=>{};
      r.unfreeze();
      s.mode('study');
      s.play('write',{now:true,force:true,ms:15000});
      s._advance(4,1/60);
      const frames=[pose()];
      s.mode('break');
      s.play('act3_unheld',{now:true,force:true,phase:'settle'});
      // tickBody catches up as much as 600 ms before the first visible frame.
      s._advance(.6,1/15);
      frames.push(pose());
      for(const dt of [.6,.8,1,1.5,4]){
        s._advance(dt,1/60);
        frames.push(pose());
      }
      return frames;
    }""")
    writing,resumed,loose,shoulders,back,tilt,rest=frames
    assert writing['pen']>.98 and resumed['pen']>.98 and not loose['pen'], frames
    assert math.dist(writing['hand'],resumed['hand'])<.012, frames
    assert abs(writing['y']-resumed['y'])<.012 and abs(writing['roll']-resumed['roll'])<.04, frames
    assert loose['chestDrop']<.012 and shoulders['shoulderGap']>loose['shoulderGap']+.004, frames
    assert shoulders['chestDrop']+.018<back['chestDrop']<tilt['chestDrop'], frames
    assert tilt['roll']>back['roll']+.16 and rest['y']<tilt['y']-.012, frames


def check(node):
    with room(at=node) as p:
        p.set_default_timeout(65000)
        errors=[]
        p.on("pageerror", lambda exc: errors.append(str(exc)))
        p.evaluate("""()=>{
          window.s=WW.stage; window.r=s.rig;
          window.pose=()=>{const point=n=>r.nb(n).getWorldPosition(s.camera.position.clone());
            return {y:point('head').y,elbow:point('rightLowerArm').y,roll:r.s.hr.x+r.s.lean.x.z,
              hip:r.s.hip.x.z,hinge:r.s.hinge.x,chestDrop:r.rest.chest.y-point('chest').y,
              shoulderGap:point('leftUpperArm').y-point('rightUpperArm').y,
              hand:point('rightHand').toArray(),left:point('leftHand').toArray(),
              eye:r.nb('leftEye').quaternion.toArray(),lid:r.s.lid.x,
              live:s._perf.idleOn,pen:r._penW,frozen:r.frozen}};
          window.cues=[];
          s.performer.on('motionCue',e=>cues.push(e.phase));
        }""")
        if node=='rest':
            p.wait_for_function("WW.perks.canRedeem() && !WW.story.current.absent")
            assert p.evaluate("!WW.director.orderedAbsent && !r.frozen && s._perf.idleOn")
            p.wait_for_function("s._perf.layers.body?.name.startsWith('rest_')")
        elif node=='early_bell':
            assert p.evaluate("WW.story.current.absent && WW.story.current.lines.length===0")
            p.wait_for_function("s._perf.layers.body?.name==='act3_unheld' && s._perf.layers.body.t>3.5")
            first=p.evaluate("pose()")
            assert not first['live'] and not first['pen']
            assert first['hip']>.015 and first['hinge']<-.48 and first['chestDrop']>.03, first
            p.wait_for_function("WW.story.current.node==='knock' && r.frozen")
            later=p.evaluate("pose()")
            assert later['roll']>first['roll']+.06 and later['lid']>.45
            assert later['shoulderGap']>.04 and later['chestDrop']>.055, later
            assert not p.evaluate("s._perf.gazeOv?.cam || WW.action.log().some(e=>e.id==='pen_put')")
            check_release(p)
        else:
            p.wait_for_function("s._perf.layers.body?.opts.phase==='slip'")
            start=p.evaluate("pose()")
            p.wait_for_function("cues.includes('seat_slip') && s._perf.layers.body?.t>8.4")
            slump=p.evaluate("pose()")
            assert slump['y']<start['y']-.04 and slump['elbow']<.99
            assert slump['hand'][1]<.88 and slump['hand'][2]<.03 and slump['left'][1]>1, slump
            assert slump['roll']>start['roll']+.3,(start,slump)
            assert max(abs(a-b) for a,b in zip(start['eye'],slump['eye']))<.001
            if node=='hiding':
                box=p.locator('.old-pen-hit').bounding_box()
                x,y=box['x']+box['width']/2,box['y']+box['height']/2
                p.mouse.move(x,y)
                p.mouse.down()
                p.mouse.move(x-5,y+26,steps=4)
                p.mouse.up()
                p.wait_for_function("WW.story.current.node==='rest'")
                assert p.evaluate("!r.frozen && !WW.director.orderedAbsent && !WW.story.current.absent && WW.story.current.saved")
            else:
                p.wait_for_function("r.frozen")
                last=p.evaluate("pose()")
                assert last['y']<slump['y']-.01 and not last['pen']
                seconds=math.ceil(p.evaluate("WW.story.current.remaining"))+1
                p.set_extra_http_headers({"x-playtest-seconds":str(seconds)})
                p.evaluate("WW.story.refresh()")
                p.wait_for_function("s._perf.layers.body?.name==='act3_resume_writing' && r._penW>.99")
                assert p.evaluate("!WW.story.current.absent && !r.frozen && r.s.hr.x>.25")
                p.wait_for_function("s._perf.idleOn && !WW.action.busy()")
                assert p.evaluate("Math.abs(r.s.hr.x)<.13 && s._perf.penInHand")
            assert p.evaluate("cues.filter(x=>x==='seat_slip').length===1")
        assert not errors, errors
        print('PASS',node,flush=True)


if __name__=='__main__':
    for node in sys.argv[1:] or ('rest','early_bell','hiding','gone'):
        check(node)
