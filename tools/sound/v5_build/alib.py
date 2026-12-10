"""Shared analysis helpers for the v5 sound work (scratch)."""
import subprocess, json, os
import numpy as np
import pyloudnorm as pyln
from scipy import signal

SR = 44100


def load(path, sr=SR, mono=False):
    """Decode anything via ffmpeg to float32 (channels, n)."""
    cmd = ['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ar', str(sr)]
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries',
                            'stream=channels', '-of', 'json', path], capture_output=True, text=True)
    ch = json.loads(probe.stdout)['streams'][0]['channels']
    if mono:
        cmd += ['-ac', '1']; ch = 1
    cmd += ['-']
    raw = subprocess.run(cmd, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).reshape(-1, ch).T.copy()
    return x


def lufs(x, sr=SR):
    x = np.atleast_2d(x)
    m = pyln.Meter(sr)
    if x.shape[1] < sr * 0.5:
        x = np.pad(x, ((0, 0), (0, int(sr * 0.5) - x.shape[1])))
    return m.integrated_loudness(x.T)


def momentary_max(x, sr=SR, win=0.4):
    """Max momentary loudness (400 ms) in LUFS — loudness of a one-shot event."""
    x = np.atleast_2d(x)
    m = pyln.Meter(sr, block_size=win)
    n = int(win * sr)
    if x.shape[1] < n:
        x = np.pad(x, ((0, 0), (0, n - x.shape[1])))
    # pyloudnorm gating would discard; compute per-block manually with K-weighting
    filt = x.T.copy()
    for _, f in m._filters.items():
        filt = f.apply_filter(filt)
    hop = n // 4
    best = -120
    G = [1.0, 1.0, 1.0, 1.41, 1.41]
    for s in range(0, filt.shape[0] - n + 1, hop):
        blk = filt[s:s + n]
        z = np.mean(blk ** 2, axis=0)
        l = -0.691 + 10 * np.log10(np.sum([G[i] * z[i] for i in range(len(z))]) + 1e-20)
        best = max(best, l)
    return best


def short_lufs_series(x, sr=SR, win=3.0, hop=1.0):
    x = np.atleast_2d(x)
    m = pyln.Meter(sr)
    filt = x.T.copy()
    for _, f in m._filters.items():
        filt = f.apply_filter(filt)
    n = int(win * sr); h = int(hop * sr)
    G = [1.0, 1.0, 1.0, 1.41, 1.41]
    out = []
    for s in range(0, filt.shape[0] - n + 1, h):
        z = np.mean(filt[s:s + n] ** 2, axis=0)
        out.append(-0.691 + 10 * np.log10(np.sum([G[i] * z[i] for i in range(len(z))]) + 1e-20))
    return np.array(out)


def peak_db(x):
    return 20 * np.log10(np.abs(x).max() + 1e-12)


def true_peak_db(x, sr=SR):
    x = np.atleast_2d(x)
    up = signal.resample_poly(x, 4, 1, axis=1)
    return 20 * np.log10(np.abs(up).max() + 1e-12)


def rms_env(x, sr=SR, win=0.02):
    m = np.atleast_2d(x).mean(0)
    n = int(win * sr)
    k = len(m) // n
    r = np.sqrt(np.mean(m[:k * n].reshape(k, n) ** 2, axis=1) + 1e-20)
    return 20 * np.log10(r)


def spectrum_bands(x, sr=SR):
    """Energy share (dB rel. total) in bands, centroid, 85/99% rolloff."""
    m = np.atleast_2d(x).mean(0)
    f, p = signal.welch(m, sr, nperseg=8192)
    tot = p.sum() + 1e-30
    bands = [(20, 80), (80, 250), (250, 800), (800, 2500), (2500, 6000), (6000, 12000), (12000, 20000)]
    share = {f'{a}-{b}': round(10 * np.log10(p[(f >= a) & (f < b)].sum() / tot + 1e-12), 1) for a, b in bands}
    cen = float((f * p).sum() / tot)
    c = np.cumsum(p) / tot
    r85 = float(f[np.searchsorted(c, 0.85)]); r99 = float(f[min(np.searchsorted(c, 0.99), len(f) - 1)])
    return share, cen, r85, r99


def hum_ratio(x, sr=SR, freqs=(50, 100, 150, 60, 120)):
    m = np.atleast_2d(x).mean(0)
    f, p = signal.welch(m, sr, nperseg=sr)  # 1 Hz resolution
    out = {}
    for fr in freqs:
        i = int(round(fr))
        peak = p[i - 1:i + 2].max(); bg = np.median(p[i - 8:i + 9])
        out[fr] = round(10 * np.log10(peak / (bg + 1e-30) + 1e-12), 1)
    return out


def onsets(x, sr=SR, thresh_db=9.0, win=0.01):
    """Count transient onsets: frames where energy jumps thresh_db above the local median."""
    e = rms_env(x, sr, win)
    med = signal.medfilt(e, 51)
    d = e - med
    on = np.where((d[1:] > thresh_db) & (d[:-1] <= thresh_db))[0]
    return on * win


def clip_count(x, thr=0.999):
    return int((np.abs(x) >= thr).sum())


def summary(path):
    x = load(path)
    dur = x.shape[1] / SR
    e = rms_env(x)
    share, cen, r85, r99 = spectrum_bands(x)
    st = short_lufs_series(x) if dur > 4 else np.array([lufs(x)])
    return dict(
        dur=round(dur, 2), ch=x.shape[0], lufs=round(lufs(x), 1), peak=round(peak_db(x), 1),
        floor=round(float(np.percentile(e, 10)), 1), p50=round(float(np.percentile(e, 50)), 1),
        p95=round(float(np.percentile(e, 95)), 1),
        st_range=round(float(st.max() - st.min()), 1) if len(st) else 0,
        centroid=int(cen), r85=int(r85), r99=int(r99), bands=share,
        onsets_per_s=round(len(onsets(x)) / dur, 2), clips=clip_count(x),
    )
