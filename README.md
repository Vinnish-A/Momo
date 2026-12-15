# 寞寞（Momo）· 自习室

这是一部伪装成「陪伴学习直播间」的网页心理恐怖作品。主播寞寞是一个 3D 学习主播，弹幕区里有老观众、路人，还有你。整个设定的根基是「网页笔仙 × 咒怨」：网页就是纸，鼠标就是笔；谁问了一句「在吗」，走之前就得把她送走。

开发之前，先看[四仓开发规范](docs/development.md)和[剧情依据](docs/storyline/README.md)。

## 代码和素材

| 位置 | 内容 |
|---|---|
| `site/` | 直播间，不需要构建。入口是 `index.html` 和 `js/main.js`。剧情目前仍由 `js/director.js` 和 `data/beats.json` 推进。 |
| `site/js/world/` | 环境、身体状态、动作执行和积分点播。`js/stage/` 负责现场演出。35 个剧情片段和唯一的笔筒都由 Motions 提供。 |
| `server/` | FastAPI 静态站、Mogents 路由挂载、会话记录、榜单、梗存储、管理后台和 TTS。 |
| `Monet/` | 人物、场景卡、剧情图、分支、会话和合约。[剧情依据与分幕主线](docs/storyline/README.md)列出了每条规则的来源，分支矩阵里还有待定的项。 |
| `Mogents/` | 在进程内读取 Monet 合约，处理对话、审核、私聊、提问箱、动作请求和模型调用。 |
| `Motions/` | 模型、场景、骨架、动作、表情和贴图只在这里维护。舞台直接加载 `/motions/stage/`。 |
| `tools/` | 验收脚本、素材工具、会话查看和发布脚本。 |

## 本地运行

需要 Python 3.11 或更高版本。密钥放在仓库根目录的 `config/secrets.toml`，只有 `Mogents/mogents/config.py` 会读它。模型配置写在 `[llm]` 下，包括 `base_url`、`api_key` 和 `model` 三项。

```bash
git submodule update --init --recursive
python3 -m pip install -e ./Monet -e './Mogents[server,dev]'
MOMO_PORT=8970 MOMO_STATE="$(mktemp -d)" ./server/run.sh
```

启动后打开 http://127.0.0.1:8970/?dev 。调试时可以在浏览器控制台里调用 `WW.director.dev.stage(2, {name:"阿青"})`。本地语音服务用 8971 端口，见 [TTS](server/tts/README.md)。

`MOMO_STATE` 保存会话记录、用户榜单和用量，上面的命令用的是一个临时目录。剧情图有六个存档槽，存在 `MOMO_STATE/story/` 下。重启服务时，只要沿用同一个目录、同一个会话 ID 和同一个槽号，就能恢复进度。接口、验收命令和迁移边界见[后端交接](docs/backend-architecture-handoff.md)。

## 必须遵守的约束（摘要）

- 每一处惊吓都要落到屏幕前的真人身上。回放的结果是确定的，不调用大模型。
- 恐怖感首先来自异常，不靠血腥。每个吓人的画面，都要在同一帧配上声音。
- 同桌环节会申请摄像头权限，但拿到权限后立刻停掉视频轨道，不读取画面，也不申请麦克风权限。不伪造系统弹窗，不阻止玩家离开。只有玩家在本页复制内容时，才改写剪贴板里的内容。
- 密钥只放在 `config/secrets.toml`，绝不能放进 `site/`，因为 `site/` 下的文件会通过 HTTP 公开。
- 真人脸的参考图、玩家会话和榜单状态都不提交进仓库。

详细规则见 `docs/immersion-rules.md` 和 `docs/storyline/design-pitfalls-and-anti-patterns.md`。
