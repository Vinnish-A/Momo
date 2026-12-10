// 图鉴（data/dex.json）：玩家真的看到过的鬼图、真的听到过的她那几句。藏在「在吗」个人主页的相册里（homepage/index.html）。
// 只存解锁位：cookie ww_dex = "1.<base64url 位图>.<称号 0/1>"，十年，SameSite=Lax，path=/。不进 localStorage / sessionStorage，
// 所以被踢（director wipeLocal）、清除本站观看记录（store.wipeAll / director.resetAll，只删 ww_s 这个 cookie）都清不掉它；
// 只有相册页底下的「清空图鉴」会清。解锁不提示、不打点，什么都不显示。
//
// 解锁的口子（都按地址对 dex.json 的 src/also，去掉 @2x/_sq/_16x9/_day/_lift/_thumb 后缀再比）：
//   1 整页的 <img> load（捕获阶段，一个监听）：图加载好以后，等它真的露在屏幕上（在视口里、不透明、页面在前台）才算。
//     聊天里的照片帖、WW.fx.hit 的图、破框抠图、共享文件夹里点开的图、回放画面、小游戏的图都走这里
//   2 总线：fx:hit（第一帧）、audio:voiceLine start（她的预录句子；合成的带名字那几句按 WW.voice.keyOf 记成预录的那一句）、
//     atmos（房间的变化和人影）、meta:hangface（倒挂的脸）、fx:eye（取名的那只眼睛）、volume / meta:rage / breach（手、头发）
//   3 WW.dex.hear(src) / WW.dex.seen(src)：别处自己画在 canvas 上的（木头人的数数是解码后的 buffer）
// 称号：解锁到 need（75%）那一刻起记一个位（之后条目再变也不掉），聊天里自己名字后面、陪伴榜上都带「赤石英雄」（chat.setSelf({title})、board.js）。
// 相册页用：WW.dex.ready() → Promise；list() / has(id) / count() / total() / title() / clear() / onChange(fn)
// 开发：WW.dex.dev.fill(k)（解锁前 k 比例）/ dev.unlock(id) / dev.state()
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  if (WW.dex) return;
  const doc = root.document;
  const me = doc.currentScript;
  const BASE = new URL('../', (me && me.src) || new URL('js/dex.js', root.location.href).href).href;   // 站点根
  const PASSIVE = !!(me && me.hasAttribute('data-passive'));       // 相册页：只读，不装任何钩子
  const CK = 'ww_dex', AGE = 315360000;

  let data = null, items = [], byKey = new Map(), byId = new Map();
  let bits = new Uint8Array(0), hasTitle = false;
  const subs = new Set();
  const early = [];        // dex.json 还没到时就看到/听到的：到了再对

  // ---------------------------------------------------------------- cookie
  const b64e = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const b64d = (s) => { try { const t = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; } catch (e) { return new Uint8Array(0); } };
  function readCk() {
    const m = /(?:^|;\s*)ww_dex=([^;]*)/.exec(doc.cookie || '');
    const p = m ? decodeURIComponent(m[1]).split('.') : [];
    bits = p[0] === '1' ? b64d(p[1] || '') : new Uint8Array(0);
    hasTitle = p[0] === '1' && p[2] === '1';
  }
  function writeCk() {
    try { doc.cookie = `${CK}=1.${b64e(bits)}.${hasTitle ? 1 : 0}; path=/; max-age=${AGE}; SameSite=Lax`; } catch (e) { /* ignore */ }
  }
  readCk();
  const bitOn = (n) => n >= 0 && (n >> 3) < bits.length && !!(bits[n >> 3] & (1 << (n & 7)));
  function bitSet(n) {
    if ((n >> 3) >= bits.length) { const nb = new Uint8Array((n >> 3) + 1); nb.set(bits); bits = nb; }
    bits[n >> 3] |= 1 << (n & 7);
  }

  // ---------------------------------------------------------------- 地址 → 条目
  function keyOf(u) {
    if (!u || typeof u !== 'string' || /^(blob:|data:)/.test(u)) return '';
    let p; try { p = new URL(u, BASE).pathname; } catch (e) { return ''; }
    try { p = decodeURIComponent(p); } catch (e) { /* ignore */ }
    const i = Math.max(p.lastIndexOf('/img/'), p.lastIndexOf('/audio/'));
    if (i < 0) return '';
    p = p.slice(i + 1).toLowerCase();
    let q; do { q = p; p = p.replace(/(?:@2x|_sq|_16x9|_day|_lift|_thumb)(\.[a-z0-9]+)$/, '$1'); } while (p !== q);
    return p;
  }
  function index(j) {
    data = j || { items: [] }; items = Array.isArray(data.items) ? data.items : [];
    byKey = new Map(); byId = new Map();
    for (const it of items) {
      byId.set(it.id, it);
      for (const s of [it.src].concat(it.also || [])) { const k = keyOf(s); if (k && !byKey.has(k)) byKey.set(k, it); }
    }
  }
  const itemOf = (src) => byKey.get(keyOf(src)) || null;

  // ---------------------------------------------------------------- 解锁
  const total = () => items.length;
  const count = () => items.reduce((n, it) => n + (bitOn(it.bit) ? 1 : 0), 0);
  const need = () => Math.ceil(total() * (+(data && data.need) || 0.75));
  const titleText = () => (data && data.title) || '赤石英雄';
  function changed(it) {
    let got = false;
    if (!hasTitle && total() && count() >= need()) { hasTitle = true; got = true; }
    writeCk();
    if (got) wearTitle(true);
    for (const fn of subs) { try { fn({ id: it && it.id, count: count(), total: total(), title: hasTitle }); } catch (e) { /* ignore */ } }
  }
  function unlock(id) {
    if (!data) { early.push(['id', id]); return false; }
    const it = byId.get(id); if (!it || bitOn(it.bit)) return false;
    bitSet(it.bit); changed(it);
    return true;
  }
  function seen(src) {
    if (!data) { early.push(['src', src]); return false; }
    const it = itemOf(src); return it ? unlock(it.id) : false;
  }

  // 称号挂到自己名字后面（聊天）；陪伴榜下次上报时带上（board.js 读 WW.dex.title()）
  function wearTitle(now) {
    if (PASSIVE || !hasTitle) return;
    const put = () => { try { const c = WW.ui && WW.ui.chat; if (c && c.setSelf) { c.setSelf({ title: titleText() }); return true; } } catch (e) { /* ignore */ } return false; };
    if (!put()) { let n = 0; const iv = setInterval(() => { if (put() || ++n > 40) clearInterval(iv); }, 500); }
    if (now) { try { WW.board && WW.board.send && WW.board.send('tick'); } catch (e) { /* ignore */ } }
  }

  // ---------------------------------------------------------------- 图：真的露出来才算
  function shown(im) {
    if (!im.isConnected || doc.hidden) return false;
    const r = im.getBoundingClientRect();
    if (r.width < 12 || r.height < 12) return false;
    const vw = root.innerWidth || doc.documentElement.clientWidth, vh = root.innerHeight || doc.documentElement.clientHeight;
    if (r.right < 4 || r.bottom < 4 || r.left > vw - 4 || r.top > vh - 4) return false;
    if (im.checkVisibility) return im.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    for (let e = im; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false;
    }
    return true;
  }
  const watching = new WeakSet();
  function watchImg(im) {
    if (watching.has(im)) return;
    const it = itemOf(im.currentSrc || im.src); if (!it || bitOn(it.bit)) return;
    watching.add(im);
    const t0 = performance.now();
    const tick = () => {
      if (bitOn(it.bit)) { watching.delete(im); return; }
      const cur = itemOf(im.currentSrc || im.src);
      if (cur !== it) { watching.delete(im); if (cur) watchImg(im); return; }
      if (shown(im)) { watching.delete(im); unlock(it.id); return; }
      const age = performance.now() - t0;
      if (age > 120000 || !im.isConnected && age > 4000) { watching.delete(im); return; }
      setTimeout(tick, age < 4000 ? 90 : age < 20000 ? 300 : 1000);   // 前几秒勤一点：0.15 秒的一闪也要接住
    };
    tick();
  }
  function onLoad(e) {
    const im = e.target;
    if (!im || im.tagName !== 'IMG') return;
    if (!data) { early.push(['img', im]); return; }
    watchImg(im);
  }

  // ---------------------------------------------------------------- 声音
  // 合成的带名字那几句 → 同一句的预录（climax.js WW.voice.keyOf）
  const TTS = { call: 'v_zaima', zaima: 'v_zaima', greet: 'v_greet', back: 'v_back', here: 'v_here', welcome: 'v_welcome', noshot: 'v_noshot', delshot: 'v_noshot' };
  function hear(url) {
    if (!url) return false;
    if (/^blob:/.test(url)) {
      let k = ''; try { k = (WW.voice && WW.voice.keyOf && WW.voice.keyOf(url)) || ''; } catch (e) { /* ignore */ }
      return TTS[k] ? unlock(TTS[k]) : false;
    }
    return seen(url);
  }

  // ---------------------------------------------------------------- 总线
  function wire() {
    const B = WW.bus; if (!B || !B.on) return false;
    const on = (ev, fn) => { try { B.on(ev, (p) => { try { fn(p || {}); } catch (e) { /* ignore */ } }); } catch (e) { /* ignore */ } };
    on('fx:hit', (p) => { if (p.phase === 'hit' && p.image) seen(p.image); });
    on('audio:voiceLine', (p) => { if (p.phase === 'start') hear(p.url); });
    on('audio:rageMix', () => unlock('v_ragedie'));
    on('meta:rage', (p) => {
      if (p.phase === 'hit') unlock('rage_hand');
      else if (p.phase === 'line' && p.file) unlock(p.key === 'rage_stop' ? 'v_ragestop' : p.key === 'rage_die' ? 'v_ragedie' : '');
    });
    on('meta:hangface', (p) => { if (p.on) unlock('hang'); });
    on('fx:eye', (p) => { if (p.phase === 'eye') unlock('eye'); });
    on('volume:hand', (p) => { if (p.phase === 'grip' || p.phase === 'start') unlock('vol_hand'); });
    on('volume:log', (p) => { if (p.kind === 'line') unlock({ f_zaima: 'v_zaima', f_see: 'v_see', f_xl: 'v_xlcall', f_where: 'v_where' }[p.key] || ''); });
    on('stage:corrupt', (p) => { if (p.kind === 'breach' && p.phase === 'start') unlock(p.what === 'fingers' ? 'hand_edge' : 'hair'); });
    on('atmos:figure', (p) => {
      if (p.where === 'realcam') unlock({ rc0: 'rc_one', rc1: 'rc_near', rc2: 'rc_crowd', floor: 'floor' }[p.key] || '');
      else unlock({ corner: 'fig_corner', window: 'fig_window', curtain: 'curtain' }[p.where] || '');
    });
    // 房间自己变了（没人看的时候换的图，回来就在那儿）：2 窗帘里的脸，5 黑窗户里的人
    on('atmos:step', (p) => { if (p.step === 2) unlock('curtain'); else if (p.step === 5) unlock('fig_window'); });
    on('audio:peek', (p) => { if (p.phase === 'out') unlock('peek'); });
    return true;
  }

  // ---------------------------------------------------------------- 开始
  const readyP = fetch(BASE + 'data/dex.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
    index(j);
    const q = early.splice(0);
    if (!PASSIVE) for (const [k, v] of q) { if (k === 'img') watchImg(v); else if (k === 'id') unlock(v); else seen(v); }
    if (hasTitle) wearTitle(false);
    return api;
  });
  if (!PASSIVE) {
    doc.addEventListener('load', onLoad, true);
    if (!wire()) doc.addEventListener('DOMContentLoaded', wire, { once: true });
  }

  const api = WW.dex = {
    ready: () => readyP,
    seen, hear, unlock: (id) => unlock(id), keyOf,
    has: (id) => { const it = byId.get(id); return !!(it && bitOn(it.bit)); },
    list: () => items.map((it) => Object.assign({ got: bitOn(it.bit) }, it)),
    groups: () => (data && data.groups) || [],
    count, total, need,
    title: () => hasTitle,
    titleText,
    // 相册页底下「清空图鉴」：位图和称号一起清
    clear() { bits = new Uint8Array(0); hasTitle = false; try { doc.cookie = `${CK}=; path=/; max-age=0; SameSite=Lax`; } catch (e) { /* ignore */ } for (const fn of subs) { try { fn({ cleared: true, count: 0, total: total(), title: false }); } catch (e) { /* ignore */ } } },
    reread() { readCk(); return count(); },
    onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
    dev: {
      fill(k = 0.75) { for (const it of items.slice(0, Math.ceil(items.length * k))) if (!bitOn(it.bit)) bitSet(it.bit); changed(null); return count(); },
      unlock: (id) => unlock(id),
      state: () => ({ count: count(), total: total(), need: need(), title: hasTitle, cookie: (/(?:^|;\s*)ww_dex=([^;]*)/.exec(doc.cookie || '') || [])[1] || '' }),
    },
  };
})(window);
