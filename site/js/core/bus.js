// 极小的事件总线：WW.bus.on / off / emit。所有模块之间只通过它和 WW.* 接口说话。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const map = new Map();
  WW.bus = {
    on(evt, fn) { if (!map.has(evt)) map.set(evt, new Set()); map.get(evt).add(fn); return () => this.off(evt, fn); },
    off(evt, fn) { map.get(evt)?.delete(fn); },
    once(evt, fn) { const off = this.on(evt, (p) => { off(); fn(p); }); return off; },
    emit(evt, payload) {
      for (const fn of [...(map.get(evt) || [])]) { try { fn(payload); } catch (e) { console.error('[bus]', evt, e); } }
      for (const fn of [...(map.get('*') || [])]) { try { fn(evt, payload); } catch (e) { /* ignore */ } }
    },
  };
})(window);
