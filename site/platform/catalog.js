// 平台管理普通直播。寞寞只有根页面的实机，目录预览不会进房或重连。
import {rooms, nextLine} from './rooms.js';
import {begin, end, bow, gaze, haunted, paintDirectory} from './stare.js';
import {remember,refreshTimes,openArchive,ownRoom,ownAudience} from './history.js';
import {listing} from './directory.js';
import {feed, screen, streamWeather} from './feed.js';
import {Mixer} from './sound.js';
import {audience, offAir} from './eviction.js';

const $ = selector => document.querySelector(selector);
const page = $('#page'), ids = Object.keys(rooms);
const ordinary = ids.filter(id => id !== 'momo');
let mine;
const channel=id=>id==='mine'?mine:rooms[id];
const levels = JSON.parse(localStorage.getItem('nengmao.volume') || '{}');
const mixer = new Mixer(), renderer = screen(), video = renderer.domElement;
// 每间的开播点各不相同，计时基准和存档都来自寞寞的同一场直播。
const time=parent.WW.clock;
const started=time.gameNow()-(time.wallNow-time.platformStart);
const clock=()=>Math.max(0,(time.gameNow()-started)/1000);
const weather = () => parent.WW.sky.placed ? parent.WW.stage.weather : streamWeather(parent.WW.sky.dark);
const {cover}=parent.WW.desktopPlatform;
const liveCovers=ids.filter(id=>!rooms[id].clip).concat('watching');
let lastDark;
function paintSky(){
  const sky=weather();
  mixer.weather(sky);
  const dark=Math.round(sky.dark*100)/100;
  if(dark===lastDark)return;
  lastDark=dark;
  const mix=dark<=.5 ? dark*2 : dark*2-1;
  for(const id of liveCovers){
    const asset=suffix=>'url("/platform/'+id+suffix+'.jpg")';
    const a=asset(dark<=.5?'':'-twilight'),b=asset(dark<=.5?'-twilight':'-night');
    const image=mix===0?a:mix===1?b:'-webkit-cross-fade('+a+','+b+','+mix+')';
    for(const doc of [parent.document,document])doc.documentElement.style.setProperty('--nm-cover-'+id,image);
  }
}
paintSky();
setInterval(paintSky,150);
const feeds = new Map();
let current = null, active, viewers, featured = 'momo', frame, previous = 0;

const svg = paths => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const volume = muted => svg('<path d="M3 9h4l5-4v14l-5-4H3z"/>' + (muted ? '<path d="m16 10 5 5m0-5-5 5"/>' : '<path d="M16 9q3 3 0 6m3-9q6 6 0 12"/>'));
let clip, tuning=0;
function stopVideo() {
  tuning++;
  if(clip){
    clip.pause();
    clip.remove();
    clip=null;
  }
  viewers?.stop();
  viewers=null;
  cancelAnimationFrame(frame);
  active?.restoreGaze?.();
  video.remove();
  active = null;
}

function draw() {
  const t = clock(), dt = t - previous;
  if (counter && elapsed !== Math.floor(t)) {
    elapsed = Math.floor(t);
    counter.textContent = parent.WW.clock.fmtDur(channel(current).uptime + elapsed);
  }
  if (active && dt >= 1 / 40 && !paused) {
    previous = t;
    mixer.update(t);
    const voice = !current ? mixer.preview(t,featured) : mixer.level();
    const look=haunted()?gaze(current):null;
    if(current==='mine' && mine.answeredAt && look){
      look.near=Math.max(look.near,Math.min(1,(time.gameNow()-mine.answeredAt)/2350));
    }
    active.draw(t, Math.min(.08, dt), voice, look,weather());
    if (!haunted() && current==='asmr') mixer.listen(active.channel.audio());
    if (!haunted() && current==='sing' && !viewers.busy) parent.WW.visit.singing(voice,t);
  }
  frame = requestAnimationFrame(draw);
}

async function watch(id, host) {
  const turn=++tuning;
  if(!haunted() && rooms[id].clip){
    const reel=clip=document.createElement('video');
    reel.muted=reel.loop=true;
    reel.poster=id+'.jpg';
    reel.onloadedmetadata=()=>{
      reel.currentTime=(clock()+rooms[id].uptime)%reel.duration;
      if(!time.minimized && !paused && clip===reel)reel.play().catch(e=>{if(clip===reel&&!paused)throw e;});
    };
    reel.src=id+'.webm';
    host.prepend(reel);
    draw();
    return;
  }
  const model=haunted()?'momo':id;
  if (!feeds.has(model)) {
    feeds.set(model, feed(model, renderer, () => {
      if (current!==model || haunted()) return;
      mixer.chop();
      if (model==='kitchen') parent.WW.visit.action('chop');
    }));
  }
  const stream = await feeds.get(model);
  if(turn!==tuning)return;
  if(haunted())await stream.prepareGaze();
  // 首次加载模型时可能已经切台或回到寞寞。旧播放器不能把画布抢回来。
  if (!host.isConnected || turn!==tuning) return;
  active = stream;
  stream.channel.resume?.();
  if (stream.channel.shots && !haunted() && !rooms[id].clip) {
    if (current) {
      const room = rooms[id], panel = $('#shots');
      function change(index) {
        room.shot = index;
        stream.channel.setShot(index);
        [...panel.children].forEach((b, i) => {
          b.setAttribute('aria-pressed', String(i === index));
          b.classList.toggle('is-on', i === index);
        });
      }
      stream.channel.shots.forEach((label, index) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = () => {
          if (id==='game' && index!==room.shot) parent.WW.visit.action('camera');
          change(index);
        };
        panel.append(b);
      });
      change(room.shot || 0);
    } else stream.channel.setShot(0);
  }
  if(!haunted() && rooms[id].clip)stream.channel.setShot?.(0);
  stream.draw(clock(),.035,0,haunted()?gaze(id):null,weather());
  host.prepend(video);
  viewers?.ready();
  draw();
}

const query=$('#query');
let section='home', category='全部';

function directory(history = false) {
  openDirectory(history ? 'history':'home');
}

function openDirectory(tab, tag = '全部', hero = 'momo') {
  section=tab;
  category=tag;
  featured=hero;
  if (tab!=='search') query.value='';
  refreshDirectory();
  window.scrollTo(0,0);
}

function refreshDirectory() {
  setPage(false);
  stopVideo();
  for (const button of document.querySelectorAll('#directory-bar nav button')) {
    button.classList.toggle('selected', button.id===section);
  }
  if (offAir(featured)) featured='momo';
  const haunt=haunted();
  const rankScroll=$('.ladder')?.scrollTop;
  page.innerHTML=listing({
    section,filter:category,query:query.value,featured,offAir,haunt,cover,
    day:parent.WW.clock.dayNumber(), rejected:parent.WW.store.get('nmRejected') && !parent.WW.pip.on,
    following:id=>id==='momo' ? ui.info.state().following : followed[id],
  });
  if (rankScroll && $('.ladder')) $('.ladder').scrollTop=rankScroll;
  paintDirectory();
  // 只在入局前播自习室的独立预览。入局后的推荐封面不能代替回房。
  if (!haunt && $('.featured') && (featured!=='momo' || !parent.WW.story.current))
    watch(featured, $('.featured .picture'));
}

// 顶栏、两栏结构、播放器、主播信息和聊天框来自正式房。只把本房有的功能接上去。
const {ui, desktopPlatform, desktop} = parent.WW;
const {el, icon, t, fmtCount, renderMsg, avatarUrl} = ui._;
const layout = ui.liveLayout;
const mount = $('#app');
document.body.append(parent.document.getElementById('ui-extra-icons').cloneNode(true));
const portrait = name => ['star','cat','umbrella','lamp','cocoa','default'][name.codePointAt(0)%6];
const likes = JSON.parse(localStorage.getItem('nengmao.likes') || '{}');
const followed = JSON.parse(localStorage.getItem('nengmao.follow') || '{}');
let elapsed, counter, paused=false;
function setPage(live) {
  $('#record-detail')?.close();
  $('#listing-style').media = live ? 'not all' : 'all';
  for (const sheet of document.querySelectorAll('.player-style')) sheet.media = live ? 'all' : 'not all';
  document.body.className = live ? 'route-live ordinary' : '';
  page.hidden = $('#directory-bar').hidden = live;
  mount.hidden = !live;
  mount.replaceChildren();
  counter = null;
  paused = false;
}
function channelMark(id, styleClass) {
  if(id==='mine')return el('span',{class:styleClass+' channel-mine'});
  return el('span',{class:styleClass+' channel-'+id,style:{backgroundImage:'url('+id+'.jpg)'}});
}
function topbar(id) {
  const bar = parent.document.querySelector('#topbar').cloneNode(true);
  for (const use of bar.querySelectorAll('use[href^="./"]')) {
    use.setAttribute('href',ui._.asset(use.getAttribute('href')));
  }
  const nav = bar.querySelector('.nav');
  const brand = bar.querySelector('.brand');
  brand.classList.remove('nm-locked');
  brand.querySelector('.brand-mark').replaceWith(channelMark(id,'brand-mark'));
  brand.querySelector('#site-name').textContent=channel(id).name;
  brand.setAttribute('aria-label',channel(id).name);
  brand.onclick = e => {e.preventDefault(); navigate(null);};
  const live = nav.querySelector('[data-nav=live]');
  live.className='is-on';
  live.onclick = e=>{e.preventDefault();window.scrollTo(0,0);};
  const history = el('a',{href:'#',text:$('#history').textContent});
  history.onclick = e => {e.preventDefault(); navigate(null,true);};
  const members=nav.querySelector('[data-nav=members]'), about=nav.querySelector('[data-nav=about]');
  const jumpTo = selector => e=>{
    e.preventDefault();
    $(selector).scrollIntoView({block:'center',behavior:'smooth'});
  };
  members.onclick=jumpTo('#sec-members');
  about.onclick=jumpTo('#profile-card');
  nav.replaceChildren(live,history,members,about);
  const actions = bar.querySelector('.topbar-actions');
  const save = actions.querySelector('#topbar-launcher-btn');
  save.onclick = () => desktop.settings();
  const master = actions.querySelector('#nm-master');
  master.onclick = () => desktop.mute(!!mixer.master.gain.value);
  const close = actions.querySelector('#nm-close');
  close.hidden = false;
  close.onclick = () => navigate(null);
  const bell=actions.querySelector('#bell');
  bell.onclick=()=>{
    ui.bell.el.click();
    bell.classList.toggle('is-on',ui.bell.isOn());
    bell.setAttribute('aria-pressed',String(ui.bell.isOn()));
    bell.querySelector('use').setAttribute('href',ui.bell.el.querySelector('use').getAttribute('href'));
  };
  actions.replaceChildren(save,bell,master,close);
  return bar;
}

function line(name,text,{self=false,badge,host,avatar}={}) {
  const chat = $('.chat-list'), bottom = chat.scrollHeight-chat.scrollTop-chat.clientHeight<22;
  const msg = {user:name,text,self,badge,avatar:avatar || portrait(name)};
  if (host) msg.kind='her';
  const row=renderMsg(msg,{ordinary:true,selfName:'',atNames:[],mark:false});
  if (host) row.querySelector('.m-av').replaceChildren(channelMark(host,'channel-avatar'));
  chat.append(row);
  if (chat.children.length>100) chat.firstChild.remove();
  if (bottom || self) chat.scrollTop=chat.scrollHeight;
}

function add(room,name,text,details) {
  room.messages.push([name,text,details]);
  if (room.messages.length>100) room.messages.shift();
  if (channel(current)===room) line(name,text,details);
}

function publicChat(room,like) {
  const {head,tabBar,tabPublicBtn,bodyWrap,list}=layout.publicChat();
  const viewerCount=el('span',{class:'vw-btn',html:icon('user')+room.people+'人'});
  tabBar.append(tabPublicBtn);
  head.append(tabBar,viewerCount);
  bodyWrap.append(list);
  tabPublicBtn.onclick=()=>{list.scrollTop=list.scrollHeight;};
  const field=el('textarea',{id:'message',rows:1,placeholder:t('inputPh'),'aria-label':t('inputPh')});
  const {cc,sendBtn,ciBox,emoBtn,messageLimit}=layout.composer(field);
  const heart=el('button',{type:'button',class:'icon-btn',title:t('likeAria'),html:icon('heart'),onclick:like});
  const tools=el('div',{class:'ci-tools'},emoBtn,heart,el('span',{class:'like-n tnum'}),desktopPlatform.moliButton());
  if(room===mine)tools.replaceChildren(emoBtn);
  const popup=el('div',{class:'chat-pop',hidden:true});
  const grid=el('div',{class:'emo-grid'});
  for(const e of t('emotes')){
    const b=el('button',{type:'button',title:e.name},el('img',{src:ui._.asset('img/emotes/'+e.key+'.png'),alt:''}),el('span',{text:e.name}));
    b.onclick=()=>{
      field.setRangeText('['+e.name+']',field.selectionStart,field.selectionEnd,'end');
      field.oninput();
      popup.hidden=true;
      field.focus();
    };
    grid.append(b);
  }
  popup.append(grid);
  emoBtn.onclick=()=>{popup.hidden=!popup.hidden;};
  const area=el('div',{class:'chat-input',style:{position:'relative'}},tools,ciBox,popup);
  const panel=$('#chat');
  panel.dataset.tab='public';
  const pinned=el('div',{class:'chat-pin',html:icon('pin')},el('span',{text:room.topic}));
  panel.append(head,bodyWrap,area);
  if (room.topic) head.after(pinned);
  field.value=room.draft;
  let composing=false;
  field.oncompositionstart=()=>{composing=true;};
  field.oncompositionend=()=>{composing=false;};
  field.addEventListener('input',e=>{if(!e.isComposing)parent.WW.visit.action('typing');});
  field.oninput=()=>{
    room.draft=field.value;
    sendBtn.disabled=!room.draft.trim() || room.draft.length>messageLimit;
    cc.textContent=room.draft.length+'/'+messageLimit;
    ciBox.classList.toggle('has-text',!!room.draft);
  };
  field.oninput();
  function send(){
    if (sendBtn.disabled || composing) return;
    const badge=room===mine?'':desktopPlatform.revealMoli();
    const me=ui.chat.self();
    add(room,me.name || '我',field.value.trim(),{self:true,badge,avatar:me.name?me.avatar:'me',host:room===mine?'mine':null});
    if(room===mine){
      room.answeredAt??=time.gameNow();
      viewers.message(field.value);
    }else viewers.message(badge);
    if(room!==mine)parent.WW.visit.action('sent');
    field.value='';
    field.oninput();
    field.focus();
  }
  sendBtn.onclick=send;
  field.onkeydown=e=>{
    if(composing || e.isComposing || e.keyCode===229){e.stopPropagation();return;}
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}
  };
  field.onfocus=()=>{popup.hidden=true;};
  for (const message of room.messages) line(...message);
  list.scrollTop=list.scrollHeight;
  if(room.draft)field.focus();
}

function info(id,r) {
  const photo=channelMark(id,'channel-avatar');
  const {titleEl,tagsEl,likeBtn,followersEl,followBtn}=layout.hostBar($('#info-bar'),photo);
  const share=el('button',{type:'button',class:'act act-share',title:'分享直播间',html:icon('share')+'<span>分享</span>'});
  share.onclick=async()=>{
    await navigator.clipboard.writeText('寞寞 · '+r.name+' · '+r.title);
    share.innerHTML=icon('check')+'<span>已复制</span>';
    setTimeout(()=>{share.innerHTML=icon('share')+'<span>分享</span>';},1600);
  };
  likeBtn.after(share);
  titleEl.textContent=r.title;
  tagsEl.append(el('span',{class:'host',text:r.name}),el('span',{class:'tag',text:r.tag}),el('span',{class:'tag',text:r.subject}));
  const show=()=>{
    const n=fmtCount(r.likes+(likes[id]||0));
    likeBtn.innerHTML=icon('heart')+'<b class="tnum">'+n+'</b>';
    if(r!==mine)$('.like-n').textContent=n;
    followBtn.classList.toggle('is-on',!!followed[id]);
    followBtn.setAttribute('aria-pressed',String(!!followed[id]));
    followersEl.textContent=t('followers',{n:fmtCount(r.followers+(followed[id]?1:0))});
  };
  likeBtn.onclick=()=>{
    likes[id]=(likes[id]||0)+1;
    localStorage.setItem('nengmao.likes',JSON.stringify(likes));
    show();
  };
  followBtn.onclick=()=>{
    followed[id]=!followed[id];
    localStorage.setItem('nengmao.follow',JSON.stringify(followed));
    show();
  };
  if(r===mine){share.remove();followBtn.remove();likeBtn.remove();}
  publicChat(r,likeBtn.onclick);
  show();
}

function below(id,r) {
  const row=el('div',{class:'recs-row'});
  for(const key of ids){
    if(key===id || offAir(key))continue;
    const room=rooms[key];
    const card=layout.recCard({
      title:room.title,by:room.name,subtitle:room.tag,thumb:'/platform/'+key+'.jpg'
    },row.children.length,()=>navigate(key));
    card.dataset.recommend=key;
    if(!room.clip)card.querySelector('img').style.content=cover(key);
    row.append(card);
  }
  const title=el('h2',{class:'sec-title',id:'h-recs',text:t('recsTitle')});
  $('.below-main').replaceChildren(el('section',{class:'recs'},el('div',{class:'sec-head'},title),row));
  const list=$('#member-list');
  const me=ui.chat.self();
  if (me.name && r!==mine) {
    const tag=el('span',{class:'channel-self-badge',html:ui._.badgeHtml(desktopPlatform.moli())});
    list.append(el('li',{class:'mrow'},el('img',{src:avatarUrl(me.avatar,me.name),alt:''}),
      el('div',{class:'mi'},el('div',{class:'mn'},tag,me.name)),el('span',{class:'ms is-watching',text:'在线'})));
  }
  // 展示这个频道自己的常客，不向主线账号查询或写入关系。
  const regulars=new Set(r===mine?[parent.WW.historyScene.mine.viewer]:r.chat.map(s=>s.split('|')[0]));
  for(const name of [...regulars].slice(0,5)){
    const item=el('li',{class:'mrow'},el('img',{src:avatarUrl(r===mine?'her':portrait(name),name),alt:''}),
      el('div',{class:'mi'},el('div',{class:'mn',text:name})),el('span',{class:'ms is-watching',text:'在线'}));
    list.append(item);
  }
  $('#profile-card').append(el('div',{class:'pf-top'},
    channelMark(id,'channel-avatar'),
    el('div',{},el('b',{text:r.name}),el('p',{text:r.topic || r.title}))));
}

function player(id) {
  const r=channel(id);
  setPage(true);
  page.replaceChildren();
  mount.append(topbar(id),layout.page());
  const stream=$('#player'), host=$('#stage-host');
  if (haunted()){
    host.style.background='url(gaze-momo.jpg) 44.444% 0% / 1000% 900%';
  }else host.style.background='center / cover '+cover(id);
  const {badge,badgeText,right,up,count}=layout.overlay();
  badge.hidden=count.hidden=false;
  badgeText.textContent=r.name;
  count.innerHTML=icon('user')+'<b>'+r.people+'</b>';
  counter=up;
  elapsed=-1;
  const {ctl,cb}=layout.controls();
  const quiet=cb('volume',t('ctl.mute'));
  quiet.id='quiet';
  const range=el('input',{type:'range',min:'0',max:'100','aria-label':t('ctl.volume')});
  const expand=cb('fullscreen',t('ctl.fullscreen'),()=>document.fullscreenElement?document.exitFullscreen():stream.requestFullscreen());
  expand.id='expand';
  const shots=el('div',{class:'cam-seg',id:'shots',role:'group','aria-label':t('camAria')});
  const play=cb('pause',t('ctl.pause'),()=>{
    paused=!paused;
    play.innerHTML=icon(paused?'play':'pause');
    play.title=paused?t('ctl.play'):t('ctl.pause');
    play.setAttribute('aria-label',play.title);
    stream.classList.toggle('is-paused',paused);
    mixer.player.gain.value=paused?0:r.volume;
    if(clip && clip.readyState){
      if(paused)clip.pause();
      else {clip.currentTime=(clock()+r.uptime)%clip.duration;clip.play();}
    }
    if(!paused && !haunted())active?.channel.resume?.();
  });
  ctl.append(play,el('div',{class:'vol'},quiet,range),el('span',{class:'sp'}),shots,expand);
  stream.append(badge,right,el('div',{class:'ov-ui'},ctl));
  stream.classList.add('ctl-show');
  setTimeout(()=>stream.classList.remove('ctl-show'),2300);
  const setLevel=value=>{
    if (value>0) r.lastVolume=value;
    levels[id]=r.volume=value;
    mixer.player.gain.value=paused?0:value;
    range.value=Math.round(value*100);
    quiet.innerHTML=icon(value?'volume':'volume-x');
    quiet.setAttribute('aria-pressed',String(!value));
  };
  setLevel(levels[id]??r.volume);
  const save=()=>localStorage.setItem('nengmao.volume',JSON.stringify(levels));
  range.oninput=()=>setLevel(range.value/100);
  range.onchange=save;
  quiet.onclick=()=>{setLevel(r.volume?0:r.lastVolume||.8);save();if(!r.volume)parent.WW.visit.action('mute');};
  info(id,r);
  $('#info-bar').after(desktopPlatform.makeRail(rooms,id,navigate));
  below(id,r);
  viewers=r===mine?ownAudience(r,(...args)=>add(r,...args)):audience(id,{
    stage:()=>active?.channel, mixer,
    post:({by,text})=>add(r,by,text,by===r.name?{host:id}:undefined),
    black:on=>stream.classList.toggle('nm-lost',on),
    home:message=>{
      if (document.fullscreenElement) document.exitFullscreen();
      featured='momo';
      navigate(null);
      if (!message) return;
      const notice=el('div',{class:'nm-expelled',role:'status',text:message});
      page.prepend(notice);
      setTimeout(()=>notice.remove(),3600);
    },
  });
  paintDirectory();
  watch(id,host);
}

function navigate(id, history = false) {
  if (id && offAir(id)) return;
  if(id==='mine'){
    if(!haunted())return;
    mine??=ownRoom();
  }else if(id && id!=='momo')remember(id);
  if (id === 'momo') return parent.WW.desktop.enter();
  stopVideo();
  if (id!==current) parent.WW.visit.action('switch');
  current = id;
  document.body.dataset.room = id || '';
  paintSky();
  mixer.tune(id, clock, haunted());
  if (id) player(id);
  else directory(history);
  window.scrollTo(0, 0);
}

// 公屏按各自的开播时间走，普通房发言不经过主线的公屏、提问箱和私聊。
for (const id of ordinary) {
  const r = rooms[id];
  for (const msg of r.chat.slice(0, 7)) add(r, ...msg.split('|'));
  r.next = clock()+r.delay;
}
setInterval(() => {
  const t = clock();
  for (const id of ordinary) {
    const r = rooms[id];
    if (!r.chat.length || t < r.next || offAir(id) || (id===current && viewers?.busy)) continue;
    add(r, ...nextLine(r));
    r.next = t + r.delay * (r.queue.length ? .45 + Math.random() * .46 : 1.1 + Math.random() * 1.4);
  }
}, 400);

$('#mute').onclick = () => parent.WW.desktop.mute(!!mixer.master.gain.value);
$('.me').onclick = () => parent.WW.desktop.settings();
$('#home').onclick = $('#brand').onclick = () => navigate(null);
$('#history').onclick = () => navigate(null, true);
$('#following').onclick = () => openDirectory('following');
const search = () => openDirectory(query.value.trim()?'search':'home');
$('#lookup').onsubmit = e => { e.preventDefault(); search(); };
query.oninput = e => { if (!e.isComposing) search(); };
page.onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  const {room, feature, filter, rank, archive} = button.dataset;
  if(archive)return openArchive(archive);
  if (room) navigate(room);
  if (rank) navigate(haunted()?'momo':rank);
  if (feature) openDirectory('home','全部',feature);
  if (filter) openDirectory('home',filter);
};
document.addEventListener('click', () => mixer.ctx.resume(), {once:true, capture:true});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !current || e.isComposing || e.keyCode === 229 || e.repeat) return;
  if ($('.chat-pop:not([hidden])')) { $('.chat-pop').hidden=true; return; }
  if (document.fullscreenElement) document.exitFullscreen();
  else navigate(null);
});

// 挂着小窗跨幕，不能沿用进入这间时的旧条件。
let trigger, returning;
function refreshBroadcast(){
  if(!haunted()){
    mine=null;
    if(current==='mine')return navigate(null,true);
  }
  if(!parent.WW.desktop.browsing)return;
  if(!current){refreshDirectory();return;}
  // 只换镜头和声轨，不重建房内公屏、草稿、音量和焦点。
  const host=$('#stage-host');
  const roster=viewers;
  stopVideo();
  viewers=roster;
  $('#shots').replaceChildren();
  host.style.background=haunted()?'url(gaze-momo.jpg) 44.444% 0% / 1000% 900%':'center / cover '+cover(current);
  mixer.tune(current,clock,haunted());
  paintDirectory();
  watch(current,host);
}
function syncRoom(state){
  const next=state?.room.moli?.trigger;
  if(next===trigger)return;
  trigger=next;
  viewers?.stop();
  if(next==='stare'){
    begin();
    refreshBroadcast();
  }else if(haunted()){
    if(next==='restore'){
      returning=bow().then(()=>{
        if(trigger!=='restore')return;
        end();
        refreshBroadcast();
      });
    }else{
      end();
      refreshBroadcast();
    }
  }else if(viewers && active)viewers.ready();
  else if(!current && section==='history' && parent.WW.desktop.browsing)refreshDirectory();
}
parent.WW.bus.on('story:sync',syncRoom);
syncRoom(parent.WW.story.current);
parent.WW.bus.on('desktop:tray',on=>{
  if (on) {
    clip?.pause();
    mixer.ctx.suspend();
  } else {
    mixer.ctx.resume();
    if (!paused && clip?.readyState) clip.play();
  }
});
setInterval(()=>{if(section==='history' && !current && !time.minimized)refreshTimes();},15000);
window.catalog = {
  recordStudy:()=>remember('momo'),
  returning:()=>returning,
  paintDirectory,
  room: () => current,
  atDoor: () => viewers?.atDoor(),
  show: navigate,
  hide() {
    if (document.fullscreenElement) document.exitFullscreen();
    stopVideo();
    mixer.tune(null, clock);
    setPage(false);
    page.replaceChildren();
    current = null;
    document.body.dataset.room = '';
  },
  duck(on) {
    mixer.duck.gain.setTargetAtTime(on ? .24 : 1,mixer.ctx.currentTime,on ? .065 : .35);
  },
  door(on) {
    if (on) {
      mixer.ctx.resume();
      mixer.leave();
    } else mixer.back();
  },
  setMuted(on) {
    mixer.master.gain.value = on ? 0 : 1;
    const master = $('#nm-master');
    if (master) {
      master.innerHTML = volume(on);
      master.setAttribute('aria-pressed',String(on));
    }
    $('#mute').innerHTML = volume(on);
    $('#mute').setAttribute('aria-pressed', String(on));
  },
  setCount(n) {
    rooms.momo.people = n;
    for (const el of document.querySelectorAll('[data-count="momo"]')) el.textContent = n.toLocaleString('en-US');
  },
};
