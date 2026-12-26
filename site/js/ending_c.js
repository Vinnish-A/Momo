// 公屏熟人接话。结局 C 的判定归剧本。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const E = (WW.endc = WW.endc || {});
  const bus = () => WW.bus, D = () => WW.director, chat = () => WW.chat, ui = () => WW.ui, stage = () => WW.stage, audio = () => WW.audio;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const REGS = ['夜航', '芝士焗饭', '小满', '27'];
  const DAYS = { 夜航: 1031, 芝士焗饭: 44, 小满: 1027, 27: 1029 };
  const DEV = /[?&]dev\b/.test(location.search);
  const st = () => D()?.st || {};
  const S0 = () => { const s = st(); s.endc = s.endc || { cnt: {}, words: '', armed: false, helper: '' }; return s.endc; };
  const save = () => { try { D()?.save?.(); } catch (e) { /* ignore */ } };
  function runId() {
    const s = st();
    if (!s.runId) { const a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < 12; i++) a[i] = Math.random() * 256; } s.runId = btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); save(); }
    return s.runId;
  }
  const pid = () => { try { return WW.board?.pid?.() || ''; } catch (e) { return ''; } };
  async function post(path, body, ms = 9000) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), ms);
    try {
      const sid = await WW.api?.session?.();
      const r = await fetch('./api/regs/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ pid: pid(), run: runId(), sid: sid || '' }, body)), signal: ctl.signal });
      return r.ok ? await r.json() : null;
    } catch (e) { return null; } finally { clearTimeout(tm); }
  }

  let lastDarkAt = 0, lastDelAt = 0, lastLights = '';
  // 结局 C 那一段：弹幕里只剩这边自己发的（别人在路上的回复、路人、人群都不进来）。'hard' 演的时候；'soft' 演完以后只放系统提示
  let gate = '', passing = 0;
  const own = (fn) => { passing++; try { return fn(); } finally { passing--; } };
  const W = { away: () => !!(D()?.herAway || stage()?.herHidden) };
  // 那一下（灯黑 / 她删消息 / 她不在）前后：有人答应了你的时候，人群和路人的刷屏先不进来，好让你打字
  const inMoment = () => { const t = now(); return W.away() || t - lastDarkAt < 12000 || t - lastDelAt < 12000; };
  function wire() {
    const B = bus(); if (!B || wire.on) return; wire.on = true;
    B.on('chat:arrived', row => { if (row.invite) tick(row); });
    // 答应了帮你、却没送成：高潮一开始，他也不在了（和别人一样变灰，不另说一句）
    B.on('story:climax', (p) => {
      const e = S0(), C = chat();
      if (p?.phase !== 'start' || p.from === 'two' || !e.armed || !e.helper || C?.silent?.has(e.helper)) return;
      C.silent.add(e.helper); ui()?.viewers?.setState?.(e.helper, 'grey'); B.emit('story:goneQuiet', { user: e.helper });
    });
    setInterval(() => {
      const m = stage()?.lightsMode || ''; if (m && m !== lastLights && /out|off|dark/.test(m)) lastDarkAt = now(); lastLights = m;
    }, 250);
  }
  function wireUi() {
    const U = ui(), S = stage();
    if (!U?.chat?.replace || !U.blackout || !S?.on) return false;
    if (!wireUi.st) { wireUi.st = true; S.on('lightning', () => { lastDarkAt = now(); }); }
    // 灯灭、黑屏：那一下（打雷那一下它眼前是白的）
    if (U && U.blackout && !U.blackout.__endc) { const ob = U.blackout; U.blackout = function (on) { if (on) lastDarkAt = now(); return ob.apply(this, arguments); }; U.blackout.__endc = true; }
    // 她删掉一条消息的那一下（她的手占着）
    if (U?.chat?.push && !U.chat.push.__endc) {
      const op = U.chat.push;
      U.chat.push = function (m) {
        if (!passing && m) {
          if (gate === 'hard') return null;
          if (gate === 'soft' && !(m.kind === 'system' || m.kind === 'notice' || m.self)) return null;
          if (!gate && S0().armed && !S0().withdrawn && inMoment() && (m.anon || (m.kind === 'gift' && !m.self))) return null;
        }
        return op.apply(this, arguments);
      };
      U.chat.push.__endc = true;
    }
    if (U?.chat?.typing && !U.chat.typing.__endc) { const ot = U.chat.typing; U.chat.typing = function (on) { if (gate && on && !passing) return; return ot.apply(this, arguments); }; U.chat.typing.__endc = true; }
    if (U?.chat?.replace && !U.chat.replace.__endc) { const orp = U.chat.replace; U.chat.replace = function (id, m) { if (m && m.kind === 'deleted') lastDelAt = now(); return orp.apply(this, arguments); }; U.chat.replace.__endc = true; }
    return true;
  }

  // 只给刚上屏的话一次接话机会。玩家自己的话在 /turn 处理，编排中途也不插嘴。
  let pending = null;
  function card() {
    const rows = chat().publicRows(), tail = chat().recent.at(-1), t = now();
    const completed = (WW.action?.log?.() || []).filter(a => a.done && !a.interrupted && t-a.startedAt-a.ms <= 30000);
    return {activity:WW.momo.activity(), steam:stage()?.steamOn, completed:completed.map(a=>a.clip || a.id), lines: rows.map(r => ({
      user:r.user, text:String(r.text || ''), self:r.self, her:r.her,
      ago:Math.max(0, Math.round((t - r.at) / 1000)),
      new:r === tail && !!r.invite && r.ticket === WW.story.current?.ticket
    }))};
  }
  async function tick(row = chat()?.recent.at(-1)) {
    const C = chat(), key = C?.socialWindow(), s = st();
    if (!key || !s.name || !row?.invite || row.self || pending === row || E.running) return;
    const valid = () => row === C.recent.at(-1) && row.ticket === WW.story.current?.ticket &&
      C.socialWindow() === key && C.present(row.user) && now() - row.at < 21000;
    if (!valid()) return;
    pending = row;
    const j = await post('tick', {ticket:row.ticket, alive:REGS.filter(C.present), card:card()}, 15500);
    const l = j?.ok && j.lines?.[0];
    if (!l || !valid() || l.name === row.user || (l.pat && l.pat !== row.user)) return;
    const wait = Math.max(500, rand(4800, 7900) - (now() - row.at));
    C.later(wait, async () => {
      if (!valid() || !C.rateOk(l.name, true)) return;
      // 接话的人反问了一句，给对方留一次回话的机会。
      const follow = row.invite === 1 && /[?？]|吗$/.test(l.text || '') ? 2 : 0;
      if (await C.socialLine(l, valid, follow)) bus().emit('regs:said', {name:l.name, to:row.user});
    });
  }
  E.card = card;
  E.tick = tick;

  // ---------------------------------------------------------------- 留下来的人和结束页
  E.keeps = (u) => { const e = S0(); return !!(e.armed && e.helper === u && !e.withdrawn && !st().ended); };
  E.stay = (u) => bus().emit('regs:stay', { name: u });
  // 结束页（climax.end 里 ending === 'C' 时来拿）：观看最久只有你和帮你的那个人，没有在吗；没有下一场
  E.endTop = (s, watched) => {
    const h = s.endingC?.helper || '';
    return [{ name: s.name || '你', dur: watched }].concat(h ? [{ name: h, dur: (DAYS[h] || 1031) + '天' }] : []);
  };

  // ---------------------------------------------------------------- 之后再来（climax.aftermath 里 C 走这里）
  function dateLabel(t) { const x = new Date(t); return `${x.getMonth() + 1}月${x.getDate()}日 ${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; }
  E.aftermath = async function ({ revisit } = {}) {
    const d = D(), s = d.st, U = ui(), L = U.live, C = chat(), S = stage(), A = audio();
    if (!s.ended) { s.ended = true; s.ending = 'C'; s.endedAt = s.endingC?.at || now(); save(); }
    const h = s.endingC?.helper || '', at = s.endingC?.at || s.endedAt || now();
    const when = dateLabel(at);
    // 名单：在吗「最后离开」不再是「从未」；帮你的那个人停在那天，再也没回来
    const mem = (d.data.members || []).map((m) => (m.name === '在吗' ? Object.assign({}, m, { lastLeave: when, state: 'offline' }) : m.name === h ? Object.assign({}, m, { lastLeave: when, state: 'offline' }) : m));
    const me = { name: s.name, avatar: s.avatar || 'default', joinedDay: WW.clock.dayNumber(), level: s.gifts ? 1 : 0, first: s.firstMsg || '', last: s.lastMsg || s.firstMsg || '', lastDay: WW.clock.dayNumber(), state: 'offline', regular: false, since: s.firstAt || now() };
    U.members?.set?.(mem.concat([me]));
    WW.vod?.init(d, { aftermath: true, left: false });
    try { d.vodGuard?.(); d.chapterName?.(); } catch (e) { /* ignore */ }
    // 不跟着你了：后台的闹鬼层不开
    const hr = new Date().getHours(), mi = new Date().getMinutes();
    const others = REGS.filter((n) => n !== h);
    L?.loading?.(false);
    U.chat?.setInput?.({ enabled: false, placeholder: '直播已结束' });
    for (const n of REGS) C.silent?.add(n);
    C.chatterOn = false;
    if (hr === 21 && mi < 30) {
      // 晚自习那半小时：直播开着，椅子空着，台灯亮着，没有雨。其余常驻挂着，谁都不说话；他的位置空着
      L?.setBadge?.({ day: WW.clock.dayNumber(), start: new Date().setHours(21, 0, 0, 0) });
      L?.cover?.('none');
      S?.setVisible?.(true); S?.hideHer?.(true, { ms: 0 }); S?.lights?.('normal', 0);
      A?.setRain?.(false); A?.music?.stop?.();
      const vs = others.map((n) => ({ name: n, state: 'watching' })).concat(h ? [{ name: h, state: 'grey' }] : [], [{ name: s.name, avatar: s.avatar, state: 'online' }]);
      U.viewers?.set?.(vs); U.viewers?.setHeadCount?.(others.length + 1); L?.setCount?.(others.length + 1);
      return;
    }
    S?.setVisible?.(false); S?.shot?.('empty');
    (WW.climax?.firstImage || ((u) => Promise.resolve(u[u.length - 1])))(['./img/scene/realcam_empty.jpg', './img/room/room_endcard.jpg'])
      .then((u) => L?.setCoverImage?.('offline', u));
    L?.offline?.({ title: '主播不在', sub: '主播已下播' });
    L?.cover?.('offline');
    L?.setCount?.(1);
    U.viewers?.set?.([{ name: s.name, avatar: s.avatar, state: 'online' }].concat(h ? [{ name: h, state: 'grey' }] : []));
    U.viewers?.setHeadCount?.(1);
    for (const m of (s.msgs || []).slice(-24)) own(() => U.chat?.push?.({ user: s.name, text: m.text, self: true, kind: 'self', time: new Date(m.at), avatar: s.avatar }, { quiet: true }));
    U.chat?.notice?.('直播已结束');
    A?.far?.(true); A?.music?.stop?.();
  };

  // ---------------------------------------------------------------- 启动
  function boot() {
    if (!WW.bus || !WW.director) { setTimeout(boot, 500); return; }
    wire();
    let n = 0; const go = () => { if (!wireUi() && ++n < 60) setTimeout(go, 1000); };
    setTimeout(go, 800);
  }
  if (DEV) E.dev = { state: () => Object.assign({}, S0(), { runId: runId(), lastDarkAt, lastDelAt }), tick, card };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})(window);
