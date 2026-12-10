---
name: game-invites-popup-first
description: "First mini-game arrives as a popup she seems unaware of (then she looks at you through it); later games she invites openly"
metadata:
  type: feedback
---

User (2026-12-08): she is studying, so she wouldn't suddenly say 「来玩个游戏吧」. The **first** game arrives as a popup that seems to come from nowhere. She looks unaware and keeps writing, then turns and leans toward the popup to look at you through it: 「弹窗看起来主播是不知情的，但实际上主播是知道的」. **Later** games she invites openly: 「后面的他可以邀请我们，毕竟图穷匕见了」.

Mobile (user): there's no room around the player on a phone for popups or out-of-frame leans. Prefer one universal solution, so the popup lives **inside the video frame**, sized in player-relative units with text scaled to the player, and she reacts inside the frame (S.glassLook). The same applies to other in-video overlays, such as the phone screen-share window.

**How to apply:** muto is the popup game (games.js `opts.popup`, `.wwg-pop` inside #player); focus, diff/bixian and hanky use her pre lines. Don't let any chat line say 「主播发起了互动」 for the popup game. Related: [[no-padding-waits]], [[scares-anomaly-not-gore]].
