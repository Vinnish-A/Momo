"""Advance via real story receipts between browser probes, without editing save data."""

import httpx

from check import server
from clock_fixture import shifted_clock

with shifted_clock() as offset:
    with (
        server() as base,
        httpx.Client(
            base_url=base + "/api/mogents/", timeout=60, trust_env=False
        ) as api,
    ):
        sid = api.post(base + "/api/session", json={}).json()["sid"]
        route = "story/" + sid

        def post(url, **kw):
            r = api.post(url, json={"sid": sid, **kw})
            if not r.is_success:
                raise RuntimeError(
                    r.status_code,
                    str(r.json().get("detail", ""))[:60],
                    stage()["node"],
                    url.split("/")[-1],
                )
            return r.json()

        def stage():
            return api.get(route).json()

        def choose(k):
            post(route + "/choose/" + k, ticket=stage()["ticket"])

        post("session-state", seed=7821)
        for i in range(100):
            s = stage()
            print(
                "idle",
                s["act"],
                s["node"],
                s["remaining"],
                s["active"],
                s["choices"],
                s.get("not_before"),
                flush=True,
            )
            if s["active"]:
                if s["active"][1] == "rooster":
                    offset.write_text(str(int(offset.read_text()) + 200))
                post(
                    route + "/settle",
                    ticket=s["ticket"],
                    name=s["active"][1],
                    **({"game_result": "quit"} if s["node"] == "focus" else {}),
                )
            elif s["remaining"] is not None:
                offset.write_text(
                    str(int(offset.read_text()) + int(s["remaining"]) + 2)
                )
                post(route + "/timeout", ticket=s["ticket"])
            elif s["choices"]:
                choice = next(
                    (
                        x
                        for x in [
                            "continue",
                            "close_popup",
                            "done",
                            "deny",
                            "back",
                            "return_pen",
                        ]
                        if x in s["choices"]
                    ),
                    None,
                )
                print("manual", choice)
                if not choice:
                    break
                choose(choice)
            else:
                break
