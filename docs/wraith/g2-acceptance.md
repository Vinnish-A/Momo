# 首轮 G1、G2 隔离试装独立验收单（已撤销）

**2026-12-28，用户退回。** 首轮用 MakeHuman 头模改脸、缩窄颅顶，再拼接寞寞的长发。正面仰视 63° 能看见球状额头与发根之间的空洞和发片内侧。原检查只拍了 25°、30° 两档固定仰角，漏掉了这个缺陷。11、13 退回，撤销本单 G1、G2 全部试装签收。

以下原始记录仅供追查失败。旧构建命令、文件哈希、图片和判定仅对应被退回的试样。原配头颈试装须按[现行规程](acceptance.md)重验 11–13 和 21–24，另交独立验收单。复跑见[当前交接](g2-handoff.md)。

## 原签收记录

2026-12-28，独立代理 release_verify，未参与设计、制作、接入或自测。依据 /mnt/f/Momo/docs/wraith/acceptance.md。先复跑并记录首轮，再看开发证据。以下“通过”限表中试装子项。**G0 的 02 缺全流程持续 60 Hz 实显证据，G1、G2 整关均暂不通过，不批准进入下一关。**

## 样本与复现

- 独立证据根目录 A 为 /tmp/audit-pursuer.EoZ19J。S 为 A/study，H 为 A/hall。开发证据 D 为 /tmp/pursuer-release，原版 R 为 /tmp/momo-g0/rig。图序从 0 起，日志行从 1 起。A/first.md 为首轮记录，A/measures.log 为逐帧统计，A/cross.log 和 A/video.log 为清单交叉核对与解码计数。
- 原版对照沿用 R 和 docs/wraith/binding.md 记录的 04718208d1d2da3e1da17f276108984d43545090。试装基于主仓 2d38eca1a613905383eea1fbc5e6f4cfa2eadcd5，Motions 指针与工作树都是 4523e5ed21629470a6a661945520fae6c216614a。相关未提交内容有主仓 site/preview/pursuer、site/js/games/vr/tongzilou-wraith.js、tools/test/pursuer_*.py、tools/test/wraith_browser.py 和 Motions 下 site/models/pursuer、site/motions/pursuer-*.js、tools/pursuer。游戏默认仍装原追逐模型。T1 仅对本地页注入试装工厂和固定姿势。
- 各目录 manifest.json 的 before 与 after 一致，S、H 与 D 的共用候选文件及加载校验值一致，errors 为空。独立原图 842 + 4 张、开发原图 1237 + 1 + 88 张逐张核对 SHA-256，视频解码帧数吻合。重建副本 A/rebuild 由主仓 Motions 下原始 tools/pursuer 和 site/models/pursuer/skin.png 复制而来，运行 python3 -B tools/pursuer/bake.py 得 17554 顶点、34240 三角，详 A/rebuild.log。
- head.mesh 的 SHA-256 为 e6242f54764c48fc003ae4c7a8b3f6275da6b42bda160580f202e260a76f9591，skin.png 为 e4547a04bab2244d8ec6bcb1d239f4cddb83f145d4ce2a5c7734ec514c8bebcf，原直播 VRM 为 ff2a55a0d57f7371f7c722162951379f2358b850ea484a38f845d15881106675。核对了 Motions/site/models/pursuer/SOURCES.md 的 VRM 使用条件与 MakeHuman CC0 来源说明，未独立追溯历史供体，未取得成品美术确认。
- WSL2，Python 3.12.2，Playwright 1.58.0，Chromium 145.0.7632.6，WebGL2、ANGLE D3D12 RTX 4060 Ti，1240×776，DPR 1。临时回环入口见 S、H 的 manifest.json 中 url。S 种子 77，反向，20 Hz 仿真，开测 rAF 60 Hz。H 种子 149，正向，曝光 1.06，原灯强度详 H/manifest.json 各帧 lamps，测得 rAF 约 4.33 Hz。D 的走廊用 77，亮场正向 30 Hz。仿真原速逐帧编码与实际屏幕帧率分开记录。
- 两命令均退出 0。在 /tmp/momo-lab 隔离副本运行，复跑用新输出目录。

```bash
cd /tmp/momo-lab
unset MOMO_LIVE_TEST MOMO_AUDIT_TRACE
export MOMO_STATE="$(mktemp -d)" MOMO_ACCEPTANCE_SHOTS="$(mktemp -d)"
out="$(mktemp -d)"
python3 -B tools/test/pursuer_study.py "$out/study" --source /mnt/f/Momo --suite all --direction -1 --hz 20 --pause-at .54 --stop-at .31
python3 -B tools/test/pursuer_corridor.py "$out/hall" --source /mnt/f/Momo --stills --seed 149
```

## 专项判定

| 编号 | 操作与预期 | 实际 | 证据 | 判定 |
|---|---|---|---|---|
| 11a | 去发灰模正、左右 45°、左右侧及仰视看体积 | 鼻翼和唇缘起伏，侧颏有厚度，颏下连颈，眼球在睑内 | S/gray{+0,±45,±90,-up}.png | 通过 |
| 11b | 同角度完整材质及近看 | 鼻梁无跨面纹理，口裂随双唇，无列牙。0.26 m 近看上下睑有厚度 | S/full{+0,±45,±90,-up}.png，S/{gray,full}-close{,-up}.png | 通过 |
| 11c | 连续转头看轮廓 | 正反向可见鼻唇和下颌先后转入侧影，未见眼球穿出 | S/{gray,full}-turn.mp4 0–60 帧，D/study/full-turn/0008–0022.png | 通过 |
| 12a | 固定头灯扫视往返 | 右眼方向 X 从 −0.4514 经 0.0231 至 0.4833 后回原值，两个半程逐帧单调，睑、眼白、虹膜分开 | S/gaze.mp4 0–80 帧，S/frames.jsonl 行 353–433 | 通过 |
| 12b | 固定视线换左右灯 | 右眼角膜亮点从外侧经正面移向内侧，未被发片遮住 | S/light/{0000,0020,0040}.png | 通过 |
| 13a | 对照原直播正侧背 | 右鬓夹、斜分、棕栗色、胸前两绺及过肩长发对应 | R/{seat,stretch-pen}.jpg 和 R/{front,left,right,back}.png，S/hair*.png | 通过 |
| 13b | 正光、侧光和原灯 | 可辨发束，有细条冷色反光，未见整块高光 | S/full+0.png，S/side-light*.png，H/{5m,2m,close}.png | 通过 |
| 13c | 低头、俯身、抬头、急停 | 头顶和发际持续覆盖，发梢滞后，所查帧未见穿眼或接缝闪烁 | S/tilt*.mp4 0–60 帧，S/brake*.mp4 3–12 帧，D/study/brake/0007–0011.png | 通过 |
| 21a | 中性直立量身高 | 含头发 1.620004 m，较原版赤脚 1.600715 m 高 19.29 mm，较穿鞋 1.615419 m 高 4.59 mm | S/frames.jsonl 行 500 bounds，R/binding.json measurements | 通过 |
| 21b | 原灯同视角保留门框 | 12 m 身量正常，5 m 见两束发、浅上衣、深短裤与左臂暗色下垂，2 m 见眼形和轮廓 | H 及 D/hall 的 12m.png、5m.png、2m.png 和 manifest.json 实距 | 通过 |
| 22a | 无提示辨认同人和两处特征 | 空白代理主动对应发色、分缝、两绺、衣裤。输入 a.jpg 与直播 seat.jpg 一致，b.mp4 与走廊 clip.mp4 一致，无声、无标题，84 帧 | /tmp/clip-d，D/observer.txt，D/hall/frames/0000–0083.png | 通过，代理辨认 |
| 22b | 判断哪只手能用 | 原答明确她本人右手可用，且说明没有实际抓握 | D/observer.txt | 通过，代理辨认 |
| 23a | 左肘正侧背与抬上臂 | 肘下留窄连接，肩袖连续，小臂仍向下，肘腕距离约 0.217272 m | S/elbow{+0,+90,+180}.png，S/elbow-raise.mp4 0–60 帧，D/sleeve/single.png | 通过 |
| 23b | 转身、急停及余摆 | 急停第 7 帧起躯干转角固定，腕 Z 从 0.0447 m 到第 12 帧 0.1073 m，回摆至第 25 帧 0.0704 m，第 40 帧 0.0780 m。未见脱节、穿腿或锁死 | A/measures.log，S/frames.jsonl 行 149–230、565–625、691–751，S/brake-side.mp4 | 通过 |
| 23c | 暂停恢复 | 第 11–21 帧腕位、摆速不变，第 22 帧恢复后与未暂停转身第 12 帧一致 | S/interrupt/0011、0021、0022.png，S/frames.jsonl 行 763–774 | 通过 |
| 23d | 瞬移与重开 | 第 33 帧横移 −3 m、第 58 帧重开，摆速归零，下一帧正常。诊断姿势无碰撞发声通道，未见延后动作，成品撞击声留 G3 | S/frames.jsonl 行 784–786、809–811，Motions/site/motions/pursuer-arm.js | 通过，限运动 |
| 24a | 亮处及走廊看面部 | 双眼窝深度不对称，左颊暗斑和凹陷集中，唇缘失色，脸形可读 | S/full-close.png，S/watch-close.png，H/{2m,close}.png | 通过 |
| 24b | 伤臂及放松右手 | 左肘轮廓中断后仍有组织连接，前臂青灰斑驳，袖外看得见关节。右手拇指松离、四指向下 | S/body{+0,-90}.png，S/watch+0.png，D/sleeve/single.png，H/2m.png | 通过 |

## 第一眼与原答

代理看 D/hall 的无字画面，第 0 帧能据发束和衣裤对应直播间女生。第 47 帧（1.57 秒，2.90 m）左臂深色窄肘更明显，第 62 帧（2.07 秒，2 m）抬眼能看清。手指下垂、双脚固定，整段靠玩家走近，静止久了像人偶。没有追扑、抓获、死亡重击，无法给出躲不开或死亡的时间码。此处只判断试装。

D/observer.txt 记录的空白代理 observer_final 原答如下。

> 走廊里像是直播间那个女生，脸已经变得惨白，眼窝发黑。我主要靠她偏分的红棕长发、垂在胸前的两绺头发、浅色宽短袖和黑短裤认出她。
>
> 看起来她自己的右手（画面左边）还能用。左臂肘部有血迹，前臂歪着垂下来。片里没见她实际抓握，单凭画面还不能确定。

## 未验与后续

本轮专项无可复现退回帧。旧版 G0-02 由基线取证包补齐持续 60 Hz 全流程，再按规程独立复验前置与后续联动。本次未签 G0，未运行 G3、G4 的真实追逃、接触音、死亡、移动端及入口替换，不以 T1 的固定站位或无声仿真视频代签。未修改仓库。
