"""测短步试做页的最终骨骼和蒙皮。可另读关卡追逐测试的水房脱身帧。"""

import argparse
import itertools
import json
import math
from pathlib import Path

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch


LUNGE = "blackout_blink_lunge"
LIMIT = .020
PROBE = """
window.measureTrial=(key,hz)=>{
  choose(key);
  play(false);
  frame("full");
  const rig=actor.rig,ch=rig.ch,mesh=rig.pursuer.parts.Body_00_SKIN;
  const bone=k=>ch.bones[ch.boneIndexByName[k]].getWorldPosition(v());
  const flexion=side=>{
    const knee=bone('lowerLeg'+side);
    const thigh=knee.clone().sub(bone('upperLeg'+side));
    const shin=bone('foot'+side).sub(knee);
    return thigh.angleTo(shin)*180/Math.PI;
  };
  const point=i=>mesh.getVertexPosition(i,v()).applyMatrix4(mesh.matrixWorld).toArray();
  const rows=[];
  for(let i=0;i<Math.min(duration,6)*hz;i++){
    time=i/hz;
    // 拖动时间轴会细分成 60 Hz。此处只用它复位，之后每次恰好推进一帧。
    if(i===0)moveTo(0);
    else pose(1/hz,time);
    rig.root.updateMatrixWorld(true);
    rows.push({id:rig.poseId,age:rig.motion.t,
      hits:rig.contacts.map(e=>e.part),
      wristL:bone('handL').y-bone('lowerArmL').y,
      ankle:bone('footL').y,hand:bone('handR').z-bone('hips').z,
      hips:bone('hips').sub(rig.root.position).toArray(),
      shoulder:bone('upperArmR').z-bone('upperArmL').z,
      wrist:bone('handR').z-bone('upperArmR').z,
      chest:bone('neck').z-bone('hips').z,
      grip:bone('mid3R').distanceTo(bone('mid1R')),
      bend:{L:flexion('L'),R:flexion('R')},
      support:['L','R'].filter(k=>rig.motion.walk?.feet[k].planted),
      L:[4243,4182,4195].map(point),R:[4836,4775,4788].map(point)});
  }
  return rows;
};
"""


def inject(route):
    response = route.fetch()
    route.fulfill(response=response, body=response.text() + PROBE)


def drift(first, current):
    return max(math.dist(p[::2], q[::2]) for p, q in zip(first, current))


def check_feet(key, rows):
    direction = {"crawl": 1, "descend": -1}.get(key, 0)

    def gap(point):
        return point[1] - (math.ceil((direction * point[2] + .0175) / .26) * .16 if direction else 0)

    if direction:
        assert all(r["id"] == "stair_crawl" for r in rows)
        assert min(gap(p) for r in rows for side in "LR" for p in r[side]) >= -.001
    distances = []
    for side in "LR":
        count = 0
        if direction:
            # 膝伸直为 0°。只看承重腿，不能用摆动腿的正常抬膝代替蹬伸。
            bends = [r["bend"][side] for r in rows if side in r["support"]]
            assert bends, (key, side)
            mean = sum(bends) / len(bends)
            deep = sum(degrees > 60 for degrees in bends) / len(bends)
            assert mean <= 50 and deep <= .35, (key, side, mean, deep)
            assert min(bends) >= 10, (key, side, min(bends))
            print(key, side, "mean knee flexion", round(mean, 1), "over 60", round(deep, 2))
        for planted, group in itertools.groupby(rows, lambda r: side in r["support"]):
            segment = list(group)
            if not planted or len(segment) < 2:
                continue
            if direction and segment[0] is not rows[0] and segment[-1] is not rows[-1]:
                extension = min(r["bend"][side] for r in segment)
                assert extension <= 35, (key, side, segment[0]["age"], extension)
            # 足跟着地和脚尖离地时支点会换。短段保留全部采样。
            stable = segment[1:-1] if len(segment) >= 4 else segment
            for r in stable:
                slide = drift(stable[0][side], r[side])
                height = min(map(gap, r[side]))
                assert slide <= LIMIT and abs(height) <= LIMIT, (key, side, r["age"], slide, height)
                distances.append(slide)
            count += 1
        if direction:
            assert count >= 2, (key, side, count)
    assert distances, key
    return max(distances)


def check_stride(key, rows):
    # 以同一骨架直走和小跑的侧面原速片为参照。转角、扑抓、失衡另看。
    for side in "LR":
        bends = [r["bend"][side] for r in rows if side in r["support"]]
        assert bends and min(bends) >= 10, (key, side)
        mean = sum(bends) / len(bends)
        limit, peak = (45, 55) if key == "rush" else (36, 45)
        assert mean <= limit and max(bends) <= peak, (key, side, mean, max(bends))
        print(key, side, "mean / max knee flexion", round(mean, 1), round(max(bends), 1))


def check_attack(key, rows):
    attack = [r for r in rows if r["id"] == LUNGE]
    peak = max(attack, key=lambda r: r["wrist"])
    reach = next(r for r in attack if r["wrist"] >= .35)
    assert reach["age"] <= .36 and min(r["shoulder"] for r in attack if r["age"] < reach["age"]) < 0
    after = [r for r in attack if 0 < r["age"] - peak["age"] <= .65]
    closed = min(after, key=lambda r: r["grip"])
    assert reach["grip"] - closed["grip"] > .01
    if key == "lunge":
        low = min((r for r in attack if r["age"] < reach["age"]), key=lambda r: r["hips"][1])
        assert attack[0]["hips"][1] - low["hips"][1] >= .05
        assert peak["hips"][2] - low["hips"][2] >= .12
        assert all(abs(min(p[1] for p in r["R"])) <= LIMIT for r in attack)
        slide = max(drift(attack[0]["R"], r["R"]) for r in attack)
        assert slide <= LIMIT
    else:
        slide = check_feet(key, attack)
    if key == "miss":
        assert peak["wrist"] - min(r["wrist"] for r in after) >= .15
        assert max(r["chest"] for r in after) > peak["chest"]
        assert any(r["age"] > closed["age"] and r["grip"] > closed["grip"] + .01 for r in after)
        assert rows[-1]["id"] == "glide"
    return slide


def check_restart(directory, hz):
    rows = json.loads((directory / f"{hz}-escape.json").read_text())["frames"]
    # 停顿时没有支撑标记。跨过这个边界比较双足，不能从重新着地那帧才开始量。
    stunned = [i for i, r in enumerate(rows) if r["stun"] > .001]
    for frame in stunned:
        row = rows[frame]
        low = min(p[1] for k in ("footL", "footR") for p in row["points"][k])
        assert abs(low - row["monster"][1]) <= LIMIT, (hz, frame, "no contact")
    last_stun = stunned[-1]
    i = next(i for i in range(last_stun + 1, len(rows)) if rows[i]["support"])
    a, b = rows[i - 1:i + 1]
    assert a["instance"] == b["instance"] and not a["support"]
    if hz == 60:
        assert a["action"] == b["action"] == LUNGE
    for side in ("footL", "footR"):
        shift = drift(a["points"][side], b["points"][side])
        assert shift <= LIMIT, (hz, b["frame"], side, shift)
        print(hz, "restart", b["frame"], side, round(shift * 1000, 3), "mm")
    # 种子 77，13 米直道，等 77 / 231 步后转入水房。窗口跨越停步与起步，
    # 包含没有支撑标记的静立。只测相邻帧会漏掉多帧累积的贴地平移。
    windows = {
        20: (("footL", 81, 89), ("footR", 90, 97), ("footL", 94, 99)),
        60: (("footL", 244, 252), ("footR", 258, 269), ("footL", 269, 287), ("footR", 280, 295)),
    }
    for side, start, end in windows[hz]:
        assert rows[start]["frame"] == start and rows[end]["frame"] == end
        held = rows[start:end + 1]
        for r in held:
            gap = min(p[1] for p in r["points"][side]) - r["monster"][1]
            assert abs(gap) <= LIMIT, (hz, r["frame"], side, gap)
        slide = max(drift(held[0]["points"][side], r["points"][side]) for r in held)
        assert slide <= LIMIT, (hz, side, start, end, slide)
        print(hz, "hold", start, end, side, round(slide * 1000, 3), "mm")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chase-dir", type=Path)
    args = parser.parse_args()
    if args.chase_dir:
        for hz in (20, 60):
            check_restart(args.chase_dir, hz)
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport=dict(width=1240, height=776))
        page.route("**/preview/wraith/viewer.js*", inject)
        url = base + "/preview/wraith/stride/"
        assert page.goto(url).ok, "请先运行 tools/build_wraith_trial.py"
        page.wait_for_function("window.measureTrial && document.querySelector('#stage canvas[data-model=new]')")
        for key in ("drag", "glide", "rush"):
            for hz in (20, 60):
                check_stride(key, page.evaluate("a=>measureTrial(...a)", [key, hz]))
        for key in ("crawl", "descend", "lunge", "miss", "chase", "stumble"):
            check = check_feet if key in ("crawl", "descend") else check_attack
            for hz in (20, 60):
                rows = page.evaluate("a=>measureTrial(...a)", [key, hz])
                print(hz, key, "max slide", round(check(key, rows) * 1000, 3), "mm")
        browser.close()


if __name__ == "__main__":
    main()
