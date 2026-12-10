---
name: tts-full-phrases
description: Spoken (TTS) lines must be full natural phrases ≥~5 chars with particles — never 2–3 char fragments like 回来
metadata:
  node_type: memory
  type: feedback
  originSessionId: f072bb27-3ac4-47ad-87d3-b4c8c9e9a04d
  modified: 2026-12-09T14:26:42.624Z
---

Every line voiced by TTS has to be a complete, natural phrase of about 5 or more characters. It usually has the name, a predicate and a sentence-final particle (吧/呀/啊/呢/嘛). Write 「大春 回来吧」, not 「回来」. Don't voice bare name calls or 2–3 character fragments.

**Why:** the user heard her TTS mispronounce short fragments, and they sound robotic. The user said: 「回来这个发音不准，你可以让他说回来吧…不要说两个字、几个字这种」.

**How to apply:** check every voice pool against this, including the away lines, the mute mutter, story voice lines and name clips. Typed chat text can stay short and understated. The mechanical voice is exempt. A name roll call is synthesized as one long line.
