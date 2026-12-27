# 后端交接

这份文档记录后端现在的实现、接口和验收命令。剧情以[分幕正文](storyline/README.md)为准，已经废掉的做法见[糟粕目录](discarded.md)。

## 当前进度

| 范围 | 当前实现 |
|---|---|
| 目录和服务 | 已经改用根目录下的 `site/`、`server/` 和 `MOMO_*` 环境变量。Momo 挂载 Mogents 的路由，自己保留状态存储、榜单、管理后台和语音服务。 |
| 舞台合并（P2） | 唯一的笔筒由 Motions 的 `PenHolderProp` 管理。33 个剧情片段、别名和 Ib 定格钩子由 `site/motions/live-room-suite.js` 接入，Momo 只负责调度。 |
| 剧情和提示词 | Monet 按说话人和幕次生成人物卡。工具提示词归 Mogents。 |
| 公屏 | 每次只由阶段引擎生成角色的回复。普通聊天、定型的梗和 @ 常驻都走同一个入口。另有一个独立的语境判断，只负责判断玩家的用意；阶段引擎拿到它的结论，再生成回应。昵称、背景弹幕、礼物和回调各有自己的结构化任务，不再争抢同一条公屏回复。 |
| 昵称 | 表单和榜单都用 `review_nickname` 和 `NicknameGatekeeper`。榜单直接沿用表单已经审核过的结果；榜单自己的复查不累计玩家的违规次数。加载历史榜单时，只执行同一套本地规则。 |
| 词表 | 唯一的来源是 `Mogents/mogents/data/profanity.json`。浏览器仍然从 `/data/profanity.json` 取词表，Momo 只提供这一个文件。装好 Monet 包以后，Mogents 可以离开 Momo 目录单独测试。 |
| 剧情图存档 | 快照和恢复的规则由 Monet 定义，写入由 Monet 的 `Store`（`monet/session.py`）负责，按会话分开存放在 `MOMO_STATE/story/` 下。 |

### 用 HTTPS 启动

`server/run.sh` 默认在 `127.0.0.1:8970` 上提供 HTTP。前面的转发要求本机提供 HTTPS 时，用 `MOMO_CERT` 和 `MOMO_CERT_KEY` 指定证书和私钥，服务会直接用 HTTPS 启动，不用另外架反向代理。测试站的网址和转发方式不写进仓库。

`GET /api/health` 返回固定的 `{"ok":true,"model":true}`，只能说明服务连得上，不能说明模型可用。

### 进度和回放

同一局的活动进度写到 `MOMO_STATE/story/<sid>/live.json`。剧情变更、暂停和恢复都会更新这份记录。服务重启后从中恢复，玩家手动保存的六个槽位各自独立。切档时新页面先装入选中槽位的快照，再启动聊天和舞台。

Monet 的 `replay_access(session, viewer)` 决定回放对谁可见。寞寞和提问箱能查到自己藏过的全部场次。当前节点的 `unlocked` 给玩家本人使用，`public_replays` 供公开归档使用。试播只进前者。回放时长只给有权看这场的玩家，人物拿不到试播时长。

### 当前接口

`server/app.py` 在进程内挂载 `mogents.router.create_router`，并传入会话记录、梗存储和昵称判定这几个回调。静态站公开 `site/`、指定的 Motions 资源和共享词表。模型配置由 `mogents.config` 读取，Momo 没有自己的模型客户端。

五幕剧情登记在 `Monet/scripts/momo/`，Mogents 直接读取，没有第二份副本。引擎的说明见 Monet 的 `docs/engine.md`，工具提示词放在 `Mogents/mogents/data/`。

浏览器通过 `site/js/api.js` 使用同一个会话，每条公屏消息只提交一次。后端先判断玩家这句话的用意，再按当前这一幕的人物卡生成台词。证据、记分和结局都由 Monet 判定，前端不自己算。私聊、提问箱和积分点播走阶段接口。Mogents 接口的完整清单在 Mogents 的 `README.md`，下面是常用的几个。

| HTTP | 路径 | 用途 |
|---|---|---|
| POST | `/api/session` | 创建或恢复浏览器会话 |
| POST | `/api/mogents/turn` | 公屏、常驻弹幕、回调、赠礼、梗检查 |
| POST | `/api/mogents/v6-step` | 私聊、提问箱、积分动作和剧情窗口 |
| POST | `/api/mogents/qbox/reopen` | 提问箱小游戏玩完后恢复当前会话的提问额度 |
| POST | `/api/name` | 审核昵称并通知榜单 |
| GET | `/api/mogents/story/{sid}` | 当前节点、可用选择和待演出的台词 |
| GET | `/api/mogents/story/{sid}/ring` | 星环图、本局路径和已解锁的断点 |
| POST | `/api/mogents/story/{sid}/jump` | 跳到指定节点，只在 `MOMO_DEBUG=1` 时开放 |
| POST | `/api/mogents/story/{sid}/choose/{choice_id}` | 提交当前节点的选择 |
| POST | `/api/mogents/story/{sid}/save/{slot}` | 保存到当前会话的 1 至 6 号槽 |
| POST | `/api/mogents/story/{sid}/restore/{slot}` | 恢复该会话的快照 |
| POST | `/api/mogents/forget` | 按 sid 清除会话与快照 |

存档写在 `MOMO_STATE/story/<sid>/` 下，每个槽一个文件。没有存进槽里的进度只在内存里，重启服务以后就没了；要接着玩，得用原来的 sid 和槽号读档。调用 forget 会删掉这个会话的六个存档槽。

网页这边，`site/js/story.js` 跟着 Monet 的节点走，`site/js/director.js` 和 `site/data/beats.json` 负责演出。还没迁完的地方见[开发规范第七节](development.md#7-当前的迁移边界)。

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
python3 tools/test/slot_switch_test.py
python3 tools/test/request_once_test.py
python3 tools/test/background_clock_test.py
python3 tools/test/replay_access_test.py
python3 tools/test/ghost_agent_test.py
python3 tools/test/notification_test.py
python3 -B tools/test/quick_reply_test.py
python3 tools/test/voice_room_test.py
python3 -B tools/test/playback_control_test.py
python3 -B tools/test/player_reach_test.py
python3 -B tools/test/controls_rage_test.py
python3 -B tools/test/eighth_live_test.py
python3 -B tools/test/live_body_test.py
python3 -B tools/test/first_break_test.py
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

运行 `python3 -B tools/test/qbox_agent_test.py` 会调用实际配置的模型，逐句核对提问箱的 24 组匿名问题。每次用独立的临时房间。

正式验收也要在主仓运行 `MOMO_LIVE_TEST=1 python3 tools/test/grounded_dialogue_test.py`。脚本使用临时状态，串行测试八种合成输入各三次。每轮先从第四幕的证明路线创建独立房间。各次失败分别计入结果，不拿重试覆盖失败。回放页面的 `/data/vods.json` 由主服务从 `Monet/assets/vods.json` 提供。改动后重启测试进程以刷新共享的回放索引。

## 修订记录

- 2026-12-14：写下后端整理的需求。
- 2026-12-15：补上实现进度；Monet 在这一天重建（`bd2df76`）。全文按[中文写作规范](chinese-writing.md)重写。
- 2026-12-23：按现在的代码更正，删掉已经做完的前六节需求。
