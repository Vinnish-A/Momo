#!/usr/bin/env python3
"""Full-stack Momo <-> Mogents <-> Motions integration verification (`tools/test/mogents_integration_test.py`)."""

from __future__ import annotations

import logging
import os
from pathlib import Path
import subprocess
import sys
import tempfile

REPO_ROOT = Path(__file__).resolve().parents[2]
SERVER_DIR = REPO_ROOT / "server"
sys.path.insert(0, str(SERVER_DIR))

import numpy as np  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


def verify_node_frontend_modules() -> None:
    """Verifies `nickname.js` and `api.js` load and actuate all 14 effectors cleanly in Node."""
    js_code = r"""
    const fs = require('fs');
    const path = require('path');
    const root = process.cwd();

    // 1. Existing nickname.js local check regression
    const N = require(path.join(root, 'site/js/nickname.js'));
    const rules = JSON.parse(fs.readFileSync(path.join(root, 'site/data/name-rules.json'), 'utf8'));
    const C = N.compile(rules);
    if (!N.check(C, '林晓雨').ok) throw new Error('林晓雨 should pass');
    if (N.check(C, '小林').ok) throw new Error('小林 should fail');

    // 2. api.js 14-effector actuation check
    const stageCalls = [];
    const sfxCalls = [];
    global.window = global;
    global.WW = {
      momo: { activity: () => "writing" },
      bus: { emit: () => {} },
      audio: { sfx: (id) => sfxCalls.push(id) },
      sidescreen: { show: (k) => stageCalls.push('sidescreen:' + k) },
      stage: {
        lights: (m) => stageCalls.push('lights:' + m),
        coldLight: (on) => stageCalls.push('cold:' + on),
        figures: (n) => stageCalls.push('fig:' + n),
        edgeFingers: () => stageCalls.push('fingers'),
        monitorScreen: () => stageCalls.push('monitor'),
        steam: (on) => stageCalls.push('steam:' + on),
        realEyes: (on) => stageCalls.push('realEyes:' + on),
        penRest: (on) => stageCalls.push('penRest:' + on),
        glitch: (k) => stageCalls.push('glitch:' + k),
        writeText: (w) => stageCalls.push('writeText:' + w),
        idleExclude: (names, o) => stageCalls.push('idleExclude:' + names.join(',') + ':' + Boolean(o && o.add)),
      },
    };
    const MC = require(path.join(root, 'site/js/api.js'));
    const all13 = [
      'lamp_cold_out', 'lamp_tungsten_red', 'curtain_cloth_press', 'curtain_peek_hand',
      'monitor_flash_text', 'mic_ghost_meter', 'cocoa_steam_stop', 'momo_smile_eye_desync',
      'momo_pen_hard_freeze', 'momo_face_scan_tear', 'ui_coin_josspaper',
      'ui_board_memorial', 'audio_delayed_knock',
    ];
    for (const eid of all13) {
      MC.triggerEffector(eid, { text: '测试词', sound_id: 'cd_tick' });
    }
    MC.clearScheduled();
    if (MC.history().length !== 13) throw new Error('Expected 13 effector records');
    const frame = MC.collectProprioceptiveFrame();
    if (frame.posture !== 'seated') throw new Error('Expected default seated posture');
    MC.applyOutcome({ ok: true, motions_v2_plan: { version: 2, exclude_idle_groups: ['drink'] }, scheduled_effectors: [] });
    if (!stageCalls.includes('idleExclude:drink:true')) throw new Error('Expected WW.stage.idleExclude([drink], {add:true})');
    const frame2 = MC.collectProprioceptiveFrame();
    if (!frame2.cocoa_cold || !frame2.suppressed_idle_groups.includes('drink')) throw new Error('Expected persistent drink suppression');
    console.log('  [PASS] Node frontend modules: nickname.js & api.js (13/13 effectors + proprioceptive frame + drink suppression)');
    """
    subprocess.run(["node", "-e", js_code], cwd=str(REPO_ROOT), check=True)


def main() -> None:
    # never touch the real runtime state (board / sessions / usage)
    with tempfile.TemporaryDirectory(prefix="momo_integration_") as tmp:
        os.environ["MOMO_STATE"] = tmp
        verify_integration()


def verify_integration():
    verify_node_frontend_modules()

    import app as momo_app  # noqa: E402

    # Capture logs from both `momo` and `mogents` to audit zero-player-text privacy rule
    log_records: list[str] = []

    class _ListHandler(logging.Handler):
        def emit(self, record: logging.LogRecord) -> None:
            log_records.append(record.getMessage())

    handler = _ListHandler()
    logging.getLogger("momo").addHandler(handler)
    logging.getLogger("mogents").addHandler(handler)

    client = TestClient(momo_app.app)

    # 1. Static & Submodule Asset Routes
    r_idx = client.get("/")
    assert r_idx.status_code == 200 and "./js/api.js" in r_idx.text
    r_mc = client.get("/js/api.js")
    assert r_mc.status_code == 200 and "WW.api" in r_mc.text
    # the Motions workbench itself is not published; only the model, images and phone videos are
    assert client.get("/motions-site/index.html").status_code == 404
    r_vrm = client.head("/models/momo-aloof.vrm")
    assert r_vrm.status_code == 200
    print("  [PASS] Static & submodule mounts: index.html, api.js, momo-aloof.vrm")

    # 2. Health checks
    assert client.get("/api/health").json()["ok"] is True
    mh = client.get("/api/mogents/health").json()
    assert mh["ok"] and mh["entry"] == "arrival"
    from mogents import dialogue
    from mogents.monet_contract import room, world
    from mogents.llm_client import CallMetrics, LLMResponse
    from unittest.mock import patch
    import json
    from contextlib import nullcontext

    live = os.getenv("MOMO_LIVE_TEST") == "1"

    replies = iter(
        [
            "好啊，坐我旁边吧",
            "嗓子不太舒服",
            "我在值班",
            "手还没腾出来",
            "期末快到了啊",
            "我今天刚回来",
            "晚班还顺利吗",
            "这儿真安静",
            "给你一颗糖",
            "一起歇一会儿吧",
            "我也看见了",
        ]
    )

    def model(**kwargs):
        user = json.loads(kwargs["user_prompt"])
        if "candidates" in user:
            out = dict(meme=True, id="kfc", conf=0.95)
        else:
            out = dict(
                line=next(replies),
                react="nod",
                memory="",
                action=user.get("动作决定", ""),
            )
        return LLMResponse(json.dumps(out), CallMetrics(1))

    with nullcontext() if live else patch.object(dialogue, "client") as stub:
        if not live:
            stub.return_value.chat.side_effect = model
            from mogents import critical, jest
            from experiments.recog3 import offline
            critical.classify = offline.classify
            jest.read = offline.read
        sid = client.post("/api/session", json={}).json()["sid"]

        def send(endpoint, **kw):
            r = client.post("/api/mogents/" + endpoint, json=dict(sid=sid, **kw))
            assert r.is_success, (endpoint, r.status_code)
            return r.json()

        name = "半杯热牛奶"
        if live:
            v = client.post("/api/name", json=dict(sid=sid, name=name))
            assert v.status_code == 200 and v.json()["accepted"]
        text = "我刚下晚班，能坐你旁边吗？"
        turn = send("turn", msgs=[dict(text=text)], name=name)
        assert turn["ok"] and turn["beat"]["reply"] and not turn["silent"]
        for ch, q in [
            ("qbox", "你平时为什么不开麦？"),
            ("dm:夜航", "你今晚也值夜班吗？"),
        ]:
            result = send("v6-step", channel=ch, text=q)
            assert result["ok"] and result["reply"] and not result["silent"]
        assert not send("v6-step", text="能摇花手吗")["motions_v2_plan"]
        act = send("v6-step", text="摇花手", paid=True)
        assert (
            not act["fallback"]
            and act["motions_v2_plan"]["requested_action"]["code"] == "M04"
        )
        pin, door = world(room(sid).session.seed)
        assert send("verify-door", code=pin, entered_room=door)["true_room_matched"]
        assert not send("verify-door", code="0000")["matched"]
        base = "/api/mogents/story/" + sid
        hello = client.post(base + "/choose/zaima").json()
        client.post(base + "/settle", json=dict(name="hello", ticket=hello["ticket"])).raise_for_status()
        assert (
            send("turn", msgs=[dict(text="我在准备期末考试")])["stage_outcome"][
                "stage"
            ]["node"]
            == "finals"
        )
        if not live:
            import httpx
            import time
            from unittest.mock import AsyncMock
            from app import memelearn

            pid = "sample-browser-0001"
            assert send("turn", kind="callback")["line"]
            assert send("turn", kind="crowd")["lines"]
            assert send("turn", kind="gift")["beat"]["reply"]
            assert not send("ghost-pen", channel="public", recent=[])["candidates"]
            from mogents.monet_contract import room as current_room
            pen_room = current_room("pen-integration")
            for cmd in pen_room.session.script.summaries["IV"].proofs["alone"].commands:
                if pen_room.session.state.node == "archive":
                    break
                pen_room.session.apply(cmd)
            suggestion = client.post("/api/mogents/ghost-pen", json={
                "sid":pen_room.sid, "channel":"dm:27",
                "recent":[{"speaker":"27","text":"我这边她没动啊"}],
            })
            assert suggestion.raise_for_status().json()["candidates"]
            assert send("session-state", seed=123)["ok"]
            for route in ["ledger", "session-state"]:
                assert client.get("/api/mogents/" + route, params=dict(sid=sid)).json()[
                    "ok"
                ]

            def call(path, **body):
                return (
                    client.post("/api/" + path, json={"sid": sid, "pid": pid, **body})
                    .raise_for_status()
                    .json()
                )

            # 27 never starts talking on his own; with no fresh line nobody does.
            line = dict(user="寞寞", text="27你还在吗", her=True, new=True)
            assert call("regs/tick", alive=["27"], card=dict(lines=[line]))["lines"] == []
            assert call("regs/attempt")["verdict"] == "no"
            assert not call("regs/ended", ending="C")["ok"]
            assert call("log", ev=[dict(t=int(time.time() * 1000), k="test")])["ok"]
            assert call("board/progress", ev="stage", stage=1)["ok"]
            assert client.get("/api/board", params={"pid": pid}).is_success
            voice = dict(model="test", voice_id="test", base_url="http://tts", api_key="test")
            with patch.object(momo_app.speech, "load_secrets", return_value={"minimax": voice}), patch(
                "httpx.AsyncClient.post",
                AsyncMock(
                    return_value=httpx.Response(
                        200,
                        request=httpx.Request("POST", "http://tts"),
                        json=dict(
                            base_resp=dict(status_code=0),
                            data=dict(audio=(9000 * np.sin(np.arange(24000) * np.pi / 60)).astype("<i2").tobytes().hex()),
                            extra_info=dict(usage_characters=4),
                        ),
                    )
                ),
            ) as synth:
                clips = [client.post("/api/tts", json=dict(text="你好")) for _ in range(2)]
                assert clips[0].headers["content-type"] == "audio/mpeg"
                assert clips[0].content and clips[0].content == clips[1].content
                assert synth.await_count == 1
            assert memelearn.learn("星河饼干")
            assert client.get("/api/memes/learned").json()["items"]
            assert call("board/forget")["ok"]
            print(
                "PASS session, NPC, gift, crowd, callback, ghost, ledger, ending guard, board, memes, log and stub TTS"
            )
        assert not any(text in row or name in row for row in log_records)
        print(
            "PASS",
            "live" if live else "offline",
            "chat, DM, question, paid action, meme, door, node and log privacy",
        )


if __name__ == "__main__":
    main()
