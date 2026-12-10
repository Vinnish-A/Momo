---
name: test-harness-masks-globals
description: "The Playwright fast-mode init script defines window.PR, which hid a blank-page load bug; always smoke-test without it"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-07T20:04:04.760Z
---

The test harness (scratchpad v3run.py, probe.py) injects `window.PR={fast:true}` before the page loads. On 2026-12-07 that hid a fatal bug: removing the legacy js/data.js also removed the line that created `window.PR`, so real visitors got a blank page while every bot run still passed.

**Why:** the acceptance bar is an independent playthrough ([[acceptance-bar]]); a site that only works under the harness fails it outright.

**How to apply:** after any change to script loading or globals, load each route once in a plain browser context with no init script and check for page errors, before trusting harness runs.
