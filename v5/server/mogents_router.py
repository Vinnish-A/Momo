"""Mogents Narrative & Anti-Deconstruction Router mounted into `Momo/v5/server/app.py`.

Bridges `Momo/Mogents` submodule (`mogents.bridge` + `mogents.server`) with `Momo`'s:
- `tools/_keys.py` (`load_llm()`)
- `sessionlog.py` (per-session transcript record, zero IPs)
- `board.py` & `/api/name` (`NameVerdict` accompaniment board vetting)
- Zero-player-text process log discipline (`ww5` / `mogents` loggers never log raw chat or nicknames).
"""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path
import sys
import threading
from typing import Any

from fastapi import APIRouter

import sessionlog
from schemas import NameVerdict

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
MOGENTS_ROOT = REPO_ROOT / "Mogents"
TOOLS_ROOT = REPO_ROOT / "tools"

for p in (MOGENTS_ROOT, TOOLS_ROOT):
    sp = str(p)
    if sp not in sys.path:
        sys.path.insert(0, sp)

import _keys  # noqa: E402
from mogents.bridge import MogentsSessionManager  # noqa: E402
from mogents.config import LLMConfig, load_llm_config  # noqa: E402
from mogents.llm_client import MinimalLLMClient  # noqa: E402
from mogents.server import (  # noqa: E402
    CheckpointReq,
    ForgetReq,
    GhostPenReq,
    MogentsTurnReq,
    NicknameReq,
    SessionInitReq,
    VerifyDoorReq,
)

log = logging.getLogger("ww5")

_mgr_lock = threading.RLock()
_manager: MogentsSessionManager | None = None


def set_manager(mgr: MogentsSessionManager | None) -> None:
    """Test hook allowing deterministic fake LLM injection without touching disk secrets."""
    global _manager
    with _mgr_lock:
        _manager = mgr


def get_manager() -> MogentsSessionManager:
    """Lazily initializes `MogentsSessionManager` using `Momo`'s `tools/_keys.py` or `Mogents` env/secrets."""
    global _manager
    if _manager is not None:
        return _manager
    with _mgr_lock:
        if _manager is not None:
            return _manager
        try:
            base_url, api_key, model = _keys.load_llm()
            cfg = LLMConfig(base_url=str(base_url).rstrip("/"), api_key=str(api_key), model=str(model or "deepseek-flash"))
        except Exception:
            cfg = load_llm_config()
        _manager = MogentsSessionManager(llm=MinimalLLMClient(cfg), enable_live_probe=True)
        return _manager


def forget(pid_or_sid: str) -> bool:
    """Clears in-memory Mogents session state when `/api/forget` or `/api/board/forget` runs."""
    if _manager is None or not pid_or_sid:
        return False
    return _manager.forget_session(pid_or_sid)


async def check_name_for_momo(name: str, *, sid: str = "") -> tuple[NameVerdict, dict[str, Any]]:
    """Unified nickname check for `/api/name`, returning both Momo's `NameVerdict` and extended Mogents metadata."""
    mgr = get_manager()
    eff_sid = (sid or "").strip()[:48] or f"anon_name_{abs(hash(name)) % 100000}"
    raw = await asyncio.to_thread(mgr.review_nickname, sid=eff_sid, nickname=name[:16])
    verdict_model = NameVerdict(
        verdict=raw.get("verdict", "ok"),
        category=raw.get("category", "none"),
        confidence=float(raw.get("confidence", 0.9)),
        reading=str(raw.get("reading", ""))[:60],
        looks_real=bool(raw.get("looks_real", raw.get("verdict") == "ok")),
    )
    return verdict_model, raw


router = APIRouter(prefix="/api/mogents", tags=["mogents"])


@router.get("/health")
async def mogents_health() -> dict[str, Any]:
    from mogents.corpus_hook import CorpusPrechecker
    from mogents.systems.action_requests import ACTION_CATALOG_84, DEFAULT_FALLBACK_ACTION_ID

    pre = CorpusPrechecker()
    active = _manager.active_session_count if _manager is not None else 0
    return {
        "ok": True,
        "engine": "mogents",
        "version": "0.4.0",
        "parallel_channels": 5,
        "corpus_triggers": len(pre.exact_map),
        "copypasta_templates": len(pre.templates),
        "requested_actions_catalog": len(ACTION_CATALOG_84),
        "default_fallback_action": DEFAULT_FALLBACK_ACTION_ID,
        "active_sessions": active,
    }


@router.post("/session")
async def mogents_session(req: SessionInitReq | None = None) -> dict[str, Any]:
    mgr = get_manager()
    payload = req or SessionInitReq()
    entry = await asyncio.to_thread(mgr.create_session, sid=payload.sid or None, seed=payload.seed)
    return await asyncio.to_thread(mgr.public_session_summary, entry.sid)


def _record_sessionlog(sid: str, kind: str, stage: int | None, out: dict[str, Any]) -> None:
    if not sid or not isinstance(out, dict):
        return
    try:
        beat = out.get("beat") or {}
        d: dict[str, Any] = {
            "kind": kind,
            "ok": bool(out.get("ok")),
            "ms": out.get("ms", 0),
        }
        if beat.get("reply"):
            d["reply"] = beat["reply"]
        if beat.get("viewers"):
            d["viewers"] = [{"name": v.get("name"), "text": v.get("text")} for v in beat["viewers"] if isinstance(v, dict)]
        if out.get("scheduled_effectors"):
            d["effectors"] = [e.get("effector_id") for e in out["scheduled_effectors"] if isinstance(e, dict)]
        sessionlog.srv(sid, f"srv:mogents:{kind}", stage, **d)
    except Exception as exc:
        log.info("sessionlog mogents error %s", type(exc).__name__)


@router.post("/turn")
async def mogents_turn(req: MogentsTurnReq) -> dict[str, Any]:
    txt = req.resolved_text()
    if not txt:
        return {"ok": False, "why": "empty"}
    mgr = get_manager()
    out = await asyncio.to_thread(
        mgr.run_turn,
        sid=req.sid,
        player_text=txt,
        channel=req.resolved_channel(),
        mode=req.mode,
        refresh_ghost_pen=req.refresh_ghost_pen,
        target_at=req.to,
        stage=req.stage,
        elapsed_sec=req.elapsed_sec,
        rooster_crowed=req.rooster_crowed,
        chair_empty=req.chair_empty,
        tablemate_active=req.tablemate_active,
        alive_regulars=req.alive,
        known_facts=req.facts,
        momo_state=req.state,
    )
    _record_sessionlog(req.sid, req.resolved_channel(), req.stage, out)
    return out


@router.post("/qbox")
async def mogents_qbox(req: MogentsTurnReq) -> dict[str, Any]:
    txt = req.resolved_text()
    if not txt:
        return {"ok": False, "why": "empty"}
    mgr = get_manager()
    out = await asyncio.to_thread(
        mgr.run_turn,
        sid=req.sid,
        player_text=txt,
        channel="qbox",
        mode="two_stage",
        refresh_ghost_pen=req.refresh_ghost_pen,
        stage=req.stage,
        elapsed_sec=req.elapsed_sec,
        rooster_crowed=req.rooster_crowed,
        chair_empty=req.chair_empty,
        tablemate_active=req.tablemate_active,
        alive_regulars=req.alive,
        known_facts=req.facts,
        momo_state=req.state,
    )
    _record_sessionlog(req.sid, "qbox", req.stage, out)
    return out


@router.post("/nickname")
async def mogents_nickname(req: NicknameReq) -> dict[str, Any]:
    raw = req.resolved_name()
    if not raw:
        return {
            "verdict": "reject",
            "category": "junk",
            "confidence": 1.0,
            "accepted": False,
            "mogents_category": "format",
            "ui_tier": 0,
            "ui_message": "名字控制在 1 到 12 个字之间，不要带链接或表情",
        }
    mgr = get_manager()
    return await asyncio.to_thread(mgr.review_nickname, sid=req.sid, nickname=raw)


@router.post("/ghost-pen")
async def mogents_ghost_pen(req: GhostPenReq) -> dict[str, Any]:
    mgr = get_manager()
    return await asyncio.to_thread(mgr.generate_ghost_pen, sid=req.sid, use_llm=req.use_llm)


@router.post("/checkpoint")
async def mogents_checkpoint(req: CheckpointReq) -> dict[str, Any]:
    mgr = get_manager()
    return await asyncio.to_thread(
        mgr.manage_checkpoint,
        sid=req.sid,
        action=req.action,
        slot=req.slot,
        flags=req.flags,
    )


@router.post("/verify-door")
async def mogents_verify_door(req: VerifyDoorReq) -> dict[str, Any]:
    mgr = get_manager()
    return await asyncio.to_thread(mgr.verify_door, sid=req.sid, entered_code=req.code)


@router.post("/forget")
async def mogents_forget(req: ForgetReq) -> dict[str, Any]:
    removed = forget(req.sid or req.pid)
    return {"ok": True, "removed": removed}
