---
name: acceptance-bar
description: Acceptance test for the Practice Room — an independent reviewer agent plays it end to end; must score ≥95 where the anjia-zufang rental site = 90; every asset independently checked
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T04:11:41.870Z
---

The user's acceptance test for the Practice Room (set 2026-12-07, v3 build):
1. Launch an independent reviewer agent (fresh context, not anchored on my design notes). It plays the whole experience itself, end to end, in a real browser.
2. It scores the experience against the reference rental site (https://anjia-zufang.pages.dev), which counts as **90**. The work is accepted only at **≥95**. Below that, I fix and re-review.
3. Every visual asset gets its own independent check: does it appear at the right moment, serve the narrative, and avoid looking like a generic AI-generated stock image?

**Why:** v1 and v2 both shipped on my own judgment of "done" (and passing tests), and the user found them shallow and not scary.

**Added 2026-12-09 (Momo):** the user rated the previous Momo build at about 50. Before handing a build over, I must play it through myself (Playwright, every stage, both endings, screenshots and timing) and honestly judge it ≥90 on both scariness and polish (「必须又吓人又精致」). The independent blind review still applies on top. Agent scores run inflated (see [[agent-scores-inflated]]), so judge harshly.

**How to apply:**
- Never report the site as finished before an independent play-through review scores ≥95.
- Give the reviewer the code and the URL, not my conclusions.
- Have it review the assets in context, as they appear on the pages, not only as files.
- Related: [[horror-quality-bar]], [[immersion-rules-doc]].
