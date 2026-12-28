// G0 原版与 watcher 都用实际加载器，取点在绑定姿势和最终蒙皮上做。
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VRMLoaderPlugin} from '@pixiv/three-vrm';
import {MOMO_MODEL_URL} from '/js/character-model.js';
import {towerWraith} from '/js/games/vr/tongzilou-wraith.js';

const hair = {hairFrontR:1, hairFrontC:3, hairFrontL:4, hairSideL:5, hairBackL:6,
              hairBackC:7, hairBackR:8, hairSideR:10};
const v = () => new T.Vector3();
const pos = b => b.getWorldPosition(v());
const rot = b => b.getWorldQuaternion(new T.Quaternion()).normalize();
const diff = (a,b) => Math.max(...a.map((n,i) => Math.abs(n-b[i])));
const xyz = (mesh,i) => mesh.localToWorld(mesh.getVertexPosition(i, v()));
const span = points => new T.Box3().setFromPoints(points);
const centre = points => span(points).getCenter(v());

function semantic(name) {
  const m = name.match(/^(.+?)([123])?([LR])$/);
  if (!m) return name;
  const [,bone,n,side] = m;
  const stem = bone === 'mid' ? 'Middle' : bone[0].toUpperCase()+bone.slice(1);
  const suffix = bone === 'thumb' ? ['Metacarpal','Proximal','Distal'] : ['Proximal','Intermediate','Distal'];
  return (side === 'L' ? 'left' : 'right') + stem + (n ? suffix[n-1] : '');
}

function measure(mesh, bones) {
  const points = name => Array.from(new Set(mesh[name].geometry.index.array), i => xyz(mesh[name],i));
  const body = points('Body_00_SKIN'), face = points('Face_00_SKIN');
  const brow = points('FaceBrow_00_FACE'), iris = points('EyeIris_00_EYE');
  // 以原顶点所属侧分组，转头后右眼的一部分也可能落到 +X。
  const irisIndices=[...new Set(mesh.EyeIris_00_EYE.geometry.index.array)];
  const [eyeL,eyeR] = [1,-1].map(s => centre(iris.filter((p,i) =>
    mesh.EyeIris_00_EYE.geometry.attributes.position.getX(irisIndices[i])*s>0)));
  const chin = face.reduce((a,b) => a.y < b.y ? a : b);
  const top = span(points('Hair_00_HAIR')).max.y;
  const sole = span(body).min.y, shoe = span(points('Shoes_01_CLOTH')).min.y;
  const eyeY = centre(iris).y, browY = centre(brow).y;
  return {
    top, shoe, sole, shodHeight:top-shoe, barefootHeight:top-sole,
    shoulderWidth:pos(bones.upperArmL).distanceTo(pos(bones.upperArmR)),
    eyePivots:pos(bones.eyeL).distanceTo(pos(bones.eyeR)),
    irisCentres:[eyeL,eyeR], irisSpacing:eyeL.distanceTo(eyeR), chin, browY,
    browToEyeOverEyeToChin:(browY-eyeY)/(eyeY-chin.y),
    bangsCentre:pos(bones.hairFrontC), bangsEnd:pos(bones.hairFrontC.children[0].children[0]),
  };
}

// 从正面找额头露肤的最高点，毫米格采样。发骨原点本身不在分缝处。
function parting(mesh) {
  const ray = new T.Raycaster();
  const targets=[mesh.Face_00_SKIN,mesh.Hair_00_HAIR,mesh.HairBack_00_HAIR].map(obj=>{
    // 静止蒙皮只取一次，射线只检测经过前额的三角形。
    const points=Array.from({length:obj.geometry.attributes.position.count},(_,i)=>xyz(obj,i));
    const indices=[], source=obj.geometry.index.array;
    for(let i=0;i<source.length;i+=3) {
      const tri=[source[i],source[i+1],source[i+2]];
      const {min,max}=span(tri.map(j=>points[j]));
      if(max.z>0 && max.y>1.49 && min.y<1.56 && min.x<.05 && max.x>-.05) indices.push(...tri);
    }
    const geo=new T.BufferGeometry().setFromPoints(points).setIndex(indices);
    return new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
  });
  for (let y=1560;y>=1490;y--) {
    for(let x=-50;x<=50;x++) {
      ray.set(new T.Vector3(x/1000,y/1000,1),new T.Vector3(0,0,-1));
      const [hit]=ray.intersectObjects(targets,false);
      if(hit?.object===targets[0]) return hit.point;
    }
  }
  throw new Error('forehead not visible');
}

// 下标对应各自 glTF primitive，保留 UV 接缝的同位置不同点。
function boundaries(mesh) {
  function sample(name, i) {
    const obj=mesh[name], a=obj.geometry.attributes;
    const weights={};
    for(let j=0;j<4;j++) {
      const weight=a.skinWeight.getComponent(i,j);
      if(weight) weights[obj.skeleton.bones[a.skinIndex.getComponent(i,j)].name]=weight;
    }
    return {i, position:v().fromBufferAttribute(a.position,i), weights};
  }
  const body='Body_00_SKIN', face='Face_00_SKIN';
  const faceVertices = Array.from(new Set(mesh[face].geometry.index.array), i => sample(face,i));
  const seam=[];
  for (const i of new Set(mesh[body].geometry.index.array)) {
    const a=sample(body,i);
    if (a.position.y<1.35) continue;
    for (const b of faceVertices)
      if(a.position.distanceTo(b.position)<1e-6) seam.push({body:a,face:b});
  }
  const leftArm=[39,44,49,61,316,321,338,332,331,336,335,339,284].map(i=>sample(body,i));
  // T 姿掌心朝下。取掌根中线附近的最低点，保留原顶点供后续复核。
  const vertices=Array.from(new Set(mesh[body].geometry.index.array), i=>({i,p:xyz(mesh[body],i)}));
  const palmR=vertices.filter(({p})=>p.x<-.555 && p.x>-.58 && Math.abs(p.z+.025)<.012)
    .reduce((a,b)=>a.p.y<b.p.y?a:b);
  const wristL=span(vertices.filter(({p})=>Math.abs(p.x-.543)<.01).map(v=>v.p));
  const backL=span(vertices.filter(({p})=>p.x>.553 && p.x<.61 && p.y>=1.274).map(v=>v.p));
  return {seam,leftArm,palmR,wristL,backL};
}

export async function probe() {
  const loader=new GLTFLoader().register(parser=>new VRMLoaderPlugin(parser));
  const {scene, parser, userData:{vrm}}=await loader.loadAsync(MOMO_MODEL_URL);
  const actors=towerWraith();
  await actors.ready();
  const ch=actors.decoy(), monster=actors.rig.ch;
  const {nodes,extensions,skins}=parser.json, human=extensions.VRMC_vrm.humanoid.humanBones;
  const mesh={}, failures=[];
  const check=(condition,message)=>{ if(!condition) failures.push(message); };
  scene.traverse(obj=>{
    if(obj.isSkinnedMesh) {
      obj.frustumCulled=false;
      mesh[[].concat(obj.material)[0].name]=obj;
    }
  });
  scene.updateMatrixWorld(true);
  ch.root.updateMatrixWorld(true);
  monster.root.updateMatrixWorld(true);
  const original={}, watcher={}, mapping=[], controls={};
  for (const [i,b] of ch.bones.entries()) {
    const key=semantic(b.name);
    const id = b.name==='root' ? nodes.findIndex(n=>n.name==='Root') :
      hair[b.name] ? nodes.findIndex(n=>n.name==='J_Sec_Hair1_'+String(hair[b.name]).padStart(2,'0')) :
      human[key].node;
    const a = await parser.getDependency('node',id);
    original[b.name]=a;
    watcher[b.name]=b;
    if(human[key]) controls[b.name]=vrm.humanoid.getNormalizedBoneNode(key);
    const drift=pos(a).distanceTo(pos(b)), angle=rot(a).angleTo(rot(b));
    check(drift<1e-5 && angle<1e-5,b.name+' bind mismatch');
    if(i) check(a.parent===original[b.parent.name], b.name+' parent mismatch');
    mapping.push({name:b.name, id, source:a.name, semantic:human[key] ? key : null,
      parent:i ? b.parent.name : null, sourceParent:a.parent.name, sourceQ:a.quaternion.toArray(),
      watcherQ:b.quaternion.toArray(), sourceWorld:pos(a), watcherWorld:pos(b),
      length:a.position.length(), watcherLength:b.position.length(), worldQ:rot(a).toArray(),
      inverse:ch.skeleton.boneInverses[i].toArray(), drift, angle, assembledWorld:pos(monster.bones[i])});
  }
  const inverseBinds=[];
  for (const [index,skin] of skins.entries()) {
    const accessor=await parser.getDependency('accessor',skin.inverseBindMatrices);
    const object=await parser.getDependency('node',nodes.findIndex(n=>n.skin===index));
    const bound=[];
    object.traverse(o=>{ if(o.isSkinnedMesh) bound.push(o); });
    check(bound.length>0,'empty skin '+index);
    const joints=[];
    for (const [i,id] of skin.joints.entries()) {
      const node=await parser.getDependency('node',id);
      const inverse=new T.Matrix4().fromArray(accessor.array,i*16);
      const delta=diff(inverse.clone().multiply(node.matrixWorld).elements,new T.Matrix4().elements);
      // 源 VRM 的辅助骨存在绑定补偿。对照文件原值检查，另存补偿量。
      for(const obj of bound) {
        check(obj.skeleton.bones[i]===node && obj.skeleton.boneInverses[i].equals(inverse),
          node.name+' inverse bind '+obj.name);
      }
      joints.push({id,name:node.name,parent:node.parent.name,world:pos(node),
        q:node.quaternion.toArray(),inverse:inverse.toArray(),delta});
    }
    inverseBinds.push({accessor:skin.inverseBindMatrices,joints});
  }
  const springs=[];
  for (const spring of extensions.VRMC_springBone.springs) {
    const joints=[];
    for (const {node} of spring.joints) {
      const bone=await parser.getDependency('node',node);
      joints.push({node,name:bone.name,world:pos(bone)});
    }
    springs.push({name:spring.name,joints});
  }

  const measurements=measure(mesh,original), seams=boundaries(mesh);
  measurements.parting=parting(mesh);
  check(mapping.length===63 && Object.keys(controls).length===54,'incomplete skeleton');
  check(measurements.shodHeight>1.61 && measurements.shodHeight<1.62,'scale');
  check(seams.seam.length>=58,'missing neck seam');
  const poses={bind:{},left:{upperArmL:[0,0,.82]},right:{upperArmR:[0,0,-.82]},
    eyes:{eyeL:[0,.16,0],eyeR:[0,.16,0]},head:{head:[0,.4,0]},
    knees:{lowerLegL:[.55,0,0],lowerLegR:[.55,0,0]}};
  function apply(angles) {
    vrm.humanoid.resetNormalizedPose();
    for(const [name,bone] of Object.entries(controls)) {
      const euler=angles[name] || [0,0,0];
      bone.rotation.set(...euler);
      ch.setBoneCharEuler(name,...euler);
    }
    vrm.humanoid.update();
    vrm.nodeConstraintManager?.update();
    scene.updateMatrixWorld(true);
    ch.root.updateMatrixWorld(true);
  }
  const matrices=()=>[...Object.values(original),...ch.bones].flatMap(b=>b.matrixWorld.elements);
  const traces={};
  apply(poses.bind);
  const rest=matrices();
  const vertices=()=>Object.values(mesh).flatMap(m=>
    Array.from(new Set(m.geometry.index.array),i=>xyz(m,i).toArray()).flat());
  const neutral=vertices();
  for(const [name,angles] of Object.entries(poses)) {
    apply(angles);
    let distance=0, angle=0, scale=0;
    for (const [key,a] of Object.entries(original)) {
      const b=watcher[key];
      distance=Math.max(distance,pos(a).distanceTo(pos(b)));
      angle=Math.max(angle,rot(a).angleTo(rot(b)));
      scale=Math.max(scale,...[a,b].map(bone=>bone.getWorldScale(v()).distanceTo(v().setScalar(1))));
    }
    const neckGap=Math.max(...seams.seam.map(({body,face})=>
      xyz(mesh.Body_00_SKIN,body.i).distanceTo(xyz(mesh.Face_00_SKIN,face.i))));
    const armGap=xyz(mesh.Body_00_SKIN,39).distanceTo(xyz(mesh.Body_00_SKIN,284));
    const palmR=xyz(mesh.Body_00_SKIN,seams.palmR.i);
    const points=Object.fromEntries(Object.entries(original).map(([k,b])=>[k,pos(b)]));
    const iris=measure(mesh,original).irisCentres;
    const skin = [1,-1].map(s=>xyz(mesh.Body_00_SKIN,
      mesh.Body_00_SKIN.geometry.index.array.find(i=>mesh.Body_00_SKIN.geometry.attributes.position.getX(i)*s>.66)));
    const forward = v().set(0,0,1).applyQuaternion(rot(original.eyeL));
    apply(poses.bind);
    const reset=diff(rest,matrices());
    const skinReset=diff(neutral,vertices());
    traces[name]={angles,points,iris,skin,palmR,forward,distance,angle,scale,neckGap,armGap,reset,skinReset};
    check(skinReset<1e-7,name+' vertex drift');
    check(distance<1e-5 && angle<1e-5 && scale<1e-5 && reset<1e-7,name+' pose or reset');
    check(neckGap<.0001 && armGap<1e-7,name+' skin seam');
  }
  for(const [i,side] of ['L','R'].entries()) {
    const raised=traces[i?'right':'left'], other=traces[i?'left':'right'];
    const hand='hand'+side;
    check(raised.points[hand].y>1.56 && raised.skin[i].y>1.65 && other.skin[i].distanceTo(traces.bind.skin[i])<1e-6,hand);
    check(traces.eyes.iris[i].x>traces.bind.iris[i].x+.006,'iris '+side);
    check(traces.knees.points['foot'+side].z<-.2,'knee '+side);
  }
  check(traces.head.forward.x>.38 && traces.head.points.eyeL.z<traces.bind.points.eyeL.z,'head yaw');
  check(traces.right.palmR.y>1.56 && traces.left.palmR.distanceTo(traces.bind.palmR)<1e-6,'right palm');

  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(innerWidth,innerHeight);
  document.body.append(renderer.domElement);
  const studio=new T.Scene();
  studio.background=new T.Color(0x959ca5);
  const key=new T.DirectionalLight(0xfff6e8,1.65);
  key.position.set(2,3,4);
  studio.add(scene,key,new T.HemisphereLight(0xffffff,0xbbc4d0,1.65));
  const shots={};
  for(const [name,yaw] of Object.entries({front:0,left:90,right:-90,back:180})) {
    shots[name]={pose:'bind',yaw,height:1.75,y:.805};
    shots['face-'+name]={pose:'bind',yaw,height:.4,y:1.435};
  }
  for(const pose of ['left','right']) shots['raise-'+pose]={pose,yaw:0,height:2,y:.92};
  shots.eyes={...shots['face-front'],pose:'eyes'};
  shots.head={...shots['face-front'],pose:'head'};
  shots.knees={...shots.left,pose:'knees'};
  shots.reset={...shots.front};
  window.renderShot=name=>{
    const {height,y,yaw,pose}=shots[name], h=height/2, w=h*innerWidth/innerHeight;
    const camera=new T.OrthographicCamera(-w,w,h,-h,.1,8);
    camera.position.set(3*Math.sin(yaw*Math.PI/180),y,3*Math.cos(yaw*Math.PI/180));
    camera.lookAt(0,y,0);
    apply(poses[pose]);
    renderer.render(studio,camera);
  };
  const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
  const device={renderer:gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    three:T.REVISION,width:innerWidth,height:innerHeight,dpr:devicePixelRatio};
  return {device,shots,meta:extensions.VRMC_vrm.meta,measurements,mapping,inverseBinds,
    springs,seams,traces,failures};
}
