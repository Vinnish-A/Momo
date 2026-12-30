"""Chromium must expose real visibility change in the unfocused tab."""

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import playwright

with tempfile.TemporaryDirectory() as temp:
    package = Path(temp) / "playwright"
    shutil.copytree(Path(playwright.__file__).parent, package)
    driver = package / "driver/package/lib/server/chromium/crPage.js"
    original = driver.read_text()
    setting = '"Emulation.setFocusEmulationEnabled", { enabled: true }'
    assert setting in original
    driver.write_text(original.replace(setting, setting.replace("true", "false")))
    subprocess.run(
        [
            "xvfb-run",
            "-a",
            sys.executable,
            "-Pu",
            str(Path(__file__).with_name("check.py")),
            "tabs",
        ],
        check=True,
        env=dict(os.environ, PYTHONPATH=temp),
    )
