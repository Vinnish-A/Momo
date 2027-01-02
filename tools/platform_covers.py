"""从正式房间的三维实景拍摄首页封面，正式包和独立试听共用。"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import base64, functools, re, threading
from playwright.sync_api import sync_playwright

ROOMS=('gunmu','asmr','sing','momo','kitchen','game','study','lantern','vinyl','tide')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def covers(public, *, watching=False):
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
        # 用开播公屏绘制副屏，只读取离线观众台词。
        js=Path(__file__).resolve().parents[1]/'site/js'
        p.add_script_tag(path=str(js/'ui/strings.js'))
        p.evaluate("""async ()=>{
            const {rooms}=await import('/platform/rooms.js');
            const listEl=document.createElement('div');
            for (const line of rooms.momo.chat.slice(0,5)) {
                const row=document.createElement('div');
                row.className='msg';
                row.innerHTML='<span class="m-name"></span><span class="m-text"></span>';
                [row.firstChild.textContent,row.lastChild.textContent]=line.split('|');
                listEl.append(row);
            }
            WW.bus={on(){}};
            WW.ui={_:{t:key=>WW.uiStrings[key]},chat:{listEl},qbox:{history:()=>[]}};
        }""")
        p.add_script_tag(path=str(js/'sidescreen.js'))
        for room in ROOMS:
            data=p.evaluate("""async ([id,watching])=>{
                const {feed,screen,streamWeather}=await import('/platform/feed.js');
                const r=window.renderer??=screen();
                const f=await feed(id,r);
                if(id==='momo'){
                    const T=await import('three');
                    const {placeMonitor,monitorPanel}=await import('/js/stage/stage.js');
                    const map=new T.CanvasTexture(WW.sidescreen.snapshot());
                    map.colorSpace=T.SRGBColorSpace;
                    map.anisotropy=r.capabilities.getMaxAnisotropy();
                    placeMonitor(f.scene,monitorPanel(new T.MeshBasicMaterial({map,toneMapped:false})));
                }
                if(id==='study'||id==='lantern'){
                    // For this presenter's cover and avatar, show her looking up through her glasses.
                    f.perf.gaze(f.camera.position.clone().set(0,2.8,1.3),{hold:10,follow:1,slow:.09});
                    f.perf.expression('warm_smile',.6,350,2800);
                    for(let i=0;i<36;i++)f.perf.update(.05);
                }
                if(id==='asmr'){
                    // 左麦最后一次刷过时她刚好抬眼，手和刷子按同一时钟预热。
                    for(let i=0;i<40;i++){
                        f.channel.before(4.16,1/60);
                        f.perf.update(1/60);
                    }
                    f.draw(4.16,1/60,0);
                }else f.draw(8.4,.04,.45);
                const shot=()=>r.domElement.toDataURL('image/jpeg',.93).split(',')[1];
                const photos={[id]:shot()};
                // 用同一个姿态拍三个时段。换台时不让她跟着天色换动作。
                function exposures(name){
                    for(const [suffix,dark] of [['-twilight',.5],['-night',1]]){
                        f.setWeather(streamWeather(dark),8.4);
                        if(f.channel.render)f.channel.render(8.4);
                        else r.render(f.scene,f.camera);
                        photos[name+suffix]=shot();
                    }
                }
                if(watching)exposures(id);
                if(watching && id==='momo'){
                    f.perf.gaze(f.camera.position.clone(),{hold:-1,blink:false,follow:1,square:true});
                    for(let i=0;i<36;i++)f.perf.update(.05);
                    f.draw(10.2,.04,0);
                    photos.watching=shot();
                    exposures('watching');
                    f.rig.vrm.scene.visible=false;
                    f.rig.pen.visible=false;
                    r.render(f.scene,f.camera);
                    photos.vacant=shot();
                }
                if(watching && id==='momo'){
                    f.rig.vrm.scene.visible=true;
                    f.rig.pen.visible=true;
                    // 目录和推荐架共用图集，避免为每张卡同时加载骨架并启动渲染器。
                    await f.prepareGaze();
                    const w=352,h=198,sheet=document.createElement('canvas');
                    sheet.width=10*w;sheet.height=9*h;
                    const ctx=sheet.getContext('2d',{alpha:false});
                    const frames=[];
                    for(let row=0;row<8;row++){
                        const near=row/7;
                        for(const y of [-1,0,1])for(const x of [-1,0,1])frames.push({x,y,near});
                        frames.push({blink:1,near});
                    }
                    for(let i=1;i<=4;i++)frames.push({bow:i/4,blink:i/4});
                    for(let i=1;i<=4;i++)frames.push({bow:i/4,blink:i/4,near:1});
                    r.setSize(w*2,h*2,false);
                    for(const [i,k] of frames.entries()){
                        f.draw(8.4,.04,0,{x:0,y:0,near:0,blink:0,bow:0,...k},streamWeather(1));
                        ctx.drawImage(r.domElement,i%10*w,Math.floor(i/10)*h,w,h);
                    }
                    r.setSize(1280,720,false);
                    photos['gaze-'+id]=sheet.toDataURL('image/jpeg',.94).split(',')[1];
                }
                return photos;
            }""",[room,watching])
            for name, image in data.items():
                (public/(name+'.jpg')).write_bytes(base64.b64decode(image))
        browser.close()
        server.shutdown()
        blank.unlink()
        if errors:
            raise RuntimeError(errors)
