// Run with node tools/test/ambient_chat_test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const chatter = require('../../site/data/chat/chatter.json');

function room() {
  let time = 1000000, id = 0;
  const timers = new Map(), rows = [];
  const WW = {
    bus: {on() {}, emit() {}},
    ui: {chat: {push({user,text}) {rows.push([user,text]);}}},
    director: {st: {}, pomo: {mode:'focus', endsAt: time+300000}},
    story: {current: {act:'I', node:'heart_plea'}},
  };
  const window = {
    WW, document: {addEventListener() {}}, performance: {now:()=>time},
    Date: class extends Date {static now() {return time;}},
    setTimeout(fn,delay) { timers.set(++id,{fn, at:time+delay}); return id; },
    clearTimeout(key) { timers.delete(key); },
  };
  window.window = window;
  vm.runInNewContext(fs.readFileSync(require.resolve('../../site/js/chat.js'),'utf8'),window);
  WW.chat.data.chatter = chatter;
  function tick(ms) {
    const end = time+ms;
    while (timers.size) {
      const [key,timer] = [...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if (timer.at>end) break;
      timers.delete(key);
      time=timer.at;
      timer.fn();
    }
    time=end;
  }
  return {WW,tick,rows};
}

{
  const {WW,tick,rows} = room();
  const stop = WW.chat.spectate();
  tick(1200000);
  const count = rows.length;
  stop();
  tick(90000);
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
  const {WW,tick,rows} = room();
  WW.chat.startChatter();
  tick(300000);
  assert.deepEqual(rows,chatter.firstStudy.flat());
}
{
  const {WW,tick,rows} = room();
  WW.chat.startChatter();
  while (!rows.length) tick(1000);
  WW.director.pomo.mode='break';
  for (const node of ['heart_plea','request','paid_action','pen_wait','rooster','visitor']) {
    WW.story.current={node,act:node==='visitor'?'II':'I'};
    tick(50000);
  }
  assert.deepEqual(rows,[chatter.firstStudy[0][0]]);
}
console.log('PASS spectator rounds, first study, interrupted exchange and first break');
