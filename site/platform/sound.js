// 房间推流和门外是两条独立声道。前者跟随播放器，后者只受平台总静音影响。
const tracks={
  momo:[['/audio/sfx/real/rain_eaves_drips_loop.mp3',.44],['/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3',.37]],
  study:[['/audio/sfx/rain_daytime_courtyard_birds_chatter_loop.mp3',.34],['/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3',.45]],
  sing:[['/audio/music/now/hot_cocoa.mp3',.77],['/motions/fixtures/platform/humming.mp3',.91]],
  kitchen:[['/audio/games/ask/hot_oil_sizzle_or_soda_fizz.mp3',.26]],
  game:[['/audio/sfx/real/heavy_cart_rumble_concrete_roll.mp3',.17]]
};
const hits=['/audio/sfx/knock_hit_2.mp3','/audio/sfx/knock_hit_3.mp3','/audio/sfx/knock_hit_4.mp3',
  '/audio/sfx/real/door_pound_metal_1.mp3','/audio/sfx/real/door_pound_metal_2.mp3','/audio/sfx/real/door_pound_metal_4.mp3'];

function channel(ctx,dest,level=1){
  const g=ctx.createGain();g.gain.value=level;g.connect(dest);return g;
}
export class Mixer {
  constructor(){
    const c=this.ctx=new AudioContext();
    this.master=channel(c,c.destination);
    this.duck=channel(c,this.master);
    this.player=channel(c,this.duck,.8);
    this.door=channel(c,this.master);
    this.air=channel(c,this.player);
    this.performance=channel(c,this.air);
    this.voice=c.createAnalyser();this.voice.fftSize=1024;
    this.data=new Float32Array(1024);
    this.voice.connect(this.performance);
    this.cache=new Map();
    this.dropout=this.load('/audio/sfx/static_drop.mp3');
    this.sources=[];
    this.cuts=Promise.all(['/audio/sfx/real/finger_tap_soft_4.mp3','/audio/sfx/real/finger_tap_soft_6.mp3','/audio/sfx/pen_tap_1.mp3'].map(p=>this.load(p)));
    this.load(tracks.sing[1][0]).then(b=>{this.hum=b;});
    this.ready=Promise.all(hits.map(p=>this.load(p)));
  }
  load(path){
    if(!this.cache.has(path))this.cache.set(path,fetch(path).then(r=>{
      if(!r.ok)throw Error(path+' '+r.status);
      return r.arrayBuffer();
    }).then(b=>this.ctx.decodeAudioData(b)));
    return this.cache.get(path);
  }
  // 首页无声预览仍读人声轨的实际波形。
  preview(t){
    if(!this.hum)return 0;
    const samples=this.hum.getChannelData(0);
    const at=Math.floor(this.hum.sampleRate*((t+25)%this.hum.duration));
    let sum=0;
    for(let i=at;i<Math.min(samples.length,at+1024);i++)sum+=samples[i]*samples[i];
    return Math.min(1,Math.sqrt(sum/1024)*8);
  }
  level(){
    this.voice.getFloatTimeDomainData(this.data);
    let sum=0;
    for(const v of this.data)sum+=v*v;
    return Math.min(1,Math.sqrt(sum/this.data.length)*8);
  }
  async tune(room,seconds){
    const key=this.key=Symbol();
    for(const source of this.sources)source.stop();
    this.sources=[];
    this.engine=null;
    if(!room)return;
    const c=this.ctx;
    const buffers=await Promise.all(tracks[room].map(([path])=>this.load(path)));
    if(this.key!==key)return;
    const at=c.currentTime;
    const offset=seconds()+(room==='sing'?25:room==='study'?12:0);
    buffers.forEach((buffer,i)=>{
      const src=c.createBufferSource();
      src.buffer=buffer;src.loop=true;
      if(room==='sing')src.loopEnd=buffers[0].duration;
      const ambient=room==='kitchen' || (room==='study'&&i===0);
      const dest=room==='sing'&&i===1?this.voice:ambient?this.air:this.performance;
      src.connect(channel(c,dest,tracks[room][i][1]));
      src.start(at,offset%(src.loopEnd||buffer.duration));
      this.sources.push(src);
    });
    if(room==='game'){
      const engine=this.engine=c.createOscillator();
      engine.type='sawtooth';
      const f=c.createBiquadFilter();f.frequency.value=335;
      engine.frequency.value=96;
      engine.connect(f).connect(channel(c,this.performance,.078));
      engine.start();this.sources.push(engine);
    }
  }
  // 主播停唱或停笔时，门外和房间底噪仍然独立。断流才切掉整间的声音。
  async reject(room){
    const c=this.ctx, key=this.key;
    const gain = room==='sing' || room==='study' ? 0 : room==='game' ? .27 : 1;
    this.performance.gain.setTargetAtTime(gain,c.currentTime,room==='sing' ? .045 : .09);
    this.air.gain.setTargetAtTime(room==='offline'?0:1,c.currentTime,.012);
    if(room!=='offline')return;
    const buffer=await this.dropout;
    if(key!==this.key)return;
    const staticNoise=c.createBufferSource();
    staticNoise.buffer=buffer;
    staticNoise.connect(channel(c,this.player,.33));
    staticNoise.start(0,0,.42);
    this.sources.push(staticNoise);
  }
  update(t){
    const speed=212+27*Math.sin(.9*t)+9*Math.sin(1.8*t);
    this.engine?.frequency.setTargetAtTime(96*speed/210,this.ctx.currentTime,.085);
  }
  async chop(){
    const key=this.key, buffers=await this.cuts;
    if(this.key!==key)return;
    for(const buffer of [buffers[Math.floor(Math.random()*2)],buffers[2]]){
      const src=this.ctx.createBufferSource();
      src.buffer=buffer;
      src.playbackRate.value=(buffer===buffers[2]?1.65:1.15)+Math.random()*.17;
      src.connect(channel(this.ctx,this.air,.41));
      src.onended=()=>{this.sources=this.sources.filter(s=>s!==src);};
      this.sources.push(src);
      src.start();
    }
  }
  async leave(){
    const c=this.ctx;
    const group=this.group=channel(c,this.door);
    const start=c.currentTime;
    const sounds=await this.ready;
    let i=0;
    const strike=()=>{
      if(group!==this.group)return;
      const elapsed=c.currentTime-start;
      const near=Math.min(1,elapsed/16);
      const src=c.createBufferSource();
      src.buffer=sounds[(i%3)+(elapsed>=9?3:0)];
      const filter=c.createBiquadFilter();
      filter.frequency.value=780+near*7300;
      const pan=c.createStereoPanner();pan.pan.value=-.38+.27*near;
      src.connect(filter).connect(pan).connect(channel(c,group,.52+near*.77));
      src.start();
      const delay=[350,440,3650,385,1920,360,315,3900][i++%8];
      this.timer=setTimeout(strike,delay*(1-near*.36));
    };
    if(group===this.group)this.timer=setTimeout(strike,2100);
  }
  back(){
    clearTimeout(this.timer);
    this.group?.disconnect();
    this.group=null;
  }
}
