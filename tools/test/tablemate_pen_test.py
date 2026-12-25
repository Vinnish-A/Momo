"""Jump into act V over real HTTP with an offline dialogue model and silent TTS."""

from pathlib import Path
from types import SimpleNamespace
import sys

from playwright.sync_api import sync_playwright
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest"))
from play import service

PROJECT = """([x,z])=>{
    const s=WW.stage, sheet=s.scene.getObjectByName('tablemate-paper');
    const p=sheet.position.clone(); p.x+=x; p.z+=z; p.project(s.camera);
    const rect=s.host.getBoundingClientRect();
    return [rect.left+(p.x+1)*rect.width/2, rect.top+(1-p.y)*rect.height/2]
}"""


def start(browser, base, node, phone=False):
    page = browser.new_page(
        viewport={"width": 390, "height": 844}
        if phone
        else {"width": 1280, "height": 820},
        has_touch=phone,
    )
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/api/tts", lambda r: r.fulfill(status=204))
    page.goto(
        base + "/?dev&nowarm=1&skipHome=1&pace=.15&at=" + node,
        wait_until="domcontentloaded",
    )
    page.wait_for_function("WW.stage && WW.ui.launcher")
    page.evaluate("()=>{if(WW.ui.launcher.isOpen())WW.ui.launcher.close()}")
    page.wait_for_function(
        "WW.story.current?.node === '"
        + node
        + "' && document.querySelector('.seance-surface i:not([hidden])') && WW.stage.rig._penW>.98",
        timeout=55000,
    )
    return page


def grip(page):
    return page.evaluate(
        """()=>{const r=document.querySelector('.seance-surface i').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}"""
    )


def wait_choice(page):
    page.wait_for_function(
        "WW.story.current?.node==='stay1' && WW.stage.rig.penTipWorld().x<-.092 && WW.stage.rig._penW>.98",
        timeout=45000,
    )


def check_end(page, node):
    page.wait_for_function("WW.story.current.node === '" + node + "'", timeout=9000)
    page.wait_for_selector(".seance-surface", state="detached")
    assert page.evaluate(
        "!WW.stage.scene.getObjectByName('tablemate-paper') && WW.stage.performer.layers.body?.name !== 'bixian_hold_pen'"
    )
    page.close()
    print("PASS", node, flush=True)


def run(browser, base):
    p = start(browser, base, "memory")
    assert p.evaluate(
        "WW.stage.camera.position.y < 1.45 && !WW.stage.rig.cup2.visible && WW.stage.rig.mug.visible"
    )
    p.mouse.move(*grip(p))
    p.mouse.down()
    p.mouse.move(*p.evaluate(PROJECT, [0.065, 0.03]), steps=12)
    p.wait_for_timeout(450)
    assert p.evaluate("WW.stage.rig.penTipWorld().x > 0")
    p.mouse.up()
    p.wait_for_function(
        "document.querySelector('.ov-cap').textContent.includes('该你问')"
    )
    with p.expect_response("**/v6-step") as response:
        p.evaluate("WW.climax.send('你是寞寞吗？')")
    answer = response.value.json()
    assert answer["pen_answer"] == "identity" and answer["reply"] == ["是呀。"]
    p.wait_for_function("WW.stage.rig.penTipWorld().x>.053")
    # Ask four more times on the same sheet, after each answer has physically landed.
    for question, mark in [
        ("你是谁？", "who"),
        ("你是谁？", "who"),
        ("你是谁？", "who"),
        ("你在吗", "present"),
    ]:
        p.wait_for_function(
            "document.querySelector('.seance-surface i:not([hidden])') && WW.stage.rig._penW>.98"
        )
        with p.expect_response("**/v6-step") as reply:
            p.evaluate("q=>WW.climax.send(q)", question)
        assert reply.value.json()["pen_answer"] == mark, question
        p.wait_for_function("document.querySelector('.seance-surface i[hidden]')")
    p.wait_for_function(
        "WW.stage.rig._penW<.01 && WW.stage.performer.layers.body.name==='bixian_hold_pen'"
    )
    p.mouse.move(*p.evaluate(PROJECT, [-0.11, 0.156]))
    p.wait_for_function(
        "WW.stage.rig._penW<.01 && WW.stage.rig.penTipWorld().x<-.07 && WW.stage.rig.penTipWorld().z>.5"
    )
    wait_choice(p)
    p.evaluate("WW.stage._manual(true)")
    p.mouse.move(*grip(p))
    p.mouse.down()
    p.mouse.move(*p.evaluate(PROJECT, [0.092, 0.047]))
    # Hold the mouse still on 否. The pen moves right, gets pulled back, then breaks free.
    xs = p.evaluate("""()=>{const s=WW.stage;
        return [.15,.15,.35].map(dt=>{s._advance(dt,1/60);return s.rig.penTipWorld().x})
    }""")
    p.evaluate("WW.stage._manual(false)")
    assert xs[0] > xs[1] + 0.012 and xs[2] > 0.05, xs
    p.mouse.up()
    check_end(p, "kick")

    p = start(browser, base, "stay1", True)
    wait_choice(p)
    cdp = p.context.new_cdp_session(p)

    def touch(kind, xy):
        cdp.send(
            "Input.dispatchTouchEvent",
            dict(type=kind, touchPoints=[dict(x=xy[0], y=xy[1])] if xy else []),
        )

    # A single tap on the moving pen must not sign the player up.
    touch("touchStart", grip(p))
    touch("touchEnd", None)
    p.wait_for_timeout(350)
    assert p.evaluate("WW.story.current?.node==='stay1'")
    touch("touchStart", grip(p))
    touch("touchMove", p.evaluate(PROJECT, [0, 0]))
    p.wait_for_timeout(300)
    touch("touchMove", p.evaluate(PROJECT, [-0.092, 0.047]))
    p.wait_for_timeout(500)
    touch("touchEnd", None)
    check_end(p, "diary")

    p = start(browser, base, "memory")
    p.evaluate("WW.climax.send('我不愿意')")
    check_end(p, "kick")

    p = start(browser, base, "stay1")
    wait_choice(p)
    p.reload(wait_until="domcontentloaded")
    p.wait_for_function("WW.stage && WW.ui.launcher")
    p.evaluate("()=>{if(WW.ui.launcher.isOpen())WW.ui.launcher.close()}")
    wait_choice(p)
    assert p.locator(".seance-surface").count() == 1
    p.wait_for_function("WW.story.current?.node==='stay2'", timeout=42000)
    check_end(p, "stay2")


if __name__ == "__main__":
    errors = []
    with (
        service(SimpleNamespace(port=None, model=False)) as base,
        sync_playwright() as pw,
    ):
        browser = launch(pw)
        run(browser, base)
        browser.close()
    assert not errors, errors
