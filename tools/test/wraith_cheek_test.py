"""追逐版右颊实绘。把牙、颌骨、伤口和原口腔分色，按深度缓冲检查穿出及口角间隔。"""
from math import dist

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from wraith_browser import lab_browser


PROBE = r"""
window.checkCheek = async () => {
  const {grabBeats} = await import('/motions/motions/wraith-grab.js');
  const {rig}=actor,head=rig.pursuer.head,base=head.focus.parent;
  const skin=head.meshes.find(m=>m.name==='Face_00_SKIN');
  const iris=head.meshes.find(m=>m.name.startsWith('EyeIris'));
  function irisWidth(){
    const geo=iris.geometry;
    const posed=new T.Vector3();
    let min=Infinity,max=-Infinity;
    for(const i of geo.index.array){
      iris.getVertexPosition(i,posed);
      base.worldToLocal(iris.localToWorld(posed));
      if(posed.x>=0)continue;
      min=Math.min(min,posed.x);
      max=Math.max(max,posed.x);
    }
    return (max-min)*1000;
  }
  const mouth=head.meshes.find(m=>m.name.startsWith('FaceMouth'));
  const top=base.getObjectByName('upper-teeth'), bottom=base.getObjectByName('lower-teeth');
  const bone=base.getObjectByName('exposed-bone');
  // 正交投影固定在头骨坐标系。每毫米四像素，绕她本人的右脸看正面、侧面和仰角。
  const W=480,H=400;
  const target=new T.WebGLRenderTarget(W,H);
  const cam=new T.OrthographicCamera(-.060,.060,.050,-.050,.01,1);
  cam.layers.set(21);
  function mark(mesh,color){
    mesh.layers.set(21);
    mesh.material=new T.MeshBasicMaterial({color,side:T.DoubleSide});
  }
  // 保留几何、蒙皮和表情。两遍都画脸（红通道标记缺损）和口腔（绿）。
  // 第二遍加入上牙（品红）、下牙（蓝）和骨面（黄），判断它们分别从哪一处露出。
  mark(mouth,0x00ff00);
  mark(bone,0xffff00);
  // 骨片边沿残皮也要查穿出。把顶点色的绿色分量写入蓝通道，区分浅色骨面和深色残皮。
  bone.material.vertexColors=true;
  bone.material.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',
      'diffuseColor.rgb=vec3(1.,1.,min(.7,vColor.g));');
  };
  mark(top,0xff00ff);
  mark(bottom,0x0000ff);
  mark(skin,0x000000);
  skin.material.onBeforeCompile=sh=>{
    sh.vertexShader='attribute float erosion; varying float scar;\n'+sh.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nscar=erosion;');
    sh.fragmentShader='varying float scar;\n'+sh.fragmentShader.replace(
      '#include <opaque_fragment>','outgoingLight.r=scar; outgoingLight.b=.1;\n#include <opaque_fragment>');
  };
  renderer.setRenderTarget(target);
  renderer.setClearColor(0);
  function pixels(show){
    top.visible=bottom.visible=bone.visible=show;
    renderer.render(scene,cam);
    const rgba=new Uint8Array(4*W*H);
    renderer.readRenderTargetPixels(target,0,0,W,H,rgba);
    return rgba;
  }
  function measure(yaw,pitch){
    const axis=v(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const center=base.localToWorld(v(-.020,1.385,.057));
    const scale=base.getWorldScale(v()).x;
    cam.zoom=1/scale;
    cam.updateProjectionMatrix();
    cam.position.copy(center).addScaledVector(axis.applyQuaternion(base.getWorldQuaternion(cam.quaternion)),.4);
    cam.up.set(0,1,0).applyQuaternion(cam.quaternion);
    cam.lookAt(center);
    const face=pixels(false), jaw=pixels(true);
    let teeth=0,bare=0,lit=0,leaks=0,chin=0,gap=W,edge=H;
    for(let y=0;y<H;y++){
      let rim=-1,lip=W;
      for(let x=0;x<W;x++){
        const i=4*(y*W+x);
        if(face[i]>128){
          if(rim<0)rim=x;
          edge=Math.min(edge,y);
        }
        if(face[i+1]){
          // 口腔底在极端表情下可能从下巴钻出来。
          if(y<H/2-25*4)chin++;
          // 同一行里可能还会从颊洞内看到口腔。只取嘴中央那一段的左端。
          if(x>W*.54 && (x===W-1 || !face[i+5])){
            lip=x;
            while(lip>0 && face[4*(y*W+lip-1)+1])lip--;
          }
        }
        if(jaw[i+2]>220){
          // 牙只能从口腔里看到，即使腐蚀区内也不能出现。
          teeth++;
          if(!face[i+1])leaks++;
        }
        if(jaw[i+1] && jaw[i]){
          bare++;
          if(face[i]<128)leaks++;
          if(jaw[i+2]>12)lit++;
        }
      }
      if(rim>=0 && lip<W){
        // 从嘴里也能斜看到颊洞背面。量两孔之间连续的外皮，不把背壁误计为切口。
        let bridge=0,span=0;
        for(let x=rim;x<lip;x++){
          const i=4*(y*W+x);
          span=face[i+2] && face[i]<128 ? span+1 : 0;
          bridge=Math.max(bridge,span);
        }
        gap=Math.min(gap,bridge);
      }
    }
    return {teeth,bare,lit,leaks,chin,gap,edge};
  }
  const rows=[];
  function read(name){
    rig.root.updateMatrixWorld(true);
    const center=mesh=>{
      mesh.geometry.computeBoundingSphere();
      return base.worldToLocal(mesh.localToWorld(mesh.geometry.boundingSphere.center.clone())).multiplyScalar(1000).toArray();
    };
    const weight=key=>skin.morphTargetInfluences[skin.morphTargetDictionary['Face_Blendshape.'+key]];
    const views=[[0,0],[-.54,0],[-.34,-.55]].map(([yaw,pitch])=>measure(yaw,pitch));
    rows.push({name,views,iris:irisWidth(),grimace:skin.morphTargetInfluences[skin.morphTargetDictionary.Momo_Grimace],top:center(top),bottom:center(bottom),bone:center(bone),smile:weight('Momo_MTH_DetachedSmile_L'),
      eye:weight('Momo_EYE_Wide_R'),open:weight('Fcl_MTH_A')});
  }
  // 检查门齿在原绑姿下的范围，排除被颊面遮住的整排后牙。
  for(const teeth of [top,bottom]){
    teeth.geometry.computeBoundingBox();
    if(teeth.geometry.boundingBox.min.x<-.022)throw Error('牙列超出了门齿区');
  }
  choose('still');play(false);moveTo(0);
  head.update({eye:v(0,1.4,1),S:{},m:{},t:0});
  read('closed');
  for(const [clip,t] of [['offer',2.2],['heel',1.6],['whisper',1.1]]){
    choose(clip);play(false);moveTo(t);read(clip);
  }
  for(let n=1;n<=10;n++){
    head.update({eye:v(0,1.4,1),S:{},m:{},t:0,grabFace:{open:n/10,panic:1,smile:0,wide:1}});
    read('open'+n);
  }
  for(const rear of [false,true]){
    const cut=rear?1.95:.93, end=rear?2.10:1.08;
    const monster={x:0,y:0,z:0,speed:0,mode:'chase'};
    for(const t of [cut-.03,cut,(cut+end)/2,end]){
      monster.grip=grabBeats(t,rear);
      actor.pose(WW.action,{monster,px:0,py:0,pz:1},camera,1/30,t,1);
      read((rear?'rear':'front')+t.toFixed(3));
    }
  }
  // 普通张嘴不启用特写形态。另扫一遍变脸后的整个下颌行程，检查中途穿出口角的牙。
  for(let n=12;n<=60;n++){
    head.update({eye:v(0,1.4,1),S:{},m:{grip:{slam:1}},t:0,grabFace:{open:n/100,panic:1,smile:0,wide:1}});
    read('slam'+n);
  }
  renderer.setRenderTarget(null);
  target.dispose();
  return rows;
};
"""


def inspect(route):
    response = route.fetch()
    route.fulfill(response=response, body=response.text() + PROBE)


def check():
    errors = []
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        page = browser.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:500]) if m.type == "error" else None)
        page.route("**/preview/wraith/viewer.js*", inspect)
        page.goto(base + "/preview/wraith/?clip=still")
        page.wait_for_selector("#stage canvas[data-model=new]", timeout=90000)
        rows = page.evaluate("checkCheek()")
        page.close()
    assert not errors, errors
    closed, offer, heel, whisper = rows[:4]
    for row in rows:
        assert dist(row["top"], closed["top"]) < .01, row
        assert abs(dist(row["bone"], row["bottom"]) - dist(closed["bone"], closed["bottom"])) < .01, row
        for view in row["views"]:
            assert view["chin"] == view["leaks"] == 0, row
            assert 12 <= view["gap"] < 480, row  # 伤口到正常口角至少留 3 mm 皮肤
            # 每平方毫米 16 像素。限制整块投影面积和去掉暗边后浅色骨面的面积。
            assert view["bare"] <= 64*16 and view["lit"] <= 32*16, row
    assert min(v["lit"] for v in closed["views"]) >= 16, closed

    assert closed["open"] == 0 and closed["smile"] == 0
    assert min(offer["smile"], heel["smile"]) > .25
    assert whisper["open"] > .10 and whisper["bottom"][1] < closed["bottom"][1] - 1
    # 同一套头模从小到大张十档，牙弓向下后方走，颊缘也要受到牵拉。
    for a, b in zip([closed] + rows[4:13], rows[4:14]):
        assert b["bottom"][1] < a["bottom"][1] and b["bottom"][2] < a["bottom"][2], b
    for before, cut, mid, end in (rows[14:18], rows[18:22]):
        assert before["grimace"] == 0 and before["iris"] > 19
        assert all(r["grimace"] == 1 and 7 < r["iris"] < 12 for r in (cut, mid, end))
        assert before["smile"] > .5 and before["eye"] < .2
        assert cut["eye"] > .8 and cut["open"] < .10 and cut["views"][0]["teeth"] > 900
        assert before["bottom"][1] - end["bottom"][1] > 4
        assert before["views"][0]["edge"] > end["views"][0]["edge"] + 6
        assert cut["open"] < mid["open"] < end["open"]
        assert end["views"][0]["teeth"] > 100, end
    assert all(r["grimace"] == 1 for r in rows[22:])
    gap = min(view["gap"] for r in rows for view in r["views"])
    bone_areas = [v["lit"] / 16 for v in closed["views"]]
    print(f"闭口骨面投影（平方毫米） {bone_areas}")
    print(f"PASS · {len(rows)} 种表情 × 3 个角度 · 口角最窄间隔 {gap / 4:g} mm")


if __name__ == "__main__":
    check()
