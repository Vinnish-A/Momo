"""Exercise different communities from fresh interpreters for a bounded local build window."""

import argparse
import asyncio
from collections import Counter
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]


async def sample(start):
    sys.path[:0] = [str(ROOT / "Monet"), str(ROOT / "Mogents")]
    from monet.glory import Game, CAST
    from mogents.glory import propose, choose_actor
    from mogents.monet_contract import glory_view

    counts = Counter()
    for seed in range(start, start + 5):
        g = Game(seed)
        g.player("awaken")
        for _ in range(480):
            g.advance()
            while g.queue:
                g.player("relogin", g.queue[0])
                counts["doors"] += 1
            if g.node == "G4b" and not g.queue:
                g.player("knock")
            if g.node == "G0b":
                g.player("connect", "newcomer")
                g.player("spill")
            if g.tick == 13:
                g = Game.restore(json.loads(json.dumps(g.save())))
            if g.node == "G6":
                g.player("run")
                g.player("seize" if seed % 2 else "deliver")
                if g.node == "W1":
                    g.player("reclaim")
                counts[g.node] += 1
                break
            views = [glory_view(g, a) for a in CAST]
            for v in views:
                for event in v["events"]:
                    if event["kind"] in {"gray", "draft", "dm", "promise"}:
                        assert v["actor"] in (event["actor"], event["target"])
            actor = choose_actor(views, g.last)
            if actor:
                g.schedule(actor, await propose(glory_view(g, actor), mode="local"))
        else:
            raise AssertionError(f"unfinished seed {seed}, {g.node}")
    print(json.dumps(counts))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--until", type=float)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--sample", type=int)
    parser.add_argument("--interval", type=int, default=120)
    args = parser.parse_args()
    if args.sample is not None:
        asyncio.run(sample(args.sample))
        sys.exit()
    if not args.until or not args.out or args.interval < 10:
        parser.error("supply --until EPOCH --out FILE and interval >=10")
    i = len(args.out.read_text().splitlines()) if args.out.exists() else 0
    while time.time() < args.until:
        began = time.time()
        with tempfile.TemporaryDirectory() as state:
            try:
                p = subprocess.run(
                    [sys.executable, "-B", __file__, "--sample", str(5 * i)],
                    env=dict(os.environ, MOMO_STATE=state),
                    cwd=ROOT,
                    capture_output=True,
                    timeout=90,
                    text=True,
                )
                result = {
                    "ok": p.returncode == 0,
                    "cases": json.loads(p.stdout) if p.returncode == 0 else {},
                    "error": p.stderr[-350:] if p.returncode else "",
                }
            except subprocess.TimeoutExpired:
                result = {"ok": False, "error": "timeout"}
        with args.out.open("a") as out:
            print(
                json.dumps(
                    dict(result, start=began, seed=i * 5, elapsed=time.time() - began)
                ),
                file=out,
            )
        i += 1
        time.sleep(max(0, min(args.until, began + args.interval) - time.time()))
