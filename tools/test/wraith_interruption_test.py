"""撑地中途转进水房。检查同一步里掌根松开、双脚收回、没有补响或提前死亡。"""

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
    for side in ("footL", "footR"):
        gaps = [min(v[1] for v in r["points"][side]) - r["monster"][1] for r in rest]
        assert min(gaps) >= -0.002 and abs(gaps[-1]) <= 0.02, (stop, side, gaps)
        print(hz, stop, side, "minimum gap mm", round(min(gaps) * 1000, 2))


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
    assert before == snapshot(args.source)
