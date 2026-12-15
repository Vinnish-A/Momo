# 寞寞（Momo）· 自习室

一个伪装成「陪伴学习直播间」的网页心理恐怖作品。主播寞寞是一个 3D 学习主播，弹幕区里有老观众、路人和你。设定根基是「网页笔仙 × 咒怨」：网页是纸，鼠标是笔；问了「在吗」的人，走之前得送她走。

开发前先看[四仓开发规范](docs/development.md)和[剧情依据](docs/storyline/README.md)。

## 代码和素材

| 位置 | 内容 |
|---|---|
| `site/` | 无构建的直播间。入口是 `index.html` 和 `js/main.js`。剧情仍由 `js/director.js` 与 `data/beats.json` 推进。 |
| `site/js/world/` | 环境、身体状态、动作执行与积分点播。`js/stage/` 负责现场演出。35 个剧情片段和唯一的笔筒均由 Motions 提供。 |
| `server/` | FastAPI 静态站、Mogents 路由挂载、会话记录、榜单、梗存储、管理后台与 TTS。 |
| `Monet/` | 人物、场景卡、剧情图、分支、会话与合约。[剧情依据与分幕主线](docs/storyline/README.md)列出规则来源，分支矩阵仍有待定项。 |
| `Mogents/` | 在进程内读取 Monet 合约，处理对话、审核、私聊、提问箱、动作请求和模型调用。 |
| `Motions/` | 模型、场景、骨架、动作、表情和贴图的唯一维护位置。舞台直接加载 `/motions/stage/`。 |
| `tools/` | 验收脚本、素材工具、会话查看和发布脚本。 |

## 本地运行

需要 Python 3.11 及以上。密钥放在仓库根目录的 `config/secrets.toml`，只由 `Mogents/mogents/config.py` 读取。模型配置使用 `[llm]` 下的 `base_url`、`api_key` 和 `model`。

```bash
git submodule update --init --recursive
python3 -m pip install -e ./Monet -e './Mogents[server,dev]'
MOMO_PORT=8970 MOMO_STATE="$(mktemp -d)" ./server/run.sh
```

打开 http://127.0.0.1:8970/?dev 。调试时可以在控制台调用 `WW.director.dev.stage(2, {name:"阿青"})`。本地语音服务使用 8971 端口，见 [TTS](server/tts/README.md)。

`MOMO_STATE` 保存会话记录、用户榜单和用量。上面的命令使用临时目录。剧情图的六槽存档在 `MOMO_STATE/story/`。重启时复用同一目录、会话 ID 和槽号即可恢复。接口、验证命令与迁移边界见 [后端交接](docs/backend-architecture-handoff.md)。

## 硬性约束（摘要）

- 每个吓点都落在屏幕前的真人身上。回放是确定性的，不调 LLM。
- 异常感优先，不靠血腥；每个吓人画面都要有同一帧的声音。
- 同桌环节会申请摄像头权限，获准后立即停止视频轨道，不读取画面，不申请麦克风权限。不伪造系统弹窗，不阻止离开；剪贴板只在本页的复制事件里改写。
- 密钥只放 `config/secrets.toml`，绝不放进 `site/`（会被 HTTP 公开）。
- 真人脸参考图、玩家会话、榜单状态都不入库。

详细规则见 `docs/immersion-rules.md` 与 `docs/storyline/design-pitfalls-and-anti-patterns.md`。
