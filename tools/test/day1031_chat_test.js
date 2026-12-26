// node tools/test/day1031_chat_test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

async function day(exited, dead, cancel=false) {
  const shown = [];
  let time = 0, valid = true, start;
  const noop = () => {};
  const WW = {
    director:{st:{},save:noop}, knock:{stop:noop}, bus:{emit:noop},
    ui:{
      chat:{push:({user,text})=>shown.push([time-start,user,text]), setGhost:noop,setInput:noop},
      live:{danmaku:{clear:noop}, nextStream(){start=time;}},
      endings:{tablemateClear:noop}, viewers:{relight:noop},
    },
    stage:{mode:noop,prop:noop,gaze:noop,steam:noop,play:noop,hideHer:noop},
    audio:{nearRain:noop,state:()=>({pen:true}),music:{stop:noop,play:noop},pen:noop,cut:noop},
    sidescreen:{show:noop,clear:noop},
  };
  const window = {
    WW,document:{addEventListener:noop,querySelector:()=>null},location:{search:''},
    performance:{now:()=>time},clearTimeout:noop,
    setTimeout(fn,ms){
      time+=ms;
      if(cancel && shown.length)valid=false;
      queueMicrotask(fn);
    },
  };
  window.window=window;
  vm.runInNewContext(fs.readFileSync(require.resolve('../../site/js/climax.js'),'utf8'),window);
  const s={node:'day1031',exited};
  WW.api={story:async()=>({...s,scene:{residents:Object.fromEntries(dead.map(who=>[who,'dead']))}})};
  await WW.climax.present({s,valid:()=>valid});
  if(valid) assert.equal(time-start,3600);
  return shown;
}
(async()=>{
  const xm=[0,'小满','第2套还剩最后一道'], cheese=[1800,'芝士焗饭','写完了'];
  assert.deepEqual(await day([],[]),[xm,cheese]);
  assert.deepEqual(await day([],['芝士焗饭']),[xm,[1800,'芝士焗饭','刚点完外卖，坐着写吧']]);
  assert.deepEqual(await day([],['小满']),[cheese]);
  assert.deepEqual(await day(['芝士焗饭'],[]),[xm]);
  assert.deepEqual(await day(['小满','芝士焗饭'],[]),[]);
  assert.deepEqual(await day([],[],true),[xm]);
  console.log('PASS 第 1031 天开场，常驻正常、死亡、退网、切场');
})().catch(error=>{console.error(error);process.exitCode=1;});
