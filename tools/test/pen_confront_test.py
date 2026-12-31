"""Test both actual holder positions, including the one after returning the pen."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

from gpu import launch
from frontend_acceptance_test import run_live_server

def check(out):
    with run_live_server() as base, sync_playwright() as pw:
        b=launch(pw)
        p=b.new_page(viewport={'width':1200,'height':820})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.route('**/js/main.js',lambda r:r.fulfill(content_type='text/javascript',body="WW.lightNow=()=>'night'"))
        p.goto(base+'/?dev&nowarm=1',wait_until='domcontentloaded')
        p.evaluate("""async()=>{
          await WW.ui.ready;WW.ui.launcher.close();
          const {createStage}=await import('./js/stage/stage.js');
          window.s=WW.stage=await createStage(document.querySelector('#stage-host'),{lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1,seed:7});
          WW.ui.live.loading(false);
          s._manual(true);s._advance(1);
          // Interrupt the empty-chair turn halfway. Its final drawn pose
          // must survive cancellation and be the start of the pen handoff.
          s.play('act4_empty_turn',{now:true,force:true,holdChair:true});
          for(let i=0;i<120 && s._perf.layers.body?.name!=='act4_empty_turn';i++)s._tick(1/30);
          const r=s.rig;
          let yaw=0;
          for(let i=0;i<171;i++){
            s._tick(1/30);
            if(Math.abs(r._emptyChairYaw-yaw)>.013)throw Error('empty chair jumped');
            yaw=r._emptyChairYaw;
          }
          if(!(yaw>.8))throw Error('chair did not turn');
          s.cancelClip('act4_empty_turn');
          if(r._emptyChairYaw!==yaw)throw Error('cancellation reset the chair');
          s.mode('tablemate');
          window.prop=s.rig._sharedPenHolderProp;
          for (const name of ['pen_confront_grip','pen_confront_voice','pen_confront_want','foley']) {
            s.performer.on(name,payload=>{
              window.cues.push([name==='foley'?payload.sfx:name,s.performer.layers.body.t]);
            });
          }
        }""")
        for fps,dx,dz in [(30,0,0),(15,-.035,-.105),(60,-.095,-.095)]:
            p.evaluate("""([fps,dx,dz])=>{
              window.fps=fps; window.cues=[]; window.t=0;
              window.yaw=s.rig._emptyChairYaw||0;
              prop.resetUpright(dx,dz);prop.setHeroOffscreen(true);
              window.result=s.play('pen_confront',{now:true,force:true});
            }""",[fps,dx,dz])
            observations=[]
            for t in [.25,.42,1.5,2.65,4.5,5.65,7.66,7.93,8.25,9.6,11.1]:
                obs=p.evaluate("""until=>{
                  while(t+1/fps<=until+.0001){
                    s._tick(1/fps);t+=1/fps;
                    const angle=s.rig._emptyChairYaw||0;
                    if(Math.abs(angle-yaw)>.8/fps)throw Error('chair reset on return '+[yaw,angle,t]);
                    yaw=angle;
                    const body=s.performer.layers.body;
                    if(body?.name==='pen_confront' && body.t>=.35 && body.t<9.31) {
                      for(const j of Object.values(s.rig.jointMetrics())){
                        if(j.wristSideDeg>7.01||j.wristSideDeg< -15.01)throw Error('wrist '+[t,j.wristSideDeg]);
                      }
                      for(const side of ['left','right']){
                        const y=s.rig.nb(side+'Foot').getWorldPosition(s.camera.position.clone()).y;
                        if(Math.abs(y-.212)>.008)throw Error('foot '+[t,side,y]);
                      }
                    }
                  }
                  const b=s.performer.layers.body;
                  const hero=prop.pens[0],pt=hero.mesh.position.clone().project(s.camera);
                  const tip=prop.penLowerTipWorld(0), cap=prop.penUpperCapWorld(0);
                  const slot=prop.slotInsideTransform(0).pos;
                  const shaft=tip.clone().sub(cap).normalize();
                  return {t,cap:(1-cap.clone().project(s.camera).y)/2,tip:(1-tip.clone().project(s.camera).y)/2,x:.5+.5*pt.x,y:.5-.5*pt.y,angle:shaft.x,
                    error:Math.hypot(tip.x-slot.x,tip.z-slot.z),
                    clearance:tip.y-prop.holder.position.y-.105,
                    visible:hero.mesh.visible, inHolder:hero.inHolder,
                    body:s.rig.vrm.scene.visible,playing:b?.name};
                }""",t)
                observations.append(obs)
                if out and fps==30:
                    out.mkdir(exist_ok=True,parents=True)
                    p.locator('#stage-host').screenshot(path=out/f'confront-{t}.png')
            cues=p.evaluate('cues')
            first=observations[1]; release=observations[6]
            print(fps,cues,first,release)
            assert not observations[0]['visible'] and not observations[0]['body']
            assert first['body'] and first['visible'] and not first['inHolder']
            # Her fingers dip behind the desk. The rear edge, not the
            # screen boundary, occludes the handover.
            assert .56<first['x']<.68 and first['cap']<.82<first['tip'],first
            assert observations[4]['angle']>observations[5]['angle']+.4
            assert release['error']<.027 and 0<release['clearance']<.055
            inside=observations[7]
            assert not inside['inHolder'] and inside['error']<.006 and -.023<inside['clearance']<0, inside
            assert observations[8]['inHolder'] and observations[-1]['inHolder']
            assert [cue[0] for cue in cues]==[
                'pen_confront_grip','seat_slide','pen_confront_voice',
                'pen_confront_want','old_pen_in','seat_settle'
            ], cues
            for name,expected in [('seat_slide',2.56),('old_pen_in',8.076),('seat_settle',9.31)]:
                assert abs(dict(cues)[name]-expected)<=1/fps+.0001, cues
            assert p.evaluate('result.then(x=>x.done)')
            assert p.evaluate("!s.rig._emptyChair2D && !s.host.querySelector('[data-rest-chair]')")
        assert not errors,errors
        print('PASS contact, rise, voice, release and seated handover')
        b.close()

if __name__=='__main__':
    check(Path(sys.argv[1]) if len(sys.argv)>1 else None)
