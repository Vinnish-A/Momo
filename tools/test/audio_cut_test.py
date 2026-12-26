"""Chromium 中听黑帧前后的直播总线。实际输出须恢复，单看播放器状态不够。"""
from pathlib import Path
from types import SimpleNamespace
import sys

from playwright.sync_api import sync_playwright
from gpu import launch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest"))
from play import service


def check():
    with service(SimpleNamespace(port=None, model=False)) as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        # 同源加载正式引擎、雨声及房间底噪。不要让其他声效盖住测试中的静音。
        page.route(base + "/", lambda r: r.fulfill(body="<html></html>", content_type="text/html"))
        page.goto(base + "/")
        page.evaluate("window.WW={bus:{on(){},emit(){}}}")
        page.add_script_tag(url=base + "/js/audio.js")
        page.add_script_tag(url=base + "/js/fx.js")
        page.evaluate("""async () => {
            const a = WW.audio;
            a.cut('silence', 500);
            await a.unlock();
            a.ambience(true);
        }""")
        page.wait_for_function("WW.audio.state().cut==='restore' && WW.audio.meter().peak>0.001", timeout=10000)
        rows = page.evaluate("""async () => {
            const a = WW.audio, fx = WW.fx;
            const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
            const rows = [];
            for(const [kind,ms] of [['hiccup',120],['freeze',700],['tear',260]]) {
                // 确保黑帧开头 40ms 处正好是卡顿的无声片段，不靠随机撞上。
                const random = Math.random;
                try {
                    Math.random = ()=>0.1;
                    a.glitch(kind, ms, {gain:-100});
                } finally { Math.random = random; }
                const tk = fx.hush();
                await wait(810);
                const quiet = a.meter().peak;
                fx.unhush(tk);
                await wait(350);
                rows.push([kind, quiet, a.meter().peak, a.state().cut]);
            }
            a.cut('silence',100);
            a.cut('silence');
            await wait(220);
            if (a.state().cut !== 'silence' || !a.meter().zero) throw Error('前一次定时静音过早解除了后一次静音');
            a.cut('restore');
            return rows;
        }""")
        for kind, quiet, back, mode in rows:
            assert quiet == 0 and back > 0.001 and mode == "restore", (kind, quiet, back, mode)
            print("PASS", kind, "黑帧峰值", quiet, "恢复后峰值", round(back, 5))
        faults = page.evaluate("""async () => {
            const a = WW.audio, sounds = [];
            // 排除背景和实录，只量机械声本身。
            a.ambience(false);
            a._real(false);
            WW.bus.emit=(event,m)=>{
                if(event==='audio:glitch') sounds.push({kind:m.fault,energy:0,peak:0,n:0});
            };
            for(let i=0;i<11;i++){
                const sample=setInterval(()=>{
                    const s=sounds.at(-1), m=a.meter();
                    s.peak=Math.max(s.peak,m.peak);
                    s.energy+=10**(m.rms/10); s.n++;
                },10);
                await a.glitch('freeze',700).ended;
                clearInterval(sample);
            }
            // 前一项测试已播放一声 freeze，先让这组剩下三声播完。
            return sounds.slice(3).map(s=>[s.kind,10*Math.log10(s.energy/s.n),s.peak]);
        }""")
        kinds = [k for k, rms, peak in faults]
        assert len(set(kinds[:4])) == len(set(kinds[4:])) == 4
        assert all(a != b for a,b in zip(kinds,kinds[1:]))
        assert all(-34 < rms < -16 and .06 < peak < .4 for k,rms,peak in faults), faults
        print("PASS 两轮四种机械故障",[(k,round(rms,1)) for k,rms,_ in faults])
        browser.close()


if __name__ == "__main__":
    check()
