# 固定台词与兜底台词审阅清单

**只供审阅。** 表中逐字摘录源码和数据里的原文，保留空格、标点、占位符和分条符号。没有改动游戏台词。判断依据见[中文写作规范](chinese-writing.md)和[模型语气说明](../Mogents/mogents/data/voice.md)。

表中只列固定文本，按用途标明弹幕、私聊、灰字和页面提示。兜底句在特定条件下才会出现，有些还会经过清洗。本次只核对了源码，没有逐句触发演出。文件名以 `site/` 开头的属于主仓，其余路径相对 `Mogents/mogents/`。

## 阶段引擎的对话兜底

原文中的 `/` 是分成两条消息的标记。下表关注分开以后仍然存在的语病。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 观众第二次提凉可可 | `刚被你说完我就没碰那杯子了` | “被你说完”容易读成挨了一顿说。观众指出的事和她不再碰杯子的原因都藏在这个被动句里。 | [`v6_stage_engine.py:374`](../Mogents/mogents/v6_stage_engine.py#L374) |
| 芝士焗饭听到门外响声 | `门外有人一直在敲铁门，听着好渗人 / 我要不要去开门看一眼?` | “门外”“敲铁门”“开门”接连出现，像先交代场景，再念出玩家要面对的选项。 | [`v6_stage_engine.py:834`](../Mogents/mogents/v6_stage_engine.py#L834) |
| 常驻发现玩家转发的内容不实 | `我刚去看了提问箱，最后一条是{last_a} / 别拿假话唬我` | 四位常驻共用核对记录的汇报句。前半句还把原答案直接嵌回话里，听不出谁在起疑。 | [`v6_stage_engine.py:865`](../Mogents/mogents/v6_stage_engine.py#L865) |
| 小满答应断网 | `好，看到你在公屏发救我我就立刻关网页` | 暗号末尾和说话人开头都是“我”，连读会把暗号和回应混在一起。 | [`v6_stage_engine.py:880`](../Mogents/mogents/v6_stage_engine.py#L880) |
| 芝士焗饭答应断网 | `千万别在公屏提我名，你发救我我就退` | “提我名”生硬，紧接着又把暗号和主语黏成了“救我我”。 | [`v6_stage_engine.py:881`](../Mogents/mogents/v6_stage_engine.py#L881) |
| 常驻勉强答应帮忙 | `那我先盯着公屏，你发救我我尽量马上退` | 四个人都用这一句。“救我我”难断开，“尽量马上”把犹豫与立刻执行挤在一起。 | [`v6_stage_engine.py:896`](../Mogents/mogents/v6_stage_engine.py#L896) |
| 常驻刚核实提问箱的记录 | `这条记录确实是真的，你打算怎么弄` | “确实是真的”重复确认，紧接着笼统反问，没有说出记录里的哪件事让这个人改变了态度。 | [`v6_stage_engine.py:903`](../Mogents/mogents/v6_stage_engine.py#L903) |
| 27 核对回放 | `我点了，黑框说视频不存在 / 你能打开就暂停看椅子后面，别发公屏` | “黑框说”把界面当成说话人。后一条连续塞进打开、暂停、看和保密四件事，像操作说明。 | [`v6_stage_engine.py:924`](../Mogents/mogents/v6_stage_engine.py#L924) |
| 27 辨认椅后人影 | `椅后站着摆手的就是小林，千万别发公屏` | “椅后站着摆手的”是压缩过的画面说明，和后半句突然转成的口头警告不连贯。 | [`v6_stage_engine.py:927`](../Mogents/mogents/v6_stage_engine.py#L927) |
| 重复点同一个动作 | `刚不才给你比划过一遍吗，那再来一次` | “刚不才”把两种反问语序混在了一起。逗号后立刻答应，前后态度突然转向。 | [`v6_stage_engine.py:962`](../Mogents/mogents/v6_stage_engine.py#L962) |
| 第三次追问第17题 | `你去翻最早第一天的旧回放了？` | “最早”“第一天”“旧”连续三次交代时间早，反问里塞了过多限定。 | [`v6_stage_engine.py:1196`](../Mogents/mogents/v6_stage_engine.py#L1196) |

## 辱骂反应与动作请求

前两条是角色弹幕，第三条是强制写进输入框的灰字。动作请求的原句还可能经过标点清洗。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 小满劝玩家撤回 | `别这么说话 快撤回` | 同一个人连说两件事，空格把劝阻和催促隔成了两块。 | [`systems/anti_deconstruct.py:202`](../Mogents/mogents/systems/anti_deconstruct.py#L202) |
| 寞寞第一次明确斥责 | `你说话真难听 我把你名字记下来了` | 先评价再宣告记名，中间用空格硬断，像通报处罚。 | [`systems/anti_deconstruct.py:217`](../Mogents/mogents/systems/anti_deconstruct.py#L217) |
| 反击升级时的输入框灰字 | `我要杀了你 你今晚跑不掉的` | 两句威胁靠空格并排，第二句重复强调威胁，恐怖感全压在狠话上。 | [`systems/anti_deconstruct.py:233`](../Mogents/mogents/systems/anti_deconstruct.py#L233) |
| 动作似曾相识 | `咦 这动作没练过怎么手自己就比出来了` | 语气词后用空格，后面又把没练过、手自己动和反问连成一串。 | [`harness.py:185`](../Mogents/mogents/harness.py#L185) |
| 第二次点同一动作 | `刚不才给你比划过一遍吗 怎么还要看` | “刚不才”语序拧巴，两个连续的问句之间只有空格。 | [`harness.py:188`](../Mogents/mogents/harness.py#L188) |
| 至少第三次点动作 | `第{prev_cnt + 1}遍了 你一直试这个想看什么` | 次数和追问之间只有空格，后半句的“试这个”也没有交代究竟在试什么。 | [`harness.py:199`](../Mogents/mogents/harness.py#L199) |
| 组合动作按规则拆分成功 | `等一下 我先看眼副屏我看着旁边屏幕慢慢比划一下` | “我先看眼副屏”和“我看着旁边屏幕”说的是同一件事，两段开头没有断开。 | [`systems/small_model_decomposer.py:452`](../Mogents/mogents/systems/small_model_decomposer.py#L452) |
| 异常阶段表演分解动作 | `看完了 拆开做给你看` | 用空格断句。“拆开做”沿用了动作分解程序的说法，对观众来说对象不清楚。 | [`systems/small_model_decomposer.py:499`](../Mogents/mogents/systems/small_model_decomposer.py#L499) |
| 没有生成动作开场白 | `等一下 我先看眼副屏把动作拆成几拍再做` | 空格后把看屏幕、拆节拍和表演压成一句，像照读后台的处理步骤。 | [`systems/small_model_decomposer.py:501`](../Mogents/mogents/systems/small_model_decomposer.py#L501) |
| 清洗后没有剩下台词 | `我看眼副屏拆开做一下` | “看眼副屏”和“拆开做”直接相连，甚至容易先读成要把副屏拆开。 | [`systems/small_model_decomposer.py:503`](../Mogents/mogents/systems/small_model_decomposer.py#L503) |

## 动作表里的固定回复

按源码中的 `RequestedActionSpec` 定义统计，155 个常规回复里有 54 个提到“屏幕”，其中 33 个直接写了“旁边屏幕”。这是候选文本的数量，不能据此推断一局中实际说了多少次。表中标明动作编号和常规或异常版本。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| M01 闪身步，常规 | `等一下，我看眼旁边屏幕学一下怎么迈步` | 短短一句里两次说“一下”，看屏幕和学步子挤在一起。 | [`systems/action_requests.py:66`](../Mogents/mogents/systems/action_requests.py#L66) |
| M02 浪子踢球，常规 | `等一下，我看眼屏幕学一下那个踢腿` | 和上一条只换了动作名，“那个踢腿”把动作硬当成名词。 | [`systems/action_requests.py:73`](../Mogents/mogents/systems/action_requests.py#L73) |
| M04 摇花手，常规 | `我先看眼旁边屏幕的手势学一下` | “旁边屏幕的手势”听起来像屏幕本身在做手势，句尾又补“学一下”。 | [`systems/action_requests.py:87`](../Mogents/mogents/systems/action_requests.py#L87) |
| M10 机械舞，常规 | `我看眼旁边屏幕学一下手臂波浪` | “手臂波浪”像动作库里的项目名，又沿用了前几项看屏幕的套话。 | [`systems/action_requests.py:130`](../Mogents/mogents/systems/action_requests.py#L130) |
| M16 气功动作，常规 | `等一下，我看眼屏幕怎么蓄力推波` | “蓄力推波”是把两个动作步骤拼成术语，听起来像在念游戏技能说明。 | [`systems/action_requests.py:174`](../Mogents/mogents/systems/action_requests.py#L174) |
| M17 十字手势，常规 | `我看眼屏幕确认一下左右手怎么搭十字` | “确认一下左右手怎么搭十字”像复述动作要求，和随口回应点播的语气不搭。 | [`systems/action_requests.py:181`](../Mogents/mogents/systems/action_requests.py#L181) |
| M60 整理桌面，常规 | `好，把笔筒和卷边捋整齐了` | “捋”同时管笔筒和卷边，前一个物件搭不上这个动词。 | [`systems/action_requests.py:507`](../Mogents/mogents/systems/action_requests.py#L507) |
| M63 动作太难，常规 | `啊这个太难了吧，我看眼屏幕试半下` | “试半下”用动作完成比例代替日常说法，又重复看屏幕。 | [`systems/action_requests.py:530`](../Mogents/mogents/systems/action_requests.py#L530) |
| M74 舞蹈，常规 | `这动作手脚挺绕的，我看眼旁边屏幕学两拍` | “这动作手脚挺绕的”主语和形容对象混在一起，后面照旧报看屏幕。 | [`systems/action_requests.py:630`](../Mogents/mogents/systems/action_requests.py#L630) |
| M82 社会摇，常规 | `这个手脚好快，我看眼旁边屏幕跟两拍` | “这个”指代不清，读起来像把“手脚”当成点播项目。 | [`systems/action_requests.py:703`](../Mogents/mogents/systems/action_requests.py#L703) |
| M89 舞蹈，常规 | `名字一个比一个离谱，我看眼屏幕怎么转圈` | “看眼屏幕怎么转圈”把转圈的人省掉了，句面上成了屏幕在转圈。 | [`systems/action_requests.py:791`](../Mogents/mogents/systems/action_requests.py#L791) |
| M100 迪斯科，异常 | `指完天转回来了` | 两个动作挤成一串，“指完天”尤其像舞蹈步骤的缩写。 | [`systems/action_requests.py:931`](../Mogents/mogents/systems/action_requests.py#L931) |
| M102 亮皇冠，常规 | `假装手上托着吃鸡皇冠垫子给你看一眼` | “吃鸡皇冠垫子”连续堆名词，很难分清到底托着什么。 | [`systems/action_requests.py:956`](../Mogents/mogents/systems/action_requests.py#L956) |
| M108 假哭，常规 | `呜呜装哭两秒，骗你的其实开心得很` | 把演法、时长和真实心情全说了出来，“骗你的其实”中间也没有停顿。 | [`systems/action_requests.py:1031`](../Mogents/mogents/systems/action_requests.py#L1031) |
| A01 回座撞倒笔筒，常规 | `呀，拉椅子不小心撞到桌子把笔筒碰倒了` | 一口气把三个镜头里的动作全复述了，像给画面配解说。 | [`systems/action_requests.py:1061`](../Mogents/mogents/systems/action_requests.py#L1061) |
| B07 看手机，异常 | `手机没新消息，还是老时间` | “老时间”通常说约定的时间，这里看手机后没有可供对照的约定。 | [`systems/action_requests.py:1190`](../Mogents/mogents/systems/action_requests.py#L1190) |
| C01 鸡叫，异常 | `你听见外面的鸡叫了吗，我一直看着你呢` | 问声音突然转成宣告凝视，两个意思没有联系，后一句像额外补的恐怖台词。 | [`systems/action_requests.py:1247`](../Mogents/mogents/systems/action_requests.py#L1247) |
| C04 敷衍动作，异常 | `这样比划够了吗，我一直在笑呀` | 角色自己说明脸上的表情，前面的反问和后面的自述缺少联系。 | [`systems/action_requests.py:1274`](../Mogents/mogents/systems/action_requests.py#L1274) |
| C12 视线失步，常规 | `盯卷子太久，眼睛有点跟不上焦了` | “跟不上焦”把镜头跟焦和眼睛看不清混成一种说法。 | [`systems/action_requests.py:1346`](../Mogents/mogents/systems/action_requests.py#L1346) |
| D02 发现玩家刷梗，异常 | `谁教你的那个词，我看见了` | 前半句像在问是谁教的，后半句却只说看见了，问的对象和看到的内容都悬着。 | [`systems/action_requests.py:1385`](../Mogents/mogents/systems/action_requests.py#L1385) |
| D06 删除回放私聊，异常 | `跟死人聊了四秒半，够了吧，我替你抹掉了` | 把后台的删除时长精确说到半秒，又复述已经发生的删除动作。 | [`systems/action_requests.py:1421`](../Mogents/mogents/systems/action_requests.py#L1421) |
| D08 同桌对峙，常规 | `字都替你打好了，我帮你在发送键上点一下` | “在发送键上点一下”像指导使用界面，接连两次强调代劳。 | [`systems/action_requests.py:1439`](../Mogents/mogents/systems/action_requests.py#L1439) |
| D10 有人逃跑，常规 | `列表里少了一个绿点，我出去抓完再回来找你` | 把发现、追赶、回来找人排成任务清单，“抓完”还省掉了抓谁。 | [`systems/action_requests.py:1466`](../Mogents/mogents/systems/action_requests.py#L1466) |
| M65 未匹配动作时的兜底 | `那个我不会，给你学个奶龙捧腹大笑吧` | “学个奶龙捧腹大笑”把角色名和动作目录里的完整描述都塞进了嘴里。 | [`systems/action_requests.py:1716`](../Mogents/mogents/systems/action_requests.py#L1716) |

## 参考分支和昵称数据

以下前九条是 `slices/reference_slices.py` 里写死的 `fallback_reply`。这些分支保留在参考路由中，未确认当前直播间会调用它们。昵称数据另列，避免和真实弹幕混为一谈。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 同桌答应留下，寞寞 | `好呀 那说好了` | 答应和确认之间用空格，两半只重复同一件事。 | [`slices/reference_slices.py:100`](../Mogents/mogents/slices/reference_slices.py#L100) |
| 同桌追问原主播，寞寞 | `我一直都在这写题呀 你留下来陪我就好` | 用写题挡开追问，突然转到留人，中间的空格没有交代转折。 | [`slices/reference_slices.py:124`](../Mogents/mogents/slices/reference_slices.py#L124) |
| 第三次含糊作答，寞寞 | `别绕弯子了 只说好 或者不好` | 完整的二选一被切成三个口令，连选择的两端也靠空格分开。 | [`slices/reference_slices.py:136`](../Mogents/mogents/slices/reference_slices.py#L136) |
| 同桌提出条件，寞寞 | `我说的是不关掉这里 以后每一天都陪着 好不好？` | “关掉这里”指代不明，连续两处空格让条件和追问脱节。 | [`slices/reference_slices.py:148`](../Mogents/mogents/slices/reference_slices.py#L148) |
| 玩家追问第17题，小满 | `别盯着她的题号看了 做你自己的卷子吧` | 两句命令之间用空格，还默认对方也在做试卷，和小满自己的处境混在一起。 | [`slices/reference_slices.py:177`](../Mogents/mogents/slices/reference_slices.py#L177) |
| 观众要切走，夜航 | `屏幕亮着 别切走` | “屏幕亮着”既像描述现状，又像要求对方保持亮屏，后一句没有说清两者的关系。 | [`slices/reference_slices.py:227`](../Mogents/mogents/slices/reference_slices.py#L227) |
| 公屏问小林，27 | `别在公屏提小林 看私聊` | 警告和转往私聊的指令之间只有空格。 | [`slices/reference_slices.py:255`](../Mogents/mogents/slices/reference_slices.py#L255) |
| 玩家搭讪，小满 | `别闹 我还在刷数一卷子` | 空格断句。搭讪和追问备考年数两种场面都用同一个做题借口。 | [`slices/reference_slices.py:281`](../Mogents/mogents/slices/reference_slices.py#L281) |
| 玩家盘问，夜航 | `少说两句 看你的书` | 两句命令靠空格并排，夜班保安说出来像在替老师管课堂。 | [`slices/reference_slices.py:295`](../Mogents/mogents/slices/reference_slices.py#L295) |
| 昵称触发眼睛演出，meme 类 | `我不认识他。` | 这一类还包括口号和游戏梗，名字里未必有一个能用“他”指代的人。 | [`data/name_rules.json:866`](../Mogents/mogents/data/name_rules.json#L866) |

昵称表还有几句刻意简短的拒绝语。单独一个句号不构成碎句，因此没有整组列入。审核提示中举出的反例、语料库里的玩家输入和评测样本也不算固定台词。

## 直播间、私聊与回放

下面摘录的是主仓里写死的台词。带有花括号的原文在运行时才会填入昵称、数字或暗号。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 第一幕芝士焗饭起哄 | `写一晚上了 新来的用积分点个动作呗 公屏打/200加上动作就行w` | 闲聊、起哄和指令教学塞在一条里，两个空格用来分隔三件事。 | [`site/js/director.js:1022`](../site/js/director.js#L1022) |
| 笔筒翻倒，芝士焗饭 | `笔筒翻了 掉到最底下了w` | 空格后没有主语，听起来像翻倒的笔筒本身掉到了页面底部。 | [`site/js/director.js:1067`](../site/js/director.js#L1067) |
| 寞寞离座 | `我去倒杯水 可可早凉了` | 先说去倒水，突然补充另一杯饮料的温度，前后关系只靠空格。 | [`site/js/director.js:2144`](../site/js/director.js#L2144) |
| 27 发现玩家公开了私聊 | `让你别发公屏 以后别找我了` | 警告和断交挤成两道命令，“发公屏”还省去了发的内容。 | [`site/js/director.js:3311`](../site/js/director.js#L3311) |
| 玩家过早喊暗号，小满 | `现在别喊 她正盯着呢？` | 前一句制止，后一句本来在解释缘由，问号却把它变成了向对方求证。 | [`site/js/director.js:3332`](../site/js/director.js#L3332) |
| 小满同意暗号 | `好 等下你发${customWord}就一起退` | “好”后用空格。暗号和“就一起退”连写，填入较长的暗号后尤其难辨边界。 | [`site/js/director.js:3350`](../site/js/director.js#L3350) |
| 芝士焗饭同意暗号 | `行 刚才楼道你救过我 等你信号` | “刚才楼道你救过我”缺少地点和动作的连接，两处空格把答应、理由和约定切成三截。 | [`site/js/director.js:3353`](../site/js/director.js#L3353) |
| 27 的默认私聊开场 | `今晚雨声有点闷，你那边画面顺畅吗？有事私聊说。` | 先说雨声再问画面，话题跳得突然，已经在私聊里又提醒对方私聊。 | [`site/js/ui/chat.js:470`](../site/js/ui/chat.js#L470) |
| 芝士焗饭的默认私聊开场 | `欢迎来晚自习，往期录播我整理了一部分，有些旧场次找不到了。` | 欢迎词后紧接录像维护进度，像站务人员给新用户的说明。 | [`site/js/ui/chat.js:471`](../site/js/ui/chat.js#L471) |
| 小满的默认私聊开场 | `小声打个招呼，一起加油写完今晚的计划。` | 先自述说话方式，再套一句集体鼓励。“写完计划”还容易被理解成制定计划。 | [`site/js/ui/chat.js:472`](../site/js/ui/chat.js#L472) |
| 常驻按约离线后 | `我退出来了……手还在抖。谢谢你在公屏发那句信号，活下来了。` | 用省略号和句号接连切短，最后“活下来了”的主语含混。四名常驻共用整句。 | [`site/js/ui/chat.js:850`](../site/js/ui/chat.js#L850) |
| 常驻发现玩家独自离开 | `不是说好发信号一起走吗……你自己在那扇门里跑掉了。` | “在那扇门里跑掉”把门当成一个可供人在里面跑的地方。 | [`site/js/ui/chat.js:853`](../site/js/ui/chat.js#L853) |
| 第412天回放，橘子汽水的私聊 | `一楼有扇防盗铁门锁着捏 钥匙在门外生锈铁皮箱里` | “捏”是角色口癖。问题在于两件事靠空格分隔，后半句又连堆方位、状态和材质。 | [`site/js/vod.js:1772`](../site/js/vod.js#L1772) |
| 第655天回放，阿柚的私聊 | `楼下密码前两位是 ${rs.doorPin.slice(0, 2)}  快记` | 数字之后连用两个空格，把陈述和催促硬隔开。 | [`site/js/vod.js:1778`](../site/js/vod.js#L1778) |
| 第868天回放，小林的私聊 | `三楼314门一直开着亮灯能躲 （小声）里面也有脏东西` | 门开、灯亮、可以藏身连成一串，又用括号里的表演提示代替转折。 | [`site/js/vod.js:1784`](../site/js/vod.js#L1784) |

## 静音、同桌和最后的输入框

静音部分是语音用的原稿。输入框里有剧情故意制造的重复和未完成的半句，这里只列完整意思已经写完、讲法仍然别扭的几处。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 静音后的抱怨，b8 | `雨一直下 一直下 都停不下来了` | 同一个意思连说三遍，空格把重复本身当成恐怖节奏。 | [`site/js/volume.js:105`](../site/js/volume.js#L105) |
| 静音后的抱怨，b12 | `我一个人跟谁说呢 跟墙说吗` | 两个连续反问中间只有空格，句尾也没有问号。 | [`site/js/volume.js:106`](../site/js/volume.js#L106) |
| 静音后的抱怨，b15 | `第十七题还没做完呢 又算错了` | 玩家关掉声音，寞寞突然报题号和做题进度，语境里缺少过渡。 | [`site/js/volume.js:107`](../site/js/volume.js#L107) |
| 静音后的抱怨，b18 | `你们都一样的 都是一样的` | 后半句只是把前半句换个词序，没说出她指的是哪件事。 | [`site/js/volume.js:108`](../site/js/volume.js#L108) |
| 静音升级，c14 | `你的耳朵是我的了 {n}` | 把听不听她说话变成宣告占有一个身体部位，末尾再硬接昵称。 | [`site/js/volume.js:125`](../site/js/volume.js#L125) |
| 静音升级，c15 | `你会一直听见我的 一直` | 末尾另挂一个“一直”来加重语气，像写好的恐怖预告词。 | [`site/js/volume.js:125`](../site/js/volume.js#L125) |
| 答应同桌后，输入框自动打字 | `好呀 以后每一天都留在这里陪你` | 答应和承诺之间用空格，日常口头应答忽然换成宣誓口吻。 | [`site/js/climax.js:403`](../site/js/climax.js#L403) |
| 第1031天抢退格，第2轮 | `主播在写17题 别关页面就行` | 主播的题号和要求新人别关页面没有直接关系，两个意思用空格拼在一起。 | [`site/js/climax.js:797`](../site/js/climax.js#L797) |
| 第1031天抢退格，第6轮 | `不用开麦 挂着看就好` | 前面没有说清谁不用开麦，空格后的要求却显然是给观众的。 | [`site/js/climax.js:802`](../site/js/climax.js#L802) |
| 芝士焗饭未正常留场时的发言 | `刚点完外卖 坐着写吧` | 前半句是自己的动作，后半句转成对别人的指令，两件事没有因果。 | [`site/js/climax.js:966`](../site/js/climax.js#L966) |
| 结局 A，寞寞 | `太好啦 以后我们就一直都在一起啦` | 一句里两个“啦”，又把“以后”“一直”“都”叠在一起，像重复宣读保证。 | [`site/js/climax.js:1050`](../site/js/climax.js#L1050) |

## 直播间数据里的固定文案

表中标明台词池或数据字段。梗本身没有被当成语病。这里列的是把梗、题号或道具拼进句子后，原本要说的事反倒不清楚的例子。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 问候池 greet | `我刚泡了杯可可{name}也去倒杯水吧` | 昵称紧挨着饮料名，前半句说自己，后半句直接安排新人去倒水。 | [`site/data/her.json:18`](../site/data/her.json#L18) |
| 普通回应池 generic | `我先把17题写完` | 没有问到卷子时，笼统的聊天回应也会突然报出具体题号。 | [`site/data/her.json:29`](../site/data/her.json#L29) |
| 普通回应池 generic | `刚喝了口可可` | 这句放在饮料话题里没有问题，作为泛用答复却和玩家刚说的事没有联系。 | [`site/data/her.json:32`](../site/data/her.json#L32) |
| 询问是不是 AI | `AI也不会被17题卡这么久吧` | 不管问话缘由是什么，都靠第17题证明身份，题号成了固定的挡箭牌。 | [`site/data/her.json:53`](../site/data/her.json#L53) |
| 休息池 break | `休息五分钟等下再想17题` | 两个时间说法连着用，报休息时又重复题号。 | [`site/data/her.json:69`](../site/data/her.json#L69) |
| 送礼答谢 | `可可续上了谢谢{name}` | 说明饮料续上和向人道谢连在一起，念到“谢谢”才知道换了话头。 | [`site/data/her.json:85`](../site/data/her.json#L85) |
| 开场介绍 | `今天写数学第3套17题卡两天了` | 日期、科目、套数、题号和时长连续出现，“今天”和“两天”分别修饰什么很难一眼读清。 | [`site/data/her.json:160`](../site/data/her.json#L160) |
| 做题梗池 | `家人们谁懂啊17题卡两天了` | 直播带货式招呼和第17题连在一起，向谁抱怨和为什么突然说这句都不清楚。 | [`site/data/her.json:308`](../site/data/her.json#L308) |
| 做题梗池 | `17题把我硬控两天了` | 题号和热词已经占了大半句，没说到这道题究竟哪儿难。 | [`site/data/her.json:315`](../site/data/her.json#L315) |
| 做题梗池 | `换元又忘改上下限小丑竟是我自己` | 前半句有具体失误，后半句直接粘上现成的自嘲梗，没有停顿。 | [`site/data/her.json:329`](../site/data/her.json#L329) |
| 做题梗池 | `17题我真的栓Q` | 把题号当开头，后面只剩谐音梗，读不出她在谢谁或抱怨什么。 | [`site/data/her.json:343`](../site/data/her.json#L343) |
| 做题梗池 | `17题这河里吗` | 谐音梗接在题号后面，连被质疑的具体内容也省掉了。 | [`site/data/her.json:350`](../site/data/her.json#L350) |
| 做题梗池 | `17题已老实求放过` | 连着放了题号和两段网络套话，句面上反而像第17题在求饶。 | [`site/data/her.json:357`](../site/data/her.json#L357) |
| 休息梗池 | `番茄钟到了主打一个劳逸结合` | 计时提醒后直接接流行句式，末尾又落到四字口号上。 | [`site/data/her.json:366`](../site/data/her.json#L366) |
| 休息结束梗池 | `歇好了17题我直接一个大动作` | 几个短语并排，“一个大动作”没有说明她准备做什么。 | [`site/data/her.json:396`](../site/data/her.json#L396) |
| 礼物答谢梗池 | `谢谢{name}的可可有被暖到` | 道谢和套话直接相连，“有被暖到”的主语读起来像是热可可。 | [`site/data/her.json:412`](../site/data/her.json#L412) |
| 芝士焗饭的闲聊池 | `主播17题出来没w` | “出来没”没有说清指答案还是题目，和池里另一句只差一个笑声。 | [`site/data/chat/chatter.json:165`](../site/data/chat/chatter.json#L165) |
| 芝士焗饭的闲聊池 | `主播可可续了没` | 刚问卷子又能问杯子，两个常用话头都像在查直播间道具的状态。 | [`site/data/chat/chatter.json:149`](../site/data/chat/chatter.json#L149) |
| 27 提醒玩家应对点名 | `她叫你名字的时候 别答应` | 把条件和结果隔成两个无标点片段，前半句本身还没说完。 | [`site/data/beats.json:237`](../site/data/beats.json#L237) |
| 27 提醒离开座位的玩家 | `别关 手机带着` | 两个命令靠空格并排，前一句没说关什么，后一句又突然换成手机。 | [`site/data/beats.json:732`](../site/data/beats.json#L732) |
| 芝士焗饭讲室友 | `手机一直开着这个 室友以为我追星w` | 主语从手机变为室友，中间没有停顿。 | [`site/data/beats.json:728`](../site/data/beats.json#L728) |
| 小游戏开始前 | `心诚则灵笔别松手` | 熟语后直接拼出“笔别松手”，字面上成了笔在松手。两截并排像临时编出的口诀。 | [`site/data/beats.json:525`](../site/data/beats.json#L525) |
| 回放简介，vods[11].desc | `今天写数学。第三套。` | 第二个句号围住的是补充说明套数的三个字，原本一个意思被硬拆成两句。 | [`Monet/assets/vods.json:2566`](../Monet/assets/vods.json#L2566) |
| 第1030天回放简介 | `中间打了好大一个雷笔都掉了（小声）` | 打雷和掉笔之间没有停顿，“雷笔”容易连读。末尾还附了表演提示。 | [`Monet/assets/vods.json:13`](../Monet/assets/vods.json#L13) |

## 和角色台词相邻的页面文字

这些是页面提示、转发内容和结局说明，不是角色在聊天框说的话。

| 场景 | 原文 | 问题 | 文件与行号 |
| --- | --- | --- | --- |
| 真门内，靠近书桌的操作提示 | `[E] 走近书桌 · 叠手共执旧笔送走她` | “叠手共执”把两个人的手放在哪儿、谁握笔压成四字口号，紧接着又压入送走的结果。 | [`site/js/games/vr/tongzilou-porch-and-ending.js:2988`](../site/js/games/vr/tongzilou-porch-and-ending.js#L2988) |
| 转发符文字的后半句 | `看到的人转发给三个人 不然她今晚来找你` | 条件和威胁之间用空格断开。“人”连续出现两次，像成批转发的口令。 | [`site/js/yinqi.js:186`](../site/js/yinqi.js#L186) |
| 结局 A 说明 | `桌角的第二只马克杯还冒着温热白气。在线名单里，你的绿点安静地排进了24小时常亮的那一列。` | “温热白气”“安静地排进”都在给画面加形容词，账号在线状态写成了抒情旁白。 | [`site/js/ui/endings.js:264`](../site/js/ui/endings.js#L264) |
| 结局 B 说明 | `热可可的白气已停在最后一帧。她低下头继续演算第十七题，底部状态栏每亮三秒、灭半秒，周而复始永不发出。` | 先后点出热可可、第十七题和闪烁时长。“永不发出”的主语变成了状态栏，发出的是什么也没交代。 | [`site/js/ui/endings.js:328`](../site/js/ui/endings.js#L328) |
