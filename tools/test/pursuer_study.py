"""T1 亮场诊断。主仓根目录，Python 3.12.2、Playwright 1.58.0 Chromium/WebGL2、ffmpeg 4.4.2 (libx264)。
python3 -B tools/test/pursuer_study.py /tmp/head --suite g1
python3 -B tools/test/pursuer_study.py /tmp/roots --suite roots
python3 -B tools/test/pursuer_study.py /tmp/body --suite g2 --seed 91 --direction -1 --pause-at 0.48
python3 -B tools/test/pursuer_study.py /tmp/belly --suite single --view abdomen --yaw 67
python3 -B tools/test/pursuer_study.py /tmp/one --suite single --view close --no-hair --gray --yaw -45

输出到新目录。manifest.json 记环境、版本和加载源。frames.jsonl 每行形如
{"clip":"gaze","frame":0,"pts":0,"input":{"target":-1,...},"result":{...},...}。
帧号从零起，对应 gaze/0000.png 与 gaze.mp4 第 0 帧。按仿真原速编码，无声，
不代表实机帧率。无 .git 副本做正式采集需用 --source 指向有版本记录的同一份源码。
roots 也随 g1 和 all 采集。每个仰视机位看 full 完整材质、gray 带发灰模、bare 去发灰模、
reference 原版 VRM。例 roots-idle+55-up60-gray.png 表示走廊站姿、方位 +55°、仰视 60°。
"""
import argparse
import base64
import hashlib
from importlib.metadata import version
import json
import math
import os
from pathlib import Path
import platform
import subprocess
import sys
from urllib.parse import urlsplit
import uuid

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import REPO_ROOT, run_live_server
from wraith_browser import lab_browser


def snapshot(source, extra=()):
    def git(folder, *args):
        return subprocess.check_output(['git', '-C', source / folder, *args], text=True).strip()

    data = {'sha256': {}, 'git': (source / '.git').exists()}
    if data['git']:
        data.update(momo=git('.', 'rev-parse', 'HEAD'), pointer=git('.', 'ls-tree', 'HEAD', 'Motions'),
                    motions=git('Motions', 'rev-parse', 'HEAD'),
                    changes=git('.', 'status', '--short', '--', 'tools/preview/pursuer', 'tools/test/pursuer*'),
                    motionChanges=git('Motions', 'status', '--short', '--', 'site'))
    elif source != REPO_ROOT:
        raise ValueError('--source 须指向 Git 工作树')
    for pattern in ['tools/test/pursuer_study.py', 'tools/test/wraith_browser.py',
                    'tools/preview/pursuer/**/*', 'Motions/site/**/*pursuer*', 'Motions/site/**/pursuer/**/*',
                    'Motions/site/models/momo-aloof.vrm', *extra]:
        for path in sorted(REPO_ROOT.glob(pattern)):
            if path.is_file():
                rel = path.relative_to(REPO_ROOT)
                raw = path.read_bytes()
                if source != REPO_ROOT and raw != (source / rel).read_bytes():
                    raise RuntimeError(f'副本与源文件不同 {rel}')
                data['sha256'][str(rel)] = hashlib.sha256(raw).hexdigest()
    return data


def still(**params):
    return [dict(reset=True, dt=0, time=0, **params)]


def clips(args):
    if args.suite == 'single':
        yield 'single', [dict(reset=True, dt=0, time=args.time, view=args.view, yaw=args.yaw,
                              pitch=args.pitch, light=args.light, gray=args.gray, hair=args.hair,
                              pose=args.pose, target=args.target)]
        return

    def motion(seconds, **params):
        return [dict(params, reset=i == 0, dt=1 / args.hz if i else 0, time=i / args.hz)
                for i in range(seconds * args.hz + 1)]

    if args.suite in ('roots', 'g1', 'all'):
        for pose in ('neutral', 'idle'):
            for yaw in (0, -55, 55, -115, 115):
                for pitch in (45, 60, 65):
                    name = f'roots-{pose}{yaw:+d}-up{pitch}'
                    angle = dict(view='face', pose=pose, yaw=yaw, pitch=pitch, light='neutral')
                    yield name + '-full', still(**angle)
                    yield name + '-gray', still(**angle, gray=True)
                    yield name + '-bare', still(**angle, gray=True, hair=False)
                    yield name + '-reference', still(**angle, reference=True)
    if args.suite in ('g1', 'all'):
        for label, gray in [('gray', True), ('full', False)]:
            face = dict(gray=gray, hair=not gray)
            for yaw in (-90, -45, 0, 45, 90, 180):
                yield f'{label}{yaw:+d}', still(**face, yaw=yaw)
            yield label + '-up', still(**face, pitch=30)
            yield label + '-close', still(**face, view='close')
            yield label + '-close-up', still(**face, view='close', pitch=25)
            yield label + '-turn', motion(3, **face, pose='turn')
        for yaw in (-90, 0, 90, 180):
            yield f'hair{yaw:+d}', still(view='body', yaw=yaw)
            yield f'side-light{yaw:+d}', still(yaw=yaw, light='left')
        yield 'brake', motion(2, pose='brake', stopAt=args.stop_at)
        yield 'brake-side', motion(2, view='body', pose='brake', stopAt=args.stop_at, yaw=-45*args.direction)
        yield 'tilt', motion(3, pose='tilt')
        yield 'tilt-side', motion(3, view='body', pose='tilt', yaw=65)
        gaze = motion(4, view='close')
        for frame in gaze:
            frame['target'] = -math.cos(math.pi * frame['time'] / 2)
        yield 'gaze', gaze
        light = motion(3, view='close')
        for frame in light:
            frame['light'] = ('left', 'neutral', 'right')[min(2, int(frame['time']))]
        yield 'light', light
    if args.suite in ('g2', 'all'):
        for yaw in (0, -90, 90, 180):
            yield f'watch{yaw:+d}', still(view='body', pose='idle', yaw=yaw)
        yield 'watch-close', still(view='face', pose='idle')
        for yaw in (-73, -35, 0, 35, 73):
            for gray in (False, True):
                yield f'abdomen{yaw:+d}-{"gray" if gray else "full"}', still(view='abdomen', yaw=yaw, gray=gray)
        yield 'abdomen-tilt', motion(3, view='abdomen', pose='tilt', yaw=40 * args.direction)
        for view in ('body', 'elbow'):
            for yaw in (0, -90, 90, 180):
                yield f'{view}{yaw:+d}', still(view=view, yaw=yaw)
            for pose in ('raise', 'turn'):
                yield f'{view}-{pose}', motion(3, view=view, pose=pose, yaw=45)
        # 在同一实例上先暂停半秒、再瞬移（由求解器自行清理惯性），最后从头重开。
        pause, shift, restart = (round(t * args.hz) for t in (args.pause_at, 1.15, 2.4))
        sequence = motion(4, view='elbow', pose='turn')
        for i, frame in enumerate(sequence):
            if i >= restart:
                frame.update(time=(i - restart) / args.hz, reset=i == restart)
                if i == restart:
                    frame['dt'] = 0
            elif i >= shift:
                frame.update(x=3 * args.direction)
        sequence[pause + 1:pause + 1] = [dict(sequence[pause], dt=0)] * (args.hz // 2)
        yield 'interrupt', sequence


ENVIRONMENT = """async () => {
    const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const times = [];
    for (let i = 0; i < 13; i++) times.push(await new Promise(requestAnimationFrame));
    return {renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
            viewport: [innerWidth, innerHeight], canvas: [c.width, c.height],
            dpr: devicePixelRatio, rafMs: times, rafHz: 12000/(times[12]-times[0])};
}"""
CAPTURE = """async input => {
    const startMs = performance.now(), result = await study.frame(input);
    const drawMs = performance.now(), canvas = document.querySelector('canvas');
    if (!result || canvas.getContext('webgl2').isContextLost()) throw Error('missing study frame');
    const png = canvas.toDataURL('image/png').split(',')[1];
    return {startMs, drawMs, result, png};
}"""


def record(page, args, info):
    defaults = dict(view='face', hair=True, gray=False, target=0, pose='neutral', light='neutral',
                    yaw=0, pitch=0, seed=args.seed, direction=args.direction, x=0)
    if args.distance is not None:
        defaults['distance'] = args.distance
    cameras = {}
    with (args.out / 'frames.jsonl').open('w') as log:
        for name, frames in clips(args):
            movie = len(frames) > 1
            directory = args.out / name
            if movie:
                directory.mkdir()
            for i, frame in enumerate(frames):
                inputs = defaults | frame
                row = page.evaluate(CAPTURE, inputs)
                if inputs['view'] == 'abdomen':
                    tear = row['result']['tear']
                    if tear['pairs'] != 144 or not 0 <= tear['maxGapMm'] < .1:
                        raise AssertionError(f'{name} 腹部与前襟脱离 {tear}')
                if name.startswith('roots-'):
                    result = row['result']
                    if result.get('reference', False) != inputs.get('reference', False):
                        raise AssertionError(f'{name} 原版与试装对象不符')
                    if inputs.get('reference'):
                        fit = result['fit']
                        expected = {'Body_00_SKIN', 'Face_00_SKIN', 'Hair_00_HAIR', 'HairBack_00_HAIR'}
                        if fit['seamPairs'] != 62 or set(fit['offsetMm']) != expected:
                            raise AssertionError(f'{name} 原版接缝或头顶部件缺失 {fit}')
                        if max(fit['seamMm'], *fit['offsetMm'].values()) > .1:
                            raise AssertionError(f'{name} 头颈或发根偏离原版 {fit}')
                    camera = result['camera']
                    baseline = cameras.setdefault(name.rsplit('-', 1)[0], camera)
                    if math.dist(camera, baseline) > 1e-6:
                        raise AssertionError(f'{name} 仰视对照机位改变')
                png = base64.b64decode(row.pop('png'))
                path = directory / f'{i:04}.png' if movie else directory.with_suffix('.png')
                path.write_bytes(png)
                row.update(run=info['run'], clip=name, frame=i, pts=i / args.hz, input=inputs,
                           sha256=hashlib.sha256(png).hexdigest())
                log.write(json.dumps(row, allow_nan=False) + '\n')
            log.flush()
            if movie:
                subprocess.run(['ffmpeg', '-v', 'error', '-framerate', str(args.hz),
                                '-i', str(directory / '%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
                                '-crf', '13', '-pix_fmt', 'yuv420p', str(directory.with_suffix('.mp4'))],
                               check=True)
            print(name, len(frames), flush=True)


def collect(args):
    info = dict(run=uuid.uuid4().hex, argv=sys.argv, platform=platform.platform(), python=sys.version,
                playwright=version('playwright'), before=snapshot(args.source), assets={}, errors=[])
    if args.suite not in ('single', 'roots'):
        info['ffmpeg'] = subprocess.check_output(['ffmpeg', '-version'], text=True).splitlines()[0]
    errors = info['errors']

    def loaded(request):
        if request.url.startswith(base + '/'):
            response = request.response()
            path = urlsplit(request.url).path
            if response.ok:
                info['assets'][path] = hashlib.sha256(response.body()).hexdigest()
            else:
                errors.append(f'{response.status} {path}')

    try:
        with run_live_server() as base, sync_playwright() as pw, lab_browser(pw) as browser:
            page = browser.new_page(viewport={'width': 1240, 'height': 776}, device_scale_factor=1)
            page.set_default_timeout(90000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('requestfinished', loaded)
            page.on('requestfailed', lambda r: errors.append(f'{r.failure} {urlsplit(r.url).path}'))
            info.update(url=f'{base}/preview/pursuer/?seed={args.seed}', chromium=browser.version)
            page.goto(info['url'])
            page.wait_for_function('!!window.study')
            page.evaluate('study.ready')
            page.mouse.click(620, 388)
            info.update(page.evaluate(ENVIRONMENT))
            record(page, args, info)
            page.close()
        if errors:
            raise AssertionError(errors)
    except Exception as exc:
        errors.append(str(exc))
        raise
    finally:
        info['after'] = snapshot(args.source)
        (args.out / 'manifest.json').write_text(json.dumps(info, ensure_ascii=False, indent=2))
        if info['before'] != info['after']:
            raise RuntimeError('采集期间版本或资产发生变更')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('out', type=Path)
    parser.add_argument('--source', type=Path, default=REPO_ROOT)
    parser.add_argument('--suite', choices=['g1', 'g2', 'roots', 'single', 'all'], default='g1')
    parser.add_argument('--seed', type=int, default=77)
    parser.add_argument('--direction', type=int, choices=[-1, 1], default=1)
    parser.add_argument('--hz', type=int, choices=[20, 24, 30, 60], default=30, help='仿真和回放帧率')
    parser.add_argument('--distance', type=float, help='覆盖镜头默认距离（米）')
    parser.add_argument('--stop-at',type=float,default=.35,help='头部急停时刻，取转速较高的中段')
    parser.add_argument('--pause-at', type=float, default=.65, help='G2 转身后在第几秒暂停')
    one = parser.add_argument_group('仅 --suite single')
    one.add_argument('--view', choices=['face', 'body', 'elbow', 'abdomen', 'close'], default='face')
    one.add_argument('--hair', action=argparse.BooleanOptionalAction, default=True)
    one.add_argument('--gray', action='store_true')
    one.add_argument('--light', choices=['neutral', 'left', 'right'], default='neutral')
    one.add_argument('--target', type=float, default=0)
    one.add_argument('--yaw', type=float, default=0)
    one.add_argument('--pitch', type=float, default=0)
    one.add_argument('--pose', choices=['neutral', 'tilt', 'raise', 'turn', 'idle', 'brake'], default='neutral')
    one.add_argument('--time', type=float, default=0, help='从复位直达该姿势的秒数，不含惯性预热')
    args = parser.parse_args()
    if not .2 <= args.stop_at <= .45:
        parser.error('--stop-at 必须落在快速转身的 0.20 至 0.45 秒')
    if not 0 < args.pause_at <= 1.1:
        parser.error('--pause-at 取值为 (0, 1.1]，留在瞬移之前')
    args.out.mkdir(parents=True, exist_ok=True)
    if any(args.out.iterdir()):
        parser.error('输出目录已有文件，请换用空目录保留旧证据')
    os.environ.pop('MOMO_LIVE_TEST', None)
    os.environ.pop('MOMO_AUDIT_TRACE', None)
    collect(args)


if __name__ == '__main__':
    main()
