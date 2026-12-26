// One point per witnessed event, grouped by speaker. No access to the five-act replay.
export function orbit(host, events) {
  const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
  host.prepend(canvas);
  const colors=['#bda55e','#c99251','#966436','#d5ab6f','#845c35','#b48640'];
  const tracks=['newcomer','cheese','27','xiaoman','night','momo'];
  const start=performance.now();
  function draw(now){
    if(!canvas.isConnected)return;
    const d=Math.min(devicePixelRatio,2), w=innerWidth,h=innerHeight;
    if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){
      canvas.width=w*d;canvas.height=h*d;
    }
    c.setTransform(d,0,0,d,w*d/2,h*d/2);
    c.clearRect(-w/2,-h/2,w,h);
    c.rotate(-.21);
    const t=(now-start)/1000,r=Math.min(w*.39,h*.68);
    c.globalAlpha=Math.min(1,t*.8);
    for(let i=0;i<6;i++){
      const radius=r*(.8+i*.07);
      const points=events.filter(e=>e.actor===tracks[i]);
      c.strokeStyle=colors[i]+'85';
      c.lineWidth=.65;
      c.beginPath();c.ellipse(0,0,radius,radius*.63,0,0,2*Math.PI);c.stroke();
      for(const e of points){
        const a=6.283*(e.id/(events.at(-1).id+1))+t*(.026+i*.005);
        const x=Math.cos(a)*radius, y=Math.sin(a)*radius*.63;
        const n=e.kind==='order'||e.kind==='enter'||e.kind==='promise'?5:2;
        c.shadowBlur=12;c.shadowColor='#ecc36b';
        c.fillStyle=colors[i];c.beginPath();c.arc(x,y,n,0,2*Math.PI);c.fill();
        c.shadowBlur=0;
      }
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

export async function reclaim({send,perform,sound}){
  const main=document.querySelector('main');
  const feed=document.querySelector('#feed');
  main.classList.add('last');
  WW.stage.snapStare(6000);
  const key=document.createElement('kbd');
  key.className='door-key';key.textContent='[ E ]';
  feed.append(key);
  await new Promise(resolve=>{
    const scope=new AbortController();
    const strike=()=>{scope.abort();key.remove();resolve()};
    window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat)strike()},{signal:scope.signal});
    feed.addEventListener('click',strike,{signal:scope.signal});
  });
  let hit=false;
  const off=WW.stage.performer.on('motionCue',({phase})=>{
    if(phase!=='impact')return;
    hit=true;
    sound('apex_wraith_shatter');
    feed.animate([{filter:'brightness(9)'},{filter:'brightness(.35)'},{filter:'brightness(1)'}],500);
    WW.stage.glitch('hiccup',120);
  });
  try{
    await perform('glory_final_slap');
    if(!hit)throw Error('missing final impact');
    await send('reclaim');
  }finally{off()}
}
