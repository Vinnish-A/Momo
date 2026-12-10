// 同桌的屏幕共享（WW.ui.share）：平台「同桌模式」里的共享屏幕。对方把屏幕共享给你，一个画中画窗口盖在直播画面上，
// 直播间里的人也看得到（平台条上写着）。高潮里她把自己的电脑给你看：一个文件夹一个同桌，最后一个是你的名字。
//
// share.toast(o?) → Promise<'view'|'auto'>：平台提示「同桌 雾雾 向你共享了她的屏幕」[忽略][查看]；手一伸向「忽略」它就被划掉改成「查看」，
//   8 秒没点也会自己打开。o 里带了 folders 就顺手 share.open(o)。发 ui:shareToast {action:'show'|'turn'|'view'|'auto'}
// share.open({folders:[{name, items:[{src, title, kind:'img'}]}], onOpen(folder, item)})：打开共享窗口（她的桌面）。
//   点开文件夹 / 文件都会调 onOpen(folder, item|null)，并发 ui:share {folder, item, src}（导演让人群起反应）。
//   键盘：方向键选、Enter 打开、Esc / Backspace 返回；手机上点。
// share.livePhoto({base, figure, quad, at, title}) → Promise：在看图窗口里整张显示 base，把你此刻这一页（live.mirror 的画面，
//   有你的名字、弹幕、你正在打的字、你真实的鼠标）实时贴到照片里那块屏幕上（quad：TL TR BR BL 四个角，0–1，按图算）。
//   角上有一行跟着真实时间走的时间戳。at：时间戳在哪个角（'br' 默认 | 'bl' | 'tr' | 'tl'），或者 {x, y, zoom}：放大看照片的哪里
//   （手机上屏幕太小，默认铺满并稍微放大到那块屏幕附近）。
// share.refresh() → Promise：底图 base 硬切成 figure（不淡入，同一帧），贴上去的实时画面不动。换上的那一帧发 ui:shareRefresh。
// share.close()；share.isOpen()
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, esc, t, icon, emit } = _;
  const share = (ui.share = {});
  const isPhone = () => root.matchMedia('(max-width: 760px)').matches;
  const p2 = (n) => String(n).padStart(2, '0');
  const hhmm = (d = new Date()) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const stamp = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const playerEl = () => doc.getElementById('player');
  function ping() { try { if (WW.audio && WW.audio.sfx) WW.audio.sfx('ping', { gain: -4 }); } catch (e) { /* 没声音也照样 */ } }
  // 播放器在小窗里就放回去，滚到看得见（共享窗口盖在直播画面那块地方）
  function bringPlayer() {
    if (ui.mini && ui.mini.dockBack) ui.mini.dockBack();
    const p = playerEl();
    if (!p || p.closest('#mini-dock') || doc.body.classList.contains('webfull')) return;
    const r = p.getBoundingClientRect(), vh = root.innerHeight;
    const top = isPhone() ? 0 : 66;
    if (r.top < 0 || r.bottom > vh || r.top > top + 40) root.scrollTo({ top: Math.max(0, root.scrollY + r.top - top), behavior: 'instant' });
  }

  const FOLDER_SVG = '<svg viewBox="0 0 64 52" aria-hidden="true"><path d="M3 9a4 4 0 0 1 4-4h15l5 5h30a4 4 0 0 1 4 4v3H3z" fill="#d9a64a"/><path d="M3 15h58v30a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" fill="#f1c56a"/><path d="M3 15h58v4H3z" fill="#fff" opacity=".18"/></svg>';
  const IMG_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7.2" cy="8" r="1.5" fill="currentColor"/><path d="M3.5 15l4.5-4.5 3 3 2-2 3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  // ================================================================ 提示：同桌 雾雾 向你共享了她的屏幕
  let toastCur = null;
  share.toast = function (o = {}) {
    if (toastCur) toastCur.done('replaced');
    bringPlayer();
    const box = el('div', { class: 'sh-toast', role: 'alertdialog', 'aria-labelledby': 'sh-toast-t', 'aria-describedby': 'sh-toast-k' });
    const head = el('div', { class: 'sh-toast-k', id: 'sh-toast-k', html: icon('eye') + `<span>${esc(t('shareKicker'))}</span>` });
    const row = el('div', { class: 'sh-toast-row' },
      el('img', { class: 'sh-toast-av', src: _.avatarUrl('her'), alt: '' }),
      el('p', { class: 'sh-toast-t', id: 'sh-toast-t', text: o.text || t('shareToast', { host: t('host') }) }));
    // 「忽略」「查看」：和同桌弹窗的两个「我知道了」同一个意思，没得选。手一伸向「忽略」（指针进去、按下、键盘移过去），
    // 同一帧一道铅笔线把它划掉，擦纸声；紧接着它就写成了「查看」。点哪个都是查看
    const b1 = el('button', { class: 'btn sh-no', type: 'button', text: t('shareIgnore') });
    const b2 = el('button', { class: 'btn btn-primary', type: 'button', text: t('shareView') });
    const bar = el('i', { class: 'sh-toast-bar' });
    const wait = o.ms != null ? o.ms : 8000;
    bar.style.animationDuration = wait + 'ms';
    box.append(head, row, el('div', { class: 'sh-toast-a' }, b1, b2), bar);
    doc.body.append(box);
    let raf = 0;
    const place = () => {
      const p = playerEl();
      const r = p ? p.getBoundingClientRect() : { left: 0, top: 60, width: root.innerWidth };
      const w = Math.min(isPhone() ? root.innerWidth - 20 : 380, Math.max(260, r.width - 24));
      box.style.width = w + 'px';
      box.style.left = Math.round(clamp(r.left + r.width / 2 - w / 2, 10, root.innerWidth - w - 10)) + 'px';
      box.style.top = Math.round(Math.max(8, r.top + (isPhone() ? 10 : 18))) + 'px';
      raf = requestAnimationFrame(place);
    };
    place();
    requestAnimationFrame(() => box.classList.add('is-in'));
    ping();
    try { b2.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    let resolve;
    const pr = new Promise((r) => { resolve = r; });
    const timer = setTimeout(() => cur.done('auto'), wait);
    const cur = toastCur = {
      done(action) {
        if (cur.off) return; cur.off = true;
        clearTimeout(timer); cancelAnimationFrame(raf);
        if (toastCur === cur) toastCur = null;
        box.classList.remove('is-in');
        setTimeout(() => box.remove(), 220);
        if (action === 'replaced') { resolve(action); return; }
        emit('ui:shareToast', { action });
        if (o.folders) share.open(o);
        resolve(action);
      },
    };
    let turned = false, rewritten = false;
    const turn = () => {
      if (turned || cur.off) return; turned = true;
      b1.classList.add('is-strike');
      try { if (WW.audio && WW.audio.sfx) WW.audio.sfx('erase', { gain: -2 }); } catch (e) { /* 没声音也照样 */ }
      setTimeout(() => { rewritten = true; b1.classList.remove('is-strike', 'sh-no'); b1.classList.add('btn-primary'); b1.textContent = t('shareView'); }, 260);
      emit('ui:shareToast', { action: 'turn' });
    };
    for (const ev of ['pointerenter', 'pointerdown', 'focus']) b1.addEventListener(ev, turn);
    // 手机上一点就是按下 + 点击，前后不到 0.1 秒：等它写成「查看」、让人看清了再打开
    b1.addEventListener('click', () => { turn(); if (rewritten) cur.done('view'); else setTimeout(() => cur.done('view'), 700); });
    b2.addEventListener('click', () => cur.done('view'));
    emit('ui:shareToast', { action: 'show' });
    return pr;
  };

  // ================================================================ 共享窗口
  const S = { box: null, screen: null, icons: null, win: null, folders: [], onOpen: null, view: 'desk', folder: null, raf: 0, clockT: 0, photo: null, key: null };
  share.isOpen = () => !!S.box;

  function placeBox() {
    const p = playerEl(), b = S.box;
    if (!b) return;
    if (p) {
      const r = p.getBoundingClientRect();
      if (isPhone()) {
        const vw = root.innerWidth, h = Math.round(Math.max(r.height, Math.min(vw * 0.82, root.innerHeight * 0.56)));
        Object.assign(b.style, { left: '0px', top: Math.round(Math.max(0, r.top)) + 'px', width: vw + 'px', height: h + 'px' });
      } else Object.assign(b.style, { left: Math.round(r.left) + 'px', top: Math.round(r.top) + 'px', width: Math.round(r.width) + 'px', height: Math.round(r.height) + 'px' });
    }
    fitIcons();
    S.raf = requestAnimationFrame(placeBox);
  }
  // 桌面壁纸：她空着的椅子，窗玻璃上有个倒影（x 3–11%，y 22–50%）。壁纸靠左铺满（倒影不会被裁掉），
  // 文件夹图标排成一行；那一行要是压到倒影，就从倒影右边开始排
  const WALL = { src: 'img/lib/share_wallpaper.jpg', w: 1920, h: 1080, keep: [0.03, 0.22, 0.11, 0.50] };
  function fitIcons() {
    const sc = S.screen, ic = S.icons;
    if (!sc || !ic) return;
    const sw = sc.clientWidth, sh = sc.clientHeight, key = sw + 'x' + sh;
    if (S.fitKey === key || sw < 10) return;
    S.fitKey = key;
    const k = Math.max(sw / WALL.w, sh / WALL.h), iw = WALL.w * k, ih = WALL.h * k, oy = (sh - ih) / 2;
    const rx0 = WALL.keep[0] * iw - 10, rx1 = WALL.keep[2] * iw + 10, ry0 = oy + WALL.keep[1] * ih - 8, ry1 = oy + WALL.keep[3] * ih + 8;
    ic.style.left = '';
    const L = ic.offsetLeft, T = ic.offsetTop, H = ic.offsetHeight;
    const hits = T < ry1 && T + H > ry0 && L < rx1;
    if (hits) ic.style.left = Math.round(rx1 + 6) + 'px';
  }

  share.open = function (o = {}) {
    if (S.box) share.close(true);
    bringPlayer();
    S.folders = Array.isArray(o.folders) ? o.folders : [];
    S.onOpen = typeof o.onOpen === 'function' ? o.onOpen : null;
    const box = el('div', { class: 'share', role: 'dialog', 'aria-label': t('shareTitle', { host: t('host') }) });
    const bar = el('div', { class: 'sh-bar' },
      el('span', { class: 'sh-live', html: '<i></i>' + esc(t('shareTitle', { host: t('host') })) }),
      el('span', { class: 'sh-vis', html: icon('eye') + `<span>${esc(t('shareVisible'))}</span>` }));
    const screen = el('div', { class: 'sh-screen' });
    const wall = el('div', { class: 'sh-wall', 'aria-hidden': 'true' });
    wall.style.backgroundImage = `url("${_.asset(WALL.src)}")`;
    const icons = el('div', { class: 'sh-icons', role: 'list' });
    const task = el('div', { class: 'sh-task', 'aria-hidden': 'true' }, el('span', { class: 'sh-start' }), el('span', { class: 'sh-clock' }));
    screen.append(wall, icons, task);
    box.append(bar, screen);
    doc.body.append(box);
    doc.documentElement.classList.add('share-open');
    Object.assign(S, { box, screen, icons, win: null, view: 'desk', folder: null, fitKey: null });
    S.folders.forEach((f, i) => {
      const b = el('button', { class: 'sh-ico sh-f', type: 'button', role: 'listitem', 'data-i': i, html: FOLDER_SVG + `<span>${esc(f.name || '')}</span>` });
      b.addEventListener('click', () => openFolder(i));
      icons.append(b);
    });
    const tick = () => { const c = box.querySelector('.sh-clock'); if (c) c.textContent = hhmm(); };
    tick(); S.clockT = setInterval(tick, 1000);
    placeBox();
    requestAnimationFrame(() => box.classList.add('is-in'));
    S.key = onKey; doc.addEventListener('keydown', onKey, true);
    const first = icons.querySelector('.sh-ico');
    try { (first || box).focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    emit('ui:shareOpen', { folders: S.folders.map((f) => f.name) });
    return share;
  };

  function fire(folder, item) {
    emit('ui:share', { folder: folder ? folder.name : null, item: item ? (item.title || '') : null, src: item ? item.src : null });
    if (S.onOpen) { try { S.onOpen(folder, item || null); } catch (e) { console.error('[share] onOpen', e); } }
  }
  function winChrome(title, sub, onBack) {
    const back = el('button', { class: 'sh-back', type: 'button', 'aria-label': t('shareBack'), title: t('shareBack'), html: icon('chev-l') });
    back.addEventListener('click', onBack);
    return el('div', { class: 'sh-wbar' }, back, el('b', { text: title }), sub ? el('small', { text: sub }) : null);
  }
  function setWin(node, view) {
    if (S.win) S.win.remove();
    stopPhoto();
    S.win = node; S.view = view;
    if (node) S.screen.append(node);
  }
  function openFolder(i, silent) {
    const f = S.folders[i];
    if (!f || !S.box) return;
    S.folder = i;
    const items = f.items || [];
    const win = el('div', { class: 'sh-win sh-explorer', role: 'group', 'aria-label': f.name || '' });
    win.append(winChrome(f.name || '', t('shareItems', { n: items.length }), () => goBack()));
    const grid = el('div', { class: 'sh-files', role: 'list' });
    if (!items.length) grid.append(el('p', { class: 'sh-empty', text: t('shareEmpty') }));
    items.forEach((it, k) => {
      const th = el('span', { class: 'sh-th' }, el('img', { src: it.thumb || it.src, alt: '', loading: 'lazy', decoding: 'async' }));
      const b = el('button', { class: 'sh-ico sh-file', type: 'button', role: 'listitem' }, th, el('span', { class: 'sh-fn', html: IMG_SVG + `<em>${esc(it.title || '')}</em>` }));
      b.addEventListener('click', () => openItem(i, k));
      grid.append(b);
    });
    win.append(grid);
    setWin(win, 'folder');
    // 这个文件夹里的图（「现在.jpg」的两张也算）现在就开始载、解码：点开的那一下图和声音同一帧
    const urls = items.flatMap((it) => (it.kind === 'live' ? [it.base, it.figure] : [it.src])).filter(Boolean);
    if (WW.fx && WW.fx.preload) WW.fx.preload(urls); else urls.forEach((u) => loadImg(u));
    const first = win.querySelector('.sh-file') || win.querySelector('.sh-back');
    try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    if (!silent) fire(f, null);
  }
  function viewerWin(title, onBack) {
    const win = el('div', { class: 'sh-win sh-viewer', role: 'group', 'aria-label': title || '' });
    win.append(winChrome(title || '', '', onBack));
    const body = el('div', { class: 'sh-vbody' });
    win.append(body);
    return { win, body };
  }
  function openItem(fi, k) {
    const f = S.folders[fi], it = f && (f.items || [])[k];
    if (!it) return;
    // kind:'live'（「现在.jpg」）：直接是实时照片 {base, figure, quad, at}
    //   照片真的出来了才算打开（人群的反应、之后的刷新都从这一刻算）；还在载的时候看图窗口黑着
    if (it.kind === 'live') { share.livePhoto(Object.assign({ title: it.title }, it)).then((ok) => { if (ok || !it.base) fire(f, it); }); return; }
    // 看图窗口先黑着打开；图解码好了，同一帧放上去 + fire（导演那一下卡顿声就在这一帧）
    const { win, body } = viewerWin(it.title || '', () => goBack());
    const pic = el('img', { class: 'sh-pic', src: it.src, alt: it.title || '' });
    setWin(win, 'item');
    try { win.querySelector('.sh-back').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    const alive = () => S.win === win;
    const put = () => { if (!alive()) return false; body.append(pic); return pic; };
    if (WW.fx && WW.fx.showWithSound) WW.fx.showWithSound(pic, put, () => fire(f, it), { alive, pan: false });
    else (pic.decode ? pic.decode().catch(() => {}) : Promise.resolve()).then(() => requestAnimationFrame(() => { if (put()) fire(f, it); }));
  }
  function goBack() {
    if (S.view === 'item' || S.view === 'photo') { if (S.folder != null) openFolder(S.folder, true); else { setWin(null, 'desk'); focusFirst(); } return; }
    if (S.view === 'folder') {
      const i = S.folder; S.folder = null; setWin(null, 'desk');
      const b = S.icons.querySelector(`.sh-f[data-i="${i}"]`) || S.icons.querySelector('.sh-ico');
      try { b && b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
  }
  function focusFirst() { const b = S.icons && S.icons.querySelector('.sh-ico'); try { b && b.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  // 键盘：方向键在当前这一层的图标之间走，Enter / 空格是按钮自己的，Esc / Backspace 返回。正在输入框里打字时不管
  function onKey(e) {
    if (!S.box) return;
    const a = doc.activeElement;
    if (a && a !== doc.body && !S.box.contains(a) && (a.matches('input, textarea, [contenteditable]') || (_.modal && _.modal.top()))) return;
    if (e.key === 'Escape' || (e.key === 'Backspace' && S.view !== 'desk')) { if (S.view !== 'desk') { e.preventDefault(); e.stopPropagation(); goBack(); } return; }
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (!dir) return;
    const scope = S.win || S.icons;
    const list = [...scope.querySelectorAll('.sh-ico')];
    if (!list.length) return;
    e.preventDefault();
    if (!list.includes(a)) { try { list[0].focus({ preventScroll: true }); } catch (err) { /* ignore */ } return; }
    // 往那个方向最近的一个（桌面图标竖着排、文件夹里横着排，都按位置找）
    const c = (n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [ax, ay] = c(a);
    let best = null, bd = Infinity;
    for (const n of list) {
      if (n === a) continue;
      const [x, y] = c(n), dx = x - ax, dy = y - ay;
      const along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] + dy * dir[0]);
      if (along < 4) continue;
      const d = along + across * 2.5;
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { try { best.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
  }

  share.close = function (quiet) {
    if (toastCur) toastCur.done('replaced');
    if (!S.box) return;
    stopPhoto();
    cancelAnimationFrame(S.raf); clearInterval(S.clockT);
    doc.removeEventListener('keydown', S.key, true);
    const b = S.box;
    S.box = null; S.win = null; S.screen = null; S.icons = null;
    doc.documentElement.classList.remove('share-open');
    b.classList.remove('is-in');
    setTimeout(() => b.remove(), 200);
    if (!quiet) emit('ui:shareClose', {});
  };

  // ================================================================ 「现在.jpg」：照片里的屏幕上是你此刻的页面
  // 四个点 → CSS matrix3d（把 w×h 的元素贴到任意四边形上）
  function adj(m) { return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]]; }
  function mm(a, b) { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; }
  function mv(m, v) { return [0, 1, 2].map((i) => m[3 * i] * v[0] + m[3 * i + 1] * v[1] + m[3 * i + 2] * v[2]); }
  function basis(x1, y1, x2, y2, x3, y3, x4, y4) { const m = [x1, x2, x3, y1, y2, y3, 1, 1, 1]; const v = mv(adj(m), [x4, y4, 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); }
  function quadMatrix(w, h, q) {
    // q: [[x,y] TL, TR, BR, BL]（像素）
    const s = basis(0, 0, w, 0, 0, h, w, h);
    const d = basis(q[0][0], q[0][1], q[1][0], q[1][1], q[3][0], q[3][1], q[2][0], q[2][1]);
    const tr = mm(d, adj(s));
    for (let i = 0; i < 9; i++) tr[i] /= tr[8];
    return `matrix3d(${[tr[0], tr[3], 0, tr[6], tr[1], tr[4], 0, tr[7], 0, 0, 1, 0, tr[2], tr[5], 0, tr[8]].map((n) => +n.toFixed(8)).join(',')})`;
  }
  const loadImg = (src) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im)); im.onerror = () => res(null); im.src = src; });

  function stopPhoto() {
    const P = S.photo;
    if (!P) return;
    S.photo = null;
    cancelAnimationFrame(P.raf); clearInterval(P.tsT);
    root.removeEventListener('resize', P.relayout);
    if (P.ownMirror && ui.live && ui.live.mirror) ui.live.mirror.stop();
  }

  share.livePhoto = async function (o = {}) {
    if (!o.base) return false;
    if (!S.box) share.open({ folders: [] });
    const title = o.title || t('shareNow');
    const { win, body } = viewerWin(title, () => goBack());
    win.classList.add('sh-photo-win');
    setWin(win, 'photo');
    const quad = (o.quad || []).map((p) => [+p[0], +p[1]]);
    const frame = el('div', { class: 'sh-photo' });
    const baseImg = el('img', { class: 'sh-ph-img', alt: title });
    const figImg = el('img', { class: 'sh-ph-img is-next', alt: '' });
    const live = el('canvas', { class: 'sh-ph-live', 'aria-hidden': 'true' });
    const glare = el('i', { class: 'sh-ph-glare', 'aria-hidden': 'true' });
    const ts = el('span', { class: 'sh-ts' });
    frame.append(baseImg, figImg, live, glare);
    body.append(frame, ts);
    const [bi, fi] = await Promise.all([loadImg(o.base), o.figure ? loadImg(o.figure) : Promise.resolve(null)]);
    if (S.win !== win || !bi) return false;
    baseImg.src = o.base;
    if (fi) figImg.src = o.figure;
    // 要画的就是这两个元素：在它们自己身上解码（换上 figure 的那一帧不用现解码）
    const dec = (im) => (im.decode ? im.decode().catch(() => {}) : Promise.resolve());
    const figReady = fi ? dec(figImg) : Promise.resolve();
    await dec(baseImg);
    if (S.win !== win) return false;
    const iw = bi.naturalWidth, ih = bi.naturalHeight;
    // 照片里的屏幕是竖的（手机）→ 镜像用手机版的页面
    const phoneQuad = quad.length === 4 && Math.hypot((quad[3][0] - quad[0][0]) * iw, (quad[3][1] - quad[0][1]) * ih) > Math.hypot((quad[1][0] - quad[0][0]) * iw, (quad[1][1] - quad[0][1]) * ih);
    // 实时画面：live.mirror 已经在画（高潮里她显示器上那块）就直接用，没有就自己开一个，关的时候关掉
    const M = ui.live && ui.live.mirror;
    let ownMirror = false, src = null;
    if (M) { if (!M.isOn()) { M.start({ phone: phoneQuad }); ownMirror = true; } src = M.canvas(); }
    const P = S.photo = { raf: 0, tsT: 0, ownMirror, relayout: null, base: baseImg, fig: figImg, hasFig: !!fi, figReady, ver: -1 };
    const corner = typeof o.at === 'string' ? o.at : 'br';
    const focus = o.at && typeof o.at === 'object' ? o.at : null;
    function layout() {
      const bw = body.clientWidth, bh = body.clientHeight;
      if (!bw || !bh) return;
      const qc = quad.length === 4 ? [(quad[0][0] + quad[1][0] + quad[2][0] + quad[3][0]) / 4, (quad[0][1] + quad[1][1] + quad[2][1] + quad[3][1]) / 4] : [0.5, 0.5];
      const contain = Math.min(bw / iw, bh / ih), coverS = Math.max(bw / iw, bh / ih);
      // 电脑：整张；手机：屏幕那块太小，铺满再放大一点，对着那块屏幕
      const z = focus && focus.zoom ? focus.zoom : isPhone() ? (coverS / contain) * 1.25 : 1;
      const s = contain * z, W = iw * s, H = ih * s;
      const fx = focus && focus.x != null ? focus.x : isPhone() ? qc[0] : 0.5, fy = focus && focus.y != null ? focus.y : isPhone() ? qc[1] : 0.5;
      let ox = bw / 2 - fx * W, oy = bh / 2 - fy * H;
      ox = W >= bw ? clamp(ox, bw - W, 0) : (bw - W) / 2;
      oy = H >= bh ? clamp(oy, bh - H, 0) : (bh - H) / 2;
      Object.assign(frame.style, { left: ox + 'px', top: oy + 'px', width: W + 'px', height: H + 'px' });
      if (quad.length === 4 && src) {
        const tf = quadMatrix(src.width, src.height, quad.map((p) => [p[0] * W, p[1] * H]));
        for (const n of [live, glare]) Object.assign(n.style, { width: src.width + 'px', height: src.height + 'px', transform: tf });
      }
      // 时间戳：贴在看得见的那块照片的角上
      const vx1 = Math.max(0, ox), vy1 = Math.max(0, oy), vx2 = Math.min(bw, ox + W), vy2 = Math.min(bh, oy + H);
      Object.assign(ts.style, { left: corner.includes('l') ? (vx1 + 12) + 'px' : 'auto', right: corner.includes('r') ? (bw - vx2 + 12) + 'px' : 'auto', top: corner.includes('t') ? (vy1 + 10) + 'px' : 'auto', bottom: corner.includes('b') ? (bh - vy2 + 10) + 'px' : 'auto' });
    }
    P.relayout = layout;
    root.addEventListener('resize', layout);
    if (src) { live.width = src.width; live.height = src.height; }
    const ctx = live.getContext('2d');
    const copy = () => {
      if (S.photo !== P) return;
      P.raf = requestAnimationFrame(copy);
      if (!src || !M) return;
      const v = M.version();
      if (v !== P.ver) { P.ver = v; if (live.width !== src.width || live.height !== src.height) { live.width = src.width; live.height = src.height; layout(); } ctx.drawImage(src, 0, 0); }
      // 盒子大小变了（窗口、手机键盘）
      const k = body.clientWidth + 'x' + body.clientHeight;
      if (k !== P.size) { P.size = k; layout(); }
    };
    const tick = () => { ts.textContent = stamp(); };
    tick(); P.tsT = setInterval(tick, 250);
    layout();
    copy();
    frame.classList.add('is-on');
    emit('ui:shareLivePhoto', { title, phone: phoneQuad });
    return true;
  };

  // ================================================================ 信息栏「分享」：复制直播间链接
  // http 站点没有 navigator.clipboard：在你这一下点击里 execCommand('copy')，自己的 copy 监听写进去（只在这一下，别的复制不管）。
  // 第二段起 WW.yinqi.shareText() 给的是转发符的话 + 链接，弹幕里多一条「你 转发了这条消息」（js/yinqi.js）。不发任何东西出去
  const SHARE_SVG = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l6 5.5-6 5.5M20 10.5h-7.5C8 10.5 5 13 4.5 19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function copyText(text) {
    let ok = false;
    const h = (e) => { try { e.clipboardData.setData('text/plain', text); e.preventDefault(); ok = true; } catch (err) { /* ignore */ } e.stopImmediatePropagation(); };
    doc.addEventListener('copy', h, true);
    try { doc.execCommand('copy'); } catch (e) { /* ignore */ }
    doc.removeEventListener('copy', h, true);
    if (!ok && root.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(() => {}); ok = true; }
    return ok;
  }
  share.copyLink = function () {
    const url = root.location.origin + root.location.pathname;
    const Y = WW.yinqi, txt = (Y && Y.shareText && Y.shareText(url)) || url;
    const ok = copyText(txt);
    if (ui.toast) ui.toast(ok ? '链接已复制' : '复制失败 请复制地址栏里的链接');
    if (ok && txt !== url && Y && Y.onShared) Y.onShared();
    emit('ui:shareLink', { ok });
    return ok;
  };
  function shareBtn() {
    const row = doc.querySelector('#info-bar .ib-actions');
    if (!row || row.querySelector('.act-share')) return;
    const b = el('button', { class: 'act act-share', type: 'button', title: '分享直播间', 'aria-label': '分享直播间', html: SHARE_SVG + '<span>分享</span>' });
    b.addEventListener('click', () => share.copyLink());
    const pts = row.querySelector('.act-points');
    const after = pts && pts.parentElement && pts.parentElement.parentElement === row ? pts.parentElement : null;
    row.insertBefore(b, after ? after.nextSibling : row.firstChild);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', shareBtn); else shareBtn();

  share.refresh = function () {
    const P = S.photo;
    if (!P || !P.hasFig) return Promise.resolve(false);
    return Promise.resolve(P.figReady).then(() => new Promise((res) => {
      // 两张叠着，figure 已经在它自己的元素上解码好：同一个 rAF 里换 visibility + 发 ui:shareRefresh（脚步声在这一帧起），没有淡入
      requestAnimationFrame(() => {
        if (S.photo !== P) { res(false); return; }
        P.fig.classList.add('is-on');
        P.base.classList.add('is-off');
        emit('ui:shareRefresh', {});
        res(true);
      });
    }));
  };
})(window);
