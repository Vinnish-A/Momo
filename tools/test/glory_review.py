"""Produce a local contact sheet from Glory's synthetic browser captures."""

from pathlib import Path
import argparse
import html
import shutil


def review(target, games, people, rooms, hall):
    target.mkdir(parents=True, exist_ok=True)
    groups = [
        ("开场与五路输入", games, [("backend", "掉笔后的新人视角")]),
        (
            "常驻与持笔者",
            people,
            [
                ("face", "四人脸型、头发和眼镜，原始参考照片不入图册"),
                ("three-quarter", "斜侧面"),
                ("profile", "侧面"),
                ("seat", "坐姿"),
                ("offer", "新人递笔"),
                ("run", "新人持笔奔跑"),
            ],
        ),
        (
            "各自的住处",
            rooms,
            [
                (a + "-" + v, n + " · " + label)
                for a, n in [
                    ("cheese", "芝士焗饭"),
                    ("27", "27"),
                    ("xiaoman", "小满"),
                    ("night", "夜航"),
                ]
                for v, label in [("room", "室内"), ("desk", "桌前")]
            ],
        ),
        (
            "追索和重连",
            games,
            [
                ("kicked", "新人的门始终关着"),
                ("home-door", "芝士开门后"),
                ("home-seat", "捆住之后的芝士"),
                ("27-seat", "27"),
                ("xiaoman-seat", "小满"),
                ("night-seat", "夜航"),
            ],
        ),
        (
            "楼里的路",
            hall,
            [
                ("hall-east", "东廊"),
                ("hall-west", "西廊"),
                ("hall-boxes", "信报箱"),
                ("hall-mail", "打开信报箱"),
                ("hall-keypad", "门禁键盘"),
                ("hall-safety", "314"),
                ("hall-stairs", "楼梯"),
                ("hall-night", "熄灯"),
                ("hall-wash", "双门水房"),
                ("hall-cross", "水槽前的横道"),
                ("hall-exit", "回到走廊"),
            ],
        ),
        (
            "归属",
            games,
            [
                ("meeting-near", "说服后主动交笔"),
                ("hunt", "走廊追逐"),
                ("wash-passage", "绕进水房"),
                ("wash-near", "从另一扇门截住持笔人"),
                ("full-offer", "从 G0 连续试玩，持笔人主动伸手"),
                ("full-ending", "完整试玩记录生成的星环"),
            ],
        ),
        (
            "触屏",
            games,
            [
                ("mobile", "网络恢复后的灰字"),
                ("mobile-meeting", "走廊接笔"),
                ("mobile-night", "夜航门前"),
                ("mobile-night-seat", "夜航被带回座位"),
            ],
        ),
    ]
    cards = []
    for i, (heading, folder, frames) in enumerate(groups):
        cards.append(f"<h2>{i + 1:02}　{heading}</h2><div>")
        for stem, caption in frames:
            name = str(i) + "-" + stem + ".png"
            shutil.copyfile(folder / (stem + ".png"), target / name)
            label = html.escape(caption)
            cards.append(
                f'<figure><a href="{name}"><img alt="{label}" src="{name}" loading="lazy"></a><figcaption>{label}</figcaption></figure>'
            )
        cards.append("</div>")
    (target / "index.html").write_text(
        """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Ω 演出验收</title>
<style>body{max-width:1320px;margin:auto;padding:4vw;background:#0c1012;color:#e3e6d9;font:15px/1.65 system-ui}
h1{font:36px serif}h2{font:20px serif;border-top:1px solid #46524f;padding-top:20px;margin-top:46px}
div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));gap:24px}
figure{margin:0}img{width:100%;max-height:80vh;object-fit:contain;display:block}figcaption,p{margin:10px 0;color:#a4bab6}</style>
<h1>Ω　光荣的进化</h1><p>2026 年 12 月 26 日　·　合成存档与实机预览，点图查看原尺寸。分场截图不代表一次连续通关。</p>
"""
        + "".join(cards),
        encoding="utf8",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("target", "games", "people", "rooms", "hall"):
        parser.add_argument(arg, type=Path)
    review(**vars(parser.parse_args()))
