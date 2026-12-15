"""Momo's disk storage for Monet story slots, independent of room and browser saves."""
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any


class StoryStore:
    """One atomic JSON document per session. Session IDs are never path components."""

    def __init__(self, state_dir: Path):
        self.root = state_dir / "story"

    def _path(self, sid: str) -> Path:
        return self.root / (sha256(sid.encode("utf-8")).hexdigest() + ".json")

    def __contains__(self, sid: str) -> bool:
        return self._path(sid).is_file()

    def __getitem__(self, sid: str) -> dict[str, Any]:
        return json.loads(self._path(sid).read_text(encoding="utf-8"))

    def __setitem__(self, sid: str, data: dict[str, Any]) -> None:
        self.root.mkdir(parents=True, exist_ok=True)
        target = self._path(sid)
        stream = NamedTemporaryFile("w", encoding="utf-8", dir=self.root, delete=False)
        temp = Path(stream.name)
        try:
            with stream:
                json.dump(data, stream, ensure_ascii=False, separators=(",", ":"))
            temp.replace(target)
        finally:
            temp.unlink(missing_ok=True)

    def __delitem__(self, sid: str) -> None:
        self._path(sid).unlink()
