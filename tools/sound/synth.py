#!/usr/bin/env python3
"""Synthesize the v5 sounds that are better made than recorded. Several variants each, for the picker.

  ~/.venvs/monika-audio/bin/python tools/sound/synth.py [name ...]
Outputs art/v5/audio/sfx/synth/<name>/<name>_<k>.wav plus a .json with the parameters.
China's mains is 50 Hz, so the lamp hums at 100 Hz (magnetostriction runs at twice the line frequency).
"""
import os, sys, json
import numpy as np
import soundfile as sf
from pedalboard import Pedalboard, LowpassFilter, HighpassFilter, Reverb, PeakFilter

SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'art', 'v5', 'audio', 'sfx', 'synth')


def fx(x, chain):
    x = np.atleast_2d(x).astype(np.float32)
    return Pedalboard(chain)(x, SR)


def pink(n, rng):
    w = np.fft.rfft(rng.standard_normal(n)); f = np.arange(len(w)); f[0] = 1
    y = np.fft.irfft(w / np.sqrt(f), n); return y / (np.abs(y).max() + 1e-12)


def brown(n, rng):
    y = np.cumsum(rng.standard_normal(n)); y -= np.convolve(y, np.ones(4410) / 4410, 'same')
    return y / (np.abs(y).max() + 1e-12)


def loopable(x, fade_s=2.0):
    """Crossfade the tail into the head so the clip loops without a seam."""
    f = int(fade_s * SR); x = np.atleast_2d(x)
    head, tail = x[:, :f], x[:, -f:]
    w = np.linspace(0, 1, f)
    body = x[:, f:-f] if x.shape[1] > 2 * f else x[:, f:]
    joined = tail * (1 - w) + head * w
    return np.concatenate([joined, body], axis=1)


def at_db(x, db, mode='rms'):
    ref = np.sqrt(np.mean(x ** 2)) if mode == 'rms' else np.abs(x).max()
    return x * (10 ** (db / 20) / (ref + 1e-12))


def save(name, k, x, params, stereo=True):
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    x = np.atleast_2d(x)
    if stereo and x.shape[0] == 1: x = np.vstack([x, x])
    peak = np.abs(x).max()
    if peak > 0.98: x = x * 0.98 / peak
    p = os.path.join(d, f'{name}_{k}.wav')
    sf.write(p, x.T, SR, subtype='PCM_16')
    json.dump({'name': name, 'variant': k, **params}, open(p[:-4] + '.json', 'w'), ensure_ascii=False, indent=1)
    print(f'{name}_{k}  {x.shape[1] / SR:5.2f}s  peak {20 * np.log10(np.abs(x).max() + 1e-12):6.1f} dB')


def env_adsr(n, a, d_tau):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d_tau)
    return e


# ---------------------------------------------------------------- beds
def room_tone():
    for k, (color, lp, air, db) in enumerate([('brown', 420, -64, -52), ('pink', 650, -60, -54),
                                               ('brown', 300, -70, -50), ('mix', 520, -62, -53)], 1):
        rng = np.random.default_rng(100 + k); n = 34 * SR
        ch = []
        for c in range(2):
            b = brown(n, rng) if color in ('brown', 'mix') else pink(n, rng)
            if color == 'mix': b = 0.7 * b + 0.3 * pink(n, rng)
            ch.append(b)
        x = fx(np.array(ch), [HighpassFilter(28), LowpassFilter(lp)])
        x = at_db(x, db)
        a = fx(np.array([pink(n, rng), pink(n, rng)]), [HighpassFilter(3000), LowpassFilter(9000)])
        x = x + at_db(a, air)
        slow = 1 + 0.08 * np.sin(2 * np.pi * np.arange(n) / SR / 9.7 + k)   # the room breathes very slightly
        save('room_tone', k, loopable(x * slow), {'color': color, 'lowpass_hz': lp, 'air_db': air, 'level_rms_db': db, 'loop': True})


def lamp_hum():
    specs = [  # (label, harmonic amplitudes for 100, 200, 300 ... Hz, buzz amount, level)
        ('clean 100 Hz', [1, 0.35, 0.12, 0.05], 0.0, -50),
        ('older ballast', [1, 0.6, 0.4, 0.3, 0.2, 0.12, 0.08], 0.15, -48),
        ('dimmer buzz', [0.8, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1], 0.35, -50),
    ]
    for k, (label, harm, buzz, db) in enumerate(specs, 1):
        rng = np.random.default_rng(200 + k); n = 30 * SR; t = np.arange(n) / SR
        drift = np.interp(t, np.linspace(0, t[-1], 40), rng.normal(0, 0.04, 40))   # mains wanders by a few hundredths of a Hz
        ph = 2 * np.pi * np.cumsum(100 + drift) / SR
        x = sum(a * np.sin((i + 1) * ph + rng.uniform(0, 6.28)) for i, a in enumerate(harm))
        if buzz:
            saw = np.sign(np.sin(ph)) * (np.abs(np.sin(ph)) > 0.97)      # spiky rectifier buzz
            x = x + buzz * fx(saw, [HighpassFilter(600), LowpassFilter(5000)])[0]
        x = x * (1 + 0.04 * np.interp(t, np.linspace(0, t[-1], 25), rng.normal(0, 1, 25)))
        st = np.vstack([x, np.roll(x, 37)])
        save('lamp_hum', k, loopable(at_db(st, db)), {'label': label, 'harmonics_100hz': harm, 'buzz': buzz, 'level_rms_db': db, 'loop': True})


def electric():
    # 1-2: ground-loop hum (50 Hz, odd harmonics), with crackle; 3: phone interference (GSM TDMA, 217 Hz bursts)
    for k in (1, 2):
        rng = np.random.default_rng(300 + k); n = 8 * SR; t = np.arange(n) / SR
        x = sum((1 / h) * np.sin(2 * np.pi * 50 * h * t) for h in (1, 3, 5, 7, 9, 11, 13))
        cr = np.zeros(n); idx = rng.integers(0, n, 60 * k); cr[idx] = rng.uniform(-1, 1, len(idx))
        cr = np.convolve(cr, rng.standard_normal(60) * np.exp(-np.arange(60) / 10), 'same')
        x = at_db(x, -34) + at_db(cr, -40 + 4 * k, 'peak') * 0.3
        save('electric', k, fx(x, [HighpassFilter(40), LowpassFilter(6000)]), {'label': 'ground loop 50 Hz' + (' + crackle' if k == 2 else '')})
    rng = np.random.default_rng(303); n = 6 * SR; t = np.arange(n) / SR
    gate = ((t * 217) % 1 < 0.125).astype(float)          # 217 Hz frame rate, 1/8 duty
    burst = gate * np.sign(np.sin(2 * np.pi * 217 * 8 * t))
    pattern = ((t % 1.1) < 0.75).astype(float)            # comes in waves, like a phone handshaking
    x = fx(burst * pattern, [HighpassFilter(150), LowpassFilter(4000)])
    save('electric', 3, at_db(x, -32), {'label': 'phone interference (GSM TDMA, 217 Hz)'})


# ---------------------------------------------------------------- UI-ish sounds that live inside the stream
def fm_tone(f, dur, ratio=2.0, index=1.5, decay=0.12, attack=0.003):
    n = int(dur * SR); t = np.arange(n) / SR
    e = env_adsr(n, attack, decay)
    mod = index * np.exp(-t / (decay * 0.6)) * np.sin(2 * np.pi * f * ratio * t)
    return e * np.sin(2 * np.pi * f * t + mod)


def chat_ping():
    specs = [  # (label, notes Hz, ratio, index, decay)
        ('soft single', [1318.5], 1.0, 0.6, 0.07),
        ('wood tick', [987.8], 3.5, 2.5, 0.035),
        ('two-note up', [1174.7, 1568.0], 2.0, 0.8, 0.06),
        ('glass', [1760.0], 2.76, 1.2, 0.09),
        ('low drop', [784.0, 659.3], 1.0, 0.5, 0.07),
        ('bubble', [1046.5], 1.5, 1.8, 0.05),
    ]
    for k, (label, fr, ratio, idx, dec) in enumerate(specs, 1):
        parts = []
        for i, f in enumerate(fr):
            tone = fm_tone(f, 0.35, ratio, idx, dec)
            pad = np.zeros(int(i * 0.07 * SR)); parts.append(np.concatenate([pad, tone]))
        L = max(len(p) for p in parts); x = sum(np.pad(p, (0, L - len(p))) for p in parts)
        x = fx(x, [HighpassFilter(300), Reverb(0.15, 0.6, 0.12, 0.9, 0.5)])
        save('chat_ping', k, at_db(x, -6, 'peak'), {'label': label, 'freqs': fr, 'fm_ratio': ratio, 'fm_index': idx, 'decay_s': dec})


def gift_chime():
    specs = [('major arpeggio', [1046.5, 1318.5, 1568.0, 2093.0]), ('pentatonic', [1174.7, 1318.5, 1760.0, 2349.3]),
             ('sus sparkle', [987.8, 1318.5, 1480.0, 1975.5]), ('falling', [2093.0, 1568.0, 1318.5, 1046.5])]
    for k, (label, fr) in enumerate(specs, 1):
        L = int(1.6 * SR); x = np.zeros(L)
        for i, f in enumerate(fr):
            tone = fm_tone(f, 1.2, 3.01, 1.0, 0.35) * (0.9 - 0.1 * i)
            s = int(i * 0.075 * SR); x[s:s + len(tone)] += tone[:L - s]
        x = fx(x, [HighpassFilter(400), Reverb(0.3, 0.5, 0.2, 0.85, 0.8)])
        save('gift_chime', k, at_db(x, -6, 'peak'), {'label': label, 'freqs': fr})


def bell(f, dur, partials=((1, 1, 1.0), (2.0, 0.5, 0.6), (2.76, 0.35, 0.45), (5.4, 0.2, 0.25), (8.93, 0.08, 0.15))):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for ratio, amp, dec_scale in partials:
        x += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (1.4 * dec_scale))
    return x * np.minimum(1, t / 0.002)


def pomodoro_bell():
    for k, (label, f) in enumerate([('small desk bell', 1760.0), ('lower bell', 1318.5), ('tiny bell', 2349.3)], 1):
        x = bell(f, 3.0)
        x = fx(x, [HighpassFilter(300), Reverb(0.35, 0.5, 0.18, 0.85, 0.7)])
        save('pomodoro_bell', k, at_db(x, -6, 'peak'), {'label': label, 'freq': f})
    # music box playing the first notes of her motif (Bb Eb F G, an octave up) through the GM music box
    try:
        sys.path.insert(0, os.path.join(ROOT, 'tools', 'music'))
        import lofi, random
        for k, (font, notes) in enumerate([('musicbox', [82, 87, 89, 91]), ('kalimba', [82, 87, 89, 91]),
                                           ('vibes', [82, 87, 89, 91])], 4):
            ev = [dict(b=i * 0.5, d=1.5 if i == 3 else 0.5, k=n, v=70, kind='note', swing=False, push=0) for i, n in enumerate(notes)]
            a = lofi.render_stem(ev, font, 4.0, 90, 0, random.Random(k), jitter=0.004)
            a = fx(a, [HighpassFilter(300), Reverb(0.3, 0.5, 0.18, 0.85, 0.8)])
            save('pomodoro_bell', k, at_db(a, -6, 'peak'), {'label': f'{font} playing her motif', 'notes_midi': notes})
    except Exception as e:
        print('music box chime skipped:', e)


def drip():
    """Single water drop: a bubble resonance whose pitch rises fast, plus a tiny splash."""
    for k, (f0, f1, dur, splash) in enumerate([(900, 2600, 0.05, 0.2), (700, 2000, 0.07, 0.35), (1200, 3400, 0.04, 0.15),
                                               (600, 1700, 0.09, 0.5), (1000, 2900, 0.06, 0.0), (800, 2300, 0.05, 0.6)], 1):
        rng = np.random.default_rng(600 + k); n = int(0.6 * SR); t = np.arange(n) / SR
        m = int(dur * SR)
        f = np.concatenate([f0 * (f1 / f0) ** (np.arange(m) / m), np.full(n - m, f1)])
        e = np.exp(-t / (dur * 0.55)) * np.minimum(1, t / 0.0008)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * e
        if splash:
            s = rng.standard_normal(n) * np.exp(-t / 0.012) * splash
            x = x + fx(s, [HighpassFilter(2500), LowpassFilter(9000)])[0]
        pre = np.zeros(int(0.03 * SR))
        x = fx(np.concatenate([pre, x]), [Reverb(0.2, 0.7, 0.15, 0.9, 0.3)])
        save('drip', k, at_db(x, -4, 'peak'), {'f0': f0, 'f1': f1, 'chirp_s': dur, 'splash': splash})


def lamp_hum_periodic():
    """Variant 4: the 'older ballast' hum built to be exactly periodic over 20 s, so it loops with no crossfade.
    A crossfaded tonal loop dips wherever the two phases disagree; here every partial, the mains drift and the
    level wobble complete whole cycles in the loop, so sample n and sample n + L are identical."""
    L = 20; n = L * SR; t = np.arange(n) / SR; rng = np.random.default_rng(204)
    # mains drift as a periodic phase deviation (whole cycles over L), a few hundredths of a Hz
    dphi = sum(rng.normal(0, 0.06) / k * np.sin(2 * np.pi * k * t / L + rng.uniform(0, 6.28)) for k in range(1, 6))
    ph = 2 * np.pi * 100 * t + dphi
    harm = [1, 0.6, 0.4, 0.3, 0.2, 0.12, 0.08]
    x = sum(a * np.sin((i + 1) * ph + rng.uniform(0, 6.28)) for i, a in enumerate(harm))
    s = np.sin(ph)
    spikes = np.sign(s) * np.clip((np.abs(s) - 0.97) / 0.03, 0, 1)            # rectifier buzz, same period
    # filter the buzz circularly (FFT) so the loop stays periodic
    S = np.fft.rfft(spikes); f = np.fft.rfftfreq(n, 1 / SR)
    S *= ((f > 600) & (f < 5000)).astype(float)
    x = x + 0.15 * np.fft.irfft(S, n) / (np.abs(np.fft.irfft(S, n)).max() + 1e-12)
    wob = 1 + sum(rng.normal(0, 0.015) * np.sin(2 * np.pi * k * t / L + rng.uniform(0, 6.28)) for k in range(1, 8))
    x = x * wob
    st = np.vstack([x, np.roll(x, 37)])
    save('lamp_hum', 4, at_db(st, -48), {'label': 'older ballast, exactly periodic 20 s loop', 'harmonics_100hz': harm,
                                          'buzz': 0.15, 'level_rms_db': -48, 'loop': True, 'loop_s': L, 'seed': 204})


def handling():
    """Phone handling noise for the 'real room' cut: fingertip friction on the case plus small knocks.
    Mono, 10 s, meant to sit under phone-mic rain at about -20 dB."""
    for k in (1, 2, 3):
        rng = np.random.default_rng(700 + k); n = 10 * SR; t = np.arange(n) / SR
        # friction: low band noise with a slow, lumpy envelope (a thumb shifting its grip)
        fr = fx(rng.standard_normal(n), [HighpassFilter(70), LowpassFilter(520)])[0]
        env = np.zeros(n)
        for _ in range(4 + k):
            c = rng.uniform(0.3, 9.6); w = rng.uniform(0.15, 0.7)
            env += rng.uniform(0.4, 1.0) * np.exp(-0.5 * ((t - c) / (w / 2.5)) ** 2)
        env += 0.12 * np.interp(t, np.linspace(0, 10, 60), np.abs(rng.normal(0, 1, 60)))
        x = fr * env
        # knocks: a fingernail or ring touching the case: a short low thud plus a click
        for _ in range(1 + k):
            c = int(rng.uniform(0.4, 9.4) * SR); m = int(0.12 * SR); tt = np.arange(m) / SR
            f0 = rng.uniform(55, 110)
            thud = np.sin(2 * np.pi * f0 * tt) * np.exp(-tt / 0.03) * rng.uniform(0.8, 1.6)
            click = rng.standard_normal(m) * np.exp(-tt / 0.002) * 0.5
            x[c:c + m] += thud + fx(click, [HighpassFilter(1500)])[0]
        save('handling', k, at_db(x, -6, 'peak'), {'label': 'phone handling: friction + knocks', 'seed': 700 + k,
                                                   'friction_band_hz': [70, 520]}, stereo=False)


ALL = {'room_tone': room_tone, 'lamp_hum': lamp_hum, 'electric': electric, 'chat_ping': chat_ping,
       'gift_chime': gift_chime, 'pomodoro_bell': pomodoro_bell, 'drip': drip,
       'lamp_hum_periodic': lamp_hum_periodic, 'handling': handling}

if __name__ == '__main__':
    for name in (sys.argv[1:] or ALL):
        ALL[name]()
