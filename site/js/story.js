// One ticket owns one performance, including its listeners and timers.
(function ({WW}) {
  const api = WW.api;
  const {later:setTimeout,cancel:clearTimeout}=WW.clock;
  const at = new URLSearchParams(window.location?.search).get('at');
  const resumeJump = at && window.history.state?.jumpSid;
  let current, active, chosen, serial = Promise.resolve(), running = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let retry, leaving = false, misses = 0;
  function recovered() {
    retry?.remove();
    retry = null;
  }
  // 自己接着连，画面演成直播卡顿，不把出错摊给他看
  const error = (e, resume = running ? refresh : start) => {
    if (leaving || retry) return;
    console.warn('剧情同步失败', current?.node, e.stack || e);
    let done;
    const again = () => { recovered(); resume(); };
    const t = setTimeout(again, Math.min(8000, 1000 * 2 ** misses++));
    retry = { again, remove() { clearTimeout(t); done(); } };
    WW.lag.cover(new Promise(resolve => { done = resolve; }));
  };

  function queue(fn) {
    const next = serial.then(fn);
    serial = next.catch(error);
    return serial;
  }
  function refresh() { return queue(async () => render(await api.story())); }
  function update(outcome) {
    if (!running || !outcome?.stage) return;
    if(outcome.decision?.startsWith('early_')){
      const first=outcome.decision.slice(6);
      const words=WW.director.st.agreedSignalWords||{};
      const lost=[...new Set([first,...current.bound.filter(n=>words[first] && words[n]===words[first] && current.choices.includes('early_'+n))])];
      WW.pressure.lost(...lost);
      WW.director.leftTooSoon(lost);
    }
    if(outcome.decision==='unheard') WW.director.leftTooSoon([]);
    for (const name of outcome.call_out || []) WW.director.callOutRegular(name);

    if (outcome.stage.ticket !== current?.ticket) {
      active?.abort();
      return refresh();
    }
    if (outcome.stage.revision < current.revision) return letters(outcome.stage);   // 先发的后到：旧账不许盖掉新账（赢来的提问次数就是这么没的）
    Object.assign(current,outcome.stage);
    sync(current);
    if(current.departures?.length) WW.climax.depart(current.departures).catch(error);
  }
  const CLOCKED=['archive','negotiate','rest','knock','hiding','gone'];
  let nextCheck;
  // 暂停键先停本地。只有服务端明确返回播放状态时才对表，读档和重连也走这里。
  let syncingPlayer = false, playerChanged = false;
  function syncPlayer() {
    if (!playerChanged || !running || current?.away || syncingPlayer || typeof current?.player_paused !== 'boolean') return;
    const paused = WW.ui.live.isPaused();
    if (paused === current.player_paused) { playerChanged = false; return; }
    syncingPlayer = true;
    queue(async () => {
      let state;
      try { state = await api.story(paused ? '/pause' : '/resume'); }
      finally { syncingPlayer = false; }
      update({stage:state});
    });
  }
  function playerChange() { playerChanged = true; syncPlayer(); }
  WW.bus.on('player:held', () => {
    if (typeof current?.player_paused === 'boolean') clearTimeout(nextCheck);
    playerChange();
  });
  WW.bus.on('player:resumed', playerChange);
  function recordActivity(op) {
    if(current?.act!=='IV' || current.away)return;
    queue(async()=>{
      if(current.act==='IV')update({stage:await api.story('/'+op)});
    });
  }
  WW.bus.on('vod:open',()=>recordActivity('replay_open'));
  WW.bus.on('vod:seek',()=>recordActivity('replay_control'));
  for (const key of ['vod:play','vod:pause']) {
    WW.bus.on(key,({manual})=>{if(manual)recordActivity('replay_control');});
  }
  WW.bus.on('games:start',({opts})=>{if(opts.darkroom)recordActivity('game_start');});
  WW.bus.on('games:end',({darkroom})=>{if(darkroom)recordActivity('game_end');});
  const delivered = new Set();
  // 常驻自己找来说的话，提问箱晚到的回答
  function letters(s) {
    for(const item of s.followups||[]){
      const key=JSON.stringify([item.at,item.channel,item.text]);
      if(delivered.has(key)) continue;
      delivered.add(key);
      if(item.channel.startsWith('dm:')) WW.ui.dm.show(item.speaker,item.text,{reply:true});
      else if(item.channel==='qbox'){
        if(item.question){
          WW.director.st.qbox.history.push({q:item.question,a:item.text,at:Date.now(),posted:item.posted});
          WW.ui.qbox.refreshHistory();
          WW.ui.qbox.setUnread(true);
        }else WW.ui.chat.notice(item.text);
      }
      else if(item.channel==='public') WW.chat.viewerSays(item.speaker,item.text,{now:true,invite:!!item.own});
    }
  }
  function sync(s) {
    clearTimeout(nextCheck);
    syncPlayer();
    if(s.act==='IV') WW.ui.decay.fourth(s.stall_in);
    WW.director.setClock(s.pomodoro);
    // 芝士那边的动静（自己骗自己那两句、隔一会儿一句还在敲）由后端看时间，多问几次
    if(CLOCKED.includes(s.node) && !s.away && !s.player_paused && !WW.ui.live?.isPaused?.()) nextCheck=setTimeout(refresh,Math.min(['knock','hiding'].includes(s.node)?4000:Infinity,s.soon==null?Infinity:s.soon*1000+200,Math.ceil(s.remaining*1000)+80));
    letters(s);
    const st = WW.director.st;
    st.comforted27 = s.comforted27;
    if (s.act==='IV') WW.ui.chat.setDmGhost('27',s.warn27);
    st.agreedActors = s.bound;
    st.exitedActors = s.exited;
    // 平常推进和读档都以 Monet 为准。翻旧账和进楼前要用同一份结果。
    if (s.saved !== undefined) {
      st.cheeseAlive = s.saved;
      if (WW.runState.get().cheeseAlive !== s.saved) WW.runState.patch({cheeseAlive:s.saved});
    }
    WW.ui.vods.unlock(s.unlocked);
    if (s.qbox_closed!==st.qbox.closed || s.qbox_quota!==st.qbox.quota) {
      WW.qbox.sync(s);
    }
    WW.director.save();
    WW.bus.emit('story:sync', s);
  }

  function render(s) {
    if (!running) return;
    recovered();
    misses = 0;
    if (current?.ticket===s.ticket && !active.signal.aborted) return update({stage:s});
    active?.abort({nextNode:s.node});
    // 铃响了：还开着的小游戏当场收掉，不挡她后面的话
    if (current?.act === 'IV' && s.act === 'V') WW.games.stop('story');
    // The old close listener is gone, so dismissal cannot choose the same action twice.
    if ((current?.node === 'empty' && s.node !== 'empty') ||
        (current?.act === 'IV' && s.act === 'V')) {
      WW.ui.qbox.close();
      if (WW.ui.vodPlayer?.isOpen()) WW.ui.vodPlayer.close('story');
    }
    current=s;
    const life=active=new AbortController(), signal=life.signal;
    const valid=()=>!signal.aborted;
    const cleanup=fn=>signal.addEventListener('abort',fn,{once:true});
    const later=(ms,fn)=>{
      const t=setTimeout(()=>{if(valid()) Promise.resolve().then(fn).catch(error);},ms);
      cleanup(()=>clearTimeout(t));
    };
    const send=(path,body={})=>queue(async()=>{
      if (!valid()) return;
      if (s.away && !s.kick.cause && WW.desktop?.offscreen) {
        // 中途离房时动作可能已经完成。回到原拍后，使用新的票据补交一次。
        const off=WW.bus.on('story:sync',view=>{
          if (view.away) return;
          off();
          if (valid()) send(path,body);
        });
        cleanup(off);
        return;
      }
      // Keep the performance alive and hold its receipt until connectivity returns.
      if (!navigator.onLine) await new Promise(resolve => {
        window.addEventListener('online', resolve, {once:true,signal});
        cleanup(resolve);
      });
      if(!valid()) return;
      try {
        let next=await api.story(path,{...body,ticket:s.ticket});
        if(!next.lines) next=await api.story();
        render(next);
      } catch(e) {
        const now=await api.story().catch(()=>null);
        if(!valid()) return;
        if(now && now.ticket!==s.ticket) return render(now);
        error(e,()=>send(path,body));
      }
    });
    const choose=name=>send('/choose/'+encodeURIComponent(name));
    const on=(event,fn)=>cleanup(WW.bus.on(event,fn));
    chosen=choose;
    const ctx={s,signal,valid,cleanup,later,send,choose,on,wait};
    sync(s);
    WW.director.presentStage(s);
    if (s.scene?.checkpoint) {
      WW.crossPen.enterPortal();
      return;
    }
    if(s.departures?.length) WW.climax.depart(s.departures).catch(error);
    WW.bus.emit('story:node',{node:s.node,act:s.act});
    WW.outside.lift(s);
    if(s.away) return s.kick.cause && WW.outside.present(ctx);
    // 拖亮后仍要点击进入。喊过暗号的窗口沿用服务端剩余时间。
    const canMiss = s.act === 'V' && s.choices.includes('miss');
    const seconds = s.remaining ?? (canMiss ? 30 : null);
    if (s.node.startsWith('stay')) {
      // 给每一问完整的作答时间。输入法候选尚未上屏时也算正在输入。
      const input=WW.ui.chat.inputEl;
      let timer;
      const busy=new Set();
      const arm=()=>{
        clearTimeout(timer);
        if(!busy.size)timer=setTimeout(()=>send('/timeout'),s.timeout*1000+100);
      };
      input.addEventListener('compositionstart',()=>clearTimeout(timer),{signal});
      input.addEventListener('compositionend',arm,{signal});
      input.addEventListener('input',e=>{if(!e.isComposing)arm();},{signal});
      // 她正在问、话已经发出去等她答，这几秒都不算沉默。
      on('stay:busy',({who,on})=>{
        busy[on?'add':'delete'](who);
        busy.size?clearTimeout(timer):arm();
      });
      cleanup(()=>clearTimeout(timer));
      arm();
    } else if (seconds != null && !(s.node==='request' && s.active) && ![...CLOCKED,...WW.director.ladder].includes(s.node)) {
      let due, timer;
      const arm=(sec)=>{
        clearTimeout(timer);
        due=WW.clock.gameNow()+sec*1000;
        timer=setTimeout(()=>{if(valid()) late().catch(error);},Math.ceil(sec*1000)+(canMiss ? 0 : 80));
      };
      cleanup(()=>clearTimeout(timer));
      // 她想得久，服务端不算玩家的时间：剩余秒数变了，这里和砸门声都跟着重新数
      const stopped = () => typeof s.player_paused === 'boolean' && WW.ui.live.isPaused();
      on('player:held',()=>{if(stopped()){ clearTimeout(timer); due=0; }});
      on('story:sync',({remaining, player_paused})=>{
        if (player_paused || stopped()) { clearTimeout(timer); due=0; return; }
        if(remaining==null || Math.abs(WW.clock.gameNow()+remaining*1000-due)<400)return;
        arm(remaining);
        WW.knock.clock(remaining);
      });
      const late=async () => {
        // 芝士起哄：点播打到一半，或者已经发出去还没轮到她做，都等他一下
        const ordering=()=>WW.action.window('act1_hype')?.ordering || /^[\/／]/.test(WW.ui.chat.inputValue().trim());
        for(let i=0;s.node==='request' && ordering() && i<100;i++) await wait(200);
        // 三十秒从她要完笔起算。机子卡、她还没要完，就等她要完
        while(valid() && s.node==='pen' && WW.climax.stillAsking()) await wait(200);
        if(valid()) canMiss ? choose('miss') : send('/timeout');
      };
      if (!s.player_paused && !stopped()) arm(seconds);
    }
    Promise.resolve().then(async()=>{
      if(!valid()) return;
      if(s.active && s.active[0]!=='action') {
        await WW.director.presentInsert(ctx);
      } else if(s.act==='V') await WW.climax.present(ctx);
      else await WW.director.present(ctx);
      if(s.active && valid()) await send('/settle',{name:s.active[1],game_result:ctx.gameResult});
    }).catch(e=>{
      if (!valid()) return;
      life.abort();
      error(e);
    });
  }

  async function start() {
    try { await connect(); }
    catch(e) {
      if (navigator.onLine && ['AbortError','TimeoutError'].includes(e.name)) {
        try { await connect(); return; } catch (again) { e = again; }
      }
      error(e, start);
    }
  }
  function restoreScene(s) {
    const scene=s.scene;
    const {stage,ui,chat,director:{st}}=WW;
    st.beat5_completed=s.act!=='I' || s.node==='rooster';
    st.penCaughtAct1=scene.caught;
    st.cheeseAlive=scene.saved;
    st.said.chicken=scene.mic;
    st.said.penDrop=st.beat5_completed || scene.pen==='player';
    st.s5=s.act==='V';
    ui.live.setMic(scene.mic);
    // 清场还没演完就刷新了：从铃响重新来
    const close=scene.camera==='tablemate' && !['clear','spill','pen','lit','called','ready','good','diary'].includes(s.node);
    stage.shot(s.node==='diary'?'hand':'stream');
    WW.audio.nearRain(close);
    if(close) {
      stage.mode('tablemate');
      stage.prop('cup2',true);
      ui.endings.tablemateClear({active:true,phase:'enter',player:st.name});
    }
    if(scene.pen==='player')stage.penHolder.setHeroOffscreen(true);
    if(s.act==='V') chat.chatterOn=false;
    for (const [who,status] of Object.entries(scene.residents)) {
      const lit=status==='dead';   // 芝士的号还亮着，只是再也不说话
      const gone=lit||s.exited.includes(who);
      if(lit) { chat.silent.add(who); st.said.cheeseTakenAt ||= Date.now(); }
      else if(gone || st.s5) {
        chat.silent.add(who);
        if(gone || close) {   // 同桌的时候名单全灭着；重连回来，活人又静静地挂着
          ui.viewers.setState(who,'grey');
          ui.members.setState(who,{state:'grey'});
        }
      }
      if(!lit && (gone || status==='blocked'))ui.dm.setStatus(who,gone?'offline':'blocked');
    }
    ui.vods.setUnlocked(s.unlocked);
    WW.runState.patch({stage:['','I','II','III','IV','V'].indexOf(s.act),
      cheeseAlive:scene.saved,penCaughtAct1:scene.caught,beat5_completed:st.beat5_completed,
      exitedActors:s.exited,agreedActors:s.bound,unlockedVods:s.unlocked});
    if(at && !resumeJump) {
      st.name='青枣';
      ui.chat.setSelf({name:st.name});
      ui.points.set(scene.spent ? 150 : s.act==='I' && !st.beat5_completed
        ? Math.min(190,150+Math.floor(scene.elapsed/60)*10)
        : Math.max(200,150+Math.floor(scene.elapsed/60)*10));
      ui.chat.clear();
      chat.recent.length=0;
    }
    ui.dm.restoreDialogue(scene.dialogue,!!at && !resumeJump);
    if((at && !resumeJump) || !ui.chat.savedLog().length) {
      // 同桌是两个人的座位，她在同桌里说的话不进公屏记录：重连回来像同桌从没发生过（第五幕正文 2.1）
      for(const line of scene.dialogue.filter(l=>l.channel==='public').slice(-50)){
        const user=line.actor||st.name;
        const her=user==='寞寞', self=!line.actor;
        if(self && line.text.startsWith('点播了 ')) { ui.chat.system(user+' '+line.text,{kind:'redeem'}); continue; }
        const id=ui.chat.push({user,text:line.text,self,kind:her?'her':self?'self':'viewer'},{quiet:true,noLog:!at});
        chat.recent.push({id,user,text:line.text,self,her,at:Date.now()});
      }
    }
  }
  async function connect() {
    const slot=WW.ui.launcher.activeSlot();
    const record=WW.ui.launcher.slots()[slot-1];
    if(at) {
      await api.useSession(resumeJump || crypto.randomUUID());
    } else {
      const saved = record?.sid || WW.store.get('liveSession');
      if(saved && saved!==api.getSid()) await api.useSession(saved);
    }
    await api.syncSessionState({seed:WW.runState.get().seed});
    let s=at && !resumeJump ? await api.story('/jump',{node:at}) : await api.story();
    if (WW.desktop && !!s.minimized!==WW.clock.minimized){
      await api.story(WW.clock.minimized?'/minimize':'/restore');
      s=await api.story();
    }
    // 上一版重启会丢掉整间房。不能拿开局的剧情套在后几幕的聊天记录上。
    const {st}=WW.director;
    if(!at && st.stage > 1 && s.act==='I') {
      const saved=record?.sid===api.getSid() && record.stage>=st.stage && record.playerName===st.name;
      if(saved && !sessionStorage.getItem('recovering-slot')) {
        sessionStorage.setItem('recovering-slot','1');
        if(await WW.ui.launcher.loadSlot(slot-1)) return;
      }
      WW.ui.launcher.open('saves');
      WW.ui.toast('没有读到这份存档，请重试');
      return;
    }
    window.sessionStorage?.removeItem('recovering-slot');
    if(!s.revision && WW.director.st.penNamed) await api.syncSessionState({pen_named:true});
    if(at) history.replaceState({jumpSid:api.getSid()},'');
    if(s.away && !s.kick.cause && !WW.desktop?.offscreen) {await api.story('/return');s=await api.story();}
    WW.store.set('liveSession',api.getSid());
    if(s.scene && (at || s.revision))restoreScene(s);
    running=true;
    playerChanged = true;
    render(s);
  }

  // 只在玩家真正离开满半分钟再回来时上报，和后台计数共用同一段离开时间。
  let screenTicket;
  WW.bus.on('meta:away',({pip})=>{
    screenTicket = !pip && !leaving && running && current?.screen_available &&
      !WW.ui.live.controls.state().paused && !WW.director.ladder.includes(current.node) &&
      !WW.crossPen?.portalArmed ? current.ticket : null;
  });
  WW.bus.on('meta:returned',({awayMs,pip})=>{
    const ticket=screenTicket;
    screenTicket=null;
    if(!ticket || pip || awayMs < WW.haunt.awayGrace || WW.ui.live.controls.state().paused) return;
    queue(async()=>{
      if (ticket!==current?.ticket || leaving || WW.controlHorror.due()) return;
      const s=await api.story('/screen',{ticket});
      if(s.ticket!==current.ticket)render(await api.story());
    });
  });
  let disconnected=false;
  window.addEventListener('offline',()=>{
    if(!running || current?.ending) return;
    disconnected=true;
    WW.ui.chat.notice('连接断开，正在等待网络恢复。');
  });
  window.addEventListener('online',()=>{
    if(retry) { disconnected=false; retry.again(); return; }
    if(!disconnected) return;
    disconnected=false;
    queue(async()=>{
      const s=await api.story();
      if(s.away && !s.kick.cause && !WW.desktop?.offscreen) { await api.story('/return'); return render(await api.story()); }
      render(s);
    });
  });
  // 关房和回房与点播、动作回执共用队列。连点不允许后一条请求先到。
  let parked=false;
  function changeRoom(out) {
    return queue(async () => {
      if (!running || current.ending) return;
      if (out) {
        if (!current.room?.joined || !current.room.can_leave) return;
        const state=await api.story('/leave',{reason:'switch'});
        if (!state.away || state.kick.cause || state.node!==current.node) return render(await api.story());
        WW.store.set('nmLeft',true);
        parked=true;
        Object.assign(current,state);
        sync(current);
      } else if (current.away && !current.kick.cause) {
        await api.story('/return');
        const state=await api.story();
        const resume=parked && !state.ending && !state.away && state.node===current.node &&
          state.active?.[0]===current.active?.[0] && state.active?.[1]===current.active?.[1];
        parked=false;
        if (!resume) return render(state);
        Object.assign(current,state);
        sync(current);
      }
    });
  }
  function minimize(on) {
    return queue(async()=>{
      if (!running || leaving) return;
      const s=await api.story(on?'/minimize':'/restore');
      if (s.ticket!==current.ticket) return render(s);
      Object.assign(current,s);
      sync(current);
    });
  }
  function canDisconnect() {
    return !sessionStorage.getItem('resume-story') && running && !current?.ending && !current?.away && !WW.crossPen?.portalArmed && !current?.scene?.checkpoint && !['landing',...WW.director.ladder].includes(current?.node);
  }
  async function closeApp() {
    if (leaving || !canDisconnect()) return;
    leaving = true;
    WW.store.set('nmLeft',true);
    return api.story('/leave');
  }
  window.addEventListener('pagehide',()=>{
    if (!leaving && canDisconnect()) {
      const url='./api/mogents/story/'+api.getSid()+'/leave';
      if (WW.desktop) {
        WW.store.set('nmLeft',true);
        fetch(url,{method:'POST',keepalive:true});
      } else navigator.sendBeacon(url);
    }
    leaving = true;
  });
  window.addEventListener('pageshow', event => {
    leaving = false;
    if (event.persisted && running && !current?.ending) start();
  });
  // 「救我」落到她身上了：拿笔的 30 秒从这一刻重新算
  const asked=()=>queue(async()=>render(await api.story('/asked',{ticket:current.ticket})));
  // 截图截到第八级：她发疯，把人踢出去
  const shots=()=>queue(async()=>render(await api.story('/shots',{ticket:current.ticket})));
  const controls=()=>queue(async()=>{
    if (!current?.controls_available || current.active || current.away) return;
    render(await api.story('/controls',{ticket:current.ticket}));
  });
  WW.story={at,minimize,changeRoom,closeApp,choose:name=>chosen(name),start,update,refresh,asked,shots,controls,get current(){return current;}};
})(window);
