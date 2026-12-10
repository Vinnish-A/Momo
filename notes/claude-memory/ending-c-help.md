---
name: ending-c-help
description: "New ending C (2026-12-09) — true clear needs a regular's help (两个人一起送走); regulars are autonomous LLM agents with hidden trust; per-run secrets"
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T15:42:31.875Z
---

**Decision (2026-12-09):**
- The user wants clearing the game to require help from the regulars.
- **Rejected:** fixed hints, because players memorise them, and visible scores, because they're boring.

**Chosen design:**
- **Mechanism:** 「两个人一起送走」, from the lore where a 笔仙 needs two people.
- **Ending C:** added as a new ending. Endings A and B stay as they are.
- **Regulars:**
  - they become autonomous agents that see the chat context, their own lore, and a text "scene card" of what is on screen (no images);
  - each regular has hidden trust in the player;
  - a high kick count makes the player a 刺头, so the regulars are reluctant to help.
- **Per-run secret:** decides which regular can help, when, and with which words. It is kept server-side, so memorising an earlier run fails.

**Spec:** docs/v5-ending-c.md, written by the Ending-C agent.

**Why:** gameplay should come from cooperating with characters who react to you, not from replaying a script.

**How to apply:**
- Keep the regulars' autonomy inside the scripted beats; they must stay quiet during scripted sequences.
- Never reveal the secret to the client.
- Related: [[kick-lore]], [[lore-canon]], [[endings-a-b]].
