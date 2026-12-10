---
name: no-tests-on-public-backend
description: Never run dev/play tests against 8931 — it writes real leaderboard/session state; stop the backend BEFORE clearing state (it flushes on shutdown)
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T15:56:09.967Z
---

**Rule:** don't run dev or play tests (anything that names a player, sends gifts or chats) against the public backend on 8931. Its state lives in v5/server/state, which is the real leaderboard, the real session logs and the real usage data.
- Test on 8970 or the agent ports, started with `WW5_STATE=/mnt/f/monika/v5/server/state_test`.
- After a promote, the 8931 check is only `curl /api/health` plus a page load with no interaction.

**Clearing state:** stop the backend first, then move the files out. board.py flushes its in-memory board on shutdown, so deleting first and stopping afterwards writes the test data straight back.

**Why:** on 2026-12-09 test names (阿北, 阿青, 大春) leaked onto the real leaderboard twice: once from shared state, once from my own cocoa test run on 8931.

**How to apply:** this applies to every promote and every agent brief. Related: [[public-site-snapshot]], [[leaderboard-real-names]].
