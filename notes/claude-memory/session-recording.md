---
name: session-recording
description: "Owner decided (2026-12-09) to record full player sessions long-term for review — supersedes \"player text never logged\""
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T14:04:54.191Z
---

**Decision (2026-12-09):** the owner reversed the old rule "player text stays in memory only, never logged". Every player session is now recorded in full and kept long-term, so play can be reviewed later.

**What is recorded:**
- the nickname;
- every message the player sends;
- her replies and the regulars' replies;
- play events with timestamps.

**What is never recorded:**
- IP addresses;
- deleted qbox drafts and unsent drafts;
- anything outside the page.

**Storage and access:**
- Files live under v5/server/state/sessions/, never under site/.
- tools/sessions.py lists and reads sessions.
- The 「清除本站观看记录」 button deletes that player's records.
- The site discloses the recording in the nickname dialog and the about text.

**Why:** the owner wants to look back at real sessions (「翻历史session」) to find problems such as her obeying players or missing harassment.
**How to apply:** for feedback questions, check the recorded sessions first with tools/sessions.py. Keep the uvicorn/app logs free of player text. Related: [[leaderboard-real-names]].
