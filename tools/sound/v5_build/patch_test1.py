p = '/tmp/claude-1000/s/392772545761/scratchpad/sound/pw_test.py'
s = open(p).read()
old_typing = '''    ev(page, "WW.audio.typing(true)"); page.wait_for_timeout(1500)
    t_on = ev(page, 'WW.audio.meter().rms')'''
new_typing = '''    ev(page, "WW.audio.typing(true)"); page.wait_for_timeout(800)
    t_on = -200
    for _ in range(10):
        t_on = max(t_on, ev(page, 'WW.audio.meter().rms')); page.wait_for_timeout(60)'''
assert old_typing in s; s = s.replace(old_typing, new_typing)
s = s.replace("check('typing hard stop', t_off['zero'],", "check('typing hard stop', t_off['zero'] and t_on > -70,")

old_hidden = '''    page2 = ctx.new_page(); page2.goto('about:blank'); page2.bring_to_front()
    page.wait_for_timeout(500)
    hidden = ev(page, 'document.hidden')'''
new_hidden = '''    page2 = ctx.new_page(); page2.goto('about:blank'); page2.bring_to_front()
    page.wait_for_timeout(500)
    hidden = ev(page, 'document.hidden')
    if not hidden:
        # headless keeps both tabs "visible": emulate a background tab, including Chrome's 1 s timer throttling
        ev(page, """Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
          Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
          window.__st = window.setTimeout; window.setTimeout = (f, d, ...a) => window.__st(f, Math.max(d || 0, 1000), ...a);
          document.dispatchEvent(new Event('visibilitychange')); 0""")
        hidden = 'emulated (timers throttled to 1 s)'
'''
assert old_hidden in s; s = s.replace(old_hidden, new_hidden)
old_end = '''    page.bring_to_front()
    ev(page, 'WW.audio.pen(false)')'''
new_end = '''    page.bring_to_front()
    ev(page, "window.__st && (window.setTimeout = window.__st); delete document.hidden; delete document.visibilityState; WW.audio.pen(false); 0")'''
assert old_end in s; s = s.replace(old_end, new_end)
s = s.replace("check('keeps playing in a hidden tab', act >= 15,", "check('keeps playing in a hidden tab', act >= 20,")
open(p, 'w').write(s)
print('ok')
