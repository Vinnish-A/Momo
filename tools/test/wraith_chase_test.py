"""G0 02、G3 直道对照。python3 -B tools/test/wraith_chase_test.py /tmp/chase --seed 77

--logic 只查输入相邻性和骨骼。默认逐帧渲染。实际 rAF 间隔与模拟步长分列。
--direction -1 反向，--wait 252 指定转向前原地等待的步数，配合 --hz 60。
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import statistics
import subprocess
import uuid

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import REPO_ROOT, run_live_server
from wraith_browser import lab_browser


INPUTS = {60: {"direct": None, "escape": 252, "late": 253},
          20: {"direct": None, "escape": 84, "late": 85}}
RC10_INPUTS = {60: {"direct": None, "escape": 205, "late": 206},
               20: {"direct": None, "escape": 68, "late": 69}}
G0_INPUTS = {60: {"direct": None, "escape": 184, "late": 185},
          20: {"direct": None, "escape": 61, "late": 62}}
PATCHES = {
    "/dev/tongzilou.html?*": [
        ("window.tongzilouLab = {",
         "window.chaseProbe = {stepSimulation, renderFrame, renderer, monsterRig, state, herFace}; window.tongzilouLab = {"),
        ("stepSimulation(1 / 60, performance.now() * 0.001, {});", "window.chasePlace();")],
    "/js/games/vr/tongzilou-porch-and-ending.js": [
        ("src.start(t, opts.offset || 0);", "window.chaseSound?.(key, t, gainVal);")],
    "/js/behind.js": [
        ("renderer.render(scene, camera);", "if (canvas.isConnected) window.chaseCloseup?.(rig);")],
}


def model_assets():
    files = ["Motions/site/models/momo-aloof.vrm"]
    for pattern in ("models/pursuer/**/*", "motions/*wraith*", "motions/*pursuer*"):
        files.extend(str(p.relative_to(REPO_ROOT)) for p in sorted((REPO_ROOT / "Motions/site").glob(pattern))
                     if p.is_file())
    return files


def source_path(url):
    path = url.split("?")[0]
    if path == "/dev/tongzilou.html":
        return "site/play/tongzilou.html"
    if path.startswith("/models/"):
        return "Motions/site" + path
    if path.startswith("/motions/"):
        return "Motions/site" + path.removeprefix("/motions")
    return "site" + path


def watch_assets(page, base, loaded):
    page.add_init_script(path=Path(__file__).with_name("wraith_chase_pose.js"))

    def fetch(route, url):
        response = route.fetch()
        assert response.ok, url
        digest = hashlib.sha256(response.body()).hexdigest()
        assert loaded.setdefault(url, digest) == digest
        # 基线没有导出支撑相位，只在旧版读取 step() 的局部参数。
        if url.endswith("/wraith-v2-walk.js"):
            anchor = "const w = p.S.walk, foot = w.feet[side], f = foot.f;"
            if anchor in response.text():
                body = response.text().replace(anchor, anchor + "window.g0Support.set(foot, support);")
                route.fulfill(response=response, body=body)
                return
        route.fulfill(response=response)

    for path in model_assets():
        url = path.removeprefix("Motions/site")
        if url != "/models/momo-aloof.vrm":
            url = "/motions" + url
        page.route(base + url, lambda route, request, url=url: fetch(route, url))


def verify_loaded(loaded, patches, version):
    assert patches.keys() <= loaded.keys(), loaded.keys()
    for url, digest in loaded.items():
        assert version["sha256"][source_path(url)] == digest, url
    if "/motions/models/pursuer/model.js" in loaded:
        assert {"/models/momo-aloof.vrm", "/motions/motions/pursuer-contacts.js",
                "/motions/motions/pursuer-arm.js", "/motions/motions/wraith-v2-walk.js"} <= loaded.keys()


def snapshot(root):
    def git(path, *args):
        return subprocess.check_output(["git", "-C", path, *args], text=True).strip()

    paths = ["site/play/tongzilou.html", "site/js/behind.js", "site/js/games/vr/tongzilou-wraith.js",
             "site/js/games/vr/tongzilou-porch-and-ending.js", "site/js/tower-hunt.js",
             "site/js/tower-pursuit.js", "site/js/tower-space.js",
             "tools/test/wraith_record.py", "tools/test/wraith_browser.py"]
    paths.extend(str(p.relative_to(REPO_ROOT)) for p in sorted((REPO_ROOT/"tools/test").glob("wraith_chase*")))
    paths.extend(model_assets())
    hashes = {}
    for path in paths:
        data = (REPO_ROOT / path).read_bytes()
        assert data == (root / path).read_bytes(), path
        hashes[path] = hashlib.sha256(data).hexdigest()
    return {"momo": git(root, "rev-parse", "HEAD"), "pointer": git(root, "ls-tree", "HEAD", "Motions"),
            "motions": git(root / "Motions", "rev-parse", "HEAD"),
            "changes": git(root, "status", "--short", "--", "site", "tools/test/wraith_chase*", "tools/test/wraith_record.py"),
            "motionChanges": git(root / "Motions", "status", "--short", "--", "site"),
            "sha256": hashes}


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False) + "\n")


def replay(browser, base, spec, out, spec_version):
    page = browser.new_page(viewport={"width": 1240, "height": 776}, device_scale_factor=1)
    page.set_default_timeout(150000)
    if os.getenv("MOMO_TEST_CHROME"):
        page.route("**/*.mp3*", lambda route: route.fulfill(response=route.fetch()))
    errors, loaded = [], {}
    watch_assets(page, base, loaded)
    page.on("pageerror", lambda e: errors.append(str(e)))

    def patch(route, file):
        response = route.fetch()
        body = response.text()
        loaded[file] = hashlib.sha256(response.body()).hexdigest()
        # setPose 和暂停页启动也会绘制。逻辑档略过场景绘制，保留抓获画布和全部动作解算。
        if file.startswith("/dev/") and not spec["render"]:
            anchor = "function renderFrame() {"
            assert body.count(anchor) == 1
            body = body.replace(anchor, anchor + "return;")
        for anchor, addition in PATCHES[file]:
            if body.count(anchor) != 1:
                errors.append(f"{file} 缺少唯一插桩位置 {anchor}")
                route.abort()
                return
            body = body.replace(anchor, addition if file.startswith("/dev/") else anchor + addition)
        route.fulfill(response=response, body=body)

    for file in PATCHES:
        page.route(base + file, lambda route, request, file=file: patch(route, file))
    url = base + f"/dev/tongzilou.html?dev&paused=1&exited=&seed={spec['seed']}&room=0411"
    page.goto(url)
    page.wait_for_function("!!window.tongzilouLab")
    page.mouse.click(581, 371)
    data = page.evaluate(Path(__file__).with_name("wraith_chase.js").read_text(), spec)
    data.update(run=uuid.uuid4().hex, url=url, spec=spec, loaded=loaded, errors=errors,
                platform=platform.platform(), chromium=browser.version)
    save(out, data)
    page.close()
    assert not errors, errors
    verify_loaded(loaded, PATCHES, spec_version)
    rows = data["frames"]
    times = [r["simTime"] for r in data["warmup"] + rows]
    assert all(a < b for a,b in zip(times,times[1:]))
    intervals = [b["rafMs"] - a["rafMs"] for a,b in zip(rows,rows[1:])] if spec["render"] else []
    last = rows[-1]
    events = data["events"]
    shriek = [e for e in events if e.get("key") == "kick_shriek"]
    face = [e for e in events if e["type"] == "faceDraw"]
    black = [e for e in events if e["type"] == "black"]
    if last["caught"]:
        assert len(shriek) == len(black) == 1 and face and last["ending"] == "wraith_corridor_catch"
    else:
        assert not (shriek or face or black) and last["zone"] == "washroom" and last["pos"][2] <= -3.5
        assert any(r["stun"] > 0 for r in rows)
    changes = [(r["frame"], r["action"], round(r["distance"], 4)) for i,r in enumerate(rows)
               if not i or r["action"] != rows[i-1]["action"]]
    return dict(run=data["run"], candidate="/motions/models/pursuer/model.js" in loaded, caught=last["caught"], lastFrame=last["frame"], changes=changes,
                shriekMs=shriek[0]["wallMs"] if shriek else None, faceMs=face[0]["wallMs"] if face else None,
                blackMs=black[0]["wallMs"] if black else None,
                medianRafMs=statistics.median(intervals) if intervals else None,
                maxRafMs=max(intervals) if intervals else None)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("out", type=Path)
    p.add_argument("--source", type=Path, default=REPO_ROOT)
    p.add_argument("--seed", type=int, default=77)
    p.add_argument("--distance", type=int, choices=[13,17], default=13, help="17 米只测远起站定")
    p.add_argument("--direction", type=int, choices=[-1,1], default=1)
    p.add_argument("--logic", action="store_true")
    historical = p.add_mutually_exclusive_group()
    historical.add_argument("--g0", action="store_true", help="重放 G0 的原始输入 184/185 和 61/62")
    historical.add_argument("--rc10", action="store_true", help="用本版重放 RC10 的输入 205/206 和 68/69")
    p.add_argument("--hz", type=int, choices=INPUTS)
    single = p.add_mutually_exclusive_group()
    single.add_argument("--wait", type=int)
    single.add_argument("--case", choices=["direct","escape","late"])
    args = p.parse_args()
    if args.distance == 17 and args.case != "direct":
        p.error("17 米远起需搭配 --case direct")
    if args.wait is not None and (not args.hz or args.wait < 0):
        p.error("--wait 需搭配 --hz 并且非负")
    if (args.rc10 or args.g0) and (args.wait is not None or args.distance != 13):
        p.error("历史输入只适用于 13 米原始站位，不可覆盖 --wait")
    inputs = G0_INPUTS if args.g0 else RC10_INPUTS if args.rc10 else INPUTS
    args.out.mkdir(exist_ok=False, parents=True)
    os.environ.pop("MOMO_LIVE_TEST", None)
    os.environ.pop("MOMO_AUDIT_TRACE", None)
    before = snapshot(args.source)
    save(args.out/"before.json", before)
    summary = {}
    failed = []
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        for hz in ([args.hz] if args.hz else INPUTS):
            cases = inputs[hz] if args.wait is None else {"custom":args.wait}
            for name, wait in cases.items():
                if args.case and args.case != name:
                    continue
                tag = f"{hz}-{name}"
                spec = dict(g0=args.g0, rc10=args.rc10, distance=args.distance, seed=args.seed,
                            direction=args.direction, render=not args.logic, hz=hz, wait=wait)
                print(tag, spec, flush=True)
                row = replay(browser, base, spec, args.out / f"{tag}.json", before)
                print(tag, row, flush=True)
                summary[tag] = row
                save(args.out/"summary.json", summary)
                expect = name != "escape"
                if (args.g0 or args.rc10) and row["candidate"]:
                    expect = name == "direct"
                if name != "custom" and row["caught"] != expect:
                    failed.append(tag)
    after = snapshot(args.source)
    save(args.out/"after.json", after)
    assert after == before, "测试中版本有变动"
    assert not failed, failed


if __name__ == "__main__":
    main()
