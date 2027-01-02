// 房间的观看时间随平台保存。旧回放和“你的直播间”只从当前剧情派生，不落进历史记录。
const {historyScene:scene,clock,store,story,desktop,ui}=parent.WW;
const activeStage=()=>story.current ? ['','I','II','III','IV','V'].indexOf(story.current.act) :
  story.at?1:store.get('st')?.stage||1;
const times=JSON.parse(localStorage.getItem('nengmao.watchedAt')||'{}');
// 相对时长跟游戏一起暂停，存盘日期始终保留进房那一刻。
const relative={...times};
export function remember(id){
  const ids=JSON.parse(localStorage.getItem('nengmao.recent')||'[]');
  times[id]=clock.wallNow;
  relative[id]=clock.gameNow();
  localStorage.setItem('nengmao.recent',JSON.stringify([id,...ids.filter(item=>item!==id)]));
  localStorage.setItem('nengmao.watchedAt',JSON.stringify(times));
}

function ago(id){
  const minutes=Math.floor((clock.gameNow()-relative[id])/60000);
  if(minutes<1)return '刚刚';
  if(minutes<60)return minutes+' 分钟前';
  if(minutes<1440)return Math.floor(minutes/60)+' 小时前';
  return minutes<2880?'昨天':clock.fmtDate(new Date(times[id]));
}

export function records(rooms,occupied){
  const rows=JSON.parse(localStorage.getItem('nengmao.recent')||'[]')
    .filter(id=>Object.hasOwn(rooms,id)).map(id=>({id,at:times[id]}));
  for(const v of scene.archives){
    if(activeStage()<v.from)continue;
    const day=+clock.dayDate(v.day);
    const i=rows.findIndex(r=>r.at && r.at<day);
    rows.splice(i<0?rows.length:i,0,v);
  }
  if(occupied)rows.unshift({id:'mine',when:scene.mine.time,title:scene.mine.title});
  return rows;
}

export function refreshTimes(){
  for(const node of document.querySelectorAll('#page time[data-watched]')){
    const text=ago(node.dataset.watched);
    if(node.textContent!==text)node.textContent=text;
  }
}

export function historyCard(row,card,avatar){
  const {id,at,when,title}=row;
  const label=at ? '<time data-watched="'+id+'">'+ago(id)+'</time>' : '';
  if(!when)return card(id,label);
  const own=id==='mine';
  const thumb=own?'/platform/vacant.jpg':'/img/thumbs/'+id+'.jpg';
  return `<button class="card" data-room="${id}" ${own?'':'data-archive="'+id+'"'} title="${title}">
    <div class="picture" style="background-image:url(${thumb})">
      <span class="record-kind">${own?'直播中':'回放'}</span>
    </div>
    <b>${title}</b><div class="info">${avatar('momo')}<span>${own?'我':'寞寞自习'}</span><time>${when}</time></div>
  </button>`;
}

export async function openArchive(id){
  const entry=scene.archives.find(item=>item.id===id);
  if (!entry || activeStage()<entry.from)return;
  if (!ui.vods.isUnlocked(id)){
    const {el}=ui._;
    const account=ui.chat.self().name || store.get('st')?.name;
    const close=el('button',{class:'record-close',type:'button','aria-label':'关闭',text:'×'});
    const dialog=el('dialog',{id:'record-detail','aria-label':'观看记录'},
      el('div',{class:'record-head'},el('b',{text:'寞寞自习'}),close),
      el('div',{class:'record-locked',text:scene.private}),
      el('div',{class:'record-meta'},el('strong',{text:account||'我'}),
        el('span',{text:clock.fmtDate(clock.dayDate(entry.day),true)+' · 已看完'})));
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    close.onclick=()=>dialog.close();
    dialog.showModal();
    return;
  }
  // 先真正回房，再调用直播页的回放入口，遵守原有的开锁和回房规则。
  await desktop.enter();
  if(!story.current)await new Promise(resolve=>parent.WW.bus.once('story:sync',resolve));
  if(desktop.browsing || story.current.away || story.current.ending || story.current.kick.cause ||
     story.current.node==='back' || activeStage()<entry.from)return;
  ui.vods.open(id);
}

// 独立的会话只活到空椅段落结束。发言用当前账号，绝不写回自习室。
export function ownRoom(){
  const {title}=scene.mine;
  const me=ui.chat.self();
  return {name:title,title:me.name||'我',people:1,uptime:0,tag:'自习',subject:'直播中',
    messages:[],pending:[scene.mine.first],counts:new Map(),draft:'',volume:.8,likes:0,followers:1};
}

export function ownAudience(room,post){
  let job,stopped=false,ready=false;
  const {viewer,answers}=scene.mine;
  function pump(){
    if(!ready || stopped || job || !room.pending.length || desktop.atDoor)return;
    job=clock.later(()=>{
      job=null;
      if(stopped || desktop.atDoor)return;
      post(viewer,room.pending.shift(),{avatar:'her'});
      pump();
    },room.messages.length?1350:1100);
  }
  function stop(){stopped=true;clock.cancel(job);}
  return {
    stop,atDoor:stop,
    ready(){ready=true;pump();},
    message(text){
      const kind=parent.WW.historyIntent(text);
      const count=room.counts.get(kind)||0;
      room.counts.set(kind,count+1);
      const lines=answers[kind];
      room.pending.push(lines[count%lines.length]);
      pump();
    },
  };
}
