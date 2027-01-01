"""从正式房间的三维实景拍摄首页封面，正式包和独立试听共用。"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import base64, functools, re, threading
from playwright.sync_api import sync_playwright

ROOMS=('sing','momo','kitchen','game','study')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def covers(public):
    handler=functools.partial(Quiet,directory=str(public))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server,sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        p=browser.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
        imports=re.search('<script type="importmap">.*?</script>',(Path(__file__).resolve().parents[1]/'site/platform/catalog.html').read_text())[0]
        blank=public/'preview.html'
        blank.write_text('<!doctype html>'+imports)
        p.goto(f'http://127.0.0.1:{server.server_port}/preview.html')
        for room in ROOMS:
            data=p.evaluate("""async id=>{
                const {feed,screen}=await import('/platform/feed.js');
                const r=window.renderer??=screen();
                const f=await feed(id,r);
                if(id==='study'){
                    // For this presenter's cover and avatar, show her looking up through her glasses.
                    f.perf.gaze(f.camera.position.clone().set(0,2.8,1.3),{hold:10,follow:1,slow:.09});
                    f.perf.expression('warm_smile',.6,350,2800);
                    for(let i=0;i<36;i++)f.perf.update(.05);
                }
                f.draw(8.4,.04,.45);
                return r.domElement.toDataURL('image/jpeg',.93).split(',')[1];
            }""",room)
            (public/(room+'.jpg')).write_bytes(base64.b64decode(data))
        browser.close()
        server.shutdown()
        blank.unlink()
        if errors:
            raise RuntimeError(errors)
