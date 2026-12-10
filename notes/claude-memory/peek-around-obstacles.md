---
name: peek-around-obstacles
description: "Core scare the user insists on keeping — she leans around anything covering the video (panels, modals, scrolled edge) to stare at the player; brainstorm more UI-aware scares like it"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T04:41:19.493Z
---

The user has asked several times to keep one design: when anything covers the live video (a game panel, a modal, a popup, the share window, the page edge when scrolled), she leans around the obstacle's edge to look straight at the player. When it goes away, she snaps back to writing. On 2026-12-09 they said 「我跟你讲好几遍了，保留这个设计」 after it had disappeared from every build, and asked for more designs in the same style (「头脑风暴、多想几点类似风格的设计，这些东西非常吓人」).

**Why:** she treats the page's real interface as objects in her room. That breaks the frame and lands on the real player, which is the kind of scare the user finds most frightening.

**How to apply:**
- **Overlay geometry (asked a third time, 2026-12-09):** every overlay over the player (replay modal, photo viewer, cards, share, games) must cover her face and leave only a thin undimmed strip at the player's edge (desktop: left, 40–56px; phone: top, ~10%) so she peeks out of it. Never centre an overlay so she stays fully visible beside it. Spec: docs/v5-ending-v2.md §6.1–6.2.
- Never let a refactor drop this. Check it in every play-through: the focus game's panel edge, the replay modal, the 同桌 popup, the share window, half-scrolled video.
- When designing new beats, prefer UI-aware ones:
  - her eyes follow the typing caret or a hovered button;
  - she leans into the visible part of a half-scrolled player;
  - fingers or hair over the frame edge.
- Related: [[scares-anomaly-not-gore]], [[real-player-not-story]], [[visuals-paired-with-sound]].
