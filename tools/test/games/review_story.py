"""Run against an isolated server. Only the game's director beats run."""

from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(root / "tools/test"))
from frontend_acceptance_test import run_live_server  # noqa: E402

with run_live_server() as base, sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on(
        "console",
        lambda m: (
            print(m.text[:120])
            if m.type == "error" and "Failed to load" not in m.text
            else None
        ),
    )
    page.route(
        "**/js/main.js",
        lambda r: r.fulfill(
            content_type="text/javascript", body="WW.lightNow=()=>'night'"
        ),
    )

    page.goto(base + "/?dev&pace=0.05&vr=0", wait_until="domcontentloaded")
    page.evaluate("""async () => {
        await WW.ui.ready;
        WW.ui.launcher.close();
        await WW.api.session();
        window.results=[];
        WW.bus.on('story:game', e=>results.push([e.source,e.kind,e.result]));
        WW.director.st.stage=2;
        WW.ui.qbox.open();
    }""")

    def submit(q):
        page.locator(".dlg-qbox textarea").fill(q)
        with page.expect_response("**/api/mogents/v6-step", timeout=20000):
            page.locator(".qb-actions .btn").click()
        page.wait_for_function("!WW.ui.qbox.pending()")

    submit("门禁密码第一位是几")
    count = page.evaluate("WW.qbox.history().length")
    submit("阿柚，第二位是几")
    page.wait_for_selector(".wwg-diff")
    page.wait_for_function("!!document.querySelector('.wwg-intro .wwg-btn')")
    page.click(".wwg-intro .wwg-btn")
    page.locator(".wwg-df-pic canvas").first.click()
    page.wait_for_function(
        "WW.ui.qbox.isOpen() && !WW.ui.qbox.isLocked()", timeout=25000
    )
    assert page.evaluate("WW.qbox.history().length") == count
    print("password ok", flush=True)
    if "--stage" in sys.argv:
        page.evaluate("""async () => {
          const {createStage}=await import('./js/stage/stage.js');
          WW.stage=await createStage(document.querySelector('#stage-host'),
            {lighting:'night',mode:'live',warm:false});
          WW.ui.live.loading(false);
        }""")
    # Exercise the public presentation entry points, with only the two relevant nodes.
    page.evaluate("""() => {
        WW.ui.qbox.close();
        WW.director.enter(3);
        window.focusNode={s:{node:'focus'}};
        window.finished=WW.director.present(focusNode);
    }""")
    page.wait_for_selector(".wwg-focus")
    page.click(".wwg-quit")
    page.evaluate("finished")
    assert page.evaluate("focusNode.gameResult") == "quit"
    page.evaluate("WW.director.enter(4)")
    page.wait_for_function("WW.director.st.stage===4 && WW.ui.qbox.isLocked()")
    if "--stage" in sys.argv:
        page.evaluate("""() => WW.director.present({
            s:{node:'empty'}, cleanup:fn=>window.stopChair=fn, on:()=>{}, button:()=>{}
        })""")
        assert page.evaluate("WW.stage.herHidden")
        page.wait_for_timeout(400)
        page.locator("#player").screenshot(
            path=Path(__file__).parent / "review/focus-empty.jpg", quality=91
        )
    page.evaluate("WW.ui.qbox.open()")
    page.click(".qbd-btn")
    page.wait_for_selector(".wwg-muto")
    page.click(".wwg-quit")
    page.wait_for_function("WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()")
    assert page.evaluate("results") == [
        ["password", "diff", "win"],
        ["act3", "focus", "quit"],
        ["darkroom", "muto", "quit"],
    ]
    print("act3 + rotation ok", flush=True)
    page.evaluate("Date.prototype.getHours=()=>22")
    for kind in ["hanky", "bixian"]:
        page.click(".qbd-btn")
        page.wait_for_selector(".wwg-" + kind)
        page.evaluate('window.dispatchEvent(new Event("pagehide"))')
        assert page.evaluate("WW.games._cur.paused")
        page.evaluate('window.dispatchEvent(new Event("pageshow"))')
        assert page.evaluate("!WW.games._cur.paused")
        page.click(".wwg-quit")
        page.wait_for_function("WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()")
        assert page.evaluate("results.at(-1)") == ["darkroom", kind, "quit"]
    # Lose the first response after a real settlement. Retry with the same game ID.
    page.evaluate("""() => {
      const reopen=WW.api.reopenQbox;
      window.replies=[];
      WW.director.playGame=async()=>({result:'lose'});
      WW.api.reopenQbox=async (result,id)=>{
        const response=await reopen(result,id);
        replies.push([id,response.qbox_quota]);
        return replies.length===1 ? {ok:false} : response;
      };
    }""")
    page.click(".qbd-btn")
    page.wait_for_function("WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()")
    page.click(".qbd-btn")
    page.wait_for_function("WW.ui.qbox.isOpen() && !WW.ui.qbox.isLocked()")
    assert page.evaluate("""replies.length===2 && !!replies[0][0] &&
        replies[0][0]===replies[1][0] && replies[0][1]===replies[1][1] &&
        replies[1][1]===WW.director.st.qbox.quota""")

    # Deliver a change in balance twice, as can happen with story + reply updates.
    def balance(route):
        route.fulfill(
            json={
                "ok": True,
                "qbox_closed": remaining == 0,
                "qbox_quota": remaining,
                "reply": ["在写题。"],
            }
        )

    page.route("**/api/mogents/v6-step", balance)
    before = page.evaluate("WW.qbox.history().length")
    for remaining in (6, 2, 2, 0):
        submit("你在干吗？")
        assert page.evaluate("WW.director.st.qbox.quota") == remaining
        assert page.evaluate("WW.ui.qbox.isLocked()") == (remaining == 0)
        if remaining:
            assert str(remaining) in page.locator(".qb-quota-chip").inner_text()
        else:
            assert page.locator(".qb-quota-chip").is_hidden()
    assert page.evaluate("WW.qbox.history().length") == before + 4
    assert page.evaluate("replies.length===2")
    page.evaluate("WW.ui.qbox.close()")
    assert page.evaluate("""async () => {
        const r=await WW.games.start('focus',{flat:true,storyFocus:true,introTimeout:120});
        return r.reason==='ignored' && !WW.games.running && !document.querySelector('.wwg-panel');
    }""")
    page.evaluate(
        "()=>{window.idleResult=WW.games.start('focus',{flat:true,storyFocus:true,seconds:1})}"
    )
    page.click(".wwg-intro .wwg-btn")
    page.wait_for_function("!WW.games.running")
    assert page.evaluate("(async()=> (await idleResult).reason==='ignored')()")
    assert not errors, errors
    print("retry ok")
    browser.close()
