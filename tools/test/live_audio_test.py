"""笔声跟落笔走。切屏只停表，手动暂停才停声音。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room

for node in ['archive', 'heart_plea']:
    with room(at=node) as page:
        page.set_default_timeout(45000)
        page.wait_for_function("WW.audio.state().music.playing && WW.story.current.player_paused===false")
        page.evaluate("""()=>{
          window.tab = hidden => {
            Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
            document.dispatchEvent(new Event('visibilitychange'));
          };
          window.calls=[]; window.bells=[]; window.mentions=[];
          WW.bus.on('meta:awaycue',m=>calls.push(m.line));
          WW.bus.on('chat:arrived',m=>{if(m.text.includes('@'+WW.director.st.name)) mentions.push(m.user)});
          const play=WW.audio.sfx;
          WW.audio.sfx=(k,o)=>{
            const sound=play(k,o);
            if(k==='ping' && sound) sound.ended.then(done=>{if(done)bells.push(sound.src?.buffer.duration)});
            return sound;
          };
        }""")
        if node=='heart_plea':
            page.evaluate("()=>{ WW.stage.idle(false); WW.stage.play('write',{force:true,now:true,ms:9000}); }")
            page.wait_for_function("WW.stage.writeActive && WW.audio.state().pen", timeout=13000)
            for clip in ['rest_fold_side','rest_pen_flick','act1_rest_phone']:
                page.evaluate("clip=>{WW.stage.play(clip,{force:true,now:true})}",clip)
                page.wait_for_function("clip=>WW.stage._perf.layers.body?.name===clip",arg=clip,timeout=15000)
                quiet = page.evaluate("""async()=>{
                    const states=[];
                    for(let i=0;i<20;i++){
                        await new Promise(r=>setTimeout(r,150));
                        if(WW.stage.writeActive||WW.audio.state().pen)states.push(WW.stage._perf.layers.body?.name);
                    }
                    return states;
                }""")
                assert not quiet,(clip,quiet)
                print('PASS',clip,'未写字时没有笔声',flush=True)
        page.evaluate("tab(true)")
        page.wait_for_function('WW.story.current.player_paused',polling=100)
        page.wait_for_timeout(37000 if node=='archive' else 11000)
        info=page.evaluate("""()=>[WW.audio.state().ctx,WW.audio.state().music.playing,WW.audio.meter().peak,
            calls,bells,mentions,WW.story.current.player_paused]""")
        print(node,info,flush=True)
        context,playing,peak,calls,bells,mentions,paused=info
        assert context=='running' and playing and peak>0 and paused
        if node=='archive':
            assert 'burst' in calls and len(bells)>=7 and len(mentions)>=5
        else:
            assert not calls and not mentions
        page.evaluate('tab(false)')
        page.wait_for_function('!WW.story.current.player_paused')
        page.evaluate('WW.ui.live.paused(true)')
        page.wait_for_function("WW.audio.ctx.state==='suspended' && WW.audio.state().music.paused")
        page.evaluate("tab(true); tab(false)")
        assert page.evaluate("WW.audio.ctx.state==='suspended'")
        page.evaluate('WW.ui.live.paused(false)')
        page.wait_for_function("WW.audio.ctx.state==='running' && WW.audio.state().music.playing")
        print('PASS',node,'手动暂停跨切屏',flush=True)
