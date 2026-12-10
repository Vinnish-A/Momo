p = '/tmp/claude-1000/s/392772545761/scratchpad/sound/build_sfx.py'
s = open(p).read()
rep = [
    ("""def measure(mp3, kind):
    y = alib.load(mp3)
    m = {'dur': round(y.shape[1] / SR, 3), 'ch': int(y.shape[0]), 'bytes': os.path.getsize(mp3),
         'tp': round(alib.true_peak_db(y), 2), 'clip': alib.clip_count(y)}
    m['lufs'] = round(alib.lufs(y), 2)
    if kind == 'oneshot': m['mom_max'] = round(alib.momentary_max(y), 2)
    return y, m""",
     """def playback(y):
    \"\"\"How the browser plays it: a mono buffer goes to both speakers (dual mono, +3 dB vs a mono measurement).\"\"\"
    return np.vstack([y, y]) if y.shape[0] == 1 else y


def measure(mp3, kind):
    y = alib.load(mp3)
    m = {'dur': round(y.shape[1] / SR, 3), 'ch': int(y.shape[0]), 'bytes': os.path.getsize(mp3),
         'tp': round(alib.true_peak_db(y), 2), 'clip': alib.clip_count(y)}
    m['lufs'] = round(alib.lufs(playback(y)), 2)          # loudness as played (mono counted as dual mono)
    if kind == 'oneshot': m['mom_max'] = round(alib.momentary_max(playback(y)), 2)
    return y, m"""),
    ("""    mp3, red = write_mp3(name, full, q=q, mono_out=True)
    y, m = measure(mp3, 'grains')
    lead = first_sound(full)
    REPORT[name] = {**m, 'n_segs': len(table), 'n_ticks': len(ttab), 'lead': lead}
    entry = {'file': f'{name}.mp3', 'kind': 'grains', 'bus': bus, 'gain_db': round(target - REF_LOOP - red, 2),
             'lead': lead, 'segs': table, 'source': source, 'proc': proc, 'lufs_active': REF_LOOP}
    if ttab:
        entry['ticks'] = ttab
        entry['tick_gain_db'] = round(TARGET['key'] - tick_mom - red, 2)""",
     """    mp3, red = write_mp3(name, full, q=q, mono_out=True)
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
        m['tick_mom_median'] = round(tm, 2)"""),
]
for a, b in rep:
    if a not in s:
        raise SystemExit('pattern not found: ' + a[:70])
    s = s.replace(a, b)
open(p, 'w').write(s)
print('ok')

# mixcheck: play mono as dual mono
q = '/tmp/claude-1000/s/392772545761/scratchpad/sound/mixcheck.py'
t = open(q).read()
t = t.replace("pe = M['pen']; py = alib.load(f'{S}/{pe[\"file\"]}')[0]", "pe = M['pen']; py = alib.load(f'{S}/{pe[\"file\"]}')[0]")
t = t.replace("print('pen (writing)   LUFS %.1f' % alib.lufs(out))", "print('pen (writing)   LUFS %.1f' % alib.lufs(np.vstack([out, out])))")
t = t.replace("""        y = alib.load(f'{S}/{v["file"]}') * db(v['gain_db'])""", """        y = alib.load(f'{S}/{v["file"]}') * db(v['gain_db'])
        y = np.vstack([y, y]) if y.shape[0] == 1 else y""")
t = t.replace("print('typing bursts   LUFS %.1f' % alib.lufs(bursts))", "print('typing bursts   LUFS %.1f' % alib.lufs(np.vstack([bursts, bursts])))")
t = t.replace("ticks = [alib.momentary_max(ky[int(o * SR):int((o + d) * SR)] * db(ke['tick_gain_db'])) for o, d in ke['ticks']]",
              "ticks = [alib.momentary_max(np.vstack([ky[int(o * SR):int((o + d) * SR)]] * 2) * db(ke['tick_gain_db'])) for o, d in ke['ticks']]")
open(q, 'w').write(t)
print('ok2')
