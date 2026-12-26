import * as T from 'three';
import { createGloryHall } from '/motions/fixtures/glory-hall.js';
import { createGloryRunner } from '/motions/fixtures/glory-runner.js';
import {WASHROOM} from '/motions/fixtures/glory/washroom.mjs';
import {Hunt,doorX,stairSample,dialSample} from './hunt.mjs';

export async function hunt({state,host,send,sound},renderer){
  const h=new Hunt({...state.tower,offered:state.node==='G6'&&state.tower.offered},WASHROOM);
  if(state.node==='G6'&&!h.offer)await send('run');
  const [hall,runner]=await Promise.all([createGloryHall(),createGloryRunner()]);
  hall.scene.add(runner.root);
  const camera=new T.PerspectiveCamera(72,innerWidth/innerHeight,.04,70);
  const map=document.createElement('canvas');
  map.width=720;map.height=360;map.className='glory-map';
  const compass=document.createElement('canvas');
  compass.width=compass.height=136;compass.className='glory-radar';
  const cross=document.createElement('kbd');cross.textContent='·';cross.className='aim';
  host.append(map,compass,cross);
  const canvas=renderer.domElement;
  let leak;
  let trapTime=0,pitch=0,yaw=-Math.PI/2,old=performance.now(),nextStep=0,floor=0,index=0,opened=false;
  let attack=false,press=null,wasClimbing=false,enteredFrom=0,turns=0,lastButton=-1,lastMail=0;
  const keys=new Set(),scope=new AbortController(), bind=(el,event,fn)=>el.addEventListener(event,fn,{signal:scope.signal});
  const panel=on=>{opened=on;map.hidden=!on};
  panel(false);
  bind(window,'keydown',e=>{
    keys.add(e.code);
    if(e.code==='Tab'){e.preventDefault();panel(true)}
    if(opened&&/^Digit[1-4]$/.test(e.code))index=Number(e.code.slice(-1))-1;
    if(e.repeat||opened||attack)return;
    if(e.code==='KeyE')h.touch();
    if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      if(h.climb(e.code==='ArrowUp'?1:-1))enteredFrom=yaw;
    }
  });
  bind(window,'keyup',e=>{keys.delete(e.code);if(e.code==='Tab')panel(false)});
  bind(window,'blur',()=>{keys.clear();panel(false);press=null});
  bind(document,'visibilitychange',()=>{if(document.hidden&&leak)leak.volume=0});
  bind(window,'resize',()=>{
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
  bind(canvas,'pointerdown',e=>{
    if(e.button===0&&e.isPrimary&&!opened)press={id:e.pointerId,drag:0,x:e.clientX,y:e.clientY};
  });
  bind(canvas,'pointermove',e=>{
    if(press?.id===e.pointerId)press.drag=Math.max(press.drag,
      Math.hypot(e.clientX-press.x,e.clientY-press.y));
    if(opened||!e.buttons||h.me.stairs)return;
    yaw+=e.movementX*.006;pitch=T.MathUtils.clamp(pitch-e.movementY*.004,-.8,.8);
  });
  bind(canvas,'pointerup',e=>{
    const click=e.pointerType==='mouse'&&press?.id===e.pointerId&&press.drag<5&&
      Math.hypot(e.clientX-press.x,e.clientY-press.y)<5;
    press=null;
    if(!click||opened||h.handover||h.outcome)return;
    if(h.offer){if(h.distance<=2.6)attack=true}
    else h.touch();
  });
  bind(canvas,'pointercancel',()=>{press=null});
  bind(map,'pointerdown',e=>{
    const r=map.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*720,y=(e.clientY-r.top)/r.height*360;
    if(y<44){index=Math.floor(x/180);return}
    const j=Math.floor((y-44)/50),row=(y-44)%50,col=Math.floor((x-58)/70);
    if(col<0||col>=9||j>5||row>44)return;
    const n=col+1+(row>=22?9:0);
    if(h.place(index,6-j,n))sound('key_near');
  });
  function drawMap(){
    const c=map.getContext('2d');
    c.clearRect(0,0,720,360);c.font='15px monospace';
    ['呼救','雨声','门缝','跳闸'].forEach((t,i)=>{
      c.fillStyle=index===i?'#ffc7a0':'#879993';
      c.fillText((i+1)+'  '+t,28+i*180,28);
    });
    for(let j=0;j<6;j++){
      c.fillStyle=6-j===floor?'#dfb887':'#839991';
      c.fillText((6-j)+'F',19,76+j*50);
      for(let k=0;k<18;k++){
        const t=h.traps.findIndex(t=>t.floor===6-j&&t.number===k+1);
        const x=58+(k%9)*70,y=44+j*50+(k>=9?22:0);
        c.fillStyle=t===-1?'#24312f':t===index?'#955345':'#445d54';
        c.fillRect(x,y+1,67,20);
        if(t!==-1){
          const trap=h.traps[t];
          const wait=trap.at>h.time?(trap.at-h.time)/2.5:(trap.ready-h.time)/10;
          c.fillStyle=trap.at>h.time?'#bf735b':'#bcaa80';
          if(wait>0)c.fillRect(x,y+19,67*wait,2);
        }
        c.fillStyle='#d8e3d7';
        c.fillText(t===-1?String(k+1).padStart(2,'0'):'◆'+(t+1),x+20,y+16);
      }
    }
  }
  function radar(){
    const c=compass.getContext('2d'),n=h.lastNoise;
    c.clearRect(0,0,136,136);
    for(let f=1;f<=6;f++){
      const stairs=h.runner.stairs;
      const active=stairs?f===stairs.from||f===stairs.to:f===h.runner.floor;
      c.lineWidth=active?3:1;
      c.strokeStyle=active?'#e9d9ae':'#a2c3bc55';
      c.beginPath();c.arc(68,68,10+f*8,0,Math.PI*2);c.stroke();
    }
    if(n&&h.time-n.at<4){
      c.globalAlpha=1-(h.time-n.at)/4;
      const x=68+Math.sign(n.x)*(10+n.floor*8);
      const glow=c.createRadialGradient(x,68,0,x,68,12);
      glow.addColorStop(0,'#ffc3a6');glow.addColorStop(.42,'#d56343dd');glow.addColorStop(1,'#93311500');
      c.fillStyle=glow;c.fillRect(x-12,56,24,24);c.globalAlpha=1;
    }
    c.fillStyle='#e9d9ae';c.font='14px monospace';c.fillText(floor+'F',60,73);
    c.fillRect(10,133,h.slow*38,2);
  }
  function hardware(){
    const {contact,gate}=h;
    const action={};
    hall.setMailbox(h.mailOpen);
    const dial=gate==='code'?dialSample(state.tower.digits,contact):null;
    const key=dial?.key??-1;
    hall.setKeypad(key);
    if(contact>0&&h.runner.floor===1){
      if(gate==='mail'){
        action.target=hall.mailGrip();
        action.weight=T.MathUtils.smoothstep(contact,0,.39)*(1-T.MathUtils.smoothstep(contact,h.rushed?2.2:3.94,h.rushed?2.42:4.16));
      }else if(dial){
        action.target=new T.Vector3(dial.x,dial.y,dial.z);
        action.weight=dial.weight;
      }else{
        action.target=new T.Vector3(-6,1.23,-1.345);
        action.weight=T.MathUtils.smoothstep(contact,0,.22)*(1-T.MathUtils.smoothstep(contact,.41,.68));
      }
    }
    if(lastMail===0&&h.mailOpen>0)sound('mailbox_jam_rattle',.75);
    if(key>=0&&lastButton!==dial.index)sound('key_near',.53);
    if(lastMail>0&&h.mailOpen===0)sound('key_brass_slide');
    lastButton=key>=0?dial.index:-1;
    lastMail=h.mailOpen;
    return action;
  }
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  function view(dt,moving){
    const a=h.me,b=h.runner;
    if(a.floor!==floor){floor=a.floor;hall.setFloor(floor)}
    if(a.stairs){
      const {p,heading}=stairSample(a.stairs,h.time);
      yaw=angle(enteredFrom,Math.PI-heading,T.MathUtils.smoothstep(p,0,.17));
      pitch=.16*(a.stairs.to-a.stairs.from)*Math.sin(Math.PI*p);
      canvas.style.opacity=String(T.MathUtils.smoothstep(Math.abs(p-.5),0,.068));
      wasClimbing=true;
    }else if(wasClimbing){
      yaw=-Math.sign(a.x)*Math.PI/2;pitch=0;
      canvas.style.opacity='1';
      wasClimbing=false;
    }
    const sway=a.stairs ? .045 : moving&&h.time>=h.stunned ? .024 : 0;
    camera.position.set(a.x,a.y+1.51+sway*Math.sin(h.time*10),a.z);
    const lookDown=h.offer?T.MathUtils.smoothstep(h.hesitate,0,1)*.12:0;
    camera.rotation.set(pitch-lookDown,-yaw,0,'YXZ');
    runner.root.visible=floor===b.floor;
    runner.root.position.set(b.x,b.y,b.z);
    runner.root.rotation.y=angle(runner.root.rotation.y,b.heading,1-Math.exp(-dt*16));
    const interaction=hardware();
    if(h.counter!==turns){
      turns=h.counter;sound('breath_in_2');
    }
    const lock=T.MathUtils.smoothstep(h.stunned-h.time,0,.35);
    interaction.look=lock*Math.sign(a.x-b.x||1);
    WW.action.frame('newcomer','glory_pen_runner',()=>{
      runner.update(h.time,b.speed,h.offering,interaction);
      if(h.handover>0)runner.handover(h.handover,camera.localToWorld(new T.Vector3(.055,-.092,-.29)));
    });
    hall.setLights({x:a.x,blackout:h.dark>h.time,door:runner.root.visible?Math.min(9,Math.max(1,Math.round((b.x+16)/4)+1)):0});
    if(trapTime<h.blink){
      trapTime=h.blink;
      sound(['knock_hit_5','rain_gutter','door_rattle','glitch_burst'][h.activeTrap]);
    }
    if(h.progress&&floor===h.floor)hall.setDoor(h.number,T.MathUtils.smoothstep(h.progress,.12,.8));
    if(h.sheltered&&floor===3)hall.setDoor(14,h.delay>0 ? .74 : 0);
    // A leaking wash room is audible through either doorway. On 5F it
    // masks the footsteps, especially in the connecting passage.
    const w=h.wash;
    const nearWater=1-T.MathUtils.smoothstep(Math.hypot(a.x-w.mouth(a.x),Math.max(w.wall-a.z,0)),1,5);
    if(nearWater&&!leak){
      leak=sound('real/water_room_leak',0);
      if(leak)leak.loop=true;
    }
    if(leak)leak.volume=nearWater*(floor===5?.78:.29);
    if(h.time>nextStep&&(a.stairs||runner.root.visible&&b.speed>0)){
      const volume=a.stairs?.6:Math.max(.07,.8-Math.hypot(a.x-b.x,a.z-b.z)*.035);
      sound('step_real_'+(1+Math.floor(h.time*3)%6),volume*(floor===5?1-nearWater*.76:1));
      nextStep=h.time+.34;
    }
    cross.textContent=h.canTouch?'[ E ]':!h.offer&&!a.stairs&&Math.abs(a.x)>16?'↑ ↓':'·';
    cross.classList.toggle('near',cross.textContent!=='·');
    cross.style.opacity=String(1-.8*lock);
    renderer.render(hall.scene,camera);
    radar();if(opened)drawMap();
  }
  try{
    while(!h.outcome){
      const now=await new Promise(requestAnimationFrame);
      const dt=Math.min((now-old)/1000,.12);old=now;
      if(document.hidden)continue;
      if(attack){
        await send('run');
        h.refuse();
        old=performance.now();
        attack=false;
        continue;
      }
      const axis=(pos,neg)=>Number(keys.has(pos))-Number(keys.has(neg));
      yaw+=axis('ArrowRight','ArrowLeft')*dt*2.6;
      const dx=axis('KeyW','KeyS'),dz=axis('KeyD','KeyA'),len=Math.max(1,Math.hypot(dx,dz));
      const vx=Math.sin(yaw),vz=-Math.cos(yaw);
      h.step(dt,(dx*vx-dz*vz)/len,(dx*vz+dz*vx)/len,opened);
      view(dt,dx||dz);
    }
    if(h.outcome==='deliver')sound('door_rattle');
    if(h.outcome==='seize')sound('crack_tick_2');
    leak?.pause();
    await send(h.outcome);
    if(h.outcome!=='deliver'){
      scope.abort();
      canvas.style.opacity='1';cross.style.opacity='1';
      map.hidden=compass.hidden=true;
      runner.root.visible=false;
      await rush(hall,camera,renderer,h,cross,sound);
    }
  } finally{
    leak?.pause();
    scope.abort();WW.action.endTrack('newcomer');runner.dispose();hall.dispose();
  }
}


// Once the pen changes hands, the lit path leads home. The three impacts remain playable.
async function rush(hall,camera,renderer,h,cross,sound){
  const goal=doorX(h.number),side=h.number<=9?-1:1;
  let floor=h.me.floor;
  cross.textContent='';
  const tween=(seconds,fn)=>new Promise((resolve,reject)=>{
    let prior=performance.now(),elapsed=0;
    function frame(now){
      try{
        if(!document.hidden)elapsed+=Math.min(.08,(now-prior)*.001);
        prior=now;
        const p=Math.min(1,elapsed/seconds);
        fn(p);
        renderer.render(hall.scene,camera);
        if(p>=1)resolve();else requestAnimationFrame(frame);
      }catch(e){reject(e)}
    }
    requestAnimationFrame(frame);
  });
  for(const point of h.wash.wayOut(h.me)){
    const from=camera.position.clone();
    const distance=Math.hypot(from.x-point.x,from.z-point.z);
    if(distance<.001)continue;
    const target=new T.Vector3(point.x,1.51,point.z);
    const heading=target.clone().sub(from).setY(0).normalize();
    sound('step_real_3');
    await tween(Math.max(.08,distance/6),p=>{
      camera.position.lerpVectors(from,target,p);
      camera.lookAt(camera.position.clone().add(heading));
      hall.setLights({x:camera.position.x});
    });
  }
  while(floor!==h.floor){
    const dir=Math.sign(h.floor-floor);
    const x=camera.position.x;
    const exit=Math.sign(x||1)*18;
    sound('step_real_3');
    await tween(.58,p=>{
      camera.position.set(x+(exit-x)*p,1.51+.14*p,0);
      camera.lookAt(exit*1.2,1.55,0);
      hall.setLights({x:camera.position.x,door:h.number});
    });
    const flight={from:floor,to:floor+dir,x:exit,z:0,side:Math.sign(exit),start:0,duration:1};
    await tween(.92,p=>{
      const at=stairSample(flight,p);
      renderer.domElement.style.opacity=String(T.MathUtils.smoothstep(Math.abs(p-.5),0,.16));
      hall.setFloor(at.floor);
      camera.position.set(at.x,at.y+1.51,at.z);
      camera.rotation.set(0,at.heading-Math.PI,0,'YXZ');
    });
    floor+=dir;
  }
  const from=camera.position.clone();
  const dist=Math.abs(goal-from.x);
  let lit;
  await tween(Math.max(1.05,dist/9),p=>{
    const q=1-Math.pow(1-p,1.65);
    const x=from.x+(goal-from.x)*q;
    camera.position.set(x,1.5+.03*Math.sin(p*dist*2),from.z*(1-q));
    camera.lookAt(goal,1.42,side*1.5);
    hall.setLights({x,door:h.number});
    const lamp=Math.round(x/4);
    if(lamp!==lit){sound('step_real_4');lit=lamp}
  });
  cross.classList.add('near');
  for(let n=1;n<=3;n++){
    cross.textContent='[ E ]';
    await new Promise(resolve=>{
      const ctrl=new AbortController();
      const hit=()=>{ctrl.abort();resolve()};
      window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat)hit()},{signal:ctrl.signal});
      renderer.domElement.addEventListener('click',hit,{signal:ctrl.signal});
    });
    cross.textContent='';
    sound('knock_hit_'+(2*n+1));
    await tween(n===3?.62:.3,p=>{
      const lunge=Math.sin(Math.PI*p)*.32;
      camera.position.z=side*(lunge+(n===3?p:0));
      hall.setDoor(h.number,n===3?p:.035*lunge);
    });
  }
}
