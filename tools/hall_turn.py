#!/usr/bin/env python3
"""Build the recital's turned front row (art/raw/rec_hall_turn6.png) from two generated frames (run from anywhere).

rec_hall_back5b: the drawn hall, the three students in the front row seen from behind.
rec_hall_turn5b: the same, generated with their heads turned toward you and blank faces.
The generator re-draws the whole picture, so the stage, the piano and M come back shifted by a pixel or two;
at the hard cut that would read as a jump. Here only the three girls are taken from the turned frame (aligned
first), everything else stays the back frame's own pixels, and their blank faces are lifted to a dim paper white.
"""
import os
import numpy as np, cv2
from PIL import Image
RAW = os.path.join(os.path.dirname(__file__), '..', 'art', 'raw')
A = np.asarray(Image.open(os.path.join(RAW, 'rec_hall_back5b.png')).convert('RGB')).astype(np.float32)
B = np.asarray(Image.open(os.path.join(RAW, 'rec_hall_turn5b.png')).convert('RGB')).astype(np.float32)
H, W = A.shape[:2]
# align the turned frame to the back frame on the stage (top half), where nothing should have changed
ga, gb = [cv2.cvtColor(x.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)[:480] for x in (A, B)]
(dx, dy), _ = cv2.phaseCorrelate(ga, gb)
B = cv2.warpAffine(B, np.float32([[1, 0, -dx], [0, 1, -dy]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
# where the girls changed: the difference, inside a box round each of them
d = np.abs(A - B).sum(2)
boxes = [(150, 500, 450, H), (628, 560, 935, H), (1055, 520, 1415, H)]          # S, N, Y: x0, y0, x1, y1
zone = np.zeros((H, W), np.uint8)
for x0, y0, x1, y1 in boxes: zone[y0:y1, x0:x1] = 1
m = ((d > 40) & (zone > 0)).astype(np.uint8) * 255
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
m = cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))) * zone
alpha = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 3)[..., None]
out = A * (1 - alpha) + B * alpha
# the blank faces: big flat light shapes in the girls' boxes. Lift them to a dim, slightly warm paper white, keeping their shading
hsv = cv2.cvtColor(out.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV)
f = ((hsv[..., 2] > 165) & (hsv[..., 1] < 120) & (zone > 0)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(f)
face = np.zeros((H, W), np.uint8)
for k in 1 + np.argsort(-st[1:, cv2.CC_STAT_AREA])[:3]:
    if st[k, cv2.CC_STAT_AREA] > 3000: face[lab == k] = 255
# only skin is whitened: each pixel by how close it is to that face's own skin colour, so the bangs and the line art over it stay as drawn
fa = np.zeros((H, W), np.float32)
for k in 1 + np.argsort(-st[1:, cv2.CC_STAT_AREA])[:3]:
    if st[k, cv2.CC_STAT_AREA] <= 3000: continue
    core = cv2.erode((lab == k).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    skin = np.median(out[core], 0)
    near = cv2.dilate((lab == k).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) > 0
    w = np.exp(-(np.linalg.norm(out - skin, axis=2) / 26) ** 2) * near
    fa = np.maximum(fa, w)
fa = cv2.GaussianBlur(fa, (0, 0), .7)[..., None]
g = out.mean(2, keepdims=True)
white = (g * 1.08 + 30) + np.float32([6, 2, -5])                  # grey of the skin, lifted; a little warm, like paper under stage light
out = out * (1 - fa) + white * fa
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(os.path.join(RAW, 'rec_hall_turn6.png'))
print('aligned by', round(dx, 2), round(dy, 2), '| faces', int((face > 0).sum()), 'px')
