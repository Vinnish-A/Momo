// 仅读最终姿势。用各顶点的世界位置复核接触，保留手掌、脚底和左臂的非最低点。
window.g0Support=new WeakMap();
window.chasePose = rig => {
  rig.root.updateMatrixWorld(true);
  const round=x=>Math.round(x*1e6)/1e6;
  const {walk,bracing}=rig.motion||{};
  const footPhase=walk ? Object.fromEntries(Object.entries(walk.feet).map(([side,f])=>[
    side,{phase:f.f,limit:f.support??g0Support.get(f),planted:f.planted??(f.f<=g0Support.get(f)),anchor:f.anchor?.toArray().map(round)}
  ])) : null;
  const mesh=rig.pursuer?.parts.Body_00_SKIN;
  const points={};
  if(mesh) {
    const v=mesh.position.clone();
    for(const [name,ids] of Object.entries({
      footL:[4243,4182,4195],footR:[4836,4775,4788],palmR:[3540,3497,3485,3480,3481,3486],forearmL:[2340,4397,4472]
    })) points[name]=ids.map(id=>mesh.getVertexPosition(id,v).applyMatrix4(mesh.matrixWorld).toArray().map(round));
  }
  return {
    instance:rig.root.uuid,action:rig.poseId,visible:rig.root.visible,
    bones:Object.fromEntries(rig.ch.bones.map(b=>[b.name,b.matrixWorld.elements.slice(12,15).map(round)])),
    step:walk?.step??null,lastStepSide:walk?.side||null,footPhase,bracing:!!bracing,points,
    support:walk ? Object.keys(footPhase).filter(side=>footPhase[side].planted) : null,
    contact:rig.contacts?.map(e=>({...e}))??null
  };
};
