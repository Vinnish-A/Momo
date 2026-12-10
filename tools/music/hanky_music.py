#!/usr/bin/env python3
"""丢手绢 music: an original creepy nursery chant on a worn music box.

Run with the audio venv:  ~/.venvs/monika-audio/bin/python hanky_music.py [OUTDIR]
Writes hanky_loop.mp3 (seamless ~22.9 s), hanky_slow.mp3 (slowed, detuned, distorted, seamless ~28.6 s),
hanky_stop.mp3 (the mechanism jamming: hard stop) and hanky_turn.mp3 (the sting when the circle turns).

Timbres: GeneralUser GS v2 (music box preset 10, celesta preset 8; free for any music creation),
VCSL glockenspiel and claps (Versilian Community Sample Library, CC0). Everything else synthesized here.
The tune is ours: la-pentatonic chant in 4/4 on 「手绢手绢落在谁，不许回头不许说」, Dm / E (harmonic minor) interlude.
In bar 4 the last note (说) is missing: the comb has lost that tine, and every voice rests on that beat.
"""
import os, sys, glob, subprocess, math
import numpy as np
import soundfile as sf
import fluidsynth
import pyloudnorm as pyln
from pedalboard import Pedalboard, Reverb, HighpassFilter, LowpassFilter, Distortion, Compressor, Limiter, Resample, Gain, PeakFilter

SR = 44100
GU = os.path.expanduser('~/.cache/monika-audio/sf/GeneralUser-GS.sf2')
VCSL = sys.argv[2] if len(sys.argv) > 2 else '/tmp/claude-1000/s/392772545761/scratchpad/dl_vcsl'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/mnt/f/monika/v5/site/audio/games'
WAV = '/tmp/claude-1000/s/392772545761/scratchpad/games/hk_wav'
os.makedirs(OUT, exist_ok=True); os.makedirs(WAV, exist_ok=True)

PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    n = PC[s[0]]; i = 1
    if s[1] in '#b': n += 1 if s[1] == '#' else -1; i = 2
    return 12 * (int(s[i:]) + 1) + n

# ------------------------------------------------------------------ score (beats = quarter notes; 4/4; 8 bars = 32 beats)
E8 = 0.5
CH1 = ['手', '绢', '手', '绢', '落', '在', '谁']
CH2 = ['不', '许', '回', '头', '不', '许', '说']
RH = [0, .5, 1, 1.5, 2, 2.5, 3]          # six eighths and a quarter
MEL = [  # (bar, pitches)  one pitch per syllable; None = the missing tine
    (0, ['E5', 'E5', 'C5', 'E5', 'D5', 'C5', 'A4']),
    (1, ['C5', 'D5', 'E5', 'G5', 'E5', 'D5', 'E5']),
    (2, ['A5', 'A5', 'G5', 'A5', 'C6', 'A5', 'G5']),
    (3, ['D5', 'E5', 'G5', 'E5', 'D5', 'C5', None]),
    (6, ['E6', 'E6', 'C6', 'E6', 'D6', 'C6', 'A5']),
    (7, ['C6', 'D6', 'E6', 'G6', 'E6', 'D6', 'E6']),
]
ARP = [(4, ['D5', 'F5', 'A5', 'F5', 'D5', 'F5', 'A5', 'C6']), (5, ['E5', 'G#5', 'B5', 'G#5', 'E5', 'G#5', 'B5', 'D6'])]
# accompaniment, per bar: (beat-in-bar, [notes])
ACC = {
    0: [(0, ['A3']), (1, ['C4', 'E4']), (2, ['E3']), (3, ['C4', 'E4'])],
    1: [(0, ['A3']), (1, ['C4', 'E4']), (2, ['G3']), (3, ['B3', 'E4'])],
    2: [(0, ['F3']), (1, ['A3', 'C4']), (2, ['C4']), (3, ['A3', 'C4'])],
    3: [(0, ['D3']), (1, ['F3', 'A3']), (2, ['E3'])],                 # beat 4: the hole
    4: [(0, ['D3']), (2, ['A3'])],
    5: [(0, ['E3']), (2, ['B3'])],
    6: [(0, ['A3']), (1, ['C4', 'E4']), (2, ['E3']), (3, ['C4', 'E4'])],
    7: [(0, ['A3']), (1, ['C4', 'E4']), (2, ['E3']), (3, ['G#3', 'B3'])],
}
CLAP_BARS = [0, 1, 2, 3, 6, 7]
BEATS = 32

def score():
    """-> list of dicts {b, k, v, layer}"""
    ev = []
    for bar, ps in MEL:
        for r, p in zip(RH, ps):
            if p is None: continue
            ev.append(dict(b=bar * 4 + r, k=midi(p), v=96 if r in (0, 2) else 84, layer='mel', bar=bar))
    for bar, ps in ARP:
        for i, p in enumerate(ps):
            ev.append(dict(b=bar * 4 + i * E8, k=midi(p), v=80 if i % 4 == 0 else 66, layer='arp', bar=bar))
    for bar, hits in ACC.items():
        for bi, ns in hits:
            for p in ns:
                ev.append(dict(b=bar * 4 + bi, k=midi(p), v=72 if len(ns) == 1 else 58, layer='acc', bar=bar))
    return ev

# ------------------------------------------------------------------ one-shots
_fs = {}
def oneshot(preset, k, v, hold=2.4, tail=1.6):
    key = (preset, k, v)
    if key in _fs: return _fs[key]
    fs = fluidsynth.Synth(gain=0.6, samplerate=SR, **{'synth.reverb.active': 0, 'synth.chorus.active': 0})
    sid = fs.sfload(GU); fs.program_select(0, sid, 0, preset)
    fs.noteon(0, k, v)
    a = fs.get_samples(int(hold * SR)); fs.noteoff(0, k); b = fs.get_samples(int(tail * SR))
    fs.delete()
    x = np.concatenate([a, b]).astype(np.float32).reshape(-1, 2).T / 32768.0
    _fs[key] = x
    return x

def load48(path):
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    x = x.T
    if sr != SR:
        n = int(x.shape[1] * SR / sr)
        x = np.vstack([np.interp(np.linspace(0, x.shape[1] - 1, n), np.arange(x.shape[1]), c) for c in x]).astype(np.float32)
    if x.shape[0] == 1: x = np.vstack([x, x])
    return x

GLOCK = {}
for f in glob.glob(os.path.join(VCSL, 'glock_soft_*.wav')):
    nm = os.path.basename(f).split('_')[2]
    GLOCK[midi(nm)] = load48(f)
CLAPS = [load48(f) for f in sorted(glob.glob(os.path.join(VCSL, 'Clap_rr*.wav')))]

def repitch(x, ratio):
    """play x faster by ratio (pitch up by ratio)"""
    if abs(ratio - 1) < 1e-5: return x
    n = int(x.shape[1] / ratio)
    pos = np.arange(n) * ratio
    return np.vstack([np.interp(pos, np.arange(x.shape[1]), c) for c in x]).astype(np.float32)

def glock(k):
    root = min(GLOCK, key=lambda r: abs(r - k))
    return repitch(GLOCK[root], 2 ** ((k - root) / 12))

def place(buf, x, t, gain=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= buf.shape[1]: return
    if i < 0: x = x[:, -i:]; i = 0
    n = min(x.shape[1], buf.shape[1] - i)
    l = math.cos((pan + 1) * math.pi / 4) * 1.414; r = math.sin((pan + 1) * math.pi / 4) * 1.414
    buf[0, i:i + n] += x[0, :n] * gain * l
    buf[1, i:i + n] += x[1, :n] * gain * r

def db(v): return 10 ** (v / 20)

def click(rnd, amp):
    n = int(0.006 * SR)
    w = rnd.standard_normal(n).astype(np.float32) * np.exp(-np.arange(n) / (0.0012 * SR))
    # crude bandpass: difference of two one-pole lowpasses
    def lp(sig, fc):
        a = math.exp(-2 * math.pi * fc / SR); y = np.zeros_like(sig); acc = 0.0
        for i, s in enumerate(sig): acc = a * acc + (1 - a) * s; y[i] = acc
        return y
    b = lp(w, 6500) - lp(w, 2200)
    return np.vstack([b, b]) * amp

# ------------------------------------------------------------------ periodic tape transport (integer cycles per loop => seamless)
def transport(x, L, wow, flutter, drift, seed):
    rnd = np.random.default_rng(seed)
    n = x.shape[1]; t = np.arange(n) / SR
    fw = max(1, round(0.42 * L)) / L; ff = max(1, round(5.6 * L)) / L
    rate = 1 + wow * np.sin(2 * np.pi * fw * t + rnd.uniform(0, 6.28)) + flutter * np.sin(2 * np.pi * ff * t + rnd.uniform(0, 6.28))
    for h in range(1, 6):   # slow irregular drift, still periodic in L
        rate += drift / h * np.sin(2 * np.pi * h / L * t + rnd.uniform(0, 6.28)) * rnd.uniform(0.4, 1)
    pos = np.cumsum(rate); pos -= pos[0]
    # keep the average speed exactly 1 so the loop length doesn't change
    pos = pos * ((n - 1) / pos[-1]) if pos[-1] > 0 else pos
    idx = np.arange(n)
    return np.vstack([np.interp(pos, idx, c) for c in x]).astype(np.float32)

def mp3(x, name, lufs, peak_db=-1.0, loud=None):
    meter = pyln.Meter(SR)
    l = meter.integrated_loudness(x.T.astype(np.float64)) if loud is None else loud
    x = x * db(lufs - l)
    pk = np.abs(x).max()
    if pk > db(peak_db):
        x = Pedalboard([Limiter(threshold_db=peak_db - 0.3, release_ms=80)])(x, SR)
        x = np.clip(x, -db(peak_db), db(peak_db))
    wav = os.path.join(WAV, name + '.wav'); sf.write(wav, x.T, SR, subtype='PCM_24')
    out = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '160k', '-ar', str(SR), out], check=True)
    print(f'{name}: {x.shape[1] / SR:.3f}s  lufs {meter.integrated_loudness(x.T.astype(np.float64)):.1f}  peak {20 * np.log10(np.abs(x).max() + 1e-9):.1f} dBFS -> {out}')
    return x

# ------------------------------------------------------------------ the loop (main / slow)
def render_loop(slow=False):
    bpm = 84 * (0.78 if slow else 1.0)
    spb = 60 / bpm
    L = BEATS * spb
    rnd = np.random.default_rng(17 if not slow else 29)
    keyerr = {k: rnd.uniform(-1, 1) for k in range(30, 110)}      # each tine of this old comb is a little off, always the same way
    detune_g = -70 if slow else 0
    cyc = 3
    n = int(L * SR * cyc + 4 * SR)
    box = np.zeros((2, n), np.float32); cel = np.zeros_like(box); gl = np.zeros_like(box); cl = np.zeros_like(box); mech = np.zeros_like(box)
    ev = score()
    # per-note decisions made once, then repeated identically in every cycle (so the middle cycle loops)
    plan = []
    for e in ev:
        jit = rnd.normal(0, 0.006 if not slow else 0.014)
        cents = detune_g + keyerr[e['k']] * (6 if not slow else 14) + rnd.normal(0, 2 if not slow else 11)
        drop = slow and e['layer'] == 'acc' and rnd.random() < 0.1
        plan.append((e, jit, cents, drop))
    # slow: one tine catches and strikes twice (bar 6, the B5)
    for c in range(cyc):
        t0 = c * L
        for e, jit, cents, drop in plan:
            if drop: continue
            t = t0 + e['b'] * spb + jit
            ratio = 2 ** (cents / 1200)
            pan = np.clip((e['k'] - 72) / 30, -0.55, 0.55)
            vel = e['v']
            x = repitch(oneshot(10, e['k'], vel), ratio)
            g = {'mel': 1.0, 'arp': 0.62, 'acc': 0.55}[e['layer']]
            place(box, x, t, g, pan)
            if e['layer'] == 'mel':
                place(cel, repitch(oneshot(8, e['k'] - 12, 70), ratio * 2 ** (-9 / 1200)), t + 0.004, 0.42, -pan * 0.6)
                if e['bar'] >= 6 and not slow:
                    place(gl, repitch(glock(e['k']), ratio), t + 0.002, 0.16, pan * 0.4)
            place(mech, click(rnd, 0.012 if not slow else 0.02), t - 0.007, 1.0, pan)
            if slow and e['layer'] == 'arp' and e['bar'] == 5 and e['k'] == midi('B5'):
                place(box, x, t + 0.11, 0.45, pan)     # the stuck tine
        # children clapping, far away (small hands: pitched up), on 2 and 4 of the chant bars; never on the hole
        clappers = 4 if not slow else 1
        for bar in CLAP_BARS:
            for bi in (1, 3):
                if bar == 3 and bi == 3: continue
                for kid in range(clappers):
                    if slow and rnd.random() < 0.35: continue
                    cx = CLAPS[int(rnd.integers(len(CLAPS)))]
                    cx = repitch(cx, rnd.uniform(1.10, 1.22))
                    late = rnd.normal(0.018, 0.016) if not slow else rnd.normal(0.06, 0.04)
                    place(cl, cx, t0 + (bar * 4 + bi) * spb + late, rnd.uniform(0.6, 1.0), rnd.uniform(-0.7, 0.7))
    # governor whirr: band noise breathing at the spring's rate (very low)
    nz = rnd.standard_normal((2, n)).astype(np.float32)
    whirr = Pedalboard([HighpassFilter(700), LowpassFilter(1500)])(nz, SR)
    tt = np.arange(n) / SR
    whirr *= (0.6 + 0.4 * np.sin(2 * np.pi * (round(17 * L) / L) * tt)) * 0.004
    # stems -> mix
    box = Pedalboard([HighpassFilter(160), PeakFilter(2800, 2.5, 0.8)])(box, SR)
    cel = Pedalboard([HighpassFilter(140), LowpassFilter(5200)])(cel, SR)
    cl = Pedalboard([HighpassFilter(380), LowpassFilter(1900 if not slow else 1300),
                     Reverb(room_size=0.8, damping=0.65, wet_level=0.6, dry_level=0.18, width=1.0)])(cl, SR) * db(-22 if not slow else -18)
    mix = box + cel + gl + mech + whirr + cl
    if slow:
        # a low beating drone under it (A1 against a flat second), slowly breathing
        dr = (np.sin(2 * np.pi * 55.0 * tt) + 0.7 * np.sin(2 * np.pi * 58.27 * tt) + 0.25 * np.sin(2 * np.pi * 110.0 * tt))
        dr *= (0.55 + 0.45 * np.sin(2 * np.pi * (2 / L) * tt - 1.2)) * 0.03
        mix = mix + np.vstack([dr, dr]).astype(np.float32)
    mix = transport(mix, L, wow=0.0035 if not slow else 0.011, flutter=0.0009 if not slow else 0.0028, drift=0.0012 if not slow else 0.006, seed=5 if not slow else 9)
    room = Pedalboard([Reverb(room_size=0.62, damping=0.55, wet_level=0.2 if not slow else 0.3, dry_level=0.86, width=0.9)])
    mix = room(mix, SR)
    if slow:
        # 该畸变就畸变: a crushed, driven copy underneath, clearly audible
        grit = Pedalboard([Gain(8), Distortion(drive_db=30), Resample(target_sample_rate=11025), LowpassFilter(5000), HighpassFilter(300)])(mix.copy(), SR)
        grit *= db(-4) / (np.sqrt(np.mean(grit ** 2)) + 1e-9) * np.sqrt(np.mean(mix ** 2))
        mix = mix * 0.8 + grit
        mix = Pedalboard([LowpassFilter(7800), Distortion(drive_db=9), Compressor(threshold_db=-20, ratio=2.5, attack_ms=8, release_ms=120)])(mix, SR)
    else:
        mix = Pedalboard([LowpassFilter(10500), Distortion(drive_db=2), Compressor(threshold_db=-22, ratio=2, attack_ms=6, release_ms=140)])(mix, SR)
    a, b = int(L * SR), int(2 * L * SR)
    return mix[:, a:b].copy(), L

def check_seam(x, name):
    # the jump from the last sample back to the first should look like any other sample step
    d = np.abs(x[:, 0] - x[:, -1]).max(); typ = np.percentile(np.abs(np.diff(x, axis=1)), 99.9)
    print(f'  seam {name}: jump {d:.5f} vs p99.9 step {typ:.5f}')

# ------------------------------------------------------------------ stings
def render_stop():
    rnd = np.random.default_rng(3)
    n = int(0.9 * SR); t = np.arange(n) / SR
    out = np.zeros(n, np.float32)
    # the catch: a hard metal click into a ringing bank of inharmonic partials (the comb + the case)
    imp = np.zeros(n, np.float32); imp[0] = 1.0; imp[1:60] += rnd.standard_normal(59).astype(np.float32) * np.exp(-np.arange(59) / 12)
    for f, d, a in [(1870, 0.09, 0.9), (3110, 0.07, 0.8), (4730, 0.05, 0.7), (7240, 0.035, 0.55), (2440, 0.12, 0.5), (9400, 0.02, 0.35)]:
        out += (np.sin(2 * np.pi * f * t + rnd.uniform(0, 6)) * np.exp(-t / d) * a).astype(np.float32)
    out += (np.convolve(imp, np.exp(-np.arange(200) / 30))[:n] * 0.5).astype(np.float32)
    # low thunk of the lid / case
    th = np.sin(2 * np.pi * (95 * np.exp(-t / 0.08) + 45) * t) * np.exp(-t / 0.07)
    out += th.astype(np.float32) * 0.9
    # the governor spinning down: a short ratchet, slowing
    tc = 0.03
    for i in range(9):
        tc += 0.012 + i * 0.006
        j = int(tc * SR)
        if j + 300 >= n: break
        c = rnd.standard_normal(300).astype(np.float32) * np.exp(-np.arange(300) / 25) * (0.5 * (1 - i / 10))
        out[j:j + 300] += c
    out = np.tanh(out * 1.8) * 0.9
    x = np.vstack([out, out]).astype(np.float32)
    x = Pedalboard([HighpassFilter(40), Reverb(room_size=0.3, damping=0.7, wet_level=0.12, dry_level=0.95, width=0.6)])(x, SR)
    fade = np.ones(n); fade[-int(0.25 * SR):] = np.linspace(1, 0, int(0.25 * SR)); x *= fade
    return x

def render_turn():
    # every tine at once, struck hard, a semitone cluster; then the tape drags it down; driven hard; sub hit underneath
    n = int(2.2 * SR); t = np.arange(n) / SR
    cl = np.zeros((2, n), np.float32)
    for p, g, pan in [('A5', 1, -0.3), ('A#5', 1, 0.3), ('D#6', 0.9, -0.1), ('E6', 0.9, 0.2), ('A6', 0.8, -0.4), ('A#6', 0.8, 0.4), ('E7', 0.5, 0)]:
        place(cl, oneshot(10, midi(p), 127, hold=2.0, tail=0.4), 0.0, g * 0.5, pan)
    for p in ['A3', 'A#3', 'E4']:
        place(cl, oneshot(8, midi(p), 120, hold=2.0, tail=0.4), 0.0, 0.35, 0)
    # tape drag: speed 1 -> 0.55 over 1.6 s
    rate = 1 - 0.45 * np.clip(t / 1.6, 0, 1) ** 1.6
    pos = np.cumsum(rate); pos -= pos[0]
    cl = np.vstack([np.interp(pos, np.arange(n), c) for c in cl]).astype(np.float32)
    scr = Pedalboard([Gain(10), Distortion(drive_db=30), Resample(target_sample_rate=16000), PeakFilter(3200, 6, 1.2), LowpassFilter(9000)])(cl.copy(), SR)
    sub = (np.sin(2 * np.pi * (70 * np.exp(-t / 0.15) + 38) * t) * np.exp(-t / 0.45)).astype(np.float32)
    bite = Pedalboard([Gain(12), Distortion(drive_db=34), HighpassFilter(2200), LowpassFilter(14000)])(cl.copy(), SR)
    x = cl * 0.6 + scr * 0.55 + bite * 0.22 + np.vstack([sub, sub]) * 0.9
    x = Pedalboard([HighpassFilter(30), Reverb(room_size=0.7, damping=0.4, wet_level=0.22, dry_level=0.9, width=1.0)])(x, SR)
    env = np.ones(n); env[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR)) ** 2; x *= env
    return x

if __name__ == '__main__':
    loop, L = render_loop(False)
    print(f'loop length {L:.4f}s')
    check_seam(loop, 'loop')
    meter = pyln.Meter(SR)
    mp3(loop, 'hanky_loop', -20.0)
    slow, L2 = render_loop(True)
    print(f'slow length {L2:.4f}s')
    check_seam(slow, 'slow')
    mp3(slow, 'hanky_slow', -20.0)
    st = render_stop()
    st = st * (db(-1.5) / np.abs(st).max())
    mp3(st, 'hanky_stop', 0, peak_db=-1.0, loud=0)
    tu = render_turn()
    mp3(tu, 'hanky_turn', -12.5, peak_db=-0.5)
