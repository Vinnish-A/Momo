---
name: public-site-snapshot
description: "The public server 8931 serves the verified snapshot site_live, not the working site; promote with tools/promote_live.py after changes"
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T05:34:43.686Z
---

Since 2026-12-09, the user's public server (8931, behind http://110.42.96.64:18920) serves site_live, a snapshot. It runs as `cd server && MOMO_PORT=8931 MOMO_SITE=site_live ./run.sh`. The test server 8970 still serves the working copy site.

`python3 tools/promote_live.py` checks:
- syntax of every js file and parse of every data json;
- a no-init-script page load on 8970: no page errors, and WW.stage, director, chat and audio all exist.

Only then does it rsync site to site_live.

**Why:** agents edit site live. A Stage edit once broke actions.js for 5 minutes, and the user's public site lost the 3D stream. The user also asked to stop being the one who finds problems (「不要老让我排查问题」).

**How to apply:**
- After verifying a batch of agent work, run promote_live.py. Changes reach the user only through it.
- When telling the user something is live, make sure it has been promoted.
- Related: [[public-site-http-only]].
