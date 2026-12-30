"""桌面免注册试玩。走真实选择、移动、长按信箱和拾钥匙，按楼内时钟验完整的掩护队列。"""
from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


def check(page, base, mode, people):
    page.goto(base + '/dev/tongzilou.html', wait_until='commit')
    page.locator(f'#trial button[value="{mode}"]').click()
    page.wait_for_selector('#trial', state='detached')
    page.evaluate("async()=>{await tongzilouLab.whenAssetsReady()}")
    state = page.evaluate('tongzilouLab.getState()')
    queue = state['screamQueueRemaining']
    assert sorted(queue) == sorted(people) and not state['monster']['active']
    assert state['zone'] == 'porch' and state['firstLight'] is None
    page.keyboard.down('w')
    page.wait_for_function('z=>tongzilouLab.getState().pos.z < z - .1', arg=state['pos']['z'])
    page.keyboard.up('w')
    page.evaluate("""()=>{
      const l=tongzilouLab;
      l.setPaused(true);
      window.focusBox=i=>{
        const w=l.getPorchMailboxes()[i].worldPos;
        l.setPose({x:w.x+1.05,z:w.z,yaw:Math.PI/2,pitch:Math.atan2(w.y-1.66,1.05),zone:'porch',floor:1,y:0});
        l.step(3,null,true);
      };
      window.noHint=()=>!document.querySelector('#diegetic-hint.visible') &&
        !document.getElementById('diegetic-hint').textContent && !!document.querySelector('#reticle.focus');
    }""")
    boxes = page.evaluate("tongzilouLab.getPorchMailboxes()")
    rusty = next(b for b in boxes if b['state'] == 'rusted_swollen_multi_yank' and not b['hasKey'])
    page.evaluate('focusBox', rusty['index'])
    assert page.evaluate('noHint()')
    page.keyboard.down('e')
    for _ in range(5):
        assert page.evaluate('(tongzilouLab.step(30,null,true),noHint())')
    page.keyboard.up('e')
    assert page.evaluate('tongzilouLab.getPorchMailboxes()')[rusty['index']]['isOpened']

    key = state['keySlotIndex']
    page.evaluate('focusBox', key)
    for _ in range(3):
        page.keyboard.press('e')
        assert page.evaluate('(tongzilouLab.step(35,null,true),noHint())')
        if page.evaluate('tongzilouLab.getPorchMailboxes()')[key]['keyRevealed']:
            break
    assert not page.evaluate('tongzilouLab.getState().hasPorchKey')
    page.keyboard.press('e')
    assert page.evaluate('(tongzilouLab.step(3,null,true),noHint() && tongzilouLab.getState().hasPorchKey)')
    assert page.evaluate("localStorage.getItem('momo_run_state')") == '{"sid":"fixture"}'
    assert page.evaluate("sessionStorage.getItem('momo_session_taints')") is None
    print('PASS', mode, '步行、持续拉动、钥匙滑出和拾取，无提示', flush=True)

    # 重置门廊，排除选模式和测试拉箱花掉的时间。每秒检查一次，不替换追逐逻辑。
    elapsed = page.evaluate("""()=>{
      const l=tongzilouLab;
      l.rerollSeed(l.getState().seed);
      const delays=[];
      let s=l.getState();
      const queue=s.screamQueueRemaining;
      for(let n=0;n<queue.length;n++){
        let seconds=0;
        do {
          if(s.firstLight!==null || s.monster.active || s.endingTriggered)throw Error('提前回楼');
          s=l.step(60,null,true);
          seconds++;
        } while(s.screamHarvested.length===n && seconds<=110);
        if(s.screamHarvested[n]!==queue[n] || !s.recentFoley.some(k=>k.startsWith('scream_far_')))
          throw Error('漏掉掩护或声响');
        delays.push(seconds);
      }
      if(s.firstLight===null || s.screamQueueRemaining.length)throw Error('队列清空后没有回来');
      return delays;
    }""")
    assert len(elapsed) == len(people) and all(60 <= sec <= 110 for sec in elapsed), elapsed
    print('PASS', mode, '各人掩护秒数', elapsed, flush=True)


with run_live_server() as base, sync_playwright() as pw:
    browser = launch(pw)
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.set_default_timeout(150000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append('试玩接入正式剧情') if '/api/mogents/story/' in r.url else None)
    page.add_init_script("""localStorage.setItem('momo_run_state','{"sid":"fixture"}');
                            sessionStorage.setItem('momo_sid','fixture')""")
    check(page, base, 'easy', ['27', '小满', '芝士焗饭', '夜航'])
    check(page, base, 'normal', ['27', '小满'])
    assert not errors, errors
    browser.close()
