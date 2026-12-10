---
name: leaderboard-real-names
description: User approved (2026-12-09) diegetic leaderboards + storing player nicknames and using real past names as NPC viewers; no speedrun board
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T13:47:32.372Z
---

The user wants some entertainment value. On 2026-12-09 they approved my proposal; a speedrun board is rejected because it would wreck the slow-burn pacing.
- **陪伴榜 (main):** looks like Bilibili's 粉丝亲密度榜. The score comes from watch time, cocoa gifts and reaching the ending. #1 is always the 在吗 account (陪伴1030天). Players who were kicked appear greyed with 已被移出.
- **违规公示 (side):** lists kicked players. It ties into [[kick-lore]].
- **结局榜 (optional):** ending B shows as ？？？.
- **Real past nicknames** replace the generic random-viewer pools, including the kicked passer-by who later returns saying 在吗.

**Privacy rules:**
- The server stores only nickname + stats, never chat text. The store sits under v5/server/state/, not site/.
- Names are filtered: profanity, phone numbers and IDs, and names of the regulars or her are rejected.
- The nickname dialog discloses that names are shown to others.
- 「清除本站观看记录」 also deletes the player from the boards.

**Why:** the user wants entertainment and the uncanniness of real players' names appearing in the piece.
**How to apply:** keep any player-name feature within these privacy limits. Never show or store message text.
