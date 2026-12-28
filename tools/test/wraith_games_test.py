"""共用装配的 3D 小游戏入口。另需人工看造型、倒挂和持物。"""

import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import enter_new_slot


def check(browser, base, folder, name):
    p = browser.new_page(viewport={"width": 1160, "height": 720})
    p.set_default_timeout(160000)
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)[:190]))
    p.on(
        "console",
        lambda msg: (
            errors.append(msg.text[:170]) if "Shader Error" in msg.text else None
        ),
    )
    if name == "hanky":
        p.goto(base + "/dev/games.html")
        f = p.locator("#f").element_handle().content_frame()
        f.wait_for_function("!!window.WW?.ui?.launcher && WW.ui.launcher.isOpen()")
        enter_new_slot(f)
        f.wait_for_function("!!window.WW?.games?.start")
        f.evaluate(
            """()=>{WW.games.start('hanky',{force:true,force3d:true,freeQuit:true,introTimeout:0})}"""
        )
    else:
        p.goto(base + "/dev/takeout.html?seed=77&face=front&bot=normal&" + name)
        p.locator("#dev button").click()
        f = p
    try:
        f.get_by_text("开始", exact=True).last.click()
        if name == "hanky":
            f.wait_for_function("WW.games._vr?.kind==='hanky'")
            p.wait_for_timeout(5000)
        else:
            f.wait_for_function("!!window.__tk?.X?.her?.rig?.pursuer && __tk.X.ready")
            if name.startswith("jump="):
                f.wait_for_function("__tk.X.her.face || __tk.X.her.root.visible")
            p.wait_for_timeout(180)
        p.screenshot(path=folder / (name + ".jpg"))
        assert not errors, errors
        print("PASS 3D", name, flush=True)
    except Exception:
        print("FAIL", name, errors, flush=True)
        p.screenshot(path=folder / (name + "-fail.jpg"))
        raise
    finally:
        p.close()


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(exist_ok=True, parents=True)
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        for name in sys.argv[2:] or [
            "jump=face",
            "jump=near1",
            "shape=crawl",
            "shape=hang",
            "hanky",
        ]:
            check(browser, base, folder, name)
        browser.close()
