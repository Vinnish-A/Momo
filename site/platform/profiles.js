// 主页只展示登记过的历史记录。留言与礼物互相链接，不向本局公屏、私聊或榜单写入。
(() => {
  'use strict';
  const {ui,bus,clock}=window.WW;
  const {el,icon}=ui._;
  let records, current=null;
  const history=[];
  const panel=el('dialog',{id:'quiet-profile','aria-labelledby':'qp-name'});
  const date=day=>clock.fmtDate(clock.dayDate(day),true);
  const stamp=day=>el('time',{text:date(day)});
  const heading=text=>el('h3',{text});
  const portrait=name=>el('img',{class:'qp-avatar',src:records[name].avatar,alt:''});

  async function load(names){
    const response=await fetch('/data/quiet_profiles.json');
    if(!response.ok)throw Error('个人主页 '+response.status);
    records=await response.json();
    if(names.length!==Object.keys(records).length)throw Error('个人主页和观众名册不一致');
    return names.map(name=>{
      const item=records[name];
      return {name,avatar:item.avatar,quietProfile:true};
    });
  }

  function link(name){
    const button=el('button',{type:'button',class:'qp-user','data-profile':name},portrait(name),el('b',{text:name}));
    button.onclick=()=>{
      const index=[...panel.querySelectorAll('[data-profile]')].indexOf(button);
      history.push({name:current,scroll:panel.scrollTop,index});
      show(name);
    };
    return button;
  }
  function back(){
    const prev=history.pop();
    show(prev.name);
    panel.scrollTop=prev.scroll;
    panel.querySelectorAll('[data-profile]')[prev.index].focus({preventScroll:true});
  }
  function close(){
    if(!panel.open)return;
    panel.close();
    panel.remove();
    history.length=0;
    current=null;
  }

  function show(name){
    current=name;
    const r=records[name];
    const online=ui.viewers.regularsOnline();
    const header=el('header',{class:'qp-head'},
      el('img',{class:'qp-cover',src:r.cover,alt:''}),
      el('div',{class:'qp-bar'},
        history.length?el('button',{type:'button',class:'qp-back',html:icon('chev-l')+'返回',onclick:back}):null,
        el('span',{text:'个人主页'}),
        el('button',{type:'button',class:'qp-close','aria-label':'关闭',html:icon('close'),onclick:close})),
      el('div',{class:'qp-bio'},portrait(name),
        el('div',{},el('h2',{id:'qp-name',text:name}),el('p',{text:r.signature})),
        el('div',{class:'qp-counts'},
          el('span',{},el('b',{text:r.following}),'关注'),
          el('span',{},el('b',{text:r.followers.toLocaleString('zh-CN')}),'粉丝'))));
    const status=el('div',{class:'qp-status'},
      el('span',{class:online?'qp-online':'',text:online?'正在观看 · 寞寞自习':'离线'}),
      el('span',{text:date(r.joined)+' 加入'}));
    const posts=el('section',{},heading('动态'),...r.posts.map(post=>
      el('article',{},stamp(post.day),el('p',{text:post.text}))));
    const notes=el('section',{},heading('留言'),...r.notes.map(note=>
      el('article',{class:'qp-note'},
        el('div',{},link(note.from),stamp(note.day)),
        el('p',{text:note.text}))));
    const clips=el('section',{},heading('上次直播'),r.live?
      el('article',{class:'qp-live'},stamp(r.live.day),el('p',{text:r.live.title}),
        el('small',{text:'播了 '+clock.fmtDur(r.live.seconds)})):
      el('p',{class:'qp-none',text:'暂无直播记录'}));
    const gifts=el('section',{},heading('礼物记录'),...r.gifts.map(gift=>
      el('article',{class:'qp-gift'},stamp(gift.day),
        el('div',{},gift.from?'收到':'送给',link(gift.from||gift.to)),
        el('p',{},el('img',{src:'/img/ui/av-cocoa.svg',alt:''}),'热可可 × '+gift.count))));
    panel.replaceChildren(header,status,el('div',{class:'qp-content'},
      el('div',{},posts,notes),el('aside',{},clips,gifts)));
    if(!panel.open){
      document.body.append(panel);
      panel.showModal();
    }
    panel.scrollTop=0;
    panel.querySelector('.qp-close').focus({preventScroll:true});
  }

  panel.oncancel=e=>{e.preventDefault();close();};
  panel.onkeydown=e=>{e.stopPropagation();if(e.key==='ArrowLeft'&&e.altKey&&history.length){e.preventDefault();back();}};
  panel.onclick=e=>{
    if(e.target!==panel)return;
    const r=panel.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)close();
  };
  // 新拍开始、离房或转到小窗时，不能把主页挡在演出前面。
  bus.on('story:node',close);
  bus.on('story:peak',({on})=>{if(on)close();});
  bus.on('desktop:watch',close);
  bus.on('player:pip',close);
  bus.on('launcher:open',close);
  window.WW.quietProfiles={load,open(name){history.length=0;show(name);},close,get current(){return current;}};
})();
