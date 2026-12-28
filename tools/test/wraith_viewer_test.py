"""追逐只用追逐版，原版留作对照。检查动作、切换保帧和真实扑脸镜头。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


CLIPS = dict(glide="glide", sidle="sidle", rush="rush", lift="stare_head_lift", still="dead_stillness", drag="butoh_limp_drag",
             offer="stare_head_lift", peek="doorway_half_face", peekRight="doorway_half_face", crawl="stair_crawl", whisper="gonjiam_whisper_spasm",
             lunge="blackout_blink_lunge")


def check(base, pw, mobile=False):
    browser = launch(pw)
    page = browser.new_page(viewport=dict(width=390, height=844) if mobile else dict(width=1240, height=776),
                            is_mobile=mobile, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:140]) if m.type == "error" else None)
    page.set_default_timeout(90000)
    page.goto(base + "/preview/wraith/", wait_until="domcontentloaded")
    assert page.locator("#models button").all_text_contents() == ["追逐版", "原版"]
    page.wait_for_selector('#stage canvas[data-model=new]')
    for clip, pose in CLIPS.items():
        page.locator(f'button[data-clip={clip}]').click()
        page.wait_for_selector(f'#stage canvas[data-pose={pose}]')
        page.evaluate("""() => {
            const bar=document.querySelector('#seek');
            bar.value=bar.max*.6;
            bar.dispatchEvent(new Event('input'));
        }""")
        page.wait_for_function("""() => {
            const t=document.querySelector('#seek');
            return document.querySelector('#time').textContent.startsWith((t.max*.6).toFixed(2));
        }""")
    page.locator("button[data-clip=chase]").click()
    for pose in ("glide", "rush", "blackout_blink_lunge"):
        page.wait_for_selector(f'#stage canvas[data-pose={pose}]',timeout=14000)
    page.locator("#play").click()
    page.evaluate("""() => {
      window.attackSeen=false;
      WW.bus.on('action:start', ({id})=>{
        if(id==='blackout_blink_lunge' && document.querySelector('#screen canvas')) attackSeen=true;
      });
    }""")
    page.locator("#impact").click()
    page.wait_for_selector("#screen canvas")
    page.wait_for_selector("#screen",state="hidden")
    assert page.evaluate("attackSeen && !document.querySelector('main').inert && !document.querySelector('#impact').disabled")
    # 原版只供比较，切换回来时能继续看同一帧的追逐版。
    before = page.locator("#time").text_content()
    for model in ("vrm", "new"):
        page.locator(f'button[data-model={model}]').click()
        page.wait_for_selector(f'#stage canvas[data-model={model}]')
        assert page.locator("#time").text_content() == before
        assert page.locator("#impact").is_disabled() == (model == "vrm")
    assert not errors,errors
    print("mobile" if mobile else "desktop", "OK", flush=True)
    browser.close()


if __name__ == "__main__":
    with run_live_server() as base, sync_playwright() as pw:
        check(base, pw)
        check(base, pw, True)
