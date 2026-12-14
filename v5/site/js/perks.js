// 积分、热可可、关注（docs/v5-ending-v2.md §5）：每一样都有立刻看得见的回应——她真的去做，而且跟着剧情变坏。
// 界面（积分菜单、礼物按钮、关注按钮）在 ui/sections.js 和 ui/chat.js，它们调这里：
//   WW.perks.items()                  兑换项 [{key, label, cost, pick?}]（只有名字和价格，效果不写在界面上）
//   WW.perks.canRedeem() / canGift()   高潮里、下播以后不能兑、不能送
//   WW.perks.redeem(key, extra)       → {ok, queued, ahead}；她忙（高峰、游戏）就排队，平台显示「排队中」
//   WW.perks.queue()                  排着的 [{key, label}]
//   WW.perks.gift()                   你送了一杯热可可（横幅、粉丝牌、她按当前阶段回应）
//   WW.perks.followed({first}) / unfollowed() → 'real' | 'revert'（第三段起第一次取消：两秒后自己又关注上）
//   WW.perks.cocoaSent()              送出的热可可杯数（结尾卡；第四段那杯「在吗」送的不算）
//   WW.perks.badges()                 你的弹幕带的标：['粉丝', '雾里 Lv.N']
//   WW.perks.state()                  调试
// 积分来源：新人礼 150、每看 1 分钟 10（sections.js）、每发一条 5（每分钟最多 10）、玩完一个互动 30、第一次关注 50、第一次送热可可 20。
// 第一幕落笔之后（beat5_completed）：看直播降到每分钟 5，发言不再给分（2026-12-14 定）。这样起哄时正好够一次 /200 自定义动作；
// 花掉了，第三幕敲桌时只够兑便宜的固定项（/80 喝口热可可）救芝士，要到第四幕才再攒够 200；没花的，第三幕够 /200 把笔扔出来。
// 回应只用她已有的接口：stage.play / gaze / headTo / lookPast / turnAway / freezeBody / prop('cup2') / steam、audio.music、
// chat.herType、voice.name。每个回应要么出声、要么打字，不会两样都有。打出来的话不带「，」和「～」，数字和汉字之间不空格。
// 发给导演的事件照旧（points:redeem / gift:send / follow），都带 perks:true——导演只记账，回应由这里做。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const ui = () => WW.ui || {};
  const U_ = () => (WW.ui && WW.ui._) || null;
  const S = () => WW.stage || null;
  const A = () => WW.audio || null;
  const C = () => WW.chat || null;
  const D = () => WW.director || null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const get = (k, d) => (U_() ? U_().get('perk.' + k, d) : d);
  const set = (k, v) => { if (U_()) U_().set('perk.' + k, v); };
  const emit = (e, p) => WW.bus && WW.bus.emit(e, p);
  const on = (e, f) => WW.bus && WW.bus.on(e, f);
  const stageN = () => (D() && D().st && D().st.stage) || 1;
  const myName = () => (D() && D().st && D().st.name) || (ui().chat && ui().chat.self && ui().chat.self().name) || '你';
  const climax = () => !!(WW.climax && WW.climax.running) || !!(D() && D().st && (D().st.s5 || D().st.ended));
  // 她打出来的话：不要「，」「～」，数字和汉字之间不空格
  const tidy = (s) => String(s || '').replace(/([\u4e00-\u9fff])\s*,\s*(?=[\u4e00-\u9fff])/g, '$1，').replace(/([\u4e00-\u9fff]{2}) +(?=[\u4e00-\u9fff]{2})/g, '$1，').replace(/([\u4e00-\u9fff]) +(?=[\u4e00-\u9fff]{3})/g, '$1，').replace(/[～~]/g, '').replace(/。+$/g, '').replace(/(\d)\s+(?=[一-鿿])/g, '$1').replace(/([一-鿿])\s+(?=\d)/g, '$1').replace(/\s{2,}/g, ' ').trim();
  const fillName = (s) => tidy(String(s).replace(/\{name\}/g, myName()));
  const her = () => (C() && C().data && C().data.her) || {};
  async function say(text, o = {}) {
    const c = C(); if (!c || !c.herType || !text) return;
    for (let i = 0; i < 12 && c.busy; i++) await sleep(500);   // 她正在打别的字：等一下，不抢
    return c.herType(tidy(text), Object.assign({ raw: true, force: true }, o));
  }
  const play = (name, o) => { const s = S(); if (!s) return Promise.resolve(null); try { return Promise.resolve((s.act || s.play).call(s, name, o || {})).catch(() => null); } catch (e) { return Promise.resolve(null); } };
  const gaze = (t, o) => { try { S() && S().gaze && S().gaze(t, o || {}); } catch (e) { /* ignore */ } };
  const prop = (name, v, o) => { try { const s = S(); if (s && typeof s.prop === 'function') { s.prop(name, v, o || {}); return true; } } catch (e) { /* ignore */ } return false; };
  const steamOff = (off) => { try { const s = S(); if (s && typeof s.steam === 'function') { s.steam(!off); return true; } } catch (e) { /* ignore */ } return false; };

  const P = (WW.perks = {});
  const st = {
    cups: +get('cups', 0) || 0, cup2: !!get('cup2', false), steamOff: !!get('steamOff', false), phantom: !!get('phantom', false),
    followedOnce: !!get('followedOnce', false), unfollowTrick: !!get('unfollowTrick', false), autoFollow: !!get('autoFollow', false),
    unfollowedEarly: !!get('unfollowedEarly', false), firstGift: !!get('firstGift', false), welcome: !!get('welcome', false),
    queue: [], running: null, msgMin: 0, msgPts: 0,
  };
  P.state = () => Object.assign({}, st, { queue: st.queue.map((q) => q.key), stage: stageN() });
  P._run = (key, extra) => { st.queue.push({ key, label: '', internal: true, extra: extra || {} }); setTimeout(pump, 0); };   // 测试用：马上排一个回应

  // ---------------------------------------------------------------- 兑换项（名字、价格；点歌要再选一首）
  const ITEMS = [
    { key: 'sip', label: '让寞寞喝口热可可', cost: 80 },
    { key: 'song', label: '点一首歌', cost: 120, pick: 'song' },
    { key: 'stretch', label: '让寞寞伸个懒腰', cost: 150 },
    { key: 'name', label: '念我的名字', cost: 200 },
    { key: 'turn', label: '让寞寞回头看一眼', cost: 250 },
    { key: 'look', label: '让寞寞看镜头3秒', cost: 300 },
  ];
  P.items = () => ITEMS.map((x) => Object.assign({}, x));
  // 点歌：歌单里挑四首（不含正在放的）
  let songs = null;
  P.songs = async function () {
    try {
      const L = await (A() && A().music && A().music.lists ? A().music.lists() : null);
      const now = (L && L.now) || [];
      const cur = A() && A().music && A().music.current ? A().music.current() : null;
      const all = now.map((t, i) => ({ key: String(i), idx: i, name: t.title })).filter((t) => t.name && !(cur && cur.list === 'now' && cur.idx === t.idx));
      if (!songs || songs.some((s) => cur && cur.list === 'now' && s.idx === cur.idx)) songs = all.sort(() => Math.random() - 0.5).slice(0, 4).sort((a, b) => a.idx - b.idx);
      return songs.slice();
    } catch (e) { return []; }
  };

  P.canRedeem = () => !climax();
  P.canGift = () => !climax();
  P.queue = () => st.queue.filter((q) => !q.internal).map((q) => ({ key: q.key, label: q.label }));
  const inCheeseRescue = () => {
    const d = D();
    return Boolean(d && d.cheeseRescueWindow && d.cheeseRescueWindow.active);
  };
  const busy = () => {
    const d = D();
    const peakBlocked = !inCheeseRescue() && Boolean(d && d.peakQuiet && d.peakQuiet());
    return !!(climax() || (WW.games && WW.games.running) || peakBlocked || doc.hidden || st.running);
  };
  P.busy = busy;

  P.redeem = function (key, extra = {}) {
    const it = ITEMS.find((x) => x.key === key);
    if (!it || !P.canRedeem()) return { ok: false };
    const d = D();
    const urgentRescue = inCheeseRescue() && (key === 'sip' || key === 'stretch');
    if (urgentRescue) {
      d.cheeseRescueWindow.rescue(key, 'perk');
    }
    const job = { key, label: it.label, cost: it.cost, extra: Object.assign({ wasCrisis: urgentRescue }, extra || {}), at: Date.now() };
    const queued = !urgentRescue && (busy() || st.queue.length > 0);
    if (urgentRescue) st.queue.unshift(job);
    else st.queue.push(job);
    emit('perks:queue', { queue: P.queue() });
    pump();
    return { ok: true, queued, ahead: queued ? P.queue().length - 1 : 0 };
  };
  async function pump() {
    if (st.running || !st.queue.length || busy()) return;
    const job = st.queue.shift();
    st.running = job;
    emit('perks:queue', { queue: P.queue(), running: job.key });
    try {
      if (!job.internal && ui().chat && ui().chat.system) ui().chat.system(`${myName()} 兑换了 ${job.label}`, { kind: 'redeem' });
      emit('perks:react', { key: job.key, phase: 'start', stage: stageN() });
      await (REACT[job.key] || (async () => {}))(job);
    } catch (e) { console.warn('[perks]', job.key, e); }
    await sleep(1200);
    st.running = null;
    emit('perks:react', { key: job.key, phase: 'done' });
    emit('perks:queue', { queue: P.queue() });
    pump();
  }
  setInterval(pump, 1000);

  async function fetchV6PerkLine(perkKey, wasCrisis = false) {
    if (!WW.mogents || typeof WW.mogents.v6Step !== 'function') return '';
    const v6 = await WW.mogents.v6Step(
      {
        act: stageN(),
        channel: 'perk',
        text: perkKey,
        window_tag: wasCrisis ? 'tapping_crisis' : '',
        player_name: myName(),
      },
      { autoApply: true, timeoutMs: 5500 },
    ).catch(() => null);
    return (v6 && v6.ok && Array.isArray(v6.reply) && v6.reply[0]) ? String(v6.reply[0]) : '';
  }

  // ---------------------------------------------------------------- 兑换的回应（前期日常；中后期经 V6 实时扭曲，第三幕喝水可救下芝士）
  const REACT = {
    async sip() {
      const n = stageN();
      const d = D();
      const wasCrisis = Boolean((arguments[0] && arguments[0].extra && arguments[0].extra.wasCrisis) || (d && d.cheeseRescueWindow && d.cheeseRescueWindow.active));
      if (wasCrisis) d?.cheeseRescueWindow?.rescue?.('sip', 'perk');
      const lineP = fetchV6PerkLine('sip', wasCrisis);
      if (n >= 3 || wasCrisis) {
        gaze('camera', { hold: 7500, blink: false, snap: false });
        await sleep(400);
        // 危机里这一口由行动层在做（js/world/action.js），等它做完，不再播第二遍
        if (wasCrisis && WW.action) await WW.action.settled();
        else await Promise.race([play('sip'), sleep(5500)]);
        const liveLine = await lineP;
        await say(liveLine || (wasCrisis ? '这杯凉水你替谁点的？' : '杯子早凉了'));
        await sleep(900);
        gaze('desk');
        return;
      }
      await Promise.race([play('sip'), sleep(6200)]);
      const liveLine = await lineP;
      await sleep(rand(600, 1100));
      await say(liveLine || pick(['可可有点温', '喝完继续写']));
    },
    async song(job) {
      const m = A() && A().music; if (!m) return;
      const idx = job.extra && job.extra.song != null ? +job.extra.song : 0;
      const n = stageN();
      const prev = (m.current && m.current().rate) || 1;
      gaze('monitor', { hold: 2600 });
      await sleep(rand(1200, 2000));
      m.play(idx, { list: 'now' });
      if (n >= 3) {
        // 放出来是降调的，中间卡一下
        m.rate(Math.min(prev, 0.93));
        const back = () => { try { m.rate(prev); } catch (e) { /* ignore */ } };
        const off = on('music:track', (i) => { if (!i || i.idx !== idx) { back(); off && off(); } });
        setTimeout(() => { try { m.distort('stutter', { len: 0.5, n: 3 }); } catch (e) { /* ignore */ } }, rand(9000, 15000));
        setTimeout(() => { back(); off && off(); }, 240000);
      }
      await sleep(rand(1400, 2400));
      const title = job.extra && job.extra.title;
      if (title) await say(title);
    },
    async stretch() {
      const n = stageN();
      const d = D();
      const wasCrisis = Boolean((arguments[0] && arguments[0].extra && arguments[0].extra.wasCrisis) || (d && d.cheeseRescueWindow && d.cheeseRescueWindow.active));
      if (wasCrisis) d?.cheeseRescueWindow?.rescue?.('stretch', 'perk');
      const lineP = fetchV6PerkLine('stretch', wasCrisis);
      if (wasCrisis && WW.action) {
        await WW.action.settled();
        const liveLine = await lineP;
        if (liveLine) await say(liveLine);
        return;
      }
      if (n >= 3) {
        const p = play('stretch');
        await sleep(2000);
        const s = S();
        if (s && s.freezeBody) {
          await Promise.race([s.freezeBody(rand(3200, 4200)), sleep(5000)]);
          try { A() && A().sfx && A().sfx('creak_real', { gain: -4 }); } catch (e) { /* ignore */ }
        }
        await Promise.race([p, sleep(5000)]);
        const liveLine = await lineP;
        if (liveLine) await say(liveLine);
        return;
      }
      await Promise.race([play('stretch'), sleep(6200)]);
      const liveLine = await lineP;
      await sleep(rand(600, 1100));
      await say(liveLine || pick(['坐久了肩膀有点酸', '继续继续']));
    },
    async name() {
      const n = stageN();
      const d = D(), nm = d && d.st && d.st.name;
      const lineP = fetchV6PerkLine('name', false);
      let ok = false;
      if (nm && WW.voice && WW.voice.name) {
        if (WW.climax && WW.climax.prepareVoice) await Promise.race([WW.climax.prepareVoice(nm, d.st.reading), sleep(6000)]);
        ok = await Promise.race([WW.voice.name(n >= 3 ? { noCall: true, behind: true, close: true } : { noCall: true, mic: true }), sleep(7000).then(() => false)]);
      }
      const liveLine = await lineP;
      if (!ok || n >= 2) await say(liveLine || (nm || myName()));
    },
    async turn(job) {
      const n = stageN();
      const s = S();
      if (n >= 4) {
        // 第四段起：她慢慢斜着越过镜头往你身后看，一言不发
        if (s && s.lookPast) await Promise.race([s.lookPast(Math.random() < 0.5 ? 'l' : 'r', 7000, { slow: 0.22, follow: 0.9 }), sleep(7600)]);
        else { gaze('camera', { hold: 7000, blink: false, slow: true }); await sleep(7200); }
        gaze('desk');
        return;
      }
      if (n === 3) {
        // 第三段：她直接拒绝兑换，平台把积分退回来
        await sleep(rand(1500, 2400));
        await say('不要');
        await sleep(900);
        if (job && job.cost && ui().points) ui().points.add(job.cost, { silent: true });
        if (ui().chat && ui().chat.system) ui().chat.system('寞寞 拒绝了这次兑换 积分已退回', { kind: 'redeem' });
        return;
      }
      // 第一二段：真转头看身后的窗帘，空的，耸耸肩
      const lineP = fetchV6PerkLine('turn', false);
      if (s && s.turnAway) {
        s.turnAway(true, { ms: 1200 });
        await sleep(2400);
        s.turnAway(false, { ms: 1000 });
        await sleep(1000);
      } else { gaze('window', { hold: 2400 }); await sleep(2600); }
      await Promise.race([play('shrug'), sleep(2100)]);
      const liveLine = await lineP;
      await say(liveLine || pick(['什么都没有', '没人呀', '后面就是墙']));
    },
    async look() {
      const n = stageN(), s = S();
      if (n >= 3) {
        // 第三段起：3秒到了她还不移开眼，一句话不说直勾勾盯满8秒
        gaze('camera', { hold: 8000, blink: false });
        await sleep(8200);
        gaze('desk');
        return;
      }
      gaze('camera', { hold: 3000 });
      setTimeout(() => { try { s && s.expression && s.expression('soft_smile', 0.3, 1600); } catch (e) { /* ignore */ } }, 1400);
      await sleep(3100);
      gaze('desk');
    },
  };

  // ---------------------------------------------------------------- 粉丝牌
  P.cocoaSent = () => st.cups;
  P.badges = function () {
    const b = [];
    if (ui().info && ui().info.state && ui().info.state().following) b.push({ name: '粉丝', kind: 'follow' });
    if (st.cups > 0) b.push('雾里 Lv.' + Math.min(20, st.cups));
    return b;
  };
  function paintBadge() { if (ui().chat && ui().chat.setSelf) ui().chat.setSelf({ badge: P.badges() }); }

  // ---------------------------------------------------------------- 热可可：每一段作用都不一样
  P.gift = function (o = {}) {
    if (!P.canGift()) return false;
    st.cups++; set('cups', st.cups);
    const name = myName();
    paintBadge();
    const cu = ui().chat;
    if (cu && cu.push) cu.push({ kind: 'gift', user: name, gift: '热可可', count: 1, self: true, time: new Date(), badge: P.badges() });
    if (ui().live && ui().live.giftBanner) ui().live.giftBanner({ user: name, avatar: (cu && cu.self && cu.self().avatar) || 'default', gift: '热可可', n: 1 });
    if (!st.firstGift) { st.firstGift = true; set('firstGift', true); setTimeout(() => ui().points && ui().points.add(20), 1400); }
    emit('gift:send', { name: '热可可', count: 1, perks: true, cups: st.cups, stage: stageN() });
    st.queue.push({ key: 'cocoa', label: '热可可', internal: true, extra: { stage: stageN() } });
    if (!o.quietQueue) pump();
    return true;
  };
  REACT.cocoa = async function (job) {
    const d = D();
    if (d && d.cheeseRescueWindow && d.cheeseRescueWindow.active) {
      d.cheeseRescueWindow.rescue('sip');
    }
    const n = Math.min(4, (job.extra && job.extra.stage) || stageN());
    const name = myName();
    if (n <= 1) {
      // 打字谢你（带名字），二十秒内端起杯子喝一口，冒着热气
      await sleep(rand(2600, 4200));
      const lines = her().gift_thanks && her().gift_thanks.length ? her().gift_thanks : ['谢谢{name}的热可可'];
      await say(fillName(pick(lines)), { glance: true });
      steamOff(false);
      await sleep(rand(5000, 11000));
      await Promise.race([play('sip'), sleep(7000)]);
      return;
    }
    if (n === 2) {
      // 喝到一半，杯口的热气一下子停了（同一帧房间声音掉一下）；她照样喝完：「有点凉了」
      await sleep(rand(4000, 8000));
      const p = play('sip');
      await sleep(2600);
      if (steamOff(true)) { st.steamOff = true; set('steamOff', true); }
      const a = A();
      try { if (a && a.cut && (!a.state || ['restore', null, undefined].includes(a.state().cut))) { a.cut('silence'); setTimeout(() => { if (a.state().cut === 'silence') a.cut('restore'); }, 380); } } catch (e) { /* ignore */ }
      await Promise.race([p, sleep(5000)]);
      await sleep(rand(1600, 2600));
      await say('有点凉了');
      return;
    }
    if (n === 3) {
      // 不谢，只打你的名字；从桌子底下又拿出一个杯子，放在同桌的位子上，推过去
      await sleep(rand(3000, 5000));
      await say(name);
      if (!st.cup2) {
        await sleep(rand(2200, 3400));
        if (prop('cup2', true)) { st.cup2 = true; set('cup2', true); }
        await sleep(6000);
      }
      return;
    }
    // 第四段你又送了一杯：只打名字，喝的时候看着你
    await sleep(rand(3000, 5000));
    await say(name);
    await sleep(rand(2000, 4000));
    gaze('camera', { hold: 7000, blink: false });
    await Promise.race([play('sip'), sleep(7000)]);
    await sleep(800);
    gaze('desk');
  };
  // 第四段：聊天里出现「在吗 送出 热可可×1」——那个从来不在观众名单里的号（头像是那张涂鸦）。她端起给你的那个杯子喝，看着你。没人提。
  // 不记在你名下（用户 2026-12-09：没做的事不许算到玩家头上），杯数也不加
  REACT.phantom = async function () {
    const cu = ui().chat;
    st.phantom = true; set('phantom', true);
    if (cu && cu.push) cu.push({ kind: 'gift', user: '在吗', gift: '热可可', count: 1, time: new Date(), avatar: 'zaima' });
    emit('perks:phantom', { cups: st.cups, from: '在吗' });
    await sleep(rand(4000, 6500));
    gaze('camera', { hold: 8000, blink: false });
    await sleep(600);
    await Promise.race([play('sip', st.cup2 ? { cup: 'cup2', prop: 'cup2' } : {}), sleep(7000)]);
    await sleep(1500);
    if (st.cup2) prop('cup2', 'empty');
    gaze('desk');
  };
  function schedulePhantom() {
    if (st.phantom) return;
    const go = () => {
      if (st.phantom || stageN() < 4 || climax()) return;
      if (busy() || st.queue.length) { setTimeout(go, 8000); return; }
      st.queue.push({ key: 'phantom', label: '', internal: true, silent: true });
      pump();
    };
    setTimeout(go, rand(70000, 150000));
  }

  // ---------------------------------------------------------------- 关注
  P.followed = function (o = {}) {
    const name = myName(), cu = ui().chat;
    if (cu && cu.system) cu.system(`${name} 关注了主播`, { kind: 'follow' });
    paintBadge();
    if (!st.followedOnce) { st.followedOnce = true; set('followedOnce', true); setTimeout(() => ui().points && ui().points.add(50), 900); }
    if (stageN() < 3 && !o.auto) setTimeout(() => say(fillName(her().follow_thanks_name || '谢谢{name}的关注'), { glance: true }), rand(1400, 2400));
    emit('follow', { on: true, perks: true, auto: !!o.auto });
  };
  // 取消关注：前期就是取消（第一次她打一个「……」）；第三段起第一次会自己又关注上，再取消一次才真的取消，她停笔看着镜头 8 秒
  P.unfollowed = function () {
    const n = stageN();
    if (n >= 3 && !st.unfollowTrick) {
      st.unfollowTrick = true; set('unfollowTrick', true);
      emit('follow', { on: false, perks: true, reverted: true });
      return 'revert';
    }
    paintBadgeSoon();
    emit('follow', { on: false, confirmed: true, perks: true });
    if (n >= 3 && !climax()) {
      const s = S();
      try { s && s.typing && s.typing(false); A() && A().pen && A().pen(false); } catch (e) { /* ignore */ }
      gaze('camera', { hold: 8000, blink: false });
      setTimeout(() => gaze('desk'), 8200);
    } else if (!st.unfollowedEarly && !climax()) {
      st.unfollowedEarly = true; set('unfollowedEarly', true);
      setTimeout(() => say('……'), rand(2600, 4000));
    }
    return 'real';
  };
  const paintBadgeSoon = () => setTimeout(paintBadge, 0);
  // 从没点过关注：第四段某个时候按钮自己变成「已关注」。没人提。
  function scheduleAutoFollow() {
    if (st.autoFollow || st.followedOnce) return;
    setTimeout(() => {
      const I = ui().info;
      if (st.autoFollow || st.followedOnce || stageN() < 4 || climax() || !I || I.state().following) return;
      st.autoFollow = true; set('autoFollow', true);
      I.set({ following: true, followers: I.state().followers + 1 });
      if (U_()) U_().set('follow', true);
      paintBadge();
      emit('follow', { on: true, perks: true, auto: true });
    }, rand(60000, 150000));
  }

  // ---------------------------------------------------------------- 积分来源
  // 新人礼：第一次进来，取好名字、没有弹窗挡着的时候
  const welcomeT = setInterval(() => {
    if (st.welcome) { clearInterval(welcomeT); return; }
    const d = D(), M = U_() && U_().modal;
    if (!ui().points || !d || !d.st || !d.st.name || doc.hidden || (M && M.stack.length) || climax()) return;
    st.welcome = true; set('welcome', true); clearInterval(welcomeT);
    ui().points.add(150);
    if (ui().toast) ui().toast('新人礼：150积分已到账');
  }, 2500);
  on('chat:send', () => {
    const m = Math.floor(Date.now() / 60000);
    if (m !== st.msgMin) { st.msgMin = m; st.msgPts = 0; }
    if (st.msgPts >= 10 || !ui().points) return;
    if (D() && D().st && D().st.beat5_completed) return;          // 第一幕之后发言不给分
    st.msgPts += 5; ui().points.add(5, { silent: true });
  });
  on('games:end', (e) => { if (e && e.result && !/^(quit|decline|declined|skip|busy|cancel)/.test(e.result) && ui().points) ui().points.add(30); });

  // ---------------------------------------------------------------- 剧情
  on('story:stage', (e) => {
    const n = (e && e.stage) || stageN();
    if (n >= 4) { schedulePhantom(); scheduleAutoFollow(); }
  });
  on('story:climax', (e) => { if (e && e.phase === 'start') { st.queue.length = 0; emit('perks:queue', { queue: [] }); emit('perks:closed', {}); } });
  // 刷新以后把留下的东西摆回去：桌上给你的那个杯子、停了的热气、粉丝牌
  (function restore(k) {
    const s = S();
    if (!s || !D() || !D().st) { if (k < 60) setTimeout(() => restore(k + 1), 1000); return; }
    if (st.cup2 && stageN() >= 3) prop('cup2', st.phantom ? 'empty' : true, { instant: true });
    if (st.steamOff && stageN() >= 2) steamOff(true);
    paintBadge();
    if (stageN() >= 4) { schedulePhantom(); scheduleAutoFollow(); }
    // 关注过的人下次再来：平台提醒「你关注的主播 寞寞 正在直播」
    const d = D();
    if (d.st.visits > 1 && U_() && U_().get('follow', false) && !d.st.ended && !sessionStorage.getItem('ww5:followLive')) {
      try { sessionStorage.setItem('ww5:followLive', '1'); } catch (e) { /* ignore */ }
      setTimeout(() => { if (ui().inpageNotify && !climax()) ui().inpageNotify({ kind: 'system', from: '开播提醒', avatar: 'her', text: (U_() && U_().t('homeFollowLive')) || '你关注的主播 寞寞 正在直播', ms: 7000 }); }, 3500);
    }
  })(0);
})(window);
