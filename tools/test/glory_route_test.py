"""Trace fresh local sessions through the same search and door handling as the browser."""

import asyncio
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "Mogents"))
from experiments.glory.isolated import isolated_host  # noqa: E402


def test_clues():
    with isolated_host() as host:
        from monet.glory_inquiry import REPLAYS
        from mogents.glory_clues import infer

        for seed in range(64):
            game = host.Game(seed)
            actor = "newcomer"
            truth = dict(destination=game.room, digits=game.password)
            ranking = "亲密度榜  " + " / ".join(game.ranking)
            trial = "第 0 天 · 试播　在吗　"
            duration = f"0{game.room // 100}:{game.room % 100:02}"
            for line in [ranking, trial + duration, *REPLAYS.values()]:
                game.emit("27", "inspect", line)
                game.emit("27", "dm", line, actor)
            game.read(actor, "27")
            assert not game.verify_clues(truth)
            assert infer(game.perceived(actor), sorted(game.password)) == dict(
                destination=None, digits=None
            )
            game.emit(actor, "inspect", ranking)
            assert not game.verify_clues(truth)
            game.emit(actor, "inspect", trial + "?:??")
            for replay in reversed(list(REPLAYS.values())):
                assert infer(game.perceived(actor), sorted(game.password)) == dict(
                    destination=None, digits=None
                )
                assert not game.verify_clues(truth)
                game.emit(actor, "inspect", replay)
            assert infer(game.perceived(actor), sorted(game.password)) == dict(
                destination=None, digits=game.password
            )
            assert game.verify_clues(truth) == dict(digits=game.password)
            game.emit(actor, "inspect", trial + duration)
            assert infer(game.perceived(actor), sorted(game.password)) == truth
            assert game.verify_clues(truth) == truth
            assert infer(game.perceived(actor), [])["digits"] is None
            assert not game.verify_clues(dict(destination=314, digits="0000"))
            assert not game.verify_clues({})


async def play(host, seed):
    game = host.Game(seed)
    game.player("awaken")
    for _ in range(480):
        if game.node == "G0b":
            game.player("connect", "newcomer")
            game.player("spill")
        while game.queue:
            game.player("relogin", game.queue[0])
        if game.node == "G6":
            break
        if game.tick % 11 == 0:
            game = host.Game.restore(json.loads(json.dumps(game.save())))
        await host.step(game)
    assert game.node == "G6", (seed, game.node)
    tower = game.screen()["tower"]
    assert (
        tower
        == host.Game.restore(json.loads(json.dumps(game.save()))).screen()["tower"]
    )
    assert not tower["offered"]
    game.player("run")
    return game


def run_hunts(towers):
    completed = subprocess.run(
        [
            "node",
            "--input-type=module",
            "-e",
            """
            import {readFileSync} from 'node:fs';
            import {Hunt} from './site/glory/hunt.mjs';
            import {WASHROOM} from './Motions/site/fixtures/glory/washroom.mjs';
            console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(config=>{
                const h = new Hunt(config, WASHROOM);
                while(!h.outcome && h.time<300)h.step(.05,0);
                return [h.outcome,h.visited.size];
            })));
        """,
        ],
        cwd=ROOT,
        input=json.dumps(towers),
        text=True,
        check=True,
        capture_output=True,
    )
    return json.loads(completed.stdout)


def test_route():
    with isolated_host() as host:
        games = [asyncio.run(play(host, seed)) for seed in range(24)]
        towers = [g.screen()["tower"] for g in games]
        results = run_hunts(towers)
        for game, (outcome, checked) in zip(games, results, strict=True):
            assert outcome == "deliver"
            assert (checked > 0) == ("destination" not in game.clues)
            game.player(outcome)
            assert game.node == "F2"
        print(
            "Delivered",
            len(results),
            "with keypad",
            sum(bool(t["digits"]) for t in towers),
            "with known destination",
            sum(bool(t["destination"]) for t in towers),
        )


if __name__ == "__main__":
    test_clues()
    test_route()
