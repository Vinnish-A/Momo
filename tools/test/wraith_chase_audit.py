"""核对同一次六段走廊取证，输出浏览器实测间隔。python3 -B tools/test/wraith_chase_audit.py /tmp/first-pass"""

import argparse
import json
import math
from pathlib import Path
from statistics import mean, median

from wraith_chase_test import source_path


def check_contacts(rows, events):
    hits, holds = [], []
    for r in rows:
        parts = []
        for contact in r["contact"]:
            assert contact["instance"] == r["instance"] and contact["action"] == r["action"]
            part = contact["part"]
            assert part not in parts
            assert any(math.dist(v, contact["point"]) < 2e-6 for v in r["points"][part])
            parts.append(part)
            hits.append([r["frame"], part])
        samples = [e["key"] for e in events if e["frame"] == r["frame"]
                   and e.get("key", "").startswith(("step_barefoot_", "steps_barefoot_"))]
        assert len(samples) == (0 if r["caught"] else len(parts)), (r["frame"], parts, samples)
    assert {k for _,k in hits} >= {"footL", "footR"}
    for part in ("footL", "footR", "palmR"):
        segment = []

        def finish(interrupted=None):
            if not segment:
                return
            first = segment[0]["points"][part]
            i = min(range(len(first)), key=lambda i: first[i][1])
            x, _, z = first[i]
            drift = max(math.hypot(r["points"][part][i][0]-x, r["points"][part][i][2]-z)
                        for r in segment)
            gaps = [min(v[1] for v in r["points"][part]) - r["monster"][1] for r in segment]
            holds.append(dict(part=part, first=segment[0]["frame"], last=segment[-1]["frame"],
                              drift=drift, low=min(gaps), high=max(gaps), interrupted=interrupted))
            segment.clear()

        for r in rows:
            active = r["bracing"] if part=="palmR" else part[-1] in (r["support"] or [])
            if segment:
                if math.dist(r["monster"], segment[-1]["monster"]) > 1:
                    finish("relocation")
                elif not active:
                    finish("stun" if r["stun"] > 0 else None)
            if active:
                segment.append(r)
        finish("caught" if rows[-1]["caught"] else "endOfRun")
    return dict(hits=hits, supports=holds)



def verify_run(data, version):
    spec = data["spec"]
    hz = spec["hz"]
    rows = data["frames"]
    warm = data["warmup"]
    assert not data["errors"]
    candidate = "/motions/models/pursuer/model.js" in data["loaded"]
    assert len(warm) == 422
    assert all(r["simTime"] == (i + 1) / 60 for i, r in enumerate(warm))
    for i, r in enumerate(rows):
        assert i == r["frame"]
        assert abs(r["simTime"] - 422 / 60 - (i + 1) / hz) < 1e-8
        assert r["updateMs"] <= r["updateEndMs"]
        if spec["render"]:
            assert r["updateEndMs"] <= r["renderEndMs"]
            assert r["rafMs"] == data["raf"][r["raf"]]
        else:
            assert r["rafMs"] is None and r["raf"] is None
        assert r["floor"] == r["monsterFloor"] == 4
        assert len(r["bones"]) == 63
        assert all(math.isfinite(x) for pt in r["bones"].values() for x in pt)
        if candidate:
            assert isinstance(r["contact"], list) and r["points"]
        else:
            assert r["contact"] is None
        delta = [r["monster"][j] - r["pos"][j] for j in (0, 2)]
        assert math.isclose(r["distance"], math.hypot(*delta))
    times = warm + rows
    assert all(a["updateMs"] <= b["updateMs"] for a, b in zip(times, times[1:]))
    if spec["render"]:
        assert all(a["rafMs"] < b["rafMs"] and a["raf"] < b["raf"] for a, b in zip(rows, rows[1:]))
        assert all(e["frame"] < 0 or e["raf"] >= rows[e["frame"]]["raf"] for e in data["events"])
    assert data["setup"]["monster"]["x"] - data["setup"]["pos"]["x"] == spec.get("distance", 13) * spec["direction"]
    for url, digest in data["loaded"].items():
        path = source_path(url)
        assert version["sha256"][path] == digest, path

    gaps = [b["rafMs"] - a["rafMs"] for a, b in zip(rows, rows[1:])] if spec["render"] else []
    events = {
        event: next((e["raf"] for e in data["events"] if e.get("key") == event or e["type"] == event), None)
        for event in ("kick_shriek", "faceDraw", "black", "deathPage")
    }
    if rows[-1]["caught"]:
        # 分拍版先抓住人，最后扑近时重击和尖啸一起到。旧取证的尖啸在特写首帧。
        start = events["faceDraw"]
        samples = [(e["raf"], e["key"]) for e in data["events"] if e["type"] == "sampleScheduled"]
        if (start, "ib_walkout_pan_steps") in samples:
            assert start < events["kick_shriek"] < events["black"]
            assert (events["kick_shriek"], "thump_low") in samples
            assert any(e["type"] == "faceDraw" and e["raf"] == events["kick_shriek"] for e in data["events"])
        else:
            assert events["kick_shriek"] == start
        if spec["render"]:
            assert events["faceDraw"] == rows[-1]["raf"]
        assert events["faceDraw"] < events["black"] < events["deathPage"]
        assert sum(e.get("key") == "kick_shriek" for e in data["events"]) == 1
    else:
        assert all(e is None for e in events.values())
    decision = next(r for r in rows if r["caught"] or r["stun"] > 0)
    return dict(
        wait=spec["wait"],
        frameCount=len(rows),
        decisionFrame=decision["frame"],
        decisionDistance=decision["distance"],
        closest=min(r["distance"] for r in rows),
        rendered=spec["render"],
        contacts=check_contacts(rows, data["events"]) if candidate else None,
        effectiveHz=1000 / mean(gaps) if gaps else None,
        medianMs=median(gaps) if gaps else None,
        p95Ms=sorted(gaps)[math.ceil(len(gaps) * 0.95) - 1] if gaps else None,
        maxMs=max(gaps) if gaps else None,
        abovePeriodPlus1Ms=sum(t > 1000 / hz + 1 for t in gaps) if gaps else None,
        eventsRaf=events,
    )


def verify_pair(early, late, expected_catch):
    wait = early["spec"]["wait"]
    assert wait + 1 == late["spec"]["wait"]
    assert not early["frames"][-1]["caught"] and late["frames"][-1]["caught"] == expected_catch
    diff = []
    for i, (a, b) in enumerate(zip(early["frames"], late["frames"])):
        if i < wait:
            for key in ("monster", "pos", "action", "lamps", "bones"):
                assert a[key] == b[key], (i, key)
        if a["input"] != b["input"]:
            diff.append(i)
    assert diff == [wait], diff


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    folder = parser.parse_args().out

    def load(name):
        return json.loads((folder / f"{name}.json").read_text())

    version = load("before")
    assert version == load("after")
    summary = load("summary")
    far = set(summary) == {"60-direct", "20-direct"} and load("60-direct")["spec"].get("distance") == 17
    assert len({item["run"] for item in summary.values()}) == (2 if far else 6)
    results = {}
    devices = set()
    seeds = set()
    for hz in (60, 20):
        cases = {}
        for name in (("direct",) if far else ("direct", "escape", "late")):
            tag = f"{hz}-{name}"
            data = cases[name] = load(tag)
            assert data["run"] == summary[tag]["run"] and data["spec"]["hz"] == hz
            devices.add(tuple(str(data["device"][k]) for k in ("renderer", "viewport", "buffer", "dpr")))
            seeds.add((data["spec"]["seed"], data["spec"]["direction"]))
            result = results[tag] = verify_run(data, version)
            print(tag, {k:v for k,v in result.items() if k!="contacts"})
        assert cases["direct"]["frames"][-1]["caught"]
        if far:
            assert data["spec"]["distance"] == 17
            assert [k for _, k in result["contacts"]["hits"]].count("palmR") == 1
            continue
        history = data["spec"].get("g0") or data["spec"].get("rc10")
        older_input = history and "/motions/models/pursuer/model.js" in data["loaded"]
        verify_pair(cases["escape"], cases["late"], not older_input)
    assert len(devices) == len(seeds) == 1
    (folder / "timing.json").write_text(json.dumps(results, indent=2) + "\n")
    for tag, result in results.items():
        if result["contacts"] is None:
            continue
        for section in result["contacts"]["supports"]:
            assert section["drift"] <= .02 and section["low"] >= -.02 and section["high"] <= .02, (tag, section)
            if section["first"] == section["last"]:
                # 低帧率可能刚好在踏下后熄灯换位或判死。保留该帧，不能据此签收稳定支撑。
                assert section["interrupted"], (tag, section)
                print(tag, "单帧中断，稳定支撑未验", section)
        for part in (("footL", "footR", "palmR") if far else ("footL", "footR")):
            assert any(seg["part"] == part and seg["last"] > seg["first"]
                       for seg in result["contacts"]["supports"]), (tag, part)


if __name__ == "__main__":
    main()
