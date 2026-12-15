// 只接真门里的落笔声。它是送神越界这一帧的第一个回执，后面的继电器让开笔帽的起音。
export function ceremonySound(audio) {
  const ready = Promise.all([
    audio.whenDecodedReady(),
    fetch('../audio/sfx/cap_1.mp3').then(r => r.arrayBuffer()),
  ]).then(async ([, bytes]) => {
    if (audio.ctx) audio.buffers.cap = await audio.ctx.decodeAudioData(bytes);
  });
  const room = { playPenScribble: (...args) => audio.playPenScribble(...args), init: () => audio.init(), pickVariant: (...args) => audio.pickVariant(...args),
    hardCutLoop: (...args) => audio.hardCutLoop(...args), setLoopGain: (...args) => audio.setLoopGain(...args) };
  let cut = false;
  room.playSample = (key, opts) => {
    if (key === 'pen_insert_cup_1') {
      cut = true;
      return audio.playSample('cap', { gain: 0.85, wet: 0, pan: 0 });
    }
    if (cut && key === 'relay_click') {
      cut = false;
      return audio.playSample(key, { ...opts, delay: 0.12 });
    }
    return audio.playSample(key, opts);
  };
  return { room, ready };
}

export function danceReprise(action, audio, songs, motions) {
  let beat, previous = 0, looked = false;
  function pose(rt, player, dt, group) {
    const { entryCount, inSafeRoom, carouselIndex, itemElapsed, activeTrack } = rt;
    if (!inSafeRoom || entryCount < 2) {
      action.endTrack('314-look');
      previous = entryCount;
      beat = null;
      looked = false;
      return;
    }
    const slow = entryCount >= 3;
    const source = audio.activeLoops[activeTrack]?.src;
    if (source && slow) source.playbackRate.value = 0.97;
    const period = 60 / songs[carouselIndex].bpm;
    if (entryCount !== previous || itemElapsed < dt) {
      previous = entryCount;
      beat = slow ? itemElapsed : Math.ceil((itemElapsed + .15) / (4 * period)) * 4 * period;
    }
    if (!slow && (looked || itemElapsed < beat)) return;
    const id = slow ? 'dance_back_to_door' : 'dance_glance';
    if (!motions[id]) return;
    const done = action.frame('314-look', id, () => motions[id]({ group,
      dt, period, elapsed: itemElapsed - beat, player: { x: player.px, y: player.py + 1.6, z: player.pz }
    }));
    if (done) { looked = true; action.endTrack('314-look'); }
  }
  return { pose };
}
