// UI 启动：把 strings.js 的文案填进页面里带 data-s 的地方，读 data/site.json 和 data/qa.json（有就用，自动将旧名归一为「寞寞」），
// 注入预置悬疑匿名问答，然后发 ui:ready。WW.ui.init() 可以重复调用，返回同一个 Promise。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;

  const OMINOUS_SEEDED_QA = [
    { q: '有没有被隐藏的视频？', a: '有的哦', daysAgo: 3, seeded: true },
    { q: '868天之后他还会来吗', a: '一直都在', daysAgo: 8, seeded: true },
  ];

  function applyDataS(scope) {
    for (const n of _.$$('[data-s]', scope)) {
      const v = _.t(n.dataset.s);
      if (typeof v === 'string' && v) n.textContent = v;
    }
  }

  ui.applyStrings = function (obj) {
    const clean = _.normMomo ? _.normMomo(obj || {}) : (obj || {});
    const merge = (dst, src) => {
      for (const k in src) {
        if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
        else dst[k] = src[k];
      }
    };
    merge(WW.uiStrings, clean);
    applyDataS(doc);
  };

  async function getJSON(path) {
    try {
      const r = await fetch(_.asset(path), { cache: 'no-cache' });
      if (!r.ok) return null;
      const raw = await r.json();
      return _.normMomo ? _.normMomo(raw) : raw;
    } catch (e) { return null; }
  }

  const NICK_KEYS = { title: 'nickTitle', sub: 'nickSub', avatar: 'nickAvatar', checking: 'nickChecking', ok: 'nickOk', later: 'nickLater', yourName: 'nickYourName', placeholders: 'nickPlaceholders' };
  ui.useSiteData = function (site) {
    if (!site) return;
    site = _.normMomo ? _.normMomo(site) : site;
    const S = WW.uiStrings;
    if (site.ui && typeof site.ui === 'object') { ui.applyStrings(site.ui); applyDataS(doc); }
    if (site.nick) for (const k in NICK_KEYS) if (site.nick[k] != null && typeof site.nick[k] !== 'object' || (k === 'placeholders' && Array.isArray(site.nick[k]))) S[NICK_KEYS[k]] = site.nick[k];
    if (site.nick && Array.isArray(site.nick.presets)) S.nickPresets = site.nick.presets;
    if (site.notice) {
      if (typeof site.notice === 'string') S.notice = site.notice;
      else { if (site.notice.text) S.notice = site.notice.text; if (site.notice.ok) S.noticeOk = site.notice.ok; }
      if (ui.notice && ui.notice.render) ui.notice.render();
    }
    if (site.footer) {
      const line = typeof site.footer === 'string' ? site.footer : site.footer.line || site.footer.text || '';
      if (line) S.footer = line;
      if (site.footer.privacy) S.privacyLink = site.footer.privacy;
      applyDataS(doc);
      const f = _.$('.foot-note'); if (f && line) f.textContent = line;
    }
    if (site.privacy && typeof site.privacy === 'object' && site.privacy.clear) S.clearData = site.privacy.clear;
    ui.pages.setData(site);
    const name = site.siteName || (site.ui && site.ui.siteName);
    if (name) ui.setSiteName(name);
    if (site.fanart && ui.fanart) ui.fanart.set(site.fanart);
    if (site.redeem && ui.points) ui.points.setItems(site.redeem.map((r) => ({ id: r.id || r.key, key: r.key || r.id, label: _.normMomo(r.label || r.name), cost: r.cost })));
    if (site.noise && ui.points) ui.points.noise = site.noise;
    if (site.emotes) S.emotes = site.emotes;
    if (site.nowListening && ui.profile) ui.profile.setListening(site.nowListening);
    if (site.quality) S.quality = site.quality;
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
