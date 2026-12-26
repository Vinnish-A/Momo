"""从真实直播动作取事实。切换后不沿用上一段动作，也不把停笔当成写字。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET

with run_live_server() as base, sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={"width": 1200, "height": 820})
    page.route("**/js/main.js", lambda r: r.fulfill(content_type="text/javascript", body="WW.lightNow=()=>'night';"))
    page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
    page.evaluate(SET)
    result = page.evaluate("""() => {
        const s=WW.stage, p=s.performer, rows=[];
        for (const name of ['write','rest_fold_side','rest_lean_back','rest_pen_flick','act1_rest_phone']) {
            s.recover();
            s.play(name,{force:true,now:true,ms:30000});
            s._advance(6,1/60);
            rows.push([name,p.layers.body?.name,WW.momo.activity(),WW.momo.frame().writing,WW.director.liveState().activity]);
        }
        return rows;
    }""")
    browser.close()
    print(result)
    assert [r[2] for r in result]==['writing','desk','reclining','desk_pen','desk_phone']
    assert all(a==b and d==(c=='writing') and e==c for a,b,c,d,e in result)
