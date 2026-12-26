"""Browser actions at actual doorway and tower milestones. No live site or remote model."""

from pathlib import Path
import sys
import json

from glory_web_test import service, ROOT, sync_playwright, launch

sys.path.insert(0, str(ROOT / "Monet"))
from monet.glory import Game


HOMES = {"home": "cheese", "27": "27", "night": "night", "xiaoman": "xiaoman"}


def fixture(kind):
    g = Game(4)
    g.player("awaken")
    g.choose("order")
    g.player("connect", "newcomer")
    g.player("spill")
    if kind in HOMES:
        g.depart(HOMES[kind])
    elif kind == "kicked":
        g.kick()
    elif kind in ("meeting", "meeting-attack", "hunt", "wash", "lose"):
        g.room = 109 if kind in ("hunt", "wash") else 102
        g.clues = {"destination": g.room}
        if kind.startswith("meeting"):
            g.facts["newcomer"].add("willing")
        else:
            g.clues["digits"] = g.password
        if kind == "lose":
            g.detour = 26
        g.choose("enter")
    else:
        raise ValueError(kind)
    return g


def sample_washroom(page):
    # Only the disposable test page pauses between inputs. Read the same Hunt
    # object as the real view. No teleporting or direct mutation of either actor.
    page.evaluate("""async () => {
      const {Hunt}=await import('/glory/hunt.mjs');
      const run=Hunt.prototype.step;
      const probe=window.washProbe={until:null};
      Hunt.prototype.step=function(dt,...input){
        probe.h=this;
        if(!probe.until)return;
        run.call(this,Math.min(.1,dt),...input);
        if(probe.until(this)||this.outcome||this.time>25)probe.until=null;
      };
    }""")


def cross_washroom(page, shot):
    def walk(condition, turns=0, moving=True):
        if turns:
            page.locator("#scene canvas").first.dispatch_event(
                "pointermove", {"buttons": 1, "movementX": -262 * turns}
            )
        if moving:
            page.keyboard.down("w")
        page.evaluate("()=>{washProbe.until=h=>" + condition + "}")
        page.wait_for_function("washProbe.until===null")
        if moving:
            page.keyboard.up("w")
        assert page.evaluate(
            "()=>{const h=washProbe.h;return !h.outcome&&h.time<=25&&("
            + condition
            + ")}"
        ), condition

    walk("h.me.x<=h.wash.left+.18")
    walk("h.me.z>=h.wash.cross-.125", 1)
    shot("wash-sink")
    walk("h.me.x>=3", 1)
    shot("wash-passage")
    walk("h.me.x>=h.wash.right-.18")
    walk("h.me.z<=.18", 1)
    walk("h.bypassPath!==null&&h.runner.z>2", 2, False)
    assert page.evaluate("washProbe.h.distance===Infinity && !washProbe.h.canTouch")
    walk("h.me.z>=2.55")
    walk("h.canTouch&&h.runner.x>5.9&&h.runner.z<3.8", moving=False)
    assert page.evaluate("washProbe.h.runner.z>3 && washProbe.h.runner.x>5")
    shot("wash-near")


def run_kind(page, base, tmp, kind, out, portrait=False):
    session = "a" * 32
    file = tmp / (session + ".json")
    file.write_text(json.dumps([0, fixture(kind).save()]))
    page.add_init_script("sessionStorage.setItem('glory','" + "a" * 32 + "')")
    errors = []
    page.on("pageerror", lambda e: errors.append(e.name))
    page.on(
        "console", lambda m: errors.append(m.text[:65]) if m.type == "error" else None
    )
    page.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
    page.set_default_timeout(150000)
    page.goto(base + "/glory/", wait_until="commit")
    page.wait_for_selector("#veil button:enabled")
    if kind == "wash":
        sample_washroom(page)
    if portrait:
        page.locator("#veil button:enabled").tap()
        touch = page.context.new_cdp_session(page)
    else:
        page.keyboard.press("e")

    def knock(delay=35):
        if not portrait:
            page.keyboard.press("e", delay=delay)
            return
        touch.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touchStart",
                "touchPoints": [{"x": 195, "y": 422}],
            },
        )
        page.wait_for_timeout(delay)
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})

    if kind == "lose":
        page.wait_for_selector("#veil:not([hidden])")
    else:
        try:
            page.wait_for_selector("#scene canvas")
        except Exception:
            print("Stage errors", errors)
            raise
        page.wait_for_timeout(600)

    def shot(name):
        if out:
            page.screenshot(path=str(out / (name + ".png")))

    # Software-rendered frames can take much longer than simulated frames.
    # Begin pursuit as soon as the keys are bound, before taking a screenshot.
    if kind in ("hunt", "wash", "meeting", "meeting-attack"):
        page.set_default_timeout(180000)
        page.wait_for_selector(".glory-radar", state="visible")
        if kind == "hunt":
            page.keyboard.down("w")
    shot(kind)
    if kind in HOMES:
        if kind == "night":
            page.keyboard.press("e", delay=640)
            page.wait_for_timeout(250)
        for _ in range({"home": 2, "27": 7, "night": 4, "xiaoman": 3}[kind]):
            page.keyboard.press("e", delay=520 if kind == "xiaoman" else 40)
            page.wait_for_timeout(230 if kind == "27" else 380)
        page.wait_for_timeout(1000)
        shot(kind + "-door")
        page.keyboard.press("e")
        page.wait_for_timeout(1200)
        page.keyboard.press("e")
        page.wait_for_timeout(2200)
        shot(kind + "-seat")
        page.keyboard.press("e")
        page.locator("#scene").wait_for(state="hidden")
        g = Game.restore(json.loads(file.read_text())[1])
        assert g.gone == [HOMES[kind]]
    elif kind == "kicked":
        page.keyboard.press("e")
        page.locator("#scene").wait_for(state="hidden")
        g = Game.restore(json.loads(file.read_text())[1])
        assert g.node == "G1" and g.knocks >= 1
    elif kind in ("meeting", "meeting-attack", "hunt", "wash"):
        if kind == "wash":
            cross_washroom(page, shot)
        g.clues = {"destination": g.room}
        if kind.startswith("meeting"):
            page.keyboard.press("e")
            assert Game.restore(json.loads(file.read_text())[1]).node == "G6"
            page.keyboard.down("w")
        page.wait_for_function("document.querySelector('.aim')?.textContent==='[ E ]'")
        page.keyboard.up("w")
        g.clues = {"destination": g.room}
        if kind.startswith("meeting"):
            shot(kind + "-near")
        if kind == "meeting-attack":
            with page.expect_response(
                lambda r: "/api/glory/" in r.url and r.request.method == "POST"
            ) as req:
                page.mouse.click(500, 345)
            assert req.value.json()["node"] == "G7"
            g = Game.restore(json.loads(file.read_text())[1])
            assert g.node == "G7" and g.route != "offered"
            page.wait_for_function(
                "document.querySelector('.aim')?.textContent!=='[ E ]'"
            )
            page.keyboard.down("w")
            page.wait_for_function(
                "document.querySelector('.aim')?.textContent==='[ E ]'"
            )
            page.keyboard.up("w")
        page.keyboard.press("e")
        page.wait_for_selector(".glory-radar", state="hidden")
        for _ in range(3):
            page.wait_for_function(
                "document.querySelector('.aim')?.textContent==='[ E ]'"
            )
            page.keyboard.press("e")
            page.wait_for_function(
                "document.querySelector('.aim')?.textContent!=='[ E ]'"
            )
        page.wait_for_selector("main.last .door-key")
        page.keyboard.press("e")
        page.wait_for_selector("#veil:not([hidden])")
        g = Game.restore(json.loads(file.read_text())[1])
        page.wait_for_timeout(2200)
        shot(kind + "-end")
        assert g.node == "G8" and g.route == (
            "offered" if kind == "meeting" else "caught"
        ), (g.node, g.route)
    elif kind == "lose":
        assert Game.restore(json.loads(file.read_text())[1]).node == "F2"
    assert not errors, errors
    print("OK", kind, flush=True)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    with service() as (base, tmp), sync_playwright() as pw:
        browser = launch(pw)
        portrait = "--portrait" in sys.argv[2:]
        cases = [arg for arg in sys.argv[2:] if arg != "--portrait"]
        if portrait:
            cases = cases or ["kicked", *HOMES]
            assert all(case in (*HOMES, "kicked") for case in cases)
        for kind in cases or ["kicked", *HOMES, "meeting", "hunt", "lose"]:
            print("testing", kind, flush=True)
            page = browser.new_page(
                viewport={"width": 390, "height": 844}
                if portrait
                else {"width": 1000, "height": 690},
                has_touch=portrait,
                is_mobile=portrait,
            )
            run_kind(page, base, tmp, kind, out, portrait)
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
