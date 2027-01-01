"""Exercise the packaged app on an explicit, local Electron debug port."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path(__file__).resolve().parents[2]/'build/live-review'
ROOMS=('game','momo','kitchen','study','sing')
# Sample the outgoing Web Audio signal; no application-specific testing controls.
METER="""{
 const connect=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(target,...args){
   if(target instanceof AudioDestinationNode){
     const analyser=this.context.createAnalyser();
     connect.call(this,analyser);
     const data=new Float32Array(2048);
     window.peaks=[];
     setInterval(()=>{
       analyser.getFloatTimeDomainData(data);
       let v=0;
       for(const x of data) v=Math.max(v,Math.abs(x));
       peaks.push([performance.now(),v]);
     },15);
   }
   return connect.call(this,target,...args);
 };
}"""

def check(page):
    assert page.url=='studio://live/platform/index.html'
    OUT.mkdir(exist_ok=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('requestfailed',lambda r:errors.append(r.url))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(18000)
    c=page.context.new_cdp_session(page)
    c.send('Page.enable')
    c.send('Page.addScriptToEvaluateOnNewDocument',{'source':METER})
    ev=page.evaluate
    click=page.click
    wait=page.wait_for_timeout
    def room(name):
        click(f'[data-room="{name}"]:not(body)')
        page.wait_for_selector('.screen canvas')
    def snap(key):
        page.screenshot(path=OUT/(key+'.png'))
    def peak(ms,sound=True):
        wait(100)
        ev('peaks.length=0')
        wait(ms)
        n,v=ev('[peaks.length,Math.max(...peaks.map(s=>s[1]))]')
        print('audio',ms,n,round(v,4))
        assert n>0 and (v>.001 if sound else v==0)
    def viewport(w,h):
        c.send('Emulation.setDeviceMetricsOverride',dict(width=w,height=h,deviceScaleFactor=1,mobile=False))
    def send(text):
        page.fill('#message',text)
        page.press('#message','Enter')
    page.reload()
    page.wait_for_selector('.featured canvas')
    for w,h in ((1280,720),(1920,1080)):
        viewport(w,h)
        click('#home')
        page.wait_for_selector('.featured canvas')
        snap(f'{w}-home')
        assert ev("document.querySelectorAll('button[data-room]').length===5")
        for id in ROOMS:
            room(id)
            wait(300)
            assert ev("""() => {
              const rect=s=>document.querySelector(s).getBoundingClientRect();
              const box=rect('.screen');
              return Math.abs(box.width/box.height-16/9)<.005 && rect('#message').bottom<=innerHeight &&
                rect('#close').top>=0 && rect('.rail').bottom<=innerHeight+2;
            }"""),(w,id)
            snap(f'{w}-{id}')
            if id in ('game','kitchen'):
                page.fill('#message','草稿'+id)
                for j in (2,3,1):
                    click(f'#shots button:nth-child({j})')
                    wait(120)
                    assert page.locator('#message').input_value()=='草稿'+id
                    snap(f'{w}-{id}-{j}')
    print('Two sizes, 5 rooms, 6 camera choices passed')
    viewport(1280,720)
    room('momo')
    click('#message')
    for key in ('Enter','Escape'):
        c.send('Input.imeSetComposition',dict(text='zai',selectionStart=3,selectionEnd=3))
        page.keyboard.press(key)
        assert page.locator('#message').count() and not page.locator('.mine').count()
    c.send('Input.imeSetComposition',dict(text='',selectionStart=0,selectionEnd=0))
    send('小林还在吗？')
    assert not page.locator('.host').count()
    click('#close')
    peak(3100,False)
    room('momo')
    send('主播你还在吗？')
    assert page.locator('.host').inner_text().endswith('我在')
    click('#quiet')
    click('#close')
    peak(3100)
    room('game')
    click('#quiet')
    room('kitchen')
    click('#quiet')
    click('#shots button:nth-child(2)')
    peak(4400)
    click('#mute')
    peak(3200,False)
    click('#mute')
    peak(3500)
    room('momo')
    peak(3500,False)
    print('Greeting, IME, knocks, player mute, global mute and return passed')
    ev("""()=>{let f=document.querySelector('form');for(let i=0;i<115;i++){
       document.querySelector('#message').value='窗前的风'.repeat(34);f.requestSubmit();
    }}""")
    assert ev("""document.querySelector('#chat').childElementCount===100 &&
      document.querySelector('#message').getBoundingClientRect().bottom<innerHeight &&
      document.querySelector('#close').getBoundingClientRect().top>=0""")
    for _ in range(5):
        for id in ROOMS:
            room(id)
            if id!='momo':assert not page.locator('.mine').count()
    assert ev('document.querySelectorAll("canvas").length===1')
    c.send('Emulation.clearDeviceMetricsOverride')
    click('#expand')
    page.wait_for_selector('.screen:fullscreen')
    wait(500)
    page.keyboard.press('Escape')
    page.wait_for_selector('.screen:not(:fullscreen)')
    wait(500)
    assert page.locator('.screen canvas').count()==1
    assert not errors,errors
    print('115 posts, 25 switches, no cross-room leaks, fullscreen, local resource checks passed')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('port',type=int)
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{args.port}')
        check(browser.contexts[0].pages[0])
