#!/usr/bin/env python3
"""Asset generator for Practice Room.

Usage: python3 gen.py jobs.json [name ...]
jobs.json: [{"name": "...", "prompt": "...", "refs": ["path", ...], "size": "1536x1024",
             "quality": "high", "model": "gpt-image-2.6"}]
Outputs to ../art/raw/<name>.png (existing files are versioned as <name>.v2.png etc. if --again).
Keys are read from the local config at run time and never written anywhere.
"""
import sys, os, json, base64, time, itertools, threading, concurrent.futures as cf
import warnings; warnings.filterwarnings('ignore')
import requests
sys.path.insert(0, os.path.dirname(__file__))
import _keys

BASE, KEYS = _keys.load()
OUT = os.path.join(os.path.dirname(__file__), '..', 'art', 'raw')
os.makedirs(OUT, exist_ok=True)
_cycle = itertools.cycle(KEYS); _lock = threading.Lock()
def key():
    with _lock: return next(_cycle)

STYLE = {
 'film': "Shot on 35mm film, Kodak Portra 400, natural light, fine grain, soft halation, shallow depth of field, quiet intimate documentary photography, realistic, not illustrated.",
 'night': "Shot on 35mm film pushed two stops, underexposed, single warm tungsten lamp against cold blue darkness, heavy grain, deep shadows, realistic, not illustrated.",
 'cam': "Low-resolution laptop webcam capture, 720p, mild compression artifacts, slightly blown highlights, cool white balance, faint motion blur, realistic, not illustrated.",
 'none': "",
}

def run(job, again=False):
    name = job['name']
    path = os.path.join(OUT, name + '.png')
    if os.path.exists(path) and not again:
        return name, 'skip'
    if os.path.exists(path) and again:
        i = 2
        while os.path.exists(os.path.join(OUT, f'{name}.v{i}.png')): i += 1
        path = os.path.join(OUT, f'{name}.v{i}.png')
    prompt = job['prompt'].strip() + ' ' + STYLE.get(job.get('style', 'none'), '')
    model = job.get('model', 'gpt-image-2.6')
    size = job.get('size', '1024x1024'); quality = job.get('quality', 'high')
    for attempt in range(4):
        k = key()
        try:
            if job.get('refs'):
                files = [('image[]', (os.path.basename(r), open(r, 'rb'), 'image/png')) for r in job['refs']]
                data = {'model': model, 'prompt': prompt, 'size': size, 'quality': quality, 'n': '1'}
                if job.get('fidelity'): data['input_fidelity'] = job['fidelity']
                r = requests.post(BASE + '/images/edits', headers={'Authorization': 'Bearer ' + k},
                                  data=data, files=files, timeout=600)
            else:
                r = requests.post(BASE + '/images/generations', headers={'Authorization': 'Bearer ' + k},
                                  json={'model': model, 'prompt': prompt, 'size': size, 'quality': quality, 'n': 1}, timeout=600)
            if r.status_code != 200:
                raise RuntimeError(f'{r.status_code} {r.text[:300]}')
            it = r.json()['data'][0]
            if it.get('b64_json'):
                img = base64.b64decode(it['b64_json'])
            else:
                img = requests.get(it['url'], timeout=120).content
            open(path, 'wb').write(img)
            with open(os.path.join(OUT, '_log.jsonl'), 'a') as f:
                f.write(json.dumps({'name': name, 'file': os.path.basename(path), 'model': model, 'prompt': prompt,
                                    'refs': job.get('refs', []), 't': time.time()}) + '\n')
            return name, 'ok ' + os.path.basename(path)
        except Exception as e:
            err = str(e)[:300]
            time.sleep(4 + attempt * 6)
    return name, 'FAIL ' + err

if __name__ == '__main__':
    args = sys.argv[1:]
    again = '--again' in args; args = [a for a in args if a != '--again']
    jobs = json.load(open(args[0]))
    names = set(args[1:])
    if names: jobs = [j for j in jobs if j['name'] in names]
    with cf.ThreadPoolExecutor(max_workers=min(6, len(jobs) or 1)) as ex:
        for name, status in ex.map(lambda j: run(j, again), jobs):
            print(name, status, flush=True)
