// 弹幕引擎：玩家发言的校验、她怎么回（像人一样打字）、常驻观众的闲聊、往上翻的历史。
// 剧情上的变化（谁不说话了、她开始像你）由 director 通过 WW.chat.* 控制。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const bus = () => WW.bus, ui = () => WW.ui, store = () => WW.store;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // 排着的剧情台词（later）只数「页面看得见的时间」：切出去就停在原地，回来接着数（用户 2026-12-09）。
  // 闲聊循环照常用 setTimeout（不算剧情）
  const _st = root.setTimeout.bind(root), _ct = root.clearTimeout.bind(root);
  const VT = new Map(); let vtN = 0;
  function vArm(id, o) { o.t0 = performance.now(); o.tm = _st(() => { VT.delete(id); o.fn(); }, Math.max(0, o.left)); }
  function vSet(fn, ms = 0) { const id = { vt: ++vtN }; const o = { fn, left: +ms || 0, t0: 0, tm: null }; VT.set(id, o); if (!document.hidden) vArm(id, o); return id; }
  function vClear(id) { const o = VT.get(id); if (o) { if (o.tm) _ct(o.tm); VT.delete(id); } else if (id != null && typeof id !== 'object') _ct(id); }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { for (const o of VT.values()) if (o.tm) { _ct(o.tm); o.tm = null; o.left -= performance.now() - o.t0; } }
    else { for (const [id, o] of VT) if (!o.tm) vArm(id, o); }
  });
  const vsleep = (ms) => new Promise((r) => vSet(r, ms));
  // 吓人的点进行中（以及之后 3 秒）
  const peakQuiet = () => !!WW.director?.peakQuiet?.();

  const C = {
    data: { her: {}, chatter: {}, members: [], scrollback: { today: [], past: [] } },
    regulars: ['夜航', '芝士焗饭', '小满', '27'],
    colors: { 夜航: '#3f8f8a', 芝士焗饭: '#d9822b', 小满: '#5f9a4c', 27: '#8a8a8a' },
    levels: { 夜航: 7, 芝士焗饭: 5, 小满: 3, 27: 12 },
    silent: new Set(),        // 第四段起不再说话的人
    herMemes: [],             // 直播间里自己人（她、常驻、人群）最近玩的梗 {t, at}：他跟着说就算他玩梗
    recent: [],               // 屏幕上最近的弹幕 {id, user, text, self, at, her}
    herLog: [],               // 她最近几条的时间，用来克制
    lastSend: 0, lastSendText: '', spam: [], slowUntil: 0,
    busy: false, queue: [],   // 一次只回一拍，期间来的弹幕合并到下一拍
    epoch: 0,                 // 导演换段时 +1，旧的回复丢掉
    muted: false,             // 高潮以后她不再回
    chatterOn: true,
    typoAt: 0,
  };

  const isHerName = (u) => u === '寞寞';

  // ---------- 显示 ----------
  function msgOf(user, text, extra = {}) {
    const her = isHerName(user);
    return Object.assign({
      user, text, time: new Date(),
      kind: her ? 'her' : 'viewer',
      color: C.colors[user] || extra.color,
      badge: C.levels[user] ? '寞莉 Lv.' + C.levels[user] : undefined,
      avatar: avatarKey(user),
    }, extra);
  }
  function avatarKey(user) {
    if (isHerName(user)) return 'her';
    const m = C.data.members.find((x) => x.name === user);
    return m ? m.avatar : 'default';
  }
  // 中文口语文法（2026-12-13 修正）：保留自然中文逗号与问号，修复汉字之间伪空格断句（保留开头的 @昵称 与回放 raw2 阿柚线索），句末去句号（单发「。」除外）
  function chatty(t, extra = {}) {
    let s = String(t || '').trim();
    if (!s || s === '。' || extra?.kind === 'sys') return s;
    let atPrefix = '';
    const m = s.match(/^(@\S+\s+)(.*)$/);
    if (m) { atPrefix = m[1]; s = m[2]; }
    if (extra.tightNumbers) s = s.replace(/(\d)\s+(?=[一-鿿])/g, '$1').replace(/([一-鿿])\s+(?=\d)/g, '$1');
    s = s.replace(/([\u4e00-\u9fff]{2}) +(?=[\u4e00-\u9fff]{2})/g, '$1，')
         .replace(/([\u4e00-\u9fff]) +(?=[\u4e00-\u9fff]{3})/g, '$1，')
         .replace(/。+$/g, '')
         .replace(/ {2,}/g, ' ')
         .trim();
    return (atPrefix + s).trim();
  }
  C.chatty = chatty;
  // 观众的话一条一条来（用户 2026-12-09：「弹幕出现的太快了」）：两条观众发言之间隔 2.5–4 秒，同一人连发还要给他打字的时间，排不上的往后推；
  // 推出去 9 秒还排不上的就不要了。她、你自己、平台、照片、高潮、刷屏（C.burstUntil / extra.now）不排。
  C.paceAt = 0; C.burstUntil = 0;
  function paceDelay(user, text, extra) {
    if (extra.self || extra.now || isHerName(user)) return 0;
    if (extra.kind && extra.kind !== 'viewer') return 0;
    if (WW.climax?.running || C.burstUntil > now()) return 0;
    const t = now(), prev = C.recent.at(-1);
    const typed = prev?.user === user ? prev.at + Math.min(8500, 2200 + [...text].length * 380) : 0;
    const at = Math.max(t, C.paceAt, typed);
    if (at - t > 9000) return -1;
    C.paceAt = at + rand(2500, 4000);
    return at - t;
  }
  // 第一幕掉笔到收手，公屏只留玩家自己的话。前一拍排队的闲聊也别挤进来。
  const penScene = () => ['drop_pen', 'pen_wait', 'catch_pen', 'blackout'].includes(WW.story?.current?.node);
  function show(user, text, extra = {}) {
    if (penScene() && !extra.self && (!extra.kind || ['viewer', 'her'].includes(extra.kind))) return null;
    if (!extra.self && typeof text === 'string' && !extra.raw2) text = chatty(text, extra);
    const d = paceDelay(user, String(text), extra);
    if (d < 0) return null;
    if (d > 120) {
      const ep = C.epoch, ticket = WW.story?.current?.ticket;
      later(d, () => {
        if (ep !== C.epoch || ticket !== WW.story?.current?.ticket || WW.climax?.running ||
            WW.director?.st?.ended || C.silent.has(user)) return;
        show(user, text, Object.assign({}, extra, { now: true }));
      });
      return null;
    }
    if (extra.now) { extra = Object.assign({}, extra); delete extra.now; }
    const {invite = 0, ...display} = extra;
    const m = msgOf(user, text, display);
    const id = ui()?.chat?.push(m);
    if (invite && id == null) return null;
    if (invite) C.paceAt = Math.max(C.paceAt, now() + 3000);
    // 平时也偶尔有弹幕飘过画面（用户：「别的地方偶尔也要出现弹幕」）：观众的话三成左右同时飘一条，最密 4 秒一条
    if (id != null && !isHerName(user) && !extra.self && !extra.onVideo && m.kind === 'viewer' && !WW.climax?.running && !WW.director?.st?.ended
        && now() - (C.dmAt || 0) > 4000 && Math.random() < 0.32) { C.dmAt = now(); try { ui()?.live?.danmaku?.push?.(text, {}); } catch (e) { /* ignore */ } }
    const rec = { id, user, text, invite, ticket: WW.story?.current?.ticket, self: !!extra.self, her: isHerName(user), at: now() };
    C.recent.push(rec); if (C.recent.length > 40) C.recent.shift();
    if (!rec.self) { shownPush(text); WW.memes?.note?.(text); }   // 谁刷了梗（她、常驻观众、人群）：梗百科记下，接下来 90 秒有人接梗认得出
    if (rec.her) C.herLog.push(rec.at);
    if (!rec.self && atsMe(text)) C.atMe = { user, at: rec.at, her: rec.her, q: ASK_RX.test(text) || /还是/.test(text) };
    if (!extra.self && !extra.silentPing) bus().emit('chat:arrived', rec);
    if (id != null && !rec.self) ledgerSeen(user, typeof text === 'string' ? text : '');
    return id;
  }
  // 她在你发出去之前就回了（第三段起的「没发就回」，导演调）：有人打一个问号，看得出是故意的
  C.frameEarly = function () {
    later(rand(1600, 2400), () => {
      const d = WW.director; if (d?.peakQuiet?.() || WW.climax?.running) return;
      if (d?.crowdOn && d.crowdSay) { d.crowdSay(pick(['他还没发呢', '？？她回的啥']), true); return; }
      const u = ['芝士焗饭', '小满'].find((x) => !C.silent.has(x));
      if (u) viewerSays(u, u === '小满' ? '？' : '?', { now: true });
    });
  };
  function system(text) { return ui()?.chat?.push({ kind: 'system', text, time: new Date() }); }
  function atsMe(text) {
    const t = String(text || ''), nm = WW.director?.st?.name || '';
    return /[@＠]新来的/.test(t) || (!!nm && (t.includes('@' + nm) || t.includes('＠' + nm)));
  }
  // 这句话是对谁说的：明着 @ 了谁就是谁（@ 的必须是聊天里出现过的人）；
  // 没 @、也没叫她，而 60 秒内有观众 @ 过你（之后她没再 @ 你）→ 在回那个观众
  // 第 0 天的原主播就是「在吗」这个号：说原主播，就不算在叫她
  const OLD_HOST_AT = /^(原主播|第一个(寞寞|主播)|(之前|以前)(那个|的)?(寞寞|主播))/;
  const namesHer = (t) => /寞寞|主播/.test(String(t || '').replace(/原主播/g, ''));
  function addressee(text) {
    const t = String(text || '');
    const m = t.match(/[@＠]\s*([^\s@＠：:，,。！？!?]{1,16})/);
    if (m) {
      const nm = m[1];
      if (/^(寞寞|主播)/.test(nm)) return '寞寞';
      if (OLD_HOST_AT.test(nm)) return '在吗';
      const known = [...new Set(C.recent.filter((r) => !r.self).map((r) => r.user))].concat(C.regulars || [], ghostNames(), GONE);
      const hit = known.filter((u) => u && nm.startsWith(u)).sort((a, b) => b.length - a.length)[0];
      if (hit) return hit;
      return nm;                // @了一个不在弹幕记录里的人（导演直接推上去的路人、会员名单里的人）：也是别人，不是她
    }
    if (namesHer(t)) return '寞寞';
    // 常驻刚问过你（45 秒内）、你回得很短、不是在问直播间的事：多半是在回他（「宿舍」回小满的「宿舍还是家里」，「对 你呢」回「你也考研？」）。
    // 你自己在问问题（「17题是啥题呀」）就不是在回他：那是问她的。他已经不说话了也不算
    const a = C.atMe;
    if (a && !a.her && a.q && now() - a.at < 45000 && !C.silent.has(a.user) && [...t].length <= 16
        && (!ASK_RX.test(t) || (/你呢|你也|你是不是也/.test(t) && !SITE_TOPIC.test(t)))) return a.user;
    // 「你……？」是在问她（用户 2026-12-09：@她、问她的话都要她来回）
    if (/你/.test(t) && ASK_RX.test(t)) return '寞寞';
    return '';
  }
  const ASK_RX = /[？?]|[吗呢嘛么]$|吗[^一-鿿]*$|什么|啥|怎么|咋|为啥|为什么|几点|多久|哪(里|儿|个|天|去)|谁|是不是|有没有|能不能|会不会|要不要/;
  C.addressee = addressee;

  // 没发出去的字（删掉的弹幕、取名草稿、被拒的名字、删掉的提问）她可能会在屏幕上打出来。
  // 含有它们的弹幕不当作公屏记录发给后端，免得别人也拿去说；删掉的弹幕只随 seen 交给她一个人
  function privateBits() {
    const st = WW.director?.st || {}, name = st.name || '';
    const out = [...(WW.traces?.data().deleted || [])];
    for (const t of st.nickDrafts || []) if (t && t !== name && !name.includes(t)) out.push(t);
    try { for (const r of WW.nickname?.rejected?.(localStorage) || []) if (r?.name && r.name !== name) out.push(r.name); } catch (e) { /* ignore */ }
    return out.map((t) => String(t || '').trim()).filter((t) => [...t].length >= 2);
  }
  function publicRows(n = 12) {
    const priv = privateBits();
    return C.recent.filter(r => r.self || !priv.some(x => String(r.text || '').includes(x))).slice(-n);
  }
  // 发出请求时再取一次，等打字、演出或排队期间公屏和动作都可能变。
  function roomView(rows = publicRows(40)) {
    const live = WW.director.liveState(), t = now();
    const completed = WW.action.log().filter(a => a.done && !a.interrupted && t-a.startedAt-a.ms <= 30000);
    return {
      recent: rows.map(r => ({ user:r.user, text:r.text, self:r.self, her:r.her })),
      public_posts: WW.ui.qbox.history().filter(row => row.posted)
        .map(row => ({ q: row.q || row.question, a: row.a || row.answer }))
        .filter(row => row.q && row.a).slice(0, 12).reverse(),
      activity: live.activity, study: live.xiaoman, timer: live.pomodoro,
      completed: completed.map(a => a.clip || a.id), steam: WW.stage?.steamOn,
      games: gameFacts().slice(-4),
    };
  }

  // ---------- 她打字 ----------
  // 每秒 4–6 个字；长句停顿；偶尔犹豫（输入中亮了又灭）；八条里大约一条打错字，下一条补「*正确的字」
  const TYPOS = [['数学', '数血'], ['做完', '做玩'], ['在吗', '在嘛'], ['休息', '休xi'], ['困了', '捆了'], ['喝水', '和水'], ['题目', '提目'], ['一会儿', '一回儿'], ['晚安', '完安'], ['这道', '这到'], ['好像', '好想'], ['再看', '在看']];
  function typoOf(text) {
    // 打错了：要么把那个词重发一遍，要么懒得改（不用英文聊天里的「*」）
    for (const [ok, bad] of TYPOS) if (text.includes(ok)) return { bad: text.replace(ok, bad), fix: Math.random() < 0.4 ? null : ok };
    return null;
  }

  async function typingHold(max = 4000) {
    const d = WW.director; if (!d) return;
    const t0 = now();
    while (now() - t0 < max && d.inputValue && now() - (d.inputAt || 0) < 2000) await sleep(250);
  }
  async function herType(text, opts = {}) {
    if (penScene() || !text || (WW.story?.current?.absent && !opts.scripted)) return;   // 她人在门外，账号一个字不打
    const ep = C.epoch;
    const release = opts.noBody ? null : await WW.stage?.prepareReply?.();
    try {
      if (ep !== C.epoch && !opts.force || opts.valid && !opts.valid()) return;
      return await typeLine(text, opts, ep);
    } finally { release?.(); }
  }
  async function typeLine(text, opts, ep) {
    const len = [...text].length;
    const ms = opts.typingMs || Math.max(900, (len / rand(4, 6)) * 1000 + rand(300, 900));
    const stage = WW.stage;
    // noBody：字自己出来，她的手不在键盘上（异样用）
    const body = !opts.noBody;
    if (opts.glance !== false && !gazeHeld()) stage?.gaze?.('monitor');
    await sleep(rand(250, 600));
    if (opts.valid && !opts.valid()) return;
    if (body) { stage?.typing?.(true); if (!stage) WW.audio?.typing?.(true); }
    if (opts.hesitate) {
      ui()?.chat?.typing(true); await sleep(rand(700, 1400)); ui()?.chat?.typing(false);
      if (body) { stage?.typing?.(false); if (!stage) WW.audio?.typing?.(false); }
      await sleep(rand(900, 2200));
      if (ep !== C.epoch) return;
      if (body) { stage?.typing?.(true); if (!stage) WW.audio?.typing?.(true); }
    }
    ui()?.chat?.typing(true);
    await sleep(ms);
    // 你正打着字：她这句等你发完再出（不然她的话出现在你那句上面，像先回了你还没说的话；blind3 #14）
    ui()?.chat?.typing(false);
    if (!opts.force && !opts.climax) await typingHold();
    if (body) { stage?.typing?.(false); if (!stage) WW.audio?.typing?.(false); }
    if (opts.valid && !opts.valid()) return;
    if (ep !== C.epoch && !opts.force) return;
    if (WW.climax?.running && !opts.climax) return;      // 高潮有自己的编排：别的地方排着的她的话一律不出
    let out = text;
    // 打错字（不在原话里）
    let fix = null;
    C.herCount = (C.herCount || 0) + 1;
    if (!opts.raw && C.herCount > 3 && now() - C.typoAt > 60000 && Math.random() < 0.13) {
      const t = typoOf(out); if (t) { out = t.bad; fix = t.fix; C.typoAt = now(); }
    }
    const id = show('寞寞', out, opts.extra || {});
    if (body) WW.audio?.key?.({ gain: 2 });    // 回车
    if (fix) { await sleep(rand(1800, 3200)); show('寞寞', fix); }
    return id;
  }

  // ---------- 克制：她不能占太多 ----------
  function herShare() {
    const t = now() - 120000;
    const lines = C.recent.filter((r) => r.at > t);
    const hers = lines.filter((r) => r.her).length;
    return lines.length ? hers / lines.length : 0;
  }
  function canSpeak(direct) {
    const last = C.herLog[C.herLog.length - 1] || 0;
    const lastLine = C.recent[C.recent.length - 1];
    if (lastLine && lastLine.her) return false;                  // 不连着说两条
    if (!direct && now() - last < 15000) return false;
    if (!direct && herShare() > 0.25) return false;
    return true;
  }

  // ---------- 玩家发言 ----------
  // 发消息不限速（用户 2026-12-09：「还是不要设置发消息间隔比较好」，之前的慢速模式让人发不了消息）
  C.cooldownLeft = () => 0;
  C.slowMode = () => false;
  C.gate = function () { return null; };

  const LINK = /(https?:\/\/|www\.|\.com|\.cn|\.net|\.top|\.xyz)/i;
  function validate(text) {
    const t = String(text || '').replace(/[\u200b-\u200f\u2028-\u202f\ufeff]/g, '').trim();
    if (!t) return { ok: false };
    // 冷却由输入框发之前问 C.gate()（字留在框里）；这里不再拦
    // 允许重复发送（用户 2026-12-09）
    if (LINK.test(t)) return { ok: false, notice: '直播间不能发链接' };
    // 不限速（用户 2026-12-09）
    return { ok: true, text: t };
  }
  function junk(t) {
    return /^(.)\1{3,}$/.test(t) || /^[a-z]{6,}$/i.test(t) && !/[aeiou]/i.test(t) || /^[\d\W]+$/.test(t);
  }
  function profane(t) {
    try {
      const nk = WW.nickname; const rules = WW.director?.nameRules;
      if (!nk || !rules) return false;
      const r = nk.check(rules, t.slice(0, 12));
      return !r.ok && r.category === 'profanity';
    } catch (e) { return false; }
  }

  // 返回 true 表示消息发出去了
  function send(text, name) {
    const v = validate(text);
    if (!v.ok) { if (v.notice) ui()?.chat?.notice(v.notice); return false; }
    // 骂人的话照样发出去，升到第几级由后端定，这里不拦
    if (profane(v.text)) { const n = (store().get('insults', 0) || 0) + 1; store().set('insults', n); }
    C.lastSend = now(); C.lastSendText = v.text; crowdOnSend();
    const seen = WW.traces.composed(v.text);
    const id = show(name, v.text, { self: true, kind: 'viewer' });
    const rec = C.recent[C.recent.length - 1];
    rec.seen = seen;
    const to = addressee(v.text);
    if (to && !isHerName(to)) { rec.to = to; C.atMe = null; }       // 回过了：下一句不再默认是回他
    if (isHerName(to)) rec.toHer = true;
    ledgerOpen(rec);
    { const sk = scriptOn(); if (sk) rec.scr = sk; }               // 剧本正在演的时候发的：她不闲聊（导演和 beat 都看这个）
    bus().emit('player:said', { id, text: v.text, rec, to: rec.to || '' });
    return true;
  }

  // ---------- 每条弹幕都有人接（blind3 #1：她不理人）----------
  // 她回，或者被 @ 的常驻回，10 秒左右之内。故意不回的只有：梗和骂人的阶梯、「在吗」之前、高潮、@27、
  // 吓人的那一下（等它过去再回）。为什么没回，记在 C.debugWhy（只在内存里，不发出去）
  const LEDGER = [];
  C.debugWhy = [];
  function why(e, reason) {
    C.debugWhy.push({ t: new Date().toTimeString().slice(0, 8), text: e ? e.text : '', why: reason, ms: e ? now() - e.at : 0 });
    if (C.debugWhy.length > 80) C.debugWhy.shift();
  }
  function ledgerOpen(rec) {
    const e = { rec, id: rec.id, text: rec.text, at: rec.at || now(), done: false, routed: '', wait: '', note: '', fb: false };
    LEDGER.push(e); if (LEDGER.length > 40) LEDGER.shift();
    later(9000, () => ledgerCheck(e, 1));
    return e;
  }
  function ledgerOf(rec) {
    if (!rec) return null;
    for (let i = LEDGER.length - 1; i >= 0; i--) { const e = LEDGER[i]; if (e.rec === rec || (rec.id != null && e.id === rec.id)) return e; }
    return null;
  }
  function ledgerDone(es, by) { for (const e of [].concat(es || [])) if (e && !e.done) { e.done = true; e.by = by; e.ms = now() - e.at; } }
  C.ledger = () => LEDGER.map((e) => ({ text: e.text, done: e.done, by: e.by || '', ms: e.ms || 0, routed: e.routed, t: e.t || {} }));
  const mark = (es, k) => { for (const e of es) { e.t = e.t || {}; if (!(k in e.t)) e.t[k] = now() - e.at; } };
  // 屏幕上出现了她或常驻的话：没交给 beat 的那几条（导演按剧本回的）算回过了；交给 beat 的只认 @ 了你的常驻
  function ledgerSeen(user, text) {
    const her = isHerName(user), reg = C.regulars.includes(user);
    if (!her && !reg) return;
    const t = now();
    for (const e of LEDGER) {
      if (e.done || t - e.at < 300 || t - e.at > 30000) continue;
      if (e.routed === 'beat') { if (reg && atsMe(text)) ledgerDone(e, 'regular@'); continue; }
      ledgerDone(e, her ? 'her (script)' : 'regular');
    }
  }
  // 导演的阶梯接手了的话（bus 事件里带着原文）
  const LADDER = new Map();
  function trackLadder() {
    const b = bus(); if (!b?.on || trackLadder.on) return; trackLadder.on = true;
    const mark = (k) => (p) => { const t = String(p?.text || '').trim(); if (t) { LADDER.set(t, { k, at: now() }); if (LADDER.size > 40) LADDER.delete(LADDER.keys().next().value); } };
    b.on('story:insult', mark('insult ladder'));
  }
  function exemptWhy(e) {
    const d = WW.director, st = d?.st || {};
    if (WW.climax?.running) return 'climax: the scripted minute, nobody answers';
    if (st.ended || C.muted) return 'stream over';
    if (e.rec?.scr) return 'scripted (' + e.rec.scr + '): she stays in the scene';
    const l = LADDER.get(String(e.text || '').trim());
    if (l && l.at >= e.at - 500) return l.k + ' rung';
    if (e.rec?.to === '27') return '@27: 27 belongs to the director';
    if (e.rec?.to && !isHerName(e.rec.to)) return '@' + e.rec.to + ': not hers to answer';
    if (WW.games?.running && WW.games.isQuitText?.(e.text)) return 'game handles quit';
    return '';
  }
  function ledgerCheck(e, round) {
    if (e.done || e.fb) return;
    const ex = exemptWhy(e);
    if (ex) { e.done = true; why(e, ex); return; }
    if (e.wait && round < 8) { if (!e.qlog) { e.qlog = true; why(e, 'queued: ' + e.wait); } later(5000, () => ledgerCheck(e, round + 1)); return; }
    if (e.replying && round < 6) { later(2500, () => ledgerCheck(e, round + 1)); return; }          // 她正在打这句
    if (e.routed === 'beat' && round < 2) { later(3500, () => ledgerCheck(e, round + 1)); return; }   // 模型慢了一点：再给几秒
    ledgerDone(e,'silent');
  }

  // ---------- 她的回复要知道刚才发生了什么（第几段、刚演过的拍子、他做过什么）：只发 key 和数字，字在后端 ----------
  const SCN = { ev: [], acts: new Map(), peakAt: 0, hidAt: 0 };
  function trackScene() {
    const b = bus(); if (!b?.on || trackScene.on) return; trackScene.on = true;
    const add = (k) => { if (!k) return; SCN.ev = SCN.ev.filter((x) => x.k !== k); SCN.ev.push({ k, at: now() }); if (SCN.ev.length > 10) SCN.ev.shift(); };
    const act = (k, n) => { const a = SCN.acts.get(k) || { n: 0, at: 0 }; a.n = n || a.n + 1; a.at = now(); SCN.acts.set(k, a); };
    b.on('story:beat', (p) => { if (p?.on && p.key) add(p.key === '芝士焗饭:last' ? '芝士焗饭:leave' : p.key); if (p?.key && p.key in SCRIPT_TAIL) SCR.set(p.key, p.on ? Infinity : now() + SCRIPT_TAIL[p.key]); });
    b.on('story:scripted', (p) => { if (p?.key) SCR.set(p.key, p.on ? Infinity : now() + 1500); });
    b.on('story:peak', (p) => { if (p?.on) { SCN.peakAt = now(); if (p.key) add(p.key); } SCR.set('peak:' + (p?.key || ''), p?.on ? Infinity : now() + 6000); });
    b.on('story:stare', () => add('stare'));
    b.on('voice:named', () => add('named'));
    b.on('story:zaima', () => add('zaima'));
    b.on('meta:shot', (p) => act('shot', +p?.n || 0));
    b.on('story:insult', () => act('insult'));
    b.on('story:kicked', () => act('kicked'));
    b.on('story:nameAnswered', () => act('answered'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) SCN.hidAt = now();
      else if (SCN.hidAt && now() - SCN.hidAt > 5000) act('away');
    });
  }
  function sceneState() {
    const t = now(), d = WW.director, st = d?.st || {}, said = st.said || {};
    const scene = SCN.ev.filter((x) => t - x.at < 300000).slice(-5).map((x) => [x.k, Math.round((t - x.at) / 1000)]);
    const acts = [];
    for (const [k, a] of SCN.acts) if (k !== 'away' || t - a.at < 120000) acts.push([k, a.n]);
    if (said.claimedBefore) acts.push(['claimedBefore', 1]); else if (said.claimedFirst) acts.push(['claimedFirst', 1]);
    return {
      scene, acts: acts.slice(0, 8),
      now: { away: herAway(), crowd: !!d?.crowdOn, gone: C.regulars.filter((u) => C.silent.has(u)), game: WW.games?.running || '' },
      place: st.place || '',
    };
  }
  function herAway() { const S = WW.stage, d = WW.director; return !!(d?.herAway || S?.herHidden); }
  // 她的手和头被剧本占着（拿着手机、直勾勾看着你、破框）：等她空下来再打字
  function busyBody() { const S = WW.stage, d = WW.director; return !!(S?.performer?.waitingAtSeat || S?.phone?.holding || d?.herStaring || (S?.breakoutMode && S.breakoutMode !== 'none')); }
  // ---------- 剧本正在演：他说什么、发什么表情，她都不闲聊（用户 2026-12-09「这里剧情正在推进 还能接梗」）----------
  // 吓人的那一下（peakQuiet）、第四段那一串（人群起哄、芝士焗饭下楼、倒水、全静 → 机械音 → 敲门 → 我在你后面 → 拍肩 → 爬回来、别回头、第0001天）、高潮。
  // 拍子演完还留一小段：那口气还没缓过来。最多她留在戏里：不回，或者第四段起很偶尔一句「…」「嘘」
  const SCRIPT_TAIL = { crowd: 16000, '芝士焗饭:last': 8000, '夜航:last': 5000, climb: 9000, rust2: 5000, '27:muted': 8000, day1: 10000 };
  const SCR = new Map();                     // key → until（演着的是 Infinity）；几段叠在一起也不互相盖掉
  function scriptOn() {
    try { trackScene(); } catch (e) { /* bus 还没有 */ }
    const d = WW.director, st = d?.st || {};
    if (WW.climax?.running || (d?.climaxQueued && !st.ended)) return 'climax';
    if (st.ended) return '';
    if (penScene()) return 'pen';
    if (d?.peakOn || d?.peakQuiet?.()) return 'peak';
    if (d?.beatOn && d.beatOn in SCRIPT_TAIL) return d.beatOn;
    for (const [k, u] of SCR) { if (now() < u) return k; SCR.delete(k); }
    if ((st.stage || 0) >= 4 && d?.herAway) return 'away';
    return '';
  }
  function scriptHeld(x, key) {
    const e = x && x.rec ? x : ledgerOf(x);
    if (e && !e.done) { e.done = true; why(e, 'scripted (' + key + '): she stays in the scene'); }
  }
  // 只发了表情（表情面板插进来的「[摸鱼]」）：第一二段可以照表情回一句；第三段起不拿表情的字面玩（「摸鱼摸到这儿来了」），第四段多半不理
  const STK_RX = /^(\s*\[[^\[\]\s]{1,4}\]\s*)+$/;
  const isSticker = (t) => STK_RX.test(String(t || '').trim());
  async function peakWait(ep, es) {
    if (!WW.director?.peakOn) return;
    for (const e of es) e.wait = 'peak (reply after it)';
    for (let k = 0; k < 100 && WW.director?.peakOn && ep === C.epoch; k++) await vsleep(400);
    for (const e of es) e.wait = '';
  }
  async function bodyWait(ep, es) {
    if (!busyBody()) return;
    const S = WW.stage, phone = !!S?.phone?.holding, t0 = now();
    for (const e of es) e.wait = phone ? 'her phone' : 'her body busy';
    let told = false;
    while (busyBody() && now() - t0 < 30000 && ep === C.epoch) {
      // 等久了有人替你说一句（她拿着手机、在忙）；她直勾勾看着你的时候不说（那份安静是故意的）
      if (!told && es.length && now() - t0 >= 10000 && !quietRoom() && !scriptOn()) { told = true; noticeLine(S?.phone?.holding ? 'phone' : WW.director?.herStaring ? 'stare' : 'busy'); }
      await vsleep(400);
    }
    for (const e of es) e.wait = '';
  }
  function noticeLine(kind) {
    const d = WW.director;
    if (kind === 'stare' || (d?.st?.stage || 0) >= 4 || d?.peakQuiet?.() || WW.climax?.running) return;
    const u = ['芝士焗饭', '小满'].find((x) => !C.silent.has(x)); if (!u) return;
    viewerSays(u, kind === 'phone' ? '她在看手机' : pick(['她没看见吧', '主播在忙']), { now: true });
  }

  // ---------- 后端没回来（或者写的不能用）时，她按话题回的那一句（和 server/prompts/setting.md 对得上）----------
  // [话题, 第一二段, 第三段, 第四段（可选）]
  // ---------- 她回你 ----------
  // director 决定 key（first / chat / must / words / goodbye）
  async function respond(rec, key, data = {}) {
    const e = ledgerOf(rec); if (e) e.routed = 'beat';
    C.queue.push({ rec, key, data });
    if (C.busy) return;
    C.busy = true;
    try {
      while (C.queue.length) {
        const batch = C.queue.splice(0, C.queue.length);
        const last = batch[batch.length - 1];
        await beat(batch.map((b) => b.rec), last.key, last.data);
        if (!C.queue.length) await sleep(rand(400, 1200));
      }
    } finally {
      C.busy = false;
      ui().chat.typing(false);   // 她没接这句：“正在输入”跟着收掉，不许一直挂着
    }
  }

  // 回你的那句：照常的手速，但长句最多三秒多一点（26 个字打六秒，你早以为她不理你了）
  function replyMs(t) { const n = [...String(t || '')].length; return Math.min(3400, Math.max(900, (n / rand(4.5, 6)) * 1000 + rand(300, 800))); }

  function lastOpeners() {
    return C.recent.filter((r) => r.her).slice(-3).map((r) => [...r.text].slice(0, 2).join(''));
  }

  const PLAYER_KEYS = new Set(['chat', 'must', 'first', 'goodbye']);
  const SITE_TOPIC = /截图|截屏|录屏|拍照|别拍|拜拜|再见|在吗|名字|鬼|机器人|真人|小林|27|橘子汽水|芝士焗饭|小满|夜航|黑屏|卡了|17|这题|p的|p图|这图|椅子|身后|背后|后面|人影|声音|过来|盯着|看我|弹窗|同桌|考研/i;
  async function beat(recs, key, data) {
    const es = recs.map(ledgerOf).filter(Boolean);
    if (C.muted) { for (const e of es) { e.done = true; why(e, 'muted after climax'); } return; }
    const ep = C.epoch;
    const d = WW.director;
    let toViewer = (recs[recs.length - 1] || {}).to || '';
    // @ 的人已经不说话了（小满、夜航走了以后）：她接
    if (toViewer && toViewer !== '27' && C.regulars.includes(toViewer) && C.silent.has(toViewer)) toViewer = '';
    const atOther = !!toViewer && !isHerName(toViewer) && toViewer !== '主播';   // @了别人：被@的人回（常驻、路人），她不接
    // @ 回来的那个路人、死号：谁都不接，她也不接。死号从不说话；回来的那个隔很久回一个「在吗」，一局一次
    if (atOther && isGhost(toViewer)) {
      for (const e of es) { e.done = true; why(e, '@' + toViewer + ': nobody answers'); }
      if (!GONE.includes(toViewer)) ghostEcho(toViewer);
      return;
    }
    // 剧本正在演（或者这句是演的时候发的）：她不闲聊，表情也不接。话照样交给后端：剧情和常驻都要知道玩家说了什么
    const scr = PLAYER_KEYS.has(key) && (!atOther || penScene()) ? (recs.map((r) => r.scr).find(Boolean) || scriptOn()) : '';
    const aboutHer = atOther && recs.some((r) => namesHer(r.text) || /她/.test(r.text));   // @别人但说的是她：她只瞟一眼弹幕，不打字
    const player = PLAYER_KEYS.has(key);
    const direct = key === 'first' || key === 'must' || key === 'goodbye' || (!toViewer && recs.some((r) => r.toHer || /寞寞|主播|@/.test(r.text) || ASK_RX.test(r.text)));
    const reqKey = key === 'chat' ? (atOther ? 'chat' : direct ? 'must' : 'reply') : key;
    // 吓人的那一下进行中：先等它过去再问（回的话得知道刚才发生了什么）
    await peakWait(ep, es);
    if (ep !== C.epoch || C.muted) { for (const e of es) why(e, 'climax started'); return; }
    if (!scr && !gazeHeld() && !herAway() && !WW.story.current?.absent) WW.stage?.gaze?.('monitor');            // 先瞟一眼副屏
    const t0 = now();
    const kind = data.kind || 'chat';
    const lastRec = recs[recs.length - 1];
    const lastText = String(lastRec?.text || '').trim();
    const mk = () => {
      const p = Object.assign({
        name: d?.st?.name || '', reading: d?.st?.reading || '',
        msgs: recs.map((r) => ({ id: String(r.id ?? ''), user: r.user, text: r.text, self: true, to: r.to || '' })),
        to: toViewer,
        alive: aliveList(),
        must: player && !atOther, state: Object.assign({}, d?.liveState?.() || {}, sceneState()), last_openers: lastOpeners(),
        stage: d?.st?.stage || 0, uncanny_ok: kind === 'chat' && uncannyOk(),
        seen: lastRec?.seen && Object.assign({ alone: ui().chat.pushed.id === lastRec.id }, lastRec.seen),
      }, data);
      delete p.kind;
      // 本地梗百科没对上的普通弹幕：让后端顺手上网查一下这句是不是梗。问她自己、问直播间的事不查（「你是不是鬼」不是梗）
      if (kind === 'chat' && !atOther && (key === 'chat' || key === 'must') && !(direct && (recs.some((r) => r.toHer) || SITE_TOPIC.test(lastText)))
          && [...lastText].length >= 2 && [...lastText].length <= 30 && !WW.memes?.matchIn?.(lastText)) p.search = true;
      return p;
    };
    const body = mk();
    const activeWinTag = d?.eggWindow?.active
      ? 'egg_window'
      : (WW.climax?.running && WW.climax?.phase === 'tablemate')
      ? 'tablemate_climax'
      : (WW.climax?.running && WW.climax?.phase === 'reconnect')
      ? 'reconnect_pen_window'
      : '';
    if (kind === 'chat' && player && !atOther && lastText) {
      body.stage_step = {
        act: d.st.stage || 1,
        channel: 'public',
        text: lastText,
        window_tag: activeWinTag,
        player_name: d.st.name,
      };
    }
    mark(es, 'api0');
    const j = await WW.api.turn(kind, reqKey, body);
    mark(es, 'api1');
    // 等到演出结束再显示结果。同一条消息只提交一次，避免重复推进状态。
    if (WW.director.peakOn || SCN.peakAt > t0) await peakWait(ep, es);
    if (ep !== C.epoch || C.muted) { for (const e of es) why(e, 'climax started'); return; }
    let sk = player && (!atOther || penScene()) ? scr || scriptOn() : '';
    // 剧本演出（鸡叫视频这类）中途收到的回复：后端已经当她说过了，等这段演完再打出来，不丢。同桌高潮另走自己的频道
    if (sk && sk !== 'climax') {
      for (const e of es) e.wait = 'script ' + sk + ' (reply after it)';
      for (let k = 0; k < 400 && scriptOn() && ep === C.epoch; k++) await vsleep(400);
      for (const e of es) e.wait = '';
      if (ep !== C.epoch || C.muted) return;
      sk = scriptOn();
    }
    if (sk) { for (const e of es) scriptHeld(e, sk); if (!es.length) scriptHeld(null, sk); return; }
    // 回复已由服务端审核，stage_outcome 只用于演出。
    const outcome = j?.stage_outcome;
    const decision = outcome?.ok ? outcome.decision : '';
    if (decision === 'shell_rejection') WW.frights.tear();
    if (outcome?.wipe) await wipe(es);
    if (outcome?.gray) {
      WW.api.triggerEffector('lamp_tungsten_red');
      WW.stage.glitch('tear', 420);
      ui().chat.echo(outcome.gray);
    }
    if (outcome?.ok) {
      WW.api.applyOutcome(outcome, lastText);
      if (decision === 'betrayal_27_muted') {
        d.st.said['27:muted'] = true;
        ui().dm.setStatus('27', 'blocked');
      }
      if (['silent_stare', 'betrayal_27_muted'].includes(decision)) {
        j.beat.react = 'none';
        j.beat.viewers = [];
        if (decision === 'silent_stare') j.beat.uncanny = 'stare';
      } else if (!j.beat.react || j.beat.react === 'none') {
        j.beat.react = 'glance';
      }
    }
    if (!j) for (const e of es) e.note = 'backend failed';
    else if (!j.ok) for (const e of es) e.note = 'backend ' + (j.why || 'not ok');
    if (!j?.ok || !j.beat || outcome?.silent) { ledgerDone(es,'silent'); return; }
    if (decision === 'ask_sound') {   // 问那声怪叫：只有芝士叫他去投提问箱，这句一定要出来
      ledgerDone(es, 'regular@');
      await sleep(rand(1700, 2800));
      if (ep === C.epoch) for (const v of j.beat.viewers) C.show(v.name, v.text, { now: true, raw2: true });
      return;
    }
    let b = j && j.ok ? j.beat : null;
    const read = b?.read || j?.read || null;
    // 话被挡回来了（口吻不对）也留下她的反应：脸、动作、异样
    const bodyOf = b || (j && 'react' in j ? { react: j.react, gesture: j.gesture, expression: j.expression, gaze: j.gaze, uncanny: j.uncanny } : null);
    if (b && b.memory) { const f = store().get('facts', []); f.push(b.memory); store().set('facts', f.slice(-8)); }
    if (read) bus().emit('player:read', read);
    let atSaid = false;
    // 他 @ 着别人起哄、骂人，接话的还是她
    const others = atOther && outcome?.speaker !== '寞寞';
    if (atOther) { atSaid = await atAnswer(toViewer, j, t0, ep); if (atSaid) ledgerDone(es, 'regular@'); }
    if (ep !== C.epoch || C.muted) return;
    let lines = Array.isArray(b.reply) ? b.reply.filter(Boolean) : (b.reply ? [b.reply] : []);
    if (others) { lines = []; b.viewers = []; b.uncanny = 'none'; }   // 不是跟她说的：她不回（用户 2026-12-09「我这里艾特的是别人」）
    if (others) { b.react = aboutHer && b.react === 'think' ? 'think' : 'none'; b.gesture = null; b.expression = null; }   // 说的是她：最多笔抵着下巴想一下，不抬头
    if (!direct) lines = lines.slice(0, 1);
    let unc = uncannyKind(b);
    const bodyOnly = !!unc;                                     // 第三段起：盯着你、笑太久、笔停住，本身就是回答
    if (j && j.meme_used && lines.length) roomMeme(j.meme_used, lines.join(' '));   // 只记她真打出来的那句里的梗
    // 玩梗、骂人：第一级她停一下笔再回；第二级起全屋先静下来，第三级静得更久
    if (outcome?.rung) {
      const still = outcome.rung > 2 ? 5400 : 2400;
      if (outcome.rung > 1) d.rungUntil = Math.max(d.rungUntil || 0, d.vnow() + still);
      await sleep(still);
    }
    // 看副屏到反应出现，中间正好盖住模型的延迟
    const waited = now() - t0;
    if (waited < 700) await sleep(700 - waited);
    if (ep !== C.epoch || C.muted) return;
    const away = herAway();
    if (!away && lines.length) await bodyWait(ep, es);
    if (ep !== C.epoch || C.muted) return;
    // 从抬脸读弹幕到最后一条发出都先坐好。点头、挥手也不能直接把趴桌动作替掉。
    const release = !away && (lines.length || b.gesture || b.react && b.react !== 'none') ? await WW.stage?.prepareReply?.() : null;
    try {
      if (ep !== C.epoch || C.muted) return;
      if (unc && !away) {
        await runUncanny(unc, lines, ep);
        ledgerDone(es, lines.length ? 'her (uncanny ' + unc + ')' : 'her body (uncanny ' + unc + ')');
        if (!lines.length) for (const e of es) why(e, 'answered with her body only (S3+ uncanny ' + unc + ')');
        if (lines.length) d?.afterReply?.(b, lines);
      } else {
        const ready = away ? Promise.resolve() : reactNow(b, read, lastRec);
        if (lines.length) {
          await ready;
          if (ep !== C.epoch) return;
          // 她不在座位上（倒水去了、被藏起来）：字自己从她的账号打出来，没有手
          const o = away ? { noBody: true, glance: false } : {};
          if (es.length && es.every((e) => e.fb)) return;
          for (const e of es) e.replying = true;
          mark(es, 'type0');
          const fresh = !es.length || now() - es[0].at < 2500;
          const id = await herType(lines[0], Object.assign({ hesitate: !away && fresh && Math.random() < 0.18, typingMs: replyMs(lines[0]) }, o));
          for (const e of es) e.replying = false;
          if (id != null) ledgerDone(es, 'her');
          // 第二句：他又发了新的就不补了，先回新的（不然下一句要多等五六秒）
          if (lines[1] && ep === C.epoch && !C.queue.length) { await sleep(rand(900, 2200)); if (!C.queue.length && ep === C.epoch) await herType(lines[1], Object.assign({ glance: false, typingMs: replyMs(lines[1]) }, o)); }
          d?.afterReply?.(b, lines);
        } else {
          await sleep(rand(300, 900));
        }
      }
    } finally { release?.(); }
    // 观众顺着说一两句
    let delay = rand(1800, 3500);
    const ticket = lastRec?.ticket;
    // 她那一拍顺带的观众台词，也要过同一道关（欢迎过了别再欢迎、限频、小满不报进度）；新人第一句时由导演安排欢迎，这里不加
    if (key !== 'first') for (const v of (b.viewers || [])) {
      if (C.silent.has(v.name)) continue;
      later(delay, () => {
        if (ep !== C.epoch || ticket !== WW.story?.current?.ticket || quietRoom() || scriptOn()) return;
        if (modelOk(v)) viewerSays(v.name, v.text);
      });
      delay += rand(2000, 6000);
    }
    if (b.gift) bus().emit('gift:made', b.gift);
    setTimeout(() => { if (!gazeHeld() && !herAway()) WW.stage?.gaze?.('desk'); }, rand(800, 2200));
  }

  // 他@了谁，谁先回：常驻观众用后端写的那句（没有就用写好的），夜航只会「嗯」，27 归导演管，路人四成回一个字。
  // 返回有没有人真的回了（排队的弹幕 show 会先返回 null，这里用 now 直接出，不被节奏吃掉）
  // 不会回话的人：回来的那个路人（导演的 st.said.precName）；死号的名字还挂着，从不说话
  const GONE = C.GONE = ['在吗', '橘子汽水', '阿柚', '小林'];
  function ghostNames() { const s = WW.director?.st?.said || {}; return s.precName ? [s.precName] : []; }
  function isGhost(to) { return !!to && (ghostNames().includes(to) || GONE.includes(to)); }
  function ghostEcho(to) {
    const d = WW.director, said = d?.st?.said;
    if (C.ghostEchoed || (said && said.ghostEcho)) return;
    C.ghostEchoed = true; if (said) said.ghostEcho = 1;
    later(rand(22000, 34000), () => {
      if (WW.climax?.running || d?.st?.ended) return;
      try { ui()?.chat?.push?.({ user: to, text: '在吗', kind: 'viewer', avatar: 'emptydoor', time: new Date() }); } catch (e) { /* ignore */ }
    });
  }
  async function atAnswer(to, j, t0, ep) {
    const waited = now() - t0;
    if (waited < 1600) await sleep(1600 - waited);
    if (ep !== C.epoch || C.muted) return false;
    const me = WW.director?.st?.name || '';
    const pre = me ? '@' + me + ' ' : '';
    if (C.regulars.includes(to)) {
      if (C.silent.has(to)) return false;                     // 已经不说话的人，@了也不回
      let said = j?.at && j.at.name === to && j.at.text ? viewerSays(to, pre + j.at.text, { now: true }) : null;
      if (said != null) roomMeme(j.at.meme_used, j.at.text);
      await sleep(rand(1500, 3000));
      return said != null;
    }
    
    return false;
  }

  // ---------- 她的反应：看到你说的话，脸上和身上看得出来 ----------
  // LLM 的 gesture id → 动作库里的 clip 名（以 stage/actions.js 为准；全部 20 个都对得上，对不上的就不做）
  const GESTURE_MAP = { nod_small: 'nod', nod_double: 'nod_double', tilt_curious: 'tilt_head', shake_soft: 'shake_head', laugh_silent: 'small_laugh',
    cover_smile: 'cover_mouth_laugh', wave_small: 'wave_small', fist_pump_small: 'fist_pump_small', thumbs_up: 'thumbs_up', clap_silent: 'clap_silent',
    shh_finger: 'shh_finger', point_monitor: 'point_monitor', facepalm_soft: 'facepalm_soft', shrug_small: 'shrug', pen_to_chin: 'think_pen_chin',
    sip_cup: 'sip', finger_heart: 'finger_heart', stretch: 'stretch', rub_eyes: 'rub_eyes', hair_tuck: 'hair_tuck' };
  function clipExists(name) {
    const lib = WW.stage?.actions?.() || [];
    return !lib.length || lib.some((a) => a.name === name || (a.aka || []).includes(name));
  }
  function gestureClip(g) {
    const name = GESTURE_MAP[g] || g;
    return clipExists(name) ? name : null;
  }
  // react id（后端 vocab.json 的 reacts）→ 动作 + 表情 + 停多久。表情的实际强度在舞台里封顶 0.5（actions.js expression）
  // look：先抬头看镜头多久（脸朝着你才看得清笑），看完再转去副屏打字
  // 别老笑（用户 2026-12-09：「它现在老是傻笑」）：笑最多 0.3、不到两秒；点头摇头不带笑
  const REACT = {
    laugh:     { clip: 'small_laugh',       face: 'amused',          w: 0.3,  hold: 1800, look: 1900 },
    giggle:    { clip: 'cover_mouth_laugh', face: 'amused',          w: 0.3,  hold: 1800, look: 2000 },
    smile:     { clip: 'nod',               face: 'warm_smile',      w: 0.25, hold: 1600, look: 1900 },
    shy:       { clip: 'hair_tuck',         face: 'shy',             w: 0.55, hold: 4600, look: 1700 },
    nod:       { clip: 'nod_double',        face: 'neutral_focus',   w: 0.3,  hold: 2500 },
    tilt:      { clip: 'tilt_head',         face: 'curious',         w: 0.35, hold: 4000, look: 1800 },
    shake:     { clip: 'shake_head',        face: 'thinking',        w: 0.3,  hold: 2500 },
    concerned: { clip: 'nod',               face: 'concerned',       w: 0.55, hold: 4800, look: 1800 },
    surprised: { clip: null,                face: 'surprised_small', w: 0.6,  hold: 3500, look: 1700 },
    think:     { clip: 'think_pen_chin',    face: 'thinking',        w: 0.35, hold: 4500 },
    wave:      { clip: 'wave_small',        face: 'warm_smile',      w: 0.25, hold: 1600, look: 2200 },
    cheer:     { clip: 'fist_pump_small',   face: 'warm_smile',      w: 0.25, hold: 1600, look: 1800 },
    facepalm:  { clip: 'facepalm_soft',     face: 'thinking',        w: 0.3,  hold: 2500 },
    pout:      { clip: 'pout',              face: 'pout',            w: 0.2,  hold: 3500, look: 1500 },
  };
  const GESTURE_REACT = { laugh_silent: 'laugh', cover_smile: 'giggle', nod_small: 'nod', nod_double: 'nod', tilt_curious: 'tilt', shake_soft: 'shake',
    wave_small: 'wave', fist_pump_small: 'cheer', facepalm_soft: 'facepalm', pen_to_chin: 'think', hair_tuck: 'shy' };
  // 第三段起她有点躲：笑、挥手、比拳、捂嘴笑、别头发、嘟嘴这些只剩脸上一点点（≤0.3），不做动作、不看镜头
  const CUTE = new Set(['laugh', 'giggle', 'wave', 'cheer', 'shy', 'pout']);
  const CUTE_G = new Set(['laugh_silent', 'cover_smile', 'wave_small', 'fist_pump_small', 'thumbs_up', 'clap_silent', 'finger_heart', 'hair_tuck']);
  const lateStage = () => (WW.director?.st?.stage || 0) >= 3;
  function reactId(b, read, rec) {
    if (b.react && REACT[b.react]) return b.react;
    if (b.react === 'none') return null;
    if (b.gesture && GESTURE_REACT[b.gesture]) return GESTURE_REACT[b.gesture];
    const it = read?.intent, em = read?.emotion;
    if (em === 'hostile' || it === 'spam') return null;
    if (it === 'tease' || em === 'playful') return 'laugh';
    if (it === 'compliment') return 'shy';
    if (it === 'greet' || it === 'goodbye') return 'wave';
    if (it === 'vent' || em === 'down' || em === 'stressed' || em === 'tired') return 'concerned';
    if (it === 'ask_her' || it === 'ask_study' || it === 'meta_ai' || em === 'curious') return 'tilt';
    if (it === 'progress' || em === 'proud') return 'cheer';
    if (read) return 'nod';
    // 没有模型：看字
    const t = String(rec?.text || '');
    if (/哈哈|笑死|233|hhh|草$|w{2,}$|绷不住/i.test(t)) return 'laugh';
    if (/好看|可爱|厉害|好强|好牛|聪明|漂亮/.test(t)) return 'shy';
    if (/怕|难过|好累|困了|挂了|烦|不舒服|想哭/.test(t)) return 'concerned';
    if (/^(你好|嗨|hi|hello|晚上好|来了)/i.test(t)) return 'wave';
    if (/[？?]$|吗$|呢$/.test(t)) return 'tilt';
    return 'nod';
  }
  // 表情：起得快（~0.4 秒）、停 hold 毫秒，然后自己回到平常
  function face(name, w, hold, ms = 380) {
    const S = WW.stage; if (!S) return;
    if (S.performer?.expression) S.performer.expression(name, w, ms, hold);
    else S.expression?.(name, w, ms);
  }
  // 能不能做反应：导演的直勾勾、破框、空椅子、拿着手机、小游戏、高潮的时候都不插手
  function bodyFree() {
    const S = WW.stage, d = WW.director;
    if (!S || C.muted || WW.climax?.running || d?.herStaring || d?.peakOn || d?.gameOn || WW.games?.running || gazeHeld()) return false;
    if ((S.breakoutMode && S.breakoutMode !== 'none') || S.herHidden || S.phone?.holding) return false;
    return true;
  }
  function playClip(name) {
    const S = WW.stage;
    const meta = (S.actions?.() || []).find((a) => a.name === name);
    const p = S.play(name, { force: true });
    if (!meta || meta.layer === 'head') return sleep(650);     // 点头、歪头、憋笑：叠在打字上，停一下再打
    return Promise.race([p, sleep(3200)]);                      // 用手的（捂嘴、挥手、别头发）：做完再打字
  }
  // 返回 Promise：什么时候可以开始打字
  function reactNow(b, read, rec) {
    const S = WW.stage;
    if (!b || !bodyFree()) return Promise.resolve();
    const id = reactId(b, read, rec), R = REACT[id];
    C.lastReact = { id: id || null, at: now() };
    const late = lateStage();
    if (!R) {                                                   // react 是 none：只用模型给的表情和小动作
      const e = b.expression;
      if (e && e.name && !/^neutral/.test(e.name)) face(e.name, Math.min(late ? 0.3 : 0.6, +e.weight || 0.3), 4000);
      const c = b.gesture && !(late && CUTE_G.has(b.gesture)) ? gestureClip(b.gesture) : null;
      return c ? playClip(c) : Promise.resolve();
    }
    if (late && CUTE.has(id)) { face(R.face, Math.min(0.3, R.w), R.hold); return sleep(300); }
    face(R.face, R.w, R.hold);
    let look = R.look || (b.gaze === 'camera_glance' ? 1100 : 0);
    if (look && WW.director?.allowGlance?.() === false) look = 0;
    if (look) S.gaze?.('camera', { hold: look, follow: 0.85 });
    let c = R.clip ? gestureClip(R.clip) : null;
    if (!c && b.gesture && !GESTURE_REACT[b.gesture] && !(late && CUTE_G.has(b.gesture))) c = gestureClip(b.gesture);
    const done = c ? playClip(c) : sleep(600);
    return Promise.all([done, sleep(Math.max(0, look - 250))]);
  }

  // ---------- 第三段起的异样：看着你不眨眼、笑得太久、笔停住 ----------
  // 后端只在 uncanny_ok 时才可能给；这里再查一遍（回复回来的这几秒里情况可能变了）。90 秒最多一次
  const UNC_KINDS = ['stare', 'smile_hold', 'pen_stop'];
  const UNC_GAP = 90000;
  C.uncannyAt = 0; C.uncannyUntil = 0;
  function gazeHeld() { return C.uncannyUntil > now(); }
  function uncannyOk() {
    const d = WW.director, S = WW.stage, stg = d?.st?.stage || 0;
    if (!S || !d || stg < 3 || stg >= 5 || C.muted) return false;
    if (now() - C.uncannyAt < UNC_GAP) return false;
    if (d.rungOn?.() || d.calm || d.hold || d.gameOn || d.peakOn || WW.games?.running || WW.climax?.running || d.herStaring || d.modalOpen || d.mini || document.hidden) return false;
    if ((S.breakoutMode && S.breakoutMode !== 'none') || S.herHidden || S.phone?.holding) return false;
    return true;
  }
  function uncannyKind(b) {
    const u = b && b.uncanny;
    return u && UNC_KINDS.includes(u) && uncannyOk() ? u : null;
  }
  // 异样停住的那几秒里谁都不说话；过去以后七成没人提，三成只有一句平平的（从异样开始至少等十秒）。没人点破、没人说「又」
  const UNC_CHAT = {
    stare: { regs: [['芝士焗饭', '主播?']], crowd: ['她不眨眼的吗'] },
    smile: { regs: [['芝士焗饭', '笑啥呢']], crowd: ['笑得好久'] },
    freeze: { regs: [['小满', '卡了']], crowd: ['卡了？'] },
  };
  function uncannyChat(key, ms) {
    if (Math.random() < 0.7) return;
    const ticket = WW.story?.current?.ticket;
    later(Math.max(10000, ms), () => {
      if (ticket !== WW.story?.current?.ticket || quietRoom() || scriptOn()) return;
      const d = WW.director, u = UNC_CHAT[key]; if (!u || C.muted || WW.climax?.running) return;
      if (d?.crowdOn && d.crowdSay) {
        const ownC = C.data.chatter?.reactions?.['uncanny_' + key + '_crowd'];
        d.crowdSay(pick(Array.isArray(ownC) && ownC.length ? ownC.map((x) => (typeof x === 'string' ? x : x.text)) : u.crowd), true);
        return;
      }
      const regs = u.regs.filter(([who]) => !C.silent.has(who));
      const own = C.data.chatter?.reactions?.['uncanny_' + key];
      const alt = Array.isArray(own) ? own.filter((x) => x && !C.silent.has(x.user)) : [];
      const it = alt.length ? pick(alt) : regs.length ? (([user, text]) => ({ user, text }))(pick(regs)) : null;
      if (it) viewerSays(it.user, fill(it.text));
    });
  }
  async function runUncanny(kind, lines, ep) {
    const S = WW.stage, d = WW.director;
    const t0 = now();
    C.uncannyAt = t0;
    bus().emit('chat:uncanny', { kind });
    const typeAll = async (o) => {
      for (let i = 0; i < lines.length; i++) {
        if (ep !== C.epoch || C.muted) return;
        if (i) await sleep(rand(900, 1800));
        await herType(lines[i], Object.assign({ hesitate: false }, o));
      }
    };
    const until = (ms) => sleep(Math.max(0, t0 + ms - now()));
    try {
      if (kind === 'stare') {
        // 抬头看着镜头 8 秒不眨眼；要回的话，她看着你打（眼睛没离开镜头）
        const ms = 8000;
        C.uncannyUntil = t0 + ms + 1600;
        const mine = !d.herStaring; if (mine) d.herStaring = true;   // 导演看到这个就不在上面再叠一拍
        bus().emit('story:stare', { level: 2, from: 'chat' });
        // 硬切：画面掉一帧，回来她已经看着镜头（配同一帧的卡顿声）
        S.glitch?.('hiccup', 120); WW.audio?.glitch?.('hiccup', 120);
        S.headTo?.('camera', { ms: 0, snap: true, hold: ms + 900, blink: false, follow: 1 });
        const sc = clipExists('stare') ? S.play?.('stare', { now: true, ms: ms + 600 }) : null;   // 头摆正，手还在本子上写
        later(900, () => { if (C.uncannyUntil > now()) S.stareFace?.(true); });   // 眼睛睁大一点、没有高光
        uncannyChat('stare', ms + 900 + 1500);
        // 要回的话：她一直看着你、手在写字，弹幕框里她的回复自己打了出来
        if (lines.length) { await until(4200); await typeAll({ glance: false, noBody: true }); }
        await until(ms + 900);
        S.stareFace?.(false);
        S.headTo?.(null);
        void sc;
        if (mine) d.herStaring = false;
        return;
      }
      if (kind === 'smile_hold') {
        // 冲镜头笑，笑 6 秒；笑容一下子收掉，又看了一秒才低头
        const ms = 6000;
        C.uncannyUntil = t0 + ms + 1800;
        S.glitch?.('hiccup', 120); WW.audio?.glitch?.('hiccup', 120);
        S.headTo?.('camera', { ms: 0, snap: true, hold: ms + 1500, blink: false });
        face('warm_smile', 0.6, ms + 400, 500);
        uncannyChat('smile', ms + 1500 + 1500);
        await until(ms + 400);
        face('neutral', 0, 0, 90);
        await until(ms + 1500);
        S.headTo?.(null);
        C.uncannyUntil = 0;
        if (lines.length) { await sleep(rand(600, 1100)); await typeAll({}); }
        return;
      }
      if (kind === 'pen_stop') {
        // 低头接着写，笔突然停住，整个人定住 4 秒，然后接着写，像什么都没发生
        C.uncannyUntil = t0 + 6200;
        S.gaze?.('desk', { hold: 1500 });
        await sleep(1300);
        uncannyChat('freeze', 4000 + 1500);
        await (S.freezeBody?.(4000, { glance: false }) || sleep(4000));
        C.uncannyUntil = 0;
        await sleep(rand(900, 1500));
        await typeAll({});
      }
    } finally {
      if (C.uncannyUntil > now() && kind !== 'pen_stop') C.uncannyUntil = now();
    }
  }

  function line(path, def) {
    const v = path.split('.').reduce((o, k) => (o ? o[k] : null), C.data.chatter);
    if (Array.isArray(v)) { const x = pick(v); return typeof x === 'string' ? x : x?.text || def; }
    return v || def;
  }

  // ---------- 常驻观众 ----------
  function aliveList() { return C.regulars.filter((n) => !C.silent.has(n)); }
  C.lastSaid = {};
  // 所有常驻观众的话（模型写的、剧本、导演的拍子）都从这里过：先过剧情状态（外卖、小满的进度），再查这场有没有说过差不多的
  function viewerSays(user, text, extra) {
    if (penScene() || !text || C.silent.has(user)) return null;
    if(!extra?.shunOk && C.regulars.includes(user) && ['pardon','downstairs','borrowed','taken','focus','empty','back'].includes(WW.story?.current?.node))return null;
    if (!extra?.kind) text = String(text).replace(/([\u4e00-\u9fff])\s*\?/g, user === '芝士焗饭' ? '$1?' : '$1？').replace(/([\u4e00-\u9fff])\s*!/g, '$1！');
    const reg = C.regulars.includes(user) && !extra?.kind;
    if (reg && (!arcOk(user, text) || regSeen(text))) return null;
    if (reg) regMark(text); else if (!isHerName(user)) crowdMark(text);
    if (!extra?.kind && WW.director?.driftViewer) text = WW.director.driftViewer(user, text);
    C.lastSaid[user] = now();
    return show(user, text, extra);
  }

  // ---------- 全场去重：说过的话这场不再出现，差不多的也算 ----------
  // 短口头禅也只用一次。剧情照念和主动回复不依赖闲聊池。
  const SAID = { regs: [], regsRaw: [], crowd: [], crowdRaw: [] };
  function normLine(t) { return String(t || '').replace(/@\S+\s?/g, '').replace(/[\s，,。.!！?？~～…、:：;；"“”'‘’()（）\-—]+/g, '').replace(/w+$/i, '').toLowerCase(); }
  function bigrams(t) { const a = [...t], o = new Set(); for (let i = 0; i < a.length - 1; i++) o.add(a[i] + a[i + 1]); return o; }
  // 编辑距离 ≤ 1（换、增、删一个字）
  function edit1(a, b) {
    const x = [...a], y = [...b]; if (Math.abs(x.length - y.length) > 1) return false;
    let i = 0, j = 0, d = 0;
    while (i < x.length && j < y.length) {
      if (x[i] === y[j]) { i++; j++; continue; }
      if (++d > 1) return false;
      if (x.length > y.length) i++; else if (y.length > x.length) j++; else { i++; j++; }
    }
    return d + (x.length - i) + (y.length - j) <= 1;
  }
  function nearDup(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (Math.min([...a].length, [...b].length) >= 3 && (a.includes(b) || b.includes(a))) return true;
    if (Math.min([...a].length, [...b].length) >= 4 && edit1(a, b)) return true;   // 二十秒还没动 / 二十秒还不动：只差一个字
    const A = bigrams(a), B = bigrams(b); if (!A.size || !B.size) return false;
    let n = 0; for (const x of A) if (B.has(x)) n++;
    return n / (A.size + B.size - n) >= 0.5;
  }
  // 也别学她刚说的（「大专也挺好啊」→「大专也挺好啊，学点实在的」）
  const shortKey=t=>normLine(t).replace(/^嗯+$/,'嗯') || String(t).trim().replace(/？/g,'?');
  function regSeen(t) {
    const k = shortKey(t);
    if(C.recent.some(r=>C.regulars.includes(r.user)&&typeof r.text==='string'&&shortKey(r.text)===k))return true;
    return SAID.regs.some((x) => nearDup(x, k)) || C.recent.some((r) => r.her && now() - r.at < 120000 && nearDup(normLine(r.text), k));
  }
  function regMark(t) { const k = shortKey(t); if (k) { SAID.regs.push(k); SAID.regsRaw.push(String(t)); } }
  function regUnmark(t) { const k = normLine(t), i = SAID.regs.lastIndexOf(k); if (i >= 0) { SAID.regs.splice(i, 1); SAID.regsRaw.splice(i, 1); } }
  // 屏幕上最近 60 条（弹幕区 + 人群）：AI 写的人群弹幕跟其中任何一条字对字重合过半就不要
  const SHOWN = [];
  function shownPush(t) { const k = normLine(t); if (k) { SHOWN.push(k); if (SHOWN.length > 60) SHOWN.shift(); } }
  function overlap(a, b) {
    if (a === b) return 1;
    const A = bigrams(a), B = bigrams(b); if (!A.size || !B.size) return 0;
    let n = 0; for (const x of A) if (B.has(x)) n++;
    return n / Math.min(A.size, B.size);
  }
  // 他说过的事（发出去的弹幕、他在哪）：人群里同一件事 3 分钟内最多提一次，一场最多两次
  const FACT = new Map();
  const STOP_CH = new Set([...'他我你她它的了在是不吗呢吧啊么就也还都说去来有没这那个一人们和跟呀哦嗯啦哈会要能看想得过把被给让对好太很真又再才哪谁啥怎样点下上里多少大小些吧别快慢刚才已经呢吗w？']);
  const STOP_BI = new Set(['他说', '说他', '一个', '还在', '在吗', '什么', '怎么', '不是', '这个', '那个', '你们', '他们', '我们', '没有', '就是', '真的', '主播', '寞寞']);
  function factsOf(line) {
    const st = WW.director?.st || {}, L = normLine(line), keys = [];
    const Lc = new Set([...L].filter((c) => /[\u4e00-\u9fff]/.test(c) && !STOP_CH.has(c))), Lb = bigrams(L);
    if (st.place && st.place !== '别的地方' && L.includes(st.place)) keys.push('place');
    if (/\d+秒|[一二三四五六七八九十]+[多几]?秒|半分钟|一分钟|几十秒/.test(L)) keys.push('idle');   // 「二十多秒了」也只说一两次
    if (/[早晚]上|这么[早晚]|一大早|\d+点|[一二三四五六七八九十]+点|凌晨|半夜|深夜/.test(L)) keys.push('clock');   // 「早上八点就…」同理
    for (const m of (st.msgs || []).slice(-12)) {
      const t = normLine(m.text); if ([...t].length < 2) continue;
      if ([...t].length <= 3 && L.includes(t)) { keys.push('msg:' + t); continue; }   // 「在吗」这种短句：原样出现就算
      const shared = [...bigrams(t)].some((x) => Lb.has(x) && !STOP_BI.has(x) && [...x].some((c) => !STOP_CH.has(c)));
      const chars = [...new Set([...t])].filter((c) => Lc.has(c)).length;   // 「我去倒杯水」→「水呢」「别让水凉了」也算在说这件事
      if (shared || chars >= 1) keys.push('msg:' + t);
    }
    return keys;
  }
  function factFree(k, n = now()) { const f = FACT.get(k); return !f || (f.n < 2 && n - f.at > 180000); }
  function factOk(line) { const n = now(); return factsOf(line).every((k) => factFree(k, n)); }
  function factUse(line) { const n = now(); for (const k of factsOf(line)) { const f = FACT.get(k) || { n: 0, at: 0 }; f.n++; f.at = n; FACT.set(k, f); } }
  // 人群：一条都不重复（短的也算），也不跟常驻观众说过的撞，也不跟屏幕上最近 60 条重合过半
  function crowdSeen(t) {
    const k = normLine(t); if (!k) return true;
    if (SHOWN.some((x) => overlap(x, k) > 0.5)) return true;
    if (SAID.crowd.some((x) => nearDup(x, k)) || ([...k].length > 2 && SAID.regs.some((x) => nearDup(x, k)))) return true;
    const head = [...k].slice(0, 4).join('');                      // 同一个开头（宿舍那位…）这场最多两次
    return [...k].length >= 5 && SAID.crowd.filter((x) => x.startsWith(head)).length >= 2;
  }
  function crowdMark(t) { const k = normLine(t); if (k) { SAID.crowd.push(k); SAID.crowdRaw.push(String(t)); shownPush(t); WW.memes?.note?.(t); roomMeme(CROWD.memeOf.get(t), t); } }
  // 直播间里自己人（她、常驻观众、人群）刚玩的梗：记 90 秒，他跟着说就算他玩梗（beat() 里查，不问后端）
  function roomMeme(m, text) {
    m = String(m || '').trim();
    if ([...m].length < 2 || !String(text || '').includes(m)) return;
    C.herMemes.push({ t: m, at: now() }); C.herMemes = C.herMemes.slice(-8);
  }
  // 导演自己的池子也用这个：从候选里挑一条这场没出现过的，挑中就记下。全用过了 → null
  function crowdTake(list) {
    const c = (list || []).map((x) => (typeof x === 'string' ? x : x && x.text)).filter((x) => x && !crowdSeen(x) && factOk(x));
    const t = pick(c); if (t) { crowdMark(t); factUse(t); }
    return t || null;
  }
  const timers = new Set();
  function later(ms, fn) { const t = vSet(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; }

  function fill(s) { return String(s || '').replace(/\{name\}/g, WW.director?.st?.name || '新来的'); }

  // 你在公屏上说破了她：够全屋看清，然后笔一停，她把它删了
  async function wipe(es) {
    await sleep(Math.max(0, 2600 - (now() - es[0].at)));
    WW.stage.freezeBody(1500, { glance: true });
    await sleep(500);
    for (const e of es) ui().chat.replace(e.id, { kind: 'deleted', text: '该消息已被主播删除' });
    await sleep(1000);
  }

  async function recall(user, text) {
    const id = viewerSays(user, text, { now: true }); if (id == null) return;
    regUnmark(text);
    await sleep(rand(2500, 5000));
    ui()?.chat?.replace(id, { kind: 'recall', text: `${user} 撤回了一条消息`, time: new Date() });
  }

  // 旁观只写公屏，不进入玩家的聊天记录、剧情事件或模型上下文。
  function spectate() {
    const groups = C.data.chatter.spectator;
    let bag = [], previous, timer;
    function next() {
      if (!bag.length) bag = groups.slice();
      const choices = bag.filter(group => group !== previous);
      previous = pick(choices.length ? choices : bag);
      bag.splice(bag.indexOf(previous), 1);
      let i = 0;
      function say() {
        const [user, text] = previous[i++];
        ui().chat.push(msgOf(user, text), { noLog: true, now: true });
        timer = i < previous.length ? vSet(say, rand(3500, 8500)) : vSet(next, rand(18000, 34000));
      }
      say();
    }
    timer = vSet(next, rand(4000, 8000));
    return () => vClear(timer);
  }

  let chatterTimer = null;
  const quietNodes=new Set(['pardon','downstairs','borrowed','returned','knock','woken','hiding','recalled','taken','gone','round','focus','empty','back','visitor','visitor_return','desync','compare','anonymous']);
  const quietRoom=()=>penScene() || quietNodes.has(WW.story?.current?.node) || WW.climax?.running;
  // 同一个节点也可能跨过铃声。只在桌前空下来的那段时间聊。
  function socialWindow() {
    const d = WW.director, s = WW.story?.current, p = d?.pomo;
    if (!s || !p || !C.chatterOn || C.muted || C.busy || C.queue.length || document.hidden ||
        s.away || s.absent || s.player_paused || ui()?.live?.isPaused?.() || s.active?.[0] === 'insert' ||
        d.st?.ended || d.herAway || d.kicking || d.peakOn || d.sideBeatOn || d.gameOn || WW.games?.running ||
        WW.stage?.buffering || WW.action?.busy?.() || scriptOn() || busyBody() ||
        now() - Math.max(C.lastSend, d.inputAt || 0) < 6500 || p.endsAt - now() < 5000) return '';
    switch (s.node) {
      case 'heart_plea': return p.mode === 'focus' ? 'firstStudy' : '';
      case 'visitor': return d.breakLeft && p.mode === 'break' ? 'firstBreak' : '';
      case 'archive': return p.mode === 'focus' ? 'archive' : '';
      case 'rest': return p.mode === 'break' ? 'rest' : '';
      case 'negotiate': return Number(document.documentElement.dataset.stall || 0) < 3 ? 'negotiate' : '';
      default: return '';
    }
  }
  function present(who) {
    const s = WW.story.current;
    if (isHerName(who)) return !s.absent && !WW.stage?.herHidden;
    const state = s.scene?.residents?.[who];
    return C.regulars.includes(who) && !C.silent.has(who) && !s.exited?.includes(who) && !s.quiet_residents?.includes(who) &&
      (!state || state === 'open') && !(who === '27' && ['III', 'IV'].includes(s.act));
  }
  // 她看的是公屏。小动作做完才打字，点播和玩家发言随时可以把这句打断。
  async function socialLine(line, valid, invite = 0) {
    const {name, text, react, pat} = line;
    if (!valid() || !present(name)) return false;
    if (pat) {
      if (!present(pat) || pat === name) return false;
      ui().chat.system(name + ' 拍了拍 ' + pat, {kind:'pat'});
      WW.audio?.pat?.({close:false});
      C.lastSaid[name] = now();
      return true;
    }
    if (!text) return false;
    const extra = {now:true, raw2:true, invite};
    if (!isHerName(name)) {
      if (name === '27' && text === '。' && rateOk(name)) {
        C.lastSaid[name] = now();
        return show(name, text, extra) != null;
      }
      return viewerSays(name, text, extra) != null;
    }
    const release = await WW.stage?.prepareReply?.();
    try {
      if (!valid()) return false;
      const r = REACT[react];
      if (r && bodyFree()) {
        WW.stage.gaze?.('monitor');
        face(r.face, r.w, r.hold);
        if (r.clip && !(lateStage() && CUTE.has(react)) && WW.action) {
          const result = await WW.action.perform(r.clip, {source:'chat'});
          if (!result.done) return false;
        }
      }
      if (!valid()) return false;
      const id = await herType(text, {raw:true, valid, extra});
      if (id != null) C.lastSaid[name] = now();
      return id != null;
    } finally { release?.(); }
  }

  const conversations = {};
  let nextTalk = 0, conversation = 0;
  bus()?.on?.('story:node', ({node}) => {
    conversation++;
    if (node === 'visitor') nextTalk = now() + 24000; // 鸡叫过后先让公屏静下来
  });
  function exchange(key) {
    const groups = conversations[key] ??= C.data.chatter[key].slice();
    const p = WW.director.pomo;
    const missing = ([who, text]) => !present(who) || C.regulars.some(name => text.includes(name === '芝士焗饭' ? '芝士' : name) && !present(name));
    // 第一幕有前后呼应。第二幕写题时间长，开头过后每次从未聊过的话题里挑。
    const available = groups.filter(g => !g.some(row => missing(row) || regSeen(row[1])));
    const group = key === 'archive' && groups.length < C.data.chatter[key].length ? pick(available) : available[0];
    if (!group || p.endsAt - now() < 12000 + group.length * 7500 || !rateOk(group[0][0])) return;
    groups.splice(groups.indexOf(group), 1);
    nextTalk = now() + (key === 'negotiate' ? rand(65000, 92000) : rand(43000, 58000));
    const turn = ++conversation, ticket = WW.story.current.ticket;
    let last = C.recent.at(-1);
    const valid = () => turn === conversation && WW.story.current?.ticket === ticket &&
      socialWindow() === key && C.recent.at(-1) === last && !group.some(missing);
    async function say(pos) {
      const [name, text, react] = group[pos];
      const more = pos + 1 < group.length;
      if (!await socialLine({name, text, react}, valid, more ? 0 : 1)) return;
      last = C.recent.at(-1);
      if (more) later(rand(4400, 7600), () => say(pos + 1));
    }
    say(0);
  }
  function startChatter() {
    stopChatter(); trackGames();
    const loop = () => {
      chatterTimer = setTimeout(loop, rand(6000, 10000));
      const key = socialWindow();
      if (!key || now() < nextTalk || now() - (C.recent.at(-1)?.at || 0) < 12500) return;
      if (key === 'archive' || key === 'firstStudy') arcs();
      exchange(key);
    };
    chatterTimer = setTimeout(loop, rand(8000, 14000));
  }
  // 小游戏真实的结果（bus 'games:end' {kind, result, reason}）→ 事实，随每次请求发给模型（api.js 合进 facts）。
  // 没有的事模型不许说：没玩过就是没玩过
  const GAME_NAME = { diff: '找不同', bixian: '请笔仙', hanky: '丢手绢', muto: '一二三木头人', focus: '专注力训练' };
  const GAME_FACTS = [];
  // 怎么输、怎么赢的（games/*.js 的 reason）：她是对面那个人，谁输谁赢、怎么输的，一个字都不能说反
  const GAME_HOW = {
    muto: { moved: '你回头的时候他动了，被你看见了，他输了，你赢了', still: '你回头的时候他一次都没动，他赢了，你输了' },
    hanky: { caught: '手绢丢在他身后，他没回头，被抓住了，他输了', turned: '手绢丢在他身后，他回头了，没被抓住，他赢了' },
    focus: { done: '他一直盯到最后，他赢了', timeout: '时间到了他没盯住，他输了' },
    bixian: { letgo: '他中途松手了，他输了', stayed: '他一直没松手，到最后也没送走，笔停在纸上指着他，没有输赢' },
    diff: { timeout: '时间到了他没找全，他输了', quiet: '他找到了不一样的地方，他赢了', scare: '他找到了不一样的地方，他赢了' },
  };
  function trackGames() {
    const b = bus(); if (!b?.on || trackGames.on) return; trackGames.on = true;
    b.on('games:end', (e) => {
      const g = GAME_NAME[e?.kind]; if (!g) return;
      const r = e?.result, why = e?.reason || e?.detail?.why || '';
      if (e?.detail && (e.detail.error || e.detail.silent || e.detail.busy || e.detail.unavailable || e.detail.unknown)) return;   // 根本没弹出来
      let f = '';
      const how = GAME_HOW[e.kind]?.[why];
      if (r === 'win') f = `他跟你玩了${g}：${how || '他赢了，你输了'}`;
      else if (r === 'lose') f = `他跟你玩了${g}：${how || '他输了，你赢了'}`;
      else if (how) f = `他跟你玩了${g}：${how}`;
      else if (why === 'ignored') f = `${g}弹出来了，他没点开始，没玩`;
      else if (why === 'button' || why === 'esc') f = `${g}他点开又关了，没玩完，没有输赢`;
      if (!f) return;
      GAME_FACTS.push({ f, at: now() }); if (GAME_FACTS.length > 5) GAME_FACTS.shift();
    });
  }
  function gameFacts() {
    trackGames();
    const t = now(), ago = (ms) => (ms < 30000 ? '刚刚' : ms < 180000 ? '刚才' : ms < 900000 ? '十几分钟前' : '早些时候');
    return GAME_FACTS.map((x) => `${x.f}（${ago(t - x.at)}）`);
  }
  // 芝士焗饭的外卖、小满的进度：代码说到哪一步，模型就只能写到哪一步
  const ARC = { xm: 1, xmAt: now() - 6 * 60000 };
  const XM = ['在做第3套，快做完了', '第3套刚做完，在歇会儿', '在做第4套，刚开始', '第4套做完了，在对答案，今天不写新的了'];
  function arcs() {
    const d = WW.director; if (!d) return;
    const t = now();
    if (ARC.xm === 1 && t - ARC.xmAt > 4 * 60000) { ARC.xm = 2; ARC.xmAt = t; }
    d.xiaomanNow = XM[ARC.xm];
  }
  // 27 隔很久才发一个句号，夜航也不会连着嗯
  const GAP = { '27': 150000, '夜航': 40000, '小满': 30000, '芝士焗饭': 12000 };
  function rateOk(name, reply = false) {
    // 她刚报过进度，寞寞问她一句，她可以接着答。夜航和 27 仍旧很少说话。
    const gap = reply && ['小满','芝士焗饭','寞寞'].includes(name) ? 6500 : GAP[name] || 10000;
    return now() - (C.lastSaid[name] || 0) >= gap;
  }
  // 只管模型写的：限频、别再欢迎、别讲功能、小满不报题号
  function modelOk(l) {
    const tx = l.text || '';
    {
      if (!rateOk(l.name)) return false;
      // 新人进来已经欢迎过了，一分半之内别再来一轮
      if (C.welcomedAt && now() - C.welcomedAt < 90000 && /欢迎|你好|新人|新面孔|新来|坐[，, ]?|一起(写|学|挂)/.test(tx)) return false;
      // 别给新人讲功能
      if (/提问箱|回放/.test(tx)) return false;
      // 小满的进度只走写好的那条线，模型写的带题号、套数的不要
      if (l.name === '小满' && /第?\s*[\d一二三四五六七八九十]+\s*(题|套)/.test(tx)) return false;
    }
    return true;
  }
  // 剧情状态：谁发都一样（模型、剧本、导演的拍子）。说得通才放，放了就往前推进
  function arcOk(name, tx) {
    tx = String(tx || '');
    if (name === '芝士焗饭') {
      // 芝士借拿外卖离场的那句由第三幕导演发。聊天不提前报告外卖到了。
      if (/吃完|吃饱|在吃|好吃|开吃|吃上了|外卖.{0,4}(到了|来了|到楼下)|取外卖|拿外卖|下楼拿/.test(tx)) return false;
      if (/就剩.{0,4}(结论|最后)|报告(快)?(写完|交)了|报告写完/.test(tx)) return false;
    }
    if (name === '小满') {
      const m = tx.match(/第\s*(\d)\s*套/);
      if (m) {
        const n = +m[1];
        if (n === 5 && ARC.xm >= 2 && /明天|下次|改天/.test(tx)) return true;
        if (n < 3 || n > 4) return false;
        if (n === 3 && /做完|写完|结束/.test(tx)) { if (ARC.xm >= 1) return false; ARC.xm = 1; ARC.xmAt = now(); }
        if (n === 4 && ARC.xm < 1) return false;
        if (n === 4 && /做完|写完|结束/.test(tx)) { ARC.xm = 3; return true; }
        if (n === 4 && ARC.xm >= 3) return false;
        if (n === 4) ARC.xm = 2;
      } else if (ARC.xm >= 3 && /第?\s*\d+\s*题|选择|填空|大题|开始写|跳过/.test(tx)) {
        return false;                                   // 套题做完了，不会再报写到哪一题
      }
    }
    return true;
  }
  C.arcs = ARC;

  function stopChatter() { conversation++; if (chatterTimer) clearTimeout(chatterTimer); chatterTimer = null; }

  // 某人不再说话：名字变灰；过一会儿又亮「观看中」，但再也不说
  function silence(user, relightMs = 40000) {
    C.silent.add(user);
    ui()?.viewers?.setState(user, 'grey');
    later(relightMs, () => ui()?.viewers?.setState(user, 'watching'));
  }

  // ---------- 第四段：人群议论你（模型写；拿不到就返回空，导演用自己的池子） ----------
  // 只发：名字、宿舍/家里、你发出去的弹幕、你刚才做了什么（只有是/否）。删掉的草稿一个字都不发
  const CROWD = { buf: [], used: [], inflight: null, askedAt: 0, sig: '', memeOf: new Map() };
  function crowdFlags(ctx = {}) {
    const d = WW.director || {}, st = d.st || {}, n = now();
    // 发出去的那一下输入框也会清空：清空离发送不到 1.5 秒的不算删
    const del = d.draftDelAt || 0;
    const f = {
      deleted: n - del < 8000 && Math.abs(del - (C.lastSend || 0)) > 1500,
      away: n - (d.backAt || 0) < 8000,
      typing: !!d.inputValue && n - (d.inputAt || 0) < 3000,
      mouse: n - (d.mouseOutAt || 0) < 6000,
      idle: n - (d.lastActivity || n) > 20000,
      dots: /^[.。…]+$/.test(st.lastMsg || '') && n - (d.lastSaidAt || 0) < 10000,
      quiet: !!d.lastSaidAt && n - d.lastSaidAt > 45000,
    };
    for (const k of Object.keys(f)) if (typeof ctx[k] === 'boolean') f[k] = ctx[k];
    return f;
  }
  function fetchCrowd(ctx = {}) {
    if (CROWD.inflight) return CROWD.inflight;
    const st = WW.director?.st || {}, name = st.name || '';
    const n0 = now();
    const msgs = (st.msgs || []).slice(-6).filter((m) => factFree('msg:' + normLine(m.text), n0)).map((m, i) => ({ id: 'm' + i, user: name, text: String(m.text || ''), self: true }));
    const place = st.place && factFree('place', n0) ? st.place : '';
    CROWD.askedAt = now();
    CROWD.inflight = Promise.resolve(WW.api?.turn?.('crowd', 'crowd', { name, place, msgs, flags: crowdFlags(ctx), seen: SAID.crowdRaw.slice(-24), stage: st.stage || 0 }, 9500))
      .then((j) => {
        if (!(j && j.ok && Array.isArray(j.lines))) return [];
        j.lines.forEach((l, i) => { if (j.memes?.[i]) CROWD.memeOf.set(l, j.memes[i]); });
        while (CROWD.memeOf.size > 60) CROWD.memeOf.delete(CROWD.memeOf.keys().next().value);   // 刷出来的时候再记（crowdMark）
        return j.lines.filter((l) => typeof l === 'string' && l && [...l].length <= 12);
      })
      .catch(() => [])
      .then((ls) => { CROWD.inflight = null; return ls; });
    return CROWD.inflight;
  }
  function crowdUse(t) { CROWD.used.push(t); if (CROWD.used.length > 40) CROWD.used.shift(); crowdMark(t); factUse(t); }
  // 他刚发了一条：缓存里说他“又删了”“不敢发”“在打字”的那些作废
  function crowdOnSend() { CROWD.buf = CROWD.buf.filter((x) => !/删|不敢发|没发|打字|打了又/.test(x.text)); }
  // 一批 3–6 条（≤12 字），按你刚才的举动和你说过的话写。失败 → []
  async function crowdLines(ctx = {}) {
    const ls = [];
    for (const l of await fetchCrowd(ctx)) if (!crowdSeen(l) && factOk(l)) { ls.push(l); crowdUse(l); }
    return ls;
  }
  // 同步：从缓存里拿一条（15 秒内写的），不够了就在后台再要一批；你一有新举动，新的一批排到最前面。没有 → null
  function crowdNext(ctx = {}) {
    const n = now();
    CROWD.buf = CROWD.buf.filter((x) => n - x.at < 15000);
    const f = crowdFlags(ctx), sig = Object.keys(f).filter((k) => f[k]).join(',');
    const changed = !!sig && sig !== CROWD.sig;
    if (!CROWD.inflight && (CROWD.buf.length < 2 || changed) && n - CROWD.askedAt > (changed ? 2500 : 6000)) {
      CROWD.sig = sig;
      fetchCrowd(ctx).then((ls) => {
        // 同一批里也去重（模型一批里常有两句只差一个字）
        const t = now(), fresh = ls.filter((l, i) => !crowdSeen(l) && !CROWD.buf.some((x) => nearDup(normLine(x.text), normLine(l))) && !ls.slice(0, i).some((y) => nearDup(normLine(y), normLine(l)))).map((text) => ({ text, at: t }));
        CROWD.buf = changed ? fresh.concat(CROWD.buf) : CROWD.buf.concat(fresh);
      });
    }
    let it = CROWD.buf.shift();
    while (it && (crowdSeen(it.text) || !factOk(it.text))) it = CROWD.buf.shift();     // 缓存期间别处刚刷过差不多的，或者那件事刚提过
    if (!it) return null;
    crowdUse(it.text);
    return it.text;
  }

  // ---------- 回声：从你发出去的弹幕里挑最像你本人的一句（≤12 字），便利贴和高潮用 ----------
  const CB = { key: '', line: null, p: null };
  const ZAIMA_RX = /^(在吗|在嘛|在么|在不在|在[？?]|zaima|我在)[。.!！?？~～…]*$/i;
  function callbackLine() {
    const d = WW.director || {}, st = d.st || {};
    const ok = (t) => t && [...t.trim()].length >= 2 && !ZAIMA_RX.test(t.trim()) && (!d.usableLine || d.usableLine(t));
    const msgs = (st.msgs || []).map((m) => String(m.text || '')).filter((t) => ok(t)).slice(-14);
    if (!msgs.length) return Promise.resolve(null);
    const key = msgs.length + '|' + msgs[msgs.length - 1];
    if (CB.key === key) return Promise.resolve(CB.line);
    if (CB.p) return CB.p;
    const name = st.name || '';
    CB.p = Promise.resolve(WW.api?.turn?.('callback', 'callback', { name, msgs: msgs.map((text, i) => ({ id: 'm' + i, user: name, text, self: true })) }, 6000))
      .then((j) => (j && j.ok && typeof j.line === 'string' && j.line ? j.line : localCallback(msgs)))
      .catch(() => localCallback(msgs))
      .then((l) => { CB.key = key; CB.line = l || null; CB.p = null; return CB.line; });
    return CB.p;
  }
  function localCallback(msgs) {
    const score = (t) => (/我/.test(t) ? 2 : 0) + (/宿舍|寝室|家里|房间|一个人|室友|妈|爸|对象/.test(t) ? 3 : 0) + (/怕|吓|累|困|难过|烦|慌|冷|饿|哭|睡不着/.test(t) ? 3 : 0)
      + (/考研|期末|高数|英语|作业|挂科|论文|上班|加班/.test(t) ? 2 : 0) - (/[？?]$|主播|寞寞/.test(t) ? 3 : 0);
    const c = msgs.map((t) => t.trim().replace(/[。.!！~～…，,\s]+$/, '')).filter((t) => [...t].length >= 2 && [...t].length <= 12);
    c.sort((a, b) => score(b) - score(a));
    return c.length && score(c[0]) > 0 ? c[0] : null;
  }

  // ---------- 历史（往上翻） ----------
  function initialHistory() {
    const start = WW.clock.streamStart;
    const elapsed = (now() - start) / 1000;
    const today = (C.data.scrollback.today || []).filter((l) => l.t <= elapsed).map((l) => histMsg(l, new Date(start + l.t * 1000)));
    return today;
  }
  function histMsg(l, time) {
    if (l.kind === 'recall') return { kind: 'recall', user: l.user, text: `${l.user} 撤回了一条消息`, time };
    if (l.kind === 'system') return { kind: 'system', text: l.text, time };
    return msgOf(l.user, l.text, { time, kind: l.kind === 'her' || isHerName(l.user) ? 'her' : 'viewer' });
  }
  // 历史分页：先是今天进来之前的，然后一段段往前（每段一个日期分隔）
  function historyProvider() {
    const today = initialHistory();
    const shown = 30;
    const segs = [];
    if (today.length > shown) segs.push({ msgs: today.slice(0, today.length - shown) });
    for (const p of (C.data.scrollback.past || [])) {
      const d = WW.clock.dayDate(p.day);
      segs.push({ sep: WW.clock.fmtDate(d, d.getFullYear() !== new Date().getFullYear()), msgs: (p.lines || []).map((l) => {
        const [hh, mm] = String(l.time || '21:00').split(':').map(Number);
        const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh || 21, mm || 0);
        return histMsg(l, t);
      }) });
    }
    let i = 0;
    return async () => {
      if (i >= segs.length) return { msgs: [], cursor: null, end: true };
      const s = segs[i++];
      return { msgs: s.msgs, sep: s.sep, cursor: i };
    };
  }

  try { trackScene(); trackLadder(); } catch (e) { /* bus 还没有：第一次 beat 时再挂 */ }
  { let n = 0; const re = () => { try { trackScene(); trackLadder(); } catch (e) { /* ignore */ } if (!trackScene.on && ++n < 40) setTimeout(re, 500); }; setTimeout(re, 0); }   // 剧本拍子的开始要听得到
  WW.chat = Object.assign(C, {
    show, system, send, respond, herType, viewerSays, recall, silence, socialWindow, socialLine, present, rateOk, spectate, startChatter, stopChatter,
    roomView, publicRows, aliveList, later, lastOpeners, initialHistory, historyProvider, line, fill, canSpeak,
    crowdLines, crowdNext, crowdTake, crowdSeen, quietRoom, scriptOn, scriptHeld, isSticker, callbackLine, uncannyOk, reactNow,
    clearTimers() { for (const t of timers) vClear(t); timers.clear(); },
    bumpEpoch() { C.epoch++; C.queue.length = 0; },
  });
})(window);
