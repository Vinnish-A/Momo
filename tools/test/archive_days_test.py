"""公开回放按日期重建。查旧号不解锁隐藏场，倒带也不改变公屏或角色去向。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room

with room(at='archive') as page:
    errors = []
    page.on('response', lambda r: errors.append(r.url.split('?')[0]) if r.status>=400 else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(60000)
    page.wait_for_function("WW.story.current?.node==='archive' && WW.stage?.rig")
    report = page.evaluate("""() => {
      const v=WW.vod, {viewers,rests}=v.D.data.vods.archive;
      const dates=new Set(), poses=new Set(), ordinary=new Set();
      for (let d=1;d<=1030;d++) {
        const day=v.find(d===1?'opening-day':'d'+String(d).padStart(4,'0'));
        if (day.day!==d) throw Error('day '+d);
        if (!day.synthetic) continue;
        for (const m of day.later) {
          const record=viewers[m.user];
          if (record && (d<record.visits[0][0] || d>record.visits[2][0])) throw Error(m.user+d);
        }
        for (const b of day.breaks) {
          if (b.until>=day.durSec || b.until%1800<1500 || !rests.includes(b.pose)) throw Error('break '+d);
          if (b.still) {dates.add(d); poses.add(b.pose);}
          else ordinary.add(b.pose);
        }
      }
      for (const [name,row] of Object.entries(viewers)) {
        for (const [day,text] of row.visits) {
          const vDay=v.syntheticForDay(day);
          if (!vDay.later.some(l=>l.user===name && l.text===text)) throw Error(name+day);
        }
        if (!dates.has(row.visits[2][0])) throw Error(name);
      }
      return [dates.size,poses.size,ordinary.size,[...poses].every(p=>ordinary.has(p))];
    }""")
    assert report == [128,4,8,True], report
    print('PASS',report,flush=True)
    page.evaluate("WW.ui.go('/vods')")
    field = page.locator('.va-search-in:visible').first
    def search(key):
        field.fill(key)
        field.press('Enter')
        return page.locator('#vod-grid-page .vod-card')
    assert search('1').first.get_attribute('data-id')=='opening-day'
    assert search('0').count()==0
    assert search('868').count()==0
    assert search('芝士焗饭').first.get_attribute('data-id')=='d1030'
    assert search('第27天').count()==1
    assert search('27').count()>1
    assert not page.evaluate("WW.ui.vods.isUnlocked('d0868') || WW.ui.vods.isUnlocked('d0001')")
    assert page.evaluate('''()=>{
      const v=WW.vod.find('d1030'), first=v.replay.find(l=>l.user==='芝士焗饭');
      return first && WW.vod.searchChat(v,first.user).t===first.t && WW.vod.searchChat(v,first.text.toLowerCase());
    }''')
    cards=search('今天也要早睡')
    assert cards.count()>=3
    page.locator('#vod-grid-page [data-id="d0758"]').click()
    page.wait_for_function("WW.vod.stage && WW.vod.cur?.sound && WW.ui.vodPlayer.state()?.t>0")
    assert page.evaluate("""() => {
      const line=WW.vod.cur.vod.later.find(l=>l.user==='今天也要早睡');
      return Math.abs(WW.ui.vodPlayer.state().t-line.t)<6;
    }""")
    toggle = page.locator('.vod-ctl > button').first
    toggle.click()
    page.evaluate("""() => {
      window.player=WW.ui.vodPlayer;
      window.cue=WW.vod.cur.vod.breaks.find(b=>b.still);
      window.body=()=>WW.vod.stage._perf.layers.body?.name;
      window.clock=()=>WW.vod.stage._perf.time;
      player.seek(cue.still+3,true);
    }""")
    page.wait_for_timeout(300)
    assert not page.evaluate('player.state().playing')
    assert page.evaluate("""() => {
      const c=WW.vod.cur;
      return c.held && body()===cue.pose && c.list.textContent.includes('大理那张票买到了')
        && !c.ev.some(e=>e.t>=cue.at && e.t<cue.until && e.line?.user==='寞寞');
    }""")
    page.evaluate('''() => {
      window.strokes=[];
      WW.vod.stage.on('pen',e=>strokes.push(e.on));
      player.seek(cue.at-1,true);
      player.setRate(2);
    }''')
    toggle.click()
    page.wait_for_function('WW.vod.cur.held && body()===cue.pose',timeout=25000)
    assert not errors, errors
    page.evaluate('strokes.length=0')
    page.wait_for_function("player.state().t>cue.still+3.2")
    start=page.evaluate('clock()')
    page.wait_for_timeout(650)
    assert page.evaluate('clock()')==start
    assert not page.evaluate('strokes.includes(true)')
    page.evaluate("player.seek(cue.until-1,true)")
    page.wait_for_function("strokes.includes(true)",timeout=25000)
    page.evaluate("player.seek(cue.until+10,true)")
    page.wait_for_function("!WW.vod.cur.held && !body()?.startsWith('rest_')")
    toggle.click()
    page.evaluate("""() => {
      for (const pose of WW.vod.D.data.vods.archive.rests) {
        const rest={at:10,pose,still:22,until:100};
        WW.action.replay(WW.vod.stage,rest,28,true,true);
        if(body()!==pose) throw Error(body()+' expected '+pose);
      }
      player.seek(cue.still+5,true);
      player.seek(cue.at-20,true);
    }""")
    assert page.evaluate("!WW.vod.cur.held && !body()?.startsWith('rest_')")
    page.evaluate("player.seek(cue.still+3,true)")
    assert page.evaluate("body()===cue.pose")
    page.keyboard.press('Escape')
    page.wait_for_function('!WW.vod.cur && !WW.vod.stage')
    assert search('759').count()==1
    assert page.evaluate("""WW.vod.find('d0759').later.some(l=>l.user==='林间有雨' && l.text.includes('洱海'))""")
    assert not errors, errors
    print('PASS 旧号搜索、休息动作、暂停、快进、倒带、关闭')
