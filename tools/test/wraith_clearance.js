async ({scenario,hz,side})=>{
  const {state:s,stepSimulation,monsterRig:rig,THREE:T}=traceRig, l=tongzilouLab;
  await l.whenAssetsReady();
  l.submitKeypadCode(l.getState().keypadCode);
  l.applyPreset('monster_chase');
  const W=Math.PI/2,E=-W;
  const common={active:true,z:0,floor:5,y:12.8,stunTimer:0,losDuration:0,onStairs:false};
  let tick=0;
  function step(n,input){
    for(let i=0;i<n;i++)stepSimulation(1/60,++tick/60,input);
  }
  if(scenario==='door'){
    l.setWraith({...common,x:4.5*side,mode:'chase'});
    l.setPose({x:side*1.34,z:-1,floor:5,y:12.8,zone:'corridor',yaw:0,pitch:0});
    step(70,{live:true,yaw:0,forceSprint:true,forceFwd:true});
  }else if(scenario==='guard'){
    l.setWraith({...common,x:14,mode:'away'});
    l.rest();
    l.setPose({x:8,z:-.32,y:12.8,floor:5,yaw:0,zone:'corridor',pitch:-.14});
    l.listenFocusedDoor(); l.listenFocusedDoor();
    const run=(n,back=false)=>step(n,{live:true,yaw:W,forceFwd:!back,forceBack:back,forceSprint:true});
    run(68); run(68,true); step(1,{live:true,yaw:0}); l.listenFocusedDoor();
    run(134); step(22,{live:true,yaw:W});
  }else{
    l.setPose({x:0,z:0,floor:4,y:9.6,zone:'corridor',yaw:E,pitch:0});
    l.setWraith({...common,floor:4,y:9.6,x:scenario==='rush'?13:4.2,mode:'chase',yaw:E});
    rig.blinkCooldown=6;
  }
  const floor=s.floor, m=s.monster;
  // 用关卡中三根墙柱的实际边界。遍历可见蒙皮的索引，保留产生最大穿入的顶点和主骨。
  const boxes=window.piers[floor].map(mesh=>new T.Box3().setFromObject(mesh));
  const parts=[];
  rig.root.traverseVisible(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    const a=mesh.geometry.attributes,index=[...new Set(mesh.geometry.index.array)];
    const bones=[],points=[];
    for(const j of index){
      let k=j*4;
      for(let i=k+1;i<j*4+4;i++)if(a.skinWeight.array[i]>a.skinWeight.array[k])k=i;
      bones[j]=mesh.skeleton.bones[a.skinIndex.array[k]].name;
      points[j]=new T.Vector3();
    }
    parts.push({mesh,index,bones,points});
  });
  const body=parts.find(p=>p.mesh.name==='Body_00_SKIN');
  const arms=body.index.filter(j=>/^(lowerArm|hand|thumb|index|mid|ring|little)/.test(body.bones[j]));
  const torso=parts.filter(p=>['Tops_01_CLOTH','Bottoms_01_CLOTH'].includes(p.mesh.name));
  for(const name of ['Hair_00_HAIR','looseHair','Tops_01_CLOTH','Bottoms_01_CLOTH']){
    if(!parts.some(p=>p.mesh.name===name && p.index.length))throw Error('缺少蒙皮 '+name);
  }
  for(const side of ['L','R']){
    if(!arms.some(j=>body.bones[j]==='lowerArm'+side))throw Error('缺少前臂 '+side);
  }
  // 只取衣身、短裤。衣袖本来就套在上臂上，袖口不当成躯干。
  for(const part of torso){
    const {mesh,points}=part,idx=mesh.geometry.index.array,pos=mesh.geometry.attributes.position;
    part.triangles=[];
    for(let j=0;j<idx.length;j+=3){
      const ids=[idx[j],idx[j+1],idx[j+2]];
      if(ids.some(i=>pos.getY(i)>1.16 && Math.abs(pos.getX(i))>.168))continue;
      part.triangles.push(new T.Triangle(...ids.map(i=>points[i])));
    }
  }
  // 穿入量取蒙皮点至最近三角面的欧氏距离。两条正交直线均穿过衣身且点在两面之间时才算。
  const ray=new T.Ray(),hit=new T.Vector3(),tmp=new T.Vector3();
  function depth(test,point,limit){
    const {bounds,triangles,layers}=test;
    if(!bounds.containsPoint(point))return 0;
    const at=layers[Math.floor((point.y-bounds.min.y)*40)];
    if(!at)return 0;
    for(const axis of ['x','z']){
      ray.origin.copy(point);
      ray.origin[axis]=bounds.min[axis]-.01;
      ray.direction.set(0,0,0)[axis]=1;
      let low=-Infinity,high=Infinity,enter=false,leave=false;
      for(const t of at){
        if(!ray.intersectTriangle(t.a,t.b,t.c,false,hit))continue;
        const d=hit[axis]-point[axis];
        if(d<0 && d>low){
          low=d;
          enter=t.getNormal(tmp)[axis]<0;
        }else if(d>=0 && d<high){
          high=d;
          leave=t.getNormal(tmp)[axis]>0;
        }
      }
      if(!enter||!leave||Math.min(-low,high)<=limit)return 0;
    }
    let nearest=Infinity;
    for(const t of triangles){
      const d=t.closestPointToPoint(point,tmp).distanceToSquared(point);
      if(d<=limit*limit)return 0;
      nearest=Math.min(nearest,d);
    }
    return Math.sqrt(nearest);
  }
  function sample(i){
    rig.root.updateMatrixWorld(true);
    const row={i,id:rig.poseId,root:[m.x,m.y,m.z],time:rig.motion.t,gap:Math.hypot(m.x-s.px,m.z-s.pz),
      caught:s.grabbed,offer:m.offer,outcome:rig.motion.pursuitReach?.outcome,contacts:rig.contacts.map(h=>h.part),hits:{}};
    if(!rig.root.visible)throw Error('角色未显示 '+i);
    function record(kind,d,part,j){
      if(d<=(row.hits[kind]?.d||0))return;
      row.hits[kind]={d,mesh:part.mesh.name,bone:part.bones[j],j,point:part.points[j].toArray()};
    }
    for(const part of parts){
      const {mesh,index,points}=part;
      for(const j of index){
        const p=mesh.getVertexPosition(j,points[j]).applyMatrix4(mesh.matrixWorld);
        if(!Number.isFinite(p.x+p.y+p.z))throw Error('无效顶点 '+mesh.name+' '+j);
        if(p.y<m.y)record('floor',m.y-p.y,part,j);
        for(const {min,max} of boxes){
          if(p.z<=min.z||p.z>=max.z||p.x<=min.x||p.x>=max.x)continue;
          const d=Math.min(p.x-min.x,max.x-p.x,p.z-min.z,max.z-p.z,p.y-min.y,max.y-p.y);
          record('wall:'+mesh.name,d,part,j);
        }
      }
    }
    for(const part of torso){
      const b=part.bounds=new T.Box3();
      for(const j of part.index)b.expandByPoint(part.points[j]);
      // 每 25 mm 分一层加快射线筛选。每个候选点再对所有衣身三角形求最近距离。
      part.layers=[];
      const band=p=>Math.floor((p.y-b.min.y)*40);
      for(const t of part.triangles){
        const a=band(t.a),c=band(t.b),d=band(t.c);
        for(let k=Math.min(a,c,d);k<=Math.max(a,c,d);k++)(part.layers[k]??=[]).push(t);
      }
      for(const j of arms){
        const key='arm:'+body.bones[j].at(-1)+':'+part.mesh.name;
        const d=depth(part,body.points[j],row.hits[key]?.d||0);
        if(d)record(key,d,body,j);
      }
    }
    return row;
  }
  // 相同初距，分别在约 2.1、1.7、1.2 米时撤步。由关卡和动作自行决定抓获及失衡。
  const retreat={miss:1,stagger:1.18,fall:1.424}[scenario];
  const rows=[];
  for(let i=0;i<hz*(scenario==='guard'?8:6)&&!s.grabbed;i++){
    const t=i/hz,d=t*60-100;
    const input=scenario==='door'
      ? {yaw:d<0?side*2.4:d<53?side*W:d<102?side*3.14:side*2.89,forceFwd:d>=0&&d<102,forceBack:d>=102}
      : {yaw:E,forceBack:retreat!==undefined&&t>=retreat&&t<2.7};
    stepSimulation(1/hz,10+t,{live:true,forceSprint:true,...input});
    rows.push(sample(i));
  }
  return rows;
}
