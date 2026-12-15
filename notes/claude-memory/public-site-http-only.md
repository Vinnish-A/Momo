---
name: public-site-http-only
description: "The public Momo site is plain http (not a secure context): system notifications etc. don't work, so every alert needs an in-page version"
metadata:
  node_type: memory
  type: project
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T01:49:49.006Z
---

The public site (port 18920 on the lab's public IP) is served over plain http, so it is not a secure context. The Notification API, and other secure-context-only browser APIs, are unavailable there. The user pointed this out on 2026-12-08: a regular's 「@新来的 …」 in chat reached the player with no notification at all.

**Why:** no https/domain, so features tested on 127.0.0.1 (which counts as secure) silently fail for real players.

**How to apply:**
- Any alert (an @mention, her 「{name}？」 while away, the 21:00 reminder) must have an in-page version: a toast, the chat highlight, a 「有人@你」 pill, or a tab-title prefix.
- Never promise "浏览器会通知你" on insecure origins.
- Test insecure behaviour with Chromium `--host-resolver-rules=MAP ww.test 127.0.0.1` and http://ww.test:8970/.

Related: [[browser-features-creative]]
