"""隔离 Chromium。用本地短配音代替服务响应，核对合成请求、实际发声、嘴型和音量手。"""
from pathlib import Path
from types import SimpleNamespace
import sys

from playwright.sync_api import sync_playwright
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest'))
from play import service

clip = Path(__file__).resolve().parents[2] / 'site/audio/voice/lines/LN01.mp3'


def check():
    with service(SimpleNamespace(port=None,model=False)) as base, sync_playwright() as pw:
        b=launch(pw)
        for node in ['archive','rest','negotiate','clear','stay1']:
            page=b.new_page(viewport={'width':390 if node=='rest' else 1240,'height':820},has_touch=node=='rest',is_mobile=node=='rest')
            page.set_default_timeout(60000)
            requests=[]
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            def synth(route):
                requests.append(route.request.post_data_json)
                route.fulfill(path=clip,content_type='audio/mpeg')
            page.route('**/api/tts',synth)
            page.goto(base+'/?dev&pace=.15&at='+node+'&nowarm=1',wait_until='domcontentloaded')
            page.wait_for_function("window.WW?.stage && WW.story?.current && WW.audio?.started")
            page.evaluate("""()=>{
                window.sounds=[];window.captions=[];window.mouths=0;
                const rig=WW.stage.rig;
                window.touches=[];
                WW.bus.on('volume:hand',p=>touches.push({...p,
                    sameRig:rig===WW.stage.rig,id:WW.action.current()?.id,
                    muted:WW.ui.live.controls.state().muted,
                    volume:WW.ui.live.controls.state().volume
                }));
                const original=WW.stage.mouth;
                WW.stage.mouth=function(an){
                  if(an instanceof AnalyserNode)mouths++;
                  return original.apply(this,arguments);
                };
                WW.bus.on('audio:voiceLine',m=>{ if(m.phase==='start')sounds.push([m.text,m.audible,m.url.startsWith('blob:')]); });
                WW.bus.on('ui:caption',m=>{if(m.text)captions.push(m.text)});
            }""")
            try:
                if node=='clear':
                    page.wait_for_function("sounds.filter(([t])=>t?.includes('只有我们俩')).length>0")
                    assert page.evaluate("sounds.every(([text,heard,blob])=>heard&&blob&&captions.includes(text))")
                elif node=='stay1':
                    page.wait_for_function("sounds.some(([t])=>t?.includes('做我的同桌') && t.includes(WW.director.st.name))")
                    assert page.evaluate('sounds[0][1] && sounds[0][2]')
                    page.evaluate("WW.climax.send('我不愿意')")
                    page.wait_for_function("WW.story.current.node==='kick' && sounds.length>1")
                    assert page.evaluate("sounds[1][1] && sounds[1][2] && captions.includes(sounds[1][0])")
                else:
                    page.wait_for_function("sounds.some(([t])=>t?.includes(WW.director.st.name))",timeout=30000)
                    page.wait_for_function('!WW.voice.busy')
                    assert page.evaluate('sounds[0][1] && sounds[0][2]')
                if node=='rest':
                    assert page.evaluate("sounds[0][0].includes('别回头')")
                    page.evaluate("document.querySelector('#player .vol button').click()")
                    page.wait_for_function("touches.some(e=>e.phase==='grip')")
                    assert page.evaluate("touches.some(e=>e.phase==='grip'&&!e.slider&&e.muted)")
                    page.wait_for_function("WW.ui.live.controls.state().volume===1 && !WW.volume.busy()")
                if node=='archive':
                    page.evaluate("""()=>{
                        WW.director.st.reading='qing1 zao3';
                        window.mute=()=>document.querySelector('#player .vol button').click();
                        mute();
                    }""")
                    assert page.evaluate('WW.audio.state().vox===0 && WW.audio.state().volume===0')
                    assert not page.evaluate('WW.voice.name()')
                    page.wait_for_function("touches.some(e=>e.phase==='grip')")
                    assert page.evaluate("touches.some(e=>e.phase==='grip'&&e.slider&&e.muted)")
                    page.wait_for_function("touches.some(e=>e.phase==='release')")
                    assert page.evaluate("touches.some(e=>e.phase==='drag'&&e.volume>0&&e.volume<1)")
                    page.wait_for_function("sounds.some(([t])=>t?.includes('听清'))")
                    page.wait_for_function("!WW.voice.busy && !WW.volume.busy()")
                    page.evaluate("mute()")
                    n=page.evaluate("sounds.length")
                    page.wait_for_timeout(1750)
                    assert page.evaluate("sounds.length") == n
                    page.evaluate("mute()")
                    page.wait_for_function("sounds.some(([t])=>t?.includes('恨死'))")
                    assert requests[-1]['reading'].startswith('qing1 zao3 ')
                if node in ('archive','rest'):
                    assert page.evaluate("touches.filter(e=>e.phase==='grip').every(e=>e.sameRig&&e.id==='player_controls')")
                    assert page.evaluate("touches.some(e=>e.phase==='end'&&e.completed)")
                    assert page.evaluate("WW.action.log().some(e=>e.id==='player_controls'&&e.done)")
                assert page.evaluate('mouths>0')
                assert not errors,errors
                print('PASS',node,len(requests),'次合成',page.evaluate('sounds'),flush=True)
            finally:
                print('页面错误',errors[:3],flush=True)
                page.close()
        b.close()


if __name__=='__main__':
    check()
