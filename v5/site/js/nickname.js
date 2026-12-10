// 取名校验：前端规则 + 拒绝时的三级反应。名单在 data/name-rules.json。
// 本地规则通过后，再交给后端模型复核谐音、变体这类名单抓不到的（见 docs/v5-nickname.md）。
(function (root) {
  'use strict';

  const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's' };
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz',
    'qazwsxedcrfvtgbyhnujmikolp', '1qaz2wsx3edc4rfv5tgb', '147258369', '159357', '0987654321'];
  const ROWS_ALL = ROWS.concat(ROWS.map(r => [...r].reverse().join('')));
  const INTERJ = /^[哈嘿呵嘻啊嗯哦呀噢额呃嘤]+$/;
  const STRIKE_KEY = 'ww_name_strikes';
  const REJECT_KEY = 'ww_name_rejected';

  // 统一写法：全角转半角、小写、去零宽字符、去空白、标点和符号。
  function norm(s) {
    return String(s).normalize('NFKC').toLowerCase()
      .replace(/[​-‏⁠﻿]/g, '')
      .replace(/[\s\p{P}\p{S}]/gu, '');
  }
  const deleet = s => s.replace(/[0134578@$]/g, c => LEET[c]);
  const isLatin = s => /^[a-z0-9]+$/.test(s);
  const cjkLen = s => (s.match(/\p{Script=Han}/gu) || []).length;

  function compile(rules) {
    const L = rules.lists, C = {};
    const set = a => new Set((a || []).map(norm).filter(Boolean));
    const arr = a => (a || []).map(norm).filter(Boolean);
    for (const k of ['profanity', 'sexual', 'hate_violence', 'political', 'impersonation', 'joke', 'meme']) {
      C[k] = L[k] ? { contains: arr(L[k].contains), exact: set(L[k].exact) } : { contains: [], exact: new Set() };
    }
    // 人名：短的只整名匹配（"成龙"不该挡"望子成龙"），长的也查包含（"周杰伦的粉丝"）。
    for (const k of ['celebrity', 'fictional', 'vtuber', 'ai']) {
      const names = arr(L[k].names);
      C[k] = {
        exact: new Set(names),
        contains: names.filter(n => cjkLen(n) >= 3 || (isLatin(n) && n.length >= 6)),
      };
    }
    C.placeholder = { exact: set(L.placeholder.exact), contains: [] };
    C.cast = { host: set(rules.cast.host), viewers: set(rules.cast.viewers), zaima: set(rules.cast.zaima) };
    return { rules, C };
  }

  const ORDER = ['profanity', 'sexual', 'hate_violence', 'political', 'impersonation', 'meme',
    'celebrity', 'fictional', 'vtuber', 'ai', 'placeholder', 'joke'];
  const GROUP = {
    profanity: 'offensive', sexual: 'offensive', hate_violence: 'offensive', political: 'offensive',
    impersonation: 'impersonation',
    celebrity: 'taken', fictional: 'taken', vtuber: 'taken', ai: 'taken', host: 'taken', viewers: 'taken', zaima: 'taken',
    placeholder: 'fake', joke: 'fake', junk: 'fake', meme: 'fake',
  };

  function hit(list, n) {
    if (list.exact.has(n)) return true;
    return list.contains.some(w => n.includes(w));
  }

  function looksLikeJunk(n, raw) {
    if (/^\d+$/.test(n)) return 'digits';
    if (isLatin(n) && n.length < 2) return 'too_short';
    if (/(.)\1\1/u.test(n)) return 'repeat';
    if (/^(.{1,2})\1{2,}$/u.test(n)) return 'pattern';
    if (INTERJ.test(n)) return 'interjection';
    if (isLatin(n)) {
      if (n.length >= 3 && ROWS_ALL.some(r => r.includes(n))) return 'keyboard';
      for (const r of ROWS_ALL) for (let i = 0; i + 5 <= r.length; i++) if (n.includes(r.slice(i, i + 5))) return 'keyboard';
      if (n.length >= 5 && !/[aeiouy]/.test(n)) return 'no_vowel';
      // 字母段和数字段各自都是键盘序列：abc123、qwe789
      const segs = n.match(/[a-z]+|\d+/g);
      if (segs.length > 1 && segs.every(s => s.length >= 3 && ROWS_ALL.some(r => r.includes(s)))) return 'keyboard';
    }
    return null;
  }

  // 返回 {ok, category, group, why}。category 决定眼睛说哪句；group 决定第一次的普通提示。
  function check(compiled, input) {
    const raw = String(input || '').trim();
    if (!raw) return { ok: false, category: 'empty', silent: true };
    if ([...raw].length > compiled.rules.maxLen) return { ok: false, category: 'too_long', mundane: true };
    if (/https?:|www\.|\.com|\.cn|<|>|@.+\./i.test(raw)) return { ok: false, category: 'format', mundane: true };
    const n = norm(raw);
    // 表情、控制字符、零宽字符：有正常字就当格式问题，只有这些就当乱填。普通标点允许（Neko! 这种）。
    if (/[\p{Extended_Pictographic}\p{Cc}\p{Cf}\p{Co}]/u.test(raw)) {
      return n && /[\p{L}\p{N}]/u.test(n) ? { ok: false, category: 'format', mundane: true }
        : { ok: false, category: 'junk', group: 'fake', why: 'symbols' };
    }
    if (!n) return { ok: false, category: 'junk', group: 'fake', why: 'symbols' };

    const { C } = compiled;
    for (const k of ['host', 'viewers', 'zaima']) if (C.cast[k].has(n)) return { ok: false, category: k, group: GROUP[k] };
    // 名字里带着她的名字或「在吗」（「雾雾在吗」「在吗在吗」）：不是名字，是在冒充
    for (const k of ['host', 'zaima']) for (const w of C.cast[k]) if (w.length >= 2 && n.includes(w)) return { ok: false, category: k, group: GROUP[k] };
    // 一句话不是名字：问句（「你在吗」「在干嘛呢」）、带问号的
    if (/[?？]/.test(raw) || /(吗|呢|么|嘛)$/.test(n) || /(在不在|在干嘛|干嘛呢|是谁|你好|晚上好|早上好)/.test(n)) return { ok: false, category: 'junk', group: 'fake', why: 'sentence' };
    const forms = isLatin(n) ? [n, deleet(n)] : [n];
    for (const k of ORDER) for (const f of forms) if (hit(C[k], f)) return { ok: false, category: k, group: GROUP[k] };
    const j = looksLikeJunk(n, raw);
    if (j) return { ok: false, category: 'junk', group: 'fake', why: j };
    return { ok: true, name: raw };
  }

  // 本地规则过了以后，每个名字都交给后端模型再判一次：谐音、变体、名单里没有的人和梗。
  // 后端返回 {verdict:'ok'|'reject', category, confidence, reading, looks_real}；超时或出错就放行。
  async function verify(compiled, input, opts = {}) {
    const local = check(compiled, input);
    if (!local.ok) return local;
    const endpoint = opts.endpoint || '/api/name';
    const timeoutMs = opts.timeoutMs || 4000;
    const doFetch = opts.fetch || (typeof fetch !== 'undefined' ? fetch : null);
    if (!doFetch) return local;
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl && setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await doFetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: local.name }), signal: ctl && ctl.signal,
      });
      const j = await r.json();
      if (j && j.verdict === 'reject' && (j.confidence || 0) >= 0.7 && GROUP[j.category]) {
        return { ok: false, category: j.category, group: GROUP[j.category], why: 'model' };
      }
      return Object.assign({}, local, { reading: j && j.reading, looksReal: !!(j && j.looks_real) });
    } catch (e) {
      return local;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // 拒绝后的反应。strikes 是这次之前累计被拒的次数（跨刷新保留）。
  // level 1：网站普通提示；level 2：她的口气；level 3：眼睛。
  function respond(compiled, result, strikes) {
    const L = compiled.rules.lines;
    if (result.silent) return null;
    if (result.mundane) return { level: 0, text: L[result.category] };
    const level = Math.min(3, strikes + 1);
    if (level === 1) return { level, text: L.level1[result.group] };
    if (level === 2) return { level, text: L.level2 };
    return { level, text: L.eye[result.category] || L.eye.junk };
  }

  // 被拒的次数和名字都留在本地，后面的剧情会用到（她会打出你试过的名字）。
  function strikes(store) {
    return parseInt((store && store.getItem(STRIKE_KEY)) || '0', 10) || 0;
  }
  function remember(store, raw, result) {
    if (!store || result.ok || result.silent || result.mundane) return;
    store.setItem(STRIKE_KEY, String(strikes(store) + 1));
    let list = [];
    try { list = JSON.parse(store.getItem(REJECT_KEY) || '[]'); } catch (e) { list = []; }
    list.push({ name: String(raw).trim().slice(0, 24), category: result.category, at: Date.now() });
    store.setItem(REJECT_KEY, JSON.stringify(list.slice(-20)));
  }
  function rejected(store) {
    try { return JSON.parse((store && store.getItem(REJECT_KEY)) || '[]'); } catch (e) { return []; }
  }

  // 弹幕里的抽象梗 / 串子话（和取名共用 name-rules.json 的 meme 名单）
  function meme(compiled, text) {
    const C = compiled && compiled.C; if (!C || !C.meme) return false;
    const n = norm(text); if (!n) return false;
    return C.meme.exact.has(n) || C.meme.contains.some((w) => n.includes(w));
  }

  const api = { norm, compile, check, verify, respond, strikes, remember, rejected, meme };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (root.WW = root.WW || {}).nickname = api;
})(typeof window !== 'undefined' ? window : globalThis);
