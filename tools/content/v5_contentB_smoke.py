# Smoke test: load the real site with no init script, look for page errors, visit the pages
# that use site.json / qa.json / vods.json, open one VOD, take screenshots.
import asyncio, json, sys
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:8958/site/'
OUT = '/tmp/claude-1000/s/392772545761/scratchpad/contentB/shots'

async def main():
    import os; os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs, cons, bad = [], [], []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: cons.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        pg.on('response', lambda r: bad.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        await pg.goto(URL, wait_until='networkidle')
        await pg.wait_for_timeout(4000)
        info = await pg.evaluate('''() => ({
            vods: (WW.ui && WW.ui.vods && WW.ui.vods.list ? WW.ui.vods.list().map(v => v.id) : null),
            qa: WW.ui && WW.ui.qaJson ? (WW.ui.qaJson.answered || []).length : null,
            site: WW.ui && WW.ui.siteJson ? Object.keys(WW.ui.siteJson) : null,
            dirVods: WW.director && WW.director.data && WW.director.data.vods ? WW.director.data.vods.vods.length : null,
        })''')
        print('info', json.dumps(info, ensure_ascii=False))
        await pg.screenshot(path=OUT + '/live.png')
        for r in ('about', 'faq', 'schedule', 'fanart', 'privacy', 'vods'):
            await pg.goto(URL + '#/' + r)
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f'{OUT}/{r}.png', full_page=True)
            txt = await pg.evaluate("() => document.getElementById('view-page') ? document.getElementById('view-page').innerText.slice(0, 400) : ''")
            print('--', r, txt.replace('\n', ' | ')[:300])
        # open a VOD through the UI if possible
        await pg.goto(URL + '#/')
        await pg.wait_for_timeout(1200)
        opened = await pg.evaluate('''() => {
            const v = WW.ui && WW.ui.vods && WW.ui.vods.get && WW.ui.vods.get('d0655');
            const card = document.querySelector('.vod-card[data-id="d0655"]');
            if (card) { card.click(); return 'card'; }
            return v ? 'nocard' : 'novod';
        }''')
        print('vod open via', opened)
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path=OUT + '/vod.png')
        chat = await pg.evaluate("() => { const m = document.querySelector('.vod-chat, [class*=vod] [class*=chat]'); return m ? m.innerText.slice(0, 500) : document.body.innerText.slice(0, 200); }")
        print('vod chat:', chat.replace('\n', ' | ')[:500])
        # q-box history
        await pg.evaluate("() => { const d = document.querySelector('.dlg .x, .dlg-close, [aria-label=关闭]'); if (d) d.click(); }")
        await pg.wait_for_timeout(500)
        await pg.evaluate("() => WW.ui && WW.ui.qbox && WW.ui.qbox.open && WW.ui.qbox.open()")
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=OUT + '/qbox.png')
        print('pageerrors', errs)
        print('console', [c for c in cons if 'favicon' not in c][:15])
        print('http>=400', bad[:15])
        await b.close()

asyncio.run(main())
