from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8958/site/dev/audio-test.html'
with sync_playwright() as p:
    br = p.chromium.launch(headless=True)
    page = br.new_page()
    logs = []
    page.on('console', lambda m: logs.append(m.type + ': ' + m.text))
    page.goto(URL); page.wait_for_timeout(800)
    page.evaluate("WW.audio.ambience(true); WW.audio.pen(true); WW.audio.sfx('ping'); WW.audio.music.play(0); WW.audio.cut('restore'); WW.audio.voice('x.mp3')")
    page.mouse.click(5, 5)
    page.wait_for_function('WW.audio.started === true', timeout=5000)
    page.wait_for_timeout(2500)
    print('a', page.evaluate('JSON.stringify(WW.audio._debug())'), page.evaluate('WW.audio.meter().rms'))
    page.evaluate('WW.audio.pen(false)')
    page.wait_for_timeout(1000)
    page.evaluate('WW.audio.ambience(false)')
    page.wait_for_timeout(500)
    print('b', page.evaluate('JSON.stringify(WW.audio._debug())'), page.evaluate('WW.audio.meter().rms'))
    page.wait_for_timeout(3000)
    print('c', page.evaluate('JSON.stringify(WW.audio._debug())'), page.evaluate('WW.audio.meter().rms'))
    for l in logs[-8:]: print(l)
    br.close()
