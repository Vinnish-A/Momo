// 点播指令（WW.command）：在公屏输入框里打 /数字，用积分让寞寞做动作（2026-12-14 定）。
//
//   /80、/150 …        兑换积分菜单里同价的那一项（旧积分菜单照旧能用，这里只是另一种花法）
//   /200 描述          自定义动作：让她做描述里的动作，价格固定 CUSTOM_COST
//
// 规矩（docs/storyline/act-1 积分机制、act-3 Ω 入口、E18）：
// - 只有番茄钟休息时能点。专注时点不了、不扣分，公屏上有人说一句「还没到休息时间呢」。
// - 点播显示在公屏上，全屋都看得见。第一幕起哄时开动作窗口（WW.action），只认付了积分的点播；在公屏随口说「跳个舞」不算。
// - 第三幕她出门那次休息，椅子上是分身：照样扣分、照样显示，它不动（D.orderAbsent）。
// - 落笔后拒绝越界要求，第四幕起换成同动作的冷场版（E18）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const CUSTOM_COST = 200;
  const CMD_RX = /^[\/／]\s*(\d{1,4})(?:\s+([\s\S]+))?$/;
  const ui = () => WW.ui || {};
  const D = () => WW.director || null;
  const A = () => WW.action || null;
  const name = () => (D() && D().st && D().st.name) || '你';
  const sys = (text) => { const c = ui().chat; if (c && c.system) c.system(text, { kind: 'redeem' }); };
  const notice = (text) => { if (ui().toast) ui().toast(text, 3200); else sys(text); };

  function parse(text) {
    const m = String(text || '').trim().match(CMD_RX);
    if (!m) return null;
    const desc = (m[2] || '').trim();
    return { n: +m[1], desc };
  }

  function points() { return ui().points || null; }
  function canSpend() { return !(WW.perks && WW.perks.canRedeem && !WW.perks.canRedeem()); }
  function charge(cost) {
    const P = points();
    if (!P) return true;                                   // 没有积分面板（测试）：当作付过
    if (P.get() < cost) return false;
    P.set(P.get() - cost);
    return true;
  }

  let ordering = false;
  async function custom(desc) {
    const action = A(), w = action.window(), d = D();
    if (points() && points().get() < CUSTOM_COST) return short(CUSTOM_COST);
    if (!w && !d.st.beat5_completed && !action.twisted()) {
      WW.chat.show('芝士焗饭', '先攒着积分呗，等会儿咱们一起点w', { now: true });
      return { ok: false, why: 'not_yet' };
    }
    if (ordering || w?.ordering || !w && action.busy()) { notice('等她做完这个动作吧'); return { ok: false, why: 'busy' }; }
    if (!charge(CUSTOM_COST)) return short(CUSTOM_COST);
    WW.bus.emit('command:custom', { desc, cost: CUSTOM_COST, window: w?.id });
    sys(`${name()} 点播了 ${desc}`);
    if (WW.story.current.absent) { d.orderAbsent('public', desc, desc); return { ok: true, mode: 'absent' }; }
    ordering = true;
    if (w) w.ordering = true;
    try {
      const res = await WW.api.v6Step({
        channel:'public', text:desc, paid:true, player_name:name(),
      }, {deferStory:true});
      if (w) await action.settled();   // 起哄时她手上还有动作：先记下，等她做完接着做
      if (action.window() !== w) {
        points().set(points().get()+CUSTOM_COST);
        notice('这次没点上，积分已退回');
        return {ok:false,why:'expired'};
      }
      const plan = res.motions_v2_plan?.requested_action || res.motions_v2_plan?.decomposed_action;
      let started;
      if (w && res.decision === 'laugh') {
        const line=res.extra_lines?.find(x=>x.channel==='public');
        if(line) WW.chat.show(line.speaker,line.text,{now:true});
        started=action.request('act1_hype_fallback',{source:'command'});
      } else if (plan && !['M62','M63','M64','M65'].includes(plan.code)) {
        started=action.fromPlan(plan,{source:'command'});
        if (plan.speak && started.result) WW.voice.line('here',{mic:true});
      } else if (!w && d.st.beat5_completed) {
        started=action.request('twisted_dead_stare',{source:'command'});
      }
      if (!started?.result) {
        points().set(points().get()+CUSTOM_COST);
        notice('这次没点上，积分已退回');
        return {ok:false,why:'unavailable'};
      }
      if (res.stage) WW.story.update(res);
      return {ok:true,mode:started.mode,result:started.result};
    } finally {
      ordering=false;
      if (w) w.ordering=false;
    }
  }

  function preset(n) {
    const P = points();
    const items = (WW.perks && WW.perks.items && WW.perks.items()) || (P && P.items) || [];
    const it = items.find((x) => +x.cost === n);
    if (!it) { notice(`没有 /${n} 这一项`); return { ok: false, why: 'no_item' }; }
    if (it.pick || (it.key || it.id) === 'noise') { notice('这一项请在积分菜单里点'); return { ok: false, why: 'pick' }; }
    if (P && P.get() < it.cost) return short(it.cost);
    if (P && P.redeemKey) return P.redeemKey(it.key || it.id);
    if (!charge(it.cost)) return short(it.cost);
    return WW.perks && WW.perks.redeem ? WW.perks.redeem(it.key || it.id) : { ok: false };
  }

  function short(cost) {
    const P = points();
    notice(`积分不够，还差${Math.max(0, cost - (P ? P.get() : 0))}`);
    return { ok: false, why: 'short' };
  }

  // 返回 null：不是点播指令（照常当聊天发）；否则返回结果（不会发到公屏）
  function run(text) {
    const c = parse(text);
    if (!c) return null;
    if (!WW.climax?.running && !D().canOrder()) { D().tooEarly(); return { ok: false, why: 'focus' }; }
    const busy = A().busy();
    if (!canSpend() && !(busy && c.desc && A().window())) {
      notice(busy ? '等她做完这个动作吧' : '直播间暂停兑换');
      return { ok: false, why: busy ? 'busy' : 'closed' };
    }
    if (c.desc) {
      if (c.n !== CUSTOM_COST) { notice(`自定义动作是 /${CUSTOM_COST} 加上动作描述`); return { ok: false, why: 'price' }; }
      return custom(c.desc);
    }
    return preset(c.n);
  }

  WW.command = { parse, run, CUSTOM_COST };
})(typeof window !== 'undefined' ? window : globalThis);
