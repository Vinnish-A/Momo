#!/usr/bin/env python3
"""Y.'s portrait after her eyes were taken: paint the eyes out of st_y.png with her own flat skin tone.
The image model keeps hiding the blank under her fringe, so this is done by hand. Run from the project root.
Writes art/raw/st_y_gone3.png."""
import os
import numpy as np
from PIL import Image, ImageFilter
RAW = os.path.join(os.path.dirname(__file__), '..', 'art', 'raw')
im = np.asarray(Image.open(os.path.join(RAW, 'st_y.png')).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
yy, xx = np.mgrid[0:H, 0:W]
r, g, b = im[..., 0], im[..., 1], im[..., 2]
hair = (b > r - 6) & (b > g + 8) & (im.mean(2) < 150)          # her purple-black hair: leave every strand
out = im.copy()
# each eye: centre and radii, in the 1024 px source (her left eye is on the viewer's left)
for cx, cy, rx, ry in ((410, 400, 64, 46), (622, 349, 66, 46)):
    ell = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
    # the skin just below the eye is the colour to paint with
    ring = (((xx - cx) / (rx * 1.35)) ** 2 + ((yy - cy - ry * .9) / (ry * .6)) ** 2 <= 1) & ~ell & ~hair & (im.mean(2) > 190)
    skin = np.median(im[ring], axis=0)
    # small dark fragments inside the eye (lash ends) are not hair strands: paint those too
    import cv2
    big = (((xx - cx) / (rx * 1.15)) ** 2 + ((yy - cy) / (ry * 1.15)) ** 2 <= 1)
    hm = (hair & big).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(hm, connectivity=8)
    frag = np.zeros_like(hm, bool)
    for k in range(1, n):
        x0, y0, w, h, area = st[k]
        touches = x0 <= cx - rx * 1.1 or x0 + w >= cx + rx * 1.1 or y0 <= cy - ry * 1.1   # strands run in from outside
        if area < 220 and not touches: frag |= lab == k
    m = (ell & ~hair) | (frag & big)
    out[m] = skin
mask = Image.fromarray(((np.abs(out - im).sum(2) > 0) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
a = np.asarray(mask).astype(np.float32)[..., None] / 255
res = im * (1 - a) + out * a
Image.fromarray(res.clip(0, 255).astype(np.uint8)).save(os.path.join(RAW, 'st_y_gone3.png'))
print('ok')
