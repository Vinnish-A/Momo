// 三个结局与 Dead End 结算视图（WW.ui.endings）：
// - Dead End：极简深黑中断画面 + 一键 6 槽位读档。死亡页之后不回直播间，重试只靠读档
// - 结局 A《一直都在》：document.title = '一直都在'，温暖沉静双人晚自习结算卡
// - 结局 B《正在输入》：document.title = '正在输入…'，锁定输入框、停止热可可蒸汽、驱动 3.0s 亮 / 0.5s 灭永恒底部「寞寞 正在输入……」脉冲
// - 结局 C《意义的荒原》：直播已结束、四位已故旧账号全灭离线灰、私聊更新三态余波（生还下线 / 犹豫失联 / 失联）
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, icon } = _;

  let hostEl = null;
  let activeKind = null; // 'DEAD_END' | 'A' | 'B' | 'C'
  let lastSig = '';
  let lastSigAt = 0;
  let lastPayload = null;
  let typingLoopTimer = 0;

  function ensureHost() {
    if (hostEl && hostEl.isConnected) return hostEl;
    hostEl = el('div', { id: 'endings-root', class: 'endings-root', hidden: true });
    doc.body.append(hostEl);
    return hostEl;
  }

  function getRunTruth() {
    const rs = (WW.runState && typeof WW.runState.get === 'function' ? WW.runState.get() : null) || {};
    const playerName = String((WW.director && WW.director.st && WW.director.st.name) || (WW.nickname && WW.nickname.get && WW.nickname.get()) || rs.playerName || '观测者');
    return { rs, playerName };
  }

  function stopEternalTypingLoop() {
    if (typingLoopTimer) {
      clearTimeout(typingLoopTimer);
      typingLoopTimer = 0;
    }
  }

  function startEternalTypingLoop() {
    stopEternalTypingLoop();
    let bar = doc.querySelector('.momo-eternal-typing');
    if (!bar) {
      bar = el('div', { class: 'momo-eternal-typing', text: '寞寞 正在输入……' });
      doc.body.append(bar);
    } else {
      bar.textContent = '寞寞 正在输入……';
      bar.hidden = false;
    }
    bar.classList.add('is-exact-pulse');

    // If climax.js is not already pulsing it, drive exact 3.0s on / 0.5s off pulse here
    if (!(WW.climax && WW.climax.phase === 'ending_B')) {
      const cycleOn = () => {
        if (activeKind !== 'B') return;
        if (ui.setTitle) ui.setTitle('正在输入…');
        doc.title = '正在输入…';
        bar.style.opacity = '1';
        if (ui.chat && ui.chat.typing) ui.chat.typing(true, '寞寞');
        typingLoopTimer = setTimeout(() => {
          if (activeKind !== 'B') return;
          bar.style.opacity = '0';
          if (ui.chat && ui.chat.typing) ui.chat.typing(false);
          typingLoopTimer = setTimeout(cycleOn, 500);
        }, 3000);
      };
      cycleOn();
    }
  }

  function closeEndings() {
    stopEternalTypingLoop();
    activeKind = null;
    if (hostEl) {
      hostEl.hidden = true;
      hostEl.innerHTML = '';
      hostEl.className = 'endings-root';
    }
    doc.documentElement.classList.remove('ending-modal-open', 'is-tablemate-clear');
    if (!(WW.director && WW.director.st && WW.director.st.ended)) {
      if (ui.live && typeof ui.live.setOnAir === 'function') ui.live.setOnAir(true);
      if (ui.intimacy && typeof ui.intimacy.setAllDeceasedGrey === 'function') ui.intimacy.setAllDeceasedGrey(false);
    }
  }

  function openLauncherSaves() {
    if (ui.launcher && typeof ui.launcher.open === 'function') {
      ui.launcher.open('saves');
    }
  }

  function openLauncherHome() {
    if (ui.launcher && typeof ui.launcher.open === 'function') {
      ui.launcher.open('home');
    }
  }

  // ---------------------------------------------------------------- 1. Dead End
  function showDeadEnd(p = {}) {
    const titleText = p.title || '连接中断';

    activeKind = 'DEAD_END';
    lastPayload = p;
    const host = ensureHost();
    host.innerHTML = '';
    host.className = 'endings-root is-dead-end';
    host.hidden = false;
    doc.documentElement.classList.add('ending-modal-open');

    const slots = ui.launcher && ui.launcher.slots ? ui.launcher.slots() : [];
    const slotGrid = el('div', { class: 'de-slots' });
    for (let i = 0; i < 6; i++) {
      const s = slots[i] || { index: i, slot: i + 1, empty: true, label: '存档位 ' + (i + 1) };
      const btn = el('button', {
        type: 'button',
        class: 'de-slot-btn' + (s.empty ? ' is-empty' : ''),
        onclick: () => {
          if (ui.launcher) {
            if (s.empty) ui.launcher.startFreshSlot(i);
            else ui.launcher.loadSlot(i);
          }
        },
      },
        el('span', { class: 'des-top tnum' },
          el('b', { text: s.empty ? '新开一局' : (s.playerName || '还没起名') }),
          el('small', { text: String(i + 1) })
        )
      );
      slotGrid.append(btn);
    }

    // 冻结的在线列表：出事那一刻谁的灯灭了、谁的还亮着
    const {online, departed=[], broken={}} = p.ledger || {};
    const ranks = ui.intimacy.ranks().map(r=>({
      ...r, online: online?.[r.name] ?? !departed.includes(r.name)
    }));
    // A《一直都在》：玩家的号也成了亮着的那一盏，和小林他们排在一起
    if (p.self) ranks.push({ name: p.self.name, avatar: p.self.avatar, online: true });
    const messages=Object.entries(broken).filter(([,entry])=>entry.message).map(([who,entry])=>
      el('p',{class:'de-dm'},el('b',{text:who}),el('span',{text:entry.message})));
    const frozen = el('ul', { class: 'de-online', 'aria-label': '在线列表' },
      ...ranks.map((r) => el('li', { class: r.online ? 'is-on' : 'is-off' },
        el('img', { src: _.avatarUrl(r.avatar, r.name), alt: '' }),
        el('span', { class: 'nm', text: r.name }),
        el('i', { class: 'dot', 'aria-label': r.online ? '在线' : '离线' }))));

    const card = el('div', { class: 'de-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': titleText },
      el('h2', { class: 'de-title', text: titleText }),
      frozen,
      ...messages,
      el('div', { class: 'de-actions' },
        el('button', {
          type: 'button',
          class: 'btn de-home-btn',
          html: icon('home') + '<span>返回标题画面</span>',
          onclick: () => { closeEndings(); openLauncherHome(); },
        })
      ),
      el('div', { class: 'de-slots-wrap' },
        el('div', { class: 'de-slots-hd', text: '存档' }),
        slotGrid
      )
    );

    host.append(card);
    return card;
  }

  // ---------------------------------------------------------------- 2. Ending A 《一直都在》
  function showEndingA(opts = {}) {
    activeKind = 'A';
    lastPayload = opts;
    if (ui.setTitle) ui.setTitle('一直都在');
    doc.title = '一直都在';
    if (ui.chat && ui.chat.setInput) ui.chat.setInput({ enabled: false, placeholder: '一直都在' });
  }

  // ---------------------------------------------------------------- 3. Ending B 《正在输入》
  function showEndingB(opts = {}) {
    activeKind = 'B';
    lastPayload = opts;
    if (ui.setTitle) ui.setTitle('正在输入…');
    doc.title = '正在输入…';
    if (ui.chat && ui.chat.setInput) {
      ui.chat.setInput({ enabled: false, value: '', placeholder: '' });
    }
    if (ui.chat && ui.chat.gifts && typeof ui.chat.gifts.stopSteam === 'function') {
      ui.chat.gifts.stopSteam(true);
    }
    startEternalTypingLoop();

    const host = ensureHost();
    host.innerHTML = '';
    host.className = 'endings-root is-ending-b';
    host.hidden = false;

    // Non-blocking floating badge card at top-left so 3D stage & bottom 3s/0.5s eternal typing bar remain 100% unobstructed
    const banner = el('aside', { class: 'end-float-b', role: 'region', 'aria-label': '正在输入' },
      el('div', { class: 'efb-top' },
        el('strong', { text: '《正在输入》' }),
        el('button', {
          type: 'button',
          class: 'icon-btn efb-min',
          title: '收起',
          'aria-label': '收起',
          html: icon('close'),
          onclick: () => { host.hidden = true; },
        })
      ),
      el('div', { class: 'efb-actions' },
        el('button', {
          type: 'button',
          class: 'btn efb-btn',
          html: icon('save') + '<span>存档</span>',
          onclick: openLauncherSaves,
        }),
        el('button', {
          type: 'button',
          class: 'btn efb-btn',
          html: icon('home') + '<span>标题页</span>',
          onclick: () => { closeEndings(); openLauncherHome(); },
        })
      )
    );
    host.append(banner);
    return banner;
  }

  // ---------------------------------------------------------------- 4. Ending C 《意义的荒原》
  function showEndingC(summary = {}) {
    activeKind = 'C';
    lastPayload = summary;
    stopEternalTypingLoop();
    if (ui.setTitle) ui.setTitle('直播已结束');
    doc.title = '直播已结束';
    if (ui.live && typeof ui.live.setOnAir === 'function') ui.live.setOnAir(false);
    if (ui.chat && ui.chat.setInput) ui.chat.setInput({ enabled: false, placeholder: '直播已结束' });
    if (ui.intimacy && typeof ui.intimacy.setAllDeceasedGrey === 'function') {
      ui.intimacy.setAllDeceasedGrey(true);
    }
  }

  function tablemateClear(payload = {}) {
    const active = payload && payload.active !== false;
    doc.documentElement.classList.toggle('is-tablemate-clear', active);
  }

  // 铃响以后镜头慢慢推近（第五幕正文 1.1）：直播画面从原来的位置越长越大，公屏、在线名单、顶栏、回放
  // 夹在画面和屏幕边之间，被一点点挤扁，最后挤没。推到头正好是同桌全屏
  async function tablematePush(seconds,lower=null,signal) {
    const html = doc.documentElement, slot = doc.getElementById('player-slot');
    let W, H, from, scale;
    const parts = [], slotCss = slot.style.cssText, stage=WW.stage;
    function resetLayout() {
      for (const {el,css} of parts) el.style.cssText=css;
      parts.length=0;
      slot.style.cssText=slotCss;
    }
    function measure() {
      resetLayout();
      W=root.innerWidth;
      H=root.innerHeight;
      from=slot.getBoundingClientRect();
      for (let node = slot; node !== doc.body; node = node.parentElement) {
        for (const other of node.parentElement.children) {
          if (other === node || other.classList.contains('underframe-grip')) continue;
          const r = other.getBoundingClientRect();
          if (!r.width || !r.height || r.top >= H || r.bottom <= 0) continue;
          const side = r.left >= from.right - 4 ? 'right' : r.top >= from.bottom - 4 ? 'bottom' : r.bottom <= from.top + 4 ? 'top' : 'over';
          parts.push({ el: other, css: other.style.cssText, r, side });
        }
      }
      Object.assign(slot.style, { position: 'relative', zIndex: 95, transformOrigin: '0 0' });
      scale = Math.max(W / from.width, H / from.height);
      stage.sharpen(scale);
    }
    measure();
    let edge=lower && stage.openDeskEdge(lower);
    let entered=false;
    const easeIn=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);};
    const start = performance.now();
    await new Promise((done) => {
      (function step() {
        if(signal?.aborted){done();return;}
        if(W!==root.innerWidth||H!==root.innerHeight)measure();
        const clip=stage.performer.layers.body;
        const inShot=clip?.name==='pen_confront';
        if(inShot)entered=true;
        const elapsed=lower ? (inShot ? clip.t : entered ? seconds : 0) : (performance.now()-start)/1000;
        const u = Math.min(1,elapsed / seconds);
        const p = lower ? easeIn((elapsed-.34)/(seconds-.34)) : easeIn(u)*.75+u*.25;
        if(edge){
          edge.reveal(easeIn((elapsed-.35)/.56)*(1-easeIn((elapsed-1.4)/.9)));
          if(elapsed>=seconds){edge.close();edge=null;}
        }
        const s = 1 + (scale - 1) * p;
        const w = from.width * s, h = from.height * s;
        const x = (from.left + from.width / 2) * (1 - p) + W / 2 * p - w / 2;
        const y = (from.top + from.height / 2) * (1 - p) + H / 2 * p - h / 2;
        slot.style.setProperty('--push', p);
        slot.style.transform = `translate(${x - from.left}px,${y - from.top}px) scale(${s})`;
        for (const { el: e2, r, side } of parts) {
          const k = side === 'right' ? (W - x - w) / (W - from.right) : side === 'bottom' ? (H - y - h) / (H - from.bottom) : side === 'top' ? y / from.top : 1 - p;
          const left = Math.max(0, Math.min(lower?1-p:1, k)), shiver = side === 'over' ? 0 : (1 - left) * (left > 0 ? 1 : 0) * Math.sin(performance.now() / 23) * .5;
          e2.style.transformOrigin = side === 'right' ? `${W - r.left}px 50%` : side === 'bottom' ? `50% ${H - r.top}px` : `50% ${-r.top}px`;
          e2.style.transform = side === 'right' ? `scaleX(${left}) skewY(${shiver}deg)` : side === 'over' ? '' : `scaleY(${left}) skewX(${shiver}deg)`;
          e2.style.opacity = side === 'over' ? left : 1;
          if (side === 'over') e2.style.zIndex = 96;
          e2.style.filter = `brightness(${.35 + .65 * left})`;
          e2.style.visibility = left ? '' : 'hidden';
        }
        if (u < 1) requestAnimationFrame(step); else done();
      })();
    });
    edge?.close();
    resetLayout();
    html.classList.remove('is-table-bell');
    WW.stage.sharpen(1);
    if(signal?.aborted)return;
    tablemateClear({ active: true });
    doc.getElementById('chat').animate([{ opacity: 0 }, { opacity: 1 }], 700);
  }

  function showByPayload(payload = {}) {
    const raw = String(payload.ending || payload.kind || '').toUpperCase();
    const sig = raw;
    const t = Date.now();
    if (sig === lastSig && t - lastSigAt < 280 && hostEl && !hostEl.hidden) return;
    lastSig = sig;
    lastSigAt = t;

    if (raw === 'DEAD_END' || raw === 'DEAD') return showDeadEnd(payload);
    if (raw === 'A') return showEndingA(payload);
    if (raw === 'B') return showEndingB(payload);
    if (raw === 'C') return showEndingC(payload);
    return null;
  }

  ui.endings = {
    isOpen: () => Boolean(hostEl && !hostEl.hidden && activeKind),
    isDeadEnd: () => activeKind === 'DEAD_END',
    current: () => activeKind,
    close: closeEndings,
    hide: closeEndings,
    show: showByPayload,
    showDeadEnd,
    deadEnd: showDeadEnd,
    showEndingA,
    showEndingB,
    showEndingC,
    tablemateClear,
    tablematePush,
  };

  // Wire WW.bus listeners
  function wireBus() {
    _.on('story:dead_end', (p) => showByPayload(p || {}));
    _.on('story:ended', (p) => showByPayload(p || {}));
  }
  wireBus();

  // Optional URL query deep-link (?ending=A|B|C|dead) for returning from 3D tongzilou or automated tests
  if (ui.ready && typeof ui.ready.then === 'function') {
    ui.ready.then(() => {
      const m = String(root.location.search || '').match(/[?&]ending=([a-zA-Z0-9_]+)/i);
      if (!m) return;
      const code = m[1].toUpperCase();
      if (code === 'DEAD' || code === 'DEAD_END') showDeadEnd();
      else if (code === 'A') showEndingA({});
      else if (code === 'B') showEndingB({});
      else if (code === 'C') showEndingC({});
    });
  }
})(window);
