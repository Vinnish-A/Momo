"""Her voice: MiniMax T2A with one fixed cloned voice, then post.py. See README.md.

Finished lines are kept in MOMO_STATE/voice/, so a sentence is paid for once.
"""
import asyncio
import hashlib
import json
import logging
import os
from datetime import date
from pathlib import Path

import httpx
import numpy as np

from mogents.config import load_secrets

from . import post, textproc

DAILY_CHARS = 10000     # billed characters per day, about 2 yuan on turbo
log = logging.getLogger('momo')
queue = asyncio.Lock()  # one at a time: the same line asked twice is paid once


async def synthesize(text, tone):
    """-> (24 kHz mono samples, billed characters)"""
    cfg = load_secrets()['minimax']
    body = {
        'model': cfg['model'], 'text': text, 'stream': False, 'language_boost': 'Chinese',
        'voice_setting': {'voice_id': cfg['voice_id'], 'speed': 1, 'vol': 1, 'pitch': 0},
        'audio_setting': {'sample_rate': post.SR, 'format': 'pcm', 'channel': 1},
    }
    if tone:
        body['pronunciation_dict'] = {'tone': tone}
    url = os.environ.get('MOMO_TTS_URL', cfg['base_url'])
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(url + '/t2a_v2', json=body, headers={'Authorization': 'Bearer ' + cfg['api_key']})
    reply = response.raise_for_status().json()
    if reply['base_resp']['status_code']:
        raise RuntimeError(f"MiniMax {reply['base_resp']}")
    pcm = np.frombuffer(bytes.fromhex(reply['data']['audio']), '<i2') / 32768
    return pcm, reply['extra_info']['usage_characters']


async def speak(text, reading=''):
    """-> mp3 bytes, or None once today's characters are used up."""
    said, tone = textproc.shape(text), textproc.tones(text, reading)
    cfg = load_secrets()['minimax']
    folder = Path(os.environ['MOMO_STATE']) / 'voice'
    folder.mkdir(parents=True, exist_ok=True)
    key = json.dumps([cfg['voice_id'], cfg['model'], said, tone], ensure_ascii=False)
    clip = folder / (hashlib.sha256(key.encode()).hexdigest() + '.mp3')
    ledger = folder / f'{date.today()}.chars'
    async with queue:
        if clip.exists():
            return clip.read_bytes()
        used = int(ledger.read_text()) if ledger.exists() else 0
        if used >= DAILY_CHARS:
            log.warning('tts daily limit reached chars=%d', used)
            return None
        pcm, billed = await synthesize(said, tone)
        ledger.write_text(str(used + billed))
        data = await asyncio.to_thread(lambda: post.to_mp3(post.process(pcm)))
        clip.write_bytes(data)
        return data
