"""第四层八米走廊。同一脚步、机位和声控灯，保留原图和灰模供人工复核。
python3 -B tools/test/tower_bay_test.py /tmp/bay
"""
import argparse
import base64
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from wraith_browser import lab_browser


def probe(route):
    response = route.fetch()
    marker = "window.tongzilouLab = {"
    assert response.text().count(marker) == 1
    route.fulfill(response=response, body=response.text().replace(marker, """
      window.bay = {state, camera, scene, renderer, renderFrame, stepSimulation, voiceLights, roomsList,
        clay: new THREE.MeshStandardMaterial({color:0x999999,roughness:.82})};
    """ + marker))


STRUCTURE = """async () => {
  const T=await import('three');
  const {roomsList,scene}=bay;
  scene.updateMatrixWorld(true);
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const dials=new Set();
  for(const {code,doorPivot:p,examFlyer:paper,redBasin:b} of roomsList){
    const group=p.parent;
    const wall=group.children.find(o=>o.material?.map?.image?.src?.includes('tongzilou_dado_diff'));
    const {position:v,uv}=wall.geometry.attributes;
    for(let i=0;i<v.count;i++)
      check(Math.abs(uv.getY(i)-v.getY(i)/2.74)<1e-6,code+' 门楣墙裙');
    const leaf=p.children.find(o=>o.material?.vertexColors && o.material.bumpMap);
    leaf.geometry.computeBoundingBox();
    check(leaf.geometry.boundingBox.getSize(new T.Vector3()).z>.012,code+' 门心深度');
    // 四角沿纸面法向退回门板，纸边也必须有支撑。全程跟随门轴。
    check(paper.parent===p,code+' 传单父节点');
    const corner=paper.geometry.attributes.position;
    for(let i=0;i<corner.count;i++){
      const point=new T.Vector3().fromBufferAttribute(corner,i).applyMatrix4(paper.matrixWorld);
      const dir=new T.Vector3(0,0,-1).transformDirection(paper.matrixWorld);
      const hit=new T.Raycaster(point,dir,0,.003).intersectObject(leaf);
      check(hit.length && hit[0].distance>.0001,code+' 传单离开门心');
    }
    const meter=group.children.find(o=>o.isMesh && o.children.some(m=>m.material?.alphaTest===.5));
    const dial=meter.children.find(m=>m.material.alphaTest===.5);
    dials.add(Array.from(dial.geometry.attributes.uv.array).join(','));
    const ray=new T.Raycaster(b.localToWorld(new T.Vector3(0,.25,0)),new T.Vector3(0,-1,0));
    const basin=ray.intersectObject(b,true);
    check(basin.length>=2 && basin[0].distance>.18 && basin.at(-1).distance>.22,code+' 盆腔');
  }
  check(dials.size===96,'电表重复');
  let low=0,lines=0;
  scene.traverse(o=>{
    if(o.geometry?.type!=='TubeGeometry')return;
    const points=o.geometry.parameters.path.points;
    if(!points || Math.abs(points[0].z-points.at(-1).z)<1.79)return;
    if(o.geometry.parameters.radius===.0032 && points[0].y>3.2 && points[0].y<5.5){
      // 二楼五道低绳。按实际网格下沿检查，跳步最高发顶约 2.032 米。
      const bottom=new T.Box3().setFromObject(o,true).min.y-3.2;
      check(bottom>2.05,'晾衣绳与跳步发顶相交 '+points[0].x);
      lines++;
    }
    for(const {x,y} of [points[0],points.at(-1)]){
      if(Math.abs(Math.abs(x)-4.2)<.57 && Math.abs(y-5.35)<.2){
        check(y>3.2+2.16,'晾衣绳端点落在门扇上');
        low++;
      }
    }
  });
  check(low===4 && lines===5,'二楼两道门头和五根低绳');
  return {dials:dials.size,anchors:low};
}"""


SETUP = """async () => {
  const l = tongzilouLab, {state:s, renderer:r, voiceLights, roomsList, stepSimulation} = bay;
  await l.whenAssetsReady();
  l.applyPreset('monster_chase');
  l.setWraith({active:false});
  let tick=0;
  const yaw=-Math.PI/2;
  bay.stand=(x,angle=yaw,pitch=-.08,z=0)=>{
    Object.assign(s,{floor:4,px:x,pz:z,py:9.6,zone:'corridor',yaw:angle,prevYaw:angle,pitch,prevPitch:pitch});
  };
  bay.advance=(n,input={})=>{
    for(let i=0;i<n;i++)stepSimulation(1/60,++tick/60,input);
  };
  bay.stand(-15.5);
  bay.advance(380);
  r.info.autoReset=false;
  const gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {rooms:roomsList.length,gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    size:[innerWidth,innerHeight],exposure:r.toneMappingExposure};
}"""

CAPTURE = """([cmd,gray])=>{
  const {scene,clay,state:s,renderer:r,camera,renderFrame,advance,stand}=bay;
  const l=tongzilouLab;
  switch(cmd){
    case 'lit': l.sound(11);advance(30); break;
    case 'edge': stand(-13.3,-.89,.16,.27); advance(8);break;
    case 'door': stand(-12.23,-.33,.08,.52);advance(8);break;
    case 'pipes':stand(-16.46,-1.34,.38,.22);advance(8);break;
    case 'ajar': l.openDoor('0413',.71); advance(2);break;
    case 'open': l.openDoor('0413',1.34); advance(2);break;
    case 'back': l.openDoor('0413',0);stand(-7.5,Math.PI/2);advance(14);break;
    case 'out':stand(-15.5);advance(440);break;
    case 'pair':
      stand(-15.5);s.floor=2;s.py=3.2;
      l.sound(11);advance(34);break;
  }
  if(gray)scene.overrideMaterial=clay;
  r.info.reset();renderFrame();
  scene.overrideMaterial=null;
  if(r.getContext().isContextLost() || s.grabbed || s.floor!==(cmd==='pair'?2:4))throw Error('场景中断');
  return {camera:camera.position.toArray(),direction:camera.quaternion.toArray(),
    lamps:l.lampStates().filter(a=>a.intensity>1).map(a=>a.x),
    calls:r.info.render.calls,triangles:r.info.render.triangles,
    png:r.domElement.toDataURL().split(',')[1]};
}"""


def run(page, base, out):
    page.set_default_timeout(180000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:240]) if m.type == "error" else None)
    page.route("**/dev/tongzilou.html?*", probe)
    if os.getenv("MOMO_TEST_CHROME"):
        page.route("**/*.mp3*", lambda route: route.fulfill(response=route.fetch()))
    page.goto(base + "/dev/tongzilou.html?dev&paused=1&seed=77&room=0411&exited=27")
    page.wait_for_function("!!window.tongzilouLab")
    page.mouse.click(190, 175)
    info = page.evaluate(SETUP)
    print(info, flush=True)
    assert info["rooms"] == 96
    for name in ["dark", "lit", "gray", "pipes", "edge", "door", "door-gray", "ajar", "open", "back", "out", "pair"]:
        row = page.evaluate(CAPTURE, [name, name.endswith("gray")])
        (out / (name+".png")).write_bytes(base64.b64decode(row.pop("png")))
        info[name] = row
        print(name, row["lamps"], row["calls"], row["triangles"], flush=True)
    info["structure"] = page.evaluate(STRUCTURE)
    (out / "views.json").write_text(json.dumps(info, indent=2))
    assert not errors, errors
    assert not info["dark"]["lamps"] and not info["out"]["lamps"]
    assert info["lit"]["lamps"] == [-13.5]  # 四楼内侧是坏灯，火花已经熄灭
    assert sorted(info["pair"]["lamps"]) == [-13.5, -5.5]
    assert info["lit"]["camera"] == info["gray"]["camera"]
    assert info["door"]["direction"] == info["door-gray"]["direction"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--baseline", type=Path, help="同机位改前的 views.json")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        run(browser.new_page(viewport={"width":1080,"height":666}), base, args.out)
    if args.baseline:
        old = json.loads(args.baseline.read_text())
        new = json.loads((args.out / "views.json").read_text())
        for field in ["gpu", "size", "exposure"]:
            assert old[field] == new[field], field
        for view, row in old.items():
            if not isinstance(row, dict) or "camera" not in row:
                continue
            for field in ["camera", "direction", "lamps"]:
                assert row[field] == new[view][field], (view, field)
            for field in ["calls", "triangles"]:
                assert new[view][field] <= 1.2 * row[field], (view, field)
