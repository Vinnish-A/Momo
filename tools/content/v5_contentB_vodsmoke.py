import asyncio, sys
from playwright.async_api import async_playwright
OUT = '/tmp/claude-1000/s/392772545761/scratchpad/contentB/shots'
VID = sys.argv[1] if len(sys.argv) > 1 else 'd0655'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8958/site/#/vods', wait_until='networkidle')
        await pg.wait_for_timeout(3000)
        await pg.click(f'#vod-grid-page .vod-card[data-id="{VID}"]')
        await pg.wait_for_timeout(int(sys.argv[2]) if len(sys.argv) > 2 else 16000)
        await pg.screenshot(path=f'{OUT}/vod_{VID}_a.png')
        await pg.evaluate("() => WW.ui.vodPlayer.seek && WW.ui.vodPlayer.seek(400, true)")
        await pg.wait_for_timeout(int(sys.argv[3]) if len(sys.argv) > 3 else 40000)
        await pg.screenshot(path=f'{OUT}/vod_{VID}_b.png')
        txt = await pg.evaluate("() => { const d = document.querySelector('.dlg'); return d ? d.innerText : ''; }")
        print(txt[:1500])
        print('pageerrors', errs)
        await b.close()
asyncio.run(main())
