p = '/mnt/f/monika/v5/site/js/audio.js'
s = open(p, encoding='utf-8').read()
rep = [
    ("    musicAssumed: -16,      // if music.json gives no loudness, assume tracks are mastered to -16 LUFS\n",
     "    // track loudness as played when music.json has no lufs field (measured 2026-12-08: all -18 LUFS; the guitar era\n"
     "    // is mono, which two speakers play 3 dB louder)\n"
     "    musicAssumed: { now: -18, break: -18, synth: -18, guitar: -15 },\n"),
    ("      const lufs = t.lufs != null ? t.lufs : MIX.musicAssumed;\n",
     "      const lufs = t.lufs != null ? t.lufs : assumedLufs(t);\n"),
    ("        if (s.trackGain) s.trackGain.gain.value = db(MIX.vodTarget - (t.lufs != null ? t.lufs : MIX.musicAssumed) - 2);",
     "        if (s.trackGain) s.trackGain.gain.value = db(MIX.vodTarget - (t.lufs != null ? t.lufs : assumedLufs(t)) - 2);"),
    ("  function normTrack(t, era) {",
     "  const assumedLufs = (t) => (MIX.musicAssumed[t.era] != null ? MIX.musicAssumed[t.era] : -18);\n  function normTrack(t, era) {"),
]
for a, b in rep:
    if a not in s:
        raise SystemExit('pattern not found: ' + a[:80])
    s = s.replace(a, b)
open(p, 'w', encoding='utf-8').write(s)

t = '/tmp/claude-1000/s/392772545761/scratchpad/sound/pw_test.py'
s = open(t).read()
a = "    m = ev(page, 'WW.audio.meter()')\n    check('ambience requested before start plays after start'"
b = ("    mus = ev(page, 'WW.audio.music.current()')\n"
     "    check('music.play() before start plays the real playlist after start', mus['playing'] and mus['total'] == 8, json.dumps(mus, ensure_ascii=False))\n"
     "    ev(page, 'WW.audio.music.stop()')\n"
     "    page.wait_for_timeout(300)\n" + a)
assert a in s; s = s.replace(a, b)
a = "    ev(page, \"window.__v = WW.audio.vod({music:'guitar', age:2})\")"
b = "    ev(page, 'WW.audio.music.stop()')\n" + a
assert a in s; s = s.replace(a, b)
open(t, 'w').write(s)
print('ok')
