"""Build the Windows 寞寞 client without replacing the standalone five-room prototype."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import argparse
import platform_covers
import platform_mark
import shutil
import subprocess
import package_client as client

ROOT = client.ROOT
BUILD = ROOT / 'build'
OUT = BUILD / 'Momo-win-x64'
APP = OUT / 'resources/app'
SHELL = ROOT / 'tools/desktop'
COVERS = APP / 'public/platform'
DESKTOP = ('js/desktop-platform.js','css/desktop-platform.css','js/desktop.js',
           'css/desktop.css','js/desktop-visit.js','platform/brand.js','platform/catalog.html','platform/catalog.js',
           'platform/history.js','platform/profiles.js','platform/profiles.css','platform/window-effects.js',
           'platform/eviction.js','platform/directory.js','platform/stare.js','platform/extras.js')


def runtime(electron):
    if electron:
        with ZipFile(electron) as archive:
            archive.extractall(OUT)
        (OUT / 'electron.exe').replace(OUT / 'Momo.exe')
    if not (OUT / 'Momo.exe').is_file():
        raise FileNotFoundError('Pass --electron for the first build')


def stage(app, quick):
    public = app/'public'
    files = client.inventory()
    # Only ship the production room and the catalog assets that it actually imports.
    for name in ('feed.js','rooms.js','main.css','sound.js'):
        files['platform/'+name] = ROOT/'site/platform'/name
    files['avatar.png'] = files['motions/assets/avatar/selfie.png']
    for path in (ROOT/'Motions/site/fixtures/platform').iterdir():
        if path.suffix in ('.js','.mp3','.glb'):
            files['motions/fixtures/platform/'+path.name] = path
    for name in ('kitchen_cut.js','platform_sing.js','platform_race.js','platform_asmr.js','gunmu_roll.js','platform_stare.js'):
        files['motions/motions/'+name] = ROOT/'Motions/site/motions'/name
    files['data/quiet_viewers.json']=ROOT/'Monet/scripts/momo/quiet_viewers.json'
    files['data/quiet_profiles.json']=ROOT/'Monet/scripts/momo/quiet_profiles.json'
    files['js/history-chat.js']=ROOT/'Mogents/mogents/history_chat.js'
    files['js/history-scene.js']=ROOT/'Monet/scripts/momo/history.js'
    files['js/close-lines.js']=ROOT/'Monet/scripts/momo/close_chat.js'
    files['js/close-chat.js']=ROOT/'Mogents/mogents/close_chat.js'
    for clip in (ROOT/'Motions/site/fixtures/platform/clips').iterdir():
        if clip.suffix in ('.jpg','.webm'):
            files['platform/'+clip.name]=clip
    for name in DESKTOP:
        files[name] = ROOT/'site'/name
    for name,src in files.items():
        path = public/name
        path.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,path)
    platform_mark.render(public, BUILD/'Momo.ico')
    catalog = public/'platform/catalog.html'
    mark = (ROOT/'site/platform/mark.svg').read_text().replace('iris_real.png','/img/eye/iris_real.png')
    catalog.write_text(catalog.read_text().replace('<!-- platform-mark -->',mark))
    if not quick:
        platform_covers.covers(public,watching=True)
    covers=[name+suffix for name in (*platform_covers.ROOMS,'watching') for suffix in ('','-twilight','-night')]
    for room in (*covers,'vacant','gaze-momo'):
        name = room+'.jpg'
        if quick:
            shutil.copyfile(COVERS/name, public/'platform'/name)
        else:
            (public/name).rename(public/'platform'/name)
    html = public/'index.html'
    content = html.read_text().replace('<title>寞寞自习 · 直播中</title>', '<title>寞寞</title>')
    content = content.replace('<html lang="zh-CN">','<html lang="zh-CN" data-nm-loading>')
    content = content.replace('type="image/svg+xml" href="./img/ui/favicon.svg"',
                              'type="image/png" href="./platform/mark/normal.png"')
    content = content.replace('</head>', '''<link rel="stylesheet" href="./css/desktop-platform.css">
<link rel="stylesheet" href="./css/desktop.css">
<link rel="stylesheet" href="./platform/profiles.css">
</head>''').replace('</body>', '''<script src="./js/history-scene.js"></script>
<script src="./js/history-chat.js"></script>
<script src="./platform/brand.js"></script>
<script src="./js/desktop-platform.js"></script>
<script src="./js/close-lines.js"></script>
<script src="./js/close-chat.js"></script>
<script src="./js/desktop-visit.js"></script>
<script src="./platform/profiles.js"></script>
<script src="./js/desktop.js"></script>
<script src="./platform/window-effects.js"></script>
</body>''')
    assert 'src="./js/desktop.js"' in content
    html.write_text(content)
    for src in SHELL.iterdir():
        if src.suffix in ('.cjs','.ps1') or src.name=='package.json':
            shutil.copyfile(src,app/src.name)
    for name in ('main.cjs','package.json','preload.cjs'):
        if not (app/name).is_file():
            raise FileNotFoundError(name)
    print('寞寞',len(files),'resources',OUT/'Momo.exe',flush=True)


def bundle():
    with TemporaryDirectory(dir=BUILD) as folder:
        path=Path(folder)/'Momo-Windows-x64.zip'
        with ZipFile(path,'w',compresslevel=3) as z:
            for p in sorted(OUT.rglob('*')):
                if p.is_file():
                    mode = ZIP_STORED if p.suffix in client.MEDIA else ZIP_DEFLATED
                    z.write(p,p.relative_to(BUILD),mode)
        with ZipFile(path) as z:
            if bad:=z.testzip():
                raise ValueError(bad)
        path.replace(BUILD/path.name)
        print(BUILD/path.name)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--electron',type=Path,help='Electron 45 Windows x64 zip')
    parser.add_argument('--quick',action='store_true',help='reuse covers from the previous Momo build')
    parser.add_argument('--zip',action='store_true')
    parser.add_argument('--rcedit',type=Path,help='rcedit-x64.exe for a fresh Windows runtime')
    args=parser.parse_args()
    APP.parent.mkdir(parents=True,exist_ok=True)
    runtime(args.electron)
    with TemporaryDirectory(dir=BUILD) as tmp:
        draft=Path(tmp)/'app'
        stage(draft,args.quick)
        if args.rcedit:
            subprocess.run([args.rcedit.resolve(), 'Momo.exe', '--set-icon', '../Momo.ico',
                            '--set-version-string', 'ProductName', '寞寞',
                            '--set-version-string', 'FileDescription', '寞寞',
                            '--set-version-string', 'OriginalFilename', 'Momo.exe',
                            '--set-version-string', 'InternalName', 'Momo'], cwd=OUT,check=True)
        if APP.exists():
            APP.rename(Path(tmp)/'previous')
        draft.rename(APP)
    if args.zip:
        bundle()
