// 楼里只听见一个她。声音被墙挡住时先走门洞，绕过的距离也算进衰减。
import { gallery, gallerySight } from './tower-gallery.js';

const wash = [-1.25, 1.25].map(x => ({ x, z: -1.55 }));
const exits = [{ x: gallery.west, z: gallery.westGate }, { x: gallery.middle, z: gallery.middleGate }];
const shafts = [gallery.west, -gallery.west].map(x => ({ x, z: 0 }));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const length = path => path.reduce((d, p, i) => i ? d + distance(path[i - 1], p) : 0, 0);

function area(p, rooms) {
  // 两条过道都与主廊相通。只在窗外横廊排除住户判定，门槛两侧由实体墙决定声路。
  if (p.floor === gallery.floor && p.z >= gallery.z - .90) return 'hall';
  if (Math.abs(p.x) < 2.25 && p.z < -1.55) return 'washroom';
  if (Math.abs(p.z) > .9 && Math.abs(p.x) < 17.5) {
    const room = rooms.find(r => r.floor === p.floor && r.z * p.z > 0 && Math.abs(r.x - p.x) < 1.7);
    if (room) return room;
  }
  return 'hall';
}

function throughDoor(a, b, door, half) {
  const t = (door.z - a.z) / (b.z - a.z);
  if (!(t >= 0 && t <= 1)) return false;
  const x = a.x + (b.x - a.x) * t;
  // 从屋内到门槛不检查自家外墙，穿过门槛后仍要经过主廊、对面住户和外廊的遮挡判定。
  return Math.abs(x - door.x) < half &&
    (b.floor !== gallery.floor || gallerySight(x, door.z, b.x, b.z));
}

// 五楼只在墙角绕射。主廊、两道实体门洞和横廊上的折点共用视线裁剪，
// 不依赖角色肩宽或换区时刻。预先算好各个折点之间可通行的最短路径。
const visible = (a, b) => gallerySight(a.x, a.z, b.x, b.z);
const bends = [
  ...[-17.5, -2.3, 2.3, 17.5].flatMap(x => [{x, z:.90}, {x, z:-.90}]),
  {x:-18.17, z:gallery.middleGate},
  {x:gallery.west+.70, z:gallery.westGate},
  {x:gallery.middle-.80, z:gallery.middleGate},
  {x:gallery.middle+.80, z:gallery.middleGate},
  {x:gallery.west+.70, z:gallery.z-.90},
  {x:gallery.middle-.80, z:gallery.z-.90}
];
const routes = bends.map(a => bends.map(b => ({
  d: visible(a, b) ? distance(a, b) : Infinity, via: []
})));
for (const k of routes.keys()) for (const row of routes) for (const j of routes.keys()) {
  const d = row[k].d + routes[k][j].d;
  if (d < row[j].d) row[j] = { d, via:[...row[k].via, bends[k], ...routes[k][j].via] };
}

function hallPath(a, b) {
  if (visible(a, b)) return [];
  const ends = bends.map(p => visible(p, b) ? distance(p, b) : Infinity);
  let shortest = Infinity, via = [];
  for (const [i, p] of bends.entries()) {
    if (!visible(a, p)) continue;
    const start = distance(a, p);
    for (const [j, end] of ends.entries()) {
      const r = routes[i][j], d = start + r.d + end;
      if (d >= shortest) continue;
      shortest = d;
      via = i === j ? [p] : [p, ...r.via, bends[j]];
    }
  }
  return via;
}

function portals(zone) {
  if (zone === 'hall') return [[]];
  if (zone === 'washroom') return wash.map(q => [q]);
  return [[zone]];
}

function sameFloorPath(l, s, a, b) {
  if (a === b) return a === 'hall' && l.floor === gallery.floor ? hallPath(l,s) : [];
  if (a === 'hall' || b === 'hall') {
    const z = a === 'hall' ? b : a;
    const [inside, outside] = a === 'hall' ? [s, l] : [l, s];
    if (z === 'washroom' && wash.some(q => throughDoor(inside, outside, q, .5))) return [];
    if (typeof z === 'object' && Math.abs(z.doorAngle) > .56 && throughDoor(inside, outside, z, .42)) return [];
  }
  return null;
}

export function soundPath(listener, source, rooms) {
  const a = area(listener, rooms), b = area(source, rooms);
  const levels = Math.abs(listener.floor - source.floor);
  let via = levels ? null : sameFloorPath(listener, source, a, b);
  if (!via) {
    let shortest = Infinity;
    const starts = portals(a), ends = portals(b);
    // 两层间只能从东、西楼梯井传来。门洞在听者一侧时，先听见门洞方向。
    for (const start of starts) for (const end of ends) for (const stair of levels ? shafts : [null]) {
      const path = [...start];
      const from = start[0] || listener, to = end[0] || source;
      if (listener.floor === gallery.floor) path.push(...hallPath(from, stair || to));
      if (stair) {
        path.push(stair);
        if (source.floor === gallery.floor) path.push(...hallPath(stair, to));
      }
      path.push(...end);
      const d = length([listener, ...path, source]);
      if (d < shortest) { shortest = d; via = path; }
    }
  }
  const closed = via.some(p => p.doorAngle != null && Math.abs(p.doorAngle) < .56);
  const horizontal = length([listener, ...via, source]);
  return {
    via, horizontal,
    filterFreq: closed ? 650 : levels ? 1050 : via.length > 1 ? 1300 : via.length ? 1950 : 18000
  };
}

export function towerAcoustics({ state, roomsList, audio, ear, floorHeight, eyeHeight, chaseSpeed }) {
  const live = new Set();
  const beds = new Map();
  let nextThroat = 0;
  const inTower = () => !state.grabbed && !state.endingTriggered && !state.sheltered314 && state.zone !== 'target_room';

  function space(source) {
    const l = { x: state.px, z: state.pz, floor: state.floor };
    const { via, horizontal, filterFreq } = soundPath(l, source, roomsList);
    const entry = via.find(p => distance(l, p) > .08);
    if (!entry) return { pos: ear(source.x, source.y, source.z), filterFreq };

    // HRTF 仍用真实的声程。把声源投到最近的开口方向，免得隔墙的声音贴在耳边。
    const scale = horizontal / distance(l, entry);
    const dy = (source.floor - state.floor) * floorHeight;
    const y = dy ? state.py + eyeHeight + dy : source.y;
    return { pos: ear(l.x + (entry.x - l.x) * scale, y, l.z + (entry.z - l.z) * scale), filterFreq };
  }

  function play(key, source, opts) {
    const at = source();
    const {pos, filterFreq} = space(at);
    const limit = opts.filterFreq ?? 18000;
    const params = { ...opts, filterFreq: Math.min(limit, filterFreq) };
    const h = key === 'step' ? audio.playGhostBarefootStep(pos, params)
      : audio.playSample(key, { ...params, pos });
    if (h?.src) {
      // 延迟起音时仅保留播放时间，不能在第一帧又写回排队时的旧朝向。
      if (opts.delay) {
        const t = audio.ctx.currentTime;
        for (const axis of ['X','Y','Z']) {
          h.panner['position' + axis].cancelScheduledValues(t).setValueAtTime(pos[axis.toLowerCase()], t);
        }
        h.filter.frequency.cancelScheduledValues(t).setValueAtTime(params.filterFreq, t);
      }
      const record = { h, source, limit };
      live.add(record);
      h.src.addEventListener('ended', () => live.delete(record), {once:true});
    }
    return h;
  }

  function wetStep(beat, { x, y, z }, floor, delay) {
    play('step_barefoot_' + (beat + 1), () => ({ x, y, z, floor }), { gain: .62, delay, wet: .15 });
  }

  function contact(hit, m, dist, cutting) {
    if (!inTower()) return;
    const [x,y,z] = hit.point, floor = m.floor;
    const here = () => ({x,y,z,floor});
    if (hit.part === 'fingerR') {
      play('nail_scratch_plaster', here, { gain: .72, offset: 1, maxDur: .82, wet: .24 });
    } else if (m.mode === 'chase' || cutting) {
      if (hit.part.startsWith('foot')) {
        const heavy = hit.part === 'footL';
        const pace = Math.min(1.25, m.speed / chaseSpeed);
        play('step', here, { gain: (heavy ? .71 : .45) * (.51 + .49 * pace),
          refDistance: 1.65, filterFreq: heavy ? 18000 : 3000, wet: .25 + Math.min(.5, dist / 30) });
      } else {
        play('steps_barefoot_slap', here, { gain: hit.part === 'palmR' ? .84 : .36,
          offset: .198, rate: hit.part === 'palmR' ? .83 : .68, maxDur: .23, wet: .24 });
      }
    }
  }

  const mouth = m => () => ({ x:m.x, y:m.y+1.49, z:m.z, floor:m.floor });
  function voice(key, m, gain) {
    return play(key, mouth(m), { gain, refDistance: 3.2, wet: .3 });
  }
  function throat(m, dist) {
    if (!inTower() || !audio.ctx || audio.ctx.currentTime < nextThroat) return;
    nextThroat = audio.ctx.currentTime + 2.9;
    play(audio.pickVariant('croak', 4), mouth(m), {
      gain: .40 * Math.max(.07, 1 - dist / 13.5), rate: .93 + Math.random() * .10,
      refDistance: 2.6, wet: .56
    });
  }
  function breath(m) {
    return play(audio.pickVariant('breath_in', 3), mouth(m), { gain: .78, refDistance: 2.2, wet: .16 });
  }
  function relay(lamp) {
    if (!inTower()) return;
    play('relay_click', () => lamp, { gain: .5, maxDur: .16, rate: lamp.onTimer > 0 ? 1 : .84, wet: .23 });
  }

  function bed(key, gain, pan) {
    const last = beds.get(key);
    if (last && Math.abs(last.gain - gain) < .004 && Math.abs(last.pan - pan) < .04 &&
      (gain > .002 || last.gain === 0)) return;
    audio.setLoopGain(key, gain, pan, .26);
    beds.set(key, {gain, pan});
  }
  function stopBeds() {
    for (const [key, last] of beds) if (last.gain > 0) audio.hardCutLoop(key, .1);
    beds.clear();
  }
  function rain() {
    if (state.floor !== gallery.floor) { stopBeds(); return; }
    const x = state.px, z = state.pz;
    const near = Math.min(...exits.map(p => Math.hypot(p.x - x, p.z - z)));
    // 室外是檐下落雨，室内是水槽漏水，两条录音不混入赤脚声。
    const outside = state.zone === 'gallery';
    const drip = ear(0, state.py + 1.1, -3.4);
    bed('gallery_rain_loop', outside ? .49 : Math.max(0, .24 - near * .04), 0);
    bed('wash_leak_loop', outside ? 0 : Math.max(0, .19 - Math.hypot(x, z + 3.4) * .019),
      drip.x / Math.max(1.5, Math.hypot(drip.x, drip.z)));
  }

  function reset() {
    nextThroat = 0;
    stopBeds();
    audio.stopGhostSteps();
    for (const { h } of live) h.src.stop();
    live.clear();
  }
  function update(cutting) {
    if (!inTower()) { reset(); return; }
    rain();
    const m = state.monster;
    if (m.active && ((!cutting && m.mode !== 'chase') || m.speed <= .01)) audio.stopGhostSteps();
    // 已经落下的脚和继电器留在原处，较长的刮墙与碎念也随玩家回头重新定位。
    for (const { h, source, limit } of live) {
      const { pos, filterFreq } = space(source());
      const t = audio.ctx.currentTime;
      h.panner.positionX.setTargetAtTime(pos.x, t, .018);
      h.panner.positionY.setTargetAtTime(pos.y, t, .018);
      h.panner.positionZ.setTargetAtTime(pos.z, t, .018);
      h.filter.frequency.setTargetAtTime(Math.min(limit,filterFreq), t, .025);
    }
  }
  return {contact, wetStep, voice, throat, breath, relay, update, reset};
}
