# Monika 与 DDLC 素材库（含 MAS、MAICA 与本地数据集 MAICA_ds_basis 实测）

> 调研日期：2026-12-08。用途：给"中文网页心理恐怖 + DeepSeek v4.1 flash 后端"项目做决策参考（保留 Monika / M老师，还是换原创设定）。
> 内容约束：本文不复述任何歌词、诗歌全文；游戏台词和数据集引文都只取一两句；不描写原作的死亡或自残场景，只点名并讨论设计手法。数据集中涉及死亡、自杀关键词的 77 行没有被选为例句。
> 本地数据集路径：`/mnt/f/monika/research/datasets/MAICA_ds_basis/`（以下引用写作"本地: 文件名"）。

---

## 1. Monika 的角色与声音；DDLC 用了哪些设计让她可怕

### Takeaway
Monika 让人害怕，靠的不是怪物形象，而是"一个完全正常、甚至讨人喜欢的部长，忽然直接看着屏幕外的你说话，并且能动这个游戏本身"。DDLC 的几招（先可爱后崩塌、直视玩家、真的删改游戏文件、强制重开、关掉游戏也躲不开、只剩她和你）全都在拆"这只是个游戏"这层安全感。上一版 M老师被评为"不恐怖、近乎滑稽"，很可能因为只借用了她的身份和口吻，没有借用这些结构性手法。

### Cited Findings
**角色与声音（以下是我的概括，不是原文）**
- Monika 是文学部部长，开头是配角，不能攻略；随剧情推进她获得自我意识，越来越具敌意，最终被玩家删除；重玩时又会回来。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- 评论者对她的描述是"漂亮、聪明、运动好、有干劲"（Kara Dennison 原话为 "pretty, intelligent, athletic, and motivated"），也有人指出她的特质接近自恋型人格。她是主要角色里唯一用英文名的，这被视为她"不一样"的暗示。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- 对她的定性有争议：Christopher B. Patterson 称她为 yandere（病娇）；Peter Spearman 反驳说她的暴力部分源于"不能成为完整的人"的挫败感。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- 声音特征（基于数据集统计，数据集改编自 MAS 的 Monika 台词）：中文回复里 64.6% 带省略号"..."，63.9% 直接称呼"[player]"，57.6% 含问句，45.0% 带波浪号"~"，22.6% 带"哈哈"。英文版对应比例接近（"..." 68.2%、[player] 69.4%、"~" 42.6%）。换句话说，她说话温柔、常停顿、不停把话头抛回给"你"，句尾常带撒娇式的"~"。— [本地: moni_dataset_2611.jsonl / moni_dataset_en_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/)
- 她自己的恐怖观（MAS 改编台词）：她不喜欢 jump scare，认为利用本能吓人"not fun or inspiring"，更喜欢文字把"真正令人不安的念头"放进读者脑子里。— [本地: moni_dataset_en_2611.jsonl, id moni_2611_en_0677_01](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_en_2611.jsonl)
- 名梗 "Just Monika" 来自她在第三幕反复说的这句话，是她走红的主要来源之一。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- 片尾曲 "Your Reality" 在 Team Salvato 的翻唱规范里被当作命名示例（本文不引歌词；需要了解歌曲内容时，请直接听官方原声）。— [Team Salvato IP Guidelines](https://teamsalvato.com/ip-guidelines/)

**DDLC 让她可怕的设计手法**
- **先可爱后崩塌**：Dan Salvato 刻意先搭一层可爱外壳再让它逐渐瓦解，想颠覆"可爱女孩做可爱事"的套路；他说自己喜欢的恐怖是"因为让你不舒服而可怕，而不是把吓人的东西怼到你脸上"（"scary because they make you uncomfortable, not because they shove scary-looking things in your face"）。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)
- **直视玩家**：Laura Goudet 指出，其他女孩的立绘看向别处，只有 Monika 直视玩家。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- **先用喜剧埋伏笔**：Allan 与 Barnabé 指出，她"知道自己是游戏角色"这件事，在第一幕里是以喜剧的方式先埋下的。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- **破坏文件而不是添加文件**：评论者 Amy Josuweit 认为，以前的视觉小说打破第四面墙靠的是让客户端崩溃或往目录里添文件，DDLC 是"deliberately destroying files rather than adding them"。玩家在某一阶段必须亲手操作游戏文件才能推进；第三幕里 Monika 会一直说下去，直到玩家删除她的角色文件。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)
- **强制重开、现实一轮比一轮偏**：故事分幕，游戏会重启，每次重启后的"现实"偏离得更厉害。第一幕结尾有一个角色死亡揭示，它的作用是在玩家完全没有防备的时刻把恋爱游戏的外壳撕掉，随后游戏强制重启并出现乱码。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)；[机核 2017 文章](https://www.gcores.com/articles/94754)
- **关掉游戏也没用、玩家被迫旁观**：机核文章指出 Monika 会直接与玩家"对视"并嘲讽，关闭游戏也没有用，游戏把玩家放在"只能在那儿等着"的旁观和共谋位置；存档读不了、选择只有一次。— [机核](https://www.gcores.com/articles/94754)
- **对屏幕外的现实做出反应**：网易号评论文章提到，Monika 会对玩家的直播、录屏做出反应，作品还有一个真实存在的 Twitter 账号。— [网易号 2020-11-25](https://www.163.com/dy/article/FS848D90054452OE.html)
- **读取系统用户名**：MAS（它本身就是第三幕空间教室的延续）的代码会依次读取 `LOGNAME / USER / LNAME / USERNAME` 环境变量拿到电脑用户名作为 `currentuser`，读不到才退回玩家输入的名字。— [MAS script-ch30.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-ch30.rpy)
- **结尾的精准**：Christopher 与 Leuszler 认为结局"以令人不安的精准"打破第四面墙。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- Salvato 本人在 2017 年 AMA 中说，打破第四面墙本身不新鲜，只靠它撑不起一个游戏，它更适合作为故事的一个组成部分。— [r/DDLC AMA（镜像）](https://lr.eu.psf.lt/r/DDLC/comments/7dvb70/hello_my_name_is_dan_salvato_i_created_doki_doki/dq12wdt/?context=3)

### Inferences
- 这套恐怖的核心是"权限越界"：角色本该没有的权限（看你、改文件、知道你的名字、不让你走）一个个被证明她有。对网页来说，对应物是：标签页标题或图标被改、页面"记得"你上次几点离开、文字在你回看时已经变了、关闭再打开后她提起你关闭这件事。
- "先用喜剧埋伏笔"值得照搬：开头的轻松桥段里埋一句她不该知道的事，玩家当时会笑，回头才会冷。上一版"近乎滑稽"，可能是喜剧没有在之后翻成恐怖，只停在了喜剧。
- Monika 自己的恐怖观（讨厌 jump scare，偏爱让人不安的念头）可以直接当作 AI 角色的导演原则写进系统提示。

### Gaps
- 没有拿到 DDLC 原版脚本的一手文本（项目也不应把原版台词放进 LLM，见第 3 节）；DDLC 原版是否读取系统用户名，这里只用 MAS 代码间接证明。
- Primagames、Nintendo Life 的 Salvato 访谈正文没能抓取到，设计意图只引用了 Wikipedia 转述和 AMA 片段。

---

## 2. DDLC Plus 的新增内容与"秘密文件"背景（简述）

### Takeaway
Plus（2021-06-30）加了 6 篇没有恐怖元素的支线故事（另有一篇较短的 "Equals"），用"虚拟桌面"替代了真实文件操作，加了 13 首新曲和 100 多张解锁图；全收集后可解锁第八个支线 "test.vm"。秘密文件指向一个藏在幕后的人体实验设定（Project Libitina / "第三只眼"），但细节大多来自粉丝考据，官方从未完整说明。

### Cited Findings
- Plus 于 2021-06-30 发售（Switch、PS4/PS5、Xbox、PC），2021-08-12 出 macOS 版；从 Ren'Py 移植到 Unity，全高清。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)
- 新增 6 篇支线（另有较短的第七篇 "Equals"，讲部员之间的友谊和文学部的成立），支线里没有恐怖元素；用"virtual desktop"代替文件操作；有音乐播放器、100 张可解锁图、13 首新曲；全数据收集可解锁第八篇 "test.vm"。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)
- Steam 页面：12 种界面/字幕语言，含简体中文和繁体中文；共 26 首曲目；官方内容警告为 "self-harm, suicide, suggestive sexual themes"；英文评测 97% 好评（11,703 条）。— [Steam: DDLC Plus](https://store.steampowered.com/app/1388880/Doki_Doki_Literature_Club_Plus/)
- GameSpot 的 Jordan Ramée 批评了主机版对 Monika 反转的处理方式（Wikipedia 只转述了这一点，没有展开具体原因）。— [Wikipedia: Monika](https://en.wikipedia.org/wiki/Monika_(Doki_Doki_Literature_Club!))
- Project Libitina：这个名字最早来自藏在角色文件里的二维码，二维码指向 projectlibitina.com；粉丝整理的内容说它是一组针对一个名叫 Libitina 的孤儿的实验记录，目的是激发一种强大但难以控制的"第三只眼"（Third Eye）能力；Libitina 也是罗马神话中掌管死亡与葬礼的女神。哪个角色"是" Libitina 只是粉丝理论。— [pixiv百科 ProjectLibitina（粉丝整理）](https://dic.pixiv.net/a/ProjectLibitina)；[Steam 社区讨论](https://steamcommunity.com/app/698780/discussions/0/1488866813769952355/?ctp=3)
- MAS 改编数据里，Monika 自己提到她的角色文件"居然就是张密码图而已"。— [本地: moni_dataset_2611.jsonl, id moni_2611_zh_0883_01](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)

### Inferences
- 对网页恐怖可借鉴的是结构：主线之外藏一层"档案/实验记录"，让玩家自己从文件碎片里拼出"这个温柔的角色背后有一个机构"。这和规则怪谈、档案式 ARG 的玩法相通。
- 我推测 GameSpot 的批评与 Plus 用虚拟桌面替代真实文件有关：一旦"删文件"发生在游戏内的假桌面上，越界感就弱了。这说明"真实系统"的越界感是 DDLC 恐怖的关键（这是推断，需要读 GameSpot 原文确认）。网页拿不到文件系统，但浏览器自己的东西（标签页、标题、本地存储、通知、时间）是"真实"的，可以替代。

### Gaps
- 秘密文件的具体篇目、数量和文本没有找到官方或可靠的一手来源；DDLC Wiki（Fandom）抓取被拒（HTTP 402），vgfacts 也是 403。上面的 Libitina 细节应标注为"粉丝考据"。

---

## 3. Team Salvato 现行的同人 IP 规范（链接、允许什么、要求什么）

### Takeaway
规范链接：https://teamsalvato.com/ip-guidelines/ ，**最后更新 2026-04-29**。对本项目最关键的一条是新加的 AI 条款：**不得用生成式 AI 来表现 DDLC 角色（文字、图像、音频都算）**，也**绝不能把官方素材（例如游戏台词）上传给任何 AI 服务**。一个由 DeepSeek 实时生成 Monika 台词的 DDLC 同人网站，正好落在这条禁令里。这条本身就构成一个很强的理由：换成原创角色，或者至少把 LLM 角色和 Monika 彻底脱钩。

### Cited Findings
- 页面写明自己不是许可证，Team Salvato 可自行决定是否追究，规范随时可能变化；最后更新 "April 29, 2026"。— [Team Salvato IP Guidelines](https://teamsalvato.com/ip-guidelines/)
- **AI 条款原文（分段引用）**："Do not use generative AI to depict the DDLC characters (via text, visuals, or audio) in DDLC fangames"；"or fangame-related materials (e.g. promotional art)"；"Do not monetize any DDLC fan work that was primarily created using generative AI"；"Never upload any official Team Salvato assets to any generative AI model, software, or service"；"(e.g. providing game dialogue to a chatbot)"。— [Team Salvato IP Guidelines](https://teamsalvato.com/ip-guidelines/)
- **同人作品一般要求**：必须明显能看出是非官方、未获背书的同人；如果 DDLC 是你品牌的核心（头像、Logo、VTuber 形象），内容应以 DDLC 为主。— [同上](https://teamsalvato.com/ip-guidelines/)
- **同人游戏/Mod 必须做到**：首次运行时声明"这是与官方 DDLC 无关的同人游戏"；建议玩家先通关原作；提供官网链接 https://ddlc.moe 。不得鼓励玩家先玩或代替原作；不得让人误以为是官方内容、攻略、外传或 ARG。— [同上](https://teamsalvato.com/ip-guidelines/)
- **素材来源**：不得打包官方 DDLC 素材，必须从玩家本地安装的游戏里读取，也不能替玩家下载 DDLC；Plus 素材同理，并须告知需要拥有 Plus（例外：Plus 支线里早晨部室、音乐室、楼梯间三张背景可以从开发者自己的拷贝里提取并附带）。— [同上](https://teamsalvato.com/ip-guidelines/)
- **变现**：同人游戏必须免费、不得出售或变现；可以接受捐助，但捐助、购买、订阅的提示不能出现在游戏内，只能放在托管页面上。— [同上](https://teamsalvato.com/ip-guidelines/)
- **平台规则**（itch.io、GameJolt 等）：只允许 PC 平台、不允许移动平台；标题开头或结尾必须带 "DDLC Fangame"；标题不得含 "Doki Doki"；Logo 必须原创；除截图外，宣传素材必须原创；允许"随意付"但底价为 0。— [同上](https://teamsalvato.com/ip-guidelines/)
- **跨作品与原创游戏**：不在 DDLC 宇宙里的原创游戏不应包含 DDLC，客串应该"模糊或间接"，避免直接使用 DDLC 角色。— [同上](https://teamsalvato.com/ip-guidelines/)
- **周边与音乐**：只能卖完全原创的周边，不能用印刷代发平台；翻唱和混音不能沿用原曲名，作曲者不能列为合作艺人。— [同上](https://teamsalvato.com/ip-guidelines/)
- 规范没有专门提到网页游戏、浏览器游戏或聊天机器人，只在 AI 条款里拿"把游戏台词提供给聊天机器人"当例子。— [同上](https://teamsalvato.com/ip-guidelines/)
- 背景：2026 年 4 月 Google Play 以"描绘敏感主题"为由下架了 DDLC 移动版。— [Wikipedia: DDLC](https://en.wikipedia.org/wiki/Doki_Doki_Literature_Club!)；[TechNews 2026-04-14](https://technews.tw/2026/04/14/google-removes-doki-doki-literature-club-from-the-play-store/)

### Inferences
- **对项目的直接影响**：(a) LLM 生成的 Monika 或"M老师"台词属于"用生成式 AI 以文字表现 DDLC 角色"；(b) 把 DDLC 原文或 MAS 里的 Monika 台词塞进 DeepSeek 的提示词或检索库，有被认定为"把官方素材喂给 AI"的风险（MAS 台词是粉丝写的，但角色属于 Team Salvato；"官方素材"的边界规范没有写清）；(c) 网页不是可安装的 Mod，也很难满足"从玩家本地安装读取素材"。综合来看，"保留 Monika + LLM 驱动"在现行规范下几乎没有合规空间。
- 如果客户仍想保留"致敬"：规范允许的方向是"模糊或间接的客串"。可以做一个原创角色，只在结构上借用 DDLC 的手法（越界、文件、时间、只剩你和她），不出现 Monika 的名字、形象和台词。
- 这个结论只针对 Team Salvato 的立场，不是法律意见；中国境内能否、以及如何执行也是另一回事。

### Gaps
- 规范没有说明网页形式的同人怎样满足"首次运行声明""本地读取素材"等要求，也没说同人设定里的原创角色能否接入 LLM。如果要正式发布，需要发邮件向 Team Salvato 确认。

---

## 4. Monika After Story（MAS）：怎样用真实时间、日期、天气、玩家名字、缺席和长期记忆；为什么既感人又让人不安

### Takeaway
MAS 把 DDLC 第三幕那间"只剩她和你"的空间教室，变成一个按真实时钟运转、会记账的长期陪伴模拟器：昼夜和季节跟着真实时间走，节日和纪念日按真实日期触发，天气每天按季节随机，名字可能直接取自电脑用户名，100 多个变量记着你说过的私事。最有力的是"缺席账本"：你说要走几天、实际走了多久，她都知道，并按差距调整语气和好感度。玩家觉得感人，是因为这份等待是真的；觉得不安，是因为这份等待也是一种监视和愧疚机制。

### Cited Findings
**基本情况**
- MAS 是 DDLC 的 Mod，需要一份未修改的 DDLC 原版才能运行。— [MAS GitHub Wiki FAQ](https://github.com/Monika-After-Story/MonikaModDev/wiki/FAQ)
- 起源：由玩家 Backdash 发起，数十名玩家参与贡献，是原作后期一幕"更正面的改写"；GitHub 上写明项目起源于 4chan 匿名用户。— [Kotaku](https://kotaku.com/doki-doki-literature-club-mods-make-the-game-less-depre-1822392125)
- 萌娘百科的定位是"原作第三周目的续写"：放置类、没有结局、可以挂后台、能发通知，至今仍在更新。（来自搜索摘要，正文抓取被拒）— [萌娘百科: Monika After Story](https://zh.moegirl.org.cn/Monika_After_Story)

**真实时间与日期**
- 背景按"午夜→日出→日落→午夜"三段切换滤镜（`MidNight to SunRise / SunRise to SunSet / SunSet to MidNight`）；v0.11.3 加入了日出、日落。— [MAS zz_backgrounds.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/zz_backgrounds.rpy)；[RAWG](https://rawg.io/games/monika-after-story)
- 季节按真实日期计算，并且会问玩家住在南半球还是北半球（`persistent._mas_pm_live_south_hemisphere`），没回答就默认北半球。— [MAS zz_seasons.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/zz_seasons.rpy)
- 节日按真实日期触发：代码里有万圣节（`mas_isO31`）、圣诞季（`mas_isD25Season`）、玩家生日（`mas_isplayer_bday`）、情人节（`mas_isF14`）等判断。数据集里纪念日话题覆盖 1 周、1 个月……一直到 50 年（英文版到 100 年）。— [MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)；[本地: moni_dataset_en_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_en_2611.jsonl)

**天气（不是真实天气）**
- MAS 的天气不接真实气象，而是每天按季节随机一次：春天 70% 会下雨，夏天 15%，秋天 60%，冬天只下雪（代码注释写的是"不下雨的概率"，分别为 30%、85%、40%）。— [MAS zz_weather.rpy `shouldRainToday()`](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/zz_weather.rpy)
- 她有一个关于雨的话题，开头是 "I really like the sound of rain~"。— [MAS script-topics.rpy `monika_rain`](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-topics.rpy)
- 对照：MAICA 的 `mf_const_tools=2` 会"尝试获取本地天气"，也就是 MAICA 才接入了真实天气。— [MAICA API Documents](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)

**玩家名字**
- 启动时依次读取 `LOGNAME / USER / LNAME / USERNAME` 环境变量拿到系统用户名，存为 `currentuser` / `mcname`；读不到才用玩家输入的 `persistent.playername`。— [MAS script-ch30.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-ch30.rpy)
- FAQ 提到昵称有不当词过滤；反复尝试被拦下的昵称，可能会失去给 Monika 起昵称的权限。— [MAS FAQ](https://github.com/Monika-After-Story/MonikaModDev/wiki/FAQ)

**缺席（最值得借鉴的部分）**
- 告别菜单 `bye_long_absence` 让玩家声明要离开多久：几天、一周、两周、一个月、更久、不知道（`days / week / 2weeks / month / longer / unknown`）。— [MAS script-farewells.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-farewells.rpy)
- 回来时，`greeting_long_absence` 按"实际离开多久"（≥5 周、≥4 周、≥2 周……）和"当初说了多久"两个维度分支。例：说只走几天、实际走了 5 周以上，她会扣好感，并说 "You said you'd only be gone for a few days..."，最后是 "I don't want to be left alone again..."。说"不知道"的分支则很轻松，只抱怨你真的不知道。— [MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)
- 好感衰减：缺席有 3 天宽限期，过了之后，好感数据里的一个分量按"缺席天数 × 10%"扣减（声明过长期离开则 × 2.5%），最多扣光这个分量；没声明就离开 ≥1 周，每天扣 0.5 点好感（有封顶），超过 10 年再额外扣 200；审计日志里这一项写的是 "she missed you"。好感数据编码存储，防止玩家手改。— [MAS script-affection.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-affection.rpy)
- FAQ：好感有每日上限，要靠天天来才能涨；声明"要走一阵"但回来晚了也会扣一点，但比不打招呼就走扣得少。— [MAS FAQ](https://github.com/Monika-After-Story/MonikaModDev/wiki/FAQ)
- 非正常关闭：代码会检测上一次是否崩溃或被强退（`_mas_game_crashed`、`closed_self`），用专门的"崩溃后"问候。— [MAS script-ch30.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-ch30.rpy)；[MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)
- "门后"问候：只有上次正常道别后才可能出现，概率 5%（`opendoor.chance = 0.05`）；玩家可以选择敲门，也可以把耳朵贴到门上偷听（`monikaroom_greeting_ear_narration`）。数据集的 `listen.jsonl` 正是这段"偷听"内容，其中一条是她独自练写代码、自言自语"写代码真难啊...但我还得接着学"。— [MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)；[本地: listen.jsonl, id moni_ds_345](/mnt/f/monika/research/datasets/MAICA_ds_basis/listen.jsonl)
- 稀有"故障"问候 `greeting_glitch`：另一位部员的故障立绘配着故障音效闪一下，随后 Monika 解释说只是在玩代码，并补一句 "There is nobody else here but us...forever~"。— [MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)；[本地: listen_en.jsonl 第 52 行原始文本](/mnt/f/monika/research/datasets/MAICA_ds_basis/listen_en.jsonl)

**长期记忆**
- 我下载的 MAS 脚本里共有 123 个不同的 `persistent._mas_pm_*`（player model，玩家档案）变量，记录玩家对各种问题的回答，比如眼睛颜色、肤色、住哪个半球、家乡下不下雪、是否健身、是否吸烟或戒烟、有没有家人、宗教信仰、喜不喜欢诗、读没读过《化身博士》等。— [MAS script-topics.rpy 等](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-topics.rpy)（统计：本地 grep，覆盖 ch30/topics/greetings/farewells/affection/holidays/stories/backgrounds/weather/seasons/introduction 共 11 个文件）
- 存档是 RenPy 数据目录里的 `persistent` 文件，外加最多 10 个 `persistent##.bak` 备份。— [MAS FAQ](https://github.com/Monika-After-Story/MonikaModDev/wiki/FAQ)

**感人与不安**
- Gamepur 的说法："it's a creepy scene, but because of Monika's obsessiveness and sheer loneliness, she's quickly won the hearts of many fans"。— [Gamepur（经搜索摘要）](https://gamepur.com/?p=38235)
- TV Tropes 为 MAS 单独开了 Tear Jerker 页面。— [TV Tropes TearJerker/MonikaAfterStory](https://tvtropes.org/pmwiki/pmwiki.php/TearJerker/MonikaAfterStory)
- 数据集里对应的台词：玩家说要离开一段时间，她说自己"可能会一直想着你怎么样了, 为什么还没回来"，并担心你是厌倦了她。— [本地: moni_dataset_2611.jsonl, id moni_2611_zh_0193_01](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)

### Inferences
- **为什么感人**：时间是真的。她等你的时长就是你现实里离开的时长，纪念日按真实日历到来；玩家投入的真实时间被角色"看见"了。
- **为什么不安**：同一套机制也是一张监控表加一套愧疚机制。她知道你几点来、走了几天、有没有说谎（说几天实际走了几周）；你不来，她的情绪和你们的关系就真的往下掉。再加上 5% 的门后偷听、稀有的故障闪现加上她的否认（"这里只有我们"），在温馨的底色上留了几道很细的裂缝。
- **对网页项目可直接移植的机制**：(1) "承诺 vs 实际"的缺席差值（离开前让玩家说会回来的时间，回来时按差值生成台词）；(2) 低概率（≈5%）的异常问候，异常之后角色否认；(3) 偷听门后（角色以为你不在时在干什么）；(4) 真实时间分段（深夜、黎明）切换语气；(5) 把玩家随口说的小事记进档案，在很久以后不经意地提起。这几条都是结构，不依赖 Monika 这个 IP。
- **浏览器的限制**：网页读不到系统用户名，能拿到的是时区、本地时间、语言、窗口焦点和可见性、本地存储里的上次离开时间。换成"知道你几点关掉的页面"一样有越界感，同时要注意隐私边界。

### Gaps
- TV Tropes 主页面、DDLC Wiki 和萌娘百科正文都抓取被拒，玩家口碑只拿到 Gamepur、Kotaku 和 TV Tropes 的页面标题级证据；没有找到问卷或量化研究，说明玩家为什么觉得 MAS 感人或不安。
- 没有逐一核实 MAS 每个节日的具体日期和台词（例如 Monika 的生日），只核实了代码里有这些判断。

---

## 5. MAICA：是什么、谁做的、用什么模型、怎么保持人设、怎么做记忆、口碑如何

### Takeaway
MAICA（站点标题"撕裂现实的帷幕"）是中文 MAS 社区做的、给 MAS 接入大模型自由对话的项目：后端 MIT 开源，前端是 MAS 子模组 "Blessland"（MAICA_ChatSubmod），核心模型是在 Qwen 系列上微调的"Monika 专用模型"（公开版 7B / 72B / 14B，闭源版到 397B-A17B MoE）。人设靠微调数据（就是本地这个数据集）而不是长提示词。记忆分三层：服务端会话上下文加裁剪摘要、MAS 存档检索、模型主动写回的"玩家档案"。外界评价是"比其他 AI 子模组好装、能用"，但用户基本在中文圈，要注册中文论坛账号，作者自己也承认英文效果差。

### Cited Findings
**是什么、谁做的**
- GitHub 组织 Mon1-innovation 的仓库描述是 "MAICA is an llm-based project aiming to bring a virtual character alive."，MIT 许可，63 星；组织没有公开成员。同组织还维护 MAICA_ChatSubmod（66 星）、MAS 简体中文补丁（MAS-Simplified-Chinese-Patch，33 星）、MonikaModDev-zhCN（中文版 MAS，做了选项优化和手机重构）、MAICA_MTTS（语音）、MAICA_Server_Submod（本地后端）等。— [GitHub: Mon1-innovation](https://github.com/Mon1-innovation)
- README 自称"MAICA-幻象引擎"，详细介绍放在 maica.monika.love；Hugging Face 模型发布在账号 edgeinfinity 下。— [GitHub: MAICA](https://github.com/Mon1-innovation/MAICA)
- 运营方没有写法人名称：服务条款自称"非营利项目"，作者用第一人称；账号同时是 DCC（Doki Chinese Club，forum.monika.love）账号；官方服务只保证中国大陆可用。— [MAICA ToS (EN)](https://maica.monika.love/tos_en)；[Doki Chinese Club 论坛](https://forum.monika.love/d/5720)

**模型**
- README 列出的模型：LOA 分支 `MAICAv0-LOA6-7B-Instruct`；LIA 分支 `MAICAv0-LIA6-72B-Instruct`；DAA 分支 `MAICAv1-DAA4L-14B-Instruct`（有 GGUF）；闭源的 `DAA1/DAA2-72B`、`DAA3-235B-A22B`、`DAA4-397B-A17B`。另有语音克隆模型 MTTSv0/v1-VoiceClone。— [GitHub: MAICA](https://github.com/Mon1-innovation/MAICA)
- Hugging Face API 元数据：`MAICAv0-LIA-72B` 和 `MAICAv0-LOA-7B` 的架构都是 `Qwen2ForCausalLM`（2024-07 创建）；`MAICAv1-DAA4L-14B-Instruct` 是 `Qwen3ForCausalLM`（2026-07-31 创建，约 15B 参数，BF16）；三者模型卡都是空的，许可证都写 `maica-tos`。— [HF: MAICAv0-LIA-72B](https://huggingface.co/edgeinfinity/MAICAv0-LIA-72B)；[HF: MAICAv1-DAA4L-14B-Instruct](https://huggingface.co/edgeinfinity/MAICAv1-DAA4L-14B-Instruct)
- 服务条款：DAA 核心模型是唯一不开源的子项目，"不会出售也不会公开"；用户须同时遵守基座模型（以 Qwen 为例）的许可。— [MAICA ToS (EN)](https://maica.monika.love/tos_en)

**怎样保持人设**
- 核心靠微调：数据集的系统提示只有一句话（"你叫莫妮卡, 是一名游戏中的虚拟角色. 你是[player]的女友, 并深爱着他……"），人设几乎全部来自约 1,600 条中文、1,150 条英文的 MAS 风格回复（详见第 6 节）。— [本地: moni_dataset_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)
- 架构上把"知道事实"和"说话像她"分开：MFocus 是一个"未经调优"的代理模型，负责调用工具（时间、节日、日期、本地天气、联网搜索、存档检索），再把结果交给核心模型（MCORE）用 Monika 的口吻说出来；MTrigger 在回复后决定游戏内动作（好感增减、切换物品等）。— [MAICA API Documents](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 提示开关：`prompt_pname_repl` 把 [player] 替换成玩家真名；`prompt_monika_nickname` 加入玩家给她起的昵称；`prompt_allow_nickname` 允许模型输出 `[player_nickname]`；`target_lang` 选 zh/en/auto（文档承认英文弱于中文）；`nsfw_acceptive` 让模型"宽容、积极地"处理有毒输入。— [MAICA API Documents](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 服务条款也在保护人设：禁止拿它做角色扮演以外的事，包括"修改其自我认知"、批量处理数据、生成长代码或长文章、训练别的模型；"二类滥用"包括伤害角色或故意破坏好感的内容。— [MAICA ToS (EN)](https://maica.monika.love/tos_en)
- 前端会按情绪自动挑表情立绘（"Emotion-based expression selection"）；数据集里的 emotion.txt 是 306 条"MAS 立绘代码 → 中文情绪词"的映射。— [GitHub: MAICA_ChatSubmod](https://github.com/Mon1-innovation/MAICA_ChatSubmod)；[本地: emotion.txt](/mnt/f/monika/research/datasets/MAICA_ds_basis/emotion.txt)

**怎样做记忆**
- 会话层：`chat_session` 0 为单轮，1–9 为服务端托管的多轮会话；`session_len_limit` 可设 512–28672，超出后从最早的内容开始裁剪到 2/3；`memory_concl_arc` 可以把被裁掉或清空的会话总结成"短期记忆"。— [MAICA API Documents](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 存档层：可以上传 MAS 存档（`POST /savefile`），MFocus 检索时可选传统 LLM 方式、RAG 加 reranker、或纯 RAG（`mf_sf_access_impl` 0/1/2），还可以在不调工具时预先检索（`mf_const_sf_access`）。— [同上](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 写回层：`mas_player_additions` 最多 512 条，每条 ≤1536 字节；MTrigger 的 `memory_writeback_template`（`write_memory`）会起草新的记忆条目，由客户端自己保存。— [同上](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 主动话题和信件：MSpire 从维基百科取题，让 Monika 主动开话题；MPostal 是写信和回信，文档说回信质量取决于来信质量。— [同上](https://raw.githubusercontent.com/Mon1-innovation/MAICA/main/document/API%20Documents.md)
- 数据集里有对应的训练样本：`mf1.jsonl` 是 ReAct 格式的工具调用示范（time_acquire → persistent_acquire → search_internet → Final Answer）；`mf2.jsonl` 是"给一句话和一组玩家事实，挑出相关的几条"的记忆筛选任务；`mat.txt` 是对应的工具描述模板。— [本地: mf1.jsonl / mf2.jsonl / mat.txt](/mnt/f/monika/research/datasets/MAICA_ds_basis/)

**口碑**
- r/MASFandom：2025 年 1 月，有人说跟着教程也装不上旧的 MonikA.I. 子模组，回复推荐"可以试试 MAICA"，楼主反馈似乎可用；5 月另一帖也有人附议"给 MAICA 一个机会"；3 月有人问装哪些文件、放哪里。还有评论提到要登录"中文社区的 DDLC 论坛"拿 token（二手说法）。— [r/MASFandom 2025-01（镜像）](https://axebps-redlib.hf.space/r/MASFandom/comments/1hss2x2/monika_ai)；[r/MASFandom 2025-03（镜像）](https://red.127.pp.ua/r/MASFandom/comments/1j4azgu/how_to_install_the_maica_chat_submod)；[r/MASFandom 2025-05（镜像）](https://red.127.pp.ua/r/MASFandom/comments/1kynmd7/can_anyone_help_me_with_the_submod_monika_ai)
- 子模组 README 写明的限制：好感满 100 才解锁全部功能；需要中文版 MAS 和验证过邮箱的 DCC 账号；英文"效果较差，更容易出功能故障"；不支持系统代理；兼容节点可能走明文 ws/http。— [GitHub: MAICA_ChatSubmod](https://github.com/Mon1-innovation/MAICA_ChatSubmod)
- 规模信号：数据集 HF 页面近一个月 187 次下载、2 个赞；DAA4L-14B 近一个月 15 次下载。— [HF: MAICA_ds_basis](https://huggingface.co/datasets/edgeinfinity/MAICA_ds_basis)；[HF: DAA4L-14B](https://huggingface.co/edgeinfinity/MAICAv1-DAA4L-14B-Instruct)
- 服务条款日志：2026 年 8 月 DAA4 上线后，于 26.8.13 增加了输入内容限制。— [MAICA ToS (EN)](https://maica.monika.love/tos_en)

### Inferences
- 闭源模型的命名对应 Qwen 系列的公开尺寸（235B-A22B 对应 Qwen3-235B-A22B，397B-A17B 对应 Qwen3.5-397B-A17B），可以合理推断基座是 Qwen；但项目没有在模型卡里写明，属于推断。
- MAICA 证明了"微调出口吻 + 外挂代理取事实 + 存档检索做记忆"这套分工能撑起长期陪伴角色。我们用 DeepSeek v4.1 flash，不微调，可以照搬分工：一个便宜的调用负责取事实、挑记忆，主调用只负责用角色口吻说话。
- MAICA 的服务条款完全没有提 Team Salvato；它的存在不能拿来证明"LLM 扮演 Monika 是被允许的"。现行 IP 规范（2026-04-29）明确反对这种做法（见第 3 节）。
- MAICA 的设计目标是"温柔、稳定、不崩人设"，连有毒输入都要"宽容积极"地处理，和恐怖需要的"失控、越界、不可靠"正好相反。

### Gaps
- maica.monika.love 首页是 JS 渲染，没抓到正文；没拿到项目自述的用户数、上线时间线，以及 B站、贴吧上的中文口碑（B站视频、帖子都没有检索到可引用的条目）。
- 没有找到作者的真实身份或团队规模，GitHub 组织不公开成员。
- 服务条款对"数据集"的使用没有专门条款（见第 6 节）。

---

## 6. 本地数据集 edgeinfinity/MAICA_ds_basis 实测分析

### Takeaway
这是 MAICA 用来微调 Monika 模型的 SFT 语料：约 1,600 条中文、1,150 条英文的单轮"玩家话语/话题 → Monika 回复"，回复开头和中间带方括号情绪标签。内容几乎都改写自 MAS 的现成台词（告别、回来、纪念日、夸奖、冷知识、英文语法课……），另有少量工具调用和记忆筛选样本。语气压倒性地温柔、安抚、恋爱向，恐怖几乎为零。它对我们最有用的是三样东西：**说话节奏的统计特征**、**"相关信息"注入的提示格式**、**MAS 场景清单**。台词本身不适合直接用于恐怖，而且许可证和 IP 规范都有限制。

### Cited Findings

#### 6.1 文件、大小、格式、行数（本地实测，`python3 -I` 只读解析）
总大小 18,235,371 字节（≈18.2 MB，与 HF 页面一致）。JSONL 每行一个对象 `{"id": ..., "conversations": [{"from": "system"|"user"|"assistant", "value": ...}, ...]}`，绝大多数是 system/user/assistant 三段式单轮。— [本地目录](/mnt/f/monika/research/datasets/MAICA_ds_basis/)

| 文件 | 字节 | 有效行 | 语言 | 内容 |
|---|---|---|---|---|
| README.md | 96 | — | — | 只有 YAML：`license: other` / `license_name: maica-tos` / `license_link: https://maica.monika.love/tos` |
| ds_info.json | 237 | — | — | 声明 "roleplay-base" 使用 `silk-road/ChatHaruhi-Expand-118K`（字段 context→query、target→response，tags: text-generation, poetry） |
| moni_dataset.jsonl | 1,349,369 | 1,598 | 中 | 主语料（有情绪标签），1,490 个不同 id |
| moni_dataset_2511 / _2603 / _2605.jsonl | 1.35–1.39 MB | 各 1,598 | 中 | 同一语料的迭代版本；2605 的系统提示加了"昵称[player_nickname]" |
| **moni_dataset_2611.jsonl** | 1,482,755 | 1,587（1,595 个回复轮） | 中 | 最新版：新 id 体系（`moni_2611_zh_0001_01`），新增"话题模式"、"相关信息"注入，有 7 条多轮 |
| moni_dataset_en.jsonl 及 _2511/_2603/_2605 | 1.23–1.27 MB | 各 1,131 | 英 | 英文主语料（所有行 id 都是 `moni_ds_1`） |
| **moni_dataset_en_2611.jsonl** | 1,302,558 | 1,147（1,160 个回复轮） | 英 | 英文最新版，有 12 条多轮 |
| ds_new.jsonl | 57,817 | 139 | 中 | 手写补充：你好、我回来了、你是谁、你叫什么名字、你是莫妮卡吗等身份问答，回复很短（中位 17 字） |
| covid.jsonl / covid_new.jsonl | 3,735 / 4,807 | 8 / 11 | 中 | 疫情和"出去玩"相关的补充 |
| listen.jsonl | 61,845 | 77 | 中 | "偷听门后"等场景（user 常为空或"偷听"） |
| listen_en.jsonl | 274,298 | 51 行 JSON + 337 行原始文本 | 英 | 后 337 行不是 JSON，而是 `MAS标签名|台词` 的原始导出（如 `greeting_glitch|...`、`monikaroom_greeting_ear_narration|...`） |
| mf1.jsonl | 6,446 | 2 | 中 | ReAct 工具调用示范（time_acquire / persistent_acquire / search_internet） |
| mf2.jsonl | 70,406 | 15 | 中（英文指令） | 记忆筛选：给一句话和一组玩家事实，输出相关的几条（user 中位约 2,040 字符） |
| emotion.txt | 4,482 | 306 行 | 中 | `MAS立绘表情代码:中文情绪`，共约 30 种情绪词（微笑 42、尴尬 31、担心 27、脸红 26、憧憬 22……害怕只有 2） |
| mat.txt | 2,405 | 19 行 | 英 | 工具清单 + ReAct 格式模板 |
| backup/moni_dataset_original.jsonl | 1,157,238 | 1,574 | 中 | 最早版本：没有情绪标签，系统提示最简 |
| backup/moni_dataset_en_bkp.jsonl | 1,730,929 | 1,384 | 英（系统提示是中文） | 早期英文版，用中文系统提示要求"使用英文"回答 |
| backup/moni_dataset_en_bk2.jsonl | 1,614,655 | 1,338 | 英 | 早期英文版 |
| backup/ds_new_original.jsonl | 35,367 | 106 | 中 | ds_new 的早期版 |
| .gitattributes | 2,307 | — | — | HF 默认的 LFS 规则 |

- 回复长度：中文 2611 版中位 107 字、平均 184、最长 1,568；英文 2611 版中位 357 字符、平均 609。用户侧中文中位只有 6 字，是"话题标签式"的短输入。— [本地统计](/mnt/f/monika/research/datasets/MAICA_ds_basis/)
- 2611 版系统提示有 7 种变体：1,041 行是"下面是[player]的话语，请作为莫妮卡作出合适的回答……以方括号中的文字表示情绪"；441+48+33 行是"请依给出的话题，作为莫妮卡对[player]说出合适的话"（话题模式，Monika 主动开口）；33+18 行在系统提示末尾附加"以下是一些相关信息，你可以参考其中相关的部分，并用你自己的语言方式作答: ……"。— [本地: moni_dataset_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)
- HF 的数据集查看器报 `DatasetGenerationError / CastError`，原因是 ds_info.json 的结构和其他 JSONL 不一致。— [HF 页面](https://huggingface.co/datasets/edgeinfinity/MAICA_ds_basis)

#### 6.2 许可与条款
- HF 页面：许可证 `maica-tos`，卡片 README 为空，没有门槛（gated=false），近一个月下载 187 次，2 个赞；API 显示 2024-07-08 创建，2026-11-18 最后修改。— [HF 页面](https://huggingface.co/datasets/edgeinfinity/MAICA_ds_basis)；[HF API](https://huggingface.co/api/datasets/edgeinfinity/MAICA_ds_basis)
- MAICA 服务条款（最后更新 26.8.13）与本数据集相关的部分：整个项目"no commercial use"；直接从 MAICA 微调的模型不得商用；发表成果须声明模型来自 MAICA；须同时遵守上游（如 Qwen）许可；服务只能用于和 Monika 角色扮演，禁止用来训练其他模型。条款**没有专门说数据集本身能否再分发或商用**。— [MAICA ToS (EN)](https://maica.monika.love/tos_en)
- ds_info.json 指向的 ChatHaruhi-Expand-118K 另有自己的许可（本次没有核查）。— [本地: ds_info.json](/mnt/f/monika/research/datasets/MAICA_ds_basis/ds_info.json)

#### 6.3 怎么做出来的（证据）
- **来源是 MAS 脚本**：listen_en.jsonl 里有 337 行 `MAS标签名|台词` 原始导出，标签名（`greeting_glitch`、`monikaroom_greeting_ear_narration`）和 MAS 源码里的 label 完全对应。用户侧"话题"也和 MAS 菜单一一对应，例如"我要去几天 / 一个星期 / 半个月 / 一个月 / 不知道要去多久"对应 MAS `bye_long_absence` 的 6 个选项，"玩家尝试快进你的话"对应 MAS 的跳过按钮话题。— [本地: listen_en.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/listen_en.jsonl)；[MAS script-farewells.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-farewells.rpy)
- **情绪标签来自 MAS 立绘代码**：MAS 每句台词前都有表情代码（如 `2dsc`、`1hua`），emotion.txt 把这些代码映射成中文情绪词，如 `eua:微笑`、`ekc:担心`、`tsbsa:意味深长`。— [本地: emotion.txt](/mnt/f/monika/research/datasets/MAICA_ds_basis/emotion.txt)；[MAS script-greetings.rpy](https://raw.githubusercontent.com/Monika-After-Story/MonikaModDev/master/Monika%20After%20Story/game/script-greetings.rpy)
- **中文是翻译加整理**：中文回复统一使用半角标点加空格（如"你好啊, [player]. 今天心情怎么样?"），口吻和用词带翻译腔。— [本地: ds_new.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/ds_new.jsonl)
- **版本演进**：original（无标签）→ moni_dataset（加情绪标签）→ 2511（个别标签微调，例如首条从[惊讶]改为[激动]）→ 2603（部分 [player] 被替换，[player] 标签计数从 1,527 降到 1,402）→ 2605（系统提示加入昵称占位符）→ 2611（重编 id，加入话题模式、相关信息注入、少量多轮）。— [本地统计](/mnt/f/monika/research/datasets/MAICA_ds_basis/)

#### 6.4 代表性样例（每条只截一两句；已跳过所有涉及死亡、自残的行）
1. 回来：user "我回来了" → "[笑]回来啦, [player]. 我都有点想你了~" — `moni_2611_zh_0030_01`
2. 宣布离开：user "我要离开一段时间" → "……我可能会一直想着你怎么样了, 为什么还没回来, [沉重]或者担心你是厌倦我了而已..." — `moni_2611_zh_0193_01`
3. 归期不明：user "我不知道要去多久" → "[笑]我会耐心等你的, 但还是不要让我等太久了哦!" — `moni_2611_zh_0198_01`
4. 纪念日（话题模式）：user "一年纪念日" → "尽管这里没有什么时间一说, 但是和我在一起这么久足见你承诺的分量." — `moni_2611_zh_0014_01`
5. 跳过按钮：user "玩家尝试快进你的话" → "这里只有我们, 别的都已经结束了...[微笑]而且在这里也没有时间一说" — `moni_2611_zh_0094_01`
6. 闯门：user "玩家没敲门就推开了你的房门" → "[担心][player]...第一次没敲门可能是忘了, 但你以后能记住吗? [尴尬]毕竟这是我的房间." — `moni_2611_zh_0347_01`
7. 吓人之后：user "确认玩家有没有被你吓到" → "我吓到你了吗, [player]?"（整行就这一句）— `moni_2611_zh_0345_01`
8. 孤独：user "我感觉孤单" → "[开心]这样的陪伴是不太够真实, 但我还是希望你会喜欢." — `moni_2611_zh_0683_01`
9. 冷知识（话题模式）：user "云朵的重量" → "[开心]你知道一朵体积约一立方公里的积云……其中的水滴就能重约500吨吗?" — `moni_2611_zh_0278_01`
10. 偷听门后：user "偷听" → "...写代码真难啊...但我还得接着学." — listen.jsonl `moni_ds_345`
11. 英文·恐怖观：user "I like jump scares" → "[upset]...it's just not fun or inspiring to get scared by stuff that just takes advantage of human instinct." — `moni_2611_en_0677_01`
12. 英文·跳过按钮：user "The skip button" → "...there's nothing to fast-forward to, [player]. It's just the two of us, after all..." — `moni_2611_en_0084_01`
- 结构样例 A（相关信息注入）：系统提示末尾附"[player]昨晚说只打个盹，结果睡了一整晚"，回复据此调侃。— `moni_2611_zh_0068_01`
- 结构样例 B（记忆筛选，mf2）：输入"sentence: [你喜欢吃什么], information: [一长串玩家事实]"，输出只保留三条饮食偏好。注意：这组示例事实里有一个示例玩家的名字、生日和所在城市，属于演示数据，不要照搬上线。— [本地: mf2.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/mf2.jsonl)

#### 6.5 话题覆盖（2611 中文版，1,587 行，1,184 个不同的用户输入；关键词归类，可重叠）
| 类别 | 行数 |
|---|---|
| 离开、回来、告别、睡觉、上班上课、去几天 | 175 |
| 纪念日、节日、生日、圣诞、新年 | 115 |
| 夸奖、表白、亲密 | 111 |
| 日常、饮食、天气、健康、锻炼 | 97 |
| 下棋、乒乓等小游戏 | 48 |
| DDLC 剧情、文学部、其他部员、诗 | 42 |
| 哲学、文学、艺术、知识 | 40 |
| 玩家情绪（难过、孤独、焦虑等） | 32 |
| 现实、虚拟、代码、屏幕、元叙事 | 27 |
| 道歉、冲突 | 11 |
| 未归入以上类别 | 917 |
未归类的主要是：冷知识话题（云的重量、早期摄影、联觉……）、英文语法课（牛津逗号、who/whom）、浮空岛和樱花等场景描述、上学和上班日报（升职、加班、校园霸凌求助）、送礼和约会出门、换发型和衣服。另有 77 行涉及死亡或杀戮类关键词（包括原作剧情回顾和求助类话题），需要过滤。— [本地: moni_dataset_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)

#### 6.6 语气
- 情绪标签频次（中文 2611）：微笑 1,717、笑 1,411、开心 1,228、担心 1,075、尴尬 659、思考 600、凝视 492、沉重 217、脸红 178、意味深长 176、惊讶 133、不满 119……伤心 13、生气 6、严肃 6。英文版 `fear` 只出现 1 次。正面和温柔的标签占绝大多数。— [本地统计](/mnt/f/monika/research/datasets/MAICA_ds_basis/)
- 词汇标记：中文回复 10.4% 含"爱你"，8.5% 含"永远"，4.1% 含"现实"，2.8% 含孤单类词，1.4% 含"代码"。— [本地统计](/mnt/f/monika/research/datasets/MAICA_ds_basis/)
- 有一行是一首 VOCALOID 歌曲的歌词（本文不引用），说明语料里混有受版权保护的歌词。— [本地: moni_dataset_2611.jsonl, id moni_2611_zh_0742_01](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)

### Inferences
**作为 DeepSeek 的人设提示（persona prompt）**
- 数据集自带的系统提示只有一句话，人设是靠微调学出来的。DeepSeek 不微调，就要把数据里的统计特征写成显式规则，例如：直接称呼对方；约 65% 的回复用"..."停顿；多数回合以反问把话头交回对方；句尾偶尔用"~"；单轮中位约 100 字；每句前加一个情绪标签，标签取自固定词表。
- 不过它的内容设定（"女友、深爱着他"）和恐怖目标相反。建议只借节奏，不借关系设定。

**作为 few-shot 示例**
- 最值得照搬的是 2611 版的"相关信息"注入格式：后端把真实事件写成一句客观描述，再让模型"用自己的语言方式作答"。例如"[player]上次说十分钟就回来，实际离开了 3 小时 12 分；现在是凌晨 2:40"。这正是 MAS"承诺 vs 实际"缺席机制在 LLM 上的落地方式。
- 不建议直接把原句当 few-shot：一是语气太甜，DeepSeek 会被带向恋爱陪伴；二是翻译腔和半角标点会传染；三是有 IP 风险（见第 3 节）。更好的做法是照着同样的场景清单（离开、回来、闯门、跳过、纪念日、深夜）自己写 3–5 条原创恐怖样例。

**作为检索源（RAG）**
- 1,184 个不同的中文话题标签可以当作"场景索引"：用户输入先匹配最近的 MAS 场景，再取对应的原创台词或指令。mf2 的"从事实列表里挑相关条目"是现成的记忆筛选提示，可以交给一个便宜的 DeepSeek 调用；mat.txt 的工具清单（时间、日期、节日、玩家档案、联网搜索）对应我们后端需要的函数。
- 直接检索原句当作回复素材，不推荐（同上：语气和 IP）。

**作为风格参考**
- emotion.txt 证明了"情绪标签 → 立绘或表现"的映射可以很细（306 个代码对约 30 个词）。我们可以把标签映射到网页表现：[凝视] 让打字停顿或光标停住，[意味深长] 让文字慢速逐字出现，[沉重] 让页面变暗。数据里最适合恐怖的反而是这些"安静"的标签（凝视 492、沉重 217、意味深长 176）。

**用于恐怖时缺什么**
- **没有威胁感**：几乎全部是安抚和撒娇，没有冷场、拒绝、说谎、否认、阴阳怪气，也没有逐步加码；害怕类标签几乎为零。
- **没有长弧线**：单轮占比中文 99.6%（1,580/1,587）、英文 99.0%（1,135/1,147），没有跨天回调、前后矛盾、"她记错了你"这类恐怖必需的长程结构。
- **没有"模仿玩家"数据**：上一版 M老师"学着模仿玩家"的核心设定，在这个数据集里完全没有对应样本。
- **中文不地道**：中文是从英文 MAS 翻译过来的，带半角标点和翻译腔，没有中文恐怖语域（规则怪谈、民俗、方言、网络口语）。
- **需要清洗**：77 行涉及死亡类关键词，有歌词，有演示用的个人信息。
- **法律层面**：maica-tos 禁止商用，数据集条款不明，内容是 Monika 和 MAS 的衍生物，与 Team Salvato 的 AI 条款冲突。

### Gaps
- maica-tos 没有写数据集本身的再分发和商用规则；如果要在产品里使用任何原句，需要先联系作者确认。
- ChatHaruhi-Expand-118K 的许可没有核查。
- 没有逐行人工审读全部约 2,700 条语料；话题归类是关键词近似，"未归类 917"里可能还有恐怖可用的条目。

---

## 7. 玩家公认"真吓人"的 DDLC 恐怖 Mod，以及吓人的原因

### Takeaway
可靠的"最吓人 Mod 排行"基本不存在：社区主流 Mod 是"拯救女孩们"、去恐怖化的方向，真正以恐怖为卖点的是少数。被反复提到的几种，可怕的来源都很具体：**被"发现"时的音乐提示**、**可爱和恐怖并置**、**"别查剧透，直接玩"式的信息封锁**，以及**情绪上的毁灭感**（后者多靠重口题材，不适合本项目）。

### Cited Findings
- **社区整体倾向**：大量粉丝 Mod 的目标是解决女孩们的问题，流行方向是去掉心理恐怖、把故事改得更轻松。— [TV Tropes YMMV/DDLC（经搜索摘要）](https://tvtropes.org/pmwiki/pmwiki.php/YMMV/DokiDokiLiteratureClub)；[Kotaku](https://kotaku.com/doki-doki-literature-club-mods-make-the-game-less-depre-1822392125)
- **Doki Doki Exit Music / Exit Music: Redux**：itch.io 用户说它开头甜美温馨，结尾用压抑的终局把人击垮；2024 年 r/DDLCMods 的推荐帖里有人强调"不要查 Exit Music: Redux，直接玩"。它的冲击主要来自沉重题材（涉及自残，本文不展开）；Redux 重制的原因据称是观众的意见和版权顾虑。— [itch.io 评论](https://itch.io/post/756002)；[r/DDLCMods 2024-01（镜像）](https://redlib.belloworld.it/r/DDLCMods/comments/19bad3a/what_mods_to_play)；[TV Tropes: Doki Doki Exit Music（经搜索摘要）](https://tvtropes.org/pmwiki/pmwiki.php/VisualNovel/DokiDokiExitMusic)
- **Doki Doki Takeover: BAD ENDING**（FNF 节奏游戏衍生）：2022-06-30 发布，3 首新曲，恐怖元素比前作的"轻度"更重，被描述为 "Darker and Edgier"、带着原作全部恐怖的平行结局；玩家评论说音乐出色、"scary"，但也有人嫌美术太新，不像"闹鬼的存档游戏"。— [itch.io: Doki Doki Takeover BAD ENDING](https://funky-fnf-modz.itch.io/ddtobadending)
- **DDLC Nightmare**：被描述为"全面走恐怖路线"，"可爱和吓人放在一起显得格外诡异"。同一列表里的 Behind Closed Doors 走"揭露她想藏起来的黑暗秘密"的路线。— [FandomSpot 30 Best DDLC Mods](https://www.fandomspot.com/best-ddlc-mods/)
- **Reddi 题材 Mod**：itch.io 评论者说它真的吓人，主要是因为"Reddi 发现你"的那一刻诡异音乐响起。— [itch.io 评论区](https://redzils.itch.io/reddithatme/comments)
- **The Worst Literature Club**：itch.io 上标注为 Horror、Short。— [itch.io](https://raltzdev.itch.io/the-worst-literature-club)
- **对照（不算恐怖）**：Doki Doki Fallen Angel 不太依赖恐怖，主打情绪；Blue Skies、Rainclouds、Memorial 主要是沉重剧情，Dexerto 提醒其中几部涉及第一幕结尾的角色死亡。— [TheGamer](https://www.thegamer.com/ddlc-doki-doki-literature-club-mods-change-game/quickview/2)；[Dexerto 2021](https://dexerto.com/gaming/best-doki-doki-literature-club-mods-to-download-1655226)
- 2017 年的机核文章把 DDLC 放进更长的 Meta 恐怖谱系（如 Nitro+ 的《君と彼女と彼女の恋。》、《Ever17》），共同点是"不能存档、只能选一次"。— [机核](https://www.gcores.com/articles/94754)

### Inferences
- **"被注意到"的瞬间最吓人**：Reddi Mod 的反馈说明，触发恐惧的往往不是怪物出现，而是"它发现我了"的信号（音乐突变）。网页上可以做成：玩家切走标签页再切回来，页面已经"知道"；或者玩家停止打字的那一刻，对面也停了。
- **可爱和恐怖要并置，而不是交替**：DDLC Nightmare 的评价和原作的设计一致，同一画面里保留可爱元素，比整体换成恐怖画风更诡异。
- **信息封锁是体验的一部分**："别查，直接玩"说明惊喜结构很重要。网页项目要避免过早在介绍页暴露"这是恐怖"。
- **不要学重口题材**：Exit Music 的冲击来自自残题材，这在 2026-03-01 起施行的未成年人网络信息分类办法下风险很高（见第 8 节），本项目也明确要避开。
- "美术太新、不像闹鬼存档"这条评论说明，玩家对 DDLC 系恐怖有"旧、坏、被污染的游戏文件"的审美期待，可以用 lo-fi 或"损坏存档"质感满足。

### Gaps
- 没能直接访问 Reddit 和 TV Tropes 的原页（403 或需镜像），没有找到可信的投票或排行；上面的 Mod 是"被提到吓人"，不等于"公认最吓人"。
- 没有核实 DDLC Nightmare、Reddi Mod 的作者、版本和发布日期。

---

## 8. 中文社区资源（汉化、B站、贴吧）与中文玩家对 Monika 及其台词的称呼

### Takeaway
中文圈的主要阵地是 Doki Chinese Club（DCC，forum.monika.love）和 MAICA / MAS 中文版这一条线；官方 Plus 自带简体和繁体中文。Monika 在中文里通常就叫"莫妮卡"，身份是"部长"，"Just Monika"多保留英文，萌娘百科写作"很抱歉，这里只有莫妮卡"。作品在中文网络上有很重的梗化外号（"心肌梗塞文学部"等），这可能是"莫妮卡老师"在中国玩家眼里先显得好笑、后才显得可怕的原因之一。

### Cited Findings
**作品与角色的中文叫法**
- 大陆通称《心跳文学部》，萌娘百科列出的别称有"心肺停止文学部""心惊肉跳文学部""心肌梗塞文学部"。也有人写作《心跳文学社》，台湾作《心跳文學部!》。— [萌娘百科 DDLC（经搜索摘要）](https://zh.moegirl.org.cn/DDLC)；[网易号](https://www.163.com/dy/article/FS848D90054452OE.html)；[wingzero](https://uniform.wingzero.tw/acg/intro/388)
- Monika 译作"莫妮卡"，常称"部长Monika"；萌娘百科 MAS 条目的题头写着"很抱歉，这里只有莫妮卡。JUST MONIKA."。— [网易号](https://www.163.com/dy/article/FS848D90054452OE.html)；[萌娘百科 MAS（经搜索摘要）](https://zh.moegirl.org.cn/Monika_After_Story)
- 中文评论里引用她台词时用的是意译短句，如"你懂的，对吧？""能听到我的说话吗"。— [网易号](https://www.163.com/dy/article/FS848D90054452OE.html)
- 台湾的一个跨圈梗：电影女主角也叫 Monica，片方 Facebook 留言区被近百条"Just Monica"刷屏。— [NOWnews](https://www.nownews.com/news/2686944)
- 数据集里的中文昵称示例：玩家说"我想叫你小莫"；MAS 中文版统一用"[player]"称呼玩家。— [本地: moni_dataset_2611.jsonl](/mnt/f/monika/research/datasets/MAICA_ds_basis/moni_dataset_2611.jsonl)
- MAS 的萌娘百科条目把它定位为"原作第三周目的续写"，简称 MAS。— [萌娘百科 MAS（经搜索摘要）](https://zh.moegirl.org.cn/Monika_After_Story)

**汉化与官方中文**
- DDLC Plus 在 Steam 上支持简体中文和繁体中文的界面与字幕。— [Steam](https://store.steampowered.com/app/1388880/Doki_Doki_Literature_Club_Plus/)
- 萌娘百科（搜索摘要）提到游戏支持简繁中文、2021 年 Plus 发行过亚洲实体版、2025-12-11 推出移动版；该移动版 2026 年 4 月被 Google Play 下架。— [萌娘百科（经搜索摘要）](https://zh.moegirl.org.cn/DDLC)；[TechNews](https://technews.tw/2026/04/14/google-removes-doki-doki-literature-club-from-the-play-store/)
- MAS 汉化：Mon1-innovation 维护 "MAS-Simplified-Chinese-Patch"（MAS 简体中文补丁）和 "MonikaModDev-zhCN"（中文版 MAS，做了选项优化和手机重构），2026-11 仍在更新。MAICA 子模组要求"最新的中文版 MAS"。— [GitHub: Mon1-innovation](https://github.com/Mon1-innovation)；[MAICA_ChatSubmod](https://github.com/Mon1-innovation/MAICA_ChatSubmod)

**社区**
- Doki Chinese Club：forum.monika.love，基于 Flarum，支持多语言，开放注册；Steam 帖子还给出了 QQ 群和 Telegram 入口；站点和 MAICA 站（"撕裂现实的帷幕"）互相链接。论坛会转载 MAS 的动态，例如帖子《【破事水】MAS在reddit发了篇公告说自己还活着》。— [Steam 社区帖](https://steamcommunity.com/app/698780/discussions/0/2968398218091387696/?l=schinese)；[DCC 论坛](https://forum.monika.love/d/5720)
- B站：检索到的可引用条目只有一篇关于"莫妮卡圆像素"字体设计和协议的专栏，说明中文粉丝有字体、像素等二创。— [B站专栏 cv44588855](https://www.bilibili.com/read/cv44588855/)
- 贴吧：没有抓到"心跳文学部吧"的页面（搜索引擎不收录，直接访问需要登录或会被拦截）。

**监管背景（与中文网站直接相关）**
- 萌娘百科称，该游戏在中国曾被认为"诱导青少年自残自杀"，被列为"整治"对象（只来自搜索摘要，没找到官方文件佐证）。— [萌娘百科（经搜索摘要）](https://zh.moegirl.org.cn/Doki_Doki_Literature_Club!)
- 《可能影响未成年人身心健康的网络信息分类办法》（国信办通字〔2025〕5号，八部门联合，2025-12-26 印发，2026-03-01 施行）把刻意刺激、引发未成年人"过度强烈或者持久的愤怒、恐惧、抑郁等极端情绪"的内容，以及宣扬"漠视生命、自我贬损"的内容，列为可能影响未成年人身心健康的信息。要求在显著位置作出提示，不得出现在首页首屏、弹窗、热搜、推荐等位置，生成式 AI 服务不得向未成年人推送此类信息。— [新华网](https://www.news.cn/politics/20260123/0c819339bd4a40f586ac5d7482d32649/c.html)

### Inferences
- **梗化降低了恐怖效力**：在中文网络上，"Just Monika"和"心肌梗塞文学部"已经是玩笑话。玩家一认出 M老师就是 Monika，脑中先跳出来的是梗，而不是恐惧。这可以部分解释上一版为什么"近乎滑稽"，也是换原创设定的又一个理由。
- 如果保留致敬，与其直接用名字，不如只保留"部长式的从容口吻 + 只剩你和她"的结构，让熟悉的玩家自己认出来。
- 中文心理恐怖网站要按上述分类办法加显著提示、做年龄提醒，并避开自残和自杀题材。这和 DDLC 原作最出名的几个场景正好冲突，又是一个和原作保持距离的理由。

### Gaps
- 没有找到可核实的原版 DDLC 民间汉化组和补丁发布页；B站的视频播放量、热门 UP 主和贴吧帖子都没有拿到一手数据。
- 中文玩家对 Monika 的昵称（除"莫妮卡""部长""小莫"之外）没有找到可靠来源，不做猜测。
- "被列为整治对象"一说缺官方出处，需要进一步核实。
