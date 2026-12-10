// 直播画面上的东西：角标、在线人数、番茄钟、麦克风、便利贴、音乐条、追踪丢失、控制条、暂停、
// 开播提醒横幅、遮罩层（真实摄像头 / 下播卡 / 没在播）、点击开启声音、加载画面。全部挂在 WW.ui.live。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;
  const live = (ui.live = ui.live || {});

  const P = doc.getElementById('player');
  if (!P) return;
  const pad = _.pad;
  const fmtDur = (s) => (WW.clock ? WW.clock.fmtDur(s) : String(s));

  // ---------------------------------------------------------------- 搭骨架
  const $ = {};
  $.badge = el('div', { class: 'ov ov-badge', hidden: true },
    el('span', { class: 'live', html: '<i></i>' + esc(t('badgeLive')) }),
    el('span', { class: 'txt' }, ($.badgeText = el('span', { class: 'bt' })), ($.up = el('span', { class: 'up tnum' }))));
  $.right = el('div', { class: 'ov ov-right' },
    ($.mic = el('span', { class: 'ov-chip ov-mic', hidden: true })),
    ($.count = el('span', { class: 'ov-chip ov-count', hidden: true })));
  $.pomo = el('div', { class: 'ov ov-pomo', hidden: true });
  $.sticky = el('div', { class: 'ov ov-sticky', hidden: true });
  $.music = el('div', { class: 'ov ov-music', hidden: true });
  $.cover = el('div', { id: 'cover', 'data-kind': 'none' },
    ($.realcam = el('div', { class: 'cv cv-realcam', id: 'cover-realcam' }, el('img', { alt: '' }))),
    ($.endcard = el('div', { class: 'cv cv-endcard', id: 'cover-endcard' })),
    ($.offline = el('div', { class: 'cv cv-offline', id: 'cover-offline' })));
  $.track = el('div', { class: 'ov ov-track', hidden: true, role: 'status', html: icon('face-off') + `<span>${esc(t('trackingLost'))}</span><span class="bar"></span>` });
  $.banner = el('div', { class: 'ov ov-banner', 'aria-hidden': 'true', role: 'region' });
  $.ui = el('div', { class: 'ov-ui' });
  P.append($.pomo, $.sticky, $.music, $.cover, $.badge, $.right, $.track, $.banner, $.ui);
  // 回放开着、她歪头探出来看你的那几秒（Stage 的 tilt peek）：今日心愿和便利贴先藏起来，手机上它们正好挡在顶上那条里她的脸前面。
  // 她缩回去（回放关掉那一帧）就放回来；回放关了也一定放回来
  _.on('stage:corrupt', (p = {}) => {
    if (p.kind !== 'peek' || p.style !== 'tilt') return;
    if (p.phase === 'start') P.classList.add('is-tilt-peek');
    else if (p.phase === 'back' || p.phase === 'end') P.classList.remove('is-tilt-peek');
  });
  _.on('ui:occlude', (s = {}) => { if (!(s.on && s.source === 'vod')) P.classList.remove('is-tilt-peek'); });
  // 高潮逼近、木头人回头的时候她的真眼睛贴近镜头（Stage 发 stage:photoEyes {on, near}）：同样藏起今日心愿和便利贴，结束就放回来
  _.on('stage:photoEyes', (p = {}) => { P.classList.toggle('is-photo-eyes', !!p.on); });

  // ---------------------------------------------------------------- 计时（一个定时器管所有倒计时 / 正计时）
  const st = { day: null, start: null, pomo: null, pomoFired: false, count: null };
  let lastSec = -1;
  function tick() {
    const now = Date.now();
    const sec = Math.floor(now / 1000);
    if (sec === lastSec) return;
    lastSec = sec;
    if (st.start != null) $.up.textContent = fmtDur((now - st.start) / 1000);
    if (st.pomo) {
      const left = Math.max(0, Math.ceil((st.pomo.endsAt - now) / 1000));
      $.pomoTime.textContent = pad(Math.floor(left / 60)) + ':' + pad(left % 60);
      if (left === 0 && !st.pomoFired) { st.pomoFired = true; emit('pomodoro:end', { mode: st.pomo.mode }); }
    }
  }
  setInterval(tick, 200);

  // setBadge({day, start})：左上角「● LIVE　陪你自习 · 第 1,031 天」+ 已播时长
  live.setBadge = function ({ day, start } = {}) {
    if (day != null) st.day = day;
    if (start != null) st.start = +start;
    $.badgeText.textContent = t('badgeText', { day: _.fmtNum(st.day != null ? st.day : 1031) });
    $.badge.hidden = false;
    if (ui.info && st.day != null) ui.info.setDay(st.day);
    lastSec = -1; tick();
  };
  // setCount(n)：右上角在线人数
  live.getCount = () => st.count;
  live.setCount = function (n) {
    st.count = n;
    if (n == null || doc.documentElement.classList.contains('off-air')) { $.count.hidden = true; return; } // 下播了：右上角不再显示人数
    $.count.innerHTML = icon('user') + `<b>${esc(_.fmtNum(n))}</b>`;
    $.count.setAttribute('aria-label', t('viewersAria', { n }));
    $.count.hidden = false;
  };
  // setPomodoro({mode:'focus'|'break', endsAt})：左下角番茄钟，到 0 发 pomodoro:end
  live.setPomodoro = function (p) {
    if (!p) { st.pomo = null; $.pomo.hidden = true; return; }
    st.pomo = { mode: p.mode === 'break' ? 'break' : 'focus', endsAt: +p.endsAt };
    st.pomoFired = false;
    $.pomo.className = 'ov ov-pomo' + (st.pomo.mode === 'break' ? ' is-break' : '');
    $.pomo.innerHTML = icon('tomato') + `<span>${esc(st.pomo.mode === 'break' ? t('pomoBreak') : t('pomoFocus'))}</span>`;
    $.pomoTime = el('b', { class: 'tnum' });
    $.pomo.append($.pomoTime);
    $.pomo.hidden = false;
    lastSec = -1; tick();
  };
  // setMic(on)：关着显示「麦克风已静音」；开着只有图标
  live.setMic = function (on) {
    $.mic.classList.toggle('is-on', !!on);
    $.mic.innerHTML = on ? icon('mic') + `<span>${esc(t('micOpen'))}</span>` : icon('mic-off') + `<span>${esc(t('micMuted'))}</span>`;
    $.mic.hidden = false;
  };

  // setSticky(lines)：右下角便利贴，[{text, checked:null|false|true}]，立刻变，没有动画
  const BOX = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.4 3.9c4.4-.7 9-.6 13.4-.3.5 4.2.6 8.5.1 12.8-4.4.6-8.9.5-13.3.2-.4-4.2-.6-8.5-.2-12.7z" fill="none" stroke="#3a3c40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.4 3.9c4.4-.7 9-.6 13.4-.3.5 4.2.6 8.5.1 12.8-4.4.6-8.9.5-13.3.2-.4-4.2-.6-8.5-.2-12.7z" fill="none" stroke="#3a3c40" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 10.4c1.5 1.2 2.7 2.7 3.6 4.6 2.4-5 5.6-9.2 10.3-12.8" fill="none" stroke="#c0453a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  live.setSticky = function (lines) {
    $.sticky.innerHTML = '';
    if (!lines || !lines.length) { $.sticky.hidden = true; return; }
    for (const ln of lines) {
      const plain = ln.checked == null;
      const row = el('div', { class: 'ln' + (plain ? ' plain' : '') + (ln.checked ? ' is-done' : '') });
      if (!plain) row.append(el('span', { class: 'bx', html: ln.checked ? TICK : BOX }));
      row.append(el('span', { class: 'tx', text: ln.text }));
      $.sticky.append(row);
    }
    $.sticky.hidden = false;
  };

  // setMusic({title, idx, total, loop, ended, list})：底部细条「正在播放：下雨的周二 · 雾雾的歌单 3/8」
  live.setMusic = function (m) {
    if (!m) { $.music.hidden = true; return; }
    let text;
    if (m.ended) text = t('musicEnded');
    else {
      text = t('musicNow') + (m.title || '');
      if (m.total) text += ' · ' + (m.list || t('musicList')) + ' ' + (m.idx || 1) + '/' + m.total;
    }
    $.music.innerHTML = icon('music') + `<span class="mt">${esc(text)}</span>` + `<span class="lp${m.loop ? ' is-on' : ''}" title="loop">${icon('loop')}</span>`;
    $.music.hidden = false;
  };
  live.trackingLost = function (on) { $.track.hidden = !on; emit('ui:track', { on: !!on }); };

  // ---------------------------------------------------------------- 遮罩层
  // cover('none'|'realcam'|'endcard'|'offline')：瞬间盖上，不淡入。realcam 的图由舞台设置：
  // WW.ui.live.setCoverImage('realcam', url)，或者直接改 #cover-realcam img 的 src。
  live.cover = function (kind) {
    kind = ['realcam', 'endcard', 'offline'].includes(kind) ? kind : 'none';
    $.cover.dataset.kind = kind;
    P.dataset.cover = kind;
    if (kind === 'offline' && !$.offline.firstChild) live.offline({});
    // 下播卡和「没在播」盖上时，信息栏的「直播中」和站名旁的红点一起关掉；回到 none 时再打开
    if (onAirAuto) setOnAir(kind !== 'endcard' && kind !== 'offline', true);
    emit('ui:cover', { kind });
  };
  // setOnAir(bool)：手动开关「直播中」（关 = 头像下面灰色「未开播」、站名旁不再有红点、标签页标题不带「直播中」）。
  // setOnAir(null)：交还给 cover() 自动判断。
  let onAir = true, onAirAuto = true;
  function setOnAir(on, auto) {
    if (!auto) onAirAuto = on == null;
    if (on == null) on = !['endcard', 'offline'].includes(live.coverKind());
    on = !!on;
    if (on === onAir && auto) return;
    onAir = on;
    doc.documentElement.classList.toggle('off-air', !on);
    for (const n of _.$$('.ib-av .lv')) n.textContent = on ? t('liveDot') : t('offAir');
    const dot = _.$('.live-dot'); if (dot) dot.hidden = !on;
    if (ui.setOnAirTitle) ui.setOnAirTitle(on);
    live.setCount(st.count);
    emit('ui:onAir', { on });
  }
  live.setOnAir = (on) => setOnAir(on, false);
  live.isOnAir = () => onAir;
  live.startedAt = () => st.start;
  live.coverKind = () => $.cover.dataset.kind;
  live.setCoverImage = function (kind, url) {
    if (kind === 'realcam') $.realcam.querySelector('img').src = url;
    else if (kind === 'offline') $.offline.style.backgroundImage = `linear-gradient(180deg, rgba(10,12,16,.55), rgba(10,12,16,.82)), url("${url}")`;
    else if (kind === 'endcard') $.endcard.style.backgroundImage = `linear-gradient(180deg, rgba(10,12,16,0) 35%, rgba(10,12,16,.72)), url("${url}")`;
  };
  // 下播以后的「清除本站观看记录」：小小一行灰字，像平台页面底下的那种链接（页脚里也有一条）
  function clearLink() {
    const a = el('button', { class: 'ec-clear', type: 'button', text: t('clearHistory') });
    a.addEventListener('click', (e) => { e.stopPropagation(); ui.clearHistory(); });
    return a;
  }
  live.offline = function ({ title, sub } = {}) {
    if (sub && /主播[：:]\s*(?!雾雾)/.test(sub)) sub = null; // 不把别人写成主播
    $.offline.innerHTML = '';
    $.offline.append(el('div', { class: 'ec-in' }, el('h3', { text: title || t('offlineTitle') }), el('p', { text: sub || t('offlineSub') }), clearLink()));
    // 余波：mascot.set('offline') 以后，离线页角落里小自习君坐在空椅子旁边
    if (ui.mascot && ui.mascot.state() === 'offline') $.offline.append(el('div', { class: 'off-mascot' }, ui.mascot.el(200)));
  };
  _.on('ui:mascot', (e) => { if (e && e.state === 'offline' && live.coverKind && live.coverKind() === 'offline' && !$.offline.querySelector('.off-mascot')) $.offline.append(el('div', { class: 'off-mascot' }, ui.mascot.el(200))); });
  // giftBanner({user, avatar, gift, n})：送礼横幅，从画面左边滑进来停一会儿（平台的，谁送的都一样）
  let gbT = 0;
  live.giftBanner = function ({ user, avatar, gift = t('cocoa'), n = 1 } = {}) {
    const old = P.querySelector('.ov-gift'); if (old) old.remove();
    clearTimeout(gbT);
    const b = el('div', { class: 'ov ov-gift', 'aria-hidden': 'true' },
      el('img', { class: 'gb-av', src: _.avatarUrl(avatar || null, user), alt: '' }),
      el('div', { class: 'gb-t' }, el('b', { text: user || '' }), el('span', { text: t('giftBanner', { gift, n }) })),
      el('img', { class: 'gb-ic', src: _.asset('img/ui/av-cocoa.svg'), alt: '' }),
      el('em', { class: 'gb-n', text: '×' + n }));
    P.append(b);
    requestAnimationFrame(() => b.classList.add('is-in'));
    gbT = setTimeout(() => { b.classList.add('is-out'); setTimeout(() => b.remove(), 400); }, 4600);
    emit('ui:giftBanner', { user, gift, n });
    return b;
  };
  // endcard.show({durText, next})：「直播已结束 · 本次直播 3 小时 59 分」+「明晚 21:00 · 主播：xxx」
  let ecGhost = null; // 结束页「未登录用户」那行的闪动
  live.endcard = {
    // show({durText, next, total, sameDevice, top:[{name, dur, note}], credits:[名字…]})；旧的 audience:[…] 也认
    show({ durText, next, audience, total, sameDevice, top, credits } = {}) {
      const dt = (durText || '').trim();
      const line = /直播已结束/.test(dt) ? dt : t('endcardTitle') + (dt ? ' · ' + (/^本次直播/.test(dt) ? dt : t('endcardDur', { dur: dt })) : '');
      // next:true（或旧写法传名字/对象）→「今晚21:00 · 晚自习」（过了九点是「明晚」）；传一整句就照原样显示。
      // 一天 24 小时都开着，晚自习是 21:00 那一场：按你这边现在几点说
      // （site.json 里那句要是还写着「晚上九点 · 晚自习」，把「晚上」换成今晚 / 明晚）
      const nextLine = () => {
        const late = new Date().getHours() >= 21;
        const s = t('endcardNext', { when: late ? t('ecTomorrow') : t('ecTonight') });
        return /今晚|明晚|今天|明天/.test(s) ? s : s.replace(/^(晚上|每晚)?/, late ? '明晚' : '今晚');
      };
      let nx = next;
      if (nx === true || (nx && typeof nx === 'object')) nx = nextLine();
      else if (nx && !/[·：:]/.test(nx) && !/21:00|九点/.test(nx)) nx = nextLine();
      // 主播只有雾雾：带「主播：别人」的整句换成「今晚21:00 · 晚自习」
      if (typeof nx === 'string' && /主播[：:]\s*(?!雾雾)/.test(nx)) nx = nextLine();
      $.endcard.innerHTML = '';
      $.endcard.append(el('img', { class: 'ec-sigil', src: _.asset('img/ui/sigil_64.png'), alt: '', 'aria-hidden': 'true' })); // 铅笔眼睛（§8.4），不解释
      const box = el('div', { class: 'ec-in' }, el('h3', { text: line }));
      if (total != null || (top && top.length)) {
        const au = el('div', { class: 'ec-aud' });
        if (total != null) au.append(el('div', { class: 'ec-aud-h', text: t('ecTotal', { n: _.fmtNum(total) }) + (sameDevice != null ? ' · ' + t('ecSameDevice', { n: _.fmtNum(sameDevice) }) : '') }));
        if (top && top.length) {
          au.append(el('div', { class: 'ec-aud-s', text: t('ecTop') }));
          const g = el('div', { class: 'ec-top' });
          for (const a of top) g.append(el('b', { text: a.name || '' }), el('span', { class: 'ec-dur tnum', text: a.dur || '' }), el('span', { class: 'ec-note', text: a.note || '' }));
          au.append(g);
        }
        box.append(au);
      } else if (audience && audience.length) {
        const au = el('div', { class: 'ec-aud' }, el('div', { class: 'ec-aud-h', text: t('ecAudienceHead', { n: audience.length }) }));
        for (const a of audience) {
          const r = el('div', { class: 'ec-aud-r' }, el('b', { text: a.name || '' }));
          if (a.dur) r.append(el('span', { text: ' · ' + (/^观看/.test(a.dur) ? a.dur : t('ecWatched', { dur: a.dur })) }));
          if (a.note) r.append(el('span', { class: 'ec-note', text: ' · ' + a.note }));
          au.append(r);
        }
        box.append(au);
      }
      if (nx) box.append(el('div', { class: 'ec-next', text: nx }));
      // 你留下的：送出的热可可、关注（「你关注的主播 明天21:00开播」）
      const cups = WW.perks && WW.perks.cocoaSent ? WW.perks.cocoaSent() : 0;
      const fol = ui.info && ui.info.state && ui.info.state().following;
      if (cups || fol) {
        const mine = el('div', { class: 'ec-mine' });
        if (cups) mine.append(el('span', { html: icon('cocoa') + esc(t('ecCocoa', { n: cups })) }));
        if (fol) mine.append(el('span', { html: icon('bell') + esc(t('ecFollow', { when: new Date().getHours() < 21 ? t('ecTonight') : t('ecTomorrow') })) }));
        box.append(mine);
      }
      box.append(clearLink());
      $.endcard.append(box);
      live.cover('endcard');
      for (const r of $.endcard.querySelectorAll('.ec-top b')) if (/未登录用户/.test(r.textContent)) r.classList.add('fx-unl');
      if (ui.fx) { if (ecGhost) ecGhost.stop(); ecGhost = ui.fx.ghostAuto('.cv-endcard .fx-unl', { every: [2500, 6000], hold: 0.35, first: 4000 }); }
      // 片尾滚动：今晚的观众名一个个滚过去，最后是你，再后面是「未登录用户（与你同一设备）」
      if (credits && credits.length) {
        const roll = el('div', { class: 'ec-roll', 'aria-hidden': 'true' });
        const col = el('div', { class: 'ec-roll-in' });
        for (const n of credits) col.append(el('span', { text: n, class: /未登录用户/.test(n) ? 'fx-unl' : null }));
        roll.append(col);
        $.endcard.append(roll);
        const dur = Math.max(8000, Math.min(40000, credits.length * 60));
        // 停的时候最后两行（你、未登录用户）在滚动区的中间
        const end = -(col.offsetHeight - roll.clientHeight * 0.5);
        col.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${Math.min(0, end)}px)` }], { duration: dur, easing: 'cubic-bezier(.3,0,.7,1)', fill: 'forwards', delay: 600 });
      }
    },
    hide() { if (ecGhost) { ecGhost.stop(); ecGhost = null; } if (live.coverKind() === 'endcard') live.cover('none'); },
  };

  // ---------------------------------------------------------------- 开播提醒横幅
  let bannerOn = false;
  // holdMini(true)：暂时别进小窗（离开直播页、或者在直播页往下滑到播放器大半看不见时都会进小窗）；松开时补上。见 shell.js
  live.holdMini = (on) => (ui.holdMini ? ui.holdMini(on) : undefined);
  live.banner = {
    show({ text, ok, no, title } = {}) {
      // http 打开时浏览器通知用不了：不许诺「浏览器会通知你」
      const inpage = ui.inpageOnly && ui.inpageOnly();
      if (inpage && (!text || /浏览器|通知/.test(text))) text = t('bannerTextInpage');
      $.banner.innerHTML = '';
      const okB = el('button', { class: 'btn btn-primary', type: 'button', text: ok || t('bannerOk') });
      const noB = el('button', { class: 'btn', type: 'button', text: no || t('bannerNo') });
      okB.addEventListener('click', () => { live.banner.hide(); emit('banner:ok'); });
      noB.addEventListener('click', () => { live.banner.hide(); emit('banner:no'); });
      $.banner.append(el('div', { class: 'bn-ic', html: icon('bell') }),
        el('div', { class: 'bn-t', html: `<b>${esc(title || t('bell'))}</b>${esc(text || '')}` }),
        el('div', { class: 'bn-a' }, noB, okB));
      $.banner.classList.add('is-on');
      emit('banner:show');
      $.banner.setAttribute('aria-hidden', 'false');
      bannerOn = true;
    },
    hide() {
      $.banner.classList.remove('is-on');
      $.banner.setAttribute('aria-hidden', 'true');
      bannerOn = false;
    },
    rect: () => $.banner.getBoundingClientRect(),
    isOn: () => bannerOn,
  };

  // ---------------------------------------------------------------- 平台界面（控制条等）
  const ctl = el('div', { class: 'ctl', role: 'toolbar', 'aria-label': t('ctl.settings') });
  const cb = (name, label, onclick) => el('button', { class: 'cb', type: 'button', 'aria-label': label, title: label, html: icon(name), onclick });
  const cs = { paused: false, volume: 0.8, muted: false, quality: 0, webfull: false, fs: false, music: true, rain: true, latencyAuto: true };
  const bPlay = cb('pause', t('ctl.pause'), () => { const on = !cs.paused; live.paused(on); emit('player:pause', { on, paused: on }); });
  const bVol = cb('volume', t('ctl.mute'), () => setVol(cs.volume, !cs.muted, true));
  const volIn = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: String(cs.volume), 'aria-label': t('ctl.volume') });
  volIn.addEventListener('input', () => setVol(+volIn.value, +volIn.value === 0, true));
  // 延迟文案：site.json 的 latencyFmt（'延迟 {s}s'，s 是数字），没有就用旧的 latency（'延迟 {s}'，s 带单位）
  const latText = (n) => (t('latencyFmt') ? t('latencyFmt', { s: n }) : t('latency', { s: n + 's' }));
  const lat = el('span', { class: 'lat', text: latText('1.8') });
  const qBtn = el('button', { class: 'cb', type: 'button', 'aria-haspopup': 'menu', 'aria-label': t('ctl.quality'), title: t('ctl.quality'), text: t('quality')[0] });
  const qMenu = el('div', { class: 'ctl-menu', role: 'menu', hidden: true });
  t('quality').forEach((q, i) => qMenu.append(el('button', { type: 'button', role: 'menuitemradio', 'data-i': i, text: q, onclick: () => { setQuality(i, true); closeMenus(); } })));
  const sBtn = cb('sliders', t('ctl.settings'));
  sBtn.setAttribute('aria-haspopup', 'menu');
  const sMenu = el('div', { class: 'ctl-menu', role: 'menu', hidden: true });
  const tgl = (key, label) => {
    const inp = el('input', { type: 'checkbox', checked: cs[key] ? true : null });
    inp.addEventListener('change', () => { cs[key] = inp.checked; emit('player:' + key, { on: inp.checked }); });
    const lab = el('label', null, el('span', { text: label }), inp, el('span', { class: 'sw' }));
    lab.inp = inp;
    return lab;
  };
  const tMusic = tgl('music', t('toggleMusic')), tRain = tgl('rain', t('toggleRain'));
  // 减少闪烁：存起来，WW.safeMode 给所有效果看（页面闪、抖、跳脸的闪光都要看它）
  const tSafe = (() => {
    const inp = el('input', { type: 'checkbox' });
    const lab = el('label', { class: 'ctl-safe' }, el('span', { text: t('toggleSafe') }), inp, el('span', { class: 'sw' }));
    inp.addEventListener('change', () => setSafe(inp.checked, true));
    lab.inp = inp;
    return lab;
  })();
  // 清晰度（原画 / 超清 / 流畅）挪进设置菜单里一行，控制条上的位置给机位切换
  const qRow = el('div', { class: 'ctl-qrow', role: 'radiogroup', 'aria-label': t('qualityLabel') }, el('span', { text: t('qualityLabel') }));
  const qSeg = el('span', { class: 'ctl-qseg' });
  t('quality').forEach((q, i) => qSeg.append(el('button', { type: 'button', role: 'radio', 'data-i': i, text: q, onclick: () => setQuality(i, true) })));
  qRow.append(qSeg);
  sMenu.append(qRow, tMusic, tRain, tSafe);
  function setSafe(on, user) {
    on = !!on;
    WW.safeMode = on;
    tSafe.inp.checked = on;
    doc.documentElement.classList.toggle('safe-mode', on);
    if (user) _.set('safe', on);
    emit('ui:safe', { on, user: !!user });
  }
  {
    const saved = _.get('safe', null);
    const reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSafe(saved != null ? saved : (/[#&?]safe\b/.test(root.location.hash + root.location.search) || reduce), false);
  }
  live.safeMode = (on) => { if (on != null) setSafe(on, true); return !!WW.safeMode; };
  const bPip = cb('pip', t('ctl.pip'), () => pip());
  const bWeb = cb('webfull', t('ctl.webfull'), () => setWebfull(!cs.webfull, true));
  const bFs = cb('fullscreen', t('ctl.fullscreen'), () => setFs(!cs.fs));
  // 机位：[原画][手部]（学习直播常见的手部机位，俯拍她写题）。发 ui:cam {cam:'main'|'hand', user, locked}
  const camSeg = el('div', { class: 'cam-seg', role: 'radiogroup', 'aria-label': t('camAria') });
  const camBtns = { main: el('button', { type: 'button', role: 'radio', 'data-cam': 'main', text: t('camMain') }), hand: el('button', { type: 'button', role: 'radio', 'data-cam': 'hand', text: t('camHand') }) };
  camSeg.append(camBtns.main, camBtns.hand);
  ctl.append(bPlay, el('div', { class: 'vol' }, bVol, volIn), lat, el('span', { class: 'sp' }),
    camSeg, el('div', { class: 'menu-wrap' }, sBtn, sMenu), bPip, bWeb, bFs);

  const chipPaused = el('div', { class: 'ui-chip chip-paused', hidden: true, html: icon('pause') + esc(t('paused')) });
  const bigPlay = el('button', { class: 'big-play', type: 'button', hidden: true, 'aria-label': t('ctl.play'), html: icon('play') });
  bigPlay.addEventListener('click', (e) => { e.stopPropagation(); live.paused(false); emit('player:pause', { on: false, paused: false }); });
  const chipSound = el('button', { class: 'ui-chip chip-sound', type: 'button', hidden: true, html: icon('volume-x') + esc(t('soundChip')) });
  chipSound.addEventListener('click', (e) => { e.stopPropagation(); chipSound.hidden = true; emit('player:sound', { on: true }); });
  const spinner = el('div', { class: 'spinner', hidden: true });
  const loading = el('div', { class: 'ov-loading', role: 'status' }, el('span', { text: t('loading') }), el('div', { class: 'lb' }, el('i')));
  const gateEl = el('div', { class: 'ov-gate', hidden: true },
    el('button', { class: 'gt-btn', type: 'button', html: icon('volume') + '<span class="gt-t"></span>' }),
    el('p', { class: 'gt-sub' }),
    el('div', { class: 'gt-tips', hidden: true }));
  const gate = { open: false, resolve: null, p: null };
  $.ui.append(ctl, chipPaused, bigPlay, chipSound, spinner, gateEl, loading);

  function setIcon(btn, name, label) {
    btn.querySelector('use').setAttribute('href', _.asset('img/ui/icons.svg') + '#i-' + name);
    if (label) { btn.setAttribute('aria-label', label); btn.title = label; }
  }
  function setVol(v, muted, user) {
    cs.volume = Math.max(0, Math.min(1, v)); cs.muted = !!muted;
    volIn.value = String(cs.muted ? 0 : cs.volume);
    setIcon(bVol, cs.muted || cs.volume === 0 ? 'volume-x' : 'volume', cs.muted ? t('ctl.unmute') : t('ctl.mute'));
    if (user) emit('player:volume', { value: cs.volume, muted: cs.muted });
  }
  function setQuality(i, user) {
    cs.quality = i;
    qBtn.textContent = t('quality')[i];
    for (const b of qMenu.children) b.classList.toggle('is-on', +b.dataset.i === i);
    for (const b of qSeg.children) { b.classList.toggle('is-on', +b.dataset.i === i); b.setAttribute('aria-checked', +b.dataset.i === i ? 'true' : 'false'); }
    P.classList.toggle('q-smooth', i === 2);
    if (user) {
      spinner.hidden = false;
      setTimeout(() => { spinner.hidden = true; }, 1000);
      emit('player:quality', { value: t('quality')[i], index: i });
    }
  }
  setQuality(0, false);
  function closeMenus() { qMenu.hidden = true; sMenu.hidden = true; }
  function toggleMenu(m) { const open = m.hidden; closeMenus(); m.hidden = !open; showCtl(); }
  qBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(qMenu); });
  sBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(sMenu); });
  doc.addEventListener('pointerdown', (e) => { if (!e.target.closest('.menu-wrap')) closeMenus(); });

  function setWebfull(on, user) {
    cs.webfull = on;
    doc.body.classList.toggle('webfull', on || cs.fs);
    setIcon(bWeb, on ? 'close' : 'webfull', on ? t('ctl.webfullExit') : t('ctl.webfull'));
    if (user) emit('player:webfull', { on });
    if (ui._emitResize) requestAnimationFrame(ui._emitResize);
  }
  function setFs(on) {
    const de = doc.documentElement;
    if (on) {
      const r = de.requestFullscreen ? de.requestFullscreen() : null;
      cs.fs = true; doc.body.classList.add('webfull');
      if (r && r.catch) r.catch(() => { cs.fs = false; if (!cs.webfull) doc.body.classList.remove('webfull'); });
    } else if (doc.fullscreenElement) doc.exitFullscreen();
    else { cs.fs = false; if (!cs.webfull) doc.body.classList.remove('webfull'); }
    emit('player:fullscreen', { on });
  }
  doc.addEventListener('fullscreenchange', () => {
    const on = !!doc.fullscreenElement;
    if (!on && cs.fs) { cs.fs = false; if (!cs.webfull) doc.body.classList.remove('webfull'); }
    setIcon(bFs, on ? 'fullscreen-exit' : 'fullscreen', on ? t('ctl.fullscreenExit') : t('ctl.fullscreen'));
    if (ui._emitResize) requestAnimationFrame(ui._emitResize);
  });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cs.webfull && !doc.fullscreenElement && !(_.modal && _.modal.top())) setWebfull(false, true);
  });
  let pipVideo = null;
  // iOS Safari 没有 document.pictureInPictureEnabled：用 video.webkitSetPresentationMode('picture-in-picture')
  const iosPip = () => !doc.pictureInPictureEnabled && !!(root.HTMLVideoElement && HTMLVideoElement.prototype.webkitSetPresentationMode);
  async function pip(want) {
    const canvas = P.querySelector('#stage-host canvas');
    const isOn = !!doc.pictureInPictureElement || !!(pipVideo && pipVideo.webkitPresentationMode === 'picture-in-picture');
    if (want == null) want = !isOn;
    if (!!want === isOn) return isOn;
    emit('player:pip', { on: !!want });
    try {
      const ios = iosPip();
      if (!want) { if (ios && pipVideo) pipVideo.webkitSetPresentationMode('inline'); else await doc.exitPictureInPicture(); return false; }
      if (!canvas || !canvas.captureStream || !(doc.pictureInPictureEnabled || ios)) throw new Error('no pip');
      if (!pipVideo) {
        // iOS 不肯给 1px、透明的视频开画中画：做成一个看得见但很小、几乎透明的角落视频
        pipVideo = el('video', { muted: true, playsinline: true, style: ios ? { position: 'fixed', right: '0', bottom: '0', width: '64px', height: '36px', opacity: '0.02', pointerEvents: 'none', zIndex: '1' } : { position: 'fixed', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' } });
        pipVideo.muted = true; pipVideo.setAttribute('playsinline', ''); pipVideo.setAttribute('webkit-playsinline', '');
        pipVideo.addEventListener('leavepictureinpicture', () => { emit('player:pip', { on: false }); emit('ui:pip', { on: false }); });
        pipVideo.addEventListener('enterpictureinpicture', () => emit('ui:pip', { on: true }));
        pipVideo.addEventListener('webkitpresentationmodechanged', () => {
          const on = pipVideo.webkitPresentationMode === 'picture-in-picture';
          emit('ui:pip', { on }); if (!on) emit('player:pip', { on: false });
        });
        doc.body.append(pipVideo);
      }
      pipVideo.srcObject = canvas.captureStream(30);
      await pipVideo.play();
      if (ios) pipVideo.webkitSetPresentationMode('picture-in-picture'); else await pipVideo.requestPictureInPicture();
      return true;
    } catch (e) { ui.toast(t('pipUnsupported')); emit('player:pip', { on: false }); emit('ui:pip', { on: false, failed: true }); return false; }
  }
  // pip(true|false|undefined)：打开 / 关掉 / 切换画中画。要在点击里调（浏览器要求用户手势）。返回 Promise<是否开着>
  live.pip = (on) => pip(on);
  live.pip.supported = () => !!((doc.pictureInPictureEnabled || iosPip()) && root.HTMLCanvasElement && HTMLCanvasElement.prototype.captureStream);

  // 控制条：鼠标动一下出现，停 2.6 秒消失
  let idleT = 0;
  function showCtl() {
    P.classList.add('ctl-show'); P.classList.remove('ctl-idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      if (!qMenu.hidden || !sMenu.hidden || ctl.matches(':hover')) return showCtl();
      P.classList.remove('ctl-show');
      if (P.matches(':hover') && !P.closest('#mini-dock')) P.classList.add('ctl-idle');
    }, 2600);
  }
  P.addEventListener('pointermove', showCtl);
  P.addEventListener('pointerdown', showCtl);
  P.addEventListener('pointerleave', () => { clearTimeout(idleT); idleT = setTimeout(() => { if (qMenu.hidden && sMenu.hidden) P.classList.remove('ctl-show', 'ctl-idle'); }, 300); });
  live.controls = {
    el: ctl,
    show: showCtl,
    hide() { clearTimeout(idleT); P.classList.remove('ctl-show'); closeMenus(); },
    state: () => Object.assign({}, cs),
    setVolume: (v, muted) => setVol(v, muted, false),
    setQuality: (q) => setQuality(typeof q === 'number' ? q : Math.max(0, t('quality').indexOf(q)), false),
    setToggle(name, on) { const l = name === 'rain' ? tRain : name === 'music' ? tMusic : null; if (l) { l.inp.checked = !!on; cs[name] = !!on; } },
    setWebfull: (on) => setWebfull(!!on, false),
  };

  // ---------------------------------------------------------------- 机位：原画 / 手部
  // cam.set('hand'|'main', {lock, apply=true, user}) → 切过去（apply 时调 WW.stage.shot('hand' | 'stream')），发 ui:cam。
  // lock:true 时按钮锁住（高潮里导演强制切到手部：显示「手部」，点不动）；cam.lock(false) 解锁。cam.get() / cam.locked()
  // 舞台没有手部机位（stage 还没加 'hand'）：切过去以后舞台还是 stream → 退回原画，提示「手部机位暂时没有画面」
  const camS = { cam: 'main', locked: false };
  const stageShot = () => { try { const S = WW.stage; return S && S.frameInfo ? S.frameInfo().shot : null; } catch (e) { return null; } };
  function paintCam() {
    for (const k of ['main', 'hand']) { const b = camBtns[k], on = camS.cam === k; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.disabled = camS.locked && !on; }
    camSeg.classList.toggle('is-locked', camS.locked);
    camSeg.title = camS.locked ? t('camLocked') : t('camAria');
    P.dataset.cam = camS.cam;
  }
  function setCam(cam, o = {}) {
    cam = cam === 'hand' ? 'hand' : 'main';
    if (o.lock != null) camS.locked = !!o.lock;
    if (camS.locked && o.user) { paintCam(); return camS.cam; }
    const prev = camS.cam;
    camS.cam = cam;
    if (o.apply !== false) {
      const S = WW.stage;
      if (S && typeof S.shot === 'function') {
        S.shot(cam === 'hand' ? 'hand' : 'stream');
        if (cam === 'hand' && stageShot() && stageShot() !== 'hand' && !o.lock) { camS.cam = 'main'; paintCam(); if (o.user) ui.toast(t('camLost')); return 'main'; }
      }
    }
    paintCam();
    if (prev !== cam || o.lock != null) emit('ui:cam', { cam, user: !!o.user, locked: camS.locked });
    if (o.lock) showCtl();
    return cam;
  }
  camBtns.main.addEventListener('click', (e) => { e.stopPropagation(); setCam('main', { user: true }); });
  camBtns.hand.addEventListener('click', (e) => { e.stopPropagation(); setCam('hand', { user: true }); });
  live.cam = {
    get: () => camS.cam,
    set: (cam, o = {}) => setCam(cam, o),
    lock(on) { camS.locked = !!on; paintCam(); emit('ui:cam', { cam: camS.cam, user: false, locked: camS.locked }); },
    locked: () => camS.locked,
  };
  // 别人切了舞台机位（导演直接调 stage.shot）：按钮跟着变
  (function hookStage(n) {
    const S = WW.stage;
    if (S && S.on) { S.on('shot', ({ name }) => { const c = name === 'hand' ? 'hand' : name === 'stream' || name === 'empty' ? 'main' : null; if (c && c !== camS.cam) { camS.cam = c; paintCam(); emit('ui:cam', { cam: c, user: false, locked: camS.locked }); } }); return; }
    if (n < 120) setTimeout(() => hookStage(n + 1), 1000);
  })(0);
  paintCam();

  // setLatency(text)：「延迟 1.8s」。不调用时自己在 1.5–2.5s 之间轻轻跳；传 null 恢复自动。
  live.setLatency = function (text) {
    if (text == null) { cs.latencyAuto = true; return; }
    cs.latencyAuto = false;
    lat.textContent = /延迟/.test(text) ? text : latText(String(text).replace(/s$/, ''));
  };
  (function jitter() {
    if (cs.latencyAuto) lat.textContent = latText((1.5 + Math.random()).toFixed(1));
    setTimeout(jitter, 2200 + Math.random() * 2600);
  })();

  // paused(on)：「已暂停」；恢复时「已回到直播」
  let resumeT = 0;
  live.paused = function (on) {
    on = !!on;
    const was = cs.paused;
    cs.paused = on;
    P.classList.toggle('is-paused', on);
    setIcon(bPlay, on ? 'play' : 'pause', on ? t('ctl.play') : t('ctl.pause'));
    clearTimeout(resumeT);
    chipPaused.classList.remove('fade-out');
    if (on) { chipPaused.innerHTML = icon('pause') + esc(t('paused')); chipPaused.hidden = false; bigPlay.hidden = false; }
    else {
      bigPlay.hidden = true;
      if (was) {
        chipPaused.innerHTML = icon('play') + esc(t('resumed'));
        chipPaused.hidden = false;
        void chipPaused.offsetWidth; chipPaused.classList.add('fade-out');
        resumeT = setTimeout(() => { chipPaused.hidden = true; chipPaused.classList.remove('fade-out'); }, 2400);
      } else chipPaused.hidden = true;
    }
  };
  live.isPaused = () => cs.paused;
  // soundChip(show)：「点击开启声音」
  live.soundChip = function (show) { chipSound.hidden = !show || gate.open; };  // 左下角，番茄钟上面

  // loading(p)：加载画面。p 是 0–1 的进度；false 收起；true 显示。没人管的话页面加载完自己收起。
  let loadAuto = true;
  const bar = loading.querySelector('i');
  live.loading = function (p) {
    loadAuto = false;
    if (p === false) { bar.style.width = '100%'; loading.classList.add('is-out'); setTimeout(() => { if (loading.classList.contains('is-out')) loading.hidden = true; }, 380); return; }
    loading.hidden = false; loading.classList.remove('is-out');
    if (typeof p === 'number') bar.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%';
  };
  requestAnimationFrame(() => { if (loadAuto) bar.style.width = '62%'; });
  function autoDone() { setTimeout(() => { if (loadAuto) { live.loading(false); loadAuto = false; } }, 650); }
  if (doc.readyState === 'complete') autoDone(); else root.addEventListener('load', autoDone);


  // ---------------------------------------------------------------- 进直播间的门（浏览器拦了自动播放声音时）
  // gate({text, sub}) → Promise<true>：画面压暗（舞台照常在动），中间一个「点击进入直播间」。
  // 点下去的那一刻同步调 WW.audio.unlock()，然后收起、resolve(true)。gate.close() 收起并 resolve(false)。
  // 别的地方先点到了（全局手势解锁了声音，audio:ready）也会自己收起。
  function gateDone(ok) {
    if (!gate.open) return;
    gate.open = false;
    gateEl.hidden = true;
    P.classList.remove('is-gated');
    const r = gate.resolve; gate.resolve = null; gate.p = null;
    emit('ui:gate', { on: false, ok: !!ok });
    if (r) r(!!ok);
  }
  // 下面那几行小提示（戴耳机、浏览器通知）上的点击不算「进门」
  let tipsDownAt = -1e9;
  const gateTips = gateEl.querySelector('.gt-tips');
  gateTips.addEventListener('pointerdown', () => { tipsDownAt = performance.now(); }, true);
  gateEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.gt-tips')) return;
    try { if (WW.audio && WW.audio.unlock) WW.audio.unlock(); } catch (err) { /* 没有声音也让人进去 */ }
    gateDone(true);
  });
  // gate({text, sub, headphones:true, notify:true})
  live.gate = function (o = {}) {
    if (gate.open) return gate.p;
    gateEl.querySelector('.gt-t').textContent = o.text || t('gateBtn');
    const sub = gateEl.querySelector('.gt-sub');
    sub.textContent = o.sub != null ? o.sub : t('gateSub');
    sub.hidden = !sub.textContent;
    gateTips.innerHTML = '';
    if (o.headphones !== false) gateTips.append(el('div', { class: 'nt-row gt-hp', html: `<span class="nt-ic">${icon('headphones')}</span><span class="nt-t">${esc(t('gateHeadphones'))}</span>` }));
    if (o.notify !== false && ui.notify && ui.notify.tip) gateTips.append(ui.notify.tip());
    gateTips.hidden = !gateTips.childElementCount;
    gate.open = true;
    chipSound.hidden = true;
    gateEl.hidden = false;
    P.classList.add('is-gated');
    gate.p = new Promise((r) => { gate.resolve = r; });
    emit('ui:gate', { on: true });
    return gate.p;
  };
  live.gate.close = () => gateDone(false);
  live.gate.isOpen = () => gate.open;
  // 全局手势解锁了声音也会自己收起；但如果那一下是点在小提示上（比如「打开」通知），门留着
  _.on('audio:ready', () => setTimeout(() => { if (performance.now() - tipsDownAt > 1500) gateDone(true); }, 0));

  // ---------------------------------------------------------------- 镜头：近景时画面上的 OBS 小件让开
  _.on('shot', (e) => { P.dataset.shot = (e && e.name) || 'stream'; });

  // ---------------------------------------------------------------- 场景盖板
  // scene(src, {style:'cam'|'card', stamp}) 整块盖住画面，硬切，没有淡入淡出。scene(null) 收起。
  // cam：摄像头颗粒 + 一点暗角 + 小时间戳（stamp 为字符串就写死；true 就是现在的时间，一秒一跳）。card：干净的待机卡。
  const sceneImg = el('img', { alt: '', decoding: 'sync' });
  const sceneStamp = el('span', { class: 'sc-stamp tnum', hidden: true });
  $.scene = el('div', { class: 'ov-scene', hidden: true, 'data-style': 'cam' }, sceneImg, el('i', { class: 'sc-grain' }), el('i', { class: 'sc-vig' }), sceneStamp);
  $.cover.after($.scene);
  const preloaded = new Map();
  live.preload = function (list) {
    for (const src of [].concat(list || [])) {
      if (!src || preloaded.has(src)) continue;
      const im = new Image(); im.decoding = 'async'; im.src = src; preloaded.set(src, im);
    }
  };
  let stampLive = false;
  const p2 = (n) => String(n).padStart(2, '0');
  const camTime = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}  ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  setInterval(() => { if (stampLive && !$.scene.hidden) sceneStamp.textContent = camTime(); }, 250);
  live.scene = function (src, o = {}) {
    if (!src) {
      $.scene.hidden = true; stampLive = false;
      delete P.dataset.scene;
      emit('ui:scene', { src: null });
      return;
    }
    const style = o.style === 'card' ? 'card' : 'cam';
    if (sceneImg.getAttribute('src') !== src) sceneImg.src = src;
    $.scene.dataset.style = style;
    stampLive = o.stamp === true;
    sceneStamp.hidden = !o.stamp || style === 'card';
    if (o.stamp) sceneStamp.textContent = o.stamp === true ? camTime() : String(o.stamp);
    $.scene.hidden = false;
    P.dataset.scene = style;
    emit('ui:scene', { src, style });
  };
  live.scene.isOn = () => !$.scene.hidden;
  live.camTime = camTime;

  // ---------------------------------------------------------------- 显示器推镜
  // monitorPush({frames:[{img, quad, ms}], hold}) 一张一张硬切推进去；每一帧在 quad（归一化的四个角：左上、右上、右下、左下）
  // 里用 matrix3d 贴一个这间直播间的小页面，输入框里是你此刻正在打的字（live.monitorText(text) 可以改成固定的字，传 null 恢复实时）。
  // 不传 frames：电脑上用 img/scene/behind_you(.json)，手机（粗指针或窄屏）用 behind_you_phone(.json)；白天（本地时间）换 _day 那张。
  //   {figure:true} 用身后有人的 _figure 版本（同一个 quad）。frames 里的 img 可以只写名字（'behind_you_figure'），白天会自动换 _day。
  // 手机那块屏幕是竖的：里面贴竖版小页面（弹幕列 + 输入框），不把 16:10 的电脑页面挤进去。
  // 返回 Promise：最后一帧放完 ms 后 resolve；hold 默认 true，留着直到 monitorPush(null)。
  const mon = { text: null, run: 0, poll: 0, quad: null, frame: null, sw: 1280, sh: 800 };
  const monImg = el('img', { alt: '', decoding: 'sync' });
  const mpTop = el('div', { class: 'mp-top' }, el('i'), el('b', { class: 'mp-site' }), el('span', { class: 'mp-nav', text: '直播　回放　关于' }));
  const mpPlayer = el('div', { class: 'mp-player' }, el('span', { class: 'mp-live', text: 'LIVE' }));
  const mpList = el('div', { class: 'mp-list' });
  const mpText = el('span', { class: 'mp-text' });
  const mpInput = el('div', { class: 'mp-input' }, mpText, el('i', { class: 'mp-caret' }), el('span', { class: 'mp-send' }));
  const mpPage = el('div', { class: 'mp-page' }, mpTop, el('div', { class: 'mp-row' }, mpPlayer, el('div', { class: 'mp-chat' }, el('div', { class: 'mp-ch', text: '弹幕' }), mpList, mpInput)));
  // 竖版（手机）小页面：顶栏、一小条画面、弹幕列、输入框
  const phList = el('div', { class: 'mp-list' });
  const phText = el('span', { class: 'mp-text' });
  const phInput = el('div', { class: 'mp-input' }, phText, el('i', { class: 'mp-caret' }), el('span', { class: 'mp-send' }));
  const phPlayer = el('div', { class: 'mp-ph-player' }, el('span', { class: 'mp-live', text: 'LIVE' }));
  const mpPhone = el('div', { class: 'mp-ph' }, el('div', { class: 'mp-ph-top' }, el('b', { class: 'mp-site' })), phPlayer, el('div', { class: 'mp-ch', text: '弹幕' }), phList, phInput);
  const mpScreen = el('div', { class: 'mp-screen' }, mpPage, mpPhone, el('i', { class: 'mp-glare' }));
  $.monitor = el('div', { class: 'ov-monitor', hidden: true }, monImg, mpScreen);
  $.scene.after($.monitor);
  // 屏幕里那页的"像素"：显示器 1280×800（16:10），手机 440×792（竖的，约 1:1.8）
  // 四点透视：单位方形 → 四边形（标准做法，见 Heckbert 1989）
  function adj(m) { return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]]; }
  function mul(a, b) { const c = Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let cij = 0; for (let k = 0; k < 3; k++) cij += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = cij; } return c; }
  function mulv(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function basis(p) { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1]; const v = mulv(adj(m), [p[3][0], p[3][1], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); }
  function proj(src, dst) { const t = mul(basis(dst), adj(basis(src))); return t.map((x) => x / t[8]); }
  function normQuad(q) {
    if (!q) return null;
    if (Array.isArray(q) && q.length === 8 && typeof q[0] === 'number') q = [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]], [q[6], q[7]]];
    else if (!Array.isArray(q)) q = [q.tl, q.tr, q.br, q.bl];
    return q.map((p) => (Array.isArray(p) ? [+p[0], +p[1]] : [+p.x, +p.y]));
  }
  // 图是 object-fit:cover 铺满的；quad 是图上的归一化坐标，这里换成画面里的像素
  function placeScreen() {
    if (!mon.quad || $.monitor.hidden) return;
    const W = P.clientWidth, H = P.clientHeight;
    const iw = monImg.naturalWidth || 16, ih = monImg.naturalHeight || 9;
    const sc = Math.max(W / iw, H / ih), dw = iw * sc, dh = ih * sc, ox = (W - dw) / 2, oy = (H - dh) / 2;
    const dst = mon.quad.map(([x, y]) => [ox + x * dw, oy + y * dh]);
    const SW = mon.sw, SH = mon.sh;
    const m = proj([[0, 0], [SW, 0], [SW, SH], [0, SH]], dst);
    mpScreen.style.transform = `matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,${m[8]})`;
  }
  root.addEventListener('resize', placeScreen);
  _.on('ui:resize', placeScreen);
  function fillPage() {
    const site = _.$('#site-name');
    for (const n of mpScreen.querySelectorAll('.mp-site')) n.textContent = site ? site.textContent : '';
    const bg = monImg.src ? `url("${monImg.src}")` : '';
    mpPlayer.style.backgroundImage = bg; phPlayer.style.backgroundImage = bg;
    const phone = mpScreen.classList.contains('is-phone');
    const list = phone ? phList : mpList;
    list.innerHTML = '';
    const rows = _.$$('#chat .chat-list .msg').slice(phone ? -9 : -7);
    for (const r of rows) {
      const nm = r.querySelector('.m-name'), tx = r.querySelector('.m-text');
      if (!tx) continue;
      list.append(el('div', { class: 'mp-m' + (r.classList.contains('is-her') ? ' is-her' : '') }, el('b', { text: nm ? nm.textContent + '：' : '' }), el('span', { text: tx.textContent })));
    }
  }
  function monTick() {
    const inp = ui.chat && ui.chat.inputEl;
    const v = mon.text != null ? mon.text : inp ? inp.value : '';
    for (const [tx, box] of [[mpText, mpInput], [phText, phInput]]) {
      if (tx.textContent !== v) tx.textContent = v;
      box.classList.toggle('is-empty', !v);
    }
  }
  live.monitorText = function (text) { mon.text = text == null ? null : String(text); monTick(); };
  const jsonCache = new Map();
  function loadJson(name) {
    if (!jsonCache.has(name)) jsonCache.set(name, fetch(_.asset('img/scene/' + name + '.json'), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
    return jsonCache.get(name);
  }
  const monIsPhone = () => !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches) || root.innerWidth <= 760;
  const monIsDay = () => { try { const l = WW.lightNow && WW.lightNow(); if (l) return l === 'day'; } catch (e) { /* 按钟点 */ } const h = new Date().getHours(); return h >= 7 && h < 18; };
  const baseOf = (name) => (/behind_you_phone/.test(name || '') ? 'behind_you_phone' : /behind_you/.test(name || '') ? 'behind_you' : null);
  async function loadFrames(o) {
    const base = o.phone != null ? (o.phone ? 'behind_you_phone' : 'behind_you') : monIsPhone() ? 'behind_you_phone' : 'behind_you';
    const j = await loadJson(base);
    if (j && j.quad) return [{ img: base + (o.figure ? '_figure' : ''), quad: j.quad }];
    const old = await loadJson('monitor_push');
    return old ? (Array.isArray(old) ? old : old.frames || []) : [];
  }
  // 只写名字的（'behind_you_figure'）补上目录、白天的 _day 和 .jpg
  const fixSrc = (s, day) => {
    if (!s) return s;
    if (/[/:]/.test(s)) return s;
    if (!/\.(jpe?g|png|webp)$/i.test(s)) s = s + ((day != null ? day : monIsDay()) && !/_day$/.test(s) ? '_day' : '') + '.jpg';
    return 'img/scene/' + s;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function showFrame(f) {
    const src = fixSrc(f.img || f.src, f.day);
    mon.quad = normQuad(f.quad || f.screen);
    // 竖屏（手机）还是横屏：看名字，或者看 quad 在原图上是不是高大于宽
    let phone = f.layout ? f.layout === 'phone' : /_phone/.test(src || '');
    if (!f.layout && !/_phone/.test(src || '') && mon.quad && f.size) {
      const [w, h] = f.size, q = mon.quad;
      phone = Math.hypot((q[3][0] - q[0][0]) * w, (q[3][1] - q[0][1]) * h) > Math.hypot((q[1][0] - q[0][0]) * w, (q[1][1] - q[0][1]) * h);
    }
    mpScreen.classList.toggle('is-phone', phone);
    mon.sw = phone ? 440 : 1280; mon.sh = phone ? 792 : 800;
    if (src && monImg.getAttribute('src') !== src) monImg.src = src;
    mpScreen.hidden = !mon.quad;
    $.monitor.hidden = false;
    P.dataset.monitor = '1';
    fillPage();
    monTick();
    if (monImg.complete) placeScreen(); else monImg.onload = () => { placeScreen(); fillPage(); };
    placeScreen();
  }
  live.monitorPush = async function (o) {
    const run = ++mon.run;
    if (!o) {
      clearInterval(mon.poll); mon.poll = 0;
      $.monitor.hidden = true; delete P.dataset.monitor;
      emit('ui:monitor', { on: false });
      return;
    }
    let frames = o.frames && o.frames.length ? o.frames : null;
    if (!frames && (o.img || o.src)) frames = [{ img: o.img || o.src, quad: o.quad }];
    if (!frames) frames = await loadFrames(o);
    if (run !== mon.run || !frames.length) return;
    // 没给 quad 的帧：按名字用 behind_you / behind_you_phone 那份 json 的 quad（_figure、_day 共用）
    frames = await Promise.all(frames.map(async (f) => {
      let quad = f.quad || o.quad, size = f.size;
      const b = baseOf(f.img || f.src);
      if (b && (!quad || !size)) { const j = await loadJson(b); if (j) { quad = quad || j.quad; size = size || j.size; } }
      return Object.assign({}, f, { quad, size, day: f.day != null ? f.day : o.day });
    }));
    if (run !== mon.run) return;
    live.preload(frames.map((f) => fixSrc(f.img || f.src, f.day)));
    clearInterval(mon.poll);
    mon.poll = setInterval(monTick, 80);
    emit('ui:monitor', { on: true, frames: frames.length });
    for (let i = 0; i < frames.length; i++) {
      if (run !== mon.run) return;
      showFrame(frames[i]);
      emit('ui:monitor', { on: true, frame: i });
      await sleep(frames[i].ms != null ? frames[i].ms : o.ms != null ? o.ms : 2400);
    }
    if (run === mon.run && o.hold === false) live.monitorPush(null);
  };
  live.monitorPush.isOn = () => !$.monitor.hidden;

  // ---------------------------------------------------------------- 她的实时字幕（VTuber 那种，压在画面下方）
  // caption(text, ms?)：一个字一个字出来，ms 后收起（默认按字数算）；caption(null) 立刻收起。字幕可以和她嘴上说的不一样。
  $.caption = el('div', { class: 'ov-cap', hidden: true, 'aria-live': 'polite' }, el('span', { class: 'cap-t' }));
  P.append($.caption);
  let capT = 0, capTick = 0;
  live.caption = function (text, ms) {
    clearTimeout(capT); clearInterval(capTick);
    const box = $.caption, tx = box.querySelector('.cap-t');
    if (text == null || text === '') { box.classList.add('is-out'); capT = setTimeout(() => { box.hidden = true; box.classList.remove('is-out'); }, 260); emit('ui:caption', { text: null }); return; }
    const chars = [...String(text)];
    box.hidden = false; box.classList.remove('is-out');
    tx.textContent = '';
    let i = 0;
    const per = chars.length > 18 ? 28 : 45;
    capTick = setInterval(() => {
      i = Math.min(chars.length, i + 1);
      tx.textContent = chars.slice(0, i).join('');
      if (i >= chars.length) clearInterval(capTick);
    }, per);
    const life = ms != null ? ms : 1600 + chars.length * 190;
    capT = setTimeout(() => live.caption(null), life + chars.length * per);
    emit('ui:caption', { text: String(text), ms: life });
  };
  live.caption.isOn = () => !$.caption.hidden;

  // ---------------------------------------------------------------- 飞过画面的弹幕（B站 那种，白字黑边）
  // danmaku.push(text, {color, size:'small'|'normal'|'big'|数字倍数, speed:倍数, force}) → 那一条的元素（排不进去时 null）
  // danmaku.density(area)：用画面的多少，0..1（默认 .3，上面三成）。1 = 满屏，并且排不下时允许重叠（第四段被弹幕埋住）
  // danmaku.freeze()：每一条停在原地。clear(fadeMs) 淡掉、清空、解冻。force(true)：近景镜头也照样显示（默认近景时不显示）
  // danmaku.wall(text, {lanes, ms}) → {set(text), stop()}：一模一样的一行铺满每一道，齐步走；set() 让每一行同时换字
  $.dm = el('div', { class: 'ov-dm', 'aria-hidden': 'true' });
  $.caption.before($.dm);
  const DM = { area: 0.3, frozen: false, lanes: [], items: new Set(), queue: [], qT: 0, max: 160, walls: new Set() };
  const dm = (live.danmaku = {});
  function dmMetrics(scale) {
    const W = $.dm.clientWidth || P.clientWidth || 640, H = $.dm.clientHeight || P.clientHeight || 360;
    const fs = Math.max(14, Math.min(34, W * 0.026)) * scale;
    const lh = Math.round(fs * 1.32);
    const n = Math.max(1, Math.floor((H * Math.min(1, DM.area)) / lh));
    return { W, H, fs, lh, n };
  }
  const SIZE = { small: 0.8, normal: 1, big: 1.3 };
  // 弹幕道：从顶上那排（LIVE、麦克风、人数）下面开始，跳过今日心愿和便利贴那几行，字不会被画面边切掉。
  // 满屏刷的时候（area ≥ 1）不躲：那时候本来就该盖住一切
  let dmObsT = 0, dmObs = [];
  function dmObstacles() {
    const now = performance.now();
    if (now - dmObsT < 400) return dmObs;
    dmObsT = now; dmObs = [];
    const pr = $.dm.getBoundingClientRect();
    if (!pr.height) return dmObs;
    for (const n of P.querySelectorAll('.ov-badge, .ov-right, .ww-goal, .ov-sticky')) {
      if (n.hidden || !n.getClientRects().length) continue;
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const r = n.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom <= pr.top || r.top >= pr.bottom) continue;
      dmObs.push([r.top - pr.top - 3, r.bottom - pr.top + 3]);
    }
    return dmObs;
  }
  function dmTops(m) {
    const out = [];
    if (DM.area >= 1) { for (let y = 0; y + m.lh <= m.H; y += m.lh) out.push(Math.round(y)); return out.length ? out : [0]; }
    const obs = dmObstacles();
    let y = 2;
    while (out.length < m.n && y + m.lh <= m.H) {
      const hit = obs.find(([a, b]) => y < b && y + m.lh > a);
      if (hit) { y = Math.ceil(hit[1]); continue; }
      out.push(Math.round(y)); y += m.lh;
    }
    return out.length ? out : [Math.round(Math.max(2, Math.min(m.H - m.lh, obs.length ? obs[0][1] : 2)))];
  }
  function dmPlace(o, force) {
    const scale = typeof o.size === 'number' ? o.size : SIZE[o.size] || 1;
    const m = dmMetrics(scale);
    const node = el('span', { class: 'dm', text: o.text });
    node.style.fontSize = m.fs + 'px';
    if (o.color) node.style.color = o.color;
    node.style.visibility = 'hidden';
    $.dm.append(node);
    const w = node.offsetWidth;
    const D = (o.dur || 8000) / (o.speed || 1);
    const now = performance.now();
    // 找一道：前一条的尾巴已经进来了，而且这一条追不上它
    // （新的一条头到左边时，前一条的尾巴已经出去了，就一定追不上）
    // 道按它的像素高度记（大小不同的字道高不一样，同一个 y 才算同一道）
    const tops = dmTops(m);
    let lane = -1;
    for (const y of tops) {
      const L = DM.lanes[y];
      if (!L || (now >= L.freeAt && now + (D * m.W) / (m.W + w) >= L.t0 + L.D)) { lane = y; break; }
    }
    if (lane < 0) {
      if (!(DM.area >= 1 || force)) { node.remove(); return null; }
      lane = tops[Math.floor(Math.random() * tops.length)];
    }
    const gap = m.fs * 1.5;
    DM.lanes[lane] = { t0: now, D, w, freeAt: now + (D * (w + gap)) / (m.W + w) };
    node.style.top = lane + Math.round(m.lh * 0.08) + 'px';
    node.style.visibility = '';
    const anim = node.animate([{ transform: `translateX(${m.W}px)` }, { transform: `translateX(${-w - 4}px)` }], { duration: D, easing: 'linear', fill: 'forwards' });
    const item = { node, anim };
    DM.items.add(item);
    anim.onfinish = () => { node.remove(); DM.items.delete(item); };
    if (DM.items.size > DM.max) { const old = DM.items.values().next().value; old.anim.cancel(); old.node.remove(); DM.items.delete(old); }
    return node;
  }
  function dmDrain() {
    DM.qT = 0;
    while (DM.queue.length) {
      const o = DM.queue[0];
      if (performance.now() - o.at > 2500) { DM.queue.shift(); continue; } // 等太久的就不出了
      if (!dmPlace(o, false)) break;
      DM.queue.shift();
    }
    if (DM.queue.length) DM.qT = setTimeout(dmDrain, 180);
  }
  // 飞过画面的弹幕也有反应下限：刺激（ui.stimulus）后 1–2 秒才飞；{now}/{urgent}、高潮、刷屏（3 秒内 5 条以上）不等
  const dmFloor = [], dmAt = [];
  let dmFloorT = 0;
  function dmFlushFloor() {
    dmFloorT = 0;
    const now = performance.now();
    while (dmFloor.length && dmFloor[0].due <= now + 10) { const q = dmFloor.shift(); dm.push(q.text, Object.assign({}, q.o, { now: true })); }
    if (dmFloor.length) dmFloorT = setTimeout(dmFlushFloor, Math.max(16, dmFloor[0].due - now));
  }
  dm.push = function (text, o = {}) {
    if (DM.frozen || text == null || text === '') return null;
    if (dmHushed() && !o.force && !o.peak) return null;
    if (!o.now && !o.urgent && !o.peak && !(WW.climax && WW.climax.running) && ui.stimulus && ui.stimulus.at) {
      const now = performance.now();
      dmAt.push(now); while (dmAt.length && now - dmAt[0] > 3000) dmAt.shift();
      if (dmAt.length < 5) {
        let due = now - ui.stimulus.at() < 2600 ? ui.stimulus.at() + 1000 + Math.random() * 1000 : 0;
        if (dmFloor.length) due = Math.max(due, dmFloor[dmFloor.length - 1].due + 120);
        if (due > now) { dmFloor.push({ text, o, due }); if (!dmFloorT) dmFloorT = setTimeout(dmFlushFloor, Math.max(16, dmFloor[0].due - now)); return null; }
      }
    }
    const opt = Object.assign({ text: String(text) }, o);
    if (o.force) $.dm.classList.add('is-forced');
    const n = dmPlace(opt, false);
    if (n) return n;
    if (DM.queue.length < 40) { opt.at = performance.now(); DM.queue.push(opt); if (!DM.qT) DM.qT = setTimeout(dmDrain, 180); }
    return null;
  };
  dm.density = function (area) { if (area != null) DM.area = Math.max(0.1, Math.min(1, +area || 0.3)); $.dm.classList.toggle('is-flood', DM.area >= 1); return DM.area; };
  dm.freeze = function () {
    DM.frozen = true; DM.queue.length = 0;
    for (const it of DM.items) it.anim.pause();
    for (const w of DM.walls) w.anims.forEach((a) => a.pause());
    $.dm.classList.add('is-frozen');
    emit('ui:danmaku', { frozen: true });
  };
  dm.clear = function (fadeMs = 600) {
    const items = [...DM.items], walls = [...DM.walls];
    DM.items.clear(); DM.walls.clear(); DM.queue.length = 0; DM.lanes = [];
    const nodes = items.map((x) => x.node).concat(...walls.map((w) => w.nodes));
    for (const n of nodes) { n.style.transition = `opacity ${fadeMs}ms`; n.style.opacity = '0'; }
    setTimeout(() => { items.forEach((x) => { x.anim.cancel(); x.node.remove(); }); walls.forEach((w) => { w.anims.forEach((a) => a.cancel()); w.nodes.forEach((n) => n.remove()); }); }, fadeMs + 30);
    DM.frozen = false;
    $.dm.classList.remove('is-frozen');
    if (!DM.pinForce) $.dm.classList.remove('is-forced'); // push({force}) / wall() 的强制显示到 clear 为止；force(true) 一直有效
    emit('ui:danmaku', { cleared: true });
  };
  dm.force = (on = true) => { DM.pinForce = !!on; $.dm.classList.toggle('is-forced', !!on); };
  dm.count = () => DM.items.size;
  // danmaku.hush(ms)：吓人的那一下前后，飘屏安静下来——还在飞的一秒内淡掉，排着的作废，ms 毫秒内新来的不出（{force}/{peak} 照出）。
  // 用新的 ms 覆盖旧的；hush(0) 马上解除
  DM.hushUntil = 0;
  function dmHushed() { return performance.now() < DM.hushUntil; }
  dm.hush = function (ms = 6000) {
    const was = dmHushed();
    DM.hushUntil = performance.now() + Math.max(0, +ms || 0);
    if (!(ms > 0)) { emit('ui:danmaku', { hushed: false }); return 0; }
    if (!was) {
      DM.queue.length = 0; dmFloor.length = 0; clearTimeout(dmFloorT); dmFloorT = 0;
      const items = [...DM.items];
      DM.items.clear(); DM.lanes = [];
      for (const it of items) { it.node.style.transition = 'opacity 900ms'; it.node.style.opacity = '0'; }
      setTimeout(() => items.forEach((it) => { it.anim.cancel(); it.node.remove(); }), 930);
    }
    emit('ui:danmaku', { hushed: true, ms });
    return ms;
  };
  dm.hushed = dmHushed;
  dm.wall = function (text, o = {}) {
    const m = dmMetrics(o.size || 1);
    const lanes = Math.min(o.lanes || Math.floor(m.H / m.lh), Math.floor(m.H / m.lh));
    const D = o.ms || 7000;
    const w0 = { nodes: [], anims: [] };
    for (let i = 0; i < lanes; i++) {
      const node = el('span', { class: 'dm dm-wall', text });
      node.style.fontSize = m.fs + 'px';
      node.style.top = i * m.lh + Math.round(m.lh * 0.08) + 'px';
      $.dm.append(node);
      w0.nodes.push(node);
    }
    const w = Math.max(...w0.nodes.map((n) => n.offsetWidth));
    for (const node of w0.nodes) w0.anims.push(node.animate([{ transform: `translateX(${m.W}px)` }, { transform: `translateX(${-w - 4}px)` }], { duration: D, easing: 'linear', fill: 'forwards', iterations: o.loop ? Infinity : 1 }));
    DM.walls.add(w0);
    if (!o.loop) w0.anims[0].onfinish = () => { w0.nodes.forEach((n) => n.remove()); DM.walls.delete(w0); };
    $.dm.classList.add('is-forced');
    return {
      set(tx) { for (const n of w0.nodes) n.textContent = tx; },
      stop() { w0.anims.forEach((a) => a.pause()); },
      remove() { w0.anims.forEach((a) => a.cancel()); w0.nodes.forEach((n) => n.remove()); DM.walls.delete(w0); },
    };
  };
  // 窗口大小变了，已经在飞的不管，新来的按新尺寸排
  root.addEventListener('resize', () => { DM.lanes = []; });

  // ---------------------------------------------------------------- 黑帧
  // blackFrame(ms, {silence}) → Promise：只把直播画面（不是整页）盖黑 ms 毫秒。连着调会接上，不会提前揭开。
  //   silence:true：黑的那一刻房间声音也切到数字零，揭开时原样回来（只收自己切的：之前已经是 silence 就不管）
  const blackEl = el('div', { class: 'ov-black', hidden: true, 'aria-hidden': 'true' });
  P.append(blackEl);
  let blackUntil = 0, blackT = 0, blackWait = [], blackCut = false;
  live.blackFrame = function (ms = 120, o = {}) {
    blackUntil = Math.max(blackUntil, performance.now() + Math.max(0, +ms || 0));
    blackEl.hidden = false;
    if (o.silence && !blackCut) { try { const A = WW.audio; if (A && A.cut && (!A.state || A.state().cut === 'restore')) { A.cut('silence'); blackCut = true; } } catch (e) { /* ignore */ } }
    emit('ui:blackframe', { ms });
    const p = new Promise((res) => blackWait.push(res));
    clearTimeout(blackT);
    const check = () => {
      const left = blackUntil - performance.now();
      if (left > 2) { blackT = setTimeout(check, left); return; }
      blackEl.hidden = true; blackUntil = 0;
      if (blackCut) { blackCut = false; try { const A = WW.audio; if (A && A.state && A.state().cut === 'silence') A.cut('restore'); } catch (e) { /* ignore */ } }
      const w = blackWait; blackWait = []; w.forEach((f) => f());
    };
    blackT = setTimeout(check, Math.max(0, blackUntil - performance.now()));
    return p;
  };

  // ---------------------------------------------------------------- 图片飘屏
  // danmaku.pushImage(src, {size:'big'|'normal'|'small'|数字(画面高度的比例), speed, force}) → 元素。人群贴的拼凑图大图飞过画面
  dm.pushImage = function (src, o = {}) {
    if (DM.frozen || !src) return null;
    if (dmHushed() && !o.force && !o.peak) return null;
    const W = $.dm.clientWidth || P.clientWidth || 640, H = $.dm.clientHeight || P.clientHeight || 360;
    const k = typeof o.size === 'number' ? o.size : { small: 0.16, normal: 0.24, big: 0.34 }[o.size || 'big'] || 0.34;
    const h = Math.round(H * k);
    const node = el('img', { class: 'dm dm-img', src: /^(https?:|data:|\/|\.)/.test(src) ? src : _.asset(src), alt: '' });
    node.style.height = h + 'px';
    node.style.top = Math.round(Math.random() * Math.max(0, H - h)) + 'px';
    if (o.force) $.dm.classList.add('is-forced');
    $.dm.append(node);
    const go = () => {
      const w = node.naturalWidth ? Math.round(h * node.naturalWidth / node.naturalHeight) : h;
      const D = (o.dur || 7000) / (o.speed || 1);
      const anim = node.animate([{ transform: `translateX(${W}px)` }, { transform: `translateX(${-w - 8}px)` }], { duration: D, easing: 'linear', fill: 'forwards' });
      const item = { node, anim };
      DM.items.add(item);
      anim.onfinish = () => { node.remove(); DM.items.delete(item); };
      if (DM.frozen) anim.pause();
    };
    node.style.transform = `translateX(${W}px)`;
    if (node.complete && node.naturalWidth) go(); else { node.onload = go; node.onerror = () => node.remove(); }
    return node;
  };

  // ---------------------------------------------------------------- 缓冲画面
  // buffer({ms:1200, allChairs:false}) → Promise：卡顿时不转圈，闪一张密密麻麻的老网页小图拼贴（走廊、空教室、雨窗、台灯……），
  // 其中一格是她的空椅子；allChairs 时每一格都是空椅子。图从 img/found/（index.json 或 f01.jpg…）来，还没有就用站里现有的图做旧顶上。
  const bufEl = el('div', { class: 'ov-buffer', hidden: true, 'aria-hidden': 'true' });
  $.dm.before(bufEl);
  let foundList = null;
  const imgOk = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = src; });
  async function loadFound() {
    if (foundList) return foundList;
    let list = [];
    try {
      const r = await fetch(_.asset('img/found/index.json'), { cache: 'no-cache' });
      if (r.ok) {
        const j = await r.json();
        list = (Array.isArray(j) ? j : j.files || []).map((f) => _.asset(/[/]/.test(f) ? f : 'img/found/' + f));
        if (j.chair) { const c = _.asset(/[/]/.test(j.chair) ? j.chair : 'img/found/' + j.chair); if (await imgOk(c)) foundChair = c; }
        const ok = await Promise.all(list.map(imgOk)); // 清单里写了但还没到的图不用
        list = list.filter((_x, i) => ok[i]);
      }
    } catch (e) { /* 没有清单 */ }
    if (!list.length) {
      const probe = Array.from({ length: 24 }, (_x, i) => _.asset('img/found/f' + String(i + 1).padStart(2, '0') + '.jpg'));
      const ok = await Promise.all(probe.map(imgOk));
      list = probe.filter((_x, i) => ok[i]);
    }
    if (!list.length) list = FOUND_PH();
    foundList = list;
    return list;
  }
  const FOUND_PH = () => ['img/room/room_day.jpg', 'img/room/room_night.jpg', 'img/scene/brb.jpg', 'img/thumbs/d0001.jpg', 'img/scene/xiaolin_cam.jpg', 'img/real/realcam.jpg'].map((f) => _.asset(f)).concat([null]);
  // 空闲时先把清单探好，卡顿那一下要立刻出来
  (root.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => loadFound());
  let foundChair = null; // img/found/index.json 里的 "chair"：老网页小图风格的那把空椅子
  const chairSrc = () => _.asset(new Date().getHours() >= 7 && new Date().getHours() < 18 ? 'img/scene/realcam_empty_day.jpg' : 'img/scene/realcam_empty.jpg');
  let bufT = 0;
  live.buffer = async function (o = {}) {
    const ms = o.ms != null ? o.ms : 1200;
    const list = foundList || FOUND_PH();
    const W = P.clientWidth || 640;
    const cols = W < 500 ? 9 : 14, rows = W < 500 ? 6 : 8;
    const n = cols * rows, chairAt = Math.floor(Math.random() * n);
    bufEl.style.setProperty('--cols', cols);
    bufEl.innerHTML = '';
    const frag = doc.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const c = el('i', { class: 'bf' });
      const chair = o.allChairs || i === chairAt;
      const src = chair ? (foundChair || chairSrc()) : list[Math.floor(Math.random() * list.length)];
      if (src) {
        c.style.backgroundImage = `url("${src}")`;
        // 同一张图切不同的位置、不同的旧法，像一墙找来的小图
        c.style.backgroundPosition = `${Math.round(Math.random() * 100)}% ${Math.round(Math.random() * 100)}%`;
        c.style.backgroundSize = chair ? 'cover' : `${180 + Math.round(Math.random() * 320)}%`;
        c.style.filter = chair ? `contrast(1.1) brightness(${o.allChairs ? 0.7 + Math.random() * 0.5 : 1})` : `grayscale(${Math.random() * 0.8}) sepia(${Math.random() * 0.4}) contrast(${1 + Math.random() * 0.5}) hue-rotate(${Math.round(Math.random() * 40 - 20)}deg)`;
      } else c.classList.add('is-blank');
      if (chair) c.classList.add('is-chair');
      frag.append(c);
    }
    bufEl.append(frag);
    bufEl.hidden = false;
    P.dataset.buffer = o.allChairs ? 'chairs' : '1';
    emit('ui:buffer', { on: true, allChairs: !!o.allChairs });
    clearTimeout(bufT);
    return new Promise((res) => { bufT = setTimeout(() => { bufEl.hidden = true; delete P.dataset.buffer; emit('ui:buffer', { on: false }); res(); }, ms); });
  };

  // ---------------------------------------------------------------- 她显示器上的页面镜像
  // mirror.start({phone, fps:15}) → canvas：照着数据（不是截 DOM）重画这一页：顶栏和站名、小画面里她的空椅子、最近 6 条弹幕、
  // 输入框里你正在打的字（闪的光标）、你真实的鼠标位置（按比例）、真实的时间、你的名字。约 15 帧/秒。phone 时是竖版 440×792。
  // mirror.stop()；mirror.push({user, text})：只在镜像里多出一行（比如「我在」）；mirror.canvas()；mirror.version() 每画一帧 +1（给贴图标脏用）
  const MR = { cv: null, ctx: null, on: false, phone: false, fps: 15, last: 0, raf: 0, ver: 0, extra: [], mx: 0.5, my: 0.5, tapAt: 0, chair: null, av: new Map() };
  const mirror = (live.mirror = {});
  const FONT = () => (getComputedStyle(doc.body).fontFamily || 'sans-serif');
  root.addEventListener('pointermove', (e) => { MR.mx = e.clientX / Math.max(1, root.innerWidth); MR.my = e.clientY / Math.max(1, root.innerHeight); }, { passive: true, capture: true });
  root.addEventListener('pointerdown', (e) => { MR.mx = e.clientX / Math.max(1, root.innerWidth); MR.my = e.clientY / Math.max(1, root.innerHeight); MR.tapAt = performance.now(); }, { passive: true, capture: true });
  function imgFor(src) {
    if (!src) return null;
    let im = MR.av.get(src);
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; MR.av.set(src, im); }
    return im.complete && im.naturalWidth ? im : null;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cover(c, im, x, y, w, h) {
    const s2 = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / s2, sh = h / s2;
    c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }
  function avatar(c, src, x, y, d) {
    const im = imgFor(src);
    c.save(); c.beginPath(); c.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); c.clip();
    if (im) c.drawImage(im, x, y, d, d); else { c.fillStyle = '#d9dee4'; c.fillRect(x, y, d, d); }
    c.restore();
  }
  function fit(c, text, w) {
    if (c.measureText(text).width <= w) return text;
    let t2 = [...text];
    while (t2.length && c.measureText(t2.join('') + '…').width > w) t2.pop();
    return t2.join('') + '…';
  }
  function wrap(c, text, w, maxLines) {
    const out = []; let line = '';
    for (const ch of [...text]) {
      if (c.measureText(line + ch).width > w && line) { out.push(line); line = ch; if (out.length === maxLines) break; } else line += ch;
    }
    if (out.length < maxLines && line) out.push(line);
    if (out.length === maxLines && [...out.join('')].length < [...text].length) out[maxLines - 1] = fit(c, out[maxLines - 1] + '…', w);
    return out;
  }
  const p2m = (n) => String(n).padStart(2, '0');
  function stamp(d = new Date()) { return `${d.getFullYear()}-${p2m(d.getMonth() + 1)}-${p2m(d.getDate())} ${p2m(d.getHours())}:${p2m(d.getMinutes())}:${p2m(d.getSeconds())}`; }
  function cursorPath(c, x, y, k) {
    c.save(); c.translate(x, y); c.scale(k, k);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 16.2); c.lineTo(3.9, 12.5); c.lineTo(6.6, 18.9); c.lineTo(8.9, 17.9); c.lineTo(6.3, 11.7); c.lineTo(11.6, 11.7); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.1; c.strokeStyle = '#000'; c.stroke();
    c.restore();
  }
  function chatLines() {
    const rows = (ui.chat && ui.chat.recent ? ui.chat.recent(8) : []).filter((m) => m.kind !== 'notice' && m.kind !== 'recall');
    const all = rows.map((m) => ({ user: m.user || (m.kind === 'her' ? t('host') : m.self ? (ui.chat.self().name || '') : ''), text: m.kind === 'photo' ? '[图片]' : m.kind === 'clip' ? '[切片] ' + (m.title || '') : m.kind === 'deleted' ? t('deleted') : String(m.text || ''), her: m.kind === 'her' || m.her, sys: m.kind === 'system', self: !!m.self || m.kind === 'self', color: m.color }));
    return all.concat(MR.extra).slice(-6);
  }
  function drawChatList(c, x, y, w, h, fs, gap) {
    const lines = chatLines();
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    // 从下往上排
    let yy = y + h;
    const lh = Math.round(fs * 1.45);
    for (let i = lines.length - 1; i >= 0 && yy > y; i--) {
      const L = lines[i];
      c.font = `${fs}px ${FONT()}`;
      if (L.sys) {
        const tx = fit(c, L.text, w - 20);
        yy -= lh + gap;
        c.fillStyle = '#8a919c'; c.textAlign = 'center'; c.fillText(tx, x + w / 2, yy + fs); c.textAlign = 'left';
        continue;
      }
      const d = Math.round(fs * 1.25);
      const nameW = (() => { c.font = `600 ${fs}px ${FONT()}`; return c.measureText(L.user + '：').width; })();
      c.font = `${fs}px ${FONT()}`;
      const tagW = L.her ? fs * 2.6 : 0;
      const body = wrap(c, L.text, w - d - 10 - tagW - nameW, 2);
      const hh = Math.max(d, body.length * lh);
      yy -= hh + gap;
      if (L.her) { c.fillStyle = '#edf2f6'; rr(c, x - 4, yy - 3, w + 8, hh + 6, 6); c.fill(); }
      if (L.self) { c.fillStyle = '#e8f0f7'; rr(c, x - 4, yy - 3, w + 8, hh + 6, 6); c.fill(); }
      avatar(c, _.avatarUrl(L.her ? 'her' : L.self ? (ui.chat.self().avatar) : null, L.user), x, yy + 1, d);
      let xx = x + d + 8;
      if (L.her) { c.fillStyle = '#3c6e91'; rr(c, xx, yy + 2, fs * 2.2, fs * 1.2, 3); c.fill(); c.fillStyle = '#fff'; c.font = `600 ${Math.round(fs * 0.8)}px ${FONT()}`; c.fillText(t('hostTag'), xx + fs * 0.3, yy + fs * 1.02); xx += tagW; }
      c.font = `600 ${fs}px ${FONT()}`; c.fillStyle = L.her ? '#3c6e91' : _.nameColor(L.user, L.color);
      c.fillText(L.user + '：', xx, yy + fs * 1.05);
      c.font = `${fs}px ${FONT()}`; c.fillStyle = '#1f2329';
      body.forEach((b, k) => c.fillText(b, xx + nameW, yy + fs * 1.05 + k * lh));
    }
    c.restore();
  }
  function drawInput(c, x, y, w, h, fs) {
    const v = ui.chat && ui.chat.inputValue ? ui.chat.inputValue() : '';
    c.fillStyle = '#fff'; rr(c, x, y, w, h, 8); c.fill();
    c.lineWidth = 2; c.strokeStyle = v ? '#3c6e91' : '#d5dae0'; rr(c, x, y, w, h, 8); c.stroke();
    c.font = `${fs}px ${FONT()}`;
    const bw = h - 14;
    const tx = v ? v : '';
    const shown = (() => { let s3 = tx; while (s3 && c.measureText(s3).width > w - bw - 40) s3 = s3.slice(1); return s3; })();
    if (!v) { c.fillStyle = '#9aa1ab'; c.fillText(fit(c, (ui.chat && ui.chat.inputEl && ui.chat.inputEl.placeholder) || t('inputPh'), w - bw - 40), x + 16, y + h / 2 + fs * 0.36); }
    else { c.fillStyle = '#1f2329'; c.fillText(shown, x + 16, y + h / 2 + fs * 0.36); }
    if (Math.floor(performance.now() / 530) % 2 === 0) { const cx = x + 16 + (v ? c.measureText(shown).width + 2 : 0); c.fillStyle = '#1f2329'; c.fillRect(cx, y + h / 2 - fs * 0.62, 2, fs * 1.25); }
    c.fillStyle = v ? '#3c6e91' : '#e3e6ea'; rr(c, x + w - bw - 7, y + 7, bw, bw, 6); c.fill();
    // 发送键上的小飞机
    c.save(); c.translate(x + w - bw / 2 - 7, y + 7 + bw / 2); c.scale(bw / 40, bw / 40);
    c.beginPath(); c.moveTo(-11, -9); c.lineTo(12, 0); c.lineTo(-11, 9); c.lineTo(-7, 0); c.closePath();
    c.fillStyle = v ? '#fff' : '#9aa1ab'; c.fill(); c.restore();
  }
  function drawVideo(c, x, y, w, h, fs) {
    c.fillStyle = '#111317'; c.fillRect(x, y, w, h);
    const im = imgFor(chairSrc());
    if (im) cover(c, im, x, y, w, h);
    c.fillStyle = '#d9473a'; rr(c, x + 12, y + 12, fs * 3, fs * 1.4, 4); c.fill();
    c.fillStyle = '#fff'; c.font = `700 ${Math.round(fs * 0.85)}px ${FONT()}`; c.fillText('LIVE', x + 12 + fs * 0.55, y + 12 + fs * 1.02);
    c.font = `${Math.round(fs * 0.85)}px ui-monospace, Menlo, monospace`; c.fillStyle = 'rgba(255,255,255,.85)';
    c.fillText(stamp(), x + w - c.measureText(stamp()).width - 14, y + h - 14);
  }
  function drawDesktop(c, W, H) {
    const f = FONT();
    c.fillStyle = '#f4f5f7'; c.fillRect(0, 0, W, H);
    // 顶栏
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 60); c.fillStyle = '#e4e7eb'; c.fillRect(0, 60, W, 1);
    avatar(c, _.avatarUrl('her'), 24, 14, 32);
    c.fillStyle = '#1f2329'; c.font = `700 22px ${f}`; c.fillText(ui.siteName ? ui.siteName() : t('siteName'), 66, 38);
    c.font = `17px ${f}`; c.fillStyle = '#545b66';
    let nx = 300;
    ['直播', '回放', '提问箱', '会员', '关于'].forEach((n, i) => { if (i === 0) { c.fillStyle = '#3c6e91'; c.fillRect(nx, 57, c.measureText(n).width, 3); c.fillStyle = '#1f2329'; } else c.fillStyle = '#545b66'; c.fillText(n, nx, 37); nx += c.measureText(n).width + 40; });
    // 顶栏右边：真实时间
    c.font = `15px ${f}`; c.fillStyle = '#8a919c'; const tnow = stamp().slice(11, 16); c.fillText(tnow, nx + 20, 37);
    const me = (ui.chat && ui.chat.self().name) || '';
    if (me) { c.font = `600 17px ${f}`; const mw = c.measureText(me).width; avatar(c, _.avatarUrl(ui.chat.self().avatar, me), W - 40 - mw - 34, 16, 28); c.fillStyle = '#1f2329'; c.fillText(me, W - 32 - mw, 36); }
    // 画面
    const vx = 24, vy = 80, vw = 860, vh = Math.round(vw * 9 / 16);
    drawVideo(c, vx, vy, vw, vh, 18);
    // 信息栏
    avatar(c, _.avatarUrl('her'), vx, vy + vh + 16, 48);
    c.fillStyle = '#1f2329'; c.font = `700 22px ${f}`;
    const info = ui.info && ui.info.state ? ui.info.state() : { day: 1031 };
    c.fillText(info.title || t('streamTitle', { day: info.day || 1031 }), vx + 62, vy + vh + 36);
    c.font = `15px ${f}`; c.fillStyle = '#545b66'; c.fillText([t('host')].concat(Array.isArray(info.tags) ? info.tags : []).join('  ·  '), vx + 62, vy + vh + 60);
    c.fillStyle = '#e4e7eb'; rr(c, vx, vy + vh + 84, vw, 34, 6); c.fill();
    // 弹幕栏
    const cx = 904, cw = W - cx - 24, cy = 80, ch = H - cy - 24;
    c.fillStyle = '#fff'; rr(c, cx, cy, cw, ch, 8); c.fill(); c.strokeStyle = '#e4e7eb'; c.lineWidth = 1; rr(c, cx, cy, cw, ch, 8); c.stroke();
    c.fillStyle = '#1f2329'; c.font = `600 18px ${f}`; c.fillText('弹幕', cx + 18, cy + 32);
    c.font = `15px ${f}`; c.fillStyle = '#8a919c';
    const vc = ui.viewers && ui.viewers.count ? ui.viewers.count() : '';
    const vt = t('viewersHead', { n: vc }); c.fillText(vt, cx + cw - c.measureText(vt).width - 18, cy + 32);
    c.fillStyle = '#e4e7eb'; c.fillRect(cx, cy + 50, cw, 1);
    const ih = 64, iy = cy + ch - ih - 16;
    if (me) { avatar(c, _.avatarUrl(ui.chat.self().avatar, me), cx + 16, iy - 38, 26); c.fillStyle = '#545b66'; c.font = `15px ${f}`; c.fillText(me, cx + 50, iy - 19); }
    drawChatList(c, cx + 16, cy + 62, cw - 32, iy - 48 - (cy + 62), 17, 8);
    drawInput(c, cx + 14, iy, cw - 28, ih, 24);
  }
  function drawPhone(c, W, H) {
    const f = FONT();
    c.fillStyle = '#f4f5f7'; c.fillRect(0, 0, W, H);
    // 手机状态栏：真实时间
    const d = new Date();
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, 104);
    c.fillStyle = '#1f2329'; c.font = `600 20px ${f}`; c.fillText(`${p2m(d.getHours())}:${p2m(d.getMinutes())}`, 26, 30);
    c.lineWidth = 1.6; c.strokeStyle = '#1f2329'; rr(c, W - 62, 15, 32, 16, 4); c.stroke(); c.fillRect(W - 29, 20, 3, 6); c.fillRect(W - 59, 18, 26 * 0.62, 10);
    avatar(c, _.avatarUrl('her'), 18, 52, 34);
    c.fillStyle = '#1f2329'; c.font = `700 24px ${f}`; c.fillText(ui.siteName ? ui.siteName() : t('siteName'), 62, 78);
    c.fillStyle = '#e4e7eb'; c.fillRect(0, 103, W, 1);
    const vh = Math.round(W * 9 / 16);
    drawVideo(c, 0, 104, W, vh, 16);
    const iy = H - 92, me = (ui.chat && ui.chat.self().name) || '';
    c.fillStyle = '#fff'; c.fillRect(0, 104 + vh, W, H - 104 - vh);
    c.fillStyle = '#1f2329'; c.font = `600 19px ${f}`; c.fillText('弹幕', 18, 104 + vh + 32);
    c.fillStyle = '#e4e7eb'; c.fillRect(0, 104 + vh + 46, W, 1);
    if (me) { avatar(c, _.avatarUrl(ui.chat.self().avatar, me), 16, iy - 36, 24); c.fillStyle = '#545b66'; c.font = `15px ${f}`; c.fillText(me, 48, iy - 18); }
    drawChatList(c, 16, 104 + vh + 56, W - 32, iy - 46 - (104 + vh + 56), 17, 7);
    drawInput(c, 12, iy, W - 24, 72, 26);
  }
  function drawFrame(now) {
    MR.raf = requestAnimationFrame(drawFrame);
    if (doc.hidden || now - MR.last < 1000 / MR.fps - 2) return;
    MR.last = now;
    const c = MR.ctx, W = MR.cv.width, H = MR.cv.height;
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    if (MR.phone) drawPhone(c, W, H); else drawDesktop(c, W, H);
    // 你的鼠标（手机上是你手指点下去的地方，一圈）
    if (MR.phone) {
      const a = 1 - (now - MR.tapAt) / 700;
      if (a > 0) { c.strokeStyle = `rgba(60,70,80,${a * 0.6})`; c.lineWidth = 3; c.beginPath(); c.arc(MR.mx * W, MR.my * H, 18 + (1 - a) * 14, 0, Math.PI * 2); c.stroke(); }
    } else cursorPath(c, MR.mx * W, MR.my * H, 1.6);
    MR.ver++;
  }
  mirror.start = function (o = {}) {
    MR.phone = o.phone != null ? !!o.phone : monIsPhone();
    MR.fps = o.fps || 15;
    if (!MR.cv) { MR.cv = doc.createElement('canvas'); MR.ctx = MR.cv.getContext('2d'); }
    MR.cv.width = MR.phone ? 440 : 1280; MR.cv.height = MR.phone ? 792 : 800;
    MR.extra = [];
    imgFor(chairSrc());
    cancelAnimationFrame(MR.raf);
    MR.on = true; MR.last = 0;
    MR.raf = requestAnimationFrame(drawFrame);
    emit('ui:mirror', { on: true, phone: MR.phone });
    return MR.cv;
  };
  mirror.stop = function () { MR.on = false; cancelAnimationFrame(MR.raf); MR.raf = 0; emit('ui:mirror', { on: false }); };
  mirror.push = function (m) { if (m) { MR.extra.push({ user: m.user || '', text: String(m.text || ''), her: !!m.her || m.user === t('host') }); MR.extra = MR.extra.slice(-6); } };
  mirror.canvas = () => MR.cv;
  mirror.version = () => MR.ver;
  mirror.isOn = () => MR.on;

  // 默认状态：麦克风关着
  live.setMic(false);
})(window);
