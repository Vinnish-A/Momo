// 《外卖凉了》批跑：不开画面，只跑规则。node tools/playtest/takeout_bots.js [每组几局]
// 第一次：从六楼开始。重来：头一趟输了的人接着来，外卖已经到手的从一楼拎着袋子上，跟游戏里一样
const T = require('../../site/js/games/takeout.js'), { makeBot } = require('../../site/dev/takeout-bot.js');
const N = +process.argv[2] || 400, DT = 1 / 60, avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
let bad = 0;
function play(kind, seed, o) {
  const at = {}, run = T.core({ seed, name: '阿北', home: seed % 2 === 0, on: (e) => { if (e === 'rack' || e === 'up' || e === 'door') at[e] = run.t; }, ...o }), bot = makeBot(run, kind, seed);
  while (!run.result && run.t < 400) { bot(); run.tick(DT); }
  if (!run.result) bad++;
  return { at, run, start: o.start, r: run.result || { why: 'stuck' } };
}
function show(name, rows) {
  const win = rows.filter((x) => x.r.win), f = (v, n = 1) => v.toFixed(n).padStart(6), got = (k, p) => avg(rows.filter((x) => x.at[k]).map((x) => x.at[k] - (x.at[p] || 0))), sec = (x) => x.run.t;
  console.log(name.padEnd(14), String(rows.length).padStart(5), f(win.length / rows.length * 100) + '%', f(avg(win.map(sec))) + '/' + f(Math.min(...win.map(sec))), f(got('rack')), f(got('up', 'rack')), f(got('door', 'up')), f(avg(win.map((x) => x.run.t - x.at.door))),
    '|', String(rows.filter((x) => x.r.why === 'caught').length).padStart(4), String(rows.filter((x) => x.r.why === 'cold').length).padStart(4), '|', f(avg(rows.map((x) => x.run.trips))), f(avg(rows.map((x) => x.run.spills))), f(avg(rows.map((x) => x.run.missed))), '|', f(avg(win.map((x) => x.r.temp - x.run.K.cold))));
}
console.log('组别            局数   胜率   赢的用时/最短     下楼  翻袋子  上楼   门口 | 被追上 凉了 | 绊 洒 被撞 | 剩下温度');
for (const kind of ['fast', 'normal', 'slow']) {
  const first = Array.from({ length: N }, (_, i) => play(kind, i + 1, {})); show('第一次 ' + kind, first);
  let rows = first;
  for (const k of ['第二次 ', '第三次 ']) { rows = rows.filter((x) => !x.r.win).map((x, i) => play(kind, 5000 + i * 3 + k.length, { again: true, start: x.run.took || x.start })); if (rows.length) show(k + kind, rows); }
}
console.log(bad ? `卡死 ${bad} 局` : '没有卡死的');
process.exit(bad ? 1 : 0);
