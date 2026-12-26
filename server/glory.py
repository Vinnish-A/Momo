"""Run with MOMO_STATE=<isolated directory> python3 -m server.glory."""

import asyncio
import json
import os
from pathlib import Path
import secrets
import sys
from tempfile import NamedTemporaryFile
from weakref import WeakValueDictionary

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "Monet"), str(ROOT / "Mogents")]
from monet.glory import Game, CAST  # noqa: E402
from mogents import glory  # noqa: E402
from mogents.monet_contract import glory_view  # noqa: E402

api = APIRouter()
STATE = Path(os.environ["MOMO_STATE"]) / "glory"
MODE = os.getenv("GLORY_MODE", "local")
STATE.mkdir(parents=True, exist_ok=True)
locks = WeakValueDictionary()


class Move(BaseModel, extra="forbid"):
    op: str
    revision: int
    target: str = Field(default="", max_length=24)
    text: str = Field(default="", max_length=320)


def save(path, revision, game):
    with NamedTemporaryFile("w", dir=STATE, delete=False, encoding="utf-8") as f:
        json.dump([revision, game.save()], f, ensure_ascii=False)
    os.replace(f.name, path)
    return game.screen() | dict(revision=revision, mode=MODE)


def load(sid):
    if len(sid) != 32 or not all(c in "0123456789abcdef" for c in sid):
        raise HTTPException(404)
    path = STATE / (sid + ".json")
    if not path.is_file():
        raise HTTPException(404)
    revision, data = json.loads(path.read_text(encoding="utf-8"))
    return path, revision, Game.restore(data)


@api.post("/api/glory")
def start():
    sid = secrets.token_hex(16)
    return save(STATE / (sid + ".json"), 0, Game(secrets.randbits(32))) | {"sid": sid}


@api.get("/api/glory/{sid}")
def read(sid: str):
    _, rev, g = load(sid)
    return g.screen() | dict(revision=rev, mode=MODE)


async def step(g):
    g.advance()
    if MODE == "model":
        for key, topic in g.box_intents.items():
            if topic is None:
                g.box_intents[key] = await glory.classify_question(
                    g.events[int(key) - 1]["text"]
                )
        for actor, ref, text in g.reviewable():
            result = await glory.classify_dm(glory_view(g, actor), text)
            g.resolve_dm(actor, ref, *result)
    views = [glory_view(g, a) for a in CAST]
    actor = glory.choose_actor(views, g.last)
    if actor:
        v = next(v for v in views if v["actor"] == actor)
        pick = await glory.propose(v, mode=MODE)
        g.schedule(actor, pick)
        if actor == "newcomer" and v["actions"][pick["index"]]["kind"] == "enter":
            guesses = await glory.plan_route(g.entrance_view(), mode=MODE)
            g.clues = g.verify_clues(guesses)


@api.post("/api/glory/{sid}")
async def move(sid: str, m: Move):
    async with locks.setdefault(sid, asyncio.Lock()):
        path, rev, g = load(sid)
        if rev != m.revision:
            raise HTTPException(409, "stale revision")
        try:
            if m.op == "tick":
                if g.session.stage()["ending"]:
                    raise ValueError("finished")
                await step(g)
            else:
                intent = (
                    await glory.interpret(m.text, mode=MODE) if m.op == "gray" else ""
                )
                g.player(m.op, m.target, m.text, intent)
        except ValueError as e:
            raise HTTPException(422, str(e)) from e
        except RuntimeError as e:
            raise HTTPException(503, "session paused") from e
        return save(path, rev + 1, g)


app = FastAPI(docs_url=None, redoc_url=None)
app.include_router(api)
app.mount("/models", StaticFiles(directory=ROOT / "Motions/site/models"))
app.mount("/motions", StaticFiles(directory=ROOT / "Motions/site"))
for name in (
    "room",
    "games",
    "vr",
    "scene",
    "eye",
    "scare",
    "breach",
    "real",
    "phone",
    "vol",
):
    app.mount(
        "/img/" + name,
        StaticFiles(directory=ROOT / "Motions/assets/momo-games/img" / name),
    )
for name in ("glory", "js", "css", "vendor", "img", "fonts", "audio", "data"):
    app.mount("/" + name, StaticFiles(directory=ROOT / "site" / name, html=True))

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="127.0.0.1",
        port=int(os.getenv("GLORY_PORT", "8764")),
        access_log=False,
    )
