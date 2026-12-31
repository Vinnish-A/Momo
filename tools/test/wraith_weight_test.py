"""从实际预览的时间轴采样，比较静立、承重、伸手和失衡。可选目录留侧面及正面实绘。"""

from pathlib import Path
from math import dist
import base64
import json
import argparse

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
  // 稳态直道只检查实际发顶、头部侧倾和右手位置，不能从模型标称身高推算。
  const straight=clipName==='glide'||clipName==='rush';
  const crown=straight ? rig.pursuer.locks.group.children.map(mesh=>[mesh,
    [...new Set(mesh.geometry.index.array)].filter(i=>mesh.geometry.attributes.position.getY(i)>1.55)]) : [];
  function posture(){
    if(!straight)return {};
    rig.root.updateMatrixWorld(true);
    const sample=v();
    let top=0;
    for(const [mesh,points] of crown)
      for(const i of points)top=Math.max(top,mesh.getVertexPosition(i,sample).applyMatrix4(mesh.matrixWorld).y);
    const index=ch.boneIndexByName.head;
    const q=ch.bones[index].getWorldQuaternion(new T.Quaternion()).multiply(ch.worldRestQuats[index].clone().invert());
    const finger=bone('mid3R').sub(bone('handR')).normalize();
    return {crown:top-rig.root.position.y,tilt:Math.asin(Math.abs(v(1,0,0).applyQuaternion(q).y))*180/Math.PI,
      fingerDown:-finger.y};
  }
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
    const upper=bone('upperArmR').sub(bone('lowerArmR'));
    const lower=bone('handR').sub(bone('lowerArmR'));
    rows.push({i,time,...posture(),heightM:rig.standingHeightM,angle:arm.angleTo(v(0,-1,0))*180/Math.PI,
      other:bone('handR').toArray(),neck:bone('neck').toArray(),elbowR:bone('lowerArmR').toArray(),
      wrist:wrist.toArray(),elbow:elbow.toArray(),arm:arm.toArray(),
      upperLeft:elbow.clone().sub(bone('upperArmL')).toArray(),
      rightAboveHip:bone('handR').y-bone('hips').y,
      head:bone('head').toArray(),hipY:bone('hips').y,
      flex:upper.angleTo(lower)*180/Math.PI,
      heels:[bone('footL').y,bone('footR').y],
      rightElbow:bone('lowerArmR').z-bone('upperArmR').z,
      brow:rig.motion.brow,lids:rig.motion.lids,right:bone('handR').sub(bone('upperArmR')).toArray(),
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
        upperLeft=span("upperLeft", 2),
        arm=span("arm", 2),
        head=span("head", 1),
        elbowR=round(1000 * (max(r["rightElbow"] for r in settled)
                            - min(r["rightElbow"] for r in settled)), 1),
        hipChange=round(1000 * max(
            abs(c["hipY"] - 2 * b["hipY"] + a["hipY"])
            for a, b, c in zip(settled, settled[1:], settled[2:])
        ), 1),
        angle=round(max(r["angle"] for r in settled), 1),
        back=round(min(r["right"][2] for r in settled) * 1000),
        front=round(max(r["right"][2] for r in settled) * 1000),
        height=round(max(r["right"][1] for r in settled) * 1000),
        frontAngle=round(max((r["flex"] for r in settled if r["right"][2] > .12), default=0)),
        heelLift=[span("heels", k) for k in range(2)],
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


def check_gesture(clip, rows):
    # 以同一预览实例顺序播放，检查上一个动作的表情、门框接触是否残留。
    hits = [r["time"] for r in rows if "fingerR" in r["contacts"]]
    if clip == "offer":
        # 同一拍起手。左侧只追踪肘点，腕必须在每一帧都垂在肘下。
        starts = []
        for key in ('elbow', 'other'):
            z = rows[0][key][2]
            travel = max(r[key][2] for r in rows) - z
            starts.append(next(r['time'] for r in rows if r[key][2] > z+.10*travel))
        assert abs(starts[0]-starts[1]) < .12, starts
        assert all(r['arm'][1] < -.16 for r in rows)
        # 左臂要看得出主动抬起，送到位时两肘接近齐平，等笔时略回落。
        peak = max(r['elbow'][1] for r in rows)
        # 编舞在 1.62 米身量定稿。比较手臂动作幅度占身高的比例，落地与触框仍用实长。
        size = rows[0]["heightM"] / 1.62
        assert .085 < (peak - rows[0]['elbow'][1])/size < .115
        assert .008 < peak - rows[-1]['elbow'][1] < .03
        for r in rows:
            if r['time'] >= 1.8:
                assert .19 < (r['elbow'][2] - rows[0]['elbow'][2])/size < .265
                assert abs(r['elbow'][1] - r['elbowR'][1]) < .035
                assert r['upperLeft'][1] < -.12
                assert .015 < r['neck'][1]-r['other'][1] < .15
        out = max(rows, key=lambda r:r['other'][2])
        lift = max(rows[:out['i']], key=lambda r:r['other'][1])
        assert .10 < out['time']-lift['time'] < .50
        assert lift['flex'] < 105 and out['flex'] < 165
        assert out['heels'][0]-rows[0]['heels'][0] > .035
        assert out['other'][2]-rows[-1]['other'][2] > .025
    elif clip in ("peek", "peekRight"):
        side = 1 if clip == "peek" else -1
        before, shy, after = [side * rows[i]["head"][0] for i in (106, 121, 156)]
        assert len(hits) == 1 and hits[0] < .5
        assert shy < before - .01 and after > before + .03
    elif clip == "whisper":
        assert rows[32]["lids"] > .28 and rows[56]["lids"] < .08
    elif clip == "rush":
        assert all(r["brow"] == r["lids"] == 0 for r in rows)
    if not clip.startswith("peek"):
        assert not hits
    print(clip, "gesture OK")


def check_elbow(rows):
    settled = [r for r in rows if 1 <= r["time"] < 3.9]
    rear = [r for r in settled if r["rightElbow"] < -.125]
    assert rear and all(80 < r["flex"] < 105 for r in rear)
    assert min(r["rightAboveHip"] for r in settled) > .045
    assert min(r["right"][2] for r in settled) > -.06


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dst", nargs="?", type=Path)
    args = parser.parse_args()
    dst = args.dst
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
                size = rows[0]["heightM"] / 1.62
                if dst:
                    (dst / f"{clip}-{hz}.json").write_text(json.dumps(rows))
                    for i, side, jpg in data["pictures"]:
                        (dst / f"{clip}-{side}-{i:03}.jpg").write_bytes(
                            base64.b64decode(jpg)
                        )
                if clip in ("glide", "rush"):
                    stable = [r for r in rows if 1 <= r["time"] < 3.9]
                    tops = [r["crown"] for r in stable]
                    tilt = max(r["tilt"] for r in stable)
                    mean_top = sum(tops) / len(tops)
                    print("posture", clip, hz, "crown min/mean/max", min(tops), mean_top, max(tops), "tilt", tilt)
                    # 只验直道稳态。近扑、过弯、失衡都有各自的重心和视线。
                    assert rows[0]["heightM"] == 2 and 1.94 < mean_top < 2 and tilt < 2, (clip, hz, mean_top, tilt)
                    if clip == "glide":
                        # 腕点在髋下，指尖朝下。前后有摆幅，不能把手贴死在裤缝上。
                        high = max(r["rightAboveHip"] for r in stable)
                        down = min(r["fingerDown"] for r in stable)
                        z = [r["right"][2] for r in stable]
                        print("walking hand", hz, "above hip", high, "down", down, "swing", max(z)-min(z))
                        assert high < 0 and down > .65, (hz, high, down)
                        assert -.2 < min(z) < -.05 and .08 < max(z) < .20, (hz, min(z), max(z))
                if clip == "rush":
                    check_elbow(rows)
                report[clip, hz] = measure(rows)
                print(clip, hz, report[clip, hz], flush=True)
        for clip in ("offer", "peek", "peekRight", "whisper", "rush"):
            rows = page.evaluate("name=>measure(name,60,false).rows", clip)
            check_gesture(clip, rows)
        browser.close()
        assert not errors, errors
        for (clip, hz), m in report.items():
            if clip == "still":
                assert m["travel"] <= 12 and m["arm"] < 5, (hz, m)
            elif clip == "glide":
                assert (
                    not m["flight"]
                    and 115 < m["upperLeft"] < 175
                    and m["arm"] < 50
                    and m["head"] < 50
                ), (hz, m)
            elif clip == "rush":
                assert 0 < m["flight"] < hz * 2 and m["arm"] < 60, (hz, m)
                assert 35 < m["head"] < 80 and m["elbowR"] > 85, (hz, m)
                # 蹬离时长腿反向拽低骨盆，会在正常起伏中多出一次顿挫。
                if hz == 60:
                    assert m["hipChange"] < 9, m
                # 动捕的前摆会抬腕。肘仍要弯曲，不能伸直抓人，后脚须收起。
                assert 175 < m["upperLeft"] < 260, (hz, m)
                assert 120 < m["front"] / size < 210, (hz, m)
                # 身高归一的动捕比例与关卡的实际前摆距离分别验。包含起跑时的峰值。
                assert .12 < max(r["right"][2] for r in rows) < .21, (hz, m)
                assert -240 < m["height"] < -140 and 0 < m["frontAngle"] < 110, (hz, m)
                assert min(m["heelLift"]) > 210, (hz, m)
            elif clip == "chase":
                assert m["grab"] > 350, (hz, m)
            if clip == "stumble":
                assert m["touch"] == 1 and m["brace"] >= 2, (hz, m)
            else:
                assert not m["touch"] and not m["brace"], (clip, hz, m)


if __name__ == "__main__":
    main()
