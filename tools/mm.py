#!/usr/bin/env python3
"""MiniMax (China site) client for v5 assets: TTS, voice design, H3 images.

Keys come from config/secrets.toml through _keys.load_minimax(); never printed or written out.
Every output gets a .json sidecar with the request (minus the key) so it can be redone.
"""
import os, sys, json, time, requests, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _keys

BASE, KEY = _keys.load_minimax()
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


def post(path, body, timeout=600, tries=6):
    """POST with back-off on MiniMax's rate-limit code 1002."""
    for i in range(tries):
        try:
            return _post(path, body, timeout)
        except RuntimeError as e:
            if 'code 1002' not in str(e) or i == tries - 1: raise
            time.sleep(8 * (i + 1))


def _post(path, body, timeout=600):
    r = requests.post(BASE.rstrip('/') + path, json=body, timeout=timeout,
                      headers={'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'})
    try: j = r.json()
    except Exception: raise RuntimeError(f'{path}: http {r.status_code} {r.text[:200]}')
    br = j.get('base_resp') or {}
    if r.status_code != 200 or br.get('status_code', 0) != 0:
        raise RuntimeError(f"{path}: http {r.status_code} code {br.get('status_code')} {br.get('status_msg')}")
    return j


def sidecar(path, meta):
    json.dump(meta, open(os.path.splitext(path)[0] + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def tts(text, voice_id, out, model='speech-2.8-hd', emotion=None, speed=1.0, pitch=0, vol=1.0, fmt='mp3'):
    vs = {'voice_id': voice_id, 'speed': speed, 'vol': vol, 'pitch': pitch}
    if emotion: vs['emotion'] = emotion
    body = {'model': model, 'text': text, 'stream': False, 'voice_setting': vs, 'language_boost': 'Chinese',
            'audio_setting': {'sample_rate': 44100, 'bitrate': 128000, 'format': fmt, 'channel': 1}, 'output_format': 'hex'}
    j = post('/t2a_v2', body)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'wb').write(bytes.fromhex(j['data']['audio']))
    sidecar(out, {'api': 't2a_v2', **body, 'extra_info': j.get('extra_info')})
    return out


def voice_design(prompt, preview_text, out):
    j = post('/voice_design', {'prompt': prompt, 'preview_text': preview_text})
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if j.get('trial_audio'): open(out, 'wb').write(bytes.fromhex(j['trial_audio']))
    sidecar(out, {'api': 'voice_design', 'prompt': prompt, 'preview_text': preview_text, 'voice_id': j.get('voice_id')})
    return j.get('voice_id')


def image(prompt, out, size=None, aspect=None, area='2K', model='MiniMax-H3-Image', enhance=False, n=1, fmt='png'):
    body = {'model': model, 'prompt': prompt, 'n': n, 'response_format': 'url', 'output_format': fmt,
            'disable_prompt_enhanced': not enhance}
    if size: body['size'] = size
    else: body.update({'aspect_ratio': aspect or '3:4', 'area': area})
    j = post('/images/generations', body)
    paths = []
    for i, d in enumerate(j.get('data') or []):
        p = out if n == 1 else out.replace('.', f'_{i}.', 1)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'wb').write(requests.get(d['url'], timeout=180).content)
        sidecar(p, {'api': 'images/generations', **body, 'size_out': d.get('size'), 'revised_prompt': d.get('revised_prompt')})
        paths.append(p)
    return paths


def run_parallel(jobs, workers=4):
    """jobs: list of (label, fn, args, kwargs). Prints one line per job; failures don't stop the rest."""
    def go(job):
        label, fn, a, kw = job
        t = time.time()
        try:
            r = fn(*a, **kw); return f'ok   {label}  {time.time() - t:4.1f}s'
        except Exception as e:
            return f'FAIL {label}: {e}'
    with cf.ThreadPoolExecutor(workers) as ex:
        for line in ex.map(go, jobs): print(line, flush=True)
