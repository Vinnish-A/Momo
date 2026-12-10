"""Her voice: local Fun-CosyVoice3-0.5B zero-shot TTS service.

    ~/tts/venv/bin/python service.py            (or ./run.sh)

POST /tts    {"text": "阿北", "reading": "a1 bei3"?, "style": "call"|"soft", "format": "mp3"|"wav"?}
             -> audio/mpeg (default) or audio/wav
GET  /health -> JSON status
GET  /reading?text=乐乐 -> pinyin candidates for polyphonic characters (helper)

Model loads once in a background thread at start-up (health says ready:false
until then; /tts answers 503 meanwhile). GPU work is serialised by one lock;
HTTP clients may be concurrent. Identical in-flight requests share one job.
Results are cached in memory by (text, reading, style, format).
"""
import os
import sys
import time
import json
import hashlib
import logging
import threading
import collections
from concurrent.futures import Future
from urllib.parse import quote

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import textproc  # noqa: E402
import post  # noqa: E402

HOME = os.path.expanduser('~')
COSY_DIR = os.environ.get('TTS_COSY_DIR', f'{HOME}/tts/CosyVoice')
MODEL_DIR = os.environ.get('TTS_MODEL_DIR', f'{HOME}/tts/pretrained_models/Fun-CosyVoice3-0.5B')
VOICE_DIR = os.environ.get('TTS_VOICE_DIR', os.path.join(HERE, 'voice'))
HOST = os.environ.get('TTS_HOST', '127.0.0.1')
PORT = int(os.environ.get('TTS_PORT', '8971'))
FP16 = os.environ.get('TTS_FP16', '0') == '1'
# candidates generated per request; the best one by score is kept
N_CALL = int(os.environ.get('TTS_CANDIDATES_CALL', '3'))
N_SOFT = int(os.environ.get('TTS_CANDIDATES_SOFT', '2'))
CACHE_MAX = int(os.environ.get('TTS_CACHE_MAX', '512'))
LOCK_TIMEOUT = float(os.environ.get('TTS_LOCK_TIMEOUT', '60'))
USE_MOS = os.environ.get('TTS_MOS', '1') == '1'
TORCH_HUB = os.environ.get('TORCH_HOME', f'{HOME}/tts/pretrained_models/torch_hub')

sys.path.insert(0, COSY_DIR)
# CosyVoice's frontend tries wetext, which fetches FSTs from modelscope on every
# start (slow, needs network). We normalise text ourselves, so block it.
sys.modules.setdefault('wetext', None)
sys.modules.setdefault('ttsfrd', None)
sys.path.insert(0, os.path.join(COSY_DIR, 'third_party/Matcha-TTS'))
os.environ.setdefault('TORCH_HOME', TORCH_HUB)

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s tts: %(message)s')
log = logging.getLogger('tts')


def head_gate(y, sr):
    """Drop a breath in front of the first syllable (the player heard an inhale before every name call).
    Same rule as js/audio.js headCut and art/v5/audio/v5_audio_agent/breath_gate.py. 20 ms frames, 10 ms hop, dB against
    the loudest; voiced = within 20 dB of the peak and < 6 % zero crossings per sample at 24 kHz (breaths 10-15 %).
    Unvoiced sound starting 220 ms+ before the first voiced frame -> cut to 100 ms before the voicing; an unvoiced blob,
    a gap of 50 ms+ below top-32 dB, then the voice (within 1 s) -> cut 20 ms before the gap ends. The kept part gets a
    10 ms fade-in and the usual 50 ms of digital silence in front. -> (y, seconds cut)"""
    y = np.asarray(y, dtype=np.float32)
    w, h = int(0.02 * sr), int(0.01 * sr)
    n = min(1 + (len(y) - w) // h if len(y) >= w else 0, int(1.6 * sr / h))
    if n < 10:
        return y, 0.0
    c = np.concatenate([[0.0], np.cumsum(y.astype(np.float64) ** 2)])
    i0 = np.arange(n) * h
    db = 10 * np.log10(np.maximum((c[i0 + w] - c[i0]) / w, 1e-20))
    sg = np.signbit(y).astype(np.int8)
    zc = np.concatenate([[0], np.cumsum(np.abs(np.diff(sg)))])
    z = (zc[np.minimum(i0 + w - 1, len(zc) - 1)] - zc[i0]) / w * (sr / 24000)
    top = db.max()
    voiced = (db > top - 20) & (z < 0.06)
    act, vv = np.where(db > top - 45)[0], np.where(voiced)[0]
    if not len(act) or not len(vv):
        return y, 0.0
    s_any, v0 = int(act[0]), int(vv[0])
    cut = v0 - 10 if v0 - s_any >= 22 else None
    run = 0
    for j in range(s_any, min(n, s_any + int(sr / h))):
        if db[j] < top - 32:
            run += 1
            continue
        if run >= 5 and j - run > s_any:
            if not voiced[s_any:j - run].any():
                cut = j - 2
            break
        run = 0
        if voiced[j]:
            break
    if cut is None or cut * h <= int(0.02 * sr):
        return y, 0.0
    body = y[cut * h:].copy()
    f = int(0.01 * sr)
    body[:f] *= np.linspace(0, 1, f, dtype=np.float32)
    return np.concatenate([np.zeros(int(0.05 * sr), np.float32), body]), cut * h / sr


class _NoText(logging.Filter):
    """玩家的字不进日志：CosyVoice 自己会用根 logger 打「synthesis text …」，这里整条丢掉。"""
    def filter(self, record):
        try:
            msg = record.getMessage()
        except Exception:
            msg = str(record.msg)
        return 'synthesis text' not in msg and 'prompt text' not in msg


logging.getLogger().addFilter(_NoText())
for _h in logging.getLogger().handlers:
    _h.addFilter(_NoText())

SYS_PROMPT = 'You are a helpful assistant.<|endofprompt|>'


class Engine:
    def __init__(self):
        self.ready = False
        self.error = None
        self.device = None
        self.load_s = None
        self.cv = None
        self.vocab = set()
        self.voice = {}
        self.gpu = threading.Lock()
        self.cache = collections.OrderedDict()
        self.cache_lock = threading.Lock()
        self.inflight = {}
        self.stats = {'requests': 0, 'synth': 0, 'cache_hits': 0, 'errors': 0, 'synth_ms': collections.deque(maxlen=50)}
        self.mos = None
        self.started = time.time()

    # ---------- loading ----------
    def load(self):
        t0 = time.time()
        try:
            import torch
            from cosyvoice.cli.cosyvoice import CosyVoice3
            self.torch = torch
            meta = json.load(open(os.path.join(VOICE_DIR, 'voice.json')))
            self.voice = meta
            fp16 = FP16
            try:
                self.cv = CosyVoice3(MODEL_DIR, fp16=fp16)
            except torch.cuda.OutOfMemoryError:
                log.warning('CUDA OOM while loading; retrying in fp16')
                torch.cuda.empty_cache()
                fp16 = True
                self.cv = CosyVoice3(MODEL_DIR, fp16=True)
            self.fp16 = fp16
            self.device = str(self.cv.model.device)
            tok = self.cv.frontend.tokenizer
            self.vocab = set(tok.special_tokens['additional_special_tokens'])
            # cache prompt features once per style (speech tokens, mel, speaker embedding)
            self.spk_refs, by_wav = {}, {}
            for style, p in meta['prompts'].items():
                wav = os.path.join(VOICE_DIR, p['wav'])
                # optional instruction (e.g. a softer, breathier delivery); the prompt speech tokens stay, so the timbre does
                sysp = f"You are a helpful assistant. {p['instruct']}<|endofprompt|>" if p.get('instruct') else SYS_PROMPT
                assert self.cv.add_zero_shot_spk(sysp + p['text'], wav, f'her_{style}')
                if wav not in by_wav:
                    by_wav[wav] = self._spk_embed_file(wav)
                self.spk_refs[style] = by_wav[wav]
            self.spk_ref = self._spk_embed_file(os.path.join(VOICE_DIR, meta['prompts']['call']['wav']))
            if USE_MOS:
                try:
                    self.mos = torch.hub.load('tarepan/SpeechMOS:v1.2.0', 'utmos22_strong', trust_repo=True,
                                              skip_validation=True).to(self.device).eval()
                except Exception as e:  # scorer is optional
                    log.warning('UTMOS scorer unavailable (%s); using heuristics only', e)
                    self.mos = None
            # warm-up: kernels, allocator, cudnn
            for st in ('call', 'soft'):
                self._synth_raw(textproc.shape('阿北', 'call', None, self.vocab)[0] if st == 'call' else '……你还在吗', st, seed=1)
            self.load_s = time.time() - t0
            self.ready = True
            log.info('ready in %.1fs on %s fp16=%s', self.load_s, self.device, self.fp16)
        except Exception as e:
            self.error = f'{type(e).__name__}: {e}'
            log.exception('load failed')

    # ---------- synthesis ----------
    def _synth_raw(self, text, style, seed):
        from cosyvoice.utils.common import set_all_random_seed
        torch = self.torch
        set_all_random_seed(seed)
        outs = [o['tts_speech'] for o in self.cv.inference_zero_shot(
            text, '', '', zero_shot_spk_id=f'her_{style}', stream=False, text_frontend=False,
            speed=self.voice.get('speed', {}).get(style, 1.0))]
        w = torch.cat(outs, dim=1).squeeze(0).float().cpu().numpy()
        return w

    def _spk_embed(self, x16):
        import torchaudio.compliance.kaldi as kaldi
        torch = self.torch
        feat = kaldi.fbank(torch.tensor(x16, dtype=torch.float32)[None], num_mel_bins=80, dither=0, sample_frequency=16000)
        feat = feat - feat.mean(0, keepdim=True)
        s = self.cv.frontend.campplus_session
        e = s.run(None, {s.get_inputs()[0].name: feat[None].numpy()})[0].flatten()
        return e / (np.linalg.norm(e) + 1e-9)

    def _spk_embed_file(self, path):
        import librosa
        x, _ = librosa.load(path, sr=16000)
        return self._spk_embed(x)

    def _score(self, w, text, style=None):
        """higher is better. Penalises empty / runaway / babbling outputs; rewards
        naturalness (UTMOS) and closeness to her timbre."""
        from scipy.signal import resample_poly
        sr = self.cv.sample_rate
        db, h = post.frame_db(w, sr)
        top = db.max()
        speech = db > top - 30
        act = speech.sum() * h / sr
        # expected spoken length from the text
        units = textproc.count_units(text)
        per = act / units
        score, why = 0.0, []
        if per < 0.12:
            score -= 3 * (0.12 - per) / 0.12 + 1; why.append('short')
        if per > 0.55:
            score -= 2 * (per - 0.55) / 0.55 + 0.5; why.append('long')
        # separate bursts of speech (a spare syllable after the name, babble)
        bursts = np.sum(np.diff(np.concatenate([[0], speech.astype(int)])) == 1)
        gaps = np.sum(np.diff(np.where(speech)[0]) > int(0.25 * sr / h)) if speech.any() else 0
        if gaps > 0:
            score -= 0.8 * gaps; why.append(f'gaps{gaps}')
        if top < -45:
            score -= 3; why.append('quiet')
        x16 = resample_poly(w, 2, 3)
        sim = float(np.dot(self._spk_embed(x16), getattr(self, 'spk_refs', {}).get(style, self.spk_ref)))
        score += 2.0 * sim
        mos = None
        if self.mos is not None:
            torch = self.torch
            with torch.no_grad():
                mos = float(self.mos(torch.tensor(x16, dtype=torch.float32)[None].to(self.device), 16000).item())
            score += mos
        return score, {'sim': round(sim, 3), 'mos': None if mos is None else round(mos, 2), 'act': round(act, 2),
                       'bursts': int(bursts), 'why': why}

    def synth(self, text, reading, style, fmt, n=None):
        shaped, warns = textproc.shape(text, style, reading, self.vocab)
        if not shaped:
            raise ValueError('nothing to say: ' + '; '.join(warns))
        n = n or (N_CALL if style == 'call' else N_SOFT)
        base = int(hashlib.sha1(f'{shaped}|{style}'.encode()).hexdigest()[:6], 16)
        torch = self.torch
        t0 = time.time()
        if not self.gpu.acquire(timeout=LOCK_TIMEOUT):
            raise TimeoutError('gpu busy')
        t1 = time.time()
        try:
            cands = []
            for k in range(n):
                for attempt in range(2):
                    try:
                        w = self._synth_raw(shaped, style, seed=base + k)
                        break
                    except torch.cuda.OutOfMemoryError:
                        torch.cuda.empty_cache()
                        if attempt:
                            raise
                        log.warning('CUDA OOM during synthesis; retrying once')
                sc, info = self._score(w, shaped, style)
                cands.append((sc, k, w, info))
        finally:
            self.gpu.release()
        cands.sort(key=lambda c: -c[0])
        sc, k, w, info = cands[0]
        pst = self.voice.get('prompts', {}).get(style, {})
        y = post.process(w, self.cv.sample_rate, wet=pst.get('room_wet', self.voice.get('room_wet', 0.10)), single=(style == 'call'),
                         breath_db=self.voice.get('call_breath_db') if style == 'call' else None)
        y, head_cut = head_gate(y, self.cv.sample_rate)
        data = post.to_mp3(y, self.cv.sample_rate) if fmt == 'mp3' else post.to_wav(y, self.cv.sample_rate)
        ms = (time.time() - t1) * 1000
        wait_ms = (t1 - t0) * 1000
        self.stats['synth'] += 1
        self.stats['synth_ms'].append(ms)
        meta = {'shaped': shaped, 'warn': warns, 'pick': k, 'score': round(sc, 2), 'n': n,
                'cands': [dict(c[3], k=c[1], s=round(c[0], 2)) for c in cands], 'head_cut': round(head_cut, 3), 'ms': round(ms), 'wait_ms': round(wait_ms), 'dur': round(len(y) / self.cv.sample_rate, 2)}
        log.info('synth len=%d style=%s pick=%d/%d %.0fms (waited %.0fms) %s', len(shaped), style, k, n, ms, wait_ms, meta['cands'])
        return data, meta

    def get(self, text, reading, style, fmt, n=None):
        key = (text, reading or '', style, fmt, n)
        self.stats['requests'] += 1
        with self.cache_lock:
            if key in self.cache:
                self.cache.move_to_end(key)
                self.stats['cache_hits'] += 1
                return self.cache[key] + ('hit',)
            fut = self.inflight.get(key)
            owner = fut is None
            if owner:
                fut = Future()
                self.inflight[key] = fut
        if not owner:
            data, meta = fut.result()
            return data, meta, 'joined'
        try:
            data, meta = self.synth(text, reading, style, fmt, n)
            fut.set_result((data, meta))
        except Exception as e:
            fut.set_exception(e)
            raise
        finally:
            with self.cache_lock:
                self.inflight.pop(key, None)
        with self.cache_lock:
            self.cache[key] = (data, meta)
            while len(self.cache) > CACHE_MAX:
                self.cache.popitem(last=False)
        return data, meta, 'miss'


ENGINE = Engine()

from fastapi import FastAPI  # noqa: E402
from fastapi.responses import Response, JSONResponse  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

app = FastAPI(title='ww-tts', docs_url=None, redoc_url=None)


class TTSReq(BaseModel):
    text: str = Field(..., max_length=64)
    reading: str | None = Field(None, max_length=200)
    style: str = 'call'
    format: str = 'mp3'
    n: int | None = Field(None, ge=1, le=8)  # dev: candidates to draw (default 3 call / 2 soft)


@app.on_event('startup')
def _startup():
    threading.Thread(target=ENGINE.load, name='tts-load', daemon=True).start()


@app.get('/health')
def health():
    e = ENGINE
    vram = None
    if e.ready and e.device and e.device.startswith('cuda'):
        try:
            vram = round(e.torch.cuda.memory_reserved() / 2 ** 20)
        except Exception:
            pass
    ms = list(e.stats['synth_ms'])
    body = {'ok': e.ready and e.error is None, 'ready': e.ready, 'error': e.error, 'device': e.device,
            'fp16': getattr(e, 'fp16', None), 'voice': e.voice.get('id'), 'load_s': e.load_s and round(e.load_s, 1),
            'vram_reserved_mb': vram, 'cache': len(e.cache), 'inflight': len(e.inflight), 'gpu_busy': e.gpu.locked(),
            'requests': e.stats['requests'], 'synth': e.stats['synth'], 'cache_hits': e.stats['cache_hits'],
            'errors': e.stats['errors'], 'synth_ms_median': round(float(np.median(ms))) if ms else None,
            'uptime_s': round(time.time() - e.started), 'scorer': 'utmos+campplus' if e.mos else 'campplus'}
    return JSONResponse(body, status_code=200 if e.error is None else 500)


@app.get('/reading')
def reading(text: str):
    """polyphonic characters in a nickname and their possible readings (tone numbers)."""
    from pypinyin import pinyin, Style
    out = []
    for ch in text:
        if textproc.HAN.match(ch):
            c = pinyin(ch, style=Style.TONE3, heteronym=True, neutral_tone_with_five=True)[0]
            out.append({'char': ch, 'readings': c, 'polyphonic': len(c) > 1})
    return {'text': text, 'chars': out}


@app.post('/tts')
def tts(req: TTSReq):
    e = ENGINE
    if req.style not in ('call', 'soft') and req.style not in ((e.voice or {}).get('prompts') or {}):
        return JSONResponse({'error': 'style must be call or soft'}, status_code=400)
    if req.format not in ('mp3', 'wav'):
        return JSONResponse({'error': 'format must be mp3 or wav'}, status_code=400)
    if not e.ready:
        return JSONResponse({'error': 'loading' if e.error is None else e.error}, status_code=503, headers={'Retry-After': '5'})
    try:
        data, meta, src = e.get(req.text, req.reading, req.style, req.format, req.n)
    except ValueError as ex:
        return JSONResponse({'error': str(ex)}, status_code=422)
    except TimeoutError:
        e.stats['errors'] += 1
        return JSONResponse({'error': 'busy'}, status_code=503, headers={'Retry-After': '3'})
    except Exception as ex:  # OOM twice, CUDA errors ...
        e.stats['errors'] += 1
        log.exception('tts failed')
        return JSONResponse({'error': f'{type(ex).__name__}'}, status_code=503)
    headers = {'Cache-Control': 'private, max-age=86400', 'X-TTS-Cache': src, 'X-TTS-Ms': str(meta['ms']),
               'X-TTS-Wait-Ms': str(meta['wait_ms']),
               'X-TTS-Text': quote(meta['shaped']), 'X-TTS-Dur': str(meta['dur']),
               'X-TTS-Pick': f"{meta['pick']}/{meta['n']} score={meta['score']}"}
    if meta['warn']:
        headers['X-TTS-Warn'] = quote('; '.join(meta['warn']))
    return Response(data, media_type='audio/mpeg' if req.format == 'mp3' else 'audio/wav', headers=headers)


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host=HOST, port=PORT, log_level='info', access_log=False)
