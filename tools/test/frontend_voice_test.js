// 离线检查生成台词从口吻改写到展示的标点。node tools/test/frontend_voice_test.js
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');

const bus = new EventEmitter();
const messages = [];
const WW = {
  bus,
  ui: {
    chat: { push(m) { messages.push(m.text); } },
    _: {
      get: (_, value) => value, set() {}, t: key => key, el: () => ({}),
      on: bus.on.bind(bus), emit: bus.emit.bind(bus),
    },
  },
};
const ctx = vm.createContext({
  WW, console, performance, location: { search: '' },
  document: { addEventListener() {}, getElementById: () => ({ append() {} }) },
  setTimeout() {}, clearTimeout() {}, setInterval() {}, requestAnimationFrame() {},
});
ctx.window = ctx;
for (const file of ['style', 'chat', 'director', 'perks', 'ui/aicap']) {
  const filename = path.join(__dirname, '../../site/js', file + '.js');
  vm.runInContext(fs.readFileSync(filename, 'utf8'), ctx, { filename });
}

const line = '我找了半天，才把笔、尺子找齐；结果一抬头,车开走了';
WW.chat.viewerSays('路人', line, { now: true });
WW.chat.show('27', '。', { now: true });
WW.chat.show('寞寞', '@阿青 你等一下，我再算算？');
WW.chat.show('阿柚', '回放 原文。', { raw2: true, now: true });
assert.deepEqual(messages, [line, '。', '@阿青 你等一下，我再算算？', '回放 原文。']);

const profile = { avgLen: 2, spaces: true, end: 'none', laugh: 'w' };
assert.equal(WW.style.like(line, profile), line);
assert.equal(WW.style.like('哈哈，' + line + '？', { ...profile, spaces: false, halfComma: true }), 'w，' + line + '？');
assert.equal(WW.style.like('我看到了～', { ...profile, end: 'tilde' }), '我看到了～');
WW.director.st.stage = 4;
assert.equal(WW.director.driftViewer('芝士焗饭', line + 'w'), line);
WW.director.st.stage = 1;

const captions = [];
bus.on('ui:aiCaption', p => captions.push(p.text));
bus.emit('audio:voiceLine', { phase: 'start', audible: false, text: line + '。' });
bus.emit('audio:voiceLine', { phase: 'start', audible: true, text: line });
assert.deepEqual(captions, [line + '。']);

ctx.setTimeout = queueMicrotask;
const replies = [];
const actions = [];
WW.action = {
  window: () => null,
  busy: () => false,
  perform: async id => { actions.push(id); return { done: true }; },
};
WW.api = { v6Step: async () => ({ ok: true, reply: ['@27 第 3 题，算到 3.14 了；你呢～'] }) };
WW.chat.herType = text => replies.push(text);
assert.equal(WW.perks.redeem('sip').ok, true);
setImmediate(() => {
  assert.deepEqual(replies, ['@27 第3题，算到3.14了；你呢～']);
  WW.director.st.stage = 4;
  WW.director.herAway = true;
  const before = WW.perks.cocoaSent();
  assert.equal(WW.perks.gift(), true);
  assert.equal(WW.perks.cocoaSent(), before + 1);
  setImmediate(() => {
    assert.deepEqual(actions, ['sip']);
    assert.equal(replies.length, 1);
    console.log('frontend_voice_test OK');
  });
});
