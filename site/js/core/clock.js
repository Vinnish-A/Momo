// 时间换算（设定集第 2 节）：第一次进站那天是第 1,031 天，之后每个自然日 +1。所有日期按玩家本地时间。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const DAY = 86400000;
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const store = () => WW.store;
  function firstVisit() {
    let fv = store()?.get('firstVisit');
    if (!fv) { fv = Date.now(); store()?.set('firstVisit', fv); }
    return fv;
  }
  function today() { return midnight(new Date()); }
  // 今天是第几天：第一次进站那天 = 1031。
  function dayNumber() {
    const base = midnight(new Date(firstVisit()));
    return 1031 + Math.round((today() - base) / DAY);
  }
  function dayDate(n) { return new Date(today().getTime() - (dayNumber() - n) * DAY); }
  function daysAgoDate(k) { return new Date(today().getTime() - k * DAY); }
  const pad = (n) => String(n).padStart(2, '0');
  function fmtDate(d, withYear) {
    const y = d.getFullYear() !== new Date().getFullYear() || withYear;
    return (y ? d.getFullYear() + '年' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function fmtTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtDur(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s);
  }
  WW.clock = { DAY, today, dayNumber, dayDate, daysAgoDate, fmtDate, fmtTime, fmtDur, firstVisit, midnight,
    // 这一场开播时间：进站时刻 − 1:47:12。存下来，刷新不变。
    get streamStart() {
      let s = store()?.get('streamStart');
      if (!s || Date.now() - s > 20 * 3600 * 1000) { s = Date.now() - (1 * 3600 + 47 * 60 + 12) * 1000; store()?.set('streamStart', s); }
      return s;
    },
  };
})(window);
