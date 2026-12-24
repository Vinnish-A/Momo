#!/usr/bin/env python3
"""筒子楼一楼铁门外：拖动只转视角；准星指着谁才提示谁；每格信报箱说的和做的一样；磨亮的键就是密码；不开门她会来，开了门就不来。"""
import math
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server

with run_live_server() as base, sync_playwright() as pw:
    b = pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
    c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    g = c.new_page(); g.set_default_timeout(120000)
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();
      window.at=(x,z,yaw,pitch=0,zone='porch')=>l.setPose({x,z,yaw,pitch,zone,floor:1,y:0});
      window.hint=()=>{l.step(130,null,true);const e=document.getElementById('diegetic-hint');return e.className.includes('visible')?e.textContent:''};
      window.boxes=()=>l.getPorchMailboxes();
      window.modal=()=>['keypad-modal','carrier-modal'].find(i=>document.getElementById(i).classList.contains('open'))||''}""")
    cdp = c.new_cdp_session(g)

    def touch(kind, *p):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': p[0], 'y': p[1]}] if p else []})

    def tap(x=195, y=380):
        touch('touchStart', x, y); touch('touchEnd')

    def face(box):
        w = box['worldPos']
        g.evaluate(f"at({w['x'] + 1.05},{w['z']},Math.PI/2,{math.atan2(w['y'] - 1.66, 1.05)})")
        return g.evaluate("hint()")

    # 密码键：磨亮的四个就是这一局的密码，都在 1–8 里
    worn, code = g.evaluate("[[...document.querySelectorAll('#kp-grid .worn-key')].map(e=>e.dataset.kp),tongzilouLab.getState().keypadCode]")
    assert sorted(worn) == sorted(code) and set(code) <= set('12345678'), (worn, code)

    # 拖动转视角，不动箱门
    box = g.evaluate("boxes()")
    target = next(x for x in box if x['state'] == 'smooth_ajar' and not x['hasKey'])
    assert target['label'] in face(target)
    before = g.evaluate("tongzilouLab.getState().yaw")
    touch('touchStart', 195, 380)
    for i in range(1, 9):
        touch('touchMove', 195 - i * 10, 380)
    touch('touchEnd')
    assert abs(g.evaluate("tongzilouLab.getState().yaw") - before) > .15
    assert [x['yankCount'] for x in g.evaluate("boxes()")] == [x['yankCount'] for x in box]
    assert not any(x['isOpened'] for x in g.evaluate("boxes()") if x['state'] != 'open_broken')

    # 每种箱子点一下：字和箱门对得上
    says = {'smooth_ajar': '拉开了', 'locked_cylinder_jiggle': '锁着', 'welded_rusted_shut': '锈死了', 'bent_false_hope_jam': '弹回去', 'rusted_swollen_multi_yank': '松了一点'}
    for state, word in says.items():
        x = next(x for x in box if x['state'] == state and not x['hasKey'])
        face(x); tap(); text = g.evaluate("(tongzilouLab.step(2,null,true),document.getElementById('diegetic-hint').textContent)")
        g.evaluate("tongzilouLab.step(90,null,true)")
        now = g.evaluate("boxes()")[x['index']]
        assert word in text and '[E]' not in text, (state, text)
        assert (now['angleDeg'] > 40) == (state == 'smooth_ajar'), (state, now)
    g.wait_for_timeout(2500)   # 上一句反馈先退掉
    x = next(x for x in box if x['state'] == 'open_broken')
    text = face(x); assert '[点一下] 看里面的纸' in text, text
    tap(); assert g.evaluate("modal()") == 'carrier-modal'
    g.wait_for_timeout(400); tap(195, 838); assert not g.evaluate("modal()")

    # 准星：对着催缴单才提示催缴单；背对着不提示；隔着铁门那道墙读不到门里的通知
    g.evaluate("at(-1.3,8,0,-.1)"); assert '催缴单' in g.evaluate("hint()")
    g.evaluate("at(-1.3,8,Math.PI)"); assert '催缴单' not in g.evaluate("hint()")
    for yaw in (0, .3, -.3):
        g.evaluate(f"at(1.2,7.1,{yaw})"); assert '通知' not in g.evaluate("hint()")

    # 不开门：她走到身后，等玩家回头才扑
    walk = """()=>{at(-.3,7.62,Math.PI/2,-.1);const l=tongzilouLab;let s;
      for(let t=0;t<200;t++){s=l.step(60,null,true);if(s.hunt.events.length)return [t,s.hunt.events,s.monster.mode]}return [-1]}"""
    g.evaluate("tongzilouLab.sound(1)")
    t, events, mode = g.evaluate(walk)
    assert 100 < t < 180 and events == ['doorstep'], (t, events)
    s = g.evaluate("tongzilouLab.step(60,{yaw:Math.PI},true)")
    assert s['hunt']['events'][-1] == 'doorstep-lunge' and not s['endingTriggered'], s['hunt']
    shown = "['reticle','diegetic-hint','touch-controls'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none')"
    assert not g.evaluate(shown), '她扑过来，准星、提示和按键都收掉'
    g.evaluate("new MutationObserver(()=>{window.face||=!!document.querySelector('#grabbed canvas')}).observe(document.body,{childList:true,subtree:true})")
    assert g.evaluate("tongzilouLab.step(360,null,true).endingTriggered") == 'DEAD_END'
    # 抓到手：先是她的脸贴满屏幕，再黑，再出死亡页
    assert g.evaluate("!!document.getElementById('grabbed') && !document.querySelector('#ending-modal.open')")
    g.wait_for_selector('#ending-modal.open'); assert g.evaluate('window.face')
    assert not g.evaluate("!!document.getElementById('grabbed')")
    g.click('#ending-restart-btn')
    assert len(g.evaluate(shown)) == 3, '重来以后按键要回来'

    # 开了门跑进走廊：换成走廊里的第一次照面，门外那一下不演
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    s = g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();l.sound(1);l.step(600,null,true);
      l.submitKeypadCode(l.getState().keypadCode);l.setPose({x:-14,z:0,y:0,floor:1,yaw:-Math.PI/2,zone:'corridor'});return l.step(600,{live:true},true)}""")
    assert 'doorstep' not in s['hunt']['events'] and s['monster']['active'], s['hunt']
    assert not errors, errors
    b.close()
print('PASS 拖动、准星、信报箱、磨损键、门外压力')
