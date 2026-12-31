"""Check the live host's eyes in the free strip beside a playing 868 replay."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def check():
    with room(at="archive") as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_default_timeout(60000)
        page.wait_for_function("WW.story.current?.node === 'archive' && WW.stage?.rig")
        page.evaluate("WW.ui.qbox.open(); WW.bus.emit('qbox:submit', {text:'868 被隐藏了吗'})")
        page.wait_for_function("WW.ui.vods.isUnlocked('d0868') && !WW.ui.qbox.pending()")
        page.evaluate('''()=>{
          window.peeks=[];
          window.holds=[];
          WW.bus.on('stage:corrupt', e=>{
            if(e.kind==='peek' && e.style==='tilt' && e.phase==='back')
              holds.push([performance.now()-peekStart,e.snap]);
          });
          const s=WW.stage;
          const original=s._teye.peek.im;
          if (!s._teye.ibRaw.plain.im.src.endsWith('/eye_stare_small.png')) throw Error('wrong eye');
          const draw=CanvasRenderingContext2D.prototype.drawImage;
          window.peekFrames=0;
          CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
            if(this===s._teye.c && s._teye.on){
              if(image!==original) peeks.push(['different plate']);
              const t=this.getTransform(), rect=this.canvas.getBoundingClientRect();
              const gap=document.querySelector('.dlg-vod').getBoundingClientRect().left - rect.left;
              const width=s._teye.peek.boxW*Math.hypot(t.a,t.b)*rect.width/this.canvas.width;
              window.eyeRatio=width/gap;
              if(!peekFrames++)window.peekStart=performance.now();
            }
            return draw.call(this,image,...args);
          };
          WW.stage.on('frame',()=>{
            const pose=s._perf.special?.type==='peek';
            if (!pose) return;
            const v=WW.ui.vodPlayer.state();
            const {src}=s.peekState;
            if (peeks.at(-1)?.[0]!==src) peeks.push([src,v?.t]);
            if (!s._teye.on || s._teye.peek.im!==original) peeks.push(['wrong eye']);
          });
          WW.ui.qbox.close();
          WW.ui.vods.open('d0868');
        }''')
        page.wait_for_function("WW.vod.cur && WW.ui.vodPlayer.state()?.playing")
        assert page.evaluate('''async()=>{
            const r=await WW.stage.peekAround({x:.14,y:0,w:.86,h:1},{source:'scroll-follow'});
            return !r.done && r.busy;
        }''')
        page.wait_for_function("WW.stage._teye.on && WW.stage._teye.drawn")
        widths = page.evaluate("""() => {
            const s = WW.stage, {eyes, cv, c} = s._teye;
            const rect = cv.getBoundingClientRect(), panel = document.querySelector('.dlg-vod').getBoundingClientRect();
            return s._pe().g.filter(g => eyes.includes(g.w)).map(({I,O,sock:[x,y]}) => {
                // Compare the visible white, along the tilted lid, to the projected corners.
                const dx = O[0]-I[0], dy = O[1]-I[1], w = Math.hypot(dx,dy), r = Math.ceil(w*.85);
                const [u,v] = [rect.left+x*rect.width/cv.width, rect.top+y*rect.height/cv.height];
                if (u < rect.left || v < rect.top || (u >= panel.left && v >= panel.top)) throw Error('hidden pupil');
                const px = c.getImageData(Math.floor(x)-r, Math.floor(y)-r, 2*r, 2*r).data;
                let lo = 0, hi = 0;
                for (let i=-r; i<r; i++) for (let j=-r; j<r; j++) {
                    const k = ((j+r)*2*r+i+r)*4;
                    if (px[k+3]<200 || px[k+1]<65) continue;
                    const a = (i*dx+j*dy)/w;
                    lo = Math.min(lo,a); hi = Math.max(hi,a);
                }
                return (hi-lo)/w;
            });
        }""")
        assert len(widths) == 1, widths
        assert all(.45 < w < 1.1 for w in widths), widths
        page.wait_for_function("peeks.length>0")
        assert page.evaluate("peekFrames>0 && WW.stage.peekState.side==='left'")
        ratio=page.evaluate("eyeRatio")
        assert abs(ratio - .55) < .005, ratio
        entries=page.evaluate('peeks')
        assert len(entries)==1 and entries[0][0]=='replay' and entries[0][1]>=2.7,entries
        page.wait_for_function('holds.length===1',timeout=7500)
        duration,snap=page.evaluate('holds[0]')
        assert 4950 <= duration < 5350 and snap, (duration,snap)
        assert page.evaluate("""WW.ui.vodPlayer.isOpen() && WW.vod.cur &&
            !WW.stage.peekState.on && !WW.stage._teye.drawn && !WW.stage._teye.closed &&
            WW.stage._perf.special?.type!=='peek' && !WW.director.vodPeek""")
        page.wait_for_timeout(900)
        assert page.evaluate("!WW.stage.peekState.on && holds.length===1 && WW.ui.vodPlayer.isOpen()")
        print("PASS hard cut with replay open", round(duration), "ms", flush=True)
        page.evaluate("WW.ui.vodPlayer.close()")
        assert page.evaluate('!WW.stage.peekState.on && !WW.director.vodPeek')
        page.wait_for_function("!WW.stage._teye.on && !WW.stage._teye.closed")
        assert not errors, errors
        print("PASS", "desktop", "eye / gap", ratio, "sclera / socket", widths)


if __name__ == "__main__":
    check()
