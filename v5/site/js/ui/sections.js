// 画面下面的东西：直播信息栏（标题、标签、点赞、积分兑换、关注）、往期回放、会员名单和会员卡片、
// 关于雾雾的小卡片、粉丝作品、提问箱入口。WW.ui.info / points / vods / members / memberCard / fanart / profile。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;

  // ================================================================ 信息栏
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
  // 关注以后出现的「开播提醒」小铃铛
  const bellBtn = el('button', { class: 'act act-bell', type: 'button', hidden: true, 'aria-pressed': 'true', title: t('liveRemind'), 'aria-label': t('liveRemind'), html: icon('bell') });
  bar.append(
    el('div', { class: 'ib-host' },
      el('div', { class: 'ib-av' }, el('img', { src: _.avatarUrl('her'), alt: '' }), el('span', { class: 'lv', text: t('liveDot') })),
      el('div', { class: 'ib-main' }, titleEl, tagsEl)),
    el('div', { class: 'ib-actions' }, likeBtn, el('div', { style: { position: 'relative' } }, ptsBtn, ptsMenu), followersEl, followBtn, bellBtn));

  // ---------------------------------------------------------------- 热门名次（平台为热度高兴）
  // trend.set(37) →「自习区 · 热门直播 第 37 名」；set(1) →「🔥 热门直播 第 1 名」；set(null) 收起。名次往前跳时数字滚过去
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
    titleEl.textContent = ist.title || t('streamTitle', { day: _.fmtNum(ist.day) });
    tagsEl.innerHTML = `<span class="host">${esc(t('host'))}</span>` + (ist.tags || []).map((x) => `<span class="tag">${esc(x)}</span>`).join('');
    tagsEl.append(trendEl);
    followersEl.textContent = t('followers', { n: _.fmtCount(ist.followers) });
    followersEl.title = _.fmtNum(ist.followers);
    followBtn.classList.toggle('is-on', ist.following);
    followBtn.innerHTML = ist.following ? icon('check') + esc(t('followed')) : icon('plus') + esc(t('follow'));
    followBtn.setAttribute('aria-pressed', ist.following ? 'true' : 'false');
    bellBtn.hidden = !ist.following;
  }
  info.setDay = (d) => { ist.day = d; renderInfo(); };
  info.setTitle = (s) => { ist.title = s || null; renderInfo(); };
  info.set = function (o = {}) {
    if (o.day != null) ist.day = o.day;
    if (o.title !== undefined) ist.title = o.title;
    if (o.tags) ist.tags = o.tags;
    if (o.followers != null) ist.followers = o.followers;
    if (o.following != null) ist.following = !!o.following;
    if (o.likes != null && ui.likes) ui.likes.set(o.likes);
    renderInfo();
  };
  info.state = () => Object.assign({}, ist);
  // setFollowers(12047) 或 setFollowers('+1') / ('-1')
  ui.setFollowers = function (v) {
    if (typeof v === 'string' && /^[+-]\d+$/.test(v.trim())) ist.followers = (+ist.followers || 0) + parseInt(v, 10);
    else if (isFinite(+v)) ist.followers = +v;
    renderInfo();
    return ist.followers;
  };
  // 关注 / 取消关注。回应（平台那一行、她打的谢谢、积分、粉丝标）在 WW.perks；没有 perks 就只发 follow 事件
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
        // 粉丝数先少一，两秒后又多一，按钮自己变回「已关注」，平台提示「关注成功」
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
  // 点赞数和弹幕区那颗心共用
  const renderLikes = (n) => { likeBtn.innerHTML = icon('heart') + `<b>${esc(_.fmtCount(n))}</b>`; };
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
    ptsBtn.innerHTML = icon('gift-coin') + `<span>${esc(t('points', { n: '' }).trim())}</span><b>${esc(_.fmtNum(points.n))}</b>` + (q ? `<i class="pts-q" title="${esc(t('redeemQueueHead', { n: q }))}">${esc(t('redeemQueueChip'))}</i>` : '') + icon('chev-d', 'chev');
  }
  points.get = () => points.n;
  points.set = (n) => { points.n = Math.max(0, Math.round(n)); _.set('points', points.n); renderPts(); if (!ptsMenu.hidden) buildPts(); };
  points.add = function (n, opts = {}) {
    points.set(points.n + n);
    ptsBtn.classList.remove('is-bump'); void ptsBtn.offsetWidth; ptsBtn.classList.add('is-bump');
    if (!opts.silent) {
      const f = el('div', { class: 'float-pts', text: t('pointsGain', { n }) });
      // 积分按钮看得见：从按钮上面飘起来；看不见（翻到别处了）：右下角
      const br = ptsBtn.getBoundingClientRect();
      if (br.width && br.top > 40 && br.bottom < innerHeight - 10) Object.assign(f.style, { left: Math.round(br.left + br.width / 2) + 'px', top: Math.round(br.top - 40) + 'px', right: 'auto', bottom: 'auto', marginLeft: '-36px' });
      doc.body.append(f); setTimeout(() => f.remove(), 1900);
    }
    emit('points:change', { n: points.n, delta: n });
  };
  // 兑换项：有 WW.perks 就用它的（只有名字和价格）；site.json 的旧列表只在没有 perks 时用
  points.setItems = (items) => { points.items = items; };
  const itemsNow = () => (WW.perks && WW.perks.items ? WW.perks.items() : points.items || t('redeem'));
  // 二级菜单：点歌（歌单里四首）/ 白噪音（旧的 site.json 兑换项）
  async function subMenu(it) {
    const song = it.pick === 'song';
    const list = song ? (WW.perks && WW.perks.songs ? await WW.perks.songs() : []) : ((ui.siteJson && ui.siteJson.noise) || points.noise || t('noise') || []);
    ptsMenu.innerHTML = '';
    const back = el('button', { class: 'menu-back', type: 'button', html: icon('chev-l') + esc(t('noiseBack')) });
    back.addEventListener('click', (e) => { e.stopPropagation(); buildPts(); const f = ptsMenu.querySelector('.menu-item'); if (f) f.focus(); });
    const head = song ? t('songPick') : t('noisePick'), nm = it.label || it.name;
    ptsMenu.append(el('h4', { html: `${esc(head)}<small>${esc(nm === head ? costText(it.cost) : nm + ' · ' + costText(it.cost))}</small>` }), back);
    for (const n of list) {
      const b = el('button', { class: 'menu-item', type: 'button', role: 'menuitem' }, song ? el('span', { class: 'song-n', html: icon('music') + `<span>${esc(n.name)}</span>` }) : el('span', { text: n.name || n.label || n.key }));
      b.addEventListener('click', () => redeem(it, song ? { song: n.idx, title: n.name } : { noise: n.key }));
      ptsMenu.append(b);
    }
    const f = ptsMenu.querySelector('.menu-item'); if (f) f.focus();
  }
  function redeem(it, extra) {
    if (points.n < it.cost) return;
    const PK = WW.perks, key = it.key || it.id, name = it.label || it.name;
    if (PK && PK.canRedeem && !PK.canRedeem()) { closePts(); ui.toast(t('redeemClosed')); return; }
    points.set(points.n - it.cost);
    closePts();
    // 她真的去做（WW.perks）；忙的时候排队，平台显示「排队中」
    const r = PK && PK.redeem ? PK.redeem(key, extra || {}) : null;
    ui.toast(r && r.queued ? t('redeemQueued', { name }) : t('redeemDone', { name }));
    emit('points:redeem', Object.assign({ key, id: key, label: name, cost: it.cost, left: points.n, perks: !!PK, queued: !!(r && r.queued) }, extra || {}));
    renderPts();
  }
  function buildPts() {
    ptsMenu.innerHTML = '';
    const PK = WW.perks, closed = !!(PK && PK.canRedeem && !PK.canRedeem());
    ptsMenu.append(el('h4', { html: `${esc(t('redeemTitle'))}<small>${esc(closed ? t('redeemClosed') : t('redeemHint'))}</small>` }));
    // 排着的兑换：平台显示「排队中」
    const q = PK && PK.queue ? PK.queue() : [];
    if (q.length) ptsMenu.append(el('div', { class: 'menu-queue', html: icon('clock') + `<span>${esc(t('redeemQueueHead', { n: q.length }))}</span><em>${esc(q.map((x) => x.label).join('、'))}</em>` }));
    for (const it of itemsNow()) {
      const short = points.n < it.cost;
      const b = el('button', { class: 'menu-item', type: 'button', role: 'menuitem', disabled: short || closed ? true : null },
        el('span', { text: it.label || it.name }),
        el('span', { class: 'cost', text: short ? t('redeemShort', { n: it.cost - points.n }) : costText(it.cost) }));
      b.addEventListener('click', (e) => {
        if (points.n < it.cost || closed) return;
        if (it.pick || (it.key || it.id) === 'noise') { e.stopPropagation(); subMenu(it); return; }
        redeem(it);
      });
      ptsMenu.append(b);
    }
  }
  // 排队数字挂在积分按钮上
  _.on('perks:queue', () => { renderPts(); if (!ptsMenu.hidden && !ptsMenu.querySelector('.menu-back')) buildPts(); });
  _.on('perks:closed', () => { if (!ptsMenu.hidden) closePts(); });
  let closePts = () => {};
  ptsBtn.addEventListener('click', () => {
    if (!ptsMenu.hidden) return closePts();
    buildPts();
    Object.assign(ptsMenu.style, { top: 'calc(100% + 6px)', right: '0' });
    closePts = _.popover(ptsMenu, ptsBtn, () => ptsBtn.setAttribute('aria-expanded', 'false'));
    ptsBtn.setAttribute('aria-expanded', 'true');
    // 窄屏上菜单比按钮左边还宽：整块挪回屏幕里，左右各留 8px
    const mr = ptsMenu.getBoundingClientRect(), vw = doc.documentElement.clientWidth;
    let dx = 0;
    if (mr.left < 8) dx = 8 - mr.left; else if (mr.right > vw - 8) dx = vw - 8 - mr.right;
    if (dx) ptsMenu.style.right = (-dx) + 'px';
    const f = ptsMenu.querySelector('.menu-item:not([disabled])'); if (f) f.focus();
  });
  // 看一会儿就攒积分：页面在前台时每分钟 +10（不飘字，按钮上的数字跳一下）。导演想自己管就把 WW.ui.points.auto 设成 false
  let visSec = 0;
  setInterval(() => {
    if (!points.auto || doc.visibilityState !== 'visible') return;
    if (++visSec % 60 === 0) points.add(10, { silent: true });
  }, 1000);
  renderPts();

  // ================================================================ 往期回放
  const vods = (ui.vods = { onOpen: null });
  let vList = [];
  const LIVE_MAX = 8;
  vods.set = function (list) { vList = (list || []).map((v) => Object.assign({}, v)); render(); };
  vods.add = function (vod, opts = {}) {
    const v = Object.assign({}, vod, opts.badge ? { badge: opts.badge } : null);
    vList = vList.filter((x) => x.id !== v.id);
    if (opts.top) vList.unshift(v); else vList.push(v);
    render();
  };
  vods.update = function (id, patch) { const v = vList.find((x) => x.id === id); if (v) { Object.assign(v, patch); render(); } };
  vods.remove = function (id) { vList = vList.filter((x) => x.id !== id); render(); };
  vods.get = (id) => vList.find((x) => x.id === id) || null;
  vods.list = () => vList.slice();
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
  function climbPlays(b, from, to, card) {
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
    io.observe(card);
  }
  // 今天这一场的封面：直播画面此刻的一帧（存起来，之后都是这一张）
  function todayThumb(v) {
    if (v.thumb || !WW.stage || !WW.stage.snapshot) return;
    try { v.thumb = WW.stage.snapshot({ width: 384, height: 216, type: 'image/jpeg', quality: 0.8 }); } catch (e) { /* 没有就用占位 */ }
  }
  function card(v) {
    if (v.today) todayThumb(v);
    const a = el('a', { class: 'vod-card', href: '#/vods', 'data-id': v.id, 'aria-label': v.title });
    const img = el('img', { src: vods.thumbUrl(v), alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => { img.src = vods.thumbPh(v); }, { once: true });
    const th = el('div', { class: 'vod-thumb' }, img, el('div', { class: 'pl', html: `<span>${icon('play')}</span>` }));
    const dur = vods.durText(v);
    if (dur) th.append(el('span', { class: 'dur', text: dur }));
    if (v.badge) th.append(el('span', { class: 'vb', text: v.badge }));
    // 播放次数：上次看到的是多少，这次从那里滚到现在的数（切片每来一次都在涨）
    const seen = playsSeen[v.id];
    const plays = el('span', { class: 'vod-plays', html: icon('play-circle') + `<b class="tnum">${esc(_.fmtCount(seen != null && seen < (v.plays || 0) ? seen : v.plays || 0))}</b>` + esc(t('vodPlaysTail')) });
    const meta = el('div', { class: 'vod-meta' });
    const by = v.by || v.uploader;
    if (by) meta.append(el('span', { class: 'vod-by', text: t('vodBy', { name: by }) }));
    else if (v.today && v.endAt && WW.clock) {
      // §6.3 #7：今天这一场，写着从开播到一个还没到的时间
      // 起止都按导演给的：结束 = endAt，开始 = endAt − durSec（和右下角的时长对得上）；过了午夜也还是「今天」，只写时间
      const from = v.durSec ? v.endAt - v.durSec * 1000 : WW.clock.streamStart;
      meta.append(el('span', { class: 'vod-span tnum', text: t('vodTodaySpan', { from: WW.clock.fmtTime(new Date(from)), to: WW.clock.fmtTime(new Date(v.endAt)) }) }));
      a.classList.add('is-today');
    } else meta.append(el('span', { text: _.dateLabel(vods.dateOf(v)) }));
    meta.append(plays);
    if (by) a.classList.add('is-clip');
    a.append(th, el('h3', { class: 'vod-title', text: v.title }), meta);
    if (seen != null && seen < (v.plays || 0)) climbPlays(plays.querySelector('b'), seen, v.plays, a);
    if (playsSeen[v.id] !== (v.plays || 0)) { playsSeen[v.id] = v.plays || 0; savePlays(); }
    a.addEventListener('click', (e) => { e.preventDefault(); openVod(v.id); });
    return a;
  }
  function openVod(id) {
    const v = vods.get(id);
    if (!v) return;
    try { if (WW.audio && !WW.audio.started && WW.audio.unlock) WW.audio.unlock(); } catch (e) { /* 没声音也照样打开 */ }
    // 点开一次播放次数 +1（细节表 §7）
    v.plays = (v.plays || 0) + 1;
    render();
    emit('vod:click', { id, vod: Object.assign({}, v) });
    if (typeof vods.onOpen === 'function') vods.onOpen(v);
    else if (ui.vodPlayer) ui.vodPlayer.open(v);
  }
  vods.open = openVod;
  vods.renderInto = function (box, max) {
    box.innerHTML = '';
    let list = max ? vList.slice(0, max) : vList;
    if (max && !list.some((x) => x.id === 'd0001')) {
      const d0 = vList.find((x) => x.id === 'd0001');
      if (d0) list = list.slice(0, Math.max(1, max - 1)).concat([d0]);
    }
    if (!list.length) { box.append(el('div', { class: 'empty', text: t('emptyVods') })); return; }
    for (const v of list) box.append(card(v));
  };
  function render() {
    const g = doc.getElementById('vod-grid');
    if (g) vods.renderInto(g, LIVE_MAX);
    const pg = doc.getElementById('vod-grid-page');
    if (pg) {
      vods.renderInto(pg);
      const sm = pg.parentElement && pg.parentElement.querySelector('.page-title small');
      if (sm) sm.textContent = t('vodsCount', { n: vList.length }); // 回放是后到的：标题里的场数跟着改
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
  const watchExtra = new Map(); // name -> {ms, at}
  members.set = function (list) { mList = (list || []).map((m) => Object.assign({}, m)); renderMembers(); };
  members.add = function (m) { mList = mList.filter((x) => x.name !== m.name); mList.push(Object.assign({}, m)); renderMembers(); };
  members.update = function (name, patch) { const m = mList.find((x) => x.name === name); if (m) { Object.assign(m, patch); renderMembers(); } };
  // setState(name, 'watching') 或 setState(name, {state:'watching', since: Date.now()})：since 起「观看中 0分钟」往上走
  members.setState = (name, state) => members.update(name, state && typeof state === 'object' ? Object.assign({}, state) : { state });
  members.remove = function (name) { mList = mList.filter((x) => x.name !== name); renderMembers(); };
  members.get = (name) => mList.find((x) => x.name === name) || null;
  members.list = () => mList.slice();
  // setWatchExtra(name, ms)：这个人的「观看」时长从 ms 开始往上走（回访时玩家自己的卡片用）
  members.setWatchExtra = function (name, ms) { if (name) watchExtra.set(name, { ms: Math.max(0, +ms || 0), at: Date.now() }); };
  members.watchMs = function (m) {
    const x = m && watchExtra.get(m.name);
    return x ? x.ms + (Date.now() - x.at) : null;
  };
  // 加入时间：joinedAt（毫秒）/ joinedDay / joined（第几天）/ joinedDaysAgo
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
  // 「观看中」从什么时候算起：
  //   给了 since 就用 since（setState 传进来的，或者回访时玩家自己那条）；
  //   常驻（regular）就是今晚这场：各自进来的时间不一样，不早于开播；
  //   以前的人（不是常驻，却一直挂着观看中）从加入那天算起——「已观看 2 年 41 天」。
  const REG_AGO = { '27': 192, '夜航': 107, '芝士焗饭': 52, '小满': 38 };  // 分钟
  const regSince = new Map();
  function sinceOf(m) {
    if (!m || stateOf(m) !== 'watching' && stateOf(m) !== 'grey') return null;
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
    if (m.since != null) return +m.since;
    // watchH：一个定死的「已观看多少小时」（在吗 24744 小时），从打开页面那一刻往上走
    if (m.watchH != null) { if (!regSince.has(m.name)) regSince.set(m.name, Date.now() - m.watchH * 3600000 - Math.floor(Math.random() * 3600000)); return regSince.get(m.name); }
    const j = members.joinedAt(m);
    if (!j) return null;
    // 加入日期只到天：每个人那天进来的时刻不一样，不然一排人的分和秒全都一样
    let h = 7;
    for (const ch of String(m.name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return j.getTime() + (8 * 3600 + h % (15 * 3600)) * 1000;
  }
  members.sinceOf = sinceOf;
  // 短的写「37分钟」「2小时5分钟」，长的写到秒：「2 年 41 天 03:12:55」
  function presence(ms) {
    if (ms == null) return '';
    const min = Math.max(0, Math.floor(ms / 60000));
    if (min < 60) return t('presMin', { m: min });
    if (min < 1440) return t('presHour', { h: Math.floor(min / 60), m: min % 60 });
    // 一天以上的写成小时，精确到秒：「24744小时09分31秒」
    const sec = Math.floor(ms / 1000), p2 = (n) => String(n).padStart(2, '0');
    return t('presLong', { h: Math.floor(sec / 3600), m: p2(Math.floor((sec % 3600) / 60)), s: p2(sec % 60) });
  }
  members.presence = presence;
  // 每个人的「已观看」只从这里算：名单、会员页、资料卡都用它（在吗的 24744 小时在哪儿都一样）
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
  // 一秒一跳：名单里、会员页里、卡片里所有「已观看」
  setInterval(() => {
    for (const n of doc.querySelectorAll('[data-watch]')) {
      const m = members.get(n.dataset.watch);
      if (m) { const tx = watchedText(m); if (n.textContent !== tx) n.textContent = tx; }
    }
  }, 1000);
  // 自己的「最后一句」：第四段起跟着输入框走（你还没发出去的那句，已经写在名单上了）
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
  setInterval(syncLiveLast, 400);  // 导演往输入框里写字时不会有 input 事件

  // state: watching | grey（亮着「观看中」但不说话）| gone | deleted（已注销，灰掉）| 其他都算 offline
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
    const md = on ? el('div', { class: 'md', 'data-watch': m.name, text: watchedText(m) }) : el('div', { class: 'md', text: m.seenText || (j ? t('joined', { date: _.dateLabel(j, true) }) : '') });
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
      td.append(el('span', { 'data-live-last': '1', 'data-fallback': m.last || '', text: (ui.chat && ui.chat.inputEl && ui.chat.inputEl.value) || m.last || '' }));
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

  // ================================================================ 会员卡片（名单、在线名单、弹幕里点名字都用这个）
  // 平台的统计（只摆出来，不解释）：观看时长、最后离开、关注了几个主播。常驻观众的观看时长是 1031 天、从未离开；
  // 他们一个个不说话了（导演 goneQuiet → viewers.setState(name, 'grey')，或者 story:goneQuiet），卡片上就是「最后离开 刚刚」
  const REG_DAYS = { '在吗': 1031, '27': 1029, '夜航': 1031, '芝士焗饭': 1031, '小满': 1027 };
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
      const name = typeof who === 'string' ? who : who && who.name;
      const m = Object.assign({}, extra || {}, members.get(name) || {}, typeof who === 'object' ? who : {}, { name });
      if (!name) return;
      // 自己的卡片：你就在直播间里，当然是「观看中」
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
      if (s === 'deleted') { top.classList.add('is-deleted'); }
      if (m.note) tw.append(el('div', { class: 'mc-note', text: m.note }));
      top.append(tw);
      const dl = el('dl');
      if (j) dl.append(el('dt', { text: t('cardJoined') }), el('dd', { text: _.dateLabel(j, false) }));
      if (m.deletedMsgs) dl.append(el('dt', { text: t('cardDeleted') }), el('dd', { class: 'mc-del', text: t('cardDeletedN', { n: m.deletedMsgs }) }));
      const watchDd = el('dd', { class: 'watch tnum' });
      const tm = members.get(name) || m; // 会员就用名单里那一份，和名单、会员页一样
      const isSelf = name === selfName();
      const days = m.watchDays != null ? m.watchDays : REG_DAYS[name];
      // 观看时长：常驻观众是定死的天数；你自己是真的看了多少分钟（只算页面在前台的时间）；其他人照旧
      const selfMs = () => ((ui.chat && ui.chat.gifts && ui.chat.gifts.watchSec ? ui.chat.gifts.watchSec() : 0) * 1000);
      const watchMs = () => (isSelf ? selfMs() : watchMsOf(tm));
      const ticks = [];
      if (s !== 'deleted' && (days != null || isSelf || watchMs() != null)) {
        dl.append(el('dt', { text: t('cardWatchLen') }), watchDd);
        if (days != null) watchDd.textContent = t('cardDays', { n: days });
        else { const upd = () => { watchDd.textContent = presence(watchMs()); }; upd(); if (isSelf || s === 'watching' || m.watchSec == null) ticks.push(upd); }
      }
      // 最后离开：常驻和你自己才有。常驻「从未」；不说话以后「刚刚」；你自己：上次离开的时间，第一次来就是「从未」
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
      if (liveLast(name)) lastDd.append(el('span', { 'data-live-last': '1', 'data-fallback': m.last || '', text: (ui.chat && ui.chat.inputEl && ui.chat.inputEl.value) || m.last || '' }));
      else if (m.last) { lastDd.append(el('span', { text: m.last })); if (ld) lastDd.append(el('small', { text: _.dateLabel(ld) })); }
      else lastDd.append(el('span', { style: { color: 'var(--ink-3)' }, text: t('cardNone') }));
      dl.append(el('dt', { text: t('cardLast') }), lastDd);
      if (m.first) dl.append(el('dt', { text: t('cardFirst') }), el('dd', { text: m.first }));
      // 在吗：个人主页的链接，S3 起才有（ww_s 进度或者页面上的 data-stage）
      if (m.homepage && homepageOpen()) {
        const a = el('a', { class: 'mc-home', href: _.asset(m.homepage), target: '_blank', rel: 'noopener', text: t('cardHomeLink') });
        a.addEventListener('click', () => emit('ui:homepage', { from: name }));
        dl.append(el('dt', { text: t('cardHome') }), el('dd', null, a, el('small', { text: t('cardHomeNote') })));
      }
      mcard.append(top, s === 'deleted' ? el('p', { class: 'mc-deleted', text: t('cardDeleted') }) : dl);
      // 关注了几个主播（常驻都是 1 个；你自己：关注了雾雾就是 1）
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
      // 位置：锚点右边放得下就放右边，不然放左边；不出屏幕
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

  // ================================================================ 关于雾雾（小卡片）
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
  profile.setListening = (s) => { profile.listening = s || null; renderProfile(); };
  renderProfile();

  // ================================================================ 粉丝作品
  const fanart = (ui.fanart = {});
  let fList = [];
  ui.fanartCard = function (f) {
    const a = el('a', { class: 'fa', href: '#/fanart' });
    const fig = el('figure', { class: 'fa-pic', style: { margin: 0 } });
    // file: 'fa1.jpg'（在 img/fanart/ 下）或者完整的相对地址；没有就按 id 找
    const file = f.file || f.src;
    const src = file ? (/[\/:]/.test(file) ? file : 'img/fanart/' + file) : f.id ? 'img/fanart/' + f.id + '.jpg' : null;
    const ph = () => el('div', { class: 'fa-ph', html: icon('brush') });
    if (src) {
      const img = el('img', { src: /^(https?:|\.|\/)/.test(src) ? src : _.asset(src), alt: f.title || f.caption || '', loading: 'lazy', decoding: 'async' });
      img.addEventListener('error', () => img.replaceWith(ph()), { once: true });
      fig.append(img);
    } else fig.append(ph());
    const title = f.title || f.caption || '';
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

  // ================================================================ 提问箱入口
  const qb = doc.getElementById('qbox-entry-btn');
  if (qb) qb.addEventListener('click', () => { if (ui.qbox) ui.qbox.open(); });

  vods.set([]); members.set([]); fanart.set([]);
})(window);
