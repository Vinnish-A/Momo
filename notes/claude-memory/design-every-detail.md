---
name: design-every-detail
description: "user wants even small UI steps designed for horror, e.g. the nickname field rejects junk names with escalating replies and a bleeding eye"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-08T09:01:45.084Z
---

On 2026-12-08 the user said even filling in a username must be designed ("就算是填用户名，这种小细节都要设计"). They asked for: banning obvious joke names, a ruleset with a celebrity list and banned words, and a bleeding eye that says something when the player keeps entering junk. They also wanted the browser's current username if possible. It isn't possible; we use autocomplete so the browser offers it. Built as docs/v5-nickname.md, v5/site/data/name-rules.json, v5/site/js/nickname.js.

**Why:** the user judges the whole experience, not only the big beats. A mundane form that accepts "asdf" reads as unauthored.

**How to apply:** for every input, form, error state and empty state in v5, decide how it behaves in-world and what happens if the player messes with it. Keep scares behind deliberate misuse so normal players still get a believable opening (see [[horror-quality-bar]]).
