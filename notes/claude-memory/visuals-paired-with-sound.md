---
name: visuals-paired-with-sound
description: "Every scary/uncanny visual must have sound on the same frame, DDLC-style (music skips, detunes, cuts to silence)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T04:53:39.856Z
---

Scary and uncanny visuals always come paired with a sound cue on the same frame, the way DDLC does it: the music skips, detunes or bitcrushes with a glitch, a static burst plays under a tear, and a hard cut to silence follows a big hit. A visual with no sound reads as weak.

**Why:** the user said on 2026-12-09: 「恐怖画面和诡异离奇的画面是配合着音效的, 像 DDLC 那样」.

**2026-12-09, escalated:** the user said this is systemic, not one bug (「这不是一个孤立的问题，而是我们整体都缺少这种配合」). Example: the nickname bleeding eye should black out the whole screen with a sound, then the eye bleeds. Big scares are full-screen and combine a lead-in (skip, detune or silence), black, image, motion (stop-motion, shake, tear), sound, and a hard snap back, all through one shared layer, `WW.fx.hit` (js/fx.js). Audit every new scare against that checklist.

**How to apply:** every stage corruption (`S.corrupt`) emits `stage:corrupt`, and `WW.audio.corrupt` answers it. Every director scare, photo cut or glitch calls a matching audio cue. When auditing, flag any visual anomaly that has no sync sound. Related: [[scares-anomaly-not-gore]], [[horror-quality-bar]].

**Exception (user, 2026-12-09):** the replay-gap peek has NO sound. She silently appears in one frame, and the replay audio keeps playing normally.
