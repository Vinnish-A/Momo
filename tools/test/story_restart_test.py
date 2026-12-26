"""Run the real FastAPI routes in separate processes against one temporary state root."""

import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]


def worker(phase):
    sys.path.insert(0, str(ROOT / "server"))
    from app import app
    from mogents import stage_routes

    base = "/api/mogents/story/"
    sid = "restart-test"
    path = base + sid
    with TestClient(app) as client:

        def post(route):
            res = client.post(path + route)
            assert res.status_code == 200, res.text
            return res.json()

        if phase == "save":
            hello = post("/choose/zaima")
            res = client.post(path + "/settle", json=dict(name="hello", ticket=hello["ticket"]))
            assert res.json()["node"] == "welcome", res.text
            post("/save/1")
            post("/choose/exam")
            post("/save/6")
            stage_routes.rooms.pop(sid)
            assert post("/restore/6")["node"] == "exam"
        elif phase == "restore":
            assert client.get(path).json()["node"] == "exam"
            assert client.post(base + "another/restore/1").status_code == 400
            assert post("/restore/6")["node"] == "exam"
            assert post("/restore/1")["node"] == "welcome"
            post("/choose/finals")
        elif phase == "forget":
            assert client.get(path).json()["node"] == "finals"
            assert post("/restore/1")["node"] == "welcome"
            assert client.post("/api/mogents/forget", json={"sid": sid}).json()[
                "removed"
            ]
        else:
            assert client.post(path + "/restore/6").status_code == 400


def main():
    with TemporaryDirectory(prefix="momo-restart-") as tmp:
        for phase in ("save", "restore", "forget", "check"):
            subprocess.run(
                [sys.executable, __file__, phase],
                check=True,
                env={**os.environ, "MOMO_STATE": tmp},
            )
            files = list((Path(tmp) / "story").glob("restart-test/[1-6].json"))
            assert (Path(tmp) / "story/restart-test/live.json").exists() == (phase in ("save", "restore"))
            assert len(files) == 2 * int(phase in ("save", "restore"))
    print("PASS story save, eviction, restart, isolated restore,  permanent deletion")


if __name__ == "__main__":
    if len(sys.argv) == 1:
        main()
    else:
        worker(sys.argv[1])
