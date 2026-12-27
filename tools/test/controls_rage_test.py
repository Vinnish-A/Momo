"""播放器第八次操作。真实按钮、模拟切屏、全屏惊吓和重连，用独立试玩服务。

python3 -B tools/test/controls_rage_test.py [--out /tmp/controls-rage] [act1 desktop phone safe away]
"""

import argparse
import json
import tempfile
import time
from pathlib import Path

from player_reach_test import MUTE, PAUSE, PLAY, button, room


def setup(page, node):
    page.set_default_timeout(60000)
    page.wait_for_function(
        """node => WW.story.current?.node === node && WW.meta.inited && WW.audio.started &&
        !WW.stage.buffering && WW.story.current.player_paused === false""",
        arg=node,
    )
    page.evaluate("""() => {
        const s=WW.director.st;
        window.trace={counts:[],phases:[],hands:[],shots:[],slams:[],peak:0,hauntPeak:0,warnings:0,captions:[]};
        window.hide=hidden=>{
            // Playwright 强制前台焦点，模拟 document.hidden，不代替游戏计数。
            if(hidden) Object.defineProperty(document,'hidden',{configurable:true,value:true});
            else delete document.hidden;
            document.dispatchEvent(new Event('visibilitychange'));
        };
        const now=()=>Math.round(performance.now());
        WW.bus.on('meta:control', ({n,kind}) => trace.counts.push([n,kind]));
        for (const key of ['meta:shot','meta:shotstep','meta:rage'])
            WW.bus.on(key, () => trace.shots.push(key));
        for (const key of ['volume:hand','pause:hand'])
            WW.bus.on(key, e=>{ if(e.phase!=='drag') trace.hands.push([key,e.phase]); });
        WW.bus.on('meta:control-warning',()=>trace.warnings++);
        const slam=WW.audio.deskSlam, caption=WW.ui.live.caption;
        WW.audio.deskSlam=()=>{trace.slams.push(now()); return slam();};
        WW.ui.live.caption=(text,...args)=>{
            const lines=WW.story.current.control_lines||{};
            const key=Object.keys(lines).find(k=>lines[k]===text);
            if(key) trace.captions.push(key);
            if(key==='button') {
                trace.speech = [now(), WW.audio.ctx.state, WW.controlHorror.frozen];
            } else if (!text && trace.speech && !trace.spoken) trace.spoken=now();
            return caption(text,...args);
        };
        WW.bus.on('meta:controls-rage', e=>{
            const phase=e.phase, at=now(), el=document.querySelector('.controls-impact');
            const r=el?.getBoundingClientRect();
            trace.phases.push([phase,at]);
            if(phase==='hit') {
                const {rig,camera}=WW.stage, hand=rig.effectorWorld('R','palm');
                trace.camera.slamTime=WW.stage.performer.layers.body.t;
                trace.slam = [hand.y-rig.cfg.desk.top,hand.project(camera).y,!!el,WW.controlHorror.frozen];
            }
            if(phase==='haunt') trace.impact = r ? [r.x,r.y,r.width,r.height] : null;
            if(phase==='hit'||phase==='haunt') {
                const key=phase==='hit'?'peak':'hauntPeak';
                const listen=()=>{
                    trace[key]=Math.max(trace[key],WW.audio.meter().peak);
                    if(now()-at<700) requestAnimationFrame(listen);
                };
                listen();
            }
        });
        // 屏幕内容在 WebGL 里，边框和台灯画在房间底图上。检查两边每帧是否用了同一个裁切。
        trace.camera = {samples:0, drift:0, peak:1, shots:[]};
        const checkLens = () => {
            const S = WW.stage, gl = S.renderer.domElement, view = S.camera.view;
            if (S.performer.layers.body?.name === 'player_control_rebuke') {
                const room = gl.parentNode.firstElementChild;
                const m = new DOMMatrix(getComputedStyle(room).transform);
                const z = view.fullWidth/S.frameInfo().vw;
                const rec = trace.camera;
                // 定格到落掌只有两个景别，记录每次变焦的首帧。
                if (WW.controlHorror.frozen && !trace.slam) {
                    const zoom = Math.round(z*100)/100;
                    if (zoom!==rec.shots.at(-1)?.[0]) rec.shots.push([zoom,S.performer.layers.body.t]);
                }
                rec.samples++;
                rec.peak = Math.max(z,rec.peak);
                rec.drift = Math.max(rec.drift, Math.abs(m.e+view.offsetX), Math.abs(m.f+view.offsetY),
                    Math.abs(m.a-z)*view.width, Math.abs(m.d-z)*view.height);
                if (gl.style.transform) rec.canvasMoved=true;
            }
            if (!trace.impact) requestAnimationFrame(checkLens);
        };
        checkLens();
        window.stillState=()=>[WW.stage.performer.layers.body?.t,WW.stage.camera.projectionMatrix.elements,
             document.querySelector('.ov-pomo')?.textContent,document.querySelector('.g-ring-fg')?.style.strokeDashoffset,
             document.querySelector('#chat .chat-list')?.textContent,WW.controlHorror.still];
        window.shotState=()=>[WW.meta.shots(),s.said['meta:shotStep']||0,WW.story.current.kick.counts.shots||0];
    }""")
    page.wait_for_timeout(500)


def switch(page, ms):
    page.evaluate("hide(true)")
    page.wait_for_timeout(ms)
    page.evaluate("hide(false)")


def pause_resume(page):
    button(page, PAUSE, False)
    page.wait_for_function("WW.story.current.player_paused")
    switch(page, 1300)
    assert page.evaluate("WW.ui.live.controls.state().paused")
    button(page, PLAY, False)
    page.wait_for_function("WW.story.current.player_paused === false")


def mixed(page, first_act):
    page.evaluate("WW.ui.live.paused(true)")
    page.wait_for_function("WW.story.current.player_paused")
    page.evaluate("WW.ui.live.paused(false)")
    page.wait_for_function("WW.story.current.player_paused === false")
    switch(page, 260)
    page.wait_for_timeout(2200)
    assert page.evaluate("!trace.counts.length"), "程序暂停或短暂切屏不应计入"
    button(page, MUTE, False)
    assert page.evaluate("WW.ui.live.controls.state().muted")
    if first_act:
        page.keyboard.press("PrintScreen")
        page.wait_for_timeout(2500)
        assert page.evaluate("""() => WW.ui.live.controls.state().muted && !WW.director.st.controlCounts.mute &&
            !WW.volume.state().hand && !WW.volume.state().sv && !trace.shots.length""")
    page.locator(MUTE).click()
    assert not page.evaluate("WW.ui.live.controls.state().muted")
    # 两秒内反复开关只算一次。
    page.locator(MUTE).click()
    page.locator(MUTE).click()
    page.wait_for_timeout(2300)
    switch(page, 8500 if first_act else 1300)
    if first_act:
        assert page.evaluate("!WW.director.herStaring && !WW.director.st.aways?.length")
    page.wait_for_timeout(2300)
    pause_resume(page)
    counts = page.evaluate("trace.counts")
    print("first act" if first_act else "mixed", counts, flush=True)
    assert counts == ([] if first_act else [[1, "mute"], [1, "pause"]])
    assert page.evaluate("!trace.phases.length && !trace.hands.length")
    if first_act:
        assert page.evaluate("""() => WW.story.current.act==='I' && Object.values(WW.director.st.controlCounts).every(n=>n===0) &&
            !WW.director.st.controlCounts.mute && !trace.shots.length && !WW.director.st.volHandSeen""")


def trigger(page, folder, phone, safe=False, away=False):
    if phone or safe or away:
        # 桌面完整触发八次，手机只补到第七次，用真实静音按钮验证另一条触发路径。
        page.evaluate("k=>WW.director.st.controlCounts[k]=7", "away" if away else "mute" if phone else "pause")
    else:
        for n in range(2, 8):
            page.wait_for_timeout(2350)
            button(page, PAUSE, False)
            page.wait_for_function("WW.story.current.player_paused")
            button(page, PLAY, False)
            page.wait_for_function("!WW.story.current.player_paused")
            page.wait_for_function("n=>trace.counts.at(-1)?.[0]===n", arg=n, timeout=4000)
        page.wait_for_function("trace.warnings===1", timeout=20000)
        assert page.evaluate("trace.captions.includes('avoid') && !trace.phases.length")
    page.wait_for_timeout(2300)
    if safe:
        # 正在按圆珠笔时突然暂停，旧版会等着已经停住的手，永远轮不到拍桌。
        page.evaluate("WW.ui.live.safeMode(true); WW.ui.live.setCam('hand'); void WW.action.perform('click_pen')")
        page.wait_for_function("WW.action.current()?.id==='click_pen'")
    if away:
        # 模拟手机挂起后台定时器，只在回到前台时补记一次。
        page.evaluate("WW.director.st.controlCounts.mute=5; WW.director.st.controlCounts.pause=6; hide(true)")
        page.evaluate("WW.haunt.lastHiddenAt-=61000; hide(false)")
        assert page.evaluate("!WW.director.st.said['meta:empty2'] && WW.director.st.controlCounts.away===8")
    else:
        button(page, MUTE if phone else PAUSE, phone)
    page.wait_for_function("trace.phases.length", timeout=35000)
    until = time.monotonic() + 50
    previous = ""
    while time.monotonic() < until:
        phase = page.evaluate("trace.phases.at(-1)[0]")
        if phase != previous:
            if phase != "freeze":
                page.screenshot(path=folder / f"{phase}.png")
            print(phase, flush=True)
            previous = phase
            if phase == "freeze":
                # 翻转按前台渲染帧计时，低帧率下不能按墙钟猜它何时停稳。
                page.wait_for_function("""() => {
                    const el=document.querySelector('.control-reverse-pause');
                    return el && new DOMMatrix(getComputedStyle(el).transform).m11 < -.9999;
                }""", timeout=4500)
                key = page.locator(".control-reverse-pause")
                rect = key.bounding_box()
                size = page.viewport_size
                assert rect and rect["width"] >= .24 * min(size.values()), rect
                assert abs(rect["x"] + rect["width"]/2 - size["width"]/2) < 3
                assert key.evaluate("e=>new DOMMatrix(getComputedStyle(e).transform).m11<0")
                stamp = page.evaluate("stillState()")
                assert stamp[-1]
                page.screenshot(path=folder / "pause.png")
                page.wait_for_timeout(650)
                assert stamp == page.evaluate("stillState()")
            if phase == "hit":
                assert not page.locator(".control-pause-view").count()
                if not safe:
                    page.locator(".controls-impact video").wait_for(timeout=4000)
                    page.wait_for_timeout(150)
                    page.screenshot(path=folder / "close.png")
                else:
                    assert not page.locator(".controls-impact video").count()
        if phase == "black":
            break
        page.wait_for_timeout(35)
    back = page.locator("#outside .bo-re")
    back.wait_for(timeout=5000)
    page.wait_for_function("WW.story.current.away && WW.story.current.kick.times===1", timeout=6000)
    assert page.evaluate("""() => {
        const s=WW.story.current;
        return s.away && s.kick.cause==='controls' && s.kick.counts.controls===1 &&
            s.kick.times===1 && s.grace===30 && WW.audio.state().cut==='silence';
    }""")
    page.screenshot(path=folder / "outside.png")
    with page.expect_response("**/return") as response:
        if phone:
            back.tap()
        else:
            back.click()
    assert response.value.ok
    page.wait_for_function(
        """() => {
        const s=WW.story.current;
        return s.node==='archive' && !s.away && s.kick.counts.controls===1 && !WW.director.kicking &&
            !WW.ui.live.isPaused() && !s.player_paused && !document.querySelector('#outside,.controls-impact') &&
            WW.audio.state().cut==='restore';
    }""",
        timeout=10000,
    )
    page.wait_for_timeout(800)
    page.screenshot(path=folder / "back.png")
    assert page.evaluate("WW.director.st.controlCounts") == dict(
        pause=6 if away else 0, away=0, mute=5 if away else 0 if phone or safe else 1)
    assert page.evaluate("!WW.stage.buffering")
    result = page.evaluate("trace")
    print(result["counts"], result["phases"], "peak", result["peak"], flush=True)
    assert result["counts"][-1] == [8, "away" if away else "mute" if phone else "pause"]
    assert sum(n == 8 for n, _ in result["counts"]) == 1
    assert [k for k, _ in result["phases"]] == ["start", "speak", "freeze", "hit", "haunt", "black"]
    assert result["impact"] == [0, 0, page.viewport_size["width"], page.viewport_size["height"]]
    height, screen_y, overlay, frozen = result["slam"]
    assert .012 < height < .04 and -.94 < screen_y < 0 and not overlay and frozen, result["slam"]
    lens = result["camera"]
    assert lens["samples"] > 10 and lens["peak"] > 1.5 and lens["drift"] < 1.5 and not lens.get("canvasMoved"), lens
    assert [zoom for zoom, _ in lens["shots"]] == [1.66, 1.1], lens
    assert .10 <= lens["slamTime"] - lens["shots"][1][1] <= .30, lens
    times = dict(result["phases"])
    speech, audio, frozen = result["speech"]
    assert audio == "running" and not frozen
    assert times["speak"] <= speech < result["spoken"] <= times["freeze"] - 350, result
    assert times["hit"] - times["freeze"] >= 4200, times
    assert times["haunt"] - times["hit"] >= 760, times
    if not safe:
        assert times["black"] - times["haunt"] > 1100, times
        assert .02 < result["hauntPeak"] < 1, result
    assert len(result["slams"]) == 1 and abs(result["slams"][0] - times["hit"]) < 50
    assert result["captions"] == (["button"] if phone or safe or away else ["avoid", "button"])
    if phone:
        assert [phase for event, phase in result["hands"] if event == "volume:hand"] == [
            "start",
            "grip",
            "release",
            "end",
        ]
    elif not safe and not away:
        assert result["counts"] == [[1,"mute"]] + [[n,"pause"] for n in range(1,9)]
    assert result["peak"] > 0.02, "冲击时音频输出太低"
    assert not result["shots"]
    assert page.evaluate("!WW.ui.live.controls.state().muted && WW.ui.live.controls.state().volume > 0")
    page.wait_for_function("WW.audio.meter().peak > 0.001", timeout=6000)


def check(case, folder):
    folder.mkdir(exist_ok=True, parents=True)
    node = "request" if case == "act1" else "archive"
    phone = case == "phone"
    with room(at=node, phone=phone) as page:
        errors, receipts = [], []
        page.on(
            "response",
            lambda res: (
                receipts.append((res.url.rsplit("/", 1)[-1], res.status))
                if res.url.endswith(("/controls", "/return", "/shots")) or (case == "act1" and res.url.endswith("/screen"))
                else None
            ),
        )
        page.on("pageerror", lambda error: errors.append(str(error)))
        setup(page, node)
        if node == "archive":
            page.evaluate("WW.director.st.shots = WW.director.st.said['meta:shotStep'] = 2")
        before = page.evaluate("shotState()")
        try:
            if case in ("desktop","act1"):
                mixed(page, case == "act1")
            if case != "act1":
                trigger(page, folder, phone, case == "safe", case == "away")
            assert before == page.evaluate("shotState()")
            assert receipts == ([] if case == "act1" else [("controls", 200), ("return", 200)]), receipts
            assert not errors, errors
        finally:
            (folder / "trace.json").write_text(json.dumps(page.evaluate("trace"), ensure_ascii=False))
        print(case, "ok", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path)
    parser.add_argument("cases", nargs="*", default=["act1", "desktop", "phone", "safe", "away"])
    args = parser.parse_args()
    out = args.out or Path(tempfile.mkdtemp(prefix="controls-rage-"))
    print(out, flush=True)
    for case in args.cases:
        if case not in ("act1", "desktop", "phone", "safe", "away"):
            parser.error("unknown case " + case)
        check(case, out / case)
