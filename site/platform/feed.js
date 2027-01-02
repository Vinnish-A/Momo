import * as THREE from 'three';
import {loadRig, makeRng} from '/motions/stage/rig.js';
import {Performer} from '/motions/stage/actions.js';
import {Rain} from '/js/stage/rain.js';
import {STAGE_CONFIG,applyRoom,windowRim,monitorPanel,placeMonitor,streamWeather} from '/js/stage/stage.js';
import {MOMO_MODEL_URL} from '/js/character-model.js';

export {streamWeather};
const afternoon=streamWeather();
export function screen() {
  const r = new THREE.WebGLRenderer({alpha:true,antialias:true});
  r.setSize(1280,720,false);
  return r;
}

// 首页只复用正片的窗框坐标和雨滴绘制，不启动第二份导演或聊天。
async function previewRain(scene,cfg){
  const res=await fetch('/img/room/room.json');
  if(!res.ok)throw Error('自习室窗框 '+res.status);
  applyRoom(cfg,await res.json());
  const rain=new Rain(document.createElement('div'),cfg.window,makeRng(94));
  rain.layout(1280,720);
  const texture=new THREE.CanvasTexture(rain.cv);
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  const [x,y,w,h]=cfg.window.rect;
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(w*2,h*2),new THREE.ShaderMaterial({
    uniforms:{pane:{value:texture}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:'varying vec2 vUv; uniform sampler2D pane; void main(){gl_FragColor=texture2D(pane,vUv);}',
    transparent:true,depthWrite:false
  }));
  glass.geometry.translate(2*x+w-1,1-2*y-h,0);
  glass.frustumCulled=false;
  glass.renderOrder=-90;
  scene.add(glass);
  let last;
  return (sky,t)=>{
    const {dark}=sky;
    if(dark<.5)rain.blend('afternoon','twilight',2*dark);
    else rain.blend('twilight','night',2*dark-1);
    rain.setLevel(sky.rain);
    rain.draw(last===undefined ? 0 : Math.min(.08,Math.max(0,t-last)));
    texture.needsUpdate=true;
    last=t;
  };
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
    let stare,preparing,lastDark,weatherTime=0;
    const preview=id==='momo' ? {
      prepareGaze(){
        return preparing??=import('/motions/fixtures/platform/stare.js').then(({stageStare})=>{
          stare=stageStare({...stream,renderer,cfg});
        });
      },
      restoreGaze(){stare?.restore();},
    } : null;
    function setWeather(sky,t){
      if(!sky.held)weatherTime=t;
      channel.weather(sky,weatherTime);
      if(id==='momo')drops(sky,weatherTime);
      if(rig && sky.dark!==lastDark){
        lastDark=sky.dark;
        if(lastDark<.5)edge.copy(warm).lerp(dusk,lastDark*2);
        else edge.copy(dusk).lerp(cool,lastDark*2-1);
        rig.setGlow(.30-.12*lastDark);
      }
    }
    return {...stream,...preview,setWeather,draw(t,dt,voice,gaze,sky=afternoon){
      setWeather(sky,t);
      if(gaze)return stare.draw(dt,gaze);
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
    lantern:[1,0x9aafff,.62], vinyl:[1,0x8fbcde,.78], momo:[-1,0xffac74,.88]
  }[id];
  const edge=windowRim(rig,new V(.9*side,.42,-.12)).value;
  const warm=new THREE.Color(0xffb47d).multiplyScalar(id==='game'?.50:.87);
  const dusk=new THREE.Color(0xf08b93).multiplyScalar(.69);
  const cool=new THREE.Color(['study','kitchen','momo'].includes(id)?0x8aaaf0:color).multiplyScalar(strength*.74);
  rig.setGlow(.30);
  const perf = new Performer(rig, {cfg, camera, renderer, camPos:()=>camera.position.clone(),
    points:{monitor:new V(...cfg.monitor.look),window:new V(...cfg.window.pos),curtain:new V(-.54,1.54,-1.34),
      phone:new V(...cfg.phone.pos),keyboard:new V(...cfg.keyboard)}}, rng);
  perf.idle(false);
  const channel = await setup({THREE,scene,camera,rig,perf,renderer,cfg,onChop});
  const drops=id==='momo' ? await previewRain(scene,cfg) : null;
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
