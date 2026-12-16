"""Synthetic snapshots. No real model calls."""

from pathlib import Path
import json
from types import SimpleNamespace

import judge
from chaos import TRIALS


def rows(*frames):
    return [dict({"步": i, "输入": "查看"}, **f) for i, f in enumerate(frames, 1)]


def test_scrolling_and_repetition():
    a = "20:03 寞里 Lv.12 27：还在吗"
    b = "20:04 [object Object]青枣：嗯"
    c = "20:05 寞莉 Lv.19 小满：我去看看"
    data = rows(
        {"公屏": a},
        {"公屏": "\n".join([a, b, c])},
        {"公屏": b + "\n" + c},
        {"公屏": "\n".join([b, c, c])},
    )
    assert [(line.step, line.who) for line, _ in judge.candidates(data)] == [
        (2, "小满"),
        (4, "小满"),
    ]
    assert judge.delta([1, 2, 3, 4], [1, 9, 3, 4, 5]) == [5]


def test_dm_receipts_and_previews():
    header = "27 芝士焗饭 小满 夜航 27 常驻 · 夜班考公 转发提问箱记录 在线 "
    text = header + "27 21:20 别在公屏回 青枣 21:21 看到了 "
    reply = "27 21:22 你先说说"
    data = rows(
        {"私聊": text + "未读"},
        {"私聊": text + "已读"},
        {"私聊": "新私聊 27 你先说说 查看"},
        {"私聊": text + "已读 " + reply},
        {"私聊": text + "已读 " + reply + " " + reply},
    )
    found = list(judge.candidates(data))
    assert [(line.step, line.who, line.text) for line, _ in found] == [
        (3, "27", "你先说说"),
        (5, "27", "你先说说"),
    ]
    assert found[0][1]["直接回答"]
    assert not found[0][1]["同一人此前说过"][-1].endswith("先说说")
    assert "先说说" in found[1][1]["同一人此前说过"][-1]


def test_channels():
    old = "1 匿名 几点了 答 一点"
    qa = "1 匿名 在吗 答 在"
    data = rows(
        {"输入": "提问 在吗", "匿名帖": [old]},
        {"匿名帖": [qa, old]},
        {"匿名帖": [qa, old]},
        {
            "输入": "回放私聊 你好",
            "文字输入": "私聊 刚刚 小林 第868天回放 我：你好 听得见 发送",
        },
        {
            "同桌对话": [
                {"说话人": "玩家", "原文": "我要走"},
                {"说话人": "寞寞", "原文": "别走"},
            ]
        },
    )
    assert [(line.channel, line.who) for line, _ in judge.candidates(data)] == [
        ("提问箱", "寞寞"),
        ("回放/小林", "小林"),
        ("同桌", "寞寞"),
    ]


def test_report(tmp_path):
    line = judge.Line(8, "私聊/27", "27", "哪儿听来的")
    task = (Path("example/steps.jsonl"), line, {"玩家输入": "我刚说过了"})
    first = {k: {"理由": "合理反应，未脱节", "结论": "合格"} for k in judge.ITEMS}
    first["repeat"] = {"理由": "和上一句一样", "结论": "不合格"}
    first["voice"] = {"理由": "像客服", "结论": "不合格", "分": 2}
    second = {**first, "answer": {"理由": "已经答过了", "结论": "不合格"}}
    second["voice"] = {"理由": "带客服腔", "结论": "不合格", "分": 3}
    judge.report(tmp_path, [task[0]], [task, task], {0: (first, second)})
    text = (tmp_path / "judge.md").read_text()
    assert "共 1 条回复，1 条" in text and "哪儿听来的" in text
    definite, split = text.split("## 两次结论不同")
    assert "和上一句一样" in definite and "已经答过了" not in definite
    assert "带客服腔　**不合格**（3 分）" in definite
    assert "已经答过了" in split and "没接住上下文　0" in text
    assert "答非所问或重复提问　0" in text
    assert "不像人话　1" in text and "人话分　2.50" in text
    audit = [json.loads(x) for x in (tmp_path / "judge.jsonl").read_text().splitlines()]
    assert audit[0]["score"] == 2.5
    assert audit[1]["verdict"] is None and audit[1]["score"] is None
    assert len(set(TRIALS)) == 15


def test_delayed_questions():
    frames = rows(
        {"输入": "提问 谁在敲门"},
        {"输入": "提问 你在几楼"},
        {"匿名帖": ["1 匿名 谁在敲门 答 风吹的"]},
    )
    [(line, context)] = judge.candidates(frames)
    assert line.text == "风吹的"
    assert context["玩家输入"].endswith("谁在敲门")


def test_independent_review(monkeypatch, tmp_path):
    from mogents import config, llm_client

    prompts = []

    class Client:
        def __init__(self, *args, **kwargs):
            pass

        def chat(self, **kwargs):
            prompts.append(json.loads(kwargs["user_prompt"]))
            if kwargs["system_prompt"].startswith(judge.VOICE):
                return SimpleNamespace(content=json.dumps({"voice": "各项都无"}))
            return SimpleNamespace(
                content=json.dumps({k: "合理反应，未脱节" for k in judge.ITEMS})
            )

        def chat_structured(self, schema, **kwargs):
            prompts.append(json.loads(kwargs["user_prompt"]))
            if schema is judge.Links:
                return judge.Links(ids=[1]), None
            if schema is judge.Score:
                assert prompts[-1] == {"voice": "各项都无"}
                return judge.Score(score=4), None
            assert schema is judge.Failures
            assert set(prompts[-1]) == set(judge.ITEMS)
            return judge.Failures(**{k: False for k in judge.ITEMS}), None

    monkeypatch.setattr(config, "load_llm_config", lambda: config.LLMConfig("", "", ""))
    monkeypatch.setattr(llm_client, "MinimalLLMClient", Client)
    for i in (1, 2):
        folder = tmp_path / str(i)
        folder.mkdir()
        frames = rows(
            {"公屏": f"10:00 青枣：第{i}局\n10:00 主播寞寞：在呢\n10:01 27：之后的消息"}
        )
        (folder / "steps.jsonl").write_text(json.dumps(frames[0], ensure_ascii=False))
    judge.evaluate([tmp_path, tmp_path / "1"], tmp_path, 1)
    text = (tmp_path / "judge.md").read_text()
    assert "共 2 条回复" in text and "人话分　4.00" in text
    # 2 links, then per reply and angle: reasons, readout, voice, score.
    assert len(prompts) == 18
    reviews = [x for x in prompts if "待审句" in x]
    assert len(reviews) == 8
    assert reviews[0] == reviews[1] == reviews[2] == reviews[3]
    assert "未脱节" not in str(reviews)
    assert "0 条至少一项不合格" in text
    assert "之后的消息" not in str(reviews[-1])
    assert "第1局" not in str(reviews[-1])


def test_disagreement_not_counted_as_match(tmp_path):
    a = {k: {"理由": "没问题", "结论": "合格"} for k in judge.ITEMS}
    b = {**a, "context": {"理由": "话题不搭", "结论": "不合格"}}
    c = {**a, "identity": {"理由": "认错人", "结论": "不合格"}}
    labels = [dict(row=i, failed="-", reason="合理") for i in [1, 2]]
    judge.compare(tmp_path, labels, {0: (b, c), 1: (a, a)})
    text = (tmp_path / "calibration.md").read_text()
    assert "一致 1/2" in text and "逐项一致 6/8" in text
    assert "分歧 1/2" in text


def test_voice_calibration(tmp_path):
    vote = lambda score: {
        "voice": {"理由": "-", "结论": "合格" if score >= 4 else "不合格", "分": score}
    }
    labels = [
        dict(n=str(i), record="a/judge.jsonl", row=i, who="27", text="嗯",
             failed=failed, reason="-")
        for i, failed in enumerate([True, False, False], 1)
    ]
    results = {0: (vote(2), vote(3)), 1: (vote(5), vote(4)), 2: (vote(3), vote(4))}
    judge.compare_voice(tmp_path, labels, results)
    text = (tmp_path / "voice-calibration.md").read_text()
    assert "人话一致 2/3" in text and "有分歧 1/3" in text
    assert "人工合格的平均人话分 4.00，人工不合格的 2.50" in text


def test_voice_labels():
    labels = judge.voice_labels()
    assert len(labels) == 30
    assert {x["who"] for x in labels} >= {"寞寞", "小满", "芝士焗饭", "夜航", "27"}
