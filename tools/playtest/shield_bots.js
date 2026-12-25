// 《弹幕护体》批跑：不开画面，只跑规则。node tools/playtest/shield_bots.js [每组几局] [只跑名字里带这几个字的组，用逗号隔开]
const T = require('../../site/js/games/shield.js'), { makeBot } = require('../../site/dev/shield-bot.js');
const N = +process.argv[2] || 1000, ONLY = process.argv[3]?.split(','), DT = 1 / 60, avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
// 今晚公屏上的话：聊天记录里那些
const lines = require('../../site/data/chat/scrollback.json').today.filter((m) => m.kind === 'viewer').map((m) => ({ user: m.user, text: m.text, self: false })).concat(['有人吗', '你在写什么', '你怎么不理我', '这题选C吧'].map((text) => ({ user: '我', text, self: true })));
let bad = 0;
console.log('屏幕  组别              胜率   输的撑了几秒  前30秒就输  抓  滑脱  被拨  叠塌  贴到最近还剩  收尾几秒  卡死');
for (const [name, W, H, touch] of [['电脑', 1200, 820, false], ['手机', 390, 844, true]]) for (const again of [false, true]) for (const kind of ['fast', 'normal', 'slow', 'spam']) {
  const label = `${name} ${again ? '放宽' : '第一次'} ${kind}`; if (ONLY && !ONLY.every((k) => label.includes(k))) continue;
  const rows = [];
  for (let i = 0; i < N; i++) {
    const at = {}; let peak = 0; const run = T.core({ again, seed: i + 1, lines, layout: T.layout(W, H, touch), on: (e) => { at[e] ??= run.t; } });
    run.fill(!again, 90); const bot = makeBot(run, kind, i + 1);
    while (!run.result && run.t < 200) { bot(DT); run.tick(DT); peak = Math.max(peak, run.stare); }
    if (!run.result) bad++;
    rows.push({ run, at, peak, r: run.result || { why: 'stuck' } });
  }
  const win = rows.filter((x) => x.r.win), los = rows.filter((x) => x.r.why === 'seen'), f = (v, n = 1, p = 7) => v.toFixed(n).padStart(p);
  console.log(label.padEnd(18), f(win.length / N * 100) + '%', f(avg(los.map((x) => x.r.secs)), 1, 9), f(los.filter((x) => x.r.secs < 30).length / N * 100, 0, 10) + '%', f(avg(rows.map((x) => x.run.grabs)), 0, 7), f(avg(rows.map((x) => x.run.slips)), 1, 5), f(avg(rows.map((x) => x.run.swept)), 1, 5), f(avg(rows.map((x) => x.run.toppled)), 1, 5), f(avg(win.map((x) => 1 - x.peak)), 2, 9), f(avg(win.map((x) => x.r.secs && x.at.win - x.at.bury)), 1, 9), rows.filter((x) => x.r.why === 'stuck').length);
}
process.exit(bad ? 1 : 0);
