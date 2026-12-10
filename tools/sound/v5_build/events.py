"""List isolated events in a recording: start, end, peak, momentary loudness, centroid."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy import signal
import alib


def bandpass(x, lo=None, hi=None):
    if lo:
        x = signal.sosfilt(signal.butter(4, lo, 'highpass', fs=alib.SR, output='sos'), x, axis=-1)
    if hi:
        x = signal.sosfilt(signal.butter(4, hi, 'lowpass', fs=alib.SR, output='sos'), x, axis=-1)
    return x.astype(np.float32)


def events(x, thr=14, end_db=6, win=0.01, min_len=0.05, merge=0.12):
    e = alib.rms_env(x, win=win)
    floor = np.percentile(e, 15)
    on = e > floor + thr
    ev = []
    i = 0
    n = len(e)
    while i < n:
        if on[i]:
            s = i
            while s > 0 and e[s - 1] > floor + end_db: s -= 1
            j = i
            while j < n - 1 and (on[j] or e[j] > floor + end_db): j += 1
            ev.append([s * win, j * win])
            i = j + 1
        else:
            i += 1
    out = []
    for s, t in ev:
        if out and s - out[-1][1] < merge: out[-1][1] = t
        else: out.append([s, t])
    return [(s, t) for s, t in out if t - s >= min_len], floor


if __name__ == '__main__':
    p = sys.argv[1]
    lo = float(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] != '-' else None
    thr = float(sys.argv[3]) if len(sys.argv) > 3 else 14
    x = alib.load(p)
    xf = bandpass(x, lo)
    ev, floor = events(xf, thr)
    print(os.path.basename(p), 'floor %.1f dB, %d events' % (floor, len(ev)))
    for k, (s, t) in enumerate(ev):
        seg = xf[:, int(s * alib.SR):int(t * alib.SR)]
        share, cen, r85, r99 = alib.spectrum_bands(seg) if seg.shape[1] > 9000 else ({}, 0, 0, 0)
        prev_gap = s - ev[k - 1][1] if k else 99
        next_gap = ev[k + 1][0] - t if k < len(ev) - 1 else 99
        print(f'  #{k:2d} {s:7.2f}-{t:7.2f} ({t-s:4.2f}s) pk {alib.peak_db(seg):6.1f} mom {alib.momentary_max(seg):6.1f} cen {int(cen):5d} gaps {prev_gap:5.2f}/{next_gap:5.2f}')
