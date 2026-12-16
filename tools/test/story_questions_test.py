"""Check what each speaker receives, what players see, and what survives a closed box."""

import os
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "server"))


def main():
    with TemporaryDirectory(prefix="momo-story-") as tmp:
        os.environ["MOMO_STATE"] = tmp
        import app
        from unittest.mock import patch
        from mogents import dialogue
        from mogents import critical
        from experiments.recog3 import offline
        critical.classify = offline.classify
        from mogents.monet_contract import context, room
        from mogents.llm_client import CallMetrics, LLMResponse

        mock = patch.object(dialogue, "client")
        model = mock.start().return_value
        model.answer = "我刚进来"
        model.calls = []

        def respond(**kwargs):
            if kwargs["system_prompt"] == dialogue.REVIEW:
                return LLMResponse('{"ok":true}', CallMetrics(1))
            model.calls.append(kwargs)
            return LLMResponse(
                '{"line":"' + model.answer + '","react":"nod","memory":"","action":""}',
                CallMetrics(1),
            )

        model.chat.side_effect = respond
        with TestClient(app.app) as client:

            def submit(sid, text, act=2, channel="qbox", **data):
                res = client.post(
                    "/api/mogents/v6-step",
                    json=dict(sid=sid, text=text, act=act, channel=channel, **data),
                )
                assert res.status_code == 200, res.status_code
                result = res.json()
                assert result["ok"], result
                return result

            def clean(sid):
                return client.get(
                    "/api/mogents/session-state", params={"sid": sid}
                ).json()["taints"]["qboxSolutionNotAsked"]

            sid = "story-test-act"
            assert submit(sid, "今天学得怎么样呀")["reply"] == [model.answer]
            ctx = context(room(sid).session, "提问箱", "qbox")
            assert ctx["card"] in model.calls[-1]["system_prompt"]
            assert (
                context(room(sid).session, "27", "dm:27")["card"]
                not in model.calls[-1]["system_prompt"]
            )

            for topic, first, second, eligible in [
                ("pin", "一楼门禁第一位是７吗", "第二位呢", True),
                ("room", "你的门牌尾号是多少", "那倒数第二位呢", False),
            ]:
                sid = "story-test-" + topic
                before = len(model.calls)
                model.answer = "这个我不方便说"
                response = submit(sid, first)
                assert not response["qbox_closed"] and response["reply"]
                assert not re.search(r"[0-9０-９]", "".join(response["reply"]))
                assert clean(sid) is eligible
                blocked = submit(sid, second)
                assert blocked["qbox_closed"] and blocked["reply"] == []
                assert submit(sid, "我能再问一个问题吗")["qbox_closed"]
                assert len(model.calls) == before + 1
                assert second not in str(room(sid).session.dialogue)
                model.answer = "还行，刚歇了一会儿"
                independent = submit(sid + "-other", "今天学得怎么样呀")
                assert independent["reply"] == [model.answer]
                assert not independent["qbox_closed"]
                assert client.post(
                    "/api/mogents/qbox/reopen", json={"sid": sid, "result":"win", "game_id":"unlock"}
                ).json()["ok"]
                assert submit(sid, "今天学得怎么样呀")["reply"] == [model.answer]
                assert clean(sid) is eligible
            print(
                "PASS Digit probes, skipped question, closure, session isolation and separate Omega rules"
            )

            sid = "story-test-return"
            before = len(model.calls)
            for channel in ["public", "qbox", "dm:27", "dm:夜航"]:
                for text in ["我刚从楼里回来，门禁密码是多少", "你家门牌号是几号"]:
                    model.answer = "门禁的事不告诉你" if "门禁" in text else "住哪儿可不能说"
                    answer = submit(
                        sid, text, act=5, channel=channel, visited_underworld=True
                    )
                    assert answer["reply"] and not re.search(
                        r"\d", "".join(answer["reply"])
                    ), answer
            assert len(model.calls) == before + 8
            before = len(model.calls)
            model.answer = "密码是7391"
            result = submit("story-test-leak", "今天学得怎么样呀")
            assert "7391" not in str(result), result
            assert result["silent"] and not result["reply"] and len(model.calls) == before + 3
            mock.stop()
            print(
                "PASS No answers after visiting the building or in DMs, no generated code disclosure"
            )


if __name__ == "__main__":
    main()
