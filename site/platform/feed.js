import * as THREE from 'three';
import {loadRig, makeRng} from '/motions/stage/rig.js';
import {Performer} from '/motions/stage/actions.js';
import {STAGE_CONFIG,windowRim,monitorPanel,placeMonitor} from '/js/stage/stage.js';
import {MOMO_MODEL_URL} from '/js/character-model.js';

export function screen() {
  const r = new THREE.WebGLRenderer({alpha:true,antialias:true});
  r.setSize(1280,720,false);
  return r;
}

export async function feed(id, renderer, onChop) {
  const {setup, vacant} = await import('/motions/fixtures/platform/'+id+'.js');
  const scene = new THREE.Scene(), cfg = structuredClone(STAGE_CONFIG);
  scene.background = new THREE.Color(0x263444);
  const camera = new THREE.PerspectiveCamera(30,16/9,.02,40);
  camera.position.set(...cfg.camera.pos);
  camera.lookAt(...cfg.camera.look);
  scene.add(camera);
  const rng = makeRng(id.charCodeAt(0)*73);
  const V=THREE.Vector3;
  function act(stream){
    const {channel,rig}=stream;
    let stare,preparing,shot=0;
    if(channel.setShot){
      // 机位可能先于第四幕选好，保留它，退出凝视后仍从这个机位继续。
      const select=channel.setShot;
      channel.setShot=index=>{shot=index;select(index);};
    }
    const prepareGaze=()=>preparing??=(async()=>{
      const {stageStare}=await import('/motions/fixtures/platform/stare.js');
      // 空房平时不加载人物。她入座时只把人物加入房间，书桌道具留在组内。
      const model=rig??await loadRig(MOMO_MODEL_URL,new THREE.Group(),cfg,rng);
      stare=stageStare({...stream,id,renderer,rig:model,advance});
    })();
    return {...stream,prepareGaze,draw(t,dt,voice,gaze){
      if(gaze)return stare.draw(dt,gaze,shot);
      stare?.restore();
      if(!vacant)advance(t,dt,voice);
      if(channel.render)channel.render(t);
      else renderer.render(scene,camera);
    }};
  }
  if (vacant) {
    const channel=await setup({THREE,scene,camera,renderer});
    return act({scene,camera,channel});
  }
  const rig = await loadRig(MOMO_MODEL_URL,scene,cfg,rng);
  // 和自习室正片共用边缘光。方向朝向各自的窗、监听灯和显示器。
  const [side, color, strength] = {
    asmr:[1,0x9fcfff,.80], study:[1,0xffdb90,.92], kitchen:[1,0xffba68,.69],
    sing:[-1,0xcdadff,1.05], game:[1,0x8be0ff,1.12],
    momo:[-1,0xffac74,.88]
  }[id];
  windowRim(rig,new V(.9*side,.42,-.12)).value.setHex(color).multiplyScalar(strength);
  rig.setGlow(.30);
  const perf = new Performer(rig, {cfg, camera, renderer, camPos:()=>camera.position.clone(),
    points:{monitor:new V(...cfg.monitor.look),window:new V(...cfg.window.pos),curtain:new V(-.54,1.54,-1.34),
      phone:new V(...cfg.phone.pos),keyboard:new V(...cfg.keyboard)}}, rng);
  perf.idle(false);
  const channel = await setup({THREE,scene,camera,rig,perf,renderer,cfg,onChop});
  if(id==='momo' && parent!==window){
    const map=new THREE.CanvasTexture(parent.WW.sidescreen.snapshot());
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=renderer.capabilities.getMaxAnisotropy();
    placeMonitor(scene,monitorPanel(new THREE.MeshBasicMaterial({map,toneMapped:false})));
  }
  function advance(t,dt,voice) {
    channel.before?.(t,dt,voice);
    perf.update(dt);
    channel.tick?.(t,dt,voice);
  }
  for (let i=0;i<36;i++) advance(0,1/30,0);
  return act({rig,perf,scene,camera,channel});
}
