// 只有玩家这一份寞寞能听见她。普通主播、观众和各房公屏都不参与。
(() => {
  'use strict';
  const {WW} = window;
  const {later:setTimeout,cancel:clearTimeout}=WW.clock;
  const {el} = WW.ui._;
  const frame = () => document.getElementById('desktop-platform');
  const catalog = () => frame()?.contentWindow.catalog;
  const left = () => trip ? trip.deadline - WW.clock.gameNow() : 0;
  const act = () => WW.director.st.stage;
  const name = () => WW.director.st.name;
  let trip, prompt, thread, backgroundVoice, unread, trayCard;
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
      if (err.name!=='AbortError') console.warn('寞寞演出音频',path,err.name);
    });
  }
  function mute(on) {
    if (on) backgroundVoice?.clip?.pause();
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
    if (deadline-WW.clock.gameNow()<=8000) { atDoor(); return; }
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
  // 这条是她在寞寞里找玩家的私信，不把它写进别的主播的聊天记录。
  function callBack() {
    if (!incoming() || trip.message || act()<2 || !name()) return;
    trip.message=true;
    const txt=el('span',{text:'正在输入……'});
    const card=el('button',{type:'button',class:'nm-whisper'},
      portrait(),el('span',{},el('b',{text:'寞寞'}),txt));
    card.onclick=()=>WW.desktop.enter();
    trip.layer.append(card);
    later(trip,1150,()=>{
      if(!card.isConnected)return;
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
    if (document.hidden) {trip.hiddenAt=WW.clock.gameNow();background();}
    else {
      if (trip.reminder) {
        clearTimeout(trip.reminder);
        trip.jobs.delete(trip.reminder);
        trip.reminder=null;
      }
      if (trip.hiddenAt && WW.clock.gameNow()-trip.hiddenAt>2000) later(trip,380,peer);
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
    WW.bus.emit('desktop:exit-look',null);
    old.layer.close();
    stop(old);
    old.done(result);
  }
  const preference='nengmao.close';
  const options={tray:'最小化到系统托盘',exit:'退出寞寞'};
  function setting() {
    const select=el('select',{'aria-label':'关闭主窗口'},
      ...Object.entries({'':'每次询问',...options}).map(([value,text])=>el('option',{value,text})));
    select.value=localStorage.getItem(preference)||'';
    select.onchange=()=>localStorage.setItem(preference,select.value);
    return el('label',{class:'lh-toggle-row nm-preference'},'关闭主窗口',select);
  }
  function conversation(panel,scope,act,away,empty) {
    const context={name:name(),empty,away};
    if (thread?.act!==act) thread={act,dm:WW.closeChat(act,context),history:[]};
    const {dm,history}=thread;
    const status=el('small');
    const log=el('div',{class:'nm-log',role:'log'});
    const field=el('input',{type:'text',maxlength:160,autocomplete:'off','aria-label':'寞寞'});
    const form=el('form',{class:'nm-compose'},field,el('button',{type:'submit',text:'发送'}));
    panel.append(el('div',{class:'nm-plea'},portrait(),el('b',{id:'nm-ask-title',text:'寞寞'}),status),log,form);
    const append=({text,mine})=>{
      log.append(el('p',{class:mine?'nm-mine':'nm-her',text}));
      if(log.childElementCount>24) log.firstChild.remove();
      log.scrollTop=log.scrollHeight;
    };
    history.forEach(append);
    const say=(text,mine=false)=>{
      const msg={text,mine};
      history.push(msg);
      if(history.length>24)history.shift();
      append(msg);
    };
    const waiting=[];
    function type(){
      status.textContent='正在输入……';
      later(scope,Math.min(1550,440+waiting[0].length*42),()=>{
        say(waiting.shift());
        sound(scope,'ping',.24);
        if(waiting.length)type();
        else status.textContent='';
      });
    }
    function respond(text){ if(waiting.push(text)===1)type(); }
    respond(dm.open(context));
    form.onsubmit=e=>{
      e.preventDefault();
      const text=field.value.trim();
      if(!text)return;
      field.value='';
      say(text,true);
      respond(dm.reply(text));
      field.focus();
    };
    return field;
  }
  function ask(act,away) {
    if(act==='I'){
      const remembered=localStorage.getItem(preference);
      if(Object.hasOwn(options,remembered))return Promise.resolve(remembered);
    }
    const first=act==='I', empty=WW.story.current?.room.moli?.trigger==='stare';
    const button=(text,cls)=>el('button',{type:'button',text,class:cls});
    const quit=button(first?'确定':'退出寞寞','nm-quit');
    const stay=button(first?'取消':'留下','nm-stay');
    const panel=el('div',{class:'nm-question'});
    const dialog=el('dialog',{id:'nm-exit','aria-labelledby':'nm-ask-title'},panel);
    const result=new Promise(done=>{prompt={done,layer:dialog,jobs:new Set(),sounds:new Set()};});
    const scope=prompt;
    dialog.oncancel=e=>{e.preventDefault();decide('cancel');};
    dialog.onkeydown=e=>e.stopPropagation();
    stay.onclick=()=>decide('cancel');
    quit.onclick=()=>decide('exit');
    let focus=stay;
    if(first){
      const remember=el('input',{type:'checkbox'});
      panel.append(el('div',{class:'nm-app'},el('img',{src:'/platform/mark/normal.png',alt:''}),el('b',{text:'寞寞'})),
        el('h2',{id:'nm-ask-title',text:'关闭主窗口'}),
        ...Object.entries(options).map(([value,text])=>el('label',{},
          el('input',{type:'radio',name:'close',value,checked:value==='tray'}),text)),
        el('label',{class:'nm-remember'},remember,'记住我的选择'));
      quit.onclick=()=>{
        const value=panel.querySelector('input:checked').value;
        if(remember.checked)localStorage.setItem(preference,value);
        decide(value);
      };
    }else if(act==='II'){
      panel.classList.add('nm-emote');
      panel.append(el('div',{text:'(｡•́︿•̀｡)'}),el('h2',{id:'nm-ask-title',text:'真的要走吗？'}));
    }else{
      const repeat=thread?.act===act;
      focus=conversation(panel,scope,act,away,empty);
      if(empty){
        dialog.classList.add('nm-watched');
        WW.bus.emit('desktop:exit-look',quit);
      }
      if(repeat || empty){
        dialog.prepend(el('img',{class:'nm-peek',src:'/img/scare/peek_top.png',alt:''}));
        later(scope,repeat?460:1160,()=>dialog.classList.add('nm-looking'));
        later(scope,2250,()=>{
          dialog.classList.add('nm-held');
          sound(scope,'pound_glass_1',.66);
          panel.append(el('img',{class:'nm-hand',src:'/img/scare/hand_edge.png',alt:''}));
        });
      }
    }
    panel.append(el('div',{class:'nm-choice'},quit,stay));
    document.body.append(dialog);
    dialog.showModal();
    focus.focus({preventScroll:true});
    return result;
  }

  // 托盘里的喊声不占直播的声道。这里刻意用系统时间，和冻结的剧情计时分开。
  function clearUnread() {
    trayCard?.close();
    trayCard=null;
    if(!unread)return;
    unread=null;
    window.nengmao.setUnread(false);
  }
  function revealUnread() {
    if(!unread || WW.clock.minimized || document.hidden)return;
    const s=WW.story.current;
    if(s?.minimized)return;
    const {text,at}=unread;
    clearUnread();
    if(!WW.meta.sysNotify() || s?.ending || s?.kick.cause || WW.ui.live.controls.state().paused)return;
    // 与离房私信一样，只在本窗口展示，不建立调查会话，不向公屏发送。
    if(trip){
      trip.message=true;
      trip.layer.querySelector('.nm-whisper')?.remove();
    }
    trayCard=WW.ui.inpageNotify({kind:'dm',from:'寞寞',avatar:'her',text,at,ms:8400,
      beat:true,onClick:()=>WW.desktop.enter()});
  }
  document.addEventListener('visibilitychange',revealUnread);
  WW.bus.on('ui:bell',({on})=>{if(!on)clearUnread();});
  WW.bus.on('player:pause',({paused})=>{if(paused)quiet();});
  function quiet() {
    clearUnread();
    stopVoice();
  }
  function stopVoice() {
    if(!backgroundVoice)return;
    window.clearTimeout(backgroundVoice.timer);
    backgroundVoice.clip?.pause();
    backgroundVoice=null;
  }
  function tray(on,stage) {
    if(!on){
      stopVoice();
      revealUnread();
      return;
    }
    quiet();
    decide('cancel');
    const bank=WW.closeLines[stage];
    if(!bank || WW.director.st.ended || WW.story.current?.ending || WW.story.current?.kick.cause ||
        WW.ui.live.controls.state().paused)return;
    const st=WW.story.current?WW.director.st:WW.store.get('st');
    const here=backgroundVoice={};
    const valid=()=>here===backgroundVoice;
    const pick=lines=>lines[Math.floor(Math.random()*lines.length)].replace('{name}',()=>st?.name?st.name+'，':'');
    const call=pick(bank.notify);
    async function play(text,fallback){
      if(!valid() || WW.desktop.muted || !WW.audio.state().vox)return;
      let url;
      try {
        url=await WW.voice.tray(text,st);
        if(!valid() || WW.desktop.muted)return;
        const clip=here.clip=new Audio(url || '/audio/voice/lines/'+fallback+'.mp3');
        clip.volume=Math.min(1,WW.audio.state().vox);
        await clip.play();
      }catch(e){
        if(e.name!=='AbortError')console.warn('寞寞后台声音',e.name);
      }finally{
        if(url) URL.revokeObjectURL(url);
      }
    }
    here.timer=window.setTimeout(async()=>{
      if(WW.meta.sysNotify()) {
        window.nengmao.notify({title:'寞寞',body:call,tag:'momo',silent:WW.desktop.muted});
        if(Math.random()<.35) {
          unread={text:call,at:Date.now()};
          window.nengmao.setUnread(true);
        }
      }
      await play(call,'CH21');
      if(valid())here.timer=window.setTimeout(()=>play(pick(bank.curse),stage==='II'?'CH12':'CH10'),12000);
    },5200);
  }
  function reset(){quiet();thread=null;decide('cancel');}
  WW.bus.on('story:sync',s=>{
    if(thread && s.act!==thread.act)thread=null;
    if(s.ending || s.kick.cause)quiet();
    else revealUnread();
  });
  WW.visit={start,stopTrip,mute,action,singing,ask,decide,setting,tray,quiet,reset,canNotify:()=>!!trip && left()>8000 && !prompt};
})();
