p = '/mnt/f/monika/v5/site/js/audio.js'
s = open(p, encoding='utf-8').read()
rep = [
    ("  const entry = (name) => (manifest && manifest.sounds && manifest.sounds[name]) || null;\n  const fileUrl = (f) => url((manifest && manifest.base) || 'audio/sfx/') + '/../' + f;\n",
     "  const entry = (name) => (manifest && manifest.sounds && manifest.sounds[name]) || null;\n"),
    ("    if (music.pending) { const p = music.pending; music.pending = null; music.play(p.idx, p.opts); }",
     "    if (music.pending) { const p = music.pending; music.pending = null; musicApi.play(p.idx, p.opts); }"),
    ("    if (n === 'pen') return pen.set(true);\n", ""),
    ("    P.set = (on) => {", "    P.delayFix = delayFix;\n    P.set = (on) => {"),
    ("      src.start(ctx.currentTime + 0.002, Math.max(0, seg[0] + (typing.fix || 0)), seg[1]);",
     "      src.start(ctx.currentTime + 0.002, Math.max(0, seg[0] + typing.delayFix(r)), seg[1]);"),
    ("      src.start(ctx.currentTime + 0.001, Math.max(0, t[0] + (typing.fix || 0)), t[1]);",
     "      src.start(ctx.currentTime + 0.001, Math.max(0, t[0] + typing.delayFix(r)), t[1]);"),
    ("      if (music.playing && L.length && music.errors < L.length) setTimeout(() => music.next(), 400);",
     "      if (music.playing && L.length && music.errors < L.length) setTimeout(() => musicApi.next(), 400);"),
    ("      return;\n    }\n    music.next();\n  }", "      return;\n    }\n    musicApi.next();\n  }"),
    ("    if (f && !/^(\\.\\/|\\/|https?:|blob:|data:|audio\\/)/.test(f)) f = (f.includes('/') ? '' : 'audio/music/' + e + '/') + f;",
     "    if (f && !/^(\\.\\/|\\/|https?:|blob:|data:|audio\\/)/.test(f)) f = 'audio/music/' + (f.includes('/') ? '' : e + '/') + f;"),
    ("""  function bindUI() {
    const b = WW.bus; if (!b) { warn('bindUI: no WW.bus'); return; }
    b.on('modal:open', () => setMuffle(true));
    b.on('modal:close', () => { setMuffle(false); });
    b.on('vod:close', () => vodStop());
  }""", """  // Only the question box and the VOD player muffle the live sound (v5-sound §三); the nickname dialog does not.
  const MUFFLE_KINDS = new Set(['qbox', 'vod', 'vodPlayer', 'vodplayer']);
  function bindUI() {
    const b = WW.bus; if (!b) { warn('bindUI: no WW.bus'); return; }
    const open = new Set();
    b.on('modal:open', (p) => { const k = (p && p.kind) || ''; if (MUFFLE_KINDS.has(k)) { open.add(k); setMuffle(true); } });
    b.on('modal:close', (p) => { const k = p && p.kind; if (k) open.delete(k); else open.clear(); if (!open.size) setMuffle(false); });
    b.on('vod:close', () => vodStop());
    b.on('player:music', (p) => musicApi.setEnabled(p && typeof p === 'object' ? p.on : !!p));
    b.on('player:rain', (p) => api.setRain(p && typeof p === 'object' ? p.on : !!p));
  }"""),
]
for a, b in rep:
    if a not in s:
        raise SystemExit('pattern not found: ' + a[:80])
    s = s.replace(a, b)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
