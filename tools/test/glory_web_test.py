"""Test a real stage + local six-agent simulation on a disposable server."""

from contextlib import contextmanager
import os
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright
from gpu import launch

ROOT = Path(__file__).resolve().parents[2]


@contextmanager
def service():
    with tempfile.TemporaryDirectory() as tmp:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        proc = subprocess.Popen(
            [sys.executable, "-B", "-m", "server.glory"],
            cwd=ROOT,
            env=dict(
                os.environ, GLORY_MODE="local", GLORY_PORT=str(port), MOMO_STATE=tmp
            ),
        )
        try:
            for _ in range(250):
                with socket.socket() as sock:
                    if sock.connect_ex(("127.0.0.1", port)) == 0:
                        break
                if proc.poll() is not None:
                    raise RuntimeError("startup failed")
                time.sleep(0.1)
            else:
                raise TimeoutError("startup timeout")
            yield f"http://127.0.0.1:{port}", Path(tmp) / "glory"
        finally:
            proc.terminate()
            proc.wait(timeout=15)


def main(out):
    sys.path.insert(0, str(ROOT / "Monet"))
    from monet.glory import Game

    with service() as (base, folder), sync_playwright() as pw:
        # Keep the window-switching test out of the separate home visit scene.
        (folder / ("a" * 32 + ".json")).write_text(json.dumps([0, Game(2).save()]))
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.add_init_script("sessionStorage.setItem('glory','a'.repeat(32))")
        page.set_default_timeout(120000)
        errors = []
        page.on("pageerror", lambda e: errors.append(e.name))
        page.on(
            "response", lambda r: errors.append(r.status) if r.status >= 400 else None
        )
        page.on(
            "console",
            lambda m: errors.append(m.text[:55]) if m.type == "error" else None,
        )
        page.goto(base + "/glory/", wait_until="commit")
        page.wait_for_selector("#veil button:enabled")
        page.evaluate("WW.stage.setSpeed(2)")
        page.keyboard.press("e")
        page.wait_for_selector("nav button.ready")
        page.locator("#edge").press("ArrowDown")
        page.locator("#player").click()
        page.wait_for_selector("#feed.silent")
        page.locator("input").fill("你让她比个心")
        page.locator("input").press("Enter")
        page.wait_for_selector("[data-kind=gray]")
        page.wait_for_selector("#pen:visible")
        page.wait_for_function(
            """()=>WW.action.log().some(e=>e.id==='act1_return_knock_holder_spill'&&e.done)"""
        )
        page.wait_for_selector("#box p")
        assert page.locator("nav button").count() == 5
        if out:
            page.screenshot(path=str(out / "backend.png"))
        page.keyboard.press("Escape")
        page.keyboard.press("2")
        page.locator("#pen").wait_for(state="hidden")
        page.keyboard.press("1")
        page.wait_for_selector("#pen:visible")
        page.reload(wait_until="commit")
        page.wait_for_selector("#veil button:enabled")
        assert page.locator("#pen").is_visible()
        assert not errors, errors
        print(
            "OK browser: gray, drag, stage receipt, individual frame, question, resume"
        )
        browser.close()


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
