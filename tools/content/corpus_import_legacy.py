#!/usr/bin/env python3
"""Import Momo's legacy corpus without changing its runtime behavior.

Run once to initialize; use --check for a read-only audit. After the existing
admin panel promotes learned memes, --sync imports its append-only additions.
Existing knowledge and annotation fields are retained. Conflicting edits to
legacy rules, order or regression texts are reported for an explicit merge.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile


BASE_COMMIT = "9d9314551cb590699b72f8966f42572d1f754b9d"
BASE_BLOBS = {
    "memes": "cba1656b833c0c1f6a0d15f64af41269a34f0b8b",
    "negatives": "104e0d49ae0f998b7ffa25944f70047a9369cc6e",
    "tests": "882a4c0f528a78a10925917bb3accba27dcbc701",
}
INPUTS = {
    "memes": "v5/site/data/memes.json",
    "negatives": "v5/site/data/meme_negatives.json",
    "tests": "tools/content/memes_tests.json",
}
OUTPUTS = {
    "entries": "corpus/entries/legacy.jsonl",
    "manifest": "corpus/legacy-manifest.json",
    "examples": "corpus/examples/legacy.jsonl",
    "negatives": "corpus/legacy-negatives.json",
    "tests": "corpus/legacy-tests.json",
}


def json_bytes(value, *, indent=2):
    return (json.dumps(value, ensure_ascii=False, indent=indent) + "\n").encode("utf-8")


def jsonl_bytes(rows):
    return "".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n"
                   for row in rows).encode("utf-8")


def file_fingerprint(path, raw):
    return {
        "path": path,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "git_blob_sha": hashlib.sha1(b"blob " + str(len(raw)).encode("ascii") + b"\0" + raw).hexdigest(),
    }


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def read_jsonl(path):
    rows = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            raise ValueError(f"{path}:{line_number}: JSONL contains an empty line")
        row = json.loads(line)
        if not isinstance(row, dict):
            raise ValueError(f"{path}:{line_number}: expected a JSON object")
        rows.append(row)
    return rows


def unique_rows(rows, label):
    result = {}
    for row in rows:
        identity = row.get("id")
        if not isinstance(identity, str) or not identity:
            raise ValueError(f"{label}: missing string id")
        if identity in result:
            raise ValueError(f"{label}: duplicate id {identity}")
        result[identity] = row
    return result


def inherited_review():
    return {
        "status": "inherited",
        "reviewer": "legacy_audit",
        "notes": "结构与兼容已复核；词源和时间沿用旧库，未提升为已核实事实。",
    }


def wrap_entry(entry, index):
    return {
        "id": entry["id"],
        "canonical": entry["name"],
        "kind": "meme" if entry["kind"] == "chuan" else entry["kind"],
        "definition": entry["note"],
        "aliases": [],
        "source_refs": [{"source_id": "legacy_memes", "locator": f"entries/{index}"}],
        "review": inherited_review(),
        "runtime": entry,
    }


def sample_rows(entries):
    rows = []
    for entry_index, entry in enumerate(entries):
        fuzzy = set(entry.get("fuzzy", []))
        for sample_index, sample in enumerate(entry.get("samples", [])):
            rows.append({
                "id": f"legacy_sample_{entry['id']}_{sample_index + 1:02d}",
                "text": sample,
                "context": [],
                "group_id": f"legacy:{entry['id']}",
                "split": "regression",
                "annotations": [],
                "expected": {
                    "entity_ids": [entry["id"]],
                    "task": "legacy-entry-sample",
                    "mode": "fuzzy" if sample in fuzzy else "own_rule",
                    "decision": "slang" if entry["kind"] == "slang" else "meme",
                },
                "origin": {
                    "type": "legacy",
                    "source_id": "legacy_memes",
                    "locator": f"entries/{entry_index}/samples/{sample_index}",
                },
                "review": inherited_review(),
            })
    return rows


def validate_runtime(data):
    if not isinstance(data, dict) or not isinstance(data.get("entries"), list):
        raise ValueError("memes.json must contain an entries array")
    unique_rows(data["entries"], "runtime entries")
    for entry in data["entries"]:
        if entry.get("kind") not in ("meme", "chuan", "slang"):
            raise ValueError(f"{entry['id']}: unknown legacy kind")
        for key in ("name", "note", "since"):
            if not isinstance(entry.get(key), str) or not entry[key]:
                raise ValueError(f"{entry['id']}: missing string {key}")
        for key in ("exact", "contains", "regex", "samples", "fuzzy", "chain", "jab"):
            values = entry.get(key, [])
            if not isinstance(values, list) or any(not isinstance(v, str) or not v for v in values):
                raise ValueError(f"{entry['id']}: invalid {key}")
        if not entry.get("samples"):
            raise ValueError(f"{entry['id']}: missing samples")
        if any(sample not in entry["samples"] for sample in entry.get("fuzzy", [])):
            raise ValueError(f"{entry['id']}: fuzzy sample absent from samples")


def load_inputs(root):
    raw = {key: (root / path).read_bytes() for key, path in INPUTS.items()}
    values = {key: json.loads(value) for key, value in raw.items()}
    validate_runtime(values["memes"])
    if not isinstance(values["negatives"], list) or any(not isinstance(s, str) for s in values["negatives"]):
        raise ValueError("meme_negatives.json must be a string array")
    if not isinstance(values["tests"], dict):
        raise ValueError("memes_tests.json must be an object")
    return raw, values


def initial_manifest(raw, values, commit):
    return {
        "schema_version": 1,
        "source_id": "legacy_memes",
        "source_commit": commit,
        "metadata": {key: value for key, value in values["memes"].items() if key != "entries"},
        "files": {key: file_fingerprint(INPUTS[key], value) for key, value in raw.items()},
        "counts": {
            "entries": len(values["memes"]["entries"]),
            "samples": sum(len(e["samples"]) for e in values["memes"]["entries"]),
            "negatives": len(values["negatives"]),
        },
        "serialization": {"indent": 1, "ensure_ascii": False, "trailing_newline": raw["memes"].endswith(b"\n")},
        "negative_task": "legacy-default-meme-trigger",
        "negative_scope": "meme/chuan 不触发；slang 可识别。继承回归数据，不作独立语义金标。",
        "review": inherited_review(),
    }


def verify_existing(root, raw, values, *, allow_append):
    source = read_jsonl(root / OUTPUTS["entries"])
    unique_rows(source, "corpus legacy entries")
    manifest = read_json(root / OUTPUTS["manifest"])
    examples = read_jsonl(root / OUTPUTS["examples"])
    examples_by_id = unique_rows(examples, "corpus legacy examples")
    runtime = values["memes"]["entries"]
    if len(source) > len(runtime) or (not allow_append and len(source) != len(runtime)):
        raise ValueError("legacy entry count differs; use --sync for append-only admin promotions")
    # The append-only rule keeps stable locators and preserves manual knowledge.
    for index, row in enumerate(source):
        if row["id"] != runtime[index]["id"]:
            raise ValueError(f"entry order/deletion conflict at entries/{index}: {row['id']}; merge explicitly")
        if json_bytes(row.get("runtime")) != json_bytes(runtime[index]):
            raise ValueError(f"{row['id']}: existing runtime payload changed; merge explicitly before importing additions")
    expected_metadata = {key: value for key, value in values["memes"].items() if key != "entries"}
    if json_bytes(manifest.get("metadata")) != json_bytes(expected_metadata):
        raise ValueError("legacy metadata changed; merge the source manifest and runtime header explicitly")
    expected_samples = sample_rows([row["runtime"] for row in source])
    if list(examples_by_id) != [row["id"] for row in expected_samples]:
        raise ValueError("legacy regression sample ids/order changed; merge explicitly")
    fixed = ("id", "text", "context", "group_id", "split", "expected", "origin")
    for expected in expected_samples:
        current = examples_by_id[expected["id"]]
        for key in fixed:
            if current.get(key) != expected[key]:
                raise ValueError(f"{expected['id']}: regression {key} changed; keep curated examples in a separate file")
    for key in ("negatives", "tests"):
        if (root / OUTPUTS[key]).read_bytes() != raw[key]:
            raise ValueError(f"{key}: inherited regression snapshot changed; merge explicitly")
        if manifest["files"][key] != file_fingerprint(INPUTS[key], raw[key]):
            raise ValueError(f"{key}: fingerprint does not match the inherited snapshot")
    if not allow_append and manifest["files"]["memes"] != file_fingerprint(INPUTS["memes"], raw["memes"]):
        raise ValueError("memes.json bytes changed; use --sync to record a reviewed runtime import")
    old_counts = {"entries": len(source), "samples": len(examples), "negatives": len(values["negatives"])}
    if manifest.get("counts") != old_counts:
        raise ValueError("legacy manifest counts do not match source records")
    return source, examples, manifest


def atomic_outputs(root, changes):
    staged = []
    try:
        for key, raw in changes.items():
            path = root / OUTPUTS[key]
            path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=path.parent, prefix=path.name + ".", delete=False) as handle:
                handle.write(raw)
                staged.append((Path(handle.name), path))
        for temporary, destination in staged:
            os.replace(temporary, destination)
    finally:
        for temporary, _ in staged:
            temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="verify all inherited payloads and snapshots without writes")
    mode.add_argument("--sync", action="store_true", help="import append-only admin promotions; retain existing knowledge and annotations")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2], help="repository root")
    parser.add_argument("--source-commit", default=None, help="commit containing the imported files, when known")
    args = parser.parse_args()
    if args.source_commit is not None and (len(args.source_commit) != 40 or any(c not in "0123456789abcdef" for c in args.source_commit)):
        raise ValueError("--source-commit must be the full 40-character lowercase Git commit SHA")
    root = args.root.resolve()
    raw, values = load_inputs(root)
    runtime = values["memes"]["entries"]
    if args.check or args.sync:
        source, examples, manifest = verify_existing(root, raw, values, allow_append=args.sync)
        if args.check:
            print(f"legacy import OK: {len(source)} entries, {len(examples)} samples, {len(values['negatives'])} negatives; payloads/order/bytes preserved")
            return 0
        old_count = len(source)
        new_source = source + [wrap_entry(entry, i) for i, entry in enumerate(runtime) if i >= old_count]
        fresh_examples = sample_rows(runtime)
        new_examples = examples + fresh_examples[len(examples):]
        fingerprint = file_fingerprint(INPUTS["memes"], raw["memes"])
        if old_count == len(runtime) and manifest["files"]["memes"] == fingerprint:
            print("legacy sync: no runtime additions; existing source files retained")
            return 0
        history = manifest.setdefault("sync_history", [])
        history.append({"previous_files": manifest["files"], "previous_source_commit": manifest.get("source_commit"), "added_entry_ids": [e["id"] for e in new_source[old_count:]]})
        manifest["files"] = {key: file_fingerprint(INPUTS[key], value) for key, value in raw.items()}
        manifest["serialization"] = {"indent": 1, "ensure_ascii": False, "trailing_newline": raw["memes"].endswith(b"\n")}
        # Live admin promotions have no Git commit yet. Never attribute them to
        # the original commit; its identity remains in the append-only history.
        manifest["source_commit"] = args.source_commit
        manifest["counts"] = {"entries": len(new_source), "samples": len(new_examples), "negatives": len(values["negatives"])}
        atomic_outputs(root, {"entries": jsonl_bytes(new_source), "examples": jsonl_bytes(new_examples), "manifest": json_bytes(manifest)})
        print(f"legacy sync OK: imported {len(new_source) - old_count} additions; retained {old_count} existing knowledge records")
        return 0
    present = [path for path in OUTPUTS.values() if (root / path).exists()]
    if present:
        raise ValueError("legacy source files already exist; use --check or --sync: " + ", ".join(present))
    source = [wrap_entry(entry, index) for index, entry in enumerate(runtime)]
    examples = sample_rows(runtime)
    commit = args.source_commit
    if commit is None and all(file_fingerprint(INPUTS[key], value)["git_blob_sha"] == BASE_BLOBS[key] for key, value in raw.items()):
        commit = BASE_COMMIT
    manifest = initial_manifest(raw, values, commit)
    atomic_outputs(root, {"entries": jsonl_bytes(source), "examples": jsonl_bytes(examples), "negatives": raw["negatives"], "tests": raw["tests"], "manifest": json_bytes(manifest)})
    print(f"legacy import OK: {len(source)} entries, {len(examples)} samples, {len(values['negatives'])} negatives")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, KeyError, OSError, TypeError) as error:
        print(f"corpus_import_legacy: {error}", file=sys.stderr)
        raise SystemExit(1)
