# 寞寞（Momo）· 自习室

一部只做桌面横屏的恐怖游戏，看起来是一个陪人自习的直播间。主播寞寞坐在镜头前写字，弹幕里有几个老观众，还有你。网页是纸，鼠标是笔，你说出的第一句“在吗”，就是请笔仙的开场。请来了，走之前就得把她送走。

全剧五幕，一局一小时左右。前四幕在直播间，靠公屏、私聊、提问箱和回放套她的话、攒证据、说服别人；第五幕从同桌到筒子楼，最后把她送走。

游戏只在内部玩，不公开传播。下面的文档都有剧透。

## 从哪里看起

| 想做什么 | 看哪里 |
|---|---|
| 做演出、查交付要求 | [桌面演出制作与验收](docs/storyline/production-art-and-performance.md)、[实测记录](docs/storyline/performance-retest.md) |
| 改剧情 | [分幕剧情目录](docs/storyline/README.md) |
| 开发第五幕追逐模型 | [任务与分工](docs/wraith/README.md)、[独立验收规程](docs/wraith/acceptance.md)、[开工前审查记录](docs/wraith/review-2026-12-28.md) |
| 改台词和文案 | [中文写作规范](docs/chinese-writing.md)、[沉浸规则](docs/immersion-rules.md) |
| 试包、核对正式入口和资源范围 | [桌面版资源和试包](docs/desktop.md) |
| 改代码 | [AGENTS.md](AGENTS.md)（什么不许做）、[开发规范](docs/development.md)（改动放在哪个仓库） |
| 查什么已经废掉、不许再用 | [糟粕目录](docs/discarded.md) |
| 查接口、跑验收 | [后端交接](docs/backend-architecture-handoff.md) |

## 四个仓库

| 位置 | 负责什么 |
|---|---|
| `Monet/` | 剧情。五幕的节点、选择、证据、记分、结局和人物卡，都在 `scripts/momo/`。 |
| `Mogents/` | 听和说。判断玩家这句话想做什么，生成角色的回应，调用模型。 |
| `Motions/` | 身体。模型、动作、表情、场景和贴图。 |
| 本仓库 | 玩家看到和听到的一切：`site/` 是直播间网页，不用构建；`server/` 提供网页、榜单、会话记录和她的声音；`tools/` 是测试和试玩工具。 |

前三个是子模块。

## 本地运行

需要 Python 3.11 以上和 ffmpeg。

```bash
git submodule update --init --recursive
python3 -m pip install -e ./Monet -e './Mogents[server,dev]' numpy scipy pypinyin
```

新建 `config/secrets.toml`，填上对话模型和语音的配置。这个文件不进仓库。语音各项的含义见[寞寞的声音](server/tts/README.md)。

```toml
[llm]
base_url = "…"
api_key = "…"
model = "…"

[minimax]
base_url = "…"
api_key = "…"
voice_id = "…"
model = "…"
```

然后启动：

```bash
MOMO_DEBUG=1 MOMO_STATE="$(mktemp -d)" ./server/run.sh
```

打开 http://127.0.0.1:8970/ 。常用的环境变量：

| 变量 | 作用 |
|---|---|
| `MOMO_STATE` | 存档、会话记录、榜单和语音缓存放在哪里。上面用的是临时目录；想保留存档，就换成固定目录。 |
| `MOMO_PORT` | 端口，默认 8970。 |
| `MOMO_CERT`、`MOMO_CERT_KEY` | 证书和私钥的路径。两个都给，就用 HTTPS 启动。 |
| `MOMO_DEBUG` | 设为 1 才能跳到指定的剧情节点。 |

调试不用从头玩。在网址后面加 `?dev&at=节点名`，就会直接跳到那里，例如 `?dev&at=screenshot`。节点名在 `Monet/scripts/momo/` 里查。
