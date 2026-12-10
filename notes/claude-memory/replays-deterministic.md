---
name: replays-deterministic
description: VOD replays are fully pre-written; no LLM calls in replays
metadata:
  type: feedback
---
Replays (VODs, clips) are deterministic and written in advance. Do not call the LLM in replays. Echoes of the player's words use pre-written lines with slots filled from their real messages.

**Why:** User (2026-12-08): 「消息回放，我觉得没有必要用 Agent 吧。因为这些东西回放都是确定性的，我们提前编好就行了」.

**How to apply:** Keep model calls to the live stream only.
