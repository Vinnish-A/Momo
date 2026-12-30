// 三楼上行第一跑和四楼下行第一跑共用这个平台。沿 z 穿过铁门才算换边。
import * as T from 'three';
import {stairGrille} from '/motions/models/stair-grille.js';
import {grillePullId, pullGrille, gripGrille} from '/motions/motions/stair-grille.js';

const edge=22.6, limit=.51, pulls=5;
const recovery=[0,.61,.45,.72,.56];
const clamp=T.MathUtils.clamp;
// 楼梯井的近墙和上下平台。用本次撞击的实际信号送入三个不同方向的早期反射，
// 随路程衰减高频。只接当前总线，抓获切黑时和门响一起断掉。
function reflections(audio,impact,side){
  if(!impact)return;
  const ctx=audio.ctx;
  for(const [lag,amount,hz,pan] of [[.032,.21,4900,-.71],[.083,.142,3100,.67],[.176,.083,1700,-.32]]){
    const delay=ctx.createDelay(.2),wall=ctx.createBiquadFilter();
    const gain=ctx.createGain(),ear=ctx.createStereoPanner();
    delay.delayTime.value=lag;
    wall.frequency.value=hz;
    wall.Q.value=.18;
    gain.gain.value=amount;
    ear.pan.value=side*pan;
    impact.gainNode.connect(delay).connect(wall).connect(gain).connect(ear).connect(audio.master);
  }
}

// 握住门杆先带动最下端的松链，随后横链绷直。只在拉到相应位置时发声，松手就不再往下排。
function strain(audio,g,previous){
  const side=g.side*g.direction, lock=.41*side;
  const i=g.hits;
  const crossed=t=>previous<t && g.wind>=t;
  if(crossed(.22)){
    if(g.reach<1)audio.playSample('cloth_linen_rustle_1',{offset:.06,rate:1.05,gain:.14,maxDur:.2,pan:-.25});
    const drag=audio.playSample('grille_chain',{offset:[.355,.404,.29,.462,.33][i],
      rate:[1.1,1.26,1.47,1.21,1.10][i],gain:.48,maxDur:.44,pan:lock,wet:.81});
    reflections(audio,drag,side);
  }
  if(crossed(.267)){
    audio.playSample('grille_hinge',{offset:[1.44,1.39,.53,1.51,1.46][i],rate:[.285,.35,.49,.31,.23][i],
      maxDur:.397,gain:[.166,.119,.135,.155,.21][i],pan:-lock*.25,wet:.72});
  }
  if(crossed(.308)){
    audio.playSample('grille_chain',{offset:[14.96,15.16,14.82,15.08,15.27][i],
      rate:[.65,.74,.58,.82,.53][i],gain:.216,filterFreq:1670,maxDur:.32,pan:.16*side,wet:.81});
  }
  if(crossed(.372)){
    audio.playSample('door_pound_frantic_metal',{offset:[1.184,1.31,1.056,1.24,1.139][i],
      rate:[1.26,1.66,1.22,1.53,1.18][i],gain:.63,maxDur:.303,pan:lock*.72,wet:.57});
  }
  // 碰在一起的链环大小相近，落点先疏后密，每次回摆的相位不同。
  const beat=[.276,.357,.413,.482,.518,.586];
  for(let n=0;n<beat.length;n++){
    const k=(3*i+n)%beat.length;
    if(!crossed(beat[n]+.011*Math.sin(k*4.4+i)))continue;
    const gain=[.22,.32,.25,.29,.22,.35][k];
    const rate=[.51,.59,.82,.38,.82,.45][k];
    const pan=lock*(1-.115*n);
    if(k%3===0)audio.playSample('grille_bolt',{rate,gain,maxDur:.155,pan,wet:.66});
    if(k%3===1)audio.playSample('key_brass_slide',{offset:.022,rate,gain,maxDur:.158,pan,wet:.49});
    if(k%3===2)audio.playSample('door_handle',{offset:.735,rate,gain,maxDur:.14,pan,wet:.62});
  }
}

// 没撞到门框就脱手。拉得越紧，铁链垂回去的声音越重。
function slacken(audio,g){
  const strength=T.MathUtils.smoothstep(g.wind,.28,.72);
  const pan=.36*g.side*g.direction;
  const loose=audio.playSample('grille_chain',{offset:14.94,rate:1.39-.31*strength,gain:.17+.23*strength,
    maxDur:.28+.23*strength,pan,wet:.54});
  reflections(audio,loose,g.side*g.direction);
  audio.playSample('key_brass_slide',{offset:.018,rate:.48,gain:.14+.17*strength,
    delay:.092,maxDur:.42,pan:pan*.38,wet:.62});
  audio.playSample('grille_bolt',{rate:.62,gain:.21*strength,delay:.276,maxDur:.21,wet:.61,pan});
}

// 方管受力、锁舌回击、垂链弹回、锁鼻撕开。偏移从实录起音前几毫秒取，保留冲击的尖峰。
function strike(audio,g){
  const side=g.side*g.direction, lock=.43*side;
  const play=(key,opts)=>audio.playSample(key,{wet:.36,...opts});
  let impact;
  switch(g.hits){
    case 1:
      impact=play('iron_door_slam_lock',{offset:.105,gain:.84,rate:.94,maxDur:.55});
      play('door_pound_frantic_metal',{offset:3.14,gain:1.21,rate:.89,pan:-lock*.45,maxDur:.81,wet:.65});
      play('grille_chain',{offset:.396,gain:.7,rate:.9,delay:.041,pan:lock,maxDur:.58});
      play('door_rattle',{offset:1.42,gain:.47,rate:.74,delay:.094,pan:lock,maxDur:.29});
      play('grille_bolt',{gain:.46,rate:.71,delay:.167,pan:lock});
      play('door_deadbolt_3',{gain:.21,rate:1.1,delay:.324,pan:lock});
      play('grille_bolt',{gain:.17,rate:1.18,delay:.443,pan:lock});
      break;
    case 2:
      impact=play('door_pound_metal_1',{gain:.91,rate:.72,pan:-.12*side});
      play('door_deadbolt_4',{offset:.054,gain:.58,rate:.78,delay:.015,pan:lock});
      play('door_pound_frantic_metal',{offset:.61,delay:.093,rate:.81,gain:1.23,pan:lock,maxDur:.56});
      play('grille_chain',{offset:.775,gain:.47,rate:.92,delay:.148,pan:lock,maxDur:.39});
      break;
    case 3:
      impact=play('iron_door_slam_1',{offset:.101,gain:.81,rate:1.04,maxDur:.86});
      play('door_pound_metal_3',{gain:.56,rate:.97,delay:.012,pan:lock});
      play('grille_chain',{offset:.398,delay:.062,rate:.84,gain:.81,pan:lock,maxDur:.66});
      play('door_handle',{offset:.71,rate:.88,gain:.49,delay:.29,pan:lock});
      break;
    case 4:
      impact=play('iron_door_slam_2',{offset:.089,rate:.83,gain:1.19,pan:.11*side});
      play('door_pound_frantic_metal',{offset:1.194,gain:.95,rate:.93,pan:lock,maxDur:.63});
      play('door_deadbolt_1',{offset:.045,gain:.52,rate:1.13,delay:.106,pan:lock});
      play('door_knock_metal_4',{gain:.33,rate:.7,delay:.255,pan:-lock});
      break;
    case 5:
      impact=play('iron_door_slam_lock',{offset:1.902,gain:.76,rate:.9,maxDur:.65});
      play('mailbox_rust_burst',{offset:.183,gain:.53,rate:.79,pan:lock,maxDur:.27});
      play('metal_door_creak_heavy',{offset:1.84,delay:.027,gain:.75,rate:1.48,pan:-lock,maxDur:.85});
      // 门撞墙在 390 ms，锁和链先后在 420–490 ms 摔落，余响留给楼梯井。
      play('iron_door_slam_1',{offset:.103,delay:.38,rate:.94,gain:.88,wet:.74,pan:-lock});
      play('grille_chain',{offset:.396,delay:.415,gain:.80,rate:1.03,pan:lock,maxDur:.78});
      play('grille_bolt',{delay:.476,gain:.51,rate:.65,pan:lock});
      play('grille_bolt',{delay:.645,gain:.33,rate:.92,pan:lock*.6});
      play('door_deadbolt_3',{delay:.83,gain:.21,rate:.68,pan:lock*.8});
      break;
  }
  reflections(audio,impact,side);
}

export function towerGrilles({worldGroup,vmCamera,pbr,state,voiceLights,action,audio,hunt,monsterRig,floorHeight}){
  const y=2.5*floorHeight;
  const gates=[-1,1].map(side=>{
    const model=stairGrille(pbr,side,y);
    worldGroup.add(model.root);
    vmCamera.add(model.cover);
    return {model,side};
  });
  const at=x=>gates[Number(x>0)];
  const lamp=new T.PointLight(0xffdeb9,0,4.1,1.7);
  const landing=new T.PointLight(0x9ac6e0,0,4.6,1.8);
  worldGroup.add(lamp,landing);
  let arm=null, alarm=0;
  function reset(){
    action.endTrack('grille');
    arm=null;
    alarm=lamp.intensity=landing.intensity=0;
    for(const g of gates){
      Object.assign(g,{hits:0,reach:0,wind:0,since:3,broken:false,clear:false,direction:1});
      g.model.cover.visible=false;
      pullGrille(g);
    }
  }
  reset();

  function focus(){
    const {px,py,pz,yaw,pitch,lookBackBlend}=state;
    if(Math.abs(px)<edge || Math.abs(py-y)>.02 || Math.abs(pz)>.91 || state.zone!=='stair')return null;
    const g=at(px);
    const a=yaw+lookBackBlend*Math.PI;
    const depth=pz/Math.cos(a);
    if(g.broken || depth<=0 || depth>1.02 || Math.abs(pitch)>.91)return null;
    const x=(px-depth*Math.sin(a))*g.side;
    if(x<22.53 || x>24.2)return null;
    return {type:'grille',hint:'[E]',gate:g,x};
  }

  function crash(g){
    strike(audio,g);
    // 这一击直接点亮楼梯井，不抢全楼跳闸的演出。
    if(state.lampLock<=0){
      for(const light of voiceLights){
        if(light.zoneKind!=='stair'||light.x*g.side<0||light.floor<2||light.floor>5)continue;
        light.pendingTimer=-1;
        light.onTimer=5;
      }
    }
    const m=state.monster;
    if(state.screamRuntime.pursuitActivated && m.active && !m.vanishing){
      alarm=9;
      hunt.hear(alarm);
      monsterRig.freezeStareTimer=0;
      m.mode='chase';
      m.losDuration=0;
    }
  }

  function step(dt,held,camera){
    alarm=Math.max(0,alarm-dt);
    const target=held && !state.seized && !state.modalOpen && focus();
    lamp.intensity=landing.intensity=0;
    for(const g of gates){
      g.model.cover.visible=false;
      const near=state.px*g.side>18 && Math.abs(state.py-y)<3.3;
      g.model.root.visible=near;
      if(g.since>=2 && !near && !g.reach)continue;
      g.since+=dt;
      const pulling=target && target.gate===g;
      g.holding=!!pulling;
      if(pulling && !g.reach){
        g.direction=-Math.sign(state.pz);
        const i=clamp(Math.round((target.x+.165*g.direction*g.side-24.12+1.462)/.128)-1,0,9);
        g.bar=g.model.bars[i];
        arm=g;
      }
      g.reach=clamp(g.reach+dt*(pulling?3.2:-5.4),0,1);
      if(!pulling){
        if(g.wind>=.28)slacken(audio,g);
        g.wind=0;
      }else if(g.since>=recovery[g.hits]){
        const previous=g.wind;
        g.wind+=dt;
        strain(audio,g,previous);
      }
      const hit=g.wind>=.72;
      if(hit){
        g.hits++;
        g.broken=g.hits===pulls;
        g.since=g.wind=0;
      }
      g.clear=g.broken && g.since>=.35;
      if(near){
        lamp.position.set(22.66*g.side,y+2.06,-.95);
        landing.position.set(23.82*g.side,y+1.83,1.26);
        landing.intensity=state.lampLock>0 ? 0 : 5.6+3.4*Math.exp(-g.since*5);
        lamp.intensity=state.lampLock>0 ? 0 : 3.35+Math.exp(-g.since*9)*7.2;
      }
      if(!g.reach && g.since>1.5)continue;
      const {yank,shake}=action.frame('grille',grillePullId,()=>pullGrille(g));
      if(hit)crash(g);
      if(near && (g.reach || g.since<.32)){
        camera.position.z+=g.direction*(.076*shake-.082*yank);
        const lean=T.MathUtils.smoothstep(g.reach,0,1);
        camera.position.z-=g.direction*.108*lean;
        camera.rotation.x+=(-.53-state.pitch)*lean*.83-.084*shake+.025*yank;
        camera.rotation.z+=g.side*(.034*shake+.017*yank);
      }
    }
    if(arm && !arm.reach)arm=null;
    if(!arm && gates.every(g=>g.since>1.5))action.endTrack('grille');
  }
  function hand(hands,camera,vm){
    if(arm)gripGrille(arm,hands,camera,vm);
  }

  // 玩家和追逐者共用。先夹住平台的横穿，再留出门扇打开后贴墙的厚度。
  function constrain(x,z,oldZ){
    const g=at(x);
    if(!g.clear)return {x,z:oldZ<0?Math.min(z,-limit):Math.max(z,limit)};
    if(z*g.direction>-.26 && z*g.direction<1.77)x=g.side*Math.min(Math.abs(x),23.81);
    return {x,z};
  }
  function separated(m){
    return Math.abs(m.y-y)<.55 && Math.abs(state.py-y)<.55 && m.z*state.pz<0 &&
      Math.abs(m.x)>21.6 && m.x*state.px>0 && !at(m.x).clear;
  }
  // 半层两边都被高度解算记为三楼。先选能通过的梯井，再选梯段，不能斜穿中栏。
  function route(m,walk,climb){
    const upper=(h,z)=>h>y || (h===y && z>0);
    const up=upper(state.py,state.pz), fromAbove=upper(m.y,m.z);
    const platform=state.py===y && state.zone==='stair';
    const crossing=up!==fromAbove;
    if(!platform && !crossing && m.y!==y)return null;
    let side=Math.sign(state.px)||1;
    if(crossing){
      const open=gates.find(g=>g.clear);
      if(open && !at(side).clear)side=open.side;
    }
    const floor=fromAbove?4:3;
    const ax=m.x*side;
    if(m.y===y && ax>22.65 && platform)return {x:state.px,z:state.pz};
    if(!crossing && !platform)return climb(m,floor,side>0,floorHeight);
    if(m.floor!==floor || (ax<0 && Math.abs(m.y-(floor-1)*floorHeight)>.12)){
      return climb(m,floor,side>0,floorHeight);
    }
    if(ax<18.6)return walk(side*19.3,0);
    return climb(m,fromAbove?3:4,side>0,floorHeight);
  }
  return {reset,focus,step,hand,constrain,separated,route,y,lights:[lamp,landing],
    get rushing(){return alarm>0;},
    status:()=>gates.map(({side,hits,clear,reach})=>({side,hits,clear,reach,alarm}))
  };
}
