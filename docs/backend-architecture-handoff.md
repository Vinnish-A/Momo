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

## 二、当前接口

`server/app.py` 在进程内挂载 `mogents.router.create_router`，传入会话记录、梗存储和昵称判定回调。静态站只公开 `site/` 和指定的 Motions 资源。模型配置由 `mogents.config` 读取，Momo 没有独立的模型客户端。

`Monet/monet/catalog/momo/` 保存剧情与人物卡。`mogents.monet_contract.load_monet_bundle()` 从冻结的注册表生成合约，并在进程内缓存。修改卡片后重启服务即可，不需要复制 JSON。工具提示词在 `Mogents/mogents/data/`。

浏览器通过 `site/js/api.js` 使用同一会话。普通公屏消息只提交一次，服务端并行处理审核和阶段台词，客户端显示 `beat.reply`，按 `stage_outcome` 执行演出。定型梗由 Mogents 的上下文判定与演出逻辑处理。私聊、提问箱和积分点播走阶段接口。

| HTTP | 路径 | 用途 |
|---|---|---|
| POST | `/api/session` | 创建或恢复浏览器会话 |
| POST | `/api/mogents/turn` | 公屏、常驻弹幕、回调、赠礼、梗检查 |
| POST | `/api/mogents/v6-step` | 私聊、提问箱、积分动作和剧情窗口 |
| POST | `/api/mogents/qbox/reopen` | 暗室完成后恢复当前会话的提问箱，保留真门求助记录 |
| POST | `/api/name` | 审核昵称并通知榜单 |
| GET | `/api/mogents/story/graph` | 前端可读的节点、选择和边 |
| GET | `/api/mogents/story/{sid}` | 当前节点及可用选择 |
| POST | `/api/mogents/story/{sid}/choose/{choice_id}` | 提交当前节点的选择 |
| POST | `/api/mogents/story/{sid}/save/{slot}` | 保存到当前会话的 1 至 6 号槽 |
| POST | `/api/mogents/story/{sid}/restore/{slot}` | 恢复该会话的快照 |
| POST | `/api/mogents/forget` | 按 sid 清除会话与快照 |

剧情图从 `act0_seed_slot` 开始。提交 `act0.seed.fresh_slot` 后进入 `act1_zaima_ladder`。错误节点、无效槽位和不存在的存档返回 HTTP 400。快照仅在当前进程内有效。

## 三、范围

本次只提供剧情编排接口。网页仍执行 `site/js/director.js` 和 `site/data/beats.json`，新剧情会话不会自动接管直播间、旧浏览器存档或筒子楼检查点。人物动机以 [人物底卡](storyline/act-0-cast-and-motives.md) 为准。人物卡由 Monet 按说话人和幕次分发，具体依据见[剧情索引](storyline/README.md)。

## 四、红线

- **不打印、不提交 `config/secrets.toml`**；不把密钥写进日志。
- **`mds/` 里有 GitHub 令牌**：不读出、不引用、不提交。
- **测试只用临时状态目录**（`MOMO_STATE`），不碰真实状态目录，不占 8931 端口，不动正在运行的服务进程。
- **不运行 `tools/promote_live.py`**。
- **不提交 Monet 的生成文件 `site/generated/monet_bundle.js`**。
- 子模块（Monet、Mogents、Motions）各自提交、各自推送（SSH），再在 Momo 里更新指针；先推子模块，再推 Momo。

## 五、验收

在仓库根目录执行。浏览器验收需要 Chromium 和 Playwright。

```bash
python3 -m pip install playwright
python3 -m playwright install chromium
node tools/test/world_action_test.js
node tools/test/name_test.js
node tools/test/name_verify_test.js
python3 tools/test/room_contract_test.py
python3 tools/test/story_questions_test.py
python3 tools/test/mogents_integration_test.py
python3 tools/test/chat_client_test.py
python3 tools/test/frontend_acceptance_test.py
(cd Monet && python3 -m monet check && python3 -m pytest -q)
(cd Mogents && python3 -m pytest -q)
```

设置 `MOMO_LIVE_TEST=1` 后运行 `tools/test/mogents_integration_test.py` 会向配置的模型发送合成测试输入，检查昵称、公屏、提问箱、付费动作、梗识别、节点执行和日志隐私。
