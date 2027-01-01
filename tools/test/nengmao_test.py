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
        onFocus:f=>window.changeFocus=f, onClose:(f,confirm)=>{window.quit=()=>f(()=>{},()=>{});window.confirmExit=confirm}, onActivate:f=>window.activate=f,
        notify:async data=>!!notices.push(['show',data]), schedule:async data=>!!notices.push(['schedule',data]),
        cancel:async tag=>!!notices.push(['cancel',tag])
      };
    }""")
    p.goto(origin+'/?nowarm=1',wait_until='domcontentloaded')
    return errors


def check_layout(p, f):
    # 按各元素真实外框核对七房，带入未发完的草稿和公屏消息。
    # Playwright 定位控制条时可能滚动文档，两次测量都从页首开始。
    geometry = """root => {
      root.ownerDocument.defaultView.scrollTo({top:0,behavior:'instant'});
      return ['#topbar','#player','#info-bar','#nm-rail','#chat','.ci-box'].map(s=>{
      const b=root.ownerDocument.querySelector(s).getBoundingClientRect();
      return [b.x,b.y,b.width,b.height].map(Math.round);
    })}"""
    for width, height in ((1280,720),(1920,1080)):
        p.set_viewport_size(dict(width=width,height=height))
        p.wait_for_function("document.querySelector('#nm-rail').offsetHeight>0")
        expected=p.locator('#player').evaluate(geometry)
        assert p.locator('#nm-rail button').count()==6
        assert expected[-1][1]+expected[-1][3] <= height
        p.locator('#nm-rail [data-room=game]').click()
        for name in ('game','study','sing','kitchen','asmr','gunmu'):
            if name!='game':
                f.locator(f'#nm-rail [data-room={name}]').click()
            f.locator('#stage-host canvas').wait_for()
            room_name={'gunmu':'滚木','asmr':'绒耳','kitchen':'游动小厨','study':'青禾','sing':'月眠','game':'弯道超车'}[name]
            assert f.locator('#topbar #site-name').inner_text()==room_name
            assert f.locator('#nm-rail b').evaluate_all('nodes=>nodes.length===6 && nodes.every(n=>n.scrollWidth<=n.clientWidth+1)')
            assert f.locator('#topbar .brand-mark.channel-'+name).count()==1
            assert f.locator('#nm-rail [data-room=momo] b').inner_text()=='寞寞自习'
            if name in ('game','kitchen','asmr'):
                for n in ((1,0) if name=='asmr' else (1,2,0)):
                    f.locator('#player').hover()
                    shot=f.locator('#shots button').nth(n)
                    shot.click()
                    assert shot.get_attribute('aria-pressed')=='true'
            assert f.locator('.msg .m-text mark').count()==0
            if name=='gunmu':
                assert not f.locator('.chat-list .msg,.chat-pin,#shots button').count()
            if name=='kitchen' and width==1280:
                field=f.locator('#message')
                field.fill('我也想学做汤')
                field.press('Enter')
                assert f.locator('.msg.is-self .m-text').last.text_content()=='我也想学做汤'
                assert not f.locator('.msg.is-self .fan-badge').count()
                assert not f.locator('.nm-moli').is_visible()
                field.fill('案板')
            actual=f.locator('#player').evaluate(geometry)
            assert actual==expected,(width,name,actual,expected)
        f.locator('#nm-rail [data-room=momo]').click()
        p.wait_for_function("!WW.desktop.browsing")
    print('PASS 七房同版式、聊天隔离、机位、输入框和换房位置',flush=True)


with room() as p:
    errors = client(p)
    f=p.frame_locator('#desktop-platform')
    def go(name):
        f.locator(f'[data-room="{name}"]').first.click()
    assert f.locator('#brand').inner_text().strip()=='能猫直播'
    assert f.locator('#brand img').get_attribute('src')=='/platform/nengmao.png'
    for key,label in [('momo','寞寞自习'),('kitchen','游动小厨'),('asmr','绒耳'),('gunmu','滚木')]:
        assert label in f.locator(f'#page [data-room={key}]').inner_text()
    for width,height in ((1280,720),(1920,1080)):
        p.set_viewport_size(dict(width=width,height=height))
        cards=f.locator('#page [data-room]')
        assert cards.count()==31
        assert cards.evaluate_all("nodes=>nodes.slice(0,7).every(n=>n.getBoundingClientRect().bottom<=innerHeight)")
    assert f.locator('.featured').get_attribute('data-room')=='momo'
    assert f.locator('[data-rank]').first.get_attribute('data-rank')=='momo'
    f.locator('.featured canvas').wait_for()
    assert not p.evaluate('!!WW.story.current')
    assert f.locator('.card .replay').count()==24
    f.locator('#query').fill('狸花')
    assert f.locator('#page [data-room]').count()==1
    go('cat')
    reel=f.locator('#stage-host video')
    reel.wait_for()
    reel.evaluate('v=>v.readyState>=2?true:new Promise(ok=>v.onloadeddata=()=>ok(true))')
    assert reel.evaluate('v=>v.videoWidth===960 && v.loop && v.muted')
    f.locator('#nm-close').click()
    f.locator('.tabs button').filter(has_text='慢直播').click()
    assert f.locator('#page [data-room=gunmu]').is_visible()
    f.locator('.tabs button').filter(has_text='助眠').click()
    assert f.locator('#page [data-room]').count()==1
    assert f.locator('#page [data-room=asmr]').is_visible()
    f.locator('#home').click()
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
    assert p.locator('#topbar #site-name').inner_text()=='寞寞自习'
    assert p.locator('#topbar .brand-mark').get_attribute('src').endswith('avatar/selfie.png')
    assert p.locator('#nm-rail [data-room=kitchen] b').inner_text()=='游动小厨'
    check_layout(p,f)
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
    assert p.evaluate("WW.story.current.room.moli.trigger")=='speak'
    assert p.locator('#chat .nm-moli').get_attribute('aria-pressed')=='true'
    p.evaluate('window.exitResult=quit();void 0')
    p.locator('#nm-exit .nm-stay').click()
    assert not p.evaluate("exitResult")
    assert not p.evaluate('WW.story.current.away')
    p.evaluate("WW.desktop.leave('study')")
    assert p.evaluate('WW.story.current.room.remaining>55 && WW.desktop.offscreen')
    p.evaluate('window.exitResult=quit();void 0')
    p.wait_for_selector('#nm-exit .nm-hand')
    p.keyboard.press('Escape')
    assert not p.evaluate('exitResult')
    assert p.evaluate('WW.story.current.away && WW.desktop.offscreen')
    go('gunmu')
    f.locator('#stage-host canvas').wait_for()
    f.locator('#message').fill('有人吗')
    f.locator('#message').press('Enter')
    assert f.locator('.msg.is-self .fan-badge').count()==1
    p.wait_for_timeout(1800)
    assert f.locator('.chat-list .msg').count()==1
    assert p.evaluate("WW.story.current.away && !WW.story.current.kick.cause")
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
    # 戴牌前发过的消息不能补上牌子。小窗开着，别家逐客不会提交主线离开。
    mark=f.locator('.nm-moli')
    mark.click()
    assert mark.get_attribute('aria-pressed')=='false'
    assert popup.value.locator('.nm-moli').get_attribute('aria-pressed')=='false'
    field=f.locator('#message')
    field.fill('今天做什么呀')
    field.press('Enter')
    assert mark.get_attribute('aria-pressed')=='true'
    assert not f.locator('.msg.is-self').first.locator('.fan-badge').count()
    assert '寞莉' in f.locator('.msg.is-self').last.locator('.fan-badge').inner_text()
    f.locator('.msg.is-her').filter(has_text='出去一下').wait_for(timeout=12000)
    f.locator('.nm-expelled').wait_for(timeout=10000)
    assert p.evaluate('WW.pip.on && !WW.story.current.away && !WW.story.current.kick.cause')
    go('study')
    popup.value.close()
    p.wait_for_function("WW.story.current.away")
    assert p.evaluate('WW.story.current.room.remaining<=30')
    field.fill('还有人吗')
    field.press('Enter')
    f.locator('.msg.is-her').filter(has_text='句号').wait_for(timeout=13000)
    mark.click()
    field.fill('。')
    field.press('Enter')
    f.locator('.msg.is-her').filter(has_text='还在。').wait_for(timeout=4000)
    f.locator('#player.nm-lost').wait_for(timeout=5000)
    f.locator('.nm-expelled').filter(has_text='下播').wait_for(timeout=6500)
    assert f.locator('#page [data-room=study]').is_disabled()
    assert p.evaluate('WW.story.current.away && !WW.story.current.kick.cause')
    p.evaluate('WW.story.refresh()')
    p.wait_for_function("WW.story.current.room.remaining < 26", timeout=5000)
    print('PASS 摘牌、发言复戴、小窗逐客、青禾断播和同次认门',flush=True)
    p.set_extra_http_headers({'x-playtest-seconds':'40'})
    p.evaluate('WW.story.refresh()')
    p.wait_for_function("WW.story.current.node==='dead' && !WW.desktop.browsing")
    assert p.evaluate('WW.desktop.missedDoor')
    assert not errors, errors[:5]
    print('PASS 能猫直播首页、设置、六槽、旁观、正式入局、换房、回房、小窗关闭、超时死亡',flush=True)

with room() as p:
    errors=client(p)
    p.goto(p.evaluate('location.origin')+'/?at=archive&nowarm=1',wait_until='domcontentloaded')
    p.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited",timeout=150000)
    p.locator('#bell').click()
    p.evaluate("changeFocus(false)")
    p.wait_for_function("WW.story.current.player_paused")
    p.evaluate("changeFocus(true)")
    p.wait_for_function("!WW.story.current.player_paused")
    p.evaluate("WW.desktop.leave('game')")
    p.wait_for_function("WW.story.current.away")
    p.frame_locator('#desktop-platform').locator('#message').fill('你好')
    p.frame_locator('#desktop-platform').locator('#message').press('Enter')
    p.wait_for_selector('.nm-grip')
    p.evaluate('changeFocus(false)')
    p.wait_for_function("notices.some(([k])=>k==='show')",timeout=20000)
    p.evaluate("changeFocus(true);activate('momo')")
    p.wait_for_function('!WW.desktop.browsing && !WW.story.current.away')
    assert not p.evaluate("WW.meta.notify('重复')")
    p.evaluate('changeFocus(true)')
    p.wait_for_function("!WW.story.current.player_paused")
    assert p.evaluate("notices.filter(([k])=>k==='show').length===1")
    p.evaluate("WW.haunt.after=true; window.quit()")
    assert p.evaluate("notices.some(([k,v])=>k==='schedule' && v.tag==='momo-21' && new Date(v.at).getHours()===21)")
    assert not errors,errors[:5]
    print('PASS 失焦暂停、回前台恢复、即时通知一局一次、关窗预约晚九点（模拟系统）')

# 第二、三幕的寞莉牌逐客仍由剧情驱动。
with room() as p:
    errors=client(p)
    origin=p.evaluate('location.origin')
    f=p.frame_locator('#desktop-platform')
    for node,trigger in [('archive','linger'),('pardon','enter')]:
        p.goto(origin+'/?at='+node+'&nowarm=1',wait_until='domcontentloaded')
        p.wait_for_function('WW.story.current?.room.moli && WW.story.current.room.can_leave',timeout=105000)
        assert p.evaluate('WW.story.current.room.moli.trigger')==trigger
        room_id='asmr' if trigger=='enter' else 'game'
        p.evaluate("room=>WW.desktop.leave(room)",room_id)
        f.locator('#stage-host canvas').wait_for()
        f.locator('.msg.is-her').filter(has_text='两边都关了' if room_id=='asmr' else '房管').wait_for(timeout=17500)
        f.locator('.nm-expelled').wait_for(timeout=8500)
        assert p.evaluate('WW.story.current.away && !WW.story.current.kick.cause')
        f.locator('#page [data-room=momo]').first.click()
        p.wait_for_function("!WW.desktop.browsing && !WW.story.current.away")
        assert p.locator(f'#nm-rail [data-room={room_id}]').is_enabled()
        print('PASS',node,trigger,'静默入房、逐客和回房',flush=True)
    assert not errors,errors[:5]


# 直接从真实空椅节点进入，确认关播规则被替换，小窗不会吞掉拍屏。
with room() as p:
    errors=client(p)
    f=p.frame_locator('#desktop-platform')
    p.goto(p.evaluate('location.origin')+'/?at=empty&nowarm=1',wait_until='domcontentloaded')
    ready='WW.story.current?.room.moli?.trigger==="stare" && WW.director.herAway'
    p.wait_for_function(ready,timeout=150000)
    p.reload(wait_until='domcontentloaded')
    p.wait_for_function(ready,timeout=150000)
    p.evaluate('WW.ui.viewers.show()')
    assert p.locator('.vw-row').count()>=132
    assert p.locator('.vw-row[data-name="林间有雨"]').count()==1
    assert p.evaluate('WW.ui.intimacy.ranks().length')==8
    p.evaluate('WW.ui.viewers.relight()')
    with p.expect_popup():
        p.evaluate('WW.pip.open()')
    p.wait_for_function('WW.pip.on')
    p.evaluate('WW.desktop.leave()')
    p.evaluate('window.retractHair=WW.pressure.hair()')
    p.wait_for_timeout(150)
    p.evaluate('retractHair()')
    f.locator('.featured .nm-vacant').wait_for()
    for width,height in ((1280,720),(1920,1080)):
        p.set_viewport_size(dict(width=width,height=height))
        assert f.locator('#page .picture.nm-stare').count()==30
        assert f.locator('[data-rank] b').all_inner_texts()==['寞寞自习']*31
        def look(x,y):
            p.mouse.move(x,y)
            p.wait_for_timeout(250)
            return f.locator('.card .picture').evaluate_all('nodes=>nodes.map(n=>n.style.backgroundPosition)')
        left=look(1,1)
        right=look(width-3,height-2)
        assert len(left)==30 and all(a!=b for a,b in zip(left,right))
    f.locator('#page [data-room=gunmu]').click()
    f.locator('#stage-host canvas').wait_for()
    f.locator('#message').fill('有人吗')
    f.locator('#message').press('Enter')
    p.wait_for_timeout(3900)
    assert f.locator('.msg').count()==1 and f.locator('#player.nm-lost').count()==0
    f.locator('#nm-rail [data-room=kitchen]').click()
    f.locator('#stage-host canvas').wait_for()
    assert f.locator('#shots button').count()==3
    assert not p.evaluate('WW.story.current.away')
    p.evaluate('WW.story.choose("close_popup")')
    p.wait_for_function('WW.story.current.node==="negotiate" && !WW.pip.on && !WW.desktop.browsing',timeout=70000)
    assert not p.locator('.nm-occupied,.nm-stare').count()
    p.evaluate('WW.desktop.leave()')
    f.locator('.featured').wait_for()
    assert not f.locator('.nm-stare,.nm-vacant,[data-room]:disabled').count()
    assert f.locator('[data-rank] b').nth(1).inner_text()=='弯道超车'
    f.locator('#page [data-room=momo]').first.click()
    p.wait_for_function('!WW.desktop.browsing && !WW.story.current.away')
    assert not errors,errors[:5]
    print('PASS 空椅读档、老号、三十房同步转眼、小窗、回归与恢复',flush=True)
