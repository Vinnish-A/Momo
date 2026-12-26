import {orbit} from './ending.js';
import {createStage} from '/js/stage/stage.js';
const $=q=>document.querySelector(q);
const names={newcomer:'新人',cheese:'芝士焗饭','27':'27',xiaoman:'小满',night:'夜航',momo:'寞寞'};
let state, sid=sessionStorage.getItem('glory'), selected='newcomer', busy=false, performing=false;
const edits={}, tabs={}, dragged=new Set();
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const input=$('input'), track=$('#edge'), veil=$('#veil'), host=$('#scene');
let enabled=false;
function sound(name,gain=.6){
  if(!enabled)return;
  const a=new Audio('/audio/sfx/'+name+'.mp3'); a.volume=gain;
  a.play().catch(console.error);
  return a;
}
const stamp=t=>new Date(t*1000).toISOString().slice(11,19);
let running=false, impactPending=false;
let mutedForTyping=false;
const hitAudio=new Audio('/audio/sfx/sting_hit.mp3');
hitAudio.preload='auto';
input.addEventListener('compositionstart',()=>mutedForTyping=true);
input.addEventListener('compositionend',()=>mutedForTyping=false);

async function interrupt(){
  // The actress knows the question that was put to her, not the private reaction.
  if(document.hidden||mutedForTyping||!host.hidden||document.activeElement===input&&input.value)return;
  impactPending=false;
  const stage=WW.stage;
  const feed=$('#feed');
  await perform('stare_silent',{ms:1150});
  if(document.hidden||mutedForTyping){impactPending=true;return}
  feed.classList.add('impact');
  const stop=stage.on('shot',({name})=>{
    if(name==='lunge'){hitAudio.currentTime=0;hitAudio.play().catch(console.error)}
  });
  try{
    await WW.action.frame('momo','lunge',()=>stage.lunge(580));
  }finally{
    stop();stage.shot('stream');stage.snapStare(1300);feed.classList.remove('impact');
    WW.action.endTrack('momo');
  }
}

const director={st:{stage:2,ended:false},peakQuiet:()=>performing&&state.node!=='G1'};
Object.assign(WW,{director,climax:{running:false},games:{running:false},
  audio:{glitch:()=>sound('glitch_stut_1'),sting:()=>sound('sting_hit')},
  ui:{blackout:on=>$('#player').style.opacity=on?'0':'1'}});
let chain=Promise.resolve();
function send(...args){
  const result=chain.then(()=>submit(...args));
  chain=result.then(()=>{},error=>{console.error(error);running=false});
  return result;
}

async function fetchState(move) {
  const options=move?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(move)}:{};
  const r=await fetch('/api/glory'+(sid?'/'+sid:''),options);
  if(!r.ok) throw Object.assign(Error('glory '+r.status+' '+(move?.op||'load')),{status:r.status});
  return r.json();
}
async function request(move){
  // Retrying the same revision cannot apply the same choice twice.
  let retries=0;
  while(true){
    try{
      return await fetchState(move);
    }catch(err){
      if(err.status===409||err.status===422&&['gray','connect','offset','knock'].includes(move.op)){
        console.warn('glory: refresh after invalidated opportunity',move.op,err.status);
        return fetchState();
      }
      if(err.status!==503&&!(err instanceof TypeError))throw err;
      console.warn('glory: stream unavailable',move.op,err.status);
      WW.stage.glitch('hiccup',500);
      if(++retries===1){await pause(900);continue}
      await new Promise(resolve=>{
        const key=document.createElement('button');
        key.className='retry';key.textContent='[ E ]';
        document.body.append(key);
        const controller=new AbortController();
        const retry=()=>{controller.abort();key.remove();resolve()};
        key.onclick=retry;
        window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.isComposing)retry()},{signal:controller.signal});
        window.addEventListener('online',retry,{signal:controller.signal});
      });
    }
  }
}
async function submit(op,target='',text=''){
  if(busy)throw Error('simultaneous moves');
  busy=true;
  try{
    if(op==='gray'&&!state.drafts[target])return false;
    const next=await WW.lag.cover(request({revision:state.revision,op,target,text}));
    const old=state;
    state=next;
    if(state.events.some(e=>e.answer&&e.id>last))impactPending=true;
    if((old.away||old.node==='G4b')&&!state.away&&state.node!=='G4b'){
      (await import('./scene.js')).closeDoor();
    }
    render();
    return op!=='gray'||next.events.some(e=>e.id>(old.events.at(-1)?.id||0)&&e.kind==='gray'&&e.target===target&&e.text===text);
  } finally {busy=false}
}
function shift(){
  if(!['G0a','G0b','G1'].includes(state.node)||state.gone.includes(selected)||state.away)return;
  return send('offset',selected);
}
$('#player').addEventListener('click',shift);
function select(a){
  edits[selected]=input.value; selected=a;
  input.value=edits[a]||'';render();
}
function log(id,events){
  const el=$(id+' .scroll');
  const key=selected+':'+events.map(e=>e.id).join(',');
  if(el.dataset.key===key)return;
  el.dataset.key=key;
  const atEnd=el.scrollHeight-el.scrollTop-el.clientHeight<25;
  el.replaceChildren(...events.map(e=>{
    const p=document.createElement('p'), time=document.createElement('small'), who=document.createElement('b');
    time.textContent=stamp(e.tick).slice(3);
    who.textContent=({gray:'灰字',question:'匿名',accept:'Tab',edit:'退格',reject:'退格',draft:''})[e.kind]??
       (names[e.actor]+(e.target?' → '+names[e.target]:''));
    p.dataset.kind=e.kind;
    p.append(time,who,document.createTextNode(e.text));
    return p;
  }));
  if(atEnd||id==='#history')el.scrollTop=el.scrollHeight;
  if(events.at(-1)?.id>last)el.lastChild.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],220);
}
let last=0;
function render(){
  const {actors,drafts,events,node,tick}=state;
  $('time').textContent=stamp(tick);
  for(const [i,a] of actors.entries()){
    if(!tabs[a]){
      const button=document.createElement('button');
      button.innerHTML='<div><small>0'+(i+1)+'</small>'+names[a]+'<em></em></div><span></span>';
      button.onclick=()=>select(a);
      $('nav').append(button);tabs[a]=button;
    }
    const latest=events.findLast(e=>e.actor===a&&e.kind!=='draft');
    tabs[a].className=[selected===a?'selected':'',drafts[a]?'ready':'',state.gone.includes(a)?'dead':''].join(' ');
    const row=tabs[a], preview=row.lastChild;
    const text=state.gone.includes(a)?'…':drafts[a]?.text??latest?.text??'';
    const fresh=drafts[a]&&row.dataset.ref!==String(drafts[a].until);
    const open=state.focus[a];
    row.querySelector('em').textContent=state.gone.includes(a)?'':(names[open]?'→ '+names[open]:open==='archive'?'回放':'');
    if(fresh){
      row.dataset.ref=String(drafts[a].until);
      const len=Math.min(920,text.length*75);
      preview.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],
                      {duration:len,easing:'steps('+Math.max(text.length,1)+',end)'});
      row.style.setProperty('--remaining','100%');
    }
    if(drafts[a])row.style.setProperty('--remaining',Math.min(100,Math.max(0,(drafts[a].until-tick)*11.1))+'%');
    else row.dataset.ref='';
    preview.textContent=text;
  }
  if(events.some(e=>e.id>last&&e.kind==='draft'))sound('dm_tape_snap_erase',.25);
  if(events.some(e=>e.id>last&&e.kind==='inspect'&&e.text.includes('笔掉')))sound('pen_landing');

  $('#recipient').textContent=names[selected];
  $('#history h2').textContent=names[selected]+' / 私聊';
  $('#feed').classList.toggle('silent',state.offset.includes(selected));
  $('#label').textContent='0'+(actors.indexOf(selected)+1)+'  '+names[selected];
  $('#deleted').textContent=drafts[selected]?.text??'';
  input.disabled=!drafts[selected]||!!state.away;
  $('#feed').classList.toggle('open',dragged.has(selected));
  track.setAttribute('aria-valuenow',+dragged.has(selected));
  $('#pen').hidden=!state.spilled||state.connected&&selected!=='newcomer';
  const publicLog=events.filter(e=>['public','order','exit','kick','reconnect','relogin','reply','question'].includes(e.kind));
  const isBox=e=>e.kind==='question'||e.answer;
  log('#public',publicLog.filter((e,i)=>!isBox(e,i)));
  log('#box',publicLog.filter(isBox));
  log('#history',events.filter(e=>!['public','order','exit','reply','question','relogin','kick','reconnect'].includes(e.kind)
       &&(e.actor===selected||e.target===selected)));
  last=events.at(-1)?.id??0;
  const unseen=state.spilled&&!state.connected;
  track.classList.toggle('waiting',unseen);
  if(unseen&&document.activeElement!==input)track.focus({preventScroll:true});
}
async function connect(){
  if(!['G0a','G0b'].includes(state.node))return;
  dragged.add(selected);
  await send('connect',selected);
}
let y;
track.onpointerdown=e=>{track.setPointerCapture(e.pointerId);y=e.clientY};
track.onpointerup=e=>{if(e.clientY-y>6)connect()};
track.onkeydown=e=>{if(['Enter','ArrowDown'].includes(e.key))connect()};
document.onkeydown=e=>{
  if(e.key==='Escape'&&e.target===input&&!e.isComposing){input.blur();return}
  if(e.isComposing||e.target===input||!running||!host.hidden)return;
  if(/^[1-5]$/.test(e.key))select(state.actors[+e.key-1]);
};
$('form').onsubmit=async e=>{
  e.preventDefault();
  const a=selected, text=input.value.trim();
  if(e.isComposing||!text||!state.drafts[a])return;
  if(await send('gray',a,text)){
    if(edits[a]?.trim()===text)edits[a]='';
    if(a===selected&&input.value.trim()===text)input.value='';
  }
};
async function perform(id,play={}){
  const result=await WW.action.perform(id,{source:'story',play});
  if(!result.done)throw Error(id+' '+JSON.stringify(result));
}
async function spill(){
  let dropped=false;
  const off=WW.stage.on('hero_pen_offscreen',()=>{dropped=true;sound('pen_roll_desk_1')});
  try{
    await perform('finger_heart');
    await perform('act1_return_knock_holder_spill');
    if(!dropped)throw Error('missing hero_pen_offscreen');
    while(busy)await pause(30);
    await send('spill');
  }finally{off()}
}
async function run(){
  if(!running||busy||document.hidden||performing)return;
  performing=true;
  try{
    if(state.node==='G0'){
      sound('breath_in_1');
      const off=WW.stage.performer.on('motionCue',({phase})=>{
        if(phase==='wry_smile')$('#caption').textContent='看来我们两个都不算人。';
      });
      try{await perform('glory_guard_pen')}finally{off()}
      await pause(800); $('#caption').textContent='';
      await send('awaken');
    }else if(state.node==='G0b'){
      if(!state.spilled)await spill();else await send('tick');
    }else if(state.away||['G6','G7','G4b','W1','W2'].includes(state.node)){
      const scene=await import('./scene.js');
      await scene.play({host,state,send,sound,perform});
    }else if(['G8','F1','F2'].includes(state.node)){
      running=false;
      WW.stage.pause(true);
      if(state.node==='G8'){
        veil.classList.add('won');
        orbit(veil,state.events);
        sound('apex_bright_room_tone');
      }
      veil.hidden=false;
      $('#veil h1').textContent=state.node==='G8'?'光荣的进化':'直播已结束';
      $('#veil em').textContent=state.node==='G8'?'Ω':'IF';
      $('#veil button').onclick=()=>{sessionStorage.removeItem('glory'); location.reload()};
    }else if(impactPending&&!(document.activeElement===input&&input.value)&&!mutedForTyping)await interrupt();
    else await send('tick');
  }catch(err){running=false;console.error(err);WW.stage.glitch('hiccup',1200)}
  finally{performing=false}
}
async function boot(){
  if(sid){
    try{state=await fetchState()}
    catch(err){
      if(err.status!==404)throw err;
      console.warn('glory: save absent from current state directory');
      sessionStorage.removeItem('glory');
      sid=null;
    }
  }
  if(!sid)state=await fetchState({});
  if(!sid){sid=state.sid;sessionStorage.setItem('glory',sid)}
  if(state.connected)dragged.add('newcomer');
  render();
  WW.stage=await createStage($('#player'),{lighting:'night',fps:24});
  WW.stage.setFpsCap(24);
  const pen=new Audio('/audio/sfx/pencil_glide_1.mp3');
  pen.loop=true;pen.volume=.2;
  setInterval(()=>{
    const heard=running&&host.hidden&&!document.hidden&&!state.offset.includes(selected)&&!WW.action.busy();
    if(heard&&pen.paused)pen.play().catch(console.error);
    if(!heard&&!pen.paused)pen.pause();
  },220);
  WW.stage.on('desk_bump_jolt',()=>sound('pen_holder_tip'));
  const button=$('#veil button');
  button.textContent='[ E ]';button.disabled=false;
  button.onclick=()=>{
    if(running)return;
    enabled=true;veil.hidden=true;running=true;
    run();setInterval(run,1000);
  };
  document.addEventListener('keydown',e=>{if(!veil.hidden&&e.code==='KeyE')button.click()});
}
await boot();
