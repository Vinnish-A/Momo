// Run with node tools/test/story_timer_test.js
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../../site/js/story.js'), 'utf8');
const noop = () => {};
const stage = (node, options) => ({
  node, ticket: node + '-ticket', act: 'V', choices: [], lines: [], kick: {times: 0, cause: null}, ...options,
});

async function session(initial) {
  let scene = initial, ctx;
  const timers = new Map(), calls = [], heard = [];
  const run = {cheeseAlive:false};
  const WW = {
    api: {
      getSid: noop, syncSessionState: noop,
      async story(path, body) {
        if (!path) return scene;
        calls.push([path, body.ticket]);
        return stage('dead');
      },
    },
    store: {get: noop, set: noop}, runState: {get: () => run, patch: data => Object.assign(run, data)},
    ui: {launcher: {activeSlot: () => 1, slots: () => []}, vods: {unlock: noop}},
    director: {st: {qbox: {}}, save: noop, presentStage: noop, present: noop, setClock: noop, ladder: []},
    outside: {lift: noop, pending: noop}, climax: {present: c => {ctx = c;}, stillAsking: () => false}, knock: {clock: noop},
    bus: {emit: (e, s) => {if (e === 'story:sync') heard.forEach(f => f(s));}, on: (e, f) => {if (e === 'story:sync') heard.push(f); return () => heard.splice(heard.indexOf(f), 1);}},
  };
  vm.runInNewContext(source, {
    window: {WW, addEventListener: noop}, document: {addEventListener: noop},
    navigator: {onLine: true}, URLSearchParams, AbortController, console, performance: {now: () => 0},
    setTimeout(fn, ms) {timers.set(fn, ms); return fn;},
    clearTimeout(fn) {timers.delete(fn);},
  });
  await WW.story.start();
  return {
    run, director: WW.director, timers, calls, choose: name => ctx.choose(name),
    async change(next) {scene = next; await WW.story.refresh();},
    async expire(ms) {
      assert.deepEqual([...timers.values()], [ms]);
      [...timers.keys()][0]();
      await new Promise(setImmediate);
      assert.equal(WW.story.current.node, 'dead');
      assert.equal(timers.size, 0);
    },
  };
}

async function main() {
  for (const saved of [true, false]) {
    const session3 = await session(stage('knock', {act:'III', saved:false, remaining:40}));
    await session3.change(stage('round', {act:'III', saved}));
    assert.equal(session3.run.cheeseAlive, saved);
    session3.run.cheeseAlive = !saved;
    await session3.change(stage('clear', {act:'V', saved}));
    assert.equal(session3.director.st.cheeseAlive,saved);
    assert.equal(session3.run.cheeseAlive,saved);
  }
  for (const node of ['pen', 'lit']) {
    const s = stage(node, {choices: ['miss', 'return_pen', 'enter']});
    const idle = await session(s);
    await idle.expire(30000);
    assert.deepEqual(idle.calls, [['/choose/miss', s.ticket]]);
    const played = await session(s);
    const old = [...played.timers.keys()][0];
    const choice = node === 'pen' ? 'return_pen' : 'enter';
    await played.choose(choice);
    assert.equal(played.timers.size, 0);
    old();
    await new Promise(setImmediate);
    assert.deepEqual(played.calls, [['/choose/' + choice, s.ticket]]);
  }
  const called = await session(stage('called', {remaining: 30}));
  await called.change(stage('ready', {remaining: 12}));
  await called.expire(12080);
  assert.deepEqual(called.calls, [['/timeout', 'ready-ticket']]);
  const thought = await session(stage('ready', {remaining: 12}));
  await thought.change(stage('ready', {remaining: 17}));      // 她想了五秒，服务端还给了玩家
  await thought.expire(17080);
  const other = await session(stage('window', {act: 'III', choices: ['miss']}));
  assert.equal(other.timers.size, 0);
  await other.change(stage('pen', {away: true, choices: ['miss']}));
  assert.equal(other.timers.size, 0);
  console.log('PASS 第五幕掉笔与拖亮超时、还笔或进楼取消、暗号剩余时间、她想得久补回来、离线和跨幕隔离');
}
main().catch(e => {console.error(e); process.exitCode = 1;});
