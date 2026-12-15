"""Playwright checks, isolated storage and a fresh loopback server."""

import os
import socket
import sys
import time
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parent
root = out.parents[2]
sys.path.insert(0, str(root / "tools/test"))
from frontend_acceptance_test import run_live_server  # noqa: E402


@contextmanager
def server():
    with socket.socket() as unused:
        unused.bind(("127.0.0.1", 0))
        port = unused.getsockname()[1]
        assert port != 8931
        os.environ["MOMO_TTS_URL"] = f"http://127.0.0.1:{port}"
        with run_live_server() as base:
            yield base


def launch(pw, headed=False):
    return pw.chromium.launch(
        headless=not headed,
        args=[
            "--enable-unsafe-swiftshader",
            "--disable-gpu-compositing",
            "--mute-audio",
            "--disable-features=Translate",
            "--no-sandbox",
        ],
    )


def watch(p):
    p.set_default_timeout(90000)
    p.on("pageerror", lambda e: print("pageerror", str(e.stack or e)[:450], flush=True))
    p.on(
        "console",
        lambda m: (
            print("console", m.text.splitlines()[0][:100], flush=True)
            if m.type in ("warning", "error")
            and ("失败" in m.text or m.type == "error")
            and "Failed to load" not in m.text
            else None
        ),
    )
    p.on(
        "response",
        lambda r: (
            print("http", r.status, r.url.split("?")[0].split("/")[-1][:20], flush=True)
            if r.status >= 400 and "/story/" not in r.url and "/api/" in r.url
            else None
        ),
    )


def state(p):
    return p.evaluate("""()=>{const w=window.WW,d=w?.director,s=w?.story?.current,c=w?.ui?.chat;
      return {launcher:w?.ui?.launcher?.isOpen(),gate:w?.ui?.live?.gate?.isOpen(),stage:d?.st.stage,node:s?.node,away:s?.away,remaining:s?.remaining,
        log:c?.savedLog?.().length,own:d?.st?.msgs?.length,nick:!!d?.st?.name,
        modals:[...document.querySelectorAll('.mwrap')].map(e=>e.className),hidden:document.hidden,
        busy:w?.games?.running,choices:[...document.querySelectorAll('.story-choice')].map(e=>e.innerText),
        overflow:document.documentElement.scrollWidth-innerWidth}}""")


def snap(p, name):
    p.screenshot(path=out / (name + ".jpg"), quality=85, timeout=90000)


def wait_story(p):
    for _ in range(3):
        p.wait_for_function(
            "!!WW.story?.current || !!document.querySelector('.story-choice')",
            timeout=120000,
        )
        if p.evaluate("!!WW.story?.current"):
            return
        print("retry")
        p.get_by_text("重新连接", exact=True).first.evaluate("b=>b.click()")
    raise RuntimeError("connection failed")


def open_room(p, base, fresh=False):
    watch(p)
    p.goto(base + "/?nowarm=1&vr=0", wait_until="domcontentloaded", timeout=90000)
    p.wait_for_function(
        "!!window.WW?.stage && !!WW.ui?.live?.gate?.isOpen()", timeout=120000
    )
    p.evaluate("WW.stage.setFpsCap(5)")
    if getattr(p, "probe", False):
        p.evaluate("WW.stage._manual(true)")
    if fresh:
        p.click("#launcher-saves-btn")
        p.click('.lh-slot[data-slot="1"] .lhs-btn.btn-primary')
    else:
        p.click("#launcher-enter-btn")
    p.wait_for_timeout(900)
    print("enter", state(p))
    p.wait_for_function("!WW.ui.launcher.isOpen()", timeout=30000)
    if p.evaluate("WW.ui.live.gate.isOpen()"):
        p.evaluate("document.querySelector('.gt-btn').click()")
    wait_story(p)
    print("ready", state(p), flush=True)


def nick(p):
    if p.locator("#nk-input").is_visible():
        p.fill("#nk-input", "青枣")
        p.click(".nk-form .btn-primary")
        p.wait_for_function("!!WW.director.st.name", timeout=20000)


def away_test(mode):
    with server() as base, sync_playwright() as pw:
        b = launch(pw, mode == "tabs")
        ctx = b.new_context(
            viewport=dict(width=960, height=630), device_scale_factor=0.6
        )
        p = ctx.new_page()
        open_room(p, base, True)
        nick(p)
        p.evaluate(
            """()=>{window.seen=[];
            const tickets=new Set([WW.story.current.ticket]);
            WW.bus.on('story:node',s=>{
              const {ticket,active}=WW.story.current;
              seen.push([s.node,active,tickets.has(ticket)]);
              tickets.add(ticket);
            }); WW.ui.chat.push({text:'翻到下一页',user:'青枣',self:true,kind:'self'});}"""
        )
        other = ctx.new_page() if mode == "tabs" else None
        if other:
            p.bring_to_front()
        durations = [5, 60, 300] if other else [10, 120]
        for sec in list(map(int, sys.argv[2:])) or durations:
            print("before", sec, state(p), flush=True)
            if other:
                other.bring_to_front()
                p.wait_for_function("document.hidden", polling=100, timeout=5000)
            else:
                ctx.set_offline(True)
                p.wait_for_function("!navigator.onLine")
            start = time.monotonic()
            time.sleep(sec)
            if other:
                p.bring_to_front()
            else:
                ctx.set_offline(False)
            print("elapsed", round(time.monotonic() - start, 1), flush=True)
            p.wait_for_function("!document.hidden && navigator.onLine")
            p.wait_for_timeout(4500)
            print(
                "after",
                sec,
                state(p),
                p.evaluate(
                    """[seen.splice(0),WW.ui.chat.savedLog().some(x=>x.text==='翻到下一页'),!!WW.stage,WW.ui.chat.inputEl.disabled]"""
                ),
                flush=True,
            )
            snap(p, mode + str(sec))
        b.close()


if __name__ == "__main__":
    away_test(sys.argv[1])
