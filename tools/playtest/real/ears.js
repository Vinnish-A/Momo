// Attribute files to decoded buffers, but report only connected, started sources.
// No cue names, game objects, volume settings or filenames cross the interface.
(() => {
  const files = new WeakMap(), edges = new WeakMap(), active = new Map(), recent = [];
  const sounds = [
    [/rain_behind|rain_window/, '隔着一道门似的雨声'],
    [/rain|storm/, '雨声'], [/thunder/, '雷声'], [/drip/, '滴水声'],
    [/pen_scribble|scribbl/, '笔尖飞快划过纸面'], [/pen_roll/, '笔在桌面滚动'],
    [/(?:^|[^a-z])pen_|writ|pencil/, '笔尖摩擦声'], [/paper|page_/, '纸张响动'],
    [/door_pound_muffled/, '隔着门的闷响'], [/pound|door_knock|knock/, '敲门声'],
    [/tap|finger_desk/, '轻敲桌面'], [/deadbolt|unlock|key_|lock_/, '金属锁响'],
    [/mailbox/, '金属盒响动'], [/door_slam|slam_/, '砰的一声关门'],
    [/door_handle|door_rattle/, '门把手响动'], [/door_creak/, '门轴吱响'],
    [/creak/, '吱呀声'], [/barefoot/, '赤脚拍地声'], [/steps?_run/, '急促的脚步声'],
    [/step|walk/, '脚步声'], [/scream|shriek/, '尖叫声'], [/chuckle/, '低笑声'],
    [/breath|gasp/, '呼吸声'], [/cloth|rustl/, '布料窸窣声'], [/croak/, '喉咙里的咯咯声'],
    [/fluorescent|buzz|hum|ballast/, '电流嗡鸣'], [/click|tick|relay/, '咔哒声'],
    [/chicken|rooster/, '鸡叫声'], [/whisper|mutter/, '低语声'], [/voice|\/tts|^blob:/, '人声'],
    [/music|track_|bgm|piano/, '音乐'], [/tone|ambient|drone/, '低沉的背景声']
  ];
  function label(url) {
    if (!url) return '';
    const path = url.split('?')[0].toLowerCase();
    return sounds.find(([pattern])=>pattern.test(path))?.[1] || '短促的响动';
  }
  const read = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function(...args) {
    const b = await read.apply(this,args);
    files.set(b,this.url);
    return b;
  };
  const slice = ArrayBuffer.prototype.slice;
  ArrayBuffer.prototype.slice = function(...args) {
    const b = slice.apply(this,args);
    if (files.has(this)) files.set(b,files.get(this));
    return b;
  };
  const decode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function(b,ok,fail) {
    const file = files.get(b);
    if (!file) return decode.apply(this,arguments);
    const mark = buf=>{files.set(buf,file);return buf;};
    if (ok) return decode.call(this,b,buf=>ok(mark(buf)),fail);
    return decode.call(this,b).then(mark);
  };
  const proto = AudioNode.prototype, connect = proto.connect, disconnect = proto.disconnect;
  proto.connect = function(to,...args) {
    const out = connect.call(this,to,...args);
    if (!edges.has(this)) edges.set(this,new Set());
    edges.get(this).add(to);
    return out;
  };
  proto.disconnect = function(to) {
    const result = disconnect.apply(this,arguments);
    if (to instanceof AudioNode) edges.get(this)?.delete(to);
    else edges.delete(this);
    return result;
  };
  function channel(start) {
    const queue = [[start,0,1]], seen = new Set();
    for (const [n,pan,gain] of queue) {
      if (seen.has(n) || gain<0.0005) continue;
      seen.add(n);
      if (n instanceof AudioDestinationNode) return pan;
      for (const to of edges.get(n)||[]) {
        queue.push([to,n.pan?.value ?? n.positionX?.value ?? pan,
          // BiquadFilterNode 的 gain 是分贝，低通滤波器的 0 dB 不代表静音。
          gain*(n instanceof GainNode ? Math.abs(n.gain.value) : 1)]);
      }
    }
  }
  function sample(n) {
    const item=active.get(n);
    if (!item || n.context.state!=='running' || n.context.currentTime<item.at) return;
    const x=channel(n);
    if (x===undefined) return;
    const desc=(x<-.18?'左边':x>.18?'右边':'耳机里')+'，'+item.sound;
    if (item.last!==desc) {
      recent.push([performance.now(),desc]);
      if(recent.length>160)recent.shift();
      item.last=desc;
    }
    return desc;
  }
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(when=0) {
    const result=start.apply(this,arguments);
    const sound=label(files.get(this.buffer));
    if (sound && this.context instanceof AudioContext) {
      active.set(this,{at:when,sound});
      this.addEventListener('ended',()=>active.delete(this),{once:true});
      sample(this);
    }
    return result;
  };
  setInterval(()=>active.forEach((_,n)=>sample(n)),45);
  const media = new Set();
  document.addEventListener('playing', e=>media.add(e.target),true);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function(...args) {
    media.add(this);
    return play.apply(this,args);
  };
  window.heardNow=()=>{
    const live=new Set();
    active.forEach((_,n)=>{const s=sample(n);if(s)live.add(s);});
    for (const el of media) {
      if(el.ended || el.paused){media.delete(el);continue;}
      if(!el.muted && el.volume>0 && el.readyState>=2 && el.currentSrc)
        live.add('耳机里，'+label(el.currentSrc));
    }
    const past=recent.splice(0).filter(([t,s])=>performance.now()-t<20000&&!live.has(s));
    return {正在播放:[...live],刚才:[...new Set(past.map(([,s])=>s))]};
  };
})();
