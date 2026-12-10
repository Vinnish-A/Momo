import asyncio
from playwright.async_api import async_playwright
import os
OUT=os.environ.get('PROUT', '/tmp/claude-1000/s/392772545761/scratchpad/shots/'); BASE='http://127.0.0.1:8931/'
async def main():
    LANGJS = "try{localStorage.setItem('pr_lang','%s')}catch(e){}" % os.environ.get('PRLANG','en')
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        errs=[]
        def hook(page):
            page.on('pageerror', lambda e: errs.append(f'PAGEERROR: {e}'))
            page.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type=='error' else None)
        # deleted ending
        ctx = await b.new_context(viewport={'width':1366,'height':860}); await ctx.add_init_script(LANGJS); page = await ctx.new_page(); hook(page)
        await page.goto(BASE+'#/'); await page.evaluate("localStorage.clear(); localStorage.setItem('practice-room', JSON.stringify({stage:3, lessons:3, name:'Alex', notice:2}))")
        await page.goto(BASE+'?d#/about'); await page.wait_for_timeout(2000)
        print('chr:', await page.evaluate("localStorage.getItem('monika.chr')")[:0] if False else await page.evaluate("!!localStorage.getItem('monika.chr')"))
        await page.mouse.click(600,400)
        await page.evaluate("localStorage.removeItem('monika.chr')"); await page.wait_for_timeout(4000); await page.screenshot(path=OUT+'del_0.png')
        await page.wait_for_timeout(14000); await page.screenshot(path=OUT+'del_1.png')
        await page.wait_for_timeout(25000); await page.screenshot(path=OUT+'del_2.png')
        await page.wait_for_timeout(30000); await page.screenshot(path=OUT+'del_3.png')
        print('ending:', await page.evaluate("PR.S.ending"))
        await page.goto(BASE+'?d2#/'); await page.wait_for_timeout(2500); await page.screenshot(path=OUT+'del_home.png', full_page=True)
        await page.goto(BASE+'?d2#/lesson'); await page.wait_for_timeout(3000); await page.screenshot(path=OUT+'del_lesson.png')
        await ctx.close()
        # mobile
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True); await ctx.add_init_script(LANGJS); page = await ctx.new_page(); hook(page)
        await page.goto(BASE+'#/'); await page.wait_for_timeout(2000); await page.screenshot(path=OUT+'m_home.png')
        await page.goto(BASE+'#/lesson'); await page.wait_for_timeout(2500); await page.screenshot(path=OUT+'m_lesson.png', full_page=True)
        await page.evaluate("localStorage.setItem('practice-room', JSON.stringify(Object.assign(PR.S,{stage:3,lessons:3,name:'Alex',notice:2})))")
        await page.goto(BASE+'?m3#/'); await page.wait_for_timeout(2500); await page.screenshot(path=OUT+'m_home3.png')
        await page.goto(BASE+'?m3#/about'); await page.wait_for_timeout(2000); await page.screenshot(path=OUT+'m_about3.png')
        await page.click('#navToggle'); await page.wait_for_timeout(600); await page.screenshot(path=OUT+'m_nav.png')
        await ctx.close()
        print('\n'.join(errs) or 'no errors'); await b.close()
asyncio.run(main())
