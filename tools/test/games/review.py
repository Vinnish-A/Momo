"""python review.py [games...] --runs 60 [--base REV] [--shots]"""

import argparse
import os
import subprocess
import tempfile
import statistics
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
site = here.parents[2] / "site"
parser = argparse.ArgumentParser()
parser.add_argument("games", nargs="*")
parser.add_argument("--runs", type=int, default=60)
parser.add_argument("--base")
parser.add_argument("--shots", action="store_true")
parser.add_argument("--vr", action="store_true")
parser.add_argument("--assist", action="store_true")
parser.add_argument("--profile", type=int, choices=(0, 1, 2))
args = parser.parse_args()
if not args.games:
    args.games = ["muto", "hanky", "bixian", "focus"]
    if not args.vr:
        args.games.append("diff")
if args.vr and set(args.games) - {"hanky", "muto", "bixian", "focus"}:
    parser.error("3D modes: muto hanky bixian focus (standalone)")
if args.shots and args.assist:
    parser.error("choose --shots or --assist")
html = (
    "<meta charset=utf-8><style>body{margin:0;background:#17191e;font:16px sans-serif}*{box-sizing:border-box}</style>"
    + next(
        line
        for line in (site / "index.html").read_text().splitlines()
        if "importmap" in line
    )
)


def route(r):
    path = urlparse(r.request.url).path.lstrip("/")
    if not path:
        return r.fulfill(body=html, content_type="text/html")
    asset = site / path
    if path.startswith(
        ("img/games/", "img/scare/", "img/eye/", "img/scene/", "img/vr/", "img/room/")
    ):
        asset = site.parent / "Motions/assets/momo-games" / path
    if path.startswith("motions/"):
        asset = site.parent / "Motions/site" / path[8:]
    if path.startswith("models/"):
        asset = site.parent / "Motions/site" / path
    if path.startswith("js/games/") and path.endswith(".js"):
        code = (
            subprocess.check_output(
                ["git", "show", args.base + ":site/" + path], cwd=here
            ).decode()
            if args.base
            else asset.read_text()
        )
        if args.vr and args.shots and kind == "focus":
            # Render each requested view in full, advancing only the matrices between shots.
            code = code.replace(
                "W.render = function () {",
                """W.render = function () {
              if (!window.captureFrame) {scene.updateMatrixWorld(); camera.updateMatrixWorld(); return;}
            """,
            )
        if args.vr and not args.shots:
            # Keep the scene graph, character, collisions and all game ticks.
            # Skip only GPU submission in statistical runs on software WebGL.
            code = code.replace("renderer.compile(scene, camera);", "")
            code = code.replace(
                "renderer.render(scene, camera);",
                "scene.updateMatrixWorld(); camera.updateMatrixWorld();",
            )
            code = code.replace("renderer.render(postScene, postCam);", "")
        # Read only the rendered path, like a player tracing the line.
        code = code.replace(
            "lv = i; path = spline",
            "window.trace = () => ({lv,state,pts:path.p.map(toScreen)}); lv = i; path = spline",
        )
        return r.fulfill(body=code, content_type="text/javascript")
    if asset.is_file() and not (path.startswith("audio/") and not args.shots):
        return r.fulfill(path=asset)
    r.fulfill(status=404)


with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    os.environ["MOMO_STATE"] = tmp
    browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    for kind in args.games:
        profiles = [2] if args.assist else range(2 if args.shots else 3)
        for profile in profiles if args.profile is None else [args.profile]:
            page = browser.new_page(
                viewport=dict(width=390, height=844)
                if args.shots and profile
                else dict(width=1280, height=800),
                has_touch=bool(args.shots and profile),
            )
            page.route("**/*", route)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda m: (
                    print(m.text[:180])
                    if m.type in ("warning", "error")
                    and "Failed to load" not in m.text
                    and "GPU" not in m.text
                    else None
                ),
            )
            page.goto("http://localhost/?vr=" + str(int(args.vr)))
            page.evaluate(
                (here / "review.js").read_text(),
                [kind, profile, args.shots, args.vr, args.assist],
            )
            if args.shots:
                page.add_script_tag(url="/js/ui/util.js")
            page.add_script_tag(url="/js/games/games.js")
            page.evaluate("WW.games.preload([kind])")
            rows = []
            for i in range(1 if args.shots else args.runs):
                page.evaluate("i=>{startTrial(i)}", i)
                for step in range(1400):
                    row = page.evaluate("advance()")
                    if isinstance(row, str):
                        dest = (
                            here
                            / "review"
                            / f"{kind}{'-vr' if args.vr else ''}-{'phone' if profile else 'desktop'}-{row}.jpg"
                        )
                        dest.parent.mkdir(exist_ok=True)
                        if args.vr and kind == "focus":
                            page.evaluate(
                                "window.captureFrame=true; WW.games._vr.W.render(); window.captureFrame=false"
                            )
                        page.wait_for_timeout(330)
                        if kind == "muto" and not args.vr:
                            page.locator(".wwg-panel").screenshot(path=dest, quality=91)
                        else:
                            page.screenshot(path=dest, quality=91)
                        print(dest.name, flush=True)
                    elif row:
                        break
                if not isinstance(row, dict):
                    print(page.locator("body").inner_text()[:200])
                    raise RuntimeError("stalled")
                if args.vr and not row.get("three"):
                    raise RuntimeError(f"3D mode did not start: {row}")
                rows.append(row)
                if args.vr and len(rows) % 10 == 0:
                    print(kind, profile, "completed", len(rows), flush=True)
                if args.runs <= 3 or args.shots:
                    print(row, flush=True)
            print(
                kind,
                profile,
                len(rows),
                sum(r["result"] in ("win", "stay") for r in rows),
                round(statistics.mean(r["t"] for r in rows), 2),
                sum(r["result"] == "stuck" for r in rows),
                sum(bool(r.get("error")) for r in rows) + len(errors),
                errors[:2],
                "covered",
                sum(bool(r.get("covered")) for r in rows),
                "tooClose",
                sum(bool(r.get("tooClose")) for r in rows),
                "auto",
                sum(bool(r.get("auto")) for r in rows),
                flush=True,
            )
            if errors or any(
                r.get("error")
                or r.get("covered")
                or r.get("tooClose")
                or r["result"] == "stuck"
                or (
                    not args.shots
                    and r.get("reason") == "timeout"
                    and r["result"] == "quit"
                )
                for r in rows
            ):
                raise RuntimeError(f"{kind} profile {profile} failed checks")
            page.close()
    browser.close()
