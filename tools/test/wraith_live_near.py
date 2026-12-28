"""楼梯补拍。沿用同一个录屏器，只替换自动化玩家的站位与输入。"""

import argparse
from hashlib import sha256
from pathlib import Path

import wraith_live as live


def landing(page, base, name, seed, rolls):
    page.route("**/dev/tongzilou.html?*", live.inject, times=1)
    page.goto(
        f"{base}/dev/tongzilou.html?dev&exited=&seed={seed}&room=0411", wait_until="domcontentloaded"
    )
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
    page.evaluate("""async()=>{
      const l=tongzilouLab;
      const view={floor:4,x:19.7,y:9.6,z:1.25,yaw:-Math.PI/2,pitch:-.68,zone:'stair'};
      l.setPose(view);
      for(let i=0;i<10;i++)await new Promise(requestAnimationFrame);
      await captureAudio(l.foley.ctx);
      towerFeed('stairs',null);
      l.setPose(view);
      const m={floor:3,x:23.4,y:8,z:1.25,yaw:-Math.PI/2,mode:'chase',active:true,onStairs:true,stunTimer:0,losDuration:0};
      l.setWraith(m);
      g0.event('landing',{view,monster:m});
    }""")
    page.keyboard.down("s")
    page.wait_for_function("g0.tower.state.px<18.6", timeout=15000)
    page.keyboard.up("s")
    page.wait_for_function("g0.rows.some(r=>r.action==='stair_crawl')", timeout=10000)
    page.wait_for_selector("#ending-modal.open", timeout=20000)
    page.wait_for_timeout(600)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=False, parents=True)

    def manifest():
        return live.versions() | {Path(__file__).name: sha256(Path(__file__).read_bytes()).hexdigest()}

    before = manifest()
    live.save(args.out / "before.json", before)
    with live.room() as initial:
        browser = initial.context.browser
        base = initial.evaluate("location.origin")
        initial.close()
        page = browser.new_page(viewport=dict(width=1240, height=776), locale="zh-CN")
        live.tower = landing
        live.capture(page, base, "stairs", 77, None, args.out)
        page.close()
    after = manifest()
    live.save(args.out / "after.json", after)
    assert before == after


if __name__ == "__main__":
    main()
