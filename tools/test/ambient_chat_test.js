// Run with node tools/test/ambient_chat_test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const chatter = require('../../site/data/chat/chatter.json');

function room() {
  let time = 1000000, id = 0;
  const timers = new Map(), rows = [], actions = [];
  const WW = {
    bus: {on() {}, emit() {}},
    ui: {chat: {typing() {}, push({user,text}) {return rows.push([user,text]);}}},
    stage: {gaze(){}, typing(){}},
    action: {busy:()=>false, async perform(id){actions.push(id);return {done:true};}},
    director: {st: {}, pomo: {mode:'focus', endsAt: time+300000}},
    story: {current: {act:'I', node:'heart_plea'}},
  };
  const window = {
    WW, document: {documentElement:{dataset:{}},addEventListener() {}}, performance: {now:()=>time},
    Date: class extends Date {static now() {return time;}},
    setTimeout(fn,delay) { timers.set(++id,{fn, at:time+delay}); return id; },
    clearTimeout(key) { timers.delete(key); },
  };
  window.window = window;
  vm.runInNewContext(fs.readFileSync(require.resolve('../../site/js/chat.js'),'utf8'),window);
  WW.chat.data.chatter = chatter;
  async function tick(ms) {
    const end = time+ms;
    while (timers.size) {
      const [key,timer] = [...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if (timer.at>end) break;
      timers.delete(key);
      time=timer.at;
      timer.fn();
      await new Promise(resolve=>setImmediate(resolve));
    }
    time=end;
  }
  return {WW,tick,rows,actions};
}

async function run(){
{
  const {WW,tick,rows} = room();
  const stop = WW.chat.spectate();
  // 两轮都按最长间隔留足时间，避免随机抽到慢节奏时只播完半组。
  const roundMs = chatter.spectator.reduce((ms, group) => ms + 34000 + (group.length - 1) * 8500, 0);
  await tick(8000 + 2 * roundMs);
  const count = rows.length;
  stop();
  await tick(90000);
  assert.equal(rows.length,count);
  assert.deepEqual([...WW.chat.recent],[]);
  let last;
  for (let round=0;round<2;round++) {
    const bag = new Set(chatter.spectator);
    while (bag.size) {
      const group = [...bag].find(g=>g[0][1]===rows[0][1]);
      assert.ok(group && group!==last);
      assert.deepEqual(rows.splice(0,group.length),group);
      bag.delete(group);
      last=group;
    }
  }
}
{
  const {WW,tick,rows,actions} = room();
  WW.chat.startChatter();
  await tick(300000);
  assert.deepEqual(rows,chatter.firstStudy.flat().map(([who,text])=>[who,text]));
  assert.deepEqual(actions,['tilt_head','shake_head']);
  assert.deepEqual(Array.from(WW.chat.recent.filter(r=>r.invite),r=>r.text),chatter.firstStudy.map(g=>g.at(-1)[1]));
}
{
  const {WW,tick,rows} = room();
  WW.chat.startChatter();
  while (!rows.length) await tick(1000);
  WW.director.pomo.mode='break';
  for (const node of ['heart_plea','request','paid_action','pen_wait','rooster','visitor']) {
    WW.story.current={node,act:node==='visitor'?'II':'I'};
    await tick(50000);
  }
  assert.deepEqual(rows,[chatter.firstStudy[0][0]]);
}
for(const [act,node,key,mode] of [['II','archive','archive','focus'],['II','visitor','firstBreak','break'],['III','rest','rest','break'],['IV','negotiate','negotiate','focus']]){
  const {WW,tick,rows}=room();
  WW.story.current={act,node,ticket:node};
  WW.director.breakLeft=node==='visitor';
  WW.director.pomo.mode=mode;
  WW.chat.startChatter();
  await tick(39000);
  assert.deepEqual(rows,chatter[key][0].map(([who,text])=>[who,text]));
}
for(const node of ['delivery','rooster','visitor','pardon','knock','hiding','early_bell','gone','empty','back','clear','focus']){
  const {WW,tick,rows}=room();
  WW.story.current={node,ticket:node};
  WW.chat.startChatter();
  await tick(75000);
  assert.deepEqual(rows,[],node);
}
{
  const {WW,tick,rows}=room();
  WW.story.current={act:'IV', node:'negotiate', scene:{residents:{'芝士焗饭':'dead','小满':'closed'}},exited:['夜航']};
  WW.chat.startChatter();
  await tick(200000);
  assert.deepEqual(rows,[]);
}
{
  const {WW,tick,rows}=room();
  WW.story.current={act:'II',node:'archive',ticket:'A'};
  WW.chat.startChatter();
  while(!rows.length) await tick(500);
  WW.chat.show('青枣','我回来了',{self:true});
  await tick(15000);
  assert.deepEqual(rows.map(r=>r[0]),['芝士焗饭','青枣']);
}
{
  const {WW,tick,rows}=room();
  WW.chat.startChatter();
  WW.story.current.player_paused=true;
  await tick(60000);
  assert.deepEqual(rows,[]);
  WW.story.current.player_paused=false;
  while (!rows.length) await tick(500);
  WW.story.current.ticket='another';
  await tick(15000);
  assert.deepEqual(rows,[chatter.firstStudy[0][0]]);
}
{
  const {WW}=room();
  const pats=[];
  WW.ui.chat.system=(text,opt)=>pats.push([text,opt.kind]);
  WW.audio={pat(){pats.push('sound')}};
  const pat={name:'小满',pat:'芝士焗饭'};
  await WW.chat.socialLine(pat,()=>true);
  WW.chat.silent.add('芝士焗饭');
  await WW.chat.socialLine(pat,()=>true);
  assert.deepEqual(pats,[['小满 拍了拍 芝士焗饭','pat'],'sound']);
}
console.log('PASS 起名前轮播、自习时接话和动作、两次休息、协商、插话和静场');
}
run().catch(e=>{console.error(e);process.exitCode=1});
