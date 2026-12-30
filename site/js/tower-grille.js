// 三楼上行第一跑和四楼下行第一跑共用这个平台。沿 z 穿过铁门才算换边。
import * as T from 'three';
import {stairGrille} from '/motions/models/stair-grille.js';
import {grillePullId, pullGrille, gripGrille} from '/motions/motions/stair-grille.js';

const edge=22.6, limit=.51, pulls=5;
const recovery=[0,.61,.45,.72,.56];
const clamp=T.MathUtils.clamp;
export function towerGrilles({worldGroup,vmCamera,pbr,state,voiceLights,action,audio,hunt,monsterRig,floorHeight}){
  const y=2.5*floorHeight;
  const gates=[-1,1].map(side=>{
    const model=stairGrille(pbr,side,y);
    worldGroup.add(model.root);
    vmCamera.add(model.cover);
    return {model,side};
  });
  const at=x=>gates[Number(x>0)];
  const lamp=new T.PointLight(0xffd59f,0,3.8,1.7);
  worldGroup.add(lamp);
  let arm=null, alarm=0;
  function reset(){
    action.endTrack('grille');
    arm=null;
    alarm=lamp.intensity=0;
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
    const final=g.broken;
    const play=(key,opts)=>audio.playSample(key,{wet:.39,...opts});
    play('iron_door_slam_lock',{offset:.108,gain:g.hits===1?1:.87,rate:1.08-.045*g.hits,maxDur:.84});
    play('door_pound_frantic_metal',{offset:.05,rate:1.24,gain:.56,maxDur:.46});
    play('door_rattle',{delay:.094,offset:1.42,rate:1.36,gain:.62,maxDur:.46});
    if(final)play('iron_door_slam_1',{offset:.105,delay:.32,rate:.89,gain:1.08});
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
    lamp.intensity=0;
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
      if(!pulling)g.wind=0;
      else if(g.since>=recovery[g.hits])g.wind+=dt;
      const hit=g.wind>=.72;
      if(hit){
        g.hits++;
        g.broken=g.hits===pulls;
        g.since=g.wind=0;
      }
      g.clear=g.broken && g.since>=.35;
      if(near){
        lamp.position.set(23.03*g.side,y+1.86,clamp(state.pz*2,-1.08,1.08));
        lamp.intensity=state.lampLock>0 ? 0 : 3.8+Math.exp(-g.since*7)*11;
      }
      if(!g.reach && g.since>1.5)continue;
      const {yank,shake}=action.frame('grille',grillePullId,()=>pullGrille(g));
      if(hit)crash(g);
      if(near && (g.reach || g.since<.32)){
        camera.position.z+=g.direction*(.076*shake-.082*yank);
        const lean=T.MathUtils.smoothstep(g.reach,0,1);
        camera.rotation.x+=(-.35-state.pitch)*lean*.72-.084*shake+.035*yank;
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
  return {reset,focus,step,hand,constrain,separated,route,y,
    get rushing(){return alarm>0;},
    status:()=>gates.map(({side,hits,clear,reach})=>({side,hits,clear,reach,alarm}))
  };
}
