# Momo 架构收敛：环境 / 行动 / 寞寞

> 2026-12-14 定。剧情以 `storyline/` 为准；本文只管「这几块怎么搭、谁负责什么、哪些是空位」。
> 动作本身（片段、编舞、扭曲变体的样子）不在本文范围，由做动作的模型负责；这里只把位置空出来、把接口定死。

## 0. 一句话

让她做动作只是笔仙的一个剧情道具，不是玩法核心。整局**正常照做只有两次**（第一幕芝士起哄、第三幕），其余要么不归动作管、要么是扭曲变体。之前的问题是：把力气花在「玩家说什么她都能做」上，剧情却按计时器卡点推进。现在反过来：**动作只是一个有开始、有结束的执行状态，剧情等它做完。**

## 1. 规矩

1. **阶段按执行状态结束，不按时间卡点。** 一个动作可能做半分钟、一分钟；没做完，这一拍就不算结束（`WW.action.settled()`）。计时只用来限制「等玩家开口」，从不用来截断动作。
2. **窗口只认付了积分的点播（2026-12-14 改）。** 剧情在芝士起哄和第三幕敲桌各开一个**额度为 1** 的动作窗口；窗口里只有付过积分的请求算数：Composer 点播指令（`/80`、`/200 描述`，`world/command.js`）、积分菜单兑换、剧情自己安排的。公屏随口说的动作、后端没付费的规划都返回 `mode: 'unpaid'`。`/200 描述` 要等后端规划时，`command.js` 调 `WW.action.grant(ms)`，这段时间里后端给的动作算付过的。后端 `/v6-step` 也带 `paid` 字段：起哄窗口只给付过的规划动作，敲桌窗口只有付过的才救下芝士。积分数值见 `docs/storyline/act-1` 积分机制。
3. **不明示。** 谁都不告诉玩家「让她做个动作就能救人」。第三幕玩家只能自己听出：她左手敲桌和门外砸门同拍。芝士本人不知道两者有关；27 不提醒；输入框灰字不建议喝水、伸懒腰。灰字反而在私聊里诱导「开门看一眼」。
4. **没做的动作是空位。** 先找舞台片段；没有片段但 Motions 目录里有这个编号（M01–M109 等），由 Motions 执行器真做（`stage.runPlan`）；两边都没有的才是空位：照样走完「开始 → 执行 → 结束」，按计划时长占住执行状态，画面上她不做新动作。不再用正则把动作名拼成一段「仿舞蹈」。
5. **模型和场景只认一份。** 地址只从 `site/js/character-model.js` 取，见 §5。

## 2. 三层

都是 `site/js/world/` 下的普通脚本，挂在 `WW` 上，由 `index.html` 在导演之前加载。

| 层 | 文件 | 管什么 | 主要接口 | 事件（`WW.bus`） |
|---|---|---|---|---|
| 环境 | `env.js` → `WW.env` | 当前场景、用的哪个模型，以及光、台灯、雨、可可、笔筒、敲门联动。只汇总、不演出，来源仍是各自原来的模块 | `snapshot()`、`scene()`、`model()`、`set(k, v)` | `env:change` |
| 寞寞 | `momo.js` → `WW.momo` | 她手上的事：第 3 套卷子、共 22 题、卡在第 17 题、写到第几行。还有她的身体：当前片段、最近片段、笔在哪、手被什么占着、刚被打断的是什么 | `task()`、`setTask()`、`body()`、`frame()`、`doing()`、`bindStage(S)` | `momo:change` |
| 行动 | `action.js` → `WW.action` | 所有「被要求的动作」的唯一入口：公屏点单、积分兑换、后端规划、剧情安排。负责窗口与额度、执行状态、空位、扭曲变体 | `request()`、`perform()`、`fromPlan()`、`settled()`、`open()`/`close()`/`waitStart()`、`setTwisted()`、`current()`、`busy()` | `action:start`、`action:end`、`action:window` |

动作表在 `site/data/action-slots.json`，包括剧情要用的动作、扭曲变体，以及每个空位的计划时长。

数据流：
- 舞台的 `clip`、`pen`、`page`、`pendrop` 事件，以及行动层的 `action:start` / `action:end`，都汇入 `WW.momo`。
- `WW.momo.frame()` 生成自我感知帧，经 `api.collectProprioceptiveFrame()` 上传给后端。
- Mogents 的 `ProprioceptiveFrame` 新增了这些字段：
  - `task_paper`、`task_question`、`task_total`
  - `writing`、`pen_location`、`hands_busy`
  - `action_in_flight`、`action_is_slot`
  - `scene`、`lamp`
- 后端用这些字段生成提示词：
  - 在做动作时，提示「你正在做观众要的动作『X』，还没做完」；
  - 在写题时，告诉模型当前第几题，但只在被问起时才说题号。

## 3. 动作什么时候照做

| 时机 | 模式 | 额度 | 她怎么做 |
|---|---|---|---|
| 开场到芝士起哄之前 | 无窗口 | 0 | 不归行动层：她当没看见，由聊天去回。刷梗走梗的规则，不触发任何动作 |
| **第一幕 Beat 4 芝士起哄** | `normal` | 1 | 照做。做不到、越界时，后端判 M65，奶龙捧腹大笑兜底（**全剧只有这里有奶龙**，动作表里标了 `only_window`）；刷梗不算点动作。等开口约 45 秒，玩家还在打字可再等两次、每次 15 秒；动作本身不限时 |
| 第一幕掉笔之后到第三段 | 无窗口 | 0 | 不照做。要她「再把笔弄掉」时，换成扭曲变体 `twisted_provoke_pen_refuse`（片段已有） |
| **第三幕敲桌救芝士** | `hand` | 1 | 照做。动作一开始，敲桌停，门外砸门同帧停；但动作没做完，这一拍不结束。点什么动作都算（占不占手不区分），空位动作也会停敲 |
| 第四段起（撕破脸） | `twisted` | 不限 | 点什么都换成扭曲变体，按 `twisted_order` 轮流 |
| 第五幕 314 | 不经行动层 | — | 固定片单轮播（`SAFE314_DANCE_CAROUSEL`），不理解玩家说了什么。**大动作表就是为这里的彩蛋准备的** |

## 4. 改过的两拍

**第一幕**：问「在吗」→ 拍一拍 → 问在写什么 → 卡住 → 麦克风 → 鸡叫 → **芝士起哄（Beat 4）** → 玩家点一个动作，她做完 → **回座位碰翻笔筒、掉笔（Beat 5）** → 第二段。
- 之前掉笔被提前到刚问完「在吗」，按计时触发；动作最多等 4.8 秒就被截断。
- 现在的处理：
  - 没人点：她自己起身伸懒腰，回座位时一样碰到桌子；
  - 玩家说的动作本地认得（喝水、挥手、伸懒腰等）：直接交给行动层；
  - 认不出：等后端规划，再由 `api` 交给行动层。

**第三幕**（按 `storyline/act-3` 重写）：
1. 芝士在公屏说「太饿了，下去拿个外卖，很快回来」。
2. 40–60 秒后，他的号自己发「拿到了，没事了」。
3. 私聊里他依次发：「刚那句不是我发的」→「电梯没信号掉线了一下...我刚重进来了」→「门外有人一直在敲铁门，听着好渗人...我要不要去开门看一眼?」。同时她开始敲桌。
4. 约 16 秒后敲桌提速，窗口共约 45 秒。

判定：
- 动作开始：救下。
- 超时，或在私聊里劝他开门、关网页报警：他死。

删掉的明示台词：
- 芝士的「跟她敲桌子一个节奏」「声音跟直播间里一模一样」；
- 27 的「别回私信，在公屏让她换个动作」。

## 5. 模型与场景对照（不要用混）

| 用在哪 | 人物模型 | 场景 |
|---|---|---|
| 直播间（主页面） | `Motions/site/models/momo-aloof.vrm`（`/models/momo-aloof.vrm`，地址来自 `character-model.js`） | 房间底图 `Motions/assets/momo-games/img/room/`（服务端挂在 `/img/room`） |
| 3D 小游戏（木头人、专注力、丢手绢） | 同上；丢手绢的鬼用 `momo-wraith.vrm` | 程序生成的场景 + `img/games/pbr/` 贴图 |
| 第五幕筒子楼（`dev/tongzilou.html`） | 女鬼和 314 跳舞的寞寞都用**内嵌在 HTML 里的烘焙副本**（`MOMO_WRAITH_BUNDLE`、`MOMO_VRM_BUNDLE`）。314 会先尝试加载真 `momo-aloof.vrm`，地址已改为从 `character-model.js` 取 | 程序生成的筒子楼 + 内嵌贴图 |

小游戏逐项（2026-12-14 核对；人物 = 画面里出现的寞寞）：

| 小游戏（在哪一段） | 3D 版人物 | 3D 版场景 | 2D 版 / 静帧 | 状态 |
|---|---|---|---|---|
| 木头人 `muto`（第二段） | 实时 `momo-aloof.vrm` | 程序生成的她的房间，窗外贴 `room/room_night.jpg`，桌上 `photo/draft17.jpg` | 无专用人物图 | ✅ 新模型 |
| 专注力 `focus`（第三段，主线唯一固定小游戏） | 实时 `momo-aloof.vrm`；加载失败退回 `room/creep/fig_corner_night.png` | 程序生成的夜里走廊 + `vr/focus/*.jpg` | 探头 `games/peek_*`、`scare/peek_*` 已是新模型；**最后吓人那张 `scare/jump_focus.jpg` 是旧图（12-09，黑长发、无发卡）** | ⚠️ 一张旧图 |
| 找不同 `diff`（第三段；白天 06–18 点代替笔仙） | 无 3D 版 | 底图是现行房间底图 | **`games/diff_A_*`、`diff_Bher_*` 是旧模型合成在现行底图上（白 T 恤、无发卡）**；吓人脸先用 `scare/real*`（新），再用实时渲染，最后用 `games/face_*`（新） | ⚠️ 底图里的人是旧模型 |
| 丢手绢 `hanky`（第四段） | 实时 `momo-wraith.vrm` + `momo-aloof.vrm` | 程序生成的夜里教室 + PBR 贴图 | 2D 底图 `games/hanky_room*.jpg` 是空教室；闪图 `collage/chairface.jpg` 是夜视里椅子上的黑影，看不出模型 | ✅ |
| 笔仙 `bixian`（第三段；深夜 18–06 点） | 不出现人物 | 木桌贴图 + 手部覆盖层 | — | ✅ |

不是寞寞、不用对模型：
- `games/vr/corner_a/b.png`、`room/creep/fig_corner_night.png`：墙角那个穿校服的人，是图像模型生成的另一个形象；
- `scene/behind_you*`：背影；
- `eye/eye_stare_small_tear.png`：照片质感的眼睛。

`collage/peekshot.jpg`（旧模型）只在 `chairface.jpg` 缺失时才会用到。

`Motions/tools/update_momo_horror_assets.py` 能用新模型重渲 `face_*`、`peek_*`、`real*`、`void*`、`smile*`、`tilt*`、`fig_curtain_*`，但**不包括 `diff_*` 和 `jump_focus`**。这两组需要先在 Motions 里补渲染步骤；找不同的 5 处差异坐标在 `img/games/games.json`，换图时要一起对。

用混风险：
- **两份内嵌副本。** `MOMO_WRAITH_BUNDLE` 与现有 `momo-wraith.vrm` 重新导出的结果逐字节一致（2026-12-14 核对）；导出命令见下面的代码块。`MOMO_VRM_BUNDLE` 来自现在的精修模型（有纽扣和发卡），但去掉了衣服下的身体顶点和眼睛高光，且**仓库里没有能重新导出它的工具**：精修模型一改，它就会落后。
- **舞台代码只有一份，在 Motions。**（2026-12-14 改）Momo 的直播舞台直接加载 `Motions/site/stage/{rig,actions,ink}.js`、全部 Motions 动作套件和唯一的笔筒 `Motions/site/fixtures/pen-holder-prop.js`（服务器把 `Motions/site` 挂在 `/motions`），自己不留任何动作或道具副本（`momo-clips.js` 已删）。35 个剧情片段的目录行、别名和 Ib 定格钩子在 `Motions/site/motions/live-room-suite.js`。动作改在 Motions，Momo 不用跟着改。
- **片段 → 页面的事件约定**（Momo `stage.js` 监听，Motions 片段发出）：`chair`、`cupslide`、`desk_bump_jolt {amp}`、`foley {sfx, opts}`、`tap_knock_hit {tier, count, hz}` / `tap_knock_stop`、`tablemate_forced_send {tier}`、`ib_crawl_mode`、`ib_blackout_state`（每个阶段发完整状态：`phase`、`blackoutFlash`、`dollyK`、`sillReach`、`frameOverflow`、`pageBlackout`、`glassPressed`、`offscreen`…）、`ib_occ_drop {k}`、`ib_frame_overflow {on}`、`ib_glass_press {on}`、`ib_bezel_grip {on, side, anchor}`、`ib_walkout_complete {stayOffscreen}`；笔筒（rig 事件）发 `hero_pen_offscreen {worldX, worldZ}`，每次洒落只发一次。Ib 的 phase 名：D09 `blackout_1 → rising_stand_brace → tableau_1_stand_brace → blackout_2 → tableau_2_sill_reach → blackout_3 → crawl_demand`；D10 `escape_spotted → blackout_cut_a → looking_back_player → walking_out → offscreen_aftermath`。改名要两边一起改。
  - 注意：`site_live` 只快照 `site`，`/motions` 永远是当前的 Motions 检出，正式站和开发站共用。
  - 还剩一份分叉：`tongzilou-fpv-hand.js`（314 用的第一人称手）。

重新导出女鬼副本：

```bash
python3 Motions/tools/build_momo_wraith.py --export-bundle <out.json> --ref-html site/dev/tongzilou.html
```

## 6. 留给做动作的模型的空位

填法：
- 在 Motions 里做好片段或计划。片段注册进 `CLIPS` 后，Momo 直接能播；进了 `plans/requested-actions-catalog.js` 的编号（M01–M109、A01–D10、W01），Momo 的行动层直接用 `stage.runPlan` 跑；
- 剧情动作在 `data/action-slots.json` 把对应项的 `clip` 填上。

剧情和后端都不用改。调试模式（`?dev`）下，空位动作执行时左下角会显示「[动作空位] …」。

- **扭曲变体（4 个，全是空位）**：`twisted_pen_tap_return`（捏笔敲两下插回笔筒）、`twisted_dead_stare`（死盯不做，不占手）、`twisted_perfunctory`（做一半停住）、`twisted_mock`（慢半拍地模仿）。
- **大动作表是彩蛋，展示在 314**（2026-12-14 定）：M 编号的舞蹈、武术、整活动作都用于第五幕 314 的轮播彩蛋，不是主线玩法；主线上点动作只是「点了一个动作」这一类输入，不按占不占手、是哪个动作细分。
  - 314 轮播已实现 33 个（`tongzilou-314-and-plan-a.js` 里 `SAFE314_DANCE_CAROUSEL` 加对应的 `case`）：M71–M76、M82–M108。
  - 314 还没有的（26 个，留给做动作的模型）：M01–M20、M77–M81、M109。
  - 直播间里玩家在两个窗口点到这些动作时，目录里有编号的由 Motions 执行器真做（起身、走位、跳、坐回，跑在 Motions 的自习室场景里）；画面怎么呈现（镜头、桌面遮挡）还没定。两边都没有的按空位处理（默认 30 秒，`requested_sec` 可单独设）。
- **第三幕敲桌** `tap_fingers_desk_2tier` 已有片段；第一幕碰翻笔筒、递笔、捡笔等剧情片段都已有。

## 7. 还没做 / 以后讨论

- 积分数值的实测平衡（目前按 act-1 的估算设）。
- 任务进度目前整晚卡在第 17 题。要不要写完一些题再卡回 17 题，需要另外定（`WW.momo.setTask()` 已留好）。
- 感知帧里 `hand_writing_while_looking`、`audio_pen_desync`、`smile_eye_detached`、`eye_lag_ms` 仍是默认值，要等动作侧提供信号。
- 第二到第三段里，「越界」点单只认「再把笔弄掉」这一种；其他越界说法（比如要她离开座位）怎么判，等扭曲变体做出来再定。
- 后端 Mogents 的动作目录、分解器、「先学再做」、质检目前都还在，但前端不再拼仿舞蹈。是否精简另行讨论。
