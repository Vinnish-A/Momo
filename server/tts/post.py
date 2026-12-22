"""Post-processing so the voice sits close to a mic in a quiet room at night.

chain: high-pass 70 Hz -> trim (keeps breaths) -> proximity warmth (+2 dB low shelf at 180 Hz)
       -> gentle low-pass 9 kHz -> small-room reverb (about 10 % wet)
       -> loudness to -20 LUFS -> peak guard -3 dBFS -> short fades -> drop the inhale in front
"""
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
from scipy.ndimage import maximum_filter1d

SR = 24000
TARGET_LUFS = -20.0
PEAK_DBFS = -3.0


def _db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def frame_db(x, sr=SR, win=0.02, hop=0.01):
    n, h = int(win * sr), int(hop * sr)
    if len(x) < n:
        x = np.pad(x, (0, n - len(x)))
    k = 1 + (len(x) - n) // h
    idx = np.arange(n)[None, :] + h * np.arange(k)[:, None]
    return _db(np.sqrt(np.mean(x[idx] ** 2, axis=1))), h


def trim(x, sr=SR, inhale_max=0.6, breath_max=0.45, pad=0.04):
    """Cut silence at both ends, keeping a breath on either side.

    Speech = frames within 28 dB of the loudest frame. Next to the speech we
    keep contiguous low-level sound (within 40 dB of the peak: an inhale
    before, a breath or decay after; the model's noise floor sits ~45 dB
    down) for at most `inhale_max` / `breath_max` seconds."""
    db, h = frame_db(x, sr)
    top = db.max()
    speech = np.where(db > top - 28)[0]
    if len(speech) == 0:
        return x
    first, last = speech[0], speech[-1]
    # breaths flutter; bridge dips shorter than 150 ms
    sm = maximum_filter1d(db, size=15)
    head, tail = first, last
    lim = max(0, first - int(inhale_max * sr / h))
    while head > lim and sm[head - 1] > top - 40:
        head -= 1
    lim = min(len(db) - 1, last + int(breath_max * sr / h))
    while tail < lim and sm[tail + 1] > top - 40:
        tail += 1
    # the smoothing over-reaches by up to 7 frames; pull back onto real sound
    while head < first and db[head] <= top - 40:
        head += 1
    while tail > last and db[tail] <= top - 40:
        tail -= 1
    start = max(0, head * h - int(pad * sr))
    end = min(len(x), (tail + 2) * h + int(pad * sr))
    return x[start:end]


def _low_shelf(x, sr, f0, gain_db, q=0.707):
    # RBJ cookbook low shelf
    A = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / sr
    alpha = np.sin(w0) / (2 * q)
    cw = np.cos(w0)
    b0 = A * ((A + 1) - (A - 1) * cw + 2 * np.sqrt(A) * alpha)
    b1 = 2 * A * ((A - 1) - (A + 1) * cw)
    b2 = A * ((A + 1) - (A - 1) * cw - 2 * np.sqrt(A) * alpha)
    a0 = (A + 1) + (A - 1) * cw + 2 * np.sqrt(A) * alpha
    a1 = -2 * ((A - 1) + (A + 1) * cw)
    a2 = (A + 1) + (A - 1) * cw - 2 * np.sqrt(A) * alpha
    return lfilter([b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0], x)


def _room_ir(sr=SR, rt60=0.28, seed=7):
    """Small soft-furnished bedroom: a few early reflections then a short,
    dark, decaying tail. Deterministic."""
    rng = np.random.default_rng(seed)
    n = int(rt60 * 1.2 * sr)
    t = np.arange(n) / sr
    tail = rng.standard_normal(n) * np.exp(-6.91 * t / rt60)
    tail = sosfilt(butter(2, 3800, 'lp', fs=sr, output='sos'), tail)
    tail[: int(0.012 * sr)] = 0  # pre-delay
    ir = tail / np.sqrt(np.sum(tail ** 2))
    for d_ms, g in ((3.1, 0.35), (5.7, 0.25), (8.9, 0.18), (13.4, 0.12)):
        ir[int(d_ms / 1000 * sr)] += g
    return ir / np.sqrt(np.sum(ir ** 2))


_IR = _room_ir()


def _k_weight(x, sr):
    """BS.1770 head filter: +4 dB high shelf at 1.5 kHz, then a high-pass at 38 Hz."""
    A, w0 = 10 ** (4 / 40), 2 * np.pi * 1500 / sr
    cw, k = np.cos(w0), 2 * np.sqrt(A) * np.sin(w0) / np.sqrt(2)
    a0 = (A + 1) - (A - 1) * cw + k
    b = [A * ((A + 1) + (A - 1) * cw + k), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - k)]
    x = lfilter(np.array(b) / a0, [1, 2 * ((A - 1) - (A + 1) * cw) / a0, ((A + 1) - (A - 1) * cw - k) / a0], x)
    w0 = 2 * np.pi * 38 / sr
    cw, al = np.cos(w0), np.sin(w0)
    return lfilter(np.array([(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]) / (1 + al), [1, -2 * cw / (1 + al), (1 - al) / (1 + al)], x)


def lufs(x, sr=SR):
    """Integrated loudness: 400 ms blocks, 75 % overlap, gated at -70 LUFS and 10 LU under the mean."""
    n, h = int(0.4 * sr), int(0.1 * sr)
    c = np.concatenate([[0.0], np.cumsum(_k_weight(np.pad(x, (0, max(0, n - len(x)))), sr) ** 2)])
    i = np.arange(0, len(c) - n, h)
    z = (c[i + n] - c[i]) / n
    level = -0.691 + 10 * np.log10(np.maximum(z, 1e-12))
    z, level = z[level > -70], level[level > -70]
    return -0.691 + 10 * np.log10(np.mean(z[level > -0.691 + 10 * np.log10(np.mean(z)) - 10]))


def loudness_normalise(x, sr=SR, target=TARGET_LUFS):
    x = x * 10 ** ((target - lufs(x, sr)) / 20)
    peak = np.max(np.abs(x)) + 1e-9
    lim = 10 ** (PEAK_DBFS / 20)
    if peak > lim:
        x = x * (lim / peak)
    return x


def head_gate(y, sr):
    """Drop a breath in front of the first syllable (the player heard an inhale before every name call).
    Same rule as js/audio.js headCut. 20 ms frames, 10 ms hop, dB against
    the loudest; voiced = within 20 dB of the peak and < 6 % zero crossings per sample at 24 kHz (breaths 10-15 %).
    Unvoiced sound starting 220 ms+ before the first voiced frame -> cut to 100 ms before the voicing; an unvoiced blob,
    a gap of 50 ms+ below top-32 dB, then the voice (within 1 s) -> cut 20 ms before the gap ends. The kept part gets a
    10 ms fade-in and the usual 50 ms of digital silence in front. """
    y = np.asarray(y, dtype=np.float32)
    w, h = int(0.02 * sr), int(0.01 * sr)
    n = min(1 + (len(y) - w) // h if len(y) >= w else 0, int(1.6 * sr / h))
    if n < 10:
        return y
    c = np.concatenate([[0.0], np.cumsum(y.astype(np.float64) ** 2)])
    i0 = np.arange(n) * h
    db = 10 * np.log10(np.maximum((c[i0 + w] - c[i0]) / w, 1e-20))
    sg = np.signbit(y).astype(np.int8)
    zc = np.concatenate([[0], np.cumsum(np.abs(np.diff(sg)))])
    z = (zc[np.minimum(i0 + w - 1, len(zc) - 1)] - zc[i0]) / w * (sr / 24000)
    top = db.max()
    voiced = (db > top - 20) & (z < 0.06)
    act, vv = np.where(db > top - 45)[0], np.where(voiced)[0]
    if not len(act) or not len(vv):
        return y
    s_any, v0 = int(act[0]), int(vv[0])
    cut = v0 - 10 if v0 - s_any >= 22 else None
    run = 0
    for j in range(s_any, min(n, s_any + int(sr / h))):
        if db[j] < top - 32:
            run += 1
            continue
        if run >= 5 and j - run > s_any:
            if not voiced[s_any:j - run].any():
                cut = j - 2
            break
        run = 0
        if voiced[j]:
            break
    if cut is None or cut * h <= int(0.02 * sr):
        return y
    body = y[cut * h:].copy()
    f = int(0.01 * sr)
    body[:f] *= np.linspace(0, 1, f, dtype=np.float32)
    return np.concatenate([np.zeros(int(0.05 * sr), np.float32), body])


def process(x, sr=SR, wet=0.10):
    x = np.asarray(x, dtype=np.float64).flatten()
    x = x - np.mean(x)
    # high-pass first: the model leaves sub-bass drift that would fool the trim
    x = sosfilt(butter(2, 70, 'hp', fs=sr, output='sos'), np.concatenate([np.zeros(240), x]))[240:]
    x = trim(x, sr)
    x = _low_shelf(x, sr, 180, 2.0)
    x = sosfilt(butter(2, 9000, 'lp', fs=sr, output='sos'), x)
    if wet > 0:
        rv = fftconvolve(x, _IR)[: len(x) + int(0.12 * sr)]
        dry = np.pad(x, (0, len(rv) - len(x)))
        x = (1 - wet) * dry + wet * rv * (np.sqrt(np.mean(dry ** 2)) / (np.sqrt(np.mean(rv ** 2)) + 1e-12))
    # fades: 15 ms in, 80 ms out
    fi, fo = int(0.015 * sr), int(0.08 * sr)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo) ** 2
    x = loudness_normalise(x, sr)
    # 50 ms of digital silence at the head so players don't clip the onset
    return head_gate(np.concatenate([np.zeros(int(0.05 * sr)), x, np.zeros(int(0.05 * sr))]), sr)


def to_mp3(x, sr=SR, kbps=96):
    """encode with ffmpeg/libmp3lame; resampled to 44.1 kHz for broad decoder support."""
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0',
                        '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-f', 'mp3', 'pipe:1'],
                       input=pcm, capture_output=True, check=True)
    return p.stdout
