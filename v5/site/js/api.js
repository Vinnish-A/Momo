// 后端接口。只发：会话 id、拍子类型、指令 key、玩家原文（限长）和少量界面状态。不发提示词。
// 任何失败都返回 null，调用方用预写台词。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const SID_KEY = 'ww5_sid';
  let sid = null, sidPromise = null, healthy = true, failStreak = 0;
  try {
    const saved = root.sessionStorage && root.sessionStorage.getItem(SID_KEY);
    if (saved && /^[A-Za-z0-9_-]{8,48}$/.test(saved)) sid = saved;
  } catch (_) { /* ignore */ }
  let sidHydrated = false;

  async function post(path, body, timeoutMs) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch('./api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) throw new Error('http ' + r.status);
      return r;
    } finally { clearTimeout(timer); }
  }

  async function session() {
    if (sid && sidHydrated) return sid;
    if (!sidPromise) {
      const reqBody = sid ? { sid } : {};
      sidPromise = post('session', reqBody, 3000)
        .then((r) => r.json())
        .then((j) => {
          sid = j.sid || sid;
          sidHydrated = true;
          try { if (sid && root.sessionStorage) root.sessionStorage.setItem(SID_KEY, sid); } catch (_) { /* ignore */ }
          return sid;
        })
        .catch(() => {
          sidPromise = null;
          return sid || null;
        });
    }
    return sidPromise;
  }

  function getSid() {
    if (sid) return sid;
    try {
      const saved = root.sessionStorage && root.sessionStorage.getItem(SID_KEY);
      if (saved) { sid = saved; return sid; }
    } catch (_) { /* ignore */ }
    return '';
  }

  // 一拍：kind = chat | qbox | npc | gift | extra | ambient
  async function turn(kind, key, data = {}, timeoutMs = 7500) {
    if (!healthy && Math.random() < 0.7) return null;       // 后端挂了：少打扰，偶尔再试
    const s = await session();
    if (!s) { markFail(); return null; }
    // 每次都带上玩家本地的钟点和白天/夜里（WW.lightNow），还有他真玩过的小游戏（chat.js 记的事实，排在最前）
    const body = Object.assign({ sid: s, kind, key, clock: { hour: new Date().getHours(), light: WW.lightNow?.() || 'night' } }, data);
    const gf = WW.chat?.gameFacts?.() || [];
    if (gf.length) body.facts = gf.concat(body.facts || []).slice(0, 10);
    try {
      const j = await (await post('turn', body, timeoutMs)).json();
      failStreak = 0; healthy = true;
      return j;
    } catch (e) { markFail(); return null; }
  }
  function markFail() { if (++failStreak >= 3) healthy = false; }

  // 带读音的人声：返回 objectURL 或 null
  async function tts(text, reading, style = 'call') {
    try {
      const r = await post('tts', { text, reading, style }, 42000);
      const b = await r.blob();
      if (!b.size || !/audio/.test(b.type)) return null;
      const u = URL.createObjectURL(b);
      try { WW.audio?.voiceText?.(u, text); } catch (e) { /* 静音时的「AI字幕」用 */ }
      return u;
    } catch (e) { return null; }
  }

  WW.api = { turn, tts, session, getSid, get healthy() { return healthy; } };
})(window);
