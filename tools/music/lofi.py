#!/usr/bin/env python3
"""Compose and render lo-fi tracks for the v5 stream playlist.

Songs are written by hand in songs.py (chords, melodies, form); this engine voices the chords,
plays the comping, bass, drums and extras with human timing, renders them through free sample
libraries with FluidSynth, then gives the mix a lo-fi treatment (tape wow and flutter, vinyl
crackle, low-pass, a little saturation and kick ducking).

Run with the audio venv:
  ~/.venvs/monika-audio/bin/python tools/music/lofi.py [song_id ...] [--set now|era] [--variants v1,v2] [--jobs N] [--out DIR]
Every render writes an mp3 plus a .json with the song, variant and seed, so it can be re-rendered exactly.
"""
import os, sys, re, json, math, random, argparse, subprocess, copy
import numpy as np
import soundfile as sf
import fluidsynth
from pedalboard import (Pedalboard, Compressor, LowpassFilter, HighpassFilter, Reverb,
                        Distortion, Limiter, Resample, Gain, Chorus, Delay)
import pyloudnorm as pyln

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SFD = os.path.expanduser('~/.cache/monika-audio/sf')
GU = f'{SFD}/GeneralUser-GS.sf2'
FONTS = {  # name: (file, bank, preset)
    'upright':  (f'{SFD}/UprightPianoKW-SF2-20220221/UprightPianoKW-20220221.sf2', 0, 0),
    'grand':    (f'{SFD}/SalamanderGrandPiano-SF2-V3+20200602/SalamanderGrandPiano-V3+20200602.sf2', 0, 0),
    'nylon':    (f'{SFD}/SpanishClassicalGuitar-SF2-20190618/SpanishClassicalGuitar-20190618.sf2', 0, 0),
    'steel':    (f'{SFD}/FSS-SteelStringGuitar-SF2-20200521/FSS-SteelStringGuitar-20200521.sf2', 0, 0),
    'kalimba':  (f'{SFD}/Kalimba-SF2-20190723/Kalimba-20190723.sf2', 0, 0),
    'ep':       (GU, 0, 4), 'ep2': (GU, 0, 5), 'vibes': (GU, 0, 11), 'musicbox': (GU, 0, 10),
    'abass':    (GU, 0, 32), 'fbass': (GU, 0, 33), 'synbass': (GU, 0, 38),
    'pad':      (GU, 0, 89), 'polysynth': (GU, 0, 90), 'strings': (GU, 0, 49), 'halo': (GU, 0, 94),
    'square':   (GU, 0, 80), 'saw': (GU, 0, 81),
    'kit_std':  (GU, 128, 0), 'kit_room': (GU, 128, 8), 'kit_808': (GU, 128, 25),
    'kit_jazz': (GU, 128, 32), 'kit_brush': (GU, 128, 40),
}
# keys each sample library actually sounds (probed 2026-12-08); every other melodic font covers 21-108.
# A note outside the range renders as silence, so render_stem folds it back by octaves and warns.
FONT_RANGE = {'nylon': (29, 88), 'steel': (39, 85), 'kalimba': (48, 84)}

# ---------------------------------------------------------------- notation
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def pc_of(s):
    return (PC[s[0]] + {'#': 1, 'b': -1}.get(s[1:2], 0)) % 12
def note(s):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', s)
    if not m: raise ValueError(f'bad note {s!r}')
    return 12 * (int(m[3]) + 1) + PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]

QUAL = {
    '': [0, 4, 7], 'm': [0, 3, 7], 'maj7': [0, 4, 7, 11], 'maj9': [0, 4, 7, 11, 14],
    'maj7#11': [0, 4, 7, 11, 18], '6': [0, 4, 7, 9], '69': [0, 4, 7, 9, 14], 'add9': [0, 4, 7, 14],
    'm7': [0, 3, 7, 10], 'm9': [0, 3, 7, 10, 14], 'm11': [0, 3, 7, 10, 14, 17], 'm6': [0, 3, 7, 9],
    'mmaj7': [0, 3, 7, 11], 'm7b5': [0, 3, 6, 10], 'dim7': [0, 3, 6, 9],
    '7': [0, 4, 7, 10], '9': [0, 4, 7, 10, 14], '13': [0, 4, 7, 10, 14, 21], '7b9': [0, 4, 7, 10, 13],
    '7b13': [0, 4, 7, 10, 20], '7#9': [0, 4, 7, 10, 15], '7sus4': [0, 5, 7, 10], '9sus4': [0, 5, 7, 10, 14],
    '13sus4': [0, 5, 10, 14, 21], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7],
}
def chord(sym):
    m = re.fullmatch(r'([A-G][#b]?)(.*?)(?:/([A-G][#b]?))?', sym)
    if not m or m[2] not in QUAL: raise ValueError(f'bad chord {sym!r}')
    root = pc_of(m[1])
    return {'sym': sym, 'root': root, 'ints': QUAL[m[2]], 'bass': pc_of(m[3]) if m[3] else root}

def parse_prog(s):
    """'Fmaj9 | Em7 A7b9 | ...' -> list of bars; each bar a list of (chord, beats). 'X:3 Y:1' sets beats."""
    bars = []
    for bar in s.split('|'):
        toks = bar.split()
        if not toks: continue
        fixed = [float(t.split(':')[1]) for t in toks if ':' in t]
        free = [t for t in toks if ':' not in t]
        each = (4 - sum(fixed)) / len(free) if free else 0
        bars.append([(chord(t.split(':')[0]), float(t.split(':')[1]) if ':' in t else each) for t in toks])
    return bars

def parse_mel(s):
    """'E5/1 D5/.5 r/2 Bb4/.25~ C5/1!' -> [(beat, dur, midi or None, flag)] ; ~ slip, ! accent, | ignored."""
    out, t = [], 0.0
    for tok in s.replace('|', ' ').split():
        flag = ''
        if tok[-1] in '~!': flag, tok = tok[-1], tok[:-1]
        p, d = tok.split('/')
        d = float(d)
        out.append((t, d, None if p == 'r' else note(p), flag))
        t += d
    return out, t

# ---------------------------------------------------------------- voicing
def voicing_pcs(ch, with_root):
    ints = ch['ints']
    third = [i for i in ints if i in (3, 4, 2, 5)][:1]
    sev = [i for i in ints if i in (10, 11, 9)][:1]
    ext = [i for i in ints if i >= 13]
    fifth = [i for i in ints if i in (7, 6)]
    order = third + sev + ext + fifth
    if len(order) < 3: order = list(dict.fromkeys(ints[1:] + ints))
    pcs = [(ch['root'] + i) % 12 for i in order][:4]
    if with_root: pcs = [ch['root']] + [p for p in pcs if p != ch['root']][:3]
    return list(dict.fromkeys(pcs))

def best_voicing(pcs, prev, lo=50, hi=76, center=62):
    import itertools
    opts = [[n for n in range(lo, hi + 1) if n % 12 == p] for p in pcs]
    best, bc = None, 1e9
    for combo in itertools.product(*opts):
        v = sorted(combo)
        span = v[-1] - v[0]
        cost = 0.0
        if span > 15: cost += (span - 15) * 3
        if span < 6: cost += 8
        for a, b in zip(v, v[1:]):
            if b - a < 3 and a < 55: cost += 6          # muddy close intervals low down
            if b - a == 1: cost += 2
        cost += abs(sum(v) / len(v) - center) * 0.6
        if prev:
            pv = sorted(prev)
            if len(pv) == len(v): cost += sum(abs(a - b) for a, b in zip(v, pv)) * 0.8
            else: cost += abs(sum(v) / len(v) - sum(pv) / len(pv)) * 2
        if cost < bc: best, bc = v, cost
    return best

# ---------------------------------------------------------------- song -> note events (in beats)
class Score:
    def __init__(self): self.stems = {}
    def add(self, stem, beat, dur, key, vel, kind='note', swing=True, push=0.0):
        self.stems.setdefault(stem, []).append(dict(b=beat, d=dur, k=int(key), v=int(max(1, min(127, vel))),
                                                    kind=kind, swing=swing, push=push))

COMP = {  # (offset, dur, vel scale) for a 4-beat chord; 2-beat chords use the first-half entries
    'held':       [(0, 4, 1.0)],
    'charleston': [(0, 1.5, 1.0), (1.5, 2.5, 0.78)],
    'push':       [(0, 2.5, 1.0), (2.5, 1.5, 0.72)],
    'two':        [(0, 2, 1.0), (2, 2, 0.8)],
    'pulse':      [(0, 1.5, 1.0), (2, 0.5, 0.55), (2.5, 1.5, 0.75)],
    # guitar strums (with song['strum'] set, hits on the beat are down-strokes, off-beat hits up-strokes)
    'strum8':     [(0, 1, 1.0), (1, 0.5, 0.78), (1.5, 1, 0.6), (2.5, 0.5, 0.58), (3, 0.5, 0.82), (3.5, 0.5, 0.55)],
    'strum4':     [(0, 2, 1.0), (2, 1.5, 0.8), (3.5, 0.5, 0.55)],
    'tresillo':   [(0, 1.4, 1.0), (1.5, 1.4, 0.8), (3, 0.9, 0.85)],
    # synth: short chord stabs on the off-beats, usually over a held pad
    'stabs':      [(0.5, 0.45, 0.85), (2.5, 0.45, 0.8), (3.5, 0.4, 0.6)],
}

def compose(song, variant, seed):
    rnd = random.Random(seed)
    sc = Score()
    progs = {k: parse_prog(v) for k, v in song['prog'].items()}
    mels = {}
    for k, v in song['mel'].items():
        ev, length = parse_mel(v)
        if abs(length % 4) > 1e-6: raise ValueError(f"{song['id']} melody {k} is {length} beats, not whole bars")
        mels[k] = ev
    inst = dict(song['inst']); inst.update(variant.get('inst', {}))
    t = 0.0
    prev_v = None
    kicks = []
    form = song['form']
    for si, sec in enumerate(form):
        bars = progs[sec['prog']]
        nbars = sec['bars']
        dyn = sec.get('dyn', 1.0)
        comp_style = sec.get('comp', song.get('comp', 'charleston'))
        is_end = sec.get('end', False)
        sec_start = t
        flat = [c for bi in range(nbars) for c, _ in bars[bi % len(bars)]]   # for walking-bass look-ahead
        nxt_sec = progs[form[si + 1]['prog']][0][0][0] if si + 1 < len(form) else flat[0]
        ci = 0
        # chords
        for bi in range(nbars):
            bar = bars[bi % len(bars)]
            bt = t + bi * 4
            off = 0.0
            for ch, beats in bar:
                cb = bt + off
                nxt_ch = flat[ci + 1] if ci + 1 < len(flat) else nxt_sec
                ci += 1
                with_root = song.get('comp_root', False) or not sec.get('bass')
                pcs = voicing_pcs(ch, with_root)
                v = best_voicing(pcs, prev_v, *song.get('vrange', (50, 76)), center=song.get('vcenter', 62))
                prev_v = v
                lo = song.get('lh_lo', 36)
                lh = lo + (ch['bass'] - lo) % 12
                if lh < lo + 4: lh += 12
                if comp_style and not sec.get('nocomp'):
                    style = comp_style
                    if isinstance(style, list): style = style[(bi // 2) % len(style)]
                    pat = COMP['held'] if is_end else COMP[style]
                    if beats < 4: pat = [(o, min(d, beats - o), s) for o, d, s in pat if o < beats]
                    strum = song.get('strum')
                    for o, d, s in pat:
                        dd = sec.get('hold', d) if is_end else d
                        if strum:
                            # a guitar strum: down-strokes low to high on the beat, lighter up-strokes on the top strings
                            up = abs(o % 1) > 1e-6
                            strings = ([lh] if not sec.get('bass') and sec.get('lh_root', True) else []) + list(v)
                            order = strings[::-1][:3] if up else strings
                            per = strum * (2.2 if is_end else 1.0)
                            acc = 0.0
                            for ni, k in enumerate(order):
                                vel = 62 * dyn * s * song.get('comp_vel', 1.0) * (0.78 if up else 1.0) \
                                      + (4 if ni == len(order) - 1 and not up else 0) + rnd.gauss(0, 4)
                                sc.add('comp', cb + o + acc, max(0.1, dd * 0.98 - acc), k, vel)
                                acc += per * rnd.uniform(0.75, 1.25)
                            continue
                        roll = rnd.uniform(0.0, 0.05) if s >= 0.9 else rnd.uniform(0.0, 0.02)
                        for ni, k in enumerate(v):
                            vel = 62 * dyn * s * song.get('comp_vel', 1.0) + (5 if ni == len(v) - 1 else -3) + rnd.gauss(0, 4)
                            sc.add('comp', cb + o + roll * ni / max(1, len(v) - 1), dd * 0.98, k, vel)
                        if not sec.get('bass') and sec.get('lh_root', True):
                            sc.add('comp', cb + o, dd * 0.98, lh, 50 * dyn * s)
                    # sustain pedal: lift just before the change, press just after (song['pedal']=False for synth
                    # stabs; song['end_release'] lifts it after the last chord, since a synth never decays by itself)
                    if song.get('pedal', True):
                        sc.add('comp', cb - 0.04, 0, 64, 0, kind='cc', swing=False)
                        sc.add('comp', cb + 0.06, 0, 64, 110, kind='cc', swing=False)
                    if is_end and song.get('end_release'):
                        sc.add('comp', cb + sec.get('hold', 4) * 0.98, 0, 64, 0, kind='cc', swing=False)
                # bass
                bstyle = sec.get('bass')
                if bstyle:
                    root = 28 + (ch['bass'] - 28) % 12
                    if root < 31: root += 12
                    nxt = None
                    if is_end:
                        sc.add('bass', cb, sec.get('hold', 4) * song.get('end_bass', 0.95), root, 78 * dyn)
                    elif bstyle in ('roots', 'walk_end'):
                        sc.add('bass', cb, min(beats, 4) * 0.9, root, 88 * dyn + rnd.gauss(0, 4))
                        if beats >= 4 and bstyle == 'walk_end' and rnd.random() < 0.6:
                            sc.add('bass', cb + 3.5, 0.45, root + rnd.choice([7, -2, 2, 10]), 60 * dyn)
                    elif bstyle == 'two':
                        sc.add('bass', cb, min(beats, 2) * 0.9, root, 88 * dyn)
                        if beats >= 4: sc.add('bass', cb + 2, 1.8, root + 7, 72 * dyn)
                    elif bstyle == 'pulse':
                        sc.add('bass', cb, 1.4, root, 90 * dyn)
                        if beats >= 4: sc.add('bass', cb + 2.5, 1.2, root, 70 * dyn)
                    elif bstyle == 'walk':
                        # quarter-note walk: root, chord tones, then a half-step approach into the next chord
                        nroot = 28 + (nxt_ch['bass'] - 28) % 12
                        if nroot < 31: nroot += 12
                        thirds = [i for i in ch['ints'] if i in (3, 4)] or [7]
                        upper = [i for i in ch['ints'] if i in (7, 9, 10, 11, 6)] or [7]
                        steps = max(1, int(beats))
                        line = [root]
                        for j in range(1, steps):
                            if j == steps - 1: line.append(nroot + rnd.choice([-1, 1]))
                            elif j == 1: line.append(root + rnd.choice(thirds + upper[:1]))
                            else: line.append(root + rnd.choice(upper))
                        for j, k in enumerate(line):
                            sc.add('bass', cb + j, 0.88, k, (86 if j == 0 else 68) * dyn + rnd.gauss(0, 4))
                    elif bstyle == 'bossa':
                        fifth = root + 7 if root + 7 <= 47 else root - 5
                        sc.add('bass', cb, 1.4, root, 88 * dyn + rnd.gauss(0, 3))
                        sc.add('bass', cb + 1.5, 0.45, fifth, 64 * dyn + rnd.gauss(0, 3))
                        if beats >= 4:
                            sc.add('bass', cb + 2, 1.4, fifth, 80 * dyn + rnd.gauss(0, 3))
                            sc.add('bass', cb + 3.5, 0.45, root, 60 * dyn + rnd.gauss(0, 3))
                    elif bstyle == 'syncop':
                        sc.add('bass', cb, 1.4, root, 90 * dyn + rnd.gauss(0, 3))
                        sc.add('bass', cb + 1.5, 0.4, root, 56 * dyn)
                        if beats >= 4:
                            sc.add('bass', cb + 2.5, 0.9, root, 78 * dyn)
                            sc.add('bass', cb + 3.5, 0.4, root + 12, 54 * dyn)
                # pad
                if sec.get('pad'):
                    for k in v: sc.add('pad', cb, beats * 0.99, k + 12, 44 * dyn, swing=False)
                # arpeggio / ostinato
                if sec.get('arp'):
                    pat = song['arp']
                    ext = v + [x + 12 for x in v]
                    n8 = int(beats * 2)
                    for i in range(n8):
                        if sec.get('arp_count') is not None: idx = pat[(sec['arp_count'] + i) % len(pat)]
                        else: idx = pat[(int((cb - sec_start) * 2) + i) % len(pat)]
                        if idx is None: continue                 # a rest in the picking pattern
                        acc = 1.0 if i % len(pat) == 0 else 0.82
                        sc.add('arp', cb + i * 0.5, song.get('arp_dur', 0.62), ext[idx % len(ext)], 54 * dyn * acc + rnd.gauss(0, 4))
                    thumb = song.get('arp_thumb')            # finger-style: the thumb keeps a bass note going
                    if thumb:
                        tlo = song.get('thumb_lo', 40)
                        tr = tlo + (ch['bass'] - tlo) % 12
                        for j, pos in enumerate(p for p in thumb if p * 0.5 < beats):
                            k = tr
                            if song.get('arp_alt') and j % 2 == 1: k = tr + 7 if tr + 7 < tlo + 12 else tr - 5
                            sc.add('arp', cb + pos * 0.5, song.get('thumb_dur', 0.95), k, 60 * dyn + rnd.gauss(0, 4))
                # sparkle: sparse high notes like drops on the keys
                sp = sec.get('sparkle', 0)
                if sp:
                    tones = sorted({(ch['root'] + i) % 12 for i in ch['ints']})
                    sbase = song.get('sparkle_base', 84)
                    for i in range(int(beats * 2)):
                        if rnd.random() < sp:
                            k = sbase + rnd.choice(tones)
                            if k > sbase + 12: k -= 12
                            sc.add('sparkle', cb + i * 0.5, 0.5, k, rnd.uniform(22, 38))
                # ticking clock figure
                if sec.get('tick'):
                    for i in range(int(beats)):
                        sc.add('sparkle', cb + i, 0.12, song['tick'], 30 + (6 if i % 2 == 0 else 0), swing=False)
                off += beats
        # drums
        ds = sec.get('drums')
        ds = variant.get('drums_map', {}).get(ds, ds)
        if ds:
            for bi in range(nbars):
                last = bi == nbars - 1 and si + 1 < len(form)
                kicks += drum_bar(sc, ds, t + bi * 4, dyn, rnd, fill=last, bi=bi)
        # melody
        if sec.get('mel'):
            mt = t
            for ph in sec['mel']:
                if ph is None:
                    mt += 16; continue
                for b, d, k, flag in mels[ph]:
                    if k is None: continue
                    vel = 70 * dyn * song.get('mel_vel', 1.0) + rnd.gauss(0, 5) + (6 if abs(b % 4) < 1e-6 else 0)
                    if flag == '~': vel, d = 40 * dyn, d * 0.9
                    if flag == '!': vel += 10
                    sc.add('mel', mt + b, d * 0.95, k, vel, push=0.012)
                mt += sum(x[1] for x in mels[ph])
        t += nbars * 4 + (sec.get('hold', 4) - 4 if is_end else 0)
    return sc, t, kicks, inst

KIT = {'kick': 36, 'snare': 38, 'rim': 37, 'chh': 42, 'phh': 44, 'ohh': 46, 'ride': 51, 'shaker': 70,
       'brush_tap': 38, 'brush_slap': 39, 'brush_swirl': 40, 'clap': 39, 'claves': 75}

def drum_bar(sc, style, bt, dyn, rnd, fill=False, bi=0):
    """One bar of drums on a 16th grid. Returns kick times (beats) for ducking."""
    kicks = []
    def hit(step, name, vel, push=0.0, swing=True):
        b = bt + step / 4
        sc.add('drums', b, 0.25, KIT[name], vel * dyn + rnd.gauss(0, 6), swing=swing, push=push)
        if name == 'kick': kicks.append(b)
    if style == 'boombap':
        hit(0, 'kick', 96)
        if rnd.random() < 0.55: hit(7, 'kick', 70)
        hit(10, 'kick', 88)
        if rnd.random() < 0.25: hit(11, 'kick', 60)
        hit(4, 'snare', 92, push=0.012); hit(12, 'snare', 96, push=0.012)
        if rnd.random() < 0.3: hit(15, 'snare', 30)
        for s in range(0, 16, 2):
            if fill and s >= 12: break
            hit(s, 'chh', 60 if s % 4 == 0 else 42)
        if rnd.random() < 0.3: hit(rnd.choice([3, 11]), 'chh', 28)
        if fill: hit(13, 'snare', 34); hit(14, 'snare', 44); hit(15, 'snare', 56)
    elif style == 'rim':
        hit(0, 'kick', 78)
        if rnd.random() < 0.5: hit(10, 'kick', 64)
        hit(4, 'rim', 70, push=0.01); hit(12, 'rim', 74, push=0.01)
        for s in range(0, 16, 2):
            if fill and s >= 12: break
            hit(s, 'chh', 40 if s % 4 == 0 else 28)
        for s in range(0, 16):
            if rnd.random() < 0.35: hit(s, 'shaker', 22)
    elif style == 'brush':
        hit(0, 'kick', 62)
        if rnd.random() < 0.4: hit(10, 'kick', 52)
        hit(0, 'brush_swirl', 34, swing=False); hit(8, 'brush_swirl', 30, swing=False)
        hit(4, 'brush_slap', 58, push=0.015); hit(12, 'brush_slap', 62, push=0.015)
        for s in (2, 6, 10, 14):
            if fill and s >= 12: break
            hit(s, 'brush_tap', 30)
    elif style == 'soft':
        hit(0, 'kick', 54)
        hit(12, 'rim', 46, push=0.012)
        for s in range(0, 16, 4): hit(s, 'shaker', 20)
    elif style == 'brushlite':                       # brushes only stirring, for the quietest sections
        hit(0, 'kick', 50)
        hit(0, 'brush_swirl', 28, swing=False); hit(8, 'brush_swirl', 26, swing=False)
        hit(12, 'brush_slap', 44, push=0.015)
        for s in (6, 14):
            if fill and s >= 12: break
            hit(s, 'brush_tap', 24)
    elif style == 'cross':                           # bossa feel: cross-stick 3-2 over two bars, soft kick
        hit(0, 'kick', 62); hit(6, 'kick', 40); hit(8, 'kick', 56); hit(14, 'kick', 40)
        for s in ((0, 6, 12) if bi % 2 == 0 else (4, 10)): hit(s, 'rim', 58 if s == 0 else 50, push=0.008)
        for s in range(0, 16, 2): hit(s, 'shaker', 24 if s % 4 == 0 else 16)
    elif style == 'synth':                           # 808 kit, straight and light
        hit(0, 'kick', 90)
        if rnd.random() < 0.5: hit(7, 'kick', 62)
        hit(10, 'kick', 78)
        hit(4, 'clap', 72, push=0.006); hit(12, 'clap', 76, push=0.006)
        for s in range(0, 16, 2):
            if fill and s >= 12: break
            hit(s, 'chh', 40 if s % 4 == 0 else 28)
        if rnd.random() < 0.3: hit(15, 'chh', 22)
        if bi % 4 == 3 and not fill: hit(14, 'ohh', 26)
        if fill: hit(12, 'snare', 30); hit(14, 'snare', 40); hit(15, 'snare', 50)
    elif style == 'synth_half':                      # half time: one backbeat per bar
        hit(0, 'kick', 84)
        if rnd.random() < 0.4: hit(10, 'kick', 60)
        hit(8, 'snare', 70, push=0.008)
        for s in range(0, 16, 2): hit(s, 'chh', 34 if s % 4 == 0 else 22)
        if bi % 2 == 1: hit(14, 'ohh', 22)
    elif style == 'tick':                            # hats and a kick on one, for intros and breakdowns
        hit(0, 'kick', 60)
        for s in range(0, 16, 2): hit(s, 'chh', 26 if s % 4 == 0 else 18)
    return kicks

# ---------------------------------------------------------------- render
def beats_to_sec(b, bpm, swing, do_swing):
    if do_swing:
        frac = b % 1.0
        if abs(frac - 0.5) < 1e-6: b += swing
        elif abs(frac - 0.25) < 1e-6: b += swing * 0.5
        elif abs(frac - 0.75) < 1e-6: b += swing * 0.5
    return b * 60.0 / bpm

def render_stem(notes, fontname, total, bpm, swing, rnd, jitter=0.007):
    path, bank, preset = FONTS[fontname]
    fs = fluidsynth.Synth(gain=0.5, samplerate=SR, **{'synth.reverb.active': 0, 'synth.chorus.active': 0,
                                                      'synth.polyphony': 512})
    sfid = fs.sfload(path)
    chan = 9 if bank == 128 else 0
    fs.program_select(chan, sfid, bank, preset)
    ev = []
    span = []
    klo, khi = FONT_RANGE.get(fontname, (0, 127))
    folded = 0
    for n in notes:
        s = beats_to_sec(n['b'], bpm, swing, n['swing']) + n['push']
        if n['kind'] == 'cc':
            ev.append((max(0, s), 1, 'cc', n['k'], n['v'])); continue
        s += rnd.gauss(0, jitter)
        e = s + n['d'] * 60.0 / bpm
        k = n['k']
        while k > khi: k -= 12
        while k < klo: k += 12
        folded += k != n['k']
        span.append([max(0, s), e, k, n['v']])
    if folded:
        print(f"  warning: {folded} note(s) outside {fontname}'s range {klo}-{khi}, moved by octaves", file=sys.stderr)
    span.sort(key=lambda x: x[0])
    last = {}
    for x in span:                      # a re-struck key must release the earlier note first
        if x[2] in last and last[x[2]][1] > x[0]: last[x[2]][1] = max(last[x[2]][0] + 0.01, x[0] - 0.004)
        last[x[2]] = x
    for s, e, k, v in span:
        ev.append((s, 2, 'on', k, v)); ev.append((e, 0, 'off', k, 0))
    ev.sort(key=lambda x: (x[0], x[1]))
    out, cur = [], 0
    for tt, _, kind, k, v in ev:
        n = int(tt * SR) - cur
        if n > 0: out.append(fs.get_samples(n)); cur += n
        if kind == 'on': fs.noteon(chan, k, v)
        elif kind == 'off': fs.noteoff(chan, k)
        else: fs.cc(chan, k, v)
    n = int(total * SR) - cur
    if n > 0: out.append(fs.get_samples(n))
    fs.delete()
    a = np.concatenate(out).astype(np.float32).reshape(-1, 2).T / 32768.0
    return a[:, :int(total * SR)]

def rms_db(x):
    active = x[:, np.abs(x).max(axis=0) > 1e-4]
    if active.size == 0: return -120
    return 20 * np.log10(np.sqrt(np.mean(active ** 2)) + 1e-12)

def fx(x, chain):
    return Pedalboard(chain)(x, SR)

def pink(n, rnd):
    w = np.fft.rfft(rnd.standard_normal(n))
    f = np.arange(len(w)); f[0] = 1
    y = np.fft.irfft(w / np.sqrt(f), n)
    return y / (np.abs(y).max() + 1e-12)

def vinyl(n, seed, crackle_db=-34, hiss_db=-50):
    rnd = np.random.default_rng(seed)
    ch = []
    for c in range(2):
        x = np.zeros(n)
        k = rnd.poisson(28 * n / SR); idx = rnd.integers(0, n, k)
        x[idx] += rnd.exponential(0.22, k) * rnd.choice([-1, 1], k)
        kb = rnd.poisson(0.35 * n / SR); idx = rnd.integers(0, n, kb)
        x[idx] += rnd.uniform(0.6, 1.0, kb) * rnd.choice([-1, 1], kb)
        kern = rnd.standard_normal(40) * np.exp(-np.arange(40) / 6)
        x = np.convolve(x, kern, 'same')
        ch.append(x)
    cr = np.array(ch, dtype=np.float32)
    cr = fx(cr, [HighpassFilter(700), LowpassFilter(7500)])
    cr *= 10 ** (crackle_db / 20) / (np.abs(cr).max() + 1e-9)
    hs = np.array([pink(n, rnd), pink(n, rnd)], dtype=np.float32)
    hs = fx(hs, [HighpassFilter(300), LowpassFilter(9000)])
    hs *= 10 ** (hiss_db / 20) / (np.sqrt(np.mean(hs ** 2)) + 1e-9) * 0.25
    rb = fx(np.array([pink(n, rnd)] * 2, dtype=np.float32), [LowpassFilter(45)])
    rb *= 10 ** (-48 / 20) / (np.sqrt(np.mean(rb ** 2)) + 1e-9) * 0.3
    return cr + hs + rb

def wow_flutter(x, seed, wow=0.0022, flutter=0.0005):
    rnd = np.random.default_rng(seed)
    n = x.shape[1]; t = np.arange(n) / SR
    drift = np.cumsum(rnd.standard_normal(n // 4410 + 2)); drift -= drift.mean()
    drift = np.interp(np.arange(n), np.linspace(0, n, len(drift)), drift)
    drift = drift / (np.abs(drift).max() + 1e-9) * wow * 0.5
    rate = 1 + wow * np.sin(2 * np.pi * 0.47 * t + rnd.uniform(0, 6.28)) \
             + flutter * np.sin(2 * np.pi * 5.3 * t + rnd.uniform(0, 6.28)) + drift
    pos = np.clip(np.cumsum(rate) - rate[0], 0, n - 1)
    idx = np.arange(n)
    return np.vstack([np.interp(pos, idx, c) for c in x]).astype(np.float32)

def duck_env(n, kicks_sec, depth_db=2.5, rel=0.22):
    env = np.ones(n, dtype=np.float32)
    d = 1 - 10 ** (-depth_db / 20)
    L = int(rel * 4 * SR); shape = 1 - d * np.exp(-np.arange(L) / (rel * SR))
    for s in kicks_sec:
        i = int(s * SR)
        if i >= n: continue
        seg = env[i:i + L]; env[i:i + L] = np.minimum(seg, shape[:len(seg)])
    return env

def lowpass_automation(x, sections, bpm, default=9500):
    """sections: list of (start_sec, end_sec, cutoff). Block-wise cutoff with one-bar ramps."""
    lp = LowpassFilter(cutoff_frequency_hz=default); board = Pedalboard([lp])
    n = x.shape[1]; out = np.zeros_like(x); blk = 1024
    bar = 4 * 60 / bpm
    def cut(ts):
        c = default
        for s, e, f in sections:
            if s <= ts < e: c = f
        for s, e, f in sections:            # ramp into the next section over one bar
            if s - bar <= ts < s:
                prev = default
                for s2, e2, f2 in sections:
                    if s2 <= ts < e2: prev = f2
                a = (ts - (s - bar)) / bar
                c = math.exp(math.log(prev) * (1 - a) + math.log(f) * a)
        return c
    for i in range(0, n, blk):
        lp.cutoff_frequency_hz = float(cut(i / SR))
        out[:, i:i + blk] = board(x[:, i:i + blk], SR, reset=False)
    return out

STEM_DEF = {  # per-stem chain; a song may override any key with song['fx'][stem] (chorus/delay are off unless set)
    'comp':    dict(hp=85, lp=5200, comp=(-22, 2.5, 8, 120), rev=(0.32, 0.55, 0.16, 0.86, 0.9)),
    'mel':     dict(hp=160, lp=6800, comp=(-20, 2, 10, 150), rev=(0.4, 0.5, 0.22, 0.84, 0.8)),
    'arp':     dict(hp=160, lp=6000, rev=(0.35, 0.5, 0.18, 0.85, 0.9)),
    'bass':    dict(hp=35, lp=1400, comp=(-20, 4, 15, 120), dist=5),
    'drums':   dict(resample=18000, hp=45, lp=6200, comp=(-24, 4, 4, 90), dist=7),
    'pad':     dict(hp=200, lp=3200, rev=(0.75, 0.4, 0.45, 0.6, 1.0)),
    'sparkle': dict(hp=500, lp=6500, rev=(0.6, 0.4, 0.35, 0.75, 1.0)),
}

def stem_chain(stem, over=None):
    """resample > high-pass > low-pass > compressor > chorus > delay > drive > reverb, each only if set."""
    p = dict(STEM_DEF[stem]); p.update(over or {})
    ch = []
    if p.get('resample'): ch.append(Resample(p['resample']))
    if p.get('hp'): ch.append(HighpassFilter(p['hp']))
    if p.get('lp'): ch.append(LowpassFilter(p['lp']))
    if p.get('comp'): ch.append(Compressor(*p['comp']))
    if p.get('chorus'): ch.append(Chorus(*p['chorus']))       # (rate_hz, depth, centre_delay_ms, feedback, mix)
    if p.get('delay'): ch.append(Delay(*p['delay']))          # (seconds, feedback, mix)
    if p.get('dist'): ch.append(Distortion(p['dist']))
    if p.get('rev'): ch.append(Reverb(*p['rev']))
    return ch

STEM_FX = {k: (lambda k=k: stem_chain(k)) for k in STEM_DEF}

def widen(a, rate=0.5, depth=0.3, delay_ms=9.0, mix=0.45):
    """Stereo width for a mono-sampled stem (song['fx'][stem]['wide'] = these args). JUCE's chorus runs one LFO
    for both channels, so each side gets its own chorus at a different rate; the mono sum stays clean."""
    l = Pedalboard([Chorus(rate, depth, delay_ms, 0.0, mix)])(a[:1], SR)
    r = Pedalboard([Chorus(rate * 1.37, depth, delay_ms * 1.2, 0.0, mix)])(a[1:], SR)
    return np.vstack([l, r]).astype(np.float32)
LEVEL = {'comp': 0.0, 'mel': 1.0, 'arp': -2.5, 'bass': -1.5, 'drums': -5.0, 'pad': -11.0, 'sparkle': -9.0}

def render_song(song, variant, seed, out_dir, wav_dir):
    rnd = random.Random(seed * 7 + 1)
    sc, total_beats, kicks, inst = compose(song, variant, seed)
    bpm = song['bpm'] * variant.get('tempo', 1.0)
    swing = song.get('swing', 0.06)
    total = total_beats * 60 / bpm + 4.0
    n = int(total * SR)
    mix = np.zeros((2, n), dtype=np.float32)
    lv = dict(LEVEL); lv.update(song.get('levels', {})); lv.update(variant.get('levels', {}))
    stems_used = {}
    for stem, notes in sc.stems.items():
        font = inst.get(stem) or {'comp': 'upright', 'mel': 'upright', 'arp': 'upright', 'bass': 'abass',
                                  'drums': 'kit_std', 'pad': 'pad', 'sparkle': 'upright'}[stem]
        a = render_stem(notes, font, total, bpm, swing, rnd)
        if np.abs(a).max() < 1e-3:    # normalising a silent stem would turn the synth's noise floor into hiss
            print(f"  warning: {song['id']} stem {stem} on {font} rendered silent, skipped", file=sys.stderr)
            continue
        over = song.get('fx', {}).get(stem) or {}
        a = fx(a, stem_chain(stem, over))
        if over.get('wide'): a = widen(a, *over['wide'])
        a *= 10 ** ((-20 - rms_db(a) + lv.get(stem, 0)) / 20)
        mix[:, :a.shape[1]] += a[:, :n]
        stems_used[stem] = font
    # gentle kick ducking of everything but the drums would need stems kept apart; duck the whole mix lightly instead
    ks = [beats_to_sec(k, bpm, swing, True) for k in kicks]
    mix *= duck_env(n, ks, depth_db=variant.get('duck', 1.5))
    lofi = variant.get('lofi', 1.0)
    mix = wow_flutter(mix, seed, wow=0.0022 * lofi, flutter=0.0005 * lofi)
    mix = np.tanh(mix * 1.6) / 1.6
    # section low-pass automation (filtered intro / outro)
    secs, t = [], 0.0
    for sec in song['form']:
        dur = (sec['bars'] * 4 + (sec.get('hold', 4) - 4 if sec.get('end') else 0)) * 60 / bpm
        if sec.get('lp'): secs.append((t, t + dur, sec['lp']))
        t += dur
    mix = lowpass_automation(mix, secs, bpm, default=variant.get('lp', song.get('lp', 9000)))
    mix = fx(mix, [HighpassFilter(32)])
    mix = mix + vinyl(n, seed + 99, crackle_db=-34 + 4 * (lofi - 1), hiss_db=-50)
    meter = pyln.Meter(SR)
    lufs = meter.integrated_loudness(mix.T)
    mix = mix * 10 ** ((-18 - lufs) / 20)
    mix = fx(mix, [Limiter(-1.0, 120)])          # JUCE's limiter adds make-up gain, so measure again after it
    mix = mix * 10 ** ((-18 - meter.integrated_loudness(mix.T)) / 20)
    peak = np.abs(mix).max()
    if peak > 0.89: mix *= 0.89 / peak
    # trim the silent tail: keep 2.5 s after the last note's natural decay
    vid = variant.get('id', 'v1')
    base = f"{song['id']}_{vid}"
    os.makedirs(out_dir, exist_ok=True); os.makedirs(wav_dir, exist_ok=True)
    wav = os.path.join(wav_dir, base + '.wav')
    sf.write(wav, mix.T, SR, subtype='PCM_16')
    mp3 = os.path.join(out_dir, base + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '192k',
                    '-metadata', f"title={song['title']}", '-metadata', 'artist=雾雾的歌单', mp3], check=True)
    meta = {'song': song['id'], 'title': song['title'], 'variant': variant, 'seed': seed, 'bpm': bpm,
            'duration_s': round(n / SR, 2), 'stems': stems_used, 'lufs_before_norm': round(lufs, 2),
            'engine': 'tools/music/lofi.py', 'sample_libraries': 'see tools/music/CREDITS.md'}
    json.dump(meta, open(os.path.join(out_dir, base + '.json'), 'w'), ensure_ascii=False, indent=1)
    return mp3, meta

def _render_job(job):
    setname, sid, vid, out, wav = job
    songs = load_set(setname)
    s = next(x for x in songs.SONGS if x['id'] == sid)
    v = next(x for x in songs.variants_for(s) if x['id'] == vid)
    mp3, meta = render_song(s, v, v.get('seed', songs.seed_for(s, v)), os.path.join(out, s['id']), wav)
    return f"{s['id']:<14} {v['id']} {meta['duration_s']:6.1f}s  {mp3}"

def load_set(name):
    """'now' = songs.py (the current piano playlist); 'era' = songs_era.py (guitar and synth playlists)."""
    sys.path.insert(0, HERE)
    import importlib
    return importlib.import_module({'now': 'songs', 'era': 'songs_era'}[name])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--set', default='now', choices=['now', 'era'])
    ap.add_argument('--variants', default='')
    ap.add_argument('--jobs', type=int, default=1, help='render this many songs at once')
    ap.add_argument('--out', default=os.path.join(ROOT, 'art', 'v5', 'audio', 'music', 'composed'))
    ap.add_argument('--wav', default=os.path.expanduser('~/.cache/monika-audio/renders'))
    a = ap.parse_args()
    songs = load_set(a.set)
    todo = [s for s in songs.SONGS if not a.ids or s['id'] in a.ids]
    jobs = []
    for s in todo:
        vs = songs.variants_for(s)
        if a.variants: vs = [v for v in vs if v['id'] in a.variants.split(',')]
        jobs += [(a.set, s['id'], v['id'], a.out, a.wav) for v in vs]
    if a.jobs > 1:
        from multiprocessing import Pool
        with Pool(a.jobs) as p:
            for line in p.imap_unordered(_render_job, jobs): print(line, flush=True)
    else:
        for j in jobs: print(_render_job(j), flush=True)

if __name__ == '__main__':
    main()
