// 弹幕引擎：玩家发言的校验、她怎么回（像人一样打字）、常驻观众的闲聊、往上翻的历史。
// 剧情上的变化（谁不说话了、她开始像你）由 director 通过 WW.chat.* 控制。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const bus = () => WW.bus, ui = () => WW.ui, store = () => WW.store;
  const now = () => Date.now();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // 排着的剧情台词（later）只数「页面看得见的时间」：切出去就停在原地，回来接着数（用户 2026-12-09，docs/v5-ending-v2.md §0）。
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
    mimic: false,             // 第四段起，她的话用你的口气
    muted: false,             // 高潮以后她不再回
    chatterOn: true,
    typoAt: 0,
  };

  const isHerName = (u) => u === '寞寞' || u === '雾雾';

  // ---------- 显示 ----------
  function msgOf(user, text, extra = {}) {
    const her = isHerName(user);
    return Object.assign({
      user, text, time: new Date(),
      kind: her ? 'her' : 'viewer',
      color: C.colors[user] || extra.color,
      badge: C.levels[user] ? '雾里 Lv.' + C.levels[user] : undefined,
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
    s = s.replace(/([\u4e00-\u9fff])\s*,\s*(?=[\u4e00-\u9fff])/g, '$1，')
         .replace(/([\u4e00-\u9fff]{2}) +(?=[\u4e00-\u9fff]{2})/g, '$1，')
         .replace(/([\u4e00-\u9fff]) +(?=[\u4e00-\u9fff]{3})/g, '$1，')
         .replace(/。+$/g, '')
         .replace(/ {2,}/g, ' ')
         .trim();
    return (atPrefix + s).trim();
  }
  C.chatty = chatty;
  // 观众的话一条一条来（用户 2026-12-09：「弹幕出现的太快了」）：两条观众发言之间隔 1.5–3 秒，排不上的往后推；
  // 推出去 9 秒还排不上的就不要了。她、你自己、平台、照片、高潮、刷屏（C.burstUntil / extra.now）不排。
  C.paceAt = 0; C.burstUntil = 0;
  function paceDelay(user, extra) {
    if (extra.self || extra.now || isHerName(user)) return 0;
    if (extra.kind && extra.kind !== 'viewer') return 0;
    if (WW.climax?.running || C.burstUntil > now()) return 0;
    const t = now(), at = Math.max(t, C.paceAt);
    if (at - t > 9000) return -1;
    C.paceAt = at + rand(1500, 3000);
    return at - t;
  }
  function show(user, text, extra = {}) {
    if (!extra.self && typeof text === 'string' && !extra.raw2) text = chatty(text, extra);
    const d = paceDelay(user, extra);
    if (d < 0) return null;
    if (d > 120) { const ep = C.epoch; later(d, () => { if (ep !== C.epoch || WW.climax?.running || WW.director?.st?.ended || C.silent.has(user)) return; show(user, text, Object.assign({}, extra, { now: true })); }); return null; }
    if (extra.now) { extra = Object.assign({}, extra); delete extra.now; }
    // 她打出你以前说过的一句（便利贴、电脑念的、高潮里）：要让人看出是在学你，不是乱说（blind3 #5）
    const echoSrc = isHerName(user) && !extra.self && typeof text === 'string' ? echoOf(text) : null;
    if (echoSrc && (WW.director?.st?.stage || 0) >= 4 && !extra.time && echoSrc.at) extra = Object.assign({}, extra, { time: new Date(echoSrc.at) });   // 第四段：时间也是你说那句的时间
    const m = msgOf(user, text, extra);
    const id = ui()?.chat?.push(m);
    // 平时也偶尔有弹幕飘过画面（用户：「别的地方偶尔也要出现弹幕」）：观众的话三成左右同时飘一条，最密 4 秒一条
    if (id != null && !isHerName(user) && !extra.self && m.kind === 'viewer' && !WW.climax?.running && !WW.director?.st?.ended
        && now() - (C.dmAt || 0) > 4000 && Math.random() < 0.32) { C.dmAt = now(); try { ui()?.live?.danmaku?.push?.(text, {}); } catch (e) { /* ignore */ } }
    const rec = { id, user, text, self: !!extra.self, her: isHerName(user), at: now() };
    C.recent.push(rec); if (C.recent.length > 40) C.recent.shift();
    if (!rec.self) { shownPush(text); WW.memes?.note?.(text); }   // 谁刷了梗（她、常驻观众、人群）：梗百科记下，接下来 90 秒有人接梗认得出
    if (rec.her) C.herLog.push(rec.at);
    if (!rec.self && atsMe(text)) C.atMe = { user, at: rec.at, her: rec.her, q: ASK_RX.test(text) || /还是/.test(text) };
    if (!extra.self && !extra.silentPing) bus().emit('chat:arrived', rec);
    if (id != null && !rec.self) ledgerSeen(user, typeof text === 'string' ? text : '');
    if (id != null && echoSrc) frameEcho(echoSrc);
    return id;
  }
  // 她这句是不是你以前说过的原话（4 个字以上；刚发的那句不算，挨着就看得出她在学你）
  function echoOf(text) {
    const k = normLine(text); if ([...k].length < 4) return null;
    const t = now(), mine = C.recent.filter((r) => r.self), lastMine = mine[mine.length - 1];
    for (let i = mine.length - 1; i >= 0; i--) {
      const r = mine[i];
      if (r === lastMine && t - r.at < 25000) continue;
      if (normLine(r.text) === k) return { text: r.text, at: r.at };
    }
    for (const m of (WW.director?.st?.msgs || []).slice().reverse()) if (t - (m.at || 0) > 25000 && normLine(m.text) === k) return { text: m.text, at: m.at };
    return null;
  }
  // 有人看出来了：常驻打个问号、说一句「这不是他说过的吗」；人群在就人群说；吓人的那一下里先不说，过了再说
  function frameEcho(src) {
    const go = (n) => {
      const d = WW.director, nm = d?.st?.name || '';
      if (WW.climax?.running || d?.st?.ended || C.muted) return;
      if (d?.peakQuiet?.() || d?.herStaring || (C.uncannyUntil || 0) > now()) { if (n < 12) later(2500, () => go(n + 1)); return; }
      if (d?.crowdOn && d.crowdSay) { d.crowdSay(pick(['这句不是他刚才说的吗', '她在学他说话', '这不是他发过的吗']), true); return; }
      const who = ['芝士焗饭', '小满'].filter((u) => !C.silent.has(u));
      if (!who.length) return;
      const u = pick(who);
      viewerSays(u, u === '小满' ? '？' : '?', { now: true });
      later(rand(1800, 2600), () => viewerSays(u, pick([`这不是@${nm}说过的吗`, `这句不是${nm}发的吗`]), { now: true }));
    };
    void src;
    later(rand(1800, 2800), () => go(0));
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
  function addressee(text) {
    const t = String(text || '');
    const m = t.match(/[@＠]\s*([^\s@＠：:，,。！？!?]{1,16})/);
    if (m) {
      const nm = m[1];
      if (/^(寞寞|雾雾|主播)/.test(nm)) return '寞寞';
      const known = [...new Set(C.recent.filter((r) => !r.self).map((r) => r.user))].concat(C.regulars || [], ghostNames(), GONE);
      const hit = known.filter((u) => u && nm.startsWith(u)).sort((a, b) => b.length - a.length)[0];
      if (hit) return hit;
      return nm;                // @了一个不在弹幕记录里的人（导演直接推上去的路人、会员名单里的人）：也是别人，不是她
    }
    if (/寞寞|雾雾|主播/.test(t)) return '寞寞';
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

  // 没发出去的字（删掉的弹幕、取名草稿、被拒的名字、删掉的提问）她可能会在屏幕上打出来，但这些字不离开设备：
  // 含有它们的弹幕不发给后端
  function privateBits() {
    const st = WW.director?.st || {}, name = st.name || '';
    const out = [...(st.deletedDrafts || [])];
    for (const t of st.nickDrafts || []) if (t && t !== name && !name.includes(t)) out.push(t);
    try { for (const r of WW.nickname?.rejected?.(localStorage) || []) if (r?.name && r.name !== name) out.push(r.name); } catch (e) { /* ignore */ }
    if (st.qbox?.deleted) out.push(st.qbox.deleted);
    return out.map((t) => String(t || '').trim()).filter((t) => [...t].length >= 2);
  }
  // 玩梗的弹幕（导演 onChuan 发 bus 'story:chuan'）：发给模型时标 chuan，模型看不到内容、也不接（只许她玩梗，§11.3）。
  // 紧跟在后面、只在聊这个梗的几条（「没听过」「专也要考试」）也不发，免得模型顺着聊下去
  const CHUAN = [];
  const MEME_TALK_RX = /(什么|啥)梗|没听过|这个梗|梗的意思|听不懂|什么意思|啥意思/;
  function trackChuan() {
    const b = bus(); if (!b?.on || trackChuan.on) return; trackChuan.on = true;
    b.on('story:chuan', (e) => { const t = String(e?.text || '').trim(); if (t) { CHUAN.push({ text: t, at: now() }); if (CHUAN.length > 20) CHUAN.shift(); } });
  }
  function isChuan(text, at) { const t = String(text || '').trim(); return CHUAN.some((c) => c.text === t && Math.abs(c.at - (at || c.at)) < 600000); }
  function memeTalk(text, meme) {
    if (MEME_TALK_RX.test(text)) return true;
    const own = (x) => new Set([...String(x || '')].filter((c) => /[\u4e00-\u9fff]/.test(c) && !STOP_CH.has(c) && c !== '梗'));
    const a = own(text), b = own(meme);
    for (const c of a) if (b.has(c)) return true;
    return false;
  }
  function recentForApi(n = 12) {
    trackChuan();
    const priv = privateBits(), out = [];
    let after = null;
    for (const r of C.recent) {
      if (!r.self && priv.some((x) => String(r.text || '').includes(x))) continue;
      const line = { id: String(r.id ?? ''), user: r.user, text: r.text, self: r.self };
      if (r.self && isChuan(r.text, r.at)) { after = { text: r.text, at: r.at, left: 3 }; out.push(Object.assign(line, { chuan: true })); continue; }
      if (after && after.left > 0 && r.at - after.at < 45000) {
        after.left--;
        if (memeTalk(r.text, after.text)) continue;
      }
      out.push(line);
    }
    return out.slice(-n);
  }

  // ---------- 她打字 ----------
  // 每秒 4–6 个字；长句停顿；偶尔犹豫（输入中亮了又灭）；八条里大约一条打错字，下一条补「*正确的字」
  const TYPOS = [['数学', '数血'], ['做完', '做玩'], ['在吗', '在嘛'], ['休息', '休xi'], ['困了', '捆了'], ['喝水', '和水'], ['题目', '提目'], ['一会儿', '一回儿'], ['晚安', '完安'], ['这道', '这到'], ['好像', '好想'], ['再看', '在看']];
  function typoOf(text) {
    // 打错了：要么把那个词重发一遍，要么懒得改（不用英文聊天里的「*」）
    for (const [ok, bad] of TYPOS) if (text.includes(ok)) return { bad: text.replace(ok, bad), fix: Math.random() < 0.4 ? null : ok };
    return null;
  }
  function diffChar(ok, bad) { for (let i = 0; i < ok.length; i++) if (ok[i] !== bad[i]) return ok[i]; return ok; }

  async function typingHold(max = 4000) {
    const d = WW.director; if (!d) return;
    const t0 = now();
    while (now() - t0 < max && d.inputValue && now() - (d.inputAt || 0) < 2000) await sleep(250);
  }
  async function herType(text, opts = {}) {
    if (!text) return;
    const ep = C.epoch;
    const len = [...text].length;
    const ms = opts.typingMs || Math.max(900, (len / rand(4, 6)) * 1000 + rand(300, 900));
    const stage = WW.stage;
    const body = !opts.noBody;                // noBody：字自己出来，她的手不在键盘上（异样用）
    if (opts.glance !== false && !gazeHeld()) stage?.gaze?.('monitor');
    await sleep(rand(250, 600));
    if (body) { stage?.typing?.(true); if (!stage) WW.audio?.typing?.(true); }
    if (opts.hesitate) {
      ui()?.chat?.typing(true); await sleep(rand(700, 1400)); ui()?.chat?.typing(false);
      stage?.typing?.(false); if (!stage) WW.audio?.typing?.(false);
      await sleep(rand(900, 2200));
      if (ep !== C.epoch) return;
      stage?.typing?.(true); if (!stage) WW.audio?.typing?.(true);
    }
    ui()?.chat?.typing(true);
    await sleep(ms);
    // 你正打着字：她这句等你发完再出（不然她的话出现在你那句上面，像先回了你还没说的话；blind3 #14）
    if (!opts.force && !opts.climax) await typingHold();
    ui()?.chat?.typing(false);
    if (body) { stage?.typing?.(false); if (!stage) WW.audio?.typing?.(false); }
    if (ep !== C.epoch && !opts.force) return;
    if (WW.climax?.running && !opts.climax) return;      // 高潮有自己的编排：别的地方排着的她的话一律不出
    let out = C.mimic && !opts.raw ? WW.style.like(text) : text;
    if (C.mimic && !opts.raw && WW.director?.distort) out = WW.director.distort(out);
    // 第四段：她的消息时间戳，有时和你上一条在同一秒
    if (C.mimic && !opts.extra?.time && Math.random() < 0.4) { const me = [...C.recent].reverse().find((r) => r.self); if (me) opts = Object.assign({}, opts, { extra: Object.assign({}, opts.extra || {}, { time: new Date(me.at) }) }); }
    // 打错字（不在模仿期、不在原话里）
    let fix = null;
    C.herCount = (C.herCount || 0) + 1;
    if (!opts.raw && !C.mimic && C.herCount > 3 && now() - C.typoAt > 60000 && Math.random() < 0.13) {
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
    if ([...t].length > 40) return { ok: false, notice: '最多40个字' };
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

  // 本地词表没拦住、模型判出来的骂人：交给导演的冒犯阶梯（它自己计数、删消息、同一条只算一次）
  function onModelInsult(rec) { WW.director?.onInsult?.(rec?.id, rec?.text); }

  // 返回 true 表示消息发出去了
  function send(text, name) {
    const v = validate(text);
    if (!v.ok) { if (v.notice) ui()?.chat?.notice(v.notice); return false; }
    // 骂人的话照样发出去，由导演走「冒犯阶梯」（删掉、盯着你……），这里不再自己拦（会吃掉阶梯的前两级）
    if (profane(v.text)) { const n = (store().get('insults', 0) || 0) + 1; store().set('insults', n); }
    C.lastSend = now(); C.lastSendText = v.text; crowdOnSend();
    const id = show(name, v.text, { self: true, kind: 'viewer' });
    const rec = C.recent[C.recent.length - 1];
    const to = addressee(v.text);
    if (to && !isHerName(to)) { rec.to = to; C.atMe = null; }       // 回过了：下一句不再默认是回他
    if (isHerName(to)) rec.toHer = true;
    // 点的是快捷回复（回答她或常驻的问题）：导演不拿它当梗去猜
    if (OPT.text === v.text && now() - OPT.at < 3000) rec.option = true;
    ledgerOpen(rec);
    { const sk = scriptOn(); if (sk) rec.scr = sk; }               // 剧本正在演的时候发的：她不闲聊（导演和 beat 都看这个）
    bus().emit('player:said', { id, text: v.text, rec, to: rec.to || '' });
    return true;
  }
  const OPT = { text: '', at: 0 };
  try { WW.bus?.on?.('chat:send', (p) => { if (p && p.option) { OPT.text = String(p.text || '').trim(); OPT.at = now(); } }); } catch (e) { /* ignore */ }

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
    b.on('story:chuan', mark('meme/chuan ladder'));
    b.on('story:memeGuess', mark('meme ladder'));
    b.on('story:insult', mark('insult ladder'));
  }
  function exemptWhy(e) {
    const d = WW.director, st = d?.st || {};
    if (WW.climax?.running) return 'climax: the scripted minute, nobody answers';
    if (st.ended || C.muted) return 'stream over';
    if (e.rec?.scr) return 'scripted (' + e.rec.scr + '): she stays in the scene';
    if ((st.stage || 0) <= 1 && !(st.said || {}).zaima) return 'zaima gate: before 在吗 only 在吗 counts';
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
    why(e, 'fallback (' + (e.routed || 'not routed') + (e.note ? ': ' + e.note : '') + ')');
    fallbackNow(e);
  }
  // 兜底：她用写好的、对得上话题的一句回（不在座位上就字自己出来）
  async function fallbackNow(e) {
    e.fb = true;
    for (let k = 0; k < 60 && WW.director?.peakQuiet?.(); k++) await vsleep(500);
    if (e.done || e.replying || WW.climax?.running || C.muted) return;
    { const sk = e.rec?.scr || scriptOn(); if (sk) { scriptHeld(e, sk); return; } }
    const away = herAway();
    const ln = plainReply(e.text, ASK_RX.test(e.text));
    const id = await herType(ln, Object.assign({ typingMs: replyMs(ln) }, away ? { noBody: true, glance: false } : {}));
    if (id != null) ledgerDone(e, 'fallback');
  }

  // ---------- 她的回复要知道刚才发生了什么（第几段、刚演过的拍子、他做过什么）：只发 key 和数字，字在后端 ----------
  const SCN = { ev: [], acts: new Map(), peakAt: 0, hidAt: 0 };
  function trackScene() {
    const b = bus(); if (!b?.on || trackScene.on) return; trackScene.on = true;
    const add = (k) => { if (!k) return; SCN.ev = SCN.ev.filter((x) => x.k !== k); SCN.ev.push({ k, at: now() }); if (SCN.ev.length > 10) SCN.ev.shift(); };
    const act = (k, n) => { const a = SCN.acts.get(k) || { n: 0, at: 0 }; a.n = n || a.n + 1; a.at = now(); SCN.acts.set(k, a); };
    b.on('story:beat', (p) => { if (p?.on && p.key) add(p.key); if (p?.key && p.key in SCRIPT_TAIL) SCR.set(p.key, p.on ? Infinity : now() + SCRIPT_TAIL[p.key]); });
    b.on('story:peak', (p) => { if (p?.on) { SCN.peakAt = now(); if (p.key) add(p.key); } SCR.set('peak:' + (p?.key || ''), p?.on ? Infinity : now() + 6000); });
    b.on('story:stare', () => add('stare'));
    b.on('voice:named', () => add('named'));
    b.on('story:zaima', () => add('zaima'));
    b.on('meta:shot', (p) => act('shot', +p?.n || 0));
    b.on('story:insult', () => act('insult'));
    b.on('story:chuan', () => act('meme'));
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
  function busyBody() { const S = WW.stage, d = WW.director; return !!(S?.phone?.holding || d?.herStaring || (S?.breakoutMode && S.breakoutMode !== 'none')); }
  // ---------- 剧本正在演：他说什么、发什么表情，她都不闲聊（用户 2026-12-09「这里剧情正在推进 还能接梗」）----------
  // 吓人的那一下（peakQuiet）、第四段那一串（人群贴图、芝士焗饭下楼、倒水、全静 → 机械音 → 敲门 → 我在你后面 → 拍肩 → 爬回来、别回头、第0001天）、高潮。
  // 拍子演完还留一小段：那口气还没缓过来。最多她留在戏里：不回，或者第四段起很偶尔一句「…」「嘘」
  const SCRIPT_TAIL = { crowd: 16000, '芝士焗饭:last': 8000, '夜航:last': 5000, waterGo: 6000, hushed: 8000, climb: 9000, rust2: 5000, 'photo:rain': 4000, '27:muted': 8000, day1: 10000 };
  const SCR = new Map();                     // key → until（演着的是 Infinity）；几段叠在一起也不互相盖掉
  function scriptOn() {
    try { trackScene(); } catch (e) { /* bus 还没有 */ }
    const d = WW.director, st = d?.st || {};
    if (WW.climax?.running || (d?.climaxQueued && !st.ended)) return 'climax';
    if (st.ended) return '';
    if (d?.peakOn || d?.peakQuiet?.()) return 'peak';
    if (d?.beatOn && d.beatOn in SCRIPT_TAIL) return d.beatOn;
    for (const [k, u] of SCR) { if (now() < u) return k; SCR.delete(k); }
    if ((st.stage || 0) >= 4 && d?.herAway) return 'away';
    if (d?.crowdLoud) return 'hushed';
    return '';
  }
  const SCRIPT_POOL = ['…', '嘘', '别出声'];
  function scriptHeld(x, key) {
    const e = x && x.rec ? x : ledgerOf(x);
    if (e && !e.done) { e.done = true; why(e, 'scripted (' + key + '): she stays in the scene'); }
    const stg = WW.director?.st?.stage || 0;
    C.scrSaid = C.scrSaid || new Set();
    if (stg < 4 || key === 'climax' || C.muted || C.scrSaid.has(key) || Math.random() > 0.3) return;
    C.scrSaid.add(key);
    (async () => {
      for (let k = 0; k < 150 && scriptOn(); k++) await vsleep(400);
      await vsleep(rand(2600, 5200));
      if (scriptOn() || C.muted || C.busy || WW.climax?.running) return;
      herType(pick(SCRIPT_POOL), Object.assign({ raw: true, typingMs: 900 }, herAway() ? { noBody: true, glance: false } : {}));
    })();
  }
  // 只发了表情（表情面板插进来的「[摸鱼]」）：第一二段可以照表情回一句；第三段起不拿表情的字面玩（「摸鱼摸到这儿来了」），第四段多半不理
  const STK_RX = /^(\s*\[[^\[\]\s]{1,4}\]\s*)+$/;
  const isSticker = (t) => STK_RX.test(String(t || '').trim());
  function plainReply(text, ask) {
    if (isSticker(text)) { const stg = WW.director?.st?.stage || 1; return stg >= 3 ? pick(['嗯', '…']) : pick(['嘿嘿', '收到了', '看到啦']); }
    return localReply(text) || genericReply(ask);
  }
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
      if (!told && es.length && now() - es[0].at > 6500) { told = true; noticeLine(phone ? 'phone' : WW.director?.herStaring ? 'stare' : 'busy'); }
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
  const LOCAL = [
    [/截图|截屏|截个图|录屏|拍照|拍一下|拍下来|别拍|不让拍/, ['别拍呀我不上镜', '拍了也是糊的'], ['拍不到的', '你拍的是你自己']],
    [/拜拜|再见|886|下次见/, ['说明天见就好了', '明天还来嘛'], ['明天还来嘛', '说明天见就好了']],
    [/在吗.{0,2}(是谁|谁)|叫在吗/, ['一个老观众'], ['一个老观众']],
    [/在吗/, ['大家进来都打个招呼呀', '问一句又不累'], ['你问了我就在了', '你已经问过了呀']],
    [/名字/, ['你进来的时候填了呀', '弹幕上挂着呢'], ['你告诉我的呀']],
    [/鬼|机器人|人工智能|真人|活人|不是人|是人吗|\bai\b|ai吗/i, ['我打字慢而已', '嗯？我是寞寞呀'], ['嗯？', '你觉得呢']],
    [/小林|868/, ['他考上研之后就不来了'], ['他还在列表里呀，就是不说话了']],
    [/27/, ['他老发一些吓人的', '别理他'], ['他老发一些吓人的']],
    [/橘子汽水/, ['好久没来了'], ['好久没来了']],
    [/(芝士焗饭|小满|夜航|他们|大家).{0,6}(去哪|哪去|不说话|走了|下线)/, ['睡了吧'], ['他们一直都在呀']],
    [/黑屏|黑了|卡了|卡住|定住|追踪|面捕|掉线/, ['网卡了吧', '面捕又掉了，老毛病'], ['你没在看嘛', '黑一下而已']],
    [/17|这题|什么题|啥题|哪题|哪道题|定积分|换元/, ['在做一套数学卷子后面那道积分大题', '一道积分题，上下限老算错'], ['一道积分题写了好久了', '从第一天就在写这题']],
    [/p的|p图|p过|ps的|这图|那张图|截的图|那张照片/i, ['又有人p我椅子', 'p得还挺像'], ['哪张', '我没看到']],
    [/椅子|身后|背后|后面|人影|黑影|墙角|门缝|窗户|站着|谁在/, ['灯开着呢，后面就一堵墙', '那是衣架挂着外套', '窗户反光吧'], ['后面没有人呀', '你也看见了啊', '别看那边']],
    [/声音|什么声|怪声|喉咙|呼吸|脚步|敲门/, ['雨声吧', '楼上吧'], ['你听见了啊']],
    [/别过来|不要过来|过来了|靠近|楼下|到我这|在我后面/, ['我坐在这儿哪过得去'], ['你也在看我呀'], ['我已经过来了', '快到了']],
    [/盯着|盯我|看我|看着我|眼睛/, ['我没盯你呀'], ['你也在看我呀']],
    [/弹窗|青少年|护眼/, ['平台老弹这个，我也关不掉'], ['平台老弹这个']],
    [/同桌/, ['同桌就是一起自习呀'], ['同桌就是一直陪着呀']],
    [/铁锈/, ['水管老了吧'], ['这次好喝']],
    [/麦/, ['不小心碰到麦了'], ['不小心碰到的']],
    [/考研|考什么|什么考试/, ['开播那会儿准备过考研', '现在就晚上坐着自习'], ['一直在这儿坐着呀']],
    [/在干嘛|在写什么|写啥|干啥|在做什么|在学什么/, ['在做一套数学卷子', '还在看第17题'], ['还在看第17题'], ['在等你']],
  ];
  function localReply(text) {
    const t = String(text || ''), stg = WW.director?.st?.stage || 1;
    for (const [rx, a, b, c] of LOCAL) if (rx.test(t)) return fill(pick(stg >= 4 && c ? c : stg >= 3 ? b : a));
    return '';
  }
  function genericReply(ask) {
    const stg = WW.director?.st?.stage || 1;
    if (stg >= 4) return pick(['嗯', '我知道', '嗯嗯']);
    if (stg >= 3) return pick(['嗯', '是吗', '你说']);
    return ask ? pick(['嗯？', '说不上来诶', '这个我也不知道']) : pick(['嗯嗯', '这样啊', '是吗', '嗯嗯看到了']);
  }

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
    } finally { C.busy = false; }
  }

  // 回你的那句：照常的手速，但长句最多三秒多一点（26 个字打六秒，你早以为她不理你了）
  function replyMs(t) { const n = [...String(t || '')].length; return Math.min(3400, Math.max(900, (n / rand(4.5, 6)) * 1000 + rand(300, 800))); }

  function lastOpeners() {
    return C.recent.filter((r) => r.her).slice(-3).map((r) => [...r.text].slice(0, 2).join(''));
  }

  const PLAYER_KEYS = new Set(['chat', 'must', 'first', 'goodbye', 'qbox']);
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
    // @ 回来的那个路人、「在吗」、小林、橘子汽水：谁都不接，她也不接。回来的号和「在吗」隔很久只回一个「在吗」，一局一次
    if (atOther && isGhost(toViewer)) {
      for (const e of es) { e.done = true; why(e, '@' + toViewer + ': nobody answers'); }
      if (toViewer !== '小林' && toViewer !== '橘子汽水') ghostEcho(toViewer);
      return;
    }
    // 剧本正在演（或者这句是演的时候发的）：她不闲聊，表情也不接
    const scr = PLAYER_KEYS.has(key) && !atOther ? (recs.map((r) => r.scr).find(Boolean) || scriptOn()) : '';
    if (scr) { for (const e of es) scriptHeld(e, scr); if (!es.length) scriptHeld(null, scr); return; }
    // 只发表情，第四段起：多半不理，偶尔平平一个字
    if (PLAYER_KEYS.has(key) && !atOther && recs.length && recs.every((r) => isSticker(r.text)) && (d?.st?.stage || 1) >= 4) {
      if (Math.random() < 0.65) { for (const e of es) { e.done = true; why(e, 'sticker at S4+: ignored'); } return; }
      await sleep(rand(1400, 2800));
      if (ep !== C.epoch || C.muted || scriptOn()) { for (const e of es) { e.done = true; why(e, 'sticker: scene started'); } return; }
      const id = await herType(pick(['嗯', '…']), Object.assign({ raw: true, typingMs: 800 }, herAway() ? { noBody: true, glance: false } : {}));
      if (id != null) ledgerDone(es, 'sticker (flat)');
      return;
    }
    const aboutHer = atOther && recs.some((r) => /寞寞|雾雾|主播|她/.test(r.text));   // @别人但说的是她：她只瞟一眼弹幕，不打字
    const player = PLAYER_KEYS.has(key);
    const direct = key === 'first' || key === 'must' || key === 'goodbye' || key === 'qbox' || (!toViewer && recs.some((r) => r.toHer || /寞寞|雾雾|主播|@/.test(r.text) || ASK_RX.test(r.text)));
    const reqKey = key === 'chat' ? (atOther ? 'chat' : direct ? 'must' : 'reply') : key;
    // 吓人的那一下进行中：先等它过去再问（回的话得知道刚才发生了什么）
    await peakWait(ep, es);
    if (ep !== C.epoch || C.muted) { for (const e of es) why(e, 'climax started'); return; }
    if (!gazeHeld() && !herAway()) WW.stage?.gaze?.('monitor');            // 先瞟一眼副屏
    const t0 = now();
    const kind = data.kind || 'chat';
    const lastText = String(recs[recs.length - 1]?.text || '').trim();
    const mk = () => {
      const p = Object.assign({
        name: d?.st?.name || '', reading: d?.st?.reading || '',
        msgs: recs.map((r) => ({ id: String(r.id ?? ''), user: r.user, text: r.text, self: true, to: r.to || '' })),
        to: toViewer,
        recent: recentForApi(), alive: aliveList(), facts: store().get('facts', []),
        must: player && !atOther, state: Object.assign({}, d?.liveState?.() || {}, sceneState()), last_openers: lastOpeners(),
        stage: d?.st?.stage || 0, uncanny_ok: kind === 'chat' && uncannyOk(),
      }, data);
      delete p.kind;
      // 本地梗百科没对上的普通弹幕：让后端顺手上网查一下这句是不是梗。问她自己、问直播间的事不查（「你是不是鬼」不是梗）
      if (kind === 'chat' && !atOther && (key === 'chat' || key === 'must') && !(direct && (recs.some((r) => r.toHer) || SITE_TOPIC.test(lastText)))
          && [...lastText].length >= 2 && [...lastText].length <= 30 && !WW.memes?.matchIn?.(lastText)) p.search = true;
      return p;
    };
    // 她刚顺嘴玩过的梗，他跟着说：也是他在玩梗（只有自己人能玩），不用问后端
    const herMeme = kind === 'chat' && !atOther && C.herMemes.find((m) => now() - m.at < 90000 && lastText.includes(m.t));
    if (herMeme && d?.onChuan) {
      const lr = recs[recs.length - 1];
      bus().emit('story:memeGuess', { text: lr.text, id: 'her:' + herMeme.t, via: 'echo' });
      for (const e of es) { e.done = true; why(e, 'meme ladder (echoed her meme)'); }
      d.onChuan(lr.id, lr.text, true);
      return;
    }
    const tmo = key === 'qbox' ? 11000 : 7500;
    const useUnifiedV6 = Boolean(
      kind === 'chat' && player && !atOther && lastText && WW.mogents && typeof WW.mogents.v6Step === 'function'
    );
    const activeWinTag = d?.eggWindow?.active
      ? 'egg_window'
      : d?.cheeseRescueWindow?.active
      ? 'tapping_crisis'
      : (WW.climax?.running && WW.climax?.phase === 'tablemate')
      ? 'tablemate_climax'
      : (WW.climax?.running && WW.climax?.phase === 'reconnect')
      ? 'reconnect_pen_window'
      : '';
    mark(es, 'api0');
    const turnP = WW.api.turn(kind, reqKey, mk(), tmo).catch(() => null);
    const v6P = useUnifiedV6
      ? WW.mogents.v6Step(
          {
            act: d?.st?.stage || 1,
            channel: 'public',
            text: lastText,
            window_tag: activeWinTag,
            player_name: d?.st?.name || '',
          },
          { autoApply: false, timeoutMs: 7000 },
        ).catch(() => null)
      : Promise.resolve(null);
    let [j, v6] = await Promise.all([turnP, v6P]);
    if (v6 && v6.ok) {
      const blockedByTurnLadder = Boolean(
        j && (j.safety || (j.insult && j.insult_conf >= 0.8) || j.harass === 'clear' || (j.meme && j.meme_conf >= 0.75))
      );
      if (!blockedByTurnLadder) {
        try { WW.mogents.applyOutcome(v6, lastText); } catch (_) { /* ignore */ }
        const isSilentStare = v6.decision === 'silent_stare' || v6.decision === 'tapping_uninterrupted_by_free_chat' || v6.decision === 'betrayal_27_muted';
        const baseBeat = (j && j.ok && j.beat) ? Object.assign({}, j.beat) : { viewers: [] };
        j = Object.assign({}, j || {}, {
          ok: true,
          ms: Math.max((j && j.ms) || 0, v6.ms || 0),
          v6_decision: v6.decision,
          beat: Object.assign(baseBeat, {
            reply: Array.isArray(v6.reply) ? v6.reply : [],
            react: isSilentStare ? 'none' : (baseBeat.react && baseBeat.react !== 'none' ? baseBeat.react : 'glance'),
            uncanny: v6.decision === 'silent_stare' ? 'stare' : (baseBeat.uncanny || 'none'),
            viewers: isSilentStare ? [] : (Array.isArray(baseBeat.viewers) ? baseBeat.viewers : []),
          }),
        });
        if (v6.decision === 'tapping_interrupted_rescue' && d?.cheeseRescueWindow?.active) {
          try { d.cheeseRescueWindow.rescue('hand_action'); } catch (_) { /* ignore */ }
        }
        if (activeWinTag === 'egg_window' && d?.eggWindow?.active && typeof d.eggWindow.onActionCompleted === 'function') {
          if (/^(perform_action:|fallback_M65:)/.test(String(v6.decision || ''))) {
            d.eggWindow.onActionCompleted(v6.motion_code || 'M65');
          }
        }
        if (v6.decision === 'betrayal_27_muted' && d?.st?.said) {
          d.st.said['27:muted'] = true;
          try { ui()?.dm?.setStatus?.('27', 'blocked'); } catch (_) { /* ignore */ }
        }
      }
    }
    mark(es, 'api1');
    if (ep !== C.epoch || C.muted) { for (const e of es) why(e, 'climax started'); return; }
    // 模型写的时候来了吓人的一下：它写的不知道这件事。等过去，再问一次
    if (WW.director?.peakOn || SCN.peakAt > t0) {
      await peakWait(ep, es);
      if (ep !== C.epoch || C.muted) return;
      const j2 = await WW.api.turn(kind, reqKey, mk(), tmo);
      if (j2) j = j2;
    }
    if (ep !== C.epoch || C.muted) return;
    // 等模型的时候剧本开演了：写好的那句不发
    { const sk = player && !atOther ? scriptOn() : ''; if (sk) { for (const e of es) scriptHeld(e, sk); return; } }
    if (!j) for (const e of es) e.note = 'backend failed';
    else if (!j.ok) for (const e of es) e.note = 'backend ' + (j.why || 'not ok');
    if (j && j.safety) { ledgerDone(es, 'safety'); bus().emit('safety'); return; }
    // 骂人、开黄腔、骚扰（同一次调用判的）：她写的回复不用，走导演骂人的那一套
    if (j && j.insult && j.insult_conf >= 0.8) { for (const e of es) { e.done = true; why(e, 'insult ladder (model verdict)'); } onModelInsult(recs[recs.length - 1]); return; }
    // 越界、撩她（同一次调用判的；这场第二次，或者露骨的）：走同一个冒犯阶梯。头一次轻的：她冷冷一句，见下面
    if (j && j.harass === 'clear') { for (const e of es) { e.done = true; why(e, 'offence ladder (harass)'); } onModelInsult(recs[recs.length - 1]); return; }
    // 网上一查是梗：跟本地梗百科对上一样，走导演的玩梗处理，模型写的回复不用
    if (j && j.meme && j.meme_conf >= 0.75 && d?.onChuan) {
      const lr = recs[recs.length - 1];
      for (const e of es) { e.done = true; why(e, 'meme ladder (web verdict)'); }
      bus().emit('story:memeGuess', { text: lr.text, id: 'web', via: 'web' });
      d.onChuan(lr.id, lr.text, true, { span: j.meme_span || '', q: !!j.is_question, via: j.learned ? 'learned' : 'web' });
      return;
    }
    // 拿不准（后端在深查，xiyan.js）：房间静下来、笔悬在纸上画圈；查出来是梗就走梗，不是就照常回（她这句晚几秒）
    if (j && j.meme_pending && d?.memePending) {
      const lr = recs[recs.length - 1];
      const v = await d.memePending(j.meme_pending, lr).catch(() => null);
      if (v && v.meme) {
        for (const e of es) { e.done = true; why(e, 'meme ladder (deep search)'); }
        bus().emit('story:memeGuess', { text: lr.text, id: 'web', via: 'deep' });
        d.onChuan(lr.id, lr.text, true, { span: v.span || j.meme_span || '', q: !!(v.q || j.is_question), via: 'deep' });
        return;
      }
      if (ep !== C.epoch || C.muted) return;
    }
    if (j && j.intent === 'injection') {
      if (d?.onIntent && d.onIntent('injection', recs[recs.length - 1], null)) { ledgerDone(es, 'intent:injection'); return; }
      await herType('？', { raw: true });
      ledgerDone(es, 'injection');
      if (!shunned()) later(1500, () => viewerSays('芝士焗饭', line('reactions.injection', '这人在念咒吗w')));
      return;
    }
    let b = j && j.ok ? j.beat : null;
    const read = b?.read || j?.read || null;
    const last = recs[recs.length - 1];
    // 话被挡回来了（口吻不对）也留下她的反应：脸、动作、异样
    const bodyOf = b || (j && 'react' in j ? { react: j.react, gesture: j.gesture, expression: j.expression, gaze: j.gaze, uncanny: j.uncanny } : null);
    if (b && b.memory) { const f = store().get('facts', []); f.push(b.memory); store().set('facts', f.slice(-8)); }
    if (read) bus().emit('player:read', read);
    let atSaid = false;
    if (atOther) { atSaid = await atAnswer(toViewer, j, t0, ep); if (atSaid) ledgerDone(es, 'regular@'); }
    if (ep !== C.epoch || C.muted) return;
    // 特殊意图：导演按剧本打字（问 AI、骂人、问消失的人、说再见……），她的身体照样有反应。@别人的话不算问她
    const intent = read?.intent;
    // 问她是不是 AI / 鬼：模型按设定写了一句（S1「鬼会被17题硬控一晚上吗」，S3「嗯？」）就用它，不换成写死的那几句
    const ownAi = !atOther && (intent === 'meta_ai' || intent === 'ai') && b && [].concat(b.reply || []).filter(Boolean).length > 0;
    if (ownAi && d?.st?.said) d.st.said.ai = true;
    if (intent && !ownAi && !atOther && d?.onIntent && d.onIntent(intent, last, b)) {
      ledgerDone(es, 'intent:' + intent);
      const waited = now() - t0; if (waited < 500) await sleep(500 - waited);
      const u = uncannyKind(bodyOf);
      if (u && u !== 'echo') runUncanny(u, [], ep);
      else if (bodyOf || intent !== 'injection') reactNow(bodyOf || {}, read, last);
      return;
    }
    if (!b) {
      b = fallbackBeat(key, last);
      if (bodyOf) Object.assign(b, { react: bodyOf.react, gesture: bodyOf.gesture || b.gesture, expression: bodyOf.expression || b.expression, uncanny: bodyOf.uncanny === 'echo' ? 'none' : bodyOf.uncanny });
    }
    let lines = Array.isArray(b.reply) ? b.reply.filter(Boolean) : (b.reply ? [b.reply] : []);
    const v6IntentionalSilence = Boolean(j && (j.v6_decision === 'tapping_uninterrupted_by_free_chat' || j.v6_decision === 'betrayal_27_muted'));
    // 克制管不到玩家的话：他说了就有人接（blind3 #1）。只有被 @ 的常驻已经回过了，她才多半不插嘴
    if (key === 'qbox' && !lines.length) lines = [qboxAnswer(last?.text || data.question || '')];
    if (atOther) { lines = []; b.viewers = []; b.uncanny = 'none'; }   // 不是跟她说的：她不回（用户 2026-12-09「我这里艾特的是别人」）
    if (atOther) { b.react = aboutHer && b.react === 'think' ? 'think' : 'none'; b.gesture = null; b.expression = null; }   // 说的是她：最多笔抵着下巴想一下，不抬头
    if (!direct) lines = lines.slice(0, 1);
    let unc = uncannyKind(b);
    const bodyOnly = !!unc && unc !== 'echo';                   // 第三段起：盯着你、笑太久、笔停住，本身就是回答
    if (player && !atOther && !lines.length && !atSaid && !bodyOnly && !v6IntentionalSilence) { lines = [plainReply(last?.text, direct)]; for (const e of es) e.note = e.note || 'model gave no line'; }
    if (es.length && es.every((e) => e.fb)) lines = [];         // 兜底已经回过了
    if (j && j.meme_used && lines.length) roomMeme(j.meme_used, lines.join(' '));   // 只记她真打出来的那句里的梗
    if (unc === 'echo' && !lines.length) unc = null;           // 话被克制掉了，就没有可学的了
    // 看副屏到反应出现，中间正好盖住模型的延迟
    const waited = now() - t0;
    if (waited < 700) await sleep(700 - waited);
    if (ep !== C.epoch || C.muted) return;
    const away = herAway();
    if (!away && lines.length) await bodyWait(ep, es);
    if (ep !== C.epoch || C.muted) return;
    if (unc && !away) {
      await runUncanny(unc, lines, ep);
      ledgerDone(es, lines.length ? 'her (uncanny ' + unc + ')' : 'her body (uncanny ' + unc + ')');
      if (!lines.length) for (const e of es) why(e, 'answered with her body only (S3+ uncanny ' + unc + ')');
      if (lines.length) d?.afterReply?.(b, lines);
    } else {
      const ready = away ? Promise.resolve() : reactNow(b, read, last);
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
    // 观众顺着说一两句
    let delay = rand(1200, 3500);
    // 他撩她（轻的那次）：常驻不笑、不起哄，偶尔一个人警觉地跟一句，两分钟最多一次
    if (j && j.harass === 'mild' && !shunned() && now() - (C.waryAt || -1e9) > 120000 && Math.random() < 0.4) {
      const who = ['小满', '芝士焗饭'].filter((u) => C.regulars.includes(u) && !C.silent.has(u));
      if (who.length) { C.waryAt = now(); const u = pick(who); later(rand(2600, 4200), () => { if (!C.silent.has(u) && !C.muted) viewerSays(u, u === '小满' ? '…' : pick(['别这样', '...'])); }); }
    }
    // 她那一拍顺带的观众台词，也要过同一道关（欢迎过了别再欢迎、限频、小满不报进度）；新人第一句时由导演安排欢迎，这里不加
    if (key !== 'first' && !shunned()) for (const v of (b.viewers || [])) { if (!C.silent.has(v.name)) { later(delay, () => { if (modelOk(v)) viewerSays(v.name, v.text); }); delay += rand(2000, 6000); } }
    if (b.options && b.options.length) ui()?.chat?.setOptions?.(b.options);
    if (b.gift) bus().emit('gift:made', b.gift);
    setTimeout(() => { if (!gazeHeld() && !herAway()) WW.stage?.gaze?.('desk'); }, rand(800, 2200));
  }

  // 他@了谁，谁先回：常驻观众用后端写的那句（没有就用写好的），夜航只会「嗯」，27 归导演管，路人四成回一个字。
  // 返回有没有人真的回了（排队的弹幕 show 会先返回 null，这里用 now 直接出，不被节奏吃掉）
  // 不会回话的人：回来的那个路人（导演的 st.said.precName）、「在吗」这个老号；小林、橘子汽水只是名字还挂着
  const GONE = ['小林', '橘子汽水', '阿柚', '原主播'];
  function ghostNames() { const s = WW.director?.st?.said || {}; return ['在吗'].concat(s.precName ? [s.precName] : []); }
  function isGhost(to) { return !!to && (ghostNames().includes(to) || GONE.includes(to)); }
  function ghostEcho(to) {
    const d = WW.director, said = d?.st?.said;
    if (C.ghostEchoed || (said && said.ghostEcho)) return;
    C.ghostEchoed = true; if (said) said.ghostEcho = 1;
    later(rand(22000, 34000), () => {
      if (WW.climax?.running || d?.st?.ended) return;
      try { ui()?.chat?.push?.({ user: to, text: '在吗', kind: 'viewer', avatar: to === '在吗' ? 'zaima' : 'emptydoor', time: new Date() }); } catch (e) { /* ignore */ }
    });
  }
  const AT_FALLBACK = { 小满: ['？', '在做题', '嗯？'], 芝士焗饭: ['?', '叫我干嘛w', '咋了'], 夜航: ['嗯'] };
  async function atAnswer(to, j, t0, ep) {
    const waited = now() - t0;
    if (waited < 1600) await sleep(1600 - waited);
    if (ep !== C.epoch || C.muted || to === '27') return false;
    if (shunned() && C.regulars.includes(to)) return false;   // 他@谁都没人回
    const me = WW.director?.st?.name || '';
    const pre = me ? '@' + me + ' ' : '';
    if (C.regulars.includes(to)) {
      if (C.silent.has(to)) return false;                     // 已经不说话的人，@了也不回
      let said = j?.at && j.at.name === to && j.at.text ? viewerSays(to, pre + j.at.text, { now: true }) : null;
      if (said != null) roomMeme(j.at.meme_used, j.at.text);
      for (const alt of (AT_FALLBACK[to] || ['？']).slice().sort(() => Math.random() - 0.5)) { if (said != null) break; said = viewerSays(to, pre + alt, { now: true }); }
      if (said == null) said = show(to, pre + '？', { now: true });   // 去重把写好的都挡了：一个问号总能发
      await sleep(rand(1500, 3000));
      return said != null;
    }
    if (Math.random() < 0.4) { await sleep(rand(800, 2500)); if (ep === C.epoch) return show(to, pick(['？', '啊', '谁']), { now: true }) != null; }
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

  // ---------- 第三段起的异样：看着你不眨眼、笑得太久、笔停住、学你说话 ----------
  // 后端只在 uncanny_ok 时才可能给；这里再查一遍（回复回来的这几秒里情况可能变了）。90 秒最多一次
  const UNC_KINDS = ['stare', 'smile_hold', 'pen_stop', 'echo'];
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
  // 异样停住的那几秒里谁都不说话；过去以后七成没人提，三成只有一句平平的（在停完 1.5 秒以后）。没人点破、没人说「又」
  const UNC_CHAT = {
    stare: { regs: [['芝士焗饭', '主播?']], crowd: ['她不眨眼的吗'] },
    smile: { regs: [['芝士焗饭', '笑啥呢']], crowd: ['笑得好久'] },
    freeze: { regs: [['小满', '卡了']], crowd: ['卡了？'] },
  };
  function uncannyChat(key, ms) {
    if (Math.random() < 0.7) return;
    later(ms, () => {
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
      if (kind === 'echo') {
        // 把你刚说的话原样打出来；发出去那一刻她抬眼看你一下
        await typeAll({ raw: true });                            // 一个字都不改（不过模仿口气、不打错字）
        if (ep === C.epoch && bodyFree()) S.gaze?.('camera', { hold: 1800, blink: false });
        return;
      }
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
  function herLine(key, def) { const v = C.data.her[key]; return Array.isArray(v) ? pick(v) || def : v || def; }

  // 提问箱的预写回答：先按关键词（qa.json 的 deleted.keyed），再按问题类型（her.json 的 qbox）。只答，不复述问题
  function qType(q) {
    if (/为什么|为啥|怎么会|干嘛要/.test(q)) return 'why';
    if (/什么时候|几点|多久|哪天|多长时间|多大了|几岁/.test(q)) return 'when';
    if (/哪里|哪儿|在哪|哪个城市|哪个学校|住哪/.test(q)) return 'where';
    if (/谁/.test(q)) return 'who';
    if (/怎么|如何|怎样|咋/.test(q)) return 'how';
    if (/吗|么|是不是|会不会|能不能|有没有|可不可以|要不要|喜不喜欢|[？?]$/.test(q)) return 'yesno';
    if (/什么|啥/.test(q)) return 'what';
    return 'other';
  }
  function qboxAnswer(q) {
    const keyed = (WW.director?.data?.qa?.deleted?.keyed || []).find((e) => { try { return new RegExp(e.k, 'i').test(q); } catch (x) { return false; } });
    const QB = C.data.her?.qbox || {};
    const pool = keyed?.a?.length ? keyed.a : (QB[qType(q)] || QB.other || ['嗯嗯，看到了']);
    return fill(pick(pool));
  }
  function fallbackBeat(key, rec) {
    const t = rec?.text || '';
    let reply = '';
    if (key === 'first') reply = herLine('greet', '诶，你好呀');
    else if (key === 'goodbye') reply = herLine((WW.lightNow?.() || 'night') === 'day' ? 'bye' : 'bye_night', '明天见');
    else if (key === 'qbox') reply = localReply(t) || qboxAnswer(t);
    else if (localReply(t)) reply = localReply(t);
    else if (/写什么|在干嘛|做什么|学什么|写啥|干啥/.test(t)) reply = herLine('writing', '数学第3套17题');
    else reply = genericReply(key === 'must' || ASK_RX.test(t));   // 玩家的话不落空（blind3 #1）
    return { reply: reply ? [fill(reply)] : [], gesture: null, gaze: key === 'first' ? 'camera_glance' : 'monitor', expression: key === 'first' && Math.random() < 0.5 ? { name: 'soft_smile', weight: 0.2 } : null, viewers: [] };   // 别老笑（用户：「它现在老是傻笑」）
  }

  // ---------- 常驻观众 ----------
  function aliveList() { return C.regulars.filter((n) => !C.silent.has(n)); }
  C.lastSaid = {};
  // 所有常驻观众的话（模型写的、剧本、导演的拍子）都从这里过：先过剧情状态（外卖、小满的进度），再查这场有没有说过差不多的
  // 被移出过两次以上（导演的 kickTier ≥ 2）：常驻观众不理他，不跟他说话、不@他、不接他的话（用户 2026-12-09，笔仙圈的规矩，从不说出口）
  function shunned() {
    const d = WW.director; if (!d) return false;
    const t = d.kickTier ? d.kickTier() : Math.min(3, (+d.st?.kicked || 0) + (+d.st?.shotKicked || 0));
    return t >= 2;
  }
  const TO_PLAYER = /新人|新来的|新面孔|欢迎/;
  function viewerSays(user, text, extra) {
    if (!text || C.silent.has(user)) return null;
    if (shunned() && C.regulars.includes(user) && !extra?.shunOk && !extra?.kind) {
      const nm = WW.director?.st?.name || '';
      if ((nm && String(text).includes(nm)) || TO_PLAYER.test(text)) return null;      // 写好的台词里带着他：不发
      if (/^(…+|\.{3,})$/.test(String(text).trim())) { if (now() - (C.shunDotAt || -1e9) < 180000) return null; C.shunDotAt = now(); }   // 警觉的「…」三分钟最多一次
    }
    if (!extra?.kind) text = String(text).replace(/([\u4e00-\u9fff])\s*,\s*(?=[\u4e00-\u9fff])/g, '$1，').replace(/([\u4e00-\u9fff])\s*\?/g, user === '芝士焗饭' ? '$1?' : '$1？').replace(/([\u4e00-\u9fff])\s*!/g, '$1！');
    const reg = C.regulars.includes(user) && !extra?.kind;
    if (reg && (!arcOk(user, text) || regSeen(text))) return null;
    if (reg) regMark(text); else if (!isHerName(user)) crowdMark(text);
    if (!extra?.kind && WW.director?.driftViewer) text = WW.director.driftViewer(user, text);
    C.lastSaid[user] = now();
    return show(user, text, extra);
  }

  // ---------- 全场去重：说过的话这场不再出现，差不多的也算 ----------
  // 归一：去掉 @谁、标点、w、空格；两三个字以内的口头禅（嗯、草、+1、在吗、。）不算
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
  function regSeen(t) {
    const k = normLine(t); if ([...k].length <= 2) return false;
    return SAID.regs.some((x) => nearDup(x, k)) || C.recent.some((r) => r.her && now() - r.at < 120000 && nearDup(normLine(r.text), k));
  }
  function regMark(t) { const k = normLine(t); if ([...k].length > 2) { SAID.regs.push(k); SAID.regsRaw.push(String(t)); } }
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
  const STOP_BI = new Set(['他说', '说他', '一个', '还在', '在吗', '什么', '怎么', '不是', '这个', '那个', '你们', '他们', '我们', '没有', '就是', '真的', '主播', '寞寞', '雾雾']);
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

  // 剧本时间线：stageX: [{after, user, text}]，after 以进入该段的时刻为零点
  const tl = { timers: new Set(), until: 0 };
  function runTimeline(name, t0) {
    for (const t of tl.timers) vClear(t);
    tl.timers.clear(); tl.until = 0;
    const list = C.data.chatter[name] || [];
    for (const it of list) {
      const due = t0 + it.after * 1000 - now();
      if (due < -2000) continue;
      tl.until = Math.max(tl.until, now() + due + 8000);
      const fire = () => {
        if (peakQuiet()) { tl.timers.add(later(1500, fire)); return; }   // 吓人的那一下里不插话：往后挪，不丢
        if (!C.chatterOn) return;
        if (it.kind === 'recall') { recall(it.user, it.text); return; }
        const go = () => viewerSays(it.user, fill(it.text));
        // 同一个人刚说过话，写好的台词也往后挪一点，别一口气连发
        const wait = 9000 - (now() - (C.lastSaid[it.user] || 0));
        if (wait > 0) later(wait + rand(500, 2500), () => { if (C.chatterOn) go(); }); else go();
      };
      const h = later(Math.max(0, due), () => { tl.timers.delete(h); fire(); });
      tl.timers.add(h);
    }
  }
  function fill(s) { return String(s || '').replace(/\{name\}/g, WW.director?.st?.name || '新来的'); }

  async function recall(user, text) {
    const id = viewerSays(user, text, { now: true }); if (id == null) return;
    regUnmark(text);
    await sleep(rand(2500, 5000));
    ui()?.chat?.replace(id, { kind: 'recall', text: `${user} 撤回了一条消息`, time: new Date() });
  }

  // 闲聊：每 18–30 秒一批，先问模型，失败就从池子里拿
  let chatterTimer = null;
  function startChatter() {
    stopChatter(); trackGames(); trackChuan();
    const loop = async () => {
      chatterTimer = setTimeout(loop, rand(18000, 30000));
      if (!C.chatterOn || document.hidden || peakQuiet()) return;
      if (now() < tl.until) return;                      // 剧本里的话还没说完
      const alive = aliveList(); if (!alive.length) return;
      arcs();
      if (alive.includes('小满') && ARC.xm >= 2 && now() - ARC.xmPoolAt > ARC.xmGap) {
        const pool = C.data.chatter.pools?.['小满'] || [];
        if (ARC.xmPool < pool.length) { const line = pool[ARC.xmPool++]; later(rand(1000, 6000), () => viewerSays('小满', line)); }
        ARC.xmPoolAt = now(); ARC.xmGap = rand(55000, 85000);
      }
      const state = Object.assign({}, WW.director?.liveState?.() || {}, shunned() ? { shunned: true } : {});
      const j = await WW.api.turn('npc', 'npc', { recent: recentForApi(), alive, name: WW.director?.st?.name || '', state, seen: SAID.regsRaw.slice(-24) }, 12000);
      if (j && j.ok && j.lines?.length) {
        let t = rand(500, 3000);
        j.lines.forEach((l, i) => { later(t, () => { if (!C.chatterOn) return; if (modelOk(l) && viewerSays(l.name, l.text)) roomMeme(l.meme_used, l.text); }); t += (j.gaps?.[i] || 8) * 1000; });
      } else {
        const who = pick(alive); const pool = C.data.chatter.pools?.[who];
        if (pool && who !== '小满' && rateOk(who)) viewerSays(who, pick(pool));
      }
    };
    chatterTimer = setTimeout(loop, rand(6000, 12000));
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
  const ARC = { cheese: 0, cheeseAt: now(), xm: 1, xmAt: now() - 6 * 60000, xmPool: 0, xmPoolAt: now(), xmGap: 60000 };
  const CHEESE = ['外卖还没到，在等；在写实验报告，写不动', '外卖到楼下了，他下楼去拿，在连麦里', '外卖到楼下了，他下楼去拿，在连麦里'];   // 今晚他吃不上外卖（docs/v5-motives.md §4）
  const XM = ['在做第3套，快做完了', '第3套刚做完，在歇会儿', '在做第4套，刚开始', '第4套做完了，在对答案，今天不写新的了'];
  function arcs() {
    const d = WW.director; if (!d) return;
    const t = now();
    if (ARC.xm === 1 && t - ARC.xmAt > 4 * 60000) { ARC.xm = 2; ARC.xmAt = t; }
    d.cheeseNow = CHEESE[ARC.cheese]; d.xiaomanNow = XM[ARC.xm];
  }
  // 27 隔很久才发一个句号，夜航也不会连着嗯
  const GAP = { '27': 150000, '夜航': 40000, '小满': 30000, '芝士焗饭': 12000 };
  function rateOk(name) { return now() - (C.lastSaid[name] || 0) >= (GAP[name] || 10000); }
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
      if (/就剩.{0,4}(结论|最后)|报告(快)?(写完|交)了|报告写完/.test(tx)) return false;
      // 今晚的外卖线：一直在等，第四段才「到楼下了」→ 下楼 → 连麦（只有导演推进）；他今晚吃不上
      if (/吃完|吃饱|在吃|好吃|开吃|吃上了/.test(tx)) return false;
      if (/外卖.{0,4}(到了|来了|到楼下|到楼下了)|取外卖|拿外卖|下楼拿/.test(tx)) {
        if (ARC.cheese >= 1 || (WW.director?.st?.stage || 0) < 4) return false;
        ARC.cheese = 1; ARC.cheeseAt = now();
      }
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

  function stopChatter() { if (chatterTimer) clearTimeout(chatterTimer); chatterTimer = null; }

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
    trackChuan();
    const msgs = (st.msgs || []).slice(-6).filter((m) => factFree('msg:' + normLine(m.text), n0) && !isChuan(m.text)).map((m, i) => ({ id: 'm' + i, user: name, text: String(m.text || ''), self: true }));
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
    trackChuan();
    const msgs = (st.msgs || []).map((m) => String(m.text || '')).filter((t) => ok(t) && !isChuan(t)).slice(-14);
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
      + (/考研|期末|高数|英语|作业|挂科|论文|上班|加班/.test(t) ? 2 : 0) - (/[？?]$|主播|寞寞|雾雾/.test(t) ? 3 : 0);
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
      const d = p.day ? WW.clock.dayDate(p.day) : WW.clock.daysAgoDate(p.daysAgo || 1);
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

  try { trackScene(); trackLadder(); trackChuan(); } catch (e) { /* bus 还没有：第一次 beat 时再挂 */ }
  { let n = 0; const re = () => { try { trackScene(); trackLadder(); trackChuan(); } catch (e) { /* ignore */ } if (!trackScene.on && ++n < 40) setTimeout(re, 500); }; setTimeout(re, 0); }   // 剧本拍子的开始要听得到
  WW.chat = Object.assign(C, {
    show, system, send, respond, herType, viewerSays, recall, silence, runTimeline, startChatter, stopChatter,
    recentForApi, aliveList, shunned, later, fallbackBeat, lastOpeners, initialHistory, historyProvider, line, herLine, fill, canSpeak,
    crowdLines, crowdNext, crowdTake, crowdSeen, scriptOn, scriptHeld, isSticker, callbackLine, uncannyOk, reactNow, gameFacts, qboxAnswer,
    clearTimers() { for (const t of timers) vClear(t); timers.clear(); },
    bumpEpoch() { C.epoch++; C.queue.length = 0; },
  });
})(window);
