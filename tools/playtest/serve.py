"""Launch the actual Momo app on loopback, with a private clock and test receipts."""

import argparse
from collections import Counter
from contextvars import ContextVar
import logging
import os
from pathlib import Path
import socket
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / name) for name in ("server", "Mogents", "Monet")]
offset = ContextVar("seconds", default=0)
stats = ContextVar("stats", default=None)


class Clock:
    @staticmethod
    def monotonic():
        return time.monotonic() + offset.get()

    @staticmethod
    def time():
        return time.time() + offset.get()

    @staticmethod
    def time_ns():
        return time.time_ns() + offset.get() * 10**9


class Counts(logging.Handler):
    def emit(self, record):
        if stats.get() is not None and str(record.msg).startswith("using fallback"):
            stats.get()["fallback"] += 1


def build(model):
    from fastapi import FastAPI, HTTPException, Request
    from app import app
    from monet import session
    from mogents import dialogue, monet_contract as contract, stage_routes, turns
    from scripts.momo import rules

    # Leave asyncio, the HTTP client and real model deadlines on wall time.
    contract.time = stage_routes.time = session.time = Clock
    if not model:
        from experiments.recog3 import offline
        from mogents import critical, jest
        # 私有试玩服不连接模型。起名和陪伴榜共用 Mogents 的本地审核。
        from mogents.nickname import NicknameGatekeeper, NicknameSessionState

        gate = NicknameGatekeeper(enable_live_probe=False)

        async def offline_name(name, *, sid=""):
            if not sid:
                return gate.review(name).public_payload()
            async with stage_routes.locked(sid) as current:
                if not hasattr(current, "names"):
                    current.names = NicknameSessionState()
                return gate.review(name, current.names).public_payload()

        stage_routes.review_nickname = offline_name
        critical.classify = offline.classify
        jest.read = offline.read
        original_speak = dialogue.speak

        # Offline fixtures replay visible examples verbatim. Generated speech
        # would reject a copied or repeated example, even after a qbox reset.
        async def offline_speak(current, actor, channel, *, intent="", record=True, action="", **kw):
            if intent:
                ctx = contract.context(current.session, actor, channel, history_limit=0)
                for index, example in enumerate(ctx["examples"]):
                    if example["intent"] == intent:
                        text = example["text"]
                        if record:
                            contract.display(current.session, ctx, text, index, example["facts"])
                        if stats.get() is not None:
                            stats.get()["calls"] += 1
                        return dict(line=text, react="none", action=action, memory="")
            return await original_speak(
                current, actor, channel, intent=intent, record=record, action=action, **kw
            )

        dialogue.speak = offline_speak

    original = dialogue.ask

    async def ask(system, data, *args, speech=False, **kw):
        if speech and stats.get() is not None:
            stats.get()["calls"] += 1
            if "重写" in data:
                stats.get()["retry"] += 1
        if model:
            return await original(system, data, *args, speech=speech, **kw)
        if system == dialogue.REVIEW:
            return {"issue": ""}
        if not speech:
            if isinstance(data,dict) and "候选台词" in data:return {"ok":True}
            if isinstance(data, dict):
                return {"choice": "none"}
            return {"same": data[0] == data[1]}
        event = data.get("判定", "")
        clue = contract.script().tables["clues"].get(event.removeprefix("ask_"))
        text = data.get("原文引用") or clue
        if not text:
            if "试播" in data.get("此刻", ""):
                text = "还有一场试播"
            elif data.get("动作决定") == "照做":
                text = "好，等我一下"
            elif data.get("动作决定") == "拒绝":
                text = "这个我不会"
            else:
                text = "嗯" if data.get("角色") == "夜航" else "嗯，我看到了"
        return dict(line=text, react="none", action=data.get("动作决定", ""), memory="")

    dialogue.ask = ask
    if model and os.environ.get("MOMO_AUDIT_TRACE"):
        from audit_trace import install

        install(dialogue, os.environ["MOMO_AUDIT_TRACE"])
    dialogue.log.addHandler(Counts())
    harness = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    counters = {}

    @harness.middleware("http")
    async def clock(request: Request, call_next):
        sid = request.headers.get("x-playtest-id", "")
        tok = offset.set(int(request.headers.get("x-playtest-seconds", "0")))
        st = stats.set(counters.setdefault(sid, Counter()))
        try:
            return await call_next(request)
        finally:
            stats.reset(st)
            offset.reset(tok)

    @harness.get("/__playtest")
    async def hello():
        return {"playtest": True, "model": model, "rooms": list(contract.rooms)}

    @harness.get("/__playtest/{sid}")
    async def inspect(sid: str):
        room = contract.rooms[sid]
        async with room.lock:
            s = room.session
            return dict(
                node=s.state.node,
                scores={
                    a: s.state.values[s.script.actors[a].score] for a in rules.RESIDENTS
                },
                offence=s.state.counts.get("offence", 0),
                quota=s.state.values["quota"],
                box=s.state.values["box"],
                clock=int(Clock.monotonic() - room.since),
                counts=counters.get(sid, {}),
                matches=[
                    name
                    for name, proof in s.script.summaries["IV"].proofs.items()
                    if proof.expect.model_dump() == s.state.summaries.get("IV")
                ],
                borrowed=s.script.tables["borrowed"].get(s.state.node),
                events=[e["type"] for e in s.stage()["events"]],
                last=[
                    row["command"]["event"]["type"]
                    for row in s.records
                    if row["command"]["op"] == "report"
                ],
                waits={
                    a: rules.wait_seconds(s, a, True)
                    for a in rules.departures(s, room.called)
                },
                exited=room.exited,
            )

    @harness.post("/__playtest/{sid}/receipt/{event}")
    async def receipt(sid: str, event: str, body: dict):
        if event not in {
            "away_screen",
            "dark_lost",
            "dark_done",
            "box_spent",
            "box_cooldown",
        }:
            raise HTTPException(400)
        async with stage_routes.locked(sid) as room:
            if not turns.report(room, event, body["id"]):
                raise HTTPException(409, "当前不能提交这项回执")
            return room.view()

    harness.mount("/", app)
    return harness


def main():
    import uvicorn

    p = argparse.ArgumentParser()
    p.add_argument("--port", type=int, default=0)
    p.add_argument("--model", action="store_true")
    p.add_argument("--ready", type=Path)
    args = p.parse_args()
    if args.port == 8931:
        p.error("不能使用 8931")
    with (
        tempfile.TemporaryDirectory(prefix="momo-play-state-") as state,
        socket.socket() as sock,
    ):
        os.environ.update(
            MOMO_STATE=state,
            MOMO_DEBUG="1",
            MOMO_PER_MIN="5000",
            MOMO_SCRIPT=str(ROOT / "Monet/scripts/momo"),
        )
        os.environ.setdefault("MOMO_TTS_URL", "http://127.0.0.1:1")  # 真合成按字收费，试玩默认不出声
        if not args.model:
            os.environ["MOMO_SECRETS_PATH"] = str(Path(state) / "unconfigured")
            for key in ("MOMO_LLM_API_KEY", "MOMO_LLM_BASE_URL"):
                os.environ.pop(key, None)

            def offline(event, args):
                if event == "socket.connect":
                    raise RuntimeError("offline")

            sys.addaudithook(offline)
        sock.bind(("127.0.0.1", args.port))
        port = sock.getsockname()[1]
        os.environ["MOMO_PORT"] = str(port)
        app = build(args.model)
        sock.listen()
        if args.ready:
            args.ready.write_text(str(port))
        else:
            print(f"试玩服务 http://127.0.0.1:{port}", flush=True)
        uvicorn.Server(uvicorn.Config(app, access_log=False, log_level="error")).run(
            sockets=[sock]
        )


if __name__ == "__main__":
    main()
