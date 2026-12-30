"""检查追逐者可见蒙皮对地面、水房三根门柱的穿入，以及两前臂和双手对衣身的穿入。

默认跑 60 Hz 全部场景。可用 --hz 20 --cases left right 单测水房。
只检查仿真帧的蒙皮顶点，衣身交叠按两条正交射线和最近三角面判定。
不测帧间扫掠、所有网格对、镜头遮挡或音轨。
"""

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server

CASES = ("left", "right", "guard", "rush", "miss", "stagger", "fall")
LIMIT = .020  # docs/wraith/acceptance.md 的接触面上限，另须检查可见穿模。


def observe(route):
    response = route.fetch()
    body = response.text()
    for anchor, extra in [
        # 取到真实抓获帧后停止。特写会接管画布，单独由 wraith_chase_test 检查。
        ("const m=await herFace;", "await new Promise(()=>{});"),
        ("window.tongzilouLab = {", "window.traceRig={state,monsterRig,stepSimulation,THREE};"),
        ("wg.add(pierCenter, pierL, pierR, lintelL, lintelR);", "(window.piers??={})[floor]=[pierCenter,pierL,pierR];"),
    ]:
        assert body.count(anchor) == 1
        body = body.replace(anchor, extra + anchor)
    draw = "function renderFrame() {"
    assert body.count(draw) == 1
    route.fulfill(response=response, body=body.replace(draw, draw + "return;"))


def check(case, rows):
    errors = []
    ids = [r["id"] for r in rows]
    if case in ("left", "right"):
        assert "doorway_half_face" in ids and "wraith_reach" in ids
        assert "sidle" in ids[ids.index("wraith_reach"):], "未从门边转出"
    elif case == "guard":
        assert "heel_peek" in ids and any(r["offer"] > .9 for r in rows)
        assert rows[-1]["root"] != rows[ids.index("heel_peek")]["root"], "未从守位重新起步"
    else:
        assert "blackout_blink_lunge" in ids
        if case == "rush":
            assert "rush" in ids and rows[-1]["caught"]
        else:
            results = {r["outcome"] for r in rows if r.get("outcome")}
            assert case in results, (case, results)
            palm = sum(r["contacts"].count("palmR") for r in rows)
            assert palm == int(case == "fall"), (case, palm)

    for act in dict.fromkeys(ids):
        frames = [r for r in rows if r["id"] == act]
        print(act, len(frames), "帧")
        for kind in sorted({k for r in frames for k in r["hits"]}):
            peak = max(frames, key=lambda r: r["hits"].get(kind, {}).get("d", 0))
            hit = peak["hits"][kind]
            if hit["d"] > LIMIT:
                errors.append((case, kind, peak["i"], hit["d"]))
            print(" ", kind, round(hit["d"] * 1000, 2), "mm", peak["i"], hit["bone"], hit["j"])
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dst", type=Path, nargs="?")
    parser.add_argument("--hz", type=int, choices=(20, 60), default=60)
    parser.add_argument("--cases", nargs="+", choices=CASES, default=CASES)
    args = parser.parse_args()
    if args.dst:
        args.dst.mkdir(exist_ok=True, parents=True)
    errors = []
    script = Path(__file__).with_name("wraith_clearance.js").read_text()
    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        for case in args.cases:
            page = browser.new_page(viewport={"width": 1152, "height": 648})
            page.set_default_timeout(180000)
            page.route("**/dev/tongzilou.html?*", observe)
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            side = {"left": 1, "right": -1}.get(case, 0)
            print(case, args.hz)
            page.goto(base + "/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0505")
            page.wait_for_function("!!window.tongzilouLab")
            rows = page.evaluate(script, dict(hz=args.hz, side=side, scenario="door" if side else case))
            page.close()
            if args.dst:
                (args.dst / f"{case}-{args.hz}.json").write_text(json.dumps(rows, allow_nan=False))
            errors.extend(check(case, rows))
        browser.close()
    assert not errors, errors


if __name__ == "__main__":
    main()
