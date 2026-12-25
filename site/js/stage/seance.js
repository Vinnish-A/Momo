// 一支笔、一张纸、同桌原有的输入框。鼠标只提供抓取点，手和笔由 Motions 驱动。
import {Vector3, Raycaster, Plane} from 'three';
import {marks, seancePaper} from '/motions/fixtures/seance-paper.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const curve = t => .5 - .5 * Math.cos(Math.PI * clamp(t, 0, 1));
const point = (o, x, z) => new Vector3(o.x+x, o.y, o.z+z);

export async function takePen(stage, valid, signalWhileLoading) {
  const wood=new Image();
  wood.src=new URL('../../img/games/pbr/wood_table_worn_diff.jpg',import.meta.url).href;
  await Promise.all([wood.decode(),document.fonts.load('64px "WW Hand"', '在是否不'), WW.action.ready]);
  if (!valid()) return;
  const {rig, scene, camera, config, host} = stage;
  const player = host.closest('#player');
  const origin = new Vector3(-.022, config.notebook.top+.004, .365);
  const paper = seancePaper(scene, origin, config.desk, wood);
  const ray = new Raycaster(), plane = new Plane(new Vector3(0,1,0),-origin.y);
  const target = origin.clone(), tip = origin.clone(), cursor = origin.clone();
  const life = new AbortController(), signal = life.signal;
  const surface = document.createElement('div');
  surface.className = 'seance-surface';
  const glint = document.createElement('i');
  surface.append(glint);
  player.append(surface);
  player.classList.add('is-seance');
  let time=0, hand=null, stuck=false, held=false, moving=false, done=false, who=0;
  let pull=null, choose=null, armed=0, moved=false, ready=false;
  // 两股力共用笔尖。纸面有静摩擦，玩家压住时先蓄力，过了临界点才滑脱。
  const velocity=new Vector3(), force=new Vector3(), brace=new Vector3();
  let effort=0, slipping=0, rounds=0;
  const yes=point(origin,...marks['是']);
  function movePen(aim, dt, pressure) {
    const against=hand && moved && !stuck ? target.distanceTo(aim) : 0;
    const strain=clamp((against+tip.distanceTo(aim)*.45)/.1,0,1);
    control.strain+=(strain-control.strain)*(1-Math.exp(-dt*13));
    // 各帧率用同一个小步长积分，静止时不靠加噪声制造抖动。
    for(let left=dt;left>0;left-=1/120){
      const h=Math.min(left,1/120);
      force.subVectors(aim,tip).multiplyScalar(stuck?570:420);
      const stiction=stuck ? .45 : 1.45+pressure*3.4;
      if(velocity.lengthSq()<.0005 && force.length()<stiction){
        velocity.set(0,0); continue;
      }
      force.addScaledVector(velocity,stuck?-36:-24);
      if(velocity.lengthSq()>.0001)force.addScaledVector(velocity,-stiction*.54/velocity.length());
      velocity.addScaledVector(force,h).clampLength(0,slipping>0 ? .95 : .63);
      tip.addScaledVector(velocity,h);
    }
  }
  function snap(){
    slipping=.19;
    WW.audio.sfx('pen_tap',{gain:-3});
  }
  let resolveReady, regained;
  const contact = new Promise(resolve => { resolveReady=resolve; });
  function hit(e) {
    const rect=host.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    return ray.ray.intersectPlane(plane,cursor);
  }
  function drag(e) {
    if(!hit(e)) return;
    if(hand) {
      const distance=Math.hypot(e.clientX-hand.x,e.clientY-hand.y);
      // 抓住笔尾时保留握点偏移，移近纸上的字再让笔尖落到鼠标下。
      cursor.addScaledVector(hand.offset,1-curve(distance/60));
      if(distance>10)moved=true;
    }
    if(stuck){
      // 她松手后可以划出纸边。避开两侧的杯子和笔筒。
      target.x=clamp(cursor.x,origin.x-.218,origin.x+.212);
      target.z=clamp(cursor.z,origin.z-.125,origin.z+.258);
    } else {
      target.x=clamp(cursor.x,origin.x-.15,origin.x+.15);
      target.z=clamp(cursor.z,origin.z-.1,origin.z+.115);
    }
  }
  function up(e) {
    if(!hand || e.pointerId!==hand.id) return;
    if(e.type==='pointerup' && moved)drag(e);
    const deliberate = e.type==='pointerup' && moved && armed && choose;
    hand=null; moved=false; effort=0;
    surface.classList.remove('held');
    if(deliberate) {
      for(const [label,choice] of [['是','accept'],['否','refuse']]) {
        const end=point(origin,...marks[label]);
        if(target.distanceTo(end)>.039) continue;
        const answer=choose;
        choose=null; armed=0;
        draw(label,tip.distanceTo(end)>.045 ? .42 : .16).then(()=>{
          if(done)return;
          WW.audio.sfx('pen_tap');
          answer(choice);
        });
        return;
      }
    }
    if(!stuck) target.copy(origin);
  }
  surface.addEventListener('pointerdown',e=>{
    if(!ready || hand || e.button!==0 || !hit(e)) return;
    const nearCap = Math.hypot(e.clientX-glintX,e.clientY-glintY)<44;
    if(!nearCap && (Math.abs(cursor.x-origin.x)>.19 || Math.abs(cursor.z-origin.z)>.14))return;
    e.preventDefault();
    surface.setPointerCapture(e.pointerId);
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,offset:tip.clone().sub(cursor)};
    held=true; moved=false;
    surface.classList.add('held');
    WW.audio.sfx('pen_tap');
    target.copy(tip);
  },{signal});
  // 笔黏上鼠标后，划出纸边会经过同桌输入框，不能在这里丢掉轨迹。
  document.addEventListener('pointermove',e=>{
    if(hand ? hand.id===e.pointerId : stuck && e.pointerType==='mouse') drag(e);
  },{signal,capture:true});
  for(const evt of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(evt,up,{signal});
  let glintX=0, glintY=0;
  const control={
    open:false, look:false, strain:0,
    contact(){
      if(!ready) {ready=true; resolveReady(true);}
      if(regained) {
        WW.audio.sfx('paper_taut_snap_kick');
        stage.performer.emit('desk_bump_jolt',{amp:1.2});
        regained(); regained=null;
      }
    },
    ended:dispose,
    step(t){
      const dt=clamp(t-time,0,.08); time=t;
      paper.show(curve((t-.72)/.91));
      const cap=rig.pen.localToWorld(rig.penCapLocal.clone()).project(camera);
      const rect=host.getBoundingClientRect(), box=surface.getBoundingClientRect();
      glintX=rect.left+(cap.x+1)*rect.width/2;
      glintY=rect.top+(1-cap.y)*rect.height/2;
      glint.style.transform='translate('+(glintX-box.left)+'px,'+(glintY-box.top)+'px)';
      glint.hidden=!ready || !!hand || stuck || !!pull;
      const aim=target.clone();
      slipping=Math.max(0,slipping-dt);
      let pressure=0;
      if(pull) {
        const opposition=hand && moved ? clamp(target.distanceTo(pull.end)/.15,0,1) : 0;
        pull.elapsed+=dt/(1+opposition*.65);
        const u=pull.elapsed/pull.seconds;
        // 先试探，卡住，第一下抢到半路，玩家可以拉回来一截，再猛地压到答案上。
        const tug=pull.seconds>=.4;
        const strength=tug ? .17*curve(u/.2)+.49*curve((u-.32)/.15)
          - (.12+.2*opposition)*curve((u-.49)/.18)+(.46+.2*opposition)*curve((u-.74)/.16) : curve(u);
        if(tug && u>=.32 && !pull.hit){pull.hit=true;snap();}
        if(tug && u>=.74 && !pull.pinned){pull.pinned=true;snap();}
        pressure=opposition*(1-curve((u-.74)/.16));
        if(!hand)aim.copy(pull.from);
        aim.lerp(pull.end,strength);
        if(pull.ring && u>.93){
          const a=curve((u-.93)/.65)*Math.PI*2;
          aim.x+=.023*Math.sin(a);
          aim.z+=.017*(1-Math.cos(a));
        }
        if(u>=(pull.ring?1.67:1.23) && tip.distanceTo(pull.end)<.014){
          const finish=pull.resolve; pull=null; finish();
        }
      } else if(armed && !hand) {
        const age=t-armed;
        aim.lerp(yes,.31*curve(age/.33)+.57*curve((age-.84)/.29));
      } else if(hand && moved && !stuck){
        // 最后一问她只往「是」拽。往「否」顶住一会儿就能挣开，松手时以玩家指向为准。
        const oppose=armed ? clamp((target.x-yes.x)/.16,0,1) : clamp(target.distanceTo(origin)/.105,0,1);
        if(oppose<.12) effort=0;
        if(oppose>.12 && effort<1) {
          if(!effort)brace.copy(armed?yes:tip);
          effort=Math.min(1,effort+dt*(1.15+oppose*1.55));
          pressure=oppose*(1-curve((effort-.74)/.26));
          aim.lerp(brace,pressure*(.44+.34*curve((effort-.24)/.18)));
          if(effort===1)snap();
        }
      }
      if(stuck){
        const over=Math.max(Math.abs(aim.x-origin.x)-.18,aim.z-origin.z-.13);
        aim.y=origin.y-.014*curve(over/.018);
      }
      movePen(aim,dt,pressure);
      const ink=ready && (hand || stuck || pull || armed);
      const actual=rig.penTipWorld();
      if(ready)paper.contact(actual,rig._penW);
      paper.trace(ink ? actual : null);
      const writing=!!ink && velocity.lengthSq()>.0001;
      if(writing!==moving) { moving=writing; WW.audio.pen(writing); }
      return tip;
    }
  };
  function dispose(){
    if(done)return;
    done=true; life.abort(); surface.remove(); player.classList.remove('is-seance');
    paper.dispose(); resolveReady(false); regained?.(); pull?.resolve();
    stage.dolly('back',550);
    if(moving) WW.audio.pen(false);
  }
  function close(){
    if(done)return;
    stage.cancelClip('bixian_hold_pen');
    dispose();
  }
  function draw(label,seconds=.84){
    if(done)return Promise.resolve();
    const end=label==='edge'?point(origin,0,.116):label==='center'?origin:point(origin,...marks[label]);
    return new Promise(resolve=>{pull={from:tip.clone(),elapsed:0,end,seconds,resolve,ring:label==='在'};});
  }
  const play=WW.action.perform({id:'bixian_hold_pen',args:{control}});
  play.then(result=>{
    if(!done) {dispose(); stage.shot('stream');}
    if(result.error || result.busy) console.error('共握未能开始',result);
  });
  stage.dolly('seance',1450);
  WW.audio.sfx('page');
  signalWhileLoading?.addEventListener('abort',close,{once:true});
  const received=await contact;
  signalWhileLoading?.removeEventListener('abort',close);
  if(!received || !valid()){ close(); return; }
  return {
    close, draw,
    get held(){return held;},
    get rounds(){return rounds;},
    glance(on){control.look=on;},
    get active(){return !done;},
    async reply(kind){
      rounds++;
      control.look=false;
      const path=kind==='who' ? [['在'],['1','0','3','1'],['edge']][Math.min(who++,2)]
        : {identity:['否'],present:['在'],yes:['是'],no:['否'],here:['edge']}[kind];
      for(const mark of path) await draw(mark,path.length>1 ? .48 : 1.2);
      control.look=true;
    },
    release(){control.open=true; stuck=true; target.copy(tip);},
    reclaim(){
      stuck=false; control.open=false; target.copy(origin);
      return Promise.all([draw('center',.29),new Promise(resolve=>{regained=resolve;})]);
    },
    decide(fn){
      target.copy(origin); control.look=true; moved=false; effort=0; armed=time; choose=fn;
    },
  };
}
