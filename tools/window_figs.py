#!/usr/bin/env python3
"""Build the home page's night window with the three students outside (art/raw/home_night_fig6.png).

home_night: the drawn practice room at night, the window empty (shown first).
home_night_fig5a: the same room, generated with S., N. and Y. drawn outside the glass, faces blank.
The page fades the second picture in over the first, so anything else the generator re-drew would swim during the
fade. Only the girls (and the plant in front of Y.) are taken, aligned; every other pixel is the empty room's own.
Their blank faces are lifted to a cold, dim white, so they read as white faces in the dark rather than as skin.
"""
import os
import numpy as np, cv2
from PIL import Image
RAW = os.path.join(os.path.dirname(__file__), '..', 'art', 'raw')
A = np.asarray(Image.open(os.path.join(RAW, 'home_night.png')).convert('RGB')).astype(np.float32)
B = np.asarray(Image.open(os.path.join(RAW, 'home_night_fig5a.png')).convert('RGB')).astype(np.float32)
H, W = A.shape[:2]
ga, gb = [cv2.cvtColor(x.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)[:, :700] for x in (A, B)]   # the left wall: nothing there changed
(dx, dy), _ = cv2.phaseCorrelate(ga, gb)
B = cv2.warpAffine(B, np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
d = np.abs(A - B).sum(2)
boxes = [(770, 95, 965, 390), (960, 110, 1160, 390), (1170, 85, 1395, 430)]       # S, N, Y (with the plant): x0, y0, x1, y1
zone = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1 in boxes: zone[y0:y1, x0:x1] = 1
m = ((d > 36) & (zone > 0)).astype(np.uint8) * 255
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) * zone
alpha = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 2.5)[..., None]
out = A * (1 - alpha) + B * alpha
# the faces: filled from a point inside each one, stopping at the drawn outline and the bangs. At night her hair is
# nearly the face's blue, so colour alone can't tell them apart. N.'s face is cut by the window bar: one seed each side
SEEDS = [(837, 227), (1023, 243), (1083, 243), (1267, 193)]
img = out.clip(0, 255).astype(np.uint8).copy()
fa = np.zeros((H, W), np.float32)
for sx, sy in SEEDS:
    # fenced: the fill may not leave a box round the face (behind the glass the outlines are faint), and compares with the seed's colour
    mk = np.ones((H + 2, W + 2), np.uint8); mk[1 + sy - 75:1 + sy + 70, 1 + sx - 70:1 + sx + 70] = 0
    cv2.floodFill(img, mk, (sx, sy), (0, 0, 0), (13, 13, 13), (13, 13, 13), 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8))
    reg = mk[1:-1, 1:-1] == 255
    if reg.sum() > 9000: print('seed', (sx, sy), 'leaked', int(reg.sum()), '- skipped'); continue
    reg = cv2.dilate(reg.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))) > 0
    fa = np.maximum(fa, reg.astype(np.float32)); print('face from', (sx, sy), int(reg.sum()), 'px')
fa = cv2.GaussianBlur(fa, (0, 0), .7)[..., None]
g = out.mean(2, keepdims=True)
white = g * 1.05 + 62 + np.float32([-6, 0, 12])                   # a cold white in the dark, lit faintly from the room
out = out * (1 - fa) + white * fa
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(os.path.join(RAW, 'home_night_fig6.png'))
print('aligned by', round(dx, 2), round(dy, 2))
