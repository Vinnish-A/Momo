"""Play the isolated IF opening in Chromium, including entry via mouse and gray by IME."""

from contextlib import contextmanager
from pathlib import Path
import argparse
import os
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
import time

from playwright.sync_api import sync_playwright
from gpu import launch

ROOT = Path(__file__).resolve().parents[2]


@contextmanager
def service():
    with TemporaryDirectory() as tmp:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        server = subprocess.Popen(
            [sys.executable, "-B", "-m", "server.glory_prototype"],
            cwd=ROOT,
            env=dict(os.environ, GLORY_PORT=str(port), MOMO_STATE=tmp),
        )
        try:
            for _ in range(200):
                if server.poll() is not None:
                    raise RuntimeError("host did not start")
                with socket.socket() as s:
                    if s.connect_ex(("127.0.0.1", port)) == 0:
                        break
                time.sleep(0.05)
            else:
                raise TimeoutError("server")
            yield f"http://127.0.0.1:{port}/glory/"
        finally:
            server.terminate()
            server.wait(timeout=10)


def test(out, natural=False, web=False):
    out.mkdir(exist_ok=True, parents=True)
    with service() as base, sync_playwright() as pw:
        browser = launch(pw)
        p = browser.new_page(viewport={"width": 1280, "height": 800}, has_touch=True)
        p.set_default_timeout(180000)
        errors = []
        p.on("pageerror", lambda err: errors.append(str(err)))
        p.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)

        def snap(name):
            p.screenshot(path=str(out / (name + ".png")))
            print(name, flush=True)

        p.goto(base + ("?web" if web else ""), wait_until="commit")
        p.wait_for_selector("#title button:enabled")
        snap("title")
        p.keyboard.press("e")
        if not web:
            p.wait_for_function("shot.time>0")
            for t, name in [
                (2, "wake"),
                (7, "behind"),
                (10.55, "turn"),
                (15.25, "reach"),
                (16.9, "empty"),
                (18.4, "attempt"),
                (19.25, "hand"),
                (22, "withdraw"),
                (28, "line"),
                (37.9, "monitor"),
            ]:
                if natural:
                    p.wait_for_function("t=>shot.time>=t", arg=t)
                else:
                    p.evaluate("t=>{shot.pause();shot.advanceTo(t)}", t)
                assert p.evaluate("shot.stage.camera.position.z < 0"), name
                if name == "attempt":
                    p.mouse.move(688, 475)
                    p.mouse.down()
                    p.mouse.move(646, 484, steps=4)
                if name == "hand":
                    assert p.evaluate("shot.stage.attempt.manual")
                    p.mouse.up()
                if name == "withdraw":
                    assert not p.evaluate("shot.grab()")
                    assert p.evaluate(
                        "shot.stage.attempt.manual && shot.stage.attempt.start < 21"
                    )
                if name == "line":
                    assert "不算人" in p.locator("#line").inner_text()
                snap(name)
            p.evaluate("shot.pause(false)")
        p.wait_for_selector("#wall:not([inert]) .primary .log")
        if not natural:
            p.evaluate("desk.pace=.26")
        p.wait_for_timeout(950)
        snap("live")
        p.wait_for_function("desk.phase==='gate'")
        assert p.locator(".view").count() == 1
        assert not p.locator("[data-actor=cheese] .typing").inner_text()
        p.wait_for_timeout(950)
        snap("gate")
        p.evaluate(
            "document.querySelector('.primary input').dispatchEvent(new CompositionEvent('compositionstart'))"
        )
        field = p.locator(".primary input")
        field.fill("先别走 0619")
        field.press("Enter")
        assert p.evaluate("desk.phase") == "gate"
        p.evaluate(
            "document.querySelector('.primary input').dispatchEvent(new CompositionEvent('compositionend'))"
        )
        field.press("Enter")
        assert p.evaluate("desk.phase") == "response"
        p.wait_for_function("desk.views.size===2")
        assert not p.locator(".view[data-actor='27']").get_by_text("0619").count()
        p.locator(".view[data-actor='27'] .swap").click()
        p.wait_for_function(
            "desk.active==='27' && desk.views.get('27').active==='cheese'"
        )
        p.wait_for_timeout(900)
        snap("private")
        assert p.locator(".primary .log .dm").count() >= 4
        p.wait_for_function("desk.views.size===5")
        assert p.locator(".view[data-actor=newcomer] .cover:not([hidden])").count() == 4
        p.wait_for_function("desk.views.get('newcomer').active==='box'")
        snap("question")
        p.wait_for_function("desk.phase==='loops'")
        assert p.locator(".primary .cover:not([hidden])").count() == 5
        p.wait_for_function("desk.views.get('27').active==='archive'")
        p.wait_for_timeout(1050)
        snap("replay")
        old_slots = p.evaluate(
            "Array.from(desk.views,([id,v])=>[id,v.page.style.gridArea])"
        )
        p.keyboard.press("4")
        assert p.evaluate("desk.active==='night'")
        new_slots = p.evaluate(
            "Array.from(desk.views,([id,v])=>[id,v.page.style.gridArea])"
        )
        assert {i for (i, a), (_, b) in zip(old_slots, new_slots) if a != b} == {
            "27",
            "night",
        }
        p.wait_for_timeout(450)
        p.locator(".primary .movie").click()
        p.wait_for_selector(".primary.quiet")
        p.wait_for_selector(".primary form:visible")
        field.fill("只有我知道 7329")
        p.locator(".view[data-actor=cheese] .swap").click()
        assert not p.locator(".primary").get_by_text("7329").count()
        p.locator(".view[data-actor=night] .swap").click()
        assert field.input_value() == "只有我知道 7329"
        field.press("Enter")
        assert p.evaluate("!desk.history.some(e=>e.text?.includes('7329'))")
        p.wait_for_timeout(550)
        snap("five")
        p.set_viewport_size({"width": 390, "height": 844})
        p.wait_for_timeout(900)
        p.locator(".view[data-actor=newcomer] .swap").tap()
        assert p.evaluate(
            "desk.active==='newcomer' && document.documentElement.scrollWidth===innerWidth"
        )
        p.wait_for_timeout(750)
        snap("mobile")
        assert not errors, errors[:4]
        print(
            "OK real scene, input, five views, unlock, composition, channel isolation",
            flush=True,
        )
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("out", type=Path)
    parser.add_argument("--natural", action="store_true")
    parser.add_argument("--web", action="store_true")
    test(**vars(parser.parse_args()))
