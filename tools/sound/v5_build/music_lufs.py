import sys, os, glob, json, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, alib
from concurrent.futures import ProcessPoolExecutor


def one(f):
    try:
        x = alib.load(f)
        y = np.vstack([x, x]) if x.shape[0] == 1 else x
        return f, x.shape[0], alib.lufs(y), alib.true_peak_db(x), x.shape[1] / alib.SR
    except Exception as e:
        return f, 0, float('nan'), float('nan'), 0


if __name__ == '__main__':
    fs = sorted(glob.glob('/mnt/f/monika/v5/site/audio/music/*/*.mp3'))
    with ProcessPoolExecutor(12) as ex:
        for f, ch, l, tp, d in ex.map(one, fs):
            print(f'{"/".join(f.split("/")[-2:]):28s} ch{ch} playback LUFS {l:6.1f} TP {tp:5.1f} dur {d:6.1f}')
