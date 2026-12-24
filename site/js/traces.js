// 单独存放，绝不合入剧情快照和事件载荷。只有 composed() 那几件事随他发出的那句交给后端，供她当面说破一件，说完就丢。
(function ({ WW }) {
  const D = WW.director, B = WW.bus;
  const data = () => WW.store.get('traces', {
    away: [], deleted: [], dm: [], gaps: [], punctuation: [], waits: [], lines: [],
  });
  const save = t => WW.store.set('traces', t);
  const add = (list, item, limit = 100) => {
    list.push(item);
    if (list.length > limit) list.shift();
  };
  // 只拦身份本身：号码、邮箱、账号、自报的真名和住址。提到「学校」「密码」「自习室」照常用。
  function safe(s) {
    const v = s.normalize('NFKC').replace(/[\s\p{Cf}]/gu, '');
    return !!v
      && !/[\w.+-]+@[\w-]+\.\w|(?:\d[-—]?){7}|[零〇一二三四五六七八九幺]{7}/.test(v)
      && !/(?:微信|QQ|手机|电话|身份证|学号|账号)号?(?:是|[:：])?[a-z\d_-]{5}/i.test(v)
      && !/我(?:的?真名|的?名字|叫|姓)(?:是|叫)?(?!什么|啥|你|他|她|不)[\u4e00-\u9fff]{1,4}(?:$|[，。,.!！])/.test(v)
      && !/(?:我住|我家(?:住)?在|地址(?:是|[:：]))(?!哪|这|那)/.test(v)
      && !/我(?:在|是|读|上)[\u4e00-\u9fff]{2,8}(?:大学|学院|中学|小学|[一二三四五六七八九十]中)/.test(v);
  }
  const away = new Map();
  function attention(kind, start) {
    if (start) {
      if (!away.has(kind)) {
        away.set(kind, Date.now());
        B.emit('attention:out',{kind});
      }
      return;
    }
    const at = away.get(kind);
    away.delete(kind);
    if (at) B.emit('attention:in',{kind});
    if (!at || D.st.ended) return;
    const ms = Date.now() - at;
    if (ms < (kind === 'dm' ? 8000 : kind === 'close' ? 0 : 4000)) return;
    const t = data();
    add(t.away, { kind, at, ms }, 500);
    save(t);
  }
  document.addEventListener('visibilitychange', () => attention('tab', document.hidden));
  B.on('vod:open', () => attention('vod', true));
  B.on('vod:close', () => attention('vod', false));
  document.addEventListener('mouseleave', e => {
    if (e.clientY <= 2 && e.clientX > innerWidth - 80) {
      attention('close', true);
      attention('close', false);
    }
  });
  const input = () => WW.ui.chat.inputEl;
  document.addEventListener('focusin', e => attention('dm', e.target === input() && WW.ui.chat.tab() === 'dm'));
  document.addEventListener('focusout', () => attention('dm', false));

  B.on('ui:chatTab', ({ tab }) => attention('dm', tab === 'dm' && document.activeElement === input()));
  B.on('modal:close', ({ kind }) => { if (kind === 'vod' || kind === 'vodPlayer') attention('vod', false); });
  const drafts = new WeakMap();
  // 中文输入法有时只在 compositionend 提交整段文字。
  document.addEventListener('compositionend', e => {
    if (!e.target.matches('.qb-write textarea') && e.target !== input()) return;
    if (WW.climax.running || D.st.ended) return;
    const d = drafts.get(e.target) || { gaps: [], punctuation: [] };
    d.before = e.target.value;
    d.last = performance.now();
    drafts.set(e.target, d);
  }, true);
  document.addEventListener('input', e => {
    const el = e.target, q = el.matches('.qb-write textarea');
    if ((!q && el !== input()) || e.isComposing || D.st.ended || WW.climax.running) return;
    const now = performance.now(), v = el.value;
    const d = drafts.get(el) || { gaps: [], punctuation: [] };
    const dt = now - d.last;
    if (dt >= 10 && dt < 3000 && !e.inputType?.startsWith('delete')) {
      add(/[，。！？,.!?~～…]/.test(e.data || '') ? d.punctuation : d.gaps, dt);
    }
    d.last = now;
    if (!e.inputType?.startsWith('delete')) d.before = v;
    drafts.set(el, d);
    if (v || !e.inputType?.startsWith('delete')) return;
    drafts.delete(el);
    const s = d.before || '';
    if (!safe(s)) return;
    const t = data();
    add(t.deleted, s);
    if (q && [...s.trim()].length >= 4 && !t.answer && s.length > (t.question?.length || 0)) {
      t.question = s;
      if (D.st.stage === 4 && !D.herAway) t.due = Date.now() + 15000 + Math.random() * 18000;
    }
    save(t);
  }, true);

  // 公屏上正在写的这一句：什么时候写起，删过几遍，之前写了又删干净的是哪句。
  // 私聊里写的、灰字替他填的都不算他在公屏打的字。
  const blank = (other = false) => ({ at: 0, value: '', peak: '', cuts: 0, cutting: false, other });
  let making = blank(), dropped = null;
  B.on('ui:chatTab', () => { making = blank(!!WW.ui.chat.inputValue()); });
  B.on('chat:input', ({ value, ghostCompleted, sent }) => {
    if (sent || ghostCompleted || making.other || WW.ui.chat.tab() === 'dm') { making = blank(!!value); return; }
    const m = making;
    if (!value) {
      if ([...m.peak.trim()].length >= 2 && safe(m.peak)) dropped = { text: m.peak.trim(), at: Date.now() };
      making = blank();
      return;
    }
    m.at ||= Date.now();
    if (value.length < m.value.length) {
      if (!m.cutting) { m.cuts++; m.peak = m.value; }
      m.cutting = true;
    } else if (value.length > m.value.length) m.cutting = false;
    if (!m.cutting) m.peak = value;
    m.value = value;
  });
  // 他这句发出去的那一刻，网页真看见的几件事。没有的就是 0 或空。
  function composed(text) {
    const now = Date.now(), secs = ms => Math.round(ms / 1000), recent = at => now - at < 180000;
    const left = data().away.findLast(x => x.kind === 'tab');
    const seen = {
      took: making.at && recent(making.at) ? secs(now - making.at) : 0,
      cuts: making.cuts,
      dropped: dropped && recent(dropped.at) && dropped.text !== text ? dropped.text : '',
      away: left && recent(left.at + left.ms) ? secs(left.ms) : 0,
      lull: WW.ui.chat.pushed ? secs(now - WW.ui.chat.pushed.at) : 0,
    };
    making = blank();
    dropped = null;
    return seen;
  }

  function sent(el, text, to, publicLine) {
    const d = drafts.get(el);
    drafts.delete(el);
    if (!d || el.value.trim() !== text || WW.climax.running || !safe(text)) return;
    const t = data();
    if (to) add(t.dm, { text, to, at: Date.now(), away: !!D.herAway });
    if (D.st.stage <= 4) {
      for (const key of ['gaps', 'punctuation']) d[key].forEach(ms => add(t[key], ms));
      add(t.waits, Math.min(3000, performance.now() - d.last));
      if (publicLine) add(t.lines, text);
    }
    save(t);
  }
  B.on('chat:send', ({ text }) => sent(input(), text, null, true));
  B.on('dm:send', ({ text, to }) => sent(input(), text, to));
  B.on('qbox:submit', ({ text }) => sent(document.querySelector('.qb-write textarea'), text));
  function rhythm(spec) {
    const { gaps, punctuation, waits, lines } = data();
    const round = spec.round;
    const fallback = { phrases: spec.phrases, delay: () => spec.charMs, wait: spec.graceMs };
    if (round > 7 || !waits.length) return fallback;
    const speed = round <= 3 ? 1 : 2;
    const typical = list => list.reduce((sum, n) => sum + n, 0) / list.length;
    const base = gaps.length ? typical(gaps) : 160;
    const hello = lines.find(s => /^(你好|大家好|晚上好|早上好|哈[喽啰罗]|嗨|来了|晚安)[呀啊哇啦哈哦好～~！!。,.， ]*$/.test(s));
    const ending = lines.filter(s => /[。~～]$/.test(s)).map(s => s.at(-1));
    const suffix = ending.length > lines.length / 2 ? ending.at(-1) : '';
    const laugh = lines.some(s => /哈哈/.test(s));
    const phrases = spec.phrases.map(s => {
      if (round === 1 && hello) return hello;
      if (round === 1) s = '新来的？一起写题吧';
      if (round === 2) s = '她在写题，别关页面就行';
      if (round === 3 && laugh) s = '哈哈，' + s;
      return s + suffix;
    });
    return {
      phrases,
      wait: Math.max(180, typical(waits)) / speed,
      delay(next, i) {
        if (!next) return 0;
        const samples = /[，。！？,.!?~～…]/.test(next) && punctuation.length ? punctuation : gaps;
        const ms = samples.length ? samples[(i - 1) % samples.length] : base;
        return Math.max(40, Math.min(ms, 1200)) / speed;
      },
    };
  }
  function received(from, text) {
    if (!['27', '小满', '夜航', '芝士焗饭'].includes(from) || !safe(text)) return;
    const t = data();
    t.incoming ||= [];
    add(t.incoming, { from, text });
    save(t);
  }
  WW.traces = { data, save, rhythm, received, safe, composed };
})(window);
