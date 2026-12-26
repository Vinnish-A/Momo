export function ambience() {
  let ctx, rain, keys, pen;
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    ctx = new AudioContext();
    function loop(name, volume) {
      const audio = new Audio('/audio/sfx/' + name + '.mp3');
      audio.loop = true;
      audio.preservesPitch = false;
      audio.volume = volume;
      audio.play();
      return audio;
    }
    rain = loop('rain_window', 0.18);
    keys = loop('keys', 0);
    fetch('/audio/sfx/pencil_glide_1.mp3')
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => (pen = b));
  }
  let last = 0;
  function scratch() {
    if (!pen || ctx.currentTime - last < 0.08) return;
    last = ctx.currentTime;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = pen;
    source.playbackRate.value = 0.92 + Math.random() * 0.25;
    gain.gain.value = 0.16;
    source.connect(gain).connect(ctx.destination);
    source.start();
  }
  function mix(rate, typing) {
    if (!ctx) return;
    const speed = 0.5 + rate * 0.5;
    if (Math.abs(rain.playbackRate - speed) > 0.01) rain.playbackRate = keys.playbackRate = speed;
    keys.volume = typing ? 0.085 : 0;
  }
  return { unlock, mix, scratch };
}
