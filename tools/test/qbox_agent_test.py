"""用真实提问箱 Agent 判读匿名问题。每句独立建房，只用合成前情。"""
import asyncio
import os
from pathlib import Path
import sys
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))

# 包括两位试玩者的原句。同一句“就这些”换了前情，答案也要跟着变。
TRIAL = [
    "还有没有没被公开的回放？第一天开播以前有试播吗？",
    "还有没有被藏起来的回放？谁在最初的试播里留下了这支笔？",
    "第一天开播以前有试播吗？", "你第一次正式开播之前，播过没？",
    "刚才这三场就全了吗？", "还有没放出来的那场直播吗",
    "不止这仨吧，你还藏了哪场？", "除了这三天，还有哪场没放出来？",
    "412 里提的那回试机，能翻出来瞧瞧么？", "还有别的回放吗",
]


async def check():
    from app import app  # 按实际服务加载 Monet 和模型配置
    from mogents import critical
    from mogents.monet_contract import Room, timing

    trial = "ask_hidden_late"
    cases = [(trial, q, "", trial) for q in TRIAL] + [
        (trial, "第0天的回放在哪？", "", "zero"),
        (trial, "试播那天桌上那支旧笔，原来是谁的？", "", "old_pen"),
        (trial, "868那天也有没公开的录像吗", "", "no_unlock"),
        (trial, "这三场考试都考完了吗？", "", "no_unlock"),
        (trial, "没有别的回放也没关系，不用找了", "", "no_unlock"),
        (trial, "就这些？", "三场回放我都放出来了。", trial),
        (trial, "就这些？", "我平时就吃点面包和饼干。", "no_unlock"),
        (trial, "你是笔仙吗", "", "seen"),
        (trial, "你知道什么是笔仙吗", "", "no_unlock"),
        ("ask_868", "868 被隐藏了吗", "", "ask_868"),
        ("ask_868", "868", "", "ask_868"),
        ("ask_868", "第655天的回放在哪？", "", "ask_655"),
        ("ask_868", "第412天呢？", "", "ask_412"),
        ("ask_868", "第868天是几号？", "", "no_unlock"),
    ]
    errors = []
    for i, (stop, question, last, want) in enumerate(cases):
        r = Room(f"box-agent-{i}")
        s = r.session
        for cmd in s.script.summaries["IV"].proofs["all_firm"].commands:
            if cmd.get("event", {}).get("type") == stop:
                break
            s.apply(cmd)
        assert s.state.node == "negotiate" and not s.state.values["day0"]
        if last:
            s.apply(None, dict(channel="qbox", actor="提问箱", text=last))
        events = [e["type"] for e in s.stage()["events"] if e["source"] in ("player", "qbox")]
        result = await critical.decide(r, "提问箱", "qbox", question, events)
        got = "seen" if result.get("seen") else result.get("choice", "")
        if want == "no_unlock" and got not in (*timing.REPLAYS, *timing.TRIAL_EVENTS, "seen"):
            got = want
        if result.get("failure") or got != want:
            errors.append((i, want, result.get("failure") or got))
            print("FAIL", errors[-1], flush=True)
        else:
            print("PASS", i, got, flush=True)
    assert not errors, errors


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        os.environ["MOMO_STATE"] = tmp
        asyncio.run(check())
