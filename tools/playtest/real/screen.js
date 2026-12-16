() => {
  const tower=!!document.querySelector('#webgl-canvas');
  const visible=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
    !e.closest('#inspector-drawer, [hidden], [inert]') &&
    (!tower || !e.closest('.overlay-backdrop:not(.open)'));
  const clean=t=>t.replace(/\s+/g,' ').trim();
  const read=(selector,limit=1200)=>Array.from(document.querySelectorAll(selector))
    .filter(visible).map(e=>clean(e.innerText)).filter(Boolean).join('\n').slice(-limit);
  const modal=read('.mwrap, .wwg-panel, #endings-root, .overlay-backdrop.open, .sys-tip, .toast',2500);
  const ending=read('.end-card .ec-title,.end-float-b,.om-title,.de-title,#ending-modal.open #ending-title',120);
  const controls=[...document.querySelectorAll('button')].filter(visible)
    .filter(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0&&r.right>0&&r.left<innerWidth;})
    .map(e=>clean(e.innerText||e.getAttribute('aria-label')||e.title||'')).filter(Boolean);
  const frame={弹窗:modal,按钮:[...new Set(controls)].slice(-45),声音:window.heardNow(),结局:ending};
  if (tower) return {...frame,画面提示:read('#diegetic-hint,.overlay-backdrop.open h2'),楼内:true};
  return {...frame,公屏:read('#chat .chat-list .msg,#chat .chat-list .chat-sep',850),
    私聊:read('#dm-panel,.dm-mini-banner'),榜单:read('#intimacy-panel'),
    提问箱:read('.dlg-qbox .qb-write'),
    匿名帖:[...document.querySelectorAll('.qb-hist .qa')].filter(visible)
      .map((e,i)=>(i+1)+' '+['.q','.a'].map(s=>clean(e.querySelector(s).innerText)).join(' ')),
    回放:read('#vod-grid .vod-card,#vod-grid-page .vod-card',3200),
    播放:read('.dlg-vod .vod-time,.dlg-vod .vod-chat,.dlg-vod .vod-desc'),
    画面提示:read('.ov-cap,.ov-dm,.wwg-card,.wwg-head,.ci-ghost,.story-choice,#cross-pen,.ov-sticky'),
    文字输入:read('.ci-opts,.nick-dialog,.dm-card'),
    笔:readPen()};
  function readPen(){
    const pen=document.querySelector('#cross-pen');
    if (!pen||!visible(pen))return '';
    const r=pen.getBoundingClientRect();
    return '画面上有一支笔，中心在 '+Math.round(r.x+r.width/2)+' '+Math.round(r.y+r.height/2);
  }
}
