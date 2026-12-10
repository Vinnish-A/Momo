#!/usr/bin/env python3
"""Batch character concept sheets for her final (original) design, through GPT Image.

Outputs art/v5/images/concepts/<name>.png with a .json sidecar holding the prompt, for the picker.
Keys come from config/secrets.toml via _keys.load(); never printed.
"""
import os, sys, json, base64, time, itertools, threading, requests, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _keys

BASE, KEYS = _keys.load()
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
OUT = os.path.join(ROOT, 'art', 'v5', 'images', 'concepts')
_cyc = itertools.cycle(KEYS); _lock = threading.Lock()

FRAME = ("Character design sheet of an original anime-style VTuber girl, made to be rebuilt as a 3D VRoid/VRM model: "
         "one full-body front view in a relaxed standing pose, plus three small head close-ups showing neutral, sleepy and "
         "softly smiling expressions. She is petite, about nineteen, a late-night study livestreamer: soft, a little sleepy, "
         "slightly spacey, ordinary and likeable. {look} Clean cel shading, simple readable shapes, plain off-white background. "
         "No text, no labels, no logos, no watermark, no colour swatches.")
LOOKS = {
    'c01_ash_bob':      "Ash-grey bob with one plain hair clip, oversized cream knit cardigan over a white tee, droopy sleepy eyes.",
    'c02_black_hoodie': "Long straight black hair with blunt bangs, navy hoodie with drawstrings, round glasses pushed up on her head.",
    'c03_twin_tails':   "Soft brown low twin tails, sweater vest over a collared shirt like a library regular, a small star hairpin.",
    'c04_lavender':     "Muted lavender wolf-cut hair, big grey zip hoodie, wired earphones hanging from the collar, half-lidded eyes.",
    'c05_messy_bun':    "Dark green-black hair in a messy low bun with loose strands, beige cardigan, holding a warm mug.",
    'c06_headphones':   "Pale pinkish-brown long hair, headphones around her neck, pastel blue pyjama top with white piping.",
    'c07_tucked':       "Short black hair tucked behind one ear, oversized white shirt with rolled sleeves, a pencil behind her ear.",
    'c08_ribbon':       "Light chestnut hair, half-up with a small ribbon, knitted vest and pleated plaid skirt, sleepy smile.",
    'c09_sweater_paws': "Silver-blue long hair, oversized dark sweater whose sleeves cover her hands, a calm, quiet face.",
    'c10_tracksuit':    "Black bob with a red hair tie, blue-and-white school tracksuit jacket, a small plaster on one finger.",
    'c11_glasses':      "Honey-brown fluffy medium hair, cream turtleneck, thin gold-rimmed glasses, gentle eyes.",
    'c12_blanket':      "Dark brown long hair, a soft blanket draped over her shoulders like a cape, thick socks, holding a pen.",
}


def run(name, look):
    path = os.path.join(OUT, name + '.png')
    if os.path.exists(path): return f'skip {name}'
    prompt = FRAME.format(look=look)
    err = ''
    for attempt in range(4):
        with _lock: k = next(_cyc)
        try:
            r = requests.post(BASE + '/images/generations', headers={'Authorization': 'Bearer ' + k}, timeout=600,
                              json={'model': 'gpt-image-2.6', 'prompt': prompt, 'size': '1024x1536', 'quality': 'high', 'n': 1})
            if r.status_code != 200: raise RuntimeError(f'{r.status_code} {r.text[:200]}')
            it = r.json()['data'][0]
            img = base64.b64decode(it['b64_json']) if it.get('b64_json') else requests.get(it['url'], timeout=120).content
            os.makedirs(OUT, exist_ok=True)
            open(path, 'wb').write(img)
            json.dump({'model': 'gpt-image-2.6', 'size': '1024x1536', 'quality': 'high', 'prompt': prompt, 'look': look},
                      open(path[:-4] + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            return f'ok   {name}'
        except Exception as e:
            err = str(e)[:200]; time.sleep(5 + attempt * 8)
    return f'FAIL {name}: {err}'


if __name__ == '__main__':
    want = set(sys.argv[1:])
    jobs = [(n, l) for n, l in LOOKS.items() if not want or n in want]
    with cf.ThreadPoolExecutor(6) as ex:
        for line in ex.map(lambda j: run(*j), jobs): print(line, flush=True)
