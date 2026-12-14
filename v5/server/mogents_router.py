"""Monet + Mogents Narrative & Agent-Node Execution Router mounted into `Momo/v5/server/app.py`.

Bridges `Momo/Monet` (SSOT orchestration registry & Bright-Space constellation) and
`Momo/Mogents` (decoupled Agent Node Action Executor) with `Momo`'s:
- `tools/_keys.py` (`load_llm()`)
- `sessionlog.py` (per-session transcript record, zero IPs)
- `board.py` & `/api/name` (`NameVerdict` accompaniment board vetting)
- Session-persistent taint & seeded 1F door authority (`/api/mogents/session-state`, `/api/mogents/verify-door`)
- Server-gated dynamic Bright-Space Constellation (`/api/mogents/bright-space`, `/api/mogents/bright-space/view`)
- Zero-player-text process log discipline (`ww5` / `mogents` loggers never log raw chat or nicknames).
"""
from __future__ import annotations

import asyncio
from functools import lru_cache
import logging
from pathlib import Path
import random
import sys
import threading
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

import sessionlog
from schemas import NameVerdict

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
MONET_ROOT = REPO_ROOT / "Monet"
MOGENTS_ROOT = REPO_ROOT / "Mogents"
TOOLS_ROOT = REPO_ROOT / "tools"

for p in (MONET_ROOT, MOGENTS_ROOT, TOOLS_ROOT):
    sp = str(p)
    if sp not in sys.path:
        sys.path.insert(0, sp)

import _keys  # noqa: E402
from monet import (  # noqa: E402
    MonetRegistry,
    project_omega_bright_space,
    render_omega_bright_space_html,
)
from monet.catalog.momo_v5 import build_momo_v5_registry  # noqa: E402
from mogents.bridge import MogentsSessionManager  # noqa: E402
from mogents.config import LLMConfig, load_llm_config  # noqa: E402
from mogents.llm_client import MinimalLLMClient  # noqa: E402
from mogents.monet_contract import (  # noqa: E402
    UnregisteredMonetContractError,
    get_monet_choice_plan,
)
from mogents.server import (  # noqa: E402
    CheckpointReq,
    ClassifyChoiceReq,
    ExecuteNodeReq,
    ForgetReq,
    GhostPenReq,
    MogentsTurnReq,
    NicknameReq,
    SessionInitReq,
)

log = logging.getLogger("ww5")

_mgr_lock = threading.RLock()
_manager: MogentsSessionManager | None = None
_session_authority: dict[str, dict[str, Any]] = {}


@lru_cache(maxsize=1)
def get_monet_registry() -> MonetRegistry:
    """Loads and freezes the authoritative Monet registry once per server process."""
    return build_momo_v5_registry(freeze=True)


class SessionStateSyncReq(BaseModel):
    sid: str = ""
    seed: int | None = None
    active_slot: int | None = None
    door_pin: str | None = None
    door_pin_ranks: dict[str, int] | None = None
    true_room: str | None = None
    exited_actors: list[str] | None = None
    qbox_solution_not_asked: bool | None = None
    door_1f_first_try: bool | None = None
    non_true_rooms_entered: int | None = None
    saw_1f_inner_notice: bool | None = None
    reset_taints: bool = False


class ExtendedVerifyDoorReq(BaseModel):
    sid: str = ""
    code: str = ""
    used_key: bool = False
    entered_room: str = ""
    exited_actors: list[str] | None = None


class SessionExecuteNodeReq(ExecuteNodeReq):
    sid: str = ""


def _derive_seeded_pin(seed: int) -> tuple[str, dict[str, int]]:
    """Deterministic fallback generator for 4 distinct ranks in 1..9 ordered Day 0 -> 412 -> 655 -> 868."""
    rng = random.Random(int(seed) & 0xFFFFFFFF)
    ranks = rng.sample(list(range(1, 10)), 4)
    pin_ranks = {
        "host0": ranks[0],
        "juzi412": ranks[1],
        "ayou655": ranks[2],
        "xiaolin868": ranks[3],
    }
    pin = f"{ranks[0]}{ranks[1]}{ranks[2]}{ranks[3]}"
    return pin, pin_ranks


def _get_or_init_auth(sid: str, seed: int | None = None) -> dict[str, Any]:
    eff_sid = (sid or "").strip()[:48] or "default_session"
    with _mgr_lock:
        rec = _session_authority.get(eff_sid)
        if rec is None:
            eff_seed = int(seed) if seed is not None else 20261213
            pin, ranks = _derive_seeded_pin(eff_seed)
            rec = {
                "sid": eff_sid,
                "seed": eff_seed,
                "active_slot": 1,
                "door_pin": pin,
                "door_pin_ranks": ranks,
                "true_room": "0411",
                "exited_actors": [],
                "door_attempts": [],
                "monet_trace": [],
                # Monotonic session-level taints (immune to save-slot reloads within a session!)
                "qbox_solution_not_asked": True,
                "door_1f_first_try": True,
                "non_true_rooms_entered": 0,
                "saw_1f_inner_notice": False,
                "door_1f_unlocked": False,
                "pushed_true_room": False,
            }
            _session_authority[eff_sid] = rec
        return rec


def _is_pure_bright_space_unlocked(rec: dict[str, Any]) -> bool:
    return (
        bool(rec.get("door_1f_unlocked"))
        and bool(rec.get("pushed_true_room"))
        and bool(rec.get("qbox_solution_not_asked"))
        and len(rec.get("exited_actors") or []) == 0
        and bool(rec.get("door_1f_first_try"))
        and int(rec.get("non_true_rooms_entered") or 0) == 0
    )


def _public_auth_view(rec: dict[str, Any]) -> dict[str, Any]:
    pin = str(rec.get("door_pin") or "")
    worn = sorted({ch for ch in pin if ch.isdigit()})
    return {
        "ok": True,
        "sid": rec["sid"],
        "seed": rec["seed"],
        "activeSlot": rec["active_slot"],
        "doorPinRanks": dict(rec.get("door_pin_ranks") or {}),
        "wornDigits": worn,
        "trueRoom": rec.get("true_room") or "0411",
        "exitedActors": list(rec.get("exited_actors") or []),
        "doorAttemptsCount": len(rec.get("door_attempts") or []),
        "monetTraceCount": len(rec.get("monet_trace") or []),
        "taints": {
            "qboxSolutionNotAsked": bool(rec["qbox_solution_not_asked"]),
            "door1fFirstTry": bool(rec["door_1f_first_try"]),
            "nonTrueRoomsEntered": int(rec["non_true_rooms_entered"]),
            "saw1fInnerNotice": bool(rec["saw_1f_inner_notice"]),
        },
    }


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



def is_registered_action_request(text: str) -> bool:
    """Returns True when player text matches one of the 155 registered Motions primitives or composable 5-channel action demands."""
    raw = (text or "").strip()
    if not raw:
        return False
    from mogents.systems.action_requests import is_unmapped_action_demand, match_player_action_request
    return bool(
        match_player_action_request(raw, allow_generic_fallback=False) is not None
        or is_unmapped_action_demand(raw)
    )


def forget(pid_or_sid: str) -> bool:
    """Clears in-memory Mogents session state when `/api/forget` or `/api/board/forget` runs."""
    removed_auth = False
    if pid_or_sid:
        with _mgr_lock:
            removed_auth = _session_authority.pop(pid_or_sid.strip()[:48], None) is not None
    if _manager is None or not pid_or_sid:
        return removed_auth
    return bool(_manager.forget_session(pid_or_sid) or removed_auth)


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

    reg = get_monet_registry()
    report = reg.freeze()
    pre = CorpusPrechecker()
    active = _manager.active_session_count if _manager is not None else 0
    return {
        "ok": True,
        "engine": "mogents",
        "role": "monet_ssot+mogents_agent_executor",
        "version": "0.6.0",
        "monet_version": reg.version,
        "monet_supernodes": report.supernode_count,
        "monet_choices": report.choice_branch_count,
        "monet_motions": report.motion_count,
        "parallel_channels": 5,
        "corpus_triggers": len(pre.exact_map),
        "copypasta_templates": len(pre.templates),
        "requested_actions_catalog": len(ACTION_CATALOG_84),
        "default_fallback_action": DEFAULT_FALLBACK_ACTION_ID,
        "active_sessions": active,
    }


@router.post("/classify-choice")
async def mogents_classify_choice(req: ClassifyChoiceReq) -> dict[str, Any]:
    mgr = get_manager()
    try:
        return await asyncio.to_thread(
            mgr.classify_monet_choice,
            node_id=req.node_id,
            player_text=req.text,
            channel=req.channel,
            candidates=req.candidates,
            recent_context=req.recent_context,
            sid=req.sid,
        )
    except UnregisteredMonetContractError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/execute-node")
async def mogents_execute_node(req: SessionExecuteNodeReq) -> dict[str, Any]:
    mgr = get_manager()
    try:
        out = await asyncio.to_thread(
            mgr.execute_monet_node,
            choice_id=req.choice_id,
            plan=req.plan,
            player_text=req.text,
            epistemic_views=req.epistemic_views,
            possessed_actors=req.possessed_actors,
            sid=req.sid,
            proprioception=req.proprioception,
            detected_player_fact=req.detected_player_fact,
        )
    except UnregisteredMonetContractError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    cid = str(out.get("choice_id") or "")
    if req.sid and cid:
        plan_tpl = get_monet_choice_plan(cid)
        muts = plan_tpl.get("applied_mutations") or {}
        with _mgr_lock:
            rec = _get_or_init_auth(req.sid)
            if cid not in rec["monet_trace"]:
                rec["monet_trace"].append(cid)
            if muts.get("qbox_solution_clean") == "TAINTED_ASKED":
                rec["qbox_solution_not_asked"] = False
    return out


@router.post("/session")
async def mogents_session(req: SessionInitReq | None = None) -> dict[str, Any]:
    mgr = get_manager()
    payload = req or SessionInitReq()
    entry = await asyncio.to_thread(mgr.create_session, sid=payload.sid or None, seed=payload.seed)
    summary = await asyncio.to_thread(mgr.public_session_summary, entry.sid)
    rec = _get_or_init_auth(entry.sid, payload.seed)
    summary["taints"] = _public_auth_view(rec)["taints"]
    summary["doorPinRanks"] = dict(rec["door_pin_ranks"])
    return summary


@router.get("/session-state")
async def mogents_get_session_state(sid: str = Query("default_session")) -> dict[str, Any]:
    rec = _get_or_init_auth(sid)
    return _public_auth_view(rec)


@router.post("/session-state")
async def mogents_sync_session_state(req: SessionStateSyncReq) -> dict[str, Any]:
    with _mgr_lock:
        rec = _get_or_init_auth(req.sid, req.seed)
        if req.reset_taints:
            rec["qbox_solution_not_asked"] = True
            rec["door_1f_first_try"] = True
            rec["non_true_rooms_entered"] = 0
            rec["saw_1f_inner_notice"] = False
            rec["door_attempts"] = []
            rec["door_1f_unlocked"] = False
            rec["pushed_true_room"] = False
            rec["monet_trace"] = []
        if req.seed is not None:
            rec["seed"] = int(req.seed)
        if req.active_slot is not None and 1 <= int(req.active_slot) <= 6:
            rec["active_slot"] = int(req.active_slot)
        if req.door_pin and len(req.door_pin.strip()) == 4 and req.door_pin.strip().isdigit():
            pin = req.door_pin.strip()
            if all(ch != "0" for ch in pin) and len(set(pin)) == 4:
                rec["door_pin"] = pin
        if req.door_pin_ranks and isinstance(req.door_pin_ranks, dict):
            _rk_map = {"host0": "host0", "day0_host": "host0", "juzi412": "juzi412", "day412_juzi": "juzi412", "ayou655": "ayou655", "day655_ayou": "ayou655", "xiaolin868": "xiaolin868", "day868_xiaolin": "xiaolin868"}
            cleaned = {
                _rk_map[k]: int(v)
                for k, v in req.door_pin_ranks.items()
                if k in _rk_map and isinstance(v, (int, float)) and 1 <= int(v) <= 9
            }
            if len(cleaned) == 4 and len(set(cleaned.values())) == 4:
                rec["door_pin_ranks"] = cleaned
                rec["door_pin"] = f"{cleaned['host0']}{cleaned['juzi412']}{cleaned['ayou655']}{cleaned['xiaolin868']}"
        if req.true_room:
            rm = str(req.true_room).strip().replace(":", "")
            if len(rm) == 3 and rm.isdigit():
                rm = "0" + rm
            if len(rm) == 4 and rm.isdigit():
                rec["true_room"] = rm
        if req.exited_actors is not None:
            rec["exited_actors"] = [str(x).strip()[:16] for x in req.exited_actors if str(x).strip()][:4]

        # Monotonic session-level taint merges (reloading an old slot cannot scrub taints!)
        if req.qbox_solution_not_asked is False:
            rec["qbox_solution_not_asked"] = False
        if req.door_1f_first_try is False:
            rec["door_1f_first_try"] = False
        if req.non_true_rooms_entered is not None:
            rec["non_true_rooms_entered"] = max(int(rec["non_true_rooms_entered"]), max(0, int(req.non_true_rooms_entered)))
        if req.saw_1f_inner_notice is True:
            rec["saw_1f_inner_notice"] = True

        if _manager is not None and req.sid:
            try:
                _manager.manage_checkpoint(
                    sid=rec["sid"],
                    action="sync_flags",
                    flags={
                        "qbox_solution_not_asked": rec["qbox_solution_not_asked"],
                        "door_1f_first_try": rec["door_1f_first_try"],
                        "non_true_rooms_entered": rec["non_true_rooms_entered"],
                        "saw_1f_inner_notice": rec["saw_1f_inner_notice"],
                    },
                )
            except Exception:
                pass

        return _public_auth_view(rec)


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
        proprioception=req.proprioception,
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
        proprioception=req.proprioception,
    )
    try:
        st_flags = ((out.get("state") or {}).get("taints") or {})
        mog_deltas = (out.get("mogents") or {}).get("state_deltas") or []
        mog_bucket = (out.get("mogents") or {}).get("matched_bucket") or ""
        if (
            st_flags.get("qbox_solution_not_asked") is False
            or "audit:asked_cipher_ever=True" in mog_deltas
            or mog_bucket in ("cipher_metaphor_clue", "underworld_retreat_exact_cipher", "host_room_sensory_cues")
        ):
            with _mgr_lock:
                _get_or_init_auth(req.sid)["qbox_solution_not_asked"] = False
    except Exception:
        pass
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
    rec = _get_or_init_auth(req.sid)
    merged_flags = dict(req.flags or {})
    with _mgr_lock:
        if merged_flags.get("qbox_solution_not_asked") is False:
            rec["qbox_solution_not_asked"] = False
        if merged_flags.get("door_1f_first_try") is False:
            rec["door_1f_first_try"] = False
        if "non_true_rooms_entered" in merged_flags:
            rec["non_true_rooms_entered"] = max(int(rec["non_true_rooms_entered"]), int(merged_flags["non_true_rooms_entered"] or 0))
        if merged_flags.get("saw_1f_inner_notice") is True:
            rec["saw_1f_inner_notice"] = True

    res = await asyncio.to_thread(
        mgr.manage_checkpoint,
        sid=req.sid,
        action=req.action,
        slot=req.slot,
        flags=merged_flags,
    )
    if req.action == "restore":
        await asyncio.to_thread(
            mgr.manage_checkpoint,
            sid=req.sid,
            action="sync_flags",
            slot=req.slot,
            flags={
                "qbox_solution_not_asked": rec["qbox_solution_not_asked"],
                "door_1f_first_try": rec["door_1f_first_try"],
                "non_true_rooms_entered": rec["non_true_rooms_entered"],
                "saw_1f_inner_notice": rec["saw_1f_inner_notice"],
            },
        )
    res["taints"] = _public_auth_view(rec)["taints"]
    return res


@router.post("/verify-door")
async def mogents_verify_door(req: ExtendedVerifyDoorReq) -> dict[str, Any]:
    with _mgr_lock:
        rec = _get_or_init_auth(req.sid)
        if req.exited_actors is not None:
            rec["exited_actors"] = [str(x).strip()[:16] for x in req.exited_actors if str(x).strip()][:4]

        code = (req.code or "").strip()[:8]
        if req.used_key:
            rec["door_1f_first_try"] = False
            rec["door_1f_unlocked"] = True
            matched = True
        elif code:
            rec["door_attempts"].append(code)
            matched = code == rec["door_pin"]
            if not matched:
                rec["door_1f_first_try"] = False
            else:
                rec["door_1f_unlocked"] = True
        else:
            matched = bool(rec["door_1f_unlocked"])

        if req.entered_room:
            rm = str(req.entered_room).strip().replace(":", "")
            if len(rm) == 3 and rm.isdigit():
                rm = "0" + rm
            if rm and rm != rec["true_room"]:
                rec["non_true_rooms_entered"] = int(rec["non_true_rooms_entered"]) + 1
            elif rm and rm == rec["true_room"] and rec["door_1f_unlocked"]:
                rec["pushed_true_room"] = True

        pure_4_gates = (
            bool(rec["qbox_solution_not_asked"])
            and len(rec["exited_actors"]) == 0
            and bool(rec["door_1f_first_try"])
            and int(rec["non_true_rooms_entered"]) == 0
        )

        return {
            "ok": True,
            "sid": rec["sid"],
            "matched": matched,
            "unlocked": bool(rec["door_1f_unlocked"]),
            "attempts": len(rec["door_attempts"]),
            "door_1f_first_try": bool(rec["door_1f_first_try"]),
            "pure_route_qualified": bool(matched and pure_4_gates),
            "bright_space_ready": _is_pure_bright_space_unlocked(rec),
            "taints": _public_auth_view(rec)["taints"],
        }


def _build_bright_space_projection_for_session(sid: str) -> dict[str, Any]:
    with _mgr_lock:
        rec = _get_or_init_auth(sid)
        if not _is_pure_bright_space_unlocked(rec):
            raise HTTPException(status_code=403, detail="bright_space_locked")
        reg = get_monet_registry()
        chosen = list(rec.get("monet_trace") or [])
        if not chosen:
            chosen = list(reg.preset_traces["trace_omega"].chosen_branch_ids)
        elif "end.omega.push_true_door_enter_bright_space" not in chosen:
            chosen.append("end.omega.push_true_door_enter_bright_space")
        rm = str(rec.get("true_room") or "0411")
        dur_room = f"{rm[:2]}:{rm[2:]}" if len(rm) == 4 else rm
        pin = str(rec.get("door_pin") or "")
        worn = [int(ch) for ch in sorted({c for c in pin if c.isdigit()})]
        seed = int(rec.get("seed") or 20261213)

    return project_omega_bright_space(
        reg,
        chosen,
        run_seed=seed,
        door_1f_password=pin,
        day0_duration_room=dur_room,
        worn_digits=worn,
    )


@router.get("/bright-space")
async def mogents_bright_space_json(sid: str = Query(...)) -> dict[str, Any]:
    projected = await asyncio.to_thread(_build_bright_space_projection_for_session, sid)
    sessionlog.srv(sid, "srv:mogents:bright_space", 5, ok=True, nodes=len(projected["visited_supernodes"]))
    return {"ok": True, "projection": projected}


@router.get("/bright-space/view", response_class=HTMLResponse)
async def mogents_bright_space_html(sid: str = Query(...)) -> HTMLResponse:
    def _render() -> str:
        projected = _build_bright_space_projection_for_session(sid)
        return render_omega_bright_space_html(get_monet_registry(), projected)

    html = await asyncio.to_thread(_render)
    sessionlog.srv(sid, "srv:mogents:bright_space_view", 5, ok=True)
    return HTMLResponse(content=html, headers={"Cache-Control": "no-store"})


@router.get("/ledger")
@router.get("/state")
async def mogents_ledger_alias(sid: str = Query("default_session")) -> dict[str, Any]:
    rec = _get_or_init_auth(sid)
    view = _public_auth_view(rec)
    t = view.get("taints") or {}
    exited = list(view.get("exitedActors") or [])
    omega_ok = bool(
        t.get("qboxSolutionNotAsked", True)
        and t.get("door1fFirstTry", True)
        and int(t.get("nonTrueRoomsEntered", 0)) == 0
        and len(exited) == 0
    )
    return {
        "ok": True,
        "sid": view.get("sid", sid),
        "qbox_solution_not_asked": bool(t.get("qboxSolutionNotAsked", True)),
        "door_1f_first_try": bool(t.get("door1fFirstTry", True)),
        "non_true_rooms_entered": int(t.get("nonTrueRoomsEntered", 0)),
        "saw_1f_inner_notice": bool(t.get("saw1fInnerNotice", False)),
        "exited_actors": exited,
        "door_pin_ranks": view.get("doorPinRanks", {}),
        "true_room": view.get("trueRoom", "0411"),
        "omega_eligible": omega_ok,
    }


@router.post("/forget")
async def mogents_forget(req: ForgetReq) -> dict[str, Any]:
    removed = forget(req.sid or req.pid)
    return {"ok": True, "removed": removed}
