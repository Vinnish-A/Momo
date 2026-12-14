"""陪伴榜 / 自习室公示 / 结局榜 (user-approved 2026-12-09).

Per player id only: nickname, watch minutes, furthest stage, ending, kick count, cocoa, first/last seen.
Never any chat text. Stored in v5/server/state/board.json (atomic replace), capped at CAP most recent players.
Names that fail the filter are stored as '' and never shown to anyone.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import tempfile
import time
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
STATE_DIR = os.environ.get('WW5_STATE') or os.path.join(HERE, 'state')
PATH = os.path.join(STATE_DIR, 'board.json')
SITE_DATA = os.path.join(HERE, '..', 'site', 'data')
CAP = int(os.environ.get('WW5_BOARD_CAP', '5000'))
TITLE = '赤石英雄'   # 图鉴称号 (schemas.BOARD_TITLE); stored as 't': 1

log = logging.getLogger('ww5')
PID_RE = re.compile(r'^[A-Za-z0-9_-]{16,40}$')

# ---------------------------------------------------------------- name filter
# Same lists the nickname dialog uses (site/data/name-rules.json via js/nickname.js), ported, plus what only matters
# once a name is shown to other people: contact details, links, and the cast.
_ZW = re.compile('[​-‏⁠﻿]')
LEET = str.maketrans({'0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's'})
ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz',
        'qazwsxedcrfvtgbyhnujmikolp', '1qaz2wsx3edc4rfv5tgb', '147258369', '159357', '0987654321']
ROWS_ALL = ROWS + [r[::-1] for r in ROWS]
INTERJ = re.compile(r'^[哈嘿呵嘻啊嗯哦呀噢额呃嘤]+$')
CAST_EXTRA = ('寞寞', 'momo', '雾雾', 'wuwu', '小满', '夜航', '27', '芝士焗饭', '小林', '在吗', '主播', '房管', '管理员', '系统', '官方')
URLISH = re.compile(r'(https?:|www\.|\.(com|cn|net|org|top|xyz|io|me|cc|vip|club|site|link)\b|[a-z0-9._%+-]+@[a-z0-9.-]+|<|>|qq群|vx|v信|微信|wechat|加我|私聊|tg@)', re.I)


def norm(s: str) -> str:
    s = _ZW.sub('', unicodedata.normalize('NFKC', str(s or '')).lower())
    return ''.join(ch for ch in s if not (ch.isspace() or unicodedata.category(ch)[0] in 'PS'))


def _load(name, default):
    try:
        with open(os.path.join(SITE_DATA, name), encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def _compile():
    rules = _load('name-rules.json', {'lists': {}, 'cast': {}})
    L = rules.get('lists', {})
    C = {}
    for k in ('profanity', 'sexual', 'hate_violence', 'political', 'impersonation', 'joke', 'meme'):
        d = L.get(k, {})
        C[k] = ([norm(x) for x in d.get('contains', []) if norm(x)], {norm(x) for x in d.get('exact', []) if norm(x)})
    han = lambda n: len(re.findall(r'[一-鿿]', n))
    latin = lambda n: bool(re.fullmatch(r'[a-z0-9]+', n))
    for k in ('celebrity', 'fictional', 'vtuber', 'ai'):
        names = [norm(x) for x in L.get(k, {}).get('names', []) if norm(x)]
        C[k] = ([n for n in names if han(n) >= 3 or (latin(n) and len(n) >= 6)], set(names))
    C['placeholder'] = ([], {norm(x) for x in L.get('placeholder', {}).get('exact', [])})
    cast = rules.get('cast', {})
    C['cast'] = {norm(x) for g in ('host', 'viewers', 'zaima') for x in cast.get(g, [])} | {norm(x) for x in CAST_EXTRA}
    C['cast_in'] = [n for n in (norm(x) for x in list(cast.get('host', [])) + list(cast.get('zaima', [])) + ['寞寞', '雾雾', '在吗']) if len(n) >= 2]
    prof = _load('profanity.json', {})
    C['prof'] = [w.lower() for g in prof.get('groups', []) if g.get('category') != 'mild' for w in g.get('words', []) if len(w) >= 2]
    C['prof_not'] = list(prof.get('not', []))
    C['max'] = int(rules.get('maxLen', 12))
    return C


C = _compile()
ORDER = ('profanity', 'sexual', 'hate_violence', 'political', 'impersonation', 'meme', 'celebrity', 'fictional', 'vtuber', 'ai', 'placeholder', 'joke')


def _hit(lst, n):
    contains, exact = lst
    return n in exact or any(w in n for w in contains)


def _junk(n):
    latin = bool(re.fullmatch(r'[a-z0-9]+', n))
    if re.fullmatch(r'\d+', n): return 'digits'
    if latin and len(n) < 2: return 'short'
    if re.search(r'(.)\1\1', n): return 'repeat'
    if re.fullmatch(r'(.{1,2})\1{2,}', n): return 'pattern'
    if INTERJ.fullmatch(n): return 'interjection'
    if latin:
        if len(n) >= 3 and any(n in r for r in ROWS_ALL): return 'keyboard'
        if any(n.find(r[i:i + 5]) >= 0 for r in ROWS_ALL for i in range(len(r) - 4)): return 'keyboard'
        if len(n) >= 5 and not re.search('[aeiouy]', n): return 'novowel'
    return None


def name_ok(raw: str):
    """(ok, why). Anything doubtful is rejected: these names are shown to strangers."""
    raw = str(raw or '').strip()
    if not raw: return False, 'empty'
    if len(raw) > C['max']: return False, 'too_long'
    if URLISH.search(raw): return False, 'contact'
    if re.search(r'[\U0001F000-\U0001FAFF☀-➿]', raw) or any(unicodedata.category(ch) in ('Cc', 'Cf', 'Co') for ch in raw):
        return False, 'symbols'
    n = norm(raw)
    if not n: return False, 'symbols'
    digits = re.sub(r'\D', '', unicodedata.normalize('NFKC', raw))
    if len(digits) >= 6: return False, 'contact'                     # phone, QQ, ID numbers (11-digit phones, 18-digit IDs …)
    if re.search(r'\d{3,}[\s-]\d{3,}', raw): return False, 'contact'
    if n in C['cast']: return False, 'cast'
    if any(w in n for w in C['cast_in']): return False, 'cast'
    if re.search(r'[?？]', raw) or re.search(r'(吗|呢|么|嘛)$', n): return False, 'sentence'
    forms = [n, n.translate(LEET)] if re.fullmatch(r'[a-z0-9]+', n) else [n]
    for k in ORDER:
        for f in forms:
            if _hit(C[k], f): return False, k
    t = raw.lower()
    for w in C['prof_not']: t = t.replace(w, '')
    if any(w in t for w in C['prof']): return False, 'profanity'
    j = _junk(n)
    if j: return False, 'junk'
    if VERDICT.get(n) is True: return False, 'model'
    return True, ''


# the model's verdicts from /api/name (memory only): True = rejected
VERDICT: dict[str, bool] = {}
_checker = None


def note_verdict(name, v):
    try:
        rej = getattr(v, 'verdict', 'ok') == 'reject' and float(getattr(v, 'confidence', 0)) >= 0.7
        VERDICT[norm(name)] = rej
        while len(VERDICT) > 4000: VERDICT.pop(next(iter(VERDICT)))
    except Exception:
        pass


def set_checker(fn):
    global _checker
    _checker = fn


# ---------------------------------------------------------------- storage
P: dict[str, dict] = {}
_dirty = False
_lock = asyncio.Lock()


def load():
    global P
    try:
        with open(PATH, encoding='utf-8') as f:
            d = json.load(f)
        P = {k: v for k, v in (d.get('players') or {}).items() if PID_RE.match(k) and isinstance(v, dict)}
    except FileNotFoundError:
        P = {}
    except Exception as e:
        log.info('board load error %s', type(e).__name__)
        P = {}
    for v in P.values():                 # names that the current filter rejects are hidden again
        if v.get('n') and not name_ok(v['n'])[0]: v['n'] = ''
        if v.get('kn') and not name_ok(v['kn'])[0]: v['kn'] = ''


def _trim():
    if len(P) > CAP:
        for k in sorted(P, key=lambda k: P[k].get('l', 0))[:len(P) - CAP]:
            P.pop(k, None)


def flush():
    global _dirty
    if not _dirty: return
    _trim()
    os.makedirs(STATE_DIR, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=STATE_DIR, prefix='.board.', suffix='.tmp')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump({'v': 1, 'players': P}, f, ensure_ascii=False, separators=(',', ':'))
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp, PATH)
        _dirty = False
    except Exception as e:
        log.info('board write error %s', type(e).__name__)
        try: os.unlink(tmp)
        except Exception: pass


async def flusher():
    while True:
        await asyncio.sleep(4)
        try: flush()
        except Exception: pass


# ---------------------------------------------------------------- rate limit (per id + whole board)
_seen: dict[str, list] = {}
_global: list = []
PER_ID_MIN = 10           # requests a minute per player
GLOBAL_MIN = 900


def allow(pid):
    now = time.time()
    while _global and now - _global[0] > 60: _global.pop(0)
    w = [t for t in _seen.get(pid, []) if now - t < 60]
    if len(w) >= PER_ID_MIN or len(_global) >= GLOBAL_MIN:
        _seen[pid] = w
        return False
    w.append(now); _seen[pid] = w; _global.append(now)
    if len(_seen) > 20000:
        for k in list(_seen)[:5000]: _seen.pop(k, None)
    return True


async def _model_check(pid, name):
    if not _checker: return
    try:
        v = await _checker(name)
        note_verdict(name, v)
        if VERDICT.get(norm(name)) and P.get(pid, {}).get('n') == name:
            global _dirty
            P[pid]['n'] = ''; _dirty = True
    except Exception:
        pass


def progress(req):
    """req: schemas.BoardProgress. Watch minutes and cocoa are deltas the server caps by elapsed time; the rest only goes up."""
    global _dirty
    now = time.time()
    p = P.get(req.pid)
    if not p:
        p = P[req.pid] = {'n': '', 'm': 0.0, 's': 0, 'e': '', 'k': 0, 'kn': '', 'ka': 0, 'c': 0, 'f': int(now), 'l': int(now), 'r': 0}
    last = p.get('r') or 0
    cap = 15.0 if not last else min(15.0, (now - last) / 60.0 + 0.5)
    p['m'] = round(p.get('m', 0) + max(0.0, min(req.watch_add, cap)), 2)
    p['r'] = now
    p['s'] = max(p.get('s', 0), req.stage)
    if req.ending == 'OMEGA':
        p['e'] = 'OMEGA'
    elif req.ending == 'C' and _c_ok(req.pid) and p.get('e') != 'OMEGA':
        p['e'] = 'C'                              # 结局 C（隐藏）：后端判过的那一局才算；最稀有，认了就不变
    elif req.ending in ('A', 'B') and p.get('e') not in ('B', 'C', 'OMEGA'):
        p['e'] = req.ending                       # B is the rarer one; once reached it stays
    if req.cocoa_add:
        p['c'] = min(p.get('c', 0) + req.cocoa_add, int(p['m'] / 2) + 3)
    if req.name:
        ok, why = name_ok(req.name)
        if ok:
            if p.get('n') != req.name:
                p['n'] = req.name
                if norm(req.name) not in VERDICT:
                    try: asyncio.get_running_loop().create_task(_model_check(req.pid, req.name))
                    except RuntimeError: pass
        else:
            p['n'] = ''
    if req.kicks > p.get('k', 0):
        p['k'] = req.kicks; p['ka'] = int(now)
        p['kn'] = p.get('n', '') or p.get('kn', '')
    elif req.ev == 'kick' and p.get('n'):
        p['kn'] = p['n']
    if req.bujing > p.get('bj', 0):               # 不敬：只有次数（自习室公示上显示），说了什么从来不记
        p['bj'] = req.bujing; p['bja'] = int(now)
    if req.avatar: p['av'] = req.avatar
    if req.title is not None:                     # 图鉴称号 (schemas.BoardProgress only lets the exact title through)
        if req.title: p['t'] = 1
        else: p.pop('t', None)
    p['l'] = int(now)
    _dirty = True
    return {'ok': True}


def _c_ok(pid):
    try:
        import regs
        return any(r.get('done') == 'C' for r in (regs._load(pid) or {}).values())
    except Exception:
        return False


def forget(pid):
    global _dirty
    if P.pop(pid, None) is not None:
        _dirty = True
        flush()
    _seen.pop(pid, None)
    return {'ok': True}


# ---------------------------------------------------------------- boards
def score(p):
    return round(p.get('m', 0)) + 10 * p.get('c', 0) + (240 if p.get('e') else 0)


def level(sc):
    return max(1, min(20, int((sc / 8) ** 0.5) + 1))


# fictional names so a fresh board is never empty (real names push them down as they accumulate)
# (not the kick-lore pool in beats.json: those are the ones the room watched being 移出)
SEED = [('糖醋排骨', 214, 3, 0, ''), ('早八人', 186, 4, 0, ''), ('考研的猫', 131, 1, 0, ''), ('林间小鹿', 97, 2, 0, ''),
        ('一颗西柚', 76, 0, 0, ''), ('草莓牛奶', 58, 1, 0, ''), ('北岛', 41, 0, 0, ''), ('不吃香菜的', 33, 0, 1, ''),
        ('夜猫子0322', 25, 0, 0, ''), ('吃瓜第一线', 12, 0, 1, ''), ('慢慢来', 9, 0, 0, ''), ('周末补觉', 6, 0, 0, '')]
SEED_KICK_AGE = {'不吃香菜的': 3 * 86400 + 4000, '吃瓜第一线': 11 * 86400 + 900}


def _rows():
    real = [(k, v) for k, v in P.items() if v.get('n')]
    rows = [{'id': k, 'name': v['n'], 'av': v.get('av', ''), 'sc': score(v), 'm': round(v.get('m', 0)), 'e': v.get('e', ''), 'k': v.get('k', 0), 't': bool(v.get('t')), 'seed': False} for k, v in real]
    names = {r['name'] for r in rows}
    n_seed = max(0, len(SEED) - len(rows))          # each real player pushes one seed off
    for nm, m, c, k, e in SEED[:n_seed]:
        if nm in names: continue
        rows.append({'id': '', 'name': nm, 'av': '', 'sc': m + 10 * c, 'm': m, 'e': e, 'k': k, 'seed': True})
    rows.sort(key=lambda r: (-r['sc'], r['name']))
    return rows


def boards(pid='', top=20):
    rows = _rows()
    out, me = [], None
    for i, r in enumerate(rows):
        item = {'rank': i + 2, 'name': r['name'], 'av': r['av'], 'lv': level(r['sc']), 'min': r['m'], 'grad': r['e'] in ('A', 'C'), 'kicked': r['k'] > 0}
        if r.get('t'): item['title'] = TITLE
        if i < top: out.append(item)
        if pid and r['id'] == pid: me = dict(item)
    mine = P.get(pid) if pid else None
    if mine and not me:                              # hidden name: still tell him where he stands
        sc = score(mine)
        me = {'rank': 2 + sum(1 for r in rows if r['sc'] > sc), 'name': mine.get('n', ''), 'av': mine.get('av', ''), 'lv': level(sc), 'min': round(mine.get('m', 0)),
              'grad': mine.get('e') in ('A', 'C'), 'kicked': mine.get('k', 0) > 0}
        if mine.get('t'): me['title'] = TITLE
    now = time.time()
    notice = [{'name': v.get('kn') or v.get('n'), 'times': v.get('k', 0), 'bj': v.get('bj', 0), 'at': max(v.get('ka', 0), v.get('bja', 0))}
              for v in P.values() if (v.get('k') or v.get('bj')) and (v.get('kn') or v.get('n'))]
    names = {x['name'] for x in notice}
    for nm, *_r in SEED:
        if nm in SEED_KICK_AGE and nm not in names:
            notice.append({'name': nm, 'times': 1, 'at': int(now - SEED_KICK_AGE[nm])})
    notice.sort(key=lambda x: -x['at'])
    ends = [{'name': v['n'], 'e': v['e'], 'at': v.get('l', 0)} for v in P.values() if v.get('n') and v.get('e')]
    ends.sort(key=lambda x: -x['at'])
    # pools for the piece itself (never his own name; the page also drops names that appear in his chat)
    own = mine.get('n', '') if mine else ''
    recent = sorted((v for k, v in P.items() if k != pid and v.get('n') and v['n'] != own), key=lambda v: -v.get('l', 0))
    pool = [v['n'] for v in recent][:80]
    kicked = [v.get('kn') or v['n'] for v in sorted((v for v in recent if v.get('k')), key=lambda v: -v.get('ka', 0))][:20]
    kicked = [n for n in kicked if n and n != own]
    return {'ok': True, 'main': out, 'me': me, 'notice': notice[:40], 'endings': [{'name': x['name'], 'e': 'A' if x['e'] == 'A' else 'x' if x['e'] == 'C' else '?'} for x in ends[:20]],
            'names': pool, 'kicked': kicked, 'total': len(rows) + 1}
