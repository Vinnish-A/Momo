// 界面文案。所有页面上能看到的字都从这里取，方便统一改。
// 标了「文档」的是设计文档里定死的原文，一个字都不要动；
// 标了「新写」的是 UI 这边补的，需要 lead 过目（沉浸规则 §1）。
// data/site.json 里如果有 strings 字段，会按 key 覆盖这里（WW.ui.applyStrings）。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});

  WW.uiStrings = {
    // ---- 站点 / 顶栏 -------------------------------------------------------
    siteName: '雾雾的自习室',                         // 文档
    titleLive: '{site} · 直播中',                     // 文档
    titlePage: '{page} · {site}',                    // 新写
    offAir: '未开播',                                  // 新写（下播后头像下面的灰标签）
    liveDot: '直播中',                                // 新写（红点的提示文字）
    nav: { live: '直播', vods: '回放', qbox: '提问箱', members: '会员', about: '关于' }, // 文档
    bell: '开播提醒',                                 // 文档
    bellOn: '已开启提醒',                             // 新写
    bellDenied: '浏览器没有允许通知',                  // 新写
    bannerOk: '开启提醒',                              // 新写（横幅按钮，导演可以自己传）
    bannerNo: '以后再说',                              // 新写

    // ---- 进站 / 播放器 -------------------------------------------------------
    loading: '正在进入直播间…',                        // 文档
    soundChip: '点击开启声音',                         // 文档
    badgeLive: 'LIVE',                               // 文档
    badgeText: '陪你自习 · 第{day}天',                 // 文档（文案审校：数字不加逗号和空格）
    viewersAria: '{n}人在看',                        // 新写（只给读屏用）
    pomoFocus: '专注',                                // 文档
    pomoBreak: '休息',                                // 文档
    micMuted: '麦克风已静音',
    micOpen: '麦克风已开启',                          // 文档
    musicNow: '正在播放：',                            // 文档
    musicList: '雾雾的歌单',                           // 文档
    musicEnded: '播放列表已结束',                       // 文档
    trackingLost: '面部追踪丢失',                       // 文档
    paused: '已暂停',                                  // 文档
    resumed: '已回到直播',                              // 文档
    latency: '延迟{s}',                               // 文档（旧名，保留）
    latencyFmt: '延迟{s}s',                           // 文档（site.json 的 ui.latencyFmt 覆盖）
    quality: ['原画', '超清', '流畅'],                  // 文档
    toggleMusic: '音乐',                               // 文档
    toggleRain: '雨声',                                // 文档
    ctl: {                                             // 新写（按钮提示）
      play: '播放', pause: '暂停', volume: '音量', mute: '静音', unmute: '取消静音',
      quality: '画质', settings: '设置', webfull: '网页全屏', webfullExit: '退出网页全屏',
      fullscreen: '全屏', fullscreenExit: '退出全屏', pip: '小窗播放',
    },
    pipUnsupported: '这个浏览器不支持小窗播放',          // 新写
    chatRestoredSep: '以上是之前的记录',
    aiCapTag: 'AI字幕',
    vodFail: '视频加载失败，请稍后重试', vodRetry: '重试', vodLoading: '加载中', vodChatFail: '弹幕加载失败',
    vodTodaySpan: '今天 {from}–{to}',
    recLiveTitle: '【自习】雨夜陪伴 · 不说话一起写', recLiveBy: '一起学习呀', recLiveTag: '直播中', recLiveMeta: '{by} · {n}人在看',
    nfTitle: '404', nfText: '你访问的直播间不存在或已关闭', nfBack: '返回首页',
    endcardTitle: '直播已结束',                         // 文档
    endcardDur: '本次直播 {dur}',                       // 文档
    endcardNext: '{when} · 晚自习',              // 文档（{when}：现在没过九点是「今晚21:00」，过了是「明晚21:00」）
    offlineTitle: '现在没在播',                         // 新写
    offlineSub: '每天21:00晚自习',                    // 新写
    miniBack: '回到直播间',                             // 新写
    miniClose: '关闭小窗',                              // 新写
    miniPlaying: '小窗播放中',   // 滚动小窗时原来播放器那块地方

    // ---- 直播信息栏 ---------------------------------------------------------
    streamTitle: '陪你自习 · 第{day}天 · 今天也一起加油', // 文档（文案审校）
    tags: ['学习', '陪伴', '不露脸'],                    // 文档
    host: '雾雾',                                      // 文档
    follow: '关注',                                    // 文档（细节表）
    followed: '已关注',                                // 文档
    followers: '{n}粉丝',                               // 文档（文案审校：「1.2万粉丝」）
    followCount: '1.2万粉丝',                           // 文档（文案审校）
    followThanks: '谢谢关注',                            // 文档（文案审校：不带～）
    unfollowAsk: '确定不再关注雾雾吗？',                  // 文档
    unfollowOk: '确定',                                // 文档
    unfollowNo: '再想想',                               // 文档
    likeAria: '点赞',                                   // 新写
    points: '积分 {n}',                                 // 文档
    pointsGain: '+{n}积分',                            // 文档
    redeemTitle: '用积分兑换',                           // 新写
    redeemHint: '看直播会慢慢攒积分',                      // 新写
    redeemShort: '还差{n}',                             // 新写
    redeemDone: '已兑换：{name}',                         // 新写
    noisePick: '想听哪个？',                              // 新写（文案审校）
    noiseBack: '返回',                                   // 新写
    noise: [                                            // 和 director.js 的默认列表一致；site.json 的 noise 优先
      { key: 'rain', name: '雨声' }, { key: 'fire', name: '篝火' }, { key: 'cafe', name: '咖啡馆' }, { key: 'library', name: '图书馆翻书声' },
    ],
    aboutNotes: '一些小事',                               // 新写（site.json 同名 key 覆盖）
    stateDeleted: '已注销',                               // 新写
    cardDeleted: '这个账号已注销',                         // 新写
    optionsAria: '快捷回复',                              // 新写（读屏用）
    redeem: [                                           // 文档（细节表 §9）
      { id: 'sip', key: 'sip', label: '让雾雾喝口水', cost: 100 },
      { id: 'stretch', key: 'stretch', label: '让雾雾伸个懒腰', cost: 200 },
      { id: 'noise', key: 'noise', label: '点一首白噪音', cost: 150 },
      { id: 'look', key: 'look', label: '让雾雾看镜头3秒', cost: 300 },
    ],
    nowListening: '最近在听：',                          // 文档（任务说明）
    profileTitle: '关于雾雾',                            // 新写
    profileLine: '每天21:00晚自习，其他时间陪伴模式',     // 新写（内容来自设定集）
    profileMore: '关于雾雾',                             // 新写（文案审校：她自己的站不叫她「她」）

    // ---- 区块 --------------------------------------------------------------
    secVods: '往期回放',                                 // 文档
    secMembers: '会员',                                  // 文档
    secQbox: '提问箱',                                   // 文档
    secFanart: '粉丝作品',                                // 文档
    qboxEntry: '匿名提问，雾雾会在直播里回答',               // 文档（文案审校）
    qboxEntryBtn: '写一个问题',                           // 新写
    moreVods: '全部回放',                                // 新写
    moreMembers: '全部会员',                              // 新写
    moreFanart: '全部作品',                               // 新写
    vodPlays: '{n}次播放',                              // 新写
    vodBadgeNew: '新',                                  // 新写
    today: '今天',                                      // 新写
    yesterday: '昨天',                                  // 新写
    joined: '{date}加入',                               // 新写
    stateWatching: '观看中',                             // 文档
    stateOffline: '离线',                                // 文档
    fanBadge: '雾里',                                   // 文档（「雾里 Lv.7」）
    fanartBy: '{name} 画的',                             // 新写
    emptyVods: '还没有回放',                              // 新写
    emptyMembers: '还没有会员',                           // 新写
    emptyFanart: '还没有作品',                            // 新写

    // ---- 页脚 / 提示条 --------------------------------------------------------
    footer: '本站为个人站点。',                            // 文档
    privacyLink: '隐私说明',                              // 文档
    privacyText: '你在本站的聊天和观看记录会存在服务器上，长期保存，用来改进作品，也用来排陪伴榜。不存 IP 地址。「清除本站观看记录」会把这些一起删掉', // 文档（文案审校）；陪伴榜(board.js)；会话记录(sessionlog.js)
    clearData: '清除本站在浏览器里保存的数据',
    clearHistory: '清除本站观看记录',
    // 页面里的通知（http 下浏览器通知用不了）
    ipnAt: '@了你', ipnDm: '私信了你', ipnMore: '还有{n}条', ipnClose: '关闭',
    chatAt: '有人@你', titleAt: '【有人@你】',
    // 同桌共享屏幕（share.js）、机位切换、同桌弹窗里的说明
    shareToast: '同桌 {host} 向你共享了她的屏幕', shareKicker: '同桌模式', shareView: '查看', shareIgnore: '忽略',
    shareTitle: '{host}的屏幕 · 共享中', shareVisible: '对方的共享画面对直播间可见', shareBack: '返回',
    shareItems: '{n}项', shareEmpty: '此文件夹为空', shareNow: '现在.jpg',
    camAria: '机位', camMain: '原画', camHand: '手部', camLocked: '导播已切换机位', camLost: '手部机位暂时没有画面', qualityLabel: '清晰度',
    mateScreen: '同桌之间可以看到彼此的屏幕，一起专注', mateShare: '共享屏幕', mateShareOff: '由同桌发起',
    // 积分、热可可、关注（perks.js；效果不写在界面上，只有名字和价格）
    followOk: '关注成功', liveRemind: '开播提醒', liveRemindOn: '已开启开播提醒', liveRemindOff: '已关闭开播提醒',
    redeemClosed: '直播间暂停兑换', redeemQueued: '排队中：{name}', redeemQueueHead: '排队中：{n}', redeemQueueChip: '排队中', songPick: '点一首歌',
    giftReady: '有一杯热可可可以送', giftBanner: '送出 {gift}×{n}',
    ecCocoa: '你送出的热可可 {n}杯', ecFollow: '你关注的主播 {when}开播', ecTonight: '今晚21:00', ecTomorrow: '明晚21:00',
    homeFollowLive: '你关注的主播 雾雾 正在直播',
    patLine: '你 拍了拍 {user}', atPick: '想@谁', ipnPhoto: '[图片]', ipnQbox: '[提问箱]',
    relNow: '刚刚', relMin: '{n}分钟前', relHour: '{n}小时前',
    bellInpageOn: '开着这个页面的话，九点会在页面里提醒你',
    bellHintTextInpage: '开着这个页面的话，每晚九点晚自习开始会在页面里提醒你',
    bannerTextInpage: '打开晚自习提醒？开着这个页面的话，九点晚自习开始会在页面里提醒你',
    ntInpage: '提醒会显示在页面里',                 // 文档
    cleared: '已经清除了',                                // 新写
    notice: '本站用浏览器本地存储记住你的昵称和观看进度',        // 文档
    noticeOk: '知道了',                                   // 文档
    pages: { about: '关于', faq: '常见问题', schedule: '日程', fanart: '粉丝作品', privacy: '隐私说明', members: '会员', vods: '往期回放', notfound: '页面不存在' }, // 新写（页面标题）
    backLive: '回到直播',                                 // 新写
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], // 新写
    schedNight: '晚自习',                                 // 文档
    schedCompany: '陪伴模式',                              // 文档
    schedOther: '其他时间',                                // 文档
    membersCount: '一共{n}位',                           // 新写
    vodsCount: '一共{n}场',                              // 新写
    aboutFacts: '基本资料',                                // 新写
    aboutGear: '直播设备',                                 // 新写
    contact: '联系',                                      // 新写

    // ---- 弹幕区 -------------------------------------------------------------
    pinned: '主播不开麦，有事打字就好',                        // 文档（文案审校）
    blocked: '内容含有屏蔽词，发送失败',                       // 文档（文案审校；lead 的 chat.js 用）
    slowMode: '直播间已开启慢速模式，每10秒可发一条',          // 文档（文案审校；lead 的 chat.js 用）
    viewersHead: '在线观众（{n}）',
    viewersEnded: '直播已结束',                          // 文档
    viewersEmpty: '现在没有人',                              // 新写
    hostTag: '主播',                                       // 文档
    recall: '{user} 撤回了一条消息',                          // 文档
    deleted: '该消息已被主播删除',
    chatFolded: '该用户多次被移出 消息已折叠',                 // 导演：被移出两次以上，自己的弹幕折叠（原文小字留着）                             // 文档
    qboxAsk: '（提问箱）问：',                                // 文档
    giftLine: '{user} 送出 {gift}×{n}',                     // 新写
    typing: '{who}正在输入…',                                // 文档
    newMsgs: '有新消息',                                     // 文档
    inputPh: '说点什么吧',                                   // 文档
    send: '发送',                                          // 新写
    historyLoading: '加载中…',                               // 新写
    historyEnd: '没有更早的弹幕了',                            // 新写
    chatEmpty: '还没有人说话',                                // 新写
    emotePanel: '雾雾的表情',                                // 新写
    emotes: [                                              // 文档（细节表 §4）
      { key: 'nod', name: '点头' }, { key: 'drink', name: '喝水' }, { key: 'night', name: '晚安' }, { key: 'heart', name: '比心' },
      { key: 'slack', name: '摸鱼' }, { key: 'cheer', name: '加油' }, { key: 'sleepy', name: '困' }, { key: 'cry', name: '哭哭' },
    ],
    cocoa: '热可可',                                        // 文档
    giftTitle: '免费礼物',                                   // 新写
    giftSend: '送出',                                        // 新写
    giftRecent: '最近的礼物',                                 // 新写
    giftNone: '还没有人送过',                                 // 新写

    // ---- 会员卡片 -----------------------------------------------------------
    cardJoined: '加入时间',                                  // 新写（文案审校）
    cardWatchLen: '观看时长', cardLeft: '最后离开', cardNever: '从未', cardJustNow: '刚刚', cardMinAgo: '{n}分钟前', cardDays: '{n}天', cardFollows: '关注了{n}个主播',
    cardWatch: '观看 {dur}',                                 // 文档（「观看 2 年 41 天 03:12:55」）
    cardLast: '最近发言',                                    // 文档
    cardFirst: '第一条弹幕',                                  // 文档
    cardNone: '还没说过话',                                   // 新写
    durY: '{n}年', durD: '{n}天 ',                         // 文档格式

    // ---- 取名 --------------------------------------------------------------
    nickTitle: '给自己取个名字吧',                             // 文档
    nickSub: '弹幕里会显示这个名字',
    nickBoard: '昵称会出现在排行榜和其他观众的直播间里',              // 陪伴榜(board.js)                            // 新写
    nickLog: '你在本站的聊天会被记录 用于改进作品',                    // 会话记录(sessionlog.js)
    nickAvatar: '选个头像',                                  // 新写
    nickPlaceholders: ['比如：小林', '比如：阿柚', '比如：橘子汽水'], // 文档
    nickYourName: '你的名字',                                 // 文档
    nickOk: '确定',                                         // 新写
    nickLater: '以后再说',                                    // 新写
    nickChecking: '检查中…',                                 // 文档
    nickPresetNames: { default: '默认', cat: '小猫', umbrella: '雨伞', lamp: '台灯', cocoa: '热可可', star: '星星', chair: '椅子' }, // 文档

    // ---- 回放播放器 ---------------------------------------------------------
    vodReplay: '弹幕回放',                                   // 文档
    vodChatToggle: '弹幕',                                  // 新写
    vodChatOff: '弹幕回放已关闭',                              // 新写
    vodChatWait: '弹幕会跟着进度出来',                          // 新写
    vodDesc: '简介',                                        // 新写
    vodNoDesc: '这场没有写简介',                               // 新写
    vodComments: '评论',                                     // 新写
    vodNoComments: '还没有评论',                               // 新写
    vodSpeed: '倍速',                                       // 新写
    vodSpeeds: [0.5, 1, 1.5, 2],                             // 文档
    close: '关闭',                                          // 新写

    // ---- 提问箱 -------------------------------------------------------------
    qboxTitle: '提问箱',                                     // 文档
    qboxPh: '想问雾雾什么？',                                  // 新写
    qboxNote: '提交后不能撤回，雾雾会在直播里回答',                 // 文档（文案审校）
    qboxSubmit: '提交',                                     // 新写
    qboxSent: '提交好了，雾雾会在直播里回答',                     // 新写（文案审校）
    qboxQueue: '前面还有{n}个问题',                          // 文档
    qboxAnon: '匿名',                                       // 新写
    qboxHistory: '回答过的问题',                               // 新写
    qboxHistoryEmpty: '还没有回答过的问题',                      // 新写
    qboxQ: '问', qboxA: '答',                                // 新写

    // ---- 手写标签（做成了图片 img/ui/hw-*.svg，改字要重新生成） -----------------
    hw: { vods: '录播都在这儿啦', fanart: '大家画的我（小声）', qbox: '想问什么都可以', members: '谢谢一直陪着我的大家' }, // 新写（冷白版不再显示）

    // ---- v5 冷白版新增 --------------------------------------------------------
    gateBtn: '点击进入直播间',                                // 新写
    gateSub: '浏览器默认不自动播放声音，点一下就好',                 // 新写
    toggleSafe: '减少闪烁',                                   // 新写
    presLong: '{h}小时{m}分{s}秒', cardDeleted: '被删除的发言', cardDeletedN: '{n}条',
    presMin: '{m}分钟',                                       // 新写
    presHour: '{h}小时{m}分钟',                                // 新写
    watchedFor: '已观看 {dur}',                                // 新写
    photoOpen: '查看大图',                                     // 新写
    clipSub: '直播切片',                                       // 新写
    nickLabel: '昵称',                                         // 新写
    nickSentence: '起一个你自己的名字吧',                          // 同 name-rules level1.fake
    bellHintText: '开播提醒打开后，每晚九点开播会提醒你',              // 新写
    bellHintOk: '开启',                                        // 新写
    bellHintNo: '不用了',                                      // 新写

    // ---- v5-plot3：平台的声音 --------------------------------------------------
    sysTitle: '平台提示',                                      // 新写
    quizTitle: '开启双人自习前，请确认',                         // plot3 §5
    rrHead: '推荐直播间', rrQ: '你喜欢雾雾的房间吗？', rrQ3: '她喜欢你的房间。', rrLike: '喜欢', rrClose: '关闭', // plot3 §5
    ecAudienceHead: '本场观众{n}人', ecWatched: '观看 {dur}',       // plot3 end card（site.json 的 endcardAudience 是旧的一整行，不用）
    hidSees: '她看得见你', hidDont: '不要答应', hidRule: '看着她 她就不动', // 白底白字，选中才看得见
    // ---- plot3 §18 / §20 / §22 ----
    trendRank: '自习区 · 热门直播第{n}名', trendFirst: '热门直播第1名',     // §18.2
    youthTitle: '青少年模式',
    youthText: '为呵护未成年人健康成长，本平台推出青少年模式。该模式下，平台将对使用时段、时长和可浏览的内容进行限制。请监护人主动选择，并设置监护密码。',
    mateTitle: '同桌模式', mateText: '为呵护你的健康，本直播间推出「同桌模式」。该模式下，雾雾会一直陪着你。',
    youthEnter: '进入青少年模式', youthOk: '我知道了', youthOn: '青少年模式已开启',
    gateHeadphones: '建议戴耳机',                                // §18.3
    ntTip: '建议打开浏览器通知，体验更完整', ntOpen: '打开', ntWhere: '在哪打开？',
    ntOn: '通知已打开', ntBlocked: '通知被拦截了', ntUnsupported: '这个浏览器收不到通知',
    notifyTestTitle: '通知已打开', notifyTestBody: '以后开播提醒和私信会出现在这里',
    nhTitle: '在哪打开通知', nhYou: '你在用', nhFoot: '改完以后刷新一下页面就好',
    nhRows: [
      { k: 'chrome', name: 'Chrome / Edge', text: '点地址栏左边的图标 → 通知 → 允许' },
      { k: 'firefox', name: 'Firefox', text: '点地址栏左边的小锁 → 权限 → 发送通知' },
      { k: 'safari', name: 'Safari（Mac）', text: '菜单栏 Safari → 设置 → 网站 → 通知，找到本站，选「允许」' },
      { k: 'sys', name: '系统设置', text: 'Windows：设置 → 系统 → 通知，也看看专注助手是不是开着。macOS：系统设置 → 通知 → 你用的浏览器',
        win: 'Windows：设置 → 系统 → 通知，也看看专注助手是不是开着', mac: 'macOS：系统设置 → 通知 → 找到你用的浏览器，打开「允许通知」' },
      { k: 'iphone', name: 'iPhone', text: 'Safari 里打开的网页收不到通知，只有添加到主屏幕的网页可以' },
      { k: 'wechat', name: '微信里打开的', text: '微信自带的浏览器不支持通知，点右上角「···」，选「在浏览器打开」' },
    ],
    ecTotal: '本场观众{n}人', ecSameDevice: '与你同一设备：{n}人', ecTop: '观看最久', // §18.4
    joinLine: '{name} 进入直播间', joinTail: '进入直播间',
    vodBy: '{name} 上传', vodPlaysTail: '次播放',
    scTag: '醒目留言',                                           // §20
    fraudTag: '反诈提醒',                                        // §22
    dmHead: '私信', dmNow: '刚刚',
    flamesTitle: '人身上三把火', flamesAria: '还剩{n}把火',            // §19
    // ---- 第 2 版 §8.4 平台的东西 ----
    adTag: '广告', adNearby1: '同城自习', adNearby2: '她就在你附近', adNearby3: '距离 0.0km', adGone: '该广告已下线',
    recsTitle: '猜你喜欢',
    cmtDeleted: '该评论已被删除', cmtImgMissing: '[图片]',
    cardHome: '个人主页', cardHomeLink: '小站', cardHomeNote: '停在第1天',
    annivPin: '置顶', annivTitle: '自习室1000天 · 谢谢大家陪伴', annivSub: '第1000天 · {date}', annivAlt: '小自习君和大家手拉手站成一排',
    // 推荐栏的占位条目（文案组换正式的）：{title, thumb, plays, by, dur}
    recsPh: [
      { title: '【自习】凌晨四点的图书馆 白噪音陪你学', thumb: 'img/thumbs/d0001.jpg', plays: 31877, by: '一盏台灯', dur: '3:58:20' },
      { title: '考研倒计时 和我一起刷完这一章', thumb: 'img/room/room_day.jpg', plays: 12409, by: '上岸小分队', dur: '2:41:07' },
      { title: '雨天自习 雨声加翻书声 不说话版', thumb: 'img/room/room_night.jpg', plays: 8632, by: '听雨', dur: '5:00:00' },
      { title: '番茄钟陪学25分钟一轮 一起专注', thumb: 'img/scene/brb.jpg', plays: 20513, by: '番茄钟', dur: '1:30:00' },
      { title: '【学习vlog】宿舍熄灯以后', thumb: 'img/scene/xiaolin_cam.jpg', plays: 4410, by: '小林在自习', dur: '18:42' },
      { title: '期末周 通宵自习室实录', thumb: 'img/real/realcam.jpg', plays: 15022, by: '夜猫子', dur: '6:12:33' },
    ],
    // 坏掉以后的标题（猎奇站那种），按顺序替换
    recsX: [
      { t: '【慎入】第868天原片', by: '游客' },
      { t: '雾雾真容', by: '未登录用户' },
      { t: '空椅子4小时', by: '在吗' },
      { t: '截图里多一个人 你们看聊天栏左边', by: '游客' },
      { t: '一排都是她', by: '游客' },
      { t: '【原片】雾雾转过来了', by: '未登录用户' },
    ],
  };

  // 简单模板：fmt('在线观众（{n}）', {n: 4})
  WW.uiFmt = function (s, vars) {
    return String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : ''));
  };
})(window);
