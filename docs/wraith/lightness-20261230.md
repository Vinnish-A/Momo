# 追逐版寞寞的跳步和伸手 · 2026 年 12 月 30 日

## 五楼守位与 1.80 米身量

[五楼守位实机录像](https://momo.3q.hair/preview/wraith/guard-offer.mp4)用桌面浏览器从设定站位按 60 Hz 输入重放。沿用已定稿的双肘高度、右手弧线、偏头和踮脚。守位时，赶到灯下先把脚收稳，0.35 秒后开始背手踮脚。到位至少 1.55 秒、玩家连续看她一秒、还剩足够时间时，右掌才捧到下巴前。她最多等五秒，靠近就能打断。守假门和真门动作相同。躲在墙后或外廊截路时，她先保持静立，不会在探头前踮脚露出身体。

起跳前把承重脚的位置换算成楼道里的米数，换脚仍按实际位移。20、60 Hz 的轻跳两拍连同前后快步各落脚八次，支撑段最大漂移分别为 5.99、4.76 毫米。手肘前伸和跑动时的摆臂幅度按身高比例对照，脚底与门框接触仍按实长核对。下文的动作演示和关节实测保留制作时的身量。

## 灯下伸手要笔

[13 秒双机位原速片](https://momo.3q.hair/preview/wraith/cupped.mp4)沿用原追逐模型。开头看[右掌与左大臂一起前送](https://momo.3q.hair/preview/wraith/?clip=offer)，第 4 秒看[普通快步](https://momo.3q.hair/preview/wraith/?clip=glide)，第 6.6 秒看[退开时轻跳跟上](https://momo.3q.hair/preview/wraith/?clip=skip)，最后看[保留的背手踮脚](https://momo.3q.hair/preview/wraith/?clip=heel)。

[5.5 米原灯实录](https://momo.3q.hair/preview/wraith/offer-hall.mp4)里，她照旧想用两手接笔。左大臂从身侧向前抬，送到两肘接近齐平，等笔时回落约 1.6 厘米。左小臂和手一直垂着。右掌沿直播间接笔时的弧线捧到下巴前，脚跟轻抬，偏头看人。她没有先试抬左手，也没有低头看伤臂。背手踮脚保持原样。

[左肘三版对照](https://momo.3q.hair/preview/wraith/offer-elbow.mp4)前四秒正面，后四秒斜侧面。左边是抬升 4.7 厘米的低版（Motions `344f8aa`），中间是当前的 9.9 厘米，右边是抬升 15.4 厘米的高版（`e8f6f4d`）。当前左肘前送 25.0 厘米。60 Hz 下 240 帧左腕始终低于左肘至少 20 厘米，右腕、头和双踝轨迹不变。证据在本机 `tools/playtest/runs/20261230-mid-elbow/`。

普通直道上，玩家站定时她一直快走到加速。只有面对她连续后退超过 34 厘米，且她还在直道快走的前 1.72 秒、距离在 4.8 到 8.6 米之间，才会挑起脚跟跳着跟两拍。一次追赶只做一次，不改变追赶速度。20 和 60 Hz 下整段都有 8 次落脚，含前后快步。原地站定、后退和中途转进水房分别测试。

更新的追逐中，暗处短冲实际位移比快走大，旧步频会拉低髋部，急停时两脚悬空。现在按实际多走的距离换脚。17 米远起扑倒撑地，玩家转入水房打断时，手掌一松开，较低的脚先接重。20、60 Hz 四条输入的半秒收步段，至少一只脚距地不超过 16 毫米。开发证据在本机 `tools/playtest/runs/20261230-cupped/`。

## 前版记录 · 已替换

[22 秒同机位对照](https://momo.3q.hair/preview/wraith/lightness.mp4)左边是 Motions `1ebd8ba`，右边是新编舞。沿用 `8a0281b` 的身体、发量、伤侧和屈肘跑姿。[参考动作与取样方法](../../Motions/site/models/pursuer/SOURCES.md#2026-12-30--跳步背手与伸手要笔)记在子仓里。对照视频是本机从动作预览逐帧导出的无声片，30 帧每秒，和其他试装录像一样留在预览目录，不提交成片。

| 视频时间 | 单独看 | 看哪里 |
| --- | --- | --- |
| 0–5.6 秒 | [轻跳换步](https://momo.3q.hair/preview/wraith/?clip=skip) | 同脚连落两次才换脚。提膝时另一侧手肘跟上，受伤的小臂只随上臂晃动。 |
| 5.6–9.6 秒 | [背手踮脚](https://momo.3q.hair/preview/wraith/?clip=heel) | 她先抬眼，右手绕到身后，左脚提跟，偏头等人。普通静立满一秒可以进入。 |
| 9.6–13.6 秒 | [伸手要笔](https://momo.3q.hair/preview/wraith/?clip=offer) | 想托腮时仍看着笔。右腕先提到胸前，翻掌递出，轻勾手指又松开。 |
| 13.6–17.6 秒 | [缓步搜寻](https://momo.3q.hair/preview/wraith/?clip=drag) | 腰背立直，视线略抬，右手从衣摆旁摆过。 |
| 17.6 秒起 | [追身](https://momo.3q.hair/preview/wraith/?clip=chase)与[扑抓](https://momo.3q.hair/preview/wraith/?clip=lunge) | 直道快走借前脚起跳，接回快走和小跑。近处先屈肘再往持笔侧扣。 |

## 专项复测

为避免和五楼追逐设定的并行修改混在一起，验收用主仓 `49d7723` 导出的静态副本，逐轮替入本次改动，终版动作子仓为 `5df435c`。独立记录留在本机 `/tmp/skip-independent-rc1` 至 `/tmp/skip-independent-rc4`，开发取样在 `/tmp/skip-study`。测试用回环地址与临时状态。

- 第一版在水房急停时有一只脚停在空中，再起步时已落稳的脚又响了一次。第三版仍有失衡起身时后脚擦地横移的问题。最终版让低脚先落稳，收脚时再提跟迈步，跨动作保留实际接触记录。
- 在主仓用 `python3 -B tools/test/wraith_skip_test.py` 检查 20、60 Hz。单独跳步两档各 23 次落脚，支撑段足底最大漂移分别为 6.61、4.19 毫米。原地扑抓时左脚前跨、收回各报一次接触。用 `python3 -B tools/test/wraith_weight_test.py` 检查腕先抬、肘留弯、左脚提跟及伤臂垂落。
- 用 `python3 -B tools/test/wraith_interruption_test.py /tmp/momo-hop-interrupt` 复测水房，输出目录须未使用。种子 77，17 米等 178、183 步及 20 Hz 的 60、61 步，另测 13 米等 37、41 步及 20 Hz 的 11、12 步。用 `python3 -B tools/test/tower_walk_test.py` 检查速度、过门、直道加速、掌根接地和近扑。预览切换与横竖屏用 `python3 -B tools/test/wraith_viewer_test.py`。
- 原灯下，远处的跳步会落在灯与灯之间，有时只能看清轮廓。没有为展示动作修改灯光、照明规则、追逐速度和判死距离。动作专项不代替全关验收或真人试玩。
