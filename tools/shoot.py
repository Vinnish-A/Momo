import asyncio, json, sys
from playwright.async_api import async_playwright
OUT='/tmp/claude-1000/s/392772545761/scratchpad/shots/'
BASE='http://127.0.0.1:8931/'
async def main(plan):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width':1366,'height':860}, device_scale_factor=1)
        page = await ctx.new_page()
        errs=[]
        page.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error','warning') else None)
        page.on('response', lambda r: errs.append(f'HTTP {r.status} {r.url}') if r.status>=400 else None)
        page.on('pageerror', lambda e: errs.append(f'PAGEERROR: {e}'))
        for step in plan:
            kind=step[0]
            if kind=='goto': await page.goto(BASE+step[1]); await page.wait_for_timeout(step[2] if len(step)>2 else 1500)
            elif kind=='state': await page.evaluate(f"localStorage.setItem('practice-room', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('practice-room')||'{{}}'), {json.dumps(step[1])})))")
            elif kind=='clear': await page.evaluate("localStorage.clear()")
            elif kind=='shot': await page.screenshot(path=OUT+step[1]+'.png', full_page=step[2] if len(step)>2 else False)
            elif kind=='wait': await page.wait_for_timeout(step[1])
            elif kind=='click': await page.click(step[1])
            elif kind=='eval': r=await page.evaluate(step[1]); print('eval:', r)
            elif kind=='key': await page.keyboard.press(step[1])
            elif kind=='type': await page.keyboard.type(step[1], delay=40)
        print('\n'.join(errs) or 'no console errors')
        await b.close()
asyncio.run(main(json.load(open(sys.argv[1]))))
