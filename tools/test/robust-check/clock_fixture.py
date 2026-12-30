"""Only the isolated uvicorn subprocess loads this time offset."""

import os
import tempfile
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch


@contextmanager
def shifted_clock():
    with tempfile.TemporaryDirectory() as temp:
        offset = Path(temp) / "offset"
        offset.write_text("0")
        Path(temp, "sitecustomize.py").write_text(f"""
import time
from pathlib import Path
def wrap(fn,scale):
    def clock():
        return fn()+int(Path({str(offset)!r}).read_text() or '0')*scale
    return clock
for name,scale in [('time_ns',10**9),('monotonic_ns',10**9),('perf_counter',1),('monotonic',1),('time',1)]:
    setattr(time,name,wrap(getattr(time,name),scale))
""")
        with patch.dict(os.environ, PYTHONPATH=temp):
            yield offset
