// 同一局只有一个时钟和一个指针。卡片取自同一批三维镜头，进房再按连续值驱动骨架。


const docs=[document,parent.document];
// 「在吗」的旧主页由独立窗口打开，只有本机的桌面端接收照片变化。
const album=new BroadcastChannel('nengmao-portrait');
let lastFace;
window.addEventListener('pagehide',()=>{end();album.close();},{once:true});
album.onmessage=({data})=>{
  if(!haunted())return;
  if(data.open && lastFace!=null)album.postMessage({face:pos(lastFace,240/150)});
  if(data.pointer){[x,y]=data.pointer;reset();}
};
const progress=new Map();
let x=0,y=0,hover,started,lowering,frame,previous,finish;
let tiles=[];
let quit;
parent.WW.bus.on('desktop:exit-look',target=>{quit=target;reset();});
export const haunted=()=>started!=null;
const clamp=n=>Math.max(-1,Math.min(1,n));

function move(e){
  const w=e.view;
  x=clamp(2*e.clientX/w.innerWidth-1);
  y=clamp(2*e.clientY/w.innerHeight-1);
  hover=e.target.closest('[data-room]:not(body),[data-recommend]');
}
function reset(){hover=null;}

export function gaze(id,now=parent.WW.clock.gameNow(),el){
  // 目录与主窗口同宽同高，每张脸从自己的位置望向同一个退出按钮。
  let dx=x,dy=y;
  if(quit){
    const target=quit.getBoundingClientRect();
    const view=(el||document.getElementById('player'))?.getBoundingClientRect();
    const ox=view?view.left+view.width/2:parent.innerWidth/2;
    const oy=view?view.top+view.height/2:parent.innerHeight/2;
    dx=clamp((target.left+target.width/2-ox)/120);
    dy=clamp((target.top+target.height/2-oy)/120);
  }
  const phase=(now-started)%7900;
  const bow=lowering==null?0:Math.min(1,(now-lowering)/650);
  const blink=bow || Math.max(0,1-Math.abs(phase-4300)/135);
  const near=progress.get(id)||0;
  return {x:dx,y:dy,blink,bow,near};
}

// 每个距离有九个方向和闭眼帧。悬停到一半离开，目光仍能转向。
function cell({x,y,blink,bow,near}){
  if(bow)return 79+(near>.5?4:0)+Math.ceil(bow*4);
  return Math.round(near*7)*10+(blink>.44 ? 9 : 4+3*Math.round(y*1.45)+Math.round(x*1.45));
}
// 图集每格 16:9。按容器高度等比缩放，窄容器从每格正中裁出头像。
function pos(i, aspect=16/9){
  const width=aspect/(16/9);
  return 100*(i%10+(1-width)/2)/(10-width)+'% '+100*Math.floor(i/10)/8+'%';
}
function paint(now){
  if(hover && !hover.matches(':hover'))reset();
  const id=hover?.dataset.room||hover?.dataset.recommend;
  if(id && id!=='momo' && !lowering){
    progress.set(id,Math.min(1,(progress.get(id)||0)+Math.min(now-previous,100)/2600));
  }
  previous=now;
  const face=cell({...gaze('momo',now),near:1});
  if(face!==lastFace){
    lastFace=face;
    for(const doc of docs){
      doc.documentElement.style.setProperty('--nm-eyes',pos(face));
      doc.documentElement.style.setProperty('--nm-portrait',pos(face,1));
    }
    album.postMessage({face:pos(face,240/150)});
  }
  for(const tile of tiles){
    const i=cell(gaze(tile.id,now,tile.el));
    if(i!==tile.index){
      tile.el.style.backgroundPosition=pos(i);
      tile.index=i;
    }
  }
  if(lowering && now-lowering>900){finish();return;}
  frame=parent.requestAnimationFrame(()=>paint(parent.WW.clock.gameNow()));
}
export function paintDirectory(){
  if(!haunted())return;
  reset();
  tiles=[];
  for(const doc of docs){
    for(const el of doc.querySelectorAll('#page .picture, #nm-rail .nm-cover, [data-recommend] .rec-th')){
      const data=el.closest('[data-room]:not(body),[data-recommend]').dataset;
      const id=data.room||data.recommend;
      if(id==='momo'){
        el.classList.add('nm-vacant');
        continue;
      }
      el.classList.add('nm-stare');
      el.style.setProperty('--nm-shot','url(/platform/gaze-momo.jpg)');
      const index=cell(gaze(id));
      el.style.backgroundPosition=pos(index);
      tiles.push({id,el,index});
    }
  }
}

export function begin(){
  if(haunted())return;
  started=previous=parent.WW.clock.gameNow();
  for(const doc of docs){
    doc.documentElement.classList.add('nm-occupied');
    doc.addEventListener('pointermove',move);
    doc.addEventListener('pointerleave',reset);
  }
  paintDirectory();
  paint(started);
}

export function bow(){
  if(!haunted() || !parent.WW.desktop.browsing)return Promise.resolve();
  lowering=parent.WW.clock.gameNow();
  return new Promise(resolve=>{finish=resolve;});
}

export function end(){
  if(!haunted())return;
  parent.cancelAnimationFrame(frame);
  for(const doc of docs){
    doc.removeEventListener('pointermove',move);
    doc.removeEventListener('pointerleave',reset);
    doc.documentElement.classList.remove('nm-occupied');
    doc.documentElement.style.removeProperty('--nm-eyes');
    doc.documentElement.style.removeProperty('--nm-portrait');
    for(const el of doc.querySelectorAll('.nm-stare,.nm-vacant')){
      el.classList.remove('nm-stare','nm-vacant');
      el.style.removeProperty('--nm-shot');
      el.style.removeProperty('background-position');
    }
  }
  tiles=[];
  finish?.();
  finish=started=lowering=hover=null;
  quit=null;
  album.postMessage({face:null});
  lastFace=null;
  progress.clear();
  x=y=0;
}
