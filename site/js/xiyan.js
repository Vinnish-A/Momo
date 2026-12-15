// 戏言成谶 / 学舌（docs/lore.md §8，站长 2026-12-09 批的设计）
// 玩梗是在拆掉认真；在这里，她把刷梗的人掏空，只剩他那句梗。她只认得写在纸上的字：你刷的梗她写下来、学会、再说给你听。
// 反应跟梗是什么意思无关（牛逼、灭建国是谁、滚木、辣条都一样），谁都不解释。
//
// 玩家（每一局分开数，st.xiyan）：
//   第 1 次：没人笑、没人接，全场静几秒；她用铅笔把那几个字一个字一个字写在纸上，再圈起来（inscription.js inscribe）
//   第 2 次：所有人一起复读他那句，间隔一模一样，直到聊天框满了；然后一下全撤回（橡皮一声），只剩他自己那条
//   第 3 次起：他的名字闪一帧变成那句梗；她用自己的声音平平地念「{名字} {梗}」；这句进静音的碎碎念；算一次不敬
//   问句梗（X是谁）：她答「是你」/ 他的名字；第 2 次是所有人（常驻也在）同一刻打出同一句问话，再一起撤回
//   征兆（一局最多一次，第二段起）：梗里有「雷」→ 闪电那一帧有人影；「门」→ 门把手；「灯」→ 台灯暗一下
// 路人（第二段起，一局最多 1–2 个）：B站式的路人进来刷梗，她平平地照字面回他（问句就回他自己的名字），
//   过一会儿他不说话了、名字变灰、在陪伴榜上闪一下牌位，再过一会儿他的号发来一张屋里的照片。
//   她回他之前，你@他真心提醒（别说了 / 快撤回）：他撤回，活下来（常驻 tick 判真不真心，信任 +）。
//   你跟着刷（+1 / 我也 / 同一句）：笔转向你，你从第 2 次开始。
// 动作只能从下面的白名单里挑（PAL）：每个动作同一帧有声音、有冷却、有段落门槛；模型（常驻 tick）只能挑路人刷哪一句，
//   其余全是代码。文字一律过禁用词（不说再见、不解释、不用～）。切出去剧情就停（vsleep 只数看得见的时间），从不拦离开。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const X = (WW.xiyan = WW.xiyan || {});
  const D = () => WW.director || {}, st = () => D().st || {}, chat = () => WW.chat, ui = () => WW.ui, stage = () => WW.stage, audio = () => WW.audio, bus = () => WW.bus;
  const DEV = /[?&]dev\b/.test(location.search);
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const chars = (s) => [...String(s || '')].length;
  const han = (s) => (String(s || '').match(/[一-鿿]/g) || []).length;
  // 只数看得见的时间（切出去剧情就停在原地）
  function vsleep(ms) {
    return new Promise((res) => {
      let left = ms, t0 = 0, tm = null;
      const arm = () => { t0 = performance.now(); tm = setTimeout(done, Math.max(0, left)); };
      const vis = () => { if (doc.hidden) { if (tm) { clearTimeout(tm); tm = null; left -= performance.now() - t0; } } else if (!tm) arm(); };
      function done() { doc.removeEventListener('visibilitychange', vis); res(); }
      doc.addEventListener('visibilitychange', vis);
      if (!doc.hidden) arm();
    });
  }
  const save = () => { try { D().save?.(); } catch (e) { /* ignore */ } };
  const S0 = () => { const s = st(); if (!s.xiyan) s.xiyan = { n: 0, omen: false, passers: 0, cap: Math.random() < 0.45 ? 2 : 1, nextAt: 0 }; return s.xiyan; };
  const name = () => st().name || '新来的';
  const stageN = () => +st().stage || 1;
  const off = () => { const s = st(); return !!(s.ended || s.s5 || stageN() >= 5 || WW.climax?.running || D().climaxQueued || D().hold); };

  // ---------------------------------------------------------------- 数据
  let DATA = null;
  function data() {
    if (DATA) return Promise.resolve(DATA);
    return fetch('./data/xiyan.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
      DATA = j || { passers: ['路过的打工人'], memes: [{ t: '滚木' }], answer: { flat: ['{meme}'], q: ['{user}'], player_q: ['是你'] }, join: '^(\\+1|1|我也)$', warn: '别说|快撤|撤回', photo: [] };
      DATA.joinRx = new RegExp(DATA.join || '^$', 'i'); DATA.warnRx = new RegExp(DATA.warn || '别说');
      return DATA;
    });
  }

  // ---------------------------------------------------------------- 文字：禁用词（她从不说再见、不解释；不用～；不说「梗」）
  const BANNED = /拜拜|再见|886|下次见|晚安|～|~|梗|意思是|解释|结局|通关|攻略|规则|笔仙|送走/;
  function clean(t, max = 16) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (!t || chars(t) > max || BANNED.test(t)) return '';
    try { const p = WW.memes?.profane?.(t); if (p && p.hit && p.category !== 'mild') return ''; } catch (e) { /* 词表还没载入 */ }
    return t;
  }

  // ---------------------------------------------------------------- 动作（白名单）
  // 每个：stage 段落门槛、cd 冷却（毫秒，看得见的时间）、snd 同一帧的声音（写在 run 里）
  const LAST = {};
  const PAL = {
    // 她在纸上写（铅笔声：inscription.js 每一笔自带 pencil_glide；落笔 pen_tap）
    write_on_paper: { stage: 1, cd: 5000, run: (a) => (WW.inscription?.inscribe ? WW.inscription.inscribe(a.text, { wait: a.wait, answer: a.answer }) : Promise.resolve(false)) },
    // 全场静（声音：房间的底噪往下一沉）
    hush: { stage: 1, cd: 0, run: (a) => hush(a.sec) },
    // 所有人复读（声音：每一条同一帧一声一模一样的「叮」，像节拍器）
    parrot: { stage: 1, cd: 15000, run: (a) => parrot(a.text, a) },
    // 一下全撤回（声音：橡皮擦一下）
    retract_all: { stage: 1, cd: 0, run: () => retractAll() },
    // 名字闪一帧（声音：同一帧卡一下）
    name_flash: { stage: 1, cd: 6000, run: (a) => nameFlash(a.text) },
    // 她用自己的声音念（声音就是她）；声音出不来才打字（声音或文字，不两样都有）
    say: { stage: 1, cd: 12000, run: (a) => sayVoice(a.text, a.paper) },
    // 她平平地回一句（声音：打字声，herType 自带）
    answer_literal: { stage: 1, cd: 3000, run: (a) => herLine(a.text) },
    // 路人被带走（声音：房间的底噪往下一沉，和名字变灰同一帧）
    passer_taken: { stage: 2, cd: 60000, run: (a) => passerTaken(a.user) },
    // 进静音的碎碎念（它本身就是声音）
    mutter_queue: { stage: 1, cd: 0, run: (a) => { WW.volume?.queueLine?.('{n} ' + a.text); } },
    // 征兆（每个自带同一帧的声音：雷声 / 门把手 / 电流声）
    omen: { stage: 2, cd: 1e9, run: (a) => omen(a.char) },
  };
  const vnow = () => (D().vnow ? D().vnow() : now());
  function ok(step) {
    const P = PAL[step && step.a];
    if (!P) return false;
    if (stageN() < P.stage) return false;
    if (P.cd && vnow() - (LAST[step.a] || -1e12) < P.cd) return false;
    for (const k of ['text', 'answer']) if (step[k] != null && step[k] !== '' && !clean(step[k], k === 'text' && step.a === 'parrot' ? 30 : 16)) return false;
    return true;
  }
  // 按顺序演：{a, at（离上一步多少毫秒）, …}；不合法的那一步丢掉，后面照演
  async function play(plan) {
    const out = [];
    for (const step of plan || []) {
      if (off()) break;
      if (step.at) await vsleep(step.at);
      if (off()) break;
      if (!ok(step)) { out.push([step.a, 'skip']); continue; }
      LAST[step.a] = vnow();
      let r = null;
      try { r = PAL[step.a].run(step); if (step.sync && r && typeof r.then === 'function') r = await r; } catch (e) { r = null; }
      out.push([step.a, 'ok']);
      if (step.then) try { step.then(r); } catch (e) { /* ignore */ }
    }
    return out;
  }
  X.play = play;
  X.PAL = Object.keys(PAL);

  // ---------------------------------------------------------------- 动作本身
  let hushT = null;
  function hush(sec = 8) {
    const ms = Math.max(2000, Math.min(14000, sec * 1000));
    try { D().chatHush?.(ms); } catch (e) { /* ignore */ }
    try { ui().live?.danmaku?.hush?.(ms); } catch (e) { /* ignore */ }
    try { audio()?.muffle?.(true); } catch (e) { /* ignore */ }
    clearTimeout(hushT); hushT = setTimeout(() => { try { audio()?.muffle?.(false); } catch (e) { /* ignore */ } }, Math.min(ms, 2600));
    return vsleep(ms);
  }
  // 复读：一样的话、一样的间隔，直到聊天框满了。unison：同一刻全部出来（问句梗，常驻也在里面）
  const PARROT = { ids: [] };
  function rowsToFill() {
    const L = doc.querySelector('#chat .chat-list, .chat-list, #chat-list');
    const row = L && L.querySelector('.msg');
    const h = L ? L.clientHeight : 420, rh = row ? Math.max(22, row.getBoundingClientRect().height) : 30;
    return Math.max(8, Math.min(26, Math.ceil(h / rh) + 1));
  }
  function parrot(text, a = {}) {
    const U = ui(), C = chat(); if (!U?.chat?.push || !text) return Promise.resolve();
    const n = a.n || rowsToFill(), gap = a.gap || 380;
    const who = [];
    if (a.regs) for (const r of D().REGULARS || []) if (!C?.silent?.has(r) && r !== '27') who.push({ user: r, reg: true });
    while (who.length < n) who.push({ user: D().crowdId ? D().crowdId(true) : '游客' + Math.floor(1000 + Math.random() * 9000) });
    try { D().chatHush?.(n * gap + 4500); } catch (e) { /* ignore */ }
    const one = (w) => {
      const info = w.reg ? (D().REG_INFO || {})[w.user] || {} : {};
      const id = U.chat.push({ user: w.user, text, kind: 'viewer', avatar: w.reg ? info.avatar : 'default', anon: !w.reg, color: info.color, time: Date.now() }, { now: true });
      if (id != null) { PARROT.ids.push(id); if (!w.reg) try { doc.querySelector(`.msg[data-id="${id}"]`)?.classList.add('is-anon'); } catch (e) { /* ignore */ } }
    };
    return new Promise((res) => {
      if (a.unison) {
        // 同一帧：所有人一起打出同一句；一声闷响
        who.forEach(one);
        try { audio()?.glitch?.('hiccup', 90); audio()?.sfx?.('ping', { gain: -4 }); } catch (e) { /* ignore */ }
        res();
        return;
      }
      let i = 0;
      const step = () => {
        if (off() || i >= who.length) { res(); return; }
        one(who[i++]);
        try { audio()?.sfx?.('ping', { gain: -9, rate: 1 }); } catch (e) { /* ignore */ }   // 一模一样的「叮」
        vsleep(gap).then(step);
      };
      step();
    });
  }
  function retractAll() {
    const U = ui(); const ids = PARROT.ids.splice(0);
    if (!ids.length) return;
    // 同一帧：全部撤回（不留「撤回了一条消息」），橡皮一声
    try { audio()?.sfx?.('erase', { bus: 'fx', gain: -2 }); } catch (e) { /* ignore */ }
    for (const id of ids) { try { U?.chat?.remove?.(id); } catch (e) { /* ignore */ } }
    try { U?.chat?.scrollToBottom?.(); } catch (e) { /* ignore */ }
  }
  // 名字闪一帧：聊天里他自己那几行的名字，换成那句梗，下一帧换回来
  function nameFlash(text) {
    const els = [...doc.querySelectorAll('.msg.is-self .m-name')];
    if (!els.length || !text) return;
    const keep = els.map((e) => e.textContent);
    try { audio()?.glitch?.('hiccup', 60); } catch (e) { /* ignore */ }
    for (const e of els) e.textContent = text;
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { els.forEach((e, i) => { e.textContent = keep[i]; }); })));
  }
  // paper：她念的同一刻，纸上自己用铅笔写这几个字（声音和字不重复成两条聊天：聊天里只有声音或只有字，但画面上一定有东西）
  async function sayVoice(text, paper) {
    const S = stage();
    // 她停笔、抬头、平平地看着镜头念（不眨眼）
    try { S?.typing?.(false); audio()?.pen?.(false); S?.gaze?.('camera', { hold: 6500, blink: false }); S?.headTo?.('camera', { ms: 700, hold: 6000 }); } catch (e) { /* ignore */ }
    let url = null;
    try { url = WW.api?.tts ? await Promise.race([WW.api.tts(text, '', 'soft'), vsleep(9000).then(() => null)]) : null; } catch (e) { url = null; }
    let ok2 = false, inkP = null;
    const ink = () => { if (paper && !inkP && WW.inscription?.inscribe && !off()) { try { inkP = Promise.resolve(WW.inscription.inscribe(paper)).catch(() => null); } catch (e) { inkP = null; } } };
    if (url && audio()?.voice && !off()) {
      try { const h = audio().voice(url, { gain: 0 }); ok2 = true; ink(); await Promise.race([h.ended, vsleep(9000)]); } catch (e) { ok2 = false; }
    }
    if (!ok2 && !off()) { ink(); await herLine(text); }         // 声音出不来：打字（不两样都有）
    if (inkP) await Promise.race([inkP, vsleep(5000)]);          // 纸上那两个字写完、圈上，她才低头
    await vsleep(1500);
    try { S?.gaze?.(null); S?.headTo?.('desk', { ms: 900 }); S?.typing?.(true); } catch (e) { /* ignore */ }
  }
  function herLine(text) {
    const C = chat(); if (!C?.herType || !text) return Promise.resolve(null);
    return Promise.resolve(C.herType(text, { raw: true, force: true, glance: false })).catch(() => null);
  }
  async function omen(ch) {
    const S = stage(), A = audio();
    if (WW.safeMode) return;
    if (ch === '雷') {
      // 闪电那一帧有人影（舞台自己打一道闪，雷声落在同一帧；雨关着就换成屋里地板一声）
      try { S?.figures?.(1, { preset: 'window_r' }); } catch (e) { /* ignore */ }
      await vsleep(2600);
      try { S?.figures?.(0); } catch (e) { /* ignore */ }
    } else if (ch === '门') {
      // 门把手被慢慢按下去：她同一帧停笔、看一眼房门
      try { A?.sfx?.('door_handle', { gain: -6 }); S?.lookDoor?.(3200); } catch (e) { /* ignore */ }
      await vsleep(3600);
    } else if (ch === '灯') {
      // 台灯暗一下：同一帧电流卡一声
      try { A?.glitch?.('hiccup', 140); A?.sfx?.('lamp_hum', { gain: -4 }); S?.lights?.('dim', 120); } catch (e) { /* ignore */ }
      await vsleep(1100);
      try { S?.lights?.('normal', 500); } catch (e) { /* ignore */ }
    }
  }
  function omenChar(span) { const m = String(span || '').match(/[雷门灯]/); return m ? m[0] : ''; }

  // ---------------------------------------------------------------- 正在演的那一段：别的拍子等着
  let running = null, queued = null;
  async function hold(fn, ms) {
    const d = D(); const prev = d.rungUntil || 0;
    d.rungUntil = Math.max(prev, vnow() + ms);
    try { bus()?.emit('story:beat', { on: true, key: 'hushed' }); } catch (e) { /* ignore */ }
    try { return await fn(); } finally {
      try { bus()?.emit('story:beat', { on: false, key: 'hushed' }); } catch (e) { /* ignore */ }
    }
  }

  // ---------------------------------------------------------------- 玩家的梗
  function spanOf(text, info) {
    let s = String((info && info.span) || '').trim();
    if (!s) s = String(text || '').trim().replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, '');
    if (chars(s) > 10) s = [...s].slice(0, 10).join('');
    return s;
  }
  const Q_RX = /(是谁|谁是|是什么|是啥|叫什么|是哪位)[吗呢啊呀？?]*$/;
  // 名字念出来至少五个字（TTS 规则：带名字、整句）；太短就把梗念两遍（学舌）
  function voiceText(nm, span) {
    let t = `${nm} ${span}`;
    if (han(t) < 5) t = `${nm} ${span} ${span}`;
    return t.slice(0, 24);
  }
  function planFor(n, text, span, q) {
    const nm = name();
    const plan = [];
    const tier = Math.min(3, n);
    if (tier === 1) {
      const ans = q ? pick((DATA?.answer?.player_q || ['是你']).map((x) => x.replace('{name}', nm))) : '';
      plan.push({ a: 'hush', sec: 10 });
      plan.push({ a: 'write_on_paper', text: span, answer: ans && clean(ans, 8) ? ans : '', at: 900, sync: true });
    } else if (tier === 2) {
      if (q) {
        plan.push({ a: 'hush', sec: 4 });
        plan.push({ a: 'parrot', text: String(text).trim().slice(0, 30), unison: true, regs: true, at: 1400, sync: true });
        plan.push({ a: 'retract_all', at: 3200 });
        plan.push({ a: 'answer_literal', text: nm, at: 1800 });
      } else {
        plan.push({ a: 'parrot', text: String(text).trim().slice(0, 30), at: 1600, sync: true });
        plan.push({ a: 'retract_all', at: 1400 });
      }
    } else {
      plan.push({ a: 'hush', sec: 9 });
      plan.push({ a: 'name_flash', text: span, at: 1300 });
      plan.push({ a: 'say', text: q ? (han(nm) >= 3 ? `${nm} 是你呀` : `${nm} 是你呀 是你`) : voiceText(nm, span), paper: q ? '是你' : '', at: 900, sync: true });
      plan.push({ a: 'mutter_queue', text: q ? '是你呀' : span });
    }
    const oc = omenChar(span);
    if (oc && !S0().omen && stageN() >= 2) { S0().omen = true; save(); plan.push({ a: 'omen', char: oc, at: 1200, sync: true }); }
    return { plan, tier };
  }
  // director.js memeRound → 这里。info：{span, q, via}（本地梗百科 / 网上判的 / 深查 / 学会的）
  X.round = function (id, text, info, o = {}) {
    if (off()) return;
    const s0 = S0();
    if (o.atLeast) s0.n = Math.max(s0.n, o.atLeast - 1);
    s0.n++; save();
    const n = s0.n, span = spanOf(text, info), q = !!(info && info.q) || Q_RX.test(String(text || '').trim()) || Q_RX.test(span);
    if (info && String(info.id || '').startsWith('L:')) WW.memes?.reportHit?.(info.id);
    bus()?.emit('story:chuan', { text, meme: true, n });     // 后端闲聊别接这句、别解释（chat.js / ending_c.js 也听这个）
    bus()?.emit('xiyan:round', { n, tier: Math.min(3, n), q, via: (info && info.via) || 'local' });
    if (n >= 3) {
      // 不敬：只记次数（自习室公示上只显示次数，从不显示说了什么）；常驻的信任扣一点（ending_c.js → regs）
      try { WW.store?.set?.('bujing', (+WW.store.get('bujing') || 0) + 1); } catch (e) { /* ignore */ }
      bus()?.emit('story:bujing', { n: n - 2 });
      try { WW.board?.send?.('tick'); } catch (e) { /* ignore */ }
    }
    const go = async () => {
      await data();
      if (off()) return;
      const { plan, tier } = planFor(n, text, span, q);
      // 第 1 次：深查时悬在纸上的那支笔，直接接着写
      if (tier === 1 && X._stall) { const sp = X._stall; X._stall = null; plan.splice(1, 1); sp(span); }
      const ms = tier === 1 ? 17000 : tier === 2 ? 14000 : 16000;
      return hold(() => play(plan), ms);
    };
    if (running) { queued = go; return; }
    running = go().catch(() => null).finally(async () => {
      running = null;
      if (queued) { const q2 = queued; queued = null; await vsleep(2500); running = q2().catch(() => null).finally(() => { running = null; }); }
    });
  };

  // ---------------------------------------------------------------- 拿不准：后端在深查（chat.js → director.memePending → 这里）
  // 房间静下来，笔悬在纸上慢慢画圈；查出来是梗 → 笔接着把它写下来（第 1 次）；不是 → 纸淡掉，她照常回（晚几秒）
  X.pending = async function (tok, rec) {
    const C = chat(); const was = C?.chatterOn;
    if (C) { C.chatterOn = false; C.stopChatter?.(); }
    try { ui().live?.danmaku?.hush?.(9000); audio()?.muffle?.(true); } catch (e) { /* ignore */ }
    let give;
    const wait = new Promise((r) => { give = r; });
    X._stall = (t) => give(t);
    const pen = WW.inscription?.inscribe ? WW.inscription.inscribe(null, { wait }) : null;
    let v = null;
    try {
      const sid = await WW.api?.session?.();
      const t0 = now();
      while (!v && now() - t0 < 8000 && !off()) {
        const r = await fetch('./api/memes/pending', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok, sid: sid || '' }) }).then((x) => x.json()).catch(() => null);
        if (!r || !r.ok) break;
        if (r.done) v = r;
      }
    } catch (e) { v = null; }
    try { audio()?.muffle?.(false); } catch (e) { /* ignore */ }
    if (!(v && v.meme) || S0().n >= 1) { X._stall = null; give(null); }      // 不是梗、或者这不是第 1 次：纸淡掉
    if (C && was && !C.chatterOn && !off()) C.chatterOn = was;               // 是梗的话，接下来的静场自己会停住闲聊
    if (pen && !(v && v.meme)) await Promise.race([pen, vsleep(1500)]);
    bus()?.emit('xiyan:deep', { meme: !!(v && v.meme), ms: v ? v.ms : null });
    return v && v.meme ? { meme: true, span: v.span || '', q: !!v.q } : null;
  };

  // ---------------------------------------------------------------- 路人
  const PS = { active: null, used: new Set(), timer: 0 };
  function canPasser() {
    const d = D(), C = chat();
    if (off() || stageN() < 2 || doc.hidden || !st().name) return false;
    if (running || PS.active || C?.muted || C?.scriptOn?.() || d.peakQuiet?.() || d.crowdLoud || d.herAway || d.herStaring || d.gameOn || d.modalOpen) return false;
    return true;
  }
  function schedule(minMs, maxMs) {
    const s0 = S0();
    if (s0.passers >= s0.cap || PS.timer) return;
    PS.timer = 1;
    vsleep(rand(minMs, maxMs)).then(async () => {
      let k = 0;
      while (!canPasser() && k++ < 30) { if (off()) { PS.timer = 0; return; } await vsleep(12000); }
      PS.timer = 0;
      if (canPasser()) passer().catch(() => {});
    });
  }
  function memeOpts() {
    const W = (DATA?.memes || []).filter((m) => m && m.t && WW.memes?.matchIn?.(m.t));
    const L = (WW.memes?.learned || []).slice(0, 3).map((x) => ({ t: x.s, q: !!x.q, learned: true }));
    const all = W.concat(L).filter((m) => clean(m.t, 12));
    return all.sort(() => Math.random() - 0.5).slice(0, 6);
  }
  async function passer(o = {}) {
    await data();
    const C = chat(), U = ui(); if (!C || !U?.chat) return null;
    const s0 = S0(); s0.passers++; save();
    const nm = o.name || pick((DATA.passers || []).filter((x) => !PS.used.has(x))) || ('bili_' + Math.floor(1e7 + Math.random() * 9e7));
    PS.used.add(nm);
    try { U.chat.join?.(nm); } catch (e) { /* ignore */ }
    const opts = o.meme ? [{ t: o.meme, q: !!o.q }] : memeOpts();
    if (!opts.length) return null;
    // 常驻 tick 帮着挑一句（只能从白名单里原样挑）；没回来就随便一句
    let mm = pick(opts);
    if (!o.meme && WW.endc?.tick) {
      const j = await Promise.race([WW.endc.tick('event', { passer: nm, passer_opts: opts.map((x) => x.t) }), vsleep(3500).then(() => null)]).catch(() => null);
      const hit = j && j.passer_pick ? opts.find((x) => x.t === j.passer_pick) : null;
      if (hit) mm = hit;
    }
    await vsleep(o.fast ? 1500 : rand(4500, 8000));
    if (off()) return null;
    const text = mm.t;
    const id = C.show(nm, text, { now: true, avatar: 'default' });
    const q = !!mm.q || Q_RX.test(text);
    const A = (PS.active = { name: nm, text, span: spanOf(text, null), q, id, at: now(), done: false, warn: null, joined: false });
    bus()?.emit('xiyan:passer', { phase: 'meme', name: nm });
    // 没人接、没人笑（常驻也不提醒他）。她过一会儿平平地回他
    await vsleep(o.fast ? 6000 : rand(8500, 11000));
    if (A.joined || off()) { finish(A); return A; }
    if (A.warn) { await A.warn; }
    if (A.saved) { finish(A); return A; }
    if (A.joined || off()) { finish(A); return A; }
    const tpl = pick(q ? DATA.answer.q : DATA.answer.flat) || '{meme}';
    const ans = clean(tpl.replace('{meme}', A.span).replace('{user}', nm), 16) || A.span;
    await play([{ a: 'answer_literal', text: ans, sync: true }]);
    // 她打字的时候你提醒他，也算赶上了（「在她回完之前」）
    if (A.warn) await A.warn;
    if (A.saved || A.joined) { finish(A); return A; }
    A.done = true; PS.active = null;
    // 过一会儿他不说话了，名字变灰，在陪伴榜上闪一下牌位
    await vsleep(o.fast ? 6000 : rand(18000, 30000));
    if (off()) return A;
    await play([{ a: 'passer_taken', user: nm, sync: true }]);
    // 再过一会儿，他的号发来一张照片（照片只由被带走的号发）
    await vsleep(o.fast ? 8000 : rand(60000, 110000));
    if (!off()) photoFrom(nm);
    return A;
  }
  function finish(A) { A.done = true; if (PS.active === A) PS.active = null; }
  function passerTaken(nm) {
    const C = chat(), U = ui();
    C?.silent?.add(nm);
    // 同一帧：名字变灰、房间的底噪往下一沉
    try { audio()?.muffle?.(true); setTimeout(() => audio()?.muffle?.(false), 1600); } catch (e) { /* ignore */ }
    try { U?.viewers?.setState?.(nm, 'grey'); U?.members?.setState?.(nm, 'grey'); } catch (e) { /* ignore */ }
    // 聊天里他的名字也灰掉（以前说过的那几行一起）
    try { for (const e of doc.querySelectorAll('.msg .m-name')) if (e.dataset.user === nm) { e.style.color = 'var(--ink-4, #9aa1ab)'; e.closest('.msg')?.querySelector('.m-av, img')?.style?.setProperty('filter', 'grayscale(1)'); } } catch (e) { /* ignore */ }
    bus()?.emit('story:goneQuiet', { user: nm, passer: true });
    // 陪伴榜上闪一下牌位：board.js 有这个钩子就用；没有就自己来（借 yinqi.css 的牌位样式）：榜开着就现在闪，没开着就等他下次打开榜
    bus()?.emit('board:paiwei', { name: nm, why: 'passer' });
    try { if (WW.board?.paiwei) { WW.board.paiwei(nm); return; } } catch (e) { /* ignore */ }
    TAB.name = nm;
    if (!tabletNow()) TAB.wait = true;
  }
  // 牌位：榜里一行闪 4 帧（约 66 毫秒）成黑底白字「某某 之位」，同一帧一声嘶（yq_hiss，没有就卡一下）
  const TAB = { name: '', wait: false, done: false };
  function tabletNow() {
    if (!TAB.name || TAB.done || off()) return false;
    const panel = doc.getElementById('lb-panel');
    if (!panel || panel.hidden) return false;
    const rows = [...panel.querySelectorAll('.lb-list:not(.lb-ends) .lb-row')].slice(1).filter((r) => !r.classList.contains('is-me') && r.getBoundingClientRect().height > 0);
    const row = pick(rows.slice(0, 8)); const U = ui()?._;
    if (!row || !U?.el) return false;
    TAB.done = true; TAB.wait = false;
    requestAnimationFrame(() => {
      const kids = [...row.childNodes];
      row.classList.add('yq-tablet');
      row.replaceChildren(U.el('span', { class: 'lb-rk' }), U.el('img', { class: 'lb-av', src: U.avatarUrl ? U.avatarUrl('default', TAB.name) : '', alt: '' }),
        U.el('span', { class: 'lb-nm' }, U.el('span', { class: 'lb-n', text: TAB.name }), U.el('small', { class: 'yq-tb-w', text: '之位' })), U.el('span', { class: 'lb-v', text: '' }));
      try { const A = audio(); if (A?.sfx && A.sfx('yq_hiss', { gain: -1 }) == null) A.glitch?.('hiccup', 70); } catch (e) { /* ignore */ }
      let n = X._hold ? 1e9 : 4;
      const step = () => { if (--n > 0) { requestAnimationFrame(step); return; } row.classList.remove('yq-tablet'); row.replaceChildren(...kids); };
      requestAnimationFrame(step);
    });
    return true;
  }
  async function photoFrom(nm) {
    const list = (DATA?.photo || []).filter((p) => p && p.src);
    const d = D(); d.usedImg = d.usedImg || new Set();
    const img = list.find((p) => !d.usedImg.has(p.src));
    if (!img) return;
    const ok2 = await new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = img.src; });
    if (!ok2 || off()) return;
    d.usedImg.add(img.src);
    const C = chat();
    const post = () => { C?.show?.(nm, '', { kind: 'photo', src: img.src, caption: '', avatar: 'emptydoor', now: true }); };
    // 图和那一下卡顿声同一帧
    if (WW.fx?.showWithSound) await WW.fx.showWithSound(img.src, post, () => audio()?.glitch?.('hiccup', 80), { pan: false });
    else { audio()?.glitch?.('hiccup', 80); post(); }
    bus()?.emit('xiyan:passer', { phase: 'photo', name: nm });
  }

  // ---------------------------------------------------------------- 玩家对路人：提醒 / 跟着刷（director.onSaid 最先问这里）
  X.onSaid = function (p = {}) {
    const A = PS.active; if (!A || A.done || off()) return false;
    const text = String(p.text || '').trim(), rec = p.rec || {};
    if (!text || now() - A.at > 40000) return false;
    const toHim = rec.to === A.name || text.includes('@' + A.name) || text.includes(A.name);
    const bare = text.replace(/@\S+\s*/g, '').replace(/[\s\p{P}]+/gu, '');
    // 提醒他：后端（常驻 tick）判真不真心；没回来就当真心（只是没有信任）
    if (toHim && DATA?.warnRx?.test(text) && !A.warn) {
      rec.scr = rec.scr || 'hushed';                              // 她不拿这句闲聊
      A.warn = (async () => {
        const C = chat();
        const ask = () => (WW.endc?.tick ? Promise.race([WW.endc.tick('ask', { passer: A.name }), vsleep(3500).then(() => null)]).catch(() => null) : Promise.resolve(null));
        let j = await ask();
        if (!(j && j.ok) && WW.endc?.tick) { await vsleep(4200); j = await ask(); }    // 刚问过（后端两次之间至少 6 秒）：等一下再问一次
        A.saved = j && j.ok ? !!j.passer_saved : true;
        bus()?.emit('xiyan:passer', { phase: A.saved ? 'saved' : 'warnFail', name: A.name, judged: !!(j && j.ok) });
        if (A.saved && A.id != null) {
          await vsleep(rand(700, 1300));
          try { ui()?.chat?.replace?.(A.id, { kind: 'recall', text: `${A.name} 撤回了一条消息`, time: new Date() }); } catch (e) { /* ignore */ }
          // 她的笔停了一下：要找的那个人不见了
          try { stage()?.typing?.(false); audio()?.pen?.(false); setTimeout(() => stage()?.typing?.(true), 2600); } catch (e) { /* ignore */ }
          void C;
        }
      })();
      return true;
    }
    // 跟着刷：笔转向你，你从第 2 次开始
    const same = WW.memes?.norm ? WW.memes.norm(text).includes(WW.memes.norm(A.span)) : text.includes(A.span);
    if (same || DATA?.joinRx?.test(bare)) {
      A.joined = true; finish(A);
      rec.scr = rec.scr || 'hushed';
      bus()?.emit('xiyan:passer', { phase: 'joined', name: A.name });
      X.round(p.id, same ? text : A.text, { span: A.span, q: A.q, via: 'join' }, { atLeast: 2 });
      return true;
    }
    return false;
  };

  // ---------------------------------------------------------------- 接线
  function boot() {
    const B = bus(); if (!B) { setTimeout(boot, 200); return; }
    data();
    B.on('board:open', () => { if (TAB.wait && !TAB.done) vsleep(rand(2600, 6000)).then(() => tabletNow()); });
    B.on('story:stage', (e) => {
      const n = +(e && (e.n || e.stage)) || stageN();
      if (n === 2) schedule(70000, 160000);
      else if (n === 3 || n === 4) schedule(60000, 140000);
    });
    // 刷新回来已经在第二段以后：照样排一个
    setTimeout(() => { if (stageN() >= 2 && !off()) schedule(90000, 180000); }, 8000);
  }
  boot();

  if (DEV) X.dev = {
    state: () => ({ s0: Object.assign({}, S0()), active: PS.active ? Object.assign({}, PS.active, { warn: !!PS.active.warn }) : null, running: !!running }),
    passer: (o = {}) => passer(Object.assign({ fast: true }, o)),
    round: (t, info) => X.round(null, t, info || null),
    reset: () => { const s = st(); delete s.xiyan; save(); PS.active = null; },
    tablet: (nm) => { TAB.name = nm || TAB.name || '路过的打工人'; TAB.done = false; return tabletNow(); },
  };
})(window);
