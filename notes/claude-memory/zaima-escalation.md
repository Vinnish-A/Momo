---
name: zaima-escalation
description: "User wants the opening 在吗 ritual to escalate if the player never asks — flood, popups, stare/flash, then kick and close the page"
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T18:44:46.384Z
---

User decision (2026-12-08): if a new player never asks 「在吗」, escalate until they do: regulars ask → the whole chat floods 在吗 (scary) → platform popups → she stares, flash images → finally kick the player out and close the page. Plot does not advance before 在吗. Sending 在吗 at any point snaps everything back to normal.

**Why:** stronger guidance — the user felt players could ignore the ritual; a collective 在吗 flood is itself frightening.

**How to apply:** spec lives in docs/v5-plan-final.md §6.0. Each level must visibly change the page (see [[no-padding-waits]]). The kick is allowed (it forces leaving, never blocks it); record only a kick count, and on revisit restart from the flood level, faster. Pause while the nickname modal is open.

Later the same day the user said the reveal came too fast: 「图穷匕现的有些太快了…才刚进来不久，就遇到铺天盖地的在吗、鸡叫」. The ladder now waits 60 s, then L1 at +40 s, flood at +90 s (about 2.5 min in), popups +120, stare +145, kick +170. The level-4 flash is a black-and-white bleeding eye held 1.1 s (user's request).
