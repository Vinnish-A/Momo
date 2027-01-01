// node --test tools/desktop/test/host.js，使用合成页面和模拟通知，不发送系统消息。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {origin, handler, backend} = require('../protocol.cjs');
const {toast, notifications} = require('../toast.cjs');

test('同一应用源加载目录、模块、流媒体', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nm-host-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  fs.mkdirSync(path.join(root, 'homepage'));
  fs.writeFileSync(path.join(root, 'homepage/index.html'), 'profile');
  fs.writeFileSync(path.join(root, 'scene.js'), 'export default 42');
  fs.writeFileSync(path.join(root, 'clip.mp4'), '0123456789');
  const host = handler(root);
  const load = (name, opts) => host(new Request(origin + name, opts));
  assert.equal(await (await load('homepage/')).text(), 'profile');
  const js = await load('scene.js?v=1');
  assert.equal(js.headers.get('content-type'), 'text/javascript');
  assert.equal(await js.text(), 'export default 42');
  for (const [range, expected] of [['bytes=1-3', '123'], ['bytes=8-', '89'], ['bytes=-4', '6789']]) {
    const r = await load('clip.mp4', {headers: {range}});
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('Content-Length'), String(expected.length));
    assert.equal(await r.text(), expected);
  }
  assert.equal((await load('clip.mp4', {headers: {range: 'bytes=11-'}})).status, 416);
  assert.equal((await load('clip.mp4', {method: 'HEAD'})).body, null);
  assert.equal((await load('missing')).status, 404);
  assert.equal((await load('..%2Fpackage.json')).status, 403);
  assert.equal((await host(new Request('nengmao://other/'))).status, 403);
});

test('仅透传实机 API，上传正文、查询、取消信号与响应状态不变', async t => {
  assert.equal(backend(), 'https://momo.3q.hair');
  assert.throws(() => backend('http://example.org:1234'));
  const server = backend('http://127.0.0.1:9876/');
  const host = handler('/tmp', server);
  const requested = [];
  t.mock.method(global, 'fetch', async (url, init) => {
    requested.push({url, ...init});
    return new Response('no', {status:409});
  });
  const url = origin + 'api/';
  const path = 'mogents/story/testslot/';
  const ctrl = new AbortController();
  const post = suffix => host(new Request(url + suffix, {method:'POST', body:'{}', signal:ctrl.signal}));
  for (const item of ['session', 'name', 'log', 'tts', 'board/progress', 'regs/tick', 'mogents/turn',
    'mogents/v6-step', path + 'leave', path + 'return', path + 'pause', path + 'resume',
    path + 'choose/zaima', path + 'save/6', path + 'restore/1']) {
    assert.equal((await post(item)).status, 409);
    assert.equal(requested.at(-1).url, server + '/api/' + item);
    assert.equal(Buffer.from(requested.at(-1).body).toString(), '{}');
  }
  assert.equal((await host(new Request(url + 'mogents/ledger?sid=testslot'))).status, 409);
  assert.equal(requested.at(-1).url, server + '/api/mogents/ledger?sid=testslot');
  const count = requested.length;
  for (const item of ['admin', path + 'jump', path + 'save/7', 'other']) assert.equal((await post(item)).status, 403);
  assert.equal(requested.length, count);
  ctrl.abort();
  assert.equal(requested[0].signal.aborted, true);
});

test('同一通知的进程内点击与系统激活只恢复一次，冷启动可辨别晚九点通知', async () => {
  const seen = [];
  let current;
  class Fake extends EventEmitter {
    static isSupported() { return true; }
    static handleActivation(callback) { this.activate = callback; }
    constructor(opts) { super(); this.opts = opts; current = this; }
    show() { this.emit('show'); }
  }
  const service = notifications(Fake, '/tmp/avatar.png', tag => seen.push(tag));
  assert.equal(await service.notify({tag:'momo', title:'寞寞', body:'<青枣>&', silent:true}), true);
  assert.match(current.opts.toastXml, /&lt;青枣&gt;&amp;/);
  assert.match(current.opts.toastXml, /silent="true"/);
  current.emit('click');
  Fake.activate({arguments:'type=click&tag=momo'});
  Fake.activate({arguments:'type=click&tag=momo-21'});
  assert.deepEqual(seen, ['momo', 'momo-21']);
  assert.throws(() => toast({tag:'x', title:'寞寞', body:'测试'}, '/tmp/avatar.png'));
  assert.equal(service.schedule({at: Date.now() - 100}), false);
});
