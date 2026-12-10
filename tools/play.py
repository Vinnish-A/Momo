import asyncio, sys, json, random
from playwright.async_api import async_playwright
OUT='/tmp/practice-room-shots/v2'+(sys.argv[1] if len(sys.argv)>1 else 'free')+'/'
import os; os.makedirs(OUT, exist_ok=True)
INV={60:'z',61:'s',62:'x',63:'d',64:'c',65:'v',66:'g',67:'b',68:'h',69:'n',70:'j',71:'m',72:'q',73:'2',74:'w',75:'3',76:'e',77:'r',78:'5',79:'t',80:'6',81:'y',82:'7',83:'u',84:'i'}
CHOICE=sys.argv[1] if len(sys.argv)>1 else 'free'
LANG=sys.argv[2] if len(sys.argv)>2 else 'zh'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':1360,'height':900})
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
    await pg.add_init_script("window.PR={fast:true};")
    await pg.goto(f'http://127.0.0.1:8931/?lang={LANG}#reset'); await pg.wait_for_timeout(800)
    await pg.evaluate("localStorage.clear()"); await pg.goto(f'http://127.0.0.1:8931/?lang={LANG}#/lesson'); await pg.wait_for_timeout(1500)
    nb = await pg.query_selector('#nOk'); 
    if nb: await nb.click()
    shots=set()
    async def shot(n):
      if n in shots: return
      shots.add(n); await pg.screenshot(path=OUT+n+'.png')
    async def bot(seconds, until=None):
      t=0
      while t<seconds:
        st=await pg.evaluate("""()=>{const f=PR._perf&&PR._perf(); const r={}; if(f&&f.C){const g=f.C.gates[f.gate]; r.perf=1; r.beat=f.beat; r.gb=g?g.beat:null; r.m=f.target;}
          r.ask=!!document.querySelector('#askIn'); r.btn=document.querySelectorAll('#act button[data-i]').length; r.lit=[...document.querySelectorAll('#kb .guide')].map(k=>+k.dataset.m);
          r.goOn=!!document.querySelector('#goOn'); r.les=PR.S.lessons; r.rest=PR.restLeft(); r.hash=location.hash; r.card=!!document.querySelector('.fb-card'); return r;}""")
        if until and await until(st): return st
        if st.get('ask'): await pg.fill('#askIn','小林'); await pg.press('#askIn','Enter')
        elif st.get('btn'): await pg.click('#act button[data-i="0"]')
        elif st.get('perf') and st.get('m') and st['gb'] is not None and st['beat']>=st['gb']-0.001:
          await pg.wait_for_timeout(random.randint(120,500)); await pg.keyboard.press(INV[st['m']])
        elif not st.get('perf') and st['lit']: await pg.keyboard.press(INV[st['lit'][0]])
        await pg.wait_for_timeout(60); t+=0.1
      return st
    for L in range(1,5):
      st=await bot(240, until=lambda s: asyncio.sleep(0, result=s['les']>=L))
      await pg.wait_for_timeout(1500); await shot(f'L{L}_card')
      print('lesson',L,'done', json.dumps(await pg.evaluate("({rec:Object.keys(PR.S.rec||{}),mistakes:PR.S.mistakes,shadow:localStorage.getItem('pr_shadow')})")))
      if L<4:
        await pg.evaluate("PR.S.restUntil=0;PR.save();PR.go('#/lesson');PR.render()"); await pg.wait_for_timeout(1200)
        if L==2: await shot('L3_start')
    # calendar
    pass
    await pg.goto(f'http://127.0.0.1:8931/?lang={LANG}#/recital'); await pg.wait_for_timeout(1500)
    await shot('R_prog')
    await pg.click('#seat', timeout=20000); 
    # recital: play when lit
    for i in range(3000):
      st=await pg.evaluate("""()=>{const lit=[...document.querySelectorAll('#theatre .guide')].map(k=>+k.dataset.m); return {lit, n:document.querySelectorAll('#theatre .pencil-num').length, card:!!document.querySelector('#theatre .fb-card'), sub:(document.querySelector('#theatre .subtitle')||{}).textContent}}""")
      if i==150: await shot('R_verse')
      if st['n']>=1: await shot('R_bar75'); 
      if st['card']: break
      if st['lit']:
        if 79 in st['lit'] and await pg.evaluate("!!document.querySelector('#theatre .rest.you.now')"):
          if CHOICE=='take': await pg.wait_for_timeout(4000); await shot('R_bar75'); await pg.keyboard.press('t'); await pg.wait_for_timeout(300)
          await pg.wait_for_timeout(200); continue
        await pg.wait_for_timeout(random.randint(150,450)); await pg.keyboard.press(INV[st['lit'][0]])
      await pg.wait_for_timeout(80)
    await pg.wait_for_timeout(5000); await shot('R_end_'+CHOICE)
    print('ending', await pg.evaluate("PR.S.ending"), 'shadow', await pg.evaluate("localStorage.getItem('pr_shadow')"))
    await pg.evaluate("document.querySelector('#home')&&document.querySelector('#home').click()"); await pg.wait_for_timeout(800)
    await shot('home_'+CHOICE)
    await pg.goto(f'http://127.0.0.1:8931/?lang={LANG}#/lessons'); await pg.wait_for_timeout(1200); await pg.screenshot(path=OUT+'lessons_'+CHOICE+'.png', full_page=True)
    print('errors', errs[:10])
    await b.close()
asyncio.run(main())
