# 后端架构整理：需求与现状

> 2026-12-14。交给后端实现。**不碰剧情内容**：剧情、演出主线、分支以 `docs/storyline/` 为准，另行拍板；本次只理顺「谁负责什么、数据从哪来」。

## 一、目标

四个仓库各管一件事，每样东西只有一份：

| 仓库 | 负责 | 不再负责 |
|---|---|---|
| **Monet** | 剧情和人物的唯一登记处：人格卡、各幕角色卡、剧情状态图、事件和异象清单；导出给下游的合约 | — |
| **Mogents** | 唯一调用大模型的地方：寞寞台词、老观众弹幕、提问箱、私聊、审核、起名检查、梗识别；动作请求匹配 | 自己存一份人设或剧情 |
| **Motions** | 身体和 3D 世界（不在本文范围） | — |
| **Momo** | 启动器和直播间界面；服务器只剩静态站、把请求转给 Mogents、存档、管理后台、TTS | 提示词、人设、直接调大模型 |

## 二、现状（问题所在）

1. **两条大模型通路。**
   - Momo：`v5/server/llm.py`（约 1200 行）直接调 DeepSeek（pydantic-ai），服务 `/api/turn`（前端 `js/api.js`）。负责寞寞台词、老观众弹幕、回调、审核（`vet` / `vet_crowd`）、梗检查（`memecheck`）、起名检查（`check_name`，也被 `board.py` 用）。另外 `regs.py`（结局 C 的常驻观众 Agent）、`memelearn.py`、`websearch.py` 也各自调模型。
   - Mogents：`mogents/llm_client.py`，经 `v5/server/mogents_router.py` 挂在 `/api/mogents/*`（前端 `js/mogents_client.js`）。负责阶段引擎 `v6-step`、`turn`、`qbox`、`nickname` 等。
   - 同一个寞寞，两套提示词、两套清洗规则在说话。
2. **人设写了三份。**
   - `docs/v5-storyline/act-0-cast-and-motives.md`：人物底卡，以它为准；
   - Monet：`monet/catalog/momo_v5/cast.py`、`monet/stage_cards.py`；
   - Momo：`v5/server/prompts/` 约 20 个文件（`persona.md`、`her.md`、`world.md`、`setting.md`、`rules.md`、`crowd.md`、`npc.md`、`regs.md`、`examples.md`、`vet*.md`、`name.md`、`memecheck.md`、`kind_*.md` 等），只有 `llm.py` 读。
   - Mogents 的 `personas.py` 读 Monet 的导出；Momo 的 `llm.py` 读自己的 md。
3. **Monet 合约是手抄的。** Monet `tools/build.py` 导出到 `Monet/dist/contracts/mogents_agent_bundle.json`；Mogents 读的是自己仓库里的副本 `mogents/data/monet_agent_bundle.json`，名字不同，靠人手同步。
4. **Mogents 的路由写在 Momo 里。** `v5/server/mogents_router.py`（约 800 行）改 `sys.path` 后在进程内导入 Monet、Mogents，里面还有鉴权、存档、会话记录等业务逻辑。
5. **两份密钥读取。** `tools/_keys.py`（Momo）和 `mogents/config.py`（Mogents）都读 `config/secrets.toml`。
6. **到处挂着 v5。** 早期 v1–v4 和本项目已无关系，不需要再标版本：
   - `v5/` 目录（855 个文件）；
   - `docs/v5-*`（19 份）；
   - 环境变量 `WW5_STATE` 等（`v5/server/*.py`、`tools/sessions.py`、`tools/test/mogents_integration_test.py`）；
   - Monet 目录 `catalog/momo_v5`、函数 `build_momo_v5_registry`；
   - 虚拟环境路径 `~/.venvs/ww5-server`（在仓库外，`v5/server/run.sh` 引用）。

## 三、要做的事

按顺序做，每步做完跑测试再进下一步。

### 1. 去掉 v5（纯搬家，先做）
- `v5/site/` → `site/`，`v5/server/` → `server/`；所有路径引用跟着改（`tools/` 含 `promote_live.py` 里的路径常量、测试、`run.sh`、`.gitignore`、README）。
- `docs/v5-*.md` 去掉 `v5-` 前缀，`docs/v5-storyline/` → `docs/storyline/`；文档之间的链接跟着改。
- 环境变量 `WW5_*` → `MOMO_*`。
- Monet 的 `momo_v5` 命名改成不带版本（如 `catalog/momo`、`build_momo_registry`），Mogents 和 Momo 的引用跟着改。
- 不保留兼容层：现在没人玩，不管旧部署。
- 完成标准：全仓 `grep -i v5`（排除 `mds/`、git 历史）只剩剧情文字里必要的说法；所有测试通过。

### 2. 人格卡和提示词收归 Monet
- 把 Momo `prompts/` 里的内容按用途拆进 Monet：
  - 人物本身（寞寞、各常驻、路人）→ 人物卡；
  - 世界观、规矩 → 共享前缀；
  - 各场景的说话要求（弹幕、提问箱、回调、额外台词等 `kind_*`）→ 角色卡；
  - 审核、梗检查、起名检查这类**不是人设的工具提示词** → 放 Mogents（不进 Monet）。
- 和 `act-0-cast-and-motives.md` 冲突时以文档为准；拿不准的列出来问，不要自己定。
- Monet 导出一份完整的合约，包含 Mogents 需要的全部人设和角色卡；Mogents 只读这份合约。
- 完成标准：Momo 仓库里没有 `prompts/`；Mogents 里没有手写的人设文字；Monet 的检查（`python3 -m monet check`）能发现人设缺项。

### 3. 大模型调用全部收归 Mogents
- `llm.py` 的功能搬进 Mogents：寞寞台词、老观众弹幕、回调、审核、梗检查、起名检查，连同那些清洗和纠错规则（`clean_her`、`clean_crowd`、`order_fix`、`facts_fix`、`harass_fix` 等）。和 Mogents 已有的重复部分（`linter.py`、`nickname.py`、阶段引擎）合并成一套，不要两套并存。
- `regs.py`、`memelearn.py`、`websearch.py` 里调模型的部分同样搬走；Momo 只留数据读写。
- 统一用 Mogents 的模型客户端和 `mogents/config.py` 读密钥；删掉 Momo 的 `tools/_keys.py` 调用。
- 接口：Mogents 提供一个 FastAPI router（把现在的 `mogents_router.py` 搬进 Mogents），Momo 服务器挂上即可，仍是一个进程。前端合并成一套接口：`/api/turn` 和 `/api/mogents/turn` 二选一，`js/api.js` 与 `js/mogents_client.js` 对应合并。
- 完成标准：Momo 服务器不 import 任何模型 SDK；`grep -r "deepseek\|pydantic_ai\|openai" server/` 为空；前端只有一套对话接口。

### 4. Monet → Mogents 合约自动同步
- 去掉 Mogents 里手抄的 `monet_agent_bundle.json`。Mogents 启动时直接从 Monet 生成（Monet 是子模块、同在 `sys.path`），或由构建脚本写入固定位置并在测试里校验与 Monet 一致。
- Monet 改了人设或剧情图后，不需要任何手工复制，Mogents 就能用上。
- 完成标准：改 Monet 一处文字，Mogents 测试里能看到变化；没有第二份副本。

### 5. Momo 服务器瘦身
做完 2–4 后，`server/` 只剩：`app.py`（静态站、挂载 Mogents router、模型文件和 `/motions` 挂载）、存档与会话记录、陪伴榜读写、管理后台、TTS。目标是一个读得完的小服务。

### 6. 为剧情编排收归 Monet 做好接口（只做接口，不动剧情内容）
- 现在每一幕怎么走写死在前端 `site/js/director.js`（约 5000 行，**很多不靠谱，只能参考**）和 `site/data/beats.json`；Monet 已有剧情状态机（`monet/runtime.py` 的 `MonetSession`：节点、分支、守卫、读档），但前端没用。
- 本次只要求：Monet 能把剧情状态图导出成前端可读的格式（已有 `site/generated/monet_bundle.js` 的雏形），并提供会话级的后端接口：当前节点、提交玩家选择、读档存档。前端执行器、剧情内容对齐之后另做。

## 四、红线

- **不打印、不提交 `config/secrets.toml`**；不把密钥写进日志。
- **`mds/` 里有 GitHub 令牌**：不读出、不引用、不提交。
- **测试只用临时状态目录**（现在的 `WW5_STATE`，改名后是 `MOMO_STATE`），不碰真实状态目录，不占 8931 端口，不动正在运行的服务进程。
- **不运行 `tools/promote_live.py`**。
- **不提交 Monet 的生成文件 `site/generated/monet_bundle.js`**。
- 子模块（Monet、Mogents、Motions）各自提交、各自推送（SSH），再在 Momo 里更新指针；先推子模块，再推 Momo。

## 五、验收

- Momo：`node tools/test/world_action_test.js`、`node tools/test/name_test.js`、`node tools/test/name_verify_test.js`、`python3 tools/test/mogents_integration_test.py`、`python3 tools/test/v5_frontend_acceptance_test.py`（改名后对应新名字），起服务时设临时状态目录。
- Mogents：`pytest -v`。Monet：`pytest -v` 与 `python3 -m monet check`。
- 手动：本地起服务，进直播间聊几句、投一个提问箱、点一个动作，后端日志只有 Mogents 一条模型通路。

## 六、需要问的

- 提示词拆分时，凡是和 `act-0-cast-and-motives.md` 不一致、或文档没写的人设细节，列清单问，不要自行裁定。
- 第 3 步合并清洗规则时，两套规则结果不同的（同一句话一套放行、一套拦下），列出例子问。

---

## 七、进度与现状（2026-12-15）

上文保留 `df2a341` 的需求、验收标准和当时的路径。以下记录当前工作树的实现，执行测试时使用本节命令。

| 范围 | 当前实现 |
|---|---|
| 目录和服务 | 使用根目录 `site/`、`server/` 和 `MOMO_*`。Momo 挂载 Mogents 路由，保留状态存储、榜单、管理后台和语音服务。 |
| P2 舞台 | Motions 的 `PenHolderProp` 管理唯一笔筒。35 个剧情片段、别名和 Ib 定格钩子由 `site/motions/live-room-suite.js` 接入，Momo 只负责调度。 |
| 剧情和提示词 | Monet 按说话人、幕次生成卡片。工具提示词归 Mogents。已确认剧情沿用，其他判断和对照例句见[审阅清单](dialogue-decisions-review.md)。 |
| 公屏 | 只有阶段引擎生成本次角色回复。普通聊天、定型梗、@ 常驻共用入口。独立语境裁决只判断玩家用意，阶段引擎消费结论并生成回应。昵称、背景弹幕、礼物、回调等有各自结构化任务，不再竞争同一条公屏回复。 |
| 昵称 | 表单与榜单同用 `review_nickname` 和 `NicknameGatekeeper`。榜单复用表单已审核的结果，独立复查不累计玩家违规。加载历史榜单时只执行同一套本地规则。 |
| 词表 | `Mogents/mogents/data/profanity.json` 是唯一源。浏览器仍从 `/data/profanity.json` 取，Momo 仅提供这一个文件。安装 Monet 包后可脱离 Momo 目录测试 Mogents。 |
| 剧情图存档 | Monet 定义快照和恢复语义，Momo 的 `server/story_store.py` 负责写入，按会话隔离并原子替换。 |

### 当前接口

`server/app.py` 在进程内挂载 `mogents.router.create_router`，传入会话记录、梗存储和昵称判定回调。静态站公开 `site/`、指定的 Motions 资源及共享词表。模型配置由 `mogents.config` 读取，Momo 没有独立的模型客户端。

Monet 已于 2026-12-15 重建（Monet `bd2df76`，见 Monet `docs/engine.md`）：旧的 `catalog/momo/` 与注册表合约已删除，真实剧情待按分幕正文迁入。Mogents 的 `mogents.monet_contract.load_monet_bundle()` 仍引用旧接口，接入新引擎前 Mogents 无法导入 Monet。工具提示词在 `Mogents/mogents/data/`。

浏览器通过 `site/js/api.js` 使用同一会话。普通公屏消息只提交一次。后端先由 SemanticJudge 结合词库、已学片段与搜索证据判断用法，再交当幕卡生成台词。明确冒犯从会话状态取级别并直接回应。客户端还有提前分流和独立计数，按 [Monet 设计](monet-design.md) 记分迁入 Monet 后，前端计数删除。接管范围、实测取舍与后续问题见[玩家语言识别](player-language-recognition.md)。私聊、提问箱和积分点播走阶段接口。

| HTTP | 路径 | 用途 |
|---|---|---|
| POST | `/api/session` | 创建或恢复浏览器会话 |
| POST | `/api/mogents/turn` | 公屏、常驻弹幕、回调、赠礼、梗检查 |
| POST | `/api/mogents/v6-step` | 私聊、提问箱、积分动作和剧情窗口 |
| POST | `/api/mogents/qbox/reopen` | 暗室完成后恢复当前会话的提问箱 |
| POST | `/api/name` | 审核昵称并通知榜单 |
| GET | `/api/mogents/story/graph` | 前端可读的节点、选择和边 |
| GET | `/api/mogents/story/{sid}` | 当前节点及可用选择 |
| POST | `/api/mogents/story/{sid}/choose/{choice_id}` | 提交当前节点的选择 |
| POST | `/api/mogents/story/{sid}/save/{slot}` | 保存到当前会话的 1 至 6 号槽 |
| POST | `/api/mogents/story/{sid}/restore/{slot}` | 恢复该会话的快照 |
| POST | `/api/mogents/forget` | 按 sid 清除会话与快照 |

剧情图从 `act0_seed_slot` 开始。提交 `act0.seed.fresh_slot` 后进入 `act1_zaima_ladder`。错误节点、无效槽位和不存在的存档返回 HTTP 400。快照和不可逆标记写入 `MOMO_STATE/story/`，每个会话一份文件。重启后用相同的 sid 和槽号显式读档。未保存的普通进度不会自动恢复。会话过期只释放内存，主动 forget 会删除该会话的六个槽。

### 后续剧情编排范围

本次只提供剧情编排接口。网页仍执行 `site/js/director.js` 和 `site/data/beats.json`，新剧情会话不会自动接管直播间、旧浏览器存档或筒子楼检查点。人物动机以 [人物底卡](storyline/act-0-cast-and-motives.md) 为准。人物卡由 Monet 按说话人和幕次分发，具体依据见[剧情索引](storyline/README.md)。

### 当前验收命令

在仓库根目录执行。浏览器验收需要 Chromium 和 Playwright。

```bash
python3 -m pip install playwright
python3 -m playwright install chromium
node tools/test/world_action_test.js
node tools/test/name_test.js
node tools/test/name_verify_test.js
python3 tools/test/room_contract_test.py
python3 tools/test/story_restart_test.py
python3 tools/test/board_review_test.py
node tools/content/memes_validate.js
python3 tools/test/story_questions_test.py
python3 tools/test/mogents_integration_test.py
python3 tools/test/chat_client_test.py
python3 tools/test/frontend_acceptance_test.py
(cd Monet && python3 -m monet check && python3 -m pytest -q)
(cd Mogents && python3 -m pytest -q)
```

设置 `MOMO_LIVE_TEST=1` 后运行 `tools/test/mogents_integration_test.py` 会向配置的模型发送合成测试输入，检查昵称、公屏、提问箱、付费动作、梗识别、节点执行和日志隐私。
