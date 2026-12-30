import * as T from 'three';
import { towerWraith } from '/js/games/vr/tongzilou-wraith.js';
import { rebuild } from '/motions/models/pursuer/model.js';
import { joint } from '/motions/models/pursuer/wardrobe.js';
import { fixture } from '/motions/motions/pursuer-study.js';

const $=s=>document.querySelector(s);
const canvas=$('canvas'), scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1,.008,20);
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.16;
scene.background=new T.Color(0x343942);
const key=new T.DirectionalLight(0xfff2dc,2.7), rim=new T.DirectionalLight(0xb4cfed,2.3);
rim.position.set(1,1,-2);
key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
key.shadow.normalBias=.0012;
key.shadow.bias=-.00008;
Object.assign(key.shadow.camera,{left:-1,right:1,bottom:-1,top:1,near:.05,far:8});
key.shadow.camera.updateProjectionMatrix();
const ambient=new T.HemisphereLight(0xf1f6ff,0x8b7d72,1.25);
scene.add(key,key.target,rim,rim.target,ambient);
const floor=new T.Mesh(new T.PlaneGeometry(16,16),new T.ShadowMaterial({opacity:.6}));
floor.rotation.x=-Math.PI/2;
floor.receiveShadow=true;
scene.add(floor);
const actor=towerWraith(rebuild),rig=actor.rig;
scene.add(rig.root);
const materials=new Map(),gray=new T.MeshStandardMaterial({color:0x999792,roughness:.7,side:T.DoubleSide});
const distances={face:.74,abdomen:.72,body:3.86,elbow:.94,close:.26};
const defaults={view:'face',light:'neutral',pose:'neutral',reference:false,gray:false,hair:true,yaw:0,pitch:0,target:0,x:0,time:0,dt:0,direction:1};
let manual=false,started=false;
function point(name){
  return rig.ch.bones[rig.ch.boneIndexByName[name]].getWorldPosition(new T.Vector3());
}
// Keep the unedited source skin and its own inverse binds for inspection.
// Mirror the pose only, so a bad fit cannot also contaminate the reference.
const links=[],originalHair=[];
function prepareReference(){
  const {source,locks}=rig.pursuer;
  source.traverse(m=>{
    if(m.isSkinnedMesh){
      materials.set(m,m.material);
      m.castShadow=m.receiveShadow=true;
      m.frustumCulled=false;
      if(m.material.name.startsWith('Hair'))originalHair.push(m);
    }
    if(!m.isBone)return;
    let target=locks.mapping.get(m.name);
    if(!target&&/^J_(Bip|Adj)_/.test(m.name))target=rig.ch.bones[rig.ch.boneIndexByName[joint(m.name)]];
    if(target)links.push([m,target]);
  });
  source.visible=false;
  scene.add(source);
}
// Match the original UV seam pairs before posing. Measure their separation
// after skinning, and compare the crown and hair with the untouched VRM.
const seam=[],checks=[],a=new T.Vector3(),b=new T.Vector3();
function indexFit(){
  const originals={};
  rig.pursuer.source.traverse(m=>{if(m.isSkinnedMesh)originals[m.material.name]=m;});
  const body='Body_00_SKIN',face='Face_00_SKIN';
  const vertices=name=>new Set(originals[name].geometry.index.array);
  const pos=name=>originals[name].geometry.attributes.position;
  const cheeks=Array.from(vertices(face),i=>[i,new T.Vector3().fromBufferAttribute(pos(face),i)]);
  for(const i of vertices(body)){
    a.fromBufferAttribute(pos(body),i);
    if(a.y<1.35)continue;
    for(const [j,p] of cheeks)if(a.distanceToSquared(p)<1e-12)seam.push([i,j]);
  }
  for(const name of [body,face,'Hair_00_HAIR','HairBack_00_HAIR']){
    const candidate=rig.root.getObjectByName(name);
    const ids=Array.from(vertices(name)).filter(i=>pos(name).getY(i)>1.50);
    if(ids.length)checks.push({name,original:originals[name],candidate,ids});
  }
}
function measureFit(){
  const xyz=(mesh,i,v)=>mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
  const skin=rig.pursuer.parts.Body_00_SKIN,face=rig.root.getObjectByName('Face_00_SKIN');
  let gap=0;
  for(const [i,j] of seam)gap=Math.max(gap,xyz(skin,i,a).distanceTo(xyz(face,j,b)));
  const offsetMm={};
  for(const {name,original,candidate,ids} of checks){
    let delta=0;
    for(const i of ids)delta=Math.max(delta,xyz(original,i,a).distanceTo(xyz(candidate,i,b)));
    offsetMm[name]=delta*1000;
  }
  return {seamPairs:seam.length,seamMm:gap*1000,offsetMm};
}
function draw(params) {
  const p={...defaults,...params};
  const {view,light,x}=p;
  rig.pursuer.locks.group.visible=p.hair;
  for(const [mesh,normal] of materials)mesh.material=p.gray?gray:normal;
  const report=fixture(rig,p);
  rig.root.updateMatrixWorld(true);
  const {source}=rig.pursuer;
  rig.root.visible=!p.reference;
  source.visible=p.reference;
  if(p.reference){
    rig.ch.modelPivot.matrixWorld.decompose(source.position,source.quaternion,source.scale);
    for(const [original,bone] of links){
      original.quaternion.copy(bone.quaternion);
      if(original.name==='J_Bip_C_Hips')original.position.copy(bone.position);
    }
    for(const mesh of originalHair)mesh.visible=p.hair;
  }
  const eye=rig.pursuer.head.focus.getWorldPosition(new T.Vector3());
  const belly=rig.pursuer.parts.abdomen;
  const center=view==='body'?new T.Vector3(x,rig.standingHeightM/2,0):
    view==='abdomen'?belly.getVertexPosition(belly.userData.center,new T.Vector3()).applyMatrix4(belly.matrixWorld):
    view==='elbow'?point('lowerArmL').lerp(point('handL'),.28):
    eye.clone().add(new T.Vector3(0,view==='face'?-.004:-.011,view==='face'?-.074:-.018));
  const dist=p.distance??distances[view];
  const orbit=new T.Spherical(dist,Math.PI/2+T.MathUtils.degToRad(p.pitch),T.MathUtils.degToRad(p.yaw));
  const off=new T.Vector3().setFromSpherical(orbit);
  camera.position.copy(center).add(off);
  camera.aspect=canvas.width/canvas.height;
  camera.fov=30;
  camera.updateProjectionMatrix();
  camera.lookAt(center);
  const k=light==='neutral'?-.72:light==='left'?-3:3;
  key.target.position.set(x,1,0);rim.target.position.copy(key.target.position);
  key.position.set(x+k,light==='neutral'?2.35:1.8,light==='neutral'?2.25:.65);
  rim.position.set(x+1,2,-2);
  ambient.intensity=light==='neutral'?1.32:.78;
  renderer.render(scene,camera);
  const tips=rig.pursuer.locks.tips
    .map(b=>b.getWorldPosition(new T.Vector3()).toArray());
  const result={reference:source.visible,...report,tips,eyes:rig.pursuer.head.read(),camera:camera.position.toArray(),focus:eye.toArray(),
    bones:Object.fromEntries(['head','upperArmL','lowerArmL','handL','handR','footL','footR'].map(n=>[n,point(n).toArray()]))};
  if(manual&&p.reference)result.fit=measureFit();
  if(manual&&view==='abdomen'&&!p.reference){
    const shirt=rig.pursuer.parts.Tops_01_CLOTH;
    const count=belly.userData.rimCount,offset=shirt.geometry.attributes.position.count-count;
    let maxGap=0;
    for(let i=0;i<count;i++){
      shirt.getVertexPosition(offset+i,a).applyMatrix4(shirt.matrixWorld);
      belly.getVertexPosition(i,b).applyMatrix4(belly.matrixWorld);
      maxGap=Math.max(maxGap,a.distanceTo(b));
    }
    result.tear={pairs:count,maxGapMm:maxGap*1000};
  }
  if(p.reset&&view==='body'&&p.pose==='neutral'){
    const box=new T.Box3().setFromObject(rig.root,true);
    result.bounds=[box.min.toArray(),box.max.toArray()];
  }
  return result;
}

const state={...defaults,pose:'idle',reset:true};
let paused=false,gaze=false,zoom=1,clock=0;
function showControls(){
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===state.view);
  for(const id of ['hair','gray','gaze'])$('#'+id).setAttribute('aria-pressed',id==='gaze'?gaze:state[id]);
  $('#pause').textContent=paused?'播放':'暂停';
  $('#pose').value=state.pose;$('#light').value=state.light;
}
function refresh(){
  if(!started||manual)return;
  const distance=distances[state.view]*zoom;
  draw({...state,distance:distance*Math.max(1,.87*canvas.height/canvas.width)});
  state.reset=false;
}
function loop(ms){
  if(manual)return;
  const dt=Math.min(.05,Math.max(0,(ms-clock)/1000));
  clock=ms;
  if(!paused&&(gaze||!['neutral','idle'].includes(state.pose))){
    state.dt=dt;
    state.time+=dt;
    if(state.time>3){state.time=0;state.reset=true;}
    state.target=gaze?Math.sin(state.time*Math.PI*2/3):0;
    refresh();
    state.dt=0;
  }
  requestAnimationFrame(loop);
}
function resetTime(){state.time=0;state.reset=true;state.target=0;showControls();refresh();}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{
  Object.assign(state,{view:b.dataset.view,yaw:0,pitch:0});zoom=1;showControls();refresh();
};
for(const id of ['gray','hair','reference'])$('#'+id).onclick=()=>{state[id]=!state[id];showControls();refresh();};
$('#up').onclick=()=>{
  Object.assign(state,{view:'face',pitch:63,yaw:0});zoom=1;showControls();refresh();
};
$('#pose').onchange=e=>{state.pose=e.target.value;paused=false;resetTime();};
$('#light').onchange=e=>{state.light=e.target.value;refresh();};
$('#pause').onclick=()=>{paused=!paused;showControls();};
$('#gaze').onclick=()=>{gaze=!gaze;paused=false;resetTime();};
$('#home').onclick=()=>{Object.assign(state,defaults,{pose:'idle'});zoom=1;gaze=paused=false;resetTime();};
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  state.yaw-=e.movementX*.4;
  state.pitch=T.MathUtils.clamp(state.pitch-e.movementY*.35,-65,65);
  refresh();
};
canvas.onwheel=e=>{zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.44,2.2);refresh();};
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight,false);refresh();});
window.study={
  ready:actor.ready().then(()=>{
    rig.root.traverse(m=>{if(m.isMesh)materials.set(m,m.material);});
    prepareReference();indexFit();
    started=true;showControls();refresh();$('#status').remove();requestAnimationFrame(loop);
  }).catch(e=>{$('#status').textContent=e.message;throw e;}),
  frame(p){manual=true;return draw(p);}
};
