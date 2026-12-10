"""The old playlists heard in her VODs, written by hand like songs.py and rendered by lofi.py.

  two years ago (days 1-412):   acoustic guitar lo-fi: nylon / steel strings, brushes, upright bass
  one year ago  (days 413-868): synth lo-fi: polysynth, Rhodes, square and saw leads, 808 kit, synth bass, pads

Same notation as songs.py: NOTE/BEATS, r = rest, ~ slipped note, ! accent, | only for reading.
A melody may hold a note across a bar line; each phrase must still add up to whole bars.

Her motif (songs.MOTIF_EB, 5-1-2-3 rising then 2-1-6-5 falling) turns up in six of the twelve:
  guitar  草稿纸     E major, the whole motif re-rhythmed in the outro, picked out plainly
          橡皮       F# dorian, the motif inverted (5-2-1-b7 falling, then rising back), opens every A
          课间       G major, only the first four notes, as the A hook and sequenced up through the B
  synth   荧光笔     F major, augmented to double length in the bridge, harmonised two ways
          冰美式     Ab major, head in the original rhythm, tail re-rhythmed, head repeated in E (a
                     chromatic-mediant step: same tune, a major third down)
          楼下的猫   E / C# minor, dotted (synth-era bounce), second time with the tail inverted

Render:  ~/.venvs/monika-audio/bin/python tools/music/lofi.py --set era [ids] [--variants v1,v2] --jobs 6
"""
import hashlib
from songs import MOTIF_EB  # noqa: F401  (kept here so the transformations above can be checked against it)

# ---------------------------------------------------------------- shared settings
GTR = dict(vrange=(48, 72), vcenter=60, lh_lo=40)              # guitar-shaped voicings, thumb bass from E2
GTR_FX = {'arp': dict(hp=70, lp=5200), 'comp': dict(lp=4600), 'mel': dict(hp=140, lp=5600)}


def synth_fx(bpm, lead='square', comp='polysynth'):
    """Lead gets a dotted-eighth echo; polysynth/Rhodes comping gets a slow chorus."""
    dot8 = 0.75 * 60 / bpm
    lead_fx = {'square': dict(hp=220, lp=3600, delay=(dot8, 0.28, 0.2)),
               'saw': dict(hp=250, lp=3000, delay=(dot8, 0.3, 0.2)),
               'polysynth': dict(lp=4400, delay=(dot8, 0.25, 0.18)),
               'ep': dict(lp=5200, chorus=(0.6, 0.25, 7.0, 0.0, 0.35), delay=(dot8, 0.2, 0.14)),
               'ep2': dict(lp=5000, delay=(dot8, 0.22, 0.16))}[lead]
    comp_fx = dict(lp=4300, wide=(0.45, 0.3, 9.0, 0.45)) if comp in ('polysynth', 'ep', 'ep2') else {}
    return {'mel': lead_fx, 'comp': comp_fx, 'arp': dict(lp=4200, delay=(dot8, 0.2, 0.15), wide=(0.6, 0.25, 8.0, 0.35))}


SONGS = [
    # ════════════════════════════════════════ two years ago: acoustic guitar ════════════════════════════════════════

    # G1 ─ 草稿纸: E major, Travis-picked steel strings, nylon lead; borrowed iv (Am6) and bVII (D/E). Motif in the outro.
    dict(id='scratch_paper', title='草稿纸', era='guitar', key='E major', bpm=80, swing=0.06,
         inst=dict(arp='steel', comp='nylon', mel='nylon', bass='abass', drums='kit_brush', sparkle='kalimba'),
         arp=[3, 1, None, 2, 3, 1, None, 2], arp_thumb=[0, 2, 4, 6], arp_alt=True, arp_dur=1.2, strum=0.022,
         sparkle_base=72, levels=dict(arp=0.0, comp=-4.0, mel=1.5, sparkle=-12.0), fx=GTR_FX, **GTR,
         prog=dict(A='Emaj9 | C#m7 | Amaj9 | Am6 | Emaj9 | G#m7 C#7 | F#m9 | B7sus4 B7',
                   B='Amaj7 | B6 | G#m7 | C#m7 | F#m7 | D/E | Amaj7 | B7sus4', END='Emaj9'),
         mel=dict(
             a1="G#5/1.5 F#5/.5 E5/1 B4/1 | C#5/2 r/1 E5/.5 F#5/.5 | G#5/1 A5/.5 G#5/.5 E5/1 C#5/1 | C5/3 r/1 | "
                "B4/1 E5/.5 G#5/.5 B5/1.5 A5/.5 | G#5/1 F#5/1 E#5/1 r/1 | F#5/1.5 A5/.5 C#6/1 A5/1 | G#5/2 F#5/2",
             a2="G#5/1.5 F#5/.5 E5/1 B4/1 | C#5/2 r/1 C#5/.5 E5/.5 | A5/1.5 G#5/.5 F#5/1 E5/1 | C5/1 E5/1 A5/2 | "
                "G#5/3 r/1 | B5/1 G#5/.5 F#5/.5 E#5/1 C#5/1 | E5/1 F#5/1 A5/1 C#6/1 | B5/4",
             b1="C#6/1.5 B5/.5 A5/1 E5/1 | D#5/2 F#5/2 | G#5/1.5 F#5/.5 D#5/1 B4/1 | E5/3 r/1 | "
                "A5/1.5 G#5/.5 F#5/1 C#5/1 | D5/2 F#5/1 A5/1 | G#5/1 E5/1 C#5/1 E5/1 | F#5/4",
             motif="B4/1 E5/.5 F#5/.5 G#5/2 | F#5/.5 E5/.5 C#5/1 B4/2 | r/2 C#5/1 E5/1 | E5/4"),
         form=[
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, lp=1800, dyn=0.8),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, arp=True, comp='strum4', bass='roots', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brushlite', sparkle=0.12, dyn=0.85),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a1'], dyn=0.95),
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, bass='roots', mel=['motif'], lp=2600, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # G2 ─ 图书馆三楼: B minor bossa, nylon comping in a tresillo, vibes lead; harmonic-minor V and a Neapolitan Cmaj7#11.
    dict(id='library_3f', title='图书馆三楼', era='guitar', key='B minor', bpm=74, swing=0.03,
         inst=dict(comp='nylon', mel='vibes', bass='abass', drums='kit_jazz', sparkle='nylon'),
         strum=0.008, sparkle_base=76, comp_vel=0.9, levels=dict(comp=0.0, mel=0.0, drums=-6.0, sparkle=-12.0),
         fx=dict(GTR_FX, mel=dict(hp=150, lp=6000)), **GTR,
         prog=dict(A='Bm9 | Em9 | A13 | Dmaj7 | Gmaj7 | C#m7b5 F#7b9 | Bm9 | Cmaj7#11',
                   B='Gmaj7 | Gm6 | F#m7 | Bm9 | Em9 | A13 | Dmaj9 | F#7b9', END='Bm9'),
         mel=dict(
             a1="r/.5 F#5/1 E5/.5 D5/1 C#5/1 | B4/2.5 r/1.5 | r/.5 E5/1 F#5/.5 G5/1 E5/1 | C#5/3 r/1 | "
                "r/.5 B5/1 A5/.5 F#5/1 D5/1 | E5/1.5 G5/.5 A#4/2 | B4/1 D5/1 F#5/1 A5/1 | G5/2 F#5/2",
             a2="r/.5 F#5/1 E5/.5 D5/1 C#5/1 | B4/1 D5/.5 E5/.5 F#5/2 | r/.5 G5/1 F#5/.5 E5/1 C#5/1 | D5/3 r/1 | "
                "r/.5 D6/1 B5/.5 A5/1 F#5/1 | G5/1.5 E5/.5 C#5/1 A#4/1 | B4/4 | r/4",
             b1="B5/1.5 A5/.5 F#5/2 | Bb5/1.5 A5/.5 G5/1 E5/1 | A5/1 F#5/1 E5/1 C#5/1 | D5/3 r/1 | "
                "r/.5 G5/1 F#5/.5 E5/1 B4/1 | C#5/1 E5/1 G5/1 F#5/1 | E5/2 C#5/2 | A#4/1 C#5/1 E5/1 G5/1"),
         form=[
             dict(prog='A', bars=4, comp='tresillo', lp=1700, dyn=0.8),
             dict(prog='A', bars=8, comp='tresillo', bass='bossa', drums='cross', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, comp='tresillo', bass='bossa', drums='cross', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, comp='tresillo', bass='bossa', drums='cross', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='tresillo', bass='bossa', drums='cross', sparkle=0.1, dyn=0.85),
             dict(prog='A', bars=8, comp='tresillo', bass='bossa', drums='cross', mel=['a1'], dyn=0.95),
             dict(prog='A', bars=4, comp='held', bass='roots', lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # G3 ─ 早八: D mixolydian, strummed steel strings and a kalimba tune; C/D vamp, borrowed Fmaj7 (bIII) in the B.
    dict(id='early_class', title='早八', era='guitar', key='D mixolydian', bpm=84, swing=0.06,
         inst=dict(comp='steel', mel='kalimba', bass='abass', drums='kit_brush', sparkle='kalimba'),
         strum=0.02, comp_root=True, comp_vel=0.85, sparkle_base=72,
         levels=dict(comp=-1.0, mel=1.0, sparkle=-12.0), fx=dict(GTR_FX, mel=dict(hp=200, lp=6000)), **GTR,
         prog=dict(A='Dadd9 | Cadd9/D | Gmaj7/D | Dadd9 | Bm7 | Cadd9 | G6 | A7sus4',
                   B='Gmaj9 | A6 | F#m7 | Bm7 | Em9 | Fmaj7 | G6 | A7sus4 A7', END='Dadd9'),
         mel=dict(
             a1="F#5/.5 A5/.5 F#5/.5 E5/.5 D5/1 A4/1 | C5/1 D5/.5 E5/.5 G5/2 | F#5/1 E5/.5 D5/.5 B4/1 D5/1 | A4/3 r/1 | "
                "B4/.5 D5/.5 F#5/.5 A5/.5 B5/1 A5/1 | G5/1.5 E5/.5 C5/1 D5/1 | B4/1 D5/1 E5/1 G5/1 | E5/2 r/2",
             a2="F#5/.5 A5/.5 F#5/.5 E5/.5 D5/1 A4/1 | C5/1 D5/.5 E5/.5 G5/2 | F#5/1 E5/.5 D5/.5 B4/1 D5/1 | A4/3 r/1 | "
                "A5/1.5 B5/.5 A5/1 F#5/1 | G5/1 E5/1 C5/1 E5/1 | D5/1.5 E5/.5 G5/1 B5/1 | A5/4",
             b1="B5/1.5 A5/.5 F#5/1 D5/1 | E5/1.5 F#5/.5 C#5/2 | A5/1 F#5/1 E5/1 C#5/1 | D5/3 r/1 | "
                "G5/1.5 F#5/.5 E5/1 B4/1 | A5/1.5 G5/.5 E5/1 C5/1 | B4/1 D5/1 G5/1 B5/1 | A5/2 C#5/2"),
         form=[
             dict(prog='A', bars=4, comp='held', lp=1900, dyn=0.8),
             dict(prog='A', bars=8, comp='strum8', bass='two', drums='brush', mel=['a1'], dyn=0.88),
             dict(prog='A', bars=8, comp='strum8', bass='two', drums='brush', mel=['a2'], dyn=0.92),
             dict(prog='B', bars=8, comp='strum8', bass='roots', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='strum4', bass='two', drums='brushlite', sparkle=0.14, dyn=0.82),
             dict(prog='B', bars=8, comp='strum8', bass='roots', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='strum8', bass='two', drums='brush', mel=['a2'], dyn=0.92),
             dict(prog='A', bars=4, comp='held', bass='roots', lp=2600, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # G4 ─ 橡皮: F# dorian, slow nylon picking; B13 is the dorian IV. Each A opens with the motif inverted.
    dict(id='eraser', title='橡皮', era='guitar', key='F# dorian', bpm=68, swing=0.04,
         inst=dict(arp='nylon', comp='nylon', mel='nylon', bass='abass', drums='kit_brush', sparkle='kalimba'),
         arp=[None, 1, 2, 3, None, 2, 1, 2], arp_thumb=[0, 4], arp_dur=1.6, thumb_dur=1.9, strum=0.03,
         sparkle_base=72, levels=dict(arp=0.0, mel=1.5, bass=-3.0, sparkle=-12.0), fx=GTR_FX, **GTR,
         prog=dict(A='F#m9 | B13 | F#m9 | B13 | Dmaj7 | C#m7 | Bm9 | C#7sus4 C#7b9',
                   B='Amaj7 | G#m7b5 C#7 | F#m9 | E6 | Dmaj9 | C#m7 | Bm9 | C#7sus4 C#7', END='F#m9'),
         mel=dict(
             a1="C#6/.5 G#5/.5 F#5/.5 E5/2.5 | F#5/1 G#5/1 B5/1 C#6/1 | A5/1.5 G#5/.5 E5/2 | D#5/3 r/1 | "
                "C#5/1 E5/1 F#5/1 A5/1 | G#5/2 E5/2 | F#5/1.5 E5/.5 D5/1 C#5/1 | B4/2 E#5/2",
             a2="C#6/.5 G#5/.5 F#5/.5 E5/2.5 | F#5/1 G#5/1 B5/1 D#6/1 | C#6/3 r/1 | r/4 | "
                "F#5/1.5 E5/.5 C#5/1 A4/1 | B4/1 C#5/1 E5/1 G#5/1 | A5/2 F#5/2 | G#5/4",
             b1="E5/1.5 G#5/.5 C#6/2 | B5/1 D5/1 E#5/1 B4/1 | A5/3 r/1 | G#5/1 B5/1 C#6/1 E6/1 | "
                "C#6/1.5 A5/.5 F#5/2 | G#5/1.5 E5/.5 B4/2 | D5/1 F#5/1 A5/1 C#6/1 | B5/2 E#5/2"),
         form=[
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, lp=1500, dyn=0.78),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='roots', mel=['a1'], dyn=0.85),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='roots', drums='brushlite', mel=['a2'], dyn=0.9),
             dict(prog='B', bars=8, arp=True, comp=None, nocomp=True, bass='roots', drums='brush', mel=['b1'], dyn=0.95),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='roots', drums='brushlite', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, sparkle=0.12, lp=2200, dyn=0.75),
             dict(prog='END', bars=1, end=True, hold=8, comp='held', bass='roots', dyn=0.7),
         ]),

    # G5 ─ 便利店: C major with a lydian D/C, borrowed Fm6, Abmaj7 and Ebmaj7; walking upright bass, brushes.
    dict(id='corner_store', title='便利店', era='guitar', key='C major', bpm=76, swing=0.08,
         inst=dict(comp='steel', mel='nylon', bass='abass', drums='kit_brush', sparkle='kalimba'),
         strum=0.012, comp_vel=0.82, sparkle_base=72, levels=dict(comp=-1.5, mel=1.5, bass=-0.5, sparkle=-12.0),
         fx=dict(GTR_FX, comp=dict(lp=4000)), **GTR,
         prog=dict(A='Cmaj9 | D/C | Fmaj7 | Fm6 | Em7 | A7b9 | Abmaj7 | G7sus4',
                   B='Am9 | Em7 | Fmaj7 | Cmaj7/E | Dm9 | Ebmaj7 | Dm9 | G13', END='Cmaj9'),
         mel=dict(
             a1="E5/1 G5/.5 B5/.5 A5/1 G5/1 | F#5/2 r/1 A5/.5 F#5/.5 | E5/1.5 C5/.5 A4/1 C5/1 | Ab4/3 r/1 | "
                "B4/.5 D5/.5 G5/.5 B5/.5 A5/1 G5/1 | C#5/1 E5/1 Bb5/1 G5/1 | C5/1.5 Eb5/.5 G5/2 | F5/2 r/2",
             a2="E5/1 G5/.5 B5/.5 D6/1 B5/1 | A5/1 F#5/1 D5/2 | C5/1 E5/1 A5/1 G5/1 | F5/1.5 Ab5/.5 D5/2 | "
                "G5/2 E5/2 | Bb4/1 C#5/1 E5/1 G5/1 | Eb5/4 | D5/2 F5/1 G5/1",
             b1="C6/1.5 B5/.5 G5/1 E5/1 | D5/1 E5/1 G5/2 | A5/1.5 G5/.5 E5/1 C5/1 | B4/3 r/1 | "
                "F5/.5 A5/.5 C6/.5 E6/.5 D6/2 | Bb5/1 G5/1 D5/1 Eb5/1 | F5/1.5 E5/.5 D5/1 C5/1 | B4/1 D5/1 E5/1 F5/1"),
         form=[
             dict(prog='A', bars=4, comp='held', lp=1700, dyn=0.8),
             dict(prog='A', bars=8, comp='charleston', bass='walk', drums='brush', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, comp='charleston', bass='walk', drums='brush', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, comp=['charleston', 'push'], bass='walk', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='push', bass='walk', drums='brushlite', sparkle=0.1, dyn=0.85),
             dict(prog='A', bars=8, comp='charleston', bass='walk', drums='brush', mel=['a2'], dyn=0.95),
             dict(prog='A', bars=4, comp='held', bass='roots', lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # G6 ─ 课间: G major, the brightest; borrowed Cm6 and Bbmaj7. The motif's first four notes are the hook.
    dict(id='recess', title='课间', era='guitar', key='G major', bpm=88, swing=0.07,
         inst=dict(arp='nylon', comp='steel', mel='nylon', bass='abass', drums='kit_brush', sparkle='kalimba'),
         arp=[None, 2, None, 3, None, 1, 2, 3], arp_thumb=[0, 2, 4, 6], arp_alt=True, arp_dur=1.0, strum=0.02,
         sparkle_base=72, levels=dict(arp=0.0, comp=-4.0, mel=1.5, sparkle=-12.0), fx=GTR_FX, **GTR,
         prog=dict(A='Gmaj7 | Em9 | Cmaj9 | D7sus4 D7 | Gmaj7 | Bm7 | Cmaj7 | Cm6',
                   B='Am7 | Bm7 | Cmaj7 | Bbmaj7 | Am7 | D9 | Gmaj7/B | D7sus4', END='Gmaj7'),
         mel=dict(
             a1="D5/.5 G5/.5 A5/.5 B5/2.5 | r/1 A5/.5 G5/.5 F#5/1 E5/1 | G5/1.5 E5/.5 B4/2 | C5/1.5 D5/.5 A4/2 | "
                "D5/.5 G5/.5 A5/.5 B5/2.5 | r/1 D6/.5 C#6/.5 B5/1 F#5/1 | G5/1.5 E5/.5 B5/2 | Eb5/2 A5/2",
             a2="D5/.5 G5/.5 A5/.5 B5/2.5 | r/1 B5/.5 A5/.5 G5/1 F#5/1 | E5/1 G5/1 B5/1 D6/1 | C6/2 A5/1 F#5/1 | "
                "D5/.5 G5/.5 A5/.5 B5/1.5 D6/1 | C#6/1.5 B5/.5 F#5/2 | E5/1 G5/1 C6/1 B5/1 | A5/3 r/1",
             b1="E5/.5 A5/.5 B5/.5 C6/2.5 | F#5/.5 B5/.5 C#6/.5 D6/2.5 | G5/.5 C6/.5 D6/.5 E6/2.5 | D6/2 A5/1 F5/1 | "
                "E5/1.5 G5/.5 C6/2 | B5/1 A5/1 F#5/1 E5/1 | D5/2 F#5/2 | G5/3 r/1"),
         form=[
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, lp=2000, dyn=0.8),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, arp=True, comp='strum4', bass='roots', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brushlite', sparkle=0.14, dyn=0.85),
             dict(prog='B', bars=8, arp=True, comp='strum4', bass='roots', drums='brush', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, arp=True, comp=None, nocomp=True, bass='two', drums='brush', mel=['a2'], dyn=0.95),
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, bass='roots', lp=2600, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # ════════════════════════════════════════ one year ago: synth ════════════════════════════════════════

    # S1 ─ 耳机: C minor, polysynth stabs over a pad, square lead; dorian F9, harmonic-minor G7b13, Neapolitan Dbmaj7.
    dict(id='headphones', title='耳机', era='synth', key='C minor', bpm=82, swing=0.03, pedal=False,
         inst=dict(comp='polysynth', mel='square', arp='ep2', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         arp=[0, 2, 1, 3, 2, 4, 3, 1], arp_dur=0.45, levels=dict(comp=-2.0, mel=-0.5, pad=-6.0, arp=-4.0, drums=-5.5),
         fx=synth_fx(82, 'square', 'polysynth'),
         prog=dict(A='Cm9 | Abmaj9 | Ebmaj7 | Bb6 | Cm9 | F9 | Abmaj7 | G7b13',
                   B='Fm9 | Bb13 | Ebmaj9 | Cm9 | Dbmaj7 | Cm9 | Abmaj7 | G7sus4 G7b9', END='Cm9'),
         mel=dict(
             a1="G5/1.5 Eb5/.5 D5/1 C5/1 | Eb5/2 r/1 C5/.5 Eb5/.5 | G5/1.5 F5/.5 D5/1 Bb4/1 | C5/3 r/1 | "
                "G5/1.5 Bb5/.5 C6/1 Bb5/1 | A5/2 G5/1 Eb5/1 | C5/1.5 Eb5/.5 G5/2 | F5/1 Eb5/1 B4/1 D5/1",
             a2="G5/1.5 Eb5/.5 D5/1 C5/1 | Eb5/1 F5/1 G5/1 Bb5/1 | D6/2 Bb5/1 G5/1 | F5/2 D5/2 | "
                "Eb5/.5 G5/.5 Bb5/.5 D6/.5 C6/2 | A5/1.5 G5/.5 F5/1 Eb5/1 | Eb5/3 r/1 | D5/2 B4/2",
             b1="Ab5/1.5 G5/.5 F5/1 C5/1 | D5/2 G5/2 | G5/1 Bb5/1 D6/2 | C6/3 r/1 | "
                "F5/1.5 Ab5/.5 Db6/2 | C6/1 Bb5/1 G5/1 Eb5/1 | C5/1.5 Eb5/.5 G5/2 | F5/2 Ab5/1 B4/1"),
         form=[
             dict(prog='A', bars=4, comp=None, nocomp=True, pad=True, drums='tick', lp=1500, dyn=0.8),
             dict(prog='A', bars=8, comp='stabs', pad=True, bass='syncop', drums='synth', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, comp='stabs', pad=True, bass='syncop', drums='synth', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, comp='held', pad=True, bass='roots', drums='synth', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp=None, nocomp=True, arp=True, pad=True, bass='syncop', drums='synth_half', dyn=0.88),
             dict(prog='B', bars=8, comp='held', arp=True, pad=True, bass='roots', drums='synth', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=4, comp='held', pad=True, bass='roots', lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', pad=True, bass='roots', dyn=0.75),
         ]),

    # S2 ─ 荧光笔: F major, Rhodes and pad, soft polysynth lead; borrowed Bbm6 and Abmaj7. Bridge: the motif at half speed.
    dict(id='highlighter', title='荧光笔', era='synth', key='F major', bpm=70, swing=0.04,
         inst=dict(comp='ep', mel='polysynth', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         comp_vel=0.9, levels=dict(comp=0.0, mel=0.0, pad=-7.0, drums=-6.5, sparkle=-11.0),
         fx=synth_fx(70, 'polysynth', 'ep'),
         prog=dict(A='Fmaj9 | Em7 A7b9 | Dm9 | Bbm6 | Am7 | Abmaj7 | Gm9 | C9sus4',
                   B='Bbmaj7 | Am7 | Gm9 | C9sus4 | Dm9 | Bbmaj9 | Gm9 | C7sus4 C7b9', END='Fmaj9'),
         mel=dict(
             a1="A5/1.5 G5/.5 E5/1 C5/1 | D5/2 C#5/1 Bb4/1 | A4/1 D5/1 F5/1 A5/1 | Db5/3 r/1 | "
                "C5/1.5 E5/.5 G5/2 | Eb5/1.5 C5/.5 G4/2 | Bb4/1 D5/1 F5/1 A5/1 | G5/4",
             a2="A5/1.5 G5/.5 E5/1 C5/1 | G5/1.5 E5/.5 C#5/2 | D5/1 F5/1 A5/1 C6/1 | Bb5/2 Db6/2 | "
                "C6/1.5 B5/.5 A5/1 E5/1 | Eb5/3 r/1 | F5/1.5 G5/.5 A5/1 Bb5/1 | C6/2 r/2",
             b_motif="C5/1 F5/1 G5/1 A5/5 G5/2 F5/2 | D5/2 C5/2 | C5/1 F5/1 G5/1 A5/3 C6/2 | Bb5/2 A5/2 | G5/2 E5/2"),
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.1, lp=1300, dyn=0.78),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['a1'], dyn=0.88),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['a2'], dyn=0.92),
             dict(prog='B', bars=8, comp='held', pad=True, bass='roots', drums='tick', mel=['b_motif'], dyn=0.95),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.12, lp=2000, dyn=0.75),
             dict(prog='END', bars=1, end=True, hold=7, comp='held', pad=True, bass='roots', dyn=0.7),
         ]),

    # S3 ─ 23:30: E minor, square arpeggio, filtered saw lead; B7#9 and a lydian bII (Fmaj7#11) before the turnaround.
    dict(id='half_eleven', title='23:30', era='synth', key='E minor', bpm=86, swing=0.02, pedal=False,
         inst=dict(comp='polysynth', mel='saw', arp='square', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         arp=[0, 1, 2, 3, 4, 3, 2, 1], arp_dur=0.4, comp_vel=0.8,
         levels=dict(comp=-4.0, mel=-1.0, arp=-5.0, pad=-6.0, drums=-5.5), fx=synth_fx(86, 'saw', 'polysynth'),
         prog=dict(A='Em9 | Cmaj7 | G6 | D/F# | Em9 | Cmaj7 | Am9 | B7#9',
                   B='Cmaj9 | D6 | Bm7 | Em9 | Am9 | D9 | Fmaj7#11 | B7sus4 B7', END='Em9'),
         mel=dict(
             a1="B4/.5 E5/.5 G5/.5 B5/1.5 A5/1 | G5/1.5 E5/.5 B4/2 | D5/.5 E5/.5 G5/1 A5/1 B5/1 | A5/3 r/1 | "
                "B4/.5 E5/.5 G5/.5 B5/1.5 D6/1 | C6/1.5 B5/.5 G5/2 | A5/1 C6/1 B5/1 G5/1 | D#5/2 F#5/1 A5/1",
             a2="B4/.5 E5/.5 G5/.5 B5/1.5 A5/1 | G5/1.5 A5/.5 B5/2 | D6/1.5 B5/.5 G5/1 E5/1 | F#5/4 | "
                "E5/.5 G5/.5 B5/.5 E6/1.5 D6/1 | C6/2 G5/2 | A5/1.5 B5/.5 C6/1 E6/1 | D#6/4",
             b1="G5/1.5 E5/.5 B5/2 | A5/1.5 F#5/.5 B5/2 | D6/1 C#6/1 B5/1 F#5/1 | G5/3 r/1 | "
                "C6/1.5 B5/.5 A5/1 E5/1 | F#5/1.5 E5/.5 C5/2 | A5/1.5 B5/.5 C6/1 E6/1 | E5/2 D#5/2"),
         form=[
             dict(prog='A', bars=4, comp=None, nocomp=True, arp=True, pad=True, lp=1600, dyn=0.8),
             dict(prog='A', bars=8, comp='held', arp=True, pad=True, bass='syncop', drums='synth', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, comp='held', arp=True, pad=True, bass='syncop', drums='synth', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, comp='push', pad=True, bass='roots', drums='synth', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp=None, nocomp=True, arp=True, pad=True, bass='roots', drums='synth_half', dyn=0.85),
             dict(prog='B', bars=8, comp='push', arp=True, pad=True, bass='roots', drums='synth', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='held', arp=True, pad=True, bass='syncop', drums='synth', mel=['a2'], dyn=0.95),
             dict(prog='A', bars=4, comp=None, nocomp=True, arp=True, pad=True, lp=2400, dyn=0.78),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', pad=True, bass='roots', dyn=0.75),
         ]),

    # S4 ─ 冰美式: Ab major, FM-ish Rhodes comping, Rhodes lead; Emaj7 is a chromatic mediant, Dbm6 a borrowed iv.
    # The motif's head opens the A in the original rhythm; the tail is re-rhythmed; the head comes back in E.
    dict(id='iced_coffee', title='冰美式', era='synth', key='Ab major', bpm=78, swing=0.03,
         inst=dict(comp='ep2', mel='ep', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         comp_vel=0.85, levels=dict(comp=-2.0, mel=0.5, pad=-7.0, drums=-5.5, sparkle=-11.0),
         fx=synth_fx(78, 'ep', 'ep2'),
         prog=dict(A='Abmaj9 | Fm9 | Dbmaj9 | Eb7sus4 | Abmaj9 | Emaj7 | Dbmaj7 | Eb13',
                   B='Dbmaj9 | Cm7 | Bbm9 | Eb13 | Dbmaj7 | Dbm6 | Abmaj7/C | Bbm7 Eb7', END='Abmaj9'),
         mel=dict(
             a1="Eb5/.5 Ab5/.5 Bb5/.5 C6/2.5 | Bb5/.5 Ab5/.5 F5/1 Eb5/2 | F5/1.5 Eb5/.5 C5/2 | Db5/2 r/2 | "
                "C6/1.5 Bb5/.5 Ab5/1 Eb5/1 | B4/.5 E5/.5 F#5/.5 G#5/2.5 | F5/1.5 Ab5/.5 C6/2 | Bb5/1 G5/1 F5/1 C5/1",
             a2="Eb5/.5 Ab5/.5 Bb5/.5 C6/2.5 | Eb6/1 C6/1 Ab5/2 | Ab5/1.5 F5/.5 C5/2 | Bb4/1 Db5/1 Eb5/1 F5/1 | "
                "Ab5/1.5 G5/.5 Eb5/2 | D#5/1 E5/1 G#5/1 B5/1 | C6/1.5 Bb5/.5 Ab5/1 F5/1 | G5/4",
             b1="Ab5/1.5 F5/.5 Eb5/1 C5/1 | Eb5/2 G5/2 | F5/1.5 Db5/.5 C5/2 | Bb4/1 C5/1 Db5/1 G5/1 | "
                "F5/.5 Ab5/.5 C6/.5 Eb6/.5 Db6/2 | Fb5/1.5 Ab5/.5 Bb5/2 | C6/1 Bb5/1 Ab5/1 Eb5/1 | F5/2 G5/2"),
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.1, lp=1500, dyn=0.8),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='syncop', drums='synth', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='syncop', drums='synth', mel=['a2'], dyn=0.95),
             dict(prog='B', bars=8, comp='push', pad=True, bass='roots', drums='synth', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='push', pad=True, bass='syncop', drums='synth_half', sparkle=0.1, dyn=0.85),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='syncop', drums='synth', mel=['a1'], dyn=0.95),
             dict(prog='A', bars=4, comp='held', pad=True, bass='roots', lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', pad=True, bass='roots', dyn=0.75),
         ]),

    # S5 ─ 复习周: G dorian, half-time 808, polysynth and pad, DX-style lead; C13 is the dorian IV, Abmaj7#11 a lydian bII.
    dict(id='review_week', title='复习周', era='synth', key='G dorian', bpm=72, swing=0.03, pedal=False,
         inst=dict(comp='polysynth', mel='ep2', arp='ep', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         arp=[0, 2, 3, 2, 1, 2, 3, 4], arp_dur=0.5, comp_vel=0.85,
         levels=dict(comp=-2.5, mel=0.5, arp=-4.0, pad=-6.0, drums=-6.0), fx=synth_fx(72, 'ep2', 'polysynth'),
         prog=dict(A='Gm9 | C13 | Gm9 | C13 | Ebmaj9 | Dm7 | Cm9 | D7sus4 D7#9',
                   B='Bbmaj7 | Am7b5 D7b9 | Gm9 | Fmaj7 | Ebmaj7 | Abmaj7#11 | Gm9 | D7sus4', END='Gm9'),
         mel=dict(
             a1="D5/1.5 F5/.5 A5/1 Bb5/1 | A5/2 E5/2 | G5/1.5 F5/.5 D5/2 | E5/3 r/1 | "
                "G5/.5 Bb5/.5 D6/.5 F6/.5 Eb6/2 | D6/1 C6/1 A5/1 F5/1 | G5/1.5 Bb5/.5 D5/2 | C5/2 F5/2",
             a2="D5/1.5 F5/.5 A5/1 Bb5/1 | C6/1 A5/1 G5/1 E5/1 | F5/1.5 G5/.5 Bb5/2 | A5/4 | "
                "Bb5/1.5 G5/.5 D5/2 | F5/1 A5/1 C6/1 E6/1 | D6/2 Bb5/2 | A5/2 F#5/2",
             b1="D6/1.5 C6/.5 A5/1 F5/1 | G5/1 Eb5/1 F#5/1 C5/1 | D5/3 r/1 | C5/1 E5/1 G5/1 A5/1 | "
                "Bb5/1.5 G5/.5 D5/2 | C6/1.5 D6/.5 Eb6/2 | D6/1 Bb5/1 A5/1 F5/1 | G5/2 A5/2"),
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, lp=1400, dyn=0.78),
             dict(prog='A', bars=8, comp='two', pad=True, bass='two', drums='synth_half', mel=['a1'], dyn=0.88),
             dict(prog='A', bars=8, comp='two', pad=True, bass='two', drums='synth_half', mel=['a2'], dyn=0.92),
             dict(prog='B', bars=8, comp='held', arp=True, pad=True, bass='roots', drums='synth_half', mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp=None, nocomp=True, arp=True, pad=True, bass='two', drums='tick', dyn=0.85),
             dict(prog='A', bars=8, comp='two', pad=True, bass='two', drums='synth_half', mel=['a2'], dyn=0.92),
             dict(prog='A', bars=4, comp='held', pad=True, bass='roots', lp=2200, dyn=0.78),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', pad=True, bass='roots', dyn=0.72),
         ]),

    # S6 ─ 楼下的猫: C# minor, the slowest; Rhodes and pad, soft low square lead, music-box drops; Am6 is a borrowed
    # chromatic colour. The motif comes in dotted (in E, over C#m9), and the second time its tail is turned upside down.
    dict(id='downstairs_cat', title='楼下的猫', era='synth', key='C# minor', bpm=66, swing=0.03,
         inst=dict(comp='ep', mel='square', bass='synbass', drums='kit_808', pad='pad', sparkle='musicbox'),
         comp_vel=0.85, levels=dict(comp=0.0, mel=-1.0, pad=-6.5, drums=-7.0, sparkle=-10.0),
         fx=synth_fx(66, 'square', 'ep'),
         prog=dict(A='C#m9 | Amaj9 | F#13 | G#7sus4 G#7b9 | C#m9 | Emaj7/B | Am6 | G#7sus4',
                   B='Amaj9 | B6 | G#m7 | C#m9 | F#m9 | B13 | Emaj7 | G#7b13', END='C#m9'),
         mel=dict(
             a1="B4/.75 E5/.75 F#5/.5 G#5/2 | F#5/.75 E5/.75 C#5/.5 B4/2 | A#4/1 C#5/1 D#5/1 E5/1 | C#5/2 B#4/2 | "
                "E5/1.5 G#5/.5 B5/2 | D#5/1 E5/1 G#5/1 B5/1 | C5/1.5 E5/.5 F#5/2 | D#5/4",
             a2="B4/.75 E5/.75 F#5/.5 G#5/2 | A5/1 B5/1 D#6/1 E6/1 | D#6/1.5 C#6/.5 A#5/2 | C#6/2 A5/2 | "
                "G#5/1.5 E5/.5 D#5/2 | B4/1 D#5/1 F#5/1 G#5/1 | A5/1.5 E5/.5 C5/2 | C#5/4",
             b1="C#6/1.5 B5/.5 G#5/1 E5/1 | D#5/1.5 F#5/.5 G#5/2 | B5/1 A#5/1 F#5/1 D#5/1 | E5/3 r/1 | "
                "A5/1.5 G#5/.5 E5/1 C#5/1 | D#5/1 F#5/1 A5/1 G#5/1 | G#5/1.5 B5/.5 D#6/2 | E5/2 B#4/2"),
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.12, lp=1300, dyn=0.75),
             dict(prog='A', bars=8, comp='held', pad=True, bass='roots', drums='tick', mel=['a1'], dyn=0.85),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['a2'], dyn=0.9),
             dict(prog='B', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['b1'], dyn=0.95),
             dict(prog='A', bars=8, comp='charleston', pad=True, bass='roots', drums='synth_half', mel=['a1'], dyn=0.9),
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.14, lp=1900, dyn=0.72),
             dict(prog='END', bars=1, end=True, hold=8, comp='held', pad=True, bass='roots', dyn=0.68),
         ]),
]

for _s in SONGS:                 # synths sustain forever under the pedal: let the last chord go at the end of its hold
    if _s['era'] == 'synth': _s.setdefault('end_release', True)

GUITAR = [s for s in SONGS if s['era'] == 'guitar']
SYNTH = [s for s in SONGS if s['era'] == 'synth']


def seed_for(song, variant):
    return int(hashlib.md5(f"{song['id']}:{variant['id']}".encode()).hexdigest()[:8], 16)


ALT = {'nylon': 'steel', 'steel': 'nylon', 'polysynth': 'ep', 'ep': 'polysynth', 'ep2': 'polysynth'}
ALT_KIT = {'kit_brush': 'kit_jazz', 'kit_jazz': 'kit_brush', 'kit_808': 'kit_808'}


def variants_for(song):
    """v1 as written; v2 swaps the accompaniment between nylon and steel (guitar) or polysynth and Rhodes (synth)
    and changes the kit; the lead stays, since several melodies sit above the steel guitar's top note."""
    i = song['inst']
    v2 = {k: ALT.get(i[k], i[k]) for k in ('comp', 'arp') if k in i}
    v2['drums'] = ALT_KIT.get(i['drums'], i['drums'])
    return [{'id': 'v1'}, {'id': 'v2', 'inst': v2}]
