// 房间推流和门外是两条独立声道。前者跟随播放器，后者只受平台总静音影响。
const tracks={
  gunmu:[],
  lantern:[['/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3',.34]],
  vinyl:[['/audio/music/now/rainy_tuesday.mp3',.74]],
  tide:[['/audio/sfx/real/muffled_sub_rumble_underwater_drone_loop.mp3',.12]],
  momo:[['/audio/sfx/real/rain_eaves_drips_loop.mp3',.44],['/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3',.37]],
  asmr:[['/audio/sfx/real/rain_eaves_drips_loop.mp3',.18]],
  study:[['/audio/sfx/rain_daytime_courtyard_birds_chatter_loop.mp3',.34],['/audio/sfx/mechanical_pencil_writing_voice_at_head.mp3',.45]],
  sing:[['/audio/music/now/hot_cocoa.mp3',.77],['/motions/fixtures/platform/humming.mp3',.91]],
  kitchen:[['/audio/games/ask/hot_oil_sizzle_or_soda_fizz.mp3',.26]],
  game:[['/audio/sfx/real/heavy_cart_rumble_concrete_roll.mp3',.17]]
};
// 轮播画面不带原音轨，环境底声随频道切换，不影响独立的门外声道。
const ambience = [
  ['cat dog rabbit peak tennis hoops','rain_daytime_courtyard_birds_chatter_loop',.135],
  ['reef jelly','real/muffled_sub_rumble_underwater_drone_loop',.12],
  ['train street city board','real/heavy_cart_rumble_concrete_roll',.11],
  ['coffee clay robot moon','real/mains_hum_loop',.085],
  ['paint sketch','mechanical_pencil_writing_voice_at_head',.22],
  ['falls surf','heavy_rain_or_hvac_airflow_roar_loop',.22],
  ['fire','bed_campfire',.42],['keys','keys',.11],['rain','real/rain_eaves_drips_loop',.52],
];
for(const [ids,path,gain] of ambience)
  for(const id of ids.split(' '))tracks[id]=[['/audio/sfx/'+path+'.mp3',gain]];
tracks.wok=tracks.kitchen.slice();
const breath=[['/audio/sfx/real/breath_ear_slow_loop.mp3',.52]];
// 直播房间共用窗外雨声。轮播保留录制时的环境，滚木一直静音。
const rainPath='/audio/sfx/real/rain_eaves_drips_loop.mp3';
for(const room of ['sing','study','game','kitchen','lantern','vinyl','tide'])tracks[room].push([rainPath,room==='study'?.32:.12]);
const hits=['/audio/sfx/knock_hit_2.mp3','/audio/sfx/knock_hit_3.mp3','/audio/sfx/knock_hit_4.mp3',
  '/audio/sfx/real/door_pound_metal_1.mp3','/audio/sfx/real/door_pound_metal_2.mp3','/audio/sfx/real/door_pound_metal_4.mp3'];

function channel(ctx,dest,level=1){
  const g=ctx.createGain();g.gain.value=level;g.connect(dest);return g;
}
// 把两段布料的细擦声分成短片，错开接缝，得到不会随每次往返重复的刷毛底声。
// 音量和高频随毛刷与网罩的实际接触面积变化，离开网罩就收声。
function brushTexture(ctx, takes) {
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.floor(rate*4.73),rate);
  const out=buffer.getChannelData(0);
  for(let at=0;at<out.length;at+=Math.round(rate*.035)){
    const samples=takes[Math.floor(Math.random()*takes.length)].getChannelData(0);
    const n=Math.floor(rate*(.095+Math.random()*.16));
    const speed=.58+Math.random()*.46;
    const start=Math.floor(Math.random()*(samples.length-n*speed-1));
    let power=0;
    for(let i=0;i<n;i+=8)power+=samples[start+Math.floor(i*speed)]**2;
    const gain=.053/Math.sqrt(.001+power*8/n);
    for(let i=0;i<n;i++){
      const x=start+i*speed,j=Math.floor(x);
      const sample=samples[j]+(samples[j+1]-samples[j])*(x-j);
      out[(at+i)%out.length]+=gain*sample*(.5-.5*Math.cos(2*Math.PI*i/n));
    }
  }
  // 原始布料声里偶有大响和空隙。沿循环两侧一起估计能量，避免某一边忽然轻下去。
  const power=new Float32Array(out.length);
  const half=Math.round(rate*.075);
  let sum=0;
  for(let i=-half;i<out.length+half;i++){
    sum+=out[(i+out.length)%out.length]**2;
    if(i>=half){
      sum-=out[(i-2*half+out.length)%out.length]**2;
      power[i-half]=sum/(2*half);
    }
  }
  for(let i=0;i<out.length;i++){
    const trimmed=out[i]*.071/Math.sqrt(.0004+power[i]);
    out[i]=.44*Math.tanh(trimmed/.44);
  }
  return buffer;
}

// 近耳保留细节，远耳稍晚、稍暗。画面左边始终对应耳机左声道。
function ear(ctx,dest,side,texture,offset,sources) {
  const input=ctx.createGain();
  const direct=ctx.createStereoPanner();
  direct.pan.value=side;
  input.connect(direct).connect(dest);
  const delay=ctx.createDelay(.01), shade=ctx.createBiquadFilter(), far=ctx.createStereoPanner();
  delay.delayTime.value=.00054;
  shade.frequency.value=2150;
  far.pan.value=-side;
  input.connect(delay).connect(shade).connect(far).connect(channel(ctx,dest,.24));
  const source=ctx.createBufferSource(),high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter();
  source.buffer=texture;
  source.loop=true;
  high.type='highpass';
  high.frequency.value=110;
  const level=channel(ctx,input,0);
  source.connect(high).connect(low).connect(level);
  source.start(0,offset%texture.duration);
  sources.push(source);
  return {
    rub(pressure){
      const t=ctx.currentTime;
      low.frequency.setTargetAtTime(2300+4600*pressure,t,.045);
      const gain=level.gain;
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(.98*pressure,t,.026);
      // 窗口被最小化、渲染停帧时，最后一帧不能让刷子一直响。
      gain.setTargetAtTime(0,t+.095,.05);
    },
    tap(buffer){
      const hit=ctx.createBufferSource();
      hit.buffer=buffer;
      hit.playbackRate.value=.88+Math.random()*.14;
      hit.connect(channel(ctx,input,.26));
      sources.push(hit);
      hit.onended=()=>{const index=sources.indexOf(hit); if(index>=0)sources.splice(index,1);};
      hit.start();
    }
  };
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
    this.rain=channel(c,this.air,.78);
    this.courtyard=channel(c,this.air);
    this.voice=c.createAnalyser();this.voice.fftSize=1024;
    this.data=new Float32Array(1024);
    this.voice.connect(this.performance);
    this.cache=new Map();
    this.dropout=this.load('/audio/sfx/static_drop.mp3');
    this.sources=[];
    this.cuts=Promise.all(['/audio/sfx/real/finger_tap_soft_4.mp3','/audio/sfx/real/finger_tap_soft_6.mp3','/audio/sfx/pen_tap_1.mp3'].map(p=>this.load(p)));
    this.load(tracks.sing[1][0]).then(b=>{this.hum=b;});
    this.load(tracks.vinyl[0][0]).then(b=>{this.record=b;});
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
  preview(t,id='sing'){
    const track=id==='sing'?this.hum:id==='vinyl'?this.record:null;
    if(!track)return 0;
    const samples=track.getChannelData(0);
    const at=Math.floor(track.sampleRate*((t+(id==='sing'?25:0))%track.duration));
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
  async earSounds(){
    const [a,b,...taps]=await Promise.all([
      '/audio/sfx/cloth_linen_rustle_1.mp3','/audio/sfx/cloth_linen_rustle_2.mp3',
      '/audio/sfx/real/finger_tap_soft_1.mp3','/audio/sfx/real/finger_tap_soft_3.mp3',
      '/audio/sfx/real/finger_tap_soft_4.mp3','/audio/sfx/real/finger_tap_soft_5.mp3',
    ].map(path=>this.load(path)));
    return {texture:brushTexture(this.ctx,[a,b]),taps};
  }
  listen({left,right,tap}){
    const pair=this.ears;
    if(!pair)return;
    pair.left.rub(left);
    pair.right.rub(right);
    if(tap){
      const mic=tap<0?pair.left:pair.right;
      mic.tap(pair.taps[pair.count++%pair.taps.length]);
    }
  }
  weather({dark,rain,held}){
    const level=held?0:rain;
    if(this.rainLevel===level && this.dark===dark)return;
    this.rainLevel=level;
    this.dark=dark;
    const t=this.ctx.currentTime;
    this.rain.gain.setTargetAtTime(level,t,.1);
    this.courtyard.gain.setTargetAtTime(level*Math.max(0,1-dark*1.7),t,.2);
  }
  async tune(room,seconds,staring=false){
    const key=this.key=Symbol();
    for(const source of this.sources)source.stop();
    this.sources=[];
    this.engine=null;
    this.ears=null;
    if(!room)return;
    const c=this.ctx;
    const audio=staring ? (room==='asmr'?breath:[]) : tracks[room];
    const [buffers,earSounds]=await Promise.all([
      Promise.all(audio.map(([path])=>this.load(path))),
      !staring && room==='asmr' ? (this.asmr??=this.earSounds()) : null,
    ]);
    if(this.key!==key)return;
    const at=c.currentTime;
    const offset=seconds()+(room==='sing'?25:room==='study'?12:0);
    buffers.forEach((buffer,i)=>{
      const src=c.createBufferSource();
      src.buffer=buffer;src.loop=true;
      if(room==='sing' && i<2)src.loopEnd=buffers[0].duration;
      let dest=this.performance;
      if(audio[i][0]===rainPath && room!=='rain')dest=this.rain;
      else if(room==='study' && i===0)dest=this.courtyard;
      else if(room==='kitchen')dest=this.air;
      else if(room==='sing' && i===1 || room==='vinyl' && i===0)dest=this.voice;
      src.connect(channel(c,dest,audio[i][1]));
      src.start(at,offset%(src.loopEnd||buffer.duration));
      this.sources.push(src);
    });
    if(earSounds){
      const {texture,taps}=earSounds;
      this.ears={
        left:ear(c,this.performance,-1,texture,offset,this.sources),
        right:ear(c,this.performance,1,texture,offset+1.83,this.sources),
        taps,count:0,
      };
    }
    if(!staring && room==='game'){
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
    const gain = room==='sing' || room==='study' || room==='asmr' ? 0 : room==='game' ? .27 : 1;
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
      src.onended=()=>{const index=this.sources.indexOf(src);if(index>=0)this.sources.splice(index,1);};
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
      this.timer=parent.WW.clock.later(strike,delay*(1-near*.36));
    };
    if(group===this.group)this.timer=parent.WW.clock.later(strike,2100);
  }
  back(){
    parent.WW.clock.cancel(this.timer);
    this.group?.disconnect();
    this.group=null;
  }
}
