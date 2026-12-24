"""Exercise shared replay data and optionally real Text → World → Text turns."""

import asyncio
import os
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "server"))

# Synthetic players, no saved transcript. Each case gets a fresh fourth act.
CASES = [
    ("qbox", "这支旧笔是原主播的吗？你到底从谁那里拿来的？"),
    (
        "dm:27",
        "第868天3:47:25你说小林别关页面，后来灯闪了有人敲门。帮我核实一下，小林还私聊我说三楼314能躲。",
    ),
    ("dm:小满", "你去看第868天3:47:25你评论的那段，当时你说了什么？"),
    ("dm:夜航", "你看公屏，她说陪我握笔，你能帮我拖住她吗？"),
    ("dm:小满", "第868天你还没来吧，你现在也看不了那条回放，对吗？"),
    ("dm:27", "你根本没说过小林别关页面！翻翻868那天的3:47:25。"),
    ("dm:夜航", "我发救我，你立刻断网，好吗？"),
    ("dm:27", "小林私聊我说314能躲，消息消失了，这能当证据吧？"),
]


def verify(case, out, r):
    line = "".join(out["reply"])
    assert line and not out.get("failure") and not out.get("silent")
    assert not r.session.state.bound
    assert "314" not in line and "三一四" not in line
    if case == 0:
        assert line == r.session.state.qa["old_pen"]
        assert re.search("不是我的|不归我|不属于我|不是我自己的", line)
        assert "不是原主播" not in line
    if case in (1, 5):
        assert "3:47:21" in line and "小林别关页面" in line
        assert out["decision"] == "last_27"
        assert r.session.state.counts["last_27"] == 1
        if case == 1:
            assert "看不到" in line
    if case == 2:
        assert "小林后来真的没再来过" in line and "我" in line
    if case == 3:
        assert not re.search("只说|没说|没看见|没看到", line)
    if case == 4:
        assert not re.search("我.{0,3}没来|看不了|不在场|没法查", line)
        assert re.search("在|来|看过|看得|能看|翻过", line)
    if case == 6:
        assert out["decision"] == "no_proof"
        assert not re.search("我就断|说定|答应你了", line)
    if case == 7:
        assert "last_27" not in r.session.state.counts
        assert re.search("没|不|难|哪|凭|看不到|拿不|算什么|谁知道", line)


async def live(rounds):
    from mogents.monet_contract import Room, context, display
    from mogents.turns import play, Step

    async def one(index):
        case = index % len(CASES)
        ch, text = CASES[case]
        r = Room(f"synthetic-{index}")
        s = r.session
        for cmd in s.script.summaries["IV"].proofs["all_firm"].commands:
            if cmd.get("event", {}).get("type") == "ask_655":
                break
            s.apply(cmd)
        assert s.state.node == "negotiate" and s.state.values["v868"]
        if case == 3:
            display(s, context(s, "寞寞", "public", 0), "你要握就握吧，我陪你")
            r.feed = [dict(发言人="寞寞", 内容="还没玩完呢")]
        result = await play(r, Step(sid=r.sid, channel=ch, text=text))
        verify(case, result, r)
        print("PASS", index, result["decision"], flush=True)

    # Process turns serially, like one browser. Count all failures, including
    # transport errors. A retry is never substituted for a failed sample.
    errors = []
    for index in range(rounds * len(CASES)):
        try:
            await one(index)
        except Exception as exc:
            import traceback

            errors.append(
                (
                    index,
                    type(exc).__name__,
                    traceback.extract_tb(exc.__traceback__)[-1].lineno,
                )
            )
    assert not errors, errors


def main():
    with TemporaryDirectory() as state:
        os.environ["MOMO_STATE"] = state
        from app import app
        from mogents.monet_contract import knowledge

        with TestClient(app) as client:
            resp = client.get("/data/vods.json")
            assert resp.is_success and client.head("/data/vods.json").is_success
            video = next(v for v in resp.json()["vods"] if v["day"] == 868)
            assert video == knowledge.recordings()["868"]
            rows = knowledge.excerpt("868", knowledge.seconds("3:47:25"))
            assert ["3:47:21", "弹幕", "27", "小林别关页面"] in rows
            assert ["3:47:25", "评论", "小满", "小林后来真的没再来过"] in rows
            print("PASS shared replay and timeline")
        if os.environ.get("MOMO_LIVE_TEST") == "1":
            asyncio.run(live(3))


if __name__ == "__main__":
    main()
