"""Use the packed files for every page and resource. Only API calls go to the private test server."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
from zipfile import ZipFile
import mimetypes
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/playtest/real'))
from room import room


def check(page, bundle):
    origin = page.evaluate('location.origin')
    files = set(bundle.namelist())
    assert 'motions/fixtures/eighth/take.mp4' in files
    assert 'motions/fixtures/eighth/work00.jpg' not in files
    assert {'motions/models/tower-door.js', 'motions/models/tower-ceiling.js',
            'motions/models/tower-fixtures.js', 'motions/motions/mailbox.js'} <= files
    assert not any(p.startswith(('dev/', 'config/', 'preview/', 'server/', 'tools/', 'mds/'))
                   or p.endswith(('.py', '.pem', '.toml')) for p in files)
    assert not any('omega' in name or '/glory_' in name or '/apex_' in name for name in files)
    missing = set()
    served = set()

    def serve(route):
        url = urlsplit(route.request.url)
        if not route.request.url.startswith(origin + '/'):
            route.abort()
            return
        if url.path.startswith('/api/'):
            route.continue_()
            return
        name = unquote(url.path.lstrip('/'))
        if not name or name.endswith('/'):
            name += 'index.html'
        if name not in files:
            missing.add(name)
            route.fulfill(status=404)
            return
        served.add(name)
        mime = mimetypes.guess_type(name)[0] or 'application/octet-stream'
        route.fulfill(content_type=mime, body=bundle.read(name))

    page.route('**/*', serve)
    page.set_default_timeout(120000)
    try:
        page.goto(origin + '/?nowarm=1', wait_until='domcontentloaded')
        page.locator('#launcher-enter-btn').wait_for()
        page.locator('#launcher-enter-btn').click()
        page.wait_for_function('!!window.WW?.stage')
        page.wait_for_function("document.querySelector('.brand-mark').naturalWidth === 128")
        assert 'models/momo-aloof.vrm' in served
        print('PASS packed title, live model and avatar', flush=True)
        page.goto(origin + '/?dev&nowarm=1&at=stairs', wait_until='domcontentloaded')
        page.wait_for_url('**/play/tongzilou.html?*', wait_until='domcontentloaded')
        page.wait_for_function('!!window.tongzilouLab')
        page.evaluate('async()=>{await tongzilouLab.whenAssetsReady();tongzilouLab.setPaused(true)}')
        assert 'motions/models/pursuer/model.js' in served
        assert not page.locator('#trial').count()
        print('PASS packed Act 5 entry and tower assets', flush=True)
    finally:
        assert not missing, sorted(missing)


if __name__ == '__main__':
    with ZipFile(ROOT / 'build/momo-client.zip') as bundle, room() as live:
        check(live, bundle)
