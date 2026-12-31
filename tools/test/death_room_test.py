"""Real WebGL stage, shared pose. Keep these frames for review when passed a directory."""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


def run(out=None):
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={'width': 1280, 'height': 820})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        page.route('**/js/main.js', lambda route: route.fulfill(
            content_type='text/javascript', body="WW.lightNow=()=>'night';"))
        page.goto(base + '/?dev&nowarm=1', wait_until='domcontentloaded')
        page.evaluate("""async()=>{
          await WW.ui.ready;
          WW.ui.launcher.close();
          const {createStage}=await import('./js/stage/stage.js');
          const s=WW.stage=await createStage(document.querySelector('#stage-host'),
              {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1});
          WW.ui.live.loading(false);
          s._manual(true);
          s.play('write',{force:true,now:true});
          s._advance(.7);
          WW.ui.live.soundChip(false);
          s._advance(1.2);
          const {prepare}=await import('./js/death-room.js');
          const [a,b]=await Promise.all([prepare(),prepare(s)]);
          if(a!==b) throw Error('preloaded twice');
          window.turn=a;
          s.rig.vrm.scene.traverse(mesh=>{
            if(!mesh.isSkinnedMesh)return;
            const mat=[].concat(mesh.material)[0];
            if(mat.name.startsWith('Body_'))window.skin=mesh;
            if(mat.name.startsWith('EyeIris'))window.iris=mesh;
            if(mat.name==='Hair_00_HAIR')window.hair=mesh;
          });
          window.liveHair=hair.geometry;
          window.strips=liveHair.attributes.position.array.slice();
          window.healthy=skin.geometry;
          window.contact=()=>[s.rig.penTipWorld().toArray(),s.rig.pen.quaternion.toArray(),
            s.rig.mug.position.toArray(),s.rig.vrm.humanoid.getRawBoneNode('head').matrixWorld.elements];
          window.body=()=>{
            const root=s.renderer.domElement.parentElement;
            const face=s.rig.vrm.scene.getObjectByName('Face_3');
            return [face.geometry.uuid,face.skeleton.uuid,face.material[0].uuid,
              root.style.filter,s.steamOn,s.rig.cocoa.position.y,
              s.rig.vrm.scene.getObjectByName('death-room-sockets').visible];
          };
        }""")
        def capture(name):
            if out:
                out.mkdir(parents=True, exist_ok=True)
                page.locator('#stage-host').screenshot(path=str(out / (name + '.png')))

        capture('writing')
        before = page.evaluate('[body(),contact()]')
        page.evaluate('turn.show();turn.show()')
        capture('head-down')
        assert page.evaluate("""()=>{
            const g=hair.geometry, {position,skinWeight,skinIndex,wisp}=g.attributes;
            const first=liveHair.attributes.position.count;
            if(g===liveHair || position.count<=first || wisp.count!==position.count ||
               !position.array.every(Number.isFinite) ||
               !g.index.array.every(i=>i<position.count) || !g.index.array.some(i=>i>=first))return false;
            for(let i=first;i<position.count;i++){
              if(!wisp.getX(i))return false;
              let sum=0;
              for(let j=0;j<4;j++){
                const w=skinWeight.array[4*i+j];
                if(w && !hair.skeleton.bones[skinIndex.array[4*i+j]])return false;
                sum+=w;
              }
              if(Math.abs(sum-1)>.001)return false;
            }
            return true;
        }"""), "loose hair must follow the original skeleton"
        # Sclera, irises and mouth come from the original face. All should
        # be on the head, with no spheres left in the sockets.
        assert page.evaluate("""()=>{
            const s=WW.stage,root=s.rig.vrm.scene.getObjectByName('death-room-sockets');
            const layer=s.renderer.domElement.parentElement.firstElementChild.querySelector('img[src$="/weather.webp"]');
            const inset=root.getObjectByName('death-room-iris');
            return inset.material.uniforms.faceAtlas.value===[].concat(iris.material)[0].map&&
              inset.geometry.attributes.irisPoint===iris.geometry.attributes.position&&
              !iris.visible&&layer&&!layer.hidden&&layer.naturalWidth===1920&&layer.naturalHeight===1080&&
              root.children.map(c=>c.name).sort().join()==='death-room-eye,death-room-iris,death-room-mouth'&&
              root.children.every(c=>c.geometry.type==='BufferGeometry'&&
                c.geometry.attributes.position.array.every(Number.isFinite));
        }""")
        # The limb contains the chase elbow and all three raised folds.
        # Body clipping groups (including the hidden outlines) still address
        # precisely the original torso triangles after the insertion.
        assert page.evaluate("""()=>{
            const g=skin.geometry, {position,folded,skinIndex,skinWeight}=g.attributes;
            const start=healthy.attributes.position.count;
            const forearm=WW.stage.rig.vrm.humanoid.getRawBoneNode('leftLowerArm');
            const upper=WW.stage.rig.vrm.humanoid.getRawBoneNode('leftUpperArm');
            if(!folded || folded.array.reduce((a,x)=>a+x,0)!==3*15*12)return false;
            for(let k=start;k<position.count;k++){
              if(skin.skeleton.bones[skinIndex.getX(k)]!==upper||
                 skin.skeleton.bones[skinIndex.getY(k)]!==forearm||
                 Math.abs(skinWeight.getX(k)+skinWeight.getY(k)-1)>1e-5)return false;
            }
            const visible=g.index.array.subarray(0,g.groups[0].count);
            if(!visible.some(k=>folded.getX(k)===1))return false;
            return healthy.groups.every((prev,i)=>{
              const group=g.groups[i];
              if(group.materialIndex!==prev.materialIndex)return false;
              if(prev.start===0)return group.start===0 && group.count>prev.count;
              if(group.count!==prev.count)return false;
              for(let k=0;k<prev.count;k++){
                if(g.index.getX(group.start+k)!==healthy.index.getX(prev.start+k))return false;
              }
              return true;
            });
        }""")
        corpse, pose = page.evaluate('[body(),contact()]')
        assert pose == before[1], 'pose shifted on cut'
        assert corpse[0] != before[0][0] and corpse[1] == before[0][1]
        assert corpse[2] != before[0][2] and corpse[3].startswith('grayscale')
        assert not corpse[4] and corpse[5] < before[0][5] and corpse[-1]
        page.evaluate("WW.stage.gaze('camera',{follow:.6,blink:false,hold:7500});WW.stage._advance(1.35)")
        capture('unfiltered')
        after = page.evaluate('contact()')
        assert pose[0] != after[0], 'pen stopped writing during the cut'
        page.evaluate('turn.hide();turn.hide()')
        capture('back')
        assert page.evaluate('skin.geometry===healthy && !healthy.attributes.folded && iris.visible')
        assert page.evaluate("""hair.geometry===liveHair && !liveHair.attributes.wisp &&
            strips.every((x,i)=>liveHair.attributes.position.array[i]===x)""")
        assert page.evaluate('[body(),contact()]') == [before[0], after]
        values = page.evaluate("""()=>{const times=[];
          for(let n=0;n<5;n++){
            const start=performance.now();turn.show();
            const on=performance.now();turn.hide();
            times.push([on-start,performance.now()-on]);
          }
          return times;
        }""")
        print('Warm submit ms (show,hide)', [[round(t, 2) for t in pair] for pair in values])
        checks = page.evaluate("""async()=>{
          const {chaseGrip}=await import('/motions/motions/pen_grip.js');
          const {Vector3}=await import('three');
          const h=chaseGrip(WW.stage.rig),m=h.mesh,g=m.geometry;
          const digits=['thumb','index','mid','ring','little'];
          const vertices=Array.from(new Set(g.index.array));
          function sample(k){
            h.close(k);h.root.updateMatrixWorld(true);
            const distances=digits.map(()=>Infinity);
            for(const i of vertices){
              const name=m.skeleton.bones[g.attributes.skinIndex.getX(i)].name;
              const d=digits.findIndex(key=>name.startsWith(key));
              if(d<0)continue;
              const p=m.localToWorld(m.getVertexPosition(i,new Vector3()));
              distances[d]=Math.min(distances[d],Math.hypot(p.y,p.z));
            }
            return distances;
          }
          const result=[sample(0),sample(.65),sample(1)];
          if(!m.isSkinnedMesh||m.material.map!==[].concat(skin.material)[0].map)throw Error('wrong arm source');
          h.dispose();
          return result;
        }""")
        assert min(checks[0])>.007 and checks[1][2]<checks[1][4], checks
        assert all(.004<value<.0065 for value in checks[2]), checks
        page.evaluate('turn.show();turn.dispose()')
        assert page.evaluate("!WW.stage.rig.vrm.scene.getObjectByName('death-room-sockets')")
        assert not errors, errors
        browser.close()
        print('PASS death room, pose, restore, barrel contacts')


if __name__ == '__main__':
    run(Path(sys.argv[1]) if len(sys.argv)>1 else None)
