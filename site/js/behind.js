// 被踢出去以后门外的她（第五幕正文「被踢出去以后」）：敲门、拍门、安静，黑屏的右上角慢慢映出她的脸，扑上来。
// 哪一次从哪儿演起归 outside.js；她的动作归 Motions 的 wraith.js，这里只管门声、灯光、她站在哪。
// 筒子楼里被她抓死也是这张脸：grab。
import * as THREE from 'three';
import { towerWraith } from './games/vr/tongzilou-wraith.js';
import { grabBeats, grabClip, caughtHand } from '/motions/motions/wraith-grab.js';
import { driveWraith } from '/motions/motions/wraith.js';

const { WW } = window;
const DOOR = { x: -0.7, y: 0, z: 1.3 };
const FAR = 1.15;            // 她离玩家（镜头）多远，米
const ease = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const wait = (ms, signal) => new Promise((resolve, reject) => {
  signal.throwIfAborted();
  const stop = () => { WW.clock.cancel(id); reject(signal.reason); };
  const id = WW.clock.later(() => { signal.removeEventListener('abort', stop); resolve(); }, ms);
  signal.addEventListener('abort', stop, { once: true });
});

// driveWraith 认的骨架接口：骨头短名、绑定姿势、按她自己的坐标转
export function skeleton(vrm) {
  const names = {};
  for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']) names[n] = n;
  const limbs = { shoulder: 'Shoulder', upperArm: 'UpperArm', lowerArm: 'LowerArm', hand: 'Hand', upperLeg: 'UpperLeg',
    lowerLeg: 'LowerLeg', foot: 'Foot', thumb1: 'ThumbMetacarpal', thumb2: 'ThumbProximal' };
  for (const [short, long] of [['index', 'Index'], ['mid', 'Middle'], ['ring', 'Ring'], ['little', 'Little']]) {
    limbs[short + '1'] = long + 'Proximal'; limbs[short + '2'] = long + 'Intermediate';
  }
  for (const [short, long] of Object.entries(limbs)) { names[short + 'L'] = 'left' + long; names[short + 'R'] = 'right' + long; }
  vrm.scene.updateMatrixWorld(true);
  const boneIndexByName = {}, bones = [], rest = [], restPos = [], worldRestQuats = [];
  for (const [short, long] of Object.entries(names)) {
    const bone = vrm.humanoid.getRawBoneNode(long);
    boneIndexByName[short] = bones.length;
    bones.push(bone); rest.push(bone.quaternion.clone()); restPos.push(bone.position.clone());
    worldRestQuats.push(bone.getWorldQuaternion(new THREE.Quaternion()));
  }
  const turn = new THREE.Quaternion(), euler = new THREE.Euler();
  return {
    modelPivot: vrm.scene, bones, boneIndexByName, restPos, worldRestQuats,
    setBoneCharEuler(name, x, y, z) {
      const i = boneIndexByName[name];
      if (i === undefined) return;      // 头发由模型自己的弹簧骨带
      turn.setFromEuler(euler.set(x, y, z));
      bones[i].quaternion.copy(rest[i]).multiply(worldRestQuats[i].clone().invert().multiply(turn).multiply(worldRestQuats[i]));
    },
    setFacialHorrorMorph(whisper, jaw) {
      vrm.expressionManager.setValue('wraithWhisper', whisper);
      vrm.expressionManager.setValue('wraithRattle', jaw);
    },
  };
}

export async function createDoorActor(audio=WW.audio,penArm) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.5), 2));      // 发丝比一个像素还细，低分屏上多采一点
  renderer.setClearColor(0x000000);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 6);
  const actor=towerWraith();
  await actor.ready();
  const rig=actor.rig, focus=rig.pursuer.head.focus;
  scene.add(rig.root);
  // 屏幕黑着，只有脸上落着一点冷光：从斜下方来，眼窝和头发底下留着黑，肩膀往下就看不见了
  const LOW = new THREE.Vector3(-0.42, 0.95, 1.1), FACE = new THREE.Vector3(0, 1.5, 0.05);
  const spot = (color, angle, x, y, z) => {
    const l = new THREE.SpotLight(color, 0, 0, angle, 1, 0);
    l.position.set(x, y, z); l.target.position.copy(FACE); scene.add(l, l.target);
    return l;
  };
  const low = spot(0xa9bccb, 0.17, ...LOW), rim = spot(0x6f8496, 0.2, 0.8, 2.0, -0.55);

  const fill=new THREE.PointLight(0xb8ced9,0,1.1,0);
  scene.add(fill);
  const monster = { x: 0, y: 0, z: 0, speed: 0, mode: 'away', gaze: 0 };
  const state = { monster, px: 0, py: 0, pz: FAR };
  const now = new THREE.Vector3();
  let clock = 0, light = 0, loom = 0, rush = 0, push = 1, jolt = 0;    // loom：越过你肩膀凑上来 0→1，更大也更亮；rush：从角上来到正中 0→1；push：到了跟前还在往前冲多少倍；jolt：抖得多厉害
  function pose(dt) {
    clock += dt;
    const z = FAR - rush * 0.24;
    camera.position.set(0, 1.44-.094*rush, z);
    Object.assign(state, { py: camera.position.y - 1.6, pz: z });
    driveWraith(WW.action, rig, state, dt, clock, monster.mode === 'chase' ? z : 9);
    rig.root.updateMatrixWorld(true);
  }
  let backdrop;
  const aim=new THREE.Vector3(), origin=new THREE.Vector3(), target=new THREE.Vector3();
  const turn=new THREE.Quaternion(), axis=new THREE.Euler(0,0,0,'YXZ');
  function frameFace(distance,roll,up,blend,x=0,y=-.025){
    const s=rig.ch.modelPivot.scale.y;
    target.copy(now).addScaledVector(aim.set(x,y,0),s);
    camera.position.lerp(origin.set(target.x,target.y-Math.sin(up)*distance*s,target.z+Math.cos(up)*distance*s),blend);
    camera.quaternion.slerp(turn.setFromEuler(axis.set(up,0,roll,'YXZ')),blend);
  }
  // 在她的坐标系里收短两个人的间距。楼道相机另加她追上的路程，保留玩家被撞出去的方向。
  function impactView({dive,rear,elapsed:t,join}){
    const {position,quaternion,power,side}=dive;
    const mix=THREE.MathUtils.lerp;
    const weight=.7+.3*power;
    const beat=(a,b)=>ease(t,a,b);
    const pulse=(a,b,c)=>beat(a,b)*(1-beat(b,c));
    // 背扑先让手臂从肩外绕过来，第二步后才贴到她胸前，头发留在耳侧。
    const rush=rear ? .66*beat(0,.30)+.34*beat(.20,.78) : beat(0,.35);
    const press=rear ? beat(.055,.43) : beat(.008,.305);
    const advance=rear ? .31*beat(0,.21)+.23*beat(.21,.44) : .27*beat(0,.28);
    // 保持进入原处决那一刻的位移，之后的扭颈、后仰仍由原镜头带动。
    if(join<1 || !dive.advance){
      dive.advance??=new THREE.Vector3();
      dive.advance.set((position.x-camera.position.x)*join,0,
        (position.z-camera.position.z)*rush+weight*advance);
    }
    if(join===1)return;
    const first=rear ? pulse(.015,.21,.34) : pulse(0,.084,.246);
    const second=rear ? pulse(.32,.44,.66) : pulse(.12,.29,.61);
    // 背扑第一步先从她脸侧错开，给第二步转入怀里留出空间。
    const cheek=rear ? .044*pulse(.09,.235,.38)+.076*pulse(.17,.40,.75) : 0;
    camera.position.x=mix(position.x,camera.position.x,join)+weight*(.047*first-.038*second)+cheek;
    camera.position.y=mix(position.y,camera.position.y,press)+weight*(
      rear ? -.106*first-.086*second : .029*first-.059*second);
    camera.position.z=mix(position.z,camera.position.z,rush);
    camera.quaternion.slerp(quaternion,1-press);
    // 正面被撞得先仰头再低头看手。背面先向前栽，两次着脚分别卸力。
    const pitch=rear ? -.31*first-.235*second : .111*first-.046*second;
    const roll=rear ? .124*first-.108*second : -.13*first+.091*second;
    camera.quaternion.multiply(turn.setFromEuler(axis.set(pitch*weight,
      -.13*side*(first+second),roll*weight,'YXZ')));
    camera.fov=mix(dive.fov,camera.fov,join)+weight*(5*first+2*second);
  }

  // 只能在被拉近、被搂住时转一点头。手还扣着，扭颈或突脸后不再接受偏转。
  const resistance=new THREE.Vector2();
  function struggle(event){
    if(event.pointerType!=='mouse')return;
    resistance.x=THREE.MathUtils.clamp(resistance.x-event.movementX*.002,-.17,.17);
    resistance.y=THREE.MathUtils.clamp(resistance.y-event.movementY*.002,-.095,.095);
  }
  // 只在硬切那一帧以头骨正面定镜。之后镜头不再追着眼睛走，保留真实的撞近和颈侧抽动。
  const fixedEye=new THREE.Vector3(),fixedLook=new THREE.Quaternion();
  function stare(shot){
    if(shot.first){
      focus.getWorldQuaternion(fixedLook);
      fixedEye.set(0,-.024,.14).multiplyScalar(rig.ch.modelPivot.scale.y)
        .applyQuaternion(fixedLook).add(now);
    }
    camera.position.copy(fixedEye);
    camera.quaternion.copy(fixedLook);
    camera.fov=37.5;
  }
  function drawGrab(w,h){
    const g=monster.grip;
    const {t,rear,wrap,tilt,slam,close}=g;
    const s=rig.ch.modelPivot.scale.y;
    const mix=THREE.MathUtils.lerp;
    const fit=Math.max(1,.94*h/w);
    const kick=Math.exp(-t*13)*Math.sin(t*46);
    if(slam)stare(g);
    else if(rear){
      const {lean,hold,twist,slump,bend}=g;
      // 视线沿肩头被扳向她，颈响后仰在她怀里。机位不脱离胸前，也没有落地反弹。
      camera.position.set(.025+.022*wrap+.018*twist-.072*slump,
        1.46-.036*wrap-.016*hold-.08*twist-.15*slump,
        .224+.057*hold+.07*twist+.024*slump).multiplyScalar(s);
      camera.rotation.set(-.314-.085*wrap+.006*lean+.69*twist,
        Math.PI-.07*wrap-1.78*lean-1.11*twist,
        -.14*wrap+.21*hold+1.17*twist,'YXZ');
      frameFace(.282-.032*bend,1.06-.51*bend,.636+.105*bend,slump,-.005,-.026);
      camera.fov=68-9*slump-12*bend;
    }else{
      const {pull,raise}=g;
      camera.position.set(.028-.021*wrap-.073*pull,1.417-.15*pull,.826-.182*pull).multiplyScalar(s);
      camera.rotation.set(-.60-.074*pull-.124*kick,-.184+.183*pull,-.07+.24*pull+.084*kick,'YXZ');
      frameFace(.35-.042*tilt,-.05+.023*tilt,.107,raise);
      camera.fov=51-17*raise-2*tilt;
    }
    camera.fov=2*Math.atan(Math.tan(camera.fov*Math.PI/360)*fit)*180/Math.PI;
    if(g.dive)impactView(g);
    const freedom=ease(g.elapsed,.07,.24)*(1-(rear?g.twist:slam));
    camera.quaternion.multiply(turn.setFromEuler(axis.set(
      resistance.y*freedom,resistance.x*freedom,-.32*resistance.x*freedom,'YXZ')));
    camera.aspect=w/h;
    camera.near=.012;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    caughtHand(penArm,rig,g,g.dive?.left,camera);
    backdrop?.(camera,g);
    const lit=rear?1-g.lean:1-g.raise;
    fill.position.set(.036*s,1.58*s,.27*s);
    fill.intensity=lit*1.47;
    const near=rear ? g.slump : g.raise;
    low.position.set(now.x-s*.157,now.y+s*(-.245+.105*near-(rear?.085*g.slump:0)),now.z+s*(.448-(rear?.058*g.slump:0)));
    low.intensity=4.2-.85*near-1.88*tilt;
    if(rear)low.intensity+=1.45*g.lean*(1-g.twist);
    rim.color.setHex(0xd8ab83);
    rim.position.set(now.x+.37*s,now.y+.44*s,now.z-.49*s);
    rim.intensity=3.42-1.64*near-.64*tilt;
    low.target.position.copy(now);
    low.target.position.y-=s*(1-near)*.24;
    low.angle=1.22-.57*near;
    if(slam){
      // 狭窄的近轴冷光让两眼都露出来，侧后方不再给头发和肩膀勾边。
      low.position.set(-.04,-.143,.083).applyQuaternion(fixedLook).add(fixedEye);
      low.target.position.set(0,.012,-.14).applyQuaternion(fixedLook).add(fixedEye);
      low.angle=.50;
      low.intensity=4.93-.67*close;
      rim.intensity=0;
      fill.position.set(.045,.03,.06).applyQuaternion(fixedLook).add(fixedEye);
      fill.intensity=.41;
    }
    if(g.dive){
      const lightUp=ease(g.elapsed,0,.21);
      low.intensity*=mix(.25,1,lightUp);
      fill.intensity*=mix(.34,1,lightUp);
      rim.intensity*=mix(.15,1,lightUp);
    }
  }
  function draw() {
    const { z } = camera.position;
    // 取原配双眼中心的实际位置。急扑时从右上角移到画面正中，适配横屏及竖屏。
    const w = innerWidth, h = innerHeight, face = Math.min(h * 0.33, w * 0.56) * (1 + 0.45 * loom);
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
    focus.getWorldPosition(now);
    if(monster.grip)drawGrab(w,h);
    else {
      fill.intensity=0;
      drawDoor(w,h,z,face);
      low.target.position.copy(now);
      low.angle=Math.atan2(.213,low.position.distanceTo(now));
    }
    low.target.updateMatrixWorld();
    rim.target.position.copy(now);
    rim.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  function drawDoor(w,h,z,face){
    camera.quaternion.identity();
    camera.near=.05;
    rim.color.setHex(0x6f8496);
    rim.position.set(.8,2,-.55);
    const at = (from, to) => from + (to - from) * rush;
    const k = at(face/.25, Math.min(h*7.45,w*6.25)*push);
    const px = k*(z-now.z);
    camera.aspect = w/h;
    camera.fov = 2*Math.atan(h/2/px)*180/Math.PI;
    const cx=w-face*(.62-.1*loom)-w*.05, cy=face*.62+h*.03;
    const shake=()=>(Math.random()-.5)*jolt*Math.min(w,h);
    camera.setViewOffset(w,h,w/2-at(cx,w/2)+now.x*k+shake(),
      h/2-at(cy,h/2)-(now.y-camera.position.y-.022*rush)*k+shake(),w,h);
    low.position.copy(LOW).lerp(camera.position,rush);
    low.position.y-=rush*.115;
    low.position.x-=rush*.082;
    low.intensity=light*(2.65+1.7*loom+1.2*rush*(1-loom));
    rim.intensity=light*(1.25+.92*loom);
  }
  // 贴图和着色器现在就送进显卡，头发先垂好
  light = 1; monster.gaze = 0.65;
  pose(1 / 30);
  const handParent=penArm?.parent;
  function mountHand(){
    const saved=[penArm.position.clone(),penArm.quaternion.clone(),penArm.visible];
    scene.add(penArm);
    return ()=>{
      handParent.add(penArm);
      penArm.position.copy(saved[0]);
      penArm.quaternion.copy(saved[1]);
      penArm.visible=saved[2];
    };
  }
  await renderer.compileAsync(scene, camera);
  rig.deferSurface=true;
  for (let i = 0; i < 12; i++) pose(1 / 30);
  rig.deferSurface=false;
  pose(1 / 30);
  draw();

  // 扑到跟前那几帧也先画一遍：嘴里、贴脸的贴图头一次上屏要卡一下
  monster.mode = 'chase';
  for (const k of [0.5, 1]) { rush = k; pose(1 / 30); draw(); }

  // 真正绘出持笔手和衣袖。只编译材质不会上传首次用到的贴图和骨架。
  // 在未挂载的画布里取样，不启动抓获动作或声音。
  if(penArm){
    const restore=mountHand();
    try {
      renderer.setClearAlpha(0);
      for(const rear of [true,false]){
        monster.grip=grabBeats(0,rear);
        draw();
      }
    } finally {
      monster.grip=null;
      renderer.setClearAlpha(1);
      restore();
    }
  }

  // hitch：卡一下最多算多少秒。扑脸不能让卡顿吃掉
  const run = (signal, seconds, step, hitch = Infinity, impact, presented, cut=Infinity) => new Promise((resolve, reject) => {
    signal.throwIfAborted();
    let t = 0, last = WW.clock.gameNow(), id;
    const stop = () => { cancelAnimationFrame(id); reject(signal.reason); };
    signal.addEventListener('abort', stop, { once: true });
    (function tick() {
      const now = WW.clock.gameNow();
      const dt = Math.max(0, now - last) / 1000; last = now;
      const next=t+Math.min(hitch,dt);
      // 低帧率跨过硬切点时，仍把对视的首帧完整画出来，重音也在这一帧落下。
      t=t<cut && next>=cut ? cut : next;
      // 终点那次动画帧直接撤画。画完就拆掉的帧不会呈现，反而拖晚了断音。
      if (t>=seconds && rush===1 && !impact) {
        signal.removeEventListener('abort',stop);
        resolve();
        return;
      }
      step(t);
      if(impact && rush>=1){ impact(); impact=null; }
      pose(Math.min(0.05, dt)); draw();
      presented?.(t);
      if (t < seconds) id = requestAnimationFrame(tick);
      else { signal.removeEventListener('abort', stop); resolve(); }
    })();
  });
  const start = () => { Object.assign(monster, { mode: 'away', gaze: 0 }); rig.initialized = false; light = loom = rush = jolt = 0; push = 1; armed = false;
    // 上一次的姿势会把长头发甩出去：回到原位，趁黑垂好
    pose(0);
    draw();
  };
  // 张着嘴等在黑里，要扑的那一帧直接画
  let armed = false;
  const arm = () => {
    start();
    monster.mode = 'chase';
    rig.deferSurface=true;
    for (let i=0;i<11;i++) pose(1/30);
    rig.deferSurface=false;
    pose(1/30);
    armed=true;
  };
  arm();
  const leave = () => { armed=false; canvas.remove(); WW.action.endTrack('wraith'); };
  return {
    // 从看不见到最清楚用 seconds 秒，at 是已经过去的
    dismiss:leave,
    async show(root, signal, seconds, at) {
      start();
      root.prepend(canvas);
      try {
        await run(signal, seconds - at, (t) => { const k = Math.min(1, (at + t) / seconds); light = k ** 1.7; loom = ease(k, 0.55, 1); monster.gaze = 0.2 + 0.8 * ease(k, 0.3, .96); });
      } catch (error) { if (signal.reason !== 'lunge') leave(); throw error; }
    },
    // 扑到满屏的那一帧和尖啸同时到，还在往前冲就断。她已经在角上就从角上来，不然直接从黑里来
    async lunge(root, signal, door) {
      const there = canvas.isConnected, full = there || door ? 0.2 : 0.1;
      monster.mode = 'chase';
      if (!there) { if (!armed) arm(); root.prepend(canvas); }
      const sounds=[];
      const hit=()=>{
        sounds.push(audio?.sfx('kick_shriek',{gain:WW.safeMode ? -8 : 0}));
        if(door)sounds.push(audio?.sfx('pound_heavy',{gain:5}));
      };
      if(door)sounds.push(audio?.sfx('door_burst',{delay:Math.max(0,full-.1-audio.lag()),gain:4}));
      try {
        await run(signal, 1.05, (t) => {
          jolt = t < full ? 0 : door ? 0.012 + 0.03 * Math.max(0, 1 - t / 0.5) : 0.012;
          rush = there ? ease(t, 0.05, full) : 0.3 + 0.7 * Math.min(1, t / full);
          push = 1 + Math.max(0, t - full) * 0.35;
          light = there ? 1 : Math.min(1, 0.25 + 0.75 * t / full);
        }, 0.1, hit);
      } finally {
        for(const sound of sounds)sound?.stop();
        leave();
      }
    },
    // 楼内的手和笔仍由同一套第一人称骨架绘制，和她的手放在同一个深度缓冲里。
    async grab(root, signal, {rear=false, dive=null, room, cue, black}={}) {
      signal.throwIfAborted();
      const clip=grabClip(rear,dive);
      const leftParent=dive?.left.parent;
      if(dive)scene.add(dive.left);
      const restore=mountHand();
      let next=0;
      rig.initialized=false;
      backdrop=room;
      resistance.set(0,0);
      if(room)window.addEventListener('pointermove',struggle);
      let previous=0;
      renderer.setClearAlpha(0);
      root.prepend(canvas);
      rush=light=1;
      try {
        await run(signal,clip.duration,t=>{
          resistance.multiplyScalar(Math.exp(-4*(t-previous)));
          previous=t;
          monster.grip=grabBeats(t,rear,dive);
        },.057,null,t=>{
          while(next<clip.cues.length && t>=clip.cues[next][0]){
            cue?.(clip.cues[next][1]);
            next++;
          }
        },clip.cues.at(-1)[0]);
      } finally {
        restore();
        if(dive){
          leftParent.add(dive.left);
          dive.hands.restore();
        }
        monster.grip=null;
        window.removeEventListener('pointermove',struggle);
        resistance.set(0,0);
        backdrop=null;
        renderer.setClearAlpha(1);
        black?.();
        leave();
      }
    },
    dispose() { actor.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

let ready;
export const prepare = penArm => (ready ||= createDoorActor(WW.audio,penArm));

export async function release() {
  const her = ready;
  ready = null;
  (await her)?.dispose();
}

// 门声整段先排在声音的时钟上，页面卡一下也不会乱拍；断掉时不留尾音
async function door(signal, hits, seconds) {
  const playing = hits.map(([at, name, gain, rate]) => WW.audio.sfx(name, { pos: DOOR, gain, rate, delay: at }));
  try { await wait(seconds * 1000, signal); }
  finally { for (const sound of playing) sound?.stop(); }
}

// 第一次先安静两秒，敲三组三下，再拍门。第二次直接拍门。最后一秒门声停下来，接八秒显脸。
export async function approach(root, signal, n, until) {
  signal.throwIfAborted();
  const left = (until - WW.clock.gameNow()) / 1000;
  const hits = [];
  const hit = (remaining, ...sound) => {
    if (left >= remaining) hits.push([left - remaining, ...sound]);
  };
  if (n === 1) {
    for (let group = 0; group < 3; group++) {
      for (let i = 0; i < 3; i++) hit(28 - group * 3 - i * 0.62, 'corridor_iron_knock', 1, 1);
    }
  }
  if (n < 3) {
    const span = n === 1 ? 10 : 6;
    for (let at = 0; at < span;) {
      const k = at / span;
      hit(9 + span - at, 'pound_heavy', -3 + 8 * k, 1.03 - 0.1 * k);
      at += 0.82 - 0.52 * k;
    }
  }
  if (left > 8) await door(signal, hits, left - 8);
  const her = await prepare();
  signal.throwIfAborted();
  const seconds = (until - WW.clock.gameNow()) / 1000;
  if (seconds > 0) await her.show(root, signal, 8, 8 - seconds);
}

export async function lunge(root, signal, door) {
  await (await prepare()).lunge(root, signal, door);
  await wait(350, signal);
}
export const grab = async (root, signal, options) => (await prepare()).grab(root, signal, options);
