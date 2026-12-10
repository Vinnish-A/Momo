"""Offline render of the engine's mix rules to check the ladder (rain > music > actions, pings ~ music) and textures."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import alib
from scipy import signal

S = '/mnt/f/monika/v5/site/audio/sfx'
M = json.load(open('/mnt/f/monika/v5/site/data/sfx.json'))['sounds']
SR = alib.SR
db = lambda d: 10 ** (d / 20)


def loop_body(name, secs):
    e = M[name]; y = alib.load(f'{S}/{e["file"]}')
    a, b = int(e['loop'][0] * SR), int(e['loop'][1] * SR)
    body = y[:, a:b]
    reps = int(np.ceil(secs * SR / body.shape[1])) + 1
    out = np.tile(body, reps)[:, :int(secs * SR)] * db(e['gain_db'])
    return out if out.shape[0] == 2 else np.vstack([out, out])


T = 60
rain = sum(loop_body(n, T) for n in ('rain_distant', 'rain_window', 'rain_gutter'))
room = loop_body('room_tone', T) + loop_body('lamp_hum', T)
real = loop_body('realroom', 9)
print('rain sum        LUFS %.1f' % alib.lufs(rain))
for n in ('rain_distant', 'rain_window', 'rain_gutter'):
    print('  %-13s LUFS %.1f' % (n, alib.lufs(loop_body(n, T))))
print('room+hum        LUFS %.1f' % alib.lufs(room))
print('realroom        LUFS %.1f' % alib.lufs(real))

# pen: emulate the engine's phrase sequencing for 30 s
pe = M['pen']; py = alib.load(f'{S}/{pe["file"]}')[0]
rng = np.random.default_rng(1); out = np.zeros(30 * SR); t = 0
while t < 29 * SR:
    o, d = pe['segs'][rng.integers(len(pe['segs']))]
    seg = py[int(o * SR):int((o + d) * SR)] * db(pe['gain_db'] + rng.uniform(-2.5, 2))
    out[t:t + len(seg)] += seg[:len(out) - t]
    gap = rng.uniform(0.3, 0.55) if rng.random() < 0.08 else np.exp(rng.uniform(np.log(0.02), np.log(0.24)))
    t += len(seg) + int(gap * SR)
print('pen (writing)   LUFS %.1f' % alib.lufs(np.vstack([out, out])))
for n in ('page', 'erase', 'cup_down', 'chair', 'ping', 'gift', 'bell', 'drip', 'thunder'):
    vals = []
    for v in M[n]['variants']:
        y = alib.load(f'{S}/{v["file"]}') * db(v['gain_db'])
        y = np.vstack([y, y]) if y.shape[0] == 1 else y
        vals.append(alib.momentary_max(y))
    print('%-15s momentary max %s' % (n, ' '.join('%.1f' % x for x in vals)))
ke = M['keys']; ky = alib.load(f'{S}/{ke["file"]}')[0]
bursts = np.concatenate([ky[int(o * SR):int((o + d) * SR)] for o, d in ke['segs']]) * db(ke['gain_db'])
print('typing bursts   LUFS %.1f' % alib.lufs(np.vstack([bursts, bursts])))
ticks = [alib.momentary_max(np.vstack([ky[int(o * SR):int((o + d) * SR)]] * 2) * db(ke['tick_gain_db'])) for o, d in ke['ticks']]
print('key tick        momentary max median %.1f' % np.median(ticks))
print('music target    LUFS -27.5 (engine: trackGain = -27.5 - track LUFS)')


def bands(x):
    sh, cen, r85, r99 = alib.spectrum_bands(x)
    return sh, int(cen)
print('\ntexture (band share dB, centroid Hz)')
for lab, x in (('rain sum', rain), ('realroom', real), ('realroom 0-3 s', real[:, :3 * SR])):
    sh, cen = bands(x)
    print(' %-15s' % lab, sh, 'cen', cen)
print(' realroom hum', alib.hum_ratio(real, freqs=(50, 100, 150, 250)))
sf = __import__('soundfile')
mix = rain + room
sf.write('/tmp/claude-1000/s/392772545761/scratchpad/sound/preview_bed.wav', (mix[:, :20 * SR]).T, SR)
