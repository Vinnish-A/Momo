// 只在绘制这一帧时开门，碰撞、听门和选门判定仍用原来的门。
export function thirdFloor(WW, motions) {
  let doors, elapsed=0, names;
  return (state,rooms,dt) => {
    if(state.floor!==3 || state.zone!=='corridor' || state.endingTriggered)return;
    if(!doors){
      names=[...new Set([...(WW.store.get('traces',{}).lost||[]),...state.screamRuntime.harvested])];
      doors=rooms.filter(r=>r.floor===3 && !r.isTrueTarget && !r.isEasterEggReserved && !r.isDecoyAjar)
        .sort((a,b)=>Math.abs(b.x-state.px)-Math.abs(a.x-state.px)).slice(0,6);
    }
    elapsed+=dt;
    doors.forEach((door,i)=>{
      const t=elapsed-1-2.5*i;
      if(t<=0)return;
      const k=Math.min(1,t/3);
      door.doorPivot.rotation.y=Math.max(door.doorAngle,1.12*k*k*(3-2*k));
      if(motions.thirdFloorWitness && names[i]){
        WW.action.frame('door-'+door.code,'thirdFloorWitness',()=>motions.thirdFloorWitness({
          door,actor:names[i],player:state,dt,elapsed:t,open:k
        }));
      }
    });
    return ()=>{for(const door of doors)door.doorPivot.rotation.y=door.doorAngle;};
  };
}
