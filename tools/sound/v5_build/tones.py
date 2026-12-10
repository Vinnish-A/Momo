import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, alib
from scipy import signal
for p in sys.argv[1:]:
    x = alib.load(p).mean(0)
    f, P = signal.welch(x, alib.SR, nperseg=16384)
    d = 10*np.log10(P+1e-20)
    sm = signal.medfilt(d, 61)
    pr = d - sm
    pk, _ = signal.find_peaks(pr, height=8, distance=5)
    pk = [i for i in pk if 30 < f[i] < 16000]
    top = sorted(pk, key=lambda i: -pr[i])[:8]
    print(os.path.basename(p), ' '.join(f'{f[i]:.0f}Hz(+{pr[i]:.0f}dB, rel {d[i]-d.max():.0f})' for i in sorted(top)))
