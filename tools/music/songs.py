"""The v5 playlist, written by hand: chords, melodies and form for each track.

Melody notation: NOTE/BEATS, r = rest, ~ = a slipped (wrong, quiet) note, ! = accent; | is only for reading.
Every melody phrase must fill whole bars. Her signature motif (MOTIF) appears once per era:
「台灯」 now on piano, and later in the guitar and synth era playlists.
"""
import hashlib

# her motif in Eb: 5-1-2-3 rising, then 2-1-6-5 falling
MOTIF_EB = "Bb4/.5 Eb5/.5 F5/.5 G5/2.5 | F5/1 Eb5/1 C5/1 Bb4/1"


def std_form(mel_a1=(None, 'a1'), mel_a2=('a2', 'a1'), mel_b=('b1', 'b2'), mel_a3=('a1', 'a2'),
             drums='rim', bass='roots', comp='charleston', pad_b=True, intro_lp=1400, sparkle=0.15,
             hold=6, intro_bars=4, outro=None, extra=()):
    """extra: melodies for further 8-bar A sections before the outro (the breaks need them to reach two minutes)."""
    return [
        dict(prog='A', bars=intro_bars, comp='held', sparkle=sparkle, lp=intro_lp, dyn=0.8),
        dict(prog='A', bars=8, comp=comp, bass=bass, drums=drums, mel=list(mel_a1), dyn=0.9),
        dict(prog='A', bars=8, comp=comp, bass=bass, drums=drums, mel=list(mel_a2), dyn=0.95),
        dict(prog='B', bars=8, comp=comp, bass=bass, drums=drums, mel=list(mel_b), pad=pad_b, dyn=1.0),
        dict(prog='A', bars=8, comp=comp, bass=bass, drums=drums, mel=list(mel_a3), dyn=0.95),
        *[dict(prog='A', bars=8, comp=comp, bass=bass, drums=drums, mel=list(m), dyn=0.92) for m in extra],
        outro or dict(prog='A', bars=4, comp='held', bass=bass, sparkle=0.2, lp=2600, dyn=0.8),
        dict(prog='END', bars=1, end=True, hold=hold, comp='held', bass='roots', dyn=0.75),
    ]


SONGS = [
    # 1 ─ 下雨的周二: F major, soft, rain-like high notes in the intro and outro
    dict(id='rainy_tuesday', title='下雨的周二', bpm=72, swing=0.05,
         inst=dict(comp='upright', mel='upright', bass='abass', drums='kit_jazz', sparkle='upright', pad='pad'),
         prog=dict(A='Bbmaj9 | Am7 | Gm9 | C7sus4 C7', B='Dm9 | Am7 | Bbmaj9 | C7sus4', END='Fmaj9'),
         mel=dict(
             a1="r/1 A5/.5 G5/.5 F5/1 C5/1 | D5/.5 E5/1.5 r/1 C5/.5 D5/.5 | F5/1 E5/.5 D5/.5 A4/2 | r/1 G4/.5 A4/.5 Bb4/1 C5/1",
             a2="r/1 A5/.5 G5/.5 F5/.5 G5/.5 A5/1 | C6/1.5 A5/.5 G5/2 | F5/.5 E5/.5 D5/.5 C5/.5 D5/2 | r/2 E5/.5 F5/.5 G5/1",
             b1="F5/1.5 E5/.5 D5/1 A4/1 | C5/1.5 E5/.5 G5/2 | F5/.5 A5/.5 C6/1 A5/1 F5/1 | G5/3 r/1",
             b2="A5/1.5 G5/.5 F5/1 E5/1 | E5/1 D5/.5 C5/.5 A4/2 | Bb4/.5 D5/.5 F5/.5 A5/.5 C6/2 | Bb5/2 A5/1 G5/1"),
         form=std_form(drums='rim', sparkle=0.18)),

    # 2 ─ 热可可: Bb major, Rhodes, warm and a little bouncy
    # The Rhodes sample is mono, so the comping gets lofi.widen (2026-12-08: v1 measured side -19 dB below mid).
    dict(id='hot_cocoa', title='热可可', bpm=78, swing=0.07, fx=dict(comp=dict(wide=(0.5, 0.3, 9.0, 0.45))),
         inst=dict(comp='ep', mel='ep', bass='fbass', drums='kit_room', sparkle='vibes', pad='pad'),
         prog=dict(A='Ebmaj9 | D7b13 | Gm9 | C9 F13', B='Cm9 | F13 | Bbmaj9 | G7b9', END='Bbmaj9'),
         mel=dict(
             a1="r/.5 Bb4/.5 D5/.5 F5/.5 G5/1.5 F5/.5 | A5/1.5 F#5/.5 C6/1 Bb5/1 | A5/2 G5/.5 F5/.5 D5/1 | E5/1 D5/.5 C5/.5 Eb5/1 D5/1",
             a2="r/.5 Bb4/.5 D5/.5 F5/.5 Bb5/1.5 A5/.5 | F#5/1 A5/.5 C6/.5 D6/2 | Bb5/1 A5/.5 G5/.5 F5/.5 D5/1.5 | C5/2 r/2",
             b1="Eb5/1 D5/.5 C5/.5 G5/2 | A5/1 F5/.5 Eb5/.5 D5/2 | D5/.5 F5/.5 A5/.5 C6/.5 Bb5/2 | B5/1 Ab5/1 G5/1 F5/1",
             b2="G5/1.5 F5/.5 Eb5/1 C5/1 | Eb5/1.5 D5/.5 C5/1 A4/1 | Bb4/1 D5/1 F5/1 A5/1 | Ab5/2 F5/1 D5/1"),
         form=std_form(drums='boombap', bass='walk_end', comp=['charleston', 'push'], sparkle=0.1)),

    # 3 ─ 第 3 套: D dorian, focused; the ostinato cycles in threes against the 4/4 bar
    dict(id='set_three', title='第 3 套', bpm=76, swing=0.04, arp=[0, 2, 3],
         inst=dict(comp='upright', mel='upright', arp='upright', bass='abass', drums='kit_room', sparkle='upright', pad='pad'),
         prog=dict(A='Dm9 | G13 | Dm9 | G13', B='Bbmaj7 | Am7 | Gm9 | A7sus4 A7b9', END='Dm9'),
         mel=dict(
             a1="A5/3 G5/.5 F5/.5 | E5/2 D5/2 | A5/1.5 C6/.5 A5/2 | B5/4",
             a2="D6/1.5 C6/.5 A5/1 F5/1 | E5/1.5 F5/.5 G5/2 | F5/1 E5/1 D5/1 C5/1 | B4/3 r/1",
             b1="F5/3 E5/.5 D5/.5 | C5/2 E5/2 | D5/1.5 E5/.5 F5/1 G5/1 | E5/2 C#5/2",
             b2="D5/.5 F5/.5 A5/1 C6/1 A5/1 | G5/1.5 E5/.5 C5/2 | Bb4/1 D5/1 F5/1 A5/1 | G5/2 E5/2"),
         levels=dict(comp=-4.0, arp=-1.0),
         form=[
             dict(prog='A', bars=4, arp=True, nocomp=True, comp=None, lp=1600, dyn=0.8),
             dict(prog='A', bars=8, arp=True, comp='held', bass='two', drums='boombap', mel=[None, 'a1'], dyn=0.9),
             dict(prog='A', bars=8, arp=True, comp='held', bass='two', drums='boombap', mel=['a2', 'a1'], dyn=0.95),
             dict(prog='B', bars=8, arp=True, comp='held', bass='roots', drums='boombap', mel=['b1', 'b2'], pad=True, dyn=1.0),
             dict(prog='A', bars=8, arp=True, comp='held', bass='two', drums='boombap', mel=['a2', 'a1'], dyn=0.95),
             dict(prog='A', bars=4, arp=True, comp=None, nocomp=True, lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # 4 ─ 错题本: A minor; the first time through she hits a wrong note and corrects it, the second time she doesn't
    dict(id='wrong_notes', title='错题本', bpm=70, swing=0.06,
         inst=dict(comp='grand', mel='grand', bass='abass', drums='kit_brush', sparkle='grand', pad='pad'),
         prog=dict(A='Am9 | Fmaj7 | Dm9 | E7b9 | Am9 | Fmaj7 | Bm7b5 | E7sus4 E7',
                   B='Fmaj7 | G6 | Em7 | Am9 | Dm9 | G13 | Cmaj7 | E7b9', END='Am9'),
         mel=dict(
             a1x="E5/1.5 D5/.5 C5/1 B4/1 | Bb4/.25~ A4/1.75 C5/1 E5/1 | F5/1.5 E5/.5 D5/1 C5/1 | B4/3 r/1 | "
                 "E5/1.5 D5/.5 C5/1 E5/1 | A5/2 G5/1 E5/1 | D5/1.5 C5/.5 B4/1 A4/1 | A4/2 G#4/2",
             a1="E5/1.5 D5/.5 C5/1 B4/1 | A4/2 C5/1 E5/1 | F5/1.5 E5/.5 D5/1 C5/1 | B4/3 r/1 | "
                "E5/1.5 D5/.5 C5/1 E5/1 | A5/2 G5/1 E5/1 | D5/1.5 C5/.5 B4/1 A4/1 | A4/2 G#4/2",
             b1="A5/1.5 G5/.5 F5/1 E5/1 | D5/2 B4/2 | G5/1.5 F#5/.5 E5/1 B4/1 | C5/2 E5/2 | "
                "F5/1.5 E5/.5 D5/1 A4/1 | B4/2 D5/1 F5/1 | E5/1.5 D5/.5 C5/1 B4/1 | G#4/3 r/1"),
         form=std_form(mel_a1=('a1x',), mel_a2=('a1',), mel_b=('b1',), mel_a3=('a1',), drums='brush', sparkle=0.08)),

    # 5 ─ 台灯: Eb major, the softest; carries her motif
    dict(id='desk_lamp', title='台灯', bpm=74, swing=0.05,
         inst=dict(comp='upright', mel='upright', bass='abass', drums='kit_brush', sparkle='upright', pad='pad'),
         prog=dict(A='Ebmaj9 | Abmaj9 | Ebmaj9 | Abmaj9', B='Cm9 | Bb7sus4 Bb7 | Abmaj9 | Fm9 Bb13', END='Ebmaj9'),
         mel=dict(
             a1=MOTIF_EB + " | Bb4/.5 Eb5/.5 F5/.5 G5/1.5 Bb5/1 | Ab5/2 G5/2",
             a2="G5/1.5 Ab5/.5 Bb5/2 | C6/1 Bb5/1 G5/1 Eb5/1 | F5/1.5 G5/.5 Bb5/1 G5/1 | Eb5/4",
             b1="G5/1.5 F5/.5 Eb5/1 D5/1 | F5/2 r/2 | Eb5/1 C5/1 Ab4/2 | Bb4/4",
             b2="Eb5/.5 G5/.5 Bb5/.5 D6/.5 C6/2 | Bb5/1 Ab5/1 F5/2 | C5/.5 Eb5/.5 G5/.5 Bb5/.5 Ab5/2 | G5/2 F5/2",
             motif_end=MOTIF_EB + " | r/4 | r/4"),
         comp_vel=0.85,
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.12, lp=1300, dyn=0.75),
             dict(prog='A', bars=8, comp='held', bass='roots', pad=True, mel=[None, 'a1'], dyn=0.85),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='brush', mel=['a1', 'a2'], dyn=0.9),
             dict(prog='B', bars=8, comp='charleston', bass='roots', drums='brush', pad=True, mel=['b1', 'b2'], dyn=0.95),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='brush', mel=['a1', 'a2'], dyn=0.9),
             dict(prog='A', bars=4, comp='held', pad=True, mel=['motif_end'], lp=2200, dyn=0.75),
             dict(prog='END', bars=1, end=True, hold=7, comp='held', bass='roots', pad=True, dyn=0.7),
         ]),

    # 6 ─ 21:00: C major, the brightest of the eight (the stream starts at nine)
    dict(id='nine_pm', title='21:00', bpm=80, swing=0.08,
         inst=dict(comp='ep', mel='upright', bass='fbass', drums='kit_room', sparkle='vibes', pad='pad'),
         prog=dict(A='Cmaj9 | Am9 | Dm9 | G13', B='Fmaj9 | E7b9 | Am9 D9 | Dm9 G7b9', END='Cmaj9'),
         mel=dict(
             a1="r/.5 E5/.5 G5/.5 B5/1 A5/.5 G5/1 | E5/1 C5/.5 D5/1 E5/1.5 | F5/.5 A5/.5 C6/.5 A5/1 F5/.5 E5/1 | D5/2 r/2",
             a2="r/.5 G5/.5 B5/.5 D6/1 C6/.5 B5/1 | A5/1.5 G5/.5 E5/2 | F5/.5 E5/.5 D5/.5 C5/.5 A4/1 C5/1 | B4/1 D5/1 F5/1 E5/1",
             b1="A5/1.5 G5/.5 E5/1 C5/1 | B4/1.5 D5/.5 G#5/2 | A5/1 E5/1 F#5/1 A5/1 | F5/1 D5/1 B4/1 Ab4/1",
             b2="C6/1.5 B5/.5 A5/1 G5/1 | G#5/1 F5/1 D5/1 B4/1 | C5/.5 E5/.5 A5/1 F#5/1 C6/1 | A5/1 F5/1 D5/2"),
         form=std_form(drums='boombap', bass='walk_end', comp=['push', 'charleston'], sparkle=0.1)),

    # 7 ─ 还有五分钟: G major, sentimental minor iv, a soft clock ticking in the intro and outro
    dict(id='five_more', title='还有五分钟', bpm=77, swing=0.06, tick=86,
         inst=dict(comp='grand', mel='grand', bass='abass', drums='kit_jazz', sparkle='musicbox', pad='pad'),
         prog=dict(A='Gmaj7 | Bm7 | Cmaj9 | Cm6 | Gmaj7 | Em9 | Am9 | D7sus4 D7',
                   B='Em9 | Bm7 | Cmaj9 | Gmaj7 | Am9 | Bm7 | Cmaj9 | D7sus4 D7', END='Gmaj7'),
         mel=dict(
             a1="B5/1 A5/.5 G5/.5 D5/2 | F#5/1 E5/.5 D5/.5 B4/2 | E5/1.5 D5/.5 E5/1 G5/1 | Eb5/3 r/1 | "
                "B5/1 A5/.5 G5/.5 D5/1 G5/1 | F#5/1.5 E5/.5 B4/2 | C5/1 E5/1 G5/1 B5/1 | A5/2 F#5/2",
             b1="G5/1.5 F#5/.5 E5/1 B4/1 | D5/1.5 C#5/.5 D5/2 | E5/1 G5/1 B5/1 D6/1 | B5/2 r/2 | "
                "C6/1.5 B5/.5 A5/1 E5/1 | F#5/1.5 E5/.5 D5/2 | E5/.5 G5/.5 B5/1 A5/1 G5/1 | A5/4"),
         form=[
             dict(prog='A', bars=4, comp='held', tick=True, lp=1500, dyn=0.8),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='rim', dyn=0.9),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='rim', mel=['a1'], dyn=0.95),
             dict(prog='B', bars=8, comp='charleston', bass='roots', drums='rim', pad=True, mel=['b1'], dyn=1.0),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='rim', mel=['a1'], dyn=0.95),
             dict(prog='A', bars=4, comp='held', tick=True, lp=2400, dyn=0.8),
             dict(prog='END', bars=1, end=True, hold=6, comp='held', bass='roots', dyn=0.75),
         ]),

    # 8 ─ 晚安: Db major, a lullaby that closes the playlist
    dict(id='good_night', title='晚安', bpm=68, swing=0.04,
         inst=dict(comp='upright', mel='upright', bass='abass', drums='kit_brush', sparkle='musicbox', pad='pad'),
         prog=dict(A='Dbmaj9 | Gbmaj9 | Fm7 | Bbm9 | Ebm9 | Ab13 | Dbmaj9 | Ab7sus4',
                   B='Gbmaj9 | Fm7 | Ebm9 | Ab13 | Gbmaj9 | F7b9 | Bbm9 | Ab7sus4 Ab7', END='Dbmaj9'),
         mel=dict(
             a1="F5/1.5 Eb5/.5 Db5/1 Ab4/1 | Bb4/2 Db5/2 | C5/1.5 Db5/.5 Eb5/1 F5/1 | Db5/4 | "
                "Eb5/1.5 F5/.5 Gb5/1 Bb5/1 | Ab5/2 Gb5/1 Eb5/1 | F5/2 Eb5/1 Db5/1 | Eb5/4",
             b1="Db6/1.5 Bb5/.5 Ab5/1 F5/1 | Ab5/1.5 F5/.5 Eb5/2 | Gb5/1 F5/1 Eb5/1 Db5/1 | C5/2 Eb5/2 | "
                "Db5/.5 F5/.5 Ab5/.5 C6/.5 Bb5/2 | A5/1 C6/1 Eb5/1 Gb5/1 | F5/1.5 Eb5/.5 Db5/2 | Eb5/2 C5/2"),
         comp_vel=0.85,
         form=[
             dict(prog='A', bars=4, comp='held', pad=True, sparkle=0.1, lp=1200, dyn=0.75),
             dict(prog='A', bars=8, comp='held', bass='roots', pad=True, mel=['a1'], dyn=0.85),
             dict(prog='B', bars=8, comp='charleston', bass='roots', drums='brush', mel=['b1'], dyn=0.9),
             dict(prog='A', bars=8, comp='charleston', bass='roots', drums='brush', mel=['a1'], dyn=0.9),
             dict(prog='B', bars=8, comp='held', bass='roots', pad=True, sparkle=0.12, dyn=0.8),
             dict(prog='A', bars=4, comp='held', pad=True, lp=1800, dyn=0.7),
             dict(prog='END', bars=1, end=True, hold=8, comp='held', bass='roots', pad=True, dyn=0.65),
         ]),

    # break 1 ─ 休息一下: C major, brighter and quicker, kalimba lead. Written in D first, moved to C on
    # 2026-12-08: the kalimba library stops at C6, so the D6/C#6 peaks of the D version rendered silent.
    dict(id='break_rest', title='休息一下', bpm=86, swing=0.1, kind='break', sparkle_base=72,
         inst=dict(comp='ep2', mel='kalimba', bass='fbass', drums='kit_room', sparkle='kalimba', pad='pad'),
         prog=dict(A='Cmaj9 | Am9 | Fmaj9 | G13', B='Dm9 | Em7 | Fmaj9 | G7sus4 G7', END='Cmaj9'),
         mel=dict(
             a1="E5/.5 G5/.5 A5/.5 G5/.5 E5/1 D5/1 | C5/.5 E5/.5 G5/1 B5/1 A5/1 | A5/.5 G5/.5 E5/.5 C5/.5 D5/2 | r/1 B4/.5 D5/.5 G5/1 F5/1",
             a2="G5/1 A5/.5 G5/.5 E5/1 C5/1 | E5/.5 D5/.5 C5/.5 B4/.5 A4/2 | C5/1 D5/.5 E5/.5 G5/1 A5/1 | G5/3 r/1",
             b1="F5/1 E5/.5 D5/.5 A4/2 | G5/1 F#5/.5 E5/.5 B4/2 | C5/.5 E5/.5 G5/.5 A5/.5 C6/2 | C6/2 B5/2",
             b2="A5/1.5 G5/.5 F5/1 E5/1 | D5/1 E5/1 G5/2 | A5/.5 G5/.5 F5/.5 E5/.5 C5/2 | D5/2 B4/2",
             c1="C6/1.5 B5/.5 G5/1 E5/1 | A5/1 G5/.5 E5/.5 C5/2 | F5/.5 A5/.5 C6/.5 A5/.5 G5/1 E5/1 | D5/3 r/1"),
         form=std_form(drums='boombap', bass='pulse', comp=['pulse', 'charleston'], sparkle=0.08, intro_lp=2000,
                       extra=[('c1', 'a1')])),

    # break 2 ─ 喝口水: A major, vibraphone lead (both breaks got a fifth A section on 2026-12-08 to reach 2 min)
    dict(id='break_water', title='喝口水', bpm=88, swing=0.08, kind='break', end_bass=1.8,  # bass rings through the fade
         inst=dict(comp='upright', mel='vibes', bass='fbass', drums='kit_room', sparkle='vibes', pad='pad'),
         prog=dict(A='Amaj7 | C#m7 | Dmaj9 | E7sus4 E7', B='F#m9 | C#m7 | Dmaj9 | Bm9 E13', END='Amaj9'),
         mel=dict(
             a1="C#6/1 B5/.5 A5/.5 E5/2 | G#5/1 E5/.5 C#5/.5 B4/2 | F#5/.5 A5/.5 C#6/1 E6/1 C#6/1 | B5/2 G#5/2",
             a2="E5/.5 A5/.5 C#6/.5 B5/.5 A5/2 | G#5/.5 B5/.5 E6/1 C#6/2 | A5/1 F#5/.5 E5/.5 D5/1 C#5/1 | B4/2 D5/2",
             b1="A5/1.5 G#5/.5 F#5/1 C#5/1 | E5/1.5 D#5/.5 E5/2 | F#5/.5 A5/.5 C#6/.5 E6/.5 D6/2 | D6/1 B5/1 G#5/1 E5/1",
             b2="C#6/1 B5/1 A5/1 G#5/1 | E5/2 B4/2 | A4/.5 C#5/.5 E5/.5 F#5/.5 A5/2 | F#5/1 D5/1 E5/2",
             c1="E6/1.5 C#6/.5 A5/1 E5/1 | G#5/1 B5/.5 C#6/.5 E6/2 | F#5/1 A5/1 C#6/1 E6/1 | D6/2 G#5/2"),
         form=std_form(drums='boombap', bass='walk_end', comp=['push', 'pulse'], sparkle=0.08, intro_lp=2000,
                       extra=[('c1', 'a1')])),
]


def seed_for(song, variant):
    return int(hashlib.md5(f"{song['id']}:{variant['id']}".encode()).hexdigest()[:8], 16)


ALT_KEYS = {'upright': 'grand', 'grand': 'upright', 'ep': 'upright', 'ep2': 'ep'}
ALT_KIT = {'kit_jazz': 'kit_brush', 'kit_brush': 'kit_jazz', 'kit_room': 'kit_std', 'kit_std': 'kit_room'}
ALT_STYLE = {'rim': 'brush', 'brush': 'rim', 'boombap': 'boombap'}


def variants_for(song):
    """v1 as written; v2 swaps the keys and the drum kit; v3 is v1 slower and more worn."""
    i = song['inst']
    v2_inst = {'comp': ALT_KEYS.get(i['comp'], 'grand'), 'mel': ALT_KEYS.get(i['mel'], i['mel']),
               'drums': ALT_KIT.get(i['drums'], i['drums'])}
    if 'arp' in i: v2_inst['arp'] = ALT_KEYS.get(i['arp'], i['arp'])
    return [
        {'id': 'v1'},
        {'id': 'v2', 'inst': v2_inst, 'drums_map': ALT_STYLE},
        {'id': 'v3', 'tempo': 0.96, 'lofi': 1.5, 'lp': 7200, 'duck': 2.5},
    ]
