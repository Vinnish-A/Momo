"""Launch only a private server. No attach mode, shared profile or permanent state."""
import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlencode

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "test"))
from gpu import launch


@contextmanager
def room(model=False, headed=False, at=None, phone=False):
    with (
        tempfile.TemporaryDirectory(prefix="momo-real-") as temp,
        socket.socket() as unused,
    ):
        ready = Path(temp) / "ready"
        unused.bind(("127.0.0.1", 0))
        tts = unused.getsockname()[1]
        env = dict(
            os.environ,
            TMPDIR=temp,
            MOMO_STATE=temp,
            MOMO_TTS_URL=f"http://127.0.0.1:{tts}",
            PYTHONDONTWRITEBYTECODE="1",
        )
        for key in ("MOMO_AUDIT_TRACE", "MOMO_TEST_CHOICES", "MOMO_PORT"):
            env.pop(key, None)
        args = [
            sys.executable,
            "-B",
            str(HERE.parent / "serve.py"),
            "--port",
            "0",
            "--ready",
            str(ready),
        ]
        if model:
            args.append("--model")
        proc = subprocess.Popen(
            args,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            end = time.monotonic() + 75
            while not ready.exists() or not ready.read_text():
                if proc.poll() is not None or time.monotonic() > end:
                    raise RuntimeError("独立试玩服务未就绪")
                time.sleep(0.1)
            port = int(ready.read_text())
            if port == 8931:
                raise RuntimeError("端口冲突")
            with sync_playwright() as pw:
                b = launch(pw, headed)
                try:
                    with fresh_page(b, port, at, phone) as page:
                        yield page
                finally:
                    b.close()
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(12)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()


@contextmanager
def fresh_page(b, port, at, phone=False):
    size = dict(width=390, height=844) if phone else dict(width=1200, height=820)
    ctx = b.new_context(viewport=size, has_touch=phone, is_mobile=phone, locale="zh-CN")
    ctx.add_init_script(path=HERE / "ears.js")
    p = ctx.new_page()
    p.set_default_timeout(5000)
    try:
        query = urlencode({"nowarm": 1, **({"at": at} if at else {})})
        p.goto(
            f"http://127.0.0.1:{port}/?{query}",
            wait_until="domcontentloaded",
            timeout=90000,
        )
        if at:
            p.wait_for_function(
                """() => document.querySelector('#webgl-canvas') ||
                (window.WW?.story?.current && !WW.story.current.scene?.checkpoint &&
                 !['shortcut','landing'].includes(WW.story.current.node))""",
                timeout=150000,
            )
        else:
            p.wait_for_function(
                "!!window.WW?.stage && WW.ui.live.gate.isOpen()", timeout=120000
            )
        yield p
    finally:
        ctx.close()


def enter_new_slot(page, slot=1):
    if page.locator("#launcher-home").is_visible():
        page.click("#launcher-saves-btn")
        with page.expect_navigation(wait_until="domcontentloaded", timeout=45000):
            page.click(f'.lh-slot[data-slot="{slot}"].is-empty .lhs-open')
        page.wait_for_function("!!window.WW?.stage && WW.ui.live.gate.isOpen()", timeout=120000)
    if page.locator(".gt-btn").is_visible():
        page.click(".gt-btn")
    page.wait_for_function("!WW.ui.launcher.isOpen() && !WW.ui.live.gate.isOpen()")
