// Metres, seconds and local door indices. The actor, camera and radar sample the same walk.
export const doorX=n=>((n-1)%9)*4-16;
export const MAILBOX={x:-1.51,z:-.79};
export const KEYPAD={x:-5.80,z:-.81};
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const smooth=x=>{const v=clamp(x,0,1);return v*v*(3-2*v)};
const lerp=(x,y,t)=>x+(y-x)*t;
const sideOf=n=>n<10?-1:1;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const END=17.6;
const angles=(x,z)=>Math.atan2(x,z);

// Keep the wrist up while moving from key to key. The click and backlight
// use the same short interval during which the fingertip touches the panel.
export function dialSample(digits,contact){
  const n=Math.min(3,Math.floor(contact/.68)), t=contact-.68*n;
  const key=Number(digits[n]);
  const next=Number(digits[Math.min(3,n+1)]);
  const k=smooth((t-.41)/.27);
  const retract=(n===0?0:1-smooth(t/.22))+(n===3?0:k);
  const slot=d=>d===0?10:d-1;
  const col=d=>slot(d)%3-1, row=d=>1.5-Math.floor(slot(d)/3);
  return {
    key:t>=.22&&t<.41?key:-1, index:n,
    x:-6+lerp(col(key),col(next),k)*.188/3,
    y:1.32-.033+lerp(row(key),row(next),k)*.259/4,
    z:-1.345+.063*retract,
    weight:smooth(contact/.22)*(1-smooth((contact-2.45)/.41)),
  };
}

// Both stairs have a shared switchback half landing. Swap floors there, behind
// the turn, so we never display the runner on two floors, or under the slab.
export function stairSample(stair,now){
  const p=clamp((now-stair.start)/stair.duration,0,1);
  const {from,to,side}=stair, dir=to-from;
  const turn=smooth((p-.40)/.20), near=p<.5;
  const depth=near?p:1-p, rise=clamp((depth-.14)/.275,0,1);
  const x=lerp(near?Math.abs(stair.x):END,21.98,clamp(depth/.44,0,1));
  const lane=-side*dir*.74;
  return {p,x:side*x,z:lerp(near?stair.z:0,lane*(1-2*turn),smooth(depth/.12)),
    floor:near?from:to,y:(near?dir:-dir)*1.449*rise,
    heading:side*Math.PI/2-dir*Math.PI*turn,turn};
}

// The two open doorways meet behind a solid section of wall. Use the same
// dimensions as the rendered shell. A body needs clearance, a glance doesn't.
class Washroom {
  constructor({left,right,width,wall,corner,back}){
    this.left=left;
    this.right=right;
    this.wall=wall;
    this.corner=corner;
    this.half=width/2;
    this.cross=(corner+back)/2;
    this.lane=wall-.37;
    const shoulder=.31;
    this.turn=corner+shoulder;
    this.limit=back-shoulder;
    this.space=this.half-shoulder;
  }
  mouth(x){
    return x<=(this.left+this.right)/2?this.left:this.right;
  }
  move(a,dx,dz){
    const x=a.x+dx,z=a.z+dz;
    const door=this.mouth(a.x);
    if(a.z<=this.lane)a.x=clamp(x,-18,18);
    else if(a.z>=this.turn)a.x=clamp(x,this.left-this.space,this.right+this.space);
    else a.x=clamp(x,door-this.space,door+this.space);

    if(Math.abs(a.x-this.mouth(a.x))<=this.space+1e-8)a.z=clamp(z,-1.13,this.limit);
    else if(a.z>=this.turn)a.z=clamp(z,this.turn,this.limit);
    else a.z=clamp(z,-1.13,this.lane);
  }
  clear(a,b){
    if(Math.max(a.z,b.z)<=this.wall||Math.min(a.z,b.z)>=this.corner)return true;
    // Clip the sight line to the depth of the two parallel passages.
    // Both ends of that segment have to be in the same opening.
    const x=z=>a.z===b.z?a.x:lerp(a.x,b.x,clamp((z-a.z)/(b.z-a.z),0,1));
    const near=x(this.wall), far=a.z===b.z?b.x:x(this.corner);
    const door=this.mouth(near);
    return Math.abs(near-door)<this.half&&Math.abs(far-door)<this.half;
  }
  wayOut(a){
    if(a.z<=this.lane)return [];
    const x=this.mouth(a.x);
    // A seizure in the back passage must not send the camera through the island.
    if(Math.abs(x-a.x)<=this.space+1e-8)return [{x:a.x,z:0}];
    return [{x,z:a.z},{x,z:0}];
  }
}

export class Hunt {
  constructor({room,detour=0,digits,offered=false,destination},washroom){
    this.wash=new Washroom(washroom);
    this.washed=new Set();
    this.bypassPath=null;
    this.floor=Math.floor(room/100);
    this.number=room%100;
    this.time=0;
    this.me={floor:1,x:offered?2.65:END,z:0,y:0,stairs:null};
    this.runner={floor:1,x:offered?-1.1:7.26,z:0,y:0,speed:0,heading:offered?Math.PI/2:-Math.PI/2,stairs:null};
    this.offer=offered;
    this.evasion=0;
    this.bolted=new Set();
    this.escape=null;
    this.offering=0;
    this.handover=0;
    this.hesitate=0;
    // The scene knows which door makes a sound. The runner only knows
    // a destination from the playback or a door already checked in person.
    this.address=destination?{floor:Math.floor(destination/100),number:destination%100}:null;
    this.gate=offered?'open':digits?'code':'mail';
    this.contact=0;
    this.rushed=false;
    this.alert=false;
    this.visited=new Set();
    this.search=null;
    this.sweep=-1;
    this.sheltered=false;
    this.activeTrap=-1;
    this.delay=0;
    this.stunned=0;
    this.lock=0;
    this.dark=0;
    this.cold=0;
    this.slow=3;
    this.identified=new Set();
    this.traps=Array.from({length:4},(_,i)=>({floor:i+1,number:i+4,at:0,ready:0}));
    this.progress=0;
    this.stare=0;
    this.outcome='';
    this.blink=0;
    this.lastNoise=null;
    this.exit=0;
    this.route=[];
    this.counter=0;
    this.present=!detour||offered;
    // Simulate real elapsed time. Nobody to turn and stare at while the
    // pursuer is elsewhere. Returning from a flat uses the first-floor lobby.
    if(!this.present){
      while(this.time<detour-1e-9&&!this.outcome)this.step(Math.min(1/30,detour-this.time));
      this.present=true;
      if(detour>7)this.me.x=1.1;
    }
  }
  get distance(){
    const a=this.me,b=this.runner;
    if(!this.present||a.stairs||b.stairs||a.floor!==b.floor)return Infinity;
    const end=this.progress&&b.z>this.wash.wall?{x:b.x,z:this.wash.wall}:b;
    return this.wash.clear(a,end)?distance(a,b):Infinity;
  }
  get canTouch(){
    if(this.outcome||this.handover||this.time<this.stunned)return false;
    return this.offer?this.offering===1&&this.distance<=1.38:
      this.distance<=(this.dark>this.time?5:1.72);
  }
  get mailOpen(){
    return this.gate==='mail'?smooth((this.contact-.46)/.57)*
      (1-smooth((this.contact-(this.rushed?1.82:3.56))/.55)):0;
  }
  place(index,floor,number){
    const t=this.traps[index], b=this.runner;
    if(!t||floor<1||floor>6||number<1||number>18||this.time<t.ready||
       (this.floor===floor&&this.number===number)||
       (floor===3&&number===14)||
       (b.floor===floor&&Math.abs(doorX(number)-b.x)<6))return false;
    Object.assign(t,{floor,number,at:this.time+2.5,ready:this.time+10});
    return true;
  }
  climb(direction){
    const a=this.me;
    if(this.offer||this.outcome||a.stairs||this.time<this.stunned||
       Math.abs(a.x)<16||![-1,1].includes(direction))return false;
    const f=a.floor+direction;
    if(f<1||f>6)return false;
    this.startStairs(a,f,3.36);
    return true;
  }
  startStairs(actor,to,duration){
    const {x,z,floor:from}=actor;
    actor.stairs={x,z,side:Math.sign(x),start:this.time,duration,from,to};
    this.stare=0;
  }
  walkStairs(actor){
    const sample=stairSample(actor.stairs,this.time);
    const {floor,x,z,y,heading}=sample;
    Object.assign(actor,{floor,x,z,y,heading});
    if(sample.p>=1-1e-8)actor.stairs=null;
  }
  touch(){
    if(!this.canTouch)return false;
    if(this.offer)this.handover=.001;
    else this.outcome='seize';
    return true;
  }
  // The host must first have recorded the decision to flee at G6.
  refuse(){
    if(!this.offer||this.handover||this.outcome)return false;
    this.offer=false;
    this.offering=0;
    this.alert=true;
    this.stunned=this.time+1.16;
    this.lock=this.time+7;
    this.counter++;
    this.stare=0;
    return true;
  }
  meeting(dt){
    const a=this.me,b=this.runner;
    if(this.handover){
      this.handover=Math.min(1,this.handover+dt/.56);
      if(this.handover>=1)this.outcome='meet';
      return;
    }
    if(this.distance<=2.8||this.hesitate){
      this.hesitate=Math.min(2.14,this.hesitate+dt);
      // Half a pace back, then let him decide whether to extend his arm.
      b.x=-1.1-.31*smooth(this.hesitate/.53);
      b.speed=this.hesitate<.53 ? .55 : 0;
      this.offering=smooth((this.hesitate-.94)/1.2);
    }
    b.heading=angles(a.x-b.x,a.z-b.z);
    a.x=Math.max(a.x,b.x+.96);
  }
  step(dt,dx=0,dz=0,map=false){
    // Preserve the last fraction of a frame when slow time runs out.
    if(map&&this.slow>0){
      const used=Math.min(this.slow,dt);
      this.slow-=used;dt-=used*.75;
    }else if(!map)this.slow=Math.min(3,this.slow+dt*.22);
    while(dt>1e-10&&!this.outcome){
      const slice=Math.min(dt,1/60);
      this.walk(slice,dx,dz);
      dt-=slice;
    }
  }
  walk(dt,dx,dz){
    this.time+=dt;
    const a=this.me,b=this.runner;
    if(a.stairs)this.walkStairs(a);
    else if(this.present&&this.time>=this.stunned&&!this.handover){
      const speed=this.stare>3?4.1:3.4;
      this.wash.move(a,dx*speed*dt,dz*speed*dt);
    }
    if(this.offer){this.meeting(dt);return}
    const sight=this.distance<17;
    this.stare=sight&&this.time>=this.stunned?this.stare+dt:0;
    if(sight)this.alert=true;
    if(b.stairs){
      this.walkStairs(b);
      b.speed=2.6;
      this.noise();
      return;
    }
    if(this.present&&!a.stairs&&a.z<=this.wash.lane&&a.floor===this.floor&&Math.abs(a.x-doorX(this.number))<6&&!sight){
      this.cold+=dt;
      if(this.cold>3){a.x=doorX(this.number)>0?-16:16;this.cold=0}
    }else this.cold=0;
    if(this.delay>0){
      this.delay=Math.max(0,this.delay-dt);
      b.speed=0;
      return;
    }
    if(this.gate!=='open'){
      this.entrance(dt);
      this.repel();
      return;
    }
    if(this.bypass(dt))return;
    if(b.floor===3&&Math.abs(b.x)<1&&this.distance<4.5&&!this.sheltered){
      this.sheltered=true;
      this.delay=2;
      this.me.x=18;this.me.z=0;
      this.stare=0;
      return;
    }
    if(this.escape){
      const {from,side}=this.escape;
      const leaving=b.floor===from;
      if(this.approach(dt,(leaving?side:-side)*END,0,3.6)){
        this.startStairs(b,b.floor+(leaving?1:-1),3.08);
        if(!leaving){
          this.sweep=side;this.exit=side;
          this.escape=null;
        }
      }else{
        this.repel();this.trip();
      }
      return;
    }
    // A runner who is still searching will abandon one set of checks to
    // escape a close pursuit, then double back to the remaining doors.
    if(!this.address && this.distance<7.5 && !this.bolted.has(b.floor)){
      this.bolted.add(b.floor);
      this.sweep=Math.sign(b.x-a.x)||this.sweep;
      this.exit=this.sweep;
      this.search=null;
      this.evasion=this.time+2.7;
      if(this.sweep*(END*this.sweep-b.x)<13&&b.floor<6){
        this.escape={from:b.floor,side:this.sweep};
      }
    }
    if(!this.address&&this.time>=this.evasion&&this.inspect(dt))return;
    if(this.address&&b.floor===this.address.floor){
      const x=doorX(this.address.number);
      if(this.progress>0||this.approach(dt,x,0,3.6)){
        this.progress=Math.min(1,this.progress+dt/2.4);
        b.z=sideOf(this.address.number)*smooth(this.progress)*1.72;
        b.heading=sideOf(this.address.number)>0?0:Math.PI;
        b.speed=.7;
        if(this.progress>=1)this.outcome='deliver';
        return;
      }
    }else {
      if(!this.exit)this.exit=this.address?this.chooseStair():this.sweep;
      if(this.approach(dt,this.exit*END,0,3.6)){
        if(!this.address&&this.visited.size<b.floor*18){
          this.sweep*=-1;this.exit=this.sweep;
          return;
        }
        this.route.push(this.exit);
        this.sweep=-this.exit;
        this.startStairs(b,b.floor+1,3.08);
        this.exit=0;
        return;
      }
    }
    this.repel();
    this.trip();
  }
  // Lose a tail or get around someone blocking the hall. Check the far
  // mouth from inside, then turn back once if the pursuer cuts across.
  bypass(dt){
    const a=this.me,b=this.runner,w=this.wash;
    if(!this.bypassPath){
      if(this.progress||this.washed.has(b.floor)||a.z>w.wall||this.dark>this.time||
         this.distance>9||this.distance<=1.72)return false;
      let goal;
      if(this.escape)goal=END*(b.floor===this.escape.from?this.escape.side:-this.escape.side);
      else if(this.address&&b.floor===this.address.floor)goal=doorX(this.address.number);
      else goal=END*(this.exit||(this.address?this.chooseStair():this.sweep));
      const east=goal>b.x;
      const entry=east?w.left:w.right,exit=east?w.right:w.left;
      const front=(entry-b.x)*(east?1:-1);
      if(front<-.12||front>1.1||(goal-exit)*(east?1:-1)<0)return false;
      this.search=null;
      this.washed.add(b.floor);
      this.bypassPath={entry,exit,points:[{x:entry,z:0},{x:entry,z:w.cross},
        {x:exit,z:w.cross},{x:exit,z:0}]};
    }
    const path=this.bypassPath;
    const {entry,exit,points}=path;
    if(!path.reversed&&points.length===1&&b.z>w.wall&&a.z<=w.wall&&this.dark<=this.time&&
       Math.abs(a.x-exit)<1.25&&this.distance<4){
      path.reversed=true;
      points.splice(0,1,{x:exit,z:w.cross},{x:entry,z:w.cross},{x:entry,z:0});
    }
    const target=points[0];
    if(this.approach(dt,target.x,target.z,3.6)){
      points.shift();
      if(!points.length)this.bypassPath=null;
    }
    this.repel();
    return true;
  }
  noise(){
    const {floor,x,z}=this.runner;
    this.lastNoise={floor,x,z,at:this.time};
  }
  approach(dt,x,z,speed){
    const b=this.runner,d=Math.hypot(x-b.x,z-b.z);
    if(d<.001){b.speed=0;return true}
    b.heading=angles(x-b.x,z-b.z);
    const k=Math.min(1,dt*speed/d);
    b.x+=(x-b.x)*k;b.z+=(z-b.z)*k;b.speed=speed;
    if(speed>2)this.noise();
    return k===1;
  }
  entrance(dt){
    const mailbox=this.gate==='mail';
    const {x,z}=mailbox?MAILBOX:KEYPAD;
    if(mailbox&&this.distance<6)this.rushed=true;
    const duration=mailbox?(this.rushed?2.42:4.16):this.gate==='code'?3:.70;
    if(!this.approach(dt,x,z,this.alert?3.6:1.35))return;
    this.runner.heading=Math.PI;
    this.contact+=dt;
    if(mailbox)this.noise();
    if(this.contact>=duration){
      this.gate=mailbox?'unlock':'open';
      this.contact=0;
    }
  }
  inspect(dt){
    const b=this.runner;
    if(this.search!==null){
      const side=sideOf(this.search);
      if(this.approach(dt,doorX(this.search),side*.85,2.4)){
        b.heading=side<0?Math.PI:0;
        this.visited.add(b.floor*100+this.search);
        if(b.floor===this.floor&&this.search===this.number){this.address={floor:b.floor,number:this.search};this.progress=.48;}
        else this.delay=.48;
        this.search=null;
      }
      return true;
    }
    const n=Math.round((b.x+16)/4)+1;
    if(n>0&&n<=9&&Math.abs(b.x-doorX(n))<.105){
      for(const j of [n,n+9]){
        const candidate=b.floor*100+j;
        if(this.visited.has(candidate))continue;
        this.search=j;
        return true;
      }
    }
    return false;
  }
  chooseStair(){
    // A known address allows taking either end all the way up. The runner
    // remembers a blocked end but cannot read the player's trap placements.
    const b=this.runner,a=this.me;
    const goal=doorX(this.address.number);
    const cost=sign=>{
      const exit=sign*END;
      const blocked=this.distance<12&&(a.x-b.x)*sign>0;
      return Math.abs(exit-b.x)+Math.abs(exit-goal)+(blocked?13:0);
    };
    return cost(1)<cost(-1)?1:-1;
  }
  repel(){
    const b=this.runner;
    if(this.distance>5.3||this.distance<1.82||this.time<this.lock||this.dark>this.time)return;
    this.stunned=this.time+1;
    this.lock=this.time+9;
    this.counter++;
    this.stare=0;
    b.heading=angles(this.me.x-b.x,this.me.z-b.z);
  }
  trip(){
    const b=this.runner;
    for(const [i,t] of this.traps.entries()){
      if(t.floor!==b.floor||t.at>this.time||Math.abs(b.x-doorX(t.number))>.6)continue;
      const key=t.floor*100+t.number;
      if(this.identified.has(key))continue;
      this.identified.add(key);
      this.activeTrap=i;
      if(i===3)this.dark=this.time+4;
      this.delay=[1.4,2.3,2,.9][i];
      this.blink=this.time+.25;
      return;
    }
  }
}
