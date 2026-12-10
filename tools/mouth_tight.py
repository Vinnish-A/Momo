#!/usr/bin/env python3
"""Rebuild the day-frame real-mouth patch (site/img/call/d_mouth.png) tight on the lips (run from the project root, after tools/eyes.py).

eyes.py centred the patch on every pixel the edit changed, which pulled it left onto the cheek, and kept a wide
ellipse of photographic skin, lighter and smoother than her drawn face: it read as a patch. Here the box is
centred on the lips themselves, the edit's colours are matched to her drawn skin, and only the lips and teeth
(with a few pixels of soft edge) are kept. Everywhere else her own drawn skin shows.
"""
import json, os
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'art', 'raw'); OUT = os.path.join(ROOT, 'site', 'img', 'call'); DATA = os.path.join(ROOT, 'site', 'js', 'call-data.js')
LIPS = {'d': (728, 477, 848, 531)}          # the photographed lips in the day frame, measured by eye: x0, y0, x1, y1
A = Image.open(os.path.join(RAW, 'call_d.png')).convert('RGB')
B = Image.open(os.path.join(RAW, 'call_d_teeth.png')).convert('RGB').resize(A.size, Image.LANCZOS)
ga = cv2.cvtColor(np.asarray(A.crop((300, 100, 1236, 380))), cv2.COLOR_RGB2GRAY).astype(np.float32)
gb = cv2.cvtColor(np.asarray(B.crop((300, 100, 1236, 380))), cv2.COLOR_RGB2GRAY).astype(np.float32)
(dx, dy), _ = cv2.phaseCorrelate(ga, gb)
if abs(dx) > 1.5 or abs(dy) > 1.5: B = B.transform(B.size, Image.AFFINE, (1, 0, dx, 0, 1, dy), Image.BICUBIC)
x0, y0, x1, y1 = LIPS['d']; pad = 14
box = [x0 - pad, y0 - pad, x1 + pad, y1 + pad]
pa = np.asarray(A.crop(box)).astype(np.float32); pb = np.asarray(B.crop(box)).astype(np.float32)
ph, pw = pb.shape[:2]; yy, xx = np.mgrid[0:ph, 0:pw]
cx, cy, rx, ry = pw / 2, ph / 2, (x1 - x0) / 2, (y1 - y0) / 2
r2 = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
ring = (r2 > 1.15) & (r2 < 1.9)
skinA, skinB = np.median(pa[ring], 0), np.median(pb[ring], 0)
pb = skinA + (pb - skinB)                                   # her drawn skin tone, the edit's lips and teeth
m = Image.new('L', (pw, ph), 0); ImageDraw.Draw(m).ellipse((cx - rx - 2, cy - ry - 2, cx + rx + 2, cy + ry + 2), fill=255)
m = m.filter(ImageFilter.GaussianBlur(4))
rgba = Image.fromarray(pb.clip(0, 255).astype(np.uint8)).convert('RGBA'); rgba.putalpha(m)
rgba.save(os.path.join(OUT, 'd_mouth.png'), optimize=True)
src = open(DATA, encoding='utf-8').read(); i0, i1 = src.index('{'), src.rindex('}') + 1
D = json.loads(src[i0:i1]); D['mouthPatch']['d'] = box
open(DATA, 'w', encoding='utf-8').write(src[:i0] + json.dumps(D, separators=(', ', ': ')) + src[i1:])
print('d mouth box', box, 'offset', round(dx, 2), round(dy, 2))
