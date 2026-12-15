"""Session logs (owner's decision 2026-12-09: every session recorded in full, kept long term, for review).

One append-only JSONL file per page session: state/sessions/YYYY-MM-DD/<pid>.<sid>.jsonl
- pid: the random player id the page keeps in localStorage (momo:pid, js/board.js); sid: the backend session id (/api/session).
- Lines: {"t": server ms, "k": kind, "sg": stage, "src": "page" | "srv", "d": {...}}; the first line is k="session".
- Never stored: request IPs or headers, user agents, drafts (the page sends only what was sent/confirmed), keys.
- POST /api/forget (and /api/board/forget) deletes every file of a pid. No automatic deletion.
- Nothing here writes player text to the process log; log lines carry counts only.
Review with tools/sessions.py.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import threading
import time
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
STATE_DIR = os.environ.get('MOMO_STATE') or os.path.join(HERE, 'state')
ROOT = os.path.join(STATE_DIR, 'sessions')

PID_RE = re.compile(r'^[A-Za-z0-9_-]{16,40}$')
SID_RE = re.compile(r'^[A-Za-z0-9_-]{8,40}$')
KIND_RE = re.compile(r'^[a-z][A-Za-z0-9:_-]{0,31}$')
DENY = re.compile(r'(draft|input|key$|typing)', re.I)        # never drafts, even if a page bug sends them

MAX_BODY = 96 * 1024          # one POST
MAX_EVENTS = 150              # events per POST
PER_MIN = 40                  # POSTs per session per minute
MAX_POSTS = 4000              # POSTs per session
MAX_FILE = 6 * 1024 * 1024    # bytes per session file
PENDING_CAP = 200             # backend lines kept while the page hasn't said who it is yet
TOMB_S = 6 * 3600             # a forgotten pid is refused this long (late beacons)

log = logging.getLogger('momo')
_lock = threading.Lock()


class _S:
    __slots__ = ('pid', 'sid', 'path', 'size', 'window', 'posts', 'skew')

    def __init__(self, pid, sid, path, size):
        self.pid, self.sid, self.path, self.size = pid, sid, path, size
        self.window, self.posts, self.skew = deque(), 0, 0


BIND: dict[str, _S] = {}                 # sid -> open session
PENDING: dict[str, tuple[float, list]] = {}   # sid -> (born, lines) before the page binds a pid
TOMB: dict[str, float] = {}              # pid -> forgotten at


def now_ms() -> int:
    return int(time.time() * 1000)


# ---------------------------------------------------------------- sanitising
def _clean(v, depth=0):
    if v is None or isinstance(v, bool):
        return v
    if isinstance(v, int):
        return max(-10**12, min(10**13, v))
    if isinstance(v, float):
        return round(v, 3) if math.isfinite(v) else None
    if isinstance(v, str):
        return v[:400]
    if depth >= 3:
        return None
    if isinstance(v, (list, tuple)):
        return [_clean(x, depth + 1) for x in list(v)[:16]]
    if isinstance(v, dict):
        out = {}
        for k, x in list(v.items())[:20]:
            k = str(k)[:24]
            if DENY.search(k):
                continue
            out[k] = _clean(x, depth + 1)
        return out
    return str(v)[:80]


def _line(t, k, sg, src, d):
    rec = {'t': int(t), 'k': k, 'src': src}
    if sg is not None:
        rec['sg'] = sg
    if d:
        rec['d'] = d
    return json.dumps(rec, ensure_ascii=False, separators=(',', ':'))


# ---------------------------------------------------------------- files
def _day_dirs():
    try:
        return sorted((e.path for e in os.scandir(ROOT) if e.is_dir() and re.fullmatch(r'\d{4}-\d{2}-\d{2}', e.name)), reverse=True)
    except FileNotFoundError:
        return []


def _find(pid, sid):
    name = f'{pid}.{sid}.jsonl'
    for d in _day_dirs()[:3]:                   # a server restart mid-session: keep writing to the same file
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    return None


def _append(s: _S, lines: list[str]):
    """One os.write per batch on an O_APPEND fd, under a lock: lines never interleave or tear."""
    if not lines:
        return 0
    data = ('\n'.join(lines) + '\n').encode('utf-8')
    if s.size + len(data) > MAX_FILE:
        return 0
    with _lock:
        fd = os.open(s.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
        try:
            os.write(fd, data)
        finally:
            os.close(fd)
    s.size += len(data)
    return len(lines)


def _bind(pid, sid, dev=None):
    s = BIND.get(sid)
    if s:
        return s if s.pid == pid else None       # one session id belongs to one player
    if pid in TOMB and time.time() - TOMB[pid] < TOMB_S:
        return None
    path = _find(pid, sid)
    if path:
        s = BIND[sid] = _S(pid, sid, path, os.path.getsize(path))
    else:
        day = time.strftime('%Y-%m-%d')
        os.makedirs(os.path.join(ROOT, day), exist_ok=True)
        path = os.path.join(ROOT, day, f'{pid}.{sid}.jsonl')
        s = BIND[sid] = _S(pid, sid, path, 0)
        _append(s, [_line(now_ms(), 'session', None, 'srv', {'pid': pid, 'sid': sid, 'dev': _clean(dev) if dev else None})])
    pend = PENDING.pop(sid, None)
    if pend:
        _append(s, pend[1])
    if len(BIND) > 5000:                          # forget the oldest bindings (files stay; a late post re-finds them)
        for k in list(BIND)[:1000]:
            BIND.pop(k, None)
    return s


def _allow(s: _S):
    t = time.time()
    while s.window and t - s.window[0] > 60:
        s.window.popleft()
    if s.posts >= MAX_POSTS or len(s.window) >= PER_MIN:
        return False
    s.window.append(t); s.posts += 1
    return True


# ---------------------------------------------------------------- page side: POST /api/log
def page_batch(raw: bytes):
    """{pid, sid, now (page ms), dev?, ev: [{t, k, sg?, d?}]} → {'ok': bool, 'n': written}"""
    if not raw or len(raw) > MAX_BODY:
        return {'ok': False, 'why': 'size'}
    try:
        body = json.loads(raw.decode('utf-8'))
    except Exception:
        return {'ok': False, 'why': 'json'}
    if not isinstance(body, dict):
        return {'ok': False, 'why': 'shape'}
    pid, sid, evs = str(body.get('pid') or ''), str(body.get('sid') or ''), body.get('ev')
    if not PID_RE.match(pid) or not SID_RE.match(sid) or not isinstance(evs, list):
        return {'ok': False, 'why': 'shape'}
    dev = body.get('dev') if isinstance(body.get('dev'), dict) else None
    try:
        s = _bind(pid, sid, dev)
    except OSError as e:
        log.info('sessionlog bind error %s', type(e).__name__)
        return {'ok': False, 'why': 'io'}
    if not s:
        return {'ok': False, 'why': 'forgotten'}
    if not _allow(s):
        return {'ok': False, 'why': 'rate'}
    srv = now_ms()
    try:
        pnow = int(body.get('now'))
        s.skew = srv - pnow if abs(srv - pnow) < 30 * 86400 * 1000 else 0   # page clock → server clock
    except Exception:
        pass
    lines = []
    for e in evs[:MAX_EVENTS]:
        if not isinstance(e, dict):
            continue
        k = str(e.get('k') or '')
        if not KIND_RE.match(k) or DENY.search(k) or k == 'session':
            continue
        try:
            t = int(e.get('t')) + s.skew
        except Exception:
            t = srv
        if not srv - 6 * 3600 * 1000 < t <= srv + 1000:     # a page clock gone wrong: use the arrival time
            t = srv
        sg = e.get('sg')
        sg = sg if isinstance(sg, int) and 0 <= sg <= 9 else None
        d = _clean(e.get('d')) if isinstance(e.get('d'), dict) else None
        lines.append(_line(t, k, sg, 'page', d))
    try:
        n = _append(s, lines)
    except OSError as e:
        log.info('sessionlog write error %s', type(e).__name__)
        return {'ok': False, 'why': 'io'}
    return {'ok': True, 'n': n}


# ---------------------------------------------------------------- backend side
def srv(sid: str, k: str, sg=None, **d):
    """What the backend generated (her replies, regulars' lines, verdicts). Never raises."""
    try:
        if not SID_RE.match(sid or ''):
            return
        line = _line(now_ms(), k, sg, 'srv', _clean(d))
        s = BIND.get(sid)
        if s:
            _append(s, [line])
            return
        born, buf = PENDING.get(sid) or (time.time(), [])
        if len(buf) < PENDING_CAP:
            buf.append(line)
        PENDING[sid] = (born, buf)
        if len(PENDING) > 2000:
            cut = time.time() - 3600
            for key in [key for key, (b, _) in PENDING.items() if b < cut]:
                PENDING.pop(key, None)
    except Exception as e:
        log.info('sessionlog srv error %s', type(e).__name__)


# ---------------------------------------------------------------- forget
def forget(pid: str) -> int:
    """Delete every session file of this player, synchronously. Returns the number of files removed."""
    if not PID_RE.match(pid or ''):
        return 0
    TOMB[pid] = time.time()
    for t in [k for k, v in TOMB.items() if time.time() - v > TOMB_S]:
        TOMB.pop(t, None)
    for sid in [k for k, s in BIND.items() if s.pid == pid]:
        BIND.pop(sid, None); PENDING.pop(sid, None)
    n = 0
    pre = pid + '.'
    with _lock:
        for d in _day_dirs():
            try:
                for e in os.scandir(d):
                    if e.name.startswith(pre) and e.name.endswith('.jsonl'):
                        try:
                            os.remove(e.path); n += 1
                        except OSError:
                            pass
            except OSError:
                pass
    log.info('sessionlog forget files=%d', n)
    return n
