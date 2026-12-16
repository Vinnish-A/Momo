"""No external calls. Run the offline app only in a child process."""

import asyncio
from collections import Counter
import json
import os
from pathlib import Path
import subprocess
import sys

import fuzz
import synonyms


def test_cases():
    matrix = list(synonyms.cases())
    assert len(matrix) == len(set(matrix)) == 960
    assert set(Counter((goal, t) for goal, _, t, _ in matrix).values()) == {10}
    assert sum(allowed for *_, allowed in matrix) == 780


def test_gate():
    yes = dict(allowed=1, hit=1, review=1, errors=0)
    miss = dict(yes, hit=0)
    expired = dict(miss, allowed=0)
    assert synonyms.passed([yes] * 19 + [miss, expired])
    assert not synonyms.passed([yes] * 18 + [miss] * 2 + [expired] * 100)
    assert not synonyms.passed([yes, dict(expired, hit=1)])
    assert not synonyms.passed([dict(yes, errors=1)])


def test_minimal_ordered_repro():
    async def fails(steps):
        return "断线" in steps and "重连" in steps[steps.index("断线") :]

    trace = ["等待", "重连", "断线", "断线", "灰字", "重连", "存档"]
    assert asyncio.run(fuzz.minimize(trace, fails)) == ["断线", "重连"]


def test_repeatable(tmp_path):
    def play(out):
        subprocess.run(
            [
                sys.executable,
                "-B",
                fuzz.__file__,
                "--offline-only",
                "--games",
                "3",
                "--workers",
                "1",
                "--out",
                str(out),
            ],
            check=True,
            timeout=60,
        )
        return json.loads((out / "offline.json").read_text())

    first = play(tmp_path / "a")
    assert first == play(tmp_path / "b")
    assert sum(first["ending"].values()) == first["ops"]["结算"] == 3


def test_no_credit_from_setup(tmp_path):
    # The benchmark may add evidence or advance time, never the expected outcome.
    subprocess.run(
        [
            sys.executable,
            "-B",
            "-c",
            """
import synonyms
from mogents.monet_contract import Room
for i,(goal,_,t,allowed) in enumerate(synonyms.cases()):
    if i%30>=3:
        continue
    room=Room("control"+str(i))
    fixture=synonyms.scene(room,goal,t)
    next(fixture)
    assert not synonyms.counted(room,goal),(goal,t)
    list(fixture)
    assert not synonyms.counted(room,goal),(goal,t)
""",
        ],
        env={**os.environ, "MOMO_STATE": str(tmp_path)},
        cwd=Path(__file__).parent,
        check=True,
        timeout=60,
    )
