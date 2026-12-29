import assert from 'node:assert/strict';
import { huntMemory } from '../../site/js/tower-memory.js';
import { gallery } from '../../site/js/tower-gallery.js';

const forbidden = () => assert.fail('记忆读取了真门或输入');
function trace() {
  const memory = huntMemory();
  let previous = 'corridor';
  function move(px, pz = 0, zone = 'corridor', dt = 1 / 60, floor = 5) {
    memory.observe(dt, { px, pz, zone, floor,
      get trueTargetCode() { forbidden(); }, get keys() { forbidden(); }
    }, previous);
    previous = zone;
    const f = memory.forecast();
    assert(Math.abs(f.direction) <= 1 && f.backtrack >= 0 && f.backtrack <= 1);
    for (const option of [f.gallery, f.wash, f.door]) {
      if (option) assert(option.confidence >= 0 && option.confidence <= 1);
    }
    return f;
  }
  return { ...memory, move };
}

const m = trace();
const door = { code: '0507', floor: 5, x: 4, z: -.9, get isTrueTarget() { forbidden(); } };
m.move(4);
m.move(8);
assert.equal(m.move(4).door, null);
m.listen(door);
for (let i = 0; i < 60; i++) {
  m.listen(door);
  assert.equal(m.move(4 + .5 * Math.sin(i)).door, null);
}
m.move(7.2);
assert.equal(m.move(4, -2, 'open_room').door, null);
const visit = m.move(4).door;
assert.equal(visit.code, door.code);
assert(visit.confidence > .7);
m.listen(door);
assert.deepEqual(m.forecast().door, visit);
const away = m.move(8, 0, 'corridor', 2).door;
assert(away.confidence < visit.confidence && away.confidence > .6);
m.listen({ code: '0505', floor: 5, x: 8, z: -.9 });
assert(m.forecast().door.confidence < away.confidence);
m.move(4);
assert.equal(m.move(8).door.code, '0505');
m.miss('guard');
assert.notEqual(m.forecast().door?.code, '0505');
assert.equal(m.move(8, 0, 'corridor', 46).door, null);
m.listen(door);
m.move(8);
m.reset();
assert.equal(m.move(4).door, null);

for (const side of [-1, 1]) {
  const x = side * 1.25, w = trace();
  w.move(x, -1);
  const enter = () => w.move(x, -1.3, 'washroom', .1).wash;
  const inside = () => w.move(x, -3, 'washroom', .6).wash;
  const threshold = enter();
  assert.equal(threshold.entry, x);
  assert.equal(threshold.exit, -x);
  assert(threshold.confidence < .2);
  assert.equal(w.move(x, -1).lastExit, null);
  enter();
  const first = inside();
  w.move(x, -4.2, 'washroom');
  assert.equal(w.move(-x, -4.2, 'washroom', 1).wash.entry, x);
  const crossed = w.move(-x, -1);
  assert.equal(crossed.wash, null);
  assert.equal(crossed.lastExit, 'through');
  w.move(x, -1, 'corridor', 1);
  enter();
  const repeated = inside();
  assert(repeated.confidence > first.confidence);
  w.miss('wash');
  assert(w.forecast().wash.confidence < repeated.confidence);
  const back = w.move(x, -1);
  assert.equal(back.lastExit, 'back');
  assert(back.backtrack > crossed.backtrack);
  enter();
  assert(inside().confidence < first.confidence);
  assert.equal(w.move(x, 0, 'stair', 1, 4).wash, null);
  assert.deepEqual(w.forecast(), huntMemory().forecast());
}

for (const start of [gallery.middle, gallery.west]) {
  const end = start === gallery.middle ? gallery.west : gallery.middle;
  const g = trace();
  const leave = x => g.move(x, 1, x === gallery.west ? 'stair' : 'corridor', 1);
  const enter = x => g.move(x, 3, 'gallery', 1).gallery;
  const mid = (start + end) / 2;
  function loop(wait = 0) {
    g.move(start, gallery.z, 'gallery', 1);
    assert.equal(g.move(end, gallery.z, 'gallery', 6).gallery.entry, start);
    assert.equal(leave(end).gallery, null);
    g.move(mid, 0, 'corridor', 3 + wait);
    leave(start);
    return enter(start);
  }
  leave(start);
  const first = enter(start);
  assert.equal(first.entry, start);
  assert.equal(first.exit, end);
  assert(first.confidence < .3);
  const repeat = loop();
  assert(repeat.confidence > first.confidence + .4);
  assert(loop(60).confidence < repeat.confidence);
  leave(end);
  assert(enter(end).confidence < .3);
  leave(end);
  leave(start);
  enter(start);
  loop();
  const retreat = leave(start);
  g.miss('gallery');
  assert(retreat.backtrack > 0);
  assert(enter(start).confidence < first.confidence);
  g.move(mid, 0, 'stair', 1, 4);
  leave(start);
  assert.equal(enter(start).confidence, first.confidence);
}

for (const hz of [20, 60, 144]) {
  const t = trace();
  t.move(0);
  for (let i = 1; i <= hz; i++) t.move(1.5 * i / hz, 0, 'corridor', 1 / hz);
  const walk = t.forecast();
  assert(walk.direction > .45 && walk.direction < .5);
  for (let i = 1; i <= hz; i++) t.move(1.5 - 3.1 * i / hz, 0, 'corridor', 1 / hz);
  const reversed = t.forecast();
  assert(reversed.direction < -.95 && reversed.backtrack > walk.backtrack);
  const idle = t.move(-1.6, 0, 'corridor', 10);
  assert(Math.abs(idle.direction) < .01 && idle.backtrack < reversed.backtrack);
}
console.log('PASS 贴门去重、回访与改查，水房和外廊双向穿行、折返、扑空与衰减，换层及多帧率移动意图');
