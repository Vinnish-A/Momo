"""T1 走廊试装。Python 3.12、Playwright 1.58 Chromium/WebGL2、ffmpeg 4.4 (libx264)。
python3 -B tools/test/pursuer_corridor.py /tmp/t1-hall --seed 77 --direction 1
python3 -B tools/test/pursuer_corridor.py /tmp/t1-reverse --seed 91 --direction -1 --stills

主仓根目录运行。无 .git 副本正式采集加 --source 指向同版源码。单独交给辨认者的是
clip.mp4（无声，5 米走到 2 米）。原图 12m.png、5m.png、2m.png、close.png 和
frames/0000.png 起的逐帧图。manifest.json 记录来源、灯态和时序，帧形如
{"frame":0,"distance":5,"input":{"forceFwd":false,...},"lamps":[...],...}。
仅在本页替换装配工厂，并用 Motions 诊断姿势站定。没有抓获或追逐动作验证。
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import uuid
from importlib.metadata import version
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import REPO_ROOT, run_live_server
from pursuer_study import snapshot
from wraith_browser import lab_browser


FILES = ('tools/test/pursuer_corridor.py', 'site/play/tongzilou.html', 'site/js/tower-hunt.js',
         'site/js/games/vr/tongzilou-wraith.js')
ANCHOR = 'const wraithActor = towerWraith();'
PATCH = """import {rebuild as t1Rebuild} from '/motions/models/pursuer/model.js';
    const wraithActor = towerWraith(t1Rebuild);
    window.t1 = {wraithActor, camera, renderer, get state(){return state;}, stepSimulation, renderFrame};"""

SETUP = """async ({direction, offset, pose}) => {
  const lab = tongzilouLab, {wraithActor:actor, camera, renderer, state:s, stepSimulation, renderFrame} = t1;
  await lab.whenAssetsReady();
  const {fixture} = await import('/motions/motions/pursuer-study.js');
  const rig = actor.rig, root = rig.root, canvas = renderer.domElement;
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  const yaw = -direction * Math.PI/2, x = direction * (13.5 + offset);
  let tick=0, start=1, action;
  // fixture 读取角色局部坐标。恢复关卡中的根节点站位，保留试样的脚底高度。
  actor.pose = () => {
    const time=(tick-start)/60;
    action=fixture(rig,{time,dt:1/60,pose,reset:time===0,direction,x:0,target:0,eyeHeight:1.64,eyeDistance:Math.abs(s.monster.x-s.px)});
    root.rotation.y+=yaw;
    root.position.add(s.monster);
    root.updateMatrixWorld(true);
  };
  lab.submitKeypadCode(lab.getState().keypadCode);
  Object.assign(s, {floor:1,px:-14,py:0,pz:0,yaw:-Math.PI/2,prevYaw:-Math.PI/2,zone:'corridor',pitch:0});

  const advance = input => stepSimulation(1/60, ++tick/60, input);
  advance({});
  for(let i=0;i<420;i++) advance({live:true,yaw:-Math.PI/2});
  lab.applyPreset('monster_chase');
  lab.setWraith({x,y:9.6,z:0,floor:4,yaw,active:true,mode:'chase',
                 stunTimer:60, losDuration:0, onStairs:false});
  const place = distance => {
    s.px=x-direction*distance;
    s.py=9.6;s.pz=0;
    s.yaw=s.prevYaw=yaw;
    s.pitch=s.prevPitch=distance<1 ? -Math.atan2(.216,distance-.055) : -.23;
  };
  place(12);
  start=tick+1;
  if(direction<0) lab.sound(14);
  for(let i=0;i<18;i++) advance({live:true,yaw});
  const raf=[];
  for(let i=0;i<8;i++) raf.push(await new Promise(requestAnimationFrame));
  t1.shot = ({distance, frame}) => {
    const before=performance.now();
    if(distance) place(distance);
    if(frame===0) start=tick+1;
    const input={live:true,yaw,forceFwd:frame>12 && frame<=62};
    for(let i=0;i<(frame>0 ? 2:1);i++) advance(input);
    renderFrame();
    const m=s.monster, actual=Math.hypot(root.position.x-s.px,root.position.z-s.pz);
    if(!root.visible || m.floor!==s.floor || s.endingTriggered || gl.isContextLost())
      throw Error('试装角色不可见、异层或画面已中断');
    const bones=Object.fromEntries(['head','upperArmL','lowerArmL','handL','handR','footL','footR']
      .map(n=>[n,rig.ch.bones[rig.ch.boneIndexByName[n]].matrixWorld.elements.slice(12,15)]));
    return {frame,tick,simTime:tick/60,before,drawMs:performance.now(),input,action,
      floor:s.floor,player:[s.px,s.py,s.pz],camera:camera.position.toArray(),pitch:s.pitch,
      root:root.position.toArray(),distance:actual,bones,eyes:rig.pursuer.head.read(),
      lamps:lab.lampStates(),png:canvas.toDataURL().split(',')[1]};
  };
  return {x,yaw,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
    exposure:renderer.toneMappingExposure,instance:root.uuid,viewport:[innerWidth,innerHeight],
    dpr:devicePixelRatio,buffer:[canvas.width,canvas.height],raf,rafHz:7000/(raf[7]-raf[0])};
}"""


def capture(page, args, info):
    def replace(route):
        response = route.fetch()
        html = response.text()
        if html.count(ANCHOR) != 1:
            raise RuntimeError('追逐角色装配位置已变')
        info['html'] = hashlib.sha256(response.body()).hexdigest()
        route.fulfill(response=response, body=html.replace(ANCHOR, PATCH))

    def loaded(request):
        path = urlsplit(request.url).path
        if path.startswith(('/motions/models/pursuer/', '/motions/motions/pursuer-', '/models/momo-aloof')):
            info['assets'][path] = hashlib.sha256(request.response().body()).hexdigest()

    page.route('**/dev/tongzilou.html?*', replace)
    if os.getenv('MOMO_TEST_CHROME'):
        page.route('**/*.mp3*', lambda route: route.fulfill(response=route.fetch()))
    page.on('requestfinished', loaded)
    page.on('pageerror', lambda e: info['errors'].append(str(e)))
    page.on('console', lambda m: info['errors'].append(m.text) if m.type == 'error' else None)
    page.set_default_timeout(150000)
    page.goto(info['url'])
    if info['errors']:
        raise RuntimeError(info['errors'])
    page.wait_for_function('!!window.tongzilouLab')
    page.mouse.click(581, 371)
    info.update(page.evaluate(SETUP, dict(direction=args.direction, offset=args.offset, pose=args.pose)))
    print(info['renderer'], info['x'], flush=True)

    def shot(path, distance=None, frame=None):
        row = page.evaluate('options => t1.shot(options)', dict(distance=distance, frame=frame))
        png = base64.b64decode(row.pop('png'))
        (args.out / path).write_bytes(png)
        row.update(path=path, sha256=hashlib.sha256(png).hexdigest())
        info['frames'].append(row)
        if distance and abs(row['distance'] - distance) > .001:
            raise AssertionError(row['distance'])
        return row

    for name, distance in [('12m', 12), ('5m', 5), ('2m', 2), ('close', .63)]:
        row = shot(name + '.png', distance)
        print(name, row['distance'], [l['intensity'] for l in row['lamps']], flush=True)
    if not args.stills:
        (args.out / 'frames').mkdir()
        for i in range(84):
            row = shot(f'frames/{i:04d}.png', 5 if i == 0 else None, i)
            expected = 5 - min(max(0, i - 12), 50) * .06
            if abs(row['distance'] - expected) > .001:
                raise AssertionError((i, row['distance'], expected))
        subprocess.run(['ffmpeg', '-v', 'error', '-framerate', '30', '-i', str(args.out / 'frames/%04d.png'),
                        '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-pix_fmt', 'yuv420p',
                        '-an', '-movflags', '+faststart', str(args.out / 'clip.mp4')], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('out', type=Path)
    parser.add_argument('--seed', type=int, default=77)
    parser.add_argument('--source', type=Path, default=REPO_ROOT)
    parser.add_argument('--direction', type=int, choices=[1, -1], default=1)
    parser.add_argument('--offset', type=float, default=1.3, help='角色在外侧灯前的距离（米），2.1 可看灯池边缘')
    parser.add_argument('--pose', choices=['neutral', 'raise','idle'], default='idle')
    parser.add_argument('--stills', action='store_true')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if any(args.out.iterdir()):
        parser.error('使用空目录保留旧证据')
    os.environ.pop('MOMO_LIVE_TEST', None)
    os.environ.pop('MOMO_AUDIT_TRACE', None)
    info = dict(run=uuid.uuid4().hex, argv=sys.argv, before=snapshot(args.source, FILES), platform=platform.platform(),
                playwright=version('playwright'), assets={}, frames=[], errors=[])
    try:
        with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
            page = browser.new_page(viewport=dict(width=1240, height=776), device_scale_factor=1)
            info.update(url=base + f'/dev/tongzilou.html?dev&paused=1&exited=&seed={args.seed}&room=0411',
                        chromium=browser.version)
            capture(page, args, info)
            page.close()
        if info['errors']:
            raise AssertionError(info['errors'])
    except Exception as exc:
        info['failure'] = str(exc)
        raise
    finally:
        info['after'] = snapshot(args.source, FILES)
        (args.out / 'manifest.json').write_text(json.dumps(info, indent=2, ensure_ascii=False))
        if info['before'] != info['after']:
            raise RuntimeError('采集期间版本或资产有变更')


if __name__ == '__main__':
    main()
