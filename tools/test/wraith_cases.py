"""G0 02. Run from Momo root with python3 -B tools/test/wraith_cases.py OUTPUT --seed 77.

Uses the private offline room launcher. Tower rows use the paused local scene,
a fixed simulation step and separately measured rAF/render submission times.
Outside uses the main game, real local story receipts and the browser clock.
"""
import argparse
import base64
import json
import os
import platform
import statistics
import sys
from hashlib import sha256
from importlib.metadata import version
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "playtest" / "real"))
from room import room  # noqa: E402

CASES = ("stairs", "room314", "door", "outside")


def fingerprints():
    root = HERE.parents[1]
    assets = root / "Motions/site/models/wraith-v2"
    paths = [HERE / "wraith_cases.js", Path(__file__).resolve(), root / "site/dev/tongzilou.html",
             root / "site/js/behind.js", root / "site/js/outside.js", root / "site/js/tower-hunt.js",
             root / "Motions/site/motions/wraith.js", *sorted(assets.iterdir()),
             *sorted((assets.parent / "pursuer").glob("*.js")),
             *sorted((assets.parents[1] / "motions").glob("*.js")),
             *sorted((root / "site/js/games/vr").glob("tongzilou-*.js"))]
    return {str(p.relative_to(root)): sha256(p.read_bytes()).hexdigest() for p in paths if p.is_file()}


def inject(route):
    # Only the isolated page receives instrumentation. No production debug API.
    response = route.fetch()
    source = response.text()
    if "tongzilou.html" in route.request.url:
        mark = "window.tongzilouLab = {"
        assert source.count(mark) == 1
        source = source.replace(mark, "g0.tower = {state,monsterRig,stepSimulation,renderFrame,renderer,backstageSystem};" + mark)
        a = source.index("function relocateWraithFrom314AntiCamp")
        b = source.index("function ensure314ExitEscapePath", a)
        body = source[a:b]
        assert body.count("Math.random()") == 3
        body = body.replace("Math.random()", "g0.roll()").replace("state.directorAi.relocationCount += 1;",
            "state.directorAi.relocationCount += 1; g0.land(m,state.directorAi.lastRelocationTag);")
        source = source[:a] + body + source[b:]
    elif "/behind.js" in route.request.url:
        mark = "renderer.render(scene, camera);"
        assert source.count(mark) == 1
        source = source.replace(mark, mark + "if(canvas.isConnected) g0.draw(rig,light,rush,loom,clock,renderer);")
    else:
        mark = "WW.outside = {"
        assert source.count(mark) == 1
        source = source.replace(mark, "g0.outside();" + mark)
    route.fulfill(response=response, body=source)


def outside(page, base):
    page.goto(base + "/?dev&nowarm=1&at=removed", wait_until="domcontentloaded")
    page.mouse.click(12, 12)
    offset = 0
    for n, node in enumerate(("flood", "stare", "stare"), 1):
        page.wait_for_function("""n=>window.WW?.story?.current?.away && WW.story.current.kick.times===n""", arg=n)
        assert page.evaluate("WW.story.current.grace") == (30, 15, 8)[n - 1]
        if n < 3:
            page.wait_for_function("""n=>g0.events.some(e=>e.type==='sfx' && e.name==='pound_heavy' &&
                e.n===n && performance.now()>=e.scheduledMs)""", arg=n, timeout=32000)
        else:
            page.wait_for_function("g0.draws.some(d=>d.light>.12)")
        with page.expect_response("**/return") as receipt:
            page.locator("#outside .bo-re").click()
        assert receipt.value.ok
        page.evaluate("n=>g0.event('receipt',{n})", n)
        page.wait_for_function("""([n,node])=>WW.story.current.node===node && WW.story.current.kick.times===n &&
            !WW.story.current.away && !document.querySelector('#outside')""", arg=[n, node])
        page.evaluate("([n,node])=>g0.event('returned',{n,node})", [n, node])
        # As in outside_return_test, advance only the offline unanswered greetings.
        for seconds in ([30, 25, 25] if n == 1 else [25] if n == 2 else []):
            offset += seconds + 1
            page.set_extra_http_headers({"x-playtest-seconds": str(offset)})
            page.evaluate("""async offset=>{
                g0.event('timeout',{offset});
                await WW.api.story('/timeout');
                await WW.story.refresh();
            }""", offset)
    page.wait_for_timeout(300)
    assert page.evaluate("!g0.events.some(e=>e.name==='kick_shriek') && !document.querySelector('#outside')")


def record(page, base, name, hz, seed, rolls, paced):
    page.add_init_script(path=HERE / "wraith_cases.js")
    page.set_default_timeout(180000)
    if name == "outside":
        page.route("**/outside.js*", inject, times=1)
        page.route("**/behind.js*", inject, times=1)
        outside(page, base)
    else:
        page.route("**/dev/tongzilou.html?*", inject, times=1)
        page.goto(f"{base}/dev/tongzilou.html?dev&paused=1&exited=&seed={seed}&room=0411",
                  wait_until="domcontentloaded")
        page.wait_for_function("!!window.tongzilouLab")
        page.mouse.click(12, 12)
        page.evaluate("async()=>{await tongzilouLab.whenAssetsReady()}")
        print("Assets ready", name, hz, flush=True)
        page.evaluate("args=>g0.run(args)", dict(hz=hz, name=name, rolls=rolls, paced=paced))
    return page.evaluate("""() => {
      const {rows,events,draws,landings,rolls,warm,start,device} = g0;
      return {rows,events,draws,landings,rolls,warm,start,device};
    }""")


def validate(name, data):
    rows = data["rows"]
    assert rows and all(r["frame"] == i for i, r in enumerate(rows, 1))
    if name == "outside":
        assert sum(e["type"] == "reenter" and e["trusted"] for e in data["events"]) == 3
        assert any(d["light"] > .12 and "head" in d["bones"] for d in data["draws"])
        assert [e["node"] for e in data["events"] if e["type"] == "returned"] == ["flood", "stare", "stare"]
        return
    assert all(r["updateMs"] <= r["steppedMs"] and
               (r["submitMs"] is None or r["steppedMs"] <= r["submitMs"]) for r in rows)
    times = [t for t, _ in data["warm"]["times"]] + [r["simTime"] for r in rows]
    assert all(a < b for a, b in zip(times, times[1:]))
    assert any(r["bones"] and "head" in r["bones"] for r in rows)
    if name == "stairs":
        assert any(r["monster"]["onStairs"] for r in rows) and any(r["player"]["floor"] == 4 for r in rows)
    if name == "room314":
        assert len(data["landings"]) == 1 and any(r["safe"] for r in rows) and not rows[-1]["safe"]
        assert rows[-1]["monster"]["mode"] == "chase"
    if name == "door":
        assert .45 < rows[int(data["hz"] * .8) - 1]["pushed"] < .55
        assert rows[int(data["hz"] * 1.2) - 1]["pushed"] == 0
        assert rows[-1]["slammed"] and rows[-1]["player"]["zone"] == "target_room"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--case", choices=CASES, action="append")
    parser.add_argument("--seed", type=int, default=77)
    parser.add_argument("--paced", action="store_true", help="render every step on rAF instead of saving transition PNGs")
    parser.add_argument("--replay", type=Path, help="directory holding room314-60.json for the same seed")
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    before = fingerprints()
    for key in ("MOMO_LIVE_TEST", "MOMO_AUDIT_TRACE"):
        os.environ.pop(key, None)
    errors = []
    with room() as initial:
        browser = initial.context.browser
        base = initial.evaluate("location.origin")
        initial.close()
        for name in args.case or CASES:
            ref = None
            if name == "room314" and args.replay:
                ref = json.loads((args.replay / "room314-60.json").read_text())
                assert ref["seed"] == args.seed
            for hz in ([None] if name == "outside" else [60, 20]):
                path = args.output / (name + (f"-{hz}" if hz else "") + ".json")
                print("Recording", path.name, flush=True)
                page = browser.new_page(viewport=dict(width=1240, height=776), locale="zh-CN")
                js_errors = []
                page.on("pageerror", lambda e: js_errors.append(type(e).__name__))
                try:
                    data = record(page, base, name, hz, args.seed, ref and ref["rolls"], args.paced)
                    data.update(name=name, seed=args.seed if hz else None, hz=hz, sha256=before,
                                browser=browser.version, playwright=version("playwright"), system=platform.platform(),
                                pageErrors=js_errors, replay=ref is not None)
                    rows = data["rows"]
                    displayed = [r["rafMs"] for r in rows if r["rafMs"] is not None]
                    intervals = [b - a for a, b in zip(displayed, displayed[1:])]
                    data["paced"] = not hz or args.paced
                    if data["paced"]:
                        data["medianRafDeltaMs"] = statistics.median(intervals)
                    for pic in page.evaluate("g0.pictures"):
                        target = path.with_name(f"{path.stem}-{pic['frame']:04}.png")
                        target.write_bytes(base64.b64decode(pic["png"].split(",")[1]))
                        rows[pic["frame"] - 1]["picture"] = target.name
                    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
                    print(len(rows), "steps,", len(displayed), "draw samples", flush=True)
                    assert all(dt > 0 for dt in intervals) and not js_errors
                    validate(name, data)
                    if name == "room314":
                        if ref:
                            for k in ("floor", "x", "y", "z", "lastRelocationTag"):
                                assert data["landings"][0][k] == ref["landings"][0][k]
                        else:
                            ref = data
                except AssertionError:
                    errors.append(path.name)
                    print("Trace failed validation", path.name, flush=True)
                finally:
                    page.close()
    if before != fingerprints():
        raise RuntimeError("采集期间测试脚本、游戏脚本或资产变动，请在固定副本重跑")
    if errors:
        raise AssertionError(errors)


if __name__ == "__main__":
    main()
