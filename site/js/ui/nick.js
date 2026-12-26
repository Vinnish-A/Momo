// 取名框「给自己取个名字吧」：框里的灰字是她伸过来的那支笔，替你起名、把别人的名字擦掉。被拒三级反应，前两级由灰字写出来。第三级是流血的眼睛（docs/nickname.md §二）：
// 硬切；对话框上半部分整块变成眼睛；血滴用代码画，流过眼睛的下边框，滴到输入框上；1.5 秒眨眼；
// 那句话每秒四个字打出来，打完清空输入框；取名成功硬切消失，以后弹幕里你的头像下沿多一块干掉的暗红印子。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;
  const nick = (ui.nick = ui.nick || {});

  const MAX = 12;
  const PRESETS = ['cat', 'umbrella', 'lamp', 'cocoa', 'star', 'chair'];
  // 血从眼睛图下边出去的位置（占图宽高的比例，见 img/eye/eye.json 的 drop_exit_bottom_edge_px = [579, 500] / 1200x500）。
  // eye_bleed_3 里那道血已经流到图片下沿，代码画的血从这里接着往下流。trail 是出口处的线宽（图宽的比例）。
  nick.eyeDrop = { x: 579 / 1200, y: 1, trail: 10.6 / 1200 };
  // 没有美术图时占位眼睛的下眼睑位置
  const PH_DROP = { x: 0.53, y: 0.7, trail: 0.006 };
  const FRAMES = { open: 'eye_open', closed: 'eye_closed', b1: 'eye_bleed_1', b2: 'eye_bleed_2', b3: 'eye_bleed_3',
    cb1: 'eye_closed_bleed_1', cb2: 'eye_closed_bleed_2', cb3: 'eye_closed_bleed_3' };
  const CLOSED_FOR = { open: 'closed', b1: 'cb1', b2: 'cb2', b3: 'cb3' };
  const len = (s) => [...s].length;
  let N = null; // 打开时的状态

  // ---------------------------------------------------------------- 打开
  let deferred = null;   // 游戏开着的时候叫的：等游戏完了再开（几次叫的都是同一个）
  nick.open = function ({ presets } = {}) {
    if (N) return N.promise;
    if (_.gameBusy && _.gameBusy()) return (deferred = deferred || _.afterGame().then(() => { deferred = null; return nick.open({ presets }); }));
    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    const st = (N = { promise, resolve, checking: false, value: '', avatar: 'default', level: 0, eye: null, pen: 0, offer: '', draft: '' });

    const dlg = el('div', { class: 'dlg-nick', 'aria-labelledby': 'nk-h' });
    const xBtn = el('button', { class: 'icon-btn nk-x', type: 'button', 'aria-label': t('close'), title: t('close'), html: icon('close') });
    xBtn.addEventListener('click', () => nick.close());
    const eyeBox = el('div', { class: 'nk-eye', 'aria-hidden': 'true' });
    const top = el('div', { class: 'nk-top' }, el('h2', { id: 'nk-h', text: t('nickTitle') }), el('p', { text: t('nickSub') }), t('nickBoard') ? el('p', { class: 'nk-board', text: t('nickBoard') }) : '', t('nickLog') ? el('p', { class: 'nk-board', text: t('nickLog') }) : '');   // 陪伴榜(board.js)；会话记录(sessionlog.js)
    // 头像
    // 旧 key 会被映射到同一张图上（soda→cocoa 之类），同一张图只留一个；常驻和「在吗」的头像不给玩家选
    const seenAv = new Set();
    const face = (k) => { const u = _.avatarUrl(k); return u === _.avatarUrl('default') ? _.avatarUrl('me') : u; };
    const keys = ['default'].concat((presets && presets.length ? presets : PRESETS).map((p) => (typeof p === 'string' ? p : p.key)))
      .filter((k) => { const u = face(k); if (seenAv.has(u) || /av-(zaima|her|yehang|zhishi|xiaoman)/.test(u)) return false; seenAv.add(u); return true; });
    const names = t('nickPresetNames') || {};
    const row = el('div', { class: 'row', role: 'radiogroup', 'aria-label': t('nickAvatar') });
    const avBtns = keys.map((k, i) => {
      const b = el('button', { class: 'nk-av', type: 'button', role: 'radio', 'aria-checked': i === 0 ? 'true' : 'false', tabindex: i === 0 ? '0' : '-1', 'aria-label': names[k] || k, title: names[k] || k, 'data-k': k },
        el('img', { src: face(k), alt: '' }));
      b.addEventListener('click', () => pick(i, true));
      b.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (d) { e.preventDefault(); pick((i + d + keys.length) % keys.length, true); }
      });
      row.append(b);
      return b;
    });
    function pick(i, focus) {
      st.avatar = keys[i];
      avBtns.forEach((b, j) => { b.setAttribute('aria-checked', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; });
      if (focus) avBtns[i].focus();
    }
    const avs = el('div', { class: 'nk-avs' }, el('div', { class: 'lbl', text: t('nickAvatar') }), row);
    const eyeLine = el('div', { class: 'nk-eyeline', 'aria-live': 'assertive' });
    // 表单
    const input = el('input', { type: 'text', name: 'nickname', autocomplete: 'nickname', id: 'nk-input', spellcheck: 'false', 'aria-labelledby': 'nk-h' });
    const ghostText = el('span', { class: 'cg-rest' });
    const take = el('button', { class: 'cg-take', type: 'button', tabindex: '-1', text: '收下', hidden: true });
    take.addEventListener('click', accept);
    const field = el('div', { class: 'nk-field' }, el('span', { class: 'nk-pre', html: icon('user') }), el('div', { class: 'nk-in' }, input, el('div', { class: 'ci-ghost-mirror', role: 'status' }, ghostText, take)));
    const later = el('button', { class: 'btn btn-ghost', type: 'button', text: t('nickLater') });
    later.addEventListener('click', () => nick.close());
    const ok = el('button', { class: 'btn btn-primary', type: 'submit', text: t('nickOk'), disabled: true });
    const form = el('form', { class: 'nk-form', autocomplete: 'on', novalidate: true }, el('label', { class: 'nk-lbl', for: 'nk-input', text: t('nickLabel') }), field, el('div', { class: 'nk-actions' }, later, ok));
    const drip = el('canvas', { class: 'nk-drip', 'aria-hidden': 'true' });
    dlg.append(xBtn, eyeBox, top, avs, eyeLine, form, drip);
    Object.assign(st, { dlg, eyeBox, eyeLine, input, field, ghostText, take, ok, form, drip });

    let composing = false;
    const sync = () => {
      if (!composing && len(input.value) > MAX) input.value = [...input.value].slice(0, MAX).join('');
      st.value = input.value;
      ok.disabled = st.checking || !input.value.trim();
    };
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; sync(); typed(); emit('nick:input', { value: input.value }); });
    input.addEventListener('input', () => {
      sync();
      if (composing) { hush(); return; }
      typed(); emit('nick:input', { value: input.value });
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && st.offer && !input.value) { e.preventDefault(); accept(); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });

    st.modal = _.modal.open('nick', dlg, { focus: input, onClose: (why) => finish(null, why) });
    preloadEyes(); prepFxEye();
    offer(900);
    return promise;
  };

  // ---------------------------------------------------------------- 灰字：她的笔
  // 每次动笔换一个号，旧的那一笔到点发现号变了就停下
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rules = () => WW.director.nameRules;
  function show(text, offered) {
    const st = N; st.ghostText.textContent = text; st.offer = offered || ''; st.take.hidden = !offered;
  }
  function hush() { N.pen++; show(''); }
  async function write(text, { offered, pace = 130 } = {}) {
    const st = N, id = ++st.pen;
    for (let i = 1; i <= len(text); i++) {
      if (N !== st || st.pen !== id) return false;
      show([...text].slice(0, i).join(''), i === len(text) ? offered : '');
      await wait(pace * (0.6 + Math.random() * 0.9));
    }
    return N === st && st.pen === id;
  }
  async function erase() {
    const st = N, id = st.pen;
    for (const c = [...st.ghostText.textContent]; c.length;) { c.pop(); show(c.join('')); await wait(45); if (N !== st || st.pen !== id) return false; }
    return true;
  }
  // 停一会儿，这中间没人动笔才算数
  async function rest(ms) { const st = N, id = st.pen; await wait(ms); return N === st && st.pen === id; }
  // 她替你起名：写一个，你不要就擦掉换一个
  async function offer(delay) {
    if (!await rest(delay)) return;
    const st = N;
    if (!st.names || !st.names.length) st.names = [...rules().rules.offers].sort(() => Math.random() - 0.5);
    const name = st.names.pop(); st.hers = true;
    if (await write(name, { offered: name }) && await rest(5200) && await erase()) offer(700);
  }
  function accept() {
    const st = N, name = st.offer; if (!name) return;
    st.given = st.hers ? name : null;
    st.input.value = name; st.input.dispatchEvent(new Event('input')); st.input.focus();
  }
  // 你自己在打字，她就收笔。停下来时打的是别人的名字，不等提交她就擦掉；你自己删光的名字，她替你写回来
  async function typed() {
    const st = N, v = st.input.value.trim();
    if (st.eye) return;
    hush();
    if (st.input.value === st.given) return;
    st.given = null;
    if (v) {
      if (len(v) >= len(st.draft)) st.draft = v;
      if (!await rest(850) || st.checking) return;
      const res = WW.nickname.check(rules(), v);
      if (!res.ok && res.group === 'taken') refuse(v, res);
      return;
    }
    const gone = st.draft; st.draft = '';
    if (len(gone) < 2 || sentenceLike(gone) || !WW.nickname.check(rules(), gone).ok) { offer(2600); return; }
    if (await rest(1500)) { st.hers = false; write(gone, { offered: gone, pace: 260 }); }
  }
  function refuse(value, res) {
    const out = WW.nickname.respond(rules(), res, WW.nickname.strikes(localStorage));
    WW.nickname.remember(localStorage, value, res);
    nick.result({ ok: false, text: out.text, level: out.level, category: res.category });
  }
  // 一个字一个字替你删掉，写一句话，再接着替你起名
  async function wipe(text) {
    const st = N; st.draft = ''; hush();
    st.input.readOnly = true; st.ok.disabled = true;
    await wait(260);
    for (const c = [...st.input.value]; c.length && N === st;) { c.pop(); st.input.value = st.value = c.join(''); await wait(120); }
    if (N !== st) return;
    st.input.readOnly = false; st.input.focus();
    if (await rest(350) && await write(text, { pace: 95 }) && await rest(2600) && await erase()) offer(900);
  }
  function setChecking(on) {
    const st = N; if (!st) return;
    st.checking = on;
    st.ok.textContent = on ? t('nickChecking') : t('nickOk');
    st.ok.disabled = on || !st.input.value.trim();
    st.input.readOnly = on;
    clearTimeout(st.safety);
    // 没人回话（导演还没接上）就别一直卡在「检查中…」
    if (on) st.safety = setTimeout(() => setChecking(false), 8000);
  }
  // 像一句话而不是一个名字：「早 来蹭个自习」「晚上好呀大家」「我在写数学卷子」。
  // 走正常的拒绝路子（「起一个你自己的名字吧」→「告诉我你叫什么。」→ 眼睛），这句话记下来，取好名字后放回弹幕输入框。
  const SENT_PUNCT = /[，。！？；：、…,!?;~～]/;
  const GREET = /^(早上好|晚上好|中午好|下午好|早安|晚安|你好|您好|大家好|主播好|哈喽|嗨|hello|hi)/i;
  const CHATTY = /(来了|来蹭|蹭个|在写|写完|打卡|报到|报道|一起|自习|写作业|学习中|在吗|有人吗|是谁|怎么|什么)/;
  function sentenceLike(v) {
    const s = String(v || '').normalize('NFKC').trim();
    const n = [...s].length;
    if (n < 3) return false;
    if (/\S\s+\S/.test(s)) return true;
    if (SENT_PUNCT.test(s)) return true;
    if (GREET.test(s) && n >= 4) return true;
    if (n >= 5 && CHATTY.test(s)) return true;
    if (n >= 8 && /[了吗呢吧啊呀哦嘛啦]$/.test(s)) return true;
    return false;
  }
  nick.sentenceLike = sentenceLike;
  function submit() {
    const st = N; if (!st || st.checking) return;
    const value = st.input.value.trim();
    if (!value) return;
    // 只认这一次收下的原文。去空格、改字、把自己删掉的名字捡回来都照常检查。
    if (st.given && st.input.value === st.given) {
      st.submitted = st.given;
      hush();
      nick.result({ok:true, name:st.given});
      return;
    }
    st.given = null;
    if (sentenceLike(value)) {
      st.sentence = value;
      st.submitted = value;
      emit('nick:sentence', { value });
      refuse(value, { ok: false, category: 'junk', group: 'fake', why: 'sentence' });
      return;
    }
    st.submitted = value; hush();
    setChecking(true);
    emit('nick:submit', { value, avatar: st.avatar });
  }

  // ---------------------------------------------------------------- 导演回话
  // result({ok, text, level, category})
  nick.result = function (r = {}) {
    const st = N; if (!st) return;
    setChecking(false);
    if (r.ok) {
      const name = r.name || st.submitted || st.input.value.trim();
      const hadEye = !!st.eye || _.get('eyeSeen', false);
      if (ui.chat) ui.chat.setSelf({ name, avatar: st.avatar });
      if (hadEye && ui.chat) ui.chat.setMark(true);
      // 硬切：眼睛直接没了，对话框直接关
      stopEye();
      st.result = { name, avatar: st.avatar, reading: r.reading, byPen: !!st.given && name === st.given && st.submitted === st.given };
      _.modal.close(st.modal, 'ok');
      // 刚才当名字打进来的那句话，放回弹幕输入框（不替你发）
      if (st.sentence && ui.chat && !ui.chat.inputValue()) setTimeout(() => { if (!ui.chat.inputValue()) ui.chat.setInput({ value: st.sentence }); }, 60);
      return;
    }
    // silent：不提示也不升级（比如格式问题已经在本地拦过了），只把焦点还给输入框
    if (r.silent || (r.text == null && r.level == null)) { if (!st.eye) st.input.focus(); return; }
    const level = r.level == null ? 1 : r.level;
    st.level = Math.max(st.level, level);
    if (level >= 3) { eye(r.text || '', r.category); return; }
    if (st.eye) { typeLine(r.text || ''); return; }
    wipe(r.text);
  };
  nick.isOpen = () => !!N;
  nick.close = function () { if (N) _.modal.close(N.modal, 'cancel'); };
  function finish(_v, why) {
    const st = N; if (!st) return;
    clearTimeout(st.safety);
    stopEye();
    N = null;
    st.resolve(st.result || null);
    emit('nick:close', { ok: !!st.result, name: st.result ? st.result.name : null, reason: why });
  }

  // ---------------------------------------------------------------- 眼睛
  const eyeImgs = {};
  let eyeArt = null; // null 还不知道，true 有图，false 用占位
  function preloadEyes() {
    if (eyeArt !== null) return;
    const need = ['open', 'closed', 'b1', 'b2', 'b3'];
    let left = need.length, okAll = true;
    for (const k in FRAMES) {
      const im = new Image();
      if (need.includes(k)) {
        im.onload = () => { if (--left === 0) eyeArt = okAll; };
        im.onerror = () => { okAll = false; if (--left === 0) eyeArt = false; };
      }
      im.src = _.asset('img/eye/' + FRAMES[k] + '.jpg');
      eyeImgs[k] = im;
    }
  }
  nick.preloadEyes = preloadEyes;
  // 整屏那只眼睛要先算好眼白补丁和虹膜（js/fx.js），空闲时做，别挤在被拒的那一下
  const eyeSrc = () => { const src = {}; for (const k of ['open', 'b1', 'b2', 'b3', 'cb3']) src[k] = _.asset('img/eye/' + FRAMES[k] + '.jpg'); return src; };
  function prepFxEye() {
    if (!(WW.fx && WW.fx.eyePrep)) return;
    const go = () => { try { WW.fx.eyePrep(eyeSrc()); } catch (e) { /* ignore */ } };
    if (root.requestIdleCallback) root.requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1200);
  }

  function eye(text, category) {
    const st = N; if (!st) return;
    // 第一次：整屏的一下（js/fx.js 的 WW.fx.eye）——音乐跳一下 → 全黑 + 刺耳声 → 眼睛占满屏幕流血 → 约 2.6 秒硬切回来。
    // 黑的那一帧里对话框换成眼睛（底下照常流血、打字），切回来时被拒的名字已经清掉，焦点在输入框
    if (!st.eye && !st.eyeHit && WW.fx && WW.fx.eye && eyeArt !== false) {
      st.eyeHit = true;
      const src = eyeSrc();
      WW.fx.eye({ src, drop: nick.eyeDrop,
        onLand: () => { if (N === st) eye(text, category); },
        onBack: () => { if (N !== st) return; st.input.value = ''; st.value = ''; st.ok.disabled = true; emit('nick:input', { value: '' }); st.input.focus(); } });
      return;
    }
    _.set('eyeSeen', true);
    if (!st.eye) {
      // 硬切，不淡入
      const E = (st.eye = { frame: 'open', timers: [], drips: [], raf: 0, typing: 0 });
      st.dlg.classList.add('is-eye');
      hush();
      st.eyeBox.innerHTML = '';
      const art = eyeArt === true || (eyeArt === null && eyeImgs.open && eyeImgs.open.complete && eyeImgs.open.naturalWidth > 0);
      if (art) { E.img = el('img', { alt: '', draggable: 'false' }); st.eyeBox.append(E.img); }
      else { E.cv = el('canvas'); st.eyeBox.append(E.cv); }
      E.w = st.eyeBox.clientWidth; E.h = st.eyeBox.clientHeight;
      setFrame('open');
      const at = (ms, fn) => E.timers.push(setTimeout(fn, ms));
      at(320, () => setFrame('b1'));
      at(760, () => setFrame('b2'));
      at(1180, () => { setFrame('b3'); addDrip(0); });
      at(1500, () => blink(() => scheduleBlinks()));
      at(520, () => typeLine(text));
      sizeDrip();
      E.raf = requestAnimationFrame(drawDrips);
      emit('nick:eye', { category, text });
    } else {
      // 又被拒：重新打一句，再流一道（同一帧音乐跳一下）
      try { WW.audio && WW.audio.music && WW.audio.music.distort && WW.audio.music.distort('skip', { back: 0.3 }); } catch (e) { /* ignore */ }
      typeLine(text);
      addDrip(st.eye.drips.length);
      emit('nick:eye', { category, text, again: true });
    }
  }
  function stopEye() {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    E.timers.forEach(clearTimeout); clearInterval(E.typing); cancelAnimationFrame(E.raf);
    st.eye = null;
    st.dlg.classList.remove('is-eye');
    st.eyeBox.innerHTML = '';
    const c = st.drip.getContext('2d'); c.clearRect(0, 0, st.drip.width, st.drip.height);
  }
  function setFrame(k) {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    if (!/^c/.test(k)) E.frame = k;
    if (E.img) E.img.src = (eyeImgs[k] && eyeImgs[k].complete && eyeImgs[k].naturalWidth ? eyeImgs[k] : eyeImgs[k === 'open' || /^b/.test(k) ? k : 'closed']).src;
    else drawPlaceholder(E.cv, /^c/.test(k) ? 'closed' : k);
  }
  // 眨眼：流着血的时候用对应的闭眼流血帧（睫毛下面的血还在）
  function blink(after) {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    setFrame(CLOSED_FOR[E.frame] || 'closed');
    E.timers.push(setTimeout(() => { setFrame(E.frame); if (after) after(); }, 130));
  }
  function scheduleBlinks() {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    E.timers.push(setTimeout(() => {
      blink(() => {
        if (Math.random() < 0.2) E.timers.push(setTimeout(() => blink(scheduleBlinks), 170));
        else scheduleBlinks();
      });
    }, 3400 + Math.random() * 3200));
  }
  // 那句话一个字一个字打出来，每秒四个字左右；打完清空输入框
  function typeLine(text) {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    clearInterval(E.typing);
    const chars = [...String(text || '')];
    let i = 0;
    const out = el('span');
    st.eyeLine.innerHTML = '';
    st.eyeLine.append(out, el('span', { class: 'cur' }));
    st.eyeLine.setAttribute('aria-label', text);
    E.typing = setInterval(() => {
      if (i < chars.length) { out.textContent += chars[i++]; return; }
      clearInterval(E.typing);
      // 整屏那一下回来时已经清过了；玩家已经在打新名字就别再清
      if (st.input.value && st.submitted && st.input.value.trim() !== st.submitted) { st.input.focus(); return; }
      st.input.value = ''; st.value = '';
      st.ok.disabled = true;
      emit('nick:input', { value: '' });
      st.input.focus();
    }, 250);
  }

  // 占位的眼睛（暗的，美术图到了就不用了）
  function drawPlaceholder(cv, k) {
    const st = N; if (!st) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = st.eyeBox.clientWidth, h = st.eyeBox.clientHeight;
    if (!w || !h) return;  // 框还没撑开（取名框收起时）：不画，免得 getImageData 0 宽报错
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createRadialGradient(w * 0.52, h * 0.55, 10, w * 0.52, h * 0.55, w * 0.7);
    g.addColorStop(0, '#2a1d18'); g.addColorStop(1, '#070504');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const cx = w * 0.53, cy = h * 0.5, ew = w * 0.36, eh = h * 0.24;
    const lidY = cy + eh * 0.82;
    if (k === 'closed') {
      c.strokeStyle = 'rgba(20,12,10,.9)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx - ew, cy + 4); c.quadraticCurveTo(cx, cy + eh * 0.75, cx + ew, cy + 2); c.stroke();
      c.fillStyle = 'rgba(70,52,44,.55)';
      c.beginPath(); c.moveTo(cx - ew, cy + 4); c.quadraticCurveTo(cx, cy - eh * 0.9, cx + ew, cy + 2); c.quadraticCurveTo(cx, cy + eh * 0.75, cx - ew, cy + 4); c.fill();
    } else {
      c.save();
      c.beginPath(); c.moveTo(cx - ew, cy + 4); c.quadraticCurveTo(cx, cy - eh * 1.25, cx + ew, cy + 2); c.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew, cy + 4); c.closePath();
      c.fillStyle = '#6e625a'; c.fill(); c.clip();
      const ir = eh * 0.95;
      const ig = c.createRadialGradient(cx, cy, 2, cx, cy, ir);
      ig.addColorStop(0, '#120806'); ig.addColorStop(0.32, '#120806'); ig.addColorStop(0.36, '#4a2a18'); ig.addColorStop(0.9, '#2b170d'); ig.addColorStop(1, '#140a06');
      c.fillStyle = ig; c.beginPath(); c.arc(cx, cy, ir, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(cx + ir * 0.28, cy - ir * 0.3, ir * 0.09, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = 'rgba(12,8,6,.85)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(cx - ew, cy + 4); c.quadraticCurveTo(cx, cy - eh * 1.25, cx + ew, cy + 2); c.stroke();
      if (k === 'b1' || k === 'b2' || k === 'b3') {
        const span = k === 'b1' ? 0.18 : k === 'b2' ? 0.32 : 0.4;
        c.strokeStyle = 'rgba(105,14,14,.9)'; c.lineWidth = k === 'b1' ? 1.2 : 1.8;
        c.beginPath(); c.moveTo(cx - ew * span, lidY - 3); c.quadraticCurveTo(cx, lidY + 1, cx + ew * span, lidY - 3); c.stroke();
        if (k === 'b3') { c.fillStyle = '#5e0b0b'; c.beginPath(); c.ellipse(w * PH_DROP.x, h * PH_DROP.y + 2, 2.4, 3.2, 0, 0, Math.PI * 2); c.fill(); }
      }
    }
    // 颗粒
    const img = c.getImageData(0, 0, cv.width, cv.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    c.putImageData(img, 0, 0);
  }

  // ---------------------------------------------------------------- 血滴（画在对话框上方的一层 canvas 上）
  function sizeDrip() {
    const st = N; if (!st) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = st.dlg.offsetWidth, h = st.dlg.offsetHeight;
    st.drip.width = Math.round(w * dpr); st.drip.height = Math.round(h * dpr);
    st.drip.style.width = w + 'px'; st.drip.style.height = h + 'px';
    st.dripDpr = dpr;
  }
  function addDrip(n) {
    const st = N; if (!st || !st.eye) return;
    sizeDrip();
    const dr = st.dlg.getBoundingClientRect(), er = st.eyeBox.getBoundingClientRect(), fr = st.field.getBoundingClientRect();
    const D = st.eye.img ? nick.eyeDrop : PH_DROP;
    // 第一道接着图里那道血；再被拒时在旁边新流一道（从眼睑下面鼓出来）
    const fromEdge = !n && D.y >= 0.99;
    const x0 = er.left - dr.left + er.width * D.x + (n ? (n % 2 ? 1 : -1) * (9 + 5 * n) : 0);
    const y0 = er.top - dr.top + er.height * (n && st.eye.img ? 0.83 : D.y) - (fromEdge ? 2 : 0);
    const y1 = fr.top - dr.top + 1; // 落在输入框上边框
    const w0 = Math.max(2.2, er.width * D.trail);
    st.eye.drips.push({ x0, y0, y1, y: y0, w0, t0: performance.now(), pts: [[x0, y0]], phase: fromEdge ? 1 : 0, r: fromEdge ? w0 / 2 : 1.2, pool: 0, wob: Math.random() * 6, speed: fromEdge ? 60 : 0, pause: 0 });
  }
  function drawDrips(now) {
    const st = N; if (!st || !st.eye) return;
    const E = st.eye;
    const c = st.drip.getContext('2d');
    const dpr = st.dripDpr || 1;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, st.drip.width / dpr, st.drip.height / dpr);
    for (const d of E.drips) {
      const age = now - d.t0;
      const dt = Math.min(0.05, (now - (d.last || now)) / 1000); d.last = now;
      if (d.phase === 0) { // 在眼睑下面鼓起来
        d.r = 1.2 + Math.min(1, age / 380) * 2.1;
        if (age > 420) d.phase = 1;
      } else if (d.phase === 1) { // 往下流：一顿一顿的
        if (d.pause > 0) d.pause -= dt;
        else {
          d.speed = Math.min(230, d.speed + 420 * dt);
          d.y += d.speed * dt * (0.55 + 0.45 * Math.sin(age / 90 + d.wob));
          if (Math.random() < 0.012) { d.pause = 0.08 + Math.random() * 0.16; d.speed *= 0.3; }
        }
        if (d.y >= d.y1) { d.y = d.y1; d.phase = 2; d.tl = now; emit('nick:drip'); }
        const x = d.x0 + Math.sin((d.y - d.y0) / 23 + d.wob) * 1.3 + (d.y - d.y0) * 0.012;
        const lp = d.pts[d.pts.length - 1];
        if (d.y - lp[1] > 1.5) d.pts.push([x, d.y]);
      } else { // 落在输入框上，摊开一点
        d.pool = Math.min(1, (now - d.tl) / 600);
      }
      // 拖出来的那条线：外圈暗红，芯更暗，一道很细的反光（颜色按 eye.json 的 blood_colour_hint）
      const W = d.w0 || 2.6;
      if (d.pts.length > 1) {
        c.lineCap = 'round'; c.lineJoin = 'round';
        const n = d.pts.length;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 1; i < n; i++) {
            const k = i / n;
            const wv = W * (1 - 0.35 * k) * (pass ? 0.5 : 1);
            c.strokeStyle = pass ? '#2a0405' : '#5a0b0c';
            c.lineWidth = Math.max(0.8, wv);
            c.beginPath(); c.moveTo(d.pts[i - 1][0], d.pts[i - 1][1]); c.lineTo(d.pts[i][0], d.pts[i][1]); c.stroke();
          }
        }
        c.strokeStyle = 'rgba(200,205,215,.42)'; c.lineWidth = 0.6;
        c.beginPath(); c.moveTo(d.pts[0][0] - W * 0.22, d.pts[0][1]); for (const p of d.pts) c.lineTo(p[0] - W * 0.22, p[1]); c.stroke();
      }
      const hp = d.pts[d.pts.length - 1];
      const hx = hp[0], hy = d.phase === 0 ? d.y0 : d.y;
      const rx = d.phase === 2 ? W * 0.75 + d.pool * 5 : d.phase === 0 ? d.r * 0.85 : W * 0.62;
      const ry = d.phase === 2 ? W * 0.62 - d.pool * 0.5 : d.phase === 0 ? d.r : W * 0.9;
      const g = c.createRadialGradient(hx - 0.8, hy - 1, 0.3, hx, hy, Math.max(rx, ry) + 0.5);
      g.addColorStop(0, '#6a1112'); g.addColorStop(0.55, '#3d0607'); g.addColorStop(1, '#2a0405');
      c.fillStyle = g;
      c.beginPath(); c.ellipse(hx, hy + (d.phase === 1 ? 1 : 0), rx, ry, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(200,205,215,.45)';
      c.beginPath(); c.arc(hx - rx * 0.35, hy - ry * 0.3, 0.7, 0, Math.PI * 2); c.fill();
    }
    E.raf = requestAnimationFrame(drawDrips);
  }
})(window);
