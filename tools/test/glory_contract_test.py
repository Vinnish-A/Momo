"""Glory local actions → Monet state → saved session and the public web projection."""

from pathlib import Path
import sys

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "Mogents"))
from experiments.glory.isolated import isolated_host, seed_room  # noqa: E402


def test_game():
    with isolated_host() as host, seed_room(host, 2):
        state = host.STATE.parent
        with TestClient(host.app) as client:
            new = client.post("/api/glory").json()
            b = client.post("/api/glory").json()
            url = "/api/glory/" + new["sid"]
            other = "/api/glory/" + b["sid"]
            assert url != other
            assert client.get("/").status_code == 404
            assert client.get("/api/board").status_code == 404
            assert client.get("/glory/").status_code == 200
            assert (
                client.post(url, json={"op": "seize", "revision": 0}).status_code == 422
            )
            assert client.get(url).json()["revision"] == 0

            def act(op, target="", text=""):
                nonlocal new
                x = client.post(
                    url,
                    json=dict(
                        op=op, revision=new["revision"], target=target, text=text
                    ),
                )
                assert x.status_code == 200, (op, x.status_code, new["node"])
                new = x.json()
                assert "facts" not in new and "profile" not in new
                assert not any("seen" in e for e in new["events"])
                assert not any(
                    e["actor"] for e in new["events"] if e["kind"] == "question"
                )
                return new

            act("awaken")
            assert (
                client.post(url, json={"op": "awaken", "revision": 0}).status_code
                == 409
            )
            act("offset", "newcomer")
            act("gray", "newcomer", "让她点个比心")
            for _ in range(480):
                if new["node"] == "G0b":
                    act("spill")
                    assert new["node"] == "G0b"
                    act("connect", "cheese")
                    assert new["node"] == "G0b"
                    act("connect", "newcomer")
                if new["away"]:
                    act("relogin", new["away"])
                elif new["node"] == "G4b":
                    act("knock")
                if new["node"] == "G6" and not new["away"]:
                    break
                act("tick")
            assert new["node"] == "G6"
            assert new["tower"]["room"] != 314
            act("run")
            act("seize")
            act("reclaim")
            assert new["node"] == "G8" and new["route"] == "caught"
            assert client.get(url).json() == new
            assert client.get(other).json()["node"] == "G0"
            assert sorted(f.name for f in Path(state).iterdir()) == ["glory"]
            print(
                "OK offline HTTP: persistence, isolation, stale events, local agent play, W1"
            )


if __name__ == "__main__":
    test_game()
