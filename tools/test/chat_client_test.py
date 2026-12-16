#!/usr/bin/env python3
"""Check room dialogue requests in Chromium using a temporary FastAPI server.

Use real room scripts and a real session. Freeze the director and supply distinct
raw and reviewed replies so a client-side override is observable without a model.
"""
from urllib.parse import urlsplit

from playwright.sync_api import Route, sync_playwright

from frontend_acceptance_test import run_live_server


def main() -> None:
    calls = []
    errors = []

    def dialogue(route: Route) -> None:
        request = route.request
        path = urlsplit(request.url).path
        if path == '/api/session':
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
            if data.get('paid') and data['text'] == '站起来':
                route.fulfill(json={'ok': True, 'decision': 'paid_action'})
            elif data.get('paid'):
                route.fulfill(json={'ok':True,'reply':['我试试'],'motions_v2_plan':{
                    'requested_action':{'code':'M04','id':'m04_flower_hands'}}})
            elif data['channel'] == 'qbox'  and data['text'] != '你喜欢喝热可可吗':
                route.continue_()
            else:
                answer = '私聊回复' if data['channel'].startswith('dm:') else '已经凉了，喝不下了'
                route.fulfill(json={'ok': True, 'reply': [answer]})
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
        assert page.evaluate("WW.ui.dm.forwardLatestQbox('27')")
        page.wait_for_function("""WW.ui.dm.threads().find(t => t.name === '27')
            .messages.some(m => m.text === '私聊回复')""", timeout=5000)

        def submit(question):
            page.locator('.dlg-qbox textarea').fill(question)
            with page.expect_response('**/api/mogents/v6-step', timeout=5000):
                page.locator('.qb-actions .btn').click()
            page.wait_for_function('!WW.ui.qbox.pending()', timeout=5000)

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
        page.locator('.qa-forward').nth(1).select_option('27')
        page.wait_for_function("WW.ui.dm.threads().find(t => t.name === '27').messages.filter(m => m.text === '私聊回复').length === 2")
        assert calls[-1][1]['forwarded_qbox'] == {'q': '问题', 'a': '答案'}
        page.evaluate("WW.ui.qbox.open()")
        submit('门禁密码第一位是几')
        import json
        from pathlib import Path
        beats=json.loads((Path(__file__).resolve().parents[2] / 'Monet/scripts/momo/act-1.json').read_text())
        expected=next(x['text'] for x in beats['welcome']['examples'] if x.get('intent')=='password')
        assert page.evaluate('WW.qbox.history().at(-1).a') == expected
        count = page.evaluate('WW.qbox.history().length')
        # Control only the minigame result. Lock, completion and reopen use the real client and server.
        page.evaluate("""() => {
            window.savedGame=WW.director.playGame;
            window.gamesStarted=[];
            WW.director.playGame=(kind,source)=>new Promise(resolve=>{
                gamesStarted.push([kind,source]);
                window.gameResult=resolve;
            });
        }""")
        submit('阿柚，第二位是几')
        assert not page.evaluate("WW.ui.vods.isUnlocked('d0655')")
        assert page.evaluate('WW.qbox.history().length') == count
        assert page.evaluate('!WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()')
        page.wait_for_function("gamesStarted.length===1")
        assert page.evaluate("gamesStarted[0][1]")== "password"
        assert not any(path.endswith('/reopen') for path, _ in calls)
        page.evaluate("gameResult({result:'win'})")
        page.wait_for_function("WW.ui.qbox.isOpen() && !WW.ui.qbox.isLocked()")
        assert calls[-1][0] == '/api/mogents/qbox/reopen'
        assert calls[-1][1]['sid']==sid and calls[-1][1]['result']=='win'
        assert calls[-1][1]['game_id']
        assert page.evaluate('WW.runState.getTaints().qboxSolutionNotAsked')
        submit('你住的门牌第一位是几')
        assert not page.evaluate('WW.runState.getTaints().qboxSolutionNotAsked')
        assert page.evaluate('WW.qbox.history().length') == count + 1
        submit('第二位是几')
        assert page.evaluate('WW.ui.qbox.isLocked() && !WW.ui.qbox.isOpen()')
        assert not errors, errors
        page.wait_for_function("gamesStarted.length===2")
        page.evaluate("gameResult({result:'quit'})")
        page.wait_for_function("WW.ui.qbox.isOpen() && WW.ui.qbox.isLocked()")
        assert sum(path.endswith('/reopen') for path, _ in calls)==1
        page.evaluate("WW.ui.qbox.close(); WW.director.playGame=savedGame")
        # A public warning is erased, while 27's punctuation and live conversation remain.
        page.evaluate("""() => {
            WW.director.st.stage = 3;
            WW.director.st.said.zaima = true;
            window.dotId = WW.chat.viewerSays('27','。',{now:true});
            window.warning = WW.director.dev.beat('rule27Beat');
        }""")
        page.wait_for_function("""WW.chat.recent.some(m => m.user === '27' && m.text.includes('送她走')
            && WW.ui.chat.get(m.id)?.kind === 'deleted')""")
        assert page.evaluate("WW.ui.chat.get(window.dotId).text") == '。'
        # The replay hint is available for 4.5s, then both views are overwritten.
        page.evaluate("WW.vod.openDeadAccountDm('阿柚')")
        page.locator('.dm-card[data-from="阿柚"] .dm-inp').fill('楼下怎么出去')
        page.locator('.dm-card[data-from="阿柚"] .dm-send').click()
        pin = page.evaluate('WW.runState.get().doorPin')
        intel = page.locator('.dm-card[data-from="阿柚"] .dm-tx')
        assert pin[:2] in intel.inner_text() and pin not in intel.inner_text()
        page.wait_for_function("""WW.ui.dm.threads().find(t => t.name === '阿柚').status === 'deleted'""", timeout=7000)
        assert pin[:2] not in intel.inner_text()
        assert page.evaluate("""WW.ui.dm.threads().find(t => t.name === '阿柚').messages.at(-1).kind""") == 'deleted'
        assert page.evaluate("""WW.ui.dm.threads().find(t => t.name === '27').messages.at(-1).text""") == '私聊回复'
        # Unpaid public requests cannot interrupt tapping. A custom command spends 200.
        page.evaluate("""() => {
            // main.js is disabled. Supply only the renderer callbacks for the requested plan.
            window.plans=[];
            WW.stage ||= {};
            WW.stage.hasPlan=id=>id==='M04';
            WW.stage.runPlan=async id=>{ plans.push(id); return {done:true}; };
            WW.ui.points.set(220);
            WW.stage.setTapTier=()=>{};
            WW.stage.play=async ()=>({done:true});
            window.off=[]; window.crisis = WW.director.present({
                s:{node:'tapping',lines:[]},valid:()=>true,cleanup:fn=>off.push(fn),later:()=>{},on:(e,f)=>off.push(WW.bus.on(e,f))
            });
        }""")
        page.wait_for_function("WW.director.cheeseRescueWindow?.active", timeout=6000)
        assert not page.evaluate("WW.director.cheeseRescueWindow.rescue('sip', 'chat')")
        assert page.evaluate("WW.command.run('/200 摇花手')").get('mode') == 'tapping'
        page.wait_for_function("plans.length===1",timeout=4000)
        assert not page.evaluate("WW.director.st.cheeseAlive")  # A local action alone cannot decide the outcome.
        assert page.evaluate('plans')==['M04']
        assert page.evaluate('WW.ui.points.get()') == 20
        assert calls[-1][1]['paid'] and calls[-1][1]['window_tag'] == 'tapping_crisis'
        # A second window tests the real director listener with an unplanned paid request.
        page.evaluate("""() => {
            off.forEach(fn=>fn());
            WW.ui.points.set(220);
            window.clips=[];
            WW.stage.has=id=>['wave_small','tap_fingers_desk_2tier'].includes(id);
            WW.stage.cancelClip=id=>clips.push('stop '+id);
            WW.stage.play=async id=>{clips.push(id); return {done:true};};
            WW.director.present({
                s:{node:'tapping',lines:[]},valid:()=>true,cleanup:()=>{},later:()=>{},on:WW.bus.on
            });
        }""")
        assert page.evaluate("WW.command.run('/200 站起来')")['ok']
        assert page.evaluate('clips') == ['tap_fingers_desk_2tier', 'stop tap_fingers_desk_2tier', 'wave_small']
        assert page.evaluate('WW.ui.points.get()') == 20
        assert not errors, errors
        browser.close()
    print('PASS shared session, reviewed chat, anonymous questions, door and room locks, forwarding, DM deletion and paid rescue')


if __name__ == '__main__':
    main()
