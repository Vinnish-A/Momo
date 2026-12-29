"""从实际预览的时间轴采样，比较静立、承重、伸手和失衡。可选目录留侧面及正面实绘。"""

from pathlib import Path
from math import dist
import base64
import json
import sys

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


PROBE = """
window.measure=(clipName,hz,shots)=>{
  const rig=actor.rig, ch=rig.ch;
  choose(clipName);
  play(false);
  frame('full');
  const bone=k=>ch.bones[ch.boneIndexByName[k]].getWorldPosition(v()).sub(rig.root.position);
  const rows=[], pictures=[], contacts=[];
  const update=rig.updateSurface;
  rig.updateSurface=p=>{
    const arm=update(p);
    contacts.push(...rig.contacts.map(x=>x.part));
    return arm;
  };
  const times=clipName==='stumble'?[3.1,3.25,3.4,3.55,3.72,3.98]:[1.2,1.31,1.42,1.53,1.64,1.75];
  for(let i=0;i<hz*Math.min(duration,4.7);i++){
    time=i/hz;moveTo(time);
    const wrist=bone('handL'), elbow=bone('lowerArmL');
    const arm=wrist.clone().sub(elbow);
    const walk=rig.motion.walk;
    rows.push({i,time,angle:arm.angleTo(v(0,-1,0))*180/Math.PI,
      wrist:wrist.toArray(),elbow:elbow.toArray(),arm:arm.toArray(),
      head:bone('head').toArray(),right:bone('handR').sub(bone('upperArmR')).toArray(),
      feet:walk?Object.values(walk.feet).filter(f=>f.planted).length:null,
      brace:!!rig.motion.bracing,action:rig.poseId,contacts:contacts.splice(0)});
    if(shots && times.some(t=>Math.round(t*hz)===i)){
      for(const side of [0,1]){
        yaw=side*1.36;track();renderer.render(scene,camera);
        pictures.push([i,side,canvas.toDataURL('image/jpeg',.94).split(',')[1]]);
      }
    }
  }
  rig.updateSurface=update;
  return {rows,pictures};
}
"""


def sample(route):
    response = route.fetch()
    route.fulfill(response=response, body=response.text() + PROBE)


def measure(rows):
    settled = [r for r in rows if 1 <= r["time"] < 3.9]

    def span(key, k):
        vals = [r[key][k] for r in settled]
        return round(1000 * (max(vals) - min(vals)), 1)

    maxTravel = max(
        dist(a["wrist"], b["wrist"]) for i, a in enumerate(settled) for b in settled[i:]
    )
    return dict(
        travel=round(maxTravel * 1000, 1),
        wrist=[span("wrist", k) for k in range(3)],
        elbow=span("elbow", 2),
        arm=span("arm", 2),
        head=span("head", 1),
        angle=round(max(r["angle"] for r in settled), 1),
        back=round(min(r["right"][2] for r in settled) * 1000),
        front=round(max(r["right"][2] for r in settled) * 1000),
        height=round(max(r["right"][1] for r in settled) * 1000),
        grab=round(
            max(
                (r["right"][2] for r in rows if r["action"] == "blackout_blink_lunge"),
                default=0,
            )
            * 1000
        ),
        flight=sum(r["feet"] == 0 for r in settled),
        touch=sum(r["contacts"].count("palmR") for r in rows),
        brace=sum(r["brace"] for r in rows),
    )


def main():
    dst = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if dst:
        dst.mkdir(parents=True, exist_ok=True)
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport=dict(width=780, height=610))
        page.set_default_timeout(120000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/preview/wraith/viewer.js*", sample)
        page.goto(base + "/preview/wraith/?clip=still")
        page.wait_for_function(
            "window.measure && document.querySelector('#stage canvas[data-model=new]')"
        )
        report = {}
        for clip in ["still", "glide", "rush", "chase", "stumble"]:
            for hz in [20, 24, 30, 40, 60, 120] if clip == "still" else [20, 30, 60]:
                data = page.evaluate(
                    "args=>measure(...args)",
                    [
                        clip,
                        hz,
                        bool(dst and hz == 60 and clip in ("glide", "rush", "stumble")),
                    ],
                )
                rows = data["rows"]
                if dst:
                    (dst / f"{clip}-{hz}.json").write_text(json.dumps(rows))
                    for i, side, jpg in data["pictures"]:
                        (dst / f"{clip}-{side}-{i:03}.jpg").write_bytes(
                            base64.b64decode(jpg)
                        )
                report[clip, hz] = measure(rows)
                print(clip, hz, report[clip, hz], flush=True)
        browser.close()
        assert not errors, errors
        for (clip, hz), m in report.items():
            if clip == "still":
                assert m["travel"] <= 12 and m["arm"] < 5, (hz, m)
            elif clip == "glide":
                assert (
                    not m["flight"]
                    and m["elbow"] < 100
                    and m["arm"] < 50
                    and m["head"] < 50
                ), (hz, m)
            elif clip == "rush":
                assert m["flight"] and m["arm"] < 60, (hz, m)
                assert (
                    m["back"] < -100 and 0 < m["front"] < 100 and m["height"] < -280
                ), (hz, m)
            elif clip == "chase":
                assert m["grab"] > 350, (hz, m)
            if clip == "stumble":
                assert m["touch"] == 1 and m["brace"] >= 2, (hz, m)
            else:
                assert not m["touch"] and not m["brace"], (clip, hz, m)


if __name__ == "__main__":
    main()
