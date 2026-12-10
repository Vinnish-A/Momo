"""Post-processing so the voice sits close to a mic in a quiet room at night.

chain: high-pass 70 Hz -> trim (keeps breaths) -> [call: soft out-breath] -> proximity warmth (+2 dB low shelf at 180 Hz)
       -> gentle low-pass 9 kHz -> small-room reverb (about 10 % wet)
       -> loudness to -20 LUFS -> peak guard -3 dBFS -> short fades
"""
import io
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
from scipy.ndimage import maximum_filter1d

try:
    import pyloudnorm as pyln
except Exception:  # pragma: no cover
    pyln = None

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


def trim(x, sr=SR, single=False, inhale_max=0.6, breath_max=0.45, pad=0.04, max_gap=0.35):
    """Cut silence at both ends, keeping a breath on either side.

    Speech = frames within 28 dB of the loudest frame. Next to the speech we
    keep contiguous low-level sound (within 40 dB of the peak: an inhale
    before, a breath or decay after; the model's noise floor sits ~45 dB
    down) for at most `inhale_max` / `breath_max` seconds.
    single=True (a name on its own): anything after a pause longer than
    `max_gap` is a stray syllable or mouth noise and is dropped."""
    db, h = frame_db(x, sr)
    top = db.max()
    speech = np.where(db > top - 28)[0]
    if len(speech) == 0:
        return x
    loud = int(np.argmax(db))
    if single:
        g = int(max_gap * sr / h)
        # cluster around the loudest frame
        idx = list(speech)
        i = idx.index(min(idx, key=lambda k: abs(k - loud)))
        lo = hi = i
        while lo > 0 and idx[lo] - idx[lo - 1] <= g:
            lo -= 1
        while hi < len(idx) - 1 and idx[hi + 1] - idx[hi] <= g:
            hi += 1
        first, last = idx[lo], idx[hi]
    else:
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


def loudness_normalise(x, sr=SR, target=TARGET_LUFS):
    lufs = None
    if pyln is not None and len(x) > 0.45 * sr:
        try:
            lufs = pyln.Meter(sr).integrated_loudness(x)
        except Exception:
            lufs = None
    if lufs is None or not np.isfinite(lufs):
        # short clip: approximate from the RMS of its active frames (K-weighting ~ +0.7 dB for speech)
        db, _ = frame_db(x, sr)
        act = db[db > db.max() - 25]
        lufs = float(np.mean(act)) - 0.7 if len(act) else -60.0
    x = x * 10 ** ((target - lufs) / 20)
    peak = np.max(np.abs(x)) + 1e-9
    lim = 10 ** (PEAK_DBFS / 20)
    if peak > lim:
        x = x * (lim / peak)
    return x


def _lpc(x, order):
    """autocorrelation LPC (Levinson-Durbin); returns a with a[0] = 1."""
    r = np.correlate(x, x, 'full')[len(x) - 1: len(x) + order]
    r[0] *= 1.0001
    a = np.zeros(order + 1)
    a[0], e = 1.0, r[0]
    for i in range(1, order + 1):
        k = -(r[i] + np.dot(a[1:i], r[i - 1:0:-1])) / e
        a[1:i] = a[1:i] + k * a[i - 1:0:-1]
        a[i] = k
        e *= 1 - k * k
    return a


def tail_breath(x, sr=SR, level_db=-24.0, length=0.48, seed=11):
    """Add a soft out-breath after the last syllable: the final vowel let go
    unvoiced. Noise shaped by the vowel's own (bandwidth-widened) LPC
    envelope, fading in under the voice decay and dying away over ~0.4 s.
    level_db: loudest 100 ms of the breath relative to the voice's active RMS."""
    db, h = frame_db(x, sr)
    top = db.max()
    sp = np.where(db > top - 28)[0]
    if len(sp) == 0:
        return x
    end = (sp[-1] + 1) * h
    win = x[max(0, end - int(0.08 * sr)): end - int(0.01 * sr)]
    if len(win) < int(0.03 * sr):
        return x
    a = _lpc(win * np.hanning(len(win)), 18)
    a = a * (0.93 ** np.arange(len(a)))  # widen formants: breathier, less vowel-like
    rng = np.random.default_rng(seed)
    n = int(length * sr)
    noise = rng.standard_normal(n)
    br = 0.75 * lfilter([1.0], a, noise) + 0.25 * noise * np.std(lfilter([1.0], a, noise))
    br = sosfilt(butter(2, [300, 6500], 'bp', fs=sr, output='sos'), br)
    t = np.arange(n) / sr
    att, hold = 0.09, 0.04
    env = np.where(t < att, 0.5 - 0.5 * np.cos(np.pi * t / att), np.exp(-np.maximum(t - att - hold, 0) / 0.12))
    env *= np.clip((length - t) / 0.08, 0, 1)
    br *= env
    voice_rms = 10 ** (np.mean(db[db > top - 25]) / 20)
    k = int(0.1 * sr)
    loud = max(np.sqrt(np.mean(br[i:i + k] ** 2)) for i in range(0, n - k, k // 4)) + 1e-12
    br *= voice_rms * 10 ** (level_db / 20) / loud
    start = max(0, end - int(0.05 * sr))
    y = np.concatenate([x, np.zeros(max(0, start + n - len(x)))])
    y[start:start + n] += br
    return y


def process(x, sr=SR, wet=0.10, single=False, breath_db=None):
    x = np.asarray(x, dtype=np.float64).flatten()
    x = x - np.mean(x)
    # high-pass first: the model leaves sub-bass drift that would fool the trim
    x = sosfilt(butter(2, 70, 'hp', fs=sr, output='sos'), np.concatenate([np.zeros(240), x]))[240:]
    x = trim(x, sr, single=single)
    if breath_db is not None:
        x = tail_breath(x, sr, breath_db)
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
    return np.concatenate([np.zeros(int(0.05 * sr)), x, np.zeros(int(0.05 * sr))]).astype(np.float32)


def to_wav(x, sr=SR):
    import soundfile as sf
    b = io.BytesIO()
    sf.write(b, x, sr, format='WAV', subtype='PCM_16')
    return b.getvalue()


def to_mp3(x, sr=SR, kbps=96):
    """encode with ffmpeg/libmp3lame; resampled to 44.1 kHz for broad decoder support."""
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0',
                        '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-f', 'mp3', 'pipe:1'],
                       input=pcm, capture_output=True, check=True)
    return p.stdout
