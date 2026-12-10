"""Headless check of dev/audio-test.html and WW.audio. No init script, no test globals."""
import json, sys, time
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8958/site/dev/audio-test.html'
results = {}
fails = []


def check(name, ok, info=''):
    results[name] = {'ok': bool(ok), 'info': info}
    print(('PASS ' if ok else 'FAIL ') + name, info)
    if not ok: fails.append(name)


def run_page(p, url, routes=None, label=''):
    br = p.chromium.launch(headless=True)
    ctx = br.new_context()
    page = ctx.new_page()
    errors, warns = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: (warns if m.type in ('warning', 'error') else []).append(m.type + ': ' + m.text))
    if routes:
        for pat, fn in routes: page.route(pat, fn)
    page.goto(url)
    page.wait_for_timeout(800)
    return br, ctx, page, errors, warns


def ev(page, js):
    return page.evaluate(js)


ACT = '''(ms) => new Promise((res) => { const A = WW.audio, t0 = performance.now(); let n = 0, on = 0;
  const f = () => { n++; if (!A.meter().zero) on++; if (performance.now() - t0 < ms) setTimeout(f, 2); else res(on / n); }; f(); })'''


def activity(page, ms):
    return page.evaluate(ACT, ms)


with sync_playwright() as p:
    # ---------------------------------------------------------------- main page
    br, ctx, page, errors, warns = run_page(p, URL)
    check('WW.audio exists before gesture', ev(page, '!!(window.WW && WW.audio && WW.audio.__ww5)'))
    check('not started before gesture', ev(page, 'WW.audio.started === false'))
    check('sound chip shown before gesture', ev(page, "getComputedStyle(document.getElementById('chip')).display") == 'block')
    # calls before start must not throw
    ev(page, "WW.audio.ambience(true); WW.audio.pen(true); WW.audio.sfx('ping'); WW.audio.music.play(0); WW.audio.cut('restore'); WW.audio.voice('x.mp3')")
    page.mouse.click(5, 5)
    page.wait_for_function('WW.audio.started === true', timeout=5000)
    check('started after first gesture', True, ev(page, 'WW.audio.state().ctx'))
    check('sound chip hidden after start', ev(page, "getComputedStyle(document.getElementById('chip')).display") == 'none')
    page.wait_for_timeout(2500)
    mus = ev(page, 'WW.audio.music.current()')
    check('music.play() before start plays the real playlist after start', mus['playing'] and mus['total'] == 8, json.dumps(mus, ensure_ascii=False))
    ev(page, 'WW.audio.music.stop()')
    page.wait_for_timeout(300)
    m = ev(page, 'WW.audio.meter()')
    check('ambience requested before start plays after start', m['rms'] > -75, f"rms {m['rms']:.1f} dBFS")
    ev(page, 'WW.audio.pen(false)')

    # ambience level alone
    page.wait_for_timeout(400)
    rms = []
    for _ in range(12):
        rms.append(ev(page, 'WW.audio.meter().rms')); page.wait_for_timeout(120)
    check('ambience audible', min(rms) > -70, f'rms {min(rms):.1f}..{max(rms):.1f} dBFS')

    # pen start/stop latency, measured on the output tap with ambience off
    ev(page, 'WW.audio.ambience(false)')
    page.wait_for_timeout(300)
    floor = ev(page, 'WW.audio.meter().rms')
    lat = ev(page, '''() => new Promise((res) => {
      const A = WW.audio; const t0 = performance.now(); A.pen(true);
      const poll = () => { const m = A.meter(); if (m.peak > 0.0005) return res({on: performance.now() - t0, ctxLatency: (A.ctx.baseLatency||0)});
        if (performance.now() - t0 > 400) return res({on: -1}); setTimeout(poll, 1); }; poll(); })''')
    check('pen(true) sounds within ~30 ms', 0 <= lat['on'] <= 40, f"{lat['on']:.1f} ms (output floor {floor})")
    page.wait_for_timeout(1500)
    off = ev(page, '''() => new Promise((res) => {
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
      waitOn(); })''')
    check('pen(false) silent within ~30 ms', 0 <= off.get('off', -1) <= 35, f"{off} ms from a sounding stroke to exact zero (5.8 ms meter window)")

    # pen never repeats in lockstep: over 12 s, segment choice spread
    ev(page, 'WW.audio.pen(true)')
    page.wait_for_timeout(6000)
    win = [activity(page, 500) for _ in range(10)]
    ev(page, 'WW.audio.pen(false)')
    check('pen writes continuously (no long dropouts)', min(win) > 0.25, f'sounding fraction per 500 ms window: min {min(win):.2f}, mean {sum(win)/len(win):.2f}')

    # typing + key ticks + one-shots: no errors
    ev(page, "WW.audio.typing(true)"); page.wait_for_timeout(800)
    t_on = -200
    for _ in range(10):
        t_on = max(t_on, ev(page, 'WW.audio.meter().rms')); page.wait_for_timeout(60)
    ev(page, "WW.audio.typing(false)"); page.wait_for_timeout(60)
    t_off = ev(page, 'WW.audio.meter()')
    check('typing hard stop', t_off['zero'] and t_on > -70, f'on {t_on:.1f} dBFS, 60 ms after stop zero={t_off["zero"]}')
    for n in ['key', 'keys_short', 'keys_long', 'page', 'erase', 'cup_down', 'chair', 'chair_3', 'thunder', 'ping', 'gift', 'bell', 'drip', 'nonexistent_sound']:
        ev(page, f"WW.audio.sfx('{n}', {{delay: 0}})")
        page.wait_for_timeout(120)
    page.wait_for_timeout(800)
    check('one-shots produce output', ev(page, 'WW.audio.meter().rms') > -90)

    # silence: true digital zero with everything running, reversible
    ev(page, "WW.audio.ambience(true); WW.audio.pen(true); WW.audio.bed('campfire')")
    page.wait_for_timeout(1500)
    before = ev(page, 'WW.audio.meter().rms')
    ev(page, "WW.audio.cut('silence'); WW.audio.sfx('ping')")
    page.wait_for_timeout(80)
    zeros = []
    for _ in range(15):
        zeros.append(ev(page, 'WW.audio.meter().zero')); page.wait_for_timeout(60)
    check("cut('silence') is digital zero", all(zeros), f'{sum(zeros)}/15 reads exactly 0 (before {before:.1f} dBFS)')
    # voice during silence is heard alone
    vres = ev(page, '''() => new Promise((res) => {
      const c = WW.audio.ctx, sr = c.sampleRate, n = Math.floor(sr * 0.8), b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = 0.2 * Math.sin(2 * Math.PI * 220 * i / sr) * Math.sin(Math.PI * i / n);
      const v = WW.audio.voice(b); let mx = 0;
      const iv = setInterval(() => { mx = Math.max(mx, WW.audio.meter().peak); }, 20);
      v.ended.then((ok) => { clearInterval(iv); setTimeout(() => res({ok, mx, after: WW.audio.meter().zero, hasAnalyser: !!v.analyser}), 120); });
    })''')
    check('voice plays through the silence, zero again after', vres['ok'] and vres['mx'] > 0.05 and vres['after'] and vres['hasAnalyser'], json.dumps(vres))
    ev(page, "WW.audio.cut('restore')")
    page.wait_for_timeout(300)
    after = ev(page, 'WW.audio.meter().rms')
    check("cut('restore') brings sound back", after > -75, f'{after:.1f} dBFS')

    # realroom
    ev(page, "WW.audio.bed(null); WW.audio.pen(false)")
    page.wait_for_timeout(500)
    rr0 = ev(page, 'WW.audio.meter(true)')
    ev(page, "WW.audio.cut('realroom')")
    page.wait_for_timeout(700)
    rr1 = ev(page, 'WW.audio.meter(true)')
    check("cut('realroom') swaps texture", rr1['rms'] > -75 and abs(rr1['rms'] - rr0['rms']) > 0.5, f"bed {rr0['rms']:.1f} → realroom {rr1['rms']:.1f} dBFS")
    ev(page, "WW.audio.cut('restore')")
    page.wait_for_timeout(400)

    # muffle: high band drops relative to low band
    def tilt(k=8):
        v = []
        for _ in range(k):
            m = ev(page, 'WW.audio.meter(true)'); v.append(m['hi'] - m['lo']); page.wait_for_timeout(80)
        return sum(v) / len(v)
    t0 = tilt()
    ev(page, 'WW.audio.muffle(true)'); page.wait_for_timeout(300)
    t1 = tilt()
    ev(page, 'WW.audio.muffle(false)'); page.wait_for_timeout(300)
    t2 = tilt()
    check('muffle() low-passes the live mix', t1 < t0 - 15 and abs(t2 - t0) < 6, f'hi-lo {t0:.1f} → {t1:.1f} → {t2:.1f} dB')

    # far
    ev(page, 'WW.audio.far(true)'); page.wait_for_timeout(300)
    t3 = tilt()
    ev(page, 'WW.audio.far(false)'); page.wait_for_timeout(200)
    check('far() leaves distant, dull rain', t3 < t0 - 15, f'hi-lo {t3:.1f} dB')

    # music with the generated test list
    ev(page, "document.getElementById('testlist').click()")
    ev(page, "window.__ev = []; WW.bus.on('*', (e, p) => window.__ev.push([e, p])); 0")
    ev(page, 'WW.audio.music.play(0)')
    page.wait_for_function("window.__ev.some(e => e[0] === 'music:track')", timeout=4000)
    page.wait_for_timeout(800)
    cur = ev(page, 'WW.audio.music.current()')
    check('music plays, current() ok', cur['title'] == '测试 A' and cur['total'] == 3, json.dumps(cur, ensure_ascii=False))
    ev(page, 'WW.audio.music.rate(0.97)')
    page.wait_for_timeout(300)
    check('rate(0.97) applied, pitch follows', ev(page, 'WW.audio.music.current().rate') == 0.97)
    ev(page, 'WW.audio.music.stopAfterCurrent()')
    t_start = time.time()
    page.wait_for_function("window.__ev.some(e => e[0] === 'music:ended')", timeout=12000)
    ended = [e for e in ev(page, 'window.__ev') if e[0] == 'music:ended']
    page.wait_for_timeout(1200)
    still = ev(page, 'WW.audio.music.current()')
    check('stopAfterCurrent finishes the track then emits music:ended', bool(ended) and not still['playing'] and still['idx'] == 0,
          f'after {time.time() - t_start:.1f} s: {json.dumps(ended[0][1], ensure_ascii=False)}')
    ev(page, 'WW.audio.music.loop(true); WW.audio.music.play(1)')
    page.wait_for_function("window.__ev.some(e => e[0] === 'music:loop')", timeout=12000)
    check('loop(true) repeats the same track', ev(page, 'WW.audio.music.current().idx') == 1)
    ev(page, 'WW.audio.music.loop(false); WW.audio.music.stop(); WW.audio.music.rate(1)')

    # vod (era tracks may not exist yet: must only warn)
    ev(page, 'WW.audio.music.stop()')
    ev(page, "window.__v = WW.audio.vod({music:'guitar', age:2})")
    page.wait_for_timeout(1500)
    vm = ev(page, 'WW.audio.meter().rms')
    ev(page, "window.__v && window.__v.pause(); window.__v && window.__v.resume(); WW.audio.vod(false)")
    check('vod() runs and stops without errors', True, f'vod output {vm:.1f} dBFS')

    # hidden tab: pen keeps scheduling while the page is in the background
    ev(page, "WW.audio.ambience(false); WW.audio.pen(true)")
    page2 = ctx.new_page(); page2.goto('about:blank'); page2.bring_to_front()
    page.wait_for_timeout(500)
    hidden = ev(page, 'document.hidden')
    if not hidden:
        # headless keeps both tabs "visible": emulate a background tab, including Chrome's 1 s timer throttling
        ev(page, """Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
          Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
          window.__st = window.setTimeout; window.setTimeout = (f, d, ...a) => window.__st(f, Math.max(d || 0, 1000), ...a);
          document.dispatchEvent(new Event('visibilitychange')); 0""")
        hidden = 'emulated (timers throttled to 1 s)'

    u0 = ev(page, 'WW.audio.state().underruns.pen')
    # NB: with the 1 s throttle the activity helper's own setTimeout polling is slowed too, so poll with a busy loop
    hw = ev(page, '''() => { const out = []; for (let w = 0; w < 6; w++) { const t0 = performance.now(); let n = 0, on = 0;
        while (performance.now() - t0 < 25) { n++; if (!WW.audio.meter().zero) on++; } out.push(on / n); } return out; }''')
    page.wait_for_timeout(1500)
    act = []
    for _ in range(10):
        act.append(ev(page, '''() => { const t0 = performance.now(); let n = 0, on = 0;
          while (performance.now() - t0 < 200) { n++; if (!WW.audio.meter().zero) on++; } return on / n; }'''))
        page.wait_for_timeout(300)
    u1 = ev(page, 'WW.audio.state().underruns.pen')
    check('keeps playing in a hidden tab', u1 == u0 and sum(act) / len(act) > 0.5, f'document.hidden={hidden}; scheduler underruns {u1 - u0}; sounding fraction per 200 ms window: min {min(act):.2f}, mean {sum(act)/len(act):.2f}')
    page.bring_to_front()
    ev(page, "window.__st && (window.setTimeout = window.__st); delete document.hidden; delete document.visibilityState; WW.audio.pen(false); 0")

    check('no page errors (main)', not errors, '; '.join(errors[:5]))
    print('console warnings (main):')
    for w in warns[:30]: print('   ', w)
    br.close()

    # ---------------------------------------------------------------- no UI chip, sfx.json and one asset missing
    def kill(route): route.fulfill(status=404, body='nope')
    br, ctx, page, errors, warns = run_page(p, URL + '?nochip=1', routes=[('**/data/sfx.json', kill), ('**/rain_window.mp3', kill)])
    page.mouse.click(5, 5)
    page.wait_for_function('WW.audio.started === true', timeout=5000)
    ev(page, "WW.audio.ambience(true); WW.audio.sfx('page'); WW.audio.pen(true); WW.audio.music.play(0); WW.audio.vod({music:'synth', age:1})")
    page.wait_for_timeout(2500)
    m = ev(page, 'WW.audio.meter().rms')
    check('fallback manifest still plays rain', m > -80, f'{m:.1f} dBFS')
    check('no page errors (missing assets, no chip)', not errors, '; '.join(errors[:5]))
    print('console warnings (missing):')
    for w in warns[:12]: print('   ', w)
    br.close()

print('\nSUMMARY', len(results) - len(fails), '/', len(results), 'passed', 'FAILED: ' + ', '.join(fails) if fails else '')
json.dump(results, open('/tmp/claude-1000/s/392772545761/scratchpad/sound/pw_results.json', 'w'), indent=1, ensure_ascii=False)
