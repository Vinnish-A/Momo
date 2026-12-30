import * as T from 'three';
import {distanceToStop, stoppingDelay} from '/js/tower-pursuit.js';
import {chasePace} from '/js/tower-hunt.js';
import { driveWraith } from '/motions/motions/wraith.js';
import { loadVRM } from '/js/games/vr/engine.js';
import { MOMO_WRAITH_MODEL_URL } from '/js/character-model.js';
import { skeleton, createDoorActor } from '/js/behind.js';

const $ = s => document.querySelector(s);
const canvas = $('canvas'), scene = new T.Scene(), camera = new T.PerspectiveCamera(31,1,.012,40);
const v = (x,y,z) => new T.Vector3(x,y,z);
const clamp = T.MathUtils.clamp;
const clips = [
  ['chase','走廊追身',5.2], ['stumble','失衡撑地',6.3], ['skip','退开时轻跳跟上',2.35], ['heel','背手踮脚',4],
  ['offer','灯下伸手要笔',4], ['lift','抬头盯人',5], ['still','垂头静立',4], ['glide','快步追来',6], ['sidle','侧身过弯',6],
  ['turn','转身折返',4], ['startStop','减速再起步',5],
  ['rush','加速小跑',4], ['drag','缓步搜寻',6], ['peek','左框探头',4], ['peekRight','右框探头',4],
  ['crawl','踏阶上楼',4], ['descend','收步下楼',4], ['whisper','贴耳低语',4], ['lunge','迎面扑抓',1.5], ['miss','扑空回追',2.9],
  ['stagger','够空踉跄',2.9], ['overreach','近身扑倒',2.9],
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
const stairs=new T.Group();
const stepMaterial=new T.MeshStandardMaterial({color:0x354446,roughness:1});
for(let i=-27;i<25;i++){
  const step=new T.Mesh(new T.BoxGeometry(1.08,1.76,.26),stepMaterial);
  step.position.set(0,(i+.5)*.16-.80,(i+.5)*.26-.0175);
  stairs.add(step);
}
scene.add(stairs);
const shade = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4(.0,.02,.02,.72*(1.-smoothstep(.0,1.,length(p))));}'
}));
shade.rotation.x=-Math.PI/2;
shade.scale.set(.52,.68,1);
floor.add(shade);
scene.add(floor);
// 只有预览台使用接触阴影。按脚掌所在的实际踏面截断阴影，侧看能看清踩在哪级。
const prints=['L','R'].map(()=>{
  const mark=shade.clone();
  mark.material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:0},center:{value:0}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;uniform float strength;uniform float center;void main(){vec2 q=vec2(p.x,(p.y-center)*.68);gl_FragColor=vec4(.015,.02,.025,strength*(1.-smoothstep(.12,1.,length(q))));}'
  });
  mark.scale.set(.13,.129,1);
  scene.add(mark);
  return mark;
});
function contactShade(m,sign){
  prints.forEach((mark,i)=>{
    mark.visible=!!m.stair;
    if(!mark.visible)return;
    const ch=actor.rig.ch;
    const foot=ch.bones[ch.boneIndexByName[i?'footR':'footL']].getWorldPosition(v());
    const center=foot.z+.046,top=m.floorAt(foot.x,center);
    const mid=sign*((top/.16-.5)*.26-.0175);
    mark.material.uniforms.center.value=(mid-center)/.129;
    mark.material.uniforms.strength.value=.7*(1-clamp((foot.y-top-.09)/.22,0,1));
    mark.position.set(foot.x,top+.001,mid);
  });
}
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
  pitch=id!=='full' ? 0 : clip==='crawl' ? .27 : clip==='descend' ? .20 : routes[clip] ? .19 : .045;
  yaw=id==='full' ? ({skip:-.84,rush:1.53,glide:-1.53,crawl:-1.32,descend:-1.3,lunge:-.36,miss:-.81,stagger:-1.07,overreach:-1.07,sidle:-.22,turn:-.53,startStop:-.91}[clip]??0) : 0;
}
function choose(id) {
  [clip,,duration]=clips.find(c=>c[0]===id);
  select('clip',clip);
  const panel=$('aside');
  if(panel.scrollHeight>panel.clientHeight)
    document.querySelector('button[data-clip="'+clip+'"]').scrollIntoView({block:'nearest',inline:'nearest'});
  stairs.visible=clip==='crawl'||clip==='descend';
  stairs.rotation.y=clip==='descend'?Math.PI:0;
  floor.visible=!stairs.visible;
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
  $('#impact-rear').disabled=$('#impact').disabled=true;
  const label=$('#loading');
  label.hidden=false;
  label.textContent=id==='new'?'正在加载追逐版模型…':'正在加载原版模型 · 25 MB';
  try {
    if(!models.has(id)) models.set(id,await create(id));
    if(actor) scene.remove(actor.rig.root);
    actor=models.get(id);
    scene.add(actor.rig.root);
    model=id;
    select('model',id);
    let triangles=0;
    actor.rig.root.traverseVisible(m=>{if(m.isMesh) triangles+= (m.geometry.index||m.geometry.attributes.position).count/3;});
    $('#info').textContent=(id==='new'?'追逐版':'原版')+'　·　'+triangles.toLocaleString('en-US')+' 个三角面';
    drawn=-1;
    label.hidden=true;
    canvas.dataset.model=id;
  } catch(e) {
    label.textContent='模型加载失败，请重试';
    console.error(e);
  } finally { loading=false; $('#impact-rear').disabled=$('#impact').disabled=model!=='new'; }
}

// 只提供游戏里的位置、方向、速度和玩家位置，换步和转身都由动作层处理。
const {walk,run,search,delay,stumbleDistance}=chasePace;
const retreatAt={miss:1.01,stagger:1.21,overreach:1.424};
const speeds={overreach:walk,stagger:walk,skip:walk,glide:walk,rush:run,drag:search,crawl:1.02,descend:1.16,miss:walk};
const routes={
  sidle(t){
    // 两段直角弯之间横穿镜头。按路程算圆弧，拖动时间轴也能复现同一条路。
    const entry=1.1,exit=3.6,bend=.62,quarter=Math.PI/2,r=walk*bend/quarter;
    const a=quarter*clamp((t-entry)/bend,0,1),b=quarter*clamp((t-exit)/bend,0,1);
    const x=r*(1-Math.cos(a)+Math.sin(b))+walk*clamp(t-entry-bend,0,exit-entry-bend);
    const z=r*(Math.sin(a)+1-Math.cos(b))+walk*(Math.min(t,entry)+Math.max(0,t-exit-bend));
    return {x,z,yaw:a-b,speed:walk};
  },
  turn(t){
    // 目标突然出现在背后，原地停 .24 秒后沿原路返回。
    return {x:0,z:walk*(Math.max(0,t-1.64)-Math.min(t,1.4)),yaw:t<1.4?-Math.PI:0,
      speed:t>=1.4&&t<1.64?0:walk};
  },
  startStop(t){
    const first=walk*(1.5-stoppingDelay);
    const last=first+walk*(1.7-stoppingDelay);
    if(t<=.5 || (t>=2 && t<=2.8) || t>=4.5)return {x:0,z:t<=.5?0:t<=2.8?first:last,yaw:0,speed:0};
    const z=t<2 ? first : last;
    // 从匀速段上的已知距离求当前帧，回拖和正放用同一条减速曲线。
    const time=(t<2 ? 2 : 4.5)-t;
    const remaining=distanceToStop(time,walk);
    return {x:0,z:z-remaining,yaw:0,speed:walk,stop:{x:0,z,time,remaining}};
  },
};
const approaching=()=>clip==='chase'||clip==='stumble';
const startDistance=()=>clip==='stumble'?17:13;
const advance=t=>Math.min(startDistance()-.92,Math.min(t,delay)*walk+Math.max(0,t-delay)*run);
function pose(dt,t) {
  const crawl=stairs.visible, sign=clip==='descend'?-1:1;
  const miss=clip in retreatAt, lunge=clip==='lunge', whisper=clip==='whisper';
  const chase=approaching(),route=routes[clip];
  const dist=chase ? startDistance()-advance(t) : miss ? 4.2-walk*t+3.1*Math.max(0,t-retreatAt[clip]) : lunge ? .94 : whisper ? .69 :
    clip==='skip' ? 6.65+1.5*Math.min(t,.64)-walk*t : clip==='drag' ? 8-4.5*t/duration : 4;
  const speed=chase ? (t<delay?walk:dist>.921?run:0) : speeds[clip]||0;
  const z=chase?advance(t):t*speed, y=crawl?sign*z*.16/.26:0;
  const m={mode:lunge||miss||chase||clip==='rush'||clip==='skip'||route?'chase':'away',whisper,onStairs:crawl,speed,y,z,x:0,yaw:0,
    travel:chase?advance(t)-advance(Math.max(0,t-dt)):speed*dt,
    gaze:clip==='lift' ? clamp(Math.min(t/2.8,(duration-t)/.8),.001,1):0};
  if(chase){
    m.losDuration=t;
    m.stumble=t>=delay && t-dt<delay && dist>stumbleDistance;
  }
  if(route){
    const last=route(Math.max(0,t-dt));
    Object.assign(m,route(t));
    m.travel=Math.hypot(m.x-last.x,m.z-last.z);
    if(clip==='startStop'){
      m.mode='stalk';
      if(m.stop && dt)m.speed=m.travel/dt;
    }
  }
  if(clip==='glide'||clip==='rush')m.gait=clip;
  if(clip==='still')m.gait='dead_stillness';
  if(clip==='heel')m.gait='heel_peek';
  if(clip==='skip')m.losDuration=t;
  if(clip==='drag')m.gait='butoh_limp_drag';
  if(crawl){
    m.stair={along:sign*z,run:.26,rise:.16};
    m.floorAt=(_,depth)=>Math.ceil((sign*depth+.0175)/.26)*.16;
    m.groundAt=(x,d)=>m.floorAt(x,z+actor.rig.ch.modelPivot.scale.x*d)-y;
  }
  if(clip==='offer')m.offer=m.gaze=clamp((t-.65)/1.95,0,1);
  if(clip==='peek'||clip==='peekRight') {
    const side=clip==='peek'?1:-1;
    wall.position.x=-side*.55;
    m.peek={side,along:'x',out:-side,hand:{x:side*.2,y:1.22,z:.33}};
    m.gaze=clamp((t-1.55)/1.5,0,1);
  }
  actor.rig.root.position.set(m.x,y,m.z);
  actor.rig.root.rotation.y=m.yaw;
  const look=clip==='sidle'?route(t+.18).yaw:m.yaw;
  const state={monster:m,px:m.x+dist*Math.sin(look),py:y+(lunge||miss||chase?-.12:whisper?-.08:crawl?sign*1.48:0),
    pz:m.z+dist*Math.cos(look)};
  actor.pose(WW.action,state,camera,dt,t,dist);
  contactShade(m,sign);
  floor.position.set(m.x,0,m.z);
  grid.position.set(-(m.x%.2),0,-(m.z%.2));
  canvas.dataset.pose=actor.rig.poseId;
}
function moveTo(t) {
  const rig=actor.rig;
  if(t===drawn)return;
  if(drawn<0 || t<drawn || t-drawn>.2) {
    rig.initialized=false;
    rig.motion=null;
    pose(0,0);
    actor.reset?.();
    drawn=0;
  }
  // 每段位移和惯性使用同一个时间步。等分补帧，避免浮点尾差把一帧位移
  // 当成几乎零秒内的冲击，连静立时的小臂也会被甩出去。
  const start=drawn, span=t-start;
  const count=Math.ceil(span*60-1e-8);
  for(let i=1;i<=count;i++)pose(span/count,start+span*i/count);
  drawn=t;
  $('#seek').value=t;
  $('#time').textContent=t.toFixed(2)+' / '+duration.toFixed(2);
}
function track() {
  const standing = actor.rig.standingHeightM ?? 1.62;
  const {bones,boneIndexByName:idx}=actor.rig.ch;
  const head=bones[idx.head], hand=bones[idx.handR];
  head.getWorldPosition(target);
  target.y+=.064;
  target.z+=.053;
  let height=.48;
  if(view==='full' && approaching()) {
    const remaining=startDistance()-advance(time);
    const near=1-T.MathUtils.smoothstep(remaining,1.8,4.1);
    const strike=1-T.MathUtils.smoothstep(remaining,1,2.35);
    target.y-=.028;
    target.lerp(v(0,standing/2,advance(time)),1-near);
    height=3.10-.32*Math.min(3,time)-.67*near-1.21*strike;
  } else if(view==='full') {
    target.copy(actor.rig.root.position);
    target.y+=standing/2;
    height=2.08;
    if(clip in retreatAt){
      target.z+=.16;
      height=2.2;
    }
    if(clip==='lunge'){
      target.z+=.21;
      height=2.23;
    }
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
  wall.visible=clip.startsWith('peek') && view!=='hand' && Math.cos(yaw)>.55;
}
function resize() {
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  camera.updateProjectionMatrix();
}
// 无声重放楼内抓获特写。此页不创建存档或向剧情引擎上报。
let testing=false;
let hands;
$('#impact').onclick=()=>capture(false);
$('#impact-rear').onclick=()=>capture(true);
async function capture(rear){
  if(testing||loading)return;
  testing=true;
  const screen=$('#screen'),btn=$(rear?'#impact-rear':'#impact'),label=btn.textContent,cancel=new AbortController();
  let door;
  btn.disabled=true;
  btn.textContent='正在准备…';
  $('main').inert=true;
  const leave=()=>cancel.abort('close');
  const escape=e=>{if(e.key==='Escape')leave();};
  try {
    const {createDualHandFpvRig}=await import('/js/games/vr/tongzilou-fpv-hand.js');
    hands ||= createDualHandFpvRig(T,renderer,2);
    hands.updateDualHands({});
    door=await createDoorActor(null,hands.rightArmGroup);
    screen.hidden=false;
    $('#close').onclick=leave;
    window.addEventListener('keydown',escape);
    await door.grab(screen,cancel.signal,{rear});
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
    btn.textContent=label;
    testing=btn.disabled=false;
  }
}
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
$('aside h2 span').textContent=clips.length;
for(const [id,name,len] of clips) {
  const btn=document.createElement('button');
  btn.dataset.clip=id;
  btn.innerHTML='<i>'+String($('nav').children.length+1).padStart(2,'0')+'</i>'+name+'<span>'+len.toFixed(1)+' s</span>';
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
  choose(option('clip',document.body.dataset.start||'chase'));
  frame(option('view','full'));
  switchModel(option('model','new'));
  requestAnimationFrame(tick);
}catch(e){
  $('#loading').textContent='无法启动 3D 预览，请检查浏览器硬件加速';
  throw e;
}
