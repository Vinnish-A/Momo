---
name: talk-in-chinese
description: Write to the user in Chinese; discuss and confirm a design before implementing it when the request is a visual effect
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T06:43:32.582Z
---

Write every message to the user in Chinese (「和我交流的时候用中文」, 2026-12-09). Agent briefs and code comments can stay as they are.

When the user describes an effect, especially one with a reference image, restate my understanding and settle the details with them before sending it to agents. On 2026-12-09 they said 「你是不是误解了，先和我讨论清楚」 after I had turned the replay-peek request into a broad spec and briefed agents without checking with them first.

**Why:** a misread effect wastes a whole round of agent work, and the user has to explain it again.

**How to apply:**
- Restate the effect in one or two sentences.
- Ask the 2–4 details that change the build (where, how much shows, when, how long), then implement.
- Don't add extra brainstorm items to the build unless they ask for them.
- Related: [[peek-around-obstacles]].
