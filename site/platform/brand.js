// 首页的矢量瞳孔连续移动，原生窗口只在切换方向或眨眼时更换图标。
(() => {
  'use strict';
  const {WW, nengmao} = window;
  let act, logo, pupil, timer, key, asleep=false, x=0, y=0;
  const tracking=()=>act==='II' || act==='III';
  const dark=()=>act==='IV' || act==='V';
  const url=()=>'/platform/mark/'+key+'.png';

  function paint() {
    const next=dark() ? (asleep?'closed':'iris') :
      asleep?'blink':x<-.28?'left':x>.28?'right':'normal';
    if (logo) {
      if (logo.getAttribute('class')!==next) logo.setAttribute('class',next);
      pupil.style.transform=tracking() ? 'translate('+(x*39-5)+'px,'+(y*32+4)+'px)' : '';
    }
    if (key===next)return;
    key=next;
    nengmao.setMark(key);
    if (!document.hidden) WW.ui.setFavicon(url());
  }
  function move(e) {
    if(!tracking() || WW.clock.minimized)return;
    x=2*e.clientX/e.view.innerWidth-1;
    y=2*e.clientY/e.view.innerHeight-1;
    paint();
  }
  function blink() {
    asleep=!asleep;
    paint();
    timer=WW.clock.later(blink,asleep?165:3700+Math.random()*3600);
  }
  function reset() {
    WW.clock.cancel(timer);
    asleep=false;
    x=y=0;
    paint();
    if (tracking() || dark())timer=WW.clock.later(blink,3100+Math.random()*2200);
  }
  function stage(next) {
    if (act===next)return;
    act=next;
    nengmao.setAct(act);
    reset();
  }
  WW.desktopMark={
    get url(){return url();},
    attach(doc) {
      logo=doc.querySelector('#brand svg');
      pupil=logo.querySelector('.pupil');
      doc.addEventListener('pointermove',move);
      paint();
    },
  };
  document.addEventListener('pointermove',move);
  WW.bus.on('story:sync',s=>stage(s.act));
  WW.bus.on('desktop:tray',reset);
  const saved=WW.store.get('st');
  // 测试跳幕等首份真实剧情快照，不让桌面先闪回第一幕。
  if (!WW.story.at && !sessionStorage.getItem('nm-opened') && !sessionStorage.getItem('resume-story') &&
      !sessionStorage.getItem('broadcast-over') && (!saved?.outside || saved.outside.step==='done')) {
    sessionStorage.setItem('nm-opened','1');
    const {el}=WW.ui._;
    const returning=saved?.stage>=2;
    const start=el('div',{id:'nm-start',class:saved?.stage>=4?'returning':'','aria-hidden':true},
      el('img',{src:'/platform/mark/'+(saved?.stage>=4?'iris':'normal')+'.png',alt:''}),
      el('strong',{text:'寞寞'}),
      el('span',{text:returning?WW.historyScene.return:WW.historyScene.welcome}));
    document.body.append(start);
    const done=()=>start.remove();
    document.addEventListener('pointerdown',done,{once:true,capture:true});
    const off=WW.bus.on('story:sync',state=>{
      if(state.kick.cause || state.ending || state.room.remaining!=null && state.room.remaining<=8)done();
    });
    window.setTimeout(()=>{
      off();
      document.removeEventListener('pointerdown',done,true);
      if(start.isConnected)start.animate([{opacity:1},{opacity:0}],{duration:220,fill:'forwards'}).finished.then(done);
    },1100);
  }
  if (WW.story.at) reset();
  else stage(['I','I','II','III','IV','V'][saved?.stage] || 'I');
})();
