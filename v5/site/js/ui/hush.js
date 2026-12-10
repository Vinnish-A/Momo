// 吓人的时候平台别插嘴：导演在大点、阶梯、在吗逼问、高潮、她盯着你 / 不在座位、小游戏里（D.aware.why(1) === 'scare'）的时候，
// 平台自己的弹窗（小自习君的提醒、青少年模式、通知帮助、页面通知、toast、底部提示条）不出来，排着队，等那一段过去再一个个出。
// 那一段里已经开着的，先藏起来（不关掉），过去了再露出来。
// 例外：导演 / 高潮自己叫的（那是这一拍的一部分，比如护眼提醒「看看身后吧」、红房间），调用方带 {beat:true} 的也算。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const de = doc.documentElement;

  function busy() {
    const D = WW.director;
    if (!D || !D.aware || !D.aware.why || (D.st && D.st.ended)) return false;
    try { return D.aware.why(1) === 'scare'; } catch (e) { return false; }
  }
  // 是这一拍自己叫的吗：调用栈里有导演 / 高潮
  const fromBeat = () => /\/js\/(director|climax)\.js/.test(new Error().stack || '');
  _.scareBusy = busy;

  const held = [];
  let lastOut = 0;
  function tag(run, kind) {
    // 新挂上去的：body 下面的、弹窗层（#modal-root）里的、toast 盒子里的
    const hosts = [doc.body, doc.getElementById('modal-root'), doc.getElementById('toasts')].filter(Boolean);
    const before = hosts.map((h) => new Set(h.children));
    let r;
    try { r = run(); } finally {
      hosts.forEach((h, i) => { for (const n of h.children) if (!before[i].has(n) && !n.dataset.pop) { n.dataset.pop = kind; n.dataset.popAt = String(Date.now()); } });
    }
    return r;
  }
  function gate(obj, name) {
    const fn = obj && obj[name];
    if (typeof fn !== 'function' || fn.__hush) return;
    const g = function (...args) {
      const o = args[0];
      // 这一拍自己的：导演 / 高潮在那一段里叫的（或者带 beat:true）。导演平时叫的（比如开场的青少年模式）不算，记成 dir
      const b = busy(), dir = fromBeat();
      const beat = !!(o && typeof o === 'object' && o.beat) || (dir && b);
      if (beat || !b) return tag(() => fn.apply(this, args), beat ? 'beat' : dir ? 'dir' : 'plain');
      // 排队：返回一个等它真的出来、关掉以后才 resolve 的 Promise（和原来的返回值一样能 await）
      return new Promise((res) => { held.push(() => { Promise.resolve(tag(() => fn.apply(this, args), 'plain')).then(res, () => res(null)); }); });
    };
    g.__hush = true;
    obj[name] = g;
  }
  function wrapAll() {
    if (ui.sys) { gate(ui.sys, 'tip'); gate(ui.sys, 'quiz'); gate(ui.sys, 'youth'); }
    if (ui.notify) gate(ui.notify, 'help');
    gate(ui, 'inpageNotify');
    gate(ui, 'toast');
  }
  wrapAll();
  // 别的模块后来才把这些挂上去 / 重新赋值：开页以后再包一次
  root.addEventListener('load', wrapAll);

  // 每 400ms 看一眼：那一段开始就藏起平台的弹窗，过去了露出来，再隔 1.5 秒放一个排着的
  let on = false;
  setInterval(() => {
    const b = busy();
    if (b !== on) {
      on = b; de.classList.toggle('ww-hush', b);
      // 藏哪些：平台自己的；导演平时叫的、那一段开始前 3 秒以上就开着的（3 秒以内的多半是这一拍的开头）
      const t0 = Date.now();
      for (const n of doc.querySelectorAll('[data-pop="plain"], [data-pop="dir"]')) {
        if (b && (n.dataset.pop === 'plain' || t0 - (+n.dataset.popAt || 0) > 3000)) n.classList.add('is-hushed');
        else if (!b) n.classList.remove('is-hushed');
      }
      _.emit('ui:hush', { on: b, held: held.length });
    }
    if (!b && held.length && performance.now() - lastOut > 1500) { lastOut = performance.now(); held.shift()(); }
  }, 400);

  ui.hush = { busy, held: () => held.length };
})(window);
