"""Verify both public routes using the shared ASGI app with disposable state."""
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]


def main():
    with TemporaryDirectory() as state:
        os.environ.update(MOMO_STATE=state, GLORY_MODE="local")
        sys.path.insert(0, str(ROOT / "server"))
        from app import app

        with TestClient(app) as client:
            assert "光荣的进化" in client.get("/glory/").text
            assert client.get("/").status_code == 200
            for path in ("/glory/room.js", "/motions/fixtures/glory/washroom.mjs"):
                response = client.get(path)
                assert response.status_code == 200
                assert "javascript" in response.headers["content-type"]
            first = client.post("/api/glory").json()
            assert first["node"] == "G0" and first["mode"] == "local"
            url = "/api/glory/" + first["sid"]
            move = {"op": "awaken", "revision": 0}
            next_state = client.post(url, json=move).json()
            assert next_state["node"] == "G0a"
            assert client.post(url, json=move).status_code == 409
            assert client.get(url).json() == next_state
            print("OK shared preview: entry, modules, awakening and persisted revision")


if __name__ == "__main__":
    main()
