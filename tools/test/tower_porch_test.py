#!/usr/bin/env python3
"""筒子楼一楼铁门外：拖动只转视角；准星指着谁才提示谁；拉信报箱没有文字提示；磨亮的键就是密码；不开门她会来，开了门就不来。"""
import math
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server

with run_live_server() as base, sync_playwright() as pw:
    b = launch(pw)
    g = b.new_page(viewport={"width": 1280, "height": 720})
    g.set_default_timeout(120000)
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=27&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();
      window.at=(x,z,yaw,pitch=0,zone='porch')=>l.setPose({x,z,yaw,pitch,zone,floor:1,y:0});
      window.hint=()=>{l.step(3,null,true);const e=document.getElementById('diegetic-hint');return e.className.includes('visible')?e.textContent:''};
      window.boxes=()=>l.getPorchMailboxes();
      window.modal=()=>['keypad-modal','carrier-modal'].find(i=>document.getElementById(i).classList.contains('open'))||''}""")

    def drag_view():
        g.mouse.move(640, 360)
        g.mouse.down()
        g.mouse.move(560, 360, steps=8)
        g.mouse.up()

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
    assert not face(target) and g.locator('#reticle').get_attribute('class') == 'focus'
    before = g.evaluate("tongzilouLab.getState().yaw")
    drag_view()
    drag = g.evaluate("tongzilouLab.getState().yaw") - before
    assert abs(drag) > .15
    assert [x['yankCount'] for x in g.evaluate("boxes()")] == [x['yankCount'] for x in box]
    assert not any(x['isOpened'] for x in g.evaluate("boxes()") if x['state'] != 'open_broken')

    # 开、合、卡住或锈死都只能看动作、听声音，箱号和状态不写到准星上。
    sounds = {'smooth_ajar': 'mailbox_open_smooth_', 'locked_cylinder_jiggle': 'mailbox_lock_jiggle',
              'welded_rusted_shut': 'mailbox_welded_thud', 'bent_false_hope_jam': 'mailbox_jam_rattle',
              'rusted_swollen_multi_yank': 'mailbox_rust_tug_1'}
    for state, sound in sounds.items():
        x = next(x for x in box if x['state'] == state and not x['hasKey'])
        assert not face(x)
        g.mouse.click(640, 360)
        assert not g.evaluate("hint()"), state
        assert any(key.startswith(sound) for key in g.evaluate("tongzilouLab.getState().recentFoley")), state
        g.evaluate("tongzilouLab.step(90,null,true)")
        now = g.evaluate("boxes()")[x['index']]
        assert (now['angleDeg'] > 40) == (state == 'smooth_ajar'), (state, now)
    x = next(x for x in box if x['state'] == 'open_broken')
    assert not face(x)
    g.mouse.click(640, 360); assert not g.evaluate("modal()")

    # 同样的拖动距离，半档灵敏度转过的角度减半。
    g.locator('#view-controls summary').click()
    g.locator('#look-speed').fill('50')
    assert g.evaluate("WW.store.get('ui.lookSpeed')") == 50
    face(target)
    drag_view()
    assert math.isclose(g.evaluate("tongzilouLab.getState().yaw") - before, drag / 2, abs_tol=.001)

    # 蹲下后对准最下面一排，镜头和实际命中点一起降低。
    g.keyboard.press('c')
    midway = g.evaluate('tongzilouLab.step(6,null,true).eyeHeight')
    assert .98 < midway < 1.66, midway
    eye = g.evaluate('tongzilouLab.step(15,null,true).eyeHeight')
    assert math.isclose(eye, .98)
    w = box[-1]['worldPos']
    g.evaluate(f"at({w['x'] + 1.05},{w['z']},Math.PI/2,{math.atan2(w['y'] - eye, 1.05)})")
    assert not g.evaluate("hint()") and g.locator('#reticle').get_attribute('class') == 'focus'
    g.keyboard.press('c')
    assert g.evaluate('tongzilouLab.step(20,null,true).eyeHeight') == 1.66

    # 准星：对着催缴单才提示催缴单；背对着不提示；隔着铁门那道墙读不到门里的通知
    g.evaluate("at(-1.3,8,0,-.1)"); assert '催缴单' in g.evaluate("hint()")
    g.evaluate("at(-1.3,8,Math.PI)"); assert '催缴单' not in g.evaluate("hint()")
    for yaw in (0, .3, -.3):
        g.evaluate(f"at(1.2,7.1,{yaw})"); assert '通知' not in g.evaluate("hint()")

    # 有人掩护时能翻到钥匙，解锁、走入长廊也不会提前开追。
    s = g.evaluate("""()=>{const l=tongzilouLab;
      l.step(40*60,null,true);
      const k=l.getState().keySlotIndex;
      for(let i=0;i<3&&!l.getPorchMailboxes()[k].isOpened;i++)l.interactMailboxByIndex(k);
      l.interactMailboxByIndex(k);l.usePorchKeyOn1FDoor();l.step(45,null,true);
      at(0,8,0,0);return l.step(300,{forceFwd:true,yaw:0},true);
    }""")
    assert s['unlock1FMethod'] == 'brass_key' and s['zone'] == 'corridor'
    assert s['screamQueueRemaining'] == ['27'] and not s['monster']['active'] and s['firstLight'] is None

    # 最后一位被找上时，停在密码盘里也听得见惨叫，随后才开始门外逼近。
    g.evaluate("""()=>{const l=tongzilouLab;l.reset1FDoorForTest();l.rerollSeed(77);
      at(.96,8,0,-.22);}""")
    g.keyboard.press('e')
    assert g.evaluate("modal()") == 'keypad-modal'
    s = g.evaluate("""()=>{const l=tongzilouLab;let s=l.step(59*60,null,true);
      if (!s.screamQueueRemaining.length) throw Error('援助不足 60 秒');
      for(let t=59;t<=110&&s.screamQueueRemaining.length;t++)s=l.step(60,null,true);
      return l.step(28*60,null,true);}""")
    assert s['screamHarvested'] == ['27'] and s['firstLight'] == 0 and not s['hunt']['events']
    assert g.evaluate("tongzilouLab.step(130,null,true).hunt.events.at(-1)") == 'doorstep'
    g.keyboard.press('Escape')
    print('PASS 钥匙开门、援助延迟和最后一声惨叫后的门外逼近', flush=True)
    g.goto(base + '/dev/tongzilou.html?dev&paused=1&exited=&seed=77&room=0411')
    g.wait_for_function('!!window.tongzilouLab')
    g.evaluate("""async()=>{const l=tongzilouLab;await l.whenAssetsReady();
      window.at=(x,z,yaw,pitch=0,zone='porch')=>l.setPose({x,z,yaw,pitch,zone,floor:1,y:0});
      window.modal=()=>document.querySelector('.overlay-backdrop.open')?.id||'';}""")
    # 无援助，落地就听见尖啸。
    g.evaluate("""()=>{const l=tongzilouLab;l.sound(1);
      at(-.3,7.62,Math.PI/2,-.1);
      window.advance=n=>l.step(n,null,true);
      window.sounds=()=>l.foley.eventLog.map(e=>e.key);
    }""")
    g.evaluate("advance(4*60)")
    assert g.evaluate("sounds().some(k=>k.startsWith('shriek_chase_')) && !sounds().some(k=>k.startsWith('step_barefoot_'))")
    s = g.evaluate("advance(25*60)")
    assert not s['hunt']['events'], s['hunt']['events']
    assert g.evaluate("sounds().some(k=>k.startsWith('step_barefoot_')) && sounds().includes('nail_scratch_plaster') && sounds().includes('cloth_linen_rustle_2')")
    s = g.evaluate("advance(100)")
    assert s['hunt']['events'] == ['doorstep'] and g.evaluate("sounds().includes('breath_creepy')")
    s = g.evaluate("tongzilouLab.step(60,{yaw:Math.PI},true)")
    assert s['hunt']['events'][-1] == 'doorstep-lunge' and not s['endingTriggered'], s['hunt']
    shown = "['reticle','diegetic-hint','view-controls'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none')"
    assert not g.evaluate(shown), '她扑过来，准星、提示和视角设置都收掉'
    g.evaluate("new MutationObserver(()=>{window.face||=!!document.querySelector('#grabbed canvas')}).observe(document.body,{childList:true,subtree:true})")
    assert g.evaluate("tongzilouLab.step(360,null,true).endingTriggered") == 'DEAD_END'
    # 抓到手：先是她的脸贴满屏幕，再黑，再出死亡页
    assert g.evaluate("!!document.getElementById('grabbed') && !document.querySelector('#ending-modal.open')")
    g.wait_for_selector('#ending-modal.open'); assert g.evaluate('window.face')
    assert not g.evaluate("!!document.getElementById('grabbed')")
    g.click('#ending-restart-btn')
    assert len(g.evaluate(shown)) == 3, '重来以后准星、提示和视角设置要回来'

    # 重试时一直盯着密码盘也会被抓。最后一秒输对则能逃走。
    def keypad():
        g.evaluate("at(.96,8,0,-.22)")
        g.keyboard.press('e')
        assert g.evaluate("modal()") == 'keypad-modal'

    keypad()
    g.evaluate("advance(34*60)")
    assert g.evaluate("modal()") == 'keypad-modal'
    s = g.evaluate("advance(2*60)")
    assert s['hunt']['events'][-1] == 'doorstep-lunge' and not g.evaluate("modal()")
    g.evaluate("advance(360)")
    g.wait_for_selector('#ending-modal.open')
    g.click('#ending-restart-btn')

    keypad()
    g.evaluate("advance(15*60)")
    g.keyboard.type('0000')
    assert g.inner_text('#kp-lcd-readout') == 'ERR'
    g.keyboard.press('Escape')
    keypad()
    g.evaluate("advance(4*60)")
    g.keyboard.type(code)
    assert g.inner_text('#kp-lcd-readout') == 'ERR'
    g.evaluate("advance(15*60)")
    assert g.inner_text('#kp-lcd-readout') == '----'
    code = g.evaluate("tongzilouLab.getState().keypadCode")
    for digit in code:
        g.locator(f'[data-kp="{digit}"]').click()
    assert not g.evaluate('modal()')
    count = g.evaluate("tongzilouLab.getState().hunt.events.length")
    s = g.evaluate("advance(4*60)")
    assert s['ironDoorUnlocked'] and len(s['hunt']['events']) == count and not s['endingTriggered']
    # 门厅正对长廊中点，能直接看到第一盏灯下的她。
    g.evaluate("at(0,0,-Math.PI/2,0,'corridor')")
    s = g.evaluate("advance(90)")
    assert s['wraithPose'] and s['monster']['x'] > 0 and not s['monster']['active']
    assert g.evaluate("advance(360).monster.active")
    assert not errors, errors
    b.close()
print('PASS 信报箱、门外逼近、回头扑杀、密码盘超时、输错重试和长廊照面')
