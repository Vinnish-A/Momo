// 页面一点点坏掉。跟着剧情走：<html data-stage="1..4">、story:climax、story:ended，加上余波（之后再打开）。
//   S1：正常。追踪第一次卡住的那一下，整页跟着闪一帧、画面抖一下（全场就这一次）。
//   S2：几乎什么都没有（噪点淡到看不见）。
//   S3：偶尔（半分钟到一分钟一次）：一小段字闪成别的（不到一秒）、一帧闪、画面抖一下、画面撕一道；颜色开始发灰；鼠标停着会浮出眼睛（三分钟最多一次）。
//   S4：频繁（十来秒一次），换成平台那几句（「看看身后」「别答应」…）；她的头像眼睛换成真眼睛；「观看中」的小眼睛变成真眼睛。
//   高潮：全部让开（高潮有自己的编排）。结束后：留着，慢一点。
// 不跳脸、不挡路、不弹窗；「减少闪烁」开着时不闪、不抖、不撕（WW.safeMode）。
// WW.ui.decay.hold(true|false)：导演要安静的时候（最长的安静那三十秒）先按住。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  if (!_) return;
  const doc = root.document, de = doc.documentElement;
  const decay = (ui.decay = {});
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const now = () => Date.now();

  const S = { stage: 0, climax: false, ended: false, hold: false, s1Hiccup: false, quietUntil: 0, timer: 0, lurkAt: 0, lurking: false, idleT: 0, swaps: new Set() };

  // ---------------------------------------------------------------- 层（全屏，不挡点击）
  const noise = _.el('i', { class: 'dz-noise' });
  const vig = _.el('i', { class: 'dz-vig' });
  const flash = _.el('i', { class: 'dz-flash' });
  const lurk = _.el('img', { class: 'dz-lurk', alt: '', decoding: 'async' });
  const layer = _.el('div', { id: 'dz', 'aria-hidden': 'true' }, noise, vig, lurk, flash);
  doc.body.append(layer);

  // ---------------------------------------------------------------- 取数
  const D = () => WW.director || null;
  const st = () => (D() && D().st) || {};
  function myName() { return st().name || (ui.chat && ui.chat.self && ui.chat.self().name) || ''; }
  function usable(t) { try { return !!(t && D() && D().usableLine && D().usableLine(t)); } catch (e) { return false; } }
  function myLines(max = 10) {
    return (st().msgs || []).map((m) => (typeof m === 'string' ? m : m && m.text)).filter((t) => t && [...t].length <= max && usable(t));
  }
  function day() { const d = WW.clock && WW.clock.dayNumber ? WW.clock.dayNumber() : 1031; return d || 1031; }

  // ---------------------------------------------------------------- 能不能动
  const isC = () => st().ending === 'C' || !!st().endingC;   // 结局 C（ending_c.js）：送走了，页面不再坏
  function canFx() {
    if (isC()) return false;
    if (doc.hidden || S.hold || S.climax) return false;
    if (WW.climax && WW.climax.running) return false;
    if (_.modal && _.modal.top && _.modal.top()) return false;
    if (now() < S.quietUntil) return false;
    return true;
  }
  const quiet = (ms) => { S.quietUntil = Math.max(S.quietUntil, now() + ms); };
  const safe = () => !!WW.safeMode;

  // ---------------------------------------------------------------- 效果
  function flicker(kind) {
    if (safe()) return;
    de.classList.remove('dz-flick', 'dz-flick2');
    void flash.offsetWidth;
    de.classList.add(kind === 2 ? 'dz-flick2' : 'dz-flick');
    setTimeout(() => de.classList.remove('dz-flick', 'dz-flick2'), kind === 2 ? 320 : 180);
  }
  function shake(big) {
    if (safe()) return;
    const P = doc.getElementById('player');
    const t = big ? doc.getElementById('app') : P;
    if (!t) return;
    t.classList.remove('dz-shake'); void t.offsetWidth; t.classList.add('dz-shake');
    try { WW.audio && WW.audio.glitch && WW.audio.glitch('hiccup', 90, { gain: -16 }); } catch (e) { /* ignore */ }   // 同一帧，很轻的一下
    setTimeout(() => t.classList.remove('dz-shake'), 280);
  }
  // 画面里撕开一道：一条横带错位、发白
  function tear() {
    if (safe()) return;
    const P = doc.getElementById('player');
    if (!P || P.closest('#mini-dock') && Math.random() < 0.5) return;
    const b = _.el('i', { class: 'dz-band' });
    b.style.top = R(8, 84).toFixed(1) + '%';
    b.style.height = R(2.5, 9).toFixed(1) + '%';
    P.append(b);
    P.classList.add('dz-tear');
    try { WW.audio && WW.audio.glitch && WW.audio.glitch('hiccup', 90, { gain: -16 }); } catch (e) { /* ignore */ }
    setTimeout(() => { b.remove(); P.classList.remove('dz-tear'); }, Math.round(R(90, 150)));
  }

  // 一小段字闪成别的字，不到一秒恢复。换的是贴着语境的字，不是乱码。
  // 平台腔调的几句（plot3 §9）：一小段字闪成这些，不到一秒恢复
  const PHRASES = ['在吗', '我在', '看看身后', '别答应', '2人', '她喜欢你的房间'];   // 「屏幕黑的时候」「大家不要告诉他」读起来像结局 C 的线索、会误导，拿掉了（2026-12-09 试玩）
  function swapsFor() {
    const late = () => pick(PHRASES);
    const L = [
      // [选择器, 最低段, 新字(旧字) → 字符串或 null]
      ['.ov-badge .bt', 3, (t) => (/\d+/.test(t) ? t.replace(/(\d+)(?=\D*天)/, (m) => String(+m + 1)) : null)],
      ['#chat .msg.is-her .m-text', 3, () => '我在'],
      ['#chat .msg:not(.is-her):not(.is-self) .m-text', 3, () => pick(['在吗', '我在'])],
      // 常驻的观看时长本来就是从加入那天一直算到现在（sections.js sinceOf），闪成资料卡上那句，不闪成别的数
      ['#member-list .mrow.is-reg .md', 3, () => '从未离开'],
      ['.ov-count b', 3, (t) => (/^\d+$/.test(t) && t !== '2' ? '2' : null)],
      ['.vw-btn span', 3, (t) => (/\d+/.test(t) ? t.replace(/\d+/, '2') : null)],
      ['#member-list .mrow .mn span', 4, () => pick(['在吗', '我在'])],
      ['.vod-card .vod-title', 4, () => pick(['看看身后', '她喜欢你的房间'])],
      ['#stream-title', 4, () => pick(['看看身后', '别答应', '她喜欢你的房间'])],
      ['.sec-title, .pf-top p, .chat-pin span, .ib-meta .host, .fraud .fr-t, .sc-b', 4, late],
      ['#chat .msg:not(.is-her):not(.is-self) .m-text', 4, late],
      ['#chat .msg.is-her .m-text', 4, () => { const l = myLines(10); return l.length ? pick(l) : '我在'; }],
    ];
    if (S.ended) L.push(['.vod-card .vod-title, #stream-title, .sec-title, #chat .m-text', 0, late]);
    return L.filter((x) => (S.ended ? true : S.stage >= x[1]));
  }
  function visible(el) {
    if (!el || !el.isConnected || el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  }
  function corrupt() {
    const pool = [];
    for (const [sel, , fn] of swapsFor()) {
      for (const el of doc.querySelectorAll(sel)) if (!el.children.length && !S.swaps.has(el) && visible(el)) pool.push([el, fn]);
    }
    if (!pool.length) return false;
    const [el, fn] = pick(pool);
    const old = el.textContent;
    let nu = null;
    try { nu = fn(old); } catch (e) { nu = null; }
    if (!nu || nu === old) return false;
    S.swaps.add(el);
    el.textContent = nu;
    el.classList.add('dz-swap');
    setTimeout(() => {
      if (el.textContent === nu) el.textContent = old;
      el.classList.remove('dz-swap');
      S.swaps.delete(el);
    }, Math.round(S.stage >= 4 ? R(420, 1000) : R(380, 760)));
    return true;
  }

  // ---------------------------------------------------------------- 节奏
  // 宽限期只保留原有的暗角和噪点。用服务端剩余时间定位，刷新不会重开一轮。
  let deadline=0, level=-1, rise;
  decay.fourth=seconds=>{
    deadline=seconds===null ? Infinity : now()+seconds*1000;
    clearTimeout(rise);
    function step(){
      const left=(deadline-now())/1000;
      const thresholds=[180,120,60,30];
      const n=thresholds.filter(t=>left<=t).length;
      if(n!==level){
        level=n;
        de.dataset.stall=String(n);
        _.emit('story:pace',{name:'崩坏 '+n});
        if(n===4) showLurk();
        else if(S.lurking)poke();
        schedule();
      }
      if(seconds!==null && n<thresholds.length)rise=setTimeout(step,Math.ceil((left-thresholds[n])*1000)+10);
    }
    step();
  };
  function nextDelay() {
    if (isC()) return 0;
    if (S.ended) return R(18, 36) * 1000;
    if (S.stage === 4) return [36000,29000,21000,14000,9000][level];
    if (S.stage === 3) return R(32, 58) * 1000;
    return 0;
  }
  function fire() {
    const roll = Math.random();
    if (S.ended) { if (roll < 0.6) corrupt(); else if (roll < 0.8) tear(); else flicker(1); return; }
    if (S.stage === 4) {
      if(!level)return;
      if(level===1)corrupt();
      if(level===2)tear();
      if(level===3){corrupt();shake(false);}
      if(level===4){tear();flicker(2);}
      return;
    }
    if (roll < 0.5) { if (!corrupt()) flicker(1); }
    else if (roll < 0.7) flicker(1);
    else if (roll < 0.85) shake(false);
    else tear();
  }
  function schedule() {
    clearTimeout(S.timer);
    const d = nextDelay();
    if (!d) return;
    S.timer = setTimeout(() => { if (canFx()) fire(); schedule(); }, d);
  }

  // ---------------------------------------------------------------- 鼠标停着：很淡的眼睛
  // 真眼睛（取名被拒时那只），铺满屏，6% 左右，六秒慢慢浮出来；一动就没。
  function lurkOk() {
    if (!(S.stage >= 3 || S.ended) || !canFx()) return false;
    if (S.stage === 4 && level < 4) return false;
    if (S.stage === 3 && !S.ended && now() - S.lurkAt < 180000) return false;
    return true;
  }
  function showLurk() {
    if (!lurkOk()) return;
    if (!lurk.getAttribute('src')) lurk.src = _.asset('img/eye/eye_open@2x.jpg');
    S.lurking = true; S.lurkAt = now();
    lurk.classList.remove('off');
    lurk.style.setProperty('--lk', S.ended ? '.085' : S.stage >= 4 ? '.08' : '.055');
    lurk.classList.add('on');
  }
  function poke() {
    if (S.lurking) { S.lurking = false; lurk.classList.add('off'); lurk.classList.remove('on'); }
    clearTimeout(S.idleT);
    S.idleT = setTimeout(showLurk, 7000);
  }
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'touchmove']) root.addEventListener(ev, poke, { passive: true, capture: true });
  doc.addEventListener('visibilitychange', poke);

  // ---------------------------------------------------------------- 一直在的变化（不是闪一下的）
  function swapHerAvatar(on) {
    const plain = _.asset('img/ui/av-her.svg'), eye = _.asset('img/ui/av-her-eye.svg');
    _.herAvatar = on ? eye : null;
    for (const img of doc.querySelectorAll('img')) {
      const s = img.getAttribute('src') || '';
      if (on && /av-her\.svg$/.test(s)) img.setAttribute('src', eye);
      else if (!on && /av-her-eye\.svg$/.test(s)) img.setAttribute('src', plain);
    }
  }
  let placeholderSet = false;
  function apply() {
    if (isC()) { de.dataset.decay = 'c'; swapHerAvatar(false); return; }
    const lv = S.ended ? 'after' : S.stage >= 4 ? '4' : S.stage === 3 ? '3' : S.stage === 2 ? '2' : '1';
    de.dataset.decay = lv;
    const late = S.stage >= 4 || S.ended;
    swapHerAvatar(late);
    // 第四段：输入框的提示字变成你说过的第一句（你自己的话，灰灰地等着你）
    if (S.stage >= 4 && !S.ended && !placeholderSet && ui.chat && ui.chat.setInput) {
      const f = st().firstMsg;
      if (f && usable(f) && [...f].length <= 14) { ui.chat.setInput({ placeholder: f }); placeholderSet = true; }
    }
  }
  // 会员页「一共 N 位」：第四段起多算一位（名单上数不出来的那一位）
  decay.extraMember = () => (S.stage >= 4 || S.ended ? 1 : 0);

  decay.hold = function (on) { S.hold = !!on; if (on) { clearTimeout(S.idleT); if (S.lurking) poke(); } };
  decay.state = () => ({ stage: S.stage, climax: S.climax, ended: S.ended, hold: S.hold });
  decay.fire = (k) => ({ corrupt, flicker, shake, tear, lurk: showLurk }[k] || fire)();  // 调试用

  function setStage(n) {
    n = +n || 0;
    if (n === S.stage) return;
    S.stage = n;
    de.dataset.stage = String(n);
    apply(); schedule();
  }
  function setEnded() {
    if (S.ended) return;
    S.ended = true; S.climax = false;
    de.classList.add('story-ended');
    de.classList.remove('story-climax');
    apply(); schedule();
  }

  _.on('story:stage', (e) => setStage(e && e.stage));
  _.on('story:climax', (e) => {
    if (e && e.phase === 'after') return;
    clearTimeout(rise);delete de.dataset.stall;
    S.climax = true;
    de.classList.add('story-climax');
    showPlayer();
    clearTimeout(S.timer);
    if (S.lurking) poke();
  });
  // 第三幕敲桌也一定要看得见：玩家刚往下翻过回放列表，敲桌开始时把播放器滚回来
  _.on('action:start', (a) => { if (a && a.id === 'act3_tapping') showPlayer(); });
  // 播放器不在屏幕上就滚回去（手机上播放器本来就吸在顶上）
  function showPlayer() {
    const slot = doc.getElementById('player-slot');
    if (slot && doc.body.classList.contains('route-live') && !(_.modal && _.modal.top && _.modal.top())) {
      const r = slot.getBoundingClientRect();
      // 顶栏是浮在上面的：滚到顶栏下面，不让它压住画面上沿
      const bar = doc.getElementById('topbar');
      if (r.bottom < innerHeight * 0.4 || r.top > innerHeight * 0.6) root.scrollBy({ top: r.top - (bar ? bar.offsetHeight : 0) - 14, behavior: 'smooth' });
    }
  }
  _.on('story:ended', setEnded);
  _.on('endc:phase', () => { clearTimeout(S.timer); for (const el of S.swaps) el.classList.remove('dz-swap'); apply(); });
  // S1 那一下：追踪第一次卡住时，整页跟着闪一帧、画面抖一下
  _.on('ui:track', (e) => {
    if (!e || !e.on || S.climax) return;
    if (S.stage <= 2 && !S.s1Hiccup) { S.s1Hiccup = true; flicker(1); shake(false); }
    else if (S.stage >= 3) { flicker(1); }
  });
  // 导演的大事发生时别抢：盯镜头、切镜头、场景盖板、显示器、开播提醒
  for (const ev of ['story:stare', 'shot', 'ui:scene', 'ui:monitor', 'banner:show', 'nick:open', 'ui:gate', 'fx:hit', 'story:peak', 'ui:blackout']) _.on(ev, () => quiet(7000));
  // 回访（余波）：导演不一定再发 story:ended，开页时自己看一眼
  function sync() {
    const s = st();
    if (s.stage && !S.stage) setStage(s.stage);
    if (s.ended) setEnded();
  }
  _.on('ui:ready', () => setTimeout(sync, 0));
  setTimeout(sync, 1500);
  setTimeout(sync, 4000);
  de.dataset.stage = de.dataset.stage || '0';
  poke();
})(window);
