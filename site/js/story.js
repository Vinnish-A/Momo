// One ticket owns one performance, including its listeners and timers.
(function ({WW}) {
  const api = WW.api;
  let current, active, serial = Promise.resolve(), running = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const error = e => {
    console.error('剧情同步失败',e);
    WW.ui.chat.notice('没连上，点这里重试。');
    const retry = control('重新连接', () => {retry.remove();current=null;return running?refresh():start();});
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
    return next;
  }
  function refresh() { return queue(async () => render(await api.story())); }
  function update(outcome) {
    if (!running || !outcome?.stage) return;
    for (const name of outcome.call_out || []) WW.director.callOutRegular(name);

    if (outcome.stage.ticket !== current?.ticket) {
      active?.abort();
      return refresh();
    }
    Object.assign(current,outcome.stage);
    sync(current);
    if(current.departures?.length) WW.climax.depart(current.departures).catch(error);
  }
  function sync(s) {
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
    if (current?.ticket===s.ticket) return update({stage:s});
    active?.abort();
    current=s;
    const life=active=new AbortController(), signal=life.signal;
    const valid=()=>!signal.aborted;
    const cleanup=fn=>signal.addEventListener('abort',fn,{once:true});
    const later=(ms,fn)=>{
      const t=setTimeout(()=>{if(valid()) Promise.resolve().then(fn).catch(error);},ms);
      cleanup(()=>clearTimeout(t));
    };
    const send=(path,body={})=>queue(async()=>{
      if(!valid()) return;
      try {
        let next=await api.story(path,{...body,ticket:s.ticket});
        if(!next.lines) next=await api.story();
        render(next);
      } catch(e) {
        const now=await api.story().catch(()=>null);
        if(!valid()) return;
        if(now && now.ticket!==s.ticket) return render(now);
        throw e;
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
    if(s.remaining!=null && !s.away) later(Math.ceil(s.remaining*1000)+80,()=>send('/timeout'));
    if(s.away) return;
    Promise.resolve().then(async()=>{
      if(!valid()) return;
      if(s.active && s.active[0]!=='action') {
        await WW.director.presentInsert(ctx);
      } else if(s.act==='V') await WW.climax.present(ctx);
      else await WW.director.present(ctx);
      if(s.active && valid()) await send('/settle',{name:s.active[1],game_result:ctx.gameResult});
    }).catch(e=>{ if(valid()) error(e); });
  }

  async function start() {
    try {
      await connect();
    } catch(e) {
      error(e);
    }
  }
  async function connect() {
    const slot=WW.ui.launcher.activeSlot();
    const record=WW.ui.launcher.slots()[slot-1];
    if(record?.sid) await api.useSession(record.sid);
    await api.syncSessionState({seed:WW.runState.get().seed});
    const s=await api.story();
    running=true;
    if(s.away) {await api.story('/return');return refresh();}
    render(s);
  }

  document.addEventListener('visibilitychange',()=>{
    if (running && document.hidden && !current?.ending && !WW.crossPen?.portalArmed) queue(async()=>{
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
    if(!disconnected) return;
    disconnected=false;
    queue(async()=>{
      const s=await api.story();
      if(s.away) { await api.story('/return'); return render(await api.story()); }
      render(s);
    });
  });
  window.addEventListener('pagehide',()=>{
    if(!sessionStorage.getItem('resume-story') && running && !current?.ending && !WW.crossPen?.portalArmed)
      navigator.sendBeacon('./api/mogents/story/'+api.getSid()+'/leave');
  });
  WW.story={start,update,refresh,get current(){return current;}};
})(window);
