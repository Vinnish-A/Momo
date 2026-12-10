p = '/tmp/claude-1000/s/392772545761/scratchpad/sound/pw_test.py'
s = open(p).read()

old = s[s.index("    page.wait_for_timeout(1500)\n    playing = ev(page, 'WW.audio.meter().rms')"):s.index("    # pen never repeats in lockstep")]
new = '''    page.wait_for_timeout(1500)
    off = ev(page, \'\'\'() => new Promise((res) => {
      const A = WW.audio;
      // wait until a stroke is sounding, then stop and time until the output stays exactly zero for 20 ms
      const t00 = performance.now();
      const waitOn = () => { if (A.meter().peak > 0.002) return stop(); if (performance.now() - t00 > 2000) return res({err: 'never on'}); setTimeout(waitOn, 1); };
      const stop = () => {
        const t0 = performance.now(); A.pen(false); let z0 = null;
        const poll = () => { const t = performance.now(); const z = A.meter().zero;
          if (z && z0 === null) z0 = t; if (!z) z0 = null;
          if (z0 !== null && t - z0 >= 20) return res({off: z0 - t0});
          if (t - t0 > 500) return res({off: -1}); setTimeout(poll, 1); }; poll(); };
      waitOn(); })\'\'\')
    check('pen(false) silent within ~30 ms', 0 <= off.get('off', -1) <= 35, f"{off} ms from a sounding stroke to exact zero (5.8 ms meter window)")

'''
s = s.replace(old, new)

# activity helper for the continuous-writing and hidden-tab checks
s = s.replace('''def ev(page, js):
    return page.evaluate(js)''', '''def ev(page, js):
    return page.evaluate(js)


ACT = \'\'\'(ms) => new Promise((res) => { const A = WW.audio, t0 = performance.now(); let n = 0, on = 0;
  const f = () => { n++; if (!A.meter().zero) on++; if (performance.now() - t0 < ms) setTimeout(f, 2); else res(on / n); }; f(); })\'\'\'


def activity(page, ms):
    return page.evaluate(ACT, ms)''')

old = s[s.index("    pen_rms = []\n"):s.index("    # typing + key ticks")]
new = '''    win = [activity(page, 250) for _ in range(16)]
    ev(page, 'WW.audio.pen(false)')
    check('pen writes continuously (no long dropouts)', min(win) > 0.25, f'sounding fraction per 250 ms window: min {min(win):.2f}, mean {sum(win)/len(win):.2f}')

'''
s = s.replace(old, new)

old = s[s.index("    act = 0\n    for _ in range(25):"):s.index("    check('keeps playing in a hidden tab'")]
new = '''    # NB: with the 1 s throttle the activity helper's own setTimeout polling is slowed too, so poll with a busy loop
    hw = ev(page, \'\'\'() => { const out = []; for (let w = 0; w < 6; w++) { const t0 = performance.now(); let n = 0, on = 0;
        while (performance.now() - t0 < 25) { n++; if (!WW.audio.meter().zero) on++; } out.push(on / n); } return out; }\'\'\')
    page.wait_for_timeout(1500)
    act = []
    for _ in range(10):
        act.append(ev(page, \'\'\'() => { const t0 = performance.now(); let n = 0, on = 0;
          while (performance.now() - t0 < 200) { n++; if (!WW.audio.meter().zero) on++; } return on / n; }\'\'\'))
        page.wait_for_timeout(300)
'''
s = s.replace(old, new)
s = s.replace("check('keeps playing in a hidden tab', act >= 20, f'document.hidden={hidden}, {act}/25 active reads over 5 s')",
              "check('keeps playing in a hidden tab', min(act) > 0.2, f'document.hidden={hidden}; sounding fraction per 200 ms window over 5 s: min {min(act):.2f}, mean {sum(act)/len(act):.2f}')")
open(p, 'w').write(s)
print('ok')
