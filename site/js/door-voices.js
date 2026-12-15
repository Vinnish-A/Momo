// 每次加载同一个音频包。浏览器在本地查找听过的原话，不把选句或私聊发给语音服务。
export function doorVoices(audio) {
  let track, spans, current;
  const ready = Promise.all([
    fetch('../data/door-replies.json').then(r => r.json()),
    fetch('../audio/sfx/door-replies.mp3').then(r => r.arrayBuffer()),
    audio.whenDecodedReady(),
  ]).then(async ([index, bytes]) => {
    if (!audio.ctx) return;
    track = await audio.ctx.decodeAudioData(bytes);
    spans = index;
  });
  const used = new Set();
  function play(exited, pan, distance) {
    if (!track || current || !audio.enabled || !exited.length) return;
    const log = window.WW.store.get('traces', {});
    const heard = (log.incoming || []).filter(m => exited.includes(m.from));
    const mine = (log.dm || []).filter(m => exited.includes(m.to));
    const line = [...heard.reverse(), ...mine.reverse()].find(m => Object.hasOwn(spans, m.text) && !used.has(m.text));
    if (!line) return;
    const [start, seconds] = spans[line.text], rate = track.sampleRate;
    const buf = audio.ctx.createBuffer(1, Math.floor(seconds * rate), rate);
    buf.copyToChannel(track.getChannelData(0).subarray(Math.round(start * rate), Math.round(start * rate) + buf.length), 0);
    audio.buffers.door_reply = buf;
    current = audio.playSample('door_reply', {
      delay: 0.35, gain: 0.62 - distance * 0.07, pan, wet: 0.28,
      filterFreq: 1180 - distance * 85, filterQ: 0.52,
    });
    if (current) {
      used.add(line.text);
      current.src.addEventListener('ended', () => { current = null; }, { once: true });
    }
  }
  function stop() { current?.src.stop(); }
  return { ready, play, stop };
}
