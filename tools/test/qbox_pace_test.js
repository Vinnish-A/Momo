// node tools/test/qbox_pace_test.js
const assert = require('node:assert/strict');
const vm = require('node:vm');
const src = require('node:fs').readFileSync(require.resolve('../../site/js/qbox.js'),'utf8');
const noop=()=>{};
const short = '匿名的呀，我也看不到';
async function trial(answer, latency=0, remaining=null, reload=false) {
  let now=10000, pending=false, calls=0, effects=0, unread=false;
  const st={qbox:{history:[],closed:false,quota:3},name:'小雨'};
  const events={}, timers=[];
  const WW={
    ui:{qbox:{isLocked:()=>false,pending:()=>pending,setPending:v=>pending=v,
      setLocked:noop,refreshHistory:noop,setUnread:v=>unread=v}},
    director:{st,save:noop},
    story:{current:{},update:noop},
    bus:{on:(k,f)=>events[k]=f,emit:(k,x)=>events[k]?.(x)},
    api:{v6Step:async()=>{
      calls++; now+=latency;
      return {stage:{remaining},reply:[answer],qbox_closed:false,qbox_quota:2};
    },applyOutcome:()=>effects++}
  };
  const boot=()=>vm.runInNewContext(src,{window:{WW},Date:{now:()=>now},Math:{...Math, max:Math.max,min:Math.min,random:()=>.5},
    setTimeout:(fn,ms)=>timers.push({fn,ms})});
  boot();
  const text='刚才那条是谁问的';
  const asking=events['qbox:submit']({text});
  await new Promise(setImmediate);
  if (timers.length) {
    assert.equal(WW.qbox.history().length,0);
    assert.ok(pending && !unread);
    await events['qbox:submit']({text});
    if(reload){
      st.qbox=structuredClone(st.qbox);
      timers.length=0;
      now+=1000;
      boot();
      events['story:sync']();
    }
    const next=timers.shift();
    now+=next.ms;
    next.fn();
  }
  if(!reload)await asking;
  await new Promise(setImmediate);
  assert.equal(calls,1);
  assert.equal(st.qbox.quota,2);
  assert.ok(!pending && unread);
  assert.equal(WW.qbox.history().length,1);
  assert.equal(WW.qbox.history()[0].a,answer);
  assert.equal(effects,reload ? 0 : 1);
  return now-10000;
}
(async()=>{
 const normal=await trial(short);
 assert.ok(normal>=5500);
 assert.ok(await trial(short.repeat(4))>normal);
 assert.equal(await trial(short,3000),normal);
 assert.equal(await trial(short,15000),15000);
 assert.equal(await trial(short,0,9),0);
 assert.equal(await trial(short,0,null,true),normal);
 console.log('PASS 提问箱读题、打字、慢回复、限时、刷新不重复扣次');
})().catch(e=>{console.error(e);process.exitCode=1;});
