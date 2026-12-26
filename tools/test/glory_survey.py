"""Reproducible local community play. Vary interventions, silence, pacing and saves."""

from __future__ import annotations

import argparse
import asyncio
import json
import os
from pathlib import Path
from random import Random
import sys
from tempfile import TemporaryDirectory
import time

ROOT = Path(__file__).resolve().parents[2]
STRATEGIES = ("listen", "slow", "probe", "protect", "persuade", "pressure", "mixed")
LINES = [
    "先对账",
    "我才是寞寞",
    "你让她比个心",
    "他刚才说什么？",
    "别关网页",
    "先等等",
    "别告诉他们",
    "你把笔给我",
    "你也听到了？",
    "你们认识多久了",
]
SCHEDULES = ("normal", "interrupted", "fast")


async def episode(seed, style, schedule):
    from mogents.glory import choose_actor, interpret, propose
    from mogents.monet_contract import GLORY_CAST, GloryGame, glory_view

    rng = Random(seed * 37 + STRATEGIES.index(style))
    # The same room and starting identities are compared across styles.
    g = GloryGame(seed)
    g.player("awaken")
    steps = 0
    sent = []
    late = 0
    door_wait = -1
    blocked_ticks = 0
    last_offset = -99
    for i in range(500):
        if g.node in ("G8", "F2", "F1"):
            break
        if g.queue:
            if door_wait < 0:
                door_wait = rng.randrange(3, 13)
            if not door_wait:
                g.player("relogin", g.queue[0])
                door_wait = -1
                continue
            door_wait -= 1
        elif g.node == "G6":
            if "willing" in g.facts["newcomer"]:
                assert g.witnesses and "verified" in g.facts["newcomer"]
                g.player("meet")
                g.player("reclaim")
            break
        elif g.node == "G0b":
            if not g.spilled:
                g.player("spill")
            if blocked_ticks >= (6 if schedule == "interrupted" else 0):
                g.player("connect", "newcomer")
                continue
            g.player("connect", rng.choice(["cheese", "xiaoman", "night", "27"]))
            blocked_ticks += 1
        elif g.node == "G4b":
            if style != "pressure" and g.remaining <= 28:
                g.player("knock")
        elif g.node == "G1" and style != "listen":
            actors = [
                a
                for a in GLORY_CAST
                if a != "momo" and a not in g.gone and a not in g.pending
            ]
            freq = 1 if schedule == "fast" else 5 if style == "slow" else 3
            if i % freq == 0 and actors:
                a = rng.choice(actors)
                line = rng.choice(LINES)
                if style == "persuade":
                    a = "newcomer" if "newcomer" in actors and len(sent) % 3 else a
                    if a == "newcomer":
                        line = "我才是寞寞" if len(sent) < 5 else "你把笔交给我"
                    else:
                        line = "先对账"
                elif style == "protect":
                    line = "别关网页"
                elif style == "pressure":
                    line = rng.choice(
                        ["别告诉他们", "阿柚还在吗", "小林不回来了吗", "夜航"]
                    )
                elif style == "probe":
                    line = rng.choice(LINES[:2])
                if (
                    a not in g.drafts or style == "pressure"
                ) and i - last_offset >= freq:
                    g.player("offset", a)
                    last_offset = i
                if a in g.drafts:
                    g.player("gray", a, line, await interpret(line, mode="local"))
                    sent.append(g.tick)
        g.advance()
        steps += 1
        views = [glory_view(g, a) for a in GLORY_CAST]
        if schedule == "interrupted" and i % 13 == 0:
            g = GloryGame.restore(json.loads(json.dumps(g.save())))
            assert views == [glory_view(g, a) for a in GLORY_CAST]
        who = choose_actor(views, g.last)
        if who:
            v = next(v for v in views if v["actor"] == who)
            g.schedule(who, await propose(v, mode="local"))
        assert g.credit in (0, 200)
        assert not set(g.gone).intersection(g.queue)
        assert not (set(g.gone) | set(g.queue)).intersection(g.pending)
        assert all(
            e["actor"] == "" for e in g.screen()["events"] if e["kind"] == "question"
        )
    for a in GLORY_CAST:
        v = g.view(a)
        for e in v["events"]:
            if e["kind"] in {"gray", "draft", "dm", "promise", "inspect"}:
                assert a in (e["actor"], e["target"])
    assert len(g.gone) == len(set(g.gone))
    assert g.node in {"F1", "G6", "G8"}, (seed, style, schedule, g.node)
    assert g.credit == 0
    if g.node == "F1":
        assert g.reason in ("expired", "quit")
        if g.reason == "expired":
            assert g.kicks and g.remaining == 0
        else:
            facts = g.facts["newcomer"]
            assert "frightened" in facts and "protect" not in facts
            assert len(g.gone) == 4 or ("last_warning" in facts and g.kicks and g.gone)
    pending = {}
    interrupted = 0
    for e in g.events:
        if e["kind"] == "gray":
            pending[e["target"]] = e["tick"]
        if e["kind"] == "interrupted" and e["actor"] in pending:
            interrupted += 1
            pending.pop(e["actor"])
        if e["kind"] in ("edit", "reject", "accept") and e["actor"] in pending:
            late += int(e["tick"] - pending.pop(e["actor"]) > 2)
    assert not pending and not g.pending, (seed, style, schedule, pending)
    return dict(
        seed=seed,
        strategy=style,
        schedule=schedule,
        steps=steps,
        node=g.node,
        reason=g.reason,
        door=len(g.gone),
        sent=len(sent),
        late=late,
        open=len(pending),
        interrupted=interrupted,
        kicks=g.kicks,
        signal=sum(bool(e.get("signal")) for e in g.events),
        verified=len(g.witnesses),
    )


async def run(args):
    seen = set()
    if args.out.exists():
        for line in args.out.read_text().splitlines():
            item = json.loads(line)
            seen.add((item["seed"], item["strategy"], item["schedule"]))
    with args.out.open("a") as target:
        for seed in range(args.start, args.start + args.count):
            begin = time.time()
            if begin >= args.until:
                break
            ran = False
            for schedule in SCHEDULES:
                for style in STRATEGIES:
                    if time.time() >= args.until:
                        return
                    if (seed, style, schedule) in seen:
                        continue
                    ran = True
                    try:
                        result = await episode(seed, style, schedule)
                    except Exception as err:
                        import traceback

                        result = dict(
                            seed=seed,
                            strategy=style,
                            schedule=schedule,
                            error=type(err).__name__,
                            line=traceback.extract_tb(err.__traceback__)[-1].lineno,
                        )
                    print(json.dumps(result), file=target, flush=True)
            if ran:
                await asyncio.sleep(
                    max(0, min(args.until, begin + args.interval) - time.time())
                )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--start", type=int, default=0)
    parser.add_argument("--count", type=int, default=1)
    parser.add_argument("--until", type=float, default=float("inf"))
    parser.add_argument("--interval", type=int, default=0)
    args = parser.parse_args()
    sys.path[:0] = [str(ROOT / "Monet"), str(ROOT / "Mogents")]
    with TemporaryDirectory() as state:
        os.environ["MOMO_STATE"] = state
        asyncio.run(run(args))
