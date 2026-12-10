#!/usr/bin/env python3
"""Local picker for batch-generated assets: listen or look, then mark keep / reject / maybe.

  python3 tools/picker/server.py [port]      (default 8960, binds 127.0.0.1 only)

Only tools/picker/ and art/v5/ are served; nothing else in the project (config/ holds secrets).
Decks are built on request from the candidate manifests and render sidecars; picks are saved to
art/v5/picks/<deck>.json on every change.
"""
import os, sys, json, glob, http.server, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
ART = os.path.join(ROOT, 'art', 'v5')
PICKS = os.path.join(ART, 'picks')
VARIANT_DESC = {'v1': '原版', 'v2': '换琴换鼓', 'v3': '慢 4%、更旧'}


def rel_url(path):
    return '/art/v5/' + os.path.relpath(path, ART).replace(os.sep, '/')


def load_manifest(path):
    try:
        data = json.load(open(path, encoding='utf-8'))
        return data if isinstance(data, list) else data.get('items', [])
    except Exception:
        return []


def deck_composed():
    items = []
    for js in sorted(glob.glob(os.path.join(ART, 'audio', 'music', 'composed', '*', '*.json'))):
        m = json.load(open(js, encoding='utf-8'))
        mp3 = js[:-5] + '.mp3'
        if not os.path.exists(mp3): continue
        vid = m['variant'].get('id', '')
        items.append({'id': os.path.basename(js)[:-5], 'group': m['title'], 'kind': 'audio', 'url': rel_url(mp3),
                      'title': f"{m['title']} · {vid}", 'sub': f"{VARIANT_DESC.get(vid, '')} · {m['bpm']:.0f} BPM · "
                      + ' / '.join(f'{k}:{v}' for k, v in m['stems'].items()), 'dur': m['duration_s']})
    return items


def _lufs(e):
    l = e.get('loudness')
    if isinstance(l, dict):
        for k in ('integrated_lufs', 'integrated', 'I', 'lufs', 'input_i'):
            if isinstance(l.get(k), (int, float)): return l[k]
    return l if isinstance(l, (int, float)) else None


def deck_manifest(kind, sub_path, group_key):
    base = os.path.join(ART, 'audio', 'candidates', sub_path)
    items = []
    for e in load_manifest(os.path.join(base, 'manifest.json')):
        f = os.path.join(base, e.get('file', ''))
        if not os.path.isfile(f): continue
        who = e.get('artist') or e.get('author') or ''
        items.append({'id': e['file'], 'group': e.get(group_key, '?'), 'kind': 'audio', 'url': rel_url(f),
                      'title': f"{e.get('title', '')}" + (f' — {who}' if who else ''),
                      'sub': f"{e.get('license', '')} · {e.get('source_name', '')}", 'note': e.get('notes', ''),
                      'page': e.get('page_url', ''), 'dur': e.get('duration_s'), 'lufs': _lufs(e)})
    return items


def deck_synth():
    items = []
    for f in sorted(glob.glob(os.path.join(ART, 'audio', 'sfx', 'synth', '*', '*.*'))):
        if f.endswith('.json'): continue
        g = os.path.basename(os.path.dirname(f))
        items.append({'id': os.path.relpath(f, ART), 'group': g, 'kind': 'audio', 'url': rel_url(f),
                      'title': os.path.basename(f), 'sub': '代码合成'})
    return items


def deck_images(sub):
    items = []
    for f in sorted(glob.glob(os.path.join(ART, sub, '**', '*.*'), recursive=True)):
        if not f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')): continue
        g = os.path.relpath(os.path.dirname(f), os.path.join(ART, sub))
        side = os.path.splitext(f)[0] + '.json'
        sub_txt = ''
        if os.path.exists(side):
            try: sub_txt = json.load(open(side, encoding='utf-8')).get('prompt', '')[:160]
            except Exception: pass
        items.append({'id': os.path.relpath(f, ART), 'group': g, 'kind': 'image', 'url': rel_url(f),
                      'title': os.path.basename(f), 'sub': sub_txt})
    return items


LINE_DESC = {'call': '叫昵称', 'still': '你还在吗', 'still_whisper': '你还在吗（耳语）', 'daily': '日常一句', 'preview': '设计试听'}


def deck_voice():
    items = []
    base = os.path.join(ART, 'audio', 'voice', 'candidates')
    for f in sorted(glob.glob(os.path.join(base, '*', '*.mp3'))):
        v = os.path.basename(os.path.dirname(f)); line = os.path.basename(f)[:-4]
        side = f[:-4] + '.json'; sub = ''
        try:
            m = json.load(open(side, encoding='utf-8'))
            sub = m.get('prompt') or (m.get('voice_setting', {}).get('voice_id', '') + ' · ' + m.get('model', ''))
        except Exception: pass
        items.append({'id': os.path.relpath(f, ART), 'group': v, 'kind': 'audio', 'url': rel_url(f),
                      'title': LINE_DESC.get(line, line), 'sub': sub})
    return items


DECKS = {
    'voice':       ('她的声音', deck_voice),
    'composed':    ('自己作曲', deck_composed),
    'found_music': ('网上找的音乐', lambda: deck_manifest('audio', 'music', 'category')),
    'sfx':         ('网上找的音效', lambda: deck_manifest('audio', 'sfx', 'item')),
    'synth_sfx':   ('合成的声音', deck_synth),
    'images':      ('图片', lambda: deck_images('images')),
}


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

    def send_json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)

    def translate_path(self, path):
        p = urllib.parse.unquote(urllib.parse.urlparse(path).path)
        if p.startswith('/art/v5/'):
            full = os.path.realpath(os.path.join(ART, p[len('/art/v5/'):]))
            return full if full.startswith(os.path.realpath(ART) + os.sep) else '/nonexistent'
        name = p.strip('/') or 'index.html'
        full = os.path.realpath(os.path.join(HERE, name))
        return full if full.startswith(HERE + os.sep) and name.endswith(('.html', '.js', '.css')) else '/nonexistent'

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == '/api/decks':
            return self.send_json([{'id': k, 'name': v[0], 'count': len(v[1]())} for k, v in DECKS.items()])
        if u.path.startswith('/api/deck/'):
            d = u.path.rsplit('/', 1)[1]
            if d not in DECKS: return self.send_json({'error': 'no deck'}, 404)
            picks = {}
            pf = os.path.join(PICKS, d + '.json')
            if os.path.exists(pf): picks = json.load(open(pf, encoding='utf-8'))
            return self.send_json({'items': DECKS[d][1](), 'picks': picks})
        return super().do_GET()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path.startswith('/api/picks/'):
            d = u.path.rsplit('/', 1)[1]
            if d not in DECKS: return self.send_json({'error': 'no deck'}, 404)
            n = int(self.headers.get('Content-Length', 0))
            picks = json.loads(self.rfile.read(n) or b'{}')
            os.makedirs(PICKS, exist_ok=True)
            tmp = os.path.join(PICKS, d + '.json.tmp')
            json.dump(picks, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            os.replace(tmp, os.path.join(PICKS, d + '.json'))
            return self.send_json({'ok': True})
        self.send_json({'error': 'not found'}, 404)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8960
    print(f'picker on http://127.0.0.1:{port}/', flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
