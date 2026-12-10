// UI 启动：把 strings.js 的文案填进页面里带 data-s 的地方，读 data/site.json 和 data/qa.json（有就用），
// 然后发 ui:ready。WW.ui.init() 可以重复调用，返回同一个 Promise。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;

  function applyDataS(scope) {
    for (const n of _.$$('[data-s]', scope)) {
      const v = _.t(n.dataset.s);
      if (typeof v === 'string' && v) n.textContent = v;
    }
  }
  // 用 site.json 里的 strings 覆盖默认文案（只覆盖给了的 key）
  ui.applyStrings = function (obj) {
    const merge = (dst, src) => {
      for (const k in src) {
        if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') merge(dst[k], src[k]);
        else dst[k] = src[k];
      }
    };
    merge(WW.uiStrings, obj || {});
    applyDataS(doc);
  };

  async function getJSON(path) {
    try {
      const r = await fetch(_.asset(path), { cache: 'no-cache' });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  // 把 site.json 交给各个组件。字段名尽量宽松，见报告里的约定。
  // site.json 的写法和页面内部用的不完全一样，这里统一一下
  const NICK_KEYS = { title: 'nickTitle', sub: 'nickSub', avatar: 'nickAvatar', checking: 'nickChecking', ok: 'nickOk', later: 'nickLater', yourName: 'nickYourName', placeholders: 'nickPlaceholders' };
  ui.useSiteData = function (site) {
    if (!site) return;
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
    if (site.redeem && ui.points) ui.points.setItems(site.redeem.map((r) => ({ id: r.id || r.key, key: r.key || r.id, label: r.label || r.name, cost: r.cost })));
    if (site.noise && ui.points) ui.points.noise = site.noise;
    if (site.emotes) S.emotes = site.emotes;
    if (site.nowListening && ui.profile) ui.profile.setListening(site.nowListening);
    if (site.quality) S.quality = site.quality;
  };

  let readyP = null;
  ui.init = function () {
    if (readyP) return readyP;
    readyP = (async () => {
      applyDataS(doc);
      ui.setSiteName(ui.siteName ? ui.siteName() : _.t('siteName'));
      ui._shellInit();
      const [site, qa] = await Promise.all([getJSON('data/site.json'), getJSON('data/qa.json')]);
      if (site) ui.useSiteData(site);
      if (qa && ui.qbox) ui.qbox.setHistory(Array.isArray(qa) ? qa : qa.items || qa.answered || qa.list || []);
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
