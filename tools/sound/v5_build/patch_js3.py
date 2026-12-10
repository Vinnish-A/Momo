p = '/mnt/f/monika/v5/site/js/audio.js'
s = open(p, encoding='utf-8').read()
rep = [
    ("    const P = { wanted: false, on: false, sess: null, recent: [], fix: null };",
     "    const P = { wanted: false, on: false, sess: null, recent: [], fix: null, underruns: 0 };"),
    ("""        const now = ctx.currentTime;
        if (s.next < now) s.next = now + 0.003;
        while (s.next < now + look) {""",
     """        const now = ctx.currentTime;
        if (s.next < now) { if (!s.first) P.underruns++; s.next = now + 0.003; }   // schedule ran dry (throttled timers)
        while (s.next < now + look) {"""),
    ("        cut: want.cut, pen: pen.on, typing: typing.on, music: trackInfo(), vod: !!vodState, bed: want.bed };",
     "        cut: want.cut, pen: pen.on, typing: typing.on, music: trackInfo(), vod: !!vodState, bed: want.bed,\n"
     "        underruns: { pen: pen.underruns, typing: typing.underruns } };"),
]
for a, b in rep:
    if a not in s:
        raise SystemExit('pattern not found: ' + a[:80])
    s = s.replace(a, b)
open(p, 'w', encoding='utf-8').write(s)

t = '/tmp/claude-1000/s/392772545761/scratchpad/sound/pw_test.py'
s = open(t).read()
a = "    # NB: with the 1 s throttle"
s = s.replace(a, "    u0 = ev(page, 'WW.audio.state().underruns.pen')\n" + a)
a = "    check('keeps playing in a hidden tab', min(act) > 0.2,"
s = s.replace(a, "    u1 = ev(page, 'WW.audio.state().underruns.pen')\n    check('keeps playing in a hidden tab', u1 == u0 and sum(act) / len(act) > 0.5,")
s = s.replace("f'document.hidden={hidden}; sounding fraction per 200 ms window over 5 s: min {min(act):.2f}, mean {sum(act)/len(act):.2f}')",
              "f'document.hidden={hidden}; scheduler underruns {u1 - u0}; sounding fraction per 200 ms window: min {min(act):.2f}, mean {sum(act)/len(act):.2f}')")
open(t, 'w').write(s)
print('ok')
