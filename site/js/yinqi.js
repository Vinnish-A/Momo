// 赛博阴气（站长 2026-12-09：「背景里，作为赛博笔仙要有一些赛博阴气的装饰，思考怎么把民俗恐怖网络化」）。
// 全是背景里的、很容易错过的东西，每一样都稀少、看段落、和声音同一帧（docs/lore.md：网页 = 那张纸）。谁都不解释。
//
//   网页即灵堂
//     · 陪伴榜：开着榜的时候（S2 起），某一行闪一帧成黑底白字的牌位：被带走的人 / 被移出过的人，头像褪成遗照。硬嘶声 yq_hiss
//     · 积分的金币：S2 起偶尔闪一帧成方孔纸钱。纸钱声 yq_rustle
//     · 「清除本站观看记录」：刷新之前 1.5 秒，页面从四边往里烧，像纸（director.resetAll 调 WW.yinqi.burn()）。烧纸声 yq_burn + flame
//   转发保平安（站长定：明着来）
//     · 玩一会手机（stage/phonebreak.js，S2 起四成）：她停在一条上，不笑，打「转一下」，弹幕里是她转发的转发符；
//       常驻一个两个跟着转（「小满 转发了这条消息」+ 小卡），小满「转了」。每条转发同一帧一声轻提示音（ping_soft），符那一下加纸声
//     · 你分享（信息栏「分享」，ui/share.js）或从本页复制本站地址（meta.js onCopy 先问这里）：S2 起剪贴板里是转发符的话 + 地址，
//       同一刻弹幕里多一条「你 转发了这条消息」；第一次常驻会跟着转一下。只在你自己的复制 / 分享动作里写剪贴板
//   叫魂和头七
//     · 标签页标题（haunt.js 的 spell 拍子）：你切走以后像笔仙一样一个字一个字拼出「回来」，回来还原
//     · 「第1031天」（画面左上角、直播标题）：S3 起偶尔闪一帧「头七」，同一帧跳碟声 cd_tick
//     · 画面坏掉的时候（stage:corrupt、decay 的撕裂；S3 起）：直播画面的噪点里浮着很淡的「南无阿弥陀佛」
// 次数记在 sessionStorage（momo:yinqi:*，清除记录和被踢都会一起清掉），不记任何玩家的话。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const Y = (WW.yinqi = WW.yinqi || {});
  const D = () => WW.director || null;
  const st = () => (D() && D().st) || {};
  const stage = () => +st().stage || 0;
  const U = () => WW.ui || {};
  const _ = () => (WW.ui && WW.ui._) || null;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const safe = () => !!WW.safeMode;
  const climax = () => !!(WW.climax && WW.climax.running);
  const live = () => !doc.hidden && !climax() && !st().ended && !D()?.hold;
  const modalUp = () => { try { const u = _(); return !!(u && u.modal && u.modal.top && u.modal.top()); } catch (e) { return false; } };

  // ---------------------------------------------------------------- 次数（这一次打开页面里）
  const SS = (() => { try { return root.sessionStorage; } catch (e) { return null; } })();
  const mem = {};
  function getN(k) { try { return +(SS ? SS.getItem('momo:yinqi:' + k) : mem[k]) || 0; } catch (e) { return +mem[k] || 0; } }
  function setN(k, v) { mem[k] = v; try { if (SS) SS.setItem('momo:yinqi:' + k, String(v)); } catch (e) { /* ignore */ } }
  const bump = (k) => { const n = getN(k + 'N') + 1; setN(k + 'N', n); setN(k + 'At', Date.now()); return n; };
  const since = (k) => Date.now() - (getN(k + 'At') || 0);

  // ---------------------------------------------------------------- 声音
  function sfx(name, o) { try { const A = WW.audio; if (A && A.started && A.sfx) return A.sfx(name, o || {}); } catch (e) { /* 没声音也照样 */ } return null; }
  let pre = false;
  function preload() {
    if (pre) return; const A = WW.audio; if (!A || !A.preload) return;
    pre = true; try { A.preload(['yq_rustle', 'yq_burn', 'yq_hiss', 'ping_soft', 'cd_tick']); } catch (e) { pre = false; }
  }
  // 闪一帧：on() 在这一帧画之前改、声音同一刻起；下一帧画之前改回去（frames 帧）
  function flashFrames(on, off, sound, frames = 4) {   // 4 帧（约 66 毫秒）：一帧 16 毫秒几乎没人看得见，4 帧是「好像看到了什么」
    return new Promise((res) => {
      requestAnimationFrame(() => {
        let ok = false;
        try { ok = on() !== false; } catch (e) { ok = false; }
        if (!ok) { res(false); return; }
        if (sound) sfx(sound[0], sound[1]);
        const held = !!Y._hold;         // Y._hold：测试截图时一直停着，直到 Y._hold 改回 0（?dev）
        let n = frames;
        const step = () => { if (held ? Y._hold : --n > 0) { requestAnimationFrame(step); return; } try { off(); } catch (e) { /* ignore */ } res(true); };
        requestAnimationFrame(step);
      });
    });
  }
  function inView(n) {
    if (!n || !n.isConnected) return false;
    const r = n.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < root.innerHeight && r.right > 0 && r.left < root.innerWidth;
  }
  const decode = (src) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(true)); im.onerror = () => res(false); im.src = src; });

  // ================================================================ 1a 陪伴榜：牌位
  // 被带走的那几只手（lore §3），右边写他们被带走的那一天；被移出过的真名字（WW.board 的 kicked）不写日子
  const TAKEN = [['橘子汽水', 412], ['阿柚', 655], ['小林', 868]];
  function tabletName() {
    const kicked = ((WW.board && WW.board.data && WW.board.data() && WW.board.data().kicked) || []).filter((n) => n && n !== st().name).slice(0, 4);
    const pool = TAKEN.slice();
    for (const k of kicked) pool.push([k, 0]);
    if (Math.random() < 0.12) return ['房主', 1];
    return pick(pool);
  }
  let tabT = 0;
  function onBoardOpen() {
    clearTimeout(tabT);
    if (stage() < 2 || getN('tabN') >= 2 || (getN('tabN') && since('tab') < 6 * 60000)) return;
    if (Math.random() > (stage() >= 3 ? 0.7 : 0.45)) return;
    const who = tabletName();
    const u = _(); if (!u) return;
    const av = u.avatarUrl(null, who[0]);
    decode(av).then(() => { tabT = setTimeout(() => tablet(who, av), rand(2600, 8000)); });
  }
  function tablet(who, av) {
    const panel = doc.getElementById('lb-panel');
    if (!panel || panel.hidden || !live() || stage() < 2) return false;
    const rows = [...panel.querySelectorAll('.lb-list:not(.lb-ends) .lb-row')].slice(1).filter((r) => !r.classList.contains('is-me') && inView(r));
    if (!rows.length) return false;
    const row = pick(rows.slice(0, 8));
    let kids = null;
    bump('tab');
    return flashFrames(() => {
      kids = [...row.childNodes];
      const u = _(), { el } = u;
      const img = el('img', { class: 'lb-av', src: av, alt: '' });
      row.classList.add('yq-tablet');
      row.replaceChildren(el('span', { class: 'lb-rk' }), img, el('span', { class: 'lb-nm' }, el('span', { class: 'lb-n', text: who[0] }), el('small', { class: 'yq-tb-w', text: '之位' })),
        el('span', { class: 'lb-v', text: who[1] ? '第' + who[1] + '天' : '' }));
    }, () => { row.classList.remove('yq-tablet'); if (kids) row.replaceChildren(...kids); }, ['yq_hiss', { gain: -1 }]);
  }

  // ================================================================ 1b 积分：纸钱
  const MING = '<svg class="ic yq-ming" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l1.5 1.1 1.8-.4.9 1.6 1.8.5.1 1.8 1.5 1.1-.6 1.8.9 1.6-1.3 1.3.2 1.8-1.7.7-.5 1.8-1.8.1-1.1 1.5-1.8-.6-1.6.9-1.3-1.3-1.8.2-.7-1.7-1.8-.5-.1-1.8-1.5-1.1.6-1.8-.9-1.6 1.3-1.3-.2-1.8 1.7-.7.5-1.8 1.8-.1z" fill="#d8bf86" stroke="#6b5324" stroke-width=".7"/>' +
    '<circle cx="12" cy="12" r="6.3" fill="none" stroke="#8c6b2c" stroke-width=".8"/><rect x="9.9" y="9.9" width="4.2" height="4.2" fill="#14100c"/>' +
    '<path d="M11.2 6.6h1.6M12 6.2v1.8M11 16.5h2M11.6 15.9l.8 1.2M6.7 11.3v1.5M7.4 11.2v1.7M16.6 11.2v1.6M17.3 11.6h-1.2" stroke="#a3231c" stroke-width=".7" stroke-linecap="round"/></svg>';
  function onPoints() {
    if (stage() < 2 || !live() || modalUp() || getN('coinN') >= 2 || since('coin') < 8 * 60000) return;
    if (Math.random() > 0.15) return;
    coin();
  }
  function coin() {
    const ic = doc.querySelector('.act-points > svg.ic');
    if (!ic || !inView(ic)) return Promise.resolve(false);
    bump('coin');
    let m = null;
    return flashFrames(() => {
      const t = doc.createElement('template'); t.innerHTML = MING; m = t.content.firstElementChild;
      ic.replaceWith(m);
    }, () => { if (m && m.isConnected) m.replaceWith(ic); }, ['yq_rustle', { gain: -2 }]);
  }

  // ================================================================ 1c 清除记录：纸从四边烧进来
  // 低分辨率画布（屏幕的 1/6），每帧按「离边的距离 - 噪声」和往里推的火线比：外面烧黑、火线一圈橘红、里面一圈焦黄。四个角先烧。
  // director.resetAll 用返回的毫秒数推迟刷新。不拦你：你已经点了清除。
  Y.burn = function () {
    if (Y._burn) return 1550;
    const W = Math.max(1, root.innerWidth), H = Math.max(1, root.innerHeight), s = 3;
    const w = Math.ceil(W / s), h = Math.ceil(H / s);
    const cv = doc.createElement('canvas'); cv.width = w; cv.height = h; cv.className = 'yq-burn'; cv.setAttribute('aria-hidden', 'true');
    let g;
    try { g = cv.getContext('2d'); } catch (e) { g = null; }
    if (!g) return 400;
    doc.body.append(cv);
    Y._burn = cv;
    // 两层值噪声
    const grid = (k) => { const gw = Math.ceil(w / k) + 2, gh = Math.ceil(h / k) + 2, a = new Float32Array(gw * gh); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return { k, gw, a }; };
    const G1 = grid(28), G2 = grid(7);
    const smp = (G, x, y) => { const fx = x / G.k, fy = y / G.k, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), a = G.a, gw = G.gw;
      const v00 = a[iy * gw + ix], v10 = a[iy * gw + ix + 1], v01 = a[(iy + 1) * gw + ix], v11 = a[(iy + 1) * gw + ix + 1];
      return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy; };
    const half = Math.min(w, h) / 2, base = new Float32Array(w * h), grain = new Uint8Array(w * h);
    for (let i = 0; i < grain.length; i++) grain[i] = Math.random() * 14;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = Math.min(x, w - 1 - x) / half, dy = Math.min(y, h - 1 - y) / half;
      const d = Math.min(dx, dy) * 0.72 + Math.sqrt(dx * dy) * 0.28;
      base[y * w + x] = d - 0.2 * smp(G1, x, y) - 0.06 * smp(G2, x, y);
    }
    const img = g.createImageData(w, h), px = img.data;
    const T = 1500, t0 = performance.now(), calm = safe();
    sfx('yq_burn', { gain: 0 });
    sfx('flame', { gain: -3 });
    const frame = (now) => {
      const u = Math.min(1, (now - t0) / T), e = u * u * (3 - 2 * u), front = -0.2 + e * 0.62;
      const fl = calm ? 0 : 0.012 * Math.sin(now / 37);
      for (let i = 0; i < base.length; i++) {
        const v = base[i] - front, j = i * 4;
        if (v > 0.13) { px[j + 3] = 0; continue; }
        // 焦黄（往里一圈）→ 火线（橘红到黄）→ 烧黑的灰；边都是软的
        const sc = v > 0 ? Math.pow(1 - v / 0.13, 1.6) : 1;
        const rd = (v - 0.005 - fl) / 0.008, rim = Math.exp(-rd * rd);
        const ash = Math.min(1, Math.max(0, (0.002 - v) / 0.012));
        const grit = grain[i];
        let r = 66, gg = 34, b = 12, a = 238 * sc;
        r += (255 - r) * rim; gg += (80 + 110 * rim * rim - gg) * rim; b += (18 + 40 * rim * rim - b) * rim; a = Math.max(a, 250 * rim);
        r += (14 + grit - r) * ash; gg += (11 + grit - gg) * ash; b += (9 + grit - b) * ash; a += (255 - a) * ash;
        px[j] = r; px[j + 1] = gg; px[j + 2] = b; px[j + 3] = a;
      }
      g.putImageData(img, 0, 0);
      if (u < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    try { WW.bus && WW.bus.emit('yinqi:burn', {}); } catch (e) { /* ignore */ }
    return 1550;
  };

  // ================================================================ 2 转发保平安
  const FU_TEXT = (url) => `【转发保平安】${(U().siteName && U().siteName()) || '寞寞的自习室'} ${url}\n看到的人转发给三个人 不然她今晚来找你`;
  const pageUrl = () => root.location.origin + root.location.pathname;
  const alive = (u) => { const C = WW.chat; return !!(C && C.silent && !C.silent.has(u)); };
  // 一条转发。who: '寞寞'（原帖，整张符）| 常驻名字 | 'self'
  function forward(who) {
    const C = U().chat; if (!C || !C.push) return null;
    const isHer = who === '寞寞';
    let m;
    if (isHer) m = { kind: 'fu', user: '寞寞', her: true, avatar: 'her', time: new Date() };
    else if (who === 'self') { const me = (C.self && C.self()) || {}; m = { kind: 'fu', fwd: true, self: true, user: me.name || st().name || '', avatar: me.avatar || st().avatar, time: new Date() }; }
    else m = { kind: 'fu', fwd: true, user: who, time: new Date() };
    const id = C.push(m, { now: true });
    sfx('ping_soft', { gain: -3 });
    if (isHer) sfx('yq_rustle', { gain: -4 });
    return id;
  }
  // 她那张符，然后常驻跟着转：小满先（「转了」），有时再一个。被移出过两次以上：常驻不跟（他们躲着你，也躲着这个）
  Y.fuChain = async function () {
    preload();
    if (forward('寞寞') == null) return false;
    try { WW.bus && WW.bus.emit('yinqi:fu', { who: '寞寞' }); } catch (e) { /* ignore */ }
    const tier = D() && D().kickTier ? D().kickTier() : 0;
    if (tier >= 3) return true;
    const regs = ['小满', '夜航', '芝士焗饭'].filter(alive);
    if (!regs.length) return true;
    await sleep(rand(800, 1500));
    if (!live()) return true;
    const first = regs[0];
    forward(first);
    if (first === '小满') setTimeout(() => { if (live()) WW.chat?.viewerSays?.('小满', '转了', { now: true, shunOk: true }); }, rand(900, 1600));
    const rest = regs.slice(1);
    if (rest.length && Math.random() < 0.6) { await sleep(rand(800, 1500) + (first === '小满' ? 1400 : 0)); if (live()) forward(pick(rest)); }
    return true;
  };
  // 你分享 / 复制本站地址以后：弹幕里「你 转发了这条消息」；第一次常驻跟着转一下
  function selfForward() {
    if (forward('self') == null) return;
    const n = bump('share');
    if (n > 1 || (D() && D().kickTier && D().kickTier() >= 2)) return;
    const r = ['小满', '夜航', '芝士焗饭'].filter(alive);
    if (r.length && Math.random() < 0.7) setTimeout(() => { if (live()) forward(pick(r)); }, rand(800, 1500));
  }
  // ui/share.js 的分享按钮：S2 起给转发符的话（null = 照常给地址）
  Y.shareText = (url) => (stage() >= 2 && !climax() ? FU_TEXT(url || pageUrl()) : null);
  Y.onShared = () => { if (stage() >= 2 && !climax()) selfForward(); };
  // meta.js onCopy 先问这里：从本页复制了本站地址（你自己的复制动作）→ 换成转发符的话，返回 true（meta 不再管）
  Y.onCopy = function (e) {
    if (stage() < 2 || climax() || !e || !e.clipboardData) return false;
    const a = doc.activeElement;
    if (a && a.matches && a.matches('input, textarea, [contenteditable], [contenteditable] *')) return false;   // 你自己输入框里的字不动
    const sel = String(root.getSelection ? root.getSelection() : '').trim();
    if (!sel) return false;
    const host = root.location.host, path = root.location.pathname.replace(/index\.html$/, '');
    if (!(sel.includes(host + path) || sel.includes(host + '/'))) return false;
    try { e.clipboardData.setData('text/plain', FU_TEXT(pageUrl())); e.preventDefault(); } catch (err) { return false; }
    selfForward();
    return true;
  };

  // ================================================================ 3b 第1031天 → 头七
  function t7Targets() { return [doc.querySelector('#player .ov-badge .bt'), doc.getElementById('stream-title')].filter((n) => n && /第\d+天/.test(n.textContent || '') && inView(n)); }
  function touqi() {
    const ns = t7Targets(); if (!ns.length) return Promise.resolve(false);
    bump('t7');
    const was = ns.map((n) => n.textContent);
    return flashFrames(() => { ns.forEach((n) => { n.textContent = n.textContent.replace(/第\d+天/, '头七'); }); }, () => { ns.forEach((n, i) => { if (/头七/.test(n.textContent)) n.textContent = was[i]; }); }, ['cd_tick', { gain: -1 }]);
  }
  let t7Next = Date.now() + rand(70000, 140000);
  function t7Tick() {
    if (stage() < 3 || !live() || modalUp() || getN('t7N') >= 3) return;
    if (Date.now() < t7Next) return;
    t7Next = Date.now() + rand(4 * 60000, 7 * 60000);
    if (Math.random() < 0.6) touqi();
  }

  // ================================================================ 3c 噪点里的往生咒
  let sutra = null;
  const corrOn = new Map();
  function sutraTile() {
    const c = doc.createElement('canvas'); c.width = 300; c.height = 260;
    const g = c.getContext('2d'); if (!g) return null;
    const txt = '南无阿弥陀佛', alt = ['南无阿弥陀佛', '南无阿弥', '阿弥陀佛', '南无'];
    g.textBaseline = 'top';
    let y = 4, row = 0;
    while (y < c.height - 8) {
      const fs = 13 + (row % 3 === 1 ? 3 : 0);
      g.font = `${fs}px "Songti SC","SimSun","Noto Serif CJK SC","Source Han Serif SC",serif`;
      let x = -((row * 37) % 60);
      while (x < c.width) {
        const s = Math.random() < 0.75 ? txt : pick(alt);
        g.globalAlpha = 0.45 + Math.random() * 0.55;
        g.fillStyle = '#fff';
        g.save(); g.translate(x, y + (Math.random() - 0.5) * 2); g.rotate((Math.random() - 0.5) * 0.04); g.fillText(s, 0, 0); g.restore();
        x += g.measureText(s).width + 10 + Math.random() * 16;
      }
      y += fs + 7 + Math.random() * 5; row++;
    }
    try { return c.toDataURL('image/png'); } catch (e) { return null; }
  }
  function sutraEl() {
    if (sutra && sutra.isConnected) return sutra;
    const p = doc.getElementById('player'); if (!p) return null;
    const url = sutraTile(); if (!url) return null;
    sutra = doc.createElement('i'); sutra.className = 'yq-sutra'; sutra.setAttribute('aria-hidden', 'true');
    sutra.style.backgroundImage = `url("${url}")`;
    p.append(sutra);
    return sutra;
  }
  function sutraSync() {
    const p = doc.getElementById('player');
    const tear = !!(p && p.classList.contains('dz-tear'));
    const on = stage() >= 3 && !st().ended && (corrOn.size > 0 || tear);
    const n = on ? sutraEl() : sutra;
    if (n) n.classList.toggle('on', on);
  }
  function onCorrupt(e) {
    if (!e || !e.kind) return;
    const k = String(e.kind);
    if (e.phase === 'start') {
      clearTimeout(corrOn.get(k));
      // 没收到 end 的话最多挂 ms + 1 秒（没给 ms 就 20 秒）
      corrOn.set(k, setTimeout(() => { corrOn.delete(k); sutraSync(); }, (+e.ms > 0 ? +e.ms : 20000) + 1000));
    } else if (e.phase === 'end' || e.phase === 'stop') { clearTimeout(corrOn.get(k)); corrOn.delete(k); }
    else return;
    sutraSync();
  }

  // ================================================================ 开始
  function init() {
    const bus = WW.bus; if (!bus) return;
    bus.on('board:open', onBoardOpen);
    bus.on('points:change', onPoints);
    bus.on('stage:corrupt', onCorrupt);
    bus.on('story:stage', () => { preload(); sutraSync(); });
    bus.on('story:ended', () => { corrOn.clear(); sutraSync(); });
    bus.on('ui:ready', preload);
    setTimeout(preload, 6000);
    setInterval(t7Tick, 20000);
    const watch = () => { const p = doc.getElementById('player'); if (!p || !root.MutationObserver) return false; new MutationObserver(sutraSync).observe(p, { attributes: true, attributeFilter: ['class'] }); return true; };
    if (!watch()) { let n = 0; const iv = setInterval(() => { if (watch() || ++n > 40) clearInterval(iv); }, 250); }
  }
  // 测试用（?dev）：直接触发某一样，不看概率和次数
  if (/[?&]dev\b/.test(root.location.search)) {
    Y.dev = {
      tablet: () => { const who = tabletName(), av = _().avatarUrl(null, who[0]); return decode(av).then(() => tablet(who, av)); },
      state: () => ({ corr: [...corrOn.keys()], tear: !!document.querySelector('#player.dz-tear'), sutra: !!(sutra && sutra.classList.contains('on')) }),
      coin, touqi, fu: () => Y.fuChain(), share: () => selfForward(), corrupt: (on) => onCorrupt({ kind: 'dev', phase: on === false ? 'end' : 'start', ms: 60000 }),
      reset() { for (const k of Object.keys(mem)) delete mem[k]; try { for (const k of Object.keys(SS || {})) if (/^momo:yinqi:/.test(k)) SS.removeItem(k); } catch (e) { /* ignore */ } },
    };
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
