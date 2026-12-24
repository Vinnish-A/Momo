# Momo 架构：环境层、行动层和寞寞层

这份文档讲直播间里三块代码怎么搭在一起：环境层、行动层和寞寞层，它们各自负责什么，哪些地方还留着空位。剧情以 `storyline/` 下的分幕文档为准，本文不重复剧情。动作本身做成什么样子，包括片段、编舞和扭曲变体，也不在本文范围内，由负责做动作的模型去做；这里只把位置留出来，把接口定下来。

## 0. 总的思路

让她做动作，只是笔仙这个故事里的一件剧情道具，不是玩法的核心。整局里她本人**忠实照做只有两次**：一次是第一幕芝士起哄的时候，一次是第三幕提前劝住芝士以后的那次休息。其余时候，玩家点的动作要么点不了，要么会被换成扭曲变体，要么椅子上坐的根本不是她。

以前的问题在于，我们把力气花在“玩家说什么她都能做”上，剧情却靠计时器卡着时间点推进。现在反过来：动作只是一个有开始、有结束的执行状态，剧情等它做完再往下走。

## 1. 规则

1. **每一拍按执行状态结束，不按时间截断。** 一个动作可能要做半分钟，也可能要做一分钟；没做完，这一拍就不算结束，判断依据是 `WW.action.settled()`。计时只用来限制“等玩家开口”的时长，从不用来打断动作。
2. **只有番茄钟休息时能点播，而且只认付了积分的。** 钟由后端报（Monet 的 `timing.pomodoro`，页面 `D.setClock` 显示），从这一局发出「在吗」算起，刷新、重连都对得上。专注时点不了、不扣分，在场的常驻说一句 `还没到休息时间呢`（`D.tooEarly`）。能点的一共三种：公屏指令 `/80`、`/200 描述`（`world/command.js`），积分菜单里的兑换（`perks.js`），剧情自己安排的动作。点播在公屏上显示一行 `{name} 点播了 比心`。玩家在公屏上随口说的动作、后端规划出来但没付费的动作，都不算。第一幕起哄时另开一个动作窗口，只能用一次。积分的具体数值见 `docs/storyline/act-1` 里讲积分的部分。
3. **不明说。** 谁都不会告诉玩家“点她做个动作就能救人”。芝士想不到可以这样试，27 不会提醒，输入框里的灰字也不给这个建议，反而在私聊里引着玩家劝芝士“开门看一眼”。
4. **没做出来的动作就是空位。** 执行一个动作时，先找舞台片段；没有片段，但 Motions 的目录里有这个编号（M01–M109 等），就交给 Motions 的执行器真的做出来（`stage.runPlan`）；两边都没有，才算空位。空位照样走完“开始、执行、结束”三步，按计划时长占住执行状态，只是画面上她不做新的动作。我们不再用正则把动作名拼成一段假舞蹈。
5. **人物模型和场景只认一份。** 地址只从 `site/js/character-model.js` 取，见第 5 节。

## 2. 三层

三层都是 `site/js/world/` 下的普通脚本，挂在 `WW` 上，由 `index.html` 在导演脚本之前加载。

| 层 | 文件 | 管什么 | 主要接口 | 事件（`WW.bus`） |
|---|---|---|---|---|
| 环境 | `env.js` → `WW.env` | 当前场景、用的是哪个模型，以及灯光、台灯、雨、可可和笔筒。它只汇总，不演出，数据仍然来自各自原来的模块 | `snapshot()`、`scene()`、`model()`、`set(k, v)` | `env:change` |
| 寞寞 | `momo.js` → `WW.momo` | 她手上在做的事：她在刷的那本模拟卷，从第 3 套第 17 题往下写，一套 22 题，现在写到第几题、第几行（题目和解在 `paper.js`）。还有她身体的状态：当前片段、最近的片段、笔在哪里、手被什么占着、刚刚被打断的是什么 | `task()`、`setTask()`、`body()`、`frame()`、`doing()`、`bindStage(S)` | `momo:change` |
| 行动 | `action.js` → `WW.action` | 所有“被要求做的动作”的唯一入口，包括公屏点单、积分兑换、后端规划和剧情安排。负责动作窗口和次数、执行状态、空位和扭曲变体 | `request()`、`perform()`、`fromPlan()`、`settled()`、`open()`、`close()`、`waitStart()`、`setTwisted()`、`current()`、`busy()` | `action:start`、`action:end`、`action:window` |

动作表在 `site/data/action-slots.json`，里面有剧情要用的动作、扭曲变体，以及每个空位的计划时长。

数据是这样流动的：

- 舞台发出的 `clip`、`pen`、`page`、`pendrop` 事件，和行动层发出的 `action:start`、`action:end`，都汇总到 `WW.momo`。
- `WW.momo.frame()` 生成一帧自我感知数据，通过 `api.collectProprioceptiveFrame()` 上传给后端。
- 为此，Mogents 的 `ProprioceptiveFrame` 新增了这些字段：
  - `task_set`、`task_question`、`task_total`
  - `writing`、`pen_location`、`hands_busy`
  - `action_in_flight`、`action_is_slot`
  - `scene`、`lamp`
- 后端根据这些字段写提示词：
  - 她在做动作时，提示模型“你正在做观众要的动作『X』，还没做完”；
  - 她在写题时，告诉模型她正在做第几题，并且只有被人问起时，她才说出题号。

## 3. 动作什么时候照做

| 时机 | 模式 | 窗口次数 | 她怎么做 |
|---|---|---|---|
| 开场到芝士起哄之前 | 没有窗口 | 0 | 不归行动层管。她当作没看见，由聊天去回应。刷梗按梗的规则处理，不触发任何动作 |
| **第一幕第四拍（Beat 4），芝士起哄** | `normal` | 1 | 照做。做不到或者越界时，后端判为 M65，用奶龙捧腹大笑收场。**全剧只有这里会出现奶龙**，动作表里给它标了 `only_window`。刷梗不算点动作。等玩家开口大约 45 秒，如果玩家还在打字，可以再等两次，每次 15 秒；动作本身不限时 |
| 第一幕掉笔之后的休息 | 没有窗口 | 不限 | 平常的动作照做。越界的，例如要她“再把笔弄掉”，换成扭曲变体 `twisted_provoke_pen_refuse` |
| **第三幕，芝士关了网页那次休息** | 不进行动层 | 不限 | 椅子上是分身（后端的 `stage.absent`）。扣分、公屏那一行、侧屏的像素小人照常，它一动不动，也没有任何提示（`D.orderAbsent`，后端回 `unmoved`） |
| 第三幕，提前劝住芝士那次休息 | 没有窗口 | 不限 | 她本人在，照做 |
| 第四段起（她撕破脸以后） | `twisted` | 不限 | 第四幕整段都是专注，点不了。留着的扭曲变体见 E18 |
| 第五幕 314 | 不经过行动层 | — | 按固定的片单轮播（`SAFE314_DANCE_CAROUSEL`），不理会玩家说了什么。**大动作表就是为这里的彩蛋准备的** |

## 4. 改过的两拍

### 第一幕

第一幕现在的顺序是：玩家问「在吗」，拍一拍，玩家问她在写什么，她卡住，麦克风，鸡叫，然后是**芝士起哄（第四拍）**。玩家点一个动作，她做完以后**回到座位，碰翻笔筒，笔掉了出来（第五拍）**，接着进入第二段。

以前，掉笔被提前到玩家刚问完「在吗」的时候，按计时触发，而且动作最多等 4.8 秒就会被截断。现在分三种情况处理：

- 没人点动作：她自己起身伸个懒腰，回座位时一样会碰到桌子。
- 玩家说的动作本地就认得，例如喝水、挥手、伸懒腰：直接交给行动层。
- 本地认不出：等后端规划完，再由 `api` 交给行动层。

### 第三幕

第三幕按 `storyline/act-3` 又重写过一次（2026-12-24），台词以正文为准。节点顺序：

1. `downstairs`：芝士说要下楼。玩家在这之前讲明白了他想错的那件事，就走 `lazy → rest`，是一次真的休息。
2. `early_bell`：芝士的绿点一灭，铃马上响，钟跳到休息 5:00。从这里到铃再响，`stage.absent` 都是真，桌前只剩分身，`D.calm` 压住所有吓人的小动静。积分不到 80 的补到 80。
3. `borrowed → returned → knock`：假号报平安，芝士连回来求救。敲门声只写在他的字里，页面不出声。
4. 玩家点了播就进 `woken → hiding`；没人点、劝他开门、叫他关网页就进 `taken → gone`；玩家狠狠犯忌讳、她回来踢人，就进 `recalled → rest`。
5. 休息满 5 分钟，铃响，进 `round`，接专注力测试。

时限（没人理他 45 秒、最多拖到休息剩 1 分钟）都在 `Monet/scripts/momo/timing.py`，后端自己看钟往下走，页面隔几秒问一次。

## 5. 模型和场景对照（不要用混）

| 用在哪里 | 人物模型 | 场景 |
|---|---|---|
| 直播间（主页面） | `Motions/site/models/momo-aloof.vrm`（访问地址 `/models/momo-aloof.vrm`，来自 `character-model.js`） | 房间底图 `Motions/assets/momo-games/img/room/`（服务端挂在 `/img/room`） |
| 3D 小游戏（木头人、专注力、丢手绢） | 同上；丢手绢里的鬼用 `momo-wraith.vrm` | 程序生成的场景，加上 `img/games/pbr/` 下的贴图 |
| 第五幕筒子楼（`dev/tongzilou.html`） | 女鬼和在 314 跳舞的寞寞，用的都是**内嵌在 HTML 里的烘焙副本**（`MOMO_WRAITH_BUNDLE`、`MOMO_VRM_BUNDLE`）。314 会先尝试加载真正的 `momo-aloof.vrm`，地址已经改成从 `character-model.js` 取 | 程序生成的筒子楼，加上内嵌贴图 |

下表逐个列出小游戏。“人物”指画面里出现的寞寞。

| 小游戏（在哪一段） | 3D 版人物 | 3D 版场景 | 2D 版和静帧 | 状态 |
|---|---|---|---|---|
| 木头人 `muto`（第二段） | 实时渲染的 `momo-aloof.vrm` | 程序生成的她的房间，窗外贴 `room/room_night.jpg`，桌上放 `photo/draft17.jpg` | 没有专用的人物图 | 已用新模型 |
| 专注力 `focus`（第三段，主线里唯一固定出现的小游戏） | 实时渲染的 `momo-aloof.vrm`；加载失败时退回 `room/creep/fig_corner_night.png` | 程序生成的夜间走廊，加上 `vr/focus/*.jpg` | 探头用的 `games/peek_*`、`scare/peek_*` 已经是新模型；**最后吓人的那张 `scare/jump_focus.jpg` 还是 12-09 的旧图，黑长发，没有发卡** | 有一张旧图 |
| 找不同 `diff`（第三段；白天 06–18 点代替笔仙） | 没有 3D 版 | 底图是现在的房间底图 | **`games/diff_A_*`、`diff_Bher_*` 是把旧模型合成到现在的底图上，穿白 T 恤，没有发卡**；吓人的脸先用 `scare/real*`（新），再用实时渲染，最后用 `games/face_*`（新） | 底图里的人还是旧模型 |
| 丢手绢 `hanky`（第四段） | 实时渲染的 `momo-wraith.vrm` 和 `momo-aloof.vrm` | 程序生成的夜间教室，加上 PBR 贴图 | 2D 底图 `games/hanky_room*.jpg` 是空教室；闪图 `collage/chairface.jpg` 是夜视镜头里椅子上的一团黑影，看不出用的哪个模型 | 没有问题 |
| 笔仙 `bixian`（第三段；深夜 18–06 点） | 不出现人物 | 木桌贴图，加上手部覆盖层 | — | 没有问题 |

下面这些图里的人不是寞寞，不需要对模型：

- `games/vr/corner_a/b.png`、`room/creep/fig_corner_night.png`：墙角那个穿校服的人，是图像模型生成的另一个形象；
- `scene/behind_you*`：背影；
- `eye/eye_stare_small_tear.png`：照片质感的眼睛。

`collage/peekshot.jpg` 用的是旧模型，只有在 `chairface.jpg` 缺失时才会用到。

`Motions/tools/update_momo_horror_assets.py` 能用新模型重新渲染 `face_*`、`peek_*`、`real*`、`void*`、`smile*`、`tilt*`、`fig_curtain_*`，但**不包括 `diff_*` 和 `jump_focus`**。这两组要先在 Motions 里补上渲染步骤。找不同的 5 处差异坐标记在 `img/games/games.json` 里，换图时要一起核对。

### 容易用混的地方

- **两份内嵌副本。** `MOMO_WRAITH_BUNDLE` 和用现有 `momo-wraith.vrm` 重新导出的结果逐字节一致，导出命令见本节末尾的代码块。`MOMO_VRM_BUNDLE` 来自现在的精修模型，有纽扣和发卡，但去掉了衣服下面的身体顶点和眼睛高光。**仓库里没有能重新导出它的工具**，所以精修模型一改，它就会落后。
- **舞台代码只有一份，在 Motions 里。** Momo 的直播舞台直接加载 `Motions/site/stage/{rig,actions,ink}.js`、全部 Motions 动作套件，以及唯一的笔筒 `Motions/site/fixtures/pen-holder-prop.js`（服务器把 `Motions/site` 挂在 `/motions`）。Momo 自己不保留任何动作或道具的副本，`momo-clips.js` 已经删除。33 个剧情片段的目录、别名和 Ib 定格钩子在 `Motions/site/motions/live-room-suite.js`。改动作只改 Motions，Momo 不用跟着改。
- **片段发给页面的事件。** 这些事件由 Motions 的片段发出，Momo 的 `stage.js` 监听。改名时两边要一起改。
  - 片段事件：`chair`、`cupslide`、`desk_bump_jolt {amp}`、`foley {sfx, opts}`、`tablemate_forced_send {tier}`、`ib_crawl_mode`、`ib_blackout_state`、`ib_occ_drop {k}`、`ib_frame_overflow {on}`、`ib_glass_press {on}`、`ib_bezel_grip {on, side, anchor}`、`ib_walkout_complete {stayOffscreen}`。
  - `ib_blackout_state` 在每个阶段都发送完整的状态，包括 `phase`、`blackoutFlash`、`dollyK`、`sillReach`、`frameOverflow`、`pageBlackout`、`glassPressed`、`offscreen` 等。
  - 笔筒通过 rig 事件发出 `hero_pen_offscreen {worldX, worldZ}`，每次笔洒落只发一次。
  - Ib 的阶段名：D09 依次是 `blackout_1 → rising_stand_brace → tableau_1_stand_brace → blackout_2 → tableau_2_sill_reach → blackout_3 → crawl_demand`；D10 依次是 `escape_spotted → blackout_cut_a → looking_back_player → walking_out → offscreen_aftermath`。

重新导出女鬼副本的命令：

```bash
python3 Motions/tools/build_momo_wraith.py --tower site/dev/tongzilou.html
```

## 6. 留给做动作的模型的空位

空位这样填：

- 在 Motions 里做好片段或计划。片段注册进 `CLIPS` 以后，Momo 直接就能播放；编号进了 `plans/requested-actions-catalog.js`（M01–M109、A01–D10、W01）以后，Momo 的行动层直接用 `stage.runPlan` 执行。
- 剧情要用的动作，在 `data/action-slots.json` 里把对应项的 `clip` 填上。

剧情和后端都不用改。在调试模式（`?dev`）下，空位动作执行时，左下角会显示「[动作空位] …」。

- **扭曲变体**一共 4 个，现在全是空位：`twisted_pen_tap_return`，捏着笔敲两下，再插回笔筒；`twisted_dead_stare`，死死盯着玩家，什么也不做，不占手；`twisted_perfunctory`，做到一半就停住；`twisted_mock`，慢半拍地模仿。
- **大动作表是彩蛋，在第五幕的 314 展示。** 编号以 M 开头的舞蹈、武术和整活动作，都用在 314 的轮播彩蛋里，不是主线玩法。主线上点动作，只算“点了一个动作”这一类输入，不按占不占手、点的是哪个动作再细分。
  - 314 的轮播一共 37 支：M71、M73–M108，片单是 `tongzilou-314-and-plan-a.js` 里的 `SAFE314_DANCE_CAROUSEL`，舞在 Motions 的 `site/motions/dance/`，一支一个文件。
  - 其余的 M01–M20 和 M109 不进 314 的轮播。
  - 在直播间里，玩家在那两个窗口点到这些动作时，凡是目录里有编号的，都由 Motions 执行器真的做出来，包括起身、走位、跳和坐回去，跑在 Motions 的自习室场景里；画面怎么呈现，比如镜头和桌面遮挡，还没定。两边都没有的按空位处理，默认 30 秒，可以用 `requested_sec` 单独设置。

## 7. 还没做，以后再讨论

- 积分数值还没有实测平衡，目前按第一幕文档里的估算设置。
- 她的进度跟着笔走：舞台每写完一行报一次 `line`。每行长短跟着解题步骤走，行与行之间她会停下来想，两个机位节奏一样：平均二十秒上下一行，解答题约两分钟一道，三分半左右写满一页，写满马上翻页（`page_turn`）。休息、空椅、演出时笔不动，进度也不动。本子、侧屏、她被问起时说的题号都读 `WW.momo.task()`；题号随每句话发给后端（`paper`），进度存在 `st.work`，刷新和读档接着写。
- 感知帧里的 `hand_writing_while_looking`、`audio_pen_desync`、`smile_eye_detached`、`eye_lag_ms` 仍然是默认值，要等动作那边提供信号。
- 在第二段到第三段之间，越界的点单目前只认“再把笔弄掉”这一种。其他越界的说法，比如要她离开座位，该怎么判，等扭曲变体做出来以后再定。
- 后端 Mogents 里的动作目录、分解器、“先学再做”和质检目前都还在，只是前端已经不再拼假舞蹈。要不要精简，另行讨论。

## 修订记录

- 2026-12-24：314 的舞全部重做，去掉按秒走的旧舞和单独的“猩猩挠头”。
- 2026-12-14：本文定稿。动作窗口改成只认付了积分的点播；舞台代码只保留 Motions 里的一份；大动作表定为第五幕 314 的彩蛋；逐个核对小游戏用的人物模型和场景；核对 `MOMO_WRAITH_BUNDLE` 和用现有 `momo-wraith.vrm` 重新导出的结果逐字节一致。
- 2026-12-15：全文按[中文写作规范](chinese-writing.md)重写。
