"""Stage the game client only. All paths in the zip are relative to the web root."""
from collections import Counter
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile
import argparse
import json

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'build/momo-client.zip'
WEB_DIRS = {'js', 'img', 'audio', 'data', 'fonts', 'css', 'vendor'}
WEB_FILES = {'index.html', 'CREDITS.md', 'notify-sw.js', 'homepage/index.html', 'play/tongzilou.html'}
MOTION_DIRS = {'assets', 'controllers', 'fixtures', 'horror', 'models', 'motions',
               'orchestration', 'plans', 'skills', 'stage'}
IMAGES = {'breach', 'eye', 'games', 'phone', 'real', 'room', 'scare', 'scene', 'vr'}
TEXT = {'.json', '.css', '.js', '.html', '.txt', '.md', '.svg', '.mjs'}
MEDIA = {'.gif', '.jpg', '.webp', '.png', '.mp3', '.mp4', '.wav', '.woff2', '.vrm', '.glb'}
REQUIRED = WEB_FILES | {'data/vods.json', 'data/profanity.json', 'models/momo-aloof.vrm',
                        'models/momo-wraith.vrm', 'motions/fixtures/eighth/take.mp4',
                        'video/phone/town_rule.mp4', 'motions/models/pursuer/model.js',
                        'motions/models/pursuer/rig/watcher-data.js'} | {
    f'motions/assets/avatar/{name}.png' for name in ('selfie', 'portrait', 'memorial')
}


def tracked(repo, *paths):
    data = check_output(['git', '-C', str(repo), 'ls-files', '-z', '--', *paths])
    for name in data.decode().split('\0'):
        if name:
            yield Path(name)


def sources():
    for p in tracked(ROOT, 'site'):
        rel = p.relative_to('site')
        if rel.as_posix() in {'js/desktop.js', 'js/desktop-platform.js', 'js/desktop-visit.js', 'css/desktop.css', 'css/desktop-platform.css'}:
            continue
        if rel.parts[0] in WEB_DIRS or rel.as_posix() in WEB_FILES:
            if rel.as_posix() != 'js/games/vr/README.md':
                yield rel, ROOT / p

    motions = ROOT / 'Motions'
    for p in tracked(motions, 'site', 'assets/momo-games/img', 'assets/momo-games/video/phone'):
        if p.parts[0] == 'site':
            rel = p.relative_to('site')
            if rel.parts[0] not in MOTION_DIRS and str(rel) not in ('room.js', 'eye-state.js'):
                continue
            if rel.parent == Path('fixtures/platform/clips') and rel.suffix == '.jpg':
                yield Path('platform') / rel.name, motions / p
                continue
            if rel.is_relative_to('fixtures/platform') or rel.as_posix() in ('motions/kitchen_cut.js', 'motions/platform_sing.js', 'motions/platform_race.js', 'motions/platform_asmr.js', 'motions/gunmu_roll.js', 'motions/platform_stare.js'):
                continue
            if rel.as_posix() in ('fixtures/eighth/render.js', 'fixtures/eighth/work00.jpg', 'motions/index.js') or rel.name.startswith('glory_'):
                continue
            # The two VRMs have dedicated /models URLs. Ship each binary once.
            target = rel if rel.suffix == '.vrm' else 'motions' / rel
        else:
            target = p.relative_to('assets/momo-games')
            if target.parts[0] == 'img' and target.parts[1] not in IMAGES:
                raise ValueError(f'Unmapped image folder: {p}')
        yield target, motions / p

    for repo, path in [('Monet', 'assets/vods.json'), ('Mogents', 'mogents/data/profanity.json')]:
        for p in tracked(ROOT / repo, path):
            yield Path('data') / p.name, ROOT / repo / p


def inventory():
    files = {}
    names = set()
    for target, path in sources():
        name = target.as_posix()
        if name.casefold() in names:
            raise ValueError(f'Duplicate client path: {name}')
        if path.is_symlink() or not path.is_file() or path.stat().st_size == 0:
            raise ValueError(f'Invalid asset: {path}')
        if path.suffix.lower() not in TEXT | MEDIA and path.name != 'LICENSE':
            raise ValueError(f'Unexpected file type: {path}')
        files[name] = path
        names.add(name.casefold())
    lines = 'audio/voice/lines/'
    manifest = json.loads(files[lines + 'manifest.json'].read_text(encoding='utf-8'))
    voices = {lines + line['id'] + '.mp3' for line in manifest['lines']}
    missing = (REQUIRED | voices) - files.keys()
    if missing:
        raise ValueError(f'Missing game assets: {sorted(missing)}')
    return files


def build(files):
    OUTPUT.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT.parent) as temp:
        draft = Path(temp) / OUTPUT.name
        with ZipFile(draft, 'w') as bundle:
            for name, path in sorted(files.items()):
                bundle.write(path, name, ZIP_DEFLATED if path.suffix in TEXT else ZIP_STORED)
        with ZipFile(draft) as bundle:
            bad = bundle.testzip()
            if bad:
                raise ValueError(f'Corrupt archive entry: {bad}')
        draft.replace(OUTPUT)
    print(f'{OUTPUT.relative_to(ROOT)}  {OUTPUT.stat().st_size / 2**20:.1f} MiB')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='check inputs without writing a zip')
    args = parser.parse_args()
    files = inventory()
    sizes = Counter()
    for name, path in files.items():
        sizes[name.split('/')[0]] += path.stat().st_size
    for folder, size in sizes.most_common():
        print(f'{folder:22} {size/2**20:7.1f} MiB')
    print(f'{len(files)} files, {sum(sizes.values())/2**20:.1f} MiB')
    if not args.check:
        build(files)
