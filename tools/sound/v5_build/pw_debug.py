from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8958/site/dev/audio-test.html'
with sync_playwright() as p:
    br = p.chromium.launch(headless=True)
    page = br.new_page()
    logs = []
    page.on('console', lambda m: logs.append(m.type + ': ' + m.text))
    page.on('pageerror', lambda e: logs.append('PAGEERROR ' + str(e)))
    page.goto(URL); page.wait_for_timeout(500)
    page.mouse.click(5, 5)
    page.wait_for_function('WW.audio.started === true', timeout=5000)
    page.evaluate("document.getElementById('testlist').click()")
    page.evaluate("window.__ev = []; WW.bus.on('*', (e, p) => window.__ev.push([e, p]))")
    page.evaluate('WW.audio.music.play(0)')
    page.wait_for_timeout(2000)
    page.evaluate("WW.bus.emit('test:x', 1)"); print(page.evaluate('JSON.stringify(window.__ev)')); print(page.evaluate("document.getElementById('log').textContent"))
    print(page.evaluate('JSON.stringify(WW.audio.music.current())'))
    page.evaluate('WW.audio.pen(true)'); page.wait_for_timeout(1000)
    print('pen rms', page.evaluate('WW.audio.meter().rms'))
    for l in logs: print(l)
    br.close()
