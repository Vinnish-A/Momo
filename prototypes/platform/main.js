import {rooms,nextLine} from './rooms.js';
import {feed,screen} from './feed.js';
import {isZaima} from './greeting.js';
import {Mixer} from './sound.js';

const $=selector=>document.querySelector(selector);
const page=$('#page'), ids=Object.keys(rooms).filter(id=>!rooms[id].clip), recent=[];
const mixer=new Mixer();
const renderer=screen(), video=renderer.domElement;
const since=performance.now();
const clock=()=> (performance.now()-since)/1000;
const feeds=new Map();
let current=null, active=null, joined=false, featured='asmr', view='home', filter='全部';
const svg=paths=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
const people=svg('<circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>');
const volume=muted=>svg('<path d="M3 9h4l5-4v14l-5-4H3z"/>'+(muted?'<path d="m16 10 5 5m0-5-5 5"/>':'<path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>'));
const avatar=id=>'<i class="avatar '+id+'" style="background-image:url('+(id==='momo'?'/avatar.png':'/'+id+'.jpg')+')"></i>';
const live='<span class="live"><i></i>直播中</span>';
const eye=id=>'<span class="people">'+people+rooms[id].people.toLocaleString('en-US')+'</span>';
const badge=id=>'<span class="badge">'+rooms[id].tag+'</span>';
const preview=id=>'<div class="picture" style="background-image:url(/'+id+'.jpg)">'+live+eye(id)+'</div>';
function card(id){
  const r=rooms[id];
  return '<button class="card" data-room="'+id+'">'+preview(id)+'<div class="info">'+avatar(id)+'<div><b>'+r.title+'</b><p>'+r.name+'</p></div>'+badge(id)+'</div></button>';
}

function watch(id,host){
  active=null;video.remove();
  if(!id)return;
  if(!feeds.has(id))feeds.set(id,feed(id,renderer,()=>{if(current===id)mixer.chop();}));
  feeds.get(id).then(f=>{
    if(!host.isConnected)return;
    active=f;
    f.channel.resume?.();
    if(current && f.channel.shots){
      const room=rooms[id], panel=$('#shots');
      function change(index){
        room.shot=index;
        f.channel.setShot(index);
        [...panel.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      }
      f.channel.shots.forEach((label,index)=>{
        const b=document.createElement('button');
        b.textContent=label;
        b.onclick=()=>change(index);
        panel.append(b);
      });
      change(room.shot||0);
    }else if(f.channel.shots)f.channel.setShot(0);
    host.prepend(video);
    draw();
  });
}
let previous=0;
function draw(){
  const t=clock(),dt=Math.min(.08,t-previous);
  previous=t;
  mixer.update(t);
  active?.draw(t,dt,!current&&featured==='sing'?mixer.preview(t):mixer.level());
  if(current==='asmr')mixer.listen(active.channel.audio());
}
function frame(){
  if(active && clock()-previous>=1/40)draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function directory(){
  const isHistory=view==='history';
  const list=isHistory?recent:ids.filter(id=>filter==='全部'||rooms[id].tag===filter);
  const full=!isHistory&&filter==='全部';
  const feature=rooms[featured];
  const tabs=['全部','游戏','音乐','美食','助眠','自习','慢直播'].map(k=>'<button data-filter="'+k+'" class="'+(filter===k?'on':'')+'">'+k+'</button>').join('');
  const hero='<section class="spot"><button class="featured" data-room="'+featured+'">'+preview(featured)+
    '<div class="caption"><h2>'+feature.title+'</h2><p>'+avatar(featured)+feature.name+'<i></i>'+feature.tag+'</p></div></button>'+
    '<div class="dots">'+ids.map(id=>'<button data-feature="'+id+'" class="'+(featured===id?'on':'')+'" title="'+rooms[id].title+'"></button>').join('')+'</div></section>';
  page.innerHTML='<div class="headline"><h1>'+(isHistory?'最近看过':'正在直播')+'</h1>'+(isHistory?'':'<div class="tabs">'+tabs+'</div>')+'</div>'+
    (list.length?'<div class="catalog '+(full?'all':'')+'">'+(full?hero:'')+
    list.filter(id=>!full||id!==featured).map(card).join('')+'</div>':'<p class="empty">还没有观看记录</p>');
  watch(full?featured:null,page.querySelector('.featured .picture'));
}

function player(id){
  const r=rooms[id];
  page.innerHTML='<div class="title">'+avatar(id)+'<div><h1>'+r.title+'</h1><p>'+r.name+badge(id)+eye(id)+'</p></div>'+
    '<div class="spacer"></div><button id="close">'+svg('<path d="m6 6 12 12M6 18 18 6"/>')+'关闭直播间</button></div>'+
    '<section class="room"><div class="screen">'+preview(id)+'<div class="controls">'+
    '<button id="quiet" aria-label="直播静音" title="直播静音">'+volume(!r.volume)+'</button><input type="range" min="0" max="100" value="'+Math.round(r.volume*100)+'" aria-label="直播音量">'+
    '<div class="spacer"></div><div id="shots"></div><button id="expand" title="全屏" aria-label="全屏">'+svg('<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>')+'</button></div></div>'+
    '<aside><h3>聊天区</h3><div id="chat"></div><form><input id="message" placeholder="发条弹幕" aria-label="弹幕" maxlength="140" autocomplete="off"><button>发送</button></form></aside></section>'+
    '<div class="rail">'+ids.filter(i=>i!==id).map(i=>'<button data-room="'+i+'"><img src="/'+i+'.jpg" alt=""><div><b>'+rooms[i].name+'</b><p>'+rooms[i].tag+' · '+rooms[i].people+' 人</p></div></button>').join('')+'</div>';
  watch(id,$('.screen .picture'));
  const field=$('#message');
  field.value=r.draft;
  field.oninput=()=>{r.draft=field.value;};
  let composing=false;
  field.onkeydown=e=>{
    if(composing||e.isComposing||e.keyCode===229){
      if(e.key==='Enter')e.preventDefault();
      e.stopPropagation();
    }
  };
  field.oncompositionstart=()=>{composing=true;};
  field.oncompositionend=()=>{composing=false;};
  $('form').onsubmit=e=>{
    e.preventDefault();
    const text=field.value.trim();
    if(!text||composing)return;
    add(r,'我',text);
    field.value=r.draft='';
    field.focus();
    if(id==='momo'&&!joined&&isZaima(text)){
      joined=true;
      add(r,'寞寞','我在');
    }
  };
  $('#close').onclick=()=>navigate(null);
  const range=$('input[type=range]');
  function setLevel(value){
    if(value>0)r.lastVolume=value;
    mixer.player.gain.value=r.volume=value;
    range.value=Math.round(value*100);
    $('#quiet').innerHTML=volume(!value);
  }
  setLevel(r.volume);
  range.oninput=()=>setLevel(range.value/100);
  $('#quiet').onclick=()=>setLevel(r.volume?0:r.lastVolume||.8);
  $('#expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('.screen').requestFullscreen();
  for(const [name,text] of r.messages)line(name,text);
  $('#chat').scrollTop=$('#chat').scrollHeight;
  if(r.draft)field.focus();
}

function navigate(id,where='home'){
  document.body.dataset.room=id||'';
  if(current==='momo'&&id!=='momo'&&joined)mixer.leave();
  if(id==='momo')mixer.back();
  current=id;view=where;filter='全部';
  $('#home').classList.toggle('selected',!id&&where==='home');
  $('#history').classList.toggle('selected',where==='history');
  mixer.tune(id,clock);
  if(id){
    if(recent.includes(id))recent.splice(recent.indexOf(id),1);
    recent.unshift(id);
    player(id);
  }else directory();
}
function line(name,text){
  const chat=$('#chat'),bottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<22;
  const row=document.createElement('p'),user=document.createElement('b');
  user.textContent=name;
  row.className=name==='我'?'mine':name==='寞寞'?'host':'';
  row.append(user,document.createTextNode(text));
  chat.append(row);
  if(chat.children.length>100)chat.firstChild.remove();
  if(bottom||name==='我'||name==='寞寞')chat.scrollTop=chat.scrollHeight;
}
function add(room,name,text){
  room.messages.push([name,text]);
  if(room.messages.length>100)room.messages.shift();
  if(rooms[current]===room)line(name,text);
}
const visitors=['山茶','绿豆冰','安安','玻璃杯','秋日','南瓜粥'];
for(const r of Object.values(rooms)){
  for(const msg of r.chat.slice(0,7))add(r,...msg.split('|'));
  r.next=r.delay;
}
setInterval(()=>{
  const t=clock();
  for(const r of Object.values(rooms)){
    if(!r.chat.length || t<r.next)continue;
    add(r,...nextLine(r));
    r.next=t+r.delay*(r.queue.length ? .45+Math.random()*.46:1.1+Math.random()*1.4);
  }
  const m=rooms.momo;
  if(t>=(m.visitAt??42)){
    m.visitor=m.visitor?null:visitors[Math.floor(Math.random()*visitors.length)];
    if(m.visitor){
      m.people++;m.visitAt=t+13;
      add(m,'系统',m.visitor+'刚刚进入直播间');
    }else{m.people--;m.visitAt=t+55+Math.random()*90;}
    if(current==='momo')for(const el of document.querySelectorAll('.people'))el.innerHTML=people+m.people;
  }
},400);
$('#mute').innerHTML=volume(false);
$('#mute').onclick=()=>{
  const mute=!!mixer.master.gain.value;
  mixer.master.gain.value=mute?0:1;
  $('#mute').innerHTML=volume(mute);
  $('#mute').setAttribute('aria-pressed',String(mute));
};
$('#home').onclick=$('#brand').onclick=()=>navigate(null);
$('#history').onclick=()=>navigate(null,'history');
page.onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const {room,feature,filter:category}=button.dataset;
  if(room)navigate(room);
  if(feature){featured=feature;directory();}
  if(category){filter=category;directory();}
};
document.addEventListener('click',()=>mixer.ctx.resume(),{once:true,capture:true});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!current||e.isComposing||e.keyCode===229||e.repeat)return;
  if(document.fullscreenElement){document.exitFullscreen();return;}
  navigate(null);
});
navigate(null);
