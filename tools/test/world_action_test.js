// 行动层 / 寞寞自身状态 / 环境层的单元测试（site/js/world/*.js）。node tools/test/world_action_test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const SITE = path.join(__dirname, '..', '..', 'site');

function makeWorld({ clips = {}, plans = null, search = '', withClient = false } = {}) {
  const listeners = new Map();
  const bus = {
    on(e, fn) { if (!listeners.has(e)) listeners.set(e, new Set()); listeners.get(e).add(fn); return () => listeners.get(e).delete(fn); },
    off(e, fn) { listeners.get(e)?.delete(fn); },
    emit(e, p) { for (const fn of [...(listeners.get(e) || [])]) fn(p); },
  };
  const played = [];
  const stageListeners = {};
  const stage = {
    has: (n) => Object.prototype.hasOwnProperty.call(clips, n),
    actions: () => Object.keys(clips).map((n) => ({ name: n, aka: [], hands: clips[n].hands || 'R' })),
    play(name) {
      played.push(name);
      const ms = clips[name] ? clips[name].ms : 0;
      return new Promise((r) => setTimeout(() => r({ name, done: true }), ms));
    },
    on(e, fn) { (stageListeners[e] ||= new Set()).add(fn); },
    fire(e, p) { for (const fn of stageListeners[e] || []) fn(p); },
  };
  if (plans) {
    // a stage with the Motions plan catalogue: hasPlan by code, runPlan settles after ms (or when cancelled)
    let cancelRun = null;
    stage.hasPlan = (q) => Object.prototype.hasOwnProperty.call(plans, String(q).toUpperCase());
    stage.runPlan = (q) => {
      played.push('plan:' + q);
      return new Promise((r) => {
        const t = setTimeout(() => { cancelRun = null; r({ name: q, done: true, status: 'succeeded' }); }, plans[String(q).toUpperCase()].ms);
        cancelRun = () => { clearTimeout(t); cancelRun = null; r({ name: q, done: false, status: 'cancelled' }); };
      });
    };
    stage.cancelPlan = () => { if (!cancelRun) return false; cancelRun(); return true; };
  }
  const win = {
    WW: { bus, stage, lightNow: () => 'night', director: { st: { stage: 1 }, liveState: () => ({ cocoa: '还剩半杯' }) } },
    location: { search },
    console: { info() {}, log: console.log, warn: console.warn, error: console.error },
    setTimeout, clearTimeout, Promise, Date, JSON, Math, Object, Array, String, Number, Boolean, Map, Set,
    fetch: async (u) => {
      const f = path.join(SITE, String(u).replace(/^\.\//, ''));
      return { ok: fs.existsSync(f), json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) };
    },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  win.document = null;
  for (const f of ['js/world/env.js', 'js/world/paper.js', 'js/world/momo.js', 'js/world/action.js', 'js/world/command.js', ...(withClient ? ['js/api.js'] : [])]) {
    vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx, { filename: f });
  }
  win.WW.momo.bindStage(stage);
  return { WW: win.WW, bus, stage, played };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // 1. 解析：舞台有片段 = 真动作；没有 = 空位（带计划时长）；表里的 story id 指向片段
  {
    const { WW } = makeWorld({ clips: { sip: { ms: 50 }, stretch: { ms: 50, hands: 'both' } } });
    await WW.action.ready;
    const a = WW.action.resolve({ id: 'sip' });
    assert.strictEqual(a.slot, false); assert.strictEqual(a.clip, 'sip');
    const b = WW.action.resolve({ id: 'M04', code: 'M04', zh: '摇花手' });
    assert.strictEqual(b.slot, true); assert.strictEqual(b.sec, 30); assert.strictEqual(b.zh, '摇花手');
    const c = WW.action.resolve({ id: 'self_stretch' });
    assert.strictEqual(c.clip, null, 'standing plan must never fall back to seated stretch'); assert.strictEqual(c.kind, 'story');
    const d = WW.action.resolve({ id: 'twisted_dead_stare' });
    assert.strictEqual(d.slot, true); assert.strictEqual(d.hands, false); assert.strictEqual(d.kind, 'twisted');
    console.log('  [PASS] resolve: real clip vs slot, story/twisted table');
  }

  // 2. 阶段按执行状态结束：长动作没做完，settled() 不返回（不管等了多久）
  {
    const { WW } = makeWorld({ clips: { long_dance: { ms: 400 } } });
    await WW.action.ready;
    WW.action.open('w', { allow: 1 });
    const r = WW.action.request({ id: 'long_dance' }, { source: 'command' });
    assert.strictEqual(r.handled, true);
    const started = await WW.action.waitStart('w', 1000);
    assert.ok(started && started.id === 'long_dance', 'waitStart resolves at action start');
    const t0 = Date.now();
    let settledAt = 0;
    WW.action.settled().then(() => { settledAt = Date.now(); });
    await sleep(200);
    assert.strictEqual(settledAt, 0, 'not settled while the action is still running');
    assert.strictEqual(WW.momo.frame().action_in_flight, 'long_dance');
    await sleep(320);
    assert.ok(settledAt - t0 >= 380, 'settled only after the action finished');
    assert.strictEqual(WW.momo.frame().action_in_flight, null);
    console.log('  [PASS] phase waits on execution state, not a timer');
  }

  // 3. 窗口额度只有一次；做着的时候再点 = busy；窗口外不归行动层
  {
    const { WW, played } = makeWorld({ clips: { sip: { ms: 120 }, wave_small: { ms: 50 } } });
    await WW.action.ready;
    WW.action.open('act1_hype', { allow: 1 });
    assert.strictEqual(WW.action.request({ id: 'sip' }, { source: 'chat' }).mode, 'unpaid', 'free chat request does not count in a window');
    assert.strictEqual(WW.action.request({ id: 'sip' }, { source: 'command' }).handled, true);
    await sleep(10);
    assert.strictEqual(WW.action.request({ id: 'wave_small' }, { source: 'command' }).mode, 'busy');
    await WW.action.settled();
    assert.strictEqual(WW.action.request({ id: 'wave_small' }, { source: 'command' }).handled, false, 'allowance used up');
    WW.action.close('act1_hype');
    assert.strictEqual(WW.action.request({ id: 'wave_small' }).handled, false, 'outside any window');
    assert.deepStrictEqual(played, ['sip']);
    console.log('  [PASS] window allowance = 1, busy while performing, outside window not handled');
  }

  // 4. 未注册的动作不能靠计时器报成功
  {
    const { WW, played } = makeWorld({ clips: {} });
    await WW.action.ready;
    const t0 = Date.now();
    const res = await WW.action.perform({ id: 'M04', code: 'M04', zh: '摇花手', sec: 0.25 });
    assert.strictEqual(res.error, 'unknown action');
    assert.strictEqual(res.slot, true); assert.strictEqual(res.done, false);
    assert.deepStrictEqual(played, []);
    console.log('  [PASS] unknown actions fail without claiming completion');
  }

  // 4b. Motions 目录里有的编号（M01–M109 …）：不是空位，交给 stage.runPlan 真做；片段优先；能被打断
  {
    const { WW, played } = makeWorld({ clips: { sip: { ms: 20 } }, plans: { M88: { ms: 60 }, M04: { ms: 5000 } } });
    await WW.action.ready;
    const a = WW.action.resolve({ id: 'm88_shin_takarajima_xianren_baboon', code: 'M88' });
    assert.strictEqual(a.slot, false); assert.strictEqual(a.plan, 'M88'); assert.strictEqual(a.clip, null);
    assert.strictEqual(WW.action.resolve({ id: 'sip', code: 'M88' }).plan, null, 'a real clip wins over a plan');
    assert.strictEqual(WW.action.resolve({ id: 'x', code: 'M999' }).slot, true, 'neither clip nor plan: slot');
    const res = await WW.action.perform({ id: 'm88', code: 'M88' });
    assert.strictEqual(res.done, true); assert.strictEqual(res.slot, false);
    const p = WW.action.perform({ id: 'm04', code: 'M04' });
    await sleep(30); WW.action.interrupt();
    const r2 = await p;
    assert.strictEqual(r2.done, false, 'interrupt cancels the running plan');
    assert.deepStrictEqual(played, ['plan:M88', 'plan:M04']);
    console.log('  [PASS] catalogued codes run as Motions plans (clip first, slot last, interruptible)');
  }

  // E18 keeps the paid action and never gives free chat a turn.
  {
    const { WW, played } = makeWorld({ clips: { wave_small:{ms:5},sip:{ms:5},pen_twirl:{ms:5} },
      plans:{SELF_STRETCH:{ms:5},M21:{ms:5}} });
    await WW.action.ready;
    WW.action.setTwisted(true);
    assert.strictEqual(WW.action.request('wave_small').handled,false);
    for(const id of ['wave_small','self_stretch','sip']){
      const r=WW.action.request(id,{source:'command'});
      assert.strictEqual(r.mode,'twisted');
      assert.ok((await r.result).done);
    }
    await WW.action.fromPlan({code:'M21',id:'m21_martial_salute'},{paid:true}).result;
    assert.deepStrictEqual(played,['wave_small','plan:self_stretch','sip','plan:M21']);
    console.log('  [PASS] paid requests keep their identity after the reveal');
  }

  // 6. 自我感知帧：任务、写了几行、手被占着、被打断的片段
  {
    const { WW, stage } = makeWorld({ clips: { sip: { ms: 80 } } });
    await WW.action.ready;
    const f0 = WW.momo.frame();
    assert.strictEqual(f0.task_question, 17); assert.strictEqual(f0.task_total, 22);
    assert.strictEqual(f0.cocoa_cold, false);
    // 她写满一行才往下走；空椅时不走；写完一题换下一题；存下来能接着写
    assert.strictEqual(WW.momo.task().q, 17);
    for (let i = 1; i <= 6; i++) stage.fire('line', { line: i, full: false });
    assert.strictEqual(WW.momo.frame().notebook_line, 6);
    assert.strictEqual(WW.momo.task().q, 18);
    stage.herHidden = true; stage.fire('line', { line: 7, full: false }); stage.herHidden = false;
    assert.strictEqual(WW.momo.task().line, 6);
    const kept = WW.momo.work();
    for (let i = 0; i < 25; i++) stage.fire('line', { line: 1, full: false });
    assert.strictEqual(WW.momo.task().set, 4);
    WW.momo.resume(kept); assert.strictEqual(WW.momo.task().q, 18);
    stage.fire('clip', { name: 'look_window', on: true });
    const p = WW.action.perform({ id: 'sip' });
    await sleep(5);
    const f1 = WW.momo.frame();
    assert.strictEqual(f1.hands_busy, 'sip'); assert.strictEqual(f1.interrupted_clip, 'look_window');
    await p;
    assert.strictEqual(WW.momo.frame().hands_busy, null);
    console.log('  [PASS] proprioceptive frame carries task, writing progress, hands and interruption');
  }
  // 7. 后端规划的动作（api.applyOutcome）交给行动层：有片段播片段，没有就是空位，不再拼「仿舞蹈」
  {
    const { WW, played } = makeWorld({ clips: { finger_heart: { ms: 30 } }, withClient: true });
    await WW.action.ready;
    WW.action.open('act1_hype', { allow: 1 });
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id: 'm04_flower_hands', code: 'M04', title: '摇花手' } } }, '摇花手');
    await sleep(5);
    assert.strictEqual(WW.action.current(), null, 'unpaid backend plan does not play in a window');
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id: 'm04_flower_hands', code: 'M04', title: '摇花手' } } }, '摇花手', { paid: true });
    await sleep(5);
    const cur = WW.action.current();
    assert.strictEqual(cur, null);
    assert.strictEqual(WW.action.window('act1_hype').used,0);
    assert.ok(!played.includes('mogents_choreo'), 'no synthesized choreo');
    WW.action.interrupt(); await WW.action.settled(); WW.action.close('act1_hype');
    WW.action.open('other_window', { allow: 1 });
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id:'finger_heart', clip_name:'finger_heart', title:'比心' } } }, '比心', { paid: true });
    await sleep(5);
    assert.deepStrictEqual(played, ['finger_heart']);
    await WW.action.settled();
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id: 'm21', code: 'M21' } } }, '比心');
    await sleep(5);
    assert.deepStrictEqual(played, ['finger_heart'], 'outside a window nothing plays');
    console.log('  [PASS] api routes planned actions through the action layer (slot / clip / no window)');
  }
  // 8. 奶龙大笑只是第一幕起哄的兜底：别的窗口、窗口外、撕破脸以后都不演
  {
    const { WW, played } = makeWorld({ clips: { nailoong_belly_laugh: { ms: 20 } }, plans: { M65: { ms: 20 } }, withClient: true });
    await WW.action.ready;
    WW.action.open('other_window', { allow: 1 });
    assert.strictEqual(WW.action.request({ id: 'act1_hype_fallback' }).handled, false, 'not in another window');
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id:'nailoong_belly_laugh', code:'M65' } } }, '翻个跟头');
    await sleep(5);
    assert.strictEqual(WW.action.window('other_window').used, 0, 'the other window keeps its allowance');
    WW.action.close('other_window');
    WW.action.setTwisted(true);
    assert.strictEqual(WW.action.request({ id: 'nailoong_belly_laugh' }).handled, false, 'not when twisted');
    WW.action.setTwisted(false);
    assert.deepStrictEqual(played, []);
    WW.action.open('act1_hype', { allow: 1 });
    WW.api.applyOutcome({ ok: true, motions_v2_plan: { requested_action: { id:'nailoong_belly_laugh', code:'M65' } } }, '翻个跟头', { paid: true });
    await sleep(5); await WW.action.settled();
    assert.deepStrictEqual(played, ['plan:M65'], 'plays in the act-1 hype window');
    console.log('  [PASS] 奶龙 fallback only in the act-1 hype window');
  }
  // 9. 点播指令：/80 兑同价固定项，/200 描述 是自定义动作；积分不够不扣；起哄窗口里付过的才照做
  {
    const { WW, played } = makeWorld({ clips: { sip: { ms: 20 }, wave_small: { ms: 20 } } });
    await WW.action.ready;
    const notes = [], viewers = [];
    WW.chat = { show: (who,text) => viewers.push([who,text]) };
    WW.api = { v6Step: async () => ({ok:true,motions_v2_plan:{requested_action:{id:'wave_small'}}}), applyOutcome() {} };
    let pts = 250, focus = true, early = 0;
    const absent = [];
    WW.story = { current: {}, update() {} };
    Object.assign(WW.director, { canOrder: () => !focus, tooEarly: () => { early++; }, orderAbsent: (...a) => absent.push(a) });
    const redeemed = [];
    WW.ui = {
      chat: { notice: (t) => notes.push(t), system: (t) => notes.push(t) },
      points: { get: () => pts, set: (n) => { pts = n; }, redeemKey: (k) => { redeemed.push(k); pts -= 80; return { ok: true }; } },
    };
    WW.perks = { canRedeem: () => true, items: () => [{ key: 'sip', label: '喝口热可可', cost: 80 }, { key: 'song', label: '点一首歌', cost: 120, pick: 'song' }] };
    assert.strictEqual(WW.command.run('你好'), null, 'plain chat is not a command');
    assert.strictEqual(JSON.stringify(WW.command.parse('/200 挥挥手')), JSON.stringify({ n: 200, desc: '挥挥手' }));
    assert.strictEqual(JSON.stringify(WW.command.parse('／80')), JSON.stringify({ n: 80, desc: '' }));
    // 专注时点不了，也不扣分
    assert.strictEqual(WW.command.run('/200 挥挥手').why, 'focus');
    assert.strictEqual(WW.command.run('/80').why, 'focus');
    assert.strictEqual(early, 2); assert.strictEqual(pts, 250); assert.deepStrictEqual(redeemed, []);
    focus = false;
    // 起哄之前：不收分
    let r = await WW.command.run('/200 挥挥手');
    assert.strictEqual(r.why, 'not_yet'); assert.strictEqual(pts, 250);
    assert.deepStrictEqual(viewers, []);
    assert.deepStrictEqual(notes, []);
    // 起哄窗口：扣 200，照做
    WW.action.open('act1_hype', { allow: 1 });
    r = await WW.command.run('/200 挥挥手');
    assert.strictEqual(r.ok, true); assert.strictEqual(pts, 50);
    await WW.action.settled();
    assert.deepStrictEqual(played, ['wave_small']);
    assert.ok(notes.some((t) => t.endsWith(' 点播了 挥挥手')));
    WW.action.close('act1_hype');
    // 椅子上是分身：公屏照样显示、照样扣分，她不动，也没有提示
    pts = 250; notes.length = 0; WW.story.current.absent = true; WW.director.st.beat5_completed = true;
    r = await WW.command.run('/200 比个心');
    assert.strictEqual(r.ok, true); assert.strictEqual(pts, 50);
    assert.strictEqual(notes.length, 1); assert.ok(notes[0].endsWith(' 点播了 比个心'));
    assert.strictEqual(absent.length, 1); assert.deepStrictEqual(played, ['wave_small']);
    WW.story.current.absent = false; WW.director.st.beat5_completed = false;
    // 积分不够：不扣
    r = await WW.command.run('/200 挥挥手');
    assert.strictEqual(r.why === 'short' || r.why === 'not_yet', true); assert.strictEqual(pts, 50);
    // /80 兑固定项，/120 要选歌，/999 没这项，/150 加描述价格不对
    pts = 100;
    r = WW.command.run('/80'); assert.strictEqual(r.ok, true); assert.deepStrictEqual(redeemed, ['sip']);
    assert.strictEqual(WW.command.run('/120').why, 'pick');
    assert.strictEqual(WW.command.run('/999').why, 'no_item');
    assert.strictEqual(WW.command.run('/150 挥手').why, 'price');
    console.log('  [PASS] /N commands: presets, custom /200, no charge when short or too early');
  }
  {
    for (const desc of ['站起来','举手','点点头']) {
      const { WW, played } = makeWorld({ withClient:true, plans: {M65:{ms:20}}, clips:{
        wave_small:{ms:20}, nailoong_belly_laugh:{ms:20},
      } });
      await WW.action.ready;
      const id = 'act1_hype';
      const w = WW.action.open(id,{allow:1});
      const messages = [], notices = [], calls = [];
      let balance=240;
      WW.ui = {points:{get:()=>balance,set:v=>balance=v},
        chat:{notice:t=>notices.push(t),system:t=>notices.push(t)}};
      WW.chat = {show:(name,t)=>messages.push([name,t])};

      WW.api.v6Step=async payload=>{
        calls.push(payload);
        return {ok:true,decision:'laugh',
          extra_lines:[{channel:'public',speaker:'芝士焗饭',text:'桌子太小啦'}]};
      };
      Object.assign(WW.director, { canOrder: () => true });
      WW.story={current:{},update(){assert.strictEqual(w.used,1); WW.action.close(id);}};
      const response=await WW.command.run('/200 '+desc);
      assert.ok(response.ok);
      assert.strictEqual(calls.length,1);
      assert.strictEqual(calls[0].paid,true);
      assert.strictEqual(balance,40);
      assert.deepStrictEqual(notices.length,1); assert.ok(notices[0].endsWith(' 点播了 '+desc));
      assert.deepStrictEqual(messages,[['芝士焗饭','桌子太小啦']]);
      assert.deepStrictEqual(played,['plan:M65']);
      assert.ok((await WW.action.settled()).done);
    }
  }
  console.log('  [PASS] 第一幕窗口内未识别的点播只扣一次，不弹提示，关窗前启动真实动作');
  console.log('ALL WORLD (env / momo / action) TESTS PASSED');
}
main().catch((e) => { console.error(e); process.exit(1); });
