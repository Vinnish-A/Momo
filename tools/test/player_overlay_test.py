"""在独立的网页里检查提问箱、868 暂停画面和丢手绢提示。"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def snapshot(page, name):
    if directory := os.environ.get("MOMO_ACCEPTANCE_SHOTS"):
        Path(directory).mkdir(parents=True, exist_ok=True)
        page.screenshot(path=Path(directory) / (name + ".png"))


def check_orb(page):
    page.evaluate(
        "WW.ui.live.caption('他们以前也陪我玩过，橘子汽水，阿柚，小林，都玩得很好。',60000)"
    )
    page.wait_for_function(
        "document.querySelector('.cap-t').textContent.endsWith('。')"
    )
    for width, height in [(1440, 900), (1200, 820), (920, 650), (1366, 520)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.wait_for_timeout(400)
        assert page.evaluate("""()=>{
          const orb=document.querySelector('#qbox-orb').getBoundingClientRect();
          const player=document.querySelector('#player').getBoundingClientRect();
          const overlaps=r=>r.left<orb.right && r.right>orb.left && r.top<orb.bottom && r.bottom>orb.top;
          return orb.width>0 && orb.top>=0 && orb.bottom<=innerHeight &&
            (!overlaps(player)||orb.right<player.left+player.width*.2) &&
            ![...document.querySelectorAll('.ov-cap,.ib-host,.ib-actions,.ov-pomo')].some(el=>overlaps(el.getBoundingClientRect()));
        }"""), (width, height)
        snapshot(page, f"orb-{width}")
    page.evaluate("WW.ui.live.caption(null)")
    page.set_viewport_size(dict(width=1200, height=820))
    page.wait_for_timeout(400)
    page.locator("#qbox-orb").click()
    page.wait_for_selector(".dlg-qbox")
    page.keyboard.press("Escape")
    page.wait_for_selector(".dlg-qbox", state="hidden")
    print("PASS orb placement and access")


def check_replay(page):
    page.evaluate("""()=>{
      WW.ui.vods.unlock('d0868');
      WW.ui.vods.open('d0868');
    }""")
    page.wait_for_function(
        "WW.ui.vodPlayer && document.querySelector('.vod-ctl .scrub')?.getAttribute('aria-valuenow')>0"
    )
    page.evaluate("""()=>{
      WW.ui.vodPlayer.seek(3*3600+47*60+15,true);
      document.querySelector('.vod-ctl > button').click();
    }""")
    eye = page.locator(".vod-video .archive-slit")
    eye.wait_for()
    mask = eye.evaluate("""el=>{
        const animation=el.getAnimations()[0];
        animation.pause();
        animation.currentTime=animation.effect.getTiming().duration*.67;
        return getComputedStyle(el).maskImage;
    }""")
    assert "radial-gradient" in mask and "50% 50%" in mask, mask
    snapshot(page, "replay-868")
    page.locator(".vod-ctl > button").first.click()
    eye.wait_for(state="detached")
    page.evaluate("WW.ui.vodPlayer.close()")
    print("PASS 868 approach and resume")


def check_hanky(page):
    page.evaluate(
        "WW.games.start('hanky', {force:true,freeQuit:true,flat:true}); void 0"
    )
    page.locator(".wwg-intro button").click()
    page.wait_for_selector(".wwg-hanky .wwg-prompt")

    prompt, footer = (
        page.locator(".wwg-hanky .wwg-prompt"),
        page.locator(".wwg-hanky .wwg-foot"),
    )
    assert prompt.is_visible() and not footer.is_visible()
    snapshot(page, "hanky-prompt")
    cdp = page.context.new_cdp_session(page)
    cdp.send(
        "Emulation.setDeviceMetricsOverride",
        dict(width=830, height=460, deviceScaleFactor=1, mobile=False),
    )
    assert not prompt.is_visible() and footer.is_visible()
    cdp.send("Emulation.clearDeviceMetricsOverride")
    page.wait_for_selector(".wwg-prompt", state="detached")
    assert footer.is_visible() and "手绢" in footer.inner_text()
    page.evaluate("WW.games.stop()")
    print("PASS hanky single instruction on tall and short screens")


with room() as page:
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(45000)
    page.locator("#launcher-enter-btn").click()
    page.evaluate("if(WW.ui.live.gate.isOpen()) WW.ui.live.gate.close()")
    page.wait_for_function("!WW.ui.live.gate.isOpen()")
    check_orb(page)
    check_replay(page)
    check_hanky(page)
    assert not errors, errors
