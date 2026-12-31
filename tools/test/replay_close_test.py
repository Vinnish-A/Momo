"""First actual close, not the end, triggers the 868 lunge. Capture real WebGL frames."""
import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest' / 'real'))
from room import room

def check(out, phone):
    with room(at='archive',phone=phone) as p:
        p.set_default_timeout(75000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type=='error' and ('[stage]' in m.text or 'GL_' in m.text or 'Shader Error' in m.text) else None)
        p.wait_for_function('WW.stage?.rig && WW.story.current?.node==="archive"')
        p.evaluate("WW.ui.qbox.open(); WW.bus.emit('qbox:submit', {text:'868 被隐藏了吗'})")
        p.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
        p.evaluate("""() => {
          WW.ui.qbox.close();
          window.events=[]; window.pictures={}; window.n=0;
          const frame=WW.action.frame;
          WW.action.frame=function(actor,id,fn,source){
            const r=frame(actor,id,fn,source);
            if(id==='archive_live_impact'){
              ++n;
              if(n===1) events.push(WW.ui.vodPlayer.isOpen()?'too-early':'live');
              if(n===1) pictures.start=document.querySelector('.replay-slam').toDataURL('image/jpeg',.92);
            }
            return r;
          };
          WW.bus.on('vod:close',()=>events.push('close'));
          const sfx=WW.audio.sfx;
          WW.audio.sfx=(key,opts)=>{
            const sound=sfx(key,opts);
            const canvas=document.querySelector('.replay-slam');
            if(canvas && key==='pound_take'){
              window.hit={variant:opts.variant,sound};
              events.push('hit');pictures.hit=canvas.toDataURL('image/jpeg',.95);
            }
            return sound;
          };
          WW.bus.on('replay:slammed',()=>events.push('rest'));
        }""")
        if not phone:
            assert p.evaluate("""() => {
              WW.bus.on('vod:clipEnd',()=>events.push('clipEnd'));
              return WW.vod.openClip('xiaolin');
            }""")
            p.wait_for_function("WW.vod.cur?.id==='clip_xiaolin' && !WW.ui.vodPlayer.state().buffering")
            p.evaluate("WW.ui.vodPlayer.seek(WW.vod.cur.vod.durSec-.4,true)")
            p.wait_for_function("events.includes('clipEnd')")
            p.evaluate("WW.ui.vodPlayer.close()")
            p.wait_for_timeout(800)
            assert p.evaluate("events.join()==='clipEnd,close' && !WW.director.st.said.endSlam"),p.evaluate('events')
            print('PASS shared clip, including playback end and close')
            p.evaluate("events.length=0")
        p.evaluate("WW.ui.vods.open('d0868')")
        p.wait_for_function("WW.vod.stage && !WW.ui.vodPlayer.state()?.buffering")
        if not phone:
            p.evaluate("WW.ui.vodPlayer.seek(13659.77,true)")
            p.wait_for_function('!WW.ui.vodPlayer.state().playing')
            p.locator('.mw-vod .icon-btn.x').hover()
            p.wait_for_timeout(5200)
            assert p.evaluate("events.length===0 && !WW.director.st.said.endSlam")
            p.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{configurable:true,value:true});
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            p.keyboard.press('Escape')
            p.wait_for_timeout(350)
            assert p.evaluate("events.join()==='close' && !!WW.replayImpact() && !WW.director.st.said.endSlam")
            p.evaluate("""()=>{
              delete document.hidden;
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
        else:
            p.locator('.mw-vod .icon-btn.x').tap()
        p.wait_for_function("events.includes('rest')")
        assert p.evaluate("events.join()")=='close,live,hit,rest',p.evaluate('events')
        assert p.evaluate("!document.querySelector('.replay-slam') && !!WW.director.st.said.endSlam")
        assert p.evaluate("hit.variant===6 && hit.sound.src.buffer.duration>0 && !WW.replayImpact()")
        if out:
            out.mkdir(exist_ok=True,parents=True)
            for key,data in p.evaluate('pictures').items():
                (out/f'868-{"mobile" if phone else "desktop"}-{key}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
        p.evaluate("WW.ui.vods.open('d0868')")
        p.wait_for_function('WW.ui.vodPlayer.isOpen()')
        p.evaluate('WW.ui.vodPlayer.close()')
        p.wait_for_timeout(900)
        assert p.evaluate('events.join()')=='close,live,hit,rest,close'
        assert not errors, errors[:2]
        print('PASS', 'mobile early tap' if phone else 'desktop end + Escape', p.evaluate('events'))

if __name__=='__main__':
    check(Path(sys.argv[1]) if len(sys.argv)>1 else None, False)
