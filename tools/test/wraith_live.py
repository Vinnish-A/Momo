"""G0 未暂停的原速声画。python3 -B tools/test/wraith_live.py OUTPUT [--case outside] [--seed 77]"""

import argparse
from bisect import bisect_left
from hashlib import sha256
import json
import os
from pathlib import Path
import platform
import time
import uuid

from wraith_cases import CASES, HERE, fingerprints, inject, outside, room
from wraith_record import make_movie, save


def tower(page, base, name, seed, rolls):
    page.route("**/dev/tongzilou.html?*", inject, times=1)
    page.goto(
        f"{base}/dev/tongzilou.html?dev&exited=&seed={seed}&room=0411", wait_until="domcontentloaded"
    )
    page.wait_for_function("!!window.tongzilouLab")
    page.mouse.click(12, 12)
    page.evaluate("""async()=>{
      const l=tongzilouLab;
      await l.whenAssetsReady();
      l.submitKeypadCode(l.getState().keypadCode);
      l.setPose({floor:1,x:-14,y:0,z:0,yaw:-Math.PI/2,pitch:0,zone:'corridor'});
    }""")
    page.wait_for_function(
        "tongzilouLab.getState().monster.mode==='chase' && tongzilouLab.getState().firstLight===null"
    )
    page.evaluate("async()=>{await captureAudio(tongzilouLab.foley.ctx)}")
    print(name, "ready", flush=True)
    page.evaluate("([name,rolls])=>towerFeed(name,rolls)", [name, rolls])
    keyboard = page.keyboard

    def until(expr):
        page.wait_for_function(
            f"()=>{{const s=g0.tower.state,rt=g0.tower.backstageSystem.rt;return {expr}}}", timeout=100000
        )

    if name == "stairs":
        # 东梯朝向 +X。W 进平台，D 横穿平台，S 倒退上楼，看她追上来。
        keyboard.down("Shift")
        for key, goal in [
            ("w", "s.px>=23"),
            ("d", "s.pz>=.9"),
            ("s", "s.floor===4&&s.zone==='corridor'&&s.px<17.8"),
        ]:
            keyboard.down(key)
            until(goal)
            keyboard.up(key)
        keyboard.up("Shift")
        until("g0.rows.some(r=>r.action==='stair_crawl')")
        page.wait_for_timeout(1200)
    elif name == "room314":
        keyboard.down("w")
        until("s.sheltered314&&s.pz>2.3")
        keyboard.up("w")
        page.wait_for_timeout(650)
        keyboard.down("s")
        until("!s.sheltered314&&s.pz<1")
        keyboard.up("s")
        until("s.monster.mode==='chase'&&g0.landings.length===1")
    else:
        keyboard.down("e")
        until("rt.trueDoorPushProgress>.3")
        keyboard.up("e")
        until("rt.trueDoorPushProgress===0&&!rt.entrySlammed")
        page.wait_for_timeout(250)
        keyboard.down("e")
        until("rt.entrySlammed")
        keyboard.up("e")
    page.wait_for_timeout(550)


def capture(page, base, name, seed, rolls, folder):
    errors = []
    page.set_default_timeout(180000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(path=HERE / "wraith_cases.js")
    page.add_init_script(path=HERE / "wraith_live.js")
    session = page.context.new_cdp_session(page)
    screen = []

    def frame(item):
        screen.append((item["metadata"]["timestamp"] * 1000, time.monotonic() * 1000, item["data"]))
        session.send("Page.screencastFrameAck", {"sessionId": item["sessionId"]})

    session.on("Page.screencastFrame", frame)
    session.send("Page.startScreencast", {"format": "jpeg", "quality": 91, "everyNthFrame": 1})
    if name == "outside":
        for pattern in ("**/outside.js*", "**/behind.js*"):
            page.route(pattern, inject, times=1)
        outside(page, base)
        page.evaluate("async()=>{await window.liveMix}")
        page.wait_for_timeout(600)
    else:
        tower(page, base, name, seed, rolls)
    session.send("Page.stopScreencast")
    # CDP timestamps use the host wall clock. Retain them for diagnosis, use a
    # monotonic receipt clock for cross-process alignment even across NTP jumps.
    clock = []
    for _ in range(6):
        a = time.monotonic() * 1000
        b = page.evaluate("performance.now()")
        c = time.monotonic() * 1000
        clock.append((c - a, (a + c) / 2 - b))
    rtt, offset = min(clock)
    data = page.evaluate("""()=>{
      const {rows,events,draws,device,rolls,landings}=g0;
      const ctx=window.tongzilouLab?.foley.ctx||WW.audio.ctx;
      const end={ms:performance.now(),type:'stop',audioTime:ctx.currentTime};
      return {rows,events:[...events,end],closeups:draws,graphics:device,rolls,landings};
    }""")
    page.wait_for_timeout(300)
    data.update(page.evaluate("endMix()"))
    data.update(
        run=uuid.uuid4().hex,
        case=name,
        seed=seed if name != "outside" else None,
        errors=errors,
        browser=page.context.browser.version,
        system=platform.platform(),
    )
    first = (
        max(data["sync"]["ms"], data["events"][0]["ms"] - 50) if name != "outside" else data["sync"]["ms"]
    )
    anchor = data["sync"]
    draws = []
    data["clock"] = {"rttMs": rtt, "offsetMs": offset}
    for epoch, arrival, jpeg in screen:
        ms = arrival - offset
        if ms < first or ms >= data["events"][-1]["ms"]:
            continue
        if draws and round(ms - draws[0]["wallMs"]) == round(draws[-1]["wallMs"] - draws[0]["wallMs"]):
            continue
        draws.append(
            dict(
                index=len(draws),
                kind=name,
                cdpTimeMs=epoch,
                arrivalMs=arrival,
                wallMs=ms,
                audioTime=anchor["audioTime"] + (ms - anchor["ms"]) / 1000,
                tick=None,
                step=None,
                jpeg=jpeg,
            )
        )
    print(name, len(draws), "frames", len(data["rows"]), "rAFs", errors, flush=True)
    assert draws, (len(screen), first, data["device"])
    times = [d["wallMs"] for d in draws]
    for row in data["rows"]:
        index = bisect_left(times, row.get("ms", row.get("observedMs")))
        row["videoFrame"] = index if index < len(times) else None
    for event in data["events"]:
        index = bisect_left(times, event["ms"])
        event["videoFrame"] = index if index < len(times) else None
    data.update(draws=draws, frames=list(range(len(draws))))
    make_movie(data, folder)
    assert not errors
    assert all(a["wallMs"] < b["wallMs"] for a, b in zip(draws, draws[1:]))
    if name == "outside":
        assert [e["node"] for e in data["events"] if e["type"] == "returned"] == [
            "flood",
            "stare",
            "stare",
        ]
        assert sum(e["type"] == "reenter" and e["trusted"] for e in data["events"]) == 3
        assert any(d["light"] > 0.12 for d in data["closeups"])
    else:
        rows = data["rows"]
        assert any(e["type"] == "keydown" and e["trusted"] for e in data["events"])
        if name == "room314":
            assert len(data["landings"]) == 1 and any(r["safe"] for r in rows) and not rows[-1]["safe"]
        elif name == "stairs":
            assert any(r["floor"] == 4 for r in rows) and any(r["action"] == "stair_crawl" for r in rows)
        else:
            assert rows[-1]["slammed"] and rows[-1]["zone"] == "target_room"
    print("PASS", name, folder, flush=True)


def versions():
    extra = ["wraith_live.py", "wraith_live.js", "wraith_record.py"]
    return fingerprints() | {
        f"tools/test/{f}": sha256((HERE / f).read_bytes()).hexdigest() for f in extra
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--seed", type=int, default=77)
    parser.add_argument("--case", choices=CASES, action="append")
    parser.add_argument("--replay", type=Path, help="同种子 room314-60.json")
    args = parser.parse_args()
    for key in ("MOMO_LIVE_TEST", "MOMO_AUDIT_TRACE"):
        os.environ.pop(key, None)
    args.out.mkdir(parents=True, exist_ok=False)
    rolls = None
    if args.replay:
        ref = json.loads(args.replay.read_text())
        assert ref["seed"] == args.seed
        rolls = ref["rolls"]
    before = versions()
    save(args.out / "before.json", before)
    with room() as initial:
        browser = initial.context.browser
        base = initial.evaluate("location.origin")
        initial.close()
        for name in args.case or CASES:
            folder = args.out / name
            folder.mkdir()
            print("recording", name, flush=True)
            page = browser.new_page(viewport=dict(width=1240, height=776), locale="zh-CN")
            try:
                capture(page, base, name, args.seed, rolls, folder)
            finally:
                page.close()
    after = versions()
    save(args.out / "after.json", after)
    assert before == after


if __name__ == "__main__":
    main()
