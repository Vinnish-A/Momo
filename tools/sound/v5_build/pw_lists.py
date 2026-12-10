import json
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8958/site/dev/audio-test.html'
with sync_playwright() as p:
    br = p.chromium.launch(headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    page = br.new_page()
    logs, errs = [], []
    page.on('console', lambda m: logs.append(m.type + ': ' + m.text))
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(URL); page.wait_for_timeout(800)
    page.mouse.click(5, 5)
    page.wait_for_function('WW.audio.started === true', timeout=5000)
    for lst in ['now', 'break', 'guitar', 'synth']:
        page.evaluate(f"WW.audio.music.play(0, {{list: '{lst}'}}); 0")
        page.wait_for_timeout(2500)
        cur = page.evaluate('WW.audio.music.current()')
        pos = page.evaluate('WW.audio.music.position()')
        m = page.evaluate('WW.audio.meter().rms')
        print(lst, json.dumps(cur, ensure_ascii=False), 'pos %.2f/%.1f' % (pos['t'], pos['dur']), 'rms %.1f' % m)
    page.evaluate('WW.audio.music.stop(); 0')
    print('page errors:', errs)
    print('\n'.join(l for l in logs if 'warn' in l or 'error' in l))
    br.close()
