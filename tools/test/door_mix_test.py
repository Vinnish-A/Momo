"""用 Chromium 的 Web Audio 实测直播雨声、门声、剧情静音和玩家静音。"""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page()
        # 只启动游戏的声音引擎，固定雨声循环起点和敲门变体。
        page.route("**/mix-test", lambda route: route.fulfill(
            content_type="text/html",
            body="""<script>window.WW={bus:{on(){},emit(){}}}; Math.random=()=>.37</script>
            <script src="/js/audio.js"></script>"""))
        page.goto(base + "/mix-test")
        page.evaluate("WW.audio.unlock()")
        page.wait_for_function("WW.audio.started")
        result = page.evaluate("""async () => {
            const A = WW.audio, wait = ms => new Promise(r => setTimeout(r, ms));
            const {missing} = await A.preload(['rain_distant','rain_window','rain_gutter',
                'room_tone','lamp_hum','corridor_iron_knock','pound_heavy','real']);
            if (missing.length) throw Error(missing.join());
            async function read(ms) {
                const start = performance.now();
                let peak = 0, power = 0, n = 0;
                while (performance.now()-start < ms) {
                    const m = A.meter();
                    peak = Math.max(peak,m.peak);
                    power += 10**(m.rms/10);
                    n++;
                    await wait(3);
                }
                return {peak, rms:10*Math.log10(power/n)};
            }
            const knocks = () => {
                for (let i=1; i<=6; i++)
                    A.sfx('corridor_iron_knock',{variant:i,gain:1,pos:{x:-.7,y:0,z:1.3},delay:i*.45});
            };
            A.volume(1); A.ambience(true);
            await wait(500);
            const room = await read(2200);
            A.nearRain(true);
            await wait(100);
            const near = await read(1600);
            A.cut('silence');
            await wait(120);
            const silent = await read(400);
            knocks();
            const door = await read(3150);
            A.knock({n:3});
            const rear = await read(1300);
            A.volume(0);
            await wait(100);
            A.knock({n:3});
            A.sfx('corridor_iron_knock',{gain:1});
            const muted = await read(1250);
            A.volume(1); A.nearRain(false); A.cut('restore');
            await wait(350);
            const restored = await read(1600);
            return {room,near,door,rear,restored,silent:silent.peak,muted:muted.peak};
        }""")
        browser.close()
        assert result["silent"] == result["muted"] == 0, result
        room = result["room"]["rms"]
        assert -41 < room < -34 and abs(result["restored"]["rms"] - room) < 3, result
        assert 3 < result["near"]["rms"] - room < 9, result
        assert result["door"]["rms"] > room + 8, result
        assert result["rear"]["peak"] > result["room"]["peak"], result
        assert all(result[k]["peak"] < 1 for k in ("room","near","door","rear")), result
        print("PASS 门声和环境声 RMS (dBFS)", {k: round(v["rms"], 1)
              for k, v in result.items() if isinstance(v, dict)})


if __name__ == "__main__":
    main()
