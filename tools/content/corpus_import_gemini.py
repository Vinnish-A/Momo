#!/usr/bin/env python3
"""Refresh Gemini source evidence while preserving the reviewed entity mappings.

The JSONL mappings and imported entities are the editorial inputs. This command
does not infer aliases or overwrite them with model claims from the source.
Run with --check in CI, or without it after deliberately editing source text.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "corpus/sources/gemini-604.md"
MAPPINGS = ROOT / "corpus/imports/gemini.jsonl"
ENTITIES = ROOT / "corpus/entries/imported.jsonl"
LEGACY = ROOT / "v5/site/data/memes.json"
CORE = {"司凤": "core_sifeng", "滚木": "core_gunmu", "雷霆": "core_leiting", "舒嫩": "core_shunen"}
RELATIONS = {"same_as", "covered_by", "related_to"}
KINDS = {"meme", "slang", "discourse_pattern", "ordinary", "mixed"}
SOURCE_FIELDS = ("id", "source_id", "item_id", "name", "origin_claim", "usage_claim", "source_line")


def parse_source(text: str) -> list[dict]:
    """Extract precisely four opening table rows and the 001–600 table rows."""
    rows: list[dict] = []
    for line_no, line in enumerate(text.splitlines(), 1):
        if not line.startswith("|"):
            continue
        fields = [field.strip() for field in line.strip().strip("|").split("|")]
        first = fields[0].replace("**", "") if fields else ""
        if re.fullmatch(r"\d{3}", first):
            if len(fields) != 4:
                raise ValueError(f"source line {line_no}: expected four table cells")
            item_id, name, origin, usage = first, fields[1].replace("**", ""), fields[2], fields[3]
        elif first in CORE:
            if len(fields) != 3:
                raise ValueError(f"source line {line_no}: expected three opening table cells")
            item_id, name, origin, usage = CORE[first], first, fields[1], fields[2]
        else:
            continue
        rows.append({"id": "gemini_" + item_id, "source_id": "gemini_604", "item_id": item_id,
                     "name": name, "origin_claim": origin, "usage_claim": usage, "source_line": line_no})
    expected = list(CORE.values()) + [f"{n:03d}" for n in range(1, 601)]
    if [r["item_id"] for r in rows] != expected:
        raise ValueError("source must contain the four opening rows followed by unique ordered 001–600")
    return rows


def read_jsonl(path: Path) -> list[dict]:
    rows: list[dict] = []
    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            raise ValueError(f"{path.name}:{line_no}: blank JSONL record")
        row = json.loads(line)
        if not isinstance(row, dict):
            raise ValueError(f"{path.name}:{line_no}: expected an object")
        rows.append(row)
    return rows


def validate(rows: list[dict], entities: list[dict], legacy_ids: set[str]) -> None:
    ids = [e.get("id") for e in entities]
    if len(ids) != len(set(ids)) or any(not isinstance(i, str) or not re.fullmatch(r"g_[a-z0-9_]+", i) for i in ids):
        raise ValueError("imported entity IDs must be unique semantic g_ identifiers")
    if set(ids) & legacy_ids:
        raise ValueError("imported entity ID collides with a legacy ID")
    known_ids = legacy_ids | set(ids)
    expected_items = set(CORE.values()) | {f"{n:03d}" for n in range(1, 601)}
    if len(rows) != 604 or {r.get("item_id") for r in rows} != expected_items:
        raise ValueError("reviewed mappings must cover all 604 source items exactly once")
    reverse: dict[str, set[str]] = {i: set() for i in ids}
    for row in rows:
        item_id = row["item_id"]
        if row.get("id") != "gemini_" + item_id or row.get("source_id") != "gemini_604":
            raise ValueError(f"{item_id}: inconsistent source identity")
        review = row.get("review", {})
        if review.get("status") != "reviewed" or not review.get("reviewer") or not review.get("notes"):
            raise ValueError(f"{item_id}: missing editorial review")
        mappings = row.get("mappings")
        if not isinstance(mappings, list) or not mappings:
            raise ValueError(f"{item_id}: every source item needs a reviewed mapping")
        targets: set[str] = set()
        for link in mappings:
            target = link.get("entity_id")
            if target not in known_ids or target in targets:
                raise ValueError(f"{item_id}: unknown or duplicate entity mapping {target}")
            if link.get("relation") not in RELATIONS or not isinstance(link.get("rationale"), str) or not link["rationale"].strip():
                raise ValueError(f"{item_id}: missing relation or rationale")
            targets.add(target)
            if target in reverse:
                reverse[target].add(item_id)
    for entity in entities:
        eid = entity["id"]
        if entity.get("kind") not in KINDS or entity.get("runtime", "missing") is not None:
            raise ValueError(f"{eid}: invalid kind or runtime must remain null")
        if not all(isinstance(entity.get(f), str) and entity[f].strip() for f in ("canonical", "definition")):
            raise ValueError(f"{eid}: canonical and definition are required")
        aliases = entity.get("aliases")
        if not isinstance(aliases, list) or any(not isinstance(a, str) or not a.strip() for a in aliases) or len(aliases) != len(set(aliases)):
            raise ValueError(f"{eid}: invalid aliases")
        review = entity.get("review", {})
        if review.get("status") != "reviewed" or not review.get("reviewer") or not review.get("notes"):
            raise ValueError(f"{eid}: missing editorial review")
        refs = entity.get("source_refs")
        if not isinstance(refs, list) or not refs:
            raise ValueError(f"{eid}: missing source references")
        if any(r.get("source_id") != "gemini_604" or r.get("item_id") not in expected_items for r in refs):
            raise ValueError(f"{eid}: invalid source reference")
        item_ids = [r["item_id"] for r in refs]
        if len(item_ids) != len(set(item_ids)) or set(item_ids) != reverse[eid]:
            raise ValueError(f"{eid}: source references must equal reverse mapping references")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check source evidence drift without writing files")
    args = parser.parse_args()
    try:
        evidence = parse_source(SOURCE.read_text(encoding="utf-8"))
        reviewed = read_jsonl(MAPPINGS)
        entities = read_jsonl(ENTITIES)
        legacy_ids = {e["id"] for e in json.loads(LEGACY.read_text(encoding="utf-8"))["entries"]}
        validate(reviewed, entities, legacy_ids)
        by_id = {row["item_id"]: row for row in reviewed}
        refreshed = [{**by_id[row["item_id"]], **row} for row in evidence]
        changed = [row["item_id"] for row, old in zip(refreshed, reviewed) if row != old]
        if args.check and changed:
            raise ValueError("source evidence drift: " + ", ".join(changed))
        if not args.check and changed:
            # Only evidence fields change; mapping decisions, reviews, entities and
            # any future editorial fields are retained exactly as authored.
            MAPPINGS.write_text("".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n" for row in refreshed), encoding="utf-8")
        print(json.dumps({"source_items": len(evidence), "reviewed_mappings": len(reviewed),
                          "imported_entities": len(entities), "changed_items": len(changed),
                          "claim_verification": "unverified", "mode": "check" if args.check else "refresh"}, ensure_ascii=False))
        return 0
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"corpus_import_gemini: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
