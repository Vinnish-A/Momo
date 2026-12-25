"""直播间点播离椅动作：落座节奏、支撑、椅子位移和打断恢复。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET

CHECK = r"""async () => {
  const {PENGUIN_LIVE_CLIPS} = await import('/motions/motions/penguin/live-clips.js');
  const {seatReturn} = await import('/motions/motions/seat-return.js');
  const s=WW.stage, r=s.rig, p=s.performer, base=r.poseHook;
  const v=new THREE.Vector3(), chair=()=>s.host.querySelector('canvas[data-rest-chair]');
  const tick=()=>s._advance(1/60,1/60);
  const report=[];
  for(const {name} of PENGUIN_LIVE_CLIPS) {
    p.recover(); s._advance(.6,1/60);
    const events=[], off=p.on('chair', e=>events.push(e.kind));
    const play=s.play(name,{now:true,force:true});
    let depth=0, facing=false, previousZ;
    let seen=false, low=Infinity, high=-Infinity, slip=0, jump=0, prev, reached=false, lifted=false, turned=false, passed=false, clearance=Infinity;
    for(let i=0;i<1200;i++) {
      tick();
      const b=p.layers.body;
      if(b?.name!==name) { if(seen) break; continue; }
      seen=true;
      const t=b.t-b.params.t4;
      const x=r.nb('hips').getWorldPosition(v).x;
      if(b.t<b.params.t2) {
        const direction=new THREE.Vector3(0,0,1).applyQuaternion(r.nb('upperChest').getWorldQuaternion(new THREE.Quaternion()));
        turned ||= direction.x < -.6;
        passed ||= x < -.4;
        const z=v.z;
        if(x<-.4 && direction.z<-.55 && previousZ>z) depth+=previousZ-z;
        previousZ=z;
        if(depth>.15 && direction.z>.9) facing=true;
      }
      if(b.t<b.params.t2 || b.t>=b.params.t3) for(const side of ['left','right']) {
        for(const joint of ['Hand','MiddleDistal','IndexDistal']) {
          const pos=r.nb(side+joint).getWorldPosition(v);
          if(pos.z>s.config.desk.front-s.config.desk.depth) clearance=Math.min(clearance,pos.y-s.config.desk.top);
        }
      }
      if(!(t>=0)) continue;
      if(t>.12 && (Math.abs(r.s.ey.x)>.086 || Math.abs(r.s.ep.x)>.065))
        throw Error(name+' eye turn '+[t,r.s.ey.x,r.s.ep.x]);
      if(t>.91 && t<seatReturn.contact+.5) {
        const hand=r.nb('leftHand').getWorldPosition(v);
        if(hand.y>s.config.desk.top+.078 || hand.z<.19)
          throw Error(name+' hand above page '+[t,...hand.toArray()]);
      }
      const hip=r.nb('hips').getWorldPosition(v).clone();
      if(t<seatReturn.contact && !chair()) throw Error(name+' lost chair');
      if(prev) jump=Math.max(jump,hip.distanceTo(prev));
      prev=hip;
      if(t>seatReturn.contact) { low=Math.min(low,hip.z); high=Math.max(high,hip.z); }
      const w=r.nb('rightHand').getWorldPosition(v);
      const dist=Math.hypot(w.x+.219,w.z-.07);
      reached ||= dist<.01 && w.y<1.05;
      if(t>.64 && t<1.45) slip=Math.max(slip,dist,Math.abs(w.y-1.033));
      lifted ||= r.nb('leftHand').getWorldPosition(v).y>1.26;
    }
    off();
    if(!seen || p.layers.body?.name===name || !(await play).done) throw Error(name+' incomplete');
    if(chair() || r.poseHook!==base) throw Error(name+' did not release');
    report.push({name, events, travel:high-low, jump, slip, reached,lifted,passed,turned,depth,facing,clearance});
  }
  p.recover();
  const stop=s.play('penguin_gugugaga_live',{now:true,force:true});
  s._advance(4,1/60);
  p.cancelClip('penguin_gugugaga_live'); tick();
  if((await stop).done || chair() || r.poseHook!==base) throw Error('cancel');
  return report;
}"""

with run_live_server() as base, sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={"width": 1200, "height": 820})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/js/main.js", lambda r: r.fulfill(content_type="text/javascript", body="WW.lightNow=()=>'night';"))
    page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded", timeout=90000)
    page.evaluate(SET)
    result = page.evaluate(CHECK)
    browser.close()
assert not errors, errors[:3]
assert len(result) == 9
for row in result:
    assert row['events'] == ['stand', 'sit'], row
    assert row['passed'] and row['turned'] and row['reached'] and row['lifted'], row
    assert row['depth'] > .15 and row['facing'], row
    assert row['travel'] > .12 and row['clearance'] >= -.003, row
    assert row['jump'] < .015 and row['slip'] < .008, row
print('PASS', len(result), 'seat returns and cancellation', max(x['slip'] for x in result))
