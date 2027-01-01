// 只有玩家这一份能猫能听见她。普通主播、观众和各房公屏都不参与。
(() => {
  'use strict';
  const {WW} = window;
  const {el} = WW.ui._;
  const frame = () => document.getElementById('desktop-platform');
  const catalog = () => frame()?.contentWindow.catalog;
  const left = () => trip ? trip.deadline - Date.now() : 0;
  const act = () => WW.director.st.stage;
  const name = () => WW.director.st.name;
  let trip, prompt, asks = 0;
  const incoming = () => trip && WW.story.current?.room.moli?.trigger!=='stare' && left()>8000 && !document.hidden && !prompt;
  const portrait = () => el('img',{src:'/motions/assets/avatar/selfie.png',alt:''});

  // 每次离开只有一个截止时间。回房和终局同时撤走这次离开的声音、图层和回调。
  function later(scope, ms, play) {
    const id=setTimeout(()=>{ scope.jobs.delete(id); play(); },ms);
    scope.jobs.add(id);
    return id;
  }
  function stop(scope) {
    for (const id of scope.jobs) clearTimeout(id);
    scope.layer.remove();
    for (const sound of scope.sounds) sound.pause();
    scope.sounds.clear();
  }
  function sound(scope, path, volume, voice=false) {
    if (!scope || WW.desktop.muted) return;
    const clip=new Audio('/audio/'+(voice?'voice/lines/':'sfx/')+path+'.mp3');
    clip.volume=volume;
    scope.sounds.add(clip);
    clip.onended=()=>scope.sounds.delete(clip);
    clip.play().catch(err=>{
      scope.sounds.delete(clip);
      if (err.name!=='AbortError') console.warn('能猫演出音频',path,err.name);
    });
  }
  function mute(on) {
    for (const scope of [trip,prompt]) if (scope)
      for (const clip of scope.sounds) clip.muted=on;
  }
  function stopTrip() {
    if (!trip) return;
    stop(trip);
    trip=null;
    catalog()?.duck(false);
  }
  function whisper(id) {
    if (!incoming() || trip.spoken || act()<2) return;
    trip.spoken=true;
    catalog().duck(true);
    sound(trip,id,.82,true);
    later(trip,2950,()=>catalog().duck(false));
  }
  function atDoor() {
    stopTrip();
    catalog()?.atDoor();
  }
  function start(deadline) {
    if (deadline-Date.now()<=8000) { atDoor(); return; }
    if (trip) { trip.deadline=deadline; return; }
    const layer=el('div',{id:'nm-visit',popover:'manual'});
    document.body.append(layer);
    layer.showPopover();
    const here=trip={layer,deadline,jobs:new Set(),sounds:new Set(),swaps:0,keys:0};
    // 关窗重开时只从剩余时间接着演，错过的动静不补。
    const span=left();
    later(here,span-8000,atDoor);
    if (span>15000) later(here,4900,()=>{ if(incoming()) callBack(); });
    if (span>20500) later(here,Math.min(14900,span*.34),()=>{
      if (incoming()) peer();
    });
    if (span>27500) later(here,span-17100,()=>{
      if (!incoming()) return;
      sound(here,'door_handle',.65);
      later(here,1000,()=>{if (incoming()) whisper('CH21');});
      if (!here.reached) reach();
    });
    if(document.hidden) background();
  }
  // 这条是她在能猫里找玩家的私信，不把它写进别的主播的聊天记录。
  function callBack() {
    if (!incoming() || trip.message || act()<2 || !name()) return;
    trip.message=true;
    const txt=el('span',{text:'正在输入……'});
    const card=el('button',{type:'button',class:'nm-whisper'},
      portrait(),el('span',{},el('b',{text:'寞寞'}),txt));
    card.onclick=()=>WW.desktop.enter();
    trip.layer.append(card);
    later(trip,1150,()=>{
      if (!incoming()) return card.remove();
      txt.textContent=name()+'，回来吧。';
      sound(trip,'ping',.42);
    });
    later(trip,6200,()=>card.remove());
  }
  function bounds(selector) {
    const target=frame()?.contentDocument.querySelector(selector);
    const box=target?.getBoundingClientRect();
    return box?.width && box.bottom>0 && box.top<innerHeight ? box : null;
  }
  function position(edge,box) {
    Object.assign(edge.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
  }
  function peer() {
    if (!incoming() || trip.peeked) return;
    const box=bounds('#player') || bounds('.featured .picture') || bounds('.card .picture');
    if (!box) return;
    trip.peeked=true;
    const cut=el('div',{class:'nm-seam'},el('img',{src:'/img/scare/peek_side.png',alt:''}));
    position(cut,box);
    trip.layer.append(cut);
    sound(trip,'leak_near_mic_breath',.43);
    later(trip,3250,()=>cut.remove());
  }
  function reach() {
    if (!incoming() || trip.reached) return;
    const target=bounds('#chat .ci-box') || bounds('#player') || bounds('.featured .picture') || bounds('.card .picture');
    if (!target) return;
    trip.reached=true;
    const x=target.left+target.width*.71;
    const hand=el('img',{class:'nm-reach',src:'/img/breach/fingers.png',alt:''});
    const box=el('div',{class:'nm-grip'},hand);
    box.style.left=(x-51)+'px';
    box.style.top=target.top+'px';
    trip.layer.append(box);
    sound(trip,'real/finger_tap_soft_5',.36);
    later(trip,3200,()=>box.remove());
  }
  // 唱歌时听她真实的换气空隙，不把人声压在一起。
  function singing(level,time) {
    if (!incoming() || act()<2 || trip.spoken) return;
    if (level>.12) {
      trip.sangAt??=time;
      trip.lastNote=time;
    } else if (time-trip.sangAt>6 && time-trip.lastNote>.38 && level<.04) {
      whisper('CH21');
    }
  }
  function action(event) {
    if (!incoming()) return;
    if (event==='switch') {
      trip.layer.querySelectorAll('.nm-grip,.nm-seam').forEach(n=>n.remove());
      if (++trip.swaps===2) {
        sound(trip,'door_rattle',.65);
        later(trip,420,peer);
      }
      trip.sangAt=trip.lastNote=undefined;
      trip.cuts=0;
    } else if (event==='camera') {
      // 赛车切镜头时，屏幕边的眼睛不跟着主播的镜头切走。
      if (!trip.peeked) later(trip,240,peer);
    } else if (event==='chop' && !trip.echo) {
      // 跟着案板三下的间隔，门外原样敲回去。玩家已经换台也接着敲完。
      const now=performance.now();
      if (!trip.cuts || now-trip.lastCut>1800) {
        trip.cuts=1;
        trip.firstCut=now;
        trip.intervals=[0];
      } else {
        trip.cuts++;
        trip.intervals.push(now-trip.firstCut);
      }
      trip.lastCut=now;
      if (trip.cuts===3) {
        trip.echo=true;
        trip.intervals.forEach((at,i)=>later(trip,720+at,()=>{
          if (incoming()) sound(trip,'real/door_knock_metal_'+(i+1),.64);
        }));
      }
    } else if (event==='typing') {
      if (trip.keyAt && performance.now()-trip.keyAt<230) return;
      trip.keyAt=performance.now();
      later(trip,330,()=>{ if(incoming()) sound(trip,'pen_tap_2',.25); });
      if (++trip.keys===3) reach();
      if (catalog().room()==='study' && !trip.wrote) {
        trip.wrote=true;
        later(trip,580,()=>{
          if (incoming() && catalog().room()==='study') sound(trip,'real/pen_scribble_frantic',.45);
        });
      }
    } else if (event==='sent') {
      if (trip.answered) return;
      trip.answered=true;
      later(trip,600,()=>{ if(incoming()){reach(); whisper('TM40');} });
    } else if (event==='mute' && !trip.mute) {
      trip.mute=true;
      later(trip,540,()=>{if (incoming()) sound(trip,'door_handle',.72);});
    }
  }
  function background() {
    if (!trip || trip.reminder || act()<2 || left()<=11000) return;
    const here=trip;
    here.reminder=later(here,Math.min(9500,(left()-9000)*.5),async()=>{
      here.reminder=null;
      if (document.hidden && left()>8000 && !prompt)
        await WW.meta.notify(name()+'，回来吧。',{title:'寞寞',door:true});
    });
  }
  document.addEventListener('visibilitychange',()=>{
    if (!trip) return;
    if (document.hidden) {trip.hiddenAt=Date.now();background();}
    else {
      if (trip.reminder) {
        clearTimeout(trip.reminder);
        trip.jobs.delete(trip.reminder);
        trip.reminder=null;
      }
      if (trip.hiddenAt && Date.now()-trip.hiddenAt>2000) later(trip,380,peer);
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    if (!trip) return;
    trip.layer.querySelectorAll('.nm-seam,.nm-grip').forEach(n=>n.remove());
    trip.layer.hidePopover();
    trip.layer.showPopover();
  });
  function decide(result) {
    if (!prompt) return;
    const old=prompt;
    prompt=null;
    old.layer.close();
    stop(old);
    old.done(result);
  }
  function ask() {
    const s=WW.story.current;
    if (!s?.room.joined || s.ending || s.kick.cause || s.act==='V' ||
        WW.haunt.after || !(s.room.can_leave || s.room.remaining!=null)) return null;
    const away=!!trip || s.room.remaining!=null;
    const quit=el('button',{type:'button',text:'退出能猫',class:'nm-quit'});
    const stay=el('button',{type:'button',text:away?'回到自习室':'留下',class:'nm-stay'});
    const typing=el('span',{text:'正在输入……'});
    const line=el('div',{class:'nm-plea'},portrait(),el('div',{},el('b',{text:'寞寞'}),typing));
    const panel=el('div',{class:'nm-question'},
      el('div',{class:'nm-app'},el('img',{src:'/platform/nengmao.png',alt:''}),el('b',{text:'能猫'})),
      el('h2',{id:'nm-ask-title',text:'要退出能猫吗？'}),line,el('div',{class:'nm-choice'},quit,stay));
    const dialog=el('dialog',{id:'nm-exit','aria-labelledby':'nm-ask-title'},panel);
    dialog.oncancel=e=>{e.preventDefault();decide('cancel');};
    quit.onclick=()=>decide('exit');
    stay.onclick=()=>decide(away?'return':'cancel');
    const result=new Promise(done=>{
      const scope=prompt={done,layer:dialog,jobs:new Set(),sounds:new Set()};
      document.body.append(dialog);
      dialog.showModal();
      stay.focus({preventScroll:true});
      const repeat=asks++>0;
      const words=repeat?'别走。':away?'不回来了吗？':'你要走了吗？';
      later(scope,680,()=>{
        typing.textContent='';
        for (const [i,c] of [...(name()+'，'+words)].entries()) later(scope,i*110,()=>{
          typing.textContent+=c;
          if (i%2===0) sound(scope,'pen_tap_3',.24);
        });
      });
      later(scope,2250,()=>{
        if (act()<2 && !away) return;
        dialog.classList.add('nm-held');
        sound(scope,'pound_glass_1',.66);
        const hand=el('img',{class:'nm-hand',src:'/img/scare/hand_edge.png',alt:''});
        panel.append(hand);
        if (act()>=2 && (away || repeat)) later(scope,450,()=>sound(scope,'CH21',.65,true));
      });
    });
    return result;
  }
  WW.visit={start,stopTrip,mute,action,singing,ask,decide,canNotify:()=>!!trip && left()>8000 && !prompt};
})();
