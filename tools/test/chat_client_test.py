#!/usr/bin/env python3
"""Check room dialogue requests in Chromium using a temporary FastAPI server.

Use real room scripts and a real session. Freeze the director and supply distinct
raw and reviewed replies so a client-side override is observable without a model.
"""
import json
import os
import sys
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import Route, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest'))
from play import service


@contextmanager
def run_live_server():
    # The question box checks the real counters and game receipts with fixed model decisions.
    with TemporaryDirectory() as tmp:
        choices = Path(tmp) / 'choices.json'
        choices.write_text(json.dumps({
            '门禁密码第一位是几': 'pin_digit', '阿柚，第二位是几': 'pin_digit',
            '你住的门牌第一位是几': 'room_digit', '第二位是几': 'room_digit',
            '楼下怎么出去': 'dm_655',
            '小林哪天走的': 'ask_868', '阿柚哪天走的': 'ask_655', '橘子汽水哪天走的': 'ask_412',
        }))
        with patch.dict(os.environ, MOMO_TEST_CHOICES=str(choices)):
            with service(SimpleNamespace(port=None, model=False)) as base:
                yield base


def main() -> None:
    calls = []
    errors = []

    def dialogue(route: Route) -> None:
        request = route.request
        path = urlsplit(request.url).path
        if path == '/api/board/progress':
            # This offline dialogue fixture has no nickname review model.
            route.fulfill(json={'ok': False, 'why': 'rate'})
        elif path == '/api/session':
            calls.append((path, request.post_data_json))
            route.continue_()
        elif path == '/api/mogents/turn':
            calls.append((path, request.post_data_json))
            route.fulfill(json={
                'ok': True,
                'beat': {'reply': ['审核后的回复'], 'react': 'glance', 'viewers': []},
                'stage_outcome': {
                    'ok': True, 'reply': ['未审核的回复'], 'decision': 'normal',
                    'scheduled_effectors': [{'effector_id': 'lamp_cold_out', 'delay_sec': 0}],
                },
            })
        elif path == '/api/mogents/v6-step':
            data = request.post_data_json
            calls.append((path, data))
            if data.get('paid'):
                node = {'drink':'drink', 'throw_pen':'thrown'}.get(kind, 'interrupt')
                route.fulfill(json={'ok': True, 'stage': {'node': node},
                                    'tap_kind': kind, 'tap_target': target})
            elif data['channel'] == 'qbox'  and data['text'] != '你喜欢喝热可可吗':
                route.continue_()
            else:
                answer = '私聊回复' if data['channel'].startswith('dm:') else '已经凉了，喝不下了'
                route.fulfill(json={'ok': True, 'reply': [answer], 'qbox_closed': False, 'qbox_quota': 0})
        elif path == '/api/mogents/qbox/reopen':
            calls.append((path, request.post_data_json))
            route.continue_()
        elif path in ('/api/turn', '/api/mogents/qbox'):
            errors.append(f'Unexpected dialogue endpoint {path}')
            route.abort()
        else:
            route.continue_()

    with run_live_server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.route('**/api/**', dialogue)
        page.route('**/js/main.js', lambda r: r.fulfill(
            content_type='text/javascript', body="WW.lightNow = () => 'night';"
        ))
        page.goto(base + '/?dev&pace=0.05', wait_until='domcontentloaded')
        page.evaluate("""async () => {
            await WW.ui.ready;
            WW.ui.launcher.close();
            WW.director.st.stage = 2;
            WW.director.st.name = '阿青';
            WW.director.st.qbox.history = [{q:'问题', a:'答案', at:Date.now()}];
            await Promise.all([WW.api.session(), WW.api.session()]);
            await WW.chat.respond({id:'p1', text:'今天学了多久呀', user:'阿青', self:true}, 'chat');
        }""")
        assert page.evaluate("WW.chat.recent.filter(m => m.her).map(m => m.text)") == ['审核后的回复']
        assert page.evaluate("WW.api.history().map(e => e.effectorId)") == ['lamp_cold_out']
        # 第 0 天的号叫「原主播寞寞」：叫主播不会叫到它，提到它也不算在叫她
        old = '原主播寞寞'
        said = {
            '寞寞你在写什么': '寞寞', '主播看我': '寞寞', '@寞寞 你在写什么': '寞寞', '@主播 在吗': '寞寞',
            '原主播是寞寞你害的吗': '寞寞', '@原主播寞寞 你还在吗': old, '@原主播寞寞你还在吗': old,
            '@原主播 你还在吗': old, '@之前那个主播 你还在吗': old, '@第一个寞寞 你还在吗': old,
            '原主播寞寞的号怎么还亮着': '', '原主播去哪了': '',
        }
        got = page.evaluate("ts => { WW.chat.atMe = null; return ts.map(t => WW.chat.addressee(t)); }", list(said))
        assert dict(zip(said, got)) == said, dict(zip(said, got))
        page.evaluate("WW.ui.chat.push({user:'原主播寞寞', text:'在吗', kind:'viewer', time:new Date()})")
        page.wait_for_selector('.m-name[data-user="原主播寞寞"]', state='attached')
        assert page.evaluate("""() => { const r = document.querySelector('.m-name[data-user="原主播寞寞"]').closest('.msg');
            return r.classList.contains('is-her') || !!r.querySelector('.tag-host'); }""") is False
        assert page.evaluate("WW.ui.chat.atNames().filter(n => n.includes('寞寞'))[0]") == '寞寞'
        # Every row has the icon, the seeded posts included.
        page.evaluate("WW.ui.qbox.open()")
        assert page.locator('.qa').count() == page.locator('.qa .qa-fwd').count() > 20
        page.locator('.qa-fwd').first.click()
        page.locator('.qa-to [data-who="27"]').click()
        page.wait_for_function("""WW.ui.dm.threads().find(t => t.name === '27')
            .messages.some(m => m.text === '私聊回复')""", timeout=5000)
        assert not page.locator('.dm-thread-head button').count()

        def submit(question):
            page.locator('.dlg-qbox textarea').fill(question)
            with page.expect_response('**/api/mogents/v6-step', timeout=5000) as response:
                page.locator('.qb-actions .btn').click()
            page.wait_for_function('!WW.ui.qbox.pending()', timeout=5000)
            return response.value.json()

        page.evaluate("WW.ui.qbox.open()")
        submit('你喜欢喝热可可吗')
        assert page.locator('.qa .q i').first.inner_text() == '匿名'
        assert page.locator('.qa .a span').first.inner_text() == '已经凉了，喝不下了'
        assert page.evaluate('WW.ui.qbox.unread()')
        assert not page.locator('.qbp-sheet').count()
        sid = page.evaluate("sessionStorage.getItem('momo_sid')")
        assert not errors, errors
        assert [path for path, _ in calls] == [
            '/api/session', '/api/mogents/turn', '/api/mogents/v6-step', '/api/mogents/v6-step',
        ], [path for path, _ in calls]
        public, dm, qbox = (body for _, body in calls[1:])
        step = public['stage_step']
        assert sid and all(req['sid'] == sid for req in (public, step, dm, qbox))
        assert step['channel'] == 'public' and step['text'] == public['msgs'][0]['text']
        assert step['proprioception']['posture'] and step['act'] == 2
        assert all('qbox_history' not in req for req in (step, dm, qbox))
        assert dm['channel'] == 'dm:27' and dm['forwarded_qbox'] == {'q': '问题', 'a': '答案'}
        assert qbox['channel'] == 'qbox' and qbox['text'] == '你喜欢喝热可可吗'
        # Forward an earlier exchange rather than automatically selecting the newest.
        # People already spoken to come first.
        page.locator('.qa-fwd').nth(1).click()
        names = page.locator('.qa-to .menu-item').evaluate_all('rows => rows.map(r => r.dataset.who)')
        assert names[0] == '27' and set(names) == {'27', '芝士焗饭', '小满', '夜航', '原主播寞寞', '在吗', '橘子汽水', '阿柚', '小林'}, names
        page.locator('.qa-to [data-who="27"]').click()
        page.wait_for_function("WW.ui.dm.threads().find(t => t.name === '27').messages.filter(m => m.text === '私聊回复').length === 2")
        assert calls[-1][1]['forwarded_qbox'] == {'q': '问题', 'a': '答案'}
        assert not calls[-1][1].get('forwarded_post')

        def forward(row, who):
            page.evaluate("WW.ui.qbox.open()")
            page.locator('.qa-fwd').nth(row).click()
            page.locator(f'.qa-to [data-who="{who}"]').click()
            assert page.locator('.dm-contact.is-on').get_attribute('data-who') == who
            return page.locator('.dm-msg.is-me').last

        # An old post goes out as a post, not as this run's own answer.
        forward(3, '小满')
        page.wait_for_function("WW.ui.dm.threads().find(t => t.name === '小满').messages.some(m => m.text === '私聊回复')")
        assert calls[-1][1]['channel'] == 'dm:小满' and calls[-1][1]['forwarded_post'] is True
        # Someone who left, and an old account: the card is delivered, nobody reads it, no request.
        count = len(calls)
        page.evaluate("WW.ui.dm.setStatus('夜航', 'offline')")
        nobody = ('夜航', '橘子汽水', '原主播寞寞', '在吗')
        cards = [forward(2, who).inner_text() for who in nobody]
        page.wait_for_timeout(2200)
        for who in nobody:
            sent = page.evaluate("who => WW.ui.dm.threads().find(t => t.name === who).messages", who)
            assert len(sent) == 1 and sent[0]['self'] and sent[0]['read'] is False
        assert all('转发提问箱记录' in x and '未读' in x for x in cards) and len(calls) == count
        # Their member card opens the same thread, and typing there goes nowhere either.
        for who in ('原主播寞寞', '在吗'):
            page.evaluate("who => WW.ui.memberCard.open(who)", who)
            page.locator(f'.mc-dm-btn[data-dm-target="{who}"]').click()
            assert page.locator('.dm-contact.is-on').get_attribute('data-who') == who
            page.locator('.ci-box textarea').fill('你还在吗')
            page.keyboard.press('Enter')
        page.wait_for_timeout(2200)
        for who in ('原主播寞寞', '在吗'):
            sent = page.evaluate("who => WW.ui.dm.threads().find(t => t.name === who).messages", who)
            assert [(m['self'], m['read']) for m in sent] == [(True, False)] * 2, sent
        assert len(calls) == count
        # Whoever blocked him cannot be picked.
        page.evaluate("WW.ui.dm.setStatus('芝士焗饭', 'blocked')")
        page.evaluate("WW.ui.qbox.open()")
        page.locator('.qa-fwd').first.click()
        assert page.locator('.qa-to [data-who="芝士焗饭"]').is_disabled()
        page.wait_for_timeout(100)   # the popover starts listening on the next tick
        page.keyboard.press('Escape')
        assert not page.locator('.qa-to').count() and page.evaluate('WW.ui.qbox.isOpen()')
        for who in ('夜航', '芝士焗饭'):
            page.evaluate("who => WW.ui.dm.setStatus(who, 'online')", who)
        beats = json.loads((Path(__file__).resolve().parents[2] / 'Monet/scripts/momo/act-1.json').read_text())
        expected = next(x['text'] for x in beats['welcome']['examples']
                        if x['actor'] == '提问箱' and x['channel'] == 'qbox' and x.get('intent') == 'password')

        def check_probe(question):
            result = submit(question)
            assert result['decision'] == 'probe_digit' and result['reply'] == [expected], result
            item = page.evaluate('WW.qbox.history().at(-1)')
            assert (item['q'], item['a']) == (question, expected)
            assert page.locator('.qa .a span').first.inner_text() == expected

        check_probe('门禁密码第一位是几')
        count = page.evaluate('WW.qbox.history().length')
        # Control only the minigame result. Lock, completion and reopen use the real client and server.
        page.evaluate("""() => {
            window.savedGame=WW.director.playGame;
            window.gamesStarted=[];
            WW.director.playGame=(kind,source)=>new Promise(resolve=>{
                gamesStarted.push([kind,source]);
                window.gameResult=resolve;
            });
            // 提问箱小游戏开场：她看着镜头说一句再弹游戏。这页没有舞台，只记她说了哪句
            const listeners = new Map();
            WW.stage ||= new Proxy({
                performer:{on:(key,fn)=>{listeners.set(key,fn);return ()=>listeners.delete(key)}},
                has:id=>id.startsWith('qbox_invite_t'),
                play:(id,{control}={})=>{
                    if (!id.startsWith('qbox_invite_t')) return Promise.resolve({done:false});
                    return new Promise(resolve=>{
                        listeners.get('invite_ready')();
                        const timer=setInterval(()=>{
                            if (control.release) { clearInterval(timer); resolve({done:true}); }
                        }, 10);
                    });
                }
            }, {get:(t,k)=>k in t ? t[k] : ()=>{}});
            window.says=[];
            WW.climax.say=id=>{says.push(id);return Promise.resolve();};
        }""")
        submit('阿柚，第二位是几')
        assert not page.evaluate("WW.ui.vods.isUnlocked('d0655')")
        assert page.evaluate('WW.qbox.history().length') == count
        assert page.evaluate('!WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()')
        page.wait_for_function("gamesStarted.length===1")
        assert page.evaluate("gamesStarted[0][1]")== "password"
        assert not any(path.endswith('/reopen') for path, _ in calls)
        page.evaluate("gameResult({result:'win'})")
        page.wait_for_function("!WW.ui.qbox.isLocked() && says.length===2")
        assert page.evaluate("says") == ['GM01', 'GM05']
        page.evaluate("WW.ui.qbox.open()")
        assert calls[-1][0] == '/api/mogents/qbox/reopen'
        assert calls[-1][1]['sid']==sid and calls[-1][1]['result']=='win'
        assert calls[-1][1]['game_id']
        assert page.evaluate('WW.runState.getTaints().qboxSolutionNotAsked')
        check_probe('你住的门牌第一位是几')
        assert not page.evaluate('WW.runState.getTaints().qboxSolutionNotAsked')
        assert page.evaluate('WW.qbox.history().length') == count + 1
        submit('第二位是几')
        # 第 2 级：她先摆好姿势，箱子随后才关
        page.wait_for_function('WW.ui.qbox.isLocked() && !WW.ui.qbox.isOpen()')
        assert not errors, errors
        page.wait_for_function("gamesStarted.length===2")
        page.evaluate("gameResult({result:'quit'})")
        page.wait_for_function("!WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()")
        assert page.evaluate("says") == ['GM01', 'GM05', 'GM02']
        assert sum(path.endswith('/reopen') for path, _ in calls)==1
        # Abandoning or timing out does not advance the invitation. Each retry rotates the game.
        for n, result in [(3, "quit"), (4, "win")]:
            page.evaluate("WW.ui.qbox.open()")
            page.wait_for_function(f"gamesStarted.length==={n}")
            assert page.evaluate("WW.director.st.qbox.inviteTier") == 2
            assert page.evaluate("gamesStarted.at(-1)[0] !== gamesStarted.at(-2)[0]")
            page.evaluate("result=>gameResult({result,reason:'ignored'})", result)
            page.wait_for_function(f"says.length==={n+1}")
        assert page.evaluate("says") == ['GM01', 'GM05', 'GM02', 'GM06', 'GM05']
        assert page.evaluate("!WW.ui.qbox.isLocked() && WW.director.st.qbox.quota===4")
        page.evaluate("WW.bus.emit('story:stage',{stage:3}); WW.ui.qbox.open()")
        assert page.locator('.qb-quota-chip').inner_text() == '还能问 4 次'
        page.evaluate("WW.ui.qbox.close(); WW.director.playGame=savedGame")
        # Use a real archive checkpoint. Exhausting the budget leaves the answer visible.
        stage = page.request.post(base + f"/api/mogents/story/{sid}/jump",
                                  data={"node": "archive"}, timeout=90000).json()
        assert stage["qbox_quota"] == 3
        page.evaluate("s=>{WW.qbox.sync(s); WW.ui.qbox.open()}", stage)
        for index, q in enumerate(("小林哪天走的", "阿柚哪天走的", "橘子汽水哪天走的")):
            outcome = submit(q)
            assert outcome["qbox_quota"] == 2 - index and outcome["reply"]
            assert page.evaluate("WW.ui.qbox.isLocked()") == (index == 2)
        assert page.evaluate("WW.ui.qbox.isOpen() && gamesStarted.length===4")
        assert page.locator('.qa .a span').first.inner_text() == outcome["reply"][0]
        page.evaluate("WW.ui.qbox.close()")
        # The replay hint is available for 4.5s, then both views are overwritten.
        page.evaluate("WW.vod.openDeadAccountDm('阿柚')")
        page.locator('.dm-card[data-from="阿柚"] .dm-inp').fill('楼下怎么出去')
        page.locator('.dm-card[data-from="阿柚"] .dm-send').click()
        pin = page.evaluate('WW.runState.get().doorPin')
        # The first paragraph contains the replay day, which can share the PIN prefix.
        intel = page.locator('.dm-card[data-from="阿柚"] .dm-tx .dm-me + p')
        assert pin[:2] in intel.inner_text() and pin not in intel.inner_text()
        page.wait_for_function("""WW.ui.dm.threads().find(t => t.name === '阿柚').status === 'deleted'""", timeout=7000)
        assert intel.inner_text() == '[该消息已被删除]'
        assert page.evaluate("""WW.ui.dm.threads().find(t => t.name === '阿柚').messages.at(-1).kind""") == 'deleted'
        assert page.evaluate("""WW.ui.dm.threads().find(t => t.name === '27').messages.at(-1).text""") == '私聊回复'
        # Use the real director, command parser, points menu and action layer.
        # Keep the renderer promise pending until the cup is back on the desk.
        page.evaluate("""() => {
            WW.stage ||= {};
            Object.assign(WW.stage, {
                setTapTier(){}, sideScreen(){}, monitorScreen(){}, has:()=>true, hasPlan:()=>false,
                penHolder:{setHeroOffscreen(){}},
                cancelClip:id=>clips.push('stop '+id),
                play(id){
                    clips.push(id);
                    if(id==='tap_fingers_desk_2tier') return Promise.resolve({done:true});
                    return new Promise(resolve=>window.finish=()=>resolve({done:true}));
                },
            });
            WW.audio.sfx=(id,opts)=>{if(id==='breath_in') breaths.push(opts.bus);};
            WW.story.update=async res=>{
                off.forEach(fn=>fn());
                await WW.director.present({s:{...res.stage,lines:[]},valid:()=>true});
                window.settled=true;
            };
            window.beginTap=async()=>{
                Object.assign(window,{clips:[],breaths:[],off:[],finish:null,settled:false});
                WW.ui.points.set(400);
                await WW.director.present({
                    s:{node:'tapping',lines:[]},valid:()=>true,cleanup:fn=>off.push(fn),
                    later:()=>{},on:(e,f)=>off.push(WW.bus.on(e,f))
                });
            };
        }""")
        for order, kind, target, clip, cost in [
            ('/80','drink','杯子','sip',80),
            ('/150','gesture','','gesture',150),
            ('finger_heart','gesture','','gesture',200),
            ('turn','face','','face',250),
            ('look','face','','face',300),
            ('song','speak','','voice',120),
            ('/200 比心','gesture','','gesture',200),
            ('/200 拿起书','reach','书','book',200),
            ('/200 戴耳机','reach','耳机','headphones',200),
            ('/200 拿手机','reach','手机','phone',200),
            ('/200 理头发','reach','头发','hair',200),
            ('/200 摸笔筒','reach','笔筒','holder',200),
            ('/200 喝口水','drink','杯子','sip',200),
            ('/200 站起来','stand','','stand',200),
            ('/200 靠近一点','lean','','lean',200),
            ('/200 点点头','face','','face',200),
            ('/200 唱首歌','speak','','voice',200),
            ('/200 把笔筒扔过来','throw_object','笔筒','throw_holder',200),
            ('/200 扔书','throw_object','书','throw_book',200),
            ('/200 扔杯子','throw_object','杯子','throw_cup',200),
            ('/200 把笔扔出来','throw_pen','笔','pen',200),
            ('/200 xyz','unknown','','unknown',200),
        ]:
            before = len(calls)
            page.evaluate("beginTap()")
            assert not page.evaluate("WW.action.request('sip',{source:'chat'}).handled")
            page.evaluate("""order=>{
                if(order.startsWith('/')) WW.command.run(order);
                else WW.ui.points.redeemKey(order);
            }""", order)
            page.wait_for_function('!!window.finish')
            expected = 'act3_double_throw_pen' if clip == 'pen' else 'act3_tap_' + clip
            assert page.evaluate('clips') == ['tap_fingers_desk_2tier', 'stop tap_fingers_desk_2tier', expected], order
            assert page.evaluate('breaths') == (['actions'] if kind == 'speak' else [])
            assert page.evaluate('WW.ui.points.get()') == 400 - cost
            assert not page.evaluate('settled')
            if clip == 'throw_cup':
                page.evaluate('finish()')
                page.wait_for_function("clips.at(-1)==='act3_tap_sip'")
                assert not page.evaluate('settled')
            page.evaluate('finish()')
            page.wait_for_function('window.settled')
            assert len(calls) == before + 1, order
            assert calls[-1][1]['paid'] and calls[-1][1]['window_tag'] == 'tapping_crisis'
        assert page.evaluate("""() => {
            const old = Date.now() - 60000;
            const prior = WW.ui._.timeLabel(old);
            WW.ui.live.nextStream();
            const shifted = WW.ui._.timeLabel(Date.now());
            const unchanged = WW.ui._.timeLabel(old) === prior;
            WW.bus.emit('story:stage', {stage: 1});
            const now = new Date();
            return shifted === '21:00' && unchanged && +WW.clock.streamTime(now) === +now;
        }""")
        assert not errors, errors
        browser.close()
    print('PASS shared session, reviewed chat, anonymous questions, door and room locks, forwarding, DM deletion and paid rescue')


if __name__ == '__main__':
    main()
