"""Exercise the assembled Windows renderer and real stage routes. Stub only the native bridge."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
import sys

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'build/Nengmao-win-x64/resources/app/public'
sys.path.insert(0, str(ROOT / 'tools/playtest/real'))
from room import room


def client(p):
    origin = p.evaluate('location.origin')
    errors = []
    p.set_default_timeout(60000)
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.on('response', lambda r: errors.append(f'HTTP {r.status}') if r.status >= 500 else None)

    def route(r):
        path = unquote(urlsplit(r.request.url).path)
        if path.startswith('/api/'):
            r.continue_()
            return
        if path.endswith('/'):
            path += 'index.html'
        file = WEB / path.lstrip('/')
        if not file.is_file():
            errors.append(path)
            r.abort()
        else:
            r.fulfill(path=file)

    p.route('**/*', route)
    p.add_init_script("""if(window===top) {
      window.notices=[];
      window.nengmao={
        onFocus:f=>window.changeFocus=f, onClose:f=>window.quit=f, onActivate:f=>window.activate=f,
        notify:async data=>!!notices.push(['show',data]), schedule:async data=>!!notices.push(['schedule',data]),
        cancel:async tag=>!!notices.push(['cancel',tag])
      };
    }""")
    p.goto(origin+'/?nowarm=1',wait_until='domcontentloaded')
    return errors


with room() as p:
    errors = client(p)
    f=p.frame_locator('#desktop-platform')
    def go(name):
        f.locator(f'[data-room="{name}"]').first.click()
    assert f.locator('#brand').inner_text().strip()=='能猫'
    assert not p.locator('#launcher-home').is_visible()
    f.locator('.me').click()
    p.locator('.nt-btn.is-main:visible').first.click()
    p.locator('.lh-settings-foot .btn').first.click()
    assert p.locator('.lh-slot').count()==6
    p.keyboard.press('Escape')
    p.keyboard.press('Escape')
    go('game')
    f.locator('#message').fill('草稿')
    go('momo')
    p.wait_for_function("WW.stage && WW.director.data.beats && !WW.ui.live.gate.isOpen()")
    assert p.evaluate("WW.ui.bell.isOn() && WW.ui.siteName()==='能猫' && !WW.ui.launcher.isOpen()")
    p.locator('#nm-rail [data-room=game]').click()
    assert f.locator('#message').input_value()=='草稿'
    assert p.evaluate("WW.desktop.offscreen && !WW.story.current")
    go('momo')
    p.locator('.ci-field textarea:visible').first.click()
    p.wait_for_selector('#nk-input')
    p.locator('#nk-input').fill('青枣')
    with p.expect_response('**/api/name') as response:
        p.locator('#nk-input').press('Enter')
    assert response.value.ok
    p.wait_for_function("WW.story.current?.node==='arrival'")
    field=p.locator('.ci-field textarea:visible').first
    field.fill('在吗')
    field.press('Enter')
    p.wait_for_function('WW.story.current?.room.joined')
    p.evaluate("WW.desktop.leave('study')")
    assert p.evaluate('WW.story.current.room.remaining>55 && WW.desktop.offscreen')
    go('game')
    go('momo')
    p.wait_for_function("!WW.story.current.away && !WW.desktop.browsing")
    assert p.evaluate('WW.ui.live.isPaused()===false')
    with p.expect_popup() as popup:
        p.evaluate("WW.pip.open()")
    p.wait_for_function("WW.pip.on")
    assert popup.value.locator('#chat').count()==1
    p.evaluate("WW.desktop.leave('kitchen')")
    assert p.evaluate('!WW.desktop.offscreen && !WW.story.current.away')
    popup.value.close()
    p.wait_for_function("WW.story.current.away")
    assert p.evaluate('WW.story.current.room.remaining<=30')
    p.set_extra_http_headers({'x-playtest-seconds':'40'})
    p.evaluate('WW.story.refresh()')
    p.wait_for_function("WW.story.current.node==='dead' && !WW.desktop.browsing")
    assert p.evaluate('WW.desktop.missedDoor')
    assert not errors, errors[:5]
    print('PASS 能猫首页、设置、六槽、旁观、正式入局、换房、回房、小窗关闭、超时死亡',flush=True)

with room() as p:
    errors=client(p)
    p.goto(p.evaluate('location.origin')+'/?at=archive&nowarm=1',wait_until='domcontentloaded')
    p.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited",timeout=150000)
    p.locator('#bell').click()
    p.evaluate("changeFocus(false)")
    p.wait_for_function("WW.story.current.player_paused")
    assert p.evaluate("WW.meta.notify('青枣，回来吧。',{title:'寞寞'})")
    assert not p.evaluate("WW.meta.notify('重复')")
    p.evaluate('changeFocus(true)')
    p.wait_for_function("!WW.story.current.player_paused")
    assert p.evaluate("notices.filter(([k])=>k==='show').length===1")
    p.evaluate("WW.haunt.after=true; window.quit()")
    assert p.evaluate("notices.some(([k,v])=>k==='schedule' && v.tag==='momo-21' && new Date(v.at).getHours()===21)")
    assert not errors,errors[:5]
    print('PASS 失焦暂停、回前台恢复、即时通知一局一次、关窗预约晚九点（模拟系统）')
