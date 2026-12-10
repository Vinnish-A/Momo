"""Owner's admin panel: per-day LLM tokens / prompt-cache rate (usage.py), players (board.py) and sessions (sessionlog.py,
parsed with tools/sessions.py). Read-only, with one exception: 「她学会的梗」 (memelearn.py) can promote an entry into
v5/site/data/memes.json or hide it (logged in + X-WW-Admin header; memes.json is backed up first and written atomically).

Login over plain http without sending the password (challenge-response):
  GET  /api/admin/challenge -> {salt, iters, nonce}   nonce: random, single use, 2 min
  browser: K = PBKDF2-HMAC-SHA256(password, salt, iters, 32); proof = hex HMAC-SHA256(K, nonce + ':' + user)
  POST /api/admin/login {user, nonce, proof}         server: hmac.compare_digest against the stored key
Credentials: tools/_keys.load_admin() -> {user, salt (b64), iters, key (b64)}; no plaintext anywhere.
Session: random token in an HttpOnly, SameSite=Strict, Path=/api/admin cookie, 12 h, kept in memory only (sha256 of it).
Lockout: 5 failed logins -> login locked 15 min, globally (the proxy hides IPs; no IP is stored or logged).
Never logged or returned: salt/key beyond what the challenge needs, tokens, the user name on failure.

UI: server/admin_ui/ served at /admin (not under site/, so not in the public snapshot).

TEST ONLY: WW5_ADMIN_TEST=1 with WW5_ADMIN_TEST_PASS=<dummy> (and optional WW5_ADMIN_TEST_USER, default "tester")
replaces the real credential with one derived at start-up from that dummy password. It is refused on ports 8970 / 8931
and is never set by run.sh. The env password is removed from os.environ once read.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import logging
import os
import re
import secrets
import statistics
import sys
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response

import board
import sessionlog
import usage

HERE = os.path.dirname(os.path.abspath(__file__))
UI = os.path.join(HERE, 'admin_ui')
sys.path.insert(0, os.path.abspath(os.path.join(HERE, '..', '..', 'tools')))
import _keys  # noqa: E402  (values never logged)
import sessions as S  # noqa: E402  (tools/sessions.py: the same parsing the CLI uses)

log = logging.getLogger('ww5')
router = APIRouter()

COOKIE = 'ww_admin'
SESSION_S = 12 * 3600
NONCE_S = 120
MAX_FAILS = 5
LOCK_S = 15 * 60
GENERIC = '账号或密码不对'
LOCKED = '尝试次数太多，登录已暂停，请稍后再试'
DATE_RE = re.compile(r'^\d{4}-\d{2}-\d{2}$')

_cred = None
NONCES: dict[str, float] = {}         # nonce -> expires
SESS: dict[str, float] = {}           # sha256(token) -> expires
_fails = 0
_lock_until = 0.0


# ---------------------------------------------------------------- credentials
def _creds():
    global _cred
    if _cred is not None:
        return _cred
    if os.environ.get('WW5_ADMIN_TEST') == '1':
        pw = os.environ.pop('WW5_ADMIN_TEST_PASS', '')
        if os.environ.get('WW5_PORT', '8970') in ('8970', '8931') or len(pw) < 8:
            log.info('admin test credential refused')
            _cred = False
            return _cred
        salt, iters = secrets.token_bytes(16), int(os.environ.get('WW5_ADMIN_TEST_ITERS', '120000'))
        _cred = {'user': os.environ.get('WW5_ADMIN_TEST_USER', 'tester'), 'salt': salt, 'iters': iters,
                 'key': hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), salt, iters, 32)}
        log.info('admin: TEST credential in use')
        return _cred
    try:
        c = _keys.load_admin()
        _cred = {'user': str(c['user']), 'salt': base64.b64decode(c['salt']), 'iters': int(c['iters']), 'key': base64.b64decode(c['key'])}
    except Exception as e:
        log.info('admin credential error %s', type(e).__name__)
        _cred = False
    return _cred


def _hash(tok):
    return hashlib.sha256(tok.encode('utf-8')).hexdigest()


def _sweep():
    now = time.time()
    for k in [k for k, v in NONCES.items() if v < now]:
        NONCES.pop(k, None)
    for k in [k for k, v in SESS.items() if v < now]:
        SESS.pop(k, None)


def _locked():
    global _lock_until, _fails
    if _lock_until and time.time() >= _lock_until:
        _lock_until, _fails = 0.0, 0
    return _lock_until > time.time()


def _j(d, status=200):
    return JSONResponse(d, status_code=status, headers={'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow'})


def require(request: Request):
    tok = request.cookies.get(COOKIE) or ''
    exp = SESS.get(_hash(tok)) if tok else None
    if not exp or exp < time.time():
        raise HTTPException(status_code=401, detail='login')
    return True


# ---------------------------------------------------------------- page
_CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; "
        "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
_UI_FILES = {'admin.css': 'text/css; charset=utf-8', 'admin.js': 'text/javascript; charset=utf-8', 'pbkdf2.js': 'text/javascript; charset=utf-8'}
_PAGE_H = {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Security-Policy': _CSP,
           'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY'}


@router.get('/admin')
@router.get('/admin/')
async def admin_page():
    return FileResponse(os.path.join(UI, 'index.html'), media_type='text/html; charset=utf-8', headers=_PAGE_H)


@router.get('/admin/{name}')
async def admin_file(name: str):
    if name not in _UI_FILES:
        return Response(status_code=404)
    return FileResponse(os.path.join(UI, name), media_type=_UI_FILES[name], headers=_PAGE_H)


# ---------------------------------------------------------------- login
@router.get('/api/admin/challenge')
async def challenge():
    _sweep()
    if _locked():
        return _j({'ok': False, 'why': 'locked', 'msg': LOCKED})
    c = _creds()
    if not c:
        return _j({'ok': False, 'why': 'off', 'msg': '管理登录没有配置'})
    if len(NONCES) > 256:
        for k in sorted(NONCES, key=NONCES.get)[:128]:
            NONCES.pop(k, None)
    n = secrets.token_urlsafe(24)
    NONCES[n] = time.time() + NONCE_S
    return _j({'ok': True, 'salt': base64.b64encode(c['salt']).decode(), 'iters': c['iters'], 'nonce': n})


@router.post('/api/admin/login')
async def login(request: Request):
    global _fails, _lock_until
    _sweep()
    if _locked():
        return _j({'ok': False, 'why': 'locked', 'msg': LOCKED})
    try:
        body = await request.json()
        user, nonce, proof = str(body.get('user', ''))[:64], str(body.get('nonce', ''))[:64], str(body.get('proof', ''))[:128]
    except Exception:
        user = nonce = proof = ''
    c = _creds()
    exp = NONCES.pop(nonce, None) if nonce else None          # single use, whatever the outcome
    ok = False
    if c and exp and exp >= time.time() and re.fullmatch(r'[0-9a-f]{64}', proof or ''):
        want = hmac.new(c['key'], f'{nonce}:{user}'.encode('utf-8'), hashlib.sha256).hexdigest()
        ok_user = hmac.compare_digest(user.encode('utf-8'), c['user'].encode('utf-8'))
        ok_proof = hmac.compare_digest(proof.encode('ascii'), want.encode('ascii'))
        ok = ok_user and ok_proof
    if not ok:
        _fails += 1
        if _fails >= MAX_FAILS:
            _lock_until, _fails = time.time() + LOCK_S, 0
            log.info('admin login locked for %d min', LOCK_S // 60)
            return _j({'ok': False, 'why': 'locked', 'msg': LOCKED})
        log.info('admin login failed (%d/%d)', _fails, MAX_FAILS)
        return _j({'ok': False, 'why': 'bad', 'msg': GENERIC})
    _fails = 0
    if len(SESS) > 32:
        for k in sorted(SESS, key=SESS.get)[:16]:
            SESS.pop(k, None)
    tok = secrets.token_urlsafe(32)
    SESS[_hash(tok)] = time.time() + SESSION_S
    log.info('admin login ok')
    r = _j({'ok': True})
    r.set_cookie(COOKIE, tok, max_age=SESSION_S, path='/api/admin', httponly=True, samesite='strict')
    return r


@router.post('/api/admin/logout')
async def logout(request: Request):
    tok = request.cookies.get(COOKIE) or ''
    if tok:
        SESS.pop(_hash(tok), None)
    r = _j({'ok': True})
    r.delete_cookie(COOKIE, path='/api/admin', httponly=True, samesite='strict')
    return r


# ---------------------------------------------------------------- data (all need the session)
data = APIRouter(prefix='/api/admin', dependencies=[Depends(require)])


def _today():
    return time.strftime('%Y-%m-%d')


def _date(d):
    try:
        return time.strftime('%Y-%m-%d', time.strptime(d, '%Y-%m-%d')) if DATE_RE.match(d or '') else _today()
    except ValueError:
        return _today()


def _shift(day, n):
    t = time.mktime(time.strptime(day, '%Y-%m-%d')) + 12 * 3600
    return time.strftime('%Y-%m-%d', time.localtime(t + n * 86400))


def _derive(b, pr):
    b = dict(b or {})
    hm = b.get('hit', 0) + b.get('miss', 0)
    b['cache_rate'] = round(b.get('hit', 0) / hm, 4) if hm else None
    b['avg_ms'] = round(b.get('lat_ms', 0) / b['lat_n']) if b.get('lat_n') else None
    b['cost'] = usage.cost(b, pr)
    return b


@router.get('/api/admin/me')
async def me(request: Request):
    """login state for the page's first load: 200 {ok: false} when logged out (no console error); nothing else without a session"""
    try:
        require(request)
    except HTTPException:
        return _j({'ok': False})
    c = _creds()
    return _j({'ok': True, 'user': c['user'] if c else '', 'today': _today(), 'prices': usage.prices() is not None})


@data.get('/usage')
async def usage_day(date: str = ''):
    day, pr = _date(date), usage.prices()
    d = usage.read_day(day) or {'totals': {}, 'purposes': {}, 'hours': {}, 'models': {}, 'error_kinds': {}}
    hours = [{'h': f'{h:02d}', **_derive(d.get('hours', {}).get(f'{h:02d}'), pr)} for h in range(24)]
    purposes = sorted(({'purpose': k, **_derive(v, pr)} for k, v in d.get('purposes', {}).items()), key=lambda x: -x.get('total', 0))
    models = sorted(({'model': k, **_derive(v, pr)} for k, v in d.get('models', {}).items()), key=lambda x: -x.get('total', 0))
    last = []
    for i in range(30):
        dd = _shift(day, -i)
        x = usage.read_day(dd)
        last.append({'date': dd, **_derive((x or {}).get('totals'), pr), 'has': bool(x)})
    return _j({'ok': True, 'date': day, 'totals': _derive(d.get('totals'), pr), 'purposes': purposes, 'hours': hours, 'models': models,
               'error_kinds': d.get('error_kinds', {}), 'days': last, 'currency': pr['currency'] if pr else None,
               'updated': d.get('updated')})


# session summaries, cached by (mtime, size) so the panel doesn't re-read every file on every click
_SUM: dict[str, tuple] = {}


def _summary(path):
    try:
        st = os.stat(path)
    except OSError:
        return None
    key = (st.st_mtime_ns, st.st_size)
    hit = _SUM.get(path)
    if hit and hit[0] == key:
        return hit[1]
    s = S.summary(path)
    why = {}
    for r in S.load(path):
        if r.get('k') == 'kick':
            w = str((r.get('d') or {}).get('why') or '未注明')[:24]
            why[w] = why.get(w, 0) + 1
    s = {**s, 'kick_why': why}
    if len(_SUM) > 20000:
        _SUM.clear()
    _SUM[path] = (key, s)
    return s


def _day_summaries(day):
    return [x for x in (_summary(p) for p in S.files(sessionlog.ROOT, day)) if x]


def _pub(s):
    return {'sid': s['sid'], 'pid': s['pid'][:8], 'date': S.hms(s['start'])[:10] if s['start'] else '', 'start': s['start'],
            'time': S.hms(s['start'])[11:] if s['start'] else '', 'name': s['name'], 'dur': round(s['dur']), 'dur_s': S.dur(s['dur']),
            'stage': S.STAGE.get(s['stage'], str(s['stage'])), 'stage_n': s['stage'], 'ending': s['ending'], 'kicks': s['kicks'],
            'msgs': s['msgs'], 'dev': s['dev'], 'n': s['n']}


def _players_stats(ss):
    durs = [s['dur'] for s in ss]
    best: dict[str, int] = {}
    for s in ss:
        best[s['pid']] = max(best.get(s['pid'], 0), s['stage'] or 0)
    funnel = [{'stage': S.STAGE.get(n, str(n)), 'n': n, 'players': sum(1 for v in best.values() if v >= n)} for n in range(1, 7)]
    kicks: dict[str, int] = {}
    for s in ss:
        for w, c in s.get('kick_why', {}).items():
            kicks[w] = kicks.get(w, 0) + c
    return {'players': len(best), 'sessions': len(ss), 'avg_s': round(statistics.fmean(durs)) if durs else None,
            'median_s': round(statistics.median(durs)) if durs else None, 'msgs': sum(s['msgs'] for s in ss),
            'kicks': sum(s['kicks'] for s in ss), 'funnel': funnel,
            'endings': {'A': sum(1 for s in ss if s['ending'] == 'A'), 'B': sum(1 for s in ss if s['ending'] == 'B'), 'C': sum(1 for s in ss if s['ending'] == 'C')},
            'kick_why': sorted(({'why': k, 'n': v} for k, v in kicks.items()), key=lambda x: -x['n'])}


@data.get('/players')
async def players(date: str = ''):
    day = _date(date)
    st = _players_stats(_day_summaries(day))
    for f in st['funnel']:
        f['label'] = 'S' + f['stage'] if f['n'] <= 5 else f['stage']
    days = []
    for i in range(30):
        dd = _shift(day, -i)
        x = _players_stats(_day_summaries(dd))
        days.append({'date': dd, **{k: x[k] for k in ('players', 'sessions', 'avg_s', 'median_s', 'msgs', 'kicks')}, 'A': x['endings']['A'], 'B': x['endings']['B'], 'C': x['endings']['C']})
    rows = []
    for pid, p in board.P.items():
        sc = board.score(p)
        rows.append({'pid': pid[:8], 'name': p.get('n') or '', 'shown': bool(p.get('n')), 'min': round(p.get('m', 0)), 'stage': p.get('s', 0),
                     'ending': p.get('e', ''), 'kicks': p.get('k', 0), 'cocoa': p.get('c', 0), 'score': sc, 'lv': board.level(sc),
                     'first': S.hms(p.get('f', 0) * 1000) if p.get('f') else '', 'last': S.hms(p.get('l', 0) * 1000) if p.get('l') else ''})
    rows.sort(key=lambda r: (-r['score'], r['name']))
    return _j({'ok': True, 'date': day, **st, 'days': days, 'board': rows[:500], 'board_total': len(rows)})


def _all_files(date):
    return S.files(sessionlog.ROOT, date if DATE_RE.match(date or '') else None)


@data.get('/sessions')
async def sessions_list(date: str = ''):
    ss = [x for x in (_summary(p) for p in _all_files(date)) if x]
    ss.sort(key=lambda s: -s['start'])
    return _j({'ok': True, 'date': date if DATE_RE.match(date or '') else '', 'total': len(ss), 'sessions': [_pub(s) for s in ss[:1000]]})


@data.get('/session')
async def session_one(sid: str = ''):
    if not sessionlog.SID_RE.match(sid or ''):
        return _j({'ok': False, 'why': 'sid'}, 404)
    path = next((p for p in S.files(sessionlog.ROOT) if S.ids(p)[1] == sid), None)     # never a path from the client
    if not path:
        return _j({'ok': False, 'why': 'missing'}, 404)
    s = _summary(path)
    t0 = s['start']
    rows = [{'time': time.strftime('%H:%M:%S', time.localtime(t / 1000)), 'off': '+' + S.dur(max(0, t - t0) / 1000), 'stage': sg, 'who': who, 'text': str(txt)}
            for t, sg, who, txt in S.rows_of(S.load(path), s['name'], True)]
    return _j({'ok': True, 'session': _pub(s), 'kick_why': s.get('kick_why', {}), 'rows': rows[:5000]})


@data.get('/grep')
async def grep(q: str = '', date: str = '', regex: int = 0):
    q = (q or '')[:80]
    if not q.strip():
        return _j({'ok': False, 'why': 'empty'})
    try:
        rx = re.compile(q if regex else re.escape(q), re.I)
    except re.error:
        return _j({'ok': False, 'why': 'regex', 'msg': '正则写得不对'})
    out, cap = [], 400
    for p in sorted(_all_files(date), reverse=True):
        s = _summary(p)
        if not s:
            continue
        for t, sg, who, txt in S.rows_of(S.load(p), s['name']):
            if rx.search(str(txt)) or rx.search(who):
                out.append({'time': S.hms(t), 'sid': s['sid'], 'name': s['name'], 'stage': sg, 'who': who, 'text': str(txt)})
                if len(out) >= cap:
                    break
        if len(out) >= cap:
            break
    return _j({'ok': True, 'n': len(out), 'capped': len(out) >= cap, 'hits': out})


# ---------------------------------------------------------------- 她学会的梗（memelearn.py）
# 列表只读；「收进梗百科」「不用了」是这个面板唯二会写东西的操作：要登录（同一个 cookie / 锁定规则），还要带 X-WW-Admin 头
# （跨站表单发不出自定义头）。收录先备份 memes.json 到 WW5_STATE/backups/，再原子写。
import memelearn  # noqa: E402


def _write_ok(request: Request):
    if request.headers.get('x-ww-admin') != '1':
        raise HTTPException(status_code=403, detail='header')


@data.get('/memes')
async def memes_list():
    rows = memelearn.admin_list()
    return _j({'ok': True, 'n': len(rows), 'rows': rows[:1000], 'deep': dict(memelearn.STATS), 'deep_day_cap': memelearn.DEEP_DAY})


@data.post('/memes/promote')
async def memes_promote(request: Request):
    _write_ok(request)
    try:
        body = await request.json()
    except Exception:
        body = {}
    try:
        r = memelearn.promote(str(body.get('key', ''))[:24])
    except Exception as e:
        log.info('admin promote error %s', type(e).__name__)
        r = {'ok': False, 'why': 'error'}
    log.info('admin memes promote ok=%s', r.get('ok'))
    return _j(r)


@data.post('/memes/hide')
async def memes_hide(request: Request):
    _write_ok(request)
    try:
        body = await request.json()
    except Exception:
        body = {}
    r = memelearn.hide(str(body.get('key', ''))[:24], bool(body.get('on', True)))
    return _j(r)


router.include_router(data)
