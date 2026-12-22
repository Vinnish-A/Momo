"""Opt-in record of every spoken line in a synthetic playtest: what was asked, each try, why it was rewritten."""

from contextvars import ContextVar
from pathlib import Path
import json
import time


def install(dialogue, path):
    speak, ask = dialogue.speak, dialogue.ask
    tries = ContextVar("tries", default=None)

    async def call(system, data, *args, speech=False, **kw):
        rows = tries.get()
        if not speech or rows is None:
            return await ask(system, data, *args, speech=speech, **kw)
        row = dict(message=data.get("新消息", data.get("你刚发现的事")), reason=data.get("重写", ""))
        rows.append(row)
        start = time.perf_counter()
        try:
            output = await ask(system, data, *args, speech=speech, **kw)
            row.update({k: v for k, v in output.items() if k != "react"})
            return output
        except Exception as error:
            row["error"] = type(error).__name__
            raise
        finally:
            row["ms"] = round(1000 * (time.perf_counter() - start))

    async def turn(current, actor, channel, *args, **kw):
        rows = []
        token = tries.set(rows)
        node = current.session.state.node
        response = None
        try:
            response = await speak(current, actor, channel, *args, **kw)
            return response
        finally:
            tries.reset(token)
            if rows:
                with Path(path).open("a", encoding="utf8") as out:
                    print(
                        json.dumps(
                            dict(node=node, actor=actor, channel=channel, tries=rows, result=response),
                            ensure_ascii=False,
                            default=str,
                        ),
                        file=out,
                    )

    dialogue.ask = call
    dialogue.speak = turn
