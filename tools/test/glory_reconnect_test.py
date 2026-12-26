"""Start at the locked door. The newcomer no longer gets kicked by seed."""

import json
from pathlib import Path
import sys

from glory_scene_test import Game, launch, service, sync_playwright


def at_door(expiring):
    game = Game(1030)
    game.player("awaken")

    def select(actor, **flags):
        options = game.view(actor)["actions"]
        i = next(
            i
            for i, opt in enumerate(options)
            if all(opt.get(k) == v for k, v in flags.items())
        )
        game.commit(actor, {"index": i, "text": options[i]["text"]})

    for _ in range(8):
        game.advance()
    select("newcomer", kind="order")
    game.player("connect", "newcomer")
    game.player("spill")
    select("newcomer", archive=True)
    select("newcomer", ranking=True)
    for day in (868, 655, 412):
        select("newcomer", unlock=day)
        select("newcomer", replay=day)
    select("newcomer", unlock=0)
    select("newcomer", day=True)
    select("newcomer", trial=True)
    select("momo", warning=True)
    select("newcomer", offense=True)
    if expiring:
        for _ in range(game.remaining - 1):
            game.advance()
    assert game.node == "G4b"
    return game


def play(browser, base, folder, outcome, out):
    save = folder / ("d" * 32 + ".json")
    save.write_text(json.dumps([0, at_door(outcome == "F1").save()]))
    p = browser.new_page(viewport={"width": 1080, "height": 720})
    p.add_init_script("sessionStorage.setItem('glory','d'.repeat(32))")
    p.set_default_timeout(240000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.name))
    p.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
    p.goto(base + "/glory/", wait_until="commit")
    p.wait_for_selector("#veil button:enabled")
    p.keyboard.press("e")

    def read():
        return Game.restore(json.loads(save.read_text())[1])

    if outcome != "F1":
        p.wait_for_selector("#scene .door-key")
        p.wait_for_timeout(650)
        assert read().node == "G4b"
        p.keyboard.press("e")
        p.wait_for_selector("#scene", state="hidden")
        assert read().node == "G1" and read().knocks == 1
        p.wait_for_selector(".glory-radar")
        print(outcome, "running", flush=True)
        if outcome == "W1":
            p.keyboard.down("w")

            def reach():
                p.wait_for_function(
                    "document.querySelector('.aim')?.textContent==='[ E ]'"
                )

            reach()
            p.keyboard.up("w")
            p.keyboard.press("e")
            p.wait_for_selector(".glory-radar", state="hidden")
            for _ in range(3):
                reach()
                p.keyboard.press("e")
                p.wait_for_function(
                    "document.querySelector('.aim')?.textContent!=='[ E ]'"
                )
            p.wait_for_selector("main.last .door-key")
            p.keyboard.press("e")
    p.wait_for_selector("#veil:not([hidden])", timeout=480000)
    g = read()
    assert not errors and g.kicks == 1 and not g.gone, errors
    if outcome == "F1":
        assert g.node == "F1" and g.reason == "expired" and g.knocks == 0
    elif outcome == "F2":
        assert g.node == "F2"
    else:
        assert g.node == "G8" and g.route == "caught"
    p.wait_for_timeout(1400)
    p.screenshot(path=str(out / (outcome + ".png")))
    print("OK", outcome, g.tick, g.node, g.reason, g.route, flush=True)
    p.close()


if __name__ == "__main__":
    with service() as (base, folder), sync_playwright() as pw:
        browser = launch(pw)
        for outcome in sys.argv[2:] or ["F1", "F2", "W1"]:
            play(browser, base, folder, outcome, Path(sys.argv[1]))
        browser.close()
