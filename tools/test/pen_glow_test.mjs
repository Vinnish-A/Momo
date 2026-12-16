import assert from 'node:assert/strict';
import { penSignal } from '../../site/js/pen-glow.js';

const real = { x: -8, z: -1.55, floor: 4 };
const across = { x: -8, z: 1.55, floor: 4, isAdjacentTrueDecoy: true };
const fake = { x: -4.2, z: -1.55, floor: 4, isTrapRoom: true };
const remote = { x: 11.8, z: -1.55, floor: 4, isTrapRoom: true };
const rooms = [real, across, fake, remote];
const state = {
  trueTargetRoom: real, zone: 'corridor', floor: 4, lookBackBlend: 0, pz: 0,
  reverseSenseActive: false, yaw: Math.PI/2,
};
function signal(px, overrides = {}) {
  return penSignal({ ...state, px, ...overrides }, rooms);
}
const outside = real.x + Math.sqrt(100 - real.z**2);
const near = real.x + Math.sqrt(64 - real.z**2);
assert.equal(signal(outside + .001), 0);
assert.equal(signal(remote.x), 0);
assert.ok(signal(near) > .4);
assert.equal(signal(real.x, {floor:3}), 0);
assert.equal(signal(real.x, {zone:'easter_0314'}), 0);
assert.ok(signal(real.x, {yaw:0}) > signal(near));
assert.ok(signal(fake.x, {yaw:0}) < signal(near));
assert.equal(signal(real.x, {yaw:0,lookBackBlend:1}), 0);

const shortcut = { yaw:0, reverseSenseActive:true };
assert.equal(signal(real.x, shortcut), 0);
assert.ok(signal(real.x, {...shortcut,lookBackBlend:1}) > .95);
assert.ok(signal(fake.x, shortcut) > .95);
assert.ok(signal(remote.x, shortcut) > .95);
let previous = 0;
for (let x = outside; x >= real.x; x -= .05) {
  const warm = signal(x);
  assert.ok(warm >= previous, '直行接近真门时，邻门不应打断微光');
  previous = warm;
}
console.log('pen glow OK');
