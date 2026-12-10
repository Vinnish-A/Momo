import sys, os, json
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import alib

ROOT = '/mnt/f/monika/art/v5/audio/candidates/sfx'
SYN = '/mnt/f/monika/art/v5/audio/sfx/synth'


def one(p):
    try:
        return p, alib.summary(p)
    except Exception as e:
        return p, {'err': str(e)}


if __name__ == '__main__':
    files = []
    cats = sys.argv[1:] or None
    for d in sorted(os.listdir(ROOT)):
        if os.path.isdir(os.path.join(ROOT, d)) and (not cats or d in cats):
            files += [os.path.join(ROOT, d, f) for f in sorted(os.listdir(os.path.join(ROOT, d)))]
    if not cats or 'synth' in cats:
        for d in sorted(os.listdir(SYN)):
            files += [os.path.join(SYN, d, f) for f in sorted(os.listdir(os.path.join(SYN, d))) if f.endswith('.wav')]
    with ProcessPoolExecutor(12) as ex:
        res = list(ex.map(one, files))
    out = {}
    for p, s in res:
        out[p] = s
        rel = p.replace(ROOT + '/', '').replace(SYN + '/', 'synth/')
        if 'err' in s:
            print(rel, 'ERR', s['err']); continue
        print(f"{rel:70s} {s['dur']:7.1f}s ch{s['ch']} L{s['lufs']:6.1f} pk{s['peak']:6.1f} floor{s['floor']:6.1f} p50{s['p50']:6.1f} p95{s['p95']:6.1f} stR{s['st_range']:5.1f} cen{s['centroid']:5d} r85 {s['r85']:5d} r99 {s['r99']:5d} on/s {s['onsets_per_s']:5.2f} clip{s['clips']}")
        print('      ', s['bands'])
    json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scan.json'), 'w'), indent=1)
