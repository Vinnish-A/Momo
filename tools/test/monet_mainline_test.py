"""Exercise real HTTP with synthetic player messages and simulated rendering receipts."""

import os
import sys
from pathlib import Path
from types import SimpleNamespace

import httpx

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "Mogents"), str(ROOT / "Monet")]


def walk(api):
    from mogents.monet_contract import world, script

    vod = script().tables["vod"]
    sid = api.post("/api/session", json={}).json()["sid"]
    def advance(seconds):
        elapsed = int(api.headers.get("x-playtest-seconds", 0))
        api.headers["x-playtest-seconds"] = str(elapsed + int(seconds) + 1)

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
            if s.get("not_before"):
                advance(s["not_before"])
            nxt = post(story + "/settle", ticket=s["ticket"], name=s["active"][1])
            show(s["active"][1], nxt)
        raise AssertionError(until)

    def say(text, channel="public", **extra):
        out = post("v6-step", text=text, channel=channel, **extra)
        # Monet commits the decision before speech. A rejected line must
        # report its failure without blocking the transition or faking a reply.
        assert out["ok"], out
        if out.get("silent"):
            assert not out["reply"] and out.get("failure") == "validation", out
        elif out["stage"].get("interruption"):
            assert out["stage"]["interruption"]["lines"], out
        elif out["decision"] not in ("signal", "accept", "paid_action", "unmoved"):
            assert out["reply"], out
        print(
            channel,
            text,
            "→",
            out["decision"],
            out["reply"][:1],
            out.get("failure") or "",
            flush=True,
        )
        return out

    seed = 7821
    post("session-state", seed=seed)
    pin, door = world(seed)
    show("start", stage())
    choose("zaima")
    settle("welcome")
    say("我在准备期末考试")
    settle("request")
    say("摇花手", paid=True)
    settle("pen_wait")
    choose("return_pen")
    settle("screenshot")
    observation = say("我这边她一直在写字，没喝水", "dm:27")
    assert observation["decision"] == "honest" and observation["stage"]["node"] == "believed"
    settle("archive")
    for event, q in zip(("ask_868", "ask_655", "ask_412", "ask_hidden"), (
        "小林是哪天走的？",
        "阿柚的回放在哪？",
        "橘子汽水是哪天走的？",
        "还有没有被藏起来的回放？",
    ), strict=True):
        # Three answers empty the second act's allowance; a won game refills it.
        if stage()["qbox_closed"]:
            assert post("qbox/reopen", result="win", game_id="archive")["ok"]
        answer = say(q, "qbox")
        assert answer["decision"] == event and answer["reply"], answer
    choose("pause")
    settle("shadow_reply")
    assert say("椅子后面有个人影", "dm:27")["decision"] == "report_shadow"
    settle("archive")
    advance(max(0, stage()["remaining"]))
    show("archive timeout", stage())
    settle("knock")
    assert stage()["pomodoro"]["mode"] == "break" and stage()["absent"]
    assert say("别开门", "dm:芝士焗饭")["stage"]["node"] == "knock"
    # 积分照扣，指令全屋看得见，椅子上那个不动，也没有任何提示
    order = say("sip", "perk", paid=True)
    assert order["decision"] == "unmoved" and not order["reply"] and not order.get("notice")
    assert order["motions_v2_plan"] is None and order["stage"]["node"] == "refund_wait"
    advance(11)
    post(story + "/timeout")
    assert stage()["node"]=="knock"
    assert say("sip","perk",paid=True)["stage"]["node"]=="wand_check"
    choose("track_wand")
    settle("hiding")
    advance(stage()["remaining"])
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
    told = "".join(say("小林的口头禅是什么？", "dm:27")["reply"])
    assert "小声" in told or vod["868:chat"].split("（")[0] in told, told
    assert say("我在公屏发救我，你就断网，好吗？", "dm:27")["mutations"].get("27") in (
        "SOLID",
        "SHAKY",
    )
    advance(stage()["remaining"])
    if stage()["node"] == "negotiate":
        post(story + "/timeout")
    settle("camera")
    choose("deny")
    settle("stay1")
    assert say("我不愿意")["decision"] == "tablemate_kick"
    kicked = stage()
    post(story + "/settle", ticket=kicked["ticket"], name=kicked["active"][1])
    assert stage()["away"] and stage()["kick"]["times"] == 1
    post(story + "/return")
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
    assert stage()["node"] == "ritual"
    post(story + "/touch")
    advance(3)
    choose("cross")
    settle("C")
    assert stage()["ending"]
    print("PASS", stage()["node"], "acts I–V", flush=True)


if __name__ == "__main__":
    # Use the playtest clock for story deadlines only. Keep live model timeouts real.
    sys.path.insert(0, str(ROOT / "tools/playtest"))
    from play import service

    live = os.environ.get("MOMO_LIVE_TEST", "1") == "1"
    with service(SimpleNamespace(port=None, model=live)) as url:
        with httpx.Client(base_url=url, timeout=16, trust_env=False) as api:
            walk(api)
