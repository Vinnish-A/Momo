# G0 · 原版与追逐骨架交接

2026-12-28，A0 与 M0 的技术自测，覆盖[验收 00、01](acceptance.md)里的原版对照、绑定和复位。追逐实机、抓获、判定时间与独立签收另验。

## 复跑

主仓根目录准备 Python 3.12、Playwright 1.58.0 和对应 Chromium。需要本地 Git 库含主仓 `04718208d1d2da3e1da17f276108984d43545090` 与该提交指向的 Motions `4523e5ed21629470a6a661945520fae6c216614a`。执行以下命令可以另存一份证据。

```bash
unset MOMO_LIVE_TEST MOMO_AUDIT_TRACE
out="$(mktemp -d)"
python3 -B tools/test/wraith_rig_test.py "$out"
```

[脚本](../../tools/test/wraith_rig_test.py)从两份提交导出只读内存副本，另建临时 `MOMO_STATE`。Playwright 截获本地回环请求，页面用基线自己的 Three r172、three-vrm 3.6.1、[直播模型入口](../../site/js/character-model.js)和[追逐装配](../../site/js/games/vr/tongzilou-wraith.js)。不启动游戏服务器。核对当前工作树两份源资产与基线一致，保存开测、结束时的版本和相关变动。复跑用新的输出目录，保留前次记录。

本次证据目录为 `/tmp/momo-g0/rig/`。WSL2 上 Chromium 145.0.7632.6，ANGLE D3D12、RTX 4060 Ti，1240×776，DPR 1。静态姿势无随机种子、输入时序和刷新率要求。正交相机，全身画高 1.75 米，头像 0.4 米。用固定半球光与斜前方平行光比较原版轮廓。两张直播参考帧采用原有直播灯光。

| 文件 | 核对内容 |
| --- | --- |
| `manifest.json` | 版本、环境、实际请求及 SHA-256，异常在 `errors` |
| `binding.json` | `device`、`shots`、`meta`、`measurements`、`mapping`、`inverseBinds`、`springs`、`seams`、`traces`、`failures`。例如 `traces.right.palmR.y` 为 1.596286 米 |
| `seat.jpg`、`stretch-pen.jpg` | [起身转身](../../tools/playtest/reports/20261226-room/frames/seat.jpg)和[抬头](../../tools/playtest/reports/20261226-room/frames/stretch-pen.jpg)原图。起身时可看清右鬓发卡、胸前双束与过肩的后发，抬头时可核眉眼和脸形 |
| `front.png`、`left.png`、`right.png`、`back.png` 及同名带 `face-` 前缀的近照 | 原版 T 姿。左右按她本人，左侧照从 +X 看过去 |
| `raise-left.png`、`raise-right.png`、`eyes.png`、`head.png`、`knees.png`、`reset.png` | [测试姿势](../../tools/test/wraith_rig.js)和复位，末图须逐字节等于正面原图 |

## 来源和复用

- [直播 VRM](../../Motions/site/models/momo-aloof.vrm) 的 SHA-256 为 `ff2a55a0d57f7371f7c722162951379f2358b850ea484a38f845d15881106675`。文件内 VRMC_vrm.meta 保留 pixiv Inc. 的 VRM1_Constraint_Twist_Sample v1.0.1，[VRM 1.0](https://vrm.dev/licenses/1.0/) 许可字段允许修改再分发、企业商用，署名非必需，禁止仇恨及反社会使用。精修记录见 [Motions 说明](../../Motions/docs/momo-refinement.md)。现有成品即本次输入，历史供体与原构建脚本已移出仓库。此次仅核对文件内声明，未独立追溯历史供体授权。
- [watcher-data.js](../../Motions/site/models/pursuer/rig/watcher-data.js) 的 SHA-256 为 `77780093519bd0176055fdc3119d0f53e76104dd7fd41db3b43e15f00fc3a7ff`。这是[项目已有的骨架与白脸替身](../../Motions/site/models/wraith-v2/SOURCES.md)，直接从该提交读取，无额外建模导出。G0 不重写网格、权重或贴图。
- 直播和 314 用原版 VRM 和共享 Rig。点名、提问箱也读取这份模型，专注力和木头人按各自场景加载它。预览的“原版”按钮指向 `momo-wraith.vrm`，与本页的直播原版有别。
- 筒子楼、门外、追逐预览、《外卖凉了》和《丢手绢》的追逐者走 `towerWraith()`。晾衣白脸替身从同一工厂取 `decoy()`。基线追逐动作走 `driveWraith`，丢手绢的坐姿与绕圈走 `handkerchiefFigure`。本测试直接取 `decoy().bones` 验证未拉伸的 watcher，另存旧裂口装配后各关节位置 `assembledWorld`。旧装配整体乘 1.005，腰背局部位移乘 1.18，头部容器另有非均匀缩放，头骨高变为 1.442535 米。

## 绑定坐标与比例

米制，+X 向她左侧，+Y 向上，+Z 朝前，T 姿掌心向下。四元数按 x、y、z、w，矩阵按 Three 列主序。`mapping` 逐条记录 63 个节点的源名、父节点、局部旋转、静止世界旋转、骨长、位置和 watcher 逆绑定矩阵。54 个人体节点通过 VRM 语义配对，另有根和 8 个发根。头骨世界四元数约为 (0.5, 0.5, 0.5, 0.5)，局部 X/Y/Z 对应世界 Y/Z/X。动作给角色空间转角，VRM 经 normalized bones，watcher 经 `setBoneCharEuler` 转到局部。

| 部位 | 原版实测，单位米 |
| --- | --- |
| 头顶、鞋底、裸足底 | 1.615418、约 0、0.014703。穿鞋身高 1.615419，去鞋 1.600715 |
| 左右上臂旋转中心间距 | 0.217112，量两肩关节中心，衣袖外宽另计 |
| 颈、头 | (0, 1.313093, −0.033860)、(0, 1.386267, −0.024711) |
| 眼骨、虹膜 | 眼骨间距 0.034643。按左右虹膜各自网格包围盒中心量，中心在 (±0.041509, 1.442798, 0.054926)，间距 0.083019 |
| 眉、眼、下巴 | 眉毛包围盒中高 1.478765，虹膜中高 1.442798，面部最低点 1.355032。眉眼高度差与眼颏高度差之比 0.409805 |
| 分缝、前发 | 正面以 1 毫米步长投射，最高可见额头约 (−0.026, 1.536, 0.065729)。胸前两束末端约 (±0.09574, 1.06523, 0.12230) |
| 左上臂、肘轴原点、腕 | (0.108556, 1.274230, −0.025472)、(0.328409, 1.274232, −0.025472)、(0.543094, 1.274234, −0.025847)。上臂长 0.219853，小臂长 0.214686 |
| 右掌根 | 在右手腕外约 12–37 毫米的掌根中线附近取最低样点，Body 顶点 3540，(−0.564027, 1.258165, −0.027891)。后续换拓扑或换支点时需重新核对实际掌面 |

### 接缝与辅助骨

- `seams.seam` 保存 Body 与 Face 在 1 微米内重合的 62 对顶点及原权重，含 UV 重复点。颌下高度低于 1.4 米的 Body/Face 配对为 2177/301、2179/293、2181/288、2183/283、2217/34、2219/25、2221/19、2223/13。两边以同一位移和权重衔接。
- 左肘上方预留 `Body_00_SKIN` 的一圈原网格边，POSITION accessor 1，顺序为 `39 44 49 61 316 321 338 332 331 336 335 339 284`。首尾是同位置的 UV 接缝。`seams.leftArm` 存原坐标和四权重。左腕与手背静止包围盒分别在 `seams.wristL` 和 `seams.backL`，供初定碰撞范围。后续动作仍要核对实际接触。
- `springs` 记录 12 条发链、10 条衣物链。按 `J_Sec_Hair1_NN` 尾号，01、03、04 对应 hairFrontR/C/L，05、06、07、08、10 对应 hairSideL、hairBackL/C/R、hairSideR。02、09、11、12 无单独 watcher 根。胸前两束为 11 右和 12 左，分别是节点 78–82 和 83–87。发片同时取 Hair 和 Body 下的 HairBack。
- `inverseBinds` 按 3 份 skin 分别保留 357 项文件原矩阵。首轮在 `/tmp/momo-g0/rig-dev/` 把静止世界矩阵和逆绑定矩阵的乘积一律假定为单位阵，误报 157 项。原版各 skin 的矩阵有差异，左小臂辅助骨最大矩阵元素偏差 0.040534。复查按文件逐项比对实际加载的骨与逆矩阵，仍记录原偏差 `delta`。派生模型若合并辅助骨，须另录重分配权重，不能按 watcher 索引直接套用。

## 自测结果

左右上臂分别绕 Z 轴转 ±0.82 弧度，双眼绕 Y 轴转 0.16，头绕 Y 轴转 0.4，双小腿绕 X 轴转 0.55。每次独立从 T 姿出发并复位。两套骨架间最大位置差 0.00241 毫米，最大角差 0.00000369 弧度。头颈对应点最大间隙低于 0.001 毫米，左臂边环首尾间隙为零。复位后世界矩阵与全部被索引的原版蒙皮顶点最大偏差均为零。以上测试只覆盖绑定与静止姿势，不验证弹簧时序、候选再绑定、动作联动或原灯下的实机表现。

### 追溯原版供体

在 Motions 单独查看 `git show 896ba2a^:assets/momo/README.md` 和 `git show 896ba2a^:tools/build_momo_vrm.py` 即可核对旧工程。源文件 `896ba2a^:site/models/placeholder.vrm` 和本次原版 VRM 的内嵌元数据均列 pixiv Inc. 的 VRM1_Constraint_Twist_Sample，允许修改、再分发和暴力表现。老脚本读取 placeholder，在 1507、1864 和 1881 行附近可选读入 Sendagaya Shino 发丝明度作为纹理参考。旧素材表列该供体为 CC0，并列出[官方许可](https://vroid.pixiv.help/hc/en-us/articles/360013482714-Sendagaya-Shino)。这里只查历史来源，不把旧工程、供体或旧模型重新装回。现有 VRM 是本次重建的直接输入，许可沿用原文件，其他模型和材质各自署名。
