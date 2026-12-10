"""梗积累：她从玩家那里学会的梗（docs/v5-lore.md §8「戏言成谶 / 学舌」）。

存什么：只有梗本身。每条 = 规范化后的词（key）、写出来的样子（span）、意思（≤20 字）、是不是问句、第一次见到的日期、命中次数。
不存：玩家整句话、名字、pid、sid、时间戳以外的任何东西。文件在 WW5_STATE/memes_learned.json（原子写）。
- learn(span, meaning, q, name)：turn 调用判成梗（conf ≥ 0.8）或深查确认以后记一条；已有就 hits+1。
- public()：给页面的列表（只有 key / span / q），页面本地匹配，下次立刻认出来。
- 深查（websearch.deep）：判定拿不准时异步跑一次；每个会话最多 2 次，全站每天最多 WW5_MEME_DEEP_DAY 次（默认 200）。
- promote(key)：管理面板把一条收进 v5/site/data/memes.json（原子写，先备份到 WW5_STATE/backups/）。
进程日志只记数字和种类，不记词本身。
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import secrets
import shutil
import tempfile
import time

import websearch

log = logging.getLogger('ww5')
HERE = os.path.dirname(os.path.abspath(__file__))
STATE_DIR = os.environ.get('WW5_STATE') or os.path.join(HERE, 'state')
PATH = os.path.join(STATE_DIR, 'memes_learned.json')
BACKUPS = os.path.join(STATE_DIR, 'backups')
SITE_MEMES = os.path.abspath(os.path.join(HERE, '..', 'site', 'data', 'memes.json'))     # 源站（不是 8931 的快照）
NEG_PATH = os.path.abspath(os.path.join(HERE, '..', 'site', 'data', 'meme_negatives.json'))
CAP = 2000
DEEP_PER_SESSION = 2
DEEP_DAY = int(os.environ.get('WW5_MEME_DEEP_DAY', '200'))

L: dict[str, dict] = {}
_loaded = False
_dirty = False


def norm(s: str) -> str:
    """和 js/memes.js 的 norm 同一套：NFKC、小写、去空格标点、嘛么→吗 地得→的 喽→咯"""
    import unicodedata
    s = unicodedata.normalize('NFKC', str(s or '')).lower()
    s = re.sub(r'[​-‏⁠﻿]', '', s)
    s = ''.join(c for c in s if not (unicodedata.category(c).startswith(('P', 'S', 'Z')) or c.isspace()))
    return s.translate(str.maketrans({'嘛': '吗', '么': '吗', '地': '的', '得': '的', '喽': '咯'}))


def _load():
    global _loaded, L
    if _loaded:
        return
    _loaded = True
    try:
        with open(PATH, encoding='utf-8') as f:
            d = json.load(f)
        L = {k: v for k, v in (d.get('items') or {}).items() if isinstance(v, dict)}
    except FileNotFoundError:
        L = {}
    except Exception as e:
        log.info('memelearn load error %s', type(e).__name__)
        L = {}


def _write_json(path, data):
    d = os.path.dirname(path)
    os.makedirs(d, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=d, suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
        os.replace(tmp, path)
    except Exception:
        try: os.remove(tmp)
        except OSError: pass
        raise


def flush():
    global _dirty
    if not _dirty:
        return
    try:
        _write_json(PATH, {'v': 1, 'items': L})
        _dirty = False
    except Exception as e:
        log.info('memelearn save error %s', type(e).__name__)


async def flusher():
    while True:
        await asyncio.sleep(15)
        flush()


# ---------------------------------------------------------------- what may be learned
_NEG: list[str] = []


def _negatives():
    global _NEG
    if not _NEG:
        try:
            with open(NEG_PATH, encoding='utf-8') as f:
                _NEG = [norm(x) for x in json.load(f) if isinstance(x, str)]
        except Exception:
            _NEG = ['']
    return _NEG


# 自习直播间里天天说的词：判错了也不学
EVERYDAY = re.compile(r'^(在吗|我在|你好|好的|晚安|早安|哈+|嗯+|好困|下雨了|打雷了|外卖|考研|写题|刷题|宿舍|室友|图书馆|作业|期末|高数|线代)$')
BAD = re.compile(r'\d{4,}|https?|www|@|[a-z0-9._%+-]+@|微信|qq号|电话|手机号|身份证|地址')


def learnable(span: str, name: str = '') -> bool:
    s = (span or '').strip()
    k = norm(s)
    if not (2 <= len(k) <= 12) or not s or len(s) > 16:
        return False
    if BAD.search(s.lower()) or EVERYDAY.match(k):
        return False
    if name and norm(name) and norm(name) in k:
        return False                                  # 带着他的名字：那是他，不是梗
    if not re.search(r'[一-鿿]', k) and len(k) < 4:
        return False
    # 2 个字的只按整句认；3 个字以上按包含认，不许包含在正常话（meme_negatives.json）里
    if len(k) >= 3 and any(k in n for n in _negatives() if n):
        return False
    try:
        import llm
        if llm.profane_hit(s):
            return False
    except Exception:
        pass
    return True


def learn(span: str, meaning: str = '', q: bool = False, name: str = '') -> bool:
    global _dirty
    _load()
    if not learnable(span, name):
        return False
    k = norm(span)
    e = L.get(k)
    if e:
        e['hits'] = int(e.get('hits', 1)) + 1
    else:
        if len(L) >= CAP:
            for old in sorted(L, key=lambda x: (L[x].get('hits', 1), L[x].get('first', '')))[:100]:
                L.pop(old, None)
        L[k] = {'span': span.strip()[:16], 'meaning': re.sub(r'\s+', ' ', meaning or '').strip()[:20], 'q': bool(q),
                'first': time.strftime('%Y-%m-%d'), 'hits': 1}
    _dirty = True
    log.info('memelearn learn new=%s n=%d', not e, len(L))
    return True


def hit(key: str) -> bool:
    global _dirty
    _load()
    e = L.get(norm(key))
    if not e:
        return False
    e['hits'] = int(e.get('hits', 1)) + 1
    _dirty = True
    return True


def find(text: str):
    """服务器这边也先查一遍（整句或包含），对上了就不用上网"""
    _load()
    n = norm(text)
    if not n:
        return None
    if n in L:
        return n, L[n]
    for k, e in L.items():
        if len(k) >= 3 and k in n:
            return k, e
    return None


def public(limit=400):
    _load()
    items = sorted(L.items(), key=lambda kv: (-int(kv[1].get('hits', 1)), kv[1].get('first', '')))[:limit]
    return [{'k': k, 's': e.get('span') or k, 'q': bool(e.get('q'))} for k, e in items if not e.get('hidden')]


def admin_list():
    _load()
    rows = [{'key': k, **e} for k, e in L.items()]
    rows.sort(key=lambda r: (-int(r.get('hits', 1)), r.get('first', '')))
    return rows


# ---------------------------------------------------------------- deep look-up, async
DEEP_N: dict[str, int] = {}             # sid -> 本会话深查了几次（内存）
DEEP_DAYS: dict[str, int] = {}          # 日期 -> 全站次数（内存）
PENDING: dict[str, dict] = {}           # token -> {sid, fut, t}
STATS = {'deep': 0, 'deep_meme': 0, 'deep_ms': 0}


def deep_allowed(sid: str) -> bool:
    day = time.strftime('%Y-%m-%d')
    return DEEP_N.get(sid, 0) < DEEP_PER_SESSION and DEEP_DAYS.get(day, 0) < DEEP_DAY


def start_deep(sid: str, line: str, span: str, meaning: str, q: bool, name: str = '') -> str:
    """开一次深查（不等它）。返回 token；页面拿 token 来等结果。超过上限返回 ''"""
    if not deep_allowed(sid):
        return ''
    day = time.strftime('%Y-%m-%d')
    DEEP_N[sid] = DEEP_N.get(sid, 0) + 1
    DEEP_DAYS[day] = DEEP_DAYS.get(day, 0) + 1
    for d in [d for d in DEEP_DAYS if d != day]:
        DEEP_DAYS.pop(d, None)
    if len(DEEP_N) > 5000:
        DEEP_N.clear()
    tok = secrets.token_urlsafe(9)
    probe = (span or line).strip()[:30]

    async def run():
        t0 = time.time()
        try:
            n = await websearch.deep(probe, 4.5)
        except Exception:
            n = -1
        ms = int((time.time() - t0) * 1000)
        STATS['deep'] += 1; STATS['deep_ms'] += ms
        meme = n >= 2
        if meme:
            STATS['deep_meme'] += 1
            learn(span or line, meaning, q, name)
        log.info('memelearn deep %.2fs n=%d meme=%s', ms / 1000, n, meme)
        return {'meme': meme, 'span': span or line.strip()[:16], 'q': bool(q), 'ms': ms}

    PENDING[tok] = {'sid': sid, 'fut': asyncio.ensure_future(run()), 't': time.time()}
    for k in [k for k, v in PENDING.items() if time.time() - v['t'] > 120]:
        PENDING.pop(k, None)
    return tok


async def wait(tok: str, sid: str, timeout: float = 6.0):
    p = PENDING.get(tok or '')
    if not p or p['sid'] != sid:
        return {'ok': False, 'why': 'unknown'}
    try:
        v = await asyncio.wait_for(asyncio.shield(p['fut']), timeout=timeout)
    except asyncio.TimeoutError:
        return {'ok': True, 'done': False}
    PENDING.pop(tok, None)
    return {'ok': True, 'done': True, **v}


# ---------------------------------------------------------------- admin: promote into the 梗百科
def promote(key: str) -> dict:
    """收进 v5/site/data/memes.json：先备份，再原子写。同一个词已经在梗百科里就不重复收。"""
    global _dirty
    _load()
    k = norm(key)
    e = L.get(k)
    if not e:
        return {'ok': False, 'why': 'missing'}
    with open(SITE_MEMES, encoding='utf-8') as f:
        data = json.load(f)
    ents = data.get('entries') or []
    for x in ents:
        keys = [norm(w) for w in (x.get('exact') or []) + (x.get('contains') or [])]
        if k in keys:
            e['promoted'] = x.get('id'); _dirty = True; flush()
            return {'ok': True, 'id': x.get('id'), 'already': True}
    os.makedirs(BACKUPS, exist_ok=True)
    bak = os.path.join(BACKUPS, 'memes.json.' + time.strftime('%Y%m%d-%H%M%S'))
    shutil.copy2(SITE_MEMES, bak)
    eid = 'learned_' + re.sub(r'[^0-9a-f]', '', k.encode('utf-8').hex())[:12]
    span = e.get('span') or k
    ent = {'id': eid, 'name': span, 'kind': 'meme', 'since': (e.get('first') or '')[:7], 'lit': True,
           ('exact' if len(k) <= 2 else 'contains'): [span],
           'jab': [], 'note': ((e.get('meaning') or '') + '（她学会的梗，管理面板收录）')[:80], 'samples': [span]}
    if e.get('q'):
        ent['q'] = True
    ents.append(ent)
    data['entries'] = ents
    _write_json(SITE_MEMES, data)
    e['promoted'] = eid; _dirty = True; flush()
    log.info('memelearn promoted n=%d', len(ents))
    return {'ok': True, 'id': eid, 'backup': os.path.basename(bak)}


def hide(key: str, on: bool = True) -> dict:
    """管理面板：不给页面用（判错了的）。记录留着，命中次数照算"""
    global _dirty
    _load()
    e = L.get(norm(key))
    if not e:
        return {'ok': False, 'why': 'missing'}
    e['hidden'] = bool(on); _dirty = True; flush()
    return {'ok': True}
