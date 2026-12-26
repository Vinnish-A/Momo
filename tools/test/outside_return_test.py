"""Exercise the real re-entry button while the door is being hit and the face is appearing."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def listen(page):
    page.set_default_timeout(60000)
    page.evaluate("""() => {
        const sfx = WW.audio.sfx;
        window.hits = [];
        WW.audio.sfx = (name, opts) => {
            if (['corridor_iron_knock','pound_heavy','kick_shriek'].includes(name))
                hits.push([name, performance.now() + (opts?.delay || 0) * 1000]);
            return sfx(name, opts);
        };
    }""")


def pounding(page):
    page.wait_for_function("hits.some(([name,at]) => name==='pound_heavy' && performance.now() >= at)")


def enter(page, n, node):
    with page.expect_response("**/return") as request:
        page.locator("#outside .bo-re").click()
    assert request.value.ok
    page.wait_for_function(f"""WW.story.current.node === '{node}' &&
        WW.story.current.kick.times === {n} && !WW.story.current.away &&
        !document.querySelector('#outside')""")
    assert page.evaluate("!hits.some(([name]) => name==='kick_shriek')")


def main():
    with room(at="removed") as page:
        listen(page)
        offset = 0
        for n in (1, 2, 3):
            page.wait_for_function(f"WW.story.current.away && WW.story.current.kick.times==={n}")
            assert page.evaluate("WW.story.current.grace") == [30, 15, 8][n-1]
            if n < 3:
                pounding(page)
                assert page.evaluate("hits[0][0]") == ("corridor_iron_knock" if n == 1 else "pound_heavy")
            else:
                page.locator("#outside canvas").wait_for()
            enter(page, n, "flood" if n == 1 else "stare")
            # Advance only the private server clock past the next unanswered greetings.
            page.evaluate("hits.length=0")
            for seconds in ([30, 25, 25] if n == 1 else [25]):
                offset += seconds + 1
                page.set_extra_http_headers({"x-playtest-seconds": str(offset)})
                page.evaluate("async () => {await WW.api.story('/timeout'); await WW.story.refresh()}")
        page.wait_for_function("WW.story.current.node==='dead' && WW.story.current.kick.times===4")
        assert page.evaluate("!document.querySelector('.bo-re') && hits.some(([name]) => name==='kick_shriek')")
        print("PASS re-enter during both pounding sequences and the face reveal, fourth removal is final", flush=True)

    with room(at="kick", phone=True) as page:
        listen(page)
        pounding(page)
        assert page.evaluate("!WW.story.current.away")
        enter(page, 1, "spill")
        print("PASS mobile re-entry during the initial pounding after refusing to stay", flush=True)


if __name__ == "__main__":
    main()
