#!/usr/bin/env python3
"""Turn the chosen renders into the site's music: clean endings, era wear, one loudness, mp3, data/music.json.

  ~/.venvs/monika-audio/bin/python tools/music/export_site.py [--only now,break,guitar,synth] [--jobs 8]

Reads the 16-bit masters lofi.py leaves in ~/.cache/monika-audio/renders (re-rendering any that are missing),
writes v5/site/audio/music/{now,guitar,synth}/<id>.mp3, v5/site/data/music.json, the 「音乐」 section of
v5/site/CREDITS.md, and a sidecar per file in art/v5/audio/music/site/<set>/<id>.json.

Processing, in order:
  now     fade-in 20 ms; the last chord rings for 70% of its hold, then a 3 s cosine fade to silence
  guitar  (two years ago) mono; wow and flutter on top of the master's; 90 Hz-11 kHz band-limit; tape hiss
          about 8-10 dB above the master's floor; four or five short dropouts; then the same ending
  synth   (one year ago) side narrowed to 45%; lighter wow; 40 Hz-15 kHz band-limit; light hiss; one tiny
          dropout; the fade finishes before the last chord is let go
  all     integrated loudness -18 LUFS (EBU R128), true peak kept under -1 dBTP; mp3 128k (now) / 96k (eras)
"""
import os, sys, io, json, argparse, subprocess, re
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lofi  # noqa: E402

ROOT = lofi.ROOT
SR = lofi.SR
SITE = os.path.join(ROOT, 'v5', 'site')
WAVS = os.path.expanduser('~/.cache/monika-audio/renders')
SIDE = os.path.join(ROOT, 'art', 'v5', 'audio', 'music', 'site')
TMP = os.environ.get('MUSIC_TMP', '/tmp/claude-1000/s/392772545761/scratchpad/music/export')
TARGET = -18.0

# ---------------------------------------------------------------- what goes on the site, and why
NOW_KEYS = {'rainy_tuesday': 'F major', 'hot_cocoa': 'Bb major', 'set_three': 'D dorian', 'wrong_notes': 'A minor',
            'desk_lamp': 'Eb major', 'nine_pm': 'C major', 'five_more': 'G major', 'good_night': 'Db major',
            'break_rest': 'C major', 'break_water': 'A major'}
PICKS = {
    'now': [
        ('rainy_tuesday', 'v2', 'grand and brushes: 8 dB more 4-8 kHz than the upright, so the tune reads through '
                                'rain; tail decays on its own; widest stereo of the three for the opener'),
        ('hot_cocoa', 'v1', 'the Rhodes track the title was written for (v2 swaps in a piano); re-rendered with '
                            'lofi.widen on the comping, side level -19 -> -10 dB'),
        ('set_three', 'v1', 'upright: loudness range 8.4 LU against 11.3 for the grand, which jumps out of the rain'),
        ('wrong_notes', 'v1', 'grand and brushes: the slipped note in the first A stays audible; tail decays'),
        ('desk_lamp', 'v1', 'upright and brushes, the softest; v2 has 10.4 LU range and less presence'),
        ('nine_pm', 'v1', 'Rhodes comping under an upright lead keeps a second electric-piano colour in the list; '
                          '7.3 LU against 8.8 for v2'),
        ('five_more', 'v1', 'grand with rim and the music-box clock as written; tail decays; balances the uprights'),
        ('good_night', 'v1', 'upright and brushes for the lullaby that closes the list; v2 swaps to rim clicks'),
    ],
    'break': [
        ('break_rest', 'v1', 're-rendered after the fixes (moved D -> C so the kalimba sounds, a fifth A section to pass '
                             'two minutes); FM Rhodes and room kit; '
                             'brightest of the list, as a break should be'),
        ('break_water', 'v1', 'upright and vibes, 6.5 LU range (v2 7.8, the grand); a little quicker and brighter '
                              'than the main list, as a break should be'),
    ],
}
ERA_WHY = {'guitar': 'v1 as written: idiomatic guitar for each piece (Travis picking and strumming on steel, '
                     'bossa and slow picking on nylon); v2 swaps nylon and steel',
           'synth': 'v1 as written; v2 swaps polysynth and Rhodes comping'}


def load_sets():
    import songs, songs_era
    now = {s['id']: s for s in songs.SONGS}
    era = {s['id']: s for s in songs_era.SONGS}
    out = dict(PICKS)
    out['guitar'] = [(s['id'], 'v1', ERA_WHY['guitar']) for s in songs_era.GUITAR]
    out['synth'] = [(s['id'], 'v1', ERA_WHY['synth']) for s in songs_era.SYNTH]
    return out, now, era, songs, songs_era


# ---------------------------------------------------------------- dsp helpers
def sos_lp(f, order=10): return signal.butter(order, f, 'low', fs=SR, output='sos')
def sos_hp(f, order=2): return signal.butter(order, f, 'high', fs=SR, output='sos')
def filt(sos, x): return signal.sosfiltfilt(sos, x, axis=-1).astype(np.float32)


def raised_cos(n, rising=True):
    u = np.linspace(0, 1, max(n, 1))
    g = 0.5 - 0.5 * np.cos(np.pi * u)
    return g if rising else g[::-1]


def hiss(n, rng, rms_db, lo, hi, channels):
    """Tape/stream hiss: mostly white with a pink part, band-limited."""
    w = rng.standard_normal((channels, n))
    p = np.vstack([lofi.pink(n, rng) for _ in range(channels)])
    p /= np.sqrt(np.mean(p ** 2)) + 1e-12
    h = 0.75 * w + 0.5 * p
    h = filt(sos_hp(lo, 2), h)
    h = filt(sos_lp(hi, 6), h)
    return (h / (np.sqrt(np.mean(h ** 2)) + 1e-12) * 10 ** (rms_db / 20)).astype(np.float32)


def dropouts(n, rng, count, depth_db, dur_s, avoid_head_s, avoid_tail_s):
    """A gain envelope with short dips, like an old recording losing the signal for a moment."""
    env = np.ones(n, dtype=np.float32)
    lo, hi = int(avoid_head_s * SR), int(n - avoid_tail_s * SR)
    events = []
    if hi <= lo: return env, events
    for _ in range(count):
        c = int(rng.integers(lo, hi))
        d = int(rng.uniform(*dur_s) * SR)
        depth = 10 ** (-rng.uniform(*depth_db) / 20)
        ramp = int(0.008 * SR)
        seg = np.full(d + 2 * ramp, depth, dtype=np.float32)
        seg[:ramp] = 1 - (1 - depth) * raised_cos(ramp)
        seg[-ramp:] = 1 - (1 - depth) * raised_cos(ramp, rising=False)
        a = max(0, c - len(seg) // 2)
        b = min(n, a + len(seg))
        env[a:b] = np.minimum(env[a:b], seg[:b - a])
        events.append({'t': round(a / SR, 2), 'ms': round(d / SR * 1000), 'db': round(20 * np.log10(depth), 1)})
    return env, sorted(events, key=lambda e: e['t'])


def degrade(x, era, seed, ending_s):
    """x: (2, n) float32 at -18 LUFS. Returns (channels, n) and a description of what was done."""
    rng = np.random.default_rng(seed)
    n = x.shape[1]
    if era == 'guitar':
        m = x.mean(axis=0, keepdims=True)
        m = lofi.wow_flutter(m, seed + 5, wow=0.0042, flutter=0.0013)
        m = filt(sos_hp(90, 2), m)
        m = filt(sos_lp(11000, 10), m)
        m = filt(signal.butter(1, 2600, 'low', fs=SR, output='sos'), m) * 0.18 + m * 0.82   # a little duller
        env, ev = dropouts(n, rng, int(rng.integers(4, 6)), (8, 18), (0.05, 0.16), 12.0, ending_s + 6)
        m = m * env
        m = m + hiss(n, rng, -53.0, 400, 11000, 1)
        desc = dict(channels='mono', wow=0.0042, flutter=0.0013, band="90 Hz - 11 kHz", hiss_dbfs=-53.0,
                    dull='18% of a 2.6 kHz low-pass mixed in', dropouts=ev)
        return m.astype(np.float32), desc
    if era == 'synth':
        mid, side = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2 * 0.45
        y = np.vstack([mid + side, mid - side]).astype(np.float32)
        y = lofi.wow_flutter(y, seed + 5, wow=0.0028, flutter=0.0007)
        y = filt(sos_hp(40, 2), y)
        y = filt(sos_lp(15000, 8), y)
        env, ev = dropouts(n, rng, 1, (4, 7), (0.04, 0.07), 20.0, ending_s + 6)
        y = y * env
        y = y + hiss(n, rng, -60.0, 800, 15000, 2) * np.array([[1.0], [0.9]], dtype=np.float32)
        desc = dict(channels='stereo, side x0.45', wow=0.0028, flutter=0.0007, band='40 Hz - 15 kHz',
                    hiss_dbfs=-60.0, dropouts=ev)
        return y.astype(np.float32), desc
    return x, dict(channels='stereo (as rendered)')


def ending(x, end_onset_s, hold_s, sustaining=False):
    """Fade in 20 ms; let the last chord ring for 70% of its hold, then a 3 s cosine fade to digital silence.
    Synths don't decay, so their fade runs from 30% to 95% of the hold (at least 2.5 s) and is over before
    the keys are let go; otherwise the release lands mid-fade as a 10 dB step."""
    n = x.shape[1]
    fi = int(0.02 * SR)
    x[:, :fi] *= raised_cos(fi)
    if sustaining:
        fs = int((end_onset_s + 0.3 * hold_s) * SR)
        fl = int(max(2.5, 0.65 * hold_s) * SR)
    else:
        fs = int((end_onset_s + 0.7 * hold_s) * SR)
        fl = int(3.0 * SR)
    fs = min(fs, n - fl)
    x = x[:, :fs + fl].copy()
    x[:, fs:] *= raised_cos(fl, rising=False)
    return x, dict(fade_in_ms=20, fade_out_start_s=round(fs / SR, 2), fade_out_s=3.0)


def true_peak_db(x):
    return 20 * np.log10(np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max() + 1e-12)


def normalise(x):
    meter = pyln.Meter(SR)
    g = TARGET - meter.integrated_loudness(x.T)
    x = x * 10 ** (g / 20)
    tp = true_peak_db(x)
    if tp > -1.0:                                  # never needed so far (PLR ~11), but keep the ceiling honest
        x = x * 10 ** ((-1.0 - tp) / 20)
    return x.astype(np.float32)


def measure_mp3(path):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'wav', '-acodec', 'pcm_f32le', '-'],
                         capture_output=True, check=True).stdout
    y, sr = sf.read(io.BytesIO(raw), always_2d=True)
    meter = pyln.Meter(sr)
    tail = y[-int(0.05 * sr):]
    return dict(lufs=round(meter.integrated_loudness(y), 2), true_peak_db=round(true_peak_db(y.T), 2),
                dur=round(len(y) / sr, 2), channels=y.shape[1],
                last_50ms_db=round(20 * np.log10(np.sqrt(np.mean(tail ** 2)) + 1e-12), 1))


# ---------------------------------------------------------------- one track
def export_one(job):
    group, sid, vid, why = job
    _, now, era, songs, songs_era = load_sets()
    mod, song = (songs, now[sid]) if sid in now else (songs_era, era[sid])
    variant = next(v for v in mod.variants_for(song) if v['id'] == vid)
    seed = variant.get('seed', mod.seed_for(song, variant))
    wav = os.path.join(WAVS, f'{sid}_{vid}.wav')
    if not os.path.exists(wav):
        lofi.render_song(song, variant, seed, os.path.join(ROOT, 'art', 'v5', 'audio', 'music', 'composed', sid), WAVS)
    x, sr = sf.read(wav, always_2d=True, dtype='float32')
    assert sr == SR
    x = x.T.copy()
    # where the last chord starts, from the score itself
    _, total_beats, _, _ = lofi.compose(song, variant, seed)
    bpm = song['bpm'] * variant.get('tempo', 1.0)
    hold = song['form'][-1].get('hold', 4)
    end_onset = (total_beats - hold) * 60 / bpm
    hold_s = hold * 60 / bpm
    era_name = song.get('era', 'now')
    x, wear = degrade(x, era_name, seed, ending_s=x.shape[1] / SR - end_onset)
    x, end = ending(x, end_onset, hold_s, sustaining=era_name == 'synth')
    x = normalise(x)
    folder = {'now': 'now', 'break': 'now', 'guitar': 'guitar', 'synth': 'synth'}[group]
    out_dir = os.path.join(SITE, 'audio', 'music', folder)
    os.makedirs(out_dir, exist_ok=True); os.makedirs(TMP, exist_ok=True)
    tmpwav = os.path.join(TMP, f'{sid}.wav')
    mp3 = os.path.join(out_dir, f'{sid}.mp3')
    rate = '128k' if folder == 'now' else '96k'
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', tmpwav, '-codec:a', 'libmp3lame', '-b:a', rate,
           '-ac', str(x.shape[0]), '-id3v2_version', '3', '-metadata', f"title={song['title']}",
           '-metadata', 'artist=雾雾', '-metadata', 'album=雾雾的歌单', mp3]
    # LAME at 96-128k decodes about 0.45 dB quieter than its input (exact at 320k): measure the mp3, correct, redo
    for _ in range(3):
        sf.write(tmpwav, x.T, SR, subtype='PCM_24')
        subprocess.run(cmd, check=True)
        m = measure_mp3(mp3)
        if abs(m['lufs'] - TARGET) <= 0.1: break
        x = x * 10 ** ((TARGET - m['lufs']) / 20)
    os.remove(tmpwav)
    rel = f'audio/music/{folder}/{sid}.mp3'
    # js/audio.js files a track under its "era" before the list it sits in, so the breaks say "break";
    # it also sets the playback gain from "lufs" (and assumes -16 without it)
    entry = dict(id=sid, title=song['title'], file=rel, dur=round(m['dur'], 1), bpm=round(bpm),
                 key=song.get('key') or NOW_KEYS[sid], era='break' if group == 'break' else era_name,
                 lufs=round(m['lufs'], 1))
    side = dict(entry, source_render=f'art/v5/audio/music/composed/{sid}/{sid}_{vid}.mp3 (16-bit master in '
                                     f'~/.cache/monika-audio/renders/{sid}_{vid}.wav)',
                variant=variant, seed=seed, chosen_because=why, wear=wear, ending=end, mp3_bitrate=rate,
                measured=m, licence='original composition; instrument samples credited in v5/site/CREDITS.md',
                engine='tools/music/lofi.py + tools/music/export_site.py')
    os.makedirs(os.path.join(SIDE, folder), exist_ok=True)
    json.dump(side, open(os.path.join(SIDE, folder, f'{sid}.json'), 'w'), ensure_ascii=False, indent=1)
    return group, entry, m


# ---------------------------------------------------------------- credits
CREDITS = """## 音乐

站内所有背景音乐都是为这个站原创的：现在的歌单 8 首和休息曲 2 首（钢琴），两年前的歌单 6 首（木吉他），一年前的歌单 6 首（合成器）。和弦、旋律、曲式都是手写的（`tools/music/songs.py`、`tools/music/songs_era.py`），用下面这些免费音色库渲染（`tools/music/lofi.py`），再做 lo-fi 和老录音处理（`tools/music/export_site.py`）。没有用任何现成的曲子、采样循环或人声。

音色库只提供乐器的声音，曲子本身不受这些许可约束，这里照样注明出处：

| 音色库 | 用在哪 | 许可 | 署名 |
|---|---|---|---|
| Upright Piano KW（FreePats，2022-02-21） | 立式钢琴 | CC0 1.0 | 不需要 |
| Salamander Grand Piano V3（FreePats 的 SF2 版，2020-06-02） | 三角钢琴 | CC BY 3.0 | Alexander Holm，"Salamander Grand Piano" |
| Spanish Classical Guitar（FreePats，2019-06-18） | 尼龙弦吉他 | CC0 1.0 | 不需要 |
| FSS Steel String Guitar（FreePats，2020-05-21） | 钢弦吉他 | GPL，附 FreePats 采样例外条款 | Gary Campion，FreePats 修改 |
| Kalimba（FreePats，2019-07-23） | 卡林巴 | CC0 1.0 | 不需要 |
| GeneralUser GS v2.0.3 | 低音提琴、电贝斯、合成贝斯、鼓组（含刷子和 808）、电钢琴、颤音琴、八音盒、合成器、铺底 | 可自由用于任何音乐创作，私人或商业均可 | S. Christian Collins |

- FreePats：https://freepats.zenvoid.org/
- GeneralUser GS：https://github.com/mrbumpy409/GeneralUser-GS
"""


def write_credits():
    path = os.path.join(SITE, 'CREDITS.md')
    old = open(path, encoding='utf-8').read() if os.path.exists(path) else '# 素材来源\n'
    pat = re.compile(r'^## 音乐\n.*?(?=^## |\Z)', re.S | re.M)
    if pat.search(old):
        new = pat.sub(lambda _: CREDITS + '\n', old, count=1)
    else:
        new = old.rstrip('\n') + '\n\n' + CREDITS
    new = new.rstrip('\n') + '\n'
    open(path, 'w', encoding='utf-8').write(new)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='now,break,guitar,synth')
    ap.add_argument('--jobs', type=int, default=8)
    a = ap.parse_args()
    groups = a.only.split(',')
    sets, *_ = load_sets()
    jobs = [(g, sid, vid, why) for g in groups for sid, vid, why in sets[g]]
    from multiprocessing import Pool
    with Pool(a.jobs) as p:
        res = p.map(export_one, jobs)
    path = os.path.join(SITE, 'data', 'music.json')
    data = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    for g in groups:
        data[g] = [e for gg, e, _ in res if gg == g]
    data = {k: data[k] for k in ('now', 'break', 'guitar', 'synth') if k in data}
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    write_credits()
    for g, e, m in res:
        print(f"{g:<7} {e['id']:<15} {e['title']:<6} {e['dur']:6.1f}s  {m['lufs']:6.2f} LUFS  TP {m['true_peak_db']:6.2f}"
              f"  ch {m['channels']}  end {m['last_50ms_db']:6.1f} dB")


if __name__ == '__main__':
    main()
