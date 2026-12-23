import {floor3,id,loadResidents} from '/motions/motions/floor3.js';

// Motions 使用同一扇门的转轴。开门只影响画面，不改变门锁和行走碰撞。
export const residentsReady=loadResidents();
export function thirdFloor(WW){
  let sequence, elapsed=0, finished=false;
  return (state,rooms,dt)=>{
    if(finished)return;
    if(state.endingTriggered || (sequence && state.floor!==3)){
      if(sequence){sequence.dispose();WW.action.endTrack('floor3');}
      finished=true;
      return;
    }
    if(state.floor!==3 || state.zone!=='corridor')return;
    const player={x:state.px,z:state.pz};
    if(!sequence){
      const sr=state.screamRuntime;
      const dead=[...(sr.residentsDead||[]),...sr.harvested,...(sr.found||[])];
      sequence=floor3({
        rooms:rooms.filter(r=>r.floor===3).map(r=>Object.create(r)),
        trueDoor:state.trueTargetRoom.code,player,dead,
        emit:(event,data)=>WW.bus.emit(event,data)
      });
    }
    elapsed+=dt;
    WW.action.frame('floor3',id,()=>sequence.update(elapsed,dt,player));
  };
}
