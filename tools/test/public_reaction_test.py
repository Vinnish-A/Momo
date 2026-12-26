"""用页面实际播放、投屏和公屏到达时间检查反应。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room


def check_phone():
    with room(at="rooster") as page:
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.evaluate("""async()=>{
            const times=window.timeline={};
            const mark=k=>{times[k]??=performance.now()};
            window.beforeChicken=[];
            WW.bus.on('chat:arrived', e=>{
                mark(e.text);
                if(e.her && times.scroll && !times.first) beforeChicken.push(e.text);
            });
            const tap=(obj,k,f)=>{
                const fn=obj[k];
                obj[k]=function(...args){f(...args);return fn.apply(this,args)};
            };
            tap(WW.fx,'hit',o=>{if(o.image?.endsWith('chicken_doodle.jpg'))mark('doodle')});
            WW.bus.on('audio:scream',({ms})=>{if(ms>=2000)mark('scream')});
            tap(WW.stage.phone,'scroll',()=>mark('scroll'));
            tap(WW.audio,'chicken',o=>mark(o.broken?'second':'first'));
            while(!WW.phonecast) await new Promise(r=>setTimeout(r,25));
            const pc=WW.phonecast;
            tap(pc,'open',()=>mark('open'));
            tap(pc,'at',i=>mark('slide'+i));
            tap(pc,'burst',()=>mark('burst'));
            const play=pc.playClip.bind(pc);
            pc.playClip=async (...args)=>{
                const seen=await play(...args);
                mark(seen?'end':'skipped');
                return seen;
            };
        }""")
        page.wait_for_function("timeline['别说了']", timeout=165000)
        t = page.evaluate('timeline')
        def after(cue, msg):
            gap = t[msg] - t[cue]
            print(msg, round(gap / 1000, 2), flush=True)
            assert 9900 <= gap < 25000, (cue, msg, t)
        after('scroll', '主播开始摸鱼了w')
        assert page.evaluate("beforeChicken") == ["玩会手机"]
        assert t['主播开始摸鱼了w'] + 4000 <= t['玩会手机'] < t['open'] < t['first']
        assert t['first'] < t['笑死'] < t['再听一遍'] < t['second']
        after('open', '投屏了投屏了')
        after('open', '这不就是主播')
        if 'end' in t:
            after('end', '最后那一下有点瘆人')
        else:
            assert 'skipped' in t and '最后那一下有点瘆人' not in t
        after('slide4', '大触来了w')
        after('first', '哈哈哈哈哈哈')
        assert t['主播也刷这个啊w'] < t['second']
        assert t['second'] <= t['doodle'] <= t['scream'] < t['？？？'], t
        after('burst', '？？？')
        assert t['？？？'] < t['最后那一声不是鸡吧'] < t['别说了']
        assert not errors, errors
        print('PASS 投屏与鸡叫', flush=True)


def check_visitor():
    with room(at="visitor") as page:
        page.evaluate("""()=>{
            window.speech=[];
            const lines=WW.story.current.lines.filter(x=>x.channel==='public').map(x=>x.text);
            WW.bus.on('chat:arrived',({text})=>{
                if(lines.includes(text)) speech.push([lines.indexOf(text),performance.now()]);
            });
        }""")
        page.wait_for_function("speech.length===5", timeout=80000)
        rows = page.evaluate("speech")
        assert [row[0] for row in rows] == list(range(5)), rows
        gaps = [round((b[1]-a[1])/1000, 2) for a,b in zip(rows,rows[1:])]
        assert min(gaps[:3]) > 5 and gaps[-1] > 4, gaps
        print('PASS 游客与小满', gaps, flush=True)


def check_return():
    with room(at="visitor_return") as page:
        page.evaluate("""()=>{
            window.speech=[];
            const lines=WW.story.current.lines.filter(x=>x.channel==='public').map(x=>x.text);
            WW.bus.on('chat:arrived',({user,text})=>{
                if(lines.includes(text)) speech.push([user,lines.indexOf(text),performance.now()]);
            });
        }""")
        page.wait_for_function("WW.director.st.qbox.history.some(x=>x.q==='刚才那个人死了吗')",timeout=80000)
        rows, post = page.evaluate("[speech,performance.now()]")
        assert [r[1] for r in rows] == list(range(4)) and len({r[0] for r in rows}) == 1, rows
        gaps = [(b[2]-a[2])/1000 for a,b in zip(rows,rows[1:])]
        assert gaps[0] >= 4 and gaps[1] >= 17 and gaps[2] >= 5 and post-rows[-1][2] >= 17000, (gaps,post-rows[-1][2])
        print('PASS 游客回来报平安与匿名提问', gaps, (post-rows[-1][2])/1000, flush=True)


def check_box():
    with room(at="delivery") as page:
        page.wait_for_function("WW.story?.current?.node==='delivery'", timeout=40000)
        page.evaluate("""()=>{
            window.opening=[];
            const record = (user,text) => opening.push([user,text,Date.now()]);
            WW.bus.on('chat:arrived',({user,text})=>record(user,text));
            window.firstPost = WW.director.st.qbox.history.find(x=>x.q==='你看到那个新来的吗');
        }""")
        page.wait_for_function("opening.some(x=>x[1]==='不是我')", timeout=35000)
        post, chat = page.evaluate("[firstPost, opening]")
        assert post["a"] == "看到啦" and post["posted"]
        lines = [at for who, text, at in chat if text == "谁在提问箱里问新人啊w"]
        assert len(lines) == 1 and lines[0] - post["at"] >= 9900, (post["at"], chat)
        assert next(at for who, text, at in chat if text == "不是我") - lines[0] >= 4600
        print('PASS 匿名问答公开到芝士开口', lines[0] - post["at"], 'ms', flush=True)


if __name__ == '__main__':
    check_box()
    check_phone()
    check_visitor()
    check_return()
