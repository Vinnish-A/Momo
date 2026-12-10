#!/usr/bin/env python3
"""Build v5 site sound assets: audio/sfx/*.mp3 + data/sfx.json.

  ~/.venvs/monika-audio/bin/python build_sfx.py [name ...]

Loudness references (stored in each file, the engine applies gain_db to reach the mix target):
  loops     : integrated -23 LUFS
  one-shots : max momentary (400 ms) -20 LUFS
  grains    : integrated over active parts -23 LUFS
Loops are written as  pre-roll P | body L | tail T  where pre-roll and tail are copies of the body's end/start,
so any decoder delay up to P/T still loops seamlessly with loopStart=P, loopEnd=P+L.
"""
import os, sys, json, subprocess, hashlib
import numpy as np
from scipy import signal
import pyloudnorm as pyln

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import alib
from events import events as find_events

SR = alib.SR
ROOT = '/mnt/f/monika'
CAND = f'{ROOT}/art/v5/audio/candidates/sfx'
SYN = f'{ROOT}/art/v5/audio/sfx/synth'
SITE = f'{ROOT}/v5/site'
OUT = f'{SITE}/audio/sfx'
TMP = '/tmp/claude-1000/s/392772545761/scratchpad/sound/build'
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)

MANIFEST = {e['file']: e for e in json.load(open(f'{CAND}/manifest.json'))}
REF_LOOP = -23.0
REF_SHOT = -20.0
PRE = 0.25   # loop pre-roll / tail (s)

# ---- mix targets (LUFS at the output with master = 1). Rain loudest; music a step under (-27.5, set in the
# engine); small actions a step under that; pings about level with the music.
TARGET = {
    'rain_distant': -26.0, 'rain_window': -29.5, 'rain_gutter': -31.5,       # sum about -23.7
    'room_tone': -47.0, 'lamp_hum': -53.0,
    'realroom': -20.5,                                                        # closer and rougher than the bed
    'thunder': -25.0,
    'pen': -31.0, 'keys': -32.0, 'key': -33.0,
    'page': -29.0, 'erase': -31.5, 'cup_down': -28.5, 'chair': -30.0,
    'ping': -27.5, 'gift': -27.0, 'bell': -26.5, 'drip': -31.0,
    'bed_campfire': -27.0, 'bed_cafe': -28.0, 'bed_library': -28.0,
}


# ------------------------------------------------------------------ dsp helpers
def sos(kind, f, order=4):
    return signal.butter(order, f, kind, fs=SR, output='sos')


def hp(x, f, order=4): return signal.sosfilt(sos('highpass', f, order), x, axis=-1).astype(np.float32)
def lp(x, f, order=4): return signal.sosfilt(sos('lowpass', f, order), x, axis=-1).astype(np.float32)


def peq(x, f0, gain_db, q):
    """RBJ peaking EQ."""
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * q)
    b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1).astype(np.float32)


def shelf_hi(x, f0, gain_db):
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / SR; al = np.sin(w) / 2 * np.sqrt(2)
    cw = np.cos(w); sA = 2 * np.sqrt(A) * al
    b = [A * ((A + 1) + (A - 1) * cw + sA), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - sA)]
    a = [(A + 1) - (A - 1) * cw + sA, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - sA]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=-1).astype(np.float32)


def notch(x, f0, depth_db=-6, q=8):
    return peq(x, f0, depth_db, q)


def quiet_seam_len(x, L, X, span=2.0):
    """Pick a loop length near L whose seam (sample nL of the source) sits in a calm 0.2 s stretch."""
    e = alib.rms_env(x, win=0.01)
    med = np.median(e)
    best, bl = 1e9, L
    for Lc in np.arange(L - span, L + span, 0.01):
        i = int(Lc / 0.01)
        if i + 12 >= len(e) or (Lc + X) * SR > x.shape[1]: continue
        w = e[i - 10:i + 10]
        score = np.abs(w - med).max() + 0.3 * abs(Lc - L)
        if score < best: best, bl = score, round(float(Lc), 2)
    return bl


def seg(x, a, b):
    return x[:, int(a * SR):int(b * SR)].copy()


def fade(x, fi=0.005, fo=0.005):
    x = x.copy(); n = x.shape[1]
    a = min(int(fi * SR), n // 2); b = min(int(fo * SR), n // 2)
    if a: x[:, :a] *= np.linspace(0, 1, a) ** 2
    if b: x[:, -b:] *= np.linspace(1, 0, b) ** 2
    return x


def mono(x): return np.atleast_2d(x).mean(0, keepdims=True)


def stereo(x):
    x = np.atleast_2d(x)
    return np.vstack([x, x]) if x.shape[0] == 1 else x


def gain(x, db): return x * (10 ** (db / 20))


def norm_int(x, target):
    return gain(x, target - alib.lufs(x))


def norm_mom(x, target):
    return gain(x, target - alib.momentary_max(x))


def make_loop(x, L, X):
    """Equal-power crossfade loop of length L (s) from x (needs L+X s)."""
    nL, nX = int(L * SR), int(X * SR)
    assert x.shape[1] >= nL + nX, (x.shape, L, X)
    t = np.linspace(0, np.pi / 2, nX)
    fin, fout = np.sin(t), np.cos(t)
    body = x[:, :nL].copy()
    body[:, :nX] = x[:, :nX] * fin + x[:, nL:nL + nX] * fout
    return body


def periodic(body, P=PRE):
    n = int(P * SR)
    return np.concatenate([body[:, -n:], body, body[:, :n]], axis=1)


def steadiest(x, length, hop=1.0, avoid=None, t_from=0, t_to=None):
    """Start time of the window with the smallest short-term loudness spread and no >10 dB events."""
    st = alib.short_lufs_series(x, win=1.0, hop=hop)
    e = alib.rms_env(x, win=0.05); med = signal.medfilt(e, 41); spikes = np.where(e - med > 10)[0] * 0.05
    best, bt = 1e9, 0
    nwin = int(length / hop)
    end = len(st) - nwin if t_to is None else min(len(st) - nwin, int(t_to / hop))
    for i in range(int(t_from / hop), max(int(t_from / hop) + 1, end)):
        w = st[i:i + nwin]
        s0 = i * hop
        nspk = ((spikes >= s0) & (spikes < s0 + length)).sum()
        score = np.std(w) + 0.5 * (w.max() - w.min()) + 2.0 * nspk
        if avoid and any(a < s0 + length and b > s0 for a, b in avoid): continue
        if score < best: best, bt = score, s0
    return bt, best


# ------------------------------------------------------------------ io + measurement
def write_mp3(name, x, q=4, mono_out=False):
    x = np.atleast_2d(x).astype(np.float32)
    if mono_out: x = mono(x)
    tp = alib.true_peak_db(x)
    red = 0.0
    if tp > -1.0:
        red = -1.0 - tp
        x = gain(x, red)
    wav = f'{TMP}/{name}.wav'
    import soundfile as sf
    sf.write(wav, x.T, SR, subtype='FLOAT')
    mp3 = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-q:a', str(q),
                    '-ar', str(SR), '-map_metadata', '-1', '-write_xing', '1', mp3], check=True)
    return mp3, round(float(red), 2)


def playback(y):
    """How the browser plays it: a mono buffer goes to both speakers (dual mono, +3 dB vs a mono measurement)."""
    return np.vstack([y, y]) if y.shape[0] == 1 else y


def measure(mp3, kind):
    y = alib.load(mp3)
    m = {'dur': round(y.shape[1] / SR, 3), 'ch': int(y.shape[0]), 'bytes': os.path.getsize(mp3),
         'tp': round(alib.true_peak_db(y), 2), 'clip': alib.clip_count(y)}
    m['lufs'] = round(alib.lufs(playback(y)), 2)          # loudness as played (mono counted as dual mono)
    if kind == 'oneshot': m['mom_max'] = round(alib.momentary_max(playback(y)), 2)
    return y, m


def seam_check(y, P, L):
    """Seam analysis on the decoded file: play [P, P+L) twice and inspect the junction."""
    a, n = int(P * SR), int(L * SR)
    body = y[:, a:a + n]
    lp_ = np.concatenate([body, body], axis=1)
    j = n
    m = lp_.mean(0)
    w = int(0.05 * SR)
    def rms(v): return 20 * np.log10(np.sqrt(np.mean(v ** 2)) + 1e-12)
    jump = rms(m[j:j + w]) - rms(m[j - w:j])
    # baseline: same statistic at 200 random non-seam positions inside the body
    rng = np.random.default_rng(0)
    base = []
    for p in rng.integers(w + SR, n - w - SR, 200):
        base.append(abs(rms(m[p:p + w]) - rms(m[p - w:p])))
    # spectral continuity: 8 bands, 250 ms either side
    W = int(0.25 * SR)
    def bands(v):
        f, p = signal.welch(v, SR, nperseg=2048)
        edges = [40, 120, 300, 700, 1500, 3000, 6000, 12000, 20000]
        return np.array([10 * np.log10(p[(f >= edges[i]) & (f < edges[i + 1])].sum() + 1e-20) for i in range(8)])
    sd = np.abs(bands(m[j:j + W]) - bands(m[j - W:j])).max()
    sbase = [np.abs(bands(m[p:p + W]) - bands(m[p - W:p])).max() for p in rng.integers(W + SR, n - W - SR, 60)]
    # sample discontinuity percentile
    d = np.abs(np.diff(m))
    dj = abs(m[j] - m[j - 1])
    pct = float((d < dj).mean() * 100)
    # crossfade-zone level vs whole body (short-term 1 s)
    st = alib.short_lufs_series(body, win=1.0, hop=0.5)
    return {
        'rms_jump_db': round(float(jump), 2), 'rms_jump_baseline_p95': round(float(np.percentile(base, 95)), 2),
        'spec_maxdiff_db': round(float(sd), 2), 'spec_baseline_p95': round(float(np.percentile(sbase, 95)), 2),
        'sample_step_pct': round(pct, 1),
        'st_lufs_range_db': round(float(st.max() - st.min()), 2),
        'first_3s_vs_mean_db': round(float(st[:5].mean() - st.mean()), 2),
    }


def src(rel, a=None, b=None, extra=None):
    e = MANIFEST.get(rel)
    d = {'file': f'art/v5/audio/candidates/sfx/{rel}'}
    if e:
        d.update({'title': e['title'], 'author': e['author'], 'url': e['page_url'], 'license': e['license'],
                  'license_url': e.get('license_url')})
    if a is not None: d['cut'] = [round(a, 3), round(b, 3)]
    if extra: d.update(extra)
    return d


def syn(rel, extra=None):
    p = f'{SYN}/{rel}'
    side = p[:-4] + '.json'
    d = {'file': f'art/v5/audio/sfx/synth/{rel}', 'author': 'original (tools/sound/synth.py)', 'license': 'original work'}
    if os.path.exists(side): d['params'] = json.load(open(side))
    if extra: d.update(extra)
    return d


SOUNDS = {}
REPORT = {}


def _jd(o):
    return o.item() if hasattr(o, 'item') else str(o)


def emit(name, entry):
    SOUNDS[name] = entry
    print(f'[{name}]', json.dumps({k: v for k, v in entry.items() if k not in ('segs', 'ticks', 'source', 'variants')}, ensure_ascii=False, default=_jd))


# ------------------------------------------------------------------ loops
def build_loop(name, x, L, X, bus, target, source, proc, q=4, mono_out=False, start=None):
    body = make_loop(x, L, X)
    body = norm_int(body, REF_LOOP)
    f = periodic(body)
    mp3, red = write_mp3(name, f, q=q, mono_out=mono_out)
    y, m = measure(mp3, 'loop')
    sc = seam_check(y, PRE, L)
    REPORT[name] = {**m, 'seam': sc}
    emit(name, {'file': f'{name}.mp3', 'kind': 'loop', 'bus': bus, 'loop': [PRE, round(PRE + L, 6)],
                'gain_db': round(target - m['lufs'], 2), 'lufs': m['lufs'], 'tp': m['tp'], 'seam': sc,
                'source': source, 'proc': proc})


def rain_distant():
    rel = 'rain_distant/freesound_502692_indoors-day-rainy.mp3'
    x = alib.load(f'{CAND}/{rel}')
    L, X = 90.0, 3.0
    t0, sc = steadiest(x, L + X, t_from=8)
    s = seg(x, t0, t0 + L + X)
    s = hp(s, 70, 2); s = lp(s, 9000, 2)
    s = peq(s, 3200, -2.0, 0.8)          # a touch less presence: it is outside the glass
    build_loop('rain_distant', s, L, X, 'rain', TARGET['rain_distant'], src(rel, t0, t0 + L + X),
               f'hp70/2 lp9k/2 peq3.2k-2; loop {L}s xfade {X}s equal-power', q=4)


def rain_window():
    rel = 'rain_window/freesound_577297_light-rain-window-interior-winter.mp3'
    x = alib.load(f'{CAND}/{rel}')
    L, X = 55.0, 2.5
    t0 = 2.0
    s = seg(x, t0, t0 + L + X)
    s = hp(s, 120, 2)
    s = notch(s, 665, -9, 6); s = notch(s, 353, -5, 7); s = notch(s, 546, -4, 7)   # pane resonances
    L = quiet_seam_len(s, L, X, span=1.5)
    build_loop('rain_window', s, L, X, 'rain', TARGET['rain_window'], src(rel, t0, t0 + L + X),
               f'hp120/2; loop {L}s xfade {X}s', q=4)


def rain_gutter():
    rel = 'rain_gutter/freesound_652260_rain-gutter-long.mp3'
    x = alib.load(f'{CAND}/{rel}')
    L, X = 64.0, 2.5
    # avoid low-frequency events and clipped samples
    clips = np.where(np.abs(x).max(0) > 0.97)[0] / SR
    avoid = [(c - 1, c + 1) for c in clips]
    xl = hp(x, 150, 2)
    t0, sc = steadiest(xl, L + X, avoid=avoid, t_from=5, t_to=300)
    s = seg(xl, t0, t0 + L + X)
    s = mono(s)
    s = lp(s, 5200, 2); s = peq(s, 2500, -2.5, 0.7)      # outside, under the eaves, through glass
    s = notch(s, 668, -7, 7); s = notch(s, 538, -5, 7); s = notch(s, 794, -5, 7)  # downpipe resonances
    L = quiet_seam_len(s, L, X, span=1.5)
    build_loop('rain_gutter', s, L, X, 'rain', TARGET['rain_gutter'], src(rel, t0, t0 + L + X),
               f'hp150/2 mono lp5.2k/2 peq2.5k-2.5; loop {L}s xfade {X}s', q=5, mono_out=True)


def room_tone():
    rel = 'room_tone/freesound_427838_roomtone-bedroom-small-quiet.mp3'
    x = alib.load(f'{CAND}/{rel}')
    L, X = 40.0, 3.0
    t0, sc = steadiest(x, L + X, t_from=3)
    s = seg(x, t0, t0 + L + X)
    s = hp(s, 28, 2)
    for f0 in (59, 92, 118, 120):                         # a 60 Hz-grid hum; her room is on 50 Hz
        s = notch(s, f0, -9, 6)
    build_loop('room_tone', s, L, X, 'room', TARGET['room_tone'], src(rel, t0, t0 + L + X),
               f'hp28/2; loop {L}s xfade {X}s', q=5)


def lamp_hum():
    import soundfile as sf
    rel = 'lamp_hum/lamp_hum_4.wav'
    x, sr = sf.read(f'{SYN}/{rel}', dtype='float32'); x = x.T
    L = x.shape[1] / SR
    body = norm_int(x, REF_LOOP)
    f = periodic(body)
    mp3, red = write_mp3('lamp_hum', f, q=5)
    y, m = measure(mp3, 'loop')
    sc = seam_check(y, PRE, L)
    REPORT['lamp_hum'] = {**m, 'seam': sc}
    emit('lamp_hum', {'file': 'lamp_hum.mp3', 'kind': 'loop', 'bus': 'room', 'loop': [PRE, round(PRE + L, 6)],
                      'gain_db': round(TARGET['lamp_hum'] - m['lufs'], 2), 'lufs': m['lufs'], 'tp': m['tp'], 'seam': sc,
                      'source': syn(rel), 'proc': 'exactly periodic 20 s synth (100 Hz + harmonics + rectifier buzz); no crossfade'})


def realroom():
    """Phone held near the window: mono, band-limited, mid-forward, AGC pumping, handling, faint 50 Hz hum."""
    import soundfile as sf
    rel = 'rain_phone/freesound_205958_rain-window-samsung-app-mono.mp3'
    x = mono(alib.load(f'{CAND}/{rel}'))
    L, X = 9.0, 1.0
    t0 = 0.6
    s = seg(x, t0, t0 + L + X + 1.0)
    s = norm_int(s, -24)
    # phone mic: steep low cut, presence bump, MEMS resonance, top rolled off
    s = hp(s, 210, 4); s = peq(s, 1900, 6.0, 0.9); s = peq(s, 4300, 3.0, 2.0); s = peq(s, 650, 2.0, 1.0)
    s = lp(s, 8500, 4)
    # AGC / limiter of a voice-recorder app: fast attack, slow release, lifts the floor between drops
    env = np.abs(s[0]); a_att, a_rel = np.exp(-1 / (0.003 * SR)), np.exp(-1 / (0.35 * SR))
    g = np.empty_like(env); lvl = 0.0
    for i, v in enumerate(env):
        lvl = a_att * lvl + (1 - a_att) * v if v > lvl else a_rel * lvl + (1 - a_rel) * v
        g[i] = lvl
    thr = np.percentile(g, 60)
    comp = np.minimum(1.0, (thr / (g + 1e-9)) ** 0.55)
    s = s * comp
    s = norm_int(s, -24)
    s = np.tanh(s * 3.2) / 3.2 * 1.05                  # small-capsule saturation on drop transients
    n = s.shape[1]
    # handling noise (synth), knocks included
    h, _ = sf.read(f'{SYN}/handling/handling_2.wav', dtype='float32')
    h = np.atleast_2d(h if h.ndim == 1 else h.mean(1))[:, :n]
    if h.shape[1] < n: h = np.pad(h, ((0, 0), (0, n - h.shape[1])))
    h = hp(h, 60, 2)
    h = gain(h, (-24 - 17) - alib.lufs(h))           # about 17 LU under the rain
    # mains hum through the phone's preamp: 50 Hz with odd harmonics (ground loop), faint
    hum, _ = sf.read(f'{SYN}/electric/electric_1.wav', dtype='float32')
    hum = np.atleast_2d(hum.mean(1) if hum.ndim == 2 else hum)
    reps = int(np.ceil(n / hum.shape[1])) + 1
    hum = np.tile(hum, reps)[:, :n]
    hum = hp(hum, 40, 2)
    hum = gain(hum, (-24 - 21) - alib.lufs(hum))      # about 21 LU under: felt, not heard as a tone
    # the phone's own self-noise
    rng = np.random.default_rng(11)
    hiss = hp(lp(rng.standard_normal((1, n)).astype(np.float32), 9000, 2), 1500, 2)
    hiss = gain(hiss, (-24 - 26) - alib.lufs(hiss))
    mix = s + h + hum + hiss
    mix = hp(mix, 35, 2)
    mix = mix[:, :int((L + X) * SR)]
    build_loop('realroom', mix, L, X, 'realroom', TARGET['realroom'], src(rel, t0, t0 + L + X, {
        'with': [syn('handling/handling_2.wav'), syn('electric/electric_1.wav')]}),
        'mono; hp210/4 peq1.9k+6 peq4.3k+3 peq650+2 lp8.5k/4; AGC 3ms/350ms; tanh sat; + handling -17LU + 50Hz odd-harm hum -21LU + hiss -26LU; loop 9s', q=4, mono_out=True)


# ------------------------------------------------------------------ one-shots
def oneshots(name, picks, bus, proc_fn, proc_txt, q=3, mono_out=False):
    variants = []
    for k, (rel, a, b) in enumerate(picks, 1):
        x = alib.load(f'{CAND}/{rel}') if not rel.startswith('synth:') else None
        if x is None:
            import soundfile as sf
            x, _ = sf.read(f'{SYN}/{rel[6:]}', dtype='float32'); x = np.atleast_2d(x.T if x.ndim == 2 else x)
            s = x if a is None else seg(x, a, b)
            source = syn(rel[6:])
        else:
            s = seg(x, a, b)
            source = src(rel, a, b)
        s = proc_fn(s)
        s = fade(s, 0.005, 0.03)
        s = norm_mom(s, REF_SHOT)
        fn = f'{name}_{k}' if len(picks) > 1 else name
        mp3, red = write_mp3(fn, s, q=q, mono_out=mono_out)
        y, m = measure(mp3, 'oneshot')
        # leading silence the decoder adds/keeps, for runtime calibration
        lead = first_sound(s)
        REPORT[fn] = m
        variants.append({'file': f'{fn}.mp3', 'gain_db': round(TARGET[name] - m['mom_max'], 2), 'lufs': m['lufs'],
                         'mom_max': m['mom_max'], 'tp': m['tp'], 'dur': m['dur'],
                         'source': source})
    emit(name, {'kind': 'oneshot', 'bus': bus, 'gain_db': round(TARGET[name] - REF_SHOT, 2), 'proc': proc_txt,
                'variants': variants})


def first_sound(x, thr_db=-50):
    m = np.abs(mono(x)[0]); pk = m.max()
    idx = np.where(m > pk * 10 ** (thr_db / 20))[0]
    return round(idx[0] / SR, 4) if len(idx) else 0.0


def page():
    rel = 'page_turn/freesound_444814_pages-being-turned.mp3'
    oneshots('page', [(rel, 18.95, 20.25), (rel, 22.15, 23.05), (rel, 13.98, 15.30)], 'actions',
             lambda s: lp(hp(s, 140, 2), 12000, 2), 'hp140/2 lp12k/2, fade 5/30 ms')


def erase():
    rel = 'eraser/freesound_383861_pencil-eraser-erasing.mp3'
    oneshots('erase', [(rel, 6.55, 8.35), (rel, 2.15, 3.70)], 'actions',
             lambda s: lp(hp(s, 180, 2), 11000, 2), 'hp180/2 lp11k/2')


def cup_down():
    rel = 'cup_set_down/freesound_839346_ceramic-mug-wooden-table.mp3'
    oneshots('cup_down', [(rel, 6.38, 7.35), (rel, 9.43, 10.40)], 'actions',
             lambda s: stereo(hp(s, 60, 2)), 'hp60/2, mono source', mono_out=True)


def chair():
    a = 'chair_creak/freesound_595893_sitting-on-office-chair.mp3'
    b = 'chair_creak/freesound_767051_office-chair-creaking.mp3'
    oneshots('chair', [(a, 0.58, 1.70), (a, 5.93, 8.30), (b, 9.53, 11.90)], 'actions',
             lambda s: lp(hp(s, 70, 2), 10000, 2), 'hp70/2 lp10k/2', mono_out=True)


def thunder():
    def proc(s):
        s = hp(s, 28, 2); s = lp(s, 2600, 2)       # heard through a closed window
        s = fade(s, 0.08, 4.0)
        return s
    oneshots('thunder', [('thunder_distant/freesound_347562_distant-thunder-clap-gentle.mp3', 0.0, 18.4),
                         ('thunder_distant/freesound_581125_distant-thunder-4.mp3', 0.0, 20.3),
                         ('thunder_distant/freesound_361401_distant-thunder-long.mp3', 317.7, 346.0)], 'rain',
             proc, 'hp28/2 lp2.6k/2 (through glass), fade 80 ms / 4 s', q=4)


def drip():
    rel = 'water_drip/freesound_536113_water-drop-single.mp3'
    oneshots('drip', [(rel, 0.03, 0.50)], 'ui', lambda s: lp(hp(s, 200, 2), 7500, 2), 'hp200 lp7.5k; single drop')


def synth_ui():
    oneshots('ping', [('synth:chat_ping/chat_ping_1.wav', None, None)], 'ui', lambda s: lp(s, 6000, 2), 'synth soft single 1318 Hz, lp6k')
    oneshots('gift', [('synth:gift_chime/gift_chime_2.wav', None, None)], 'ui', lambda s: s, 'synth pentatonic chime')
    oneshots('bell', [('synth:pomodoro_bell/pomodoro_bell_4.wav', None, None)], 'ui', lambda s: s, 'music box playing her motif (Bb Eb F G)')


# ------------------------------------------------------------------ grains (pen phrases, typing bursts, key ticks)
def phrases(x, min_len, max_len, quiet_db=7, quiet_ms=25, exclude=()):
    """Cut a continuous take into phrases at quiet points (between strokes/keys)."""
    win = 0.005
    e = alib.rms_env(x, win=win)
    floor = np.percentile(e, 10)
    quiet = e < floor + quiet_db
    # runs of quiet frames long enough to cut inside
    q_need = int(quiet_ms / 1000 / win)
    cuts = []
    i = 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if j - i >= q_need: cuts.append(((i + j) / 2) * win)
            i = j
        else:
            i += 1
    out = []
    a = cuts[0] if cuts else 0
    for c in cuts[1:]:
        L = c - a
        if L < min_len: continue
        if L > max_len:
            a = c; continue
        if not any(ea < c and eb > a for ea, eb in exclude):
            out.append((a, c))
        a = c
    # trim each phrase so it starts on its first stroke (<= 8 ms lead) and ends 30 ms after its last
    act = e > floor + quiet_db + 3
    trimmed = []
    for a, c in out:
        i0, i1 = int(a / win), int(c / win)
        idx = np.where(act[i0:i1])[0]
        if not len(idx): continue
        s0 = max(a, (i0 + idx[0]) * win - 0.008); s1 = min(c, (i0 + idx[-1] + 1) * win + 0.03)
        if s1 - s0 >= min_len * 0.7: trimmed.append((round(s0, 4), round(s1, 4)))
    return trimmed, floor


def build_grains(name, x, segs, bus, target, source, proc, gap=0.12, q=4, ticks=None):
    """Concatenate segments with silence between; return entry with offsets."""
    g = np.zeros((x.shape[0], int(gap * SR)), np.float32)
    parts, table = [g], []
    t = gap
    for a, b in segs:
        s = fade(seg(x, a, b), 0.004, 0.006)
        table.append([round(t, 4), round(b - a, 4)])
        parts += [s, g]; t += (b - a) + gap
    ttab = []
    if ticks:
        for a, b in ticks:
            s = fade(seg(x, a, b), 0.002, 0.02)
            ttab.append([round(t, 4), round(b - a, 4)])
            parts += [s, g]; t += (b - a) + gap
    full = np.concatenate(parts, axis=1)
    # loudness reference: integrated over the phrase material only
    act = np.concatenate([seg(x, a, b) for a, b in segs], axis=1)
    full = gain(full, REF_LOOP - alib.lufs(act))
    tick_mom = None
    if ticks:
        tick_mom = float(np.median([alib.momentary_max(gain(seg(x, a, b), REF_LOOP - alib.lufs(act))) for a, b in ticks]))
    mp3, red = write_mp3(name, full, q=q, mono_out=True)
    y, m = measure(mp3, 'grains')
    lead = first_sound(full)
    # measure the decoded phrases as played (dual mono) and set gains from that
    yp = playback(y)
    act_y = np.concatenate([yp[:, int(o * SR):int((o + d) * SR)] for o, d in table], axis=1)
    m['lufs_active'] = round(alib.lufs(act_y), 2)
    REPORT[name] = {**m, 'n_segs': len(table), 'n_ticks': len(ttab), 'lead': lead}
    entry = {'file': f'{name}.mp3', 'kind': 'grains', 'bus': bus, 'gain_db': round(target - m['lufs_active'], 2),
             'lead': lead, 'segs': table, 'source': source, 'proc': proc, 'lufs_active': m['lufs_active']}
    if ttab:
        tm = float(np.median([alib.momentary_max(yp[:, int(o * SR):int((o + d) * SR)]) for o, d in ttab]))
        entry['ticks'] = ttab
        entry['tick_gain_db'] = round(TARGET['key'] - tm, 2)
        m['tick_mom_median'] = round(tm, 2)
    emit(name, entry)


def pen():
    rel = 'pen_writing/freesound_833488_mechanical-pencil-writing-long.mp3'
    x = alib.load(f'{CAND}/{rel}')
    x = hp(x, 230, 4)                  # drops the rumble and the low glide around 12-16 s
    x = shelf_hi(x, 6500, -3.0)        # the stream mic is half a metre away, not on the paper
    x = lp(x, 13000, 2)
    segs, floor = phrases(x, 0.55, 2.6, quiet_db=6, quiet_ms=20, exclude=[(0, 0.8)])
    # drop phrases with odd peaks (taps on the desk) — keep the body of the distribution
    pk = np.array([alib.peak_db(seg(x, a, b)) for a, b in segs])
    lo, hi = np.percentile(pk, 3), np.percentile(pk, 95)
    segs = [s for s, p in zip(segs, pk) if lo <= p <= hi]
    print(f'pen: {len(segs)} phrases, total {sum(b - a for a, b in segs):.1f}s, floor {floor:.1f}')
    build_grains('pen', x, segs, 'actions', TARGET['pen'], src(rel),
                 'hp230/4 hishelf6.5k-3 lp13k/2; phrases cut at quiet points 0.55-2.6 s; 4/6 ms fades')


def keys():
    rel = 'keyboard_typing/freesound_721033_quiet-typing-laptop.mp3'
    x = alib.load(f'{CAND}/{rel}')
    x = hp(x, 140, 2); x = lp(x, 12000, 2)
    segs, floor = phrases(x, 0.6, 2.4, quiet_db=6, quiet_ms=60)
    # single key ticks: isolated onsets, 90 ms each
    ev, fl = find_events(x, thr=16, end_db=6, win=0.005, min_len=0.01, merge=0.03)
    ticks = []
    for k, (a, b) in enumerate(ev):
        prev_ = ev[k - 1][1] if k else -1
        nxt = ev[k + 1][0] if k < len(ev) - 1 else 1e9
        if a - prev_ > 0.06 and nxt - a > 0.11:
            ticks.append((max(0, a - 0.004), a + 0.10))
    rng = np.random.default_rng(3)
    if len(ticks) > 36:
        ticks = [ticks[i] for i in sorted(rng.choice(len(ticks), 36, replace=False))]
    print(f'keys: {len(segs)} bursts, {len(ticks)} ticks')
    build_grains('keys', x, segs, 'actions', TARGET['keys'], src(rel), 'hp140/2 lp12k/2; bursts at gaps >=60 ms; ticks: isolated onsets 104 ms', ticks=ticks)


# ------------------------------------------------------------------ white-noise beds (点播)
def beds():
    for name, rel, L, proc in [
        ('bed_campfire', 'bed_campfire/freesound_779877_wood-fire-crackling-near.mp3', 50.0, lambda s: lp(hp(s, 60, 2), 11000, 2)),
        ('bed_cafe', 'bed_cafe/freesound_422097_restaurant-crowded-saopaulo.mp3', 50.0, lambda s: lp(hp(s, 90, 2), 9000, 2)),
        ('bed_library', 'bed_library/freesound_620683_quiet-library-no-voices.mp3', 50.0, lambda s: lp(hp(s, 60, 2), 12000, 2)),
    ]:
        x = alib.load(f'{CAND}/{rel}')
        X = 2.5
        t0, sc = steadiest(x, L + X, t_from=5)
        s = proc(seg(x, t0, t0 + L + X))
        build_loop(name, s, L, X, 'bed', TARGET[name], src(rel, t0, t0 + L + X), f'loop {L}s xfade {X}s', q=5)


ALL = {'rain_distant': rain_distant, 'rain_window': rain_window, 'rain_gutter': rain_gutter, 'room_tone': room_tone,
       'lamp_hum': lamp_hum, 'realroom': realroom, 'page': page, 'erase': erase, 'cup_down': cup_down, 'chair': chair,
       'thunder': thunder, 'drip': drip, 'synth_ui': synth_ui, 'pen': pen, 'keys': keys, 'beds': beds}

if __name__ == '__main__':
    names = sys.argv[1:] or list(ALL)
    jp = f'{SITE}/data/sfx.json'
    old = json.load(open(jp)) if os.path.exists(jp) else {'sounds': {}}
    oldrep = json.load(open(f'{TMP}/report.json')) if os.path.exists(f'{TMP}/report.json') else {}
    for n in names:
        ALL[n]()
    sounds = old.get('sounds', {}); sounds.update(SOUNDS)
    order = ['rain_distant', 'rain_window', 'rain_gutter', 'room_tone', 'lamp_hum', 'realroom', 'thunder', 'pen', 'keys',
             'page', 'erase', 'cup_down', 'chair', 'ping', 'gift', 'bell', 'drip', 'bed_campfire', 'bed_cafe', 'bed_library']
    sounds = {k: sounds[k] for k in order if k in sounds} | {k: v for k, v in sounds.items() if k not in order}
    doc = {
        'version': 1,
        'base': 'audio/sfx/',
        'note': 'Built by the sound agent. gain_db brings each file from its reference loudness to its mix target. '
                'Loops: play [loop[0], loop[1]) with AudioBufferSourceNode.loopStart/loopEnd. Grains: segs are [offset, dur] '
                'in the sprite; lead is the time of the first sound, used to correct decoder delay at runtime.',
        'ref': {'loop_lufs': REF_LOOP, 'oneshot_momentary_lufs': REF_SHOT},
        'targets_lufs': TARGET,
        'sounds': sounds,
    }
    os.makedirs(os.path.dirname(jp), exist_ok=True)
    json.dump(doc, open(jp, 'w'), ensure_ascii=False, indent=1, default=_jd)
    oldrep.update(REPORT)
    json.dump(oldrep, open(f'{TMP}/report.json', 'w'), indent=1, default=_jd)
    print('wrote', jp)
