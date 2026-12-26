"""Local-only opening and multi-view prototype. No accounts or save files."""

from pathlib import Path
import json
import os

from fastapi import FastAPI
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
MOTIONS = ROOT / "Motions"
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/")
def root():
    return RedirectResponse("/glory/")


@app.get("/script.json")
def script():
    return FileResponse(
        ROOT / "Monet/scripts/glory-prototype/web.json",
        headers={"Cache-Control": "no-store"},
    )


@app.get("/episodes.json")
def episodes():
    data = json.loads((ROOT / "Monet/assets/vods.json").read_text(encoding="utf8"))
    shelves = []
    for row in data["vods"]:
        if row["day"] not in (1029, 1024, 1019, 1000, 868):
            continue
        info = {k: row[k] for k in ("id", "title", "day", "durSec", "desc")}
        if row["day"] == 868:
            info["acts"] = [
                dict(act, at=moment["at"]+act["dt"])
                for moment in row["moments"] for act in moment.get("acts", [])
            ]
        shelves.append(info)
    return shelves


app.mount("/glory", StaticFiles(directory=ROOT / "prototypes/glory", html=True))
app.mount("/motions", StaticFiles(directory=MOTIONS / "site"))
app.mount("/models", StaticFiles(directory=MOTIONS / "site/models"))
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
        "/img/" + name, StaticFiles(directory=MOTIONS / "assets/momo-games/img" / name)
    )
for name in ("js", "css", "vendor", "img", "fonts", "audio", "data"):
    app.mount("/" + name, StaticFiles(directory=SITE / name))

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="127.0.0.1",
        port=int(os.getenv("GLORY_PORT", "18427")),
        access_log=False,
        ssl_certfile=os.environ.get("GLORY_CERT"),
        ssl_keyfile=os.environ.get("GLORY_CERT_KEY"),
    )
