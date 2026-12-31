"""Follow the visitor from unsolicited DM to the simulated outage, in one private game."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check(output=None):
    with room(at='visitor') as page:
        page.set_default_timeout(100000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == 'error' and
                ('Shader Error' in m.text or '死亡房间预载' in m.text) else None)
        # Only exercise the audio receipt, using a short local recording.
        # The private test service cannot generate the character voice.
        sample=Path(__file__).resolve().parents[2]/'site/audio/voice/lines/LN01.mp3'
        page.route('**/api/tts',lambda route:route.fulfill(path=sample,content_type='audio/mpeg'))
        page.goto(page.url.split('?')[0]+'?at=visitor&nowarm=1&dev&pace=.6', wait_until='domcontentloaded')
        page.wait_for_function("WW?.story?.current?.node==='visitor' && WW.stage")
        page.evaluate("""async()=>{
          window.cues=[];window.receipts=[];
          WW.bus.on("audio:voiceLine", e=>receipts.push([e.phase,e.audible]));
          await WW.audio.unlock();
          WW.bus.on('death:room',({on})=>cues.push([on?'death':'live',performance.now()]));
          const say=WW.climax.whisper;
          WW.climax.whisper=function(...args){
            cues.push([args[0],performance.now()]);
            return say.apply(this,args).then(ok=>{receipts.push(['played',ok]);return ok;});
          };
          window.thread=()=>WW.ui.dm.threads().find(t=>t.name===WW.director.st.said.precName);
        }""")
        decoded = page.evaluate("WW.audio.preload(['afterimage','pound_heavy','corridor_iron_knock'])")
        assert not decoded['missing'] and 'afterimage' in decoded['ok'], decoded
        page.wait_for_function("thread()?.messages.some(m=>m.text.includes('问了一圈'))")
        name = page.evaluate("thread().name")
        tab = page.locator(".dm-contact").filter(has_text=name)
        tab.click()
        composer = page.locator("#chat .chat-input textarea")
        feed = page.locator(".dm-feed")
        composer.fill("你怎么了")
        composer.press('Enter')
        feed.get_by_text('就你肯理我了', exact=True).wait_for()
        page.wait_for_function("WW.director.st.said.askedVisitor")
        composer.fill("听到了，你先别出去")
        composer.press('Enter')
        feed.get_by_text('你刚才也看见她坐着吗', exact=True).wait_for()
        page.wait_for_function("WW.director.st.said.visitorGone && thread().status==='offline'")
        assert tab.evaluate("t=>t.classList.contains('is-offline')")
        receipts=page.evaluate('receipts')
        assert page.evaluate('WW.director.st.said.visitorVoice===true'), (page.evaluate("cues"),receipts)
        assert ['start',True] in receipts and ['played',True] in receipts, receipts
        composer.fill("你还在吗")
        composer.press("Enter")
        page.wait_for_function("cues.some(e=>e[0]==='death')")
        if output:
            output.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(output / "visitor-death.png"))
        page.wait_for_selector('.simulated-cut')
        page.wait_for_selector('.simulated-cut canvas')
        assert page.evaluate("document.querySelector('.simulated-cut').getBoundingClientRect().right===innerWidth")
        if output:
            page.wait_for_timeout(3350)
            page.screenshot(path=str(output / 'visitor-blackout.png'))
        page.wait_for_function("WW.story.current?.node==='compare'")
        assert page.evaluate("!document.querySelector('.simulated-cut,.room-disconnected') && WW.director.kicks()===0")
        cues = page.evaluate('cues')
        assert [item[0] for item in cues] == ['你在和谁聊天啊？','death','live'], cues
        assert 5950 < cues[2][1] - cues[1][1] < 7400, cues
        before = page.evaluate('thread().messages.map(m=>[m.text,m.read])')
        assert before[-1] == ['你还在吗', False], before[-1]
        assert len(before) == 8, before
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("WW?.story?.current && WW.director.st.said.visitorGone")
        tab.click()
        assert page.evaluate("WW.ui.dm.threads().find(t=>t.name===WW.director.st.said.precName).messages.map(m=>[m.text,m.read])") == before
        assert tab.evaluate("t=>t.classList.contains('is-offline')")
        assert not errors, errors
        print("PASS visitor DM both replies, death, outage, unread status and reload", cues)


if __name__ == '__main__':
    check(Path(sys.argv[1]) if len(sys.argv)>1 else None)
