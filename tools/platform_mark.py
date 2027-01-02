"""用同一份气泡矢量图生成 Windows 多尺寸图标和剧情帧。"""
from base64 import b64encode, b64decode
from pathlib import Path
from struct import pack

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZES = (16, 20, 24, 32, 40, 48, 64, 96, 128, 256)
MARKS = ('normal', 'left', 'right', 'blink', 'iris', 'closed')
DESKTOP = ('normal', 'right', 'left', 'iris', 'near')


def render(public, icon):
    svg = (ROOT/'site/platform/mark.svg').read_text()
    iris = b64encode((public/'img/eye/iris_real.png').read_bytes()).decode()
    dest = public/'platform/mark'
    dest.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        frames = page.evaluate("""async ([svg, iris, keys, sizes, desktop]) => {
          const output = {};
          for (const key of keys) {
            const image = new Image();
            const source = svg.replace('class="normal"', 'class="'+key+'"')
              .replace('iris_real.png', (key==='iris'||key==='near') ? iris : '');
            image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
            await image.decode();
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            for (const size of desktop.includes(key) ? sizes : [256]) {
              canvas.width = canvas.height = size;
              ctx.drawImage(image, 0, 0, size, size);
              output[key+size] = canvas.toDataURL().split(',')[1];
            }
          }
          return output;
        }""", [svg, 'data:image/png;base64,'+iris, list(dict.fromkeys(MARKS+DESKTOP)), SIZES, DESKTOP])
        browser.close()
    for key in MARKS:
        (dest/(key+'.png')).write_bytes(b64decode(frames[key+'256']))
    for key in DESKTOP:
        (dest/(key+'.ico')).write_bytes(ico(frames,key))
    icon.write_bytes((dest/'normal.ico').read_bytes())


def ico(frames, key):
    # ICO 的每个目录项指向对应尺寸的 PNG，宽高字节 0 表示 256。
    directory = bytearray(pack('<HHH', 0, 1, len(SIZES)))
    pixels = bytearray()
    offset = 6 + 16 * len(SIZES)
    for size in SIZES:
        data = b64decode(frames[key+str(size)])
        directory.extend(pack('<BBBBHHII', size%256, size%256, 0, 0, 1, 32, len(data), offset+len(pixels)))
        pixels.extend(data)
    return directory + pixels
