const fs = require('fs');
const N = require('/mnt/f/monika/v5/site/js/nickname.js');
const C = N.compile(JSON.parse(fs.readFileSync('/mnt/f/monika/v5/site/data/name-rules.json', 'utf8')));
const fake = reply => async () => ({ json: async () => reply });
const slow = async (u, o) => new Promise((res, rej) => o.signal.addEventListener('abort', () => rej(new Error('abort'))));
(async () => {
  const a = await N.verify(C, '菜虚鲲', { fetch: fake({ verdict: 'reject', category: 'celebrity', confidence: 0.92 }) });
  const b = await N.verify(C, '林晓雨', { fetch: fake({ verdict: 'ok', reading: 'lin xiao yu', looks_real: true }) });
  const c = await N.verify(C, '沙碧', { fetch: fake({ verdict: 'reject', category: 'profanity', confidence: 0.5 }) });
  const d = await N.verify(C, '林小鹿', { fetch: slow, timeoutMs: 300 });
  const e = await N.verify(C, 'asdf', { fetch: () => { throw new Error('should not call'); } });
  console.log('model rejects homophone :', a.ok, a.category, a.why);
  console.log('model ok + reading      :', b.ok, b.reading, b.looksReal);
  console.log('low confidence -> pass  :', c.ok);
  console.log('timeout -> pass         :', d.ok);
  console.log('local reject, no call   :', e.ok, e.category);
  const pass = !a.ok && a.category === 'celebrity' && b.ok && b.reading && c.ok && d.ok && !e.ok;
  console.log(pass ? 'verify: all pass' : 'verify: FAIL'); process.exit(pass ? 0 : 1);
})();
