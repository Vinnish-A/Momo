// 原生桥发到渲染器的事件，用真实页面脚本验证。这里不用真实窗口、系统通知和存档。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function page(act='III') {
  let now=0, effect;
  const tasks=new Map(), bus=new EventEmitter();
  const later=(fn,ms)=>{tasks.set(fn,ms);return fn;};
  const cancel=fn=>tasks.delete(fn);
  const document=Object.assign(new EventEmitter(),{
    title:'寞寞',hidden:false,addEventListener:EventEmitter.prototype.on,
    getElementById:id=>id==='player'?{
      getBoundingClientRect:()=>({left:100,top:80,width:960,height:540,bottom:620})
    }:null,
  });
  const unread=[],cards=[],notices=[],looks=[];
  const current={act,kick:{}},controls={paused:false};
  const WW={
    clock:{later,cancel,gameNow:()=>now},bus,story:{current},
    director:{st:{stage:3,name:'小雨'}},desktop:{muted:true},pip:{},
    action:{busy:()=>false},watching:{busy:()=>false},
    stage:{lookAtPage:(x,y,o)=>looks.push({x,y,...o})},
    meta:{sysNotify:()=>true},
    ui:{_:{},siteName:()=>'寞寞',launcher:{isOpen:()=>false},
      live:{controls:{state:()=>controls}},
      inpageNotify:card=>{cards.push(card);return {close(){card.closed=true;}};}},
  };
  const nengmao={onWindowEffect:f=>{effect=f;},setUnread:on=>unread.push(on),
    notify:data=>notices.push(data)};
  const window={WW,nengmao,innerHeight:720,setTimeout:later,clearTimeout:cancel};
  const math=Object.create(Math);
  math.random=()=>.1;
  const context=vm.createContext({window,document,Math:math});
  for (const file of ['Monet/scripts/momo/close_chat.js','site/js/desktop-visit.js','site/platform/window-effects.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../../..',file),'utf8'),context,{filename:file});
  }
  return {WW,current,document,controls,effect,looks,unread,notices,cards,tasks,math,
    async tick(ms){
      now+=ms;
      for(const [fn,delay] of [...tasks]){
        if(delay>ms)continue;
        tasks.delete(fn);
        await fn();
      }
    },
    tray(on){WW.clock.minimized=on;WW.visit.tray(on,act);bus.emit('desktop:tray',on);},
  };
}

test('靠近关闭键只短暂改标题，剧情接管、暂停、最小化和结束都不会被覆盖',async()=>{
  const {effect,document,current,tick,controls,tray}=page('I');
  effect('close');
  assert.equal(document.title,'寞寞');
  current.act='II';
  effect('close');
  assert.equal(document.title,'别走');
  await tick(1100);
  assert.equal(document.title,'寞寞');
  effect('close');
  assert.equal(document.title,'寞寞');
  await tick(6000);
  effect('close');
  document.title='在吗';
  await tick(7000);
  effect('close');
  assert.equal(document.title,'在吗');
  document.title='寞寞';
  controls.paused=true;
  effect('close');
  assert.equal(document.title,'寞寞');
  controls.paused=false;
  effect('close');
  tray(true);
  assert.equal(document.title,'寞寞');
  tray(false);
  current.ending='A';
  await tick(7000);
  effect('close');
  assert.equal(document.title,'寞寞');
});

test('只在第三幕正常直播时看向拖窗方向，不打断已有演出',()=>{
  const {WW,effect,looks,current}=page('II');
  effect('move',-3,0);
  current.act='III';
  effect('move',-12,0);
  effect('move',12,6);
  assert.equal(looks.length,2);
  assert.ok(looks[0].x<looks[1].x && looks[0].y<looks[1].y && looks[0].hold>0);
  WW.director.herAway=true;
  effect('move',0,-10);
  WW.director.herAway=false;
  WW.action.busy=()=>true;
  effect('move',0,-10);
  WW.action.busy=()=>false;
  WW.desktop.browsing=true;
  effect('move',0,-10);
  WW.desktop.browsing=false;
  current.act='IV';
  effect('move',0,-10);
  assert.equal(looks.length,2);
});

test('恢复后等主窗口可见和后端恢复，私信只展示一次，沿用同条叫名',async()=>{
  const {WW,document,current,tick,tray,unread,notices,cards}=page();
  document.hidden=true;
  current.minimized=true;
  tray(true);
  await tick(5200);
  assert.equal(notices.length,1);
  assert.equal(notices[0].silent,true);
  assert.deepEqual(unread,[true]);
  tray(false);
  document.hidden=false;
  document.emit('visibilitychange');
  assert.equal(cards.length,0);
  current.minimized=false;
  WW.bus.emit('story:sync',current);
  WW.bus.emit('story:sync',current);
  assert.deepEqual(unread,[true,false]);
  assert.equal(cards.length,1);
  assert.equal(cards[0].kind,'dm');
  assert.equal(cards[0].text,notices[0].body);
  WW.visit.reset();
  assert.ok(cards[0].closed);
});

test('关铃铛、暂停、退出或切槽后不补送未读，也不会每次都出现',async()=>{
  for(const event of ['bell','pause','quit','reset','ordinary','disabled','paused']){
    const {WW,tick,tray,unread,cards,math,controls,notices,tasks}=page();
    if(event==='ordinary')math.random=()=>.95;
    if(event==='disabled')WW.meta.sysNotify=()=>false;
    if(event==='paused')controls.paused=true;
    tray(true);
    await tick(5200);
    if(event==='bell')WW.bus.emit('ui:bell',{on:false});
    if(event==='pause')WW.bus.emit('player:pause',{paused:true});
    if(event==='quit')WW.visit.quiet();
    if(event==='reset')WW.visit.reset();
    tray(false);
    assert.equal(tasks.size,0);
    assert.equal(cards.length,0);
    if(['disabled','paused'].includes(event))assert.equal(notices.length,0);
    assert.deepEqual(unread,['disabled','paused','ordinary'].includes(event)?[]:[true,false]);
  }
});
