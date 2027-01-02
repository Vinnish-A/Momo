// Windows 主窗口的标题和眼神只借用这一拍。标题被剧情接管时不能改回去。
(() => {
  'use strict';
  const {WW,nengmao} = window;
  const {clock,ui,bus} = WW;
  let titleTimer, lastTitle=-Infinity;
  function restoreTitle() {
    if(!titleTimer)return;
    clock.cancel(titleTimer);
    titleTimer=null;
    if(document.title==='别走')document.title=ui.siteName();
  }
  function approach() {
    if(document.title!==ui.siteName() || clock.gameNow()-lastTitle<6000)return;
    lastTitle=clock.gameNow();
    document.title='别走';
    titleTimer=clock.later(restoreTitle,1050);
  }
  function follow(dx,dy) {
    const d=WW.director, stage=WW.stage;
    if(!stage || WW.desktop.browsing || WW.pip.on || d.hold || d.herAway || d.herStaring ||
        d.cam==='hand' || stage.herHidden || WW.games?.running || WW.action.busy() || WW.watching.busy())return;
    const box=document.getElementById('player').getBoundingClientRect();
    if(!box.width || box.bottom<=0 || box.top>=window.innerHeight)return;
    // 按拖动方向看向画面边缘，慢拖时视线移动得近些。让短时注视自行结束。
    const distance=Math.max(5,Math.hypot(dx,dy));
    const x=box.left+box.width*(.5+.56*dx/distance);
    const y=box.top+box.height*(.38+.55*dy/distance);
    stage.lookAtPage(x,y,{head:.14,hold:410,slow:.09});
  }
  nengmao.onWindowEffect((event,dx,dy)=>{
    const s=WW.story.current;
    if(!s || s.act==='I' || s.ending || s.kick.cause || s.minimized || s.player_paused ||
        clock.minimized || document.hidden || ui.live.controls.state().paused ||
        document.getElementById('nm-exit') || ui.launcher.isOpen())return;
    if(event==='close')approach();
    if(event==='move' && s.act==='III')follow(dx,dy);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)restoreTitle();});
  bus.on('desktop:tray',restoreTitle);
  bus.on('player:pause',restoreTitle);
  bus.on('story:sync',s=>{if(s.ending || s.kick.cause || s.act==='I')restoreTitle();});
})();
