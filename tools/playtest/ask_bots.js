// 《换我问你》批跑：不开画面，只跑规则。node tools/playtest/ask_bots.js [每组几局]
const T = require('../../site/js/games/ask.js'), { makeBot, FACTS } = require('../../site/dev/ask-bot.js');
const N = +process.argv[2] || 1000, DT = 1 / 60, avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
let bad = 0;
console.log('组别                  胜率    赢的用时  最长   输的用时 | 前四道对几道  圈错  超时 | 每道题答完用几秒            | 没圈上几次  卡死');
for (const wide of [true, false]) for (const again of [false, true]) for (const kind of ['fast', 'normal', 'slow']) {
  const rows = [];
  for (let i = 0; i < N; i++) {
    const use = [], e = { late: 0, wrong: 0, slip: 0 }; let run;
    run = T.core({ again, wide, seed: i + 1, facts: FACTS, on: (t, d) => { if (t === 'late') e.late++; else if (t === 'slip') e.slip += d.real ? 1 : 0; else if (t === 'mark') { use[run.qi] = run.limit - run.left; if (!d.ok) e.wrong++; } } });
    const bot = makeBot(run, kind, i + 1);
    while (!run.result && run.t < 200) { bot(); run.tick(DT); }
    if (!run.result) bad++;
    rows.push({ r: run.result || { win: false, stuck: true, secs: run.t, right: run.right }, use, e });
  }
  const win = rows.filter((x) => x.r.win), lose = rows.filter((x) => !x.r.win), f = (v, n = 1) => (v || 0).toFixed(n).padStart(6);
  console.log(`${(wide ? '电脑 ' : '手机 ') + (again ? '放宽 ' : '第一次 ') + kind}`.padEnd(18), f(win.length / N * 100) + '%', f(avg(win.map((x) => x.r.secs))), f(Math.max(...rows.map((x) => x.r.secs))), f(avg(lose.map((x) => x.r.secs))), '|', f(avg(rows.map((x) => x.r.right)), 2), f(avg(rows.map((x) => x.e.wrong)), 2), f(avg(rows.map((x) => x.e.late)), 2), '|',
    [0, 1, 2, 3].map((k) => f(avg(rows.filter((x) => x.use[k] != null).map((x) => x.use[k])))).join(''), '|', f(avg(rows.map((x) => x.e.slip)), 2), rows.filter((x) => x.r.stuck).length);
}
process.exit(bad ? 1 : 0);
