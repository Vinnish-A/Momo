// One ticket owns one performance, including its listeners and timers.
(function ({WW}) {
  const api = WW.api;
  let current, active, serial = Promise.resolve(), running = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let retry, reconnect, leaving = false;
  function recovered() {
    retry?.remove();
    retry = reconnect = null;
  }
  const error = (e, resume = running ? refresh : start) => {
    if (leaving || retry) return;
    console.warn('剧情同步失败', e.name);
    reconnect = resume;
    WW.ui.chat.notice('没连上，点这里重试。');
    retry = control('重新连接', () => {
      const fn = reconnect;
      recovered();
      return fn();
    });
  };
  function control(text, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn story-choice';
    button.textContent = text;
    button.onclick = async () => {
      if (button.disabled) return;
      button.disabled = true;
      try { await action(); } catch(e) { error(e); }
      finally { button.disabled = false; }
    };
    button.style.cssText='display:block;width:100%;margin-bottom:5px;color:var(--accent,#bc6682);height:30px;cursor:pointer';
    WW.ui.chat.inputEl.closest('.chat-input').prepend(button);
    return button;
  }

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
      WW.pressure.lost(first,...current.bound.filter(n=>words[first] && words[n]===words[first] && current.choices.includes('early_'+n)));
    }
    for (const name of outcome.call_out || []) WW.director.callOutRegular(name);

    if (outcome.stage.ticket !== current?.ticket) {
      active?.abort();
      return refresh();
    }
    Object.assign(current,outcome.stage);
    sync(current);
    if(current.departures?.length) WW.climax.depart(current.departures).catch(error);
  }
  let finishFourth;
  const delivered = new Set();
  function sync(s) {
    if(s.node==='negotiate' && !s.away && !s.active && s.choices.includes('done')){
      finishFourth ||= control('进入第五幕',()=>queue(async()=>{
        const next=await api.story('/choose/done',{ticket:current.ticket});
        render(next);
      }));
    }else{
      finishFourth?.remove();
      finishFourth=null;
    }
    for(const item of s.followups||[]){
      const key=JSON.stringify([item.at,item.channel,item.text]);
      if(delivered.has(key)) continue;
      delivered.add(key);
      if(item.channel.startsWith('dm:')) WW.ui.dm.show(item.speaker,item.text,{reply:true});
      else if(item.channel==='qbox'){
        if(item.question){
          WW.director.st.qbox.history.push({q:item.question,a:item.text,at:Date.now()});
          WW.ui.qbox.refreshHistory();
          WW.ui.qbox.setUnread(true);
        }else WW.ui.chat.notice(item.text);
      }
    }
    const st = WW.director.st;
    st.comforted27 = s.comforted27;
    st.agreedActors = s.bound;
    st.exitedActors = s.exited;
    if (s.saved !== undefined) st.cheeseAlive = s.saved;
    WW.ui.vods.unlock(s.unlocked);
    if (s.qbox_closed!==st.qbox.closed || s.qbox_quota!==st.qbox.quota) {
      st.qbox.quota=s.qbox_quota;
      st.qbox.closed=s.qbox_closed;
      WW.ui.qbox.setLocked(s.qbox_closed,{autoRelock:s.act==='IV'||s.qbox_quota>0,quota:s.qbox_quota});
    }
    WW.director.save();
  }

  function render(s) {
    if (!running) return;
    if (current?.ticket===s.ticket && !active.signal.aborted) return update({stage:s});
    recovered();
    active?.abort();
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
    const button=(label,name)=>{const b=control(label,()=>choose(name));cleanup(()=>b.remove());};
    const on=(event,fn)=>cleanup(WW.bus.on(event,fn));
    const ctx={s,signal,valid,cleanup,later,send,choose,button,on,wait};
    sync(s);
    WW.director.presentStage(s);
    if(s.departures?.length) WW.climax.depart(s.departures).catch(error);
    WW.bus.emit('story:node',{node:s.node,act:s.act});
    if(s.away) return;
    // 拖亮后仍要点击进入。喊过暗号的窗口沿用服务端剩余时间。
    const canMiss = s.act === 'V' && s.choices.includes('miss');
    const seconds = s.remaining ?? (canMiss ? 30 : null);
    if (seconds != null) {
      later(Math.ceil(seconds * 1000) + (canMiss ? 0 : 80), () => canMiss ? choose('miss') : send('/timeout'));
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
  async function connect() {
    const slot=WW.ui.launcher.activeSlot();
    const record=WW.ui.launcher.slots()[slot-1];
    const saved = record?.sid || WW.store.get('liveSession');
    if(saved && saved!==api.getSid()) await api.useSession(saved);
    await api.syncSessionState({seed:WW.runState.get().seed});
    const s=await api.story();
    WW.store.set('liveSession',api.getSid());
    running=true;
    if(s.away) {await api.story('/return');return refresh();}
    render(s);
  }

  document.addEventListener('visibilitychange',()=>{
    if (!leaving && running && document.hidden && current && !current.ending && !WW.crossPen?.portalArmed) queue(async()=>{
      const s=await api.story('/screen',{ticket:current.ticket});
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
    if(retry) { disconnected=false; retry.click(); return; }
    if(!disconnected) return;
    disconnected=false;
    queue(async()=>{
      const s=await api.story();
      if(s.away) { await api.story('/return'); return render(await api.story()); }
      render(s);
    });
  });
  window.addEventListener('pagehide',()=>{
    leaving = true;
    if(!sessionStorage.getItem('resume-story') && running && !current?.ending && !WW.crossPen?.portalArmed)
      navigator.sendBeacon('./api/mogents/story/'+api.getSid()+'/leave');
  });
  window.addEventListener('pageshow', event => {
    leaving = false;
    if (event.persisted && running && !current?.ending) start();
  });
  WW.story={start,update,refresh,get current(){return current;}};
})(window);
