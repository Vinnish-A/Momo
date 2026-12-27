"""实测直播间播放器。手动暂停后，恢复必须等到她碰到播放键。"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room


def test_pause():
    with room(at='archive') as page:
        page.set_default_timeout(25000)
        errors=[]
        page.on('pageerror', lambda e:errors.append(str(e)))
        page.wait_for_function('WW.audio.started && WW.story.current.player_paused===false')
        page.evaluate("""()=>{
          window.log=[];
          const rig=WW.stage.rig;
          for (const k of ['player:pause','pause:hand','action:start','action:end']){
            WW.bus.on(k, e=>log.push({k,phase:e.phase,by:e.by,paused:e.paused,id:e.id,done:e.done,
              t:performance.now(),same:WW.stage.rig===rig,story:WW.story.current.player_paused,
              clock:WW.story.current.pomodoro?.left,local:WW.ui.live.isPaused(),
              audio:WW.audio.ctx.state,clip:WW.action.current()?.id}));
          }
        }""")
        def pause():
            page.evaluate('scrollTo(0,0)')
            page.locator('#player').hover(position={'x':140,'y':94})
            page.wait_for_timeout(300)
            page.locator('#player .ctl .cb').first.click()
            page.wait_for_function('WW.story.current.player_paused && WW.audio.ctx.state==="suspended"')
        def play():
            page.locator('#player .big-play').click()
            page.wait_for_function('!WW.story.current.player_paused && WW.audio.ctx.state==="running"')

        # 她已经伸手，玩家先按下播放。由玩家恢复，旧动作不能落到下一次暂停上。
        pause()
        page.wait_for_function("WW.action.current()?.id==='player_controls'")
        play()
        page.wait_for_function("!WW.action.busy()")
        assert page.evaluate("!log.some(e=>e.by==='momo'||e.phase==='grip')")
        page.evaluate('log.length=0')
        pause()
        page.wait_for_function("log.some(e=>e.phase==='grip')")
        page.wait_for_function('!WW.ui.live.isPaused() && !WW.story.current.player_paused && !WW.action.busy()')
        events=page.evaluate("log.filter(e=>!e.id||e.id==='player_controls')")
        start=next(e for e in events if e['k']=='player:pause' and e['paused'])
        before=next(e for e in events if e.get('phase')=='start')
        grip=next(e for e in events if e.get('phase')=='grip')
        after=[e for e in events if e.get('by')=='momo']
        assert len(after)==1 and not after[0]['paused'], events
        assert start['t']+4950 <= before['t'] < grip['t'] <= after[0]['t'], events
        assert grip['same'] and grip['clip']=='player_controls', events
        assert before['clock']==grip['clock'] and grip['story'] and grip['local'], events
        assert grip['audio']=='suspended',events
        assert any(e['k']=='action:end' and e['done'] for e in events),events
        # 第三次她先看玩家，再按播放。第四次没有专门的反应，遵守两分钟冷却。
        page.evaluate("log.length=0")
        pause()
        page.wait_for_function("log.some(e=>e.id==='glance_camera' && e.k==='action:end' && e.done)")
        page.wait_for_function("!WW.story.current.player_paused && !WW.action.busy()")
        assert page.evaluate("WW.director.st.controlCounts.pause===3 && log.filter(e=>e.by==='momo').length===1")
        page.evaluate("log.length=0")
        pause()
        page.wait_for_timeout(5400)
        assert page.evaluate("WW.ui.live.isPaused() && !log.some(e=>e.k==='pause:hand')")
        play()
        assert not errors, errors
        print('PASS 主动抢先播放、触达才恢复、第三次回看、第四次冷却',flush=True)


if __name__=='__main__':
    test_pause()
