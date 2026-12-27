"""Following must not push the title, actions, or content below the stream around."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room


def main():
    with room(at="archive") as page:
        page.set_default_timeout(35000)
        page.wait_for_function("WW.ui?.info && WW.director.st.name && document.querySelector('.act-share')")
        page.evaluate("document.fonts.ready")
        follow = page.locator(".act-follow")
        bell = page.locator(".act-bell")
        layout = """() => [...document.querySelectorAll(
            '#info-bar,.ib-host,#stream-title,.ib-meta,.ib-actions,.ib-actions .act:not(.act-bell),.followers,#mobile-tabs,.below'
        )].map(el=>[el.classList[0],el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight])"""
        moved = []
        for width in (1440, 1280, 1180, 1024, 900, 768, 390, 360, 320):
            page.set_viewport_size(dict(width=width, height=900))
            page.wait_for_timeout(250)
            for expanded in ([False, True] if width < 761 else [False]):
                page.evaluate("""expanded => {
                    document.querySelector('#info-bar').classList.toggle('is-expanded', expanded);
                    WW.ui.info.set({following:false});
                    WW.ui.points.set(90);
                }""", expanded)
                assert not bell.is_visible()
                before = page.evaluate(layout)
                if width == 1440:
                    follow.click()
                    page.wait_for_timeout(1500)
                else:
                    page.evaluate("WW.ui.info.set({following:true})")
                assert follow.get_attribute("aria-pressed") == "true"
                assert bell.is_visible() == (width >= 761 or expanded)
                page.evaluate("WW.ui.points.set(140)")
                after = page.evaluate(layout)
                if expanded:
                    assert page.evaluate("""() => {
                        const row = document.querySelector('.ib-actions'), followers = row.querySelector('.followers');
                        return row.scrollWidth <= row.clientWidth && followers.scrollWidth <= followers.clientWidth;
                    }"""), width
                if before != after:
                    moved.append((width, expanded, [(a,b) for a,b in zip(before,after) if a != b][:2]))
                page.evaluate("WW.ui.info.set({following:false})")
                if page.evaluate(layout) != before:
                    moved.append((width, expanded, "unfollow"))
        assert not moved, moved
        print("PASS stable follow controls at nine widths, including folded and expanded mobile")


if __name__ == "__main__":
    main()
