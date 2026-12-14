import asyncio, base64, io, json, sys
from playwright.async_api import async_playwright
from PIL import Image
import os
OUT = os.environ.get('THUMB_OUT', os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')), 'v5/site/img/thumbs/'))
SHOTS = {
  'd1030': dict(lighting='night', pose='write', t=3.0),
  'd1029': dict(lighting='night', pose='tick_todo', t=1.6, expr='soft_smile', w=0.22),
  'd1024': dict(lighting='dusk', pose='underline', t=1.8),
  'd1019': dict(lighting='night', pose='chin_rest', t=3.5),
  'd1001': dict(lighting='night', pose='small_laugh', t=0.9, expr='soft_smile', w=0.3),
  'd0869': dict(lighting='day', pose='look_window', t=2.0),
  'd0868': dict(lighting='night', pose='think_pen_chin', t=2.5),
  'd0671': dict(lighting='dusk', pose='sip', t=2.6),
  'd0656': dict(lighting='night', pose='read_monitor', t=2.5),
  'd0655': dict(lighting='night', pose='write_fast', t=2.0),
  'd0413': dict(lighting='day', pose='write', t=5.0),
  'd0412': dict(lighting='night', pose='write_think', t=2.2),
  'd0001': dict(lighting='night', pose='write', t=1.2),
  'extra': dict(lighting='night', pose='type_long', t=3.0, gaze='monitor'),
  'afterleft': dict(lighting='night', pose='glance_camera', t=1.4, gaze='camera'),
  'd1032': dict(lighting='night', pose='write', t=7.0),
}
only = sys.argv[1:]
if os.environ.get('THUMB_SPEC'): SHOTS = json.load(open(os.environ['THUMB_SPEC'])); only = []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 1400, 'height': 900})
        await pg.goto('http://127.0.0.1:8970/dev/render.html?size=1280x720&lighting=night')
        await pg.wait_for_function('window.READY === true', timeout=90000)
        for k, s in SHOTS.items():
            if only and k not in only: continue
            url = await pg.evaluate('(p) => window.snap(p)', s)
            im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGB')
            im.resize((640, 360), Image.LANCZOS).save(OUT + k + '.jpg', quality=84)
            print('ok', k)
        print('errors', await pg.evaluate('window.ERRS'))
        await b.close()
asyncio.run(main())
