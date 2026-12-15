"""Opt-in instrumentation for synthetic playtests. Do not persist prompts or user history."""

from contextvars import ContextVar
from pathlib import Path
import time
import json


def install(dialogue, path):
    respond, ask = dialogue.respond, dialogue.ask
    attempts = ContextVar("attempts", default=None)

    async def call(system, data, *args, speech=False, **kw):
        if not speech or attempts.get() is None:
            return await ask(system, data, *args, speech=speech, **kw)
        row = dict(
            message=data.get("新消息", data.get("你刚发现的事")),
            line="",
            reason=data.get("重写", ""),
        )
        attempts.get().append(row)
        start = time.perf_counter()
        try:
            output = await ask(system, data, *args, speech=speech, **kw)
            row["line"] = output.get("line", "")
            return output
        except Exception as error:
            row["error"] = type(error).__name__
            raise
        finally:
            row["ms"] = round(1000 * (time.perf_counter() - start))

    async def turn(current, actor, channel, *args, **kw):
        rows = []
        token = attempts.set(rows)
        node = current.session.state.node
        start = time.perf_counter()
        try:
            response = await respond(current, actor, channel, *args, **kw)
            elapsed = round(1000 * (time.perf_counter() - start))
            if rows or response.get("fallback"):
                with Path(path).open("a", encoding="utf8") as out:
                    print(
                        json.dumps(
                            dict(
                                node=node,
                                actor=actor,
                                channel=channel,
                                attempts=rows,
                                ms=elapsed,
                                line=response["line"],
                                fallback=bool(response.get("fallback")),
                            ),
                            ensure_ascii=False,
                        ),
                        file=out,
                    )
            return response
        finally:
            attempts.reset(token)

    dialogue.ask = call
    dialogue.respond = turn
