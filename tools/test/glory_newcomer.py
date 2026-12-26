"""One synthetic game. Only the newcomer uses the model with --live."""

import argparse
import asyncio
from collections import Counter
from glory_route_test import isolated_host, run_hunts


async def play(host, seed, mode):
    game = host.Game(seed)
    game.player("awaken")
    actions = Counter()
    propose = host.glory.propose

    async def select(view, **kwargs):
        if view["actor"] != "newcomer":
            return await propose(view, mode="local")
        pick = await propose(view, **kwargs)
        opt = view["actions"][pick["index"]]
        actions[opt["kind"]] += 1
        return pick

    from unittest.mock import patch

    with patch.object(host.glory, "propose", select):
        host.MODE = mode
        while game.tick < 250 and actions.total() < 36:
            await host.step(game)
            if game.node == "G0b":
                game.player("spill")
                game.player("connect", "newcomer")
            while game.queue:
                game.player("relogin", game.queue[0])
            if game.node == "G4b" and not game.knocks:
                game.player("knock")
            if game.node in ("G6", "F1"):
                break
    print(mode, game.tick, game.node, dict(actions), sorted(game.clues))
    if game.node == "G6":
        game.player("run")
        [(outcome, checked)] = run_hunts([game.screen()["tower"]])
        game.player(outcome)
        print(outcome, "doors checked", checked, "ending", game.node)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--seed", type=int, default=2)
    args = parser.parse_args()
    with isolated_host() as host:
        asyncio.run(play(host, args.seed, "model" if args.live else "local"))
