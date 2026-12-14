// 画面下面的东西：直播信息栏（桌面尺寸纹丝不动，手机端单行可折叠）、积分兑换、
// 往期回放（首页 8 卡精选条，隐藏场次 d0001/d0868/d0655/d0412 解锁后置顶且 d0001 恒在 index 0；
// #/vods 1,030 天全量确定性归档，含世纪分段筛选、每页 24 场分页、0–1030 搜索跳转及未解锁缺失记录占位）、
// 会员名单与资料卡、关于寞寞小卡片、粉丝作品、提问箱区块入口。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;

  // ================================================================ 信息栏（手机端单行可折叠，桌面端外框零偏移）
  const bar = doc.getElementById('info-bar');
  const info = (ui.info = {});
  const ist = { day: 1031, title: null, tags: t('tags'), followers: 12046, following: !!_.get('follow', false) };
  const titleEl = el('h1', { id: 'stream-title' });
  const tagsEl = el('div', { class: 'ib-meta' });
  const likeBtn = el('button', { class: 'act act-like', type: 'button', 'aria-label': t('likeAria') });
  const ptsBtn = el('button', { class: 'act act-points', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
  const ptsMenu = el('div', { class: 'menu', role: 'menu', hidden: true });
  const followersEl = el('span', { class: 'followers' });
  const followBtn = el('button', { class: 'act act-follow', type: 'button' });
  const bellBtn = el('button', { class: 'act act-bell', type: 'button', hidden: true, 'aria-pressed': 'true', title: t('liveRemind'), 'aria-label': t('liveRemind'), html: icon('bell') });
  // 手机端单行折叠/展开按钮（桌面端 CSS display:none，不改变任何桌面几何尺寸）
  const foldBtn = el('button', { class: 'ib-fold-btn', type: 'button', 'aria-expanded': 'false', 'aria-label': '展开直播详情', html: icon('chev-d') });
  foldBtn.addEventListener('click', () => {
    const exp = bar.classList.toggle('is-expanded');
    foldBtn.setAttribute('aria-expanded', exp ? 'true' : 'false');
    if (ui._fitPhoneChat) requestAnimationFrame(ui._fitPhoneChat);
  });
  if (bar) {
    bar.append(
      el('div', { class: 'ib-host' },
        el('div', { class: 'ib-av' }, el('img', { src: _.avatarUrl('her'), alt: '' }), el('span', { class: 'lv', text: t('liveDot') })),
        el('div', { class: 'ib-main' }, titleEl, tagsEl),
        foldBtn),
      el('div', { class: 'ib-actions' }, likeBtn, el('div', { class: 'ib-pts-wrap', style: { position: 'relative' } }, ptsBtn, ptsMenu), followersEl, followBtn, bellBtn));
  }

  // ---------------------------------------------------------------- 热门名次
  const trendEl = el('span', { class: 'ib-trend', role: 'status' });
  const trend = (ui.trend = {});
  let tRank = 37, tShown = 37, tRaf = 0;
  function paintTrend(r) {
    trendEl.hidden = r == null;
    if (r == null) return;
    trendEl.classList.toggle('is-top', r <= 3);
    trendEl.classList.toggle('is-first', r === 1);
    trendEl.innerHTML = r === 1
      ? icon('flame') + `<span>${esc(t('trendFirst'))}</span>`
      : icon('trend') + `<span>${esc(t('trendRank', { n: r }))}</span>`;
  }
  trend.set = function (rank, o = {}) {
    cancelAnimationFrame(tRaf);
    const to = rank == null ? null : Math.max(1, Math.round(+rank));
    const from = tShown;
    tRank = to;
    if (to == null || from == null || o.instant || to === from) { tShown = to; paintTrend(to); emit('ui:trend', { rank: to }); return to; }
    const ms = Math.min(1600, 500 + Math.abs(from - to) * 40), t0 = performance.now();
    trendEl.classList.add('is-moving');
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (v !== tShown || k === 1) { tShown = v; paintTrend(v); }
      if (k < 1) tRaf = requestAnimationFrame(step);
      else { trendEl.classList.remove('is-moving'); trendEl.classList.add('is-bump'); setTimeout(() => trendEl.classList.remove('is-bump'), 700); emit('ui:trend', { rank: to }); }
    };
    tRaf = requestAnimationFrame(step);
    return to;
  };
  trend.rank = () => tRank;
  paintTrend(tRank);

  function renderInfo() {
    titleEl.textContent = (ist.title || t('streamTitle', { day: _.fmtNum(ist.day) }));
    tagsEl.innerHTML = `<span class="host">${esc(t('host'))}</span>` + (ist.tags || []).map((x) => `<span class="tag">${esc(x)}</span>`).join('');
    tagsEl.append(trendEl);
    followersEl.textContent = t('followers', { n: _.fmtCount(ist.followers) });
    followersEl.title = _.fmtNum(ist.followers);
    followBtn.classList.toggle('is-on', ist.following);
    followBtn.innerHTML = ist.following ? icon('check') + `<span>${esc(t('followed'))}</span>` : icon('plus') + `<span>${esc(t('follow'))}</span>`;
    followBtn.setAttribute('aria-pressed', ist.following ? 'true' : 'false');
    bellBtn.hidden = !ist.following;
  }
  info.setDay = (d) => { ist.day = d; renderInfo(); };
  info.setTitle = (s) => { ist.title = s ? s : null; renderInfo(); };
  info.set = function (o = {}) {
    if (o.day != null) ist.day = o.day;
    if (o.title !== undefined) ist.title = o.title ? o.title : o.title;
    if (o.tags) ist.tags = o.tags.map((x) => x);
    if (o.followers != null) ist.followers = o.followers;
    if (o.following != null) ist.following = !!o.following;
    if (o.likes != null && ui.likes) ui.likes.set(o.likes);
    renderInfo();
  };
  info.state = () => Object.assign({}, ist);
  ui.setFollowers = function (v) {
    if (typeof v === 'string' && /^[+-]\d+$/.test(v.trim())) ist.followers = (+ist.followers || 0) + parseInt(v, 10);
    else if (isFinite(+v)) ist.followers = +v;
    renderInfo();
    return ist.followers;
  };
  followBtn.addEventListener('click', async () => {
    const PK = WW.perks;
    if (!ist.following) {
      ist.following = true; ist.followers++; _.set('follow', true); renderInfo();
      ui.toast(t('followOk'));
      if (PK && PK.followed) PK.followed(); else emit('follow', { on: true });
    } else {
      const ok = await ui.confirm({ text: t('unfollowAsk'), ok: t('unfollowOk'), cancel: t('unfollowNo'), kind: 'unfollow' });
      if (!ok || !ist.following) return;
      ist.following = false; ist.followers--; renderInfo();
      const r = PK && PK.unfollowed ? PK.unfollowed() : 'real';
      if (r === 'revert') {
        setTimeout(() => { ist.following = true; ist.followers++; renderInfo(); ui.toast(t('followOk')); emit('ui:followRevert', {}); }, 2000);
        return;
      }
      _.set('follow', false);
      if (!PK) emit('follow', { on: false, confirmed: true });
    }
  });
  bellBtn.addEventListener('click', () => {
    const on = bellBtn.getAttribute('aria-pressed') !== 'true';
    bellBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    bellBtn.classList.toggle('is-off', !on);
    ui.toast(on ? t('liveRemindOn') : t('liveRemindOff'));
    emit('ui:liveRemind', { on });
  });
  const renderLikes = (n) => { likeBtn.innerHTML = icon('heart') + `<b class="tnum">${esc(_.fmtCount(n))}</b>`; };
  if (ui.likes) { ui.likes.subs.push(renderLikes); renderLikes(ui.likes.total()); }
  likeBtn.addEventListener('click', () => { likeBtn.classList.add('is-hit'); if (ui.likes) ui.likes.hit(likeBtn); });
  renderInfo();

  // ================================================================ 积分
  const points = (ui.points = { n: +_.get('points', 0), auto: true, items: null });
  if (!isFinite(points.n)) points.n = 0;
  const ptsWord = () => t('points', { n: '' }).trim();
  const costText = (n) => n + ptsWord();
  function renderPts() {
    const q = WW.perks && WW.perks.queue ? WW.perks.queue().length : 0;
    ptsBtn.innerHTML = icon('gift-coin') + `<span>${esc(t('points', { n: '' }).trim())}</span><b class="tnum">${esc(_.fmtNum(points.n))}</b>` + (q ? `<i class="pts-q" title="${esc(t('redeemQueueHead', { n: q }))}">${esc(t('redeemQueueChip'))}</i>` : '') + icon('chev-d', 'chev');
  }
  points.get = () => points.n;
  points.set = (n) => { points.n = Math.max(0, Math.round(n)); _.set('points', points.n); renderPts(); if (!ptsMenu.hidden) buildPts(); };
  points.add = function (n, opts = {}) {
    points.set(points.n + n);
    ptsBtn.classList.remove('is-bump'); void ptsBtn.offsetWidth; ptsBtn.classList.add('is-bump');
    if (!opts.silent) {
      const f = el('div', { class: 'float-pts', text: t('pointsGain', { n }) });
      const br = ptsBtn.getBoundingClientRect();
      if (br.width && br.top > 40 && br.bottom < innerHeight - 10) Object.assign(f.style, { left: Math.round(br.left + br.width / 2) + 'px', top: Math.round(br.top - 40) + 'px', right: 'auto', bottom: 'auto', marginLeft: '-36px' });
      doc.body.append(f); setTimeout(() => f.remove(), 1900);
    }
    emit('points:change', { n: points.n, delta: n });
  };
  points.setItems = (items) => { points.items = items; };
  const itemsNow = () => (WW.perks && WW.perks.items ? WW.perks.items() : points.items || t('redeem'));
  async function subMenu(it) {
    const song = it.pick === 'song';
    const list = song ? (WW.perks && WW.perks.songs ? await WW.perks.songs() : []) : ((ui.siteJson && ui.siteJson.noise) || points.noise || t('noise') || []);
    ptsMenu.innerHTML = '';
    const back = el('button', { class: 'menu-back', type: 'button', html: icon('chev-l') + esc(t('noiseBack')) });
    back.addEventListener('click', (e) => { e.stopPropagation(); buildPts(); const f = ptsMenu.querySelector('.menu-item'); if (f) f.focus(); });
    const head = song ? t('songPick') : t('noisePick'), nm = (it.label || it.name);
    ptsMenu.append(el('h4', { html: `${esc(head)}<small>${esc(nm === head ? costText(it.cost) : nm + ' · ' + costText(it.cost))}</small>` }), back);
    for (const n of list) {
      const b = el('button', { class: 'menu-item', type: 'button', role: 'menuitem' }, song ? el('span', { class: 'song-n', html: icon('music') + `<span>${esc(n.name)}</span>` }) : el('span', { text: (n.name || n.label || n.key) }));
      b.addEventListener('click', () => redeem(it, song ? { song: n.idx, title: n.name } : { noise: n.key }));
      ptsMenu.append(b);
    }
    const f = ptsMenu.querySelector('.menu-item'); if (f) f.focus();
  }
  function redeem(it, extra) {
    if (points.n < it.cost) return;
    const PK = WW.perks, key = it.key || it.id, name = (it.label || it.name);
    if (PK && PK.canRedeem && !PK.canRedeem()) { closePts(); ui.toast(t('redeemClosed')); return; }
    points.set(points.n - it.cost);
    closePts();
    const r = PK && PK.redeem ? PK.redeem(key, extra || {}) : null;
    ui.toast(r && r.queued ? t('redeemQueued', { name }) : t('redeemDone', { name }));
    emit('points:redeem', Object.assign({ key, id: key, label: name, cost: it.cost, left: points.n, perks: !!PK, queued: !!(r && r.queued) }, extra || {}));
    renderPts();
  }
  // 点播指令 /80 用的：按 key 兑换（和点菜单一样扣分、排队、发 points:redeem）
  points.redeemKey = function (key, extra) {
    const it = (itemsNow() || []).find((x) => (x.key || x.id) === key);
    if (!it) return { ok: false, why: 'no_item' };
    if (points.n < it.cost) return { ok: false, why: 'short' };
    const PK = WW.perks;
    if (PK && PK.canRedeem && !PK.canRedeem()) return { ok: false, why: 'closed' };
    redeem(it, extra);
    return { ok: true };
  };
  function buildPts() {
    ptsMenu.innerHTML = '';
    const PK = WW.perks, closed = !!(PK && PK.canRedeem && !PK.canRedeem());
    ptsMenu.append(el('h4', { html: `${esc(t('redeemTitle'))}<small>${esc(closed ? t('redeemClosed') : t('redeemHint'))}</small>` }));
    const q = PK && PK.queue ? PK.queue() : [];
    if (q.length) ptsMenu.append(el('div', { class: 'menu-queue', html: icon('clock') + `<span>${esc(t('redeemQueueHead', { n: q.length }))}</span><em>${esc(q.map((x) => x.label).join('、'))}</em>` }));
    for (const it of itemsNow()) {
      const short = points.n < it.cost;
      const b = el('button', { class: 'menu-item', type: 'button', role: 'menuitem', disabled: short || closed ? true : null },
        el('span', { text: (it.label || it.name) }),
        el('span', { class: 'cost', text: short ? t('redeemShort', { n: it.cost - points.n }) : costText(it.cost) }));
      b.addEventListener('click', (e) => {
        if (points.n < it.cost || closed) return;
        if (it.pick || (it.key || it.id) === 'noise') { e.stopPropagation(); subMenu(it); return; }
        redeem(it);
      });
      ptsMenu.append(b);
    }
  }
  _.on('perks:queue', () => { renderPts(); if (!ptsMenu.hidden && !ptsMenu.querySelector('.menu-back')) buildPts(); });
  _.on('perks:closed', () => { if (!ptsMenu.hidden) closePts(); });
  let closePts = () => {};
  ptsBtn.addEventListener('click', () => {
    if (!ptsMenu.hidden) return closePts();
    buildPts();
    Object.assign(ptsMenu.style, { top: 'calc(100% + 6px)', right: '0' });
    closePts = _.popover(ptsMenu, ptsBtn, () => ptsBtn.setAttribute('aria-expanded', 'false'));
    ptsBtn.setAttribute('aria-expanded', 'true');
    const mr = ptsMenu.getBoundingClientRect(), vw = doc.documentElement.clientWidth;
    let dx = 0;
    if (mr.left < 8) dx = 8 - mr.left; else if (mr.right > vw - 8) dx = vw - 8 - mr.right;
    if (dx) ptsMenu.style.right = (-dx) + 'px';
    const f = ptsMenu.querySelector('.menu-item:not([disabled])'); if (f) f.focus();
  });
  let visSec = 0;
  setInterval(() => {
    if (!points.auto || doc.visibilityState !== 'visible') return;
    if (++visSec % 60 === 0) points.add(WW.director?.st?.beat5_completed ? 5 : 10, { silent: true });   // 第一幕之后减半（perks.js 头注释）
  }, 1000);
  renderPts();

  // ================================================================ 往期回放（精选 8 卡 + 隐藏场次解锁置顶 + 1,030 天完整归档）
  const vods = (ui.vods = { onOpen: null });
  let vList = [];
  const LIVE_MAX = 8;
  const HIDDEN_VOD_IDS = new Set(['d0001', 'd0868', 'd0655', 'd0412']);
  const HIDDEN_DAYS = { 0: 'd0001', 868: 'd0868', 655: 'd0655', 412: 'd0412' };
  const unlockedSet = new Set(_.get('unlockedVods', []) || []);

  function persistUnlocked() {
    _.set('unlockedVods', Array.from(unlockedSet));
  }

  vods.isUnlocked = (id) => {
    if (!HIDDEN_VOD_IDS.has(id)) return true;
    return unlockedSet.has(id);
  };
  vods.unlockedList = () => Array.from(unlockedSet);
  vods.setUnlocked = function (arr) {
    unlockedSet.clear();
    for (const id of arr || []) if (HIDDEN_VOD_IDS.has(id)) unlockedSet.add(id);
    persistUnlocked();
    render();
  };
  vods.unlock = function (id, opts = {}) {
    const ids = Array.isArray(id) ? id : [id];
    let changed = false;
    for (const x of ids) {
      if (x && HIDDEN_VOD_IDS.has(x) && !unlockedSet.has(x)) {
        unlockedSet.add(x);
        changed = true;
      }
    }
    if (changed) {
      persistUnlocked();
      render();
      if (!opts.silent) emit('vod:unlocked', { ids, unlocked: vods.unlockedList() });
    }
    return changed;
  };

  // 剧情推进自动解锁隐藏场次，保证黄圆珠笔拖动至第 0 天（index 0）与回放调查完全闭环
  _.on('qbox:submit', (p) => {
    const tx = (p && p.text) || '';
    if (/隐藏|868|小林|以前|删/.test(tx)) vods.unlock('d0868');
    if (/655|阿柚/.test(tx)) vods.unlock('d0655');
    if (/412|橘子汽水/.test(tx)) vods.unlock('d0412');
    if (/第0天|第零天|试播|原主播/.test(tx) && (+doc.documentElement.dataset.stage || 1) >= 2) vods.unlock('d0001');   // 第二幕起在提问箱追问就能解锁（E06）
  });
  _.on('vod:clipOpen', () => vods.unlock(['d0868', 'd0655']));
  _.on('story:stage', (e) => {
    const stg = (e && +e.stage) || (+doc.documentElement.dataset.stage) || 1;
    if (stg >= 2) vods.unlock('d0868', { silent: true });
    if (stg >= 3) vods.unlock(['d0868', 'd0655', 'd0412'], { silent: true });
    if (stg >= 4) vods.unlock(['d0001', 'd0868', 'd0655', 'd0412'], { silent: true });
  });
  _.on('story:climax', () => vods.unlock(['d0001', 'd0868', 'd0655', 'd0412'], { silent: true }));
  _.on('crosspen:spawned', (p) => { if (p && p.mode === 'act5') vods.unlock('d0001', { silent: true }); });   // 第一幕掉笔、第三幕分身扔笔都不白给第 0 天

  vods.set = function (list) {
    vList = (list || []).map((v) => Object.assign({}, v, v.title ? { title: v.title } : null, v.desc ? { desc: v.desc } : null));
    render();
  };
  vods.add = function (vod, opts = {}) {
    const v = Object.assign({}, vod, vod && vod.title ? { title: vod.title } : null, opts.badge ? { badge: opts.badge } : null);
    if (HIDDEN_VOD_IDS.has(v.id)) unlockedSet.add(v.id);
    vList = vList.filter((x) => x.id !== v.id);
    if (opts.top) vList.unshift(v); else vList.push(v);
    persistUnlocked();
    render();
  };
  vods.update = function (id, patch) {
    const v = vList.find((x) => x.id === id);
    if (patch && patch.unlocked) unlockedSet.add(id);
    if (v) { Object.assign(v, patch); render(); }
  };
  vods.remove = function (id) { vList = vList.filter((x) => x.id !== id); render(); };
  function fallbackHiddenVod(id) {
    if (id === 'd0001') {
      const tr = (WW.runState && WW.runState.get && WW.runState.get().trueRoom) || {};
      return {
        id: 'd0001',
        day: 0,
        title: '陪你自习 · 第0天',
        durSec: tr.vodDurSec || 251,
        durText: tr.durText || '04:11',
        plays: 1,
        lighting: 'night',
        thumb: _.asset('img/thumbs/d0001.jpg'),
        desc: '试播留档（360p 原始画质 · 无背景配乐）',
      };
    }
    const meta = {
      d0868: { day: 868, title: '陪你自习 · 第868天', durSec: 11520, plays: 612 },
      d0655: { day: 655, title: '陪你自习 · 第655天', durSec: 12180, plays: 504 },
      d0412: { day: 412, title: '陪你自习 · 第412天', durSec: 10940, plays: 438 },
    }[id];
    if (!meta) return null;
    return Object.assign({ id, lighting: 'night', thumb: _.asset('img/thumbs/' + id + '.jpg') }, meta);
  }
  vods.get = (id) => {
    const hit = vList.find((x) => x.id === id);
    if (hit) return hit;
    if (WW.vod && typeof WW.vod.find === 'function') {
      const vf = WW.vod.find(id);
      if (vf) return vf;
    }
    if (HIDDEN_VOD_IDS.has(id)) return fallbackHiddenVod(id);
    return null;
  };
  vods.list = () => vList.slice();
  vods.archiveCount = () => 1030 + (unlockedSet.has('d0001') ? 1 : 0);
  vods.archiveTotalCount = vods.archiveCount;
  vods.dateOf = function (v) {
    if (v.date != null) return _.midnight(new Date(v.date));
    if (typeof v.day === 'number' && WW.clock) return WW.clock.dayDate(v.day);
    if (typeof v.daysAgo === 'number' && WW.clock) return WW.clock.daysAgoDate(v.daysAgo);
    return _.midnight(new Date());
  };
  vods.thumbUrl = (v) => v.thumb || _.asset('img/thumbs/' + v.id + '.jpg');
  vods.thumbPh = (v) => _.asset('img/ui/thumb-ph-' + (['day', 'dusk', 'night'].includes(v.lighting) ? v.lighting : 'night') + '.svg');
  vods.durText = (v) => v.durText || (v.durSec != null && WW.clock ? WW.clock.fmtDur(v.durSec) : '');

  const playsSeen = _.get('playsSeen', {}) || {};
  let saveT = 0;
  const savePlays = () => { clearTimeout(saveT); saveT = setTimeout(() => _.set('playsSeen', playsSeen), 300); };
  function climbPlays(b, from, to, cardEl) {
    const go = () => {
      const t0 = performance.now(), ms = Math.min(1800, 600 + Math.log10(Math.max(1, to - from)) * 400);
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        b.textContent = _.fmtCount(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 2))));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if (!root.IntersectionObserver) return go();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); setTimeout(go, 250); } });
    io.observe(cardEl);
  }
  function todayThumb(v) {
    if (v.thumb || !WW.stage || !WW.stage.snapshot) return;
    try { v.thumb = WW.stage.snapshot({ width: 384, height: 216, type: 'image/jpeg', quality: 0.8 }); } catch (e) { /* ignore */ }
  }
  function card(v) {
    if (v.today) todayThumb(v);
    const isPinnedHidden = HIDDEN_VOD_IDS.has(v.id);
    const a = el('a', {
      class: 'vod-card' + (isPinnedHidden ? ' is-unlocked-hidden' : '') + (v.id === 'd0001' ? ' is-day0-card' : ''),
      href: '#/vods',
      'data-id': v.id,
      'aria-label': v.title,
    });
    const img = el('img', { src: vods.thumbUrl(v), alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.src = vods.thumbPh(v); }, { once: true });
    const th = el('div', { class: 'vod-thumb' }, img, el('div', { class: 'pl', html: `<span>${icon('play')}</span>` }));
    const dur = vods.durText(v);
    if (dur) th.append(el('span', { class: 'dur tnum', text: dur }));
    const badgeTx = v.badge || (v.id === 'd0001' ? '试播原档' : isPinnedHidden ? '归档恢复' : '');
    if (badgeTx) th.append(el('span', { class: 'vb', text: badgeTx }));
    const seen = playsSeen[v.id];
    const plays = el('span', { class: 'vod-plays', html: icon('play-circle') + `<b class="tnum">${esc(_.fmtCount(seen != null && seen < (v.plays || 0) ? seen : v.plays || 0))}</b>` + esc(t('vodPlaysTail')) });
    const meta = el('div', { class: 'vod-meta' });
    const by = v.by || v.uploader;
    if (by) meta.append(el('span', { class: 'vod-by', text: t('vodBy', { name: by }) }));
    else if (v.today && v.endAt && WW.clock) {
      const from = v.durSec ? v.endAt - v.durSec * 1000 : WW.clock.streamStart;
      meta.append(el('span', { class: 'vod-span tnum', text: t('vodTodaySpan', { from: WW.clock.fmtTime(new Date(from)), to: WW.clock.fmtTime(new Date(v.endAt)) }) }));
      a.classList.add('is-today');
    } else if (v.day === 0) meta.append(el('span', { text: '试播 · 无配乐' }));
    else meta.append(el('span', { text: _.dateLabel(vods.dateOf(v)) }));
    meta.append(plays);
    if (by) a.classList.add('is-clip');
    a.append(th, el('h3', { class: 'vod-title', text: v.title }), meta);
    if (seen != null && seen < (v.plays || 0)) climbPlays(plays.querySelector('b'), seen, v.plays, a);
    if (playsSeen[v.id] !== (v.plays || 0)) { playsSeen[v.id] = v.plays || 0; savePlays(); }
    a.addEventListener('click', (e) => { e.preventDefault(); openVod(v.id); });
    return a;
  }

  function missingGapCard(dayNum) {
    const id = HIDDEN_DAYS[dayNum] || ('d' + String(dayNum).padStart(4, '0'));
    const box = el('div', {
      class: 'vod-card is-missing-gap',
      'data-missing-day': String(dayNum),
      'data-missing-id': id,
      tabindex: '0',
      role: 'button',
      'aria-label': `第 ${dayNum} 天 · 未找到公开回放记录`,
    });
    const th = el('div', { class: 'vod-thumb is-gap-thumb' },
      el('div', { class: 'gap-center' },
        icon('lock'),
        el('span', { class: 'tnum', text: 'ARCHIVE #' + String(dayNum).padStart(4, '0') })));
    const title = el('h3', { class: 'vod-title', text: `第 ${dayNum} 天 · 未找到公开回放记录` });
    const stg = (+doc.documentElement.dataset.stage) || (WW.director && WW.director.st && WW.director.st.stage) || 1;
    const subText = stg >= 2 && dayNum !== 0 ? '状态：后台已隐藏 · 点击尝试检索缓存' : '状态：该场次未公开归档';
    const meta = el('div', { class: 'vod-meta' }, el('span', { text: subText }));
    box.append(th, title, meta);
    const tryRecover = () => {
      const curStage = (+doc.documentElement.dataset.stage) || (WW.director && WW.director.st && WW.director.st.stage) || 1;
      if (curStage >= 2 && (dayNum !== 0 || curStage >= 3)) {
        vods.unlock(id);
        ui.toast(`已从本地缓存恢复：第 ${dayNum} 天回放`);
      } else {
        ui.toast(`第 ${dayNum} 天的回放已被房主设为不公开`);
      }
    };
    box.addEventListener('click', tryRecover);
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tryRecover(); } });
    return box;
  }

  function openVod(id) {
    const v = vods.get(id);
    if (!v) return;
    try { if (WW.audio && !WW.audio.started && WW.audio.unlock) WW.audio.unlock(); } catch (e) { /* ignore */ }
    v.plays = (v.plays || 0) + 1;
    render();
    emit('vod:click', { id, vod: Object.assign({}, v) });
    if (typeof vods.onOpen === 'function') vods.onOpen(v);
    else if (ui.vodPlayer) ui.vodPlayer.open(v);
  }
  vods.open = openVod;

  // 组装首页精选 8 卡：已解锁隐藏场次一律置顶，且 d0001 一旦解锁永远位于 index 0！
  function buildFeaturedList(max) {
    const pinnedOrder = ['d0001', 'afterleft', 'extra', 'd0868', 'd0655', 'd0412'];
    const pinned = [];
    const used = new Set();
    for (const pid of pinnedOrder) {
      if (HIDDEN_VOD_IDS.has(pid) && !unlockedSet.has(pid)) continue;
      const hit = vList.find((x) => x.id === pid) || (HIDDEN_VOD_IDS.has(pid) && unlockedSet.has(pid) ? vods.get(pid) : null);
      if (hit) { pinned.push(hit); used.add(hit.id); }
    }
    // 今天生成的实时卡也排在前列（但在 d0001 之后）
    for (const v of vList) {
      if (used.has(v.id)) continue;
      if (HIDDEN_VOD_IDS.has(v.id) && !unlockedSet.has(v.id)) continue;
      if (v.today || v.generated) { pinned.push(v); used.add(v.id); }
    }
    const rest = vList.filter((v) => !used.has(v.id) && (!HIDDEN_VOD_IDS.has(v.id) || unlockedSet.has(v.id)));
    const combined = pinned.concat(rest);
    // 再次确保 d0001 若在其中，严格位于 index 0
    const d0Idx = combined.findIndex((x) => x.id === 'd0001');
    if (d0Idx > 0) {
      const [d0] = combined.splice(d0Idx, 1);
      combined.unshift(d0);
    }
    return max ? combined.slice(0, max) : combined;
  }

  vods.renderInto = function (box, max) {
    box.innerHTML = '';
    const list = buildFeaturedList(max);
    if (!list.length) { box.append(el('div', { class: 'empty', text: t('emptyVods') })); return; }
    for (const v of list) box.append(card(v));
  };

  // ================================================================ 1,030 天全量归档页（#/vods）
  const archState = {
    range: 'all', // 'all' | 'key' | '1030-901' | '900-701' | '700-501' | '500-301' | '300-101' | '100-1'
    query: '',
    page: 1,
    perPage: 24,
  };

  function buildFullArchiveItems() {
    const byDay = new Map();
    const specialTop = [];
    for (const v of vList) {
      if (v.id === 'afterleft' || v.id === 'extra' || v.today) specialTop.push(v);
      else if (typeof v.day === 'number') byDay.set(v.day, v);
    }
    const items = [];
    // 已生成的特别切片置顶
    for (const s of specialTop) items.push({ type: 'vod', day: s.day || 1031, vod: s, keyItem: true });
    // 第 0 天：已解锁则置顶显示，搜索 0 或切到「置顶与异常」时若未解锁则展示缺失记录卡
    if (unlockedSet.has('d0001')) {
      const d0 = byDay.get(0) || vods.get('d0001');
      if (d0) items.push({ type: 'vod', day: 0, vod: d0, keyItem: true });
    } else if (archState.range === 'key' || archState.query.trim() === '0' || /第\s*0\s*天|试播/.test(archState.query)) {
      items.push({ type: 'gap', day: 0, keyItem: true });
    }
    // 1030 倒序至 1
    for (let d = 1030; d >= 1; d--) {
      const hid = HIDDEN_DAYS[d];
      if (hid && !unlockedSet.has(hid)) {
        items.push({ type: 'gap', day: d, keyItem: true });
        continue;
      }
      const authored = byDay.get(d);
      if (authored) {
        items.push({ type: 'vod', day: d, vod: authored, keyItem: true });
      } else {
        const syn = WW.vod && WW.vod.syntheticForDay ? WW.vod.syntheticForDay(d) : { id: 'd' + String(d).padStart(4, '0'), day: d, title: '陪你自习 · 第' + d + '天', durSec: 12600, plays: 300 + d };
        items.push({ type: 'vod', day: d, vod: syn, keyItem: false });
      }
    }
    return items;
  }

  function filterArchiveItems(all) {
    let out = all;
    const r = archState.range;
    if (r === 'key') {
      out = out.filter((it) => it.keyItem);
    } else if (/^\d+-\d+$/.test(r)) {
      const [hi, lo] = r.split('-').map(Number);
      out = out.filter((it) => it.day >= lo && it.day <= hi);
    }
    const q = archState.query.trim();
    if (q) {
      const exactNum = /^(?:第\s*)?(\d{1,4})(?:\s*天)?$/.exec(q);
      if (exactNum) {
        const targetDay = +exactNum[1];
        if (targetDay === 0 && !out.some((x) => x.day === 0)) {
          out = [{ type: unlockedSet.has('d0001') ? 'vod' : 'gap', day: 0, vod: vods.get('d0001'), keyItem: true }];
        } else {
          out = out.filter((it) => it.day === targetDay || String(it.day).includes(String(targetDay)));
          out.sort((a, b) => (a.day === targetDay ? -1 : b.day === targetDay ? 1 : b.day - a.day));
        }
      } else {
        const kw = q.toLowerCase();
        out = out.filter((it) => {
          if (it.type === 'gap') return (`第${it.day}天 未找到公开回放记录`).includes(kw);
          const v = it.vod;
          return String(v.title || '').toLowerCase().includes(kw) || String(v.desc || '').toLowerCase().includes(kw) || String(it.day).includes(kw);
        });
      }
    }
    return out;
  }

  vods.renderArchiveInto = function (container) {
    let wrap = container.querySelector('.vod-archive-wrap');
    if (!wrap) {
      wrap = el('div', { class: 'vod-archive-wrap' });
      container.append(wrap);
    }
    wrap.innerHTML = '';

    const ranges = [
      ['all', '全部归档'],
      ['key', '置顶与关键场次'],
      ['1030-901', '1030–901 天'],
      ['900-701', '900–701 天'],
      ['700-501', '700–501 天'],
      ['500-301', '500–301 天'],
      ['300-101', '300–101 天'],
      ['100-1', '100–1 天'],
    ];
    const pills = el('div', { class: 'va-pills', role: 'tablist', 'aria-label': '按天数区间筛选' });
    for (const [k, label] of ranges) {
      const b = el('button', {
        type: 'button',
        role: 'tab',
        'aria-selected': archState.range === k ? 'true' : 'false',
        class: 'va-pill' + (archState.range === k ? ' is-on' : ''),
        text: label,
      });
      b.addEventListener('click', () => {
        archState.range = k;
        archState.page = 1;
        vods.renderArchiveInto(container);
      });
      pills.append(b);
    }

    const searchIn = el('input', {
      type: 'search',
      class: 'va-search-in',
      value: archState.query,
      placeholder: '搜索标题，或输入 0–1030 跳至指定天数…',
      'aria-label': '搜索或跳至第 0 至 1030 天',
    });
    const jumpBtn = el('button', { type: 'button', class: 'btn va-jump-btn', text: '定位' });
    const clearBtn = el('button', { type: 'button', class: 'btn btn-ghost va-clear-btn', hidden: !archState.query, text: '重置' });
    const applySearch = () => {
      archState.query = searchIn.value.trim();
      if (/^(?:第\s*)?\d{1,4}(?:\s*天)?$/.test(archState.query)) archState.range = 'all';
      archState.page = 1;
      vods.renderArchiveInto(container);
    };
    searchIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applySearch(); } });
    jumpBtn.addEventListener('click', applySearch);
    clearBtn.addEventListener('click', () => { archState.query = ''; archState.page = 1; vods.renderArchiveInto(container); });
    const searchRow = el('div', { class: 'va-search' },
      el('span', { class: 'va-s-ic', html: icon('search') }),
      searchIn, jumpBtn, clearBtn);

    const toolbar = el('div', { class: 'va-toolbar card' }, pills, searchRow);
    wrap.append(toolbar);

    const filtered = filterArchiveItems(buildFullArchiveItems());
    const totalPages = Math.max(1, Math.ceil(filtered.length / archState.perPage));
    if (archState.page > totalPages) archState.page = totalPages;
    const startIdx = (archState.page - 1) * archState.perPage;
    const slice = filtered.slice(startIdx, startIdx + archState.perPage);

    const grid = el('div', { class: 'vod-grid', id: 'vod-grid-page' });
    if (!slice.length) {
      grid.append(el('div', { class: 'empty', text: '未找到匹配的回放场次' }));
    } else {
      for (const it of slice) {
        if (it.type === 'gap') grid.append(missingGapCard(it.day));
        else grid.append(card(it.vod));
      }
    }
    wrap.append(grid);

    if (totalPages > 1) {
      const pager = el('div', { class: 'va-pager' });
      const prevB = el('button', { type: 'button', class: 'btn', disabled: archState.page <= 1 ? true : null, html: icon('chev-l') + '<span>上一页</span>' });
      const nextB = el('button', { type: 'button', class: 'btn', disabled: archState.page >= totalPages ? true : null, html: '<span>下一页</span>' + icon('chev-r') });
      const infoSp = el('span', { class: 'va-page-info tnum', text: `第 ${archState.page} / ${totalPages} 页 · 共 ${filtered.length} 条记录` });
      prevB.addEventListener('click', () => { if (archState.page > 1) { archState.page--; vods.renderArchiveInto(container); root.scrollTo({ top: 0, behavior: 'smooth' }); } });
      nextB.addEventListener('click', () => { if (archState.page < totalPages) { archState.page++; vods.renderArchiveInto(container); root.scrollTo({ top: 0, behavior: 'smooth' }); } });
      pager.append(prevB, infoSp, nextB);
      wrap.append(pager);
    }
  };

  function render() {
    const g = doc.getElementById('vod-grid');
    if (g) vods.renderInto(g, LIVE_MAX);
    const archHost = doc.querySelector('#view-page .vod-archive-wrap');
    if (archHost && archHost.parentElement) {
      vods.renderArchiveInto(archHost.parentElement);
      const sm = archHost.parentElement.querySelector('.page-title small');
      if (sm) sm.textContent = t('vodsCount', { n: vods.archiveCount() });
    } else {
      const pg = doc.getElementById('vod-grid-page');
      if (pg) vods.renderInto(pg);
    }
  }

  // ================================================================ 会员
  function homepageOpen() {
    const r = doc.documentElement;
    if (+r.dataset.stage >= 3 || r.classList.contains('story-ended')) return true;
    const c = /(?:^|;\s*)ww_s=(\d+)\.\d+\.(\d)/.exec(doc.cookie || '');
    return !!(c && (+c[1] >= 3 || c[2] === '1'));
  }
  const members = (ui.members = {});
  let mList = [];
  const MEMBERS_LIVE_MAX = 24;
  const watchExtra = new Map();
  members.set = function (list) { mList = (list || []).map((m) => Object.assign({}, m, m.name ? { name: m.name } : null, m.last ? { last: m.last } : null)); renderMembers(); };
  members.add = function (m) { mList = mList.filter((x) => x.name !== m.name); mList.push(Object.assign({}, m, m.name ? { name: m.name } : null)); renderMembers(); };
  members.update = function (name, patch) { const m = mList.find((x) => x.name === name); if (m) { Object.assign(m, patch); renderMembers(); } };
  members.setState = (name, state) => members.update(name, state && typeof state === 'object' ? Object.assign({}, state) : { state });
  members.remove = function (name) { mList = mList.filter((x) => x.name !== name); renderMembers(); };
  members.get = (name) => mList.find((x) => x.name === name) || null;
  members.list = () => mList.slice();
  members.setWatchExtra = function (name, ms) { if (name) watchExtra.set(name, { ms: Math.max(0, +ms || 0), at: Date.now() }); };
  members.watchMs = function (m) {
    const x = m && watchExtra.get(m.name);
    return x ? x.ms + (Date.now() - x.at) : null;
  };
  members.joinedAt = function (m) {
    if (!m) return null;
    if (m.joinedAt != null) return new Date(m.joinedAt);
    if (m.since != null && m.joinedDay == null) return new Date(m.since);
    const d = m.joinedDay != null ? m.joinedDay : typeof m.joined === 'number' ? m.joined : m.day;
    if (typeof d === 'number' && WW.clock) return WW.clock.dayDate(d);
    const ago = m.joinedDaysAgo != null ? m.joinedDaysAgo : m.daysAgo;
    if (typeof ago === 'number' && WW.clock) return WW.clock.daysAgoDate(ago);
    return null;
  };
  members.lastDate = function (m) {
    if (m.lastAt != null) return new Date(m.lastAt);
    if (typeof m.lastDay === 'number' && WW.clock) return WW.clock.dayDate(m.lastDay);
    if (typeof m.lastDaysAgo === 'number' && WW.clock) return WW.clock.daysAgoDate(m.lastDaysAgo);
    return null;
  };
  const REG_AGO = { '27': 192, '夜航': 107, '芝士焗饭': 52, '小满': 38 };
  const regSince = new Map();
  function sinceOf(m) {
    if (!m || (stateOf(m) !== 'watching' && stateOf(m) !== 'grey')) return null;
    if (m.since != null) return +m.since;
    if (m.regular) {
      if (!regSince.has(m.name)) {
        const start = ui.live && ui.live.startedAt ? ui.live.startedAt() : null;
        let at = Date.now() - (REG_AGO[m.name] != null ? REG_AGO[m.name] : 20 + (m.name.length * 13) % 70) * 60000 - Math.floor(Math.random() * 50000);
        if (start && at < start) at = start + (REG_AGO[m.name] || 30) * 1000;
        regSince.set(m.name, at);
      }
      return regSince.get(m.name);
    }
    if (m.watchH != null) { if (!regSince.has(m.name)) regSince.set(m.name, Date.now() - m.watchH * 3600000 - Math.floor(Math.random() * 3600000)); return regSince.get(m.name); }
    const j = members.joinedAt(m);
    if (!j) return null;
    let h = 7;
    for (const ch of String(m.name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return j.getTime() + (8 * 3600 + h % (15 * 3600)) * 1000;
  }
  members.sinceOf = sinceOf;
  function presence(ms) {
    if (ms == null) return '';
    const min = Math.max(0, Math.floor(ms / 60000));
    if (min < 60) return t('presMin', { m: min });
    if (min < 1440) return t('presHour', { h: Math.floor(min / 60), m: min % 60 });
    const sec = Math.floor(ms / 1000), p2 = (n) => String(n).padStart(2, '0');
    return t('presLong', { h: Math.floor(sec / 3600), m: p2(Math.floor((sec % 3600) / 60)), s: p2(sec % 60) });
  }
  members.presence = presence;
  function watchMsOf(m) {
    if (!m) return null;
    const x = members.watchMs(m);
    if (x != null) return x;
    const s = stateOf(m);
    if (s === 'watching' || s === 'grey') { const s0 = sinceOf(m); return s0 != null ? Date.now() - s0 : null; }
    return m.watchSec != null ? m.watchSec * 1000 : null;
  }
  members.watchMsOf = (m) => watchMsOf(typeof m === 'string' ? members.get(m) : m);
  function watchedText(m) {
    const x = watchMsOf(m);
    return x != null ? t('watchedFor', { dur: presence(x) }) : '';
  }
  setInterval(() => {
    for (const n of doc.querySelectorAll('[data-watch]')) {
      const m = members.get(n.dataset.watch);
      if (m) { const tx = watchedText(m); if (n.textContent !== tx) n.textContent = tx; }
    }
  }, 1000);
  function selfName() { return (WW.director && WW.director.st && WW.director.st.name) || (ui.chat && ui.chat.self && ui.chat.self().name) || ''; }
  function mirrorOn() {
    const de = doc.documentElement;
    return +de.dataset.stage >= 4 && !de.classList.contains('story-ended');
  }
  function liveLast(name) { return name && name === selfName() && mirrorOn(); }
  function syncLiveLast() {
    const v = ui.chat && ui.chat.inputEl ? ui.chat.inputEl.value : '';
    for (const n of doc.querySelectorAll('[data-live-last]')) {
      const fb = n.dataset.fallback || '';
      const tx = v || fb;
      if (n.textContent !== tx) n.textContent = tx;
    }
  }
  doc.addEventListener('input', (e) => { if (ui.chat && e.target === ui.chat.inputEl) syncLiveLast(); }, true);
  _.on('chat:input', syncLiveLast);
  _.on('story:stage', () => { renderMembers(); });
  setInterval(syncLiveLast, 400);

  const stateOf = (m) => (m.deleted ? 'deleted' : m.state === 'watching' || m.state === 'grey' || m.state === 'gone' || m.state === 'deleted' ? m.state : 'offline');
  const stateText = (s) => (s === 'deleted' ? t('stateDeleted') : s === 'watching' || s === 'grey' ? t('stateWatching') : t('stateOffline'));
  function memberRow(m) {
    const s = stateOf(m);
    const j = members.joinedAt(m);
    const li = el('li', { class: 'mrow' + (m.regular ? ' is-reg' : '') + (s === 'grey' ? ' is-grey' : '') + (s === 'gone' ? ' is-gone' : '') + (s === 'deleted' ? ' is-deleted' : ''), tabindex: '0', role: 'button', 'data-name': m.name });
    li.append(el('img', { src: _.avatarUrl(m.avatar, m.name), alt: '', loading: 'lazy' }));
    const mi = el('div', { class: 'mi' });
    const mn = el('div', { class: 'mn' }, el('span', { text: m.name }));
    if (s !== 'deleted' && (m.level || m.badge)) mn.insertAdjacentHTML('beforeend', _.badgeHtml(m.badge || m.level));
    const on = s === 'watching' || s === 'grey';
    const md = on ? el('div', { class: 'md', 'data-watch': m.name, text: watchedText(m) }) : el('div', { class: 'md', text: (m.seenText || (j ? t('joined', { date: _.dateLabel(j, true) }) : '')) });
    mi.append(mn, md);
    li.append(mi, el('span', { class: 'ms' + (s === 'watching' ? ' is-watching' : ''), text: stateText(s) }));
    bindMember(li, m.name);
    return li;
  }
  function bindMember(node, name) {
    node.addEventListener('mouseenter', () => emit('member:hover', { name, rect: node.getBoundingClientRect() }));
    node.addEventListener('mouseleave', () => emit('member:leave', { name }));
    node.addEventListener('click', () => ui.memberCard.open(name, node));
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ui.memberCard.open(name, node); } });
  }
  function renderMembers() {
    const ul = doc.getElementById('member-list');
    if (ul) {
      ul.innerHTML = '';
      if (!mList.length) ul.append(el('li', { class: 'empty', text: t('emptyMembers') }));
      for (const m of mList.slice(0, MEMBERS_LIVE_MAX)) ul.append(memberRow(m));
    }
    if (ui.route && ui.route() === 'members' && ui.pages) ui.pages.refresh('members');
  }
  function lastCell(m, ld) {
    if (liveLast(m.name)) {
      const td = el('td', { class: 'last hide-sm' });
      td.append(el('span', { 'data-live-last': '1', 'data-fallback': (m.last || ''), text: (ui.chat && ui.chat.inputEl && ui.chat.inputEl.value) || (m.last || '') }));
      return td;
    }
    return el('td', { class: 'last hide-sm', text: m.last ? m.last + (ld ? '　' + _.dateLabel(ld) : '') : '' });
  }
  members.table = function () {
    const tb = el('table', { class: 'members-table' });
    tb.innerHTML = `<thead><tr><th>${esc(t('secMembers'))}</th><th class="hide-sm">${esc(t('cardJoined'))}</th><th class="hide-sm">${esc(t('cardLast'))}</th><th></th></tr></thead>`;
    const body = el('tbody');
    for (const m of mList) {
      const s = stateOf(m), j = members.joinedAt(m), ld = members.lastDate(m);
      const tr = el('tr', { tabindex: '0', class: s === 'grey' || s === 'deleted' ? 'is-grey' : '' });
      const who = el('td', null, el('div', { class: 'who' }, el('img', { src: _.avatarUrl(m.avatar, m.name), alt: '', style: s === 'grey' || s === 'gone' || s === 'deleted' ? { filter: 'grayscale(1)', opacity: '.55' } : null }), el('span', { text: m.name, style: s === 'gone' ? { textDecoration: 'line-through', color: 'var(--ink-4)' } : s === 'grey' || s === 'deleted' ? { color: 'var(--ink-4)' } : null })));
      if (m.level != null || m.badge) who.firstChild.insertAdjacentHTML('beforeend', _.badgeHtml(m.badge || m.level));
      tr.append(who,
        el('td', { class: 'dim hide-sm', text: j ? _.dateLabel(j, false) : '' }),
        lastCell(m, ld),
        el('td', { class: 'st-cell', html: `<span class="mrow" style="padding:0;cursor:inherit"><span class="ms${s === 'watching' ? ' is-watching' : ''}">${esc(stateText(s))}</span></span>` + (s === 'watching' || s === 'grey' ? `<small class="pres tnum" data-watch="${esc(m.name)}">${esc(watchedText(m))}</small>` : m.seenText ? `<small class="pres">${esc(m.seenText)}</small>` : '') }));
      bindMember(tr, m.name);
      body.append(tr);
    }
    tb.append(body);
    if (!mList.length) return el('div', { class: 'empty', text: t('emptyMembers') });
    return tb;
  };

  // ================================================================ 会员卡片
  const REG_DAYS = { '在吗': 1031, '27': 1029, '夜航': 1031, '芝士焗饭': 1031, '小满': 1027, '原主播': 1031 };
  const leftAt = new Map();
  const markLeft = (name) => { if (name && (REG_DAYS[name] != null || (members.get(name) || {}).watchDays != null) && !leftAt.has(name)) leftAt.set(name, Date.now()); };
  _.on('ui:viewerState', (e) => { if (e && e.state === 'grey') markLeft(e.name); });
  _.on('story:goneQuiet', (e) => markLeft(e && (e.user || e.name)));
  const agoText = (at) => { const s0 = (Date.now() - at) / 1000; return s0 < 60 ? t('cardJustNow') : s0 < 3600 ? t('cardMinAgo', { n: Math.floor(s0 / 60) }) : _.timeLabel(new Date(at)); };
  members.leftAt = (name) => leftAt.get(name) || null;
  const mcard = el('div', { class: 'mcard', role: 'dialog', 'aria-modal': 'false', hidden: true, tabindex: '-1' });
  doc.body.append(mcard);
  let cardTimer = 0, closeCard = () => {}, cardName = null;
  ui.memberCard = {
    open(who, anchor, extra) {
      const name = (typeof who === 'string' ? who : who && who.name);
      const m = Object.assign({}, extra || {}, members.get(name) || {}, typeof who === 'object' ? who : {}, { name });
      if (!name) return;
      if (!members.get(name) && name === selfName()) {
        if (!m.state) m.state = 'watching';
        if (m.since == null) m.since = (WW.director && WW.director.st && WW.director.st.firstAt) || Date.now();
        if (!m.avatar && ui.chat && ui.chat.self) m.avatar = ui.chat.self().avatar;
      }
      cardName = name;
      clearInterval(cardTimer);
      const s = stateOf(m);
      const j = members.joinedAt(m);
      const ld = members.lastDate(m);
      mcard.innerHTML = '';
      const top = el('div', { class: 'mc-top' }, el('img', { src: _.avatarUrl(m.avatar, name), alt: '' }));
      const h = el('h4', { text: name });
      h.append(el('span', { class: 'st' + (s === 'watching' ? ' is-watching' : ''), text: stateText(s) }));
      const tw = el('div', null, h);
      if (s !== 'deleted' && (m.level || m.badge)) tw.insertAdjacentHTML('beforeend', _.badgeHtml(m.badge || m.level));
      if (s === 'deleted') top.classList.add('is-deleted');
      if (m.note) tw.append(el('div', { class: 'mc-note', text: m.note }));
      top.append(tw);
      const dl = el('dl');
      if (j) dl.append(el('dt', { text: t('cardJoined') }), el('dd', { text: _.dateLabel(j, false) }));
      if (m.deletedMsgs) dl.append(el('dt', { text: t('cardDeleted') }), el('dd', { class: 'mc-del', text: t('cardDeletedN', { n: m.deletedMsgs }) }));
      const watchDd = el('dd', { class: 'watch tnum' });
      const tm = members.get(name) || m;
      const isSelf = name === selfName();
      const days = m.watchDays != null ? m.watchDays : REG_DAYS[name];
      const selfMs = () => ((ui.chat && ui.chat.gifts && ui.chat.gifts.watchSec ? ui.chat.gifts.watchSec() : 0) * 1000);
      const watchMs = () => (isSelf ? selfMs() : watchMsOf(tm));
      const ticks = [];
      if (s !== 'deleted' && (days != null || isSelf || watchMs() != null)) {
        dl.append(el('dt', { text: t('cardWatchLen') }), watchDd);
        if (days != null) watchDd.textContent = t('cardDays', { n: days });
        else { const upd = () => { watchDd.textContent = presence(watchMs()); }; upd(); if (isSelf || s === 'watching' || m.watchSec == null) ticks.push(upd); }
      }
      const leftDd = el('dd');
      const selfLeft = () => { const st0 = WW.director && WW.director.st; return st0 && st0.visits > 1 && st0.lastLeave ? st0.lastLeave : null; };
      if (s !== 'deleted' && (days != null || m.lastLeave != null || isSelf)) {
        const updL = () => {
          const at = isSelf ? selfLeft() : leftAt.get(name);
          leftDd.textContent = at ? (isSelf ? _.dateLabel(new Date(at)) + ' ' + _.timeLabel(new Date(at)) : agoText(at)) : (m.lastLeave && m.lastLeave !== '从未' ? m.lastLeave : t('cardNever'));
        };
        updL(); if (!isSelf) ticks.push(updL);
        dl.append(el('dt', { text: t('cardLeft') }), leftDd);
      }
      if (ticks.length) cardTimer = setInterval(() => ticks.forEach((f) => f()), 1000);
      const lastDd = el('dd');
      if (liveLast(name)) lastDd.append(el('span', { 'data-live-last': '1', 'data-fallback': (m.last || ''), text: (ui.chat && ui.chat.inputEl && ui.chat.inputEl.value) || (m.last || '') }));
      else if (m.last) { lastDd.append(el('span', { text: m.last })); if (ld) lastDd.append(el('small', { text: _.dateLabel(ld) })); }
      else lastDd.append(el('span', { style: { color: 'var(--ink-3)' }, text: t('cardNone') }));
      dl.append(el('dt', { text: t('cardLast') }), lastDd);
      if (m.first) dl.append(el('dt', { text: t('cardFirst') }), el('dd', { text: m.first }));
      if (m.homepage && homepageOpen()) {
        const a = el('a', { class: 'mc-home', href: _.asset(m.homepage), target: '_blank', rel: 'noopener', text: t('cardHomeLink') });
        a.addEventListener('click', () => emit('ui:homepage', { from: name }));
        dl.append(el('dt', { text: t('cardHome') }), el('dd', null, a, el('small', { text: t('cardHomeNote') })));
      }
      mcard.append(top, s === 'deleted' ? el('p', { class: 'mc-deleted', text: t('cardAccountDeleted') || t('cardDeleted') }) : dl);
      const canDm = ['27', '芝士焗饭', '小满', '夜航'].includes(name) && ui.dm && ui.dm.openThread;
      if (canDm) {
        const dmB = el('button', { type: 'button', class: 'btn mc-dm-btn', html: icon('dm') + `<span>发私聊给 ${esc(name)}</span>` });
        dmB.addEventListener('click', () => { closeCard(); ui.dm.openThread(name); });
        mcard.append(dmB);
      }
      const fol = isSelf ? (ist.following ? 1 : 0) : m.follows != null ? m.follows : days != null ? 1 : null;
      if (s !== 'deleted' && fol != null) mcard.append(el('div', { class: 'mc-follows', text: t('cardFollows', { n: fol }) }));
      const isDeadVod = !!(WW.vod && WW.vod.isDeadVodAccount && WW.vod.isDeadVodAccount(name));
      const isLiveReg = ['27', '夜航', '芝士焗饭', '小满'].includes(name);
      if (!isSelf && (isDeadVod || (isLiveReg && s !== 'deleted'))) {
        const dmAct = el('button', { type: 'button', class: 'mc-dm-btn', text: '发私信', 'data-dm-target': name });
        dmAct.addEventListener('click', () => {
          closeCard();
          if (isDeadVod) WW.vod.openDeadAccountDm(name);
          else if (WW.director?.openRegularDm) WW.director.openRegularDm(name);
          else emit('ui:dm:open', { to: name });
        });
        mcard.append(el('div', { class: 'mc-actions' }, dmAct));
      }
      mcard.setAttribute('aria-label', name);
      mcard.hidden = false;
      const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3 };
      const cw = mcard.offsetWidth, ch = mcard.offsetHeight;
      let x = r.right + 10;
      if (x + cw > innerWidth - 10) x = r.left - cw - 10;
      if (x < 10) x = Math.min(innerWidth - cw - 10, Math.max(10, r.left));
      let y = r.top - 8;
      if (x === Math.min(innerWidth - cw - 10, Math.max(10, r.left))) y = r.bottom + 8;
      y = Math.max(10, Math.min(innerHeight - ch - 10 - (parseFloat(getComputedStyle(doc.documentElement).getPropertyValue('--notice-h')) || 0), y));
      Object.assign(mcard.style, { left: x + 'px', top: y + 'px' });
      closeCard();
      closeCard = _.popover(mcard, anchor, () => { clearInterval(cardTimer); cardName = null; emit('member:close', { name }); });
      emit('member:open', { name, rect: mcard.getBoundingClientRect() });
    },
    close() { closeCard(); },
    current: () => cardName,
  };
  root.addEventListener('scroll', () => { if (!mcard.hidden) closeCard(); }, { passive: true });

  // ================================================================ 关于寞寞（小卡片）
  const prof = doc.getElementById('profile-card');
  const profile = (ui.profile = { listening: null });
  function renderProfile() {
    if (!prof) return;
    prof.innerHTML = '';
    prof.append(el('div', { class: 'pf-top' }, el('img', { src: _.avatarUrl('her'), alt: '' }),
      el('div', null, el('h3', { text: t('profileTitle') }), el('p', { text: t('profileLine') }))));
    const rows = el('div', { class: 'pf-rows' });
    rows.append(el('div', { html: icon('calendar') + `<span><b>21:00</b> ${esc(t('schedNight'))} · ${esc(t('schedOther'))}${esc(t('schedCompany'))}</span>` }));
    if (profile.listening) rows.append(el('div', { html: icon('music') + `<span>${esc(t('nowListening'))}<b>${esc(profile.listening)}</b></span>` }));
    prof.append(rows, el('a', { class: 'pf-more', href: '#/about', html: esc(t('profileMore')) + icon('chev-r') }));
    if (prof && !prof.querySelector('.hid-text')) prof.append(el('p', { class: 'hid-text', text: t('hidSees') }));
  }
  profile.setListening = (s) => { profile.listening = s ? s : null; renderProfile(); };
  renderProfile();

  // ================================================================ 粉丝作品
  const fanart = (ui.fanart = {});
  let fList = [];
  ui.fanartCard = function (f) {
    const a = el('a', { class: 'fa', href: '#/fanart' });
    const fig = el('figure', { class: 'fa-pic', style: { margin: 0 } });
    const file = f.file || f.src;
    const src = file ? (/[\/:]/.test(file) ? file : 'img/fanart/' + file) : f.id ? 'img/fanart/' + f.id + '.jpg' : null;
    const ph = () => el('div', { class: 'fa-ph', html: icon('brush') });
    const title = (f.title || f.caption || '');
    if (src) {
      const img = el('img', { src: /^(https?:|\.|\/)/.test(src) ? src : _.asset(src), alt: title, loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', () => img.replaceWith(ph()), { once: true });
      fig.append(img);
    } else fig.append(ph());
    const cap = el('figcaption');
    if (title) cap.append(el('span', { class: 'fa-t', text: title }));
    if (f.by) cap.append(el('small', { class: 'fa-by', text: t('fanartBy', { name: f.by }) }));
    fig.append(cap);
    a.append(fig);
    return a;
  };
  fanart.set = function (list) {
    fList = (list || []).slice();
    const s = doc.getElementById('fanart-strip');
    if (s) {
      s.innerHTML = '';
      if (!fList.length) s.append(el('div', { class: 'empty', text: t('emptyFanart') }));
      for (const f of fList) s.append(ui.fanartCard(f));
    }
    if (ui.route && ui.route() === 'fanart' && ui.pages) ui.pages.refresh('fanart');
  };
  fanart.list = () => fList.slice();

  // ================================================================ 提问箱区块入口
  const qbBtn = doc.getElementById('qbox-entry-btn');
  if (qbBtn) qbBtn.addEventListener('click', () => { if (ui.qbox) ui.qbox.open(); });

  vods.set([]); members.set([]); fanart.set([]);
})(window);
