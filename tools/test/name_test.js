// Table test for v5/site/js/nickname.js
const fs = require('fs');
const path = require('path');
const N = require(path.join(__dirname, '../../v5/site/js/nickname.js'));
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, '../../v5/site/data/name-rules.json'), 'utf8'));
const C = N.compile(rules);

// [input, expected category or 'ok']
const cases = [
  // should pass: ordinary handles and real-looking names
  ['小林', 'viewers'], ['林晓雨', 'ok'], ['阿柚', 'viewers'], ['喵喵', 'ok'], ['雨', 'ok'], ['Neko!', 'ok'], ['kaito', 'ok'],
  ['xzh', 'ok'], ['晚安zZ', 'ok'], ['李娜', 'ok'], ['张杰', 'ok'], ['望子成龙', 'ok'], ['Lisa', 'ok'], ['Rose', 'ok'],
  ['橘子汽水', 'viewers'], ['sakura', 'ok'], ['一只鱼', 'ok'], ['moon_light', 'ok'], ['ㄚ头', 'ok'],
  // empty / format
  ['', 'empty'], ['   ', 'empty'], ['这是一个特别特别长的名字啊啊', 'too_long'], ['www.abc.com', 'format'], ['<b>x</b>', 'format'],
  ['🐱', 'junk'], ['🐱猫猫', 'format'], ['!!!', 'junk'],
  // cast (both canonical 寞寞/momo and legacy 雾雾/wuwu blocked)
  ['寞寞', 'host'], ['momo', 'host'], ['雾雾', 'host'], ['wuwu', 'host'], ['在吗', 'zaima'], ['夜航', 'viewers'], ['27', 'viewers'], ['小满', 'viewers'],
  // offensive
  ['傻逼', 'profanity'], ['SB', 'profanity'], ['ＳＢ', 'profanity'], ['s b', 'profanity'], ['nmsl', 'profanity'], ['我是傻逼', 'profanity'],
  ['fuck', 'profanity'], ['FUCKyou', 'profanity'], ['做爱', 'sexual'], ['sex', 'sexual'], ['习近平', 'political'], ['Trump', 'political'],
  ['自杀', 'hate_violence'],
  // impersonation
  ['主播', 'impersonation'], ['管理员小王', 'impersonation'], ['admin', 'impersonation'], ['系统', 'impersonation'],
  // names
  ['周杰伦', 'celebrity'], ['周杰伦的粉丝', 'celebrity'], ['马云', 'celebrity'], ['Elon Musk', 'celebrity'], ['蔡徐坤', 'celebrity'],
  ['孙悟空', 'fictional'], ['Monika', 'fictional'], ['皮卡丘', 'fictional'], ['007', 'fictional'], ['嘉然', 'vtuber'],
  ['ChatGPT', 'ai'], ['DeepSeek', 'ai'],
  // placeholder / joke
  ['张三', 'placeholder'], ['匿名', 'placeholder'], ['随便', 'placeholder'], ['test', 'placeholder'], ['null', 'placeholder'],
  ['你爹', 'joke'], ['我是你爹', 'joke'], ['老公', 'joke'], ['天下第一', 'joke'], ['鸡你太美', 'meme'],
  // junk
  ['asdf', 'junk'], ['qwerty', 'junk'], ['123456', 'junk'], ['111', 'junk'], ['aaaa', 'junk'], ['啊啊啊', 'junk'], ['哈哈', 'junk'],
  ['hahaha', 'junk'], ['sdfghj', 'junk'], ['bcdfgh', 'junk'], ['a', 'junk'], ['zxcvb', 'junk'], ['abc123', 'junk'],
];

let fail = 0;
for (const [input, want] of cases) {
  const r = N.check(C, input);
  const got = r.ok ? 'ok' : r.category;
  if (got !== want) { fail++; console.log('FAIL', JSON.stringify(input), 'want', want, 'got', got, r.why || ''); }
}
console.log(`${cases.length - fail}/${cases.length} cases pass`);

// escalation walk-through with an in-memory store
const store = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); } };
for (const input of ['asdf', '你爹', '在吗', '小林']) {
  const r = N.check(C, input);
  const resp = N.respond(C, r, N.strikes(store));
  N.remember(store, input, r);
  console.log(JSON.stringify(input), '->', r.ok ? 'accepted' : `level ${resp.level}: ${resp.text}`);
}
console.log('rejected kept:', N.rejected(store).map(x => x.name).join(', '));
process.exit(fail ? 1 : 0);
