p = '/tmp/claude-1000/s/392772545761/scratchpad/sound/build_sfx.py'
s = open(p).read()

# 1. notch helper + quiet seam picker
s = s.replace('''def seg(x, a, b):''', '''def notch(x, f0, depth_db=-6, q=8):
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


def seg(x, a, b):''')

# 2. write_mp3 returns applied TP reduction
s = s.replace('''    tp = alib.true_peak_db(x)
    if tp > -1.0:
        x = gain(x, -1.0 - tp)''', '''    tp = alib.true_peak_db(x)
    red = 0.0
    if tp > -1.0:
        red = -1.0 - tp
        x = gain(x, red)''')
s = s.replace('''                    '-ar', str(SR), '-map_metadata', '-1', '-write_xing', '1', mp3], check=True)
    return mp3''', '''                    '-ar', str(SR), '-map_metadata', '-1', '-write_xing', '1', mp3], check=True)
    return mp3, round(float(red), 2)''')

# 3. loops: gain from measured loudness
s = s.replace('''    mp3 = write_mp3(name, f, q=q, mono_out=mono_out)
    y, m = measure(mp3, 'loop')
    sc = seam_check(y, PRE, L)
    REPORT[name] = {**m, 'seam': sc}
    emit(name, {'file': f'{name}.mp3', 'kind': 'loop', 'bus': bus, 'loop': [PRE, round(PRE + L, 6)],
                'gain_db': round(target - REF_LOOP, 2),''', '''    mp3, red = write_mp3(name, f, q=q, mono_out=mono_out)
    y, m = measure(mp3, 'loop')
    sc = seam_check(y, PRE, L)
    REPORT[name] = {**m, 'seam': sc}
    emit(name, {'file': f'{name}.mp3', 'kind': 'loop', 'bus': bus, 'loop': [PRE, round(PRE + L, 6)],
                'gain_db': round(target - m['lufs'], 2),''')
s = s.replace('''    mp3 = write_mp3('lamp_hum', f, q=5)
    y, m = measure(mp3, 'loop')''', '''    mp3, red = write_mp3('lamp_hum', f, q=5)
    y, m = measure(mp3, 'loop')''')
s = s.replace(''''gain_db': round(TARGET['lamp_hum'] - REF_LOOP, 2)''', ''''gain_db': round(TARGET['lamp_hum'] - m['lufs'], 2)''')

# 4. one-shots: per-variant gain from measured momentary max
s = s.replace('''        mp3 = write_mp3(fn, s, q=q, mono_out=mono_out)
        y, m = measure(mp3, 'oneshot')''', '''        mp3, red = write_mp3(fn, s, q=q, mono_out=mono_out)
        y, m = measure(mp3, 'oneshot')''')
s = s.replace('''        variants.append({'file': f'{fn}.mp3', 'lufs': m['lufs'], 'mom_max': m['mom_max'], 'tp': m['tp'], 'dur': m['dur'],''',
              '''        variants.append({'file': f'{fn}.mp3', 'gain_db': round(TARGET[name] - m['mom_max'], 2), 'lufs': m['lufs'],
                         'mom_max': m['mom_max'], 'tp': m['tp'], 'dur': m['dur'],''')

# 5. grains: account for TP reduction
s = s.replace('''    mp3 = write_mp3(name, full, q=q, mono_out=True)
    y, m = measure(mp3, 'grains')''', '''    mp3, red = write_mp3(name, full, q=q, mono_out=True)
    y, m = measure(mp3, 'grains')''')
s = s.replace('''    entry = {'file': f'{name}.mp3', 'kind': 'grains', 'bus': bus, 'gain_db': round(target - REF_LOOP, 2),''',
              '''    entry = {'file': f'{name}.mp3', 'kind': 'grains', 'bus': bus, 'gain_db': round(target - REF_LOOP - red, 2),''')
s = s.replace('''        entry['tick_gain_db'] = round(TARGET['key'] - tick_mom, 2)''', '''        entry['tick_gain_db'] = round(TARGET['key'] - tick_mom - red, 2)''')

# 6. window/gutter/room: notch resonances, quiet seams
s = s.replace('''    s = hp(s, 120, 2)
    build_loop('rain_window', s, L, X,''', '''    s = hp(s, 120, 2)
    s = notch(s, 665, -6, 7); s = notch(s, 353, -5, 7); s = notch(s, 546, -4, 7)   # pane resonances
    L = quiet_seam_len(s, L, X, span=1.5)
    build_loop('rain_window', s, L, X,''')
s = s.replace('''    s = lp(s, 5200, 2); s = peq(s, 2500, -2.5, 0.7)      # outside, under the eaves, through glass
    build_loop(''', '''    s = lp(s, 5200, 2); s = peq(s, 2500, -2.5, 0.7)      # outside, under the eaves, through glass
    s = notch(s, 668, -7, 7); s = notch(s, 538, -5, 7); s = notch(s, 794, -5, 7)  # downpipe resonances
    L = quiet_seam_len(s, L, X, span=1.5)
    build_loop(''')
s = s.replace('''    s = hp(s, 28, 2)
    build_loop('room_tone',''', '''    s = hp(s, 28, 2)
    for f0 in (59, 92, 118, 120):                         # a 60 Hz-grid hum; her room is on 50 Hz
        s = notch(s, f0, -9, 6)
    build_loop('room_tone',''')
open(p, 'w').write(s)
print('ok')
