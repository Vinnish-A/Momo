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
