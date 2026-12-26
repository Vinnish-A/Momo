import {touchKeys} from './touch.js';
// In a doorway input belongs exclusively to the room. The other screens keep their own clock.
import * as THREE from 'three';
import {createGloryRoom} from '/motions/fixtures/glory-room.js';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let door=null;
function openRenderer(host){
  host.hidden=false;
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.domElement.tabIndex=0;
  host.replaceChildren(renderer.domElement);
  renderer.domElement.focus();
  WW.stage.pause(true);
  return renderer;
}
function closeRenderer(host,r){
  r.dispose();
  host.replaceChildren();
  host.hidden=true;
  WW.stage.pause(false);
}
async function visit(id,{host,send,sound}){
  const visitor=id==='newcomer';
  const room=await createGloryRoom(id,{resident:!visitor,aspect:innerWidth/innerHeight});
  const render=openRenderer(host);
  const canvas=render.domElement, start=performance.now();
  const scope=new AbortController(), opts={signal:scope.signal};
  const draw=()=>render.render(room.scene,room.camera);
  let phase='hall',chain=0,open=0,last=0,impact=0,down=0,strength=0,touch=0;
  let result=false,done=false,playing=false;
  function resize(){
    room.resize(innerWidth/innerHeight);
    render.setSize(innerWidth,innerHeight);
    draw();
  }
  window.addEventListener('resize',resize,opts);
  const update=()=>{
    if(done)return;
    if(impact>.01||phase==='opening'){
      if(phase==='opening'){
        open=Math.min(1,(performance.now()-touch)/680);
        if(open>=1){
          phase='door';
          room.setView('threshold');
        }
      }
      impact*=.65;
      room.setDoor({open,chain,impact});
      draw();
    }
    requestAnimationFrame(update);
  };
  async function act(clip){
    playing=true;
    try {
      await WW.action.frame(id,clip==='hit'?'glory_resident_slap':'glory_resident_bind',()=>room[clip](e=>{
        if(e.phase==='impact')sound('crack_tick_2',.95);
        draw();
      }));
      WW.action.endTrack(id,true);
    }catch(err){ WW.action.endTrack(id,false); throw err }
    finally{ playing=false }
  }
  async function tap(t){
    if(playing||phase==='opening'||done||t-start<200)return;
    if(phase==='door'){
      await act('hit');
      phase='hit';
      return;
    }
    if(phase==='hit'){
      await act('bind');
      room.setResident('bound');
      room.setView('room');
      draw();
      phase='bound';
      return;
    }
    if(phase==='bound'){
      phase='screen';
      room.setView('desk');
      sound('keys');
      const still=new Image();
      still.src=WW.stage.snapshot({width:576,height:324});
      await still.decode();
      room.showFeed(still);
      draw();
      await wait(950);
      result=true;
      return;
    }
    if(phase!=='hall'||t-last<160)return;
    const interval=t-last;
    last=t;
    const seconds=(t-down)/1000;
    impact=1;
    if(visitor){
      sound('knock_hit_3');
      await send('knock');
      return;
    }
    if(id==='night'&&!chain){
      if(seconds>.45){
        chain=1;room.setView('hall');sound('key_brass_slide');
      }else{
        open=.11;room.setView('chain');sound('door_rattle');
      }
      return;
    }
    const gentle=seconds<.23;
    sound(gentle?'knock_hit_2':'knock_hit_9',gentle?.55:1);
    if(id==='cheese'&&gentle&&interval>250&&interval<780)strength=1;
    strength+=({cheese:.19,'27':interval<480?.2:.05,xiaoman:seconds>.38?.34:.045,night:.25})[id];
    if(strength>=1){phase='opening';touch=t;sound('door_creak')}
  }
  const hit=()=>tap(performance.now()).catch(e=>{console.error(e);scope.abort()});
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId);down=performance.now();
  },opts);
  canvas.addEventListener('pointerup',hit,opts);
  window.addEventListener('keydown',e=>{if(!e.repeat&&e.code==='KeyE')down=performance.now()},opts);
  window.addEventListener('keyup',e=>{if(e.code==='KeyE')hit()},opts);
  const key=document.createElement('kbd');
  key.className='door-key';key.textContent=id==='night'||id==='xiaoman'?'[ E ]　按住':'[ E ]';
  host.append(key);
  draw();update();
  return {id,ready:()=>result,close(){
    done=true;scope.abort();room.dispose();closeRenderer(host,render);
  }};
}

export async function play(ctx){
  const {state,host,send,sound}=ctx;
  const id=state.away||(state.node==='G4b'?'newcomer':null);
  if(door&&door.id!==id){
    door.close();door=null;
  }
  if(id){
    door??=await visit(id,ctx);
    if(door.ready()){
      await send('relogin',id);
      closeDoor();
    }else await send('tick');
    return;
  }
  if(state.tower){
    const {hunt}=await import('./tower.js');
    const r=openRenderer(host);
    let removeKeys;
    const ready=new MutationObserver(()=>{
      if(host.querySelector('.aim')){
        ready.disconnect();
        removeKeys=touchKeys(host);
      }
    });
    ready.observe(host,{childList:true});
    try{await hunt(ctx,r)}
    finally{ready.disconnect();removeKeys?.();closeRenderer(host,r)}
    return;
  }
  if(state.node==='W1'||state.node==='W2'){
    const {reclaim}=await import('./ending.js');
    await reclaim(ctx);
  }
}
export function closeDoor(){
  door?.close();door=null;
}
