// 寞寞只在桌面包加载。平台目录和寞寞的舞台共用一局，始终只有一份剧情。
(() => {
  'use strict';
  const {WW, nengmao: host} = window;
  const {bus, ui, store, desktopPlatform: catalog} = WW;
  const doc = document;
  const {later:setTimeout,cancel:clearTimeout}=WW.clock;
  const resume = sessionStorage.getItem('resume-story') || sessionStorage.getItem('broadcast-over');
  const outside = store.get('st')?.outside;
  const pending = outside && outside.step !== 'done';
  const direct = !!(resume || pending || WW.story.at);
  let browsing = !direct, muted = store.get('ui.platformMuted', false);
  let unfocused = false, closing = false, missedDoor = false, timer;
  let start, transition = Promise.resolve();
  const firstWatch = new Promise(resolve => { start = resolve; });
  const offscreen = () => browsing && !WW.pip.on;
  const state = () => WW.story.current;
  const closingRoom = () => state()?.room?.remaining != null;
  const realHidden = Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;
  const close = doc.createElement('button'), master = doc.createElement('button');
  const brand = doc.querySelector('#topbar .brand');

  function trackVisibility() {
    // Windows 下 Alt+Tab 不一定最小化窗口。小窗打开期间由 pip.js 接管。
    Object.defineProperty(doc,'hidden',{configurable:true, get:()=>unfocused || realHidden.call(doc)});
  }
  trackVisibility();
  let hidden = doc.hidden;
  window.addEventListener('visibilitychange',e=>{
    if (WW.pip.on) return;
    if (hidden === doc.hidden && e.isTrusted) e.stopImmediatePropagation();
    hidden = doc.hidden;
  },true);
  host.onFocus(on=>{
    unfocused = !on;
    if (!WW.pip.on && hidden !== doc.hidden)
      doc.dispatchEvent(new Event('visibilitychange',{bubbles:true}));
  });

  function mute(on) {
    muted = on;
    store.set('ui.platformMuted',on);
    master.setAttribute('aria-pressed',String(on));
    master.title = on ? '取消平台静音' : '平台静音';
    master.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="' +
      (on ? 'M16 9l6 6m-6 0 6-6' : 'M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12') + '"/></svg>';
    catalog.setMuted(on);
    WW.visit.mute(on);
    WW.audio.silenceRoom(on || offscreen());
  }

  function watch() {
    const away = offscreen();
    WW.audio.silenceRoom(muted || away);
    if (!ui.launcher.isOpen()) {
      WW.stage?._manual(away);
      WW.stage?.pause(away);
    }
    doc.getElementById('app').inert = browsing && !WW.pip.on;
    bus.emit('desktop:watch',{away});
  }
  // 临近超时，灯光照出屏幕右上角的倒影。换频道时倒影始终在同一位置。
  let reflection, awayUntil=0;
  function stopReflection() {
    WW.visit.stopTrip();
    if (!reflection) return;
    const {controller, layer, arm, reveal, actor} = reflection;
    reflection = null;
    clearTimeout(arm);
    clearTimeout(reveal);
    controller.abort();
    actor?.dismiss();
    layer.remove();
  }
  function reflect(seconds) {
    if (reflection) return;
    const layer = doc.createElement('div');
    layer.id = 'nm-glass';
    layer.popover = 'manual';
    const controller = new AbortController();
    const {signal} = controller;
    const due = WW.clock.gameNow()+seconds*1000;
    const fx = reflection = {controller,layer};
    fx.arm = setTimeout(async()=>{
      const module = await import('./behind.js');
      if (signal.aborted) return;
      const actor = await module.prepare();
      if (signal.aborted) return;
      fx.actor = actor;
      fx.reveal = setTimeout(async()=>{
        if (signal.aborted) return;
        catalog.door(false);
        doc.body.append(layer);
        layer.showPopover();
        doc.addEventListener('fullscreenchange',()=>{
          layer.hidePopover();
          layer.showPopover();
        },{signal});
        try { await actor.show(layer,signal,8,Math.max(0,8-(due-WW.clock.gameNow())/1000)); }
        catch (err) { if (!signal.aborted) throw err; }
      }, Math.max(0,due-WW.clock.gameNow()-8000));
    }, Math.max(0,seconds*1000-14000));
  }
  // 房管的逐客只记在当前存档里，主线的被踢、回放和失联各走原有流程。
  function updateRail() {
    const moli=state()?.room.moli;
    if (!moli) return;
    store.del('nmOffAir');
    for (const tile of doc.querySelectorAll('#nm-rail [data-room]')) tile.disabled=false;
  }
  async function afterEviction() {
    const moli=state()?.room.moli;
    if (!moli?.return_line || !store.get('nmRejected')) return;
    const id=await WW.chat.herType(moli.return_line,{
      raw:true, noBody:true, glance:false, typingMs:1320,
      valid:()=>!browsing && !!state()?.room.moli && !state().away && !store.get('nmReplied'),
    });
    // 打字中途又切走，留给下一次真正回来的时候。
    if (id!=null) {
      store.del('nmRejected');
      store.set('nmReplied',true);
    }
  }
  function showRoom() {
    if (ui.launcher.isOpen()) ui.launcher.close();
    stopReflection();
    catalog.door(false);
    if (browsing) catalog.recordStudy();
    catalog.hide();
    browsing = false;
    if (!location.hash || location.hash==='#/') window.scrollTo({top:0,behavior:'instant'});
    watch();
    start();
    if (!doc.hidden) window.focus();
    updateRail();
    if (!state() && !direct && !ui.bell.isOn() && !store.get('ui.bellAsked') && !store.get('ui.bell') && !WW.director.st.name) {
      store.set('ui.bellAsked',true);
      ui.bell.hint();
      setTimeout(()=>ui.bell.hint.close(),8000);
    }
  }
  function enqueue(fn) {
    const op = transition.then(fn);
    transition = op.catch(e=>console.error('寞寞换房失败', e.name));
    return op;
  }
  function enter() {
    WW.audio.unlock();
    return enqueue(async()=>{
      if (!browsing || closing) return;
      if (closingRoom()) await WW.story.changeRoom(false);
      if (!closingRoom()) {
        if (state()?.node==='back') await catalog.returning();
        showRoom();
        afterEviction();
      }
    });
  }
  function leave(room=null) {
    return enqueue(async()=>{
      if (closing) return;
      const s=state();
      if (s && !s.room.can_leave && !closingRoom()) {
        if (browsing) showRoom();
        return;
      }
      if (s?.room.joined && !WW.pip.on && !closingRoom()) {
        await WW.story.changeRoom(true);
        if (!closingRoom()) return;
      }
      ui.bell.hint.close();
      if (!browsing) catalog.show(room);
      browsing = true;
      watch();
      if (closingRoom() && !reflection?.actor) catalog.door(true);
    });
  }
  function sync(s) {
    if (s.act==='IV'){
      store.del('nmOffAir');
      store.del('nmRejected');
    }
    clearTimeout(timer);
    close.hidden = !s.room.can_leave;
    brand.classList.toggle('nm-locked',close.hidden);
    if (s.room.remaining != null) {
      awayUntil = WW.clock.gameNow()+s.room.remaining*1000;
      if (browsing && !reflection) catalog.door(true);
      reflect(s.room.remaining);
      WW.visit.start(awayUntil);
      timer = setTimeout(WW.story.refresh, Math.max(100,s.room.remaining*1000+100));
      return;
    }
    if (s.ending || s.kick.cause || s.act==='V' || s.node==='back') WW.visit.decide('cancel');
    missedDoor = s.node === 'dead' && store.get('nmLeft',false);
    if (!s.away) { store.del('nmLeft'); stopReflection(); }
    if ((browsing || WW.pip.on) && (s.ending || s.kick.cause || s.act==='V' || (browsing && !s.room.can_leave))) {
      // 不能隔着目录播完扑脸、被踢或者同桌。
      showRoom();
      if (WW.pip.on) WW.pip.close();
    }
  }
  function switchSlot() {
    WW.visit.reset();
    clearTimeout(timer);
    host.cancel('momo');
    host.cancel('momo-21');
  }
  const currentAct=()=>state()?.act || ['I','I','II','III','IV','V'][store.get('st')?.stage||1];
  let forced=false, afterSlam;
  function finishSlam() {
    return new Promise(resolve=>{
      const off=bus.on('story:sync',s=>{if(s.node!=='back')afterSlam();});
      afterSlam=()=>{off();afterSlam=null;resolve();};
    });
  }
  host.onTray(on=>{
    if(WW.clock.minimized===on || closing)return;
    if(on)afterSlam?.();
    WW.clock.tray(on);
    WW.story.minimize(on);
    WW.visit.tray(on,currentAct());
    bus.emit('desktop:tray',on);
  });
  async function onClose(asking,leaving,forceExit=false) {
    forced=forceExit;
    WW.quietProfiles.close();
    const stage=currentAct(), before=state();
    if (!forced && stage!=='V' && !before?.ending && !before?.kick.cause && !WW.haunt.after) {
      asking();
      const away=browsing || !!before?.away;
      if(stage!=='I'){
        if(ui.launcher.isOpen())ui.launcher.close();
        if(away)await enter();
        if(WW.pip.on)await WW.pip.close();
        if(away && !doc.hidden)await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      }
      // 回房回执可能已切到拍屏、被踢或终局，不把上一幕的私聊盖上去。
      if(!forced && !WW.clock.minimized && state()?.node==='back')await finishSlam();
      const live=state(), act=currentAct();
      if(!forced && !live?.ending && !live?.kick.cause && act!=='V'){
        if(WW.clock.minimized)return false;
        const answer=await WW.visit.ask(act,away);
        if(answer==='tray')host.minimize();
        if(answer!=='exit')return false;
      }
    }
    leaving();
    closing = true;
    WW.visit.quiet();
    if(WW.clock.minimized)await WW.story.minimize(false);
    const s = state(), st = WW.director.st;
    const jobs = [WW.story.closeApp()];
    if (ui.bell?.isOn() && st?.name) {
      if (WW.haunt.after) {
        const at = new Date();
        at.setHours(21,0,0,0);
        if (+at<=Date.now()) at.setDate(at.getDate()+1);
        jobs.push(host.schedule({title:'寞寞',body:st.name+'，九点了，你的位置还空着',
          tag:'momo-21', at:+at, silent:muted}));
      } else if (s?.room.joined && (s.room.can_leave || (closingRoom() && awayUntil-WW.clock.gameNow()>13000)) &&
          st.stage>=2 && !WW.games?.running &&
          !st.said['meta:notifN'] && !ui.live.controls.state().paused) {
        const at=Date.now()+12000;
        jobs.push(host.schedule({title:'寞寞',body:st.name+'，回来吧。',tag:'momo',at,silent:muted})
          .then(ok=>{ if (ok) store.set('nmRecall',at); }));
      }
    }
    await Promise.allSettled(jobs).then(results=>{
      for (const r of results) if (r.status==='rejected' || r.value===false) console.warn('寞寞关闭回执未送达');
    });
  }
  function restoreNotice() {
    const at = store.get('nmRecall');
    if (at) {
      if (at>Date.now()) host.cancel('momo');
      else {
        const st = store.get('st');
        if (st?.said) { st.said['meta:notifN']=1; store.set('st',st); }
      }
      store.del('nmRecall');
    }
    if (store.get('st')?.ended) host.cancel('momo-21');
  }
  WW.desktop = {
    enter, leave, mute, trackVisibility, firstWatch, switchSlot,
    settings:()=>ui.launcher.open('home'),
    quietViewers:()=>WW.director.st.stage>=5 || WW.director.st.ended ? 128 : 318,
    get browsing(){return browsing;},
    get atDoor(){return closingRoom() && awayUntil-WW.clock.gameNow()<=8000;},
    get offscreen(){return offscreen();},
    get missedDoor(){return missedDoor;},
    get silenced(){return muted || offscreen();},
    get muted(){return muted;},
    get unfocused(){return unfocused;},
  };

  restoreNotice();
  catalog.init();
  mute(muted);
  if (direct) {
    catalog.hide();
    doc.documentElement.removeAttribute('data-nm-loading');
    start();
  }
  else if (store.get('nmLeft')) start();
  host.onActivate(()=>{
    WW.visit.decide('cancel');
    enter();
  });
  host.onClose(onClose,()=>{forced=true;afterSlam?.();WW.visit.decide('exit');});
  bus.on('story:sync',sync);
  bus.on('ui:dm',({action,from,text})=>{
    if (action!=='show' || !browsing || !WW.pip.on || WW.ui.dm.viewing(from)) return;
    ui.inpageNotify({from,text,kind:'dm',at:Date.now(),onClick:async()=>{
      await enter();
      if (!state()?.ending) ui.dm.openThread(from);
    }});
  });
  bus.on('ui:bell',({on})=>{ if (!on) { host.cancel('momo'); host.cancel('momo-21'); } });
  bus.on('launcher:close',watch);
  bus.on('player:pip',({on})=>{
    if (!on && browsing && !closing) leave();
    else watch();
  });
  ui.ready.then(()=>{
    ui.setSiteName('寞寞');
    ui.setFavicon(WW.desktopMark.url);
    brand.title='寞寞首页';
    brand.addEventListener('click',e=>{e.preventDefault();leave();});
    close.type = master.type = 'button';
    close.id = 'nm-close';
    close.textContent = '× 关闭直播间';
    close.onclick=()=>leave();
    master.id = 'nm-master';
    master.onclick=()=>mute(!muted);
    doc.querySelector('.topbar-actions').append(master,close);
    doc.querySelector('#foot-launcher').textContent='存档 / 设置';
    doc.querySelector('#topbar-launcher-btn').title='存档管理';
    doc.querySelector('#launcher-home').setAttribute('aria-label','寞寞 · 存档与设置');
    if (browsing) watch();
  });
})();
