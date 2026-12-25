#!/usr/bin/env node
// 《晚自习点名》批跑：三种手速 × 第一次 / 放宽后，各跑 N 局，报胜率、用时、错在哪，并确认没有一局卡死。
//   node tools/playtest/rollcall_bots.js [N=1000]
'use strict';
const path = require('path'), site = path.join(__dirname, '../../site');
const T = require(path.join(site, 'js/games/rollcall.js')), B = require(path.join(site, 'dev/rollcall-bot.js'));
const N = +process.argv[2] || 1000, DT = 1 / 60;
const WHO = ['阿北', '圆', '圆圆', '一只会飞的橘猫', 'Neko', 'Alice_2008', '游客4821', '~夏~', '青枣', '小晞'];
const FOLK = [{}, { 芝士焗饭: 'gone' }, { 芝士焗饭: 'gone', 夜航: 'gone' }];
const lcg = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
function run(speed, again, seed) {
  const bot = B.bot(speed, lcg(seed * 7919 + 13)), errs = {}, name = WHO[seed % WHO.length], folk = FOLK[seed % FOLK.length]; let ticks = 0, gap = 0, lastAt = 0;
  const R = T.core({ seed, again, name, folk, on: (t, d) => { gap = Math.max(gap, R.t - lastAt); lastAt = R.t; if (t === 'err') { const k = d.kind === 'late' ? 'late' : d.row.trick === 'bait' ? 'bait' : 'wrong'; errs[k] = (errs[k] || 0) + 1; } if (t === 'tick' && d.by === 'self') ticks++; bot.on(t, d); } });
  bot.bind(R);
  let n = 0; while (!R.result && n++ < 60 * 400) { R.tick(DT); if (!R.result && bot.due(R.t)) R.press(); }
  return { win: !!R.result && R.result.win, stuck: !R.result, secs: R.t, round: R.round, err: R.err, errs, ticks, gap };
}
let bad = 0; const med = (a, q = 0.5) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
for (const [again, label] of [[false, '第一次'], [true, '放宽后']]) for (const sp of ['fast', 'normal', 'slow']) {
  const rs = Array.from({ length: N }, (_, i) => run(sp, again, i + 1)), w = rs.filter((r) => r.win), l = rs.filter((r) => !r.win), stuck = rs.filter((r) => r.stuck).length; bad += stuck;
  const sum = (k) => (rs.reduce((s, r) => s + (r.errs[k] || 0), 0) / N).toFixed(2), by = [0, 1, 2].map((r) => l.filter((x) => x.round === r).length);
  console.log(`${label} ${{ fast: '手快', normal: '普通', slow: '手慢' }[sp]}  赢 ${(w.length / N * 100).toFixed(1)}%  赢的用时 ${med(w.map((r) => r.secs), 0.05)?.toFixed(0)}–${med(w.map((r) => r.secs))?.toFixed(0)}–${med(w.map((r) => r.secs), 0.95)?.toFixed(0)} 秒  输的用时中位 ${med(l.map((r) => r.secs))?.toFixed(0)} 秒  输在第几轮 ${by.join('/')}  每局错：认错 ${sum('wrong')}、上当 ${sum('bait')}、按慢 ${sum('late')}  最长没动静 ${Math.max(...rs.map((r) => r.gap)).toFixed(1)} 秒  卡死 ${stuck}`);
}
// 起名字：每个昵称、多少次都不许撞上本人和别人
let hit = 0; for (const n of [...WHO, '你', '小林', '在吗', '27', 'x', '林小']) for (let s = 0; s < 200; s++) { const a = T.names(n, 24, lcg(s * 31 + 7)), k = a.map((x) => T.keyOf(x.name)); if (new Set(k).size !== k.length || k.includes(T.keyOf(n)) || T.TAKEN.some((t) => k.includes(T.keyOf(t))) || a.length < 10) { hit++; console.log('名字不对', n, a.map((x) => x.name).join(' ')); break; } }
// 名单：每一局都要排得出来，头一个有人应声，补字的那种坑把玩家的名字原样念在前头，两局不许一样
for (const n of [...WHO, '你', '小林', '在吗', '27', 'x', '小满', 'Nova_7', '👻', '一个特别特别长的直播间昵称呀']) for (let s = 0; s < 300; s++) {
  const R = T.core({ seed: s, name: n, folk: FOLK[s % 3] }), all = R.pages.flat(), b = all.filter((x) => x.trick === 'bait');
  if (R.pages[0][0].kind !== 'reg' || all.filter((x) => x.kind === 'me').length !== 12 || all.some((x) => x.kind !== 'me' && T.keyOf(x.name) === T.keyOf(n)) || all.some((x) => !x.name || !x.units.length) || !b.length || b.some((x) => x.units.slice(0, -1).join('') !== n)) { hit++; console.log('名单不对', n, s, R.pages.map((p) => p.map((x) => x.name + '/' + x.kind).join(' ')).join('\n')); break; }
}
console.log(`名字或名单不对：${hit}`);
process.exit(bad || hit ? 1 : 0);
