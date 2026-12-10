// §6.3 #9 她的头像：页面左上角站名旁边的主播头像，在你离开页面（标签页切走）或很久没看它的时候换掉：
// 第二段是闭着眼的她，第三段起一半是一只真人的眼睛。鼠标移上去（手机：点到它）立刻变回正常。不配声音，没人解释。
// 只在导演 D.aware.may(9) 放行时换；换的那一下你看不见（切回来的那一帧之前、或者它不在屏幕上 / 你的鼠标离它很远的时候）
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;

  const CLOSED = _.asset('img/ui/av-her-closed.svg'), REAL = _.asset('img/ui/av-her-realeye.png');
  for (const u of [CLOSED, REAL]) { const im = new Image(); im.src = u; }   // 先载好：换的那一帧不能是空的
  const mark = () => doc.querySelector('.brand .brand-mark');
  const A = () => (WW.director && WW.director.aware) || null;
  const stageN = () => (WW.director && WW.director.st && WW.director.st.stage) || 1;

  let swapped = null, restoreT = 0;
  function swap() {
    const m = mark(); const a = A();
    if (!m || swapped || !a || !a.may(9)) return false;
    const real = stageN() >= 3 && Math.random() < 0.5;
    swapped = { src: m.getAttribute('src') };
    m.setAttribute('src', real ? REAL : CLOSED);
    m.classList.add('is-other');
    a.did(9);
    _.emit('ui:avatarSwap', { kind: real ? 'eye' : 'closed' });
    clearTimeout(restoreT); restoreT = setTimeout(restore, 4 * 60000);   // 一直没去碰它：几分钟后自己悄悄换回来
    return true;
  }
  function restore() {
    clearTimeout(restoreT);
    const m = mark(); if (!m || !swapped) return;
    m.setAttribute('src', _.herAvatar || swapped.src || _.asset('img/ui/av-her.svg'));
    m.classList.remove('is-other');
    swapped = null;
  }
  // 鼠标移上去 / 手指碰到：立刻变回来
  doc.addEventListener('pointerover', (e) => { if (swapped && e.target && e.target.closest && e.target.closest('.brand')) restore(); }, true);
  doc.addEventListener('pointerdown', (e) => { if (swapped && e.target && e.target.closest && e.target.closest('.brand')) restore(); }, true);

  // 离开页面：切回来的那一刻（画面还没画出来）问一次
  let hiddenAt = 0;
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 8000) swap();
    hiddenAt = 0;
  });
  // 很久没看它：它不在屏幕上满 45 秒，或者鼠标离它很远、两分钟没靠近过
  let near = Date.now(), offSince = 0;
  doc.addEventListener('pointermove', (e) => {
    const m = mark(); if (!m) return;
    const r = m.getBoundingClientRect();
    if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < 180) near = Date.now();
  }, { passive: true });
  setInterval(() => {
    if (doc.hidden || swapped) return;
    const m = mark(); if (!m) return;
    const r = m.getBoundingClientRect();
    const off = r.bottom <= 0 || r.top >= root.innerHeight || !m.getClientRects().length;
    if (off) { offSince = offSince || Date.now(); } else offSince = 0;
    if ((offSince && Date.now() - offSince > 45000) || (!off && Date.now() - near > 120000 && root.matchMedia('(pointer: fine)').matches)) swap();
  }, 5000);

  ui.avatarAware = { swap, restore, state: () => (swapped ? { on: true, src: mark() && mark().getAttribute('src') } : { on: false }) };
})(window);
