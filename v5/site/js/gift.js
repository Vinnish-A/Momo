// 她给观众做的小东西：今日签、三条小计划、便利贴、请你喝一杯、单词卡、打卡章、晚安卡。
// 模型只填参数，这里套模板画出来；模型挂了就用写好的。第四段起不再做（那时候她在做别的事）。
(function (root) {
  const WW = (root.WW = root.WW || {});
  const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
  const clip = (s, n) => [...String(s == null ? '' : s)].slice(0, n).join('');

  const DETECT = [
    ['fortune', /抽(个|一)?签|运势|今日签|求签|占卜/],
    ['plan', /(帮我|给我).{0,4}(计划|安排|规划)|学习计划|怎么安排/],
    ['word', /(教|给|来).{0,3}(个|一个)?单词|背个单词/],
    ['drink', /(请我|给我).{0,3}(喝|来一杯)|喝点什么|推荐.{0,3}喝/],
    ['stamp', /打卡|盖(个)?章|签个到/],
    ['sticky', /(写|贴).{0,3}便利贴|便利贴/],
  ];
  function detect(text) {
    for (const [type, rx] of DETECT) if (rx.test(text || '')) return type;
    return null;
  }

  const FALLBACK = {
    fortune: () => ({ level: pick(['中吉', '小吉', '大吉']), yi: '先写会做的题', ji: '盯着一道题不放' }),
    plan: () => ({ items: ['背 20 个单词', '做两道选择', '歇五分钟'], minutes: [15, 20, 5] }),
    word: () => pick([{ word: 'drizzle', gloss: '毛毛雨', example: 'It drizzled all night.' }, { word: 'linger', gloss: '逗留，徘徊', example: 'The smell of cocoa lingered.' }]),
    drink: () => ({ drink: pick(['热可可', '麦茶', '热牛奶']), sugar: 1 }),
    stamp: () => ({ motif: pick(['猫爪', '雨滴', '台灯']), line: '今天也来了' }),
    sticky: () => ({ text: '先做会的' }),
    goodnight: () => ({ line: '早点睡' }),
  };

  const css = `
.ww-gift{margin:6px 0 2px 40px;max-width:230px;background:#fffaf0;border:1px solid var(--line-2,#d9cab5);border-radius:8px;padding:10px 12px;
  box-shadow:0 1px 0 rgba(96,62,30,.05),0 6px 14px -8px rgba(96,62,30,.35);font:13px/1.55 var(--sans);color:var(--ink,#3b2e25);transform:rotate(-.6deg)}
.ww-gift .h{font:600 12px/1 var(--sans);color:var(--accent-ink,#9a4a27);letter-spacing:.06em;margin-bottom:6px}
.ww-gift .hand{font-family:var(--hand);font-size:18px;line-height:1.35}
.ww-gift .big{font-family:var(--hand);font-size:30px;line-height:1.1;color:#b0412d}
.ww-gift ol{margin:4px 0 0 18px;padding:0}.ww-gift li{margin:2px 0}.ww-gift li em{font-style:normal;color:var(--ink-3,#a08d7c);font-size:12px;margin-left:4px}
.ww-gift .row{display:flex;gap:10px}.ww-gift .row b{font-weight:600;color:var(--ink-2,#6d5a4b);min-width:1.5em}
.ww-gift.sticky{background:var(--sticky,#f7e9a9);border-color:#e8d48a;transform:rotate(1.2deg)}
.ww-gift .stamp{width:64px;height:64px;border:2.5px solid #c0463a;border-radius:50%;display:grid;place-items:center;color:#c0463a;font:600 13px/1.2 var(--sans);
  transform:rotate(-12deg);opacity:.85;margin:2px auto 6px;text-align:center;white-space:pre-line}
.ww-gift .w{font:600 18px/1.2 Georgia,serif;letter-spacing:.02em}.ww-gift .g{color:var(--ink-2,#6d5a4b)}.ww-gift .ex{font:italic 12px/1.4 Georgia,serif;color:var(--ink-3,#a08d7c);margin-top:4px}
.ww-gift .night{background:#2b2a3a;color:#e9e4d8;margin:-10px -12px;padding:14px 12px;border-radius:8px}`;
  function ensureCss() { if (document.getElementById('ww-gift-css')) return; const s = document.createElement('style'); s.id = 'ww-gift-css'; s.textContent = css; document.head.append(s); }

  const H = { fortune: '今日签', plan: '三条小计划', word: '单词卡', drink: '请你喝一杯', stamp: '打卡', sticky: '便利贴', goodnight: '晚安' };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function render(g, name) {
    ensureCss();
    const p = Object.assign({}, FALLBACK[g.type] ? FALLBACK[g.type]() : {}, g.params || {});
    const box = el('div', 'ww-gift' + (g.type === 'sticky' ? ' sticky' : ''));
    if (g.type !== 'goodnight') box.append(el('div', 'h', H[g.type] + (name ? ' · ' + clip(name, 12) : '')));
    switch (g.type) {
      case 'fortune': {
        box.append(el('div', 'big', clip(p.level, 3)));
        const r1 = el('div', 'row'); r1.append(el('b', '', '宜'), el('span', 'hand', clip(p.yi, 10)));
        const r2 = el('div', 'row'); r2.append(el('b', '', '忌'), el('span', 'hand', clip(p.ji, 10)));
        box.append(r1, r2); break;
      }
      case 'plan': {
        const ol = el('ol');
        const items = (Array.isArray(p.items) ? p.items : []).slice(0, 3);
        const mins = Array.isArray(p.minutes) ? p.minutes : [];
        items.forEach((it, i) => { const li = el('li', 'hand', clip(it, 12)); const m = parseInt(mins[i], 10); if (m > 0 && m < 200) li.append(el('em', '', m + ' 分钟')); ol.append(li); });
        box.append(ol); break;
      }
      case 'word': {
        box.append(el('div', 'w', clip(String(p.word || '').replace(/[^A-Za-z\- ]/g, ''), 20)), el('div', 'g', clip(p.gloss, 10)));
        if (p.example) box.append(el('div', 'ex', clip(p.example, 40)));
        break;
      }
      case 'drink': {
        const sugar = Math.max(0, Math.min(3, parseInt(p.sugar, 10) || 0));
        box.append(el('div', 'hand', clip(p.drink, 5) + '，' + (sugar ? '糖 ' + sugar + ' 勺' : '不加糖')));
        break;
      }
      case 'stamp': {
        box.append(el('div', 'stamp', clip(p.motif, 2) + '\n' + WW.clock.fmtDate(new Date())));
        box.append(el('div', 'hand', clip(p.line, 10)));
        break;
      }
      case 'sticky': box.append(el('div', 'hand', clip(p.text, 10))); break;
      case 'goodnight': { const n = el('div', 'night'); n.append(el('div', 'h', '晚安' + (name ? ' · ' + clip(name, 12) : '')), el('div', 'hand', clip(p.line, 12))); box.append(n); break; }
    }
    return box;
  }

  // 把卡片挂在她那条弹幕下面
  function attach(msgId, g, name) {
    const row = document.querySelector(`.msg[data-id="${msgId}"]`);
    const card = render(g, name);
    const ok = WW.ui?.chat?.attach ? WW.ui.chat.attach(msgId, card) : false;
    if (!ok && !card.isConnected) { if (row) row.after(card); else document.querySelector('.chat-list, .chat-body')?.append(card); }
    WW.audio?.sfx?.('gift');
    WW.ui?.chat?.scrollToBottom?.();
    return card;
  }

  // 玩家要了一个：她看副屏，打一句，递过去
  async function request(type, rec) {
    const D = WW.director, C = WW.chat;
    if (!D || D.st.stage >= 5 || (D.st.gifted || {})[type]) return false;
    D.st.gifted = Object.assign({}, D.st.gifted, { [type]: 1 }); D.save();
    const j = await WW.api.turn('gift', 'gift', {
      name: D.st.name, reading: D.st.reading, gift: type, msgs: [{ id: 'g', user: D.st.name, text: rec.text, self: true }],
      recent: C.recentForApi(), alive: C.aliveList(), facts: WW.store.get('facts', []), state: D.liveState(),
    }, 9000);
    let line = '给你', gift = { type, params: {} };
    if (j && j.ok && j.beat) { line = (j.beat.reply || [])[0] || line; if (j.beat.gift && j.beat.gift.type === type) gift = j.beat.gift; }
    const id = await C.herType(line, { force: true });
    if (id != null) attach(id, gift, D.st.name);
    return true;
  }

  WW.gift = { detect, render, attach, request };
})(window);
