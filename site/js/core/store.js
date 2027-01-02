// 本地存储，统一加前缀 momo:。值都是 JSON。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const P = 'momo:';
  // 管理员模式（?dev 跳段、?at= 跳节点）的进度只留在这个标签页里：截图次数、名字、存档都不和正常游玩混在一起
  if (/[?&](dev\b|at=)/.test(root.location.search)) Object.defineProperty(root, 'localStorage', { value: root.sessionStorage });
  let ls = null;
  try { ls = root.localStorage; ls.setItem(P + '_t', '1'); ls.removeItem(P + '_t'); } catch (e) { ls = null; }
  const mem = new Map();
  // 「清除本站观看记录」：resetAll 带着 ?fresh=1 重新打开。别的模块还没加载，这里先把本站存的一切抹干净，再把参数去掉
  const wipeAll = () => {
    ls?.removeItem('nengmao.recent');
    ls?.removeItem('nengmao.watchedAt');
    try { if (ls) for (let i = ls.length - 1; i >= 0; i--) { const k = ls.key(i); if (k && /^(ww[._]|momo[:_])/.test(k)) ls.removeItem(k); } } catch (e) { /* ignore */ }
    try { const ss = root.sessionStorage; for (let i = ss.length - 1; i >= 0; i--) { const k = ss.key(i); if (k && /^(ww[._]|momo[:_])/.test(k)) ss.removeItem(k); } } catch (e) { /* ignore */ }
    try { root.document.cookie = 'ww_s=; path=/; max-age=0'; } catch (e) { /* ignore */ }
  };
  try {
    const u = new URL(root.location.href);
    if (u.searchParams.has('fresh')) { wipeAll(); u.searchParams.delete('fresh'); root.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); }
  } catch (e) { /* ignore */ }
  // 换档在新文档里完成。旧页面的 pagehide 仍会保存离开时间，它不能盖掉选中的档。
  const shared = new Set(['momo:save_slots', 'momo:active_slot', 'momo:ui.music', 'momo:ui.rain', 'momo:ui.lookSpeed', 'momo:ui.safe', 'momo:ui.bell', 'momo:ui.bellAsked', 'momo:ui.platformMuted',
    'momo_sid', 'momo_session_taints']);
  const runKey = k => /^(ww[._]|momo[:_])/.test(k) && !shared.has(k);
  const ss = root.sessionStorage;
  const resume = /^(new|load):([0-5])$/.exec(ss.getItem('resume-story'));
  if (resume) {
    const [, mode, index] = resume;
    const slot = JSON.parse(ls.getItem('momo:save_slots'))[index];
    const snapshot = slot.storageSnap;
    const run = JSON.parse(snapshot.momo_run_state);
    run.activeSlot = slot.slot;
    for (const key of Object.keys(ls)) if (runKey(key)) ls.removeItem(key);
    for (const [key, value] of Object.entries(snapshot)) {
      if (runKey(key)) ls.setItem(key, value);
    }
    ls.setItem('momo_run_state', JSON.stringify(run));
    ls.setItem('momo:active_slot', index);
    ls.setItem('momo:liveSession', JSON.stringify(slot.sid));
    ss.setItem('momo_sid', slot.sid);
    ss.removeItem('broadcast-over');
    if (mode === 'new') {
      ss.removeItem('momo_session_taints');
      for (const key of Object.keys(ss)) {
        if (/^momo:(haunt:|yinqi:|followLive$)/.test(key)) ss.removeItem(key);
      }
    }
    ss.setItem('resume-story', '1');
  }
  let locked = false;     // 清除之后、页面走之前：谁也别再往里写（不然内存里的进度会在 pagehide 时写回去）
  WW.store = {
    get(k, def = null) {
      try { const v = ls ? ls.getItem(P + k) : mem.get(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set(k, v) { if (locked) return; const s = JSON.stringify(v); if (ls) { try { ls.setItem(P + k, s); } catch (e) { mem.set(k, s); } } else mem.set(k, s); },
    del(k) { if (ls) ls.removeItem(P + k); mem.delete(k); },
    clear() {
      if (ls) { for (let i = ls.length - 1; i >= 0; i--) { const k = ls.key(i); if (k && k.startsWith(P)) ls.removeItem(k); } }
      mem.clear();
    },
    snapshot() {
      return Object.fromEntries(Object.keys(ls).filter(runKey).map(k => [k, ls.getItem(k)]));
    },
    raw: () => ls,
    lock() { locked = true; },
    wipeAll,
  };
})(window);
