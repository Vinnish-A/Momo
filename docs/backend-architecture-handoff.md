# 后端架构整理：需求与现状

这份文档交给后端实现。它**不涉及剧情内容**：剧情、演出主线和分支都以 `docs/storyline/` 为准，另行决定。这次只理清两件事：每样东西由谁负责，数据从哪里来。

第一到第六节是当初提出的需求，保留了当时的路径和验收标准；第七节记录现在的实现情况，执行测试时请用第七节里的命令。

## 一、目标

四个仓库各管一件事，每样东西只保留一份。

| 仓库 | 负责 | 不再负责 |
|---|---|---|
| **Monet** | 剧情和人物的唯一登记处，包括人格卡、各幕的角色卡、剧情状态图、事件和异象清单，以及导出给下游的合约 | — |
| **Mogents** | 唯一调用大模型的地方，负责寞寞的台词、老观众的弹幕、提问箱、私聊、审核、起名检查和梗识别，还负责匹配动作请求 | 自己另存一份人设或剧情 |
| **Motions** | 身体和 3D 世界（不在本文范围内） | — |
| **Momo** | 启动器和直播间界面。服务器只保留静态站、把请求转给 Mogents、存档、管理后台和 TTS | 提示词、人设、直接调用大模型 |

## 二、当时的问题

1. **有两条调用大模型的通路。**
   - Momo 这边，`v5/server/llm.py`（约 1200 行）通过 pydantic-ai 直接调用 DeepSeek，提供 `/api/turn` 接口，前端用 `js/api.js` 访问。它负责寞寞的台词、老观众的弹幕、回调、审核（`vet`、`vet_crowd`）、梗检查（`memecheck`）和起名检查（`check_name`，`board.py` 也会用到）。此外，`regs.py`（结局 C 里的常驻观众 Agent）、`memelearn.py` 和 `websearch.py` 也各自调用模型。
   - Mogents 这边，`mogents/llm_client.py` 经由 `v5/server/mogents_router.py` 挂在 `/api/mogents/*` 下，前端用 `js/mogents_client.js` 访问。它负责阶段引擎 `v6-step`，以及 `turn`、`qbox`、`nickname` 等接口。
   - 结果是同一个寞寞，有两套提示词、两套清洗规则在替她说话。
2. **人设写了三份。**
   - `docs/v5-storyline/act-0-cast-and-motives.md` 是人物底卡，以它为准；
   - Monet 里有 `monet/catalog/momo_v5/cast.py` 和 `monet/stage_cards.py`；
   - Momo 里有 `v5/server/prompts/` 下的约 20 个文件（`persona.md`、`her.md`、`world.md`、`setting.md`、`rules.md`、`crowd.md`、`npc.md`、`regs.md`、`examples.md`、`vet*.md`、`name.md`、`memecheck.md`、`kind_*.md` 等），只有 `llm.py` 会读。
   - Mogents 的 `personas.py` 读的是 Monet 导出的内容，而 Momo 的 `llm.py` 读的是自己的 md 文件。
3. **Monet 的合约靠手抄。** Monet 的 `tools/build.py` 导出到 `Monet/dist/contracts/mogents_agent_bundle.json`，而 Mogents 读的是自己仓库里的副本 `mogents/data/monet_agent_bundle.json`。两个文件名字不同，只能靠人手同步。
4. **Mogents 的路由写在 Momo 里。** `v5/server/mogents_router.py`（约 800 行）先改 `sys.path`，再在进程内导入 Monet 和 Mogents，里面还夹着鉴权、存档、会话记录等业务逻辑。
5. **有两处在读密钥。** Momo 的 `tools/_keys.py` 和 Mogents 的 `mogents/config.py` 都会读 `config/secrets.toml`。
6. **到处挂着 v5。** 早期的 v1 到 v4 和这个项目已经没有关系，不需要再标版本号。带 v5 的地方有：
   - `v5/` 目录（855 个文件）；
   - `docs/v5-*`（19 份）；
   - `WW5_STATE` 等环境变量（出现在 `v5/server/*.py`、`tools/sessions.py`、`tools/test/mogents_integration_test.py`）；
   - Monet 的目录 `catalog/momo_v5` 和函数 `build_momo_v5_registry`；
   - 虚拟环境路径 `~/.venvs/ww5-server`（在仓库外面，`v5/server/run.sh` 引用了它）。

## 三、要做的事

按顺序做。每做完一步，先跑测试，通过了再做下一步。

### 1. 去掉 v5（只是搬家，最先做）

- 把 `v5/site/` 移到 `site/`，`v5/server/` 移到 `server/`，所有引用这些路径的地方都跟着改，包括 `tools/`（其中有 `promote_live.py` 里的路径常量）、测试、`run.sh`、`.gitignore` 和 README。
- `docs/v5-*.md` 去掉 `v5-` 前缀，`docs/v5-storyline/` 改成 `docs/storyline/`，文档之间的链接跟着改。
- 环境变量 `WW5_*` 改成 `MOMO_*`。
- Monet 里 `momo_v5` 的命名改成不带版本号的名字，例如 `catalog/momo`、`build_momo_registry`；Mogents 和 Momo 里的引用跟着改。
- 不保留兼容层。现在没人在玩，旧部署不用管。
- 完成标准：在全仓库执行 `grep -i v5`（排除 `mds/` 和 git 历史），只剩下剧情文字里必要的说法，并且所有测试通过。

### 2. 人格卡和提示词收归 Monet

- 把 Momo `prompts/` 里的内容按用途拆进 Monet：
  - 人物本身（寞寞、各位常驻、路人）放进人物卡；
  - 世界观和规矩放进共享前缀；
  - 各个场景的说话要求，例如弹幕、提问箱、回调、额外台词等 `kind_*`，放进角色卡；
  - 审核、梗检查、起名检查这类**不属于人设的工具提示词**放进 Mogents，不进 Monet。
- 和 `act-0-cast-and-motives.md` 冲突时，以这份文档为准。拿不准的地方列出来问，不要自己决定。
- Monet 导出一份完整的合约，包含 Mogents 需要的全部人设和角色卡，Mogents 只读这份合约。
- 完成标准：Momo 仓库里没有 `prompts/`，Mogents 里没有手写的人设文字，Monet 的检查（`python3 -m monet check`）能发现人设缺了哪些项。

### 3. 大模型调用全部收归 Mogents

- 把 `llm.py` 的功能搬进 Mogents，包括寞寞的台词、老观众的弹幕、回调、审核、梗检查和起名检查，连同那些清洗和纠错规则（`clean_her`、`clean_crowd`、`order_fix`、`facts_fix`、`harass_fix` 等）。和 Mogents 里已有的重复部分（`linter.py`、`nickname.py`、阶段引擎）合并成一套，不要两套并存。
- `regs.py`、`memelearn.py`、`websearch.py` 里调用模型的部分也一样搬走，Momo 只保留数据的读写。
- 统一使用 Mogents 的模型客户端，由 `mogents/config.py` 读密钥，删掉 Momo 对 `tools/_keys.py` 的调用。
- 接口方面，Mogents 提供一个 FastAPI router，也就是把现在的 `mogents_router.py` 搬进 Mogents，Momo 的服务器把它挂上就行，仍然只跑一个进程。前端合并成一套接口：`/api/turn` 和 `/api/mogents/turn` 只留一个，`js/api.js` 和 `js/mogents_client.js` 也相应合并。
- 完成标准：Momo 服务器不导入任何模型 SDK，`grep -r "deepseek\|pydantic_ai\|openai" server/` 没有结果，前端只有一套对话接口。

### 4. Monet 到 Mogents 的合约自动同步

- 去掉 Mogents 里手抄的 `monet_agent_bundle.json`。可以让 Mogents 启动时直接从 Monet 生成（Monet 是子模块，也在 `sys.path` 里），也可以由构建脚本写到固定位置，再在测试里校验它和 Monet 一致。
- Monet 改了人设或剧情图以后，不需要任何手工复制，Mogents 就能用上。
- 完成标准：在 Monet 里改一处文字，Mogents 的测试里就能看到变化；不存在第二份副本。

### 5. 给 Momo 服务器瘦身

第 2 到第 4 步做完以后，`server/` 里只剩下这些：`app.py`（静态站、挂载 Mogents router、模型文件，以及 `/motions` 的挂载）、存档和会话记录、陪伴榜的读写、管理后台和 TTS。目标是一个能从头读到尾的小服务。

### 6. 为剧情编排收归 Monet 准备接口（只做接口，不动剧情内容）

- 现在每一幕怎么走，写死在前端的 `site/js/director.js`（约 5000 行，**很多地方不可靠，只能当参考**）和 `site/data/beats.json` 里。Monet 已经有剧情状态机，即 `monet/runtime.py` 里的 `MonetSession`，支持节点、分支、守卫条件和读档，但前端没有用它。
- 这次只要求两件事：Monet 能把剧情状态图导出成前端能读的格式（`site/generated/monet_bundle.js` 已经有了雏形）；提供按会话划分的后端接口，能查当前节点、提交玩家的选择、读档和存档。前端的执行器以及剧情内容的对齐，以后另做。

## 四、不能做的事

- **不打印、不提交 `config/secrets.toml`**，也不把密钥写进日志。
- **`mds/` 里有 GitHub 令牌**，不要读出来，不要引用，也不要提交。
- **测试只用临时的状态目录**（当时叫 `WW5_STATE`，改名后叫 `MOMO_STATE`），不碰真实的状态目录，不占用 8931 端口，不动正在运行的服务进程。
- **不运行 `tools/promote_live.py`**。
- **不提交 Monet 生成的 `site/generated/monet_bundle.js`**。
- 子模块（Monet、Mogents、Motions）各自提交、各自通过 SSH 推送，然后在 Momo 里更新指针。先推子模块，再推 Momo。

## 五、验收（当时的标准）

- Momo：`node tools/test/world_action_test.js`、`node tools/test/name_test.js`、`node tools/test/name_verify_test.js`、`python3 tools/test/mogents_integration_test.py`、`python3 tools/test/v5_frontend_acceptance_test.py`（改名后换成对应的新名字）。启动服务时设置临时状态目录。
- Mogents：`pytest -v`。Monet：`pytest -v` 和 `python3 -m monet check`。
- 手动验收：在本地启动服务，进直播间聊几句，投一个提问箱，点一个动作，确认后端日志里只有 Mogents 这一条模型通路。

## 六、需要先问的

- 拆分提示词时，凡是和 `act-0-cast-and-motives.md` 不一致的人设细节，或者文档里没写的人设细节，都列成清单来问，不要自己决定。
- 第 3 步合并清洗规则时，如果两套规则对同一句话结果不同，比如一套放行、一套拦下，把这些例子列出来问。

---

## 七、当前进度

上面几节保留了 `df2a341` 时的需求、验收标准和当时的路径。这一节记录当前工作树里的实现，执行测试时请用本节的命令。

| 范围 | 当前实现 |
|---|---|
| 目录和服务 | 已经改用根目录下的 `site/`、`server/` 和 `MOMO_*` 环境变量。Momo 挂载 Mogents 的路由，自己保留状态存储、榜单、管理后台和语音服务。 |
| 舞台合并（P2） | 唯一的笔筒由 Motions 的 `PenHolderProp` 管理。35 个剧情片段、别名和 Ib 定格钩子由 `site/motions/live-room-suite.js` 接入，Momo 只负责调度。 |
| 剧情和提示词 | Monet 按说话人和幕次生成人物卡。工具提示词归 Mogents。已经确认的剧情照旧沿用，其余需要判断的地方和对照例句见[审阅清单](dialogue-decisions-review.md)。 |
| 公屏 | 每次只由阶段引擎生成角色的回复。普通聊天、定型的梗和 @ 常驻都走同一个入口。另有一个独立的语境判断，只负责判断玩家的用意；阶段引擎拿到它的结论，再生成回应。昵称、背景弹幕、礼物和回调各有自己的结构化任务，不再争抢同一条公屏回复。 |
| 昵称 | 表单和榜单都用 `review_nickname` 和 `NicknameGatekeeper`。榜单直接沿用表单已经审核过的结果；榜单自己的复查不累计玩家的违规次数。加载历史榜单时，只执行同一套本地规则。 |
| 词表 | 唯一的来源是 `Mogents/mogents/data/profanity.json`。浏览器仍然从 `/data/profanity.json` 取词表，Momo 只提供这一个文件。装好 Monet 包以后，Mogents 可以离开 Momo 目录单独测试。 |
| 剧情图存档 | 快照和恢复的规则由 Monet 定义，写入由 Momo 的 `server/story_store.py` 负责，按会话分开存放，并用原子替换的方式写入。 |

### 当前接口

`server/app.py` 在进程内挂载 `mogents.router.create_router`，并传入会话记录、梗存储和昵称判定这几个回调。静态站公开 `site/`、指定的 Motions 资源和共享词表。模型配置由 `mogents.config` 读取，Momo 没有自己的模型客户端。

Monet 已经重建（Monet `bd2df76`，见 Monet 的 `docs/engine.md`）。旧的 `catalog/momo/` 和注册表合约已经删除，真实剧情还要按分幕正文重新迁进去。Mogents 的 `mogents.monet_contract.load_monet_bundle()` 仍然引用旧接口，所以在接入新引擎之前，Mogents 无法导入 Monet。工具提示词放在 `Mogents/mogents/data/`。

浏览器通过 `site/js/api.js` 使用同一个会话，普通的公屏消息只提交一次。后端先由 SemanticJudge 结合词库、已经学到的片段和搜索到的证据，判断玩家这句话的用法，再交给当前这一幕的人物卡生成台词。遇到明确的冒犯，就从会话状态里取出冒犯级别，直接回应。客户端目前还有一套提前分流和独立计数，等记分按 [Monet 设计](monet-design.md) 迁进 Monet 以后，前端的计数就删掉。哪些已经接管、实测时做了哪些取舍、后面还有哪些问题，见[玩家语言识别](player-language-recognition.md)。私聊、提问箱和积分点播走阶段接口。

| HTTP | 路径 | 用途 |
|---|---|---|
| POST | `/api/session` | 创建或恢复浏览器会话 |
| POST | `/api/mogents/turn` | 公屏、常驻弹幕、回调、赠礼、梗检查 |
| POST | `/api/mogents/v6-step` | 私聊、提问箱、积分动作和剧情窗口 |
| POST | `/api/mogents/qbox/reopen` | 提问箱小游戏玩完后恢复当前会话的提问额度 |
| POST | `/api/name` | 审核昵称并通知榜单 |
| GET | `/api/mogents/story/graph` | 前端可读的节点、选择和边 |
| GET | `/api/mogents/story/{sid}` | 当前节点及可用选择 |
| POST | `/api/mogents/story/{sid}/choose/{choice_id}` | 提交当前节点的选择 |
| POST | `/api/mogents/story/{sid}/save/{slot}` | 保存到当前会话的 1 至 6 号槽 |
| POST | `/api/mogents/story/{sid}/restore/{slot}` | 恢复该会话的快照 |
| POST | `/api/mogents/forget` | 按 sid 清除会话与快照 |

剧情图从 `act0_seed_slot` 开始，提交 `act0.seed.fresh_slot` 以后进入 `act1_zaima_ladder`。节点不对、槽位无效或者存档不存在时，返回 HTTP 400。快照和不可逆标记写在 `MOMO_STATE/story/` 下，每个会话一个文件。重启以后，要用相同的 sid 和槽号明确地读档；没有保存过的普通进度不会自动恢复。会话过期只会释放内存，而主动调用 forget 会删除这个会话的六个存档槽。

### 后续剧情编排的范围

这次只提供剧情编排的接口。网页仍然执行 `site/js/director.js` 和 `site/data/beats.json`，新的剧情会话不会自动接管直播间、旧的浏览器存档或者筒子楼的检查点。人物动机以[人物底卡](storyline/act-0-cast-and-motives.md)为准。人物卡由 Monet 按说话人和幕次分发，具体依据见[剧情索引](storyline/README.md)。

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
python3 tools/test/grounded_dialogue_test.py
python3 tools/test/mogents_integration_test.py
python3 tools/test/chat_client_test.py
python3 tools/test/frontend_acceptance_test.py
(cd Monet && python3 -m monet check && python3 -m pytest -q)
(cd Mogents && python3 -m pytest -q)
```

设置 `MOMO_LIVE_TEST=1` 以后再运行 `tools/test/mogents_integration_test.py`，测试会向配置好的模型发送合成的测试输入，检查昵称、公屏、提问箱、付费动作、梗识别、节点执行和日志隐私。

正式验收也要在主仓运行 `MOMO_LIVE_TEST=1 python3 tools/test/grounded_dialogue_test.py`。脚本使用临时状态，串行测试八种合成输入各三次。每轮先从第四幕的证明路线创建独立房间。各次失败分别计入结果，不拿重试覆盖失败。回放页面的 `/data/vods.json` 由主服务从 `Monet/assets/vods.json` 提供。改动后重启测试进程以刷新共享的回放索引。

## 修订记录

- 2026-12-14：写下第一到第六节的需求，交给后端实现。
- 2026-12-15：补上第七节，记录当时的实现进度；Monet 在这一天重建（`bd2df76`）。全文按[中文写作规范](chinese-writing.md)重写。
