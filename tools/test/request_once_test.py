"""点播邀请不因刷新或重新进入点播窗口而重复。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

with room(at='request') as p:
    p.set_default_timeout(60000)
    errors = []
    p.on('pageerror',lambda error: errors.append(str(error)))
    for i in range(2):
        if i:
            p.reload(wait_until='domcontentloaded')
        p.wait_for_function("window.WW?.story?.current?.node==='request' && !!WW.action.window('act1_hype')")
        p.wait_for_timeout(1200)
        count = p.evaluate("""() => {
            const line=WW.story.current.lines[0];
            return WW.ui.chat.savedLog().filter(m=>m.user===line.speaker&&m.text===line.text).length;
        }""")
        assert count == 1,(i,count)
        assert p.evaluate("WW.ui.points.get() >= 200")
    assert not errors,errors
    print('PASS 芝士只邀请一次，刷新后仍能点播')
