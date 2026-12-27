"""直播间播放器触达验收。python3 -B tools/test/player_reach_test.py [--out /tmp/reach]

用私有服务和实际的播放器按钮。每次单独起浏览器上下文，避开随机重演的冷却期。
输出 #player 原图及逐帧骨骼、控件、暂停时钟记录，不写玩家消息或存档。
"""

import argparse
import json
import math
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

PAUSE = "#player .ctl > .cb:first-child"
MUTE = "#player .vol button"
PLAY = "#player .big-play"


def button(page, selector, phone):
    def press(target):
        if phone:
            box = target.bounding_box()
            page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        else:
            target.click()

    if selector != PLAY:
        player = page.locator("#player")
        if phone:
            bounds = player.bounding_box()
            page.touchscreen.tap(bounds["x"] + 80, bounds["y"] + 70)
        else:
            player.hover(position={"x": 140, "y": 94})
        page.wait_for_timeout(320 if phone else 250)
    press(page.locator(selector))


def prepare(page, phone):
    page.set_default_timeout(90000)
    if not phone:
        page.set_viewport_size({"width": 1680, "height": 990})
    page.wait_for_function("""() => WW.stage?.rig && WW.story.current?.player_paused === false &&
        WW.director.pomo && !WW.story.current.active && !WW.action.busy() && !WW.stage.buffering""")
    page.wait_for_timeout(650)
    if page.locator(".chip-sound").is_visible():
        page.locator(".chip-sound").click()
    page.set_default_timeout(12000)
    page.evaluate("""() => {
        window.events = [];
        for (const key of ['player:pause','player:volume','pause:hand','volume:hand','action:start','action:end']) {
            WW.bus.on(key, p => {
                if (key.startsWith('action:') && p.id !== 'player_controls') return;
                const {phase, paused, by, completed, slider, x, y, value, muted, source} = p;
                events.push({key, phase, paused, by, completed, slider, x, y, value, muted, source, t:performance.now()});
            });
        }
        window.clockState = () => {
            const s = WW.story.current;
            return [s.node,s.remaining,s.pomodoro,WW.director.vnow(),document.querySelector('.ov-pomo').textContent];
        };
    }""")


def frozen_clock(page):
    page.wait_for_function("WW.story.current.player_paused === true")
    page.wait_for_timeout(250)
    start = page.evaluate("clockState()")
    page.wait_for_timeout(2050)
    page.evaluate("WW.story.refresh()")
    stop = page.evaluate("clockState()")
    assert start[:3] == stop[:3] and start[4] == stop[4] and abs(start[3] - stop[3]) <= 1, (
        "暂停期间剧情、番茄钟或导演时钟变化",
        start,
        stop,
    )


def check_pause(page, case):
    if case == "system":
        page.evaluate("WW.ui.live.paused(true)")
    else:
        button(page, PAUSE, False)
    frozen_clock(page)
    if case == "interrupt":
        page.wait_for_function("events.some(e=>e.key==='pause:hand' && e.phase==='start')")
        page.wait_for_timeout(500)
        button(page, PLAY, False)
        page.wait_for_function("events.some(e=>e.key==='pause:hand' && e.phase==='end')")
        assert not page.evaluate("events.some(e=>e.phase==='grip' || e.by==='momo' || e.completed)")
        page.wait_for_function("WW.story.current.player_paused === false && !WW.action.busy()")
        print(case, "ok", flush=True)
        return
    if case == "manual":
        button(page, PLAY, False)
    if case == "hidden":
        # 先暂停再切走，音乐先响。伸手一半再次切走，回到原来的动作帧。
        page.evaluate("""() => {
            window.tab = hidden => {
                Object.defineProperty(document, 'hidden', {value:hidden, configurable:true});
                document.dispatchEvent(new Event('visibilitychange'));
            };
            window.songTime = () => WW.audio.music.position().t;
            tab(true);
        }""")
        page.wait_for_function("WW.audio._debug().songOnly && WW.audio.state().music.playing", polling=100)
        first = page.evaluate("[songTime(), clockState()]")
        page.wait_for_timeout(8900)
        assert page.evaluate("WW.audio.meter().peak > 0 && !events.some(e=>e.key==='pause:hand')")
        assert page.evaluate("songTime()") > first[0] + 2
        page.evaluate("tab(false)")
        page.wait_for_function("WW.stage.performer.layers.body?.name==='player_controls' && WW.stage.performer.layers.body.t>.8")
        stamp = page.evaluate("tab(true); WW.stage.performer.layers.body.t")
        page.wait_for_timeout(2100)
        assert page.evaluate("WW.stage.performer.layers.body.t") == stamp
        assert page.evaluate("WW.audio._debug().songOnly && WW.ui.live.isPaused() && WW.story.current.player_paused")
        assert page.evaluate("clockState()") == first[1]
        page.evaluate("tab(false)")
        page.wait_for_function("!WW.story.current.player_paused && !WW.action.busy()")
        assert page.evaluate("!WW.audio._debug().songOnly && WW.audio.state().music.playing")
        assert page.evaluate("events.filter(e=>e.key==='pause:hand').map(e=>e.phase)") == ["start","grip","end"]
        print("hidden ok", flush=True)
        return
    page.wait_for_timeout(4400)
    log = page.evaluate("events")
    assert not any(e["key"] == "pause:hand" or e.get("by") == "momo" for e in log), log
    assert page.evaluate("WW.ui.live.isPaused()") == (case != "manual")
    if case != "manual":
        button(page, PLAY, False)
    page.wait_for_function("WW.story.current.player_paused === false")
    print(case, "ok", flush=True)


# 只读骨骼与控件布局，不使用动作回调传来的坐标作为命中判据。
TRACK = """control => {
  const stage = WW.stage, bone = stage.rig.nb('rightIndexDistal');
  const knob = document.querySelector('#player .vol input');
  const slider = control === 'volume' && getComputedStyle(knob).display !== 'none';
  const target = control === 'pause' ? document.querySelector('#player .big-play')
      : slider ? knob : document.querySelector('#player .vol button');
  const log = window.framesSeen = [];
  window.events.length = 0;
  function sample(phase) {
    const ctrl = WW.ui.live.controls.state(), rect = target.getBoundingClientRect();
    const canvas = stage.renderer.domElement.getBoundingClientRect();
    const wrist = stage.rig.nb('rightHand').getWorldPosition(bone.position.clone()).project(stage.camera);
    const tip = bone.localToWorld(bone.position.clone().set(-.022,-.003,0)).project(stage.camera);
    const tx = canvas.left + (tip.x+1)*canvas.width/2, ty = canvas.top + (1-tip.y)*canvas.height/2;
    const x = rect.left + (slider ? 8 + knob.valueAsNumber*(rect.width - 16) : rect.width/2);
    const y = rect.top + rect.height/2;
    log.push({t:performance.now(), phase,tx,ty,x,y,err:Math.hypot(x-tx,y-ty),slider,
      volume:knob.valueAsNumber,muted:ctrl.muted,paused:ctrl.paused,clock:WW.director.vnow(),
      ghost:!!document.querySelector('.ww-vhand,.vh-arm'),
      covered:phase==='grip' && [...document.querySelectorAll('#player .ov-pomo, #player .ov-music')].some(el=>{
        const r=el.getBoundingClientRect();
        return +getComputedStyle(el).opacity > .1 && x>r.left && x<r.right && y>r.top && y<r.bottom;
      }),
      wristY:wrist.y*360, clipTime:stage.performer.layers.body?.t,
      clip:stage.performer.layers.body?.name, visible:!!rect.width && !!rect.height,
      joints:stage.rig.jointMetrics(),
      node:WW.story.current.node,pen:stage.rig._penW});
  }
  WW.bus.on(control+':hand', e => sample(e.phase));
  function frame(){
    if (window.framesSeen !== log) return;
    sample('frame');
    if (!log.some(f=>f.phase==='end')) requestAnimationFrame(frame);
  }
  frame();
}"""


def check(frames, events, phone, control):
    volume = control == "volume"
    hand = [e for e in events if e["key"] == control + ":hand"]
    phases = [e["phase"] for e in hand if e["phase"] != "drag"]
    assert phases == (["start", "grip", "release", "end"] if volume else ["start", "grip", "end"]), phases
    assert hand[-1]["completed"]
    assert not any(f["ghost"] for f in frames)
    assert any(e["key"] == "action:start" and e["source"] == "controls" for e in events)
    contact = [f for f in frames if f["phase"] in ("grip", "drag")]
    assert contact and all(f["visible"] for f in contact)
    grip = contact[0]
    assert grip["slider"] == (volume and not phone) and not grip["covered"], grip
    worst = max(contact, key=lambda f: f["err"])
    assert worst["err"] < (8 if phone or grip["slider"] else 12), worst
    assert all(f["pen"] < 0.1 for f in contact)
    assert math.dist([grip["tx"], grip["ty"]], [frames[-1]["tx"], frames[-1]["ty"]]) > 32
    held = frames[frames.index(next(f for f in frames if f["phase"] == "start")) : frames.index(grip) + 1]
    assert len(held) > 2
    if volume:
        assert all(f["muted"] and f["volume"] == 0 for f in held)
        assert frames[-1]["volume"] == 1 and not frames[-1]["muted"]
        if not phone:
            release = next(f for f in frames if f["phase"] == "release")
            tracking = [f for f in frames if grip["t"] <= f["t"] < release["t"]]
            assert max(f["err"] for f in tracking) < 10, max(tracking, key=lambda f: f["err"])
            values = [f["volume"] for f in contact]
            assert values == sorted(values) and len(set(values)) >= 5 and values[-1] == 1
    else:
        assert all(f["paused"] and abs(f["clock"] - grip["clock"]) <= 1 and f["node"] == grip["node"] for f in held)
        resume = [e for e in events if e["key"] == "player:pause" and not e["paused"]]
        assert len(resume) == 1 and resume[0]["by"] == "momo" and resume[0]["t"] >= grip["t"]
        assert not frames[-1]["paused"]
        # 统一折算到 720p。接近按钮后，旧版手腕会先停下，再往上弹约 44 像素。
        wrist = [f["wristY"] for f in frames if f["clip"] == "player_controls" and 1.87 <= f["clipTime"] <= 2.38]
        assert len(wrist) >= 3 and max(wrist) - min(wrist) < 20, wrist
        print("wrist travel at play button", round(max(wrist) - min(wrist), 2), "px", flush=True)
    bends = [f["joints"]["R"]["wristBendDeg"] for f in contact]
    print("right wrist flexion", min(bends), max(bends), flush=True)
    print(
        control, len(frames), "frames, contact", len(contact), "max error", round(worst["err"], 2), "px", flush=True
    )


def positive(page, folder, phone):
    folder.mkdir(parents=True, exist_ok=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text[:100]) if "操作播放器失败" in msg.text else None)
    for control in ("volume", "pause"):
        page.wait_for_function("!WW.action.busy() && !WW.stage.buffering && !WW.volume.busy()")
        page.evaluate(TRACK, control)
        button(page, MUTE if control == "volume" else PAUSE, phone)
        if control == "pause":
            frozen_clock(page)
        page.wait_for_function("events.some(e => e.phase === 'start' || e.phase === 'end')")
        bounds = page.locator("#player").bounding_box()
        files = []
        deadline = time.monotonic() + 25
        while time.monotonic() < deadline:
            stamp = page.evaluate("framesSeen.at(-1).t")
            filename = f"{control}-{len(files):03}.png"
            page.screenshot(path=folder / filename, clip=bounds)
            files.append([filename, stamp])
            if page.evaluate("framesSeen.some(f=>f.phase === 'end')"):
                break
            page.wait_for_timeout(65)
        frames, events = page.evaluate("[framesSeen,events]")
        (folder / f"{control}.json").write_text(json.dumps(dict(frames=frames, events=events, files=files)))
        assert not errors, errors
        check(frames, events, phone, control)
        page.wait_for_function("!WW.story.current.player_paused")
        page.wait_for_timeout(900)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path)
    parser.add_argument(
        "cases", nargs="*", default=["desktop", "phone", "act1", "manual", "hidden", "system", "interrupt"]
    )
    args = parser.parse_args()
    if not args.out:
        args.out = Path(tempfile.mkdtemp(prefix="momo-reach-"))
    for case in args.cases:
        if case not in ("desktop", "phone", "act1", "manual", "hidden", "system", "interrupt"):
            parser.error("unknown case " + case)
        print(case, args.out, flush=True)
        phone = case == "phone"
        with room(at="request" if case == "act1" else "archive", phone=phone) as page:
            prepare(page, phone)
            if case in ("desktop", "phone"):
                positive(page, args.out / case, phone)
            else:
                check_pause(page, case)


if __name__ == "__main__":
    main()
