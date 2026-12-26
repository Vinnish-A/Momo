"""在 Chromium 用正式播放器的音轨、音量和切点，检查鸡叫跳脸和之后的静音。"""
from pathlib import Path
from types import SimpleNamespace
import sys

from playwright.sync_api import sync_playwright
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest'))
from play import service


def check():
    with service(SimpleNamespace(port=None,model=False)) as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        page.route(base+'/',lambda r:r.fulfill(body='<html></html>',content_type='text/html'))
        page.goto(base+'/')
        page.evaluate('window.WW={bus:{on(){},emit(){}}}')
        page.add_script_tag(url=base+'/js/audio.js')
        metrics = page.evaluate("""async()=>{
            const a=WW.audio;
            await a.unlock();
            const render=async(opts)=>{
              const {L,sr}=await a._offline('scream', {ms:860,...opts}, 3.5);
              const start=Math.round(.05*sr);
              let stop=L.length;
              while(stop>0 && L[stop-1]===0) stop--;
              let peak=0, sum=0;
              for(let i=start;i<stop;i++){
                 peak=Math.max(peak,Math.abs(L[i]));
                 sum+=L[i]*L[i];
              }
              return {ms:1000*(stop-start)/sr, peak, rms:10*Math.log10(sum/(stop-start))};
            };
            const base=await render({}), loud=await render({chicken:true});
            const safe=await render({safe:true,chicken:true,gain:-10});
            const oldSafe=await render({safe:true,gain:-10});
            a.ambience(true);
            await a.preload(['scream_tail','phone_drop']);
            const sleep=ms=>new Promise(r=>setTimeout(r,ms));
            await sleep(1000);
            const stream=a._tap(), src=a.ctx.createMediaStreamSource(stream);
            const meter=a.ctx.createScriptProcessor(2048,2,2);
            let mixedPeak=0;
            meter.onaudioprocess=e=>{
                for(let i=0;i<2;i++)for(const value of e.inputBuffer.getChannelData(i)){
                    mixedPeak=Math.max(mixedPeak,Math.abs(value));
                }
            };
            src.connect(meter);
            meter.connect(a.ctx.destination);
            const h=a.scream({ms:860,chicken:true});
            a.sfx('phone_drop',{delay:.35});
            await h.ended;
            await sleep(350);
            const quiet=a.meter().peak;
            await sleep(1400);
            const back=a.meter().peak;
            const tail=await a.screamTail({behind:true}).ended;
            meter.disconnect();
            return {base,loud,safe,oldSafe,cut:h.cutAt,quiet,back,mixedPeak,tail};
        }""")
        print(metrics,flush=True)
        old,new = metrics['base'],metrics['loud']
        assert abs(new['ms']-2100) < 1 and abs(old['ms']-860)<1
        assert metrics['safe']==metrics['oldSafe']
        assert new['rms']-old['rms']>3 and new['peak']<.75
        assert abs(metrics['cut']-2100)<15 and metrics['quiet']==0 and metrics['back']>.001
        assert metrics['tail'] and 0.4 < metrics['mixedPeak'] < 1
        browser.close()


if __name__=='__main__':
    check()
