"""A local, bounded, staggered verification run. No model calls, no mainline saves."""

import argparse
import datetime as dt
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
PY = [sys.executable, "-B"]
HOURS = 3600


def checks(out):
    actions = PY + ["tools/test/glory_scene_test.py", str(out)]
    return [
        [
            ("Monet", "story", PY + ["-m", "monet", "check", "scripts/glory"]),
            (
                "Monet",
                "story_tests",
                PY + ["-m", "pytest", "-q", "tests/test_glory_if.py"],
            ),
            (".", "http", PY + ["tools/test/glory_contract_test.py"]),
        ],
        [
            (".", "web", PY + ["tools/test/glory_web_test.py", str(out)]),
            (".", "reconnect", actions + ["kicked"]),
        ],
        [
            ("Mogents", "agents", PY + ["-m", "pytest", "-q", "tests/test_glory.py"]),
            (
                "Mogents",
                "bench",
                PY + ["-m", "experiments.glory.bench", "--games", "24"],
            ),
        ],
        [
            (
                "Motions",
                "models",
                PY + ["tools/glory_residents.py", "--site", "site", "--out", str(out)],
            )
        ],
        [
            (
                "Motions",
                "rooms",
                PY + ["tools/glory_rooms.py", "--out", str(out), "--width", "1024"],
            )
        ],
        [
            (".", "doors", actions + ["home", "27", "xiaoman", "night", "kicked"]),
            (
                "Motions",
                "hall",
                PY + ["tools/glory_hall.py", "--width", "1024", "--out", str(out)],
            ),
        ],
        [
            (".", "endings", actions + ["meeting", "hunt", "lose"]),
            (".", "full", PY + ["tools/test/glory_full_test.py", str(out)]),
        ],
        [
            (".", "http", PY + ["tools/test/glory_contract_test.py"]),
            (
                "Monet",
                "story_tests",
                PY + ["-m", "pytest", "-q", "tests/test_glory_if.py"],
            ),
            (".", "web", PY + ["tools/test/glory_web_test.py", str(out)]),
            (".", "scenes", actions),
        ],
    ]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--start", type=float, required=True)
    args = parser.parse_args()
    base = args.out.resolve()
    base.mkdir(exist_ok=True, parents=True)
    end = args.start + 8 * HOURS
    ledger_path = base / "checks.jsonl"
    completed = (
        {
            (r["phase"], r["test"])
            for r in (json.loads(line) for line in ledger_path.read_text().splitlines())
        }
        if ledger_path.exists()
        else set()
    )
    for index in range(8):
        # Reserve the final half hour for examining the last results.
        when = args.start + index * HOURS
        while time.time() < when:
            time.sleep(min(600, max(0, when - time.time())))
        if time.time() >= end:
            break
        out = base / f"phase-{index + 1}"
        out.mkdir(exist_ok=True)
        for cwd, name, command in checks(out)[index]:
            if (index + 1, name) in completed:
                continue
            with tempfile.TemporaryDirectory() as state:
                env = dict(
                    os.environ,
                    MOMO_STATE=state,
                    GLORY_MODE="local",
                    MOMO_LIVE_TEST="0",
                    PYTHONPATH=str(ROOT / "Monet"),
                )
                start = time.time()
                with (out / (name + ".log")).open("w") as stream:
                    try:
                        r = subprocess.run(
                            command,
                            cwd=ROOT / cwd,
                            env=env,
                            stdout=stream,
                            stderr=subprocess.STDOUT,
                            timeout=900,
                        )
                        status = r.returncode
                    except subprocess.TimeoutExpired:
                        status = "timeout"
                result = dict(
                    phase=index + 1,
                    test=name,
                    exit=status,
                    start=dt.datetime.fromtimestamp(start).isoformat(),
                    seconds=round(time.time() - start, 1),
                )
                with (base / "checks.jsonl").open("a") as ledger:
                    print(json.dumps(result), file=ledger)
                print(result, flush=True)


if __name__ == "__main__":
    main()
