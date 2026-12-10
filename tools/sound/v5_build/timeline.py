"""Per-second loudness timeline + event detection, to find clean steady regions for loops."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import alib
from scipy import signal

BL = ' .:-=+*#%@'


def spark(v, lo, hi):
    v = np.clip((np.asarray(v) - lo) / max(hi - lo, 1e-6), 0, 0.999)
    return ''.join(BL[int(a * len(BL))] for a in v)


def analyse(path, hp=None):
    x = alib.load(path)
    if hp:
        sos = signal.butter(4, hp, 'highpass', fs=alib.SR, output='sos')
        x = signal.sosfilt(sos, x, axis=1).astype(np.float32)
    sl = alib.short_lufs_series(x, win=1.0, hop=1.0)
    e = alib.rms_env(x, win=0.05)
    # events: 50 ms frames > 10 dB above 2 s median
    med = signal.medfilt(e, 41)
    ev = np.where(e - med > 10)[0] * 0.05
    # low rumble share per second
    m = x.mean(0)
    sos = signal.butter(4, 120, 'lowpass', fs=alib.SR, output='sos')
    low = signal.sosfilt(sos, m)
    n = alib.SR
    k = len(m) // n
    lowr = 10 * np.log10(np.mean(low[:k * n].reshape(k, n) ** 2, 1) / (np.mean(m[:k * n].reshape(k, n) ** 2, 1) + 1e-20) + 1e-12)
    return x, sl, ev, lowr


if __name__ == '__main__':
    hp = None
    args = sys.argv[1:]
    if args and args[0].startswith('--hp='):
        hp = float(args[0][5:]); args = args[1:]
    for p in args:
        x, sl, ev, lowr = analyse(p, hp)
        lo, hi = np.percentile(sl, 2), np.percentile(sl, 99.5)
        print(f'== {os.path.basename(p)}  ST1s LUFS p5 {np.percentile(sl,5):.1f} p50 {np.median(sl):.1f} p95 {np.percentile(sl,95):.1f} max {sl.max():.1f}   (scale {lo:.0f}..{hi:.0f})')
        s = spark(sl, lo, hi)
        for i in range(0, len(s), 100):
            print(f'  {i:4d}s |{s[i:i+100]}|')
        print('  low<120Hz share dB: p50 %.1f' % np.median(lowr), ' events>10dB:', len(ev), 'first:', ' '.join(f'{t:.1f}' for t in ev[:30]))
