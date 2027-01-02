"""主线入口被抓后，真正点击重试，读回关卡并走动。只在测试响应里暴露抓捕函数。"""
from pathlib import Path
from types import SimpleNamespace
import sys
from playwright.sync_api import sync_playwright
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest'))
from play import service

with service(SimpleNamespace(port=None,model=False)) as base, sync_playwright() as pw:
    browser=launch(pw)
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(210000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def expose(route):
        response=route.fetch()
        marker="window.tongzilouLab = {"
        assert response.text().count(marker)==1
        route.fulfill(response=response,body=response.text().replace(marker,
            "window.testCatch={caught,ready:()=>arrival,node:()=>view.node};"+marker))
    page.route("**/play/tongzilou.html*", expose)
    page.goto(base+'/?at=landing&nowarm=1',wait_until='commit')
    page.wait_for_url('**/play/tongzilou.html*',wait_until='commit')
    def ready():
        page.wait_for_function('!!window.tongzilouLab')
        page.evaluate('async()=>{await tongzilouLab.whenAssetsReady();await testCatch.ready()}')
        assert page.evaluate("testCatch.node()==='gate' && !!WW.clock")
    ready()
    print('PASS gate ready',flush=True)
    page.evaluate("testCatch.caught('wraith_corridor_catch')")
    btn=page.locator('#ending-modal.open #ending-restart-btn')
    btn.wait_for(timeout=30000)
    assert page.evaluate("testCatch.node()==='dead' && !document.querySelector('#grabbed')")
    assert not errors,errors
    print('PASS death',flush=True)
    with page.expect_navigation(wait_until='commit'):
        btn.click()
    ready()
    before=page.evaluate("tongzilouLab.getState().pos.z")
    page.keyboard.down('w')
    page.wait_for_function('z=>tongzilouLab.getState().pos.z < z-.06',arg=before,timeout=6500)
    page.keyboard.up('w')
    assert not errors,errors
    print('PASS retry to gate and walk')
    browser.close()
