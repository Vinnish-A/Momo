#!/usr/bin/env python3
"""Promote the working site (v5/site) to the public snapshot (v5/site_live) only after a smoke check.

The public server (8931 -> http://110.42.96.64:18920) serves v5/site_live, so the user never sees a
half-edited state while agents work in v5/site. The check runs against the test server on 8970, which
serves v5/site directly:
  1. every js file under v5/site/js passes a syntax check (node --check, module check for js/stage/*);
  2. every json file under v5/site/data parses;
  3. the page loads in Chromium with no init script, with no page errors, and WW.stage, WW.director,
     WW.chat and WW.audio exist after 9 s.
Only then is v5/site copied over v5/site_live (rsync --delete). Usage: python3 tools/promote_live.py [--force]
"""
import json, os, subprocess, sys, asyncio

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SITE = os.path.join(ROOT, 'v5', 'site')
LIVE = os.path.join(ROOT, 'v5', 'site_live')
URL = 'http://127.0.0.1:8970/'


def syntax_ok():
    bad = []
    for d, _, fs in os.walk(os.path.join(SITE, 'js')):
        for f in fs:
            if not f.endswith('.js'):
                continue
            p = os.path.join(d, f)
            mod = os.sep + 'stage' + os.sep in p or open(p, encoding='utf-8', errors='ignore').read(4000).lstrip().startswith(('import ', 'export '))
            if mod:
                r = subprocess.run(['node', '--input-type=module', '--check'], stdin=open(p, 'rb'), capture_output=True)
            else:
                r = subprocess.run(['node', '--check', p], capture_output=True)
            if r.returncode:
                bad.append((os.path.relpath(p, SITE), r.stderr.decode(errors='ignore').strip().splitlines()[:3]))
    for d, _, fs in os.walk(os.path.join(SITE, 'data')):
        for f in fs:
            if f.endswith('.json'):
                p = os.path.join(d, f)
                try:
                    json.load(open(p, encoding='utf-8'))
                except Exception as e:
                    bad.append((os.path.relpath(p, SITE), [str(e)[:160]]))
    return bad


async def page_ok():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg = await (await b.new_context(viewport={'width': 1440, 'height': 900}, locale='zh-CN')).new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL)
        await pg.wait_for_timeout(9000)
        have = await pg.evaluate("() => ({ stage: !!window.WW?.stage, director: !!window.WW?.director, chat: !!window.WW?.chat, audio: !!window.WW?.audio })")
        await b.close()
        return errs, have


def main():
    force = '--force' in sys.argv
    bad = syntax_ok()
    if bad:
        print('SYNTAX/JSON FAIL:')
        for f, m in bad:
            print(' ', f, '|', ' / '.join(m))
        if not force:
            return 1
    errs, have = asyncio.run(page_ok())
    print('page errors:', errs[:5])
    print('globals:', have)
    if (errs or not all(have.values())) and not force:
        print('NOT PROMOTED')
        return 1
    os.makedirs(LIVE, exist_ok=True)
    r = subprocess.run(['rsync', '-a', '--delete', SITE + '/', LIVE + '/'], capture_output=True)
    if r.returncode:
        print('rsync failed:', r.stderr.decode()[:300])
        return 1
    print('PROMOTED v5/site -> v5/site_live')
    return 0


if __name__ == '__main__':
    sys.exit(main())
