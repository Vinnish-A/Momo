"""真实剧情服上的抓获、死讯和重试。只打印节点名，局标识留在临时浏览器里。"""

from pathlib import Path
import sys
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def run(entry):
    with room() as page:
        page.set_default_timeout(180000)
        base = page.evaluate("location.origin")
        errors = []
        page.on("pageerror", lambda err: errors.append(type(err).__name__))

        def pause(route):
            response = route.fetch(timeout=180000)
            anchor = "if(runConfig.sid)arrival=arrive();"
            assert response.text().count(anchor) == 1
            route.fulfill(
                response=response,
                body=response.text().replace(
                    anchor,
                    "state.paused=true;"
                    + anchor
                    + "window.atNode=async()=>{await arrival;return view?.node};",
                ),
            )

        page.route("**/play/tongzilou.html?*", pause)
        page.goto(base + "/?dev&nowarm=1&at=" + entry, wait_until="domcontentloaded")
        page.wait_for_function(
            "location.pathname.endsWith('/play/tongzilou.html') && !!window.tongzilouLab"
        )
        page.wait_for_function("!!window.atNode")
        node = page.evaluate("()=>atNode()")
        assert node == ("stairs" if entry == "stairs" else "gate"), node
        page.mouse.click(12, 12)
        page.evaluate(
            "async()=>{await tongzilouLab.whenAssetsReady();tongzilouLab.setPaused(true)}"
        )
        print(entry, "ready", flush=True)

        def receipt(suffix):
            return page.expect_response(
                lambda r: (
                    r.request.method == "POST" and urlsplit(r.url).path.endswith(suffix)
                ),
                timeout=30000,
            )

        with receipt("/choose/caught") as result:
            if entry == "stairs":
                page.evaluate("""()=>{
                  const l=tongzilouLab, yaw=-Math.PI/2;
                  l.applyPreset('monster_chase');
                  const s=l.step(220,{live:true,yaw},false);
                  if(!s.endingTriggered && !document.querySelector('#grabbed'))throw Error('追逐未命中');
                }""")
            else:
                page.evaluate("""()=>{
                  const l=tongzilouLab;
                  l.setPose({x:-.3,z:7.62,y:0,floor:1,zone:'porch',yaw:Math.PI/2,pitch:-.1});
                  for(let i=0;i<12 && !document.querySelector('#grabbed');i++)l.step(1200,null,true);
                }""")
        assert result.value.ok and result.value.json()["node"] == "dead"
        page.wait_for_selector("#ending-modal.open")
        assert not page.locator("#grabbed").count()
        with (
            receipt("/retry") as retry,
            page.expect_navigation(wait_until="domcontentloaded"),
        ):
            page.click("#ending-restart-btn")
        assert retry.value.ok
        page.wait_for_function("!!window.atNode")
        node = page.evaluate("()=>atNode()")
        assert node in ("gate", "stairs", "ritual"), node
        page.evaluate("()=>tongzilouLab.whenAssetsReady().then(()=>true)")
        assert page.evaluate("""()=>{
          const l=tongzilouLab, s=l.getState(), p=s.pos;
          const f=l.step(12,{live:true,forceFwd:true,yaw:s.yaw},false);
          return !f.endingTriggered && Math.hypot(p.x-f.pos.x,p.z-f.pos.z)>.03;
        }""")
        assert not errors, errors
        print("PASS", entry, "→ caught → dead → retry →", node, flush=True)


if __name__ == "__main__":
    for target in sys.argv[1:] or ["stairs", "landing"]:
        run(target)
