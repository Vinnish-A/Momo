"""触发真实截图惩罚，核对快门、三次冲击、离开页面和重连。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room


def check(phone):
    with room(at='archive', phone=phone) as page:
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda msg: errors.append(msg.text) if '第八张' in msg.text else None)
        page.set_default_timeout(50000)
        page.wait_for_function("WW.story.current?.node==='archive' && WW.meta.inited && WW.audio.started")
        page.evaluate("""start=>{
            const st = WW.director.st;
            st.shots = st.said['meta:shotStep'] = start;
            window.trace={steps:[],hits:[],black:0,peak:0};
            window.v=()=>document.querySelector('.eighth-take');
            const media = WW.audio.mediaFx;
            WW.audio.mediaFx = video=>{
                const src=media(video), meter=WW.audio.ctx.createAnalyser();
                src.connect(meter);
                const buf=new Float32Array(meter.fftSize);
                const sample=()=>{
                    meter.getFloatTimeDomainData(buf);
                    trace.peak=Math.max(trace.peak,...buf);
                    if(video.isConnected)requestAnimationFrame(sample);
                };
                requestAnimationFrame(sample);
                return src;
            };
            for(const key of ['meta:shot','meta:shotstep']) WW.bus.on(key,e=>{
                if(e.step) trace.steps.push(e.step);
            });
            WW.bus.on('meta:rage',e=>{
                if(e.phase==='hit'){
                    const r=v().getBoundingClientRect();
                    trace.hits.push([+v().dataset.hit,v().currentTime,r.left,r.top,r.width,r.height]);
                }
                if(e.phase==='black' && document.querySelector('#outside') && !v()) trace.black++;
            });
        }""",7 if phone else 6)
        if not phone:
            page.keyboard.press('PrintScreen')
            page.wait_for_function("WW.chat.recent.some(r=>r.text==='……')")
        page.keyboard.press('PrintScreen')
        page.wait_for_function("v()?.currentTime > 1")
        assert page.evaluate("""()=>{
            const a=v().getBoundingClientRect(), b=document.querySelector('#player').getBoundingClientRect();
            return ['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<1)
                && document.querySelector('.eighth-grain .ov-mic')?.getClientRects().length
                && !v().muted && WW.audio.state().cut==='silence';
        }""")
        if not phone:
            page.keyboard.press('PrintScreen')
            page.evaluate("WW.ui.live.paused(true)")
            page.wait_for_timeout(400)
            assert page.evaluate("v().paused")
            page.evaluate("WW.ui.live.paused(false)")
            page.wait_for_function("!v().paused")
            page.evaluate("""()=>{
                window.hide=hidden=>{
                    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
                    document.dispatchEvent(new Event('visibilitychange'));
                };
                hide(true);
                window.t0=v().currentTime;
            }""")
            page.wait_for_timeout(1200)
            assert page.evaluate("v().paused && Math.abs(v().currentTime-t0)<.05")
            page.evaluate("hide(false)")
        page.wait_for_function("v()?.currentTime>7 && !v().dataset.hit")
        page.locator('#outside .bo-re').wait_for()
        result = page.evaluate("trace")
        print('mobile' if phone else 'desktop', result, flush=True)
        assert result['steps'] == ([8] if phone else [7,8])
        assert result['black']==1 and result['peak']>.05
        assert [hit[0] for hit in result['hits']]==[1,2,3]
        for hit,frame in zip(result['hits'],(275,286,301)):
            assert abs(hit[1]-frame/30)<.18 and hit[2:]==[0,0,*page.viewport_size.values()],hit
        page.locator('#outside .bo-re').click()
        page.wait_for_function("""WW.story.current.kick.counts.shots===1 && !WW.story.current.away &&
            !document.querySelector('#outside') && WW.audio.state().cut==='restore'""")
        assert page.evaluate('WW.meta.shots()===8 && !v()')
        page.keyboard.press('PrintScreen')
        page.wait_for_function("trace.steps.at(-1)===4")
        assert not errors,errors
        print('PASS 重新进入后下一张从第四级开始',flush=True)


if __name__ == '__main__':
    check(False)
    check(True)
