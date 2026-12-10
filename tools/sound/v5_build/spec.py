"""Render log-frequency spectrogram strips to PNG (no matplotlib): one row per file, with a loudness lane.
usage: spec.py out.png [--t0=s --t1=s] file [file ...]
"""
import sys, os, zlib, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import signal
import alib


def png(path, rgb):
    h, w, _ = rgb.shape
    raw = b''.join(b'\x00' + rgb[y].astype(np.uint8).tobytes() for y in range(h))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))


def cmap(v):
    # v in 0..1 -> inferno-ish
    stops = np.array([[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]], float)
    p = np.clip(v, 0, 1) * (len(stops) - 1)
    i = np.minimum(p.astype(int), len(stops) - 2); f = (p - i)[..., None]
    return stops[i] * (1 - f) + stops[i + 1] * f


def strip(x, width, height=160, fmin=30, fmax=18000, dr=70, ref=None):
    m = np.atleast_2d(x).mean(0)
    hop = max(1, len(m) // width)
    nfft = 4096
    f, t, S = signal.stft(m, alib.SR, nperseg=nfft, noverlap=max(0, nfft - hop), boundary=None, padded=False)
    P = 10 * np.log10(np.abs(S) ** 2 + 1e-14)
    # log-frequency resample
    fl = np.geomspace(fmin, fmax, height)
    idx = np.clip(np.searchsorted(f, fl), 1, len(f) - 1)
    img = P[idx][::-1]
    if img.shape[1] > width: img = img[:, :width]
    top = ref if ref is not None else np.percentile(img, 99.7)
    v = (img - (top - dr)) / dr
    return cmap(v), top


if __name__ == '__main__':
    out = sys.argv[1]
    t0 = t1 = None; files = []
    for a in sys.argv[2:]:
        if a.startswith('--t0='): t0 = float(a[5:])
        elif a.startswith('--t1='): t1 = float(a[5:])
        else: files.append(a)
    W = 1400; rows = []
    for p in files:
        x = alib.load(p)
        if t0 is not None or t1 is not None:
            a = int((t0 or 0) * alib.SR); b = int(t1 * alib.SR) if t1 else x.shape[1]
            x = x[:, a:b]
        img, top = strip(x, W)
        if img.shape[1] < W: img = np.pad(img, ((0, 0), (0, W - img.shape[1]), (0, 0)))
        # loudness lane: 50 ms rms dB, scaled -70..0
        e = alib.rms_env(x, win=max(0.005, x.shape[1] / alib.SR / W))[:W]
        lane = np.zeros((40, W, 3))
        hgt = np.clip((e + 70) / 70, 0, 1) * 39
        for i, hh in enumerate(hgt):
            lane[39 - int(hh):, i] = [80, 200, 120]
        # second ticks every 10 s
        dur = x.shape[1] / alib.SR
        for s in np.arange(0, dur, 10 if dur > 30 else 1):
            c = int(s / dur * W)
            if c < W: lane[:6, c] = [255, 255, 255]
        sep = np.full((4, W, 3), 255.0)
        rows += [img, lane, sep]
        print(f'{os.path.basename(p)}: dur {dur:.1f}s ref {top:.1f} dB')
    png(out, np.concatenate(rows, 0))
    print('wrote', out)
