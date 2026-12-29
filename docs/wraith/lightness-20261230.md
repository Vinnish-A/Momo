# 追逐版寞寞的跳步和伸手 · 2026 年 12 月 30 日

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
