// 直播日只在夺舍后的迎新场切换，日历日期仍按玩家本地时间换算。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const DAY = 86400000;
  const headStart = (1 * 3600 + 47 * 60 + 12) * 1000;
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const store = () => WW.store;
  function firstVisit() {
    let fv = store()?.get('firstVisit');
    if (!fv) { fv = Date.now(); store()?.set('firstVisit', fv); }
    return fv;
  }
  function today() { return midnight(new Date()); }
  let streamDay = 1030;
  function dayNumber() { return streamDay; }
  function nextStream() { streamDay = 1031; }
  // 第 1031 天那场从晚上 21:00 起走钟点：从换场那一刻起，页面上显示的钟点都平移到这只钟上（之前的记录不动）
  let shiftAt = Infinity, shift = 0;
  function shiftTo(ms) { shiftAt = Date.now(); shift = ms - shiftAt; }
  function streamTime(d) { const t = +d; return t >= shiftAt ? new Date(t + shift) : d; }
  WW.bus.on('story:stage', ({ stage }) => { if (stage < 5) { streamDay = 1030; shiftAt = Infinity; shift = 0; } });
  // 今晚这一场的页面不显示现在几点（act-0 第一节）：开播以后、第 1031 天换场之前的时刻都不写出来
  const tonight = (d) => +d >= WW.clock.streamStart && +d < shiftAt;
  // 所有「第几天是哪一天」都从这里算：第 1030 天就是玩家本地的今天（第 1031 天开播以后也不挪）。
  // 按日历天加减，不用毫秒倒推，跨夏令时也不会差一天。
  const TODAY = 1030;
  function dayDate(n) { const d = today(); d.setDate(d.getDate() - (TODAY - n)); return d; }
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
  // 只有托盘会冻结整个平台。通知和后台声音继续使用系统计时器。
  let heldAt=null, spent=0;
  const pending=new Set();
  const gameNow=()=> (heldAt ?? Date.now())-spent;
  function arm(job) {
    job.id=root.setTimeout(()=>{pending.delete(job); job.fn();},Math.max(0,job.due-gameNow()));
  }
  function later(fn,ms=0) {
    const job={fn,due:gameNow()+ms};
    pending.add(job);
    if (heldAt===null) arm(job);
    return job;
  }
  function cancel(job) {
    if (pending.delete(job)) root.clearTimeout(job.id);
  }
  function tray(on) {
    if (on===(heldAt!==null)) return;
    if (on) {
      heldAt=Date.now();
      for (const job of pending) root.clearTimeout(job.id);
    } else {
      const gap=Date.now()-heldAt;
      spent+=gap;
      heldAt=null;
      const start=store().get('streamStart');
      if (start) store().set('streamStart',start+gap);
      for (const job of pending) arm(job);
    }
  }
  WW.clock = { gameNow, later, cancel, tray, get minimized(){return heldAt!==null;},
    get wallNow(){return heldAt ?? Date.now();}, DAY, tonight, today, dayNumber, nextStream, shiftTo, streamTime, dayDate, fmtDate, fmtTime, fmtDur, firstVisit, midnight,
    get platformStart() { return this.streamStart + headStart; },
    // 这一场开播时间：进站时刻 − 1:47:12。存下来，刷新不变。
    get streamStart() {
      let s = store()?.get('streamStart');
      if (!s || this.wallNow - s > 20 * 3600 * 1000) { s = this.wallNow - headStart; store()?.set('streamStart', s); }
      return s;
    },
  };
})(window);
