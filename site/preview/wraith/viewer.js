import * as T from 'three';
import { driveWraith } from '/motions/motions/wraith.js';
import { loadVRM } from '/js/games/vr/engine.js';
import { MOMO_WRAITH_MODEL_URL } from '/js/character-model.js';
import { skeleton, createDoorActor } from '/js/behind.js';

const $ = s => document.querySelector(s);
const canvas = $('canvas'), scene = new T.Scene(), camera = new T.PerspectiveCamera(31,1,.012,40);
const v = (x,y,z) => new T.Vector3(x,y,z);
const clamp = T.MathUtils.clamp;
const clips = [
  ['chase','走廊追身',5],
  ['lift','抬头盯人',5], ['still','垂头静立',4], ['glide','掠地碎步',6], ['sidle','侧身斜行',6],
  ['rush','俯冲疾行',4], ['drag','跛脚拖行',6], ['peek','门边探头',5],
  ['crawl','爬楼梯',5], ['whisper','贴耳低语',4], ['lunge','迎面扑抓',2],
];
const params = new URLSearchParams(location.search);
const models = new Map();
let renderer,actor,model,clip,duration,view,light,playing=true,orbit=false,time=0,drawn=-1,loading=false;
let yaw=0, pitch=0, scale=1, target=v(0,1,0);
const hemisphere=new T.HemisphereLight(0xe2f3ff,0x94897a);
scene.add(hemisphere);
function lamp(color,x,y,z) {
  const l = new T.DirectionalLight(color);
  l.position.set(x,y,z);
  scene.add(l);
  return l;
}
const key=lamp(0xfff3e3,-2,3,3), edge=lamp(0xcaf3ff,1.8,2,-2.4), blue=lamp(0x99bddd,-.7,-.6,2);
const floor = new T.Group();
const grid = new T.GridHelper(16,80,0x819692,0x819692);
grid.material.transparent=true;
grid.material.opacity=.13;
floor.add(grid);
const shade = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.0,.02,.02,.72*(1.-smoothstep(.0,1.,length(p))));}'
}));
shade.rotation.x=-Math.PI/2;
shade.scale.set(.52,.68,1);
floor.add(shade);
scene.add(floor);
const wall=new T.Mesh(new T.BoxGeometry(1.5,3,.08),new T.MeshStandardMaterial({color:0x283331,roughness:1}));
wall.position.set(-.55,1.32,.29);
scene.add(wall);

function select(attr,val) {
  for (const b of document.querySelectorAll('[data-'+attr+']')) b.setAttribute('aria-pressed',b.dataset[attr]===val);
  params.set(attr,val);
  history.replaceState(null,'','?'+params);
}
function illumination(id) {
  light=id;
  select('light',id);
  const dark=id==='night';
  $('#stage').classList.toggle('night',dark);
  [hemisphere.intensity,key.intensity,edge.intensity,blue.intensity]=dark?[.23,.08,1.45,.82]:[1.32,1.86,2.9,.43];
}
function frame(id) {
  view=id;
  select('view',id);
  scale=1;
  pitch=clip==='crawl' && id==='full' ? .49 : id==='full' ? .045 : 0;
  yaw=clip==='crawl' && id==='full' ? .86 : 0;
}
function choose(id) {
  [clip,,duration]=clips.find(c=>c[0]===id);
  select('clip',clip);
  floor.rotation.x=clip==='crawl'?-Math.atan(.46):0;
  $('#seek').max=duration;
  time=0;
  drawn=-1;
  play(true);
  if(view==='full') frame(view);
}
function play(active) {
  playing=active;
  $('#play').textContent=playing?'Ⅱ':'▶';
  $('#play').setAttribute('aria-label',playing?'暂停':'播放');
}
function spin(active) {
  orbit=active;
  $('#rotate').setAttribute('aria-pressed',active);
}

// 原版有 25 MB。按段读取，切换网络时只需重取中断的那一段。
async function original() {
  const size=1024*1024;
  async function read(start,end) {
    for(let attempt=0;;attempt++) {
      try {
        const res=await fetch(MOMO_WRAITH_MODEL_URL,{headers:{Range:'bytes='+start+'-'+end}});
        if(!res.ok) throw Error('模型读取失败 '+res.status);
        const data=await res.arrayBuffer();
        if(res.status===200 && !start) return {data,total:data.byteLength};
        const range=res.headers.get('Content-Range');
        if(!range?.startsWith('bytes '+start+'-'+end+'/') || data.byteLength!==end-start+1)
          throw Error('模型分段不完整');
        return {data,total:Number(range.split('/')[1])};
      } catch(e) {
        if(attempt===2) throw e;
        await new Promise(resolve=>setTimeout(resolve,400*(attempt+1)));
      }
    }
  }
  const first=await read(0,size-1);
  const parts=[first.data];
  let next=1,loaded=first.data.byteLength;
  async function worker() {
    while(next*size<first.total) {
      const i=next++;
      parts[i]=(await read(i*size,Math.min(first.total,(i+1)*size)-1)).data;
      loaded+=parts[i].byteLength;
      $('#loading').textContent='正在加载原版模型 · '+Math.round(100*loaded/first.total)+'%';
    }
  }
  await Promise.all([worker(),worker(),worker(),worker()]);
  const url=URL.createObjectURL(new Blob(parts,{type:'model/gltf-binary'}));
  try {
    return await loadVRM({hd:true,disposers:[],ps1ify(){}},url+'#momo-wraith.vrm',{pbr:true});
  } finally { URL.revokeObjectURL(url); }
}

async function create(id) {
  if(id!=='vrm') {
    const {towerWraith}=await import('/js/games/vr/tongzilou-wraith.js');
    const tower=towerWraith();
    await tower.ready();
    return tower;
  }
  const vrm=await original();
  const rig={root:vrm.scene,ch:skeleton(vrm),freezeStareTimer:0,blinkCooldown:0};
  return {
    rig,
    pose(action,state,cam,dt,t,dist) {
      driveWraith(action,rig,state,dt,t,dist);
      vrm.expressionManager.update();
      vrm.scene.updateMatrixWorld(true);
      vrm.springBoneManager.update(dt);
    },
    reset:()=>vrm.springBoneManager.reset(),
  };
}

async function switchModel(id) {
  if (loading || id===model) return;
  loading=true;
  $('#impact').disabled=true;
  const label=$('#loading');
  label.hidden=false;
  label.textContent=id==='new'?'正在加载裂口模型…':'正在加载原版模型 · 25 MB';
  try {
    if(!models.has(id)) models.set(id,await create(id));
    if(actor) scene.remove(actor.rig.root);
    actor=models.get(id);
    scene.add(actor.rig.root);
    model=id;
    select('model',id);
    let triangles=0;
    actor.rig.root.traverse(m=>{if(m.isMesh) triangles+= (m.geometry.index||m.geometry.attributes.position).count/3;});
    $('#info').textContent=(id==='new'?'裂口':'原版')+'　·　'+triangles.toLocaleString('en-US')+' 个三角面';
    drawn=-1;
    label.hidden=true;
    canvas.dataset.model=id;
  } catch(e) {
    label.textContent='模型加载失败，请重试';
    console.error(e);
  } finally { loading=false; $('#impact').disabled=model!=='new'; }
}

// 只提供游戏里驱动姿势的外部条件。人物在画面中央，地面随走动后退。
const speeds={glide:1.25,sidle:1.55,rush:3.65,drag:1.25,crawl:.73};
// 一段连续的接近过程。给定距离、速度，换步依旧由楼里的调度决定。
const advance=t=>Math.min(12.08,Math.min(t,2.6)*2.46+Math.max(0,t-2.6)*3.56);
function pose(dt,t) {
  const crawl=clip==='crawl', lunge=clip==='lunge', whisper=clip==='whisper';
  const chase=clip==='chase';
  const speed=chase ? (t<2.6?2.46:advance(t)<12.08?3.56:0) : speeds[clip]||0;
  const dist=chase ? 13-advance(t) : lunge ? .94 : whisper ? .69 : clip==='drag' ? 8-4.5*t/duration : 4;
  const m={mode:lunge||chase?'chase':'away',whisper,onStairs:crawl,speed,y:crawl ? .46*speed*t : 0,
    gaze:clip==='lift' ? clamp(Math.min(t/2.8,(duration-t)/.8),.001,1):0};
  if(['glide','sidle','rush'].includes(clip))m.gait=clip;
  if(clip==='drag')m.gait='butoh_limp_drag';
  if(clip==='peek') {
    m.peek={side:1,along:'x',out:-1,hand:{x:.13,y:1.23,z:.33}};
    m.gaze=clamp((t-1.55)/1.5,0,1);
  }
  const state={monster:m,px:0,py:lunge||chase?-.12:whisper?-.08:crawl ? .44 : 0,pz:dist};
  actor.pose(WW.action,state,camera,dt,t,dist);
  grid.position.z=chase ? -advance(t)%.2 : -(speed*t*Math.hypot(1,crawl ? .46 : 0))%.2;
  canvas.dataset.pose=actor.rig.poseId;
}
function moveTo(t) {
  const rig=actor.rig;
  if(t===drawn)return;
  rig.deferSurface=true;
  if(drawn<0 || t<drawn || t-drawn>.2) {
    rig.initialized=false;
    rig.motion=null;
    // 组合片段的起步相位由前一段交接，拖动时也要先算完前面的骨骼姿势。
    const from=clip==='chase'?0:Math.max(0,t-.36);
    const speed=speeds[clip]||0;
    pose(1/60,from);
    // 定位到片段中途，先落到目标姿势，再让发梢从静止开始跟随。
    rig.motion.dist=from*speed;
    rig.motion.walk=null;
    rig.motion.t=from;
    rig.motion.tick=-1;
    if(clip==='crawl') {
      rig.motion.slope=.46;
      rig.motion.y=.46*speed*(from-1/60);
    }
    pose(1/60,from);
    rig.blend=1;
    pose(1/60,from);
    actor.reset?.();
    drawn=from;
  }
  while(t-drawn>1/60) {
    const dt=Math.min(1/60,t-drawn);
    drawn+=dt;
    pose(dt,drawn);
  }
  rig.deferSurface=false;
  pose(t-drawn,t);
  drawn=t;
  $('#seek').value=t;
  $('#time').textContent=t.toFixed(2)+' / '+duration.toFixed(2);
}
function track() {
  const {bones,boneIndexByName:idx}=actor.rig.ch;
  const head=bones[idx.head], hand=bones[idx[clip==='peek'?'handL':'handR']];
  head.getWorldPosition(target);
  target.y+=.064;
  target.z+=.053;
  let height=.48;
  if(view==='full' && clip==='chase') {
    const near=T.MathUtils.smoothstep(time,2.70,4.06);
    const strike=T.MathUtils.smoothstep(time,3.69,4.11);
    target.y-=.028;
    target.lerp(v(0,.82,0),1-near);
    height=3.10-.32*Math.min(3,time)-.67*near-1.21*strike;
  } else if(view==='full') {
    target.set(0,clip==='crawl' ? .53 : .82,clip==='crawl' ? .13 : 0);
    height=clip==='crawl'?1.68:2.08;
  } else if(view==='half') {
    target.y-=clip==='lunge' ? .14 : .29;
    height=clip==='lunge' ? 1.34 : 1.19;
  } else if(view==='hand') {
    hand.getWorldPosition(target);
    height=.47;
  }
  const dist=height*scale/(2*Math.tan(camera.fov*Math.PI/360))*Math.max(1,.78/camera.aspect);
  camera.position.setFromSphericalCoords(dist,Math.PI/2-pitch,yaw).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  wall.visible=clip==='peek' && view!=='hand' && Math.cos(yaw)>.55;
}
function resize() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
}
// 播一次被踢出后的实际镜头。此页不创建存档或向剧情引擎上报。
let testing=false;
$('#impact').onclick=async()=>{
  if(testing||loading)return;
  testing=true;
  const screen=$('#screen'),btn=$('#impact'),cancel=new AbortController();
  let door;
  btn.disabled=true;
  btn.textContent='正在准备…';
  $('main').inert=true;
  const leave=()=>cancel.abort('close');
  const escape=e=>{if(e.key==='Escape')leave();};
  try {
    door=await createDoorActor(null);
    screen.hidden=false;
    $('#close').onclick=leave;
    window.addEventListener('keydown',escape);
    await door.show(screen,cancel.signal,3,1);
    if(!cancel.signal.aborted)await door.lunge(screen,cancel.signal,false);
  } catch(error) {
    if(!cancel.signal.aborted){
      console.error(error);
      $('#loading').textContent='扑杀预览加载失败，请重试';
      $('#loading').hidden=false;
    }
  } finally {
    window.removeEventListener('keydown',escape);
    screen.hidden=true;
    door?.dispose();
    $('main').inert=false;
    btn.textContent='看游戏里的扑杀';
    testing=btn.disabled=false;
  }
};
function tick(now) {
  const dt=Math.min(.09,(now-last)/1000);
  last=now;
  if(actor && !testing && !loading && !document.hidden) {
    if(playing) time=(time+dt*Number($('#rate').value))%duration;
    if(orbit) yaw+=dt*.42;
    moveTo(time);
    track();
    renderer.render(scene,camera);
  }
  requestAnimationFrame(tick);
}
const drag=new Map();
const span=()=>{const [a,b]=drag.values();return Math.hypot(a.x-b.x,a.y-b.y);};
function zoom(f){scale=clamp(scale*f,.35,2.6);}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-120,120)*.0017));};
canvas.onpointerdown=e=>{spin(false);canvas.setPointerCapture(e.pointerId);drag.set(e.pointerId,e);};
canvas.onlostpointercapture=e=>drag.delete(e.pointerId);
canvas.onpointermove=e=>{
  const old=drag.get(e.pointerId);
  if(!old)return;
  if(drag.size===2) {
    const prev=span();
    drag.set(e.pointerId,e);
    if(prev && span())zoom(prev/span());
  } else {
    yaw-=(e.x-old.x)*.009;
    pitch=clamp(pitch+(e.y-old.y)*.007,-1.25,1.25);
    drag.set(e.pointerId,e);
  }
};
canvas.ondblclick=()=>frame(view);
$('#rotate').onclick=()=>spin(!orbit);
$('#play').onclick=()=>play(!playing);
$('#again').onclick=()=>{time=0;drawn=-1;play(true);};
$('#seek').oninput=e=>{play(false);time=Number(e.target.value);};
window.onkeydown=e=>{
  if(e.code==='Space' && !e.target.matches('button,select,input')){e.preventDefault();play(!playing);}
};
for(const [id,name,len] of clips) {
  const btn=document.createElement('button');
  btn.dataset.clip=id;
  btn.innerHTML='<i>'+String($('nav').children.length+1).padStart(2,'0')+'</i>'+name+'<span>'+len+'.0 s</span>';
  $('nav').append(btn);
}
for(const [attr,fn] of Object.entries({light:illumination,clip:choose,view:frame,model:switchModel})){
  const buttons=[...document.querySelectorAll('[data-'+attr+']')];
  for (const b of buttons) b.onclick=()=>fn(b.dataset[attr]);
}
const option=(attr,def)=>document.querySelector('button[data-'+attr+'="'+CSS.escape(params.get(attr)||'')+'"]')?params.get(attr):def;
let last=performance.now();
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  new ResizeObserver(resize).observe(canvas);
  resize();
  illumination(option('light','clear'));
  choose(option('clip','lift'));
  frame(option('view','full'));
  switchModel(option('model','new'));
  requestAnimationFrame(tick);
}catch(e){
  $('#loading').textContent='无法启动 3D 预览，请检查浏览器硬件加速';
  throw e;
}
