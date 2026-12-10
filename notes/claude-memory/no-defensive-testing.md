---
name: no-defensive-testing
description: "User said skip defensive testing — test the main play-through, then send it to an independent blind review"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T19:21:27.399Z
---

User (2026-12-08): 「继续，做完全流程后找独立 agent 盲评, 但不需要防御性测试」. Finish the whole flow, verify the main play-through works, then have an independent agent blind-review it. Don't spend time on defensive/edge-case testing (backend down, safe mode, odd inputs, robustness sweeps).

**Why:** the user wants progress on the experience itself; edge-case sweeps were eating time.

**How to apply:** smoke-test only the normal path a player takes (no init script, see [[test-harness-masks-globals]]), fix what breaks there, then blind review per [[acceptance-bar]]. Remember [[agent-scores-inflated]] when reading the score.
