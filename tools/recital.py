import asyncio, sys, random, os
from playwright.async_api import async_playwright
OUT='/tmp/practice-room-shots/rec/'
os.makedirs(OUT, exist_ok=True)
INV={60:'z',61:'s',62:'x',63:'d',64:'c',65:'v',66:'g',67:'b',68:'h',69:'n',70:'j',71:'m',72:'q',73:'2',74:'w',75:'3',76:'e',77:'r',78:'5',79:'t',80:'6',81:'y',82:'7',83:'u',84:'i'}
CH=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1360,'height':900})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://127.0.0.1:8931/?lang=zh#/'); await pg.wait_for_timeout(500)
    SETUP=("""localStorage.clear(); localStorage.setItem('practice-room', JSON.stringify({stage:4,lessons:4,name:'小林',notice:1,firstAt:Date.now()-3600e3,
      rec:{A:Array.from({length:16},(_, i)=>[i==8?1.6:0.3,i==5?[[0.2,72]]:[]]),B:Array.from({length:16},(_, i)=>[i==11?1.2:0.35,[]])}}))""")
    await pg.evaluate("PR.save=()=>{}; location.hash='#/recital'"); await pg.evaluate(SETUP); await pg.evaluate("localStorage.setItem('practice-room', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('practice-room')), {})))"); await pg.reload(); await pg.wait_for_timeout(2500)
    await pg.screenshot(path=OUT+'dbg.png'); print('errs0', errs, await pg.evaluate('location.hash+" "+JSON.stringify(PR.S.ending)'), flush=True)
    await pg.click('#seat', timeout=30000)
    seen75=False; shots=0
    for _ in range(4000):
      st=await pg.evaluate("""()=>({lit:[...document.querySelectorAll('#theatre .guide')].map(k=>+k.dataset.m),
        card:!!document.querySelector('#theatre .fb-card'), r75:!!document.querySelector('#theatre .rest.you[data-rd="4"].now')})""")
      if st['card']: break
      if st['r75'] and not seen75:
        seen75=True; await pg.wait_for_timeout(6500); await pg.screenshot(path=OUT+CH+'_75a.png')
        if CH=='take': await pg.keyboard.press('t'); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+CH+'_after.png')
        else:
          await pg.wait_for_timeout(7000); await pg.screenshot(path=OUT+CH+'_75b.png'); await pg.wait_for_timeout(9000); await pg.screenshot(path=OUT+CH+'_outro.png')
        continue
      if st['lit'] and not st['r75']:
        await pg.wait_for_timeout(random.randint(150,400)); await pg.keyboard.press(INV[st['lit'][0]])
      if shots==0 and await pg.evaluate("(document.querySelector('#theatre .subtitle')||{}).textContent==='这段我来。'"):
        shots=1; await pg.wait_for_timeout(5000); await pg.screenshot(path=OUT+CH+'_verse2.png')
      await pg.wait_for_timeout(100)
    await pg.wait_for_timeout(9000); await pg.screenshot(path=OUT+CH+'_end.png')
    print(CH, 'ending', await pg.evaluate('PR.S.ending'), 'errors', errs, flush=True)
    await b.close()
asyncio.run(main())
