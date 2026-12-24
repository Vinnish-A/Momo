"""凡是拍到她房间的静图，都用现在的房间和现在的她重拍：回放和首页缩略图、找不同、图鉴大图、分享页壁纸。
python3 -B tools/test/thumbs.py [名字…]；名字也可以是 diff、diff_afternoon、dex"""
import base64, io, json, math, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from frontend_acceptance_test import run_live_server
ROOT = Path(__file__).resolve().parents[2]
OUT, ART = ROOT / 'site/img/thumbs', ROOT / 'Motions/assets/momo-games/img'
SHOTS = {
  'd1030': dict(lighting='night', pose='write', t=3.0),
  'd1029': dict(lighting='night', pose='tick_todo', t=1.6, expr='soft_smile', w=0.22),
  'd1024': dict(lighting='dusk', pose='underline', t=1.8),
  'd1019': dict(lighting='night', pose='chin_rest', t=3.5),
  'd1000': dict(lighting='night', pose='small_laugh', t=0.9, expr='soft_smile', w=0.3),
  'd0869': dict(lighting='day', pose='look_window', t=2.0),
  'd0868': dict(lighting='night', pose='think_pen_chin', t=2.5),
  'd0671': dict(lighting='dusk', pose='sip', t=2.6),
  'd0656': dict(lighting='night', pose='read_monitor', t=2.5),
  'd0655': dict(lighting='night', pose='write_fast', t=2.0),
  'd0413': dict(lighting='day', pose='write', t=5.0),
  'd0412': dict(lighting='night', pose='write_think', t=2.2),
  'd0001': dict(lighting='night', pose='write', t=1.2, empty=True),
  'extra': dict(lighting='night', pose='type_long', t=3.0, gaze='monitor'),
  'afterleft': dict(lighting='night', pose='glance_camera', t=1.4, gaze='camera'),
  'd1032': dict(lighting='night', pose='write', t=7.0),
  'd1032_day': dict(lighting='day', pose='write', t=7.0),
  'extra_day': dict(lighting='day', pose='type_long', t=3.0, gaze='monitor'),
  'afterleft_day': dict(lighting='day', pose='glance_camera', t=1.4, gaze='camera'),
  'desync_27_sip': dict(lighting='twilight', pose='sip', t=2.6, gaze='camera'),
  'desync_27_stare': dict(lighting='twilight', pose='glance_camera', t=1.4, gaze='camera'),
  'home_pano_night': dict(lighting='night', pose='write', t=5.0, size=(1280, 720)),
  'home_pano_afternoon': dict(lighting='afternoon', pose='write', t=5.0, size=(1280, 720)),
}


def clock(im, day):
    """墙上的钟：只画表盘，指针由 diff.js 画（位置在 games.json）"""
    k = 4; r = int(.027 * im.width * k); c = Image.new('RGBA', (r * 2 + 8 * k, r * 2 + 8 * k)); d = ImageDraw.Draw(c); m = r + 4 * k
    face, rim, tick = ((206, 203, 197), (52, 55, 62), (70, 72, 78)) if day else ((104, 101, 102), (22, 23, 28), (30, 31, 36))
    d.ellipse([m - r, m - r, m + r, m + r], fill=rim); q = r * .88; d.ellipse([m - q, m - q, m + q, m + q], fill=face)
    for i in range(12):
        a = i * math.pi / 6; x, y = math.sin(a), -math.cos(a); l = .7 if i % 3 == 0 else .77
        d.line([m + x * q * l, m + y * q * l, m + x * q * .88, m + y * q * .88], fill=tick, width=int((5 if i % 3 == 0 else 3) * k * .6))
    c = c.resize((c.width // k, c.height // k), Image.LANCZOS); x, y = int(.8125 * im.width - c.width / 2), int(.3194 * im.height - c.height / 2)
    sh = Image.new('RGBA', im.size); sh.paste((0, 0, 0, 150), (x + 3, y + 6), c.getchannel('A')); im = im.convert('RGBA')
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6))); im.alpha_composite(c, (x, y)); return im.convert('RGB')


def dex():
    room = ART / 'room'; J = json.loads((room / 'creep/creep.json').read_text())['night']['figs']
    def put(base, k):
        im = Image.open(room / base).convert('RGBA'); f = Image.open(room / 'creep' / J[k]['file']).convert('RGBA'); im.alpha_composite(f, tuple(J[k]['rect'][:2])); return im.convert('RGB')
    d = ROOT / 'site/img/dex'
    put('creep/room_night_c1.jpg', 'curtain').crop((330, 0, 830, 520)).save(d / 'full_curtain.jpg', quality=88)
    put('room_night.jpg', 'corner').crop((0, 60, 640, 960)).save(d / 'full_fig_corner.jpg', quality=88)
    Image.open(room / 'creep/room_night_c5.jpg').crop((130, 110, 730, 550)).save(d / 'full_fig_window.jpg', quality=88)
    for k, src, box in (('t_curtain', d / 'full_curtain.jpg', (60, 60, 480, 354)), ('t_fig_corner', d / 'full_fig_corner.jpg', (0, 0, 600, 420)), ('t_fig_window', d / 'full_fig_window.jpg', (50, 60, 580, 431)), ('t_door', room / 'room_night_door.jpg', (640, 40, 1540, 670))):
        size = Image.open(d / f'{k}.jpg').size; Image.open(src).crop(box).resize(size, Image.LANCZOS).save(d / f'{k}.jpg', quality=86)
    # 分享页壁纸：关了灯的房间，窗外站着人
    im = ImageEnhance.Brightness(Image.open(room / 'room_night_out.jpg')).enhance(.62).convert('RGBA'); f = Image.open(room / 'creep/fig_corner_night.png')
    lay = Image.new('RGBA', im.size)
    f = ImageEnhance.Brightness(f).enhance(.5)
    for x, h in ((36, 340), (150, 300)):
        g = f.crop((0, 0, f.width, 480)); g = g.resize((int(g.width * h / g.height), h), Image.LANCZOS); lay.alpha_composite(g, (x, 504 - h))
    pane = Image.new('L', im.size); ImageDraw.Draw(pane).polygon([(0, 108), (255, 108), (276, 504), (14, 504)], fill=215)
    lay.putalpha(Image.composite(lay.getchannel('A'), Image.new('L', im.size), pane.point(lambda v: 255 if v else 0))); im.alpha_composite(lay)
    im.convert('RGB').save(ROOT / 'site/img/lib/share_wallpaper.jpg', quality=88)


only = sys.argv[1:]
if not only or 'dex' in only: dex()
with run_live_server() as base, sync_playwright() as pw:
    b = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900}); pg.set_default_timeout(120000)
    pg.goto(base + '/dev/render.html?size=1920x1080&lighting=night'); pg.wait_for_function('window.READY === true')
    for k, s in SHOTS.items():
        if only and k not in only: continue
        s = dict(s); w, h = s.pop('size', (640, 360))
        if s.pop('empty', None): url = pg.evaluate("(p) => window.snap(p).then(() => STAGE.snapshot({ width: 1920, height: 1080, hideHer: true }))", s)
        else: url = pg.evaluate('(p) => window.snap(p)', s)
        Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGB').resize((w, h), Image.LANCZOS).save(OUT / f'{k}.jpg', quality=86)
        print('ok', k, flush=True)
    for L in ('night', 'afternoon', 'day'):
        if only and not {'diff', 'diff_' + L} & set(only): continue
        def shot(js): return Image.open(io.BytesIO(base64.b64decode(pg.evaluate(js, L).split(',', 1)[1]))).convert('RGB').resize((1600, 900), Image.LANCZOS)
        D = ART / 'games'; big = '{ width: 1920, height: 1080'
        clock(shot("async (L) => { await STAGE.setPlate(null); return window.snap({ lighting: L, pose: 'write', t: 5 }) }"), L != 'night').save(D / f'diff_A_{L}.jpg', quality=88)
        clock(shot("async (L) => { await STAGE.setPlate('img/room/creep/room_' + L + '_c1.jpg'); await window.snap({ lighting: L, pose: 'write', t: 5 }); return STAGE.snapshot(" + big + ", hideHer: true, cup: false }) }"), L != 'night').save(D / f'diff_B_{L}.jpg', quality=88)
        clock(shot("async (L) => { await window.snap({ lighting: L, pose: 'glance_camera', t: 1.4, gaze: 'camera' }); return STAGE.snapshot(" + big + ", cup: false }) }"), L != 'night').save(D / f'diff_Bher_{L}.jpg', quality=88)
        shot("async (L) => { await STAGE.setPlate(null); return window.snap({ lighting: L, pose: 'glance_camera', t: 1.4, gaze: 'camera', shot: 'close' }) }").save(D / f'face_{L}.jpg', quality=88)
        print('ok diff', L, flush=True)
    errs = pg.evaluate('window.ERRS'); b.close()
    assert not errs, errs
