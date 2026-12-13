// ============================================================================
//  演示数据（DEMO ONLY）——只用来在导演和内容还没接上时看看页面长什么样。
//  index.html 不加载这个文件；只有 dev/demo.html 会加载它（地址带 ?demo 或 ?bench）。跑的时候把导演关掉（WW.director.start 换成空函数），
//  舞台和声音照常启动，所以画面里还是她。
//  正式接好以后整个文件删掉，index.html 里那一行 <script> 也删掉。
//  这里的中文都是临时占位，不是定稿文案；定稿在 data/*.json（内容 agent）。
// ============================================================================
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const demo = (WW.uiDemo = { running: false });

  // ---------------------------------------------------------------- 演示数据
  const REG = [
    { name: '夜航', avatar: 'yehang', color: '#3f8f8a', level: 7, joinedDay: 1, first: '嗯', last: '嗯嗯', lastDay: 1031, state: 'watching' },
    { name: '芝士焗饭', avatar: 'zhishi', color: '#d9822b', level: 5, joinedDay: 1, first: '新来的 主播好w', last: '又是热可可w', lastDay: 1031, state: 'watching' },
    { name: '小满', avatar: 'xiaoman', color: '#5f9a4c', level: 3, joinedDay: 5, first: '考研人报道', last: '第 4 套开始', lastDay: 1031, state: 'watching' },
    { name: '27', avatar: 'n27', color: '#8a8a8a', level: 12, joinedDay: 3, first: '。', last: '。', lastDay: 1031, state: 'watching' },
  ];
  const OLD = [
    ['在吗', 'default', 260, '在吗', '在吗', 260, 1], ['橘子汽水', 'juzi', 350, '主播好', '？', 412, 3], ['一颗柠檬', 'ningmeng', 388, '主播好', '这是什么', 388, 1],
    ['北北', 'beibei', 471, '主播晚上好', '怎么回事', 471, 1], ['阿柚', 'ayou', 590, '主播好呀', '我关了', 655, 3], ['Kiki', 'kiki', 702, 'hello', '？？', 702, 1],
    ['豆浆油条', 'doujiang', 744, '主播好', '我关了', 744, 1], ['小林', 'xiaolin', 820, '主播好', '我先走了', 868, 2], ['七月', 'qiyue', 903, '来了来了', '这是什么', 903, 1],
    ['陈同学', 'chen', 951, '主播好', '怎么回事', 951, 1], ['一只鹅', 'goose', 997, '主播好', '我关了', 997, 1], ['南风', 'nanfeng', 1019, '晚上好', '？', 1019, 1],
  ].map(([name, avatar, joinedDay, first, last, lastDay, level]) => ({ name, avatar, joinedDay, first, last, lastDay, level, state: 'watching' }));
  demo.members = REG.concat(OLD);
  demo.viewers = REG.map((r) => ({ name: r.name, avatar: r.avatar, level: r.level, color: r.color, state: 'watching' }));

  const V = (id, title, day, lighting, dur, plays, desc, comments) => {
    const [h, m, s] = dur.split(':').map(Number);
    return { id, title, day, lighting, durSec: h * 3600 + m * 60 + s, plays, desc, comments: comments || [] };
  };
  demo.vods = [
    V('d1030', '陪你自习 · 第1030天', 1030, 'night', '3:52:10', 1204, '昨晚打雷了 吓一跳（小声）', [{ at: '1:02:13', user: '芝士焗饭', text: '雷声好大' }, { at: '1:02:20', user: '小满', text: '主播抖了一下' }]),
    V('d1029', '陪你自习 · 第1029天', 1029, 'night', '3:41:55', 987, '第 2 套写完了 好耶', [{ at: '12:40', user: '芝士焗饭', text: '她笑了' }, { at: '2:13:05', user: '小满', text: '2:13:05 这里她是不是在看镜头' }]),
    V('d1024', '陪你自习 · 第1024天', 1024, 'dusk', '3:58:02', 1113, '今天早一点开 外面天还亮着'),
    V('d1019', '陪你自习 · 第1019天', 1019, 'night', '3:30:47', 1350, '雨一直下'),
    V('d1001', '第1001天！', 1001, 'night', '4:12:30', 3021, '一千天了 谢谢大家（小声）', [{ at: '0:00:32', user: '芝士焗饭', text: '1000！' }, { at: '0:00:35', user: '夜航', text: '嗯' }]),
    V('d0869', '陪你自习 · 第869天', 869, 'day', '3:20:16', 702, '今天小林没来呢（小声）'),
    V('d0868', '陪你自习 · 第868天', 868, 'night', '3:47:40', 655, '第三套 第十七题 好难'),
    V('d0671', '陪你自习 · 第671天', 671, 'dusk', '3:36:29', 812, '下雨 写题'),
    V('d0656', '陪你自习 · 第656天', 656, 'night', '3:28:05', 590, '今天阿柚没来 不知道去哪了'),
    V('d0655', '陪你自习 · 第655天', 655, 'night', '3:44:51', 611, '写数学捏'),
    V('d0413', '陪你自习 · 第413天', 413, 'day', '3:15:33', 433, '今天橘子汽水没来捏'),
    V('d0412', '陪你自习 · 第412天', 412, 'night', '3:39:12', 468, '在写数学。'),
    V('d0001', '陪你自习 · 第0天', 0, 'night', '0:04:11', 89, '试播。'),
  ];
  demo.fanart = [
    { id: 'fa1', by: '小满', caption: '蜡笔画的雾雾' }, { id: 'fa2', by: '芝士焗饭', caption: '贴纸版' }, { id: 'fa3', by: '阿柚', caption: '水彩' },
    { id: 'fa4', by: '七月', caption: '像素风' }, { id: 'fa5', by: '夜航', caption: '' }, { id: 'fa6', by: '南风', caption: '下雨天' },
  ];
  demo.qa = [
    { q: '平时几点睡？', a: '两三点吧', daysAgo: 2 }, { q: '你那边现在几点？', a: '和你一样', daysAgo: 5 },
    { q: '热可可是什么牌子的？', a: '超市随便买的 冲浓一点就好喝', daysAgo: 9 }, { q: '会露脸吗？', a: '不会哦', daysAgo: 14 },
    { q: '在准备什么考试呀', a: '数学（小声）', daysAgo: 20 }, { q: '为什么不开麦？', a: '嗓子不太好', daysAgo: 31 },
    { q: '推荐一下文具', a: '0.5 的黑笔 用习惯了', daysAgo: 40 }, { q: '你一直在播，什么时候睡觉？', a: '困了就趴一会儿', daysAgo: 66 },
  ];
  demo.site = {
    about: {
      name: '雾雾',
      intro: ['一直开着，晚上九点晚自习，不开麦，有事打字就好', '一个人写不下去的时候，开着直播会好一点（小声）'],
      facts: [['生日', '11 月 3 日'], ['身高', '156'], ['喜欢', '雨天、热可可、错题本'], ['不喜欢', '打雷']],
      gear: [['面部捕捉', '手机前置摄像头'], ['摄像头画面', '不公开']],
      note: '“雾雾”这个名字是第一位观众起的。',
      contact: '商务合作请私信',
    },
    faq: [
      { q: '为什么不开麦？', a: '嗓子不太好，打字也挺好的。' }, { q: '会露脸吗？', a: '不会哦。' },
      { q: '24 小时都在播吗？', a: '嗯，困了就趴一会儿。' }, { q: '可以私信吗？', a: '不回私信哦，有事弹幕说。' },
    ],
    schedule: { items: [{ time: '21:00', name: '晚自习' }], other: '陪伴模式', note: '其他时间也开着，想来就来' },
    privacy: { paragraphs: ['你发的弹幕和提问会发送到服务器，用来生成主播的回复。', '昵称、观看进度这些存在你自己的浏览器里，可以在下面清掉。'] },
    nowListening: '下雨的周二',
  };

  // 今天进来之前的弹幕（t：开播后第几秒）
  const TODAY = [
    [4300, '芝士焗饭', '来了来了'], [4312, '芝士焗饭', '主播今天在写啥w'], [4343, '雾雾', '数学 第 3 套（小声）', 'her'], [4350, '小满', '我也在第 3 套'],
    [4386, '小满', '第 17 题好难'], [4393, '芝士焗饭', '你俩进度同步了w'], [4424, '夜航', '嗯'], [4479, '27', '。'],
    [4498, '芝士焗饭', '27 今天也只发一个句号'], [4535, '雾雾', '嗯嗯 17 题我也卡住了', 'her'], [4543, '小满', '冲'],
    [4597, '芝士焗饭', '我点了个外卖 半夜饿得不行'], [4616, '芝士焗饭', '', 'recall'], [4623, '芝士焗饭', '刚刚发错群了w'],
    [4690, '小满', '歇会儿'], [4727, '夜航', '嗯嗯'], [4783, '雾雾', '刚去倒水了', 'her'], [4833, '芝士焗饭', '外卖到了 我先去吃'],
    [4864, null, '番茄钟结束，休息 5 分钟', 'system'], [4907, '小满', '第 3 套做完了'], [4920, '雾雾', '好耶', 'her'],
    [4963, '芝士焗饭', '吃完了'], [4969, '芝士焗饭', '主播杯子里是什么'], [4988, '雾雾', '热可可', 'her'],
    [4994, '芝士焗饭', '又是热可可w'], [4982, '芝士焗饭', '热可可', 'gift'], [5006, '雾雾', '谢谢芝士焗饭的热可可', 'her'],
    [5031, '小满', '第 4 套开始'], [5044, '夜航', '嗯'], [5093, '芝士焗饭', '外面雨好大'], [5099, '27', '。'],
  ];
  const POOL = {
    '芝士焗饭': ['外面雨还没停', '主播写到第几题了', '我明天早八w', '这首歌好听', '刚刚是不是打雷了', '我也去写作业了…写不动', '好困w', '夜航今天话好多（并没有）', 'w'],
    '小满': ['第 4 套第 5 题了', '冲', '歇会儿', '选择题全对 好耶', '数一太难了', '小满继续去写了'],
    '夜航': ['嗯', '嗯嗯', '嗯'],
    '27': ['。'],
  };
  const HER = ['嗯嗯', '好耶', '（小声）加油', '刚去倒水了', '17 题还是不会', '雨好大', '我也有点困了', '嗯嗯 一起写'];
  // 往上翻能看到的旧弹幕（从新到旧）
  const PAST = [
    { day: 1030, lines: [['23:02', '芝士焗饭', '刚刚是打雷吗'], ['23:02', '雾雾', '吓我一跳', 'her'], ['23:03', '小满', '主播不喜欢打雷'], ['23:04', '夜航', '嗯']] },
    { day: 1019, lines: [['22:10', '南风', '晚上好'], ['22:11', '芝士焗饭', '新面孔w'], ['22:11', '雾雾', '晚上好呀', 'her'], ['22:40', '南风', '主播在写什么'], ['22:41', '雾雾', '数学（小声）', 'her'], ['23:58', '南风', '？']] },
    { day: 997, lines: [['21:30', '一只鹅', '主播好'], ['21:31', '雾雾', '你好呀', 'her'], ['22:15', '一只鹅', '我关了']] },
    { day: 951, lines: [['21:05', '陈同学', '主播好'], ['21:40', '陈同学', '怎么回事']] },
    { day: 903, lines: [['21:12', '七月', '来了来了'], ['21:50', '七月', '这是什么']] },
    { day: 868, lines: [['22:01', '小林', '嗯嗯'], ['22:02', '雾雾', '在写数学 第三套', 'her'], ['22:30', '小林', '好耶'], ['23:40', '小林', '我先走了']] },
    { day: 702, lines: [['21:20', 'Kiki', 'hello'], ['21:58', 'Kiki', '？？']] },
    { day: 655, lines: [['21:44', '阿柚', '今天也来了'], ['21:45', '雾雾', '写数学捏', 'her'], ['22:30', '阿柚', '我关了']] },
    { day: 412, lines: [['21:10', '橘子汽水', '主播好'], ['21:11', '雾雾', '好。', 'her'], ['22:50', '橘子汽水', '？']] },
    { day: 260, lines: [['21:00', '在吗', '在吗']] },
  ];

  // ---------------------------------------------------------------- 演示用的“导演”
  const U = () => WW.ui;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const reg = (n) => REG.find((r) => r.name === n);
  function msgFor(name, text, kind, time) {
    if (kind === 'her') return { user: '雾雾', text, kind: 'her', time };
    if (kind === 'system') return { kind: 'system', text, time };
    if (kind === 'recall') return { kind: 'recall', user: name, time };
    if (kind === 'gift') return { kind: 'gift', user: name, gift: '热可可', count: 1, time, badge: { level: (reg(name) || {}).level } };
    const r = reg(name) || {};
    return { user: name, text, kind: 'viewer', time, color: r.color, avatar: r.avatar, badge: r.level ? { name: '雾里', level: r.level } : null };
  }

  demo.fill = function () {
    const ui = U();
    const start = WW.clock.streamStart;
    ui.live.setBadge({ day: WW.clock.dayNumber(), start });
    ui.live.setCount(5);
    ui.viewers.set(demo.viewers);
    ui.live.setPomodoro({ mode: 'focus', endsAt: Date.now() + (18 * 60 + 42) * 1000 });
    ui.live.setMic(false);
    ui.live.setSticky([{ text: '背单词 50 个', checked: false }, { text: '刷两套题', checked: false }, { text: '等你来', checked: false }]);
    ui.live.setMusic({ title: '下雨的周二', idx: 3, total: 8, loop: false });
    ui.vods.set(demo.vods);
    ui.members.set(demo.members);
    // 内容 agent 的数据到了就用真的（回放、会员）
    const get = (f) => fetch(WW.ui._.asset(f), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    get('data/vods.json').then((j) => { if (j && j.vods && j.vods.length) { demo.vods = j.vods.slice().sort((a, b) => b.day - a.day); ui.vods.set(demo.vods); } });
    get('data/members.json').then((j) => { if (Array.isArray(j) && j.length) { demo.members = REG.concat(j.filter((m) => !reg(m.name))); ui.members.set(demo.members); } });
    if (!ui.siteJson) ui.useSiteData(demo.site);
    if (!ui.fanart.list().length) ui.fanart.set(demo.fanart);
    if (!ui.qaJson) ui.qbox.setHistory(demo.qa);
    ui.profile.setListening(demo.site.nowListening);
    const rows = TODAY.slice().sort((a, b) => a[0] - b[0]);
    for (const [s, n, text, kind] of rows) ui.chat.push(msgFor(n, text, kind, start + s * 1000), { quiet: true });
    ui.chat.push({ kind: 'system', text: '一位新观众进入了直播间' }, { quiet: true });
    let seg = 0;
    ui.chat.historyProvider = async (cursor) => {
      await new Promise((r) => setTimeout(r, 450));
      const i = cursor == null ? 0 : cursor;
      if (i >= PAST.length) return { msgs: [], cursor: null };
      const p = PAST[i];
      const msgs = p.lines.map(([time, n, text, kind], j) => Object.assign(msgFor(n, text, kind, time), { day: p.day }, j === 0 ? { label: '陪你自习 · 第' + p.day + '天' } : null));
      seg++;
      return { msgs, cursor: i + 1 < PAST.length ? i + 1 : null };
    };
  };

  let trickleT = 0;
  function trickle() {
    const ui = U();
    const r = Math.random();
    if (r < 0.14) herSay(pick(HER));
    else if (r < 0.18) { const id = ui.chat.push(msgFor('芝士焗饭', '等下 我说错了')); setTimeout(() => ui.chat.replace(id, { kind: 'recall' }), 2200); }
    else {
      const n = pick(['芝士焗饭', '芝士焗饭', '小满', '小满', '夜航', '27']);
      const used = (demo.used = demo.used || []);
      const opts = POOL[n].filter((x) => !used.includes(n + x));
      const text = pick(opts.length ? opts : POOL[n]);
      used.push(n + text); if (used.length > 8) used.shift();
      ui.chat.push(msgFor(n, text));
    }
    trickleT = setTimeout(trickle, 2600 + Math.random() * 6500);
  }
  function herSay(text, delay = 900) {
    const ui = U();
    setTimeout(() => {
      ui.chat.typing(true, '雾雾');
      setTimeout(() => { ui.chat.typing(false); ui.chat.push({ user: '雾雾', text, kind: 'her' }); }, 1200 + text.length * 160);
    }, delay);
  }

  // 取名：用 lead 的 nickname.js 规则在本地判断（演示里不调后端，被拒次数也只记在内存里）
  let rules = null;
  const memStore = { d: {}, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = String(v); } };
  async function loadRules() {
    if (rules || !WW.nickname) return rules;
    try { const r = await fetch(WW.ui._.asset('data/name-rules.json')); rules = WW.nickname.compile(await r.json()); } catch (e) { rules = null; }
    return rules;
  }
  let named = false, stickyDone = false;
  demo.wire = function () {
    const bus = WW.bus, ui = U();
    bus.on('chat:focus', async (p) => {
      if (named || (p && p.restored) || ui.nick.isOpen()) return;
      const r = await ui.nick.open({});
      if (r) {
        named = true;
        ui.chat.push({ kind: 'system', text: r.name + ' 进入了直播间' });
        ui.chat.focusInput();
      }
    });
    bus.on('nick:submit', async ({ value }) => {
      const C = await loadRules();
      setTimeout(() => {
        if (!C) return ui.nick.result({ ok: true });
        const res = WW.nickname.check(C, value);
        if (res.ok) return ui.nick.result({ ok: true });
        const s = WW.nickname.strikes(memStore);
        const out = WW.nickname.respond(C, res, s);
        WW.nickname.remember(memStore, value, res);
        if (!out) return;
        ui.nick.result({ ok: false, text: out.text, level: out.level, category: res.category });
      }, 650);
    });
    bus.on('chat:send', ({ text }) => {
      if (!named) { ui.nick.open({}).then((r) => { if (r) named = true; }); return; }
      const me = ui.chat.self();
      ui.chat.push({ user: me.name, text, kind: 'self', self: true });
      if (!stickyDone) {
        stickyDone = true;
        setTimeout(() => ui.live.setSticky([{ text: '背单词 50 个', checked: false }, { text: '刷两套题', checked: false }, { text: '等你来', checked: true }]), 2500);
        setTimeout(() => ui.chat.push(msgFor('芝士焗饭', '新面孔w')), 1400);
        herSay('欢迎 @' + me.name, 1800);
      } else if (Math.random() < 0.6) herSay(pick(HER), 1500);
    });
    bus.on('gift:send', () => {
      const me = ui.chat.self();
      ui.chat.push({ kind: 'gift', user: me.name || '你', gift: '热可可', count: 1, self: true });
      herSay('谢谢' + (me.name || '你') + '的热可可', 1200);
    });
    bus.on('qbox:submit', ({ text }) => {
      ui.qbox.setQueue(2);
      setTimeout(() => ui.qbox.setQueue(1), 8000);
      setTimeout(() => {
        ui.qbox.setQueue(0);
        ui.chat.push({ kind: 'qbox', user: '雾雾', text });
        herSay('嗯… 我想想（小声）', 600);
      }, 15000);
    });
    bus.on('vod:open', ({ id }) => {
      const v = demo.vods.find((x) => x.id === id);
      const era = v ? v.day : 1031;
      if (v && v.replay && v.replay.length) {
        const rep = v.replay.slice().sort((a, b) => a.t - b.t);
        const base = WW.clock.dayDate(typeof v.day === 'number' ? v.day : 1031).getTime() + 21 * 3600000;
        let k = 0;
        demo._vodOff && demo._vodOff();
        const offT = bus.on('vod:time', ({ t }) => {
          while (k < rep.length && rep[k].t <= t) {
            const l = rep[k++];
            const m = l.user === '雾雾' || l.kind === 'her' ? { user: '雾雾', text: l.text, kind: 'her' } : msgFor(l.user, l.text);
            m.time = new Date(base + l.t * 1000);
            ui.vodPlayer.pushChat(m);
          }
        });
        const offS = bus.on('vod:seek', ({ t }) => { ui.vodPlayer.clearChat(); k = rep.findIndex((l) => l.t > t - 30); if (k < 0) k = rep.length; });
        demo._vodOff = () => { offT(); offS(); };
        return;
      }
      const lines = era <= 412 ? [['橘子汽水', '主播好'], ['雾雾', '好。'], ['橘子汽水', '在写什么']] : era <= 655 ? [['阿柚', '主播好呀'], ['雾雾', '写数学捏']] : era <= 868 ? [['小林', '嗯嗯'], ['雾雾', '在写数学 第三套 有点难']] : [['芝士焗饭', '来了w'], ['小满', '第 2 套开始'], ['雾雾', '嗯嗯 一起写'], ['夜航', '嗯']];
      let i = 0;
      demo._vodOff && demo._vodOff();
      demo._vodOff = bus.on('vod:time', ({ t, playing }) => {
        if (!playing || i >= 40) return;
        if (Math.random() < 0.45) {
          const [n, text] = lines[i % lines.length]; i++;
          ui.vodPlayer.pushChat(n === '雾雾' ? { user: n, text, kind: 'her', time: '21:' + String(10 + (i % 50)).padStart(2, '0') } : Object.assign(msgFor(n, text), { time: '21:' + String(10 + (i % 50)).padStart(2, '0') }));
        }
      });
    });
    bus.on('vod:close', () => { demo._vodOff && demo._vodOff(); });
    bus.on('vod:preview', ({ id, t }) => {
      const v = demo.vods.find((x) => x.id === id);
      const hit = v && (v.preview || []).find((p) => Math.abs(p.at - t) <= Math.max(45, (v.durSec || 3600) * 0.006));
      ui.vodPlayer.setPreview(hit && hit.img === 'empty' ? WW.ui._.asset('img/room/room_' + (v.lighting || 'night') + '.jpg') : v ? ui.vods.thumbUrl(v) : null);
    });
    bus.on('pomodoro:end', ({ mode }) => {
      const next = mode === 'focus' ? 'break' : 'focus';
      ui.live.setPomodoro({ mode: next, endsAt: Date.now() + (next === 'break' ? 5 : 25) * 60000 });
    });
    bus.on('ui:clearData', () => { WW.store.clear(); setTimeout(() => location.reload(), 600); });
  };

  demo.start = function () {
    if (demo.running) return;
    demo.running = true;
    WW.ui.ready.then(() => {
      demo.fill();
      demo.wire();
      trickleT = setTimeout(trickle, 2500);
    });
  };
  demo.stopTrickle = () => clearTimeout(trickleT);

  const q = new URLSearchParams(location.search);
  const on = q.has('demo') && q.get('demo') !== '0';
  // ?bench：dev/ui-test.html 用，导演关掉、不填数据，页面是空的，按钮一个个调接口
  if (on || q.has('bench')) {
    if (WW.director) WW.director.start = async () => { console.info('[demo] director off'); };
    if (on) demo.start();
  }
})(window);
