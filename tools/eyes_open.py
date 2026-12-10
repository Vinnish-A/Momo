#!/usr/bin/env python3
"""Refine the eye openings in site/js/call-data.js (run from the project root, after tools/eyes.py).

eyes.py traces the drawn iris and the brightest white only, so the shaded white near the lash
line stayed drawn and the real eye read as a sticker. This re-traces each opening out to the lash
line (low-saturation white or iris colour, connected to the old trace), smooths it (opening +
convex hull) and writes poly/box back. The iris centre is kept.
"""
import json, os
import numpy as np, cv2
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'art', 'raw'); DATA = os.path.join(ROOT, 'site', 'js', 'call-data.js')
FR = {'n': 'call_n_up', 'd': 'call_d_up', 'e': 'call_e_up', 'lean': 'call_n_lean', 'rec': 'rec_close'}

def trace(img, e):
    bx, by, bw, bh = e['box']; P = int(max(bw, bh) * .45)
    x0, y0, x1, y1 = bx - P, by - P, bx + bw + P, by + bh + P
    a = np.asarray(img.crop((x0, y0, x1, y1))).astype(np.uint8)
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV).astype(int); H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    ok = ((S_ < 68) & (V_ > 112)) | ((H_ >= 18) & (H_ <= 75) & (S_ > 35) & (V_ > 50))
    m = cv2.morphologyEx((ok * 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    seed = np.zeros(m.shape, np.uint8); cv2.fillPoly(seed, [np.array([[px - x0, py - y0] for px, py in e['poly']], np.int32)], 255)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    keep = set(np.unique(lab[(seed > 0) & (m > 0)])) - {0}
    reg = cv2.bitwise_or(np.isin(lab, list(keep)).astype(np.uint8) * 255, seed)
    reg = cv2.morphologyEx(reg, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    k = max(3, int(bh * .16)) | 1
    reg = cv2.bitwise_or(cv2.morphologyEx(reg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))), seed)
    cs, _ = cv2.findContours(reg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    hull = cv2.convexHull(max(cs, key=cv2.contourArea))
    pl = cv2.approxPolyDP(hull, .004 * cv2.arcLength(hull, True), True)[:, 0, :]
    out = [[int(px + x0), int(py + y0)] for px, py in pl]; xs = [p[0] for p in out]; ys = [p[1] for p in out]
    return out, [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]

src = open(DATA, encoding='utf-8').read(); i0, i1 = src.index('{'), src.rindex('}') + 1
D = json.loads(src[i0:i1])
for t, f in FR.items():
    if t not in D['eyes'] or not os.path.exists(os.path.join(RAW, f + '.png')): continue
    img = Image.open(os.path.join(RAW, f + '.png')).convert('RGB')
    for e in D['eyes'][t]:
        if e.get('refined'): continue
        e['poly'], e['box'] = trace(img, e); e['refined'] = 1
open(DATA, 'w', encoding='utf-8').write(src[:i0] + json.dumps(D, separators=(', ', ': ')) + src[i1:])
print('ok')
