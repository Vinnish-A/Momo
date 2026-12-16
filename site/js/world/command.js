// 点播指令（WW.command）：在公屏输入框里打 /数字，用积分让寞寞做动作（2026-12-14 定）。
//
//   /80、/150 …        兑换积分菜单里同价的那一项（旧积分菜单照旧能用，这里只是另一种花法）
//   /200 描述          自定义动作：让她做描述里的动作，价格固定 CUSTOM_COST
//
// 规矩（docs/storyline/act-1 积分机制、act-3 Ω 入口、E18）：
// - 能让她忠实执行动作的时刻全剧只有两个：第一幕芝士起哄、第三幕分身敲桌。剧情在这两处开动作窗口（WW.action）。
//   窗口里只认付了积分的点播；在公屏随口说「跳个舞」不算。
// - 第一幕起哄时攒的分正好够一次自定义动作。花掉了，至少要到第四幕才再攒够；第三幕只够兑便宜的固定项救芝士。
// - 第三幕敲桌时她真身在芝士门外，桌前敲桌的是分身：这时 /200 把笔扔出来，分身照做（Ω 入口，director.doubleThrowPen）。
// - 窗口外、第一幕落笔之后点自定义动作：积分照扣，换成扭曲变体（E18）。第一幕起哄之前由芝士接话，不收分。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const CUSTOM_COST = 200;
  const CMD_RX = /^[\/／]\s*(\d{1,4})(?:\s+([\s\S]+))?$/;
  const THROW_PEN_RX = /(扔|丢|抛|递|甩|弄|推|拿|给)[^，。]{0,6}(笔)|(笔)[^，。]{0,6}(扔|丢|抛|递|甩|给我|过来|出来)/;

  const ui = () => WW.ui || {};
  const D = () => WW.director || null;
  const A = () => WW.action || null;
  const name = () => (D() && D().st && D().st.name) || '你';
  const sys = (text) => { const c = ui().chat; if (c && c.system) c.system(text, { kind: 'redeem' }); };
  const notice = (text) => { const c = ui().chat; if (c && c.notice) c.notice(text); else sys(text); };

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

  // 第三幕敲桌窗口：D.cheeseRescueWindow 开着（她真身在芝士门外，桌前是分身）
  const tapping = () => { const d = D(); return !!(d && d.cheeseRescueWindow && d.cheeseRescueWindow.active); };
  const handAct = (desc) => { const d = D(); return (d && d.matchHandActionRequest && d.matchHandActionRequest(desc)) || null; };

  async function custom(desc) {
    const action = A(), w = action.window(), d = D();
    if (!w && !d.st.beat5_completed && !action.twisted()) {
      WW.chat.show('芝士焗饭', '先攒着积分呗，等会儿咱们一起点w', { now: true });
      return { ok: false, why: 'not_yet' };
    }
    if (w?.ordering || action.busy()) { notice('等她做完这个动作吧'); return { ok: false, why: 'busy' }; }
    if (!charge(CUSTOM_COST)) return short(CUSTOM_COST);
    WW.bus.emit('command:custom', { desc, cost: CUSTOM_COST, window: w?.id });
    if (!w) {
      sys(`${name()} 花${CUSTOM_COST}积分点播：${desc}`);
      action.request({ id: 'twisted' }, { source: 'command', twisted: true });
      return { ok: true, mode: 'twisted' };
    }
    const crisis = tapping();
    if (crisis && THROW_PEN_RX.test(desc)) {
      await d.doubleThrowPen(desc);
      return { ok: true, mode: 'throw_pen' };
    }

    // 在同一张剧情票据下启动动作。更新剧情会关掉窗口，必须放在 action:start 之后。
    w.ordering = true;
    let res;
    try {
      res = await WW.api.v6Step({
        channel: 'public', text: desc, paid: true, player_name: name(),
        window_tag: crisis ? 'tapping_crisis' : 'egg_window',
      }, { deferStory: true });
      if (action.window() !== w) return { ok: false, why: 'expired' };
      const laugh = res.decision === 'laugh' || res.motions_v2_plan?.requested_action?.code === 'M65';
      const planned = !laugh && res.motions_v2_plan;
      if (planned) WW.api.applyOutcome(res, desc, { paid: true });
      if (!w.used) {
        const local = !laugh && handAct(desc);
        const id = local && !action.resolve(local).slot ? local : crisis ? 'wave_small' : 'act1_hype_fallback';
        if (id === 'act1_hype_fallback') {
          const line = res.extra_lines?.find(x => x.channel === 'public');
          if (!planned || !line) WW.chat.show(line?.speaker || '芝士焗饭', line?.text || '这小桌板哪施展得开？', { now: true });
        }
        const started = action.request({ id }, { source: 'mogents', paid: true });
        if (!started.result) throw Error('点播动作没有启动 ' + id);
      }
      if (res.decision === 'unavailable') {
        console.warn('点播已演出，剧情未接受', w.id);
        return { ok: false, why: 'unavailable' };
      }
      return { ok: true, mode: crisis ? 'tapping' : 'window' };
    } finally {
      w.ordering = false;
      if (res) WW.story?.update(res);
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
    if (!canSpend()) { notice('直播间暂停兑换'); return { ok: false, why: 'closed' }; }
    if (c.desc) {
      if (c.n !== CUSTOM_COST) { notice(`自定义动作是 /${CUSTOM_COST} 加上动作描述`); return { ok: false, why: 'price' }; }
      return custom(c.desc);
    }
    return preset(c.n);
  }

  WW.command = { parse, run, CUSTOM_COST, THROW_PEN_RX };
})(typeof window !== 'undefined' ? window : globalThis);
