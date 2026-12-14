# 寞寞（Momo）· 自习室 v5

一个伪装成「陪伴学习直播间」的网页心理恐怖作品。主播寞寞是一个 3D 学习主播，弹幕区里有老观众、路人和你。设定根基是「网页笔仙 × 咒怨」：网页是纸，鼠标是笔；问了「在吗」的人，走之前得送她走。

> 早期版本（v1–v4，钢琴老师 The Practice Room）已废弃，代码和设计文档都不在本仓库（需要时翻 git 历史）。

## 目录

| 路径 | 内容 |
|---|---|
| `v5/site/` | 前端（静态，无构建）。`index.html` 入口；`js/director.js` 导演（章节 S1–S4、节拍、结局）；`js/world/` 环境 / 寞寞自身状态 / 行动层（动作的唯一入口，空位表 `data/action-slots.json`）；`js/stage/` 3D 舞台（three.js）；`js/games/` 小游戏（木头人、专注力、丢手绢、笔仙、找不同，`vr/` 是 3D 版）；`js/chat.js` 弹幕；`js/ending_c.js` 隐藏结局；`js/xiyan.js` 梗识别与复读；`js/yinqi.js` 赛博阴气装饰；`data/` 剧本与文案 |
| `v5/server/` | 后端（Python，只监听 127.0.0.1）。`app.py` 主服务；`llm.py` DeepSeek 调用；`regs.py` 老观众 Agent（结局 C）；`memelearn.py` 梗积累；`websearch.py` 梗的搜索兜底；`board.py` 陪伴榜；`sessionlog.py` 会话记录；`admin.py` + `admin_ui/` 管理后台；`tts/` 本地 CosyVoice3 语音服务；`prompts/` 提示词 |
| `docs/` | 设计文档。**剧情主线以 `v5-storyline/`（60+ 分钟五幕）为准**；世界观、核心设定与跨仓规格见 `v5-main-storyline-and-worldview.md`，阴间 6 层筒子楼追逐见 `v5-apartment-chase-and-horror-design.md`；环境 / 行动 / 寞寞三层架构与动作空位见 `v5-architecture-env-action-momo.md`；文案与工程规范见 `immersion-rules.md` 与 `v5-immersion-update-bugs-2026-12-10.md` |
| `notes/claude-memory/` | 开发中积累的规则与反馈（恐怖标准、节奏、语音、梗、结局等），一条一个文件，索引见 `MEMORY.md` |
| `tools/` | 测试与发布脚本。`promote_live.py` 把 `v5/site` 发布成线上快照 `v5/site_live`；`sessions.py` 查看玩家会话 |

## 本地运行

**[Motions](https://github.com/Vinnish-A/Motions) 是 Momo 素材的唯一来源。** 后续所有素材都从 Motions 取用并在那里维护，包括建模源文件、模型、骨架、动作、表情、贴图、直播场景和小游戏资产。Momo 仓库记录 Motions 子模块的版本，游戏服务器从该版本读取所需素材。

```bash
# 在 Momo 仓库根目录取得与本版本对应的素材
git submodule update --init --recursive

# 1. 密钥放在 config/secrets.toml（不入库），由 tools/_keys.py 读取
# 2. 后端 + 静态站
cd v5/server
WW5_PORT=8970 WW5_STATE=$PWD/state_test ./run.sh
# 打开 http://127.0.0.1:8970/?dev
#   ?dev 打开调试 API：WW.director.dev.stage(n,{name:'阿青'})、WW.director.dev.beat(name)
# 3. 可选：本地语音服务（CosyVoice3，端口 8971），见 v5/server/tts/README.md
```

`WW5_STATE` 是运行时状态目录（榜单、会话、用量），不入库；测试一律用单独的 state 目录。

游戏使用 `Motions/site/models/momo-aloof.vrm` 以及 `Motions/assets/momo-games/img/` 下的场景与特效。用上述后端启动站点，后端会按原有 URL 提供已迁移素材。旧模型和旧动作见 Motions 的 [Legacy 归档](https://github.com/Vinnish-A/Motions/tree/main/Legacy)。

## 当前进度（2026-12-09）

**已完成并上线：**
- 四个章节 S1–S4 + 高潮 + 结局 A（输入框自己打出「我在」）；结局 B（冷结局，隐藏触发）；结局 C（两个人一起送走：老观众是带隐藏信任值的 LLM Agent，帮手 / 时机 / 那句话每局由服务器随机定）
- 小游戏：木头人、专注力、丢手绢（2D + 3D）、笔仙（夜里）、找不同（白天）
- 起名（垃圾名拒绝、脏话名换来流血真眼）、「在吗」逼问阶梯与踢出、提问箱变笔仙纸、图鉴相册、死掉的主页、清除记录烧纸
- 梗：本地梗百科 + 搜索兜底 + 梗积累；玩梗的报应是与内容无关的「复读」，路人玩梗会被带走
- 赛博阴气：网页即灵堂、转发保平安（转进本直播间的聊天框）、叫魂和头七
- 吓人画面与音效同帧出现；闪电那一帧才看得见的人影；868 回放（小林）
- 陪伴榜 / 违规公示、玩家会话长期记录（不存 IP）、管理后台

**正在修（复测发现）：**
- 鼠标停在她脸上时剧情卡住（眼神跟随会暂停动画）
- 专注力被系统收掉后留下空面板；游戏邀请弹窗开着时问句梗被吞
- 结局 A 下播后番茄钟仍让她说话
- 第四段人群弹幕重复；「在吗」第 4 级盯人姿势不正

**待办：**
- 她本人被问到结局 C 相关问题时会说误导的话（如「小满不在了」）
- 小游戏邀请的催促无视静场；老观众偶尔说不合时宜的话
- 3D 小游戏真机帧率未测；短视频碎碎念层（`?vsv=1`）未开启

## 硬性约束（摘要）

- 吓的是屏幕前的真人；不做「被吸进去 / 被替换」的结局。回放是确定性的，不调 LLM。
- 异常感优先，不靠血腥；每个吓人画面都要有同一帧的声音。
- 不用真实摄像头 / 麦克风，不伪造系统弹窗，不阻止离开；剪贴板只在本页的复制事件里改写。
- 密钥只放 `config/secrets.toml`，绝不放进 `v5/site/`（会被 HTTP 公开）。
- 真人脸参考图、玩家会话、榜单状态都不入库。

详细规则见 `docs/immersion-rules.md` 与 `docs/v5-storyline/design-pitfalls-and-anti-patterns.md`。
