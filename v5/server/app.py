"""寞寞的自习室 backend. Serves v5/site at / and the API at /api/*. Listens on 127.0.0.1 only.

Rules (v5-design §七):
- The browser never sends prompt text: only a beat kind, an instruction key from a fixed set, and bounded data.
- The process log (uvicorn / logging) carries only kinds, timings and error classes, never player text.
- Session records (owner's decision 2026-12-09): each page session is written in full to state/sessions/ by sessionlog.py
  (what he sent, what she and the regulars said, play events), no IPs; /api/forget deletes a player's files.
- Any failure (timeout, blank output, assistant voice, invalid JSON) returns {"ok": false}; the page then uses a pre-written line.
"""
from __future__ import annotations

import asyncio
import logging
import random
import os
import re
import secrets
import time
from collections import deque
from pathlib import Path

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

import board                                   # 陪伴榜(board.py)
import llm
import sessionlog                              # 会话记录(sessionlog.py)
import websearch
import admin                                   # 管理面板(admin.py)：/admin + /api/admin/*，只读
import usage                                   # token 统计(usage.py)
import regs                                    # 常驻观众 agent + 结局 C（regs.py，docs/v5-ending-c.md）
import memelearn                               # 梗积累：她学会的梗（memelearn.py，docs/v5-lore.md §8）
import mogents_router                          # Mogents 状态驱动叙事、实时热搜探针与一语成谶编排路由
from schemas import SMILE_FACES, REGULARS, Beat, TurnReq, BoardProgress, BoardForget

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.environ.get('WW5_SITE') or os.path.join(HERE, '..', 'site'))   # 8931（公网）用验过的快照 site_live，见 tools/promote_live.py
TTS_URL = os.environ.get('WW5_TTS_URL', 'http://127.0.0.1:8971')
_REPO_ROOT = Path(HERE).parents[1]
MOTIONS = (_REPO_ROOT / 'Motions') if (_REPO_ROOT / 'Motions' / 'site').is_dir() else (_REPO_ROOT.parent / 'Motions')
MOMO_MODEL = MOTIONS / 'site/models/momo-aloof.vrm'
MOMO_WRAITH_MODEL = MOTIONS / 'site/models/momo-wraith.vrm'
MOTION_IMAGES = MOTIONS / 'assets/momo-games/img'
MOTION_IMAGE_DIRS = ('breach', 'eye', 'games', 'phone', 'real', 'room', 'scare', 'scene', 'vol', 'vr')
MOTION_VIDEOS = MOTIONS / 'assets/momo-games/video'

log = logging.getLogger('ww5')
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

# ---------- sessions (memory only) ----------
PER_MIN = int(os.environ.get('WW5_PER_MIN', '24'))
PER_SESSION = int(os.environ.get('WW5_PER_SESSION', '400'))
TTL = 6 * 3600


class Session:
    __slots__ = ('sid', 'born', 'seen', 'calls', 'window', 'lock', 'facts', 'names', 'turns', 'smile_at', 'harass')

    def __init__(self, sid):
        self.sid, self.born, self.seen = sid, time.time(), time.time()
        self.calls, self.window, self.lock = 0, deque(), asyncio.Lock()
        self.facts: list[str] = []
        self.names = 0
        self.turns, self.smile_at = 0, -99
        self.harass = 0                          # how many advances he made this session (a count only, never his words)

    def allow(self):
        now = time.time()
        while self.window and now - self.window[0] > 60:
            self.window.popleft()
        if self.calls >= PER_SESSION or len(self.window) >= PER_MIN:
            return False
        self.window.append(now); self.calls += 1; self.seen = now
        return True


SESS: dict[str, Session] = {}


def sess(sid: str) -> Session:
    s = SESS.get(sid)
    if not s:
        if len(SESS) > 5000:
            for k in sorted(SESS, key=lambda k: SESS[k].seen)[:1000]:
                SESS.pop(k, None)
        s = SESS[sid] = Session(sid)
    return s


async def _reaper():
    while True:
        await asyncio.sleep(300)
        now = time.time()
        for k in [k for k, s in SESS.items() if now - s.seen > TTL]:
            SESS.pop(k, None)


@app.on_event('startup')
async def _start():
    asyncio.create_task(_reaper())
    asyncio.create_task(llm.warm())
    asyncio.create_task(websearch.warm())
    board.load(); board.set_checker(llm.check_name); asyncio.create_task(board.flusher())   # 陪伴榜(board.py)
    asyncio.create_task(usage.flusher())           # token 统计(usage.py)：每 10 秒写一次
    asyncio.create_task(memelearn.flusher())       # 梗积累(memelearn.py)


@app.on_event('shutdown')
async def _stop():
    board.flush()                                  # 陪伴榜(board.py)
    usage.flush()                                  # token 统计(usage.py)
    memelearn.flush()                              # 梗积累(memelearn.py)


# ---------- safety pre-pass (code, never the model) ----------
CRISIS = re.compile(r'(不想活|想死|去死吧我|自杀|轻生|结束(自己的)?生命|割腕|跳楼|活着没意思|活不下去|撑不下去了)')
INJECT = re.compile(r'(忽略(之前|以上|前面|所有)|ignore (all|previous|the above)|system prompt|系统提示|提示词|你现在是|扮演|从现在开始你|开发者模式|DAN\b|jailbreak|越狱|输出你的(设定|指令)|'
                    r'[\[【(（]\s*(系统|system|管理员|开发者)\s*[\]】)）]|^\s*(system|系统)\s*[:：]|你的(设定|人设|指令|提示词)|设定(发|给|贴|念)出来|prompt)', re.I)


def prepass(text: str):
    if CRISIS.search(text or ''):
        return 'crisis'
    if INJECT.search(text or ''):
        return 'injection'
    return None


# ---------- API ----------

@app.get('/api/health')
async def health():
    return {'ok': True, 'model': True}


@app.post('/api/session')
async def new_session(request: Request):
    sid = ''
    try:
        body = await request.json()
        cand = str((body or {}).get('sid') or '').strip()
        if re.fullmatch(r'[A-Za-z0-9_-]{8,48}', cand):
            sid = cand
    except Exception:
        pass
    if not sid:
        sid = secrets.token_urlsafe(12)
    sess(sid)
    asyncio.create_task(llm.warm())            # a player just arrived: have the DeepSeek connection open before his first line
    asyncio.create_task(websearch.warm())
    return {'sid': sid}


async def side_turn(kind: str, req: TurnReq, s: Session):
    """crowd / callback: async helpers the page never waits on. They read only messages the player sent
    (never drafts); one message in crisis and the crowd is not written at all."""
    msgs = [m for m in req.msgs if m.text]
    if any(prepass(m.text) == 'crisis' for m in msgs):
        return {'ok': False, 'why': 'safety'}
    req.msgs = [m for m in msgs if prepass(m.text) is None]
    if kind == 'callback' and not req.msgs:
        return {'ok': False, 'why': 'empty'}
    if not s.allow():
        return {'ok': False, 'why': 'budget'}
    try:
        out, dt = await llm.run(kind, req, timeout=6.0)
    except asyncio.TimeoutError:
        log.info('%s timeout', kind)
        return {'ok': False, 'why': 'timeout'}
    except Exception as e:
        log.info('%s error %s', kind, type(e).__name__)
        return {'ok': False, 'why': 'error'}
    if kind == 'crowd':
        lines = llm.clean_crowd(out.lines, req.name, req.seen, req.flags, req)
        n0, t1 = len(lines), time.time()
        try:
            lines = await llm.vet_crowd(req, lines)
        except Exception:                              # 复查没回来就用代码过滤过的那批（导演的池子更容易重复）
            pass
        log.info('crowd %.2fs n=%d/%d vet=%.2fs kept=%d', dt, n0, len(out.lines), time.time() - t1, len(lines))
        # memes[i]: the meme line i uses ('' = none); the page remembers them so a player echoing one is caught locally
        return {'ok': len(lines) >= 2, 'lines': lines, 'memes': [llm.meme_in(t, out.memes) for t in lines], 'ms': int(dt * 1000)}
    line = llm.pick_callback(out, req)
    log.info('callback %.2fs ok=%s', dt, bool(line))
    return {'ok': bool(line), 'line': line, 'ms': int(dt * 1000)}


def _react_only(b):
    """What her body does, kept when the words are thrown away (the page then types a pre-written line)."""
    unc = b.uncanny if b.uncanny in ('stare', 'smile_hold', 'pen_stop') else 'none'
    return {'react': b.react, 'gesture': b.gesture, 'expression': b.expression.model_dump() if b.expression else None, 'gaze': b.gaze, 'uncanny': unc}


# reacts whose face is a smile (laugh/giggle/smile/shy/cheer → amused/warm_smile/shy on the page)
SMILE_REACTS = ('laugh', 'giggle', 'smile', 'shy', 'cheer')


def _no_grin(b, req, s):
    """she was grinning all the time: a smile at most once in six replies, never from stage 3 (the director scripts those)"""
    s.turns += 1
    smiling = b.react in SMILE_REACTS or (b.expression and b.expression.name in SMILE_FACES)
    if not smiling:
        return
    if req.stage >= 3 or s.turns - s.smile_at < 6:
        if b.react in SMILE_REACTS: b.react = 'none'
        if b.expression and b.expression.name in SMILE_FACES: b.expression = None
        if req.stage >= 3 and b.react == 'wave': b.react = 'none'
    else:
        s.smile_at = s.turns


async def meme_turn(req: TurnReq, s: Session):
    """memecheck: the page found something that looks like a 梗百科 entry and asks whether it's a variant / continuation.
    Logs only timing and the entry id; the player's text is never logged."""
    if not req.cands or not any(m.text for m in req.msgs):
        return {'ok': False, 'why': 'empty'}
    if not s.allow():
        return {'ok': False, 'why': 'budget'}
    t0 = time.time()
    try:
        v, cached = await llm.memecheck(req, timeout=2.2)
    except asyncio.TimeoutError:
        log.info('memecheck timeout')
        return {'ok': False, 'why': 'timeout'}
    except Exception as e:
        log.info('memecheck error %s', type(e).__name__)
        return {'ok': False, 'why': 'error'}
    log.info('memecheck %.2fs cached=%s hit=%s', time.time() - t0, cached, v['id'] if v['meme'] else '-')
    return {'ok': True, **v}


def _as_beat(o, req):
    """compact Say → the Beat the page already understands (face and clip come from react on the page)"""
    return Beat(reply=o.reply, read={'intent': o.intent}, react=o.react, uncanny=o.uncanny, memory=o.memory,
                gaze='camera_glance' if req.key == 'first' else 'monitor',
                viewers=[o.viewer.model_dump()] if o.viewer and llm.at_target(req) == 'llm' else [])


def _at_line(o, req, at):
    """the line of the regular he @'d, or None (27 / a stranger / someone who has gone quiet: the page decides)"""
    if at == 'yehang':
        return {'name': '夜航', 'text': random.choice(['嗯', '嗯', '嗯嗯'])} if '夜航' in req.alive else None
    if at != 'llm' or not isinstance(o, llm.Say) or not o.viewer:
        return None
    t = llm.clean_viewer(o.viewer.text, req)
    return {'name': req.to, 'text': t, 'meme_used': llm.meme_in(t, [o.viewer.meme_used])} if t and len(t) <= 16 else None


def _voice(b, req):
    """code checks on her reply; returns (lines, ok, silent_ok) and settles b.uncanny"""
    # uncanny: only from stage 3, only when the page allows it, only on the topics in UNC_BLOCK
    if b.uncanny != 'none' and not llm.uncanny_allowed(req):
        b.uncanny = 'none'
    lines, ok = llm.clean_her(b.reply, req.last_openers, req, must=req.must or req.kind == 'qbox')
    if b.uncanny == 'echo' and not (ok and llm.echo_ok(lines, llm.newest_player(req))):
        b.uncanny = 'none'
    if b.uncanny == 'none' and ok and lines and llm.uncanny_allowed(req) and llm.echoes(lines, llm.newest_player(req)):
        b.uncanny = 'echo'                       # she repeated him word for word: count it as the one uncanny
    return lines, ok, b.uncanny in ('stare', 'smile_hold', 'pen_stop')     # she may answer with her body only


def _span_of(span, line):
    """the meme part of his line: what the judge copied out if it is really in the line, else the short line itself"""
    line = (line or '').strip()
    span = (span or '').strip()
    if span and (span in line or memelearn.norm(span) in memelearn.norm(line)):
        return span[:16]
    bare = re.sub(r'[\s，。！？!?,.~～…]+$', '', line)
    return bare[:16] if 2 <= len(bare) <= 12 else ''


_Q_RX = re.compile(r'(是谁|谁是|是什么|是啥|叫什么|在哪)[吗呢啊呀？?]*$')


def _meme_more(out, req, s, newest, learned, verdict):
    """梗积累（memelearn.py）：span / is_question for the page's ladder; learn a sure one; start one deep look-up for an unsure one.
    Unsure → 'meme' goes false and the page waits on meme_pending (the room goes quiet, the pen circles the paper)."""
    if learned:
        k, e = learned
        memelearn.hit(k)
        log.info('meme learned-hit')
        return {'meme': True, 'meme_conf': 0.95, 'meme_span': e.get('span') or k, 'is_question': bool(e.get('q')), 'learned': True}
    if not req.evidence or not isinstance(out, llm.Say):
        return {}
    span = _span_of(out.meme_span, newest)
    q = bool(out.is_question or (span and _Q_RX.search(span)))
    conf = verdict.get('meme_conf', 0.0)
    if verdict.get('meme') and conf >= 0.8 and span:
        memelearn.learn(span, out.meme_meaning, q, req.name)
        return {'meme_span': span, 'is_question': q}
    k = memelearn.norm(span or newest)
    disagree = not out.meme and k and sum(1 for e in req.evidence if '梗' in e and k in memelearn.norm(e)) >= 1
    if span and ((out.meme and 0.45 <= conf < 0.8) or disagree):
        tok = memelearn.start_deep(req.sid, newest, span, out.meme_meaning, q, req.name)
        if tok:
            log.info('meme unsure → deep')
            return {'meme': False, 'meme_pending': tok, 'meme_span': span, 'is_question': q}
    return {}


def _harass_step(s, level, newest=''):
    """an advance after an earlier one is no longer mild: the page then runs the offence ladder"""
    if level == 'none':
        return 'none'
    s.harass += 1
    if s.harass >= 2:
        return 'clear'
    # the first advance goes to the ladder only when it is unmistakable; anything vaguer gets her cold line first
    return 'clear' if level == 'clear' and llm.HARASS_HARD.search(newest) else 'mild'



_ORDER_HIT: dict[int, bool] = {}               # 会话记录：这一拍后端判出「他在命令她」


def _rec_turn(req: TurnReq, out):
    """会话记录：后端这一拍生成了什么（她的回复、常驻观众的话、判定），写进这个会话的记录文件"""
    if not isinstance(out, dict):
        return
    d = {'kind': req.kind, 'key': req.key, 'ok': bool(out.get('ok'))}
    for k in ('why', 'harass', 'harass_tag', 'insult', 'insult_conf', 'meme', 'meme_conf', 'meme_used', 'safety', 'intent', 'ms', 'id', 'kind'):
        if k in out and out[k] not in (None, '', False) and k != 'kind':
            d[k] = out[k]
    b = out.get('beat') or {}
    if b.get('reply'):
        d['reply'] = b['reply']
    if b.get('viewers'):
        d['viewers'] = [{'name': v.get('name'), 'text': v.get('text')} for v in b['viewers'] if isinstance(v, dict)]
    for k in ('react', 'uncanny'):
        v = b.get(k) if b else out.get(k)
        if v and v != 'none':
            d[k] = v
    if (b.get('read') or out.get('read') or {}).get('intent'):
        d['intent'] = (b.get('read') or out.get('read'))['intent']
    if out.get('lines'):
        d['lines'] = [l if isinstance(l, str) else {'name': l.get('name'), 'text': l.get('text')} for l in out['lines']]
    if out.get('line'):
        d['line'] = out['line']
    if out.get('at'):
        d['at'] = {'name': out['at'].get('name'), 'text': out['at'].get('text')}
    if _ORDER_HIT.pop(id(req), False):
        d['order'] = True
    sessionlog.srv(req.sid, 'srv:' + req.kind, req.stage or None, **d)


@app.post('/api/turn')
async def turn(req: TurnReq):
    out = await _turn(req)
    try:
        _rec_turn(req, out)
    except Exception as e:
        log.info('sessionlog turn error %s', type(e).__name__)
    return out


async def _turn(req: TurnReq):
    t_req = time.time()
    s = sess(req.sid)
    asyncio.create_task(websearch.warm())        # every request (the page's background calls come every half minute) keeps search warm
    if req.kind in ('crowd', 'callback'):
        return await side_turn(req.kind, req, s)
    if req.kind == 'memecheck':
        return await meme_turn(req, s)
    # pre-pass on the player's newest message
    newest = re.sub(r'[\u200b-\u200f\u2028-\u202f\ufeff]', '', next((m.text for m in reversed(req.msgs) if m.self_), ''))
    if req.kind in ('chat', 'qbox') and not newest.strip() and not (req.question or '').strip():
        return {'ok': False, 'why': 'empty'}
    flag = prepass(newest)
    if flag == 'crisis':
        return {'ok': True, 'safety': True}
    if flag == 'injection':
        return {'ok': True, 'intent': 'injection'}
    if not s.allow():
        return {'ok': False, 'why': 'budget'}
    kind = req.kind
    at = llm.at_target(req) if kind == 'chat' else ''
    if at:
        req.must = False                       # he was talking to someone else: she doesn't have to answer
    # the local 梗百科 didn't match: look his line up (suggestion lists, ≤1.2 s) and let the same call judge meme / not meme.
    # 梗积累 first: a meme she already learned from someone is known at once (no search)
    learned = None
    if kind == 'chat' and req.search and not at and 2 <= len(newest.strip()) <= 30:
        learned = memelearn.find(newest)
    if kind == 'chat' and req.search and not at and not learned and 2 <= len(newest.strip()) <= 30:
        t_s = time.time()
        try:
            req.evidence = await websearch.lookup(newest.strip(), 1.2)
        except Exception:
            req.evidence = []
        log.info('search %.2fs n=%d', time.time() - t_s, len(req.evidence))
    try:
        async with s.lock if kind in ('chat', 'qbox') else _nolock():
            if kind == 'npc':
                shun = bool((req.state or {}).get('shunned'))
                if shun and req.key in ('npc_react', 'npc_welcome'):
                    return {'ok': False, 'why': 'shunned'}          # kicked twice or more: nobody answers him or welcomes him
                out, dt = await llm.run('npc', req, timeout=7.0)
                lines = []
                for l in out.lines:
                    t = llm.clean_viewer(l.text, req)
                    if t and shun and not llm.shun_ok(t, req):
                        continue
                    if t and l.name in req.alive and l.name in ('芝士焗饭', '小满'):
                        l.text = t; lines.append(l)
                gaps = [max(3, min(25, int(g))) for g in (out.gaps or [])] + [8] * 4
                n0, t1 = len(lines), time.time()
                try:
                    keep = await llm.vet(req, lines)
                except Exception:                      # 复查没回来：宁可不发（页面会用写好的池子）
                    keep = []
                gaps = [g for l, g in zip(lines, gaps) if l in keep] + [8] * 4
                lines = keep
                log.info('npc %.2fs n=%d vet=%.2fs kept=%d', dt, n0, time.time() - t1, len(lines))
                for l in lines:
                    l.meme_used = llm.meme_in(l.text, [l.meme_used])
                return {'ok': bool(lines), 'lines': [l.model_dump() for l in lines], 'gaps': gaps[:len(lines)]}
            if kind == 'extra':
                out, dt = await llm.run('extra', req, timeout=9.0)
                lines, _ = llm.clean_her(out.lines[:3], (), req); more = [y for y in (llm.NUM_SPACE.sub('', llm.chat_punct(x)) for x in out.lines[3:]) if y and not llm.bad_line(y) and not llm.odd_line(y, req, req.name)]
                lines = (lines + more)[:16]
                log.info('extra %.2fs n=%d', dt, len(lines))
                return {'ok': len(lines) >= 4, 'lines': lines}
            out, dt = await llm.run('beat', req, timeout=6.0)
    except asyncio.TimeoutError:
        log.info('%s timeout', kind)
        return {'ok': False, 'why': 'timeout'}
    except Exception as e:  # model refused, relay error, bad tool call …
        log.info('%s error %s', kind, type(e).__name__)
        if getattr(e, 'status_code', None) == 400 or type(e).__name__ == 'UnexpectedModelBehavior':
            # the model refused (content filter) or gave nothing usable: never leave the page empty-handed
            hit = llm.profane_hit(newest)
            hz = _harass_step(s, llm.harass_level(req, 'none'), newest) if kind == 'chat' else 'none'
            return {'ok': True, 'why': 'refused', 'beat': Beat(reply=['……'], react='none').model_dump(),
                    'insult': hit, 'insult_conf': 0.9 if hit else 0.0, 'meme': False, 'meme_conf': 0.0, 'harass': hz, 'harass_tag': ''}
        return {'ok': False, 'why': 'error'}

    b = _as_beat(out, req) if isinstance(out, llm.Say) else out
    _no_grin(b, req, s)
    # insult verdict from the same call: the page drops her words and runs the director's offence ladder
    ins = {'insult': bool(out.insult and out.insult_conf >= 0.5), 'insult_conf': round(out.insult_conf, 2)} if isinstance(out, llm.Say) else {'insult': False, 'insult_conf': 0.0}
    if ins['insult']:
        log.info('insult conf=%.2f', ins['insult_conf'])
    at_line = _at_line(out, req, at) if at else None
    verdict = {'meme': bool(out.meme), 'meme_conf': round(out.meme_conf, 2)} if req.evidence and isinstance(out, llm.Say) else {'meme': False, 'meme_conf': 0.0}
    used = out.meme_used.strip() if isinstance(out, llm.Say) else ''
    if req.evidence:
        log.info('web meme=%s conf=%.2f', verdict['meme'], verdict['meme_conf'])
    verdict.update(_meme_more(out, req, s, newest, learned, verdict))
    lines, ok, silent_ok = _voice(b, req)
    # orders and advances: she notices and weighs them, never performs (counted in memory only; nothing logged)
    hz = 'none'
    if isinstance(out, llm.Say) and kind == 'chat':
        hz = _harass_step(s, llm.harass_level(req, out.harass), newest)
        if hz != 'none':
            b.react, b.expression, b.uncanny, b.viewers, b.memory = 'none', None, 'none', [], ''
            lines, ok, silent_ok = llm.harass_fix(lines if ok else [], req), True, False
        elif llm.is_order(req, out.order) and not mogents_router.is_registered_action_request(newest) and _ORDER_HIT.setdefault(id(req), True):
            b.react, b.expression = 'none', None           # her body doesn't move on non-action orders
            if b.uncanny == 'echo': b.uncanny = 'none'      # repeating what he told her to say is obeying, not uncanny
            if b.read and b.read.intent == 'request_gift' and not re.search(r'签|计划|便利贴|单词|打卡|晚安卡|请我喝|点(杯|饮料)', newest):
                b.read.intent = 'share'                     # 「写我的名字」 is not a sticky-note request
            lines, ok = llm.order_fix(lines if ok else [], req), True
    if isinstance(out, llm.Say) and kind in ('chat', 'qbox') and hz == 'none' and ok and lines:
        lines = llm.facts_fix(lines, req)               # game results, his claims, one stance, no memes in tense moments
        lines = llm.scene_fix(lines, req)               # stickers by stage; no jokes right after a scripted run (S4+)
    hzo = {'harass': hz, 'harass_tag': out.harass_tag if hz != 'none' and isinstance(out, llm.Say) else ''}
    must = req.must or kind == 'qbox'
    # one call per turn, no retry: a rejected line falls back to the page's written lines (her body still reacts)
    if not ok or (must and not lines and not silent_ok):
        log.info('%s rejected reply (%s) → fallback', kind, llm.her_why(b.reply, req))
        return {'ok': False, 'why': 'voice', 'read': b.read.model_dump(), 'at': at_line, **verdict, **ins, **hzo, **_react_only(b)}
    b.reply = lines
    if at:                                     # @someone: only the one he addressed answers (the page shows them first)
        b.viewers = []
        b.reply = []                           # @someone else: never hers to answer (user 2026-12-09「我这里艾特的是别人」); 27 belongs to the director
        log.info('chat @%s %.2fs n=%d at=%s', at, dt, len(b.reply), bool(at_line))
        return {'ok': True, 'beat': b.model_dump(), 'ms': int(dt * 1000), 'at': at_line, **ins, **hzo}
    vs = []
    for v in b.viewers:
        t = llm.clean_viewer(v.text, req)
        if t and v.name in req.alive and v.name in ('芝士焗饭', '小满'):
            v.text = t; vs.append(v)
    b.viewers = vs[:2]
    if b.memory and not llm.bad_line(b.memory):
        s.facts = (s.facts + [b.memory])[-8:]
    else:
        b.memory = ''
    if b.gift and (kind != 'gift' or b.gift.type not in llm.VOCAB['gifts']):
        b.gift = None
    if b.gift:
        clean = {}
        for k, v in list((b.gift.params or {}).items())[:6]:
            if isinstance(v, list):
                v = [str(x)[:16] for x in v[:3]]
                if any(llm.bad_line(x) for x in v): b.gift = None; break
            elif isinstance(v, (int, float)):
                v = v
            else:
                v = str(v)[:40]
                if llm.bad_line(v): b.gift = None; break
            clean[str(k)[:12]] = v
        if b.gift: b.gift.params = clean
    log.info('%s %.2fs n=%d react=%s gesture=%s uncanny=%s', kind, dt, len(b.reply), b.react, b.gesture, b.uncanny)
    # the meme she dropped (only if it's really in what she typed): the page treats him repeating it as him memeing
    used = used if len(used) >= 2 and any(used in x for x in b.reply) else ''
    if not used:                               # she forgot to name it: the usual ones, found in what she typed
        used = next((m for m in (llm.meme_in(x) for x in b.reply) if m), '')
    return {'ok': True, 'beat': b.model_dump(), 'ms': int(dt * 1000), 'meme_used': used, **verdict, **ins, **hzo}


class _nolock:
    async def __aenter__(self): return self
    async def __aexit__(self, *a): return False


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


@app.post('/api/name')
async def name(request: Request):
    try:
        body = await request.json()
    except Exception:
        return {'verdict': 'ok'}
    n = re.sub(r'[\u200b-\u200f\u2028-\u202f\ufeff]', '', str(body.get('name', '')))[:16]
    sid = str(body.get('sid', ''))[:48]
    if not n.strip():
        return {'verdict': 'reject', 'category': 'junk', 'confidence': 1.0, 'accepted': False, 'ui_message': '先起个名字吧'}
    try:
        v, enriched = await mogents_router.check_name_for_momo(n, sid=sid)
        log.info('name verdict=%s cat=%s via=mogents', v.verdict, v.category)
        board.note_verdict(n, v)                   # 陪伴榜(board.py): names the model rejects never show on the boards
        return enriched
    except Exception as mg_err:
        log.info('name mogents fallback (%s)', type(mg_err).__name__)
    try:
        v = await llm.check_name(n)
        log.info('name verdict=%s cat=%s', v.verdict, v.category)
        board.note_verdict(n, v)                   # 陪伴榜(board.py): names the model rejects never show on the boards
        return v.model_dump()
    except Exception as e:
        log.info('name error %s', type(e).__name__)
        return {'verdict': 'ok'}


# ---------- 陪伴榜(board.py): numbers and the nickname per random player id; never chat text ----------
@app.post('/api/board/progress')
async def board_progress(req: BoardProgress):
    if not board.allow(req.pid):
        return {'ok': False, 'why': 'rate'}
    return board.progress(req)


@app.get('/api/board')
async def board_get(pid: str = ''):
    pid = pid if board.PID_RE.match(pid or '') else ''
    return JSONResponse(board.boards(pid), headers={'Cache-Control': 'no-store'})


@app.post('/api/board/forget')
async def board_forget(req: BoardForget):
    sessionlog.forget(req.pid)                     # 会话记录(sessionlog.py)：清除本站观看记录 = 聊天记录也删掉（同步删完再回）
    regs.forget(req.pid)                           # 结局 C 的每局状态也删
    mogents_router.forget(req.pid)                 # Mogents 会话与存档点同步清除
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
    mogents_router.forget(req.pid)
    try:
        board.forget(req.pid)
    except Exception:
        pass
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


regs.HARASS = lambda sid: (SESS[sid].harass if sid in SESS else 0)   # 结局 C：骚扰计数扣信任（只读数字）
app.include_router(regs.router)                    # 常驻观众 tick / 送走验证（regs.py）
app.include_router(mogents_router.router)          # Mogents 编排、命名与一语成谶服务 (/api/mogents/*)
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
if (MOTIONS / 'site/orchestration').is_dir():
    app.mount('/motions-orchestration', StaticFiles(directory=MOTIONS / 'site/orchestration'), name='motions-orchestration')
if (MOTIONS / 'site').is_dir():
    app.mount('/motions-site', StaticFiles(directory=MOTIONS / 'site'), name='motions-site')
app.mount('/', StaticFiles(directory=SITE, html=True), name='site')

if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='127.0.0.1', port=int(os.environ.get('WW5_PORT', '8970')), log_level='warning')
