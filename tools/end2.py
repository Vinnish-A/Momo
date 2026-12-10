import asyncio
from playwright.async_api import async_playwright
import os
OUT=os.environ.get('PROUT', '/tmp/claude-1000/s/392772545761/scratchpad/shots/'); BASE='http://127.0.0.1:8931/'
async def main():
    LANGJS = "try{localStorage.setItem('pr_lang','%s')}catch(e){}" % os.environ.get('PRLANG','en')
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs=[]
        ctx = await b.new_context(viewport={'width':1366,'height':860}); await ctx.add_init_script(LANGJS); page = await ctx.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(BASE+'#/'); await page.evaluate("localStorage.clear(); localStorage.setItem('practice-room', JSON.stringify({stage:4, lessons:4, name:'Alex', notice:2, ending:'deleted'}))")
        for r in ['','about','lesson','journal','lessons']:
            await page.goto(BASE+f'?e{r}#/'+r); await page.wait_for_timeout(2500); await page.screenshot(path=OUT+f'dd_{r or "home"}.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
