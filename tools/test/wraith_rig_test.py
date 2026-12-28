"""G0 00/01. Rebuild a sealed copy of the baseline. No live game or network."""
import argparse
import hashlib
import io
import json
import os
import platform
import subprocess
import sys
import tarfile
import tempfile
from importlib.metadata import version
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from gpu import launch


ROOT = Path(__file__).resolve().parents[2]
BASE = "04718208d1d2da3e1da17f276108984d43545090"
REFS = 'tools/playtest/reports/20261226-room/frames/'
VRM = 'site/models/momo-aloof.vrm'
WATCHER = 'site/models/wraith-v2/watcher-data.js'
SCRIPT = Path(__file__).with_name("wraith_rig.js")
HTML = b"""<!doctype html><meta charset=utf-8>
<script type="importmap">{"imports":{"three":"/vendor/three/three.module.js",
"three/addons/":"/vendor/three/addons/","@pixiv/three-vrm":"/vendor/three-vrm/three-vrm.module.js"}}</script>
<style>body{margin:0}</style>"""


def git(repo, *args):
    return subprocess.check_output(['git', '-C', ROOT / repo, *args])


def archive(repo, commit, paths):
    data = git(repo, 'archive', commit, *paths)
    with tarfile.open(fileobj=io.BytesIO(data)) as files:
        return {item.name: files.extractfile(item).read() for item in files if item.isfile()}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def snapshot():
    return {
        'momo': git('.', 'rev-parse', 'HEAD').decode().strip(),
        'pointer': git('.', 'rev-parse', 'HEAD:Motions').decode().strip(),
        'motions': git('Motions', 'rev-parse', 'HEAD').decode().strip(),
        'worktree': {repo: git(repo, 'status', '--short', '--', *paths).decode().splitlines()
                     for repo, paths in [
                         ('.', ['tools/test/wraith_rig*', 'tools/test/gpu.py',
                                'site/js/games/vr/tongzilou-wraith.js', 'site/js/character-model.js']),
                         ('Motions', [VRM, WATCHER, 'site/models/wraith-v2', 'site/motions/wraith*.js'])]},
        'sha256': {path: sha((ROOT / path).read_bytes()) for path in [
            'Motions/' + VRM, 'Motions/' + WATCHER, 'tools/test/gpu.py',
            'tools/test/wraith_rig.js', 'tools/test/wraith_rig_test.py']},
    }


def collect(out):
    start = snapshot()
    pointer = git('.', 'rev-parse', BASE + ':Motions').decode().strip()
    main = archive('.', BASE, ['site/vendor/three', 'site/vendor/three-vrm',
                              'site/js/character-model.js', 'site/js/games/vr/tongzilou-wraith.js',
                              REFS + 'seat.jpg', REFS + 'stretch-pen.jpg'])
    source = archive('Motions', pointer, [VRM, 'site/models/wraith-v2', 'site/motions/wraith*.js'])
    files = {'/' + k[5:]: v for k, v in main.items() if k.startswith('site/')}
    files.update({'/motions/' + k[5:]: v for k, v in source.items() if k != VRM})
    files.update({'/': HTML, '/models/momo-aloof.vrm': source[VRM], '/rig.js': SCRIPT.read_bytes()})
    for name in ('seat.jpg', 'stretch-pen.jpg'):
        (out / name).write_bytes(main[REFS + name])

    used, errors = {}, []
    def intercept(route):
        url = urlparse(route.request.url)
        if url.netloc != '127.0.0.1' or url.path not in files:
            errors.append('Unexpected request ' + url.path)
            route.abort()
            return
        data = files[url.path]
        used[url.path] = sha(data)
        mime = {'': 'text/html', '.js': 'text/javascript', '.vrm': 'model/gltf-binary',
                '.jpg': 'image/jpeg', '.png': 'image/png'}[Path(url.path).suffix]
        route.fulfill(body=data, content_type=mime)

    evidence = {'base': BASE, 'motions': pointer, 'start': start, 'requestedSHA256': used,
                'environment': [platform.platform(), sys.version, version('playwright')], 'errors': errors}
    try:
        with sync_playwright() as pw:
            browser = launch(pw)
            evidence['browser'] = browser.version
            page = browser.new_page(viewport={'width': 1240, 'height': 776}, device_scale_factor=1)
            page.route('**/*', intercept)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.goto('http://127.0.0.1/')
            result = page.evaluate("async () => (await import('/rig.js')).probe()")
            (out / 'binding.json').write_text(json.dumps(result, indent=2, allow_nan=False))
            print(json.dumps(result['measurements'], indent=2), flush=True)
            for name in result['shots']:
                page.evaluate('(name) => window.renderShot(name)', name)
                page.screenshot(path=out / (name + '.png'))
            browser.close()
        if (out / 'front.png').read_bytes() != (out / 'reset.png').read_bytes():
            errors.append('Reset frame differs from bind frame')
        errors.extend(result['failures'])
        for path in (VRM, WATCHER):
            if start['sha256']['Motions/' + path] != sha(source[path]):
                errors.append(f'{path} differs from baseline')
        if errors:
            raise AssertionError(errors)
    finally:
        evidence['end'] = snapshot()
        (out / 'manifest.json').write_text(json.dumps(evidence, indent=2, ensure_ascii=False))
        if start != evidence['end']:
            raise RuntimeError('Workspace changed during capture, repeat in a clean copy')
    print('G0 rig checks OK', out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    output = parser.parse_args().out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as state:
        os.environ['MOMO_STATE'] = state
        collect(output)
