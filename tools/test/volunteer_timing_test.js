// node tools/test/volunteer_timing_test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function run() {
  let time = 1000000, calls = 0;
  const timers = [], shown = [];
  const WW = {
    momo:{activity:()=>"rest"},
    bus:{emit(){}, on(){}},
    story: {current: {node:'heart_plea', ticket: '1'}},
    director: {pomo:{mode:'focus',endsAt:time+300000},st: {name:'青枣', runId:'test', said:{zaima:true}}, kicks:()=>0},
    api: {session:async()=>''},
    ui:{chat:{push:m=>shown.push(m.text)}},
  };
  const window = {
    WW, document:{readyState:'loading', addEventListener(){}}, location:{search:''},
    performance:{now:()=>time}, Date:class extends Date {static now(){return time;}},
    AbortController, setTimeout:(fn,ms)=>timers.push({fn,ms}), clearTimeout(){},
    fetch: async () => {
      calls++;
      return {ok:true, json:async()=>({ok:true, lines:[{name:'小满', text:'我也想看'}]})};
    },
  };
  window.window = window;
  for (const name of ['chat','ending_c']) {
    vm.runInNewContext(fs.readFileSync(require.resolve('../../site/js/'+name+'.js'),'utf8'),window);
  }
  WW.chat.show('芝士焗饭','点一个吧',{invite:true});
  assert.equal(WW.endc.card().lines.at(-1).new,true);
  await WW.endc.tick();
  const reply = timers.pop();
  assert.ok(reply.ms>=4800);
  WW.chat.show('夜航','嗯');  // 排在芝士后面
  const queued = timers.pop();
  WW.story.current = {node:'drop_pen',ticket:'2'};
  reply.fn();
  queued.fn();
  assert.deepEqual(shown,['点一个吧']);
  for(const node of ['drop_pen','pen_wait','catch_pen','blackout']){
    WW.story.current = {node,ticket:node};
    time+=10000;
    assert.equal(WW.chat.scriptOn(),'pen');
    WW.chat.viewerSays('小满','我也想看');
    await WW.chat.herType('别急');
    await WW.endc.tick();
    assert.deepEqual(shown,['点一个吧']);
  }
  assert.equal(calls,1);
  WW.chat.show('青枣','我看到了',{self:true});
  assert.deepEqual(shown,['点一个吧','我看到了']);
  WW.story.current = {node:'rooster',ticket:'3'};
  assert.equal(WW.endc.card().lines.at(-1).new,false);
  WW.chat.show('芝士焗饭','刚才什么声音',{invite:true});
  await WW.endc.tick();
  assert.equal(calls,1);
  WW.story.current={node:'archive',ticket:'4'};
  time+=20000;
  WW.chat.lastSaid['小满']=time-12000;
  assert.equal(WW.chat.rateOk('小满'),false);
  WW.chat.show('芝士焗饭','我的报告要不要看',{invite:true,now:true});
  await WW.endc.tick();
  timers.pop().fn();
  assert.equal(shown.at(-1),'我也想看');
  await WW.endc.tick();
  assert.equal(calls,2);
  assert.equal(WW.endc.card().lines.at(-1).new,false);
  time+=20000;
  WW.chat.show('寞寞','小满，写完没',{invite:true});
  await WW.endc.tick();
  const pending=timers.pop();
  WW.chat.show('青枣','你好',{self:true});
  pending.fn();
  assert.equal(shown.at(-1),'你好');
  console.log('PASS 掉笔和鸡叫不接旧话，下一轮自习可接话，玩家打断后撤销');
}
run().catch(err=>{console.error(err);process.exitCode=1;});
