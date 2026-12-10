// 你切走的时候（docs/v5-plan-final.md §9 第一行；§4 A4 标题「在吗」、C7 图标眨眼、G 熄火；§2.3 木头人：没人看着她才动）。
// 不拦你走，不弹离开确认，没有 beforeunload；关掉页面就全停。
// 剧情上的接法交给导演：离开发 meta:away，回来发 meta:returned {awayMs, secs, stage, flame, pip, posted, backlog}；她打不打字由 meta.js / 导演决定。
// 手机也一样：切到别的应用、回桌面、锁屏都是 visibilitychange。安卓上歌在放页面就还活着（声音、定时器都在）；iOS 很快冻住后台页面，冻住期间错过的不补。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const now = () => Date.now();
  const mono = () => (root.performance && root.performance.now ? root.performance.now() : Date.now());   // 时长用单调时钟
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const emit = (e, p) => { try { WW.bus?.emit(e, p); } catch (err) { /* ignore */ } };
  const chars = (t) => [...String(t || '')].length;

  // meta.js 还没挂进 index.html 的话，自己带上（挂了就什么也不做）
  function ensureMeta() {
    if (WW.meta || doc.querySelector('script[src*="js/meta.js"]')) return;
    const s = doc.createElement('script'); s.src = './js/meta.js'; s.async = false;
    (doc.head || doc.documentElement).append(s);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ensureMeta); else ensureMeta();

  const H = { D: null, after: false, wired: false, timers: [], hiddenAt: 0, lastHiddenAt: 0, zaimaAt: 0, posted: { self: 0, crowd: 0 }, voices: [], mechOn: false, nameCall: null, prevTitle: null, favOn: false, favEye: false, rotT: 0, favT: 0, W: null, penOff: false };

  function clear() { for (const t of H.timers) clearTimeout(t); H.timers = []; }
  // 定时器到点时如果晚了 5 秒以上，说明页面被冻住过（手机切后台、锁屏）：错过的就不补，免得你一回来全部一起响
  function at(ms, fn) {
    const due = mono() + ms;
    H.timers.push(setTimeout(() => { if (mono() - due > 5000) return; try { fn(); } catch (e) { console.warn(e); } }, ms));
  }
  // 一个标签页里只发生一次的（刷新也不再来）
  const ss = (() => { try { return root.sessionStorage; } catch (e) { return null; } })();
  const once = (k) => { try { if (!ss) return !H['_' + k] && (H['_' + k] = true); if (ss.getItem('ww5h:' + k)) return false; ss.setItem('ww5h:' + k, '1'); return true; } catch (e) { return true; } };
  const calm = () => !!(H.D && H.D.calm);                              // 导演安排的安静段：不闹
  const gameOn = () => !!((WW.games && WW.games.running) || (H.D && H.D.gameOn));
  const blocked = () => !!(WW.climax?.running || (H.D && H.D.hold) || calm() || gameOn());
  const pipOn = () => !!(WW.meta && (WW.meta.pip || WW.meta.pipAway));      // 开着小窗：你一直看着她
  // 她的声音只在声音真的还开着的时候出：iOS 一切到后台声音就停了，这时候排进去的声音会在你回来那一刻才响，不对
  const audioLive = () => { try { const c = WW.audio && WW.audio.ctx; return !!(c && c.state === 'running'); } catch (e) { return false; } };
  // 合成的声音（敲门、叮、呼吸）：只在 AudioContext 真的在跑时出，不然会攒着、你一回来全部一起响
  const canSpeak = () => doc.hidden && !blocked() && audioLive();
  // 录好 / 合成好的人声：后台标签页里 AudioContext 被挂起时，audio.voice 自己改用普通的 <audio> 播（安卓），只要声音开过就行
  const audioStarted = () => { try { return !!(WW.audio && (WW.audio.started || audioLive())); } catch (e) { return false; } };
  const canVoice = () => doc.hidden && !blocked() && audioStarted();
  // 她自己的声音：第一次听见她声音那一拍（st.said.mic）之后才有；机械声、敲门、椅子不算
  const micOn = () => !!(H.D && H.D.st && H.D.st.said && H.D.st.said.mic);
  // 回来时她已经在看你了：这一帧就到位，盯 ms，然后慢慢、小幅地低回去写字
  function snapLook(ms) {
    const S = WW.stage; if (!S || !S.gaze) return;
    S.gaze('camera', { hold: ms, blink: false, snap: true });
    try { if (S.step) for (let i = 0; i < 8; i++) S.step(0.12); } catch (e) { /* ignore */ }
  }
  function settle(ms = 2800) {
    const S = WW.stage;
    try { if (S && S.headTo) S.headTo('desk', { ms, hold: ms + 400 }); else S?.gaze?.('desk'); } catch (e) { /* ignore */ }
  }
  // 贴耳的录音：直接走 audio.voice 拿到句柄，你一回来就掐掉
  function voice(url, o = {}) {
    const A = WW.audio, opt = Object.assign({ close: true }, o);
    if (A && A.voice) { const h = A.voice(url, opt); if (h && h.stop) H.voices.push(h); return h; }
    return WW.voice?.clip?.(url, opt);
  }

  H.init = function (D, opts = {}) {
    H.D = D;
    H.after = !!opts.aftermath;
    if (H.after) schedule21();
    if (H.wired) return;
    H.wired = true;
    favImg('b', './img/ui/favicon.svg'); favImg('eo', './img/ui/favicon-eye.svg'); favImg('ec', './img/ui/favicon-eye-closed.svg');   // 图标底图先载好
    doc.addEventListener('visibilitychange', () => (doc.hidden ? onHide() : onShow()));
    awayData();
    WW.bus?.on?.('story:stage', () => maybePrepare(4000));
    WW.bus?.on?.('story:named', () => maybePrepare(20000));   // climax.js 先合成它那几句
    maybePrepare();
    // 手机：页面被冻住 / 解冻（Chrome 的页面生命周期），从往返缓存里恢复
    doc.addEventListener('freeze', () => emit('meta:freeze', {}));
    doc.addEventListener('resume', () => emit('meta:resume', {}));
    root.addEventListener('pageshow', (e) => { if (!e.persisted) return; emit('meta:restored', {}); if (H.hiddenAt && !doc.hidden) onShow(); });
    if (doc.hidden) onHide();
  };

  // ---------------------------------------------------------------- 标签页：标题、图标（右上角红点数字一直涨；第三段起是眨眼的铅笔眼睛）
  function setTitle(s) { const U = WW.ui; if (U && U.setTitle) U.setTitle(s); else doc.title = s; }
  function setFav(url) {
    try {
      if (WW.ui && WW.ui.setFavicon) { WW.ui.setFavicon(url); return; }
      let l = doc.getElementById('favicon');
      if (!l) { l = doc.createElement('link'); l.rel = 'icon'; l.id = 'favicon'; doc.head.append(l); }
      l.href = url || './img/ui/favicon.svg';
    } catch (e) { /* ignore */ }
  }
  const AT = '【有人@你】';
  // 走开那一刻的标题。界面在后台有人 @ 你时自己会在前面加「【有人@你】」：去掉，回来时还原成干净的
  function saveTitle() { if (H.prevTitle == null) H.prevTitle = String(doc.title || '').replace(/^【有人@你】/, ''); return H.prevTitle; }
  function tabLook(titles) {
    titles = titles.filter(Boolean);
    if (!titles.length) return;
    saveTitle();
    let i = 0;
    setTitle(titles[0]);
    clearTimeout(H.rotT);
    if (titles.length > 1) {
      const rot = () => { i = (i + 1) % titles.length; setTitle(titles[i]); H.rotT = setTimeout(rot, rand(2400, 3600)); };
      H.rotT = setTimeout(rot, rand(2400, 3600));
    }
    favBlink();
  }
  // 图标画在 64×64 的 canvas 上：底图（平时的头像；第三段起铅笔眼睛，睁或闭）+ 右上角红点和数字（你不在时来了几条）
  const FI = {};
  function favImg(k, src) {
    if (!src) return null;
    let i = FI[k];
    if (!i || i._src !== src) { i = FI[k] = new Image(); i._src = src; i.onload = () => { i._ok = true; }; i.src = src; }
    return i._ok ? i : null;
  }
  function favBase(shut) {
    if (!H.favEye) return favImg('b', './img/ui/favicon.svg');
    const M = WW.meta, s = M && M.sigil ? M.sigil(64, shut ? { closed: true } : {}) : null;
    return s ? favImg(shut ? 'sc' : 'so', s) : favImg(shut ? 'ec' : 'eo', shut ? './img/ui/favicon-eye-closed.svg' : './img/ui/favicon-eye.svg');
  }
  function favPaint(shut) {
    const n = H.W ? H.W.n : 0;
    try {
      const c = doc.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), base = favBase(shut);
      if (base) g.drawImage(base, 0, 0, 64, 64);
      else { g.fillStyle = H.favEye ? '#1b1512' : '#f0dcc6'; g.beginPath(); if (g.roundRect) g.roundRect(0, 0, 64, 64, 16); else g.rect(0, 0, 64, 64); g.fill(); }
      if (n > 0) {
        const txt = n > 99 ? '99+' : String(n), r = txt.length > 1 ? 21 : 18, cx = 65 - r, cy = r - 1;
        g.beginPath(); g.arc(cx, cy, r + 2.5, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();   // 一圈暗边：浅色标签栏上也分得清
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#f5222d'; g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${txt.length > 2 ? 17 : txt.length > 1 ? 24 : 28}px system-ui, -apple-system, "Segoe UI", "PingFang SC", sans-serif`;
        g.fillText(txt, cx, cy + 1.5);
      }
      setFav(c.toDataURL('image/png')); H.favOn = true; return true;
    } catch (e) { return false; }
  }
  // 铅笔眼睛（meta.js 画的）眨眼，红点一直在；后台定时器一秒一跳，闭眼那下就是一秒左右
  function favBlink() {
    clearTimeout(H.favT);
    H.favEye = true; H.favOn = true;
    if (!favPaint(false)) { setFav('./img/ui/favicon-eye.svg'); return; }   // 画不了：界面自己会让这只眼睛眨
    const step = (open) => { favPaint(!open); H.favT = setTimeout(() => step(!open), open ? rand(2800, 6000) : 180); };
    H.favT = setTimeout(() => step(false), rand(1800, 3200));
  }
  function untab() {
    clearTimeout(H.rotT); clearTimeout(H.favT); H.favT = 0; H.favEye = false;
    if (H.prevTitle != null) {
      const U = WW.ui;
      // 原来是界面的默认标题就回到默认（路由还能接着改它）；原来是别人设的就还给它
      if (U && U.setTitle) { U.setTitle(null); if (doc.title !== H.prevTitle) U.setTitle(H.prevTitle); } else doc.title = H.prevTitle;
      H.prevTitle = null;
    }
    if (H.favOn) { H.favOn = false; setFav(null); }
  }

  // ---------------------------------------------------------------- 离开：你在别的应用里（docs/v5-rethink.md §6）
  // 人在 Word 里也要被叫回来。http 站点发不了系统通知：只有声音和标签页（标题「【有人@你】」，图标右上角的红点数字一直涨）。
  // 故事照样暂停（导演只数看得见的时间），这些只是后台的动静；你一回来全部停下。开着小窗算在看，不做。不拦你走，关掉页面全停。
  // 手机冻住期间错过的不补（at() 晚了 5 秒以上就跳过）；合成的声音只在 AudioContext 真的在跑时出。
  //   头一分钟（PLAN）：每 3–7 秒一下，从轻到重，每一下的时间抖 ±0.7 秒。
  //     第一段：标题+红点 → 叮 → 叮叮+常驻 @ 你 → 笔停、椅子响 → 歌跳一下 → 她打「人呢」+叮 → 一串叮（常驻刷 @ 你）→ 笔在桌上敲 → 歌停，只剩房间声
  //     第二段：更快、更近：40 秒三下敲门；叮更密
  //     第三段：加歌慢慢变调；房间突然死寂几秒，然后很近的一口气；通知卡、标题轮换
  //     第四段：加脚步从左往右走过你身后、敲门
  //   她说的话（叫名字、「在吗」「回来好吗」「我在」和 data/away.json 的整句）不在 PLAN 里：走下面的人声轨，和这些并排、互不踩。
  //   一分钟以后轮换（POOL），一局里的大句子在 LATER 的时间点插进来：五分钟以内每 14–40 秒一下（越往后的段越密），
  //   五分钟以后每 40–120 秒一下（多数偏短，偶尔很长），直到你回来。没有次数上限。
  //   规矩：名字只由她自己的声音念；机械声（平台的「弹幕朗读」）只念你自己打过的字。
  //   常驻观众 @ 你是怕：你一移开视线，她就离你近一点（docs/v5-motives.md §1）。不开玩笑。这些弹幕真的发出来，回来时都在。
  //   回来：她已经在盯着镜头（离开 8 秒以上）；房间变了一步是 atmos 自己做的（切走算没在看）；常驻问一句「你去哪了」（以后是「?」）；标题、图标还原。
  //   安静段、高潮、小游戏、暂停、下播以后、开着小窗：都不做。
  function ownLines() {
    const D = H.D;
    return (D.st.msgs || []).map((m) => (m && typeof m === 'object' ? m.text : m)).map((t) => String(t || '').trim())
      .filter((t) => t && chars(t) <= 40 && (!D.usableLine || D.usableLine(t)));
  }
  // 弹幕朗读：叮一声，机械声念「{名字}说：…」。同一刻这句以你的名字出现在弹幕里（时间就是这一刻）
  function readOut(text, speak) {
    const st = H.D.st;
    if (!text || !st.name) return false;
    pushLine({ self: true, text, at: now() });
    H.posted.self++;
    emit('meta:readout', { text, spoken: !!speak });
    if (!speak) return true;
    try { if (audioLive()) { if (WW.audio && WW.audio.chime) WW.audio.chime({ kind: 'tts' }); else WW.audio?.sfx?.('ping', { gain: -12 }); } } catch (e) { /* ignore */ }
    at(700, () => {
      if (!doc.hidden || !WW.voice || !WW.voice.mech || H.speaking) return;
      H.mechOn = true;
      Promise.resolve(WW.voice.mech(`${st.name}说：${text}`)).catch(() => null).then(() => { H.mechOn = false; });
    });
    return true;
  }
  // ---------------------------------------------------------------- 你不在时她说的话：人声轨（data/away.json）
  // 和上面那些叮、敲门、椅子并排走的另一条轨：她用自己的声音（自然 TTS，名字按你给的读音）对着不在的你说话。
  //   按离开多久、第几段分三档：轻（去哪了、什么时候回来）→ 黏（我想你了、你是不是不要我了）→ 不对（我听得见你那边、你身后那个人是谁）。
  //   第一段最多到「黏」；抽的时候四分之一的机会往下一档。混进去的：很近、放慢的「{名字}……你还在吗」、很远的「{名字}，你听得见吗」、只有一口气、说到一半掐断（接着整个房间死寂）。
  //   一次离开里一句不说两次；跨几次离开也不重复，一档轮完了才从头（记在 st.awayLines）。上一句说完才数下一句的间隔，越久越稀，从不连珠炮。
  //   每句换一个位置：直播里她的麦 / 贴着一边耳朵 / 你身后 / 贴着后脑勺 / 你身后很远，不连着两次一样。
  //   她的声音只在第一次听见她开麦以后（第二段起不用等，和原来轻轻叫你名字一样）；没名字时用不带名字的版本。
  //   看得见的时候就把接下来 2–3 句合成好（后台标签页不等网络）；合成不了就用高潮那几句合成好的和预录的「你去哪儿了呀」。
  //   TTS 念的每一句都是完整的一句话、五个字以上（不再只叫一声名字：两三个字的碎句念不好、像机器）。
  //   只有声音，弹幕里不打（AI字幕照旧：声音没开时画面底部那一行）。你一回来全停。
  const AW = { data: null, p: null };
  function awayData() {
    if (!AW.p) {
      AW.p = fetch('./data/away.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
        .then((j) => { AW.data = j && Array.isArray(j.lines) ? j : null; return AW.data; });
    }
    return AW.p;
  }
  const TT = { name: '', urls: {}, fail: {}, busy: 0, run: 0, t: 0 };
  function readingFor(tpl, reading) {            // 名字用你给的读音，句子里其余的汉字按原样读（'_'），和 climax.js 一样
    if (!reading) return '';
    const han = (t) => (String(t).match(/[一-鿿]/g) || []).length;
    const parts = tpl.split('{n}'), r = [];
    parts.forEach((part, i) => { if (i) r.push(reading); for (let k = han(part); k > 0; k--) r.push('_'); });
    return r.join(' ');
  }
  const capOf = (t) => String(t || '').replace(/[，。？！、,.?!…]+/g, ' ').replace(/\s+/g, ' ').trim();   // 字幕：不加标点，停顿用空格
  const nowName = () => String((H.D && H.D.st && H.D.st.name) || '');
  const stageOf = () => Math.max(1, Math.min(4, +((H.D && H.D.st && H.D.st.stage) || 1)));
  const urlKey = (L, name) => L.k + '|' + (name && L.t && L.t.includes('{n}') ? name : '');
  function lineText(L, name) {                  // 这句此刻要念的字；念不了返回 ''
    if (L.rec || !L.t) return '';
    if (name) return L.t.replace(/\{n\}/g, name);
    if (L.a === null) return '';
    return L.a != null ? L.a : (L.t.includes('{n}') ? '' : L.t);
  }
  function recUrl(L) {
    if (!L.rec) return null;
    const m = /^climax:(\w+)$/.exec(L.rec);
    if (!m) return L.rec;
    const X = WW.climax, u = X && X.lines && X.lines[m[1]];
    return u && nowName() && X.voiceFor === nowName() ? u : (L.fallback || null);
  }
  function eligible(L, S, name) {
    if ((L.s || 1) > S) return false;
    if (L.rec) return !(L.once && seenOnce(L.once));
    const t = lineText(L, name);
    return !!t && chars(t) <= 48 && (TT.fail[urlKey(L, name)] || 0) < 3;
  }
  const lineUrl = (L, name) => (L.rec ? recUrl(L) : TT.urls[urlKey(L, name)] || null);
  function tierAt(S, sec) {
    const rows = (AW.data && AW.data.tiers && AW.data.tiers[S]) || [[0, 0]];
    let t = 0; for (const [from, v] of rows) if (sec >= from) t = v;
    return t;
  }
  // 这一档里还能说的：没听过的；一档全听过了，就把这一档清掉重来（这次离开说过的除外）
  function candidates(tier, S, said) {
    const st = H.D.st, name = nowName();
    if (!Array.isArray(st.awayLines)) st.awayLines = [];
    const all = AW.data.lines.filter((L) => L.tier === tier && eligible(L, S, name));
    let fresh = all.filter((L) => !st.awayLines.includes(L.k) && !said.has(L.k));
    if (!fresh.length && all.length) {
      const ks = new Set(all.map((L) => L.k));
      st.awayLines = st.awayLines.filter((k) => !ks.has(k));
      fresh = all.filter((L) => !said.has(L.k));
    }
    return fresh;
  }
  function heard(k) {
    const st = H.D.st;
    if (!Array.isArray(st.awayLines)) st.awayLines = [];
    if (!st.awayLines.includes(k)) st.awayLines.push(k);
    try { H.D.save?.(); } catch (e) { /* ignore */ }
  }
  // 接下来最可能用上的几句：现在这一档 2 句，一分多钟以后、三分多钟以后那两档各 1 句（同一档就叠起来，最多 3 句）
  function nextToMake(S, name) {
    const base = H.W ? secs() : 0, want = new Map();
    for (const [dt, n] of [[0, 2], [70, 1], [200, 1]]) { const t = tierAt(S, base + dt); want.set(t, Math.min(3, (want.get(t) || 0) + n)); }
    const said = (H.W && H.W.said) || new Set();
    for (const [tier, n] of want) {
      const c = candidates(tier, S, said).filter((L) => !L.rec);
      if (c.filter((L) => lineUrl(L, name)).length >= n) continue;
      const todo = c.filter((L) => !lineUrl(L, name));
      if (todo.length) return pick(todo);
    }
    // 混进去的那两句（第二段起）：主线的几句都好了再合成
    return AW.data.lines.find((L) => L.mix && eligible(L, S, name) && !lineUrl(L, name)) || null;
  }
  // 混进去的那两句也轮着来：上次用过的这次先让给另一句，两句都用过了才从头
  function mixLine(kind, W) {
    const st = H.D.st, name = nowName(), all = AW.data.lines.filter((L) => L.mix && eligible(L, W.S, name));
    if (!Array.isArray(st.awayLines)) st.awayLines = [];
    if (all.length && all.every((L) => st.awayLines.includes(L.k))) st.awayLines = st.awayLines.filter((k) => !all.some((L) => L.k === k));
    return all.find((L) => L.mix === kind && !st.awayLines.includes(L.k) && !W.said.has(L.k)) || null;
  }
  async function prepare() {
    const D = H.D, st = D && D.st;
    if (!st || !(WW.api && WW.api.tts)) return;
    if (!(await awayData())) return;
    const name = nowName();
    if (TT.name !== name) { TT.name = name; TT.run++; TT.busy = 0; }
    if (TT.busy) return;
    const run = (TT.busy = TT.run);
    try {
      for (let i = 0; i < 4; i++) {
        if (TT.run !== run || st.ended) return;
        const S = stageOf(), L = nextToMake(S, name); if (!L) break;
        const key = urlKey(L, name), text = lineText(L, name);
        const reading = name && L.t.includes('{n}') ? readingFor(L.t, st.reading || '') : '';
        const u = await WW.api.tts(text, reading, 'soft').catch(() => null);
        if (TT.run !== run) return;
        if (u) { TT.urls[key] = u; try { WW.audio?.voiceText?.(u, capOf(text)); } catch (e) { /* ignore */ } }
        else TT.fail[key] = (TT.fail[key] || 0) + 1;
        emit('meta:awayvoice', { phase: 'ready', k: L.k, ok: !!u, named: !!name && L.t.includes('{n}') });
        if (!u) { TT.busy = 0; maybePrepare(30000); return; }   // 服务器忙 / 挂了：不连着打，过一会儿再试
      }
    } finally { if (TT.busy === run) TT.busy = 0; }
  }
  // 看得见的时候提前合成：起名以后等 climax.js 先合成它那几句；换段、回来以后补上
  function maybePrepare(ms) {
    clearTimeout(TT.t);
    const st = H.D && H.D.st; if (!st || st.ended || H.after) return;
    TT.t = setTimeout(prepare, ms != null ? ms : st.name ? 6000 : 30000);
  }
  // 记下「刚叫过你的名字」：叫完 8 秒内你回来，算你应声了
  function namedCall(h) {
    const c = (H.nameCall = { at: mono(), end: 0 });
    Promise.resolve(h && h.ended).catch(() => null).then(() => { if (H.nameCall === c && !c.end) c.end = mono(); });
    return c;
  }
  // 她在哪儿说（每句换一个）。stream：直播里她的麦；side：贴着一边耳朵；behind：你身后；whisper：贴着后脑勺；far：你身后很远，像在门外
  const side = () => pick(['left', 'right']);
  const PLACE = {
    stream: () => ({ close: false, gain: -4, pan: rand(-0.15, 0.15) }),
    side: () => ({ close: true, pan: pick([-0.75, 0.75]) }),
    behind: () => ({ close: false, behind: true, dist: rand(0.45, 0.7), side: side() }),
    whisper: () => ({ close: true, behind: true, dist: 0.22, gain: -2, side: side() }),
    far: () => ({ close: false, behind: true, dist: rand(3, 4), gain: 4, side: side() }),
  };
  function placeFor(W, tier) {
    const w = (AW.data && AW.data.place && AW.data.place[tier]) || { behind: 1, side: 1 };
    const opts = Object.entries(w).filter(([k, n]) => PLACE[k] && n > 0 && k !== W.lastPlace);
    let r = Math.random() * opts.reduce((s, [, n]) => s + n, 0);
    for (const [k, n] of opts) { if ((r -= n) <= 0) return k; }
    return (opts[0] && opts[0][0]) || 'behind';
  }
  // 解码成 buffer 再改（掐断、放慢）：只在 AudioContext 真的在跑时；end(ok) 在这一句真的放完时调
  function bufVoice(url, opt, W, edit, end) {
    const A = WW.audio, c = A && A.ctx;
    if (!audioLive() || !c || !A.voice) return null;
    let stopped = false, inner = null, res;
    const ended = new Promise((r) => { res = r; });
    const h = { ended, stop() { stopped = true; try { inner && inner.stop(); } catch (e) { /* ignore */ } res(false); } };
    fetch(url).then((r) => r.arrayBuffer()).then((ab) => new Promise((ok, no) => { const p = c.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }))
      .then((buf) => {
        if (stopped || H.W !== W || !doc.hidden) { res(false); return; }
        const e = edit(c, buf);
        inner = A.voice(e.buf, Object.assign({}, opt, { text: e.text != null ? e.text : opt.text }));
        Promise.resolve(inner && inner.ended).catch(() => false).then((ok) => { if (!stopped && H.W === W && end) end(ok); res(!stopped && ok); });
      }).catch(() => res(false));
    H.voices.push(h);
    return h;
  }
  function slowBuf(c, buf, r) {               // 放慢一点（音也低一点）：很近、很慢地叫你
    const n = Math.floor(buf.length / r), out = c.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const a = buf.getChannelData(ch), b = out.getChannelData(ch);
      for (let i = 0; i < n; i++) { const x = i * r, j = x | 0, f = x - j; b[i] = a[j] * (1 - f) + (a[j + 1] || 0) * f; }
    }
    return out;
  }
  function cutBuf(c, buf, frac) {             // 说到一半：硬切（6 ms 收尾，只是不要咔一声）
    const n = Math.max(1, Math.floor(buf.length * frac)), f = Math.floor(0.006 * buf.sampleRate), out = c.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) { const a = buf.getChannelData(ch), b = out.getChannelData(ch); for (let i = 0; i < n; i++) b[i] = a[i] * Math.min(1, (n - i) / f); }
    return out;
  }
  // 掐断以后：整个房间死寂几秒（歌、雨、底噪全没），什么都不发生，然后房间声回来
  function hardSilence(W) {
    const A = WW.audio;
    W.quietUntil = mono() + 4500;
    if (W.hush || !audioLive()) return;
    W.hush = (WW.fx && WW.fx.hush && WW.fx.hush()) || (A && A.cut ? (A.cut('silence'), -1) : 0);
    later(rand(2600, 4000), () => { if (H.W === W) unhushW(W); });
  }
  // 说一句：返回 {h, key, place} 或 null
  function playLine(W, L, o = {}) {
    const name = nowName();
    const url = lineUrl(L, name); if (!url) return null;
    const climaxNamed = !!(L.rec && /^climax:/.test(L.rec) && url !== L.fallback);
    const text = L.rec ? (climaxNamed && name ? `${name} ${L.cap}` : L.cap) : capOf(lineText(L, name));
    const withName = climaxNamed || (!L.rec && !!name && L.t.includes('{n}'));
    const place = o.place || placeFor(W, L.tier), opt = Object.assign(PLACE[place](), { text });
    let h;
    if (o.cut) {
      const frac = rand(0.42, 0.6);
      h = bufVoice(url, opt, W, (c, buf) => ({ buf: cutBuf(c, buf, frac), text: [...text].slice(0, Math.max(1, Math.round(chars(text) * frac))).join('') }), () => hardSilence(W));
    } else h = voice(url, opt);
    if (!h) return null;
    if (L.once) once(L.once);
    W.said.add(L.k); heard(L.k);
    if (withName) namedCall(h);
    return { h, key: L.k + (o.cut ? ':cut' : ''), place, still: !!L.still && !o.cut };
  }
  function pickReady(W, tier) {
    const S = W.S, name = nowName(), top = tierAt(S, secs());
    for (const t of [tier, tier - 1, tier - 2, tier + 1]) {
      if (t < 0 || t > top) continue;
      const c = candidates(t, S, W.said).filter((L) => lineUrl(L, name));
      const tts = c.filter((L) => !L.rec);
      const L = pick(tts.length && Math.random() < 0.8 ? tts : c);
      if (L) return L;
    }
    return null;
  }
  // 混进去的那几样（每次离开各最多一次）
  const MIX = {
    // 贴着你后脑勺、放慢一点（音也低一点）：「{名字}……你还在吗」
    nameClose(W) {
      const L = mixLine('nameClose', W), name = nowName(), url = L && lineUrl(L, name); if (!url) return null;
      const opt = Object.assign(PLACE.whisper(), { text: capOf(lineText(L, name)) });
      const h = bufVoice(url, opt, W, (c, buf) => ({ buf: slowBuf(c, buf, 0.86) })) || voice(url, opt);
      if (!h) return null;
      if (name) namedCall(h);
      W.said.add(L.k); heard(L.k);
      return { h, key: L.k, place: 'whisper' };
    },
    // 你身后很远，像在门外：「{名字}，你听得见吗」
    nameFar(W) {
      const L = mixLine('nameFar', W), name = nowName(), url = L && lineUrl(L, name); if (!url) return null;
      const h = voice(url, Object.assign(PLACE.far(), { text: capOf(lineText(L, name)) }));
      if (!h) return null;
      if (name) namedCall(h);
      W.said.add(L.k); heard(L.k);
      return { h, key: L.k, place: 'far' };
    },
    breath(W) {
      if (!audioStarted()) return null;
      const h = voice(`./audio/sfx/breath_out_${pick([1, 2])}.mp3`, { close: false, behind: true, dist: 0.2, gain: -1, side: side() });
      return h ? { h, key: 'breath', place: 'whisper' } : null;
    },
    cut(W, m) {
      if (!audioLive()) return null;
      const name = nowName(), S = W.S, top = tierAt(S, secs());
      const c = [];
      for (let t = Math.max(0, m.tier || 0); t <= top; t++) c.push(...candidates(t, S, W.said).filter((L) => !L.rec && !L.nocut && lineUrl(L, name)));
      const L = pick(c);
      return L ? playLine(W, L, { cut: true, place: pick(['behind', 'side', 'whisper']) }) : null;
    },
  };
  // 合成不了的时候：高潮那几句合成好的（「{名字}，回来好吗」），再不行就预录的「你去哪儿了呀」（每次离开一次）。
  // 不再只叫一声名字：两三个字的碎句 TTS 念不好、像机器（用户 2026-12-09）
  function fallbackLine(W) {
    if (W.S < 2 || !AW.data) return null;
    const top = tierAt(W.S, secs());
    for (let t = top; t >= 0; t--) {
      const L = pick(candidates(t, W.S, W.said).filter((x) => x.rec && recUrl(x)));
      if (L) { const r = playLine(W, L); if (r) return r; }
    }
    const F = pick((AW.data.fallback || []).filter((x) => (x.s || 1) <= W.S && !W.said.has(x.k)));
    return F ? playLine(W, Object.assign({ tier: top }, F)) : null;
  }
  function sayNext(W) {
    const S = W.S, data = AW.data, top = tierAt(S, secs());
    if (data && W.nSaid > 0 && !W.lastMix) {
      const mix = Object.entries(data.mix || {}).sort(() => Math.random() - 0.5);
      for (const [k, m] of mix) {
        if (!MIX[k] || W.mixed[k] || S < (m.s || 1) || top < (m.tier || 0) || Math.random() >= m.p) continue;
        const r = MIX[k](W, m);
        if (r) { W.mixed[k] = true; W.lastMix = true; return r; }
      }
    }
    W.lastMix = false;
    let tier = top;
    if (tier > 0 && Math.random() < 0.25) tier--;
    const L = data && pickReady(W, tier);
    return (L && playLine(W, L)) || fallbackLine(W);
  }
  // 上一句说完以后等多久：越久越稀；五分钟以后多数偏短，偶尔很长
  function gapAfter(W) {
    const d = AW.data || {}, t = secs(), rows = d.gap || [[0, 14, 21], [60, 20, 32], [180, 30, 50], [300, 50, 140]];
    let row = rows[0]; for (const r of rows) if (t >= r[0]) row = r;
    const u = t >= 300 ? Math.pow(Math.random(), 2.4) : Math.random();
    return Math.max(12, row[1] + (row[2] - row[1]) * u) * 1000 * (+((d.stageMul || {})[W.S]) || 1);
  }
  const voiceOk = (W) => awayOk() && canVoice() && (micOn() || W.S >= 2);
  function vat(W, ms) {
    const due = mono() + ms;
    H.timers.push(setTimeout(() => {
      if (H.W !== W) return;
      if (mono() - due > 5000) { vat(W, rand(4000, 9000)); return; }   // 冻住过（手机）：不补，过一会儿再说
      vtick(W);
    }, ms));
  }
  function vtick(W) {
    if (!voiceOk(W)) { vat(W, rand(6000, 9000)); return; }
    if (H.mechOn || W.hush || W.quietUntil > mono()) { vat(W, rand(2500, 4000)); return; }
    let r = null;
    try { r = sayNext(W); } catch (e) { console.warn(e); }
    if (!r) { vat(W, rand(10000, 16000)); return; }
    W.nSaid++; W.lastPlace = r.place;
    H.speaking = true;
    W.log.push([secs(), 'voice:' + r.key]);
    emit('meta:awaycue', { at: secs(), line: 'voice:' + r.key, stage: W.S, n: W.n, place: r.place });
    const done = Promise.race([Promise.resolve(r.h && r.h.ended).catch(() => false), new Promise((res) => setTimeout(res, 15000))]);
    done.then(() => {
      if (H.W !== W) return;
      H.speaking = false;
      let gap = gapAfter(W);
      if (r.still) { W.quietUntil = mono() + rand(22000, 32000); gap = Math.max(gap * 1.8, 30000); }   // 「我数到十」：之后很久什么都没有，也不数
      vat(W, gap);
      prepare();                                  // 后台接着把下一句合成好
    });
  }
  function startVoice(W) {
    awayData().then(() => {
      if (H.W !== W) return;
      const f = (AW.data && AW.data.first && AW.data.first[W.S]) || [9, 13];
      vat(W, rand(f[0], f[1]) * 1000);
    });
  }
  // ---------------------------------------------------------------- 离开时的动静（见上面「离开」）
  const PLAN = {
    1: [[3000, 'tab'], [6000, 'ping'], [12000, 'at'], [18000, 'chair'], [25000, 'skip'], [32000, 'her'], [40000, 'burst', 5], [50000, 'tap'], [60000, 'musicOff']],
    2: [[3000, 'tab'], [5500, 'ping'], [9500, 'at'], [13500, 'chair'], [17000, 'spell'], [22500, 'skip'], [27500, 'her'], [33000, 'burst', 5],
      [40000, 'knock', 'right'], [46000, 'tap'], [51500, 'burst', 3], [57000, 'musicOff']],
    3: [[3000, 'tab'], [5000, 'ping'], [11500, 'at'], [15000, 'chair'], [20000, 'notify'], [24000, 'skip'], [25000, 'spell'], [28000, 'detune'],
      [33000, 'burst', 5], [47000, 'tap'], [54000, 'dead']],
    4: [[3000, 'tab'], [10000, 'at'], [13000, 'notify'], [16000, 'chair'], [18000, 'spell'], [20000, 'knock', 'left'],
      [25000, 'detune'], [35000, 'burst', 5], [40000, 'pass'], [45000, 'tap'], [57000, 'dead']],
  };
  // 一局里的大句子：到点以后轮换的下一拍就是它
  const LATER = { 2: [[62000, 'readout']], 3: [[240000, 'repost']], 4: [[150000, 'repost']] };
  const POOL = {
    1: ['at', 'burst', 'tap', 'ping', 'chair'],
    2: ['at', 'burst', 'tap', 'ping', 'knock', 'chair'],
    3: ['at', 'burst', 'tap', 'knock', 'dead', 'ping'],
    4: ['at', 'burst', 'tap', 'knock', 'pass', 'dead', 'ping'],
  };
  const GAP = { 1: [22000, 40000], 2: [18000, 34000], 3: [16000, 30000], 4: [14000, 26000] };
  const awayOk = () => !!H.W && doc.hidden && !blocked() && !pipOn();
  const synthOk = () => awayOk() && audioLive();
  const secs = () => (H.W ? Math.round((mono() - H.W.t0) / 100) / 10 : 0);
  const who = () => H.D.st.name || '新来的';
  const alive = (u) => { const C = WW.chat; return !!C && !(C.silent && C.silent.has && C.silent.has(u)); };
  const musicPlaying = () => { try { const s = WW.audio.state(); return !!(s && s.music && s.music.playing); } catch (e) { return false; } };
  // 不会因为晚了被跳过的定时器（放开死寂、还原房间声必须做）；你回来时 clear() 一起清掉
  function later(ms, fn) { H.timers.push(setTimeout(() => { try { fn(); } catch (e) { console.warn(e); } }, ms)); }
  const seenOnce = (k) => { try { return ss ? !!ss.getItem('ww5h:' + k) : !!H['_' + k]; } catch (e) { return false; } };
  function bump(k) { const W = H.W; if (!W || !k) return; W.n += k; favPaint(false); }
  // 叮：一串里的每一下都排在音频时钟上（后台的定时器一秒才醒一次，靠它排不出连着的几下）
  function pings(times, gain = -5) {
    const A = WW.audio;
    if (synthOk() && A && A.sfx) for (const d of times) A.sfx('ping', { gain: gain + rand(-1.5, 1), delay: d });
    bump(times.length);
    return true;
  }
  // 常驻观众 @ 你：真的发出来（后台时界面把 @ 提醒排着，你一回来弹出最新那条「还有 N 条」）
  const AT_ONE = [['芝士焗饭', '@{n} 人呢'], ['夜航', '@{n} 还在吗'], ['小满', '@{n}？']];
  const AT_MANY = ['@{n}', '@{n} 回来', '@{n} 人呢', '@{n} 还在吗', '@{n}？', '@{n} 看着她', '@{n} 回来啊'];
  function post(user, text) {
    const C = WW.chat;
    if (!C || !C.show || !alive(user)) return false;
    if (C.show(user, text, { now: true }) == null) return false;
    H.posted.crowd++;
    return true;
  }
  function unhushW(W) {
    if (!W || !W.hush) return;
    const tok = W.hush; W.hush = 0;
    try { if (tok > 0 && WW.fx && WW.fx.unhush) WW.fx.unhush(tok); else WW.audio?.cut?.('restore'); } catch (e) { /* ignore */ }
  }
  // 每一下：做了返回 true（或者实际做的那一下的名字），没做返回 false（轮换会换下一个）
  const CUE = {
    tab() { saveTitle(); if (!H.favEye) setTitle(AT + H.prevTitle); bump(1); return true; },
    // 叫魂（赛博阴气，js/yinqi.js）：标题像笔仙那样一个字一个字拼出「回来」，几秒一个字；拼完停在那儿，你回来时 untab 还原
    spell() {
      saveTitle(); clearTimeout(H.rotT);
      const word = '回来';
      let i = 1;
      setTitle(word.slice(0, 1));
      const step = () => { if (!doc.hidden || !H.W) return; i++; setTitle(word.slice(0, i)); if (i < word.length) H.rotT = setTimeout(step, rand(3200, 4800)); };
      H.rotT = setTimeout(step, rand(3200, 4800));
      return 'spell';
    },
    ping(n) { return pings(n === 2 ? [0, rand(0.15, 0.24)] : [0]); },
    at() {
      const one = pick(AT_ONE.filter(([u]) => alive(u)));
      pings([0, rand(0.15, 0.24)]);
      if (one) post(one[0], one[1].replace('{n}', who()));
      return true;
    },
    burst(n = 5) {
      const C = WW.chat, users = ((C && C.regulars) || []).filter(alive);
      const lines = AT_MANY.slice().sort(() => Math.random() - 0.5).slice(0, n), times = [];
      let t = 0;
      for (let i = 0; i < lines.length; i++) { times.push(Math.round(t * 100) / 100); t += rand(0.2, 0.75); }
      pings(times, -4);
      if (!users.length) return true;
      let u = Math.floor(Math.random() * users.length);
      lines.forEach((tx, i) => {
        u = (u + 1 + (users.length > 2 && Math.random() < 0.4 ? 1 : 0)) % users.length;
        const user = users[u];
        at(times[i] * 1000, () => { if (awayOk()) post(user, tx.replace('{n}', who())); });
      });
      return true;
    },
    // 笔声停了，她的椅子响了一声（没人看着，她才会动）
    chair() { const A = WW.audio; if (!synthOk()) return false; H.penOff = true; A.pen?.(false); A.sfx?.('chair'); return true; },
    skip() { if (!synthOk() || !musicPlaying()) return false; WW.audio.music.distort('skip', { back: 0.42 }); return true; },
    her() {
      const C = WW.chat; if (!C || !C.show) return false;
      const ok = C.show('雾雾', '人呢') != null;
      if (ok) H.posted.crowd++;
      pings([0]);
      return ok;
    },
    // 笔在桌上一下一下地敲（不耐烦）：先让她停笔
    tap() {
      const A = WW.audio; if (!synthOk() || !A.penTap) return false;
      H.penOff = true; A.pen?.(false);
      const h = A.penTap({}); if (h && h.stop) H.voices.push(h);
      return true;
    },
    musicOff() {
      const W = H.W; if (!synthOk() || !musicPlaying() || !WW.audio.music.setEnabled) return false;
      WW.audio.music.setEnabled(false); W.musicOff = true;
      return true;
    },
    knock(side) {
      const A = WW.audio; if (!synthOk() || !A.knock) return false;
      A.knock({ side: side || pick(['left', 'right']), n: 3 });
      return true;
    },
    // 歌慢慢变调（像磁带拖慢），一直降到死寂那一下
    detune() {
      const A = WW.audio, W = H.W; if (!synthOk() || !musicPlaying() || !A.music.rate) return false;
      if (W.rate0 == null) { try { W.rate0 = +A.state().music.rate || 1; } catch (e) { W.rate0 = 1; } }
      A.music.distort('skip', { back: 0.3 });
      A.music.rate(W.rate0 * 0.93, { over: 24 });
      return true;
    },
    // 整个房间突然死寂（歌、雨、房间声全没），几秒后一口很近的气，然后房间声回来；歌不回来
    dead() {
      const A = WW.audio, W = H.W; if (!synthOk() || W.hush || H.speaking) return false;
      W.hush = (WW.fx && WW.fx.hush && WW.fx.hush()) || (A.cut('silence'), -1);
      if (musicPlaying() && A.music.setEnabled) { A.music.setEnabled(false); W.musicOff = true; }
      later(rand(3200, 4400), () => {
        if (H.W !== W) return;
        const h = doc.hidden && audioLive() && A.sent ? A.sent({ enter: false, side: pick(['left', 'right']), gain: 1 }) : null;
        Promise.resolve(h && h.ended).catch(() => null).then(() => later(rand(900, 1500), () => { if (H.W === W) unhushW(W); }));
      });
      return true;
    },
    // 脚步从左往右走过你身后（你自己的房间）
    pass() {
      const A = WW.audio; if (!synthOk() || !A.steps) return false;
      const h = A.steps({ from: 'pass', dir: 'ltr' }); if (h && h.stop) H.voices.push(h);
      return true;
    },
    notify() {
      const name = H.D.st.name || '';
      tabLook([AT + saveTitle(), '在吗', name ? `${name}？` : null, '回来']);
      if (name) WW.meta?.notify?.(`雾雾：${name}？`);   // 系统通知发不了：页面里的卡片，回来时它在那儿；每局最多两条
      return true;
    },
    // 第二段（一局一次）：叮一声，机械声「{名字}说：{你最后一句}」，同一刻这句以你的名字出现在弹幕里
    readout() {
      if (!canVoice() || !H.D.st.name || !once('read60')) return false;
      const l = ownLines(); if (!l.length) return false;
      readOut(l[l.length - 1], true);
      return true;
    },
    repost() { const l = ownLines(); if (!l.length || !H.D.st.name) return false; readOut(pick(l), canVoice()); return true; },
  };
  function fire(W, k, arg) {
    if (H.W !== W || !awayOk() || W.quietUntil > mono()) return false;
    let r = false;
    try { r = CUE[k](arg); } catch (e) { console.warn(e); }
    if (!r) return false;
    const line = typeof r === 'string' ? r : k;
    W.log.push([secs(), line]);
    emit('meta:awaycue', { at: secs(), line, stage: W.S, n: W.n });
    return true;
  }
  // 一分钟以后：轮换，到点的大句子先来；五分钟以后间隔 40–120 秒，多数偏短（u^2.4），偶尔很长
  function loop(W) {
    const ms = mono() - W.t0 < 300000 ? rand(GAP[W.S][0], GAP[W.S][1]) : 40000 + 80000 * Math.pow(Math.random(), 2.4);
    const due = mono() + ms;
    H.timers.push(setTimeout(() => {
      if (H.W !== W) return;
      if (mono() - due <= 5000) rotate(W);        // 冻住过（手机）：这一下不补，接着排下一下
      loop(W);
    }, ms));
  }
  function rotate(W) {
    const t = mono() - W.t0;
    const i = W.later.findIndex(([ms]) => ms <= t);
    if (i >= 0) { const [, k, arg] = W.later.splice(i, 1)[0]; if (fire(W, k, arg)) return; }
    const pool = POOL[W.S].filter((k) => !W.recent.includes(k)).sort(() => Math.random() - 0.5);
    for (const k of pool) if (fire(W, k)) { W.recent.push(k); if (W.recent.length > 2) W.recent.shift(); return; }
  }
  // 她停了笔：你不在的这段时间里，舞台那边再落笔也不出笔声
  function penGuard() {
    if (H.penWired || !(WW.stage && WW.stage.on)) return;
    H.penWired = true;
    WW.stage.on('pen', (p) => { if (H.penOff && doc.hidden && (p && typeof p === 'object' ? p.on : p)) { try { WW.audio?.pen?.(false); } catch (e) { /* ignore */ } } });
  }
  // 这一次离开结束（回来、或者又一次 visibilitychange）：放开死寂、歌的音高和开关还原
  function endAway() {
    const W = H.W; H.W = null; H.penOff = false; H.speaking = false;
    if (!W) return null;
    const A = WW.audio;
    unhushW(W);
    try { if (W.rate0 != null && A && A.music && A.music.rate) A.music.rate(W.rate0); } catch (e) { /* ignore */ }
    try { if (W.musicOff && A && A.music && A.music.setEnabled) A.music.setEnabled(true); } catch (e) { /* ignore */ }
    return W;
  }
  function onHide() {
    const D = H.D; if (!D) return;
    const st = D.st;
    H.hiddenAt = mono(); H.lastHiddenAt = now(); H.zaimaAt = 0; H.posted = { self: 0, crowd: 0 };
    clear(); endAway();
    emit('meta:away', { stage: st.stage, aftermath: H.after, pip: pipOn() });
    if (blocked()) return;
    if (st.ended && !H.after) return;
    // 余波：标签页标题是「在吗」，图标在眨眼
    if (H.after) { tabLook(['在吗']); return; }
    if (pipOn()) return;
    const S = Math.max(1, Math.min(4, +st.stage || 1));
    const W = (H.W = { t0: mono(), S, n: 0, log: [], recent: [], later: (LATER[S] || []).map((x) => x.slice()), hush: 0, musicOff: false, rate0: null,
      said: new Set(), mixed: {}, nSaid: 0, lastPlace: null, lastMix: false, quietUntil: 0 });
    let last = 0;
    for (const [ms, k, arg] of PLAN[S]) { const t = Math.max(2500, ms + rand(-700, 700)); last = Math.max(last, t); at(t, () => fire(W, k, arg)); }
    later(last, () => { if (H.W === W) loop(W); });
    startVoice(W);
    penGuard();
  }

  // 回来以后：常驻观众问一句。第一次「你去哪了」，之后多半是一个「?」。怕，不是开玩笑（docs/v5-motives.md）
  function whereLine(st, away) {
    const C = WW.chat; if (!C || !C.show) return;
    const said = st.said || (st.said = {});
    if (+st.stage === 3 && away >= 20000 && !said['meta:away27']) return;     // meta.js 让 27 说那句，不叠
    const first = !said['meta:where1'];
    if (!first && Math.random() < 0.35) return;
    const regs = ((C.regulars) || []).filter(alive);
    const u = first ? ['芝士焗饭', '小满', '夜航'].find(alive) : pick(regs.filter((x) => x !== '27'));
    if (!u) return;
    setTimeout(() => {
      if (doc.hidden || WW.climax?.running || H.D.hold || calm()) return;
      if (C.show(u, first ? '你去哪了' : '?') != null && first) { said['meta:where1'] = true; try { H.D.save?.(); } catch (e) { /* ignore */ } }
      emit('meta:whereline', { user: u, first });
    }, rand(2600, 4200));
  }

  // ---------------------------------------------------------------- 回来
  function onShow() {
    const D = H.D; if (!D) return;
    const st = D.st;
    clear();
    const W = endAway();
    untab();
    hush();
    maybePrepare(5000);
    if (!H.hiddenAt) return;
    // 走了多久：单调时钟和墙上的钟取大的（手机锁屏睡着时单调时钟可能不走；电脑校时会让墙上的钟往回跳）
    const away = Math.round(Math.max(mono() - H.hiddenAt, now() - H.lastHiddenAt));
    H.hiddenAt = 0;
    const pip = !!(WW.meta && WW.meta.pipAway);          // 你开着小窗走的：你一直看着她
    const live = !WW.climax?.running && !D.hold && !st.ended;
    const haunt = live && !calm() && st.stage >= 3;
    const game = !!((WW.games && WW.games.running) || D.gameOn);   // 小游戏自己管你走开这件事（比如笔仙松手），这里不再多灭一朵
    const flame = haunt && away > 20000 && !pip && !game;
    // 第一帧画出来之前就定好她在不在椅子上、在看哪儿
    const beat = live ? returnBeat(away, st, pip) : { empty: 0, stare: false, after: 0, beat: false };
    // 你不在时她叫过你的名字：叫完 8 秒内回来＝应声
    const nc = H.nameCall; H.nameCall = null;
    const cb = !!nc && live && haunt && !pip && !game && !beat.beat && st.stage < 5 && !D.herStaring;
    const inWindow = !!nc && mono() - (nc.end || nc.at + 4000) <= 8000;
    if (nc && inWindow && live && !pip) answered('return');
    if (cb) callback(inWindow);
    const n = H.posted || { self: 0, crowd: 0 };
    emit('meta:returned', { awayMs: away, secs: Math.round(away / 1000), stage: st.stage, flame, pip, posted: n.self, backlog: n.crowd, empty: beat.empty, stare: beat.stare || cb, after: beat.after, beat: beat.beat, callback: cb, answered: !!nc && inWindow, aftermath: H.after, cues: W ? W.log.length : 0 });
    if (!live) return;
    if (W && W.log.length && away >= 8000 && !pip && !game && !beat.beat && !cb && st.stage < 5) whereLine(st, away);
    // 离开超过 20 秒：回来时你亲眼看着一朵火灭掉（每次离开最多一朵；开着小窗看着她的不算）。
    // 椅子空着 / 她应你的那一回，等那一下做完了再灭，不叠在一起
    if (flame) setTimeout(() => { if (doc.hidden) return; if (WW.meta?.flameOut) WW.meta.flameOut('away'); else flameOutFallback(); }, beat.empty ? beat.after + 1200 : cb ? 8400 : 1400);
    // meta.js 没接上的话：她至少看你两秒
    if (!(WW.meta && WW.meta.inited) && haunt && !pip && !beat.stare && !cb && away >= 8000) {
      snapLook(8000); setTimeout(() => settle(), 8000);
    }
  }

  // 应声：和导演共用 st.nameAns（直播里她叫你、你在弹幕里答应，导演也加一）
  function answered(via) {
    const D = H.D, st = D.st;
    st.nameAns = (+st.nameAns || 0) + 1;
    try { D.save?.(); } catch (e) { /* ignore */ }
    emit('story:nameAnswered', { n: st.nameAns, via });
    return st.nameAns;
  }
  // 她叫过你，你回来了。她已经在看镜头（她听见你回来了）。
  //   「听到有人叫你名字，请先沉默三秒」：回来以后三秒内一个字都没打，她什么都不说，只是看着你，然后低头接着写。
  //   三秒内打了字（也算应声）：第一次她打一个「嗯」；之后什么都不说，只是看着。谁都不点破。
  function callback(inWindow) {
    const D = H.D, st = D.st, S = WW.stage;
    if (!S || !S.gaze) return;
    const lock = (ms) => { D.herStaring = true; clearTimeout(H.cbLock); H.cbLock = setTimeout(() => { D.herStaring = false; }, ms); };
    snapLook(8000);                     // 第一帧她就已经直勾勾地看着屏幕，盯 8 秒
    lock(8200);
    setTimeout(() => settle(), 8000);
    let typed = false;
    const off = WW.bus?.on?.('chat:input', (p) => { if (p && String(p.value || '').trim()) typed = true; });
    setTimeout(() => {
      try { off && off(); } catch (e) { /* ignore */ }
      if (doc.hidden || WW.climax?.running || calm() || D.hold) return;
      if (typed && !inWindow) answered('type');
      const k = +st.nameAns || 0, said = st.said || (st.said = {});
      const hm = typed && k === 1 && !said['meta:ansHm'];
      if (hm) { said['meta:ansHm'] = true; try { D.save?.(); } catch (e) { /* ignore */ } WW.chat?.herType?.('嗯', { raw: true, glance: false }); }
      emit('meta:callback', { kind: hm ? 'hm' : typed || inWindow ? 'stare' : 'silent', n: k });
    }, 3000);
  }

  // 回来时她的样子。可怕的是她在哪儿、只有你看见了，不是她不在。弹幕不大惊小怪，歌照放，什么都不宣布。
  // 导演的拍子优先：安静段、高潮、小游戏、暂停、下播以后、开着小窗、弹窗挡着直播、她正在盯人时都不做。
  //   第一、二段，走开 8 秒以上：第一帧她已经在直勾勾地看着屏幕，盯 8 秒，再慢慢低回去写。
  //   第二段，走开 45 秒以上（一局一次）：第一帧她就已经整个转过来对着镜头，一动不动、不眨眼、嘴微微张着，像你走了以后一直这样；
  //     8 秒后硬切回写字（没有过渡），她从不承认。没人提；大约 20 秒后 27 打「你走的时候她就这样了」，没人接。
  //   第三段起，走开 20 秒以上（一局一次）：第一帧椅子是空的，她的身形就站在椅子正后面，一动不动；8 秒后硬切：她坐在那儿写字，不看你。
  //     最多一个老观众打一个「？」。然后才灭火。
  // 返回 {empty: 空椅子的毫秒数, stare: 她是不是已经在看你（meta 就不再盯一次）, after: 这一套多久做完, beat: 做了大的那一下}
  function returnBeat(away, st, pip) {
    const D = H.D, S = WW.stage, none = { empty: 0, stare: false, after: 0, beat: false };
    if (!S || !S.gaze || pip || away < 8000 || st.ended || st.stage >= 5 || calm() || D.hold || WW.climax?.running || gameOn() || D.clipOpen || D.modalOpen || D.herStaring) return none;
    const said = st.said || (st.said = {});
    const mark = (k) => { said['meta:' + k] = true; try { D.save?.(); } catch (e) { /* ignore */ } };
    const ff = (n = 10) => { try { if (S.step) for (let i = 0; i < n; i++) S.step(0.12); } catch (e) { /* ignore */ } };   // 直接做完：这一帧就已经是那样
    const lock = (ms) => { D.herStaring = true; setTimeout(() => { D.herStaring = false; }, ms); };   // 这期间导演的拍子先等等
    const C = WW.chat, alive = (u) => !!(C && C.viewerSays) && !(C.silent && C.silent.has && C.silent.has(u));
    const say = (users, text, ms) => setTimeout(() => { if (doc.hidden || WW.climax?.running) return; const u = users.find(alive); if (u) C.viewerSays(u, text); }, ms);
    if (st.stage === 2 && away >= 45000 && !said['meta:empty2'] && S.freezeBody) {
      mark('empty2');
      S.headTo?.('camera', { ms: 300, hold: 9000 });
      try { S.expression?.('surprised', 0.12, 0, 9000); } catch (e) { /* ignore */ }
      ff(12);
      S.freezeBody(8000, { glance: false, target: 'camera' });
      lock(8600);
      // 像直播卡住了：回来那一帧房间的声音掉没了（只是死寂，不响）；她动起来的那一帧声音原样回来
      const tok = WW.fx?.hush?.() || 0;
      setTimeout(() => {
        try { S.unfreezeBody?.(); S.expression?.('neutral', 0, 0); } catch (e) { /* ignore */ }
        try { WW.fx?.unhush?.(tok); } catch (e) { /* ignore */ }
        S.gaze('desk'); ff(14);
      }, 8000);
      if (!said['meta:empty2_27']) { said['meta:empty2_27'] = true; say(['27'], '你走的时候她就这样了', rand(19000, 22000)); }
      emit('meta:returnbeat', { stage: 2, kind: 'frozen', ms: 8000 });
      return { empty: 0, stare: true, after: 8000, beat: true };
    }
    if (st.stage >= 3 && away >= 20000 && !said['meta:empty3'] && S.hideHer && S.figures) {
      mark('empty3');
      S.figures(1, { preset: 'behind' });
      S.hideHer(true, { ms: 0 });
      lock(8600);
      const tok = WW.fx?.hush?.() || 0;            // 椅子空着、后面站着人：房间同一帧死寂，她回来的那一帧声音回来
      if (Math.random() < 0.6) say(['小满', '芝士焗饭'], '？', rand(3500, 5500));
      setTimeout(() => {
        try { S.figures(0); } catch (e) { /* ignore */ }
        try { WW.fx?.unhush?.(tok); } catch (e) { /* ignore */ }
        S.gaze('desk');
        S.hideHer(false, { ms: 0 });
        ff(6);
      }, 8000);
      emit('meta:returnbeat', { stage: st.stage, kind: 'behind', ms: 8000 });
      return { empty: 8000, stare: true, after: 8000, beat: true };
    }
    if (st.stage <= 2) {
      snapLook(8000);
      lock(8200);
      setTimeout(() => settle(), 8000);
      return { empty: 0, stare: true, after: 8000, beat: false };
    }
    return none;
  }

  // 你一回来：正在念的、正在贴耳说的，立刻停
  function hush() {
    try { if (H.mechOn && root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    H.mechOn = false;
    for (const v of H.voices.splice(0)) { try { v.stop(); } catch (e) { /* ignore */ } }
  }
  // 你不在时弹幕区里出现的一行（真的在那一刻发出去：时间就是那一刻）
  function pushLine(i) {
    const U = WW.ui && WW.ui.chat, C = WW.chat, st = H.D.st;
    if (!U || !U.push) return;
    if (i.self) { U.push({ user: st.name, text: i.text, self: true, kind: 'self', time: new Date(i.at), avatar: st.avatar }, { quiet: true }); return; }
    const her = i.user === '雾雾';
    const mem = ((C && C.data && C.data.members) || []).find((m) => m.name === i.user);
    U.push({
      user: i.user, text: i.text, kind: her ? 'her' : 'viewer', time: new Date(i.at),
      color: C && C.colors ? C.colors[i.user] : undefined,
      badge: C && C.levels && C.levels[i.user] ? '雾里 Lv.' + C.levels[i.user] : undefined,
      avatar: her ? 'her' : (mem && mem.avatar) || 'default',
    }, { quiet: true });
    if (C && C.recent) { C.recent.push({ id: null, user: i.user, text: i.text, self: false, her, at: i.at }); if (C.recent.length > 40) C.recent.shift(); }
  }
  function flameOutFallback() {
    const G = WW.games && WW.games.flames;
    if (G && G.out) { if (G.count > 0) { const n = G.out('away'); emit('meta:flame', { reason: 'away', count: n }); } return; }
    const F = WW.ui && WW.ui.flames;
    if (F && F.set && F.get() > 0) emit('meta:flame', { reason: 'away', count: F.set(F.get() - 1) });
  }

  // ---------------------------------------------------------------- 余波：晚上九点，页面还开着
  // 系统通知「{名字}，我在。」（一天一条，几个标签页也只一条）；发不了系统通知（http 站点 / 没允许）就是页面里的一张卡片。发 meta:nine 给导演
  function schedule21() {
    clearTimeout(H.t21);
    const d = new Date(), t = new Date(d);
    t.setHours(21, 0, 0, 0);
    if (t <= d) t.setDate(t.getDate() + 1);
    H.t21 = setTimeout(() => { fire21(); schedule21(); }, t - d + 400);
  }
  function fire21() {
    const st = H.D && H.D.st;
    if (!st || !st.name) return;
    emit('meta:nine', { hidden: doc.hidden });
    const key = 'ww5h:n21:' + new Date().toDateString();
    try { if (root.localStorage.getItem(key)) return; root.localStorage.setItem(key, '1'); } catch (e) { /* ignore */ }
    const body = `${st.name}，九点了，你的位置还空着`;
    if (WW.meta?.notify) { WW.meta.notify(body, { after: true, tag: 'ww5-21' }); return; }
    try {
      if (root.isSecureContext !== false && 'Notification' in root && root.Notification.permission === 'granted') {
        const n = new root.Notification('雾雾的自习室', { body, icon: './img/ui/av-her.svg', tag: 'ww5-21' });
        n.onclick = () => { root.focus(); n.close(); };
        return;
      }
    } catch (e) { /* fall through to the in-page card */ }
    try { WW.ui?.inpageNotify?.({ from: '雾雾', avatar: './img/ui/av-her.svg', text: body, kind: 'dm', at: Date.now(), ms: 9000 }); } catch (e) { /* ignore */ }
  }

  Object.defineProperty(H, 'lastHidden', { get: () => H.lastHiddenAt });
  WW.haunt = H;
})(window);
