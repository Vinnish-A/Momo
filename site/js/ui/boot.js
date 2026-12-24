// UI 启动：把 strings.js 的文案填进页面里带 data-s 的地方，读 data/site.json 和 data/qa.json（有就用），
// 注入预置悬疑匿名问答，然后发 ui:ready。WW.ui.init() 可以重复调用，返回同一个 Promise。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;

  const OMINOUS_SEEDED_QA = [
    { q: '有没有被藏起来的回放？', a: '有的哦', day: 1027, seeded: true },
    { q: '第868天以后他还来吗', a: '一直都在', day: 1022, seeded: true },
  ];

  function applyDataS(scope) {
    for (const n of _.$$('[data-s]', scope)) {
      const v = _.t(n.dataset.s);
      if (typeof v === 'string' && v) n.textContent = v;
    }
  }

  async function getJSON(path) {
    try {
      const r = await fetch(_.asset(path), { cache: 'no-cache' });
      if (!r.ok) return null;
      const raw = await r.json();
      return raw;
    } catch (e) { return null; }
  }

  ui.useSiteData = function (site) {
    ui.pages.setData(site);
    if (site.fanart && ui.fanart) ui.fanart.set(site.fanart);
    if (site.redeem && ui.points) ui.points.setItems(site.redeem.map((r) => ({ id: r.id || r.key, key: r.key || r.id, label: (r.label || r.name), cost: r.cost })));
    if (site.noise && ui.points) ui.points.noise = site.noise;
  };

  function mergeSeededQa(list) {
    const arr = Array.isArray(list) ? list.slice() : [];
    const existingQs = new Set(arr.map((x) => String(x && (x.q || x.question) || '').trim()));
    const prepend = OMINOUS_SEEDED_QA.filter((s) => !existingQs.has(s.q));
    if (!prepend.length) return arr;
    // 自然的混入近期问答顶部，让玩家点开提问箱就能发现异常痕迹
    const out = arr.slice();
    out.splice(Math.min(1, out.length), 0, prepend[0]);
    if (prepend[1]) out.splice(Math.min(4, out.length), 0, prepend[1]);
    return out;
  }

  let readyP = null;
  ui.init = function () {
    if (readyP) return readyP;
    readyP = (async () => {
      applyDataS(doc);
      ui.setSiteName(ui.siteName ? ui.siteName() : _.t('siteName'));
      ui._shellInit();
      const [site, qa] = await Promise.all([getJSON('data/site.json'), getJSON('data/qa.json')]);
      if (site) ui.useSiteData(site);
      const qaList = qa ? (Array.isArray(qa) ? qa : qa.items || qa.answered || qa.list || []) : [];
      if (ui.qbox) {
        ui.qbox.setHistory(mergeSeededQa(qaList));
        if (ui.qbox.setUnread && !_.get('qboxSeenSeed', false)) ui.qbox.setUnread(true);
      }
      ui.siteJson = site; ui.qaJson = qa;
      ui.isReady = true;
      _.emit('ui:ready', { site: !!site, qa: !!qa });
      return ui;
    })();
    return readyP;
  };
  ui.ready = new Promise((res) => {
    const go = () => ui.init().then(res);
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', go, { once: true });
    else go();
  });
})(window);
