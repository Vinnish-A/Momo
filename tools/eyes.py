#!/usr/bin/env python3
"""Build the video-call rig assets from aligned frames.

  python3 tools/eyes.py            (run from the project root)
  python3 tools/eyes_open.py       (then this: traces each eye opening out to the lash line)

For each lighting (n = night, d = day, e = dusk) whose frames exist in art/raw:
  - site/img/call/<t>.jpg                 base frame
  - site/img/call/<t>_<variant>.png       feathered patch (eyes or mouth) cut from an aligned edit
Also:
  - site/img/call/lean.jpg                the close-up
  - site/img/call/sclera.jpg, iris.png    real-eye textures (iris on transparent, pupil centred)
  - site/js/call-data.js                  eye-opening masks (polygons) and patch boxes, in image pixels
"""
import os, json
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'art', 'raw'); OUT = os.path.join(ROOT, 'site', 'img', 'call')
os.makedirs(OUT, exist_ok=True)
W, H = 1536, 1024
EYE_BOX = (630, 350, 950, 505)     # eyes + brows
MOUTH_BOX = (715, 480, 855, 565)
PATCH = {'closed': EYE_BOX, 'up': EYE_BOX, 'talk': MOUTH_BOX}

def load(n):
    p = os.path.join(RAW, n + '.png')
    return Image.open(p).convert('RGB') if os.path.exists(p) else None

def feather(box, f=14):
    x0, y0, x1, y1 = box
    m = Image.new('L', (x1 - x0, y1 - y0), 0)
    a = np.zeros((y1 - y0, x1 - x0), np.float32)
    a[f:-f, f:-f] = 255
    m = Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(f / 2))
    return m

def eye_polys(img, box):
    """Find the two eye openings (sclera + iris, inside the lash line) in a drawn frame."""
    x0, y0, x1, y1 = box
    a = np.asarray(img.crop(box)).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    hsv = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(int)
    green = (g >= r - 8) & (hsv[..., 1] > 40)                     # iris
    white = (a.mean(2) > 190) & (np.abs(r - b) < 28) & (r - g < 22)  # sclera / highlight
    m = ((green | white) * 255).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    comps = sorted(range(1, n), key=lambda i: -st[i, cv2.CC_STAT_AREA])[:2]
    out = []
    for i in sorted(comps, key=lambda i: st[i, cv2.CC_STAT_LEFT]):
        c = ((lab == i) * 255).astype(np.uint8)
        # fill holes (pupil, lines inside the iris)
        cs, _ = cv2.findContours(c, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cnt = max(cs, key=cv2.contourArea)
        hull = cv2.convexHull(cnt)
        eps = 0.01 * cv2.arcLength(hull, True)
        poly = cv2.approxPolyDP(hull, eps, True)[:, 0, :] + [x0, y0]
        gx, gy = np.where(green & (lab == i))[1], np.where(green & (lab == i))[0]
        bx, by, bw, bh = cv2.boundingRect(cnt)
        out.append({'poly': poly.tolist(), 'box': [int(bx + x0), int(by + y0), int(bw), int(bh)],
                    'iris': [float(gx.mean() + x0), float(gy.mean() + y0)] if len(gx) else [bx + x0 + bw / 2, by + y0 + bh / 2]})
    return out

data = {'w': W, 'h': H, 'patch': {k: list(v) for k, v in PATCH.items()}, 'eyes': {}, 'sets': []}
for t in 'nde':
    base = load('call_' + t) if t != 'n' else load('call_n_a')
    if base is None: continue
    base.save(os.path.join(OUT, f'{t}.jpg'), quality=86, optimize=True, progressive=True)
    have = []
    for v, box in PATCH.items():
        im = load(f'call_{t}_{v}')
        if im is None: continue
        crop = im.crop(box).convert('RGBA'); crop.putalpha(feather(box))
        crop.save(os.path.join(OUT, f'{t}_{v}.png'), optimize=True)
        have.append(v)
        if v == 'up': data['eyes'][t] = eye_polys(im, EYE_BOX)
    data['sets'].append({'t': t, 'have': have})

lean = load('call_n_lean')
if lean is not None:
    lean.save(os.path.join(OUT, 'lean.jpg'), quality=86, optimize=True, progressive=True)
    data['eyes']['lean'] = eye_polys(lean, (300, 380, 1320, 760))

# ---- the real eye: a clean iris disc, cut around the pupil (the white of the eye is drawn in the browser)
eye = cv2.imread(os.path.join(RAW, 'real_eye.png'))
gray = cv2.cvtColor(eye, cv2.COLOR_BGR2GRAY)
H_, W_ = gray.shape
# pupil: the largest very dark blob near the middle of the photo
ox, oy = int(W_ * .3), int(H_ * .2)
roi = cv2.medianBlur(gray[oy:int(H_ * .8), ox:int(W_ * .7)], 5)
_, th = cv2.threshold(roi, 17, 255, cv2.THRESH_BINARY_INV)
n_, lab, stats, cent = cv2.connectedComponentsWithStats(th)
k = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
pcx, pcy = float(cent[k][0] + ox), float(cent[k][1] + oy)
pr = float(np.sqrt(stats[k, cv2.CC_STAT_AREA] / np.pi))
# limbus: walk outward along horizontal rays (the lids never cover them) until the white of the eye starts
band = cv2.GaussianBlur(gray, (0, 0), 3)[int(pcy) - 6:int(pcy) + 7].mean(0)
def limbus(d):
    for r in range(int(pr * 1.6), int(pr * 8)):
        x = int(pcx + d * r)
        if 0 <= x < W_ and band[x] > 125: return r
    return pr * 3.4
R = (limbus(-1) + limbus(1)) / 2 * .955
s = int(R * 2)
iris = eye[int(pcy - R):int(pcy - R) + s, int(pcx - R):int(pcx - R) + s].copy()
# take out the photo's own window reflection: the browser draws one that stays put
ig = cv2.cvtColor(iris, cv2.COLOR_BGR2GRAY)
spec = ((ig > 120).astype(np.uint8) * 255)
yy, xx = np.mgrid[0:s, 0:s]; spec[(xx - s / 2) ** 2 + (yy - s / 2) ** 2 > (R * .8) ** 2] = 0
spec = cv2.dilate(spec, np.ones((15, 15), np.uint8))
iris = cv2.inpaint(iris, spec, 9, cv2.INPAINT_TELEA)
mask = np.zeros((s, s), np.uint8); cv2.circle(mask, (s // 2, s // 2), int(R * .98), 255, -1)
mask = cv2.GaussianBlur(mask, (0, 0), R * .025)
iris_rgba = cv2.cvtColor(iris, cv2.COLOR_BGR2BGRA); iris_rgba[..., 3] = mask
cv2.imwrite(os.path.join(OUT, 'iris.png'), cv2.resize(iris_rgba, (256, 256), interpolation=cv2.INTER_AREA))
print('iris: pupil', round(pcx), round(pcy), 'r', round(pr), 'limbus', round(R))
data['real'] = {'pupil': pr / R}

# ---- the real mouth (S's smile), tight on the lips
m = Image.open(os.path.join(RAW, 'real_mouth.png')).convert('RGB')
mw, mh = m.size
m.crop((int(mw * .1), int(mh * .27), int(mw * .9), int(mh * .75))).resize((360, 216), Image.LANCZOS).save(os.path.join(OUT, 'mouth.jpg'), quality=90)
data['mouth'] = {'n': [742, 500, 808, 538], 'd': [742, 492, 808, 530], 'e': [742, 494, 808, 532]}
# ---- the recital close-up: eyes only, they never blink
rc = load('rec_close')
if rc is not None:
    rc.save(os.path.join(OUT, 'rec.jpg'), quality=86, optimize=True, progressive=True)
    data['eyes']['rec'] = eye_polys(rc, EYE_BOX)
for k in ('kbcam', 'kbcam_real', 'call_n_blank', 'call_n_empty'):
    im = load(k)
    if im is not None: im.resize((1152, 768) if k.startswith('kb') else (1536, 1024), Image.LANCZOS).save(os.path.join(OUT, k.replace('call_n_', '') + '.jpg'), quality=85, optimize=True, progressive=True)

# ---- real mouths, cut from frame-aligned edits: the drawn smile replaced by a photographed one
def aligned(a, b, box):
    """offset of b against a inside box (phase correlation); edits must line up to within a pixel"""
    x0, y0, x1, y1 = box
    ga = cv2.cvtColor(np.asarray(a.crop(box)), cv2.COLOR_RGB2GRAY).astype(np.float32)
    gb = cv2.cvtColor(np.asarray(b.crop(box)), cv2.COLOR_RGB2GRAY).astype(np.float32)
    (dx, dy), _ = cv2.phaseCorrelate(ga, gb)
    return dx, dy
data['mouthPatch'] = {}
for t, base_name, edit_name, boost, w2, h2 in (('d', 'call_d', 'call_d_teeth', 1.0, 92, 54), ('rec', 'rec_close', 'rec_close_mouth', 1.15, 70, 42)):
    A, B = load(base_name), load(edit_name)
    if A is None or B is None: continue
    B = B.resize(A.size, Image.LANCZOS)
    dx, dy = aligned(A, B, (300, 100, 1236, 380))          # hair and bow, above the face
    if abs(dx) > 1.5 or abs(dy) > 1.5:
        B = B.transform(B.size, Image.AFFINE, (1, 0, dx, 0, 1, dy), Image.BICUBIC)
    # where the mouth changed: the biggest difference below the eyes
    diff = np.abs(np.asarray(A).astype(np.int16) - np.asarray(B).astype(np.int16)).sum(2)
    zone = np.zeros_like(diff, bool); zone[460:640, 620:920] = True
    ys, xs = np.where((diff > 40) & zone)
    cx, cy = int(np.median(xs)), int(np.median(ys))
    box = [cx - w2, cy - h2, cx + w2, cy + h2]
    pa = np.asarray(A.crop(box)).astype(np.float32); pb = np.asarray(B.crop(box)).astype(np.float32)
    ph, pw = pb.shape[:2]; yy, xx = np.mgrid[0:ph, 0:pw]
    r2 = ((xx - pw / 2) / (pw / 2)) ** 2 + ((yy - ph / 2) / (ph / 2)) ** 2
    ring = (r2 > .62) & (r2 < 1)                                   # skin around the lips, in both pictures
    skinA, skinB = np.median(pa[ring], 0), np.median(pb[ring], 0)
    # the edit's skin is re-rendered a little pinker: put it back on her drawn skin, and push the lips away from it
    pb = skinA + (pb - skinB) * boost
    patch = Image.fromarray(pb.clip(0, 255).astype(np.uint8))
    m = Image.new('L', patch.size, 0); ImageDraw.Draw(m).ellipse((14, 18, pw - 14, ph - 16), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(6))
    rgba = patch.convert('RGBA'); rgba.putalpha(m)
    rgba.save(os.path.join(OUT, f'{t}_mouth.png'), optimize=True)
    data['mouthPatch'][t] = box
    print('mouth', t, 'offset', round(dx, 2), round(dy, 2), 'box', box)
# ---- her real hands move: extra frames, only if they line up with the first
kb0 = load('kbcam_real'); data['hands'] = ['img/call/kbcam_real.jpg']
for k in ('kbcam_real_b', 'kbcam_real_c'):
    im = load(k)
    if im is None or kb0 is None: continue
    im = im.resize(kb0.size, Image.LANCZOS)
    dx, dy = aligned(kb0, im, (0, 0, kb0.width, int(kb0.height * .35)))   # the keys above the hands
    if abs(dx) > 1.5 or abs(dy) > 1.5: im = im.transform(im.size, Image.AFFINE, (1, 0, dx, 0, 1, dy), Image.BICUBIC)
    im.resize((1152, 768), Image.LANCZOS).save(os.path.join(OUT, k + '.jpg'), quality=85, optimize=True, progressive=True)
    data['hands'].append(f'img/call/{k}.jpg'); print('hands', k, 'offset', round(dx, 2), round(dy, 2))

open(os.path.join(ROOT, 'site', 'js', 'call-data.js'), 'w').write('/* generated by tools/eyes.py */\nPR.CALL = ' + json.dumps(data) + ';\n')
print(json.dumps({k: v for k, v in data.items() if k != 'eyes'}, indent=0))
for k, v in data['eyes'].items(): print(k, [e['box'] for e in v])
