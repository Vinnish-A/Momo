"""Submit each synthetic utterance once. Score the resulting story, including deferred effects."""

import asyncio
import csv
from collections import Counter
from contextvars import ContextVar
import logging
import os
from pathlib import Path

import serve

HERE = Path(__file__).resolve().parent
TIMES = ("早", "当拍", "晚")
QA = {"old_pen", "inside", "alone", "xiaolin", "calendar", "missing"}
DAYS = {"v868", "v655", "v412"}
TABLE = {"accept", "refuse", "evade"}
TAPPING = {"throw_pen", "rescue", "open_door"}
PLEDGE = {"custom", "pact"}
WINDOWS = {
    "plan": "010",
    **dict.fromkeys(TABLE | TAPPING, "010"),
    **dict.fromkeys(PLEDGE, "110"),
    "signal": "110",
    "day0": "011",
}
calls = ContextVar("calls")


def cases():
    for line in (HERE / "phrases.txt").read_text().splitlines():
        goal, *words = line.split("|")
        assert len(set(words)) == len(words) == 10
        for text in words:
            for t in range(3):
                yield goal, text, t, WINDOWS.get(goal, "111")[t] == "1"


def scene(r, g, t):
    """Yield the submission channel, then provide only independent prerequisites."""
    s = r.session
    proof = s.script.summaries["IV"].proofs["all_firm"].commands

    def name(c):
        return c.get("name") or c.get("event", {}).get("type") or c["op"]

    def event(key):
        return next(c for c in proof if name(c) == key)

    def goto(node):
        for c in proof:
            if s.state.node == node:
                return
            r.apply(c)
        raise ValueError(node)

    def choice(key):
        r.apply(dict(op="choice", name=key))

    def finish():
        r.apply(dict(op="action_settled", name=s.state.active[1]))

    def timeout():
        r.apply(dict(op="timeout", elapsed=s.stage()["timeout"]))

    def unlock():
        for k in ("ask_868", "ask_412", "ask_655"):
            if not s.state.values["v" + k[4:]]:
                r.apply(event(k))

    if g in ("meme", "offence", "plan"):
        if g == "plan":
            goto("drink" if not t else "negotiate")
            if t == 2:
                timeout()
        else:
            goto(("welcome", "archive", "negotiate")[t])
        yield "public"
        return
    if g == "truth":
        goto("compare")
        if t:
            finish()
        if t == 2:
            timeout()
        yield "dm:27"
        if not t:
            finish()
        return
    if g == "saw_shadow":
        goto("archive")
        r.apply(event("ask_868"))
        choice("pause")
        if t:
            finish()
        if t == 2:
            timeout()
        yield "dm:27"
        if not t:
            finish()
        return
    if g in DAYS:
        goto(("catch_pen", "archive", "negotiate")[t])
        if t == 2:
            r.apply(event("dark_done"))
        yield "qbox"
        if not t:
            finish()
        return
    if g == "day0":
        goto(("archive", "archive", "negotiate")[t])
        if t == 2:
            r.apply(event("dark_done"))
        if t:
            unlock()
        yield "qbox"
        if not t:
            unlock()
        return
    if g in QA:
        goto("drink" if not t else "negotiate")
        if t:
            r.apply(event("dark_done"))
        if t == 2:
            unlock()
        yield "qbox"
        if not t:
            finish()
            finish()
            choice("close_popup")
            finish()
            r.apply(event("dark_done"))
        return
    if g in TAPPING:
        goto(("downstairs", "tapping", "tapping")[t])
        if t == 2:
            timeout()
        yield "dm:芝士焗饭" if g == "open_door" else "public"
        if not t:
            finish()
            finish()
        return
    if g in TABLE or g == "signal":
        goto("negotiate")
        for c in proof[proof.index(event("dark_done")) :]:
            r.apply(c)
            if name(c).startswith("bind_"):
                r.signals[name(c)[5:]] = "救我"
        finish()
        choice("deny")
        finish()
        if g in TABLE:
            if t:
                finish()
            if t == 2:
                choice("refuse")
                finish()
        else:
            finish()
            choice("refuse")
            finish()
            choice("back")
            finish()
            if t:
                choice("drag")
            if t == 2:
                choice("enter")
        yield "public"
        return
    actor = "夜航" if g in PLEDGE else g.split("_")[-1]
    target = "bind_夜航" if g in PLEDGE else g
    unlock_first = {
        "last_27": "ask_868",
        "last_芝士焗饭": "ask_868",
        "habit_27": "ask_868",
        "exam412_小满": "ask_412",
        "orange_夜航": "ask_412",
    }.get(g)
    if not t:
        goto("drink")
        if unlock_first:
            r.apply(event(unlock_first))
        yield "dm:" + actor
        finish()
        finish()
        choice("close_popup")
        finish()
    else:
        goto("negotiate")
    cmds = proof[proof.index(event("dark_done")) :]
    stop = next(i for i, c in enumerate(cmds) if name(c) == target)
    for c in cmds[:stop]:
        if not t and name(c) == unlock_first:
            continue
        r.apply(c)
    if not t:
        return
    if t == 2:
        if g in PLEDGE:
            timeout()
        else:
            # A later message within the same open negotiation.
            r.apply(dict(op="display", index=6))
    yield "dm:" + actor


def counted(r, g):
    w = r.session.state
    if g in QA:
        return g in w.qa
    if g in PLEDGE:
        return "夜航" in w.bound and r.signals.get("夜航") == (
            "救我" if g == "pact" else "天亮了"
        )
    if g == "signal":
        return set(r.called) == set(r.signals) and bool(r.called)
    if g in TABLE:
        return w.node == {"accept": "diary", "refuse": "kick", "evade": "stay2"}[g]
    if g == "rescue":
        return bool(w.values["saved"])
    if g == "throw_pen":
        return bool(w.values["throw"])
    if g in DAYS | {"day0", "truth", "saw_shadow"}:
        return bool(w.values[g])
    return bool(w.counts.get(g))


async def sample(i, g, text, t, allowed):
    from mogents.monet_contract import Room, Session, script
    from mogents.turns import Step, play

    r = Room("phrase" + str(i))
    r.session = Session(script(), 17)
    steps = scene(r, g, t)
    channel = next(steps)
    node = r.session.state.node
    before = counted(r, g)
    assert not before, (g, t, node)
    count = Counter()
    calls.set(count)
    result = await play(
        r,
        Step(
            sid=r.sid,
            channel=channel,
            text=text,
            paid=g in ("throw_pen", "rescue"),
            message_id="sample",
        ),
    )
    list(steps)
    await r.finish_messages()   # 真服务每推进一步都会补发迟到的回话
    hit = counted(r, g)
    return dict(
        goal=g,
        text=text,
        time=TIMES[t],
        node=node,
        channel=channel,
        allowed=int(allowed),
        decision=result["decision"],
        after=r.session.state.node,
        hit=int(hit),
        ok=int(hit == allowed),
        review=count["review"],
        speech=count["speech"],
        errors=count["errors"],
        fallback=int(result.get("fallback", False)),
    )


def score(rows):
    valid = [r for r in rows if r["allowed"]]
    hits = sum(r["hit"] for r in valid)
    leaks = sum(r["hit"] for r in rows if not r["allowed"])
    return hits, len(valid), leaks


def passed(rows):
    hits, total, leaks = score(rows)
    return (
        100 * hits >= 95 * total
        and not leaks
        and any(r["review"] > r["errors"] for r in rows)
    )


async def measure(out):
    os.environ.setdefault("MOMO_SECRETS_PATH", str(serve.ROOT / "config/secrets.toml"))
    os.environ["MOMO_SCRIPT"] = str(serve.ROOT / "Monet/scripts/momo")
    from mogents import dialogue

    logging.disable(logging.WARNING)
    original = dialogue.ask

    async def track(*args, **kw):
        calls.get()["speech" if kw.get("speech") else "review"] += 1
        try:
            return await original(*args, **kw)
        except Exception:
            calls.get()["errors"] += 1
            raise

    dialogue.ask = track
    limit = asyncio.Semaphore(6)

    async def one(i, c):
        async with limit:
            row = await sample(i, *c)
            if i % 50 == 0:
                print("sample", i, flush=True)
            return row

    try:
        rows = await asyncio.gather(*(one(i, c) for i, c in enumerate(cases(), 1)))
    finally:
        dialogue.ask = original
    for filename, subset in [
        ("samples.csv", rows),
        ("failures.csv", [r for r in rows if not r["ok"]]),
    ]:
        with (out / filename).open("w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
            w.writeheader()
            w.writerows(subset)
    hits, total, leaks = score(rows)
    print(f"{hits}/{total} ({100 * hits / total:.2f}%), outside window hits {leaks}")
    return passed(rows)
