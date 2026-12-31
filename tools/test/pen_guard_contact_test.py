"""Measure cap-to-skin clearance on the audible frame and during the press."""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET


def check():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.route("**/js/main.js", lambda route: route.fulfill(
            content_type="text/javascript", body="WW.lightNow=()=>'night'"))
        page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        page.evaluate(SET)
        results = page.evaluate("""()=>{
          const s=WW.stage, rig=s.rig, prop=rig._sharedPenHolderProp;
          let skin;
          rig.vrm.scene.traverse(o=>{
            if(o.isSkinnedMesh && [].concat(o.material)[0].name==='Body_00_SKIN')skin=o;
          });
          const ids=skin.geometry.index.array, points=[], faces=[], v=new THREE.Vector3();
          // Restrict to the left arm in bind space. Sample the actual posed surface,
          // not just the nearest vertex or a target that IK might not have reached.
          const position=skin.geometry.attributes.position;
          for(let j=0;j<position.count;j++)if(position.getX(j)>.38)points[j]=v.clone();
          for(let i=0;i<ids.length;i+=3){
            const a=points[ids[i]],b=points[ids[i+1]],c=points[ids[i+2]];
            if(a&&b&&c)faces.push(new THREE.Triangle(a,b,c));
          }
          function distance(){
            skin.updateWorldMatrix(true,false);
            points.forEach((p,i)=>skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld));
            const cap=prop.penUpperCapWorld(0);
            let minimum=Infinity;
            for(const f of faces)minimum=Math.min(minimum,cap.distanceTo(f.closestPointToPoint(cap,v)));
            return minimum*1000;
          }
          const results=[];
          run(2,'60');
          for(const hz of [15,30,60]){
            prop.resetUpright(0,0);
            prop.placePenInSlot(0,.022);
            const data={hz,hits:0,press:[],min:0,max:0};
            const off=s.performer.on('old_pen_contact',()=>data.hits++);
            s.play('protect_old_pen',{now:true,force:true});
            for(let i=0;i<2*hz;i++){
              s._tick(1/hz);
              const b=s.performer.layers.body;
              if(b?.name!=='protect_old_pen')continue;
              if(data.hits && data.first==null)data.first=distance();
              if(b.t>.51 && b.t<1)data.press.push(distance());
              const side=rig.jointMetrics().L.wristSideDeg;
              data.min=Math.min(data.min,side);data.max=Math.max(data.max,side);
            }
            off();
            results.push(data);
            run(1,'30');
          }
          return results;
        }""")
        for result in results:
            assert result["hits"] == 1 and result["first"] < 4, result
            assert result["press"] and max(result["press"]) < 4, result
            assert result["min"] >= -15 and result["max"] <= 7, result
            print("PASS", result["hz"], "fps, contact mm", round(result["first"], 2))
        browser.close()


if __name__ == "__main__":
    check()
