"""第一幕点播结束到碰桌：只拉一次椅子，旧笔出画由道具发事件。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET

CHECK = r"""async () => {
  await WW.action.ready;
  const s = WW.stage, p = s.performer, r = s.rig;
  const hip = () => r.nb('hips').position.z;
  const tick = () => s._advance(1/60, 1/60);
  const trace = [], screens = [], poses = new Map();
  WW.bus.on('sidescreen:mode', ({mode}) => screens.push(mode));
  p.on('chair', e=>{ if (['lean_back','lean_in'].includes(e.kind)) trace.push(e.kind); });
  p.on('desk_bump_jolt', () => trace.push('bump'));
  p.on('motionCue', e => { if (e.phase==='holder_hit') trace.push('hit'); });
  r.on('hero_pen_offscreen', () => trace.push('fell'));
  async function finish(task) {
    let result;
    task.then(r => result=r);
    for (let i=0; i<600 && !result; i++) {
      s._advance(.1, 1/60);
      const world = s._orch.world;
      for (const sk of s._orch.executor?.currentRun?.activeSkills || []) {
        if (sk.def.id==='flower_hands' || sk.def.id==='nailoong_belly_laugh') {
          if (world.actor.posture!=='standing' || !world.legIk.enabled ||
              world.legIk.rootPos.length()<.7) throw Error(sk.def.id+' did not walk out');
          poses.set(sk.def.id,(poses.get(sk.def.id)||0)+1);
        }
      }
      await new Promise(resolve=>setTimeout(resolve,1));
    }
    if (!result?.done) throw Error(JSON.stringify(result));
  }
  for (const name of ['penguin_gugugaga_live','penguin_flying_kick_live','self_stretch','M85','M04','M08','finger_heart','act1_hype_fallback','sip']) {
    WW.crossPen.resetAll();
    p.recover();
    s._advance(.5,1/60);
    trace.length=0;
    WW.action.open('act1_hype',{allow:1});
    const order = WW.action.request(name,{source:'command'});
    await finish(order.result);
    WW.action.close('act1_hype');
    if (name==='M04' || name==='act1_hype_fallback') {
      const run=s._orch.executor.getTrace();
      const skill=name==='M04'?'flower_hands':'nailoong_belly_laugh';
      if (!(poses.get(skill)>20) || !run.effects.includes('performed_'+skill) || run.effects.includes('watched_monitor_tutorial'))
        throw Error(name+' wrong performance '+JSON.stringify(run.effects));
    }
    trace.length=0;
    const stood = !['M08','finger_heart','sip'].includes(name);
    if ((hip()<-.11)!==stood || !!p.waitingAtSeat!==stood) throw Error(name+' seat '+hip());
    // 等剧情下一拍的时间可变，不能开始写字或让椅子自己复位。
    s._advance(.55,1/60);
    if (stood && (hip()>-.11 || p.penInHand)) throw Error(name+' lost seat');
    if (trace.length || WW.crossPen.active) throw Error(name+' early spill');
    const drop = WW.action.perform('act1_return_knock');
    await Promise.resolve();
    let leaned=false;
    for (let i=0;i<200 && p.layers.body?.name!=='act1_return_knock_holder_spill';i++) {
      tick();
      if (p.layers.body?.name==='act1_seated_lean_back') {
        if (stood) throw Error(name+' leaned back twice');
        if (hip()<-.11 && p.P.lean.x<0 && p.P.expr.happy>.05) leaned=true;
      }
    }
    if (leaned===stood || hip()>-.11 || p.penInHand || WW.crossPen.active) throw Error(name+' not ready to pull');
    let z=hip();
    for (let i=0; i<43; i++) {
      tick();
      if (hip()<z-.001) throw Error(name+' second pull');
      z=hip();
    }
    await finish(drop);
    if (trace.join()!==(stood?'':'lean_back,')+'lean_in,bump,hit,fell' || !WW.crossPen.active || p.waitingAtSeat ||
        r._sharedPenHolderProp.state!=='tipped_scattered') throw Error(name+' '+trace);
    if (name==='finger_heart' || name==='penguin_gugugaga_live') {
      const prop=r._sharedPenHolderProp;
      const missing=()=>prop.heroOffscreen && !prop.pens[0].mesh.visible &&
        prop.pens.slice(1).every(p=>p.inHolder && p.mesh.visible);
      await finish(WW.action.perform({id:'upright_holder_pick_one_by_one',args:{leaveHeroOffscreen:true}}));
      if (!missing()) throw Error('four pens');
      const id='after_tidy_notice_missing_and_receive';
      await finish(WW.action.perform({id,args:{phase:'notice'}}));
      if (!missing()) throw Error('notice');
      const handoff={};
      const wait=WW.action.perform({id,args:{phase:'wait',handoff}});
      await Promise.resolve();
      s._advance(12,1/60);
      if (!missing() || p.layers.body?.name!==id) throw Error('automatic return');
      if (name==='finger_heart') {
        const bounds=s.host.getBoundingClientRect();
        handoff.ray=s.penReleaseRay(bounds.left+bounds.width/2,bounds.top+20);
        handoff.caught=true;
      }
      else handoff.withdraw=true;
      await finish(wait);
      if (handoff.withdraw ? !missing() : !prop.pens.every(p=>p.inHolder && p.mesh.visible))
        throw Error('wrong pen count '+name);
    }
  }
  WW.bus.emit('order:absent',{title:'摇花手'});
  if (screens.includes('dance')) throw Error('preset opened the tutorial');
  WW.crossPen.resetAll();
  p.recover();
  const generated = {id:'sm_parallel_decomposed_action',title:'左手叉腰右手指向镜头',leave_chair:true,
    learn_first:true,breakdowns:[{id:'intro',label:'摆手',duration:1.2,channels:{
      lower_body:'bounce_groove',torso_core:'upright_groove',arm_left:'akimbo',
      arm_right:'point_camera',head_gaze:'spot_camera'}}]};
  await finish(WW.action.fromPlan(generated,{source:'command'}).result);
  if (screens.filter(k=>k==='dance').length!==1 || WW.sidescreen.mode()==='dance' ||
      !s._orch.executor.getTrace().effects.includes('watched_monitor_tutorial'))
    throw Error('generated action tutorial '+JSON.stringify(screens));
  WW.action.open('act1_hype',{allow:1});
  const interrupted=WW.action.perform('act1_return_knock');
  s._advance(1.1,1/60);
  WW.action.interrupt();
  if ((await interrupted).done || p.waitingAtSeat || s.host.querySelector('canvas[data-rest-chair]')) throw Error('interrupted lean');
  const order = WW.action.request('penguin_gugugaga_live',{source:'command'});
  await finish(order.result);
  p.recover();
  WW.action.close('act1_hype');
  if (p.waitingAtSeat || WW.crossPen.active || s.host.querySelector('canvas[data-rest-chair]')) throw Error('reset');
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
    page.evaluate(CHECK)
    browser.close()
assert not errors, errors[:3]
print('PASS 第一幕九种动作接碰桌、笔筒翻倒、旧笔出画、中断清理和现场合成副屏示范')
