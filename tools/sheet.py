import sys
from PIL import Image, ImageDraw
# usage: sheet.py out.jpg cols cellw file...
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = []
for f in fs:
    im = Image.open(f).convert('RGB'); im.thumbnail((cw, cw)); ims.append((f, im))
rows = (len(ims) + cols - 1) // cols
ch = max(im.height for _, im in ims) + 18
S = Image.new('RGB', (cols * cw, rows * ch), 'white'); d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(ims):
    x, y = (i % cols) * cw, (i // cols) * ch
    S.paste(im, (x + (cw - im.width) // 2, y)); d.text((x + 4, y + ch - 15), f.split('/')[-1], fill='black')
S.save(out, quality=86)
