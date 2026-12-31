// One display layer shared by the visitor's scene and the feather flash.
// The caller owns sound, the visibility clock and the story event.
import {corpse} from '/motions/models/death-room/body.js';
import {weather} from '/motions/models/death-room/room.js';

const instances=new WeakMap();

export function prepare(stage=window.WW.stage){
  if(!instances.has(stage)){
    instances.set(stage,build(stage).catch(e=>{instances.delete(stage);throw e;}));
  }
  return instances.get(stage);
}

async function build(stage) {
  const {renderer,rig,scene,camera}=stage;
  const root=renderer.domElement.parentElement;
  const room=root.firstElementChild;
  const body=corpse(rig);
  let layer;
  try{
    [layer]=await Promise.all([weather(),body.warmup(renderer,camera,scene)]);
  }catch(e){body.dispose();throw e;}
  // Warm the actual framebuffer variants too (MSAA, sRGB, local desk clipping).
  // Submit both draws in the same task so the viewer sees only the live room.
  body.enable();
  try{renderer.render(scene,camera);}
  finally{body.disable();renderer.render(scene,camera);}
  room.append(layer);
  let active=false,originalFilter,steam;
  function show(){
    if(active)return;
    originalFilter=root.style.filter;
    steam=stage.steamOn;
    stage.steam(false);
    body.enable();
    root.style.filter='grayscale(1) contrast(.96) brightness(.97)';
    layer.hidden=false;
    active=true;
    renderer.render(scene,camera);
  }
  function hide(){
    if(!active)return;
    body.disable();
    root.style.filter=originalFilter;
    layer.hidden=true;
    active=false;
    stage.steam(steam);
    renderer.render(scene,camera);
  }
  function dispose(){
    hide();body.dispose();layer.remove();instances.delete(stage);
  }
  return {show,hide,dispose,get active(){return active;}};
}
