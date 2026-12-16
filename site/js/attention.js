// 玩家注意力（WW.attention）：玩家此刻在页面哪一块、鼠标在哪、在不在打字、刚发了什么、删掉了什么没发的话，
// 以及这一局主动推进了多少次，由此得出「侵入等级」。只读页面本身，不拦输入、不改字、不替玩家发消息。
//
// 区域 region：stream 直播画面 | public 公屏 | dm 私聊（to：和谁）| qbox 提问箱 | vod 回放 | board 亲密度榜 | page 其他
// 事件（WW.bus）：
//   attention:region  {region, to, prev}          玩家换了地方（正在打字时按输入框算，否则按鼠标算）
//   attention:pointer {x, y, region, to}          鼠标位置（客户区像素，约 10 次每秒）
//   attention:typing  {on, channel, to}           开始打字 / 停手 1.8 秒
//   attention:key     {channel, to, key}          每次按键（输入法组字中的按键也算）
//   attention:sent    {channel, to, text}         刚发出去的一句：public | dm | qbox
//   attention:dropped {channel, to, text}         写了又整段删掉、没发出去的草稿（删之前最长的那一版）
//   attention:level   {level, by}                 侵入等级升了
// 侵入等级：Monet 视图里的 advances（Mogents 按 Monet 记录数出的玩家推进次数）每多一次，第二到第四幕里升一级。
// 只升不降，按会话号存在本地，刷新和读档以后接着原来的等级；第一次见到某个会话时，以当时的次数为起点。
(function (root) {
  'use strict';
  const WW = root.WW;
  const doc = root.document;
  const bus = WW.bus;
  const IDLE_MS = 1800;

  const S = {
    pointer: { x: -1, y: -1, at: 0, el: null },
    pointerRegion: { region: 'page', to: null },
    focusRegion: null,
    region: { region: 'page', to: null },
    typing: null,              // {channel, to, since, keys}
    keyAt: 0,
    drafts: new Map(),         // channel|to -> {value, peak}
    lastSent: null,
    lastDropped: null,
    sid: null, advances: 0, level: 0,
  };

  function dmContact() {
    return doc.querySelector('#chat .dm-contact.is-on')?.firstChild?.parentElement?.textContent.trim().replace(/\s+/g, '') || null;
  }
  function chatRegion() {
    const tab = WW.ui.chat.tab();
    if (tab === 'dm') return { region: 'dm', to: dmContact() };
    if (tab === 'intimacy') return { region: 'board', to: null };
    return { region: 'public', to: null };
  }
  function regionOf(el) {
    if (!el || !el.closest) return { region: 'page', to: null };
    if (el.closest('.dlg-vod, #sec-vods')) return { region: 'vod', to: null };
    if (el.closest('.dlg-qbox, #sec-qbox, #qbox-orb')) return { region: 'qbox', to: null };
    if (el.closest('#chat')) return chatRegion();
    if (el.closest('#player')) return { region: 'stream', to: null };
    return { region: 'page', to: null };
  }
  const same = (a, b) => a && b && a.region === b.region && a.to === b.to;

  function refresh() {
    const next = S.typing && S.focusRegion ? S.focusRegion : S.pointerRegion;
    if (same(next, S.region)) return;
    const prev = S.region;
    S.region = { ...next };
    bus.emit('attention:region', { region: next.region, to: next.to, prev: prev.region });
  }

  // ---------------------------------------------------------------- 鼠标
  let pointerEmitAt = 0;
  root.addEventListener('pointermove', (e) => {
    S.pointer = { x: e.clientX, y: e.clientY, at: performance.now(), el: e.target };
    S.pointerRegion = regionOf(e.target);
    refresh();
    if (S.pointer.at - pointerEmitAt < 100) return;
    pointerEmitAt = S.pointer.at;
    bus.emit('attention:pointer', { x: e.clientX, y: e.clientY, ...S.pointerRegion });
  }, { passive: true, capture: true });
  // 换了私聊对象、切了公屏/私聊标签，鼠标没动也算换了地方
  bus.on('ui:chatTab', () => {
    if (S.pointer.el) S.pointerRegion = regionOf(S.pointer.el);
    if (S.focusRegion && S.focusRegion.region !== 'qbox') S.focusRegion = chatRegion();
    refresh();
  });
  doc.addEventListener('click', (e) => {
    if (!e.target.closest?.('#chat .dm-contact')) return;
    setTimeout(() => bus.emit('ui:chatTab', { tab: WW.ui.chat.tab() }), 0);
  }, true);

  // ---------------------------------------------------------------- 打字
  function fieldOf(el) {
    if (!el || !el.matches || !el.matches('input, textarea')) return null;
    if (el.closest('.dlg-qbox')) return { region: 'qbox', to: null };
    if (el.closest('#chat')) return chatRegion();
    return null;
  }
  doc.addEventListener('focusin', (e) => {
    const f = fieldOf(e.target);
    if (!f) return;
    S.focusRegion = f;
    refresh();
  }, true);
  let idleT = 0;
  doc.addEventListener('keydown', (e) => {
    const f = fieldOf(e.target);
    if (!f || ['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'CapsLock', 'Escape'].includes(e.key)) return;
    S.focusRegion = f;
    S.keyAt = performance.now();
    if (!S.typing || !same(S.typing, f)) {
      if (S.typing) bus.emit('attention:typing', { on: false, channel: S.typing.region, to: S.typing.to });
      S.typing = { ...f, since: S.keyAt, keys: 0 };
      bus.emit('attention:typing', { on: true, channel: f.region, to: f.to });
    }
    S.typing.keys++;
    refresh();
    bus.emit('attention:key', { channel: f.region, to: f.to, key: e.key });
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const t = S.typing;
      S.typing = null;
      bus.emit('attention:typing', { on: false, channel: t.region, to: t.to });
      refresh();
    }, IDLE_MS);
  }, true);

  // 草稿：从有字到被清空、而且不是刚发出去的，就是删掉了没发的话
  doc.addEventListener('input', (e) => {
    const f = fieldOf(e.target);
    if (!f) return;
    const key = f.region + '|' + (f.to || '');
    const value = e.target.value;
    const d = S.drafts.get(key) || { value: '', peak: '' };
    if (value.trim()) {
      d.value = value;
      if ([...value].length >= [...d.peak].length) d.peak = value;
    } else if (d.peak.trim()) {
      S.lastDropped = { channel: f.region, to: f.to, text: d.peak, at: Date.now() };
      bus.emit('attention:dropped', { channel: f.region, to: f.to, text: d.peak });
      d.value = d.peak = '';
    }
    S.drafts.set(key, d);
  }, true);
  function sent(channel, to, text) {
    S.drafts.delete(channel + '|' + (to || ''));
    S.lastSent = { channel, to: to || null, text, at: Date.now() };
    bus.emit('attention:sent', { channel, to: to || null, text });
  }
  bus.on('chat:send', ({ text }) => sent('public', null, text));
  bus.on('dm:send', ({ to, text }) => sent('dm', to, text));
  bus.on('qbox:submit', ({ text }) => sent('qbox', null, text));

  // ---------------------------------------------------------------- 侵入等级
  const storeKey = (sid) => 'attention:' + sid;
  bus.on('story:sync', (s) => {
    const sid = WW.api.getSid();
    if (sid !== S.sid) {
      const saved = WW.store.get(storeKey(sid));
      S.sid = sid;
      S.level = saved ? saved.level : 0;
      S.advances = saved ? saved.advances : s.advances;
    }
    const by = s.advances - S.advances;
    S.advances = s.advances;
    if (by > 0 && ['II', 'III', 'IV'].includes(s.act)) {
      S.level += by;
      bus.emit('attention:level', { level: S.level, by });
    }
    WW.store.set(storeKey(sid), { level: S.level, advances: S.advances });
  });

  // ---------------------------------------------------------------- 查询
  function rectOf(region, to) {
    let el = null;
    if (region === 'dm') el = (S.typing && doc.querySelector('#chat .ci-box')) || doc.querySelector('#chat .dm-panel');
    else if (region === 'public' || region === 'board') el = (S.typing && doc.querySelector('#chat .ci-box')) || doc.getElementById('chat');
    else if (region === 'qbox') el = doc.querySelector('.dlg-qbox textarea') || doc.querySelector('.dlg-qbox') || doc.getElementById('qbox-orb');
    else if (region === 'vod') el = doc.querySelector('.dlg-vod') || doc.getElementById('sec-vods');
    else if (region === 'stream') el = doc.getElementById('player');
    return el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
  }
  // 玩家此刻注意力所在的那一点（客户区像素）：打字时是输入框，否则是鼠标所在的那一块；直播画面里就是鼠标本身
  function spot() {
    const r = S.region;
    if (r.region === 'stream' && S.pointer.x >= 0) return { x: S.pointer.x, y: S.pointer.y, ...r };
    const box = rectOf(r.region, r.to);
    if (box) return { x: box.left + box.width / 2, y: box.top + box.height / 2, ...r };
    if (S.pointer.x >= 0) return { x: S.pointer.x, y: S.pointer.y, ...r };
    return null;
  }
  WW.attention = {
    now: () => ({
      region: S.region.region, to: S.region.to,
      pointer: { x: S.pointer.x, y: S.pointer.y },
      typing: S.typing ? { channel: S.typing.region, to: S.typing.to, keys: S.typing.keys, since: S.typing.since } : null,
      keyAt: S.keyAt, lastSent: S.lastSent, lastDropped: S.lastDropped,
      level: S.level, advances: S.advances,
    }),
    level: () => S.level,
    region: () => ({ ...S.region }),
    typing: () => !!S.typing,
    idleMs: () => performance.now() - S.keyAt,
    spot,
    rectOf,
    regionAt: (x, y) => regionOf(doc.elementFromPoint(x, y)),
  };
})(window);
