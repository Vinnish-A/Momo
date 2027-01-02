"""Exercise the assembled Windows renderer and real stage routes. Stub only the native bridge."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
import sys
import json

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'build/Momo-win-x64/resources/app/public'
sys.path.insert(0, str(ROOT / 'tools/playtest/real'))
from room import room

CHANNELS = {'game':'弯道超车', 'study':'青禾', 'sing':'月眠', 'kitchen':'游动小厨',
            'asmr':'绒耳', 'gunmu':'滚木', 'lantern':'纸灯', 'vinyl':'听雨黑胶', 'tide':'潮汐缸'}
TITLES = {'kitchen':'尽情地享受吧', 'asmr':'ASMR · 雨天刷麦与轻敲'}
SHOTS = {'game':3, 'kitchen':3, 'asmr':2, 'lantern':2, 'vinyl':2, 'tide':2}
TOTAL = 1 + len(CHANNELS) + 24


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
      window.marks=[];window.markActs=[];
      window.nengmao={
        setAct:act=>markActs.push(act),
        setMark:key=>marks.push(key),
        onFocus:f=>window.changeFocus=f, onActivate:f=>window.activate=f,
        onTray:f=>window.changeTray=f,
        onWindowEffect:f=>window.windowEffect=f, setUnread:on=>window.trayUnread=on,
        minimize(){changeFocus(false);changeTray(true)},
        onClose:(f,confirm)=>{window.quit=(force=false)=>f(()=>{},()=>{},force);window.confirmExit=confirm},
        notify:async data=>!!notices.push(['show',data]), schedule:async data=>!!notices.push(['schedule',data]),
        cancel:async tag=>!!notices.push(['cancel',tag])
      };
    }""")
    p.goto(origin+'/?nowarm=1',wait_until='domcontentloaded')
    return errors


def check_sky(p, phase):
    # 主舞台、主房侧栏、平台目录和推荐共用同一场雨和封面时段。
    suffix = {'afternoon':'','twilight':'-twilight','night':'-night'}[phase]
    initial=p.evaluate('WW.stage.weather.dark')
    p.wait_for_function("""({initial,phase,ids,suffix})=>{
      const {dark,rain}=WW.stage.weather;
      if(phase==='twilight'){
        if(!(dark>initial && dark<1))return false;
      }else if(dark!==(phase==='night'?1:0))return false;
      if(Math.abs(rain-(dark<.5?.78+.24*dark:.8+.2*dark))>.001)return false;
      return [document,document.querySelector('#desktop-platform').contentDocument].every(doc=>
        ids.every(id=>doc.documentElement.style.getPropertyValue('--nm-cover-'+id).includes('/platform/'+id+suffix+'.jpg')));
    }""", arg=dict(initial=initial,phase=phase,ids=['momo',*CHANNELS],suffix=suffix), timeout=7000)


def check_clock(f):
    # 各房开始直播的时刻不同，离开再进房不能从头计时。
    assert f.locator('#player .ov-badge .up').evaluate("""async n=>{
      const {rooms}=await import('/platform/rooms.js');
      const clock=parent.WW.clock;
      const id=document.body.dataset.room;
      const elapsed=Math.floor((clock.wallNow-clock.platformStart)/1000);
      return [elapsed,elapsed-1].some(t=>clock.fmtDur(rooms[id].uptime+t)===n.textContent);
    }""")


def check_tray(p, from_dialog):
    with p.expect_response('**/api/mogents/story/*/minimize') as minimized:
        if from_dialog:
            p.evaluate('window.exitResult=quit();void 0')
            p.locator('#nm-exit input[value=tray]').check()
            p.locator('#nm-exit input[type=checkbox]').check()
            p.locator('#nm-exit .nm-quit').click()
            assert not p.evaluate('exitResult')
            assert p.evaluate("localStorage.getItem('nengmao.close')")=='tray'
        else:
            p.evaluate('nengmao.minimize()')
    assert minimized.value.ok
    p.wait_for_function('WW.story.current.minimized && WW.clock.minimized')
    now=p.evaluate('WW.clock.gameNow()')
    remaining=p.evaluate('WW.story.current.room.remaining')
    if from_dialog:
        f=p.frame_locator('#desktop-platform')
        check_clock(f)
        shown=f.locator('#player .ov-badge .up').text_content()
    p.wait_for_timeout(1400)
    assert now==p.evaluate('WW.clock.gameNow()')
    if from_dialog:
        assert shown==f.locator('#player .ov-badge .up').text_content()
    with p.expect_response('**/api/mogents/story/*/restore') as restored:
        p.evaluate('changeTray(false);changeFocus(true)')
    assert restored.value.ok
    p.wait_for_function('!WW.story.current.minimized && !WW.clock.minimized')
    p.wait_for_function('now=>WW.clock.gameNow()>now',arg=now)
    if remaining is not None:
        assert abs(remaining-p.evaluate('WW.story.current.room.remaining'))<1


def check_layout(p, f):
    # 按各元素真实外框核对十房，带入未发完的草稿和公屏消息。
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
        assert p.locator('#nm-rail button').count()==len(CHANNELS)
        assert expected[-1][1]+expected[-1][3] <= height
        p.locator('#nm-rail [data-room=game]').click()
        for name,room_name in CHANNELS.items():
            if name!='game':
                f.locator(f'#nm-rail [data-room={name}]').click()
            f.locator('#stage-host canvas').wait_for()
            check_clock(f)
            assert f.locator('#topbar #site-name').inner_text()==room_name
            if name in TITLES:
                assert f.locator('#stream-title').inner_text()==TITLES[name]
            assert f.locator('#nm-rail b').count()==len(CHANNELS)
            assert f.locator('#nm-rail b').evaluate_all('nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)')
            assert f.locator('#topbar .brand-mark.channel-'+name).count()==1
            assert f.locator('#nm-rail [data-room=momo] b').inner_text()=='寞寞自习'
            assert f.locator('#shots button').count()==SHOTS.get(name,0)
            if name in SHOTS:
                for n in (*range(1,SHOTS[name]),0):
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
    print('PASS 十房同版式、标题、聊天隔离、机位、输入框和换房位置',flush=True)


with room() as p:
    errors = client(p)
    f=p.frame_locator('#desktop-platform')
    def go(name):
        f.locator(f'[data-room="{name}"]').first.click()
    assert f.locator('#brand').inner_text().strip()=='寞寞'
    assert f.locator('#brand').get_attribute('title')=='总有人在等你。'
    assert f.locator('#brand svg').get_attribute('class')=='normal'
    assert p.title()=='寞寞'
    for key,label in [('momo','寞寞自习'),*CHANNELS.items()]:
        assert label in f.locator(f'#page [data-room={key}]').inner_text()
    for key,title in TITLES.items():
        assert f.locator(f'#page [data-room={key}] b').inner_text()==title
    listing=f.locator('#page').inner_text()
    assert '雨夜' not in listing and '轮播' not in listing
    for width,height in ((1280,720),(1920,1080)):
        p.set_viewport_size(dict(width=width,height=height))
        cards=f.locator('#page [data-room]')
        assert cards.count()==TOTAL
        assert cards.evaluate_all("nodes=>nodes.slice(0,7).every(n=>n.getBoundingClientRect().bottom<=innerHeight)")
    assert f.locator('.featured').get_attribute('data-room')=='momo'
    assert f.locator('[data-rank]').first.get_attribute('data-rank')=='momo'
    f.locator('.featured canvas').wait_for()
    assert not p.evaluate('!!WW.story.current')
    assert not f.locator('.card .replay').count()
    assert f.locator('.card .live').count()==len(CHANNELS)
    f.locator('#query').fill('狸花')
    assert f.locator('#page [data-room]').count()==1
    go('cat')
    reel=f.locator('#stage-host video')
    reel.wait_for()
    reel.evaluate('v=>v.readyState>=2?true:new Promise(ok=>v.onloadeddata=()=>ok(true))')
    assert reel.evaluate('v=>v.videoWidth===960 && v.loop && v.muted')
    assert f.locator('#nm-rail button').count()==len(CHANNELS)+1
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
    assert p.evaluate("WW.ui.bell.isOn() && WW.ui.siteName()==='寞寞' && !WW.ui.launcher.isOpen()")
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
    p.locator('#nm-exit input[value=exit]').check()
    assert p.locator('#nm-exit input[type=checkbox]').count()==1
    p.locator('#nm-exit .nm-stay').click()
    assert not p.evaluate("exitResult")
    assert not p.evaluate('WW.story.current.away')
    p.evaluate("WW.desktop.leave('study')")
    assert p.evaluate('WW.story.current.room.remaining>55 && WW.desktop.offscreen')
    check_sky(p,'afternoon')
    p.evaluate('window.exitResult=quit();void 0')
    p.wait_for_selector('#nm-exit input[value=tray]')
    p.keyboard.press('Escape')
    assert not p.evaluate('exitResult')
    assert p.evaluate('WW.story.current.away && WW.desktop.offscreen')
    check_tray(p,True)
    assert p.evaluate('WW.story.current.away && WW.desktop.offscreen')
    print('PASS 下午换台、第一幕关窗取消、托盘冻结认门与恢复',flush=True)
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
    print('PASS 寞寞首页、设置、六槽、旁观、正式入局、换房、回房、小窗关闭、超时死亡',flush=True)

with room() as p:
    errors=client(p)
    p.goto(p.evaluate('location.origin')+'/?at=archive&nowarm=1',wait_until='domcontentloaded')
    p.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited",timeout=150000)
    check_tray(p,False)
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
    p.evaluate("WW.haunt.after=true; window.quit(true)")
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
        p.evaluate('window.exitResult=quit();void 0')
        p.wait_for_selector('#nm-exit .nm-stay')
        assert not p.locator('#nm-exit input[type=radio]').count()
        if node=='pardon':
            reply=p.locator('#nm-exit input[type=text]')
            reply.fill('我还在')
            reply.press('Enter')
            assert p.locator('#nm-exit .nm-mine').inner_text()=='我还在'
            p.locator('#nm-exit .nm-her').nth(1).wait_for(timeout=7000)
        else:
            assert p.locator('#nm-exit .nm-emote').is_visible()
        p.locator('#nm-exit .nm-stay').click()
        assert not p.evaluate('exitResult')
        room_id='asmr' if trigger=='enter' else 'game'
        p.evaluate("room=>WW.desktop.leave(room)",room_id)
        f.locator('#stage-host canvas').wait_for()
        check_sky(p,'twilight' if node=='archive' else 'night')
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
    check_sky(p,'night')
    for width,height in ((1280,720),(1920,1080)):
        p.set_viewport_size(dict(width=width,height=height))
        assert f.locator('#page .picture.nm-stare').count()==TOTAL-1
        assert f.locator('#page .picture.nm-stare').evaluate_all(
            "nodes=>nodes.every(n=>getComputedStyle(n).backgroundImage.includes('gaze-momo.jpg'))")
        assert f.locator('[data-rank] b').all_inner_texts()==['寞寞自习']*TOTAL
        def look(x,y):
            p.mouse.move(x,y)
            p.wait_for_timeout(250)
            return f.locator('.card .picture').evaluate_all('nodes=>nodes.map(n=>n.style.backgroundPosition)')
        left=look(1,1)
        right=look(width-3,height-2)
        assert len(left)==TOTAL-1 and all(a!=b for a,b in zip(left,right))
    f.locator('#page [data-room=cat]').click()
    f.locator('#stage-host canvas').wait_for()
    assert not f.locator('#stage-host video,#shots button').count()
    f.locator('#nm-close').click()
    f.locator('#page [data-room=gunmu]').click()
    f.locator('#stage-host canvas').wait_for()
    f.locator('#message').fill('有人吗')
    f.locator('#message').press('Enter')
    p.wait_for_timeout(3900)
    assert f.locator('.msg').count()==1 and f.locator('#player.nm-lost').count()==0
    f.locator('#nm-rail [data-room=kitchen]').click()
    f.locator('#stage-host canvas').wait_for()
    assert not f.locator('#shots button').count()
    assert not p.evaluate('WW.story.current.away')
    p.evaluate('WW.story.choose("close_popup")')
    p.wait_for_function('WW.story.current.node==="negotiate" && !WW.pip.on && !WW.desktop.browsing',timeout=70000)
    assert not p.locator('.nm-occupied,.nm-stare').count()
    p.evaluate('WW.desktop.leave()')
    f.locator('.featured').wait_for()
    assert not f.locator('.nm-stare,.nm-vacant,[data-room]:disabled').count()
    assert f.locator('[data-rank] b').nth(1).inner_text()=='弯道超车'
    f.locator('#page [data-room=cat]').click()
    f.locator('#stage-host video').wait_for()
    assert not f.locator('#stage-host canvas').count()
    f.locator('#nm-close').click()
    f.locator('#page [data-room=momo]').first.click()
    p.wait_for_function('!WW.desktop.browsing && !WW.story.current.away')
    assert not errors,errors[:5]
    print('PASS 空椅读档、老号、三十三房同步转眼、小窗、回归与恢复',flush=True)

# 托盘里的系统时间独立于剧情，语音服务和通知只在本地截获。
with room() as p:
    errors=client(p)
    p.goto(p.evaluate('location.origin')+'/?at=archive&nowarm=1',wait_until='domcontentloaded')
    p.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited",timeout=150000)
    p.locator('#bell').click()
    p.evaluate("WW.desktop.leave('tide')")
    p.frame_locator('#desktop-platform').locator('#stage-host canvas').wait_for()
    p.evaluate("""()=>{
      window.calls=[];
      WW.voice.tray=async text=>{calls.push(text);return null;};
      nengmao.minimize();
    }""")
    p.wait_for_function("WW.story.current.minimized")
    held=p.evaluate('[WW.clock.gameNow(),WW.sky.dark,WW.story.current.room.remaining]')
    p.wait_for_function("calls.length===2",timeout=28000)
    assert p.evaluate("calls.every(s=>s.includes(WW.director.st.name))")
    assert p.evaluate("notices.filter(([k])=>k==='show').length===1")
    assert p.evaluate("notices.some(([k,v])=>k==='show' && v.body===calls[0])")
    assert p.evaluate('[WW.clock.gameNow(),WW.sky.dark,WW.story.current.room.remaining]')==held
    p.evaluate('changeTray(false);changeFocus(true)')
    p.wait_for_function("!WW.story.current.minimized")
    assert p.evaluate("WW.desktop.browsing && WW.story.current.away")
    assert abs(held[2]-p.evaluate("WW.story.current.room.remaining"))<1
    assert abs(held[1]-p.evaluate("WW.sky.dark"))<.01
    p.evaluate('window.exitResult=quit();void 0')
    p.wait_for_selector('#nm-exit .nm-emote')
    assert p.evaluate('!WW.desktop.browsing && !WW.story.current.away')
    p.keyboard.press('Escape')
    assert not p.evaluate('exitResult')
    assert not errors,errors[:5]
    print('PASS 托盘通知与两次后台语音，离房与天色冻结，恢复后关闭主窗先回自习室')

# 首页字标与主进程共用六个图标状态。
with room() as p:
    errors=client(p)
    f=p.frame_locator('#desktop-platform')
    f.locator('#brand svg.normal').wait_for()
    p.mouse.move(1011,309)
    assert p.evaluate('marks.join()')=='normal'
    assert p.evaluate('markActs.join()')=='I'
    print("PASS 第一幕初始图标且鼠标不追踪")
    origin=p.evaluate('location.origin')
    for node in ('archive','empty'):
        p.goto(origin+'/?at='+node+'&nowarm=1',wait_until='domcontentloaded')
        p.wait_for_function('n=>WW.story.current?.node===n && WW.story.current.room.can_leave',arg=node,timeout=150000)
        p.evaluate('WW.desktop.leave()')
        logo=f.locator('#brand svg')
        logo.wait_for()
        if node=='archive':
            width=p.viewport_size['width']
            for x,key in [(90,'left'),(width-90,'right'),(width//2,'normal')]:
                p.mouse.move(x,343)
                p.wait_for_function('key=>marks.at(-1)===key',arg=key,timeout=3000)
                assert logo.get_attribute('class')==key
                assert p.evaluate('WW.desktopMark.url').endswith('/'+key+'.png')
                assert p.locator('#favicon').get_attribute('href').endswith('/'+key+'.png')
            p.wait_for_function("marks.includes('blink') && marks.at(-1)==='normal'",timeout=9500)
            print("PASS 第二幕左右、回正、眨眼和图标联动")
        else:
            p.wait_for_function("marks.includes('closed') && marks.at(-1)==='iris'",timeout=9500)
            assert logo.get_attribute('class')=='iris'
            p.mouse.move(3,3)
            p.mouse.move(1196,420)
            assert p.evaluate("marks.every(k=>['normal','closed','iris'].includes(k))")
            print("PASS 第四幕虹膜、闭眼和停止偏转")
        assert p.evaluate('marks.every((v,i)=>i===0 || v!==marks[i-1])')
        assert p.evaluate('markActs')==['II' if node=='archive' else 'IV']
        assert not errors,errors[:3]


# 切幕生成的异常条目不写入账号真正的观看记录。
with room() as p:
    errors=client(p)
    origin=p.evaluate('location.origin')
    f=p.frame_locator('#desktop-platform')
    ids=lambda :f.locator('.history-list button').evaluate_all('a=>a.map(e=>e.dataset.room)')
    stored=lambda :p.evaluate("JSON.parse(localStorage.getItem('nengmao.recent')||'[]')")
    def history():
        f.locator("#page h1").wait_for(timeout=25000)
        f.locator('#history').click()
        f.locator('h1').filter(has_text='最近看过').wait_for(timeout=7500)
        return ids()
    assert not history()
    for key in ['cat','game','cat']:
        f.locator('#home').click()
        f.locator('#page [data-room='+key+']').click()
        f.locator('#nm-close').click()
    assert history()==['cat','game']
    assert f.locator('time[data-watched]').all_inner_texts()==['刚刚','刚刚']
    p.evaluate("""()=>{
      const t=JSON.parse(localStorage.getItem('nengmao.watchedAt'));t.game-=240000;
      localStorage.setItem('nengmao.watchedAt',JSON.stringify(t));
    }""")
    p.reload(wait_until='domcontentloaded')
    assert history()==['cat','game']
    assert f.locator('time[data-watched=game]').inner_text()=='4 分钟前'
    p.evaluate('nengmao.minimize()')
    before=p.evaluate("JSON.parse(localStorage.getItem('nengmao.watchedAt')).game")
    p.wait_for_timeout(1300)
    p.evaluate('changeTray(false);changeFocus(true)')
    assert p.evaluate("JSON.parse(localStorage.getItem('nengmao.watchedAt')).game")==before
    print('PASS first history dedup, labels, reload and tray freeze')
    for node in ['archive','pardon','empty']:
        p.goto(origin+'/?at='+node+'&nowarm=1',wait_until='domcontentloaded')
        p.wait_for_function('node=>WW.story.current?.node===node && WW.story.current.room.can_leave',arg=node,timeout=150000)
        if node=='empty':
            with p.expect_popup():p.evaluate('WW.pip.open()')
            p.wait_for_function('WW.pip.on')
        p.evaluate('WW.desktop.leave()')
        collected=history()
        assert 'd1029' in collected and ('d0001' in collected)==(node!='archive')
        assert ('mine' in collected)==(node=='empty')
        assert not any(k in stored() for k in ['d0001','d1029','mine'])
        if node=='empty':
            assert collected[0]=='mine'
            f.locator('.history-list [data-room=mine]').click()
            f.locator('#stage-host canvas').wait_for(timeout=18000)
            # 先开口再切房，不应吞掉她的第一句话或把回复贴到其他房里。
            f.locator('#message').fill('在啊')
            f.locator('#message').press('Enter')
            f.locator('#nm-rail [data-room=tide]').click()
            assert not f.locator('.msg').filter(has_text='轮到你回我').count()
            f.locator('#topbar .nav a').filter(has_text='最近看过').click()
            f.locator('[data-room=mine]').click()
            f.locator('.msg').filter(has_text='在吗').wait_for(timeout=6800)
            f.locator('.msg').filter(has_text='轮到你回我').wait_for(timeout=6800)
            assert f.locator('#topbar #site-name').inner_text()=='你的直播间'
            assert not f.locator('#shots button,.nm-moli,.act-share').count()
            f.locator('#message').fill('今天天气怎么样')
            f.locator('#message').press('Enter')
            f.locator('.msg').filter(has_text='你那边也在下雨').wait_for(timeout=6500)
            assert p.evaluate("!WW.story.current.away")
            assert 'mine' not in stored()
            p.evaluate('WW.story.choose("close_popup")')
            p.wait_for_function('WW.story.current.node==="negotiate" && !WW.pip.on && !WW.desktop.browsing',timeout=70000)
            p.evaluate('WW.desktop.leave()')
            assert 'mine' not in history()
            assert not f.locator('[data-room=mine]').count()
            print('PASS own room first, chat isolated, cleanup after return')
        else:
            archive='d1029' if node=='archive' else 'd0001'
            active=p.evaluate('id=>WW.ui.vods.isUnlocked(id)',archive)
            f.locator('[data-archive='+archive+']').click()
            if not active:
                f.locator('#record-detail .record-locked').wait_for(timeout=7500)
                assert not p.evaluate('id=>WW.ui.vods.isUnlocked(id)',archive)
                f.locator('.record-close').click()
                assert p.evaluate('WW.desktop.browsing')
                f.locator('#home').click()
                f.locator('#page [data-room=momo]').click()
            p.wait_for_function('!WW.desktop.browsing && !WW.story.current.away')
            if active:p.wait_for_function('WW.vod.current || WW.vod.stage || document.querySelector("#vod-player")', timeout=18000)
            print('PASS archive gate')
        assert not errors,errors[:3]

# 常亮号的时间、留言和礼物要能对得上。
with room() as p:
    records=json.loads((WEB/"data/quiet_profiles.json").read_text())
    assert len(records)==len(set(p['signature'] for p in records.values()))==128
    assert len({p['posts'][0]['text'] for p in records.values()})==128
    for name,profile in records.items():
        assert profile['joined']<min(row['day'] for row in profile['gifts']+profile['posts']+profile['notes'])
        for note in profile['notes']:
            sender=records[note['from']]
            assert sender['joined']<=note['day']<1030 and note['day'] in {row['day'] for row in profile['posts']} and note['day']<=sender['posts'][0]['day']
        for gift in profile['gifts']:
            if 'to' in gift:
                assert dict(day=gift['day'],count=gift['count'],**{'from':name}) in records[gift['to']]['gifts']
    errs=client(p)

    p.set_viewport_size(dict(width=1280,height=720))
    f=p.frame_locator('#desktop-platform')
    f.locator('.featured').click()
    p.wait_for_function("WW.stage && WW.director.data.beats && !WW.ui.live.gate.isOpen()",timeout=115000)
    p.evaluate("WW.ui.viewers.show()")
    p.locator('.vw-row[data-name="今天也要早睡"]').click()
    p.locator('#quiet-profile').wait_for(timeout=5000)
    p.locator('.qp-note button').first.click()
    assert p.locator('#qp-name').inner_text()=='林间有雨'
    p.locator('.qp-back').click()
    assert p.locator('#qp-name').inner_text()=='今天也要早睡'
    p.locator('.qp-gift button').first.click()
    assert p.locator('#qp-name').inner_text() not in ['今天也要早睡','林间有雨']
    p.keyboard.press('Escape')
    p.wait_for_selector('#quiet-profile',state='detached')
    print('PASS 常亮号主页、互访、返回和关闭',flush=True)
    p.evaluate('WW.ui.viewers.show()')
    p.locator('.vw-row[data-name="在吗"]').first.click()
    assert p.locator('.mcard[aria-label="在吗"]').is_visible()
    p.evaluate('WW.ui.memberCard.close()')
    p.evaluate('WW.ui.viewers.show()')
    p.locator('.vw-row[data-name="夜航"]').first.click()
    assert p.locator('.mcard[aria-label="夜航"]').is_visible()
    p.evaluate('WW.ui.memberCard.close()')
    print('PASS 在吗与夜航仍走原资料卡')
    for width,height in [(1280,720),(1920,1080)]:
        p.set_viewport_size(dict(width=width,height=height))
        print('all',width,p.evaluate('''async names=>{
       WW.ui.viewers.show();
       const all=[...document.querySelectorAll('.vw-row')].filter(e=>names.includes(e.dataset.name));let overflow=0;
       for (const b of all){
        b.click();const box=document.querySelector('#quiet-profile');
        if(!box?.open||document.querySelector('#qp-name').textContent!==b.dataset.name)throw Error('row:'+b.dataset.name);
        if(box.scrollWidth>box.clientWidth+1)overflow++;
        WW.quietProfiles.close();
       }
       if(all.length!==128||overflow)throw Error('coverage '+all.length+' / '+overflow)
       WW.quietProfiles.open('今天也要早睡');document.documentElement.classList.add('nm-occupied');
       document.documentElement.style.setProperty('--nm-portrait','44.7% 87.5%');
       if(!getComputedStyle(document.querySelector('.qp-avatar')).backgroundImage.includes('gaze-momo'))throw Error('overlay');
       return all.length;
        }''',list(records)))
        p.wait_for_timeout(250)
        p.evaluate("document.documentElement.classList.remove('nm-occupied'); WW.quietProfiles.close()")
    p.evaluate("WW.ui.intimacy.setAllDeceasedGrey(); WW.quietProfiles.open('林间有雨')")
    assert p.locator('.qp-status span').first.inner_text()=='离线'
    print('offline ok',len(errs),errs[:3])
    assert not errs
