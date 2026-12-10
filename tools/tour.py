"""Screenshot every page at a given stage/ending, in a given language.  usage: tour.py zh 0 [ending]"""
import asyncio, sys, json, os
from playwright.async_api import async_playwright
lang, stage = sys.argv[1], int(sys.argv[2]); ending = sys.argv[3] if len(sys.argv) > 3 else None
OUT = os.environ.get('PROUT', '/tmp/claude-1000/s/392772545761/scratchpad/tour/'); os.makedirs(OUT, exist_ok=True)
BASE = 'http://127.0.0.1:8931/'
state = {'stage': stage, 'lessons': stage, 'name': os.environ.get('PRNAME', '小林'), 'notice': 2, 'ending': ending, 'mistakes': 7, 'lookAways': 2, 'together': 1300, 'read': ['one-student'], 'visits': 3}
pages = ['', 'about', 'lessons', 'journal', 'journal/new-student', 'journal/the-room-without-a-window', 'journal/studies', 'journal/where-i-learned', 'recital', 'contact', 'credits', 'lesson']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        ctx = await b.new_context(viewport={'width': 1366, 'height': 860})
        await ctx.add_init_script(f"localStorage.setItem('pr_lang','{lang}'); if (!sessionStorage.getItem('seeded')) {{ sessionStorage.setItem('seeded','1'); localStorage.setItem('practice-room', JSON.stringify({json.dumps(state)})); localStorage.setItem('monika.chr','x'); }}")
        page = await ctx.new_page()
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('response', lambda r: errs.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
        tag = f"{lang}{stage}{ending or ''}"
        for i, pg in enumerate(pages):
            if stage >= 4 and not ending and pg not in ('recital', 'credits'): continue
            await page.goto(f'{BASE}?t={i}#/{pg}'); await page.wait_for_timeout(2600 if pg == 'lesson' else 1500)
            await page.screenshot(path=f"{OUT}{tag}_{pg.replace('/', '-') or 'home'}.png", full_page=pg != 'lesson')
        print(tag, errs or 'no errors'); await b.close()
asyncio.run(main())
