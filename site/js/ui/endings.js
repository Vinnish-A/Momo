// 四大结局与 Dead End 结算视图（WW.ui.endings）：
// - Dead End：极简深黑中断画面 + 一键 6 槽位读档（读档自动记录纯白终章回档标记）。死亡页之后不回直播间，重试只靠读档
// - 结局 A《一直都在》：document.title = '一直都在'，温暖沉静双人晚自习结算卡
// - 结局 B《正在输入》：document.title = '正在输入…'，锁定输入框、停止热可可蒸汽、驱动 3.0s 亮 / 0.5s 灭永恒底部「寞寞 正在输入……」脉冲
// - 结局 C《意义的荒原》：直播已结束、四位已故旧账号全灭离线灰、私聊更新三态余波（生还下线 / 犹豫失联 / 失联）
// - 纯白终章《光荣的进化》：白瓷建筑感跨屏观测结算总账（四项客观纯白终章门控、本局 1F 密码×出事时间线 & 第 0 天 0F:RR 真门房号动态真值表、1:1 常驻投射快照、五层归因谱系）
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, icon } = _;

  let hostEl = null;
  let activeKind = null; // 'DEAD_END' | 'A' | 'B' | 'C' | 'APEX'
  let lastSig = '';
  let lastSigAt = 0;
  let lastPayload = null;
  let typingLoopTimer = 0;

  const DEAD_REASON_MAP = {
    caught: '视线在屏幕边缘合拢，信号在重击声中彻底中断。',
    abandoned_reconnect: '重连窗口已超时闭合，空自习室切断了外部握手。',
    vain_signal_timeout: '未能及时跨入第 0 天试播入口，圆珠笔滚回了阴影里。',
    true_room_23s_idle_breach: '铁门在持续撞击下失守，真门房间内的冷雾吞没了桌灯。',
    wrong_room: '推开了错误的筒子楼房门，走廊尽头的脚步声已在身后停住。',
    door_1f_lockout: '一楼防盗铁门密码连续输入错误，整栋楼的声控灯同时熄灭。',
  };

  const REGULARS_META = [
    { name: '27', role: '时差抓拍者', desc: '最早察觉直播画面与喝水动作存在 3 秒非同步延迟的夜猫观测者。' },
    { name: '芝士焗饭', role: '楼道夜归者', desc: '总在深夜点外卖伴读，曾听见宿舍走廊外不属于本层的脚步声。' },
    { name: '小满', role: '刷题备考者', desc: '专注第二套模拟卷倒数题，习惯把自习室当作固定时间锚点。' },
    { name: '夜航', role: '守夜引路者', desc: '熟悉旧站归档与陪伴榜规则，在暗流涌动时维持公屏秩序。' },
  ];

  const DEFAULT_LINEAGE = [
    { layer: '第一层', title: '筒子楼第0天试播源头', detail: '原主播在暴雨夜开启第0天360p试播（总时长对应楼层与房号），黄杆旧圆珠笔第一次落在笔仙纸上。' },
    { layer: '第二层', title: '第412 / 655 / 868天旧号回声', detail: '橘子汽水、阿柚、小林先后在深夜自习后失联，化作24小时常亮绿点，名次留在亲密度榜前九位。' },
    { layer: '第三层', title: '常年挂机号「在吗」', detail: '提问箱里有人问「还在吗」。每一次，她都答「在」。' },
    { layer: '第四层', title: '第1031天「寞寞自习」日常表象', detail: '微粉素纸界面、每晚九点循环歌单与第二只热可可杯，一直在等下一位肯答应留下来做同桌的人。' },
    { layer: '第五层', title: '孤身携笔跨入真门', detail: '未拉任何常驻观众下水替死，独自携旧圆珠笔跨入第0天真门，走到一切开始的那张书桌前。' },
  ];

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
  function showDeadEnd(reasonOrPayload = {}) {
    const p = typeof reasonOrPayload === 'string' ? { reason: reasonOrPayload } : (reasonOrPayload || {});
    const reasonKey = String(p.reason || 'caught');
    const reasonText = DEAD_REASON_MAP[reasonKey] || (p.message ? String(p.message) : reasonKey);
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
            else ui.launcher.loadSlot(i, { taintApex: true });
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
      ...(reasonKey==='welcome'?[]:[el('p', { class: 'de-reason', text: reasonText })]),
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

    const truth = getRunTruth();
    const host = ensureHost();
    host.innerHTML = '';
    host.className = 'endings-root is-ending-a';
    host.hidden = false;

    const card = el('div', { class: 'end-card end-card-a', role: 'dialog', 'aria-label': '一直都在' },
      el('h2', { class: 'ec-title', text: '《一直都在》' }),
      el('p', { class: 'ec-lead', text: '桌角的第二只马克杯还冒着温热白气。在线名单里，你的绿点安静地排进了24小时常亮的那一列。' }),
      el('dl', { class: 'ec-kv tnum' },
        el('dt', { text: '登记同桌' }), el('dd', { text: truth.playerName }),
        el('dt', { text: '在线状态' }), el('dd', { text: '观看中 · 从未离开' }),
        el('dt', { text: '下一场晚自习' }), el('dd', { text: '每晚 21:00 · 准时开始' })
      ),
      el('div', { class: 'ec-actions' },
        el('button', {
          type: 'button',
          class: 'btn',
          text: '收起卡片，留在自习室',
          onclick: () => { host.hidden = true; },
        }),
        el('button', {
          type: 'button',
          class: 'btn',
          html: icon('save') + '<span>存档</span>',
          onclick: openLauncherSaves,
        }),
        el('button', {
          type: 'button',
          class: 'btn btn-primary',
          html: icon('home') + '<span>返回标题页</span>',
          onclick: () => { closeEndings(); openLauncherHome(); },
        })
      )
    );
    host.append(card);
    return card;
  }

  // ---------------------------------------------------------------- 3. Ending B 《正在输入》
  function showEndingB(opts = {}) {
    activeKind = 'B';
    lastPayload = opts;
    if (ui.setTitle) ui.setTitle('正在输入…');
    doc.title = '正在输入…';
    if (ui.chat && ui.chat.setInput) {
      ui.chat.setInput({ enabled: false, value: '', placeholder: '寞寞 正在输入……' });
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
          title: '收起提示卡',
          'aria-label': '收起提示卡',
          html: icon('close'),
          onclick: () => { host.hidden = true; },
        })
      ),
      el('p', { class: 'efb-desc', text: '热可可的白气已停在最后一帧。她低下头继续演算第十七题，底部状态栏每亮三秒、灭半秒，周而复始永不发出。' }),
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

    const ledger = summary.ledger || {};
    const exited = Array.isArray(summary.survivors) && summary.survivors.length
      ? summary.survivors
      : (Array.isArray(ledger.exited_actors) ? ledger.exited_actors : (getRunTruth().rs.exitedActors || ['27', '芝士焗饭', '小满', '夜航']));
    const cowards = Array.isArray(summary.cowards) ? summary.cowards : (getRunTruth().rs.cowardActors || []);
    const sacrificed = Array.isArray(summary.sacrificed) ? summary.sacrificed : [];

    if (ui.dm && typeof ui.dm.applyEndingCAftermath === 'function') {
      ui.dm.applyEndingCAftermath({ endedC: true, exited, survivors: exited, agreed: exited.concat(cowards), coward: cowards.length > 0, cowards, dead: sacrificed });
    }

    const host = ensureHost();
    host.innerHTML = '';
    host.className = 'endings-root is-ending-c';
    host.hidden = false;

    const fateList = el('ul', { class: 'ec-fate-list' });
    for (const reg of REGULARS_META) {
      const isDead = sacrificed.includes(reg.name);
      const isCoward = !isDead && cowards.includes(reg.name);
      const isSafe = !isDead && !isCoward && exited.includes(reg.name);
      const stLabel = isSafe ? '收到信号 · 生还下线' : isCoward ? '迟疑滞留 · 信号失联' : isDead ? '未能撤离 · 账号灰暗' : '已离开直播间';
      const stCls = isSafe ? 'is-safe' : isCoward ? 'is-warn' : 'is-lost';
      fateList.append(
        el('li', { class: 'ecf-row ' + stCls },
          el('img', { src: _.avatarUrl(null, reg.name), alt: '' }),
          el('div', { class: 'ecf-main' },
            el('b', { text: reg.name }),
            el('span', { text: reg.role })
          ),
          el('span', { class: 'ecf-badge', text: stLabel })
        )
      );
    }

    const card = el('div', { class: 'end-card end-card-c', role: 'dialog', 'aria-label': '意义的荒原' },
      el('h2', { class: 'ec-title', text: '《意义的荒原》' }),
      el('p', {
        class: 'ec-lead',
        text: '摄像头红灯彻底熄灭，雨声停在窗外。亲密度榜上常亮了千百个昼夜的四个旧账号，第一次全部变成了普通的离线灰色。',
      }),
      fateList,
      el('div', { class: 'ec-actions' },
        el('button', {
          type: 'button',
          class: 'btn btn-primary',
          html: icon('dm') + '<span>查看私聊余波</span>',
          onclick: () => {
            host.hidden = true;
            if (ui.chat && typeof ui.chat.setTab === 'function') ui.chat.setTab('dm');
            if (ui.mobileTabs && typeof ui.mobileTabs.set === 'function') ui.mobileTabs.set('dm');
          },
        }),
        el('button', {
          type: 'button',
          class: 'btn',
          text: '查看空自习室与榜单',
          onclick: () => {
            host.hidden = true;
            if (ui.chat && typeof ui.chat.setTab === 'function') ui.chat.setTab('intimacy');
          },
        }),
        el('button', {
          type: 'button',
          class: 'btn',
          html: icon('home') + '<span>返回标题页</span>',
          onclick: () => { closeEndings(); openLauncherHome(); },
        })
      )
    );
    host.append(card);
    return card;
  }

  // ---------------------------------------------------------------- 5. Ending纯白终章《光荣的进化》 总账
  function buildApexLedgerDom(rawInput) {
    const ledger = (rawInput && rawInput.ledger) ? rawInput.ledger : (rawInput || {});
    const truth = getRunTruth();

    const exited = Array.isArray(ledger.exited_actors) ? ledger.exited_actors : (truth.rs.exitedActors || []);
    const zeroSacrificeClean = exited.length === 0 || ledger.apex_eligible === true;

    // 当晚每个人的下场
    const arcs = ledger.actor_arcs || {};
    const projGrid = el('div', { class: 'om-proj-grid' });
    for (const reg of REGULARS_META) {
      const arcInfo = arcs[reg.name];
      const safe = zeroSacrificeClean || exited.includes(reg.name);
      const statusTx = (arcInfo && (arcInfo.status || arcInfo.outcome)) || (safe ? '已脱离循环 · 回归现实时间线' : '');
      projGrid.append(
        el('div', { class: 'om-proj-card' },
          el('div', { class: 'omp-head' },
            el('img', { src: _.avatarUrl(null, reg.name), alt: '' }),
            el('div', null,
              el('b', { text: reg.name }),
              el('span', { text: reg.role })
            )
          ),
          el('p', { text: (arcInfo && arcInfo.summary) ? String(arcInfo.summary) : reg.desc }),
          statusTx ? el('div', { class: 'omp-foot', text: statusTx }) : ''
        )
      );
    }
    projGrid.append(
      el('div', { class: 'om-proj-card is-observer' },
        el('div', { class: 'omp-head' },
          el('img', { src: _.avatarUrl((WW.director && WW.director.st && WW.director.st.avatar) || 'default', truth.playerName), alt: '' }),
          el('div', null,
            el('b', { text: truth.playerName }),
            el('span', { text: '跨屏观测者 · 归还执行人' })
          )
        ),
        el('p', { text: '未落入同桌挽留与删字拉锯，独自找到第0天试播源头，推开了走廊深处真正的房门。' })
      )
    );

    // 五层来龙去脉
    const rawLineage = Array.isArray(ledger.attribution_lineage) && ledger.attribution_lineage.length === 5
      ? ledger.attribution_lineage.map((item, idx) => ({
          layer: DEFAULT_LINEAGE[idx].layer,
          title: item.title || item.layer || DEFAULT_LINEAGE[idx].title,
          detail: item.detail || item.desc || item.summary || DEFAULT_LINEAGE[idx].detail,
        }))
      : DEFAULT_LINEAGE;

    const lineageList = el('ol', { class: 'om-lineage' });
    for (const ln of rawLineage) {
      lineageList.append(
        el('li', { class: 'oml-row' },
          el('span', { class: 'oml-tag tnum', text: ln.layer }),
          el('div', { class: 'oml-body' },
            el('strong', { text: ln.title }),
            el('p', { text: ln.detail })
          )
        )
      );
    }

    return el('article', { class: 'apex-ledger', role: 'dialog', 'aria-modal': 'true', 'aria-label': '光荣的进化' },
      el('header', { class: 'om-header' },
        el('div', { class: 'om-h-left' },
          el('h1', { class: 'om-title', text: '《光荣的进化》' }),
          el('p', { class: 'om-sub', text: '第0天至第1031夜 · 自习室完整来龙去脉与本局记录' })
        )
      ),
      el('section', { class: 'om-sec' },
        el('div', { class: 'om-sec-head' },
          el('h3', { text: '当晚各观众画面与结局记录' })
        ),
        projGrid
      ),
      el('section', { class: 'om-sec' },
        el('div', { class: 'om-sec-head' },
          el('h3', { text: '五层来龙去脉' })
        ),
        lineageList
      ),
      // 从明亮房间的星环里打开时，看完回到星环
      rawInput && rawInput.backToRing ? el('footer', { class: 'om-footer' },
        el('button', {
          type: 'button',
          class: 'btn btn-primary',
          text: '回到星环',
          onclick: rawInput.backToRing,
        })
      ) : el('footer', { class: 'om-footer' },
        el('button', {
          type: 'button',
          class: 'btn',
          text: '收起总账，查看自习室现场',
          onclick: () => { if (hostEl) hostEl.hidden = true; doc.documentElement.classList.remove('ending-modal-open'); },
        }),
        el('button', {
          type: 'button',
          class: 'btn',
          html: icon('save') + '<span>存档</span>',
          onclick: openLauncherSaves,
        }),
        el('button', {
          type: 'button',
          class: 'btn btn-primary',
          html: icon('home') + '<span>返回标题画面</span>',
          onclick: () => { closeEndings(); openLauncherHome(); },
        })
      )
    );
  }

  function showEndingApex(ledgerOrPayload = {}) {
    activeKind = 'APEX';
    lastPayload = ledgerOrPayload;
    stopEternalTypingLoop();
    if (ui.setTitle) ui.setTitle('光荣的进化');
    doc.title = '光荣的进化';
    if (ui.live && typeof ui.live.setOnAir === 'function') ui.live.setOnAir(false);
    if (ui.intimacy && typeof ui.intimacy.setAllDeceasedGrey === 'function') {
      ui.intimacy.setAllDeceasedGrey(true);
    }

    const host = ensureHost();
    host.innerHTML = '';
    host.className = 'endings-root is-ending-apex';
    host.hidden = false;
    doc.documentElement.classList.add('ending-modal-open');
    const dom = buildApexLedgerDom(ledgerOrPayload);
    host.append(dom);
    return dom;
  }

  function updateLedger(freshLedger) {
    if (!freshLedger) return;
    if (lastPayload && typeof lastPayload === 'object') lastPayload.ledger = freshLedger;
    else lastPayload = { ledger: freshLedger };
    if (activeKind === 'APEX' && hostEl && !hostEl.hidden) {
      hostEl.innerHTML = '';
      hostEl.append(buildApexLedgerDom(lastPayload));
    }
  }

  function tablemateClear(payload = {}) {
    const active = payload && payload.active !== false;
    doc.documentElement.classList.toggle('is-tablemate-clear', active);
  }

  function showByPayload(payload = {}) {
    const raw = String(payload.ending || payload.kind || '').toUpperCase();
    const sig = raw + ':' + String(payload.reason || '');
    const t = Date.now();
    if (sig === lastSig && t - lastSigAt < 280 && hostEl && !hostEl.hidden) return;
    lastSig = sig;
    lastSigAt = t;

    if (raw === 'DEAD_END' || raw === 'DEAD') return showDeadEnd(payload);
    if (raw === 'A') return showEndingA(payload);
    if (raw === 'B') return showEndingB(payload);
    if (raw === 'C') return showEndingC(payload);
    if (raw === 'APEX' || raw === '纯白终章') return showEndingApex(payload);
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
    showEndingApex,
    showApex: showEndingApex,
    updateLedger,
    tablemateClear,
  };

  // Wire WW.bus listeners
  function wireBus() {
    _.on('story:dead_end', (p) => showByPayload(p || {}));
    _.on('story:ended', (p) => showByPayload(p || {}));
    _.on('story:tablemate_clear', (p) => tablemateClear(p || {}));
  }
  wireBus();

  // Optional URL query deep-link (?ending=A|B|C|APEX|dead) for returning from 3D tongzilou or automated tests
  if (ui.ready && typeof ui.ready.then === 'function') {
    ui.ready.then(() => {
      const m = String(root.location.search || '').match(/[?&]ending=([a-zA-Z0-9_]+)/i);
      if (!m) return;
      const code = m[1].toUpperCase();
      if (code === 'DEAD' || code === 'DEAD_END') showDeadEnd({ reason: 'caught' });
      else if (code === 'A') showEndingA({});
      else if (code === 'B') showEndingB({});
      else if (code === 'C') showEndingC({});
      else if (code === 'APEX') showEndingApex({});
    });
  }
})(window);
