"""Exercise both nickname entry points, including board-only submissions."""

import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import Mock

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "server"))


def main():
    with TemporaryDirectory(prefix="momo-board-") as tmp:
        os.environ["MOMO_STATE"] = tmp
        import app
        import board
        from mogents import stage_routes
        from mogents import dialogue, nickname
        from mogents.monet_contract import rooms
        from mogents.llm_client import CallMetrics

        def classify(schema, **kwargs):
            reject = "晴天拿铁" in kwargs["user_prompt"]
            return schema(
                verdict="reject" if reject else "ok",
                category="joke" if reject else "ok",
                confidence=0.92,
                reading="",
                reason="fixture",
            ), CallMetrics(latency_ms=1)

        model = Mock()
        model.chat_structured.side_effect = classify
        dialogue.client = lambda: model
        nickname.LiveMemeSuggestProbe.should_probe = lambda *a, **kw: False
        with TestClient(app.app) as client:
            data = client.get("/data/profanity.json")
            assert data.status_code == 200
            assert (
                data.content
                == (ROOT / "Mogents/mogents/data/profanity.json").read_bytes()
            )
            assert not (ROOT / "site/data/profanity.json").exists()
            pid = "nickname-review-01"

            def report(name, pen_named=False):
                res = client.post(
                    "/api/board/progress", json={"name": name, "pid": pid, "ev": "name", "pen_named": pen_named}
                )
                assert res.json()["ok"], res.text
                return board.P[pid]["n"]

            assert report("晴天拿铁") == ""
            assert model.chat_structured.call_count == 1
            assert len(rooms) == 0
            for name, allowed in [
                ("晴天拿铁", False),
                ("半杯热牛奶", True),
                ("寞寞", False),
            ]:
                verdict = client.post(
                    "/api/name", json={"sid": "test-name", "name": name}
                ).json()
                assert verdict["accepted"] is allowed, verdict
                calls = model.chat_structured.call_count
                assert report(name) == (name if allowed else "")
                assert model.chat_structured.call_count == calls
            assert model.chat_structured.call_count == 3
            assert report("小雨伞", True) == "小雨伞"
            assert model.chat_structured.call_count == 3
            assert report(" 小雨伞", True) == "小雨伞"
            assert report("小雨伞呀", True) == "小雨伞呀"
            assert report("橙子皮") == "橙子皮"
            assert model.chat_structured.call_count == 6
        print(
            "PASS nickname form, board-only review, cache reuse and shared browser vocabulary"
        )


if __name__ == "__main__":
    main()
