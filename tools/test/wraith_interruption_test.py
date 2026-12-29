"""跳步或撑地中途转进水房。检查同一步里掌根松开、双脚收回、没有补响或提前死亡。"""

import argparse
import json
from pathlib import Path

from wraith_chase_test import (
    REPO_ROOT,
    lab_browser,
    replay,
    run_live_server,
    snapshot,
    sync_playwright,
)


def verify(rows, hz):
    stop = next(r["frame"] for r in rows if r["stun"] > 0)
    assert rows[stop - 1]["bracing"]
    assert not any(r["caught"] or r["bracing"] for r in rows[stop:])
    palms = [r["frame"] for r in rows for h in r["contact"] if h["part"] == "palmR"]
    assert len(palms) == 1 and palms[0] < stop, palms
    rest = rows[stop : stop + hz // 2]
    assert len(rest) == hz // 2
    # 掌根松开后不能两只脚都停在空中。
    for r in rest:
        gap = min(p[1] for side in ("footL", "footR") for p in r["points"][side]) - r["monster"][1]
        assert gap <= .02, (r["frame"], gap)
    for side in ("footL", "footR"):
        gaps = [min(v[1] for v in r["points"][side]) - r["monster"][1] for r in rest]
        assert min(gaps) >= -0.002 and abs(gaps[-1]) <= 0.02, (stop, side, gaps)
        if side == "footR":
            # 右脚曾经向侧面擦地六厘米，收步后也没有第二次接触。
            peak = max(range(len(gaps)), key=gaps.__getitem__)
            assert gaps[peak] > .028
            assert sum(h["part"] == side for r in rest[peak:] for h in r["contact"]) == 1
        print(hz, stop, side, "minimum gap mm", round(min(gaps) * 1000, 2))


def verify_skip(rows, hz, retreat=True):
    stop = next(i for i, r in enumerate(rows) if r["stun"] > 0)
    if retreat:
        assert rows[stop-1]["action"] == "step_hop"
    else:
        assert all(r["action"] != "step_hop" for r in rows)
    restart = next(i for i in range(stop, len(rows)) if rows[i]["action"] != "dead_stillness")
    assert not any(r["caught"] for r in rows)
    floor = [min(p[1] for foot in ("footL", "footR") for p in r["points"][foot])
             - r["monster"][1] for r in rows[stop-1:restart]]
    # 空中刹住仍须落地。不能等另一脚先落下，自己悬在空中好几帧。
    assert min(floor) >= -.002
    assert max(floor[1+round(.1*hz):]) <= .02
    for a, b in zip(floor, floor[1:]):
        assert a <= .02 or b < a-.001, (stop, floor)
    assert not any(h["part"].startswith("foot") for h in rows[restart]["contact"])
    print(hz, "跳步刹停" if retreat else "快走刹停", stop, "再起步", restart)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--source", type=Path, default=REPO_ROOT)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    before = snapshot(args.source)
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        for hz, wait in [(60, 178), (60, 183), (20, 60), (20, 61)]:
            spec = dict(
                g0=False,
                rc10=False,
                distance=17,
                seed=77,
                direction=1,
                render=False,
                hz=hz,
                wait=wait,
            )
            dest = args.out / f"{hz}-{wait}.json"
            replay(browser, base, spec, dest, before)
            verify(json.loads(dest.read_text())["frames"], hz)
        for hz, wait in [(60, 37), (60, 41), (20, 11), (20, 12)]:
            spec = dict(g0=False, rc10=False, distance=13, seed=77, direction=1,
                        render=False, hz=hz, wait=wait)
            dest = args.out / f"skip-{hz}-{wait}.json"
            replay(browser, base, spec, dest, before)
            verify_skip(json.loads(dest.read_text())["frames"], hz, False)
            spec.update(distance=8, retreat=True)
            dest = args.out / f"retreat-{hz}-{wait}.json"
            replay(browser, base, spec, dest, before)
            verify_skip(json.loads(dest.read_text())["frames"], hz)
    assert before == snapshot(args.source)
