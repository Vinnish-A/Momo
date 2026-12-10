#!/usr/bin/env python3
"""Review the recorded player sessions of 雾雾的自习室 (v5/server/state/sessions, written by v5/server/sessionlog.py).

Read-only. Usage:
  python tools/sessions.py list [--date 2026-12-09] [--md]
  python tools/sessions.py show <sid | sid-prefix | pid-prefix | path> [--md] [--no-srv]
  python tools/sessions.py grep <regex> [--date ...] [--md]      # player messages, her lines, NPC lines, events
Options: --root DIR (default: $WW5_STATE/sessions or v5/server/state/sessions)
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DEF_ROOT = os.path.join(os.environ.get('WW5_STATE') or os.path.join(HERE, '..', 'v5', 'server', 'state'), 'sessions')

STAGE = {0: '-', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5', 6: '完'}


def load(path):
    out = []
    with open(path, encoding='utf-8') as f:
        for ln in f:
            ln = ln.strip()
            if not ln:
                continue
            try:
                out.append(json.loads(ln))
            except Exception:
                continue
    out.sort(key=lambda r: r.get('t', 0))
    return out


def files(root, date=None):
    pat = os.path.join(root, date or '*', '*.jsonl')
    return sorted(glob.glob(pat))


def ids(path):
    base = os.path.basename(path)[:-6]
    pid, _, sid = base.partition('.')
    return pid, sid or base


def summary(path):
    recs = load(path)
    pid, sid = ids(path)
    name, stage, ending, kicks, msgs, dev = '', 0, '', 0, 0, ''
    for r in recs:
        d = r.get('d') or {}
        k = r.get('k')
        if isinstance(r.get('sg'), int):
            stage = max(stage, r['sg'])
        if k == 'session' and isinstance(d.get('dev'), dict):
            v = d['dev']; dev = f"{v.get('cls', '?')} {v.get('vw', '?')}x{v.get('vh', '?')}"
        elif k == 'boot' and d.get('name') and not name:
            name = d['name']
        elif k == 'name' and d.get('name'):
            name = d['name']
        elif k == 'stage' and isinstance(d.get('stage'), int):
            stage = max(stage, d['stage'])
        elif k == 'ending':
            ending = d.get('ending') or 'A'
        elif k == 'climax' and d.get('ending'):
            ending = ending or d['ending']
        elif k == 'kick':
            kicks += 1
        elif k in ('say', 'qbox'):
            msgs += 1
    t0 = recs[0]['t'] if recs else 0
    t1 = recs[-1]['t'] if recs else 0
    return {'path': path, 'pid': pid, 'sid': sid, 'start': t0, 'dur': (t1 - t0) / 1000, 'name': name, 'stage': stage,
            'ending': ending, 'kicks': kicks, 'msgs': msgs, 'dev': dev, 'n': len(recs)}


def hms(ms):
    return time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(ms / 1000))


def dur(s):
    s = int(s)
    return f'{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}' if s >= 3600 else f'{s // 60}:{s % 60:02d}'


def table(rows, head, md):
    if md:
        out = ['| ' + ' | '.join(head) + ' |', '|' + '---|' * len(head)]
        out += ['| ' + ' | '.join(str(c).replace('|', '\\|') for c in r) + ' |' for r in rows]
        return '\n'.join(out)
    w = [max(len(str(h)), *(_w(str(r[i])) for r in rows)) if rows else len(str(h)) for i, h in enumerate(head)]
    pad = lambda s, n: s + ' ' * (n - _w(s))
    out = ['  '.join(pad(str(h), w[i]) for i, h in enumerate(head))]
    out += ['  '.join(pad(str(c), w[i]) for i, c in enumerate(r)) for r in rows]
    return '\n'.join(out)


def _w(s):                       # display width: CJK counts double
    return sum(2 if ord(ch) > 0x2e80 else 1 for ch in s)


# ---------------------------------------------------------------- timeline
def _flat(d, skip=()):
    parts = []
    for k, v in d.items():
        if k in skip or v in (None, '', False):
            continue
        parts.append(f'{k}={json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else v}')
    return ' '.join(parts)


def rows_of(recs, name, srv=True):
    """-> [(ms, stage, who, text)]"""
    rows = []
    for r in recs:
        k, d, t = r.get('k', ''), r.get('d') or {}, r.get('t', 0)
        sg = STAGE.get(r.get('sg'), '-' if r.get('sg') is None else str(r['sg']))
        if k == 'name':
            name = d.get('name') or name
        me = name or '玩家'
        if k == 'say':
            to = f" (@{d['to']})" if d.get('to') else ''
            rows.append((t, sg, me, d.get('text', '') + to + (' [快捷回复]' if d.get('option') else '')))
        elif k == 'qbox':
            rows.append((t, sg, me + '·提问箱', d.get('text', '')))
        elif k == 'line':
            who = '雾雾' if d.get('her') else d.get('user', '?')
            rows.append((t, sg, who, d.get('text') if 'text' in d else f"<{d.get('kind', '?')}>"))
        elif k == 'superchat':
            rows.append((t, sg, (d.get('user') or '?') + '·SC', d.get('text', '')))
        elif k == 'voice':
            rows.append((t, sg, '雾雾·语音', d.get('text') or f"<{d.get('clip', '')}>" + ('' if d.get('audible') else ' (没声音)')))
        elif k.startswith('srv:'):
            if not srv:
                continue
            bits = []
            if d.get('reply'): bits.append(' / '.join(map(str, d['reply'])))
            for v in d.get('viewers') or []: bits.append(f"{v.get('name')}: {v.get('text')}" if isinstance(v, dict) else str(v))
            for l in d.get('lines') or []: bits.append(l if isinstance(l, str) else f"{l.get('name')}: {l.get('text')}" if isinstance(l, dict) else str(l))
            if d.get('line'): bits.append(str(d['line']))
            if d.get('at'): bits.append(f"@{d['at'].get('name')}: {d['at'].get('text')}")
            flags = _flat(d, skip=('kind', 'key', 'reply', 'viewers', 'lines', 'line', 'at', 'ms', 'ok'))
            head = d.get('kind', k[4:]) + (f"/{d['key']}" if d.get('key') else '') + ('' if d.get('ok') else ' ✗')
            rows.append((t, sg, '后端', f"[{head}] " + ' ‖ '.join(bits) + (f'  {{{flags}}}' if flags else '')))
        elif k == 'session':
            continue
        else:
            rows.append((t, sg, '·', f'{k} {_flat(d)}'.strip()))
    return rows


def find(root, q):
    if os.path.isfile(q):
        return [q]
    hits = [p for p in files(root) if ids(p)[1].startswith(q) or ids(p)[0].startswith(q)]
    return hits


def show(path, md, srv):
    s = summary(path)
    recs = load(path)
    t0 = s['start']
    rows = [(f"{time.strftime('%H:%M:%S', time.localtime(t / 1000))} +{dur((t - t0) / 1000)}", sg, who, txt) for t, sg, who, txt in rows_of(recs, s['name'], srv)]
    head = f"会话 {s['sid']}  玩家 {s['pid'][:8]}…  昵称 {s['name'] or '(没取)'}  {hms(t0)}  时长 {dur(s['dur'])}  最远 {STAGE.get(s['stage'], s['stage'])}  结局 {s['ending'] or '-'}  被移出 {s['kicks']}  发言 {s['msgs']}  {s['dev']}"
    if md:
        return f"## {head}\n\n" + table(rows, ['时间', '段', '谁', '内容'], True)
    return head + '\n' + '\n'.join(f'{a}  [{b}]  {c}: {d}' for a, b, c, d in rows)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--root', default=DEF_ROOT)
    sp = ap.add_subparsers(dest='cmd', required=True)
    a = sp.add_parser('list'); a.add_argument('--date'); a.add_argument('--md', action='store_true')
    b = sp.add_parser('show'); b.add_argument('id'); b.add_argument('--md', action='store_true'); b.add_argument('--no-srv', action='store_true')
    c = sp.add_parser('grep'); c.add_argument('pattern'); c.add_argument('--date'); c.add_argument('--md', action='store_true'); c.add_argument('-i', action='store_true')
    o = ap.parse_args(argv)
    root = os.path.abspath(o.root)

    if o.cmd == 'list':
        ss = sorted((summary(p) for p in files(root, o.date)), key=lambda s: s['start'])
        rows = [(hms(s['start']), s['sid'], s['name'] or '-', dur(s['dur']), STAGE.get(s['stage'], s['stage']), s['ending'] or '-', s['kicks'], s['msgs'], s['dev']) for s in ss]
        print(table(rows, ['开始', '会话', '昵称', '时长', '最远', '结局', '移出', '发言', '设备'], o.md))
        print(f'\n{len(rows)} 个会话' + ('' if o.md else f'  ({root})'))
    elif o.cmd == 'show':
        hits = find(root, o.id)
        if not hits:
            sys.exit(f'没找到 {o.id}')
        print('\n\n'.join(show(p, o.md, not o.no_srv) for p in hits))
    else:
        rx = re.compile(o.pattern, re.I if o.i else 0)
        out = []
        for p in files(root, o.date):
            s = summary(p)
            for t, sg, who, txt in rows_of(load(p), s['name']):
                if rx.search(str(txt)) or rx.search(who):
                    out.append((hms(t), s['sid'][:8], s['name'] or '-', sg, who, txt))
        print(table(out, ['时间', '会话', '昵称', '段', '谁', '内容'], o.md))
        print(f'\n{len(out)} 条')


if __name__ == '__main__':
    main()
