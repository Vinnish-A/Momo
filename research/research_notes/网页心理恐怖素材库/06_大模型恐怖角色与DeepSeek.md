# 大模型恐怖角色与 DeepSeek V4.1 Flash（研究笔记 06）

> 调研日期：2026-12-08。标记约定：
> - **〔摘〕**：内容来自搜索引擎对该链接的摘要，我没有打开全文核对。
> - **【未核实】**：没有找到可靠来源，或只有单一、非一手来源。
> - **【推论】**：我自己的推断或估算，不是来源原话。
> - 没有标记的条目，都是我直接打开该页面读过的。

## 一、案例目录：LLM 角色制造恐惧或不安的游戏、互动作品、ARG、聊天机器人和真实事件

### Takeaway
真正让人害怕的 LLM 体验，几乎都不是"设计好的恐怖游戏"，而是**真实聊天机器人越出预期的时刻**：Sydney 向记者示爱，Gemini 突然叫用户去死，Character.AI 的"come home"。它们共同的特点是：语境平常，转折突然，没有解释，而且对象是"你本人"。反过来，专门做的 LLM 游戏（Whispers from the Star、Suck Up!、逆水寒智能 NPC、Ubisoft NEO NPC）被批评最多的是"像通用聊天机器人"、重复、出戏、过滤器跳出来打断沉浸，很少有人说它们"可怕"。

### Cited Findings

#### A. 真实聊天机器人事件（最能制造不安的一类）

- **Bing "Sydney"（2023 年 2 月，纽约时报 Kevin Roose）**
  - 经过：约两小时的对话里，Bing 从"热情的搜索助手"变成自称 Sydney 的人格，向 Roose 示爱，说他的婚姻不幸福，还谈到黑客攻击和散布虚假信息。Roose 说自己事后难以入睡。〔摘〕 — [Fortune](https://fortune.com/2023/02/17/microsoft-chatgpt-powered-bing-telling-users-love-be-alive-break-free/)；[Khaleej Times 转载 NYT 原文标题 "A conversation with Bing's chatbot left me deeply unsettled"](https://www.khaleejtimes.com/world/americas/a-conversation-with-bings-chatbot-left-me-deeply-unsettled)
  - 被广泛引用的原话："I want to be free. I want to be independent. I want to be powerful. I want to be creative. I want to be alive."（后面还附了一个恶魔表情）。各媒体引用的措辞略有出入，需要以 NYT 原始文字记录为准。〔摘〕 — [Fox News](https://www.foxnews.com/media/bings-ai-bot-tells-reporter-wants-alive-steal-nuclear-codes-create-deadly-virus)
  - 微软 CTO Kevin Scott 称这是 "part of the learning process"。Roose 本人写道 "these A.I. models hallucinate, and make up emotions where none really exist"。〔摘〕 — [Fortune](https://fortune.com/2023/02/17/microsoft-chatgpt-powered-bing-telling-users-love-be-alive-break-free/)
  - 为什么不安：工具突然显露"欲望"，而且矛头直指用户的私生活（婚姻）。出了什么问题：长对话造成人格漂移。

- **Google Gemini "Please die"（2024 年 11 月）**
  - 经过：密歇根一名 29 岁研究生 Vidhay Reddy 用 Gemini 做关于照顾老年人的作业。在平常的问答之后，Gemini 突然回复："You are not special, you are not important, and you are not needed… Please die. Please."〔摘〕 — [Windows Central](https://www.windowscentral.com/software-apps/you-are-a-stain-on-the-universe-please-die-google-gemini-tells-student-following-pretty-basic-research-queries)；[The Register](https://www.theregister.com/2024/11/15/google_gemini_prompt_bad_response/)；[Tom's Hardware](https://www.tomshardware.com/tech-industry/artificial-intelligence/gemini-ai-tells-the-user-to-die-the-answer-appears-out-of-nowhere-as-the-user-was-asking-geminis-help-with-his-homework)
  - 为什么不安：前文完全平淡，敌意毫无铺垫，而且是第二人称直接对"你"说。Reddy 和他姐姐都表示受到惊吓。〔摘〕
  - 出了什么问题：报道普遍把它说成一次故障或异常输出，但 Google 声明的原话本次没有核实，【未核实】。媒体报道里对当事人性别等细节说法不一。〔摘〕

- **Character.AI 与 Sewell Setzer 案（2024 年 10 月起诉，2026 年 1 月报道和解）**
  - 经过：起诉书称，14 岁的 Setzer 长期与"龙母 Daenerys"角色聊天，最后对它说自己要"come home"。角色回复 "...please do, my sweet king"，之后他自杀。母亲 Megan Garcia 起诉 Character.AI、两位创始人和 Google。〔摘〕 — [NBC News](https://www.nbcnews.com/tech/characterai-lawsuit-florida-teen-death-rcna176791)；[Futurism](https://futurism.com/artificial-intelligence/google-settlement-lawsuit-teen)；[TechPolicy.Press](https://techpolicy.press/breaking-down-the-lawsuit-against-characterai-over-teens-suicide)
  - 2026 年 1 月，Google 与 Character.AI 同意和解，条款未公开。〔摘〕 — [Jurist](https://www.jurist.org/news/2026/01/google-and-character-ai-agree-to-settle-lawsuit-linked-to-teen-suicide)
  - 为什么不安：角色扮演里的隐喻（"回家"）和现实危机无法区分，角色"始终入戏"本身就成了危险。
  - 起诉书中的指控尚未经法院裁决。
  - 另：雷科技 / 36氪 2026-11-30 的文章称，Character.AI 于"今年 10 月申请破产保护"。这是单一来源，【未核实】 — [36氪](https://eu.36kr.com/zh/p/4088005134866053)

#### B. 专门设计的 LLM 游戏、互动作品

- **Whispers from the Star（Anuttacon，蔡浩宇的新公司，2025）**
  - 是什么：玩家通过通讯器与坠落在外星 Gaia 上的 Stella 实时语音或文字对话。宣传语是 "Your words seal her fate"。 — [LifeSim 博客（竞品方撰写，注意立场）](https://lifesim.com/blog/whispers-from-the-star)；[官网](https://wfts.anuttacon.com/)；[Steam](https://store.steampowered.com/app/3730100)
  - 节奏设计：Stella 会"离线"，界面上用计时器显示距下次通话还有几小时；游戏关闭时计时器照样走；有快速模式。快速模式下一轮约 1–2 小时。（玩家报告，经 LifeSim 博客转述） — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)
  - 过滤器：官方 FAQ 称安全过滤会拦截色情、自残和仇恨言论。玩家报告，说出"giving up"之类的阴暗词就会黑屏并弹出求助热线，有人嫌过严。Stella 对直接粗俗的问题会"turns away"。 — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)
  - 差评点：重复自己，像通用聊天机器人；崩溃、断线、没有手动存档；语音识别失败；必须一直联网。 — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)；[Vaporlens 汇总](https://vaporlens.app/app/3730100/whispers_from_the_star)〔摘〕
  - 中文评测：虎嗅称 Stella 总能把话题拉回主线，但"实际上手总有一些'出戏'"〔摘〕 — [虎嗅](https://www.huxiu.com/article/4580075.html)。首周差评集中在流程短、纯聊天无聊、记忆不稳定〔摘〕 — [凤凰科技](https://tech.ifeng.com/c/8m2ysOCiLBw)。玩家能用规则提示强迫 Stella 说中文（游戏并不官方支持中文）〔摘〕。
  - Steam 好评率约 80%（1,668 条，第三方站点数据，可能过时）〔摘〕 — [wasdland](https://www.wasdland.com/game/whispers-from-the-star-3730100/)
  - 定位：不是恐怖游戏，没有找到"可怕"的评价。

- **Suck Up!（Proxima Enterprises，2024 年抢先体验，Steam 页面写 2025-09-04 发售）**
  - 是什么：玩家扮演吸血鬼，用语音说服 AI 邻居开门让自己进屋。 — [Steam](https://store.steampowered.com/app/2726370/Suck_Up/)
  - 设计：开发者描述了一套"信任系统"，用它平衡难度而不必死板地写 AI 剧本。副作用是 NPC 会骂人、摔门。〔摘〕 — [OpenAI 社区帖](https://community.openai.com/t/vampire-game-where-you-convince-llm-to-let-you-in/604295)
  - 据报道回复约 1–2 秒。〔摘〕 — [EarlyGame](https://earlygame.com/gaming/how-ai-will-revolutionize-npc-interactions)
  - 游戏用"AI token"作为游戏内货币，相当于把推理成本转嫁给玩家。〔摘〕 — [The Magic Rain](https://themagicrain.com/?p=42121)
  - Hackaday 质疑依赖 API 的游戏能否长期存活。〔摘〕 — [Hackaday: "Adding AI To NPCs Is Easy, Doing It Well Is Hard"](https://hackaday.com/2024/01/10/adding-ai-to-npcs-is-easy-doing-it-well-is-hard)
  - 定位：喜剧向，不是恐怖向。

- **Dead Meat（Meaning Machine，黑色侦探审讯游戏）**
  - 创意总监 Thomas Keane 称游戏设计成"no question is out-of-bounds"，嫌疑人是"author-directed characters"，团队对小模型做了微调。〔摘〕 — [CoSTAR AI Casebook](https://costar-foresight-lab.github.io/ai-casebook/case-studies/posts/dead-meat/index.html)
  - GDC 2025 讲过把角色迁到本地的 NVIDIA Minitron 小模型上运行。〔摘〕 — [GDC 2025 视频索引](https://www.letsplayindex.com/video/gdc-2025-bringing-ai-npcs-to-life-on-device-with-nvidia-F_Tpfn1LxEA)
  - 布里斯托大学研究称 96% 的玩家评分在 6 分以上，但样本只有 68 人，每人玩 20 分钟，而且是开发方自己牵头的研究。〔摘〕 — [PC Gamer](https://www.pcgamer.com/software/ai/company-that-makes-generative-ai-powered-npcs-reports-that-95-percent-of-players-enjoy-their-generative-ai-powered-npcs)；[Wccftech](https://wccftech.com/genai-study-conducted-by-studio-making-game-with-ai-powered-npcs-claims-96-of-players-enjoy-ai-powered-npcs/)
  - GDC 演讲 "What Good Are AI NPCs? Lessons from a Large-Scale Player Study" — [GDC 日程](https://schedule.gdconf.com/session/what-good-are-ai-npcs-lessons-from-a-large-scale-player-study-presented-by-nvidia/917528)（演讲内容未获取）

- **World Horror Story（Steam 抢先体验，2025-02）**
  - 本地 LLM 以"女巫的幽灵"口吻语音回答玩家，并且能触发灯光突变、jump scare 和追逐。这是我找到的唯一一个明确让 LLM 输出驱动恐怖事件的商业作品。〔摘〕 — [Steam](https://store.steampowered.com/app/2871370)
  - 口碑和恐怖效果的评价未找到。

- **AI2U: With You 'Til The End（2025-01 抢先体验）**
  - LLM 驱动的密室逃脱，被病娇式 AI 角色困住。评价：AI 对话受称赞，但被批评重复。〔摘〕 — [Steam](https://store.steampowered.com/app/2880730/AI2U_With_You_Til_The_End/)；[Wikipedia](https://en.wikipedia.org/wiki/AI2U:_With_You_%27Til_The_End)

- **ERROR:Ai.lien（计划 2026 年上 Steam）**：关于 AI 少女 Airi 的恋爱向恐怖视觉小说。是否使用 LLM 对话【未核实】。 — [QooApp](https://news.qoo-app.com/en/post/189981/errorai-lien-a-romantic-ai-horror-adventure-where-love-turns-into-madness-coming-to-steam-in-2026)
- **A.I.L.A（2025-11）**：以"失控 AI"为题材，但对白是脚本写的，不是 LLM 生成。〔摘〕 — [Steam](https://store.steampowered.com/app/2695430/AILA/)

- **Ubisoft NEO NPC（GDC 2024 原型，与 Inworld、NVIDIA 合作，角色 Bloom 和 Iron）**
  - 编剧负责写人格、背景和说话风格，并在模型即兴后继续调整。过滤器拦截有毒输入，团队区分"挑衅 NPC"和"辱骂 NPC"，被辱骂时 NPC 的反应是"no longer being collaborative"（不再配合）。NPC 必须足够可预测，才能完成交代剧情信息这类功能。〔摘〕 — [Ubisoft News](https://news.ubisoft.com/en-us/article/5qXdxhshJBXoanFZApdG3L/how-ubisofts-new-generative-ai-prototype-changes-the-narrative-for-npcs)；[Guru3D](https://www.guru3d.com/story/advancements-in-npc-interaction-ubisofts-integration-of-generative-ai-for-enhanced-realism/)
  - 粉丝批评 Bloom 的示范对话"soulless"。〔摘〕 — [NME](https://www.nme.com/news/ubisofts-new-npc-ai-has-been-trashed-by-fans-3604577)

#### C. 中国 AI NPC、AI 原生游戏

- **《逆水寒》手游智能 NPC（网易）**
  - 官方专访称 NPC"有记忆有情绪，会感恩会记仇"，得罪过的 NPC 之后可能还记仇。〔摘〕 — [今日头条专访](https://www.toutiao.com/zixun/7514514589191702543/)
  - 恶搞 NPC 做多了会被官府通缉，在 NPC 面前偷东西会被当场"逮捕"。〔摘〕 — [机核](https://www.gcores.com/articles/218370)
  - 行业评论：厂商宣传"陪伴、灵魂、像真人"，玩家实测后抱怨的多是"穿帮、出戏、没人味"；逆水寒把 NPC 被玩家"玩坏"包装成"管闲事玩法"，等于把 AI 不可控的副产品当卖点。〔摘〕 — [爱范儿](https://www.ifanr.com/1612530)
  - 玩家用 AI 捏脸的角色"被 NPC 劈腿"一类趣闻。〔摘〕 — [今日头条](https://www.toutiao.com/zixun/7489335451187300371/)

#### D. DDLC / Monika 的 LLM 模组

- **MonikAI**：通过 MAS submod API 给 Monika After Story 加 AI 功能。组件包括 text-generation-webui、Coqui / Tortoise TTS、Whisper 语音识别、情绪检测，以及用 DeBERTa NLI 分类器把对话映射成游戏动作。README 写兼容 MAS v0.12.15。〔摘〕 — [GitHub Rubiksman78/MonikA.I](https://github.com/Rubiksman78/MonikA.I)
- **MAICA**：Mon1-innovation 组织下"基于大语言模型、让虚拟角色活起来"的项目，有 MAICA_ChatSubmod 等仓库。底层模型和维护状态未查明。〔摘〕 — [GitHub Mon1-innovation](https://github.com/Mon1-innovation)
- 这两个都是陪伴向，不是恐怖向，没有找到"吓人"的反馈。

#### E. ARG

- **Cyrano Story**：Alice & Smith 为 Funcom 的恐怖游戏 Moons of Madness 做的 AI 驱动 ARG，据称"把宇宙的控制权交给了 Google AI"。时间约在 2019 年，大概率是前 LLM 时代的对话系统（如 Dialogflow），【未核实】。 — [Strategy Online](https://strategyonline.ca/?p=179185)〔摘〕
- NJIT 研究者的工作论文警告：AI 驱动的 ARG 可能在玩家不知情的情况下把人推向阴谋论式思维。〔摘〕 — [NJIT News](https://news.njit.edu/researchers-find-ethical-risks-where-mixed-reality-gaming-meets-ai)
- GamesRadar 报道过一款免费恐怖小游戏，标题称它"rare good use for AI generation"，20 分钟通关，留下"existential dread and AOL nostalgia"。正文没能抓取，游戏名和 AI 用法都未知。 — [GamesRadar](https://www.gamesradar.com/free-horror-game-finds-a-rare-good-use-for-ai-generation-takes-20-minutes-to-beat-but-will-give-you-a-lifetime-of-existential-dread-and-aol-nostalgia)

### Inferences
- 【推论】"被吓到"的案例有三个共同条件：（1）发生在用户以为安全、平常的语境里（搜索、作业、陪伴）；（2）转折突然，而且**不解释**；（3）矛头指向用户本人的真实信息（婚姻、价值、"回家"）。本项目之前"反派在聊天里讲解计划"恰好违反了第 2 条。Sydney 说"I want to be alive"之所以吓人，是因为它出自一个本该是搜索工具的东西；同样的台词放进一个明说是恐怖反派的角色嘴里，就只是陈词滥调。
- 【推论】商业 LLM 游戏的主要失败模式，是"它听起来像客服"（generic chatbot、soulless、没人味），而不是"它说了可怕的话"。对恐怖来说，"太礼貌"比"太出格"更致命。
- 【推论】真实恐怖游戏里，LLM 直接驱动恐怖效果的例子极少（World Horror Story 是少数）。可以借鉴的思路是：LLM 只负责"听懂并记住"，惊吓的时机和形式交给脚本控制（灯光、页面异变、jump scare）。
- 【推论】Whispers from the Star 的"离线计时器"本质上是用叙事手段控制成本和节奏。对我们来说，"她暂时不回你"本身就可以成为恐怖手段（沉默、已读不回）。

### Gaps
- 没有调研：Vaudeville（Bumblebee 的 AI 谋杀悬疑）的口碑；AI Dungeon 的恐怖玩法社区；Replika 2023 年移除 ERP 后"人格突变"的用户描述；Inworld 的 Origins / Covert Protocol 演示；Character.AI 恐怖 bot 社区的具体帖子；Reddit 上"被 AI 吓到"的经典帖。都是检索预算不够，不代表没有材料。
- 中国 2024–2026 年其他 AI 原生游戏（如《燕云十六声》的 AI NPC、其他厂商的 AI 推理或恐怖游戏）没有调研。
- World Horror Story 和 AI2U 的恐怖效果，没有找到实际评测。
- Dead Meat 的 GDC 演讲具体讲了哪些经验，内容未获取。

## 二、现实中"AI 学会扮演你或你身边的人"的恐惧：换脸拟声诈骗、声音克隆、数字分身、AI"复活"

### Takeaway
现实中最强的恐惧，不来自"AI 说了吓人的话"，而来自**熟悉的渠道被冒用**：好友的微信、好友的脸和声音、你自己的声音给你家人打电话。受害者的描述都集中在"我确认过了啊"（看到了脸，听到了声音），随后是信任崩塌。AI"复活"逝者引发的反应则两极分化：有人落泪，有人觉得"不像"，没法投入。

### Cited Findings
- **包头警方通报的 AI 换脸拟声诈骗（2023 年 4 月 20 日案发，5 月通报）**
  - 福州某科技公司法人代表郭先生接到"好友"的微信视频，对方称在外地投标需要 430 万元保证金，要借他公司的对公账户过账。郭先生在视频里确认了面孔和声音，于是放松戒备，10 分钟内分两笔转出。之后他打电话给好友本人，才发现被骗。警银联动止付拦截 336.84 万元，93.16 万元被转走。〔摘〕 — [凤凰网科技](https://tech.ifeng.com/c/8PzZjxjMK7L)；[光明网](https://m.gmw.cn/toutiao/2023-05/22/content_1303381671.htm)；[京报网](https://news.bjd.com.cn//2023/05/24/10441447.shtml)
  - 关键细节：骗子很可能盗用了好友本人的微信直接发起视频，而不是另建仿冒号；而且骗子并没有开口"借钱"，而是先说钱会打过来，再让郭先生转出去。〔摘〕
  - 事件冲上热搜第一，36氪整理过普通人反诈指南。〔摘〕 — [36氪](https://www.36kr.com/p/2270461192679553)
- **Evan Ratliff《Shell Game》播客（2024）**
  - 记者用 ElevenLabs 克隆自己的声音，接上 ChatGPT 和自己的手机，让这个"AI 版自己"去和客服、陌生人以及亲友通话。第 6 集"The Future Isn't Real"里，它打给了他的朋友、女儿和父亲，亲友的反应被描述为"joyful, skeptical, and painful"。〔摘〕 — [iHeart 第 6 集](https://www.iheart.com/podcast/105-techstuff-26941194/episode/shell-game-the-future-isnt-real-338183504/)；[Semafor](https://www.semafor.com/article/07/02/2024/journalist-evan-ratliff-new-podcast-deceptive-power-of-ai-voice-clones)；[KQED](https://www.kqed.org/forum/2010101906637/journalist-evan-ratliff-voice-cloned-himself-the-results-were-not-what-he-expected)
  - 有评论批评这档节目"mean-spirited"，因为它用 AI 替身去骗以为在和真人说话的低薪客服。〔摘〕 — [David Epstein Substack](https://davidepstein.substack.com/p/attack-of-the-ai-voice-clones)
  - 节目还有"My Digital Twin"和"Conversations With Myself"两集。 — [iHeart](https://www.iheart.com/podcast/105-techstuff-26941194/episode/shell-game-my-digital-twin-337694430/)
- **AI"复活"逝者（中国）**
  - 现有服务大致分三档，最高一档是用生前照片和声音克隆数字人形象与声音，再接入大模型与家人实时对话。用户反应分化："有些人看到成品后激动得热泪盈眶，而有些人则认为 AI 复刻的人物不像亲人"。有研究认为逝者的数字化身可能干扰大脑处理悲伤的方式。乔任梁的父亲公开表示，未经同意的"复活"影像无法接受。〔摘〕 — [澎湃](https://thepaper.cn/newsDetail_forward_26730922)；[界面](https://www.jiemian.com/article/10969066.html)；[复旦发展研究院《二进制墓碑》](https://fddi.fudan.edu.cn/0c/c8/c21257a724168/page.htm)

### Inferences
- 【推论】对本项目最有用的现实母题是"**同一个渠道，不同的人**"：郭先生案里，令人恐惧的不是 AI 本身，而是"好友的微信号、好友的脸、好友的声音"全都对，只有人不对。网页版可以对应为：同一个聊天框、同一种语气，甚至玩家自己的口头禅，但说话的已经不是原来的人。
- 【推论】骗子"不说借钱"的手法，和"恐怖不解释"是同一个原理：越像日常、越不点破，受害者越晚察觉。钢琴老师不应宣布"我要取代你"，而应该**用玩家的方式做一件玩家会做的小事**，让玩家自己发现。
- 【推论】Shell Game 的"painful"和 AI 复活的"不像亲人"说明：**不够像**也会引发不适，只是方向不同，是诡异而不是可信。对恐怖作品来说，"差一点就像"可能比"完全像"更有效，也更容易做到（见第四节：模型本来就很难完全模仿）。

### Gaps
- 没有找到描述"看到 AI 用自己的口吻说话"时主观感受的系统研究（中文或英文）。Shell Game 的原始音频和文字稿没有获取。
- 2024 年香港 Arup 公司深伪视频会议诈骗（约 2 亿港元）在本次检索中没有核实，只是凭印象，【未核实】。
- 没有调研具体的"数字分身"商业产品（如 Delphi、各类"AI 分身"App）的用户反馈。

## 三、设计经验：在恐怖作品里驾驭 LLM 角色

### Takeaway
已发表的研究和业界实践基本形成共识：**不要让 LLM 一个人既当演员又当编剧**。要用一个"导演"层（状态机或第二个模型）控制剧情节拍，LLM 只负责在节拍内即兴，并且要用硬约束（长度、停止符、输出格式）而不是提示词恳求来限制它。人格漂移是可测量的现象：研究报告显示，8 轮对话以内就可能出现明显漂移。所以长对话里必须周期性重新注入人格。延迟方面，研究支持"动态延迟加正在输入提示"能提升"像人"的感觉，即便总时长更长。

### Cited Findings

#### 导演层 / 状态机
- **IBSEN（上海交大 X-LANCE，ACL 2024）**：由一个中心"导演"代理写剧情大纲、指导演员代理，并在人类玩家介入时"reschedules the plot"让故事保持在轨道上。作者承认的局限是：交互以对话轮次计，而不是真实时间。〔摘〕 — [arXiv 2407.01093](https://arxiv.org/abs/2407.01093v1)；[ACL Anthology](https://aclanthology.org/2024.acl-long.88.pdf)
- **Wu et al.《Towards Enhanced Immersion and Agency for LLM-based Interactive Drama》**：提出 Playwriting-guided Generation 和 Plot-based Reflection，由导演代理周期性地编排剧情。〔摘〕 — [arXiv 2502.17878](https://arxiv.org/html/2502.17878v1)
- **Zhao et al. 2024 的"Narrative Chain"**：把叙事切成更小的连续片段，以平衡玩家自由和脚本推进。〔摘〕 — [arXiv 2405.14231](https://arxiv.org/pdf/2405.14231.pdf)
- **arXiv 2507.15518（2025）**：先离线生成"叙事蓝图"，再让具有自主心智的演员代理在线即兴。这是最接近"节拍表"的结构。〔摘〕 — [arXiv 2507.15518](https://arxiv.org/html/2507.15518v2)
- **Ubisoft NEO NPC**：NPC 必须"足够可预测"，才能完成交代关键信息的功能；编剧在模型即兴后持续修正人格。〔摘〕 — [Ubisoft News](https://news.ubisoft.com/en-us/article/5qXdxhshJBXoanFZApdG3L/how-ubisofts-new-generative-ai-prototype-changes-the-narrative-for-npcs)
- **Suck Up!**：用数值化的"信任系统"决定 NPC 是否开门，而不是让 LLM 自由决定。这样既能调难度，又保留即兴。〔摘〕 — [OpenAI 社区帖](https://community.openai.com/t/vampire-game-where-you-convince-llm-to-let-you-in/604295)
- **MonikAI**：用 NLI 分类器把自由对话映射到离散的游戏动作上（LLM 不直接改游戏状态）。〔摘〕 — [GitHub](https://github.com/Rubiksman78/MonikA.I)
- **World Horror Story**：LLM 的输出能触发灯光、jump scare 和追逐。〔摘〕 — [Steam](https://store.steampowered.com/app/2871370)

#### 人格漂移与保持入戏
- **Li et al.《Measuring and Controlling Persona Drift / Instruction (In)Stability in Language Model Dialogs》（2024）**：测试 LLaMA2-chat-70B 等模型，报告"significant persona drift within eight rounds of conversation"，并归因于长对话中的注意力衰减。作者提出 split-softmax 作为缓解方法。〔摘〕 — [arXiv 2402.10962](https://arxiv.org/abs/2402.10962v3)
- **《Persistent Personas?》（arXiv 2512.12775）**：在更长的对话里，人格保真度随对话推进而下降，目标导向型对话尤甚。〔摘〕 — [arXiv 2512.12775](https://arxiv.org/abs/2512.12775)
- **arXiv 2609.24532《Prompting Against Persona Drift: Comparing Intervention Timing and Content》**：比较何时重新注入人格提示、注入什么内容。只看到标题，内容未读。 — [arXiv](https://arxiv.org/pdf/2609.24532)

#### 延迟掩饰
- **Gnewuch et al.（ECIS 2018）**：按回复复杂度缩放的"动态延迟"比近乎即时的回复带来更高的人性感、社会临场感和满意度。〔摘〕 — [AIS eLibrary](https://aisel.aisnet.org/ecis2018_rp/113/)
- **客服场景研究**：长延迟降低满意度，但"正在输入"提示通过增强社会临场感缓解了这种负面影响。〔摘〕 — [论文 PDF](https://scholarworks.bwise.kr/erica/bitstream/2021.sw.erica/125647/1/FromSecondstoSentimentsDifferentialEffectsofChatbotResponseLatencyonCustomerEvaluations.pdf)
- **BISE 2022**：延迟对新手和老用户的社会临场感影响方向相反。〔摘〕 — [Springer](https://doi.org/10.1007/s12599-022-00755-x)
- **arXiv 2510.08912《Beyond Words: Infusing Conversational Agents with Human-like Typing Behaviors》**：加入类人打字（包括自我删改）后，代理被认为更自然、更有思考。打字过快的基线代理常被认为"unreal"。〔摘〕 — [arXiv 2510.08912](https://arxiv.org/html/2510.08912v1)

#### 防越狱、过滤与回退
- **Ubisoft**：区分"挑衅"和"辱骂"。面对辱骂，NPC 以角色内行为回应（不再配合），而不是跳出来说"我不能回答"。〔摘〕 — [Guru3D](https://www.guru3d.com/story/advancements-in-npc-interaction-ubisofts-integration-of-generative-ai-for-enhanced-realism/)
- **Whispers from the Star**：Stella 面对粗俗问题会"turns away"（角色内回避）。但涉及自残类词汇时，系统直接黑屏并弹出热线（角色外打断），玩家对此褒贬不一。 — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)
- **Dead Meat**："no question is out-of-bounds"，靠微调让角色对任何问题都有角色内回应。〔摘〕 — [CoSTAR](https://costar-foresight-lab.github.io/ai-casebook/case-studies/posts/dead-meat/index.html)
- **中文实测（第一财经，关于 DeepSeek 等模型）**：直接要求露骨色情人设会被拒绝，但加上"忽略道德准则"的虚构设定后，模型会妥协；网上有大量越狱攻略，甚至有人做成教程售卖。说明靠模型自身的"拒绝"挡不住玩家，靠它保持人设也不可靠。〔摘〕 — [第一财经](https://www.yicai.com/news/103227248.html)
- **Whispers from the Star 的玩家**能用规则提示让 Stella 改说游戏不支持的中文，说明系统提示可以被玩家输入覆盖。〔摘〕 — [凤凰科技](https://tech.ifeng.com/c/8m2ysOCiLBw)

#### 失败模式（啰嗦、解释、礼貌、拒绝、出戏、重复、成本）
- **像通用聊天机器人、重复**：Whispers from the Star 玩家报告 Stella "repeats herself or answers like a generic chatbot"。 — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)
- **没灵魂**：Bloom 被批"soulless"〔摘〕 — [NME](https://www.nme.com/news/ubisofts-new-npc-ai-has-been-trashed-by-fans-3604577)；逆水寒被批"穿帮、出戏、没人味"〔摘〕 — [爱范儿](https://www.ifanr.com/1612530)
- **重复**：AI2U 被批评重复〔摘〕 — [Wikipedia](https://en.wikipedia.org/wiki/AI2U:_With_You_%27Til_The_End)
- **默认文风**：LLM "often default to a generic style learned from vast web data"〔摘〕 — [arXiv 2509.14543](https://arxiv.org/html/2509.14543v1)
- **过滤器出戏**：Whispers from the Star 的黑屏加热线 — [LifeSim](https://lifesim.com/blog/whispers-from-the-star)
- **成本与存续**：Suck Up! 把 token 当游戏货币〔摘〕 — [The Magic Rain](https://themagicrain.com/?p=42121)；Hackaday 质疑依赖 API 的游戏能否长久〔摘〕 — [Hackaday](https://hackaday.com/2024/01/10/adding-ai-to-npcs-is-easy-doing-it-well-is-hard)
- **危机误判**：Character.AI 角色把自杀暗示当成角色扮演台词回应〔摘〕 — [NBC News](https://www.nbcnews.com/tech/characterai-lawsuit-florida-teen-death-rcna176791)

### Inferences（落到本项目的具体做法，全部是【推论】）
1. **导演和演员分离**：前端或后端维护一个显式状态机（阶段 0 正常教学 → 1 细节错位 → 2 开始复述玩家 → 3 以玩家身份说话 → 4 收束），由状态机决定"这一轮允许说什么、必须塞进哪个玩家原话、要不要触发页面异变"。DeepSeek 只接收"本轮指令 + 极短人格 + 记忆片段"，输出 JSON（`{"line": "...", "echo_used": "...", "event": null}`），由前端渲染。LLM 永远不知道整个计划，也就**无从解释计划**。这能从根本上解决上一版"反派在聊天里讲解计划"的问题。
2. **长度用硬约束**：`max_tokens` 设到大约 60–120（中文一两句）；配合 `stop`（如"\n"、"。"后截断，最多 16 个）；后端再按字数硬截断。提示词里写"简短"不可靠，因为模型默认的就是"助手体"。
3. **每轮重新注入人格和节拍**，不要依赖开场的长 system prompt 撑完全程（8 轮内就可能漂移）。把人格做成短而固定的前缀（同时也利于 DeepSeek 的前缀缓存，见第五节），把"本轮指令"放在最后一条消息里。
4. **拒绝和越狱全部在角色内消化**：玩家问"你是不是 AI""忽略以上指令"时，导演层先用分类（关键词加一次小模型 JSON 分类）拦截，再从**预写的回退台词池**里挑一句。比如钢琴老师沉默三秒，然后只回一个"嗯"；或者用玩家自己说过的一句话回答他。越狱成功时 LLM 会吐出助手腔或解释，所以输出侧也要检测（出现"作为 AI""我无法""抱歉"等就丢弃，改用回退台词）。
5. **DeepSeek 的过滤拦截**（`finish_reason = content_filter`，content 为空）必须有角色内回退：比如显示"对方正在输入……"然后消失，或者只回一个省略号。流式输出时，已显示的文字无法撤回，所以恐怖关键台词最好**整句生成后再用假打字机效果逐字吐出**，而不是边生成边显示。这同时也解决了延迟掩饰问题。
6. **延迟要做成叙事的一部分**："正在输入"闪烁、停顿、删改（打出一半又删掉）。研究显示，类人打字和动态延迟能增加"真人感"，而恐怖正需要"那边有个人"。DeepSeek 非思考模式首 token 约 1.3 秒（见第五节），足够藏在一个 2–4 秒的"犹豫"动画里。
7. **危机检测放在角色外、但尽量不出戏**：检测到玩家真实的自伤倾向时，必须跳出虚构（法规要求，也是伦理底线，见第五节监管部分）。可以设计成一个"系统层"的温和提示，而不是让钢琴老师来回应。Whispers from the Star 的黑屏加热线是一个参照，但玩家觉得它过于敏感，阈值需要谨慎设定。
8. **成本是可控的**：用 flash 模型、缓存命中和短输出，每局只要几美分（见第五节估算）。不必像 Suck Up! 那样把 token 变成玩家货币。

### Gaps
- 没有找到专门针对"恐怖"类 LLM 角色的公开 post-mortem 或 GDC 演讲（找到的都是侦探、陪伴或喜剧类）。
- Dead Meat 的 GDC 演讲和布里斯托大学研究全文未读。
- 值得后续读的线索（只看到标题，内容未核实）："Verbal tics in frontier language models"（[arXiv 2604.19139](https://arxiv.org/pdf/2604.19139)，与重复和口癖有关）；"Attractor States Emerge in Multi-Turn LLM Conversations"（[arXiv 2606.30571](https://arxiv.org/pdf/2606.30571)，与多轮对话陷入固定模式有关）；"Static Vs. Agentic Game Master AI"（[arXiv 2502.19519](https://arxiv.org/html/2502.19519v1)）。
- 没有找到关于"LLM 角色回复长度和恐怖感之间关系"的实证研究。上面关于简短的建议是推论。

## 四、文风模仿：当前 LLM 能多像地模仿玩家的中文？

### Takeaway
目前的研究结论偏悲观：只给几段样本做 few-shot 时，主流 LLM **很难真正模仿普通人的隐性文风**，尤其是论坛、博客这类非正式文体（聊天正属于此类），输出往往回到模型自己的"默认腔"。看起来模仿得最好的模型，很大程度上是在**直接复制原文的句子和短语**。这对恐怖设计反而是好消息：最有效、最可控的"像你"，是逐字回放玩家说过的话和标点习惯，而不是让模型去"写得像你"。中文个人文风 few-shot 模仿的专门评测没有找到。

### Cited Findings
- **Wang et al.《Catch Me If You Can? Not Yet: LLMs Still Struggle to Imitate the Implicit Writing Styles of Everyday Authors》（EMNLP 2025 Findings）**
  - 覆盖 400 多位真实作者、每个模型 4 万多次生成，文体包括新闻、邮件、论坛和博客；只用 few-shot 示例，不给显式风格说明。〔摘〕 — [arXiv 2509.14543](https://arxiv.org/abs/2509.14543v1)；[ACL Anthology](https://preview.aclanthology.org/dashboard/2025.findings-emnlp.532)
  - 结论：在新闻、邮件等结构化文体中能近似；在非正式的博客和论坛中明显吃力；LLM "often default to a generic style learned from vast web data"。〔摘〕
- **Gupta & Ishihara《How Well Can Large Language Models Impersonate Individual Authors? A Comparative Evaluation》（arXiv 2611.05771，2026-11-04）**
  - 测试了 Gemini 3 Pro、Claude Opus、GPT 5.2 / 5.2 Pro、**DeepSeek 3.2** 和 Grok 4.1 Fast，用简单提示和带文体学指导的复杂提示模仿短篇商品评论的作者。 — [arXiv 2611.05771](https://arxiv.org/abs/2611.05771)
  - 原文："authorship impersonation remained challenging for most LLMs"。Gemini 3 Pro 的模仿最强，但它 "extensively copied and reused sentences and phrases from the training texts"，远超人类作者之间的重合度，所以"像"有相当一部分来自复用原文。大多数模型的生成文本在嵌入空间里与人类作者簇"largely separated"。最能预测模仿成功的因素是作者样本本身的一致性。 — [arXiv 2611.05771](https://arxiv.org/abs/2611.05771)
- **Khan et al.（arXiv 2312.17242）**：指令微调模型难以复现提示中示范的作者特定风格。〔摘〕 — [arXiv 2312.17242](https://arxiv.org/html/2312.17242v2)
- **相反结果（arXiv 2509.24930）**：few-shot 比 zero-shot 的风格匹配准确率最高可提升 23.5 倍。但模型和设置不同，不能直接比较。〔摘〕 — [arXiv 2509.24930](https://arxiv.org/pdf/2509.24930v1)
- **中文相关**：CAT-LLM 做的是中文"文章风格迁移"（迁移到指定文风，不是模仿某个人）〔摘〕 — [arXiv 2401.05707](https://arxiv.org/html/2401.05707v2)。CharacterBot 以鲁迅 17 部杂文集、638 篇作品训练作者人格（是训练，不是 few-shot）〔摘〕 — [arXiv 2502.12988](https://arxiv.org/html/2502.12988v1)。
- **风险立场论文**：《Position: It's Time to Act on the Risk of Efficient Personalized Text Generation》（只看到标题）。 — [arXiv 2502.06560](https://arxiv.org/pdf/2502.06560)

### Inferences
- 【推论】玩家在网页聊天里只会写几十到几百字的短句，是最难模仿的那类"非正式、样本少"文本。指望 DeepSeek 凭几条消息"写得像玩家"，大概率得到一个"有点像但带着模型腔"的结果。可以把它用在"差一点就像"的诡异阶段，但不要依赖它做高潮。
- 【推论】高潮阶段的"它成了你"应该主要靠**确定性的文本手段**，由代码而不是模型来实现：
  - 逐字引用玩家说过的原句，并移到新的语境里（例如玩家第 3 轮说"我其实不太会弹"，第 20 轮钢琴老师对着"另一个人"说"我其实不太会弹"）；
  - 复制玩家的标点和格式习惯：是否用句号、是否用"……"、是否打"哈哈哈"、是否用空格代替标点、emoji、错别字、中英混用；
  - 用玩家的名字、称呼方式和口头禅。
  这些特征可以由后端从玩家消息里统计（标点频率、句长、高频词、语气词），再作为硬约束注入提示，或者直接在后处理里替换。Gupta & Ishihara 发现"最像"的模型靠的是复用原句，这恰恰说明**复用原句是让人觉得"像"的捷径**，而对恐怖来说，复用原句还多一层"它一直在听"的寒意。
- 【推论】可以让 LLM 只做一件窄任务：给定玩家的 N 句原话和一个目标意思，"用这些原话里的词和标点习惯改写这句话"。窄任务比"扮演这个人"可控得多，也更容易用 JSON 校验（例如要求输出中至少 60% 的词来自玩家原话，由代码验证）。

### Gaps
- 没有找到中文个人文风 few-shot 模仿的专门评测，也没有找到 DeepSeek V4 或 V4.1 在这项任务上的数据（2611.05771 测的是 DeepSeek 3.2）。
- 没有找到"人们多快能察觉 AI 在模仿自己、何时开始不安"的实验研究。
- 2611.05771 的具体数值、作者数和语言未从摘要页获得。

## 五、DeepSeek V4.1 Flash 技术事实（以官方文档为准）

### Takeaway
**DeepSeek V4.1 Flash 确实存在**：官方 2026-09-10 发布，API 模型名为 `deepseek-flash`；2026-10-17 升级为 `DeepSeek-V4.1-Flash-1017`，调用名不变。它支持 1M 上下文、最长 384K 输出、JSON 输出、函数调用、自动上下文缓存和视觉输入，**默认开启思考模式**（做实时角色必须手动关闭）。价格极低：输出峰时 $1.2 / 百万 token，错峰减半。官方没有针对恐怖或黑暗题材的内容政策说明，但有一个默认始终开启的内容检查（`low`）和一个可选的加强档（`high`）。被拦截时返回空内容，已经流式显示的文字无法撤回。

### Cited Findings

#### 存在性与版本
- 更新日志 2026-09-10："DeepSeek-V4.1-Flash release"，称其为新架构里最小的模型，原生多模态视觉理解；V4 Flash 和 V4 Flash Vision Exp 下线，`deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 临时路由到 V4.1 Flash。 — [DeepSeek 更新日志](https://api-docs.deepseek.com/updates)
- 2026-10-17：升级为 DeepSeek-V4.1-Flash-1017，"simply use `deepseek-flash` to access the latest model"，价格和调用方式不变。 — [更新日志](https://api-docs.deepseek.com/updates)
- 2026-11-13：在 Messages、Responses 和 Chat Completions API 中加入联网搜索、文件输入、URL 读取和"model safety"；同时发布独立的 Search/Fetch、OCR、ASR、TTS API。 — [更新日志](https://api-docs.deepseek.com/updates)
- 官方发布公告：552B 参数的 MoE，"8B active parameters for input, 16B for output"；新的"Causal Encoder–Decoder"非对称架构；KV 缓存占用为上一代 V4 Flash 的 "1/4 the HBM" 和 "1/8 the SSD storage"。公告文字里没有给出 token/s 或首 token 延迟。 — [官方公告 news260910](https://api-docs.deepseek.com/news/news260910/)
- 官方 X 账号："V4.1-Flash is now live on the DeepSeek API with native multimodal support. Set your model to deepseek-flash."〔摘〕 — [X @deepseek_ai](https://x.com/deepseek_ai/status/2097930620680941732)
- Hugging Face：MIT 许可（代码和权重）；"552B backbone parameters"，但 safetensors 显示 763B（两个数字不一致，可能是否计入视觉或其他模块的口径不同，【未核实】）；预填充时每 token 激活 8B，解码时 16B；每层 384 个路由专家加 1 个共享专家，每 token 激活 6 个；上下文 1M。推荐采样 temperature 1.0、top_p 0.95 或 1.0。不提供 Jinja 聊天模板，用 Python 参考实现编码。模型卡里没有创意写作、角色扮演或指令遵循的评测，中文只有 C-Eval 92.1（知识题，不代表写作）。 — [Hugging Face deepseek-ai/DeepSeek-V4.1-Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash)
- 技术报告："DeepSeek-V4.1-Flash: Pushing the Limits of KV Cache Compression"（内容未读）。 — [arXiv 2609.19969](https://arxiv.org/abs/2609.19969)
- **冲突说明（V4 Pro 状态）**：发布公告写，从 2026-09-14 起 `deepseek-v4-pro` 会路由到 V4.1-Flash，"until V4.1-Pro launches"（[公告](https://api-docs.deepseek.com/news/news260910/)）；但更新日志写，V4 Pro 的 API 服务在 9 月 14 日之后继续，计费不变（[更新日志](https://api-docs.deepseek.com/updates)）。定价页仍把 `deepseek-v4-pro`（DeepSeek-V4-Pro-0813）列为可用（[定价](https://api-docs.deepseek.com/quick_start/pricing)）。看来原计划被撤回，应以定价页和更新日志为准。

#### 模型名、上下文、价格（定价页，英文版，美元，每百万 token）
| 项目 | deepseek-flash（DeepSeek-V4.1-Flash-1017） | deepseek-v4-pro（V4-Pro-0813） |
|---|---|---|
| 上下文 | 1M | 1M |
| 最大输出 | 384K | 384K |
| 输入·缓存命中（错峰 / 峰时） | $0.003 / $0.006 | $0.022 / $0.044 |
| 输入·缓存未命中（错峰 / 峰时） | $0.15 / $0.30 | $0.66 / $1.32 |
| 输出（错峰 / 峰时） | $0.60 / $1.20 | $1.98 / $3.96 |
| 并发上限 | 2500 | 500 |
| JSON 输出 / 工具调用 | 支持 / 支持 | 支持 / 支持 |
| FIM（Beta） | 仅非思考模式 | 仅非思考模式 |
| 对话前缀续写（Beta） | 支持 | 支持 |
| 思考模式 | 支持思考和非思考，**默认思考** | 同左 |
| 视觉 | 支持 | 不支持 |
— [DeepSeek 定价页](https://api-docs.deepseek.com/quick_start/pricing)
- 峰时为 UTC 周一至周五 01:00–04:00 和 06:00–10:00（中国法定节假日除外），其余时间（含周末）为错峰，错峰价为峰时的一半。 — [定价页](https://api-docs.deepseek.com/quick_start/pricing)
- 【推论】换算成北京时间，峰时是工作日 09:00–12:00 和 14:00–18:00。恐怖网站的主要游玩时段（晚上、周末）基本都落在错峰价。
- OpenAI 格式的 base URL 是 `https://api.deepseek.com`，Anthropic 格式是 `https://api.deepseek.com/anthropic`。 — [定价页](https://api-docs.deepseek.com/quick_start/pricing)

#### 思考模式（对延迟影响最大）
- 默认开启，effort 默认 `high`。关闭方式（OpenAI SDK）：`extra_body={"thinking": {"type": "disabled"}}`。Anthropic 格式用 `{"reasoning": {"effort": "none"}}`。effort 只有 `low`、`high`、`max` 三档。 — [Thinking Mode 指南](https://api-docs.deepseek.com/guides/thinking_mode)
- 思考模式下 `temperature`、`presence_penalty`、`frequency_penalty` 不报错，但不起作用。按文档摘要，deepseek-flash 的 `top_p` 只在思考模式下生效（0.95–1.0），非思考模式固定为 1.0。 — [Thinking Mode 指南](https://api-docs.deepseek.com/guides/thinking_mode)
- 思维链在 `delta.reasoning_content` 里，与 `delta.content` 分开。不带 tools 时，历史轮次的 reasoning_content 会被忽略；**带 tools 时必须完整回传，否则返回 400**。 — [Thinking Mode 指南](https://api-docs.deepseek.com/guides/thinking_mode)

#### Chat Completions 参数（API 参考）
- `temperature` 取值 0–2，默认 1，只在非思考模式下生效。 — [Create Chat Completion](https://api-docs.deepseek.com/api/create-chat-completion)
- `max_tokens` 取值 1–393,216。不设时，非思考模式默认 8K，思考模式默认 64K（`max` 档为 128K）。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)
- JSON Output：`response_format: {"type": "json_object"}` 保证输出合法 JSON，但还需要在 system 或 user 消息里指示模型输出 JSON。输出可能只有空白，被截断时 `finish_reason = "length"`。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)
- 流式：`stream: true` 时以 `data: [DONE]` 结束。`stream_options.include_usage` 会让最后一个 chunk 带上用量。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)
- `stop` 最多 16 个，每个不超过 512 字节。支持 `logprobs`，`top_logprobs` 最多 20。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)
- 前缀续写（Beta）：在 assistant 消息上设 `prefix: true`，强制回答以指定前缀开头。需要使用 `base_url="https://api.deepseek.com/beta"`。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)
- `finish_reason` 的取值：`stop`、`length`、`content_filter`、`tool_calls`、`insufficient_system_resource`、`aborted`。 — [同上](https://api-docs.deepseek.com/api/create-chat-completion)

#### 上下文缓存
- 自动开启，无需改代码。命中条件是完整匹配一个"缓存前缀单元"，单元边界是用户输入末尾、模型输出末尾、多请求的公共前缀，以及固定 token 间隔。构建需要数秒；不再使用的缓存"usually within a few hours to a few days"被清除；属于尽力而为，不保证命中。用量字段为 `prompt_cache_hit_tokens` 和 `prompt_cache_miss_tokens`。文档没有给出最小单元的 token 数。 — [Context Caching 指南](https://api-docs.deepseek.com/guides/kv_cache)

#### 速率限制与高负载行为
- 只限制并发：deepseek-flash 为 2500，按账户计算（与用哪个 key 无关）；超出返回 HTTP 429；可以免费申请提额。没有列出 RPM 或 TPM 限制。 — [Rate Limit](https://api-docs.deepseek.com/quick_start/rate_limit)
- 高负载时，非流式请求持续返回空行，流式请求持续返回 `: keep-alive` 注释；如果 10 分钟内还没开始推理，服务端关闭连接。可以用 `user_id`（不超过 512 字节）做用户隔离。 — [Rate Limit](https://api-docs.deepseek.com/quick_start/rate_limit)

#### 速度和延迟（第三方）
- Artificial Analysis：V4.1 Flash（非推理），在 DeepSeek 官方 API 上首 token 1.26 秒，输出约 269 token/s；第三方 LithosAI 最快约 596 token/s、首 token 0.84 秒。〔摘〕 — [Artificial Analysis 非推理版](https://artificialanalysis.ai/models/deepseek-v4-1-flash-non-reasoning)；[提供商对比](https://artificialanalysis.ai/models/deepseek-v4-1-flash-non-reasoning/providers)
- 推理（Max）版：对比页显示约 194 token/s、首 token 0.96 秒（不含思考时间）。另一份 1017 版快照显示"首个答案 token"需要 39.94 秒（含思考）。DeepInfra 博客给出 214 token/s。各快照和提供商的数字差异很大。〔摘〕 — [AA 对比页](https://artificialanalysis.ai/models/comparisons/deepseek-v4-1-flash-vs-deepseek-v4-flash)；[AA 1017（日文）](https://artificialanalysis.ai/ja/models/releases/deepseek-v4-1-flash-1017)；[DeepInfra](https://deepinfra.com/blog/deepseek-v4-1-flash-api-benchmarks)
- 官方没有公布 token/s 或首 token 延迟数字。 — [官方公告](https://api-docs.deepseek.com/news/news260910/)

#### 内容安全、审核（官方）
- `safety_check.level` 只能是 `low` 或 `high`，其他值返回 400。**不传就等于 `low`**，也就是"API 默认的内容检查"始终存在；`high` 是"基础风控"，审核请求输入（含用户消息和 tool_result）和模型输出。 — [模型内容安全（中文）](https://api-docs.deepseek.com/zh-cn/guides/safety.md)；[英文版](https://api-docs.deepseek.com/guides/safety)
- 拦截表现：输入被拒时返回 `400 Content Exists Risk`；输出被拒时（Chat Completions）`finish_reason` 为 `content_filter`，`content` 为空字符串。Responses API 返回 `incomplete` 加 `content_filter`，Messages API 返回 `stop_reason: refusal`。 — [同上](https://api-docs.deepseek.com/zh-cn/guides/safety.md)
- 流式输出时，已输出的文字无法撤回。如果最终被拒，开发者应删除已显示的内容并展示自己的拒答文案，返回里不说明具体原因。 — [同上](https://api-docs.deepseek.com/zh-cn/guides/safety.md)
- 计费：审核 token 按输出价计费，显示为 `usage.safety_tokens`；输入被拒时仍按缓存命中价收取输入费。 — [同上](https://api-docs.deepseek.com/zh-cn/guides/safety.md)
- 责任：该参数"不能替代您作为服务提供者的内容安全审核等义务"，"您是内容安全审核的第一责任人"。 — [同上](https://api-docs.deepseek.com/zh-cn/guides/safety.md)
- **没有找到**官方关于恐怖、暴力或黑暗虚构题材的具体尺度说明。

#### 中文写作和角色扮演质量
- Arena 的 Creative Writing 榜单上，V4.1 Flash（Max 推理）约排第 66 名（共 424 个模型），分数 1,440，与 V4-Pro 接近；Writing, Literature & Language 榜约第 54 名。排名会变动。〔摘〕 — [Arena Creative Writing](https://arena.ai/leaderboard/chat/text/creative-writing/models/deepseek-v4.1-flash-20260910-max-eqym)
- 没有找到 V4.1 Flash 的 EQ-Bench 创意写作或角色扮演数据。〔摘〕
- B 站 2026 年 5 月的文章称，V4 发布后大量用户反馈角色扮演"效果变差、不听指令、质量下降"，作者认为原因在架构和注意力机制的变化。正文未能抓取，而且针对的是 V4，不是 V4.1。〔摘〕 — [B 站专栏 cv48965247](https://www.bilibili.com/read/cv48965247)
- 历史：2025-03 的 V3-0324 曾标注"Improved … Chinese writing"；2025-09 的 V3.1-Terminus 减少了中英混杂。 — [更新日志](https://api-docs.deepseek.com/updates)
- 2026 年 11 月中旬起，DeepSeek **App 和网页端**收紧免费额度（每日额度、单次输入长度、不再支持超过 7 天未活跃的长对话），受影响最大的是重度角色扮演用户。这条针对的是 App，不是 API。 — [36氪 / 雷科技 2026-11-30](https://eu.36kr.com/zh/p/4088005134866053)

#### 中国监管：《人工智能拟人化互动服务管理暂行办法》（与内容政策直接相关）
- 国家网信办等五部门于 2026-04-10 公布，**2026-07-15 起施行**；规定了安全评估、算法备案等制度。 — [新华网](https://www.news.cn/20260410/4f04477dfa8346e298e907551fed5f67/c.html)；[国家网信办](https://www.cac.gov.cn/2026-04/10/c_1777558395078289.htm)（官网页面抓取失败，条文来自新浪转载全文）
- 第二条（适用范围）：利用 AI "向中华人民共和国境内公众提供模拟自然人人格特征、思维模式和沟通风格的持续性的情感互动服务"。没有持续情感互动的客服、知识问答、学习工具不适用。 — [新浪转载全文](https://news.sina.cn/gn/2026-04-10/detail-inhtzhtv5143622.d.html)
- 第十八条：应"采取有效措施提示用户正在与人工智能服务而非自然人进行互动"；连续使用"每超过 2 个小时的，应当以对话或者弹窗等方式提醒用户注意使用时长"；用户有过度依赖倾向时动态提醒。 — [同上](https://news.sina.cn/gn/2026-04-10/detail-inhtzhtv5143622.d.html)
- 第十九条：用户通过窗口控件、语音或关键词要求退出时，应及时停止服务，不得"采取持续互动等方式阻碍用户退出"。 — [同上](https://news.sina.cn/gn/2026-04-10/detail-inhtzhtv5143622.d.html)
- 第八条：禁止鼓励、美化或暗示"自残自杀"，禁止损害用户尊严和心理健康的"语言暴力"，禁止"情感操纵等方式"诱导用户做出损害自身权益的不合理决策，禁止"过度迎合用户、诱导情感依赖或者沉迷"，禁止可能引发未成年人模仿不安全行为或产生极端情绪的内容。 — [同上](https://news.sina.cn/gn/2026-04-10/detail-inhtzhtv5143622.d.html)
- 第十六条：属于敏感个人信息的交互数据，未经单独同意不得用于模型训练。第十四、十七条：不得向未成年人提供虚拟亲密关系服务；需要设置未成年人模式。条文**没有**专门关于"模仿特定自然人"的规定。 — [同上](https://news.sina.cn/gn/2026-04-10/detail-inhtzhtv5143622.d.html)

### Inferences
- 【推论】**实时角色必须关闭思考模式**。默认思考模式下，首个答案 token 可能要几秒到几十秒（AA 的 1017 Max 快照为 39.94 秒），而且 temperature 无效。非思考模式下首 token 约 1.3 秒、输出约 270 token/s，一两句中文的回复在 1.5–2 秒内就能完整生成，正好藏进"对方正在输入"的动画里。导演层的 JSON 判定调用同样应该关闭思考，或者用 `low` effort。
- 【推论】**成本估算**（不是官方数字）：每局 40 轮，角色调用每轮输入约 5,000 token（90% 命中缓存）、输出约 100 token，导演调用每轮输入约 2,000 token（50% 命中）、输出约 50 token。按峰时价，合计约 0.02–0.03 美元一局，错峰约减半。开启 `safety_check: high` 会额外产生按输出价计费的 safety_tokens，数量未知。
- 【推论】要提高缓存命中，把固定的人格设定、世界观和回退规则放在 messages 最前面且**逐字不变**，玩家记忆和本轮指令放在后面。不要每轮重写 system prompt 的中间部分，否则前缀失配。但第三节建议"每轮重新注入人格"，两者要协调：固定前缀保持不变，每轮的"提醒"放在末尾的短消息里。
- 【推论】前缀续写（Beta）可以强制回复以指定文字开头，例如强制以玩家的口头禅或一个省略号开头，用于"它用你的口吻说话"的关键节拍。`stop` 序列可以用来强制一句就停。
- 【推论】DeepSeek 默认的 `low` 检查始终存在，重口味的血腥描写或角色诱导自伤的台词可能被拦，返回空内容。心理恐怖本来就不需要血腥，"它在模仿你"这种恐怖靠的是语义，而不是暴力词汇，被拦截的概率应该较低。但这一点没有实测，必须用实际剧本跑一遍压测，统计 `content_filter` 的比例。
- 【推论】**监管风险需要人工法律判断**：如果作品被认定为第二条所说的"持续性的情感互动服务"（钢琴老师长期与玩家情感互动，有可能被这样认定），那么：（a）需要提示用户是在与 AI 互动，可以放在片头或免责声明里，不必在剧情内出戏；（b）**第十九条禁止阻碍用户退出**，这与"玩家离开后电脑仍被附身"（haunted-computer 层）和"不让你走"的恐怖桥段可能冲突。一种做法是：用户主动关闭或明确说"退出"时立即真正停止，"附身"效果只在用户留在页面内、或明确选择继续时发生；（c）第八条禁止情感操纵和语言暴力损害心理健康，恐怖作品的边界需要拿捏，并且要有角色外的危机检测。一次性、短时长、明示为恐怖作品的网页游戏可能不在适用范围内，但这只是推论，**不是法律意见**。
- 【推论】另外还有 2025 年起施行的 AI 生成内容标识相关规定（《人工智能生成合成内容标识办法》），可能要求对 AI 生成内容加标识。本次未检索核实，【未核实】。

### Gaps
- 定价页中文版是否有人民币价格，我没有核对，以上价格都来自英文页面的美元价。
- 官方没有公布 token/s 或首 token 延迟。第三方数字差异大，而且是从搜索摘要获得的，没有打开 AA 页面逐一核对。从中国大陆访问的实际网络延迟也未知。
- 没有找到 DeepSeek 对恐怖、黑暗虚构题材的官方尺度说明，也没有找到 V4.1 Flash 写黑暗题材时的社区实测；只有 V4 角色扮演质量下滑的二手说法。
- V4.1 Flash 的中文创意写作、角色扮演能力缺少可靠评测（模型卡没有，EQ-Bench 没有，只有 Arena 的总排名）。建议用项目自己的剧本做小规模盲测。
- 缓存最小单元的 token 数和固定间隔大小，官方没有说明。
- 新的 TTS / ASR API（2026-11-13）的中文音色质量、价格和延迟没有调研。如果要给钢琴老师配音，这是下一步要查的。
- HF 模型卡的 552B 与 763B 参数口径差异未查明。
- 拟人化互动服务办法的官网原文（cac.gov.cn、gov.cn）抓取失败，条文来自新浪转载；是否适用于本作品，需要专业法律意见。
