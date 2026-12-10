import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto('http://127.0.0.1:8958/site/', wait_until='networkidle'); await pg.wait_for_timeout(3000)
        print(await pg.evaluate("() => [...document.querySelectorAll('.foot-note, footer, .notice, [class*=notice]')].map(n => n.className + ' => ' + n.innerText.slice(0,120))"))
        await b.close()
asyncio.run(main())
