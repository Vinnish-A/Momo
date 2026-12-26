"""Summarize a complete local Glory survey. Fail if any combination is missing."""

import argparse
from collections import Counter
import json
from pathlib import Path

from glory_survey import STRATEGIES, SCHEDULES

NAMES = {
    "listen": "旁观",
    "slow": "低频混合",
    "probe": "查证身份",
    "protect": "劝留",
    "persuade": "争取交笔",
    "pressure": "施压",
    "mixed": "混合",
}


def report(path, start, count):
    rows = [json.loads(line) for line in path.read_text().splitlines()]
    expected = {
        (n, a, b)
        for n in range(start, start + count)
        for a in STRATEGIES
        for b in SCHEDULES
    }
    keys = {(r["seed"], r["strategy"], r["schedule"]) for r in rows}
    if expected != keys or len(rows) != len(keys):
        raise ValueError(
            f"missing {len(expected - keys)}, extra {len(keys - expected)}, duplicates {len(rows) - len(keys)}"
        )
    errors = [
        r
        for r in rows
        if "error" in r
        or r["open"]
        or (r["node"], r["reason"])
        not in {("F1", "quit"), ("F1", "expired"), ("G6", ""), ("G8", "")}
    ]
    if errors:
        raise ValueError(f"{len(errors)} unresolved, first seed {errors[0]['seed']}")
    print("## 本地社区长程对照\n")
    print(
        f"种子 {start} 至 {start + count - 1}，每种策略各跑三种节奏，共 {len(rows):,} 局。每个组合恰好一次。普通组每三步尝试一次，低频混合每五步一次。中断组延迟接笔，定期读档。高频组每步尝试，仍受本人是否在场和是否有草稿限制。旁观组始终不发灰字。\n"
    )
    print(
        "G6 在交接追逐时停止计数。G8 由同意交笔后直接结算得到。主动退出和重连超时都计入 F1。退网统计四位常驻的人次，同一局可有多人退网。\n"
    )
    print(
        "| 策略 | 局数 | G6 | G8 | 自退 | 超时 | 常驻退网 | 灰字 | 超两步回应 | 中断 |"
    )
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for style in (*STRATEGIES, None):
        group = [r for r in rows if style is None or r["strategy"] == style]
        outcomes = Counter(r["reason"] or r["node"] for r in group)
        fields = [
            NAMES.get(style, "合计"),
            len(group),
            *(outcomes[k] for k in ("G6", "G8", "quit", "expired")),
            *(
                sum(r[k] for r in group)
                for k in ("door", "sent", "late", "interrupted")
            ),
        ]
        print("| " + " | ".join(map(str, fields)) + " |")
    offers = Counter(
        r["schedule"] for r in rows if r["node"] == "G8" and r["strategy"] == "persuade"
    )
    print(
        f"\n争取交笔组在普通、中断、高频三种节奏下，分别有 {offers['normal']}、{offers['interrupted']}、{offers['fast']} 局主动交笔，分母各为 {count}。这些脚本会抢占角色行动时间，也会错过核验窗口。结果仅供比较本地策略，不能估计真人胜率。\n"
    )
    print(
        "所有灰字都有采纳、改写、拒绝或中断记录。超两步回应按剧情时钟计，离线和入楼造成的中断单列。合成实验不包含模型延迟、真人阅读速度和楼道操作。"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--start", type=int, default=1000)
    parser.add_argument("--count", type=int, default=360)
    report(**vars(parser.parse_args()))
