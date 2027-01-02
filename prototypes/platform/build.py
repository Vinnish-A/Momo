"""Build offline Electron resources. Only collect runtime sources and in-frame assets."""
from pathlib import Path
import argparse, re, shutil, sys, zipfile
from tempfile import TemporaryDirectory

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
ART=ROOT/'Motions/site'
SITE=ROOT/'site'
OUTPUT=ROOT/'build/Platform-win-x64'
sys.path.insert(0,str(ROOT/'tools'))
from platform_covers import ROOMS, covers

def grab(app):
    public=app/'public'
    def copy(src,dest):
        target=public/dest
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src,target)
    for name in ('main.cjs','package.json'):
        shutil.copyfile(HERE/name,app/name)
    copy(ART/'assets/avatar/selfie.png','avatar.png')
    copy(ART/'models/momo-aloof.vrm','models/momo-aloof.vrm')
    copy(ART.parent/'assets/momo-games/img/room/room.json','img/room/room.json')
    for phase in ('afternoon','twilight','night'):
        src='img/room/room_'+phase+'.jpg'
        copy(ART.parent/'assets/momo-games'/src,src)
    pbr=ART.parent/'assets/momo-games/img/games/pbr'
    for texture in [pbr/'CREDITS.md',*pbr.glob('wood_table_worn_*.jpg'),*pbr.glob('old_wood_floor_*.jpg'),*pbr.glob('painted_plaster_wall_*.jpg')]:
        copy(texture,'img/games/pbr/'+texture.name)
    copy(SITE/'CREDITS.md','CREDITS.md')
    shutil.copytree(SITE/'vendor',public/'vendor')
    for name in ('feed.js','rooms.js','extras.js','main.css','sound.js'):
        copy(SITE/'platform'/name,'platform/'+name)
    for p in HERE.iterdir():
        if p.suffix in ('.js','.css','.html'):copy(p,'platform/'+p.name)
    # The prototype runs offline, keep the live director's greeting predicate verbatim.
    director=(SITE/'js/director.js').read_text()
    greeting=director[director.index('function isZaima(text)'):director.index('  D.isZaima =')]
    (public/'platform/greeting.js').write_text('export '+greeting)
    for folder in ('js/stage','js/character-model.js'):
        src=SITE/folder
        if src.is_dir():shutil.copytree(src,public/folder)
        else:copy(src,folder)
    # The live motion registry loads its own dependencies via static ES imports.
    seen=set()
    def collect(path):
        if path in seen:return
        seen.add(path)
        src=ART/path
        copy(src,'motions/'+path)
        for name in re.findall(r"""(?:from\s*|import\s*)['"]([./][^'"]+\.js)['"]""",src.read_text()):
            other=(ART/name.removeprefix('/motions/') if name.startswith('/') else src.parent/name)
            collect(other.resolve().relative_to(ART).as_posix())
    for p in (ART/'fixtures/platform').glob('*.js'):collect('fixtures/platform/'+p.name)
    for folder in ('js/stage','platform'):
        for p in (public/folder).glob('*.js'):
            for m in re.findall(r"""['"]/motions/([^'"]+\.js)['"]""",p.read_text()):collect(m)
    for name in ('humming.mp3','gunmu-log.glb'):
        copy(ART/'fixtures/platform'/name,'motions/fixtures/platform/'+name)
    for name in re.findall(r"""['"](/audio/[^'"]+\.mp3)['"]""",(SITE/'platform/sound.js').read_text()):
        copy(SITE/name[1:],name[1:])

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--electron',type=Path,help='Electron Windows x64 zip')
    parser.add_argument('--quick',action='store_true',help='Keep previously rendered covers')
    args=parser.parse_args()
    if args.electron:
        with zipfile.ZipFile(args.electron) as z:z.extractall(OUTPUT)
        (OUTPUT/'electron.exe').replace(OUTPUT/'MomoLive.exe')
    dest=OUTPUT/'resources/app'
    if not (OUTPUT/'MomoLive.exe').is_file():parser.error('pass --electron for the first build')
    with TemporaryDirectory(dir=OUTPUT.parent) as folder:
        app=Path(folder)/'app'
        app.mkdir()
        grab(app)
        if args.quick:
            for room in ROOMS:shutil.copyfile(dest/'public'/(room+'.jpg'),app/'public'/(room+'.jpg'))
        else:covers(app/'public')
        if dest.exists():shutil.rmtree(dest)
        app.rename(dest)
    print(OUTPUT/'MomoLive.exe')
