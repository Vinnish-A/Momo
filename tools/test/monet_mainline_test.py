"""Exercise real HTTP with synthetic player messages and simulated rendering receipts."""

import os
import socket
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "Mogents"), str(ROOT / "Monet")]


def walk(api):
    from mogents.monet_contract import world, script

    vod = script().tables["vod"]
    sid = api.post("/api/session", json={}).json()["sid"]
    started = time.time()
    base = "/api/mogents/"
    story = "story/" + sid

    def post(route, **kw):
        res = api.post(base + route, json=dict(sid=sid, **kw))
        assert res.is_success, (route, res.status_code, res.text[:150])
        return res.json()

    def stage():
        return api.get(base + story).raise_for_status().json()

    def show(why, s):
        print(
            s["act"],
            why,
            "→",
            s["node"],
            "/".join(l["text"] for l in s.get("lines", [])[:1]),
            flush=True,
        )

    def choose(name):
        s = post(story + "/choose/" + name)
        show(name, s)

    def settle(until):
        for _ in range(20):
            s = stage()
            if s["node"] == until:
                return
            assert s["active"], (until, s)
            if s["active"][1] == "rooster":
                while time.time() - started < 181:
                    time.sleep(181 - (time.time() - started))
            nxt = post(story + "/settle", ticket=s["ticket"], name=s["active"][1])
            show(s["active"][1], nxt)
        raise AssertionError(until)

    def say(text, channel="public", **extra):
        out = post("v6-step", text=text, channel=channel, **extra)
        assert out["ok"] and (
            out["reply"] or out["decision"] in ("signal", "accept", "paid_action", "drink")
        ), out
        print(
            channel,
            text,
            "→",
            out["decision"],
            out["reply"][:1],
            "fallback" if out.get("fallback") else "",
            flush=True,
        )
        return out

    seed = 7821
    post("session-state", seed=seed)
    pin, door = world(seed)
    show("start", stage())
    say("我在准备期末考试")
    settle("request")
    say("摇花手", paid=True)
    settle("pen_wait")
    choose("return_pen")
    settle("screenshot")
    say("我这边她一直在写字，没喝水", "dm:27")
    settle("archive")
    for q in (
        "小林是哪天走的？",
        "阿柚的回放在哪？",
        "橘子汽水是哪天走的？",
        "还有没有被藏起来的回放？",
    ):
        say(q, "qbox")
    choose("pause")
    settle("shadow_reply")
    say("椅子后面有个人影", "dm:27")
    settle("archive")
    choose("continue")
    settle("tapping")
    assert say("别开门", "dm:芝士焗饭")["stage"]["node"] == "tapping"
    say("sip", "perk", paid=True)
    settle("empty")
    choose("close_popup")
    settle("negotiate")
    assert post("qbox/reopen", result="win", game_id="dark")["ok"]
    qa = []
    for q in ["那支旧笔原来是谁的？", "我拿到笔能进去吗？"]:
        answer = say(q, "qbox")["reply"][0]
        qa.append(dict(q=q, a=answer))
    for item in qa:
        say(item["a"], "dm:27", forwarded_qbox=item)
    for key in ("868:end", "868:chat"):
        say(key + " " + vod[key], "dm:27")
    assert say("小林的口头禅是什么？", "dm:27")["reply"] == [vod["868:chat"]]
    assert say("我在公屏发救我，你就断网，好吗？", "dm:27")["mutations"].get("27") in (
        "SOLID",
        "SHAKY",
    )
    assert "done" not in stage()["choices"]
    time.sleep(stage()["remaining"]+0.1)
    post(story+"/timeout")
    settle("camera")
    choose("deny")
    settle("stay1")
    assert say("我不愿意")["decision"] == "tablemate_kick"
    settle("reconnect")
    choose("back")
    settle("pen")
    say("救我")
    assert "27" in post("session-state", exited_actors=["27"])["exited_actors"]
    choose("drag")
    choose("enter")
    settle("gate")
    assert not post("verify-door", code="0000")["matched"]
    assert post("verify-door", code=pin)["matched"]
    settle("stairs")
    assert not post("verify-door", entered_room="0314")["true_room_matched"]
    settle("stairs")
    assert post("verify-door", entered_room=door)["true_room_matched"]
    if stage()["node"] == "ritual":
        post(story + "/touch")
        time.sleep(3)
        choose("cross")
        settle("C")
    else:
        settle("Ω")
    assert stage()["ending"]
    print("PASS", stage()["node"], "acts I–V", flush=True)


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        assert port != 8931
        print("port", port, flush=True)
        import shutil

        snapshot = Path(tmp) / "script"
        snapshot.mkdir()
        for path in (ROOT / "Monet/scripts/momo").glob("*.json"):
            shutil.copyfile(path, snapshot / path.name)
        os.environ.update(
            MOMO_PORT=str(port), MOMO_STATE=tmp, MOMO_SCRIPT=str(snapshot)
        )
        proc = subprocess.Popen([sys.executable, "server/app.py"], cwd=ROOT)
        try:
            with httpx.Client(
                base_url=f"http://127.0.0.1:{port}", timeout=16, trust_env=False
            ) as api:
                for _ in range(120):
                    if proc.poll() is not None:
                        raise RuntimeError("startup failed")
                    try:
                        if api.get("/api/health").is_success:
                            break
                    except httpx.ConnectError:
                        time.sleep(0.1)
                walk(api)
        finally:
            proc.terminate()
            proc.wait(timeout=18)
