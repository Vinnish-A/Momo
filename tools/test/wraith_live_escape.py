"""G0 未暂停急转脱身，复用走廊逐次绘制录音器，Shift+A 进水房并转身。"""

import argparse
from hashlib import sha256
from pathlib import Path
import platform
import uuid

from wraith_live import room, versions
from wraith_record import CAPTURE, instrument, make_movie, save


def recorder():
    # 仅改取证脚本的站位和记录字段。实际游戏仍完全由原 rAF 和输入驱动。
    script = CAPTURE
    for anchor, new in (
        ("place(0); spawn();", "place(-1.25); spawn();"),
        ("l.setWraith({x:13,", "l.setWraith({x:11.75,"),
        ("endMs:now(),pos:", "endMs:now(),zone:state.zone,pos:"),
        ("['keydown','keyup']", "['keydown','keyup','pointerdown','pointermove','pointerup']"),
        ("{code:e.code}", "{code:e.code,trusted:e.isTrusted,x:e.clientX,y:e.clientY}"),
    ):
        assert anchor in script
        script = script.replace(anchor, new)
    return script


def capture(page, base, seed):
    errors, loaded = [], {}
    instrument(page, base, loaded)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(180000)
    page.goto(f"{base}/dev/tongzilou.html?dev&exited=&room=0411&seed={seed}")
    page.wait_for_function("!!window.tongzilouLab")
    page.mouse.click(12, 12)
    page.evaluate("""async()=>{
      const l=tongzilouLab;
      await l.whenAssetsReady();
      l.submitKeypadCode(l.getState().keypadCode);
      l.setPose({floor:1,x:-14,y:0,z:0,yaw:-Math.PI/2,pitch:0,zone:'corridor'});
    }""")
    page.wait_for_function(
        "tongzilouLab.getState().monster.mode==='chase' && tongzilouLab.getState().firstLight===null"
    )
    # 水房首显可能触发显卡着色器编译，放在录音启动前，不从实录挖掉停顿。
    page.evaluate("""async()=>{
      const l=tongzilouLab;
      l.setPose({floor:4,x:-1.25,y:9.6,z:-2.4,yaw:0,pitch:0,zone:'washroom'});
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);
    }""")
    print("warm", flush=True)
    page.evaluate(recorder())
    page.keyboard.down("Shift")
    page.wait_for_function(
        """()=>{const s=sceneProbe.state;return s.grabbed ||
        Math.hypot(s.monster.x-s.px,s.monster.z-s.pz)<2.95}""",
        timeout=15000,
    )
    page.keyboard.down("a")
    page.wait_for_function("sceneProbe.state.grabbed || sceneProbe.state.pz<=-3.5", timeout=9000)
    page.keyboard.up("a")
    page.keyboard.up("Shift")
    # 水房内回身。页面第一次拖动越过阈值后才转动视角。
    page.mouse.move(900, 350)
    page.mouse.down()
    page.mouse.move(870, 350)
    page.mouse.move(496, 350, steps=4)
    page.mouse.up()
    page.wait_for_timeout(250)
    page.evaluate("()=>{window.live?.event('stop');window.live=null;}")
    page.wait_for_timeout(200)
    data = page.evaluate("finish()")
    data.update(
        run=uuid.uuid4().hex,
        case="escape",
        seed=seed,
        errors=errors,
        loaded=loaded,
        browser=page.context.browser.version,
        system=platform.platform(),
        url=page.url,
    )
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--seed", type=int, default=77)
    args = parser.parse_args()
    folder = args.out.resolve()
    folder.mkdir(exist_ok=False, parents=True)

    def manifest():
        return versions() | {
            "tools/test/wraith_live_escape.py": sha256(Path(__file__).read_bytes()).hexdigest()
        }

    before = manifest()
    save(folder / "before.json", before)
    with room() as initial:
        browser = initial.context.browser
        base = initial.evaluate("location.origin")
        initial.close()
        page = browser.new_page(
            viewport=dict(width=1240, height=776),
            locale="zh-CN",
            record_video_dir=folder,
            record_video_size=dict(width=1240, height=776),
        )
        data = capture(page, base, args.seed)
        page.close()
        page.video.save_as(folder / "viewport.webm")
        page.video.delete()
    after = manifest()
    save(folder / "after.json", after)
    make_movie(data, folder)
    assert after == before and not data["gaps"] and not data["errors"]
    assert all(e["kind"] != "caught" and e.get("key") != "kick_shriek" for e in data["events"])
    assert any(e["kind"] == "keydown" and e["code"] == "KeyA" and e["trusted"] for e in data["events"])
    rows = data["steps"]
    assert any(s["zone"] == "washroom" and s["stun"] > 0 for s in rows)
    assert rows[-1]["zone"] == "washroom" and rows[-1]["pos"][2] <= -3.5
    assert all(not s["caught"] for s in rows)
    print("PASS", data["run"], len(rows), "steps", len(data["frames"]), "frames")


if __name__ == "__main__":
    main()
