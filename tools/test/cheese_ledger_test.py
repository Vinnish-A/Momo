"""第三幕点播救芝士或等到他开门，核对第五幕翻旧账的实际字幕。"""

import json
import math
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest/real"))
from room import room

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = json.loads((ROOT / "site/audio/voice/lines/manifest.json").read_text())
LINES = {
    m["id"]: m.get("caption") or m["text"]
    for m in MANIFEST["lines"]
    if m["id"] in ("TM14", "TM15")
}


def check(saved):
    with room(at="knock") as page:
        errors = []
        page.on("pageerror", lambda e: errors.append(type(e).__name__))
        page.set_default_timeout(90000)
        seconds = 0

        def advance():
            nonlocal seconds
            seconds += math.ceil(page.evaluate("WW.story.current.remaining")) + 1
            page.set_extra_http_headers({"x-playtest-seconds": str(seconds)})
            page.evaluate("WW.story.refresh()")

        def reached(node):
            page.wait_for_function("node=>WW.story.current?.node===node", arg=node)
            print(
                node,
                page.evaluate(
                    "[WW.story.current.saved, WW.director.st.cheeseAlive, WW.runState.get().cheeseAlive]"
                ),
                flush=True,
            )

        assert page.evaluate(
            "WW.story.current.node==='knock' && !WW.story.current.saved"
        )
        page.evaluate("""()=>{
            window.trace=[];
            window.captions=[];
            WW.bus.on('story:sync',s=>{
                trace.push([s.node,s.saved,WW.director.st.cheeseAlive,WW.runState.get().cheeseAlive]);
            });
            WW.bus.on('ui:caption',e=>{if(e.text)captions.push(e.text)});
            // 跳过专注力小游戏、第四幕过场与摄像头演出。真正演第三幕结局和第五幕清场、翻旧账。
            const present=WW.director.present;
            WW.director.present=async ctx=>{
                if(ctx.s.node==='focus'){ctx.gameResult='win';return;}
                if(ctx.s.act==='IV')return;
                return present(ctx);
            };
            const climax=WW.climax.present;
            WW.climax.present=async ctx=>{
                if(ctx.s.node==='camera')return ctx.choose('deny');
                if(ctx.s.node==='deny')return;
                return climax(ctx);
            };
        }""")
        if saved:
            assert page.evaluate("""async()=>{
                const out=await WW.api.v6Step({channel:'perk',text:'sip',paid:true});
                return out.decision==='unmoved' && out.stage.saved===true;
            }""")
            reached("hiding")
        else:
            advance()
            reached("gone")
        advance()
        reached("empty")
        page.evaluate("WW.story.choose('close_popup')")
        reached("negotiate")
        advance()
        reached("clear")
        reached("memory")
        page.wait_for_function(
            "lines=>captions.some(t=>lines.includes(t))", arg=list(LINES.values())
        )
        hit = "TM14" if saved else "TM15"
        page.wait_for_timeout(2900)
        if directory := os.environ.get("MOMO_ACCEPTANCE_SHOTS"):
            Path(directory).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=Path(directory) / (hit + ".png"))
        observations = page.evaluate("trace")
        assert all(
            row[1:] == [saved] * 3 for row in observations if row[0] != "knock"
        ), observations
        heard = page.evaluate("captions")
        assert [t for t in heard if t in LINES.values()] == [LINES[hit]], heard
        assert not errors, errors
        print("PASS", hit, LINES[hit])


if __name__ == "__main__":
    for outcome in [True, False]:
        check(outcome)
