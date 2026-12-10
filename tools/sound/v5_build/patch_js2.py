p = '/mnt/f/monika/v5/site/js/audio.js'
s = open(p, encoding='utf-8').read()
rep = [
    ("G.tap = ctx.createAnalyser(); G.tap.fftSize = 2048; G.tap.smoothingTimeConstant = 0; G.master.connect(G.tap);",
     "G.tap = ctx.createAnalyser(); G.tap.fftSize = 2048; G.tap.smoothingTimeConstant = 0; G.master.connect(G.tap);\n"
     "    G.tapShort = ctx.createAnalyser(); G.tapShort.fftSize = 256; G.master.connect(G.tapShort);   // 5.8 ms window for level/zero checks"),
    ("      const a = graph.tap, d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d);",
     "      const a = graph.tap, ts = graph.tapShort, d = new Float32Array(ts.fftSize); ts.getFloatTimeDomainData(d);"),
    ("""      const b = r.bufs[0]; const d = b.getChannelData(0);
      let pk = 0; const lim = Math.min(d.length, Math.floor(b.sampleRate * 1.5));
      for (let i = 0; i < lim; i++) pk = Math.max(pk, Math.abs(d[i]));""",
     """      // same rule as the build: first sample above -50 dB of the whole sprite's peak
      const b = r.bufs[0]; const d = b.getChannelData(0);
      let pk = 0; const lim = Math.min(d.length, Math.floor(b.sampleRate * 1.5));
      for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > pk) pk = v; }"""),
]
for a, b in rep:
    if a not in s:
        raise SystemExit('pattern not found: ' + a[:80])
    s = s.replace(a, b)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
