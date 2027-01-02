"""空椅期间玩提问箱，回座时不能被下一次提问盖住。"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room

with room(at='empty') as p:
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(60000)
    p.wait_for_function('WW.director.herAway && WW.stage && WW.story.current.node==="empty"')
    p.set_viewport_size({'width':1440,'height':810})
    p.locator('.old-pen-hit').wait_for()
    p.mouse.move(502,581)
    p.mouse.down()
    p.mouse.move(217,532,steps=14)
    p.mouse.up()
    assert not p.evaluate("getSelection().toString()")
    p.evaluate("""()=>{
        window.beats=[];
        WW.stage.performer.on('glass_slam',()=>{
            beats.push(['glass_slam',WW.games.running,WW.ui.qbox.isOpen()]);
        });
        WW.bus.on('story:node',({node})=>beats.push([node]));
        window.testGame=WW.games.start('hanky',{darkroom:true,freeQuit:true});
    }""")
    p.wait_for_function("WW.games.running==='hanky'")
    p.evaluate("WW.story.choose('close_popup')")
    p.wait_for_function("WW.story.current.node==='back'")
    p.wait_for_timeout(1300)
    assert p.evaluate("WW.director.herAway && WW.games.running==='hanky' && !beats.some(b=>b[0]==='glass_slam')")
    p.evaluate("WW.games.stop('story')")
    p.wait_for_function("!WW.games.running")
    p.evaluate("WW.ui.qbox.open()")
    assert not p.evaluate("WW.ui.qbox.isOpen()")
    p.wait_for_function("WW.story.current.node==='negotiate'")
    result=p.evaluate('beats')
    assert [b for b in result if b[0]=='glass_slam']==[['glass_slam',None,False]],result
    assert not errors,errors
    print('PASS 游戏结束后回座，拍屏一次，无浮层',result)
