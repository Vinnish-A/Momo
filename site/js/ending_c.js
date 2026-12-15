// 常驻观众 agent + 结局 C（隐藏：两个人一起送走）。设计：docs/ending-c.md。站内任何地方都不提有 C。
// - 场景卡：屏幕上现在什么样、他刚做了什么、最近 20 条弹幕（只有文字，不发图）→ /api/regs/tick，后端一次替四个常驻决定说不说。
// - 谁能帮、什么时候、哪句话、信不信他：都在后端。页面只拿到常驻说出口的话，和「有人答应了」。
// - 有人答应了、你打的像那句话：问后端这一下算不算（/api/regs/attempt），算就演 C。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const E = (WW.endc = WW.endc || {});
  const bus = () => WW.bus, D = () => WW.director, chat = () => WW.chat, ui = () => WW.ui, stage = () => WW.stage, audio = () => WW.audio;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const REGS = ['夜航', '芝士焗饭', '小满', '27'];
  const DAYS = { 夜航: 1031, 芝士焗饭: 1031, 小满: 1027, 27: 1029 };
  const DEV = /[?&]dev\b/.test(location.search);
  // 只数「页面看得见的时间」的等待（切出去就停：剧情停在原地）
  function vsleep(ms) {
    return new Promise((res) => {
      let left = ms, t0 = performance.now(), tm = null;
      const arm = () => { t0 = performance.now(); tm = setTimeout(done, Math.max(0, left)); };
      const vis = () => { if (doc.hidden) { if (tm) { clearTimeout(tm); tm = null; left -= performance.now() - t0; } } else if (!tm) arm(); };
      function done() { doc.removeEventListener('visibilitychange', vis); res(); }
      doc.addEventListener('visibilitychange', vis);
      if (!doc.hidden) arm();
    });
  }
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

  // ---------------------------------------------------------------- 他做过的事（累计次数，后端取差值）
  const acts = [];                     // [key, at]
  const act = (k) => { acts.push([k, now()]); if (acts.length > 30) acts.shift(); dirty = true; };
  const cnt = (k) => { const c = S0().cnt; c[k] = (c[k] || 0) + 1; save(); act(k); };
  let lastDarkAt = 0, lastDelAt = 0, lastLights = '', awaySecs = 0, dirty = false, lastTickAt = 0, tickBusy = false, evTimer = null;
  let awayFrom = 0, awayTo = 0, wasAway = false, draftAt = 0, sentDraftAt = 0, pendingAsk = 0;
  // 结局 C 那一段：弹幕里只剩这边自己发的（别人在路上的回复、路人、人群都不进来）。'hard' 演的时候；'soft' 演完以后只放系统提示
  let gate = '', passing = 0;
  const own = (fn) => { passing++; try { return fn(); } finally { passing--; } };
  const W = { away: () => !!(D()?.herAway || stage()?.herHidden) };
  // 那一下（灯黑 / 她删消息 / 她不在）前后：有人答应了你的时候，人群和路人的刷屏先不进来，好让你打字
  const inMoment = () => { const t = now(); return W.away() || t - lastDarkAt < 12000 || t - lastDelAt < 12000; };
  function wire() {
    const B = bus(); if (!B || wire.on) return; wire.on = true;
    B.on('story:memeGuess', () => cnt('meme'));
    B.on('story:chuan', () => cnt('chuan'));
    B.on('story:insult', () => cnt('insult'));
    B.on('meta:shot', () => cnt('shot'));
    B.on('story:nameAnswered', () => cnt('nameAns'));
    B.on('story:rung', () => cnt('rung'));
    B.on('story:bujing', () => cnt('bujing'));                 // 戏言成谶（xiyan.js）：梗的第三次起 = 不敬
    B.on('meta:returned', (p) => { awaySecs = Math.round(+p?.secs || 0); act('away'); });
    B.on('player:sound', (p) => act(p && p.on === false ? 'mute' : 'unmute'));
    B.on('games:end', () => act('game'));
    B.on('gift:send', () => act('cocoa'));
    B.on('story:sendoff', (p) => { if (p?.phase === 'ask') act('sendoff'); });
    B.on('story:stage', () => { dirty = true; });
    B.on('player:said', (p) => onPlayer(p));
    // 答应了帮你、却没送成：高潮一开始，他也不在了（和别人一样变灰，不另说一句）
    B.on('story:climax', (p) => {
      const e = S0(), C = chat();
      if (p?.phase !== 'start' || p.from === 'two' || !e.armed || !e.helper || C?.silent?.has(e.helper)) return;
      C.silent.add(e.helper); ui()?.viewers?.setState?.(e.helper, 'grey'); B.emit('story:goneQuiet', { user: e.helper });
    });
    setInterval(() => {
      const m = stage()?.lightsMode || ''; if (m && m !== lastLights && /out|off|dark/.test(m)) lastDarkAt = now(); lastLights = m;
      const a = W.away(); if (a && !wasAway) awayFrom = now(); if (!a && wasAway) awayTo = now(); wasAway = a;
      // 剧本在演时他求过谁：剧本一完就接（后端也记着）
      if (pendingAsk && now() - pendingAsk > 150000) pendingAsk = 0;
      if (pendingAsk && !tickBusy && canTick() && !scripted() && now() - lastTickAt > 3000) { pendingAsk = 0; tick('ask'); }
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
    const inp = U?.chat?.inputEl;
    if (inp && !inp.__endc) { inp.__endc = true; inp.addEventListener('input', () => { if (inp.value && !draftAt) draftAt = now(); if (!inp.value) draftAt = 0; }); }
    if (U?.chat?.replace && !U.chat.replace.__endc) { const orp = U.chat.replace; U.chat.replace = function (id, m) { if (m && m.kind === 'deleted') lastDelAt = now(); return orp.apply(this, arguments); }; U.chat.replace.__endc = true; }
    return true;
  }

  // ---------------------------------------------------------------- 场景卡
  function scripted() {
    const d = D(), C = chat();
    try { return !!(C?.scriptOn?.() || d?.peakQuiet?.() || d?.peakOn || d?.herAway || d?.herStaring || d?.sendoffPhase === 'ask'); } catch (e) { return true; }
  }
  function card(quiet) {
    const d = D(), S = stage(), C = chat(), s = st();
    const A = (() => { try { return WW.atmos?.state?.() || {}; } catch (e) { return {}; } })();
    const an = [];
    try {
      if (A.figOn) an.push(/window/.test(A.figOn) ? 'fig_window' : 'fig_corner');
      if ((S?.creep || 0) > 0) an.push('creep');
      if (/out|off/.test(S?.lightsMode || '')) an.push('lights_out');
      if (S?.buffering) an.push('buffering');
      if (S?.breakoutMode && S.breakoutMode !== 'none') an.push('breakout');
      if (S?.penResting) an.push('pen_stop');
      if (S?.awareState?.eyes?.on) an.push('eyes');
      if (S?.blankStaring) an.push('stare');
      if (now() - lastDarkAt < 8000) an.push('lightning');
      if (d?.irOn) an.push('cam_ir');
    } catch (e) { /* ignore */ }
    const t = now();
    const lines = (C?.recent || []).slice(-20).map((r) => ({ user: r.user || '', text: String(r.text || ''), self: !!r.self, her: !!r.her, ago: Math.max(0, Math.round((t - (r.at || t)) / 1000)), new: (r.at || 0) > lastTickAt }));
    const tier = d?.kickTier?.() || 0;
    const ac = [...new Set(acts.filter(([, at]) => t - at < 180000).map(([k]) => k))];
    if (s.said?.zaima) ac.push('zaima');
    if (tier === 1) ac.push('kicked1'); else if (tier >= 2) ac.push('kicked2');
    return {
      stage: Math.min(4, +s.stage || 1), beat: d?.beatOn || '', pose: d?.herAway || S?.herHidden ? 'away' : S?.turnedAway ? 'turned' : 'desk',
      gaze: d?.herStaring || S?.blankStaring ? 'camera' : 'desk', anoms: an, viewers: d?.viewN || d?.headCount || 5, crowd: !!d?.crowdOn,
      game: WW.games?.running || '', acts: ac.slice(0, 12), away_s: awaySecs, lines, quiet: !!quiet,
    };
  }
  E.card = card;

  // ---------------------------------------------------------------- tick
  function canTick() {
    const s = st(), d = D();
    if (!d || !s.name || s.ended || s.s5 || E.running || WW.climax?.running || doc.hidden) return false;
    if ((+s.stage || 1) === 1 && !s.said?.zaima) return false;            // 进门那段只认「在吗」
    if ((d.kickTier?.() || 0) >= 3) return false;                       // 常驻进来就走了
    return true;
  }
  // extra：戏言成谶（xiyan.js）给场景卡加的路人字段 {passer, passer_opts}；返回后端的结果（passer_saved / passer_pick）
  async function tick(why = 'tick', extra) {
    if (tickBusy || !canTick()) return null;
    const C = chat(), d = D();
    const quiet = scripted();
    const fresh = (C?.recent || []).some((r) => r.self && (r.at || 0) > lastTickAt);
    if (quiet && !fresh && !extra) return null;                           // 剧本在演、他也没说话：不问
    if (why === 'tick' && !dirty && !fresh && !(C?.recent || []).some((r) => (r.at || 0) > lastTickAt)) return null;
    tickBusy = true;
    const body = { name: st().name || '', tier: d?.kickTier?.() || 0, alive: REGS.filter((n) => !C?.silent?.has(n)), why, cnt: S0().cnt, card: Object.assign(card(quiet), extra || {}) };
    lastTickAt = now(); dirty = false;
    if (quiet && why === 'ask') pendingAsk = now();
    const j = await post('tick', body);
    tickBusy = false;
    if (!j || !j.ok) return j || null;
    const E0 = S0();
    if (j.armed && !E0.armed) { E0.armed = true; E0.helper = j.helper || ''; save(); bus()?.emit('regs:armed', { helper: E0.helper }); }
    if (j.words) { E0.words = j.words; save(); }
    let t = rand(600, 2200);
    for (const l of j.lines || []) { const tt = t; setTimeout(() => postLine(l), tt); t += rand(1800, 4200); }
    return j;
  }
  E.tick = tick;
  function postLine(l) {
    const C = chat(), U = ui(); if (!C || !l || !l.name || !l.text) return;
    if (C.silent?.has(l.name) || E.running || WW.climax?.running || st().ended) return;
    if (scripted() && !['words', 'words2', 'agree'].includes(l.piece)) return;     // 剧本开始了：这句不说了
    let id = C.viewerSays(l.name, l.text, { now: true });
    if (id == null && l.piece) id = C.show(l.name, l.text, { now: true }); // 线索那句：别被去重吞了
    if (id == null) return;
    if (l.piece === 'words' && !S0().words) { S0().words = l.text; save(); }   // 后端给的原话为准（他那句前面可能带「打这句」）
    bus()?.emit('regs:said', { name: l.name, piece: l.piece || '', del: !!l.del, to: l.to || '' });
    if (l.del && !(l.name === '27' && l.text === '。')) {
      // 27 的话是她删的；别人是自己撤回（说漏了嘴）
      // 那句话本身（十来个字）：留 2.5–3 秒，看得完；别的说漏嘴一秒就撤
      const ms = /^words/.test(l.piece || '') ? rand(2500, 3000) : l.name === '27' ? rand(1000, 1500) : rand(900, 1400);
      setTimeout(() => U?.chat?.replace?.(id, l.name === '27' ? { kind: 'deleted', text: '该消息已被主播删除' } : { kind: 'recall', text: `${l.name} 撤回了一条消息`, time: new Date() }), ms);
    }
  }
  function loop() {
    const d = D(), tier = d?.kickTier?.() || 0;
    const gap = tier >= 2 ? rand(60000, 80000) : rand(28000, 40000);
    vsleep(gap).then(async () => { try { await tick('tick'); } catch (e) { /* ignore */ } loop(); });
  }
  // 他点名、@常驻，或者在求帮忙：3.5 秒后问一次（离上次至少 8 秒）
  const NAMED = /夜航|芝士|焗饭|小满|27|大家|你们/;
  const ASK = /帮|一起|送|救|陪我|怎么办|求|拜托/;
  const WHAT = /说什么|怎么说|念什么|打什么|说啥|念啥|打啥|哪句|什么话|那句/;
  function onPlayer(p) {
    const text = String(p?.text || ''), to = p?.rec?.to || '';
    dirty = true;
    sentDraftAt = draftAt; draftAt = 0;
    if (S0().armed && WHAT.test(text)) { clearTimeout(evTimer); evTimer = setTimeout(() => tick('ask'), Math.max(3500, 8000 - (now() - lastTickAt))); return; }
    if (!(NAMED.test(text) || REGS.includes(to) || ASK.test(text))) return;
    // @小满 / @芝士焗饭 的普通一句：她那一拍里已经让被@的人回了（llm.at_target），这里不再抢着回
    if ((to === '小满' || to === '芝士焗饭') && !ASK.test(text)) return;
    clearTimeout(evTimer);
    const wait = Math.max(3500, 8000 - (now() - lastTickAt));
    evTimer = setTimeout(() => tick('ask'), wait);
  }

  // ---------------------------------------------------------------- 送走（导演 onSaid 里先问这里）
  function norm(s) { return String(s || '').replace(/[\s，,。.!！?？…、~～\-—"“”'‘’@]+/g, ''); }
  function similar(a, b) {
    a = norm(a); b = norm(b); if (!a || !b) return false; if (a.includes(b)) return true;
    const bg = (x) => { const o = new Set(); for (let i = 0; i < x.length - 1; i++) o.add(x.slice(i, i + 2)); return o; };
    const A = bg(a), B = bg(b); let n = 0; for (const x of B) if (A.has(x)) n++;
    return B.size > 0 && n / B.size >= 0.85;
  }
  E.keeps = (u) => { const e = S0(); return !!(e.armed && e.helper === u && !e.withdrawn && !st().ended); };
  E.stay = (u) => {
    // 答应了帮你的人不下线（他说过「我跟着你」）。芝士焗饭走完楼道回到宿舍：只说一句到了
    bus()?.emit('regs:stay', { name: u });
    if (u === '芝士焗饭') setTimeout(() => { const C = chat(); if (C && !C.silent?.has(u)) C.viewerSays(u, '到了', { now: true }); }, rand(1800, 2600));
  };
  E.onSaid = (text, rec) => {
    const e = S0(), s = st(), d = D();
    if (!e.armed || e.withdrawn || !e.words || E.running || s.ended || s.s5 || WW.climax?.running) return false;
    if (!(s.stage === 3 || s.stage === 4) || d?.sendoffPhase === 'ask') return false;
    if (!similar(text, e.words)) return false;
    attempt(text, rec);
    return true;
  };
  async function attempt(text, rec) {
    const d = D(), C = chat(), e = S0(), t = now();
    const typed = draftAt || sentDraftAt || 0; draftAt = 0; sentDraftAt = 0;
    const off = (at) => (at && typed ? typed - at : null);
    const awayTyped = !!(typed && awayFrom && typed >= awayFrom && (!awayTo || awayTo < awayFrom || typed <= awayTo) && (!awayTo || t - awayTo < 10000));
    const facts = { text, stage: st().stage, alive: REGS.filter((n) => !C.silent?.has(n)), away: W.away(), away_typed: awayTyped,
      dark_ms: lastDarkAt ? t - lastDarkAt : null, del_ms: lastDelAt ? t - lastDelAt : null, dark_typed_ms: off(lastDarkAt), del_typed_ms: off(lastDelAt) };
    const j = await post('attempt', facts, 6000);
    const v = j?.verdict || 'no';
    bus()?.emit('endc:attempt', { verdict: v });
    if (v === 'c') return runC(j.helper || e.helper, j.words || e.words, text);
    if (v === 'early' || v === 'withdraw') {
      // 时机不对：他不跟着打。她停笔，看镜头
      const h = j.helper || e.helper;
      const id = C.viewerSays(h, v === 'early' ? '不是现在' : '我不敢了', { now: true }) ?? C.show(h, v === 'early' ? '不是现在' : '我不敢了', { now: true });
      setTimeout(() => ui()?.chat?.replace?.(id, h === '27' ? { kind: 'deleted', text: '该消息已被主播删除' } : { kind: 'recall', text: `${h} 撤回了一条消息`, time: new Date() }), rand(900, 1300));
      const S = stage(), A = audio();
      A?.pen?.(false); S?.typing?.(false);
      try { S?.freezeBody?.(8200, { target: 'camera' }); S?.gaze?.('camera', { hold: 8200, blink: false }); } catch (err) { /* ignore */ }
      await vsleep(8400);
      S?.typing?.(true); A?.pen?.(true);
      if (v === 'withdraw') {
        e.withdrawn = true; e.armed = false; save();
        await vsleep(rand(2500, 3500));
        C.silent?.add(h); C.system?.(`${h} 离开了直播间`);
        ui()?.viewers?.setState?.(h, 'grey');
        bus()?.emit('story:goneQuiet', { user: h });
      }
      return;
    }
    // 不算：当没发生，她照常接你这句
    try { C.respond?.(rec, 'chat'); } catch (err) { /* ignore */ }
  }

  // ---------------------------------------------------------------- 结局 C 的过程（docs/ending-c.md §5）
  function fakeCursor() {
    const fine = (() => { try { return matchMedia('(pointer:fine)').matches; } catch (e) { return true; } })();
    if (!fine) return null;
    const css = doc.createElement('style'); css.textContent = '*{cursor:none!important}';
    const c = doc.createElement('div');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;width:18px;height:26px;will-change:transform';
    c.innerHTML = '<svg width="18" height="26" viewBox="0 0 18 26"><path d="M1 1 L1 20 L6 15.5 L9.5 24 L12.5 22.7 L9 14.5 L15.5 14.5 Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    let x = E.mx ?? innerWidth * 0.62, y = E.my ?? innerHeight * 0.55, off = false;
    const place = () => { c.style.transform = `translate(${x}px,${y}px)`; };
    const mv = (ev) => { if (off) return; x += (ev.movementX || 0) * 0.18; y += (ev.movementY || 0) * 0.18; place(); };
    doc.head.append(css); doc.body.append(c); place();
    addEventListener('mousemove', mv, true);
    return {
      // 被另一只手往直播画面里拖：慢，一顿一顿；你拽它只动一点点
      async drag(tx, ty, ms) {
        const t0 = performance.now();
        while (performance.now() - t0 < ms && !off) {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const pull = 0.018 + 0.03 * k;
          x += (tx - x) * pull + (Math.random() - 0.5) * 0.6; y += (ty - y) * pull + (Math.random() - 0.5) * 0.6;
          place();
          await new Promise((r) => setTimeout(r, Math.random() < 0.08 ? 180 : 33));
        }
      },
      hide() { c.style.opacity = '0'; },
      gone() { off = true; removeEventListener('mousemove', mv, true); c.remove(); css.remove(); },
    };
  }
  addEventListener('mousemove', (e) => { E.mx = e.clientX; E.my = e.clientY; }, { passive: true });
  // 黑屏里你肩膀后面那张侧脸（同高潮里的镜子），这次它往后退、淡掉
  function mirrorFace() {
    const d = doc.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483050;pointer-events:none;opacity:0;transition:opacity 3.2s ease-in;background:radial-gradient(ellipse 22% 34% at 46% 62%, rgba(26,27,30,.9), rgba(0,0,0,0) 70%)';
    const im = new Image();
    im.src = WW.safeMode ? './img/scare/peek_side_void.png' : './img/scare/peek_side.png';
    im.style.cssText = 'position:absolute;left:55%;top:20%;height:52%;filter:grayscale(1) blur(1.6px) brightness(.42) contrast(.85);opacity:.6;transform:scaleX(-1);transition:transform 5s ease-out, opacity 5s ease-out, filter 5s';
    d.append(im); doc.body.append(d);
    return {
      show() { d.style.opacity = '1'; },
      back() { im.style.transform = 'scaleX(-1) scale(.72) translate(-10%,6%)'; im.style.opacity = '0'; im.style.filter = 'grayscale(1) blur(4px) brightness(.3)'; },
      gone() { d.remove(); },
    };
  }
  const setViewers = (n) => { const U = ui(); if (U.viewers?.setCount) U.viewers.setCount(n, { ms: 0 }); else { U.viewers?.setHeadCount?.(n); U.live?.setCount?.(n); } if (D()) D().viewN = n; };

  async function runC(helper, words, said) {
    if (E.running) return; E.running = true;
    const d = D(), s = d.st, C = chat(), U = ui(), S = stage(), A = audio(), L = U.live, X = WW.climax, dm = L?.danmaku;
    // 从这一刻起导演的拍子、高潮都停（director 认 st.s5 和 climax.running）
    if (X) X.running = true;
    s.s5 = true; s.endingC = { helper, at: now() }; d.hold = true; save();
    gate = 'hard'; clearTimeout(evTimer); pendingAsk = 0;
    // 番茄钟、休息倒计时都停（椅子空了还在走就不对了）
    try { d.pomo = null; L?.setPomodoro?.(null); } catch (e) { /* ignore */ }
    // 播放器滚到眼前：她要看着你
    try {
      const slot = doc.getElementById('player-slot') || doc.getElementById('player');
      const r = slot?.getBoundingClientRect?.();
      if (r && (r.top < 0 || r.bottom > innerHeight)) slot.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) { /* ignore */ }
    bus()?.emit('endc:phase', { phase: 'start', helper });
    bus()?.emit('story:climax', { phase: 'start', from: 'two' });   // 播放器滚回屏幕、背景里的人收掉、兑换队列关掉（和高潮一样）
    C.chatterOn = false; C.stopChatter?.(); U.chat?.setOptions?.(null);
    // ① 他跟着你打了同一句
    await vsleep(rand(650, 950));
    const hid = own(() => C.show(helper, words, { now: true, raw2: true }));
    if (helper === '27') setTimeout(() => U.chat?.replace?.(hid, { kind: 'deleted', text: '该消息已被主播删除' }), 1100);
    await vsleep(300);
    // 同一帧：弹幕冻住、音乐断、笔停。全场硬静
    C.bumpEpoch?.(); dm?.freeze?.(); U.chat?.typing?.(false);
    A?.music?.stop?.(); A?.pen?.(false); A?.setRain?.(false); A?.cut?.('silence');
    S?.typing?.(false);
    U.chat?.setInput?.({ enabled: false, placeholder: '' });
    try { S?.peekAuto?.(false); } catch (e) { /* ignore */ }
    // ② 定住：她慢慢抬头看镜头，不眨眼，一直定到灯灭（鼠标被拖的时候也不动；她在倒水就是空椅子）
    const away = !!(d.herAway || S?.herHidden);
    if (!away) {
      // 先停下手上的动作（伸懒腰、喝可可…）坐好，再定住：不然会定在半个动作里
      try { S?.idle?.(false); S?.eyeFollow?.(false); } catch (e) { /* ignore */ }   // 眼睛也不跟鼠标：只看镜头
      try { await Promise.race([S?.play?.('settle_in', { now: true, force: true }), vsleep(1600)]); } catch (e) { /* ignore */ }
      // 头先慢慢抬起来（定住以后头就不动了，只有眼睛），抬到了再定
      try { S?.headTo?.('camera', { ms: 2600, hold: -1, blink: false }); S?.gaze?.('camera', { hold: 30000, blink: false }); } catch (e) { /* ignore */ }
      await vsleep(2800);
      try { S?.freezeBody?.(24000, { target: 'camera', glance: false }); } catch (e) { /* ignore */ }
      await vsleep(6400);
    } else await vsleep(9200);
    // ③ 鼠标被另一只手往画面里拖（两只手按着同一支笔）。房间的底噪回来，雨没有回来
    A?.cut?.('restore'); A?.setRain?.(false); A?.music?.stop?.();
    const cur = fakeCursor();
    const box = doc.getElementById('player')?.getBoundingClientRect?.();
    if (cur && box) {
      A?.pen?.(true);
      await cur.drag(box.left + box.width * 0.5, box.top + box.height * 0.56, 8600);
      A?.pen?.(false);
      await vsleep(1800);
    } else await vsleep(5000);
    // ④ 灯灭，全黑。镜子里你肩膀后面那张脸；脚步先在你身后停住，然后一步一步往外走，门轻轻带上
    cur?.hide();
    S?.lights?.('out', 0); U.blackout?.(true); A?.cut?.('silence');
    S?.unfreezeBody?.();
    await vsleep(1800);
    const mf = mirrorFace();
    mf.show();
    A?.steps?.({ from: 'approach', n: 3, breath: true, onStep: () => { try { WW.meta?.buzz?.(30); } catch (e) { /* ignore */ } } });
    await vsleep(8200);                                   // 停 8 秒：你看得见它
    A?.steps?.({ from: { pan: 0.12, dist: 0.18 }, to: { pan: -0.75, dist: 1.25 }, n: 6, interval: 0.72 });
    mf.back();
    await vsleep(5200);
    A?.sfx?.('door_handle', { gain: -12 });
    await vsleep(2600);
    mf.gone(); cur?.gone();
    // ⑤ 灯回来：椅子空了，台灯亮着，雨停了。12 秒只有房间的底噪
    S?.hideHer?.(true, { ms: 0 }); S?.headTo?.(null);
    S?.lights?.('normal', 0);
    U.blackout?.(false); A?.cut?.('restore'); A?.setRain?.(false); A?.music?.stop?.();
    dm?.clear?.(0);
    await vsleep(12000);
    // ⑥ 在吗走了（第一次），帮你的那个人也走了
    own(() => C.system?.('在吗 离开了直播间'));
    bus()?.emit('story:goneQuiet', { user: '在吗' });
    setViewers(2);
    await vsleep(rand(5200, 6400));
    C.silent?.add(helper);
    own(() => C.system?.(`${helper} 离开了直播间`));
    U.viewers?.setState?.(helper, 'grey');
    bus()?.emit('story:goneQuiet', { user: helper });
    setViewers(1);
    await vsleep(rand(4200, 5200));
    own(() => C.system?.(d.data?.beats?.ending_b?.off || '主播已下播'));
    L?.setOnAir?.(false);
    await vsleep(3200);
    bus()?.emit('endc:phase', { phase: 'end', helper });
    post('ended', { ending: 'C' });
    gate = 'soft';
    E.running = false;
    s.ending = 'C';
    if (X?.end) X.end(d, { ending: 'C' });
  }
  E.runC = runC;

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
    const day = (WW.lightNow?.() || 'night') === 'day';
    (WW.climax?.firstImage || ((u) => Promise.resolve(u[u.length - 1])))([`./img/scene/realcam_empty${day ? '_day' : ''}.jpg`, './img/scene/realcam_empty.jpg', day ? './img/room/room_endcard_day.jpg' : './img/room/room_endcard.jpg'])
      .then((u) => L?.setCoverImage?.('offline', u));
    L?.offline?.({ title: '主播不在', sub: '主播已下播' });
    L?.cover?.('offline');
    L?.setCount?.(1);
    U.viewers?.set?.([{ name: s.name, avatar: s.avatar, state: 'online' }].concat(h ? [{ name: h, state: 'grey' }] : []));
    U.viewers?.setHeadCount?.(1);
    for (const m of (s.msgs || []).slice(-24)) own(() => U.chat?.push?.({ user: s.name, text: m.text, self: true, kind: 'self', time: new Date(m.at), avatar: s.avatar }, { quiet: true }));
    U.chat?.notice?.('直播已结束');
    A?.far?.(true); A?.music?.stop?.();
    try { WW.climax?.keepRestart?.('offline'); } catch (e) { /* ignore */ }
  };

  // ---------------------------------------------------------------- 启动
  function boot() {
    if (!WW.bus || !WW.director) { setTimeout(boot, 500); return; }
    wire();
    let n = 0; const go = () => { if (!wireUi() && ++n < 60) setTimeout(go, 1000); };
    setTimeout(go, 800);
    loop();
  }
  if (DEV) E.dev = { state: () => Object.assign({}, S0(), { runId: runId(), lastDarkAt, lastDelAt }), tick: (w) => { dirty = true; lastTickAt = Math.min(lastTickAt, now() - 9000); return tick(w || 'tick'); }, card: () => card(scripted()), runC: (h, w) => runC(h || '夜航', w || '雨停了 回去吧') };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})(window);
