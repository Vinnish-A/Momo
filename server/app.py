"""Momo local server. Room UI, files, storage, TTS and admin."""
from __future__ import annotations

import asyncio
import logging
import os
import re
import sys
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / name) for name in ('Mogents', 'Monet', 'tools')]
os.environ.setdefault('MOMO_STATE', str(ROOT / 'server/state'))

from mogents import regs, router, stage_routes, usage
from story_store import StoryStore
import admin
import board
import memelearn
import sessionlog
from schemas import BoardProgress, BoardForget

SITE = Path(os.environ.get('MOMO_SITE', ROOT / 'site'))
TTS_URL = os.environ.get('MOMO_TTS_URL', 'http://127.0.0.1:8971')
MOTIONS = ROOT / 'Motions'
MOMO_MODEL = MOTIONS / 'site/models/momo-aloof.vrm'
MOMO_WRAITH_MODEL = MOTIONS / 'site/models/momo-wraith.vrm'
MOTION_IMAGES = MOTIONS / 'assets/momo-games/img'
MOTION_IMAGE_DIRS = ('breach', 'eye', 'games', 'phone', 'real', 'room', 'scare', 'scene', 'vol', 'vr')
MOTION_VIDEOS = MOTIONS / 'assets/momo-games/video'

log = logging.getLogger('momo')
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')


@asynccontextmanager
async def lifespan(app):
    board.load()
    tasks = [asyncio.create_task(job()) for job in
             (router.reap_sessions, board.flusher, usage.flusher, memelearn.flusher)]
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        board.flush()
        usage.flush()
        memelearn.flush()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
stage_routes.stories.store = StoryStore(Path(os.environ['MOMO_STATE']))
app.include_router(router.create_router(record=sessionlog.srv, memes=memelearn, on_name=board.note_verdict))


@app.api_route('/data/profanity.json', methods=['GET', 'HEAD'])
def profanity_data():
    return FileResponse(ROOT / 'Mogents/mogents/data/profanity.json', media_type='application/json')


@app.get('/api/health')
async def health():
    return {'ok': True, 'model': True}


# ---------- 梗积累(memelearn.py): only the meme itself (phrase / span / meaning / first day / hits), never the player's line ----------
@app.get('/api/memes/learned')
async def memes_learned():
    return JSONResponse({'ok': True, 'items': memelearn.public()}, headers={'Cache-Control': 'max-age=60'})


@app.post('/api/memes/pending')
async def memes_pending(request: Request):
    try:
        body = await request.json()
    except Exception:
        return {'ok': False}
    return await memelearn.wait(str(body.get('t', ''))[:40], str(body.get('sid', ''))[:40], 6.0)


_HITS: dict[str, int] = {}


@app.post('/api/memes/hit')
async def memes_hit(request: Request):
    """the page matched a learned meme locally: count it (per session at most 20)"""
    try:
        body = await request.json()
    except Exception:
        return {'ok': False}
    sid = str(body.get('sid', ''))[:40]
    if not sid or _HITS.get(sid, 0) >= 20:
        return {'ok': False}
    _HITS[sid] = _HITS.get(sid, 0) + 1
    if len(_HITS) > 5000:
        _HITS.clear()
    return {'ok': memelearn.hit(str(body.get('k', ''))[:24])}


# ---------- 陪伴榜(board.py): numbers and the nickname per random player id; never chat text ----------
@app.post('/api/board/progress')
async def board_progress(req: BoardProgress):
    if not board.allow(req.pid):
        return {'ok': False, 'why': 'rate'}
    return await board.progress(req)


@app.get('/api/board')
async def board_get(pid: str = ''):
    pid = pid if board.PID_RE.match(pid or '') else ''
    return JSONResponse(board.boards(pid), headers={'Cache-Control': 'no-store'})


@app.post('/api/board/forget')
async def board_forget(req: BoardForget):
    sessionlog.forget(req.pid)                     # 会话记录(sessionlog.py)：清除本站观看记录 = 聊天记录也删掉（同步删完再回）
    regs.forget(req.pid)                           # 结局 C 的每局状态也删
    stage_routes.forget(req.pid)                 # Mogents 会话与存档点同步清除
    return board.forget(req.pid)


# ---------- 会话记录(sessionlog.py): batched page events; the request IP is never read ----------
@app.post('/api/log')
async def session_log(request: Request):
    raw = b''
    try:
        async for chunk in request.stream():          # stop reading past the cap instead of buffering a huge body
            raw += chunk
            if len(raw) > sessionlog.MAX_BODY:
                return {'ok': False, 'why': 'size'}
    except Exception:
        return {'ok': False}
    return sessionlog.page_batch(raw)


@app.post('/api/forget')
async def forget(req: BoardForget):
    n = sessionlog.forget(req.pid)
    stage_routes.forget(req.pid)
    regs.forget(req.pid)
    board.forget(req.pid)
    return {'ok': True, 'files': n}


@app.post('/api/tts')
async def tts(request: Request):
    try:
        body = await request.json()
        text = str(body.get('text', ''))[:48]
        reading = str(body.get('reading', ''))[:60].strip().lower()
        # 只认「每个汉字一个带声调的拼音」，别的（英文名照抄、数字）交给 TTS 自己读
        han = len(re.findall(r'[\u4e00-\u9fff]', text))
        syl = reading.split()
        if not han or len(syl) != han or not all(re.fullmatch(r'(?:[a-zü]+[1-5]!?|_)', x) for x in syl):
            reading = ''
        style = body.get('style') if body.get('style') in ('call', 'soft') else 'call'
        async with httpx.AsyncClient(timeout=40) as c:
            r = await c.post(TTS_URL + '/tts', json={'text': text, 'reading': reading, 'style': style})
        if r.status_code != 200:
            return Response(status_code=204)
        return Response(content=r.content, media_type=r.headers.get('content-type', 'audio/mpeg'))
    except Exception:
        return Response(status_code=204)   # no voice: the page falls back to the pre-recorded clip, without a console error


# ---------- static site ----------
@app.middleware('http')
async def no_cache_html(request: Request, call_next):
    resp = await call_next(request)
    p = request.url.path
    if p.endswith('.html') or p.endswith('/') or p.endswith('.js') or p.endswith('.json'):
        resp.headers['Cache-Control'] = 'no-cache'
    return resp


# ---------- 页面源代码里的注释：她的笔迹，会变 ----------
# 前端只在 cookie 里放进度（第几段.第几次来.是否下播过），不放名字也不放任何你说过的话。
CHAT_COMMENT = '<!-- 弹幕区，大家说的话我都会看的 -->'
COMMENT_BY_STATE = [
    (lambda s, v, e: e, '<!-- 你也会一直在这里的吧 -->'),
    (lambda s, v, e: s >= 4, '<!-- 你打的字我都看见了 -->'),
    (lambda s, v, e: s >= 3 or v >= 2, '<!-- 今天也有人来了 -->'),
]


@app.get('/')
@app.get('/index.html')
async def index(request: Request):
    html = open(os.path.join(SITE, 'index.html'), encoding='utf-8').read()
    try:
        s, v, e = (int(x) for x in (request.cookies.get('ww_s') or '1.1.0').split('.')[:3])
    except Exception:
        s, v, e = 1, 1, 0
    for test, line in COMMENT_BY_STATE:
        if test(s, v, e):
            html = html.replace(CHAT_COMMENT, line, 1)
            break
    return Response(content=html, media_type='text/html; charset=utf-8', headers={'Cache-Control': 'no-cache'})


app.include_router(admin.router)                   # 管理面板(admin.py)：要在静态站之前挂上

if not MOMO_MODEL.is_file() or not all((MOTION_IMAGES / name).is_dir() for name in MOTION_IMAGE_DIRS):
    raise RuntimeError('Missing Motions assets. Run git submodule update --init --recursive in the Momo checkout.')


@app.api_route('/models/momo-aloof.vrm', methods=['GET', 'HEAD'])
async def momo_model():
    return FileResponse(MOMO_MODEL, media_type='model/gltf-binary', headers={'Cache-Control': 'no-cache'})


@app.api_route('/models/momo-wraith.vrm', methods=['GET', 'HEAD'])
async def momo_wraith_model():
    target = MOMO_WRAITH_MODEL if MOMO_WRAITH_MODEL.is_file() else MOMO_MODEL
    return FileResponse(target, media_type='model/gltf-binary', headers={'Cache-Control': 'no-cache'})


for name in MOTION_IMAGE_DIRS:
    app.mount(f'/img/{name}', StaticFiles(directory=MOTION_IMAGES / name), name=f'motions-{name}')
if (MOTION_VIDEOS / 'phone').is_dir():
    app.mount('/video/phone', StaticFiles(directory=MOTION_VIDEOS / 'phone'), name='motions-video-phone')
# the stage code (rig, performer, Motions action suites) is loaded straight from the Motions checkout
app.mount('/motions', StaticFiles(directory=MOTIONS / 'site'), name='motions-site')
app.mount('/', StaticFiles(directory=SITE, html=True), name='site')

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=int(os.environ.get('MOMO_PORT', '8970')), log_level='warning')
