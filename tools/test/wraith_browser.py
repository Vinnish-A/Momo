"""Optional native headless Chromium on WSL mirrored networking, with an isolated profile."""
import os
from pathlib import Path
import subprocess
import tempfile
import time
from contextlib import contextmanager
from gpu import launch

@contextmanager
def lab_browser(pw):
    executable=os.environ.get('MOMO_TEST_CHROME')
    if not executable:
        browser=launch(pw)
        try:
            yield browser
        finally:
            browser.close()
        return
    with tempfile.TemporaryDirectory(dir=os.environ['MOMO_TEST_SCRATCH'],ignore_cleanup_errors=True) as profile:
        directory=subprocess.check_output(['wslpath','-w',profile],text=True).strip()
        proc=subprocess.Popen([executable,'--headless=new','--no-first-run','--no-default-browser-check',
                               '--disable-background-networking','--disable-sync','--disable-extensions',
                               '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',
                               '--autoplay-policy=no-user-gesture-required','--user-data-dir='+directory,
                               'about:blank'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            for _ in range(180):
                if proc.poll() is not None:
                    raise RuntimeError('Test Chrome exited before opening the temporary profile')
                marker=Path(profile)/'DevToolsActivePort'
                if marker.exists() and marker.stat().st_size:
                    break
                time.sleep(.1)
            port=marker.read_text().splitlines()[0]
            assert port!='8931'
            browser=pw.chromium.connect_over_cdp('http://127.0.0.1:'+port,timeout=12000)
            try:
                yield browser
            finally:
                browser.new_browser_cdp_session().send("Browser.close")
                proc.wait(8)
        finally:
            if proc.poll() is None:
                proc.terminate()
