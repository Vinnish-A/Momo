"""T2 有声直道站定。python3 -B tools/test/wraith_record.py /tmp/caught --seed 77
保留完整页面录像、逐帧实绘及同时录制的 Web Audio 总线。--rear 背对她，--advance 先前行 350 ms。
"""

import argparse
import base64
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import subprocess
import uuid
import wave

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import REPO_ROOT, run_live_server
from wraith_browser import lab_browser
from wraith_chase_test import snapshot, verify_loaded, watch_assets


PATCHES = {
    "/dev/tongzilou.html?*": [
        ("window.tongzilouLab = {", "window.sceneProbe={monsterRig,state,renderer,herFace,camera,vmCamera,dualFpv,stepSimulation};"),
        (
            "stepSimulation(dt, now * 0.001 - remaining, null);",
            "window.live?.begin(dt,now*0.001-remaining);",
        ),
        ("if (state.grabbed) return;\n        while", "window.live?.tick(now);"),
        ("triggerEnding('DEAD_END', reason, strike(dive));", "window.live?.event('caught',{reason});"),
        ("audio.cutToSilence(0);", "window.live?.event('cutToSilence');"),
    ],
    "/js/games/vr/tongzilou-porch-and-ending.js": [
        ("this.master.connect(this.ctx.destination);", "window.live?.connect(this.master);"),
        ("playWraithGrab(cue) {", "window.live?.event('cue',{cue});"),
        (
            "src.start(t, opts.offset || 0);",
            "window.live?.event('sample',{key,audioStart:t,gain:gainVal,rate:src.playbackRate.value,offset:opts.offset||0});",
        ),
    ],
    "/js/behind.js": [
        ("renderer.render(scene, camera);", """if(canvas.isConnected) queueMicrotask(()=>{
          const eye=rig.pursuer.head.focus.getWorldPosition(new THREE.Vector3());
          const face=rig.pursuer.head.meshes.find(m=>m.name==='Face_00_SKIN');
          const weight=key=>face.morphTargetInfluences[face.morphTargetDictionary['Face_Blendshape.'+key]];
          window.live?.draw('grab',rig,canvas,{
            t:monster.grip.t, rear:monster.grip.rear, elapsed:monster.grip.elapsed,
            dive:!!monster.grip.dive, join:monster.grip.join,
            wide:weight('Momo_EYE_Wide_R'), jaw:weight('Fcl_MTH_A'),
            grimace:face.morphTargetInfluences[face.morphTargetDictionary.Momo_Grimace],
            position:camera.getWorldPosition(new THREE.Vector3()).toArray(),
            forward:camera.getWorldDirection(new THREE.Vector3()).toArray(),
            up:new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1).toArray(),
            fov:camera.fov,
            eyes:rig.pursuer.head.read().map(i=>new THREE.Vector3().fromArray(i.position).project(camera).toArray()),
            faceAxis:new THREE.Vector3(0,0,1).applyQuaternion(
              rig.pursuer.head.focus.getWorldQuaternion(new THREE.Quaternion())).toArray(),
            eye:eye.toArray(), ndc:eye.project(camera).toArray()
          },camera);
        });""")
    ],
}


def instrument(page, base, loaded):
    watch_assets(page, base, loaded)
    if os.getenv("MOMO_TEST_CHROME"):
        page.route("**/*.mp3*", lambda route: route.fulfill(response=route.fetch()))

    def patch(route, url):
        r = route.fetch()
        loaded[url] = hashlib.sha256(r.body()).hexdigest()
        body = r.text()
        for anchor, extra in PATCHES[url]:
            assert body.count(anchor) == 1, anchor
            if not url.startswith("/dev/"):
                replacement = anchor + extra
            else:
                replacement = extra + anchor
                if anchor.startswith("stepSimulation"):
                    replacement += "window.live?.end();"
            body = body.replace(anchor, replacement)
        if url.startswith("/dev/"):
            anchor = "renderer.render(vmScene, vmCamera);"
            assert body.count(anchor) == 1
            body = body.replace(
                anchor, anchor + "window.live?.draw('corridor',monsterRig,renderer.domElement);"
            )
        route.fulfill(response=r, body=body)

    for url in PATCHES:
        page.route(base + url, lambda route, request, url=url: patch(route, url))


CAPTURE = """async (rear=false) => {
  const l = tongzilouLab, {monsterRig, state, renderer, herFace} = sceneProbe;
  const audio = l.foley.ctx;
  await audio.resume();
  await herFace;
  const gl = renderer.getContext();
  const device = {
    renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    viewport:[innerWidth,innerHeight], dpr:devicePixelRatio, sampleRate:audio.sampleRate,
    timeOrigin:performance.timeOrigin, outputLatency:audio.outputLatency, baseLatency:audio.baseLatency
  };
  // 旁路监听，不更改游戏原来的扬声器连接。每块保留 Web Audio 原生采样编号。
  const src = `registerProcessor('mix', class extends AudioWorkletProcessor {
    constructor() {super(); this.block=0;}
    process([channels]) {
      const block=this.block++;
      if (channels.length) {
        const a=channels[0], b=channels[1]||a, out=new Int16Array(2*a.length);
        for(let i=0;i<a.length;i++){
          out[2*i]=32767*Math.max(-1,Math.min(1,a[i]));
          out[2*i+1]=32767*Math.max(-1,Math.min(1,b[i]));
        }
        this.port.postMessage({at:currentFrame,block,out},[out.buffer]);
      }
      return true;
    }
  });`;
  await audio.audioWorklet.addModule(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
  const tap = new AudioWorkletNode(audio,'mix',{numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'});
  const blocks=[];
  tap.port.onmessage=e=>blocks.push(e.data);
  // 总线重建或输入全静音时仍保持采样器运行。零源只接旁路。
  const clock=audio.createConstantSource();
  clock.offset.value=0; clock.connect(tap); clock.start();
  l.foley.master.connect(tap);

  // 场景保持未暂停。先在四楼看向同一走廊，等实际 WebGL 与音频预热。
  const yaw = rear ? Math.PI/2 : -Math.PI/2;
  const place = x => l.setPose({floor:4,x,y:9.6,z:0,yaw,pitch:0,zone:'corridor'});
  const spawn = () => l.setWraith({x:13,z:0,y:9.6,yaw:-Math.PI/2,floor:4,mode:'chase',active:true,
                                  stunTimer:0,losDuration:0,onStairs:false});
  const raf = () => new Promise(requestAnimationFrame);
  l.applyPreset('monster_chase');
  place(0); spawn(); l.sound(16);
  const warmup=[];
  for(let i=0;i<10;i++) warmup.push(await raf());
  if (!blocks.length || state.grabbed || state.paused) throw Error('预热失败');
  l.applyPreset('monster_chase');
  place(0); spawn();
  const setup = {pos:l.getState().pos,monster:l.getState().monster,lamps:l.lampStates(),yaw};
  const start=performance.now(), rate=audio.sampleRate;
  const now=()=>performance.now()-start;
  const frames=[], draws=[], steps=[], events=[], ticks=[];
  const film=document.createElement('canvas');
  film.width=innerWidth; film.height=innerHeight;
  const ctx=film.getContext('2d',{alpha:false});
  const stamp=()=>({wallMs:now(),audioTime:audio.currentTime,tick:ticks.length-1,step:steps.length-1});
  const event=(kind,data={})=>events.push({kind,...stamp(),...data});
  const pose=chasePose;
  // 仅在测试合成画布和录音旁路留下同帧同步标志。游戏和扬声器不受影响。
  const click=audio.createBuffer(1,Math.round(rate*.018),rate);
  const samples=click.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=.42*Math.sin(2*Math.PI*i*(1150+1800*i/samples.length)/rate);
  function draw(kind,rig,canvas,shot) {
    if(document.querySelector('#ending-modal.open')) throw Error('死亡页后仍在向主轨提交');
    const row={kind,...stamp(),index:draws.length,frame:null,shot};
    // 玩家视野中的楼道仍在透明角色画布后面。每帧先取楼道，再叠这一次实际绘制的角色。
    if(kind==='grab') ctx.drawImage(renderer.domElement,0,0,film.width,film.height);
    if (canvas) ctx.drawImage(canvas,0,0,film.width,film.height);
    else {ctx.fillStyle='black';ctx.fillRect(0,0,film.width,film.height);}
    if(!draws.length){
      const marker=audio.createBufferSource();
      marker.buffer=click; marker.connect(tap); marker.start(row.audioTime);
      ctx.fillStyle='white';ctx.fillRect(0,0,24,24);
      event('sync',{audioStart:row.audioTime,draw:row.index});
    }
    row.jpeg=film.toDataURL('image/jpeg',.94).split(',')[1];
    row.captureEndMs=now();
    if(rig) row.pose=pose(rig);
    draws.push(row);
    // 判死当次可能仍渲染走廊，留下原图但不让它盖住 #grabbed。
    if(kind==='corridor' && document.getElementById('grabbed')) {
      row.hidden='grabbed'; return;
    }
    row.frame=frames.length;
    frames.push(row.index);
  }
  window.live={
    connect(bus){bus.connect(tap);event('newBus');},
    tick(t){
      ticks.push({rafMs:t-start,wallMs:now()});
      if(draws.at(-1)?.kind==='black' && document.getElementById('grabbed'))draw('black');
    },
    begin(dt,simTime){steps.push({...stamp(),step:steps.length,dt,simTime});},
    end(){
      const m=state.monster;
      Object.assign(steps.at(-1),{endMs:now(),pos:[state.px,state.py,state.pz],
        monster:[m.x,m.y,m.z],floor:state.floor,monsterFloor:m.floor,yaw:state.yaw,mode:m.mode,
        speed:m.speed,stun:m.stunTimer,distance:Math.hypot(m.x-state.px,m.z-state.pz),
        caught:!!state.grabbed,reason:state.endingReason||null,lamps:l.lampStates(),pose:pose(monsterRig)});
    },
    event,draw,frames
  };
  for(const k of ['keydown','keyup']) window.addEventListener(k,e=>event(k,{code:e.code}),true);
  const monitor=new MutationObserver(records=>{
    for (const r of records) {
      if (r.target.id==='grabbed' && [...r.removedNodes].some(n=>n.tagName==='CANVAS')){
        event('black');
        // 同一回调内完成的末次绘制随即被移除，保留原图，但它没有呈现机会。
        const last=draws.at(-1);
        if(last?.kind==='grab' && last.tick===ticks.length-1){
          frames.pop(); last.frame=null; last.hidden='removedBeforePaint';
        }
        draw('black');
      }
    }
    if(document.querySelector('#ending-modal.open')){
      event('deathPage'); monitor.disconnect(); window.live=null;
    }
  });
  monitor.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  l.sound(16);
  window.finish=()=>{
    clock.stop(); l.foley.master.disconnect(tap);
    // Chromium 刚启动 Worklet 或短暂抖动时会重报 currentFrame。
    // 逐块原样串接，绝不按不稳定的时间标签覆盖样本。记录每个原生块号供复核。
    const size=blocks[0].out.length/2;
    const pcm=new Int16Array(blocks.length*size*2);
    const counters=[],origins=[],gaps=[];
    for(const [i,b] of blocks.entries()){
      if (b.out.length!==2*size) throw Error('采样块长度改变');
      if (b.block!==blocks[0].block+i) gaps.push([i,b.block]);
      counters.push([b.block,b.at]);
      origins.push(b.at-i*size);
      pcm.set(b.out,i*size*2);
    }
    const first=origins.sort((a,b)=>a-b)[Math.floor(origins.length/2)];
    const end=first+pcm.length/2;
    const bytes=new Uint8Array(pcm.buffer);
    let str='';
    for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
    const impulse=Array.from(samples);
    const shriek=Array.from(l.foley.buffers.kick_shriek.getChannelData(0).slice(0,Math.round(rate*.16)));
    const crack=rear ? Array.from(l.foley.buffers.crack_tick_2.getChannelData(0).slice(0,Math.round(rate*.09))) : null;
    return {device,start,warmup,setup,ticks,steps,draws,frames,events,gaps,counters,impulse,shriek,rear,crack,blockSize:size,audioFirstSample:first,audioEndSample:end,
            raw:btoa(str)};
  };
}"""


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False) + "\n")


def record(args, folder):
    with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
        page = browser.new_page(
            viewport=dict(width=1240, height=776),
            record_video_dir=folder,
            record_video_size=dict(width=1240, height=776),
        )
        page.set_default_timeout(180000)
        errors, loaded = [], {}
        instrument(page, base, loaded)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"{base}/dev/tongzilou.html?dev&exited=&room=0411&seed={args.seed}")
        page.wait_for_function("!!window.tongzilouLab")
        page.mouse.click(581, 371)
        page.evaluate("async()=>{await tongzilouLab.whenAssetsReady()}")
        page.evaluate("""()=>{
          const l=tongzilouLab;
          l.submitKeypadCode(l.getState().keypadCode);
          l.setPose({floor:1,x:-14,y:0,z:0,yaw:-Math.PI/2,pitch:0,zone:'corridor'});
        }""")
        page.wait_for_function(
            "tongzilouLab.getState().firstLight===null && tongzilouLab.getState().monster.mode==='chase'"
        )
        print("assets ready", flush=True)
        page.evaluate(CAPTURE.replace("l.setWraith({x:13,", f"l.setWraith({{x:{args.distance},"), args.rear)
        print("warmed", flush=True)
        page.wait_for_function("window.live.frames.length>=3")
        if args.advance:
            page.keyboard.down("w")
            page.wait_for_timeout(350)
            page.keyboard.up("w")
        page.wait_for_selector("#ending-modal.open", timeout=args.seconds * 1000)
        page.wait_for_timeout(900)
        page.screenshot(path=folder / "death.png")
        data = page.evaluate("finish()")
        data.update(
            run=uuid.uuid4().hex,
            seed=args.seed, advance=args.advance, distance=args.distance,
            errors=errors,
            loaded=loaded,
            chromium=browser.version,
            platform=platform.platform(),
            url=page.url,
        )
        page.close()
        page.video.save_as(folder / "viewport.webm")
        page.video.delete()
        return data


def make_movie(data, folder):
    # 每幅图都取自同一个页面的实际绘制。主轨只合成走廊、特写、切黑，死亡页见 DOM 轨。
    (folder / "draws").mkdir()
    for draw in data["draws"]:
        file = f"draws/{draw['index']:05d}.jpg"
        (folder / file).write_bytes(base64.b64decode(draw.pop("jpeg")))
        draw["file"] = file
    frames = [data["draws"][i] for i in data["frames"]]
    data["frames"] = []
    sequence = ["ffconcat version 1.0"]
    first = frames[0]
    last_ms = -1
    for i, draw in enumerate(frames):
        ms = round(draw["wallMs"] - first["wallMs"])
        assert ms > last_ms, (i, ms, last_ms)
        if i:
            # ffmpeg 4.4 的静图解复用固定 25 Hz。先按整刻指定间隔，滤镜再精确还原毫秒。
            sequence.append(f"duration {(ms - last_ms) / 25:.3f}")
        sequence.append(f"file {draw['file']}")
        data["frames"].append(
            dict(
                frame=i,
                draw=draw["index"],
                kind=draw["kind"],
                relativeMs=ms,
                tick=draw["tick"],
                step=draw["step"],
                file=draw["file"],
            )
        )
        last_ms = ms
    (folder / "frames.ffconcat").write_text("\n".join(sequence) + "\n")
    rate = data["device"]["sampleRate"]
    raw = base64.b64decode(data.pop("raw"))
    assert len(raw) == (data["audioEndSample"] - data["audioFirstSample"]) * 4
    with wave.open(str(folder / "master.wav"), "wb") as audio:
        audio.setparams((2, 2, rate, 0, "NONE", ""))
        audio.writeframes(raw)
    # 唯一一次整段剪取。所有声音沿用原始采样间隔，不按画面事件逐个移动。
    begin = round(first["audioTime"] * rate) - data["audioFirstSample"]
    end = round(data["events"][-1]["audioTime"] * rate) - data["audioFirstSample"]
    assert 0 <= begin < end <= len(raw) // 4
    assert any(raw[4 * begin : 4 * end]), "主轨静音"
    data.update(audioTrim=[begin, end], firstDrawMs=first["wallMs"])
    save(folder / "record.json", data)
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            "frames.ffconcat",
            "-i",
            "master.wav",
            "-af",
            f"atrim=start_sample={begin}:end_sample={end},asetpts=PTS-STARTPTS",
            "-vf",
            "settb=1/1000,setpts=PTS/40",
            "-vsync",
            "0",
            "-enc_time_base:v",
            "1/1000",
            "-c:v",
            "libvpx-vp9",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "19",
            "-b:v",
            "0",
            "-deadline",
            "realtime",
            "-cpu-used",
            "5",
            "-threads",
            "4",
            "-c:a",
            "libopus",
            "-b:a",
            "160k",
            "record.webm",
        ],
        cwd=folder,
        check=True,
    )
    pts = subprocess.check_output(
        [
            "ffprobe",
            "-loglevel",
            "error",
            "-show_entries",
            "frame=best_effort_timestamp_time",
            "-select_streams",
            "v",
            "-of",
            "csv=p=0",
            "record.webm",
        ],
        cwd=folder,
        text=True,
    )
    stamps = [round(float(row) * 1000) for row in pts.splitlines()]
    assert len(stamps) == len(frames), (len(stamps), len(frames))
    data["containerOffsetMs"] = stamps[0]
    for frame, t in zip(data["frames"], stamps):
        assert t - stamps[0] == frame["relativeMs"], (frame, t)
        frame["videoPtsMs"] = t
    save(folder / "record.json", data)


def check_audio(data, folder):
    # 以原始 PCM 做互相关定位，不移动音轨。完整保留同步标志和尖啸参考波形。
    import numpy as np

    with wave.open(str(folder / "master.wav"), "rb") as f:
        rate = f.getframerate()
        signal = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2").reshape(-1, 2) / 32768
    frames = data["frames"]
    report = {}
    markers = {"impulse": "sync", "shriek": "kick_shriek"}
    if data["rear"]:
        markers["crack"] = "crack_tick_2"
    for marker, key in markers.items():
        ref = np.array(data[marker])
        event, = [e for e in data["events"] if e.get("key", e["kind"]) == key]
        frame = next(r for r in frames if r["tick"] == event["tick"]
                     and r["kind"] == ("corridor" if marker == "impulse" else "grab"))
        if marker != "impulse":
            # 从源文件回放的实际起点和速率取参考。只重采样参考片段，不移动摄录的声画。
            indices = np.arange(event["offset"]*rate, len(ref), event["rate"])
            ref = np.interp(indices, np.arange(len(ref)), ref)
        target = round(event["audioStart"] * rate) - data["audioFirstSample"]
        start = max(0, target - rate // 4)
        corr = np.correlate(signal[start:target + rate//4 + len(ref), 0], ref, mode="valid")
        sample = int(np.argmax(corr)) + start
        score = float(np.corrcoef(signal[sample:sample + len(ref), 0], ref)[0, 1])
        assert score > .4, (marker, score)
        onset = int(np.flatnonzero(abs(ref) >= np.max(abs(ref)) * .03)[0])
        delta = (sample + onset - data["audioTrim"][0]) * 1000 / rate - frame["relativeMs"]
        report[marker] = dict(sample=sample, correlation=score, onset=onset, tick=frame["tick"],
                              frame=frame["frame"], relativeMs=frame["relativeMs"], deltaMs=delta)
        first = frame["frame"]
        report[marker]["periodMs"] = frames[first + 1]["relativeMs"] - frame["relativeMs"]
        report[marker]["offsetMs"] = delta - report["impulse"]["deltaMs"]
    report["offsetMs"] = report["shriek"]["offsetMs"]
    report["periodMs"] = report["shriek"]["periodMs"]
    # 在总线实录里找贴耳声的末尾，不能只按预定播放时长推算空白。
    hit = report["shriek"]["sample"]
    last = int(np.flatnonzero(signal[:hit].any(axis=1))[-1])
    report["pauseMs"] = (hit - last - 1) * 1000 / rate
    end = data["audioTrim"][1]
    report["tailPeak"] = float(np.max(abs(signal[end - rate//10:end])))
    black = next(r for r in frames if r["kind"] == "black")
    cut = next(e for e in data["events"] if e["kind"] == "cutToSilence")
    off = int(np.flatnonzero(signal[:end].any(axis=1))[-1]) + 1
    report["silence"] = dict(
        frame=black["frame"], cutTick=cut["tick"], blackTick=black["tick"], firstSilentSample=off,
        periodMs=frames[black["frame"] + 1]["relativeMs"] - black["relativeMs"],
        deltaMs=(off-data["audioTrim"][0])*1000/rate - black["relativeMs"] - report["impulse"]["deltaMs"],
        audioClockDeltaMs=((off+data["audioFirstSample"])/rate - cut["audioTime"])*1000,
    )
    save(folder / "audio.json", report)
    print("audio", report, flush=True)
    for marker in markers:
        assert abs(report[marker]["offsetMs"]) <= report[marker]["periodMs"], report
    assert report["tailPeak"] == 0, report
    assert 30 < report["pauseMs"] < 200, report
    assert cut["tick"] == black["tick"]
    assert abs(report["silence"]["deltaMs"]) <= report["silence"]["periodMs"], report


def check_grab(data):
    rear = data["rear"]
    draws = [data["draws"][f["draw"]] for f in data["frames"] if f["kind"] == "grab"]
    assert all(d["pose"]["action"] == "wraith_grab" and d["shot"]["rear"] == rear for d in draws)
    shots = [d["shot"] for d in draws]
    # 扑抓先在命中姿势上接重，再接回已扣紧的腕或肩。特写局部时钟会先停在接入点。
    dive = shots[0]["dive"]
    assert all(s["dive"] == dive for s in shots)
    assert all(a["elapsed"] < b["elapsed"] or a["elapsed"] == b["elapsed"] == 0
               for a, b in zip(shots, shots[1:]))
    duration = 2.10 if rear else 1.08
    assert duration - .11 <= shots[-1]["t"] < duration, shots[-1]
    cues = [e for e in data["events"] if e["kind"] == "cue"]
    beats = ([("embrace", 0, "wet_cloth_slap_2"), ("crack", .95, "crack_tick_2"),
              ("slump", 1.36, "wet_cloth_slap_1"), ("rasp", 1.64, "leak_near_mic_breath"),
              ("reveal", 1.95, "kick_shriek")] if rear else
             [("impact", 0, "wet_cloth_slap_1"), ("pull", .32, "cloth_linen_rustle_1"),
              ("rasp", .62, "leak_near_mic_breath"), ("slam", .93, "kick_shriek")])
    if dive:
        bridge, resume = (.84, .29) if rear else (.68, .14)
        assert all(abs(s["t"] - (resume + max(0, s["elapsed"] - bridge))) < 1e-6 for s in shots)
        intro = [("tackle", 0, "thump_low"), ("strain", .14 if rear else .127, "breath_out_1")]
        if rear:
            intro += [("stumble", .21, "step_corridor_3"), ("stumble", .44, "step_corridor_5"),
                      ("breath", .855, "breath_heavy")]
        beats = intro + [(name, t + (bridge - resume), key) for name, t, key in beats[1:]]
    else:
        assert all(s["elapsed"] == s["t"] for s in shots)
    assert [e["cue"] for e in cues] == [b[0] for b in beats], cues
    # 每一次动作过点都必须在同一帧有真实画面和发声，不能只测一个回调。
    for cue, (name, t, key) in zip(cues, beats):
        draw = next(d for d in draws if d["shot"]["elapsed"] >= t)
        assert draw["tick"] == cue["tick"], (name, draw["tick"], cue["tick"])
        assert abs(draw["wallMs"] - cue["wallMs"]) < 50, (name, "声画相差 ms", draw["wallMs"] - cue["wallMs"])
        assert t - .001 <= draw["shot"]["elapsed"] < t + .11, (name, draw["shot"])
        sounded = [e["key"] for e in data["events"] if e["kind"] == "sample" and e["tick"] == cue["tick"]]
        assert sounded.count(key) == 1, (name, sounded)
        if name == "rasp":
            assert sounded.count("croak_4") == 3, sounded
        if name in ("tackle", "strain"):
            cloth = "ib_walkout_pan_steps" if name == "tackle" else "cloth_linen_rustle_2"
            assert sounded.count(cloth) == 1, (name, sounded)
        if name in ("slam", "reveal"):
            assert sounded.count("thump_low") == 1, (name, sounded)
    # 尖啸首帧就得变脸和切近，切完继续逼近。取实绘网格上的权重，不读动作开关。
    cut = next(i for i, s in enumerate(shots) if s["elapsed"] >= beats[-1][1])
    before, hit = shots[cut - 1], shots[cut]
    distances = [math.dist(s["eye"], s["position"]) for s in shots]
    assert distances[cut] < .75 * distances[cut - 1], (before, hit)
    assert distances[-1] < distances[cut] - .01, (hit, shots[-1])
    assert hit["wide"] - before["wide"] > .6 and hit["jaw"] < .16, (before, hit)
    assert all(s["grimace"] == int(i >= cut) for i, s in enumerate(shots))
    assert shots[-1]["jaw"] - hit["jaw"] > .23, shots[-1]
    # 首帧已经平视，之后由肩颈前冲。逐帧排除相机追眼、变焦和滚转。
    assert abs(hit["elapsed"] - beats[-1][1]) < 1e-6
    left, right = hit["eyes"]
    assert abs(left[1] - right[1]) < .03 and abs(left[0] + right[0]) < .05, hit
    assert right[0] - left[0] > 1, hit
    assert sum(x*y for x, y in zip(hit["forward"], hit["faceAxis"])) < -.999, hit
    for s in shots[cut:]:
        assert s["fov"] == hit["fov"] and all(
            math.dist(s[k], hit[k]) < 1e-6 for k in ("position", "forward", "up")), s
        assert all(max(map(abs, eye[:2])) < 1 for eye in s["eyes"]), s
    # 最后 150 毫秒先咬住再松开。按第一帧实际激活时间量到最后一帧。
    assert abs(duration - hit["t"] - .15) < 1e-6
    assert .085 < shots[-1]["elapsed"] - hit["elapsed"] <= .15
    if rear:
        if dive:
            # 第二步落地时镜头留在脸侧，不能直接穿过她的头。按实绘双眼中心测量。
            entry = [(d, s["elapsed"]) for s, d in zip(shots, distances) if .16 <= s["elapsed"] <= .65]
            assert any(abs(t - .44) <= .03 for _, t in entry), entry
            assert min(entry)[0] >= .20, min(entry)
        slump = next(e for e in cues if e["cue"] == "slump")
        assert sum(e.get("key") == "ear_ring" and e["tick"] == slump["tick"] for e in data["events"]) == 1
        assert not any(e.get("key") == "door_pound_muffled" and e["tick"] >= cues[0]["tick"]
                       for e in data["events"]), "怀里仍有撞地声"
        before = [s for s in shots if s["t"] < .95][-1]
        turn = max(math.dist(s[axis], before[axis]) for s in shots if .95 <= s["t"] <= 1.17
                   for axis in ("forward", "up"))
        assert turn > .3, turn
        # 收臂后直到切黑，玩家一直在右腕旁。颈响后仰进怀里，持续看见上方的脸。
        for d in draws:
            s = d["shot"]
            if s["t"] >= .68:
                wrist = d["pose"]["bones"]["handR"]
                assert s["position"][1] > 1.08 and math.dist(s["position"], wrist) < .20, (s, wrist)
            if s["t"] >= 1.36:
                assert s["forward"][1] > .45 and s["eye"][1] > s["position"][1] + .09, s
                assert max(map(abs, s["ndc"])) <= 1, s


def check(data, version):
    assert not data["gaps"], ("Worklet 处理块中断", data["gaps"])
    size = data["blockSize"]
    first = data["audioFirstSample"]
    # 核对主轨首尾采样锚点和处理序号，保留偶发重复计数的原始值。
    for endpoint in data["audioTrim"]:
        i = endpoint // size
        assert data["counters"][i][1] == first + i * size, ("音轨端点错位", i)
    assert len(data["counters"]) * size == data["audioEndSample"] - first
    assert not data["errors"], data["errors"]
    verify_loaded(data["loaded"], PATCHES, version)
    steps = data["steps"]
    assert all(a["simTime"] < b["simTime"] for a, b in zip(steps, steps[1:]))
    assert all(len(s["pose"]["bones"]) == 63 for s in steps)
    frames = data["frames"]
    events = data["events"]
    assert events[-1]["kind"] == "deathPage"
    keys = [e["kind"] for e in events if e.get("code") == "KeyW"]
    assert keys == (["keydown", "keyup"] if data["advance"] else [])
    assert [e["kind"] for e in events].count("caught") == 1
    assert sum(e.get("key") == "kick_shriek" for e in events) == 1
    kinds = [r["kind"] for r in frames]
    assert list(dict.fromkeys(kinds)) == ["corridor", "grab", "black"]
    assert kinds == sorted(kinds, key=["corridor", "grab", "black"].index)
    assert kinds.count("grab") >= 7
    assert any(s["caught"] and s["reason"] == "wraith_corridor_catch" for s in steps)
    catch = next(e for e in events if e["kind"] == "caught")
    grab = frames[kinds.index("grab")]
    assert grab["tick"] == catch["tick"]
    # 同一帧也可能卡在首次上传贴图。查真实绘制时间，防止抓获声在旧画面中播完。
    first_draw = data["draws"][grab["draw"]]["wallMs"]
    assert 0 <= first_draw - catch["wallMs"] < 100, ("抓获首绘滞后 ms", first_draw - catch["wallMs"])
    caught = next(s for s in steps if s["caught"])
    toward = (caught["pos"][0] - caught["monster"][0]) * math.sin(caught["yaw"])
    toward += (caught["pos"][2] - caught["monster"][2]) * math.cos(caught["yaw"])
    assert (toward < 0) == data["rear"], (toward, caught["yaw"])
    if data["advance"]:
        assert any(s["pos"][0] * (-1 if data["rear"] else 1) > 0 for s in steps)
    else:
        assert all(s["pos"][0] == s["pos"][2] == 0 for s in steps)
    assert [e for e in events if e["kind"] == "black"][0]["tick"] == frames[kinds.index("black")]["tick"]
    if "/motions/models/pursuer/model.js" in data["loaded"]:
        check_grab(data)
        actions = [s["pose"]["action"] for s in steps]
        assert {"glide", "rush", "blackout_blink_lunge"} <= set(actions), set(actions)
        hits = [h["part"] for s in steps for h in s["pose"]["contact"]]
        assert {"footL", "footR"} <= set(hits)
        if data["distance"] == 17:
            assert hits.count("palmR") == 1, hits
            # 别处的灯闪灭不能把起身和落掌拆成两段。
            for a,b in zip(steps,steps[1:]):
                if a["pose"]["action"]=="rush" and b["pose"]["action"]=="rush":
                    assert abs(b["distance"]-a["distance"])<=3.55*b["dt"]+.001, b["step"]
            hold = [s for s in steps if s["pose"]["bracing"]]
            assert len(hold) >= 2
            for s in hold:
                palm = s["pose"]["points"]["palmR"]
                assert abs(min(v[1] for v in palm) - s["monster"][1]) <= .02
    print(
        "PASS",
        data["run"],
        len(steps),
        "steps",
        len(frames),
        "frames",
        "caught tick",
        catch["tick"],
        "first grab",
        grab["videoPtsMs"],
        "ms",
        "black",
        frames[kinds.index("black")]["videoPtsMs"],
        "ms",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--source", type=Path, default=REPO_ROOT, help="保存基线 git 版本的源仓库")
    parser.add_argument("--seed", type=int, default=77)
    parser.add_argument("--distance", type=int, choices=[13,17], default=13)
    parser.add_argument("--advance", action="store_true")
    parser.add_argument("--rear", action="store_true", help="原地面向走廊另一端，让她从背后追上")
    parser.add_argument("--seconds", type=int, default=130)
    args = parser.parse_args()
    folder = args.output.resolve()
    folder.mkdir(parents=True, exist_ok=False)
    os.environ.pop("MOMO_LIVE_TEST", None)
    os.environ.pop("MOMO_AUDIT_TRACE", None)
    before = snapshot(args.source)
    save(folder / "before.json", before)
    data = record(args, folder)
    after = snapshot(args.source)
    save(folder / "after.json", after)
    make_movie(data, folder)
    assert before == after, "录制期间版本发生变化"
    check_audio(data, folder)
    check(data, before)


if __name__ == "__main__":
    main()
