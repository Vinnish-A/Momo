// 「她像你」引擎（v5-design §六）。
// 1. analyze(text)：每条玩家弹幕都记下来：句末标点、笑法、语气词、口头禅、句长、空格、表情、原文。
// 2. like(text)：第四段起，把她的话改成玩家的口气：标点、笑、语气词、句长。内容不动。
// 只存在本地（WW.store），不上传。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const KEY = 'style';

  const PARTICLES = ['呢', '啊', '吧', '哦', '嘛', '捏', '欸', '呀', '啦', '哈', '噢', '诶', '咯', '喔'];
  const LAUGH_RE = /(哈{2,}|h{3,}|233+|笑死|hhh+|w{1,}(?![a-z])|嘿嘿|嘻嘻|hiahia|xswl|草)/i;
  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|[（(][^)）]{1,6}[)）]|[QqTt][_wW][QqTt]|orz|[:;][)(DPp]/u;
  const END_PUNCT = { '。': 'period', '！': 'bang', '!': 'bang', '～': 'tilde', '~': 'tilde', '？': 'q', '?': 'q', '…': 'dots', '.': 'dots3' };

  function blank() {
    return {
      n: 0, lines: [], first: null, last: null,
      ends: { period: 0, bang: 0, tilde: 0, dots: 0, dots3: 0, none: 0, q: 0 },
      laughs: {}, particles: {}, words: {}, lenSum: 0, spaces: 0, emoji: 0, commas: 0, halfComma: 0,
    };
  }
  function load() { return Object.assign(blank(), WW.store?.get(KEY) || {}); }
  function save(p) { WW.store?.set(KEY, p); }

  // 句末看最后一个有意义的字符
  function endingOf(t) {
    const s = t.trim();
    if (/……$|…$/.test(s)) return 'dots';
    if (/\.\.\.?$/.test(s)) return 'dots3';
    const c = s.slice(-1);
    return END_PUNCT[c] || 'none';
  }
  function laughOf(t) {
    const m = t.match(LAUGH_RE);
    if (!m) return null;
    let k = m[0];
    if (/^哈+$/.test(k)) k = '哈'.repeat(Math.min(8, k.length));
    else if (/^h+$/i.test(k)) k = 'h'.repeat(Math.min(8, k.length));
    else if (/^w+$/i.test(k)) k = 'w'.repeat(Math.min(5, k.length));
    return k.toLowerCase() === k ? k : k.toLowerCase();
  }
  // 句尾语气词：最后一个汉字（去掉标点、笑声后）
  function particleOf(t) {
    const s = t.replace(LAUGH_RE, '').replace(/[\s。！!？?～~…\.，,、]+$/g, '');
    const c = s.slice(-1);
    return PARTICLES.includes(c) ? c : null;
  }
  // 粗略的"口头禅"：2–4 字的片段，出现两次以上
  function grams(t) {
    const s = t.replace(LAUGH_RE, ' ').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, ' ');
    const out = new Set();
    for (const seg of s.split(/\s+/)) {
      for (let L = 2; L <= 4; L++) for (let i = 0; i + L <= seg.length; i++) {
        const g = seg.slice(i, i + L);
        if (/^[\u4e00-\u9fa5]+$/.test(g) || /^[a-zA-Z]{3,}$/.test(g)) out.add(g);
      }
    }
    return out;
  }
  // 同一句话每次改写结果一样：用文字本身做种子
  function hash01(t) { let h = 2166136261; for (const c of t) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

  function analyze(text) {
    const t = String(text || '').trim();
    if (!t) return load();
    const p = load();
    p.n += 1;
    p.lines.push(t); if (p.lines.length > 60) p.lines.shift();
    if (!p.first) p.first = t;
    p.last = t;
    p.ends[endingOf(t)] += 1;
    const l = laughOf(t); if (l) p.laughs[l] = (p.laughs[l] || 0) + 1;
    const pa = particleOf(t); if (pa) p.particles[pa] = (p.particles[pa] || 0) + 1;
    for (const g of grams(t)) p.words[g] = (p.words[g] || 0) + 1;
    p.lenSum += [...t].length;
    if (/[一-龥]\s+[一-龥]/.test(t)) p.spaces += 1;
    if (EMOJI_RE.test(t)) p.emoji += 1;
    if (/，/.test(t)) p.commas += 1;
    if (/[一-龥],/.test(t)) p.halfComma += 1;
    // 只留出现过两次以上的片段，免得越存越大
    if (p.n % 5 === 0) for (const k of Object.keys(p.words)) if (p.words[k] < 2 && p.n > 10) delete p.words[k];
    save(p);
    return p;
  }

  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0];

  // 汇总成"口气"
  function profile() {
    const p = load();
    if (!p.n) return null;
    const ends = Object.entries(p.ends).filter(([k]) => k !== 'q').sort((a, b) => b[1] - a[1]);
    const end = ends[0][1] ? ends[0][0] : 'none';
    const laugh = top(p.laughs);
    const part = top(p.particles);
    // 口头禅：出现两次以上、不是纯虚词的片段，取最长、最常见的几个
    const catch_ = Object.entries(p.words)
      .filter(([w, c]) => c >= 2 && !/^(我们|你们|什么|这个|那个|就是|一下|可以|没有|不是|然后)$/.test(w))
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
      .map(([w]) => w);
    // 去掉被更长口头禅包含的短片段
    const catchphrases = catch_.filter((w, i) => !catch_.slice(0, i).some((x) => x.includes(w))).slice(0, 4);
    return {
      n: p.n,
      end,                                   // period / bang / tilde / dots / dots3 / none
      laugh: laugh ? laugh[0] : null,        // 哈哈哈哈 / hhh / w / 233 / 笑死 …
      particle: part ? part[0] : null,
      particleRate: part ? part[1] / p.n : 0,
      laughRate: laugh ? laugh[1] / p.n : 0,
      avgLen: Math.max(2, Math.round(p.lenSum / p.n)),
      spaces: p.spaces / p.n > 0.3,
      emoji: p.emoji / p.n > 0.3,
      halfComma: p.halfComma > p.commas,
      catchphrases,
      first: p.first, last: p.last, lines: p.lines.slice(),
    };
  }

  const END_STR = { period: '。', bang: '！', tilde: '', dots: '……', dots3: '...', none: '' };

  // 把她的一句话改成玩家的口气。内容是模型或剧本给的，只改形式。
  function like(text, prof) {
    const P = prof || profile();
    let s = String(text || '').trim();
    if (!P || !s) return s;
    const r = hash01(s);
    // 2. 去掉她自己的句尾标点和「（小声）」
    s = s.replace(/（小声）/g, '').replace(/[。！!～~…\.]+$/g, '').trim();
    // 1. 她的笑换成你的笑。w、233 这类放句尾；哈哈、hhh 留在原位
    if (P.laugh && /(哈{2,}|h{3,}|嘿嘿|嘻嘻)/i.test(s)) {
      if (/^(w+|233+|笑死|草)$/i.test(P.laugh)) s = s.replace(/(哈{2,}|h{3,}|嘿嘿|嘻嘻)[，,\s]*/gi, '').trim() + P.laugh;
      else s = s.replace(/(哈{2,}|h{3,}|嘿嘿|嘻嘻)/gi, P.laugh);
    }
    const isQ = /[？?]$/.test(s);
    // 3. 句长：比你平时长太多，只在逗号处断，留前面的分句
    const max = Math.max(P.avgLen + 5, Math.round(P.avgLen * 1.7));
    if ([...s].length > max && /[，,]/.test(s) && !isQ) {
      const parts = s.split(/[，,]/); let keep = parts[0];
      for (let i = 1; i < parts.length && [...(keep + '，' + parts[i])].length <= max; i++) keep += '，' + parts[i];
      if ([...keep].length >= 4) s = keep.trim();
    }
    // 4. 句尾语气词：按你用语气词的频率加，不是每句都加；句尾已经是笑声或问句就不加
    const endsLaugh = P.laugh && s.endsWith(P.laugh);
    if (P.particle && !isQ && !endsLaugh && [...s].length >= 3 && r < Math.min(0.85, P.particleRate + 0.2)) {
      s = s.replace(/[呢啊吧哦嘛捏欸呀啦噢诶咯喔]$/, '');
      if (!/谢谢$|好的$|嗯+$|好耶$/.test(s)) s += P.particle;
    }
    // 5. 逗号：你用空格，她也用空格（数字两边的空格不算）；你用半角逗号，她也用
    if (P.spaces) s = s.replace(/[，,]\s*/g, ' ');
    else if (P.halfComma) s = s.replace(/，/g, ',');
    // 6. 句末标点
    if (!isQ) { if (!(endsLaugh && P.end === 'none')) s += END_STR[P.end] ?? ''; }
    else if (P.end === 'none') s = s.replace(/[？?]$/, '？');
    return s;
  }

  // 自检：给几条弹幕，看改写结果（开发用，控制台 WW.style.selftest()）
  function selftest() {
    const p = blank();
    const lines = ['哈哈哈哈主播好可爱', '我也在写作业呢', '好困啊 不想写了', '哈哈哈哈好吧'];
    const old = WW.store?.get(KEY); WW.store?.set(KEY, p);
    lines.forEach(analyze);
    const prof = profile();
    const out = ['嗯嗯，在写数学第3套', '哈哈谢谢', '刚去倒水了（小声）', '你也歇会儿？'].map((x) => like(x, prof));
    WW.store?.set(KEY, old);
    return { prof, out };
  }

  WW.style = { analyze, profile, like, selftest, reset: () => save(blank()) };
})(window);
