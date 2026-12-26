import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, Clock } from '../../prototypes/glory/desk/world.js';
const story = JSON.parse(
  readFileSync(new URL('../../Monet/scripts/glory-prototype/web.json', import.meta.url)),
);
const clock = new Clock(story.desk);
function pass(ms, active) {
  for (let i = 0; i < ms; i += 40) clock.advance(Math.min(40, ms - i), active);
}
for (const rate of [0.15, 0.25, 0.5, 0.75, 1]) {
  pass(500, true);
  assert.equal(clock.rate, rate);
  pass(9500, true);
}
pass(1600, false);
pass(400, true);
assert.equal(clock.rate, 1);
pass(24000, false);
assert.equal(clock.spent, 0);

const w = world(story, () => {});
w.advance(9300);
const draft = w.who('cheese').draft;
w.enter(w.who('cheese'));
const visible = w.line(draft);
w.send('别发');
assert.equal(draft.visible, visible);
assert.ok(visible.length < draft.text.length);
w.advance(5000);
assert.equal(w.clock.rate, 0.15);
const spent = w.clock.spent;
w.enter(w.who('27'));
w.advance(2000);
assert.equal(w.clock.spent, spent + 2000);
w.leave();
w.advance(24000);
assert.equal(w.clock.spent, 0);
assert.equal(w.clock.rate, 1);
for (const [stopAt, actor] of [
  [0, null],
  [53000, 'newcomer'],
  [60000, '27'],
  [91000, '27'],
]) {
  const messages = [];
  const sim = world(story, (e) => messages.push(e));
  sim.advance(stopAt);
  if (actor) {
    const d = sim.who(actor);
    sim.enter(d);
    sim.send('别发');
    sim.leave();
  }
  sim.advance(121000 - stopAt);
  const n = sim.who('newcomer');
  assert.equal(n.page === 'archive', !actor);
  assert.equal(
    n.log.some((e) => e.photo),
    stopAt === 0 || stopAt === 91000,
  );
  assert.equal(
    messages.some((e) => e.replyTo === 'missing-868'),
    !actor,
  );
  if (!actor) assert.equal(sim.viewers.filter((p) => p.draft).length, 4);
  sim.advance(179000);
}
console.log(
  'OK time curve, recovery, persistent personal notes, no intervention and three interruption points',
);

const quiet = world(story, () => {});
quiet.enter(quiet.who('newcomer'));
assert.equal(quiet.inside, null);
for (const [at, id, page] of [
  [100, 'night', 'public'],
  [31000, '27', 'cheese'],
  [112000, 'newcomer', 'archive'],
  [141000, 'xiaoman', 'study'],
]) {
  quiet.advance(at - quiet.clock.now);
  const p = quiet.who(id);
  assert.equal(p.page, page);
  assert.ok(!p.draft);
  const n = p.log.length;
  for (const text of ['第一句', '再来一句']) {
    quiet.enter(p);
    quiet.send(text);
    quiet.leave();
    assert.equal(p.log.at(-1).text, text);
    assert.equal(p.page, page);
  }
  assert.equal(p.log.length, n + 2);
  assert.ok(!quiet.publicFeed.some((e) => e.kind === 'gray'));
}

for (const [line, shared] of [
  ['别发', false],
  ['闭嘴', true],
]) {
  const sim = world(story, () => {});
  const p = sim.who('27');
  sim.place('public', '未进入');
  assert.equal(p.placed.size, 0);
  sim.advance(43500);
  sim.enter(p);
  sim.place('newcomer', '旧的');
  sim.place('public', '另一句');
  sim.place('newcomer', line);
  assert.equal(p.placed.size, 2);
  assert.equal(p.placed.get('newcomer').text, line);
  assert.equal(p.log.filter((e) => e.kind === 'gray').length, 0);
  sim.leave();
  sim.advance(15200);
  assert.equal(p.placed.size, 1);
  assert.equal(p.receipt.text, line);
  sim.advance(18000);
  assert.equal(
    sim.who('newcomer').log.some((e) => e.photo),
    shared,
  );
  assert.equal(p.log.filter((e) => e.kind === 'gray').length, 1);
  assert.equal(sim.who('newcomer').log.filter((e) => e.kind === 'gray').length, 0);
}
console.log('OK per-box placement, replacement, discovery, refusal and privacy');

for (const [attempts, expected] of [
  [[], '不是我的，早就写不出水了。'],
  [['你猜。'], '你猜。'],
  [['你问它干嘛？', '是我的'], '你问它干嘛？'],
  [['不是我的。', '不告诉你。'], '不告诉你。'],
  [['是我的', '我不知道', ' '], '不是我的，早就写不出水了。'],
]) {
  const posts = [];
  const sim = world(story, (e) => {
    if (e.kind === 'answer' && e.at >= 0) posts.push(e);
  });
  sim.advance(11600);
  for (const text of attempts) {
    sim.box.intercept('pen-owner');
    sim.box.submit('pen-owner', text);
  }
  sim.box.intercept('pen-owner');
  sim.advance(42000);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].text, expected);
  assert.equal(posts[0].replyTo, 'pen-owner');
  sim.box.submit('pen-owner', '你猜');
  assert.equal(posts[0].text, expected);
  sim.advance(44000);
  assert.equal(posts.filter((e) => e.replyTo === 'pen-owner').length, 1);
  assert.equal(posts[1].text, '否');
  assert.equal(posts[2].text, '是');
}
console.log('OK intercept, edit, reject, last legal text, timeout, one final public answer');
